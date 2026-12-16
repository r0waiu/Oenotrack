// Base de test 0.125.0-alpha.1 (données fictives) : la base 0.124.0-alpha.1 « dossier », chiffrement de l'équipe activé (réglage fictif :
// sel, témoin et clé inventés, aucun mot de passe), trois documents gardés, un document supprimé (marque) — le dossier relié contiendrait
// encore leurs copies en clair. → test/fixtures/base-0.125.0-alpha.1-clair.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.124.0-alpha.1-dossier.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.docs = d.docs.slice(0, 3); delete d.settings.docsRechiffrement;
d.settings.chiffrement = { actif: true, alg: 'AES-GCM', kdf: 'PBKDF2-SHA256', iter: 600000, sel: 'c2VsZmljdGlmMTI1', cleId: 'k125fictif', temoin: 'dGVtb2luZmljdGlm', temoinIv: 'aXZmaWN0aWYxMjU=', depuis: '2026-12-16', par: '' };
d.meta.supprimes = { ...(d.meta.supprimes || {}), 'docs|docsupprime': { le: '2026-12-16T16:00:00.000Z', h: 'fictif125' } };
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-16T16:10:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.125.0-alpha.1-clair.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.docs.length, d.settings.chiffrement.cleId);
