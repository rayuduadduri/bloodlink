// ─── MAP.JS ───────────────────────────────────────────────────────────────────
// Handles the Live Map and Search Donors map using Leaflet + Firestore donors

import { db } from "./firebase-config.js";
import {
  collection, getDocs, query, where
} from "https://www.gstatic.com/firebasejs/10.7.1/firebase-firestore.js";

let mainMap       = null;
let searchMapInst = null;
let userLocationMarker = null;
let userLatLng    = null;
let radiusCircle  = null;

// ── BLOOD COLOUR MAP ─────────────────────────────────────────────────────────
function bloodColor(bg) {
  const map = {
    "O+":"#E8162B","O-":"#9B0E1E",
    "A+":"#F39C12","A-":"#E67E22",
    "B+":"#3498DB","B-":"#2980B9",
    "AB+":"#9B59B6","AB-":"#6C3483"
  };
  return map[bg] || "#E8162B";
}

// ── CUSTOM DROP ICON ─────────────────────────────────────────────────────────
function makeIcon(blood) {
  const c = bloodColor(blood);
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='36' height='44' viewBox='0 0 36 44'>
    <path d='M18 2 C18 2 2 18 2 28 A16 16 0 0 0 34 28 C34 18 18 2 18 2Z'
          fill='${c}' stroke='white' stroke-width='2'/>
    <text x='18' y='33' text-anchor='middle' font-family='Space Mono,monospace'
          font-size='9' font-weight='bold' fill='white'>${blood}</text>
  </svg>`;
  return L.divIcon({ html: svg, iconSize:[36,44], iconAnchor:[18,44], popupAnchor:[0,-44], className:"" });
}

function makeUserIcon() {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'>
    <circle cx='20' cy='20' r='18' fill='#2ECC71' stroke='white' stroke-width='3'/>
    <circle cx='20' cy='20' r='6' fill='white'/>
    <text x='20' y='36' text-anchor='middle' font-family='DM Sans,sans-serif'
          font-size='7' font-weight='bold' fill='white'>YOU</text>
  </svg>`;
  return L.divIcon({ html: svg, iconSize:[40,40], iconAnchor:[20,20], popupAnchor:[0,-20], className:"" });
}

// ── HAVERSINE DISTANCE (km) ───────────────────────────────────────────────────
function haversine(lat1, lng1, lat2, lng2) {
  const R = 6371;
  const dLat = (lat2 - lat1) * Math.PI / 180;
  const dLng = (lng2 - lng1) * Math.PI / 180;
  const a = Math.sin(dLat/2)**2 +
            Math.cos(lat1 * Math.PI/180) * Math.cos(lat2 * Math.PI/180) *
            Math.sin(dLng/2)**2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
}

// ── GET USER LOCATION ─────────────────────────────────────────────────────────
export function getUserLocation() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) { resolve(null); return; }
    navigator.geolocation.getCurrentPosition(
      pos => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
      ()  => resolve(null),
      { timeout: 8000 }
    );
  });
}

// ── FETCH ALL DONORS FROM FIRESTORE ──────────────────────────────────────────
async function fetchDonors(bloodFilter) {
  let q = query(collection(db, "users"), where("available", "==", true));
  if (bloodFilter) q = query(collection(db, "users"), where("available","==",true), where("blood","==",bloodFilter));
  const snap = await getDocs(q);
  return snap.docs.map(d => ({ uid: d.id, ...d.data() })).filter(u => u.lat && u.lng);
}

// ── INIT MAIN MAP ─────────────────────────────────────────────────────────────
export async function initMainMap() {
  const el = document.getElementById("map-container");
  if (!el) return;

  if (mainMap) { mainMap.remove(); mainMap = null; }

  // Default centre: Hyderabad
  let centre = [17.4126, 78.4471];
  userLatLng = await getUserLocation();
  if (userLatLng) centre = [userLatLng.lat, userLatLng.lng];

  mainMap = L.map("map-container").setView(centre, 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors"
  }).addTo(mainMap);

  // User location marker
  if (userLatLng) {
    userLocationMarker = L.marker([userLatLng.lat, userLatLng.lng], { icon: makeUserIcon() })
      .addTo(mainMap)
      .bindPopup("<b>📍 Your Location</b>");
  }

  // Load donors from Firestore + fallback MOCK data
  let donors = await fetchDonors();

  // If Firestore returns no location-aware donors, use mock data so map isn't empty
  if (!donors.length) donors = window.MOCK_DONORS || [];

  donors.forEach(d => {
    L.marker([d.lat, d.lng], { icon: makeIcon(d.blood) })
      .addTo(mainMap)
      .bindPopup(
        `<div style="font-family:'DM Sans',sans-serif;min-width:140px;">
           <b style="font-size:1rem;">${d.name}</b><br>
           <span style="color:${bloodColor(d.blood)};font-weight:700;font-size:0.9rem;">${d.blood}</span>
           ${d.area ? `<br><small>📍 ${d.area}</small>` : ""}
           <br><small style="color:${d.available ? '#2ECC71':'#E8162B'};">${d.available ? "✅ Available":"❌ Unavailable"}</small>
         </div>`
      );
  });

  // Legend
  const legend = document.getElementById("map-legend");
  if (legend) {
    const groups = [...new Set(donors.map(d => d.blood))];
    legend.innerHTML = groups.map(bg =>
      `<span style="display:flex;align-items:center;gap:6px;font-size:0.78rem;color:rgba(255,255,255,0.6);">
         <span style="width:12px;height:12px;border-radius:50%;background:${bloodColor(bg)};display:inline-block;"></span>${bg}
       </span>`
    ).join("");
  }

  // Donor count
  const countEl = document.getElementById("map-donor-count");
  if (countEl) countEl.textContent = donors.length;
}

// ── INIT SEARCH MAP ───────────────────────────────────────────────────────────
export async function initSearchMap(bloodFilter, radiusKm) {
  const el = document.getElementById("search-map-container");
  if (!el) return;

  if (searchMapInst) { searchMapInst.remove(); searchMapInst = null; }
  if (radiusCircle)  { radiusCircle = null; }

  // Ensure user location is known
  if (!userLatLng) userLatLng = await getUserLocation();
  const centre = userLatLng ? [userLatLng.lat, userLatLng.lng] : [17.4126, 78.4471];

  searchMapInst = L.map("search-map-container").setView(centre, 12);
  L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
    attribution: "© OpenStreetMap contributors"
  }).addTo(searchMapInst);

  // User marker
  if (userLatLng) {
    L.marker(centre, { icon: makeUserIcon() }).addTo(searchMapInst)
      .bindPopup("<b>📍 Your Location</b>");

    // Radius circle
    if (radiusKm) {
      radiusCircle = L.circle(centre, {
        radius: radiusKm * 1000,
        color: "#E8162B",
        fillColor: "rgba(232,22,43,0.07)",
        fillOpacity: 0.5,
        weight: 2,
        dashArray: "6 4"
      }).addTo(searchMapInst);
    }
  }

  // Fetch & filter donors
  let donors = await fetchDonors(bloodFilter || null);
  if (!donors.length) donors = (window.MOCK_DONORS || []).filter(d =>
    !bloodFilter || d.blood === bloodFilter
  );

  // Filter by radius if user location known
  let filtered = donors;
  if (userLatLng && radiusKm) {
    filtered = donors.filter(d =>
      haversine(userLatLng.lat, userLatLng.lng, d.lat, d.lng) <= radiusKm
    );
  }

  filtered.forEach(d => {
    const dist = userLatLng
      ? ` · ${haversine(userLatLng.lat, userLatLng.lng, d.lat, d.lng).toFixed(1)} km away`
      : "";
    L.marker([d.lat, d.lng], { icon: makeIcon(d.blood) })
      .addTo(searchMapInst)
      .bindPopup(
        `<div style="font-family:'DM Sans',sans-serif;min-width:140px;">
           <b>${d.name}</b><br>
           <span style="color:${bloodColor(d.blood)};font-weight:700;">${d.blood}</span>
           ${d.area ? `<br><small>📍 ${d.area}${dist}</small>` : ""}
         </div>`
      );
  });

  if (filtered.length) {
    const bounds = L.latLngBounds(filtered.map(d => [d.lat, d.lng]));
    if (userLatLng) bounds.extend(centre);
    searchMapInst.fitBounds(bounds, { padding: [40, 40] });
  }

  return filtered;
}

// ── EXPOSE TO GLOBAL (used by inline HTML handlers) ──────────────────────────
window.initMainMap   = initMainMap;
window.initSearchMap = initSearchMap;
