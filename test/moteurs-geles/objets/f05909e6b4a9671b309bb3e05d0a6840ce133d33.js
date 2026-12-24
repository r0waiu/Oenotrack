/* ============ MODE AUDIT › PARTAGE AVEC L'AUDITEUR (0.84.0-alpha.1) ============
   Demande de l'exploitation : pendant un audit, fournir à l'auditeur un accès (lien ou compte) et lui envoyer depuis Œnotrack, au fil de
   ses demandes, rapports, registres, test de traçabilité, documents… puis pouvoir les lui retirer. Choix validés : « les deux » (dossier en
   ligne partagé + compte auditeur sur place), « nominatif + code d'accès », « liste des demandes », « proposer de tout retirer » à la
   clôture. Œnotrack n'a pas de serveur : le lien est celui d'un dossier **de votre Google Drive ou OneDrive**, créé pour cet audit (jamais
   le dossier de synchronisation), partagé en lecture seule avec l'e-mail de l'auditeur ; chaque pièce y est déposée en **page chiffrée
   autonome** (AES-256-GCM, clé tirée d'un code d'accès communiqué à part, PBKDF2-SHA-256) qui se déchiffre dans le navigateur de
   l'auditeur, sans Œnotrack ni réseau. Sans dossier en ligne relié : pages téléchargées, à transmettre soi-même (e-mail, clé USB).
   Limite dite à l'utilisateur : un document déjà téléchargé par l'auditeur reste chez lui ; « Retirer » coupe l'accès en ligne.
   Données (dans db.audits[i], synchronisées comme l'audit — champ par champ ; une version antérieure les garde) :
   - demandes [{ id, texte, le, par, statut: ouverte | repondue | sansobjet, reponduLe?, note? }]
   - envois [{ id, piece { type: piece | doc | lot, id, titre }, demandeId?, le, par, canal: lien | paquet | surplace, fichier? { nom, ref,
     taille }, retireLe?, retirePar?, motif? (retrait | remplace | fin), remplacePar? }]
   - partage { fournisseur: google | onedrive | paquet, dossier? { id, nom, driveId?, lien }, emails [], permissions [{ email, id }],
     code { sel, iter, cleId, temoin, temoinIv }, expireLe?, ouvertLe, ouvertPar, fermeLe?, fermePar? } — jamais le code ni la clé (la clé
     dérivée reste dans le coffre de l'appareil qui a ouvert le partage ; sur un autre appareil, le code est demandé)
   - compte { uid, identifiant, expireLe?, creeLe, creePar, retireLe?, retirePar? } (compte auditeur sur place)
   Compte sur place : utilisateurs[].audit = { auditId, expireLe? } + profil « Auditeur (accès limité) » (pf_auditeur : aucun module) ;
   niveauModule / peut le ramènent à « aucun » ; l'application ne lui montre que l'espace auditeur (pièces communiquées, en lecture). */
const AUDIT_DEMANDE_STATUTS = [['ouverte', 'À traiter'], ['repondue', 'Répondue'], ['sansobjet', 'Sans objet']];
const AUDIT_ENVOI_TYPES = ['dossier' /* 0.190.0-alpha.1 */, 'piece', 'doc', 'lot', 'rapport', 'fiche']; // 0.172.0-alpha.1 : fiche d'enregistrement imprimée ; // 0.129.0-alpha.1 : rapport de traçabilité préparé pour l'audit
const AUDIT_PARTAGE_FOURNISSEURS = ['google', 'onedrive']; // lien possible ; sinon « paquet » (pages téléchargées)
const AUDIT_CODE_ITER = 600000;
const AUDIT_AAD = 'oenotrack-audit|1';
const AUDIT_TEMOIN = 'oenotrack-audit';
const AUDITEUR_PROFIL_ID = 'pf_auditeur';
const AUDIT_DEMANDES_MAX = 300; const AUDIT_ENVOIS_MAX = 500; const AUDIT_EMAILS_MAX = 5;
const AUDIT_EMAIL_RE = /^[^\s@<>()[\]\\,;:"]+@[^\s@<>()[\]\\,;:"]+\.[a-z]{2,}$/i;

const auditDe = (db, id) => (db.audits || []).find((x) => x && x.id === id) || null;
const auditNow = () => new Date().toISOString();
const auditClos = (a) => !!(a && a.statut === 'clos');
// adresses e-mail : texte (virgules, points-virgules, espaces) ou liste → liste en minuscules sans doublon ; null si une adresse est invalide
function auditEmailsNorm(v) {
  const L = (Array.isArray(v) ? v : String(v || '').split(/[\s,;]+/)).map((x) => String(x || '').trim().toLowerCase()).filter(Boolean);
  if (L.some((x) => !AUDIT_EMAIL_RE.test(x))) return null;
  return [...new Set(L)];
}
/* ---------- demandes de l'auditeur ---------- */
function auditDemandeSave(db, auditId, s, uid, id) {
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.');
  const texte = String((s && s.texte) || '').replace(/\s+/g, ' ').trim().slice(0, 300); if (!texte) return fail('Décrivez la demande de l’auditeur.', { champ: 'texte' });
  const statut = (s && s.statut) || 'ouverte'; if (!AUDIT_DEMANDE_STATUTS.some((x) => x[0] === statut)) return fail('État de la demande inconnu.', { champ: 'statut' });
  const note = String((s && s.note) || '').trim().slice(0, 600);
  if (!Array.isArray(a.demandes)) a.demandes = [];
  if (id) {
    const x = a.demandes.find((y) => y && y.id === id); if (!x) return fail('Demande introuvable.');
    Object.assign(x, { texte, statut, ...(note ? { note } : {}) }); if (!note) delete x.note;
    if (statut === 'repondue' && !x.reponduLe) x.reponduLe = (s && s.le) || auditNow(); if (statut !== 'repondue') delete x.reponduLe;
    return okr({ id });
  }
  if (a.demandes.length >= AUDIT_DEMANDES_MAX) return fail(`Au plus ${AUDIT_DEMANDES_MAX} demandes par audit.`);
  const did = nid(db, 'adm'); a.demandes.push({ id: did, texte, statut, le: (s && s.le) || auditNow(), par: uid || '', ...(note ? { note } : {}) });
  return okr({ id: did });
}
function auditDemandeStatut(db, auditId, demId, statut, le) {
  const a = auditDe(db, auditId); const x = a && (a.demandes || []).find((y) => y && y.id === demId); if (!x) return fail('Demande introuvable.');
  if (!AUDIT_DEMANDE_STATUTS.some((s) => s[0] === statut)) return fail('État de la demande inconnu.');
  x.statut = statut; if (statut === 'repondue') x.reponduLe = x.reponduLe || le || auditNow(); else delete x.reponduLe; return okr();
}
const auditDemandesOuvertes = (a) => ((a && a.demandes) || []).filter((d) => d && d.statut === 'ouverte');
/* ---------- pièces communiquées ---------- */
const auditEnvoiActif = (e) => !!(e && !e.retireLe);
const auditEnvoisActifs = (a) => ((a && a.envois) || []).filter(auditEnvoiActif);
const auditEnvoiCle = (p) => `${p.type}:${p.id}`;
// pièces qu'on peut communiquer : pièces du type d'audit (registres, bilan…), documents joints (non archivés, non signalés), rapports de lot
function auditPiecesDisponibles(db, a, m, R) {
  const out = []; if (a && ctrlPublic(a.public)) out.push({ type: 'dossier', id: 'dossier', titre: `Dossier — ${a.nom || ''}`, groupe: 'piece' }); // 0.190.0-alpha.1
  ((m && m.pieces) || []).forEach((p) => out.push({ type: 'piece', id: p, titre: auditPieceNom(p), groupe: 'piece' }));
  (db.docs || []).filter((d) => d && d.id && (!d.archive || (a && fdsDansPeriode(d, a.debut, a.fin)) /* 0.197.0-alpha.1 */) && !(d.garde && d.garde.statut === 'suspect')).forEach((d) => out.push({ type: 'doc', id: d.id, titre: docNom(d) || d.id, groupe: 'doc', cat: d.cat || '' }));
  if (R && R.lots) Object.values(R.lots).filter((l) => l && l.code && ((R.lotVol && R.lotVol[l.id] > 0.5) || (R.tir && R.tir[l.id] && R.tir[l.id].nb > 0) || ((a && a.envois) || []).some((e) => e && e.piece && e.piece.type === 'lot' && e.piece.id === l.id)))
    .sort((x, y) => String(x.code).localeCompare(String(y.code), 'fr', { numeric: true })).forEach((l) => out.push({ type: 'lot', id: l.id, titre: `Rapport du lot ${l.code}`, groupe: 'lot', sub: l.designation || '' }));
  auditRapports(a).forEach((r) => out.push({ type: 'rapport', id: r.id, titre: r.titre, groupe: 'rapport', sub: (r.modele && r.modele.nom) || '' })); // 0.129.0-alpha.1
  auditFiches(db, a).forEach((x) => out.push({ type: 'fiche', id: x.id, titre: ficheTitreAudit(x), groupe: 'fiche', date: x.date, modele: x.modele })); // 0.172.0-alpha.1
  return out;
}
function auditPieceNorm(db, a, m, R, p) {
  if (!p || !AUDIT_ENVOI_TYPES.includes(p.type) || !p.id) return null;
  if (p.type === 'dossier') return !ctrlPublic(a.public) ? null : { type: 'dossier', id: 'dossier', titre: `Dossier — ${a.nom || ''}` }; // 0.190.0-alpha.1 : dossier entier d'un contrôle ou d'un partenaire
  if (p.type === 'piece') return AUDIT_PIECES.some((x) => x[0] === p.id) || ctrlPieceNom(p.id) ? { type: 'piece', id: p.id, titre: auditPieceNom(p.id) } : null;
  if (p.type === 'doc') { const d = (db.docs || []).find((x) => x && x.id === p.id); return d && !(d.garde && d.garde.statut === 'suspect') ? { type: 'doc', id: d.id, titre: docNom(d) || d.id } : null; }
  if (p.type === 'fiche') { const x = (db.fiches || []).find((y) => y && y.id === p.id); return x && ficheElements(db, x).length ? { type: 'fiche', id: x.id, titre: ficheTitreAudit(x) } : null; } // 0.172.0-alpha.1
  if (p.type === 'rapport') { const r = auditRapportDe(a, p.id); return r ? { type: 'rapport', id: r.id, titre: r.titre } : null; }
  const l = (db.lots || []).find((x) => x && x.id === p.id) || (R && R.lots && R.lots[p.id]); return l ? { type: 'lot', id: l.id, titre: `Rapport du lot ${l.code || l.id}` } : null;
}
/* 0.129.0-alpha.1 — rapports de traçabilité préparés pour un audit : audits[].rapports = [{ id, titre, depart, modele { nom, blocs, amont,
   aval }, par, le }]. Seuls le point de départ et les blocs sont gardés : le rapport est recalculé à chaque affichage et à chaque
   communication (il suit les corrections faites entre-temps). Une pièce « rapport » se communique comme les autres. */
const AUDIT_RAPPORTS_MAX = 60;
const auditRapports = (a) => ((a && Array.isArray(a.rapports) ? a.rapports : []).filter((r) => r && r.id));
const auditRapportDe = (a, id) => auditRapports(a).find((r) => r.id === id) || null;
function auditRapportAjouter(db, auditId, s, uid, R, maintenant) {
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.');
  if (auditClos(a)) return fail('Audit clos : rouvrez-le pour y ajouter un rapport.');
  const m = rtModeleNorm(s && s.modele); if (!m.blocs.length) return fail('Cochez au moins un bloc.', { champ: 'blocs' });
  const depart = rtDepartNet(s && s.depart); const P = rtPerimetre(db, R, depart, m); if (!P.ok) return P;
  if (!Array.isArray(a.rapports)) a.rapports = [];
  if (a.rapports.length >= AUDIT_RAPPORTS_MAX) return fail(`Au plus ${AUDIT_RAPPORTS_MAX} rapports préparés par audit.`);
  const id = nid(db, 'art'); const titre = String((s && s.titre) || P.titre || 'Rapport de traçabilité').trim().slice(0, 160);
  a.rapports.push({ id, titre, depart, modele: { nom: m.nom, blocs: m.blocs, amont: m.amont, aval: m.aval, ...rtModelePlus(m) }, par: uid || '', le: maintenant || auditNow() });
  return okr({ id });
}
function auditRapportRetirer(db, auditId, id) {
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.');
  const i = (Array.isArray(a.rapports) ? a.rapports : []).findIndex((r) => r && r.id === id); if (i < 0) return fail('Rapport introuvable.');
  if ((a.envois || []).some((e) => auditEnvoiActif(e) && e.piece && e.piece.type === 'rapport' && e.piece.id === id)) return fail('Ce rapport est communiqué à l’auditeur : retirez d’abord la pièce communiquée.');
  a.rapports.splice(i, 1); return okr({});
}
// enregistre une pièce communiquée (le fichier, s'il y en a un, est déjà déposé) ; une même pièce encore active est remplacée
function auditEnvoiAjouter(db, auditId, s, uid, R) {
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.');
  if (auditClos(a)) return fail('Audit clos : rouvrez-le pour communiquer une pièce.');
  const m = ctrlModele(db, a); const piece = auditPieceNorm(db, a, m, R, s && s.piece); if (!piece) return fail('Pièce introuvable.', { champ: 'piece' });
  const canal = (s && s.canal) || 'surplace'; if (!['lien', 'paquet', 'surplace'].includes(canal)) return fail('Canal inconnu.');
  if (canal === 'lien' && !(s.fichier && s.fichier.ref)) return fail('Fichier déposé manquant.');
  if (s.demandeId && !(a.demandes || []).some((d) => d && d.id === s.demandeId)) return fail('Demande introuvable.', { champ: 'demandeId' });
  if (!Array.isArray(a.envois)) a.envois = [];
  if (a.envois.length >= AUDIT_ENVOIS_MAX) return fail(`Au plus ${AUDIT_ENVOIS_MAX} pièces par audit.`);
  const le = (s && s.le) || auditNow(); const id = nid(db, 'aen');
  const avant = a.envois.find((e) => auditEnvoiActif(e) && e.piece && auditEnvoiCle(e.piece) === auditEnvoiCle(piece) && e.canal === canal) || null;
  if (avant) Object.assign(avant, { retireLe: le, retirePar: uid || '', motif: 'remplace', remplacePar: id });
  const f = s.fichier && s.fichier.nom ? { nom: String(s.fichier.nom).slice(0, 200), ...(s.fichier.ref ? { ref: String(s.fichier.ref) } : {}), ...(num(s.fichier.taille) > 0 ? { taille: Math.round(num(s.fichier.taille)) } : {}) } : null;
  a.envois.push({ id, piece, ...(s.demandeId ? { demandeId: s.demandeId } : {}), le, par: uid || '', canal, ...(f ? { fichier: f } : {}) });
  if (s.demandeId) { const d = a.demandes.find((x) => x.id === s.demandeId); if (d && d.statut !== 'repondue') { d.statut = 'repondue'; d.reponduLe = le; } }
  return okr({ id, remplace: avant ? avant.id : null, remplaceFichier: avant && avant.fichier ? avant.fichier.ref || null : null });
}
// retrait d'une pièce (le fichier en ligne est supprimé par l'appelant) ; la trace reste
function auditEnvoiRetirer(db, auditId, envoiId, uid, le, motif) {
  const a = auditDe(db, auditId); const e = a && (a.envois || []).find((x) => x && x.id === envoiId); if (!e) return fail('Pièce introuvable.');
  if (!auditEnvoiActif(e)) return okr({ deja: true });
  Object.assign(e, { retireLe: le || auditNow(), retirePar: uid || '', motif: motif || 'retrait' }); return okr({ fichier: e.fichier ? e.fichier.ref || null : null, canal: e.canal });
}
/* ---------- accès en ligne (dossier partagé) ---------- */
function auditPartageEtat(a, today) {
  const p = a && a.partage; if (!p || !p.ouvertLe) return 'aucun'; if (p.fermeLe) return 'ferme';
  if (p.expireLe && today && p.expireLe < today) return 'expire'; return 'ouvert';
}
const auditPartageLien = (a) => !!(a && a.partage && AUDIT_PARTAGE_FOURNISSEURS.includes(a.partage.fournisseur) && a.partage.dossier && a.partage.dossier.id);
function auditPartageOuvrir(db, auditId, s, uid) {
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.'); if (auditClos(a)) return fail('Audit clos : rouvrez-le pour partager.');
  if (a.partage && a.partage.ouvertLe && !a.partage.fermeLe) return fail('Un partage est déjà ouvert pour cet audit.');
  const fournisseur = s.fournisseur; if (![...AUDIT_PARTAGE_FOURNISSEURS, 'paquet'].includes(fournisseur)) return fail('Service de partage inconnu.');
  const emails = auditEmailsNorm(s.emails); if (!emails) return fail('Adresse e-mail de l’auditeur invalide.', { champ: 'emails' });
  if (fournisseur !== 'paquet' && !emails.length) return fail('Saisissez l’adresse e-mail de l’auditeur (son compte Google ou Microsoft).', { champ: 'emails' });
  if (emails.length > AUDIT_EMAILS_MAX) return fail(`Au plus ${AUDIT_EMAILS_MAX} adresses.`, { champ: 'emails' });
  if (s.expireLe && !isoValide(s.expireLe)) return fail('Date d’expiration invalide.', { champ: 'expireLe' });
  if (s.expireLe && s.aujourdhui && s.expireLe < s.aujourdhui) return fail('La date d’expiration est déjà passée.', { champ: 'expireLe' });
  const c = s.code || {}; if (!c.sel || !c.cleId || !c.temoin || !c.temoinIv || !(num(c.iter) > 0)) return fail('Code d’accès manquant.');
  if (fournisseur !== 'paquet' && !(s.dossier && s.dossier.id)) return fail('Dossier en ligne manquant.');
  a.partage = { fournisseur, ...(s.dossier ? { dossier: { id: String(s.dossier.id), nom: String(s.dossier.nom || '').slice(0, 200), ...(s.dossier.driveId ? { driveId: s.dossier.driveId } : {}), ...(s.dossier.lien ? { lien: String(s.dossier.lien) } : {}) } } : {}),
    emails, permissions: (s.permissions || []).filter((x) => x && x.id).map((x) => ({ email: String(x.email || '').toLowerCase(), id: String(x.id) })),
    code: { sel: c.sel, iter: Math.round(num(c.iter)), cleId: c.cleId, temoin: c.temoin, temoinIv: c.temoinIv }, ...(s.expireLe ? { expireLe: s.expireLe } : {}), ouvertLe: s.le || auditNow(), ouvertPar: uid || '' };
  return okr();
}
// auditeur ajouté (adresse + permission), date d'expiration changée
function auditPartageMaj(db, auditId, s) {
  const a = auditDe(db, auditId); const p = a && a.partage; if (!p || !p.ouvertLe || p.fermeLe) return fail('Aucun partage ouvert.');
  if (s.emails !== undefined) { const e = auditEmailsNorm(s.emails); if (!e) return fail('Adresse e-mail de l’auditeur invalide.', { champ: 'emails' }); const all = [...new Set([...(p.emails || []), ...e])]; if (all.length > AUDIT_EMAILS_MAX) return fail(`Au plus ${AUDIT_EMAILS_MAX} adresses.`, { champ: 'emails' }); p.emails = all; }
  if (s.permission && s.permission.id) p.permissions = [...(p.permissions || []).filter((x) => x.email !== s.permission.email), { email: String(s.permission.email || '').toLowerCase(), id: String(s.permission.id) }];
  if (s.expireLe !== undefined) { if (s.expireLe && !isoValide(s.expireLe)) return fail('Date d’expiration invalide.', { champ: 'expireLe' }); if (s.expireLe) p.expireLe = s.expireLe; else delete p.expireLe; }
  return okr();
}
// fin du partage : accès retiré, pièces encore en ligne marquées retirées (l'appelant a supprimé les fichiers et les permissions)
function auditPartageFermer(db, auditId, uid, le) {
  const a = auditDe(db, auditId); const p = a && a.partage; if (!p || !p.ouvertLe) return fail('Aucun partage ouvert.'); if (p.fermeLe) return okr({ deja: true });
  const t = le || auditNow(); p.fermeLe = t; p.fermePar = uid || '';
  let n = 0; (a.envois || []).forEach((e) => { if (auditEnvoiActif(e) && (e.canal === 'lien' || e.canal === 'paquet')) { Object.assign(e, { retireLe: t, retirePar: uid || '', motif: 'fin' }); n += 1; } });
  return okr({ n });
}
// rappels : partage expiré encore ouvert, compte sur place expiré encore actif
function auditAccesAExpirer(db, today) {
  return (db.audits || []).filter((a) => a && (auditPartageEtat(a, today) === 'expire' || (a.compte && !a.compte.retireLe && a.compte.expireLe && a.compte.expireLe < today))).map((a) => a.id);
}
/* ---------- code d'accès et pages chiffrées ---------- */
const auditCodeNouveau = () => codeSecoursNouveau(); // 16 caractères (80 bits) en 4 groupes : à dicter ou envoyer par SMS
const auditCodeNorm = (c) => codeSecoursNorm(c);
const auditSubtle = () => { const c = (typeof crypto !== 'undefined' && crypto) || (typeof window !== 'undefined' && window.crypto) || null; if (!c || !c.subtle) throw new Error('Chiffrement indisponible dans ce navigateur.'); return c.subtle; };
const auditB64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); };
const auditDeB64 = (s) => { const b = atob(String(s || '')); const u = new Uint8Array(b.length); for (let i = 0; i < b.length; i += 1) u[i] = b.charCodeAt(i); return u; };
async function auditCleImporter(brut) { return auditSubtle().importKey('raw', brut, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']); }
async function auditCleDeriver(code, sel, iter) { return pbkdf2(auditCodeNorm(code), typeof sel === 'string' ? auditDeB64(sel) : sel, iter); }
async function auditChiffrer(brut, octets, iv) { const k = await auditCleImporter(brut); return new Uint8Array(await auditSubtle().encrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(AUDIT_AAD) }, k, octets)); }
async function auditDechiffrer(brut, octets, iv) { const k = await auditCleImporter(brut); return new Uint8Array(await auditSubtle().decrypt({ name: 'AES-GCM', iv, additionalData: new TextEncoder().encode(AUDIT_AAD) }, k, octets)); }
// nouveau code : { code (à montrer une fois), info (dans la base : sel, itérations, témoin), brut (clé, coffre de l'appareil) }
async function auditCodePreparer(code0, iter) {
  const code = code0 || auditCodeNouveau(); const sel = alea(16); const it = iter || AUDIT_CODE_ITER; const brut = await auditCleDeriver(code, sel, it);
  const iv = alea(12); const temoin = await auditChiffrer(brut, new TextEncoder().encode(AUDIT_TEMOIN), iv);
  const cleId = auditB64(sha256(brut)).slice(0, 16);
  return { code, brut, info: { sel: auditB64(sel), iter: it, cleId, temoin: auditB64(temoin), temoinIv: auditB64(iv) } };
}
// code saisi sur un autre appareil : clé si c'est le bon, sinon null
async function auditCodeVerifier(code, info) {
  if (!info || !info.sel) return null;
  try { const brut = await auditCleDeriver(code, info.sel, info.iter); const t = await auditDechiffrer(brut, auditDeB64(info.temoin), auditDeB64(info.temoinIv)); return new TextDecoder().decode(t) === AUDIT_TEMOIN ? brut : null; } catch (e) { return null; }
}
const AUDIT_PAGE_TEXTES = {
  fr: { piece: 'Pièce', titre: 'Document d’audit protégé', aide: 'Saisissez le code d’accès communiqué par l’exploitation (par téléphone ou par SMS).', code: 'Code d’accès', ouvrir: 'Ouvrir', attente: 'Déchiffrement…', faux: 'Code incorrect.', non: 'Ce navigateur ne peut pas ouvrir le document : utilisez Chrome, Edge, Firefox ou Safari récents.', telecharger: 'Télécharger le document', onglet: 'Ouvrir dans un nouvel onglet', envoye: 'Envoyé par', le: 'le', lisez: 'Téléchargez chaque fichier .html de ce dossier, ouvrez-le dans votre navigateur (Chrome, Edge, Firefox ou Safari) et saisissez le code d’accès communiqué à part (téléphone ou SMS). Les documents se déchiffrent sur votre ordinateur, sans envoi.' },
  en: { piece: 'Document', titre: 'Protected audit document', aide: 'Enter the access code given by the estate (by phone or text message).', code: 'Access code', ouvrir: 'Open', attente: 'Decrypting…', faux: 'Incorrect code.', non: 'This browser cannot open the document: use a recent Chrome, Edge, Firefox or Safari.', telecharger: 'Download the document', onglet: 'Open in a new tab', envoye: 'Sent by', le: 'on', lisez: 'Download each .html file in this folder, open it in your browser (Chrome, Edge, Firefox or Safari) and enter the access code given to you separately (phone or text message). The documents are decrypted on your computer, nothing is sent.' },
  es: { piece: 'Documento', titre: 'Documento de auditoría protegido', aide: 'Introduzca el código de acceso facilitado por la explotación (por teléfono o SMS).', code: 'Código de acceso', ouvrir: 'Abrir', attente: 'Descifrando…', faux: 'Código incorrecto.', non: 'Este navegador no puede abrir el documento: use Chrome, Edge, Firefox o Safari recientes.', telecharger: 'Descargar el documento', onglet: 'Abrir en una pestaña nueva', envoye: 'Enviado por', le: 'el', lisez: 'Descargue cada archivo .html de esta carpeta, ábralo en su navegador (Chrome, Edge, Firefox o Safari) e introduzca el código de acceso facilitado aparte (teléfono o SMS). Los documentos se descifran en su ordenador, sin envío.' },
  it: { piece: 'Documento', titre: 'Documento di audit protetto', aide: 'Inserite il codice di accesso comunicato dall’azienda (per telefono o SMS).', code: 'Codice di accesso', ouvrir: 'Apri', attente: 'Decifratura…', faux: 'Codice errato.', non: 'Questo browser non può aprire il documento: usate Chrome, Edge, Firefox o Safari recenti.', telecharger: 'Scarica il documento', onglet: 'Apri in una nuova scheda', envoye: 'Inviato da', le: 'il', lisez: 'Scaricate ogni file .html di questa cartella, apritelo nel browser (Chrome, Edge, Firefox o Safari) e inserite il codice di accesso comunicato a parte (telefono o SMS). I documenti si decifrano sul vostro computer, senza invio.' },
  de: { piece: 'Dokument', titre: 'Geschütztes Auditdokument', aide: 'Geben Sie den vom Betrieb mitgeteilten Zugangscode ein (per Telefon oder SMS).', code: 'Zugangscode', ouvrir: 'Öffnen', attente: 'Entschlüsselung…', faux: 'Falscher Code.', non: 'Dieser Browser kann das Dokument nicht öffnen: Verwenden Sie einen aktuellen Chrome, Edge, Firefox oder Safari.', telecharger: 'Dokument herunterladen', onglet: 'In neuem Tab öffnen', envoye: 'Gesendet von', le: 'am', lisez: 'Laden Sie jede .html-Datei dieses Ordners herunter, öffnen Sie sie im Browser (Chrome, Edge, Firefox oder Safari) und geben Sie den separat mitgeteilten Zugangscode ein (Telefon oder SMS). Die Dokumente werden auf Ihrem Computer entschlüsselt, ohne Übertragung.' },
  pt: { piece: 'Documento', titre: 'Documento de auditoria protegido', aide: 'Introduza o código de acesso comunicado pela exploração (por telefone ou SMS).', code: 'Código de acesso', ouvrir: 'Abrir', attente: 'A decifrar…', faux: 'Código incorreto.', non: 'Este navegador não consegue abrir o documento: use Chrome, Edge, Firefox ou Safari recentes.', telecharger: 'Descarregar o documento', onglet: 'Abrir num novo separador', envoye: 'Enviado por', le: 'em', lisez: 'Descarregue cada ficheiro .html desta pasta, abra-o no navegador (Chrome, Edge, Firefox ou Safari) e introduza o código de acesso comunicado à parte (telefone ou SMS). Os documentos são decifrados no seu computador, sem envio.' },
};
const auditPageTextes = (lg) => AUDIT_PAGE_TEXTES[lg] || AUDIT_PAGE_TEXTES.fr;
const auditEchap = (s) => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
// script de la page (déchiffrement dans le navigateur de l'auditeur) ; son empreinte va dans la politique de sécurité de la page
const AUDIT_PAGE_SCRIPT = "(function(){var T=JSON.parse(document.getElementById('oe-t').textContent),D=JSON.parse(document.getElementById('oe-d').textContent),f=document.getElementById('f'),m=document.getElementById('m'),z=document.getElementById('z');"
  + "function b(s){var x=atob(s),u=new Uint8Array(x.length);for(var i=0;i<x.length;i++)u[i]=x.charCodeAt(i);return u;}"
  + "if(!(window.crypto&&crypto.subtle&&window.TextEncoder)){m.textContent=T.non;f.style.display='none';return;}"
  + "f.addEventListener('submit',function(e){e.preventDefault();m.textContent=T.attente;var c=String(document.getElementById('c').value||'').toUpperCase().replace(/[^A-Z0-9]/g,'').normalize('NFC'),E=new TextEncoder();"
  + "crypto.subtle.importKey('raw',E.encode(c),'PBKDF2',false,['deriveKey']).then(function(k){return crypto.subtle.deriveKey({name:'PBKDF2',hash:'SHA-256',salt:b(D.sel),iterations:D.iter},k,{name:'AES-GCM',length:256},false,['decrypt']);})"
  + ".then(function(k){return crypto.subtle.decrypt({name:'AES-GCM',iv:b(D.iv),additionalData:E.encode(D.aad)},k,b(D.d));}).then(function(buf){var u=new Uint8Array(buf),n=new DataView(buf).getUint32(0),h=JSON.parse(new TextDecoder().decode(u.subarray(4,4+n))),o=u.subarray(4+n),"
  + "bl=new Blob([o],{type:h.mime||'application/octet-stream'}),url=URL.createObjectURL(bl);f.style.display='none';m.textContent='';var t=document.createElement('h2');t.textContent=h.titre||h.nom;z.appendChild(t);if(h.info){var s=document.createElement('div');s.className='s';s.textContent=h.info;z.appendChild(s);}"
  + "var p=document.createElement('p');var a=document.createElement('a');a.href=url;a.download=h.nom||'document';a.textContent=T.telecharger;a.className='b';p.appendChild(a);var a2=document.createElement('a');a2.href=url;a2.target='_blank';a2.rel='noopener';a2.textContent=T.onglet;a2.className='b';p.appendChild(a2);z.appendChild(p);"
  + "if(/pdf/.test(h.mime)){var fr=document.createElement('iframe');fr.src=url;fr.title=h.titre||h.nom;z.appendChild(fr);}else if(/^image\\//.test(h.mime)){var im=document.createElement('img');im.src=url;im.alt=h.titre||h.nom;z.appendChild(im);}"
  + "}).catch(function(){m.textContent=T.faux;});});})();";
const auditPageScriptHash = () => `sha256-${auditB64(sha256(new TextEncoder().encode(AUDIT_PAGE_SCRIPT)))}`;
const auditJsonScript = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
// page HTML autonome chiffrée : { titre, nom, mime, octets, brut, info, langue, exploitation, audit, le } → texte HTML
async function auditPageChiffree(o) {
  const enc = new TextEncoder(); const T = auditPageTextes(o.langue); const lg = AUDIT_PAGE_TEXTES[o.langue] ? o.langue : 'fr';
  // 0.92.0-alpha.1 (audit S-m4) : nom de l'audit, de l'exploitation et date dans l'en-tête chiffré — plus rien en clair dans la page
  const env = [o.exploitation ? `${T.envoye} ${o.exploitation}` : '', o.le ? `${T.le} ${String(o.le).slice(0, 10)}` : ''].filter(Boolean).join(' ');
  const head = enc.encode(JSON.stringify({ nom: o.nom || 'document', mime: o.mime || 'application/octet-stream', titre: o.titre || o.nom || '', info: [o.audit, env].filter(Boolean).join(' · ') }));
  const octets = o.octets instanceof Uint8Array ? o.octets : new Uint8Array(o.octets || []);
  const clair = new Uint8Array(4 + head.length + octets.length); new DataView(clair.buffer).setUint32(0, head.length); clair.set(head, 4); clair.set(octets, 4 + head.length);
  const iv = alea(12); const d = await auditChiffrer(o.brut, clair, iv);
  const D = { v: 1, sel: o.info.sel, iter: o.info.iter, iv: auditB64(iv), aad: AUDIT_AAD, d: auditB64(d) };
  const csp = `default-src 'none'; script-src '${auditPageScriptHash()}'; style-src 'unsafe-inline'; img-src blob:; frame-src blob:; object-src 'none'; base-uri 'none'; form-action 'none'`;
  return `<!doctype html><html lang="${lg}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="robots" content="noindex"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${auditEchap(T.titre)}</title>`
    + '<style>body{font-family:system-ui,Segoe UI,Arial,sans-serif;margin:0;background:#F9F8F6;color:#1E242B}main{max-width:1100px;margin:0 auto;padding:24px}h1{font-size:20px;margin:0 0 4px}h2{font-size:17px}.s{color:#5b6470;font-size:13px}form{margin:20px 0}input{font-size:18px;padding:8px 10px;letter-spacing:2px;width:16em;max-width:100%}button,.b{display:inline-block;font-size:15px;padding:8px 14px;margin:6px 8px 6px 0;border-radius:8px;border:1px solid #1E242B;background:#1E242B;color:#fff;text-decoration:none;cursor:pointer}.b+.b{background:#fff;color:#1E242B}#m{min-height:1.4em;color:#8a2b2b}iframe{width:100%;height:78vh;border:1px solid #ccc;border-radius:6px}img{max-width:100%}</style></head>'
    + `<body><main><h1>${auditEchap(T.titre)}</h1><p>${auditEchap(T.aide)}</p>`
    + `<form id="f"><label for="c">${auditEchap(T.code)}</label><br><input id="c" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX"> <button type="submit">${auditEchap(T.ouvrir)}</button></form><div id="m" role="alert"></div><div id="z"></div></main>`
    + `<script type="application/json" id="oe-t">${auditJsonScript(T)}</script><script type="application/json" id="oe-d">${auditJsonScript(D)}</script><script>${AUDIT_PAGE_SCRIPT}</script></body></html>`;
}
// lecture d'une page avec le code (tests, contrôle avant envoi) : { nom, mime, titre, octets } ou null
async function auditPageDechiffrer(html, code) {
  const m = /<script type="application\/json" id="oe-d">([\s\S]*?)<\/script>/.exec(String(html || '')); if (!m) return null;
  try {
    const D = JSON.parse(m[1]); const brut = await auditCleDeriver(code, D.sel, D.iter); const u = await auditDechiffrer(brut, auditDeB64(D.d), auditDeB64(D.iv));
    const n = new DataView(u.buffer, u.byteOffset).getUint32(0); const h = JSON.parse(new TextDecoder().decode(u.subarray(4, 4 + n))); return { ...h, octets: u.subarray(4 + n) };
  } catch (e) { return null; }
}
// 0.92.0-alpha.1 (audit S-m4) : noms neutres — ni le titre du document, ni un code de lot, ni le nom de l'audit ou de l'exploitation dans le
// nom du fichier ou du dossier (lisibles par le service en ligne) ; le vrai titre est dans l'en-tête chiffré de la page
const auditFichierNom = (n, titre, langue) => `${String(n).padStart(2, '0')} - ${auditPageTextes(langue).piece}.html`;
const auditDossierNom = (a) => `Œnotrack — Audit — ${(a && a.date) || ''}`.replace(/[<>:"/\\|?*]/g, '-').replace(/[\s—-]+$/, '').slice(0, 150);
// 0.92.0-alpha.1 (audit S-m5) : type du document d'après ses octets, jamais d'après le type déclaré — PDF et images affichés dans la page,
// tout le reste seulement téléchargé
const AUDIT_MIMES_AFFICHES = ['application/pdf', 'image/png', 'image/jpeg', 'image/gif', 'image/webp'];
function auditMimeReel(octets) { const g = typeof gardeSignature === 'function' ? gardeSignature(octets instanceof Uint8Array ? octets : new Uint8Array(octets || [])) : null; return g && AUDIT_MIMES_AFFICHES.includes(g.type) ? g.type : 'application/octet-stream'; }
/* ---------- compte auditeur sur place ---------- */
function auditeurProfilAssurer(db) {
  if (!Array.isArray(db.profils)) db.profils = []; if (db.profils.some((p) => p && p.id === AUDITEUR_PROFIL_ID)) return;
  const mods = Object.fromEntries([...MODULES_DEFAUT, 'params'].map((m) => [m, 'aucun']));
  db.profils.push({ id: AUDITEUR_PROFIL_ID, nom: 'Auditeur (accès limité)', description: 'Compte d’un auditeur sur place : seulement les pièces que vous lui communiquez, en lecture, jusqu’à la date d’expiration.', modules: mods, speciaux: {}, auditeur: true });
}
const auditCompteDe = (u) => (u && u.audit && u.audit.auditId ? u.audit : null);
// connexion d'un compte auditeur refusée ? '' sinon le message
function auditCompteRefus(db, u, today) {
  const c = auditCompteDe(u); if (!c) return '';
  if (c.expireLe && today && c.expireLe < today) return 'L’accès de l’auditeur a expiré : adressez-vous à l’exploitation.';
  if (!auditDe(db, c.auditId)) return 'Audit introuvable : adressez-vous à l’exploitation.';
  return '';
}
// 0.92.0-alpha.1 (audit S-M2, choix validé « retirer le compte sur place ») : plus de nouveau compte auditeur — un identifiant ne protège pas
// d'une personne laissée seule devant le poste (outils du navigateur) ; les comptes déjà créés restent lisibles et se retirent.
// o.anterieur : seulement pour rejouer une base d'avant (tests de compatibilité), jamais appelé par l'interface
const AUDIT_COMPTE_REFUS = 'Le compte auditeur sur place n’est plus proposé : communiquez les pièces par pages chiffrées (dossier en ligne ou pages à télécharger), ou montrez-les vous-même sur votre poste.';
function auditCompteCreer(db, auditId, s, uid, o) {
  if (!(o && o.anterieur)) return fail(AUDIT_COMPTE_REFUS);
  const a = auditDe(db, auditId); if (!a) return fail('Audit introuvable.'); if (auditClos(a)) return fail('Audit clos : rouvrez-le pour créer l’accès.');
  if (!securiteActive(db)) return fail('Activez d’abord les identifiants (Paramètres › Utilisateurs & droits) : le compte auditeur en est un.');
  if (a.compte && !a.compte.retireLe) return fail('Un compte auditeur existe déjà pour cet audit.');
  if (s.expireLe && !isoValide(s.expireLe)) return fail('Date d’expiration invalide.', { champ: 'expireLe' });
  auditeurProfilAssurer(db);
  const r = utilisateurSave(db, { identifiant: s.identifiant, nom: s.nom || `Auditeur — ${a.organisme || a.nom}`, profilId: AUDITEUR_PROFIL_ID, mdp: s.mdp, doitChanger: false }, null);
  if (!r.ok) return fail(r.msg, { champ: /identifiant/i.test(r.msg) ? 'identifiant' : r.champ });
  const u = utilisateurDe(db, r.id); u.audit = { auditId, ...(s.expireLe ? { expireLe: s.expireLe } : {}) };
  a.compte = { uid: r.id, identifiant: u.identifiant, ...(s.expireLe ? { expireLe: s.expireLe } : {}), creeLe: s.le || auditNow(), creePar: uid || '' };
  return okr({ id: r.id });
}
function auditCompteRetirer(db, auditId, uid, le) {
  const a = auditDe(db, auditId); const c = a && a.compte; if (!c || c.retireLe) return fail('Aucun compte auditeur actif.');
  const u = utilisateurDe(db, c.uid); if (u) u.actif = false; c.retireLe = le || auditNow(); c.retirePar = uid || ''; return okr();
}
// pièces visibles par le compte sur place : toutes les pièces communiquées et non retirées
const auditPiecesAuditeur = (db, u) => { const c = auditCompteDe(u); const a = c && auditDe(db, c.auditId); return a ? auditEnvoisActifs(a) : []; };
