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

  // 01 — Origin: an inhabitable island, open water and first light.
  {
    const g = new THREE.Group(); worldRoot.add(g);
    const water = addWater(g, 250, 230, 0x486a7b);
    // A broad, irregular island with a layered shoreline rather than a single floating rock.
    const islandMat = mat(0x514b46, 1);
    const island = addMesh(g, new THREE.IcosahedronGeometry(1, 5), islandMat, 0, -.05, -13, 14.5, 1.45, 21.5);
    island.rotation.y = .18;
    const shelf = addMesh(g, new THREE.IcosahedronGeometry(1, 4), mat(0x696057, 1), -1.2, .18, -14.5, 11.6, .72, 15.5);
    shelf.rotation.y = -.12;
    const upperEarth = addMesh(g, new THREE.IcosahedronGeometry(1, 4), mat(0x6c695b, 1), -1.2, .58, -15, 8.8, .52, 11.2);
    upperEarth.rotation.y = .2;
    // Broken shoreline stones and exposed rock shelves.
    for (let i = 0; i < 72; i++) {
      const a = i * 2.399, r = 9.2 + (i % 7) * .82;
      const x = Math.cos(a) * r, z = -13 + Math.sin(a) * r * 1.12;
      const rock = addMesh(g, new THREE.DodecahedronGeometry(.55 + (i % 4) * .22, 1), i % 3 ? mats.rockLight : mats.stone, x, -.08 + (i % 3) * .08, z, 1.1 + (i % 3) * .3, .65 + (i % 4) * .16, 1.0 + (i % 2) * .3);
      rock.rotation.set(i * .21, i * .73, i * .13);
    }
    // A natural, uneven path of flatter stones leading from the arrival shore toward the tree.
    for (let i = 0; i < 13; i++) {
      const z = 5 - i * 1.72, x = Math.sin(i * .55) * 1.35;
      const step = addMesh(g, new THREE.DodecahedronGeometry(.9, 1), mat(i % 2 ? 0x81796b : 0x6d6a61, 1), x, .12, z, 1.15, .22, .92);
      step.rotation.y = i * .47;
    }
    // Tree and its visible root structure.
    const tree = new THREE.Group(); tree.position.set(-1.5, 0, -15.5); g.add(tree);
    const trunkMat = mat(0x44362f, 1), foliageMat = mat(0x4c5144, 1), foliageLight = mat(0x66634f, 1);
    const trunk = addMesh(tree, new THREE.CylinderGeometry(.22, .48, 8.2, 12), trunkMat, 0, 4.1, 0);
    trunk.rotation.z = -.035;
    for (let i = 0; i < 9; i++) {
      const angle = i * 2.399, height = 3.6 + (i % 4) * 1.05;
      const branch = addMesh(tree, new THREE.CylinderGeometry(.045, .16, 3.1 + (i % 3) * .35, 8), trunkMat, Math.cos(angle)*1.0, height, Math.sin(angle)*.45);
      branch.rotation.z = -Math.cos(angle)*.65; branch.rotation.x = Math.sin(angle)*.28;
    }
    for (let i = 0; i < 34; i++) {
      const angle = i * 2.399, ring = Math.sqrt(i / 34), x = Math.cos(angle) * (3.1 * ring), z = Math.sin(angle) * (2.25 * ring);
      const y = 7.0 + Math.sin(angle * 1.7) * .85 + (1-ring)*.7;
      const crown = addMesh(tree, new THREE.IcosahedronGeometry(.9 + (i%4)*.18, 2), i%5===0 ? foliageLight : foliageMat, x, y, z, 1.15, .82, 1.0);
      crown.rotation.set(i*.13, angle, i*.07);
    }
    for (let i = 0; i < 7; i++) {
      const a = i * Math.PI * 2 / 7;
      const root = addMesh(g, new THREE.CylinderGeometry(.12, .32, 3.7, 7), mats.trunk, -1.5 + Math.cos(a) * 1.25, .28, -15.5 + Math.sin(a) * 1.25, 1, 1, 1);
      root.rotation.z = Math.cos(a) * .5; root.rotation.x = Math.sin(a) * .45;
    }
    // Small shoreline grasses and reeds, grouped in restrained clusters.
    const grassMat = mat(0x68745f, 1), reedMat = mat(0x9a8c69, 1);
    for (let i = 0; i < 44; i++) {
      const a = i * 2.17, r = 5.5 + (i % 6) * .75;
      const x = -1.2 + Math.cos(a) * r, z = -14 + Math.sin(a) * r * .82;
      for (let j = 0; j < 3; j++) {
        const blade = addMesh(g, new THREE.ConeGeometry(.09 + j * .015, 1.1 + (i % 3) * .35, 5), i % 4 ? grassMat : reedMat, x + (j - 1) * .16, .75, z + (j % 2) * .12);
        blade.rotation.z = (j - 1) * .22;
      }
    }
    // Distant mountain ranges with layered silhouettes and a few low islands.
    addMountain(g, -49, -65, 18, 0x89828a, 15); addMountain(g, -25, -78, 22, 0x9b9098, 18);
    addMountain(g, 4, -83, 19, 0x8d8792, 16); addMountain(g, 33, -73, 21, 0x7b7e89, 17); addMountain(g, 58, -57, 16, 0x6e7783, 14);
    for (let i = 0; i < 5; i++) {
      const x = -48 + i * 24, z = -48 - (i % 2) * 12;
      addMesh(g, new THREE.IcosahedronGeometry(1, 3), mat(0x586a70, 1), x, -.2, z, 8 + (i % 3) * 2, .8, 5 + (i % 2) * 2);
    }
    // First light: a low sun, a broad atmospheric halo and restrained shafts of light.
    const sunDisc = addMesh(g, new THREE.SphereGeometry(3.15, 40, 32), mats.warm, 15, 12.5, -91);
    const halo = addSymbolRing(g, 15, 12.5, -91, 5.4, 0xe5c58e); halo.rotation.x = .2;
    const sunGlow = new THREE.PointLight(0xffd7a0, 1.5, 95, 1.7); sunGlow.position.set(15, 11, -75); g.add(sunGlow);
    // Broken bands of reflected first light stretch toward the visitor across the water.
    const reflectionBands = [];
    for (let i = 0; i < 9; i++) {
      const width = .35 + (8-i)*.17, length = 2.5 + (i%3)*1.7;
      const band = new THREE.Mesh(new THREE.PlaneGeometry(width, length), new THREE.MeshBasicMaterial({ color: 0xf1c88d, transparent: true, opacity: .075 + (i%3)*.018, depthWrite: false, side: THREE.DoubleSide }));
      band.rotation.x = -Math.PI/2; band.position.set(14 - (i%2)*.35, -.22 + i*.001, -74 + i*5.4); g.add(band); reflectionBands.push(band);
    }
    const shafts = [];
    for (let i = 0; i < 3; i++) {
      const beam = new THREE.Mesh(new THREE.ConeGeometry(5 + i * 2, 48, 24, 1, true), new THREE.MeshBasicMaterial({ color: 0xf6d9ad, transparent: true, opacity: .035, depthWrite: false, side: THREE.DoubleSide }));
      beam.position.set(13 + i * 2.4, 7, -58 - i * 2); beam.rotation.z = -.18; beam.rotation.x = Math.PI; g.add(beam); shafts.push(beam);
    }
    // Quiet details to discover: a weathered circular stone aperture and a spiral-like carved stone.
    const aperture = new THREE.Group(); aperture.position.set(8.2, .8, -19.5); aperture.rotation.y = -.28; g.add(aperture);
    const apertureStone = mat(0x77736c, .92);
    addMesh(aperture, new THREE.TorusGeometry(1.45, .22, 12, 64), apertureStone, 0, 1.45, 0);
    addMesh(aperture, new THREE.BoxGeometry(.38, 2.9, .5), apertureStone, -1.45, 1.45, 0);
    addMesh(aperture, new THREE.BoxGeometry(.38, 2.9, .5), apertureStone, 1.45, 1.45, 0);
    const carvedStone = new THREE.Group(); carvedStone.position.set(-8.2, .45, -23); g.add(carvedStone);
    addMesh(carvedStone, new THREE.DodecahedronGeometry(1.1, 1), mat(0x77736a, .95), 0, .2, 0, 1.15, .7, 1);
    const carvedSpiral = new THREE.Mesh(new THREE.TorusKnotGeometry(.48, .035, 120, 8, 2, 5), mats.gold); carvedSpiral.position.set(0, 1.03, .02); carvedSpiral.rotation.x = .4; carvedStone.add(carvedSpiral);
    // Small glints that drift above the waterline, not collectible objects.
    const moteCount = 180, motePositions = new Float32Array(moteCount * 3);
    for (let i = 0; i < moteCount; i++) { motePositions[i*3] = (Math.random()-.5)*46; motePositions[i*3+1] = .6+Math.random()*5; motePositions[i*3+2] = -8-Math.random()*38; }
    const moteGeo = new THREE.BufferGeometry(); moteGeo.setAttribute('position', new THREE.BufferAttribute(motePositions,3));
    const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xf4d9a8, size: .075, transparent: true, opacity: .58, depthWrite: false })); g.add(motes);
    scenes.push({ group: g, water, tree, sun: sunDisc, halo, sunGlow, shafts, reflectionBands, motes, aperture, carvedStone, camera: [0, 2.1, 4.8], look: [0, 2, -10], fog: 0xb5a0a0, density: .0055, background: 0x9c8e9b, light: 0xffd7a0, walkable: true });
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
  const walker = { x: 0, y: 2.05, z: 10, yaw: 0, pitch: -.02, speed: 7.2, active: false };
  let dragging = false, lastPointerX = 0, lastPointerY = 0;
  const originDiscoveries = { aperture: false, spiral: false };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const sceneBasePositions = new Map();
  scenes.forEach((s, i) => { s.group.visible = i === 0; if (s.water) sceneBasePositions.set(s.water, Float32Array.from(s.water.base)); });

  function setScene(index) {
    activeIndex = Math.max(0, Math.min(scenes.length - 1, index));
    const target = scenes[activeIndex];
    keys.clear();
    if (activeIndex === 1) { walker.x = 0; walker.y = 2.05; walker.z = 4.8; walker.yaw = 0; walker.pitch = -.02; camera.position.set(walker.x, walker.y, walker.z); }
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
        walker.x = clamp(walker.x, -12.5, 12.5); walker.z = clamp(walker.z, -31, 5.5);
        const ellipse = (walker.x*walker.x)/(13.2*13.2) + ((walker.z+13)/21.5)**2;
        if (ellipse > 1.04) { walker.x *= .985; walker.z += walker.z > -13 ? -.12 : .12; }
        camera.position.set(walker.x, walker.y, walker.z);
        camera.rotation.order = "YXZ"; camera.rotation.set(walker.pitch, walker.yaw, 0);
        if (current.aperture) { const d = Math.hypot(walker.x-current.aperture.position.x, walker.z-current.aperture.position.z); const glow = clamp(1-d/9,0,1); current.aperture.children[0].material.emissive?.setHex(0x8d7652); current.aperture.children[0].material.emissiveIntensity = glow*.45; if (d<3.1) originDiscoveries.aperture = true; }
        if (current.carvedStone) { const d = Math.hypot(walker.x-current.carvedStone.position.x, walker.z-current.carvedStone.position.z); carvedSpiralPulse(current.carvedStone, elapsed, clamp(1-d/8,0,1)); if (d<3.0) originDiscoveries.spiral = true; }
      } else {
        camera.position.lerpVectors(cameraFrom, cameraTarget, ease);
        const look = new THREE.Vector3().lerpVectors(lookFrom, lookTarget, ease);
        pointer.x += (pointer.tx - pointer.x) * .025; pointer.y += (pointer.ty - pointer.y) * .025;
        camera.position.x += pointer.x * .42; camera.position.y -= pointer.y * .22;
        look.x += pointer.x * 1.8; look.y -= pointer.y * .8;
        camera.lookAt(look);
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
