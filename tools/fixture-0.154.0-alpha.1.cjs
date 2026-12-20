// Base de test 0.154.0-alpha.1 (données fictives) : la base de test de la 0.153.0-alpha.1 (telle qu'écrite, sans normalisation) avec des
// fabricants saisis en texte comme avant la 0.154 : « Tanins œnologiques » (Compas) fabriqué par « Martin Œnologie (fictif) » (fiche de marque
// existante, pas listée chez Compas), « Bactéries lactiques (FML) » (IOC) par « Laboratoire Inconnu (fictif) » (aucune fiche), la soude caustique
// (Hygiène du Chai) par « Détergents Martin (fictif) » (marque saisie sans fiche). La 0.154.0-alpha.1 relie à l'ouverture les deux premiers
// fabricants qui ont une fiche, sans rien créer ni ajouter aux marques revendues.
// → test/fixtures/base-0.154.0-alpha.1-fabricants.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.153.0-alpha.1-marques-anciennes.json'), 'utf8'));
const p = (id) => d.produits.find((x) => x.id === id);
p('pr47').fabricant = 'Martin Œnologie (fictif)';
p('pr53').fabricant = 'Laboratoire Inconnu (fictif)';
d.produitsHygiene.find((x) => x.id === 'ph319').fabricant = 'Détergents Martin (fictif)';
d.meta.version = '0.154.0-alpha.1';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.154.0-alpha.1-fabricants.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
