// ─── APP.JS ───────────────────────────────────────────────────────────────────
// Core navigation, shared state, UI helpers (toast, popup, register steps)

// ── GLOBAL STATE ─────────────────────────────────────────────────────────────
window.appState = {
  currentUser: null,
  requests: [],
  rating: 0
};

// ── MOCK DONORS (fallback when Firestore has no location-aware records) ───────
window.MOCK_DONORS = [
  { name:"Ravi Kumar",   blood:"O+",  area:"Banjara Hills",  lat:17.4126, lng:78.4471, available:true  },
  { name:"Priya Sharma", blood:"A+",  area:"Jubilee Hills",  lat:17.4319, lng:78.4073, available:true  },
  { name:"Suresh R.",    blood:"B+",  area:"Madhapur",       lat:17.4480, lng:78.3896, available:true  },
  { name:"Divya M.",     blood:"AB+", area:"Hitech City",    lat:17.4435, lng:78.3772, available:false },
  { name:"Kiran T.",     blood:"A-",  area:"Gachibowli",     lat:17.4400, lng:78.3489, available:true  },
  { name:"Anitha L.",    blood:"O-",  area:"Kondapur",       lat:17.4600, lng:78.3600, available:true  },
  { name:"Manoj P.",     blood:"B-",  area:"Kukatpally",     lat:17.4849, lng:78.4138, available:true  },
  { name:"Sneha V.",     blood:"AB-", area:"Secunderabad",   lat:17.4438, lng:78.4983, available:false },
  { name:"Arun K.",      blood:"O+",  area:"LB Nagar",       lat:17.3597, lng:78.5519, available:true  },
  { name:"Meena R.",     blood:"A+",  area:"Dilsukhnagar",   lat:17.3685, lng:78.5247, available:true  },
];

// ── PAGE NAVIGATION ───────────────────────────────────────────────────────────
export function showPage(name) {
  document.querySelectorAll(".page").forEach(p => p.classList.remove("active"));
  const target = document.getElementById("page-" + name);
  if (!target) { console.warn("Page not found:", name); return; }
  target.classList.add("active");
  if (name === "dashboard") {
    showDash("home");
    const u = window.appState.currentUser;
    if (u) {
      const unEl = document.getElementById("dash-username");
      const avEl = document.getElementById("user-avatar");
      if (unEl) unEl.textContent = u.name.split(" ")[0];
      if (avEl) avEl.textContent = u.name[0].toUpperCase();
    }
    setTimeout(() => window.initMainMap && window.initMainMap(), 300);
  }
  window.scrollTo(0, 0);
}
window.showPage = showPage;

// ── DASHBOARD SECTION NAVIGATION ─────────────────────────────────────────────
export function showDash(name) {
  document.querySelectorAll(".dash-content").forEach(d => d.classList.remove("active"));
  document.querySelectorAll(".nav-item").forEach(n => n.classList.remove("active"));
  const section = document.getElementById("dash-" + name);
  const navBtn  = document.getElementById("nav-" + name);
  if (section) section.classList.add("active");
  if (navBtn)  navBtn.classList.add("active");
  if (name === "map")         setTimeout(() => window.initMainMap && window.initMainMap(), 200);
  if (name === "my-requests") window.renderMyRequests && window.renderMyRequests();
}
window.showDash = showDash;

// ── TOAST ─────────────────────────────────────────────────────────────────────
export function toast(msg, type = "success") {
  const tc = document.getElementById("toast-container");
  if (!tc) return;
  const t = document.createElement("div");
  t.className = `toast ${type}`;
  const icons = {
    success: "fa-circle-check success",
    error:   "fa-circle-xmark error",
    warning: "fa-triangle-exclamation warning"
  };
  t.innerHTML = `<i class="fas ${icons[type] || icons.success}"></i>${msg}`;
  tc.appendChild(t);
  setTimeout(() => t.remove(), 3500);
}
window.toast = toast;

// ── POPUP ─────────────────────────────────────────────────────────────────────
export function showPopup(title, msg, btnLabel, cb) {
  const overlay = document.getElementById("popup-success");
  if (!overlay) return;
  document.getElementById("popup-title").textContent = title;
  document.getElementById("popup-msg").textContent   = msg;
  const btn = document.getElementById("popup-btn");
  btn.textContent = btnLabel || "OK";
  btn.onclick = () => { closePopup(); if (cb) cb(); };
  overlay.classList.add("show");
}
export function closePopup() {
  document.getElementById("popup-success")?.classList.remove("show");
}
window.showPopup  = showPopup;
window.closePopup = closePopup;

// ── FIELD HELPERS ─────────────────────────────────────────────────────────────
function setErr(id, show) {
  const e = document.getElementById(id);
  if (e) e.className = "field-error" + (show ? " show" : "");
}
function setInputErr(id, show) {
  const e = document.getElementById(id);
  if (e) show ? e.classList.add("error") : e.classList.remove("error");
}
function validateEmail(e)  { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e); }
function validateMobile(m) { return /^[6-9]\d{9}$/.test(m.replace(/[\s\-+]/g, "")); }

// ── PASSWORD ──────────────────────────────────────────────────────────────────
window.checkPwStrength = function (pw) {
  const fill  = document.getElementById("pw-fill");
  const label = document.getElementById("pw-label");
  if (!fill || !label) return;
  let score = 0;
  if (pw.length >= 8)       score++;
  if (/[A-Z]/.test(pw))     score++;
  if (/[0-9]/.test(pw))     score++;
  if (/[^a-zA-Z0-9]/.test(pw)) score++;
  const configs = [
    { w:"0%",   c:"transparent", t:"" },
    { w:"25%",  c:"#E8162B",     t:"⚠️ Weak — add more characters" },
    { w:"50%",  c:"#F39C12",     t:"😐 Fair — try adding numbers" },
    { w:"75%",  c:"#3498DB",     t:"👍 Good — almost there!" },
    { w:"100%", c:"#2ECC71",     t:"✅ Strong password!" }
  ];
  const cfg = configs[score] || configs[0];
  fill.style.width      = cfg.w;
  fill.style.background = cfg.c;
  label.textContent     = cfg.t;
  label.style.color     = cfg.c;
};

window.togglePw = function (id, btn) {
  const inp = document.getElementById(id);
  inp.type = inp.type === "password" ? "text" : "password";
  btn.querySelector("i").className = inp.type === "password" ? "fas fa-eye" : "fas fa-eye-slash";
};

// ── REGISTER STEPS ────────────────────────────────────────────────────────────
window.goRegStep = function (n) {
  document.getElementById("reg-step1").style.display = n === 1 ? "block" : "none";
  document.getElementById("reg-step2").style.display = n === 2 ? "block" : "none";
  document.getElementById("reg-step3").style.display = n === 3 ? "block" : "none";
  ["sd1","sd2","sd3"].forEach((id, i) =>
    document.getElementById(id).className = "step-dot" + (i < n ? " done" : "")
  );
};

window.regStep1 = function () {
  const name   = document.getElementById("reg-name").value.trim();
  const email  = document.getElementById("reg-email").value.trim();
  const mobile = document.getElementById("reg-mobile").value.trim();
  const role   = document.getElementById("reg-role").value;
  const blood  = document.getElementById("reg-blood").value;
  let ok = true;
  if (!name)               { setErr("err-name",   true);  setInputErr("reg-name",   true);  ok = false; } else { setErr("err-name",   false); setInputErr("reg-name",   false); }
  if (!validateEmail(email)){ setErr("err-email",  true);  setInputErr("reg-email",  true);  ok = false; } else { setErr("err-email",  false); setInputErr("reg-email",  false); }
  if (!validateMobile(mobile)){ setErr("err-mobile",true); setInputErr("reg-mobile",true); ok = false; } else { setErr("err-mobile",false); setInputErr("reg-mobile",false); }
  if (!role)               { setErr("err-role",   true);  ok = false; } else setErr("err-role",  false);
  if (!blood)              { setErr("err-blood",  true);  ok = false; } else setErr("err-blood", false);
  if (ok) window.goRegStep(2);
};

window.regStep2 = function () { window.goRegStep(3); };

// ── FEEDBACK STARS ────────────────────────────────────────────────────────────
window.setRating = function (n) {
  window.appState.rating = n;
  document.querySelectorAll("#stars .star").forEach((s, i) =>
    s.classList.toggle("active", i < n)
  );
};

// ── INIT ──────────────────────────────────────────────────────────────────────
document.addEventListener("DOMContentLoaded", () => {
  // Ensure index page is active on load
  if (!document.querySelector(".page.active")) {
    showPage("index");
  }
});
document.addEventListener("DOMContentLoaded", function () {
  const btn = document.getElementById("getStartedBtn");

  if (btn) {
    btn.addEventListener("click", function () {
      showPage('register');
    });
  }
});
