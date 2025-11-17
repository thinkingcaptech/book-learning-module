import { db } from "./firebase.js";
import { doc, getDoc, setDoc, serverTimestamp } from "firebase/firestore";
import { claimUsername, resolveUsernameUid, sanitizeUsername } from "./usernames.js";

const BADGES = [
  { id: "first_ember", name: "First Ember", description: "Complete Day 01.", icon: "🔥" },
  { id: "twin_flames", name: "Twin Flames", description: "Achieve a 2-day streak.", icon: "🔥🔥" },
  { id: "runic_momentum", name: "Runic Momentum", description: "Achieve a 5-day streak.", icon: "⚡" },
  { id: "forged_in_iron", name: "Forged in Iron", description: "Achieve a 10-day streak.", icon: "🛡️" },
  { id: "phoenix_ascendant", name: "Phoenix Ascendant", description: "Return after breaking a streak of 5+ days.", icon: "🦅" },
  { id: "archive_keeper", name: "Archive Keeper", description: "Complete 10 total days.", icon: "📚" },
  { id: "master_of_transmutation", name: "Master of Transmutation", description: "Complete 20 total days.", icon: "⚗️" },
  { id: "aurilux_ascendant", name: "AuriLux Ascendant", description: "Complete 30 total days.", icon: "👑" },
  { id: "scribe_of_the_forge", name: "Scribe of the Forge", description: "Write 10,000+ characters.", icon: "✍️" },
  { id: "voice_of_the_citadel", name: "Voice of the Citadel", description: "Post 10 comments and earn 25 likes.", icon: "💬" },
  { id: "guide_of_seekers", name: "Guide of Seekers", description: "Help 5 people by replying to comments.", icon: "🧭" },
  { id: "circle_builder", name: "Circle Builder", description: "Get comments on 10 different days.", icon: "🔄" },
  { id: "midnight_alchemist", name: "Midnight Alchemist", description: "Complete a ritual after 10 PM.", icon: "🌙" },
  { id: "dawn_practitioner", name: "Dawn Practitioner", description: "Complete a ritual before 8 AM.", icon: "🌅" },
  { id: "depth_dweller", name: "Depth Dweller", description: "Average 200+ characters per note.", icon: "💡" },
  { id: "thorough_auditor", name: "Thorough Auditor", description: "Complete all audit questions.", icon: "✅" },
];

const state = {
  enabled: false,
  user: null,
  targetId: null,
  requestedId: null,
  requestedUsername: null,
  mode: "view",
  elements: {},
  currentProfile: {},
  stats: {},
};

const setStatus = (message, type = "") => {
  if (!state.elements.status) return;
  if (!message) {
    state.elements.status.hidden = true;
    state.elements.status.textContent = "";
    return;
  }
  state.elements.status.hidden = false;
  state.elements.status.textContent = message;
  if (type) {
    state.elements.status.dataset.state = type;
  } else {
    delete state.elements.status.dataset.state;
  }
};

const formatInterests = (interests = []) => {
  if (!interests.length) return "Influence • Systems • Leadership";
  return interests.join(" • ");
};

const formatDate = (date) =>
  date?.toLocaleDateString?.(undefined, { month: "short", day: "numeric" }) || "recently";

const populateProfile = (profile = {}, stats = {}) => {
  const { displayName, headline, role, company, bio, interests = [], nextGoal, username } = profile;
  if (state.elements.name) state.elements.name.textContent = displayName || "Adept of the Citadel";
  if (state.elements.headline)
    state.elements.headline.textContent = headline || "Practitioner of the AuriLux Influence System";
  if (state.elements.handle) state.elements.handle.textContent = username ? `@${username}` : "";
  if (state.elements.role) state.elements.role.textContent = role || "Seeker";
  if (state.elements.company) state.elements.company.textContent = company || "Independent";
  if (state.elements.bio) state.elements.bio.textContent = bio || "This adept is still writing their story.";
  if (state.elements.interests) state.elements.interests.textContent = formatInterests(interests);
  if (state.elements.nextGoal) {
    state.elements.nextGoal.textContent = nextGoal || "Define your next milestone inside the crucible.";
  }

  if (state.elements.days) state.elements.days.textContent = String(stats.totalCleared || 0);
  if (state.elements.streak) state.elements.streak.textContent = String(stats.currentStreak || 0);
};

const populateEditForm = (profile = {}) => {
  if (state.elements.usernameInput) state.elements.usernameInput.value = profile.username || "";
  if (state.elements.headlineInput) state.elements.headlineInput.value = profile.headline || "";
  if (state.elements.roleInput) state.elements.roleInput.value = profile.role || "";
  if (state.elements.companyInput) state.elements.companyInput.value = profile.company || "";
  if (state.elements.interestsInput) state.elements.interestsInput.value = profile.interests?.join(", ") || "";
  if (state.elements.nextGoalInput) state.elements.nextGoalInput.value = profile.nextGoal || "";
  if (state.elements.bioInput) state.elements.bioInput.value = profile.bio || "";
};

const renderAchievements = (achievements = {}) => {
  if (!state.elements.achievementGrid || !state.elements.achievementsSection) return;
  state.elements.achievementsSection.hidden = false;
  state.elements.achievementGrid.innerHTML = "";
  const unlockedKeys = Object.keys(achievements || {}).filter((key) => Boolean(achievements[key]));

  BADGES.forEach((badge) => {
    const entry = achievements[badge.id];
    const isUnlocked = Boolean(entry);
    const earnedAt =
      entry?.earnedAt?.toDate?.() ||
      (entry?.earnedAt && typeof entry.earnedAt.toDate === "function" && entry.earnedAt.toDate()) ||
      null;
    const statusLabel = isUnlocked
      ? `Unlocked${earnedAt ? ` • ${formatDate(earnedAt)}` : ""}`
      : "Locked";

    const card = document.createElement("article");
    card.className = `achievement-card profile-achievement-card badge-${badge.rarity}`;
    card.dataset.state = isUnlocked ? "earned" : "locked";
    card.innerHTML = `
      <div class="achievement-icon">${badge.icon}</div>
      <div class="achievement-text">
        <p class="achievement-name">${badge.name}</p>
        <p class="achievement-desc">${badge.description}</p>
      </div>
      <span class="achievement-status">${statusLabel}</span>
    `;
    state.elements.achievementGrid.append(card);
  });

  const hint = state.elements.achievementHint;
  if (hint) {
    if (unlockedKeys.length >= BADGES.length) {
      hint.textContent = "All sigils unlocked. This adept shines brightest.";
    } else if (unlockedKeys.length >= 8) {
      hint.textContent = "Only the rarest sigils remain. Keep transmuting.";
    } else if (unlockedKeys.length > 0) {
      hint.textContent = "Steady momentum—more achievements await.";
    } else {
      hint.textContent = "Complete Day 01 to ignite your first sigil.";
    }
  }
};

const updateEditControls = () => {
  const isOwner = state.user?.uid === state.targetId;
  if (state.elements.editTrigger) {
    if (isOwner) {
      const url = `/profile-edit/?uid=${encodeURIComponent(state.targetId)}`;
      state.elements.editTrigger.hidden = false;
      state.elements.editTrigger.setAttribute("href", url);
    } else {
      state.elements.editTrigger.hidden = true;
    }
  }
  if (state.mode === "edit") {
    if (!isOwner) {
      setStatus("You can only edit your own profile.", "error");
      state.elements.editForm?.setAttribute("hidden", "true");
    } else {
      state.elements.editForm?.removeAttribute("hidden");
    }
  }
};

const resolveTargetId = async () => {
  if (state.requestedId) return state.requestedId;
  if (state.requestedUsername) {
    return await resolveUsernameUid(state.requestedUsername);
  }
  return state.user?.uid || null;
};

const saveProfile = async (event) => {
  event.preventDefault();
  if (!state.user || state.user.uid !== state.targetId) return;
  try {
    const existingUsername = state.currentProfile.username || "";
    const requestedUsername = state.elements.usernameInput?.value.trim() || "";
    let finalUsername = existingUsername;
    if (!existingUsername && !requestedUsername) {
      throw new Error("Username is required.");
    }
    if (requestedUsername && requestedUsername !== existingUsername) {
      finalUsername = await claimUsername({
        uid: state.user.uid,
        desired: requestedUsername,
        previous: existingUsername,
      });
    }
    const timestamp = serverTimestamp();
    const payload = {
      displayName: state.user.displayName || state.currentProfile.displayName || state.user.email || "Adept",
      headline: state.elements.headlineInput.value.trim(),
      role: state.elements.roleInput.value.trim(),
      company: state.elements.companyInput.value.trim(),
      interests: state.elements.interestsInput.value
        .split(",")
        .map((part) => part.trim())
        .filter(Boolean),
      nextGoal: state.elements.nextGoalInput.value.trim(),
      bio: state.elements.bioInput.value.trim(),
      updatedAt: timestamp,
      username: finalUsername || existingUsername,
    };
    await setDoc(doc(db, "profiles", state.user.uid), payload, { merge: true });
    await setDoc(
      doc(db, "users", state.user.uid),
      {
        username: payload.username,
        headline: payload.headline,
        role: payload.role,
        company: payload.company,
        nextGoal: payload.nextGoal,
        updatedAt: timestamp,
      },
      { merge: true }
    );
    setStatus("Profile updated.", "success");
    await loadProfile();
    setTimeout(() => setStatus(""), 2500);
  } catch (error) {
    console.error("Failed to update profile", error);
    setStatus(error.message || "Unable to update profile.", "error");
  }
};

const loadProfile = async () => {
  state.targetId = await resolveTargetId();
  if (!state.targetId) {
    const message = state.requestedUsername
      ? "No adept found with that username."
      : "Specify a profile with ?uid= or log in to view your own.";
    setStatus(message, "error");
    return;
  }
  setStatus("Loading profile...", "pending");
  try {
    const [profileSnap, statsSnap, userSnap] = await Promise.all([
      getDoc(doc(db, "profiles", state.targetId)),
      getDoc(doc(db, "users", state.targetId, "stats", "daily")),
      getDoc(doc(db, "users", state.targetId)),
    ]);
    const profile = profileSnap.exists() ? profileSnap.data() : {};
    const statsData = statsSnap.exists() ? statsSnap.data() : {};
    const gamificationData = userSnap.exists() ? userSnap.data()?.gamification || {} : {};

    const gamificationCleared =
      gamificationData.totalCleared ??
      Object.keys(gamificationData.completedDays || {}).length;

    // Merge legacy stats achievements with gamification badge achievements,
    // giving preference to the richer gamification data and their IDs.
    const legacyStatsAchievements = statsData.achievements || {};
    const gamificationAchievements = gamificationData.achievements || {};
    const mergedAchievements = { ...legacyStatsAchievements };

    Object.entries(gamificationAchievements).forEach(([key, value]) => {
      if (!value) return;
      mergedAchievements[key] = value;
    });

    const stats = {
      totalCleared:
        statsData.totalCleared ??
        statsData.totalDaysActive ??
        gamificationCleared ??
        0,
      currentStreak: statsData.currentStreak ?? gamificationData.streak ?? 0,
      achievements: Object.keys(mergedAchievements).length
        ? mergedAchievements
        : profile.achievements || {},
    };
    state.currentProfile = profile;
    state.stats = stats;
    populateProfile(profile, stats);
    renderAchievements(stats.achievements);
    const isOwner = state.user?.uid === state.targetId;
    if (state.mode === "edit" && !isOwner) {
      setStatus("You can only edit your own profile.", "error");
      return;
    }
    if (isOwner) {
      populateEditForm(profile);
    }
    updateEditControls();
    setStatus("", "");
  } catch (error) {
    console.error("Failed to load profile", error);
    setStatus("Unable to load profile. Please refresh.", "error");
  }
};

export const initProfile = ({ pageType }) => {
  if (!["profile", "profile-edit"].includes(pageType)) return;
  state.enabled = true;
  state.mode = pageType === "profile-edit" ? "edit" : "view";
  const params = new URLSearchParams(window.location.search);
  state.requestedId = params.get("uid");
  state.requestedUsername = sanitizeUsername(params.get("username") || "");
  state.elements = {
    name: document.getElementById("profileName"),
    headline: document.getElementById("profileHeadline"),
    handle: document.getElementById("profileHandle"),
    role: document.getElementById("profileRole"),
    company: document.getElementById("profileCompany"),
    interests: document.getElementById("profileInterests"),
    bio: document.getElementById("profileBio"),
    nextGoal: document.getElementById("profileNextGoal"),
    days: document.getElementById("profileDays"),
    streak: document.getElementById("profileStreak"),
    editTrigger: document.getElementById("profileEditTrigger"),
    status: document.getElementById("profileStatus"),
    editForm: document.getElementById("profileEditForm"),
    headlineInput: document.getElementById("profileHeadlineInput"),
    roleInput: document.getElementById("profileRoleInput"),
    companyInput: document.getElementById("profileCompanyInput"),
    interestsInput: document.getElementById("profileInterestsInput"),
    nextGoalInput: document.getElementById("profileNextGoalInput"),
    bioInput: document.getElementById("profileBioInput"),
    usernameInput: document.getElementById("profileUsernameInput"),
    achievementsSection: document.getElementById("profileAchievements"),
    achievementGrid: document.getElementById("profileAchievementGrid"),
    achievementHint: document.getElementById("profileAchievementHint"),
  };
  if (state.elements.status) {
    state.elements.status.hidden = true;
  }
  if (state.elements.editForm) {
    state.elements.editForm.addEventListener("submit", saveProfile);
  }
};

export const setProfileUser = (user) => {
  if (!state.enabled) return;
  state.user = user;
  loadProfile();
};

