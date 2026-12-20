// Base de test 0.153.0-alpha.1 (données fictives) : la base de test de la 0.152.0-alpha.1 avec des marques saisies comme avant la 0.151
// (sans fiche commune ni lien), telles qu'une version antérieure les a écrites : chez Compas (fo17) « Sucrerie du Nord (fictif) » et
// « IOC » (fournisseur de même nom), chez Sofralab (fo14) « Sucrerie du Nord (fictif) » aussi, chez « Hygiène du Chai (fictif) »
// « Détergents Martin (fictif) ». Écrites telles quelles, sans normalisation : la 0.153.0-alpha.1 crée les fiches à l'ouverture.
// → test/fixtures/base-0.153.0-alpha.1-marques-anciennes.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.152.0-alpha.1-retour.json'), 'utf8'));
const f = (id) => d.fournisseurs.find((x) => x.id === id);
f('fo17').marques = [{ id: 'mq-ancienne-1', nom: 'Sucrerie du Nord (fictif)' }, { id: 'mq-ancienne-2', nom: 'IOC' }];
f('fo14').marques = [{ id: 'mq-ancienne-3', nom: 'Sucrerie du Nord (fictif)' }];
d.fournisseursHygiene[0].marques = [{ id: 'mq-ancienne-4', nom: 'Détergents Martin (fictif)' }];
d.meta.version = '0.153.0-alpha.1';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.153.0-alpha.1-marques-anciennes.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
