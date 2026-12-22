import { clamp } from './math.js';

export const HUD_LAYOUT_KEY = 'df-jet-maneuver-hud-layout-v1';

export const HUD_LAYOUT_COMPONENTS = [
  { id: 'mission', label: '任务面板', selector: '.mission-panel', host: '#flight-hud', mode: null },
  { id: 'stats', label: '得分统计', selector: '.top-stats', host: '#flight-hud', mode: null },
  { id: 'weapon', label: '武器面板', selector: '#weapon-panel', host: '#flight-hud', mode: null },
  { id: 'keys', label: '键位提示', selector: '.controls-hint', host: '#flight-hud', mode: null },
  { id: 'god', label: '上帝数据', selector: '#god-panel', host: '#app', mode: 'god' },
];

export function sanitizeUiLayout(raw) {
  const positions = {};
  if (raw && typeof raw.positions === 'object') {
    for (const def of HUD_LAYOUT_COMPONENTS) {
      const position = raw.positions[def.id];
      if (!position || typeof position !== 'object') continue;
      const x = Number(position.x);
      const y = Number(position.y);
      if (!Number.isFinite(x) || !Number.isFinite(y)) continue;
      positions[def.id] = { x: clamp(x, 0, 1), y: clamp(y, 0, 1) };
    }
  }
  return { positions };
}
