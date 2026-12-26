import { AFTERBURNER, CAMERA, ENEMY, FLIGHT } from './constants.js';
import { DEFAULT_PLAYER_LOADOUT, PLAYER_LOADOUTS } from './fleet.js';
import { clamp } from './math.js';

const AIRCRAFT_OPTIONS = Object.values(PLAYER_LOADOUTS).map((loadout) => ({
  value: loadout.id, label: loadout.label,
}));

export const WORLD_THEMES = {
  valley: {
    label: '沙洲山谷',
    background: '#a7bfce', fog: '#a7bfce', fogDensity: 0.000074,
    sun: '#ffebc8', sunIntensity: 2.35,
    hemiSky: '#b9d5ff', hemiGround: '#4d4431', hemiIntensity: 0.65,
    environmentIntensity: 0.55,
    sky: { turbidity: 4.2, rayleigh: 1.6, mieCoefficient: 0.0035, mieDirectionalG: 0.8, elevation: 33, azimuth: 138 },
    showSky: true, showStars: false,
    colors: { terrainTint: '#ffffff', waterColor: '#0e374c', cloudTint: '#ffffff' },
  },
  dusk: {
    label: '黄昏赤霞',
    background: '#c78a78', fog: '#c78a78', fogDensity: 0.000085,
    sun: '#ffb57a', sunIntensity: 2.2,
    hemiSky: '#ffd0b3', hemiGround: '#46352c', hemiIntensity: 0.58,
    environmentIntensity: 0.5,
    sky: { turbidity: 7.5, rayleigh: 2.6, mieCoefficient: 0.0045, mieDirectionalG: 0.78, elevation: 11, azimuth: 113 },
    showSky: true, showStars: false,
    colors: { terrainTint: '#ffd4b4', waterColor: '#3c3147', cloudTint: '#ffd6c1' },
  },
  night: {
    label: '夜战深蓝',
    background: '#03070e', fog: '#050b14', fogDensity: 0.000055,
    sun: '#a9bfff', sunIntensity: 0.58,
    hemiSky: '#19304c', hemiGround: '#07090c', hemiIntensity: 0.35,
    environmentIntensity: 0.28,
    sky: { turbidity: 1.2, rayleigh: 0.5, mieCoefficient: 0.001, mieDirectionalG: 0.9, elevation: 38, azimuth: 130 },
    showSky: false, showStars: true,
    colors: { terrainTint: '#68758a', waterColor: '#071722', cloudTint: '#2a384b' },
  },
  desert: {
    label: '荒漠烈日',
    background: '#d7c49f', fog: '#d7c49f', fogDensity: 0.00007,
    sun: '#fff0c4', sunIntensity: 2.6,
    hemiSky: '#ffe6b9', hemiGround: '#6b4a2d', hemiIntensity: 0.72,
    environmentIntensity: 0.6,
    sky: { turbidity: 6.5, rayleigh: 1.2, mieCoefficient: 0.0055, mieDirectionalG: 0.8, elevation: 47, azimuth: 145 },
    showSky: true, showStars: false,
    colors: { terrainTint: '#e7c58e', waterColor: '#17445b', cloudTint: '#fff3dc' },
  },
  ice: {
    label: '极地寒光',
    background: '#dceaf3', fog: '#dceaf3', fogDensity: 0.00006,
    sun: '#f2f8ff', sunIntensity: 2.15,
    hemiSky: '#e6f4ff', hemiGround: '#5a6b73', hemiIntensity: 0.78,
    environmentIntensity: 0.68,
    sky: { turbidity: 2.2, rayleigh: 1.9, mieCoefficient: 0.0018, mieDirectionalG: 0.82, elevation: 27, azimuth: 155 },
    showSky: true, showStars: false,
    colors: { terrainTint: '#d1e7f3', waterColor: '#0b3d50', cloudTint: '#ffffff' },
  },
  storm: {
    label: '风暴灰云',
    background: '#7e8b91', fog: '#7e8b91', fogDensity: 0.00012,
    sun: '#cbd2d4', sunIntensity: 1.15,
    hemiSky: '#a7b3b8', hemiGround: '#343739', hemiIntensity: 0.5,
    environmentIntensity: 0.4,
    sky: { turbidity: 12, rayleigh: 0.7, mieCoefficient: 0.009, mieDirectionalG: 0.75, elevation: 25, azimuth: 130 },
    showSky: true, showStars: false,
    colors: { terrainTint: '#8a9695', waterColor: '#2b3e45', cloudTint: '#aab4b8' },
  },
};

const WORLD_THEME_OPTIONS = Object.entries(WORLD_THEMES).map(([value, theme]) => ({
  value, label: theme.label,
}));

export const SETTINGS_TABS = [
  { id: 'controls', label: '操控', kicker: 'CONTROLS' },
  { id: 'keys', label: '快捷键', kicker: 'KEY GUIDE' },
  { id: 'flight', label: '飞行物理', kicker: 'FLIGHT MODEL' },
  { id: 'camera', label: '镜头', kicker: 'CAMERA' },
  { id: 'world', label: '场景配色', kicker: 'SCENE / COLOR' },
  { id: 'visual', label: '画面与 HUD', kicker: 'DISPLAY / HUD' },
  { id: 'audio', label: '音效', kicker: 'AUDIO' },
  { id: 'mode', label: '机型与模式', kicker: 'AIRCRAFT / MODE' },
];

export const SETTING_DEFS = [
  { key: 'mouseFlight', tab: 'controls', group: '鼠标与输入', type: 'toggle', label: '鼠标驾驶', hint: '默认开启；指针锁定后移动鼠标控制俯仰与滚转', default: true },
  { key: 'mouseSensitivity', tab: 'controls', group: '鼠标与输入', type: 'range', label: '鼠标灵敏度', hint: '鼠标俯仰 / 滚转输入倍率', min: 0.4, max: 2.5, step: 0.05, default: 1, unit: '×' },
  { key: 'invertMouseY', tab: 'controls', group: '鼠标与输入', type: 'toggle', label: '鼠标反转俯仰', hint: '鼠标上移时压低机头', default: false },
  { key: 'invertPitchKeys', tab: 'controls', group: '鼠标与输入', type: 'toggle', label: '俯仰按键翻转', hint: '默认开启：↑ 低头 / ↓ 抬头；Shift 拉升、Ctrl 下降与鼠标反转保持独立', default: true },
  { key: 'godLookSensitivity', tab: 'controls', group: '鼠标与输入', type: 'range', label: '自由视角灵敏度', hint: '上帝模式右键拖动镜头的旋转倍率', min: 0.4, max: 2.5, step: 0.05, default: 1, unit: '×' },
  { key: 'aimZoom', tab: 'controls', group: '瞄准', type: 'range', label: '精瞄缩放', hint: '按住 Alt 精瞄时的视野缩放倍率', min: 0.4, max: 0.9, step: 0.05, default: 0.65, unit: '×' },
  { key: 'aimSensitivity', tab: 'controls', group: '瞄准', type: 'range', label: '精瞄灵敏度', hint: '按住 Alt 精瞄时的鼠标灵敏度倍率', min: 0.2, max: 1, step: 0.05, default: 0.45, unit: '×' },
  { key: 'aimAssist', tab: 'controls', group: '瞄准', type: 'range', label: '机炮瞄准辅助', hint: '目标靠近准星时修正机炮方向，0 关闭', min: 0, max: 100, step: 5, default: 35, unit: '%' },
  { key: 'axes', tab: 'controls', group: '辅助显示', type: 'toggle', label: '世界坐标轴', hint: '显示 X 红 / Y 绿 / Z 蓝世界坐标轴（V）', default: false },

  { key: 'thrustScale', tab: 'flight', group: '动力', type: 'range', label: '干推力倍率', hint: '发动机不加力时的推力', min: 0.7, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'afterburnerScale', tab: 'flight', group: '动力', type: 'range', label: '加力推力倍率', hint: 'Space / Space+Shift 加力的推力', min: 0.7, max: 1.5, step: 0.05, default: 1, unit: '×' },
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
  { key: 'maxG', tab: 'flight', group: '操纵与过载', type: 'range', label: '最大过载', hint: '基准法向过载；实际转弯过载受转弯半径倍率影响', min: 6, max: 18, step: 0.5, default: FLIGHT.maxG, unit: 'G' },
  { key: 'turnRadiusScale', tab: 'flight', group: '操纵与过载', type: 'range', label: '转弯半径倍率', hint: '越小转弯越紧；1.0 为基准半径，0.85 约为基准的 85%', min: 0.75, max: 1.2, step: 0.05, default: 0.85, unit: '×' },
  { key: 'controlResponse', tab: 'flight', group: '操纵与过载', type: 'range', label: '操纵响应', hint: '操纵面输入与角速度的响应快慢', min: 0.5, max: 1.6, step: 0.05, default: 1, unit: '×' },
  { key: 'pitchResponse', tab: 'flight', group: '操纵与过载', type: 'range', label: '俯仰响应', hint: '俯仰输入的单独响应倍率', min: 0.5, max: 1.6, step: 0.05, default: 1, unit: '×' },
  { key: 'rollResponse', tab: 'flight', group: '操纵与过载', type: 'range', label: '滚转响应', hint: '滚转输入的单独响应倍率', min: 0.5, max: 1.6, step: 0.05, default: 1, unit: '×' },
  { key: 'yawResponse', tab: 'flight', group: '操纵与过载', type: 'range', label: '偏航响应', hint: '偏航输入的单独响应倍率', min: 0.5, max: 1.6, step: 0.05, default: 1, unit: '×' },
  { key: 'transonicDrag', tab: 'flight', group: '气动与能量', type: 'range', label: '跨音速阻力', hint: '接近音速时的额外波阻倍率', min: 0, max: 2, step: 0.05, default: 1, unit: '×' },
  { key: 'stallSeverity', tab: 'flight', group: '气动与能量', type: 'range', label: '失速下坠', hint: '失速时自动掉高与操纵衰减的强度', min: 0.5, max: 1.5, step: 0.05, default: 1, unit: '×' },

  { key: 'enemySpeedScale', tab: 'flight', group: '敌机', type: 'range', label: '敌机速度', hint: '敌机目标速度倍率', min: 0.8, max: 1.2, step: 0.02, default: 1, unit: '×' },
  { key: 'enemyTurnScale', tab: 'flight', group: '敌机', type: 'range', label: '敌机转弯率', hint: '敌机最大转弯角速度倍率', min: 0.7, max: 1.3, step: 0.05, default: 1, unit: '×' },
  { key: 'enemyMissileInterval', tab: 'flight', group: '敌机', type: 'range', label: '敌机导弹间隔', hint: '敌机发射下一枚导弹的基准间隔', min: 6, max: 24, step: 1, default: ENEMY.missileInterval, unit: 's' },

  { key: 'chaseFov', tab: 'camera', group: '视场', type: 'range', label: '追尾视角 FOV', hint: '追尾镜头的垂直视场角', min: 45, max: 85, step: 1, default: CAMERA.chaseFov, unit: '°' },
  { key: 'cockpitFov', tab: 'camera', group: '视场', type: 'range', label: '舱内视角 FOV', hint: '座舱镜头的垂直视场角', min: 55, max: 95, step: 1, default: CAMERA.cockpitFov, unit: '°' },
  { key: 'godFov', tab: 'camera', group: '视场', type: 'range', label: '上帝镜头 FOV', hint: '上帝模式的垂直视场角', min: 35, max: 75, step: 1, default: CAMERA.godFov, unit: '°' },
  { key: 'chaseDistance', tab: 'camera', group: '跟随与自由视角', type: 'range', label: '追尾距离', hint: '追尾镜头与飞机的距离倍率', min: 0.7, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'cameraShake', tab: 'camera', group: '跟随与自由视角', type: 'range', label: '镜头震动', hint: '发动机、加力与开火震动的倍率', min: 0, max: 2, step: 0.1, default: 1, unit: '×' },
  { key: 'godSway', tab: 'camera', group: '跟随与自由视角', type: 'range', label: '自动镜头摆动', hint: '上帝模式自动环绕时的左右摆幅', min: 0, max: 1.5, step: 0.05, default: 1, unit: '×' },
  { key: 'thirdPersonFollow', tab: 'camera', group: '跟随与自由视角', type: 'toggle', label: '第三人称跟随视角', hint: '开启后第三人称镜头完全跟随飞机朝向与滚转，默认关闭', default: false },

  { key: 'worldTheme', tab: 'world', group: '场景主题', type: 'select', label: '场景主题', hint: '切换天空、雾效、光照，并重置地表 / 水体 / 云层颜色', default: 'valley', options: WORLD_THEME_OPTIONS },
  { key: 'terrainTint', tab: 'world', group: '场景配色', type: 'color', label: '地表染色', hint: '地形顶点色的整体染色，可自定义', default: '#ffffff' },
  { key: 'waterColor', tab: 'world', group: '场景配色', type: 'color', label: '水体颜色', hint: '海面与湖泊的颜色', default: '#0e374c' },
  { key: 'cloudTint', tab: 'world', group: '场景配色', type: 'color', label: '云层颜色', hint: '云层贴图的整体染色', default: '#ffffff' },
  { key: 'allyColor', tab: 'world', group: '队伍颜色', type: 'color', label: '我方颜色', hint: '玩家/僚机尾焰、轨迹与上帝模式标识', default: '#58c8ff' },
  { key: 'enemyColor', tab: 'world', group: '队伍颜色', type: 'color', label: '敌方颜色', hint: '敌机尾焰、轨迹与上帝模式标识', default: '#ff5d48' },
  { key: 'godBackdrop', tab: 'world', group: '上帝模式外观', type: 'select', label: '上帝背景', hint: '纯坐标轴网格或真实地形世界（B 切换）', default: 'grid', options: [{ value: 'grid', label: '纯坐标轴' }, { value: 'world', label: '地形世界' }] },
  { key: 'gridColor', tab: 'world', group: '上帝模式外观', type: 'color', label: '坐标网格颜色', hint: '纯坐标轴网格的主色', default: '#607983' },
  { key: 'gridBackground', tab: 'world', group: '上帝模式外观', type: 'color', label: '坐标背景色', hint: '纯坐标轴模式的背景底色', default: '#080c0f' },
  { key: 'gridOpacity', tab: 'world', group: '上帝模式外观', type: 'range', label: '坐标网格透明度', hint: '上帝模式背景网格的不透明度', min: 0.2, max: 1, step: 0.02, default: 0.78, unit: '' },
  { key: 'trailWidth', tab: 'world', group: '上帝模式外观', type: 'range', label: '轨迹线宽', hint: '上帝模式蓝 / 红轨迹的线宽', min: 1.5, max: 5, step: 0.1, default: 3, unit: 'px' },
  { key: 'trailLength', tab: 'world', group: '上帝模式外观', type: 'range', label: '轨迹长度', hint: '上帝模式轨迹保留的最大采样点', min: 80, max: 320, step: 10, default: 220, unit: '点' },

  { key: 'uiScale', tab: 'visual', group: '界面', type: 'range', label: '界面缩放', hint: '菜单、HUD、弹窗与准星整体缩放，不影响 3D 场景', min: 0.7, max: 1.3, step: 0.05, default: 1, unit: '×' },
  { key: 'quality', tab: 'visual', group: '画质', type: 'quality', label: '渲染画质', hint: '帧率不足时降低画质', default: 'high', options: [{ value: 'high', label: '高' }, { value: 'medium', label: '中' }, { value: 'low', label: '低' }] },
  { key: 'resolutionScale', tab: 'visual', group: '画质', type: 'range', label: '渲染分辨率', hint: '在画质基础上继续缩放渲染分辨率', min: 0.6, max: 1.3, step: 0.05, default: 1, unit: '×' },
  { key: 'shadows', tab: 'visual', group: '画质', type: 'toggle', label: '动态阴影', hint: '关闭可提升帧率', default: true },
  { key: 'hudOpacity', tab: 'visual', group: 'HUD 元素', type: 'range', label: 'HUD 透明度', hint: '飞行 HUD 画布整体不透明度', min: 0.4, max: 1, step: 0.05, default: 1, unit: '×' },
  { key: 'hudLadder', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '姿态梯', hint: '中央俯仰梯与坡度指示', default: true },
  { key: 'hudTapes', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '速度高度带', hint: '左右速度/高度刻度与航向', default: true },
  { key: 'hudRadar', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '雷达', hint: '右上角雷达与目标方位', default: true },
  { key: 'hudTargets', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '目标标记', hint: '目标框、距离与指示线', default: true },
  { key: 'hudReticle', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '准星与落点', hint: '中央准星、机炮落点与锁定状态', default: true },
  { key: 'hudWarnings', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '警告提示', hint: '失速、导弹接近与低空警告', default: true },
  { key: 'hudMissionPanel', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '任务面板', hint: '左上任务目标与教学面板', default: true },
  { key: 'hudWeaponPanel', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '武器面板', hint: '右下完整度、弹药与武器状态', default: true },
  { key: 'hudKeyHints', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '键位提示', hint: '底部快捷操作提示条', default: true },
  { key: 'hudTopStats', tab: 'visual', group: 'HUD 元素', type: 'toggle', label: '顶部统计', hint: '右上得分、用时与机体数', default: true },

  { key: 'muted', tab: 'audio', group: '音量', type: 'toggle', label: '静音', hint: '关闭全部音效与配乐（M）', default: false },
  { key: 'masterVolume', tab: 'audio', group: '音量', type: 'range', label: '主音量', hint: '发动机、加力、武器、环境音与配乐总量', min: 0, max: 100, step: 1, default: 62, unit: '%' },
  { key: 'sfxVolume', tab: 'audio', group: '音量', type: 'range', label: '音效音量', hint: '发动机、加力、武器、环境音与警告音，不包含配乐', min: 0, max: 100, step: 1, default: 100, unit: '%' },
  { key: 'bgmEnabled', tab: 'audio', group: '配乐', type: 'toggle', label: '背景配乐', hint: '菜单、飞行与结算中的原创环境配乐；首次点击页面后开始', default: true },
  { key: 'bgmVolume', tab: 'audio', group: '配乐', type: 'range', label: '配乐音量', hint: '背景配乐相对主音量的比例', min: 0, max: 100, step: 1, default: 32, unit: '%' },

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
  if (def.type === 'quality' || def.type === 'aircraft' || def.type === 'select') {
    return def.options?.some((option) => option.value === value) ? value : undefined;
  }
  if (def.type === 'color') {
    return typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value) ? value.toLowerCase() : undefined;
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
