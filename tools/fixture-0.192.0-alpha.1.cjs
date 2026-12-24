// Base de test 0.192.0-alpha.1 (données fictives) : la base de test de la 0.191.0-alpha.1 avec un inventaire annuel en brouillon avec un stock réel saisi et une explication du bilan par revendication (valeurs fictives). Dates fixes.
// → test/fixtures/base-0.192.0-alpha.1-annuelles.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, daDeclCreer, daDeclValeur, daCalcul, bbNoteSet, daDecls, daReglageSet };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.191.0-alpha.1-ecritures.json'), 'utf8'))); L.syncConfig(d);
d.settings.experimental = { ...(d.settings.experimental || {}), dai: true, stockJuillet: true, clotureAnnuelle: true };
const r = ok(L.daDeclCreer(d, 'dai', 2026, '', LE), 'inventaire');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.192.0-alpha.1-annuelles.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
