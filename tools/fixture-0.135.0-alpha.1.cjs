// Base de test 0.135.0-alpha.1 (données fictives) : la base 0.134.0-alpha.1 « comptes » avec les contrats d'achat et la coopérative
// activés — « Lefèvre Père & Fils » sous contrat pluriannuel (10 000 kg de Chardonnay par campagne, 2025 à 2029, prix fixe, quatre
// échéances champenoises dont la première payée) ; « EARL Marchand » sous contrat ponctuel 2026 (3 000 kg du cru de Vincelles : livraison
// au-delà de la tolérance, et une livraison d'un autre cru signalée hors contrat) ; « GAEC des Crayères » associé coopérateur n° 12.
// → test/fixtures/base-0.135.0-alpha.1-contrats.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, apporteurSave, caReglageSet, caSave, caAvenantSave, caEcheancesSet, caEcheancesProposees, caEcheancePayer };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.134.0-alpha.1-comptes.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const T = '2026-12-18T09:00:00Z';
ok(L.caReglageSet(d, { actif: true, cooperative: true, retrait: 'Retrait notifié par lettre recommandée au moins trois mois avant l’échéance (exemple fictif).', prix: 'Acompte à la livraison, complément de prix après l’assemblée générale (exemple fictif).' }, '', T), 'option');
const P = (nom) => d.apporteurs.find((x) => x.nom === nom);
const lef = P('Lefèvre Père & Fils'); const mar = P('EARL Marchand'); const gaec = P('GAEC des Crayères');
const c1 = ok(L.caSave(d, { partenaireId: lef.id, type: 'pluriannuel', statut: 'enregistre', numeroInterpro: 'CIVC-FICTIF-2025-0042', enregistreLe: '2025-07-02', dateSignature: '2025-06-20', campagneDebut: 2025, campagneFin: 2029,
  objet: { produit: 'raisins', unite: 'kg', quantite: '10000', cepageIds: ['chard'] }, prix: { mode: 'fixe', valeur: '7,5', unite: 'kg', paiement: 'champagne4', texte: 'Prix fictif.' }, reserveProp: true }, null, '', T), 'contrat 1');
const c2 = ok(L.caSave(d, { partenaireId: mar.id, type: 'ponctuel', statut: 'signe', dateSignature: '2026-08-15', campagneDebut: 2026, campagneFin: 2026,
  objet: { produit: 'raisins', unite: 'kg', quantite: '3000', cruIds: ['cru-vincelles'] }, prix: { mode: 'fixe', valeur: '7', unite: 'kg', paiement: 'libre' } }, null, '', T), 'contrat 2');
ok(L.caAvenantSave(d, c1.id, { date: '2026-08-01', campagne: '2026', quantite: '9000', motif: 'Gel de printemps (exemple fictif)' }, null, '', T), 'avenant');
const C1 = d.contratsAchat.find((c) => c.id === c1.id);
ok(L.caEcheancesSet(d, c1.id, 2026, L.caEcheancesProposees(C1, 2026)), 'échéances');
ok(L.caEcheancePayer(d, c1.id, 2026, d.contratsAchat.find((c) => c.id === c1.id).paiements[2026][0].id, '2026-12-05', 'VIR-FICTIF-01'), 'payée');
ok(L.apporteurSave(d, { ...gaec, associe: { numero: '12', adhesion: '2020-03-01', parts: [{ categorie: 'Parts sociales d’activité', nombre: '40', valeur: '15,25' }], engagement: { type: 'total', duree: '5', surfaceHa: '1,25' } } }, gaec.id), 'associé');
d.settings.charte = 'bordeaux';
d.meta.modifLe = '2026-12-18T22:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.135.0-alpha.1-contrats.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, c1.numero, c2.numero);
