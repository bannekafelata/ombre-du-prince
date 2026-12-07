// ============================================================================
// Sauvegarde locale (localStorage) : sauvegarde automatique après chaque
// mission et aux moments clés, sauvegarde manuelle, paramètres séparés.
// ============================================================================
'use strict';

const SETTINGS_KEY = 'odp_settings_v1';
const SAVE_PREFIX = 'odp_save_v1_';

class SaveManager {
  constructor(game) { this.game = game; }
  static defaults() {
    const lowEnd = (navigator.hardwareConcurrency || 4) <= 2 || /Mobi|Android/i.test(navigator.userAgent);
    return { quality: lowEnd ? 'low' : 'high', sensitivity: 1, invertY: false, fov: 72, volMaster: 0.8, volMusic: 0.55, volSfx: 0.85, voices: true, subtitles: true, layout: 'azerty', bindings: null, showFps: false, lockAssist: true };
  }
  static loadSettings() {
    let s = {}; try { s = JSON.parse(localStorage.getItem(SETTINGS_KEY) || '{}') || {}; } catch (e) { s = {}; }
    return Object.assign(SaveManager.defaults(), s);
  }
  saveSettings() { try { const s = Object.assign({}, this.game.settings, { bindings: Input.bindings }); localStorage.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch (e) { console.warn(e); } }
  write(slot, label) {
    const g = this.game, P = g.player, S = g.state;
    if (P.dead) return false;
    S.pos = { x: +P.safePos.x.toFixed(2), y: +P.safePos.y.toFixed(2), z: +P.safePos.z.toFixed(2), yaw: +P.yaw.toFixed(3) };
    S.cameraMode = g.camera.mode;
    const data = { v: 1, label: label || 'Sauvegarde', date: Date.now(), chapter: S.chapter, level: S.level, playTime: S.playTime, zone: g.world.currentZone && g.world.zones[g.world.currentZone] ? g.world.zones[g.world.currentZone].name : '', state: S };
    try { localStorage.setItem(SAVE_PREFIX + slot, JSON.stringify(data)); return true; } catch (e) { g.ui.toast('Échec de la sauvegarde : stockage local indisponible.', 3); return false; }
  }
  autosave(label) { if (this.write('auto', label)) this.game.ui.saveIcon('Sauvegarde automatique'); }
  manual() { if (this.write('manual', 'Sauvegarde manuelle')) { this.game.ui.toast('Partie sauvegardée.', 2); return true; } return false; }
  read(slot) { try { const d = JSON.parse(localStorage.getItem(SAVE_PREFIX + slot) || 'null'); return d && d.state ? d : null; } catch (e) { return null; } }
  has(slot) { return !!this.read(slot); }
  latest() { const a = this.read('auto'), m = this.read('manual'); if (!a) return m ? 'manual' : null; if (!m) return 'auto'; return a.date >= m.date ? 'auto' : 'manual'; }
  wipe() { localStorage.removeItem(SAVE_PREFIX + 'auto'); localStorage.removeItem(SAVE_PREFIX + 'manual'); }
}
