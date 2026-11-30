// Base de test 0.61.0-alpha.3 (données fictives) : la base 0.60.0-alpha.1 (chaîne « négoce ») rouverte par cette version — règle de vinification chargée
// depuis le modèle du stade de la chaîne « maison » (table de cépages liée à la liste, trace `modele`), règle d'expédition d'après un
// modèle simple → test/fixtures/base-0.61.0-alpha.3-modeles.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, codifModeleCharger, codifVersionSet };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.60.0-alpha.1-chaine.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const m = ok(L.codifModeleCharger(d, 'maison:vinification', { par: 'u-fictif' }));
ok(L.codifVersionSet(d, 'vinification', { des: '2027-04-01', briques: m.briques, note: 'D’après la chaîne « maison »', modele: m.modele }, { par: 'u-fictif' }));
const s = ok(L.codifModeleCharger(d, 'heritage', { par: 'u-fictif' }));
ok(L.codifVersionSet(d, 'expedition', { des: '2027-04-01', briques: s.briques, note: 'Modèle simple' }, { par: 'u-fictif' }));
d.meta.modifLe = '2027-03-31T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.61.0-alpha.3-modeles.json'), JSON.stringify(d));
console.log('base-0.61.0-alpha.3-modeles.json :', (d.codifTables || []).length, 'tables,', (d.codifRegles || []).length, 'règles');
