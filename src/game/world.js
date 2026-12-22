import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { clamp, lerp, smoothstep, randRange, randInt, pick } from './math.js';
import { SITES } from './constants.js';

export const WORLD_SIZE = 30000;
const HALF = WORLD_SIZE / 2;
const BASE_SITE = SITES.find((s) => s.key === 'base');
const CITY_SITE = SITES.find((s) => s.key === 'city');

function hash2(ix, iz) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function valueNoise(x, z) {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = x - ix;
  const fz = z - iz;
  const u = fx * fx * (3 - 2 * fx);
  const v = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz);
  const b = hash2(ix + 1, iz);
  const c = hash2(ix, iz + 1);
  const d = hash2(ix + 1, iz + 1);
  return lerp(lerp(a, b, u), lerp(c, d, u), v);
}

function fbm(x, z, octaves = 4) {
  let amp = 0.5;
  let freq = 1;
  let sum = 0;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.03;
  }
  return sum / norm;
}

export function terrainHeight(x, z) {
  let h = 48 + fbm(x * 0.00055 + 11.3, z * 0.00055 - 4.1, 4) * 112;
  h += (fbm(x * 0.0023 + 3.2, z * 0.0023 + 8.7, 3) - 0.5) * 24;
  h += (fbm(x * 0.0011 + 21.3, z * 0.0011 + 4.8, 3) - 0.5) * 46;

  const north = smoothstep(2400, 9800, -z);
  const sides = smoothstep(7900, 11800, Math.abs(x));
  const mountain = Math.max(north, sides);
  if (mountain > 0) {
    const ridge = fbm(x * 0.00042 + 7.7, z * 0.00042 - 2.4, 5);
    h += Math.pow(mountain, 1.65) * Math.pow(ridge, 1.35) * 1350;
    h += Math.pow(mountain, 2.0) * fbm(x * 0.00135 + 1.1, z * 0.00135 + 5.6, 3) * 240;
  }

  h -= smoothstep(7000, 10200, z) * 190;
  h -= smoothstep(9000, 11800, x) * 85;

  for (const site of SITES) {
    const d = Math.hypot(x - site.x, z - site.z);
    if (d < site.radius + site.feather) {
      const w = 1 - smoothstep(site.radius, site.radius + site.feather, d);
      h = lerp(h, site.height, w);
    }
  }
  return h;
}

export function makeEnvironmentTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#24507e');
  grad.addColorStop(0.34, '#6f97b8');
  grad.addColorStop(0.49, '#c3d5dd');
  grad.addColorStop(0.52, '#c6cdc2');
  grad.addColorStop(0.68, '#7b8170');
  grad.addColorStop(1.0, '#343a2c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  const sun = ctx.createRadialGradient(360, 88, 2, 360, 88, 120);
  sun.addColorStop(0, 'rgba(255,246,214,0.95)');
  sun.addColorStop(0.25, 'rgba(255,230,180,0.45)');
  sun.addColorStop(1, 'rgba(255,230,180,0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, 512, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeTerrainDetailTexture() {
  const size = 128;
  const data = new Uint8Array(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = valueNoise(x * 0.11, y * 0.11) * 0.55 + valueNoise(x * 0.43 + 9, y * 0.43 + 3) * 0.45;
      const v = Math.floor((0.77 + n * 0.23) * 255);
      const i = (y * size + x) * 4;
      data[i] = v;
      data[i + 1] = v;
      data[i + 2] = v;
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(200, 200);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

function makeWaterNormalTexture() {
  const size = 192;
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      height[y * size + x] =
        fbm(x * 0.055, y * 0.055, 3) * 0.65 + fbm(x * 0.17 + 20, y * 0.17 + 7, 2) * 0.35;
    }
  }
  const data = new Uint8Array(size * size * 4);
  const strength = 5.5;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const l = height[y * size + ((x - 1 + size) % size)];
      const r = height[y * size + ((x + 1) % size)];
      const u = height[((y - 1 + size) % size) * size + x];
      const d = height[((y + 1) % size) * size + x];
      let nx = (l - r) * strength;
      let ny = (u - d) * strength;
      let nz = 1;
      const len = Math.hypot(nx, ny, nz);
      nx /= len; ny /= len; nz /= len;
      const i = (y * size + x) * 4;
      data[i] = Math.floor((nx * 0.5 + 0.5) * 255);
      data[i + 1] = Math.floor((ny * 0.5 + 0.5) * 255);
      data[i + 2] = Math.floor((nz * 0.5 + 0.5) * 255);
      data[i + 3] = 255;
    }
  }
  const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(110, 110);
  tex.needsUpdate = true;
  return tex;
}

function makeCloudTexture() {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 26; i++) {
    const r = randRange(22, 68);
    const x = 128 + randRange(-62, 62);
    const y = 132 + randRange(-38, 36);
    const g = ctx.createRadialGradient(x, y, 2, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.18)');
    g.addColorStop(0.55, 'rgba(255,255,255,0.09)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeFacadeTexture({ rows, cols, wall, frame, glass, seed = 1 }) {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = frame;
  const mx = 10;
  const my = 10;
  ctx.fillRect(0, 0, size, my);
  ctx.fillRect(0, size - my, size, my);
  const cellW = (size - mx * 2) / cols;
  const cellH = (size - my * 2) / rows;
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = mx + c * cellW;
      const y = my + r * cellH;
      ctx.fillStyle = '#1a2229';
      ctx.fillRect(x + cellW * 0.18, y + cellH * 0.2, cellW * 0.64, cellH * 0.5);
      const lit = valueNoise(c * 7.1 + seed, r * 5.7 - seed);
      ctx.fillStyle = lit > 0.82 ? '#c9d3d2' : glass;
      ctx.fillRect(x + cellW * 0.22, y + cellH * 0.25, cellW * 0.56, cellH * 0.38);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(x + cellW * 0.22, y + cellH * 0.25, cellW * 0.56, cellH * 0.08);
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makeRunwayTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 2048;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#24292d';
  ctx.fillRect(0, 0, 256, 2048);
  for (let i = 0; i < 9000; i++) {
    ctx.fillStyle = `rgba(255,255,255,${randRange(0.012, 0.045)})`;
    ctx.fillRect(randRange(0, 256), randRange(0, 2048), randRange(1, 3), randRange(1, 3));
  }
  ctx.fillStyle = '#d6d8d5';
  ctx.fillRect(18, 20, 7, 2008);
  ctx.fillRect(231, 20, 7, 2008);
  ctx.fillRect(30, 20, 196, 8);
  ctx.fillRect(30, 2020, 196, 8);
  for (let y = 100; y < 2000; y += 118) {
    ctx.fillRect(124, y, 8, 66);
  }
  // Threshold piano keys
  for (let i = 0; i < 8; i++) {
    ctx.fillRect(36 + i * 24, 40, 12, 90);
    ctx.fillRect(36 + i * 24, 1918, 12, 90);
  }
  // Runway designators
  ctx.save();
  ctx.translate(128, 250);
  ctx.fillStyle = '#e4e5e2';
  ctx.font = '700 96px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('18', 0, 0);
  ctx.restore();
  ctx.save();
  ctx.translate(128, 1798);
  ctx.rotate(Math.PI);
  ctx.fillStyle = '#e4e5e2';
  ctx.font = '700 96px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('36', 0, 0);
  ctx.restore();
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function createRibbon(samples, width, material, yOffset = 0.6) {
  const positions = [];
  const uvs = [];
  const indices = [];
  for (let i = 0; i < samples.length; i++) {
    const p = samples[i];
    const prev = samples[Math.max(0, i - 1)];
    const next = samples[Math.min(samples.length - 1, i + 1)];
    const tx = next.x - prev.x;
    const tz = next.z - prev.z;
    const len = Math.hypot(tx, tz) || 1;
    const nx = -tz / len;
    const nz = tx / len;
    const half = width / 2;
    const y = terrainHeight(p.x, p.z) + yOffset;
    positions.push(p.x + nx * half, y, p.z + nz * half);
    positions.push(p.x - nx * half, y, p.z - nz * half);
    uvs.push(0, i / (samples.length - 1), 1, i / (samples.length - 1));
    if (i < samples.length - 1) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return mesh;
}

export function createWorld(renderer) {
  const scene = new THREE.Scene();
  const fogColor = new THREE.Color(0xa7bfce);
  scene.fog = new THREE.FogExp2(fogColor, 0.000074);
  scene.background = fogColor;

  const sunElevation = 33;
  const sunAzimuth = 138;
  const sunDir = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(90 - sunElevation),
    THREE.MathUtils.degToRad(sunAzimuth),
  );

  // Sky
  const sky = new Sky();
  sky.scale.setScalar(30000);
  const skyUniforms = sky.material.uniforms;
  skyUniforms.turbidity.value = 4.2;
  skyUniforms.rayleigh.value = 1.6;
  skyUniforms.mieCoefficient.value = 0.0035;
  skyUniforms.mieDirectionalG.value = 0.8;
  skyUniforms.sunPosition.value.copy(sunDir);
  scene.add(sky);

  scene.environment = makeEnvironmentTexture();
  scene.environmentIntensity = 0.55;

  const hemi = new THREE.HemisphereLight(0xb9d5ff, 0x4d4431, 0.65);
  scene.add(hemi);
  const sun = new THREE.DirectionalLight(0xffebc8, 2.35);
  sun.position.copy(sunDir).multiplyScalar(5000);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 200;
  sun.shadow.camera.far = 9000;
  sun.shadow.camera.left = -1650;
  sun.shadow.camera.right = 1650;
  sun.shadow.camera.top = 1650;
  sun.shadow.camera.bottom = -1650;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 1.2;
  scene.add(sun);
  scene.add(sun.target);

  // Terrain
  const segments = 288;
  const terrainGeometry = new THREE.PlaneGeometry(WORLD_SIZE, WORLD_SIZE, segments, segments);
  terrainGeometry.rotateX(-Math.PI / 2);
  const tPos = terrainGeometry.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    tPos.setY(i, terrainHeight(tPos.getX(i), tPos.getZ(i)));
  }
  tPos.needsUpdate = true;
  terrainGeometry.computeVertexNormals();
  const tNormals = terrainGeometry.attributes.normal;
  const colors = new Float32Array(tPos.count * 3);
  const cLow = new THREE.Color(0x44522f);
  const cDry = new THREE.Color(0x736a4b);
  const cRock = new THREE.Color(0x5d584f);
  const cSand = new THREE.Color(0x93825f);
  const cSnow = new THREE.Color(0xeef3f6);
  const cForest = new THREE.Color(0x2e3d24);
  const tmpColor = new THREE.Color();
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const h = tPos.getY(i);
    const ny = tNormals.getY(i);
    const slope = Math.sqrt(Math.max(0, 1 - ny * ny));
    const n = valueNoise(x * 0.0032 + 200, z * 0.0032 - 100);
    tmpColor.copy(cLow).lerp(cDry, smoothstep(0.28, 0.75, n));
    tmpColor.lerp(cRock, clamp(smoothstep(0.24, 0.6, slope) * 0.85 + smoothstep(300, 620, h) * 0.35, 0, 1));
    const forestPatch = smoothstep(0.55, 0.78, valueNoise(x * 0.0048 + 9, z * 0.0048 - 3)) * smoothstep(12, 70, h) * 0.34;
    tmpColor.lerp(cForest, forestPatch);
    if (h < 18) tmpColor.lerp(cSand, 1 - smoothstep(2, 18, h));
    const snow = smoothstep(700, 1000, h + n * 150) * clamp(smoothstep(0.4, 0.78, ny), 0, 1);
    tmpColor.lerp(cSnow, snow);
    const shade = 0.86 + valueNoise(x * 0.016 + 40, z * 0.016 - 30) * 0.22;
    tmpColor.multiplyScalar(shade);
    colors[i * 3] = tmpColor.r;
    colors[i * 3 + 1] = tmpColor.g;
    colors[i * 3 + 2] = tmpColor.b;
  }
  terrainGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const terrainDetail = makeTerrainDetailTexture();
  terrainDetail.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const terrainMaterial = new THREE.MeshStandardMaterial({
    vertexColors: true,
    map: terrainDetail,
    roughness: 0.97,
    metalness: 0.0,
    envMapIntensity: 0.35,
  });
  const terrain = new THREE.Mesh(terrainGeometry, terrainMaterial);
  terrain.receiveShadow = true;
  terrain.name = 'terrain';
  scene.add(terrain);

  // Sea
  const waterNormal = makeWaterNormalTexture();
  waterNormal.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: 0x0e374c,
    roughness: 0.38,
    metalness: 0.32,
    envMapIntensity: 0.9,
    normalMap: waterNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
  });
  const water = new THREE.Mesh(new THREE.PlaneGeometry(60000, 60000, 1, 1), waterMaterial);
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.35;
  water.receiveShadow = false;
  water.name = 'water';
  scene.add(water);

  const colliders = [];

  // Base roads
  const roadPoints = [
    [80, 5260], [250, 4680], [430, 3960], [200, 3120], [-140, 2320],
    [-250, 1500], [-60, 620], [-420, -260], [-900, -980], [-1280, -1600], [-1650, -2020],
  ].map(([x, z]) => new THREE.Vector3(x, 0, z));
  const roadCurve = new THREE.CatmullRomCurve3(roadPoints, false, 'catmullrom', 0.35);
  const roadSamples = roadCurve.getPoints(260).map((p) => ({ x: p.x, z: p.z }));
  const roadMaterial = new THREE.MeshStandardMaterial({ color: 0x3a3c3e, roughness: 0.95, metalness: 0.02 });
  scene.add(createRibbon(roadSamples, 15, roadMaterial, 0.82));
  const roadCenterMaterial = new THREE.MeshStandardMaterial({ color: 0xcfc394, roughness: 0.9 });
  scene.add(createRibbon(roadSamples, 0.55, roadCenterMaterial, 0.87));

  // Airbase
  const baseY = BASE_SITE.height;
  const concrete = new THREE.MeshStandardMaterial({ color: 0x9a9b96, roughness: 0.9, metalness: 0.04 });
  const concreteDark = new THREE.MeshStandardMaterial({ color: 0x4b4d50, roughness: 0.92 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x3f4347, roughness: 0.85 });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0x1d3d52, roughness: 0.15, metalness: 0.6, envMapIntensity: 1.2,
  });
  const apronMat = new THREE.MeshStandardMaterial({ color: 0x3a3e41, roughness: 0.94 });
  const runway = new THREE.Mesh(
    new THREE.PlaneGeometry(64, 1500),
    new THREE.MeshStandardMaterial({
      map: makeRunwayTexture(), roughness: 0.92, metalness: 0.02,
      polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
    }),
  );
  runway.rotation.x = -Math.PI / 2;
  runway.position.set(0, baseY + 0.17, 5400);
  runway.receiveShadow = true;
  scene.add(runway);
  const apronWest = new THREE.Mesh(new THREE.PlaneGeometry(210, 390), apronMat);
  apronWest.rotation.x = -Math.PI / 2;
  apronWest.position.set(-128, baseY + 0.15, 4960);
  apronWest.receiveShadow = true;
  scene.add(apronWest);
  const apronEast = new THREE.Mesh(new THREE.PlaneGeometry(280, 430), apronMat);
  apronEast.rotation.x = -Math.PI / 2;
  apronEast.position.set(258, baseY + 0.15, 4930);
  apronEast.receiveShadow = true;
  scene.add(apronEast);
  const taxiway = new THREE.Mesh(new THREE.PlaneGeometry(230, 28), apronMat);
  taxiway.rotation.x = -Math.PI / 2;
  taxiway.position.set(130, baseY + 0.16, 4860);
  taxiway.receiveShadow = true;
  scene.add(taxiway);

  function addHangar(x, z, width, height, depth) {
    const body = new THREE.Mesh(new THREE.BoxGeometry(width, height, depth), concrete);
    body.position.set(x, baseY + height / 2, z);
    body.castShadow = true;
    body.receiveShadow = true;
    scene.add(body);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(width + 2, 1.2, depth + 2), roofMat);
    roof.position.set(x, baseY + height + 0.6, z);
    roof.castShadow = true;
    scene.add(roof);
    const door = new THREE.Mesh(new THREE.PlaneGeometry(depth - 9, height - 4), concreteDark);
    door.rotation.y = Math.PI / 2;
    door.position.set(x + width / 2 + 0.06, baseY + (height - 4) / 2 + 0.2, z);
    scene.add(door);
    for (let i = -1; i <= 1; i++) {
      const seam = new THREE.Mesh(new THREE.BoxGeometry(0.12, height - 4, 0.25), roofMat);
      seam.position.set(x + width / 2 + 0.1, baseY + (height - 4) / 2 + 0.2, z + i * (depth - 8) / 3);
      scene.add(seam);
    }
    colliders.push({
      minX: x - width / 2, maxX: x + width / 2, minZ: z - depth / 2, maxZ: z + depth / 2,
      top: baseY + height + 1.2,
    });
  }
  addHangar(-155, 4900, 58, 17, 38);
  addHangar(-155, 4998, 58, 17, 38);
  addHangar(-155, 5096, 58, 17, 38);

  // Control tower
  const towerBase = new THREE.Mesh(new THREE.CylinderGeometry(5.4, 6.4, 24, 16), concrete);
  towerBase.position.set(160, baseY + 12, 5350);
  towerBase.castShadow = true;
  towerBase.receiveShadow = true;
  scene.add(towerBase);
  const towerCab = new THREE.Mesh(new THREE.CylinderGeometry(8.2, 6.6, 5.6, 16), glassMat);
  towerCab.position.set(160, baseY + 27, 5350);
  towerCab.castShadow = true;
  scene.add(towerCab);
  const towerRoof = new THREE.Mesh(new THREE.CylinderGeometry(8.8, 8.8, 1.0, 16), roofMat);
  towerRoof.position.set(160, baseY + 30.5, 5350);
  scene.add(towerRoof);
  const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 9, 6), roofMat);
  antenna.position.set(160, baseY + 35.5, 5350);
  scene.add(antenna);
  colliders.push({ minX: 150, maxX: 170, minZ: 5340, maxZ: 5360, top: baseY + 40 });

  // Fuel tanks
  for (let i = 0; i < 3; i++) {
    const tank = new THREE.Mesh(
      new THREE.CylinderGeometry(7.2, 7.2, 12, 20),
      new THREE.MeshStandardMaterial({ color: 0xc8c7bd, roughness: 0.55, metalness: 0.35 }),
    );
    tank.position.set(-230 + i * 20, baseY + 6, 5880);
    tank.castShadow = true;
    tank.receiveShadow = true;
    scene.add(tank);
    colliders.push({
      minX: -237 + i * 20, maxX: -223 + i * 20, minZ: 5873, maxZ: 5887, top: baseY + 12.5,
    });
  }

  // Shipping containers
  const containerGeo = new THREE.BoxGeometry(6.1, 2.6, 2.45);
  const containerMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.75, metalness: 0.25 });
  const containerColors = [0x35587d, 0x7c4b37, 0x666b6f, 0x405b46, 0x8b7b4d, 0x764f58];
  const containers = new THREE.InstancedMesh(containerGeo, containerMat, 46);
  containers.castShadow = true;
  containers.receiveShadow = true;
  const dummy = new THREE.Object3D();
  const cIdx = (seed) => {
    for (let i = 0; i < 46; i++) {
      const row = i % 5;
      const col = Math.floor(i / 5);
      const x = 155 + row * 24 + randRange(-4, 4);
      const z = 4720 + col * 13 + randRange(-2, 2);
      const stack = i > 35 ? 1 : 0;
      dummy.position.set(x, baseY + 1.3 + stack * 2.62, z);
      dummy.rotation.set(0, col % 2 === 0 ? Math.PI / 2 : 0, 0);
      dummy.scale.set(1, 1, 1);
      dummy.updateMatrix();
      containers.setMatrixAt(i, dummy.matrix);
      containers.setColorAt(i, new THREE.Color(pick(containerColors)).multiplyScalar(0.85 + (seed(i) * 0.2)));
    }
  };
  cIdx((i) => ((i * 37) % 100) / 100);
  containers.instanceMatrix.needsUpdate = true;
  if (containers.instanceColor) containers.instanceColor.needsUpdate = true;
  scene.add(containers);

  // City
  const cityCenter = new THREE.Vector2(CITY_SITE.x, CITY_SITE.z);
  const lowFacade = makeFacadeTexture({
    rows: 5, cols: 5, wall: '#a9a297', frame: '#8b857b', glass: '#2a3a43', seed: 2.1,
  });
  const highFacade = makeFacadeTexture({
    rows: 16, cols: 8, wall: '#7f8b94', frame: '#66727b', glass: '#182b38', seed: 5.7,
  });
  const lowMat = new THREE.MeshStandardMaterial({ map: lowFacade, roughness: 0.85, metalness: 0.05, color: 0xffffff });
  const highMat = new THREE.MeshStandardMaterial({ map: highFacade, roughness: 0.7, metalness: 0.15, color: 0xffffff });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const lowBuildings = [];
  const highBuildings = [];
  for (let i = -3; i <= 3; i++) {
    for (let j = -3; j <= 3; j++) {
      if (i === -3 && j === -3) continue;
      const x = cityCenter.x + i * 82 + randRange(-9, 9);
      const z = cityCenter.y + j * 82 + randRange(-9, 9);
      const dist = Math.hypot(x - cityCenter.x, z - cityCenter.y);
      if ((i === 0 && j === 0) || (i === 1 && j === -1)) {
        const h = randRange(95, 132);
        highBuildings.push({ x, z, w: randRange(26, 34), h, d: randRange(26, 34) });
      } else if (dist < 260) {
        highBuildings.push({ x, z, w: randRange(24, 32), h: randRange(62, 96), d: randRange(24, 32) });
      } else if (dist < 540) {
        lowBuildings.push({
          x, z, w: randRange(30, 41), h: randRange(24, 54), d: randRange(30, 41),
        });
      } else if (Math.random() < 0.7) {
        lowBuildings.push({
          x, z, w: randRange(26, 38), h: randRange(14, 26), d: randRange(26, 38),
        });
      }
    }
  }

  function buildInstances(list, material) {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(boxGeo, material, list.length);
    mesh.castShadow = false;
    mesh.receiveShadow = true;
    list.forEach((b, index) => {
      dummy.position.set(b.x, CITY_SITE.height + b.h / 2 - 0.2, b.z);
      dummy.rotation.set(0, 0, 0);
      dummy.scale.set(b.w, b.h, b.d);
      dummy.updateMatrix();
      mesh.setMatrixAt(index, dummy.matrix);
      const tint = 0.78 + Math.random() * 0.16;
      mesh.setColorAt(index, new THREE.Color(tint, tint, tint * (0.96 + Math.random() * 0.06)));
      colliders.push({
        minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2,
        top: CITY_SITE.height + b.h,
      });
    });
    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
  }
  buildInstances(lowBuildings, lowMat);
  buildInstances(highBuildings, highMat);

  // City street grid
  for (let i = -3; i <= 2; i++) {
    const offset = (i + 0.5) * 82;
    const ns = new THREE.Mesh(new THREE.PlaneGeometry(9, 620), roadMaterial);
    ns.rotation.x = -Math.PI / 2;
    ns.position.set(CITY_SITE.x + offset, CITY_SITE.height + 0.12, CITY_SITE.z);
    ns.receiveShadow = true;
    scene.add(ns);
    const ew = new THREE.Mesh(new THREE.PlaneGeometry(620, 9), roadMaterial);
    ew.rotation.x = -Math.PI / 2;
    ew.position.set(CITY_SITE.x, CITY_SITE.height + 0.12, CITY_SITE.z + offset);
    ew.receiveShadow = true;
    scene.add(ew);
  }

  // Trees
  const treeCandidates = 2800;
  const treeSpecs = [];
  const maxTreeAttempts = treeCandidates * 3;
  for (let i = 0; i < maxTreeAttempts && treeSpecs.length < treeCandidates; i++) {
    const x = randRange(-HALF + 250, HALF - 250);
    const z = randRange(-HALF + 250, HALF - 250);
    if (fbm(x * 0.0018 + 13, z * 0.0018 - 7, 3) < 0.47) continue;
    const y = terrainHeight(x, z);
    if (y < 12 || y > 610) continue;
    const sx = terrainHeight(x + 26, z) - terrainHeight(x - 26, z);
    const sz = terrainHeight(x, z + 26) - terrainHeight(x, z - 26);
    if (Math.hypot(sx, sz) > 40) continue;
    if (Math.hypot(x - BASE_SITE.x, z - BASE_SITE.z) < 1950) continue;
    if (Math.hypot(x - CITY_SITE.x, z - CITY_SITE.z) < 1250) continue;
    let blocked = false;
    for (const site of SITES) {
      if (site.key === 'base' || site.key === 'city') continue;
      if (Math.hypot(x - site.x, z - site.z) < (site.key === 'radar' ? 780 : 520)) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    for (let r = 0; r < roadSamples.length; r += 3) {
      if (Math.abs(roadSamples[r].x - x) < 24 && Math.abs(roadSamples[r].z - z) < 24) {
        blocked = true;
        break;
      }
    }
    if (blocked) continue;
    treeSpecs.push({ x, y, z, scale: randRange(0.65, 1.65), rot: randRange(0, Math.PI * 2) });
  }

  const trunkGeo = new THREE.CylinderGeometry(0.3, 0.42, 3, 5);
  trunkGeo.translate(0, 1.5, 0);
  const foliageGeo = new THREE.ConeGeometry(2.4, 7.6, 6);
  foliageGeo.translate(0, 6.2, 0);
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x3d3024, roughness: 0.98 });
  const foliageMat = new THREE.MeshStandardMaterial({ color: 0x344b2e, roughness: 0.96 });
  const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, treeSpecs.length);
  const foliage = new THREE.InstancedMesh(foliageGeo, foliageMat, treeSpecs.length);
  treeSpecs.forEach((t, index) => {
    dummy.position.set(t.x, t.y - 0.2, t.z);
    dummy.rotation.set(0, t.rot, 0);
    dummy.scale.setScalar(t.scale);
    dummy.updateMatrix();
    trunks.setMatrixAt(index, dummy.matrix);
    foliage.setMatrixAt(index, dummy.matrix);
    const green = new THREE.Color().setHSL(0.27 + Math.random() * 0.06, 0.26 + Math.random() * 0.18, 0.22 + Math.random() * 0.12);
    foliage.setColorAt(index, green);
  });
  trunks.instanceMatrix.needsUpdate = true;
  foliage.instanceMatrix.needsUpdate = true;
  if (foliage.instanceColor) foliage.instanceColor.needsUpdate = true;
  trunks.receiveShadow = false;
  foliage.receiveShadow = true;
  scene.add(trunks);
  scene.add(foliage);

  // Rocks on the mountains
  const rockSpecs = [];
  for (let i = 0; i < 1800 && rockSpecs.length < 360; i++) {
    const x = randRange(-HALF, HALF);
    const z = randRange(-HALF, HALF);
    const y = terrainHeight(x, z);
    if (y < 280) continue;
    if (Math.hypot(x - CITY_SITE.x, z - CITY_SITE.z) < 1400) continue;
    rockSpecs.push({ x, y, z, scale: randRange(2.5, 11), rot: randRange(0, Math.PI * 2) });
  }
  const rockGeo = new THREE.DodecahedronGeometry(1, 0);
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x77726b, roughness: 0.95 });
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, rockSpecs.length);
  rockSpecs.forEach((r, index) => {
    dummy.position.set(r.x, r.y + r.scale * 0.25, r.z);
    dummy.rotation.set(Math.random() * 2, r.rot, Math.random() * 2);
    dummy.scale.setScalar(r.scale);
    dummy.updateMatrix();
    rocks.setMatrixAt(index, dummy.matrix);
  });
  rocks.instanceMatrix.needsUpdate = true;
  scene.add(rocks);

  // Clouds
  const cloudTexture = makeCloudTexture();
  const cloudSprites = [];
  for (let c = 0; c < 20; c++) {
    const cx = randRange(-11000, 11000);
    const cz = randRange(-10000, 10000);
    const cy = randRange(1500, 2850);
    const blobs = randInt(2, 4);
    for (let b = 0; b < blobs; b++) {
      const mat = new THREE.SpriteMaterial({
        map: cloudTexture, transparent: true, depthWrite: false, fog: true,
        opacity: randRange(0.38, 0.68), color: 0xffffff, rotation: randRange(-0.3, 0.3),
      });
      const sprite = new THREE.Sprite(mat);
      sprite.position.set(cx + randRange(-320, 320), cy + randRange(-90, 90), cz + randRange(-280, 280));
      const s = randRange(1250, 2550);
      sprite.scale.set(s, s * randRange(0.42, 0.62), 1);
      sprite.userData.speed = randRange(3, 9);
      scene.add(sprite);
      cloudSprites.push(sprite);
    }
  }

  const starPositions = new Float32Array(1400 * 3);
  for (let i = 0; i < 1400; i++) {
    const theta = Math.random() * Math.PI * 2;
    const y = 0.04 + Math.random() * 0.96;
    const r = Math.sqrt(Math.max(0, 1 - y * y));
    const radius = 19000;
    starPositions[i * 3] = Math.cos(theta) * r * radius;
    starPositions[i * 3 + 1] = y * radius;
    starPositions[i * 3 + 2] = Math.sin(theta) * r * radius;
  }
  const starsGeometry = new THREE.BufferGeometry();
  starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const stars = new THREE.Points(starsGeometry, new THREE.PointsMaterial({
    color: 0xe7efff, size: 1.8, sizeAttenuation: false, transparent: true,
    opacity: 0.86, depthWrite: false, fog: false,
  }));
  stars.name = 'stars';
  stars.visible = false;
  stars.frustumCulled = false;
  scene.add(stars);

  const backdrop = new THREE.Group();
  backdrop.name = 'world-backdrop';
  for (const child of [...scene.children]) {
    if (child.isLight || child === sun.target) continue;
    backdrop.add(child);
  }
  scene.add(backdrop);

  const skyBackground = scene.background;
  const skyFog = scene.fog;
  const godBackground = new THREE.Color(0x080c0f);
  const setBackdropVisible = (visible) => {
    backdrop.visible = visible;
    scene.background = visible ? skyBackground : godBackground;
    scene.fog = visible ? skyFog : null;
  };

  const setTheme = (theme) => {
    if (!theme) return;
    const skyParams = theme.sky || {};
    skyUniforms.turbidity.value = skyParams.turbidity ?? 4.2;
    skyUniforms.rayleigh.value = skyParams.rayleigh ?? 1.6;
    skyUniforms.mieCoefficient.value = skyParams.mieCoefficient ?? 0.0035;
    skyUniforms.mieDirectionalG.value = skyParams.mieDirectionalG ?? 0.8;
    sunDir.setFromSphericalCoords(
      1,
      THREE.MathUtils.degToRad(90 - (skyParams.elevation ?? 33)),
      THREE.MathUtils.degToRad(skyParams.azimuth ?? 138),
    );
    skyUniforms.sunPosition.value.copy(sunDir);
    sun.position.copy(sunDir).multiplyScalar(5000);
    sun.color.set(theme.sun ?? '#ffebc8');
    sun.intensity = theme.sunIntensity ?? 2.35;
    hemi.color.set(theme.hemiSky ?? '#b9d5ff');
    hemi.groundColor.set(theme.hemiGround ?? '#4d4431');
    hemi.intensity = theme.hemiIntensity ?? 0.65;
    scene.environmentIntensity = theme.environmentIntensity ?? 0.55;
    skyBackground.set(theme.background ?? theme.fog ?? '#a7bfce');
    skyFog.color.set(theme.fog ?? theme.background ?? '#a7bfce');
    skyFog.density = theme.fogDensity ?? 0.000074;
    sky.visible = theme.showSky !== false;
    stars.visible = theme.showStars === true;
    if (backdrop.visible) scene.background = skyBackground;
    scene.fog = backdrop.visible ? skyFog : null;
  };

  const setColors = ({ terrain: terrainColor, water: waterColor, cloud: cloudColor } = {}) => {
    if (terrainColor) terrainMaterial.color.set(terrainColor);
    if (waterColor) waterMaterial.color.set(waterColor);
    if (cloudColor) for (const sprite of cloudSprites) sprite.material.color.set(cloudColor);
  };

  const setGodBackground = (color) => {
    godBackground.set(color);
    if (!backdrop.visible) scene.background = godBackground;
  };

  const update = (dt, focusPosition) => {
    waterNormal.offset.x += dt * 0.0025;
    waterNormal.offset.y += dt * 0.0012;
    for (const sprite of cloudSprites) {
      sprite.position.x += sprite.userData.speed * dt;
      if (sprite.position.x > HALF + 2000) sprite.position.x = -HALF - 2000;
    }
    if (focusPosition) {
      sun.target.position.copy(focusPosition);
      sun.position.copy(focusPosition).addScaledVector(sunDir, 5000);
      sun.target.updateMatrixWorld();
    }
  };

  return {
    scene,
    terrain,
    water,
    sun,
    sunDirection: sunDir,
    terrainHeight,
    colliders,
    cloudSprites,
    backdrop,
    setBackdropVisible,
    setTheme,
    setColors,
    setGodBackground,
    update,
  };
}
