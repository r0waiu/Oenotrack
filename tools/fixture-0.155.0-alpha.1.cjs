// Base de test 0.155.0-alpha.1 (données fictives) : la base de test de la 0.154.0-alpha.2 où le fournisseur IOC est aussi sa propre marque
// (`marque: true`, `direct: true`), comme le fait la case « C'est aussi une marque » — telle qu'écrite, sans normalisation.
// → test/fixtures/base-0.155.0-alpha.1-propre-marque.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.154.0-alpha.2-session.json'), 'utf8'));
Object.assign(d.fournisseurs.find((x) => x.id === 'fo16'), { marque: true, direct: true, maj: '2026-12-20T10:00:00.000Z' });
d.meta.version = '0.155.0-alpha.1';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.155.0-alpha.1-propre-marque.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
