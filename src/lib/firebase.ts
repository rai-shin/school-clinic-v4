// src/lib/firebase.ts
import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

const firebaseConfig = {
  apiKey: "AIzaSyC4GncndnM-4h_Sb1JuSDWB27o_Pfqdv5s",
  authDomain: "org-docu-management.firebaseapp.com",
  projectId: "org-docu-management",
  storageBucket: "org-docu-management.firebasestorage.app",
  messagingSenderId: "841322381764",
  appId: "1:841322381764:web:ed5470ff962030f476a491",
  measurementId: "G-QFLYVJXLR4",
};

// Initialize Firebase
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

// Initialize services
export const auth = getAuth(app);
export const db = getFirestore(app);
export const storage = getStorage(app);

export default app;