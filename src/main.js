// ============================================================================
// Point d'entrée : chargement avec progression réelle, démarrage du jeu,
// affichage des erreurs éventuelles.
// ============================================================================
'use strict';
(function () {
  const showErr = (msg) => { window.__errors = (window.__errors || []).concat(msg); let b = document.getElementById('errbox'); if (!b) { b = document.createElement('div'); b.id = 'errbox'; document.body.appendChild(b); } b.textContent += msg + '\n'; };
  window.addEventListener('error', e => showErr((e.message || 'Erreur') + ' @ ' + (e.filename || '').split('/').pop() + ':' + e.lineno));
  window.addEventListener('unhandledrejection', e => showErr('Promesse rejetée : ' + (e.reason && (e.reason.stack || e.reason.message) || e.reason)));
  const start = async () => {
    const canvas = document.getElementById('game');
    // WebGL disponible ?
    const test = document.createElement('canvas'); if (!(test.getContext('webgl2') || test.getContext('webgl'))) { document.getElementById('load-label').textContent = 'WebGL est indisponible dans ce navigateur : le jeu ne peut pas démarrer.'; return; }
    const game = window.__game = new Game(canvas);
    const ui = { loading: (p, l) => { document.querySelector('#load-bar i').style.width = Math.round(p * 100) + '%'; document.getElementById('load-label').textContent = l + ' — ' + Math.round(p * 100) + ' %'; } };
    try { await game.boot((p, l) => ui.loading(p, l)); window.__ready = true; }
    catch (e) { console.error(e); showErr('Échec du chargement : ' + (e.stack || e)); }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
})();
