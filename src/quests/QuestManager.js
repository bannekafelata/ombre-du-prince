// ============================================================================
// Missions : principales, Mangemorts, secondaires, secrets, défis, énigmes.
// Chaque mission est une suite d'étapes validées par des événements du jeu.
// ============================================================================
'use strict';

const QUEST_CATS = { main: 'Mission principale', deatheater: 'Mission des Mangemorts', side: 'Mission secondaire', secret: 'Secret de Poudlard', challenge: 'Défi magique', puzzle: 'Énigme' };

class QuestManager {
  constructor(game) { this.game = game; this.defs = QUESTS; }
  get S() { return this.game.state.quests; }
  isActive(id) { return this.S.active.includes(id); }
  isDone(id) { return this.S.done.includes(id); }
  step(id) { const q = this.defs[id]; return q ? q.steps[this.S.step[id] || 0] : null; }
  start(id, silent) {
    const q = this.defs[id]; if (!q || this.isActive(id) || this.isDone(id)) return;
    this.S.active.push(id); this.S.step[id] = 0; this.S.count[id] = 0;
    if (!this.S.tracked || q.cat === 'main' || q.cat === 'deatheater' || !this.isActive(this.S.tracked)) this.S.tracked = id;
    if (!silent) this.game.ui.questBanner(QUEST_CATS[q.cat], q.title, 'Nouvelle mission');
    if (q.onStart) q.onStart(this.game);
    this.enterStep(id);
    this.game.audio.quest();
  }
  enterStep(id) { const st = this.step(id); if (st && st.onEnter) st.onEnter(this.game); if (st && st.auto && st.auto(this.game)) this.advance(id); }
  advance(id) {
    const q = this.defs[id]; const st = this.step(id);
    if (st && st.onDone) st.onDone(this.game);
    this.S.step[id] = (this.S.step[id] || 0) + 1; this.S.count[id] = 0;
    if (this.S.step[id] >= q.steps.length) return this.complete(id);
    this.game.ui.objectiveFlash(this.step(id).text);
    this.game.audio.objective();
    this.enterStep(id);
  }
  complete(id) {
    const q = this.defs[id]; const g = this.game;
    this.S.active = this.S.active.filter(x => x !== id); if (!this.S.done.includes(id)) this.S.done.push(id);
    if (this.S.tracked === id) this.S.tracked = this.S.active.find(x => this.defs[x].cat === 'main' || this.defs[x].cat === 'deatheater') || this.S.active[0] || null;
    g.ui.questBanner(QUEST_CATS[q.cat], q.title, 'Mission accomplie');
    const r = q.rewards || {};
    if (r.xp) g.addXP(r.xp);
    if (r.spells) for (const s of r.spells) g.unlockSpell(s);
    if (r.items) for (const k in r.items) g.inv.add(k, r.items[k]);
    if (r.rep) g.addRep(r.rep);
    if (r.skill) g.state.skillPoints += r.skill;
    if (q.onComplete) q.onComplete(g);
    for (const n of (q.next || [])) this.start(n);
    g.audio.questDone();
    g.save.autosave('Mission accomplie : ' + q.title);
  }
  // événements : type ('interact','talk','defeat','zone','brew','cast','flag','collect','reveal'…) et identifiant
  onEvent(type, id, data) {
    for (const qid of this.S.active.slice()) {
      const st = this.step(qid); if (!st || !st.ev) continue;
      if (st.ev !== type) continue;
      if (st.id && st.id !== id && !(Array.isArray(st.id) && st.id.includes(id))) continue;
      if (st.check && !st.check(this.game, data)) continue;
      const need = st.count || 1; this.S.count[qid] = (this.S.count[qid] || 0) + 1;
      if (need > 1) this.game.ui.objectiveFlash(st.text + ' (' + this.S.count[qid] + '/' + need + ')');
      if (this.S.count[qid] >= need) this.advance(qid);
    }
  }
  poll() { for (const qid of this.S.active.slice()) { const st = this.step(qid); if (st && st.cond && st.cond(this.game)) this.advance(qid); } }
  tracked() { const id = this.S.tracked && this.isActive(this.S.tracked) ? this.S.tracked : this.S.active.find(x => this.defs[x].cat === 'main' || this.defs[x].cat === 'deatheater') || this.S.active[0]; return id ? { id, q: this.defs[id], st: this.step(id) } : null; }
  markerPos(st) {
    if (!st || !st.marker) return null;
    const m = typeof st.marker === 'function' ? st.marker(this.game) : this.game.world.markers[st.marker];
    return m || null;
  }
}
