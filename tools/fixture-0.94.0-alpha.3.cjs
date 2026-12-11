// Base de test 0.94.0-alpha.3 (données fictives) : la base 0.94.0-alpha.2 « licence » ouverte par cette version, charte « Terroirs »,
// avec un contenant de plus. La 0.94.0-alpha.3 ne change que le menu latéral du bureau (ouvert au survol même réduit exprès, bouton
// « Garder le menu ouvert ») : réglage de l'appareil, rien de nouveau dans la base. → test/fixtures/base-0.94.0-alpha.3-menu.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, contSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.94.0-alpha.2-licence.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
ok(L.contSave(d, { nom: 'Cuve fictive 94-3', type: 'cuve', volMax: 2500, siteId: d.sites[0].id }), 'contenant');
d.settings.charte = 'terroirs';
d.meta.modifLe = '2026-12-10T20:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.94.0-alpha.3-menu.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out);
