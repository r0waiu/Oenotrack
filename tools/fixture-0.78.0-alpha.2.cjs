// Base de test 0.78.0-alpha.2 (données fictives) : la base 0.78.0-alpha.1 rouverte par cette version, avec
//  - une ligne « Tuyaux fictifs (0.78.0-alpha.2) » sur des locaux et matériel : changement de revendication et de qualité (vérifiés aux
//    transferts successifs), quinzaine « 1 vendredi sur 2 » calculée sur le jour choisi, dernier passage connu ;
//  - une tâche clôturée avec une raison (hygieneAcquits avec son état)
// → test/fixtures/base-0.78.0-alpha.2-alertes.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, hygAcquitterLot, locauxDe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.78.0-alpha.1-regles.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const loc = L.locauxDe(d)[0].id; const act = (d.lists.actionsHygiene || [])[0].id;
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Tuyaux fictifs (0.78.0-alpha.2)', cible: { type: 'locaux', ids: [loc] }, actionId: act,
  frequences: [{ type: 'changementRevendication' }, { type: 'changementQualite' }, { type: 'quinzaine', jour: 5, debut: '13:30', fin: '16:00' }],
  derniere: '2027-05-07', produits: [], mode: 'Rinçage du circuit (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Caviste fictif', danger: 'certification', actif: true }), 'ligne');
ok(L.hygAcquitterLot(d, [{ cle: 'pn:fictif:per:x:2027-05-01', msg: 'Tâche fictive en retard.', etat: 'retard' }], { motif: 'Cuve remplie avant l’échéance (fictif).', date: '2027-05-20' }), 'clôture');
d.meta.modifLe = '2027-06-02T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.78.0-alpha.2-alertes.json'), JSON.stringify(d));
const e = d.planNettoyage.find((x) => x.libelle === 'Tuyaux fictifs (0.78.0-alpha.2)');
console.log('base-0.78.0-alpha.2-alertes.json :', L.APP_VERSION, e.derniere, e.frequences.map((f) => f.type).join(), JSON.stringify(e.quand), d.hygieneAcquits.length);
