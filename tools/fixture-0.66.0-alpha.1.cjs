// Base de test 0.66.0-alpha.1 (données fictives) : la base 0.65.0-alpha.2 rouverte par cette version (installation sur chaque système : aucun
// changement de format, le bandeau est propre à l’appareil) avec la charte « Bordeaux » choisie → test/fixtures/base-0.66.0-alpha.1-installation.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.65.0-alpha.2-logo.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'bordeaux';
d.meta.modifLe = '2027-01-18T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.1-installation.json'), JSON.stringify(d));
console.log('base-0.66.0-alpha.1-installation.json :', L.APP_VERSION, '· charte', d.settings.charte);
