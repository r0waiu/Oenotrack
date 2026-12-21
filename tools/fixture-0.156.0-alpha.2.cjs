// Base de test 0.156.0-alpha.2 (données fictives) : la base de test de la 0.156.0-alpha.1 avec deux entrées de plus au journal des conflits —
// un sulfitage (op144) dont les intrants diffèrent (liste d'objets : la 0.156.0-alpha.1 s'arrêtait sur « Sauvegarde & Drive ») et une entrée
// de forme inattendue (autre version en liste mêlée). → test/fixtures/base-0.156.0-alpha.2-conflits-listes.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.156.0-alpha.1-conflits.json'), 'utf8'));
const op = d.ops.find((x) => x.id === 'op144');
d.meta.syncConflits.unshift(
  { cle: 'ops', id: 'op144', libelle: 'Ajout d’intrants du 16/09/2025', garde: 'drive', nature: 'modification', autre: { ...op, lignes: [{ produitId: 'pr44', arrivageId: 'ar62', qty: 560 }, { produitId: 'pr46', arrivageId: 'ar64', qty: 600 }] }, champs: ['lignes'],
    date: '2026-12-21T15:30:00.000Z', fichier: 'oenotrack-base.json', appareil: 'Téléphone du chai (fictif)', ici: 'Bureau (fictif)', leGarde: '2026-12-21T15:00:00.000Z', leAutre: '2026-12-21T14:40:00.000Z' },
  { cle: 'lists.qualifs', id: 'q-essai-fictif', libelle: 'Revendication d’essai (fictive)', garde: 'appareil', nature: 'modification', autre: [{ id: 'q1', label: 'Essai' }, 'texte', 3, null], date: '2026-12-21T15:20:00.000Z', fichier: 'oenotrack-base.json' },
);
d.meta.version = '0.156.0-alpha.2';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.156.0-alpha.2-conflits-listes.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
