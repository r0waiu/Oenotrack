// Base de test 0.61.0-alpha.1 (données fictives) : la base 0.60.0-alpha.1 rouverte par cette version (identité visuelle : aucun
// changement de format) avec la charte « Bordeaux » choisie (le mode clair / sombre est propre à l’appareil) → test/fixtures/base-0.61.0-alpha.1-identite.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.60.0-alpha.1-chaine.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'bordeaux';
d.meta.modifLe = '2027-01-05T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.61.0-alpha.1-identite.json'), JSON.stringify(d));
console.log('base-0.61.0-alpha.1-identite.json :', L.APP_VERSION, '· charte', d.settings.charte);
