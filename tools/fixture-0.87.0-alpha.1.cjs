// Base de test 0.87.0-alpha.1 (données fictives) : la base 0.86.0-alpha.3 « correctifs » ouverte par cette version, avec des marques de
// suppression synchronisées (meta.supprimes : une analyse et une opération supprimées sur un autre appareil) et deux traces de migration
// datées. → test/fixtures/base-0.87.0-alpha.1-supprimes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, syncMarqueEmpreinte, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.86.0-alpha.3-correctifs.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const an = d.analyses[0]; const op = d.ops.find((o) => o.type === 'intrant');
d.analyses = d.analyses.filter((x) => x !== an); d.ops = d.ops.filter((x) => x !== op);
d.meta.supprimes = { [`analyses|${an.id}`]: { le: '2027-06-28T10:00:00.000Z', h: L.syncMarqueEmpreinte(an) }, [`ops|${op.id}`]: { le: '2027-06-28T10:05:00.000Z', h: L.syncMarqueEmpreinte(op) } };
d.meta.modifLe = '2027-06-28T10:05:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.87.0-alpha.1-supprimes.json'), JSON.stringify(d));
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'supprimes', 'supprimes-0.87.0-alpha.1-elements.json'), JSON.stringify({ analyse: an, op }));
console.log('base-0.87.0-alpha.1-supprimes.json :', L.APP_VERSION, '· marques', Object.keys(d.meta.supprimes).length);
