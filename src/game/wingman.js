import * as THREE from 'three';
import { createJetModel, animateJetModel } from './models.js';

const FORMATION_OFFSET = new THREE.Vector3(-15, 0.4, -4);
const _target = new THREE.Vector3();
const _dir = new THREE.Vector3();

export class Wingman {
  constructor(game) {
    this.game = game;
    this.scene = game.scene;
    this.model = createJetModel({ variant: 'ally', aircraft: 'f45a', showMissiles: false });
    this.group = this.model.group;
    this.group.visible = false;
    this.scene.add(this.group);
    this.position = this.group.position;
    this.quaternion = this.group.quaternion;
    this.forward = new THREE.Vector3(0, 0, -1);
    this.right = new THREE.Vector3(1, 0, 0);
    this.up = new THREE.Vector3(0, 1, 0);
    this.time = 0;
    this.gunTimer = 0;
    this.show(false);
  }

  show(visible) {
    this.group.visible = visible;
  }

  reset() {
    const player = this.game.player;
    _target.copy(FORMATION_OFFSET).applyQuaternion(player.quaternion).add(player.position);
    this.position.copy(_target);
    this.quaternion.copy(player.quaternion);
    this.syncVectors();
    this.time = 0;
    this.gunTimer = 0.6;
  }

  syncVectors() {
    this.forward.set(0, 0, -1).applyQuaternion(this.quaternion);
    this.right.set(1, 0, 0).applyQuaternion(this.quaternion);
    this.up.set(0, 1, 0).applyQuaternion(this.quaternion);
  }

  update(dt) {
    if (!this.group.visible) return;
    const player = this.game.player;
    this.time += dt;

    // Hold the player's left formation slot. Feed forward velocity so the slot
    // stays tight at cruise speed, then correct the local offset.
    this.position.addScaledVector(player.velocity, dt);
    _target.copy(FORMATION_OFFSET).applyQuaternion(player.quaternion).add(player.position);
    const ground = Math.max(0, this.game.world.terrainHeight(_target.x, _target.z));
    _target.y = Math.max(_target.y, ground + 55);
    this.position.lerp(_target, 1 - Math.exp(-dt * 5.0));
    this.quaternion.slerp(player.quaternion, 1 - Math.exp(-dt * 4.5));
    this.syncVectors();

    animateJetModel(this.model, {
      throttle: player.hoverMode ? 0.12 : 0.72,
      afterburner: player.afterburner && !player.hoverMode,
      pitch: 0,
      roll: 0,
    }, this.time);

    if (this.game.mission.mode !== 'combat') return;
    this.gunTimer -= dt;
    if (this.gunTimer > 0) return;

    let target = null;
    let best = Infinity;
    for (const enemy of this.game.mission.enemyJets) {
      if (!enemy.alive) continue;
      _dir.copy(enemy.position).sub(this.position);
      const distance = _dir.length();
      if (distance > 1800 || distance >= best) continue;
      _dir.divideScalar(distance);
      if (_dir.dot(this.forward) < 0.94) continue;
      best = distance;
      target = enemy.target;
    }
    if (!target) return;
    this.game.weapons.fireAllyGun(this, target);
    this.gunTimer = 0.16;
  }
}
