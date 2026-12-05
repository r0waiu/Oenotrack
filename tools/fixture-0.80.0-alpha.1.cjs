// Base de test 0.80.0-alpha.1 (données fictives) : la base 0.79.0-alpha.1 rouverte par cette version, avec
//  - une règle « Allergènes et 1er lundi (fictif) » aux seuls déclencheurs nouveaux (allergène, 1er lundi du mois) et la condition
//    « pendant une activité » (tirage) — gardés à part (declencheursPlus, conditionsPlus) pour les versions antérieures ;
//  - une ligne « Pompe fictive (0.80.0-alpha.1) » qui l'utilise ;
//  - une période de fermeture (congés d'été fictifs)
// → test/fixtures/base-0.80.0-alpha.1-exigences.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, hygRegleSave, hygFermeturesSet, locauxDe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.79.0-alpha.1-delais.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const loc = L.locauxDe(d)[0].id; const act = (d.lists.actionsHygiene || [])[0].id;
const r = ok(L.hygRegleSave(d, { nom: 'Allergènes et 1er lundi (fictif)', declencheurs: [{ type: 'allergene', allergenes: ['oeuf', 'lait'] }, { type: 'nemeJour', rang: 1, jour: 1 }], conditions: [{ type: 'activite', activites: ['tirage'], jours: 2 }], retard: 1 }, null, 'fictif'), 'règle');
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Pompe fictive (0.80.0-alpha.1)', cible: { type: 'locaux', ids: [loc] }, actionId: act,
  frequences: [{ type: 'perso', regleId: r.id }], produits: [], mode: 'Pompe démontée et rincée (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Caviste fictif', danger: 'biologique', actif: true }), 'ligne');
ok(L.hygFermeturesSet(d, [{ du: '2027-08-02', au: '2027-08-15', libelle: 'Congés d’été (fictif)' }], 'fictif'), 'fermeture');
d.meta.modifLe = '2027-06-03T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.80.0-alpha.1-exigences.json'), JSON.stringify(d));
console.log('base-0.80.0-alpha.1-exigences.json :', L.APP_VERSION, JSON.stringify(d.reglesFrequence.find((x) => x.id === r.id)));
