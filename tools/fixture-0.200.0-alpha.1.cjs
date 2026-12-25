// Base de test 0.200.0-alpha.1 (données fictives) : la base de test de la 0.199.0-alpha.1 avec une structure « coopérative, négoce » en Essentiel, une pesée rattachée à un site et son ticket imprimé, une vente de raisins (fictives). Dates fixes.
// → test/fixtures/base-0.200.0-alpha.1-structure.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, structureSet, venteRaisinsSave, ticketsImprimesNoter, estPesee };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.199.0-alpha.1-complements.json'), 'utf8'))); L.syncConfig(d);
ok(L.structureSet(d, { types: ['cooperative', 'negoce'], niveau: 'essentiel' }, '', LE), 'structure');
const p = d.ops.filter((o) => L.estPesee(o)).slice(-1)[0]; p.pesee = { ...p.pesee, siteId: d.sites[0].id }; ok(L.ticketsImprimesNoter(d, [p.id], { par: '', maintenant: LE }), 'ticket');
const pa = d.parcelles.find((x) => x.cruId && x.cepageId); ok(L.venteRaisinsSave(d, { date: '2026-09-20', kg: '1200', parcelleId: pa.id, cruId: pa.cruId, cepageId: pa.cepageId, appellationId: '', qualif: 'conv', acheteurId: d.apporteurs[0].id, ref: 'fictif', notes: '' }, null, { uid: '', maintenant: LE }), 'vente');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.200.0-alpha.1-structure.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
