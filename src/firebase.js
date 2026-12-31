import { initializeApp } from "firebase/app";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyB0Y5xe4tSRKMRSHHfeJsfABM9dzQyvV1o",
  authDomain: "cyberguard-cloud-15605.firebaseapp.com",
  projectId: "cyberguard-cloud-15605",
  storageBucket: "cyberguard-cloud-15605.firebasestorage.app",
  messagingSenderId: "811841065462",
  appId: "1:811841065462:web:a4391f4ca788bb70b737d7",
  measurementId: "G-HX7L61HPF2"
};

const app = initializeApp(firebaseConfig);

export const db = getFirestore(app);
