// Base de test 0.85.0-alpha.1 (données fictives) : la base 0.84.0-alpha.1 « navigation » ouverte par cette version, puis
//  - une opération du catalogue créée par l'exploitation avec une icône choisie (« 🧪 ») et un nom qui porte un emoji
//    (« Essai fictif 🍷 → cuve ») : données de l'exploitation, jamais modifiées par les icônes dessinées ;
//  - une revendication fictive dont le nom commence par un emoji (« 🌿 Essai fictif »).
// Les icônes dessinées sont un réglage de l'appareil (localStorage oenotrack-icones) : rien dans la base.
// → test/fixtures/base-0.85.0-alpha.1-icones.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opCatSave, qualifListCont };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.84.0-alpha.1-navigation.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
ok(L.opCatSave(d, { label: 'Essai fictif 🍷 → cuve', base: 'intrant', icone: '🧪', groupe: 'Vinification' }), 'opération du catalogue');
ok(L.qualifListCont(d, 'add', null, { label: '🌿 Essai fictif' }), 'revendication');
d.meta.modifLe = '2027-06-12T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.1-icones.json'), JSON.stringify(d));
console.log('base-0.85.0-alpha.1-icones.json :', L.APP_VERSION, JSON.stringify({ op: d.lists.operations.filter((o) => /fictif/.test(o.label)).map((o) => [o.id, o.label, o.icone]), q: (d.lists.qualifs || []).filter((q) => /fictif/.test(q.label)).map((q) => [q.id, q.label]) }));
