// Banc de test : charge le jeu dans Chromium sans interface et exécute un scénario.
// usage: node run.js <url> <scenario.js> <préfixe captures>
const puppeteer = require('puppeteer-core');
(async () => {
  const [url, scriptFile, out] = process.argv.slice(2);
  const b = await puppeteer.launch({ executablePath: process.env.CHROME || '/usr/bin/google-chrome', headless: 'new', args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--window-size=1280,720', '--allow-file-access-from-files'] });
  const p = await b.newPage(); await p.setViewport({ width: 1280, height: 720 });
  const logs = []; p.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') logs.push(m.type() + ': ' + m.text()); }); p.on('pageerror', e => logs.push('pageerror: ' + e.message));
  const t0 = Date.now(); await p.goto(url);
  await p.waitForFunction('window.__ready||(window.__errors&&window.__errors.length)', { timeout: 300000 });
  console.log('boot ms', Date.now() - t0);
  const steps = require(require('path').resolve(scriptFile));
  let shot = 0;
  const api = { p, shot: async (name) => { const f = out + '_' + (shot++) + '_' + name + '.png'; await p.screenshot({ path: f }); console.log('shot', f); }, ev: (fn, ...a) => p.evaluate(fn, ...a), sleep: ms => new Promise(r => setTimeout(r, ms)), log: (...a) => console.log(...a) };
  try { await steps(api); } catch (e) { console.log('STEP FAIL', e.message); }
  const errs = await p.evaluate('window.__errors||[]'); console.log('PAGE ERRORS', errs.length); errs.slice(0, 15).forEach(e => console.log(' ', e.slice(0, 700)));
  console.log('CONSOLE', logs.length); logs.slice(0, 20).forEach(l => console.log(' ', l.slice(0, 400)));
  await b.close();
})();
