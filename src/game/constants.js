export const SITES = [
  { key: 'base', x: 0, z: 5400, radius: 1250, feather: 650, height: 32 },
  { key: 'city', x: 2500, z: 1800, radius: 860, feather: 520, height: 55 },
  { key: 'range', x: 0, z: 2400, radius: 600, feather: 380, height: 90 },
  { key: 'samA', x: -1750, z: -2100, radius: 260, feather: 240, height: 120 },
  { key: 'samB', x: 1720, z: -2580, radius: 260, feather: 240, height: 146 },
  { key: 'radar', x: -120, z: -3520, radius: 440, feather: 360, height: 164 },
];

export const COLORS = {
  player: 0x7ef9ff,
  enemy: 0xff5a48,
  warning: 0xffc857,
  good: 0x8dffb0,
};

export const PLAYER_SPAWN = {
  x: 0,
  y: 920,
  z: 4200,
  speed: 232,
  throttle: 0.76,
};

export const PLAYER = {
  maxHealth: 100,
  lives: 3,
  respawnDelay: 3.4,
  hitRadius: 5.5,
  ammo: { gun: 600, missiles: 4, rockets: 12, flares: 8 },
};

export const FLIGHT = {
  maxSpeed: 430,
  stallSpeed: 72,
  throttleRate: 0.55,
  dryThrust: 55,
  abThrust: 34,
  maxAbMult: 1.25,
  abMinThrottle: 0.45,
  dragBase: 2.0,
  dragK: 0.00075,
  pitchRate: 1.08,
  rollRate: 2.7,
  yawRate: 0.42,
  maxG: 14,
  ceiling: 7600,
};

export const AFTERBURNER = {
  seconds: 5,
  rechargeDelay: 1.0,
  rechargeRate: 0.34,
};

export const HOVER = {
  brakeRate: 1.7,
  levelRate: 2.8,
  yawRate: 1.15,
  climbRate: 27,
  climbAccel: 4.2,
  exitMinSpeed: 128,
};

export const MANEUVERS = [
  {
    key: 'Digit1', id: 'loop', label: '筋斗', hint: '拉起完成 360° 内筋斗', minClearance: 450,
    steps: ['按住拉杆，让机头连续上仰', '越过顶点后继续拉杆', '机头回到地平线、机翼水平后改平'], phaseStep: { 0: 0, 99: 2 },
  },
  {
    key: 'Digit2', id: 'immelmann', label: '因麦曼', hint: '半筋斗 + 半滚转改出', minClearance: 450,
    steps: ['拉起完成半个筋斗，直到机头向后、倒飞', '保持高度，滚转 180° 改平', '检查机翼水平与反向航向'], phaseStep: { 0: 0, 1: 1, 99: 2 },
  },
  {
    key: 'Digit3', id: 'splits', label: '破S', hint: '半滚倒转 + 半筋斗改出', minClearance: 1000,
    steps: ['滚转 180° 进入倒飞', '拉杆完成向下的半个筋斗', '机翼水平改出，注意剩余高度'], phaseStep: { 0: 0, 1: 1, 99: 2 },
  },
  {
    key: 'Digit4', id: 'roll', label: '横滚', hint: '绕纵轴完成 360° 滚转', minClearance: 250,
    steps: ['保持接近水平飞行', '持续滚转至 360°', '滚转结束后回正机翼'], phaseStep: { 0: 1, 99: 2 },
  },
  {
    key: 'Digit5', id: 'break', label: '急转规避', hint: '压坡度完成 90° 大过载转向', minClearance: 400,
    steps: ['压坡度约 70°，保持速度', '持续拉杆完成约 90° 转向', '反向滚转，改平机翼'], phaseStep: { 0: 0, 1: 1, 99: 2 },
  },
  {
    key: 'Digit6', id: 'highyoyo', label: '高悠悠', hint: '压坡度拉起，用高度换取转弯角度', minClearance: 500,
    steps: ['压坡度进入转弯', '拉杆爬升，用高度换取角度并减小逼近率', '滚转改平，推杆回到目标后方'], phaseStep: { 0: 0, 1: 1, 2: 2, 99: 2 },
  },
  {
    key: 'Digit7', id: 'lowyoyo', label: '低悠悠', hint: '压坡度推杆，下降换取速度与角度', minClearance: 650,
    steps: ['压坡度进入转弯', '推杆下降，用高度换取速度和内侧切入', '拉起改平，重新接近目标'], phaseStep: { 0: 0, 1: 1, 2: 2, 99: 2 },
  },
];

export const GUN = {
  rate: 12,
  damageAir: 7,
  damageGround: 13,
  range: 2400,
  spread: 0.0016,
  tracerSpeed: 950,
  tracerLife: 0.38,
  aimAssistCone: 0.045,
  enemyRate: 10,
  enemyDamage: 2.4,
  enemySpread: 0.012,
};

export const MISSILE = {
  lockRange: 4600,
  lockCone: 0.34,
  lockTime: 1.35,
  speed: 360,
  accel: 260,
  maxSpeed: 520,
  turnRate: 1.05,
  life: 13,
  damage: 140,
  radius: 3,
  arming: 0.25,
};

export const ROCKET = {
  count: 12,
  speedBonus: 150,
  life: 7,
  damage: 190,
  blastRadius: 42,
  gunEffect: true,
  fireRate: 4.5,
};

export const FLARE = {
  count: 8,
  burst: 3,
  cooldown: 0.9,
  life: 3.4,
  decoyRadius: 420,
  decoyChance: 0.72,
};

export const PRACTICE = {
  site: 'range',
  ammo: { gun: 600, missiles: 0, rockets: 16, flares: 0 },
  waveDelay: 2.6,
  drones: [
    { x: -300, z: 3000, y: 1180, orbitRadius: 160, orbitSpeed: 0.34, phase: 0.2 },
    { x: 380, z: 2500, y: 1320, orbitRadius: 180, orbitSpeed: -0.27, phase: 2.1 },
    { x: -220, z: 2150, y: 1080, orbitRadius: 150, orbitSpeed: 0.3, phase: 4.0 },
    { x: 320, z: 1820, y: 1220, orbitRadius: 170, orbitSpeed: -0.23, phase: 5.2 },
  ],
  grounds: [
    { x: -280, z: 2880 },
    { x: 280, z: 2740 },
    { x: -150, z: 2370 },
    { x: 160, z: 2210 },
  ],
  droneHealth: 70,
  groundHealth: 110,
  droneRadius: 16,
  groundRadius: 22,
  groundHeight: 16,
};

export const DUEL = {
  respawnDelay: 2.8,
  missiles: 4,
  spawnDistance: -360,
  spawnSpread: 180,
  missileStart: 4.5,
  missileInterval: 9,
};

export const ENEMY = {
  total: 8,
  maxActive: 2,
  respawnDelay: 8.5,
  health: 140,
  radius: 8,
  speed: 220,
  minSpeed: 175,
  maxSpeed: 255,
  gunRange: 1500,
  gunDamage: GUN.enemyDamage,
  gunCone: 0.11,
  missileRange: 3800,
  missileInterval: 17,
  missileDamage: 42,
  missileTurnRate: 0.72,
  evasionDistance: 1700,
};

export const SAM = {
  health: 180,
  radius: 24,
  range: 4300,
  missileInterval: 11.5,
  missileDamage: 46,
  missileSpeed: 360,
  missileInitialSpeed: 160,
  missileAccel: 280,
  missileTurnRate: 0.9,
  missileLife: 14,
  missileFuse: 18,
};

export const RADAR = {
  health: 160,
  radius: 26,
};

export const MISSION = {
  airKillGoal: 8,
  samGoal: 2,
  radarGoal: 1,
};

export const CAMERA = {
  chaseOffset: { x: 0, y: 3.5, z: 18.5 },
  chaseFov: 62,
  cockpitFov: 74,
  godFov: 52,
  cockpitOffset: { x: 0, y: 1.52, z: -3.9 },
};
