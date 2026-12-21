import * as THREE from 'three';
import { CAMERA } from './constants.js';
import { clamp, damp } from './math.js';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const _desiredPos = new THREE.Vector3();
const _lookAt = new THREE.Vector3();
const _up = new THREE.Vector3();
const _dummy = new THREE.PerspectiveCamera();
const _targetQuat = new THREE.Quaternion();

export class CameraController {
  constructor(camera, heightAt) {
    this.camera = camera;
    this.heightAt = heightAt;
    this.mode = 'chase';
    this.time = 0;
    this.menuTime = 0;
    this.deathTime = 0;
    this.shakeSeed = Math.random() * 100;
    this._snapNext = true;
  }

  toggleMode() {
    this.mode = this.mode === 'chase' ? 'cockpit' : 'chase';
    this._snapNext = true;
    return this.mode;
  }

  snapFlight(player) {
    this._snapNext = false;
    this._computeTarget(player, true);
    this.camera.position.copy(_desiredPos);
    this.camera.quaternion.copy(_targetQuat);
    this.camera.fov = this.mode === 'chase' ? CAMERA.chaseFov : CAMERA.cockpitFov;
    this.camera.updateProjectionMatrix();
  }

  _computeTarget(player, immediate = false) {
    if (this.mode === 'cockpit') {
      const cockpitOffset = player.cockpitOffset || CAMERA.cockpitOffset;
      _desiredPos.set(cockpitOffset.x, cockpitOffset.y, cockpitOffset.z).applyQuaternion(player.quaternion).add(player.position);
      _targetQuat.copy(player.quaternion);
    } else {
      _desiredPos.copy(CAMERA.chaseOffset).applyQuaternion(player.quaternion).add(player.position);
      _lookAt.copy(player.position).addScaledVector(player.forward, 32);
      _up.copy(WORLD_UP).lerp(player.up, 0.42).normalize();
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

  updateFlight(dt, player) {
    this.time += dt;
    if (this._snapNext) this.snapFlight(player);
    this._computeTarget(player);
    // Position is rigidly attached to the airframe so the camera never falls
    // behind at speed. Orientation keeps a small amount of damping in chase view.
    this.camera.position.copy(_desiredPos);
    if (this.mode === 'cockpit') {
      this.camera.quaternion.copy(_targetQuat);
    } else {
      this.camera.quaternion.slerp(_targetQuat, 1 - Math.exp(-10 * dt));
    }

    const speedFrac = clamp((player.speed - 80) / (430 - 80), 0, 1);
    const fovTarget = this.mode === 'cockpit'
      ? CAMERA.cockpitFov + speedFrac * 7
      : CAMERA.chaseFov + speedFrac * 13 + (player.afterburner ? 4 : 0);
    this.camera.fov = damp(this.camera.fov, fovTarget, 3.2, dt);
    this.camera.updateProjectionMatrix();

    // Gentle engine/afterburner shake plus weapon recoil.
    const shake = (player.afterburner ? 0.035 : 0.008) * speedFrac + player.extraShake * 0.13;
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
