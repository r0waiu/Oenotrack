// Base de test 0.78.0-alpha.1 (données fictives) : la base 0.77.0-alpha.1 rouverte par cette version, avec
//  - une revendication « HVE (fictif) » ajoutée entre Conventionnel et BIO (le changement de revendication suit la liste) ;
//  - deux règles de fréquence de l'exploitation : « Fûts : 2 soutirages (fictif) » (opérations, période de l'année, fûts, délais) et
//    « Arrivée en BIO (fictif) » (changement de revendication vers BIO seulement) ;
//  - une ligne du plan qui utilise ces règles et une fréquence « changement de revendication » avec ses arrivées choisies
// → test/fixtures/base-0.78.0-alpha.1-regles.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, hygRegleSave, locauxDe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.77.0-alpha.1-frequences.json'), 'utf8'));
const d = L.normalizeDb(base);
const Q = d.lists.qualifs; if (!Q.some((q) => q.id === 'hve-fx')) Q.splice(1, 0, { id: 'hve-fx', label: 'HVE (fictif)', court: 'HVE', couleur: '#7A8F3E' });
L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const fut = (d.lists.typesContenant || []).find((t) => /f[uû]t|barrique/i.test(t.label)) || d.lists.typesContenant[0];
const r1 = ok(L.hygRegleSave(d, { nom: 'Fûts : 2 soutirages (fictif)', declencheurs: [{ type: 'operations', ops: ['soutirage'], n: 2 }, { type: 'campagne', etape: 'apresVendanges' }],
  conditions: [{ type: 'periode', du: '09-01', au: '11-30' }, { type: 'cible', formes: [fut.id], locaux: [] }], retard: 2, nonConforme: 10, note: 'Règle fictive.' }, null, 'u-fictif'), 'règle opérations');
const r2 = ok(L.hygRegleSave(d, { nom: 'Arrivée en BIO (fictif)', declencheurs: [{ type: 'revendication', vers: ['bio'] }], conditions: [] }, null, 'u-fictif'), 'règle revendication');
const act = (d.lists.actionsHygiene || [])[0].id;
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Fûts et cuves (fictif 0.78)', cible: { type: 'contenants', formes: [] }, actionId: act,
  frequences: [{ type: 'perso', regleId: r1.id, precision: 'rinçage à l’eau chaude' }, { type: 'perso', regleId: r2.id }, { type: 'changementRevendication', vers: ['dem'] }],
  produits: [], mode: 'Rinçage (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Caviste fictif', danger: 'biologique', actif: true }), 'ligne');
d.meta.modifLe = '2027-05-30T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.78.0-alpha.1-regles.json'), JSON.stringify(d));
const e = d.planNettoyage.find((x) => x.libelle === 'Fûts et cuves (fictif 0.78)');
console.log('base-0.78.0-alpha.1-regles.json :', L.APP_VERSION, d.reglesFrequence.length, e.frequences.map((f) => `${f.type}${f.nom ? `:${f.nom}` : ''}`).join(', '), JSON.stringify(e.quand));
