// Base de test 0.52.0-alpha.1 (données fictives) : la base 0.51.0-alpha.1 rouverte par cette version ; DRM expérimentale activée par un
// administrateur, déclarations de tirage laissées désactivées → test/fixtures/base-0.52.0-alpha.1-experimental.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, docExpSet, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.51.0-alpha.1-plan.json'), 'utf8'))); L.syncConfig(d);
const r = L.docExpSet(d, 'drm', true, ''); if (!r.ok) throw new Error(r.msg); d.settings.experimental.le = '2026-12-31T10:00:00.000Z';
d.meta.modifLe = '2026-12-31T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.52.0-alpha.1-experimental.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
