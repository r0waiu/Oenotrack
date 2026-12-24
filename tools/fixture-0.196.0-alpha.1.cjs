// Base de test 0.196.0-alpha.1 (données fictives) : la base de test de la 0.195.0-alpha.1 avec un caractère « juste comme il faut » de l’exploitation, un réglage « Ensuite ? » de la mise en carton et un repli de lot fini (fictifs). Dates fixes.
// → test/fixtures/base-0.196.0-alpha.1-restes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, ensuiteSet, repliSave, repliFinis, degReglageSet };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.195.0-alpha.1-vendanges.json'), 'utf8'))); L.syncConfig(d);
ok(L.ensuiteSet(d, 'carton', [{ catId: '@analyse', jours: 2 }]), 'ensuite carton');
d.settings.degustation = { ...(d.settings.degustation || {}), jarPlus: ['Salinité (fictif)'] };
const F = L.repliFinis(d, '2026-12-22'); if (F.length && F[0].qualif && F[0].qualif !== 'conv') ok(L.repliSave(d, { date: '2026-12-22', finiId: F[0].id, qualifId: 'conv', motif: 'choix' }, null, {}), 'repli');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.196.0-alpha.1-restes.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
