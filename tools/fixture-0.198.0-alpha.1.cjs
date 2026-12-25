// Base de test 0.198.0-alpha.1 (données fictives) : la base de test de la 0.197.0-alpha.1 avec une opération dont une liste est illisible, mise de côté, et une densité de fût (fictives). Dates fixes.
// → test/fixtures/base-0.198.0-alpha.1-audit.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.197.0-alpha.1-interface.json'), 'utf8'))); L.syncConfig(d);
const o = d.ops.find((x) => x.type === 'transfert'); o.pertes = 'illisible (fictif)';
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.198.0-alpha.1-audit.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
