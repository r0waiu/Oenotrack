// Base de test 0.77.0-alpha.1 (données fictives) : la base 0.76.0-alpha.1 rouverte par cette version, avec
//  - une ligne du plan de nettoyage écrite avant 0.77 (fréquence en texte libre), convertie une fois par normalizeDb (trace settings.frequences077) ;
//  - une ligne enregistrée avec des fréquences structurées (quinzaine sur créneau, rotation des zones, changement de qualité, précision) et
//    deux encadrés ;
//  - le modèle d'impression en forme « Fiches de nettoyage (PND) », avec une section d'introduction et un titre de section
// → test/fixtures/base-0.77.0-alpha.1-frequences.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, planEntreeSave, planImpressionSet, PLAN_NETTOYAGE_MODELE, locauxDe };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.76.0-alpha.1-espaces.json'), 'utf8'));
// ligne d'avant 0.77 (comme une version antérieure l'aurait écrite)
if (!Array.isArray(base.planNettoyage)) base.planNettoyage = L.PLAN_NETTOYAGE_MODELE();
const act = (base.lists.actionsHygiene || [])[0].id;
base.planNettoyage.push({ id: 'pn-fx77-texte', zone: 'cuverie', libelle: 'Caniveaux de la cuverie (fictif)', cible: { type: 'locaux' }, actionId: act, quand: [{ type: 'texte', texte: 'Fin de semaine ; en cas de salissures tenaces ; selon la météo du jour' }], produits: [], mode: 'Balai-brosse puis rinçage (fictif).', controle: 'visuel', enregistrer: true, actif: true });
delete (base.settings || {}).frequences077;
const d = L.normalizeDb(base); L.syncConfig(d);
const ok = (r, n) => { if (!r || !r.ok) throw new Error(`fixture : ${n} : ${r && r.msg}`); return r; };
const loc = L.locauxDe(d).slice(0, 2).map((x) => x.id);
ok(L.planEntreeSave(d, { zone: 'cuverie', libelle: 'Zones de stockage (fictif 0.77)', cible: { type: 'locaux', ids: loc }, actionId: act,
  frequences: [{ type: 'quinzaine', jour: 5, debut: '13:30', fin: '16:00', precision: 'créneau collectif fictif' }, { type: 'rotation', semaines: 8, maxSemaines: 13 }, { type: 'changementQualite' }],
  encadres: [{ type: 'bio', texte: 'Produit homologué pour la revendication Bio (fictif).' }, { type: 'interdiction', titre: 'INTERDIT', texte: 'Jamais de chlore (fictif).' }],
  produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], mode: 'Nettoyage puis rinçage (fictif).', controle: 'visuel', enregistrer: true, responsable: 'Opérateur fictif', danger: 'biologique', actif: true }), 'ligne structurée');
ok(L.planImpressionSet(d, { forme: 'pnd', introduction: { titre: '', lignes: [{ intitule: 'Objet', texte: 'Plan de nettoyage fictif.' }] }, sections: { cuverie: 'Cuverie (fictif)' } }, 'u-fictif'), 'modèle');
d.meta.modifLe = '2027-05-27T09:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.77.0-alpha.1-frequences.json'), JSON.stringify(d));
const e = d.planNettoyage.find((x) => x.id === 'pn-fx77-texte');
console.log('base-0.77.0-alpha.1-frequences.json :', L.APP_VERSION, e.frequences.map((f) => f.type).join(','), (d.settings.frequences077 || {}).changements.length, d.planNettoyageImpression.forme);
