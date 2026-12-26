// Base de test 0.204.0-alpha.1 (données fictives) : la base de test de la 0.203.0-alpha.1 avec un enrichissement au MCR dont le volume entre dans la cuve, un vin muté reçu avec sa catégorie, un régime choisi pour des cartons expédiés et la case « vendange en cuve avec ses peaux » (fictifs). Dates fixes.
// → test/fixtures/base-0.204.0-alpha.1-justes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opSave, contSave, arrivageSave, getR, drmCartonsListe, drmCartonSet, profilEnregistrer, profilMacerationSet };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.203.0-alpha.1-sur.json'), 'utf8'))); L.syncConfig(d);
const LE2 = '2026-12-26T18:00:00.000Z';
const lot = d.lots.find((l) => l.code === 'FIC177-01'); const por = Object.values(L.getR(JSON.parse(JSON.stringify(d))).portions).find((p) => p.lotId === lot.id && p.vol > 100); const mcr = d.produits.find((p) => /MCR/.test(p.nom));
ok(L.arrivageSave(d, { produitId: mcr.id, numLot: 'MCR-FIC-204', date: '2026-12-10', qty: 50 }), 'arrivage'); const ar = d.arrivages[d.arrivages.length - 1];
ok(L.opSave(d, { type: 'intrant', sousType: 'enrichissement', motif: 'Enrichissement', date: '2026-12-20', portionId: por.id, lignes: [{ produitId: mcr.id, arrivageId: ar.id, qty: 4 }], prepUses: [], notes: 'fictif' }), 'enrichissement');
ok(L.contSave(d, { nom: 'Cuve fictive 204', type: 'cuve', matiere: 'inox', volMax: 500, statut: 'actif', siteId: d.sites[0].id }), 'cuve'); const ct = d.contenants[d.contenants.length - 1];
ok(L.opSave(d, { type: 'reprise', sousType: 'entree_vin', origine: 'achat', date: '2026-12-21', apporteurId: d.apporteurs[0].id, contenantId: ct.id, volL: 300, categorie: 'liqueur', lotSpec: { code: 'FIC204-MU', type: 'vin_clair', qualifId: 'conv', millesime: '2025', stade: 'vin_clair', couleur: 'blanc' }, lignes: [], pertes: [] }), 'réception');
const K = L.drmCartonsListe(d)[0]; ok(L.drmCartonSet(d, K.id, 'suspendus', 'u', { maintenant: LE2 }), 'cartons');
ok(L.profilEnregistrer(d, { region: 'champagne', types: ['effervescent', 'blanc'], typesAuto: false }, ''), 'vignoble'); ok(L.profilMacerationSet(d, true, ''), 'peaux'); d.settings.profilViticole.le = '2026-12-26';
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.204.0-alpha.1-justes.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
