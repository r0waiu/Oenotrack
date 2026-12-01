// Base de test 0.63.0-alpha.1 (données fictives) : jeu d'exemple avec un modèle de codification de l'exploitation importé (« Maison
// fictive » : marc, fractions à compteur commun, cuves cuvée + tailles), règles chargées depuis ce modèle, un pressurage codé (1C, 1T),
// option Champagne rosé activée → test/fixtures/base-0.63.0-alpha.1-modeles-expl.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { sampleDb, normalizeDb, syncConfig, getR, codifModeleExplImporter, codifModelesExplPour, codifModeleCharger, codifVersionSet, codifRegleOptions, opSave, marcSave, champagneRoseSet, profilEnregistrer, CODIF_MODELE_FORMAT };')({});
const ok = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
const d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
const modele = { nom: 'Maison fictive', desc: 'Modèle fictif de test', tables: [{ cle: 'cep', nom: 'Cépages fictifs', source: 'cepagesCuvee', par: { Chardonnay: 'CH', 'Pinot noir': 'PN', Meunier: 'MN', 'Chardonnay+Meunier': 'CM' } }, { cle: 'rev', nom: 'Revendication fictive', source: 'revendication', par: { Conventionnel: 'C', BIO: 'B', Demeter: 'D' } }],
  regles: [{ stade: 'marc', unicite: 'aucune', exemple: '12', briques: [{ type: 'variable', variable: 'marc' }] },
    { stade: 'fraction', unicite: 'aucune', exemple: '12C', briques: [{ type: 'compteur', chiffres: 1, raz: 'campagne', partage: 'operation' }, { type: 'variable', variable: 'fraction', rendu: 'court' }] },
    { stade: 'cuve', exemple: 'CHTN26C-1', briques: [{ type: 'variable', nom: 'cep', variable: 'cepagesCuvee', rendu: 'table', tableId: '@cep', seuil: 10 }, { type: 'variable', variable: 'taillesCouleur', rendu: 'court', seuil: 10 }, { type: 'millesime', nom: 'mil', chiffres: 2, ordre: 'majoritaire', sep: '/', seuil: 10 }, { type: 'variable', nom: 'rev', variable: 'revendication', rendu: 'table', tableId: '@rev' }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 1, raz: 'campagne', razParties: ['cep', 'mil', 'rev'] }] }] };
const im = ok(L.codifModeleExplImporter(d, { format: L.CODIF_MODELE_FORMAT, version: 1, modele }, { par: 'u-fictif' }));
['marc', 'fraction', 'cuve'].forEach((st) => { const m = L.codifModelesExplPour(d, st)[0]; const q = ok(L.codifModeleCharger(d, m.id, { par: 'u-fictif' })); ok(L.codifVersionSet(d, st, { des: '2026-08-01', briques: q.briques, note: 'Maison fictive' }, { par: 'u-fictif' })); if (q.unicite) ok(L.codifRegleOptions(d, st, { unicite: q.unicite })); });
const date = '2026-09-22'; const ap = ok(L.opSave(d, { type: 'apport', date, cepageId: 'chard', kg: 4000, qualifId: 'conv' })).op;
const R = L.getR(d, date); const vides = d.contenants.filter((c) => c.statut !== 'archive' && !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0.5)).map((c) => c.id);
ok(L.marcSave(d, { date, heureDebut: '09:00', equipementId: 'pressoir', charges: [{ apportId: ap.id, kg: 4000 }], code: '30', frac: { cuvee: { volL: 2050, contenantId: vides[0] }, taille1: { volL: 500, contenantId: vides[1] } } }, null, { par: 'u-fictif', maintenant: '2026-09-22T12:00:00Z' }));
ok(L.profilEnregistrer(d, { region: 'champagne', types: ['effervescent'], typesAuto: false }, 'u-fictif')); ok(L.champagneRoseSet(d, true, 'u-fictif'));
d.meta.modifLe = '2027-01-05T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.63.0-alpha.1-modeles-expl.json'), JSON.stringify(d));
console.log('base-0.63.0-alpha.1-modeles-expl.json :', im.id, d.lots.filter((l) => l.codif && ['marc', 'fraction'].includes(l.codif.stade)).map((l) => l.code).join(' '));
