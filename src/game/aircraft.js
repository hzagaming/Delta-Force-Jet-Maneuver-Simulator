import * as THREE from 'three';
import { createJetModel, animateJetModel, disposeModel } from './models.js';
import { AFTERBURNER, FLIGHT, HOVER, MANEUVERS, PLAYER, PLAYER_SPAWN } from './constants.js';
import { DEFAULT_PLAYER_LOADOUT, getPlayerLoadout } from './fleet.js';
import { angleDelta, clamp, damp, lerp, smoothstep } from './math.js';

const FORWARD = new THREE.Vector3(0, 0, -1);
const UP = new THREE.Vector3(0, 1, 0);
const RIGHT = new THREE.Vector3(1, 0, 0);
const _forward = new THREE.Vector3();
const _euler = new THREE.Euler();
const _dq = new THREE.Quaternion();
const _hoverQuat = new THREE.Quaternion();
const TAU = Math.PI * 2;

export class PlayerAircraft {
  constructor(scene, loadoutId = DEFAULT_PLAYER_LOADOUT) {
    this.scene = scene;
    this.root = new THREE.Group();
    this.root.name = 'player-aircraft';
    this.root.visible = false;
    scene.add(this.root);
    this.group = this.root;
    this.position = this.root.position;
    this.quaternion = this.root.quaternion;
    this.parts = null;
    this.loadout = getPlayerLoadout(loadoutId);
    this.cockpitOffset = { x: 0, y: 0.35, z: -4.1 };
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
    this.maxAfterburner = false;
    this.tuning = {
      thrustScale: 1,
      afterburnerScale: 1,
      dragScale: 1,
      energyBleed: 1,
      pitchScale: 1,
      rollScale: 1,
      yawScale: 1,
      maxG: FLIGHT.maxG,
      turnRadiusScale: 1,
      stallSpeed: FLIGHT.stallSpeed,
      throttleResponse: 1,
      gravityScale: 1,
      engineSpool: 1,
      controlResponse: 1,
      pitchResponse: 1,
      rollResponse: 1,
      yawResponse: 1,
      transonicDrag: 1,
      stallSeverity: 1,
      afterburnerSeconds: AFTERBURNER.seconds,
      afterburnerRecharge: AFTERBURNER.rechargeRate,
    };
    this.abFuel = this.tuning.afterburnerSeconds;
    this.abRechargeDelay = 0;
    this.abDepleted = false;
    this.enginePower = 0.08 + this.throttle * 0.92;
    this.abPower = 0;
    this.hoverMode = false;
    this.hoverClimb = 0;
    this.maneuver = null;
    this.events = [];
    this.alive = true;
    this.health = PLAYER.maxHealth;
    this.ammo = { ...this.loadout.ammo };
    this._mountModel();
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

  setTuning(tuning = {}) {
    this.tuning = { ...this.tuning, ...tuning };
    this.abFuel = Math.min(this.abFuel, this.tuning.afterburnerSeconds);
  }

  _mountModel(axesVisible = false) {
    const parts = createJetModel({
      variant: 'player',
      aircraft: this.loadout.aircraft,
      showMissiles: this.loadout.showMissiles,
      rocketPods: this.loadout.rocketPods || 0,
    });
    this.root.add(parts.group);
    this.parts = parts;
    this.cockpitOffset = parts.cockpitOffset || this.cockpitOffset;
    if (parts.axes) parts.axes.visible = axesVisible;
  }

  setLoadout(loadoutId) {
    const next = getPlayerLoadout(loadoutId);
    if (this.parts && next.id === this.loadout.id) return;
    const axesVisible = this.parts?.axes?.visible ?? false;
    if (this.parts) {
      this.root.remove(this.parts.group);
      disposeModel(this.parts.group);
    }
    this.loadout = next;
    this._mountModel(axesVisible);
    this.ammo = { ...next.ammo };
  }

  reset() {
    this.position.set(PLAYER_SPAWN.x, PLAYER_SPAWN.y, PLAYER_SPAWN.z);
    this.quaternion.identity();
    this.speed = PLAYER_SPAWN.speed;
    this.throttle = PLAYER_SPAWN.throttle;
    this.afterburner = false;
    this.maxAfterburner = false;
    this.abFuel = this.tuning.afterburnerSeconds;
    this.abRechargeDelay = 0;
    this.abDepleted = false;
    this.enginePower = 0.08 + this.throttle * 0.92;
    this.abPower = 0;
    this.hoverMode = false;
    this.hoverClimb = 0;
    this.maneuver = null;
    this.events = [];
    this.health = PLAYER.maxHealth;
    this.alive = true;
    this.ammo = { ...this.loadout.ammo };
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

  update(dt, inputControls) {
    this.time += dt;
    if (!this.alive) return;

    const controls = this.maneuver ? this._maneuverControls() : inputControls;
    const hover = this.hoverMode;

    const pitchResponse = this.tuning.controlResponse * this.tuning.pitchResponse;
    const rollResponse = this.tuning.controlResponse * this.tuning.rollResponse;
    const yawResponse = this.tuning.controlResponse * this.tuning.yawResponse;
    this.smoothed.pitch = damp(this.smoothed.pitch, hover ? 0 : controls.pitch, 8 * pitchResponse, dt);
    this.smoothed.roll = damp(this.smoothed.roll, hover ? 0 : controls.roll, 9 * rollResponse, dt);
    this.smoothed.yaw = damp(this.smoothed.yaw, controls.yaw, 7 * yawResponse, dt);

    if (hover) {
      this.afterburner = false;
      this.maxAfterburner = false;
      this.enginePower = damp(this.enginePower, 0.12, 5, dt);
      this.abPower = damp(this.abPower, 0, 6, dt);
      this._rechargeAfterburner(dt);
      this._updateHover(dt, controls);
      this._tickTimers(dt);
      this._animate(0.1);
      return;
    }

    if (controls.throttle !== 0) {
      this.throttle = clamp(
        this.throttle + controls.throttle * FLIGHT.throttleRate * this.tuning.throttleResponse * dt,
        0, 1,
      );
    }
    const wantsAB = Boolean(controls.afterburner || controls.maxAfterburner);
    if (!wantsAB) this.abDepleted = false;
    const canAB = wantsAB && !this.abDepleted && this.abFuel > 0;
    if (canAB && this.throttle < FLIGHT.abMinThrottle) {
      this.throttle = Math.min(FLIGHT.abMinThrottle, this.throttle + 1.6 * dt);
    }
    this.afterburner = canAB && this.throttle >= FLIGHT.abMinThrottle - 0.001;
    this.maxAfterburner = this.afterburner && Boolean(controls.maxAfterburner);
    if (this.afterburner) {
      this.abFuel = Math.max(0, this.abFuel - dt);
      this.abRechargeDelay = AFTERBURNER.rechargeDelay;
      if (this.abFuel <= 0) this.abDepleted = true;
    } else {
      this._rechargeAfterburner(dt);
    }

    const spool = this.tuning.engineSpool;
    const targetPower = 0.08 + this.throttle * 0.92;
    this.enginePower = damp(this.enginePower, targetPower, 8 * spool, dt);
    const targetAb = this.afterburner ? 1 : 0;
    this.abPower = damp(this.abPower, targetAb, 7 * spool, dt);

    this.syncVectors();
    const altitude = this.position.y;
    const density = lerp(1, 0.38, smoothstep(4200, 8200, altitude));
    const abThrust = FLIGHT.abThrust * this.tuning.afterburnerScale *
      (this.maxAfterburner ? FLIGHT.maxAbMult : 1) * this.abPower;
    const thrust =
      this.enginePower * FLIGHT.dryThrust * this.tuning.thrustScale * density +
      (this.afterburner ? abThrust * density : 0);
    const induced = (
      Math.abs(this.pitchRate) * 0.085 +
      Math.abs(this.yawRate) * 0.03825 +
      Math.abs(this.rollRate) * 0.0102
    ) * this.speed * this.tuning.energyBleed;
    const mach = this.speed / 340;
    const transonic = smoothstep(0.8, 1.15, mach) * this.speed * this.speed * 0.000028 * this.tuning.transonicDrag;
    const drag = (FLIGHT.dragBase + FLIGHT.dragK * this.speed * this.speed + induced) * this.tuning.dragScale + transonic;
    this.speed += (thrust - drag - 9.81 * this.tuning.gravityScale * this.forward.y) * dt;
    this.speed = clamp(this.speed, 18, FLIGHT.maxSpeed);

    const stallSpeed = this.tuning.stallSpeed;
    const stallFrac = clamp(this.speed / stallSpeed, 0, 1);
    const authority = clamp(stallFrac, 0.16 / this.tuning.stallSeverity, 1);
    const turnRadiusScale = clamp(this.tuning.turnRadiusScale ?? 1, 0.5, 2);
    const effectiveMaxG = this.tuning.maxG / turnRadiusScale;
    const gLimitedPitch = (effectiveMaxG * 9.81) / Math.max(this.speed, 28);
    let pitchCmd = this.smoothed.pitch *
      Math.min(FLIGHT.pitchRate * this.tuning.pitchScale, gLimitedPitch) * authority;
    const highSpeed = smoothstep(0.78, 1.18, mach);
    const rollCmd = this.smoothed.roll * FLIGHT.rollRate * this.tuning.rollScale
      * lerp(0.45, 1, stallFrac) * (1 - highSpeed * 0.16);
    const yawCmd = this.smoothed.yaw * FLIGHT.yawRate * this.tuning.yawScale
      * lerp(0.35, 1, stallFrac) * (1 - highSpeed * 0.1);

    this.stalled = this.speed < stallSpeed;
    if (this.stalled) {
      const drop = (1 - stallFrac) * 0.5 * this.tuning.stallSeverity;
      pitchCmd -= drop * (0.55 + 0.45 * Math.max(0, this.smoothed.pitch));
      this.extraShake = Math.max(this.extraShake, 0.08 + 0.18 * (1 - stallFrac));
    }

    this.pitchRate = damp(this.pitchRate, pitchCmd, 10 * pitchResponse, dt);
    this.rollRate = damp(this.rollRate, rollCmd, 12 * rollResponse, dt);
    this.yawRate = damp(this.yawRate, yawCmd, 9 * yawResponse, dt);

    _euler.set(this.pitchRate * dt, -this.yawRate * dt, -this.rollRate * dt, 'XYZ');
    _dq.setFromEuler(_euler);
    this.quaternion.multiply(_dq).normalize();

    this.syncVectors();
    this.position.addScaledVector(this.forward, this.speed * dt);

    this.attitude.pitch = Math.asin(clamp(this.forward.y, -1, 1));
    this.attitude.bank = Math.atan2(-this.right.y, clamp(this.up.y, -1, 1));
    this.attitude.heading = Math.atan2(this.forward.x, -this.forward.z);
    const bankLoad = 1 / Math.max(Math.abs(Math.cos(this.attitude.bank)), 0.25);
    const pitchLoad = 1 + (this.pitchRate * this.speed) / 9.81;
    const load = clamp(this.pitchRate >= 0 ? Math.max(pitchLoad, bankLoad) : pitchLoad, -3, effectiveMaxG + 1.5);
    this.gForce = damp(this.gForce, load, 5, dt);

    if (this.maneuver) this._updateManeuverProgress(dt);
    this._tickTimers(dt);
    this._animate();
  }

  setCockpitView(active) {
    if (this.parts?.externalGun) this.parts.externalGun.visible = !active;
  }

  setHover(active) {
    if (!this.alive || this.hoverMode === active) return false;
    if (active) {
      if (this.maneuver) this._endManeuver('cancelled');
      this.hoverMode = true;
      this.hoverClimb = 0;
      this.afterburner = false;
      this.maxAfterburner = false;
    } else {
      this.hoverMode = false;
      this.hoverClimb = 0;
      if (this.speed < HOVER.exitMinSpeed) this.speed = HOVER.exitMinSpeed;
      this.throttle = Math.max(this.throttle, 0.68);
    }
    return true;
  }

  toggleHover() {
    return this.setHover(!this.hoverMode);
  }

  startManeuver(id) {
    if (!this.alive) return false;
    const def = MANEUVERS.find((item) => item.id === id);
    if (!def) return false;
    if (this.hoverMode) this.setHover(false);
    if (this.maneuver) this._endManeuver('cancelled');
    this.maneuver = {
      id: def.id, label: def.label, phase: 0, pitchAccum: 0, rollAccum: 0,
      elapsed: 0, turnStartHeading: this.attitude.heading, startAltitude: this.position.y,
    };
    this.throttle = 1;
    this.afterburner = false;
    this.maxAfterburner = false;
    return true;
  }

  cancelManeuver() {
    if (!this.maneuver) return false;
    this._endManeuver('cancelled');
    return true;
  }

  getManeuverPhaseLabel() {
    const m = this.maneuver;
    if (!m) return '';
    if (m.phase === 99) return '自动改平';
    const labels = {
      loop: ['拉起爬升'],
      immelmann: ['半筋斗', '半滚转'],
      splits: ['半滚倒转', '半筋斗'],
      roll: ['横滚'],
      break: ['压坡度', '急转'],
      highyoyo: ['压坡度', '拉起爬升', '推杆改平'],
      lowyoyo: ['压坡度', '推杆下降', '拉起改平'],
    };
    return labels[m.id]?.[m.phase] ?? '';
  }

  _updateHover(dt, controls) {
    const vertical = controls.climb !== controls.descend
      ? (controls.climb ? 1 : -1)
      : clamp(controls.throttle, -1, 1);
    this.hoverClimb = damp(this.hoverClimb, vertical * HOVER.climbRate, HOVER.climbAccel, dt);
    this.speed = damp(this.speed, 0, HOVER.brakeRate, dt);
    if (this.speed < 0.75) this.speed = 0;

    if (controls.yaw !== 0) {
      _euler.set(0, -controls.yaw * HOVER.yawRate * dt, 0, 'YXZ');
      _hoverQuat.setFromEuler(_euler);
      this.quaternion.multiply(_hoverQuat).normalize();
      this.syncVectors();
    }
    const heading = Math.atan2(this.forward.x, -this.forward.z);
    _euler.set(0, -heading, 0, 'YXZ');
    _hoverQuat.setFromEuler(_euler);
    this.quaternion.slerp(_hoverQuat, 1 - Math.exp(-HOVER.levelRate * dt));
    this.quaternion.normalize();

    this.pitchRate = damp(this.pitchRate, 0, 8, dt);
    this.rollRate = damp(this.rollRate, 0, 8, dt);
    this.yawRate = damp(this.yawRate, 0, 8, dt);

    this.syncVectors();
    this.position.addScaledVector(this.forward, this.speed * dt);
    this.position.y += this.hoverClimb * dt;
    this.velocity.copy(this.forward).multiplyScalar(this.speed);
    this.velocity.y += this.hoverClimb;

    this.stalled = false;
    this.gForce = damp(this.gForce, 1, 4, dt);
    this.attitude.pitch = Math.asin(clamp(this.forward.y, -1, 1));
    this.attitude.bank = Math.atan2(-this.right.y, clamp(this.up.y, -1, 1));
    this.attitude.heading = Math.atan2(this.forward.x, -this.forward.z);
  }

  _maneuverControls() {
    const m = this.maneuver;
    const c = { pitch: 0, roll: 0, yaw: 0, throttle: 0, afterburner: false };
    if (!m) return c;
    if (m.phase === 99) {
      c.roll = clamp(-this.attitude.bank * 2.4, -1, 1);
      c.pitch = clamp(-this.attitude.pitch * 2.2, -1, 1);
      return c;
    }
    switch (m.id) {
      case 'loop':
        c.pitch = 1;
        break;
      case 'immelmann':
        if (m.phase === 0) c.pitch = 1;
        else c.roll = 1;
        break;
      case 'splits':
        if (m.phase === 0) c.roll = 1;
        else c.pitch = 1;
        break;
      case 'roll':
        c.roll = 1;
        break;
      case 'break':
        if (m.phase === 0) c.roll = 1;
        else if (m.phase === 1) c.pitch = 1;
        else c.roll = this.attitude.bank > 0 ? -1 : 1;
        break;
      case 'highyoyo':
      case 'lowyoyo':
        if (m.phase === 0) {
          c.roll = 1;
        } else if (m.phase === 1) {
          const targetBank = m.id === 'highyoyo' ? 0.85 : 0.45;
          c.roll = clamp((targetBank - this.attitude.bank) * 2.2, -0.6, 0.6);
          c.pitch = m.id === 'highyoyo' ? 1 : -1;
          c.yaw = m.id === 'lowyoyo' ? 1 : 0.15;
        } else if (m.phase === 2) {
          c.roll = clamp(-this.attitude.bank * 2.4, -1, 1);
          const desiredVy = clamp((m.startAltitude - this.position.y) * 0.5, -120, 120);
          c.pitch = clamp((desiredVy - this.velocity.y) * 0.012, -0.9, 0.9);
        }
        break;
      default:
        break;
    }
    return c;
  }

  _updateManeuverProgress(dt) {
    const m = this.maneuver;
    if (!m) return;
    m.elapsed += dt;
    m.pitchAccum += this.pitchRate * dt;
    m.rollAccum += this.rollRate * dt;
    if (m.elapsed > 20) {
      this._endManeuver('aborted');
      return;
    }
    if (m.phase === 99) {
      if (
        Math.abs(this.attitude.bank) < 0.035 && Math.abs(this.attitude.pitch) < 0.04 &&
        Math.abs(this.rollRate) < 0.15 && Math.abs(this.pitchRate) < 0.15
      ) this._endManeuver('complete');
      return;
    }
    switch (m.id) {
      case 'loop':
        if (m.pitchAccum >= TAU) m.phase = 99;
        break;
      case 'immelmann':
        if (m.phase === 0) {
          if (m.pitchAccum >= Math.PI) {
            m.phase = 1;
            m.rollAccum = 0;
          }
        } else if (m.rollAccum >= Math.PI) {
          m.phase = 99;
        }
        break;
      case 'splits':
        if (m.phase === 0) {
          if (m.rollAccum >= Math.PI) {
            m.phase = 1;
            m.pitchAccum = 0;
          }
        } else if (m.pitchAccum >= Math.PI) {
          m.phase = 99;
        }
        break;
      case 'roll':
        if (m.rollAccum >= TAU) m.phase = 99;
        break;
      case 'break':
        if (m.phase === 0) {
          if (Math.abs(this.attitude.bank) >= 1.15) {
            m.phase = 1;
            m.turnStartHeading = this.attitude.heading;
            m.pitchAccum = 0;
          }
        } else if (m.phase === 1) {
          if (Math.abs(angleDelta(m.turnStartHeading, this.attitude.heading)) >= Math.PI / 2) m.phase = 99;
        }
        break;
      case 'highyoyo':
      case 'lowyoyo': {
        const high = m.id === 'highyoyo';
        if (m.phase === 0) {
          if (this.attitude.bank >= (high ? 0.85 : 0.55)) {
            m.phase = 1;
            m.turnStartHeading = this.attitude.heading;
          }
        } else if (m.phase === 1) {
          const turned = Math.abs(angleDelta(m.turnStartHeading, this.attitude.heading)) >= 0.45;
          const changedAltitude = high
            ? this.position.y - m.startAltitude >= 80
            : m.startAltitude - this.position.y >= 80;
          if (turned && changedAltitude) m.phase = 2;
        } else if (m.phase === 2) {
          if (
            Math.abs(this.position.y - m.startAltitude) < 30 &&
            Math.abs(this.velocity.y) < 18 &&
            Math.abs(this.attitude.pitch) < 0.35
          ) m.phase = 99;
        }
        break;
      }
      default:
        this._endManeuver('cancelled');
        break;
    }
  }

  _endManeuver(status) {
    if (!this.maneuver) return;
    this.events.push({ type: 'maneuver', status, label: this.maneuver.label });
    this.maneuver = null;
  }

  _rechargeAfterburner(dt) {
    this.abRechargeDelay = Math.max(0, this.abRechargeDelay - dt);
    if (this.abRechargeDelay <= 0) {
      this.abFuel = Math.min(this.tuning.afterburnerSeconds, this.abFuel + this.tuning.afterburnerRecharge * dt);
    }
  }

  _tickTimers(dt) {
    this.invulnerable = Math.max(0, this.invulnerable - dt);
    this.damageFlash = Math.max(0, this.damageFlash - dt * 1.7);
    this.extraShake = Math.max(0, this.extraShake - dt * 2.5);
    this.hitMarker = Math.max(0, this.hitMarker - dt);
    this.killMarker = Math.max(0, this.killMarker - dt);
  }

  _animate(throttleOverride = null) {
    animateJetModel(this.parts, {
      throttle: throttleOverride ?? this.throttle,
      afterburner: this.afterburner,
      maxAfterburner: this.maxAfterburner,
      pitch: this.smoothed.pitch,
      roll: this.smoothed.roll,
    }, this.time);
    if (this.parts.axes) this.parts.axes.quaternion.copy(this.quaternion).invert();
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
