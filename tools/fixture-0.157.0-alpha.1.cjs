// Base de test 0.157.0-alpha.1 (données fictives) : la base de test de la 0.156.0-alpha.2 avec un produit d'hygiène « hors chai seulement »
// pour BIO (soude caustique : autorisée partout en Conventionnel et en Demeter ; seuls des vins conventionnels et BIO sont en cave), employé sur la ligne « sol de la cuverie » du plan de
// nettoyage. → test/fixtures/base-0.157.0-alpha.1-hors-chai.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.156.0-alpha.2-conflits-listes.json'), 'utf8'));
const p = d.produitsHygiene.find((x) => x.id === 'ph319'); p.revendications = ['conv', 'dem']; p.horsChai = ['bio'];
const e = d.planNettoyage.find((x) => x.id === 'pn_sol_cuverie'); e.produits = [{ produitId: 'ph319', conc: 5, concUnite: '%' }]; delete e.modele;
d.meta.version = '0.157.0-alpha.1';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.157.0-alpha.1-hors-chai.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
