import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
import { Water } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/objects/Water.js';
import { Sky } from 'https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/objects/Sky.js';

/* EPHEMERA / MOVEMENT I — THE ORIGIN OF THE CURRENT
   A fully spatial, image-free environment. Narrative progression is carried by
   camera choreography, light, weather, water and the gradual revelation of form. */
export function initializeOrigin(canvas, onPause = () => {}) {
  const isMobile = matchMedia('(pointer: coarse)').matches || innerWidth < 760;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, isMobile ? 1.35 : 1.8));
  renderer.setSize(innerWidth, innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.82;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x9aabb7);
  scene.fog = new THREE.FogExp2(0x9aabb7, 0.0024);
  const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1400);
  camera.position.set(0, 3.1, 25);
  const yaw = { value: 0 }, pitch = { value: -0.055 };
  let locked = false, paused = false, elapsed = 0, frameId = 0;
  const keys = new Set();
  const clock = new THREE.Clock();
  let touchPad = null;
  if (isMobile) {
    touchPad = document.createElement('div');
    touchPad.setAttribute('aria-label','Movement controls');
    touchPad.style.cssText='position:absolute;left:18px;bottom:88px;z-index:6;display:grid;grid-template-columns:42px 42px 42px;grid-template-rows:42px 42px;gap:5px;touch-action:none;';
    const controls=[['','', ''],['touch-forward','↑','2 / 1'],['touch-left','←','1 / 2'],['touch-back','↓','2 / 2'],['touch-right','→','3 / 2']];
    controls.slice(1).forEach(([code,label,grid])=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.style.cssText='border:1px solid rgba(245,240,230,.42);background:rgba(8,14,22,.34);backdrop-filter:blur(8px);color:#f2eee6;font:16px Arial;border-radius:3px;';b.style.gridColumn=grid.split(' / ')[0];b.style.gridRow=grid.split(' / ')[1];const down=e=>{e.preventDefault();keys.add(code);};const up=e=>{e.preventDefault();keys.delete(code);};b.addEventListener('pointerdown',down);['pointerup','pointercancel','pointerleave'].forEach(ev=>b.addEventListener(ev,up));touchPad.appendChild(b);});
    canvas.parentElement.appendChild(touchPad);
  }

  const hemi = new THREE.HemisphereLight(0xdce9f1, 0x514b43, 0.85); scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffd8a5, 3.0);
  sun.position.set(-95, 110, 75); sun.castShadow = true;
  sun.shadow.mapSize.set(isMobile ? 1024 : 2048, isMobile ? 1024 : 2048);
  sun.shadow.camera.left = -95; sun.shadow.camera.right = 95; sun.shadow.camera.top = 95; sun.shadow.camera.bottom = -95;
  sun.shadow.bias = -0.00018; sun.shadow.normalBias = 0.025; scene.add(sun); scene.add(sun.target);

  const sky = new Sky(); sky.scale.setScalar(10000); scene.add(sky);
  sky.material.uniforms.turbidity.value = 8.5;
  sky.material.uniforms.rayleigh.value = 2.2;
  sky.material.uniforms.mieCoefficient.value = 0.006;
  sky.material.uniforms.mieDirectionalG.value = 0.82;
  const sunVector = new THREE.Vector3();
  function setSun(elevation = 7, azimuth = 205) {
    const phi = THREE.MathUtils.degToRad(90 - elevation);
    const theta = THREE.MathUtils.degToRad(azimuth);
    sunVector.setFromSphericalCoords(1, phi, theta);
    sky.material.uniforms.sunPosition.value.copy(sunVector);
    sun.position.copy(sunVector).multiplyScalar(260);
  }
  setSun(5, 205);

  const world = new THREE.Group(); scene.add(world);
  const mat = (color, roughness = .9, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const rockMats = [mat(0x625e58), mat(0x77716a), mat(0x4b4c49), mat(0x888077)];
  const earthMat = new THREE.MeshStandardMaterial({ color: 0x746c5e, roughness: 1 });
  const mossMat = new THREE.MeshStandardMaterial({ color: 0x465344, roughness: 1 });
  const barkMat = new THREE.MeshStandardMaterial({ color: 0x49382b, roughness: .96 });
  const leafMats = [mat(0x405443, .94), mat(0x53664d, .96), mat(0x687557, .95), mat(0x35483c, 1)];

  // Deterministic terrain noise. No photographic backdrop or flat island primitive.
  const fract = n => n - Math.floor(n);
  const hash = (x, z) => fract(Math.sin(x * 127.1 + z * 311.7) * 43758.5453123);
  const noise = (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
    const u = fx * fx * (3 - 2 * fx), v = fz * fz * (3 - 2 * fz);
    return THREE.MathUtils.lerp(THREE.MathUtils.lerp(hash(ix, iz), hash(ix + 1, iz), u), THREE.MathUtils.lerp(hash(ix, iz + 1), hash(ix + 1, iz + 1), u), v);
  };
  const fbm = (x, z) => { let a = .5, f = .045, s = 0, n = 0; for (let i=0;i<5;i++){s += (noise(x*f,z*f)*2-1)*a; n+=a; a*=.52; f*=2.03;} return s/n; };
  function islandHeight(x,z) {
    const d = Math.sqrt((x/42)**2 + ((z+12)/34)**2);
    const edge = THREE.MathUtils.smoothstep(d, 1.12, .64);
    const hills = fbm(x+31,z-17)*3.5 + fbm(x-80,z+54)*1.1;
    const ridge = Math.max(0, 1-d) * (2.6 + hills*.42);
    return -1.2 + edge * (1.1 + ridge + hills);
  }
  const terrainGeo = new THREE.PlaneGeometry(112, 94, 220, 190); terrainGeo.rotateX(-Math.PI/2);
  const pos = terrainGeo.attributes.position;
  const colors = [];
  const cLow = new THREE.Color(0x514b40), cMid = new THREE.Color(0x777260), cHigh = new THREE.Color(0x8d897b);
  for(let i=0;i<pos.count;i++){
    const x=pos.getX(i), z=pos.getZ(i), h=islandHeight(x,z); pos.setY(i,h);
    const slope = Math.abs(fbm(x+2,z+2)-fbm(x-2,z-2));
    const c = cLow.clone().lerp(cMid,THREE.MathUtils.smoothstep(h,-.2,2.3)).lerp(cHigh,THREE.MathUtils.smoothstep(h,3.2,6.8)*.5);
    if(slope>.12)c.lerp(new THREE.Color(0x68635c),.28);
    colors.push(c.r,c.g,c.b);
  }
  terrainGeo.setAttribute('color',new THREE.Float32BufferAttribute(colors,3)); terrainGeo.computeVertexNormals();
  const terrainMat = new THREE.MeshStandardMaterial({ vertexColors:true, roughness:1, metalness:0 });
  const terrain = new THREE.Mesh(terrainGeo,terrainMat); terrain.receiveShadow=true; terrain.castShadow=true; world.add(terrain);

  // Underwater shelf gives the shoreline a real sloping transition.
  const shelfGeo = new THREE.SphereGeometry(1,64,40); shelfGeo.scale(51,7,43); shelfGeo.position.set(0,-5.7,-12);
  const shelf = new THREE.Mesh(shelfGeo,mat(0x514d48,1)); shelf.receiveShadow=true; world.add(shelf);

  // Scattered shoreline boulders follow the terrain rather than floating as props.
  const rockGeo = new THREE.IcosahedronGeometry(1,2);
  const rand = (a,b)=>hash(a*17.13,b*29.71);
  for(let i=0;i<145;i++){
    const angle=rand(i,4)*Math.PI*2, radius=23+rand(i,9)*21;
    const x=Math.cos(angle)*radius, z=-12+Math.sin(angle)*radius*.76;
    const y=islandHeight(x,z)-.12;
    const rock=new THREE.Mesh(rockGeo,rockMats[i%rockMats.length]);
    const s=.35+rand(i,7)*1.55;
    rock.position.set(x,y+s*.24,z); rock.scale.set(s*(.8+rand(i,2)),s*(.55+rand(i,3)*.65),s*(.7+rand(i,5)));
    rock.rotation.set(rand(i,6)*.6,rand(i,8)*Math.PI,rand(i,10)*.4); rock.castShadow=true; rock.receiveShadow=true; world.add(rock);
  }

  // A large old tree: tapered, curved trunk, exposed roots, individually branched limbs and leaf clusters.
  const tree = new THREE.Group(); tree.position.set(-3,islandHeight(-3,-12),-13); world.add(tree);
  function taperedBranch(parent,a,b,r1,r2,material,radial=9){
    const start=new THREE.Vector3(...a), end=new THREE.Vector3(...b), dir=end.clone().sub(start);
    const mesh=new THREE.Mesh(new THREE.CylinderGeometry(r2,r1,dir.length(),radial,5),material);
    mesh.position.copy(start).add(end).multiplyScalar(.5); mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),dir.normalize()); mesh.castShadow=true; mesh.receiveShadow=true; parent.add(mesh); return mesh;
  }
  const trunkPts=[ [0,0,0],[.16,1.7,.04],[-.06,3.5,.1],[.34,5.2,.16],[.82,6.8,.12],[1.18,8.2,.03] ];
  for(let i=0;i<trunkPts.length-1;i++) taperedBranch(tree,trunkPts[i],trunkPts[i+1],.72-i*.105,.62-i*.105,barkMat,14);
  const rootTips=[];
  for(let i=0;i<9;i++){
    const a=i/9*Math.PI*2, len=2.6+(i%3)*.65;
    const end=[Math.cos(a)*len,-.15,Math.sin(a)*len];
    taperedBranch(tree,[0,.38,0],end,.34,.045,barkMat,9); rootTips.push(end);
  }
  const branchTips=[];
  for(let i=0;i<13;i++){
    const a=i*2.399, y=4.1+(i%5)*.68, len=2.5+(i%4)*.65;
    const start=[.15+(y-3.5)*.15,y,.1], end=[start[0]+Math.cos(a)*len,y+1.2+(i%3)*.55,start[2]+Math.sin(a)*len];
    taperedBranch(tree,start,end,.2,.045,barkMat,8); branchTips.push(end);
    const twig=[end[0]+Math.cos(a+.8)*1.2,end[1]+.85,end[2]+Math.sin(a+.8)*1.2];
    taperedBranch(tree,end,twig,.075,.018,barkMat,6); branchTips.push(twig);
  }
  const leafGeo=new THREE.IcosahedronGeometry(1,2);
  const leafInstances=[];
  for(let i=0;i<46;i++){
    const a=i*2.399, y=5.9+(i%7)*.52, r=1.1+(i%5)*.48;
    const x=Math.cos(a)*r+.2, z=Math.sin(a)*r;
    const mesh=new THREE.Mesh(leafGeo,leafMats[i%leafMats.length]);
    mesh.position.set(x,y,z); mesh.scale.set(1.35+(i%3)*.22,.82+(i%4)*.16,1.05+(i%2)*.2);
    mesh.rotation.set(rand(i,3),rand(i,4)*Math.PI,rand(i,5)); mesh.castShadow=true; mesh.receiveShadow=true; tree.add(mesh); leafInstances.push(mesh);
  }

  // Grasses and low plants instanced for density without excessive draw calls.
  const grassGeo=new THREE.ConeGeometry(.12,1.15,5); grassGeo.translate(0,.55,0);
  const grassMat= new THREE.MeshStandardMaterial({color:0x687457,roughness:1,side:THREE.DoubleSide});
  const grass=new THREE.InstancedMesh(grassGeo,grassMat,1900); grass.receiveShadow=true;
  const dummy=new THREE.Object3D(); let planted=0;
  for(let i=0;i<1900;i++){
    const x=(rand(i,33)-.5)*82, z=(rand(i,34)-.5)*70-12;
    if(Math.sqrt((x/42)**2+((z+12)/34)**2)>.79)continue;
    const y=islandHeight(x,z); if(y<-.05)continue;
    dummy.position.set(x,y-.04,z); dummy.rotation.y=rand(i,35)*Math.PI*2; const s=.35+rand(i,36)*.8; dummy.scale.set(s,s*(.65+rand(i,37)),s); dummy.updateMatrix(); grass.setMatrixAt(planted++,dummy.matrix);
  }
  grass.count=planted; world.add(grass);

  // Distant mountain ranges use displaced high-resolution geometry, not cones.
  function mountainRange(cx,cz,width,height,depth,seed,material){
    const geo=new THREE.PlaneGeometry(width,depth,100,38); geo.rotateX(-Math.PI/2); const p=geo.attributes.position;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),z=p.getZ(i); const nx=(x+width/2)/width;
      const envelope=Math.pow(Math.max(0,Math.sin(nx*Math.PI)),.72);
      const ridge=Math.abs(fbm(x+seed,z+seed*2))*height*.9 + Math.max(0,fbm(x*1.4+seed,z*.8))*height*.5;
      p.setY(i,Math.max(0,envelope*ridge + Math.max(0,Math.sin(nx*17+seed))*height*.12*envelope));
    }
    geo.computeVertexNormals(); const mesh=new THREE.Mesh(geo,material); mesh.position.set(cx,-2,cz); mesh.receiveShadow=true; world.add(mesh); return mesh;
  }
  const farMat=new THREE.MeshStandardMaterial({color:0x667b88,roughness:1,flatShading:false});
  const midMat=new THREE.MeshStandardMaterial({color:0x7e8586,roughness:1});
  mountainRange(-75,-118,170,34,38,14,farMat); mountainRange(68,-142,190,43,45,51,farMat);
  mountainRange(-8,-102,145,22,24,83,midMat);

  // Volumetric impression from layered, soft cloud banks, all real 3D geometry.
  const cloudMat=new THREE.MeshBasicMaterial({color:0xe4d9cd,transparent:true,opacity:.12,depthWrite:false});
  const clouds=[];
  for(let i=0;i<26;i++){
    const cloud=new THREE.Group(); const count=5+(i%4);
    for(let j=0;j<count;j++){
      const puff=new THREE.Mesh(new THREE.SphereGeometry(1,16,12),cloudMat);
      puff.position.set((j-count/2)*3,rand(i,j)*1.5,rand(j,i)*2);
      puff.scale.set(3+rand(j,i+3)*4,1.1+rand(i+2,j)*1.2,2+rand(i,j+5)*2); cloud.add(puff);
    }
    cloud.position.set((rand(i,71)-.5)*240,18+rand(i,72)*18,-55-rand(i,73)*135); scene.add(cloud); clouds.push(cloud);
  }

  // Official Three.js reflective water. The normal texture is a tiny repeatable wave field.
  const waterGeo=new THREE.PlaneGeometry(1200,1200);
  const waterNormals=new THREE.TextureLoader().load('https://threejs.org/examples/textures/waternormals.jpg',t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;});
  const water=new Water(waterGeo,{textureWidth:isMobile?512:1024,textureHeight:isMobile?512:1024,waterNormals,sunDirection:new THREE.Vector3(),sunColor:0xffd8a8,waterColor:0x27495b,distortionScale:3.1,size:1.15,alpha:1,fog:true});
  water.rotation.x=-Math.PI/2; water.position.y=-.72; scene.add(water);

  // Subtle repeating glyph-like stone ring, a detail rather than an objective.
  const discovery=new THREE.Group(); discovery.position.set(13,islandHeight(13,-28)+.08,-28); world.add(discovery);
  const ringMat=new THREE.MeshStandardMaterial({color:0x9a8a70,roughness:.84,metalness:.08});
  const ring=new THREE.Mesh(new THREE.TorusGeometry(1.55,.12,12,96),ringMat); ring.rotation.x=-Math.PI/2; discovery.add(ring);
  const innerArc=new THREE.Mesh(new THREE.TorusGeometry(.88,.045,8,80,Math.PI*1.55),mat(0xc0a77d,.7,.15)); innerArc.rotation.x=-Math.PI/2; innerArc.position.y=.035; discovery.add(innerArc);
  for(let i=0;i<7;i++){const s=new THREE.Mesh(new THREE.DodecahedronGeometry(.38+(i%2)*.14,1),rockMats[i%4]);const a=i/7*Math.PI*2;s.position.set(Math.cos(a)*2.1,.03,Math.sin(a)*2.1);s.scale.y=.65;s.castShadow=true;discovery.add(s);}

  // Threshold is initially lost in haze. It resolves into a physical stone passage late in the movement.
  const threshold=new THREE.Group(); threshold.position.set(0,-.7,-94); world.add(threshold);
  const thresholdMat=new THREE.MeshStandardMaterial({color:0x77746e,roughness:.95});
  function arch(x,z){
    const left=new THREE.Mesh(new THREE.BoxGeometry(1.15,11,1.4),thresholdMat);left.position.set(x-3,5.5,z);left.castShadow=true;threshold.add(left);
    const right=left.clone();right.position.x=x+3;threshold.add(right);
    const top=new THREE.Mesh(new THREE.BoxGeometry(7.1,1.2,1.5),thresholdMat);top.position.set(x,11,z);top.castShadow=true;threshold.add(top);
  }
  arch(0,0); threshold.scale.set(.78,.78,.78);

  // Camera and environmental story direction.
  const spawn=new THREE.Vector3(0,2.25,18);
  camera.position.copy(spawn); camera.rotation.order='YXZ';
  let moveSpeed=7.2, walkBob=0, touchLook=false, lastX=0,lastY=0;
  const pointerTarget=new THREE.Vector2();
  canvas.addEventListener('click',()=>{ if(!isMobile && !locked && !paused) canvas.requestPointerLock?.(); });
  document.addEventListener('pointerlockchange',()=>{locked=document.pointerLockElement===canvas;});
  document.addEventListener('mousemove',e=>{if(locked&&!paused){yaw.value-=e.movementX*.0021;pitch.value-=e.movementY*.0018;pitch.value=THREE.MathUtils.clamp(pitch.value,-1.15,.72);}});
  document.addEventListener('keydown',e=>{keys.add(e.code);if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','Space'].includes(e.code))e.preventDefault();if(e.code==='Escape'&&locked){document.exitPointerLock();onPause();}});
  document.addEventListener('keyup',e=>keys.delete(e.code));
  canvas.addEventListener('touchstart',e=>{if(e.touches.length){touchLook=true;lastX=e.touches[0].clientX;lastY=e.touches[0].clientY;}},{passive:true});
  canvas.addEventListener('touchmove',e=>{if(!touchLook||!e.touches.length||paused)return;const t=e.touches[0],dx=t.clientX-lastX,dy=t.clientY-lastY;lastX=t.clientX;lastY=t.clientY;yaw.value-=dx*.004;pitch.value=THREE.MathUtils.clamp(pitch.value-dy*.003,-1.1,.7);},{passive:true});
  canvas.addEventListener('touchend',()=>touchLook=false,{passive:true});

  const story={stage:0,stageTime:0};
  function updateStory(t){
    // 0-28s: the horizon settles; 28-72s: light and reflections clarify;
    // 72-120s: details become legible; 120s+: the threshold resolves.
    const a=THREE.MathUtils.smoothstep(t,0,34), b=THREE.MathUtils.smoothstep(t,32,86), c=THREE.MathUtils.smoothstep(t,88,142);
    const elevation=THREE.MathUtils.lerp(4.5,12.5,b);
    setSun(elevation,205-12*b);
    sun.intensity=THREE.MathUtils.lerp(1.65,3.35,b);
    hemi.intensity=THREE.MathUtils.lerp(.62,1.02,b);
    scene.fog.density=THREE.MathUtils.lerp(.0038,.00165,b);
    scene.fog.color.setRGB(THREE.MathUtils.lerp(.47,.68,b),THREE.MathUtils.lerp(.53,.69,b),THREE.MathUtils.lerp(.59,.70,b));
    sky.material.uniforms.turbidity.value=THREE.MathUtils.lerp(11,6,b);
    water.material.uniforms.sunDirection.value.copy(sunVector).normalize();
    threshold.visible=c>.015; threshold.traverse(o=>{if(o.material){o.material.transparent=true;o.material.opacity=THREE.MathUtils.smoothstep(t,90,145);}});
    discovery.rotation.y=Math.sin(t*.12)*.045;
    story.stage=t<28?0:t<72?1:t<120?2:3;
  }

  const resize=()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setPixelRatio(Math.min(devicePixelRatio||1,isMobile?1.35:1.8));renderer.setSize(innerWidth,innerHeight);};
  window.addEventListener('resize',resize);
  function animate(){
    frameId=requestAnimationFrame(animate); const dt=Math.min(clock.getDelta(),.04); if(!paused)elapsed+=dt;
    const t=elapsed;
    updateStory(t);
    const forward=(keys.has('KeyW')||keys.has('ArrowUp')?1:0)-(keys.has('KeyS')||keys.has('ArrowDown')?1:0);
    const side=(keys.has('KeyD')||keys.has('ArrowRight')?1:0)-(keys.has('KeyA')||keys.has('ArrowLeft')?1:0);
    const mobileForward=(keys.has('touch-forward')?1:0)-(keys.has('touch-back')?1:0);
    const mobileSide=(keys.has('touch-right')?1:0)-(keys.has('touch-left')?1:0);
    const f=forward+mobileForward, s=side+mobileSide;
    if(f||s){const dir=new THREE.Vector3(s,0,-f).normalize().applyAxisAngle(new THREE.Vector3(0,1,0),yaw.value);camera.position.addScaledVector(dir,moveSpeed*dt);walkBob+=dt*8;}
    const radius=Math.sqrt((camera.position.x/44)**2+((camera.position.z+12)/36)**2);
    if(radius>1.02){camera.position.x=THREE.MathUtils.lerp(camera.position.x,THREE.MathUtils.clamp(camera.position.x,-43,43),.05);camera.position.z=THREE.MathUtils.lerp(camera.position.z,THREE.MathUtils.clamp(camera.position.z,-46,23),.05);}
    camera.position.y=THREE.MathUtils.lerp(camera.position.y,2.0+Math.max(0,islandHeight(camera.position.x,camera.position.z)),.12);
    camera.rotation.set(pitch.value+((f||s)?Math.sin(walkBob)*.008:0),yaw.value,0,'YXZ');
    water.material.uniforms.time.value+=dt*.42;
    tree.rotation.z=Math.sin(t*.72)*.012; tree.rotation.x=Math.sin(t*.51)*.008;
    leafInstances.forEach((leaf,i)=>{leaf.rotation.z+=Math.sin(t*.7+i*.8)*dt*.002;leaf.rotation.x=Math.cos(t*.6+i)*dt*.0015;});
    clouds.forEach((cloud,i)=>{cloud.position.x+=dt*(.12+(i%3)*.035);if(cloud.position.x>145)cloud.position.x=-145;});
    discovery.children[0].rotation.z=Math.sin(t*.18)*.018;
    renderer.render(scene,camera);
  }
  animate();
  return {
    setScene(index){ if(index===1){camera.position.set(0,2.2,18);yaw.value=0;pitch.value=-.055;elapsed=0;} },
    setPaused(value){paused=value;if(value&&document.pointerLockElement===canvas)document.exitPointerLock();},
    destroy(){cancelAnimationFrame(frameId);window.removeEventListener('resize',resize);renderer.dispose();renderer.forceContextLoss?.();waterNormals.dispose();touchPad?.remove();}
  };
}
