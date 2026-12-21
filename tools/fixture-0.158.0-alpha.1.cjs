// Base de test 0.158.0-alpha.1 (données fictives) : la base de test de la 0.157.0-alpha.1 avec une fonction d'opérateur absente de la
// liste proposée (saisie libre gardée telle quelle) — la version ne change que l'aspect des listes. → test/fixtures/base-0.158.0-alpha.1-listes.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.157.0-alpha.1-hors-chai.json'), 'utf8'));
const o = (d.operateurs || [])[0]; if (o) o.fonction = 'Responsable des liqueurs (fictif)';
d.meta.version = '0.158.0-alpha.1';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.158.0-alpha.1-listes.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
