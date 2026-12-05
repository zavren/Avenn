import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

const COLORS = {
  midnight: 0x111a2b, deep: 0x172438, dusk: 0x342f4c, rose: 0xb78c83,
  gold: 0xd8b77e, pale: 0xe9d8b7, blue: 0x6d8ca4, stone: 0x55576a,
  ink: 0x0c1422, green: 0x52645b
};

export function initializeWorld(canvas, onPause = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x111a2b);
  scene.fog = new THREE.FogExp2(0x111a2b, 0.012);
  const camera = new THREE.PerspectiveCamera(48, window.innerWidth / window.innerHeight, 0.1, 260);
  camera.position.set(0, 4.5, 16);

  scene.add(new THREE.HemisphereLight(0xc8d4e0, 0x1a1b27, 1.25));
  const sun = new THREE.DirectionalLight(0xffdfb0, 2.5); sun.position.set(-18, 24, 12); scene.add(sun);
  const fill = new THREE.DirectionalLight(0x7895b6, 1.0); fill.position.set(16, 10, -20); scene.add(fill);
  const ambient = new THREE.AmbientLight(0x8b9aad, 0.28); scene.add(ambient);

  const worldRoot = new THREE.Group(); scene.add(worldRoot);
  const scenes = [];
  const mat = (color, roughness = .8, metalness = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness });
  const mats = {
    rock: mat(0x343b47), rockLight: mat(0x55535a), stone: mat(0x77716d), darkStone: mat(0x242c3b),
    gold: new THREE.MeshStandardMaterial({ color: 0xc9a96e, roughness: .38, metalness: .5 }),
    water: new THREE.MeshPhysicalMaterial({ color: 0x38566b, roughness: .2, metalness: .28, transparent: true, opacity: .88, clearcoat: .9 }),
    leaf: mat(0x34483f), trunk: mat(0x493b32),
    warm: new THREE.MeshBasicMaterial({ color: 0xf6d7a0 }),
    cool: new THREE.MeshBasicMaterial({ color: 0x92b6d4 })
  };

  function addMesh(parent, geometry, material, x, y, z, sx = 1, sy = 1, sz = 1) {
    const mesh = new THREE.Mesh(geometry, material); mesh.position.set(x, y, z); mesh.scale.set(sx, sy, sz); mesh.castShadow = true; mesh.receiveShadow = true; parent.add(mesh); return mesh;
  }
  function addMountain(parent, x, z, scale, color = 0x4b5263, peak = 7) {
    const geometry = new THREE.ConeGeometry(scale, peak, 7, 2);
    const mesh = addMesh(parent, geometry, mat(color, 1), x, peak * .43 - 1, z, 1.5, 1, 1.25);
    mesh.rotation.y = (x + z) * .03; return mesh;
  }
  function addTree(parent, x, z, scale = 1, stylized = false) {
    const tree = new THREE.Group(); tree.position.set(x, 0, z); tree.scale.setScalar(scale); parent.add(tree);
    addMesh(tree, new THREE.CylinderGeometry(.18, .34, 4.8, 9), mats.trunk, 0, 2.4, 0, 1, 1, 1);
    const branchMat = mats.trunk;
    for (let i = 0; i < 5; i++) {
      const branch = addMesh(tree, new THREE.CylinderGeometry(.055, .12, 2.3 - i * .16, 7), branchMat, (i % 2 ? 1 : -1) * (.5 + i * .12), 3.2 + i * .28, 0, 1, 1, 1);
      branch.rotation.z = (i % 2 ? -1 : 1) * .55;
    }
    const crownMat = mat(stylized ? 0x5a6459 : 0x526353, 1);
    const crown = addMesh(tree, new THREE.IcosahedronGeometry(2.25, 2), crownMat, 0, 5.25, 0, 1.35, .78, 1.1);
    crown.rotation.y = .3;
    return tree;
  }
  function addWater(parent, width = 150, depth = 150, color = 0x38566b) {
    const geo = new THREE.PlaneGeometry(width, depth, 100, 100); geo.rotateX(-Math.PI / 2);
    const material = new THREE.MeshPhysicalMaterial({ color, roughness: .18, metalness: .25, transparent: true, opacity: .88, clearcoat: 1, clearcoatRoughness: .16 });
    const mesh = new THREE.Mesh(geo, material); mesh.position.y = -.35; parent.add(mesh);
    const base = Float32Array.from(geo.attributes.position.array);
    return { mesh, geo, base, material };
  }
  function addDoorway(parent, x, z, height = 9, width = 5, color = 0x6d6670) {
    const group = new THREE.Group(); group.position.set(x, 0, z); parent.add(group);
    const m = mat(color, .62, .12);
    addMesh(group, new THREE.BoxGeometry(.65, height, .8), m, -width / 2, height / 2, 0);
    addMesh(group, new THREE.BoxGeometry(.65, height, .8), m, width / 2, height / 2, 0);
    addMesh(group, new THREE.BoxGeometry(width + .65, .7, .8), m, 0, height, 0);
    const inner = new THREE.Mesh(new THREE.PlaneGeometry(width - .5, height - .7), new THREE.MeshBasicMaterial({ color: 0xf5c995, transparent: true, opacity: .13, side: THREE.DoubleSide }));
    inner.position.set(0, height / 2, -.3); group.add(inner);
    return group;
  }
  function addSymbolRing(parent, x, y, z, radius = 1.2, color = 0xc9ad7e) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(radius, .035, 8, 100), new THREE.MeshStandardMaterial({ color, metalness: .55, roughness: .35, emissive: color, emissiveIntensity: .12 }));
    ring.position.set(x, y, z); parent.add(ring); return ring;
  }
  function addGround(parent, color = 0x252b35, size = 120) {
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat(color, 1)); ground.rotation.x = -Math.PI / 2; ground.position.y = -.5; parent.add(ground); return ground;
  }
  function addStars(parent, count = 600) {
    const arr = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) { arr[i * 3] = (Math.random() - .5) * 180; arr[i * 3 + 1] = 8 + Math.random() * 60; arr[i * 3 + 2] = -Math.random() * 160; }
    const geo = new THREE.BufferGeometry(); geo.setAttribute("position", new THREE.BufferAttribute(arr, 3));
    const points = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xe2d7c4, size: .12, transparent: true, opacity: .55 })); parent.add(points); return points;
  }

  // 00 — Before the Name: a quiet approach into the world.
  {
    const g = new THREE.Group(); worldRoot.add(g); const water = addWater(g, 190, 190, 0x4b6070);
    addMountain(g, -34, -54, 13, 0x687080, 12); addMountain(g, -12, -62, 18, 0x77798a, 15); addMountain(g, 24, -58, 16, 0x596579, 14); addMountain(g, 48, -42, 12, 0x596174, 11);
    const sunDisc = addMesh(g, new THREE.SphereGeometry(2.4, 32, 24), mats.warm, 13, 11, -62); const halo = addSymbolRing(g, 13, 11, -62, 4.3, 0xe5c58e); halo.rotation.x = .25;
    const points = addStars(g, 250);
    scenes.push({ group: g, water, points, camera: [0, 4.5, 19], look: [0, 2, -32], fog: 0x9b8e91, density: .008, background: 0x8f8794, light: 0xffd8a2, sun: sunDisc, halo });
  }

  // 01 — ORIGIN: photographic world plate, real 3D foreground and a staged visual narrative.
  {
    const g = new THREE.Group(); worldRoot.add(g);
    // The photographic environment is a distant world, not a flat page background.
    // Real foreground geometry, water, camera parallax and discoveries remain fully interactive.
    const loader = new THREE.TextureLoader();
    const worldTexture = loader.load('../reference/origin-cinematic-world.png');
    worldTexture.colorSpace = THREE.SRGBColorSpace;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(190, 95), new THREE.MeshBasicMaterial({ map: worldTexture, fog: false }));
    plate.position.set(0, 0, -105); g.add(plate);

    // Foreground water gives the visitor real depth and a moving surface beneath the distant vista.
    const waterGeo = new THREE.PlaneGeometry(220, 150, 180, 120); waterGeo.rotateX(-Math.PI/2);
    const waterMat = new THREE.MeshPhysicalMaterial({ color:0x9bb2b4, roughness:.16, metalness:.12, clearcoat:1, clearcoatRoughness:.08, transparent:true, opacity:.56, side:THREE.DoubleSide });
    const waterMesh = new THREE.Mesh(waterGeo, waterMat); waterMesh.position.set(0,-.38,-39); g.add(waterMesh);
    const waterBase = Float32Array.from(waterGeo.attributes.position.array);
    const water = { mesh:waterMesh, geo:waterGeo, base:waterBase, material:waterMat };

    // Irregular near shore, wet stone shelves and mossy ground create a tangible foreground.
    const shoreMat = new THREE.MeshStandardMaterial({color:0x55564d,roughness:.96});
    const mossMat = new THREE.MeshStandardMaterial({color:0x52604b,roughness:1});
    const wetRock = new THREE.MeshPhysicalMaterial({color:0x454a49,roughness:.22,metalness:.08,clearcoat:.85});
    const shore = new THREE.Mesh(new THREE.PlaneGeometry(58,34,90,55), new THREE.MeshStandardMaterial({color:0x5d5a4f,roughness:1}));
    shore.rotation.x=-Math.PI/2; shore.position.set(0,-.12,16); g.add(shore);
    const pos=shore.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getY(i);pos.setZ(i,Math.sin(x*.21+z*.13)*.24+Math.cos(z*.31)*.16);}
    shore.geometry.computeVertexNormals();
    for(let i=0;i<96;i++){
      const side=i%2?1:-1, z=24-(i%24)*2.25, x=side*(8.5+(i%5)*1.8);
      const rock=addMesh(g,new THREE.DodecahedronGeometry(.65+(i%5)*.22,2),i%3?wetRock:shoreMat,x,-.05+(i%4)*.04,z,1.1+(i%3)*.42,.55+(i%4)*.18,.9+(i%2)*.5);
      rock.rotation.set(i*.19,i*.61,i*.13);
    }
    // Sparse grasses and reeds move in the wind; they frame rather than clutter the view.
    const grassMat=new THREE.MeshStandardMaterial({color:0x66745a,roughness:1,side:THREE.DoubleSide});
    const grass=[];
    for(let i=0;i<180;i++){
      const a=i*2.399, r=7+(i%13)*.78, x=Math.cos(a)*r, z=9+Math.sin(a)*r*.62;
      if(Math.abs(x)>25) continue;
      const blade=addMesh(g,new THREE.ConeGeometry(.055+(i%3)*.018,.65+(i%5)*.15,5),grassMat,x,.28,z,.8,1,.8);
      blade.rotation.z=(Math.sin(i)*.24); blade.rotation.x=Math.cos(i)*.12; grass.push(blade);
    }
    // Close foreground branches and a few rooted stones create parallax against the distant tree.
    for(let i=0;i<24;i++){
      const x=(i%2?1:-1)*(18+(i%6)*2.1), z=5-(i%8)*3.2;
      const b=addMesh(g,new THREE.DodecahedronGeometry(.45+(i%3)*.2,2),i%2?mossMat:wetRock,x,.25,z,1.3,.65,1.1); b.rotation.y=i*.8;
    }

    // A quiet stone aperture and a low carved marker: visual discoveries, never collectibles.
    const aperture=new THREE.Group(); aperture.position.set(9,.1,-4); aperture.rotation.y=-.22; g.add(aperture);
    const apertureMat=new THREE.MeshStandardMaterial({color:0x77776d,roughness:.82});
    const ring=new THREE.Mesh(new THREE.TorusGeometry(1.28,.16,16,96),apertureMat); ring.position.y=1.35; aperture.add(ring);
    const legL=addMesh(aperture,new THREE.BoxGeometry(.32,2.7,.48),apertureMat,-1.28,1.28,0);
    const legR=addMesh(aperture,new THREE.BoxGeometry(.32,2.7,.48),apertureMat,1.28,1.28,0);
    const marker=new THREE.Group(); marker.position.set(-8,.08,-9); g.add(marker);
    const markerStone=addMesh(marker,new THREE.DodecahedronGeometry(.8,2),wetRock,0,.48,0,1.3,.48,1.05);
    const glyph=new THREE.Mesh(new THREE.TorusKnotGeometry(.38,.028,120,8,2,5),new THREE.MeshStandardMaterial({color:0xbda77e,metalness:.35,roughness:.48,emissive:0x5c4930,emissiveIntensity:.08})); glyph.position.y=1.05; marker.add(glyph);

    // Distant thresholds are almost invisible at first. They emerge only as the light changes.
    const thresholdGroup=new THREE.Group(); thresholdGroup.position.set(0,0,-70); g.add(thresholdGroup);
    const thresholdMat=new THREE.MeshStandardMaterial({color:0x777a78,roughness:.8,transparent:true,opacity:0,emissive:0x7b6a54,emissiveIntensity:.0});
    for(let i=0;i<3;i++){
      const x=(i-1)*5.5, arch=new THREE.Group(); arch.position.set(x,0,-i*1.5); thresholdGroup.add(arch);
      const left=addMesh(arch,new THREE.BoxGeometry(.48,7,.65),thresholdMat,-2.05,3.5,0);
      const right=addMesh(arch,new THREE.BoxGeometry(.48,7,.65),thresholdMat,2.05,3.5,0);
      const top=addMesh(arch,new THREE.BoxGeometry(4.6,.48,.65),thresholdMat,0,7,0);
    }
    // First light is staged over time: the world does not switch on, it becomes legible.
    const sunGlow=new THREE.PointLight(0xffd39a,0,115,1.5); sunGlow.position.set(1,20,-92); g.add(sunGlow);
    const dawnLight=new THREE.DirectionalLight(0xffd9ae,.0); dawnLight.position.set(-28,36,-45); g.add(dawnLight);
    const haze=new THREE.Mesh(new THREE.PlaneGeometry(180,34),new THREE.MeshBasicMaterial({color:0xffd8b0,transparent:true,opacity:0,depthWrite:false,side:THREE.DoubleSide})); haze.position.set(0,7,-72); g.add(haze);
    const moteCount=240, motePositions=new Float32Array(moteCount*3);
    for(let i=0;i<moteCount;i++){motePositions[i*3]=(Math.random()-.5)*54;motePositions[i*3+1]=.5+Math.random()*8;motePositions[i*3+2]=-5-Math.random()*52;}
    const moteGeo=new THREE.BufferGeometry();moteGeo.setAttribute('position',new THREE.BufferAttribute(motePositions,3));
    const motes=new THREE.Points(moteGeo,new THREE.PointsMaterial({color:0xffe5bd,size:.045,transparent:true,opacity:.0,depthWrite:false}));g.add(motes);
    scenes.push({group:g,water,plate,shore,grass,aperture,marker,glyph,thresholdGroup,thresholdMat,sunGlow,dawnLight,haze,motes,camera:[0,5.2,27],look:[0,7,-80],fog:0x9d9ba0,density:.0018,background:0x9a9ca2,light:0xffd9ae,walkable:true,storyStart:0});
  }

  // 02 — First Break: a sequence of thresholds and formed identity.
  {
    const g = new THREE.Group(); worldRoot.add(g); addGround(g, 0x141c2a, 160);
    for (let i = 0; i < 9; i++) { const z = -i * 10 - 8, s = 1 - i * .035; const d = addDoorway(g, 0, z, 13 * s, 8 * s, i % 2 ? 0x555361 : 0x716b6a); d.position.y = -.3; }
    for (let i = 0; i < 14; i++) { const x = (i % 2 ? 1 : -1) * (7 + (i % 4) * 2), z = -i * 7 - 5; addMesh(g, new THREE.BoxGeometry(2.2, 5 + (i % 3) * 2, 2), mat(0x30394a, .8), x, 2, z, 1, 1, 1); }
    const thread = new THREE.Mesh(new THREE.TorusKnotGeometry(1.1, .045, 180, 8, 2, 5), mats.gold); thread.position.set(0, 4, -35); thread.scale.set(1.2, 1.8, 1); g.add(thread);
    const pool = addMesh(g, new THREE.PlaneGeometry(18, 80), new THREE.MeshPhysicalMaterial({ color: 0x182b3d, metalness: .35, roughness: .16, transparent: true, opacity: .65 }), 0, .015, -38); pool.rotation.x = -Math.PI / 2;
    scenes.push({ group: g, camera: [0, 3.3, 15], look: [0, 3.1, -45], fog: 0x111827, density: .015, background: 0x0c1423, light: 0xe8c08d, object: thread });
  }

  // 03 — Drift: crossing ribbons embody crosscurrents, tension and disconnection.
  {
    const g = new THREE.Group(); worldRoot.add(g); addGround(g, 0x101727, 180);
    const ribbonMats = [new THREE.MeshStandardMaterial({ color: 0x7d6b9e, roughness: .32, metalness: .12, side: THREE.DoubleSide, transparent: true, opacity: .88 }), new THREE.MeshStandardMaterial({ color: 0x456f91, roughness: .28, metalness: .18, side: THREE.DoubleSide, transparent: true, opacity: .88 }), new THREE.MeshStandardMaterial({ color: 0xb18a9d, roughness: .38, side: THREE.DoubleSide, transparent: true, opacity: .65 })];
    const ribbons = [];
    for (let r = 0; r < 5; r++) {
      const pts = []; for (let i = 0; i <= 80; i++) { const t = i / 80; pts.push(new THREE.Vector3(-42 + t * 84, 2 + Math.sin(t * Math.PI * (1.5 + r * .16) + r) * (3 + r * .45) + r * .9, -70 + t * 66 + r * 4)); }
      const curve = new THREE.CatmullRomCurve3(pts); const mesh = new THREE.Mesh(new THREE.TubeGeometry(curve, 180, .28 + r * .035, 10, false), ribbonMats[r % ribbonMats.length]); g.add(mesh); ribbons.push(mesh);
    }
    for (let i = 0; i < 24; i++) { const x = Math.sin(i * 3.7) * (8 + (i % 6) * 5), z = -i * 4 - 6; const shard = addMesh(g, new THREE.OctahedronGeometry(1 + (i % 3) * .7), mat(i % 2 ? 0x3a4357 : 0x4a3e59, .5, .18), x, 2 + (i % 4), z, .7, 2.5, .7); shard.rotation.set(i * .2, i, i * .14); }
    const orb = addMesh(g, new THREE.SphereGeometry(.9, 24, 20), new THREE.MeshBasicMaterial({ color: 0xc3a0b0 }), -2, 9, -52); const ring = addSymbolRing(g, -2, 9, -52, 2.5, 0x9e8bb9);
    scenes.push({ group: g, camera: [0, 5, 17], look: [0, 4, -40], fog: 0x111326, density: .012, background: 0x0b1020, light: 0x9b8fc3, ribbons, object: orb, halo: ring });
  }

  // 04 — Return: a bridge links the fragmented perspectives without erasing them.
  {
    const g = new THREE.Group(); worldRoot.add(g); const water = addWater(g, 190, 170, 0x38596a);
    for (let i = 0; i < 12; i++) { const z = -i * 6 - 8; const x = Math.sin(i * .55) * 2; addMesh(g, new THREE.BoxGeometry(5.5, .55, 5.2), mat(0x756d68, .8), x, .2 + Math.sin(i * .55) * .08, z); }
    for (const side of [-1, 1]) { const rail = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(side * 2.7, 1.5, 0), new THREE.Vector3(side * 2.7, 2.4, -35), new THREE.Vector3(side * 2.7, 1.5, -72)]), 80, .12, 8, false), mats.gold); rail.position.z = -3; g.add(rail); }
    addMountain(g, -36, -62, 15, 0x687384, 13); addMountain(g, 34, -60, 16, 0x596c7c, 14);
    const arch = addDoorway(g, 0, -75, 12, 9, 0x77716a); arch.scale.set(1.25, 1.1, 1.1);
    const halo = addSymbolRing(g, 0, 8, -76, 3.5, 0xd5bd91); halo.rotation.x = .15;
    scenes.push({ group: g, water, camera: [0, 5, 17], look: [0, 3, -38], fog: 0x8797a2, density: .009, background: 0x758694, light: 0xf0d6aa, halo });
  }

  // 05 — True Self: grounded landscape, natural path and an ordinary living world.
  {
    const g = new THREE.Group(); worldRoot.add(g); addGround(g, 0x3b493f, 180);
    const pathMat = new THREE.MeshStandardMaterial({ color: 0x988c76, roughness: 1 });
    const pathPts = []; for (let i = 0; i <= 50; i++) { const t = i / 50; pathPts.push(new THREE.Vector3(Math.sin(t * 4) * 4, -.42, -t * 100)); }
    const path = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pathPts), 150, 2.2, 8, false), pathMat); g.add(path);
    addTree(g, -10, -24, 1.2); addTree(g, 13, -43, .8); addTree(g, -19, -64, .9); addTree(g, 18, -84, 1.05);
    for (let i = 0; i < 18; i++) { addMountain(g, (i % 2 ? 1 : -1) * (24 + (i % 4) * 7), -45 - i * 4, 9 + (i % 3) * 3, [0x56675e, 0x65736a, 0x7c8177][i % 3], 8 + (i % 3) * 2); }
    const distantSun = addMesh(g, new THREE.SphereGeometry(2.1, 24, 20), mats.warm, 24, 18, -108); const halo = addSymbolRing(g, 24, 18, -108, 3.6, 0xd9c398);
    scenes.push({ group: g, camera: [0, 5.5, 18], look: [0, 3, -38], fog: 0x9a9c8d, density: .009, background: 0x92978f, light: 0xffe1b2, sun: distantSun, halo });
  }

  // 06 — Epilogue: opening horizon revisited, changed by perspective.
  {
    const g = new THREE.Group(); worldRoot.add(g); const water = addWater(g, 210, 190, 0x354c63);
    addMountain(g, -40, -58, 15, 0x555f73, 13); addMountain(g, -12, -68, 19, 0x667083, 15); addMountain(g, 24, -60, 16, 0x4e5d70, 14); addMountain(g, 46, -49, 12, 0x465469, 11);
    addTree(g, -18, -29, .92); const sunDisc = addMesh(g, new THREE.SphereGeometry(2.3, 28, 20), mats.warm, 12, 8, -75); const halo = addSymbolRing(g, 12, 8, -75, 4, 0xd4bd91);
    scenes.push({ group: g, water, camera: [0, 4.5, 18], look: [0, 2.6, -34], fog: 0x657485, density: .008, background: 0x56677b, light: 0xe5cba3, sun: sunDisc, halo });
  }

  const sceneLights = [sun, fill];
  let activeIndex = 0, clock = new THREE.Clock(), frameId = 0, paused = false;
  let cameraTarget = new THREE.Vector3(), cameraFrom = new THREE.Vector3(), lookFrom = new THREE.Vector3(), lookTarget = new THREE.Vector3();
  let transitionStart = 0, transitionDuration = 3.2, elapsed = 0;
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  const keys = new Set();
  const walker = { x: 0, y: 2.0, z: 27, yaw: 0, pitch: -.035, speed: 5.2, active: false };
  let dragging = false, lastPointerX = 0, lastPointerY = 0;
  const originDiscoveries = { aperture: false, spiral: false };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sceneBasePositions = new Map();
  scenes.forEach((s, i) => { s.group.visible = i === 0; if (s.water) sceneBasePositions.set(s.water, Float32Array.from(s.water.base)); });

  function setScene(index) {
    activeIndex = Math.max(0, Math.min(scenes.length - 1, index));
    const target = scenes[activeIndex];
    if (activeIndex === 1) target.storyStart = elapsed;
    keys.clear();
    if (activeIndex === 1) { walker.x = 0; walker.y = 2.0; walker.z = 27; walker.yaw = 0; walker.pitch = -.035; camera.position.set(walker.x, walker.y, walker.z); }
    scenes.forEach((s, i) => { s.group.visible = i === activeIndex; });
    cameraFrom.copy(camera.position); cameraTarget.set(...target.camera);
    lookFrom.copy(camera.getWorldDirection(new THREE.Vector3()).multiplyScalar(30).add(camera.position));
    lookTarget.set(...target.look); transitionStart = elapsed;
    scene.background.set(target.background); scene.fog.color.set(target.fog); scene.fog.density = target.density;
    sun.color.set(target.light); fill.color.set(target.light).multiplyScalar(.55);
    if (target.water) target.water.material.color.set(activeIndex === 1 ? 0x547b8b : activeIndex === 4 ? 0x466b7b : 0x435b70);
  }
  function setPaused(value) { paused = value; if (!paused) clock.getDelta(); }
  function resize() { camera.aspect = window.innerWidth / window.innerHeight; camera.updateProjectionMatrix(); renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.6)); renderer.setSize(window.innerWidth, window.innerHeight); }
  window.addEventListener("resize", resize);
  canvas.addEventListener("click", () => { if (activeIndex === 1 && !paused && document.pointerLockElement !== canvas && window.matchMedia("(pointer:fine)").matches) canvas.requestPointerLock?.(); });
  canvas.addEventListener("pointerdown", e => { if (activeIndex !== 1 || e.pointerType === "mouse") return; dragging = true; lastPointerX = e.clientX; lastPointerY = e.clientY; canvas.setPointerCapture?.(e.pointerId); });
  canvas.addEventListener("pointerup", () => { dragging = false; });
  canvas.addEventListener("pointermove", e => {
    if (activeIndex !== 1) { pointer.tx = (e.clientX / window.innerWidth - .5) * 2; pointer.ty = (e.clientY / window.innerHeight - .5) * 2; return; }
    if (document.pointerLockElement === canvas) { walker.yaw -= e.movementX * .0022; walker.pitch = clamp(walker.pitch - e.movementY * .0018, -.72, .48); }
    else if (dragging) { walker.yaw -= (e.clientX-lastPointerX)*.004; walker.pitch = clamp(walker.pitch-(e.clientY-lastPointerY)*.003, -.72, .48); lastPointerX=e.clientX; lastPointerY=e.clientY; }
  });
  canvas.addEventListener("dblclick", onPause);
  window.addEventListener("keydown", e => { if (["KeyW","KeyA","KeyS","KeyD","ArrowUp","ArrowDown","ArrowLeft","ArrowRight"].includes(e.code)) { keys.add(e.code); if (activeIndex === 1) e.preventDefault(); } });
  window.addEventListener("keyup", e => keys.delete(e.code));
  document.addEventListener("pointerlockchange", () => { if (document.pointerLockElement !== canvas) keys.clear(); });
  document.querySelectorAll("[data-walk]").forEach(button => {
    const code = button.dataset.walk;
    button.addEventListener("pointerdown", e => { e.preventDefault(); keys.add(code); });
    ["pointerup","pointerleave","pointercancel"].forEach(name => button.addEventListener(name, () => keys.delete(code)));
  });

  function carvedSpiralPulse(group, time, proximity) {
    const symbol = group.children[1];
    if (symbol?.material) symbol.material.emissiveIntensity = .08 + proximity * (.35 + Math.sin(time * 1.8) * .12);
  }

  function animate() {
    frameId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .04); if (!paused) elapsed += dt;
    const current = scenes[activeIndex];
    if (!paused) {
      const t = Math.min(1, (elapsed - transitionStart) / transitionDuration); const ease = t * t * (3 - 2 * t);
      if (activeIndex === 1 && current.walkable && t >= 1) {
        const forward = (keys.has("KeyW") || keys.has("ArrowUp") ? 1 : 0) - (keys.has("KeyS") || keys.has("ArrowDown") ? 1 : 0);
        const sideways = (keys.has("KeyD") || keys.has("ArrowRight") ? 1 : 0) - (keys.has("KeyA") || keys.has("ArrowLeft") ? 1 : 0);
        const length = Math.hypot(forward, sideways) || 1;
        const step = walker.speed * dt;
        walker.x += (Math.sin(walker.yaw) * forward + Math.cos(walker.yaw) * sideways) / length * step;
        walker.z += (-Math.cos(walker.yaw) * forward + Math.sin(walker.yaw) * sideways) / length * step;
        // Keep exploration within the island and its immediate shoreline.
        walker.x = clamp(walker.x, -24, 24); walker.z = clamp(walker.z, -25, 31);
        camera.position.set(walker.x, walker.y, walker.z);
        camera.rotation.order = "YXZ"; camera.rotation.set(walker.pitch, walker.yaw, 0);
        if (current.aperture) { const d = Math.hypot(walker.x-current.aperture.position.x, walker.z-current.aperture.position.z); const glow = clamp(1-d/10,0,1); current.aperture.children[0].material.emissive = new THREE.Color(0x8d7652); current.aperture.children[0].material.emissiveIntensity = glow*.22; if (d<3.1) originDiscoveries.aperture = true; }
        if (current.marker) { const d = Math.hypot(walker.x-current.marker.position.x, walker.z-current.marker.position.z); if(current.glyph.material) current.glyph.material.emissiveIntensity=.06+clamp(1-d/8,0,1)*.24; if(d<2.6) originDiscoveries.spiral=true; }
      } else {
        camera.position.lerpVectors(cameraFrom, cameraTarget, ease);
        const look = new THREE.Vector3().lerpVectors(lookFrom, lookTarget, ease);
        pointer.x += (pointer.tx - pointer.x) * .025; pointer.y += (pointer.ty - pointer.y) * .025;
        camera.position.x += pointer.x * .42; camera.position.y -= pointer.y * .22;
        look.x += pointer.x * 1.8; look.y -= pointer.y * .8;
        camera.lookAt(look);
      }
      if (activeIndex === 1) {
        // The Origin's visual story: vastness, presence, awareness, then the first forms.
        const age = Math.max(0, elapsed - transitionStart);
        const reveal = clamp(age / 95, 0, 1);
        if (current.sunGlow) current.sunGlow.intensity = .18 + reveal * 1.25 + Math.sin(elapsed*.12)*.035;
        if (current.dawnLight) current.dawnLight.intensity = .22 + reveal * .78;
        if (current.haze) current.haze.material.opacity = .035 + reveal * .12 + Math.sin(elapsed*.08)*.012;
        if (current.motes) current.motes.material.opacity = .12 + reveal*.25;
        if (current.thresholdMat) { current.thresholdMat.opacity = Math.max(0,(reveal-.58)/.42)*.58; current.thresholdMat.emissiveIntensity = Math.max(0,(reveal-.58)/.42)*.12; }
        if (current.thresholdGroup) current.thresholdGroup.position.y = Math.max(0,(reveal-.58)/.42)*.18;
        if (current.plate) current.plate.material.opacity = 1;
        if (current.grass) current.grass.forEach((blade,i)=>{blade.rotation.z += Math.sin(elapsed*.75+i*.7)*.0007;});
      }
      if (current.water) {
        const p = current.water.geo.attributes.position, base = current.water.base;
        for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; p.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(x * .085 + elapsed * .42) * .075 + Math.cos(z * .11 + elapsed * .34) * .055 + Math.sin((x + z) * .045 + elapsed * .22) * .035; }
        p.needsUpdate = true; current.water.geo.computeVertexNormals();
      }
      if (current.tree) { current.tree.rotation.z = Math.sin(elapsed * .28) * .018; current.tree.rotation.x = Math.sin(elapsed * .21) * .009; }
      if (current.halo) current.halo.rotation.z += dt * .035;
      if (current.shafts) current.shafts.forEach((beam, i) => { beam.material.opacity = .025 + (Math.sin(elapsed * .16 + i) + 1) * .009; beam.rotation.z = -.18 + Math.sin(elapsed * .11 + i) * .025; });
      if (current.reflectionBands) current.reflectionBands.forEach((band, i) => { band.material.opacity = .055 + (Math.sin(elapsed*.9+i*.8)+1)*.025; band.position.x = 14 + Math.sin(elapsed*.24+i)*.22; });
      if (current.motes) { current.motes.rotation.y = Math.sin(elapsed * .06) * .08; const arr = current.motes.geometry.attributes.position; for (let i=0;i<arr.count;i++) arr.array[i*3+1] += Math.sin(elapsed*.45+i*.7)*.0009; arr.needsUpdate = true; }
      if (current.ribbons) current.ribbons.forEach((r, i) => { r.rotation.z = Math.sin(elapsed * .18 + i) * .018; r.position.y = Math.sin(elapsed * .25 + i * .8) * .16; });
      if (current.object && activeIndex === 2) current.object.position.y = 9 + Math.sin(elapsed * .45) * .3;
      if (current.points) current.points.rotation.y += dt * .003;
    }
    renderer.render(scene, camera);
  }
  setScene(0); animate();
  return { setScene, setPaused, destroy() { cancelAnimationFrame(frameId); window.removeEventListener("resize", resize); renderer.dispose(); } };
}
