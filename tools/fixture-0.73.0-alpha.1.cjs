// Base de test 0.73.0-alpha.1 (données fictives) : la base 0.72.0-alpha.2 rouverte par cette version, puis une entrée de vin fictive
// répartie dans trois contenants (un seul lot) et une reprise de stock fictive dans deux contenants (un lot par contenant)
// → test/fixtures/base-0.73.0-alpha.1-entrees.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, repriseMultiSave, replay };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.72.0-alpha.2-ranger.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const R = L.replay(d); const vides = d.contenants.filter((c) => c.statut !== 'archive' && !(R.contVol[c.id] > 0.5) && num(c.volMax) >= 600);
function num(x) { return Number(String(x == null ? '' : x).replace(',', '.')) || 0; }
if (vides.length < 5) throw new Error('fixture : pas assez de contenants vides');
const ap = (d.apporteurs || [])[0]; const date = '2027-05-06';
const ls = (code) => ({ code, designation: `Vin fictif ${code}`, millesime: '2026', type: 'vin_reserve', qualifId: 'conv', cepages: { [d.lists.cepages[0].id]: 100 }, crus: {} });
const e1 = ok(L.repriseMultiSave(d, { type: 'reprise', sousType: 'entree_vin', date, contenantId: vides[0].id, volL: 500, ...(ap ? { apporteurId: ap.id } : {}), lotSpec: ls('VR73-01') }, [{ contenantId: vides[1].id, volL: 400 }, { contenantId: vides[2].id, volL: 300 }], false, {}), 'entrée répartie');
const e2 = ok(L.repriseMultiSave(d, { type: 'reprise', date, contenantId: vides[3].id, volL: 450, lotSpec: ls('RS73-A') }, [{ contenantId: vides[4].id, volL: 350, code: 'RS73-B' }], true, {}), 'reprise un lot par contenant');
d.meta.modifLe = '2027-05-06T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.73.0-alpha.1-entrees.json'), JSON.stringify(d));
console.log('base-0.73.0-alpha.1-entrees.json :', L.APP_VERSION, '· entrée répartie', e1.ids.length, 'opérations · reprise', e2.ids.length, 'lots');
