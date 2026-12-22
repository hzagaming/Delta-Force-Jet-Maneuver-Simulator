import { AFTERBURNER, CAMERA, ENEMY, FLIGHT } from './constants.js';
import { DEFAULT_PLAYER_LOADOUT, PLAYER_LOADOUTS } from './fleet.js';
import { clamp } from './math.js';

const AIRCRAFT_OPTIONS = Object.values(PLAYER_LOADOUTS).map((loadout) => ({
  value: loadout.id, label: loadout.label,
}));

export const SETTINGS_TABS = [
  { id: 'controls', label: '操控', kicker: 'CONTROLS' },
  { id: 'flight', label: '飞行物理', kicker: 'FLIGHT MODEL' },
  { id: 'camera', label: '镜头', kicker: 'CAMERA' },
  { id: 'visual', label: '画面', kicker: 'DISPLAY' },
  { id: 'audio', label: '音效', kicker: 'AUDIO' },
  { id: 'mode', label: '机型与模式', kicker: 'AIRCRAFT / MODE' },
];

export const SETTING_DEFS = [
  { key: 'mouseFlight', tab: 'controls', group: '鼠标与输入', type: 'toggle', label: '鼠标驾驶', hint: '指针锁定后移动鼠标控制俯仰与滚转', default: true },
  { key: 'mouseSensitivity', tab: 'controls', group: '鼠标与输入', type: 'range', label: '鼠标灵敏度', hint: '鼠标俯仰 / 滚转输入倍率', min: 0.4, max: 2.5, step: 0.05, default: 1, unit: '×' },
  { key: 'invertMouseY', tab: 'controls', group: '鼠标与输入', type: 'toggle', label: '反转俯仰', hint: '鼠标上移时压低机头', default: false },
  { key: 'godLookSensitivity', tab: 'controls', group: '鼠标与输入', type: 'range', label: '自由视角灵敏度', hint: '上帝模式右键拖动镜头的旋转倍率', min: 0.4, max: 2.5, step: 0.05, default: 1, unit: '×' },
  { key: 'axes', tab: 'controls', group: '辅助显示', type: 'toggle', label: '世界坐标轴', hint: '显示 X 红 / Y 绿 / Z 蓝世界坐标轴（V）', default: false },

  { key: 'thrustScale', tab: 'flight', group: '动力', type: 'range', label: '干推力倍率', hint: '发动机不加力时的推力', min: 0.7, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'afterburnerScale', tab: 'flight', group: '动力', type: 'range', label: '加力推力倍率', hint: 'Space / Shift 加力的推力', min: 0.7, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'engineSpool', tab: 'flight', group: '动力', type: 'range', label: '发动机响应', hint: '油门与加力响应的快慢，越大越灵敏', min: 0.5, max: 2, step: 0.05, default: 1, unit: '×' },
  { key: 'throttleResponse', tab: 'flight', group: '动力', type: 'range', label: '油门变化率', hint: 'W/S 操作时油门每秒变化速度', min: 0.4, max: 2, step: 0.05, default: 1, unit: '×' },
  { key: 'afterburnerSeconds', tab: 'flight', group: '动力', type: 'range', label: '加力时长', hint: '满燃料时可使用的加力时间', min: 2, max: 10, step: 0.5, default: AFTERBURNER.seconds, unit: 's' },
  { key: 'afterburnerRecharge', tab: 'flight', group: '动力', type: 'range', label: '加力回充', hint: '每秒回充的加力燃料比例', min: 0.1, max: 1, step: 0.02, default: AFTERBURNER.rechargeRate, unit: '/s' },

  { key: 'dragScale', tab: 'flight', group: '气动与能量', type: 'range', label: '气动阻力', hint: '基础阻力与速度平方阻力倍率', min: 0.6, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'energyBleed', tab: 'flight', group: '气动与能量', type: 'range', label: '机动能量损失', hint: '大过载转弯和滚动时的速度损失倍率', min: 0.5, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'gravityScale', tab: 'flight', group: '气动与能量', type: 'range', label: '重力倍率', hint: '爬升减速与俯冲加速的重力分量', min: 0.5, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'stallSpeed', tab: 'flight', group: '气动与能量', type: 'range', label: '失速速度', hint: '低于此速度时操纵面效率下降', min: 50, max: 110, step: 1, default: FLIGHT.stallSpeed, unit: 'm/s' },

  { key: 'pitchScale', tab: 'flight', group: '操纵与过载', type: 'range', label: '俯仰率', hint: '拉起 / 推杆的角速度倍率', min: 0.6, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'rollScale', tab: 'flight', group: '操纵与过载', type: 'range', label: '滚转率', hint: 'A/D 滚转的角速度倍率', min: 0.6, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'yawScale', tab: 'flight', group: '操纵与过载', type: 'range', label: '偏航率', hint: 'Q/E 偏航的角速度倍率', min: 0.6, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'maxG', tab: 'flight', group: '操纵与过载', type: 'range', label: '最大过载', hint: '机体可承受的最大法向过载', min: 6, max: 18, step: 0.5, default: FLIGHT.maxG, unit: 'G' },
  { key: 'controlResponse', tab: 'flight', group: '操纵与过载', type: 'range', label: '操纵响应', hint: '操纵面输入与角速度的响应快慢', min: 0.5, max: 1.6, step: 0.05, default: 1, unit: '×' },

  { key: 'enemySpeedScale', tab: 'flight', group: '敌机', type: 'range', label: '敌机速度', hint: '敌机目标速度倍率', min: 0.8, max: 1.2, step: 0.02, default: 1, unit: '×' },
  { key: 'enemyTurnScale', tab: 'flight', group: '敌机', type: 'range', label: '敌机转弯率', hint: '敌机最大转弯角速度倍率', min: 0.7, max: 1.3, step: 0.05, default: 1, unit: '×' },
  { key: 'enemyMissileInterval', tab: 'flight', group: '敌机', type: 'range', label: '敌机导弹间隔', hint: '敌机发射下一枚导弹的基准间隔', min: 6, max: 24, step: 1, default: ENEMY.missileInterval, unit: 's' },

  { key: 'chaseFov', tab: 'camera', group: '视场', type: 'range', label: '追尾视角 FOV', hint: '追尾镜头的垂直视场角', min: 45, max: 85, step: 1, default: CAMERA.chaseFov, unit: '°' },
  { key: 'cockpitFov', tab: 'camera', group: '视场', type: 'range', label: '舱内视角 FOV', hint: '座舱镜头的垂直视场角', min: 55, max: 95, step: 1, default: CAMERA.cockpitFov, unit: '°' },
  { key: 'godFov', tab: 'camera', group: '视场', type: 'range', label: '上帝镜头 FOV', hint: '上帝模式的垂直视场角', min: 35, max: 75, step: 1, default: CAMERA.godFov, unit: '°' },
  { key: 'chaseDistance', tab: 'camera', group: '跟随与自由视角', type: 'range', label: '追尾距离', hint: '追尾镜头与飞机的距离倍率', min: 0.7, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'cameraShake', tab: 'camera', group: '跟随与自由视角', type: 'range', label: '镜头震动', hint: '发动机、加力与开火震动的倍率', min: 0, max: 2, step: 0.1, default: 1, unit: '×' },
  { key: 'godSway', tab: 'camera', group: '跟随与自由视角', type: 'range', label: '自动镜头摆动', hint: '上帝模式自动环绕时的左右摆幅', min: 0, max: 1.5, step: 0.05, default: 1, unit: '×' },

  { key: 'quality', tab: 'visual', group: '画质', type: 'quality', label: '渲染画质', hint: '帧率不足时降低画质', default: 'high', options: [{ value: 'high', label: '高' }, { value: 'medium', label: '中' }, { value: 'low', label: '低' }] },
  { key: 'resolutionScale', tab: 'visual', group: '画质', type: 'range', label: '渲染分辨率', hint: '在画质基础上继续缩放渲染分辨率', min: 0.6, max: 1.3, step: 0.05, default: 1, unit: '×' },
  { key: 'shadows', tab: 'visual', group: '画质', type: 'toggle', label: '动态阴影', hint: '关闭可提升帧率', default: true },
  { key: 'gridOpacity', tab: 'visual', group: '上帝模式与 HUD', type: 'range', label: '坐标网格透明度', hint: '上帝模式背景网格的不透明度', min: 0.2, max: 1, step: 0.02, default: 0.78, unit: '' },
  { key: 'trailWidth', tab: 'visual', group: '上帝模式与 HUD', type: 'range', label: '轨迹线宽', hint: '上帝模式蓝 / 红轨迹的线宽', min: 1.5, max: 5, step: 0.1, default: 3, unit: 'px' },
  { key: 'trailLength', tab: 'visual', group: '上帝模式与 HUD', type: 'range', label: '轨迹长度', hint: '上帝模式轨迹保留的最大采样点', min: 80, max: 320, step: 10, default: 220, unit: '点' },
  { key: 'hudOpacity', tab: 'visual', group: '上帝模式与 HUD', type: 'range', label: 'HUD 透明度', hint: '飞行 HUD 画布整体不透明度', min: 0.4, max: 1, step: 0.05, default: 1, unit: '×' },

  { key: 'muted', tab: 'audio', group: '音量', type: 'toggle', label: '静音', hint: '关闭全部音效（M）', default: false },
  { key: 'masterVolume', tab: 'audio', group: '音量', type: 'range', label: '主音量', hint: '发动机、加力、武器与环境音总量', min: 0, max: 100, step: 1, default: 62, unit: '%' },

  { key: 'aircraft', tab: 'mode', group: '机型', type: 'aircraft', label: '机型·武器', hint: '主菜单展示翼与出击时使用的玩家配置', default: DEFAULT_PLAYER_LOADOUT, options: AIRCRAFT_OPTIONS },
  { key: 'godAutoDogfight', tab: 'mode', group: '上帝模式', type: 'toggle', label: '进入时 AI 自动狗斗', hint: '进入上帝模式时自动开启 AI；仍可按 F 切换', default: false },
  { key: 'godInvincible', tab: 'mode', group: '上帝模式', type: 'toggle', label: '上帝模式无敌', hint: '关闭后敌机与碰撞可以伤害玩家', default: true },
  { key: 'playerDamageScale', tab: 'mode', group: '上帝模式', type: 'range', label: '玩家受伤倍率', hint: '玩家受到伤害的倍率', min: 0.1, max: 2, step: 0.05, default: 1, unit: '×' },
];

export const SETTINGS_BY_KEY = Object.fromEntries(SETTING_DEFS.map((def) => [def.key, def]));

export const DEFAULT_SETTINGS = Object.freeze(Object.fromEntries(
  SETTING_DEFS.map((def) => [def.key, def.default]),
));

export function normalizeSettingValue(def, value) {
  if (!def) return undefined;
  if (def.type === 'toggle') return typeof value === 'boolean' ? value : undefined;
  if (def.type === 'range') {
    const number = Number(value);
    if (!Number.isFinite(number)) return undefined;
    return clamp(number, def.min, def.max);
  }
  if (def.type === 'quality' || def.type === 'aircraft') {
    return def.options?.some((option) => option.value === value) ? value : undefined;
  }
  return undefined;
}

export function sanitizeSettings(raw) {
  const settings = { ...DEFAULT_SETTINGS };
  if (!raw || typeof raw !== 'object') return settings;
  for (const def of SETTING_DEFS) {
    const value = normalizeSettingValue(def, raw[def.key]);
    if (value !== undefined) settings[def.key] = value;
  }
  return settings;
}
