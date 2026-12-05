const {onCall,HttpsError}=require("firebase-functions/v2/https");
const {initializeApp}=require("firebase-admin/app");
const {getFirestore,FieldValue,Timestamp}=require("firebase-admin/firestore");
const crypto=require("crypto");
initializeApp();const db=getFirestore();
const ADMIN_EMAIL="loomcast.service@gmail.com";
const hash=s=>crypto.createHash("sha256").update(s).digest("hex");
const randomCode=()=>{const raw=crypto.randomBytes(8).toString("hex").toUpperCase();return raw.match(/.{1,4}/g).join("-")};
function requireAdmin(req){if(!req.auth||String(req.auth.token.email||"").toLowerCase()!==ADMIN_EMAIL||req.auth.token.email_verified!==true)throw new HttpsError("permission-denied","Administrator access required.");}
function requireUser(req){if(!req.auth)throw new HttpsError("unauthenticated","Sign in is required.");}
exports.adminCreateAccess=onCall(async req=>{
 requireAdmin(req);const {email,orderRef="",entryLimit=5,expiresAt=null,note=""}=req.data||{};
 if(!email||!/^.+@.+\..+$/.test(email))throw new HttpsError("invalid-argument","A valid buyer email is required.");
 if(!Number.isInteger(entryLimit)||entryLimit<1||entryLimit>20)throw new HttpsError("invalid-argument","Entry allowance must be between 1 and 20.");
 const code=randomCode(),id=hash(code),expires=expiresAt?Timestamp.fromDate(new Date(expiresAt)):null;
 await db.collection("accessPasses").doc(id).set({email:email.toLowerCase(),orderRef:String(orderRef).slice(0,120),entryLimit,entriesUsed:0,revoked:false,expiresAt:expires,note:String(note).slice(0,500),createdAt:FieldValue.serverTimestamp(),createdBy:req.auth.uid});
 return{code};
});
exports.adminListAccess=onCall(async req=>{
 requireAdmin(req);const snap=await db.collection("accessPasses").orderBy("createdAt","desc").limit(250).get();
 return{records:snap.docs.map(d=>{const x=d.data();return{id:d.id,email:x.email,orderRef:x.orderRef,entryLimit:x.entryLimit,entriesUsed:x.entriesUsed,revoked:x.revoked,expired:x.expiresAt&&x.expiresAt.toMillis()<Date.now(),createdAt:x.createdAt?.toDate().toISOString()||null}})};
});
exports.adminRevokeAccess=onCall(async req=>{
 requireAdmin(req);if(!req.data?.id)throw new HttpsError("invalid-argument","Pass id required.");
 await db.collection("accessPasses").doc(req.data.id).update({revoked:true,revokedAt:FieldValue.serverTimestamp(),revokedBy:req.auth.uid});return{ok:true};
});
exports.redeemAccess=onCall(async req=>{
 requireUser(req);const code=String(req.data?.code||"").trim().toUpperCase();if(!/^[A-F0-9]{4}(-[A-F0-9]{4}){1,3}$/.test(code))throw new HttpsError("invalid-argument","Enter a valid access code.");
 const ref=db.collection("accessPasses").doc(hash(code));let sessionToken;
 await db.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists)throw new HttpsError("not-found","Access code not found.");
  const p=snap.data();if(p.revoked)throw new HttpsError("permission-denied","This access pass has been revoked.");
  if(p.expiresAt&&p.expiresAt.toMillis()<Date.now())throw new HttpsError("deadline-exceeded","This access pass has expired.");
  if((p.entriesUsed||0)>=(p.entryLimit||1))throw new HttpsError("resource-exhausted","This access pass has no entries remaining.");
  tx.update(ref,{entriesUsed:FieldValue.increment(1),lastUsedAt:FieldValue.serverTimestamp(),lastUsedBy:req.auth.uid});
  sessionToken=crypto.randomBytes(24).toString("hex");
  tx.set(db.collection("experienceSessions").doc(hash(sessionToken)),{passId:ref.id,uid:req.auth.uid,position:0,createdAt:FieldValue.serverTimestamp(),lastSeenAt:FieldValue.serverTimestamp()});
 });
 return{sessionToken,position:0};
});
exports.saveProgress=onCall(async req=>{
 requireUser(req);const token=String(req.data?.token||""),position=Number(req.data?.position);
 if(!/^[a-f0-9]{48}$/.test(token)||!Number.isInteger(position)||position<0||position>5)throw new HttpsError("invalid-argument","Invalid progress data.");
 const ref=db.collection("experienceSessions").doc(hash(token));
 await db.runTransaction(async tx=>{const s=await tx.get(ref);if(!s.exists||s.data().uid!==req.auth.uid)throw new HttpsError("permission-denied","Session not found.");tx.update(ref,{position,lastSeenAt:FieldValue.serverTimestamp()})});
 return{ok:true};
});
exports.resumeSession=onCall(async req=>{
 requireUser(req);const token=String(req.data?.token||"");
 if(!/^[a-f0-9]{48}$/.test(token))throw new HttpsError("invalid-argument","Invalid session.");
 const ref=db.collection("experienceSessions").doc(hash(token));let position=0;
 await db.runTransaction(async tx=>{
  const snap=await tx.get(ref);if(!snap.exists||snap.data().uid!==req.auth.uid)throw new HttpsError("permission-denied","Session is no longer available.");
  const session=snap.data(),pass=await tx.get(db.collection("accessPasses").doc(session.passId));
  if(!pass.exists||pass.data().revoked)throw new HttpsError("permission-denied","This access has been revoked.");
  if(pass.data().expiresAt&&pass.data().expiresAt.toMillis()<Date.now())throw new HttpsError("deadline-exceeded","This access has expired.");
  position=Number(session.position||0);tx.update(ref,{lastSeenAt:FieldValue.serverTimestamp()});
 });
 return{position};
});
