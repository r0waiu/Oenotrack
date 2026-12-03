// Base de test 0.68.0-alpha.3 (données fictives) : la base 0.68.0-alpha.2 rouverte par cette version, puis une veille des textes
// réglementaires gardée : un texte consulté et à jour, un texte que le modèle n'a pas pu consulter (« non vérifié en ligne », jamais « à jour »)
// → test/fixtures/base-0.68.0-alpha.3-consignes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, veilleTextesListe, iaVeilleTextesLire, veilleTextesSet, IA_VEILLE_TEXTES_SCHEMA, iaSchemaValider };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.68.0-alpha.2-format.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const [a, b] = L.veilleTextesListe();
const reponse = { textes: [{ id: a.id, trouve: false, verifie: true, version: null, date: null, url: null, remarque: 'Version relue toujours en vigueur (fictif).' }, { id: b.id, trouve: false, verifie: false, version: null, date: null, url: null, remarque: null }] };
const v = L.iaSchemaValider(L.IA_VEILLE_TEXTES_SCHEMA, reponse); if (!v.ok) throw new Error(`fixture : ${JSON.stringify(v.erreurs)}`);
const res = L.iaVeilleTextesLire(v.valeur, [], { par: 'u1', le: '2027-02-10T09:00:00Z' });
if (res[a.id].nonVerifie || !res[b.id].nonVerifie) throw new Error('fixture : non vérifié mal lu');
const r = L.veilleTextesSet(d, res, 'u1'); if (!r.ok || r.n !== 2) throw new Error(`fixture : ${r.msg || r.n}`);
d.settings.charte = 'inox'; d.meta.modifLe = '2027-02-10T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.68.0-alpha.3-consignes.json'), JSON.stringify(d));
console.log('base-0.68.0-alpha.3-consignes.json :', L.APP_VERSION, '·', a.id, 'à jour ·', b.id, 'non vérifié');
