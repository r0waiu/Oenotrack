// Base de test 0.184.0-alpha.1 (données fictives) : la base de test de la 0.183.0-alpha.1 avec le jeu d’exemple repris comme base de l’exploitation. Dates fixes.
// → test/fixtures/base-0.184.0-alpha.1-mienne.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, baseMienne };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.183.0-alpha.1-impressions.json'), 'utf8'))); L.syncConfig(d);
const r = ok(L.baseMienne(d, { compris: true, uid: '', appareil: 'Poste fictif', maintenant: '2026-12-20T09:00:00.000Z' }), 'mienne'); if (r.db) { Object.keys(d).forEach((k) => delete d[k]); Object.assign(d, r.db); }
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.184.0-alpha.1-mienne.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
