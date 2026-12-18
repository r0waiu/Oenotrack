// Base de test 0.138.0-alpha.1 (données fictives) : le jeu d'exemple avec des comptes de partenaires reliés aux opérations — réception de vin
// d'un client (mouvement « Confié » et lot attribué d'office), entrée de moûts de deux partenaires dans une même cuve (part du lot attribuée),
// expédition rendue au client, réception de flacons et vente de flacons au client, mise en carton pour le client, transfert entre deux clients,
// part d'un lot attribuée à la main, vente de flacons saisie dans la DRM. Horloge fixe (même fichier quel que soit le jour).
// → test/fixtures/base-0.138.0-alpha.1-comptes-relies.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, exempleDonnees, replay, getR, opSave, habillageSave, pcTransfertSave, pcAttribuer, drmProduitsDe, drmProduitDuLot, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const C = (o) => JSON.parse(JSON.stringify(o)); const must = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
let d; try {
  d = L.normalizeDb(L.exempleDonnees()); L.syncConfig(d);
  const cl = d.apporteurs.find((a) => /Coteaux Gris/.test(a.nom)); const he = d.apporteurs.find((a) => a.nom === 'Domaine Hennequin'); he.compte = { client: true, relation: 'stockage' };
  const cont = (nom) => { const c = d.contenants.find((x) => x.nom === nom); if (!c) throw new Error(nom); return c; };
  const cep = d.lists.cepages[0].id; const fra = d.lists.fractions[0].id;
  // 1. réception de vin du client, reliée
  const r1 = must(L.opSave(d, { type: 'reprise', date: '2026-12-12', apporteurId: cl.id, origine: 'achat', sousType: 'entree_vin', contenantId: cont('Bac D1').id, volL: 900, ref: 'BR-2612-07', lotSpec: { code: 'CG25-02', millesime: '2025', type: 'vin_reserve', qualifId: 'conv', couleur: 'blanc' }, compte: { actif: true } }), 'réception');
  // 2. entrée de moûts : le client et un autre partenaire dans une même cuve
  const c2 = cont('Bac D2'); const ent = (ap, v, i) => ({ numLot: `MC${i}`, apporteurId: ap, apporteurs: [{ id: ap }], couleur: 'blanc', cepageId: cep, fractionId: fra, qualifId: 'conv', millesime: '2026', volL: v, dests: [{ contenantId: c2.id, volL: v }], partId: `pa${i}` });
  must(L.opSave(d, { type: 'entree_mout', date: '2026-12-13', apporteurId: cl.id, millesime: '2026', entrees: [ent(cl.id, 600, 1), ent(he.id, 400, 2)], partenaires: [{ id: 'pa1', apporteurId: cl.id, ref: 'B-01', lignes: [] }, { id: 'pa2', apporteurId: he.id, ref: 'B-02', lignes: [] }], lots: [{ contenantId: c2.id, code: 'MCG26-01', designation: 'MCG26-01' }], compte: { actif: true } }), 'moûts');
  // 3. expédition rendue au client
  const por = Object.values(L.getR(C(d)).portions).find((p) => p.lotId === r1.op.lotId);
  must(L.opSave(d, { type: 'sortie', date: '2026-12-14', portionId: por.id, volL: 400, destinataire: 'Domaine des Coteaux Gris', ref: 'DAE-FICTIF-01', compte: { actif: true, partenaireId: cl.id } }), 'expédition');
  // 4. réception de flacons du client, vente de flacons sur lattes au client, mise en carton pour le client
  const r4 = must(L.opSave(d, { type: 'reprise', date: '2026-12-15', apporteurId: cl.id, origine: 'retour', flacons: [{ format: 'bouteille', nb: 600, etat: 'lattes' }, { format: 'magnum', nb: 50, etat: 'degorges' }], lotSpec: { code: 'CGF-01', millesime: '2024', type: 'cuvee_tirage', qualifId: 'conv', couleur: 'blanc' }, compte: { actif: true } }), 'flacons');
  must(L.opSave(d, { type: 'casse', sousType: 'vente_lattes', date: '2026-12-16', sourceLotId: r4.op.lotId, nb: 100, format: 'bouteille', motif: 'rendu au client', sortie: { nature: 'vente', destinataireId: cl.id }, compte: { actif: true } }), 'vente');
  must(L.habillageSave(d, { type: 'carton', date: '2026-12-17', source: { type: 'fini', id: r4.op.lotFiniId }, nb: 30, code: 'CART-CG-01', parCarton: 6, destinataire: 'Domaine des Coteaux Gris', compte: { actif: true, partenaireId: cl.id } }, null, { par: '' }), 'carton');
  // 5. transfert de 300 L de vin blanc 2025 au second client ; part d'un lot attribuée à la main
  const cat = d.comptesMouvements.find((m) => m.lie && m.lie.id === r1.op.id).cat;
  must(L.pcTransfertSave(d, { date: '2026-12-17', de: cl.id, vers: he.id, cat, volL: 300, piece: 'CONV-FICTIVE' }, null, '', '2026-12-18T10:00:00Z'), 'transfert');
  // 6. vente de flacons saisie dans la DRM (déduite du stock de la cave)
  const fini = d.lotsFinis.find((f) => f.id === r4.op.lotFiniId); const prod = L.drmProduitDuLot(d, L.drmProduitsDe(d), [L.getR(C(d))], fini.sourceLotId, {});
  d.drmSorties = [...(d.drmSorties || []), { id: `M:2026-12|${prod}`, periode: 'M:2026-12', produitId: prod, ventesFrance: 12 }];
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
const R = L.replay(d); if ((R.illisibles || []).length) throw new Error('Opération illisible');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.138.0-alpha.1-comptes-relies.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.ops.length} opérations, ${(d.comptesMouvements || []).length} mouvements (${d.comptesMouvements.filter((m) => m.lie).length} reliés, ${d.comptesMouvements.filter((m) => m.transfert).length} de transfert), ${(d.comptesAttributions || []).length} attributions, ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
