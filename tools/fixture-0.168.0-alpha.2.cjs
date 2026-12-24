// Base de test 0.168.0-alpha.2 (données fictives) : la base de test de la 0.168.0-alpha.1 avec deux changements de sécurité reçus d'un autre
// appareil et pas encore décidés (pastille rangée derrière « ⋯ » au téléphone). Rien de nouveau dans la base. Dates fixes.
// → test/fixtures/base-0.168.0-alpha.2-telephone.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.168.0-alpha.1-couleurs.json'), 'utf8'))); L.syncConfig(d);
d.meta.syncQuarantaine = [{ id: 'q1682a', cle: 'settings.ia', recu: { fournisseur: 'anthropic', perso: 'tous' }, avant: null, le: '2026-12-24T09:00:00.000Z', source: 'Tablette fictive du chai' }, { id: 'q1682b', cle: 'settings.experimental', recu: { drm: true }, avant: null, le: '2026-12-24T09:00:00.000Z', source: 'Tablette fictive du chai' }];
if (JSON.stringify(L.normalizeDb(L.clone(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.168.0-alpha.2-telephone.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, d.meta.syncQuarantaine.length);
