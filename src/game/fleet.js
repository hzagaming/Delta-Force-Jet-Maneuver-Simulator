// Aircraft types, player loadouts and enemy roster.
// Add a new player aircraft by registering a type and loadout here, then adding
// its GLB airframe config to models.js and asset to assets.js.

export const AIRCRAFT_TYPES = {
  df07: { label: 'DF-07', name: 'DF-07 多用途战斗机', model: 'df07' },
  f45a: { label: 'F-45A', name: 'F-45A 制空/对地战斗机', model: 'f45a' },
};

export const PLAYER_LOADOUTS = {
  f45a_air: {
    id: 'f45a_air',
    label: 'F-45A 制空',
    name: 'F-45A 制空战斗机',
    aircraft: 'f45a',
    ammo: { gun: 600, missiles: 6, rockets: 4, flares: 10 },
    showMissiles: false,
  },
  f45a_strike: {
    id: 'f45a_strike',
    label: 'F-45A 对地',
    name: 'F-45A 对地战斗机',
    aircraft: 'f45a',
    ammo: { gun: 600, missiles: 2, rockets: 16, flares: 8 },
    showMissiles: false,
  },
  df07: {
    id: 'df07',
    label: 'DF-07',
    name: 'DF-07 多用途战斗机',
    aircraft: 'df07',
    ammo: { gun: 600, missiles: 4, rockets: 12, flares: 8 },
    showMissiles: true,
  },
};

export const DEFAULT_PLAYER_LOADOUT = 'f45a_air';

export const ENEMY_ROSTER = ['f45a', 'f45a', 'df07', 'df07', 'df07', 'df07', 'df07', 'df07'];

export function getPlayerLoadout(id) {
  return PLAYER_LOADOUTS[id] || PLAYER_LOADOUTS[DEFAULT_PLAYER_LOADOUT];
}

export function getAircraftType(id) {
  return AIRCRAFT_TYPES[id] || AIRCRAFT_TYPES.f45a;
}
