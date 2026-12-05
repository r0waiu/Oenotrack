// Base de test 0.81.0-alpha.1 (données fictives) : la base 0.80.0-alpha.1 rouverte par cette version, avec
//  - un produit d'hygiène fictif « Désinfectant fictif B » (au choix) ;
//  - une ligne « Cuves fictives (0.81.0-alpha.1) » : zone « habillage » (nouvelle), site, deux contrôles (papier pH + APA), un produit
//    avec plage de concentration 5 à 10 % et un produit au choix, un mode opératoire de plus de 1 200 caractères ;
//  - une action d'hygiène « Dépoussiérage (fictif) » et la présentation d'un document fictif (en-tête, introduction, section)
//    reprises par iaNettoyageDocsAppliquer
// → test/fixtures/base-0.81.0-alpha.1-plan-complet.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, hygProduitSave, hygListe, iaNettoyageDocsAppliquer };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.80.0-alpha.1-exigences.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const pA = L.hygListe(d).find((p) => !p.archive); const pB = ok(L.hygProduitSave(d, { nom: 'Désinfectant fictif B', type: 'desinfectant' }), 'produit');
const mode = `Mode opératoire fictif. ${'Rincer, brosser, rincer encore. '.repeat(45)}Fin du mode opératoire fictif.`;
const r = ok(L.iaNettoyageDocsAppliquer(d, {
  actions: [{ code: 'A1', label: 'Dépoussiérage (fictif)' }],
  lignes: [{ zone: 'habillage', siteId: d.sites[0].id, libelle: 'Cuves fictives (0.81.0-alpha.1)', cible: { type: 'contenants', formes: ['cuve'] }, actionId: '@A1', frequences: [{ type: 'apresTransfert', delai: 1 }],
    produits: [{ produitId: pA.id, conc: 5, concMax: 10, concUnite: '%', choix: [pB.id] }], mode, controle: 'ph', controles: ['ph', 'apa'], attendu: 'pH 7', temperature: 'eau froide', epi: 'gants, lunettes', enregistrement: 'Fiche fictive F-01', responsable: 'Caviste fictif', danger: 'chimique', enregistrer: true, actif: true, source: 'procedure-fictive.pdf' }],
  presentation: { entete: { code: 'PRO-FICTIF-01', version: '3', application: '2027-01-15', redacteur: 'Rédacteur fictif' }, introduction: { titre: 'Introduction (fictive)', lignes: [{ intitule: 'Objet', texte: 'Plan de nettoyage fictif.' }] }, sections: { habillage: 'Section fictive d’habillage' } },
  trace: { usage: 'planNettoyageDocs', modele: 'modele-fictif', fournisseur: 'anthropic' } }), 'IA');
d.meta.modifLe = '2027-06-04T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.81.0-alpha.1-plan-complet.json'), JSON.stringify(d));
const x = d.planNettoyage.find((y) => y.id === r.ids[0]);
console.log('base-0.81.0-alpha.1-plan-complet.json :', L.APP_VERSION, JSON.stringify({ ...x, modeLong: `${(x.modeLong || '').length} car.` }));
