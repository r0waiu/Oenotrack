// Base de test 0.85.0-alpha.1 (données fictives) : la base 0.83.0-alpha.1 « dangers et eau » ouverte par cette version, puis
//  - zone d'origine « Stockage et expéditions » (jamais utilisée) supprimée de la liste des zones du plan de nettoyage (marquée { masque, supprime }) ;
//  - nature d'origine « Détergent alcalin chloré » supprimée ;
//  - onglet d'ouverture réglé sur l'ancien regroupement « bouteilles » (réglage écrit par une version 0.76 à 0.83) ;
//  - produit d'hygiène fictif avec pictogrammes de danger et EPI (signaux ISO 7010 à l'affichage, rien de changé dans les données).
// → test/fixtures/base-0.85.0-alpha.1-navigation.json
const fs = require('fs'); const path = require('path');
// moteur 0.85.0-alpha.1 gelé (src/ est passé en 0.86.0-alpha.1 : la base doit être écrite par la 0.85)
const dir = path.join(__dirname, '..', 'test', 'anciennes', '0.85.0-alpha.1');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, hygListeSupprimer, hygListeUsage, hygProduitSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.83.0-alpha.1-dangers-eau.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
if (L.hygListeUsage(d, 'hygZones', 'stockage')) throw new Error('zone stockage utilisée');
ok(L.hygListeSupprimer(d, 'hygZones', 'stockage'), 'zone stockage');
ok(L.hygListeSupprimer(d, 'hygTypes', 'alcalin_chlore'), 'nature alcalin chloré');
d.settings.ongletDefaut = 'bouteilles';
ok(L.hygProduitSave(d, { nom: 'Détergent fictif chloré', type: 'alcalin', mention: 'danger', pictos: ['SGH05', 'SGH09'], epi: ['gants', 'lunettes', 'bottes'], fdsNonRequise: false }), 'produit');
d.meta.modifLe = '2027-06-20T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.1-navigation.json'), JSON.stringify(d));
console.log('base-0.85.0-alpha.1-navigation.json :', L.APP_VERSION, JSON.stringify({ zones: d.lists.hygZones.filter((x) => x.supprime), types: d.lists.hygTypes.filter((x) => x.supprime), onglet: d.settings.ongletDefaut }));
