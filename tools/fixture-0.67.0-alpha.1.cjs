// Base de test 0.67.0-alpha.1 (données fictives) : la base 0.66.0-alpha.4 rouverte par cette version, puis un plan de nettoyage tiré de
// documents fictifs (réponse de l'IA simulée) : un local et un produit d'hygiène créés « à vérifier », deux lignes du plan avec leur trace,
// leur document source et la mention « à vérifier » → test/fixtures/base-0.67.0-alpha.1-nettoyage.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, iaNettoyageDocsLire, iaNettoyageCochesDefaut, iaNettoyageDocsAppliquer, setNID: (x) => { NID_SUFFIXE = x; } };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.4-journal.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d); L.setNID('-fx67');
const rep = { lignes: [
  { zone: 'cuverie', libelle: 'Cuves inox (protocole fictif)', cible: { type: 'contenants', formes: ['cuve'] }, action: 'desinfection', quand: [{ type: 'avantRemplissage' }], produits: [{ produit: 'N1', conc: 0.5, concUnite: '%' }], mode: 'Pulvériser, laisser agir, rincer.', contact: '10 min', controle: 'peroxyde', attendu: '0', responsable: 'Caviste', source: 'protocole-fictif.docx' },
  { zone: 'autre', libelle: 'Bacs de réception (protocole fictif)', cible: { type: 'locaux', locaux: ['L1'] }, action: 'nettoyage', quand: [{ type: 'apresVendanges' }], produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], source: 'protocole-fictif.docx' }],
  produits: [{ code: 'N1', nom: 'Désinfectant fictif PX', type: 'desinfectant', fabricant: 'Fabricant fictif', concMin: 0.3, concMax: 0.5, concUnite: '%', contact: '10 min', rincage: 'oui', source: 'ft-fictive.pdf' }],
  locaux: [{ code: 'L1', label: 'Bacs de réception (fictifs)', source: 'protocole-fictif.docx' }] };
const x = L.iaNettoyageDocsLire(d, rep); const C = L.iaNettoyageCochesDefaut(x);
const r = L.iaNettoyageDocsAppliquer(d, { lignes: x.lignes.filter((y) => C.lignes.includes(y.i)).map((y) => y.spec), produits: x.produits.filter((p) => C.produits.includes(p.code)), locaux: x.locaux.filter((l) => C.locaux.includes(l.code)), trace: { usage: 'planNettoyageDocs', modele: 'modele-fictif', fournisseur: 'anthropic', le: '2027-02-01T10:00:00Z' } });
if (!r.ok || r.n !== 2) throw new Error(`fixture : ${r.msg || r.n}`);
d.settings.charte = 'bordeaux';
d.meta.modifLe = '2027-02-01T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.67.0-alpha.1-nettoyage.json'), JSON.stringify(d));
console.log('base-0.67.0-alpha.1-nettoyage.json :', L.APP_VERSION, '·', r.n, 'lignes,', r.produits.length, 'produit,', r.locaux.length, 'local');
