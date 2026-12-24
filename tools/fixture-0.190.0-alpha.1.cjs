// Base de test 0.190.0-alpha.1 (données fictives) : la base de test de la 0.189.0-alpha.1 avec un lot bloqué avec son motif et un exercice de rappel gardé (données fictives). Dates fixes.
// → test/fixtures/base-0.190.0-alpha.1-controles.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, getR, blocagePoser, rappelSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.189.0-alpha.1-exiges.json'), 'utf8'))); L.syncConfig(d);
const lt = d.lots.find((l) => /assemblage/.test(l.type)) || d.lots[0]; ok(L.blocagePoser(d, [{ kind: 'lot', id: lt.id }], 'Essai de blocage (fictif)', { maintenant: LE }), 'blocage');
ok(L.rappelSave(d, L.getR(d), { type: 'exercice', date: '2026-12-20', depart: { type: 'lot', id: lt.id }, conclusion: 'Exercice fictif' }, '', LE), 'exercice');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.190.0-alpha.1-controles.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
