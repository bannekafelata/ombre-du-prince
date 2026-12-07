// ============================================================================
// Interface : menu principal, écran de chargement, HUD, dialogues, panneaux
// (pause, paramètres, commandes, crédits, inventaire, chaudron, grimoire,
// journal, carte, compétences), cinématiques, notifications.
// ============================================================================
'use strict';

class UI {
  constructor(game) {
    this.g = game; this.panel = null; this.toasts = []; this.fpsT = 0; this.frames = 0; this.fps = 0;
    this.root = $('#ui'); this.hud = $('#hud'); this.tabs = {}; this.brewSel = []; this.brewRecipe = 'heal'; this.grimoireSel = null; this.mapLevel = null;
    this.mini = $('#minimap'); this.miniCtx = this.mini.getContext('2d');
    this.buildHotbar(); this.bindMenu();
    $('#dlg-choices').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.legi) this.g.dialogue.legilimens(); else this.g.dialogue.choose(+b.dataset.i); this.g.audio.ui(); });
    $('#dialogue').addEventListener('click', e => { if (e.target.closest('button')) return; this.g.dialogue.advance(); });
    $('#panel').addEventListener('click', e => this.onPanelClick(e));
    $('#panel').addEventListener('input', e => this.onPanelInput(e));
    $('#panel').addEventListener('change', e => this.onPanelInput(e));
    $('#defeat').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.a === 'retry') this.g.retry(false); if (b.dataset.a === 'load') this.g.retry(true); if (b.dataset.a === 'menu') { this.hideDefeat(); this.g.toMenu(); } });
    $('#hud-hint').textContent = '';
  }
  // ------------------------------------------------------------------ chargement / menu
  loading(p, label) { $('#load-bar i').style.width = Math.round(p * 100) + '%'; $('#load-label').textContent = label + ' — ' + Math.round(p * 100) + ' %'; }
  bindMenu() {
    $('#menu').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; this.g.audio.init(); this.g.audio.ui(); const a = b.dataset.a;
      if (a === 'new') { if (this.g.save.latest() && !b.dataset.confirm) { b.dataset.confirm = '1'; b.textContent = 'Confirmer : écraser la progression automatique ?'; return; } this.g.newGame(); }
      if (a === 'continue') this.g.continueGame(this.g.save.latest());
      if (a === 'settings') this.openPanel('settings', true);
      if (a === 'controls') this.openPanel('controls', true);
      if (a === 'credits') this.openPanel('credits', true);
    });
  }
  showMenu() {
    $('#loading').classList.add('hidden'); this.showHUD(false); $('#menu').classList.remove('hidden'); this.closePanel();
    const slot = this.g.save.latest(); const c = $('#btn-continue'); c.disabled = !slot;
    const info = slot ? this.g.save.read(slot) : null; $('#continue-info').textContent = info ? (CHAPTERS[info.chapter] || '') + ' · Niveau ' + info.level + ' · ' + (info.zone || '') + ' · ' + new Date(info.date).toLocaleString('fr-FR') : 'Aucune sauvegarde';
    const nb = $('#menu [data-a="new"]'); nb.textContent = 'Nouvelle partie'; delete nb.dataset.confirm;
  }
  hideMenu() { $('#menu').classList.add('hidden'); this.closePanel(); }
  showHUD(v) { this.hud.classList.toggle('hidden', !v); }
  // ------------------------------------------------------------------ HUD
  buildHotbar() {
    const hb = $('#hotbar'); hb.innerHTML = '';
    for (let i = 0; i < 9; i++) hb.appendChild(el('div', { class: 'slot', 'data-i': i }, '<span class="k">' + (i + 1) + '</span><span class="sym"></span><span class="nm"></span><span class="cd"></span><span class="cost"></span>'));
    this.slots = [...hb.children];
  }
  updateHUD() {
    const g = this.g, S = g.state, P = g.player;
    // vie / magie / niveau
    $('#hp i').style.width = (S.hp / S.maxHp * 100) + '%'; $('#hp b').textContent = Math.ceil(S.hp) + ' / ' + S.maxHp;
    $('#mana i').style.width = (S.mana / S.maxMana * 100) + '%'; $('#mana b').textContent = Math.floor(S.mana) + ' / ' + S.maxMana;
    $('#lvl').textContent = 'Niveau ' + S.level + (S.skillPoints ? '  ·  ' + S.skillPoints + ' point' + (S.skillPoints > 1 ? 's' : '') + ' de compétence (K)' : '');
    $('#xp i').style.width = (S.xp / xpNeed(S.level) * 100) + '%';
    let bf = ''; for (const k in g.buffs) if (g.buffs[k] > 0) bf += '<span style="border-color:' + BUFF_LABELS[k][1] + '">' + BUFF_LABELS[k][0] + ' ' + Math.ceil(g.buffs[k]) + ' s</span>';
    if (g.lumosOn) bf += '<span style="border-color:#fff2c0">Lumos</span>'; if (P.smoke) bf += '<span style="border-color:#888">Fumée noire</span>'; if (P.crouch) bf += '<span>Accroupi</span>';
    $('#buffs').innerHTML = bf;
    $('#heal-count').textContent = 'H · Soin ×' + g.inv.count('heal');
    // sorts
    for (let i = 0; i < 9; i++) {
      const sp = S.hotbar[i], s = this.slots[i]; s.classList.toggle('sel', i === S.sel); s.classList.toggle('empty', !sp);
      if (!sp) { s.children[1].textContent = ''; s.children[2].textContent = ''; s.children[3].style.height = '0'; s.children[4].textContent = ''; continue; }
      const d = SPELLS[sp]; s.children[1].textContent = d.sym; s.children[1].style.color = '#' + new THREE.Color(d.color).getHexString(); s.children[2].textContent = d.name;
      const cd = g.cd[sp] || 0, full = g.spellCd(sp) || 1; s.children[3].style.height = (cd > 0 ? cd / full * 100 : 0) + '%'; s.children[3].textContent = cd > 0 ? Math.ceil(cd) : '';
      const cost = g.spellCost(sp); s.children[4].textContent = cost ? cost : ''; s.classList.toggle('nomana', cost > S.mana);
      s.classList.toggle('on', (sp === 'smoke' && P.smoke));
    }
    // mission suivie
    const tr = g.quests.tracked();
    if (tr && tr.st) {
      $('#q-cat').textContent = QUEST_CATS[tr.q.cat] + (tr.q.chapter && tr.q.chapter < 6 ? ' · Chapitre ' + tr.q.chapter : '');
      $('#q-title').textContent = tr.q.title;
      const cnt = tr.st.count > 1 ? ' (' + (g.state.quests.count[tr.id] || 0) + '/' + tr.st.count + ')' : '';
      $('#q-obj').textContent = tr.st.text + cnt;
      const m = g.quests.markerPos(tr.st); if (m) { const d = Math.hypot(m.x - P.pos.x, m.z - P.pos.z); const dy = m.y - P.pos.y; $('#q-dist').textContent = Math.round(d) + ' m' + (dy > 3 ? ' · plus haut' : dy < -3 ? ' · plus bas' : ''); } else $('#q-dist').textContent = '';
      $('#quest').classList.remove('hidden');
    } else $('#quest').classList.add('hidden');
    // zone
    const z = g.world.zones[g.world.currentZone]; $('#zone-name').textContent = z ? z.name : '';
    const disc = Object.keys(S.discovered).length; $('#zone-count').textContent = disc + ' / ' + (g.world.zoneList.length - 1) + ' zones · ' + Object.keys(S.secrets).length + ' secrets';
    this.drawMinimap();
    // invite contextuelle
    const it = g.mode === 'play' ? g.findInteract() : null;
    const pr = $('#prompt'); if (it) { pr.innerHTML = '<kbd>' + Input.labelFor('interact') + '</kbd> ' + it.prompt; pr.classList.remove('hidden'); } else pr.classList.add('hidden');
    // boss
    if (g.bossActor && g.bossActor.hostile) { $('#bossbar').classList.remove('hidden'); $('#boss-name').textContent = g.bossActor.name; $('#boss-hp i').style.width = (g.bossActor.hp / g.bossActor.maxHp * 100) + '%'; const ph = g.bossActor.ai && g.bossActor.ai.phase; $('#boss-phase').textContent = ph ? 'Phase ' + ph + ' / 3' : ''; } else $('#bossbar').classList.add('hidden');
    $('#fps').classList.toggle('hidden', !g.settings.showFps); $('#fps').textContent = this.fps + ' i/s · ' + Math.round(g.renderer.dynScale * 100) + ' %';
  }
  updateFast(dt) {
    const g = this.g; this.frames++; this.fpsT += dt; if (this.fpsT >= 1) { this.fps = this.frames; this.frames = 0; this.fpsT = 0; }
    // réticule et marque de verrouillage
    const ch = $('#crosshair'); ch.classList.toggle('hidden', g.mode !== 'play'); ch.classList.toggle('hostile', !!(g.aimActor && g.aimActor.hostile)); ch.classList.toggle('shield', g.player.shield);
    if (g.mode === 'play' && g.hudT < 0.02) g.aimPoint(g._o.set(0, 0, 0));
    const lm = $('#lockmark'); const t = g.lockTarget;
    if (t && g.mode === 'play') { const p = t.chestPos(new THREE.Vector3()).project(g.camera.cam); if (p.z < 1) { lm.style.left = ((p.x + 1) / 2 * innerWidth) + 'px'; lm.style.top = ((1 - p.y) / 2 * innerHeight) + 'px'; lm.classList.remove('hidden'); } else lm.classList.add('hidden'); } else lm.classList.add('hidden');
    // notifications
    for (const x of this.toasts) { x.t -= dt; if (x.t <= 0 && !x.gone) { x.gone = true; x.el.classList.add('out'); setTimeout(() => x.el.remove(), 400); } }
    this.toasts = this.toasts.filter(x => !x.gone || x.el.isConnected);
  }
  drawMinimap() {
    const g = this.g, c = this.miniCtx, W = this.mini.width, H = this.mini.height, P = g.player.pos, sc = 2.4;
    c.clearRect(0, 0, W, H); c.save(); c.beginPath(); c.arc(W / 2, H / 2, W / 2 - 2, 0, TAU); c.clip();
    c.fillStyle = 'rgba(8,10,12,0.82)'; c.fillRect(0, 0, W, H);
    const yaw = g.player.yaw; c.translate(W / 2, H / 2); c.rotate(yaw);
    for (const z of g.world.zoneList) {
      const b = z.bounds; if (!b || !g.state.discovered[z.id]) continue; if (P.y < b.y0 - 3 || P.y > b.y1 + 1) continue;
      c.fillStyle = z.id === g.world.currentZone ? 'rgba(36,122,82,0.55)' : 'rgba(89,86,81,0.45)'; c.strokeStyle = 'rgba(168,173,180,0.6)'; c.lineWidth = 1;
      c.fillRect((b.x0 - P.x) * sc, (b.z0 - P.z) * sc, (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); c.strokeRect((b.x0 - P.x) * sc, (b.z0 - P.z) * sc, (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc);
    }
    for (const a of g.actors) { if (!a.alive || a.removed || Math.abs(a.pos.y - P.y) > 4) continue; c.fillStyle = a.hostile ? '#e05050' : a.faction === 'ally' ? '#7fd08a' : '#d9a441'; c.beginPath(); c.arc((a.pos.x - P.x) * sc, (a.pos.z - P.z) * sc, 3, 0, TAU); c.fill(); }
    const tr = g.quests.tracked(); const m = tr && g.quests.markerPos(tr.st);
    if (m) { let mx = (m.x - P.x) * sc, mz = (m.z - P.z) * sc; const L = Math.hypot(mx, mz), R = W / 2 - 10; if (L > R) { mx *= R / L; mz *= R / L; } c.fillStyle = '#d9a441'; c.save(); c.translate(mx, mz); c.rotate(Math.PI / 4); c.fillRect(-4, -4, 8, 8); c.restore(); }
    c.restore();
    // joueur
    c.save(); c.translate(W / 2, H / 2); c.fillStyle = '#d5c6a4'; c.beginPath(); c.moveTo(0, -8); c.lineTo(5, 6); c.lineTo(0, 3); c.lineTo(-5, 6); c.closePath(); c.fill(); c.restore();
    // boussole
    const dirs = [['N', 0], ['E', Math.PI / 2], ['S', Math.PI], ['O', -Math.PI / 2]]; c.font = 'bold 11px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [l, a] of dirs) { const ang = a + yaw - Math.PI / 2; const r = W / 2 - 9; c.fillStyle = l === 'N' ? '#d9a441' : '#a8adb4'; c.fillText(l, W / 2 + Math.cos(ang) * r, H / 2 + Math.sin(ang) * r); }
  }
  // ------------------------------------------------------------------ notifications
  toast(msg, dur) {
    const e = el('div', { class: 'toast' }, msg); $('#toasts').appendChild(e); this.toasts.push({ el: e, t: dur || 3 });
    const live = this.toasts.filter(x => !x.gone); if (live.length > 4) { const x = live[0]; x.t = 0; }
  }
  deferred(fn) { if (this.g.cinematic) { (this._later = this._later || []).push(fn); return true; } return false; }
  flushDeferred() { const L = this._later || []; this._later = []; L.forEach((f, i) => setTimeout(f, 400 + i * 1800)); }
  questBanner(cat, title, sub) { if (this.deferred(() => this.questBanner(cat, title, sub))) return; const b = $('#banner'); b.innerHTML = '<small>' + sub + ' · ' + cat + '</small><b>' + title + '</b>'; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); }
  objectiveFlash(text) { const o = $('#q-obj'); o.textContent = text; $('#quest').classList.remove('flash'); void $('#quest').offsetWidth; $('#quest').classList.add('flash'); }
  secretBanner(label) { this.questBanner('Passage secret découvert', label, '✦'); }
  zoneBanner(name, secret) { if (this.g.cinematic) return; const z = $('#zonebanner'); z.innerHTML = (secret ? '<small>Lieu secret</small>' : '') + name; z.classList.remove('show'); void z.offsetWidth; z.classList.add('show'); }
  chapterCard(n) { if (this.deferred(() => this.chapterCard(n))) return; const c = $('#chapter'); c.innerHTML = '<b>' + (CHAPTERS[n] || '').replace(' — ', '</b><span>') + '</span>'; c.classList.remove('show'); void c.offsetWidth; c.classList.add('show'); }
  xpPop(n) { const e = el('div', { class: 'xppop' }, '+' + n + ' XP'); $('#pops').appendChild(e); setTimeout(() => e.remove(), 1600); }
  repPop(k, v) { const e = el('div', { class: 'xppop rep' }, REP_LABELS[k] + ' ' + (v > 0 ? '+' : '') + v); $('#pops').appendChild(e); setTimeout(() => e.remove(), 2000); }
  levelUp(lv) { this.questBanner('Progression', 'Niveau ' + lv + ' atteint', 'Vie et énergie accrues · +1 point de compétence (K)'); }
  saveIcon(t) { const s = $('#saveicon'); s.textContent = '✦ ' + t; s.classList.remove('show'); void s.offsetWidth; s.classList.add('show'); }
  hitMarker(kill) { const h = $('#hitmark'); h.className = kill ? 'kill' : 'hit'; void h.offsetWidth; h.classList.add('show'); }
  damageDir(a) { const d = $('#dmgdir'); d.style.transform = 'translate(-50%,-50%) rotate(' + (-a) + 'rad)'; d.classList.remove('show'); void d.offsetWidth; d.classList.add('show'); }
  subtitle(who, text, dur) { if (!this.g.settings.subtitles) return; const s = $('#subtitle'); s.innerHTML = (who ? '<b>' + who + '</b> ' : '') + text; s.classList.remove('hidden'); clearTimeout(this._subT); this._subT = setTimeout(() => s.classList.add('hidden'), (dur || 3) * 1000); }
  bossBar(a) { if (!a) $('#bossbar').classList.add('hidden'); }
  // ------------------------------------------------------------------ dialogues
  showDialogue(who, text, choices, canLegi, isSnape, isLegi) {
    const d = $('#dialogue'); d.classList.remove('hidden'); d.classList.toggle('legi', !!isLegi); d.classList.toggle('snape', !!isSnape);
    $('#dlg-who').textContent = who; $('#dlg-text').textContent = this.g.settings.subtitles || isLegi ? text : '…';
    const cs = $('#dlg-choices'); cs.innerHTML = '';
    choices.forEach((c, i) => cs.appendChild(el('button', { 'data-i': i }, '<kbd>' + (i + 1) + '</kbd> ' + c.t)));
    if (canLegi) cs.appendChild(el('button', { 'data-legi': 1, class: 'legi' }, '<kbd>' + Input.labelFor('lumos') + '</kbd> ◈ Sonder son esprit (Légilimancie, ' + this.g.spellCost('legilimens') + ' énergie)'));
    $('#dlg-next').classList.toggle('hidden', choices.length > 0); $('#dlg-next').innerHTML = '<kbd>' + Input.labelFor('interact') + '</kbd> / clic : continuer';
    this.showHUD(false);
  }
  hideDialogue() { $('#dialogue').classList.add('hidden'); this.showHUD(true); }
  // ------------------------------------------------------------------ cinématiques
  cine(on) { $('#cine').classList.toggle('hidden', !on); this.showHUD(!on); $('#subtitle').classList.add('hidden'); for (const t of this.toasts) t.el.style.visibility = on ? 'hidden' : ''; $('#toasts').classList.toggle('hidden', on); if (!on) { $('#cine-text').innerHTML = ''; this.flushDeferred(); } }
  cineText(who, text) { $('#cine-text').innerHTML = this.g.settings.subtitles || !who ? (who ? '<b>' + who + '</b>' : '') + text : ''; $('#cine-text').classList.remove('show'); void $('#cine-text').offsetWidth; $('#cine-text').classList.add('show'); }
  // ------------------------------------------------------------------ défaite
  showDefeat() { $('#defeat').classList.remove('hidden'); this.showHUD(false); $('#defeat [data-a="load"]').disabled = !this.g.save.read('auto'); }
  hideDefeat() { $('#defeat').classList.add('hidden'); }
  showLetter() { this.g.openUI('letter'); }
  // ------------------------------------------------------------------ panneaux
  openPanel(name, fromMenu) {
    this.panel = name; this.fromMenu = !!fromMenu; const p = $('#panel'); p.className = 'panel-' + name; p.classList.remove('hidden');
    p.innerHTML = '<div class="pbox">' + this.render(name) + '</div>'; if (name === 'map') this.drawMap();
  }
  refresh() { if (this.panel) { const sc = $('#panel .pbody') ? $('#panel .pbody').scrollTop : 0; $('#panel').innerHTML = '<div class="pbox">' + this.render(this.panel) + '</div>'; if (this.panel === 'map') this.drawMap(); if ($('#panel .pbody')) $('#panel .pbody').scrollTop = sc; } }
  closePanel() { const back = this.fromMenu && this.panel && this.panel !== 'pause'; this.panel = null; $('#panel').classList.add('hidden'); $('#panel').innerHTML = ''; Input.uiCapture = null; if (this.g.mode === 'paused' && back !== undefined && this._returnPause) { this._returnPause = false; this.openPanel('pause'); } }
  panelKeys() {
    const k = { map: 'map', inventory: 'inventory', journal: 'journal', grimoire: 'grimoire', skills: 'skills', cauldron: 'inventory', letter: 'interact' }[this.panel];
    if (k && Input.pressed(k)) { this.g.closeUI(); return; }
    if (this.panel === 'grimoire' && this.grimoireSel && Input.hotbarPressed >= 0) { this.assign(this.grimoireSel, Input.hotbarPressed); }
  }
  head(title, sub) { return '<header><h2>' + title + '</h2>' + (sub ? '<p>' + sub + '</p>' : '') + '<button class="x" data-a="close" title="Fermer (Échap)">✕</button></header>'; }
  render(name) {
    const g = this.g, S = g.state;
    switch (name) {
      case 'pause': return this.head('Pause', CHAPTERS[S.chapter] + ' · ' + fmtTime(S.playTime)) + '<div class="pbody menu-list">' +
        '<button data-a="resume">Reprendre</button><button data-a="save">Sauvegarder la partie</button><button data-a="loadlast" ' + (g.save.latest() ? '' : 'disabled') + '>Charger la dernière sauvegarde</button>' +
        '<button data-a="open" data-p="settings">Paramètres</button><button data-a="open" data-p="controls">Commandes</button><button data-a="open" data-p="journal">Journal</button><button data-a="quit">Quitter vers le menu principal</button></div>';
      case 'settings': { const s = g.settings; const q = (v, l) => '<button data-a="quality" data-v="' + v + '" class="' + (s.quality === v ? 'on' : '') + '">' + l + '</button>';
        const sl = (k, l, min, max, step, fmtv) => '<label>' + l + ' <input type="range" data-s="' + k + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + s[k] + '"><output>' + (fmtv ? fmtv(s[k]) : s[k]) + '</output></label>';
        const ck = (k, l) => '<label class="ck"><input type="checkbox" data-s="' + k + '" ' + (s[k] ? 'checked' : '') + '> ' + l + '</label>';
        return this.head('Paramètres') + '<div class="pbody settings">' +
          '<h3>Graphismes</h3><div class="seg">' + q('low', 'Faible') + q('high', 'Élevé') + q('ultra', 'Ultra') + '</div><p class="note">Faible : ombres et post-traitement désactivés, peu de lumières (objectif 30 i/s sur petite configuration). Élevé : ombres, halo lumineux, 9 lumières dynamiques (objectif 60 i/s). Ultra : 14 lumières, ombres fines, plus de particules.</p>' +
          ck('showFps', 'Afficher les images par seconde') +
          '<h3>Caméra et souris</h3>' + sl('sensitivity', 'Sensibilité', 0.2, 3, 0.05, v => (+v).toFixed(2)) + sl('fov', 'Champ de vision', 55, 100, 1, v => v + '°') + ck('invertY', 'Inverser l’axe vertical') +
          '<h3>Clavier</h3><div class="seg"><button data-a="layout" data-v="azerty" class="' + (s.layout === 'azerty' ? 'on' : '') + '">AZERTY (ZQSD)</button><button data-a="layout" data-v="qwerty" class="' + (s.layout === 'qwerty' ? 'on' : '') + '">QWERTY (WASD)</button><button data-a="detect">Détecter</button></div><p class="note">Les déplacements utilisent la position physique des touches : ZQSD et WASD fonctionnent dans les deux cas. Ce réglage change seulement les lettres affichées.</p>' +
          '<h3>Audio</h3>' + sl('volMaster', 'Volume général', 0, 1, 0.05, v => Math.round(v * 100) + ' %') + sl('volMusic', 'Musique', 0, 1, 0.05, v => Math.round(v * 100) + ' %') + sl('volSfx', 'Effets', 0, 1, 0.05, v => Math.round(v * 100) + ' %') +
          ck('voices', 'Voix de synthèse (fr-FR, selon le navigateur)') + ck('subtitles', 'Sous-titres') +
          '<div class="row"><button data-a="defaults">Rétablir les valeurs par défaut</button></div></div>'; }
      case 'controls': {
        let rows = ''; for (const a in ACTION_LABELS) rows += '<tr><td>' + ACTION_LABELS[a] + '</td><td><button class="bind" data-a="bind" data-k="' + a + '">' + (Input.bindings[a] || []).map(b => Input.bindingLabel(b)).join(' / ') + '</button></td></tr>';
        return this.head('Commandes', 'Cliquez sur une touche pour la modifier, puis appuyez sur la nouvelle touche. Échap annule.') + '<div class="pbody"><table class="ctl">' + rows +
          '<tr><td>Lancer le sort sélectionné</td><td>Clic gauche</td></tr><tr><td>Protego (maintenir)</td><td>Clic droit</td></tr><tr><td>Changer de sort</td><td>Molette ou 1 à 9</td></tr><tr><td>Verrouiller une cible</td><td>Clic molette ou ' + Input.labelFor('lock') + '</td></tr><tr><td>Esquive</td><td>Appui bref sur ' + Input.labelFor('dodge') + ' en se déplaçant</td></tr><tr><td>S’accroupir</td><td>Maintenir ' + Input.labelFor('dodge') + '</td></tr><tr><td>Vol de fumée : monter / descendre</td><td>Espace / ' + Input.labelFor('dodge') + '</td></tr><tr><td>Dialogues : choisir / sonder</td><td>1 à 4 / ' + Input.labelFor('lumos') + '</td></tr></table>' +
          '<p class="note">Sur clavier QWERTY, Ctrl+W ferme l’onglet dans certains navigateurs : utilisez C pour esquiver (déjà assigné) ou modifiez la touche.</p><div class="row"><button data-a="resetbind">Rétablir les touches par défaut</button></div></div>'; }
      case 'credits': return this.head('Crédits') + '<div class="pbody credits">' + UI.creditsHTML() + '</div>';
      case 'letter': return '<div class="parchment"><p class="seal">✦</p><p>' + ITEMS.letter.desc + '</p><button data-a="close">Fermer</button></div>';
      case 'inventory': return this.renderInventory();
      case 'cauldron': return this.renderCauldron();
      case 'grimoire': return this.renderGrimoire();
      case 'journal': return this.renderJournal();
      case 'map': return this.head('Carte de Poudlard', 'Zones découvertes : ' + Object.keys(S.discovered).length + ' · Passages secrets : ' + Object.keys(S.secrets).length + ' / 10' + (S.flags.runeMap ? ' · Carte runique : les passages connus sont indiqués' : '')) +
        '<div class="pbody mapwrap"><div class="seg">' + [['dungeon', 'Cachots et repaire'], ['ground', 'Rez-de-chaussée'], ['upper', 'Étages'], ['tower', 'Tour d’astronomie']].map(([k, l]) => '<button data-a="maplevel" data-v="' + k + '" class="' + ((this.mapLevel || this.levelOf(g.player.pos.y)) === k ? 'on' : '') + '">' + l + '</button>').join('') + '</div><canvas id="bigmap" width="900" height="560"></canvas><div id="maplegend"></div></div>';
      case 'skills': return this.renderSkills();
    }
    return '';
  }
  static creditsHTML() {
    return '<h3>Harry Potter — L’Ombre du Prince</h3><p>Fan game non officiel, gratuit et non commercial, réalisé à titre personnel. Il n’est ni approuvé, ni sponsorisé, ni affilié à J.K. Rowling, Warner Bros., Wizarding World ou leurs ayants droit. Harry Potter et les noms associés sont des marques de leurs propriétaires respectifs.</p>' +
      '<p>Tous les modèles 3D, textures, sons, musiques et dialogues de ce jeu sont originaux et générés par le code (aucun élément extrait des films ou des jeux officiels). L’histoire est une réalité alternative.</p>' +
      '<h3>Technique</h3><p>Moteur : Three.js r160 (licence MIT, © 2010-2023 three.js authors), extrait du modèle Harbor Skirmish. Structure de jeu (boucle, entrées, collisions, champ de navigation, fumée de particules) adaptée du modèle Harbor Skirmish de l’archive OpenGame (licence Apache 2.0). Voir LICENSES.md.</p>' +
      '<h3>Conception et programmation</h3><p>Réalisé avec Claude (Anthropic) à la demande de Lord.</p>';
  }
  levelOf(y) { return y < -1 ? 'dungeon' : y < 6 ? 'dungeon' : y < 14 ? 'ground' : y < 30 ? 'upper' : 'tower'; }
  drawMap() {
    const g = this.g, S = g.state, cv = $('#bigmap'); if (!cv) return; const c = cv.getContext('2d'); const lev = this.mapLevel || this.levelOf(g.player.pos.y);
    const range = { dungeon: [-30, 6], ground: [6, 14], upper: [14, 30], tower: [14, 60] }[lev];
    const zs = g.world.zoneList.filter(z => z.bounds && (lev === 'tower' ? ['astroTower', 'astroConn', 'library'].includes(z.id) : z.floorY !== undefined ? z.floorY >= range[0] && z.floorY < range[1] : z.bounds.y0 >= range[0] - 1 && z.bounds.y0 < range[1]));
    let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (const z of zs) { x0 = Math.min(x0, z.bounds.x0); x1 = Math.max(x1, z.bounds.x1); z0 = Math.min(z0, z.bounds.z0); z1 = Math.max(z1, z.bounds.z1); }
    if (!zs.length) { x0 = -40; x1 = 140; z0 = -110; z1 = 50; }
    const pad = 30, sc = Math.min((cv.width - pad * 2) / (x1 - x0), (cv.height - pad * 2) / (z1 - z0)); const tx = x => pad + (x - x0) * sc, tz = z => pad + (z - z0) * sc;
    c.fillStyle = '#d5c6a4'; c.fillRect(0, 0, cv.width, cv.height); c.fillStyle = 'rgba(89,70,40,0.08)'; for (let i = 0; i < 400; i++) c.fillRect(Math.random() * cv.width, Math.random() * cv.height, 2, 2);
    c.font = '13px Georgia'; c.textAlign = 'center'; c.textBaseline = 'middle';
    let legend = '';
    for (const z of zs) {
      const b = z.bounds, known = S.discovered[z.id];
      if (!known && (!z.secret || !S.flags.runeMap)) { c.strokeStyle = 'rgba(60,40,20,0.15)'; c.setLineDash([4, 4]); c.strokeRect(tx(b.x0), tz(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); c.setLineDash([]); continue; }
      c.fillStyle = known ? (z.id === g.world.currentZone ? 'rgba(36,122,82,0.45)' : 'rgba(22,61,50,0.25)') : 'rgba(99,125,157,0.15)'; c.fillRect(tx(b.x0), tz(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc);
      c.strokeStyle = z.secret ? '#7a2a2a' : '#3a2a18'; c.lineWidth = 1.5; if (!known) c.setLineDash([6, 3]); c.strokeRect(tx(b.x0), tz(b.z0), (b.x1 - b.x0) * sc, (b.z1 - b.z0) * sc); c.setLineDash([]);
      c.fillStyle = '#2a1a0a'; c.fillText(known ? z.name : '?', tx((b.x0 + b.x1) / 2), tz((b.z0 + b.z1) / 2));
      legend += '<span class="' + (z.secret ? 'sec' : '') + '">' + (known ? z.name : 'Lieu secret non découvert') + '</span>';
    }
    // marqueur de mission
    const tr = g.quests.tracked(); const m = tr && g.quests.markerPos(tr.st);
    if (m && m.y >= range[0] - 2 && m.y < range[1] + 2) { c.fillStyle = '#b07a10'; c.beginPath(); c.arc(tx(m.x), tz(m.z), 7, 0, TAU); c.fill(); c.fillStyle = '#fff'; c.fillText('!', tx(m.x), tz(m.z)); }
    // joueur
    const P = g.player; if (this.levelOf(P.pos.y) === lev || lev === 'tower' && P.pos.y > 14) { c.save(); c.translate(tx(P.pos.x), tz(P.pos.z)); c.rotate(-P.yaw); c.fillStyle = '#163d32'; c.beginPath(); c.moveTo(0, -10); c.lineTo(7, 8); c.lineTo(0, 4); c.lineTo(-7, 8); c.closePath(); c.fill(); c.restore(); }
    c.strokeStyle = '#3a2a18'; c.lineWidth = 3; c.strokeRect(4, 4, cv.width - 8, cv.height - 8);
    c.fillStyle = '#3a2a18'; c.textAlign = 'left'; c.fillText('N ↑', 16, 20);
    const secrets = Object.values(S.secrets); $('#maplegend').innerHTML = '<b>Zones :</b> ' + legend + '<br><b>Passages découverts :</b> ' + (secrets.length ? secrets.join(' · ') : 'aucun');
  }
  renderInventory() {
    const g = this.g, S = g.state, I = S.inventory; const tab = this.tabs.inv || 'pot';
    const tabs = [['pot', 'Potions'], ['ing', 'Ingrédients'], ['items', 'Objets']].map(([k, l]) => '<button data-a="tab" data-t="inv" data-v="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + l + '</button>').join('');
    let body = '';
    if (tab === 'pot') { for (const r in RECIPES) { const n = I.pot[r] || 0; body += '<div class="item ' + (n ? '' : 'dim') + '"><i class="flask" style="background:' + RECIPES[r].color + '"></i><div><b>' + RECIPES[r].name + ' ×' + n + '</b><p>' + RECIPES[r].desc + '</p></div>' + (n ? '<button data-a="drink" data-v="' + r + '">Boire</button>' : '') + '</div>'; } }
    if (tab === 'ing') { let any = false; for (const k in INGREDIENTS) { const n = I.ing[k] || 0; if (!n) continue; any = true; body += '<div class="item"><i class="ing">✿</i><div><b>' + INGREDIENTS[k].name + ' ×' + n + '</b><p>' + INGREDIENTS[k].desc + '</p></div></div>'; } if (!any) body = '<p class="note">Aucun ingrédient. Récoltez-en sur les étagères et dans les bocaux lumineux du château.</p>'; }
    if (tab === 'items') { let any = false; for (const k in ITEMS) { const n = I.items[k] || 0; if (!n) continue; any = true; body += '<div class="item"><i class="ing">✦</i><div><b>' + ITEMS[k].name + (n > 1 ? ' ×' + n : '') + '</b><p>' + ITEMS[k].desc + '</p></div>' + (k === 'letter' ? '<button data-a="open" data-p="letter">Relire</button>' : '') + '</div>'; } if (!any) body = '<p class="note">Aucun objet.</p>'; }
    return this.head('Inventaire', 'Potions, ingrédients et objets. Le chaudron de la salle des potions permet de préparer de nouvelles potions.') + '<div class="seg">' + tabs + '</div><div class="pbody">' + body + '</div>';
  }
  knownRecipe(r) { const S = this.g.state; return r !== 'felix' || S.pages >= 7 || S.flags.trophyChest; }
  renderCauldron() {
    const g = this.g, I = g.state.inventory; const r = this.brewRecipe;
    let list = ''; for (const k in RECIPES) { const known = this.knownRecipe(k); list += '<button data-a="recipe" data-v="' + k + '" class="' + (k === r ? 'on' : '') + (known ? '' : ' dim') + '">' + (known ? RECIPES[k].name : '??? (recette inconnue)') + (known && g.inv.canBrew(k) ? ' ✓' : '') + '</button>'; }
    const rec = RECIPES[r]; const known = this.knownRecipe(r);
    let ings = ''; for (const k in INGREDIENTS) { const n = I.ing[k] || 0; if (!n) continue; const used = this.brewSel.filter(x => x === k).length; ings += '<button data-a="ing" data-v="' + k + '" ' + (n - used <= 0 ? 'disabled' : '') + '>' + INGREDIENTS[k].name + ' <small>×' + (n - used) + '</small></button>'; }
    return this.head('Chaudron', 'Choisissez une recette, puis versez exactement les bons ingrédients. Une erreur gâche la préparation.') + '<div class="pbody cauldron"><div class="recipes">' + list + '</div><div class="brew"><h3>' + (known ? rec.name : 'Recette inconnue') + '</h3><p>' + (known ? rec.desc : 'Retrouvez les pages du Prince pour vous souvenir de cette recette.') + '</p>' +
      (known ? '<p class="recipe">Recette : ' + rec.ings.map(i => INGREDIENTS[i].name + ' (' + (I.ing[i] || 0) + ')').join(' · ') + '</p>' : '') +
      '<div class="pot"><div class="liquid" style="background:' + (this.brewSel.length ? rec.color : '#1b2a24') + '"></div><div class="in">' + (this.brewSel.map(i => '<span>' + INGREDIENTS[i].name + '</span>').join('') || '<em>Le chaudron est vide.</em>') + '</div></div>' +
      '<div class="row"><button data-a="brew" ' + (this.brewSel.length ? '' : 'disabled') + '>Préparer</button><button data-a="empty">Vider</button></div><h3>Vos ingrédients</h3><div class="ings">' + (ings || '<em>Aucun ingrédient.</em>') + '</div><p id="brewmsg" class="note"></p></div></div>';
  }
  spellLevel(id) { const u = (this.g.state.spellUses || {})[id] || 0; return Math.min(5, 1 + Math.floor(u / 15)); }
  renderGrimoire() {
    const g = this.g, S = g.state; const known = SPELL_ORDER.filter(s => S.spells.includes(s)); if (!this.grimoireSel || !S.spells.includes(this.grimoireSel)) this.grimoireSel = known[0];
    const d = SPELLS[this.grimoireSel]; const slot = S.hotbar.indexOf(this.grimoireSel);
    const keyInfo = this.grimoireSel === 'lumos' ? Input.labelFor('lumos') : this.grimoireSel === 'protego' ? 'Clic droit (maintenir)' : this.grimoireSel === 'smoke' ? Input.labelFor('smoke') + (slot >= 0 ? ' ou emplacement ' + (slot + 1) : '') : slot >= 0 ? 'Emplacement ' + (slot + 1) + ' (touche ' + (slot + 1) + ')' : 'Non assigné';
    const left = SPELL_ORDER.map(s => S.spells.includes(s) ? '<button data-a="gsel" data-v="' + s + '" class="' + (s === this.grimoireSel ? 'on' : '') + '"><span class="sym" style="color:#' + new THREE.Color(SPELLS[s].color).getHexString() + '">' + SPELLS[s].sym + '</span>' + SPELLS[s].name + '</button>' : '<button disabled class="dim"><span class="sym">?</span>Sortilège inconnu</button>').join('');
    const canAssign = !['lumos', 'protego'].includes(this.grimoireSel);
    return '<div class="book"><div class="page left"><h2>Grimoire du Prince</h2><div class="spells">' + left + '</div></div><div class="page right">' +
      '<div class="bigsym" style="color:#' + new THREE.Color(d.color).getHexString() + '">' + d.sym + '</div><h2>' + d.name + '</h2><p class="desc">' + d.desc + '</p>' +
      '<table class="stats"><tr><td>Niveau de maîtrise</td><td>' + '★'.repeat(this.spellLevel(this.grimoireSel)) + '☆'.repeat(5 - this.spellLevel(this.grimoireSel)) + '</td></tr><tr><td>Coût en énergie</td><td>' + (d.hold ? 'continu' : g.spellCost(this.grimoireSel) || '—') + '</td></tr><tr><td>Temps de recharge</td><td>' + (g.spellCd(this.grimoireSel) ? g.spellCd(this.grimoireSel) + ' s' : '—') + '</td></tr><tr><td>Touche</td><td>' + keyInfo + '</td></tr><tr><td>École</td><td>' + ({ dark: 'Magie noire', defense: 'Défense', explore: 'Exploration' }[d.school] || '') + '</td></tr></table>' +
      (canAssign ? '<p class="note">Assigner à un emplacement (ou appuyez sur 1 à 9) :</p><div class="assign">' + [...Array(9)].map((_, i) => '<button data-a="assign" data-v="' + i + '" class="' + (S.hotbar[i] === this.grimoireSel ? 'on' : '') + '">' + (i + 1) + (S.hotbar[i] && S.hotbar[i] !== this.grimoireSel ? '<small>' + SPELLS[S.hotbar[i]].sym + '</small>' : '') + '</button>').join('') + '<button data-a="unassign">Retirer</button></div>' : '') +
      '<button class="x" data-a="close">✕</button></div></div>';
  }
  assign(sp, i) { const S = this.g.state; const j = S.hotbar.indexOf(sp); if (j >= 0) S.hotbar[j] = null; S.hotbar[i] = sp; S.sel = i; this.g.audio.ui(); this.refresh(); }
  renderJournal() {
    const g = this.g, S = g.state, Q = g.quests; const tab = this.tabs.journal || 'main';
    const cats = [['main', 'Principales'], ['deatheater', 'Mangemorts'], ['side', 'Secondaires'], ['secret', 'Secrets'], ['challenge', 'Défis'], ['puzzle', 'Énigmes'], ['rep', 'Réputation']];
    const tabs = cats.map(([k, l]) => '<button data-a="tab" data-t="journal" data-v="' + k + '" class="' + (tab === k ? 'on' : '') + '">' + l + '</button>').join('');
    let body = '';
    if (tab === 'rep') {
      for (const k in REP_LABELS) body += '<div class="rep"><span>' + REP_LABELS[k] + '</span><div class="bar"><i style="width:' + S.rep[k] + '%"></i></div><b>' + S.rep[k] + '</b></div>';
      body += '<p class="note">La loyauté et la confiance du Maître augmentent avec vos choix et vos missions. Les soupçons des professeurs montent si vous les sondez ou attaquez des innocents (le Polynectar les empêche). L’hostilité grimpe quand vous déclenchez des alertes. La fin du jeu en tient compte.</p>';
      body += '<h3>Statistiques</h3><p>Temps de jeu : ' + fmtTime(S.playTime) + ' · Sorts lancés : ' + S.stats.spells + ' · Adversaires neutralisés : ' + S.stats.defeated + ' · Potions bues : ' + S.stats.potions + ' · Enchaînements : ' + S.stats.combos + ' · Renvois parfaits : ' + S.stats.reflects + '</p>';
    } else {
      const ids = Object.keys(QUESTS).filter(id => QUESTS[id].cat === tab && (Q.isActive(id) || Q.isDone(id)));
      if (!ids.length) body = '<p class="note">Aucune mission dans cette catégorie pour l’instant.</p>';
      for (const id of ids) {
        const q = QUESTS[id], done = Q.isDone(id), cur = S.quests.step[id] || 0;
        body += '<div class="quest ' + (done ? 'done' : '') + (S.quests.tracked === id ? ' tracked' : '') + '"><h3>' + q.title + (done ? ' <small>✓ accomplie</small>' : '') + '</h3><p>' + q.desc + '</p><ul>';
        q.steps.forEach((st, i) => { if (!done && i > cur) return; const cnt = !done && i === cur && st.count > 1 ? ' (' + (S.quests.count[id] || 0) + '/' + st.count + ')' : ''; body += '<li class="' + (done || i < cur ? 'ok' : 'now') + '">' + st.text + cnt + '</li>'; });
        body += '</ul>' + (!done ? '<button data-a="track" data-v="' + id + '">' + (S.quests.tracked === id ? 'Mission suivie' : 'Suivre cette mission') + '</button>' : '') + '</div>';
      }
    }
    return this.head('Journal', CHAPTERS[S.chapter]) + '<div class="seg">' + tabs + '</div><div class="pbody">' + body + '</div>';
  }
  renderSkills() {
    const g = this.g, S = g.state; let cols = '';
    for (const k in SKILLS) { const T = SKILLS[k]; cols += '<div class="tree"><h3 style="color:' + T.color + '">' + T.name + '</h3>'; T.list.forEach((s, i) => { const has = S.skills[s.id], can = !has && S.skillPoints > 0 && (i === 0 || S.skills[T.list[i - 1].id]); cols += '<div class="skill ' + (has ? 'has' : can ? 'can' : 'lock') + '"><b>' + s.name + '</b><p>' + s.desc + '</p>' + (has ? '<em>Acquise</em>' : '<button data-a="learn" data-v="' + s.id + '" ' + (can ? '' : 'disabled') + '>Apprendre (1 point)</button>') + '</div>'; }); cols += '</div>'; }
    return this.head('Compétences', 'Points disponibles : ' + S.skillPoints + ' · Niveau ' + S.level + ' · ' + S.xp + ' / ' + xpNeed(S.level) + ' XP. Les pages du Prince et les niveaux donnent des points.') + '<div class="pbody trees">' + cols + '</div>';
  }
  onPanelClick(e) {
    const b = e.target.closest('button'); if (!b || b.disabled) return; const a = b.dataset.a, v = b.dataset.v, g = this.g; g.audio.ui();
    switch (a) {
      case 'close': if (this.fromMenu) this.closePanel(); else if (g.mode === 'paused' && this.panel !== 'pause') this.openPanel('pause'); else if (g.mode === 'paused') g.resume(); else g.closeUI(); break;
      case 'resume': g.resume(); break;
      case 'save': g.save.manual(); this.refresh(); break;
      case 'loadlast': { const sl = g.save.latest(); if (sl) { this.closePanel(); g.loadState(g.save.read(sl)); g.enterPlay(); g.ui.toast('Sauvegarde chargée.', 2); } break; }
      case 'quit': g.save.autosave('Retour au menu'); this.closePanel(); g.toMenu(); break;
      case 'open': this.openPanel(b.dataset.p, this.fromMenu); break;
      case 'quality': g.setQuality(v); g.save.saveSettings(); this.refresh(); break;
      case 'layout': g.settings.layout = v; Input.layout = v; g.save.saveSettings(); this.refresh(); break;
      case 'detect': Input.detectLayout().then(l => { g.settings.layout = l; g.save.saveSettings(); this.refresh(); g.ui.toast('Disposition détectée : ' + l.toUpperCase(), 2); }); break;
      case 'defaults': { const q = g.settings.quality; g.settings = Object.assign(SaveManager.defaults(), { bindings: Input.bindings }); g.setQuality(q); g.applySettings(); g.save.saveSettings(); this.refresh(); break; }
      case 'bind': b.textContent = 'Appuyez sur une touche…'; b.classList.add('wait'); Input.uiCapture = (ev) => { Input.uiCapture = null; if (ev.code !== 'Escape') { const useKey = /^Key[A-Z]$/.test(ev.code) && !['forward', 'back', 'left', 'right'].includes(b.dataset.k); Input.rebind(b.dataset.k, useKey ? 'key:' + ev.key.toLowerCase() : 'code:' + ev.code); g.save.saveSettings(); } this.refresh(); }; break;
      case 'resetbind': Input.resetBindings(); g.save.saveSettings(); this.refresh(); break;
      case 'tab': this.tabs[b.dataset.t] = v; this.refresh(); break;
      case 'drink': if (g.drinkPotion(v)) this.refresh(); break;
      case 'recipe': this.brewRecipe = v; this.brewSel = []; this.refresh(); break;
      case 'ing': if (this.brewSel.length < 3) { this.brewSel.push(v); g.audio.click(); this.refresh(); } break;
      case 'empty': this.brewSel = []; this.refresh(); break;
      case 'brew': { if (!this.knownRecipe(this.brewRecipe)) { $('#brewmsg').textContent = 'Vous ne connaissez pas cette recette.'; break; } const r = g.inv.brew(this.brewRecipe, this.brewSel); this.brewSel = []; g.audio.brew(); g.player.brewing = true; setTimeout(() => g.player.brewing = false, 1500); const c = g.world.cauldrons.reduce((best, x) => !best || Math.hypot(x.x - g.player.pos.x, x.z - g.player.pos.z) < Math.hypot(best.x - g.player.pos.x, best.z - g.player.pos.z) ? x : best, null); if (c) g.fx.spark(c.x, c.y + 0.3, c.z, r.ok ? new THREE.Color(RECIPES[this.brewRecipe].color).getHex() : 0x333333, 40, 2, 1, 0.1, -0.5); this.refresh(); $('#brewmsg').textContent = r.msg; g.ui.toast(r.msg, 3); break; }
      case 'gsel': this.grimoireSel = v; this.refresh(); break;
      case 'assign': this.assign(this.grimoireSel, +v); break;
      case 'unassign': { const S = g.state; const j = S.hotbar.indexOf(this.grimoireSel); if (j >= 0) S.hotbar[j] = null; this.refresh(); break; }
      case 'track': g.state.quests.tracked = v; this.refresh(); break;
      case 'learn': if (g.learnSkill(v)) this.refresh(); break;
      case 'maplevel': this.mapLevel = v; this.refresh(); break;
    }
  }
  onPanelInput(e) {
    const t = e.target; const k = t.dataset && t.dataset.s; if (!k) return; const g = this.g;
    g.settings[k] = t.type === 'checkbox' ? t.checked : +t.value;
    if (t.nextElementSibling && t.nextElementSibling.tagName === 'OUTPUT') { const v = +t.value; t.nextElementSibling.textContent = k === 'fov' ? v + '°' : k.startsWith('vol') ? Math.round(v * 100) + ' %' : v.toFixed(2); }
    g.applySettings(); g.save.saveSettings();
  }
}
