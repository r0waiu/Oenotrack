// Base de test 0.169.0-alpha.1 (données fictives) : la base de test de la 0.168.0-alpha.2 avec un assistant IA commun réglé pour l'équipe
// (sans clé). Les assistants de l'appareil ne sont jamais dans la base. Dates fixes.
// → test/fixtures/base-0.169.0-alpha.1-assistants.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.168.0-alpha.2-telephone.json'), 'utf8'))); L.syncConfig(d);
d.settings.ia = { fournisseur: 'mistral', modele: 'modele-fictif-169', url: '', perso: 'tous', persoUtilisateurs: [], le: '2026-12-24T11:00:00.000Z', par: '' };
if (JSON.stringify(L.normalizeDb(L.clone(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.169.0-alpha.1-assistants.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
