import * as THREE from 'three';
import { createJetModel, animateJetModel } from './models.js';
import { FLIGHT, PLAYER, PLAYER_SPAWN } from './constants.js';
import { clamp, damp, lerp, smoothstep } from './math.js';

const FORWARD = new THREE.Vector3(0, 0, -1);
const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const _forward = new THREE.Vector3();
const _euler = new THREE.Euler();
const _dq = new THREE.Quaternion();

export class PlayerAircraft {
  constructor(scene) {
    const parts = createJetModel({ variant: 'player', showMissiles: true });
    this.parts = parts;
    this.group = parts.group;
    this.group.visible = false;
    scene.add(this.group);
    this.position = this.group.position;
    this.quaternion = this.group.quaternion;
    this.velocity = new THREE.Vector3();
    this.forward = new THREE.Vector3(0, 0, -1);
    this.right = new THREE.Vector3(1, 0, 0);
    this.up = new THREE.Vector3(0, 1, 0);
    this.attitude = { pitch: 0, bank: 0, heading: 0 };
    this.smoothed = { pitch: 0, roll: 0, yaw: 0 };
    this.pitchRate = 0;
    this.rollRate = 0;
    this.yawRate = 0;
    this.speed = PLAYER_SPAWN.speed;
    this.throttle = PLAYER_SPAWN.throttle;
    this.afterburner = false;
    this.alive = true;
    this.health = PLAYER.maxHealth;
    this.ammo = { ...PLAYER.ammo };
    this.gForce = 1;
    this.stalled = false;
    this.time = 0;
    this.invulnerable = 0;
    this.damageFlash = 0;
    this.extraShake = 0;
    this.hitMarker = 0;
    this.killMarker = 0;
    this.reset();
  }

  reset() {
    this.position.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    this.quaternion.identity();
    this.speed = PLAYER_SPAWN.speed;
    this.throttle = PLAYER_SPAWN.throttle;
    this.afterburner = false;
    this.health = PLAYER.maxHealth;
    this.alive = true;
    this.ammo = { ...PLAYER.ammo };
    this.smoothed.pitch = 0;
    this.smoothed.roll = 0;
    this.smoothed.yaw = 0;
    this.pitchRate = 0;
    this.rollRate = 0;
    this.yawRate = 0;
    this.gForce = 1;
    this.stalled = false;
    this.invulnerable = 1.5;
    this.damageFlash = 0;
    this.hitMarker = 0;
    this.killMarker = 0;
    this.parts.missiles.forEach((m) => { m.visible = true; });
    this.syncVectors();
  }

  show(visible) {
    this.group.visible = visible;
  }

  syncVectors() {
    this.forward.copy(FORWARD).applyQuaternion(this.quaternion);
    this.right.copy(RIGHT).applyQuaternion(this.quaternion);
    this.up.copy(UP).applyQuaternion(this.quaternion);
    this.velocity.copy(this.forward).multiplyScalar(this.speed);
  }

  update(dt, controls) {
    this.time += dt;
    if (!this.alive) return;

    this.smoothed.pitch = damp(this.smoothed.pitch, controls.pitch, 8, dt);
    this.smoothed.roll = damp(this.smoothed.roll, controls.roll, 9, dt);
    this.smoothed.yaw = damp(this.smoothed.yaw, controls.yaw, 7, dt);

    if (controls.throttle !== 0) {
      this.throttle = clamp(this.throttle + controls.throttle * FLIGHT.throttleRate * dt, 0, 1);
    }
    const wantsAB = Boolean(controls.afterburner);
    if (wantsAB && this.throttle < FLIGHT.abMinThrottle) {
      this.throttle = Math.min(FLIGHT.abMinThrottle, this.throttle + 1.6 * dt);
    }
    this.afterburner = wantsAB && this.throttle >= FLIGHT.abMinThrottle - 0.001;

    this.syncVectors();
    const altitude = this.position.y;
    const density = lerp(1, 0.38, smoothstep(4200, 8200, altitude));
    const thrust =
      (0.08 + this.throttle * 0.92) * FLIGHT.dryThrust * density +
      (this.afterburner ? FLIGHT.abThrust * density : 0);
    const induced = (Math.abs(this.pitchRate) + Math.abs(this.yawRate) * 0.45 + Math.abs(this.rollRate) * 0.12) *
      this.speed * 0.085;
    const drag = FLIGHT.dragBase + FLIGHT.dragK * this.speed * this.speed + induced;
    this.speed += (thrust - drag - 9.81 * this.forward.y) * dt;
    this.speed = clamp(this.speed, 18, FLIGHT.maxSpeed);

    const stallFrac = clamp(this.speed / FLIGHT.stallSpeed, 0, 1);
    const authority = clamp(stallFrac, 0.16, 1);
    const gLimitedPitch = (FLIGHT.maxG * 9.81) / Math.max(this.speed, 28);
    let pitchCmd = this.smoothed.pitch * Math.min(FLIGHT.pitchRate, gLimitedPitch) * authority;
    const rollCmd = this.smoothed.roll * FLIGHT.rollRate * lerp(0.45, 1, stallFrac);
    const yawCmd = this.smoothed.yaw * FLIGHT.yawRate * lerp(0.35, 1, stallFrac);

    this.stalled = this.speed < FLIGHT.stallSpeed;
    if (this.stalled) {
      const drop = (1 - stallFrac) * 0.5;
      pitchCmd -= drop * (0.55 + 0.45 * Math.max(0, this.smoothed.pitch));
    }

    this.pitchRate = damp(this.pitchRate, pitchCmd, 10, dt);
    this.rollRate = damp(this.rollRate, rollCmd, 12, dt);
    this.yawRate = damp(this.yawRate, yawCmd, 9, dt);

    _euler.set(this.pitchRate * dt, -this.yawRate * dt, -this.rollRate * dt, 'XYZ');
    _dq.setFromEuler(_euler);
    this.quaternion.multiply(_dq).normalize();

    this.syncVectors();
    this.position.addScaledVector(this.forward, this.speed * dt);

    const load = clamp(1 + (this.pitchRate * this.speed) / 9.81, -3, 15.5);
    this.gForce = damp(this.gForce, load, 5, dt);
    this.attitude.pitch = Math.asin(clamp(this.forward.y, -1, 1));
    this.attitude.bank = Math.atan2(-this.right.y, clamp(this.up.y, -1, 1));
    this.attitude.heading = Math.atan2(this.forward.x, -this.forward.z);

    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.7);
    this.extraShake = Math.max(0, this.extraShake - dt * 2.5);
    this.hitMarker = Math.max(0, this.hitMarker - dt);
    this.killMarker = Math.max(0, this.killMarker - dt);

    animateJetModel(this.parts, {
      throttle: this.throttle,
      afterburner: this.afterburner,
      pitch: this.smoothed.pitch,
      roll: this.smoothed.roll,
    }, this.time);
  }

  takeDamage(amount) {
    if (!this.alive || this.invulnerable > 0) return false;
    this.health = Math.max(0, this.health - amount);
    this.damageFlash = Math.min(1, this.damageFlash + amount / 35 + 0.25);
    this.extraShake = Math.min(1, this.extraShake + amount / 80);
    if (this.health <= 0) {
      this.alive = false;
    }
    return true;
  }

  getAltitude() {
    return this.position.y;
  }

  getSpeedKmh() {
    return this.speed * 3.6;
  }

  get forward3() {
    return _forward.copy(this.forward);
  }
}
