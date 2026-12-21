// Base de test 0.159.0-alpha.1 (données fictives) : la base de test de la 0.158.0-alpha.1 avec un compresseur (sans contact avec le vin), une
// graisse NSF H1 complétée (sécurité, revendications), un dégrippant fictif non alimentaire et hors chai seulement
// en BIO, leurs lots reçus (péremption), et une intervention sur le pressoir où le dégrippant est employé (écarts notés).
// Dates fixes. → test/fixtures/base-0.159.0-alpha.1-produits-maintenance.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, maintProduitSave, maintMouvementSave, maintInterventionSave, equipementSave, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const J = '2026-12-19'; const LE = '2026-12-19T09:00:00.000Z';
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.158.0-alpha.1-listes.json'), 'utf8'))); L.syncConfig(d);
const co = ok(L.equipementSave(d, null, { label: 'Compresseur (fictif)', categorie: 'froid', contactVin: 'non' })).id;
const gr = d.produitsMaintenance[0];
ok(L.maintProduitSave(d, { ...gr, nature: 'graisse', classeAlim: 'h1', classeRef: '000000-FICTIF', usage: 'Graissage du pressoir et des pompes', temperature: '−20 à 150 °C', conditionnement: 'cartouche de 400 g', revendications: ['conv', 'bio', 'dem'], suiviStock: true, unite: 'u', seuil: '1', fdsNonRequise: true, caveVinif: 'oui' }, gr.id));
const de = ok(L.maintProduitSave(d, { nom: 'Dégrippant fictif', nature: 'degrippant', classeAlim: 'aucune', forme: 'gaz', usage: 'Déblocage de la visserie', revendications: ['conv'], horsChai: ['bio'], mention: 'danger', pictos: ['SGH02', 'SGH07'], phrasesH: 'H222 : Aérosol extrêmement inflammable.', epi: ['gants', 'lunettes'], secours: 'Yeux : rincer à l’eau.', fdsDate: '2025-03-01', unite: 'u', suiviStock: true, seuil: '' }, null)).id;
ok(L.maintMouvementSave(d, { produitId: gr.id, type: 'entree', date: '2026-12-01', qty: '6', numLot: 'GR-0001', peremption: '2028-06-30' }, null, ''));
ok(L.maintMouvementSave(d, { produitId: de, type: 'entree', date: '2026-12-01', qty: '4', numLot: 'DG-0001', peremption: '2026-12-10' }, null, ''));
ok(L.maintInterventionSave(d, { date: '2026-12-15', entreeId: '', equipementId: 'pressoir', type: 'preventive', statut: 'faite', interventions: 'Graissage et déblocage d’une vis (fictif)', intervenant: 'Interne', resultat: 'conforme', operateurs: [], notes: '',
  produits: [{ produitId: gr.id, qty: '1', numLot: 'GR-0001', peremption: '2028-06-30' }, { produitId: de, qty: '1', numLot: 'DG-0001', peremption: '2026-12-10' }] }, null, ''));
const dates = (x) => { ['le', 'maj'].forEach((k) => { if (typeof x[k] === 'string' && x[k] > '2026-12-19') x[k] = LE; }); ['modifLe', 'cree', 'creeLe'].forEach((k) => { if (x[k]) x[k] = x[k].length > 10 ? LE : J; }); };
[...d.produitsMaintenance, ...d.mouvementsMaintenance, ...d.maintenance, ...d.lists.equipements].forEach(dates);
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.159.0-alpha.1-produits-maintenance.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, co, gr.id, de, JSON.stringify(d.maintenance.find((m) => m.ecarts)));
