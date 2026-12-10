// Base de test 0.95.0-alpha.1 (données fictives) : la base 0.94.0-alpha.3 « menu » — où l'exploitation avait réglé quelques opérations —
// ouverte par cette version (opérations renommées et reclassées une fois, tracé), avec les saisies du lot 1 de l'audit des opérations :
// une désacidification, une acidification, une réception de vin revenue d'un stockage extérieur (sans partenaire) et un achat.
// → test/fixtures/base-0.95.0-alpha.1-operations.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opSave, produitSave, arrivageSave, replay };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.94.0-alpha.3-menu.json'), 'utf8'));
// réglages faits par l'exploitation AVANT la 0.95 : ils doivent être gardés par la migration
const op0 = (id) => base.lists.operations.find((o) => o.id === id);
op0('froid').label = 'Froid maison'; // nom réglé : gardé
op0('degustation').groupe = 'Vinification'; // groupe réglé : gardé
base.lists.operations.push({ id: 'perso_essai_reserve', base: 'etape', label: 'Essai fictif de réserve', groupe: 'Assemblage & stock', custom: true }); // groupe renommé
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const prod = (nom) => { ok(L.produitSave(d, { nom, unite: 'g', categorie: 'oeno' }), nom); const p = d.produits.find((x) => x.nom === nom); ok(L.arrivageSave(d, { produitId: p.id, numLot: `FX95-${p.id}`, date: '2026-12-01', qty: 5000 }), `arrivage ${nom}`); return { produitId: p.id, arrivageId: d.arrivages[d.arrivages.length - 1].id }; };
const bic = prod('Bicarbonate de potassium (fictif)'); const tar = prod('Acide tartrique (fictif)');
const R = L.replay(d); const por = (code) => Object.values(R.portions).find((p) => p.vol > 1 && (R.lots[p.lotId] || {}).code === code);
ok(L.opSave(d, { type: 'intrant', sousType: 'desacidification', date: '2026-12-11', portionId: por('P26-03-C').id, motif: 'Désacidification', lignes: [{ ...bic, qty: 800 }], operateurs: [], notes: 'Désacidification fictive' }), 'désacidification');
ok(L.opSave(d, { type: 'intrant', sousType: 'acidification', date: '2026-12-11', portionId: por('P26-04-C').id, motif: 'Acidification', lignes: [{ ...tar, qty: 600 }], operateurs: [], notes: 'Acidification fictive' }), 'acidification');
const lot = (code, des) => ({ code, designation: des, millesime: '2025', type: 'vin_reserve', qualifId: 'conv', cepages: { chard: 100 }, crus: {}, echelle: '' });
ok(L.opSave(d, { type: 'reprise', date: '2026-12-11', contenantId: d.contenants.find((c) => c.nom === 'Fût 02').id, volL: 150, origine: 'retour', lotSpec: lot('RET95-01', 'Vin fictif revenu d’un stockage extérieur'), operateurs: [], notes: '' }), 'retour');
ok(L.opSave(d, { type: 'reprise', sousType: 'entree_vin', date: '2026-12-11', contenantId: d.contenants.find((c) => c.nom === 'BF72-01').id, volL: 200, origine: 'achat', apporteurId: d.apporteurs.find((a) => a.nom === 'Maison Dubois').id, lotSpec: lot('ACH95-01', 'Vin fictif acheté'), operateurs: [], notes: '' }), 'achat');
d.meta.modifLe = '2026-12-11T09:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.95.0-alpha.1-operations.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, d.settings.termes095.changements.length, 'changement(s)');
