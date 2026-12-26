/* ============ STOCKAGE SUR VOTRE DRIVE : connexion, choix du dossier, synchronisation automatique, identifiants ============ */
const CLOUD_ETAT_KEY = 'oenotrack-cloud';
const cloudEtatLire = () => { try { return JSON.parse(window.localStorage.getItem(CLOUD_ETAT_KEY) || 'null') || {}; } catch (e) { return {}; } };
const cloudEtatEcrire = (x) => { try { window.localStorage.setItem(CLOUD_ETAT_KEY, JSON.stringify(x)); } catch (e) { /* ignoré */ } };
const CLOUD_INFOS = {
  google: { ic: '▲', aide: 'Compte Google (Gmail ou Google Workspace)' },
  onedrive: { ic: '☁', aide: 'Compte Microsoft personnel ou professionnel (Microsoft 365)' },
  dropbox: { ic: '◆', aide: 'Compte Dropbox' },
  dossier: { ic: '📁', aide: 'iCloud Drive, kDrive, pCloud… : le dossier que l’application du Drive crée sur l’ordinateur (Chrome ou Edge)' },
  reseau: { ic: '🖧', aide: 'Serveur interne, NAS, lecteur réseau ou dossier partagé de l’entreprise, sans cloud externe (Chrome ou Edge)' }, // 0.34.0-alpha.1
};

// champs de suivi d'une synchronisation (reportés sur l'état courant, voir reporter)
const CLOUD_CHAMPS_SUIVI = ['rev', 'syncId', 'lignee', 'empreinteDistante', 'docsDistants', 'docsCle', 'ecritPar', 'ecritLe', 'historiqueJour', 'docsRefuses', 'fil' /* 0.103.0-alpha.2 : fil du fichier du dossier */, 'docsLiberes', 'clairRetire', 'clairBilan', 'solide', 'candidate', 'averifier', 'doubles', 'modif', 'chaines', 'histoElague' /* 0.203.0-alpha.1 : versions communes sûres, envois à contrôler, ménage de historique/ */]; // 0.100.0-alpha.1 : docsLiberes ; 0.125.0-alpha.1 : copies en clair retirées du dossier
// 0.203.0-alpha.1 : nouveau départ avec un dossier — plus aucune version ni panne d'avant
const CLOUD_ETAT_NEUF = { rev: null, syncId: null, lignee: [], fil: '', attente: null, empreinteDistante: '', solide: null, candidate: null, averifier: null, doubles: null, modif: null, chaines: null, histoElague: '', echecDepuis: '', echecMotif: '', echecMessage: '' };
const cloudHorlogeDite = { fait: false }; // avertissement d'horloge dit une fois par ouverture
// 0.49.0-alpha.2 : un clic peut-il ouvrir la fenêtre de renouvellement de Google ? Non sur l'écran de connexion ou de verrouillage
// (connexion d'abord), ni dans un champ de saisie, ni sur les boutons du Drive (qui ont leur propre connexion)
const CLOUD_CLIC_EXCLUS = '[data-cloud-etat],[data-cloud-reco],[data-cloud-bandeau-reco],[data-cloud-ouverture],[data-fournisseur],[data-connexion],[data-verrou],[data-espace-auditeur],input,textarea,select,[contenteditable=""],[contenteditable="true"]';
const CLOUD_RENOUV_MIN_MS = (() => { try { return (window.__oenotrackTests && window.__cloudRenouvMs) || 3600000; } catch (e) { return 3600000; } })();
const cloudRenouvDernier = { t: 0 }; const cloudRenouvAEnvoyer = { current: false }; // délai réduit par les tests (window.__cloudRenouvMs) ; 0.74.0-alpha.3 : cloudRenouvAEnvoyer n'est plus une condition
function cloudClicRenouvelle(cible) {
  // 0.74.0-alpha.3 : ni pendant la fenêtre « Récupérer les dernières données… ? » (« Plus tard » est un choix ; elle a son propre bouton)
  try { if (document.querySelector('[data-connexion],[data-verrou],[data-cloud-ouverture]')) return false; } catch (e) { /* ignoré */ }
  const el = cible && cible.nodeType === 3 ? cible.parentElement : cible;
  if (el && el.closest && el.closest(CLOUD_CLIC_EXCLUS)) return false;
  return true;
}
const DOCS_HOTE = { lire: async () => null, liberer: async () => 0, rapatrier: async () => ({ n: 0, reste: 0, message: '' }) }; // 0.100.0-alpha.1 : fonctions du dernier rendu de useCloud
function useCloud({ db, dbRef, applyDb, toast, uidRef }) {
  const [etat, setEtat0] = useState(cloudEtatLire); const etatRef = useRef(etat);
  const setEtat = useCallback((p) => { const n = typeof p === 'function' ? p(etatRef.current) : { ...etatRef.current, ...p }; etatRef.current = n; cloudEtatEcrire(n); setEtat0(n); }, []);
  const [statut, setStatut] = useState(''); const [message, setMessage] = useState(''); const [config, setConfig] = useState(cloudConfig);
  const [choix, setChoix] = useState(null); const enCours = useRef(false); const encore = useRef(null); const [clair, setClair] = useState(false); // 0.58.0-alpha.2 : fichier du dossier en clair refusé
  const [rechiffre, setRechiffre] = useState(null); // 0.124.0-alpha.1 : { n, total } pendant le rechiffrement des documents du dossier
  const [nettoyage, setNettoyage] = useState(null); // 0.125.0-alpha.1 : { k, total } pendant le retrait des copies en clair du dossier
  const [porteeCourte, setPorteeCourte] = useState(false); // 0.92.0-alpha.1 : dossier relié invisible avec l'accès réduit (Google)
  const empreinte = useMemo(() => (etat.fournisseur && etat.dossier ? empreinteUI(db) : ''), [db, etat.fournisseur, etat.dossier]); const integre = cloudIntegre();
  const F = etat.fournisseur ? CLOUD_FOURNISSEURS[etat.fournisseur] : null; // 0.58.0-alpha.2 : empreinte seulement avec un dossier relié (sinon '')
  const lie = !!(F && etat.dossier) && !integre;
  // 0.38.0-alpha.3 : une synchronisation en cours ne rétablit plus l'état d'avant (pause posée par une restauration, dossier changé ou
  // délié pendant l'envoi) : seuls ses champs de suivi sont reportés, et rien n'est envoyé si la synchronisation a été mise en pause
  const memeLien = (a, b) => !!a && !!b && a.fournisseur === b.fournisseur && JSON.stringify(a.dossier || null) === JSON.stringify(b.dossier || null);
  const reporter = (e0, e, plus) => setEtat((cur) => { if (!memeLien(cur, e0)) return cur; const n = { ...cur }; CLOUD_CHAMPS_SUIVI.forEach((k) => { if (k in e) n[k] = e[k]; }); return { ...n, ...(plus || {}) }; });
  const hote = (e0) => ({
    interrompu: () => { const c = etatRef.current; return !!c.suspendu || !memeLien(c, e0); },
    lireLocale: () => dbRef.current, appliquer: (nd) => applyDb(nd), vide: (L) => baseVide(L), snapLire, snapEcrire,
    // chiffrement (0.29.0-alpha.1) : la base, ses copies du jour et les documents envoyés au Drive sont chiffrés si le réglage commun l'exige
    // 0.58.0-alpha.2 : L = base envoyée (sans la liste d'attente), Lloc = base de l'appareil, qui décide du chiffrement
    construire: (L, sync, Lloc) => sauvTexteSortie(Lloc || L, JSON.stringify({ format: SAUV_FORMAT, formatVersion: SAUV_VERSION, app: APP_ID, appVersion: APP_VERSION, schema: L.schema, exporteLe: nowISO(), contenu: { contenants: L.contenants.length, lots: L.lots.length, operations: L.ops.length, documents: (L.docs || []).length }, sync, documentsSepares: true, db: L, fichiers: [] }), false),
    lire: async (texte) => { const s = lireSauvegarde(await sauvTexteEntree(texte, false, dbRef.current)); return { db: s.db, sync: (s.head && s.head.sync) || null }; }, // 0.58.0-alpha.2 (audit A1) : en clair refusé si le chiffrement est actif
    // 0.58.0-alpha.2 (audit A3) : adoption du dossier par un non-administrateur → comptes, profils et sécurité de l'appareil gardés
    adopter: (L, A) => securiteRestaurer(L, A, { admin: !securiteActive(L) || estAdmin(L, uidRef ? uidRef.current : '') }),
    conflitsArchiver: (liste) => syncConflitsArchiver(liste),
    pointRetour: (L, motif) => pointRetourEcrire(L, motif), // 0.87.0-alpha.1 (audit F-M3)
    docNom: (d) => (chiffrementActif(dbRef.current) ? `${d.id}.chiffre` : docNomDistant(d)),
    docEnvoi: async (b) => { const reg = chiffrementReglage(dbRef.current); if (!reg) return b; const k = await chiffrementCleAppareil(reg.cleId); if (!k) throw { chiffre: true, sansCle: true, message: 'Chiffrement activé : saisissez le mot de passe de l’équipe sur cet appareil (Paramètres › Sauvegarde & Drive › Chiffrement).' }; return fichierChiffre(b, k); },
    docRecu: (b, d) => docRecuVerifier(b, d, dbRef.current), // 0.58.0-alpha.2 (audit A1, A4) : en clair refusé si chiffrement actif, garde des importations
    docLocal: async (id) => { try { return await docExiste(id); } catch (e) { return false; } } /* 0.84.0-alpha.1 (stabilité) : présence vérifiée par la clé, sans lire ni déchiffrer le document */, docLire: async (id) => { try { return (await docGetLocal(id)) || null; } catch (e) { return null; } } /* 0.100.0-alpha.1 : copie de l'appareil seulement */, docEcrire: (id, b) => docPut(id, b),
    appareil: appareilInfo(), nouvelId: nouvelIdSync, maintenant: nowISO, aujourdhui: todayISO,
    // 0.124.0-alpha.1 : documents du dossier rechiffrés après un changement du mot de passe de l'équipe (avancement montré) ; auteur d'un remplacement
    cleActuelle: async () => { const reg = chiffrementReglage(dbRef.current); if (!reg) return ''; const k = await chiffrementCleAppareil(reg.cleId); return k ? k.cleId : ''; },
    progres: (p) => setRechiffre(p), uid: uidRef ? uidRef.current : '',
    // 0.125.0-alpha.1 : copies en clair retirées du dossier (33g) — copies de la base rechiffrées, documents déjà chiffrés reconnus
    texteChiffre: (t) => !!enveloppeChiffree(t), chiffrerTexte: (t) => sauvTexteSortie(dbRef.current, t, false),
    octetsChiffres: async (b) => { try { return octetsChiffres(new Uint8Array(await b.slice(0, 64).arrayBuffer())); } catch (e) { return false; } },
    clairProgres: (p) => setNettoyage(p),
    // 0.203.0-alpha.1 (audit L2-01, L2-05) : heure du service, attente au hasard après un envoi, suivi gardé aussitôt sur l'appareil
    ecart: cloudHorlogeEcart, pause: (ms) => new Promise((ok) => { setTimeout(ok, ms); }), suivre: (e) => reporter(e0, e),
    docsDesarmes: docsDesarmesLire, docsDesarmesFaits: (ids) => docsDesarmesGarder(docsDesarmesMoins(docsDesarmesLire(), ids)), // 0.184.0-alpha.1
  });
  const synchroniser = async (opts) => {
    const e0 = etatRef.current; const P = e0.fournisseur ? CLOUD_FOURNISSEURS[e0.fournisseur] : null;
    if (!P || !e0.dossier || integre || e0.suspendu) return null;
    if (enCours.current) { encore.current = opts || {}; return null; }
    enCours.current = true; setStatut('synchro'); const e = { ...e0, docsDistants: { ...(e0.docsDistants || {}) }, lignee: [...(e0.lignee || [])], docsLiberes: { ...(e0.docsLiberes || {}) } }; let r = null;
    const cleNow = (chiffrementReglage(dbRef.current) || {}).cleId || '';
    // 0.100.0-alpha.1 : les copies libérées gardent leur référence dans le dossier (elles ne peuvent pas être renvoyées d'ici)
    if ((e.docsCle || '') !== cleNow && Object.keys(e.docsLiberes).length) { try { await docsRapatrier(); } catch (er) { /* ce qui reste garde sa référence */ } e.docsLiberes = { ...(etatRef.current.docsLiberes || {}) }; } // réglage du chiffrement changé : copies libérées remises ici tant que la clé d'avant est sur l'appareil
    if ((e.docsCle || '') !== cleNow) { const garde = {}; Object.keys(e.docsLiberes).forEach((k) => { if (e.docsDistants[k]) garde[k] = e.docsDistants[k]; }); e.docsDistants = garde; e.docsCle = cleNow; } // chiffrement activé ou mot de passe changé : documents renvoyés chiffrés
    try {
      stabSynchroDebut(); try { r = await logoOccupation(() => cloudSynchroniser(P, e.dossier, e, hote(e0), opts)); } finally { stabSynchroFin(); } // 0.84.0-alpha.1 : enregistreur de stabilité // 0.65.0-alpha.1 : logo en chargement si c'est long
      // 0.103.0-alpha.2 : dossier remplacé depuis un autre appareil, ou jeu d'exemple ici — rien n'a été reçu ni envoyé : la synchronisation
      // attend le choix de la personne (bandeau de tous les écrans, Sauvegarde & Drive)
      if (r && r.attente) { setEtat((cur) => (memeLien(cur, e0) ? { ...cur, suspendu: true, attente: r.attente } : cur)); setStatut(''); setMessage(''); return r; }
      reporter(e0, e, r && r.interrompu ? {} : { derniereSync: nowISO(), echecDepuis: '', echecMotif: '', echecMessage: '' }); setStatut('ok'); setMessage(''); setClair(false); setPorteeCourte(false);
      // 0.58.0-alpha.2 : verdicts des documents reçus calculés ici (jamais repris du fichier), refus notés au journal de sécurité
      if (r && (Object.keys(r.docsGardes || {}).length || (r.docsRefuses || []).length)) {
        const d0 = clone(dbRef.current); gardeDocsNoter(d0, r.docsGardes || {});
        if ((r.docsRefuses || []).length) gardeJournaliser(d0, r.docsRefuses.map((id) => { const x = (d0.docs || []).find((y) => y.id === id) || {}; const g = (r.docsGardes || {})[id] || {}; return { statut: 'refuse', usage: 'document', nom: x.nom || id, taille: x.taille || 0, raisons: g.notes || ['document refusé'], appareil: appareilNom() }; }));
        applyDb(d0); if ((r.docsRefuses || []).length) toast(`🛡 ${pl(r.docsRefuses.length, 'document reçu refusé', 'documents reçus refusés')} (en clair ou dangereux) — Paramètres › Sécurité des importations.`, 'bad');
      }
      if (r && r.quarantaine && r.quarantaine.n) toast(`🛡 ${pl(r.quarantaine.n, 'changement de sécurité reçu mis', 'changements de sécurité reçus mis')} en attente : un administrateur doit décider (Paramètres › Sauvegarde & Drive).`, 'bad');
      if (r && r.clairEcrase) toast('Fichier en clair du dossier remplacé par la version chiffrée de cet appareil.');
      // 0.124.0-alpha.1
      if (r && r.remplace) toast(r.copie ? `Contenu du dossier « ${e.dossier.nom} » remplacé par les données de cet appareil. L’ancien contenu est gardé dans le dossier : ${r.copie}.` : `Contenu du dossier « ${e.dossier.nom} » remplacé par les données de cet appareil.`);
      // 0.125.0-alpha.1 : copies en clair retirées du dossier (bilan détaillé sous la carte du chiffrement)
      if (r && (r.clairDocs || r.clairHistorique)) toast(`Copies en clair retirées du dossier relié : ${r.clairDocs + r.clairHistorique} fichier(s).`);
      if (r && r.clairEchecs) toast(clairBilanPhrases({ echecs: r.clairEchecs }).join(' '), 'warn');
      if (r && r.desarmes) toast(`🛡 Dossier relié : ${pl(r.desarmes, 'PDF remplacé', 'PDF remplacés')} par la copie désarmée.`); // 0.184.0-alpha.1
      if (r && r.histoRetirees) toast(r.histoRetirees === 1 ? 'Une ancienne copie de la base retirée du dossier.' : `${r.histoRetirees} anciennes copies de la base retirées du dossier.`); // 0.203.0-alpha.1 (audit L2-04)
      { const hx = cloudHorlogeTexte(cloudHorlogeEcart()); if (hx && !cloudHorlogeDite.fait) { cloudHorlogeDite.fait = true; toast(hx, 'bad'); } } // 0.203.0-alpha.1 (audit L2-05)
      if (r && r.rechiffres) toast(`${pl(r.rechiffres, 'document du dossier rechiffré', 'documents du dossier rechiffrés')} avec le nouveau mot de passe de l’équipe.`);
      if (r && (r.docsAutreCle || []).length) toast(r.docsAutreCle.length === 1 ? 'Un document du dossier n’est pas encore rechiffré avec le nouveau mot de passe : il arrivera après son rechiffrement par un autre appareil.' : `${r.docsAutreCle.length} documents du dossier ne sont pas encore rechiffrés avec le nouveau mot de passe : ils arriveront après leur rechiffrement par un autre appareil.`, 'warn');
      if (r && r.protege) toast(`🛡 Synchronisation : ${r.protege.manquants} des ${r.protege.total} éléments manquaient d’un côté. Rien n’a été supprimé : les deux versions ont été réunies.`, 'warn');
      if (r.adopte) { toast(`Données du dossier « ${e.dossier.nom} » reprises sur cet appareil.`); appareilDocsPurger(dbRef.current); } // 0.82.0-alpha.1 : documents de l'ancienne base (jeu d'exemple) effacés
      else if (r.recu && !r.recu.identique && r.recu.nRecus) toast(`☁ ${P.nom} : ${syncResume(r.recu.recus)} reçu${r.recu.nRecus > 1 ? 's' : ''}${e.ecritPar ? ` (${e.ecritPar})` : ''}${r.recu.conflits.length ? ` · ${pl(r.recu.conflits.length, 'conflit')} au journal` : ''}.`);
      // 0.87.0-alpha.1 (audit F-C2) : réunion sans version commune — suppressions faites ailleurs appliquées grâce aux marques
      if (r.recu && r.premier && (r.recu.marquesRetirees || r.recu.marquesGardees)) toast(`Synchronisation sans version commune : ${r.recu.marquesRetirees} élément(s) supprimé(s) ailleurs retiré(s) ici, ${r.recu.marquesGardees} modifié(s) depuis gardé(s) (journal des conflits).`, 'warn');
      if (r.recu && r.recu.doublons && r.recu.doublons.length) toast(`Deux lots portent le même code (${r.recu.doublons.join(', ')}) : renommez l’un d’eux.`, 'bad');
      { const DA = ((r.recu && r.recu.doublonsCodes) || []).filter((x) => x.cle !== 'lots').map((x) => x.code); if (DA.length) toast(`Numéros en double après la réunion (${DA.slice(0, 5).join(', ')}) : voyez le journal des conflits.`, 'warn'); } // 0.198.0-alpha.1 (audit T-03)
    } catch (er0) {
      const er = cloudErreur(er0); const motif = er0 && er0.chiffre ? 'chiffre' : er.auth ? 'auth' : er.plein ? 'plein' : er.reseau ? 'reseau' : 'erreur';
      // 0.203.0-alpha.1 (audit L2-03) : premier échec depuis la dernière réussite gardé (bandeau après une heure, rappel de sauvegarde après plusieurs jours)
      reporter(e0, e, { echecDepuis: etatRef.current.echecDepuis || nowISO(), echecMotif: motif, echecMessage: motif === 'erreur' && er.introuvable ? 'Dossier introuvable (supprimé, déplacé ou plus partagé) : choisissez-en un autre.' : String((er0 && er0.chiffre ? er0.message : er.message) || '') });
      if (er0 && er0.chiffre) { setStatut('chiffre'); setMessage(er0.message || 'Fichier chiffré : mot de passe de l’équipe nécessaire.'); setClair(!!er0.clair); }
      else if (er.auth) { setStatut('reconnecter'); setMessage(er.message || 'Connexion à renouveler.'); }
      else if (er.plein) { setStatut('plein'); setMessage(P.local ? 'Il n’y a plus de place sur le disque ou le dossier partagé : vos saisies restent sur cet appareil.' : `Votre ${P.nom} est plein : vos saisies restent sur cet appareil. Faites de la place et videz sa corbeille.`); }
      else if (er.reseau) { setStatut('hors-ligne'); setMessage('Pas de réseau ou service indisponible : vos saisies restent ici et partiront dès son retour.'); }
      else if (er.introuvable && P.portees && P.id === 'google' && cloudPortee('google') === 'reduite') { setStatut('erreur'); setPorteeCourte(true); setMessage(`Avec l’accès réduit, Œnotrack ne voit pas le dossier « ${e.dossier.nom} » : il a été créé hors d’Œnotrack ou par une autre personne. Passez à l’accès étendu, ou choisissez un dossier créé par Œnotrack.`); }
      else if (er.introuvable) { setStatut('erreur'); setMessage('Dossier introuvable (supprimé, déplacé ou plus partagé) : choisissez-en un autre.'); }
      else { setStatut('erreur'); setMessage(er.message || 'Synchronisation impossible.'); }
    } finally {
      setRechiffre(null); setNettoyage(null); enCours.current = false; if (encore.current) { const o = encore.current; encore.current = null; setTimeout(() => synchroRef.current(o), 400); }
    }
    return r;
  };
  /* ---------- 0.100.0-alpha.1 : documents « à la demande » (30d-docs-demande.js) ----------
     La copie locale d'un document déjà envoyé dans le dossier relié peut être libérée : il reste listé, noté dans etat.docsLiberes, et se
     relit dans le dossier à l'ouverture. Jamais pendant une synchronisation (elle retéléchargerait ce qui vient d'être libéré). */
  const docsCache = useRef({ m: new Map(), octets: 0 });
  const docDe = (id) => ((dbRef.current && dbRef.current.docs) || []).find((d) => d.id === id) || null;
  const finEnCours = () => { enCours.current = false; if (encore.current) { const o = encore.current; encore.current = null; setTimeout(() => synchroRef.current(o), 400); } };
  const docRefDistante = async (P, e, d) => {
    const ref = (e.docsDistants || {})[d.id]; if (ref) return ref;
    const R = await P.listerDocs(e.dossier); const noms = Object.keys(R).filter((n) => docIdDistant(n) === d.id); const n = noms.find((x) => /\.chiffre$/i.test(x)) || noms[0]; return n ? R[n] : null;
  };
  const docLireDistant = async (id) => {
    const e = etatRef.current; const P = e.fournisseur ? CLOUD_FOURNISSEURS[e.fournisseur] : null; const d = docDe(id); const nom = (d && d.nom) || 'document';
    if (!P || !e.dossier || !d) throw { enLigne: true, message: `« ${nom} » n’est plus sur cet appareil et aucun dossier n’est relié : reliez de nouveau le dossier où il est gardé (Paramètres › Sauvegarde & Drive).` };
    const c = docsCache.current.m.get(id); if (c) return c;
    try {
      const ref = await docRefDistante(P, e, d); const b = ref ? await P.lireDoc(e.dossier, ref) : null;
      if (!b) throw { enLigne: true, message: `« ${nom} » est introuvable dans le dossier « ${e.dossier.nom} » (${P.nom}).` };
      // copie d'un document déjà admis sur cet appareil : déchiffrée avec la clé de l'appareil si elle est chiffrée, acceptée en clair même
      // si le chiffrement a été activé depuis (elle date d'avant), puis repassée par la garde des importations
      let u = new Uint8Array(await b.arrayBuffer());
      if (octetsChiffres(u)) {
        const k = await chiffrementCleAppareil(null); if (!k) throw { enLigne: true, message: `« ${nom} » est chiffré : saisissez le mot de passe de l’équipe sur cet appareil (Paramètres › Sauvegarde & Drive › Chiffrement).` };
        try { u = await dechiffrerOctets(k, u); } catch (erk) { throw { enLigne: true, message: `« ${nom} » est chiffré avec un autre mot de passe de l’équipe que celui de cet appareil : saisissez le mot de passe qui était en vigueur quand il a été envoyé.` }; }
      }
      let v; try { v = await gardeAnalyser(u, nom, 'document', GARDE_OUTILS); } catch (erg) { v = { statut: 'refuse' }; }
      if (v.statut === 'refuse') throw { enLigne: true, message: `« ${nom} » a été refusé par la protection des importations.` };
      const blob = new Blob([v.octets || u], v.type ? { type: v.type } : (d.mime ? { type: d.mime } : {}));
      const K = docsCache.current; if (blob.size <= DOC_DISTANT_CACHE_MAX / 4) { while (K.octets + blob.size > DOC_DISTANT_CACHE_MAX && K.m.size) { const k0 = K.m.keys().next().value; K.octets -= K.m.get(k0).size; K.m.delete(k0); } K.m.set(id, blob); K.octets += blob.size; }
      return blob;
    } catch (er0) {
      if (er0 && er0.enLigne) throw er0; if (er0 && er0.chiffre) throw { enLigne: true, message: er0.message };
      const er = cloudErreur(er0);
      throw { enLigne: true, message: er.auth ? `« ${nom} » est gardé dans ${P.nom} : reconnectez-vous pour l’ouvrir.` : er.reseau ? `« ${nom} » est gardé dans ${P.nom} : une connexion est nécessaire pour l’ouvrir.` : `Lecture de « ${nom} » impossible dans ${P.nom}.` };
    }
  };
  // o = { octets (place à gagner ; absent : tout ce qui peut être libéré), quoi: 'archives', ids, auto } → nombre de copies libérées
  const docsLiberer = async (o) => {
    o = o || {}; const e0 = etatRef.current; const P = e0.fournisseur ? CLOUD_FOURNISSEURS[e0.fournisseur] : null;
    if (!P || !e0.dossier || integre || e0.suspendu || enCours.current) return 0;
    enCours.current = true;
    try {
      const A = docsAppareilLire(); const a = { locaux: new Set(await docKeys()), distants: e0.docsDistants || {}, liberes: e0.docsLiberes || {}, gardes: A.gardes, ouverts: A.ouverts };
      const L = o.ids ? docsLiberables(dbRef.current, a).filter((x) => o.ids.includes(x.id)) : docsALiberer(dbRef.current, a, o.octets, o.quoi);
      if (!L.length) return 0;
      const R = await P.listerDocs(e0.dossier); const la = new Set(Object.keys(R).map((n) => docIdDistant(n))); // présence vérifiée dans le dossier avant de retirer la copie locale
      const lib = {}; let n = 0; let oct = 0;
      for (const x of L) { if (!la.has(x.id)) continue; try { await docDel(x.id); lib[x.id] = nowISO(); n += 1; oct += x.taille; } catch (er) { /* suivant */ } }
      if (n) { setEtat((cur) => (memeLien(cur, e0) ? { ...cur, docsLiberes: { ...(cur.docsLiberes || {}), ...lib } } : cur)); if (o.auto) { const msg = `Place libérée sur cet appareil : ${n} document(s) déjà dans ${P.nom} (${docTaille(oct)}) se téléchargeront à l’ouverture.`; setTimeout(() => toast(msg, 'warn'), 1800); } } // après le message de l'action en cours (un seul message à la fois)
      return n;
    } catch (er0) { if (o.auto) return 0; const er = cloudErreur(er0); throw { message: er.auth ? `Reconnectez-vous à ${P.nom} pour libérer de la place.` : er.reseau ? 'Une connexion est nécessaire pour vérifier les documents du dossier avant de libérer de la place.' : er.message || 'Libération impossible.' }; }
    finally { finEnCours(); }
  };
  // documents gardés seulement dans le dossier remis sur l'appareil (tous, ou ceux de ids) → { n, reste, message }
  const docsRapatrier = async (ids) => {
    const e0 = etatRef.current; const lib0 = e0.docsLiberes || {}; const L = (ids || Object.keys(lib0)).filter((id) => lib0[id]); const faits = []; let message = '';
    for (const id of L) {
      if (!docDe(id)) { faits.push(id); continue; } // plus cité par la base : rien à remettre
      try { const b = await docLireDistant(id); await docPutBrut(id, b); faits.push(id); const K = docsCache.current; if (K.m.has(id)) { K.octets -= K.m.get(id).size; K.m.delete(id); } }
      catch (er) { message = docErreurCause(er) === 'quota' ? 'Place insuffisante sur cet appareil pour y remettre le document.' : (er && er.enLigne && er.message) || 'Lecture du document impossible.'; if (docErreurCause(er) === 'quota') break; }
    }
    if (faits.length) setEtat((cur) => { if (!memeLien(cur, e0)) return cur; const nl = { ...(cur.docsLiberes || {}) }; faits.forEach((id) => { delete nl[id]; }); return { ...cur, docsLiberes: nl }; });
    return { n: faits.length, reste: L.length - faits.length, message };
  };
  const synchroRef = useRef(synchroniser); synchroRef.current = synchroniser;
  const lier = async (fid, dossier, mode) => {
    // 0.100.0-alpha.1 : changement de dossier — les documents gardés seulement dans l'ancien dossier sont d'abord remis sur l'appareil
    { const c0 = etatRef.current; if (c0.dossier && Object.keys(c0.docsLiberes || {}).length && !memeLien(c0, { fournisseur: fid, dossier })) { const x = await docsRapatrier(); if (x.reste) { toast(`${x.reste} document(s) ne sont que dans le dossier « ${c0.dossier.nom} » et n’ont pas pu être remis sur cet appareil : dossier inchangé.`, 'bad'); setChoix(null); return; } } }
    const P = CLOUD_FOURNISSEURS[fid]; let compte = etatRef.current.compteAttente || null; try { compte = await P.compte(); } catch (e) { /* facultatif */ }
    setEtat({ fournisseur: fid, dossier, compte, ...CLOUD_ETAT_NEUF, docsDistants: {}, historiqueJour: '', derniereSync: '', suspendu: false, compteAttente: null });
    setChoix(null); setMessage('');
    const r = await synchroRef.current({ adopter: mode === 'adopter', reunir: mode === 'reunir' /* 0.203.0-alpha.1 (audit L1-01) */, remplacer: mode === 'remplacer' }); // 0.124.0-alpha.1 : « remplacer »
    // 0.126.0-alpha.2 : mise en attente dès le reliage (le dossier contient le jeu d'exemple…) — dite aussitôt, jamais « relié »
    if (r && r.attente) { const t = syncRemplacementTexte(r.attente, dossier.nom); if (t) toast(t.texte, 'bad'); return; }
    if (r && !r.adopte && !r.remplace) toast(r.recu && !r.recu.identique ? `Dossier « ${dossier.nom} » relié : données réunies avec celles de cet appareil. Pour revenir en arrière : Paramètres › Sécurité des importations › Points de restauration, « Avant réunion sans version commune avec le dossier ».` : `Dossier « ${dossier.nom} » relié : Œnotrack y enregistre maintenant ses données.`);
  };
  // connexion (dans un clic : Google ouvre une fenêtre, Microsoft et Dropbox passent par leur page puis reviennent ici)
  // 0.92.0-alpha.1 (audit S-M3) : o.portee = « reduite » | « etendue » (droits demandés au service) ; absente = celle déjà notée
  const connecter = async (fid, o) => {
    const P = CLOUD_FOURNISSEURS[fid];
    try {
      if (P.local) { const d = await P.connecter(); setChoix({ fournisseur: fid, local: d }); return; } // dossier de l'ordinateur ou réseau
      await P.connecter(o);
      if (fid === 'google') {
        let c = null; try { c = await P.compte(); } catch (e) { c = null; } const e0 = etatRef.current;
        if (e0.fournisseur === fid && e0.dossier) {
          // accès réduit : le dossier relié doit avoir été créé par Œnotrack avec ce compte, sinon il n'est plus visible
          let vu = true; if (cloudPortee('google') === 'reduite') { try { vu = await P.accessible(e0.dossier); } catch (e) { vu = true; } }
          setPorteeCourte(!vu);
          if (!vu) { setStatut('erreur'); setMessage(`Avec l’accès réduit, Œnotrack ne voit pas le dossier « ${e0.dossier.nom} » : il a été créé hors d’Œnotrack ou par une autre personne. Passez à l’accès étendu, ou choisissez un dossier créé par Œnotrack.`); }
          else { setStatut(''); synchroRef.current(); toast('Google Drive reconnecté.'); }
        } else { setEtat({ compteAttente: c }); setChoix({ fournisseur: fid }); }
      }
    } catch (er) { if (er && er.annule) toast(er.message || 'Connexion annulée.'); else toast((er && er.message) || 'Connexion impossible.', 'bad'); }
  };
  // changer les droits donnés au service : Google — l'autorisation d'avant est retirée chez Google puis redemandée avec la nouvelle portée ;
  // OneDrive — nouvelle connexion (page de Microsoft) ; rien dans la base
  const changerPortee = async (portee) => {
    const e0 = etatRef.current; const P = e0.fournisseur ? CLOUD_FOURNISSEURS[e0.fournisseur] : null; if (!P || !P.portees || !CLOUD_PORTEES.includes(portee)) return;
    if (P.id === 'google') { /* 0.203.0-alpha.1 : l'étendre ne retire rien (les autres appareils restent reliés) */ if (portee === 'reduite') await GD.revoquer(portee); await connecter(P.id, { portee }); if (!(jetonsLire('google') || {}).acces) { setStatut('reconnecter'); setMessage('Connexion à Google Drive à refaire pour appliquer le nouvel accès.'); } return; }
    await connecter(P.id, { portee });
  };
  const reconnecter = async () => {
    const e0 = etatRef.current; const P = e0.fournisseur ? CLOUD_FOURNISSEURS[e0.fournisseur] : null; if (!P) return;
    if (P.renouveler) { try { await P.renouveler(); setStatut(''); synchroRef.current(); } catch (er) { toast((er && er.message) || 'Accès refusé.', 'bad'); } return; }
    await connecter(P.id);
  };
  // 0.92.0-alpha.1 (audit S-m10) : le jeton est révoqué chez le service quand il le permet (Google, Dropbox) ; sinon l'interface dit où le faire
  const deconnecter = async (o) => {
    // 0.100.0-alpha.1 : des documents ne sont plus que dans ce dossier → remis d'abord sur l'appareil ; impossible : la personne décide
    if (!(o && o.forcer) && Object.keys(etatRef.current.docsLiberes || {}).length) { const x = await docsRapatrier(); if (x.reste) return { bloque: x.reste, message: x.message }; }
    const P = F; let r = null; if (P) { try { r = await P.deconnecter(); } catch (e) { r = null; } } setEtat(() => ({})); setStatut(''); setMessage(''); setPorteeCourte(false); toast('Œnotrack n’utilise plus ce dossier : les données restent sur cet appareil et dans le dossier.'); if (r && r.message) toast(r.message, 'warn'); return { ok: true }; };
  const changerDossier = () => { if (F) setChoix({ fournisseur: F.id }); };
  const suspendre = () => { if (etatRef.current.dossier) setEtat({ suspendu: true }); };
  // 0.82.0-alpha.1 : réinitialisation ou import d'une sauvegarde — cet appareil n'utilise plus le dossier (son contenu n'est pas touché,
  // la connexion au service reste) ; le relier de nouveau est un premier contact
  const delier = () => { setEtat(() => ({})); setStatut(''); setMessage(''); setClair(false); setChoix(null); setPorteeCourte(false); };
  const reprendre = async (mode) => {
    setEtat({ ...CLOUD_ETAT_NEUF, suspendu: false });
    const r = await synchroRef.current({ adopter: mode === 'adopter', reunir: mode === 'reunir', remplacer: mode === 'remplacer' });
    // 0.126.0-alpha.2 (choix validé) : rappel du retour en arrière après une réunion sans version commune
    if (r && !r.attente && r.premier && r.recu && !r.recu.identique) toast('Données réunies avec celles du dossier. Pour revenir en arrière : Paramètres › Sécurité des importations › Points de restauration, « Avant réunion sans version commune avec le dossier ».');
  }; // 0.124.0-alpha.1 : « remplacer » (administrateurs) // 0.103.0-alpha.2 : « réunir » est un choix exprès (plus de mise en attente)
  // 0.184.0-alpha.1 : marque du jeu d'exemple retirée sur cet appareil — dossier vide ou au jeu d'exemple : la synchronisation reprend (le jeu
  // d'exemple du dossier n'est toujours jamais réuni) ; dossier rempli entre-temps par de vraies données : la personne choisit
  const reprendreMienne = async () => {
    const e0 = etatRef.current; const P = e0.fournisseur ? CLOUD_FOURNISSEURS[e0.fournisseur] : null; if (!P || !e0.dossier) return null;
    try {
      const i = await P.infoBase(e0.dossier); const r = i ? await P.lireBase(e0.dossier) : null;
      if (r) { const s = lireSauvegarde(await sauvTexteEntree(r.texte, false, dbRef.current)); if (!syncExempleDossier(dbRef.current, s.db)) { setEtat({ suspendu: true, attente: { motif: 'remplace', nature: 'miennesIci', le: '', par: '' } }); return null; } }
    } catch (er) { toast((er && er.message) || 'Le dossier n’a pas pu être lu : réessayez quand la connexion sera revenue.', 'bad'); return null; }
    return reprendre('reunir');
  };
  const enregistrerConfig = (cfg) => { try { window.localStorage.setItem(CLOUD_CONFIG_KEY, JSON.stringify(cfg)); } catch (e) { /* ignoré */ } const c = cloudConfig(); setConfig(c); return c; };

  // au démarrage : identifiants (config.json), retour d'une connexion Microsoft / Dropbox
  useEffect(() => {
    let vivant = true;
    (async () => {
      const c = await cloudChargerConfig(); if (!vivant) return; setConfig(c);
      if (integre) return;
      const P0 = etatRef.current.fournisseur && CLOUD_FOURNISSEURS[etatRef.current.fournisseur]; if (P0) P0.precharger();
      const r = await cloudRetourConnexion(); if (!r || !vivant) return;
      if (r.erreur) { toast(r.erreur, 'bad'); return; }
      const P = CLOUD_FOURNISSEURS[r.fournisseur]; let compte = null; try { compte = await P.compte(); } catch (e) { compte = null; }
      const e0 = etatRef.current;
      if (e0.fournisseur === r.fournisseur && e0.dossier) { setEtat({ compte: compte || e0.compte }); setStatut(''); toast(`${P.nom} reconnecté.`); synchroRef.current(); }
      else { setEtat({ compteAttente: compte }); setChoix({ fournisseur: r.fournisseur }); }
    })();
    return () => { vivant = false; };
  }, []);
  // synchronisation automatique : à l'ouverture, toutes les 30 s, au retour sur la page ou du réseau, 3 s après chaque saisie
  useEffect(() => {
    if (!lie || etat.suspendu) return undefined;
    const tick = () => { if (document.visibilityState === 'visible') synchroRef.current(); };
    const t = setInterval(tick, 30000); window.addEventListener('focus', tick); window.addEventListener('online', tick); document.addEventListener('visibilitychange', tick); tick();
    return () => { clearInterval(t); window.removeEventListener('focus', tick); window.removeEventListener('online', tick); document.removeEventListener('visibilitychange', tick); };
  }, [lie, etat.suspendu, etat.fournisseur, etat.dossier && etat.dossier.id]);
  useEffect(() => { if (!lie || etat.suspendu || empreinte === etat.empreinteDistante) return undefined; const t = setTimeout(() => synchroRef.current(), 3000); return () => clearTimeout(t); }, [lie, etat.suspendu, empreinte, etat.empreinteDistante]);

  // Google donne un jeton d'une heure. 0.69.0-alpha.1 : plus de fenêtre au clic (pastille seule) ; 0.74.0-alpha.2 : bandeau sur tous
  // les écrans ; 0.74.0-alpha.3 (choix validé « Au premier clic ») : jeton expiré → le premier clic dans Œnotrack ouvre la fenêtre de
  // Google (elle se referme seule si l'on est connecté à Google), jamais dans un champ de saisie ni sur l'écran de connexion ou de
  // verrouillage (cloudClicRenouvelle), au plus une fois par heure (CLOUD_RENOUV_MIN_MS), même sans saisie à envoyer
  // (syncRenouvClicAOuvrir, 32c). Fenêtre fermée ou refusée : le bandeau et la pastille restent en secours.
  useEffect(() => {
    if (!lie || etat.fournisseur !== 'google' || etat.suspendu) return undefined;
    const clic = (ev) => {
      const j = jetonsLire('google') || {}; const maintenant = Date.now();
      if (!syncRenouvClicAOuvrir({ fournisseur: 'google', lie: true, suspendu: !!etatRef.current.suspendu, permis: cloudClicRenouvelle(ev && ev.target), durable: !!j.refresh, exp: j.exp || 0, maintenant, dernier: cloudRenouvDernier.t, minMs: CLOUD_RENOUV_MIN_MS })) return;
      cloudRenouvDernier.t = maintenant;
      GD.connecter({ fenetre: true }).then(() => { setStatut(''); setMessage(''); synchroRef.current(); toast('Google Drive reconnecté : synchronisation reprise.'); }).catch(() => null);
    };
    document.addEventListener('click', clic, true); return () => document.removeEventListener('click', clic, true);
  }, [lie, etat.fournisseur, etat.suspendu]);
  useEffect(() => {
    if (!lie || etat.fournisseur !== 'google' || etat.suspendu) return undefined;
    const t = setInterval(() => { const j = jetonsLire('google'); if (j && j.exp && j.exp <= Date.now() && !j.refresh) { /* 0.95.0-alpha.1 : connexion durable — renouvelée seule à la synchronisation suivante */ /* 0.74.0-alpha.2 : même sans rien à envoyer (rien n'est reçu non plus) */ setStatut((s0) => (s0 === 'reconnecter' ? s0 : 'reconnecter')); setMessage('Connexion Google à renouveler : vos saisies restent sur cet appareil et celles des autres appareils n’arrivent pas.'); } }, 30000);
    return () => clearInterval(t);
  }, [lie, etat.fournisseur, etat.suspendu]);
  // 0.100.0-alpha.1 : état montré aux listes de documents ; marques sans objet retirées ; un document devenu protégé (FDS remise en vigueur,
  // document épinglé) dont la copie est libérée est remis sur l'appareil
  const liberesSig = Object.keys(etat.docsLiberes || {}).sort().join('|');
  useEffect(() => { DOC_DISTANT.lie = !!lie && !etat.suspendu; DOC_DISTANT.nom = F ? F.nom : ''; DOC_DISTANT.liberes = etat.docsLiberes || {}; DOC_DISTANT.lire = (id) => DOCS_HOTE.lire(id); DOC_DISTANT.liberer = (o) => DOCS_HOTE.liberer(o); DOC_DISTANT.rapatrier = (ids) => DOCS_HOTE.rapatrier(ids); DOC_DISTANT.envoye = (id) => !!(etatRef.current.docsDistants || {})[id]; /* 0.183.0-alpha.1 */ docsDemandeSignaler(); }, [lie, etat.suspendu, liberesSig, Object.keys(etat.docsDistants || {}).length, F && F.id]);
  const docsSig = useMemo(() => (liberesSig ? (db.docs || []).filter((d) => (etat.docsLiberes || {})[d.id]).map((d) => `${d.id}:${d.cat}:${d.archive ? 1 : 0}`).join('|') : ''), [db.docs, liberesSig]);
  const rapatEssais = useRef({});
  useEffect(() => {
    if (!liberesSig) return undefined;
    const voir = () => {
      const lib = etatRef.current.docsLiberes || {}; const ids = new Set(((dbRef.current && dbRef.current.docs) || []).map((d) => d.id)); const morts = Object.keys(lib).filter((k) => !ids.has(k));
      if (morts.length) setEtat((cur) => { const nl = { ...(cur.docsLiberes || {}) }; morts.forEach((k) => { delete nl[k]; }); return { ...cur, docsLiberes: nl }; });
      if (!lie || etatRef.current.suspendu) return;
      const A = docsAppareilLire(); const aRemettre = Object.keys(lib).filter((k) => { const d = docDe(k); return d && (docFdsEnVigueur(d) || A.gardes[k]) && (rapatEssais.current[k] || 0) < 3; });
      if (aRemettre.length) { aRemettre.forEach((k) => { rapatEssais.current[k] = (rapatEssais.current[k] || 0) + 1; }); docsRapatrier(aRemettre).catch(() => null); }
    };
    const t = setTimeout(voir, 1500); window.addEventListener(DOCS_DEMANDE_EVT, voir); return () => { clearTimeout(t); window.removeEventListener(DOCS_DEMANDE_EVT, voir); };
  }, [lie, etat.suspendu, liberesSig, docsSig]);
  const aEnvoyer = lie && !etat.suspendu && empreinte !== etat.empreinteDistante;
  DOCS_HOTE.lire = docLireDistant; DOCS_HOTE.liberer = docsLiberer; DOCS_HOTE.rapatrier = docsRapatrier;
  cloudRenouvAEnvoyer.current = aEnvoyer;
  return { etat, statut, message, config, choix, setChoix, integre, lie, F, aEnvoyer, clair, rechiffre, nettoyage, ecraserClair: () => synchroRef.current({ ecraserClair: true }), connecter, reconnecter, deconnecter, changerDossier, changerPortee, porteeCourte, lier, suspendre, delier, reprendre, reprendreMienne /* 0.184.0-alpha.1 */, docsLiberer, docsRapatrier, synchroniser: () => synchroRef.current({}), enregistrerConfig, fermerChoix: () => { setChoix(null); setEtat({ compteAttente: null }); } };
}

// 0.92.0-alpha.1 (audit S-M4) : dossier neuf et chiffrement de l'équipe inactif — proposé fortement avant d'y enregistrer la base
function DossierChiffrerAvant() {
  const { db, uid, secu } = useApp(); if (chiffrementReglage(db)) return <div data-dossier-chiffre=""><Notice tone="ok" title="Dossier chiffré">Le chiffrement de l’équipe est actif : le dossier ne contiendra que des fichiers illisibles sans le mot de passe commun.</Notice></div>;
  const autorise = !secu || peut(db, uid, 'sauvegarde');
  return (<div data-dossier-chiffrer=""><Notice tone="warn" title="Chiffrez le dossier avant de l’utiliser (recommandé)">
    <span className="block">Sans chiffrement, la base est enregistrée en clair dans ce dossier : le service et toute personne qui accède au dossier peuvent la lire, avec les empreintes des mots de passe et le journal des accès.</span>
    {autorise ? <span className="mt-2 block"><ChiffrerDossierBtn size="sm" data-dossier-chiffrer-btn="" /></span> : <span className="mt-1 block text-xs">Réglage commun : un profil « Sauvegardes et Drive » peut activer le chiffrement.</span>}
  </Notice></div>);
}
// 0.124.0-alpha.1 (choix validé « administrateur seulement ») : « Remplacer le contenu du dossier par les données de cet appareil » — la
// confirmation exige de taper le nom du dossier ; l'ancien contenu est copié dans historique/ avant (sinon rien n'est remplacé)
function RemplacerDossierSheet({ nom, onConfirmer, onClose }) {
  const [tape, setTape] = useState(''); const [busy, setBusy] = useState(false); const ok = syncNomConfirme(tape, nom);
  const go = async () => { if (!ok || busy) return; setBusy(true); try { await onConfirmer(); } finally { setBusy(false); } };
  return (
    <Sheet title="Remplacer le contenu du dossier ?" sub={nom} onClose={onClose} footer={<><Btn onClick={onClose} data-remplacer-annuler="">Annuler</Btn><Btn kind="danger" disabled={!ok || busy} onClick={go} data-remplacer-ok="">{busy ? 'Remplacement…' : 'Remplacer le contenu du dossier'}</Btn></>}>
      <div className="space-y-3" data-remplacer-dossier="">
        <Notice tone="warn" title="Les données de cet appareil remplacent celles du dossier">
          <span className="block">{`Le dossier « ${nom} » contiendra seulement les données de cet appareil. Ce que les autres appareils y ont enregistré et que cet appareil n’a pas disparaît du dossier.`}</span>
          <span className="mt-1 block">Une copie de l’ancien contenu est d’abord gardée dans le dossier, sous « historique ». Sans cette copie, rien n’est remplacé.</span>
          <span className="mt-1 block">Les autres appareils le verront à leur prochaine synchronisation : chacun choisira de reprendre les nouvelles données ou de les réunir avec les siennes.</span>
        </Notice>
        <Field label={`Pour confirmer, tapez le nom du dossier : ${nom}`}><input className="inp" value={tape} onChange={(e) => setTape(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') go(); }} aria-label="Nom du dossier à confirmer" data-remplacer-nom="" autoComplete="off" /></Field>
      </div>
    </Sheet>
  );
}
/* ---------- choix du dossier sur le Drive ---------- */
function DossierChoix() {
  const { cloud, db, uid, resetEmpty, confirm } = useApp(); const ch = cloud.choix; const P = ch ? CLOUD_FOURNISSEURS[ch.fournisseur] : null; const [remplacer, setRemplacer] = useState(false);
  const [vue, setVue] = useState('mon'); const [chemin, setChemin] = useState([]); const [liste, setListe] = useState(null); const [err, setErr] = useState('');
  const [info, setInfo] = useState(undefined); const [nouveau, setNouveau] = useState(''); const [busy, setBusy] = useState(false);
  const [dosEx, setDosEx] = useState(null); // 0.133.0-alpha.1 : le dossier choisi contient-il le jeu d'exemple ? (null = inconnu : chiffré sans clé, illisible)
  const courant = ch && ch.local ? ch.local : chemin.length ? chemin[chemin.length - 1] : null;
  const charger = async () => {
    if (!P || (ch && ch.local)) return; setListe(null); setErr('');
    try { setListe(await P.dossiers(vue === 'partages' && !chemin.length ? 'partages' : courant)); } catch (e) { setErr((e && e.message) || 'Liste des dossiers indisponible.'); setListe([]); }
  };
  useEffect(() => { charger(); }, [ch && ch.fournisseur, vue, chemin.length]);
  useEffect(() => { let vivant = true; setInfo(undefined); if (!P || !courant) return undefined; (async () => { try { const x = await P.infoBase(courant); if (vivant) setInfo(!!x); } catch (e) { if (vivant) setInfo(null); } })(); return () => { vivant = false; }; }, [ch && ch.fournisseur, courant && courant.id]);
  // 0.133.0-alpha.1 : dossier qui contient déjà des données → lu (déchiffré avec la clé de l'équipe si elle est sur l'appareil) pour dire
  // dès ici qu'il porte le jeu d'exemple (avant : dit seulement après le clic, par la mise en attente) ; rien n'est écrit
  useEffect(() => { let vivant = true; setDosEx(null); if (!P || !courant || !info) return undefined; (async () => { try { const r = await P.lireBase(courant); if (!r) return; const s = lireSauvegarde(await sauvTexteEntree(r.texte, false, null)); if (vivant) setDosEx(syncExempleDossier(db, s.db)); } catch (e) { /* inconnu : la synchronisation le dira */ } })(); return () => { vivant = false; }; }, [ch && ch.fournisseur, courant && courant.id, info]);
  if (!ch || !P) return null;
  const vide = baseVide(db) && !baseReglages(db).length; const exemple = !!db.meta.exemple; // 0.203.0-alpha.1 (audit L1-01) : appareil déjà réglé — les deux choix sont proposés
  const creer = async () => { const n = nouveau.trim(); if (!n) return; setBusy(true); try { const d = await P.creerDossier(courant, n); setNouveau(''); setChemin([...chemin, d]); } catch (e) { setErr((e && e.message) || 'Création impossible.'); } setBusy(false); };
  const utiliser = async (mode) => { setBusy(true); try { await cloud.lier(P.id, courant, mode); } finally { setBusy(false); } };
  // 0.203.0-alpha.1 : l'accès étendu est expliqué (écrans de Google compris) avant de quitter Œnotrack
  const etendre = async () => { if (await confirm({ title: `Accès étendu à ${P.nom} ?`, body: <CloudPorteeCorps fid="google" portee="etendue" />, ok: 'Se connecter avec l’accès étendu' })) { cloud.fermerChoix(); cloud.connecter('google', { portee: 'etendue' }); } };
  const compte = cloud.etat.compteAttente || cloud.etat.compte;
  const permis = syncRemplacerPermis(db, uid); // 0.124.0-alpha.1
  const pied = courant ? (info && dosEx ? <><Btn onClick={cloud.fermerChoix}>Annuler</Btn>{permis ? <Btn kind="danger" disabled={busy} onClick={() => setRemplacer(true)} data-dossier-remplacer="">Remplacer le contenu du dossier…</Btn> : null}</>
    : info && !vide ? <><Btn onClick={cloud.fermerChoix}>Annuler</Btn>{permis ? <Btn kind="danger" disabled={busy} onClick={() => setRemplacer(true)} data-dossier-remplacer="">Remplacer le contenu du dossier…</Btn> : null}<Btn kind="danger" disabled={busy} onClick={() => utiliser('adopter')}>Utiliser seulement les données du dossier</Btn><Btn kind="primary" disabled={busy} onClick={() => utiliser('reunir')}>Réunir avec cet appareil</Btn></>
    // 0.126.0-alpha.2 (choix validé « ne jamais l'envoyer ») : le jeu d'exemple ne va jamais dans un dossier vide — pas de bouton « Utiliser »
    : exemple && info === false ? <><Btn onClick={cloud.fermerChoix}>Annuler</Btn><Btn kind="primary" disabled={busy} onClick={() => { cloud.fermerChoix(); resetEmpty(); }} data-dossier-exemple-vider="">Réinitialiser à vide…</Btn></>
      : <><Btn onClick={cloud.fermerChoix}>Annuler</Btn><Btn kind="primary" disabled={busy || info === undefined} onClick={() => utiliser(info ? 'adopter' : 'reunir')}>{busy ? 'Liaison…' : `Utiliser « ${courant.nom} »`}</Btn></>) : <Btn onClick={cloud.fermerChoix}>Annuler</Btn>;
  return (
    <Sheet title={`Choisir le dossier ${P.id === 'reseau' ? 'réseau de l’entreprise' : P.local ? 'de l’ordinateur' : `sur ${P.nom}`}`} sub={compte ? `Connecté : ${compte.nom || ''}${compte.email ? ` (${compte.email})` : ''}` : P.nom} onClose={cloud.fermerChoix} footer={pied}>
      <div className="space-y-3" data-dossier-choix="">
        {ch.local ? null : (<>
          {P.id === 'google' && cloudPortee('google') === 'reduite' ? <div data-dossier-portee="reduite"><Notice tone="info" title="Accès réduit à Google Drive"><span className="block">Œnotrack ne voit ici que les dossiers qu’il a créés lui-même avec ce compte. Créez un dossier ci-dessous, ou choisissez un dossier déjà créé par Œnotrack.</span><span className="mt-1 block"><button type="button" className="linkish" data-dossier-etendu="" onClick={etendre}>Dossier partagé avec d’autres comptes ? Se connecter avec l’accès étendu…</button></span></Notice><AccesGoogleAide /></div> : null}
          {P.partages && !(P.id === 'google' && cloudPortee('google') === 'reduite') ? <div className="flex flex-wrap gap-1.5" role="group" aria-label="Emplacement"><Btn size="sm" kind={vue === 'mon' ? 'primary' : undefined} aria-pressed={vue === 'mon'} onClick={() => { setVue('mon'); setChemin([]); }}>{P.id === 'google' ? 'Mon Drive' : 'Mes fichiers'}</Btn><Btn size="sm" kind={vue === 'partages' ? 'primary' : undefined} aria-pressed={vue === 'partages'} onClick={() => { setVue('partages'); setChemin([]); }}>Partagés avec moi</Btn></div> : null}
          <nav className="flex flex-wrap items-center gap-1 text-sm" aria-label="Chemin"><button type="button" className="linkish" onClick={() => setChemin([])}>{vue === 'partages' ? 'Partagés avec moi' : P.nom}</button>{chemin.map((d, i) => <Fragment key={d.id}><span className="text-ink2">›</span><button type="button" className="linkish" onClick={() => setChemin(chemin.slice(0, i + 1))}>{d.nom}</button></Fragment>)}</nav>
          <div className="cloud-liste" role="list" aria-label="Dossiers">{liste === null ? <div className="p-3 text-sm text-ink2">Chargement…</div> : !liste.length ? <div className="p-3 text-sm text-ink2">{err || (P.id === 'google' && cloudPortee('google') === 'reduite' ? 'Aucun dossier créé par Œnotrack ici : créez-en un ci-dessous. Vos autres dossiers ne sont visibles qu’avec l’accès étendu.' : 'Aucun sous-dossier ici.')}</div> : liste.map((d) => <button type="button" role="listitem" key={`${d.driveId || ''}${d.id}`} className="cloud-item" onClick={() => setChemin([...chemin, d])}><span aria-hidden="true">📁</span><span className="min-w-0 flex-1 truncate">{d.nom}</span><span className="text-ink2" aria-hidden="true">›</span></button>)}</div>
          {err && liste && liste.length ? <Notice tone="bad">{err}</Notice> : null}
          {vue !== 'partages' || chemin.length ? <div className="flex flex-wrap items-center gap-2"><input className="inp" style={{ maxWidth: 280 }} value={nouveau} onChange={(e) => setNouveau(e.target.value)} placeholder="Nouveau dossier (ex. Œnotrack – Domaine)" aria-label="Nom du nouveau dossier" onKeyDown={(e) => { if (e.key === 'Enter') creer(); }} /><Btn size="sm" disabled={busy || !nouveau.trim()} onClick={creer}>＋ Créer ici</Btn></div> : null}
        </>)}
        {P.id === 'reseau' && courant && reseauCorrespond(dossierReseau(db).chemin, courant.nom) === false ? <div data-reseau-ecart=""><Notice tone="warn" title="Ce n’est peut-être pas le dossier de l’entreprise">{`Le dossier choisi s’appelle « ${courant.nom} » ; le dossier réseau de l’entreprise est « ${dossierReseau(db).chemin} ». Vérifiez avant de valider, sinon vos données ne seront pas partagées avec les autres postes.`}</Notice></div> : null}
        {courant ? (info === undefined ? <p className="help">Vérification du dossier « {courant.nom} »…</p>
          : info && dosEx ? <div data-dossier-contient-exemple=""><Notice tone="warn" title={`« ${courant.nom} » contient le jeu d’exemple`}>{permis ? 'Ce dossier contient le jeu d’exemple d’Œnotrack (des données fictives) : ses données ne sont jamais reprises ni réunies avec celles de cet appareil. Choisissez un autre dossier, ou remplacez son contenu par les données de cet appareil (l’ancien contenu est d’abord copié dans historique/).' : 'Ce dossier contient le jeu d’exemple d’Œnotrack (des données fictives) : ses données ne sont jamais reprises ni réunies avec celles de cet appareil. Choisissez un autre dossier, ou demandez à un administrateur de remplacer son contenu.'}</Notice></div>
          : info ? <Notice tone="info" title={`« ${courant.nom} » contient déjà des données Œnotrack`}>{vide ? 'Cet appareil est vide ou contient le jeu d’exemple : il reprend les données du dossier.' : permis ? 'Choisissez : réunir les données de cet appareil avec celles du dossier (rien n’est supprimé), utiliser seulement celles du dossier (les données de cet appareil sont remplacées), ou remplacer le contenu du dossier par les données de cet appareil (réservé aux administrateurs).' : 'Choisissez : réunir les données de cet appareil avec celles du dossier (rien n’est supprimé), ou utiliser seulement celles du dossier (les données de cet appareil sont remplacées).'}{vide ? null : <span className="mt-1 block" data-dossier-point-retour="">Avant de réunir ou de reprendre, Œnotrack garde un point de restauration de cet appareil (Paramètres › Sauvegarde & Drive). Un dossier qui contient le jeu d’exemple n’est jamais réuni.</span>}</Notice>
            : info === null ? <Notice tone="bad">Ce dossier n’est pas accessible : choisissez-en un autre.</Notice>
              : exemple ? <div data-dossier-exemple=""><Notice tone="warn" title="Cet appareil contient le jeu d’exemple">Le jeu d’exemple d’Œnotrack (des données fictives) n’est jamais enregistré dans un dossier. Réinitialisez à vide ou importez vos données, puis reliez ce dossier.<span className="mt-2 block"><BaseMienneBtn size="sm" /></span></Notice></div>
                : <><DossierChiffrerAvant /><Notice tone="ok" title={`« ${courant.nom} » est prêt`}>Œnotrack y enregistrera ses données (oenotrack-base.json, documents, historique) et les tiendra à jour automatiquement.</Notice></>)
          : <p className="help">Ouvrez le dossier à utiliser (ou créez-en un), puis validez en bas. Partagez ce dossier avec les autres personnes : chacune s’y connecte avec son propre compte.</p>}
      </div>
      {remplacer && courant ? <RemplacerDossierSheet nom={courant.nom} onClose={() => setRemplacer(false)} onConfirmer={async () => { setRemplacer(false); await utiliser('remplacer'); }} /> : null}
    </Sheet>
  );
}

// où sont les données (0.25.0-alpha.2) : sans synchronisation, elles ne sont que dans ce navigateur, sur cet appareil ;
// avec le Drive ou la sauvegarde en ligne, leur pastille (ci-dessous et 68f-drive.jsx) dit déjà où elles vont
function StockageLocalChip() {
  const { cloud, sync, setTab } = useApp();
  if ((cloud && cloud.lie) || (sync && sync.mode && sync.mode !== 'aucun')) return null;
  return <button type="button" className="chip" style={{ cursor: 'pointer' }} data-stockage="appareil" onClick={() => setTab('params', 'sauvegarde')}
    title="Chaque modification est enregistrée automatiquement dans ce navigateur, sur cet appareil seulement : aucune base partagée ni synchronisation n’est active. Pour retrouver vos données sur un autre appareil ou les protéger, activez la synchronisation ou exportez une sauvegarde (Paramètres › Sauvegarde & Drive).">💻 Sur cet appareil seulement</button>;
}
function CloudChip() {
  const { cloud, setTab } = useApp(); if (!cloud || !cloud.lie) return null; const s = cloud.statut; const e = cloud.etat;
  const txt = e.suspendu ? 'en pause' : s === 'reconnecter' ? '↻ Reconnecter' : s === 'hors-ligne' ? 'hors ligne' : s === 'plein' ? 'plein' : s === 'erreur' ? 'à vérifier' : s === 'chiffre' ? 'mot de passe' : s === 'synchro' || cloud.aEnvoyer ? 'envoi…' : 'à jour';
  const ton = s === 'erreur' || s === 'plein' || s === 'chiffre' ? 'chip-bad' : e.suspendu || s === 'reconnecter' || s === 'hors-ligne' ? 'chip-warn' : 'chip-ok';
  return <button type="button" className={cx('chip', ton)} style={{ cursor: 'pointer' }} data-cloud-etat={e.suspendu ? 'suspendu' : s || 'attente'} title={s === 'reconnecter' ? `${cloud.F.nom} : connexion à renouveler — vos saisies restent sur cet appareil et partiront après la reconnexion` : `${cloud.F.nom} · dossier « ${e.dossier.nom} »`} aria-label={s === 'reconnecter' ? `${cloud.F.nom} : reconnecter` : undefined} onClick={() => (s === 'reconnecter' ? cloud.reconnecter() : setTab('params', 'sauvegarde'))}>☁ {cloud.F.nom} · {txt}</button>;
}

// 0.74.0-alpha.2 : connexion au dossier partagé à renouveler — bandeau visible sur tous les écrans (au téléphone, la pastille est rangée
// derrière « ⋯ ») : saisies non envoyées, saisies des autres appareils non reçues, date de la dernière synchronisation réussie
// 0.203.0-alpha.1 (audit L2-03) : dossier relié mais synchronisation en pause, ou en échec avec des saisies à envoyer (rappel de sauvegarde, 68n)
const syncPanneRappel = (cloud) => { const e = (cloud && cloud.lie && cloud.etat) || {}; return { synchroPanne: !!(e.suspendu || (e.echecDepuis && cloud.aEnvoyer)), synchroLe: e.derniereSync || e.echecDepuis || '' }; };
function CloudBandeau() {
  const { cloud, setTab } = useApp(); if (!cloud || !cloud.lie || !cloud.F) return null;
  const info = syncBloqueeInfo({ lie: cloud.lie, suspendu: cloud.etat.suspendu, statut: cloud.statut, aEnvoyer: cloud.aEnvoyer, derniereSync: cloud.etat.derniereSync, nom: cloud.F.nom, local: !!cloud.F.local, echec: { depuis: cloud.etat.echecDepuis, motif: cloud.etat.echecMotif, message: cloud.etat.echecMessage } });
  if (!info) return null;
  // 0.203.0-alpha.1 (audit L2-03) : panne qui dure, ou plus de place
  if (info.panne) return (<div className="wrap pb-3 no-print" data-cloud-bandeau="" data-cloud-panne={info.panne}>
    <Notice tone="bad" title={info.titre}>
      <span className="block"><span>Vos saisies faites sur cet appareil ne sont pas encore envoyées.</span> <span>{info.texte}</span></span>
      <span className="block text-xs text-ink2" data-cloud-a-jour="">{info.aJour}</span>
      <span className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" size="sm" onClick={() => cloud.synchroniser()} data-cloud-bandeau-reessayer="">{info.bouton}</Btn><Btn size="sm" onClick={() => setTab('params', 'sauvegarde')}>Sauvegarde & Drive</Btn></span>
    </Notice>
  </div>);
  return (<div className="wrap pb-3 no-print" data-cloud-bandeau="">
    <Notice tone="warn" title={info.titre}>
      <span className="block">{info.envoi ? <span>Vos saisies faites sur cet appareil ne sont pas encore envoyées.</span> : null} <span>{info.local ? 'Ce que vous voyez n’est peut-être pas à jour : les saisies des autres postes n’arrivent pas.' : 'Ce que vous voyez n’est peut-être pas à jour : les saisies de vos autres appareils n’arrivent pas.'}</span></span>
      <span className="block text-xs text-ink2" data-cloud-a-jour="">{info.aJour}</span>
      <span className="mt-2 block"><Btn kind="primary" size="sm" onClick={cloud.reconnecter} data-cloud-bandeau-reco="">{info.bouton}</Btn></span>
    </Notice>
  </div>);
}
// 0.103.0-alpha.2 : synchronisation en attente d'un choix (dossier remplacé depuis un autre appareil, jeu d'exemple ici) — sur tous les écrans
function CloudAttenteBandeau() {
  const { cloud, db, uid, resetEmpty } = useApp(); const [remplacer, setRemplacer] = useState(false); const brut = cloud && cloud.lie && cloud.etat && cloud.etat.suspendu ? cloud.etat.attente : null; const a = syncAttenteActuelle(brut, db); if (!a || !cloud.F) return null; const seul = brut.motif === 'exempleSeul' && a.motif !== brut.motif; // 0.184.0-alpha.1 : marque du jeu d'exemple retirée ici
  const nom = (cloud.etat.dossier || {}).nom || ''; const t = seul ? { titre: 'La synchronisation peut reprendre', texte: 'Les données de cet appareil sont maintenant les vôtres : elles peuvent être envoyées dans le dossier.' } : syncRemplacementTexte(a, nom);
  const changer = () => (cloud.F.local ? cloud.connecter(cloud.F.id) : cloud.changerDossier());
  // 0.126.0-alpha.2 : le jeu d'exemple ne se réunit jamais (dossier) et n'est jamais envoyé (cet appareil) — ni « Reprendre » ni « Réunir »
  const boutons = a.motif === 'exempleDossier' ? <>{syncRemplacerPermis(db, uid) ? <Btn kind="danger" size="sm" onClick={() => setRemplacer(true)} data-cloud-attente-remplacer="">Remplacer le contenu du dossier…</Btn> : null}<Btn size="sm" onClick={changer} data-cloud-attente-changer="">Changer de dossier</Btn></>
    : a.motif === 'exempleSeul' ? <Btn kind="primary" size="sm" onClick={() => resetEmpty()} data-cloud-attente-vider="">Réinitialiser à vide…</Btn>
      : seul ? <Btn kind="primary" size="sm" onClick={() => cloud.reprendreMienne()} data-cloud-attente-miennes="">Reprendre la synchronisation</Btn> : <><Btn kind="primary" size="sm" onClick={() => cloud.reprendre('adopter')} data-cloud-attente-reprendre="">Reprendre les données du dossier</Btn>{a.motif === 'exemple' ? null : <Btn size="sm" onClick={() => cloud.reprendre('reunir')} data-cloud-attente-reunir="">Réunir quand même avec cet appareil</Btn>}</>;
  return (<div className="wrap pb-3 no-print" data-cloud-attente={a.motif}>
    <Notice tone="warn" title={t.titre}>
      <span className="block">{t.texte}</span>
      {t.quoi && t.quoi.length ? <span className="block" data-cloud-attente-quoi=""><span>Déjà réglé sur cet appareil :</span> {t.quoi.map((x, i) => <span key={x}>{i ? ', ' : ''}<span>{x}</span></span>)}</span> : null}{/* 0.203.0-alpha.1 (audit L1-01) */}
      {seul ? null : a.motif === 'exempleDossier' ? <span className="block text-xs text-ink2">{syncRemplacerPermis(db, uid) ? 'La synchronisation attend votre choix : rien n’est envoyé ni reçu. Si vous remplacez le contenu du dossier, l’ancien contenu est gardé dans son sous-dossier « historique ».' : 'La synchronisation attend : rien n’est envoyé ni reçu. Remplacer le contenu du dossier est réservé aux administrateurs.'}</span>
        : a.motif === 'exempleSeul' ? <span className="block text-xs text-ink2">La synchronisation attend : rien n’est envoyé ni reçu.</span>
          : <span className="block text-xs text-ink2">La synchronisation attend votre choix : rien n’est envoyé ni reçu. Avant de reprendre les données du dossier, Œnotrack garde un point de restauration de cet appareil.</span>}
      <span className="mt-2 flex flex-wrap gap-2">{boutons}{/^exemple/.test(a.motif) ? <BaseMienneBtn size="sm" /> : null}</span>
    </Notice>
    {remplacer ? <RemplacerDossierSheet nom={nom} onClose={() => setRemplacer(false)} onConfirmer={async () => { setRemplacer(false); await cloud.reprendre('remplacer'); }} /> : null}
  </div>);
}
// 0.92.0-alpha.1 (audit S-M4) : dossier de synchronisation en clair — état lu pour le bandeau, Sauvegarde & Drive et le choix du dossier
const cloudClairVuLire = () => { try { return window.localStorage.getItem(CLOUD_CLAIR_CLE) || ''; } catch (e) { return ''; } };
function useCloudClair() {
  const { cloud, db, uid, secu } = useApp(); const [vu, setVu] = useState(cloudClairVuLire);
  const info = cloud && cloud.lie && cloud.F ? cloudClairInfo({ lie: true, chiffre: !!chiffrementReglage(db), local: !!cloud.F.local, reseau: cloud.F.id === 'reseau', nom: cloud.F.nom, dossier: (cloud.etat.dossier || {}).nom || '', autorise: !secu || peut(db, uid, 'sauvegarde'), vuLe: vu, aujourdhui: todayISO() }) : null;
  const plusTard = () => { const t = todayISO(); try { window.localStorage.setItem(CLOUD_CLAIR_CLE, t); } catch (e) { /* ignoré */ } setVu(t); };
  return { info, plusTard };
}
function CloudClairBandeau() {
  const { info, plusTard } = useCloudClair(); if (!info || !info.bandeau) return null;
  return (<div className="wrap pb-3 no-print" data-cloud-clair-bandeau="">
    <Notice tone="warn" title={info.titre}>
      <span className="block">{info.texte}</span><span className="block text-xs text-ink2">{info.conseil}</span>
      <span className="mt-2 flex flex-wrap gap-2"><ChiffrerDossierBtn size="sm" data-cloud-clair-chiffrer="" /><Btn size="sm" kind="ghost" onClick={plusTard} data-cloud-clair-plus-tard="">Plus tard</Btn></span>
    </Notice>
  </div>);
}
// dans Sauvegarde & Drive : toujours dit tant que le dossier est en clair (jamais masqué)
function CloudClairEtat() {
  const { info } = useCloudClair(); if (!info) return null;
  return <div data-cloud-en-clair=""><Notice tone="warn" title={info.titre}><span className="block">{info.texte}</span><span className="block text-xs text-ink2">{info.conseil}</span>{info.autorise ? <span className="mt-2 block"><ChiffrerDossierBtn size="sm" data-cloud-en-clair-chiffrer="" /></span> : <span className="mt-1 block text-xs">Réglage commun : un profil « Sauvegardes et Drive » peut activer le chiffrement.</span>}</Notice></div>;
}
// 0.74.0-alpha.2 : à l'ouverture, connexion expirée → proposée avant toute saisie (une fois par session ; la fenêtre de Google s'ouvre
// sur le clic « Se reconnecter », jamais d'elle-même)
function CloudOuverture({ verrouille, accueil }) {
  const { cloud } = useApp(); const [fait, setFait] = useState(() => { try { return !!window.sessionStorage.getItem(SYNC_OUVERTURE_CLE); } catch (e) { return false; } });
  const info = cloud && cloud.lie && cloud.F ? syncBloqueeInfo({ lie: cloud.lie, suspendu: cloud.etat.suspendu, statut: cloud.statut, aEnvoyer: cloud.aEnvoyer, derniereSync: cloud.etat.derniereSync, nom: cloud.F.nom, local: !!cloud.F.local }) : null;
  const [ouvert, setOuvert] = useState(false); const t0 = useRef(Date.now()); const lie0 = useRef(!!(cloud && cloud.lie)); // dossier déjà relié à l'ouverture (pas relié pendant la session)
  // seulement pendant la première minute après l'ouverture (avant de commencer une saisie)
  useEffect(() => { if (!ouvert && lie0.current && Date.now() - t0.current < 60000 && syncOuvertureAProposer({ info, dejaPropose: fait, verrouille, accueil })) setOuvert(true); }, [!!info, fait, verrouille, accueil]);
  const fermer = () => { try { window.sessionStorage.setItem(SYNC_OUVERTURE_CLE, '1'); } catch (e) { /* ignoré */ } setFait(true); setOuvert(false); };
  if (!ouvert || !info) return null;
  return (<Sheet title={`Récupérer les dernières données de ${info.nom} ?`} onClose={fermer}
    footer={<><Btn onClick={fermer} data-cloud-ouverture-plus-tard="">Plus tard</Btn><Btn kind="primary" onClick={() => { fermer(); cloud.reconnecter(); }} data-cloud-ouverture-reco="">{info.bouton}</Btn></>}>
    <div data-cloud-ouverture="" className="space-y-2 text-sm">
      <p>{info.ouverture}</p>
      <p>Reconnectez-vous avant de commencer, pour travailler sur les données à jour.</p>
      <p className="text-xs text-ink2" data-cloud-a-jour="">{info.aJour}</p>
    </div>
  </Sheet>);
}

// Drive chiffré, clé absente de cet appareil : mot de passe demandé (en-tête du fichier du Drive), puis synchronisation
function CloudMdpBouton() {
  const { cloud } = useApp(); const [busy, setBusy] = useState(false);
  const go = async () => {
    setBusy(true);
    try { const P = CLOUD_FOURNISSEURS[cloud.etat.fournisseur]; const r = P && cloud.etat.dossier ? await P.lireBase(cloud.etat.dossier) : null; const env = r ? enveloppeChiffree(r.texte) : null;
      const k = CHIFFRE_DEMANDER ? await CHIFFRE_DEMANDER(env ? env.chiffrement : chiffrementReglage(cloud.dbRef ? cloud.dbRef.current : null) || {}, 'Le fichier de votre Drive est chiffré : saisissez le mot de passe de chiffrement de l’équipe.') : null;
      if (k) cloud.synchroniser();
    } catch (e) { /* message de la synchronisation */ }
    setBusy(false);
  };
  return <Btn kind="primary" size="sm" disabled={busy} onClick={go} data-cloud-mdp="">🔑 Saisir le mot de passe de chiffrement</Btn>;
}
// 0.58.0-alpha.2 (audit A1) : fichier du dossier en clair alors que le chiffrement de l'équipe est actif — jamais lu ; un profil
// « Sauvegardes et Drive » peut le remplacer par la version chiffrée de cet appareil (après confirmation)
function CloudClairBouton() {
  const { cloud, confirm, db, uid, secu } = useApp(); if (secu && !peut(db, uid, 'sauvegarde')) return <span className="text-sm" data-cloud-clair="">Un profil « Sauvegardes et Drive » doit vérifier le dossier partagé.</span>;
  const go = async () => { if (await confirm({ title: 'Remplacer le fichier en clair ?', body: 'Le fichier du dossier n’est pas chiffré alors que le chiffrement de l’équipe est actif : il a pu être écrit par une version antérieure, ou déposé par quelqu’un qui n’a pas le mot de passe de l’équipe. Il ne sera pas lu : la version chiffrée de cet appareil le remplace.', ok: 'Remplacer par la version chiffrée', danger: true })) cloud.ecraserClair(); };
  return <Btn kind="danger" size="sm" onClick={go} data-cloud-clair="">Remplacer par la version chiffrée de cet appareil</Btn>;
}
// 0.95.0-alpha.1 — connexion Google permanente (relais du site) : dite quand elle est en place, proposée sinon (une seule reconnexion,
// par la page de Google ; ensuite plus de fenêtre ni de clic toutes les heures)
function GoogleDurable({ onConnecter }) {
  if ((jetonsLire('google') || {}).refresh) return <div className="text-xs" data-cloud-durable="oui"><span className="text-ink2">Connexion permanente : Google Drive reste relié sans reconnexion, jusqu’à ce que vous vous déconnectiez ou retiriez l’accès dans votre compte Google.</span> <span className="text-ink2">Fermer l’application ne vous déconnecte pas.</span></div>;
  return <div className="text-xs flex flex-wrap items-center gap-2" data-cloud-durable="non"><span className="text-ink2">Connexion d’une heure : Google demande de se reconnecter ensuite.</span><Btn kind="primary" size="sm" data-cloud-durable-activer="" onClick={onConnecter}>Rester connecté en permanence</Btn></div>;
}
function CloudCard() {
  const { cloud, confirm, db, uid } = useApp(); const c = cloud; const seul = !!(c.etat.attente && c.etat.attente.motif === 'exempleSeul' && !(db.meta && db.meta.exemple)); const e = c.etat.attente ? { ...c.etat, attente: syncAttenteActuelle(c.etat.attente, db) } : c.etat; /* 0.184.0-alpha.1 : marque du jeu d'exemple retirée ici */ const cfg = c.config; const reseau = dossierReseau(db); const [remplacerOuvert, setRemplacerOuvert] = useState(false); // 0.124.0-alpha.1
  // 0.95.0-alpha.1 : connexion Google permanente possible quand le site a son relais (connu après sa réponse)
  const [durableDispo, setDurableDispo] = useState(() => GD.durable());
  useEffect(() => { let vivant = true; if (!c.integre) GD.sonderRelais().then(() => { if (vivant) setDurableDispo(GD.durable()); }); return () => { vivant = false; }; }, [cfg.google.clientId, cfg.google.relais]);
  // 0.92.0-alpha.1 (audit S-M3) : l'accès étendu se demande exprès, après explication
  // 0.203.0-alpha.1 (audit L7-08) : programme de connexion de Google demandé à l'appui sur un bouton de connexion, jamais à l'affichage de cette carte
  const appui = (fid) => (fid === 'google' && !c.integre ? () => GD.preparer() : undefined);
  const etendu = async (fid) => { if (await confirm({ title: `Accès étendu à ${CLOUD_FOURNISSEURS[fid].nom} ?`, body: <CloudPorteeCorps fid={fid} portee="etendue" />, ok: 'Se connecter avec l’accès étendu' })) c.connecter(fid, { portee: 'etendue' }); };
  const changer = async (portee) => { if (await confirm({ title: portee === 'reduite' ? `Réduire l’accès à ${c.F.nom} ?` : `Passer à l’accès étendu à ${c.F.nom} ?`, body: <CloudPorteeCorps fid={c.F.id} portee={portee} lie />, ok: portee === 'reduite' ? 'Réduire l’accès' : 'Passer à l’accès étendu' })) c.changerPortee(portee); };
  const tuile = (fid) => { const P = CLOUD_FOURNISSEURS[fid]; const ok = P.pret(); return (
    <div key={fid} className={cx('cloud-tuile', !ok && 'off')} data-fournisseur={fid}><div className="flex items-center gap-2"><span className="cloud-ic" aria-hidden="true">{CLOUD_INFOS[fid].ic}</span><b>{P.nom}</b></div><div className="text-xs text-ink2">{CLOUD_INFOS[fid].aide}</div>
      {fid === 'reseau' && reseau.chemin ? <div className="text-xs" data-reseau-tuile=""><span className="text-ink2">Dossier de l’entreprise : </span><code translate="no">{reseau.chemin}</code></div> : null}
      <Btn kind={ok ? 'primary' : undefined} size="sm" disabled={!ok || c.integre} onPointerDown={appui(fid)} onClick={() => c.connecter(fid)}>{P.local ? 'Choisir le dossier' : 'Se connecter'}</Btn>
      {P.portees && ok && !c.integre ? <button type="button" className="linkish text-xs text-left" data-cloud-etendu={fid} onPointerDown={appui(fid)} onClick={() => etendu(fid)}>Dossier partagé avec d’autres comptes ? Se connecter avec l’accès étendu…</button> : null}
      {fid === 'dropbox' && ok ? <div className="text-xs text-ink2" data-cloud-portee-dropbox={cloudDropboxDossierApp() ? 'reduite' : 'etendue'}>{cloudPorteeTexte('dropbox')}</div> : null}
      {!ok ? <div className="text-xs text-ink2">{P.local ? (fid === 'reseau' ? 'Chrome ou Edge sur ordinateur ; sinon, synchronisation par fichier ci-dessous' : 'Chrome ou Edge sur ordinateur') : 'Service non déclaré à cette adresse'}</div> : null}</div>); };
  const statut = c.lie ? (
    <div className={cx('sync-etat', c.statut === 'ok' || (!c.statut && !c.aEnvoyer) ? 'ok' : 'warn')} data-cloud={c.statut || 'attente'}>
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1"><b>{CLOUD_INFOS[c.F.id].ic} {c.F.nom}</b>{e.compte && (e.compte.email || e.compte.nom) ? <span className="text-sm">{e.compte.email || e.compte.nom}</span> : null}<Chip>📁 {e.dossier.nom}</Chip></div>
      <div className="text-sm" data-cloud-pause={e.suspendu ? (e.attente ? e.attente.motif : 'ici') : undefined}>{e.suspendu && seul ? <span>Les données de cet appareil sont maintenant les vôtres : elles peuvent être envoyées dans le dossier.</span> : e.suspendu && e.attente ? <><b>{syncRemplacementTexte(e.attente, e.dossier.nom).titre}</b>{' — '}<span>{syncRemplacementTexte(e.attente, e.dossier.nom).texte}</span>{e.attente.motif === 'exempleDossier' || e.attente.motif === 'exempleSeul' ? null : <>{' '}<span>Avant de reprendre les données du dossier, Œnotrack garde un point de restauration de cet appareil.</span></>}</>
        : e.suspendu ? 'Synchronisation en pause : la base de cet appareil a été remplacée (restauration, exemple ou remise à zéro).'
        : c.statut === 'reconnecter' ? (c.message || 'Connexion à renouveler.') : c.statut === 'hors-ligne' || c.statut === 'erreur' || c.statut === 'plein' || c.statut === 'chiffre' ? c.message
          : c.statut === 'synchro' ? 'Synchronisation en cours…' : c.aEnvoyer ? 'Modifications en attente d’envoi…' : c.F.id === 'reseau' ? 'Données enregistrées dans le dossier réseau de l’entreprise et à jour sur cet appareil.' : 'Données enregistrées sur votre Drive et à jour sur cet appareil.'}</div>
      <div className="text-xs text-ink2" data-cloud-derniere="">{e.derniereSync ? `Dernière synchronisation le ${fmtQuand(e.derniereSync)}` : 'Pas encore synchronisé'}{e.ecritPar ? ` · dernière écriture par « ${e.ecritPar} »${e.ecritLe ? ` le ${fmtQuand(e.ecritLe)}` : ''}` : ''}</div>
      {cloudHorlogeTexte(cloudHorlogeEcart()) ? <div className="text-sm font-semibold" data-cloud-horloge="">{cloudHorlogeTexte(cloudHorlogeEcart())}</div> : null}
      {c.F.portees || c.F.id === 'dropbox' ? <div className="text-xs" data-cloud-portee={c.F.id === 'dropbox' ? (cloudDropboxDossierApp() ? 'reduite' : 'etendue') : cloudPortee(c.F.id)}><span className="text-ink2">{cloudPorteeTexte(c.F.id)}</span>{c.F.portees ? <>{' '}<button type="button" className="linkish" data-cloud-portee-changer="" onClick={() => changer(cloudPortee(c.F.id) === 'reduite' ? 'etendue' : 'reduite')}>{cloudPortee(c.F.id) === 'reduite' ? 'Passer à l’accès étendu…' : 'Réduire l’accès…'}</button></> : null}</div> : null}
      {c.F.id === 'google' && durableDispo ? <GoogleDurable onConnecter={() => c.connecter('google')} /> : null}
      {c.porteeCourte && c.F.portees ? <div data-cloud-portee-courte=""><Btn kind="primary" size="sm" onClick={() => changer('etendue')}>Passer à l’accès étendu</Btn></div> : null}
      <div className="mt-1 flex flex-wrap gap-2">
        {e.suspendu && seul ? <Btn kind="primary" size="sm" onClick={() => c.reprendreMienne()} data-cloud-reprendre-miennes="">Reprendre la synchronisation</Btn> : e.suspendu ? <>{e.attente && (e.attente.motif === 'exempleDossier' || e.attente.motif === 'exempleSeul') ? null : <Btn kind="primary" size="sm" onClick={() => c.reprendre('adopter')}>Reprendre les données du dossier</Btn>}{e.attente && /^exemple/.test(e.attente.motif) ? null : <Btn size="sm" onClick={() => c.reprendre('reunir')}>Réunir avec cet appareil</Btn>}{syncRemplacerPermis(db, uid) ? <Btn kind="danger" size="sm" onClick={() => setRemplacerOuvert(true)} data-cloud-remplacer="">Remplacer le contenu du dossier…</Btn> : null}</>
          : c.statut === 'reconnecter' ? <Btn kind="primary" size="sm" data-cloud-reco="" onClick={c.reconnecter}>Se reconnecter à {c.F.nom}</Btn> : c.statut === 'chiffre' && c.clair ? <CloudClairBouton /> : c.statut === 'chiffre' ? <CloudMdpBouton /> : <Btn size="sm" onClick={c.synchroniser} disabled={c.statut === 'synchro'}>⇅ Synchroniser maintenant</Btn>}
        {!c.F.local ? <Btn size="sm" onClick={c.changerDossier}>Changer de dossier</Btn> : <Btn size="sm" onClick={() => c.connecter(c.F.id)}>Changer de dossier</Btn>}
        <HistoriqueDossierBtn />{/* 0.203.0-alpha.1 (audit L2-04) */}
        <Btn size="sm" kind="ghost" onClick={async () => { if (await confirm({ title: `Ne plus utiliser ${c.F.nom} ?`, body: `Les données restent sur cet appareil et dans le dossier « ${e.dossier.nom} ». Les autres appareils reliés continuent de l’utiliser.`, ok: 'Se déconnecter' })) { const x = await c.deconnecter(); /* 0.100.0-alpha.1 : documents gardés seulement dans ce dossier */ if (x && x.bloque && await confirm({ title: `${x.bloque} document(s) ne sont que dans ce dossier`, danger: true, ok: 'Se déconnecter quand même', body: 'Leur copie sur cet appareil a été libérée et ils n’ont pas pu y être remis (connexion au dossier nécessaire). Sans ce dossier, ils ne s’ouvriront plus sur cet appareil tant qu’il n’est pas relié de nouveau.' })) c.deconnecter({ forcer: true }); } }} data-cloud-deconnecter="">Se déconnecter</Btn>
      </div>
      {remplacerOuvert ? <RemplacerDossierSheet nom={e.dossier.nom} onClose={() => setRemplacerOuvert(false)} onConfirmer={async () => { setRemplacerOuvert(false); await c.reprendre('remplacer'); }} /> : null}
    </div>) : null;
  return (
    <section className="card sync-card p-4" aria-labelledby="svc">
      <div className="flex flex-wrap items-center gap-3"><div className="sauv-ic" aria-hidden="true">☁️</div><h3 id="svc" className="text-lg font-semibold">Stockage sur votre Drive</h3></div>
      {c.integre ? <Notice tone="info" title="À utiliser dans Œnotrack en ligne">Ici, dans claude.ai, la page ne peut pas se connecter à Google Drive, OneDrive ou Dropbox. Ouvrez Œnotrack en ligne (oenotrack.pages.dev) : la connexion s’y fait en un clic et le dossier choisi devient le stockage de vos données, partagé entre vos appareils et vos collaborateurs. En attendant, la synchronisation par fichier (plus bas) fonctionne ici.</Notice>
        : !c.lie ? <p className="text-sm">Reliez Œnotrack à votre Drive et choisissez un dossier : les données y sont enregistrées automatiquement et partagées entre vos appareils. Chaque personne se connecte avec son propre compte au même dossier partagé ; les saisies faites en même temps sont réunies.</p> : null}
      {statut}
      {c.lie ? <CloudClairEtat /> : null}
      {!c.lie && !c.integre ? <div className="cloud-tuiles">{['google', 'onedrive', 'dropbox', 'dossier', 'reseau'].map(tuile)}</div> : null}
      {!c.integre && (c.lie ? c.F.id === 'google' && cloudPortee('google') === 'reduite' : CLOUD_FOURNISSEURS.google.pret()) ? <AccesGoogleAide /> : null}
      <DossierReseauReglage />
      {/* 0.50.0-alpha.5 : identifiants des services retirés de l'interface (ceux du site officiel viennent de config.json ; un autre hébergement dépose le sien) */}
      <GuidePartage />
    </section>
  );
}

// 0.92.0-alpha.1 (audit S-M3) : ce que change la portée, en phrases séparées (confirmation avant de demander l'accès)
function CloudPorteeCorps({ fid, portee, lie }) {
  const google = fid === 'google';
  return (
    <div className="space-y-2 text-sm" data-cloud-portee-corps={portee}>
      <p>{cloudPorteeTexte(fid, portee)}</p>
      {portee === 'etendue' ? <p>{google ? 'À choisir quand le dossier est partagé entre plusieurs comptes Google (chaque personne avec son propre compte), ou quand il a été créé hors d’Œnotrack.' : 'À choisir quand le dossier vous est partagé par un collègue et que vous utilisez un compte professionnel ou scolaire.'}</p>
        : <p>{google ? 'Suffit quand un seul compte Google utilise le dossier, sur un ou plusieurs appareils. Si le dossier est partagé entre plusieurs comptes Google, chaque personne doit garder l’accès étendu.' : 'Suffit quand le dossier est dans votre propre OneDrive, ou partagé avec un compte personnel.'}</p>}
      {portee === 'etendue' && google ? <div data-cloud-portee-ecrans=""><p><b>Les écrans de Google, un par un</b></p><AccesGoogleEtapes /></div> : null}
      {lie && portee === 'reduite' && google ? <p>L’autorisation donnée à Œnotrack est retirée chez Google, puis redemandée avec l’accès réduit. Si le dossier relié n’a pas été créé par Œnotrack avec ce compte, il ne sera plus visible : vous pourrez revenir à l’accès étendu.</p> : null}
      {lie && portee === 'reduite' && google ? <p>Vos autres appareils reliés avec ce compte Google devront se reconnecter une fois.</p> : null}
      {lie && portee === 'reduite' && !google ? <p>Vous repassez par la page de Microsoft. Pour retirer l’ancien accès étendu, supprimez aussi Œnotrack dans les applications de votre compte Microsoft avant de vous reconnecter.</p> : null}
    </div>
  );
}
function GuidePartage() {
  return (
    <div className="cloud-guides">
      <details><summary>Partager le dossier avec vos collaborateurs</summary><ol className="sauv-steps text-sm">
        <li>Avec Google Drive, le plus simple est un compte Google de l’exploitation, commun à tous les appareils : il n’y a alors rien à partager. Avec des comptes différents, chacun doit prendre l’accès étendu.</li>
        <li>Dans votre Drive, partagez le dossier choisi en <b>modification</b> avec chaque personne.</li>
        <li>Chacune ouvre Œnotrack en ligne, se connecte avec son propre compte, puis choisit ce dossier (Google Drive, OneDrive : « Partagés avec moi » ; Dropbox : ajoutez d’abord le dossier partagé à votre Dropbox).</li>
        <li>Google Drive : un dossier partagé entre plusieurs comptes demande l’accès étendu pour chaque personne (« Dossier partagé avec d’autres comptes ? »). Avec l’accès réduit, Œnotrack ne voit que ce qu’il a créé avec votre compte.</li>
        <li>Les saisies faites en même temps sont réunies ; si la même chose a été modifiée des deux côtés, la plus récente est gardée et l’autre reste au journal des conflits.</li></ol></details>
    </div>
  );
}
