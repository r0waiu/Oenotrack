// Base de test 0.68.0-alpha.1 (données fictives) : la base 0.67.0-alpha.2 rouverte par cette version, puis un plan de nettoyage proposé par
// l'IA dont la réponse avait une ligne hors format (moment « tous les 0 jours ») : validation souple — la ligne fautive est écartée, l'autre
// est gardée et enregistrée → test/fixtures/base-0.68.0-alpha.1-souple.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, IA_NETTOYAGE_DOCS_SCHEMA, iaSchemaValider, iaNettoyageDocsLire, iaNettoyageCochesDefaut, iaNettoyageDocsAppliquer, setNID: (x) => { NID_SUFFIXE = x; } };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.67.0-alpha.2-audit.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d); L.setNID('-fx681');
const reponse = { lignes: [
  { zone: 'cuverie', libelle: 'Cuves : détartrage trimestriel (protocole fictif 3)', cible: { type: 'contenants', formes: ['cuve'] }, action: 'detartrage', quand: [{ type: 'periodique', jours: 90 }], source: 'protocole-fictif-3.txt' },
  { zone: 'cuverie', libelle: 'Ligne fautive : tous les 0 jours', cible: { type: 'contenants', formes: ['cuve'] }, action: 'nettoyage', quand: [{ type: 'periodique', jours: 0 }], source: 'protocole-fictif-3.txt' }] };
const v = L.iaSchemaValider(L.IA_NETTOYAGE_DOCS_SCHEMA, reponse);
if (!v.ok || v.valeur.lignes.length !== 1 || v.ecartes.length !== 1) throw new Error(`fixture : validation souple ${JSON.stringify(v.erreurs || v.ecartes)}`);
const x = L.iaNettoyageDocsLire(d, v.valeur); if (process.env.DBG) console.log(JSON.stringify(x.lignes)); const C = L.iaNettoyageCochesDefaut(x);
const r = L.iaNettoyageDocsAppliquer(d, { lignes: x.lignes.filter((y) => C.lignes.includes(y.i)).map((y) => y.spec), produits: [], locaux: [], trace: { usage: 'planNettoyageDocs', modele: 'modele-fictif', fournisseur: 'gemini', le: '2027-02-05T10:00:00Z' } });
if (!r.ok || r.n !== 1) throw new Error(`fixture : ${r.msg || r.n}`);
d.settings.charte = 'terroir'; d.meta.modifLe = '2027-02-05T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.68.0-alpha.1-souple.json'), JSON.stringify(d));
console.log('base-0.68.0-alpha.1-souple.json :', L.APP_VERSION, '· ligne', r.ids[0], '· écartées', v.ecartes.length);
