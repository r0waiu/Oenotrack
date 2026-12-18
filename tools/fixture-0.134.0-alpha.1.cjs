// Base de test 0.134.0-alpha.1 (données fictives) : la base 0.133.0-alpha.2 « menu » avec les comptes de propriété des partenaires
// activés — « Domaine Hennequin » client à façon (pertes convenues 0,5 % par an, tirage à façon pour un récoltant) : vin confié puis en
// partie restitué, un lot de moût attribué qui passe en fermentation après coup (changement de catégorie à valider) ; « Maison Dubois »
// client en stockage dont le compte dépasse ce que la cave contient (écart signalé).
// → test/fixtures/base-0.134.0-alpha.1-comptes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, opSave, apporteurSave, pcActiver, pcMouvSave, pcAttribuer, pcStockPhysique, pcLotEtat };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.133.0-alpha.2-menu.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const T = '2026-12-18T09:00:00Z';
ok(L.pcActiver(d, true, '', T), 'option');
const a = d.apporteurs.find((x) => x.nom === 'Domaine Hennequin'); const b = d.apporteurs.find((x) => x.nom === 'Maison Dubois');
ok(L.apporteurSave(d, { ...a, compte: { client: true, relation: 'facon', taux: '0,5', facon: 'recoltant' } }, a.id), 'client A');
ok(L.apporteurSave(d, { ...b, compte: { client: true, relation: 'stockage' } }, b.id), 'client B');
// lot de moût de la fixture (Moût · Blanc · Conventionnel · 2026) et lot de vin
const R0 = L.getR(JSON.parse(JSON.stringify(d))); const S = L.pcStockPhysique(d, R0); const Ls = Object.values(S);
const mout = Ls.find((s) => s.cat.nature === 'mout'); const vin = Ls.find((s) => s.cat.nature === 'vin' && s.volL >= 1500);
if (!mout || !vin) throw new Error('catégories introuvables');
ok(L.pcMouvSave(d, { date: '2026-01-10', partenaireId: a.id, type: 'confie', cat: vin.cat, volL: '1000', piece: 'DAE fictif 26-001' }, null, '', T), 'confié');
ok(L.pcMouvSave(d, { date: '2026-06-10', partenaireId: a.id, type: 'restitue', cat: vin.cat, volL: '200', piece: 'DAE fictif 26-014' }, null, '', T), 'restitué');
const m = mout.cibles[0];
ok(L.pcMouvSave(d, { date: '2026-12-01', partenaireId: a.id, type: 'confie', cat: mout.cat, volL: String(m.volL) }, null, '', T), 'moût confié');
ok(L.pcAttribuer(d, R0, { partenaireId: a.id, kind: 'lot', id: m.id, date: '2026-12-01' }, '', T), 'attribution');
// le moût passe en fermentation, puis en vin clarifié (stade de phase « vin ») : changement de catégorie à valider
ok(L.opSave(d, { type: 'etape', date: '2026-12-10', lotId: m.id, newStade: 'vin_clair', operateurs: [] }), 'stade');
ok(L.pcMouvSave(d, { date: '2026-11-01', partenaireId: b.id, type: 'confie', cat: vin.cat, volL: String(Math.round(vin.volL + 500)) }, null, '', T), 'stockage B');
d.settings.charte = 'terroirs';
d.meta.modifLe = '2026-12-18T21:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.134.0-alpha.1-comptes.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, m.code, vin.cle, mout.cle);
