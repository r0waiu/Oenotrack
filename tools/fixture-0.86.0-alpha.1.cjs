// Base de test 0.86.0-alpha.1 (données fictives) : la base 0.85.0-alpha.1 « navigation » ouverte par cette version, puis
//  - icône choisie par l'exploitation pour une opération du catalogue (« 🧪 », caractère gardé tel quel, dessiné par la police d'Œnotrack) ;
//  - note d'une entrée d'hygiène avec un symbole « ⚠️ » (texte de l'exploitation, jamais modifié).
// Les icônes d'Œnotrack ne changent rien dans les données : la base doit s'ouvrir à l'identique dans la 0.85.0-alpha.1.
// → test/fixtures/base-0.86.0-alpha.1-icones.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opCatSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.1-navigation.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const op = d.lists.operations.find((o) => o.id === 'sulfitage') || d.lists.operations.find((o) => !o.interne);
const r = L.opCatSave(d, { id: op.id, label: op.label, icone: '🧪' }); if (!r.ok) throw new Error('fixture : icône : ' + r.msg);
const h = (d.hygiene || [])[0]; if (!h) throw new Error('fixture : aucune entrée d’hygiène'); h.notes = '⚠️ Voir la FDS avant usage (note fictive)';
d.meta.modifLe = '2027-06-21T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.86.0-alpha.1-icones.json'), JSON.stringify(d));
console.log('base-0.86.0-alpha.1-icones.json :', L.APP_VERSION, JSON.stringify({ op: op.id, icone: d.lists.operations.find((o) => o.id === op.id).icone, note: h.notes }));
