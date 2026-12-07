// Chapitre 1 : touches réelles (E, L), lettre, chaudron, passage secret, cachots, combat réel.
const helpers = require('./helpers');
module.exports = async (T) => {
  const key = async (code, key) => { await T.ev((c, k) => { window.dispatchEvent(new KeyboardEvent('keydown', { code: c, key: k, bubbles: true })); }, code, key); await T.sleep(120); await T.ev((c, k) => { window.dispatchEvent(new KeyboardEvent('keyup', { code: c, key: k, bubbles: true })); }, code, key); await T.sleep(150); };
  await T.ev(() => __game.newGame()); await T.sleep(800); await helpers(T);
  await T.ev(() => H.skipCine()); await T.sleep(500);
  T.log('step0', await T.ev(() => H.step()));
  // baguette avec la vraie touche E (AZERTY : la touche E produit "e")
  await T.ev(() => { const i = H.it('wand'); H.tp(i.pos.x + 0.7, 0, i.pos.z + 0.2, Math.PI / 2); });
  await T.sleep(300); T.log('prompt', await T.ev(() => { const f = __game.findInteract(); return f && f.prompt; }));
  await key('KeyE', 'e'); T.log('after E', await T.ev(() => H.step()), await T.ev(() => __game.state.flags.hasWand));
  await key('KeyL', 'l'); T.log('after L', await T.ev(() => H.step()), 'lumos', await T.ev(() => __game.lumosOn));
  await T.shot('lumos');
  // lettre
  T.log('letter', await T.ev(() => H.goUse('letter'))); await T.sleep(300); T.log('mode', await T.ev(() => __game.mode + ' panel=' + __game.ui.panel));
  await T.shot('letter');
  await key('Escape', 'Escape'); T.log('mode after esc', await T.ev(() => __game.mode), await T.ev(() => H.step()));
  // ingrédients + chaudron via l'interface
  T.log(await T.ev(() => ['ing_potions1', 'ing_potions2', 'ing_potions3'].map(i => H.use('ing_' + i)).join(' | ')));
  T.log('ings', await T.ev(() => JSON.stringify(__game.state.inventory.ing)));
  T.log('cauldron', await T.ev(() => H.goUse('cauldron0')), await T.ev(() => __game.ui.panel));
  await T.ev(() => { const q = s => document.querySelector(s); q('[data-a=recipe][data-v=heal]').click(); q('[data-a=ing][data-v=asphodele]').click(); q('[data-a=ing][data-v=armoise]').click(); q('[data-a=ing][data-v=ortie]').click(); });
  await T.shot('cauldron');
  await T.ev(() => document.querySelector('[data-a=brew]').click()); await T.sleep(300);
  T.log('brewmsg', await T.ev(() => document.getElementById('brewmsg').textContent), 'heal=', await T.ev(() => __game.inv.count('heal')));
  await key('Escape', 'Escape'); T.log('step', await T.ev(() => H.step()));
  // passage secret
  T.log('shelf', await T.ev(() => H.goUse('secretShelf'))); await T.sleep(600); await T.shot('shelfcine'); await T.ev(() => H.skipCine()); await T.sleep(2500);
  T.log('step', await T.ev(() => H.step()));
  // marcher dans le passage : touche Z (AZERTY, code KeyW) maintenue
  await T.ev(() => { H.tp(-25, 0, -6.6, 0); });
  const p0 = await T.ev(() => __game.player.pos.toArray());
  await T.ev(() => window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW', key: 'z' }))); await T.sleep(1500); await T.ev(() => window.dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW', key: 'z' })));
  const p1 = await T.ev(() => __game.player.pos.toArray()); T.log('walk AZERTY Z', p0.map(v => v.toFixed(2)), '->', p1.map(v => v.toFixed(2)), 'zone', await T.ev(() => __game.world.currentZone));
  await T.shot('passage');
  // aller dans le couloir
  await T.ev(() => H.tp(10, 0, 0, Math.PI / 2)); await T.sleep(500); T.log('fps', await T.ev(() => __game.ui.fps + ' scale=' + __game.renderer.scale + ' time=' + __game.time.toFixed(1))); await T.p.waitForFunction('__game.actors.length>0', { timeout: 20000 }).catch(() => T.log('no actors after 20s')); T.log('step', await T.ev(() => H.step()), 'actors', await T.ev(() => __game.actors.map(a => a.id + ':' + a.faction + ':' + a.hp).join(',')));
  // combat réel contre armor1 : verrouillage + sorts
  await T.ev(() => { const a = H.actor('armor1'); H.tp(a.pos.x - 7, 0, a.pos.z, Math.PI / 2); __game.lockTarget = a; });
  await T.sleep(400); await T.shot('combat0');
  for (let i = 0; i < 40; i++) {
    const r = await T.ev(() => { const g = __game; const a = H.actor('armor1'); if (!a || !a.alive) return 'down'; g.lockTarget = a; g.state.mana = 100; g.cd.stupefy = 0; g.cd.expelliarmus = 0; g.castSpell(Math.random() < 0.5 ? 'stupefy' : 'expelliarmus'); return a.hp.toFixed(0) + ' stun=' + a.stun.toFixed(1) + ' mode=' + a.ai.mode + ' playerHp=' + g.state.hp.toFixed(0); });
    if (i % 3 === 0) T.log('fight', r); if (r === 'down') break; await T.sleep(700);
    if (i === 3) await T.shot('combat1');
  }
  T.log('armor1 alive?', await T.ev(() => { const a = H.actor('armor1'); return a ? a.alive : 'removed'; }), 'count', await T.ev(() => JSON.stringify(__game.state.quests.count)));
  await T.ev(() => { H.kill('armor2'); H.kill('armor3'); }); await T.sleep(300);
  T.log('step', await T.ev(() => H.step()));
  // porte des runes révélée par Lumos
  await T.ev(() => { H.tp(30, 0, 0.2, 0); if (!__game.lumosOn) __game.toggleLumos(); }); await T.sleep(1500);
  T.log('runes prompt', await T.ev(() => { const f = __game.findInteract(); return f && f.prompt; }));
  T.log(await T.ev(() => H.use('runeDoor'))); await T.sleep(1800); await T.shot('runedoor');
  T.log('step', await T.ev(() => H.step()));
  await T.ev(() => H.tp(29, 0, 5, 0)); await T.sleep(300); T.log('zone', await T.ev(() => __game.world.currentZone));
  T.log(await T.ev(() => H.goUse('runeMap'))); T.log('step', await T.ev(() => H.step()));
  await T.ev(() => H.tp(63.2, 8, -21, Math.PI)); await T.sleep(800); T.log('step', await T.ev(() => H.step()), await T.ev(() => H.qstate()));
  T.log('save', await T.ev(() => !!__game.save.read('auto')), 'chapter', await T.ev(() => __game.state.chapter));
  await T.sleep(1500); await T.shot('entrance');
};
