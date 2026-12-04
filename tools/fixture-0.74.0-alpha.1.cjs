// Base de test 0.74.0-alpha.1 (données fictives) : la base 0.73.0-alpha.1 rouverte par cette version, puis une entrée de vin fictive
// rattachée au lot réparti VR73-01 (n° de lot déjà enregistré, quatrième contenant), une régularisation de stock, une fiche
// d'enregistrement imprimée pour des saisies hors du journal (hygiène, maintenance, régularisation : fiches[].entites) et un modèle de
// fiche propre à une opération personnalisé (op-batonnage) → test/fixtures/base-0.74.0-alpha.1-fiches.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, replay, opSave, repriseLotRattachable, repriseRattacherSpec, regulSave, ficheAdd, modeleFicheSave, FICHE_MODELES_OPS, clone };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.73.0-alpha.1-entrees.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
function num(x) { return Number(String(x == null ? '' : x).replace(',', '.')) || 0; }
const c0 = d.contenants.find((c) => c.statut !== 'archive' && c.siteId); const vide = { ...L.clone(c0), id: 'c74-fiche', nom: 'Cuve fictive 74', volMax: 1000, zoneId: undefined }; d.contenants.push(vide);
const date = '2027-05-08';
const spec = { type: 'reprise', sousType: 'entree_vin', date, contenantId: vide.id, volL: 250, lotSpec: { code: 'VR73-01', designation: 'saisie rattachée', millesime: '2026', type: 'vin_reserve', qualifId: 'conv', cepages: {}, crus: {} } };
const x = L.repriseLotRattachable(d, 'VR73-01', date, 'vin'); if (!x) throw new Error('fixture : lot VR73-01 non rattachable');
const r1 = ok(L.opSave(d, L.repriseRattacherSpec(d, spec, x), null, {}), 'entrée rattachée');
const arr = (d.arrivages || []).find((a) => a && a.date && a.date <= date && (d.produits || []).some((p) => p.id === a.produitId && p.suiviStock !== false));
const r2 = arr ? ok(L.regulSave(d, { arrivageId: arr.id, produitId: arr.produitId, date, mode: 'ecart', motif: 'casse', qty: '1', notes: 'casse fictive' }, null, 'admin'), 'régularisation') : null;
const ent = [...(d.hygiene || []).slice(0, 2).map((h) => ({ kind: 'hygiene', id: h.id })), ...(d.maintenance || []).slice(0, 1).map((m) => ({ kind: 'maintenance', id: m.id })), ...(r2 ? [{ kind: 'regul', id: r2.id }] : [])];
ok(L.ficheAdd(d, { modele: 'nettoyage', ordre: 'NET-270508-1', date, sources: [], entites: ent }), 'fiche des saisies hors journal');
const t = L.clone(L.FICHE_MODELES_OPS().find((m) => m.id === 'op-batonnage')); t.titre = 'Bâtonnage (fiche fictive de la cave)'; t.notes = 'Remettre les lies en suspension.';
ok(L.modeleFicheSave(d, t), 'modèle personnalisé');
d.meta.modifLe = '2027-05-08T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.1-fiches.json'), JSON.stringify(d));
console.log('base-0.74.0-alpha.1-fiches.json :', L.APP_VERSION, '· entrée rattachée', r1.op ? r1.op.id : r1.id, '· entités', ent.length);
