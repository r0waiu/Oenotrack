// Base de test 0.193.0-alpha.1 (données fictives) : la base de test de la 0.192.0-alpha.1 avec un dossier de travail à façon fictif (mise en flacons chez un prestataire). Dates fixes.
// → test/fixtures/base-0.193.0-alpha.1-facon.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, tfSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.192.0-alpha.1-annuelles.json'), 'utf8'))); L.syncConfig(d);
d.settings.experimental = { ...(d.settings.experimental || {}), travailFacon: true };
ok(L.tfSave(d, { sens: 'prestataire', partenaireId: d.apporteurs[0].id, prestations: ['mise'], date: '2026-12-10', retourPrevu: '2027-01-15', lignes: [{ designation: 'Vin fictif', volL: 1000, attenduNb: 1300 }], pertesA: 'prestataire' }, '', '', LE), 'dossier');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.193.0-alpha.1-facon.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
