// Base de test 0.108.0-alpha.2 (données fictives) : la base 0.108.0-alpha.1 « échantillons » ouverte par cette version, charte
// « Terroirs », avec un contenant de plus. La 0.108.0-alpha.2 ne fait que réparer « Changer d’utilisateur » de l’écran de connexion :
// rien de nouveau dans la base. → test/fixtures/base-0.108.0-alpha.2-connexion.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, contSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.108.0-alpha.1-echantillons.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.contSave(d, { nom: 'Cuve fictive 108-2', type: 'cuve', volMax: 1800, siteId: d.sites[0].id }), 'contenant');
d.settings.charte = 'terroirs';
d.meta.version = L.APP_VERSION; d.meta.modifLe = '2026-12-13T18:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.108.0-alpha.2-connexion.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, '|', d.contenants.length, 'contenants');
