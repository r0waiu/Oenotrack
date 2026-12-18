// Base de test 0.136.0-alpha.1 (données fictives) : la base 0.135.0-alpha.1 « contrats » avec la déclaration de récolte activée
// (document expérimental) — l'AOC Champagne ajoutée à la liste des appellations, « Lefèvre Père & Fils » coché comme l'exploitation
// elle-même (ses pesées 2026 forment la déclaration), brouillon de la déclaration 2026 avec une destination (raisins vendus), un
// dépassement corrigé (ligne Q), un produit ajouté sans récolte (motif « gibier ») ; eDR Champagne : une parcelle en métayage en espèces
// (bailleur fictif), pressoir nommé, réserve corrigée, CAF ; les autres apporteurs ont leur relevé.
// → test/fixtures/base-0.136.0-alpha.1-recolte.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, getR, APP_VERSION, appellationDepuisRef, drReglageSet, drDeclCreer, drDeclCampagne, drDeclValeur, drDeclDestination, drDeclAjouterProduit, drColonnes, docExpSet, parcelleSave, edrDeclReglage, edrDeclLigne, edrDeclCaf, edrDeclaration };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.135.0-alpha.1-contrats.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, m) => { if (!r || !r.ok) throw new Error(`${m} : ${r && r.msg}`); return r; };
const T = '2026-12-18T09:00:00Z';
ok(L.docExpSet(d, 'declarationRecolte', true, ''), 'document');
d.settings.experimental.le = T;
const app = L.appellationDepuisRef(d, 'champagne:champagne'); const appId = (app && app.id) || (d.lists.appellations.find((a) => a.ref && a.ref.id === 'champagne:champagne') || {}).id;
if (!appId) throw new Error('AOC Champagne non ajoutée');
const lef = d.apporteurs.find((x) => x.nom === 'Lefèvre Père & Fils');
ok(L.drReglageSet(d, { propres: [lef.id] }, '', T), 'propres');
const r = ok(L.drDeclCreer(d, 2026, '', T), 'déclaration');
const dec = d.declarationsRecolte.find((x) => x.id === r.id); dec.date = '2026-12-18'; dec.le = T; dec.maj = T;
const cols = L.drColonnes(d, L.getR(d), dec); const k = cols[0].cle;
ok(L.drDeclDestination(d, r.id, k, { ligne: 'G', nom: 'Négoce Fictif SA', ident: 'FR00999999999', kg: '1000', volL: '620' }, null, ''), 'destination');
ok(L.drDeclValeur(d, r.id, k, 'Q', 300, ''), 'Q');
ok(L.drDeclValeur(d, r.id, k, 'mention', 'Exemple fictif', ''), 'mention');
ok(L.drDeclAjouterProduit(d, r.id, { appellationId: appId, couleur: 'rose' }, ''), 'produit');
ok(L.drDeclValeur(d, r.id, `${appId}|rose`, 'motif', 'gibier', ''), 'motif');
// eDR Champagne : « Les Crayères » en métayage en espèces (bailleur fictif, partage 0,75), pressoir nommé, réserve corrigée, CAF
const cra = d.parcelles.find((x) => x.nom === 'Les Crayères'); ok(L.parcelleSave(d, { ...cra, faireValoir: 'metayage_especes', bailleur: 'Bailleur Fictif', partage: '0,75' }, cra.id), 'faire-valoir');
const che = d.parcelles.find((x) => x.nom === 'Les Chétillons – rang 12'); ok(L.parcelleSave(d, { ...che, feuille: '' }, che.id), 'feuille');
ok(L.edrDeclReglage(d, r.id, 'pressoir', 'Pressoir fictif', ''), 'pressoir');
const E = L.edrDeclaration(d, L.getR(d), dec); ok(L.edrDeclLigne(d, r.id, E.lignes[0].cle, 'reserve', 1000, ''), 'réserve'); ok(L.edrDeclCaf(d, r.id, E.recap[0].cle, 'i', 500, ''), 'CAF');
dec.maj = T; dec.majPar = '';
d.settings.charte = 'terroirs';
d.meta.modifLe = '2026-12-18T23:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.136.0-alpha.1-recolte.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(L.APP_VERSION, '→', out, dec.numero, cols.map((c) => c.libelle).join(', '));
