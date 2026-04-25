// ─── AUTH.JS ──────────────────────────────────────────────────────────────────
// Handles registration (3-step), login, logout using Firebase Auth + Firestore
console.log("AUTH JS LOADED");
import { auth, db } from "./firebase-config.js";
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  signOut,
  onAuthStateChanged,
  updateProfile
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-auth.js";
import {
  doc, setDoc, getDoc, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { showPage, showDash, toast, showPopup } from "./app.js";

// ── AUTH STATE OBSERVER ─────────────────────────────────────────────────────
onAuthStateChanged(auth, async (user) => {
  if (user) {
    // Fetch extra profile from Firestore
    const snap = await getDoc(doc(db, "users", user.uid));
    if (snap.exists()) {
      window.appState.currentUser = { uid: user.uid, ...snap.data() };
    } else {
      window.appState.currentUser = {
        uid: user.uid,
        name: user.displayName || user.email.split("@")[0],
        email: user.email,
        blood: "Unknown"
      };
    }
    // If we're on auth pages, redirect to dashboard
    const activePage = document.querySelector(".page.active")?.id;
    if (activePage === "page-login" || activePage === "page-register") {
      showPage("dashboard");
    }
  } else {
    window.appState.currentUser = null;
  }
});

// ── REGISTER ────────────────────────────────────────────────────────────────
window.regSubmit = async function () {
  const pw  = document.getElementById("reg-pw").value;
  const cpw = document.getElementById("reg-cpw").value;
  let ok = true;
  if (pw.length < 8) { setErr("err-pw", true);  setInputErr("reg-pw", true);  ok = false; }
  else               { setErr("err-pw", false); setInputErr("reg-pw", false); }
  if (pw !== cpw)    { setErr("err-cpw", true); setInputErr("reg-cpw", true); ok = false; }
  else               { setErr("err-cpw", false); setInputErr("reg-cpw", false); }
  if (!ok) return;

  const name   = document.getElementById("reg-name").value.trim();
  const email  = document.getElementById("reg-email").value.trim();
  const mobile = document.getElementById("reg-mobile").value.trim();
  const role   = document.getElementById("reg-role").value;
  const blood  = document.getElementById("reg-blood").value;
  const meds   = document.getElementById("reg-meds").value.trim();
  const health = document.getElementById("reg-health").value.trim();

  const btn = document.querySelector("#reg-step3 .btn-submit");
  btn.textContent = "Creating Account…";
  btn.disabled = true;

  try {
    const cred = await createUserWithEmailAndPassword(auth, email, pw);
    await updateProfile(cred.user, { displayName: name });

    // Save extended profile to Firestore
    await setDoc(doc(db, "users", cred.user.uid), {
      uid: cred.user.uid,
      name, email, mobile, role, blood, meds, health,
      available: role === "donate" || role === "both",
      createdAt: serverTimestamp()
    });

    window.appState.currentUser = { uid: cred.user.uid, name, email, blood, role };
    showPopup(
      "🎉 Account Created!",
      "Welcome to BloodLink! You're now part of a life-saving community.",
      "Go to Dashboard",
      () => showPage("dashboard")
    );
  } catch (err) {
    toast(firebaseErrorMsg(err.code), "error");
    btn.textContent = "🩸 Create Account";
    btn.disabled = false;
  }
};

// ── LOGIN ────────────────────────────────────────────────────────────────────
window.doLogin = async function () {
  const email = document.getElementById("login-email").value.trim();
  const pw    = document.getElementById("login-pw").value;
  let ok = true;
  if (!validateEmail(email)) { setErr("err-login-email", true);  setInputErr("login-email", true);  ok = false; }
  else                        { setErr("err-login-email", false); setInputErr("login-email", false); }
  if (!pw) { setErr("err-login-pw", true);  setInputErr("login-pw", true);  ok = false; }
  else     { setErr("err-login-pw", false); setInputErr("login-pw", false); }
  if (!ok) return;

  const btn = document.querySelector("#page-login .btn-submit");
  btn.textContent = "Signing In…";
  btn.disabled = true;

  try {
    const cred = await signInWithEmailAndPassword(auth, email, pw);
    const snap = await getDoc(doc(db, "users", cred.user.uid));
    window.appState.currentUser = snap.exists()
      ? { uid: cred.user.uid, ...snap.data() }
      : { uid: cred.user.uid, name: cred.user.displayName || email.split("@")[0], email, blood: "O+" };

    showPopup(
      "✅ Sign In Successful!",
      "Welcome back! You're now signed in to BloodLink.",
      "Go to Dashboard",
      () => showPage("dashboard")
    );
  } catch (err) {
    toast(firebaseErrorMsg(err.code), "error");
    btn.textContent = "Sign In →";
    btn.disabled = false;
  }
};

// ── LOGOUT ───────────────────────────────────────────────────────────────────
window.doLogout = async function () {
  await signOut(auth);
  window.appState.currentUser = null;
  window.appState.requests = [];
  showPage("index");
  toast("Signed out successfully", "success");
};

// ── HELPERS ──────────────────────────────────────────────────────────────────
function validateEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }

function firebaseErrorMsg(code) {
  const map = {
    "auth/email-already-in-use": "⚠️ That email is already registered. Try signing in.",
    "auth/invalid-email":        "⚠️ Invalid email address.",
    "auth/weak-password":        "⚠️ Password must be at least 6 characters.",
    "auth/user-not-found":       "⚠️ No account found with that email.",
    "auth/wrong-password":       "⚠️ Incorrect password. Please try again.",
    "auth/too-many-requests":    "⚠️ Too many failed attempts. Try again later.",
    "auth/network-request-failed": "⚠️ Network error. Check your connection."
  };
  return map[code] || `⚠️ Error: ${code}`;
}

function setErr(id, show) {
  const e = document.getElementById(id);
  if (e) e.className = "field-error" + (show ? " show" : "");
}
function setInputErr(id, show) {
  const e = document.getElementById(id);
  if (e) show ? e.classList.add("error") : e.classList.remove("error");
}
// Wait until page loads
window.addEventListener("DOMContentLoaded", () => {

  const btn = document.getElementById("registerBtn");

  if (btn) {
    btn.addEventListener("click", regSubmit);
  }

});

function regSubmit(e) {
  e.preventDefault();

  console.log("✅ Register button clicked");

  // Test alert (remove later)
  alert("Button working!");
}
document.addEventListener("DOMContentLoaded", function () {

  const regBtn = document.getElementById("registerBtn");

  if (regBtn) {
    regBtn.addEventListener("click", function (e) {
      e.preventDefault();

      console.log("✅ Register button clicked");

      // TEMP test
      alert("Register working!");

    });
  }

});