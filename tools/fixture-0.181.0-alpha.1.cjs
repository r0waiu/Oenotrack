// Base de test 0.181.0-alpha.1 (données fictives) : la base de test de la 0.180.0-alpha.1 avec des flacons finis rangés dans un emplacement fictif. Dates fixes.
// → test/fixtures/base-0.181.0-alpha.1-cave.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, flaconsRangSave, flaconsRangEtat, emplacementSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.180.0-alpha.1-projets.json'), 'utf8'))); L.syncConfig(d);
const e = ok(L.emplacementSave(d, { nom: 'Casier fictif 181', genre: 'autre', siteId: d.sites[0].id }, null, '', LE), 'emplacement'); const em = d.emplacements.find((x) => x.nom === 'Casier fictif 181');
let fait = 0; for (const f of d.lotsFinis) { if (fait) break; const r = L.flaconsRangSave(d, { type: 'fini', id: f.id }, { date: '2026-12-20', lignes: [{ place: em.id, nb: 10 }] }, '', LE); if (r.ok) fait = 1; } if (!fait) throw new Error('aucun lot fini rangé');
d.emplacements.forEach((x) => { if (/181/.test(x.nom)) { x.le = LE; if (x.maj) x.maj = LE; } });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.181.0-alpha.1-cave.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
