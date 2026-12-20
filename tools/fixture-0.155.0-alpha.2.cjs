// Base de test 0.155.0-alpha.2 (données fictives) : la base de test de la 0.155.0-alpha.1 (telle qu'écrite) — la marque « Sucrerie du Nord
// (fictif) » est listée chez Sofralab et Compas, sans fiche (reprise à l'ouverture). Sert à vérifier qu'une fiche de marque supprimée n'est
// plus recréée. → test/fixtures/base-0.155.0-alpha.2-marque-supprimee.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.155.0-alpha.1-propre-marque.json'), 'utf8'));
d.meta.version = '0.155.0-alpha.2';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.155.0-alpha.2-marque-supprimee.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
