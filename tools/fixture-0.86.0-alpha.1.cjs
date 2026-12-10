// Base de test 0.86.0-alpha.1 (données fictives) : la base 0.85.0-alpha.5 « logo » ouverte par cette version, avec un journal des accès
// sur trois ans dont les entrées de plus de 24 mois ont été archivées (registre db.auditArchives, fichier chiffré par un mot de passe fictif).
// → test/fixtures/base-0.86.0-alpha.1-archives.json et journal/archives-0.86.0-alpha.1-entrees.json (entrées archivées, pour les tests de synchronisation)
const fs = require('fs'); const path = require('path');
require('./moteurs-geles.cjs').restaurer(); // 0.94.0-alpha.1 : moteurs gelés reconstruits à la demande
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { estAdmin, normalizeDb, syncConfig, APP_VERSION, auditArchivables, auditArchiveFichier, auditArchiver, chiffrementDeriver };')({});
(async () => {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.85.0-alpha.5-logo.json'), 'utf8'));
  const d = L.normalizeDb(base); L.syncConfig(d);
  const anciennes = [
    { id: 'au-f1', date: '2024-01-15T08:00:00.000Z', uid: '', action: 'connexion', type: '', cibleId: '', resume: 'Connexion (fictive)' },
    { id: 'au-f2', date: '2024-03-02T09:30:00.000Z', uid: '', action: 'modification', type: 'parametres', cibleId: '', resume: 'Paramètres : listes (fictif)' }];
  d.audit = [...anciennes, ...(d.audit || []), { id: 'au-f3', date: '2027-06-20T08:00:00.000Z', uid: '', action: 'connexion', type: '', cibleId: '', resume: 'Connexion (fictive, récente)' }];
  const k = await L.chiffrementDeriver('Archive-fictive-086', null, 10000);
  const F = await L.auditArchiveFichier(d, L.auditArchivables(d, '2027-06-24'), k, { chiffre: 'mdp', le: '2027-06-24T08:00:00.000Z' });
  const adm = ((d.utilisateurs || []).find((u) => L.estAdmin(d, u.id)) || {}).id || ''; const r = L.auditArchiver(d, F, adm, '2027-06-24'); if (!r.ok) throw new Error(r.msg);
  d.meta.modifLe = '2027-06-24T08:00:00Z';
  fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.86.0-alpha.1-archives.json'), JSON.stringify(d));
  fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'journal', 'archives-0.86.0-alpha.1-entrees.json'), JSON.stringify(anciennes));
  console.log('base-0.86.0-alpha.1-archives.json :', L.APP_VERSION, '·', r.n, 'entrée(s) archivée(s)');
})();
