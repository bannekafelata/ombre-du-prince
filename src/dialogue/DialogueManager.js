// ============================================================================
// Dialogues à choix, avec option de Légilimancie (révèle les pensées cachées),
// effets sur la réputation et les drapeaux de l'histoire, sous-titres français
// et voix de synthèse facultatives.
// ============================================================================
'use strict';

class DialogueManager {
  constructor(game) { this.game = game; this.active = null; }
  start(id, actor, onEnd) {
    const D = DIALOGUES[id]; if (!D) { console.warn('dialogue inconnu', id); return; }
    const g = this.game;
    this.active = { id, D, actor, onEnd, node: null, legiUsed: false };
    if (actor) { actor.talking = true; }
    g.setMode('dialogue');
    this.goto(typeof D.start === 'function' ? D.start(g) : D.start);
    g.emit('talk', actor ? actor.char : id);
  }
  goto(nid) {
    const A = this.active; if (!A) return;
    if (!nid) return this.end();
    const n = A.D.nodes[nid]; if (!n) return this.end();
    A.node = n; A.nid = nid;
    if (n.fx) n.fx(this.game, A.actor);
    if (n.skipIf && n.skipIf(this.game)) return this.goto(n.next);
    const who = n.who === 'snape' ? 'Severus Rogue' : (n.who ? (CHAR_DEFS[n.who] ? CHAR_DEFS[n.who].name : n.who) : (A.actor ? A.actor.name : ''));
    const text = typeof n.text === 'function' ? n.text(this.game) : n.text;
    const choices = (n.choices || []).filter(c => !c.cond || c.cond(this.game)).map(c => ({ t: typeof c.t === 'function' ? c.t(this.game) : c.t, c }));
    const canLegi = n.legi && !A.legiUsed && this.game.hasSpell('legilimens');
    this.game.ui.showDialogue(who, text, choices, canLegi, n.who === 'snape');
    this.game.audio.say(who, text, n.who === 'snape');
  }
  choose(i) {
    const A = this.active; if (!A) return; const n = A.node;
    const choices = (n.choices || []).filter(c => !c.cond || c.cond(this.game));
    if (!choices.length) return this.goto(n.next);
    const c = choices[i]; if (!c) return;
    if (c.fx) c.fx(this.game, A.actor);
    this.goto(c.next);
  }
  legilimens() {
    const A = this.active; if (!A || !A.node.legi) return; const g = this.game;
    if (!g.trySpendSpell('legilimens', true)) return;
    A.legiUsed = true; const L = A.node.legi;
    g.renderer.setEffects({ uLegi: 1 }); g.legiFxT = 2.5; g.audio.legilimens();
    if (L.fx) L.fx(g, A.actor);
    g.emit('legilimens', A.actor ? A.actor.char : A.id);
    g.ui.showDialogue('Légilimancie — pensées de ' + (A.actor ? A.actor.name : '…'), typeof L.text === 'function' ? L.text(g) : L.text, [{ t: 'Rompre le contact', c: { next: L.next || A.nid } }], false, false, true);
    A.node = { choices: [{ t: 'Rompre le contact', next: L.next || A.nid }] };
  }
  advance() { const A = this.active; if (!A) return; const n = A.node; if (n.choices && n.choices.filter(c => !c.cond || c.cond(this.game)).length) return; this.goto(n.next); }
  end() {
    const A = this.active; if (!A) return; this.active = null;
    if (A.actor) A.actor.talking = false;
    this.game.ui.hideDialogue(); this.game.audio.stopVoice();
    if (this.game.mode === 'dialogue') this.game.setMode('play');
    if (A.D.onEnd) A.D.onEnd(this.game, A.actor);
    if (A.onEnd) A.onEnd();
  }
}
