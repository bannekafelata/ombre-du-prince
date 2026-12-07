// IA en temps réel : patrouille → détection → combat → renforts ; boss Dumbledore (transplanage, invocations, onde) ; performances.
const helpers = require('./helpers');
module.exports = async (T) => {
  const wait = ms => T.sleep(ms);
  await T.ev(() => { __game.newGame(); }); await wait(400); await helpers(T); await T.ev(() => H.skipCine());
  // simulation accélérée à pas fixe : g.update complet sans rendu
  await T.ev(() => { H.sim = (secs, each) => { const g = __game; const r = g.renderWorld; g.renderWorld = () => {}; for (let i = 0; i < secs * 30; i++) { g.update(1 / 30); Input.endFrame(); if (each) each(i); } g.renderWorld = r; }; });
  // 1. patrouille et détection
  const r1 = await T.ev(() => { const g = __game; g.state.flags.hasWand = true; g.quests.complete('m1_wake'); g.story.sync(); const a = H.actor('armor2'); const p0 = a.pos.x; H.tp(10, 0, 0, Math.PI / 2); H.sim(6); const moved = Math.abs(a.pos.x - p0) > 0.5; const mode1 = a.ai.mode; // le joueur se montre
    H.tp(a.pos.x - 8, 0, 0, Math.PI / 2); g.player.yaw = -Math.PI / 2; a.facing = -Math.PI / 2; H.sim(2); const mode2 = a.ai.mode; const others = g.actors.filter(o => o !== a && o.ai.mode !== 'patrol').map(o => o.id + ':' + o.ai.mode);
    const hp0 = g.state.hp; H.sim(6); return { patrolMoved: moved, before: mode1, afterSeen: mode2, reinforcements: others, playerHpLost: +(hp0 - g.state.hp).toFixed(1) }; });
  T.log('IA armure', JSON.stringify(r1));
  // retour au calme après perte de vue (fumée + éloignement)
  const r2 = await T.ev(() => { const g = __game; H.tp(-26, 0, 1, 0); g.state.hp = g.state.maxHp; g.player.dead = false; g.mode = 'play'; H.sim(30); return g.mode + ' ' + g.actors.map(a => a.id + ':' + a.ai.mode).join(','); }); T.log('après fuite (30 s)', r2);
  // 2. boss Dumbledore en temps simulé
  const r3 = await T.ev(() => { const g = __game; for (const a of g.actors.slice()) a.remove(); g.actors.length = 0; if (g.mode === 'dead') g.retry(false); g.ui.hideDefeat(); g.mode = 'play';
    const m = g.world.markers.dumbledore_top; H.tp(m.x, 40, m.z + 6, 0); g.updateZone();
    const d = g.story.spawn({ id: 'dumbT', char: 'dumbledore', at: { x: m.x, y: 40, z: m.z }, ai: 'npc', hp: 650, boss: true, bossType: 'dumbledore', canShield: true, dynamic: true, important: true, koState: 'kneel' });
    g.story.hostile('dumbledore'); g.state.maxHp = 2000; g.state.hp = 2000; const log = { casts: 0, blinks: 0, summons: 0, waves: 0, shields: 0 };
    const ob = g.bossBlink.bind(g), os = g.bossSummon.bind(g), ow = g.bossWave.bind(g), oc = g.npcCast.bind(g);
    g.bossBlink = (a) => { log.blinks++; ob(a); }; g.bossSummon = (a, n) => { log.summons++; os(a, n); }; g.bossWave = (a, r, dm) => { log.waves++; ow(a, r, dm); }; g.npcCast = (a, s, t) => { if (a === d) log.casts++; oc(a, s, t); };
    H.sim(20, (i) => { if (d.shieldUp) log.shields++; if (i % 15 === 0) { g.player.pos.x = d.pos.x + Math.sin(i) * 3; g.player.pos.z = d.pos.z + Math.cos(i) * 3; } if (i === 200) g.damageActor(d, 260, g.playerTarget); if (i === 400) g.damageActor(d, 220, g.playerTarget); });
    log.phase = d.ai.phase; log.playerDamage = 2000 - g.state.hp; log.allies = g.actors.filter(a => a.faction === 'ally').map(a => a.id); log.enemies = g.actors.filter(a => a.hostile).map(a => a.id).length;
    g.bossBlink = ob; g.bossSummon = os; g.bossWave = ow; g.npcCast = oc; return log; });
  T.log('Boss Dumbledore (20 s simulées)', JSON.stringify(r3));
  await wait(500); await T.shot('boss');
  // 3. performances : appels de dessin et triangles par zone (rendu logiciel SwiftShader)
  const views = [['quarters', -26, 0, 1.2], ['corridor', 30, 0, 0], ['greathall', 30, 8, -43], ['grandstair', 85, 8, -34], ['library', 108, 16, -38], ['astroTower', 113, 40, -66]];
  for (const q of ['low', 'high', 'ultra']) {
    await T.ev((q) => { __game.setQuality(q); }, q);
    for (const [z, x, y, zz] of views) {
      await T.ev((x, y, zz) => { for (const a of __game.actors.slice()) a.remove(); __game.actors.length = 0; H.tp(x, y, zz, 0); __game.state.hp = __game.state.maxHp; }, x, y, zz);
      await wait(1500);
      const s = await T.ev(() => { const st = __game.renderer.stats || {}; return { fps: __game.ui.fps, calls: st.calls, tris: st.tris, scale: __game.renderer.dynScale }; });
      T.log('perf', q, z, JSON.stringify(s));
    }
  }
  await T.shot('ultra');
};
