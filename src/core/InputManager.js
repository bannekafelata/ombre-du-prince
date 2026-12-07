// ============================================================================
// Entrées clavier / souris. Inspiré de l'objet Input de Harbor Skirmish.
// Les déplacements utilisent la POSITION physique des touches (event.code) :
// ZQSD sur AZERTY et WASD sur QWERTY fonctionnent donc sans réglage.
// Les touches mnémoniques (E, V, F, L, M, I, J, H…) sont reconnues par la lettre
// produite (event.key), ce qui garantit que « M » ouvre la carte sur les deux claviers.
// ============================================================================
'use strict';

const DEFAULT_BINDINGS = {
  forward: ['code:KeyW', 'code:ArrowUp'],
  back: ['code:KeyS', 'code:ArrowDown'],
  left: ['code:KeyA', 'code:ArrowLeft'],
  right: ['code:KeyD', 'code:ArrowRight'],
  run: ['code:ShiftLeft', 'code:ShiftRight'],
  jump: ['code:Space'],
  dodge: ['code:ControlLeft', 'code:ControlRight', 'key:c'],
  interact: ['key:e'],
  camera: ['key:v'],
  smoke: ['key:f'],
  lumos: ['key:l'],
  map: ['key:m'],
  inventory: ['key:i'],
  journal: ['key:j'],
  grimoire: ['code:Tab'],
  potion: ['key:h'],
  lock: ['key:t'],
  skills: ['key:k'],
  pause: ['code:Escape', 'key:p'],
};
const ACTION_LABELS = {
  forward: 'Avancer', back: 'Reculer', left: 'Aller à gauche', right: 'Aller à droite', run: 'Courir', jump: 'Sauter',
  dodge: 'Esquiver / s\'accroupir', interact: 'Interagir', camera: 'Changer de caméra', smoke: 'Vol en fumée noire',
  lumos: 'Lumos', map: 'Carte de Poudlard', inventory: 'Inventaire et potions', journal: 'Journal des missions',
  grimoire: 'Grimoire', potion: 'Potion de soin', lock: 'Verrouiller une cible', skills: 'Compétences', pause: 'Pause',
};

const Input = {
  bindings: JSON.parse(JSON.stringify(DEFAULT_BINDINGS)),
  layout: 'azerty',
  codes: new Set(), keys: new Set(),
  pressedActions: new Set(),
  mouseDX: 0, mouseDY: 0, wheel: 0,
  fire: false, firePressed: false, shield: false, lockPressed: false,
  hotbarPressed: -1,
  locked: false, enabled: true, uiCapture: null,
  sensitivity: 1, invertY: false,
  _canvas: null,

  init(canvas) {
    this._canvas = canvas;
    const matchAction = (e) => {
      const out = [];
      const k = (e.key || '').toLowerCase();
      for (const a in this.bindings) {
        for (const b of this.bindings[a]) {
          if ((b.startsWith('code:') && b.slice(5) === e.code) || (b.startsWith('key:') && b.slice(4) === k)) { out.push(a); break; }
        }
      }
      return out;
    };
    this.matchAction = matchAction;
    addEventListener('keydown', (e) => {
      if (this.uiCapture) { e.preventDefault(); this.uiCapture(e); return; }
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      const acts = matchAction(e);
      if (e.code === 'Tab' || e.code === 'Space' || e.code.startsWith('Arrow') || (e.ctrlKey && (e.code === 'KeyW' || e.code === 'KeyS' || e.code === 'KeyD'))) e.preventDefault();
      if (acts.length) e.preventDefault();
      this.codes.add(e.code); this.keys.add((e.key || '').toLowerCase());
      if (e.repeat) return;
      for (const a of acts) this.pressedActions.add(a);
      if (/^Digit[1-9]$/.test(e.code)) this.hotbarPressed = +e.code.slice(5) - 1;
      else if (/^Numpad[1-9]$/.test(e.code)) this.hotbarPressed = +e.code.slice(6) - 1;
      if (this.onKey) this.onKey(e, acts);
    });
    addEventListener('keyup', (e) => { this.codes.delete(e.code); this.keys.delete((e.key || '').toLowerCase()); });
    addEventListener('blur', () => this.clear());
    canvas.addEventListener('mousedown', (e) => {
      if (!this.enabled) return;
      if (e.button === 0) { this.fire = true; this.firePressed = true; }
      if (e.button === 2) this.shield = true;
      if (e.button === 1) { this.lockPressed = true; e.preventDefault(); }
      if (this.onCanvasClick) this.onCanvasClick(e);
    });
    addEventListener('mouseup', (e) => { if (e.button === 0) this.fire = false; if (e.button === 2) this.shield = false; });
    addEventListener('contextmenu', (e) => { if (e.target === canvas || this.locked) e.preventDefault(); });
    addEventListener('mousemove', (e) => {
      if (!this.locked) return;
      this.mouseDX += e.movementX * this.sensitivity;
      this.mouseDY += e.movementY * this.sensitivity * (this.invertY ? -1 : 1);
    });
    addEventListener('wheel', (e) => { if (this.locked) { this.wheel += Math.sign(e.deltaY); } }, { passive: true });
    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === canvas;
      if (!this.locked) { this.fire = false; this.shield = false; }
      if (this.onLockChange) this.onLockChange(this.locked);
    });
  },
  requestLock() { try { const p = this._canvas.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch (e) {} },
  releaseLock() { if (document.pointerLockElement) document.exitPointerLock(); },
  down(action) {
    const bs = this.bindings[action]; if (!bs) return false;
    for (const b of bs) {
      if (b.startsWith('code:') && this.codes.has(b.slice(5))) return true;
      if (b.startsWith('key:') && this.keys.has(b.slice(4))) return true;
    }
    return false;
  },
  pressed(action) { if (this.pressedActions.has(action)) { this.pressedActions.delete(action); return true; } return false; },
  endFrame() { this.pressedActions.clear(); this.firePressed = false; this.lockPressed = false; this.hotbarPressed = -1; this.wheel = 0; },
  clear() { this.codes.clear(); this.keys.clear(); this.pressedActions.clear(); this.fire = false; this.shield = false; this.mouseDX = 0; this.mouseDY = 0; },
  labelFor(action) {
    const b = (this.bindings[action] || [])[0]; if (!b) return '—';
    return Input.bindingLabel(b);
  },
  bindingLabel(b) {
    const v = b.split(':')[1];
    if (b.startsWith('key:')) return v.toUpperCase();
    const az = { KeyW: 'Z', KeyA: 'Q', KeyQ: 'A', KeyZ: 'W', Semicolon: 'M', KeyM: ',' };
    if (this.layout === 'azerty' && az[v]) return az[v];
    const names = { Space: 'Espace', ShiftLeft: 'Maj', ShiftRight: 'Maj', ControlLeft: 'Ctrl', ControlRight: 'Ctrl', Tab: 'Tab', Escape: 'Échap',
      ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→', Enter: 'Entrée', AltLeft: 'Alt' };
    if (names[v]) return names[v];
    if (v.startsWith('Key')) return v.slice(3);
    if (v.startsWith('Digit')) return v.slice(5);
    return v;
  },
  rebind(action, binding) { this.bindings[action] = [binding]; },
  resetBindings() { this.bindings = JSON.parse(JSON.stringify(DEFAULT_BINDINGS)); },
  async detectLayout() {
    try {
      if (navigator.keyboard && navigator.keyboard.getLayoutMap) {
        const m = await navigator.keyboard.getLayoutMap();
        const k = m.get('KeyQ'); if (k) this.layout = (k === 'a') ? 'azerty' : 'qwerty';
      }
    } catch (e) {}
    return this.layout;
  },
};
