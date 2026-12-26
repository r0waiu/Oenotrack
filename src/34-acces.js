/* ============ IDENTIFIANTS, MOTS DE PASSE ET DROITS (0.15.0-alpha.1) ============
   db.utilisateurs [{ id 'usr…', identifiant, nom, operateurId, profilId, actif, mdp: { algo, iter, sel, cle }, doitChanger, creeLe }]
   db.profils [{ id 'pf_…', nom, description, modules: { moduleId: 'aucun' | 'lecture' | 'ecriture' }, speciaux: { droitId: true }, fixe }]
   (Paramètres en « saisie » = droit de modifier les paramètres ; droits spéciaux : corriger, supprimer, déclasser, campagnes, sauvegardes, utilisateurs)
   db.settings.securite = { actif, verrouMin, longueurMin, secours: { empreinte du code de secours }, activeLe }
   db.audit [{ id, date (ISO), uid, action, type, cibleId, resume }] : connexions, échecs, créations, modifications, suppressions.
   Sans chiffrement (choix de l'utilisateur) : le mot de passe n'est jamais enregistré, seulement son empreinte PBKDF2-SHA256 salée
   (irréversible) ; les données restent lisibles dans les fichiers ; les droits sont appliqués par l'application (gardeDroits dans act). */

/* ---------- empreinte des mots de passe : PBKDF2-HMAC-SHA256 (Web Crypto, sinon calcul en JavaScript, résultats identiques) ---------- */
const MDP_ITER = 600000; // 0.58.0-alpha.2 (audit A12) : 600 000 itérations (avant : 120 000) ; une empreinte plus ancienne est recalculée à la connexion réussie
const MDP_ITER_MAX = 5000000; // 0.58.0-alpha.2 (audit A2) : une empreinte reçue avec un nombre d'itérations démesuré ne fige plus la connexion
// empreinte à recalculer (moins d'itérations que le réglage actuel) : faite à la connexion réussie, sans rien changer d'autre
// 0.92.0-alpha.1 (audit S-m8) : session de l'appareil — l'heure de la dernière activité (t) et celle de la connexion (d) sont signées avec le
// reste ; une session ouverte depuis plus de SESSION_MAX_JOURS redemande le mot de passe ou la clé d'accès (écran « Session verrouillée »)
const SESSION_MAX_JOURS = 30;
const sessionTexte = (s, lieu) => `oenotrack-session|2|${s.uid}|${s.verrou ? 1 : 0}|${lieu}|${Math.round(num(s.t)) || 0}|${Math.round(num(s.d)) || 0}`;
const sessionTexteV1 = (s, lieu) => `oenotrack-session|${s.uid}|${s.verrou ? 1 : 0}|${lieu}`; // signature des versions 0.58 à 0.91 : acceptée une fois, session verrouillée
const sessionPerimee = (s, maintenant) => { const d = num(s && s.d); const n = maintenant || Date.now(); return !(d > 0) || n - d > SESSION_MAX_JOURS * 86400000 || d > n + 300000; };
// 0.92.0-alpha.1 (audit S-m9) : essais manqués (mot de passe, code de secours) comptés sur l'appareil et gardés d'une page à l'autre —
// à partir du 5e essai manqué de suite, délai croissant ; remis à zéro par une connexion réussie ou après 24 h sans essai
const ESSAIS_SEUIL = 5; const ESSAIS_DELAIS_S = [30, 60, 120, 300, 900]; const ESSAIS_OUBLI_MS = 24 * 3600 * 1000;
function essaisNorm(x, maintenant) {
  const o = x && typeof x === 'object' ? x : {}; const n = Math.max(0, Math.floor(num(o.n)) || 0); const le = Math.max(0, num(o.le) || 0); const t = maintenant || Date.now();
  if (!n || !le || t - le > ESSAIS_OUBLI_MS || le > t + 300000) return { n: 0, jusqua: 0, le: 0 }; // rien, oublié, ou horloge reculée
  return { n, jusqua: Math.min(Math.max(0, num(o.jusqua) || 0), le + ESSAIS_DELAIS_S[ESSAIS_DELAIS_S.length - 1] * 1000), le };
}
function essaisEchec(etat, maintenant) {
  const t = maintenant || Date.now(); const e = essaisNorm(etat, t); const n = e.n + 1;
  const s = n >= ESSAIS_SEUIL ? ESSAIS_DELAIS_S[Math.min(n - ESSAIS_SEUIL, ESSAIS_DELAIS_S.length - 1)] : 0;
  return { n, jusqua: s ? t + s * 1000 : 0, le: t, attente: s };
}
const essaisAttente = (etat, maintenant) => { const t = maintenant || Date.now(); const e = essaisNorm(etat, t); return e.jusqua > t ? Math.ceil((e.jusqua - t) / 1000) : 0; };
const ESSAIS_MESSAGES = { 30: '5 essais manqués : patientez 30 secondes.', 60: 'Nouvel essai manqué : patientez 1 minute.', 120: 'Nouvel essai manqué : patientez 2 minutes.', 300: 'Nouvel essai manqué : patientez 5 minutes.', 900: 'Trop d’essais manqués : patientez 15 minutes.' };
const essaisMessage = (attente) => ESSAIS_MESSAGES[attente] || '';
const mdpARecalculer = (e) => !!(e && e.algo === 'PBKDF2-SHA256' && e.sel && e.cle && num(e.iter) > 0 && num(e.iter) < MDP_ITER);
const K256 = [0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5, 0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
  0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da, 0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
  0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85, 0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
  0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3, 0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2];
const SHA_H0 = [0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19];
function shaBloc(st, w) {
  for (let i = 16; i < 64; i += 1) { const a = w[i - 15], b = w[i - 2]; const s0 = ((a >>> 7) | (a << 25)) ^ ((a >>> 18) | (a << 14)) ^ (a >>> 3); const s1 = ((b >>> 17) | (b << 15)) ^ ((b >>> 19) | (b << 13)) ^ (b >>> 10); w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0; }
  let a = st[0], b = st[1], c = st[2], d = st[3], e = st[4], f = st[5], g = st[6], h = st[7];
  for (let i = 0; i < 64; i += 1) {
    const S1 = ((e >>> 6) | (e << 26)) ^ ((e >>> 11) | (e << 21)) ^ ((e >>> 25) | (e << 7)); const t1 = (h + S1 + ((e & f) ^ (~e & g)) + K256[i] + w[i]) | 0;
    const S0 = ((a >>> 2) | (a << 30)) ^ ((a >>> 13) | (a << 19)) ^ ((a >>> 22) | (a << 10)); const t2 = (S0 + ((a & b) ^ (a & c) ^ (b & c))) | 0;
    h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
  }
  st[0] = (st[0] + a) | 0; st[1] = (st[1] + b) | 0; st[2] = (st[2] + c) | 0; st[3] = (st[3] + d) | 0; st[4] = (st[4] + e) | 0; st[5] = (st[5] + f) | 0; st[6] = (st[6] + g) | 0; st[7] = (st[7] + h) | 0;
}
function sha256(bytes) {
  const n = bytes.length; const nb = (n + 9 + 63) >> 6; const buf = new Uint8Array(nb * 64); buf.set(bytes); buf[n] = 0x80;
  const dv = new DataView(buf.buffer); dv.setUint32(buf.length - 4, (n * 8) >>> 0); dv.setUint32(buf.length - 8, Math.floor((n * 8) / 0x100000000));
  const st = new Int32Array(SHA_H0); const w = new Int32Array(64);
  for (let i = 0; i < nb; i += 1) { for (let j = 0; j < 16; j += 1) w[j] = dv.getInt32(i * 64 + j * 4); shaBloc(st, w); }
  const out = new Uint8Array(32); const dvo = new DataView(out.buffer); for (let j = 0; j < 8; j += 1) dvo.setInt32(j * 4, st[j]); return out;
}
const concatU8 = (a, b) => { const o = new Uint8Array(a.length + b.length); o.set(a); o.set(b, a.length); return o; };
function pbkdf2Js(mdp, sel, iter, nOct) {
  const k = new Uint8Array(64); k.set(mdp.length > 64 ? sha256(mdp) : mdp);
  const ipad = new Uint8Array(64), opad = new Uint8Array(64); for (let i = 0; i < 64; i += 1) { ipad[i] = k[i] ^ 0x36; opad[i] = k[i] ^ 0x5c; }
  const w = new Int32Array(64);
  const etat = (blk) => { const st = new Int32Array(SHA_H0); const dv = new DataView(blk.buffer); for (let j = 0; j < 16; j += 1) w[j] = dv.getInt32(j * 4); shaBloc(st, w); return st; };
  const sti = etat(ipad), sto = etat(opad);
  const hmac32 = (u, out) => { // HMAC d'un message de 32 octets, états ipad / opad précalculés
    const s1 = new Int32Array(sti); for (let j = 0; j < 8; j += 1) w[j] = u[j]; w[8] = 0x80000000; for (let j = 9; j < 15; j += 1) w[j] = 0; w[15] = 768; shaBloc(s1, w);
    const s2 = new Int32Array(sto); for (let j = 0; j < 8; j += 1) w[j] = s1[j]; w[8] = 0x80000000; for (let j = 9; j < 15; j += 1) w[j] = 0; w[15] = 768; shaBloc(s2, w);
    for (let j = 0; j < 8; j += 1) out[j] = s2[j];
  };
  const nBlocs = Math.ceil(nOct / 32); const out = new Uint8Array(nBlocs * 32); const dvo = new DataView(out.buffer);
  for (let b = 1; b <= nBlocs; b += 1) {
    const s = new Uint8Array(sel.length + 4); s.set(sel); new DataView(s.buffer).setUint32(sel.length, b);
    const u1 = sha256(concatU8(opad, sha256(concatU8(ipad, s)))); const dv = new DataView(u1.buffer);
    const u = new Int32Array(8); for (let j = 0; j < 8; j += 1) u[j] = dv.getInt32(j * 4); const t = new Int32Array(u); const nx = new Int32Array(8);
    for (let i = 1; i < iter; i += 1) { hmac32(u, nx); for (let j = 0; j < 8; j += 1) { u[j] = nx[j]; t[j] ^= nx[j]; } }
    for (let j = 0; j < 8; j += 1) dvo.setInt32((b - 1) * 32 + j * 4, t[j]);
  }
  return out.slice(0, nOct);
}
const u8b64 = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 1) s += String.fromCharCode(u8[i]); return btoa(s); };
const b64u8 = (b) => { const s = atob(String(b || '')); const o = new Uint8Array(s.length); for (let i = 0; i < s.length; i += 1) o[i] = s.charCodeAt(i); return o; };
// 0.92.0-alpha.1 (audit de sécurité) : plus de repli sur un tirage prévisible — sans générateur aléatoire sûr, rien n'est tiré (sel, clé, code)
const alea = (n) => { const o = new Uint8Array(n); if (typeof crypto === 'undefined' || !crypto || typeof crypto.getRandomValues !== 'function') throw new Error('Générateur aléatoire indisponible dans ce navigateur.'); crypto.getRandomValues(o); return o; };
async function pbkdf2(mdp, sel, iter, opts) {
  const pw = new TextEncoder().encode(String(mdp).normalize('NFC'));
  const subtle = !(opts && opts.js) && typeof crypto !== 'undefined' && crypto && crypto.subtle ? crypto.subtle : null;
  if (subtle) { try { const k = await subtle.importKey('raw', pw, 'PBKDF2', false, ['deriveBits']); return new Uint8Array(await subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sel, iterations: iter }, k, 256)); } catch (e) { /* repli JavaScript */ } }
  return pbkdf2Js(pw, sel, iter, 32);
}
// empreinte à enregistrer : { algo, iter, sel, cle } — jamais le mot de passe lui-même
async function mdpEmpreinte(mdp, iter, opts) { const sel = alea(16); const it = iter || MDP_ITER; return { algo: 'PBKDF2-SHA256', iter: it, sel: u8b64(sel), cle: u8b64(await pbkdf2(mdp, sel, it, opts)) }; }
async function mdpVerifier(mdp, e, opts) {
  if (!e || e.algo !== 'PBKDF2-SHA256' || !e.sel || !e.cle) return false;
  const it = num(e.iter) || MDP_ITER; if (!(it > 0) || it > MDP_ITER_MAX || Math.round(it) !== it) return false; // 0.58.0-alpha.2 : itérations bornées
  const a = u8b64(await pbkdf2(mdp, b64u8(e.sel), it, opts)); const b = String(e.cle);
  let diff = a.length ^ b.length; for (let i = 0; i < Math.max(a.length, b.length); i += 1) diff |= (a.charCodeAt(i) || 0) ^ (b.charCodeAt(i) || 0); return diff === 0;
}
// code de secours (réinitialiser le mot de passe d'un administrateur) : 4 groupes de 4 caractères sans ambiguïté
const SECOURS_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const codeSecoursNouveau = () => { const r = alea(16); let s = ''; for (let i = 0; i < 16; i += 1) s += SECOURS_ALPHABET[r[i] % SECOURS_ALPHABET.length]; return s.match(/.{4}/g).join('-'); };
const codeSecoursNorm = (c) => String(c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
// qualité d'un mot de passe : 0 (refusé) à 4
function mdpQualite(mdp, longueurMin) {
  const s = String(mdp || ''); const min = Math.max(6, num(longueurMin) || 8); if (s.length < min) return { note: 0, msg: `Au moins ${min} caractères.` };
  const classes = [/[a-z]/, /[A-Z]/, /[0-9]/, /[^A-Za-z0-9]/].filter((r) => r.test(s)).length;
  if (classes < 2) return { note: 1, msg: 'Mélangez lettres et chiffres (ou signes).' };
  const note = Math.min(4, 2 + (classes >= 3 ? 1 : 0) + (s.length >= min + 4 ? 1 : 0)); return { note, msg: ['', 'faible', 'correct', 'bon', 'très bon'][note] };
}

/* ---------- profils et droits ---------- */
const DROITS_NIVEAUX = [['aucun', 'Aucun accès'], ['lecture', 'Lecture'], ['ecriture', 'Lecture et saisie']];
const DROITS_SPECIAUX = [
  ['modifier', 'Corriger une opération validée', 'Modifier une opération déjà enregistrée (sinon : création seulement).'],
  ['supprimer', 'Supprimer', 'Supprimer des opérations, documents, opérations à réaliser et autres enregistrements.'],
  ['declasser', 'Décider des déclassements', 'Valider ou refuser les alertes de déclassement.'],
  ['campagnes', 'Campagnes', 'Créer, figer et rouvrir les campagnes.'],
  ['sauvegarde', 'Sauvegardes et Drive', 'Sauvegardes complètes, import, stockage Drive, réinitialisation.'],
  ['utilisateurs', 'Utilisateurs et droits', 'Créer les identifiants, attribuer les profils, consulter le journal des accès.'],
];
// 0.201.0-alpha.1 : le profil d'origine « Laboratoire / œnologue » s'appelle « Laboratoire / conseil ». Une base qui a déjà ses
// profils garde son nom tel quel dans les données (un profil changé par la synchronisation attendrait l'accord d'un administrateur
// sur chaque poste) : seul le nom affiché change, tant qu'il est encore celui d'origine (profilNomAffiche)
const PROFIL_LABO_ANCIEN = 'Laboratoire / œnologue';
const PROFIL_LABO_NOM = 'Laboratoire / conseil';
const profilNomAffiche = (p) => (!p ? '' : p.id === 'pf_labo' && p.nom === PROFIL_LABO_ANCIEN ? PROFIL_LABO_NOM : String(p.nom || ''));
function PROFILS_DEFAUT() {
  const tous = (niv) => Object.fromEntries(MODULES_DEFAUT.map((m) => [m, niv])); const sp = (...ids) => Object.fromEntries(ids.map((x) => [x, true]));
  return [
    { id: 'pf_admin', nom: 'Administrateur', description: 'Tous les droits, dont la gestion des utilisateurs et des droits.', modules: tous('ecriture'), speciaux: sp(...DROITS_SPECIAUX.map((d) => d[0])), fixe: true },
    { id: 'pf_chef', nom: 'Chef de cave', description: 'Toutes les saisies, corrections, suppressions et paramètres ; pas la gestion des utilisateurs.', modules: tous('ecriture'), speciaux: sp('modifier', 'supprimer', 'declasser', 'campagnes', 'sauvegarde') },
    { id: 'pf_operateur', nom: 'Opérateur de chai', description: 'Saisie des opérations, analyses, intrants, hygiène et opérations à réaliser ; consultation du reste ; ni correction ni suppression.', modules: { ...tous('lecture'), ops: 'ecriture', pressoir: 'ecriture', previsions: 'ecriture', tirage: 'ecriture', cave: 'ecriture', degorgement: 'ecriture', mise: 'ecriture', analyses: 'ecriture', intrants: 'ecriture', hygiene: 'ecriture', equipements: 'ecriture', params: 'aucun' }, speciaux: {} }, // mise : 0.200.0-alpha.1, nouvelles bases
    { id: 'pf_labo', nom: PROFIL_LABO_NOM, description: 'Saisie des analyses ; consultation de la cuverie, des opérations et de la traçabilité.', modules: { ...tous('lecture'), analyses: 'ecriture', registres: 'aucun', params: 'aucun' }, speciaux: {} },
    { id: 'pf_consult', nom: 'Consultation', description: 'Lecture seule : contrôle, comptabilité, stagiaire…', modules: { ...tous('lecture'), params: 'aucun' }, speciaux: {} },
    ...profilsQuai(tous), // 0.200.0-alpha.1 : quai, administratif, qualité
  ];
}
const securiteActive = (db) => !!(db && db.settings && db.settings.securite && db.settings.securite.actif && (db.utilisateurs || []).some((u) => u && u.actif !== false));
// 0.154.0-alpha.2 : dernière activité de la session écrite au plus toutes les 20 s pendant l'utilisation — avant, seulement après une pause
// de 20 s : en utilisation continue l'heure gardée restait celle du premier geste, et la réouverture verrouillait l'écran à tort
const SESSION_ECRITURE_MS = 20000;
const sessionAEcrire = (maintenant, derniereEcriture) => !derniereEcriture || maintenant - derniereEcriture >= SESSION_ECRITURE_MS;
const securiteReglages = (db) => { const s = (db && db.settings && db.settings.securite) || {}; return { actif: !!s.actif, verrouMin: hasNum(s.verrouMin) ? Math.max(0, num(s.verrouMin)) : 15, longueurMin: Math.max(6, num(s.longueurMin) || 8) }; };
const utilisateurDe = (db, id) => (id ? ((db && db.utilisateurs) || []).find((u) => u && u.id === id) || null : null);
const identifiantNorm = (s) => norm(String(s || '').trim()).replace(/\s+/g, '.');
const utilisateurParIdentifiant = (db, ident) => { const k = identifiantNorm(ident); return k ? ((db && db.utilisateurs) || []).find((u) => u && identifiantNorm(u.identifiant) === k) || null : null; };
const profilDe = (db, idOuUser) => { const id = idOuUser && typeof idOuUser === 'object' ? idOuUser.profilId : idOuUser; return ((db && db.profils) || []).find((p) => p && p.id === id) || null; };
const utilisateurNom = (db, id) => { const u = utilisateurDe(db, id); return u ? (u.nom || u.identifiant) : (id ? 'utilisateur supprimé' : ''); };
// niveau d'accès à un module (sécurité inactive : tout est permis)
function niveauModule(db, uid, mod) {
  if (!securiteActive(db)) return 'ecriture';
  const u = utilisateurDe(db, uid); if (!u || u.actif === false) return 'aucun'; const p = profilDe(db, u); if (!p) return 'aucun';
  if (u.audit && u.audit.auditId) return 'aucun'; // 0.84.0-alpha.1 : compte auditeur sur place — seulement l'espace auditeur
  if (p.speciaux && p.speciaux.utilisateurs) return 'ecriture';
  let v = (p.modules || {})[mod]; if (v === undefined && mod === 'pressoir') v = (p.modules || {}).ops; // profil d'avant l'onglet Pressoir : droits des opérations
  if (v === undefined && mod === 'equipements') v = (p.modules || {}).hygiene; // profil d'avant l'onglet Équipements (0.28.0-alpha.1) : droits de l'Hygiène (maintenance)
  if (v === undefined && mod === 'plan') v = (p.modules || {}).ops; // profil d'avant le Plan de vinification (0.39.0-alpha.1) : droits des opérations
  if (v === undefined && mod === 'mise') v = (p.modules || {}).tirage; // profil d'avant la Mise en bouteille (0.50.0-alpha.2) : droits des Tirages
  if (v === undefined && mod === 'degustation') v = (p.modules || {}).analyses; // profil d'avant la Dégustation (0.97.0-alpha.1) : droits des Analyses
  return v === 'ecriture' || v === 'lecture' || v === 'aucun' ? v : (MODULES_DEFAUT.includes(mod) ? 'lecture' : 'ecriture');
}
// niveau d'un module dans un profil (affichage et modification des profils), avec les mêmes reprises pour les profils d'avant un onglet
const profilNiveau = (p, mod) => { const m = (p && p.modules) || {}; let v = m[mod]; if (v === undefined && mod === 'pressoir') v = m.ops; if (v === undefined && mod === 'equipements') v = m.hygiene; if (v === undefined && mod === 'plan') v = m.ops; if (v === undefined && mod === 'mise') v = m.tirage; if (v === undefined && mod === 'degustation') v = m.analyses; return v === 'ecriture' || v === 'lecture' || v === 'aucun' ? v : 'lecture'; };
const peutModule = (db, uid, mod, niv) => { const n = niveauModule(db, uid, mod); return niv === 'ecriture' ? n === 'ecriture' : n !== 'aucun'; };
function peut(db, uid, droit) {
  if (!securiteActive(db)) return true;
  const u = utilisateurDe(db, uid); if (!u || u.actif === false || (u.audit && u.audit.auditId)) return false; const p = profilDe(db, u); return !!(p && p.speciaux && (p.speciaux[droit] || p.speciaux.utilisateurs));
}
// 0.86.0-alpha.3 (audit S-m1) : jamais administrateur un compte désactivé ni un compte auditeur, quel que soit son profil
const estAdmin = (db, uid) => { const u = utilisateurDe(db, uid); if (u && (u.actif === false || (u.audit && u.audit.auditId))) return false; const p = profilDe(db, u); return !!(p && p.speciaux && p.speciaux.utilisateurs); };
// au moins un administrateur actif (sinon plus personne ne peut gérer les droits)
const adminsActifs = (db) => (db.utilisateurs || []).filter((u) => u && u.actif !== false && !(u.audit && u.audit.auditId) && (() => { const p = profilDe(db, u); return !!(p && p.speciaux && p.speciaux.utilisateurs); })());
// module visible pour l'utilisateur (Paramètres : aussi avec les droits « sauvegardes » ou « utilisateurs »)
function moduleAutorise(db, uid, mod) {
  if (!securiteActive(db)) return true;
  if (mod === 'params') return niveauModule(db, uid, 'params') !== 'aucun' || peut(db, uid, 'sauvegarde') || peut(db, uid, 'utilisateurs');
  return niveauModule(db, uid, mod) !== 'aucun';
}
// module concerné par une opération
const moduleDeType = (type, x) => (x && x.lie && x.lie.origineType && x.lie.origineType !== type ? moduleDeType(x.lie.origineType, {}) /* 0.102.0-alpha.1 : opération liée = droits de son opération d'origine */ : x && x.cuveAuto && x.cuveAuto.origineType && type === 'assemblage' && x.cuveAuto.origineType !== 'assemblage' ? moduleDeType(x.cuveAuto.origineType, {}) /* 0.64.0-alpha.1 : mélange automatique = droits de son opération d'origine */ : type === 'reprise' && x && x.sousType === 'remise_cercle' ? 'cave' /* 0.103.0-alpha.1 : remise en cercle */ : type === 'tirage' && x && (x.sousType === 'mise_bouteille' || (x.mise && typeof x.mise === 'object')) ? 'mise' : type === 'preparation' ? ((x && x.ptype) === 'liqueur_exp' ? 'degorgement' : x && ['pied_fa', 'pied_mlf'].includes(x.ptype) ? 'ops' /* 0.69.0-alpha.1 : pieds de cuve en Vinification */ : 'tirage') : type === 'alimentation' && x && x.piedDe ? 'ops' : type === 'etape' && etapeCaveEst(x) ? 'cave' /* 0.181.0-alpha.1 : étape sur des flacons, avec l'écriture sur la Cave ou les Opérations */ : ({ alimentation: 'tirage', tirage: 'tirage', degorgement: 'degorgement', casse: 'cave' /* 0.88.0-alpha.1 */, declassement: 'declass', apport: 'pressoir', pressurage: 'pressoir' })[type] || 'ops');

/* ---------- gestion des utilisateurs et des profils (mots de passe déjà transformés en empreinte par l'appelant) ---------- */
function securiteActiver(db, s) {
  if (securiteActive(db)) return fail('Les identifiants sont déjà activés.');
  if (!s || !s.mdp || !s.mdp.cle) return fail('Mot de passe manquant.');
  const ident = String(s.identifiant || '').trim(); if (!ident) return fail('Choisissez un identifiant.');
  if (!Array.isArray(db.profils) || !db.profils.length) { db.profils = PROFILS_DEFAUT(); profils200Trace(db); }
  if (!db.profils.some((p) => p.id === 'pf_admin')) db.profils.unshift(PROFILS_DEFAUT()[0]);
  if (!Array.isArray(db.utilisateurs)) db.utilisateurs = [];
  let u = utilisateurParIdentifiant(db, ident);
  if (u) Object.assign(u, { nom: s.nom || u.nom || ident, profilId: 'pf_admin', actif: true, mdp: s.mdp, doitChanger: false, operateurId: s.operateurId || u.operateurId || '' });
  else { u = { id: nid(db, 'usr'), identifiant: ident, nom: String(s.nom || '').trim() || ident, operateurId: s.operateurId || '', profilId: 'pf_admin', actif: true, mdp: s.mdp, doitChanger: false, creeLe: todayISO() }; db.utilisateurs.push(u); }
  db.settings.securite = { ...(db.settings.securite || {}), actif: true, verrouMin: hasNum((db.settings.securite || {}).verrouMin) ? db.settings.securite.verrouMin : 15, longueurMin: (db.settings.securite || {}).longueurMin || 8, secours: s.secours || null, activeLe: todayISO() };
  return okr({ id: u.id });
}
function securiteDesactiver(db) { if (!db.settings.securite) return okr(); db.settings.securite = { ...db.settings.securite, actif: false }; return okr(); } // utilisateurs et profils gardés pour une réactivation
function securiteRegler(db, patch) { const s = db.settings.securite || {}; const p = {}; if (patch.verrouMin != null) p.verrouMin = Math.max(0, Math.min(480, Math.round(num(patch.verrouMin)))); if (patch.longueurMin != null) p.longueurMin = Math.max(6, Math.min(32, Math.round(num(patch.longueurMin)))); if (patch.secours) p.secours = patch.secours; db.settings.securite = { ...s, ...p }; return okr(); }
function utilisateurSave(db, s, id) {
  const ident = String(s.identifiant || '').trim(); if (!ident) return fail('L’identifiant est obligatoire.');
  if (!/^[\p{L}\p{N}._@-]+$/u.test(ident)) return fail('Identifiant : lettres, chiffres, point, tiret ou @, sans espace.');
  const autre = utilisateurParIdentifiant(db, ident); if (autre && autre.id !== id) return fail(`L’identifiant « ${ident} » est déjà utilisé.`);
  if (!profilDe(db, s.profilId)) return fail('Choisissez un profil de droits.');
  if (s.operateurId && !(db.operateurs || []).some((o) => o.id === s.operateurId)) return fail('Opérateur introuvable.');
  if (!Array.isArray(db.utilisateurs)) db.utilisateurs = [];
  const item = { identifiant: ident, nom: String(s.nom || '').trim() || ident, operateurId: s.operateurId || '', profilId: s.profilId, actif: s.actif !== false, ...(s.siteId !== undefined ? { siteId: quaiSiteOk(db, s.siteId) } : {}) }; // siteId (0.200.0-alpha.1) : site habituel, proposé seulement
  // 0.201.0-alpha.1 : sites de la personne (34f) — s.sites absent = inchangé, null = tous les sites
  const rSites = utilisateurSitesRegler(db, item, s, id ? utilisateurDe(db, id) : null); if (rSites) return rSites;
  const sitesTous = item.sites === null; if (sitesTous) delete item.sites;
  if (id) {
    const u = utilisateurDe(db, id); if (!u) return fail('Utilisateur introuvable.');
    const avant = { ...u }; Object.assign(u, item); if (sitesTous) delete u.sites; if (s.mdp) { u.mdp = s.mdp; u.doitChanger = !!s.doitChanger; }
    if (!adminsActifs(db).length) { Object.assign(u, avant); return fail('Il faut garder au moins un administrateur actif.'); }
    return okr({ id });
  }
  if (!s.mdp) return fail('Choisissez un mot de passe provisoire.');
  const rid = nid(db, 'usr'); db.utilisateurs.push({ id: rid, ...item, mdp: s.mdp, doitChanger: s.doitChanger !== false, creeLe: todayISO() }); return okr({ id: rid });
}
function utilisateurMotDePasse(db, id, mdp, doitChanger) { const u = utilisateurDe(db, id); if (!u) return fail('Utilisateur introuvable.'); if (!mdp || !mdp.cle) return fail('Mot de passe manquant.'); u.mdp = mdp; u.doitChanger = !!doitChanger; return okr(); }
function utilisateurActif(db, id, actif) {
  const u = utilisateurDe(db, id); if (!u) return fail('Utilisateur introuvable.'); const av = u.actif; u.actif = !!actif;
  if (!adminsActifs(db).length) { u.actif = av; return fail('Il faut garder au moins un administrateur actif.'); } return okr();
}
// un identifiant qui a servi (journal) n'est pas supprimé : il est désactivé
function utilisateurDelete(db, id) {
  const u = utilisateurDe(db, id); if (!u) return fail('Utilisateur introuvable.');
  if ((db.audit || []).some((a) => a.uid === id && a.action !== 'echec') || db.ops.some((o) => o.saisiPar === id || o.modifiePar === id)) return fail('Cet identifiant a déjà servi : désactivez-le plutôt (le journal garde son nom).');
  const reste = (db.utilisateurs || []).filter((x) => x.id !== id); if (!reste.some((x) => x.actif !== false && (() => { const p = profilDe(db, x); return !!(p && p.speciaux && p.speciaux.utilisateurs); })())) return fail('Il faut garder au moins un administrateur actif.');
  db.utilisateurs = reste; return okr();
}
function profilSave(db, s, id) {
  const nom = String(s.nom || '').trim(); if (!nom) return fail('Le nom du profil est obligatoire.');
  if ((db.profils || []).some((p) => p.id !== id && norm(p.nom) === norm(nom))) return fail(`Le profil « ${nom} » existe déjà.`);
  const modules = {}; Object.keys(s.modules || {}).forEach((k) => { if (['aucun', 'lecture', 'ecriture'].includes(s.modules[k])) modules[k] = s.modules[k]; });
  const speciaux = {}; DROITS_SPECIAUX.forEach(([k]) => { if (s.speciaux && s.speciaux[k]) speciaux[k] = true; }); Object.keys((s.speciaux || {})).forEach((k) => { if (!DROITS_SPECIAUX.some((d) => d[0] === k) && s.speciaux[k]) speciaux[k] = true; });
  if (!Array.isArray(db.profils)) db.profils = [];
  if (id) {
    const p = profilDe(db, id); if (!p) return fail('Profil introuvable.'); if (p.fixe && !speciaux.utilisateurs) return fail('Le profil Administrateur garde tous les droits.');
    const avant = clone(p); Object.assign(p, { nom, description: s.description || '', modules, speciaux }); if (s.degustation !== undefined) { const dg = profilDgDroitsNorm(s.degustation); if (dg) p.degustation = dg; else delete p.degustation; } // 0.119.0-alpha.1 : droits de dégustation (absent = gardés)
    if (!adminsActifs(db).length) { Object.assign(p, avant); return fail('Il faut garder au moins un administrateur actif.'); } return okr({ id });
  }
  const rid = nid(db, 'pf'); const dgP = profilDgDroitsNorm(s.degustation); db.profils.push({ id: rid, nom, description: s.description || '', modules, speciaux, ...(dgP ? { degustation: dgP } : {}) }); return okr({ id: rid });
}
function profilDelete(db, id) { const p = profilDe(db, id); if (!p) return fail('Profil introuvable.'); if (p.fixe) return fail('Le profil Administrateur ne peut pas être supprimé.'); const n = (db.utilisateurs || []).filter((u) => u.profilId === id).length; if (n) return fail(`Ce profil est attribué à ${n} utilisateur(s).`); db.profils = db.profils.filter((x) => x.id !== id); return okr(); }

/* ---------- journal des accès et des actions ---------- */
const AUDIT_ACTIONS = { connexion: 'Connexion', deconnexion: 'Déconnexion', verrouillage: 'Verrouillage', echec: 'Échec de connexion', secours: 'Code de secours utilisé', creation: 'Création', modification: 'Modification', suppression: 'Suppression', mdp: 'Mot de passe changé', securite: 'Sécurité', cle: 'Clé d’accès' };
function auditAjouter(db, e) {
  if (!Array.isArray(db.audit)) db.audit = [];
  const L = Array.isArray(e) ? e : [e]; L.filter(Boolean).forEach((x) => db.audit.push({ id: nid(db, 'au'), date: x.date || new Date().toISOString(), uid: x.uid || '', action: x.action, type: x.type || '', cibleId: x.cibleId || '', resume: String(x.resume || '').slice(0, 300), ...(x.appareil ? { appareil: x.appareil } : {}) }));
  return okr();
}

/* ---------- garde : ce qui a changé dans la base pendant une action, et les droits que cela demande ----------
   Appelée par act() quand les identifiants sont activés : refuse l'action si un droit manque, sinon renvoie les entrées du journal
   et les opérations à marquer (saisiPar / modifiePar). Les réglages de vue (campagne, site, contour…) restent libres. */
const GARDE_VUE = { settings: ['campagneActive', 'siteActif'], apparence: ['contourMode', 'interieurMode', 'interieurMotif'] };
const GARDE_CLES = { materielPrete: 'cuverie', registresQuestions: 'registres', ecritures: 'registres', ecrituresChaine: 'registres', blocages: 'trace', rappels: 'trace', reglesMaintenance: 'equipements', soleras: 'ops', dossiersFacon: 'ops' /* 0.193.0-alpha.1 */, mouvementsHygiene: 'hygiene', plansCuverie: 'cuverie', compteursReleves: 'equipements', fournisseursHygiene: 'hygiene', fournisseursMaintenance: 'equipements', caissesRefs: 'cave', caissesMouvements: 'cave', conformiteEcarts: 'trace', declarationsProduction: 'registres', declarationsAnnuelles: 'registres', bilansBio: 'registres', declarationsRecolte: 'registres', contratsAchat: 'pressoir', comptesMouvements: 'registres', comptesAttributions: 'registres', titresMouvement: 'registres', rapportsTrace: 'trace', journeeEcartes: 'ops', echantillons: 'analyses', emplacements: 'cave', declarationsRemise: 'cave', declarationsTransvasage: 'degorgement', degustations: 'degustation', fichesDegustation: 'degustation', assemblagesFictifs: 'degustation', chantiersMise: 'mise', declarationsTirage: 'tirage', chantiersTirage: 'tirage', habillages: 'degorgement', plansVinif: 'plan', drmSorties: 'registres', drmDeclarations: 'registres', drmHistorique: 'registres' /* 0.203.0-alpha.1 */, drmCartons: 'registres' /* 0.204.0-alpha.1 */, journalPressoir: 'pressoir', contenants: 'cuverie', sites: 'cuverie', lots: 'cuverie', lotsFinis: 'degorgement', analyses: 'analyses', produits: 'intrants', arrivages: 'intrants', fournisseurs: 'intrants', regles: 'intrants', catalogues: 'intrants', catalogueReglage: 'intrants', plafonds: 'intrants', regulStocks: 'intrants', produitsMaintenance: 'equipements', mouvementsMaintenance: 'equipements', hygiene: 'hygiene', produitsHygiene: 'hygiene', planNettoyage: 'hygiene', planNettoyageImpression: 'hygiene', reglesFrequence: 'hygiene', planMaintenance: 'hygiene', maintenance: 'hygiene', hygieneAcquits: 'hygiene', previsions: 'previsions', alertes: 'declass', audits: 'trace', auditModeles: 'trace' };
const GARDE_PARAMS = ['crus', 'apporteurs', 'parcelles', 'operateurs', 'modelesFiches', 'lists', 'entreprise', 'analysesParams', 'analysesModeles', 'formulaires', 'baremes', 'schemas', 'drmProduits', 'drmRattachements', 'codifRegles', 'codifTables', 'codifModelesExpl']; // codification des lots : 0.41.0-alpha.1 ; schémas de vinification : 0.31.0-alpha.1 ; produits de la DRM : 0.32.0-alpha.1
const GARDE_NOMS = { ticketsImprimes: 'tickets de pesée imprimés', listesProduits: 'modèles de liste de produits', impressionsPlans: 'mises en page des impressions des plans', planNettoyageImpression: 'réglages d’impression du plan de nettoyage', tableauxReglages: 'réglages des tableaux', /* 0.203.0-alpha.1 (audit L1-12) */ materielPrete: 'fûts et matériel prêtés', structureChoix: 'niveaux d’affichage', registresQuestions: 'questions aux registres', ecritures: 'corrections des écritures', ecrituresChaine: 'écritures numérotées', blocages: 'lots bloqués', rappels: 'rappels et exercices de traçabilité', reglesMaintenance: 'règles de maintenance', soleras: 'réserves perpétuelles', dossiersFacon: 'travail à façon', mouvementsHygiene: 'stock des produits d’hygiène', plansLieux: 'plans des lieux', plansCuverie: 'fonds du plan de cuverie', compteursReleves: 'relevés de compteur', fournisseursHygiene: 'fournisseurs des produits d’hygiène', fournisseursMaintenance: 'fournisseurs des produits de maintenance', fournisseursDocs: 'documents des fournisseurs', caissesRefs: 'références de caisses', caissesMouvements: 'stock des caisses', conformiteEcarts: 'alertes de conformité écartées', declarationsProduction: 'déclarations de production', declarationsAnnuelles: 'déclarations annuelles', bilansBio: 'explications du bilan par revendication', declarationsRecolte: 'déclarations de récolte', contratsAchat: 'contrats d’achat', comptesMouvements: 'comptes des partenaires', comptesAttributions: 'lots attribués aux partenaires', titresMouvement: 'titres de mouvement', rapportsTrace: 'modèles de rapport de traçabilité', journeeEcartes: 'lignes écartées de « Ma journée »', fichesDegustation: 'fiches de dégustation', echantillons: 'échantillons de laboratoire', emplacements: 'emplacements de cave', declarationsRemise: 'déclarations de remise en cercle', declarationsTransvasage: 'déclarations de transvasement', degustations: 'dégustations', assemblagesFictifs: 'projets d’assemblage', reglesFrequence: 'règles de fréquence du plan de nettoyage', chantiersMise: 'chantiers de mise en flacons', declarationsTirage: 'déclarations de tirage', chantiersTirage: 'chantiers de tirage', codifRegles: 'règles de codification des lots', codifTables: 'tables de codification', codifModelesExpl: 'modèles de codification de l’exploitation', habillages: 'habillages et mises en carton', plansVinif: 'plans de vinification', drmProduits: 'produits de la DRM', drmRattachements: 'rattachements des lots à la DRM', drmSorties: 'saisies de la DRM', drmDeclarations: 'DRM déposées', drmHistorique: 'DRM déposées puis rouvertes', drmCartons: 'régimes des cartons expédiés (DRM)', schemas: 'schémas de vinification', catalogues: 'catalogues importés', catalogueReglage: 'catalogues affichés', plafonds: 'plafonds des revendications', regulStocks: 'régularisations de stock', produitsMaintenance: 'produits de maintenance', mouvementsMaintenance: 'stock des produits de maintenance', audits: 'audits', auditModeles: 'types d’audit', baremes: 'barèmes de jaugeage', produitsHygiene: 'produits d’hygiène', contenants: 'contenants', sites: 'sites', lots: 'lots', lotsFinis: 'lots finis', analyses: 'analyses', produits: 'produits', arrivages: 'arrivages d’intrants', fournisseurs: 'fournisseurs', regles: 'règles d’intrants', hygiene: 'hygiène', planNettoyage: 'plan de nettoyage', planMaintenance: 'plan de maintenance', maintenance: 'interventions de maintenance', hygieneAcquits: 'non-conformités justifiées', previsions: 'opérations à réaliser', alertes: 'déclassements', crus: 'crus', apporteurs: 'partenaires', parcelles: 'parcelles', operateurs: 'opérateurs', modelesFiches: 'modèles de fiches', lists: 'listes', entreprise: 'société', analysesParams: 'paramètres d’analyse', analysesModeles: 'modèles d’analyse', campagnes: 'campagnes', settings: 'réglages', apparence: 'apparence', utilisateurs: 'utilisateurs', profils: 'profils de droits', docs: 'documents', formulaires: 'formulaires d’opérations', journalPressoir: 'journal du pressoir' };
const sansCles = (o, ks) => { if (!o || typeof o !== 'object') return o; const c = { ...o }; ks.forEach((k) => { delete c[k]; }); return c; };
const OP_MARQUES = ['ficheOrdre', 'saisiPar', 'saisiLe', 'modifiePar', 'modifieLe'];
// 0.198.0-alpha.1 (audit S-01) : cle = identité d'un élément sans identifiant (règles d'intrants : produit et revendication, SYNC_CLES)
const parId = (L, cle) => { const m = new Map(); (Array.isArray(L) ? L : []).forEach((x) => { if (!x) return; const k = cle ? cle(x) : x.id; if (k != null) m.set(k, x); }); return m; };
function diffParId(a, b, ignore, cle) {
  const A = parId(a, cle), B = parId(b, cle); const cree = [], modif = [], suppr = []; const j = (x) => JSON.stringify(ignore ? sansCles(x, ignore) : x);
  B.forEach((x, id) => { if (!A.has(id)) cree.push(x); else if (j(A.get(id)) !== j(x)) modif.push({ avant: A.get(id), apres: x }); });
  A.forEach((x, id) => { if (!B.has(id)) suppr.push(x); }); return { cree, modif, suppr, n: cree.length + modif.length + suppr.length };
}
// 0.164.0-alpha.1 : dessiner un plan se fait en de nombreux gestes — une seule entrée au journal par personne, par plan et par jour
const planAuditRecent = (db, id, uid) => { const j = new Date().toISOString().slice(0, 10); const A = Array.isArray(db.audit) ? db.audit : []; return A.slice(-200).some((a) => a && a.cibleId === id && a.uid === uid && a.action === 'modification' && String(a.date || '').slice(0, 10) === j); };
function gardeDroits(avant, apres, uid) {
  const db = avant; const refus = (m) => ({ ok: false, msg: `Droits insuffisants : ${m}.` });
  const u = utilisateurDe(db, uid); if (!u || u.actif === false) return refus('aucun utilisateur connecté');
  const p = profilDe(db, u); const nomP = p ? `« ${profilNomAffiche(p)} »` : '(sans profil)'; const admin = estAdmin(db, uid);
  const ecr = (m) => admin || niveauModule(db, uid, m) === 'ecriture'; const sp = (d) => admin || peut(db, uid, d);
  const audit = []; const marques = { cree: [], modif: [] };
  // 0.86.0-alpha.1 : journal des accès et registre de ses archives — une entrée ne se retire que par un archivage (administrateur)
  if (JSON.stringify(avant.audit) !== JSON.stringify(apres.audit) || JSON.stringify(avant.auditArchives) !== JSON.stringify(apres.auditArchives)) { const m = typeof auditArchivesGarde === 'function' ? auditArchivesGarde(avant, apres, admin) : ''; if (m) return refus(m); }
  const cles = uniq([...Object.keys(avant || {}), ...Object.keys(apres || {})]).filter((k) => !['meta', 'audit', 'auditArchives', 'fiches', 'app', 'schema'].includes(k));
  const change = (k) => JSON.stringify(avant[k]) !== JSON.stringify(apres[k]);
  const ch = cles.filter(change); if (!ch.length) return { ok: true, audit, marques };
  // 0.201.0-alpha.1 : droits limités à un site (34f) — toute écriture qui touche un site hors de ceux de la personne est refusée, avec sa raison
  if (!admin) { const mS = sitesGardeRefus(avant, apres, uid); if (mS) return { ok: false, msg: mS }; }
  const nomMod = (m) => (typeof moduleNom === 'function' ? moduleNom(m) : m);
  // opérations (et ce qu'elles entraînent : lots, lots finis, alertes, opérations à réaliser, documents)
  let opsCh = false;
  if (ch.includes('ops')) {
    const d = diffParId(avant.ops, apres.ops, OP_MARQUES); opsCh = d.n > 0; // n° de fiche imprimée seulement : pas une saisie
    for (const o of d.cree) { const m = moduleDeType(o.type, o); if (!(ecr(m) || ecr('ops'))) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod(m)} »`); if (o.type === 'declassement' && !sp('declasser')) return refus(`le profil ${nomP} ne permet pas de décider des déclassements`); }
    // pesée ou marc pas encore validé au registre du pressoir (marc en cours : volumes, TAV, validation) : se complète sans le droit de correction
    const enCoursRegistre = (o) => !!(o && ((o.type === 'apport' && o.pesee && !o.pesee.valide) || (o.type === 'pressurage' && o.marc && !o.marc.valide)));
    // 0.58.0-alpha.2 (audit A11) : module contrôlé avant ET après la correction ; un déclassement créé, transformé ou corrigé exige « déclasser »
    for (const x of d.modif) { for (const o of [x.avant, x.apres]) { const m = moduleDeType(o.type, o); if (!(ecr(m) || ecr('ops'))) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod(m)} »`); } if ((x.avant.type === 'declassement' || x.apres.type === 'declassement') && !sp('declasser')) return refus(`le profil ${nomP} ne permet pas de décider des déclassements`); if (!sp('modifier') && !enCoursRegistre(x.avant) && !(x.avant.cuveAuto && enCoursRegistre((apres.ops || []).find((o) => o && o.id === x.avant.cuveAuto.origineId)))) return refus(`le profil ${nomP} ne permet pas de corriger une opération validée`); }
    if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer une opération`);
    for (const o of d.suppr) { const m = moduleDeType(o.type, o); if (!(ecr(m) || ecr('ops'))) return refus(`le profil ${nomP} ne permet pas de supprimer dans « ${nomMod(m)} »`); if (o.type === 'declassement' && !sp('declasser')) return refus(`le profil ${nomP} ne permet pas de décider des déclassements`); }
    d.cree.forEach((o) => { marques.cree.push(o.id); audit.push({ uid, action: 'creation', type: 'op', cibleId: o.id, resume: `${opNom(o)} du ${fmtDate(o.date)}` }); });
    d.modif.forEach((x) => { marques.modif.push(x.apres.id); audit.push({ uid, action: 'modification', type: 'op', cibleId: x.apres.id, resume: `${opNom(x.apres)} du ${fmtDate(x.apres.date)}` }); });
    d.suppr.forEach((o) => audit.push({ uid, action: 'suppression', type: 'op', cibleId: o.id, resume: `${opNom(o)} du ${fmtDate(o.date)}` }));
  }
  for (const k of ch) {
    if (k === 'ops') continue;
    if (k === 'ecritures' || k === 'ecrituresChaine') { // 0.191.0-alpha.1 : corrections et écritures numérotées (ajout seul) ; mois validé par un administrateur
      if (k === 'ecrituresChaine') { const r = ecrGarde(avant, apres, admin, uid); if (r.msg) return refus(r.msg); audit.push(...r.audit); } continue;
    }
    if (k === 'tableauxReglages') { // 0.145.0-alpha.1 : colonnes, tri et période des tableaux — chacun les siens, rien au journal des accès
      const m = tabGardeRefus(avant.tableauxReglages, apres.tableauxReglages, uid); if (m) return refus(m); continue;
    }
    // 0.200.0-alpha.1 : tickets de pesée imprimés — qui pèse les imprime, rien au journal des accès
    if (k === 'ticketsImprimes') { if (!(ecr('pressoir') || ecr('ops'))) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod('pressoir')} »`); continue; }
    if (k === 'structureChoix') { const m = structureGardeRefus(avant.structureChoix, apres.structureChoix, uid); if (m) return refus(m); continue; } // 0.200.0-alpha.1 : niveau d'affichage de chacun
    if (k === 'impressionsPlans') { // 0.101.0-alpha.1 : mise en page de l'impression d'un plan = écriture sur le module de ce plan
      const r = impGardeRefus(avant.impressionsPlans, apres.impressionsPlans, ecr); if (r) return refus(`le profil ${nomP} ne permet pas d’enregistrer la mise en page de l’impression de ce plan`);
      audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Mise en page de l’impression d’un plan' }); continue;
    }
    if (k === 'listesProduits') { // 0.167.0-alpha.1 : modèle de liste à imprimer = écriture sur le module de ses produits
      const r = lpGardeRefus(avant.listesProduits, apres.listesProduits, ecr); if (r) return refus(`le profil ${nomP} ne permet pas d’enregistrer un modèle de liste de ces produits`);
      audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Modèle de liste de produits' }); continue;
    }
    if (k === 'utilisateurs' || k === 'profils') {
      if (k === 'utilisateurs' && !sp('utilisateurs')) { // seuls changements permis : son propre mot de passe, ses propres clés d'accès (0.28.0-alpha.1), la disposition de ses fiches (0.29.0-alpha.1)
        const d = diffParId(avant.utilisateurs, apres.utilisateurs); const soi = d.n === 1 && d.modif.length === 1 && d.modif[0].apres.id === uid && JSON.stringify(sansCles(d.modif[0].avant, ['mdp', 'doitChanger', 'cles', 'fichesRubriques'])) === JSON.stringify(sansCles(d.modif[0].apres, ['mdp', 'doitChanger', 'cles', 'fichesRubriques']));
        if (!soi) return refus(`le profil ${nomP} ne permet pas de gérer les utilisateurs`);
        const ka = d.modif[0].avant.cles || []; const kb = d.modif[0].apres.cles || [];
        if (typeof clesReglages === 'function' && clesReglages(db).validation !== 'libre' && kb.some((x) => x && x.acceptee !== false && !ka.some((y) => y && y.id === x.id && y.acceptee !== false))) return refus('un nouvel appareil doit être accepté par un administrateur');
        // 0.39.0-alpha.1 : appareil révoqué réactivé, ou enregistrement d'un appareil sans y être autorisé
        if (kb.some((x) => x && x.acceptee !== false && ka.some((y) => y && y.id === x.id && y.acceptee === false && y.revoqueLe))) return refus('seul un administrateur peut rétablir un appareil dont l’accès a été retiré');
        if (typeof clesPeutEnregistrer === 'function' && !clesPeutEnregistrer(avant, uid) && kb.some((x) => x && !ka.some((y) => y && y.id === x.id))) return refus('votre compte n’est pas autorisé à enregistrer ses appareils');
        if (kb.some((x) => x && x.uid && x.uid !== uid)) return refus('une clé d’accès appartient à un seul compte');
        if (JSON.stringify(d.modif[0].avant.mdp) !== JSON.stringify(d.modif[0].apres.mdp)) audit.push({ uid, action: 'mdp', type: 'utilisateur', cibleId: uid, resume: 'Mot de passe changé' });
        kb.filter((x) => x && !ka.some((y) => y && y.id === x.id)).forEach((x) => audit.push({ uid, action: 'cle', type: 'utilisateur', cibleId: uid, resume: `Clé d’accès ajoutée : ${x.nom}` }));
        ka.filter((x) => x && !kb.some((y) => y && y.id === x.id)).forEach((x) => audit.push({ uid, action: 'cle', type: 'utilisateur', cibleId: uid, resume: `Clé d’accès retirée : ${x.nom}` }));
        continue;
      }
      if (!sp('utilisateurs')) return refus(`le profil ${nomP} ne permet pas de gérer les utilisateurs et les droits`);
      const d = diffParId(avant[k], apres[k]); const nm = (x) => (k === 'utilisateurs' ? `${x.nom || x.identifiant} (${x.identifiant})` : x.nom);
      d.cree.forEach((x) => audit.push({ uid, action: 'creation', type: k === 'utilisateurs' ? 'utilisateur' : 'profil', cibleId: x.id, resume: nm(x) }));
      // clés d'accès ajoutées, retirées ou acceptées (0.28.0-alpha.1) : une ligne chacune au journal des accès
      const clesDiff = (x) => { const ka = (x.avant.cles || []).filter(Boolean); const kb = (x.apres.cles || []).filter(Boolean); const qui = x.apres.id === uid ? '' : ` — ${nm(x.apres)}`; return [
        ...kb.filter((c) => !ka.some((y) => y.id === c.id)).map((c) => `Clé d’accès ajoutée : ${c.nom}${qui}`), ...ka.filter((c) => !kb.some((y) => y.id === c.id)).map((c) => `Clé d’accès retirée : ${c.nom}${qui}`),
        ...kb.filter((c) => c.acceptee !== false && ka.some((y) => y.id === c.id && y.acceptee === false)).map((c) => `Appareil accepté : ${c.nom}${qui}`),
        ...kb.filter((c) => c.acceptee === false && ka.some((y) => y.id === c.id && y.acceptee !== false)).map((c) => `Accès de l’appareil retiré : ${c.nom}${qui}`)]; };
      // droit d'enregistrer ses appareils (0.39.0-alpha.1)
      const clesDroit = (x) => (x.avant.clesEnregistrer === x.apres.clesEnregistrer ? [] : [`Enregistrement de ses appareils : ${x.apres.clesEnregistrer === true ? 'autorisé' : x.apres.clesEnregistrer === false ? 'refusé' : 'réglage commun'} — ${nm(x.apres)}`]);
      d.modif.forEach((x) => {
        const kc = k === 'utilisateurs' ? [...clesDiff(x), ...clesDroit(x)] : []; kc.forEach((r) => audit.push({ uid, action: 'cle', type: 'utilisateur', cibleId: x.apres.id, resume: r }));
        if (kc.length && JSON.stringify(sansCles(x.avant, ['cles', 'clesEnregistrer'])) === JSON.stringify(sansCles(x.apres, ['cles', 'clesEnregistrer']))) return;
        audit.push({ uid, action: 'modification', type: k === 'utilisateurs' ? 'utilisateur' : 'profil', cibleId: x.apres.id, resume: `${nm(x.apres)}${k === 'utilisateurs' && JSON.stringify(x.avant.mdp) !== JSON.stringify(x.apres.mdp) ? ' — mot de passe réinitialisé' : ''}${k === 'utilisateurs' && x.avant.actif !== x.apres.actif ? (x.apres.actif === false ? ' — désactivé' : ' — réactivé') : ''}${k === 'utilisateurs' && x.avant.profilId !== x.apres.profilId ? ` — profil « ${(profilDe(apres, x.apres.profilId) || {}).nom || '?'} »` : ''}${k === 'utilisateurs' ? sitesAuditTexte(apres, x.avant, x.apres) : ''}` });
      });
      d.suppr.forEach((x) => audit.push({ uid, action: 'suppression', type: k === 'utilisateurs' ? 'utilisateur' : 'profil', cibleId: x.id, resume: nm(x) }));
      continue;
    }
    if (k === 'settings' || k === 'apparence') {
      const libres = GARDE_VUE[k]; const A = avant[k] || {}, B = apres[k] || {};
      const sk = uniq([...Object.keys(A), ...Object.keys(B)]).filter((x) => !libres.includes(x) && JSON.stringify(A[x]) !== JSON.stringify(B[x]));
      if (!sk.length) continue;
      if (sk.includes('securite')) { if (!sp('utilisateurs')) return refus(`le profil ${nomP} ne permet pas de régler la sécurité`); audit.push({ uid, action: 'securite', type: 'reglage', resume: (B.securite || {}).actif === false && (A.securite || {}).actif ? 'Identifiants désactivés' : 'Réglages de sécurité modifiés' }); }
      // chiffrement des sauvegardes et du Drive (0.29.0-alpha.1) : droit « Sauvegardes et Drive »
      if (sk.includes('chiffrement')) { if (!sp('sauvegarde')) return refus(`le profil ${nomP} ne permet pas de régler le chiffrement des sauvegardes`); const a0 = (A.chiffrement || {}), b0 = (B.chiffrement || {}); audit.push({ uid, action: 'securite', type: 'reglage', resume: b0.actif && !a0.actif ? 'Chiffrement des sauvegardes activé' : !b0.actif && a0.actif ? 'Chiffrement des sauvegardes désactivé' : 'Mot de passe de chiffrement changé' }); }
      // dossier réseau de l'entreprise (0.34.0-alpha.1) : droit « Sauvegardes et Drive »
      if (sk.includes('dossierReseau')) { if (!sp('sauvegarde')) return refus(`le profil ${nomP} ne permet pas de régler le dossier réseau de l’entreprise`); audit.push({ uid, action: 'modification', type: 'parametres', resume: `Dossier réseau de l’entreprise : ${(B.dossierReseau || {}).chemin || 'retiré'}` }); }
      // assistant IA de l'espace de travail (0.38.0-alpha.1) : clé et modèle communs, droit d'ajouter ses propres clés — réservé aux administrateurs
      if (sk.includes('ia')) { if (!sp('utilisateurs')) return refus(`le profil ${nomP} ne permet pas de régler l’assistant IA de l’espace de travail`); const a0 = A.ia || {}, b0 = B.ia || {}; audit.push({ uid, action: 'securite', type: 'reglage', resume: `Assistant IA de l’espace de travail : ${[b0.cle !== a0.cle ? (b0.cle ? 'clé enregistrée' : 'clé retirée') : '', b0.fournisseur !== a0.fournisseur || b0.modele !== a0.modele ? `modèle ${b0.modele || '—'}` : '', b0.perso !== a0.perso || JSON.stringify(b0.persoUtilisateurs) !== JSON.stringify(a0.persoUtilisateurs) ? 'droits des clés personnelles modifiés' : ''].filter(Boolean).join(', ') || 'réglage modifié'}` }); }
      // référentiel réglementaire (0.40.0-alpha.1) : activation et corrections de l'exploitation — droit d'écriture du module Intrants
      if (sk.includes('referentiel')) { if (!ecr('intrants')) return refus(`le profil ${nomP} ne permet pas de corriger le référentiel réglementaire`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Référentiel réglementaire des intrants modifié' }); }
      // contrôle de réception de la verrerie (0.42.0-alpha.3) : module Intrants ; réglages des déclarations de tirage (0.42.0-alpha.4) : module Tirages
      if (sk.includes('controleVerre')) { if (!ecr('intrants')) return refus(`le profil ${nomP} ne permet pas de régler le contrôle de réception de la verrerie`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Contrôle de réception de la verrerie : réglages' }); }
      if (sk.includes('declarationTirage')) { const a0 = { ...(A.declarationTirage || {}) }, b0 = { ...(B.declarationTirage || {}) }; delete a0.codeRecoltant; delete b0.codeRecoltant; const seulRec = JSON.stringify(a0) === JSON.stringify(b0); /* 0.59.0-alpha.1 : n° de récoltant réglé dans l'identité de la société (droit des paramètres) */ if (!ecr('tirage') && !(seulRec && ecr('params'))) return refus(`le profil ${nomP} ne permet pas de régler les déclarations de tirage`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Déclarations de tirage : réglages' }); }
      // 0.80.0-alpha.1 : périodes de fermeture du plan de nettoyage — droit de saisie dans l'Hygiène (ou des paramètres)
      if (sk.includes('hygieneFermetures')) { if (!ecr('hygiene') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler les fermetures du plan de nettoyage`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Plan de nettoyage : périodes de fermeture' }); }
      // 0.157.0-alpha.1 : zones du chai (produits d’hygiène « hors chai seulement »)
      if (sk.includes('hygieneChai')) { if (!ecr('hygiene') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler les zones du chai (hygiène)`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Hygiène : zones du chai' }); }
      // 0.163.0-alpha.1 : délai entre deux vérifications des certificats NSF
      if (sk.includes('nsf')) { if (!ecr('equipements') && !ecr('hygiene') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler la vérification des certificats NSF`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Certificats NSF : délai de vérification' }); }
      // 0.168.0-alpha.1 : couleurs des produits sur les impressions
      if (sk.includes('couleursProduits')) { if (!ecr('hygiene') && !ecr('equipements') && !ecr('intrants') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler les couleurs des produits`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Couleurs des produits sur les impressions' }); }
      // 0.162.0-alpha.1 : lieux d'emploi de chaque zone du plan
      if (sk.includes('hygieneLieux')) { if (!ecr('hygiene') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler les lieux d’emploi (hygiène)`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Hygiène : lieux d’emploi des zones' }); }
      // 0.97.0-alpha.1 : options de la dégustation (étapes, critères, familles d'arômes, barème) — droit de saisie dans la Dégustation (ou des paramètres)
      if (sk.includes('degustation')) { if (!ecr('degustation') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler la dégustation`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Dégustation : options de la fiche' }); }
      if (sk.includes('schemas')) { if (!ecr('plan') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler la proposition du plan de vinification`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Plan de vinification : proposition à la création des lots' }); } // 0.43.0-alpha.2
      // documents réglementaires expérimentaux (0.52.0-alpha.1) : activés ou désactivés par un administrateur seulement
      if (sk.includes('experimental')) { if (!admin) return refus(`seul un administrateur peut activer ou désactiver un document réglementaire expérimental`); const b0 = B.experimental || {}; audit.push({ uid, action: 'securite', type: 'reglage', resume: `Documents expérimentaux : ${DOCS_EXPERIMENTAUX.map((x) => `${x.id} ${b0[x.id] ? 'activé' : 'désactivé'}`).join(', ')}` }); }
      // carte du cadastre (0.55.0-alpha.1) : fond IGN réglé par un administrateur seulement ; communes téléchargées : droit d'écriture des paramètres
      if (sk.includes('carto')) { const a0 = A.carto || {}, b0 = B.carto || {}; if (!!a0.fondIgn !== !!b0.fondIgn || (a0.fond || '') !== (b0.fond || '')) { if (!ecr('params')) return refus(`le fond de carte IGN se choisit avec le droit d’écriture sur les paramètres`); audit.push({ uid, action: 'securite', type: 'reglage', resume: `Fond de carte ${b0.fondIgn ? `IGN (${b0.fond === 'plan' ? 'plan' : 'photographie aérienne'})` : 'neutre'}` }); } // 0.57.0-alpha.1 : choisi dans Vignoble › Parcelles (droit d'écriture sur les paramètres, plus seulement les administrateurs)
        if (JSON.stringify(a0.communes || {}) !== JSON.stringify(b0.communes || {}) && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de noter les communes de la carte`); }
      // 0.108.0-alpha.1 : correspondances et formats des fichiers des laboratoires — droit de saisie dans les Analyses (ou des paramètres)
      if (sk.includes('labos')) { if (!ecr('analyses') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler l’import des fichiers des laboratoires`); audit.push({ uid, action: 'modification', type: 'parametres', resume: 'Analyses : correspondances et formats des laboratoires' }); }
      // 0.146.0-alpha.1 : suivi des caisses activé ou désactivé — droit de saisie dans la Cave (ou des paramètres)
      if (sk.includes('caisses')) { if (!ecr('cave') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de régler le suivi des caisses`); audit.push({ uid, action: 'modification', type: 'parametres', resume: `Cave : suivi des caisses ${(B.caisses || {}).actif ? 'activé' : 'désactivé'}` }); }
      // 0.177.0-alpha.1 : saisies d'avant à ne plus proposer aux comptes des partenaires — écriture dans les Registres
      const ecartesSeuls = sk.includes('partenairesComptes') && pcApresEcartesSeuls(A.partenairesComptes, B.partenairesComptes);
      if (ecartesSeuls && !ecr('registres') && !ecr('params')) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod('registres')} »`);
      // 0.203.0-alpha.1 (audit L3a-08) : adresse des étiquettes QR — ancienne et nouvelle valeur au journal
      if (sk.includes('qr')) { if (!ecr('params')) return refus(`le profil ${nomP} ne permet pas de modifier les paramètres`); audit.push({ uid, action: 'securite', type: 'reglage', cibleId: 'settings.qr', resume: `Adresse des étiquettes QR : ${qrAdresseTexte(A.qr)} → ${qrAdresseTexte(B.qr)}` }); }
      const SPX = [...(ecartesSeuls ? ['partenairesComptes'] : []), 'qr', 'caisses', 'securite', 'chiffrement', 'dossierReseau', 'ia', 'referentiel', 'controleVerre', 'declarationTirage', 'schemas', 'experimental', 'carto', 'hygieneFermetures', 'hygieneChai', 'hygieneLieux', 'couleursProduits', 'nsf', 'degustation', 'labos'];
      if (sk.some((x) => !SPX.includes(x))) { if (!ecr('params')) return refus(`le profil ${nomP} ne permet pas de modifier les paramètres`); audit.push({ uid, action: 'modification', type: 'parametres', resume: `${GARDE_NOMS[k]} : ${sk.filter((x) => !SPX.includes(x)).slice(0, 6).join(', ')}` }); }
      continue;
    }
    if (k === 'campagnes') { if (!sp('campagnes')) return refus(`le profil ${nomP} ne permet pas de gérer les campagnes`); const d = diffParId(avant.campagnes, apres.campagnes); [...d.cree, ...d.modif.map((x) => x.apres)].forEach((c) => audit.push({ uid, action: d.cree.includes(c) ? 'creation' : 'modification', type: 'campagne', cibleId: c.id, resume: `Campagne ${c.nom}${c.figee ? ' (figée)' : ''}` })); if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer`); continue; }
    if (GARDE_PARAMS.includes(k)) {
      // listes de l'hygiène (0.27.0-alpha.2 : Hygiène › Listes, moyen de contrôle ajouté depuis le journal) : le droit de saisie dans l'Hygiène suffit
      const sous = k === 'lists' ? uniq([...Object.keys(avant.lists || {}), ...Object.keys(apres.lists || {})]).filter((x) => JSON.stringify((avant.lists || {})[x]) !== JSON.stringify((apres.lists || {})[x])) : [];
      // listes de la maintenance et des équipements, fiches des équipements (0.28.0-alpha.1) : droit de saisie dans l'onglet Équipements
      const modListe = (x) => (/^hyg[A-Z]/.test(x) || x === 'locaux' ? ['hygiene'] : /^maint[A-Z]/.test(x) ? ['hygiene', 'equipements'] : x === 'equipements' || /^equip[A-Z]/.test(x) ? ['equipements'] : x === 'conditionnements' ? ['mise'] /* 0.104.0-alpha.1 : conditionnements de la mise en bouteille */ : x === 'fdTypes' ? ['intrants', 'hygiene', 'equipements'] /* 0.150.0-alpha.1 : type de document saisi */ : null);
      const okListes = sous.length > 0 && sous.every((x) => { const m = modListe(x); return !!m && m.some((y) => ecr(y)); });
      if (!(okListes || ecr('params'))) return refus(`le profil ${nomP} ne permet pas de modifier les paramètres (${GARDE_NOMS[k]})`);
      if (Array.isArray(apres[k]) && Array.isArray(avant[k]) && diffParId(avant[k], apres[k]).suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer (${GARDE_NOMS[k]})`);
      audit.push({ uid, action: 'modification', type: 'parametres', resume: `Paramètres : ${GARDE_NOMS[k]}` }); continue;
    }
    if (k === 'plansLieux') { // 0.162.0-alpha.1 : plans des lieux (Paramètres › Lieux) — paramètres, cuverie ou hygiène
      if (!ecr('params') && !ecr('cuverie') && !ecr('hygiene') && !(ecr('cave') && planChangeEmpSeul(avant[k], apres[k]))) return refus(`le profil ${nomP} ne permet pas de modifier les plans des lieux`); // 0.175.0-alpha.1 : la Cave y place ses emplacements
      const d = diffParId(avant[k], apres[k]); if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer (${GARDE_NOMS[k]})`);
      d.cree.forEach((x) => audit.push({ uid, action: 'creation', type: k, cibleId: x.id, resume: `Plan des lieux « ${x.nom} »` })); d.modif.filter((x) => !planAuditRecent(avant, x.apres.id, uid)).forEach((x) => audit.push({ uid, action: 'modification', type: k, cibleId: x.apres.id, resume: `Plan des lieux « ${x.apres.nom} »` })); d.suppr.forEach((x) => audit.push({ uid, action: 'suppression', type: k, cibleId: x.id, resume: `Plan des lieux « ${x.nom} »` })); continue;
    }
    if (k === 'docs') {
      const d = diffParId(avant.docs, apres.docs);
      const modDoc = (x) => (x.cible && x.cible.type === 'titre' ? 'registres' : x.cible && x.cible.type === 'chantierMise' ? 'mise' : x.cible && (x.cible.type === 'arrivage' || x.cible.type === 'produit') ? 'intrants' : x.cible && (x.cible.type === 'equipement' || x.cible.type === 'produitMaintenance') ? 'equipements' : x.cible && x.cible.type === 'contenant' ? 'cuverie' : x.cible && x.cible.type === 'planImpression' ? 'hygiene' : x.cible && x.cible.type === 'planCuverie' ? 'cuverie' : x.cible && x.cible.type === 'planLieux' ? (['params', 'cuverie', 'hygiene'].find((y) => ecr(y)) || 'cuverie') : x.cible && (x.cible.type === 'produitHygiene' || x.cible.type === 'maintenance' || x.cible.type === 'receptionHygiene') ? (ecr('hygiene') || !ecr('equipements') ? 'hygiene' : 'equipements') : x.cible && x.cible.type === 'bareme' ? 'params' : x.cible && x.cible.type === 'bulletin' ? 'analyses' : x.cible && x.cible.type === 'prev' ? 'previsions' : x.cible && x.cible.type === 'chantier' ? 'tirage' : x.cible && x.cible.type === 'fournisseurDoc' ? fdModule(((apres.fournisseursDocs || []).find((y) => y && y.id === x.cible.id) || (avant.fournisseursDocs || []).find((y) => y && y.id === x.cible.id) || {}).domaine) : (() => { const o = (apres.ops || []).find((y) => y.id === (x.cible || {}).id) || (avant.ops || []).find((y) => y.id === (x.cible || {}).id); return o ? moduleDeType(o.type, o) : 'ops'; })());
      if (opsCh) { if (d.suppr.length && !sp('supprimer') && d.suppr.some((x) => !(x.cible && x.cible.type === 'op' && !(apres.ops || []).some((o) => o.id === x.cible.id)))) return refus(`le profil ${nomP} ne permet pas de retirer un document`); }
      else {
        for (const x of [...d.cree, ...d.modif.flatMap((y) => [y.avant, y.apres])]) { const m = modDoc(x); if (!(ecr(m) || (!['intrants', 'hygiene', 'equipements', 'cuverie', 'registres'].includes(m) && ecr('ops')))) return refus(`le profil ${nomP} ne permet pas de joindre un document dans « ${nomMod(m)} »`); }
        if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de retirer un document`);
      }
      d.cree.forEach((x) => audit.push({ uid, action: 'creation', type: 'document', cibleId: x.id, resume: `Document « ${x.nom} »` })); d.modif.filter((y) => (y.avant.titre || '') !== (y.apres.titre || '')).forEach((y) => audit.push({ uid, action: 'modification', type: 'document', cibleId: y.apres.id, resume: `Document renommé : « ${y.avant.titre || y.avant.nom} » → « ${y.apres.titre || y.apres.nom} »` })); d.suppr.forEach((x) => audit.push({ uid, action: 'suppression', type: 'document', cibleId: x.id, resume: `Document « ${x.nom} »` }));
      continue;
    }
    if (k === 'gardeJournal') { // journal de sécurité des importations (0.27.0-alpha.1) : les entrées s'y ajoutent d'office ; le vider demande le droit de gérer les utilisateurs
      const d = diffParId(avant.gardeJournal, apres.gardeJournal); if ((d.suppr.length || d.modif.length) && !sp('utilisateurs')) return refus(`le profil ${nomP} ne permet pas de vider le journal de sécurité`);
      if (d.suppr.length) audit.push({ uid, action: 'suppression', type: 'gardeJournal', resume: `Journal de sécurité vidé (${d.suppr.length} entrée(s))` }); continue;
    }
    if (k === 'degustations') { // 0.119.0-alpha.1 : séance créée ou supprimée par qui peut l'animer ; un dégustateur ne change que sa fiche
      const r = degGardeRefus(avant, apres, uid, sp('supprimer')); if (r) return refus(r);
      const d = diffParId(avant.degustations, apres.degustations); if (d.cree.length) audit.push({ uid, action: 'creation', type: k, resume: `${GARDE_NOMS[k]} : ${d.cree.length} ajout(s)` }); if (d.modif.length) audit.push({ uid, action: 'modification', type: k, resume: `${GARDE_NOMS[k]} : ${d.modif.length} modification(s)` }); if (d.suppr.length) audit.push({ uid, action: 'suppression', type: k, resume: `${GARDE_NOMS[k]} : ${d.suppr.length} suppression(s)` });
      continue;
    }
    if (k === 'fichesDegustation') { // 0.122.0-alpha.1 : fiches de dégustation de l'exploitation : qui peut créer et animer une séance
      const d = diffParId(avant[k], apres[k]); if (!d.cree.length && !d.suppr.length && !d.modif.length) continue;
      if (!ecr('degustation') || !(typeof dgDroit !== 'function' || dgDroit(avant, uid, 'animer'))) return refus(`le profil ${nomP} ne permet pas de modifier les fiches de dégustation`);
      if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer (${GARDE_NOMS[k]})`);
      if (d.cree.length) audit.push({ uid, action: 'creation', type: k, resume: `${GARDE_NOMS[k]} : ${d.cree.length} ajout(s)` }); if (d.modif.length) audit.push({ uid, action: 'modification', type: k, resume: `${GARDE_NOMS[k]} : ${d.modif.length} modification(s)` }); if (d.suppr.length) audit.push({ uid, action: 'suppression', type: k, resume: `${GARDE_NOMS[k]} : ${d.suppr.length} suppression(s)` });
      continue;
    }
    if ((k === 'analyses' || k === 'echantillons') && typeof essaiCible === 'function') { // 0.121.0-alpha.1 : analyses et échantillons d'un essai (assemblage fictif, essai de dosage) : droit de la Dégustation ou des Analyses
      const d = diffParId(avant[k], apres[k]); const tous = [...d.cree, ...d.suppr, ...d.modif.flatMap((x) => [x.avant, x.apres])];
      if (tous.length && tous.every((x) => essaiCible(x))) {
        if (!ecr('degustation') && !ecr('analyses')) return refus(`le profil ${nomP} ne permet pas de saisir les analyses des essais`);
        if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer (${GARDE_NOMS[k] || k})`);
        if (d.cree.length) audit.push({ uid, action: 'creation', type: k, resume: `${GARDE_NOMS[k] || k} : ${d.cree.length} ajout(s)` }); if (d.modif.length) audit.push({ uid, action: 'modification', type: k, resume: `${GARDE_NOMS[k] || k} : ${d.modif.length} modification(s)` }); if (d.suppr.length) audit.push({ uid, action: 'suppression', type: k, resume: `${GARDE_NOMS[k] || k} : ${d.suppr.length} suppression(s)` });
        continue;
      }
    }
    if ((k === 'comptesMouvements' || k === 'comptesAttributions') && (opsCh || avant.habillages !== apres.habillages)) { // 0.138.0-alpha.1 : mouvements et lots attribués créés par une opération ou une mise en carton : droit de cette saisie
      const d = diffParId(avant[k], apres[k]); const tous = [...d.cree, ...d.suppr, ...d.modif.flatMap((x) => [x.avant, x.apres])];
      // 0.177.0-alpha.1 : aussi un mouvement relié après coup (il suit la saisie, ou s'en délie quand elle est supprimée)
      const suit = (x) => !!(x && ((x.lie && x.lie.id) || (x.apresCoup && x.apresCoup.id)));
      if (tous.length && d.cree.every(suit) && d.suppr.every(suit) && d.modif.every((x) => suit(x.avant) && (suit(x.apres) || (x.avant.apresCoup && x.avant.apresCoup.saisi)))) continue;
    }
    if (k === 'fournisseursDocs') { // 0.147.0-alpha.1 : documents des fournisseurs — droit du module de la liste (intrants, hygiène, équipements)
      const d = diffParId(avant[k], apres[k]);
      for (const x of [...d.cree, ...d.suppr, ...d.modif.flatMap((y) => [y.avant, y.apres])]) { const mm = fdModule(x && x.domaine); if (!(ecr(mm) || (mm === 'equipements' && ecr('hygiene')) || (mm === 'pressoir' && (ecr('ops') || ecr('params'))))) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod(mm)} »`); }
      if (d.suppr.length && !sp('supprimer')) return refus(`le profil ${nomP} ne permet pas de supprimer (${GARDE_NOMS[k]})`);
      if (d.cree.length) audit.push({ uid, action: 'creation', type: k, resume: `${GARDE_NOMS[k]} : ${d.cree.length} ajout(s)` }); if (d.modif.length) audit.push({ uid, action: 'modification', type: k, resume: `${GARDE_NOMS[k]} : ${d.modif.length} modification(s)` }); if (d.suppr.length) audit.push({ uid, action: 'suppression', type: k, resume: `${GARDE_NOMS[k]} : ${d.suppr.length} suppression(s)` });
      continue;
    }
    if (k === 'journeeEcartes') { // 0.178.0-alpha.1 : ligne vue, écartée ou remise dans « Ma journée » — droit d'écriture du module de la ligne ; remettre n'est pas supprimer une donnée
      const d = diffParId(avant[k], apres[k]); if (!d.n) continue;
      for (const x of [...d.cree, ...d.suppr, ...d.modif.map((y) => y.apres)]) { const M = journeeCleModules(x && x.id); if (!M.some(ecr)) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod(M[0])} »`); }
      audit.push({ uid, action: 'modification', type: k, resume: `${GARDE_NOMS[k]} : ${d.n} ligne(s)` });
      continue;
    }
    const m = GARDE_CLES[k];
    if (m) {
      // conséquences d'une opération (lots créés, alertes recalculées, opération à réaliser validée…) : couvertes par le droit sur l'opération
      if (opsCh && ['lots', 'lotsFinis', 'previsions', 'journalPressoir'].includes(k)) continue;
      if (k === 'alertes') {
        const d = diffParId(avant.alertes, apres.alertes); const decide = d.modif.some((x) => x.avant.statut !== x.apres.statut);
        if (decide && !(sp('declasser') && ecr('declass'))) return refus(`le profil ${nomP} ne permet pas de décider des déclassements`);
        if (!opsCh && !decide && !ecr('declass')) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod('declass')} »`);
        if (decide) d.modif.filter((x) => x.avant.statut !== x.apres.statut).forEach((x) => audit.push({ uid, action: 'modification', type: 'alerte', cibleId: x.apres.id, resume: `Déclassement ${x.apres.statut === 'valide' ? 'validé' : x.apres.statut === 'refuse' ? 'refusé' : x.apres.statut}` }));
        continue;
      }
      const d = Array.isArray(apres[k]) ? diffParId(avant[k], apres[k], k === 'previsions' ? ['ficheOrdre'] : null, SYNC_CLES[k]) : null;
      if (d && !d.n && k === 'previsions') continue; // seulement le n° d'une fiche imprimée
      // 0.198.0-alpha.1 (audit S-01, S-12) : contenu changé sans différence par élément (ordre, élément sans identifiant) → le droit du module est exigé aussi
      if (k === 'regles' && !ecr(m) && ecr('params') && ch.includes('lists')) { audit.push({ uid, action: 'modification', type: k, resume: 'Règles des intrants : suivent la liste des revendications' }); continue; }
      if (!(ecr(m) || (['planMaintenance', 'maintenance'].includes(k) && ecr('equipements')) || (['compteursReleves', 'reglesMaintenance'].includes(k) && ecr('hygiene')) || (k === 'fournisseursMaintenance' && ecr('hygiene')) || (k === 'habillages' && ecr('mise')) || (['lotsFinis', 'habillages'].includes(k) && (ecr('cave') || ecr('mise')) && flaconsRangSeul(avant[k], apres[k]) /* 0.181.0-alpha.1 : rangement des flacons finis */))) return refus(`le profil ${nomP} ne permet pas de saisir dans « ${nomMod(m)} »`);
      if (d && d.suppr.length && !sp('supprimer') && !['conformiteEcarts', 'hygieneAcquits'].includes(k) /* 0.142.0-alpha.1 : remettre une alerte écartée (0.178 : une tâche clôturée) n'est pas supprimer une donnée */) return refus(`le profil ${nomP} ne permet pas de supprimer (${GARDE_NOMS[k]})`);
      if (d) { if (d.cree.length) audit.push({ uid, action: 'creation', type: k, resume: `${GARDE_NOMS[k]} : ${d.cree.length} ajout(s)` }); if (d.modif.length) audit.push({ uid, action: 'modification', type: k, resume: `${GARDE_NOMS[k]} : ${d.modif.length} modification(s)` }); if (d.suppr.length) audit.push({ uid, action: 'suppression', type: k, resume: `${GARDE_NOMS[k]} : ${d.suppr.length} suppression(s)` }); }
      continue;
    }
    // autre donnée (version future, réglage inconnu) : réservée aux paramètres
    if (!ecr('params')) return refus(`le profil ${nomP} ne permet pas de modifier ces données`);
  }
  return { ok: true, audit, marques };
}
// après une action permise : qui a saisi / corrigé chaque opération, et entrées du journal
function gardeAppliquer(db, g, uid) {
  if (!g || !g.ok) return; const now = new Date().toISOString();
  (g.marques.cree || []).forEach((id) => { const o = db.ops.find((x) => x.id === id); if (o) { o.saisiPar = o.saisiPar || uid; o.saisiLe = o.saisiLe || now; } });
  (g.marques.modif || []).forEach((id) => { const o = db.ops.find((x) => x.id === id); if (o) { o.modifiePar = uid; o.modifieLe = now; } });
  if (g.audit.length) auditAjouter(db, g.audit.map((x) => ({ ...x, date: now })));
}
