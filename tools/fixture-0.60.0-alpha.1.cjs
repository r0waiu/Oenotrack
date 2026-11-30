// Base de test 0.60.0-alpha.1 (données fictives) : la base 0.59.0-alpha.1 rouverte par cette version — chaîne type « négoce » appliquée
// (tables d'exemple créées, une version par stade avec la trace `modele`), règle d'habillage avec la trace d'une proposition de l'IA,
// donnée « mention de dosage » → test/fixtures/base-0.60.0-alpha.1-chaine.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, codifChaineProposition, codifPropositionsAppliquer, codifVersionSet };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.59.0-alpha.1-codification.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const P = ok(L.codifChaineProposition(d, 'negoce'));
ok(L.codifPropositionsAppliquer(d, { propositions: P.propositions.filter((p) => p.stade !== 'habillage'), tables: P.tables, des: '2027-02-01', modele: 'negoce', par: 'u-fictif' }));
const h = P.propositions.find((p) => p.stade === 'habillage');
ok(L.codifPropositionsAppliquer(d, { propositions: [h], tables: P.tables, des: '2027-02-01', ia: { usage: 'codificationDocs', modele: 'modele-fictif', fournisseur: 'anthropic', le: '2026-12-30T10:00:00Z' }, par: 'u-fictif' }));
d.meta.modifLe = '2026-12-31T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.60.0-alpha.1-chaine.json'), JSON.stringify(d));
console.log('base-0.60.0-alpha.1-chaine.json :', (d.codifTables || []).length, 'tables,', (d.codifRegles || []).length, 'règles');
