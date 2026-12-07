// Base de test 0.84.0-alpha.1 (données fictives) : la base 0.83.0-alpha.1 « dangers et eau » ouverte par cette version, puis
//  - un intrant « Sorbate fictif (84) » créé depuis une FT et une FDS fictives lues par le script (fpLire → fpReunir → fpProduitCreer) :
//    famille, forme, conditionnement, dose d'emploi, dose maximale (règles « à vérifier »), mention, pictogrammes, phrases H, protections
//    (systématiques et selon les cas), matières incompatibles, premiers secours, numéro d'urgence ;
//  - un produit d'hygiène « Chloronet fictif (84) » créé de la même façon (protections selon les cas : epiConditions).
// → test/fixtures/base-0.84.0-alpha.1-fiches-produits.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fpLire, fpReunir, fpProduitCreer };')({});
const TX = require(path.join(__dirname, '..', 'test', 'fixtures', 'fiches-produits', 'textes-fictifs.json'));
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.83.0-alpha.1-dangers-eau.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const lire = (t, fichier) => ({ ...L.fpLire(t, { fichier }), fichier });
const so = L.fpReunir([lire(TX.sorbateFt, 'FT sorbate fictif.pdf'), lire(TX.sorbateFds, 'FDS sorbate fictif.pdf')]);
ok(L.fpProduitCreer(d, 'oenologique', { nom: 'Sorbate fictif (84)' }, so.vals, { source: 'FT sorbate fictif.pdf' }), 'intrant');
const ch = L.fpReunir([lire(TX.chloreFt, 'FT chloronet fictif.pdf'), lire(TX.chloreFds, 'FDS chloronet fictif.pdf')]);
ok(L.fpProduitCreer(d, 'hygiene', { nom: 'Chloronet fictif (84)' }, ch.vals), 'produit d’hygiène');
d.meta.modifLe = '2027-06-11T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.84.0-alpha.1-fiches-produits.json'), JSON.stringify(d));
const p = d.produits.find((x) => x.nom === 'Sorbate fictif (84)'); const h = d.produitsHygiene.find((x) => x.nom === 'Chloronet fictif (84)');
console.log('base-0.84.0-alpha.1-fiches-produits.json :', L.APP_VERSION, JSON.stringify({ intrant: { famille: p.famille, forme: p.forme, unite: p.unite, mention: p.mention, pictos: p.pictos, epi: p.epi, epiConditions: p.epiConditions, regles: d.regles.filter((r) => r.produitId === p.id && r.doseMax != null).length }, hygiene: { type: h.type, epi: h.epi, epiConditions: h.epiConditions, conc: [h.concMin, h.concMax, h.concUnite] } }));
