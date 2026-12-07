// ============================================================================
// HARRY POTTER — L'OMBRE DU PRINCE (fan game non officiel)
// Utilitaires communs. Adapté des helpers de Harbor Skirmish (OpenGame, Apache-2.0).
// ============================================================================
'use strict';

const TAU = Math.PI * 2;
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const angleDiff = (a, b) => { let d = (b - a) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };
const dampAngle = (a, b, k, dt) => a + angleDiff(a, b) * (1 - Math.exp(-k * dt));

// Générateur pseudo-aléatoire déterministe (issu de Harbor Skirmish).
function makeRng(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Palette imposée par la direction artistique.
const PAL = {
  black: 0x080A0C, slytherin: 0x163D32, emerald: 0x247A52, stone: 0x595651,
  silver: 0xA8ADB4, candle: 0xD9A441, moon: 0x637D9D, parchment: 0xD5C6A4,
};

// Petit bus d'événements.
class Emitter {
  constructor() { this._h = {}; }
  on(ev, fn) { (this._h[ev] || (this._h[ev] = [])).push(fn); return () => this.off(ev, fn); }
  off(ev, fn) { const a = this._h[ev]; if (!a) return; const i = a.indexOf(fn); if (i >= 0) a.splice(i, 1); }
  emit(ev, ...args) { const a = this._h[ev]; if (!a) return; for (const fn of a.slice()) { try { fn(...args); } catch (e) { console.error('[event ' + ev + ']', e); } } }
}

const nextFrame = () => new Promise(r => (typeof requestAnimationFrame === 'function' ? requestAnimationFrame(() => r()) : setTimeout(r, 0)));
const wait = (ms) => new Promise(r => setTimeout(r, ms));

function el(tag, attrs, ...kids) {
  const e = document.createElement(tag);
  if (attrs) for (const k in attrs) {
    if (k === 'class') e.className = attrs[k];
    else if (k === 'style') e.style.cssText = attrs[k];
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), attrs[k]);
    else if (k === 'html') e.innerHTML = attrs[k];
    else e.setAttribute(k, attrs[k]);
  }
  for (const k of kids) if (k != null) { if (typeof k === 'string' && k.indexOf('<') >= 0) e.insertAdjacentHTML('beforeend', k); else e.appendChild(typeof k === 'string' ? document.createTextNode(k) : k); }
  return e;
}
const $ = (s) => /^#[\w-]+$/.test(s) ? document.getElementById(s.slice(1)) : /[#.\[ ]/.test(s) ? document.querySelector(s) : document.getElementById(s);
const fmtTime = (t) => { t = Math.floor(t); const h = Math.floor(t / 3600), m = Math.floor(t / 60) % 60; return (h ? h + ' h ' : '') + m + ' min'; };
const fmt = (n) => Math.round(n).toLocaleString('fr-FR');
