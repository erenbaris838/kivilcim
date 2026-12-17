// Kıvılcım rendering: one 2D canvas, pre-drawn sprites, additive glow for everything that shines.
import { STAGES, WEAPONS, CHARS, ENEMIES } from './data.js';
import { icePatches } from './sim.js';

const TAU = Math.PI * 2;
let cv, ctx, W = 0, H = 0;
export const view = { zoom: 1, dpr: 1, viewR: 900, q: 2, camX: 0, camY: 0 };
const SS = 3; // sprite pixels per world unit

export function initDraw(c) { cv = c; ctx = c.getContext('2d', { alpha: false }); resize(); }
export function setQuality(q) { view.q = q; resize(); }
export function resize() {
  W = innerWidth; H = innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, view.q >= 2 ? 2 : view.q === 1 ? 1.25 : 1);
  const maxPx = view.q >= 2 ? 3.7e6 : view.q === 1 ? 2.2e6 : 1.2e6;
  if (W * H * dpr * dpr > maxPx) dpr = Math.sqrt(maxPx / (W * H));
  view.dpr = dpr; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  view.zoom = Math.max(0.62, Math.min(1.7, Math.sqrt(W * H) / 1000));
  view.viewR = Math.hypot(W, H) / 2 / view.zoom;
}

/* ---------------- sprite helpers ---------------- */
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h || w); return c; };
function shade(hex, f) {
  const n = parseInt(hex.slice(1), 16); let r = n >> 16, g = (n >> 8) & 255, b = n & 255;
  if (f > 0) { r += (255 - r) * f; g += (255 - g) * f; b += (255 - b) * f; } else { r *= 1 + f; g *= 1 + f; b *= 1 + f; }
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}
const glows = {};
function glow(c) {
  if (glows[c]) return glows[c];
  const s = mk(96), g = s.getContext('2d'), gr = g.createRadialGradient(48, 48, 0, 48, 48, 48);
  gr.addColorStop(0, c); gr.addColorStop(0.25, c + 'aa'); gr.addColorStop(1, c + '00');
  g.fillStyle = gr; g.fillRect(0, 0, 96, 96); return (glows[c] = s);
}
function eyes(g, x, y, sep, er, look, angry, glowC) {
  for (const sx of [-1, 1]) {
    g.fillStyle = glowC || '#fff'; g.beginPath(); g.ellipse(x + sx * sep, y, er, er * 1.15, 0, 0, TAU); g.fill();
    if (!glowC) { g.fillStyle = '#1a1030'; g.beginPath(); g.arc(x + sx * sep, y + er * 0.3 * look, er * 0.55, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + sx * sep - er * 0.2, y - er * 0.15, er * 0.2, 0, TAU); g.fill(); }
    if (angry) { g.strokeStyle = '#1a1030'; g.lineWidth = er * 0.45; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + sx * (sep + er * 1.1), y - er * 1.5); g.lineTo(x + sx * (sep - er * 0.9), y - er * 0.9); g.stroke(); }
  }
}
function crown(g, x, y, w) {
  g.fillStyle = '#ffd84a'; g.strokeStyle = '#8a5a00'; g.lineWidth = w * 0.06;
  g.beginPath(); g.moveTo(x - w / 2, y); g.lineTo(x - w / 2, y - w * 0.45); g.lineTo(x - w / 4, y - w * 0.2); g.lineTo(x, y - w * 0.55); g.lineTo(x + w / 4, y - w * 0.2); g.lineTo(x + w / 2, y - w * 0.45); g.lineTo(x + w / 2, y); g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ff4f86'; g.beginPath(); g.arc(x, y - w * 0.2, w * 0.08, 0, TAU); g.fill();
}
// Draws one enemy into its own canvas. r is the world radius; the canvas is 3r wide.
function paintEnemy(type, frame) {
  const E = ENEMIES[type], R0 = E.r, r = R0 * SS, size = r * 3.2, s = mk(size), g = s.getContext('2d'), c = size / 2, col = E.color, boss = E.boss;
  g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c, c + r * 0.92, r * 0.85, r * 0.25, 0, 0, TAU); g.fill();
  const body = (path) => { const gr = g.createRadialGradient(c - r * 0.35, c - r * 0.45, r * 0.1, c, c, r * 1.15); gr.addColorStop(0, shade(col, 0.55)); gr.addColorStop(0.55, col); gr.addColorStop(1, shade(col, -0.45)); g.fillStyle = gr; path(); g.fill(); g.strokeStyle = shade(col, -0.6); g.lineWidth = r * 0.07; g.stroke(); };
  switch (E.kind) {
    case 'blob': {
      body(() => { g.beginPath(); g.moveTo(c - r, c + r * 0.2); g.bezierCurveTo(c - r, c - r * 1.15, c + r, c - r * 1.15, c + r, c + r * 0.2); g.quadraticCurveTo(c + r, c + r * 0.85, c + r * 0.5, c + r * 0.82); g.quadraticCurveTo(c + r * 0.25, c + r * 1.05, c, c + r * 0.82); g.quadraticCurveTo(c - r * 0.25, c + r * 1.05, c - r * 0.5, c + r * 0.82); g.quadraticCurveTo(c - r, c + r * 0.85, c - r, c + r * 0.2); g.closePath(); });
      eyes(g, c, c - r * 0.05, r * 0.36, r * 0.22, 1, !!boss || type === 'splitter');
      if (type === 'splitter') { g.strokeStyle = shade(col, -0.5); g.lineWidth = r * 0.06; g.beginPath(); g.moveTo(c, c - r * 0.85); g.lineTo(c - r * 0.1, c - r * 0.5); g.lineTo(c + r * 0.08, c - r * 0.35); g.stroke(); }
      break;
    }
    case 'bat': {
      const up = frame ? -1 : 1; g.fillStyle = shade(col, -0.25); g.strokeStyle = shade(col, -0.6); g.lineWidth = r * 0.06;
      for (const sx of [-1, 1]) {
        g.beginPath(); g.moveTo(c + sx * r * 0.3, c - r * 0.1);
        g.lineTo(c + sx * r * 1.45, c - r * 0.55 * up); g.quadraticCurveTo(c + sx * r * 1.2, c + r * 0.05, c + sx * r * 1.0, c + r * 0.1 * up + r * 0.1);
        g.quadraticCurveTo(c + sx * r * 0.8, c - r * 0.05, c + sx * r * 0.65, c + r * 0.3); g.quadraticCurveTo(c + sx * r * 0.5, c + r * 0.1, c + sx * r * 0.3, c + r * 0.3); g.closePath(); g.fill(); g.stroke();
      }
      body(() => { g.beginPath(); g.ellipse(c, c, r * 0.58, r * 0.62, 0, 0, TAU); });
      g.fillStyle = shade(col, -0.2); for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(c + sx * r * 0.18, c - r * 0.5); g.lineTo(c + sx * r * 0.42, c - r * 0.95); g.lineTo(c + sx * r * 0.48, c - r * 0.4); g.fill(); }
      eyes(g, c, c - r * 0.08, r * 0.22, r * 0.14, 0, false, '#fff3a0');
      if (boss) crown(g, c, c - r * 0.62, r * 0.6);
      break;
    }
    case 'eye': {
      g.strokeStyle = shade(col, -0.3); g.lineWidth = r * 0.12; g.lineCap = 'round';
      for (let i = 0; i < 7; i++) { const a = Math.PI * (0.15 + i * 0.7 / 6); g.beginPath(); g.moveTo(c + Math.cos(a) * r * 0.8, c + Math.sin(a) * r * 0.8); g.quadraticCurveTo(c + Math.cos(a) * r * 1.2 + (frame ? 4 : -4), c + Math.sin(a) * r * 1.15, c + Math.cos(a) * r * 1.35, c + Math.sin(a) * r * 1.3); g.stroke(); }
      const gr = g.createRadialGradient(c - r * 0.3, c - r * 0.35, r * 0.1, c, c, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.7, '#f1e6ff'); gr.addColorStop(1, shade(col, -0.1));
      g.fillStyle = gr; g.beginPath(); g.arc(c, c, r * 0.92, 0, TAU); g.fill(); g.strokeStyle = shade(col, -0.5); g.lineWidth = r * 0.07; g.stroke();
      g.fillStyle = col; g.beginPath(); g.arc(c, c + r * 0.12, r * 0.45, 0, TAU); g.fill();
      g.fillStyle = '#12081e'; g.beginPath(); g.ellipse(c, c + r * 0.12, r * 0.16, r * 0.3, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff'; g.beginPath(); g.arc(c - r * 0.15, c - r * 0.05, r * 0.1, 0, TAU); g.fill();
      if (boss) crown(g, c, c - r * 0.82, r * 0.75);
      break;
    }
    case 'shroom': {
      g.fillStyle = '#efe3c8'; g.strokeStyle = '#7c6a4a'; g.lineWidth = r * 0.06;
      g.beginPath(); g.moveTo(c - r * 0.42, c + r * 0.85); g.quadraticCurveTo(c - r * 0.5, c, c - r * 0.35, c - r * 0.1); g.lineTo(c + r * 0.35, c - r * 0.1); g.quadraticCurveTo(c + r * 0.5, c, c + r * 0.42, c + r * 0.85); g.closePath(); g.fill(); g.stroke();
      body(() => { g.beginPath(); g.moveTo(c - r * 1.05, c); g.bezierCurveTo(c - r * 1.05, c - r * 1.2, c + r * 1.05, c - r * 1.2, c + r * 1.05, c); g.quadraticCurveTo(c, c + r * 0.28, c - r * 1.05, c); g.closePath(); });
      g.fillStyle = 'rgba(255,255,255,.85)'; [[-0.5, -0.45, 0.16], [0.1, -0.7, 0.2], [0.55, -0.35, 0.13], [-0.1, -0.25, 0.1]].forEach(([x, y, s]) => { g.beginPath(); g.arc(c + x * r, c + y * r, s * r, 0, TAU); g.fill(); });
      eyes(g, c, c + r * 0.35, r * 0.17, r * 0.11, 1, false);
      break;
    }
    case 'ghost': {
      g.globalAlpha = 0.88;
      const gr = g.createLinearGradient(0, c - r, 0, c + r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, col);
      g.fillStyle = gr; g.beginPath(); g.moveTo(c - r * 0.85, c + r * 0.8); g.lineTo(c - r * 0.85, c - r * 0.05); g.arc(c, c - r * 0.05, r * 0.85, Math.PI, 0); g.lineTo(c + r * 0.85, c + r * 0.8);
      for (let i = 0; i < 4; i++) { const x0 = c + r * 0.85 - (i + 0.5) * r * 0.425; g.quadraticCurveTo(x0, c + r * (frame ? 0.5 : 0.62), x0 - r * 0.21, c + r * 0.8); }
      g.closePath(); g.fill(); g.globalAlpha = 1;
      g.fillStyle = '#20243f'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(c + sx * r * 0.3, c - r * 0.1, r * 0.12, r * 0.2, 0, 0, TAU); g.fill(); }
      g.beginPath(); g.ellipse(c, c + r * 0.25, r * 0.1, r * 0.14, 0, 0, TAU); g.fill();
      break;
    }
    case 'wisp': {
      const sw = frame ? r * 0.18 : -r * 0.18;
      const gr = g.createRadialGradient(c, c + r * 0.2, r * 0.1, c, c, r * 1.2); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, -0.35));
      g.fillStyle = gr; g.beginPath(); g.moveTo(c + sw, c - r * 1.3); g.bezierCurveTo(c + r * 0.95, c - r * 0.4, c + r * 0.95, c + r * 0.85, c, c + r * 0.85); g.bezierCurveTo(c - r * 0.95, c + r * 0.85, c - r * 0.95, c - r * 0.4, c + sw, c - r * 1.3); g.fill();
      g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = r * 0.06; g.stroke();
      eyes(g, c, c + r * 0.25, r * 0.26, r * 0.14, 1, false);
      break;
    }
    case 'yeti': {
      if (boss) { g.fillStyle = '#c9f3ff'; g.strokeStyle = '#4f8fbf'; g.lineWidth = r * 0.04; for (const [x, h] of [[-0.75, 0.55], [-0.45, 0.75], [0.45, 0.75], [0.75, 0.55]]) { g.beginPath(); g.moveTo(c + x * r - r * 0.12, c - r * 0.55); g.lineTo(c + x * r, c - r * 0.55 - h * r); g.lineTo(c + x * r + r * 0.12, c - r * 0.55); g.closePath(); g.fill(); g.stroke(); } }
      body(() => { g.beginPath(); const n = 26; for (let i = 0; i <= n; i++) { const a = i / n * TAU - Math.PI / 2, rr = r * (i % 2 ? 0.9 : 1.04); const x = c + Math.cos(a) * rr, y = c + Math.sin(a) * rr * 0.96; if (i) g.lineTo(x, y); else g.moveTo(x, y); } g.closePath(); });
      g.fillStyle = boss ? '#2f6fa6' : '#5d8fc4'; g.beginPath(); g.ellipse(c, c + r * 0.05, r * 0.55, r * 0.45, 0, 0, TAU); g.fill();
      eyes(g, c, c - r * 0.02, r * 0.22, r * 0.12, 1, true, boss ? '#bff4ff' : null);
      g.fillStyle = '#1a1030'; g.beginPath(); g.ellipse(c, c + r * 0.28, r * 0.2, r * 0.09, 0, 0, TAU); g.fill();
      g.fillStyle = '#fff'; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(c + sx * r * 0.14, c + r * 0.21); g.lineTo(c + sx * r * 0.07, c + r * 0.35); g.lineTo(c + sx * r * 0.2, c + r * 0.21); g.fill(); }
      if (boss) crown(g, c, c - r * 0.86, r * 0.62);
      break;
    }
    case 'lantern': {
      g.fillStyle = '#3a2a2a'; g.fillRect(c - r * 0.08, c - r * 0.25, r * 0.16, r * 1.15);
      g.fillStyle = '#2b1d1d'; g.fillRect(c - r * 0.38, c + r * 0.84, r * 0.76, r * 0.14);
      const gr = g.createRadialGradient(c, c - r * 0.55, r * 0.05, c, c - r * 0.55, r * 0.5); gr.addColorStop(0, '#fffbe0'); gr.addColorStop(0.5, '#ffcf6b'); gr.addColorStop(1, '#e08a2a');
      g.fillStyle = gr; g.beginPath(); g.roundRect(c - r * 0.36, c - r * 0.88, r * 0.72, r * 0.64, r * 0.12); g.fill();
      g.strokeStyle = '#5a3a20'; g.lineWidth = r * 0.07; g.stroke(); g.beginPath(); g.moveTo(c, c - r * 0.88); g.lineTo(c, c - r * 0.24); g.stroke();
      g.fillStyle = '#5a3a20'; g.beginPath(); g.moveTo(c - r * 0.52, c - r * 0.86); g.lineTo(c, c - r * 1.22); g.lineTo(c + r * 0.52, c - r * 0.86); g.closePath(); g.fill();
      break;
    }
    case 'brute': {
      g.fillStyle = '#f4e9d0'; g.strokeStyle = '#7c6a4a'; g.lineWidth = r * 0.05;
      for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(c + sx * r * 0.45, c - r * 0.6); g.quadraticCurveTo(c + sx * r * 1.05, c - r * 0.95, c + sx * r * 0.95, c - r * 1.35); g.quadraticCurveTo(c + sx * r * 0.7, c - r * 0.85, c + sx * r * 0.25, c - r * 0.75); g.closePath(); g.fill(); g.stroke(); }
      body(() => { g.beginPath(); g.roundRect(c - r * 0.95, c - r * 0.8, r * 1.9, r * 1.65, r * 0.55); });
      eyes(g, c, c - r * 0.2, r * 0.34, r * 0.16, 1, true);
      g.fillStyle = '#2a0e0e'; g.beginPath(); g.roundRect(c - r * 0.45, c + r * 0.2, r * 0.9, r * 0.32, r * 0.12); g.fill();
      g.fillStyle = '#fff'; for (const sx of [-1, 1]) { g.beginPath(); g.moveTo(c + sx * r * 0.3, c + r * 0.2); g.lineTo(c + sx * r * 0.2, c + r * 0.38); g.lineTo(c + sx * r * 0.4, c + r * 0.2); g.fill(); }
      break;
    }
  }
  if (boss === 1) crown(g, c, c - r * 0.78, r * 0.7);
  const f = mk(size), fg = f.getContext('2d'); fg.drawImage(s, 0, 0); fg.globalCompositeOperation = 'source-atop'; fg.fillStyle = '#fff'; fg.fillRect(0, 0, size, size);
  return { img: s, flash: f, w: size / SS };
}
const sprites = {};
function spr(type, frame) { const k = type + (frame ? 1 : 0); return sprites[k] || (sprites[k] = paintEnemy(type, frame)); }

function paintSimple(w, fn) { const s = mk(w * SS), g = s.getContext('2d'); g.scale(SS, SS); fn(g, w / 2); return s; }
const items = {};
function item(k) {
  if (items[k]) return items[k];
  let s;
  if (k.startsWith('gem')) {
    const col = k === 'gem0' ? '#59d8ff' : k === 'gem1' ? '#6bff8f' : '#ff5a7a', sz = k === 'gem2' ? 22 : 15;
    s = paintSimple(sz, (g, c) => { const h = c * 0.9; g.fillStyle = col; g.beginPath(); g.moveTo(c, c - h); g.lineTo(c + h * 0.62, c); g.lineTo(c, c + h); g.lineTo(c - h * 0.62, c); g.closePath(); g.fill(); g.fillStyle = 'rgba(255,255,255,.7)'; g.beginPath(); g.moveTo(c, c - h); g.lineTo(c + h * 0.3, c - h * 0.1); g.lineTo(c, c); g.lineTo(c - h * 0.3, c - h * 0.1); g.closePath(); g.fill(); });
  } else if (k === 'coin') s = paintSimple(16, (g, c) => { g.fillStyle = '#c98a12'; g.beginPath(); g.arc(c, c + 0.8, 6.5, 0, TAU); g.fill(); g.fillStyle = '#ffd84a'; g.beginPath(); g.arc(c, c, 6.5, 0, TAU); g.fill(); g.strokeStyle = '#e0a92e'; g.lineWidth = 1.4; g.beginPath(); g.arc(c, c, 4, 0, TAU); g.stroke(); g.fillStyle = '#fff6c2'; g.fillRect(c - 3.5, c - 4, 1.6, 3); });
  else if (k === 'heart') s = paintSimple(24, (g, c) => { g.fillStyle = '#ff4f6e'; g.strokeStyle = '#7a1028'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(c, c + 8); g.bezierCurveTo(c - 13, c - 1, c - 6, c - 11, c, c - 4); g.bezierCurveTo(c + 6, c - 11, c + 13, c - 1, c, c + 8); g.fill(); g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.arc(c - 4, c - 4, 2, 0, TAU); g.fill(); });
  else if (k === 'magnet') s = paintSimple(24, (g, c) => { g.lineWidth = 5; g.strokeStyle = '#ff4f6e'; g.beginPath(); g.arc(c, c, 6.5, Math.PI, 0, true); g.stroke(); g.beginPath(); g.moveTo(c - 6.5, c); g.lineTo(c - 6.5, c - 6); g.moveTo(c + 6.5, c); g.lineTo(c + 6.5, c - 6); g.stroke(); g.strokeStyle = '#e8ecff'; g.beginPath(); g.moveTo(c - 6.5, c - 6); g.lineTo(c - 6.5, c - 9); g.moveTo(c + 6.5, c - 6); g.lineTo(c + 6.5, c - 9); g.stroke(); });
  else if (k === 'bomb') s = paintSimple(26, (g, c) => { g.fillStyle = '#2b2f4a'; g.strokeStyle = '#0c0d18'; g.lineWidth = 1.5; g.beginPath(); g.arc(c, c + 2, 8, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#8890b8'; g.fillRect(c - 2.5, c - 8, 5, 3.5); g.strokeStyle = '#c9a36a'; g.beginPath(); g.moveTo(c, c - 8); g.quadraticCurveTo(c + 3, c - 12, c + 6, c - 11); g.stroke(); g.fillStyle = 'rgba(255,255,255,.4)'; g.beginPath(); g.arc(c - 3, c - 1, 2.2, 0, TAU); g.fill(); });
  else if (k === 'clock') s = paintSimple(26, (g, c) => { g.fillStyle = '#3a4a8a'; g.fillRect(c - 2, c - 10, 4, 3); g.fillStyle = '#e8ecff'; g.strokeStyle = '#3a4a8a'; g.lineWidth = 1.6; g.beginPath(); g.arc(c, c + 1, 8.5, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#bfefff'; g.beginPath(); g.arc(c, c + 1, 6.3, 0, TAU); g.fill(); g.strokeStyle = '#1a2a5a'; g.lineWidth = 1.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(c, c + 1); g.lineTo(c, c - 4); g.moveTo(c, c + 1); g.lineTo(c + 3.5, c + 2.5); g.stroke(); });
  else if (k === 'chest') s = paintSimple(40, (g, c) => { g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c, c + 12, 15, 4, 0, 0, TAU); g.fill(); g.fillStyle = '#8a4b22'; g.strokeStyle = '#3c1d0a'; g.lineWidth = 1.5; g.beginPath(); g.roundRect(c - 14, c - 4, 28, 16, 2); g.fill(); g.stroke(); g.fillStyle = '#a95f2c'; g.beginPath(); g.roundRect(c - 14, c - 13, 28, 10, [7, 7, 1, 1]); g.fill(); g.stroke(); g.fillStyle = '#ffd84a'; g.fillRect(c - 14, c - 5, 28, 3); g.fillRect(c - 2.5, c - 13, 5, 25); g.fillStyle = '#fff3b0'; g.beginPath(); g.roundRect(c - 3.5, c - 6, 7, 7, 2); g.fill(); });
  return (items[k] = s);
}
// Props for each world, three variants each.
const props = {};
function prop(kind, v) {
  const k = kind + v; if (props[k]) return props[k];
  let s;
  if (kind === 'tree') s = paintSimple(120, (g, c) => {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c, c + 40, 34, 9, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a1e2a'; g.fillRect(c - 5, c + 6, 10, 36);
    const cols = ['#123a3f', '#174a4c', '#1d5a58']; const sc = 0.85 + v * 0.12;
    [[0, 4, 34], [-14, -10, 26], [14, -12, 24], [0, -26, 22]].forEach(([x, y, r], i) => { g.fillStyle = cols[i % 3]; g.beginPath(); g.arc(c + x * sc, c + y * sc, r * sc, 0, TAU); g.fill(); });
    g.fillStyle = 'rgba(143,255,240,.9)'; for (let i = 0; i < 6; i++) { const a = i * 2.3 + v, d = 10 + (i * 7) % 24; g.beginPath(); g.arc(c + Math.cos(a) * d, c - 8 + Math.sin(a) * d * 0.8, 1.6, 0, TAU); g.fill(); }
  });
  else if (kind === 'crystal') s = paintSimple(90, (g, c) => {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c, c + 28, 26, 7, 0, 0, TAU); g.fill();
    const shard = (x, h, w, tilt, col) => { g.save(); g.translate(c + x, c + 28); g.rotate(tilt); const gr = g.createLinearGradient(-w, 0, w, 0); gr.addColorStop(0, shade(col, 0.5)); gr.addColorStop(0.5, col); gr.addColorStop(1, shade(col, -0.4)); g.fillStyle = gr; g.beginPath(); g.moveTo(-w, 0); g.lineTo(-w, -h * 0.75); g.lineTo(0, -h); g.lineTo(w, -h * 0.75); g.lineTo(w, 0); g.closePath(); g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1; g.stroke(); g.restore(); };
    const cs = ['#8b5cff', '#b98aff', '#6f8bff'];
    shard(-12, 34 + v * 4, 7, -0.35, cs[v % 3]); shard(12, 30, 6, 0.4, cs[(v + 1) % 3]); shard(0, 50 + v * 3, 9, 0.02, cs[(v + 2) % 3]);
  });
  else if (kind === 'pine') s = paintSimple(110, (g, c) => {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c, c + 40, 26, 7, 0, 0, TAU); g.fill();
    g.fillStyle = '#2a2030'; g.fillRect(c - 4, c + 24, 8, 16);
    const sc = 0.85 + v * 0.12;
    [[24, 34, 30], [6, 27, 24], [-12, 20, 18]].forEach(([y, w, h], i) => {
      const yy = c + y * sc, ww = w * sc, hh = h * sc;
      g.fillStyle = ['#123248', '#164060', '#1b4c70'][i]; g.beginPath(); g.moveTo(c - ww, yy); g.lineTo(c, yy - hh * 1.4); g.lineTo(c + ww, yy); g.closePath(); g.fill();
      g.fillStyle = 'rgba(236,248,255,.92)'; g.beginPath(); g.moveTo(c - ww * 0.45, yy - hh * 0.78); g.lineTo(c, yy - hh * 1.4); g.lineTo(c + ww * 0.45, yy - hh * 0.78); g.quadraticCurveTo(c + ww * 0.2, yy - hh * 0.62, c, yy - hh * 0.74); g.quadraticCurveTo(c - ww * 0.2, yy - hh * 0.62, c - ww * 0.45, yy - hh * 0.78); g.fill();
    });
    g.fillStyle = 'rgba(191,239,255,.9)'; for (let i = 0; i < 5; i++) { const a = i * 2.1 + v, d = 8 + (i * 9) % 20; g.beginPath(); g.arc(c + Math.cos(a) * d, c + 4 + Math.sin(a) * d * 0.7, 1.3, 0, TAU); g.fill(); }
  });
  else s = paintSimple(90, (g, c) => {
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.ellipse(c, c + 22, 30, 8, 0, 0, TAU); g.fill();
    g.fillStyle = '#2c2224'; g.strokeStyle = '#140e0f'; g.lineWidth = 2;
    g.beginPath(); g.moveTo(c - 28, c + 20); g.lineTo(c - 22, c - 6 - v * 3); g.lineTo(c - 6, c - 18); g.lineTo(c + 12, c - 14 + v * 2); g.lineTo(c + 27, c + 2); g.lineTo(c + 24, c + 20); g.closePath(); g.fill(); g.stroke();
    g.strokeStyle = '#ff7a2e'; g.lineWidth = 2; g.shadowColor = '#ff7a2e'; g.shadowBlur = 8;
    g.beginPath(); g.moveTo(c - 14, c + 18); g.lineTo(c - 8, c + 4); g.lineTo(c - 12, c - 6); g.moveTo(c - 8, c + 4); g.lineTo(c + 6, c - 2); g.lineTo(c + 10, c + 14); g.stroke();
  });
  return (props[k] = s);
}
// Seamless ground tile, 512 world units wide, drawn at 2 px per unit.
const tiles = {};
function groundTile(stage) {
  if (tiles[stage]) return tiles[stage];
  const sd = STAGES[stage], T = 512, PX = 2, s = mk(T * PX), g = s.getContext('2d');
  let seed = stage.length * 977; const rr = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.scale(PX, PX); g.fillStyle = sd.ground; g.fillRect(0, 0, T, T);
  const wrap = (fn) => { for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) { g.save(); g.translate(dx * T, dy * T); fn(); g.restore(); } };
  for (let i = 0; i < 26; i++) { const x = rr() * T, y = rr() * T, r = 40 + rr() * 90; wrap(() => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, sd.ground2); gr.addColorStop(1, sd.ground2 + '00'); g.fillStyle = gr; g.fillRect(x - r, y - r, r * 2, r * 2); }); }
  for (let i = 0; i < 260; i++) { const x = rr() * T, y = rr() * T, r = 0.8 + rr() * 1.6; wrap(() => { g.fillStyle = sd.dot; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }); }
  for (let i = 0; i < 70; i++) {
    const x = rr() * T, y = rr() * T, v = rr();
    wrap(() => {
      if (sd.prop === 'tree') { g.strokeStyle = '#25405e'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x - 3, y); g.lineTo(x - 4, y - 6); g.moveTo(x, y); g.lineTo(x, y - 8); g.moveTo(x + 3, y); g.lineTo(x + 5, y - 6); g.stroke(); if (v < 0.25) { g.fillStyle = v < 0.12 ? '#8ffff0' : '#ff9ad5'; g.beginPath(); g.arc(x, y - 9, 1.6, 0, TAU); g.fill(); } }
      else if (sd.prop === 'pine') { if (v < 0.45) { g.strokeStyle = 'rgba(190,235,255,.32)'; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 10 - v * 12, y + 6); g.lineTo(x + 18, y + 3 + v * 8); g.moveTo(x + 10 - v * 12, y + 6); g.lineTo(x + 8, y + 13); g.stroke(); } else { g.fillStyle = 'rgba(235,248,255,.5)'; g.beginPath(); g.ellipse(x, y, 3 + v * 3, 1.6, 0, 0, TAU); g.fill(); } }
      else if (sd.prop === 'crystal') { g.fillStyle = v < 0.5 ? '#5a46a8' : '#3c3080'; g.beginPath(); g.moveTo(x, y - 6); g.lineTo(x + 2.5, y); g.lineTo(x, y + 2); g.lineTo(x - 2.5, y); g.closePath(); g.fill(); }
      else { g.strokeStyle = v < 0.3 ? 'rgba(255,120,50,.45)' : 'rgba(0,0,0,.35)'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + 8 - v * 6, y + 5); g.lineTo(x + 14, y + 2 + v * 6); g.stroke(); }
    });
  }
  const pat = ctx.createPattern(s, 'repeat'); pat.setTransform(new DOMMatrix().scale(1 / PX));
  return (tiles[stage] = pat);
}
function hash(x, y) { let h = (x * 374761393 + y * 668265263) | 0; h = (h ^ (h >>> 13)) * 1274126177 | 0; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }

// The player: a warm spark with a little face.
const cores = {};
function core(color) {
  if (cores[color]) return cores[color];
  return (cores[color] = paintSimple(36, (g, c) => { const gr = g.createRadialGradient(c - 3, c - 4, 1, c, c, 15); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.45, shade(color, 0.55)); gr.addColorStop(1, color); g.fillStyle = gr; g.beginPath(); g.arc(c, c, 14.5, 0, TAU); g.fill(); g.strokeStyle = shade(color, -0.35); g.lineWidth = 1.2; g.stroke(); }));
}

/* ---------------- the frame ---------------- */
export function draw(R, o) {
  const z = view.zoom, dpr = view.dpr, sd = R.sd, P = R.P, now = R.t;
  let camX = P.x, camY = P.y;
  if (o.shake && R.shake > 0) { camX += (Math.random() - 0.5) * R.shake; camY += (Math.random() - 0.5) * R.shake; }
  view.camX = camX; view.camY = camY;
  const hw = W / 2 / z, hh = H / 2 / z, L = camX - hw - 80, T = camY - hh - 80, Rr = camX + hw + 80, B = camY + hh + 80;
  ctx.setTransform(dpr * z, 0, 0, dpr * z, (W / 2 - camX * z) * dpr, (H / 2 - camY * z) * dpr);
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1;
  ctx.fillStyle = groundTile(R.stage); ctx.fillRect(L, T, Rr - L, B - T);
  const hq = view.q >= 1;
  if (sd.ice) icePatches(L, T, Rr, B, (x, y, rx, ry, sd2) => {
    const gr = ctx.createRadialGradient(x - rx * 0.25, y - ry * 0.3, 4, x, y, rx);
    gr.addColorStop(0, 'rgba(200,240,255,.42)'); gr.addColorStop(0.7, 'rgba(140,205,245,.26)'); gr.addColorStop(1, 'rgba(120,190,240,.12)');
    ctx.fillStyle = gr; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill();
    ctx.strokeStyle = 'rgba(225,246,255,.5)'; ctx.lineWidth = 2; ctx.stroke();
    ctx.strokeStyle = 'rgba(230,248,255,.35)'; ctx.lineWidth = 1.2; ctx.beginPath();
    for (let i = 0; i < 4; i++) { const a = sd2 * 9 + i * 1.7, l = 0.35 + ((sd2 * 7 + i * 0.37) % 0.5); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * rx * l * 0.5, y + Math.sin(a) * ry * l * 0.5 + 6); ctx.lineTo(x + Math.cos(a + 0.3) * rx * l, y + Math.sin(a + 0.3) * ry * l); }
    ctx.stroke();
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.ellipse(x - rx * 0.35, y - ry * 0.4, rx * 0.22, ry * 0.08, -0.3, 0, TAU); ctx.fill();
  });

  // Ground effects: burning ground and meteor targets.
  for (const zn of R.zones) {
    if (zn.k === 'burn') { ctx.globalAlpha = Math.min(1, zn.t) * 0.55; ctx.drawImage(glow('#ff6a2a'), zn.x - zn.r * 1.3, zn.y - zn.r * 1.3, zn.r * 2.6, zn.r * 2.6); }
    else if (zn.k === 'mine') {
      const pul = 0.6 + 0.4 * Math.sin(now * 8 + zn.ph);
      ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = zn.arm <= 0 ? 0.35 + 0.35 * pul : 0.2; ctx.drawImage(glow('#ff7ae0'), zn.x - 20, zn.y - 20, 40, 40); ctx.globalCompositeOperation = 'source-over';
      ctx.globalAlpha = 1; ctx.fillStyle = zn.t < 1.2 && (Math.floor(now * 10) & 1) ? '#ffffff' : '#ffd6f6'; ctx.strokeStyle = '#a0287f'; ctx.lineWidth = 1.2;
      ctx.beginPath(); ctx.moveTo(zn.x, zn.y - 8); ctx.lineTo(zn.x + 6, zn.y); ctx.lineTo(zn.x, zn.y + 8); ctx.lineTo(zn.x - 6, zn.y); ctx.closePath(); ctx.fill(); ctx.stroke();
    }
    else { const f = 1 - zn.t / zn.max; ctx.globalAlpha = 0.35 + f * 0.4; ctx.strokeStyle = '#ff6a3d'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(zn.x, zn.y, zn.r * (1 - f * 0.6), 0, TAU); ctx.stroke(); }
  }
  ctx.globalAlpha = 1;
  const fw = R.weapons.find(w => w.id === 'frost');
  if (fw) { const rad = 92 * fw.s.area * R.st.area; ctx.globalAlpha = 0.18; ctx.fillStyle = '#9ee8ff'; ctx.beginPath(); ctx.arc(P.x, P.y, rad, 0, TAU); ctx.fill(); ctx.globalAlpha = 0.45; ctx.strokeStyle = '#d6f6ff'; ctx.lineWidth = 2; ctx.setLineDash([6, 10]); ctx.lineDashOffset = -now * 30; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }

  // Props from a fixed hash of each 300-unit cell, so the world looks the same every time you pass by.
  const C = 300;
  for (let cx = Math.floor(L / C); cx <= Math.floor(Rr / C); cx++) for (let cy = Math.floor(T / C); cy <= Math.floor(B / C); cy++) {
    const h = hash(cx, cy); if (h > 0.42) continue;
    const x = cx * C + hash(cx + 7, cy) * C, y = cy * C + hash(cx, cy + 9) * C, im = prop(sd.prop, Math.floor(h * 7) % 3), w = im.width / SS;
    ctx.drawImage(im, x - w / 2, y - w / 2, w, w);
  }

  // Pickups.
  for (const g of R.gems) {
    if (g.x < L || g.x > Rr || g.y < T || g.y > B) continue;
    const im = item(g.big || g.v >= 25 ? 'gem2' : g.v >= 5 ? 'gem1' : 'gem0'), w = im.width / SS, bob = Math.sin(now * 4 + g.x) * 1.5;
    ctx.drawImage(im, g.x - w / 2, g.y - w / 2 + bob, w, w);
  }
  for (const k of R.drops) {
    const im = item(k.k), w = im.width / SS, bob = k.k === 'coin' ? 0 : Math.sin(now * 3 + k.ph) * 2.5;
    if (k.k !== 'coin') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(glow(k.k === 'chest' ? '#ffd84a' : k.k === 'heart' ? '#ff4f6e' : k.k === 'clock' ? '#9ee8ff' : '#9fb4ff'), k.x - w, k.y - w + bob, w * 2, w * 2); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    ctx.drawImage(im, k.x - w / 2, k.y - w / 2 + bob, w, w);
  }
  if (hq) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; for (const g of R.gems) { if (g.x < L || g.x > Rr || g.y < T || g.y > B) continue; const s = g.big ? 40 : 18; ctx.drawImage(glow(g.big || g.v >= 25 ? '#ff5a7a' : g.v >= 5 ? '#6bff8f' : '#59d8ff'), g.x - s / 2, g.y - s / 2, s, s); } ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }

  // Enemies, back to front.
  R.enemies.sort((a, b) => a.y - b.y);
  const fr = Math.floor(now * 6) & 1;
  for (const e of R.enemies) {
    if (e.x < L - e.r * 2 || e.x > Rr + e.r * 2 || e.y < T - e.r * 2 || e.y > B + e.r * 2) continue;
    const sp = spr(e.type, (e.kind === 'bat' || e.kind === 'ghost' || e.kind === 'eye' || e.kind === 'wisp') ? (fr ^ (e.id & 1)) : 0), sc = e.r / ENEMIES[e.type].r, w = sp.w * sc;
    if (e.prop) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6 + Math.sin(now * 3 + e.id) * 0.15; ctx.drawImage(glow('#ffcf6b'), e.x - 40, e.y - 48, 80, 80); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    else if (e.kind === 'wisp') { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.45; ctx.drawImage(glow('#9ee8ff'), e.x - e.r * 2.2, e.y - e.r * 2.2, e.r * 4.4, e.r * 4.4); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    if (e.wind > 0) { const L2 = e.dashSp * e.dashLen; ctx.globalAlpha = 0.25 + 0.25 * Math.sin(now * 30); ctx.strokeStyle = '#ff3d6e'; ctx.lineWidth = e.r * 1.6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.aimX * L2, e.y + e.aimY * L2); ctx.stroke(); ctx.globalAlpha = 1; }
    if (e.elite || e.boss) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55 + Math.sin(now * 5) * 0.15; ctx.drawImage(glow(e.boss ? '#ff4f86' : '#ffd84a'), e.x - e.r * 2, e.y - e.r * 2, e.r * 4, e.r * 4); ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = 1; }
    const sq = e.kind === 'blob' || e.kind === 'shroom' ? 1 + Math.sin(now * 8 + e.ph) * 0.05 : 1;
    const img = e.flash > 0 ? sp.flash : sp.img;
    if (e.freezeT > 0) { ctx.globalAlpha = 0.85; }
    ctx.drawImage(img, e.x - w / 2 * (2 - sq), e.y - w / 2 * sq - (sq - 1) * w * 0.3, w * (2 - sq), w * sq);
    if (e.freezeT > 0 || e.slowT > 0) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = e.freezeT > 0 ? 0.7 : 0.3; ctx.drawImage(glow('#9ee8ff'), e.x - e.r * 1.3, e.y - e.r * 1.3, e.r * 2.6, e.r * 2.6); ctx.globalCompositeOperation = 'source-over'; }
    ctx.globalAlpha = 1;
    if (e.elite && e.hp < e.maxHp) { ctx.fillStyle = 'rgba(0,0,0,.6)'; ctx.fillRect(e.x - e.r, e.y + e.r + 4, e.r * 2, 4); ctx.fillStyle = '#ffd84a'; ctx.fillRect(e.x - e.r, e.y + e.r + 4, e.r * 2 * Math.max(0, e.hp / e.maxHp), 4); }
  }

  // The player.
  const pc = R.cd.color, blink = P.inv > 0 && P.hurt <= 0 && R.P.inv < 1.9 ? (Math.floor(now * 20) & 1) : 0;
  ctx.globalCompositeOperation = 'lighter';
  ctx.globalAlpha = 0.85; ctx.drawImage(glow(pc), P.x - 60, P.y - 60, 120, 120);
  ctx.globalAlpha = 0.6; ctx.fillStyle = shade(pc, 0.4);
  for (let i = 0; i < 8; i++) { const a = now * 1.6 + i * TAU / 8, l = 22 + Math.sin(now * 7 + i * 1.7) * 5; ctx.beginPath(); ctx.moveTo(P.x + Math.cos(a - 0.12) * 11, P.y + Math.sin(a - 0.12) * 11); ctx.lineTo(P.x + Math.cos(a) * l, P.y + Math.sin(a) * l); ctx.lineTo(P.x + Math.cos(a + 0.12) * 11, P.y + Math.sin(a + 0.12) * 11); ctx.fill(); }
  ctx.globalCompositeOperation = 'source-over'; ctx.globalAlpha = blink ? 0.4 : 1;
  const bob = Math.sin(now * 6) * 1.5, ci = core(pc); ctx.drawImage(ci, P.x - 18, P.y - 18 + bob, 36, 36);
  if (P.hurt > 0) { ctx.globalAlpha = P.hurt * 3; ctx.fillStyle = '#ff3b5c'; ctx.beginPath(); ctx.arc(P.x, P.y + bob, 14.5, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
  ctx.fillStyle = '#2a1640'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(P.x + sx * 4.6 + P.fx * 3, P.y - 1.5 + bob + P.fy * 2.5, 2, 2.9, 0, 0, TAU); ctx.fill(); }
  ctx.globalAlpha = 1;
  if (P.slowT > 0) { ctx.globalAlpha = Math.min(1, P.slowT) * 0.7; ctx.strokeStyle = '#bfefff'; ctx.lineWidth = 2.5; ctx.setLineDash([4, 5]); ctx.beginPath(); ctx.arc(P.x, P.y, 21, 0, TAU); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; }
  // Health bar under the spark.
  const hpF = Math.max(0, P.hp / R.st.maxHp);
  ctx.fillStyle = 'rgba(0,0,0,.65)'; ctx.fillRect(P.x - 17, P.y + 22, 34, 5); ctx.fillStyle = hpF > 0.35 ? '#5dff8b' : '#ff4f6e'; ctx.fillRect(P.x - 17, P.y + 22, 34 * hpF, 5);

  // Everything that glows.
  ctx.globalCompositeOperation = 'lighter';
  for (const w of R.weapons) if (w.id === 'orbit') {
    const r = w.r || 11, c = w.evo ? '#ffd84a' : WEAPONS.orbit.color;
    for (let i = 0; i < w.pts.length; i += 2) { const x = w.pts[i], y = w.pts[i + 1]; ctx.globalAlpha = 0.9; ctx.drawImage(glow(c), x - r * 2.6, y - r * 2.6, r * 5.2, r * 5.2); ctx.globalAlpha = 1; ctx.fillStyle = '#fff2c0'; ctx.beginPath(); ctx.arc(x, y, r * 0.55, 0, TAU); ctx.fill(); }
  }
  for (const w of R.weapons) if (w.id === 'prism' && w.L) {
    for (let i = 0; i < w.n; i++) {
      const a = w.ang + i * TAU / w.n, col = w.s.rainbow ? RAINBOW[(i + Math.floor(now * 3)) % RAINBOW.length] : WEAPONS.prism.color;
      ctx.save(); ctx.translate(P.x, P.y); ctx.rotate(a);
      const gr = ctx.createLinearGradient(0, -w.W, 0, w.W); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(0.5, col); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = 0.6; ctx.fillStyle = gr; ctx.fillRect(24, -w.W, w.L - 24, w.W * 2);
      ctx.globalAlpha = 0.7; ctx.fillStyle = '#ffffff'; ctx.fillRect(24, -w.W * 0.1, w.L - 24, w.W * 0.2);
      ctx.globalAlpha = 0.8; ctx.drawImage(glow(col), w.L - 18, -18, 36, 36);
      ctx.restore();
    }
  }
  for (const p of R.proj) {
    if (p.x < L || p.x > Rr || p.y < T || p.y > B) continue;
    if (p.kind === 'disc') {
      const r = p.r; ctx.globalAlpha = 0.75; ctx.drawImage(glow(p.c), p.x - r * 2.6, p.y - r * 2.6, r * 5.2, r * 5.2); ctx.globalAlpha = 1;
      ctx.save(); ctx.translate(p.x, p.y); ctx.rotate(now * 13 + p.ux * 3); ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(0, 0, r, -Math.PI / 2, Math.PI / 2); ctx.ellipse(0, 0, r * 0.42, r, 0, Math.PI / 2, -Math.PI / 2, true); ctx.closePath(); ctx.fill(); ctx.restore();
      continue;
    }
    const r = p.r; ctx.globalAlpha = 0.9; ctx.drawImage(glow(p.c), p.x - r * 3, p.y - r * 3, r * 6, r * 6);
    ctx.globalAlpha = 1; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(p.x, p.y, r * 0.55, 0, TAU); ctx.fill();
    if (hq && p.kind === 'bolt') { ctx.globalAlpha = 0.45; const v = Math.hypot(p.vx, p.vy) || 1; ctx.drawImage(glow(p.c), p.x - p.vx / v * r * 3 - r * 2, p.y - p.vy / v * r * 3 - r * 2, r * 4, r * 4); }
  }
  for (const f of R.fx) {
    const k = f.t / f.max; ctx.globalAlpha = Math.max(0, 1 - k);
    if (f.k === 'nova') { ctx.strokeStyle = f.c; ctx.lineWidth = 10 * (1 - k) + 2; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (0.3 + 0.7 * Math.sqrt(k)), 0, TAU); ctx.stroke(); ctx.globalAlpha *= 0.35; ctx.drawImage(glow(f.c), f.x - f.r, f.y - f.r, f.r * 2, f.r * 2); }
    else if (f.k === 'boom') { const r = f.r * (0.5 + k * 0.7); ctx.drawImage(glow(f.c), f.x - r * 1.4, f.y - r * 1.4, r * 2.8, r * 2.8); ctx.drawImage(glow('#fff2c0'), f.x - r * 0.6, f.y - r * 0.6, r * 1.2, r * 1.2); }
    else if (f.k === 'zap') {
      ctx.strokeStyle = f.c; ctx.lineWidth = f.w + 2; ctx.lineJoin = 'round'; ctx.beginPath();
      for (let i = 0; i < f.pts.length - 2; i += 2) { const x0 = f.pts[i], y0 = f.pts[i + 1], x1 = f.pts[i + 2], y1 = f.pts[i + 3]; ctx.moveTo(x0, y0); for (let j = 1; j < 5; j++) { const u = j / 5; ctx.lineTo(x0 + (x1 - x0) * u + (Math.random() - 0.5) * 18, y0 + (y1 - y0) * u + (Math.random() - 0.5) * 18); } ctx.lineTo(x1, y1); }
      ctx.stroke(); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = f.w * 0.5; ctx.stroke();
    } else if (f.k === 'lance') {
      ctx.save(); ctx.translate(f.x, f.y); ctx.rotate(Math.atan2(f.dy, f.dx)); const w = f.W * (1 - k * 0.6);
      const gr = ctx.createLinearGradient(0, -w, 0, w); gr.addColorStop(0, 'rgba(255,246,214,0)'); gr.addColorStop(0.5, f.c); gr.addColorStop(1, 'rgba(255,246,214,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, -w, f.L, w * 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, -w * 0.18, f.L, w * 0.36); ctx.restore();
    }
  }
  ctx.globalAlpha = 1;
  for (const z2 of R.zones) if (z2.k === 'meteor') { const f = z2.t / z2.max, x = z2.x - f * 160, y = z2.y - f * 360; ctx.drawImage(glow('#ff8a3d'), x - 22, y - 22, 44, 44); ctx.drawImage(glow('#fff2c0'), x - 8, y - 8, 16, 16); }
  for (const b of R.eproj) { ctx.drawImage(glow(b.ice ? '#59c8ff' : '#ff3d6e'), b.x - 16, b.y - 16, 32, 32); ctx.fillStyle = b.ice ? '#e6f9ff' : '#ffe0ea'; ctx.beginPath(); ctx.arc(b.x, b.y, 4, 0, TAU); ctx.fill(); }
  for (const p of R.parts) { ctx.globalAlpha = Math.min(1, p.t / 0.3); ctx.fillStyle = p.c; ctx.fillRect(p.x - p.s / 2, p.y - p.s / 2, p.s, p.s); }
  ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';

  // Night: darker towards the edges of the screen.
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const [fr0, fg0, fb0] = sd.fog, px = W / 2 + (P.x - camX) * z, py = H / 2 + (P.y - camY) * z;
  const vg = ctx.createRadialGradient(px, py, Math.min(W, H) * 0.22, px, py, Math.max(W, H) * 0.72);
  vg.addColorStop(0, `rgba(${fr0},${fg0},${fb0},0)`); vg.addColorStop(1, `rgba(${fr0},${fg0},${fb0},0.82)`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
  if (sd.snow) {
    ctx.fillStyle = 'rgba(236,246,255,.8)';
    const n = view.q >= 1 ? 110 : 60, ox = camX * z * 0.6, oy = camY * z * 0.6;
    for (let i = 0; i < n; i++) {
      const h1 = hash(i, 1), h2 = hash(i, 2), h3 = hash(i, 3), sz = 1 + h3 * 2.2;
      const x = ((h1 * W * 1.3 - ox + now * (14 + h2 * 22) + Math.sin(now * 0.9 + i) * 14) % W + W) % W;
      const y = ((h2 * H * 1.3 - oy + now * (36 + h3 * 44)) % H + H) % H;
      ctx.globalAlpha = 0.35 + h3 * 0.5; ctx.fillRect(x, y, sz, sz);
    }
    ctx.globalAlpha = 1;
  }

  // Damage numbers.
  if (o.nums) {
    ctx.textAlign = 'center'; ctx.lineJoin = 'round';
    for (const n of R.nums) {
      const sx = W / 2 + (n.x - camX) * z, sy = H / 2 + (n.y - camY) * z; if (sx < -40 || sx > W + 40 || sy < -40 || sy > H + 40) continue;
      ctx.globalAlpha = Math.min(1, n.t * 3); ctx.font = `900 ${n.crit ? 19 : 14}px ${FONT}`; ctx.lineWidth = 3.5; ctx.strokeStyle = 'rgba(0,0,0,.75)'; ctx.strokeText(n.v, sx, sy); ctx.fillStyle = n.crit ? '#ffd84a' : '#ffffff'; ctx.fillText(n.v, sx, sy);
    }
    ctx.globalAlpha = 1;
  }
  // Arrows to bosses and chests outside the screen.
  const arrow = (x, y, c) => {
    const sx = W / 2 + (x - camX) * z, sy = H / 2 + (y - camY) * z; if (sx > 0 && sx < W && sy > 0 && sy < H) return;
    const a = Math.atan2(sy - H / 2, sx - W / 2), m = 34, ex = Math.max(m, Math.min(W - m, W / 2 + Math.cos(a) * W)), ey = Math.max(m + 40, Math.min(H - m, H / 2 + Math.sin(a) * H));
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(a); ctx.fillStyle = c; ctx.strokeStyle = 'rgba(0,0,0,.6)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(14, 0); ctx.lineTo(-8, -10); ctx.lineTo(-3, 0); ctx.lineTo(-8, 10); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  };
  if (R.boss) arrow(R.boss.x, R.boss.y, '#ff4f86');
  for (const k of R.drops) if (k.k === 'chest') arrow(k.x, k.y, '#ffd84a');
  if (R.flash > 0) { ctx.globalAlpha = Math.min(0.8, R.flash * 2); ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
  if (o.joy) { const j = o.joy; ctx.globalAlpha = 0.35; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(j.x0, j.y0, 52, 0, TAU); ctx.stroke(); ctx.globalAlpha = 0.5; ctx.fillStyle = '#ffffff'; ctx.beginPath(); ctx.arc(j.x0 + j.dx * 52, j.y0 + j.dy * 52, 22, 0, TAU); ctx.fill(); ctx.globalAlpha = 1; }
}
const FONT = "'Segoe UI', system-ui, sans-serif";
const RAINBOW = ['#ff5a7a', '#ffb347', '#ffe96b', '#6bff8f', '#59d8ff', '#b98aff'];

// Icons for the HUD and menus are emoji; this draws a hero portrait for the hero cards.
export function heroIcon(id, size) {
  const c = mk(size), g = c.getContext('2d'), col = CHARS[id].color, s = size / 2;
  const gr = g.createRadialGradient(s, s, 0, s, s, s); gr.addColorStop(0, col); gr.addColorStop(1, col + '00'); g.fillStyle = gr; g.fillRect(0, 0, size, size);
  g.drawImage(core(col), s - size * 0.3, s - size * 0.3, size * 0.6, size * 0.6);
  g.fillStyle = '#2a1640'; for (const sx of [-1, 1]) { g.beginPath(); g.ellipse(s + sx * size * 0.08, s - size * 0.02, size * 0.035, size * 0.05, 0, 0, TAU); g.fill(); }
  return c.toDataURL();
}
