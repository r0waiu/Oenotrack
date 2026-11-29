// Base de test 0.55.0-alpha.1 (données fictives) : la base 0.54.0-alpha.2 rouverte par cette version ; une parcelle reliée à une
// parcelle cadastrale fictive (carré près de (−0,5 ; 44,8), commune fictive 33999), aire AOC notée, commune notée, fond IGN activé
// → test/fixtures/base-0.55.0-alpha.1-carte.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, cadParcellesLire, parcelleDepuisCadastre, parcelleAireNoter, cartoCommuneNoter, cartoFondSet, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.54.0-alpha.2-cuve-close.json'), 'utf8'))); L.syncConfig(d);
const ok = (r, m) => { if (!r.ok) throw new Error(`${m} : ${r.msg}`); return r; };
const carre = (x, y, c) => ({ type: 'Polygon', coordinates: [[[x, y], [x + c, y], [x + c, y + c], [x, y + c], [x, y]]] });
const P = ok(L.cadParcellesLire({ type: 'FeatureCollection', features: [{ type: 'Feature', geometry: carre(-0.5, 44.8, 0.0015), properties: { id: '33999000AB0012', commune: '33999', prefixe: '000', section: 'AB', numero: '12', contenance: 6000 } }] }, '33999'), 'cadastre').parcelles;
const r = ok(L.parcelleDepuisCadastre(d, P[0], { cruId: d.crus[0].id, nom: 'Parcelle cadastrale fictive' }, { millesime: '2026-09-01' }), 'parcelle');
ok(L.parcelleAireNoter(d, r.id, ['Bordeaux', 'Graves'], '2026-11-29T10:00:00Z'), 'aire');
ok(L.cartoCommuneNoter(d, { code: '33999', nom: 'Commune fictive', millesime: '2026-09-01', le: '2026-11-29T10:00:00Z' }, ''), 'commune');
ok(L.cartoFondSet(d, true, ''), 'fond');
d.meta.modifLe = '2027-01-07T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.55.0-alpha.1-carte.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
