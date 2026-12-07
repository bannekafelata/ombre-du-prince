module.exports = async (T) => {
  await T.sleep(1500); await T.shot('menu');
  T.log(await T.ev(() => ({ mode: __game.mode, actors: __game.actors.length, quality: __game.settings.quality })));
  await T.ev(() => __game.newGame()); await T.sleep(2500); await T.shot('intro');
  await T.ev(() => __game.cine.skip()); await T.sleep(1500); await T.shot('play');
  T.log(await T.ev(() => ({ mode: __game.mode, zone: __game.world.currentZone, pos: __game.player.pos.toArray().map(v => +v.toFixed(2)), quest: __game.quests.tracked() && __game.quests.tracked().st.text })));
};
