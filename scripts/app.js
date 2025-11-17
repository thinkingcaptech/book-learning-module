import { app, db, auth } from "./firebase.js";
import {
  doc,
  setDoc,
  getDoc,
  serverTimestamp,
} from "firebase/firestore";
import {
  onAuthStateChanged,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
  updateProfile,
} from "firebase/auth";
import { getFunctions, httpsCallable } from "firebase/functions";

const body = document.body;
const dayId = body.dataset.dayId || null;
const requiresAuth = body.dataset.requiresAuth === "true";
const pageType = body.dataset.pageType || "general";
const prevDayUrl = body.dataset.prevDayUrl || "";
const nextDayUrlFromBody = body.dataset.nextDayUrl || "";
const saveStatusEl = document.getElementById("saveStatus");
const aiButton = document.getElementById("aiReflectionButton");
const aiStatus = document.getElementById("aiReflectionStatus");
const aiOutput = document.getElementById("aiReflectionOutput");
const nextDayButton = document.getElementById("nextDayButton");
const focusInput = document.querySelector('[data-response-field="focusReflection"]');
const practicumInput = document.querySelector('[data-response-field="practicumPlan"]');
const auditInput = document.querySelector('[data-response-field="auditAnswer"]');
const xpProgressFill = document.getElementById("xpProgressFill");
const xpProgressMeter = document.getElementById("xpProgressMeter");
const xpProgressLabel = document.getElementById("xpProgressLabel");
const levelLabel = document.getElementById("playerLevelLabel");
const streakCount = document.getElementById("streakCount");
const clearedCount = document.getElementById("clearedCount");
const gamificationSummary = document.getElementById("gamificationSummary");
const ritualPanels = document.querySelectorAll("[data-panel-field]");
const completionBanner = document.getElementById("completionBanner");
const completionTitle = document.getElementById("completionTitle");
const completionNote = document.getElementById("completionNote");
const badgeGrid = document.getElementById("badgeGrid");
const badgeCards = badgeGrid ? Array.from(badgeGrid.querySelectorAll("[data-badge-key]")) : [];
const ritualProgressLabel = document.getElementById("ritualProgressLabel");
const gamificationFlyout = document.getElementById("gamificationFlyout");
const gamificationToggle = document.getElementById("gamificationToggle");
const gamificationToggleStatus = document.getElementById("gamificationToggleStatus");
const gamificationOverlay = document.getElementById("gamificationOverlay");
const installBanner = document.getElementById("installBanner");
const installBannerTitle = document.getElementById("installBannerTitle");
const installBannerCopy = document.getElementById("installBannerCopy");
const installConfirmButton = document.getElementById("installConfirmButton");
const installDismissButton = document.getElementById("installDismissButton");
const mobileLevelValue = document.getElementById("mobileLevelValue");
const mobileDaysValue = document.getElementById("mobileDaysValue");

const authPrimaryAction = document.getElementById("authPrimaryAction");
const signOutButton = document.getElementById("signOutButton");
const userGreeting = document.getElementById("userGreeting");

const authForm = document.getElementById("authForm");
const emailInput = document.getElementById("authEmail");
const passwordInput = document.getElementById("authPassword");
const displayNameInput = document.getElementById("displayName");
const authMessage = document.getElementById("authMessage");

// Derive auth mode from page type so dedicated login/signup pages behave correctly.
let authMode = pageType === "signup" ? "signup" : "login";
let currentUser = null;
const debounceRegistry = new Map();
const functionsInstance = getFunctions(app, "us-central1");
const generateReflectionFn = httpsCallable(functionsInstance, "generateReflection");
const TOTAL_DAYS = 30;
const LEVEL_XP = 250;
const XP_PER_COMPLETION = 50;
const MIN_RITUAL_LENGTH = 20;
const RITUAL_FIELDS = ["focusReflection", "practicumPlan", "auditAnswer"];
const BADGE_LIBRARY = {
  firstEntry: {
    label: "First Ember",
    predicate: (state) => state.totalCleared >= 1,
  },
  fiveDayStreak: {
    label: "Runic Momentum",
    predicate: (state) => state.streak >= 5,
  },
  tenLessons: {
    label: "Archive Keeper",
    predicate: (state) => state.totalCleared >= 10,
  },
  fullCourse: {
    label: "AuriLux Ascendant",
    predicate: (state) => state.totalCleared >= TOTAL_DAYS,
  },
};

const responseState = {
  focusReflection: "",
  practicumPlan: "",
  auditAnswer: "",
  aiReflection: "",
  completed: false,
};

const gamificationState = {
  xp: 0,
  level: 1,
  streak: 0,
  totalCleared: 0,
  completedDays: {},
  achievements: {},
  lastCompletionDate: null,
};

const getBestDisplayName = (user) => {
  if (!user) return "Adept";
  if (user.displayName && user.displayName.trim()) return user.displayName.trim();
  if (user.email) {
    const [handle] = user.email.split("@");
    if (handle) return handle;
  }
  return "Adept";
};

const getResumeDayNumber = () => {
  const completed = gamificationState.completedDays || {};
  let maxDay = 0;
  Object.keys(completed).forEach((key) => {
    const match = key.match(/day-(\d+)/i);
    if (!match) return;
    const numeric = parseInt(match[1], 10);
    if (!Number.isNaN(numeric)) {
      maxDay = Math.max(maxDay, numeric);
    }
  });
  if (maxDay <= 0) {
    return 1;
  }
  return Math.min(maxDay + 1, TOTAL_DAYS);
};

const updateHomeHero = (user) => {
  if (pageType !== "home") return;
  const heroOverlay = document.querySelector(".aurilux-hero .hero-overlay");
  if (!heroOverlay) return;

  const eyebrow = heroOverlay.querySelector(".eyebrow");
  const heading = heroOverlay.querySelector("h2");
  const bodyCopy = heroOverlay.querySelector("p:not(.eyebrow)");
  const actions = heroOverlay.querySelector(".hero-actions");
  const primaryCta = actions?.querySelector(".btn-primary");
  const secondaryCta = actions?.querySelector(".btn-secondary");

  if (!user) {
    // Keep default copy and CTAs for guests.
    return;
  }

  const name = getBestDisplayName(user);
  const resumeDay = getResumeDayNumber();
  const cleared = gamificationState.totalCleared || 0;
  const streak = gamificationState.streak || 0;
  const paddedDay = String(resumeDay).padStart(2, "0");
  const resumeHref = `/day-${paddedDay}/`;

  if (eyebrow) {
    eyebrow.textContent = "Welcome back";
  }
  if (heading) {
    heading.textContent = `Welcome back, ${name}.`;
  }
  if (bodyCopy) {
    const progressLabel =
      cleared > 0 ? `${cleared}/${TOTAL_DAYS} days transmuted` : "Your crucible awaits its first spark";
    const streakLabel = streak > 0 ? `Current streak: ${streak} day${streak === 1 ? "" : "s"}.` : "No active streak yet.";
    bodyCopy.textContent = `${progressLabel}. ${streakLabel} Resume your ritual where you left off.`;
  }

  if (primaryCta) {
    primaryCta.textContent = cleared > 0 ? `Resume Day ${paddedDay}` : "Begin Day 01";
    primaryCta.href = resumeHref;
    primaryCta.dataset.auriluxDestination = resumeHref;
  }

  if (secondaryCta) {
    secondaryCta.textContent = "Review Day 01";
    secondaryCta.href = DAY_ENTRY_URL;
    secondaryCta.dataset.auriluxDestination = DAY_ENTRY_URL;
  }
};

const DAY_ENTRY_URL = "/day-01/";
const LOGIN_URL = "/login/";
const AURILUX_CELEBRATION_MS = 5000;
const AURILUX_TRANSITION_MS = 5000;
const homeTransitionOverlay = document.getElementById("auriluxTransitionOverlay");
const homeTransitionVideo = document.getElementById("auriluxTransitionVideo");
const homeTransitionTriggers = document.querySelectorAll("[data-aurilux-destination]");
const mobileFlyoutQuery =
  typeof window !== "undefined" && window.matchMedia ? window.matchMedia("(max-width: 768px)") : null;
let toggleStatusTimeoutId = null;
let deferredInstallPrompt = null;
let installPromptDismissed = false;
const defaultInstallTitle = installBannerTitle?.textContent || "Install AuriLux";
const defaultInstallCopy =
  installBannerCopy?.textContent || "Pin the Luminous Ledger to your home screen for instant access.";
const defaultInstallButtonLabel = installConfirmButton?.textContent || "Install";
let flyoutAutoCloseTimer = null;
const defaultCrestTitle = completionTitle?.textContent || "";
const defaultCrestNote = completionNote?.textContent || "";
let lastCompletedPanels = 0;

const showSaveMessage = (message, tone = "neutral") => {
  if (!saveStatusEl) return;
  saveStatusEl.textContent = message;
  saveStatusEl.dataset.tone = tone;
};

const shouldUseFlyoutToggle = () => Boolean(mobileFlyoutQuery?.matches);

const setToggleStatusLabel = (text, { temporary = false } = {}) => {
  if (!gamificationToggleStatus) return;
  gamificationToggleStatus.textContent = text;
  if (toggleStatusTimeoutId) {
    clearTimeout(toggleStatusTimeoutId);
    toggleStatusTimeoutId = null;
  }
  if (temporary) {
    toggleStatusTimeoutId = window.setTimeout(() => {
      const open = gamificationFlyout?.dataset.state === "open";
      gamificationToggleStatus.textContent = open ? "Tracking" : "Collapsed";
    }, 3500);
  }
};

const setFlyoutState = (open, reason = "manual") => {
  if (!gamificationFlyout) return;
  if (!shouldUseFlyoutToggle()) {
    gamificationFlyout.dataset.state = "open";
    if (gamificationToggle) {
      gamificationToggle.hidden = true;
      gamificationToggle.setAttribute("aria-expanded", "true");
    }
    if (gamificationOverlay) {
      gamificationOverlay.dataset.active = "false";
    }
    return;
  }
  gamificationFlyout.dataset.state = open ? "open" : "closed";
  if (gamificationToggle) {
    gamificationToggle.hidden = false;
    gamificationToggle.setAttribute("aria-expanded", String(open));
  }
  setToggleStatusLabel(open ? "Tracking" : "Collapsed");
  if (reason !== "manual" && open) {
    gamificationFlyout.dataset.lastTrigger = reason;
  }
  if (gamificationOverlay) {
    gamificationOverlay.dataset.active = shouldUseFlyoutToggle() && open ? "true" : "false";
  }
  if (!open && flyoutAutoCloseTimer) {
    clearTimeout(flyoutAutoCloseTimer);
    flyoutAutoCloseTimer = null;
  }
};

const requestFlyoutAttention = (reason, statusText, options = {}) => {
  if (!shouldUseFlyoutToggle()) return;
  const { autoCloseMs = 2200 } = options;
  setFlyoutState(true, reason);
  if (statusText) {
    setToggleStatusLabel(statusText, { temporary: true });
  }
  if (flyoutAutoCloseTimer) {
    clearTimeout(flyoutAutoCloseTimer);
  }
  if (autoCloseMs > 0) {
    flyoutAutoCloseTimer = window.setTimeout(() => {
      setFlyoutState(false, "auto");
    }, autoCloseMs);
  }
};

const syncFlyoutToViewport = () => {
  if (!gamificationFlyout) return;
  if (!shouldUseFlyoutToggle()) {
    gamificationFlyout.dataset.state = "open";
    if (gamificationToggle) {
      gamificationToggle.hidden = true;
      gamificationToggle.setAttribute("aria-expanded", "true");
    }
     if (gamificationOverlay) {
       gamificationOverlay.dataset.active = "false";
     }
    return;
  }
  if (!gamificationFlyout.dataset.state) {
    gamificationFlyout.dataset.state = "closed";
  }
  setFlyoutState(gamificationFlyout.dataset.state === "open");
  if (gamificationToggle) {
    gamificationToggle.hidden = false;
  }
};

const showInstallBanner = () => {
  if (!installBanner || installPromptDismissed || !deferredInstallPrompt) return;
  installBanner.dataset.mode = "prompt";
  if (installBannerTitle) {
    installBannerTitle.textContent = defaultInstallTitle;
  }
  if (installBannerCopy) {
    installBannerCopy.textContent = defaultInstallCopy;
  }
  if (installConfirmButton) {
    installConfirmButton.textContent = defaultInstallButtonLabel;
  }
  installBanner.hidden = false;
  installBanner.classList.add("install-banner--visible");
};

const hideInstallBanner = () => {
  if (!installBanner) return;
  installBanner.classList.remove("install-banner--visible");
  installBanner.hidden = true;
  installBanner.dataset.mode = "prompt";
  if (installBannerTitle) {
    installBannerTitle.textContent = defaultInstallTitle;
  }
  if (installBannerCopy) {
    installBannerCopy.textContent = defaultInstallCopy;
  }
  if (installConfirmButton) {
    installConfirmButton.textContent = defaultInstallButtonLabel;
  }
};

if (mobileFlyoutQuery?.addEventListener) {
  mobileFlyoutQuery.addEventListener("change", syncFlyoutToViewport);
} else if (mobileFlyoutQuery?.addListener) {
  mobileFlyoutQuery.addListener(syncFlyoutToViewport);
}

syncFlyoutToViewport();

if (gamificationToggle) {
  gamificationToggle.addEventListener("click", () => {
    const currentlyOpen = gamificationFlyout?.dataset.state === "open";
    setFlyoutState(!currentlyOpen);
    if (!currentlyOpen && flyoutAutoCloseTimer) {
      clearTimeout(flyoutAutoCloseTimer);
      flyoutAutoCloseTimer = null;
    }
  });
}

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  deferredInstallPrompt = event;
  if (!installPromptDismissed) {
    showInstallBanner();
  }
});

window.addEventListener("appinstalled", () => {
  deferredInstallPrompt = null;
  hideInstallBanner();
});

if (installConfirmButton) {
  installConfirmButton.addEventListener("click", async () => {
    if (!deferredInstallPrompt) {
      return;
    }
    deferredInstallPrompt.prompt();
    try {
      const choice = await deferredInstallPrompt.userChoice;
      if (choice.outcome !== "accepted") {
        installPromptDismissed = true;
      }
      hideInstallBanner();
    } finally {
      deferredInstallPrompt = null;
    }
  });
}

if (installDismissButton) {
  installDismissButton.addEventListener("click", () => {
    installPromptDismissed = true;
    hideInstallBanner();
  });
}

const formatDateKey = (date) => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
};

const parseDateKey = (key) => {
  if (!key) return null;
  const [year, month, day] = key.split("-").map(Number);
  if ([year, month, day].some(Number.isNaN)) {
    return null;
  }
  return new Date(year, month - 1, day);
};

const dayDelta = (fromKey, toKey) => {
  const fromDate = parseDateKey(fromKey);
  const toDate = parseDateKey(toKey);
  if (!fromDate || !toDate) return null;
  const diffMs = toDate.getTime() - fromDate.getTime();
  return Math.round(diffMs / 86400000);
};

const deriveLevel = (xp) => Math.max(1, Math.floor((xp || 0) / LEVEL_XP) + 1);

const calculateStreak = (todayKey) => {
  if (!gamificationState.lastCompletionDate) {
    return 1;
  }
  const delta = dayDelta(gamificationState.lastCompletionDate, todayKey);
  if (delta === null) {
    return gamificationState.streak || 1;
  }
  if (delta === 0) {
    return gamificationState.streak || 1;
  }
  if (delta === 1) {
    return (gamificationState.streak || 0) + 1;
  }
  return 1;
};

const updateCompletionBanner = (message, title = "Ritual Complete") => {
  if (!completionBanner) return;
  completionBanner.dataset.state = "complete";
  if (completionTitle) {
    completionTitle.textContent = title;
  }
  if (completionNote) {
    completionNote.textContent = message;
  }
  requestFlyoutAttention("ritual-complete", "Ritual complete", { autoCloseMs: 4500 });
};

const setPanelState = (panel, state) => {
  panel.dataset.fieldState = state || "";
  const input = panel.querySelector(".alchemy-input");
  if (input) {
    input.dataset.fieldState = state || "";
  }
};

const triggerPanelCelebration = () => {
  ritualPanels.forEach((panel) => {
    panel.classList.add("panel-celebrate");
    setTimeout(() => {
      panel.classList.remove("panel-celebrate");
    }, 1500);
  });
  if (completionBanner) {
    completionBanner.classList.add("ritual-crest--flash");
    setTimeout(() => completionBanner.classList.remove("ritual-crest--flash"), 1500);
  }
};

const refreshRitualChecklist = () => {
  if (!ritualPanels.length) return;
  let completedCount = 0;
  ritualPanels.forEach((panel) => {
    const field = panel.dataset.panelField;
    const value = (responseState[field] ?? "").toString().trim();
    if (value.length >= MIN_RITUAL_LENGTH) {
      setPanelState(panel, "complete");
      completedCount += 1;
    } else if (value.length > 0) {
      setPanelState(panel, "active");
    } else {
      setPanelState(panel, "");
    }
  });
  if (ritualProgressLabel) {
    ritualProgressLabel.textContent = `${completedCount} / ${RITUAL_FIELDS.length} rituals complete`;
  }
  if (completionBanner && !responseState.completed) {
    if (completedCount === RITUAL_FIELDS.length) {
      completionBanner.dataset.state = "primed";
      if (completionTitle) completionTitle.textContent = "Ready to Mint";
      if (completionNote) completionNote.textContent = "Seal your answers to bank XP.";
    } else {
      completionBanner.dataset.state = "";
      if (completionTitle) completionTitle.textContent = defaultCrestTitle;
      if (completionNote) completionNote.textContent = defaultCrestNote;
    }
  }
  if (completedCount === RITUAL_FIELDS.length && lastCompletedPanels !== completedCount) {
    triggerPanelCelebration();
  }
  lastCompletedPanels = completedCount;
};

const isRitualComplete = () =>
  RITUAL_FIELDS.every((field) => (responseState[field] || "").trim().length >= MIN_RITUAL_LENGTH);

const updateBadgeUi = () => {
  if (!badgeCards.length) return;
  badgeCards.forEach((card) => {
    const key = card.dataset.badgeKey;
    const statusEl = card.querySelector(".badge-status");
    const isEarned = Boolean(gamificationState.achievements[key]);
    if (isEarned) {
      card.dataset.state = "earned";
      if (statusEl) statusEl.textContent = "Earned";
    } else {
      card.dataset.state = "";
      if (statusEl) statusEl.textContent = "Locked";
    }
  });
};

const updateGamificationUi = () => {
  if (levelLabel) {
    levelLabel.textContent = String(gamificationState.level || 1);
  }
  if (mobileLevelValue) {
    mobileLevelValue.textContent = String(gamificationState.level || 1);
  }
  if (streakCount) {
    streakCount.textContent = String(gamificationState.streak || 0);
  }
  if (clearedCount) {
    clearedCount.textContent = `${gamificationState.totalCleared || 0} / ${TOTAL_DAYS}`;
  }
  if (mobileDaysValue) {
    mobileDaysValue.textContent = `${gamificationState.totalCleared || 0} / ${TOTAL_DAYS}`;
  }
  if (gamificationSummary) {
    const cleared = gamificationState.totalCleared || 0;
    const remaining = Math.max(TOTAL_DAYS - cleared, 0);
    gamificationSummary.textContent = `Cleared ${cleared}/${TOTAL_DAYS} lessons · ${
      gamificationState.streak || 0
    }-day streak · ${remaining} rituals remain.`;
  }
  const xp = gamificationState.xp || 0;
  const level = gamificationState.level || deriveLevel(xp);
  const xpIntoLevel = xp % LEVEL_XP;
  const xpPercent = Math.min(100, (xpIntoLevel / LEVEL_XP) * 100);
  if (xpProgressFill) {
    xpProgressFill.style.width = `${xpPercent}%`;
  }
  if (xpProgressMeter) {
    xpProgressMeter.setAttribute("aria-valuenow", Math.round(xpIntoLevel).toString());
    xpProgressMeter.setAttribute("aria-valuemax", LEVEL_XP.toString());
  }
  if (xpProgressLabel) {
    xpProgressLabel.textContent = `${xpIntoLevel} / ${LEVEL_XP} XP to level ${level + 1}`;
  }
  updateBadgeUi();
};

const unlockEligibleBadges = () => {
  const unlocked = [];
  Object.entries(BADGE_LIBRARY).forEach(([key, config]) => {
    if (gamificationState.achievements[key]) return;
    if (config.predicate(gamificationState)) {
      gamificationState.achievements[key] = {
        earnedAt: formatDateKey(new Date()),
        label: config.label,
      };
      unlocked.push(key);
    }
  });
  return unlocked;
};

const mintGamificationRewards = async () => {
  if (!currentUser || !dayId) return { xpGain: 0, newlyUnlocked: [] };
  const xpGain = XP_PER_COMPLETION;
  const todayKey = formatDateKey(new Date());
  gamificationState.completedDays = {
    ...gamificationState.completedDays,
    [dayId]: true,
  };
  gamificationState.xp = (gamificationState.xp || 0) + xpGain;
  gamificationState.streak = calculateStreak(todayKey);
  gamificationState.lastCompletionDate = todayKey;
  gamificationState.totalCleared = Object.keys(gamificationState.completedDays).length;
  gamificationState.level = deriveLevel(gamificationState.xp);
  const newlyUnlocked = unlockEligibleBadges();
  if (newlyUnlocked.length) {
    requestFlyoutAttention("badge-unlock", "Sigil unlocked", { autoCloseMs: 4000 });
  }

  const userRef = doc(db, "users", currentUser.uid);
  await setDoc(
    userRef,
    {
      gamification: {
        xp: gamificationState.xp,
        streak: gamificationState.streak,
        level: gamificationState.level,
        totalCleared: gamificationState.totalCleared,
        lastCompletionDate: gamificationState.lastCompletionDate,
        completedDays: gamificationState.completedDays,
        achievements: gamificationState.achievements,
        updatedAt: serverTimestamp(),
      },
    },
    { merge: true }
  );

  updateGamificationUi();
  return { xpGain, newlyUnlocked };
};

const recordDayCompletion = async () => {
  if (!ensureSignedIn() || !dayId) return;
  try {
    const responseRef = doc(db, "users", currentUser.uid, "responses", dayId);
    await setDoc(
      responseRef,
      {
        completed: true,
        completedAt: serverTimestamp(),
      },
      { merge: true }
    );

    if (gamificationState.completedDays[dayId]) {
      updateCompletionBanner("Ritual already synced. Keep forging ahead.");
      return;
    }

    const { xpGain, newlyUnlocked } = await mintGamificationRewards();
    const notes = [`+${xpGain} XP minted`, `Streak ${gamificationState.streak}d`];
    if (newlyUnlocked.length) {
      const unlockedLabels = newlyUnlocked
        .map((key) => BADGE_LIBRARY[key]?.label || key)
        .join(", ");
      notes.push(`Unlocked: ${unlockedLabels}`);
    }
    updateCompletionBanner(notes.join(" · "));
    showSaveMessage("Progress synced + XP minted.", "success");
  } catch (error) {
    console.error(error);
    responseState.completed = false;
    showSaveMessage("Could not mint XP. Try again.", "error");
  }
};

const evaluateDayCompletion = () => {
  if (!dayId) return;
  if (responseState.completed) {
    updateCompletionBanner("Ritual synced. Keep momentum alive.");
    return;
  }
  if (!isRitualComplete()) return;
  responseState.completed = true;
  recordDayCompletion();
};

const updateResponseFieldState = (field, value, { silent = false } = {}) => {
  const normalizedValue =
    typeof value === "string" || typeof value === "boolean" ? value : (value ?? "");
  responseState[field] = normalizedValue;
  if (silent) return;
  refreshRitualChecklist();
  evaluateDayCompletion();
};

const hydrateGamificationProfile = async () => {
  if (!currentUser) return;
  try {
    const profileRef = doc(db, "users", currentUser.uid);
    const snapshot = await getDoc(profileRef);
    if (!snapshot.exists()) {
      updateGamificationUi();
      return;
    }
    const data = snapshot.data();
    const stored = data.gamification || {};
    gamificationState.xp = stored.xp || 0;
    const computedLevel = deriveLevel(gamificationState.xp);
    gamificationState.level = stored.level || computedLevel;
    gamificationState.streak = stored.streak || 0;
    gamificationState.lastCompletionDate = stored.lastCompletionDate || null;
    gamificationState.completedDays = stored.completedDays || {};
    const computedCleared = Object.keys(gamificationState.completedDays).length;
    gamificationState.totalCleared = Math.max(stored.totalCleared || 0, computedCleared);
    gamificationState.achievements = stored.achievements || {};
    updateGamificationUi();
    updateHomeHero(currentUser);
  } catch (error) {
    console.error(error);
  }
};

const updateAuthUi = (user) => {
  if (userGreeting) {
    userGreeting.textContent = user ? `Signed in as ${user.displayName || user.email}` : "Guest";
  }

  if (authPrimaryAction) {
    authPrimaryAction.textContent = user ? "Open Day 01" : "Login";
    authPrimaryAction.onclick = () => {
      window.location.href = user ? DAY_ENTRY_URL : LOGIN_URL;
    };
  }

  if (signOutButton) {
    signOutButton.hidden = !user;
  }

  // Update the personalized home hero when auth changes.
  updateHomeHero(user);
};

const ensureSignedIn = () => {
  if (currentUser) return true;
  showSaveMessage("Please log in to sync your notes.", "warning");
  return false;
};

const persistResponse = async (field, value) => {
  if (!ensureSignedIn() || !dayId) return;
  const responseRef = doc(db, "users", currentUser.uid, "responses", dayId);
  await setDoc(
    responseRef,
    {
      [field]: value,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
  showSaveMessage("Progress saved to Firestore.", "success");
};

const queueSave = (field, value) => {
  const key = `${dayId}-${field}`;
  if (debounceRegistry.has(key)) {
    clearTimeout(debounceRegistry.get(key));
  }
  const timer = setTimeout(() => persistResponse(field, value), 400);
  debounceRegistry.set(key, timer);
};

const hydrateResponses = async () => {
  if (!currentUser || !dayId) return;
  const responseRef = doc(db, "users", currentUser.uid, "responses", dayId);
  const snapshot = await getDoc(responseRef);
  if (!snapshot.exists()) return;

  const saved = snapshot.data();
  document.querySelectorAll("[data-response-field]").forEach((el) => {
    const field = el.dataset.responseField;
    if (!(field in saved)) return;

    if (el.type === "checkbox") {
      el.checked = Boolean(saved[field]);
      updateResponseFieldState(field, el.checked, { silent: true });
    } else {
      el.value = saved[field];
      updateResponseFieldState(field, saved[field], { silent: true });
    }
  });

  if (saved.aiReflection && aiOutput) {
    aiOutput.textContent = saved.aiReflection;
    aiOutput.hidden = false;
    updateResponseFieldState("aiReflection", saved.aiReflection, { silent: true });
  }

  responseState.completed = Boolean(saved.completed);
  refreshRitualChecklist();
  if (responseState.completed) {
    updateCompletionBanner("Ritual synced from a previous session.");
  } else {
    evaluateDayCompletion();
  }
  showSaveMessage("Loaded your previous entries.", "success");
};

const attachResponseListeners = () => {
  document.querySelectorAll("[data-response-field]").forEach((el) => {
    const field = el.dataset.responseField;
    const handler = () => {
      const value = el.type === "checkbox" ? el.checked : el.value;
      updateResponseFieldState(field, value);
      queueSave(field, value);
    };
    const eventName = el.type === "checkbox" ? "change" : "input";
    el.addEventListener(eventName, handler);

    if (RITUAL_FIELDS.includes(field)) {
      const summonFlyout = () => {
        requestFlyoutAttention("ritual-interaction", "Ritual in progress", { autoCloseMs: 2000 });
      };
      el.addEventListener("focus", summonFlyout);
      el.addEventListener("input", summonFlyout);
    }
  });
};

const persistProfile = async (user, displayName) => {
  const profileRef = doc(db, "users", user.uid);
  await setDoc(
    profileRef,
    {
      displayName: displayName || user.displayName || "",
      email: user.email,
      updatedAt: serverTimestamp(),
    },
    { merge: true }
  );
};

const handleAuthSubmit = async (event) => {
  event.preventDefault();
  if (!authForm) return;

  const email = (emailInput?.value || "").trim();
  const password = passwordInput?.value || "";
  const displayName = (displayNameInput?.value || "").trim();

  try {
    authMessage.textContent = authMode === "signup" ? "Creating account..." : "Signing in...";
    authMessage.dataset.state = "pending";

    if (authMode === "signup") {
      const credential = await createUserWithEmailAndPassword(auth, email, password);
      if (displayName) {
        await updateProfile(credential.user, { displayName });
      }
      await persistProfile(credential.user, displayName);
      authMessage.textContent = "Account created. Redirecting…";
    } else {
      const credential = await signInWithEmailAndPassword(auth, email, password);
      await persistProfile(credential.user);
      authMessage.textContent = "Signed in. Redirecting…";
    }

    // After auth, take the user to the personalized home page instead of jumping straight to Day 01.
    window.location.href = "/";
  } catch (error) {
    console.error(error);
    authMessage.textContent = error.message;
    authMessage.dataset.state = "error";
  }
};

const signOutUser = async () => {
  await signOut(auth);
};

const playHomeTransition = (destination) => {
  if (!homeTransitionOverlay || !homeTransitionVideo) {
    window.location.href = destination;
    return;
  }
  homeTransitionOverlay.hidden = false;
  const cleanup = () => {
    homeTransitionVideo.removeEventListener("ended", cleanup);
    window.location.href = destination;
  };
  homeTransitionVideo.currentTime = 0;
  homeTransitionVideo.play().catch(() => {
    cleanup();
  });
  homeTransitionVideo.addEventListener("ended", cleanup);
  setTimeout(cleanup, AURILUX_TRANSITION_MS);
};

const setAiStatus = (message, state = "") => {
  if (!aiStatus) return;
  aiStatus.textContent = message;
  if (state) {
    aiStatus.dataset.state = state;
  } else {
    delete aiStatus.dataset.state;
  }
};

const collectAiPayload = () => {
  const reading =
    document.querySelector(".reading-body")?.innerText.slice(0, 2000) || "";
  return {
    dayId,
    title: document.title,
    focus: focusInput?.value.trim() || "",
    practicum: practicumInput?.value.trim() || "",
    audit: auditInput?.value.trim() || "",
    reading,
  };
};

const toggleAiLoading = (isLoading) => {
  if (!aiButton) return;
  if (isLoading) {
    aiButton.dataset.loading = "true";
    aiButton.disabled = true;
  } else {
    delete aiButton.dataset.loading;
    aiButton.disabled = false;
  }
};

const triggerAiReflection = async () => {
  if (!aiButton || !aiOutput) return;
  if (!dayId) {
    setAiStatus("AI reflections are only available on daily lessons.", "error");
    return;
  }
  if (!ensureSignedIn()) {
    setAiStatus("Log in to generate AI-Chemical reflections.", "error");
    return;
  }

  const payload = collectAiPayload();
  if (!payload.focus && !payload.practicum && !payload.audit) {
    setAiStatus(
      "Add a Daily Focus, Practicum note, or Audit answer before invoking Gemini.",
      "error"
    );
    return;
  }

  try {
    toggleAiLoading(true);
    setAiStatus("AuriLux is weaving your reflection…", "pending");
    aiOutput.hidden = true;
    const { data } = await generateReflectionFn(payload);
    const reflection = data?.reflection?.trim();
    if (!reflection) {
      throw new Error("Gemini returned an empty reflection.");
    }
    aiOutput.textContent = reflection;
    aiOutput.hidden = false;
    updateResponseFieldState("aiReflection", reflection, { silent: true });
    await persistResponse("aiReflection", reflection);
    setAiStatus("AuriLux has inscribed your reflection.", "success");
    aiOutput.classList.remove("ai-reflection--celebrate");
    void aiOutput.offsetWidth;
    aiOutput.classList.add("ai-reflection--celebrate");
    setTimeout(() => {
      aiOutput.classList.remove("ai-reflection--celebrate");
    }, AURILUX_CELEBRATION_MS);
  } catch (error) {
    console.error(error);
    setAiStatus(error.message || "Gemini could not respond.", "error");
  } finally {
    toggleAiLoading(false);
  }
};

const handleNextDayTransition = () => {
  if (!nextDayButton) return;
  const nextUrl = nextDayButton.dataset.nextDayUrl;
  if (!nextUrl) {
    nextDayButton.disabled = true;
    nextDayButton.textContent = "AuriLux Honors You";
    return;
  }
  nextDayButton.disabled = true;
  nextDayButton.textContent = "AuriLux opening the next portal…";
  setTimeout(() => {
    window.location.href = nextUrl;
  }, 700);
};

const handleAuthGuard = (user) => {
  if (requiresAuth && !user) {
    window.location.href = LOGIN_URL;
    return;
  }

  if (pageType === "login" && user) {
    // If you're already logged in and hit the login page, send you home.
    window.location.href = "/";
  }
};

onAuthStateChanged(auth, async (user) => {
  currentUser = user;
  updateAuthUi(user);
  handleAuthGuard(user);

  if (user) {
    await hydrateGamificationProfile();
    if (dayId) {
      await hydrateResponses();
    }
  } else {
    Object.assign(gamificationState, {
      xp: 0,
      level: 1,
      streak: 0,
      totalCleared: 0,
      completedDays: {},
      achievements: {},
      lastCompletionDate: null,
    });
    updateGamificationUi();
  }
});

if (signOutButton) {
  signOutButton.addEventListener("click", signOutUser);
}

if (authForm) {
  authForm.addEventListener("submit", handleAuthSubmit);
}

if (pageType === "day") {
  attachResponseListeners();
  refreshRitualChecklist();
  if (aiButton) {
    aiButton.addEventListener("click", triggerAiReflection);
  }
  if (nextDayButton) {
    nextDayButton.addEventListener("click", handleNextDayTransition);
  }
}

if (pageType === "home" && homeTransitionTriggers.length) {
  homeTransitionTriggers.forEach((trigger) => {
    trigger.addEventListener("click", (event) => {
      const destination = trigger.dataset.auriluxDestination;
      if (!destination) return;
      event.preventDefault();
      playHomeTransition(destination);
    });
  });
}

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("/service-worker.js")
      .catch((error) => {
        console.error("Service worker registration failed:", error);
      });
  });
}

// Theme Toggle Functionality
const themeToggle = document.getElementById("themeToggle");
const themeToggleText = themeToggle?.querySelector(".theme-toggle-text");
const heroThemeToggle = document.getElementById("heroThemeToggle");
const heroThemeIcon = heroThemeToggle?.querySelector(".theme-icon");

const initTheme = () => {
  const savedTheme = localStorage.getItem("aurilux-theme") || "dark";
  document.body.setAttribute("data-theme", savedTheme);
  updateThemeUI(savedTheme);
};

const updateThemeUI = (theme) => {
  // Update header button text
  if (themeToggleText) {
    themeToggleText.textContent = theme === "dark" ? "Day" : "Night";
  }
  // Update hero button emoji
  if (heroThemeIcon) {
    heroThemeIcon.textContent = theme === "dark" ? "🌙" : "☀️";
  }
};

const toggleTheme = () => {
  const currentTheme = document.body.getAttribute("data-theme") || "dark";
  const newTheme = currentTheme === "dark" ? "light" : "dark";

  document.body.setAttribute("data-theme", newTheme);
  localStorage.setItem("aurilux-theme", newTheme);
  updateThemeUI(newTheme);
};

// Header toggle button
if (themeToggle) {
  themeToggle.addEventListener("click", toggleTheme);
}

// Hero toggle button (homepage)
if (heroThemeToggle) {
  heroThemeToggle.addEventListener("click", toggleTheme);
}

initTheme();
