const helpers = require('./helpers');
module.exports = async (T) => {
  await T.ev(() => { __game.newGame(); }); await T.sleep(1500); await T.shot('intro1'); await helpers(T);
  await T.ev(() => { const c = __game.cine.active; c.t = 0; c.i = 0; __game.cine.next(); }); await T.sleep(1500); await T.shot('intro2');
  await T.ev(() => H.skipCine()); await T.sleep(300);
  await T.ev(() => { H.tp(-24, 0, 1.2, -Math.PI / 2); __game.camera.mode = 'fp'; __game.state.flags.hasWand = true; __game.toggleLumos(); }); await T.sleep(1200); await T.shot('fp');
  await T.ev(() => { __game.camera.mode = 'tp'; H.tp(30, 8, -43, -Math.PI / 2); __game.player.pitch = 0.25; }); await T.sleep(1500); await T.shot('greathall');
  await T.ev(() => { H.tp(108, 16, -38, Math.PI / 2); __game.player.pitch = 0.1; }); await T.sleep(1500); await T.shot('library');
  await T.ev(() => { H.tp(46, -6, 30, Math.PI); __game.player.pitch = 0.05; }); await T.sleep(1500); await T.shot('lair');
  await T.ev(() => { __game.setQuality('low'); H.tp(30, 8, -43, -Math.PI / 2); }); await T.sleep(1500); await T.shot('greathall_low');
  await T.ev(() => { __game.setQuality('ultra'); }); await T.sleep(1500); await T.shot('greathall_ultra');
  T.log('audio', await T.ev(() => { __game.audio.init(); return __game.audio.ctx ? __game.audio.ctx.state : 'none'; }));
};
