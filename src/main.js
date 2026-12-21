import '@fontsource/rajdhani/400.css';
import '@fontsource/rajdhani/500.css';
import '@fontsource/rajdhani/600.css';
import '@fontsource/rajdhani/700.css';
import './style.css';
import { Game } from './game/game.js';

function showFatal(error) {
  const loading = document.getElementById('loading');
  if (!loading) return;
  const sub = loading.querySelector('.loader-sub');
  const bar = loading.querySelector('.loader-bar');
  if (bar) bar.style.display = 'none';
  if (sub) {
    sub.textContent = `初始化失败：${error?.message || error}。请使用支持 WebGL 2 的桌面浏览器。`;
    sub.style.maxWidth = '520px';
    sub.style.lineHeight = '1.7';
    sub.style.letterSpacing = '0.04em';
  }
  const title = loading.querySelector('.loader-title');
  if (title) title.textContent = '战区初始化失败';
}

try {
  const game = new Game({
    canvas: document.getElementById('scene'),
    hudCanvas: document.getElementById('hud'),
  });
  if (import.meta.env.DEV) window.__game = game;
  game.start();
} catch (error) {
  console.error(error);
  showFatal(error);
}
