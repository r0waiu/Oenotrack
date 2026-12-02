// Base de test 0.67.0-alpha.2 (données fictives) : la base 0.67.0-alpha.1 rouverte par cette version, puis une ligne du plan de nettoyage
// proposée par l'IA avec une concentration en g/L (unité reconnue, jamais « % » par défaut) → test/fixtures/base-0.67.0-alpha.2-audit.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, iaNettoyageDocsLire, iaNettoyageCochesDefaut, iaNettoyageDocsAppliquer, setNID: (x) => { NID_SUFFIXE = x; } };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.67.0-alpha.1-nettoyage.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d); L.setNID('-fx672');
const x = L.iaNettoyageDocsLire(d, { lignes: [
  { zone: 'pressoir', libelle: 'Pressoir : nettoyage alcalin (protocole fictif)', cible: { type: 'equipements', categorie: 'pressoir' }, action: 'nettoyage', quand: [{ type: 'periodique', jours: 30 }], produits: [{ type: 'alcalin', conc: 20, concUnite: 'g/l' }, { type: 'desinfectant', conc: 2 }], source: 'protocole-fictif-2.txt' }] });
const C = L.iaNettoyageCochesDefaut(x);
const r = L.iaNettoyageDocsAppliquer(d, { lignes: x.lignes.filter((y) => C.lignes.includes(y.i)).map((y) => y.spec), produits: [], locaux: [], trace: { usage: 'planNettoyageDocs', modele: 'modele-fictif', fournisseur: 'anthropic', le: '2027-02-03T10:00:00Z' } });
if (!r.ok || r.n !== 1) throw new Error(`fixture : ${r.msg || r.n}`);
d.settings.charte = 'nuit'; d.meta.modifLe = '2027-02-03T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.67.0-alpha.2-audit.json'), JSON.stringify(d));
console.log('base-0.67.0-alpha.2-audit.json :', L.APP_VERSION, '· ligne', r.ids[0], '· avertissements', x.lignes[0].avert.length);
