// Aides injectées dans la page pour piloter le jeu pendant les tests.
module.exports = async (T) => {
  await T.ev(() => {
    const g = __game;
    window.H = {
      g,
      tp(x, y, z, yaw) { g.player.place(x, y, z, yaw === undefined ? g.player.yaw : yaw); g.world.currentZone = null; g.updateZone(); },
      it(id) { return g.world.interactables.find(i => i.id === id); },
      use(id) { const i = H.it(id); if (!i) return 'NO INTERACT ' + id; const pr = i.prompt(); if (!pr) return 'NO PROMPT ' + id; i.use(g); return 'ok:' + pr; },
      goUse(id) { const i = H.it(id); if (!i) return 'NO INTERACT ' + id; H.tp(i.pos.x + 0.6, i.pos.y - 1.15, i.pos.z + 0.3); g.updateZone(); const f = g.findInteract(); if (!f) return 'nothing found near ' + id; const r = H.use(id); return r; },
      actor(id) { return g.actors.find(a => a.id === id); },
      talk(id) { const a = H.actor(id); if (!a) return 'NO ACTOR ' + id; H.tp(a.pos.x + 1.3, a.pos.y, a.pos.z, 0); const f = g.findInteract(); if (!f || f.actor !== a) return 'not talkable ' + id + ' found=' + (f && (f.prompt)); g.interact(); return 'talking ' + g.dialogue.active && g.dialogue.active.id; },
      dlgAll(pick) { let n = 0; while (g.dialogue.active && n++ < 40) { const A = g.dialogue.active; const node = A.node; const ch = (node.choices || []).filter(c => !c.cond || c.cond(g)); if (ch.length) g.dialogue.choose(Math.min(pick || 0, ch.length - 1)); else g.dialogue.advance(); } return n; },
      step(q) { const t = g.quests.tracked(); return t ? t.q.title + ' :: ' + (t.st && t.st.text) : null; },
      qstate() { return JSON.stringify({ active: g.state.quests.active, step: g.state.quests.step, ch: g.state.chapter }); },
      kill(id) { const a = typeof id === 'string' ? H.actor(id) : id; if (!a) return 'NO ' + id; g.damageActor(a, a.hp + 1, g.playerTarget); return 'killed ' + a.id; },
      skipCine() { if (g.cine.active) g.cine.skip(); },
    };
  });
};
