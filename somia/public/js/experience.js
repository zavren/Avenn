import { auth, functions } from "./firebase.js";
import { httpsCallable } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-functions.js";
import { onAuthStateChanged, signInAnonymously } from "https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js";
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
let active=0, token=null, world=null, audioEnabled=false, sessionUid=null;
const audio = new SomniaAudio();
const resumeSession = httpsCallable(functions,"resumeSession");
const redeem = httpsCallable(functions,"redeemAccess");
const saveProgress = httpsCallable(functions,"saveProgress");
const saveLocal = () => { try { localStorage.setItem("somnia_ephemera_position",String(active)); } catch {} };
async function renderScene(){
 const s=scenes[active]; $("movementCount").textContent=s.count; $("sceneName").textContent=s.name;
 $("sceneCopy").innerHTML=`<p class="eyebrow">${s.eyebrow}</p><h1>${s.title}</h1><p>${s.body}</p>${active===0?'<button class="button primary" id="beginJourney">Begin the journey <span>↗</span></button>':active===5?'<button class="button primary" id="finishJourney">Return to life</button>':'<button class="button primary" id="sceneAdvance">Continue <span>↗</span></button>'}`;
 $("sceneHint").textContent=s.hint;$("previousScene").disabled=active===0;$("nextScene").textContent=active===5?"RETURN TO LIFE →":"CONTINUE →";$("nextScene").disabled=active===5;$("progressBar").style.width=`${(active/5)*100}%`;
 $("beginJourney")?.addEventListener("click",()=>go(1));$("sceneAdvance")?.addEventListener("click",()=>go(active+1));$("finishJourney")?.addEventListener("click",()=>{$("pausePanel").classList.remove("hidden");$("pausePanel").querySelector("h2").textContent="Return to life.";});
 world?.setScene(active);await audio.setScene(active);
}
async function go(n){active=Math.max(0,Math.min(5,n));renderScene();saveLocal();if(token){try{await saveProgress({token,position:active})}catch(e){console.warn("Progress sync unavailable",e)}}}
$("accessForm").addEventListener("submit",async e=>{
 e.preventDefault();const code=$("accessCode").value.trim();$("accessMessage").textContent="Checking your access…";
 try{
  if(!auth.currentUser) await signInAnonymously(auth);
  const result=await redeem({code});token=result.data.sessionToken;sessionUid=auth.currentUser.uid;sessionStorage.setItem("somnia_ephemera_session",token);
  active=Number(result.data.position||localStorage.getItem("somnia_ephemera_position")||0);active=Math.min(5,Math.max(0,active));
  $("entry").classList.add("hidden");$("world").classList.remove("hidden");world=initializeWorld($("worldCanvas"),()=>{$("pausePanel").classList.remove("hidden")});renderScene();
 }catch(err){$("accessMessage").textContent=err.message?.includes("not-found")?"That code could not be found. Check it and try again.":err.message?.includes("permission")?"Access could not be verified. Please contact Somnia support.":(err.message||"We could not validate this code. Please try again.");}
});
$("previousScene").addEventListener("click",()=>go(active-1));$("nextScene").addEventListener("click",()=>go(active+1));
$("pauseBtn").addEventListener("click",()=>$("pausePanel").classList.remove("hidden"));$("resumeBtn").addEventListener("click",()=>$("pausePanel").classList.add("hidden"));$("exitBtn").addEventListener("click",()=>{saveLocal();$("pausePanel").classList.add("hidden");$("world").classList.add("hidden");$("entry").classList.remove("hidden");});
$("soundToggle").addEventListener("click",async()=>{audioEnabled=!audioEnabled;if(audioEnabled){const ok=await audio.enable();if(!ok)audioEnabled=false;}else audio.disable();$("soundToggle").textContent=audioEnabled?"SOUND ON":"SOUND OFF";});
onAuthStateChanged(auth,async user=>{
 if(!user) return;
 const saved=sessionStorage.getItem("somnia_ephemera_session");
 if(!saved || token) return;
 try {
  const r=await resumeSession({token:saved});
  token=saved;active=Math.min(5,Math.max(0,Number(r.data.position||0)));
  $("entry").classList.add("hidden");$("world").classList.remove("hidden");
  world=initializeWorld($("worldCanvas"),()=>{$("pausePanel").classList.remove("hidden")});
  renderScene();
 } catch { sessionStorage.removeItem("somnia_ephemera_session"); }
});