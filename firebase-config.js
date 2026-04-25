// ─── FIREBASE CONFIGURATION ───────────────────────────────────────────────────
// Replace these values with your actual Firebase project config
// Get them from: Firebase Console → Project Settings → Your apps → Web app

import { initializeApp } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-app.js";
import { getAuth } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyD_jVOyu3WNs-itDSiJ5UQ10yHw-yWY59A",
  authDomain: "blood-link-bbee3.firebaseapp.com",
  projectId: "blood-link-bbee3",
  storageBucket: "blood-link-bbee3.firebasestorage.app",
  messagingSenderId: "1032464314147",
  appId: "1:1032464314147:web:f6c38c965cfa17f6852696"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db   = getFirestore(app);
