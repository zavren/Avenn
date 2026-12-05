import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";
export function initializeWorld(canvas,onPause){
 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false});renderer.setPixelRatio(Math.min(devicePixelRatio,1.7));renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;
 const scene=new THREE.Scene();scene.background=new THREE.Color("#0b1420");scene.fog=new THREE.FogExp2("#0b1420",.025);
 const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,120);camera.position.set(0,2.2,10);
 scene.add(new THREE.HemisphereLight(0x9eafc0,0x101522,1.7));
 const key=new THREE.DirectionalLight(0xc7c9bd,2.1);key.position.set(-4,7,5);scene.add(key);
 const glow=new THREE.PointLight(0x8099aa,18,28);glow.position.set(1,4,-4);scene.add(glow);
 const waterGeo=new THREE.PlaneGeometry(90,90,120,120);waterGeo.rotateX(-Math.PI/2);
 const waterMat=new THREE.MeshStandardMaterial({color:0x182b3a,roughness:.3,metalness:.38,wireframe:false});
 const water=new THREE.Mesh(waterGeo,waterMat);water.position.y=-1.5;scene.add(water);
 const pos=waterGeo.attributes.position;const base=Float32Array.from(pos.array);
 const horizon=new THREE.Mesh(new THREE.PlaneGeometry(90,12),new THREE.MeshBasicMaterial({color:0x23394a,transparent:true,opacity:.22}));horizon.position.set(0,-1.1,-22);scene.add(horizon);
 const orb=new THREE.Mesh(new THREE.SphereGeometry(1.25,48,48),new THREE.MeshBasicMaterial({color:0xc6c6b4}));orb.position.set(1.7,2.8,-13);scene.add(orb);
 const ring=new THREE.Mesh(new THREE.TorusGeometry(3.1,.008,8,180),new THREE.MeshBasicMaterial({color:0xc4c1a8,transparent:true,opacity:.4}));ring.position.copy(orb.position);ring.rotation.x=Math.PI/2.7;scene.add(ring);
 const stars=new THREE.BufferGeometry(),starCount=550,arr=new Float32Array(starCount*3);for(let i=0;i<starCount;i++){arr[i*3]=(Math.random()-.5)*70;arr[i*3+1]=Math.random()*24-1;arr[i*3+2]=-Math.random()*55-5;}stars.setAttribute("position",new THREE.BufferAttribute(arr,3));const points=new THREE.Points(stars,new THREE.PointsMaterial({color:0xc7d1d7,size:.035,transparent:true,opacity:.6}));scene.add(points);
 let current=0,audioOn=false,ctx=null,osc=null,gain=null,frame=0;
 function scenePalette(index){
  const colors=[["#0b1420","#182b3a","#c6c6b4"],["#101522","#263445","#b7b7ad"],["#0a111c","#17202d","#8796a4"],["#111b27","#304555","#d0c9b0"],["#17232c","#41545a","#d7d1bc"],["#0b1420","#243746","#e0d5b7"]][index]||["#0b1420","#182b3a","#c6c6b4"];
  scene.background.set(colors[0]);scene.fog.color.set(colors[0]);waterMat.color.set(colors[1]);orb.material.color.set(colors[2]);glow.color.set(colors[2]);
  orb.visible=index!==2;ring.visible=index===0||index===3||index===5;
  if(index===1){camera.position.set(-2,2.5,10);orb.position.set(2,3,-16)}
  else if(index===2){camera.position.set(0,2.5,11);orb.position.set(0,3,-16);ring.visible=false}
  else if(index===3){camera.position.set(1,2.2,10);orb.position.set(0,3,-17)}
  else if(index>=4){camera.position.set(0,1.9,11);orb.position.set(-1,4,-18)}
  else{camera.position.set(0,2.2,10);orb.position.set(1.7,2.8,-13)}
 }
 function setScene(i){current=i;scenePalette(i)}
 function setAudioEnabled(on){
  audioOn=on;
  if(on&&!ctx){const AC=window.AudioContext||window.webkitAudioContext;if(AC){ctx=new AC();gain=ctx.createGain();gain.gain.value=.018;gain.connect(ctx.destination);osc=ctx.createOscillator();osc.type="sine";osc.frequency.value=110;osc.connect(gain);osc.start();}}
  if(ctx){if(on)ctx.resume();gain.gain.setTargetAtTime(on?.018:0,ctx.currentTime,.8);}
 }
 function animate(){
  frame+=.008;const p=waterGeo.attributes.position;
  for(let i=0;i<p.count;i++){const x=base[i*3],z=base[i*3+2];p.array[i*3+1]=base[i*3+1]+Math.sin(x*.18+frame)*.09+Math.cos(z*.22+frame*.8)*.07;}
  p.needsUpdate=true;waterGeo.computeVertexNormals();orb.position.y=2.8+Math.sin(frame*.4)*.12;ring.rotation.z+=.0008;points.rotation.y+=.00004;
  camera.position.x+=(Math.sin(frame*.18)*.35-camera.position.x)*.002;camera.lookAt(0,.4,-5);renderer.render(scene,camera);requestAnimationFrame(animate);
 }
 addEventListener("resize",()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 canvas.addEventListener("pointerdown",()=>{if(Math.random()<.04)onPause()});setScene(0);animate();
 return{setScene,setAudioEnabled};
}