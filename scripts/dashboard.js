import { db } from "./firebase.js";
import {
  collection,
  collectionGroup,
  doc,
  getDoc,
  getDocs,
  query,
  where,
} from "firebase/firestore";

const DAY_LINKS = Array.from({ length: 30 }, (_, index) => {
  const number = index + 1;
  const padded = String(number).padStart(2, "0");
  return {
    number,
    id: `day-${padded}`,
    url: `/day-${padded}/`,
    label: `Day ${padded}`,
  };
});

const BADGES = [
  {
    id: "first_ember",
    name: "First Ember",
    icon: "🔥",
    rarity: "common",
    description: "Complete Day 01.",
    link: "/day-01/",
    unlockHint: "Sign the contract, complete Day 01, and mark it finished.",
    celebration: "The first ember glows hot. Return to Day 01 anytime.",
  },
  {
    id: "twin_flames",
    name: "Twin Flames",
    icon: "🔥🔥",
    rarity: "common",
    description: "Achieve a 2-day streak.",
    link: "/day-02/",
    unlockHint: "Complete lessons on two consecutive days.",
    celebration: "Your focus is holding steady—keep fanning the flames.",
  },
  {
    id: "runic_momentum",
    name: "Runic Momentum",
    icon: "⚡",
    rarity: "uncommon",
    description: "Achieve a 5-day streak.",
    link: "/day-05/",
    unlockHint: "Maintain rituals for five straight days.",
    celebration: "Momentum hums through the runes.",
  },
  {
    id: "forged_in_iron",
    name: "Forged in Iron",
    icon: "🛡️",
    rarity: "rare",
    description: "Achieve a 10-day streak.",
    link: "/day-10/",
    unlockHint: "Show up ten days in a row to temper your streak.",
    celebration: "Your resolve is iron-clad.",
  },
  {
    id: "phoenix_ascendant",
    name: "Phoenix Ascendant",
    icon: "🦅",
    rarity: "uncommon",
    description: "Return after breaking a streak of 5+ days.",
    link: "/day-05/",
    unlockHint: "Come back after a break of a few days and reignite your rituals.",
    celebration: "You rose again—the phoenix remembers.",
  },
  {
    id: "archive_keeper",
    name: "Archive Keeper",
    icon: "📚",
    rarity: "uncommon",
    description: "Complete 10 total days.",
    link: "/day-10/",
    unlockHint: "Complete any 10 lessons, streak or not.",
    celebration: "Your ledger now spans ten entries.",
  },
  {
    id: "master_of_transmutation",
    name: "Master of Transmutation",
    icon: "⚗️",
    rarity: "rare",
    description: "Complete 20 total days.",
    link: "/day-20/",
    unlockHint: "Complete twenty lessons to refine your craft.",
    celebration: "Your notes drip with golden insight.",
  },
  {
    id: "aurilux_ascendant",
    name: "AuriLux Ascendant",
    icon: "👑",
    rarity: "epic",
    description: "Complete 30 total days.",
    link: "/day-30/",
    unlockHint: "Finish every day in the 30-day crucible.",
    celebration: "The Aurilux sigil crowns your achievement.",
  },
  {
    id: "scribe_of_the_forge",
    name: "Scribe of the Forge",
    icon: "✍️",
    rarity: "uncommon",
    description: "Write 10,000+ characters.",
    link: "/day-01/#reflectionGrid",
    unlockHint: "Pour at least 10,000 characters into reflections.",
    celebration: "Your script glows with molten ink.",
  },
  {
    id: "voice_of_the_citadel",
    name: "Voice of the Citadel",
    icon: "💬",
    rarity: "rare",
    description: "Post 10 comments and earn 25 likes.",
    link: "/day-01/#commentsSection",
    unlockHint: "Share ten comments that earn twenty-five total likes.",
    celebration: "The Citadel echoes with your counsel.",
  },
  {
    id: "guide_of_seekers",
    name: "Guide of Seekers",
    icon: "🧭",
    rarity: "uncommon",
    description: "Help 5 people by replying to comments.",
    link: "/day-01/#commentsSection",
    unlockHint: "Reply thoughtfully to at least five different adepts.",
    celebration: "Pilgrims follow the trail you marked.",
  },
  {
    id: "circle_builder",
    name: "Circle Builder",
    icon: "🔄",
    rarity: "uncommon",
    description: "Get comments on 10 different days.",
    link: "/day-01/#commentsSection",
    unlockHint: "Participate in the community across ten distinct days.",
    celebration: "The discussion circle now spans every element.",
  },
  {
    id: "midnight_alchemist",
    name: "Midnight Alchemist",
    icon: "🌙",
    rarity: "uncommon",
    description: "Complete a ritual after 10 PM.",
    link: "/day-01/",
    unlockHint: "Log a completed ritual sometime after 10 PM local time.",
    celebration: "Night-fire rituals handled with grace.",
  },
  {
    id: "dawn_practitioner",
    name: "Dawn Practitioner",
    icon: "🌅",
    rarity: "uncommon",
    description: "Complete a ritual before 8 AM.",
    link: "/day-01/",
    unlockHint: "Complete any lesson before 8 AM local time.",
    celebration: "You move before the sun itself.",
  },
  {
    id: "depth_dweller",
    name: "Depth Dweller",
    icon: "💡",
    rarity: "uncommon",
    description: "Average 200+ characters per note.",
    link: "/day-01/#reflectionGrid",
    unlockHint: "Keep average reflection length at 200 characters or more.",
    celebration: "Your reflections reach profound depths.",
  },
  {
    id: "thorough_auditor",
    name: "Thorough Auditor",
    icon: "✅",
    rarity: "uncommon",
    description: "Complete all audit questions.",
    link: "/day-01/",
    unlockHint: "Fill in every audit response for all days.",
    celebration: "Every audit rune is illuminated.",
  },
];

const BADGE_ROW_SIZE = 4;
const RARITY_LABELS = {
  common: "Common Sigil",
  uncommon: "Uncommon Sigil",
  rare: "Rare Sigil",
  epic: "Epic Sigil",
};
let badgeDetailListenerBound = false;


const state = {
  enabled: false,
  user: null,
  elements: {},
  loading: false,
};

const resetDashboardUi = () => {
  Object.values(state.elements).forEach((el) => {
    if (!el) return;
    if (el.tagName === "SECTION" || el.classList.contains("glass-panel")) {
      el.hidden = true;
    } else if (el.tagName === "UL" || (el.tagName === "DIV" && !el.matches(".glass-panel"))) {
      el.innerHTML = "";
    } else if (["P", "SPAN"].includes(el.tagName)) {
      el.textContent = "0";
    }
  });
  if (state.elements.quickContinue) state.elements.quickContinue.disabled = true;
  if (state.elements.quickReflections) state.elements.quickReflections.disabled = true;
  if (state.elements.quickCommunity) state.elements.quickCommunity.disabled = true;
  if (state.elements.dashboardContinue) {
    state.elements.dashboardContinue.setAttribute("aria-disabled", "true");
    state.elements.dashboardContinue.classList.add("is-disabled");
  }
};

const formatRelative = (date) => {
  if (!date) return "Unknown";
  return date.toLocaleDateString(undefined, { month: "short", day: "numeric" });
};

const chunkBadges = (badges, size) => {
  const rows = [];
  for (let index = 0; index < badges.length; index += size) {
    rows.push(badges.slice(index, index + size));
  }
  return rows;
};

const closeBadgeDetails = () => {
  document.querySelectorAll(".achievement-card").forEach((card) => {
    if (card.dataset.tooltipTimeout) {
      window.clearTimeout(Number(card.dataset.tooltipTimeout));
      delete card.dataset.tooltipTimeout;
    }
    card.classList.remove("show-tooltip");
  });
};

const bindBadgeDetailDismiss = () => {
  if (badgeDetailListenerBound) return;
  document.addEventListener("click", (event) => {
    if (!event.target.closest(".achievement-card")) {
      closeBadgeDetails();
    }
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeBadgeDetails();
    }
  });
  badgeDetailListenerBound = true;
};

const toggleBadgeDetail = (card, autoClose = false) => {
  const alreadyActive = card.classList.contains("show-tooltip");
  closeBadgeDetails();
  if (alreadyActive) return;
  card.classList.add("show-tooltip");
  if (autoClose) {
    if (card.dataset.tooltipTimeout) {
      window.clearTimeout(Number(card.dataset.tooltipTimeout));
    }
    const timeoutId = window.setTimeout(() => {
      card.classList.remove("show-tooltip");
      delete card.dataset.tooltipTimeout;
    }, 2200);
    card.dataset.tooltipTimeout = String(timeoutId);
  }
};

const buildBadgeCard = (badge, achievementData) => {
  const isUnlocked = Boolean(achievementData);
  const card = document.createElement("article");
  card.className = `achievement-card badge-${badge.rarity}`;
  card.dataset.state = isUnlocked ? "earned" : "";
  card.dataset.rarity = badge.rarity;
  card.dataset.unlocked = String(isUnlocked);
  card.setAttribute("tabindex", "0");
  card.setAttribute("role", isUnlocked && badge.link ? "link" : "button");
  card.setAttribute("aria-pressed", isUnlocked ? "true" : "false");

  let unlockedAt = null;
  if (achievementData?.earnedAt?.toDate) {
    unlockedAt = achievementData.earnedAt.toDate();
  } else if (achievementData?.earnedAt && typeof achievementData.earnedAt === 'string') {
    const [year, month, day] = achievementData.earnedAt.split('-').map(Number);
    unlockedAt = new Date(year, month - 1, day);
  } else if (achievementData?.unlockedAt) {
    unlockedAt = new Date(achievementData.unlockedAt);
  }
  const statusLabel = isUnlocked
    ? `Unlocked${unlockedAt ? ` · ${formatRelative(unlockedAt)}` : ""}`
    : "Locked";
  const detailCopy = isUnlocked ? badge.celebration || badge.description : badge.unlockHint || badge.description;

  card.innerHTML = `
    <div class="achievement-card__body">
      <div class="achievement-icon">${badge.icon}</div>
      <div class="achievement-text">
        <p class="achievement-name">${badge.name}</p>
        <p class="achievement-desc">${badge.description}</p>
      </div>
    </div>
    <div class="achievement-footer">
      <span class="achievement-status">${statusLabel}</span>
      <button type="button" class="badge-detail-button" aria-label="Details for ${badge.name}">
        ${isUnlocked ? "View lore" : "How to unlock"}
      </button>
    </div>
    <div class="achievement-tooltip" role="status">
      <span class="badge-rarity-pill">${RARITY_LABELS[badge.rarity] || "Sigil"}</span>
      <p>${detailCopy}</p>
    </div>
  `;

  const detailButton = card.querySelector(".badge-detail-button");
  if (detailButton) {
    detailButton.addEventListener("click", (event) => {
      event.stopPropagation();
      toggleBadgeDetail(card);
    });
  }

  const handleActivate = (event) => {
    if (isUnlocked && badge.link) {
      window.location.href = badge.link;
    } else {
      toggleBadgeDetail(card, true);
    }
    if (event) {
      event.preventDefault();
    }
  };

  card.addEventListener("click", (event) => {
    if (event.target.closest(".badge-detail-button")) return;
    handleActivate();
  });

  card.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      handleActivate(event);
    }
  });

  return card;
};

const findNextIncomplete = (completedMap) => {
  for (const day of DAY_LINKS) {
    if (!completedMap.has(day.id)) {
      return day;
    }
  }
  return DAY_LINKS[DAY_LINKS.length - 1];
};

const buildRecentDayItems = (entries) => {
  if (!state.elements.recentDaysList) return;
  state.elements.recentDaysList.innerHTML = "";
  if (!entries.length) {
    const li = document.createElement("li");
    li.textContent = "No recent completions yet.";
    state.elements.recentDaysList.append(li);
    return;
  }
  entries.forEach((entry) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <strong>${entry.label}</strong>
      <span>${entry.completed === false ? "Visited" : "Completed"}</span>
      <em>${formatRelative(entry.completedAt)}</em>
    `;
    state.elements.recentDaysList.append(li);
  });
};

const buildRecentComments = (comments) => {
  if (!state.elements.recentCommentsList) return;
  state.elements.recentCommentsList.innerHTML = "";
  if (!comments.length) {
    const li = document.createElement("li");
    li.textContent = "No comments yet.";
    state.elements.recentCommentsList.append(li);
    return;
  }
  comments.forEach((comment) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <p>${comment.preview}</p>
      <small>${comment.day || "Unknown day"}</small>
    `;
    state.elements.recentCommentsList.append(li);
  });
};

const buildReplyAlerts = (alerts) => {
  if (!state.elements.replyAlertsList || !state.elements.replySection) return;
  state.elements.replyAlertsList.innerHTML = "";
  if (!alerts.length) {
    state.elements.replySection.hidden = true;
    return;
  }
  alerts.forEach((alert) => {
    const li = document.createElement("li");
    li.innerHTML = `
      <strong>${alert.from || "Anonymous adept"}</strong>
      <span>${alert.preview}</span>
      <em>${formatRelative(alert.createdAt)}</em>
    `;
    if (alert.url) {
      li.addEventListener("click", () => {
        window.location.href = alert.url;
      });
      li.classList.add("activity-list__link");
    }
    state.elements.replyAlertsList.append(li);
  });
  state.elements.replySection.hidden = false;
};

const renderBadgeGrid = (achievements = {}) => {
  if (!state.elements.achievementGrid || !state.elements.achievementSection) return;
  bindBadgeDetailDismiss();
  state.elements.achievementSection.hidden = false;
  state.elements.achievementGrid.innerHTML = "";
  const rows = chunkBadges(BADGES, BADGE_ROW_SIZE);
  rows.forEach((row) => {
    const rowElement = document.createElement("div");
    rowElement.className = "achievement-row";
    row.forEach((badge) => {
      rowElement.append(buildBadgeCard(badge, achievements[badge.id]));
    });
    state.elements.achievementGrid.append(rowElement);
  });
  const hint = state.elements.nextAchievementHint;
  if (hint) {
    const unlockedCount = Object.keys(achievements || {}).length;
    if (unlockedCount >= BADGES.length) {
      hint.textContent = "All achievements unlocked. AuriLux honors your mastery.";
    } else if (unlockedCount >= 8) {
      hint.textContent = "Only the rarest sigils remain. Keep transmuting.";
    } else if (unlockedCount >= 4) {
      hint.textContent = "Great momentum. Continue daily rituals to unlock more.";
    } else {
      hint.textContent = "Sign the contract and complete Day 01 to ignite the first ember.";
    }
  }
};

const updateAchievements = (achievements) => {
  renderBadgeGrid(achievements || {});
};

const setQuickAction = (element, url, disabledMessage) => {
  if (!element) return;
  if (url) {
    element.disabled = false;
    element.onclick = () => {
      window.location.href = url;
    };
  } else {
    element.disabled = true;
    element.onclick = () => {
      alert(disabledMessage || "Complete lessons to unlock this action.");
    };
  }
};

const setDashboardPrimaryCTA = (next) => {
  const link = state.elements.dashboardContinue;
  if (!link) return;
  if (next?.url) {
    link.href = next.url;
    link.removeAttribute("aria-disabled");
    link.classList.remove("is-disabled");
    link.textContent = `Continue ${next.label}`;
  } else {
    link.href = "/day-01/";
    link.setAttribute("aria-disabled", "true");
    link.classList.add("is-disabled");
    link.textContent = "Continue Journey";
  }
};

const calculateRecentSuggestion = (entries, completedMap) => {
  if (!state.elements.currentSuggestion) return;
  if (!entries.length) {
    state.elements.currentSuggestion.textContent = "Begin Day 01 to receive guidance.";
    return;
  }
  const next = findNextIncomplete(completedMap);
  state.elements.currentSuggestion.innerHTML = `
    Your next portal beckons: <strong>${next.label}</strong>.
  `;
};

const loadDashboardData = async () => {
  if (!state.user || !state.enabled) {
    resetDashboardUi();
    return;
  }
  if (state.loading) return;
  state.loading = true;
  try {
    const commentQuery = query(collectionGroup(db, "messages"), where("userId", "==", state.user.uid));
    const replyQuery = query(collectionGroup(db, "replies"), where("parentAuthorId", "==", state.user.uid));
    const [progressSnapshot, reflectionsSnapshot, commentsSnapshot, replySnapshot, statsDoc, userDoc] = await Promise.all([
      getDocs(collection(db, "users", state.user.uid, "progress")),
      getDocs(collection(db, "users", state.user.uid, "reflections")),
      getDocs(commentQuery),
      getDocs(replyQuery),
      getDoc(doc(db, "users", state.user.uid, "stats", "daily")),
      getDoc(doc(db, "users", state.user.uid)),
    ]);

    const progressEntries = progressSnapshot.docs.map((docSnap) => ({
      id: docSnap.id,
      ...docSnap.data(),
    }));
    const statsData = statsDoc.exists() ? statsDoc.data() : {};
    const gamificationData = userDoc.exists() ? userDoc.data()?.gamification || {} : {};
    const completedCount = progressEntries.reduce(
      (total, entry) => total + (entry.completed === false ? 0 : 1),
      0
    );
    const daysValue =
      Number(
        statsData.totalDaysActive ??
          statsData.totalDaysCompleted ??
          gamificationData.totalCleared ??
          completedCount
      ) || 0;
    const reflectionsCount =
      Number(statsData.totalReflections ?? gamificationData.totalNotesWritten ?? reflectionsSnapshot.size) || 0;
    const commentsCount =
      Number(statsData.commentsPosted ?? gamificationData.commentsPosted ?? commentsSnapshot.size) || 0;
    const streakValue = Number(statsData.currentStreak ?? gamificationData.streak ?? 0);
    const achievementState =
      statsData.achievements ||
      gamificationData.achievements ||
      gamificationData.badges ||
      {};

    if (state.elements.journeySection) state.elements.journeySection.hidden = false;
    if (state.elements.journeyDays) {
      state.elements.journeyDays.textContent = `${daysValue} / 30`;
    }
    if (state.elements.journeyReflections) {
      state.elements.journeyReflections.textContent = String(reflectionsCount);
    }
    if (state.elements.journeyComments) {
      state.elements.journeyComments.textContent = String(commentsCount);
    }
    if (state.elements.journeyStreak) {
      state.elements.journeyStreak.textContent = String(streakValue);
    }

    const sortedProgress = progressEntries
      .map((entry) => ({
        ...entry,
        completed: entry.completed === false ? false : true,
        completedAt: entry.completedAt?.toDate ? entry.completedAt.toDate() : null,
        label: DAY_LINKS.find((day) => day.id === entry.id)?.label || entry.id,
      }))
      .sort((a, b) => {
        const aTime = a.completedAt?.getTime?.() || 0;
        const bTime = b.completedAt?.getTime?.() || 0;
        return bTime - aTime;
      });

    buildRecentDayItems(sortedProgress.slice(0, 5));
    if (state.elements.recentSection) state.elements.recentSection.hidden = false;

    const completedMap = new Map(
      progressEntries.map((entry) => [entry.id, { ...entry, completed: entry.completed === false ? false : true }])
    );
    calculateRecentSuggestion(sortedProgress, completedMap);

    const commentEntries = commentsSnapshot.docs
      .map((docSnap) => ({
        ...(docSnap.data() || {}),
      }))
      .sort((a, b) => {
        const aTime = a.createdAt?.toDate?.().getTime?.() || 0;
        const bTime = b.createdAt?.toDate?.().getTime?.() || 0;
        return bTime - aTime;
      })
      .slice(0, 5)
      .map((comment) => ({
        preview: comment.text?.slice?.(0, 80) || "Shared a reflection.",
        day: comment.dayId ? `Day ${comment.dayId.replace("day-", "")}` : "Community",
      }));
    buildRecentComments(commentEntries);

    const replyAlerts = replySnapshot.docs
      .map((docSnap) => ({
        ...(docSnap.data() || {}),
      }))
      .sort((a, b) => {
        const aTime = a.createdAt?.toDate?.().getTime?.() || 0;
        const bTime = b.createdAt?.toDate?.().getTime?.() || 0;
        return bTime - aTime;
      })
      .slice(0, 5)
      .map((reply) => {
        const dayNumber = reply.dayId ? reply.dayId.replace("day-", "") : "";
        const url = reply.dayId ? `/${reply.dayId}/#commentsSection` : "/day-01/#commentsSection";
        return {
          preview: reply.text?.slice?.(0, 80) || "Responded to your ritual.",
          from: reply.userName || "Anonymous",
          createdAt: reply.createdAt?.toDate ? reply.createdAt.toDate() : null,
          url,
          dayNumber,
        };
      });
    buildReplyAlerts(replyAlerts);

    updateAchievements(achievementState);
    const next = findNextIncomplete(completedMap);
    setDashboardPrimaryCTA(next);
    setQuickAction(
      state.elements.quickContinue,
      next.url,
      "Complete a lesson to unlock this action."
    );
    setQuickAction(state.elements.quickReflections, "/day-01/#reflectionGrid", null);
    const topComment = commentEntries[0];
    setQuickAction(
      state.elements.quickCommunity,
      topComment ? `/day-${topComment.day?.replace(/[^0-9]/g, "") || "01"}/#commentsSection` : "/day-01/#commentsSection",
      null
    );
    if (state.elements.quickSection) state.elements.quickSection.hidden = false;
  } catch (error) {
    console.error("Failed to load dashboard", error);
    resetDashboardUi();
  } finally {
    state.loading = false;
  }
};

export const initDashboard = ({ pageType }) => {
  if (!["home", "dashboard"].includes(pageType)) return;
  state.enabled = true;
  state.elements = {
    journeySection: document.getElementById("dashboardJourney"),
    journeyDays: document.getElementById("journeyDaysCount"),
    journeyStreak: document.getElementById("journeyStreak"),
    journeyReflections: document.getElementById("journeyReflections"),
    journeyComments: document.getElementById("journeyComments"),
    recentSection: document.getElementById("dashboardRecent"),
    recentDaysList: document.getElementById("recentDaysList"),
    recentCommentsList: document.getElementById("recentCommentsList"),
    currentSuggestion: document.getElementById("currentSuggestion"),
    achievementSection: document.getElementById("dashboardAchievements"),
    achievementGrid: document.getElementById("dashboardAchievementGrid"),
    nextAchievementHint: document.getElementById("nextAchievementHint"),
    quickSection: document.getElementById("dashboardQuick"),
    quickContinue: document.getElementById("quickContinue"),
    quickReflections: document.getElementById("quickReflections"),
    quickCommunity: document.getElementById("quickCommunity"),
    replySection: document.getElementById("replyAlertsSection"),
    replyAlertsList: document.getElementById("replyAlertsList"),
    dashboardContinue: document.getElementById("dashboardContinue"),
  };
  resetDashboardUi();
};

export const setDashboardUser = (user) => {
  if (!state.enabled) return;
  state.user = user;
  if (!user) {
    resetDashboardUi();
    return;
  }
  loadDashboardData();
};
