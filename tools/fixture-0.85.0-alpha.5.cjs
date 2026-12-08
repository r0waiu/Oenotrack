// Base de test 0.85.0-alpha.5 (données fictives) : la base 0.85.0-alpha.4 « sombre » ouverte par cette version, avec la charte
// « Œnotrack » (réglage commun settings.charte) : minuterie du logo animé corrigée (interface seulement),
// rien de nouveau dans la base. → test/fixtures/base-0.85.0-alpha.5-logo.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.4-sombre.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'oenotrack';
d.meta.modifLe = '2027-06-24T08:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.5-logo.json'), JSON.stringify(d));
console.log('base-0.85.0-alpha.5-logo.json :', L.APP_VERSION, '· charte', d.settings.charte);
