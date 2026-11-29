// Base de test 0.50.0-alpha.1 (données fictives) : la base 0.49.0-alpha.2 rouverte par cette version (visite guidée et guides « Comment faire ? »
// sont dans le code, rien de nouveau dans la base) ; une configuration guidée mémorisée et l'onglet de déverrouillage « premier onglet »
// → test/fixtures/base-0.50.0-alpha.1-guides.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, persoMemoriser, ongletDefautSet, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.49.0-alpha.2-ia-lots.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
L.persoMemoriser(d, 'basique', { entreprise: 'Exploitation fictive', region: 'champagne' }, 'u-fictif'); d.settings.personnalisation.le = '2026-12-25T09:00:00.000Z';
const r = L.ongletDefautSet(d, 'premier', 'deverrouillage'); if (!r.ok) throw new Error(r.msg);
d.meta.modifLe = '2026-12-25T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.50.0-alpha.1-guides.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out);
