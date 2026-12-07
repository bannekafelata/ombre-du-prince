// ============================================================================
// Cinématiques en temps réel dans le moteur : plans de caméra interpolés,
// bandes noires, sous-titres, effets. Toutes passables (Échap, Espace, E).
// Également : caméra animée du menu principal (Grande Salle).
// ============================================================================
'use strict';

class Cinematics {
  constructor(game) {
    this.g = game; this.cam = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, 0.05, 2000);
    this.active = null; this.queue = []; this.menuT = 0; this._a = new THREE.Vector3(); this._b = new THREE.Vector3();
  }
  static makeDarkMark() {
    const c = TexGen.canvas(512), x = c.getContext('2d');
    x.translate(256, 230); x.shadowColor = '#3dff8a'; x.shadowBlur = 30; x.fillStyle = 'rgba(70,255,140,0.9)'; x.strokeStyle = 'rgba(160,255,200,0.95)';
    // crâne stylisé original : dôme, orbites, mâchoire
    x.beginPath(); x.ellipse(0, -30, 92, 100, 0, Math.PI * 0.95, Math.PI * 2.05); x.quadraticCurveTo(80, 70, 45, 85); x.lineTo(-45, 85); x.quadraticCurveTo(-80, 70, -90, -10); x.fill();
    x.globalCompositeOperation = 'destination-out'; x.shadowBlur = 0;
    x.beginPath(); x.ellipse(-36, -20, 24, 28, 0.25, 0, TAU); x.fill(); x.beginPath(); x.ellipse(36, -20, 24, 28, -0.25, 0, TAU); x.fill();
    x.beginPath(); x.moveTo(0, 10); x.lineTo(-10, 34); x.lineTo(10, 34); x.fill();
    for (let i = -3; i <= 3; i++) x.fillRect(i * 12 - 4, 62, 8, 20);
    x.globalCompositeOperation = 'source-over'; x.shadowBlur = 25; x.lineWidth = 16; x.lineCap = 'round';
    // serpent qui s'échappe de la mâchoire
    x.beginPath(); x.moveTo(0, 80); x.bezierCurveTo(70, 130, -80, 170, 10, 215); x.bezierCurveTo(60, 240, 40, 270, -10, 262); x.stroke();
    x.beginPath(); x.ellipse(-18, 258, 16, 10, 0.4, 0, TAU); x.fill();
    const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: tex, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide, fog: false }));
    m.renderOrder = 5; return m;
  }
  script(name) {
    const g = this.g, W = g.world, P = g.player; const pp = () => [P.pos.x, P.pos.y, P.pos.z];
    const v = (a) => typeof a === 'function' ? a() : a;
    switch (name) {
      case 'intro': return [
        { p: [-20, 70, 60], p2: [10, 58, 34], l: [62, 32, -62], d: 6, fog: 0.004, who: '', text: 'Poudlard, cette nuit-là. Le château dort… ou fait semblant.', fx: () => { g.darkMark.visible = true; g.darkMark.position.set(66, 62, -92); g.darkMark.scale.setScalar(1); g.audio.sting('dark'); } },
        { p: [36, 46, -20], p2: [44, 50, -32], l: [66, 62, -92], d: 5, fog: 0.004, who: '', text: 'Au-dessus des tours, une marque verte que personne ne devait plus jamais revoir.' },
        { p: [-23.6, 1.75, 2.4], p2: [-24.2, 1.7, 2.0], l: [-26.2, 1.55, 1.2], d: 4.5, who: 'snape', text: 'Elle brûle. Il m’appelle.', fx: () => { P.model.play('interact', 1.2); g.audio.say('Severus Rogue', 'Elle brûle. Il m’appelle.', true); } },
        { p: [-21.5, 2.6, 4.5], p2: [-22.5, 2.4, 3.8], l: [-26, 1.2, 0], d: 5, who: '', text: 'Severus Rogue, maître des potions. Ce soir, il cesse de jouer double jeu. Prenez votre baguette sur le bureau.' },
      ];
      case 'secret': return [{ p: [-23.2, 1.8, -2.6], p2: [-23.8, 1.7, -3.0], l: [-25.2, 1.4, -5.6], d: 2.6, who: '', text: 'Un déclic. La bibliothèque pivote sur des gonds invisibles : le passage du Prince.' }];
      case 'cabinet': { const c = W.named.cabinet.pos; return [
        { p: [c.x + 5, c.y + 2.2, c.z + 3.5], p2: [c.x + 3.5, c.y + 1.8, c.z + 2.5], l: [c.x, c.y + 1.4, c.z], d: 3.5, who: '', text: 'Les fragments reprennent leur place. L’armoire tremble, craque… puis se tait.', fx: () => { g.fx.spark(c.x, c.y + 1.5, c.z, 0xd9a441, 80, 3, 1, 0.1); g.audio.grind(2); } },
        { p: [c.x + 4, c.y + 1.7, c.z - 2.5], p2: [c.x + 3, c.y + 1.6, c.z - 1.5], l: [c.x, c.y + 1.2, c.z], d: 4, who: '', text: 'Quelque part à Londres, sa jumelle vient de s’ouvrir. Une silhouette sort de l’armoire dans un tourbillon de fumée.', fx: () => { for (let i = 0; i < 5; i++) g.fx.mist(c.x + 1.5, c.y + 0.4 + i * 0.4, c.z, 0x050505, 16, 1.2); g.audio.whoosh(); g.audio.sting('dark'); } },
      ]; }
      case 'voldemort': return [
        { p: [46, -3.4, 30], p2: [46, -2.8, 33.5], l: [46, -3.2, 46], d: 4.5, who: '', text: 'Sous les cachots, au-delà d’un gouffre sans fond, le Seigneur des Ténèbres vous attend.', fx: () => g.audio.sting('dark') },
        { p: [43, -4.2, 43], p2: [44.5, -4.0, 43.6], l: [46, -3.1, 46], d: 3.5, who: 'voldemort', text: 'Approche, Severus. Incline-toi au bord du gouffre.', fx: () => g.audio.say('Lord Voldemort', 'Approche, Severus.') },
      ];
      case 'smoke': return [
        { p: () => [P.pos.x + 3, P.pos.y + 1.6, P.pos.z + 2.5], p2: () => [P.pos.x - 2.5, P.pos.y + 2.2, P.pos.z + 3], l: () => [P.pos.x, P.pos.y + 1.1, P.pos.z], d: 4.5, who: '', text: 'La magie du Maître s’insinue en vous. Votre corps se dissout en fumée noire… puis se reforme.', each: (dt) => { for (let i = 0; i < 3; i++) g.fx.smoke(P.pos.x + (Math.random() - 0.5), P.pos.y + Math.random() * 2, P.pos.z + (Math.random() - 0.5), 0, 0.8, 0, 1.2, 0.7); }, fx: () => { g.audio.whoosh(); P.model.play('castBig', 1.5); } },
        { p: () => [P.pos.x + 2, P.pos.y + 1.7, P.pos.z - 2], l: () => [P.pos.x, P.pos.y + 1.2, P.pos.z], d: 3, who: '', text: 'Vol de fumée noire (F) : volez vers le regard, Espace pour monter, Ctrl pour descendre. Il consomme de l’énergie magique.' },
      ];
      case 'tower': { const d = W.markers.dumbledore_top; return [
        { p: [d.x + 14, d.y + 6, d.z + 14], p2: [d.x + 9, d.y + 4, d.z + 11], l: [d.x, d.y + 1.6, d.z], d: 4.5, who: '', text: 'Au sommet de la tour d’astronomie, sous un ciel immense, Albus Dumbledore vous attend.', fx: () => g.audio.sting('dark') },
      ]; }
      case 'ending': { const da = g.story.actor('dumb5'); const d = da ? { x: da.pos.x, y: da.pos.y, z: da.pos.z } : W.markers.dumbledore_top; const R = g.state.rep; const T0 = W.markers.astro_center;
        const fin = R.loyalty >= 60 && R.trust >= 50 ? 'Le Seigneur des Ténèbres a trouvé son plus fidèle serviteur. Poudlard a un nouveau maître : vous.' : R.suspicion >= 60 ? 'Le château tout entier connaît désormais votre visage. Ici, plus personne ne vous fera jamais confiance.' : 'Vous avez obéi. Mais dans le silence de la tour, une part de vous se demande encore à qui.';
        return [
          { p: [d.x + 3, d.y + 1.8, d.z + 5], p2: [d.x + 2, d.y + 1.6, d.z + 3.5], l: [d.x, d.y + 1.1, d.z], d: 5, who: 'dumbledore', text: 'Vous avez choisi, Severus. Puissiez-vous un jour vous le pardonner.', fx: () => g.audio.say('Albus Dumbledore', 'Vous avez choisi, Severus.') },
          { p: [d.x + 5, d.y + 2.5, d.z + 6], l: [d.x, d.y + 1, d.z], d: 4.5, who: '', text: 'Dans un éclair blanc, le vieil homme transplane. Sa baguette roule sur les dalles.', fx: () => { const a = g.story.actor('dumb5'); if (a) { g.fx.spark(a.pos.x, a.pos.y + 1, a.pos.z, 0xffffff, 120, 6, 1, 0.15); g.renderer.setEffects({ uLegi: 1 }); g.legiFxT = 1; a.hidden = true; } for (const x of g.actors) if (x.char === 'harry' && x.cfg.dynamic) x.hidden = true; g.audio.impact('avada'); } },
          { p: [T0.x + 40, T0.y + 22, T0.z + 55], p2: [T0.x + 34, T0.y + 20, T0.z + 48], l: [T0.x, T0.y + 14, T0.z], d: 6, fog: 0.004, who: '', text: fin, fx: () => { g.darkMark.visible = true; g.darkMark.position.set(T0.x, T0.y + 22, T0.z - 4); g.darkMark.scale.setScalar(0.8); g.audio.sting('dark'); } },
          { p: [T0.x + 34, T0.y + 20, T0.z + 48], p2: [T0.x + 30, T0.y + 26, T0.z + 44], l: [T0.x, T0.y + 18, T0.z], d: 5, fog: 0.004, who: '', text: 'FIN. Merci d’avoir joué. L’exploration libre est débloquée : terminez les missions secondaires, les défis et les secrets.' },
        ]; }
    }
    return [];
  }
  play(name, onDone) {
    const g = this.g;
    if (this.active) { this.queue.push([name, onDone]); return; }
    const shots = this.script(name); if (!shots.length) { onDone && onDone(); return; }
    if (g.dialogue.active) g.dialogue.end();
    this.active = { name, shots, i: -1, t: 0, onDone, prevMode: g.mode }; g.mode = 'cinematic'; g.cinematic = true; g.ui.cine(true); g.player.shield = false;
    this.cam.fov = 55; this.cam.updateProjectionMatrix(); this.next();
  }
  next() {
    const A = this.active; A.i++; A.t = 0;
    if (A.i >= A.shots.length) return this.finish();
    const s = A.shots[A.i]; const v = (a) => typeof a === 'function' ? a() : a;
    s._p = v(s.p); s._p2 = s.p2 ? v(s.p2) : s._p; s._l = v(s.l); s._l2 = s.l2 ? v(s.l2) : s._l;
    if (s.fx) s.fx();
    if (this.baseFog === undefined) this.baseFog = this.g.scene.fog.density; this.g.scene.fog.density = s.fog || this.baseFog;
    this.g.ui.cineText(s.who ? (s.who === 'snape' ? 'Severus Rogue' : CHAR_DEFS[s.who] ? CHAR_DEFS[s.who].name : s.who) : '', s.text || '');
    const z = this.g.world.zoneAt(s._p[0], s._p[1], s._p[2]); if (z) { this.g.world.currentZone = null; this.g.world.updateVisibility(z.id); } else this.g.world.showAll();
  }
  input(dt) {
    const A = this.active; if (!A) { this.g.mode = 'play'; this.g.cinematic = false; return; }
    if (Input.pressed('pause') || Input.pressed('jump') || Input.pressed('interact')) { this.skip(); return; }
    const s = A.shots[A.i]; A.t += dt; const k = smoothstep(0, 1, Math.min(1, A.t / s.d));
    this.cam.position.set(lerp(s._p[0], s._p2[0], k), lerp(s._p[1], s._p2[1], k), lerp(s._p[2], s._p2[2], k));
    this.cam.lookAt(lerp(s._l[0], s._l2[0], k), lerp(s._l[1], s._l2[1], k), lerp(s._l[2], s._l2[2], k));
    if (s.each) s.each(dt);
    if (A.t >= s.d) this.next();
  }
  skip() { const A = this.active; if (!A) return; for (let i = A.i + 1; i < A.shots.length; i++) if (A.shots[i].fx) A.shots[i].fx(); A.i = A.shots.length; this.finish(); }
  finish() {
    const g = this.g, A = this.active; this.active = null; g.cinematic = false; g.ui.cine(false); if (this.baseFog !== undefined) { g.scene.fog.density = this.baseFog; this.baseFog = undefined; }
    if (A.name === 'intro') g.darkMark.visible = false;
    g.world.currentZone = null; g.mode = 'play'; g.setMode('play');
    if (A.onDone) A.onDone();
    if (this.queue.length) { const [n, d] = this.queue.shift(); this.play(n, d); }
  }
  menuCamera(dt) {
    this.menuT += dt * 0.05; const c = { x: 29, z: -43 };
    const a = this.menuT; this.cam.fov = 60; this.cam.aspect = innerWidth / innerHeight; this.cam.updateProjectionMatrix();
    this.cam.position.set(c.x + Math.cos(a) * 13, 12.5 + Math.sin(a * 0.7) * 1.2, c.z + Math.sin(a) * 6.5);
    this.cam.lookAt(c.x - Math.cos(a) * 4, 11, c.z - Math.sin(a) * 2);
  }
}
