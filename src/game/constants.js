export const SITES = [
  { key: 'base', x: 0, z: 5400, radius: 1250, feather: 650, height: 32 },
  { key: 'city', x: 2500, z: 1800, radius: 860, feather: 520, height: 55 },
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
  abMinThrottle: 0.45,
  dragBase: 2.0,
  dragK: 0.00075,
  pitchRate: 1.08,
  rollRate: 2.7,
  yawRate: 0.42,
  maxG: 14,
  ceiling: 7600,
};

export const GUN = {
  rate: 12,
  damageAir: 7,
  damageGround: 13,
  range: 2400,
  spread: 0.0016,
  tracerSpeed: 950,
  tracerLife: 0.38,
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

export const ENEMY = {
  total: 6,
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
  airKillGoal: 6,
  samGoal: 2,
  radarGoal: 1,
};

export const CAMERA = {
  chaseOffset: { x: 0, y: 3.5, z: 18.5 },
  chaseFov: 62,
  cockpitFov: 74,
  cockpitOffset: { x: 0, y: 1.52, z: -3.9 },
};
