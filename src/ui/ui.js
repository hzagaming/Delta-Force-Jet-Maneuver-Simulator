import { formatTime } from './format.js';
import { MANEUVERS } from '../game/constants.js';

function formatLives(lives) {
  return Number.isFinite(lives) ? `×${Math.max(0, lives)}` : '×∞';
}

export class UI {
  constructor(game) {
    this.game = game;
    this.dom = {};
    this.objectiveRows = [];
    this.radioTimer = null;
    this.bannerTimer = null;
    const ids = [
      'loading', 'screen-menu', 'screen-pause', 'screen-result', 'flight-hud',
      'mission-title', 'mission-mode-chip', 'objective-list', 'mission-note',
      'stat-score', 'stat-time', 'stat-lives', 'radio', 'radio-text',
      'banner', 'banner-kicker', 'banner-title', 'banner-sub',
      'kill-feed', 'health-value', 'health-fill', 'ammo-gun', 'ammo-missile',
      'ammo-rocket', 'ammo-flare', 'camera-label', 'damage-vignette',
      'respawn-overlay', 'respawn-count', 'respawn-lives',
      'result-kicker', 'result-title', 'result-sub', 'result-score', 'result-time',
      'result-air', 'result-sam', 'result-radar', 'result-accuracy', 'result-note',
      'btn-combat', 'btn-free', 'btn-mouse', 'btn-resume', 'btn-restart',
      'btn-quit', 'btn-again', 'btn-result-menu', 'cockpit-layer', 'btn-axes',
      'special-status', 'special-title', 'special-sub',
    ];
    for (const id of ids) this.dom[id] = document.getElementById(id);
    this.resultCard = document.querySelector('.result-card');

    this._bindButton('btn-combat', () => game.startMission('combat'));
    this._bindButton('btn-free', () => game.startMission('free'));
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

    this._updateSettingsUI();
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
      axesButton.setAttribute('aria-label', this.game.settings.axes ? '隐藏机体坐标轴' : '显示机体坐标轴');
    }
    document.querySelectorAll('#quality-control button').forEach((button) => {
      button.classList.toggle('active', button.dataset.quality === this.game.settings.quality);
    });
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
    this.dom['mission-title'].textContent = mode === 'combat' ? '制空作战' : '自由飞行';
    this.dom['mission-mode-chip'].textContent = mode === 'combat' ? 'COMBAT' : 'FREE';
    this.dom['mission-note'].textContent = mode === 'combat'
      ? '优先击落敌机并压制防空；雷达告警时释放热诱弹。'
      : '无战斗任务。按 F 悬停，按 1–5 执行自动特技机动，按 V 查看机体坐标轴；破S 需至少 1000 米离地高度。';
    this._setObjectives(objectives);
    this._updateHudValues(true);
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

    const score = game.score.toLocaleString('en-US');
    if (this.dom['stat-score'].textContent !== score) this.dom['stat-score'].textContent = score;
    const time = formatTime(game.elapsed);
    if (this.dom['stat-time'].textContent !== time) this.dom['stat-time'].textContent = time;
    const lives = formatLives(game.lives);
    if (this.dom['stat-lives'].textContent !== lives) this.dom['stat-lives'].textContent = lives;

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
    this.dom['camera-label'].textContent = game.cameras.mode === 'chase' ? '视角：追尾' : '视角：座舱';
    this.dom['damage-vignette'].style.opacity = String(Math.min(0.9, player.damageFlash));

    if (game.state === 'dead') {
      this.showRespawn(game.respawnTimer, game.lives);
    } else if (game.state === 'playing') {
      this.hideRespawn();
    }

    const special = this.dom['special-status'];
    if (special) {
      const maneuver = game.state === 'playing' && player.alive ? player.maneuver : null;
      if (maneuver) {
        const hint = MANEUVERS.find((item) => item.id === maneuver.id)?.hint || '';
        this.dom['special-title'].textContent = `自动机动 · ${maneuver.label}`;
        this.dom['special-sub'].textContent = `${hint} · 按 0 取消`;
        special.classList.remove('hidden');
        special.classList.add('is-maneuver');
        special.classList.remove('is-hover');
      } else if (game.state === 'playing' && player.alive && player.hoverMode) {
        this.dom['special-title'].textContent = '悬停模式 · HOVER';
        this.dom['special-sub'].textContent = 'W/S 升降 · Q/E 转向 · F 恢复飞行';
        special.classList.remove('hidden');
        special.classList.add('is-hover');
        special.classList.remove('is-maneuver');
      } else {
        special.classList.add('hidden');
        special.classList.remove('is-hover', 'is-maneuver');
      }
    }
  }

  update() {
    const game = this.game;
    const cockpitVisible = (game.state === 'playing' || game.state === 'paused') && game.cameras.mode === 'cockpit';
    this.dom['cockpit-layer']?.classList.toggle('hidden', !cockpitVisible);
    if (game.state === 'playing' || game.state === 'dead') this._updateHudValues();
  }
}
