// Base de test 0.50.0-alpha.5 (données fictives) : la base 0.50.0-alpha.4 rouverte par cette version ; sucre à ajouter pour +1 % vol
// réglé à 17,2 (blancs et rosés) et 18,5 (rouges) → test/fixtures/base-0.50.0-alpha.5-coefs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.50.0-alpha.4-audit.json'), 'utf8'))); L.syncConfig(d);
d.settings.chaptalCoef = 17.2; d.settings.chaptalCoefRouge = 18.5; d.meta.modifLe = '2026-12-29T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.50.0-alpha.5-coefs.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
