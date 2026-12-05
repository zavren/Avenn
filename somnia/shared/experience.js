// SOMNIA / EPHEMERA
// Keep access verification independent from the 3D renderer. A rendering/CDN
// failure must never prevent the access form from responding.
const $ = id => document.getElementById(id);
const sequence = [
  { name: "BEFORE THE NAME", count: "PROLOGUE" },
  { name: "THE ORIGIN OF THE CURRENT", count: "MOVEMENT 01 / 05" },
  { name: "THE FIRST BREAK IN THE CURRENT", count: "MOVEMENT 02 / 05" },
  { name: "THE DRIFT", count: "MOVEMENT 03 / 05" },
  { name: "THE RETURN", count: "MOVEMENT 04 / 05" },
  { name: "TRUE SELF", count: "MOVEMENT 05 / 05" },
  { name: "THE CURRENT CONTINUES", count: "EPILOGUE" }
];

let active = 0;
let world = null;
let sessionRef = null;
let busy = false;
let firebaseModules = null;

function setAccessMessage(message, isError = false) {
  const node = $("accessMessage");
  if (!node) return;
  node.textContent = message;
  node.dataset.state = isError ? "error" : "info";
}

async function loadFirebase() {
  if (firebaseModules) return firebaseModules;
  const [appModule, authModule, firestoreModule, local] = await Promise.all([
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
    import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
    import("./firebase.js")
  ]);
  firebaseModules = { ...authModule, ...firestoreModule, ...local };
  return firebaseModules;
}

async function hashCode(value) {
  const clean = value.toUpperCase().replaceAll("-", "").replace(/\s/g, "");
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clean));
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}

function saveLocal() {
  try { localStorage.setItem("somnia_ephemera_position", String(active)); } catch {}
}

async function ensureWorld() {
  if (world) return world;
  const { initializeWorld } = await import("./world.js");
  world = initializeWorld($("worldCanvas"), () => openPause());
  return world;
}

async function showWorld() {
  $("entry").classList.add("hidden");
  $("world").classList.remove("hidden");
  $("loadingNote").classList.remove("hidden");
  try {
    await ensureWorld();
    world.setScene(active);
    $("loadingNote").classList.add("hidden");
    renderNavigation();
  } catch (error) {
    console.error("Ephemera world failed to initialise:", error);
    $("loadingNote").textContent = "The experience could not load. Your access is safe. Please refresh or try another browser.";
    $("loadingNote").classList.remove("hidden");
    $("world").classList.add("hidden");
    $("entry").classList.remove("hidden");
    setAccessMessage("Your access was verified, but the 3D world could not load. Please refresh and try again.", true);
  }
}

function renderNavigation() {
  const s = sequence[active];
  $("movementCount").textContent = s.count;
  $("sceneName").textContent = s.name;
  $("previousScene").disabled = active === 0;
  $("nextScene").textContent = active === sequence.length - 1 ? "RETURN TO LIFE ↗" : "CONTINUE →";
  $("progressBar").style.width = `${(active / (sequence.length - 1)) * 100}%`;
  const isOrigin = active === 1;
  $("movementProgress").textContent = isOrigin ? "MOVEMENT DEVELOPMENT · 5%" : "VISUAL WORLD · IN PROGRESS";
  $("walkHint").classList.toggle("hidden", !isOrigin);
  $("walkPad").classList.toggle("hidden", !isOrigin);
}

async function saveProgress() {
  saveLocal();
  if (sessionRef && firebaseModules) {
    const { updateDoc, serverTimestamp } = firebaseModules;
    try { await updateDoc(sessionRef, { position: active, updatedAt: serverTimestamp() }); }
    catch (error) { console.warn("Progress sync unavailable", error); }
  }
}

async function go(next) {
  if (busy) return;
  busy = true;
  const destination = Math.max(0, Math.min(sequence.length - 1, next));
  if (destination === active) { busy = false; return; }
  active = destination;
  world?.setScene(active);
  renderNavigation();
  await saveProgress();
  window.setTimeout(() => { busy = false; }, 650);
  if (active === sequence.length - 1) openPause(true);
}

function openPause(ending = false) {
  const panel = $("pausePanel");
  panel.querySelector("h2").textContent = ending ? "Return to life." : "The current remains.";
  panel.querySelector("p:not(.eyebrow)").textContent = ending
    ? "The experience ends here. Life continues beyond it. You can return to the beginning whenever you wish."
    : "Your place in the experience is saved. You can return when you are ready.";
  $("resumeBtn").textContent = ending ? "Experience again" : "Resume experience";
  panel.classList.remove("hidden");
  world?.setPaused(true);
}
function closePause() {
  $("pausePanel").classList.add("hidden");
  world?.setPaused(false);
}

$("accessForm")?.addEventListener("submit", async event => {
  event.preventDefault();
  if (busy) return;
  const code = $("accessCode").value.trim();
  if (!code) {
    setAccessMessage("Enter your access code to continue.", true);
    return;
  }

  busy = true;
  const button = $("accessForm").querySelector('button[type="submit"]');
  const originalLabel = button?.innerHTML || "Enter ↗";
  if (button) { button.disabled = true; button.textContent = "VERIFYING…"; }
  setAccessMessage("Verifying your access…");

  try {
    const { auth, db, signInAnonymously, doc, runTransaction, serverTimestamp } = await loadFirebase();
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
        passId,
        position: Math.min(sequence.length - 1, Math.max(0, savedPosition)),
        updatedAt: serverTimestamp()
      });
      return savedPosition;
    });

    sessionRef = newSessionRef;
    active = Math.min(sequence.length - 1, Math.max(0, Number(position || 0)));
    sessionStorage.setItem("somnia_ephemera_session", "active");
    setAccessMessage("");
    await showWorld();
  } catch (error) {
    console.error("Somnia access verification failed:", error);
    const messages = {
      CODE_NOT_FOUND: "That code could not be found. Check it and try again.",
      CODE_REVOKED: "This access code has been revoked. Please contact Somnia support.",
      CODE_EXPIRED: "This access code has expired. Please contact Somnia support.",
      ENTRY_LIMIT_REACHED: "This access code has used all its permitted entries. Please contact Somnia support."
    };
    const message = messages[error.message] || error.message || "We could not verify your access. Please try again.";
    setAccessMessage(message, true);
  } finally {
    busy = false;
    if (button) { button.disabled = false; button.innerHTML = originalLabel; }
  }
});

$("previousScene")?.addEventListener("click", () => go(active - 1));
$("nextScene")?.addEventListener("click", () => {
  if (active === sequence.length - 1) openPause(true);
  else go(active + 1);
});
$("pauseBtn")?.addEventListener("click", () => openPause());
$("resumeBtn")?.addEventListener("click", () => {
  if (active === sequence.length - 1) {
    active = 0;
    world?.setScene(0);
    renderNavigation();
    saveProgress();
  }
  closePause();
});
$("exitBtn")?.addEventListener("click", async () => {
  await saveProgress();
  closePause();
  $("world").classList.add("hidden");
  $("entry").classList.remove("hidden");
});

(async function restoreSession() {
  try {
    const { auth, db, onAuthStateChanged, doc, getDoc } = await loadFirebase();
    onAuthStateChanged(auth, async user => {
      if (!user || !user.isAnonymous) return;
      if (sessionStorage.getItem("somnia_ephemera_session") !== "active") return;
      const ref = doc(db, "experienceSessions", user.uid);
      try {
        const snap = await getDoc(ref);
        if (!snap.exists()) {
          sessionStorage.removeItem("somnia_ephemera_session");
          return;
        }
        sessionRef = ref;
        active = Math.min(sequence.length - 1, Math.max(0, Number(snap.data().position || 0)));
        await showWorld();
      } catch (error) {
        console.warn("Could not restore experience session:", error);
      }
    });
  } catch (error) {
    console.warn("Firebase could not initialise on page load:", error);
    // The access form remains active and will display a useful error on submit.
  }
})();
