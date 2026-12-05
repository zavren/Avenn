import { initializeApp } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js";
import { getAuth, GoogleAuthProvider } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { getFirestore } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { getFunctions } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";

export const firebaseConfig = {
  apiKey: "AIzaSyDNLHCiXjEBbZTLwsRYr-KvPqeVmLI3D9M",
  authDomain: "somnia-by-mtaaniweb.firebaseapp.com",
  projectId: "somnia-by-mtaaniweb",
  storageBucket: "somnia-by-mtaaniweb.firebasestorage.app",
  messagingSenderId: "139405572034",
  appId: "1:139405572034:web:77271e942e260f30a8c85b",
  measurementId: "G-7EK0NC150K"
};
const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const provider = new GoogleAuthProvider();
export const db = getFirestore(app);
export const functions = getFunctions(app, "us-central1");
