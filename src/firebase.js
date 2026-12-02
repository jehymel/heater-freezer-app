// src/firebase.js
// Firebase app initialization and Firestore collection/document helpers (Option B: Direct Config).

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  initializeFirestore,
  persistentLocalCache,
  persistentMultipleTabManager,
  collection,
  doc
} from 'firebase/firestore';

// Paste your 6 values from Firebase Console -> Project settings -> Your apps -> SDK setup (Config)
const directConfig = {
  apiKey: "AIzaSyA6wi-ZwHwpORquywrsGpXwt26NpHE-7YY",
  authDomain: "heaterclassic-2c462.firebaseapp.com",
  projectId: "heaterclassic-2c462",
  storageBucket: "heaterclassic-2c462.firebasestorage.app",
  messagingSenderId: "511439455597",
  appId: "1:511439455597:web:4e493c142971cb3f1c4664"
};

const firebaseConfig =
  typeof __firebase_config !== 'undefined'
    ? JSON.parse(__firebase_config)
    : directConfig;

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);

let db;
try {
  db = initializeFirestore(app, {
    localCache: persistentLocalCache({
      tabManager: persistentMultipleTabManager()
    })
  });
} catch {
  // Fallback if browser blocks IndexedDB (e.g., Safari Private Mode)
  db = getFirestore(app);
}
export { db };

export const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

export const publicCol = (name) =>
  collection(db, 'artifacts', appId, 'public', 'data', name);

export const publicDoc = (name, id) =>
  doc(db, 'artifacts', appId, 'public', 'data', name, id);

export const userPrefDoc = (uid) =>
  doc(db, 'artifacts', appId, 'users', uid, 'prefs', 'profile');
