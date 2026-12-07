// Chapitres 2 à 5 : progression complète de l'histoire (dialogues, énigmes, boss, fin).
const helpers = require('./helpers');
module.exports = async (T) => {
  const S = () => T.ev(() => H.step());
  const wait = (ms) => T.sleep(ms);
  const until = async (expr, ms) => { try { await T.p.waitForFunction(expr, { timeout: ms || 15000 }); return true; } catch (e) { T.log('TIMEOUT', expr); return false; } };
  await T.ev(() => { __game.settings.quality = 'low'; __game.setQuality('low'); __game.newGame(); }); await wait(400); await helpers(T); await T.ev(() => H.skipCine());
  // fin rapide du chapitre 1 (testé à part)
  await T.ev(() => { const g = __game; g.state.flags.hasWand = true; g.state.flags.letterRead = true; g.quests.complete('m1_wake'); });
  await until('__game.actors.length>=3');
  await T.ev(() => { H.kill('armor1'); H.kill('armor2'); H.kill('armor3'); __game.state.flags.runeOpen = true; __game.state.flags.runeMap = true; H.tp(63.2, 8, -21, Math.PI); });
  await until('__game.state.chapter===2', 20000); T.log('CH2', await S());
  await until('__game.actors.some(a=>a.id==="hagrid")');
  T.log('talk hagrid', await T.ev(() => H.talk('hagrid'))); await T.shot('hagrid');
  T.log('legi available', await T.ev(() => !!document.querySelector('[data-legi]')));
  await T.ev(() => { __game.dialogue.choose(0); }); T.log('sq_lantern?', await T.ev(() => { H.dlgAll(0); return __game.quests.isActive('sq_lantern'); }));
  T.log(await S());
  T.log('talk mcg', await T.ev(() => H.talk('mcg'))); await T.ev(() => H.dlgAll(0)); T.log(await S());
  // Drago avec Légilimancie
  T.log('talk draco', await T.ev(() => H.talk('draco')));
  T.log('legi', await T.ev(() => { __game.dialogue.legilimens(); return document.getElementById('dlg-text').textContent.slice(0, 80); })); await T.shot('legi');
  await T.ev(() => H.dlgAll(0)); T.log('rorKnown', await T.ev(() => __game.state.flags.rorKnown), await S());
  // Salle sur Demande : trois passages devant le mur
  for (const z of [-60, -74, -60, -74]) { await T.ev((zz) => H.tp(85.5, 16, zz, 0), z); await wait(400); }
  await wait(3000); T.log('rorOpen', await T.ev(() => __game.state.flags.rorOpen), await S());
  // fragments (Lumos)
  await T.ev(() => { if (!__game.lumosOn) __game.toggleLumos(); });
  for (const f of ['frag1', 'frag2', 'frag3']) { await T.ev((f) => { const m = __game.world.markers[f]; H.tp(m.x + 0.5, 16, m.z + 0.5); }, f); await wait(700); T.log(f, await T.ev((f) => H.use('pick_' + f), f)); }
  T.log(await S()); await T.shot('ror');
  // Hermione : Légilimancie pour le code des cadrans
  T.log('talk hermione', await T.ev(() => H.talk('hermione'))); await T.ev(() => { __game.state.mana = 100; __game.cd.legilimens = 0; __game.dialogue.legilimens(); H.dlgAll(1); });
  T.log('dialHint', await T.ev(() => __game.state.flags.dialHint));
  // cadrans : Lune, Serpent, Étoile, Chaudron
  T.log('dials', await T.ev(() => { const ds = __game.world.named.symbolDials; const want = [1, 0, 2, 3]; ds.forEach((d, i) => { let n = 0; while (d.value !== want[i] && n++ < 7) H.use('dial' + i); }); return __game.state.flags.dialsSolved; }));
  await wait(800); T.log(await S());
  await until('__game.actors.some(a=>a.id==="rspec1")'); T.log('spectres', await T.ev(() => __game.actors.filter(a => a.char === 'spectre').length));
  await T.ev(() => { H.kill('rspec1'); H.kill('rspec2'); });
  T.log('slide', await T.ev(() => H.goUse('slideShelf'))); await wait(3500); T.log(await S());
  T.log('book', await T.ev(() => { const m = __game.world.markers.princeBook; H.tp(m.x - 0.8, 21, m.z); return H.use('princeBook'); }), 'sectum', await T.ev(() => __game.hasSpell('sectumsempra')));
  T.log(await S()); await T.shot('mezzanine');
  T.log('repair', await T.ev(() => H.goUse('cabinet'))); await wait(500); await T.shot('cabinetcine'); await T.ev(() => H.skipCine());
  await until('__game.state.chapter===3', 20000); T.log('CH3', await S());
  // Bellatrix
  await until('__game.actors.some(a=>a.id==="bella")');
  T.log('talk bella', await T.ev(() => H.talk('bella'))); await T.ev(() => H.dlgAll(0)); await wait(400);
  T.log('bella hostile', await T.ev(() => { const a = H.actor('bella'); return a.faction + ' boss=' + (__game.bossActor === a); })); await T.shot('belladuel');
  // un peu de vrai duel
  for (let i = 0; i < 6; i++) { await T.ev(() => { const g = __game, a = H.actor('bella'); g.lockTarget = a; g.state.mana = 100; g.cd.stupefy = 0; g.castSpell('stupefy'); }); await wait(600); }
  T.log('bella hp', await T.ev(() => H.actor('bella').hp.toFixed(0)), 'player hp', await T.ev(() => __game.state.hp.toFixed(0)));
  await T.ev(() => H.kill('bella')); await wait(3000); T.log(await S());
  T.log('talk bella2', await T.ev(() => H.talk('bella'))); await T.ev(() => H.dlgAll(0)); await wait(300); T.log('statuePass', await T.ev(() => __game.state.flags.statuePass), await S());
  T.log('statue', await T.ev(() => H.goUse('snakeStatue'))); await wait(3500); T.log(await S());
  await T.ev(() => H.tp(45, -6, 25, Math.PI)); await wait(800); await T.shot('lairCine'); await T.ev(() => H.skipCine()); T.log(await S());
  T.log('kneel', await T.ev(() => { H.tp(46, -6, 31, Math.PI); return H.use('kneel'); })); await wait(300); await T.shot('voldemort');
  await T.ev(() => H.dlgAll(0)); await wait(500); await T.ev(() => H.skipCine()); await wait(300);
  T.log('spells', await T.ev(() => __game.state.spells.join(',')), await S());
  // traversée du gouffre en fumée
  await T.ev(() => { H.tp(46, -6, 31.5, Math.PI); __game.toggleSmoke(); });
  T.log('smoke', await T.ev(() => __game.player.smoke));
  await T.ev(() => { __game.player.pos.set(46, -5, 41.5); __game.toggleSmoke(); }); await wait(1500); T.log('crossed', await S());
  T.log('altar', await T.ev(() => { H.tp(46, -6, 43.5, 0); return H.use('altar'); })); await wait(800); await T.ev(() => H.dlgAll(0)); await wait(500);
  await until('__game.state.chapter===4', 20000); T.log('CH4', await S());
  // Hagrid
  await T.ev(() => H.tp(60, 8, -34, Math.PI)); await until('__game.dialogue.active!=null', 15000); T.log('confront', await T.ev(() => __game.dialogue.active && __game.dialogue.active.id));
  await T.ev(() => H.dlgAll(0)); await wait(500); T.log('hagrid hostile', await T.ev(() => H.actor('hagrid4').faction)); await T.shot('hagrid');
  await T.ev(() => H.kill('hagrid4')); await wait(500); T.log(await S());
  // pierre 1 : sorts sur la pierre
  for (let i = 0; i < 12; i++) { const r = await T.ev(() => { const g = __game, m = g.world.markers.ward1; if (g.state.flags.ward_ward1) return 'broken'; H.tp(m.x + 5, 8.6, m.z, Math.PI / 2); g.player.yaw = Math.atan2(-(m.x - g.player.pos.x), -(m.z - g.player.pos.z)); g.player.pitch = -0.05; g.state.mana = 100; g.cd.stupefy = 0; g.castSpell('stupefy'); return g.story.wards[0].hp; }); if (r === 'broken') break; await wait(500); }
  T.log('ward1', await T.ev(() => __game.state.flags.ward_ward1), await S()); await T.shot('ward');
  await T.ev(() => H.tp(84, 16, -40, Math.PI)); await until('__game.dialogue.active!=null', 15000); await T.ev(() => H.dlgAll(0)); await wait(500);
  T.log('mcg hostile', await T.ev(() => H.actor('mcg4').faction)); await T.ev(() => H.kill('mcg4')); await wait(500); T.log(await S());
  await T.ev(() => { const w = __game.story.wards[1]; w.hp = 1; __game.story.onSpellTarget(w, { caster: __game.playerTarget, spell: 'stupefy', def: SPELLS.stupefy }); }); T.log(await S());
  T.log('talk mcg ko', await T.ev(() => H.talk('mcg4'))); await T.ev(() => { __game.state.mana = 100; __game.cd.legilimens = 0; __game.dialogue.legilimens(); H.dlgAll(0); }); await wait(500); T.log(await S());
  T.log('gargoyle', await T.ev(() => H.goUse('gargoyle'))); await wait(3000); T.log(await S());
  await T.ev(() => { const m = __game.world.markers.office_entry; H.tp(m.x, 24, m.z - 1, 0); }); await wait(600); T.log(await S());
  await T.ev(() => { const w = __game.story.wards[2]; w.hp = 1; __game.story.onSpellTarget(w, { caster: __game.playerTarget, spell: 'avada', def: SPELLS.avada }); }); await wait(300); T.log(await S());
  T.log('pensieve', await T.ev(() => H.goUse('pensieve'))); await wait(1000); await T.shot('pensieve'); await T.ev(() => H.dlgAll(0)); await wait(500);
  await until('__game.state.chapter===5', 20000); T.log('CH5', await S());
  T.log('talk draco5', await T.ev(() => H.talk('draco'))); await T.ev(() => H.dlgAll(0)); await wait(800); T.log(await S());
  T.log('allies', await T.ev(() => __game.actors.filter(a => a.faction === 'ally').map(a => a.id).join(',')));
  await T.ev(() => H.tp(100, 16, -40, -Math.PI / 2)); await wait(2000); await T.shot('students');
  T.log('students', await T.ev(() => __game.actors.filter(a => a.student && a.faction === 'enemy').map(a => a.id + ':' + a.ai.mode).join(',')));
  await T.ev(() => { H.kill('hermione5'); H.kill('ron5'); H.kill('ginny5'); }); await wait(500); T.log(await S());
  // sceaux : Lumos à proximité puis deux sorts
  await T.ev(() => { H.tp(113, 16, -58.5, 0); if (!__game.lumosOn) __game.toggleLumos(); }); await wait(800);
  await T.ev(() => { const st = __game.story; for (const s of st.seals) if (!s.lit) st.onSpellTarget(s, { caster: __game.playerTarget, spell: s.spell, def: SPELLS[s.spell] }); }); await wait(500); T.log('astroOpen', await T.ev(() => __game.state.flags.astroOpen), await S());
  await T.ev(() => { const m = __game.world.markers.astro_top; H.tp(m.x, 40, m.z, 0); }); await wait(1200); await T.shot('towercine'); await T.ev(() => H.skipCine()); T.log(await S());
  await T.ev(() => { const m = __game.world.markers.dumbledore_top; H.tp(m.x, 40, m.z + 5, 0); }); await until('__game.dialogue.active!=null', 15000); await T.ev(() => H.dlgAll(0)); await wait(500);
  T.log('dumbledore', await T.ev(() => { const a = H.actor('dumb5'); return a.faction + ' hp=' + a.hp; })); await T.shot('dumbledore');
  // phases : 2 (Bellatrix) puis 3 (Harry)
  await T.ev(() => { const a = H.actor('dumb5'); __game.damageActor(a, a.maxHp * 0.4, __game.playerTarget); }); await wait(1500); await T.shot('phase2');
  await T.ev(() => { const a = H.actor('dumb5'); __game.damageActor(a, a.maxHp * 0.3, __game.playerTarget); }); await wait(1500); T.log('phase3 actors', await T.ev(() => __game.actors.map(a => a.id + ':' + a.faction).join(',')));
  await T.shot('phase3');
  await T.ev(() => H.kill('dumb5')); await wait(1500); await T.shot('ending'); await T.ev(() => H.skipCine()); await wait(1000);
  T.log('END', await S(), 'freeRoam', await T.ev(() => __game.state.flags.freeRoam), 'chapter', await T.ev(() => __game.state.chapter));
  T.log('rep', await T.ev(() => JSON.stringify(__game.state.rep)), 'level', await T.ev(() => __game.state.level), 'secrets', await T.ev(() => Object.keys(__game.state.secrets).join(',')));
  await T.shot('freeroam');
};
