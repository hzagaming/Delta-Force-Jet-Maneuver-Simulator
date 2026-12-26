import * as THREE from 'three';
import { clamp } from '../game/math.js';
import { AFTERBURNER, HOVER } from '../game/constants.js';

const TAU = Math.PI * 2;
const C = {
  main: '#6df5df',
  mainSoft: 'rgba(109, 245, 223, 0.55)',
  faint: 'rgba(109, 245, 223, 0.2)',
  ink: '#e9fbff',
  inkSoft: 'rgba(233, 251, 255, 0.72)',
  amber: '#ffbf69',
  red: '#ff6252',
  panel: 'rgba(2, 12, 17, 0.52)',
};

const _v = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _camForward = new THREE.Vector3();
const _ahead = new THREE.Vector3();
const _toTarget = new THREE.Vector3();

function font(size, weight = 600) {
  return `${weight} ${size}px Rajdhani, "PingFang SC", "Microsoft YaHei", sans-serif`;
}

function fmtRange(dist) {
  if (dist >= 1000) return `${(dist / 1000).toFixed(1)}km`;
  return `${Math.round(dist)}m`;
}

export class HUD {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.width = 0;
    this.height = 0;
    this.dpr = 1;
    this.time = 0;
    this.s = 1;
    this.resize();
  }

  resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dpr = dpr;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.canvas.width = Math.floor(this.width * dpr);
    this.canvas.height = Math.floor(this.height * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  clear() {
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.ctx.clearRect(0, 0, this.width, this.height);
  }

  draw(game) {
    this.clear();
    if (!game || (game.state !== 'playing' && game.state !== 'dead')) return;
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const s = clamp(h / 900, 0.7, 1.25) * clamp(game.settings.uiScale ?? 1, 0.7, 1.3);
    this.s = s;
    this.time = performance.now() / 1000;
    const cx = w / 2;
    const cy = h / 2;
    const player = game.player;
    const weapons = game.weapons;
    const camera = game.cameras.camera;
    this._game = game;
    camera.getWorldDirection(_camForward);

    const vignette = ctx.createRadialGradient(cx, cy, Math.min(w, h) * 0.18, cx, cy, Math.hypot(w, h) * 0.62);
    vignette.addColorStop(0, 'rgba(0, 8, 12, 0)');
    vignette.addColorStop(0.66, 'rgba(0, 8, 12, 0.08)');
    vignette.addColorStop(1, 'rgba(0, 8, 12, 0.34)');
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, w, h);

    const settings = game.settings;
    if (settings.hudLadder) this._drawLadder(ctx, player, cx, cy, s);
    if (settings.hudTapes) {
      this._drawTapes(ctx, player, cx, cy, s);
      this._drawHeading(ctx, player, cx, s);
    }
    if (settings.hudRadar) this._drawRadar(ctx, game, s, h);
    if (settings.hudTargets) this._drawTargets(ctx, game, camera, cx, cy, s, w, h);
    this._drawLowerCentre(ctx, player, cx, h, s);
    if (settings.hudReticle) {
      this._drawReticle(ctx, player, weapons, cx, cy, s);
      this._drawCCIP(ctx, game, camera, s, w, h);
    }
    if (settings.hudWarnings && player.alive) this._drawWarnings(ctx, game, cx, cy, s);
    if (settings.hudReticle) this._drawLockStatus(ctx, weapons, cx, cy, s);
    if (game.settings.mouseFlight && !game.input.mouseLocked && player.alive) {
      this._drawMouseHint(ctx, cx, cy, s);
    }
  }

  _drawMouseHint(ctx, cx, cy, s) {
    const text = '点击画面启用鼠标驾驶';
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = font(12 * s, 600);
    const width = ctx.measureText(text).width;
    const y = cy + 110 * s;
    ctx.fillStyle = 'rgba(2, 12, 17, 0.55)';
    ctx.fillRect(cx - width / 2 - 11 * s, y - 12 * s, width + 22 * s, 24 * s);
    ctx.strokeStyle = 'rgba(134, 227, 222, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - width / 2 - 11 * s, y - 12 * s, width + 22 * s, 24 * s);
    ctx.fillStyle = 'rgba(233, 251, 255, 0.86)';
    ctx.shadowColor = 'rgba(0,0,0,.7)';
    ctx.shadowBlur = 3 * s;
    ctx.fillText(text, cx, y);
    ctx.restore();
  }

  _drawLadder(ctx, player, cx, cy, s) {
    const pitchDeg = THREE.MathUtils.radToDeg(player.attitude.pitch);
    const bank = player.attitude.bank;
    const pxPerDeg = 7.4 * s;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-bank);
    ctx.lineWidth = 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let mark = -60; mark <= 60; mark += 10) {
      const y = (pitchDeg - mark) * pxPerDeg;
      if (Math.abs(y) > 185 * s) continue;
      const isHorizon = mark === 0;
      ctx.strokeStyle = isHorizon ? 'rgba(109,245,223,.52)' : 'rgba(109,245,223,.27)';
      ctx.setLineDash(mark < 0 ? [5 * s, 5 * s] : []);
      const half = (isHorizon ? 190 : 118) * s;
      const gap = (isHorizon ? 26 : 22) * s;
      ctx.beginPath();
      ctx.moveTo(-half, y);
      ctx.lineTo(-gap, y);
      ctx.moveTo(gap, y);
      ctx.lineTo(half, y);
      ctx.stroke();
      if (mark !== 0) {
        const tick = 7 * s;
        ctx.beginPath();
        if (mark > 0) {
          ctx.moveTo(-half, y);
          ctx.lineTo(-half, y - tick);
          ctx.moveTo(half, y);
          ctx.lineTo(half, y - tick);
        } else {
          ctx.moveTo(-half, y);
          ctx.lineTo(-half, y + tick);
          ctx.moveTo(half, y);
          ctx.lineTo(half, y + tick);
        }
        ctx.stroke();
        ctx.fillStyle = 'rgba(109,245,223,.42)';
        ctx.font = font(10 * s, 500);
        ctx.fillText(String(Math.abs(mark)), -half - 16 * s, y);
        ctx.fillText(String(Math.abs(mark)), half + 16 * s, y);
      }
    }
    ctx.setLineDash([]);
    ctx.restore();
  }

  _drawTape(ctx, { x, cy, value, pxPerUnit, minor, major, label, unit, left, color, s }) {
    const half = 126 * s;
    const dir = left ? -1 : 1;
    const majorCount = Math.round(major / minor);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x - 68 * s, cy - half, 136 * s, half * 2);
    ctx.clip();
    ctx.fillStyle = 'rgba(2, 12, 17, 0.34)';
    ctx.fillRect(x - 68 * s, cy - half, 136 * s, half * 2);
    ctx.strokeStyle = C.faint;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(x, cy - half);
    ctx.lineTo(x, cy + half);
    ctx.stroke();

    const range = half / pxPerUnit;
    const start = Math.floor((value - range) / minor) * minor;
    const end = value + range + minor;
    for (let tick = start; tick <= end; tick += minor) {
      const y = cy + (value - tick) * pxPerUnit;
      const isMajor = Math.round(tick / minor) % majorCount === 0;
      const len = (isMajor ? 15 : 7) * s;
      ctx.strokeStyle = isMajor ? 'rgba(109,245,223,.62)' : 'rgba(109,245,223,.22)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + dir * len, y);
      ctx.stroke();
      if (isMajor) {
        ctx.fillStyle = 'rgba(228,252,249,.82)';
        ctx.font = font(10 * s, 500);
        ctx.textAlign = left ? 'right' : 'left';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(tick), x + dir * (len + 6 * s), y);
      }
    }
    ctx.restore();

    ctx.save();
    const boxW = 86 * s;
    const boxH = 32 * s;
    const boxX = x - boxW / 2;
    const boxY = cy - boxH / 2;
    ctx.fillStyle = 'rgba(2, 13, 18, 0.78)';
    ctx.fillRect(boxX, boxY, boxW, boxH);
    ctx.strokeStyle = color || C.mainSoft;
    ctx.lineWidth = 1;
    ctx.strokeRect(boxX, boxY, boxW, boxH);
    ctx.fillStyle = color || C.main;
    ctx.font = font(24 * s, 600);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(Math.round(value)), x, cy + 1 * s);
    ctx.fillStyle = 'rgba(211,247,244,.56)';
    ctx.font = font(10 * s, 500);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'bottom';
    ctx.fillText(label, x, cy - half - 11 * s);
    ctx.textBaseline = 'top';
    ctx.fillText(unit, x, cy + half + 2 * s);
    ctx.restore();
  }

  _drawTapes(ctx, player, cx, cy, s) {
    const speedKmh = player.getSpeedKmh();
    const alt = player.position.y;
    const speedAlert = player.stalled ? C.red : (player.speed < 95 ? C.amber : null);
    this._drawTape(ctx, {
      x: 136 * s, cy, value: speedKmh, pxPerUnit: 0.48 * s, minor: 20, major: 100,
      label: 'SPD', unit: 'KM/H', left: true, color: speedAlert, s,
    });
    const ground = this._terrainHeight(player.position.x, player.position.z);
    const low = alt - ground < 180;
    this._drawTape(ctx, {
      x: this.width - 136 * s, cy, value: alt, pxPerUnit: 0.42 * s, minor: 20, major: 100,
      label: 'ALT', unit: 'M', left: false, color: low ? C.amber : null, s,
    });
  }

  _terrainHeight(x, z) {
    return this._game?.world?.terrainHeight(x, z) ?? 0;
  }

  _drawHeading(ctx, player, cx, s) {
    const heading = ((THREE.MathUtils.radToDeg(player.attitude.heading)) % 360 + 360) % 360;
    const y = 56 * s;
    const half = 148 * s;
    const pxPerDeg = 2.35 * s;
    ctx.save();
    ctx.beginPath();
    ctx.rect(cx - half, 14 * s, half * 2, 86 * s);
    ctx.clip();
    ctx.fillStyle = 'rgba(2, 12, 17, 0.36)';
    ctx.fillRect(cx - half, 14 * s, half * 2, 86 * s);
    ctx.strokeStyle = 'rgba(109,245,223,.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(cx - half, y);
    ctx.lineTo(cx + half, y);
    ctx.stroke();

    const start = Math.floor((heading - 75) / 10) * 10;
    const end = heading + 75;
    for (let a = start; a <= end; a += 10) {
      const normal = ((a % 360) + 360) % 360;
      const x = cx + (a - heading) * pxPerDeg;
      const major = normal % 30 === 0;
      const tickH = (major ? 10 : 5) * s;
      ctx.strokeStyle = major ? 'rgba(109,245,223,.66)' : 'rgba(109,245,223,.28)';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y - tickH);
      ctx.stroke();
      if (major) {
        ctx.fillStyle = 'rgba(235,255,253,.92)';
        ctx.font = font(10 * s, 600);
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        const cardinal = normal === 0 ? 'N' : normal === 90 ? 'E' : normal === 180 ? 'S' : normal === 270 ? 'W' : String(normal).padStart(3, '0');
        ctx.fillText(cardinal, x, y - tickH - 4 * s);
      }
    }
    ctx.fillStyle = C.main;
    ctx.beginPath();
    ctx.moveTo(cx, y + 2 * s);
    ctx.lineTo(cx - 5 * s, y + 10 * s);
    ctx.lineTo(cx + 5 * s, y + 10 * s);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(2, 13, 18, 0.72)';
    ctx.fillRect(cx - 36 * s, y + 16 * s, 72 * s, 24 * s);
    ctx.strokeStyle = C.mainSoft;
    ctx.strokeRect(cx - 36 * s, y + 16 * s, 72 * s, 24 * s);
    ctx.fillStyle = C.main;
    ctx.font = font(17 * s, 600);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(`${String(Math.round(heading)).padStart(3, '0')}°`, cx, y + 29 * s);
    ctx.restore();
  }

  _drawRadar(ctx, game, s, h) {
    const player = game.player;
    const targets = game.mission.getTargets();
    const cx = 132 * s;
    const cy = h - 132 * s;
    const r = 88 * s;
    const rangeMax = 12000;
    const heading = player.attitude.heading;
    const sin = Math.sin(heading);
    const cos = Math.cos(heading);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, TAU);
    ctx.fillStyle = 'rgba(2, 12, 17, 0.58)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(109,245,223,.42)';
    ctx.lineWidth = 1;
    ctx.stroke();
    for (let i = 1; i <= 3; i++) {
      ctx.beginPath();
      ctx.arc(cx, cy, (r * i) / 4, 0, TAU);
      ctx.strokeStyle = 'rgba(109,245,223,.13)';
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.moveTo(cx - r, cy);
    ctx.lineTo(cx + r, cy);
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx, cy + r);
    ctx.strokeStyle = 'rgba(109,245,223,.1)';
    ctx.stroke();

    for (const target of targets) {
      if (!target.alive) continue;
      const dx = target.position.x - player.position.x;
      const dz = target.position.z - player.position.z;
      const localRight = dx * cos - dz * sin;
      const localForward = -dx * sin - dz * cos;
      const dist = Math.hypot(localRight, localForward);
      if (dist > rangeMax) continue;
      const x = cx + (localRight / rangeMax) * r;
      const y = cy - (localForward / rangeMax) * r;
      const selected = target === game.weapons.selectedTarget;
      const isAir = target.kind === 'jet' || target.kind === 'drone';
      const isPractice = target.kind === 'drone' || target.kind === 'ground';
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = isPractice ? C.ink : isAir ? '#ff6a55' : C.amber;
      ctx.strokeStyle = 'rgba(0,0,0,.55)';
      ctx.lineWidth = 1;
      if (isAir) {
        const size = selected ? 4.4 : 3.2;
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size, 0);
        ctx.closePath();
        ctx.fill();
      } else {
        const size = selected ? 3.8 : 2.7;
        ctx.fillRect(-size, -size, size * 2, size * 2);
      }
      if (selected) {
        ctx.strokeStyle = C.ink;
        ctx.lineWidth = 1;
        ctx.strokeRect(-7, -7, 14, 14);
      }
      ctx.restore();
    }

    if (game.wingman?.group?.visible) {
      const dx = game.wingman.position.x - player.position.x;
      const dz = game.wingman.position.z - player.position.z;
      const localRight = dx * cos - dz * sin;
      const localForward = -dx * sin - dz * cos;
      if (Math.hypot(localRight, localForward) <= rangeMax) {
        ctx.save();
        ctx.translate(
          cx + (localRight / rangeMax) * r,
          cy - (localForward / rangeMax) * r,
        );
        ctx.fillStyle = C.ink;
        ctx.strokeStyle = 'rgba(0,0,0,.55)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, TAU);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    }

    ctx.fillStyle = C.main;
    ctx.beginPath();
    ctx.moveTo(cx, cy - 6);
    ctx.lineTo(cx - 4.5, cy + 5);
    ctx.lineTo(cx + 4.5, cy + 5);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(210,247,244,.56)';
    ctx.font = font(9 * s, 500);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText('RDR 12KM', cx, cy - r - 15 * s);

    const nx = cx + Math.sin(heading) * r;
    const ny = cy - Math.cos(heading) * r;
    ctx.fillStyle = 'rgba(211,247,244,.62)';
    ctx.font = font(9 * s, 600);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('N', nx, ny);
    ctx.restore();
  }

  _drawTargets(ctx, game, camera, cx, cy, s, w, h) {
    const player = game.player;
    const weapons = game.weapons;
    const targets = game.mission.getTargets();
    const selected = weapons.selectedTarget;
    for (const target of targets) {
      if (!target.alive) continue;
      const isSelected = target === selected;
      const dist = target.position.distanceTo(player.position);
      if (dist > (isSelected ? 16000 : 11000)) continue;
      _v.copy(target.position).sub(camera.position);
      const inFront = _v.dot(_camForward) > 0;
      if (!inFront) {
        if (isSelected) this._drawOffscreenTarget(ctx, target, camera, cx, cy, s, w, h);
        continue;
      }
      _v2.copy(target.position).project(camera);
      const x = (_v2.x * 0.5 + 0.5) * w;
      const y = (-_v2.y * 0.5 + 0.5) * h;
      const onScreen = Math.abs(_v2.x) <= 1 && Math.abs(_v2.y) <= 1;
      if (!onScreen) {
        if (isSelected) this._drawOffscreenTarget(ctx, target, camera, cx, cy, s, w, h);
        continue;
      }
      const isAir = target.kind === 'jet' || target.kind === 'drone';
      const isPractice = target.kind === 'drone' || target.kind === 'ground';
      const color = isSelected ? C.ink : isPractice ? C.main : isAir ? C.red : C.amber;
      const size = (isPractice ? 8.5 : isAir ? 7 : 6) * s * (isSelected ? 1.25 : 1);
      ctx.save();
      ctx.translate(x, y);
      ctx.shadowColor = 'rgba(0,0,0,.8)';
      ctx.shadowBlur = 6 * s;
      ctx.strokeStyle = color;
      ctx.fillStyle = isPractice ? 'rgba(233,251,255,.14)' : isAir ? 'rgba(255,98,82,.2)' : 'rgba(255,191,105,.18)';
      ctx.lineWidth = 1.4;
      if (isAir) {
        ctx.beginPath();
        ctx.moveTo(0, -size);
        ctx.lineTo(size, 0);
        ctx.lineTo(0, size);
        ctx.lineTo(-size, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(-size, -size, size * 2, size * 2);
        ctx.strokeRect(-size, -size, size * 2, size * 2);
      }
      if (isSelected) {
        const b = 15 * s;
        ctx.strokeStyle = 'rgba(233,251,255,.75)';
        ctx.lineWidth = 1;
        const corner = 6 * s;
        ctx.beginPath();
        ctx.moveTo(-b, -b + corner); ctx.lineTo(-b, -b); ctx.lineTo(-b + corner, -b);
        ctx.moveTo(b - corner, -b); ctx.lineTo(b, -b); ctx.lineTo(b, -b + corner);
        ctx.moveTo(b, b - corner); ctx.lineTo(b, b); ctx.lineTo(b - corner, b);
        ctx.moveTo(-b + corner, b); ctx.lineTo(-b, b); ctx.lineTo(-b, b - corner);
        ctx.stroke();
      }
      ctx.restore();

      if (isSelected) {
        this._drawTargetLabel(ctx, target, x + 22 * s, y - 16 * s, s, true, dist);
        if (weapons.lockProgress > 0) {
          const radius = 21 * s;
          ctx.save();
          ctx.strokeStyle = 'rgba(233,251,255,.25)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(x, y, radius, 0, TAU);
          ctx.stroke();
          ctx.strokeStyle = weapons.locked ? C.main : C.amber;
          ctx.beginPath();
          ctx.arc(x, y, radius, -Math.PI / 2, -Math.PI / 2 + TAU * weapons.lockProgress);
          ctx.stroke();
          ctx.restore();
        }
      } else if (dist < 6500 && game.mode !== 'aim') {
        this._drawTargetLabel(ctx, target, x + 12 * s, y - 8 * s, s, false, dist);
      }
    }
  }

  _drawOffscreenTarget(ctx, target, camera, cx, cy, s, w, h) {
    _v.copy(target.position).sub(camera.position);
    if (_v.dot(_camForward) <= 0) return;
    _v2.copy(target.position).project(camera);
    let nx = _v2.x;
    let ny = _v2.y;
    const m = Math.max(Math.abs(nx), Math.abs(ny), 0.001);
    nx = (nx / m) * 0.92;
    ny = (ny / m) * 0.82;
    const x = (nx * 0.5 + 0.5) * w;
    const y = (-ny * 0.5 + 0.5) * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = C.ink;
    ctx.fillStyle = 'rgba(2,13,18,.6)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(0, -7 * s);
    ctx.lineTo(8 * s, 0);
    ctx.lineTo(0, 7 * s);
    ctx.lineTo(-8 * s, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();
    if (this._game.mode !== 'aim') {
      const dist = target.position.distanceTo(this._game.player.position);
      this._drawTargetLabel(ctx, target, x + 14 * s, y - 16 * s, s, true, dist);
    }
  }

  _drawTargetLabel(ctx, target, x, y, s, selected, dist) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.9)';
    ctx.shadowBlur = 5 * s;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.font = font((selected ? 13 : 10) * s, selected ? 600 : 500);
    const isPractice = target.kind === 'drone' || target.kind === 'ground';
    ctx.fillStyle = selected ? '#ffffff' : isPractice ? 'rgba(236,248,255,1)' : target.kind === 'jet' ? 'rgba(255,166,150,1)' : 'rgba(255,213,155,1)';
    const name = target.kind === 'jet' ? `敌机 · ${target.aircraftLabel || '战机'}`
      : target.kind === 'drone' ? '靶机'
        : target.kind === 'ground' ? '地面靶'
          : target.kind === 'sam' ? 'SAM' : '雷达站';
    ctx.fillText(name, x, y);
    ctx.font = font((selected ? 11 : 9) * s, 500);
    ctx.fillStyle = 'rgba(235,255,253,.86)';
    ctx.fillText(fmtRange(dist), x, y + (selected ? 15 : 11) * s);
    if (selected) {
      const barW = 72 * s;
      const barH = 3 * s;
      const ratio = clamp(target.health / target.maxHealth, 0, 1);
      ctx.fillStyle = 'rgba(255,255,255,.12)';
      ctx.fillRect(x, y + 29 * s, barW, barH);
      ctx.fillStyle = ratio > 0.5 ? C.main : ratio > 0.25 ? C.amber : C.red;
      ctx.fillRect(x, y + 29 * s, barW * ratio, barH);
    }
    ctx.restore();
  }

  _drawLowerCentre(ctx, player, cx, h, s) {
    const y = h - 96 * s;
    const g = player.gForce;
    const gColor = g > 10 ? C.red : g > 7 ? C.amber : C.main;
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,.8)';
    ctx.shadowBlur = 4 * s;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = font(12 * s, 600);
    ctx.fillStyle = gColor;
    ctx.fillText(`G ${g.toFixed(1)}`, cx - 112 * s, y);

    const barW = 132 * s;
    const barH = 5 * s;
    const bx = cx + 12 * s;

    if (player.hoverMode) {
      ctx.fillStyle = 'rgba(226,252,249,.8)';
      ctx.font = font(11 * s, 500);
      ctx.fillText('V/S', cx - 22 * s, y);
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      ctx.fillRect(bx, y - barH / 2, barW, barH);
      const half = barW / 2;
      const frac = clamp(player.hoverClimb / HOVER.climbRate, -1, 1);
      ctx.fillStyle = C.main;
      if (frac >= 0) ctx.fillRect(bx + half, y - barH / 2, half * frac, barH);
      else ctx.fillRect(bx + half * (1 + frac), y - barH / 2, half * -frac, barH);
      ctx.fillStyle = 'rgba(255,255,255,.36)';
      ctx.fillRect(bx + half - s, y - barH / 2, 2 * s, barH);
      ctx.textAlign = 'left';
      ctx.font = font(12 * s, 600);
      ctx.fillStyle = 'rgba(215,247,245,.74)';
      ctx.fillText(`HOVER ${player.hoverClimb >= 0 ? '+' : ''}${player.hoverClimb.toFixed(1)} m/s`, bx + barW + 8 * s, y);
    } else {
      ctx.fillStyle = 'rgba(226,252,249,.8)';
      ctx.font = font(11 * s, 500);
      ctx.fillText('THR', cx - 22 * s, y);
      ctx.fillStyle = 'rgba(255,255,255,.1)';
      ctx.fillRect(bx, y - barH / 2, barW, barH);
      ctx.fillStyle = player.afterburner ? C.amber : C.main;
      ctx.fillRect(bx, y - barH / 2, barW * player.throttle, barH);
      ctx.fillStyle = player.afterburner ? C.amber : 'rgba(215,247,245,.74)';
      ctx.textAlign = 'left';
      ctx.font = font(12 * s, 600);
      ctx.fillText(`${Math.round(player.throttle * 100)}%${player.maxAfterburner ? '  MAX' : player.afterburner ? '  AB' : ''}`, bx + barW + 8 * s, y);
    }

    const abY = y + 15 * s;
    const abFrac = clamp(player.abFuel / AFTERBURNER.seconds, 0, 1);
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(226,252,249,.7)';
    ctx.font = font(10 * s, 600);
    ctx.fillText('AB', cx - 22 * s, abY);
    ctx.fillStyle = 'rgba(255,255,255,.09)';
    ctx.fillRect(bx, abY - 1.5 * s, barW, 3 * s);
    ctx.fillStyle = player.afterburner ? C.amber : abFrac < 0.2 ? C.red : C.mainSoft;
    ctx.fillRect(bx, abY - 1.5 * s, barW * abFrac, 3 * s);
    ctx.textAlign = 'left';
    ctx.font = font(10 * s, 500);
    ctx.fillStyle = player.afterburner ? C.amber : abFrac < 0.2 ? C.red : 'rgba(215,247,245,.7)';
    ctx.fillText(`${player.abFuel.toFixed(1)}s${player.abDepleted ? ' · 回充' : ''}`, bx + barW + 8 * s, abY);
    ctx.restore();
  }

  _drawReticle(ctx, player, weapons, cx, cy, s) {
    const color = weapons.locked ? C.amber : C.main;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = color;
    ctx.lineWidth = 1.3;
    ctx.shadowColor = 'rgba(0,0,0,.62)';
    ctx.shadowBlur = 4 * s;
    ctx.globalAlpha = player.alive ? 0.97 : 0.3;
    ctx.beginPath();
    ctx.arc(cx, cy, 5 * s, 0, TAU);
    ctx.stroke();
    const tick = 10 * s;
    ctx.beginPath();
    ctx.moveTo(cx - tick, cy);
    ctx.lineTo(cx - 7 * s, cy);
    ctx.moveTo(cx + 7 * s, cy);
    ctx.lineTo(cx + tick, cy);
    ctx.moveTo(cx, cy - tick);
    ctx.lineTo(cx, cy - 7 * s);
    ctx.moveTo(cx, cy + 7 * s);
    ctx.lineTo(cx, cy + tick);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(cx, cy, 1.5 * s, 0, TAU);
    ctx.fill();

    const aiming = Boolean(this._game?.input?.aiming);
    const assist = this._game?.weapons?.getAimAssistInfo?.();
    if (aiming) {
      ctx.save();
      ctx.strokeStyle = 'rgba(233,251,255,.32)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(cx, cy, 21 * s, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(cx - 30 * s, cy);
      ctx.lineTo(cx - 24 * s, cy);
      ctx.moveTo(cx + 24 * s, cy);
      ctx.lineTo(cx + 30 * s, cy);
      ctx.moveTo(cx, cy - 30 * s);
      ctx.lineTo(cx, cy - 24 * s);
      ctx.moveTo(cx, cy + 24 * s);
      ctx.lineTo(cx, cy + 30 * s);
      ctx.stroke();
      ctx.restore();
      this._drawReticleTag(ctx, 'AIM', cx, cy + 46 * s, s, 'rgba(233,251,255,.95)');
    }
    if (assist) {
      this._drawReticleTag(ctx, `ASSIST ${Math.round(assist.strength * 100)}%`, cx, cy - 41 * s, s, C.amber);
      this._drawAssistTarget(ctx, assist, s);
    }

    if (player.hitMarker > 0) {
      const age = clamp(player.hitMarker / 0.14, 0, 1);
      ctx.globalAlpha = age;
      ctx.strokeStyle = player.killMarker > 0 ? C.amber : C.ink;
      ctx.lineWidth = 1.6;
      const inner = 11 * s;
      const outer = 17 * s;
      const lines = 4;
      for (let i = 0; i < lines; i++) {
        const a = Math.PI / 4 + i * (Math.PI / 2);
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * inner, cy + Math.sin(a) * inner);
        ctx.lineTo(cx + Math.cos(a) * outer, cy + Math.sin(a) * outer);
        ctx.stroke();
      }
    }
    if (player.killMarker > 0) {
      ctx.globalAlpha = clamp(player.killMarker / 0.85, 0, 1);
      ctx.strokeStyle = C.red;
      ctx.lineWidth = 2;
      const r = 24 * s;
      ctx.beginPath();
      ctx.moveTo(cx - r, cy - r);
      ctx.lineTo(cx - r + 8 * s, cy - r + 8 * s);
      ctx.moveTo(cx + r, cy - r);
      ctx.lineTo(cx + r - 8 * s, cy - r + 8 * s);
      ctx.moveTo(cx - r, cy + r);
      ctx.lineTo(cx - r + 8 * s, cy + r - 8 * s);
      ctx.moveTo(cx + r, cy + r);
      ctx.lineTo(cx + r - 8 * s, cy + r - 8 * s);
      ctx.stroke();
    }
    ctx.restore();
  }

  _drawAssistTarget(ctx, assist, s) {
    const game = this._game;
    if (!game || !assist?.target || !game.settings.hudTargets) return;
    const camera = game.camera;
    _v.copy(assist.target.position).sub(camera.position);
    if (_v.dot(_camForward) <= 0) return;
    _v2.copy(assist.target.position).project(camera);
    if (Math.abs(_v2.x) > 1 || Math.abs(_v2.y) > 1) return;
    const x = (_v2.x * 0.5 + 0.5) * this.width;
    const y = (-_v2.y * 0.5 + 0.5) * this.height;
    const r = 18 * s;
    const corner = 6 * s;
    ctx.save();
    ctx.translate(x, y);
    ctx.strokeStyle = 'rgba(255,191,105,.72)';
    ctx.lineWidth = 1.1;
    ctx.shadowColor = 'rgba(0,0,0,.65)';
    ctx.shadowBlur = 4 * s;
    for (const sx of [-1, 1]) {
      for (const sy of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(sx * r, sy * (r - corner));
        ctx.lineTo(sx * r, sy * r);
        ctx.lineTo(sx * (r - corner), sy * r);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  _drawReticleTag(ctx, text, cx, y, s, color) {
    ctx.save();
    ctx.font = font(9 * s, 600);
    const width = ctx.measureText(text).width + 14 * s;
    ctx.fillStyle = 'rgba(2, 12, 17, 0.64)';
    ctx.fillRect(cx - width / 2, y - 9 * s, width, 18 * s);
    ctx.strokeStyle = 'rgba(134, 227, 222, 0.22)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - width / 2, y - 9 * s, width, 18 * s);
    ctx.fillStyle = color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, y + 0.5 * s);
    ctx.restore();
  }

  _drawCCIP(ctx, game, camera, s, w, h) {
    const weapons = game.weapons;
    const player = game.player;
    if (!weapons.ccip || player.ammo.rockets <= 0) return;
    _v.copy(weapons.ccip).sub(camera.position);
    if (_v.dot(_camForward) <= 0) return;
    _v2.copy(weapons.ccip).project(camera);
    if (Math.abs(_v2.x) > 1 || Math.abs(_v2.y) > 1) return;
    const x = (_v2.x * 0.5 + 0.5) * w;
    const y = (-_v2.y * 0.5 + 0.5) * h;
    ctx.save();
    ctx.translate(x, y);
    ctx.shadowColor = 'rgba(0,0,0,.65)';
    ctx.shadowBlur = 4 * s;
    ctx.strokeStyle = C.amber;
    ctx.fillStyle = 'rgba(255,191,105,.14)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(0, 0, 9 * s, 0, TAU);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-14 * s, 0); ctx.lineTo(-5 * s, 0);
    ctx.moveTo(5 * s, 0); ctx.lineTo(14 * s, 0);
    ctx.moveTo(0, -14 * s); ctx.lineTo(0, -5 * s);
    ctx.moveTo(0, 5 * s); ctx.lineTo(0, 14 * s);
    ctx.stroke();
    ctx.fillStyle = C.amber;
    ctx.font = font(9 * s, 600);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('CCIP', 13 * s, 8 * s);
    ctx.restore();
  }

  _drawWarnings(ctx, game, cx, cy, s) {
    const player = game.player;
    const weapons = game.weapons;
    const world = game.world;
    const warnings = [];
    if (weapons.incomingCount > 0) {
      warnings.push({ text: `导弹来袭 MISSILE${weapons.incomingCount > 1 ? ' ×' + weapons.incomingCount : ''}`, color: C.red, blink: true });
    }
    const ground = world.terrainHeight(player.position.x, player.position.z);
    const clearance = player.position.y - ground;
    _ahead.copy(player.position).addScaledVector(player.forward, Math.max(120, player.speed * 1.55));
    const aheadGround = world.terrainHeight(_ahead.x, _ahead.z);
    if ((_ahead.y < aheadGround + 40) || (clearance < 170 && player.velocity.y < -12)) {
      warnings.push({ text: '拉起 PULL UP', color: C.red, blink: true });
    }
    if (player.stalled) {
      warnings.push({ text: '失速 STALL', color: C.amber, blink: false });
    }
    if (player.health <= 32) {
      warnings.push({ text: '机体受损 DAMAGE', color: C.amber, blink: false });
    }
    if (!warnings.length) return;
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < Math.min(3, warnings.length); i++) {
      const warning = warnings[i];
      const y = cy - 128 * s - i * 36 * s;
      ctx.globalAlpha = 1;
      ctx.fillStyle = 'rgba(2, 12, 17, 0.62)';
      ctx.fillRect(cx - 118 * s, y - 15 * s, 236 * s, 30 * s);
      ctx.strokeStyle = warning.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(cx - 118 * s, y - 15 * s, 236 * s, 30 * s);
      ctx.fillStyle = warning.color;
      ctx.font = font(17 * s, 600);
      ctx.fillText(warning.text, cx, y + 1 * s);
    }
    ctx.restore();
  }

  _drawLockStatus(ctx, weapons, cx, cy, s) {
    if (!weapons.selectedTarget || !weapons.player.alive) return;
    const target = weapons.selectedTarget;
    let text = '';
    let color = C.ink;
    if (!target.alive) return;
    if (weapons.locked) {
      text = weapons.player.ammo.missiles > 0 ? 'AAM LOCKED · R 发射' : 'AAM LOCKED · 无弹';
      color = C.amber;
    } else if (weapons.lockProgress > 0.015) {
      text = `锁定中 LOCK ${Math.round(weapons.lockProgress * 100)}%`;
    } else {
      text = '目标已选中 · T 切换';
    }
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = font(13 * s, 600);
    const width = ctx.measureText(text).width;
    const y = cy + 79 * s;
    ctx.fillStyle = 'rgba(2, 12, 17, 0.55)';
    ctx.fillRect(cx - width / 2 - 11 * s, y - 12 * s, width + 22 * s, 24 * s);
    ctx.strokeStyle = 'rgba(134, 227, 222, 0.18)';
    ctx.lineWidth = 1;
    ctx.strokeRect(cx - width / 2 - 11 * s, y - 12 * s, width + 22 * s, 24 * s);
    ctx.fillStyle = color;
    ctx.shadowColor = 'rgba(0,0,0,.7)';
    ctx.shadowBlur = 3 * s;
    ctx.fillText(text, cx, y);
    ctx.restore();
  }
}
