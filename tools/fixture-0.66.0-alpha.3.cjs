// Base de test 0.66.0-alpha.3 (données fictives) : la base 0.66.0-alpha.2 rouverte par cette version (bandeau d'installation retiré : aucun
// changement de format, tout est propre à l'appareil) avec la charte « Terroirs » → test/fixtures/base-0.66.0-alpha.3-installation.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.2-codification.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'terroirs';
d.meta.modifLe = '2027-01-24T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.3-installation.json'), JSON.stringify(d));
console.log('base-0.66.0-alpha.3-installation.json :', L.APP_VERSION, '· charte', d.settings.charte);
