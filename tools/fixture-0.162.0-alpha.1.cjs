// Base de test 0.162.0-alpha.1 (données fictives) : la base de test de la 0.161.0-alpha.1 avec les lieux d'emploi des produits d'hygiène —
// un nettoyant pour vitres (bureaux), un produit pour sanitaires, des consommables sans FDS, un désinfectant réservé au chai ; locaux courants
// ajoutés, une galerie de cave reprise comme local, une zone et un site reliés, lignes du plan type « Bureaux, sanitaires, cave et abords », un lieu ajouté « Boutique (fictif) », un local d'un site, un plan des lieux avec deux bureaux séparés ; deux
// entrées du journal (bureaux : rien à signaler ; cuve : produit prévu ailleurs, notée). Dates fixes.
// → test/fixtures/base-0.162.0-alpha.1-lieux-hygiene.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, hygProduitSave, hygLocauxCourantsAjouter, planTypeCharger, HYG_PLAN_LIEUX, hygListeAjouter, lieuLocalSave, planLieuxSave, planFormeSave, hygieneSave, emplacementSave, zoneSave, hygPlaceLieuSet, hygLocalDepuisPlace, APP_VERSION };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const J = '2026-12-22'; const LE = '2026-12-22T15:00:00.000Z';
const ok = (r) => { if (!r.ok) throw new Error(r.msg); return r; };
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.161.0-alpha.1-import-maintenance.json'), 'utf8'))); L.syncConfig(d);
ok(L.hygListeAjouter(d, 'hygZones', 'Boutique (fictif)'));
const P = (nom, type, lieux, o) => { const r = ok(L.hygProduitSave(d, { nom, type, forme: 'liquide', unite: 'L', concUnite: 'pur', rincage: '', lieux, ...o })); const p = d.produitsHygiene.find((x) => x.id === r.id); p.creeLe = J; p.modifLe = J; return p; };
const vit = P('Clairvitre fictif 162', 'vitres', ['locaux', 'boutique-fictif'], { fabricant: 'Netto (fictif)' });
P('Sanisol fictif 162', 'sanitaires', ['sanitaires'], { fabricant: 'Netto (fictif)', mention: 'attention', pictos: ['SGH07'], epi: ['gants'] });
P('Sacs et papier fictifs 162', 'consommables', [], { unite: 'u', forme: 'autre', fdsNonRequise: true });
{ const p = d.produitsHygiene.find((x) => x.id === 'ph320'); ok(L.hygProduitSave(d, { ...C(p), lieux: ['cuverie', 'pressoir', 'tirage'] }, 'ph320')); d.produitsHygiene.find((x) => x.id === 'ph320').modifLe = J; }
ok(L.hygLocauxCourantsAjouter(d)); ok(L.planTypeCharger(d, L.HYG_PLAN_LIEUX().map((x) => x.id), false, '')); d.planNettoyage.forEach((e) => { if (e.planType === 'lieux') e.chargeLe = LE; });
// lieux déjà existants : une galerie de la cave et une zone du plan de cave (fictives), un site relié
{ const gid = ok(L.emplacementSave(d, { nom: 'Galerie nord (fictif)', siteId: 'site1', genre: 'galerie' }, null, '')).id; const g = d.emplacements.find((e) => e.id === gid); g.le = LE; const z = ok(L.zoneSave(d, 'site2', { label: 'Salle des fûts (fictif)', x: 0, y: 0, w: 200, h: 120, mode: 'manuel' })).id;
  ok(L.hygPlaceLieuSet(d, `zone:site2:${z}`, 'cave', '', LE)); ok(L.hygPlaceLieuSet(d, 'site:site1', 'cuverie', '', LE)); ok(L.hygLocalDepuisPlace(d, `emp:${g.id}`)); }
// un local ajouté dans Paramètres › Lieux et un plan vierge : deux bureaux séparés (même lieu), les sanitaires (zone de nettoyage), la salle des fûts
{ const lid = ok(L.lieuLocalSave(d, { label: 'Archives (fictif)', zone: 'locaux', siteId: 'site1' })).id; const pid = ok(L.planLieuxSave(d, { nom: 'Rez-de-chaussée (fictif)', siteId: 'site1', ratio: 1.6 }, null, '', LE)).id;
  const F = (cle, x, y, w, h) => ok(L.planFormeSave(d, pid, { cle, x, y, w, h }, '', LE)); F('local:loc_bureaux', 0.05, 0.05, 0.2, 0.25); F('local:loc_bureaux', 0.7, 0.6, 0.2, 0.25); F('nett:sanitaires', 0.3, 0.05, 0.1, 0.2); F(`local:${lid}`, 0.45, 0.05, 0.15, 0.2); }
const H = (cibleType, cibleId, o) => ok(L.hygieneSave(d, { date: J, cibleType, cibleId, actionId: 'nettoyage', produits: [{ produitId: vit.id }], notes: 'Essai fictif 162', ...o }));
H('local', 'loc_bureaux', { planId: 'pl_vitres' }); H('contenant', 'ct30');
d.fournisseursHygiene.forEach((f) => { ['le', 'maj'].forEach((k) => { if (typeof f[k] === 'string' && f[k] > '2026-12-22') f[k] = LE; }); });
const e = d.hygiene.filter((h) => h.lieuEcarts); if (e.length !== 1 || e[0].cibleId !== 'ct30') throw new Error(JSON.stringify(e));
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.162.0-alpha.1-lieux-hygiene.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out, vit.id, d.produitsHygiene.length);
