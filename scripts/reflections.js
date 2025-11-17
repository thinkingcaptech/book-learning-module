import { db } from "./firebase.js";
import { doc, setDoc, serverTimestamp, onSnapshot } from "firebase/firestore";

const MAX_CHARS = 1000;
const state = {
  initialized: false,
  dayId: null,
  cards: [],
  user: null,
  unsubscribe: null,
  remoteData: {},
  modal: null,
  modalBody: null,
  modalClose: null,
  modalBackdrop: null,
  viewButton: null,
};

const REFLECTION_LABELS = {
  focus: "Focus",
  practicum: "Practicum",
  audit: "Audit",
};

const localKey = (type) => `aurilux-reflection-${state.dayId}-${type}`;

const prepareCard = (element) => {
  const textarea = element.querySelector("[data-reflection-input]");
  const counter = element.querySelector("[data-char-count]");
  const indicator = element.querySelector("[data-save-indicator]");
  const saveButton = element.querySelector("[data-save-button]");
  const type = element.dataset.reflectionType;
  if (!textarea || !counter || !indicator || !saveButton || !type) {
    return null;
  }
  textarea.maxLength = MAX_CHARS;
  return {
    element,
    textarea,
    counter,
    indicator,
    saveButton,
    type,
    dirty: false,
    syncedValue: "",
  };
};

const updateCounter = (card) => {
  const length = card.textarea.value.length;
  card.counter.textContent = `${length}/${MAX_CHARS}`;
  card.counter.dataset.alert = length >= MAX_CHARS ? "true" : "false";
};

const setIndicator = (card, message, tone = "") => {
  card.indicator.textContent = message;
  if (tone) {
    card.indicator.dataset.tone = tone;
  } else {
    delete card.indicator.dataset.tone;
  }
};

const stashDraft = (card) => {
  localStorage.setItem(localKey(card.type), card.textarea.value);
};

const restoreDraft = (card) => {
  const cached = localStorage.getItem(localKey(card.type));
  if (cached !== null && !card.textarea.value) {
    card.textarea.value = cached;
    updateCounter(card);
    card.dirty = card.textarea.value !== card.syncedValue;
  }
};

const handleInput = (card) => {
  updateCounter(card);
  stashDraft(card);
  card.dirty = card.textarea.value !== card.syncedValue;
  setIndicator(card, "Draft stored locally.", "neutral");
};

const updateSaveButtonState = () => {
  state.cards.forEach((card) => {
    card.saveButton.disabled = !state.user;
    if (!state.user) {
      setIndicator(card, "Log in to save your reflection.", "warning");
    }
  });
  if (state.viewButton) {
    state.viewButton.disabled = !state.user;
  }
};

const saveReflection = async (card) => {
  if (!state.user) {
    setIndicator(card, "Log in to save your reflection.", "warning");
    return;
  }
  const value = card.textarea.value.trim();
  if (!state.dayId) return;
  card.saveButton.dataset.loading = "true";
  try {
    const docRef = doc(db, "users", state.user.uid, "reflections", state.dayId);
    await setDoc(
      docRef,
      {
        [card.type]: value,
        updatedAt: serverTimestamp(),
      },
      { merge: true }
    );
    card.syncedValue = value;
    card.dirty = false;
    stashDraft(card);
    setIndicator(card, "Saved to the Luminous Ledger.", "success");
  } catch (error) {
    console.error(error);
    setIndicator(card, error.message || "Failed to save reflection.", "error");
  } finally {
    delete card.saveButton.dataset.loading;
  }
};

const closeModal = () => {
  if (!state.modal) return;
  state.modal.hidden = true;
  document.body.classList.remove("modal-open");
};

const openModal = () => {
  if (!state.modal) return;
  if (!state.user) {
    state.modalBody.innerHTML =
      "<p class=\"reflection-modal__empty\">Log in to review your saved reflections.</p>";
  }
  state.modal.hidden = false;
  document.body.classList.add("modal-open");
};

const renderModalContent = () => {
  if (!state.modalBody) return;
  if (!state.user) {
    state.modalBody.innerHTML =
      "<p class=\"reflection-modal__empty\">Log in to review your saved reflections.</p>";
    return;
  }
  const data = state.remoteData || {};
  const hasAny = ["focus", "practicum", "audit"].some((key) => {
    const val = data[key];
    return typeof val === "string" && val.trim().length > 0;
  });
  if (!hasAny) {
    state.modalBody.innerHTML =
      "<p class=\"reflection-modal__empty\">You haven't saved any reflections for this day yet.</p>";
    return;
  }
  state.modalBody.innerHTML = "";
  ["focus", "practicum", "audit"].forEach((key) => {
    const value = data[key];
    if (!value) return;
    const entry = document.createElement("article");
    entry.className = "reflection-modal-entry";
    const heading = document.createElement("h4");
    heading.textContent = REFLECTION_LABELS[key];
    const paragraph = document.createElement("p");
    paragraph.textContent = value;
    entry.append(heading, paragraph);
    state.modalBody.append(entry);
  });
};

const bindModal = () => {
  if (state.viewButton) {
    state.viewButton.addEventListener("click", () => {
      if (!state.user) {
        alert("Log in to view your past reflections.");
        return;
      }
      renderModalContent();
      openModal();
    });
  }
  if (state.modalClose) {
    state.modalClose.addEventListener("click", closeModal);
  }
  if (state.modalBackdrop) {
    state.modalBackdrop.addEventListener("click", closeModal);
  }
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !state.modal?.hidden) {
      closeModal();
    }
  });
};

const bindCards = () => {
  state.cards.forEach((card) => {
    updateCounter(card);
    restoreDraft(card);
    card.textarea.addEventListener("input", () => handleInput(card));
    card.saveButton.addEventListener("click", () => saveReflection(card));
  });
};

const listenToFirestore = () => {
  if (state.unsubscribe) {
    state.unsubscribe();
    state.unsubscribe = null;
  }
  if (!state.user || !state.dayId) {
    state.remoteData = {};
    renderModalContent();
    return;
  }
  const docRef = doc(db, "users", state.user.uid, "reflections", state.dayId);
  state.unsubscribe = onSnapshot(docRef, (snapshot) => {
    state.remoteData = snapshot.data() || {};
    state.cards.forEach((card) => {
      const remoteValue = state.remoteData[card.type] || "";
      card.syncedValue = remoteValue;
      if (!card.dirty) {
        card.textarea.value = remoteValue;
        stashDraft(card);
        updateCounter(card);
      }
      if (remoteValue) {
        setIndicator(card, "Synced with AuriLux.", "success");
      }
    });
    renderModalContent();
  });
};

export const initReflections = ({ dayId }) => {
  if (state.initialized) return;
  const cardElements = document.querySelectorAll("[data-reflection-card]");
  if (!dayId || !cardElements.length) return;
  state.dayId = dayId;
  state.cards = Array.from(cardElements)
    .map(prepareCard)
    .filter(Boolean);
  if (!state.cards.length) return;
  state.modal = document.getElementById("reflectionsModal") || null;
  state.modalBody = document.getElementById("reflectionsModalBody") || null;
  state.modalClose = document.getElementById("closeReflectionsModal") || null;
  state.modalBackdrop = state.modal?.querySelector("[data-modal-dismiss]") || null;
  state.viewButton = document.getElementById("viewReflectionsButton") || null;
  state.initialized = true;
  bindCards();
  bindModal();
  updateSaveButtonState();
  renderModalContent();
};

export const setReflectionUser = (user) => {
  state.user = user;
  updateSaveButtonState();
  listenToFirestore();
};
