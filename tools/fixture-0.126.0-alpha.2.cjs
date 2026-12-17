// Base de test 0.126.0-alpha.2 (données fictives) : le jeu d'exemple d'Œnotrack retouché (une cuve fictive ajoutée, une note) — il garde sa
// marque (meta.exemple) : jamais envoyé dans un dossier, jamais réuni avec de vraies données. → test/fixtures/base-0.126.0-alpha.2-exemple.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, contSave, APP_VERSION };')({});
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const r = L.contSave(d, { nom: 'Cuve d’essai fictive 126', type: d.contenants[0].type, matiere: d.contenants[0].matiere, volMax: 1260, siteId: d.sites[0].id });
if (!r.ok) throw new Error(r.msg);
d.contenants[0].notes = 'note fictive ajoutée au jeu d’exemple';
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-17T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.126.0-alpha.2-exemple.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.contenants.length, 'contenants, exemple :', d.meta.exemple);
