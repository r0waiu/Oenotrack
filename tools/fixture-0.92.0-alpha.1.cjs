// Base de test 0.92.0-alpha.1 (données fictives) : la base 0.91.0-alpha.1 « cohérence » ouverte par cette version, avec le lot 7 de
// l'audit complet — identifiants activés (comptes fictifs de la base 0.91), un audit fictif dont le compte auditeur sur place a été créé par une
// version antérieure (la création n'est plus proposée : le compte reste lisible et se retire), une pièce communiquée sur place, une
// pièce communiquée par page chiffrée au nom neutre ; le chiffrement de l'équipe n'est pas actif (dossier « en clair »).
// → test/fixtures/base-0.92.0-alpha.1-securite.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, securiteActiver, mdpEmpreinte, estAdmin, auditSave, auditDe, auditCompteCreer, auditEnvoiAjouter, auditPartageOuvrir, auditCodePreparer, auditFichierNom, getR, utilisateurDe, chiffrementReglage };')({});
(async () => {
  const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.91.0-alpha.1-coherence.json'), 'utf8'));
  const d = L.normalizeDb(base); L.syncConfig(d);
  const ok = (r, quoi) => { if (!r || !r.ok) throw new Error(`${quoi} : ${r && r.msg}`); return r; };
  // identifiants : déjà activés dans la base 0.91 (comptes fictifs) — un administrateur actif crée l'audit
  const admU = d.utilisateurs.find((u) => u.actif !== false && L.estAdmin(d, u.id)); if (!admU) throw new Error('aucun administrateur actif dans la base 0.91');
  const adm = admU.id;
  // audit fictif, compte sur place d'avant, pièce sur place, puis partage par pages et pièce au nom neutre
  const a = ok(L.auditSave(d, null, { modeleId: 'bio', debut: '2026-01-01', fin: '2026-12-31', date: '2026-12-09', organisme: 'Organisme fictif 92' }), 'audit');
  ok(L.auditCompteCreer(d, a.id, { identifiant: 'auditeur92', mdp: await L.mdpEmpreinte('Fictif-0092-audit', 1000), expireLe: '2026-12-20', le: '2026-12-09T08:00:00Z' }, adm, { anterieur: true }), 'compte sur place d’avant');
  const R = L.getR(d);
  ok(L.auditEnvoiAjouter(d, a.id, { piece: { type: 'piece', id: 'bilan' }, canal: 'surplace', le: '2026-12-09T08:10:00Z' }, adm, R), 'pièce sur place');
  const c = await L.auditCodePreparer('ABCD-EFGH-JKLM-NPQR', 1000);
  ok(L.auditPartageOuvrir(d, a.id, { fournisseur: 'paquet', emails: 'auditeur@organisme.example', code: c.info, expireLe: '2026-12-31', aujourdhui: '2026-12-09' }, adm), 'partage par pages');
  ok(L.auditEnvoiAjouter(d, a.id, { piece: { type: 'piece', id: 'intrants' }, canal: 'paquet', fichier: { nom: L.auditFichierNom(2, 'Registre des intrants', 'fr'), taille: 1234 }, le: '2026-12-09T08:20:00Z' }, adm, R), 'pièce par page chiffrée');
  if (L.chiffrementReglage(d)) throw new Error('chiffrement actif : la base de test doit rester « en clair »');
  if (!/^02 - Pièce\.html$/.test(L.auditDe(d, a.id).envois[1].fichier.nom)) throw new Error('nom de fichier neutre attendu');
  d.meta.modifLe = '2026-12-09T09:00:00.000Z'; d.meta.version = L.APP_VERSION;
  const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.92.0-alpha.1-securite.json');
  fs.writeFileSync(out, JSON.stringify(d)); console.log('écrit', path.relative(process.cwd(), out), Math.round(fs.statSync(out).size / 1024), 'Ko');
})().catch((e) => { console.error(e); process.exit(1); });
