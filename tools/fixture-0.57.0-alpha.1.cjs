// Base de test 0.57.0-alpha.1 (données fictives) : la base 0.56.0-alpha.1 rouverte par cette version — deux vignobles (Champagne et
// Bourgogne), appellations Champagne et Corton-Charlemagne (communes de l'aire ajoutées aux crus, cépages du cahier des charges), statuts
// récoltant et négociant, parcelle fictive sur deux parcelles cadastrales, pesée avec son appellation, revendication Bio Suisse, fond de
// carte choisi dans les parcelles → test/fixtures/base-0.57.0-alpha.1-vignobles.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, profilEnregistrer, vignobleAppellationAjouter, entrepriseSet, parcelleSave, parcelleCadastreLier, parcelleCadastreAjouter, peseeSave, cartoFondSet, qualifCreate: typeof qualifCreate === "function" ? qualifCreate : null, APP_VERSION };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.56.0-alpha.1-guides.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
ok(L.profilEnregistrer(d, { regions: ['champagne', 'bourgogne'], types: ['effervescent', 'blanc', 'rouge'], typesAuto: false }, 'u-fictif'));
ok(L.vignobleAppellationAjouter(d, 'champagne:champagne', 'u-fictif')); const rc = ok(L.vignobleAppellationAjouter(d, 'bourgogne:corton-charlemagne', 'u-fictif'));
L.entrepriseSet(d, { statuts: ['recoltant', 'negociant'] });
const cru = d.crus.find((c) => c.insee === '21010'); if (!cru) throw new Error('Aloxe-Corton absent des crus');
const p = ok(L.parcelleSave(d, { nom: 'Parcelle fictive en Corton-Charlemagne', cruId: cru.id, appellationId: rc.id, cepageId: 'chard' }));
const carre = (x, y) => ({ type: 'Polygon', coordinates: [[[x, y], [x + 0.001, y], [x + 0.001, y + 0.001], [x, y + 0.001], [x, y]]] });
ok(L.parcelleCadastreLier(d, p.id, { idu: '21010000AB0901', commune: '21010', prefixe: '000', section: 'AB', numero: '0901', contenance: 1200, geo: carre(4.86, 47.07) }, { millesime: '2026-09-01', surface: true }));
ok(L.parcelleCadastreAjouter(d, p.id, { idu: '21010000AB0902', commune: '21010', prefixe: '000', section: 'AB', numero: '0902', contenance: 800, geo: carre(4.862, 47.07) }, { millesime: '2026-09-01', surface: true }));
ok(L.peseeSave(d, { date: '2026-09-20', heure: '09:30', cepageId: 'chard', kg: '850', tap: '11.2', caisses: '20', etat: 'sain', cruId: cru.id, parcelleId: p.id, appellationId: rc.id, qualifId: 'conv' }, null, { par: 'u-fictif', maintenant: '2026-09-20T09:31:00Z' }));
if (!d.lists.qualifs.some((q) => q.id === 'biosuisse')) d.lists.qualifs.push({ id: 'biosuisse', label: 'Bio Suisse (Bourgeon)', court: 'BSU', couleur: '#5C8F2E', referentiels: ['bio-suisse'] });
ok(L.cartoFondSet(d, true, 'u-fictif', 'plan'));
d.meta.modifLe = '2026-12-26T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.57.0-alpha.1-vignobles.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out);
