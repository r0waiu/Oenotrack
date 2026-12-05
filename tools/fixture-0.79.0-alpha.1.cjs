// Base de test 0.79.0-alpha.1 (données fictives) : la base 0.78.0-alpha.2 rouverte par cette version, avec
//  - une ligne « Bacs fictifs (0.79.0-alpha.1) » tous les 10 jours avec ses délais propres (en retard après 2 jours, non conforme après 7) ;
//  - une règle de l'exploitation copiée d'une fréquence prête (« Copie : … », fin de semaine)
// → test/fixtures/base-0.79.0-alpha.1-delais.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, hygFreqCopierRegle, locauxDe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.78.0-alpha.2-alertes.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const loc = L.locauxDe(d)[0].id; const act = (d.lists.actionsHygiene || [])[0].id;
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Bacs fictifs (0.79.0-alpha.1)', cible: { type: 'locaux', ids: [loc] }, actionId: act,
  frequences: [{ type: 'periodique', jours: 10 }], delais: { retard: 2, nonConforme: 7 }, derniere: '2027-05-20',
  produits: [], mode: 'Bacs de rétention vidés et rincés (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Caviste fictif', danger: 'biologique', actif: true }), 'ligne');
const r = ok(L.hygFreqCopierRegle(d, { type: 'finSemaine' }, { par: 'fictif' }), 'copie');
d.meta.modifLe = '2027-06-03T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.79.0-alpha.1-delais.json'), JSON.stringify(d));
const e = d.planNettoyage.find((x) => x.libelle === 'Bacs fictifs (0.79.0-alpha.1)');
console.log('base-0.79.0-alpha.1-delais.json :', L.APP_VERSION, JSON.stringify(e.delais), d.reglesFrequence.find((x) => x.id === r.id).nom);
