// Base de test 0.156.0-alpha.1 (données fictives) : la base de test de la 0.155.0-alpha.2 avec un journal des conflits — une entrée de
// la 0.156 (transfert op305 : volume et notes en conflit, appareil et heures notés), la même opération notée une fois plus tôt, une entrée
// d'avant (produit pr47, sans appareil ni heure), un code en double (sans autre version). → test/fixtures/base-0.156.0-alpha.1-conflits.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.155.0-alpha.2-marque-supprimee.json'), 'utf8'));
const op = d.ops.find((x) => x.id === 'op305'); const pr = d.produits.find((x) => x.id === 'pr47');
d.meta.syncConflits = [
  { cle: 'ops', id: 'op305', libelle: 'Transfert du 08/11/2026', garde: 'drive', nature: 'modification', autre: { ...op, volL: 350, notes: 'Saisi sur le téléphone (fictif)' }, champs: ['volL', 'notes'],
    date: '2026-12-21T09:15:00.000Z', fichier: 'oenotrack-base.json', appareil: 'Téléphone du chai (fictif)', ici: 'Bureau (fictif)', leGarde: '2026-12-21T08:40:00.000Z', leAutre: '2026-12-21T08:10:00.000Z' },
  { cle: 'produits', id: 'pr47', libelle: 'Tanins œnologiques', garde: 'appareil', nature: 'modification', autre: { ...pr, nom: 'Tanins (ancien nom fictif)', seuil: 5 }, date: '2026-12-20T10:11:00.000Z', fichier: 'oenotrack-base.json' },
  { cle: 'ops', id: 'op305', libelle: 'Transfert du 08/11/2026', garde: 'appareil', nature: 'modification', autre: { ...op, volL: 380 }, date: '2026-12-19T16:00:00.000Z', fichier: 'oenotrack-base.json' },
  { cle: 'lots', id: 'AS25-01', libelle: 'Lot « AS25-01 » en double', garde: 'appareil', nature: 'doublon', autre: null, date: '2026-12-18T11:00:00.000Z', fichier: 'oenotrack-base.json' },
];
d.meta.version = '0.156.0-alpha.1';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.156.0-alpha.1-conflits.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
