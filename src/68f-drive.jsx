/* ============ DRIVE : synchronisation du fichier Œnotrack par glisser-déposer ============ */
// Le fichier Œnotrack (base + documents) vit dans le Drive choisi. Le déposer sur Œnotrack (ou le copier puis Ctrl + V)
// réunit les modifications des deux côtés (fusion à trois voies, voir 32-sync.js). Si le navigateur le permet (Chrome, Edge
// sur ordinateur), Œnotrack garde le lien vers le fichier et le met ensuite à jour tout seul ; sinon « Envoyer vers le Drive ».
const SYNC_KEY = 'oenotrack-sync'; const APPAREIL_KEY = 'oenotrack-appareil';
// 0.94.0-alpha.1 : SYNC_DB, sdb et sdbRun sont dans le moteur (32d-sync-idb.js) — le connecteur des dossiers (34-cloud-fournisseurs.js) s'en sert
// versions communes (instantanés) : les 8 dernières, pour retrouver l'ancêtre commun d'un fichier reçu
async function snapEcrire(id, db) {
  try {
    const texte = await coffreTexteChiffrer(JSON.stringify(db)); // 0.38.0-alpha.1 : chiffré par le coffre de l'appareil
    await sdbRun('instantanes', 'readwrite', (s) => s.put({ id, date: new Date().toISOString(), db: texte }, id));
    // 0.85.0-alpha.1 (audit de stabilité) : élagage sans charger toutes les copies chiffrées de la base d'un coup (getAll) — compte d'abord,
    // puis lecture une à une (seulement l'identifiant et la date gardés)
    const n = (await sdbRun('instantanes', 'readonly', (s) => s.count())) || 0; if (n <= 8) return;
    const dates = await sdb().then((d) => new Promise((res, rej) => { const L = []; const tx = d.transaction('instantanes', 'readonly'); const q = tx.objectStore('instantanes').openCursor();
      q.onsuccess = () => { const c = q.result; if (c) { L.push({ id: c.key, date: (c.value && c.value.date) || '' }); c.continue(); } else res(L); }; q.onerror = () => rej(q.error); }));
    for (const x of dates.sort((a, b) => (a.date < b.date ? 1 : -1)).slice(8)) await sdbRun('instantanes', 'readwrite', (s) => s.delete(x.id));
  } catch (e) { /* stockage indisponible : la prochaine synchronisation se fera sans version commune */ }
}
const snapLire = async (id) => { try { const x = await sdbRun('instantanes', 'readonly', (s) => s.get(id)); return x ? JSON.parse(await coffreTexteDechiffrer(x.db)) : null; } catch (e) { return null; } };
// 0.58.0-alpha.2 (audit A23) : entrées du journal des conflits au-delà de la limite (200 entrées, 500 Ko) rangées sur cet appareil, chiffrées par
// le coffre (magasin « lien », clé journalConflits : les versions antérieures ne lisent que la clé « fichier ») — jamais perdues
const SYNC_ARCHIVE_CLE = 'journalConflits';
async function syncConflitsArchiveLire() { try { const x = await sdbRun('lien', 'readonly', (s) => s.get(SYNC_ARCHIVE_CLE)); return x && x.texte ? JSON.parse(await coffreTexteDechiffrer(x.texte)) : []; } catch (e) { return []; } }
async function syncConflitsArchiver(liste) {
  if (!Array.isArray(liste) || !liste.length) return 0;
  try {
    const prec = await syncConflitsArchiveLire(); const vus = new Set(prec.map(syncConflitCle)); const tout = [...prec, ...liste.filter((c) => c && !vus.has(syncConflitCle(c)))];
    const texte = await coffreTexteChiffrer(JSON.stringify(tout)); await sdbRun('lien', 'readwrite', (s) => s.put({ le: new Date().toISOString(), n: tout.length, texte }, SYNC_ARCHIVE_CLE)); return liste.length;
  } catch (e) { return 0; }
}
const lienLire = async () => { try { return (await sdbRun('lien', 'readonly', (s) => s.get('fichier'))) || null; } catch (e) { return null; } };
const lienEcrire = async (h) => { try { await sdbRun('lien', 'readwrite', (s) => (h ? s.put(h, 'fichier') : s.delete('fichier'))); return true; } catch (e) { return false; } };
// identité de cet appareil : marque des identifiants (« op124-k7f ») et nom affiché dans le fichier
const appareilNomDefaut = () => { const u = (window.navigator && navigator.userAgent) || ''; const os = /iPad/.test(u) ? 'iPad' : /iPhone/.test(u) ? 'iPhone' : /Android/.test(u) ? 'Android' : /Mac OS X/.test(u) ? 'Mac' : /Windows/.test(u) ? 'PC Windows' : /Linux/.test(u) ? 'PC Linux' : 'Appareil'; const nv = /Edg\//.test(u) ? 'Edge' : /Chrome\//.test(u) ? 'Chrome' : /Firefox\//.test(u) ? 'Firefox' : /Safari\//.test(u) ? 'Safari' : ''; return `${os}${nv ? ` · ${nv}` : ''}`; };
function appareilInfo() {
  let a = null; try { a = JSON.parse(window.localStorage.getItem(APPAREIL_KEY) || 'null'); } catch (e) { a = null; }
  if (!a || !a.tag) { a = { tag: Math.random().toString(36).slice(2, 5).padEnd(3, '0'), nom: appareilNomDefaut() }; try { window.localStorage.setItem(APPAREIL_KEY, JSON.stringify(a)); } catch (e) { /* ignoré */ } }
  return a;
}
try { NID_SUFFIXE = `-${appareilInfo().tag}`; } catch (e) { /* ignoré */ }
const etatLire = () => { try { return JSON.parse(window.localStorage.getItem(SYNC_KEY) || 'null') || {}; } catch (e) { return {}; } };
const etatEcrire = (x) => { try { window.localStorage.setItem(SYNC_KEY, JSON.stringify(x)); } catch (e) { /* ignoré */ } };
const nowISO = () => new Date().toISOString();
// empreinte de la base affichée (0.38.0-alpha.3) : calculée une fois par état, partagée par la synchronisation par fichier et le cloud
// (la base de l'interface n'est jamais modifiée en place : chaque modification en fait une copie)
const _empUI = { db: null, e: '' };
const empreinteUI = (db) => { if (_empUI.db !== db) { _empUI.db = db; _empUI.e = syncEmpreinte(db); } return _empUI.e; };
const nouvelIdSync = () => `s${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
const fmtQuand = (iso) => { if (!iso) return ''; const d = new Date(iso); if (isNaN(d)) return ''; return `${d.toLocaleDateString('fr-FR')} à ${d.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}`; };
const nomFichierSync = (db) => `Oenotrack-${(norm((db.entreprise && db.entreprise.nom) || db.settings.domaine || 'exploitation').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'exploitation').slice(0, 40)}.json`;
// 0.82.0-alpha.1 : appareil « vierge » = jeu d'exemple (même retouché) ou aucune donnée de l'exploitation (baseVierge, 30b) — avant : sans
// contenant, lot ni opération, si bien que des parcelles ou des analyses saisies seules pouvaient être remplacées sans question
const baseVide = (db) => baseVierge(db);
// 0.38.0-alpha.3 : encodage reconnu (UTF-8, UTF-16, Windows-1252), voir texteDeOctets
const lectureFichier = async (f) => { if (f && typeof f.arrayBuffer === 'function') return texteDeOctets(new Uint8Array(await f.arrayBuffer())); return typeof f.text === 'function' ? f.text() : new Promise((res, rej) => { const rd = new FileReader(); rd.onload = () => res(String(rd.result)); rd.onerror = () => rej(rd.error); rd.readAsText(f); }); };

function useDriveSync({ db, dbRef, applyDb, toast, uidRef }) {
  const [etat, setEtat0] = useState(etatLire); const etatRef = useRef(etat);
  const setEtat = useCallback((p) => { const n = typeof p === 'function' ? p(etatRef.current) : { ...etatRef.current, ...p }; etatRef.current = n; etatEcrire(n); setEtat0(n); }, []);
  const [lien, setLien0] = useState(null); const lienRef = useRef(null); const setLien = useCallback((l) => { lienRef.current = l; setLien0(l); }, []);
  const [survol, setSurvol] = useState(false); const [rapport, setRapport] = useState(null); const [occupe, setOccupe] = useState('');
  const busy = useRef(false); const empreinte = useMemo(() => (etat.fichierNom ? empreinteUI(db) : ''), [db, etat.fichierNom]); // 0.58.0-alpha.2 : seulement avec un fichier relié
  const [appareil, setAppareil] = useState(appareilInfo);
  const marquer = () => { const d0 = dbRef.current; if (d0.meta.derniereSync !== todayISO()) applyDb({ ...d0, meta: { ...d0.meta, derniereSync: todayISO() } }); };

  const analyser = async (text0, fichier) => {
    const text = await sauvTexteEntree(text0, true, dbRef.current); // fichier chiffré (0.29.0-alpha.1) : clé de l'appareil, sinon mot de passe demandé ; 0.58.0-alpha.2 : en clair refusé si le chiffrement de l'équipe est actif
    const s = lireSauvegarde(text); if (s.kind === 'documents') return { s };
    const sync = (s.head && s.head.sync) || null; const idF = sync && sync.id ? String(sync.id) : `f${hash36(text)}`;
    const chaine = [idF, ...((sync && sync.ancetres) || [])].filter((x, i, a) => x && a.indexOf(x) === i);
    let base = null; for (const id of chaine) { base = await snapLire(id); if (base) break; } // dernière version commune connue
    // sans version commune : un appareil vide ou avec le jeu d'exemple prend la base du Drive ; sinon on réunit
    // 0.82.0-alpha.1 : aussi au premier contact (aucun fichier relié) quand l'appareil garde un instantané d'une synchronisation d'avant
    const L = dbRef.current; const vide = baseVide(L) && (!base || !etatRef.current.syncId);
    const protege = base ? syncBaseProtegee(base, L, s.db) : null; // 0.69.0-alpha.1 : base vide ou amputée → réunion sans suppression
    // 0.87.0-alpha.1 (audit F-C2) : sans version commune, le dernier instantané de cet appareil dit ce qui y a été supprimé depuis
    let baseLocale = null; if (!base && !protege && etatRef.current.syncId) { try { baseLocale = await snapLire(etatRef.current.syncId); } catch (er) { baseLocale = null; } }
    const fusion = vide ? null : syncFusion(protege ? null : base, L, s.db, { baseLocale });
    // 0.126.0-alpha.2 (choix validé « jamais réunir ») : le fichier porte le jeu d'exemple et pas cet appareil → ni repris ni réuni
    return { s, sync, idF, chaine, base: !!base, baseDb: protege ? null : base, baseLocale, L, vide, fusion, remote: s.db, fichier, protege, exempleFichier: syncExempleDossier(L, s.db) };
  };
  const ecrire = async (h, dbx) => {
    // 0.126.0-alpha.2 (choix validé « ne jamais l'envoyer ») : le jeu d'exemple n'est jamais écrit dans le fichier de synchronisation
    if (dbx && dbx.meta && dbx.meta.exemple) return;
    const e = etatRef.current; const id = nouvelIdSync(); const ap = appareilInfo();
    const anc = [e.syncId, ...(e.lignee || [])].filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 20);
    let S = syncSortie(dbx); // 0.58.0-alpha.2 : sans la liste d'attente ; changements de sécurité reçus et en attente renvoyés tels quels
    if (e.syncId) { let prev = null; try { prev = await snapLire(e.syncId); } catch (er) { prev = null; } S = syncMarquesSortie(prev, S, Date.now()); } // 0.87.0-alpha.1 (audit F-C2) : suppressions faites ici marquées
    const b = await buildSauvegarde(S, 'derniereSync', { sync: { id, ancetres: anc, appareil: ap.tag, appareilNom: ap.nom, ecritLe: nowISO() } });
    const texte = await sauvTexteSortie(dbx, b.text, true); // chiffré si le réglage commun l'exige
    const w = await h.createWritable(); await w.write(texte); await w.close();
    let lm = null; try { lm = (await h.getFile()).lastModified; } catch (er) { lm = Date.now(); }
    await snapEcrire(id, normalizeDb(clone(S)));
    setEtat({ fichierNom: h.name || e.fichierNom, syncId: id, lignee: anc, empreinteFichier: syncEmpreinte(S), fichierModifie: lm, derniereSync: nowISO(), derniereEcriture: nowISO(), appareilFichier: ap.nom, fichierEcritLe: nowISO(), suspendu: false, exportEnAttente: false, erreur: '' });
    marquer();
  };
  // applique une analyse : « fusion » (réunir), « remplacer » (prendre la base du Drive)
  const appliquerAnalyse = async (a, choix, h, lm) => {
    // d'abord les fichiers joints et la version commune (asynchrone), puis la base en une fois sur l'état le plus récent
    const docsR = new Set(((a.remote && a.remote.docs) || []).map((x) => x.id)); const fich = (a.s.fichiers || []).filter((x) => docsR.has(x.id));
    const rap = sauvRapport(); if (fich.length) await ecrireFichiers(fich, rap, { sauterPresents: choix === 'fusion' }); // chaque fichier vérifié (garde des importations) ; 0.85.0-alpha.1 : ceux déjà sur l'appareil sautés
    await snapEcrire(a.idF, a.remote);
    const L = dbRef.current; if (choix === 'fusion' && a.fusion && a.L !== L) a.fusion = syncFusion(a.baseDb || null, L, a.remote, { baseLocale: a.baseDb ? null : a.baseLocale }); // saisie faite entre-temps : on refait la fusion
    // 0.58.0-alpha.2 (audit A2, A3) : base du Drive reprise par un non-administrateur → sécurité de l'appareil gardée ; fusion → changements de
    // sécurité reçus mis en attente (un administrateur décide)
    const fus = choix === 'fusion' && a.fusion; const admin = !securiteActive(L) || estAdmin(L, uidRef ? uidRef.current : '');
    let nd = fus ? normalizeDb(clone(a.fusion.db)) : securiteRestaurer(L, normalizeDb(clone(a.remote)), { admin });
    const q = fus ? syncQuarantaine(a.baseDb || null, L, nd, a.remote, { le: nowISO(), source: `${(a.sync && a.sync.appareilNom) || 'fichier'} · ${a.fichier || ''}` }) : null; a.quarantaine = q;
    sauvRapportAppliquer(nd, rap, 'sauvegarde'); if (!fus) { pointRetourEcrire(L, 'Base remplacée par le fichier du Drive'); nd = gardeJournalGarder(L, nd) || nd; }
    if (fus && a.fusion.conflits.length) { const bo = syncConflitsBorner([...a.fusion.conflits.map((c) => ({ ...c, date: nowISO(), fichier: a.fichier })), ...((nd.meta && nd.meta.syncConflits) || [])]); nd.meta.syncConflits = bo.garde; if (bo.debord.length) await syncConflitsArchiver(bo.debord); }
    nd.meta.derniereSync = todayISO();
    setEtat({ fichierNom: a.fichier || etatRef.current.fichierNom, syncId: a.idF, lignee: a.chaine.slice(0, 20), empreinteFichier: syncEmpreinte(a.remote), derniereSync: nowISO(), appareilFichier: (a.sync && a.sync.appareilNom) || '', fichierEcritLe: (a.sync && a.sync.ecritLe) || (a.s.head && a.s.head.exporteLe) || '', suspendu: false, exportEnAttente: false, erreur: '', ...(lm ? { fichierModifie: lm } : {}) });
    applyDb(nd); if (!fus) appareilDocsPurger(nd); // 0.82.0-alpha.1 : base du Drive reprise → documents de l'ancienne base effacés de l'appareil
    if (h) await lier(h, lm);
    return nd;
  };
  const lier = async (h, lm) => {
    let perm = 'prompt'; try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { perm = 'erreur'; }
    await lienEcrire(h); setLien({ handle: h, perm, nom: h.name || '' }); if (lm) setEtat({ fichierModifie: lm });
    return perm;
  };
  // fichier déposé, collé ou choisi
  const recevoir = async (file, hp) => {
    if (!file) return;
    if (!/\.json$/i.test(file.name || '') && !/json/i.test(file.type || '')) { toast('Déposez ici le fichier Œnotrack (.json) de votre Drive. Pour joindre un document à une opération, utilisez 📎 Documents.', 'bad'); return; }
    setOccupe('lecture'); let h = null; try { h = hp ? await hp : null; } catch (e) { h = null; } if (h && h.kind !== 'file') h = null;
    // garde des importations (0.27.0-alpha.1) : type réel et taille vérifiés avant la lecture
    const g = await gardeFichier(file, 'sauvegarde'); if (!g.file) { toast(`🛡 « ${gardeNomPropre(file.name)} » refusé : ${g.v.raisons[0]}.`, 'bad'); const d0 = clone(dbRef.current); gardeJournaliser(d0, { statut: 'refuse', usage: 'sauvegarde', nom: file.name, taille: file.size, raisons: g.v.raisons, appareil: appareilNom() }); applyDb(d0); setOccupe(''); return; }
    try {
      const text = await lectureFichier(g.file); const a = await analyser(text, file.name || 'Oenotrack.json');
      if (a.s.kind === 'documents') { toast('Ancienne sauvegarde de documents : importez-la avec « Importer une sauvegarde ».', 'bad'); setOccupe(''); return; }
      setRapport({ ...a, handle: h, lastModified: file.lastModified || null, texte: text }); // 0.125.0-alpha.1 : texte lu tel quel (copie avant un remplacement)
    } catch (er) { toast(er && er.message ? er.message : 'Lecture du fichier impossible.', 'bad'); }
    setOccupe('');
  };
  const appliquer = async (choix) => {
    const r = rapport; if (!r) return; setOccupe('application');
    try {
      await appliquerAnalyse(r, choix, r.handle, r.lastModified);
      setRapport(null);
      const f = r.fusion; const msg = choix !== 'fusion' || !f ? `Base du Drive reprise sur cet appareil (« ${r.fichier} »).` : f.identique ? 'Déjà à jour : rien à recevoir ni à envoyer.' : `Synchronisé : ${syncResume(f.recus) || 'rien'} reçu${f.nRecus > 1 ? 's' : ''}${f.nEnvoyes ? ` · ${syncResume(f.envoyes)} à renvoyer` : ''}${f.conflits.length ? ` · ${f.conflits.length} conflit(s) au journal` : ''}.`;
      toast(msg); if (r.quarantaine && r.quarantaine.n) toast(`🛡 ${pl(r.quarantaine.n, 'changement de sécurité reçu mis', 'changements de sécurité reçus mis')} en attente : un administrateur doit décider (Paramètres › Sauvegarde & Drive).`, 'bad');
      const l = lienRef.current; if (l && l.perm === 'granted') setTimeout(() => { pousserRef.current(); }, 60); // après fermeture du rapport
    } catch (er) { toast(`Synchronisation impossible : ${er && er.message ? er.message : 'erreur'}.`, 'bad'); }
    setOccupe('');
  };
  // mise à jour automatique (lien vers le fichier autorisé en écriture)
  const verifier = async (force) => {
    const l = lienRef.current; const e = etatRef.current; if (!l || l.perm !== 'granted' || e.suspendu || busy.current || rapport) return;
    busy.current = true;
    try {
      const f = await l.handle.getFile(); if (!force && f.lastModified === e.fichierModifie) return;
      const texte0 = await lectureFichier(f); const a = await analyser(texte0, f.name || e.fichierNom);
      if (a.s.kind === 'documents') return;
      if (a.exempleFichier || !a.fusion || !a.base || a.fusion.supprRecues > 10 || a.fusion.supprEnvoyees > 10) { setRapport({ ...a, handle: l.handle, lastModified: f.lastModified, auto: true, texte: texte0 }); return; } // garde-fou : on demande
      if (a.fusion.identique) { await snapEcrire(a.idF, a.remote); setEtat({ syncId: a.idF, lignee: a.chaine.slice(0, 20), empreinteFichier: syncEmpreinte(a.remote), fichierModifie: f.lastModified, derniereSync: nowISO(), appareilFichier: (a.sync && a.sync.appareilNom) || e.appareilFichier, fichierEcritLe: (a.sync && a.sync.ecritLe) || e.fichierEcritLe, erreur: '' }); return; }
      await appliquerAnalyse(a, 'fusion', null, f.lastModified);
      if (a.quarantaine && a.quarantaine.n) toast(`🛡 ${pl(a.quarantaine.n, 'changement de sécurité reçu mis', 'changements de sécurité reçus mis')} en attente : un administrateur doit décider (Paramètres › Sauvegarde & Drive).`, 'bad');
      if (a.fusion.nRecus) toast(`⇅ Drive : ${syncResume(a.fusion.recus)} reçu${a.fusion.nRecus > 1 ? 's' : ''}${a.sync && a.sync.appareilNom ? ` (${a.sync.appareilNom})` : ''}.`);
    } catch (er) {
      if (er && er.name === 'NotAllowedError') setLien({ ...l, perm: 'prompt' });
      else if (er && er.name === 'NotFoundError') { setLien({ ...l, perm: 'introuvable' }); setEtat({ erreur: 'Fichier introuvable (déplacé ou supprimé) : déposez-le à nouveau.' }); }
      else if (er && er.clair) setEtat({ erreur: er.message }); // 0.58.0-alpha.2 : fichier en clair refusé (chiffrement de l'équipe actif)
    } finally { busy.current = false; }
  };
  const pousser = async () => {
    const l = lienRef.current; const e = etatRef.current; if (!l || l.perm !== 'granted' || e.suspendu || busy.current || rapport) return;
    const dbx = dbRef.current; if (syncEmpreinte(syncSortie(dbx)) === e.empreinteFichier) return;
    busy.current = true; setOccupe('ecriture'); let relire = false;
    try {
      const f = await l.handle.getFile();
      if (e.fichierModifie && f.lastModified !== e.fichierModifie) relire = true; // modifié ailleurs : d'abord recevoir
      else await ecrire(l.handle, dbx);
    } catch (er) {
      if (er && er.name === 'NotAllowedError') setLien({ ...l, perm: 'prompt' });
      else if (er && er.name === 'NotFoundError') { setLien({ ...l, perm: 'introuvable' }); setEtat({ erreur: 'Fichier introuvable (déplacé ou supprimé) : déposez-le à nouveau.' }); }
      else setEtat({ erreur: 'Écriture du fichier impossible pour le moment.' });
    } finally { busy.current = false; setOccupe(''); }
    if (relire) await verifier(true);
  };
  const autoriser = async () => {
    const l = lienRef.current; if (!l || !l.handle) return;
    try {
      const p = await l.handle.requestPermission({ mode: 'readwrite' }); setLien({ ...l, perm: p });
      if (p === 'granted') { setEtat({ autoImpossible: false }); toast('Mise à jour automatique activée : Œnotrack tient ce fichier à jour.'); await verifier(true); await pousser(); }
      else toast('Autorisation refusée : utilisez « Envoyer vers le Drive » après vos saisies.', 'bad');
    } catch (er) { setLien({ ...l, perm: 'erreur' }); setEtat({ autoImpossible: true }); toast('Ce navigateur ne permet pas à la page de modifier le fichier : utilisez « Envoyer vers le Drive » après vos saisies.', 'bad'); }
  };
  const envoyer = async (dbx0) => {
    // 0.125.0-alpha.1 : base passée par le remplacement du fichier (sinon celle de l'appareil)
    const dbx = dbx0 && dbx0.meta && Array.isArray(dbx0.ops) ? dbx0 : dbRef.current;
    if (dbx.meta && dbx.meta.exemple) { toast(SYNC_EXEMPLE_FICHIER_REFUS, 'bad'); return; } const e = etatRef.current; const nom = e.fichierNom || nomFichierSync(dbx); const id = nouvelIdSync(); const ap = appareilInfo();
    const anc = [e.syncId, ...(e.lignee || [])].filter((x, i, a) => x && a.indexOf(x) === i).slice(0, 20);
    setOccupe('envoi');
    try {
      const S = syncSortie(dbx); const b = await buildSauvegarde(S, 'derniereSync', { sync: { id, ancetres: anc, appareil: ap.tag, appareilNom: ap.nom, ecritLe: nowISO() } });
      const texte = await sauvTexteSortie(dbx, b.text, true);
      const r = await saveFile(nom, new Blob([texte], { type: 'application/json' }), 'application/json');
      if (r.ok) { await snapEcrire(id, normalizeDb(clone(S))); setEtat({ fichierNom: nom, syncId: id, lignee: anc, empreinteFichier: syncEmpreinte(S), derniereEcriture: nowISO(), derniereSync: nowISO(), appareilFichier: ap.nom, fichierEcritLe: nowISO(), exportEnAttente: true, suspendu: false, erreur: '' }); marquer(); toast(`« ${nom} » enregistré : placez-le dans votre Drive à la place de l’ancien.`); }
      else if (r.declined) toast('Envoi annulé.'); else toast(failMsg(r), 'bad');
    } catch (er) { toast('Préparation du fichier impossible.', 'bad'); }
    setOccupe('');
  };
  const creer = async () => {
    if (dbRef.current.meta && dbRef.current.meta.exemple) { toast(SYNC_EXEMPLE_FICHIER_REFUS, 'bad'); return; }
    if (typeof window.showSaveFilePicker === 'function') {
      try {
        const h = await window.showSaveFilePicker({ suggestedName: nomFichierSync(dbRef.current), types: [{ description: 'Fichier Œnotrack', accept: { 'application/json': ['.json'] } }] });
        await lienEcrire(h); setLien({ handle: h, perm: 'granted', nom: h.name }); setEtat({ fichierNom: h.name, suspendu: false });
        busy.current = true; try { await ecrire(h, dbRef.current); } finally { busy.current = false; }
        toast(`« ${h.name} » créé : Œnotrack le tient à jour.`); return;
      } catch (er) { if (er && er.name === 'AbortError') return; /* page intégrée : le fichier est téléchargé */ }
    }
    await envoyer();
  };
  // 0.125.0-alpha.1 — « Remplacer le fichier par les données de cet appareil » (administrateurs, choix validé « le télécharger d'abord ») :
  // l'ancien contenu du fichier, tel qu'il a été lu, est d'abord enregistré sur cet appareil (sinon rien n'est remplacé) ; la base ouvre
  // une nouvelle souche (baseDossierRemplace) puis est écrite sans ancêtres — dans le fichier lui-même quand le navigateur l'autorise,
  // sinon téléchargée pour être placée dans le Drive à la place de l'ancien. Jamais le jeu d'exemple. Appelé depuis un clic (autorisation).
  const remplacerFichier = async () => {
    const r = rapport; if (!r) return false; const L = dbRef.current;
    if (!syncRemplacerPermis(L, uidRef ? uidRef.current : '')) { toast(L.meta && L.meta.exemple ? 'Cet appareil contient le jeu d’exemple : il ne peut pas remplacer le fichier.' : 'Remplacer le fichier est réservé aux administrateurs.', 'bad'); return false; }
    let h = r.handle || (lienRef.current && lienRef.current.handle) || null; let perm = 'aucun';
    if (h) { try { perm = await h.queryPermission({ mode: 'readwrite' }); if (perm !== 'granted') perm = await h.requestPermission({ mode: 'readwrite' }); } catch (er) { perm = 'erreur'; } }
    setOccupe('remplacement');
    try {
      const nomCopie = cloudCopieNom(nowISO(), 0);
      const rs = await saveFile(nomCopie, new Blob([r.texte || ''], { type: 'application/json' }), 'application/json');
      if (!rs.ok) { toast(rs.declined ? 'Remplacement annulé : l’ancien contenu n’a pas été enregistré, rien n’a été remplacé.' : 'Ancien contenu non enregistré sur cet appareil : rien n’a été remplacé.', 'bad'); return false; }
      const nd = baseDossierRemplace(L, { maintenant: nowISO(), appareil: appareilInfo().nom, uid: uidRef ? uidRef.current : '', dossier: r.fichier || '' });
      applyDb(nd); setEtat({ fichierNom: r.fichier || etatRef.current.fichierNom, syncId: null, lignee: [], suspendu: false, erreur: '' });
      if (h && perm === 'granted') {
        await lienEcrire(h); setLien({ handle: h, perm, nom: h.name || '' });
        busy.current = true; try { await ecrire(h, nd); } finally { busy.current = false; }
        setRapport(null); toast(`Fichier « ${r.fichier} » remplacé par les données de cet appareil. L’ancien contenu est enregistré sur cet appareil : ${nomCopie}.`); return true;
      }
      setRapport(null); await envoyer(nd);
      toast(`L’ancien contenu du fichier est enregistré sur cet appareil : ${nomCopie}. Placez le nouveau fichier « ${r.fichier} » dans votre Drive à la place de l’ancien.`);
      return true;
    } catch (er) { toast(er && er.chiffre ? er.message : 'Remplacement du fichier impossible.', 'bad'); return false; }
    finally { setOccupe(''); }
  };
  // 0.82.0-alpha.1 : silencieux = déliaison faite par la réinitialisation ou l'import d'une sauvegarde (le message général suffit)
  const delier = async (silencieux) => { await lienEcrire(null); setLien(null); setEtat(() => ({})); if (silencieux !== true) toast('Synchronisation arrêtée sur cet appareil (le fichier du Drive n’est pas modifié).'); };
  const suspendre = () => { if (etatRef.current.fichierNom) setEtat({ suspendu: true }); };
  const renommer = (nom) => { const a = { ...appareilInfo(), nom: String(nom || '').slice(0, 40) || appareilNomDefaut() }; try { window.localStorage.setItem(APPAREIL_KEY, JSON.stringify(a)); } catch (e) { /* ignoré */ } setAppareil(a); };

  // lien enregistré lors d'une visite précédente
  useEffect(() => { let vivant = true; (async () => { const h = await lienLire(); if (!h || !vivant) return; let perm = 'prompt'; try { perm = await h.queryPermission({ mode: 'readwrite' }); } catch (e) { perm = 'erreur'; } if (vivant) setLien({ handle: h, perm, nom: h.name || '' }); })(); return () => { vivant = false; }; }, []);
  // dépôt (glisser-déposer) ou collage (Ctrl + V) d'un fichier n'importe où dans Œnotrack
  const recevoirRef = useRef(recevoir); recevoirRef.current = recevoir; const toastRef = useRef(toast); toastRef.current = toast;
  useEffect(() => {
    // 0.17.0-alpha.1 : quand une zone de dépôt est à l'écran (documents, logo, barèmes…), elle prend la main (44b-depot.jsx) :
    // pas de grand cadre « fichier du Drive », les zones s'allument ; un fichier lâché à côté est ignoré avec un message
    let n = 0; const html = document.documentElement;
    const natif = (e) => e.target && e.target.tagName === 'INPUT' && e.target.type === 'file';
    const fin = () => { n = 0; setSurvol(false); html.classList.remove('depot-fichiers'); };
    const enter = (e) => { if (!aDesFichiers(e) || natif(e)) return; n += 1; html.classList.add('depot-fichiers'); if (!DEPOT.zones) setSurvol(true); };
    const over = (e) => { if (!aDesFichiers(e) || natif(e)) return; e.preventDefault(); try { e.dataTransfer.dropEffect = 'copy'; } catch (er) { /* ignoré */ } };
    const leave = (e) => { if (!aDesFichiers(e)) return; n = Math.max(0, n - 1); if (!n) fin(); };
    const dropCapture = () => fin(); // aussi pour les fichiers lâchés dans une zone (qui arrête la propagation)
    const drop = (e) => {
      if (!aDesFichiers(e) || natif(e)) return;
      e.preventDefault();
      if (DEPOT.zones) { toastRef.current('Déposez le fichier dans un cadre en pointillés (« Joindre… »).'); return; }
      const f = e.dataTransfer.files && e.dataTransfer.files[0]; let hp = null;
      try { const it = e.dataTransfer.items && e.dataTransfer.items[0]; if (it && it.kind === 'file' && typeof it.getAsFileSystemHandle === 'function') hp = it.getAsFileSystemHandle(); } catch (er) { hp = null; }
      if (hp && typeof hp.catch === 'function') hp.catch(() => null);
      recevoirRef.current(f, hp);
    };
    const paste = (e) => { const t = e.target; if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return; if (DEPOT.zones) return; const f = e.clipboardData && e.clipboardData.files && e.clipboardData.files[0]; if (f) { e.preventDefault(); recevoirRef.current(f, null); } };
    window.addEventListener('dragenter', enter); window.addEventListener('dragover', over); window.addEventListener('dragleave', leave); window.addEventListener('drop', dropCapture, true); window.addEventListener('drop', drop); window.addEventListener('paste', paste);
    return () => { window.removeEventListener('dragenter', enter); window.removeEventListener('dragover', over); window.removeEventListener('dragleave', leave); window.removeEventListener('drop', dropCapture, true); window.removeEventListener('drop', drop); window.removeEventListener('paste', paste); };
  }, []);
  // mise à jour automatique : vérifie le fichier (retour sur la page, toutes les 15 s) et l'écrit 2,5 s après chaque modification
  const verifierRef = useRef(verifier); verifierRef.current = verifier; const pousserRef = useRef(pousser); pousserRef.current = pousser;
  const auto = !!(lien && lien.perm === 'granted' && etat.fichierNom && !etat.suspendu);
  useEffect(() => {
    if (!auto) return undefined;
    const tick = () => { if (document.visibilityState === 'visible') verifierRef.current(false); };
    const t = setInterval(tick, 15000); window.addEventListener('focus', tick); document.addEventListener('visibilitychange', tick); tick();
    return () => { clearInterval(t); window.removeEventListener('focus', tick); document.removeEventListener('visibilitychange', tick); };
  }, [auto]);
  useEffect(() => { if (!auto || empreinte === etat.empreinteFichier) return undefined; const t = setTimeout(() => pousserRef.current(), 2500); return () => clearTimeout(t); }, [auto, empreinte, etat.empreinteFichier]);

  const mode = !etat.fichierNom ? 'aucun' : etat.suspendu ? 'suspendu' : auto ? 'auto' : lien && lien.handle && lien.perm === 'prompt' && !etat.autoImpossible ? 'reconnecter' : 'manuel';
  const aEnvoyer = !!etat.fichierNom && !etat.suspendu && empreinte !== etat.empreinteFichier;
  return { etat, lien, mode, aEnvoyer, survol, rapport, occupe, appareil, fsAuto: typeof window.showSaveFilePicker === 'function' || typeof window.FileSystemFileHandle !== 'undefined',
    recevoir, appliquer, remplacerFichier, fermer: () => setRapport(null), envoyer, creer, autoriser, delier, suspendre, renommer, synchroniser: () => verifier(true) };
}

/* ---------- affichage : zone de dépôt plein écran, rapport de synchronisation, puce d'état, carte des paramètres ---------- */
function SyncDepot() {
  const { sync } = useApp(); if (!sync || !sync.survol) return null;
  return (<div className="sync-depot" aria-hidden="true"><div className="sync-depot-in"><div className="sync-depot-ic">⇅</div><div className="text-xl font-semibold">Déposez le fichier Œnotrack de votre Drive</div><div className="mt-1 text-sm text-ink2">Les modifications faites ici et sur les autres appareils sont réunies.</div></div></div>);
}
// 0.58.0-alpha.2 : bloc du rapport de synchronisation déclaré au niveau global (jamais dans le rendu d’un autre composant)
const SyncRapportLigne = ({ titre, txt, suppr, ton }) => (<div className={cx('sync-bloc', ton && `sync-${ton}`)}><div className="lbl mb-0.5">{titre}</div><div className="text-sm font-semibold">{txt || 'rien'}</div>{suppr ? <div className="text-xs text-ink2">dont {suppr} suppression{suppr > 1 ? 's' : ''}</div> : null}</div>);
// 0.125.0-alpha.1 : fichier de synchronisation remplacé par les données de cet appareil — confirmation par le nom du fichier
function RemplacerFichierSheet({ nom, lie, onConfirmer, onClose }) {
  const [tape, setTape] = useState(''); const [busy, setBusy] = useState(false); const ok = syncNomConfirme(tape, nom);
  const go = async () => { if (!ok || busy) return; setBusy(true); try { await onConfirmer(); } finally { setBusy(false); } };
  return (
    <Sheet title="Remplacer le contenu du fichier ?" sub={nom} onClose={onClose} footer={<><Btn onClick={onClose} data-remplacer-fichier-annuler="">Annuler</Btn><Btn kind="danger" disabled={!ok || busy} onClick={go} data-remplacer-fichier-ok="">{busy ? 'Remplacement…' : 'Remplacer le contenu du fichier'}</Btn></>}>
      <div className="space-y-3" data-remplacer-fichier="">
        <Notice tone="warn" title="Les données de cet appareil remplacent celles du fichier">
          <span className="block">{`Le fichier « ${nom} » contiendra seulement les données de cet appareil. Ce que les autres appareils y ont enregistré et que cet appareil n’a pas disparaît du fichier.`}</span>
          <span className="mt-1 block">L’ancien contenu du fichier est d’abord enregistré sur cet appareil (« oenotrack-base-avant-remplacement-… »). Sans cette copie, rien n’est remplacé.</span>
          <span className="mt-1 block">{lie ? 'Œnotrack réécrit ensuite le fichier lui-même.' : 'Le nouveau fichier est ensuite téléchargé : placez-le dans votre Drive à la place de l’ancien.'}</span>
          <span className="mt-1 block">Les autres appareils le verront à leur prochaine synchronisation : chacun choisira d’utiliser les nouvelles données ou de les réunir avec les siennes.</span>
        </Notice>
        <Field label={`Pour confirmer, tapez le nom du fichier : ${nom}`}><input className="inp" value={tape} onChange={(e) => setTape(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} aria-label="Nom du fichier à confirmer" data-remplacer-fichier-nom="" autoComplete="off" /></Field>
      </div>
    </Sheet>
  );
}
// 0.125.0-alpha.1 : fichier remplacé depuis un autre appareil (souche « dossier » qui n'est pas celle de cet appareil, aucune version commune)
function syncFichierRemplaceInfo(r, L) {
  const sR = r && r.remote && r.remote.meta && r.remote.meta.souche; const sL = L && L.meta && L.meta.souche;
  if (!sR || sR.motif !== 'dossier' || r.base || (sL && sL.id === sR.id)) return null;
  const j = /^\d{4}-\d\d-\d\d/.test(String(sR.le || '')) ? String(sR.le).slice(0, 10).split('-').reverse().join('/') : ''; const par = (r.sync && r.sync.appareilNom) || '';
  return { quand: j, par };
}
// 0.126.0-alpha.2 : le jeu d'exemple ne va jamais dans le fichier de synchronisation
const SYNC_EXEMPLE_FICHIER_REFUS = 'Cet appareil contient le jeu d’exemple : il n’est jamais enregistré dans le fichier de synchronisation. Réinitialisez à vide ou importez vos données d’abord.';
function SyncSheet() {
  const { sync, db, uid } = useApp(); const [remplacerOuvert, setRemplacerOuvert] = useState(false); const r = sync && sync.rapport; if (!r) return null; const f = r.fusion; const busy = !!sync.occupe;
  const permis = (r.exempleFichier || !r.vide) && syncRemplacerPermis(db, uid); const remplace = syncFichierRemplaceInfo(r, db);
  const lieAuto = !!((r.handle && r.handle.kind === 'file') || (sync.lien && sync.lien.handle)); // lien vers le fichier : réécrit par Œnotrack (autorisation demandée au clic)
  const src = r.sync ? `écrit par « ${r.sync.appareilNom || 'un autre appareil'} » le ${fmtQuand(r.sync.ecritLe)}` : r.s.head && r.s.head.exporteLe ? `sauvegarde du ${fmtQuand(r.s.head.exporteLe)}` : 'base Œnotrack';
  const remplacer = <Btn kind="danger" disabled={busy} onClick={() => sync.appliquer('remplacer')} title="Toute la base de cet appareil est remplacée par celle du fichier">Remplacer par la base du Drive</Btn>;
  const pied = r.exempleFichier ? <Btn onClick={sync.fermer}>Annuler</Btn>
    : r.vide ? <><Btn onClick={sync.fermer}>Annuler</Btn><Btn kind="primary" disabled={busy} onClick={() => sync.appliquer('remplacer')}>Utiliser la base du Drive</Btn></>
    : f.identique ? <><Btn kind="primary" disabled={busy} onClick={() => sync.appliquer('fusion')}>{r.handle ? 'Lier ce fichier' : 'Fermer'}</Btn></>
      : <><Btn onClick={sync.fermer}>Annuler</Btn>{remplacer}<Btn kind="primary" disabled={busy} onClick={() => sync.appliquer('fusion')}>{busy ? 'Synchronisation…' : '⇅ Synchroniser'}</Btn></>;
  const remplacerBtn = permis ? <Btn kind="ghost" size="sm" disabled={busy} onClick={() => setRemplacerOuvert(true)} data-sync-fichier-remplacer="">Remplacer le fichier par les données de cet appareil…</Btn> : null;
  return (
    <Sheet title="Synchroniser avec le Drive" sub={`« ${r.fichier} » · ${src}`} onClose={sync.fermer} footer={pied}>
      <div className="space-y-3" data-sync-rapport="">
        {remplace ? <div data-sync-fichier-remplace=""><Notice tone="warn" title="Le contenu de ce fichier a été remplacé">{remplace.par ? (remplace.quand ? `Le contenu de ce fichier a été remplacé par les données de l’appareil « ${remplace.par} » le ${remplace.quand}. Utilisez la base du Drive pour reprendre ces données, ou synchronisez pour les réunir avec celles de cet appareil.` : `Le contenu de ce fichier a été remplacé par les données de l’appareil « ${remplace.par} ». Utilisez la base du Drive pour reprendre ces données, ou synchronisez pour les réunir avec celles de cet appareil.`) : 'Le contenu de ce fichier a été remplacé depuis un autre appareil. Utilisez la base du Drive pour reprendre ces données, ou synchronisez pour les réunir avec celles de cet appareil.'}</Notice></div> : null}
        {r.auto && !r.exempleFichier ? <Notice tone="warn" title="Le fichier du Drive a changé">Œnotrack préfère vous demander avant de réunir : {!r.base ? 'aucune version commune n’est connue sur cet appareil' : 'beaucoup d’éléments seraient supprimés'}.</Notice> : null}
        {r.exempleFichier ? (
          <div data-sync-fichier-exemple=""><Notice tone="warn" title="Ce fichier contient le jeu d’exemple">Ce fichier contient le jeu d’exemple d’Œnotrack (des données fictives), pas vos données : il n’est ni repris ni réuni avec cet appareil. Remplacez-le par les données de cet appareil, ou utilisez un autre fichier.</Notice></div>
        ) : r.vide ? (<>
          <Notice tone="info" title={db.meta.exemple ? 'Cet appareil contient le jeu d’exemple' : 'La base de cet appareil est vide'}>Elle sera remplacée par la base du Drive : {resumeBase(r.remote)}{r.s.fichiers && r.s.fichiers.length ? ` et ${pl(r.s.fichiers.length, 'fichier joint', 'fichiers joints')}` : ''}.</Notice>
          {r.handle ? <p className="help">Ensuite, si votre navigateur le permet, Œnotrack pourra tenir ce fichier à jour tout seul.</p> : null}
        </>) : f.identique ? (
          <Notice tone="ok" title="Déjà à jour">Ce fichier et cet appareil contiennent exactement les mêmes données.{r.handle ? ' Liez-le pour qu’Œnotrack le tienne à jour.' : ''}</Notice>
        ) : (<>
          <div className="sync-blocs">
            <SyncRapportLigne titre="Reçu du Drive" txt={syncResume(f.recus)} suppr={f.supprRecues} ton="recu" />
            <SyncRapportLigne titre="Gardé de cet appareil" txt={syncResume(f.envoyes)} suppr={f.supprEnvoyees} ton="envoye" />
          </div>
          {f.nEnvoyes ? <p className="help">{sync.lien && sync.lien.perm === 'granted' ? 'Vos modifications seront écrites dans le fichier du Drive.' : 'Vos modifications restent sur cet appareil : renvoyez ensuite le fichier vers le Drive (Paramètres › Sauvegarde & Drive), ou activez la mise à jour automatique.'}</p> : null}
          {!r.base ? <Notice tone="info" title="Première synchronisation de cet appareil avec ce fichier">Ce qui n’existe que d’un côté est gardé ; un élément différent des deux côtés garde sa version la plus récente. Les suppressions seront reconnues dès la prochaine synchronisation.</Notice> : null}
          {f.conflits.length ? (<details className="sync-conflits" open={f.conflits.length <= 5}><summary><b>{pl(f.conflits.length, 'conflit')}</b> : modifié des deux côtés — version {f.gagnant === 'drive' ? 'du Drive' : 'de cet appareil'} gardée (la plus récente), l’autre reste au journal</summary>
            <ul>{f.conflits.slice(0, 30).map((c, i) => <li key={i}>{(SYNC_NOMS[c.cle.split('.')[0]] || ['élément'])[0]} · <b>{c.libelle || c.id}</b>{c.nature === 'suppression' ? ' — supprimé d’un côté, modifié de l’autre : conservé' : ''}</li>)}</ul></details>) : null}
          {f.doublons.length ? <Notice tone="warn" title="Codes de lots en double">{f.doublons.join(', ')} : deux lots portent le même code (créés sur deux appareils). Renommez l’un d’eux après la synchronisation.</Notice> : null}
        </>)}
        {remplacerBtn ? <div className="flex flex-wrap items-center gap-2 border-t border-line pt-3"><span className="text-xs text-ink2">Administrateurs : le fichier peut aussi être remplacé par les données de cet appareil (l’ancien contenu est d’abord enregistré ici).</span>{remplacerBtn}</div> : null}
      </div>
      {remplacerOuvert ? <RemplacerFichierSheet nom={r.fichier || ''} lie={lieAuto} onConfirmer={async () => { const ok = await sync.remplacerFichier(); if (ok) setRemplacerOuvert(false); }} onClose={() => setRemplacerOuvert(false)} /> : null}
    </Sheet>
  );
}
function DriveChip() {
  const { sync, setTab } = useApp(); if (!sync || sync.mode === 'aucun') return null; const m = sync.mode;
  const txt = m === 'suspendu' ? '⇅ Drive en pause' : m === 'reconnecter' ? '⇅ Drive : reconnecter' : sync.occupe === 'ecriture' ? '⇅ Drive : envoi…' : sync.etat.erreur ? '⇅ Drive : à vérifier' : sync.aEnvoyer ? (m === 'auto' ? '⇅ Drive : envoi…' : '⇅ Drive : à envoyer') : m === 'auto' ? '⇅ Drive synchronisé' : '⇅ Drive à jour';
  const ton = sync.etat.erreur ? 'chip-bad' : m === 'suspendu' || m === 'reconnecter' || (sync.aEnvoyer && m !== 'auto') ? 'chip-warn' : 'chip-ok';
  return <button type="button" className={cx('chip', ton)} style={{ cursor: 'pointer' }} data-drive-etat={m} title={sync.etat.fichierNom ? `Fichier « ${sync.etat.fichierNom} »` : 'Synchronisation Drive'} onClick={() => (m === 'reconnecter' ? sync.autoriser() : setTab('params', 'sauvegarde'))}>{txt}</button>;
}

// 0.82.0-alpha.1 : journal des conflits commun aux deux modes (connexion au Drive, fichier), affiché dans la section « Synchronisation entre appareils »
function SyncConflitsJournal() {
  const { db, act } = useApp(); const conflits = (db.meta && db.meta.syncConflits) || [];
  if (!conflits.length) return null;
  return (<div className="card p-4" data-sync-conflits="">
      <details className="sync-guide"><summary>Journal des conflits ({conflits.length})</summary>
        <ul className="sauv-list">{conflits.slice(0, 20).map((c, i) => <li key={i}><span className="text-xs text-ink2">{fmtQuand(c.date)}</span><span className="text-sm">{(SYNC_NOMS[c.cle.split('.')[0]] || ['élément'])[0]} · <b>{c.libelle || c.id}</b>{c.nature === 'doublon' ? ' — code en double : renommez l’un des deux' : c.nature === 'restauration' ? ' — retiré ailleurs mais encore utilisé : remis dans la liste' : ` — version ${c.garde === 'drive' ? 'du Drive' : 'de cet appareil'} gardée`}</span>
          <span className="ml-auto flex gap-1">{c.autre != null ? <Btn size="sm" onClick={() => act((d) => { const r = conflitReprendre(d, c); if (r.ok) d.meta.syncConflits = (d.meta.syncConflits || []).filter((_, k) => k !== i); return r; }, 'Autre version reprise.')}>Reprendre l’autre version</Btn> : null}<Btn size="sm" kind="ghost" aria-label="Retirer du journal" onClick={() => act((d) => { d.meta.syncConflits = (d.meta.syncConflits || []).filter((_, k) => k !== i); return okr(); })}>✕</Btn></span></li>)}</ul></details>
  </div>);
}
function DriveSyncCard({ drive, setDrive }) {
  const { sync, db, act, confirm } = useApp(); const fileRef = useRef(null); const s = sync; const e = s.etat; const dv = DRIVES.find((x) => x.id === drive) || DRIVES[0];
  const busy = !!s.occupe;
  const [nomApp, setNomApp] = useState(s.appareil.nom);
  const onFile = (ev) => { const f = ev.target.files && ev.target.files[0]; ev.target.value = ''; if (f) s.recevoir(f, null); };
  const statut = s.mode === 'aucun' ? null : (
    <div className={cx('sync-etat', s.mode === 'auto' && !e.erreur ? 'ok' : (s.aEnvoyer || s.mode !== 'manuel' || e.erreur) ? 'warn' : 'ok')} data-mode={s.mode}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b>📄 {e.fichierNom}</b>
        <Chip tone={s.mode === 'auto' ? 'ok' : s.mode === 'manuel' ? '' : 'warn'}>{s.mode === 'auto' ? 'mise à jour automatique' : s.mode === 'manuel' ? 'par dépôt du fichier' : s.mode === 'reconnecter' ? 'autorisation à renouveler' : 'en pause'}</Chip></div>
      <div className="text-sm">{s.mode === 'suspendu' ? 'La base de cet appareil a été remplacée (restauration, exemple ou remise à zéro) : déposez le fichier du Drive pour reprendre.'
        : e.erreur ? e.erreur
          : s.aEnvoyer ? (s.mode === 'auto' ? 'Modifications en cours d’envoi vers le fichier…' : 'Des modifications faites ici ne sont pas encore dans le fichier du Drive.')
            : e.exportEnAttente ? 'Fichier à jour envoyé : vérifiez qu’il a bien remplacé l’ancien dans votre Drive.' : 'Cet appareil et le fichier du Drive sont à jour.'}</div>
      <div className="text-xs text-ink2">{e.derniereSync ? `Dernière synchronisation le ${fmtQuand(e.derniereSync)}` : ''}{e.appareilFichier ? ` · fichier écrit par « ${e.appareilFichier} »${e.fichierEcritLe ? ` le ${fmtQuand(e.fichierEcritLe)}` : ''}` : ''}</div>
    </div>);
  return (
    <section className="card sync-card p-4" aria-labelledby="svd">
      <div className="flex flex-wrap items-center gap-3"><div className="sauv-ic" aria-hidden="true">⇅</div><h3 id="svd" className="text-lg font-semibold">Synchronisation par fichier</h3>
        <div className="ml-auto flex flex-wrap gap-1.5" role="group" aria-label="Votre service de stockage">{DRIVES.map((x) => <Btn key={x.id} size="sm" kind={drive === x.id ? 'primary' : undefined} aria-pressed={drive === x.id} onClick={() => setDrive(x.id)}>{x.nom}</Btn>)}</div></div>
      {statut}
      <div className="sync-grid">
        <button type="button" className={cx('sync-zone', s.survol && 'on')} onClick={() => fileRef.current && fileRef.current.click()} disabled={busy} aria-label={`Déposer ou choisir le fichier Œnotrack de ${dv.nom}`}>
          <span className="sync-zone-ic" aria-hidden="true">⇩</span>
          <span className="font-semibold">{busy && s.occupe === 'lecture' ? 'Lecture du fichier…' : `Glissez-déposez ici le fichier Œnotrack de ${dv.nom}`}</span>
          <span className="text-xs">depuis le dossier {dv.nom} de l’ordinateur — ou copiez-le puis Ctrl + V (⌘ + V) — ou touchez pour le choisir</span>
        </button>
        <input ref={fileRef} type="file" accept=".json,application/json" hidden onChange={onFile} aria-label="Fichier Œnotrack du Drive" />
        <div className="sync-actions space-y-2">
          {s.mode === 'aucun' ? <Btn kind="primary" disabled={busy} onClick={s.creer}>＋ Créer le fichier de synchronisation</Btn> : null}
          {s.mode === 'auto' ? <Btn disabled={busy} onClick={s.synchroniser}>⇅ Synchroniser maintenant</Btn> : null}
          {s.mode === 'manuel' || s.mode === 'reconnecter' ? <Btn kind={s.aEnvoyer ? 'primary' : undefined} disabled={busy} onClick={s.envoyer}>{s.occupe === 'envoi' ? 'Préparation…' : `⬆ Envoyer vers ${dv.nom}`}</Btn> : null}
          {(s.mode === 'manuel' || s.mode === 'reconnecter') && s.lien && s.lien.handle && s.lien.perm !== 'erreur' && s.lien.perm !== 'introuvable' && !e.autoImpossible ? <Btn disabled={busy} onClick={s.autoriser} title="Œnotrack modifiera lui-même ce fichier après chaque saisie">✓ Activer la mise à jour automatique</Btn> : null}
          {s.mode !== 'aucun' ? <Btn kind="ghost" size="sm" onClick={async () => { if (await confirm({ title: 'Arrêter la synchronisation sur cet appareil ?', body: 'Les données restent dans ce navigateur et le fichier du Drive n’est pas modifié. Vous pourrez reprendre en déposant à nouveau le fichier.', ok: 'Arrêter' })) s.delier(); }}>Arrêter la synchronisation</Btn> : null}
          <label className="block text-sm"><span className="lbl">Nom de cet appareil</span><input className="inp" value={nomApp} maxLength={40} onChange={(ev) => setNomApp(ev.target.value)} onBlur={() => s.renommer(nomApp)} placeholder="ex. Bureau, Tablette du chai" aria-label="Nom de cet appareil" /></label>
        </div>
      </div>
      <details className="sync-guide"><summary>Comment faire avec {dv.nom} ?</summary>
        <ol className="sauv-steps text-sm">
          <li>Sur l’ordinateur, installez <b>{dv.appli}</b> : {dv.nom} apparaît comme un dossier ({dv.dossier}).</li>
          <li>La première fois : <b>Créer le fichier de synchronisation</b> et enregistrez-le dans ce dossier (ou importez-le sur <a className="linkish" href={dv.url} target="_blank" rel="noopener noreferrer">{dv.nom} en ligne ↗</a>).</li>
          <li>Ensuite, sur chaque appareil : <b>glissez-déposez le fichier</b> depuis le dossier {dv.nom} sur Œnotrack (n’importe où dans la page), ou copiez-le puis collez-le (Ctrl + V). Œnotrack réunit ce qui a changé des deux côtés.</li>
          <li>Si le navigateur le permet (Chrome, Edge sur ordinateur), « Activer la mise à jour automatique » : Œnotrack réécrit lui-même le fichier après chaque saisie et reprend les changements des autres appareils. Sinon, après vos saisies : <b>Envoyer vers {dv.nom}</b>, puis remplacez l’ancien fichier.</li>
          <li>Téléphone ou tablette : touchez la zone de dépôt et choisissez le fichier dans {dv.mobile} ; pour renvoyer, « Envoyer » puis « Enregistrer dans Fichiers » › {dv.nom}.</li>
        </ol>
        <p className="help">Une page claude.ai ne peut pas se connecter elle-même à {dv.nom} : c’est le fichier, déposé ou relié, qui fait le lien. Vos données restent chez vous.</p>
      </details>
    </section>
  );
}
