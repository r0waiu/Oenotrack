/* ============ ARCHIVES DU JOURNAL DES ACCÈS (0.86.0-alpha.1) ============
   Demande de l'exploitation : « archiver, garder 24 mois ». Le journal des accès (db.audit) n'est jamais élagué en silence : un
   administrateur peut ranger les entrées de plus de 24 mois (AUDIT_GARDER_MOIS) dans un fichier chiffré qu'il garde (clé de l'équipe si le
   chiffrement de l'équipe est actif et connu de l'appareil, sinon mot de passe choisi pour l'archive), puis les retirer de la base.
   - db.auditArchives = [{ id, le, par, du, au, n, empreinte (SHA-256 des entrées), nom (fichier), chiffre: 'equipe' | 'mdp', cles [empreintes
     des entrées archivées] }] : registre des archives, jamais supprimé ni modifié ; chaque archivage est aussi noté au journal des accès ;
   - une entrée archivée est reconnue par l'empreinte de son contenu (auditArchiveCle, sans le n° : un n° réparé ailleurs reste reconnu) ;
     auditArchivesAppliquer (normalizeDb) la retire du journal ; la synchronisation ne la rajoute pas (syncAuditReunir) ;
   - gardeDroits : retirer des entrées du journal n'est permis qu'à un administrateur, et seulement celles du nouvel enregistrement ;
   - registre reçu par synchronisation sur un appareil à identifiants : en attente (SYNC_SENSIBLES), accepté par un administrateur ;
   - fichier : { format: AUDIT_ARCHIVE_FORMAT, version, du, au, n, cree, chiffre, enveloppe (chiffrerTexte) } ; contenu déchiffré :
     { format, version, appVersion, exploitation, du, au, n, entrees, utilisateurs { uid: { nom, identifiant } }, le, par, empreinte }.
   Une version antérieure garde le registre (clé inconnue) ; avec identifiants, elle signale les entrées « retirées ailleurs, gardées ici ». */
const AUDIT_GARDER_MOIS = 24;
const AUDIT_ARCHIVE_FORMAT = 'oenotrack-archive-journal';
const AUDIT_ARCHIVE_VERSION = 1;
const AUDIT_ARCHIVES_MAX_CLES = 200000;
const auditArchiveCle = (x) => hash36(auditContenu(x));
// date limite : entrées strictement plus anciennes que ce jour (même jour il y a 24 mois)
function auditDateLimite(auj, mois) {
  const t = isoOK(auj) ? auj : todayISO(); const [y, m, d] = t.split('-').map(Number); const n = hasNum(mois) ? num(mois) : AUDIT_GARDER_MOIS;
  const u = new Date(Date.UTC(y, m - 1 - n, 1)); const fin = new Date(Date.UTC(u.getUTCFullYear(), u.getUTCMonth() + 1, 0)).getUTCDate();
  return `${u.getUTCFullYear()}-${String(u.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(d, fin)).padStart(2, '0')}`;
}
const auditArchivesDe = (db) => (db && Array.isArray(db.auditArchives) ? db.auditArchives.filter((a) => a && typeof a === 'object' && a.id && Array.isArray(a.cles)) : []);
function auditArchivesCles(db) { const s = new Set(); auditArchivesDe(db).forEach((a) => a.cles.forEach((k) => { if (typeof k === 'string') s.add(k); })); return s; }
// entrées à archiver : plus anciennes que la limite (date seule comparée)
function auditArchivables(db, auj, mois) {
  const lim = auditDateLimite(auj, mois);
  return (Array.isArray(db && db.audit) ? db.audit : []).filter((x) => x && typeof x === 'object' && String(x.date || '').slice(0, 10) && String(x.date || '').slice(0, 10) < lim);
}
const auditTriDate = (L) => L.slice().sort((p, q) => (String(p.date || '') < String(q.date || '') ? -1 : String(p.date || '') > String(q.date || '') ? 1 : 0));
// empreinte SHA-256 (hexadécimal) des entrées, dans l'ordre des dates
async function auditArchiveEmpreinte(entrees) {
  const c = chSubtle(); const h = await c.subtle.digest('SHA-256', new TextEncoder().encode(canon(auditTriDate(entrees))));
  return Array.from(new Uint8Array(h)).map((b) => b.toString(16).padStart(2, '0')).join('');
}
// contenu en clair du fichier (noms des utilisateurs repris : l'archive reste lisible si un compte est supprimé ensuite)
function auditArchiveContenu(db, entrees, o) {
  const E = auditTriDate(entrees); const us = {}; E.forEach((x) => { if (x.uid && !us[x.uid]) { const u = utilisateurDe(db, x.uid); us[x.uid] = u ? { nom: u.nom || '', identifiant: u.identifiant || '' } : { nom: '', identifiant: '' }; } });
  const ent = db && db.entreprise ? (db.entreprise.nom || db.entreprise.raisonSociale || '') : '';
  return { format: AUDIT_ARCHIVE_FORMAT, version: AUDIT_ARCHIVE_VERSION, appVersion: APP_VERSION, exploitation: String(ent || ''), du: E.length ? String(E[0].date || '').slice(0, 10) : '', au: E.length ? String(E[E.length - 1].date || '').slice(0, 10) : '', n: E.length, entrees: E, utilisateurs: us, le: (o && o.le) || new Date().toISOString(), par: (o && o.par) || '' };
}
const auditArchiveNom = (du, au) => `oenotrack-journal-acces-${du || 'debut'}-${au || 'fin'}.json`;
/**
 * fichier chiffré de l'archive : k = clé de l'équipe (chiffrementCleAppareil) ou clé tirée d'un mot de passe (chiffrementDeriver)
 * → { texte, empreinte, du, au, n, nom, chiffre }
 */
async function auditArchiveFichier(db, entrees, k, o) {
  if (!k || !k.cle) throw { message: 'Clé de chiffrement manquante.' };
  if (!Array.isArray(entrees) || !entrees.length) throw { message: 'Aucune entrée à archiver.' };
  const c = auditArchiveContenu(db, entrees, o); c.empreinte = await auditArchiveEmpreinte(c.entrees);
  const env = JSON.parse(await chiffrerTexte(k, JSON.stringify(c))); const chiffre = (o && o.chiffre) === 'equipe' ? 'equipe' : 'mdp';
  const f = { format: AUDIT_ARCHIVE_FORMAT, version: AUDIT_ARCHIVE_VERSION, du: c.du, au: c.au, n: c.n, cree: c.le, chiffre, enveloppe: env };
  return { texte: JSON.stringify(f), empreinte: c.empreinte, du: c.du, au: c.au, n: c.n, nom: auditArchiveNom(c.du, c.au), chiffre, cles: c.entrees.map(auditArchiveCle) };
}
// en-tête d'un fichier d'archive (sans déchiffrer) → { du, au, n, cree, chiffre, enveloppe } ou null
function auditArchiveEntete(texte) {
  let j; try { j = typeof texte === 'string' ? JSON.parse(texte) : texte; } catch (e) { return null; }
  if (!j || j.format !== AUDIT_ARCHIVE_FORMAT || !j.enveloppe || j.enveloppe.format !== CHIFFRE_FORMAT) return null;
  return { du: String(j.du || ''), au: String(j.au || ''), n: num(j.n), cree: String(j.cree || ''), chiffre: j.chiffre === 'equipe' ? 'equipe' : 'mdp', version: num(j.version), enveloppe: j.enveloppe };
}
// clé à essayer : celle de l'équipe si elle correspond, sinon tirée du mot de passe saisi (sel et itérations de l'archive)
async function auditArchiveCleDe(entete, mdp) {
  const ch = entete && entete.enveloppe && entete.enveloppe.chiffrement; if (!ch) return null;
  if (!mdp && ch.cleId && typeof chiffrementCleAppareil === 'function') { const k = await chiffrementCleAppareil(ch.cleId); if (k) return k; }
  if (!mdp) return null; return chiffrementDeriver(mdp, ch.sel, ch.iter);
}
/**
 * lecture d'un fichier d'archive : texte, mdp (facultatif : clé de l'équipe essayée d'abord), db (registre)
 * → { ok, contenu, empreinteOk, registre (enregistrement correspondant ou null) } ou { ok: false, msg, mdpRequis? }
 */
async function auditArchiveLire(texte, mdp, db) {
  const e = auditArchiveEntete(texte); if (!e) return { ok: false, msg: 'Ce fichier n’est pas une archive du journal des accès d’Œnotrack.' };
  if (e.version > AUDIT_ARCHIVE_VERSION) return { ok: false, msg: 'Archive écrite par une version plus récente d’Œnotrack : mettez à jour cet appareil.' };
  let k; try { k = await auditArchiveCleDe(e, mdp); } catch (er) { return { ok: false, msg: (er && er.message) || 'Chiffrement indisponible.' }; }
  if (!k) return { ok: false, mdpRequis: true, msg: e.chiffre === 'equipe' ? 'Archive chiffrée avec le mot de passe de l’équipe : saisissez-le (celui en vigueur lors de l’archivage).' : 'Archive chiffrée : saisissez son mot de passe.' };
  let c; try { c = JSON.parse(await dechiffrerTexte(k, e.enveloppe)); } catch (er) { return { ok: false, mdpRequis: true, msg: (er && er.autreCle) || (er && er.mauvaiseCle) ? 'Mot de passe incorrect, ou fichier abîmé : déchiffrement impossible.' : (er && er.message) || 'Archive illisible.' }; }
  if (!c || c.format !== AUDIT_ARCHIVE_FORMAT || !Array.isArray(c.entrees)) return { ok: false, msg: 'Archive illisible.' };
  const emp = await auditArchiveEmpreinte(c.entrees); const empreinteOk = emp === c.empreinte;
  const registre = auditArchivesDe(db).find((a) => a.empreinte === emp) || null;
  return { ok: true, contenu: c, empreinte: emp, empreinteOk, registre };
}
/**
 * archivage : retire du journal les entrées de l'archive (seulement celles de plus de 24 mois) et l'inscrit au registre
 * a : { cles, empreinte, du, au, n, nom, chiffre } (renvoyé par auditArchiveFichier) · auj : date du jour (tests)
 */
function auditArchiver(db, a, uid, auj) {
  if (securiteActive(db) && !estAdmin(db, uid)) return fail('Seul un administrateur peut archiver le journal des accès.');
  if (!a || !Array.isArray(a.cles) || !a.cles.length) return fail('Aucune entrée à archiver.');
  if (!/^[0-9a-f]{64}$/.test(String(a.empreinte || ''))) return fail('Empreinte de l’archive invalide.');
  const vieilles = new Map(auditArchivables(db, auj).map((x) => [auditArchiveCle(x), x])); const cles = uniq(a.cles.map(String));
  if (cles.some((k) => !vieilles.has(k))) return fail(`Seules les entrées de plus de ${AUDIT_GARDER_MOIS} mois peuvent être archivées.`);
  if (auditArchivesCles(db).size + cles.length > AUDIT_ARCHIVES_MAX_CLES) return fail('Registre des archives plein.');
  const set = new Set(cles); const avant = (db.audit || []).length; db.audit = (db.audit || []).filter((x) => !(x && set.has(auditArchiveCle(x)))); const n = avant - db.audit.length;
  const id = nid(db, 'ar'); const le = new Date().toISOString();
  if (!Array.isArray(db.auditArchives)) db.auditArchives = [];
  db.auditArchives.push({ id, le, par: uid || '', du: String(a.du || ''), au: String(a.au || ''), n, empreinte: a.empreinte, nom: String(a.nom || '').slice(0, 120), chiffre: a.chiffre === 'equipe' ? 'equipe' : 'mdp', cles });
  auditAjouter(db, { uid: uid || '', action: 'securite', type: 'auditArchive', cibleId: id, resume: `Journal des accès archivé : ${n} entrée(s) du ${fmtDate(a.du)} au ${fmtDate(a.au)}, fichier « ${String(a.nom || '').slice(0, 80)} » (empreinte ${a.empreinte.slice(0, 12)}…)` });
  return okr({ id, n });
}
// normalizeDb : entrées archivées (registre de l'appareil) retirées du journal ; registre sans élément illisible
function auditArchivesAppliquer(db) {
  if (!db || !Array.isArray(db.auditArchives)) return db;
  const A = auditArchivesDe(db); if (A.length !== db.auditArchives.length) db.auditArchives = A;
  if (!A.length || !Array.isArray(db.audit)) return db;
  const s = auditArchivesCles(db); if (db.audit.some((x) => x && s.has(auditArchiveCle(x)))) db.audit = db.audit.filter((x) => !(x && s.has(auditArchiveCle(x))));
  return db;
}
// garde : changements du journal et du registre (appelée par gardeDroits) → message de refus ou ''
function auditArchivesGarde(avant, apres, admin) {
  const RA = auditArchivesDe(avant); const RB = auditArchivesDe(apres); const pa = new Map(RA.map((a) => [a.id, a]));
  if (RA.some((a) => !RB.some((b) => b.id === a.id))) return 'une archive du journal des accès ne se retire pas du registre';
  if (RB.some((b) => pa.has(b.id) && canon(pa.get(b.id)) !== canon(b))) return 'une archive du journal des accès ne se modifie pas';
  const nouv = RB.filter((b) => !pa.has(b.id)); if (nouv.length && !admin) return 'seul un administrateur peut archiver le journal des accès';
  const B = (Array.isArray(apres.audit) ? apres.audit : []).filter(Boolean); const restent = new Set(B.map(auditArchiveCle)); const ids = new Set(B.map((x) => x.id).filter(Boolean));
  const couvertes = new Set(); nouv.forEach((b) => b.cles.forEach((k) => couvertes.add(k)));
  // retirée = ni son n° ni son contenu ne restent (une entrée réécrite par une décision sur la synchronisation garde son n°)
  const retirees = (Array.isArray(avant.audit) ? avant.audit : []).filter((x) => x && !(x.id && ids.has(x.id)) && !restent.has(auditArchiveCle(x)));
  if (retirees.some((x) => !couvertes.has(auditArchiveCle(x)))) return 'aucune entrée du journal des accès ne peut être retirée, sauf par un archivage';
  return '';
}
const auditArchivesNb = (db) => auditArchivesDe(db).reduce((s, a) => s + num(a.n), 0);
