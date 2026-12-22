import '@fontsource/rajdhani/400.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './lab.css';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { createJetModel, animateJetModel, disposeModel } from './game/models.js';
import { makeEnvironmentTexture } from './game/world.js';

const MODELS = {
  f45a_rocket: {
    label: 'F-45A',
    detail: '火箭巢 · 30mm 机炮',
    fit: 0.5,
    info: 'F-45A · 30mm 机炮 · 2× 八联装火箭巢 · 单发加力',
    options: { variant: 'showcase', aircraft: 'f45a', showMissiles: false, rocketPods: 2 },
  },
  f45a_air: {
    label: 'F-45A 制空',
    detail: '无外部挂载',
    fit: 0.5,
    info: 'F-45A 制空 · 30mm 机炮 · 无外部火箭巢',
    options: { variant: 'showcase', aircraft: 'f45a', showMissiles: false, rocketPods: 0 },
  },
  df07: {
    label: 'DF-07',
    detail: '翼下导弹 · 双发',
    fit: 0.68,
    info: 'DF-07 · 双发加力 · 翼下导弹',
    options: { variant: 'showcase', aircraft: 'df07', showMissiles: true, rocketPods: 0 },
  },
};

const canvas = document.getElementById('lab-scene');
const stage = document.getElementById('lab-stage');
const loading = document.getElementById('lab-loading');
const info = document.getElementById('model-info');
const modelOptions = document.getElementById('model-options');
const axesButton = document.getElementById('toggle-axes');
const burnerButton = document.getElementById('toggle-afterburner');
const viewOptions = document.getElementById('view-options');

let renderer;
let scene;
let camera;
let controls;
let current = null;
let currentKey = 'f45a_rocket';
let axesOn = false;
let burnerOn = true;
let currentSize = new THREE.Vector3(16, 4, 16);

const floorGroup = new THREE.Group();
const display = new THREE.Group();

function showError(error) {
  loading.classList.remove('hidden');
  loading.classList.add('error');
  loading.textContent = `测试台初始化失败：${error?.message || error}。请使用支持 WebGL 2 的桌面浏览器。`;
}

function buildRenderer() {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.96;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.setClearColor(0x000000, 0);

  scene = new THREE.Scene();
  scene.environment = makeEnvironmentTexture();
  scene.environmentIntensity = 0.85;

  camera = new THREE.PerspectiveCamera(38, 1, 0.1, 220);
  controls = new OrbitControls(camera, canvas);
  controls.enableDamping = false;
  controls.screenSpacePanning = true;
  controls.minDistance = 5;
  controls.maxDistance = 80;
  controls.maxPolarAngle = Math.PI * 0.495;
  controls.target.set(0, 0, 0);

  scene.add(new THREE.HemisphereLight(0xbdd6ff, 0x1e2626, 0.55));
  const key = new THREE.DirectionalLight(0xfff0cf, 2.5);
  key.position.set(15, 22, -18);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 90;
  key.shadow.camera.left = -22;
  key.shadow.camera.right = 22;
  key.shadow.camera.top = 22;
  key.shadow.camera.bottom = -22;
  key.shadow.bias = -0.0002;
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x8eb6e4, 1.3);
  rim.position.set(-16, 9, 18);
  scene.add(rim);

  const shadowPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 90),
    new THREE.ShadowMaterial({ color: 0x000000, opacity: 0.38 }),
  );
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.receiveShadow = true;
  floorGroup.add(shadowPlane);
  const grid = new THREE.GridHelper(90, 45, 0x3d545a, 0x19272b);
  grid.position.y = 0.015;
  grid.material.transparent = true;
  grid.material.opacity = 0.38;
  grid.material.depthWrite = false;
  floorGroup.add(grid);
  scene.add(floorGroup);
  scene.add(display);
}

function viewDistance() {
  const span = Math.max(currentSize.x, currentSize.z);
  const fit = MODELS[currentKey]?.fit ?? 0.6;
  return (span * fit) / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
}

function setView(kind) {
  const distance = viewDistance();
  const directions = {
    reset: [0.72, 0.42, -0.85],
    front: [0.12, 0.2, -1],
    rear: [0.08, 0.24, 1],
    side: [1, 0.26, 0.04],
    top: [0, 1, 0.002],
  };
  const dir = new THREE.Vector3(...(directions[kind] || directions.reset)).normalize();
  camera.position.copy(controls.target).addScaledVector(dir, distance);
  camera.lookAt(controls.target);
  controls.update();
}

function removeCurrent() {
  if (!current) return;
  display.remove(current.group);
  disposeModel(current.group);
  current = null;
}

function mountModel(key) {
  const model = MODELS[key];
  if (!model) return;
  removeCurrent();
  currentKey = key;
  display.position.set(0, 0, 0);

  const parts = createJetModel(model.options);
  const flames = parts.afterburners.map((flame) => flame.group);
  const stores = [...(parts.missiles || []), ...(parts.rocketPods || [])];
  for (const flame of flames) flame.removeFromParent();
  for (const store of stores) store.removeFromParent();
  if (parts.axes) parts.axes.removeFromParent();

  const box = new THREE.Box3().setFromObject(parts.group);
  const center = box.getCenter(new THREE.Vector3());
  currentSize = box.getSize(new THREE.Vector3());

  if (parts.axes) {
    parts.axes.scale.setScalar(0.4);
    parts.group.add(parts.axes);
    parts.axes.visible = axesOn;
  }
  for (const store of stores) parts.group.add(store);
  for (const flame of flames) parts.group.add(flame);

  display.add(parts.group);
  display.position.set(-center.x, -center.y, -center.z);
  current = parts;
  floorGroup.position.y = -currentSize.y / 2 - 1.1;

  info.textContent = model.info;
  for (const button of modelOptions.querySelectorAll('button')) {
    button.classList.toggle('active', button.dataset.model === key);
  }
  setView('reset');
}

function setupOptions() {
  for (const [key, model] of Object.entries(MODELS)) {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.model = key;
    button.innerHTML = `<span>${model.label}</span><small>${model.detail}</small>`;
    button.addEventListener('click', () => mountModel(key));
    modelOptions.appendChild(button);
  }

  axesButton.addEventListener('click', () => {
    axesOn = !axesOn;
    axesButton.setAttribute('aria-pressed', String(axesOn));
    if (current?.axes) current.axes.visible = axesOn;
  });
  burnerButton.addEventListener('click', () => {
    burnerOn = !burnerOn;
    burnerButton.setAttribute('aria-pressed', String(burnerOn));
  });
  viewOptions.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-view]');
    if (button) setView(button.dataset.view);
  });
}

function resize() {
  const width = stage.clientWidth;
  const height = stage.clientHeight;
  if (!width || !height) return;
  renderer.setSize(width, height, false);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}

function startLoop() {
  renderer.setAnimationLoop((now) => {
    controls.update();
    if (current) {
      animateJetModel(current, {
        throttle: 0.78,
        afterburner: burnerOn,
        pitch: 0,
        roll: 0,
      }, now * 0.001);
    }
    renderer.render(scene, camera);
  });
}

try {
  buildRenderer();
  setupOptions();
  mountModel(currentKey);
  burnerButton.setAttribute('aria-pressed', String(burnerOn));
  resize();
  new ResizeObserver(resize).observe(stage);
  loading.classList.add('hidden');
  startLoop();
} catch (error) {
  console.error(error);
  showError(error);
}

window.addEventListener('keydown', (event) => {
  if (event.key === 'a' || event.key === 'A') axesButton.click();
  if (event.key === 'b' || event.key === 'B') burnerButton.click();
});
