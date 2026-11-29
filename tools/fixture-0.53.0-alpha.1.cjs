// Base de test 0.53.0-alpha.1 (données fictives) : la base 0.52.0-alpha.1 rouverte par cette version ; une vendange rouge fictive
// (5 000 kg de pinot noir, rendement réglé à 72 L / 100 kg) encuvée, écoulée (30 hL de goutte) et pressée (6,5 hL de presse, recalage)
// → test/fixtures/base-0.53.0-alpha.1-rouge.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opSave, getR, encuvageSave, ecoulageSave, presseMarcsSave, rougeRendementSet, vendangesEnCuve, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.52.0-alpha.1-experimental.json'), 'utf8'))); L.syncConfig(d);
const ok = (r, m) => { if (!r.ok) throw new Error(`${m} : ${r.msg}`); return r; };
const date = '2026-09-20'; const ap = ok(L.opSave(d, { type: 'apport', date, cepageId: 'pn', kg: 5000, qualifId: 'conv' }), 'apport').op;
let R = L.getR(d, date); const vides = d.contenants.filter((c) => !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0.5)).map((c) => c.id);
ok(L.rougeRendementSet(d, 'pn', 72), 'rendement');
ok(L.encuvageSave(d, { date, charges: [{ apportId: ap.id, kg: 5000 }], contenantId: vides[0], code: 'VR26-FX1', designation: 'Pinot noir fictif en rouge' }), 'encuvage');
R = L.getR(d, '2026-09-30'); let V = L.vendangesEnCuve(d, R);
ok(L.ecoulageSave(d, { date: '2026-09-30', portionId: V[0].portion.id, volL: 3000, destId: vides[1], code: 'GR26-FX1' }), 'écoulage');
R = L.getR(d, '2026-10-02'); V = L.vendangesEnCuve(d, R);
ok(L.presseMarcsSave(d, { date: '2026-10-02', portionId: V[0].portion.id, volL: 650, destId: vides[2], code: 'PR26-FX1' }), 'presse');
d.meta.modifLe = '2027-01-02T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.53.0-alpha.1-rouge.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
