import { db } from "./firebase.js";
import { doc, getDoc, runTransaction } from "firebase/firestore";

export const sanitizeUsername = (value = "") =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 32);

export const resolveUsernameUid = async (username) => {
  const normalized = sanitizeUsername(username);
  if (!normalized) return null;
  const snap = await getDoc(doc(db, "usernames", normalized));
  if (!snap.exists()) return null;
  return snap.data()?.uid || null;
};

export const claimUsername = async ({ uid, desired, previous }) => {
  const normalized = sanitizeUsername(desired);
  if (!normalized) {
    throw new Error("Choose a valid username (letters, numbers, underscores).");
  }
  if (!uid) {
    throw new Error("Missing user ID for username claim.");
  }
  await runTransaction(db, async (tx) => {
    const usernameRef = doc(db, "usernames", normalized);
    const usernameSnap = await tx.get(usernameRef);
    if (usernameSnap.exists() && usernameSnap.data()?.uid !== uid) {
      throw new Error("That username is already claimed.");
    }
    if (previous && previous !== normalized) {
      const previousRef = doc(db, "usernames", previous);
      const prevSnap = await tx.get(previousRef);
      if (prevSnap.exists() && prevSnap.data()?.uid === uid) {
        tx.delete(previousRef);
      }
    }
    tx.set(usernameRef, { uid });
  });
  return normalized;
};
