// Base de test 0.121.0-alpha.2 (données fictives) : la base 0.121.0-alpha.1 « analyses » ouverte par cette version, avec un projet
// d’assemblage de plus (n° PA-2026-003, après les n° AF- de la même année). La 0.121.0-alpha.2 ne change que le nom affiché
// (« projet d’assemblage » au lieu d’« assemblage fictif ») et le préfixe des nouveaux n°. → test/fixtures/base-0.121.0-alpha.2-projets.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fictifSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.121.0-alpha.1-analyses.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const f0 = d.assemblagesFictifs[0];
const r = L.fictifSave(d, { nom: 'Projet fictif 121-2', date: f0.date, saisie: 'pct', parts: f0.parts.map((p) => ({ lotId: p.lotId, pct: p.pct })) }, null, 'u1');
if (!r.ok) throw new Error('projet : ' + r.msg);
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-15T20:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.121.0-alpha.2-projets.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.assemblagesFictifs.map((x) => x.numero).join(', '));
