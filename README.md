# BloodLink — Real-Time Blood Donor Matching

## 🚀 Quick Start

**Just open `bloodlink-v8.html` in your browser — no server needed.**

---

## ⚠️ IMPORTANT — Fix Firestore Security Rules (Fixes Admin Permission Error)

The "Missing or insufficient permissions" error when admin approves/rejects is caused by Firestore default rules.

**Go to: Firebase Console → Firestore Database → Rules** and paste this, then click **Publish**:

```
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId} {
      allow read: if request.auth != null;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    match /requests/{reqId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update: if request.auth != null;
    }
    match /bloodRequests/{reqId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
      allow update: if request.auth != null;
      match /healthForm/{formId} {
        allow read, create, update: if request.auth != null;
      }
    }
    match /feedback/{docId} {
      allow read: if request.auth != null;
      allow create: if request.auth != null;
    }
  }
}
```

---

## 🔥 Firebase Config

Credentials are already embedded in `bloodlink-v8.html`. Search for `FIREBASE_CONFIG` to update them.

---

## 🛡️ Admin Access

Add your email to `ADMIN_EMAILS` in `bloodlink-v8.html`:

```js
const ADMIN_EMAILS = ["admin@bloodlink.com", "bloodlinkadmin@gmail.com", "youremail@gmail.com"];
```

---

## 📄 Document Viewing (Fixed)

- **Images** (JPG/PNG) — shown inline in modal
- **PDFs** — embedded iframe + download button  
- **Other files** (DOC etc.) — download link
- Files must be under 500KB to preview (stored as base64 in Firestore)

---

## 📁 Files

- `bloodlink-v8.html` — **Main file, open this**
- `firebase-config.js`, `app.js`, `auth.js`, `dashboard.js`, `map.js` — Reference modules
