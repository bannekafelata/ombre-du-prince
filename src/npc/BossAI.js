// ============================================================================
// IA des affrontements majeurs : Dumbledore (trois phases, contres, transplanage,
// invocation d'armures, onde de choc), McGonagall (armures animées, salves) et
// Hagrid (colosse qu'on ne peut qu'endormir). Les boss ne meurent jamais :
// à 0 PV ils sont vaincus de façon non graphique et l'histoire reprend la main.
// ============================================================================
'use strict';

class BossAI extends EnemyAI {
  constructor(a, cfg) {
    super(a, Object.assign({ shieldChance: 0.45, dodgeChance: 0.4, range: 16 }, cfg));
    this.kind = cfg.bossType || a.char; this.phase = 1; this.tpCd = 6; this.summonCd = 10; this.waveCd = 12; this.special = 0; this.announce = {};
    this.mode = 'combat';
  }
  update(dt) {
    const a = this.a, g = a.game; const t = this.target(); if (!t) { a.stop(dt); return; }
    const frac = a.hp / a.maxHp;
    const newPhase = frac > 0.66 ? 1 : frac > 0.33 ? 2 : 3;
    if (newPhase !== this.phase) { this.phase = newPhase; g.onBossPhase(a, newPhase); }
    this.tpCd -= dt; this.summonCd -= dt; this.waveCd -= dt;
    if (this.kind === 'hagrid') return this.hagrid(dt, t);
    if (this.kind === 'dumbledore') {
      this.spells = this.phase === 1 ? ['arcane'] : this.phase === 2 ? ['arcane', 'fire'] : ['arcane', 'fire', 'arcane'];
      this.cfg.volley = this.phase === 1 ? 2 : 3; this.cfg.castRate = this.phase === 3 ? 1.5 : 2.0;
      this.shieldChance = this.phase === 3 ? 0.55 : 0.45;
      // transplanage quand le joueur s'approche
      if (this.tpCd <= 0 && a.distTo(t.pos) < 5) { this.tpCd = 7; g.bossBlink(a); return; }
      if (this.phase >= 2 && this.summonCd <= 0) { this.summonCd = 22; g.bossSummon(a, this.phase === 3 ? 2 : 2); }
      if (this.phase >= 2 && this.waveCd <= 0) { this.waveCd = this.phase === 3 ? 9 : 13; this.special = 1.1; g.bossWarn(a, 'wave'); }
      if (this.special > 0) { this.special -= dt; a.stop(dt); a.model.play('castBig', 1.1); if (this.special <= 0) g.bossWave(a, 7.5, 22); return; }
    }
    if (this.kind === 'mcgonagall') {
      this.spells = ['jinx', 'stupefy']; this.cfg.volley = 2; this.cfg.castRate = 1.9;
      if (this.summonCd <= 0) { this.summonCd = 20; g.bossSummon(a, 2); }
      if (this.tpCd <= 0 && a.distTo(t.pos) < 4) { this.tpCd = 8; g.bossBlink(a); return; }
    }
    super.update(dt);
  }
  hagrid(dt, t) {
    const a = this.a, g = a.game; this.melee = true; this.cfg.meleeDmg = 20; this.runSpeed = 3.2; this.shieldChance = 0; this.dodgeChance = 0;
    super.update(dt);
  }
}
