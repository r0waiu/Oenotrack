// Base de test 0.83.0-alpha.1 (données fictives) : la base 0.81.0-alpha.1 « plan complet » ouverte par cette version (l'eau, produit de
// nettoyage de base, y est ajoutée une seule fois : fiche ph-eau, nature « eau », trace settings.eauHygiene083), puis
//  - une ligne du plan « Cuves fictives à plusieurs dangers » : rinçage à l'eau (fiche Eau) puis nature « eau », dangers biologique,
//    chimique et revendication (danger = biologique, lu par les versions antérieures) ;
//  - une ligne « Sol fictif à un seul danger » (physique : pas de liste dangers) ;
//  - une entrée du journal d'hygiène avec la fiche Eau.
// → test/fixtures/base-0.83.0-alpha.1-dangers-eau.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, hygieneSave, HYG_EAU_ID };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.81.0-alpha.1-plan-complet.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Cuves fictives à plusieurs dangers', cible: { type: 'contenants', formes: ['cuve'] }, actionId: 'rincage', frequences: [{ type: 'apresTransfert', delai: 1 }],
  produits: [{ produitId: L.HYG_EAU_ID }, { type: 'eau' }], mode: 'Rinçage fictif à l’eau froide puis chaude.', controle: 'ph', attendu: 'pH 7', dangers: ['biologique', 'chimique', 'certification'] }), 'ligne multi-dangers');
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Sol fictif à un seul danger', cible: { type: 'locaux', ids: ['sol_cuverie'] }, actionId: 'nettoyage', frequences: [{ type: 'periodique', jours: 7 }], produits: [{ produitId: L.HYG_EAU_ID }], dangers: ['physique'] }), 'ligne un danger');
const c = (d.contenants || [])[0];
ok(L.hygieneSave(d, { date: '2027-06-10', cibleType: c ? 'contenant' : 'local', cibleId: c ? c.id : 'sol_cuverie', actionId: 'rincage', produits: [{ produitId: L.HYG_EAU_ID, quantite: 200 }], operateur: 'Opérateur fictif' }), 'entrée du journal');
d.meta.modifLe = '2027-06-10T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.83.0-alpha.1-dangers-eau.json'), JSON.stringify(d));
console.log('base-0.83.0-alpha.1-dangers-eau.json :', L.APP_VERSION, JSON.stringify({ eau: d.produitsHygiene.filter((p) => p.origine === 'eau').length, trace: d.settings.eauHygiene083, lignes: d.planNettoyage.filter((e) => /fictif/i.test(e.libelle)).map((e) => [e.libelle, e.danger, e.dangers || null]), hygTypes: (d.lists.hygTypes || []).map((x) => x.id) }));
