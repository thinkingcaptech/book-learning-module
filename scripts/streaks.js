import { db } from "./firebase.js";
import {
  doc,
  getDoc,
  setDoc,
  collection,
  getDocs,
} from "firebase/firestore";

const TOTAL_DAYS = 30;
const milestoneMessages = {
  1: "The first spark is lit.",
  7: "The flame steadies-one week of devotion.",
  14: "Your fire is relentless. Two weeks strong.",
  21: "Alchemy loves your consistency. Three weeks ablaze.",
  30: "Thirty days transmuted. AuriLux bows.",
};

const ACHIEVEMENT_DEFS = [
  { key: "first_ember", label: "First Ember", icon: "🔥", description: "Complete Day 01.", link: "/day-01/" },
  { key: "twin_flames", label: "Twin Flames", icon: "🔥🔥", description: "Achieve a 2-day streak.", link: "/day-02/" },
  { key: "runic_momentum", label: "Runic Momentum", icon: "⚡", description: "Achieve a 5-day streak.", link: "/day-05/" },
  { key: "forged_in_iron", label: "Forged in Iron", icon: "🛡️", description: "Achieve a 10-day streak.", link: "/day-10/" },
  {
    key: "phoenix_ascendant",
    label: "Phoenix Ascendant",
    icon: "🦅",
    description: "Return after breaking a streak of 5+ days.",
    link: "/day-05/",
  },
  { key: "archive_keeper", label: "Archive Keeper", icon: "📚", description: "Complete 10 total days.", link: "/day-10/" },
  {
    key: "master_of_transmutation",
    label: "Master of Transmutation",
    icon: "⚗️",
    description: "Complete 20 total days.",
    link: "/day-20/",
  },
  {
    key: "aurilux_ascendant",
    label: "AuriLux Ascendant",
    icon: "👑",
    description: "Complete 30 total days.",
    link: "/day-30/",
  },
  {
    key: "scribe_of_the_forge",
    label: "Scribe of the Forge",
    icon: "✍️",
    description: "Write 10,000+ characters.",
    link: "/day-01/#reflectionGrid",
  },
  {
    key: "voice_of_the_citadel",
    label: "Voice of the Citadel",
    icon: "💬",
    description: "Post 10 comments and earn 25 likes.",
    link: "/day-01/#commentsSection",
  },
  {
    key: "guide_of_seekers",
    label: "Guide of Seekers",
    icon: "🧭",
    description: "Help 5 people by replying to comments.",
    link: "/day-01/#commentsSection",
  },
  {
    key: "circle_builder",
    label: "Circle Builder",
    icon: "🔄",
    description: "Get comments on 10 different days.",
    link: "/day-01/#commentsSection",
  },
  {
    key: "midnight_alchemist",
    label: "Midnight Alchemist",
    icon: "🌙",
    description: "Complete a ritual after 10 PM.",
    link: "/day-01/",
  },
  {
    key: "dawn_practitioner",
    label: "Dawn Practitioner",
    icon: "🌅",
    description: "Complete a ritual before 8 AM.",
    link: "/day-01/",
  },
  {
    key: "depth_dweller",
    label: "Depth Dweller",
    icon: "💡",
    description: "Average 200+ characters per note.",
    link: "/day-01/#reflectionGrid",
  },
  {
    key: "thorough_auditor",
    label: "Thorough Auditor",
    icon: "✅",
    description: "Complete all audit questions.",
    link: "/day-01/",
  },
];

const state = {
  initialized: false,
  user: null,
  todayKey: null,
  elements: {},
  data: null,
  previousAchievements: {},
};

const dateKey = (date) => {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const day = `${date.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseKeyToDate = (key) => {
  const [year, month, day] = key.split("-").map((part) => parseInt(part, 10));
  return new Date(year, month - 1, day);
};

const calcDayDelta = (previousKey, currentKey) => {
  if (!previousKey) return Infinity;
  const previous = parseKeyToDate(previousKey);
  const current = parseKeyToDate(currentKey);
  const diff = current.getTime() - previous.getTime();
  return Math.floor(diff / 86400000);
};

const resetHomeUi = () => {
  const { banner, count, message, flame, achievementContainer, unlockedSection, unlockedGrid } = state.elements;
  if (banner) {
    banner.hidden = true;
  }
  if (count) count.textContent = "0";
  if (message) message.textContent = "Log in to ignite your streak.";
  if (flame) flame.dataset.level = "0";
  if (achievementContainer) {
    achievementContainer.hidden = true;
    achievementContainer
      .querySelectorAll("[data-achievement-key]")
      .forEach((badge) => {
        badge.dataset.state = "";
        badge.dataset.celebrate = "";
        const status = badge.querySelector(".badge-status");
        if (status) status.textContent = "Locked";
      });
  }
  if (unlockedSection) {
    unlockedSection.hidden = true;
  }
  if (unlockedGrid) {
    unlockedGrid.innerHTML = "";
  }
  state.previousAchievements = {};
};

 const renderHomeUi = (stats, achievements) => {
  const { banner, count, message, flame, achievementContainer } = state.elements;
  if (!banner || !stats) return;
  banner.hidden = false;
  const current = stats.currentStreak || 0;
  if (count) {
    count.textContent = String(current);
  }
  const milestone =
    milestoneMessages[current] ||
    milestoneMessages[
      Object.keys(milestoneMessages)
        .map((key) => Number(key))
        .filter((key) => key <= current)
        .pop() || 1
    ];
  if (message) {
    message.textContent = milestone || "The flame awaits your devotion.";
  }
  if (flame) {
    const level = current >= 30 ? 5 : current >= 21 ? 4 : current >= 14 ? 3 : current >= 7 ? 2 : current >= 1 ? 1 : 0;
    flame.dataset.level = String(level);
  }
  if (!achievementContainer || !achievements) return;
  achievementContainer.hidden = false;
  const previous = state.previousAchievements || {};
  achievementContainer.querySelectorAll("[data-achievement-key]").forEach((badge) => {
    const key = badge.dataset.achievementKey;
    const unlocked = Boolean(achievements[key]);
    badge.dataset.state = unlocked ? "earned" : "";
    const status = badge.querySelector(".badge-status");
    if (status) {
      status.textContent = unlocked ? "Unlocked" : "Locked";
    }
    if (unlocked && !previous[key]) {
      badge.dataset.celebrate = "true";
      const link = badge.dataset.badgeLink;
      if (link) {
        setTimeout(() => {
          badge.dataset.celebrate = "";
          window.location.href = link;
        }, 1800);
      } else {
        setTimeout(() => {
          badge.dataset.celebrate = "";
        }, 1500);
      }
    } else {
      badge.dataset.celebrate = "";
    }
  });
  state.previousAchievements = { ...achievements };
  renderUnlockedAchievements(achievements);
};

const renderUnlockedAchievements = (achievements) => {
  const { unlockedSection, unlockedGrid } = state.elements;
  if (!unlockedSection || !unlockedGrid) return;
  const unlockedDefs = ACHIEVEMENT_DEFS.filter((def) => Boolean(achievements?.[def.key]));
  if (!unlockedDefs.length) {
    unlockedSection.hidden = true;
    unlockedGrid.innerHTML = "";
    return;
  }
  unlockedSection.hidden = false;
  unlockedGrid.innerHTML = "";
  unlockedDefs.forEach((def) => {
    const article = document.createElement("article");
    article.className = "achievement-badge achievement-badge--unlocked";
    article.dataset.badgeLink = def.link || "";
    article.innerHTML = `
      <div class="badge-icon">
        ${
          def.icon
            ? `<img src="${def.icon}" alt="${def.label} sigil" />`
            : "<span>✺</span>"
        }
      </div>
      <h4>${def.label}</h4>
      <p>${def.description || ""}</p>
    `;
    if (def.link) {
      article.addEventListener("click", () => {
        window.location.href = def.link;
      });
    }
    unlockedGrid.append(article);
  });
};

const fetchProgressStats = async () => {
  if (!state.user) return { completedDays: 0, reflections: 0, hasDayOne: false, hasDayThree: false };
  const [progressSnapshot, reflectionsSnapshot] = await Promise.all([
    getDocs(collection(db, "users", state.user.uid, "progress")),
    getDocs(collection(db, "users", state.user.uid, "reflections")),
  ]);
  const completedDays = progressSnapshot.size;
  const reflections = reflectionsSnapshot.size;
  const hasDayOne = progressSnapshot.docs.some((docSnap) => docSnap.id === "day-01");
  const hasDayThree = progressSnapshot.docs.some((docSnap) => docSnap.id === "day-03");
  return { completedDays, reflections, hasDayOne, hasDayThree };
};

const updateStatsDoc = async () => {
  if (!state.user) {
    resetHomeUi();
    return;
  }
  const statsRef = doc(db, "users", state.user.uid, "stats", "daily");
  const snapshot = await getDoc(statsRef);
  const today = state.todayKey || dateKey(new Date());
  state.todayKey = today;
  let next = {
    currentStreak: 1,
    longestStreak: 1,
    totalDaysActive: 1,
    lastVisitDate: today,
    achievements: {},
  };
  if (snapshot.exists()) {
    next = { ...next, ...snapshot.data() };
    const delta = calcDayDelta(snapshot.data().lastVisitDate, today);
    if (delta === 0) {
      // already counted today
    } else if (delta === 1) {
      next.currentStreak = (snapshot.data().currentStreak || 0) + 1;
      next.totalDaysActive = (snapshot.data().totalDaysActive || 0) + 1;
      next.lastVisitDate = today;
    } else {
      next.currentStreak = 1;
      next.totalDaysActive = (snapshot.data().totalDaysActive || 0) + 1;
      next.lastVisitDate = today;
    }
    if (next.currentStreak > (snapshot.data().longestStreak || 0)) {
      next.longestStreak = next.currentStreak;
    } else {
      next.longestStreak = snapshot.data().longestStreak || next.currentStreak;
    }
  }
  const progressStats = await fetchProgressStats();
  const achievements = {
    firstStep: progressStats.hasDayOne,
    ignis: progressStats.hasDayThree,
    runicMomentum: next.currentStreak >= 5,
    weekWarrior: next.currentStreak >= 7,
    archiveKeeper: progressStats.completedDays >= 10,
    apprentice: progressStats.completedDays >= 15,
    auriluxAscendant: progressStats.completedDays >= TOTAL_DAYS,
    masterTransmuter:
      progressStats.completedDays >= TOTAL_DAYS && progressStats.reflections >= TOTAL_DAYS,
  };
  next.achievements = achievements;

  await setDoc(
    statsRef,
    {
      currentStreak: next.currentStreak,
      longestStreak: next.longestStreak,
      totalDaysActive: next.totalDaysActive,
      lastVisitDate: next.lastVisitDate,
      achievements,
    },
    { merge: true }
  );

  state.data = next;
  renderHomeUi(next, achievements);
};

export const initStreaks = () => {
  if (state.initialized) return;
  state.elements = {
    banner: document.getElementById("streakBanner"),
    count: document.getElementById("streakCountHome"),
    message: document.getElementById("streakMessage"),
    flame: document.getElementById("streakFlame"),
    achievementContainer: document.getElementById("dashboardAchievements"),
    unlockedSection: document.getElementById("unlockedAchievements"),
    unlockedGrid: document.getElementById("unlockedBadgeGrid"),
  };
  if (state.elements.achievementContainer) {
    state.elements.achievementContainer
      .querySelectorAll("[data-achievement-key]")
      .forEach((badge) => {
        badge.addEventListener("click", () => {
          const link = badge.dataset.badgeLink;
          if (badge.dataset.state === "earned" && link) {
            window.location.href = link;
          }
        });
      });
  }
  state.initialized = true;
  state.todayKey = dateKey(new Date());
};

export const setStreakUser = (user) => {
  state.user = user;
  if (!state.initialized) return;
  if (!user) {
    resetHomeUi();
    return;
  }
  updateStatsDoc().catch((error) => {
    console.error("Failed to update streaks", error);
  });
};
