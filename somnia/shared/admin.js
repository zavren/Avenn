import { auth, provider, functions } from "./firebase.js";
import { signInWithPopup,onAuthStateChanged,signOut } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
const $=id=>document.getElementById(id), ADMIN_EMAIL="loomcast.service@gmail.com";
const listPasses=httpsCallable(functions,"adminListAccess"),createPass=httpsCallable(functions,"adminCreateAccess"),revokePass=httpsCallable(functions,"adminRevokeAccess");
let records=[];
$("googleSignIn").addEventListener("click",async()=>{ $("loginMessage").textContent="Opening Google sign-in…";try{await signInWithPopup(auth,provider)}catch(e){$("loginMessage").textContent=e.message}});
$("signOut").addEventListener("click",()=>signOut(auth));
onAuthStateChanged(auth,async user=>{
 if(!user){$("loginPanel").classList.remove("hidden");$("dashboard").classList.add("hidden");$("signOut").classList.add("hidden");return}
 if(user.email?.toLowerCase()!==ADMIN_EMAIL){$("loginMessage").textContent="This Google account is not authorised for Somnia administration.";await signOut(auth);return}
 $("loginPanel").classList.add("hidden");$("dashboard").classList.remove("hidden");$("signOut").classList.remove("hidden");await refresh();
});
async function refresh(){try{const r=await listPasses();records=r.data.records||[];render()}catch(e){$("passesBody").innerHTML=`<tr><td colspan="6">${e.message}</td></tr>`}}
function render(){
 $("totalIssued").textContent=records.length;$("totalRedeemed").textContent=records.reduce((a,r)=>a+(r.entriesUsed||0),0);$("totalRevoked").textContent=records.filter(r=>r.revoked).length;
 $("passesBody").innerHTML=records.map(r=>`<tr><td>${escapeHtml(r.email||"")}</td><td>${escapeHtml(r.orderRef||"—")}</td><td class="status">${r.revoked?"REVOKED":r.expired?"EXPIRED":"ACTIVE"}</td><td>${r.entriesUsed||0} / ${r.entryLimit||1}</td><td>${r.createdAt?new Date(r.createdAt).toLocaleDateString():"—"}</td><td>${r.revoked?"—":`<button class="text-link" data-revoke="${r.id}">Revoke</button>`}</td></tr>`).join("")||'<tr><td colspan="6">No access passes yet.</td></tr>';
 document.querySelectorAll("[data-revoke]").forEach(b=>b.addEventListener("click",async()=>{if(confirm("Revoke this access pass?")){await revokePass({id:b.dataset.revoke});await refresh()}}));
}
function escapeHtml(s){return String(s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]))}
$("issueForm").addEventListener("submit",async e=>{
 e.preventDefault();$("issueMessage").textContent="Generating a secure access code…";$("issuedResult").classList.add("hidden");
 try{const data={email:$("buyerEmail").value.trim(),orderRef:$("orderRef").value.trim(),entryLimit:Number($("entryLimit").value),expiresAt:$("expiryDate").value?new Date($("expiryDate").value+"T23:59:59").toISOString():null,note:$("adminNote").value.trim()};
 const r=await createPass(data);$("issueMessage").textContent="Access pass created.";const code=r.data.code;
 $("issuedResult").classList.remove("hidden");$("issuedResult").innerHTML=`<div style="margin-top:16px;padding:18px;background:#0b111a;border:1px solid #394553"><p class="eyebrow">NEW ACCESS CODE</p><strong style="font:500 27px Manrope;letter-spacing:.12em">${escapeHtml(code)}</strong><p style="font-size:11px;color:#aeb8c2">Send this code to the buyer. It is shown only once.</p><button id="copyCode" class="button">Copy code</button></div>`;$("copyCode").addEventListener("click",()=>navigator.clipboard.writeText(code));$("issueForm").reset();$("entryLimit").value=5;await refresh();
 }catch(err){$("issueMessage").textContent=err.message||"Could not create access."}
});