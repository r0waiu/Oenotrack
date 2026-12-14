// Base de test 0.118.0-alpha.1 (données fictives) : la base 0.117.0-alpha.1 « ensuite » ouverte par cette version, puis :
// - opération de l'exploitation « Boisage fictif » (ajout d'intrants, vins rouges), suivie d'un soutirage à J+20, avec un formulaire
//   personnalisé (durée de contact en jours) ;
// - « Remontage » masqué ;
// - catalogue exporté → test/fixtures/catalogue/catalogue-0.118.0-alpha.1.json (fichier d'échange relu par le bloc 177).
// Sert au bloc 177. → test/fixtures/base-0.118.0-alpha.1-catalogue.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, opCatSave, opDef, formulaireSave, catalogueExporter };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.117.0-alpha.1-ensuite.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const r = ok(L.opCatSave(d, { base: 'intrant', label: 'Boisage fictif', couleurs: ['rouge'], ensuite: [{ catId: 'soutirage', jours: 20 }] }), 'opération');
ok(L.formulaireSave(d, r.id, { champs: {}, perso: [{ id: 'cboi', label: 'Durée de contact', type: 'duree', unites: ['j'], unite: 'j' }] }), 'formulaire');
ok(L.opCatSave(d, { id: 'remontage', label: L.opDef(d, 'remontage').label, masque: true }), 'remontage masqué');
const fin = L.normalizeDb(d); L.syncConfig(fin); fin.meta.version = L.APP_VERSION; fin.meta.modifLe = '2026-12-14T23:59:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.118.0-alpha.1-catalogue.json');
fs.writeFileSync(out, JSON.stringify(fin));
const cat = L.catalogueExporter(fin, '2026-12-14T23:59:00Z');
fs.mkdirSync(path.join(__dirname, '..', 'test', 'fixtures', 'catalogue'), { recursive: true });
const outc = path.join(__dirname, '..', 'test', 'fixtures', 'catalogue', 'catalogue-0.118.0-alpha.1.json');
fs.writeFileSync(outc, JSON.stringify(cat, null, 2));
console.log(L.APP_VERSION, '→', out, '|', r.id, '| catalogue :', cat.operations.map((o) => o.id).join(','), '| formulaires', cat.formulaires.map((f) => f.id).join(','));
