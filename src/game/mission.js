import * as THREE from 'three';
import {
  ENEMY, DUEL, GUN, MISSION, PRACTICE, SAM, RADAR, SITES, PLAYER_SPAWN,
} from './constants.js';
import { createJetModel, animateJetModel, disposeModel } from './models.js';
import { createSAMModel, createRadarStation } from './facilities.js';
import { createPracticeDrone, createPracticeGroundTarget } from './practice.js';
import { clamp, damp, randRange } from './math.js';
import { ENEMY_ROSTER } from './fleet.js';

const WORLD_UP = new THREE.Vector3(0, 1, 0);
const ZERO = new THREE.Vector3();
const _desired = new THREE.Vector3();
const _targetPos = new THREE.Vector3();
const _local = new THREE.Vector3();
const _aimDir = new THREE.Vector3();
const _ahead = new THREE.Vector3();
const _up = new THREE.Vector3();
const _dummy = new THREE.PerspectiveCamera();
const _qInv = new THREE.Quaternion();
const _qTarget = new THREE.Quaternion();
const _playerDir = new THREE.Vector3();
const _smokePos = new THREE.Vector3();

const ENEMY_GUN_COS = Math.cos(ENEMY.gunCone);

export class Mission {
  constructor(game) {
    this.game = game;
    this.world = game.world;
    this.scene = game.scene;
    this.effects = game.effects;
    this.weapons = game.weapons;
    this.player = game.player;
    this.mode = 'idle';
    this.targets = [];
    this.enemyJets = [];
    this.facilities = [];
    this.practiceTargets = [];
    this.practiceTotals = { drone: 0, ground: 0 };
    this.practiceWave = 0;
    this.practiceRespawnTimer = 0;
    this.kills = { air: 0, sam: 0, radar: 0 };
    this.goals = { air: MISSION.airKillGoal, sam: MISSION.samGoal, radar: MISSION.radarGoal };
    this.spawned = 0;
    this.spawnTimer = ENEMY.respawnDelay;
    this.time = 0;
    this.victory = false;
    this.idCounter = 0;
    this.practiceTargets = [];
    this.practiceTotals = { drone: 0, ground: 0 };
    this.practiceWave = 0;
    this.practiceRespawnTimer = 0;
  }

  resetState() {
    this.kills = { air: 0, sam: 0, radar: 0 };
    this.goals = { air: MISSION.airKillGoal, sam: MISSION.samGoal, radar: MISSION.radarGoal };
    this.spawned = 0;
    this.spawnTimer = ENEMY.respawnDelay;
    this.time = 0;
    this.victory = false;
    this.idCounter = 0;
    this.practiceTargets = [];
    this.practiceTotals = { drone: 0, ground: 0 };
    this.practiceWave = 0;
    this.practiceRespawnTimer = 0;
  }

  clear() {
    for (const enemy of this.enemyJets) {
      this.scene.remove(enemy.group);
      disposeModel(enemy.group);
    }
    for (const facility of this.facilities) {
      this.scene.remove(facility.group);
      disposeModel(facility.group);
    }
    for (const target of this.practiceTargets) {
      const group = target.owner?.group;
      if (!group) continue;
      this.scene.remove(group);
      disposeModel(group);
    }
    this.enemyJets.length = 0;
    this.facilities.length = 0;
    this.practiceTargets.length = 0;
    this.practiceTotals = { drone: 0, ground: 0 };
    this.practiceRespawnTimer = 0;
    this.practiceWave = 0;
    this.targets.length = 0;
    this.mode = 'idle';
  }

  start(mode) {
    this.clear();
    this.mode = mode;
    this.resetState();
    if (mode === 'aim') {
      this._startPractice(false);
      return;
    }
    if (mode === 'god') {
      this._spawnEnemyJet(true, {
        aircraft: 'df07', nearPlayer: true, missilesLeft: DUEL.missiles, missileTimer: DUEL.missileStart,
      });
      this.spawnTimer = DUEL.respawnDelay;
      return;
    }
    if (mode !== 'combat') return;
    this._createSAM('samA', SITES.find((s) => s.key === 'samA'));
    this._createSAM('samB', SITES.find((s) => s.key === 'samB'));
    this._createRadar(SITES.find((s) => s.key === 'radar'));
    this._spawnEnemyJet(true);
    this._spawnEnemyJet(true);
    this.spawnTimer = ENEMY.respawnDelay;
  }

  getTargets() {
    return this.targets;
  }

  getObjectives() {
    if (this.mode !== 'combat') return [];
    return [
      { key: 'air', label: '击落敌方战机', current: this.kills.air, total: this.goals.air },
      { key: 'sam', label: '摧毁防空导弹阵地', current: this.kills.sam, total: this.goals.sam },
      { key: 'radar', label: '摧毁防空雷达站', current: this.kills.radar, total: this.goals.radar },
    ];
  }

  nextId() {
    this.idCounter++;
    return this.idCounter;
  }

  _createSAM(key, site) {
    const model = createSAMModel();
    const group = model.group;
    group.position.set(site.x, site.height, site.z);
    group.rotation.y = Math.atan2(PLAYER_SPAWN.x - site.x, PLAYER_SPAWN.z - site.z);
    group.scale.setScalar(1.25);
    this.scene.add(group);

    const facility = {
      id: this.nextId(),
      key,
      kind: 'sam',
      team: 'enemy',
      name: '防空导弹阵地',
      type: 'sam',
      group,
      model,
      site,
      position: new THREE.Vector3(site.x, site.height + 9, site.z),
      forward: new THREE.Vector3(0, 0, 1),
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 1, 0),
      velocity: ZERO,
      alive: true,
      fireTimer: randRange(4, 9),
      smokeTimer: 0,
    };
    const target = {
      id: facility.id,
      kind: 'sam',
      name: '防空导弹阵地',
      team: 'enemy',
      position: facility.position,
      velocity: ZERO,
      radius: SAM.radius,
      alive: true,
      health: SAM.health,
      maxHealth: SAM.health,
      owner: facility,
    };
    facility.target = target;
    this.facilities.push(facility);
    this.targets.push(target);
  }

  _createRadar(site) {
    const model = createRadarStation();
    const group = model.group;
    group.position.set(site.x, site.height, site.z);
    group.rotation.y = 0.4;
    group.scale.setScalar(1.12);
    this.scene.add(group);
    const facility = {
      id: this.nextId(),
      key: 'radar',
      kind: 'radar',
      team: 'enemy',
      name: '防空雷达站',
      type: 'radar',
      group,
      model,
      site,
      position: new THREE.Vector3(site.x, site.height + 18, site.z),
      forward: new THREE.Vector3(0, 0, 1),
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 1, 0),
      velocity: ZERO,
      alive: true,
      fireTimer: 0,
      smokeTimer: 0,
    };
    const target = {
      id: facility.id,
      kind: 'radar',
      name: '防空雷达站',
      team: 'enemy',
      position: facility.position,
      velocity: ZERO,
      radius: RADAR.radius,
      alive: true,
      health: RADAR.health,
      maxHealth: RADAR.health,
      owner: facility,
    };
    facility.target = target;
    this.facilities.push(facility);
    this.targets.push(target);
  }

  _spawnEnemyJet(initial = false, options = {}) {
    const aircraft = options.aircraft || ENEMY_ROSTER[this.spawned] || 'df07';
    const aircraftLabel = aircraft === 'f45a' ? 'F-45A' : 'DF-07';
    const model = createJetModel({
      variant: 'enemy',
      aircraft,
      showMissiles: aircraft === 'df07',
    });
    this.game.paintEnemyModel?.(model);
    const group = model.group;
    this.scene.add(group);

    const player = this.player;
    let x = randRange(-2200, 2200);
    let z = randRange(-4300, -3300);
    let y = randRange(1300, 1800);
    if (options.nearPlayer) {
      const ahead = options.spawnDistance ?? DUEL.spawnDistance;
      const side = randRange(-DUEL.spawnSpread, DUEL.spawnSpread);
      x = player.position.x + player.forward.x * ahead + player.right.x * side;
      z = player.position.z + player.forward.z * ahead + player.right.z * side;
      const ground = this.world.terrainHeight(x, z);
      y = clamp(player.position.y + randRange(-40, 180), ground + 320, 3600);
    }
    group.position.set(x, y, z);

    _dummy.position.copy(group.position);
    _dummy.up.set(0, 1, 0);
    _dummy.lookAt(player.position);
    group.quaternion.copy(_dummy.quaternion);

    const id = this.nextId();
    const enemy = {
      id,
      kind: 'jet',
      team: 'enemy',
      name: `敌方 ${aircraftLabel}`,
      aircraft,
      aircraftLabel,
      group,
      model,
      position: group.position,
      quaternion: group.quaternion,
      velocity: new THREE.Vector3(),
      forward: new THREE.Vector3(0, 0, -1),
      right: new THREE.Vector3(1, 0, 0),
      up: new THREE.Vector3(0, 1, 0),
      speed: ENEMY.speed * (this.game.settings?.enemySpeedScale ?? 1),
      alive: true,
      radius: ENEMY.radius,
      health: ENEMY.health,
      maxHealth: ENEMY.health,
      gunTimer: randRange(0.25, 1.1),
      missileTimer: options.missileTimer ?? randRange(7, 14),
      missilesLeft: options.missilesLeft ?? 0,
      evadeSide: Math.random() < 0.5 ? -1 : 1,
      time: 0,
    };
    enemy.forward.set(0, 0, -1).applyQuaternion(enemy.quaternion);
    enemy.right.set(1, 0, 0).applyQuaternion(enemy.quaternion);
    enemy.up.set(0, 1, 0).applyQuaternion(enemy.quaternion);
    enemy.velocity.copy(enemy.forward).multiplyScalar(enemy.speed);

    const target = {
      id,
      kind: 'jet',
      name: `敌方 ${aircraftLabel}`,
      aircraftLabel,
      team: 'enemy',
      position: enemy.position,
      velocity: enemy.velocity,
      radius: ENEMY.radius,
      alive: true,
      health: ENEMY.health,
      maxHealth: ENEMY.health,
      owner: enemy,
    };
    enemy.target = target;
    this.enemyJets.push(enemy);
    this.targets.push(target);
    this.spawned++;

    animateJetModel(model, {
      throttle: 0.9, afterburner: true, pitch: 0, roll: 0,
    }, this.time + id);
    if (!initial) this.game.radio('敌方战机增援已进入战区');
  }

  _spawnPracticeTarget(kind, def) {
    const id = this.nextId();
    const group = kind === 'drone' ? createPracticeDrone() : createPracticeGroundTarget();
    if (kind === 'drone') {
      group.position.set(def.x, def.y, def.z);
    } else {
      group.position.set(def.x, this.world.terrainHeight(def.x, def.z) + PRACTICE.groundHeight, def.z);
    }
    this.scene.add(group);
    const health = kind === 'drone' ? PRACTICE.droneHealth : PRACTICE.groundHealth;
    const radius = kind === 'drone' ? PRACTICE.droneRadius : PRACTICE.groundRadius;
    const name = kind === 'drone' ? '靶机' : '地面靶';
    const target = {
      id,
      kind,
      team: 'practice',
      name,
      position: group.position,
      velocity: new THREE.Vector3(),
      radius,
      alive: true,
      health,
      maxHealth: health,
      owner: null,
    };
    const owner = {
      id,
      kind,
      team: 'practice',
      name,
      group,
      position: group.position,
      alive: true,
      health,
      maxHealth: health,
      target,
      orbit: kind === 'drone'
        ? { x: def.x, y: def.y, z: def.z, radius: def.orbitRadius, speed: def.orbitSpeed, phase: def.phase }
        : null,
    };
    target.owner = owner;
    this.practiceTargets.push(target);
    this.targets.push(target);
    return target;
  }

  _startPractice(announce = false) {
    this.practiceWave++;
    this.practiceRespawnTimer = 0;
    for (const def of PRACTICE.drones) this._spawnPracticeTarget('drone', def);
    for (const def of PRACTICE.grounds) this._spawnPracticeTarget('ground', def);
    this.practiceTotals = { drone: PRACTICE.drones.length, ground: PRACTICE.grounds.length };
    this.game.weapons.autoSelectTarget();
    if (announce) this.game.radio('新一波靶标已就位，弹药已补充。');
  }

  _updatePractice(dt) {
    for (const target of this.practiceTargets) {
      if (!target.alive) continue;
      const owner = target.owner;
      if (target.kind === 'drone' && owner?.orbit) {
        const o = owner.orbit;
        const angle = o.phase + this.time * o.speed;
        const bob = Math.sin(this.time * 0.7 + o.phase) * 28;
        target.position.set(o.x + Math.cos(angle) * o.radius, o.y + bob, o.z + Math.sin(angle) * o.radius);
        target.velocity.set(-Math.sin(angle) * o.radius * o.speed, 0, Math.cos(angle) * o.radius * o.speed);
        const halo = owner.group.userData.halo;
        if (halo) halo.rotation.y = this.time * 0.35 + o.phase;
      }
    }

    if (this.practiceTargets.length === 0) {
      if (this.practiceRespawnTimer <= 0) {
        this.practiceRespawnTimer = PRACTICE.waveDelay;
        this.game.radio('靶标已全部清除，准备下一轮。');
      } else {
        this.practiceRespawnTimer -= dt;
        if (this.practiceRespawnTimer <= 0) {
          this._startPractice(true);
          this.game.refillPracticeAmmo();
        }
      }
      return;
    }

    if (this.player.ammo.gun <= 0 && this.player.ammo.rockets <= 0) {
      this.game.refillPracticeAmmo();
      this.game.radio('弹药已补充，继续练习。');
    }
  }

  update(dt) {
    if (this.mode === 'idle') return;
    this.time += dt;
    if (this.mode === 'free') return;
    if (this.mode === 'aim') {
      this._updatePractice(dt);
      return;
    }
    if (this.mode === 'god') {
      for (const enemy of [...this.enemyJets]) {
        if (enemy.alive) this._updateEnemy(enemy, dt);
      }
      if (this.enemyJets.length === 0) {
        this.spawnTimer -= dt;
        if (this.spawnTimer <= 0) {
          this._spawnEnemyJet(false, {
            aircraft: 'df07', nearPlayer: true, missilesLeft: DUEL.missiles, missileTimer: DUEL.missileStart,
          });
          this.weapons.autoSelectTarget();
          this.spawnTimer = DUEL.respawnDelay;
        }
      }
      return;
    }

    // Enemy air wing
    for (const enemy of [...this.enemyJets]) {
      if (!enemy.alive) continue;
      this._updateEnemy(enemy, dt);
    }

    // Reinforcements
    if (this.spawned < ENEMY.total && this.enemyJets.length < ENEMY.maxActive) {
      this.spawnTimer -= dt;
      if (this.spawnTimer <= 0) {
        this._spawnEnemyJet(false);
        this.spawnTimer = 2.4;
      }
    }

    // Ground facilities
    for (const facility of this.facilities) {
      facility.model.update(this.time);
      if (!facility.target.alive) {
        this._emitWreckSmoke(facility, dt);
        continue;
      }
      if (facility.type === 'sam' && this.player.alive) {
        const dist = facility.position.distanceTo(this.player.position);
        if (dist < SAM.range && this.player.position.y < 4200 && this.weapons.countIncomingMissiles() < 2) {
          facility.fireTimer -= dt;
          if (facility.fireTimer <= 0) {
            if (this._lineOfSight(facility.position, this.player.position)) {
              this.weapons.launchEnemyMissile(facility, 'sam');
              this.game.sound.missile();
              facility.fireTimer = SAM.missileInterval * randRange(0.85, 1.15);
            } else {
              facility.fireTimer = 1.4;
            }
          }
        } else {
          facility.fireTimer = Math.max(facility.fireTimer, 1.2);
        }
      }
    }

  }

  _updateEnemy(enemy, dt) {
    enemy.time += dt;
    const player = this.player;
    const playerAlive = player.alive;
    const distToPlayer = enemy.position.distanceTo(player.position);
    const hasIncoming = this.weapons.hasMissileTargeting(enemy);
    const tuning = this.game.settings;
    const speedScale = tuning?.enemySpeedScale ?? 1;
    const targetSpeed = (hasIncoming ? 300 : (playerAlive ? 236 : 205)) * speedScale;

    if (playerAlive && distToPlayer < 16000) {
      if (hasIncoming) {
        _desired.copy(enemy.forward).multiplyScalar(0.15)
          .addScaledVector(enemy.right, enemy.evadeSide * 0.95)
          .addScaledVector(WORLD_UP, 0.18).normalize();
      } else {
        const lead = clamp(distToPlayer / 400, 0, 1.4) * 0.45;
        _targetPos.copy(player.position).addScaledVector(player.velocity, lead);
        _desired.copy(_targetPos).sub(enemy.position).normalize();
        if (distToPlayer < 260) {
          _desired.addScaledVector(enemy.right, enemy.evadeSide * 0.75)
            .addScaledVector(WORLD_UP, 0.25).normalize();
        }
      }
    } else {
      const angle = this.time * 0.13 + enemy.id * 1.9;
      _targetPos.set(Math.cos(angle) * 2500, 1750, -4100 + Math.sin(angle) * 1900);
      _desired.copy(_targetPos).sub(enemy.position);
      if (_desired.lengthSq() < 300 * 300) _desired.copy(enemy.forward);
      else _desired.normalize();
    }

    // Terrain and ceiling avoidance
    const groundHere = this.world.terrainHeight(enemy.position.x, enemy.position.z);
    _ahead.copy(enemy.position).addScaledVector(_desired, 1000);
    const groundAhead = this.world.terrainHeight(_ahead.x, _ahead.z);
    if (_ahead.y < groundAhead + 330 || enemy.position.y < groundHere + 280) {
      _desired.y = Math.max(_desired.y, 0.55);
      _desired.normalize();
    }
    if (enemy.position.y > 3200) {
      _desired.y = Math.min(_desired.y, -0.15);
      _desired.normalize();
    }

    // Bank into the turn via a target orientation with tilted lift vector.
    _qInv.copy(enemy.quaternion).invert();
    _local.copy(_desired).applyQuaternion(_qInv);
    let bank;
    if (_local.z < 0.2) bank = Math.atan2(_local.x, Math.max(0.18, -_local.z));
    else bank = (_local.x >= 0 ? 1 : -1) * 1.0;
    bank = clamp(bank, -1.05, 1.05);
    _up.copy(WORLD_UP).applyAxisAngle(_desired, bank);
    _dummy.position.copy(enemy.position);
    _dummy.up.copy(_up);
    _dummy.lookAt(_targetPos.copy(enemy.position).add(_desired));
    _qTarget.copy(_dummy.quaternion);
    const maxTurn = clamp((9.6 * 9.81) / Math.max(enemy.speed, 100), 0.28, 0.95) * (tuning?.enemyTurnScale ?? 1);
    enemy.quaternion.rotateTowards(_qTarget, maxTurn * dt);

    enemy.speed = damp(enemy.speed, targetSpeed, 0.65, dt);
    enemy.forward.set(0, 0, -1).applyQuaternion(enemy.quaternion);
    enemy.right.set(1, 0, 0).applyQuaternion(enemy.quaternion);
    enemy.up.set(0, 1, 0).applyQuaternion(enemy.quaternion);
    enemy.velocity.copy(enemy.forward).multiplyScalar(enemy.speed);
    enemy.position.addScaledVector(enemy.velocity, dt);

    const groundNow = this.world.terrainHeight(enemy.position.x, enemy.position.z);
    if (enemy.position.y < groundNow + 6) {
      this._destroyEnemyJet(enemy, { source: 'crash', points: 0, label: '敌机坠毁' });
      return;
    }

    const visualBank = Math.atan2(-enemy.right.y, clamp(enemy.up.y, -1, 1));
    animateJetModel(enemy.model, {
      throttle: 1,
      afterburner: hasIncoming || playerAlive,
      pitch: 0,
      roll: clamp(visualBank, -1, 1),
    }, this.time + enemy.id);

    if (playerAlive) {
      _playerDir.copy(player.position).sub(enemy.position).normalize();
      const dot = _playerDir.dot(enemy.forward);
      if (distToPlayer < ENEMY.gunRange && dot > ENEMY_GUN_COS) {
        enemy.gunTimer -= dt;
        if (enemy.gunTimer <= 0) {
          this.weapons.fireEnemyGun(enemy);
          enemy.gunTimer = 1 / GUN.enemyRate;
        }
      }
      enemy.missileTimer -= dt;
      const hasMissiles = this.mode !== 'god' || enemy.missilesLeft > 0;
      if (
        enemy.missileTimer <= 0 &&
        hasMissiles &&
        distToPlayer < ENEMY.missileRange &&
        dot > 0.55 &&
        this.weapons.countIncomingMissiles() < 2
      ) {
        this.weapons.launchEnemyMissile(enemy, 'jet');
        this.game.sound.missile();
        if (this.mode === 'god') enemy.missilesLeft -= 1;
        const interval = this.mode === 'god' ? DUEL.missileInterval : ENEMY.missileInterval;
        const missileScale = (tuning?.enemyMissileInterval ?? ENEMY.missileInterval) / ENEMY.missileInterval;
        enemy.missileTimer = Math.max(2, interval * missileScale + randRange(-3, 3));
      }
    }
  }

  _lineOfSight(from, to) {
    const steps = 30;
    for (let i = 1; i < steps; i++) {
      const t = i / steps;
      const x = from.x + (to.x - from.x) * t;
      const y = from.y + (to.y - from.y) * t;
      const z = from.z + (to.z - from.z) * t;
      if (this.world.terrainHeight(x, z) > y - 6) return false;
    }
    return true;
  }

  _emitWreckSmoke(facility, dt) {
    facility.smokeTimer -= dt;
    if (facility.smokeTimer > 0) return;
    facility.smokeTimer = 0.2;
    _smokePos.set(
      facility.position.x + randRange(-9, 9),
      facility.site.height + randRange(6, 16),
      facility.position.z + randRange(-9, 9),
    );
    this.effects.smokePuff(_smokePos, {
      life: randRange(3.5, 6.5),
      size0: randRange(7, 12),
      size1: randRange(30, 50),
      color: 0x353330,
      alpha: randRange(0.32, 0.5),
      vy: randRange(5, 13),
      gravity: 0.8,
      drag: 0.5,
      fade: 1.25,
    });
    if (Math.random() < 0.35) {
      this.effects.glowPuff(_smokePos, {
        life: randRange(0.3, 0.6),
        size0: 6, size1: 15,
        color: 0xff6a1f,
        alpha: 0.55,
        vy: randRange(3, 10),
        gravity: 1,
      });
    }
  }

  damageTarget(target, amount, source = 'gun', point = null) {
    if (!target || !target.alive) return false;
    target.health = Math.max(0, target.health - amount);
    if (target.owner) target.owner.health = target.health;
    if (target.health > 0) return false;
    target.alive = false;
    this.targets = this.targets.filter((t) => t !== target);

    if (target.kind === 'drone' || target.kind === 'ground') {
      this._destroyPracticeTarget(target, source);
      return true;
    }
    if (target.kind === 'jet') {
      this._destroyEnemyJet(target.owner, { source, points: 200 });
    } else if (target.kind === 'sam') {
      this.kills.sam++;
      const facility = target.owner;
      facility.alive = false;
      facility.model.setDestroyed(true);
      this.effects.explosion(target.position, 2.1, { ground: true });
      this.game.sound.explosion(1);
      this.game.registerKill(target, 350, source);
      this.game.radio('防空导弹阵地已摧毁');
    } else if (target.kind === 'radar') {
      this.kills.radar++;
      const facility = target.owner;
      facility.alive = false;
      facility.model.setDestroyed(true);
      this.effects.explosion(target.position, 2.2, { ground: true });
      this.game.sound.explosion(1);
      this.game.registerKill(target, 400, source);
      this.game.radio('敌方防空雷达已瘫痪');
    }
    this._checkVictory();
    return true;
  }

  _destroyPracticeTarget(target, source) {
    const owner = target.owner;
    if (owner) {
      owner.alive = false;
      if (owner.group) {
        this.scene.remove(owner.group);
        disposeModel(owner.group);
      }
    }
    this.effects.explosion(target.position, target.kind === 'ground' ? 1.1 : 0.85, {
      ground: target.kind === 'ground',
    });
    this.game.sound.explosion(target.kind === 'ground' ? 0.8 : 0.65);
    this.practiceTargets = this.practiceTargets.filter((t) => t !== target);
    this.game.registerKill(target, target.kind === 'ground' ? 160 : 120, source);
  }

  _destroyEnemyJet(enemy, { source = 'gun', points = 200, label = null } = {}) {
    if (!enemy || !enemy.alive) return;
    enemy.alive = false;
    const target = enemy.target;
    if (target) target.alive = false;
    this.targets = this.targets.filter((t) => t !== target);
    this.kills.air++;
    this.effects.explosion(enemy.position, 1.45, { ground: false });
    this.game.sound.explosion(0.95);
    this.scene.remove(enemy.group);
    disposeModel(enemy.group);
    this.enemyJets = this.enemyJets.filter((e) => e !== enemy);
    if (label) this.game.registerKill(target, points, source, label);
    else this.game.registerKill(target, points, source);
    this.spawnTimer = this.mode === 'god' ? DUEL.respawnDelay : ENEMY.respawnDelay;
    if (this.kills.air < ENEMY.total) {
      const remaining = ENEMY.total - this.kills.air;
      if (remaining > 0 && enemy.team === 'enemy') {
        // radio only for the first few kills in a wave
        if (this.kills.air === 1) this.game.radio('首架敌机已击落');
      }
    }
    this._checkVictory();
  }

  _checkVictory() {
    if (this.victory || this.mode !== 'combat') return;
    if (
      this.kills.air >= this.goals.air &&
      this.kills.sam >= this.goals.sam &&
      this.kills.radar >= this.goals.radar
    ) {
      this.victory = true;
      this.game.endMission('victory');
    }
  }
}
