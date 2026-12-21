// Base de test 0.160.0-alpha.1 (données fictives) : la base de test de la 0.159.0-alpha.1 avec un plan de maintenance à échéances multiples
// (compteur d'une pompe, kilos d'un pressoir, moments du chai), des relevés de compteur, une intervention dont le contrôle de remise en
// service et le nettoyage restent à faire, une autre contrôlée, une ligne sans alerte, des délais propres et un produit prévu.
// Dates fixes. → test/fixtures/base-0.160.0-alpha.1-maintenance.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, maintEntreeSave, maintInterventionSave, compteurReleveSave, equipementSave, maintRemisePoints, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const J = '2026-12-21'; const LE = '2026-12-21T09:00:00.000Z';
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.159.0-alpha.1-produits-maintenance.json'), 'utf8'))); L.syncConfig(d);
const eq = (id) => d.lists.equipements.find((e) => e.id === id); const gr = d.produitsMaintenance[0].id;
ok(L.equipementSave(d, 'pompe', { label: eq('pompe').label, compteur: { unite: 'h', rappelJours: '90' } }));
[['2026-03-02', '100'], ['2026-09-01', '420'], ['2026-12-01', '596']].forEach(([date, valeur]) => ok(L.compteurReleveSave(d, { equipementId: 'pompe', date, valeur, notes: '' }, null, '', LE)));
const nommer = (id, x) => { const i = d.planMaintenance.findIndex((e) => e.id === x); d.planMaintenance[i].id = id; };
nommer('pmf-pompe', ok(L.maintEntreeSave(d, { libelle: 'Garnitures de la pompe (fictif)', equipementIds: ['pompe'], type: 'preventive', frequence: { n: '1', unite: 'an' }, derniere: '2026-03-02', interventions: 'Changer les garnitures, graisser.', intervenant: 'Interne', declencheurs: [{ type: 'compteur', seuil: '500' }], delais: { avant: '45', nonConforme: '60' }, produits: [{ produitId: gr, qty: '1' }] })).id);
nommer('pmf-press', ok(L.maintEntreeSave(d, { libelle: 'Toile du pressoir (fictif)', equipementIds: ['pressoir'], type: 'preventive', sansCalendrier: true, declencheurs: [{ type: 'usage', mesure: 'kg', seuil: '1000000' }, { type: 'moment', moment: 'apresVendanges' }], interventions: 'Contrôler la toile.', intervenant: 'Interne' })).id);
nommer('pmf-muet', ok(L.maintEntreeSave(d, { libelle: 'Compresseur sans alerte (fictif)', equipementIds: [d.lists.equipements.find((e) => /^Compresseur/.test(e.label)).id], type: 'reglementaire', frequence: { n: '1', unite: 'mois' }, derniere: '2026-01-10', alertes: false })).id);
const pts = L.maintRemisePoints(d, null).map((p) => ({ ...p, v: 'ok' }));
ok(L.maintInterventionSave(d, { date: '2026-12-16', entreeId: '', equipementId: 'pompe', type: 'preventive', statut: 'faite', interventions: 'Contrôle du presse-étoupe (fictif)', intervenant: 'Interne', resultat: 'conforme', operateurs: [], notes: '', compteur: '604', remise: { statut: 'attendue', points: pts.slice(0, 2) }, nettoyage: { actionId: 'nettoyage' } }, null, ''));
ok(L.maintInterventionSave(d, { date: '2026-12-17', entreeId: '', equipementId: 'filtre', type: 'preventive', statut: 'faite', interventions: 'Joints changés (fictif)', intervenant: 'Interne', resultat: 'conforme', operateurs: [], notes: '', remise: { statut: 'faite', points: pts.map((p) => (p.id === 'graisse' ? { ...p, v: 'so' } : p)), par: 'Camille (fictif)', date: '2026-12-18', observations: 'Essai à l’eau' } }, null, ''));
const dates = (x) => { ['le', 'maj'].forEach((k) => { if (typeof x[k] === 'string' && x[k] > '2026-12-21') x[k] = LE; }); ['modifLe', 'cree', 'creeLe'].forEach((k) => { if (x[k]) x[k] = x[k].length > 10 ? LE : J; }); };
[...d.maintenance, ...d.compteursReleves, ...d.planMaintenance, ...d.lists.equipements].forEach(dates);
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.160.0-alpha.1-maintenance.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, d.compteursReleves.length, d.maintenance.filter((m) => m.remise).map((m) => m.id).join());
