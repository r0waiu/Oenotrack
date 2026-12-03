// Base de test 0.70.0-alpha.1 (données fictives) : la base 0.69.0-alpha.1 rouverte par cette version, puis
// des couleurs de vin réglées dans le catalogue (pigeage : rouge et rosé), un transfert vers une cuve occupée réuni en un seul lot
// avec un n° saisi, un transfert vers une cuve vide qui crée un sous-lot et un transfert dont la réunion a été décochée
// → test/fixtures/base-0.70.0-alpha.1-couleurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opSave, opCatSave, opDef, replay, clone };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.69.0-alpha.1-multi.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || ''));
for (let i = 1; i <= 5; i++) d.contenants.push({ ...L.clone(c0), id: `ct-coul70-${i}`, nom: `Cuve fictive 70-${i}`, volMax: 20000 });
const C = (i) => `ct-coul70-${i}`; const dt = '2026-11-10';
const rep = (code, cid, vol, couleur) => ok(L.opSave(d, { type: 'reprise', date: dt, contenantId: cid, volL: vol, couleur, lotSpec: { code, designation: code, millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: { pm: 100 }, crus: {} } }), `reprise ${code}`);
rep('FX70-A', C(1), 800, 'blanc'); rep('FX70-B', C(2), 200, 'blanc'); rep('FX70-C', C(3), 600, 'rouge'); rep('FX70-D', C(4), 100, 'blanc');
ok(L.opCatSave(d, { ...L.opDef(d, 'pigeage'), couleurs: ['rouge', 'rose'] }), 'couleurs du pigeage');
const port = (cid) => Object.values(L.replay(d, dt).portions).find((x) => x.contenantId === cid && x.vol > 0.5);
const tr = (from, to, vol, reunion) => ok(L.opSave(d, { type: 'transfert', date: dt, portionId: port(from).id, volL: vol || port(from).vol, destId: to, pertes: [], lignes: [], reunion }), `transfert ${from} → ${to}`);
tr(C(2), C(1), 0, { defaut: 'reunir', cuves: { [C(1)]: { reunir: true, code: 'FX70-REUNI' } } });
tr(C(3), C(5), 200, { defaut: 'reunir', cuves: { [C(5)]: { reunir: true } } });
tr(C(4), C(3), 0, { defaut: 'reunir', cuves: { [C(3)]: { reunir: false } } });
d.settings.charte = 'nuit'; d.meta.modifLe = '2027-04-01T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.70.0-alpha.1-couleurs.json'), JSON.stringify(d));
console.log('base-0.70.0-alpha.1-couleurs.json :', L.APP_VERSION, '· réunions', d.ops.filter((o) => o.reunion).length, '· mélanges', d.ops.filter((o) => o.cuveAuto).length);
