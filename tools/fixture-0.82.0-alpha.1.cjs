// Base de test 0.82.0-alpha.1 (données fictives) : la base 0.81.0-alpha.1 réinitialisée à vide par cette version (baseReinitialisee :
// ni crus, ni équipements ou locaux types, ni plans de nettoyage et de maintenance modèles, un site vierge, trace meta.baseVide), puis
//  - un contenant fictif « Cuve fictive après remise à zéro » ;
//  - un cru fictif « Village fictif (0.82) » ;
//  - une reprise de stock fictive de 2 000 L de vin dans la cuve (lot « RZ-01 »).
// → test/fixtures/base-0.82.0-alpha.1-vide.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, baseReinitialisee, contSave, cruSave, opSave };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.81.0-alpha.1-plan-complet.json'), 'utf8'));
const av = L.normalizeDb(base); L.syncConfig(av);
const d = L.baseReinitialisee(av, { uid: '', appareil: 'Appareil fictif' }); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
ok(L.contSave(d, { nom: 'Cuve fictive après remise à zéro', type: 'cuve', matiere: 'inox', volMax: 5000, statut: 'actif' }), 'contenant');
ok(L.cruSave(d, { nom: 'Village fictif (0.82)', echelle: 'autre' }), 'cru');
const cid = d.contenants[0].id; ok(L.opSave(d, { type: 'reprise', date: '2027-06-05', contenantId: cid, volL: 2000, couleur: 'blanc', lotSpec: { code: 'RZ-01', designation: 'Vin fictif repris', millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: { chard: 100 }, crus: {} } }), 'reprise');
d.meta.modifLe = '2027-06-06T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.82.0-alpha.1-vide.json'), JSON.stringify(d));
console.log('base-0.82.0-alpha.1-vide.json :', L.APP_VERSION, JSON.stringify({ contenants: d.contenants.map((c) => c.nom), crus: d.crus.map((c) => c.nom), equipements: d.lists.equipements.length, locaux: d.lists.locaux.length, plans: [d.planNettoyage.length, d.planMaintenance.length], sites: d.sites.length, baseVide: d.meta.baseVide }));
