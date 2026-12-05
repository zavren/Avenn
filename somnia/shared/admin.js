import { auth, provider, db } from "./firebase.js";
import {
  signInWithPopup, onAuthStateChanged, signOut
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import {
  collection, doc, getDocs, orderBy, query, setDoc, updateDoc,
  serverTimestamp, Timestamp
} from "https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js";

const $ = id => document.getElementById(id);
const ADMIN_EMAIL = "loomcast.service@gmail.com";
let records = [];

$("googleSignIn").addEventListener("click", async () => {
  $("loginMessage").textContent = "Opening Google sign-in…";
  try { await signInWithPopup(auth, provider); }
  catch (e) { $("loginMessage").textContent = friendlyError(e); }
});
$("signOut").addEventListener("click", () => signOut(auth));

onAuthStateChanged(auth, async user => {
  if (!user) {
    $("loginPanel").classList.remove("hidden");
    $("dashboard").classList.add("hidden");
    $("signOut").classList.add("hidden");
    return;
  }
  if (user.email?.toLowerCase() !== ADMIN_EMAIL || !user.emailVerified) {
    $("loginMessage").textContent = "This Google account is not authorised for Somnia administration.";
    await signOut(auth);
    return;
  }
  $("loginPanel").classList.add("hidden");
  $("dashboard").classList.remove("hidden");
  $("signOut").classList.remove("hidden");
  await refresh();
});

async function refresh() {
  $("passesBody").innerHTML = '<tr><td colspan="6">Loading…</td></tr>';
  try {
    const q = query(collection(db, "accessPasses"), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    records = snap.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  } catch (e) {
    $("passesBody").innerHTML = `<tr><td colspan="6">${escapeHtml(friendlyError(e))}</td></tr>`;
  }
}

function render() {
  $("totalIssued").textContent = records.length;
  $("totalRedeemed").textContent = records.reduce((n, r) => n + (r.entriesUsed || 0), 0);
  $("totalRevoked").textContent = records.filter(r => r.revoked).length;
  $("passesBody").innerHTML = records.map(r => {
    const expired = r.expiresAt && r.expiresAt.toDate() < new Date();
    const status = r.revoked ? "REVOKED" : expired ? "EXPIRED" : "ACTIVE";
    return `<tr>
      <td>${escapeHtml(r.email || "")}</td>
      <td>${escapeHtml(r.orderRef || "—")}</td>
      <td class="status">${status}</td>
      <td>${r.entriesUsed || 0} / ${r.entryLimit || 1}</td>
      <td>${r.createdAt ? r.createdAt.toDate().toLocaleDateString() : "—"}</td>
      <td>${r.revoked ? "—" : `<button class="text-link" data-revoke="${r.id}">Revoke</button>`}</td>
    </tr>`;
  }).join("") || '<tr><td colspan="6">No access passes yet.</td></tr>';

  document.querySelectorAll("[data-revoke]").forEach(button => {
    button.addEventListener("click", async () => {
      if (!confirm("Revoke this access pass?")) return;
      try {
        await updateDoc(doc(db, "accessPasses", button.dataset.revoke), {
          revoked: true, revokedAt: serverTimestamp()
        });
        await refresh();
      } catch (e) { alert(friendlyError(e)); }
    });
  });
}

$("issueForm").addEventListener("submit", async event => {
  event.preventDefault();
  $("issueMessage").textContent = "Generating a secure access code…";
  $("issuedResult").classList.add("hidden");
  try {
    const code = generateCode();
    const codeHash = await sha256(code);
    const expiryValue = $("expiryDate").value;
    const expiresAt = expiryValue
      ? Timestamp.fromDate(new Date(`${expiryValue}T23:59:59`))
      : null;
    const pass = {
      email: $("buyerEmail").value.trim().toLowerCase(),
      orderRef: $("orderRef").value.trim(),
      entryLimit: Number($("entryLimit").value),
      entriesUsed: 0,
      expiresAt,
      note: $("adminNote").value.trim(),
      revoked: false,
      createdBy: auth.currentUser.email,
      createdAt: serverTimestamp()
    };
    if (!pass.email) throw new Error("Enter the buyer's email address.");
    if (!Number.isInteger(pass.entryLimit) || pass.entryLimit < 1 || pass.entryLimit > 20)
      throw new Error("Entry allowance must be between 1 and 20.");
    await setDoc(doc(db, "accessPasses", codeHash), pass);

    $("issueMessage").textContent = "Access pass created.";
    $("issuedResult").classList.remove("hidden");
    $("issuedResult").innerHTML = `<div style="margin-top:16px;padding:18px;background:#0b111a;border:1px solid #394553">
      <p class="eyebrow">NEW ACCESS CODE</p>
      <strong style="font:500 27px Manrope;letter-spacing:.12em">${escapeHtml(code)}</strong>
      <p style="font-size:11px;color:#aeb8c2">Send this code to the buyer. It is shown only once.</p>
      <button id="copyCode" class="button">Copy code</button>
    </div>`;
    $("copyCode").addEventListener("click", async () => {
      await navigator.clipboard.writeText(code);
      $("copyCode").textContent = "Copied";
    });
    $("issueForm").reset();
    $("entryLimit").value = 5;
    await refresh();
  } catch (e) {
    $("issueMessage").textContent = friendlyError(e);
  }
});

function generateCode() {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = new Uint8Array(12);
  crypto.getRandomValues(bytes);
  let out = "";
  for (const byte of bytes) out += alphabet[byte % alphabet.length];
  return out.match(/.{1,4}/g).join("-");
}
async function sha256(value) {
  const bytes = new TextEncoder().encode(value.toUpperCase().replaceAll("-", ""));
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(b => b.toString(16).padStart(2, "0")).join("");
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function friendlyError(error) {
  const code = error?.code || "";
  if (code.includes("permission-denied")) return "Permission denied. Check that the new Firestore rules have been published.";
  if (code.includes("unavailable")) return "Firestore is temporarily unavailable. Please try again.";
  if (code.includes("failed-precondition")) return "Firestore needs an index or setup change. Check the browser console.";
  return error?.message || "Something went wrong. Please try again.";
}
