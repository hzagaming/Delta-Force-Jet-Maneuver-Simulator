import * as THREE from 'three';
import { AFTERBURNER } from './constants.js';
import { clamp, damp } from './math.js';

const _target = new THREE.Vector3();
const _direction = new THREE.Vector3();
const _local = new THREE.Vector3();
const _up = new THREE.Vector3();
const _qInv = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _dummy = new THREE.PerspectiveCamera();

export class DogfightAssistant {
  constructor(game) {
    this.game = game;
    this.enabled = false;
    this.suggestionId = 'pursue';
    this.suggestionLabel = '水平追击';
    this.missileTimer = 0;
    this.flareTimer = 0;
    this.side = 1;
  }

  reset() {
    this.enabled = false;
    this.suggestionId = 'pursue';
    this.suggestionLabel = '水平追击';
    this.missileTimer = 0;
    this.flareTimer = 0;
  }

  toggle() {
    const player = this.game.player;
    this.enabled = !this.enabled;
    if (this.enabled) {
      if (player.hoverMode) player.setHover(false);
      if (player.maneuver) player.cancelManeuver();
      this.game.ui.radio('AI 自动狗斗：开启。按 F 或飞行键接管。');
    } else {
      if (player.maneuver) player.cancelManeuver();
        this.game.ui.radio('AI 自动狗斗：关闭，手动操控。');
    }
    return this.enabled;
  }

  update(dt) {
    if (this.game.mode !== 'god') return;
    this.missileTimer = Math.max(0, this.missileTimer - dt);
    this.flareTimer = Math.max(0, this.flareTimer - dt);

    const enemy = this.game._godEnemy();
    this._updateSuggestion(enemy);
    if (!this.enabled) return;
    this._autoFire(enemy);
  }

  updateAutoFlight(dt) {
    const player = this.game.player;
    if (!player.alive) return;
    const enemy = this.game._godEnemy();
    let dist = Infinity;

    if (enemy) {
      dist = player.position.distanceTo(enemy.position);
      const lead = clamp(dist / 650, 0, 1.25) * 0.34;
      _target.copy(enemy.position).addScaledVector(enemy.velocity, lead);
      _direction.copy(_target).sub(player.position).normalize();
      if (dist < 220) {
        _direction.addScaledVector(player.right, this.side * 0.85)
          .addScaledVector(_up.set(0, 1, 0), 0.16).normalize();
      }
    } else {
      _direction.set(0, 0, -1).applyQuaternion(player.quaternion);
    }

    if (player.position.y < 360) {
      _direction.y = Math.max(_direction.y, 0.4);
      _direction.normalize();
    }
    if (player.position.y > 6200) {
      _direction.y = Math.min(_direction.y, -0.25);
      _direction.normalize();
    }

    _qInv.copy(player.quaternion).invert();
    _local.copy(_direction).applyQuaternion(_qInv);
    let bank;
    if (_local.z < 0.2) {
      bank = Math.atan2(_local.x, Math.max(0.18, -_local.z));
    } else {
      if (Math.abs(_local.x) > 0.05) this.side = Math.sign(_local.x);
      bank = this.side * 1.0;
    }
    bank = clamp(bank, -1.05, 1.05);
    _up.set(0, 1, 0).applyAxisAngle(_direction, bank);
    _dummy.position.copy(player.position);
    _dummy.up.copy(_up);
    _dummy.lookAt(_target.copy(player.position).add(_direction));
    _qTarget.copy(_dummy.quaternion);
    const maxG = player.tuning?.maxG ?? 14;
    const maxTurn = clamp((maxG * 9.81) / Math.max(player.speed, 100), 0.3, 1.3);
    player.quaternion.rotateTowards(_qTarget, maxTurn * dt);

    player.hoverMode = false;
    player.maneuver = null;
    player.speed = damp(player.speed, dist < 500 ? 232 : 252, 0.9, dt);
    player.throttle = 1;
    const wantAfterburner = player.abFuel > 0 && (dist > 900 || player.speed < 218);
    player.afterburner = wantAfterburner;
    player.maxAfterburner = false;
    if (wantAfterburner) {
      player.abFuel = Math.max(0, player.abFuel - dt);
      player.abRechargeDelay = AFTERBURNER.rechargeDelay;
    } else {
      player._rechargeAfterburner(dt);
    }

    player.forward.set(0, 0, -1).applyQuaternion(player.quaternion);
    player.right.set(1, 0, 0).applyQuaternion(player.quaternion);
    player.up.set(0, 1, 0).applyQuaternion(player.quaternion);
    player.velocity.copy(player.forward).multiplyScalar(player.speed);
    player.position.addScaledVector(player.velocity, dt);
    player.attitude.pitch = Math.asin(clamp(player.forward.y, -1, 1));
    player.attitude.bank = Math.atan2(-player.right.y, clamp(player.up.y, -1, 1));
    player.attitude.heading = Math.atan2(player.forward.x, -player.forward.z);
    player.gForce = damp(player.gForce, player.speed < 180 ? 2 : 4.5, 4, dt);
    player.time += dt;
    player._tickTimers(dt);
    player._animate();
  }

  _updateSuggestion(enemy) {
    if (!enemy) {
      this.suggestionId = 'pursue';
      this.suggestionLabel = '巡航待机';
      return;
    }
    const player = this.game.player;
    const dist = player.position.distanceTo(enemy.position);
    const weapons = this.game.weapons;
    const incoming = weapons.countIncomingMissiles();
    const toPlayer = _direction.copy(player.position).sub(enemy.position).normalize();
    const enemyAim = toPlayer.dot(enemy.forward);
    const enemyBehind = dist < 1900 && enemyAim > 0.35;

    if (incoming > 0) {
      this.suggestionId = 'break';
      this.suggestionLabel = '急转规避';
    } else if (enemyBehind) {
      this.suggestionId = 'break';
      this.suggestionLabel = '急转规避';
    } else if (dist < 1800 && player.speed > enemy.speed + 24) {
      this.suggestionId = 'highyoyo';
      this.suggestionLabel = '高悠悠';
    } else if (dist < 1800 && player.speed + 24 < enemy.speed) {
      this.suggestionId = 'lowyoyo';
      this.suggestionLabel = '低悠悠';
    } else {
      this.suggestionId = 'pursue';
      this.suggestionLabel = '水平追击';
    }
  }

  _autoFire(enemy) {
    if (!enemy) return;
    const player = this.game.player;
    const weapons = this.game.weapons;
    if (weapons.countIncomingMissiles() > 0 && this.flareTimer <= 0 && player.ammo.flares > 0) {
      weapons.releaseFlares();
      this.flareTimer = 1.8;
    }
    if (weapons.locked && player.ammo.missiles > 0 && this.missileTimer <= 0) {
      weapons.tryFireMissile(false);
      this.missileTimer = 4.2;
    }
    if (player.maneuver) return;
    _target.copy(enemy.position).sub(player.position);
    const dist = _target.length();
    _target.divideScalar(Math.max(dist, 0.001));
    if (dist < 1650 && _target.dot(player.forward) > 0.985) {
      if (weapons.godWeapon === 'rocket') weapons.tryFireRocket(false);
      else weapons.tryFireGun(false);
    }
  }

}
