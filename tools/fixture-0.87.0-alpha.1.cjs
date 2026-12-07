// Base de test 0.87.0-alpha.1 (données fictives) : la base 0.86.0-alpha.1 « icônes » ouverte par cette version, puis une note fictive
// sur une entrée d'hygiène. L'enregistreur de stabilité ne met rien dans la base (relevés sur l'appareil seulement) : la base doit s'ouvrir
// à l'identique dans la 0.86.0-alpha.1. → test/fixtures/base-0.87.0-alpha.1-stabilite.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.86.0-alpha.1-icones.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const h = (d.hygiene || [])[1] || (d.hygiene || [])[0]; if (!h) throw new Error('fixture : aucune entrée d’hygiène'); h.notes = 'Rinçage contrôlé (note fictive 0.87)';
d.meta.modifLe = '2027-06-24T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.87.0-alpha.1-stabilite.json'), JSON.stringify(d));
console.log('base-0.87.0-alpha.1-stabilite.json :', L.APP_VERSION, JSON.stringify({ note: h.notes }));
