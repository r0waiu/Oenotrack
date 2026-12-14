// Base de test 0.117.0-alpha.1 (données fictives) : la base 0.116.0-alpha.1 « conditions » ouverte par cette version, puis :
// - enchaînements du collage réglés : soutirage à J+12 seulement pour un vin rouge, prélèvement d'échantillons à J+3 ;
// - enchaînements du sulfitage retirés (aucun) ;
// - un collage enregistré le 07/11/2026 sur le plus gros lot de vin, et le prélèvement d'échantillons proposé ensuite, planifié le 10/11/2026.
// Sert au bloc 176. → test/fixtures/base-0.117.0-alpha.1-ensuite.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, opSave, ensuiteSet, ensuitePropositions, ensuitePlanifier, fcContexte };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.116.0-alpha.1-conditions.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.ensuiteSet(d, 'collage', [{ catId: 'soutirage', jours: 12, si: { mode: 'toutes', conditions: [{ type: 'couleur', valeurs: ['rouge'] }] } }, { catId: 'echantillon', jours: 3 }]), 'enchaînements du collage');
ok(L.ensuiteSet(d, 'sulfitage', []), 'enchaînements du sulfitage');
const date = '2026-11-07'; const R = L.getR(d, date);
const p = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((a, b) => b.vol - a.vol)[0];
const r = ok(L.opSave(d, { type: 'intrant', sousType: 'collage', date, portionId: p.id, motif: 'Collage', lignes: [], prepUses: [] }), 'collage');
const P = L.ensuitePropositions(d, 'collage', { date, portionId: p.id }, L.fcContexte(d, R, { portionId: p.id }));
const ech = P.find((x) => x.catId === 'echantillon'); if (!ech || ech.date !== '2026-11-10') throw new Error(`propositions : ${JSON.stringify(P)}`);
const rp = ok(L.ensuitePlanifier(d, ech, d.ops.find((o) => o.id === r.op.id)), 'planification');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:59:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.117.0-alpha.1-ensuite.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(L.APP_VERSION, '→', out, '| collage', r.op.id, 'sur', p.id, '| propositions', P.map((x) => x.catId).join(','), '| planifié', rp.id);
