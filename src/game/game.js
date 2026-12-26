import * as THREE from 'three';
import { createWorld } from './world.js';
import { createJetModel, animateJetModel, disposeModel, setJetFlamePalette } from './models.js';
import { Input } from './input.js';
import { SoundSystem } from './audio.js';
import { Effects } from './effects.js';
import { PlayerAircraft } from './aircraft.js';
import { Weapons } from './weapons.js';
import { Mission } from './mission.js';
import { Wingman } from './wingman.js';
import { CameraController } from './camera.js';
import { GodTrails } from './trails.js';
import { DogfightAssistant } from './dogfight.js';
import { HUD } from '../ui/hud.js';
import { UI } from '../ui/ui.js';
import { MANEUVERS, PLAYER, PRACTICE, ENEMY } from './constants.js';
import { PLAYER_LOADOUTS, getPlayerLoadout } from './fleet.js';
import { DEFAULT_SETTINGS, SETTINGS_BY_KEY, WORLD_THEMES, normalizeSettingValue, sanitizeSettings } from './settings.js';
import { HUD_LAYOUT_KEY, sanitizeUiLayout } from './layout.js';

const SETTINGS_KEY = 'df-jet-maneuver-settings-v2';
const SHOWCASE_CENTER = new THREE.Vector3(1500, 0, 2100);
const _showcaseNext = new THREE.Vector3();
const _showcaseDummy = new THREE.PerspectiveCamera();
const _showcaseTangent = new THREE.Vector3();
const _godDir = new THREE.Vector3();

export class Game {
  constructor({ canvas, hudCanvas }) {
    this.canvas = canvas;
    this.hudCanvas = hudCanvas;
    this.settings = this._loadSettings();
    this.uiLayout = this._loadUiLayout();
    this.state = 'loading';
    this.mode = 'combat';
    this.score = 0;
    this.elapsed = 0;
    this.lives = PLAYER.lives;
    this.respawnTimer = 0;
    this._previousState = 'playing';
    this._lastPointerUnlock = -10000;
    this.showcaseTime = 0;

    this.renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: 'high-performance',
      stencil: false,
    });
    this.renderer.setPixelRatio(this._pixelRatio());
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 0.86;
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    this.world = createWorld(this.renderer);
    this.scene = this.world.scene;
    this.camera = new THREE.PerspectiveCamera(62, window.innerWidth / window.innerHeight, 1.5, 45000);
    this.cameras = new CameraController(this.camera, this.world.terrainHeight);
    this.godFreeLook = false;
    this.godBackdrop = new THREE.Group();
    this.godBackdrop.name = 'god-coordinate-space';
    this.godBackdrop.visible = false;
    this.scene.add(this.godBackdrop);
    this._gridColorHex = null;
    this._buildGodBackdrop();
    this._godBackdropActive = false;
    this._godTerrainHeight = null;

    this.sound = new SoundSystem();
    this.effects = new Effects(this.scene);
    this.godTrails = new GodTrails(this.scene);
    this.godTrails.setResolution(window.innerWidth, window.innerHeight);
    this.player = new PlayerAircraft(this.scene, this.settings.aircraft);
    this.playerTarget = {
      id: 'player',
      kind: 'player',
      name: '玩家',
      team: 'player',
      position: this.player.position,
      velocity: this.player.velocity,
      radius: PLAYER.hitRadius,
      alive: true,
      health: PLAYER.maxHealth,
      maxHealth: PLAYER.maxHealth,
    };
    this.weapons = new Weapons(this);
    this.mission = new Mission(this);
    this.wingman = new Wingman(this);
    this.dogfight = new DogfightAssistant(this);

    // Menu showcase aircraft.
    this._mountShowcase();

    this.input = new Input(this.canvas);
    this.input.mouseFlight = this.settings.mouseFlight;
    this.input.enable(false);
    const unlockAudio = () => this.sound.init();
    window.addEventListener('pointerdown', unlockAudio, { once: true, capture: true });
    window.addEventListener('keydown', unlockAudio, { once: true, capture: true });

    this.hud = new HUD(this.hudCanvas);
    this.ui = new UI(this);
    this._applySettings();

    window.addEventListener('resize', () => this._onResize());
    document.addEventListener('pointerlockchange', () => this._onPointerLockChange());
    window.addEventListener('keydown', (event) => this._onGlobalKeyDown(event));
    this.canvas.addEventListener('click', () => {
      if (this.state === 'playing' && this.settings.mouseFlight) this.input.requestPointerLock();
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && (this.state === 'playing' || this.state === 'dead')) this.pause();
    });

    this.player.show(false);
    this._updateShowcase(0);
    this.cameras.updateMenu(0, this.showcase);
    this.world.update(0, this.showcase.position);
    this.state = 'menu';
    this.ui.showMenu();
  }

  _buildGodBackdrop() {
    this.godAxes = new THREE.AxesHelper(1800);
    this.godBackdrop.add(this.godAxes);
    this._applyGridColor(true);
  }

  _applyGridColor(force = false) {
    const color = this.settings.gridColor;
    if (!force && this._gridColorHex === color && this.godGrid) {
      this.godGrid.material.opacity = this.settings.gridOpacity;
      return;
    }
    const old = this.godGrid;
    if (old) {
      this.godBackdrop.remove(old);
      old.geometry.dispose();
      old.material.dispose();
    }
    const base = new THREE.Color(color);
    const shade = base.clone().multiplyScalar(0.36);
    const grid = new THREE.GridHelper(16000, 80, base, shade);
    grid.material.transparent = true;
    grid.material.opacity = this.settings.gridOpacity;
    grid.material.depthWrite = false;
    this.godGrid = grid;
    this.godBackdrop.add(grid);
    this._gridColorHex = color;
  }

  _enterGodBackdrop() {
    if (!this._godBackdropActive) {
      this._godBackdropActive = true;
      this._godTerrainHeight = this.world.terrainHeight;
    }
    this._applyGodBackdrop();
  }

  _applyGodBackdrop() {
    if (!this._godBackdropActive) return;
    const grid = this.settings.godBackdrop !== 'world';
    const heightAt = grid ? () => 0 : this._godTerrainHeight;
    this.world.terrainHeight = heightAt;
    this.cameras.heightAt = heightAt;
    this.weapons.heightAt = heightAt;
    this.world.setBackdropVisible(!grid);
    this.godBackdrop.visible = grid;
    if (!grid) {
      const lift = (object) => {
        if (!object?.position) return;
        const ground = Math.max(0, heightAt(object.position.x, object.position.z));
        if (object.position.y < ground + 30) object.position.y = ground + 30;
      };
      lift(this.player);
      for (const enemy of this.mission.enemyJets) lift(enemy);
    }
  }

  _leaveGodBackdrop() {
    if (!this._godBackdropActive) return;
    this._godBackdropActive = false;
    const heightAt = this._godTerrainHeight;
    this.world.terrainHeight = heightAt;
    this.cameras.heightAt = heightAt;
    this.weapons.heightAt = heightAt;
    this._godTerrainHeight = null;
    this.world.setBackdropVisible(true);
    this.godBackdrop.visible = false;
  }

  _mountShowcase() {
    if (this.showcaseParts?.group) {
      this.scene.remove(this.showcaseParts.group);
      disposeModel(this.showcaseParts.group);
    }
    const loadout = getPlayerLoadout(this.settings.aircraft);
    this.showcaseParts = createJetModel({
      variant: 'showcase',
      aircraft: loadout.aircraft,
      showMissiles: loadout.showMissiles,
      rocketPods: loadout.rocketPods || 0,
    });
    this.showcaseGroup = this.showcaseParts.group;
    this.showcaseGroup.visible = true;
    this.scene.add(this.showcaseGroup);
    this.showcase = {
      group: this.showcaseGroup,
      position: this.showcaseGroup.position,
      forward: new THREE.Vector3(0, 0, -1),
    };
    this._applyTeamColors();
  }

  _loadSettings() {
    try {
      return sanitizeSettings(JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}'));
    } catch {
      return { ...DEFAULT_SETTINGS };
    }
  }

  _loadUiLayout() {
    try {
      return sanitizeUiLayout(JSON.parse(localStorage.getItem(HUD_LAYOUT_KEY) || '{}'));
    } catch {
      return { positions: {} };
    }
  }

  _saveUiLayout() {
    try {
      localStorage.setItem(HUD_LAYOUT_KEY, JSON.stringify(this.uiLayout));
    } catch {
      /* storage can be unavailable in private mode */
    }
  }

  setUiLayout(layout) {
    this.uiLayout = sanitizeUiLayout(layout);
    this._saveUiLayout();
    this.ui?._applyUiLayout?.();
  }

  _flightTuning() {
    const s = this.settings;
    return {
      thrustScale: s.thrustScale,
      afterburnerScale: s.afterburnerScale,
      dragScale: s.dragScale,
      energyBleed: s.energyBleed,
      pitchScale: s.pitchScale,
      rollScale: s.rollScale,
      yawScale: s.yawScale,
      maxG: s.maxG,
      turnRadiusScale: s.turnRadiusScale,
      stallSpeed: s.stallSpeed,
      throttleResponse: s.throttleResponse,
      gravityScale: s.gravityScale,
      engineSpool: s.engineSpool,
      controlResponse: s.controlResponse,
      pitchResponse: s.pitchResponse,
      rollResponse: s.rollResponse,
      yawResponse: s.yawResponse,
      transonicDrag: s.transonicDrag,
      stallSeverity: s.stallSeverity,
      afterburnerSeconds: s.afterburnerSeconds,
      afterburnerRecharge: s.afterburnerRecharge,
    };
  }

  _cameraTuning() {
    const s = this.settings;
    return {
      chaseFov: s.chaseFov,
      cockpitFov: s.cockpitFov,
      godFov: s.godFov,
      chaseDistance: s.chaseDistance,
      cameraShake: s.cameraShake,
      godSway: s.godSway,
      godLookSensitivity: s.godLookSensitivity,
      aimZoom: s.aimZoom,
    };
  }

  _applySettings() {
    const s = this.settings;
    this.input.mouseFlight = s.mouseFlight;
    this.input.mouseSensitivity = s.mouseSensitivity;
    this.input.aimSensitivity = s.aimSensitivity;
    this.input.invertY = s.invertMouseY;
    this.input.invertPitchKeys = s.invertPitchKeys;
    document.documentElement.style.setProperty('--ui-scale', String(s.uiScale));
    this.player?.setTuning?.(this._flightTuning());
    this.cameras?.setTuning?.(this._cameraTuning());
    this.cameras?.setFollow?.(s.thirdPersonFollow);
    this.godTrails?.setStyle?.({ width: s.trailWidth, maxPoints: s.trailLength });
    if (this.hudCanvas) this.hudCanvas.style.opacity = String(s.hudOpacity);
    if (this.renderer) {
      const ratio = this._pixelRatio();
      if (this._lastPixelRatio !== ratio) {
        this.renderer.setPixelRatio(ratio);
        this.renderer.setSize(window.innerWidth, window.innerHeight, false);
        this._lastPixelRatio = ratio;
      }
      this.renderer.shadowMap.enabled = s.shadows;
      if (this.world?.sun) this.world.sun.castShadow = s.shadows;
      if (s.shadows) this.renderer.shadowMap.needsUpdate = true;
    }
    if (this.sound) {
      this.sound.setMuted(s.muted);
      this.sound.setMasterVolume(s.masterVolume / 100);
      this.sound.setSfxVolume(s.sfxVolume / 100);
      this.sound.setMusicEnabled(s.bgmEnabled);
      this.sound.setMusicVolume(s.bgmVolume / 100);
    }
    this._applyGridColor();
    if (this.world) {
      this.world.setTheme?.(WORLD_THEMES[s.worldTheme] || WORLD_THEMES.valley);
      this.world.setColors?.({ terrain: s.terrainTint, water: s.waterColor, cloud: s.cloudTint });
      this.world.setGodBackground?.(s.gridBackground);
    }
    this._applyTeamColors();
    if (this._godBackdropActive) this._applyGodBackdrop();
    this._applyAxesVisibility?.();
  }

  _applyTeamColors() {
    if (!this.player || !this.wingman || !this.mission) return;
    const ally = { outer: new THREE.Color(this.settings.allyColor) };
    const enemy = { outer: new THREE.Color(this.settings.enemyColor) };
    if (this.player.parts) setJetFlamePalette(this.player.parts, ally);
    if (this.wingman.model) setJetFlamePalette(this.wingman.model, ally);
    if (this.showcaseParts) setJetFlamePalette(this.showcaseParts, ally);
    for (const jet of this.mission.enemyJets) if (jet.model) setJetFlamePalette(jet.model, enemy);
    this.godTrails?.setColors?.({ player: this.settings.allyColor, enemy: this.settings.enemyColor });
  }

  paintEnemyModel(model) {
    setJetFlamePalette(model, { outer: new THREE.Color(this.settings.enemyColor) });
  }

  setSetting(key, value) {
    const def = SETTINGS_BY_KEY[key];
    if (!def) return;
    if (key === 'aircraft') {
      this.setPlayerLoadout(value);
      return;
    }
    const next = normalizeSettingValue(def, value);
    if (next === undefined || this.settings[key] === next) return;
    this.settings[key] = next;
    if (key === 'worldTheme') {
      const theme = WORLD_THEMES[next];
      for (const [colorKey, colorValue] of Object.entries(theme?.colors || {})) {
        const colorDef = SETTINGS_BY_KEY[colorKey];
        const normalized = normalizeSettingValue(colorDef, colorValue);
        if (normalized !== undefined) this.settings[colorKey] = normalized;
      }
    }
    if (key === 'mouseFlight' && !next) this.input.exitPointerLock();
    if (key === 'godAutoDogfight' && this.mode === 'god') this.dogfight.enabled = next;
    this._saveSettings();
    this._applySettings();
    this.ui?._updateSettingsUI();
  }

  resetSettings() {
    const aircraft = DEFAULT_SETTINGS.aircraft;
    this.settings = { ...DEFAULT_SETTINGS };
    this._saveSettings();
    if (this.state === 'menu' && this.player.loadout.id !== aircraft) {
      this.player.setLoadout(aircraft);
      this._mountShowcase();
      this._applyAxesVisibility();
      this.showcaseTime = 0;
      this._updateShowcase(0);
      this.cameras.updateMenu(0, this.showcase);
    }
    this._applySettings();
    this.ui?._updateSettingsUI();
  }

  setPlayerLoadout(loadoutId) {
    if (this.state !== 'menu' || !PLAYER_LOADOUTS[loadoutId]) return;
    this.settings.aircraft = loadoutId;
    this._saveSettings();
    this.player.setLoadout(loadoutId);
    this._mountShowcase();
    this._applyAxesVisibility();
    this.showcaseTime = 0;
    this._updateShowcase(0);
    this.cameras.updateMenu(0, this.showcase);
    this.ui?._updateSettingsUI();
  }

  _saveSettings() {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(this.settings));
    } catch {
      /* storage can be unavailable in private mode */
    }
  }

  _pixelRatio() {
    const dpr = window.devicePixelRatio || 1;
    const quality = this.settings.quality === 'medium' ? 1.2 : this.settings.quality === 'low' ? 0.85 : 1.6;
    return Math.max(0.4, Math.min(2.2, Math.min(dpr, quality) * this.settings.resolutionScale));
  }

  setQuality(quality) {
    this.setSetting('quality', quality);
  }

  setMouseFlight(enabled) {
    this.setSetting('mouseFlight', Boolean(enabled));
  }

  setAxesVisible(value) {
    this.setSetting('axes', Boolean(value));
  }

  toggleAxes() {
    this.setAxesVisible(!this.settings.axes);
    if (this.state === 'playing' || this.state === 'dead') {
      this.ui.radio(this.settings.axes ? '世界坐标轴：开启（X 红 · Y 绿 · Z 蓝）' : '世界坐标轴：关闭');
    }
  }

  _applyAxesVisibility() {
    if (this.player?.parts?.axes) this.player.parts.axes.visible = this.settings.axes;
    if (this.showcaseParts?.axes) this.showcaseParts.axes.visible = this.settings.axes;
  }

  toggleMute() {
    this.setSetting('muted', !this.settings.muted);
    if (this.state === 'playing' || this.state === 'dead') {
      this.ui.radio(this.settings.muted ? '音效与配乐已关闭' : '音效与配乐已开启');
    }
  }

  _onResize() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    this.renderer.setPixelRatio(this._pixelRatio());
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.hud.resize();
    this.godTrails.setResolution(w, h);
    this.ui?._updateSettingsUI?.();
  }

  _onPointerLockChange() {
    if (document.pointerLockElement === this.canvas) return;
    this._lastPointerUnlock = performance.now();
    if ((this.state === 'playing' || this.state === 'dead') && this.settings.mouseFlight) {
      this.pause();
    }
  }

  _onGlobalKeyDown(event) {
    if (event.repeat || this.ui?.settingsOpen || this.ui?.layoutEditing) return;
    if (event.code === 'Escape') {
      if (performance.now() - this._lastPointerUnlock < 300) return;
      if (this.state === 'playing' || this.state === 'dead' || this.state === 'paused') {
        event.preventDefault();
        this.togglePause();
      }
    } else if (event.code === 'KeyH') {
      if (this.state === 'playing' || this.state === 'dead' || this.state === 'paused') {
        event.preventDefault();
        this.togglePause();
      }
    } else if (event.code === 'KeyM') {
      this.toggleMute();
    } else if (event.code === 'KeyV') {
      if (this.state !== 'loading') this.toggleAxes();
    } else if (event.code === 'KeyI') {
      if (this.state === 'playing' || this.state === 'dead') {
        event.preventDefault();
        const next = !this.settings.invertPitchKeys;
        this.setSetting('invertPitchKeys', next);
        this.ui?.radio(`俯仰按键翻转：${next ? '开启' : '关闭'}。`);
      }
    }
  }

  start() {
    this.lastTime = performance.now();
    this._stallBeepTimer = 0;
    this.running = true;
    requestAnimationFrame(this._frame);
  }

  _frame = (now) => {
    if (!this.running) return;
    let dt = (now - this.lastTime) / 1000;
    this.lastTime = now;
    if (!Number.isFinite(dt) || dt < 0) dt = 0;
    dt = Math.min(dt, 0.05);

    this.update(dt);
    this.renderer.render(this.scene, this.camera);
    this.hud.draw(this);
    this.ui.update();
    this.input.clearEdges();
    requestAnimationFrame(this._frame);
  };

  update(dt) {
    if (this.state === 'menu') {
      if (this.sound.ready) this.sound.update({ active: false });
      return;
    }
    if (this.state === 'paused' || this.state === 'victory' || this.state === 'defeat') return;

    this.elapsed += dt;

    if (this.state === 'playing') {
      const wheel = this.input.takeWheel();
      const look = this.input.takeLook();
      const godCamera = this.mode === 'god' && this.cameras.mode === 'god';
      const freeLook = godCamera && this.input.isMouseButtonDown('right');
      this.godFreeLook = freeLook;
      this.cameras.setGodFreeLook(freeLook);
      if (godCamera && freeLook && (look.x || look.y)) this.cameras.orbitGod(look.x, look.y);
      if (godCamera && this.cameras.mode === 'god' && wheel) this.cameras.zoomGod(wheel);
      if (this.mode === 'god' && this.input.wasPressed('KeyF')) this.dogfight.toggle();
      else if (this.mode === 'god' && this.dogfight.enabled && this.input.hasFlightKeys()) this.dogfight.toggle();
      if (this.mode === 'god' && this.input.wasPressed('KeyB')) {
        const next = this.settings.godBackdrop === 'grid' ? 'world' : 'grid';
        this.setSetting('godBackdrop', next);
        this.ui.radio(`上帝模式背景：${next === 'grid' ? '纯坐标轴' : '地形世界'}。`);
      }
      this.dogfight.update(dt);
      const autoDogfight = this.mode === 'god' && this.dogfight.enabled;
      const controls = autoDogfight
        ? (this.input.getFlightInput(dt, false), null)
        : this.input.getFlightInput(dt, !freeLook);
      const aiming = !autoDogfight && this.cameras.mode !== 'god' && this.player.alive &&
        (this.input.isDown('AltLeft') || this.input.isDown('AltRight'));
      this.input.aiming = aiming;
      this.cameras.aiming = aiming;
      if (this.input.wasPressed('KeyC')) {
        this.cameras.cycleMode(this.mode === 'god' ? ['god', 'chase', 'cockpit'] : ['chase', 'cockpit']);
        this.player.setCockpitView(this.cameras.mode === 'cockpit');
      }
      let pendingNotice = null;
      if (this.mode === 'god') {
        if (this.input.wasPressed('Digit1') && this.weapons.setGodWeapon('cannon')) {
          pendingNotice = '主武器：30mm 机炮。';
        } else if (this.input.wasPressed('Digit2') && this.weapons.setGodWeapon('rocket')) {
          pendingNotice = '主武器：火箭弹。';
        }
      }
      if (!autoDogfight && this.input.wasPressed('KeyZ') && this.player.toggleHover()) {
        pendingNotice = this.player.hoverMode
          ? '悬停模式启动：速度制动并自动配平。Shift 上升，Ctrl 下降，W/S 升降，Q/E 转向，Z 恢复飞行。'
          : '恢复飞行模式：推力恢复，保持当前航向。';
      }
      if (!autoDogfight && this.input.wasPressed('Digit0')) this.player.cancelManeuver();
      for (const maneuver of MANEUVERS) {
        if (autoDogfight) break;
        if (this.mode === 'god' && (maneuver.key === 'Digit1' || maneuver.key === 'Digit2')) continue;
        if (!this.input.wasPressed(maneuver.key)) continue;
        if (this._playerClearance() < maneuver.minClearance) {
          pendingNotice = `${maneuver.label} 至少需要 ${maneuver.minClearance} 米离地高度。`;
          continue;
        }
        if (this.player.startManeuver(maneuver.id)) {
          pendingNotice = `自动机动：${maneuver.label}。按 0 取消自动控制。`;
        }
      }
      if (autoDogfight) this.dogfight.updateAutoFlight(dt);
      else this.player.update(dt, controls);
      if (this.player.alive && this.player.stalled) {
        this._stallBeepTimer -= dt;
        if (this._stallBeepTimer <= 0) {
          this._stallBeepTimer = 0.38;
          this.sound.stallBeep();
        }
      } else {
        this._stallBeepTimer = 0;
      }
      this._consumePlayerEvents();
      if (pendingNotice) this.ui.radio(pendingNotice);
      if (this.player.alive) this._checkWorldCollision();
      this.mission.update(dt);
      if (this.state === 'playing') this._checkEnemyCollision();
      this.weapons.update(dt, this.state === 'playing');
    } else if (this.state === 'dead') {
      this.respawnTimer -= dt;
      this.mission.update(dt);
      this.weapons.update(dt, false);
      if (this.respawnTimer <= 0) this._respawnPlayer();
    }

    if (this.state === 'playing' || this.state === 'dead') this.wingman.update(dt);

    if (this.state !== 'playing' && this.state !== 'dead') {
      if (this.sound.ready) this.sound.update({ active: false });
      return;
    }

    const player = this.player;
    this.sound.update({
      throttle: player.throttle,
      afterburner: player.afterburner,
      maxAfterburner: player.maxAfterburner,
      speed: player.speed,
      active: this.state === 'playing' && player.alive,
      g: player.gForce,
    });
    if (this.state === 'dead') this.cameras.updateDeath(dt);
    else this.cameras.updateFlight(dt, player, this.mode === 'god' ? this._godEnemy() : null);
    this.effects.update(dt, this.camera, this.renderer);
    this.world.update(dt, player.position);
    if (this.mode === 'god' && this.state === 'playing') {
      this.godTrails.update(dt, player, this._godEnemy());
    }
  }

  _consumePlayerEvents() {
    if (!this.player.events?.length) return;
    for (const event of this.player.events) {
      if (event.type !== 'maneuver') continue;
      if (event.status === 'complete') this.ui.radio(`机动完成：${event.label}`);
      else if (event.status === 'aborted') this.ui.radio(`机动中止：${event.label} 未能在时限内改出。`);
      else if (event.status === 'cancelled') this.ui.radio('自动机动已取消。');
    }
    this.player.events.length = 0;
  }

  _playerClearance() {
    const p = this.player.position;
    return p.y - Math.max(0, this.world.terrainHeight(p.x, p.z));
  }

  _godEnemy() {
    return this.mission.enemyJets.find((enemy) => enemy.alive) || null;
  }

  getGodTelemetry() {
    const player = this.player;
    const weapons = this.weapons;
    const heading = (radians) => ((THREE.MathUtils.radToDeg(radians) % 360) + 360) % 360;
    const data = {
      player: {
        speed: player.getSpeedKmh(),
        heading: heading(player.attitude.heading),
        lock: weapons.locked ? 'locked' : weapons.lockProgress > 0.04 ? 'locking' : 'none',
        missiles: player.ammo.missiles,
      },
      enemy: null,
    };
    const enemy = this._godEnemy();
    if (enemy) {
      _godDir.copy(player.position).sub(enemy.position);
      const distance = _godDir.length();
      _godDir.divideScalar(Math.max(distance, 0.001));
      const enemyLock = distance < ENEMY.missileRange && enemy.missilesLeft > 0 && _godDir.dot(enemy.forward) > 0.55;
      data.enemy = {
        speed: enemy.speed * 3.6,
        heading: heading(Math.atan2(enemy.forward.x, -enemy.forward.z)),
        lock: enemyLock ? 'locked' : 'none',
        missiles: enemy.missilesLeft,
      };
    }
    return data;
  }

  _updateShowcase(dt) {
    this.showcaseTime += dt;
    const time = this.showcaseTime;
    const angle = time * 0.055 + 0.55;
    const radius = 1350;
    const altitude = 1150 + Math.sin(time * 0.31) * 26;
    const pos = this.showcase.position;
    pos.set(
      SHOWCASE_CENTER.x + Math.cos(angle) * radius,
      altitude,
      SHOWCASE_CENTER.z + Math.sin(angle) * radius,
    );
    _showcaseTangent.set(-Math.sin(angle), 0, Math.cos(angle)).normalize();
    _showcaseNext.copy(pos).addScaledVector(_showcaseTangent, 260);
    _showcaseDummy.position.copy(pos);
    _showcaseDummy.up.set(0, 1, 0);
    _showcaseDummy.lookAt(_showcaseNext);
    _showcaseDummy.rotateZ(-0.3);
    this.showcase.group.quaternion.copy(_showcaseDummy.quaternion);
    this.showcase.forward.copy(_showcaseTangent);
    if (this.showcaseParts.axes) this.showcaseParts.axes.quaternion.copy(this.showcaseGroup.quaternion).invert();
    animateJetModel(this.showcaseParts, {
      throttle: 0.86,
      afterburner: true,
      pitch: 0,
      roll: 0.45,
    }, time);
  }

  startMission(mode) {
    this._leaveGodBackdrop();
    this.mode = mode === 'free' ? 'free' : mode === 'aim' ? 'aim' : mode === 'god' ? 'god' : 'combat';
    this.score = 0;
    this.elapsed = 0;
    this.lives = this.mode === 'combat' ? PLAYER.lives : Infinity;
    this.respawnTimer = 0;

    this.effects.clear();
    this.weapons.reset();
    this.dogfight.reset();
    if (this.mode === 'god') this.dogfight.enabled = this.settings.godAutoDogfight;
    const desiredLoadout = this.mode === 'god' ? 'f45a_air' : this.settings.aircraft;
    if (this.player.loadout.id !== desiredLoadout) {
      this.player.setLoadout(desiredLoadout);
      this._applyAxesVisibility();
    }
    this.player.reset();
    this._applyTeamColors();
    this.playerTarget.alive = true;
    this.playerTarget.health = this.player.health;
    if (this.mode === 'god') this._enterGodBackdrop();
    this.mission.start(this.mode);
    this.wingman.reset();
    this.wingman.show(this.mode !== 'aim' && this.mode !== 'god');
    if (this.mode === 'aim') this._applyPracticeAmmo();
    this.weapons.autoSelectTarget();

    this.cameras.mode = this.mode === 'god' ? 'god' : 'chase';
    this.cameras.aiming = false;
    this.input.aiming = false;
    this.godFreeLook = false;
    this.cameras.setGodFreeLook(false);
    if (this.mode === 'god') this.cameras.resetGodView();
    this.cameras.snapFlight(this.player, this.mode === 'god' ? this._godEnemy() : null);
    this.player.setCockpitView(false);
    this.player.show(true);
    this.showcaseGroup.visible = false;
    this.godTrails.setVisible(this.mode === 'god');
    if (this.mode === 'god') this.godTrails.reset(this.player, this._godEnemy());

    this.state = 'playing';
    this.input.enable(true);
    this.sound.init();
    this.sound.setMuted(this.settings.muted);

    this.ui.enterFlight(this.mode, this.mission.getObjectives());
    if (this.mode === 'combat') {
      this.ui.banner('SORTIE 01 · 制空作战', '夺取制空权', '击落 8 架敌机（含 2 架 F-45A），摧毁 2 个防空阵地与 1 座雷达站', 3800);
      this.ui.radio('指挥中心：僚机 F-45A 已就位，敌机正在接近。');
    } else if (this.mode === 'aim') {
      this.ui.banner('GUNNERY RANGE', '瞄准练习', '30mm 机炮 × 600 · 火箭弹 × 16 · T 切换靶标', 3200);
      this.ui.radio('靶场已就绪：30mm 机炮和 16 发火箭弹。清空靶标后自动补充。');
    } else if (this.mode === 'god') {
      this.ui.banner('GOD VIEW', '上帝模式', '右键自由视角 · 1/2 切换武器 · F 自动狗斗 · C 切换镜头 · B 地形/坐标轴', 3600);
      this.ui.radio('上帝模式启动：右键拖动自由视角，1/2 切换机炮/火箭弹，F 切换 AI 自动狗斗，B 切换地形/纯坐标轴。');
    } else {
      this.ui.banner('FLIGHT ACADEMY', '机动教学', '按 1–7 演示机动，按 0 取消；其他时候可自由飞行', 3200);
      this.ui.radio('训练空域已开放：按 1–7 演示机动，按 Z 悬停。');
    }
    this.input.requestPointerLock();
  }

  restartMission() {
    this.startMission(this.mode);
  }

  pause() {
    if (this.state !== 'playing' && this.state !== 'dead') return;
    this._previousState = this.state;
    this.state = 'paused';
    this.input.aiming = false;
    this.cameras.aiming = false;
    this.input.enable(false);
    this.input.exitPointerLock();
    if (this.sound.ready) this.sound.update({ active: false });
    this.ui.showPause();
  }

  resume() {
    if (this.state !== 'paused') return;
    this.state = this._previousState;
    this.input.enable(this.state === 'playing');
    this.ui.hidePause();
    if (this.settings.mouseFlight) this.input.requestPointerLock();
  }

  togglePause() {
    if (this.state === 'playing' || this.state === 'dead') this.pause();
    else if (this.state === 'paused') this.resume();
  }

  quitToMenu() {
    this.input.enable(false);
    this.input.exitPointerLock();
    this.input.aiming = false;
    this.cameras.aiming = false;
    this.mission.clear();
    this.weapons.reset();
    this.effects.clear();
    this.player.show(false);
    this.playerTarget.alive = false;
    this.wingman.show(false);
    this.godTrails.setVisible(false);
    this.dogfight.reset();
    this.godFreeLook = false;
    this.cameras.setGodFreeLook(false);
    this._leaveGodBackdrop();
    this.state = 'menu';
    this.showcaseTime = 0;
    this.cameras.menuTime = 0;
    this.showcaseGroup.visible = true;
    if (this.sound.ready) this.sound.update({ active: false });
    this._updateShowcase(0);
    this.cameras.updateMenu(0, this.showcase);
    this.ui.showMenu();
  }

  endMission(outcome) {
    if (this.state === 'victory' || this.state === 'defeat') return;
    this.input.aiming = false;
    this.cameras.aiming = false;
    this._leaveGodBackdrop();
    this.godFreeLook = false;
    this.cameras.setGodFreeLook(false);
    this.state = outcome;
    this.input.enable(false);
    this.input.exitPointerLock();
    if (this.sound.ready) this.sound.update({ active: false });
    const shots = this.weapons.stats.shots;
    const hits = this.weapons.stats.hits;
    const accuracy = shots > 0 ? Math.round((hits / shots) * 100) : 0;
    this.ui.showResult({
      outcome,
      score: this.score,
      time: this.elapsed,
      air: this.mission.kills.air,
      airGoal: this.mission.goals.air,
      sam: this.mission.kills.sam,
      samGoal: this.mission.goals.sam,
      radar: this.mission.kills.radar,
      radarGoal: this.mission.goals.radar,
      accuracy,
    });
  }

  _checkWorldCollision() {
    if (!this.player.alive) return;
    const p = this.player.position;
    if (this.mode === 'god') {
      const ground = Math.max(0, this.world.terrainHeight(p.x, p.z));
      const floor = ground + (this.settings.godBackdrop === 'world' ? 3 : 10);
      if (p.y < floor) p.y = floor;
      return;
    }
    const ground = Math.max(0, this.world.terrainHeight(p.x, p.z));
    if (p.y <= ground + 3 || Math.abs(p.x) > 14500 || Math.abs(p.z) > 14500) {
      this._playerLost('crash');
      return;
    }
    for (const collider of this.world.colliders) {
      if (
        p.x > collider.minX && p.x < collider.maxX &&
        p.z > collider.minZ && p.z < collider.maxZ &&
        p.y < collider.top
      ) {
        this._playerLost('crash');
        return;
      }
    }
  }

  _checkEnemyCollision() {
    if (!this.player.alive) return;
    const player = this.player;
    for (const enemy of this.mission.enemyJets) {
      if (!enemy.alive) continue;
      const distSq = enemy.position.distanceToSquared(player.position);
      if (distSq < 13.5 * 13.5) {
        this.mission.damageTarget(enemy.target, 999, 'collision', enemy.position);
        if (this.state === 'playing') this.damagePlayer(160, 'collision');
        break;
      }
    }
  }

  damagePlayer(amount, source) {
    if (this.state !== 'playing' || !this.player.alive) return;
    if (this.mode === 'god' && this.settings.godInvincible) return;
    const took = this.player.takeDamage(amount * this.settings.playerDamageScale);
    if (took && this.player.health <= 0) this._playerLost('damage');
  }

  _playerLost(reason) {
    if (this.state !== 'playing') return;
    const player = this.player;
    player.health = 0;
    player.alive = false;
    this.playerTarget.alive = false;
    player.show(false);
    this.effects.explosion(player.position, 1.6, { ground: reason === 'crash' || reason === 'collision' });
    this.sound.explosion(1);
    this.cameras.startDeath(player.position);
    this.input.aiming = false;
    this.cameras.aiming = false;
    this.input.enable(false);
    this.state = 'dead';
    this.respawnTimer = PLAYER.respawnDelay;
    if (this.mode === 'god') this.godTrails.setVisible(false);
    if (this.mode === 'combat') this.lives -= 1;
    if (this.mode === 'combat' && this.lives <= 0) {
      this.endMission('defeat');
      return;
    }
    this.ui.radio('机体损毁，正在重新部署…');
  }

  _respawnPlayer() {
    if (this.mode === 'combat' && this.lives <= 0) {
      this.endMission('defeat');
      return;
    }
    this.player.reset();
    this.player.show(true);
    this.wingman.reset();
    if (this.mode === 'aim') this._applyPracticeAmmo();
    this.playerTarget.alive = true;
    this.playerTarget.health = this.player.health;
    this.state = 'playing';
    this.cameras.snapFlight(this.player, this.mode === 'god' ? this._godEnemy() : null);
    this.input.enable(true);
    this.weapons.autoSelectTarget();
    if (this.mode === 'god') {
      this.godTrails.setVisible(true);
      this.godTrails.reset(this.player, this._godEnemy());
    }
    this.ui.hideRespawn();
    this.ui.radio(this.mode === 'combat' ? '重新部署完成，继续行动。'
      : this.mode === 'aim' ? '重新部署完成，继续瞄准练习。'
        : this.mode === 'god' ? '重新部署完成，继续狗斗观察。' : '重新部署完成。');
  }

  _applyPracticeAmmo() {
    this.player.ammo = { ...PRACTICE.ammo };
    for (const missile of this.player.parts.missiles) missile.visible = false;
  }

  refillPracticeAmmo() {
    if (this.mode === 'aim') this._applyPracticeAmmo();
  }

  radio(text) {
    this.ui.radio(text);
  }

  registerKill(target, points, source = 'gun', label = null) {
    this.score += points;
    this.player.killMarker = Math.max(this.player.killMarker, 0.85);
    const sourceName = {
      gun: '机炮', missile: '空空导弹', rocket: '火箭弹', crash: '坠毁', collision: '撞毁',
    }[source] || '';
    let text;
    if (target?.kind === 'jet') {
      text = label ? `${label}  +${points}` : `击落 ${target.name}${sourceName ? ' · ' + sourceName : ''}  +${points}`;
    } else if (target) {
      const verb = target.kind === 'sam' ? '摧毁防空阵地'
        : target.kind === 'radar' ? '摧毁雷达站'
          : target.kind === 'drone' ? '击落靶机' : '摧毁地面靶';
      text = `${verb}${sourceName ? ' · ' + sourceName : ''}  +${points}`;
    } else {
      text = label || `战果确认  +${points}`;
    }
    const practice = target?.kind === 'drone' || target?.kind === 'ground';
    this.ui.killFeed(text, target?.kind === 'jet' || practice ? '' : 'warn');
  }
}
