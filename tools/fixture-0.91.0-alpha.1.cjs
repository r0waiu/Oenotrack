// Base de test 0.91.0-alpha.1 (données fictives) : la base 0.90.0-alpha.1 « extracteurs » ouverte par cette version, avec le lot 6 de
// l'audit complet — un matériel réformé encore désigné par une ligne du plan de nettoyage (plus de tâche, historique gardé), une entrée
// du journal d'hygiène avec le lot du fournisseur et la date de péremption du produit, un produit de maintenance au stock suivi utilisé
// dans une intervention (sortie de stock liée).
// → test/fixtures/base-0.91.0-alpha.1-coherence.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, equipementSave, planEntreeSave, hygieneSave, maintProduitSave, maintMouvementSave, maintInterventionSave, maintStock, planTaches, hygLotsDuProduit };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.90.0-alpha.1-extracteurs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
// matériel fictif, désigné par une ligne du plan (chaque semaine), puis réformé
const eq = ok(L.equipementSave(d, null, { label: 'Pompe fictive 91', categorie: 'transfert' }), 'matériel');
const action = (d.lists.actionsHygiene.find((a) => a.id === 'desinfection') || d.lists.actionsHygiene[0]).id;
ok(L.planEntreeSave(d, { libelle: 'Pompe fictive 91', actionId: action, zone: 'cuverie', cible: { type: 'equipements', ids: [eq.id] }, frequences: [{ type: 'periodique', jours: 7 }], derniere: '2026-10-01', controle: 'visuel', danger: 'biologique' }), 'ligne du plan');
const avant = L.planTaches(d, '2026-12-09').filter((x) => /Pompe fictive 91/.test(x.msg || '')).length; if (!avant) throw new Error('aucune tâche avant la réforme');
ok(L.equipementSave(d, eq.id, { ...d.lists.equipements.find((e) => e.id === eq.id), etat: 'reforme' }), 'réforme');
if (L.planTaches(d, '2026-12-09').some((x) => /Pompe fictive 91/.test(x.msg || ''))) throw new Error('tâche encore là après la réforme');
// journal d'hygiène : lot du fournisseur et péremption
const ph = d.produitsHygiene.find((p) => p.id !== 'ph-eau' && !p.archive); const ct = d.contenants.find((c) => c.statut !== 'archive');
ok(L.hygieneSave(d, { date: '2026-12-02', cibleType: 'contenant', cibleId: ct.id, actionId: action, produits: [{ produitId: ph.id, conc: 1, numLot: 'HY-91-A', peremption: '2027-06-30' }], methode: 'essai fictif', operateur: 'Essai' }), 'entrée d’hygiène');
if (L.hygLotsDuProduit(d, ph.id).length !== 1) throw new Error('lot du produit d’hygiène');
// produit de maintenance au stock suivi, utilisé dans une intervention
const pm = ok(L.maintProduitSave(d, { nom: 'Graisse fictive 91', unite: 'kg', suiviStock: true, contactAlimentaire: 'oui', usage: 'Joints de vanne' }), 'produit de maintenance');
ok(L.maintMouvementSave(d, { produitId: pm.id, type: 'entree', date: '2026-11-20', qty: 2, numLot: 'GR-91' }, null, ''), 'entrée de stock');
const autre = d.lists.equipements.find((e) => e.id !== eq.id && e.etat !== 'reforme');
ok(L.maintInterventionSave(d, { date: '2026-12-03', equipementId: autre.id, type: 'preventive', interventions: 'Graissage fictif', intervenant: 'Interne', produits: [{ produitId: pm.id, qty: 0.5, numLot: 'GR-91' }] }, null, ''), 'intervention');
if (Math.abs(L.maintStock(d, pm.id) - 1.5) > 1e-9) throw new Error('stock : ' + L.maintStock(d, pm.id));
d.meta.modifLe = '2026-12-09T12:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.91.0-alpha.1-coherence.json'), JSON.stringify(d));
console.log('base-0.91.0-alpha.1-coherence.json :', L.APP_VERSION, '· matériel', d.lists.equipements.length, '· hygiène', d.hygiene.length, '· interventions', d.maintenance.length, '· mouvements', d.mouvementsMaintenance.length);
