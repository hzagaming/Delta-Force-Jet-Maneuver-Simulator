import * as THREE from 'three';
import { CAMERA } from './constants.js';
import { clamp, damp } from './math.js';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _desiredPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _up = new THREE.Vector3();
const _dummy = new THREE.PerspectiveCamera();
const _targetQuat = new THREE.Quaternion();
const _godLine = new THREE.Vector3();
const _godPerp = new THREE.Vector3();
const _godRef = new THREE.Vector3();
const _followPos = new THREE.Vector3();

export class CameraController {
  constructor(camera, heightAt) {
    this.camera = camera;
    this.heightAt = heightAt;
    this.mode = 'chase';
    this.time = 0;
    this.menuTime = 0;
    this.deathTime = 0;
    this.shakeSeed = Math.random() * 100;
    this.godZoom = 1;
    this.godYaw = 0;
    this.godPitch = 0;
    this.godFreeLook = false;
    this.aiming = false;
    this.following = false;
    this.followQuat = new THREE.Quaternion();
    this._followReady = false;
    this.godSide = new THREE.Vector3(1, 0, 0);
    this._godSideReady = false;
    this._snapNext = true;
    this.tuning = {
      chaseFov: CAMERA.chaseFov,
      cockpitFov: CAMERA.cockpitFov,
      godFov: CAMERA.godFov,
      chaseDistance: 1,
      cameraShake: 1,
      godSway: 1,
      godLookSensitivity: 1,
      aimZoom: 0.65,
    };
  }

  setTuning(tuning) {
    this.tuning = { ...this.tuning, ...tuning };
  }

  cycleMode(modes = ['chase', 'cockpit']) {
    const index = modes.indexOf(this.mode);
    this.mode = modes[(index + 1) % modes.length] || modes[0];
    this._snapNext = true;
    return this.mode;
  }

  snapFlight(player, enemy = null) {
    this._snapNext = false;
    if (this.mode === 'god') {
      this._computeGodTarget(player, enemy);
      this.camera.position.copy(_desiredPos);
      this.camera.quaternion.copy(_targetQuat);
      this.camera.fov = this.tuning.godFov;
      this.camera.updateProjectionMatrix();
      return;
    }
    this._computeTarget(player, true);
    if (this.following && this.mode === 'chase') {
      this.followQuat.copy(player.quaternion);
      this._followReady = true;
    }
    this.camera.position.copy(_desiredPos);
    this.camera.quaternion.copy(_targetQuat);
    const baseFov = this.mode === 'chase' ? this.tuning.chaseFov : this.tuning.cockpitFov;
    this.camera.fov = baseFov * (this.aiming ? this.tuning.aimZoom : 1);
    this.camera.updateProjectionMatrix();
  }

  zoomGod(steps) {
    this.godZoom = clamp(this.godZoom * (steps > 0 ? 1.12 : 0.89), 0.55, 1.8);
  }

  resetGodView() {
    this.godZoom = 1;
    this.godYaw = 0;
    this.godPitch = 0;
    this.godFreeLook = false;
    this._godSideReady = false;
  }

  orbitGod(dx, dy) {
    this.godYaw = clamp(this.godYaw - dx * 0.0042 * this.tuning.godLookSensitivity, -Math.PI * 1.5, Math.PI * 1.5);
    this.godPitch = clamp(this.godPitch + dy * 0.003, -0.75, 1.05);
  }

  setGodFreeLook(active) {
    this.godFreeLook = active;
  }

  setFollow(active) {
    if (this.following === Boolean(active)) return;
    this.following = Boolean(active);
    this._followReady = false;
  }

  _computeGodTarget(player, enemy) {
    _lookAt.copy(player.position);
    if (enemy) _lookAt.add(enemy.position).multiplyScalar(0.5);
    const separation = enemy ? player.position.distanceTo(enemy.position) : 0;
    const distance = clamp(clamp(separation * 1.0, 55, 760) * this.godZoom, 35, 1300);
    const elevation = clamp(0.46 + this.godPitch, -0.4, 1.35);
    const horizontal = Math.cos(elevation);
    const vertical = Math.sin(elevation);

    if (enemy) {
      _godLine.set(enemy.position.x - player.position.x, 0, enemy.position.z - player.position.z);
    } else {
      _godLine.set(1, 0, 0);
    }
    if (_godLine.lengthSq() < 1) _godLine.copy(player.right);
    _godLine.normalize();
    _godPerp.set(-_godLine.z, 0, _godLine.x);
    if (!this._godSideReady) {
      _godRef.set(-player.forward.z, 0, player.forward.x);
      if (_godRef.lengthSq() < 0.05) _godRef.copy(player.right);
      if (_godPerp.dot(_godRef) < 0) _godPerp.negate();
      this._godSideReady = true;
    } else if (_godPerp.dot(this.godSide) < 0) {
      _godPerp.negate();
    }
    this.godSide.copy(_godPerp);
    const sway = this.godFreeLook ? 0 : Math.sin(this.time * 0.24) * 0.18 * this.tuning.godSway;
    _godPerp.applyAxisAngle(WORLD_UP, this.godYaw + sway);

    _desiredPos.set(
      _lookAt.x + _godPerp.x * distance * horizontal,
      _lookAt.y + distance * vertical,
      _lookAt.z + _godPerp.z * distance * horizontal,
    );
    const ground = this.heightAt(_desiredPos.x, _desiredPos.z) + 12;
    if (_desiredPos.y < ground) _desiredPos.y = ground;
    _dummy.position.copy(_desiredPos);
    _dummy.up.copy(WORLD_UP);
    _dummy.lookAt(_lookAt);
    _targetQuat.copy(_dummy.quaternion);
  }

  _computeTarget(player, immediate = false) {
    if (this.mode === 'cockpit') {
      const cockpitOffset = player.cockpitOffset || CAMERA.cockpitOffset;
      _desiredPos.set(cockpitOffset.x, cockpitOffset.y, cockpitOffset.z).applyQuaternion(player.quaternion).add(player.position);
      _targetQuat.copy(player.quaternion);
    } else {
      _desiredPos.copy(CAMERA.chaseOffset).multiplyScalar(this.tuning.chaseDistance)
        .applyQuaternion(player.quaternion).add(player.position);
      _lookAt.copy(player.position).addScaledVector(player.forward, 32);
      _up.copy(WORLD_UP).lerp(player.up, this.following ? 0.24 : 0.42).normalize();
      if (_up.lengthSq() < 0.1) _up.copy(player.up);
      _dummy.position.copy(_desiredPos);
      _dummy.up.copy(_up);
      _dummy.lookAt(_lookAt);
      _targetQuat.copy(_dummy.quaternion);
    }
    const ground = this.heightAt(_desiredPos.x, _desiredPos.z) + 2.6;
    if (_desiredPos.y < ground) _desiredPos.y = ground;
    if (immediate) {
      this.camera.position.copy(_desiredPos);
      this.camera.quaternion.copy(_targetQuat);
    }
  }

  updateFlight(dt, player, enemy = null) {
    this.time += dt;
    if (this.mode === 'god') {
      if (this._snapNext) this.snapFlight(player, enemy);
      if (!this.godFreeLook) {
        const decay = Math.exp(-5.5 * dt);
        this.godYaw *= decay;
        this.godPitch *= decay;
      }
      this._computeGodTarget(player, enemy);
      this.camera.position.copy(_desiredPos);
      this.camera.quaternion.slerp(_targetQuat, 1 - Math.exp(-7 * dt));
      this.camera.fov = damp(this.camera.fov, this.tuning.godFov, 3.2, dt);
      this.camera.updateProjectionMatrix();
      return;
    }
    if (this._snapNext) this.snapFlight(player);
    this._computeTarget(player);
    if (this.following && this.mode !== 'cockpit') {
      if (!this._followReady) {
        this.followQuat.copy(player.quaternion);
        this._followReady = true;
      } else {
        this.followQuat.slerp(player.quaternion, 1 - Math.exp(-12 * dt));
      }
      _followPos.copy(CAMERA.chaseOffset).multiplyScalar(this.tuning.chaseDistance)
        .applyQuaternion(this.followQuat).add(player.position);
      this.camera.position.copy(_followPos);
      _lookAt.copy(player.position);
      _up.copy(WORLD_UP).lerp(player.up, 0.18).normalize();
      _dummy.position.copy(_followPos);
      _dummy.up.copy(_up);
      _dummy.lookAt(_lookAt);
      _targetQuat.copy(_dummy.quaternion);
      this.camera.quaternion.copy(_targetQuat);
    } else {
      this.camera.position.copy(_desiredPos);
      if (this.mode === 'cockpit') {
        this.camera.quaternion.copy(_targetQuat);
      } else {
        this.camera.quaternion.slerp(_targetQuat, 1 - Math.exp(-10 * dt));
      }
    }

    const speedFrac = clamp((player.speed - 80) / (430 - 80), 0, 1);
    const baseFov = this.mode === 'cockpit'
      ? this.tuning.cockpitFov + speedFrac * 7
      : this.tuning.chaseFov + speedFrac * 13 + (player.afterburner ? 4 : 0);
    const fovTarget = baseFov * (this.aiming ? this.tuning.aimZoom : 1);
    this.camera.fov = damp(this.camera.fov, fovTarget, 4.5, dt);
    this.camera.updateProjectionMatrix();

    // Gentle engine/afterburner shake plus weapon recoil.
    const shake = ((player.afterburner ? 0.035 : 0.008) * speedFrac + player.extraShake * 0.13) * this.tuning.cameraShake;
    if (shake > 0.0005) {
      const t = this.time * 37 + this.shakeSeed;
      this.camera.position.x += Math.sin(t * 1.3) * shake;
      this.camera.position.y += Math.sin(t * 1.7 + 1.3) * shake;
      this.camera.position.z += Math.sin(t * 1.1 + 2.6) * shake;
    }
    const ground = this.heightAt(this.camera.position.x, this.camera.position.z) + 1.8;
    if (this.camera.position.y < ground) this.camera.position.y = ground;
  }

  updateMenu(dt, showcase) {
    this.menuTime += dt;
    const angle = this.menuTime * 0.075 + 2.6;
    const radius = 29 + Math.sin(this.menuTime * 0.07) * 3;
    const height = 5.5 + Math.sin(this.menuTime * 0.13) * 2.2;
    _desiredPos.set(
      showcase.position.x + Math.cos(angle) * radius,
      showcase.position.y + height,
      showcase.position.z + Math.sin(angle) * radius,
    );
    this.camera.position.copy(_desiredPos);
    this.camera.up.copy(WORLD_UP);
    _lookAt.copy(showcase.position).addScaledVector(showcase.forward, 4);
    _lookAt.y += 1.0;
    this.camera.lookAt(_lookAt);
    this.camera.fov = 38 + Math.sin(this.menuTime * 0.09) * 3;
    this.camera.updateProjectionMatrix();
  }

  startDeath(position) {
    this.deathPosition = position.clone();
    this.deathTime = 0;
  }

  updateDeath(dt) {
    this.deathTime += dt;
    const angle = this.deathTime * 0.24 + 1.2;
    const radius = 26 + this.deathTime * 5;
    const height = 10 + this.deathTime * 2.4;
    this.camera.position.set(
      this.deathPosition.x + Math.cos(angle) * radius,
      this.deathPosition.y + height,
      this.deathPosition.z + Math.sin(angle) * radius,
    );
    const ground = this.heightAt(this.camera.position.x, this.camera.position.z) + 3;
    if (this.camera.position.y < ground) this.camera.position.y = ground;
    this.camera.up.copy(WORLD_UP);
    this.camera.lookAt(this.deathPosition);
    this.camera.fov = 50;
    this.camera.updateProjectionMatrix();
  }
}
