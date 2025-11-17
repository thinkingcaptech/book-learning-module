import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";
import { getAuth } from "firebase/auth";

// Your web app's Firebase configuration
// For Firebase JS SDK v7.20.0 and later, measurementId is optional
const firebaseConfig = {
  // Updated API key (previous one was expired)
  apiKey: "AIzaSyDlG8O_MJ0wGVcCrSKLDOblwT74V9FDWd4",
  authDomain: "book-learning-module.firebaseapp.com",
  projectId: "book-learning-module",
  storageBucket: "book-learning-module.firebasestorage.app",
  messagingSenderId: "884898733697",
  appId: "1:884898733697:web:1cc58af2eea70351e9b780",
  measurementId: "G-3V0LJ5L2RB"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);
const auth = getAuth(app);

export { app, db, auth };
