// Base de test 0.85.0-alpha.2 (données fictives) : la base 0.85.0-alpha.1 « icônes » ouverte par cette version, avec la charte
// « Bordeaux » (réglage commun settings.charte) : les couleurs des icônes suivent la charte (CSS généré par tools/chartes.py),
// rien de nouveau dans la base. → test/fixtures/base-0.85.0-alpha.2-charte.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.1-icones.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'bordeaux';
d.meta.modifLe = '2027-06-15T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.2-charte.json'), JSON.stringify(d));
console.log('base-0.85.0-alpha.2-charte.json :', L.APP_VERSION, '· charte', d.settings.charte);
