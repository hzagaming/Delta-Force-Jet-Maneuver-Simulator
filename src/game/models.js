import * as THREE from 'three';
import { jetTemplates } from './assets.js';

const TAU = Math.PI * 2;

const VARIANTS = {
  player: {
    skin: 0x6b7783,
    dark: 0x2b3036,
    wing: 0x53606b,
    accent: 0xf0b84b,
    glass: 0x1d455f,
    number: 'DF-07',
    flame: { outer: 0x2f7fff, inner: 0xc6ecff, glow: 0x62b9ff, core: 0xdff6ff },
  },
  showcase: {
    skin: 0xcfd4d9,
    dark: 0x2b3036,
    wing: 0x8c949b,
    accent: 0xf2f4f6,
    glass: 0x1b2b33,
    number: 'DF-00',
    flame: { outer: 0x2f7fff, inner: 0xc6ecff, glow: 0x62b9ff, core: 0xdff6ff },
  },
  enemy: {
    skin: 0x4a4648,
    dark: 0x1b1e22,
    wing: 0x7a312a,
    accent: 0xe04a35,
    glass: 0x19232b,
    number: 'VX-13',
    flame: { outer: 0xff3220, inner: 0xffc7ae, glow: 0xff6042, core: 0xffe8d9 },
  },
  ally: {
    skin: 0x8e9aa2,
    dark: 0x262c32,
    wing: 0x63717a,
    accent: 0xf2f5f7,
    glass: 0x172b35,
    number: 'WK-01',
    flame: { outer: 0x2f7fff, inner: 0xc6ecff, glow: 0x62b9ff, core: 0xdff6ff },
  },
};

function makeLabelTexture(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.font = '700 108px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
  ctx.fillText(text, 256, 82);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

let afterburnerGlowTexture = null;

function getAfterburnerGlowTexture() {
  if (afterburnerGlowTexture) return afterburnerGlowTexture;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 62);
  gradient.addColorStop(0, 'rgba(255,255,255,1)');
  gradient.addColorStop(0.25, 'rgba(255,255,255,0.95)');
  gradient.addColorStop(0.5, 'rgba(255,255,255,0.55)');
  gradient.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  afterburnerGlowTexture = new THREE.CanvasTexture(canvas);
  afterburnerGlowTexture.colorSpace = THREE.SRGBColorSpace;
  afterburnerGlowTexture.anisotropy = 2;
  return afterburnerGlowTexture;
}

function addAfterburnerVfx(flameGroup, radius, length, flame = {}) {
  const glow = new THREE.Sprite(new THREE.SpriteMaterial({
    map: getAfterburnerGlowTexture(),
    color: flame.glow ?? 0xffc58a,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    toneMapped: false,
  }));
  glow.position.z = 0.25;
  glow.visible = false;
  glow.renderOrder = 2;
  flameGroup.add(glow);

  const diamonds = [];
  for (let i = 0; i < 3; i++) {
    const material = new THREE.MeshBasicMaterial({
      color: flame.core ?? 0xccecff,
      transparent: true,
      opacity: 0.7,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      toneMapped: false,
    });
    const diamond = new THREE.Mesh(new THREE.OctahedronGeometry(radius * 0.2, 0), material);
    diamond.position.z = length * (0.18 + i * 0.17);
    diamond.scale.set(1, 1, 1.6);
    diamond.visible = false;
    diamond.renderOrder = 5;
    flameGroup.add(diamond);
    diamonds.push(diamond);
  }

  return { glow, glowScale: radius * 7.2, diamonds };
}

function addF45ARocketPod(group, side, materials) {
  const pod = new THREE.Group();
  pod.name = 'rocket-pod';
  pod.position.set(side * 3.25, -1.34, 2.55);

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 2.2, 12), materials.wing);
  body.rotation.x = Math.PI / 2;
  pod.add(body);
  const front = new THREE.Mesh(new THREE.CylinderGeometry(0.262, 0.262, 0.08, 12), materials.dark);
  front.rotation.x = Math.PI / 2;
  front.position.z = -1.08;
  pod.add(front);
  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.258, 0.258, 0.14, 12), materials.accent);
  band.rotation.x = Math.PI / 2;
  band.position.z = 0.1;
  pod.add(band);

  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * TAU;
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.05, 0.26, 8), materials.accent);
    tip.rotation.x = -Math.PI / 2;
    tip.position.set(Math.cos(angle) * 0.14, Math.sin(angle) * 0.14, -1.24);
    pod.add(tip);
  }

  const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.3, 0.9), materials.dark);
  pylon.position.set(0, 0.29, 0.15);
  pod.add(pylon);

  group.add(pod);
  return pod;
}

function addPilotFigure(group, materials, { y = 0.34, z = -3.02, scale = 1 } = {}) {
  const pilot = new THREE.Group();
  pilot.position.set(0, y, z);
  pilot.scale.setScalar(scale);

  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 12), materials.wing);
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.09, 0.07), materials.dark);
  visor.position.set(0, 0.01, -0.15);
  const mask = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.08), materials.dark);
  mask.position.set(0, -0.07, -0.15);
  const hose = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 6), materials.dark);
  hose.position.set(0.07, -0.16, -0.08);
  hose.rotation.z = -0.55;
  const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.19, 0.2), materials.dark);
  torso.position.set(0, -0.28, 0.22);
  const headrest = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.1), materials.dark);
  headrest.position.set(0, -0.1, 0.42);
  const seatBack = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.56, 0.12), materials.dark);
  seatBack.position.set(0, -0.17, 0.5);
  pilot.add(helmet, visor, mask, hose, torso, headrest, seatBack);

  for (const side of [-1, 1]) {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.19, 0.02), materials.wing);
    strap.position.set(side * 0.1, -0.24, 0.11);
    strap.rotation.z = side * 0.13;
    const buckle = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.045, 0.025), materials.accent);
    buckle.position.set(side * 0.12, -0.16, 0.1);
    pilot.add(strap, buckle);
  }

  group.add(pilot);
  return pilot;
}

function addF45ADetails(group, config, materials, rocketPods, palette, variant) {
  addPilotFigure(group, materials, { y: 0.34, z: -3.02 });

  const markingColor = variant === 'showcase' ? palette.dark : palette.accent;
  const markingTexture = makeLabelTexture('F-45A', markingColor);
  if (variant === 'showcase') {
    markingTexture.center.set(0.5, 0.5);
    markingTexture.rotation = Math.PI;
  }
  const markingMaterial = new THREE.MeshBasicMaterial({
    map: markingTexture,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -2,
    toneMapped: false,
  });
  for (const side of [-1, 1]) {
    const marking = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 0.59), markingMaterial);
    marking.rotation.x = -Math.PI / 2;
    marking.position.set(side * 4.35, -0.844, 2.3);
    group.add(marking);
  }

  for (const side of [-1, 1]) {
    const seam = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.012, 0.035), materials.dark);
    seam.position.set(side * 3.3, -0.851, 4.547);
    seam.rotation.y = side * -0.1514;
    group.add(seam);
    const panelSeam = new THREE.Mesh(new THREE.BoxGeometry(4.1, 0.012, 0.03), materials.dark);
    panelSeam.position.set(side * 3.05, -0.847, 3.5);
    panelSeam.rotation.y = side * -0.1514;
    group.add(panelSeam);

    const panel = new THREE.Group();
    panel.position.set(side * 3.75, -0.843, 1.15);
    panel.rotation.y = side * -0.1514;
    for (const [dx, dz, w, d] of [
      [0, -0.17, 0.56, 0.02],
      [0, 0.17, 0.56, 0.02],
      [-0.28, 0, 0.02, 0.34],
      [0.28, 0, 0.02, 0.34],
    ]) {
      const line = new THREE.Mesh(new THREE.BoxGeometry(w, 0.009, d), materials.dark);
      line.position.set(dx, 0, dz);
      panel.add(line);
    }
    group.add(panel);

    const port = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.008, 5, 18), materials.dark);
    port.rotation.x = Math.PI / 2;
    port.position.set(side * 2.55, -0.843, 2.15);
    group.add(port);
  }

  const pitot = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.65, 6), materials.dark);
  pitot.rotation.x = Math.PI / 2;
  pitot.position.set(0, -0.888, -8.55);
  group.add(pitot);

  const gun = new THREE.Group();
  const housing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 1.15), materials.dark);
  housing.position.set(0.3, -1.37, -4.88);
  const top = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.09, 0.9), materials.skin);
  top.position.set(0.3, -1.25, -4.84);
  const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.075, 1.5, 8), materials.dark);
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.3, -1.39, -5.88);
  const muzzleRing = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.16, 8), materials.dark);
  muzzleRing.rotation.x = Math.PI / 2;
  muzzleRing.position.set(0.3, -1.39, -6.57);
  gun.add(housing, top, barrel, muzzleRing);
  group.add(gun);
  const gunMuzzle = new THREE.Object3D();
  gunMuzzle.position.set(0.3, -1.39, -6.67);
  group.add(gunMuzzle);

  for (let i = 0; i < 12; i++) {
    const angle = (i / 12) * TAU;
    const petal = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.1, 0.44), materials.dark);
    petal.position.set(Math.cos(angle) * 0.56, -0.94 + Math.sin(angle) * 0.56, 8.1);
    petal.rotation.z = angle;
    group.add(petal);
  }

  const pods = [];
  for (let i = 0; i < Math.min(2, rocketPods); i++) {
    pods.push(addF45ARocketPod(group, i === 0 ? -1 : 1, materials));
  }
  return { gunMuzzle, rocketPods: pods, externalGun: gun };
}

function wingGeometry(points, thickness, mirror = false) {
  let pts = mirror ? points.map(([x, z]) => [-x, z]).reverse() : points.slice();
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i][0], pts[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1, curveSegments: 1 });
  geo.rotateX(Math.PI / 2);
  geo.translate(0, thickness / 2, 0);
  return geo;
}

function finGeometry(pointsZY, thickness) {
  const shape = new THREE.Shape();
  shape.moveTo(-pointsZY[0][0], pointsZY[0][1]);
  for (let i = 1; i < pointsZY.length; i++) shape.lineTo(-pointsZY[i][0], pointsZY[i][1]);
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, { depth: thickness, bevelEnabled: false, steps: 1, curveSegments: 1 });
  geo.translate(0, 0, -thickness / 2);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function addMesh(parent, geometry, material, options = {}) {
  const mesh = new THREE.Mesh(geometry, material);
  if (options.position) mesh.position.set(...options.position);
  if (options.rotation) mesh.rotation.set(...options.rotation);
  if (options.scale) mesh.scale.set(...options.scale);
  mesh.castShadow = options.castShadow ?? false;
  mesh.receiveShadow = options.receiveShadow ?? false;
  parent.add(mesh);
  return mesh;
}

function createProceduralJetModel({ variant = 'player', showMissiles = true } = {}) {
  const palette = VARIANTS[variant] || VARIANTS.player;
  const group = new THREE.Group();
  group.name = `${variant}-jet`;

  const skin = new THREE.MeshStandardMaterial({
    color: palette.skin, metalness: 0.55, roughness: 0.36, envMapIntensity: 1.25,
  });
  const dark = new THREE.MeshStandardMaterial({
    color: palette.dark, metalness: 0.45, roughness: 0.48, envMapIntensity: 1.0,
  });
  const wingMat = new THREE.MeshStandardMaterial({
    color: palette.wing, metalness: 0.55, roughness: 0.4, envMapIntensity: 1.15,
  });
  const accent = new THREE.MeshStandardMaterial({
    color: palette.accent, metalness: 0.35, roughness: 0.38, emissive: palette.accent, emissiveIntensity: 0.08,
  });
  const glass = new THREE.MeshPhysicalMaterial({
    color: palette.glass, metalness: 0.0, roughness: 0.04, transparent: true, opacity: 0.58,
    clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.2, depthWrite: false,
  });
  const nozzleMat = new THREE.MeshStandardMaterial({ color: 0x262a30, metalness: 0.9, roughness: 0.32 });
  const black = new THREE.MeshStandardMaterial({ color: 0x090b0d, metalness: 0.2, roughness: 0.85 });
  const pilotMat = new THREE.MeshStandardMaterial({ color: 0x9da5ab, metalness: 0.1, roughness: 0.6 });
  const flameOuterMat = new THREE.MeshBasicMaterial({
    color: 0xff5a14, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });
  const flameInnerMat = new THREE.MeshBasicMaterial({
    color: 0x8edbff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
    depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
  });

  // Fuselage (lathe profile along Z, nose at -Z)
  const profile = [
    [0.02, -9.15], [0.16, -8.9], [0.34, -8.25], [0.52, -7.3], [0.7, -6.1],
    [0.84, -4.6], [0.94, -2.9], [1.0, -1.0], [0.98, 0.9], [0.9, 2.7],
    [0.77, 4.4], [0.61, 5.9], [0.48, 7.0], [0.42, 7.75],
  ].map(([r, z]) => new THREE.Vector2(r, z));
  const fuselageGeo = new THREE.LatheGeometry(profile, 24);
  fuselageGeo.rotateX(Math.PI / 2);
  addMesh(group, fuselageGeo, skin, { castShadow: true, receiveShadow: true });

  // Nose sensor tip
  addMesh(group, new THREE.ConeGeometry(0.1, 0.55, 10), dark, {
    position: [0, -0.02, -9.25], rotation: [-Math.PI / 2, 0, 0],
  });

  // Wings
  const wingPoints = [
    [0.82, -2.35], [5.95, 2.28], [5.95, 3.18], [0.82, 4.72],
  ];
  for (const mirror of [false, true]) {
    addMesh(group, wingGeometry(wingPoints, 0.17, mirror), wingMat, {
      position: [0, 0.57, 0], castShadow: true, receiveShadow: true,
    });
    // Wing stripe
    addMesh(group, new THREE.BoxGeometry(1.7, 0.016, 0.42), accent, {
      position: [mirror ? -3.55 : 3.55, 0.664, 2.5],
    });
  }

  // Canards
  const canardPoints = [
    [0.58, -5.5], [2.2, -4.78], [2.2, -4.38], [0.58, -3.9],
  ];
  for (const mirror of [false, true]) {
    addMesh(group, wingGeometry(canardPoints, 0.1, mirror), wingMat, {
      position: [0, 0.48, 0], castShadow: true,
    });
  }

  // Twin vertical tails
  const finPoints = [
    [4.35, 0], [6.35, 0], [6.05, 2.25], [4.95, 2.25],
  ];
  const fins = [];
  for (const side of [-1, 1]) {
    const finGroup = new THREE.Group();
    finGroup.position.set(side * 0.92, 0.58, 0);
    finGroup.rotation.z = side * -0.17;
    addMesh(finGroup, finGeometry(finPoints, 0.14), wingMat, { castShadow: true });
    addMesh(finGroup, new THREE.BoxGeometry(0.17, 0.2, 1.15), accent, {
      position: [0, 2.06, 5.55],
    });
    group.add(finGroup);
    fins.push(finGroup);
  }

  // Horizontal stabilizers (animated as elevators)
  const stabilizerPoints = [
    [0.6, 5.35], [2.95, 6.25], [2.95, 6.95], [0.6, 7.4],
  ];
  const elevators = [];
  for (const mirror of [false, true]) {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.54, 5.5);
    const geo = wingGeometry(stabilizerPoints, 0.12, mirror);
    geo.translate(0, 0, -5.5);
    addMesh(pivot, geo, wingMat, { castShadow: true });
    group.add(pivot);
    elevators.push(pivot);
  }

  // Ailerons on the wing trailing edge
  const ailerons = [];
  for (const side of [-1, 1]) {
    const pivot = new THREE.Group();
    pivot.position.set(side * 4.35, 0.58, 3.62);
    addMesh(pivot, new THREE.BoxGeometry(1.65, 0.06, 0.52), dark, {
      position: [0, 0, 0.27],
    });
    group.add(pivot);
    ailerons.push(pivot);
  }

  // Dorsal spine
  addMesh(group, new THREE.BoxGeometry(0.46, 0.24, 4.7), skin, {
    position: [0, 0.8, 0.6], castShadow: true,
  });

  // Cockpit canopy and pilot
  const canopyGeo = new THREE.SphereGeometry(1, 24, 14, 0, TAU, 0, Math.PI / 2);
  const canopy = addMesh(group, canopyGeo, glass, {
    position: [0, 0.55, -4.3], scale: [0.62, 0.62, 1.78],
  });
  canopy.renderOrder = 2;
  addMesh(group, new THREE.BoxGeometry(0.06, 0.1, 3.15), dark, {
    position: [0.59, 0.7, -4.3],
  });
  addMesh(group, new THREE.BoxGeometry(0.06, 0.1, 3.15), dark, {
    position: [-0.59, 0.7, -4.3],
  });
  addMesh(group, new THREE.SphereGeometry(0.23, 12, 10), pilotMat, {
    position: [0, 0.9, -4.15],
  });
  addMesh(group, new THREE.BoxGeometry(0.34, 0.15, 0.16), black, {
    position: [0, 0.93, -4.37],
  });

  // Intakes
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.BoxGeometry(0.5, 0.62, 2.7), dark, {
      position: [side * 0.9, -0.1, -0.6], rotation: [0.04, 0, 0], castShadow: true,
    });
    addMesh(group, new THREE.PlaneGeometry(0.4, 0.48), black, {
      position: [side * 0.9, -0.07, -1.98], rotation: [0, Math.PI, 0],
    });
  }

  // Engine nozzles and afterburners
  const afterburners = [];
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.CylinderGeometry(0.42, 0.36, 1.12, 18, 1, true), nozzleMat, {
      position: [side * 0.52, 0, 8.28], rotation: [Math.PI / 2, 0, 0],
    });
    addMesh(group, new THREE.CylinderGeometry(0.36, 0.32, 0.95, 16, 1, true), black, {
      position: [side * 0.52, 0, 8.26], rotation: [Math.PI / 2, 0, 0],
    });
    const flameGroup = new THREE.Group();
    flameGroup.position.set(side * 0.52, 0, 8.83);
    const outerGeo = new THREE.ConeGeometry(0.32, 3.0, 14, 1, true);
    outerGeo.translate(0, 1.6, 0);
    outerGeo.rotateX(Math.PI / 2);
    const outer = addMesh(flameGroup, outerGeo, flameOuterMat);
    const innerGeo = new THREE.ConeGeometry(0.18, 2.0, 12, 1, true);
    innerGeo.translate(0, 1.1, 0);
    innerGeo.rotateX(Math.PI / 2);
    const inner = addMesh(flameGroup, innerGeo, flameInnerMat);
    outer.renderOrder = 3;
    inner.renderOrder = 4;
    const vfx = addAfterburnerVfx(flameGroup, 0.32, 3.0);
    group.add(flameGroup);
    afterburners.push({ group: flameGroup, outer, inner, ...vfx });
  }

  // Nav lights
  const redLight = new THREE.MeshBasicMaterial({ color: 0xff4237, toneMapped: false });
  const greenLight = new THREE.MeshBasicMaterial({ color: 0x52ff82, toneMapped: false });
  addMesh(group, new THREE.SphereGeometry(0.062, 8, 6), redLight, { position: [-5.92, 0.66, 2.75] });
  addMesh(group, new THREE.SphereGeometry(0.062, 8, 6), greenLight, { position: [5.92, 0.66, 2.75] });

  // Wing decals
  const decalMat = new THREE.MeshBasicMaterial({
    map: makeLabelTexture(palette.number, palette.accent), transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, toneMapped: false,
  });
  for (const side of [-1, 1]) {
    const decal = addMesh(group, new THREE.PlaneGeometry(1.9, 0.6), decalMat, {
      position: [side * 3.4, 0.672, 1.45], rotation: [-Math.PI / 2, 0, 0],
    });
    decal.renderOrder = 1;
  }

  // Rocket pods
  for (const side of [-1, 1]) {
    addMesh(group, new THREE.CylinderGeometry(0.21, 0.21, 2.2, 12, 1, true), dark, {
      position: [side * 2.25, 0.1, 0.35], rotation: [Math.PI / 2, 0, 0],
    });
    addMesh(group, new THREE.CircleGeometry(0.21, 12), black, {
      position: [side * 2.25, 0.1, 1.46],
    });
  }

  const axes = createAxesGroup(26);
  group.add(axes);

  // Under-wing missiles
  const missiles = [];
  if (showMissiles) {
    for (const side of [-1, 1]) {
      for (const z of [0.25, 1.7]) {
        const mount = createMissileModel();
        mount.position.set(side * 3.35, 0.28, z);
        mount.rotation.x = 0;
        group.add(mount);
        missiles.push(mount);
      }
    }
  }

  return {
    group, variant, palette, materials: { skin, dark, wingMat, accent, glass },
    canopy, afterburners, elevators, ailerons, missiles, fins,
    axes, cockpitOffset: { x: 0, y: 1.52, z: -3.9 }, airframe: 'procedural',
  };
}


// ---------------------------------------------------------------------------
// GLB airframes
// ---------------------------------------------------------------------------

const GLB_AIRFRAMES = {
  df07: {
    template: 'poly',
    scale: 1.45,
    rotationY: Math.PI,
    position: [0, -0.53 * 1.45, 0.79],
    cockpitOffset: { x: 0, y: 0.55, z: -4.9 },
    axesLength: 26,
    navLights: { red: [-7.1, -0.52, 5.8], green: [7.1, -0.52, 5.8] },
    nozzles: [
      { x: -1.15, y: -0.64, z: 7.95, radius: 0.3, length: 3.0 },
      { x: 1.15, y: -0.64, z: 7.95, radius: 0.3, length: 3.0 },
    ],
    resolveMaterial(meshName, materialName, materials) {
      if (materialName === '455A64') return materials.skin;
      if (materialName === '78909C') return materials.wing;
      if (materialName === '1A1A1A') return materials.dark;
      if (materialName === '80DEEA') return materials.glass;
      return materials.skin;
    },
  },
  f45a: {
    template: 'f45a',
    scale: 1.1,
    rotationY: 0,
    position: [0, -0.81 * 1.1, 0],
    cockpitOffset: { x: 0, y: 0.35, z: -4.1 },
    glassOpacity: 0.45,
    axesLength: 25,
    navLights: { red: [-6.35, -0.85, 3.7], green: [6.35, -0.85, 3.7] },
    nozzles: [
      { x: 0, y: -0.94, z: 8.25, radius: 0.5, length: 3.2 },
    ],
    resolveMaterial(meshName, materialName, materials) {
      if (materialName === 'F45_Dark') return materials.dark;
      if (materialName === 'F45_Accent') return materials.accent;
      if (materialName === 'F45_Canopy') return materials.glass;
      return materials.skin;
    },
  },
};

const VARIANT_AIRFRAME = { player: 'f45a', showcase: 'f45a', enemy: 'df07', ally: 'f45a' };

function makeStandard(color, metalness = 0.55, roughness = 0.38) {
  return new THREE.MeshStandardMaterial({ color, metalness, roughness, envMapIntensity: 1.2 });
}

function createGlbMaterials(palette) {
  return {
    skin: makeStandard(palette.skin, 0.6, 0.36),
    wing: makeStandard(palette.wing, 0.55, 0.42),
    dark: makeStandard(palette.dark, 0.5, 0.5),
    accent: new THREE.MeshStandardMaterial({
      color: palette.accent, metalness: 0.35, roughness: 0.38,
      emissive: palette.accent, emissiveIntensity: 0.08,
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: palette.glass, metalness: 0, roughness: 0.05, transparent: true, opacity: 0.6,
      clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 2.2, depthWrite: false,
    }),
    flameOuter: new THREE.MeshBasicMaterial({
      color: palette.flame?.outer ?? 0xff5a14, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    }),
    flameInner: new THREE.MeshBasicMaterial({
      color: palette.flame?.inner ?? 0x8edbff, transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending,
      depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    }),
    redLight: new THREE.MeshBasicMaterial({ color: 0xff4237, toneMapped: false }),
    greenLight: new THREE.MeshBasicMaterial({ color: 0x52ff82, toneMapped: false }),
  };
}

function addGlbAfterburners(group, config, materials, palette) {
  const afterburners = [];
  for (const nozzle of config.nozzles) {
    const flameGroup = new THREE.Group();
    flameGroup.position.set(nozzle.x, nozzle.y, nozzle.z);
    const outerGeo = new THREE.ConeGeometry(nozzle.radius, nozzle.length, 14, 1, true);
    outerGeo.translate(0, nozzle.length / 2, 0);
    outerGeo.rotateX(Math.PI / 2);
    const outer = addMesh(flameGroup, outerGeo, materials.flameOuter);
    const innerGeo = new THREE.ConeGeometry(nozzle.radius * 0.56, nozzle.length * 0.68, 12, 1, true);
    innerGeo.translate(0, nozzle.length * 0.34, 0);
    innerGeo.rotateX(Math.PI / 2);
    const inner = addMesh(flameGroup, innerGeo, materials.flameInner);
    outer.renderOrder = 3;
    inner.renderOrder = 4;
    const vfx = addAfterburnerVfx(flameGroup, nozzle.radius, nozzle.length, palette.flame);
    group.add(flameGroup);
    afterburners.push({ group: flameGroup, outer, inner, ...vfx });
  }
  return afterburners;
}

function addGlbNavLights(group, config, materials) {
  const geo = new THREE.SphereGeometry(0.065, 8, 6);
  if (config.navLights?.red) {
    addMesh(group, geo, materials.redLight, { position: config.navLights.red });
  }
  if (config.navLights?.green) {
    addMesh(group, geo, materials.greenLight, { position: config.navLights.green });
  }
}

const AIRFRAME_MISSILE_MOUNTS = {
  df07: [
    [-5.55, -1.55, 2.5],
    [5.55, -1.55, 2.5],
    [-4.35, -1.78, 2.0],
    [4.35, -1.78, 2.0],
  ],
  f45a: [],
};

function createGlbJetModel({ variant, showMissiles, airframeKey, rocketPods = 0 }) {
  const config = GLB_AIRFRAMES[airframeKey];
  if (!config) return null;
  const template = jetTemplates[config.template];
  if (!template) return null;
  const palette = VARIANTS[variant] || VARIANTS.player;
  const materials = createGlbMaterials(palette);
  if (config.glassOpacity != null) materials.glass.opacity = config.glassOpacity;
  const group = new THREE.Group();
  group.name = `${variant}-jet`;
  const root = template.clone(true);
  root.rotation.y = config.rotationY;
  root.scale.setScalar(config.scale);
  root.position.set(config.position[0], config.position[1], config.position[2]);

  root.traverse((object) => {
    if (!object.isMesh) return;
    object.geometry = object.geometry.clone();
    const resolve = (material) => config.resolveMaterial(object.name, material?.name || '', materials);
    if (Array.isArray(object.material)) object.material = object.material.map(resolve);
    else if (object.material) object.material = resolve(object.material);
    object.castShadow = true;
    object.receiveShadow = true;
  });
  group.add(root);

  const details = airframeKey === 'f45a'
    ? addF45ADetails(group, config, materials, rocketPods, palette, variant)
    : { gunMuzzle: null, rocketPods: [] };
  if (airframeKey === 'df07') addPilotFigure(group, materials, { y: 0.3, z: -4.95, scale: 1.15 });

  const afterburners = addGlbAfterburners(group, config, materials, palette);
  addGlbNavLights(group, config, materials);
  const axes = createAxesGroup(config.axesLength);
  group.add(axes);

  const missiles = [];
  if (showMissiles) {
    for (const mount of AIRFRAME_MISSILE_MOUNTS[airframeKey] || []) {
      const missile = createMissileModel({ accentColor: palette.accent });
      missile.position.set(...mount);
      group.add(missile);
      missiles.push(missile);
      if (airframeKey === 'df07') {
        const pylon = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.7, 0.9), materials.dark);
        pylon.position.set(mount[0], mount[1] + 0.49, mount[2]);
        pylon.castShadow = true;
        const rail = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 1.85), materials.dark);
        rail.position.set(mount[0], mount[1] + 0.19, mount[2]);
        rail.castShadow = true;
        group.add(pylon, rail);
      }
    }
  }

  return {
    group, variant, palette, materials, airframe: airframeKey,
    modelRoot: root, afterburners, elevators: [], ailerons: [], missiles,
    gunMuzzle: details.gunMuzzle, rocketPods: details.rocketPods, externalGun: details.externalGun,
    canopy: null, fins: [], axes, cockpitOffset: config.cockpitOffset,
  };
}

export function createJetModel({
  variant = 'player', showMissiles = true, aircraft = null, rocketPods = 0,
} = {}) {
  const airframeKey = aircraft || VARIANT_AIRFRAME[variant] || 'f45a';
  if (GLB_AIRFRAMES[airframeKey]) {
    const model = createGlbJetModel({ variant, showMissiles, airframeKey, rocketPods });
    if (model) return model;
  }
  return createProceduralJetModel({ variant, showMissiles });
}

function makeAxisLabelTexture(text, color) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 96, 96);
  ctx.font = '700 64px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = `#${new THREE.Color(color).getHexString()}`;
  ctx.fillText(text, 48, 52);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function createAxesGroup(length = 26) {
  const group = new THREE.Group();
  group.name = 'world-axes';
  group.visible = false;
  const axes = [
    { dir: new THREE.Vector3(1, 0, 0), color: 0xff5f5f, label: 'X' },
    { dir: new THREE.Vector3(0, 1, 0), color: 0x68ff8d, label: 'Y' },
    { dir: new THREE.Vector3(0, 0, 1), color: 0x64b2ff, label: 'Z' },
  ];
  for (const axis of axes) {
    const arrow = new THREE.ArrowHelper(axis.dir, new THREE.Vector3(), length, axis.color, length * 0.17, length * 0.075);
    arrow.line.material.depthTest = false;
    arrow.cone.material.depthTest = false;
    arrow.line.renderOrder = 30;
    arrow.cone.renderOrder = 30;
    group.add(arrow);
    const labelMat = new THREE.SpriteMaterial({
      map: makeAxisLabelTexture(axis.label, axis.color), transparent: true, depthTest: false,
      depthWrite: false, toneMapped: false,
    });
    const label = new THREE.Sprite(labelMat);
    label.position.copy(axis.dir).multiplyScalar(length * 1.1);
    label.scale.setScalar(length * 0.1);
    label.renderOrder = 31;
    group.add(label);
  }
  return group;
}

export function animateJetModel(parts, state, time) {
  const { throttle = 0, afterburner = false, maxAfterburner = false, pitch = 0, roll = 0 } = state || {};
  const ab = afterburner ? 1 : 0;
  const boost = afterburner ? 1 + (maxAfterburner ? 0.18 : 0) : 0;
  const base = 0.22 + throttle * 0.52 + boost * 1.18;
  parts.afterburners.forEach((flame, index) => {
    const flicker = 0.92 + 0.06 * Math.sin(time * 43 + index * 2.4) + 0.04 * Math.sin(time * 71 + index * 1.1);
    const visible = throttle > 0.08;
    flame.outer.visible = visible;
    flame.inner.visible = visible;
    flame.outer.scale.set(1 + boost * 0.18, 1 + boost * 0.18, Math.max(0.05, base * 0.9 * flicker));
    flame.inner.scale.set(1, 1, Math.max(0.05, base * 0.66 * flicker));
    flame.outer.material.opacity = 0.08 + throttle * 0.2 + boost * 0.3;
    flame.inner.material.opacity = 0.16 + throttle * 0.3 + boost * 0.1;
    if (flame.glow) {
      flame.glow.visible = ab > 0.02;
      flame.glow.scale.setScalar(flame.glowScale * (0.8 + 0.55 * boost) * (0.94 + 0.06 * Math.sin(time * 51 + index)));
      flame.glow.material.opacity = boost * 0.72;
    }
    if (flame.diamonds) {
      const pulse = 0.9 + 0.1 * Math.sin(time * 37 + index * 1.9);
      for (const diamond of flame.diamonds) {
        diamond.visible = ab > 0.08;
        diamond.scale.set(1, 1, (1.5 + 0.7 * ab) * pulse);
        diamond.material.opacity = ab * (0.55 + 0.25 * pulse);
      }
    }
  });
  const bank = pitch * -0.25;
  for (const elevator of parts.elevators) elevator.rotation.x = bank;
  for (let i = 0; i < parts.ailerons.length; i++) {
    const sign = i === 0 ? 1 : -1;
    parts.ailerons[i].rotation.x = roll * sign * 0.36;
  }
}

export function setJetFlamePalette(parts, palette) {
  if (!parts?.afterburners?.length || !palette) return;
  const white = new THREE.Color(0xffffff);
  const outer = new THREE.Color(palette.outer ?? 0x58c8ff);
  const inner = new THREE.Color(palette.inner ?? outer.clone().lerp(white, 0.78));
  const glow = new THREE.Color(palette.glow ?? outer.clone().lerp(white, 0.2));
  const core = new THREE.Color(palette.core ?? outer.clone().lerp(white, 0.94));
  for (const flame of parts.afterburners) {
    flame.outer?.material?.color?.copy(outer);
    flame.inner?.material?.color?.copy(inner);
    flame.glow?.material?.color?.copy(glow);
    if (flame.diamonds) for (const diamond of flame.diamonds) diamond.material?.color?.copy(core);
  }
}

export function setJetVisible(parts, visible) {
  parts.group.visible = visible;
}

export function createMissileModel({ flame = false, accentColor = null } = {}) {
  const group = new THREE.Group();
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xd6dbe0, metalness: 0.45, roughness: 0.38 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x3a3f45, metalness: 0.6, roughness: 0.4 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentColor ?? 0xd9a33c, metalness: 0.3, roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 2.2, 10), bodyMat);
  body.rotation.x = Math.PI / 2;
  body.castShadow = true;
  group.add(body);

  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.5, 10), darkMat);
  nose.rotation.x = -Math.PI / 2;
  nose.position.z = -1.35;
  group.add(nose);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.145, 0.16, 10), accentMat);
  band.rotation.x = Math.PI / 2;
  band.position.z = -0.6;
  group.add(band);

  const finH = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.025, 0.45), darkMat);
  finH.position.z = 0.86;
  group.add(finH);
  const finV = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.72, 0.45), darkMat);
  finV.position.z = 0.86;
  group.add(finV);

  let flameMesh = null;
  let flameMat = null;
  if (flame) {
    flameMat = new THREE.MeshBasicMaterial({
      color: 0xffb04a, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
    });
    const geo = new THREE.ConeGeometry(0.14, 1.15, 8, 1, true);
    geo.translate(0, 0.575, 0);
    geo.rotateX(Math.PI / 2);
    flameMesh = new THREE.Mesh(geo, flameMat);
    flameMesh.position.z = 1.15;
    flameMesh.renderOrder = 3;
    group.add(flameMesh);
  }

  group.userData.flame = flameMesh;
  group.userData.flameMat = flameMat;
  return group;
}

export function createRocketModel() {
  const group = createMissileModel({ flame: true, accentColor: 0xd94a35 });
  group.scale.setScalar(0.82);
  return group;
}

export function createFlareModel() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 6),
    new THREE.MeshBasicMaterial({ color: 0xfff3c4, toneMapped: false }),
  );
  group.add(core);
  return group;
}

export function disposeModel(object) {
  object.traverse((child) => {
    if (child.geometry) child.geometry.dispose();
    if (child.material) {
      if (Array.isArray(child.material)) child.material.forEach((m) => m.dispose());
      else child.material.dispose();
    }
  });
}
