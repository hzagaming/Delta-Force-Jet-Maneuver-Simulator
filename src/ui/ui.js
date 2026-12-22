import { formatTime } from './format.js';
import { MANEUVERS } from '../game/constants.js';
import { PLAYER_LOADOUTS } from '../game/fleet.js';

function formatLives(lives) {
  return Number.isFinite(lives) ? `×${Math.max(0, lives)}` : '×∞';
}

export class UI {
  constructor(game) {
    this.game = game;
    this.dom = {};
    this.objectiveRows = [];
    this.tutorialRows = [];
    this.tutorialMode = false;
    this.tutorialShownId = null;
    this.tutorialStepItems = [];
    this.tutorialCompleted = new Set();
    this.radioTimer = null;
    this.bannerTimer = null;
    const ids = [
      'loading', 'screen-menu', 'screen-pause', 'screen-result', 'flight-hud',
      'mission-title', 'mission-mode-chip', 'objective-list', 'mission-note',
      'tutorial-panel', 'tutorial-list', 'tutorial-active-title', 'tutorial-steps',
      'aim-panel', 'aim-drone-count', 'aim-ground-count',
      'stat-score', 'stat-time', 'stat-lives',
      'stat-score-label', 'stat-time-label', 'stat-lives-label',
      'weapon-panel', 'radio', 'radio-text',
      'banner', 'banner-kicker', 'banner-title', 'banner-sub',
      'kill-feed', 'health-value', 'health-fill', 'ammo-gun', 'ammo-missile',
      'ammo-rocket', 'ammo-flare', 'camera-label', 'damage-vignette',
      'respawn-overlay', 'respawn-count', 'respawn-lives',
      'result-kicker', 'result-title', 'result-sub', 'result-score', 'result-time',
      'result-air', 'result-sam', 'result-radar', 'result-accuracy', 'result-note',
      'btn-combat', 'btn-free', 'btn-aim', 'btn-god', 'btn-mouse', 'btn-resume', 'btn-restart',
      'btn-quit', 'btn-again', 'btn-result-menu', 'cockpit-layer', 'btn-axes',
      'special-status', 'special-title', 'special-sub',
      'aircraft-control', 'aircraft-hint', 'spec-aircraft', 'spec-weapon', 'spec-enemy',
      'god-panel', 'god-friend-speed', 'god-friend-heading', 'god-friend-lock', 'god-friend-missiles',
      'god-enemy-speed', 'god-enemy-heading', 'god-enemy-lock', 'god-enemy-missiles',
      'god-camera-state', 'god-weapon-state', 'god-ai-state', 'god-suggestion', 'hint-maneuver',
    ];
    for (const id of ids) this.dom[id] = document.getElementById(id);
    this.resultCard = document.querySelector('.result-card');

    this._bindButton('btn-combat', () => game.startMission('combat'));
    this._bindButton('btn-free', () => game.startMission('free'));
    this._bindButton('btn-aim', () => game.startMission('aim'));
    this._bindButton('btn-god', () => game.startMission('god'));
    this._bindButton('btn-resume', () => game.resume());
    this._bindButton('btn-restart', () => game.restartMission());
    this._bindButton('btn-quit', () => game.quitToMenu());
    this._bindButton('btn-again', () => game.restartMission());
    this._bindButton('btn-result-menu', () => game.quitToMenu());
    this._bindButton('btn-mouse', () => game.setMouseFlight(!game.settings.mouseFlight));
    this._bindButton('btn-axes', () => game.toggleAxes());

    document.querySelectorAll('#quality-control button').forEach((button) => {
      button.addEventListener('click', () => {
        button.blur();
        game.setQuality(button.dataset.quality);
      });
    });

    this._buildAircraftControl();
    this._buildTutorial();
    this._updateSettingsUI();
  }

  _buildAircraftControl() {
    const control = this.dom['aircraft-control'];
    if (!control) return;
    control.innerHTML = '';
    for (const loadout of Object.values(PLAYER_LOADOUTS)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.aircraft = loadout.id;
      button.textContent = loadout.label;
      button.addEventListener('click', () => {
        button.blur();
        this.game.setPlayerLoadout(loadout.id);
      });
      control.appendChild(button);
    }
  }

  _buildTutorial() {
    const list = this.dom['tutorial-list'];
    if (!list) return;
    list.innerHTML = '';
    this.tutorialRows = [];
    for (const maneuver of MANEUVERS) {
      const li = document.createElement('li');
      const key = document.createElement('span');
      key.className = 'tutorial-key';
      key.textContent = maneuver.key.replace('Digit', '');
      const label = document.createElement('span');
      label.className = 'tutorial-label';
      label.textContent = maneuver.label;
      li.append(key, label);
      list.appendChild(li);
      this.tutorialRows.push({ element: li, maneuver });
    }
  }

  _bindButton(id, callback) {
    const button = this.dom[id] || document.getElementById(id);
    if (!button) return;
    button.addEventListener('click', (event) => {
      event.currentTarget.blur();
      callback();
    });
  }

  _updateSettingsUI() {
    const mouseButton = this.dom['btn-mouse'];
    if (mouseButton) {
      mouseButton.setAttribute('aria-pressed', String(this.game.settings.mouseFlight));
      mouseButton.setAttribute('aria-label', this.game.settings.mouseFlight ? '关闭鼠标驾驶' : '开启鼠标驾驶');
    }
    const axesButton = this.dom['btn-axes'];
    if (axesButton) {
      axesButton.setAttribute('aria-pressed', String(this.game.settings.axes));
      axesButton.setAttribute('aria-label', this.game.settings.axes ? '隐藏世界坐标轴' : '显示世界坐标轴');
    }
    document.querySelectorAll('#quality-control button').forEach((button) => {
      button.classList.toggle('active', button.dataset.quality === this.game.settings.quality);
    });
    document.querySelectorAll('#aircraft-control button').forEach((button) => {
      button.classList.toggle('active', button.dataset.aircraft === this.game.settings.aircraft);
    });
    const loadout = PLAYER_LOADOUTS[this.game.settings.aircraft];
    if (!loadout) return;
    if (this.dom['spec-aircraft']) this.dom['spec-aircraft'].textContent = loadout.name;
    const shortWeapons = `30mm机炮 · ${loadout.ammo.rockets}发火箭弹`;
    const fullWeapons = [
      '30mm 机炮',
      `${loadout.ammo.rockets} 发火箭弹`,
      ...(loadout.ammo.missiles > 0 ? [`${loadout.ammo.missiles} 枚空空导弹`] : []),
    ].join(' · ');
    if (this.dom['aircraft-hint']) this.dom['aircraft-hint'].textContent = shortWeapons;
    if (this.dom['spec-weapon']) this.dom['spec-weapon'].textContent = fullWeapons;
  }

  hideLoading() {
    this.dom.loading?.classList.add('hidden');
  }

  showMenu() {
    this.hideLoading();
    this.hidePause();
    this.dom['special-status']?.classList.add('hidden');
    this.dom['cockpit-layer']?.classList.add('hidden');
    this.dom['screen-result']?.classList.add('hidden');
    this.dom['flight-hud']?.classList.add('hidden');
    this.dom['flight-hud']?.classList.remove('god-mode');
    this.dom['god-panel']?.classList.add('hidden');
    this.dom['screen-menu']?.classList.remove('hidden');
    this.hideRespawn();
    this._clearKillFeed();
    this.dom.radio?.classList.remove('show');
    this.dom.banner?.classList.remove('show');
    this._updateSettingsUI();
  }

  enterFlight(mode, objectives) {
    this.hideLoading();
    this.dom['cockpit-layer']?.classList.add('hidden');
    this.dom['screen-menu']?.classList.add('hidden');
    this.hidePause();
    this.dom['screen-result']?.classList.add('hidden');
    this.dom['flight-hud']?.classList.remove('hidden');
    this.hideRespawn();
    this._clearKillFeed();
    this.dom.radio?.classList.remove('show');
    this.dom.banner?.classList.remove('show');
    const aimMode = mode === 'aim';
    const godMode = mode === 'god';
    this.dom['flight-hud']?.classList.toggle('god-mode', godMode);
    this.dom['god-panel']?.classList.add('hidden');
    this.tutorialMode = mode === 'free';
    this.tutorialCompleted.clear();
    this.tutorialShownId = null;
    if (mode === 'combat') {
      this.dom['mission-title'].textContent = '制空作战';
      this.dom['mission-mode-chip'].textContent = 'COMBAT';
      this.dom['mission-note'].textContent = '僚机会协助攻击前方敌机；优先处理敌机与防空。';
    } else if (aimMode) {
      this.dom['mission-title'].textContent = '瞄准练习';
      this.dom['mission-mode-chip'].textContent = 'AIM';
      this.dom['mission-note'].textContent = '30mm 机炮与 16 发火箭弹；T 切换靶标。';
    } else if (godMode) {
      this.dom['mission-title'].textContent = '上帝模式';
      this.dom['mission-mode-chip'].textContent = 'GOD VIEW';
      this.dom['mission-note'].textContent = '1v1 狗斗：纯坐标网格背景；右键拖动自由视角，1/2 切换武器，F 切换 AI 自动狗斗，C 循环镜头。';
    } else {
      this.dom['mission-title'].textContent = '机动教学';
      this.dom['mission-mode-chip'].textContent = 'TRAINING';
      this.dom['mission-note'].textContent = '自由训练：按 1–7 演示，按 0 取消；按 Z 悬停，按 V 查看坐标轴。破S 需至少 1000 米离地高度。';
    }
    this.dom['mission-note'].style.display = mode === 'combat' || godMode ? '' : 'none';
    this.dom['objective-list'].classList.toggle('hidden', mode !== 'combat' && mode !== 'god');
    this.dom['tutorial-panel'].classList.toggle('hidden', !this.tutorialMode);
    this.dom['aim-panel'].classList.toggle('hidden', !aimMode);
    this.dom['tutorial-active-title'].textContent = '选择机动 · 按 1–7';
    this.dom['tutorial-steps'].innerHTML = '';
    this.dom['tutorial-panel'].classList.remove('lesson-active');
    this.dom['weapon-panel']?.classList.toggle('aim-mode', aimMode);
    this._setStatLabels(mode);
    this._setObjectives(mode === 'combat' ? objectives : []);
    this._updateHudValues(true);
  }

  _setStatLabels(mode) {
    const labels = mode === 'aim'
      ? ['命中', '射击', '命中率']
      : ['SCORE', 'TIME', 'AIRFRAMES'];
    const keys = ['stat-score-label', 'stat-time-label', 'stat-lives-label'];
    keys.forEach((key, index) => {
      if (this.dom[key]) this.dom[key].textContent = labels[index];
    });
  }

  _setObjectives(objectives) {
    this.objectiveRows = [];
    const list = this.dom['objective-list'];
    if (!list) return;
    list.innerHTML = '';
    for (const objective of objectives || []) {
      const li = document.createElement('li');
      const label = document.createElement('span');
      label.className = 'objective-label';
      label.textContent = objective.label;
      const count = document.createElement('span');
      count.className = 'objective-count';
      count.textContent = `${objective.current} / ${objective.total}`;
      li.append(label, count);
      list.appendChild(li);
      this.objectiveRows.push({ element: li, count, objective });
    }
  }

  showPause() {
    this.dom['screen-pause']?.classList.remove('hidden');
  }

  hidePause() {
    this.dom['screen-pause']?.classList.add('hidden');
  }

  showResult(result) {
    this.hidePause();
    this.hideRespawn();
    this.dom['cockpit-layer']?.classList.add('hidden');
    this.dom['flight-hud']?.classList.add('hidden');
    this.dom['flight-hud']?.classList.remove('god-mode');
    this.dom['god-panel']?.classList.add('hidden');
    this.dom['screen-menu']?.classList.add('hidden');
    this.dom['screen-result']?.classList.remove('hidden');
    this.resultCard?.classList.toggle('lose', result.outcome === 'defeat');
    this.dom['result-kicker'].textContent = result.outcome === 'victory' ? 'MISSION COMPLETE' : 'MISSION FAILED';
    this.dom['result-title'].textContent = result.outcome === 'victory' ? '任务完成' : '行动失败';
    this.dom['result-sub'].textContent = result.outcome === 'victory'
      ? '敌方防空体系已被压制，战区制空权回到己方手中。'
      : '所有机体已损失，敌方仍控制沙洲山谷空域。';
    this.dom['result-score'].textContent = String(result.score);
    this.dom['result-time'].textContent = formatTime(result.time);
    this.dom['result-air'].textContent = `${result.air} / ${result.airGoal}`;
    this.dom['result-sam'].textContent = `${result.sam} / ${result.samGoal}`;
    this.dom['result-radar'].textContent = `${result.radar} / ${result.radarGoal}`;
    this.dom['result-accuracy'].textContent = `${result.accuracy}%`;
    this.dom['result-note'].textContent = result.outcome === 'victory'
      ? '训练提示：下一次尝试提高机炮命中率，并尽量保存机体。'
      : '训练提示：低空规避时注意高度；面对导弹先释放热诱弹，再做高过载转弯。';
  }

  showRespawn(remaining, lives) {
    this.dom['respawn-overlay']?.classList.remove('hidden');
    this.dom['respawn-count'].textContent = Math.max(0, remaining).toFixed(1);
    this.dom['respawn-lives'].textContent = formatLives(lives);
  }

  hideRespawn() {
    this.dom['respawn-overlay']?.classList.add('hidden');
  }

  radio(text) {
    if (this.tutorialMode && text.startsWith('机动完成：')) {
      const label = text.slice('机动完成：'.length).trim();
      const maneuver = MANEUVERS.find((item) => item.label === label);
      if (maneuver) this.tutorialCompleted.add(maneuver.id);
    }
    const el = this.dom.radio;
    if (!el) return;
    this.dom['radio-text'].textContent = text;
    el.classList.add('show');
    clearTimeout(this.radioTimer);
    this.radioTimer = setTimeout(() => el.classList.remove('show'), 3600);
  }

  banner(kicker, title, sub, duration = 3600) {
    const el = this.dom.banner;
    if (!el) return;
    this.dom['banner-kicker'].textContent = kicker;
    this.dom['banner-title'].textContent = title;
    this.dom['banner-sub'].textContent = sub;
    el.classList.add('show');
    clearTimeout(this.bannerTimer);
    this.bannerTimer = setTimeout(() => el.classList.remove('show'), duration);
  }

  killFeed(text, type = '') {
    const list = this.dom['kill-feed'];
    if (!list) return;
    const li = document.createElement('li');
    if (type) li.classList.add(type);
    li.textContent = text;
    list.prepend(li);
    while (list.children.length > 5) list.lastElementChild.remove();
    setTimeout(() => li.remove(), 6500);
  }

  _clearKillFeed() {
    const list = this.dom['kill-feed'];
    if (list) list.innerHTML = '';
  }

  _updateHudValues(force = false) {
    const game = this.game;
    const player = game.player;
    const objectives = game.mission.getObjectives();
    if (force) this._setObjectives(objectives);
    for (const row of this.objectiveRows) {
      const objective = row.objective;
      const key = objective.key;
      const current = game.mission.kills[key] ?? objective.current;
      const text = `${current} / ${objective.total}`;
      if (row.count.textContent !== text) row.count.textContent = text;
      row.element.classList.toggle('complete', current >= objective.total);
    }

    if (game.mode === 'aim') {
      const stats = game.weapons.stats;
      const shots = stats.shots + (stats.rocketShots || 0);
      const hits = stats.hits + (stats.rocketHits || 0);
      const accuracy = shots > 0 ? `${Math.round((hits / shots) * 100)}%` : '--';
      this.dom['stat-score'].textContent = String(hits);
      this.dom['stat-time'].textContent = String(shots);
      this.dom['stat-lives'].textContent = accuracy;
      const targets = game.mission.getTargets();
      const aliveDrones = targets.filter((t) => t.alive && t.kind === 'drone').length;
      const aliveGround = targets.filter((t) => t.alive && t.kind === 'ground').length;
      const totals = game.mission.practiceTotals;
      this.dom['aim-drone-count'].textContent = `${aliveDrones} / ${totals.drone}`;
      this.dom['aim-ground-count'].textContent = `${aliveGround} / ${totals.ground}`;
    } else {
      const score = game.score.toLocaleString('en-US');
      if (this.dom['stat-score'].textContent !== score) this.dom['stat-score'].textContent = score;
      const time = formatTime(game.elapsed);
      if (this.dom['stat-time'].textContent !== time) this.dom['stat-time'].textContent = time;
      const lives = formatLives(game.lives);
      if (this.dom['stat-lives'].textContent !== lives) this.dom['stat-lives'].textContent = lives;
    }

    const health = Math.max(0, Math.round(player.health));
    this.dom['health-value'].textContent = String(health);
    const fill = this.dom['health-fill'];
    fill.style.width = `${Math.max(0, Math.min(100, health))}%`;
    if (health <= 30) fill.style.background = 'linear-gradient(90deg, #ff473b, #ff8a5a)';
    else if (health <= 60) fill.style.background = 'linear-gradient(90deg, #ffb24e, #ffd27a)';
    else fill.style.background = 'linear-gradient(90deg, #1e9fa9, #6df5df)';

    this.dom['ammo-gun'].textContent = String(player.ammo.gun);
    this.dom['ammo-missile'].textContent = String(player.ammo.missiles);
    this.dom['ammo-rocket'].textContent = String(player.ammo.rockets);
    this.dom['ammo-flare'].textContent = String(player.ammo.flares);
    this.dom['camera-label'].textContent = game.cameras.mode === 'chase' ? '视角：追尾'
      : game.cameras.mode === 'cockpit' ? '视角：舱内'
        : game.godFreeLook ? '视角：自由' : '视角：上帝';
    this.dom['damage-vignette'].style.opacity = String(Math.min(0.9, player.damageFlash));

    if (game.state === 'dead') {
      this.showRespawn(game.respawnTimer, game.lives);
    } else if (game.state === 'playing') {
      this.hideRespawn();
    }

    if (this.tutorialMode) this._updateTutorialHud(player);

    const special = this.dom['special-status'];
    if (special) {
      const maneuver = game.state === 'playing' && player.alive ? player.maneuver : null;
      if (maneuver) {
        const hint = MANEUVERS.find((item) => item.id === maneuver.id)?.hint || '';
        const phase = player.getManeuverPhaseLabel?.() || hint;
        this.dom['special-title'].textContent = `自动机动 · ${maneuver.label}`;
        this.dom['special-sub'].textContent = `${phase} · 按 0 取消`;
        special.classList.remove('hidden');
        special.classList.add('is-maneuver');
        special.classList.remove('is-hover');
      } else if (game.state === 'playing' && player.alive && player.hoverMode) {
        this.dom['special-title'].textContent = '悬停模式 · HOVER';
        this.dom['special-sub'].textContent = 'W/S 升降 · Ctrl 下降 · Q/E 转向 · Z 恢复飞行';
        special.classList.remove('hidden');
        special.classList.add('is-hover');
        special.classList.remove('is-maneuver');
      } else {
        special.classList.add('hidden');
        special.classList.remove('is-hover', 'is-maneuver');
      }
    }
  }

  _updateTutorialHud(player) {
    const active = player.maneuver;
    const activeId = active?.id || null;
    this.dom['tutorial-panel'].classList.toggle('lesson-active', Boolean(activeId));
    for (const row of this.tutorialRows) {
      const id = row.maneuver.id;
      row.element.classList.toggle('active', id === activeId);
      row.element.classList.toggle('completed', this.tutorialCompleted.has(id) && id !== activeId);
    }
    if (active) {
      const phase = player.getManeuverPhaseLabel?.() || '演示中';
      const title = `${active.label} · ${phase}`;
      if (this.dom['tutorial-active-title'].textContent !== title) {
        this.dom['tutorial-active-title'].textContent = title;
      }
      if (this.tutorialShownId !== activeId) {
        this.tutorialShownId = activeId;
        const steps = this.dom['tutorial-steps'];
        steps.innerHTML = '';
        this.tutorialStepItems = [];
        const maneuver = MANEUVERS.find((item) => item.id === activeId);
        for (const text of maneuver?.steps || []) {
          const li = document.createElement('li');
          li.textContent = text;
          steps.appendChild(li);
          this.tutorialStepItems.push(li);
        }
      }
      const definition = MANEUVERS.find((item) => item.id === activeId);
      const phaseStep = definition?.phaseStep?.[active.phase] ?? Math.min(active.phase, this.tutorialStepItems.length - 1);
      this.tutorialStepItems.forEach((li, index) => li.classList.toggle('active', index === phaseStep));
    } else {
      if (this.tutorialShownId !== null) {
        this.tutorialShownId = null;
        this.tutorialStepItems = [];
        this.dom['tutorial-steps'].innerHTML = '';
      }
      if (this.dom['tutorial-active-title'].textContent !== '选择机动 · 按 1–7') {
        this.dom['tutorial-active-title'].textContent = '选择机动 · 按 1–7';
      }
    }
  }

  update() {
    const game = this.game;
    const cockpitVisible = (game.state === 'playing' || game.state === 'paused') && game.cameras.mode === 'cockpit';
    this.dom['cockpit-layer']?.classList.toggle('hidden', !cockpitVisible);
    const godVisible = game.mode === 'god' && game.state === 'playing' && game.player.alive;
    this.dom['god-panel']?.classList.toggle('hidden', !godVisible);
    if (godVisible) this._updateGodPanel();
    const maneuverHint = this.dom['hint-maneuver'];
    if (maneuverHint && maneuverHint.dataset.mode !== game.mode) {
      maneuverHint.innerHTML = game.mode === 'god' ? '<kbd>3–7</kbd> 机动' : '<kbd>1–7</kbd> 机动';
      maneuverHint.dataset.mode = game.mode;
    }
    if (game.state === 'playing' || game.state === 'dead') this._updateHudValues();
  }

  _updateGodPanel() {
    const data = this.game.getGodTelemetry();
    const lockLabels = { locked: '锁定', locking: '锁定中', none: '未锁定' };
    const set = (id, value, state = '') => {
      const el = this.dom[id];
      if (!el) return;
      if (el.textContent !== value) el.textContent = value;
      if (state) el.dataset.state = state;
    };
    set('god-friend-speed', String(Math.round(data.player.speed)));
    set('god-friend-heading', `${String(Math.round(data.player.heading) % 360).padStart(3, '0')}°`);
    set('god-friend-lock', lockLabels[data.player.lock], data.player.lock);
    set('god-friend-missiles', String(data.player.missiles));
    if (data.enemy) {
      set('god-enemy-speed', String(Math.round(data.enemy.speed)));
      set('god-enemy-heading', `${String(Math.round(data.enemy.heading) % 360).padStart(3, '0')}°`);
      set('god-enemy-lock', lockLabels[data.enemy.lock] || '未锁定', data.enemy.lock);
      set('god-enemy-missiles', String(data.enemy.missiles));
    } else {
      set('god-enemy-speed', '--');
      set('god-enemy-heading', '---');
      set('god-enemy-lock', '等待目标', 'none');
      set('god-enemy-missiles', '--');
    }
    const camera = this.game.godFreeLook
      ? '自由视角'
      : this.game.cameras.mode === 'chase' ? '追尾'
        : this.game.cameras.mode === 'cockpit' ? '舱内' : '自动跟随';
    set('god-camera-state', camera);
    set('god-weapon-state', this.game.weapons.godWeapon === 'rocket' ? '火箭弹' : '30mm 机炮');
    const assistant = this.game.dogfight;
    set('god-ai-state', assistant?.enabled ? '自动狗斗' : '手动');
    const maneuver = this.game.player.maneuver;
    const suggestion = maneuver
      ? `执行中 · ${maneuver.label}`
      : assistant?.enabled ? `AI · ${assistant.suggestionLabel}` : assistant?.suggestionLabel || '水平追击';
    set('god-suggestion', suggestion);
  }
}
