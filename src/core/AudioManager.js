// ============================================================================
// Audio entièrement procédural (Web Audio) : aucun fichier sonore externe.
// Ambiances (gouttes des cachots, vent de la tour, feu), bruitages, sorts,
// musique gothique générative qui s'intensifie en combat, voix de synthèse
// facultatives (fr-FR) via l'API speechSynthesis du navigateur.
// ============================================================================
'use strict';

class AudioManager {
  constructor(game) {
    this.g = game; this.ctx = null; this.combat = 0; this.combatTarget = 0; this.musicMode = 'none'; this.nextBeat = 0; this.chordI = 0; this.beat = 0; this.ambT = 0; this.zoneKind = 'dungeon';
    const unlock = () => { this.init(); }; addEventListener('pointerdown', unlock); addEventListener('keydown', unlock);
  }
  init() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; }
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    try { this.ctx = new AC(); } catch (e) { return; }
    const c = this.ctx;
    this.master = c.createGain(); this.comp = c.createDynamicsCompressor(); this.master.connect(this.comp); this.comp.connect(c.destination);
    this.musicG = c.createGain(); this.musicG.connect(this.master); this.sfx = c.createGain(); this.sfx.connect(this.master);
    this.combatBus = c.createGain(); this.combatBus.gain.value = 0; this.combatBus.connect(this.musicG);
    this.padBus = c.createGain(); this.padBus.gain.value = 0.9; this.padBus.connect(this.musicG);
    this.verb = c.createConvolver(); this.verb.buffer = this.impulse(2.8); this.verbOut = c.createGain(); this.verbOut.gain.value = 0.45; this.verb.connect(this.verbOut); this.verbOut.connect(this.master);
    const len = c.sampleRate * 2; this.noiseBuf = c.createBuffer(1, len, c.sampleRate); const d = this.noiseBuf.getChannelData(0); for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    // vent (boucle filtrée modulée)
    this.wind = c.createBufferSource(); this.wind.buffer = this.noiseBuf; this.wind.loop = true; this.windF = c.createBiquadFilter(); this.windF.type = 'bandpass'; this.windF.frequency.value = 400; this.windF.Q.value = 0.6; this.windG = c.createGain(); this.windG.gain.value = 0;
    this.wind.connect(this.windF); this.windF.connect(this.windG); this.windG.connect(this.sfx); this.wind.start();
    // feu (crépitement grave)
    this.fire = c.createBufferSource(); this.fire.buffer = this.noiseBuf; this.fire.loop = true; this.fireF = c.createBiquadFilter(); this.fireF.type = 'lowpass'; this.fireF.frequency.value = 700; this.fireG = c.createGain(); this.fireG.gain.value = 0;
    this.fire.connect(this.fireF); this.fireF.connect(this.fireG); this.fireG.connect(this.sfx); this.fire.start();
    this.setVolumes(this.g.settings); this.music(this.musicMode === 'none' ? (this.g.mode === 'menu' ? 'menu' : 'explore') : this.musicMode, true);
  }
  impulse(sec) { const c = this.ctx, n = c.sampleRate * sec, b = c.createBuffer(2, n, c.sampleRate); for (let ch = 0; ch < 2; ch++) { const d = b.getChannelData(ch); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 3.2); } return b; }
  setVolumes(S) { if (!this.ctx) return; const t = this.ctx.currentTime; this.master.gain.setTargetAtTime(S.volMaster, t, 0.05); this.musicG.gain.setTargetAtTime(S.volMusic * (this.ducked ? 0.35 : 1), t, 0.1); this.sfx.gain.setTargetAtTime(S.volSfx, t, 0.05); }
  duck(on) { this.ducked = on; this.setVolumes(this.g.settings); }
  // ---------- primitives ----------
  spatial(pos) {
    if (!pos) return { vol: 1, pan: 0 }; const P = this.g.player.pos; const dx = pos.x - P.x, dz = pos.z - P.z, dy = (pos.y || P.y) - P.y; const d = Math.hypot(dx, dy, dz);
    const yaw = this.g.player.yaw; const rx = Math.cos(yaw), rz = -Math.sin(yaw); const pan = clamp((dx * rx + dz * rz) / (d + 1), -0.8, 0.8);
    return { vol: 1 / (1 + d / 7), pan, far: d > 60 };
  }
  out(node, pos, verb) {
    const c = this.ctx; const s = this.spatial(pos); const g = c.createGain(); g.gain.value = s.vol; const p = c.createStereoPanner ? c.createStereoPanner() : null;
    node.connect(g); if (p) { p.pan.value = s.pan; g.connect(p); p.connect(this.sfx); if (verb) { const v = c.createGain(); v.gain.value = verb; p.connect(v); v.connect(this.verb); } } else g.connect(this.sfx);
    return s;
  }
  tone(f, dur, o) {
    if (!this.ctx) return; o = o || {}; const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const osc = c.createOscillator(); osc.type = o.type || 'sine'; osc.frequency.setValueAtTime(f, t); if (o.slide) osc.frequency.exponentialRampToValueAtTime(Math.max(20, o.slide), t + dur);
    if (o.detune) osc.detune.value = o.detune;
    const g = c.createGain(); const v = o.vol || 0.2; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.01)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    let n = osc; if (o.filter) { const f2 = c.createBiquadFilter(); f2.type = o.filterType || 'lowpass'; f2.frequency.value = o.filter; f2.Q.value = o.q || 1; osc.connect(f2); n = f2; }
    n.connect(g); if (o.bus) g.connect(o.bus); else this.out(g, o.pos, o.verb);
    osc.start(t); osc.stop(t + dur + 0.05);
  }
  noise(dur, o) {
    if (!this.ctx) return; o = o || {}; const c = this.ctx, t = c.currentTime + (o.delay || 0);
    const src = c.createBufferSource(); src.buffer = this.noiseBuf; src.playbackRate.value = o.rate || 1;
    const f = c.createBiquadFilter(); f.type = o.type || 'bandpass'; f.frequency.setValueAtTime(o.freq || 1000, t); if (o.slide) f.frequency.exponentialRampToValueAtTime(o.slide, t + dur); f.Q.value = o.q || 1;
    const g = c.createGain(); const v = o.vol || 0.2; g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + (o.attack || 0.005)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); if (o.bus) g.connect(o.bus); else this.out(g, o.pos, o.verb);
    src.start(t, Math.random() * 1.5); src.stop(t + dur + 0.05);
  }
  // ---------- bruitages ----------
  step(k, crouch) { const v = (crouch ? 0.04 : 0.09) * k; this.noise(0.09, { freq: 900 + Math.random() * 500, q: 1.2, vol: v, type: 'bandpass', verb: 0.25 }); this.noise(0.05, { freq: 180, type: 'lowpass', vol: v * 0.8 }); }
  jump() { this.noise(0.18, { freq: 600, slide: 1400, vol: 0.05 }); }
  land(k) { this.noise(0.16, { freq: 200, type: 'lowpass', vol: 0.15 * k, verb: 0.3 }); }
  dodge() { this.noise(0.3, { freq: 500, slide: 2200, q: 0.7, vol: 0.1 }); }
  whoosh(pos) { this.noise(0.6, { freq: 300, slide: 1800, q: 0.6, vol: 0.16, pos, attack: 0.1, verb: 0.4 }); this.noise(0.8, { freq: 120, type: 'lowpass', vol: 0.12, pos, attack: 0.2 }); }
  door(open) { this.tone(open ? 140 : 110, 0.7, { type: 'sawtooth', slide: open ? 90 : 70, vol: 0.05, filter: 600, verb: 0.4 }); this.noise(0.25, { freq: 160, type: 'lowpass', vol: 0.2, delay: 0.6, verb: 0.5 }); }
  locked() { this.tone(220, 0.12, { type: 'square', vol: 0.04, filter: 1200 }); this.noise(0.1, { freq: 2500, vol: 0.05 }); }
  grind(d) { this.noise(d || 2, { freq: 140, q: 0.8, vol: 0.22, attack: 0.2, rate: 0.5, verb: 0.6 }); this.noise(d || 2, { freq: 900, q: 3, vol: 0.03, attack: 0.3, rate: 0.6 }); }
  click() { this.tone(1800, 0.05, { type: 'triangle', vol: 0.05 }); }
  ui() { this.tone(900, 0.06, { type: 'triangle', vol: 0.04 }); }
  pickup() { [880, 1175, 1568].forEach((f, i) => this.tone(f, 0.35, { delay: i * 0.06, vol: 0.06, verb: 0.5 })); }
  whisper() { for (let i = 0; i < 3; i++) this.noise(0.5, { freq: 1500 + i * 700, slide: 900 + i * 500, q: 8, vol: 0.06, delay: i * 0.12, attack: 0.1, verb: 0.8 }); }
  secret() { [293.7, 349.2, 440, 523.3].forEach((f, i) => this.tone(f, 2.2, { delay: i * 0.12, vol: 0.06, type: 'triangle', attack: 0.05, verb: 0.9 })); }
  sting(kind) { [73.4, 110, 146.8, 174.6].forEach(f => this.tone(f, 4, { type: 'sawtooth', vol: 0.05, filter: 500, attack: 0.6, verb: 1, detune: (Math.random() - 0.5) * 12 })); this.noise(3, { freq: 80, type: 'lowpass', vol: 0.12, attack: 0.5 }); }
  lumos(on) { this.tone(on ? 1320 : 660, 0.4, { vol: 0.06, slide: on ? 1760 : 440, verb: 0.6 }); }
  brew() { for (let i = 0; i < 6; i++) this.tone(200 + Math.random() * 300, 0.12, { delay: i * 0.09, vol: 0.05, slide: 600, type: 'sine' }); }
  drink() { for (let i = 0; i < 4; i++) this.tone(320 - i * 30, 0.1, { delay: i * 0.13, vol: 0.06, slide: 180, type: 'sine', filter: 900 }); }
  hurt() { this.noise(0.25, { freq: 220, type: 'lowpass', vol: 0.25 }); this.tone(90, 0.25, { type: 'sine', vol: 0.15 }); }
  swing() { this.noise(0.25, { freq: 400, slide: 1600, q: 0.8, vol: 0.12 }); }
  windup(pos) { this.tone(110, 0.6, { type: 'sawtooth', slide: 330, vol: 0.06, filter: 900, pos }); }
  alert(pos) { this.tone(196, 0.35, { type: 'sawtooth', vol: 0.06, filter: 1100, pos }); this.tone(277, 0.35, { type: 'sawtooth', vol: 0.05, filter: 1100, delay: 0.06, pos }); }
  defeat(pos) { this.tone(330, 0.8, { slide: 110, vol: 0.07, type: 'triangle', pos, verb: 0.6 }); this.noise(0.4, { freq: 300, type: 'lowpass', vol: 0.15, pos }); }
  levelUp() { [392, 523.3, 659.3, 784].forEach((f, i) => this.tone(f, 0.7, { delay: i * 0.08, vol: 0.07, type: 'triangle', verb: 0.8 })); }
  quest() { [293.7, 370, 440].forEach((f, i) => this.tone(f, 1.2, { delay: i * 0.1, vol: 0.06, type: 'triangle', verb: 0.8 })); }
  questDone() { [293.7, 349.2, 440, 587.3, 698.5].forEach((f, i) => this.tone(f, 1.6, { delay: i * 0.09, vol: 0.06, type: 'triangle', verb: 0.9 })); }
  objective() { this.tone(587.3, 0.5, { vol: 0.05, type: 'triangle', verb: 0.6 }); this.tone(880, 0.6, { vol: 0.05, type: 'triangle', delay: 0.1, verb: 0.6 }); }
  legilimens() { [220, 233, 330, 349].forEach(f => this.tone(f, 2, { vol: 0.04, attack: 0.3, verb: 1, detune: (Math.random() - 0.5) * 30 })); }
  shield(on) {
    if (!this.ctx) return; const c = this.ctx;
    if (on && !this.shieldOsc) { const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = 196; const o2 = c.createOscillator(); o2.frequency.value = 199; const g = c.createGain(); g.gain.value = 0.0001; g.gain.exponentialRampToValueAtTime(0.05, c.currentTime + 0.1); o.connect(g); o2.connect(g); g.connect(this.sfx); o.start(); o2.start(); this.shieldOsc = [o, o2, g]; this.tone(660, 0.3, { vol: 0.06, slide: 990 }); }
    if (!on && this.shieldOsc) { const [o, o2, g] = this.shieldOsc; g.gain.setTargetAtTime(0.0001, c.currentTime, 0.05); o.stop(c.currentTime + 0.3); o2.stop(c.currentTime + 0.3); this.shieldOsc = null; }
  }
  block(pos) { this.tone(520, 0.25, { vol: 0.08, slide: 300, type: 'triangle', pos, verb: 0.5 }); this.noise(0.15, { freq: 1200, vol: 0.06, pos }); }
  reflect() { this.tone(1046, 0.5, { vol: 0.09, slide: 2093, type: 'triangle', verb: 0.8 }); this.tone(1568, 0.5, { vol: 0.05, delay: 0.05, verb: 0.8 }); }
  cast(spell, pos) {
    const C = { stupefy: [880, 440, 'sawtooth'], expelliarmus: [660, 1320, 'square'], sectumsempra: [1600, 2400, 'sawtooth'], endoloris: [140, 70, 'sawtooth'], imperium: [330, 495, 'sine'], avada: [90, 45, 'sawtooth'], legilimens: [440, 880, 'sine'], jinx: [700, 350, 'square'], stone: [200, 120, 'square'], arcane: [520, 1040, 'triangle'], dark: [180, 90, 'sawtooth'], fire: [150, 300, 'sawtooth'] };
    const c = C[spell] || [600, 300, 'sine'];
    this.tone(c[0], 0.3, { slide: c[1], type: c[2], vol: spell === 'avada' ? 0.14 : 0.06, filter: 2400, pos, verb: 0.4 });
    this.noise(0.25, { freq: spell === 'avada' ? 300 : 2000, slide: 600, vol: spell === 'avada' ? 0.2 : 0.07, pos });
    if (spell === 'avada') this.tone(1800, 0.9, { slide: 1500, vol: 0.04, type: 'sine', verb: 0.8 });
  }
  impact(spell, pos) { this.noise(spell === 'avada' ? 0.9 : 0.3, { freq: spell === 'avada' ? 140 : 700, type: 'lowpass', vol: spell === 'avada' ? 0.35 : 0.14, pos, verb: 0.5 }); this.tone(spell === 'avada' ? 60 : 180, 0.3, { vol: 0.08, slide: 50, pos }); }
  zone(id) {
    const W = this.g.world.zones[id]; if (!W) return;
    this.zoneKind = ['astroTower', 'exterior'].includes(id) ? 'wind' : ['greathall', 'office', 'entrance'].includes(id) ? 'hall' : ['library', 'grandstair', 'c7', 'ror', 'trophy', 'gargoyle', 'astroConn'].includes(id) ? 'castle' : 'dungeon';
  }
  // ---------- voix ----------
  say(who, text, isSnape) {
    const S = this.g.settings; if (!S.voices || !window.speechSynthesis || !text) return;
    try {
      speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(text.replace(/[«»()]/g, '')); u.lang = 'fr-FR';
      const voices = speechSynthesis.getVoices().filter(v => /^fr/i.test(v.lang)); if (voices.length) u.voice = voices[0];
      const P = { 'Severus Rogue': [0.6, 0.92], 'Lord Voldemort': [0.35, 0.85], 'Rubeus Hagrid': [0.5, 0.95], 'Albus Dumbledore': [0.75, 0.9], 'Bellatrix Lestrange': [1.35, 1.1], 'Minerva McGonagall': [1.15, 1.0], 'Hermione Granger': [1.4, 1.1], 'Ginny Weasley': [1.45, 1.05], 'Harry Potter': [1.1, 1.05], 'Ron Weasley': [1.0, 1.08], 'Drago Malefoy': [1.05, 1.1] };
      const p = P[who] || [isSnape ? 0.6 : 1, 1]; u.pitch = p[0]; u.rate = p[1]; u.volume = clamp(S.volMaster * 0.9, 0, 1); speechSynthesis.speak(u);
    } catch (e) {}
  }
  stopVoice() { try { window.speechSynthesis && speechSynthesis.cancel(); } catch (e) {} }
  // ---------- musique générative ----------
  music(mode, force) { if (mode === this.musicMode && !force) return; this.musicMode = mode; if (this.ctx) this.nextBeat = this.ctx.currentTime + 0.1; }
  setCombat(k) { this.combatTarget = k; }
  update(dt) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime;
    this.combat = damp(this.combat, this.combatTarget, this.combatTarget > this.combat ? 3 : 0.4, dt);
    this.combatBus.gain.setTargetAtTime(clamp(this.combat, 0, 1.4) * 0.9, t, 0.1); this.padBus.gain.setTargetAtTime(0.9 - clamp(this.combat, 0, 1) * 0.3, t, 0.2);
    // ambiance
    const play = this.g.mode !== 'menu';
    this.windG.gain.setTargetAtTime(play && this.zoneKind === 'wind' ? 0.18 : play && this.zoneKind === 'castle' ? 0.025 : 0.0, t, 0.5); this.windF.frequency.setTargetAtTime(300 + 250 * Math.sin(t * 0.3) + 150 * Math.sin(t * 1.1), t, 0.2);
    this.fireG.gain.setTargetAtTime(play && this.zoneKind === 'hall' ? 0.025 + Math.random() * 0.02 : 0.004, t, 0.05);
    this.ambT -= dt; if (this.ambT <= 0 && play) { this.ambT = 0.6 + Math.random() * 2.5; if (this.zoneKind === 'dungeon') this.tone(1200 + Math.random() * 1400, 0.25, { slide: 500 + Math.random() * 400, vol: 0.025, verb: 1.2, bus: this.sfx }); if (this.zoneKind === 'hall' && Math.random() < 0.5) this.noise(0.05, { freq: 3000, vol: 0.03, bus: this.sfx }); }
    // séquenceur
    if (this.musicMode === 'none') return;
    const bpm = this.musicMode === 'menu' ? 50 : 64 + this.combat * 26; const beatLen = 60 / bpm;
    while (this.nextBeat < t + 0.2) {
      const bt = this.nextBeat; const b = this.beat++;
      const prog = [[62, 65, 69], [58, 62, 65], [55, 58, 62], [57, 61, 64], [62, 65, 69], [60, 64, 67], [58, 62, 65], [57, 61, 64]];
      const mf = n => 440 * Math.pow(2, (n - 69) / 12);
      if (b % 8 === 0 && this.musicMode !== 'defeat') {
        const ch = prog[this.chordI++ % prog.length]; const dur = beatLen * 8.5;
        for (const n of ch) for (const [mul, v] of [[0.5, 0.05], [1, 0.035], [2, 0.012]]) this.padNote(mf(n) * mul, bt, dur, v);
        this.padNote(mf(ch[0] - 24), bt, dur, 0.06, 'triangle');
        if (this.musicMode === 'menu' || Math.random() < 0.6) { const mel = ch[Math.floor(Math.random() * 3)] + 12; for (let k = 0; k < 3; k++) if (Math.random() < 0.7) this.padNote(mf(mel + [0, 2, -2, 3][Math.floor(Math.random() * 4)]), bt + beatLen * (2 + k * 2), beatLen * 2.2, 0.02, 'sine'); }
      }
      if (this.musicMode === 'defeat' && b % 16 === 0) for (const n of [50, 53, 57]) this.padNote(mf(n), bt, beatLen * 16, 0.05);
      // couche de combat : ostinato grave et timbales
      if (this.combat > 0.02 && this.musicMode !== 'menu') {
        const root = prog[(this.chordI + 7) % prog.length][0] - 24; const pat = [0, 0, 12, 0, 7, 0, 12, 10];
        this.combatNote(mf(root + pat[b % 8]), bt, beatLen * 0.45, 0.09);
        if (b % 2 === 0) this.drum(bt, b % 8 === 0 ? 0.35 : 0.18);
        if (b % 4 === 3) this.combatNote(mf(root + 24 + pat[(b + 3) % 8]), bt, beatLen * 0.3, 0.03, 'square');
      }
      this.nextBeat += beatLen;
    }
  }
  padNote(f, t, dur, v, type) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type || 'sawtooth'; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 10;
    const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.value = 900; const g = c.createGain(); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + dur * 0.3); g.gain.linearRampToValueAtTime(0.0001, t + dur);
    o.connect(fl); fl.connect(g); g.connect(this.padBus); const s = c.createGain(); s.gain.value = 0.5; g.connect(s); s.connect(this.verb); o.start(t); o.stop(t + dur + 0.1);
  }
  combatNote(f, t, dur, v, type) {
    const c = this.ctx; const o = c.createOscillator(); o.type = type || 'sawtooth'; o.frequency.value = f; const fl = c.createBiquadFilter(); fl.type = 'lowpass'; fl.frequency.setValueAtTime(1600, t); fl.frequency.exponentialRampToValueAtTime(300, t + dur);
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); o.connect(fl); fl.connect(g); g.connect(this.combatBus); o.start(t); o.stop(t + dur + 0.05);
  }
  drum(t, v) {
    const c = this.ctx; const o = c.createOscillator(); o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.35); const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.5);
    o.connect(g); g.connect(this.combatBus); const s = c.createGain(); s.gain.value = 0.6; g.connect(s); s.connect(this.verb); o.start(t); o.stop(t + 0.55);
  }
}
