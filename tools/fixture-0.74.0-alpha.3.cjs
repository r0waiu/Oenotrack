// Base de test 0.74.0-alpha.3 (données fictives) : la base 0.74.0-alpha.2 rouverte par cette version, puis une note fictive saisie sur
// « le téléphone » juste après la reconnexion Google au premier clic (aucune donnée nouvelle dans la base : la reconnexion ne garde rien)
// → test/fixtures/base-0.74.0-alpha.3-reconnexion.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.2-synchro.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
// note saisie sur le téléphone après la reconnexion (modification datée)
const c = d.contenants.find((x) => x.id === 'c74-fiche'); c.notes = 'Note fictive saisie après la reconnexion'; c.maj = '2027-05-12T08:00:00Z';
d.meta.modifLe = '2027-05-12T08:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.3-reconnexion.json'), JSON.stringify(d));
console.log('base-0.74.0-alpha.3-reconnexion.json :', L.APP_VERSION);
