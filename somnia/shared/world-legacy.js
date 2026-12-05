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

  // 01 — Origin: original reference is the lone tree, still water and first light.
  {
    const g = new THREE.Group(); worldRoot.add(g); const water = addWater(g, 210, 190, 0x486a7b);
    const island = addMesh(g, new THREE.IcosahedronGeometry(1, 3), mat(0x514b46, 1), 0, -.1, -15, 8.5, 1.5, 6.5);
    for (let i = 0; i < 28; i++) { const a = i * 2.4, r = 3 + (i % 5) * .9; addMesh(g, new THREE.DodecahedronGeometry(.6 + (i % 3) * .18, 0), mats.rockLight, Math.cos(a) * r, -.1, -15 + Math.sin(a) * r, 1.2, .7, 1); }
    const tree = addTree(g, 0, -15, 1.12, true);
    addMountain(g, -37, -55, 14, 0x7b7882, 12); addMountain(g, -15, -66, 19, 0x8c8390, 15); addMountain(g, 20, -61, 16, 0x777786, 13); addMountain(g, 44, -47, 12, 0x676f80, 11);
    const sunDisc = addMesh(g, new THREE.SphereGeometry(2.7, 32, 24), mats.warm, 14, 10, -72); const halo = addSymbolRing(g, 14, 10, -72, 4.5, 0xe5c58e); halo.rotation.x = .2;
    scenes.push({ group: g, water, tree, sun: sunDisc, halo, camera: [0, 4.4, 17], look: [0, 2.8, -17], fog: 0xb5a0a0, density: .007, background: 0x9c8e9b, light: 0xffd7a0 });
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
  const sceneBasePositions = new Map();
  scenes.forEach((s, i) => { s.group.visible = i === 0; if (s.water) sceneBasePositions.set(s.water, Float32Array.from(s.water.base)); });

  function setScene(index) {
    activeIndex = Math.max(0, Math.min(scenes.length - 1, index));
    const target = scenes[activeIndex];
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
  canvas.addEventListener("pointermove", e => { pointer.tx = (e.clientX / window.innerWidth - .5) * 2; pointer.ty = (e.clientY / window.innerHeight - .5) * 2; });
  canvas.addEventListener("pointerleave", () => { pointer.tx = 0; pointer.ty = 0; });
  canvas.addEventListener("dblclick", onPause);

  function animate() {
    frameId = requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), .04); if (!paused) elapsed += dt;
    const current = scenes[activeIndex];
    if (!paused) {
      const t = Math.min(1, (elapsed - transitionStart) / transitionDuration); const ease = t * t * (3 - 2 * t);
      camera.position.lerpVectors(cameraFrom, cameraTarget, ease);
      const look = new THREE.Vector3().lerpVectors(lookFrom, lookTarget, ease);
      pointer.x += (pointer.tx - pointer.x) * .025; pointer.y += (pointer.ty - pointer.y) * .025;
      camera.position.x += pointer.x * .42; camera.position.y -= pointer.y * .22;
      look.x += pointer.x * 1.8; look.y -= pointer.y * .8;
      camera.lookAt(look);
      if (current.water) {
        const p = current.water.geo.attributes.position, base = current.water.base;
        for (let i = 0; i < p.count; i++) { const x = base[i * 3], z = base[i * 3 + 2]; p.array[i * 3 + 1] = base[i * 3 + 1] + Math.sin(x * .085 + elapsed * .42) * .075 + Math.cos(z * .11 + elapsed * .34) * .055 + Math.sin((x + z) * .045 + elapsed * .22) * .035; }
        p.needsUpdate = true; current.water.geo.computeVertexNormals();
      }
      if (current.tree) { current.tree.rotation.z = Math.sin(elapsed * .28) * .012; }
      if (current.halo) current.halo.rotation.z += dt * .035;
      if (current.ribbons) current.ribbons.forEach((r, i) => { r.rotation.z = Math.sin(elapsed * .18 + i) * .018; r.position.y = Math.sin(elapsed * .25 + i * .8) * .16; });
      if (current.object && activeIndex === 2) current.object.position.y = 9 + Math.sin(elapsed * .45) * .3;
      if (current.points) current.points.rotation.y += dt * .003;
    }
    renderer.render(scene, camera);
  }
  setScene(0); animate();
  return { setScene, setPaused, destroy() { cancelAnimationFrame(frameId); window.removeEventListener("resize", resize); renderer.dispose(); renderer.forceContextLoss?.(); } };
}
