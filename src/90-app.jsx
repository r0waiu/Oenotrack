/* ============ APPLICATION : état, persistance, bandeau Œnotrack, onglets, pile de fiches, menus ============ */
// Modules (onglets) : ordre et activation réglables dans Paramètres › Modules (MODULES_DEFAUT, modulesVisibles… : 31-crud.js)
const MODULE_DEFS = {
  cuverie: { label: 'Cuverie & Lots', icone: '🛢', desc: 'Plan de cave, contenants, lots et composition des cuves.' },
  pressoir: { label: 'Pressoir', icone: '🍇', desc: 'Registre des pesées et bons de pesée, carnet de pressoir et bons de pressoir (marcs, cuvée, tailles, rebêches), relevés par apporteur, bilan et contrôles de la campagne.' },
  ops: { label: 'Opérations & Assemblages', icone: '⚗', desc: 'Saisie des opérations de vinification en cuve ou en fût (vendange, vinification, élevage, assemblages…), journal complet et catalogue des opérations.' },
  previsions: { label: 'À réaliser & fiches', icone: '📋', desc: 'Opérations planifiées, fiches à imprimer pour l’équipe.' },
  plan: { label: 'Plan de vinification', icone: '🗂', desc: 'Instruction de travail : doses par étape, groupe de cépages, revendication et fraction ; application à un lot, impression ; schémas de vinification par lot.' },
  declass: { label: 'Déclassements', icone: '⚠', desc: 'Alertes de déclassement (intrant non autorisé…) à valider ou refuser, dans l’onglet « Opérations & Assemblages ».' },
  tirage: { label: 'Tirages', icone: '🍾', desc: 'Préparations (levain, pied de cuve, liqueur de tirage) et tirages (mixtions) : saisis ici, plus dans « Opérations & Assemblages ».' },
  cave: { label: 'Cave', icone: '🕯', desc: 'Flacons sur lattes : stock par lot, âge, remuage et mise sur pointes (saisis ici).' },
  degorgement: { label: 'Dégorgement', icone: '🥂', desc: 'Liqueurs d’expédition, dégorgements (saisis ici) et lots finis.' },
  mise: { label: 'Mise en flacons', icone: '🍷', desc: 'Vins tranquilles et doux : mises en flacons (lot fini, bouchage, DDM, contrôles), chantiers de mise, fournitures, habillage et mise en carton.' }, // 0.50.0-alpha.2
  analyses: { label: 'Analyses', icone: '🔬', desc: 'Analyses et paramètres personnalisables.' },
  degustation: { label: 'Dégustation', icone: '🥂', desc: 'Dégustations à chaque étape (moûts, vins clairs, essais d’assemblage et de dosage, vins sur lattes, flacons finis, achats) : fiches, séances à plusieurs, essais comparatifs et classements avec leurs statistiques.' }, // 0.97.0-alpha.1
  intrants: { label: 'Intrants & Stocks', icone: '📦', desc: 'Produits œnologiques, arrivages, lots fournisseurs, DDM et stocks.' },
  hygiene: { label: 'Hygiène', icone: '🧽', desc: 'Journal des nettoyages, rinçages et désinfections.' },
  equipements: { label: 'Équipements', icone: '🛠', desc: 'Parc de matériel (fiches, documents), maintenance préventive et réglementaire, pannes, vérifications périodiques des balances et instruments.' },
  trace: { label: 'Traçabilité', icone: '🔎', desc: 'Chercher un lot, une cuve, un carton, un intrant ou un document ; préparer un contrôle.' },
  registres: { label: 'Registres', icone: '📑', desc: 'Registres à présenter, à imprimer ou à exporter, et déclarations par date.' },
  params: { label: 'Paramètres', icone: '⚙', desc: 'Société & opérateurs, modules, sauvegarde & Drive, campagnes, listes et réglages.' },
};
// onglets regroupés (0.34.0-alpha.1, ONGLETS_GROUPES : 31-crud.js) : « Vinification » réunit trois modules en sous-onglets
// 0.76.0-alpha.1 (audit d'ergonomie) : cinq espaces métier (Paramètres : bouton ⚙ de l'en-tête)
const ONGLET_GROUPE_DEFS = {
  vendanges: { label: 'Vendanges', icone: '🍇', desc: 'Pressoir : pesées, pressurages, carnet de pressoir, relevés et bilan.' },
  vinification: { label: 'Vinification', icone: '🍷', desc: 'Cuverie & Lots, Opérations & Assemblages, À réaliser & fiches, Plan de vinification : réunis dans un seul onglet.' },
  // 0.84.0-alpha.1 : regroupement retiré (ONGLETS_GROUPES_ANCIENS) ; nom gardé pour un onglet d'ouverture réglé avant
  bouteilles: { label: 'Flacons', icone: '🍾', desc: 'Ancien regroupement de Tirages, Cave, Dégorgement et Mise en flacons.' },
  // 0.97.0-alpha.1 : « Qualité & stocks » remplacé par « Analyses & dégustation » et « Hygiène & matériel » (Intrants & Stocks : entrée seule) ; nom gardé pour un onglet d'ouverture réglé avant
  qualite: { label: 'Qualité & stocks', icone: '🔬', desc: 'Ancien regroupement d’Analyses, Intrants & Stocks, Hygiène et Équipements.' },
  labo: { label: 'Analyses & dégustation', icone: '🔬', desc: 'Analyses et Dégustation : réunies dans un seul onglet.' },
  entretien: { label: 'Hygiène & matériel', icone: '🧽', desc: 'Hygiène et Équipements : réunis dans un seul onglet.' },
  tracabilite: { label: 'Traçabilité & registres', icone: '🔎', desc: 'Traçabilité et Registres : réunis dans un seul onglet.' },
};
const moduleNom = (id) => (MODULE_DEFS[id] ? MODULE_DEFS[id].label : ONGLET_GROUPE_DEFS[id] ? ONGLET_GROUPE_DEFS[id].label : id);
// anciens liens : les réglages étaient dans l'onglet « Registres & Paramètres »
const SOUS_PARAMS = ['entreprise', 'utilisateurs', 'modules', 'sauvegarde', 'campagnes', 'sites', 'contenants', 'crus', 'apporteurs', 'operations', 'listes', 'base'];
const THEME_KEY = 'oenotrack-theme';
const Placeholder = ({ name }) => <Empty>Onglet « {name} » indisponible.</Empty>;

// 0.48.0-alpha.1 : action dangereuse → le focus va sur « Annuler » (Entrée n'efface plus rien) ; focus retenu dans la fenêtre et rendu au
// déclencheur à la fermeture
// 0.71.0-alpha.1 : garde-fou — la fenêtre de confirmation et ses ancêtres ne sont jamais inertes (sinon « Retirer » ne répond pas et le
// clic semble passer au travers) ; vérifié aussi à chaque rendu (une fiche ouverte ou redessinée pendant la confirmation)
function confirmRendreActive(el) { for (let n = el; n && n !== document.documentElement; n = n.parentElement) if (n.hasAttribute && n.hasAttribute('inert')) n.removeAttribute('inert'); }
function ConfirmDialog({ cfm, onClose }) {
  const ref = useRef(null);
  useRetourCouche(true, () => onClose(false)); // 0.152.0-alpha.1 : « retour » = Annuler
  useEffect(() => { confirmRendreActive(ref.current); });
  // 0.71.0-alpha.1 : une fiche qui recalcule ses zones inertes après l'ouverture de la fenêtre (rendu d'une fiche ouverte dessous) ne doit
  // jamais la rendre inerte : surveillance de l'attribut tant que la fenêtre est ouverte
  useEffect(() => {
    if (typeof MutationObserver === 'undefined') return undefined;
    const obs = new MutationObserver(() => { if (ref.current && ref.current.closest('[inert]')) confirmRendreActive(ref.current); });
    obs.observe(document.body, { attributes: true, attributeFilter: ['inert'], subtree: true });
    return () => obs.disconnect();
  }, []);
  useEffect(() => {
    const avant = document.activeElement;
    // 0.69.0-alpha.1 : une fenêtre de confirmation ouverte depuis une fiche (ex. « Retirer » ou « Rétablir » de la personnalisation d'un
    // formulaire) était montée dans une zone déjà rendue inerte par la fiche : ses boutons ne répondaient pas. Zones inertes recalculées.
    if (typeof sheetInerteMaj === 'function') sheetInerteMaj();
    confirmRendreActive(ref.current);
    const k = (e) => {
      if (e.key === 'Escape') onClose(false);
      if (e.key === 'Tab' && ref.current) { const F = [...ref.current.querySelectorAll('button,[href],input,select,textarea,[tabindex]:not([tabindex="-1"])')].filter((x) => !x.disabled); if (!F.length) return; const i = F.indexOf(document.activeElement);
        if (e.shiftKey && (i <= 0)) { e.preventDefault(); F[F.length - 1].focus(); } else if (!e.shiftKey && i === F.length - 1) { e.preventDefault(); F[0].focus(); } }
    };
    window.addEventListener('keydown', k); return () => { window.removeEventListener('keydown', k); setTimeout(() => { if (typeof sheetInerteMaj === 'function') sheetInerteMaj(); }, 0); try { if (avant && avant.focus && document.contains(avant)) avant.focus(); } catch (e) { /* ignoré */ } };
  }, []);
  return (
    <div className="overlay" style={{ alignItems: 'center', zIndex: 150 }} role="alertdialog" aria-modal="true" aria-label={cfm.title} ref={ref}>
      <div className="sheet" style={{ maxWidth: 480 }}>
        <div className="sheet-b space-y-3"><h2 className="sheet-title text-2xl font-semibold">{cfm.title}</h2><div className="text-sm text-ink2">{cfm.body}</div></div>
        <div className="sheet-f"><Btn onClick={() => onClose(false)} autoFocus={!!cfm.danger} data-cfm-annuler="">{cfm.cancel || 'Annuler'}</Btn><Btn kind={cfm.danger ? 'danger' : 'primary'} onClick={() => onClose(true)} autoFocus={!cfm.danger} data-cfm-ok="">{cfm.ok || 'Confirmer'}</Btn></div>
      </div>
    </div>
  );
}

// 0.87.0-alpha.1 (audit F-M1, F-M2) : état du stockage de cet appareil — conservation durable demandée une fois au démarrage, place
// utilisée relue toutes les 10 minutes et après un enregistrement refusé
function useStockage(storeOK) {
  const [o, setO] = useState({}); const nav = typeof navigator !== 'undefined' ? navigator.storage : null;
  const lire = useCallback(async (demander) => {
    const r = { ...coffreBaseInfo() };
    try { if (nav && nav.persisted) r.persiste = await nav.persisted(); if (demander && r.persiste === false && nav.persist) r.persiste = await nav.persist(); } catch (e) { /* inconnu */ }
    try { if (nav && nav.estimate) { const e = await nav.estimate(); r.usage = e.usage; r.quota = e.quota; } } catch (e) { /* inconnu */ }
    setO(r); return r.persiste;
  }, []);
  useEffect(() => { const t0 = setTimeout(() => lire(true), 1500); const t = setInterval(() => lire(false), (typeof window !== 'undefined' && window.__stockageMs) || STOCKAGE_VERIF_MS); return () => { clearTimeout(t0); clearInterval(t); }; }, [lire]);
  useEffect(() => { if (!storeOK) lire(false); }, [storeOK]);
  useEffect(() => { const f = () => setO((p) => ({ ...p, ...coffreBaseInfo() })); window.addEventListener('oenotrack-stockage', f); return () => window.removeEventListener('oenotrack-stockage', f); }, [lire]);
  return { ...stockageEtat(o), relire: () => lire(false), demander: () => lire(true) };
}
// 0.132.0-alpha.1 : le jeu d'exemple est la « maison à deux vignobles » (exempleDonnees, 35b / 35c : données déjà construites, relues en
// quelques millisecondes). Tests d'interface seulement (window.__oenotrackTests posé par le harnais) : window.__jeuHistorique garde le jeu
// d'exemple d'origine (sampleDb), sur lequel les tests écrits avant sont réglés.
function jeuExemple() { try { if (window.__oenotrackTests && window.__jeuHistorique) return sampleDb(); } catch (e) { /* ignoré */ } return exempleDonnees(); }
function App() {
  const first = useRef(null); if (!first.current) { const l = loadDb(); first.current = { db: l.db || normalizeDb(jeuExemple()), migrated: !!l.migrated, neuf: !l.db, reunie: !!l.reunie, repares: l.repares || [] }; }
  // tests d'interface seulement (window.__oenotrackTests posé par le harnais) : window.__baseSansExemple ouvre le jeu d'exemple sans sa marque,
  // comme une base de l'exploitation (0.126.0-alpha.2 : le jeu d'exemple n'est jamais envoyé dans un dossier ni réuni)
  if (first.current.neuf && !first.current.marqueTest) { first.current.marqueTest = true; try { if (window.__oenotrackTests && window.__baseSansExemple) first.current.db.meta.exemple = false; } catch (e) { /* ignoré */ } }
  const [db, setDb] = useState(first.current.db);
  const dbRef = useRef(db); dbRef.current = db;
  const [storeOK, setStoreOK] = useState(true);
  const [showMig, setShowMig] = useState(first.current.migrated); const [repares, setRepares] = useState(first.current.repares);
  // onglet d'ouverture au démarrage (réglage, dernière page visitée par la personne de la session gardée, ou premier onglet) — 0.47.0-alpha.3
  const [nav, setNav] = useState(() => { const d0 = first.current.db; const s0 = securiteActive(d0) ? sessionLire() : null; const u0 = s0 && utilisateurDe(d0, s0.uid) ? s0.uid : '';
    const L0 = modulesVisibles(d0).filter((m) => moduleAutorise(d0, u0, m) && structureVisible(d0, u0, `module:${m}`)); const n = ongletOuvertureNav(d0, L0.length ? L0 : modulesVisibles(d0), 'demarrage', dernierePageLire(u0)); return { tab: n.tab, sub: n.sub }; });
  const nouvelleOpRef = useRef(() => {}); const etroit = useEtroit(); // 0.76.0-alpha.1 : jusqu'à 1024 px, opérateur et Drive passent derrière « ⋯ »
  const lateral = !useEtroit(900); const latLarge = !useEtroit(MENU_LAT_LARGE - 1); const [latPref, setLatPref] = useState(menuLatPrefLire); const latReplie = !menuLatDeplie(latPref, latLarge); // 0.84.0-alpha.1 : menu latéral au bureau (au-delà de 900 px), déplié dès 1 440 px ou selon le réglage de cet appareil
  const [menuBas, setMenuBas] = useState(false); // 0.76.0-alpha.1 : menu de la barre basse
  const [aFaireOuv, setAFaireOuv] = useState(false); const tel = useTel(); // 0.93.0-alpha.1 (audit E-M9) : « À faire » de la barre basse ; téléphone : une barre de moins
  const [hdrPlus, setHdrPlus] = useState(false); // en-tête compact au téléphone : statuts, thème et visite derrière « ⋯ » (0.48.0-alpha.1)
  const groupeMemo = useRef({}); // dernier sous-onglet ouvert de chaque onglet regroupé (Vinification)
  const [toastMsg, setToastMsg] = useState(null);
  const [cfm, setCfm] = useState(null);
  // identifiants (0.15.0-alpha.1) : session de cet appareil { uid, garder, t, verrou } — sécurité inactive tant qu'aucun compte n'est activé
  const [session, setSession0] = useState(() => { const s = sessionLire(); if (s && !s.verrou) { const m = securiteReglages(first.current.db).verrouMin; if (m > 0 && s.t && Date.now() - s.t > m * 60000) return { ...s, verrou: true }; } return s; });
  const setSession = useCallback((s) => { setSession0(s); sessionEcrire(s); }, []);
  const secu = securiteActive(db);
  const uSession = secu && session ? utilisateurDe(db, session.uid) : null;
  const uid = uSession && uSession.actif !== false ? uSession.id : ''; // reste le même pendant le verrouillage : la page dessous garde son état
  SITES_SESSION.uid = uid; // 0.201.0-alpha.1 : droits limités à un site — les listes de choix de cuves lisent la personne connectée (40g)
  const nQuar = etroit ? syncQuarantaineNb(db, uid, secu) : 0; // 0.168.0-alpha.2 : changements de sécurité à décider, comptés sur « ⋯ »
  const verrouille = !!(uid && session.verrou);
  const ctrlEtat = useControleOuvert(); // 0.190.0-alpha.1 : contrôle ouvert sur place (69e) — seul écran affiché
  const sessionRef = useRef(''); sessionRef.current = uid;
  useIaEspace(db, uid, { ferme: !!(session && session.verrou) }); // 0.92.0-alpha.1 : jamais déchiffrée en session verrouillée ni auditeur
  // assistant IA de l'espace de travail (0.38.0-alpha.1) : clé commune déchiffrée en mémoire
  const [stack, setStack] = useState([]); // fiches ouvertes : { k: 'lot' | 'cont' | 'fini', id } — la dernière ouverte est au premier plan
  const [traceDlg, setTraceDlg] = useState(null); // fichier de traçabilité : export d'une expédition, traçabilité amont d'une entrée (0.27.0-alpha.1)
  const [opDlg, setOpDlg] = useState(null); const [misc, setMisc] = useState(null); const [menu, setMenu] = useState(null); const [contEdit, setContEdit] = useState(null); const [saisieDlg, setSaisieDlg] = useState(null); /* 0.198.0-alpha.1 : saisie fermée puis reprise (44e) */ const [zoneRanger, setZoneRanger] = useState(null); /* 0.72.0-alpha.2 */ const [rapportTrace, setRapportTrace] = useState(null); const [titreDlg, setTitreDlg] = useState(null); /* 0.130.0-alpha.1 : titres de mouvement Gamma 2 */ const [docsDlg, setDocsDlg] = useState(null); const [ficheDlg, setFicheDlg] = useState(null);
  const [questionnaire, setQuestionnaire] = useState(null); const [visite, setVisite] = useState(false); // configuration et visite guidées (0.43.0-alpha.3)
  const [aide, setAide] = useState(false); // assistant « Comment faire… ? » (0.49.0-alpha.1, IA07 : 68ta-assistant-aide.jsx)
  const [schemaDlg, setSchemaDlg] = useState(null); // schéma de vinification proposé (0.31.0-alpha.1)
  const [ensuiteDlg, setEnsuiteDlg] = useState(null); // 0.117.0-alpha.1 : « Ensuite ? » après une opération
  const [groupeDlg, setGroupeDlg] = useState(null); const [mdpDlg, setMdpDlg] = useState(null); // saisie groupée, mot de passe de chiffrement (0.29.0-alpha.1)
  const [theme, setTheme] = useState(() => { try { return window.localStorage.getItem(THEME_KEY) || window.localStorage.getItem('cuverie-champenoise-theme') || 'auto'; } catch (e) { return 'auto'; } });

  useEffect(() => { setStoreOK(saveDb(db)); }, [db]);
  useRechiffrement(); // 0.87.0-alpha.1 (audit S-m12) : documents, instantanés et points de restauration encore en clair chiffrés en tâche de fond
  const stockage = useStockage(storeOK); // 0.87.0-alpha.1 (audit F-M1, F-M2) : place utilisée, conservation durable demandée au navigateur
  // 0.87.0-alpha.1 (audit F-M1) : modification non enregistrée → le navigateur demande confirmation avant de fermer l'onglet
  useEffect(() => { if (!stockageFermetureARetenir({ echec: !storeOK, illisible: loadDbIllisible(), bloque: ongletBloque() })) return undefined; const f = (e) => { e.preventDefault(); e.returnValue = ''; return ''; }; window.addEventListener('beforeunload', f); return () => window.removeEventListener('beforeunload', f); }, [storeOK]);
  /* 0.53.0-alpha.2 : référentiel des appellations et cahiers des charges préparés pendant un temps mort (première ouverture de Paramètres › Listes ou du Vignoble plus rapide) */
  useEffect(() => { const f = () => { try { appRef(); } catch (e) { /* rien */ } }; const ric = window.requestIdleCallback; const h = ric ? ric(f, { timeout: 4000 }) : setTimeout(f, 1500); return () => { if (ric && window.cancelIdleCallback) window.cancelIdleCallback(h); else clearTimeout(h); }; }, []);
  // écriture chiffrée terminée (coffre de l'appareil) : stockage plein ou refusé signalé comme avant
  useEffect(() => { const f = (e) => { if (e && e.detail && e.detail.cle === STORAGE_KEY) setStoreOK(!!e.detail.ok); }; window.addEventListener('oenotrack-stockage', f); return () => window.removeEventListener('oenotrack-stockage', f); }, []);
  useEffect(() => { if (first.current.reunie) setTimeout(() => toast('Données saisies avec une version antérieure d’Œnotrack sur cet appareil : réunies à la base chiffrée (rien n’est perdu).'), 600); }, []);
  const [sysDark, setSysDark] = useState(() => { try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; } });
  useEffect(() => { let mq = null; const f = (e) => setSysDark(!!e.matches); try { mq = window.matchMedia('(prefers-color-scheme: dark)'); if (mq.addEventListener) mq.addEventListener('change', f); else mq.addListener(f); } catch (e) { /* ignoré */ } return () => { try { if (mq) { if (mq.removeEventListener) mq.removeEventListener('change', f); else mq.removeListener(f); } } catch (e) { /* ignoré */ } }; }, []);
  syncConfig(db); // échelle des crus personnalisée → variables globales
  const charte = charteDef(db.settings.charte);
  const mode = theme === 'auto' ? (sysDark ? 'dark' : 'light') : theme; // toutes les chartes existent en clair et en sombre
  useEffect(() => { const el = document.documentElement; el.setAttribute('data-charte', charte.id); el.setAttribute('data-mode', mode); el.setAttribute('data-band', (charte.bands || {})[mode] || 'dark'); el.style.colorScheme = mode; }, [charte.id, mode]);
  const [apparence, setApparence] = useState(false); const [versionOpen, setVersionOpen] = useState(false);
  // informations légales (0.21.0-alpha.1) : ouvertes depuis le pied de page, l'écran de connexion ou une adresse …/#mentions-legales
  const [legal, setLegal] = useState(() => legalOngletDeHash(window.location.hash) || null);
  useEffect(() => { const f = () => { const o = legalOngletDeHash(window.location.hash); if (o) { setLegal(o); retourEntreeLien(window.location.pathname + window.location.search); } }; window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  // page d'accueil (0.23.0-alpha.1) : présentation à la toute première ouverture sur cet appareil, jusqu'à « Ouvrir Œnotrack » ; ensuite
  // seulement depuis le lien « Présentation » du pied de page ('revoir')
  const [accueil, setAccueil] = useState(() => {
    let marque = ''; try { marque = window.localStorage.getItem(ACCUEIL_KEY) || ''; } catch (e) { /* stockage indisponible */ }
    const d = accueilDecision({ marque, base: !first.current.neuf, recherche: window.location.search });
    try { if (d.marque !== marque) window.localStorage.setItem(ACCUEIL_KEY, d.marque); } catch (e) { /* ignoré */ }
    return d.montrer ? 'premier' : null;
  });
  const entrer = () => { const premiere = accueil === 'premier' && first.current.neuf && !((dbRef.current || {}).settings || {}).personnalisation; try { window.localStorage.setItem(ACCUEIL_KEY, 'vu'); } catch (e) { /* ignoré */ } setAccueil(null); try { window.scrollTo(0, 0); } catch (e) { /* ignoré */ } if (premiere) setQuestionnaire({ premiere: true }); };
  const revoirAccueil = () => { setAccueil('revoir'); try { window.scrollTo(0, 0); } catch (e) { /* ignoré */ } };
  // 0.152.0-alpha.1 : adresse retouchée aussi après le recul de l'historique (la page légale fermée retire son étape)
  const sansLienLegal = () => { if (legalOngletDeHash(window.location.hash)) retourAdresse(window.location.pathname + window.location.search); };
  const fermerLegal = () => { setLegal(null); sansLienLegal(); retourEnSuite(sansLienLegal); };
  useEffect(() => {
    document.documentElement.removeAttribute('data-theme');
    try { window.localStorage.setItem(THEME_KEY, theme); } catch (e) { /* ignoré */ }
  }, [theme]);
  useEffect(() => { // couleurs personnalisées (revendications, échelle) → variables CSS des pastilles
    const st = document.documentElement.style; const ap = db.apparence;
    QUALIFS.forEach((q) => st.setProperty(`--q${q.id}`, qColor(db, q.id))); ECHELLES.forEach((e) => st.setProperty(`--e${e.id}`, eColor(db, e.id)));
  }, [db.apparence, db.lists.qualifs, db.lists.echelles]);
  useEffect(() => { if (!toastMsg) return undefined; const t = setTimeout(() => setToastMsg(null), toastMsg.action ? 10000 : toastMsg.kind === 'bad' ? 8000 : 4500); return () => clearTimeout(t); }, [toastMsg]);

  const toast = useCallback((msg, kind, action) => setToastMsg({ msg, kind, action, id: Date.now() }), []);
  // mot de passe de chiffrement demandé au besoin (sauvegarde, restauration, Drive chiffré) : (en-tête, raison) → clé ou null (0.29.0-alpha.1)
  useEffect(() => { CHIFFRE_DEMANDER = (entete, raison) => new Promise((res) => setMdpDlg({ mode: 'saisir', entete: entete || {}, raison, res })); return () => { CHIFFRE_DEMANDER = null; }; }, []);
  const dangerRef = useRef(0); // 0.48.0-alpha.1 : action dangereuse confirmée → la modification qui suit peut être annulée pendant 10 s
  const confirm = useCallback((o) => new Promise((res) => setCfm({ ...o, res: (v) => { if (v && o && o.danger) dangerRef.current = Date.now(); res(v); } })), []);
  const act = useCallback((fn, okMsg, opts) => {
    // 0.89.0-alpha.1 (audit E-C1) : un nombre ambigu ou mal écrit encore à l'écran → rien n'est enregistré (refus montré sous le champ)
    if (!(opts && opts.systeme) && nombresRefusMontrer()) { const rn = fail(NOMBRE_REFUS_ENREGISTRER); toast(rn.msg, 'bad'); try { ficheErreur(rn); } catch (e) { /* ignoré */ } return rn; }
    const avant = dbRef.current; const d = clone(avant); let r;
    try { r = fn(d); } catch (e) { console.error(e); r = fail('Erreur interne : ' + e.message); }
    if (r && r.ok === false) { toast(r.msg, 'bad'); try { ficheErreur(r); } catch (e) { /* ignoré */ } return r; } // 0.48.0-alpha.1 : erreur aussi dans la fiche ouverte (sous le champ)
    if (!(opts && opts.systeme)) { const bl = blocageIntercepter(avant, d, sessionRef.current); if (bl) return bl; } // 0.190.0-alpha.1 : emploi ou expédition d'un lot bloqué à confirmer (69g)
    // identifiants activés : chaque modification est contrôlée (droits du profil) puis tracée (journal, saisi / corrigé par)
    if (!(opts && opts.systeme) && securiteActive(avant)) {
      let g; try { g = gardeDroits(avant, d, sessionRef.current); } catch (e) { console.error(e); g = { ok: false, msg: 'Erreur interne (droits) : ' + e.message }; }
      if (!g.ok) { try { syncConfig(avant); } catch (e) { /* listes globales : remises comme avant la modification refusée */ } toast(g.msg, 'bad'); try { ficheErreur(fail(g.msg)); } catch (e) { /* ignoré */ } return fail(g.msg); }
      gardeAppliquer(d, g, sessionRef.current);
    }
    // 0.191.0-alpha.1 : corrections gardées (ancienne et nouvelle valeur), écritures d'un mois validé (34e) ; motif manquant : rien n'est enregistré
    if (typeof ecrNoter === 'function') { const e = ecrNoter(avant, d, { par: securiteActive(avant) ? sessionRef.current : '', op: moiLire() }); if (!e.ok) { toast(e.msg, 'bad'); try { syncConfig(avant); ficheErreur(e); } catch (x) { /* ignoré */ } ecrMotifDemander(() => actRef.current(fn, okMsg, opts)); return e; } }
    d.meta.modifLe = new Date().toISOString(); // départage les conflits de synchronisation (la modification la plus récente gagne)
    const annulable = dangerRef.current && Date.now() - dangerRef.current < 15000 && !(opts && opts.systeme); dangerRef.current = 0;
    dbRef.current = d; setDb(d);
    if (annulable) { // « Annuler » : rétablit la base d'avant, seulement si rien n'a changé depuis (contrôlée et tracée comme toute modification)
      toast(okMsg || 'Modification enregistrée.', null, { label: 'Annuler', fn: () => { if (dbRef.current !== d) { toast('Impossible d’annuler : la base a changé depuis.', 'bad'); return; } actRef.current((x) => { const seq = num(x.meta && x.meta.seq); const jx = { audit: x.audit, auditArchives: x.auditArchives }; /* 0.198.0-alpha.1 (audit S-06) : journal des accès gardé, sinon « Annuler » était refusé avec les identifiants */ Object.keys(x).forEach((k) => { delete x[k]; }); Object.assign(x, clone(avant)); Object.keys(jx).forEach((k) => { if (jx[k] !== undefined) x[k] = jx[k]; }); x.meta = { ...x.meta, seq: Math.max(num(x.meta && x.meta.seq), seq) }; return okr(); }, 'Suppression annulée.'); /* 0.66.0-alpha.4 : le compteur des identifiants ne revient jamais en arrière */ } });
    } else if (okMsg) toast(okMsg);
    return r || okr();
  }, [toast]);
  const actRef = useRef(null); actRef.current = act;
  const applyDb = useCallback((nd) => { dbRef.current = nd; setDb(nd); }, []); // remplacement en douceur (synchronisation) : les fiches ouvertes restent
  const sync = useDriveSync({ db, dbRef, applyDb, toast, uidRef: sessionRef });
  const cloud = useCloud({ db, dbRef, applyDb, toast, uidRef: sessionRef }); // 0.58.0-alpha.2 : qui est connecté (adoption d'un dossier par un non-administrateur) // stockage dans un dossier Google Drive / OneDrive / Dropbox / de l'ordinateur
  // 0.100.0-alpha.1 : le navigateur signale que la place manque et un dossier est relié → copies locales de documents déjà envoyés libérées d'office
  const liberationAuto = useRef(0);
  useEffect(() => {
    if (!stockage.alerte || stockage.pct === null || !cloud.lie || (cloud.etat || {}).suspendu) return;
    const besoin = docsLibererBesoin({ usage: stockage.usage, quota: stockage.quota }); if (!besoin || Date.now() - liberationAuto.current < STOCKAGE_VERIF_MS) return;
    liberationAuto.current = Date.now(); cloud.docsLiberer({ octets: besoin, auto: true }).then((n) => { if (n) stockage.relire(); }).catch(() => null);
  }, [stockage.alerte, stockage.pct, cloud.lie]);
  const stab = useStabilite({ db, nav, cloud }); // 0.84.0-alpha.1 : enregistreur de stabilité (relevés sur cet appareil, fermeture inattendue)

  const camp = db.campagnes.find((c) => c.id === db.settings.campagneActive) || db.campagnes[0];
  const R = useMemo(() => campEtatR(db, camp), [db, camp && camp.id, campEtatDate(camp)]); // campagne antérieure : état à sa fin (0.34.0-alpha.1)
  const defaultDate = (() => { const t = todayISO(); return t >= camp.debut && t <= camp.fin ? t : (t < camp.debut ? camp.debut : camp.fin); })();
  const setTab = useCallback((tab0, sub0, sub2) => { // 0.57.0-alpha.1 : sub2 = étape d'une rubrique (Vignoble)
    let tab = tab0 === 'registres' && SOUS_PARAMS.includes(sub0) ? 'params' : tab0; let sub = sub0;
    if (MODULES_DANS[tab]) { // module rangé dans l'onglet d'un autre (déclassements → Opérations & Assemblages)
      if (!moduleActif(dbRef.current, tab)) { toast(`Le module « ${moduleNom(tab)} » est désactivé : réactivez-le dans Paramètres › Structure & affichage.`, 'bad'); return; }
      if (!moduleAutorise(dbRef.current, sessionRef.current, tab)) { toast(`Votre profil ne donne pas accès au module « ${moduleNom(tab)} ».`, 'bad'); return; }
      sub = tab; tab = MODULES_DANS[tab];
    }
    // réglage de Paramètres rangé dans un autre onglet (0.39.0-alpha.1 : opérations, schémas, barèmes) : ouvert là-bas s'il est affiché
    if (tab === 'params' && typeof paramsDeplaceOk === 'function' && paramsDeplaceOk(dbRef.current, sessionRef.current, sub)) { const v = PARAMS_DEPLACES[sub]; tab = v.tab; sub = v.sub; }
    if (!moduleActif(dbRef.current, tab)) { toast(`Le module « ${moduleNom(tab)} » est désactivé : réactivez-le dans Paramètres › Structure & affichage.`, 'bad'); return; }
    if (!moduleAutorise(dbRef.current, sessionRef.current, tab)) { toast(`Votre profil ne donne pas accès au module « ${moduleNom(tab)} ».`, 'bad'); return; }
    if (sub === 'reglages' && REGLAGES_SOUS_ONGLET[tab]) sub = REGLAGES_SOUS_ONGLET[tab]; // 0.93.0-alpha.1 (audit E-M8) : setTab(module, 'reglages') mène aux réglages de tout module
    setNav({ tab, sub: sub || null, ...(sub2 ? { sub2 } : {}) }); setStack([]); window.scrollTo({ top: 0 });
  }, [toast]);
  // module ouvert désactivé (ici ou sur un autre appareil) : retour au premier module actif
  // 0.200.0-alpha.1 : modules cachés par le type de structure et le niveau (Paramètres › Structure & affichage) ; un module caché ouvert par un lien
  // est montré tant qu'il est ouvert
  const visibles = modulesVisibles(db).filter((m) => moduleAutorise(db, uid, m) && (m === nav.tab || structureVisible(db, uid, `module:${m}`)));
  useEffect(() => { if (!visibles.includes(nav.tab)) setNav({ tab: ongletOuverture(db, visibles), sub: null }); }, [visibles.join(), nav.tab]);
  useEffect(() => { document.addEventListener('keydown', tablistClavier); return () => document.removeEventListener('keydown', tablistClavier); }, []); // 0.93.0-alpha.1 (audit E-M3) : flèches dans les barres d'onglets
  useEffect(() => { try { const g = ongletDe(nav.tab); document.title = `${g !== nav.tab ? `${traduire(moduleNom(nav.tab))} · ` : ''}${traduire(moduleNom(g))} · Œnotrack`; } catch (e) { /* ignoré */ } }, [nav.tab, LANGUE]); // titre de l'onglet du navigateur (0.48.0-alpha.1)
  useEffect(() => { const g = ongletDe(nav.tab); if (ONGLETS_GROUPES[g]) groupeMemo.current[g] = nav.tab; }, [nav.tab]);
  useEffect(() => { if (!accueil && !verrouille && (!secu || uid)) dernierePageEcrire(uid, nav); }, [nav.tab, nav.sub, uid, verrouille, accueil, secu]); // dernière page visitée (0.47.0-alpha.3)
  // 0.152.0-alpha.1 : « retour » (Android, iPhone, Précédent) — fenêtre ouverte fermée d'abord, puis écran d'avant ; au premier écran,
  // « Refaites retour pour quitter Œnotrack. ». Chaque changement d'écran ajoute une étape (sauf celui fait par « retour » lui-même).
  const retourRef = useRef({}); retourRef.current = { bloque: verrouille && !accueil && !legal, ecran: !accueil && !verrouille && (!secu || !!uid) };
  useEffect(() => {
    RETOUR.toast = (m) => toast(m); RETOUR.bloque = () => !!retourRef.current.bloque;
    RETOUR.nav = (n) => { navRetour.current = true; setNav({ tab: n.tab, sub: n.sub || null, ...(n.sub2 ? { sub2: n.sub2 } : {}) }); try { window.scrollTo({ top: 0 }); } catch (e) { /* ignoré */ } };
    return retourDemarrer();
  }, []);
  const navPrec = useRef(nav); const navRetour = useRef(false);
  useEffect(() => {
    const p = navPrec.current; navPrec.current = nav;
    if (navRetour.current) { navRetour.current = false; return; }
    if (retourNavEgal(p, nav) || !retourRef.current.ecran) return;
    retourPousser({ type: 'nav', nav: { tab: p.tab, sub: p.sub || null, ...(p.sub2 ? { sub2: p.sub2 } : {}) } });
  }, [nav.tab, nav.sub, nav.sub2]);
  useRetourCouche(hdrPlus, () => setHdrPlus(false));
  useRetourCouche(accueil === 'revoir', () => entrer());
  const onglets = ongletsBarre(visibles);
  // 0.76.0-alpha.1 (audit d'ergonomie) : « ＋ Opération » depuis n'importe quel écran → journal des opérations, choix des opérations ouvert
  const nouvelleOp = () => { NOUVELLE_OP_DEMANDE.le = Date.now(); setHdrPlus(false); setTab('ops', 'journal'); try { window.dispatchEvent(new CustomEvent('oenotrack-nouvelle-op')); } catch (e) { /* ignoré */ } };
  nouvelleOpRef.current = nouvelleOp;
  const ouvrirOnglet = (o) => { const M = ongletMembres(o, visibles); const m = groupeMemo.current[o]; setTab(M.includes(m) ? m : M[0] || o); };
  const push = useCallback((k, id) => setStack((s) => { const top = s[s.length - 1]; if (top && top.k === k && top.id === id) return s; return [...s.filter((x) => !(x.k === k && x.id === id)), { k, id }]; }), []);
  const showLot = useCallback((id) => push('lot', id), [push]); const showCont = useCallback((id) => { const m = siteFicheRefus(dbRef.current, sessionRef.current, 'contenant', id); if (m) { toast(m, 'bad'); return; } /* 0.201.0-alpha.1 : contenant d'un site masqué — recherche, lien « #cuve= », lien d'une fiche */ push('cont', id); }, [push]); const showFini = useCallback((id) => push('fini', id), [push]);
  // lien direct vers la fiche d'une cuve (étiquette QR : …#cuve=identifiant, 0.29.0-alpha.1) : ouverte dès que l'application est prête (après connexion)
  const lienAttente = useRef(null);
  useEffect(() => { const lire = () => { const x = lienCuveLire(window.location.hash, window.location.search); if (x) { lienAttente.current = x.cuve; setLienN((n) => n + 1); } }; lire(); window.addEventListener('hashchange', lire); return () => window.removeEventListener('hashchange', lire); }, []);
  const [lienN, setLienN] = useState(0);
  useEffect(() => {
    const id = lienAttente.current; if (!id || accueil || (secu && (!uid || verrouille))) return;
    lienAttente.current = null; try { const u = window.location; const h = String(u.hash || '').replace(/(^#|&)cuve=[^&]*/, '').replace(/^#?&?/, ''); retourAdresse(u.pathname + u.search.replace(/([?&])cuve=[^&#]*&?/, '$1').replace(/[?&]$/, '') + (h ? `#${h}` : '')); } catch (e) { /* ignoré */ }
    if (dbRef.current.contenants.some((c) => c.id === id)) showCont(id); else toast('Cette étiquette ne correspond à aucun contenant de cette base (autre exploitation, ou contenant pas encore synchronisé sur cet appareil).', 'bad');
  }, [lienN, accueil, secu, uid, verrouille]);
  // 0.167.0-alpha.1 : fiche d'un produit d'hygiène ou de maintenance, ouverte par son QR code (…#produit=h.identifiant)
  const showProduit = (dom, id) => {
    if (!lpProduit(dbRef.current, dom, id)) { toast('Ce QR code ne correspond à aucun produit de cette base (autre exploitation, ou produit supprimé).', 'bad'); return false; }
    if (secu && LP_DOMAINES[dom].modules.every((m) => niveauModule(dbRef.current, uid, m) === 'aucun')) { toast('Votre profil ne permet pas de consulter ce produit.', 'bad'); return false; }
    push(dom === 'intrants' ? 'pintr' : dom === 'maintenance' ? 'pmaint' : 'phyg', id); return true;
  };
  const lienProd = useRef(null); const [lienPN, setLienPN] = useState(0);
  useEffect(() => { const lire = () => { const x = lienProduitLire(window.location.hash); if (x) { lienProd.current = x; setLienPN((n) => n + 1); } }; lire(); window.addEventListener('hashchange', lire); return () => window.removeEventListener('hashchange', lire); }, []);
  useEffect(() => {
    const x = lienProd.current; if (!x || accueil || (secu && (!uid || verrouille))) return;
    lienProd.current = null; try { const u = window.location; const h = String(u.hash || '').replace(/(^#|&)produit=[^&]*/, '').replace(/^#?&?/, ''); retourAdresse(u.pathname + u.search + (h ? `#${h}` : '')); } catch (e) { /* ignoré */ }
    showProduit(x.domaine, x.id);
  }, [lienPN, accueil, secu, uid, verrouille]);
  // 0.181.0-alpha.1 : fiche d'un emplacement de cave, ouverte par son QR code (…#emplacement=identifiant)
  const showEmplacement = (id) => {
    if (!emplacementDe(dbRef.current, id)) { toast('Cette étiquette ne correspond à aucun emplacement de cette base (autre exploitation, ou emplacement supprimé).', 'bad'); return false; }
    if (secu && niveauModule(dbRef.current, uid, 'cave') === 'aucun') { toast('Votre profil ne permet pas de consulter la cave.', 'bad'); return false; }
    const mS = siteFicheRefus(dbRef.current, uid, 'emplacement', id); if (mS) { toast(mS, 'bad'); return false; } // 0.201.0-alpha.1 : emplacement d'un site masqué
    push('emp', id); return true;
  };
  const lienEmp = useRef(''); const [lienEN, setLienEN] = useState(0);
  useEffect(() => { const lire = () => { const x = lienEmplacementLire(window.location.hash); if (x) { lienEmp.current = x.emplacement; setLienEN((n) => n + 1); } }; lire(); window.addEventListener('hashchange', lire); return () => window.removeEventListener('hashchange', lire); }, []);
  useEffect(() => {
    const id = lienEmp.current; if (!id || accueil || (secu && (!uid || verrouille))) return;
    lienEmp.current = ''; try { const u = window.location; const h = String(u.hash || '').replace(/(^#|&)emplacement=[^&]*/, '').replace(/^#?&?/, ''); retourAdresse(u.pathname + u.search + (h ? `#${h}` : '')); } catch (e) { /* ignoré */ }
    showEmplacement(id);
  }, [lienEN, accueil, secu, uid, verrouille]);
  // 0.182.0-alpha.1 : fiche d'un lieu, ouverte par son étiquette (…#lieu=clé)
  const showLieu = (cle) => {
    if (!lieuInfos(dbRef.current, cle)) { toast('Cette étiquette ne correspond à aucun lieu de cette base (autre exploitation, ou lieu supprimé).', 'bad'); return false; }
    if (secu && ['hygiene', 'cave', 'cuverie'].every((m) => niveauModule(dbRef.current, uid, m) === 'aucun')) { toast('Votre profil ne permet pas de consulter ce lieu.', 'bad'); return false; }
    push('lieu', cle); return true;
  };
  const lienLi = useRef(null); const [lienLN, setLienLN] = useState(0);
  useEffect(() => { const lire = () => { const x = lienLieuLire(window.location.hash); if (x) { lienLi.current = x; setLienLN((n) => n + 1); } }; lire(); window.addEventListener('hashchange', lire); return () => window.removeEventListener('hashchange', lire); }, []);
  useEffect(() => {
    const x = lienLi.current; if (!x || accueil || (secu && (!uid || verrouille))) return;
    lienLi.current = null; try { const u = window.location; const h = String(u.hash || '').replace(/(^#|&)lieu=[^&]*/, '').replace(/^#?&?/, ''); retourAdresse(u.pathname + u.search + (h ? `#${h}` : '')); } catch (e) { /* ignoré */ }
    showLieu(x);
  }, [lienLN, accueil, secu, uid, verrouille]);
  const showOperateur = useCallback((id) => push('opr', id), [push]);
  // opérateur de cet appareil : proposé d'office dans les nouvelles opérations (mémorisé dans ce navigateur seulement)
  const [moi0, setMoi0] = useState(moiLire); const oMoi = operateurDe(db, moi0);
  const oUser = uid && uSession.operateurId ? operateurDe(db, uSession.operateurId) : null; // utilisateur connecté relié à un opérateur : c'est lui qui saisit
  const moi = oUser && oUser.actif !== false ? oUser.id : oMoi && oMoi.actif !== false ? moi0 : '';
  const setMoi = useCallback((id) => { setMoi0(id || ''); moiEcrire(id || ''); }, []);

  // connexion, verrouillage (manuel ou après inactivité), déconnexion
  const derniereActivite = useRef(Date.now()); const derniereEcriture = useRef(0);
  // connexion (0.34.0-alpha.1) : ouverture sur l'onglet choisi (Paramètres › Modules) ou le premier de la barre — plus sur « Société &
  // opérateurs » (l'écran de connexion, sans droits, retombait sur Paramètres). 0.47.0-alpha.3 : un réglage pour la connexion et un pour
  // le déverrouillage (par défaut : la page en cours reste telle quelle, formulaire intact, si elle est toujours accessible).
  const [connexionAutre, setConnexionAutre] = useState(false); // 0.108.0-alpha.2 : « Changer d’utilisateur » — l’écran de connexion ne repropose pas l’empreinte de la personne d’avant
  const sessionEtat = useRef(session); sessionEtat.current = session; const navRef = useRef(nav); navRef.current = nav;
  const connecter = useCallback((id, garder, opts) => {
    const s0 = sessionEtat.current; const d = dbRef.current; const L = modulesVisibles(d).filter((m) => moduleAutorise(d, id, m) && structureVisible(d, id, `module:${m}`));
    setConnexionAutre(false); derniereActivite.current = Date.now(); setSession({ uid: id, garder: !!garder, t: Date.now(), d: Date.now(), verrou: false }); // 0.92.0-alpha.1 : d = heure de la connexion (durée maximale de 30 jours)
    if (opts && opts.rester) return; // activation des identifiants depuis Paramètres : on y reste (code de secours affiché)
    // déverrouillage de la même session (réglage « dernière page visitée », par défaut) : la page en cours reste, formulaire intact ;
    // sinon : onglet du moment (connexion ou déverrouillage, 0.47.0-alpha.3)
    const deverrou = !!(s0 && s0.verrou && s0.uid === id); const cour = navRef.current;
    if (deverrou && ongletReglage(d, 'deverrouillage') === 'derniere' && L.includes(cour.tab)) return;
    const n = ongletOuvertureNav(d, L, deverrou ? 'deverrouillage' : 'connexion', deverrou ? cour : dernierePageLire(id));
    setNav({ tab: n.tab, sub: n.sub || null });
  }, [setSession]);
  const verrouiller = useCallback((auto) => { const id = sessionRef.current; if (!id) return; act((d) => auditAjouter(d, { uid: id, action: 'verrouillage', resume: auto ? 'Verrouillage automatique (inactivité)' : 'Session verrouillée', appareil: appareilNom() }), null, { systeme: true }); setSession({ uid: id, garder: !!(session && session.garder), t: Date.now(), d: (session && session.d) || 0, verrou: true });
    // 0.92.0-alpha.1 (audit S-m7) : menus, « ⋯ », visite guidée et aide refermés au verrouillage (les fiches ouvertes gardent leur saisie)
    setMenu(null); setMenuBas(false); setAFaireOuv(false); setHdrPlus(false); setVisite(false); setAide(false);
    // (audit S-M2) coffre à mot de passe réglé pour se refermer : page rechargée une fois les écritures finies
    if (typeof coffreAFermerAuVerrou === 'function' && coffreAFermerAuVerrou()) { Promise.resolve(coffreAttendre()).catch(() => null).then(() => { try { window.location.reload(); } catch (e) { /* ignoré */ } }); }
  }, [act, session, setSession]);
  const deconnecter = useCallback(() => { const id = sessionRef.current || (session && session.uid); if (id && utilisateurDe(dbRef.current, id)) act((d) => auditAjouter(d, { uid: id, action: 'deconnexion', resume: 'Déconnexion', appareil: appareilNom() }), null, { systeme: true }); setSession(null); setStack([]); setOpDlg(null); setSaisieDlg(null); setMisc(null); setMenu(null); setContEdit(null); setZoneRanger(null); setDocsDlg(null); setToastMsg(null); }, [act, session, setSession]);
  const changerUtilisateur = useCallback(() => { setConnexionAutre(true); deconnecter(); }, [deconnecter]);
  useEffect(() => { // verrouillage automatique
    if (!uid || verrouille) return undefined;
    const ecrire = (t) => { sessionEcrire({ uid, garder: !!(session && session.garder), t, d: (session && session.d) || 0, verrou: false }); derniereEcriture.current = Date.now(); };
    const bouge = () => { const n = Date.now(); derniereActivite.current = n; if (sessionAEcrire(n, derniereEcriture.current)) ecrire(n); }; // 0.154.0-alpha.2 : au plus toutes les 20 s, même sans pause
    // application fermée ou mise en arrière-plan : dernière activité gardée — seulement dans une session encore valide de l'appareil
    // (retirée, retouchée, périmée ou verrouillée : rien n'est réécrit)
    const quitte = () => { const s = sessionLire(); if (!s || s.uid !== uid || s.verrou || !(derniereActivite.current > (s.t || 0))) return; sessionEcrire({ ...s, t: derniereActivite.current }); };
    const cache = () => { if (document.visibilityState === 'hidden') quitte(); };
    const ev = ['pointerdown', 'keydown', 'wheel', 'touchstart']; ev.forEach((x) => window.addEventListener(x, bouge, { passive: true }));
    window.addEventListener('pagehide', quitte); document.addEventListener('visibilitychange', cache);
    const iv = setInterval(() => { const m = securiteReglages(dbRef.current).verrouMin; if ((m > 0 && Date.now() - derniereActivite.current > m * 60000) || sessionPerimee(session)) verrouiller(true); }, 15000); // 0.92.0-alpha.1 : session de plus de 30 jours → verrouillée
    return () => { ev.forEach((x) => window.removeEventListener(x, bouge)); window.removeEventListener('pagehide', quitte); document.removeEventListener('visibilitychange', cache); clearInterval(iv); };
  }, [uid, verrouille, verrouiller]);
  useEffect(() => { // écran verrouillé : le reste de la page est inerte (clavier, lecteurs d'écran), Échap ne ferme rien dessous
    if (!verrouille || accueil) return undefined; /* 0.45.0-alpha.1 : page de présentation ouverte depuis l'écran verrouillé (sans données) : utilisable */
    const echap = (e) => { if (e.key === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); } };
    window.addEventListener('keydown', echap, true);
    const els = [...document.body.children].filter((el) => !el.hasAttribute('data-verrou') && el.tagName !== 'SCRIPT'); els.forEach((el) => el.setAttribute('inert', ''));
    return () => { window.removeEventListener('keydown', echap, true); els.forEach((el) => el.removeAttribute('inert')); };
  }, [verrouille, accueil]);
  // session d'un compte désactivé ou supprimé (depuis un autre appareil) : retour à l'écran de connexion
  useEffect(() => { if (secu && session && !uid) { setSession(null); setStack([]); setOpDlg(null); } }, [secu, session, uid]);
  const ctx = {
    db, R, act, toast, confirm, camp, defaultDate, nav, setTab, showLot, showCont, showFini, showProduit, showEmplacement, showLieu, showOperateur, moi, setMoi, storeOK, stockage, sync, cloud, applyDb,
    uid, secu, niveau: (m) => niveauModule(db, uid, m), droit: (k) => peut(db, uid, k), connecter, deconnecter, verrouiller,
    rouvrirSaisie: (C, props) => { setMenu(null); setSaisieDlg({ C, props, k: Date.now() }); },
    openOp: (type, preset, editId, opts) => { setMenu(null); setOpDlg({ type, preset, editId, ...(opts || {}) }); },
    openDocs: (cible, kind, title) => { setMenu(null); setDocsDlg({ cible, kind, title, k: Date.now() }); }, openTrace: (x) => { setMenu(null); setTraceDlg(x ? { ...x, n: Date.now() } : null); }, openLegal: (o) => { setMenu(null); setLegal(o || 'mentions'); }, openFiche: (sources) => { setMenu(null); setFicheDlg({ sources, k: Date.now() }); },
    openAnalyse: (preset) => { setMenu(null); setMisc({ kind: 'analyse', preset }); }, openDeg: (preset) => { setMenu(null); setMisc({ kind: 'deg', preset, k: Date.now() }); }, openEch: (preset) => { setMenu(null); setMisc({ kind: 'ech', preset }); }, openEchFiche: (id) => { setMenu(null); setMisc({ kind: 'echfiche', id }); }, openEnvoiDist: (preset) => { setMenu(null); setMisc({ kind: 'dist', preset, k: Date.now() }); }, openBon: (cle) => { setMenu(null); setMisc({ kind: 'bon', cle, k: Date.now() }); }, // 0.108.0-alpha.1 : prélever des échantillons codés
    // 0.97.0-alpha.1 : dégustation d'un lot, d'une cuve, ou séance à rouvrir ({ id })
    openHyg: (preset) => { setMenu(null); setMisc({ kind: 'hyg', preset }); },
    openGroupe: (x) => { setMenu(null); setGroupeDlg(x ? { ...x, k: Date.now() } : null); },
    // 0.117.0-alpha.1 : « Ensuite ? » — choix validé « moins intrusif » : un message en bas avec « Voir la suite », qui ouvre la fenêtre
    openEnsuite: (x) => { if (!x || !(x.props || []).length) return; toast(`${x.n > 1 ? `${x.n} opérations validées` : 'Opération validée'}. Ensuite : ${x.props.map((p) => p.label).join(', ')}.`, undefined, { label: 'Voir la suite', fn: () => setEnsuiteDlg({ ...x, k: Date.now() }) }); },
    openSchema: (x) => { setMenu(null); setSchemaDlg(x ? { ...x, k: Date.now() } : null); },
    nouvelleOp: () => nouvelleOpRef.current(), openQuestionnaire: (x) => setQuestionnaire(x || { premiere: false }), openVisite: () => setVisite(true), openAide: (x) => { setMenu(null); setAide(x || true); },
    // 0.56.0-alpha.1 : « Me montrer » d'un guide « Comment faire ? » = visite guidée sur les étapes du guide, puis retour au guide
    montrerGuide: (parcours, guide) => { if (!parcours || !parcours.length) return; setAide(false); setVisite({ parcours, guide, k: Date.now() }); },
    openMenu: (cid, x, y, o) => setMenu({ cid, x, y, k: Date.now(), ...(o && typeof o === 'object' ? o : {}) }), editCont: (id) => { setMenu(null); setContEdit(id); }, rangerZone: (ids) => { setMenu(null); setZoneRanger((Array.isArray(ids) ? ids : [ids]).slice()); }, openReport: (init) => { setMenu(null); const cont = init && init.kind === 'cont'; setRapportTrace({ ...(cont && (init.ids || []).length ? { direct: true } : {}), depart: { type: cont ? 'conts' : 'lots', ids: (init && init.ids) || [] }, k: Date.now() }); } /* 0.129.0-alpha.1 : les lots passent par le rapport de traçabilité */, openTitre: (o) => { setMenu(null); setTitreDlg({ ...(o || {}), k: Date.now() }); }, openRapportTrace: (init) => { setMenu(null); setRapportTrace({ ...(init || {}), k: Date.now() }); },
  };

  /* ----- sauvegarde / restauration / réinitialisation ----- */
  // remplacer toute la base (réinitialiser, exemple, restauration) : droit « Sauvegardes et Drive » ; une base sans identifiants garde ceux d'ici
  const autoriseBase = () => { if (!securiteActive(dbRef.current) || peut(dbRef.current, sessionRef.current, 'sauvegarde')) return true; toast('Droits insuffisants : réservé aux profils « Sauvegardes et Drive ».', 'bad'); return false; };
  // 0.58.0-alpha.2 (audit A3) : restauration par un non-administrateur (droit « Sauvegardes et Drive ») → comptes, profils, sécurité, chiffrement,
  // assistant IA commun et documents expérimentaux de l'appareil gardés ; le journal des accès reçu s'ajoute au journal actuel (securiteRestaurer)
  const garderSecurite = (nd, quoi) => {
    const av = dbRef.current; if (!securiteActive(av)) return nd;
    const admin = estAdmin(av, sessionRef.current); const garde = securiteRestaurer(av, nd, { admin });
    auditAjouter(garde, { uid: sessionRef.current, action: 'securite', resume: admin ? quoi : `${quoi} — comptes et sécurité de l’appareil gardés`, appareil: appareilNom() }); return garde;
  };
  // 0.82.0-alpha.1 (choix validés « strictement vide » et « purge, sécurité gardée ») : base sans aucune donnée ni modèle de départ (crus,
  // équipements et locaux types, plans d'hygiène modèles), réglages d'usine ; comptes, profils, sécurité, chiffrement et assistant IA commun
  // gardés ; documents, instantanés de synchronisation, cache du cadastre et préférences de l'appareil effacés ; dossier de synchronisation
  // délié (jamais vidé) ; un seul point de restauration gardé, celui écrit juste avant
  // 0.198.0-alpha.1 (audit S-03) : des mois d'écritures sont validés → seul un administrateur remplace toute la base
  const adminIci = () => !securiteActive(dbRef.current) || estAdmin(dbRef.current, sessionRef.current);
  const remplacementPermis = () => { if (!autoriseBase()) return false; if (!ecrRemplacementReserve(dbRef.current, adminIci())) return true; toast('Des mois d’écritures sont validés : seul un administrateur peut remplacer toute la base.', 'bad'); return false; };
  const resetEmpty = async () => {
    if (!remplacementPermis()) return;
    const ok = await confirm({ title: 'Réinitialiser à vide ?', body: 'Tout est effacé de ce navigateur : contenants, lots, opérations, analyses, stocks, hygiène, équipements, plans de nettoyage et de maintenance, crus, parcelles, sites et zones, documents joints et réglages. Seuls les comptes et la sécurité sont gardés. Le dossier de synchronisation est délié sans être modifié. Un point de restauration permet d’annuler (Paramètres › Sécurité des importations) ; pensez aussi à exporter la base complète avant.', ok: 'Tout effacer', danger: true });
    if (!ok) return;
    const av = dbRef.current; await pointRetourEcrire(av, 'Remise à zéro de la base');
    const d = baseReinitialisee(av, { uid: sessionRef.current, appareil: appareilNom(), admin: adminIci() });
    loadDbDebloquer(); dbRef.current = d; setDb(d); setStack([]); setMoi(''); cloud.delier(); await sync.delier(true);
    await logoOccupation(() => appareilReinitialiser(d));
    toast('Base réinitialisée à vide : données, documents et réglages effacés de ce navigateur (comptes gardés).');
  };
  const loadSample = async () => {
    if (!remplacementPermis()) return;
    const ok = await confirm({ title: 'Recharger le jeu d’exemple ?', body: 'Les données actuelles seront remplacées par le jeu de démonstration : une maison fictive à deux vignobles (Champagne et Val de Loire), trois sites, des vendanges aux flacons expédiés.', ok: 'Recharger l’exemple', danger: true });
    if (ok) { pointRetourEcrire(dbRef.current, 'Chargement du jeu d’exemple'); const d = gardeJournalGarder(dbRef.current, garderSecurite(normalizeDb(jeuExemple()), 'Jeu d’exemple chargé (comptes gardés)')); dbRef.current = d; setDb(d); setStack([]); sync.suspendre(); cloud.suspendre(); toast('Jeu d’exemple rechargé.'); }
  };
  // point de restauration (0.27.0-alpha.1) : la base de l'appareil est gardée avant d'être remplacée (Paramètres › Sécurité des importations)
  ctx.replaceDb = (nd0, msg, motif) => { if (!autoriseBase()) return false; loadDbDebloquer(); pointRetourEcrire(dbRef.current, motif || 'Base remplacée'); const nd = gardeJournalGarder(dbRef.current, garderSecurite(nd0, 'Sauvegarde restaurée')); nd.meta = { ...(nd.meta || {}), seq: Math.max(num(nd.meta && nd.meta.seq), num(dbRef.current && dbRef.current.meta && dbRef.current.meta.seq)), restaureLe: new Date().toISOString() }; idsSeqPlancher(nd); /* 0.87.0-alpha.1 : base restaurée exprès — les marques de suppression plus anciennes ne retirent pas ses éléments */ /* 0.66.0-alpha.4 : jamais un n° déjà donné sur cet appareil */ if (motif === 'Retour à un point de restauration') ecrRestaurer(dbRef.current, nd, { par: securiteActive(dbRef.current) ? sessionRef.current : '', op: moiLire() }); /* 0.198.0-alpha.1 (audit S-03) */ dbRef.current = nd; setDb(nd); setStack([]); sync.suspendre(); cloud.suspendre(); if (msg) toast(msg); return true; };
  // 0.82.0-alpha.1 (choix validé « remplacement total ») : import d'une sauvegarde — tout vient du fichier (données, réglages, journaux) ;
  // exceptions de sécurité dans baseImportee ; documents de l'ancienne base et instantanés de synchronisation effacés, dossier délié
  ctx.importerBase = async (nd0, msg, o) => {
    if (!remplacementPermis()) return false; const av = dbRef.current; loadDbDebloquer(); await pointRetourEcrire(av, 'Import d’une sauvegarde (toute la base remplacée)');
    const nd = baseImportee(av, nd0, { admin: !securiteActive(av) || estAdmin(av, sessionRef.current), uid: sessionRef.current, appareil: appareilNom(), fichier: o && o.fichier });
    nd.meta = { ...(nd.meta || {}), restaureLe: new Date().toISOString() }; // 0.87.0-alpha.1 : les marques de suppression plus anciennes ne retirent pas ses éléments
    dbRef.current = nd; setDb(nd); setStack([]); cloud.delier(); await sync.delier(true);
    await appareilApresImport(nd); if (msg) toast(msg); return true;
  };
  ctx.resetEmpty = resetEmpty; ctx.loadSample = loadSample; ctx.theme = theme; ctx.setTheme = setTheme; ctx.mode = mode;

  const toggleFreeze = async () => {
    if (camp.figee) {
      const ok = await confirm({ title: `Rouvrir la campagne ${camp.nom} ?`, body: 'Les opérations, arrivages, analyses et entrées d’hygiène de la période redeviennent modifiables et la photo des stocks est supprimée.', ok: 'Rouvrir' });
      if (ok) act((d) => campReopen(d, camp.id), `Campagne ${camp.nom} rouverte.`);
    } else {
      const ok = await confirm({ title: `Figer la campagne ${camp.nom} ?`, body: `Les opérations du ${fmtDate(camp.debut)} au ${fmtDate(camp.fin)} ne pourront plus être modifiées ni supprimées, et une photo des stocks d’ouverture et de clôture sera conservée. Vous pourrez rouvrir la campagne à tout moment.`, ok: 'Figer la campagne' });
      if (ok) act((d) => campFreeze(d, camp.id), `Campagne ${camp.nom} figée.`);
    }
  };

  const hygTachesBadge = useMemo(() => { if (!moduleActif(db, 'hygiene')) return { n: 0, nc: 0 }; try { const T = tachesNonVues(db, planTachesMemo(db, todayISO())).filter((x) => !(x.origine === 'maintenance' && maintDansEquipements(db, uid)) && siteElementVisible(db, uid, 'tache', x)); /* 0.178.0-alpha.1 : sans les « vu » */ return { n: T.length, nc: T.filter((x) => x.etat === 'nonconforme').length }; } catch (e) { console.error(e); return { n: 0, nc: 0 }; } }, [db, uid]);
  const equipBadge = useMemo(() => { if (!maintDansEquipements(db, uid)) return null; try { const T = tachesNonVues(db, equipTaches(db, todayISO(), { memo: true })); return T.length ? { n: T.length, tone: T.some((x) => x.etat === 'retard' || x.interventionId) ? 'bad' : 'warn' } : null; } catch (e) { console.error(e); return null; } }, [db, uid]);
  const pendingAlerts = db.alertes.filter((a) => a.statut === 'attente').length;
  // 0.38.0-alpha.3 : un seul parcours des opérations (plus une recherche par avertissement), refait seulement quand la base change
  const toCheck = useMemo(() => db.ops.filter((o) => (R.warn[o.id] || []).length && !o.verifie && o.date >= camp.debut && o.date <= camp.fin).length, [db, R, camp.debut, camp.fin]);
  const dluoIssues = db.arrivages.filter((a) => { const rest = arrivalRest(R, a); const k = dluoState(a.dluo).k; return rest > 0.0001 && (k === 'expire' || k === 'bientot'); }).length;
  const prevLate = (db.previsions || []).filter((p) => previsionEnRetard(p)).length; // 0.43.0-alpha.2 : étapes d'un plan (sans date) jamais en retard
  const hygT = hygTachesBadge; // plans de nettoyage et de maintenance (0.26.0-alpha.1)
  const badge = { hygiene: hygT.n ? { n: hygT.n, tone: hygT.nc ? 'bad' : 'warn' } : null, previsions: prevLate ? { n: prevLate, tone: 'warn' } : null, ops: pendingAlerts && moduleActif(db, 'declass') && moduleAutorise(db, uid, 'declass') ? { n: pendingAlerts, tone: 'bad' } : toCheck ? { n: toCheck, tone: 'warn' } : null, intrants: dluoIssues ? { n: dluoIssues, tone: 'warn' } : null, equipements: equipBadge };
  const Cmp = TABS_REG[nav.tab];
  const groupe = ONGLETS_GROUPES[ongletDe(nav.tab)] ? ongletDe(nav.tab) : null; const sousOnglets = groupe ? ongletMembres(groupe, visibles) : [];
  // 0.84.0-alpha.1 (choix validé « nombre au plus précis ») : point coloré sur un espace de plusieurs modules, nombre sur un module
  const badgeDe = (o) => { const G = ONGLETS_GROUPES[o]; const p = pastilleEspace(badge, ongletMembres(o, visibles)); return !p ? null : G && G.length > 1 ? { ...p, point: true } : p; };
  const BADGE_SENS = { hygiene: 'tâche(s) d’hygiène ou de maintenance à faire, en retard ou non conformes', previsions: 'opération(s) prévue(s) en retard', ops: pendingAlerts ? 'déclassement(s) à valider' : 'opération(s) à vérifier', intrants: 'lot(s) d’intrants périmé(s) ou bientôt périmé(s)', equipements: 'tâche(s) de maintenance à faire' };
  const badgeTexte = (o, b) => { const M = ongletMembres(o, visibles).filter((m) => badge[m]); return M.map((m) => `${badge[m].n} ${BADGE_SENS[m] || ''}`.trim()).join(' · ') || String((b || {}).n || ''); };
  const aFaire = aFaireListe(badge, visibles);
  // 0.107.0-alpha.1 : « Ma journée » (remplace « À faire ») — tâches du jour ligne par ligne, plus ce que signalent les autres modules
  const journee = useMemo(() => { try { return journeeSites(db, R, maJournee(db, R, { voir: (m) => visibles.includes(m) }), uid); /* 0.201.0-alpha.1 : sans les sites masqués de la personne */ } catch (e) { console.error(e); return null; } }, [db, R, uid, visibles.join(' ')]);
  const journeeBadge = journeeTotal(journee, aFaire);
  const pastilleModule = (id) => (ONGLETS_GROUPES[id] || !visibles.includes(id) ? badgeDe(id) : badge[id] || null);
  const sheetLabel = (sh) => (sh.k === 'emp' ? emplacementChemin(db, sh.id) || 'emplacement' : sh.k === 'cont' ? contName(db, sh.id) : sh.k === 'lot' ? lotCode(db, R, sh.id) : sh.k === 'lieu' ? (lieuInfos(db, sh.id) || {}).nom || 'lieu' : sh.k === 'opr' ? operateurNom(db, sh.id) || 'opérateur' : ['phyg', 'pmaint', 'pintr'].includes(sh.k) ? (lpProduit(db, sh.k === 'pintr' ? 'intrants' : sh.k === 'pmaint' ? 'maintenance' : 'hygiene', sh.id) || {}).nom || 'produit' : ((db.lotsFinis || []).find((f) => f.id === sh.id) || {}).code || 'lot fini');

  if (accueil) {
    return (
      <Ctx.Provider value={ctx}>
        <AccueilPage revoir={accueil === 'revoir'} onOuvrir={entrer} onLegal={setLegal} />
        {legal ? <LegalSheet onglet={legal} onClose={fermerLegal} /> : null}
        {toastMsg ? <ToastVue t={toastMsg} onFin={() => setToastMsg(null)} /> : null}
      </Ctx.Provider>
    );
  }
  // identifiants activés et personne de connecté sur cet appareil : écran de connexion seul (les synchronisations continuent)
  if (secu && !uid) {
    return (
      <Ctx.Provider value={ctx}>
        <EcranConnexion key={connexionAutre ? 'connexion-autre' : 'connexion'} autre={connexionAutre} onConnecte={connecter} onPresentation={revoirAccueil} />
        <LegalLiens className="legal-liens-connexion" onOuvrir={setLegal} />
        {legal ? <LegalSheet onglet={legal} onClose={fermerLegal} /> : null}
        <SyncSheet />
        {cfm ? <ConfirmDialog cfm={cfm} onClose={(v) => { const r = cfm.res; setCfm(null); r(v); }} /> : null}
        {toastMsg ? <ToastVue t={toastMsg} onFin={() => setToastMsg(null)} /> : null}
      </Ctx.Provider>
    );
  }
  // 0.84.0-alpha.1 (mode audit, choix validé « les deux ») : compte auditeur sur place — seulement l'espace auditeur (pièces communiquées,
  // en lecture) ; aucun onglet, aucun réglage, aucune modification
  if (secu && uid && uSession && uSession.audit && uSession.audit.auditId) {
    return (
      <Ctx.Provider value={ctx}>
        {verrouille ? ReactDOM.createPortal(<div className="login-voile" data-verrou=""><EcranConnexion key={`verrou-${session.uid}`} verrou={session} onConnecte={connecter} onChanger={changerUtilisateur} onPresentation={revoirAccueil} /></div>, document.body) : <EspaceAuditeur onDeconnexion={deconnecter} />}
        <LegalLiens className="legal-liens-connexion" onOuvrir={setLegal} />
        {legal ? <LegalSheet onglet={legal} onClose={fermerLegal} /> : null}
        {cfm ? <ConfirmDialog cfm={cfm} onClose={(v) => { const r = cfm.res; setCfm(null); r(v); }} /> : null}
        {toastMsg ? <ToastVue t={toastMsg} onFin={() => setToastMsg(null)} /> : null}
      </Ctx.Provider>
    );
  }
  if (ctrlEtat) {
    return (
      <Ctx.Provider value={ctx}>
        {verrouille ? ReactDOM.createPortal(<div className="login-voile" data-verrou=""><EcranConnexion key={`verrou-${session.uid}`} verrou={session} onConnecte={connecter} onChanger={changerUtilisateur} onPresentation={revoirAccueil} /></div>, document.body) : <ControleEcran etat={ctrlEtat} />}
        {cfm ? <ConfirmDialog cfm={cfm} onClose={(v) => { const r = cfm.res; setCfm(null); r(v); }} /> : null}
        {toastMsg ? <ToastVue t={toastMsg} onFin={() => setToastMsg(null)} /> : null}
      </Ctx.Provider>
    );
  }
  return (
    <Ctx.Provider value={ctx}>
      {verrouille ? ReactDOM.createPortal(<div className="login-voile" data-verrou=""><EcranConnexion key={`verrou-${session.uid}`} verrou={session} onConnecte={connecter} onChanger={changerUtilisateur} onPresentation={revoirAccueil} />{toastMsg ? <ToastVue t={toastMsg} onFin={() => setToastMsg(null)} /> : null}</div>, document.body) : null}
      {uid && uSession.doitChanger ? <ChangerMdpSheet force onClose={() => {}} /> : null}
      <a className="saut-contenu" href="#contenu" onClick={(e) => { e.preventDefault(); const m = document.getElementById('contenu'); if (m) m.focus(); }}>Aller au contenu</a>
      <header className="topbar">
        <div className="wrap hdr-ligne flex flex-wrap items-center gap-x-6 gap-y-3 py-3">
          <Brand size={34} onClick={revoirAccueil} compact principal apparition="lancement" aleatoire />
          <div className="hdr-camp ml-auto flex flex-wrap items-center gap-2">
            <label className="flex items-center gap-2"><span className="lbl mb-0">Campagne</span>
              <ListeSelect className="inp" style={{ width: 'auto', minWidth: 130 }} value={camp.id} onChange={(e) => act((d) => { d.settings.campagneActive = e.target.value; return okr(); })} aria-label="Campagne">{db.campagnes.map((c) => <option key={c.id} value={c.id}>{c.nom}{c.figee ? ' 🔒' : ''}</option>)}</ListeSelect></label>
            <CampagneMenu camp={camp} peutFiger={!secu || peut(db, uid, 'campagnes')} onFiger={toggleFreeze} onGerer={() => setTab('params', 'campagnes')} />
            <RechercheGlobale />
            {etroit ? null : <SyncQuarantaineChip />}
            {/* 0.76.0-alpha.1 (audit d'ergonomie) : en-tête sur une ligne au bureau — opérateur et Drive gardés en vue, aide et Paramètres en
                boutons, le reste (sauvegarde, stockage, visite, plein écran, thème) derrière « ⋯ » à toutes les largeurs */}
            {!etroit ? <span className="hdr-vif flex items-center gap-2 text-xs">{secu ? <UtilisateurChip /> : <OperateurChip />}<CloudChip /></span> : null}
            <button type="button" className="btn btn-sm hdr-aide" onClick={() => { setHdrPlus(false); setAide(true); }} title="Guides pas à pas et assistant IA" aria-label="Comment faire ?" data-aide-bouton=""><span aria-hidden="true">?</span><span className="hdr-aide-t">Comment faire ?</span></button>
            {visibles.includes('params') ? <button type="button" className={cx('btn btn-sm hdr-params', nav.tab === 'params' && 'actif')} id="tab-params" aria-current={nav.tab === 'params' ? 'page' : undefined} onClick={() => { setHdrPlus(false); setTab('params'); }} title="Paramètres" aria-label="Paramètres"><span aria-hidden="true">⚙</span><span className="hdr-params-t">Paramètres</span></button> : null}
            <button type="button" className="btn btn-sm hdr-plus" aria-expanded={hdrPlus} aria-controls="hdr-status" onClick={() => setHdrPlus(!hdrPlus)} title="Sauvegarde, opérateur, thème, visite guidée" aria-label={nQuar ? `Autres réglages de l’en-tête — ${nQuar} changement(s) de sécurité à décider` : 'Autres réglages de l’en-tête'} data-hdr-plus="">⋯{nQuar ? <span className="hdr-plus-n" aria-hidden="true" data-hdr-plus-n={nQuar}>{nQuar}</span> : null}</button>
          </div>
        </div>
        <div className={cx('wrap hdr-actions pb-3', hdrPlus && 'ouvert')}>
          <span className="hdr-status ml-auto flex flex-wrap items-center gap-2 text-xs" id="hdr-status">
            {etroit ? <SyncQuarantaineChip onOuvert={() => setHdrPlus(false)} /> : null}
            {etroit ? (secu ? <UtilisateurChip /> : <OperateurChip />) : null}
            {etroit ? <CloudChip /> : null}
            <DriveChip />
            {secu && !peut(db, uid, 'sauvegarde') ? null : (() => { const der = derniereSauvegarde(db); const late = joursDepuis(der) > (num(db.settings.rappelSauvegardeJours) || 7); return <button type="button" className={cx('chip', late ? 'chip-warn' : 'chip-ok')} style={{ cursor: 'pointer' }} onClick={() => setTab('params', 'sauvegarde')} title="Sauvegarde complète, Drive, sauvegarde en ligne">💾 {der ? `Sauvegardé ${ilYa(der)}` : 'Aucune sauvegarde'}{late ? ' · à faire' : ''}</button>; })()}
            {storeOK ? <StockageLocalChip /> : <Chip tone="bad" title="Le navigateur refuse le stockage local.">⚠ Stockage local indisponible</Chip>}
            <button type="button" className="btn btn-sm" onClick={() => { setHdrPlus(false); setVisite(true); }} title="Visite guidée de l’écran" data-visite-bouton="">❓ Visite guidée</button>
            <PleinEcranBouton onFait={() => setHdrPlus(false)} />
            <button type="button" className="btn btn-sm" onClick={() => setApparence(true)} title="Choisir la charte graphique et le mode clair / sombre">🎨 Thème : {charte.nom} · {theme === 'auto' ? 'auto' : theme === 'light' ? 'clair' : 'sombre'}</button>
          </span>
        </div>
        {!storeOK && loadDbIllisible() ? <div className="wrap pb-3"><Notice tone="bad" title="Base de cet appareil illisible : rien n’est enregistré par-dessus">La base enregistrée sur cet appareil n’a pas pu être lue. Elle est gardée telle quelle : la base affichée est un exemple, et aucune modification n’est enregistrée. Restaurez une sauvegarde (Paramètres › Sauvegarde & Drive).</Notice></div> : null}
        {!storeOK && !loadDbIllisible() ? (() => { const m = stockageMessage(coffreBaseInfo().erreur); return <div className="wrap pb-3" data-stockage-echec={coffreBaseInfo().erreur || 'refus'}><Notice tone="bad" title={m.titre}>{m.texte}</Notice></div>; })() : null}
        {storeOK && stockage.alerte ? <div className="wrap pb-3 no-print" data-stockage-alerte=""><Notice tone="warn" title={`Espace de stockage du navigateur utilisé à ${fmt(stockage.pct, 0)} %`}>Au-delà, les modifications ne pourraient plus être enregistrées sur cet appareil. Exportez la base complète et libérez de la place (documents joints archivés, autres sites, disque). <button type="button" className="linkish" onClick={() => setTab('params', 'sauvegarde')}>Sauvegarde & Drive</button></Notice></div> : null}
        <CloudClairBandeau />{/* 0.92.0-alpha.1 (audit S-M4) : dossier de synchronisation en clair */}
        <CloudBandeau />{/* 0.74.0-alpha.2 : connexion au Drive à renouveler, visible sur tous les écrans */}
        <CloudAttenteBandeau />{/* 0.103.0-alpha.2 : dossier remplacé depuis un autre appareil — choix attendu avant toute réunion */}
        <CloudOuverture verrouille={verrouille} accueil={!!accueil} />
        <SitesBandeau />{/* 0.201.0-alpha.1 : droits limités à un site — les sites de la personne */}
        <StabiliteBandeau incidents={stab.incidents} onVus={stab.vus} />{/* 0.84.0-alpha.1 : enregistreur de stabilité */}
        <RappelSauvegarde />
        {repares.length ? <div className="wrap pb-3" data-base-reparee={repares.map((x) => `${x.coll}:${x.n}`).join()}><Notice tone="warn" title="Des données abîmées ont été réparées à l’ouverture"><p>Ces éléments étaient vides ou illisibles : ils ont été écartés, le reste de la base est intact.</p><p>{repares.map((x, i) => <Fragment key={x.coll}>{i ? ' · ' : null}<span className="num">{x.n}</span>{' '}<span>{baseReparationNom(x)}</span></Fragment>)}</p><p>Vérifiez vos dernières saisies ; s’il manque quelque chose, reprenez un point de restauration ou une sauvegarde (Paramètres › Sauvegarde & Drive). <button type="button" className="linkish" onClick={() => setRepares([])} data-base-reparee-masquer="">Masquer</button></p></Notice></div> : null}{/* 0.203.0-alpha.1 (audit L2-10) */}
        {showMig ? <div className="wrap pb-3"><Notice tone="ok" title="Bienvenue dans Œnotrack">Vos données de « Cuverie champenoise » ont été reprises automatiquement (revendications, sites, liste des crus et apporteurs ajoutés). <button type="button" className="linkish" onClick={() => setShowMig(false)}>Masquer</button></Notice></div> : null}
        {db.meta.exemple ? <div className="wrap pb-3 notice-exemple-wrap"><div className="notice-exemple"><Notice tone="info" title="Jeu de données d’exemple chargé"><span className="hidden sm:inline">Vous pouvez tout tester librement (plan de cave, clic droit, entrée de moûts, traçabilité, rapports…). Quand vous voulez repartir de zéro : </span><span className="sm:hidden">Testez librement, puis repartez de zéro : </span><button type="button" className="linkish" onClick={resetEmpty}>Réinitialiser à vide</button>. <span className="hidden sm:inline">Vous avez déjà saisi vos vraies données ici ?</span> <BaseMienneBtn lien /></Notice></div></div> : null}
      </header>
      {/* 0.84.0-alpha.1 : au bureau, menu latéral (89-coque) à la place de la barre des espaces et de la barre des modules d'un espace */}
      {lateral ? null : <nav className="navbar" aria-label="Onglets principaux"><div className="wrap navbar-l"><BandeDefilante dep={ongletDe(nav.tab)}><div className="navtabs" role="tablist" data-bande="">
        {onglets.map((id) => { const b = badgeDe(id); const M = ongletMembres(id, visibles); return (<button key={id} type="button" role="tab" id={`tab-${id}`} aria-selected={ongletDe(nav.tab) === id} className="tab" onClick={() => ouvrirOnglet(id)} data-onglet-membres={ONGLETS_GROUPES[id] ? M.join(' ') : undefined} title={ONGLETS_GROUPES[id] && M.length > 1 ? M.map((m) => moduleNom(m)).join(' · ') : undefined}>{moduleNom(id)}<PastilleOnglet b={b} texte={badgeTexte(id, b)} /></button>); })}
      </div></BandeDefilante>{visibles.includes('ops') ? <button type="button" className="btn btn-primary btn-sm nav-nouvelle-op" onClick={nouvelleOp} disabled={camp.figee} title={camp.figee ? 'Campagne figée' : 'Choisir et saisir une opération, depuis n’importe quel écran'} data-nouvelle-op-global="">＋ Opération</button> : null}</div></nav>}
      <div className={cx('coque-corps', lateral && 'avec-menu', lateral && latReplie && 'menu-replie')}>
      {lateral && !(secu && uid && !visibles.length) ? <MenuLateral entrees={menuLateralEntrees(visibles)} tab={nav.tab} pastille={pastilleModule} pastilleTexte={(id) => badgeTexte(id, pastilleModule(id))} onEspace={ouvrirOnglet} onTab={(m) => setTab(m)} nouvelleOp={nouvelleOp} peutOp={visibles.includes('ops')} journee={journeeBadge} journeeOuverte={aFaireOuv} onJournee={() => setAFaireOuv(!aFaireOuv)} figee={camp.figee} replie={latReplie} onReplier={(v) => { const p = v ? 'replie' : 'deplie'; const auto = menuLatDeplie('auto', latLarge) === !v; setLatPref(auto ? 'auto' : p); menuLatPrefGarder(auto ? 'auto' : p); }} /> : null}
      <div className="coque-page">
      {/* 0.76.0-alpha.1 : sous-onglets de l'espace au-dessus du contenu (hors de <main> : la barre propre au module reste la première du contenu) */}
      {!lateral && !(secu && uid && !visibles.length) ? <>{tel ? <div className="wrap no-print lieu-tel"><button type="button" className="lieu-tel-btn" onClick={() => setMenuBas(true)} aria-haspopup="dialog" title="Tous les espaces et modules" data-lieu-tel="">{groupe && sousOnglets.length > 1 ? moduleNom(groupe) : moduleNom(nav.tab)} ▾</button></div> : null}{groupe && sousOnglets.length > 1 ? <div className={cx('wrap no-print', tel ? 'pt-2' : 'pt-5')} data-sous-onglets-espace=""><BandeDefilante dep={nav.tab}><div className="sous-onglets subtabs" role="tablist" aria-label={moduleNom(groupe)} data-onglet-groupe={groupe} data-bande="">{sousOnglets.map((m) => <button key={m} type="button" role="tab" id={`tab-${m}`} aria-selected={nav.tab === m} className="subtab" onClick={() => setTab(m)}>{moduleNom(m)}<PastilleOnglet b={badge[m]} texte={badgeTexte(m, badge[m])} /></button>)}</div></BandeDefilante></div> : null}</> : null}
      <main className={cx('wrap', !lateral && groupe && sousOnglets.length > 1 ? 'pt-4 pb-5' : 'py-5')} id="contenu" tabIndex={-1} aria-labelledby="titre-module" data-onglet={ongletDe(nav.tab)}>
        <h1 className="sr-only" id="titre-module" data-titre-module="">{groupe ? `${moduleNom(groupe)} — ${moduleNom(nav.tab)}` : moduleNom(nav.tab)}</h1>
        {camp.figee ? <div className="mb-4"><Notice tone="warn" title={`Campagne ${camp.nom} figée`}>Les opérations du {fmtDate(camp.debut)} au {fmtDate(camp.fin)} sont verrouillées. Rouvrez la campagne pour les modifier.</Notice></div> : null}
        {secu && uid && !visibles.length ? <Notice tone="warn" title="Aucun module accessible">Votre profil « {profilNom(db, uid)} » ne donne accès à aucun module : adressez-vous à un administrateur.</Notice> : <>
          {nav.tab !== 'params' ? <LectureSeuleBandeau mod={nav.tab} /> : null}
          {Cmp ? <ModuleBoundary key={nav.tab} id={nav.tab} nom={moduleNom(nav.tab)}><ErreurAffichageTest ou={nav.tab} /><Cmp key={nav.tab} /></ModuleBoundary> : <Placeholder name={nav.tab} />}</>}
      </main>
      </div></div>
      <footer className="appfoot"><div className="wrap"><span>Œnotrack — traçabilité de cuverie &amp; de chai{(db.entreprise || {}).nom ? ` · ${db.entreprise.nom}` : ''}</span><span>Données enregistrées dans ce navigateur</span><span className="appfoot-n">Campagne {camp.nom}</span><InstallerBouton /><LangueChoix compact /><button type="button" className="appfoot-presentation" onClick={revoirAccueil}>Présentation</button><LegalLiens onOuvrir={setLegal} /><button type="button" className="appfoot-v" onClick={() => setVersionOpen(true)} title="Nouveautés et compatibilité des données">Œnotrack {APP_VERSION}</button></div></footer>
      <BarreBasse visibles={visibles} tab={nav.tab} badge={badge} figee={camp.figee} menuOuvert={menuBas} aFaire={journeeBadge} aFaireOuvert={aFaireOuv} onAFaire={() => { setMenuBas(false); setAFaireOuv(!aFaireOuv); }} onTab={(m) => { setMenuBas(false); setAFaireOuv(false); setTab(m); }} onOperation={() => { setMenuBas(false); setAFaireOuv(false); nouvelleOp(); }} onMenu={() => { setAFaireOuv(false); setMenuBas(!menuBas); }} />
      {aFaireOuv ? <MaJourneeSheet journee={journee} autres={aFaire} texte={(m) => badgeTexte(m, badge[m])} visibles={visibles} onTab={(m) => { setAFaireOuv(false); setTab(m); }} onClose={() => setAFaireOuv(false)} /> : null}
      {menuBas ? <MenuModulesSheet onglets={onglets} visibles={visibles} tab={nav.tab} badge={badge} onTab={(m) => { setMenuBas(false); setTab(m); }} onAide={() => { setMenuBas(false); setAide(true); }} onVisite={() => { setMenuBas(false); setVisite(true); }} onClose={() => setMenuBas(false)} /> : null}
      <InstallerIcone />
      {versionOpen ? <VersionSheet onClose={() => setVersionOpen(false)} /> : null}
      {legal ? <LegalSheet onglet={legal} onClose={fermerLegal} /> : null}
      {stack.map((sh, i) => {
        const top = i === stack.length - 1; const prev = stack[i - 1];
        const p = { id: sh.id, onClose: () => setStack((s) => s.slice(0, i)), onBack: prev ? () => setStack((s) => s.slice(0, i)) : null, backLabel: prev ? sheetLabel(prev) : '', onCloseAll: () => setStack([]) };
        return (
          <div key={`${sh.k}:${sh.id}`} style={top ? undefined : { visibility: 'hidden' }} aria-hidden={top ? undefined : true}>
            {sh.k === 'lot' ? <LotSheet {...p} /> : sh.k === 'cont' ? <ContSheet {...p} /> : sh.k === 'opr' ? <OperateurSheet {...p} /> : sh.k === 'lieu' ? <LieuFicheSheet id={sh.id} onClose={p.onClose} /> : sh.k === 'phyg' ? <HygProduitSheet id={sh.id} onClose={p.onClose} /> : sh.k === 'pmaint' ? <MaintProduitFicheSeule id={sh.id} onClose={p.onClose} /> : sh.k === 'pintr' ? <ProduitForm id={sh.id} onClose={p.onClose} /> : sh.k === 'emp' ? <EmplacementSheet id={sh.id} onClose={p.onClose} onForm={(x) => openOp(x.type, x.preset)} /> : <FiniSheet {...p} />}
          </div>
        );
      })}
      {contEdit ? <ContForm id={contEdit} onClose={() => setContEdit(null)} /> : null}
      {zoneRanger ? <ZoneRangerSheet ids={zoneRanger} onClose={() => setZoneRanger(null)} /> : null}
      {titreDlg ? <TitreDialogue key={titreDlg.k} dlg={titreDlg} onClose={() => setTitreDlg(null)} onOuvrir={(id) => setTitreDlg({ id, k: Date.now() })} /> : null}
      {opDlg ? <OpForm key={`${opDlg.type}|${opDlg.prevId || opDlg.fromPrev || ''}|${opDlg.editId || ''}|${opDlg.cle || ''}`} type={opDlg.type} preset={opDlg.preset} editId={opDlg.editId} prevId={opDlg.prevId || opDlg.fromPrev} onClose={() => setOpDlg(null)} /> : null}
      {saisieDlg ? <saisieDlg.C key={saisieDlg.k} {...saisieDlg.props} onClose={() => setSaisieDlg(null)} /> : null}
      {ensuiteDlg ? <EnsuiteSheet key={ensuiteDlg.k} opId={ensuiteDlg.opId} props={ensuiteDlg.props} onClose={() => setEnsuiteDlg(null)} /> : null}
      {misc && misc.kind === 'analyse' ? <AnalyseForm preset={misc.preset} onClose={() => setMisc(null)} /> : null}
      {misc && misc.kind === 'echfiche' ? <EchantillonFiche key={misc.id} id={misc.id} onClose={() => setMisc(null)} /> : null}{/* 0.174.0-alpha.1 : étiquette d'un échantillon lue par le scanner */}
      {misc && misc.kind === 'ech' ? <EchantillonForm preset={misc.preset} onClose={() => setMisc(null)} /> : null}
      {misc && misc.kind === 'dist' ? <EnvoiDistillerieSheet key={misc.k} preset={misc.preset} onClose={() => setMisc(null)} /> : null}
      {misc && misc.kind === 'bon' ? <BonDistillerieSheet key={misc.k} cle={misc.cle} onClose={() => setMisc(null)} /> : null}
      {misc && misc.kind === 'deg' ? <DegOuvrir key={misc.k} preset={misc.preset} onClose={() => setMisc(null)} /> : null}
      {misc && misc.kind === 'hyg' ? <HygieneForm preset={misc.preset} onClose={() => setMisc(null)} /> : null}
      {rapportTrace ? <RapportTraceDialog key={rapportTrace.k} init={rapportTrace} onClose={() => setRapportTrace(null)} /> : null}
      {apparence ? <ApparenceSheet onClose={() => setApparence(false)} /> : null}
      {docsDlg ? <DocsSheet key={docsDlg.k} cible={docsDlg.cible} kind={docsDlg.kind} title={docsDlg.title} onClose={() => setDocsDlg(null)} /> : null}
      {ficheDlg ? <FicheDialog key={ficheDlg.k} sources={ficheDlg.sources} onClose={() => setFicheDlg(null)} /> : null}
      {questionnaire ? <Questionnaire premiere={!!questionnaire.premiere} onClose={() => setQuestionnaire(null)} onVisite={() => setTimeout(() => setVisite(true), 300)} /> : null}
      {visite ? <VisiteGuidee key={visite.k || 'visite'} parcours={visite.parcours} onFin={visite.guide ? () => { setVisite(false); setAide({ guide: visite.guide }); } : undefined} onClose={() => setVisite(false)} /> : null}
      {aide ? <AssistantAide guide0={aide.guide} onClose={() => setAide(false)} /> : null}
      {schemaDlg ? <PlanFeuille key={schemaDlg.k} lotIds={schemaDlg.lotIds} opId={schemaDlg.opId} auto={!!schemaDlg.auto} onClose={() => setSchemaDlg(null)} /> : null}
      {groupeDlg && groupeDlg.gid ? <GroupeSheet key={groupeDlg.k} gid={groupeDlg.gid} onClose={() => setGroupeDlg(null)} /> : null}
      {groupeDlg && groupeDlg.form ? (() => { // 0.99.0-alpha.1 : une saisie groupée se corrige et se valide dans le formulaire de l'opération (autres contenants) ; le changement de stade garde son tableau par lot
        const fm = groupeDlg.form; const x0 = fm.gid ? opsDuGroupe(db, fm.gid)[0] : fm.prevGid ? prevsDuGroupe(db, fm.prevGid).filter((p) => p.statut === 'prevue')[0] : null;
        const btG = !!(x0 && x0.groupe && /^bt:/.test(x0.groupe.action || '')); /* 0.103.0-alpha.1 : étapes de cave et sorties sur plusieurs lots */
        if (!x0 || (x0.type === 'etape' && !btG) || !(btG || opMultiTypeOK(x0.type) || (MOUV_TYPES.includes(x0.type) && x0.groupe && /^mouv:/.test(x0.groupe.action || '')))) return <GroupeForm key={groupeDlg.k} gid={fm.gid} prevGid={fm.prevGid} onClose={() => setGroupeDlg(null)} />;
        return <OpForm key={groupeDlg.k} type={(x0.f ? x0.f.sousType : x0.sousType) || x0.type} gid={fm.gid} prevGid={fm.prevGid} onClose={() => setGroupeDlg(null)} />; })() : null}
      {mdpDlg ? <MdpChiffrementDialog d={mdpDlg} onFin={(k) => { const r = mdpDlg.res; setMdpDlg(null); r(k); }} /> : null}
      <VeilleAuto />
      <GardeExistants />
      <ExempleDocs /><DocsTexteAuto />
      {traceDlg && traceDlg.opId ? (traceDlg.k === 'amont' ? <TraceAmontSheet key={traceDlg.n} opId={traceDlg.opId} onClose={() => setTraceDlg(null)} /> : <TraceExportSheet key={traceDlg.n} opId={traceDlg.opId} onClose={() => setTraceDlg(null)} />) : null}
      <SuiteExpedition />
      {moduleActif(db, 'hygiene') && moduleAutorise(db, uid, 'hygiene') ? <SuiteHygiene /> : null}
      {menu ? <CtxMenu key={menu.k} m={menu} onClose={() => setMenu(null)} /> : null}
      <SyncSheet />
      <DossierChoix />
      <SyncDepot />
      <EcrMotifHote />{/* 0.191.0-alpha.1 : motif d'une correction dans un mois validé */}
      <BlocageHote />
      {cfm ? <ConfirmDialog cfm={cfm} onClose={(v) => { const r = cfm.res; setCfm(null); r(v); }} /> : null}
      <IaApercuHote />
      {toastMsg ? <ToastVue t={toastMsg} onFin={() => setToastMsg(null)} /> : null}
    </Ctx.Provider>
  );
}

/* ---------- 0.86.0-alpha.3 (audit F-C1) : écrans d'erreur sans perte de données ---------- */
// tests d'interface seulement (window.__oenotrackTests posé par le harnais) : window.__erreurAffichage = 'application' ou un id de module provoque
// une erreur d'affichage à cet endroit, pour vérifier les écrans d'erreur
const ErreurAffichageTest = ({ ou }) => { if (window.__oenotrackTests && window.__erreurAffichage === ou) throw new Error(`Erreur d’affichage de test (${ou})`); return null; };
// erreur d'affichage notée dans l'enregistreur de stabilité de l'appareil (jamais une donnée de l'exploitation : message et composant seulement)
function erreurAffichageNoter(e, info, ou) {
  try { const pile = String((info && info.componentStack) || '').split('\n').map((x) => x.trim()).filter(Boolean)[0] || ''; stabEcrire(stabErreur(stabLire(), `Erreur d’affichage${ou ? ` (${ou})` : ''} : ${String((e && e.message) || e || 'erreur')}${pile ? ` — ${pile.slice(0, 80)}` : ''}`)); } catch (x) { /* ignoré */ }
}
// base de l'appareil telle qu'enregistrée (texte JSON), ou null
function erreurBaseTexte() { try { const t = coffreLire(STORAGE_KEY); return typeof t === 'string' && t ? t : null; } catch (e) { return null; } }
function erreurBase() { const t = erreurBaseTexte(); if (!t) return null; try { return JSON.parse(t); } catch (e) { return null; } }
// copie de la base proposée seulement sans identifiants (avec identifiants : se connecter après le rechargement, puis Sauvegarde & Drive)
const erreurCopiePermise = (db) => !!db && !securiteActive(db);

// écran d'erreur de toute l'application : recharger d'abord ; copie de la base ; effacement seulement après confirmation et point de restauration
class Boundary extends React.Component {
  constructor(p) { super(p); this.state = { e: null, confirmer: false, occupe: false, msg: '' }; }
  static getDerivedStateFromError(e) { return { e }; }
  componentDidCatch(e, info) { erreurAffichageNoter(e, info, 'application'); }
  async copier() {
    const t = erreurBaseTexte(); if (!t) { this.setState({ msg: 'Aucune base enregistrée sur cet appareil.' }); return; }
    try { await saveFile(`oenotrack-base-secours-${todayISO()}.json`, t, 'application/json'); this.setState({ msg: 'Copie de la base enregistrée.' }); } catch (er) { this.setState({ msg: 'La copie n’a pas pu être enregistrée.' }); }
  }
  async effacer() {
    this.setState({ occupe: true, msg: '' }); const db = erreurBase();
    if (db) { const ok = await pointRetourEcrire(db, 'Avant effacement des données locales (écran d’erreur)'); if (!ok) { this.setState({ occupe: false, msg: 'Le point de restauration n’a pas pu être écrit : rien n’a été effacé.' }); return; } }
    try { window.localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignoré */ }
    try { await coffreBaseEffacerIdb(); } catch (e) { /* ignoré */ } // 0.203.0-alpha.1 : copie de la base rangée dans IndexedDB, sinon elle reviendrait
    window.location.reload();
  }
  render() {
    const { e, confirmer, occupe, msg } = this.state; if (!e) return this.props.children;
    const db = erreurBase(); const copie = erreurCopiePermise(db);
    return (
      <div className="wrap py-8" data-erreur-application="">
        <Notice tone="bad" title="Erreur d’affichage">
          <div data-erreur-message="">{String((e && e.message) || e)}</div>
          <p className="mt-2">Vos données ne sont pas effacées. Rechargez la page ; si l’erreur revient, enregistrez une copie de la base et signalez le problème.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => window.location.reload()} data-erreur-recharger="">↻ Recharger la page</button>
            {copie ? <button type="button" className="btn" disabled={occupe} onClick={() => this.copier()} data-erreur-copie="">⬇ Enregistrer une copie de la base</button> : null}
            {!confirmer ? <button type="button" className="btn" disabled={occupe} onClick={() => this.setState({ confirmer: true, msg: '' })} data-erreur-effacer="">Effacer les données locales…</button> : null}
          </div>
          {!copie && db ? <p className="mt-2 text-xs" data-erreur-copie-connexion="">Identifiants activés : connectez-vous après le rechargement pour enregistrer une sauvegarde (Paramètres › Sauvegarde & Drive).</p> : null}
          {confirmer ? (
            <div className="mt-3 rounded-md border border-bad p-3" role="alertdialog" aria-label="Effacer les données locales" data-erreur-confirmer="">
              <p className="font-semibold">Effacer la base de cet appareil ?</p>
              <p className="mt-1">Une copie est d’abord rangée parmi les points de restauration de cet appareil (Paramètres › Sauvegarde & Drive). Les saisies qui n’ont pas été synchronisées ne seront plus dans la base.</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn" autoFocus disabled={occupe} onClick={() => this.setState({ confirmer: false })} data-erreur-annuler="">Annuler</button>
                <button type="button" className="btn btn-danger" disabled={occupe} onClick={() => this.effacer()} data-erreur-effacer-ok="">Effacer et recharger</button>
              </div>
            </div>
          ) : null}
          {msg ? <p className="mt-2" role="status" data-erreur-info="">{msg}</p> : null}
        </Notice>
      </div>
    );
  }
}

// écran d'erreur d'un module : le reste de l'application (menus, en-tête, autres modules) reste utilisable
class ModuleBoundary extends React.Component {
  constructor(p) { super(p); this.state = { e: null }; }
  static getDerivedStateFromError(e) { return { e }; }
  componentDidCatch(e, info) { erreurAffichageNoter(e, info, this.props.nom || 'module'); }
  render() {
    const { e } = this.state; if (!e) return this.props.children;
    return (
      <div data-erreur-module={this.props.id || ''}>
        <Notice tone="bad" title="Cet écran a rencontré une erreur">
          <div data-erreur-message="">{String((e && e.message) || e)}</div>
          <p className="mt-2">Vos données ne sont pas touchées. Réessayez, ouvrez un autre onglet ou rechargez la page.</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" className="btn btn-primary" onClick={() => this.setState({ e: null })} data-erreur-reessayer="">↻ Réessayer</button>
            <button type="button" className="btn" onClick={() => window.location.reload()} data-erreur-recharger="">Recharger la page</button>
          </div>
        </Notice>
      </div>
    );
  }
}

// 0.38.0-alpha.1 : le coffre de l'appareil s'ouvre avant l'application (base et secrets déchiffrés en mémoire)
ReactDOM.createRoot(document.getElementById('root')).render(<OngletPorte><CoffrePorte><Boundary><ErreurAffichageTest ou="application" /><App /></Boundary></CoffrePorte></OngletPorte>); // un seul onglet actif (0.38.0-alpha.3)
