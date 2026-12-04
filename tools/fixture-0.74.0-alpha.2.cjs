// Base de test 0.74.0-alpha.2 (données fictives) : la base 0.74.0-alpha.1 rouverte par cette version, puis une opération fictive saisie sur
// « l'ordinateur » pendant que la connexion Google était expirée (aucune donnée nouvelle dans la base : le bandeau et la fenêtre d'ouverture
// ne gardent rien ; seule la clé de session « oenotrack-cloud-ouverture ») → test/fixtures/base-0.74.0-alpha.2-synchro.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.1-fiches.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
// cuve renommée sur l'ordinateur (modification datée de la saisie), comme une saisie qui attend d'être envoyée
const c = d.contenants.find((x) => x.id === 'c74-fiche'); c.nom = 'Cuve fictive 74 (saisie sur l’ordinateur)'; c.maj = '2027-05-10T08:00:00Z';
d.meta.modifLe = '2027-05-10T08:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.2-synchro.json'), JSON.stringify(d));
console.log('base-0.74.0-alpha.2-synchro.json :', L.APP_VERSION);
