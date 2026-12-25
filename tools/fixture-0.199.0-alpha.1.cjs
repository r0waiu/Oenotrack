// Base de test 0.199.0-alpha.1 (données fictives) : la base de test de la 0.198.0-alpha.1 avec un fût prêté, des marcs de raisin notés et une analyse corrigée au journal (fictifs). Dates fixes.
// → test/fixtures/base-0.199.0-alpha.1-complements.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, mpSave, contEstBois, ecrNoter, analyseSave, num };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.198.0-alpha.1-audit.json'), 'utf8'))); L.syncConfig(d);
const av = C(d); const a = d.analyses.find((x) => x.lotId && x.valeurs && x.valeurs.ph != null && x.date >= '2026-11-01'); ok(L.analyseSave(d, { ...a, valeurs: { ...a.valeurs, ph: L.num(a.valeurs.ph) + 0.05 } }, a.id), 'analyse');
ok(L.ecrNoter(av, d, { op: '', maintenant: LE }), 'journal');
const f = d.contenants.find((c) => L.contEstBois(d, c)); ok(L.mpSave(d, { contenantId: f.id, sens: 'recu', type: 'prete', tiers: 'Tonnellerie (fictive)', date: '2026-12-01', retourPrevu: '2027-03-01', notes: '' }, null, '', LE), 'prêt');
const p = d.ops.find((o) => o.type === 'pressurage' && !o.sousType); p.marcsRaisin = { kg: 900, dest: 'distillerie', destinataire: 'Distillerie (fictive)', ref: 'fictif' };
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.199.0-alpha.1-complements.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
