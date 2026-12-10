// Base de test 0.90.0-alpha.1 (données fictives) : la base 0.89.0-alpha.1 « nombres » ouverte par cette version, avec le lot 5 de l'audit
// complet — un intrant créé depuis une fiche technique fictive dont la dose maximale est écrite « 1 000 mg/L » (règle à 100 g/hL, à
// vérifier), et une parcelle dont la référence cadastrale est une plage suivie d'une note (« ZZ 12 à 14 (vieilles vignes) »).
// → test/fixtures/base-0.90.0-alpha.1-extracteurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fpLire, fpReunir, fpProduitCreer, parcelleSave, cadRefsParse };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.89.0-alpha.1-nombres.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
const FT = ['FICHE TECHNIQUE', 'STABIFICTIF 90', 'Société Fictive Œnologie SAS', 'Révision : 12/01/2026', 'Forme : poudre', 'Dose d’emploi : 10 à 20 g/hL', 'Dose maximale légale : 1 000 mg/L dans le vin.', 'Conditionnement : sac de 1 kg', 'Conservation : 3 ans dans son emballage d’origine.'].join('\n');
const lu = { ...L.fpLire(FT, { fichier: 'FT stabifictif 90.pdf' }), fichier: 'FT stabifictif 90.pdf' };
const R = L.fpReunir([lu]); if (!R.vals.doseMax || R.vals.doseMax.valeur !== 100) throw new Error('dose maximale : ' + JSON.stringify(R.vals.doseMax));
ok(L.fpProduitCreer(d, 'oenologique', { nom: 'Stabifictif 90' }, R.vals, { source: 'FT stabifictif 90.pdf' }), 'intrant');
const cru = d.crus.find((c) => !c.masque) || d.crus[0];
ok(L.parcelleSave(d, { nom: 'Les Essais fictifs (90)', cruId: cru.id, cepageId: (d.lists.cepages[0] || {}).id, surface: 42, cadastre: 'ZZ 12 à 14 (vieilles vignes)' }), 'parcelle');
if (L.cadRefsParse('ZZ 12 à 14 (vieilles vignes)').length !== 3) throw new Error('cadastre');
d.meta.modifLe = '2026-12-09T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.90.0-alpha.1-extracteurs.json'), JSON.stringify(d));
console.log('base-0.90.0-alpha.1-extracteurs.json :', L.APP_VERSION, '· produits', d.produits.length, '· parcelles', d.parcelles.length);
