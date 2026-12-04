// Base de test 0.76.0-alpha.1 (données fictives) : la base 0.75.0-alpha.1 rouverte par cette version, avec les onglets ouverts au
// démarrage et à la connexion réglés sur deux des cinq espaces métier (« bouteilles », « qualite ») et une entrée d'hygiène fictive
// → test/fixtures/base-0.76.0-alpha.1-espaces.json ; la refonte de l'interface ne touche pas aux données ; les noms tout en capitales
// (intrants, produits, fournisseurs) sont mis en forme une fois par normalizeDb, trace dans settings.nomsCasse076
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, ongletDefautSet, hygieneSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.75.0-alpha.1-remplir.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
ok(L.ongletDefautSet(d, 'bouteilles', 'demarrage'), 'démarrage');
ok(L.ongletDefautSet(d, 'qualite', 'connexion'), 'connexion');
const c = d.contenants.find((x) => x.nom === 'Cuve fictive 75 A'); const a = (d.lists.actionsHygiene[0] || {}).id;
ok(L.hygieneSave(d, { date: '2027-05-26', cibleType: 'contenant', cibleId: c.id, actionId: a, notes: 'Rinçage fictif (0.76)' }), 'hygiène');
d.meta.modifLe = '2027-05-26T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.76.0-alpha.1-espaces.json'), JSON.stringify(d));
console.log('base-0.76.0-alpha.1-espaces.json :', L.APP_VERSION, d.settings.ongletDefaut, d.settings.ongletConnexion, d.hygiene.length, 'noms mis en forme :', ((d.settings.nomsCasse076 || {}).changements || []).length);
