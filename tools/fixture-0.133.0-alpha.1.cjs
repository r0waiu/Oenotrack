// Base de test 0.133.0-alpha.1 (données fictives) : la base 0.130.0-alpha.1 des titres de mouvement (DAE déposé relié à une sortie de
// cave) rouverte par cette version, avec
//  - une ligne du plan de nettoyage « après chaque opération » qui cite « Stabilisation protéique » (réunie avec « Collage » en 0.131),
//    sur la cuve d'un collage fictif saisi après la fusion ;
//  - une ligne « après chaque opération » sur un matériel qui cite « Bâtonnage », et un bâtonnage fictif qui nomme ce matériel.
// Sert au bloc 194. → test/fixtures/base-0.133.0-alpha.1-restes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, getR, opSave, planEntreeSave, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.130.0-alpha.1-titres.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const date = '2026-12-10'; const R = L.getR(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol)[0]; if (!p) throw new Error('cuve');
const E = (d.lists.equipements || []).filter((x) => x && x.id && !x.masque); const eq = E.find((x) => /pompe/i.test(x.label || '')) || E[0]; const act = (d.lists.actionsHygiene || [])[0].id;
ok(L.opSave(d, { type: 'intrant', sousType: 'collage', date, portionId: p.id, lignes: [], prepUses: [], motif: 'Collage', notes: 'Collage fictif (0.133)' }), 'collage');
ok(L.opSave(d, { type: 'suivi', sousType: 'batonnage', date, portionId: p.id, equipementIds: [eq.id], mesures: {}, notes: 'Bâtonnage fictif (0.133)' }), 'bâtonnage');
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Cuve après stabilisation protéique (fictif 0.133)', cible: { type: 'contenants', ids: [p.contenantId] }, actionId: act,
  frequences: [{ type: 'apresOp', ops: ['stab_proteique'] }], produits: [], mode: 'Rinçage (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Caviste fictif', danger: 'biologique', actif: true }), 'ligne cuve');
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Matériel après bâtonnage (fictif 0.133)', cible: { type: 'equipements', ids: [eq.id] }, actionId: act,
  frequences: [{ type: 'apresOp', ops: ['batonnage'] }], produits: [], mode: 'Rinçage (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Caviste fictif', danger: 'biologique', actif: true }), 'ligne matériel');
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-18T12:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.133.0-alpha.1-restes.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '| cuve', p.contenantId, '| matériel', eq.id, eq.label);
