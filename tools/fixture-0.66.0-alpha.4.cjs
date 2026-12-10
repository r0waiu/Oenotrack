// Base de test 0.66.0-alpha.4 (données fictives) : base écrite par la 0.66.0-alpha.3 (moteur gelé) dont le compteur des identifiants est
// revenu en arrière — journal des accès avec deux n° en double (contenus différents) et une copie identique, attente « journal des accès »
// sans objet (n° en double vus comme « réécrits ailleurs »), meta.seq plus petit que les n° déjà donnés → test/fixtures/base-0.66.0-alpha.4-journal.json
const fs = require('fs'); const path = require('path');
require('./moteurs-geles.cjs').restaurer(); // 0.94.0-alpha.1 : moteurs gelés reconstruits à la demande
const dir = path.join(__dirname, '..', 'test', 'anciennes', '0.66.0-alpha.3');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.3-installation.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const ref = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.61.0-alpha.3-modeles.json'), 'utf8')); // comptes fictifs
d.utilisateurs = ref.utilisateurs; d.profils = ref.profils;
const u = (d.utilisateurs[0] || {}).id || 'usr1';
d.audit = [
  { id: 'au900-zzz', date: '2027-01-26T08:00:00.000Z', uid: u, action: 'connexion', type: 'mdp', cibleId: '', resume: 'Connexion (fictive)' },
  { id: 'au902-zzz', date: '2027-01-26T08:05:00.000Z', uid: u, action: 'creation', type: 'produits', cibleId: '', resume: 'produits : 1 ajout(s) (fictif)' },
  { id: 'au904-zzz', date: '2027-01-26T08:10:00.000Z', uid: u, action: 'creation', type: 'arrivages', cibleId: '', resume: 'arrivages : 1 ajout(s) (fictif)' },
  // compteur revenu à 899 : les mêmes n° redonnés à d'autres entrées
  { id: 'au902-zzz', date: '2027-01-26T09:00:00.000Z', uid: u, action: 'creation', type: 'produits', cibleId: '', resume: 'produits : 1 ajout(s) (fictif, après restauration)' },
  { id: 'au904-zzz', date: '2027-01-26T09:01:00.000Z', uid: u, action: 'modification', type: 'produits', cibleId: '', resume: 'produits : 1 modification(s) (fictif, après restauration)' },
  { id: 'au904-zzz', date: '2027-01-26T09:01:00.000Z', uid: u, action: 'modification', type: 'produits', cibleId: '', resume: 'produits : 1 modification(s) (fictif, après restauration)' },
];
d.meta.seq = 899;
d.meta.syncQuarantaine = [{ id: 'sqfictif', cle: 'audit', modif: [d.audit[1], d.audit[2]].map((x) => ({ ...x })), suppr: 0, le: '2027-01-26T09:02:00.000Z', source: 'PC fictif · oenotrack-base.json' }];
d.settings.securite = { ...(d.settings.securite || {}), actif: true }; d.settings.charte = 'nocturne';
d.meta.modifLe = '2027-01-26T10:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.66.0-alpha.4-journal.json'), JSON.stringify(d));
console.log('base-0.66.0-alpha.4-journal.json :', L.APP_VERSION, '· sécurité', !!(d.settings.securite && d.settings.securite.actif), '· journal', d.audit.length);
