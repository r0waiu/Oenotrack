// Base de test 0.86.0-alpha.3 (données fictives) : la base 0.86.0-alpha.2 « menu » ouverte par cette version, avec un compte auditeur
// (fictif) à qui l'on a donné, par erreur, le profil d'administrateur, et un administrateur désactivé : depuis 0.86.0-alpha.3, ni l'un ni
// l'autre n'a les droits d'administrateur. Rien de nouveau dans la base. → test/fixtures/base-0.86.0-alpha.3-correctifs.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.86.0-alpha.2-menu.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const adm = d.utilisateurs.find((u) => u.profilId === 'pf_admin') || d.utilisateurs[0];
d.utilisateurs.push({ id: 'u-aud-fictif', nom: 'Auditeur fictif', identifiant: 'auditeur-fictif', profilId: adm.profilId, actif: true, audit: { auditId: 'aud-fictif' } });
d.utilisateurs.push({ id: 'u-ancien-admin', nom: 'Ancien administrateur fictif', identifiant: 'ancien-admin', profilId: adm.profilId, actif: false });
d.meta.modifLe = '2027-06-27T08:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.86.0-alpha.3-correctifs.json'), JSON.stringify(d));
console.log('base-0.86.0-alpha.3-correctifs.json :', L.APP_VERSION, '· utilisateurs', d.utilisateurs.length);
