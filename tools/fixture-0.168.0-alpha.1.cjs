// Base de test 0.168.0-alpha.1 (données fictives) : la base de test de la 0.167.0-alpha.1 avec les couleurs des produits sur les impressions :
// - deux couleurs changées pour l'équipe (nature « acide », danger) ; une couleur choisie sur un produit d'hygiène et sur un de maintenance ;
// - « Affiche cuverie fictive 167 » en couleur selon le danger (bandeau) ; plan de nettoyage imprimé selon la nature. Dates fixes.
// → test/fixtures/base-0.168.0-alpha.1-couleurs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, APP_VERSION, lpModeleSave, lpModeleDe, cpCouleurSet, cpProduitCouleurSet, planImpressionSet };')({});
const LE = '2026-12-23T23:00:00.000Z'; const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.167.0-alpha.1-listes.json'), 'utf8'))); L.syncConfig(d);
ok(L.cpCouleurSet(d, 'hygiene', 'nature', 'acide', '#C2589B', '', LE), 'nature'); ok(L.cpCouleurSet(d, 'hygiene', 'mention', 'danger', '#B3261E', '', LE), 'danger');
ok(L.cpProduitCouleurSet(d, 'hygiene', 'ph320', '#2F6FB3'), 'produit'); ok(L.cpProduitCouleurSet(d, 'maintenance', 'pm401', '#D9B21F'), 'maintenance');
const m = d.listesProduits.find((x) => x.nom === 'Affiche cuverie fictive 167'); const r = L.lpModeleDe(d, 'hygiene', m.id).reglage;
ok(L.lpModeleSave(d, 'hygiene', { nom: m.nom, reglage: { ...r, couleur: { param: 'mention', etendue: 'bandeau' } } }, m.id, '', LE), 'modèle');
ok(L.planImpressionSet(d, { couleur: { param: 'nature', etendue: 'fond' } }, ''), 'plan'); d.planNettoyageImpression.le = LE;
if (JSON.stringify(L.normalizeDb(L.clone(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.168.0-alpha.1-couleurs.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, JSON.stringify(d.settings.couleursProduits));
