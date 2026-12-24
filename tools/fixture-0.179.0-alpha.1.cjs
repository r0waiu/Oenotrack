// Base de test 0.179.0-alpha.1 (données fictives) : la base de test de la 0.178.0-alpha.1 avec un champ ajouté à l’habillage et un champ rempli pour chaque moût (fictifs). Dates fixes.
// → test/fixtures/base-0.179.0-alpha.1-formulaires.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, formulaireSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.178.0-alpha.1-journee.json'), 'utf8'))); L.syncConfig(d);
ok(L.formulaireSave(d, 'habillage', { champs: { designation: { vis: 'replie' } }, perso: [{ label: 'Numéro de machine fictif', type: 'texte' }] }), 'habillage'); ok(L.formulaireSave(d, 'entree_mout', { champs: {}, perso: [{ label: 'Température du moût (fictive)', type: 'nombre', unite: '°C', ligne: true }] }), 'moûts');
d.formulaires.forEach((x) => { if (x.maj) x.maj = LE; if (x.le) x.le = LE; });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.179.0-alpha.1-formulaires.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
