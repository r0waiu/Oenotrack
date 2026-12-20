// Base de test 0.154.0-alpha.2 (données fictives) : la base de test de la 0.154.0-alpha.1 avec un délai de verrouillage réglé (15 min,
// identifiants non activés) — rien de nouveau dans la base : la correction ne touche que la session
// de l'appareil. → test/fixtures/base-0.154.0-alpha.2-session.json
const fs = require('fs'); const path = require('path');
const d = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.154.0-alpha.1-fabricants.json'), 'utf8'));
d.settings.securite = { ...(d.settings.securite || {}), verrouMin: 15 };
d.meta.version = '0.154.0-alpha.2';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.154.0-alpha.2-session.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', out);
