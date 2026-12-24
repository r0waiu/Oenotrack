// Base de test 0.176.0-alpha.1 (données fictives) : la base de test de la 0.175.0-alpha.1 avec un lot replié en vin conventionnel, 5 hL bloqués en réserve, une réserve perpétuelle fictive. Dates fixes.
// → test/fixtures/base-0.176.0-alpha.1-replis-reserves.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, repliSave, reserveSave, soleraSave, replay };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.175.0-alpha.1-plan-flacons.json'), 'utf8'))); L.syncConfig(d);
const R = L.replay(C(d)); const P = Object.values(R.portions).filter((x) => x.vol > 1000 && R.lots[x.lotId]); const A = P.find((x) => R.lots[x.lotId].qualif === 'bio'); const B = P.find((x) => x.lotId !== A.lotId && R.lots[x.lotId].type === 'assemblage') || P.find((x) => x.lotId !== A.lotId);
ok(L.repliSave(d, { date: '2026-12-20', lotId: A.lotId, qualifId: 'conv', appellationId: '', motif: 'choix' }), 'repli'); ok(L.reserveSave(d, { action: 'blocage', date: '2026-12-20', portionId: B.id, lotId: B.lotId, annee: '2026', volL: '500' }), 'blocage'); ok(L.soleraSave(d, { nom: 'Réserve perpétuelle fictive 176', contenantIds: [B.contenantId], debut: '2026-12-20' }, null, '', LE), 'solera');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.176.0-alpha.1-replis-reserves.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
