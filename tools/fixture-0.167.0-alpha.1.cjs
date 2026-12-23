// Base de test 0.167.0-alpha.1 (données fictives) : la base de test de la 0.166.0-alpha.1 avec des modèles de liste de produits :
// - hygiène : « Affiche cuverie fictive 167 » (affiche, lieu Cuverie, consignes, urgences, A3) ; « Sélection fictive 167 » (produits cochés) ;
// - maintenance : « Vignettes fictives 167 » (vignettes, 3 par ligne, QR), avec un champ d'une version plus récente (gardé). Dates fixes.
// → test/fixtures/base-0.167.0-alpha.1-listes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, APP_VERSION, lpModeleSave };')({});
const LE = '2026-12-23T21:00:00.000Z'; const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.166.0-alpha.1-couches.json'), 'utf8'))); L.syncConfig(d);
ok(L.lpModeleSave(d, 'hygiene', { nom: 'Affiche cuverie fictive 167', reglage: { forme: 'affiche', champs: ['nom', 'pictos', 'mention', 'epi', 'concentration', 'rincage'], filtres: { lieu: 'cuverie' }, tri: 'danger', titre: 'Produits de la cuverie fictive', consignes: 'Toujours verser le produit dans l’eau.\nRincer après emploi.', urgence: 'Urgences : 15 (SAMU) ou 112', reference: 'HYG-F-167', version: '2', miseEnPage: { format: 'a3', orientation: 'portrait' } } }, null, '', LE), 'affiche');
ok(L.lpModeleSave(d, 'hygiene', { nom: 'Sélection fictive 167', reglage: { forme: 'rubriques', champs: ['nom', 'nature', 'concentration'], groupe: 'nature', ids: ['ph320', 'ph321'] } }, null, '', LE), 'sélection');
const v = ok(L.lpModeleSave(d, 'maintenance', { nom: 'Vignettes fictives 167', reglage: { forme: 'vignettes', champs: ['nom', 'usage', 'classeAlim', 'qr'], colonnes: 3, exclus: ['pm403'], groupe: 'famille' } }, null, '', LE), 'vignettes').id;
d.listesProduits.find((m) => m.id === v).champs.push('champ_plus_recent');
if (JSON.stringify(L.normalizeDb(L.clone(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.167.0-alpha.1-listes.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, d.listesProduits.length, 'modèles');
