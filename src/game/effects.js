import * as THREE from 'three';
import { clamp, randRange, pick } from './math.js';

const VERTEX = /* glsl */`
attribute float aSize;
attribute vec4 aColor;
uniform float uScale;
varying vec4 vColor;
void main() {
  vColor = aColor;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_PointSize = clamp(aSize * uScale / max(-mvPosition.z, 0.1), 1.0, 760.0);
  gl_Position = projectionMatrix * mvPosition;
}
`;

const FRAGMENT = /* glsl */`
uniform sampler2D map;
varying vec4 vColor;
void main() {
  vec4 tex = texture2D(map, gl_PointCoord);
  gl_FragColor = vec4(vColor.rgb * tex.rgb, vColor.a * tex.a);
  if (gl_FragColor.a < 0.002) discard;
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;

function makeGlowTexture() {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.92)');
  g.addColorStop(0.55, 'rgba(255,255,255,0.38)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function makeSmokeTexture() {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 14; i++) {
    const r = randRange(18, 48);
    const x = 64 + randRange(-22, 22);
    const y = 64 + randRange(-22, 22);
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.32)');
    g.addColorStop(0.5, 'rgba(255,255,255,0.18)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

const COLOR_CACHE = new Map();
function rgbOf(hex) {
  let c = COLOR_CACHE.get(hex);
  if (!c) {
    const color = new THREE.Color(hex);
    c = { r: color.r, g: color.g, b: color.b };
    COLOR_CACHE.set(hex, c);
  }
  return c;
}

class ParticlePool {
  constructor(scene, texture, blending, capacity, renderOrder) {
    this.capacity = capacity;
    this.particles = [];
    this.positions = new Float32Array(capacity * 3);
    this.colors = new Float32Array(capacity * 4);
    this.sizes = new Float32Array(capacity);
    const geometry = new THREE.BufferGeometry();
    const posAttr = new THREE.BufferAttribute(this.positions, 3);
    posAttr.setUsage(THREE.DynamicDrawUsage);
    const colorAttr = new THREE.BufferAttribute(this.colors, 4);
    colorAttr.setUsage(THREE.DynamicDrawUsage);
    const sizeAttr = new THREE.BufferAttribute(this.sizes, 1);
    sizeAttr.setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', posAttr);
    geometry.setAttribute('aColor', colorAttr);
    geometry.setAttribute('aSize', sizeAttr);
    geometry.setDrawRange(0, 0);
    const material = new THREE.ShaderMaterial({
      uniforms: {
        map: { value: texture },
        uScale: { value: 1000 },
      },
      vertexShader: VERTEX,
      fragmentShader: FRAGMENT,
      transparent: true,
      depthWrite: false,
      blending,
      toneMapped: true,
    });
    const points = new THREE.Points(geometry, material);
    points.frustumCulled = false;
    points.renderOrder = renderOrder;
    this.points = points;
    this.geometry = geometry;
    this.material = material;
    scene.add(points);
  }

  spawn(spec) {
    if (this.particles.length >= this.capacity) this.particles.shift();
    const c = rgbOf(spec.color ?? 0xffffff);
    this.particles.push({
      x: spec.x, y: spec.y, z: spec.z,
      vx: spec.vx ?? 0, vy: spec.vy ?? 0, vz: spec.vz ?? 0,
      age: 0, life: spec.life ?? 1,
      size0: spec.size0 ?? 1, size1: spec.size1 ?? spec.size0 ?? 1,
      r: c.r, g: c.g, b: c.b, alpha: spec.alpha ?? 1,
      gravity: spec.gravity ?? 0, drag: spec.drag ?? 0,
      fade: spec.fade ?? 1.3, grow: spec.grow ?? 0.55,
    });
  }

  update(dt, uScale) {
    const particles = this.particles;
    let write = 0;
    for (let read = 0; read < particles.length; read++) {
      const p = particles[read];
      p.age += dt;
      if (p.age >= p.life) continue;
      const t = p.age / p.life;
      if (p.gravity) p.vy += p.gravity * dt;
      if (p.drag) {
        const d = Math.exp(-p.drag * dt);
        p.vx *= d; p.vy *= d; p.vz *= d;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      const grow = Math.pow(t, p.grow);
      const size = p.size0 + (p.size1 - p.size0) * grow;
      const alpha = p.alpha * Math.pow(1 - t, p.fade);
      const i3 = write * 3;
      const i4 = write * 4;
      this.positions[i3] = p.x;
      this.positions[i3 + 1] = p.y;
      this.positions[i3 + 2] = p.z;
      this.colors[i4] = p.r;
      this.colors[i4 + 1] = p.g;
      this.colors[i4 + 2] = p.b;
      this.colors[i4 + 3] = alpha;
      this.sizes[write] = size;
      particles[write] = p;
      write++;
    }
    particles.length = write;
    this.geometry.setDrawRange(0, write);
    this.geometry.attributes.position.needsUpdate = true;
    this.geometry.attributes.aColor.needsUpdate = true;
    this.geometry.attributes.aSize.needsUpdate = true;
    this.material.uniforms.uScale.value = uScale;
  }

  clear() {
    this.particles.length = 0;
    this.geometry.setDrawRange(0, 0);
  }
}

const Y_AXIS = new THREE.Vector3(0, 1, 0);

class TracerPool {
  constructor(scene, color, capacity) {
    this.capacity = capacity;
    this.geometry = new THREE.CylinderGeometry(0.055, 0.055, 1, 5, 1, true);
    this.material = new THREE.MeshBasicMaterial({
      color, transparent: true, opacity: 0.92, blending: THREE.AdditiveBlending,
      depthWrite: false, toneMapped: false,
    });
    this.meshes = [];
    this.tracers = [];
    for (let i = 0; i < capacity; i++) {
      const mesh = new THREE.Mesh(this.geometry, this.material);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 5;
      scene.add(mesh);
      this.meshes.push(mesh);
      this.tracers.push({
        active: false, head: new THREE.Vector3(), dir: new THREE.Vector3(0, 0, -1),
        speed: 900, age: 0, life: 1, length: 16, mesh,
      });
    }
  }

  fire(origin, direction, { speed = 950, distance = 1000, length = 16 } = {}) {
    let tracer = null;
    for (const t of this.tracers) {
      if (!t.active) { tracer = t; break; }
    }
    if (!tracer) {
      tracer = this.tracers.reduce((best, t) => (t.age > best.age ? t : best), this.tracers[0]);
    }
    tracer.active = true;
    tracer.age = 0;
    tracer.head.copy(origin);
    tracer.dir.copy(direction).normalize();
    tracer.speed = speed;
    tracer.life = clamp(distance / speed, 0.04, 3.2);
    tracer.length = length;
    tracer.mesh.visible = true;
    this._updateTracer(tracer, 0);
  }

  _updateTracer(t, dt) {
    t.head.addScaledVector(t.dir, t.speed * dt);
    t.mesh.position.copy(t.head).addScaledVector(t.dir, -t.length / 2);
    t.mesh.quaternion.setFromUnitVectors(Y_AXIS, t.dir);
    t.mesh.scale.set(1, t.length, 1);
  }

  update(dt) {
    for (const t of this.tracers) {
      if (!t.active) continue;
      t.age += dt;
      if (t.age >= t.life) {
        t.active = false;
        t.mesh.visible = false;
        continue;
      }
      this._updateTracer(t, dt);
    }
  }

  clear() {
    for (const t of this.tracers) {
      t.active = false;
      t.mesh.visible = false;
    }
  }
}

export class Effects {
  constructor(scene) {
    this.scene = scene;
    this.smoke = new ParticlePool(scene, makeSmokeTexture(), THREE.NormalBlending, 950, 1);
    this.glow = new ParticlePool(scene, makeGlowTexture(), THREE.AdditiveBlending, 650, 2);
    this.playerTracers = new TracerPool(scene, 0xffe3a0, 80);
    this.enemyTracers = new TracerPool(scene, 0xff5a42, 50);
    this.time = 0;
  }

  update(dt, camera, renderer) {
    this.time += dt;
    const h = renderer.domElement.height;
    const scale = h / (2 * Math.tan(THREE.MathUtils.degToRad(camera.fov) / 2));
    this.smoke.update(dt, scale);
    this.glow.update(dt, scale);
    this.playerTracers.update(dt);
    this.enemyTracers.update(dt);
  }

  clear() {
    this.smoke.clear();
    this.glow.clear();
    this.playerTracers.clear();
    this.enemyTracers.clear();
  }

  smokePuff(position, options = {}) {
    this.smoke.spawn({
      x: position.x, y: position.y, z: position.z,
      vx: options.vx ?? 0, vy: options.vy ?? 0, vz: options.vz ?? 0,
      life: options.life ?? 1.6,
      size0: options.size0 ?? 3, size1: options.size1 ?? 10,
      color: options.color ?? 0xaeb2b6,
      alpha: options.alpha ?? 0.35,
      gravity: options.gravity ?? 0.4, drag: options.drag ?? 0.6,
      fade: options.fade ?? 1.5,
    });
  }

  glowPuff(position, options = {}) {
    this.glow.spawn({
      x: position.x, y: position.y, z: position.z,
      vx: options.vx ?? 0, vy: options.vy ?? 0, vz: options.vz ?? 0,
      life: options.life ?? 0.3,
      size0: options.size0 ?? 3, size1: options.size1 ?? 9,
      color: options.color ?? 0xffb347,
      alpha: options.alpha ?? 0.9,
      gravity: options.gravity ?? 0, drag: options.drag ?? 1.5,
      fade: options.fade ?? 1.8,
    });
  }

  explosion(position, scale = 1, { ground = false } = {}) {
    const s = scale;
    for (let i = 0; i < 4; i++) {
      this.glowPuff(position, {
        life: randRange(0.18, 0.36) * Math.sqrt(s),
        size0: 10 * s, size1: 36 * s,
        color: pick([0xfff1c4, 0xffd27a, 0xffa33c]),
        alpha: 0.95, fade: 1.4,
        vx: randRange(-14, 14) * s, vy: randRange(-6, 16) * s, vz: randRange(-14, 14) * s,
      });
    }
    for (let i = 0; i < 9; i++) {
      this.glowPuff(position, {
        life: randRange(0.4, 0.9) * Math.sqrt(s),
        size0: 5 * s, size1: randRange(14, 26) * s,
        color: pick([0xff8a2a, 0xff6a1f, 0xffc04d]),
        alpha: 0.85, fade: 1.7,
        vx: randRange(-36, 36) * s, vy: randRange(-8, 34) * s, vz: randRange(-36, 36) * s,
        gravity: 3, drag: 1.4,
      });
    }
    for (let i = 0; i < (ground ? 16 : 11); i++) {
      this.smoke.spawn({
        x: position.x + randRange(-8, 8) * s,
        y: position.y + randRange(-4, 8) * s,
        z: position.z + randRange(-8, 8) * s,
        vx: randRange(-16, 16) * s,
        vy: randRange(5, ground ? 36 : 22) * s,
        vz: randRange(-16, 16) * s,
        life: randRange(1.8, 4.2) * Math.sqrt(s),
        size0: randRange(5, 10) * s,
        size1: randRange(26, 46) * s,
        color: pick([0x3d3b38, 0x53504c, 0x2d2c2a, 0x6a6660]),
        alpha: randRange(0.35, 0.58),
        gravity: ground ? 1.2 : 0.7,
        drag: 0.8,
        fade: 1.35,
      });
    }
    for (let i = 0; i < 8; i++) {
      this.glowPuff(position, {
        life: randRange(0.5, 1.15),
        size0: 0.7 * s, size1: 0.2 * s,
        color: pick([0xffcf7a, 0xff8a2a]),
        alpha: 0.9, fade: 0.8,
        vx: randRange(-95, 95), vy: randRange(-45, 95), vz: randRange(-95, 95),
        gravity: -22, drag: 0.4,
      });
    }
  }

  hitSpark(position, color = 0xffd27a) {
    for (let i = 0; i < 3; i++) {
      this.glowPuff(position, {
        life: randRange(0.12, 0.26),
        size0: 1.1, size1: 3.4,
        color,
        alpha: 0.95, fade: 1.6,
        vx: randRange(-42, 42), vy: randRange(-42, 42), vz: randRange(-42, 42),
        gravity: -12, drag: 2,
      });
    }
    this.smokePuff(position, {
      life: 0.9, size0: 1.2, size1: 4.2, alpha: 0.22, color: 0x8d8e8f,
      vx: randRange(-4, 4), vy: randRange(0, 5), vz: randRange(-4, 4),
    });
  }

  impactDust(position) {
    for (let i = 0; i < 3; i++) {
      this.smokePuff(position, {
        life: randRange(0.7, 1.4),
        size0: 2, size1: randRange(7, 13),
        alpha: 0.32, color: 0x8f8573,
        vx: randRange(-6, 6), vy: randRange(2, 9), vz: randRange(-6, 6),
        gravity: 0.6, drag: 0.9,
      });
    }
  }

  missileTrail(position, { enemy = false } = {}) {
    this.smokePuff(position, {
      life: randRange(1.1, 2.1),
      size0: 1.7, size1: randRange(6, 10),
      alpha: 0.34, color: enemy ? 0x8c8985 : 0xd2d4d6,
      vx: randRange(-2, 2), vy: randRange(-1, 2), vz: randRange(-2, 2),
      gravity: 0.2, drag: 0.8,
    });
    this.glowPuff(position, {
      life: 0.12, size0: 2.2, size1: 4.3,
      color: enemy ? 0xff6a3a : 0x8fd8ff,
      alpha: 0.8, fade: 1.6,
    });
  }

  flare(position, velocity) {
    this.glowPuff(position, {
      life: 0.45, size0: 5.5, size1: 12,
      color: 0xfff0b0, alpha: 0.95, fade: 1.5,
      vx: velocity.x * 0.3, vy: velocity.y * 0.3, vz: velocity.z * 0.3,
    });
    for (let i = 0; i < 2; i++) {
      this.smokePuff(position, {
        life: randRange(1.2, 2.2), size0: 2, size1: 8,
        alpha: 0.3, color: 0xdfdfda,
        vx: randRange(-5, 5), vy: randRange(-6, 3), vz: randRange(-5, 5),
        gravity: 0.4, drag: 1,
      });
    }
  }

  debris(position, velocity) {
    for (let i = 0; i < 3; i++) {
      this.glowPuff(position, {
        life: randRange(0.3, 0.8), size0: 1.2, size1: 0.4,
        color: 0xffc46a, alpha: 0.85, fade: 0.7,
        vx: velocity.x + randRange(-30, 30),
        vy: velocity.y + randRange(-30, 30),
        vz: velocity.z + randRange(-30, 30),
        gravity: -18, drag: 0.4,
      });
    }
  }
}
