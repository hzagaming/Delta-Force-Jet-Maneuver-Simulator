import { formatTime } from './format.js';
import { MANEUVERS } from '../game/constants.js';
import { PLAYER_LOADOUTS } from '../game/fleet.js';
import { SETTINGS_TABS, SETTING_DEFS } from '../game/settings.js';
import { clamp } from '../game/math.js';
import { HUD_LAYOUT_COMPONENTS } from '../game/layout.js';
import { KEY_GUIDE } from '../game/keyguide.js';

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
    this.settingsOpen = false;
    this.settingsTab = 'controls';
    this.settingsQuery = '';
    this.layoutEditing = false;
    this.layoutWorking = null;
    this._layoutDrag = null;
    this.settingSearchIndex = new Map();
    this.settingsControls = new Map();
    this.keyGuideRows = [];
    this.settingsTabButtons = new Map();
    this.settingsPanels = new Map();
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
      'btn-combat', 'btn-free', 'btn-aim', 'btn-god', 'btn-resume', 'btn-restart',
      'btn-quit', 'btn-again', 'btn-result-menu', 'cockpit-layer',
      'btn-settings', 'btn-settings-close', 'btn-settings-done', 'btn-settings-reset',
      'btn-pause-settings', 'btn-pause-layout', 'screen-settings', 'settings-tabs', 'settings-content', 'settings-summary', 'settings-sub', 'settings-search', 'settings-empty',
      'layout-toolbar', 'btn-layout-reset', 'btn-layout-cancel', 'btn-layout-done',
      'special-status', 'special-title', 'special-sub',
      'spec-aircraft', 'spec-weapon', 'spec-enemy',
      'god-panel', 'god-friend-speed', 'god-friend-heading', 'god-friend-lock', 'god-friend-missiles',
      'god-enemy-speed', 'god-enemy-heading', 'god-enemy-lock', 'god-enemy-missiles',
      'god-camera-state', 'god-weapon-state', 'god-ai-state', 'god-backdrop-state', 'god-suggestion', 'hint-maneuver',
    ];
    for (const id of ids) this.dom[id] = document.getElementById(id);
    this.resultCard = document.querySelector('.result-card');
    this.settingsDialog = document.querySelector('#screen-settings .settings-dialog');

    this._bindButton('btn-combat', () => game.startMission('combat'));
    this._bindButton('btn-free', () => game.startMission('free'));
    this._bindButton('btn-aim', () => game.startMission('aim'));
    this._bindButton('btn-god', () => game.startMission('god'));
    this._bindButton('btn-resume', () => game.resume());
    this._bindButton('btn-restart', () => game.restartMission());
    this._bindButton('btn-quit', () => game.quitToMenu());
    this._bindButton('btn-again', () => game.restartMission());
    this._bindButton('btn-result-menu', () => game.quitToMenu());
    this._bindButton('btn-settings', () => this.openSettings());
    this._bindButton('btn-pause-settings', () => this.openSettings());
    this._bindButton('btn-settings-close', () => this.closeSettings());
    this._bindButton('btn-settings-done', () => this.closeSettings());
    this._bindButton('btn-settings-reset', () => this.game.resetSettings());
    this._bindButton('btn-pause-layout', () => this.openLayoutEditor());
    this._bindButton('btn-layout-reset', () => this._resetLayoutEditor());
    this._bindButton('btn-layout-cancel', () => this._closeLayoutEditor(false));
    this._bindButton('btn-layout-done', () => this._closeLayoutEditor(true));

    this._buildSettings();
    this._buildKeyGuide();
    this._buildTutorial();
    this._initLayoutEditor();
    this._applyUiLayout();
    this._updateSettingsUI();
    const search = this.dom['settings-search'];
    if (search) {
      search.placeholder = `搜索 ${SETTING_DEFS.length} 项参数…`;
      search.addEventListener('input', (event) => this._filterSettings(event.target.value));
    }

    const settingsScreen = this.dom['screen-settings'];
    settingsScreen?.addEventListener('click', (event) => {
      if (event.target === settingsScreen) this.closeSettings();
    });
    window.addEventListener('keydown', (event) => {
      if (event.code !== 'Escape') return;
      if (this.layoutEditing) {
        event.preventDefault();
        event.stopPropagation();
        this._closeLayoutEditor(false);
        return;
      }
      if (!this.settingsOpen) return;
      event.preventDefault();
      event.stopPropagation();
      this.closeSettings();
    }, true);
  }

  _buildSettings() {
    const tabs = this.dom['settings-tabs'];
    const content = this.dom['settings-content'];
    if (!tabs || !content) return;
    tabs.innerHTML = '';
    content.innerHTML = '';
    this.settingSearchIndex = new Map(SETTING_DEFS.map((def) => {
      const tab = SETTINGS_TABS.find((item) => item.id === def.tab)?.label || '';
      const options = (def.options || []).map((option) => option.label).join(' ');
      return [def.key, `${def.label} ${def.hint || ''} ${def.group || ''} ${tab} ${def.key} ${options}`.toLowerCase()];
    }));
    const empty = document.createElement('div');
    empty.id = 'settings-empty';
    empty.className = 'settings-empty hidden';
    empty.textContent = '没有匹配的参数 · 清空搜索查看全部';
    content.appendChild(empty);
    this.dom['settings-empty'] = empty;
    if (this.dom['settings-sub']) {
      this.dom['settings-sub'].textContent = `${SETTINGS_TABS.length} 类 · ${SETTING_DEFS.length} 项参数 · 即时生效并自动保存`;
    }
    for (const tab of SETTINGS_TABS) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'settings-tab';
      button.dataset.tab = tab.id;
      const kicker = document.createElement('span');
      kicker.className = 'settings-tab-kicker';
      kicker.textContent = tab.kicker;
      const label = document.createElement('span');
      label.className = 'settings-tab-label';
      label.textContent = tab.label;
      button.append(kicker, label);
      button.addEventListener('click', () => {
        button.blur();
        this._showSettingsTab(tab.id);
      });
      tabs.appendChild(button);
      this.settingsTabButtons.set(tab.id, button);
      const panel = document.createElement('section');
      panel.className = 'settings-panel';
      panel.dataset.tab = tab.id;
      content.appendChild(panel);
      this.settingsPanels.set(tab.id, panel);
    }

    const groups = new Map();
    for (const def of SETTING_DEFS) {
      const panel = this.settingsPanels.get(def.tab);
      if (!panel) continue;
      const groupKey = `${def.tab}:${def.group || ''}`;
      let grid = groups.get(groupKey);
      if (!grid) {
        const group = document.createElement('div');
        group.className = 'settings-group';
        const title = document.createElement('h3');
        title.className = 'settings-group-title';
        title.textContent = def.group || '';
        grid = document.createElement('div');
        grid.className = 'settings-grid';
        group.append(title, grid);
        panel.appendChild(group);
        groups.set(groupKey, grid);
      }
      grid.appendChild(this._buildSettingField(def));
    }
    this._showSettingsTab(this.settingsTab);
  }

  _buildSettingField(def) {
    const field = document.createElement('div');
    field.className = `setting-field setting-field-${def.type}`;
    field.dataset.setting = def.key;
    const head = document.createElement('div');
    head.className = 'setting-field-head';
    const name = document.createElement('div');
    name.className = 'setting-field-name';
    const label = document.createElement('span');
    label.className = 'setting-label';
    label.textContent = def.label;
    const hint = document.createElement('span');
    hint.className = 'setting-hint';
    hint.textContent = def.hint || '';
    name.append(label, hint);
    head.appendChild(name);
    const value = document.createElement('span');
    value.className = 'setting-value';
    head.appendChild(value);
    field.appendChild(head);

    if (def.type === 'range') {
      const input = document.createElement('input');
      input.type = 'range';
      input.className = 'settings-range';
      input.min = String(def.min);
      input.max = String(def.max);
      input.step = String(def.step);
      input.value = String(this.game.settings[def.key]);
      input.setAttribute('aria-label', def.label);
      input.addEventListener('input', () => {
        this.game.setSetting(def.key, Number(input.value));
        value.textContent = this._formatSettingValue(def, Number(input.value));
      });
      field.appendChild(input);
      this.settingsControls.set(def.key, { def, input, value });
    } else if (def.type === 'toggle') {
      const input = document.createElement('button');
      input.type = 'button';
      input.className = 'toggle settings-toggle';
      input.setAttribute('aria-label', def.label);
      const knob = document.createElement('span');
      knob.className = 'toggle-knob';
      const hidden = document.createElement('span');
      hidden.className = 'toggle-text';
      input.append(knob, hidden);
      input.addEventListener('click', () => {
        input.blur();
        this.game.setSetting(def.key, !this.game.settings[def.key]);
      });
      field.appendChild(input);
      this.settingsControls.set(def.key, { def, input, value });
    } else if (def.type === 'quality') {
      const input = document.createElement('div');
      input.className = 'segmented';
      for (const option of def.options || []) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.value = option.value;
        button.textContent = option.label;
        button.addEventListener('click', () => {
          button.blur();
          this.game.setSetting(def.key, option.value);
        });
        input.appendChild(button);
      }
      field.appendChild(input);
      this.settingsControls.set(def.key, { def, input, value });
    } else if (def.type === 'select') {
      const input = document.createElement('select');
      input.className = 'settings-select';
      input.setAttribute('aria-label', def.label);
      for (const option of def.options || []) {
        const item = document.createElement('option');
        item.value = option.value;
        item.textContent = option.label;
        input.appendChild(item);
      }
      input.addEventListener('change', () => this.game.setSetting(def.key, input.value));
      field.appendChild(input);
      this.settingsControls.set(def.key, { def, input, value });
    } else if (def.type === 'color') {
      const input = document.createElement('input');
      input.type = 'color';
      input.className = 'settings-color';
      input.value = String(this.game.settings[def.key] || '#ffffff');
      input.setAttribute('aria-label', def.label);
      input.addEventListener('input', () => {
        this.game.setSetting(def.key, input.value);
        value.textContent = this._formatSettingValue(def, input.value);
      });
      field.appendChild(input);
      this.settingsControls.set(def.key, { def, input, value });
    } else if (def.type === 'aircraft') {
      const input = document.createElement('select');
      input.className = 'settings-select';
      input.setAttribute('aria-label', def.label);
      for (const option of Object.values(PLAYER_LOADOUTS)) {
        const item = document.createElement('option');
        item.value = option.id;
        item.textContent = option.label;
        input.appendChild(item);
      }
      input.addEventListener('change', () => this.game.setPlayerLoadout(input.value));
      field.appendChild(input);
      this.settingsControls.set(def.key, { def, input, value });
    }
    const control = this.settingsControls.get(def.key);
    if (control) control.field = field;
    return field;
  }

  _formatSettingValue(def, value) {
    if (def.type === 'toggle') return value ? '开启' : '关闭';
    if (def.type === 'color') return String(value || '').toUpperCase();
    if (def.type === 'range') {
      const step = def.step ?? 1;
      const decimals = step < 0.1 ? 2 : step < 1 ? 1 : 0;
      const fixed = Number(value).toFixed(decimals);
      const trimmed = decimals > 0 ? fixed.replace(/\.?0+$/, '') : fixed;
      return `${trimmed}${def.unit || ''}`;
    }
    return '';
  }

  _showSettingsTab(tabId) {
    if (!this.settingsPanels.has(tabId)) return;
    this.settingsTab = tabId;
    for (const [id, button] of this.settingsTabButtons) {
      button.classList.toggle('active', id === tabId);
      button.setAttribute('aria-selected', String(id === tabId));
    }
    for (const [id, panel] of this.settingsPanels) {
      panel.classList.toggle('active', id === tabId);
    }
    if (this.dom['settings-content']) this.dom['settings-content'].scrollTop = 0;
  }

  _filterSettings(query = '') {
    const q = String(query).trim().toLowerCase();
    this.settingsQuery = q;
    const counts = {};
    for (const [key, control] of this.settingsControls) {
      const match = !q || (this.settingSearchIndex.get(key) || '').includes(q);
      control.field?.classList.toggle('filtered-out', !match);
      if (match) counts[control.def.tab] = (counts[control.def.tab] || 0) + 1;
    }
    for (const row of this.keyGuideRows) {
      const match = !q || row.text.includes(q);
      row.element.classList.toggle('filtered-out', !match);
      if (match) counts.keys = (counts.keys || 0) + 1;
    }
    let total = 0;
    let firstTab = null;
    for (const [tabId, button] of this.settingsTabButtons) {
      const count = counts[tabId] || 0;
      total += count;
      button.classList.toggle('filtered-out', Boolean(q) && count === 0);
      const panel = this.settingsPanels.get(tabId);
      if (!panel) continue;
      for (const group of panel.querySelectorAll('.settings-group')) {
        const has = [...group.querySelectorAll('.setting-field')].some((field) => !field.classList.contains('filtered-out'));
        group.classList.toggle('filtered-out', Boolean(q) && !has);
      }
      if (q && count > 0 && !firstTab) firstTab = tabId;
    }
    this.dom['settings-empty']?.classList.toggle('hidden', !q || total > 0);
    if (q && total > 0 && firstTab && !counts[this.settingsTab]) this._showSettingsTab(firstTab);
  }

  _refreshSettingsUI() {
    const settings = this.game.settings;
    for (const [key, control] of this.settingsControls) {
      const { def, input, value } = control;
      const current = settings[key];
      if (def.type === 'range') {
        input.value = String(current);
        value.textContent = this._formatSettingValue(def, current);
      } else if (def.type === 'toggle') {
        input.setAttribute('aria-pressed', String(Boolean(current)));
        input.setAttribute('aria-label', `${def.label}：${current ? '开启' : '关闭'}`);
        value.textContent = this._formatSettingValue(def, current);
      } else if (def.type === 'quality') {
        input.querySelectorAll('button').forEach((button) => {
          button.classList.toggle('active', button.dataset.value === current);
        });
      } else if (def.type === 'select') {
        input.value = current;
      } else if (def.type === 'color') {
        input.value = String(current).toLowerCase();
        value.textContent = this._formatSettingValue(def, current);
      } else if (def.type === 'aircraft') {
        input.value = current;
        const locked = this.game.state !== 'menu';
        input.disabled = locked;
        input.title = locked ? '机型只能在主菜单更改' : '';
      }
    }
  }

  openSettings() {
    if (this.settingsOpen) return;
    this.settingsOpen = true;
    this._refreshSettingsUI();
    this._showSettingsTab(this.settingsTab);
    this.dom['screen-settings']?.classList.remove('hidden');
  }

  closeSettings() {
    if (!this.settingsOpen) return;
    this.settingsOpen = false;
    const search = this.dom['settings-search'];
    if (search?.value) {
      search.value = '';
      this._filterSettings('');
    }
    this.dom['screen-settings']?.classList.add('hidden');
  }

  _buildKeyGuide() {
    const panel = this.settingsPanels.get('keys');
    if (!panel) return;
    const note = document.createElement('p');
    note.className = 'keyguide-note';
    note.textContent = 'Shift 拉升 / Ctrl 下降 · Space 加力 · Space+Shift 最大加力 · I 俯仰翻转';
    panel.appendChild(note);
    this.keyGuideRows = [];
    for (const group of KEY_GUIDE) {
      const groupEl = document.createElement('div');
      groupEl.className = 'settings-group keyguide-group';
      const title = document.createElement('h3');
      title.className = 'settings-group-title';
      title.textContent = group.label;
      const grid = document.createElement('div');
      grid.className = 'settings-grid';
      for (const item of group.items) {
        const field = document.createElement('div');
        field.className = 'setting-field keybind-field';
        const action = document.createElement('span');
        action.className = 'keybind-action';
        action.textContent = item.action;
        const keys = document.createElement('span');
        keys.className = 'keybind-keys';
        for (const key of item.keys) {
          const kbd = document.createElement('kbd');
          kbd.textContent = key;
          keys.appendChild(kbd);
        }
        field.append(action, keys);
        grid.appendChild(field);
        this.keyGuideRows.push({ element: field, text: `${group.label} ${item.action} ${item.keys.join(' ')}`.toLowerCase() });
      }
      groupEl.append(title, grid);
      panel.appendChild(groupEl);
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

  _applyUiLayout(layout = this.game.uiLayout) {
    for (const def of HUD_LAYOUT_COMPONENTS) {
      const el = document.querySelector(def.selector);
      if (!el) continue;
      const position = layout?.positions?.[def.id];
      if (position) {
        el.style.left = `${position.x * 100}%`;
        el.style.top = `${position.y * 100}%`;
        el.style.right = 'auto';
        el.style.bottom = 'auto';
        el.style.transform = 'none';
      } else {
        el.style.removeProperty('left');
        el.style.removeProperty('top');
        el.style.removeProperty('right');
        el.style.removeProperty('bottom');
        el.style.removeProperty('transform');
      }
    }
  }

  _initLayoutEditor() {
    this.app = document.getElementById('app');
    for (const def of HUD_LAYOUT_COMPONENTS) {
      const el = document.querySelector(def.selector);
      if (!el) continue;
      el.classList.add('layout-draggable');
      el.dataset.layoutLabel = def.label;
      el.addEventListener('pointerdown', (event) => this._layoutPointerDown(event, def, el));
    }
    window.addEventListener('pointermove', (event) => this._layoutPointerMove(event));
    window.addEventListener('pointerup', (event) => this._layoutPointerUp(event));
    window.addEventListener('pointercancel', (event) => this._layoutPointerUp(event));
  }

  _layoutPointerDown(event, def, el) {
    if (!this.layoutEditing || event.button !== 0) return;
    const host = document.querySelector(def.host);
    if (!host) return;
    event.preventDefault();
    event.stopPropagation();
    const hostRect = host.getBoundingClientRect();
    const rect = el.getBoundingClientRect();
    if (!hostRect.width || !hostRect.height || !rect.width || !rect.height) return;
    this.layoutWorking.positions[def.id] = {
      x: clamp((rect.left - hostRect.left) / hostRect.width, 0, 1),
      y: clamp((rect.top - hostRect.top) / hostRect.height, 0, 1),
    };
    this._applyUiLayout(this.layoutWorking);
    this._layoutDrag = {
      def, el, host, pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      width: rect.width,
      height: rect.height,
    };
    el.classList.add('dragging');
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      /* pointer capture can be unavailable in synthetic events */
    }
  }

  _layoutPointerMove(event) {
    const drag = this._layoutDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    event.preventDefault();
    const hostRect = drag.host.getBoundingClientRect();
    if (!hostRect.width || !hostRect.height) return;
    const maxLeft = Math.max(0, hostRect.width - drag.width);
    const maxTop = Math.max(0, hostRect.height - drag.height);
    const left = clamp(event.clientX - drag.offsetX - hostRect.left, 0, maxLeft);
    const top = clamp(event.clientY - drag.offsetY - hostRect.top, 0, maxTop);
    this.layoutWorking.positions[drag.def.id] = {
      x: left / hostRect.width,
      y: top / hostRect.height,
    };
    drag.el.style.left = `${(left / hostRect.width) * 100}%`;
    drag.el.style.top = `${(top / hostRect.height) * 100}%`;
    drag.el.style.right = 'auto';
    drag.el.style.bottom = 'auto';
    drag.el.style.transform = 'none';
  }

  _layoutPointerUp(event) {
    const drag = this._layoutDrag;
    if (!drag || event.pointerId !== drag.pointerId) return;
    drag.el.classList.remove('dragging');
    try {
      drag.el.releasePointerCapture(event.pointerId);
    } catch {
      /* ignore */
    }
    this._layoutDrag = null;
  }

  openLayoutEditor() {
    if (this.layoutEditing || this.game.state !== 'paused') return;
    this.closeSettings();
    this.layoutEditing = true;
    this.layoutWorking = JSON.parse(JSON.stringify(this.game.uiLayout));
    this.hidePause();
    const hud = this.dom['flight-hud'];
    hud?.classList.remove('hide-mission', 'hide-weapons', 'hide-keys', 'hide-stats');
    this._applyUiLayout(this.layoutWorking);
    this.app?.classList.add('layout-editing');
    this.dom['layout-toolbar']?.classList.remove('hidden');
  }

  _resetLayoutEditor() {
    if (!this.layoutEditing) return;
    this.layoutWorking = { positions: {} };
    this._applyUiLayout(this.layoutWorking);
  }

  _closeLayoutEditor(save = true) {
    if (!this.layoutEditing) return;
    if (save) this.game.setUiLayout(this.layoutWorking);
    else this._applyUiLayout(this.game.uiLayout);
    this.layoutEditing = false;
    if (this._layoutDrag) {
      try {
        this._layoutDrag.el.releasePointerCapture(this._layoutDrag.pointerId);
      } catch {
        /* ignore */
      }
    }
    this._layoutDrag = null;
    for (const def of HUD_LAYOUT_COMPONENTS) {
      document.querySelector(def.selector)?.classList.remove('dragging');
    }
    this.layoutWorking = null;
    this.app?.classList.remove('layout-editing');
    this.dom['layout-toolbar']?.classList.add('hidden');
    this._updateSettingsUI();
    this.showPause();
  }

  _updateSettingsUI() {
    const settings = this.game.settings;
    const hud = this.dom['flight-hud'];
    if (hud) {
      hud.classList.toggle('hide-mission', !settings.hudMissionPanel);
      hud.classList.toggle('hide-weapons', !settings.hudWeaponPanel);
      hud.classList.toggle('hide-keys', !settings.hudKeyHints);
      hud.classList.toggle('hide-stats', !settings.hudTopStats);
    }
    const godPanel = this.dom['god-panel'];
    if (godPanel) {
      godPanel.style.setProperty('--ally-color', settings.allyColor);
      godPanel.style.setProperty('--enemy-color', settings.enemyColor);
    }
    const scale = clamp(settings.uiScale ?? 1, 0.7, 1.3);
    this.settingsDialog?.classList.toggle('compact-nav', window.innerHeight / scale < 760);
    const loadout = PLAYER_LOADOUTS[settings.aircraft];
    if (!loadout) return;
    if (this.dom['spec-aircraft']) this.dom['spec-aircraft'].textContent = loadout.name;
    const fullWeapons = [
      '30mm 机炮',
      `${loadout.ammo.rockets} 发火箭弹`,
      ...(loadout.ammo.missiles > 0 ? [`${loadout.ammo.missiles} 枚空空导弹`] : []),
    ].join(' · ');
    if (this.dom['spec-weapon']) this.dom['spec-weapon'].textContent = fullWeapons;
    if (this.dom['settings-summary']) {
      const quality = { high: '高画质', medium: '中画质', low: '低画质' }[this.game.settings.quality] || '高画质';
      this.dom['settings-summary'].textContent =
        `${loadout.label} · ${this.game.settings.mouseFlight ? '鼠标驾驶' : '键盘驾驶'} · ${quality}`;
    }
    this._refreshSettingsUI();
  }

  hideLoading() {
    this.dom.loading?.classList.add('hidden');
  }

  showMenu() {
    if (this.layoutEditing) this._closeLayoutEditor(false);
    this.closeSettings();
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
    this.closeSettings();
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
      this.dom['mission-note'].textContent = '1v1 狗斗：B 切换地形/纯坐标轴背景；右键拖动自由视角，1/2 切换武器，F 切换 AI 自动狗斗，C 循环镜头。';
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
    this.closeSettings();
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
    this.dom['camera-label'].textContent = game.cameras.mode === 'chase'
      ? `视角：${game.settings.thirdPersonFollow ? '跟随' : '追尾'}`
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
        this.dom['special-sub'].textContent = 'Shift 上升 · Ctrl 下降 · W/S 升降 · Q/E 转向 · Z 恢复飞行';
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
    const cockpitVisible = !this.layoutEditing && (game.state === 'playing' || game.state === 'paused') && game.cameras.mode === 'cockpit';
    this.dom['cockpit-layer']?.classList.toggle('hidden', !cockpitVisible);
    const godVisible = game.mode === 'god' && ((game.state === 'playing' && game.player.alive) || this.layoutEditing);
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
    set('god-backdrop-state', this.game.settings.godBackdrop === 'world' ? '地形' : '坐标轴');
    const maneuver = this.game.player.maneuver;
    const suggestion = maneuver
      ? `执行中 · ${maneuver.label}`
      : assistant?.enabled ? `AI · ${assistant.suggestionLabel}` : assistant?.suggestionLabel || '水平追击';
    set('god-suggestion', suggestion);
  }
}
