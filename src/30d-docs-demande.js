/* ============ DOCUMENTS JOINTS : CAUSE EXACTE D'UN ENREGISTREMENT REFUSÉ · DOCUMENTS « À LA DEMANDE » (0.100.0-alpha.1) ============
   Demande de l'exploitation (11/12/2026) : « lorsque j'ai ajouté des PDF, l'application a dit qu'il n'y avait pas assez d'espace
   (c'était en synchronisation Google Drive) : trouver une solution ». Le message vu — « Impossible d'enregistrer les fichiers dans ce
   navigateur (stockage indisponible ou plein) » — s'affichait pour TOUTE erreur d'écriture d'un document (connexion au rangement du
   navigateur rompue, fichier devenu illisible, coffre fermé…), sur un ordinateur où la place ne manque presque jamais.
   Choix validés : « libération automatique + bouton », « FDS en vigueur + épingle ».
   1. Cause exacte : docErreurCause(e) → quota | connexion | lecture | coffre | indisponible | autre, et son message (docErreurMessage).
   2. Documents « à la demande » : quand un dossier (Google Drive, OneDrive, Dropbox, dossier de l'ordinateur ou du réseau) est relié, la
      copie locale d'un document DÉJÀ ENVOYÉ dans ce dossier peut être libérée ; le document reste listé et se télécharge à l'ouverture.
      Jamais libérés : les FDS en vigueur (sécurité au poste), les documents épinglés « garder ici », les documents pas encore envoyés.
      Ordre : versions archivées d'abord, puis les documents jamais ouverts (les plus anciens), puis les moins récemment ouverts.
   Rien dans la base : les copies libérées sont notées dans l'état de la synchronisation de l'appareil (docsLiberes), les épingles et les
   dernières ouvertures dans une clé de l'appareil (DOCS_APPAREIL_CLE). */
const DOC_CAUSES = ['quota', 'connexion', 'lecture', 'coffre', 'indisponible', 'autre'];
const DOCS_APPAREIL_CLE = 'oenotrack-docs-appareil'; // { gardes: { [id]: 1 }, ouverts: { [id]: date ISO } } — épingles et dernières ouvertures de cet appareil
const DOCS_OUVERTS_MAX = 2000; // dernières ouvertures gardées
const DOCS_LIBERER_CIBLE_PCT = 60; // libération automatique : jusqu'à revenir sous cette part de l'espace accordé
const DOCS_LIBERER_MARGE = 5 * 1024 * 1024; // marge libérée en plus de la taille du document refusé
const DOC_DISTANT_CACHE_MAX = 64 * 1024 * 1024; // documents libérés relus pendant la session, gardés en mémoire (octets)

// cause d'un enregistrement (ou d'une lecture) refusé, d'après l'erreur du navigateur
function docErreurCause(e) {
  if (!e) return 'autre'; if (e.coffre) return 'coffre';
  const nom = String(e.name || ''); const msg = String(e.message || (typeof e === 'string' ? e : ''));
  if (nom === 'QuotaExceededError' || /quota|espace insuffisant|not enough (?:space|storage)|disk (?:is )?full|no space left/i.test(msg)) return 'quota';
  if (nom === 'NotReadableError' || (nom === 'NotFoundError' && /file|fichier|directory|entry/i.test(msg)) || /could not be read|permission problems that have occurred/i.test(msg)) return 'lecture';
  if (nom === 'SecurityError' || /indexeddb indisponible|indexeddb is not available|access is denied/i.test(msg)) return 'indisponible';
  if (['InvalidStateError', 'TransactionInactiveError', 'AbortError', 'UnknownError', 'NotFoundError', 'VersionError', 'TimeoutError'].includes(nom) || /connection is closing|database connection|backing store|connection to indexed database|écriture interrompue/i.test(msg)) return 'connexion';
  if (nom === 'OperationError' || /coffre/i.test(msg)) return 'coffre';
  return 'autre';
}
// détail technique court (jamais un nom de fichier ni une donnée) pour l'enregistreur de stabilité et le message « autre »
function docErreurDetail(e) {
  const nom = String((e && e.name) || '').slice(0, 40); const msg = String((e && e.message) || (typeof e === 'string' ? e : '') || '').replace(/\s+/g, ' ').slice(0, 120);
  return [nom, msg].filter(Boolean).join(' : ') || 'erreur inconnue';
}
const docTaille = (n) => { const x = Math.max(0, Number(n) || 0); return !x ? '0 Ko' : x >= 1073741824 ? `${fmt(x / 1073741824, 1)} Go` : x >= 1048576 ? `${fmt(x / 1048576, 1)} Mo` : `${fmt(Math.max(1, x / 1024))} Ko`; };
// message montré à la personne : o = { nom, usage, quota, detail } — la place n'est citée que quand c'est vraiment elle qui manque
function docErreurMessage(cause, o) {
  o = o || {}; const nom = String(o.nom || 'le document');
  if (cause === 'quota') return hasNum(o.usage) && hasNum(o.quota) && num(o.quota) > 0
    ? `Plus assez de place sur cet appareil pour enregistrer « ${nom} » (${docTaille(o.usage)} utilisés sur ${docTaille(o.quota)} accordés par le navigateur). Libérez de la place : Paramètres › Sauvegarde & Drive › Documents joints.`
    : `Plus assez de place sur cet appareil pour enregistrer « ${nom} ». Libérez de la place : Paramètres › Sauvegarde & Drive › Documents joints.`;
  if (cause === 'connexion') return `Le rangement des documents de ce navigateur n’a pas répondu (ce n’est pas un manque de place) : « ${nom} » n’est pas joint. Rechargez la page, puis joignez-le de nouveau.`;
  if (cause === 'lecture') return `« ${nom} » n’a pas pu être lu : le fichier a été déplacé ou modifié, ou il n’est pas vraiment présent sur cet ordinateur (fichier d’un Drive resté « en ligne seulement »). Copiez-le sur l’ordinateur, puis joignez-le de nouveau.`;
  if (cause === 'coffre') return `Le coffre de cet appareil est fermé : « ${nom} » n’a pas pu être chiffré. Rechargez la page, ouvrez le coffre, puis joignez-le de nouveau.`;
  if (cause === 'indisponible') return `Ce navigateur n’enregistre pas les documents (navigation privée, ou stockage bloqué pour ce site) : « ${nom} » n’est pas joint.`;
  return `« ${nom} » n’a pas pu être enregistré dans ce navigateur (${String(o.detail || 'erreur inconnue')}).`;
}

/* ---------- épingles et dernières ouvertures de l'appareil ---------- */
function docsAppareilNorm(o, db) {
  const ids = db ? new Set((db.docs || []).map((d) => d.id)) : null; const ok = (k) => typeof k === 'string' && k && k.length <= 80 && (!ids || ids.has(k));
  const gardes = {}; Object.keys((o && o.gardes) || {}).forEach((k) => { if (ok(k) && o.gardes[k]) gardes[k] = 1; });
  let L = Object.keys((o && o.ouverts) || {}).filter((k) => ok(k) && typeof o.ouverts[k] === 'string').map((k) => [k, o.ouverts[k].slice(0, 30)]);
  if (L.length > DOCS_OUVERTS_MAX) L = L.sort((a, b) => b[1].localeCompare(a[1])).slice(0, DOCS_OUVERTS_MAX);
  return { gardes, ouverts: Object.fromEntries(L) };
}
function docsAppareilEpingler(o, id, on) { const n = docsAppareilNorm(o); if (on) n.gardes[String(id)] = 1; else delete n.gardes[String(id)]; return n; }
function docsAppareilOuvert(o, id, le) { const n = docsAppareilNorm(o); n.ouverts[String(id)] = String(le || new Date().toISOString()); return docsAppareilNorm(n); }
// copies libérées : seulement des documents encore cités par la base et absents de l'appareil
function docsLiberesNettoyer(liberes, db, locaux) {
  const ids = new Set((db && db.docs ? db.docs : []).map((d) => d.id)); const la = locaux instanceof Set ? locaux : new Set(locaux || []); const out = {};
  Object.keys(liberes || {}).forEach((k) => { if (ids.has(k) && !la.has(k)) out[k] = typeof liberes[k] === 'string' ? liberes[k] : ''; });
  return out;
}

/* ---------- état des documents sur cet appareil ----------
   a = { locaux: [ids] | Set (présents dans le navigateur), distants: { [id]: référence dans le dossier relié }, liberes: { [id]: date },
         gardes: { [id]: 1 }, ouverts: { [id]: date } } */
const docFdsEnVigueur = (d) => !!d && d.cat === 'fds' && !d.archive;
function docsDemandeLignes(db, a) {
  a = a || {}; const la = a.locaux instanceof Set ? a.locaux : new Set(a.locaux || []); const dist = a.distants || {}; const lib = a.liberes || {}; const gar = a.gardes || {}; const ouv = a.ouverts || {};
  return ((db && db.docs) || []).filter((d) => d && d.id).map((d) => {
    const local = la.has(d.id); const distant = !!dist[d.id]; const epingle = !!gar[d.id]; const fds = docFdsEnVigueur(d);
    const protege = fds ? 'fds' : epingle ? 'epingle' : !distant ? 'pas_envoye' : '';
    return { id: d.id, nom: d.nom || '', taille: Math.max(0, num(d.taille)), cat: d.cat || '', archive: d.archive ? String(d.archive) : '', date: String(d.date || ''), ouvertLe: String(ouv[d.id] || ''),
      local, distant, epingle, fds, etat: local ? 'local' : lib[d.id] ? 'libere' : 'absent', protege, liberable: local && !protege };
  });
}
// ordre de libération : versions archivées (les plus anciennes), puis jamais ouverts (les plus anciens), puis les moins récemment ouverts
function docsLiberables(db, a) {
  const rang = (x) => (x.archive ? 0 : x.ouvertLe ? 2 : 1); const cle = (x) => (x.archive ? x.archive : x.ouvertLe || x.date);
  return docsDemandeLignes(db, a).filter((x) => x.liberable).sort((x, y) => rang(x) - rang(y) || cle(x).localeCompare(cle(y)) || x.id.localeCompare(y.id));
}
// documents à libérer pour gagner au moins « octets » (absent ou nul : tout ce qui peut l'être) ; quoi = 'archives' : versions archivées seulement
function docsALiberer(db, a, octets, quoi) {
  let L = docsLiberables(db, a); if (quoi === 'archives') L = L.filter((x) => x.archive);
  if (!hasNum(octets) || num(octets) <= 0) return L; const out = []; let s = 0;
  for (const x of L) { if (s >= num(octets)) break; out.push(x); s += x.taille; }
  return out;
}
// ce qui occupe l'appareil, et ce qui peut être libéré
function docsOccupation(db, a) {
  const L = docsDemandeLignes(db, a); const bloc = (f) => { const X = L.filter(f); return { n: X.length, octets: X.reduce((s, x) => s + x.taille, 0) }; };
  return { tous: bloc(() => true), locaux: bloc((x) => x.local), liberes: bloc((x) => x.etat === 'libere'), absents: bloc((x) => x.etat === 'absent'), liberables: bloc((x) => x.liberable),
    archives: bloc((x) => x.liberable && !!x.archive), fds: bloc((x) => x.local && x.fds), epingles: bloc((x) => x.epingle && !x.fds), nonEnvoyes: bloc((x) => x.local && !x.distant && !x.fds && !x.epingle) };
}
// octets à libérer pour revenir sous la part visée de l'espace accordé (plus = taille de ce qu'on veut encore écrire)
function docsLibererBesoin(o, plus) {
  const usage = Number(o && o.usage); const quota = Number(o && o.quota); if (!isFinite(usage) || !isFinite(quota) || quota <= 0) return 0;
  return Math.max(0, Math.ceil(usage + Math.max(0, Number(plus) || 0) - (quota * DOCS_LIBERER_CIBLE_PCT) / 100));
}
// phrases de l'interface (une par cas : traduites telles quelles ou par motif)
function docsDemandeResume(oc, lie) {
  const out = [`${oc.locaux.n} document(s) sur cet appareil (${docTaille(oc.locaux.octets)})`];
  if (oc.liberes.n) out.push(`${oc.liberes.n} document(s) gardé(s) seulement dans le dossier relié (${docTaille(oc.liberes.octets)})`);
  if (lie && oc.fds.n) out.push(`${oc.fds.n} FDS en vigueur toujours gardée(s) sur cet appareil`);
  if (lie && oc.epingles.n) out.push(`${oc.epingles.n} document(s) épinglé(s) « Garder ici »`);
  if (lie && oc.nonEnvoyes.n) out.push(`${oc.nonEnvoyes.n} document(s) pas encore envoyé(s) dans le dossier`);
  return out;
}

/* ---------- 0.184.0-alpha.1 : documents désarmés à renvoyer dans le dossier relié ----------
   La garde des importations remplace la copie de l'appareil d'un PDF à contenu actif par sa copie désarmée ; le dossier relié gardait
   l'original. L'appareil note ici ces documents (clé du navigateur, jamais dans la base) ; la synchronisation suivante réécrit le fichier du
   dossier à la même place, puis les oublie. Un document gardé, déjà propre, n'est jamais renvoyé. */
const DOCS_DESARMES_CLE = 'oenotrack-docs-desarmes'; const DOCS_DESARMES_MAX = 2000;
const docsDesarmesNorm = (x) => [...new Set((Array.isArray(x) ? x : []).filter((i) => (typeof i === 'string' || typeof i === 'number') && String(i)).map(String))].slice(-DOCS_DESARMES_MAX);
const docsDesarmesPlus = (L, ids) => docsDesarmesNorm([...docsDesarmesNorm(L), ...(ids || [])]);
const docsDesarmesMoins = (L, ids) => { const S = new Set((ids || []).map(String)); return docsDesarmesNorm(L).filter((i) => !S.has(i)); };

/* ---------- 0.197.0-alpha.1 : place réelle des autres données gardées sur l'appareil ----------
   L'espace annoncé par le navigateur est une estimation d'ensemble. Ici, à la demande, chaque réserve est mesurée : fichiers de
   l'application gardés pour le hors-ligne (Cache Storage), communes du cadastre (IndexedDB oenotrack-carto), points de restauration et
   copies de synchronisation. m = { application: { n, octets }, cadastre, restauration } ; n = nombre de fichiers, de communes, de copies. */
const CACHES_LIGNES = [['application', 'Application (hors ligne)', 'fichier(s)'], ['cadastre', 'Cadastre et aires', 'commune(s)'], ['textes', 'Texte des documents (recherche)', 'document(s)'], ['restauration', 'Points de restauration et copies de synchronisation', 'copie(s)']];
// octets d'une valeur gardée : fichier binaire, texte (UTF-8), ou objet écrit en JSON
function octetsDe(v) {
  if (v == null) return 0; if (typeof v === 'number' || typeof v === 'boolean') return 8;
  if (typeof v === 'object' && Number.isFinite(v.size) && typeof v.slice === 'function') return v.size; if (typeof v === 'object' && Number.isFinite(v.byteLength)) return v.byteLength;
  let t = ''; try { t = typeof v === 'string' ? v : JSON.stringify(v) || ''; } catch (e) { return 0; }
  let n = 0; for (let i = 0; i < t.length; i += 1) { const c = t.charCodeAt(i); n += c < 128 ? 1 : c < 2048 ? 2 : c >= 0xd800 && c < 0xdc00 ? 1 : 3; } return n;
}
function cachesLignes(m) { return CACHES_LIGNES.filter(([id]) => m && m[id]).map(([id, label, u]) => ({ id, label, n: num(m[id].n), octets: num(m[id].octets), texte: `${docTaille(m[id].octets)} · ${fmt(num(m[id].n))} ${u}` })); }
const cachesTotal = (m) => CACHES_LIGNES.reduce((s, [id]) => s + num(m && m[id] && m[id].octets), 0);
