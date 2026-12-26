import * as THREE from 'three';
import { GUN, MISSILE, ROCKET, FLARE, SAM, ENEMY } from './constants.js';
import { clamp, randRange } from './math.js';
import {
  createMissileModel, createRocketModel, createFlareModel, disposeModel,
} from './models.js';

const FORWARD = new THREE.Vector3(0, 0, -1);
const _origin = new THREE.Vector3();
const _dir = new THREE.Vector3();
const _aim = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _gunOrigin = new THREE.Vector3();
const _gunDir = new THREE.Vector3();
const _gunRight = new THREE.Vector3();
const _gunUp = new THREE.Vector3();
const _gunPoint = new THREE.Vector3();
const _pos = new THREE.Vector3();
const _prev = new THREE.Vector3();
const _seg = new THREE.Vector3();
const _rel = new THREE.Vector3();
const _dummy = new THREE.PerspectiveCamera();
const _qCurrent = new THREE.Quaternion();

function setForward(object, direction) {
  _aim.copy(object.position).add(direction);
  _dummy.position.copy(object.position);
  _dummy.lookAt(_aim);
  object.quaternion.copy(_dummy.quaternion);
}

function raySphere(origin, dir, center, radius) {
  _rel.copy(origin).sub(center);
  const b = _rel.dot(dir);
  const c = _rel.dot(_rel) - radius * radius;
  const disc = b * b - c;
  if (disc < 0) return null;
  const root = Math.sqrt(disc);
  const t1 = -b - root;
  if (t1 >= 0) return t1;
  const t2 = -b + root;
  return t2 >= 0 ? t2 : null;
}

function segmentHitsSphere(a, b, center, radius) {
  _seg.copy(b).sub(a);
  const lenSq = _seg.lengthSq();
  if (lenSq < 1e-8) return a.distanceToSquared(center) <= radius * radius;
  _rel.copy(center).sub(a);
  const t = clamp(_rel.dot(_seg) / lenSq, 0, 1);
  _pos.copy(a).addScaledVector(_seg, t);
  return _pos.distanceToSquared(center) <= radius * radius;
}

export class Weapons {
  constructor(game) {
    this.game = game;
    this.effects = game.effects;
    this.sound = game.sound;
    this.heightAt = game.world.terrainHeight;
    this.scene = game.scene;
    this.missiles = [];
    this.rockets = [];
    this.flares = [];
    this.selectedTarget = null;
    this.lockProgress = 0;
    this.locked = false;
    this.lockBeepTimer = 0;
    this.gunCooldown = 0;
    this.rocketCooldown = 0;
    this.flareCooldown = 0;
    this.missileCooldown = 0;
    this.hitSoundTimer = 0;
    this.warnTimer = 0;
    this.incomingCount = 0;
    this.ccip = null;
    this.stats = { shots: 0, hits: 0, rocketShots: 0, rocketHits: 0 };
    this.time = 0;
    this.assistTarget = null;
    this.assistAimMode = null;
    this.missileSide = 1;
    this.rocketSide = 1;
    this.flareIndex = 0;
    this.godWeapon = 'cannon';
  }

  reset({ keepStats = false } = {}) {
    for (const missile of this.missiles) {
      this.scene.remove(missile.group);
      disposeModel(missile.group);
    }
    for (const rocket of this.rockets) {
      this.scene.remove(rocket.group);
      disposeModel(rocket.group);
    }
    for (const flare of this.flares) {
      this.scene.remove(flare.group);
      disposeModel(flare.group);
    }
    this.missiles.length = 0;
    this.rockets.length = 0;
    this.flares.length = 0;
    this.selectedTarget = null;
    this.lockProgress = 0;
    this.locked = false;
    this.gunCooldown = 0;
    this.rocketCooldown = 0;
    this.flareCooldown = 0;
    this.missileCooldown = 0;
    this.lockBeepTimer = 0;
    this.warnTimer = 0;
    this.incomingCount = 0;
    this.ccip = null;
    this.assistTarget = null;
    this.assistAimMode = null;
    this.godWeapon = 'cannon';
    if (!keepStats) this.stats = { shots: 0, hits: 0, rocketShots: 0, rocketHits: 0 };
  }

  get mission() {
    return this.game.mission;
  }

  get player() {
    return this.game.player;
  }

  get playerTarget() {
    return this.game.playerTarget;
  }

  update(dt, allowInput = true) {
    this.time += dt;
    this.gunCooldown = Math.max(0, this.gunCooldown - dt);
    this.rocketCooldown = Math.max(0, this.rocketCooldown - dt);
    this.flareCooldown = Math.max(0, this.flareCooldown - dt);
    this.missileCooldown = Math.max(0, this.missileCooldown - dt);
    this.hitSoundTimer = Math.max(0, this.hitSoundTimer - dt);
    const player = this.player;
    const input = this.game.input;

    if (player.alive && allowInput) {
      const godMode = this.game.mode === 'god';
      if (input.wasPressed('KeyT')) this.cycleTarget();
      this.updateLock(dt);
      if (input.mouseDown(0) || input.mouseWasPressed(0)) {
        if (godMode && this.godWeapon === 'rocket') this.tryFireRocket();
        else this.tryFireGun();
      }
      if (input.wasPressed('KeyR') || (!godMode && input.mouseWasPressed(2))) this.tryFireMissile();
      if (input.isDown('KeyG')) this.tryFireRocket();
      if (input.wasPressed('KeyX')) this.releaseFlares();
      this.updateCCIP();
    } else {
      this.lockProgress = Math.max(0, this.lockProgress - dt * 2);
      this.locked = false;
      this.ccip = null;
    }

    this.updateMissiles(dt);
    this.updateRockets(dt);
    this.updateFlares(dt);
    this.updateIncomingWarning(dt);
  }

  setGodWeapon(weapon) {
    if (weapon !== 'cannon' && weapon !== 'rocket') return false;
    if (this.godWeapon === weapon) return false;
    this.godWeapon = weapon;
    return true;
  }

  isPracticeTarget(target) {
    return target?.kind === 'drone' || target?.kind === 'ground';
  }

  getPracticeTargets() {
    return this.mission.getTargets().filter((t) => t.alive && this.isPracticeTarget(t));
  }

  getAirTargets() {
    return this.mission.getTargets().filter((t) => t.alive && t.kind === 'jet');
  }

  isAiControlling() {
    return this.game.mode === 'god' && Boolean(this.game.dogfight?.enabled);
  }

  autoSelectTarget() {
    const aimMode = this.game.mode === 'aim';
    const targets = aimMode ? this.getPracticeTargets() : this.getAirTargets();
    if (!targets.length) {
      this.selectedTarget = null;
      this.lockProgress = 0;
      this.locked = false;
      return;
    }
    const player = this.player;
    targets.sort((a, b) => a.position.distanceToSquared(player.position) - b.position.distanceToSquared(player.position));
    const aimDir = this.getAimDirection(_gunDir, !this.isAiControlling());
    const inFront = targets.find((t) => {
      _aim.copy(t.position).sub(player.position).normalize();
      return _aim.dot(aimDir) > 0.35;
    });
    this.selectedTarget = inFront || targets[0];
    this.lockProgress = 0;
    this.locked = false;
  }

  cycleTarget() {
    const aimMode = this.game.mode === 'aim';
    const targets = aimMode ? this.getPracticeTargets() : this.getAirTargets();
    if (!targets.length) {
      this.selectedTarget = null;
      return;
    }
    targets.sort((a, b) => a.position.distanceToSquared(this.player.position) - b.position.distanceToSquared(this.player.position));
    const index = targets.indexOf(this.selectedTarget);
    this.selectedTarget = targets[(index + 1) % targets.length];
    this.lockProgress = 0;
    this.locked = false;
  }

  updateLock(dt) {
    if (this.game.mode === 'aim') {
      if (!this.selectedTarget || !this.selectedTarget.alive || !this.isPracticeTarget(this.selectedTarget)) {
        this.autoSelectTarget();
      }
      this.lockProgress = 0;
      this.locked = false;
      return;
    }
    const player = this.player;
    const target = this.selectedTarget;
    if (!target || !target.alive || target.kind !== 'jet') {
      this.selectedTarget = null;
      this.autoSelectTarget();
      this.lockProgress = 0;
      this.locked = false;
      return;
    }
    if (player.ammo.missiles <= 0) {
      this.lockProgress = 0;
      this.locked = false;
      return;
    }
    _aim.copy(target.position).sub(player.position);
    const dist = _aim.length();
    _aim.normalize();
    const aimDir = this.getAimDirection(_gunDir, !this.isAiControlling());
    const dot = _aim.dot(aimDir);
    const canLock = dist < MISSILE.lockRange && dot > Math.cos(MISSILE.lockCone);
    if (canLock) {
      this.lockProgress = clamp(this.lockProgress + dt / MISSILE.lockTime, 0, 1);
    } else {
      this.lockProgress = clamp(this.lockProgress - dt * 1.6, 0, 1);
    }
    const nowLocked = this.lockProgress >= 1;
    if (nowLocked && !this.locked) this.sound.lockAcquired();
    this.locked = nowLocked;

    this.lockBeepTimer -= dt;
    if (!this.locked && this.lockProgress > 0.04 && this.lockBeepTimer <= 0) {
      this.lockBeepTimer = 0.24 - this.lockProgress * 0.12;
      this.sound.lockBeep(this.lockProgress);
    }
  }

  updateCCIP() {
    const player = this.player;
    if (player.ammo.rockets <= 0) {
      this.ccip = null;
      return;
    }
    const aimDir = this.getAimDirection(_gunDir, !this.isAiControlling());
    _pos.copy(player.position).addScaledVector(aimDir, 4);
    _aim.copy(aimDir).multiplyScalar(player.speed + ROCKET.speedBonus);
    const step = 0.055;
    let hit = null;
    for (let i = 0; i < 150; i++) {
      _aim.y -= 9.81 * step;
      _pos.addScaledVector(_aim, step);
      const ground = this.heightAt(_pos.x, _pos.z);
      if (_pos.y <= ground + 0.8) {
        _pos.y = ground + 0.8;
        hit = this.ccip || (this.ccip = new THREE.Vector3());
        hit.copy(_pos);
        break;
      }
    }
    if (!hit) this.ccip = null;
  }

  getAimDirection(out, useCameraAim = true) {
    if (useCameraAim && this.game.camera) {
      this.game.camera.getWorldDirection(out);
      return true;
    }
    out.copy(this.player.forward);
    return false;
  }

  getAimRay(origin, direction, useCameraAim = true) {
    const useCamera = this.getAimDirection(direction, useCameraAim);
    if (useCamera) origin.copy(this.game.camera.position);
    else origin.copy(this.player.position);
    return useCamera;
  }

  getAimAssistInfo(useCameraAim = true) {
    if (this.assistAimMode !== useCameraAim) {
      this.assistTarget = null;
      this.assistAimMode = useCameraAim;
    }
    const strengthSetting = clamp((this.game.settings.aimAssist ?? 0) / 100, 0, 1);
    if (strengthSetting <= 0) {
      this.assistTarget = null;
      return null;
    }
    this.getAimRay(_gunOrigin, _gunDir, useCameraAim);
    let best = null;
    let bestScore = 0;
    for (const target of this.mission.getTargets()) {
      if (!target?.alive) continue;
      _aim.copy(target.position).sub(_gunOrigin);
      const dist = _aim.length();
      if (dist <= 0 || dist > GUN.range) continue;
      _aim.multiplyScalar(1 / dist);
      const dot = clamp(_aim.dot(_gunDir), -1, 1);
      if (dot <= 0) continue;
      const angle = Math.acos(dot);
      const cone = GUN.aimAssistCone + Math.atan2(target.radius ?? 0, Math.max(dist, 1));
      if (angle > cone) continue;
      const strength = clamp(1 - angle / cone, 0, 1) * strengthSetting;
      if (strength <= 0.001) continue;
      const score = strength * (target === this.assistTarget ? 1.18 : 1);
      if (!best || score > bestScore) {
        best = { target, strength, angle };
        bestScore = score;
      }
    }
    this.assistTarget = best?.target ?? null;
    return best;
  }

  tryFireGun(useCameraAim = true) {
    const player = this.player;
    if (this.gunCooldown > 0 || player.ammo.gun <= 0) return;
    this.gunCooldown = 1 / GUN.rate;
    player.ammo.gun--;
    this.stats.shots++;

    const muzzle = player.parts.gunMuzzle;
    if (muzzle) muzzle.getWorldPosition(_origin);
    else _origin.copy(player.position).addScaledVector(player.forward, 10);
    const spread = GUN.spread;
    const useCamera = this.getAimRay(_gunOrigin, _gunDir, useCameraAim);
    const assist = this.getAimAssistInfo(useCameraAim);
    if (assist) {
      _aim.copy(assist.target.position).sub(_gunOrigin).normalize();
      _gunDir.lerp(_aim, assist.strength).normalize();
    }
    if (useCamera) {
      _gunRight.setFromMatrixColumn(this.game.camera.matrixWorld, 0);
      _gunUp.setFromMatrixColumn(this.game.camera.matrixWorld, 1);
    } else {
      _gunRight.copy(player.right);
      _gunUp.copy(player.up);
    }
    _gunDir.addScaledVector(_gunRight, randRange(-spread, spread))
      .addScaledVector(_gunUp, randRange(-spread, spread))
      .normalize();

    let hitTarget = null;
    let hitDist = GUN.range;
    const targets = this.mission.getTargets();
    for (const target of targets) {
      if (!target.alive) continue;
      const t = raySphere(_gunOrigin, _gunDir, target.position, target.radius);
      if (t !== null && t > 0 && t < hitDist) {
        hitDist = t;
        hitTarget = target;
      }
    }

    let hitPoint = null;
    if (hitTarget) {
      hitPoint = new THREE.Vector3().copy(_gunOrigin).addScaledVector(_gunDir, hitDist);
      const aerial = hitTarget.kind === 'jet' || hitTarget.kind === 'drone';
      const damage = aerial ? GUN.damageAir : GUN.damageGround;
      const killed = this.mission.damageTarget(hitTarget, damage, 'gun', hitPoint);
      this.stats.hits++;
      this.effects.hitSpark(hitPoint, aerial ? 0xffd27a : 0xffe2b0);
      player.hitMarker = Math.max(player.hitMarker, 0.14);
      if (killed) player.killMarker = 0.85;
      if (this.hitSoundTimer <= 0) {
        this.sound.hit();
        this.hitSoundTimer = 0.09;
      }
      if (hitTarget.kind !== 'jet' && hitTarget.kind !== 'drone') this.effects.impactDust(hitPoint);
    }

    _gunPoint.copy(_gunOrigin).addScaledVector(_gunDir, hitTarget ? hitDist : GUN.range * 0.8);
    _dir.copy(_gunPoint).sub(_origin).normalize();
    this.effects.playerTracers.fire(_origin, _dir, {
      speed: GUN.tracerSpeed,
      distance: _origin.distanceTo(_gunPoint),
      length: 18,
    });
    this.sound.gun();
    player.extraShake = Math.min(1, player.extraShake + 0.055);
    if (muzzle) {
      this.effects.glowPuff(_origin, {
        life: 0.06,
        size0: 1.2,
        size1: 4.2,
        color: 0xffd79a,
        alpha: 0.72,
        fade: 2.6,
      });
    }
  }

  tryFireMissile(useCameraAim = true) {
    const player = this.player;
    if (player.ammo.missiles <= 0 || this.missileCooldown > 0) return;
    if (!this.locked || !this.selectedTarget || !this.selectedTarget.alive) {
      this.sound.warningBeep();
      return;
    }
    const target = this.selectedTarget;
    player.ammo.missiles--;
    this.missileCooldown = 0.5;
    const visibleMissile = [...player.parts.missiles].reverse().find((m) => m.visible);
    if (visibleMissile) visibleMissile.visible = false;

    _origin.copy(player.position).addScaledVector(player.forward, 7).addScaledVector(player.up, -1.1)
      .addScaledVector(player.right, this.missileSide * 2.4);
    this.missileSide *= -1;
    const aimDir = this.getAimDirection(_gunDir, useCameraAim);
    this.spawnMissile({
      team: 'player',
      owner: player,
      target,
      position: _origin,
      direction: aimDir,
      initialSpeed: player.speed + 26,
      accel: MISSILE.accel,
      maxSpeed: MISSILE.maxSpeed,
      turnRate: MISSILE.turnRate,
      life: MISSILE.life,
      damage: MISSILE.damage,
    });
    player.extraShake = Math.min(1, player.extraShake + 0.25);
  }

  tryFireRocket(useCameraAim = true) {
    const player = this.player;
    if (this.rocketCooldown > 0 || player.ammo.rockets <= 0) return;
    this.rocketCooldown = 1 / ROCKET.fireRate;
    player.ammo.rockets--;
    this.stats.rocketShots++;
    this.rocketSide *= -1;
    const group = createRocketModel();
    this.scene.add(group);
    const pods = player.parts.rocketPods;
    if (pods?.length) {
      const pod = pods[this.rocketSide > 0 ? Math.min(1, pods.length - 1) : 0] || pods[0];
      pod.getWorldPosition(group.position);
      group.position.addScaledVector(player.forward, 1.1);
    } else {
      group.position.copy(player.position)
        .addScaledVector(player.forward, 2)
        .addScaledVector(player.right, this.rocketSide * 2.25)
        .addScaledVector(player.up, -0.15);
    }
    const useCamera = this.getAimDirection(_gunDir, useCameraAim);
    if (useCamera) {
      _gunRight.setFromMatrixColumn(this.game.camera.matrixWorld, 0);
      _gunUp.setFromMatrixColumn(this.game.camera.matrixWorld, 1);
    } else {
      _gunRight.copy(player.right);
      _gunUp.copy(player.up);
    }
    _aim.copy(_gunDir)
      .addScaledVector(_gunRight, randRange(-0.006, 0.006))
      .addScaledVector(_gunUp, randRange(-0.006, 0.006))
      .normalize();
    _dir.copy(_aim).multiplyScalar(player.speed + ROCKET.speedBonus);
    setForward(group, _aim);
    const rocket = {
      group,
      position: group.position,
      quaternion: group.quaternion,
      velocity: _dir.clone(),
      age: 0,
      life: ROCKET.life,
      smokeTimer: 0,
      alive: true,
    };
    this.rockets.push(rocket);
    const flame = group.userData.flame;
    if (flame) flame.visible = true;
    this.sound.rocket();
    player.extraShake = Math.min(1, player.extraShake + 0.22);
  }

  updateRockets(dt) {
    const player = this.player;
    for (let i = this.rockets.length - 1; i >= 0; i--) {
      const rocket = this.rockets[i];
      rocket.age += dt;
      _prev.copy(rocket.position);
      rocket.velocity.y -= 9.81 * dt;
      rocket.position.addScaledVector(rocket.velocity, dt);
      // Model forward is -Z; orient toward the velocity vector.
      _dummy.position.copy(rocket.position);
      _dummy.lookAt(_pos.copy(rocket.position).addScaledVector(_dir, 1));
      rocket.quaternion.copy(_dummy.quaternion);

      rocket.smokeTimer -= dt;
      if (rocket.smokeTimer <= 0) {
        rocket.smokeTimer = 0.03;
        this.effects.missileTrail(rocket.position, { enemy: false });
      }

      let hitPoint = null;
      for (const target of this.mission.getTargets()) {
        if (!target.alive) continue;
        if (segmentHitsSphere(_prev, rocket.position, target.position, target.radius + 5)) {
          hitPoint = rocket.position.clone();
          break;
        }
      }
      const ground = this.heightAt(rocket.position.x, rocket.position.z);
      if (!hitPoint && rocket.position.y <= ground + 1.2) {
        hitPoint = rocket.position.clone();
        hitPoint.y = ground + 1.2;
      }
      if (!hitPoint && rocket.age > rocket.life) {
        this.removeRocket(i);
        continue;
      }
      if (hitPoint) {
        this.explodeRocket(hitPoint, rocket);
        this.removeRocket(i);
      }
    }
  }

  removeRocket(index) {
    const rocket = this.rockets[index];
    this.scene.remove(rocket.group);
    disposeModel(rocket.group);
    this.rockets.splice(index, 1);
  }

  explodeRocket(position, rocket) {
    this.effects.explosion(position, 1.15, { ground: true });
    this.effects.impactDust(position);
    this.sound.explosion(0.7);
    const player = this.player;
    const targets = this.mission.getTargets();
    let hitAny = false;
    for (const target of targets) {
      if (!target.alive) continue;
      const dist = target.position.distanceTo(position);
      if (dist < target.radius + ROCKET.blastRadius) {
        hitAny = true;
        const falloff = clamp(1 - Math.max(0, dist - target.radius) / ROCKET.blastRadius, 0.35, 1);
        const killed = this.mission.damageTarget(target, ROCKET.damage * falloff, 'rocket', position);
        if (killed && player.alive) player.killMarker = 0.85;
      }
    }
    if (hitAny) this.stats.rocketHits++;
    if (player.alive) player.hitMarker = Math.max(player.hitMarker, 0.14);
  }

  releaseFlares() {
    const player = this.player;
    if (this.flareCooldown > 0 || player.ammo.flares <= 0) return;
    this.flareCooldown = FLARE.cooldown;
    player.ammo.flares--;
    for (let i = 0; i < FLARE.burst; i++) {
      const group = createFlareModel();
      this.scene.add(group);
      group.position.copy(player.position)
        .addScaledVector(player.forward, -7 - i * 2)
        .addScaledVector(player.up, -0.6)
        .addScaledVector(player.right, randRange(-2.2, 2.2));
      const velocity = new THREE.Vector3(
        player.velocity.x * 0.28 + randRange(-18, 18),
        player.velocity.y * 0.28 - randRange(10, 32),
        player.velocity.z * 0.28 + randRange(-18, 18),
      );
      this.flareIndex++;
      const flare = {
        group,
        position: group.position,
        velocity,
        age: 0,
        life: FLARE.life + randRange(-0.4, 0.5),
        kind: 'flare',
        team: 'player',
        radius: 4,
        alive: true,
        teamName: 'player',
        smokeTimer: 0,
        id: `flare-${this.flareIndex}`,
      };
      this.flares.push(flare);
      this.effects.flare(flare.position, velocity);
    }
    this.sound.flare();
  }

  updateFlares(dt) {
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const flare = this.flares[i];
      flare.age += dt;
      flare.velocity.y -= 9.81 * dt;
      flare.velocity.multiplyScalar(Math.exp(-0.45 * dt));
      flare.position.addScaledVector(flare.velocity, dt);
      flare.smokeTimer -= dt;
      if (flare.smokeTimer <= 0) {
        flare.smokeTimer = 0.07;
        this.effects.smokePuff(flare.position, {
          life: 1.2, size0: 1, size1: 6, alpha: 0.25, color: 0xd8d8d2,
          vx: randRange(-2, 2), vy: randRange(-2, 2), vz: randRange(-2, 2),
          gravity: 0.3, drag: 1,
        });
        this.effects.glowPuff(flare.position, {
          life: 0.16, size0: 3.6, size1: 6.5, color: 0xffe9a6, alpha: 0.6, fade: 1.5,
        });
      }
      groupBobbing(flare);
      if (flare.age > flare.life || !flare.alive) {
        flare.alive = false;
        this.scene.remove(flare.group);
        disposeModel(flare.group);
        this.flares.splice(i, 1);
      }
    }
  }

  spawnMissile({
    team, owner, target, position, direction, initialSpeed, accel, maxSpeed, turnRate, life, damage, fuse = 4,
  }) {
    const group = createMissileModel({ flame: true, accentColor: team === 'enemy' ? 0xd94a35 : null });
    this.scene.add(group);
    group.position.copy(position);
    setForward(group, direction);
    const flame = group.userData.flame;
    if (flame) flame.visible = true;
    const missile = {
      group,
      position: group.position,
      quaternion: group.quaternion,
      target,
      team,
      owner,
      speed: initialSpeed,
      accel,
      maxSpeed,
      turnRate,
      life,
      damage,
      fuse,
      age: 0,
      smokeTimer: 0,
      decoyTimer: 0.2,
      alive: true,
      ownerId: owner?.id,
    };
    this.missiles.push(missile);
    if (team === 'player') this.sound.missile();
    this.effects.missileTrail(missile.position, { enemy: team === 'enemy' });
    return missile;
  }

  launchEnemyMissile(owner, source = 'jet') {
    const player = this.player;
    if (!player.alive) return;
    const isSam = source === 'sam';
    _origin.copy(owner.position);
    if (isSam) {
      _origin.y += 14;
    } else {
      _origin.addScaledVector(owner.forward, 10);
      const visible = [...owner.model.missiles].reverse().find((m) => m.visible);
      if (visible) visible.visible = false;
    }
    _aim.copy(this.playerTarget.position).sub(_origin).normalize();
    this.spawnMissile({
      team: 'enemy',
      owner,
      target: this.playerTarget,
      position: _origin,
      direction: _aim,
      initialSpeed: isSam ? SAM.missileInitialSpeed : owner.speed + 30,
      accel: isSam ? SAM.missileAccel : 155,
      maxSpeed: isSam ? SAM.missileSpeed : 430,
      turnRate: isSam ? SAM.missileTurnRate : ENEMY.missileTurnRate,
      life: isSam ? SAM.missileLife : 13,
      damage: isSam ? SAM.missileDamage : ENEMY.missileDamage,
      fuse: isSam ? SAM.missileFuse : 7,
    });
    if (!isSam) this.sound.missile();
  }

  updateMissiles(dt) {
    for (let i = this.missiles.length - 1; i >= 0; i--) {
      const m = this.missiles[i];
      m.age += dt;
      if (m.age > m.life) {
        this.removeMissile(i);
        continue;
      }
      if (m.target && !m.target.alive) m.target = null;

      if (m.team === 'enemy' && m.target && m.target.kind === 'player') {
        m.decoyTimer -= dt;
        if (m.decoyTimer <= 0) {
          m.decoyTimer = 0.18;
          let best = null;
          let bestDist = FLARE.decoyRadius;
          // The seeker is looking at the target area; any flare close to the
          // defended aircraft can steal the lock while the missile is still inbound.
          const anchor = m.target.position;
          for (const flare of this.flares) {
            if (!flare.alive) continue;
            const dist = flare.position.distanceTo(anchor);
            if (dist < bestDist) {
              best = flare;
              bestDist = dist;
            }
          }
          if (best && m.position.distanceTo(anchor) < 6000 && Math.random() < FLARE.decoyChance) {
            m.target = best;
          }
        }
      }

      if (m.target) {
        const lead = clamp(m.position.distanceTo(m.target.position) / m.maxSpeed, 0, 1.2) *
          (m.target.kind === 'flare' ? 0 : 0.4);
        _aim.copy(m.target.position);
        if (m.target.velocity && lead > 0) _aim.addScaledVector(m.target.velocity, lead);
        _aim.sub(m.position).normalize();
        _dummy.position.copy(m.position);
        _dummy.lookAt(_pos.copy(m.position).add(_aim));
        _qCurrent.copy(_dummy.quaternion);
        m.quaternion.rotateTowards(_qCurrent, m.turnRate * dt);
      }

      _aimDir.copy(FORWARD).applyQuaternion(m.quaternion);
      _prev.copy(m.position);
      m.speed = Math.min(m.maxSpeed, m.speed + m.accel * dt);
      m.position.addScaledVector(_aimDir, m.speed * dt);
      m.smokeTimer -= dt;
      if (m.smokeTimer <= 0) {
        m.smokeTimer = 0.028;
        this.effects.missileTrail(m.position, { enemy: m.team === 'enemy' });
      }

      if (m.target && m.target.alive) {
        const radius = (m.target.radius ?? 5) + (m.fuse ?? 4);
        if (segmentHitsSphere(_prev, m.position, m.target.position, radius)) {
          const target = m.target;
          this.effects.explosion(_pos.copy(m.position), 0.8);
          if (target.kind === 'flare') {
            target.alive = false;
          } else if (target.team === 'player') {
            this.game.damagePlayer(m.damage, 'missile', m.owner);
          } else if (target.team === 'enemy') {
            this.mission.damageTarget(target, m.damage, 'missile', m.position);
          }
          this.removeMissile(i);
          continue;
        }
      }

      if (m.position.y < this.heightAt(m.position.x, m.position.z) + 2) {
        this.effects.impactDust(_pos.copy(m.position));
        this.removeMissile(i);
        continue;
      }
    }
  }

  removeMissile(index) {
    const missile = this.missiles[index];
    this.scene.remove(missile.group);
    disposeModel(missile.group);
    this.missiles.splice(index, 1);
  }

  fireAllyGun(owner, target) {
    if (!target?.alive) return;
    _origin.copy(owner.position).addScaledVector(owner.forward, 9);
    _aim.copy(target.position).sub(_origin);
    const dist = _aim.length();
    if (dist > 1800) return;
    const lead = clamp(dist / GUN.tracerSpeed, 0, 1) * 0.35;
    if (target.velocity) _aim.addScaledVector(target.velocity, lead);
    _aim.normalize();
    _dir.copy(_aim)
      .addScaledVector(owner.right, randRange(-GUN.enemySpread, GUN.enemySpread))
      .addScaledVector(owner.up, randRange(-GUN.enemySpread, GUN.enemySpread))
      .normalize();
    const hit = raySphere(_origin, _dir, target.position, target.radius + 1.5);
    if (hit !== null && hit < 1600) {
      this.game.mission.damageTarget(target, 1.8, 'gun', _origin);
    }
    this.effects.playerTracers.fire(_origin, _dir, {
      speed: GUN.tracerSpeed,
      distance: hit !== null ? hit : 1400,
      length: 16,
    });
    if (Math.random() < 0.25) this.sound.gun();
  }

  fireEnemyGun(owner) {
    const target = this.playerTarget;
    if (!target.alive) return;
    _origin.copy(owner.position).addScaledVector(owner.forward, 11);
    _aim.copy(target.position).sub(_origin);
    const dist = _aim.length();
    if (dist > 1700) return;
    const lead = clamp(dist / GUN.tracerSpeed, 0, 1) * 0.35;
    if (target.velocity) _aim.addScaledVector(target.velocity, lead);
    _aim.normalize();
    _dir.copy(_aim)
      .addScaledVector(owner.right, randRange(-GUN.enemySpread, GUN.enemySpread))
      .addScaledVector(owner.up, randRange(-GUN.enemySpread, GUN.enemySpread))
      .normalize();
    const hit = raySphere(_origin, _dir, target.position, target.radius + 1.5);
    if (hit !== null && hit < 1600) {
      this.game.damagePlayer(GUN.enemyDamage, 'gun', owner);
    }
    this.effects.enemyTracers.fire(_origin, _dir, {
      speed: GUN.tracerSpeed,
      distance: hit !== null ? hit : 1400,
      length: 16,
    });
    if (Math.random() < 0.5) this.sound.enemyGun();
  }

  updateIncomingWarning(dt) {
    this.incomingCount = 0;
    for (const missile of this.missiles) {
      if (missile.team === 'enemy' && missile.target && missile.target.kind === 'player') this.incomingCount++;
    }
    if (this.incomingCount > 0 && this.player.alive) {
      this.warnTimer -= dt;
      if (this.warnTimer <= 0) {
        this.warnTimer = this.incomingCount > 1 ? 0.22 : 0.38;
        this.sound.warningBeep();
      }
    } else {
      this.warnTimer = 0;
    }
  }

  getIncomingMissiles() {
    return this.missiles.filter((m) => m.team === 'enemy' && m.target && m.target.kind === 'player');
  }

  hasMissileTargeting(owner) {
    return this.missiles.some((m) => m.team === 'player' && m.target && m.target.owner === owner);
  }

  countIncomingMissiles() {
    return this.incomingCount;
  }
}

function groupBobbing(flare) {
  // Bright pulse for active flares.
  const s = 1 + 0.22 * Math.sin(flare.age * 30 + flare.position.x);
  flare.group.scale.setScalar(s);
}
