// Base de test 0.180.0-alpha.1 (données fictives) : la base de test de la 0.179.0-alpha.1 avec un projet d’assemblage repris dans un second (fictifs). Dates fixes.
// → test/fixtures/base-0.180.0-alpha.1-projets.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fictifSave, fictifLots, getR };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.179.0-alpha.1-formulaires.json'), 'utf8'))); L.syncConfig(d);
const R = L.getR(C(d)); const T = L.fictifLots(d, R); const li = (Array.isArray(T) ? T : Object.values(T)).filter((x) => (x.stockL || x.vol || x.volL || x.stock || 0) > 100).slice(0, 3).map((x) => x.lotId || x.id);
const a = ok(L.fictifSave(d, { nom: 'Base fictive 180', date: '2026-12-20', saisie: 'pct', parts: [{ lotId: li[0], pct: '60' }, { lotId: li[1], pct: '40' }] }, null, ''), 'projet'); ok(L.fictifSave(d, { nom: 'Reprise fictive 180', date: '2026-12-20', saisie: 'pct', parts: [{ projetId: a.id, pct: '50' }, { lotId: li[2], pct: '50' }] }, null, ''), 'reprise');
d.assemblagesFictifs.forEach((x) => { if (/180/.test(x.nom)) { x.le = LE; x.maj = LE; } });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.180.0-alpha.1-projets.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
