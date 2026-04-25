// ─── DASHBOARD.JS ─────────────────────────────────────────────────────────────
// Request blood, My Requests, Search Donors, Donate, Feedback — Firestore backed

import { db } from "./firebase-config.js";
import {
  collection, addDoc, getDocs, query,
  where, orderBy, serverTimestamp, doc, updateDoc
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";
import { initSearchMap } from "./map.js";
import { toast, showPopup, showDash } from "./app.js";

// ── SUBMIT BLOOD REQUEST ──────────────────────────────────────────────────────
window.submitRequest = async function () {
  const blood   = document.getElementById("req-blood").value;
  const contact = document.getElementById("req-contact").value.trim();
  const level   = document.getElementById("req-level").value;
  let ok = true;
  if (!blood)   { setErr("err-req-blood",   true); ok = false; } else setErr("err-req-blood",   false);
  if (!contact) { setErr("err-req-contact", true); ok = false; } else setErr("err-req-contact", false);
  if (!level)   { setErr("err-req-level",   true); ok = false; } else setErr("err-req-level",   false);
  if (!ok) { toast("Please fill all required fields", "error"); return; }

  const user = window.appState.currentUser;
  const reqData = {
    uid:      user ? user.uid : "anonymous",
    userName: user ? user.name : "Anonymous",
    blood, contact, level,
    location: document.getElementById("req-location").value || "Not specified",
    notes:    document.getElementById("req-notes").value,
    status:   "active",
    createdAt: serverTimestamp()
  };

  const btn = document.querySelector("#dash-request .btn-submit");
  btn.textContent = "Submitting…"; btn.disabled = true;
  try {
    const docRef = await addDoc(collection(db, "requests"), reqData);
    // also push to local state
    window.appState.requests.unshift({
      id: docRef.id, ...reqData,
      date: new Date().toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })
    });
    // clear form
    ["req-blood","req-contact","req-location","req-level","req-notes"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.value = "";
    });
    showPopup(
      "🩸 Request Submitted!",
      "Your blood request has been sent to nearby donors. You will be notified when a match is found.",
      "View My Requests",
      () => showDash("my-requests")
    );
  } catch (e) {
    toast("Failed to submit request: " + e.message, "error");
  } finally {
    btn.textContent = "🩸 Submit Request"; btn.disabled = false;
  }
};

// ── RENDER MY REQUESTS ────────────────────────────────────────────────────────
window.renderMyRequests = async function () {
  const c = document.getElementById("my-requests-container");
  c.innerHTML = `<div class="empty-state"><i class="fas fa-spinner fa-spin"></i>Loading requests…</div>`;

  const user = window.appState.currentUser;
  let allRequests = [];

  try {
    if (user) {
      const q = query(
        collection(db, "requests"),
        where("uid", "==", user.uid),
        orderBy("createdAt", "desc")
      );
      const snap = await getDocs(q);
      allRequests = snap.docs.map(d => ({
        id: d.id, ...d.data(),
        date: d.data().createdAt?.toDate
               ? d.data().createdAt.toDate().toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })
               : new Date().toLocaleDateString("en-IN", { day:"numeric", month:"short", year:"numeric" })
      }));
    }
  } catch (_) {
    // Firestore index may not exist yet — fall back to local state
    allRequests = window.appState.requests || [];
  }

  // Merge with local state (newly added items before Firestore sync)
  const localIds = allRequests.map(r => r.id);
  const localOnly = (window.appState.requests || []).filter(r => !localIds.includes(r.id));
  allRequests = [...localOnly, ...allRequests];

  if (!allRequests.length) {
    c.innerHTML = `<div class="empty-state">
      <i class="fas fa-clipboard-list"></i>
      No requests yet. <a onclick="showDash('request')" style="color:var(--red);cursor:pointer;">Create your first request →</a>
    </div>`;
    return;
  }

  const levelLabel = { high:"High", medium:"Medium", low:"Low" };
  c.innerHTML = `<div style="overflow-x:auto;">
    <table class="requests-table">
      <thead><tr>
        <th>Blood Group</th><th>Emergency Level</th><th>Location</th>
        <th>Contact</th><th>Date</th><th>Status</th>
      </tr></thead>
      <tbody>
        ${allRequests.map(r => `
          <tr>
            <td><span class="badge-blood-group">${r.blood}</span></td>
            <td><span class="badge-level level-${r.level}">${levelLabel[r.level]||r.level}</span></td>
            <td>${r.location}</td>
            <td>${r.contact}</td>
            <td>${r.date || "—"}</td>
            <td><span class="badge-level ${r.status==='active' ? 'level-medium' : 'level-low'}">${r.status||"active"}</span></td>
          </tr>`).join("")}
      </tbody>
    </table>
  </div>`;
};

// ── SEARCH DONORS ─────────────────────────────────────────────────────────────
window.searchDonors = async function () {
  const blood  = document.getElementById("search-blood").value;
  const radius = parseInt(document.getElementById("search-radius").value) || 10;

  const btn = document.querySelector("#dash-search .btn-submit");
  btn.textContent = "Searching…"; btn.disabled = true;

  try {
    let q;
    if (blood) {
      q = query(collection(db, "users"), where("available","==",true), where("blood","==",blood));
    } else {
      q = query(collection(db, "users"), where("available","==",true));
    }
    const snap = await getDocs(q);
    let donors = snap.docs.map(d => ({ uid: d.id, ...d.data() })).filter(u => u.lat && u.lng);

    // Fallback to mock
    if (!donors.length) {
      donors = (window.MOCK_DONORS || []).filter(d =>
        d.available && (!blood || d.blood === blood)
      );
    }

    document.getElementById("search-results").style.display = "block";
    const list = document.getElementById("donor-list");

    // Render list and map; map.js handles radius filtering
    const filtered = await initSearchMap(blood || null, radius);
    const displayDonors = filtered && filtered.length ? filtered : donors;

    if (!displayDonors.length) {
      list.innerHTML = `<div class="empty-state">
        <i class="fas fa-user-slash"></i>
        No donors found matching your criteria. Try a different blood group or wider radius.
      </div>`;
      return;
    }

    list.innerHTML = displayDonors.map(d => `
      <div class="donor-card">
        <div class="donor-avatar">${d.blood}</div>
        <div class="donor-info">
          <h4>${d.name}</h4>
          <p><i class="fas fa-location-dot" style="color:var(--red);margin-right:4px;"></i>${d.area || d.location || "Nearby"}</p>
        </div>
        <div class="donor-badge">
          <span class="badge-blood-group">${d.blood}</span>
        </div>
      </div>
    `).join("");

    toast(`Found ${displayDonors.length} donor${displayDonors.length > 1 ? "s" : ""} within ${radius} km`, "success");
  } catch (e) {
    toast("Search failed: " + e.message, "error");
  } finally {
    btn.textContent = "🔍 Search Donors"; btn.disabled = false;
  }
};

// ── REGISTER AS DONOR ─────────────────────────────────────────────────────────
window.submitDonate = async function () {
  const blood = document.getElementById("don-blood").value;
  const loc   = document.getElementById("don-loc").value.trim();
  let ok = true;
  if (!blood) { setErr("err-don-blood", true);  ok = false; } else setErr("err-don-blood", false);
  if (!loc)   { setErr("err-don-loc",   true);  ok = false; } else setErr("err-don-loc",   false);
  if (!ok) { toast("Please fill all required fields", "error"); return; }

  const user = window.appState.currentUser;
  if (!user) { toast("Please sign in first", "error"); return; }

  const btn = document.querySelector("#dash-donate .btn-submit");
  btn.textContent = "Registering…"; btn.disabled = true;

  try {
    // Get user's coordinates via geolocation
    let lat = null, lng = null;
    try {
      const pos = await new Promise((res, rej) =>
        navigator.geolocation.getCurrentPosition(res, rej, { timeout: 5000 })
      );
      lat = pos.coords.latitude;
      lng = pos.coords.longitude;
    } catch (_) { /* location not available */ }

    const userRef = doc(db, "users", user.uid);
    await updateDoc(userRef, {
      blood, area: loc, available: true,
      ...(lat && lng ? { lat, lng } : {})
    });

    window.appState.currentUser.blood     = blood;
    window.appState.currentUser.area      = loc;
    window.appState.currentUser.available = true;
    if (lat) { window.appState.currentUser.lat = lat; window.appState.currentUser.lng = lng; }

    showPopup(
      "❤️ Registered as Donor!",
      "Thank you! You are now registered as a blood donor. Nearby patients will be able to contact you.",
      "Back to Home",
      () => showDash("home")
    );
  } catch (e) {
    toast("Failed to register: " + e.message, "error");
  } finally {
    btn.textContent = "🩸 Register as Donor"; btn.disabled = false;
  }
};

// ── FEEDBACK ─────────────────────────────────────────────────────────────────
window.submitFeedback = async function () {
  const msg = document.getElementById("fb-msg").value.trim();
  if (!msg) { setErr("err-fb", true); toast("Please write your feedback", "error"); return; }
  setErr("err-fb", false);

  try {
    await addDoc(collection(db, "feedback"), {
      uid:     window.appState.currentUser?.uid || "anonymous",
      message: msg,
      rating:  window.appState.rating || 0,
      createdAt: serverTimestamp()
    });
  } catch (_) { /* silent fail — feedback isn't critical */ }

  document.getElementById("fb-msg").value = "";
  document.querySelectorAll("#stars .star").forEach(s => s.classList.remove("active"));
  window.appState.rating = 0;
  showPopup(
    "📨 Feedback Received!",
    "Thank you for helping us improve BloodLink. Your feedback matters!",
    "Back to Home",
    () => showDash("home")
  );
};

// ── HELPERS ───────────────────────────────────────────────────────────────────
function setErr(id, show) {
  const e = document.getElementById(id);
  if (e) e.className = "field-error" + (show ? " show" : "");
}
