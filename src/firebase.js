// src/firebase.js
// Firebase app initialization and Firestore collection/document helpers.

import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, collection } from 'firebase/firestore';

const firebaseConfig =
  typeof __firebase_config !== 'undefined' ? JSON.parse(__firebase_config) : {};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);
export const appId = typeof __app_id !== 'undefined' ? __app_id : 'default-app-id';

export const publicCol = (name) => collection(db, 'artifacts', appId, 'public', 'data', name);
export const publicDoc = (name, id) => doc(db, 'artifacts', appId, 'public', 'data', name, id);
export const userPrefDoc = (uid) => doc(db, 'artifacts', appId, 'users', uid, 'prefs', 'profile');
