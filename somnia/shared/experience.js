import { auth, db } from "./firebase.js";
import {
  onAuthStateChanged, signInAnonymously
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  collection, doc, runTransaction, serverTimestamp, Timestamp, updateDoc
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";
import { initializeWorld } from "./world.js";
import { SomniaAudio } from "./audio.js";

const $ = id => document.getElementById(id);
const scenes = [
 {name:"THE ORIGIN OF THE CURRENT",count:"MOVEMENT 01 / 05",eyebrow:"THE GROUND BENEATH IDENTITY",title:"The Origin of the Current",body:"Before identity, memory and personality, there is awareness. Thoughts, emotions and histories rise and pass, like waves across a deeper current.",hint:"STILL WATER · FIRST LIGHT"},
 {name:"THE FIRST BREAK IN THE CURRENT",count:"MOVEMENT 02 / 05",eyebrow:"THE SHAPING OF IDENTITY",title:"The First Break",body:"Experience gathers names, roles and stories. What begins as a way to understand the world can gradually become the frame through which the world is seen.",hint:"THRESHOLDS · A THREAD TAKING FORM"},
 {name:"THE DRIFT",count:"MOVEMENT 03 / 05",eyebrow:"WHEN CURRENTS DIVERGE",title:"The Drift",body:"Thought, expectation, memory and the demands of living can pull in different directions. The drift is not a failure or a punishment. It is part of the human story.",hint:"CROSSCURRENTS · SHIFTING LIGHT"},
 {name:"THE RETURN",count:"MOVEMENT 04 / 05",eyebrow:"RECOGNITION",title:"The Return",body:"Return is not a journey backward. It is the recognition of the awareness that has been present through every change. The experiences of the drift are not erased. They are carried differently.",hint:"A BRIDGE · A CHANGE IN PERSPECTIVE"},
 {name:"TRUE SELF",count:"MOVEMENT 05 / 05",eyebrow:"AWARENESS IN ORDINARY LIFE",title:"True Self",body:"Awareness remains the ground. Identity becomes a way of moving through the world, not a cage. Meaning is made in the ordinary movement of living.",hint:"OPEN LANDSCAPE · A QUIET PATH"},
 {name:"RETURN TO LIFE",count:"CLOSING",eyebrow:"THE JOURNEY CONTINUES",title:"Nothing needs to be concluded.",body:"The experience ends here. Life does not. Its relationships, responsibilities, ambitions and uncertainties remain. You can return to them without needing to name what this moment meant.",hint:"THE SAME HORIZON · CHANGED LIGHT"}
];
let active = 0, world = null, sessionRef = null, audioEnabled = false;
const audio = new SomniaAudio();

async function hashCode(value) {
  const clean = value.toUpperCase().replaceAll("-", "").replace(/\s/g, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clean));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function saveLocal() {
  try { localStorage.setItem("somnia_ephemera_position", String(active)); } catch {}
}
async function renderScene() {
  const scene = scenes[active];
  $("movementCount").textContent = scene.count;
  $("sceneName").textContent = scene.name;
  $("sceneCopy").innerHTML = `<p class="eyebrow">${scene.eyebrow}</p><h1>${scene.title}</h1><p>${scene.body}</p>${
    active === 0 ? '<button class="button primary" id="beginJourney">Begin the journey <span>↗</span></button>' :
    active === 5 ? '<button class="button primary" id="finishJourney">Return to life</button>' :
    '<button class="button primary" id="sceneAdvance">Continue <span>↗</span></button>'}`;
  $("sceneHint").textContent = scene.hint;
  $("previousScene").disabled = active === 0;
  $("nextScene").textContent = active === 5 ? "RETURN TO LIFE →" : "CONTINUE →";
  $("nextScene").disabled = active === 5;
  $("progressBar").style.width = `${(active / 5) * 100}%`;
  $("beginJourney")?.addEventListener("click", () => go(1));
  $("sceneAdvance")?.addEventListener("click", () => go(active + 1));
  $("finishJourney")?.addEventListener("click", () => {
    $("pausePanel").classList.remove("hidden");
    $("pausePanel").querySelector("h2").textContent = "Return to life.";
  });
  world?.setScene(active);
  await audio.setScene(active);
}
async function go(next) {
  active = Math.max(0, Math.min(5, next));
  await renderScene();
  saveLocal();
  if (sessionRef) {
    try { await updateDoc(sessionRef, { position: active, updatedAt: serverTimestamp() }); }
    catch (error) { console.warn("Progress sync unavailable", error); }
  }
}

$("accessForm").addEventListener("submit", async event => {
  event.preventDefault();
  const code = $("accessCode").value.trim();
  $("accessMessage").textContent = "Checking your access…";
  try {
    if (!auth.currentUser) await signInAnonymously(auth);
    const passId = await hashCode(code);
    const passRef = doc(db, "accessPasses", passId);
    const newSessionRef = doc(db, "experienceSessions", auth.currentUser.uid);
    const position = await runTransaction(db, async transaction => {
      const passSnap = await transaction.get(passRef);
      if (!passSnap.exists()) throw new Error("CODE_NOT_FOUND");
      const pass = passSnap.data();
      if (pass.revoked) throw new Error("CODE_REVOKED");
      if (pass.expiresAt && pass.expiresAt.toDate() < new Date()) throw new Error("CODE_EXPIRED");
      if ((pass.entriesUsed || 0) >= (pass.entryLimit || 1)) throw new Error("ENTRY_LIMIT_REACHED");
      const sessionSnap = await transaction.get(newSessionRef);
      const savedPosition = sessionSnap.exists() ? Number(sessionSnap.data().position || 0) : 0;
      transaction.update(passRef, {
        entriesUsed: (pass.entriesUsed || 0) + 1,
        lastRedeemedBy: auth.currentUser.uid,
        lastRedeemedAt: serverTimestamp()
      });
      transaction.set(newSessionRef, {
        passId, position: Math.min(5, Math.max(0, savedPosition)),
        updatedAt: serverTimestamp()
      });
      return savedPosition;
    });
    sessionRef = newSessionRef;
    active = Math.min(5, Math.max(0, Number(position || 0)));
    sessionStorage.setItem("somnia_ephemera_session", "active");
    $("entry").classList.add("hidden");
    $("world").classList.remove("hidden");
    world = initializeWorld($("worldCanvas"), () => $("pausePanel").classList.remove("hidden"));
    await renderScene();
  } catch (error) {
    const messages = {
      CODE_NOT_FOUND: "That code could not be found. Check it and try again.",
      CODE_REVOKED: "This access code has been revoked. Please contact Somnia support.",
      CODE_EXPIRED: "This access code has expired. Please contact Somnia support.",
      ENTRY_LIMIT_REACHED: "This access code has used all its permitted entries."
    };
    $("accessMessage").textContent = messages[error.message] || error.message || "We could not validate this code. Please try again.";
  }
});

$("previousScene").addEventListener("click", () => go(active - 1));
$("nextScene").addEventListener("click", () => go(active + 1));
$("pauseBtn").addEventListener("click", () => $("pausePanel").classList.remove("hidden"));
$("resumeBtn").addEventListener("click", () => $("pausePanel").classList.add("hidden"));
$("exitBtn").addEventListener("click", () => {
  saveLocal();
  $("pausePanel").classList.add("hidden");
  $("world").classList.add("hidden");
  $("entry").classList.remove("hidden");
});
$("soundToggle").addEventListener("click", async () => {
  audioEnabled = !audioEnabled;
  if (audioEnabled) { const ok = await audio.enable(); if (!ok) audioEnabled = false; }
  else audio.disable();
  $("soundToggle").textContent = audioEnabled ? "SOUND ON" : "SOUND OFF";
});
onAuthStateChanged(auth, async user => {
  if (!user || user.isAnonymous === false) return;
  // Restore the visitor's saved position in this browser without consuming another entry.
  const existing = sessionStorage.getItem("somnia_ephemera_session");
  if (existing !== "active") return;
  const { getDoc } = await import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js");
  const ref = doc(db, "experienceSessions", user.uid);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) { sessionStorage.removeItem("somnia_ephemera_session"); return; }
    sessionRef = ref;
    active = Math.min(5, Math.max(0, Number(snap.data().position || 0)));
    $("entry").classList.add("hidden");
    $("world").classList.remove("hidden");
    world = initializeWorld($("worldCanvas"), () => $("pausePanel").classList.remove("hidden"));
    await renderScene();
  } catch (error) { console.warn("Could not restore session", error); }
});
