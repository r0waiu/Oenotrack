// Base de test 0.85.0-alpha.3 (données fictives) : la base 0.85.0-alpha.2 « charte » ouverte par cette version, avec la charte
// « Inox » (réglage commun settings.charte) : les icônes des impressions, PDF et fichiers exportés suivent aussi la charte (CSS),
// rien de nouveau dans la base. → test/fixtures/base-0.85.0-alpha.3-papier.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.2-charte.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'inox';
d.meta.modifLe = '2027-06-18T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.3-papier.json'), JSON.stringify(d));
console.log('base-0.85.0-alpha.3-papier.json :', L.APP_VERSION, '· charte', d.settings.charte);
