// Base de test 0.195.0-alpha.1 (données fictives) : la base de test de la 0.194.0-alpha.1 avec un n° d’expéditeur certifié fictif et un DAES en brouillon. Dates fixes.
// → test/fixtures/base-0.195.0-alpha.1-vendanges.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, tmReglageSet, tmSave, tmEstDaes };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.194.0-alpha.1-masques.json'), 'utf8'))); L.syncConfig(d);
d.settings.experimental = { ...(d.settings.experimental || {}), titresMouvement: true };
ok(L.tmReglageSet(d, { certifie: 'FR0123456789A' }, '', LE), 'expéditeur certifié');
ok(L.tmSave(d, { type: 'daes', date: '2026-12-20', heure: '09:00', destinataire: { nom: 'Handel Beispiel (fiktiv)', ident: 'DE0123456789A', pays: 'DE' }, articles: [] }, null, '', LE), 'DAES');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.195.0-alpha.1-vendanges.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
