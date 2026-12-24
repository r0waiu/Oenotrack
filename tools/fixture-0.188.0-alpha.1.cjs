// Base de test 0.188.0-alpha.1 (données fictives) : la base de test de la 0.187.0-alpha.1 avec une seconde mise en carton fictive, sans destinataire (à compléter dans les registres). Dates fixes.
// → test/fixtures/base-0.188.0-alpha.1-pages.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, habillageSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.187.0-alpha.1-registres.json'), 'utf8'))); L.syncConfig(d);
ok(L.habillageSave(d, { type: 'carton', date: '2026-12-23', source: { type: 'habillage', id: 'hab427' }, nb: 60, nbCartons: 10, parCarton: 6, destinataire: '', ref: '', code: 'CT-F188' }, null), 'carton');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.188.0-alpha.1-pages.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
