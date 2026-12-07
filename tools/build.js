// Construit dist/ombre-du-prince.html : un seul fichier autonome (CSS et JS intégrés).
// usage : node tools/build.js   (depuis la racine du projet, Node 16+ sans dépendance)
const fs = require('fs'), path = require('path');
const root = path.resolve(__dirname, '..');
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace(/<link rel="stylesheet" href="([^"]+)">/g, (m, f) =>
  '<style>\n' + fs.readFileSync(path.join(root, f), 'utf8') + '\n</style>');
let n = 0;
html = html.replace(/<script src="([^"]+)"><\/script>/g, (m, f) => {
  n++;
  const js = fs.readFileSync(path.join(root, f), 'utf8').replace(/<\/script/gi, '<\\/script');
  return '<script>/* ' + f + ' */\n' + js + '\n</script>';
});
fs.mkdirSync(path.join(root, 'dist'), { recursive: true });
const out = path.join(root, 'dist', 'ombre-du-prince.html');
fs.writeFileSync(out, html);
console.log('OK', n, 'scripts intégrés ->', out, (fs.statSync(out).size / 1024).toFixed(0) + ' Ko');
