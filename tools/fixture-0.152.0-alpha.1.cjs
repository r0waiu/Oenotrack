// Base de test 0.152.0-alpha.1 (données fictives) : la base de test de la 0.151.0-alpha.1, charte « Terroirs » et un opérateur de plus.
// Le retour arrière ne garde rien dans la base : cette base sert à vérifier qu'elle s'ouvre sans perte dans la 0.151.0-alpha.1 et
// inversement. → test/fixtures/base-0.152.0-alpha.1-retour.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o));
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.151.0-alpha.1-marques.json'), 'utf8'))); L.syncConfig(d);
d.settings.charte = 'terroirs';
d.operateurs.push({ id: 'op-retour', nom: 'Agnès Retour (fictif)', actif: true, creeLe: '2026-12-20' });
{ const a = L.normalizeDb(C(d)); const K = Object.keys(a).filter((k) => JSON.stringify(a[k]) !== JSON.stringify(d[k])); if (K.length) throw new Error('Normalisation non idempotente : ' + K.join(', ')); }
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.152.0-alpha.1-retour.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log('écrit', out);
