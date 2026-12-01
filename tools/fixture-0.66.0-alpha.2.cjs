// Base de test 0.66.0-alpha.2 (données fictives) : la base 0.66.0-alpha.1 rouverte par cette version (chaînes types de codification retirées :
// aucun changement de format) avec une règle d'habillage tracée « maison » (comme une règle créée avant le retrait) et la charte « Inox » → test/fixtures/base-0.66.0-alpha.2-codification.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.1-installation.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
d.settings.charte = 'inox';
d.codifRegles = (d.codifRegles || []).filter((r) => r.id !== 'habillage').concat([{ id: 'habillage', unicite: 'refus', declencheurs: [], versions: [{ id: 'v-hab-maison', des: '2027-01-01', briques: [{ type: 'texte', valeur: 'L' }, { type: 'date', champ: 'annee', chiffres: 2, encodage: 'chiffres' }, { type: 'date', champ: 'quantieme', chiffres: 3, encodage: 'chiffres' }], note: 'Règle fictive tracée « maison »', modele: 'maison', par: 'u', le: '2027-01-01T08:00:00Z' }], maj: '2027-01-01T08:00:00Z' }]);
d.meta.modifLe = '2027-01-21T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.2-codification.json'), JSON.stringify(d));
console.log('base-0.66.0-alpha.2-codification.json :', L.APP_VERSION, '· charte', d.settings.charte);
