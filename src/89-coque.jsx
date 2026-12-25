/* ============ COQUE DE L'APPLICATION (0.48.0-alpha.1) : bandes d'onglets défilantes, menu de la campagne, recherche globale, fil d'Ariane ============
   - BandeDefilante : dégradé et flèche aux bords d'une bande d'onglets qui déborde (téléphone), onglet actif ramené dans la vue ;
   - CampagneMenu : la pastille « Ouverte / Figée » de l'en-tête ouvre un petit menu (figer ou rouvrir, gérer les campagnes) — plus de
     bouton « Figer la campagne » permanent ;
   - RechercheGlobale : champ de l'en-tête (et Ctrl+K) qui réutilise traceChercher et ouvre directement la fiche du lot, du lot fini, du
     contenant ou de l'opération ; « Tout voir dans Traçabilité » passe la recherche à l'onglet (TRACE_RECHERCHE_DEMANDE) ;
   - FilAriane : « Vinification › Cuverie & Lots » sous la barre d'onglets (bureau). */
const TRACE_RECHERCHE_DEMANDE = { q: '', cible: null }; // recherche transmise à Traçabilité (lue puis vidée par l'onglet)

function useBandeDefilante(dep) {
  const ref = useRef(null);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined; const bande = el.querySelector('[data-bande]') || el;
    const maj = () => { const avant = bande.scrollLeft > 4; const apres = bande.scrollLeft + bande.clientWidth < bande.scrollWidth - 4;
      if (avant) el.setAttribute('data-avant', ''); else el.removeAttribute('data-avant'); if (apres) el.setAttribute('data-apres', ''); else el.removeAttribute('data-apres'); };
    const actif = bande.querySelector('[aria-selected="true"],[aria-current="page"]');
    if (actif && bande.scrollWidth > bande.clientWidth) { const g = actif.offsetLeft - bande.offsetLeft; const c = g - (bande.clientWidth - actif.offsetWidth) / 2; try { bande.scrollTo({ left: Math.max(0, c) }); } catch (e) { bande.scrollLeft = Math.max(0, c); } }
    maj(); bande.addEventListener('scroll', maj, { passive: true }); window.addEventListener('resize', maj);
    return () => { bande.removeEventListener('scroll', maj); window.removeEventListener('resize', maj); };
  }, [dep]);
  return ref;
}
function BandeDefilante({ dep, className, children }) {
  const ref = useBandeDefilante(dep);
  const pousser = (s) => { const b = ref.current && (ref.current.querySelector('[data-bande]') || ref.current); if (b) try { b.scrollBy({ left: s * Math.max(160, b.clientWidth * 0.7), behavior: 'smooth' }); } catch (e) { b.scrollLeft += s * 200; } };
  return (
    <div ref={ref} className={cx('bande-defil', className)}>
      <button type="button" className="bande-btn g" tabIndex={-1} aria-hidden="true" onClick={() => pousser(-1)}>‹</button>
      {children}
      <button type="button" className="bande-btn d" tabIndex={-1} aria-hidden="true" onClick={() => pousser(1)}>›</button>
    </div>
  );
}

function CampagneMenu({ camp, peutFiger, onFiger, onGerer }) {
  const [ouvert, setOuvert] = useState(false); const ref = useRef(null);
  useEffect(() => {
    if (!ouvert) return undefined;
    const hors = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false); };
    const k = (e) => { if (e.key === 'Escape') { e.stopPropagation(); setOuvert(false); } };
    document.addEventListener('pointerdown', hors); window.addEventListener('keydown', k, true);
    const premier = ref.current && ref.current.querySelector('.camp-pop button'); if (premier) premier.focus();
    return () => { document.removeEventListener('pointerdown', hors); window.removeEventListener('keydown', k, true); };
  }, [ouvert]);
  const choisir = (fn) => { setOuvert(false); fn(); };
  return (
    <span className="camp-menu" ref={ref}>
      <button type="button" className={cx('chip', camp.figee ? 'chip-bad' : 'chip-ok')} aria-haspopup="menu" aria-expanded={ouvert} onClick={() => setOuvert(!ouvert)} title="État de la campagne" aria-label={camp.figee ? 'Campagne figée' : 'Campagne ouverte'} data-camp-etat=""><span className="camp-ic" aria-hidden="true">{camp.figee ? '🔒' : '🔓'}</span><span className="camp-txt">{camp.figee ? 'Figée' : 'Ouverte'}</span> ▾</button>
      {ouvert ? (
        <div className="camp-pop" role="menu" aria-label="Campagne">
          {peutFiger ? <button type="button" role="menuitem" onClick={() => choisir(onFiger)} data-camp-figer="">{camp.figee ? 'Rouvrir la campagne…' : 'Figer la campagne…'}</button> : null}
          <button type="button" role="menuitem" onClick={() => choisir(onGerer)}>Gérer les campagnes ↗</button>
        </div>) : null}
    </span>
  );
}

const RG_TYPES = { lot: 'Lot', fini: 'Lot fini', op: 'Opération', cont: 'Contenant', doc: 'Document', lotp: 'Lot de produit', ech: 'Échantillon', hab: 'Habillage', part: 'Partenaire' };
// 0.187.0-alpha.1 (T09) : nature d'un résultat en clair
const rgType = (db, x) => (RG_REPERES[x.type] || (x.type === 'hab' && ((habDe(db, x.id) || {}).type === 'carton') ? 'Mise en carton' : RG_TYPES[x.type] || x.type));
/* 0.198.0-alpha.1 (audit E-M11) — pages, réglages et guides dans la recherche (moteur : 16zaz-recherche-198). Un réglage ouvre sa rubrique
   puis montre l'endroit précis ; un guide s'ouvre dans « Comment faire ? ». */
const RG_REPERES = { page: 'Page', reglage: 'Réglage', guide: 'Guide' };
const rgSansIcone = (x) => String(x || '').replace(/^[^\p{L}\p{N}«]+/u, '');
function rechercheReperes(db, uid, voir, q) {
  const t = (x) => traduire(x, LANGUE); const permis = paramsItemsPermis(db, uid); const ouParams = 'Paramètres';
  // 0.200.0-alpha.1 : page cachée (type de structure, niveau, module désactivé) trouvée aussi : « Afficher » mène à son réglage
  const mods = modulesConnus(db).filter((m) => m !== 'params' && MODULE_DEFS[m] && voir(m)); const cacheM = (m) => rechercheCache(db, uid, m);
  const pages = [...mods.map((m) => ({ type: 'page', id: m, l: moduleNom(m), ou: MODULE_DEFS[m].desc || '', tab: m, cache: cacheM(m) })), ...recherchePages(db, voir, uid || '').map((x) => ({ type: 'page', id: `${x.t}/${x.s}`, l: x.l, m: x.m, ou: moduleNom(x.t), sous: moduleNom(x.t), tab: x.t, sub: x.s, cache: x.cache }))];
  const rub = permis.filter((i) => i.module || !paramsDeplaceOk(db, uid, i.id)).map((i) => ({ type: 'reglage', cache: structureVisible(db, uid, `params:${i.id}`) ? '' : STRUCTURE_LIES[`params:${i.id}`] || `params:${i.id}`, id: i.id, l: rgSansIcone(i.label), m: RECHERCHE_RUBRIQUES[i.id] || '', sous: i.module || PARAMS_DEPLACES[i.id] ? PARAMS_DEPLACES[i.id].ou : ouParams, tab: 'params', sub: i.id }));
  const fins = RECHERCHE_REGLAGES.filter((x) => permis.some((i) => i.id === x.r)).map((x) => ({ type: 'reglage', id: `${x.r}/${x.l}`, l: x.l, m: x.m, sous: rgSansIcone((permis.find((i) => i.id === x.r) || {}).label), tab: 'params', sub: x.r, cible: x.c }));
  // sans accès aux Paramètres : la page cachée s'ouvre telle quelle (montrée tant qu'elle est ouverte), un module désactivé n'est pas cité
  const utiles = moduleAutorise(db, uid, 'params') ? pages : pages.filter((p) => moduleActif(db, p.tab)).map((p) => ({ ...p, cache: '' }));
  const L = pagesChercher([...fins, ...rub, ...utiles], q, t).slice(0, 7);
  const G = guidesListe(db, voir, (m, s) => structurePageVisible(db, uid, m, s)); const g1 = guidesChercher(G, q, t, 1); const guides = (g1.length ? g1 : L.length ? [] : guidesChercher(G, q, t)).slice(0, 4);
  return [...L.map((x) => ({ ...x, titre: x.l, ...(x.cache ? { sous: 'Page cachée : à réafficher dans Paramètres › Structure & affichage' } : {}) })), ...guides.map((g) => ({ type: 'guide', id: g.id, titre: g.titre, sous: g.resume }))];
}
// la page ou la rubrique s'ouvre, puis l'endroit du réglage est amené à l'écran (cible « A || B » comme dans la visite)
function repereOuvrir(x, setTab) {
  setTab(x.tab, x.sub || undefined); if (!x.cible) return; let n = 0;
  const montrer = () => { const el = visiteCible(x.cible); if (el) { const d = el.closest('details:not([open])'); if (d) d.open = true; el.scrollIntoView({ block: 'center' }); el.classList.add('repere-vise'); setTimeout(() => el.classList.remove('repere-vise'), 3000); } else if ((n += 1) < 8) setTimeout(montrer, 200); };
  setTimeout(montrer, 250);
}
function RechercheGlobale() {
  const { db, R, uid, setTab, showLot, showFini, showCont, openOp, openEchFiche, openAide, niveau } = useApp();
  const [q, setQ] = useState(''); const [ouvert, setOuvert] = useState(false); const [sel, setSel] = useState(0); const ref = useRef(null); const champ = useRef(null); const [doc, setDoc] = useState(null); const [partFiche, setPartFiche] = useState(null); const [lotP, setLotP] = useState(null); // lotP (0.172.0-alpha.1) : lot d'un produit d'hygiène ou de maintenance ; 0.171.0-alpha.1 : document trouvé par son nom
  useRetourCouche(ouvert && q.trim().length >= 2, () => setOuvert(false)); // 0.152.0-alpha.1
  useEffect(() => { // Ctrl+K (Cmd+K) : aller à la recherche
    const k = (e) => { if ((e.ctrlKey || e.metaKey) && !e.altKey && String(e.key).toLowerCase() === 'k') { e.preventDefault(); if (champ.current) { champ.current.focus(); champ.current.select(); } } };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }, []);
  useEffect(() => { if (!ouvert) return undefined; const hors = (e) => { if (ref.current && !ref.current.contains(e.target)) setOuvert(false); }; document.addEventListener('pointerdown', hors); return () => document.removeEventListener('pointerdown', hors); }, [ouvert]);
  const res0 = useMemo(() => {
    const t = norm(q).trim(); if (t.length < 2) return [];
    const conts = (db.contenants || []).filter((c) => c && !c.archive && norm(c.nom || '').includes(t) && siteRechercheVisible(db, uid, { type: 'cont', id: c.id }, R)).slice(0, 5).map((c) => ({ type: 'cont', id: c.id, titre: c.nom, sous: (contParts(R, c.id) || []).map((p) => lotCode(db, R, p.lotId)).filter(Boolean).join(', ') }));
    let tr = []; try { tr = traceChercher(db, R, q).filter((x) => siteRechercheVisible(db, uid, x, R)); /* 0.201.0-alpha.1 : sans les sites masqués de la personne */ } catch (e) { console.error(e); }
    let lp = []; try { lp = lotsProduitsChercher(db, q).slice(0, 5).map((x) => ({ type: 'lotp', id: x.cle, titre: x.numLot, sous: x.nom, x })); } catch (e) { console.error(e); }
    const docs = docsChercher(db, q, { voir: (m) => moduleActif(db, m) && moduleAutorise(db, uid, m) });
    // 0.178.0-alpha.1 : échantillons (code, n° de commande du laboratoire, n° au laboratoire)
    const ech = moduleActif(db, 'analyses') && moduleAutorise(db, uid, 'analyses') ? echChercher(db, R, q).filter((e) => [e.code, e.commande, e.numeroLabo].some((x) => x && norm(x).includes(t))).slice(0, 6).map((e) => ({ type: 'ech', id: e.id, titre: e.code, sous: [echCibleTexte(db, R, e), e.commande ? `cde ${e.commande}` : ''].filter(Boolean).join(' · ') })) : [];
    // 0.187.0-alpha.1 (T09) : un n° tapé en entier (lot, carton, bon…) passe devant : Entrée ouvre ce qu'on a tapé
    const exact = (x) => norm(String(x.titre || '')) === t; const devant = (X) => [...X.filter(exact), ...X.filter((x) => !exact(x))];
    // 0.200.0-alpha.1 : partenaire par son nom, son n° interne ou son n° d'associé — un n° tapé en entier passe devant tout (jamais un nombre de un ou deux chiffres : « 12 » reste la cuve 12)
    const part = niveau('pressoir') !== 'aucun' || niveau('params') !== 'aucun' ? partenairesChercher(db, q, 5).map((x) => ({ type: 'part', id: x.a.id, titre: x.a.nom, sous: [partenaireNumsTexte(x.a), x.a.commune].filter(Boolean).join(' · '), exact: x.exact && (/[a-z]/i.test(q) || q.trim().length > 2) })) : [];
    const L = [...part.filter((x) => x.exact), ...conts, ...ech, ...devant(tr).slice(0, 12).map((x) => (x.type === 'lot' && codeEtapeCote(db, x.id) ? { ...x, sous: [codeEtapeCote(db, x.id), x.sous].filter(Boolean).join(' · ') } : x)), ...part.filter((x) => !x.exact), ...lp, ...docs].filter((x) => siteRechercheVisible(db, uid, x, R)); /* 0.201.0-alpha.1 : rien d'un site masqué (cuve, lot, opération, échantillon, document) */ return part.some((x) => x.exact) ? L : devant(L);
  }, [q, db, R, uid]);
  const parTexte = useDocsTexteRecherche(ouvert ? q : '', res0.filter((x) => x.type === 'doc').map((x) => x.id), 5); // 0.183.0-alpha.1 : documents trouvés par leur texte (déjà lu sur cet appareil)
  // 0.198.0-alpha.1 (audit E-M11) : après les données, les pages, les réglages des Paramètres et les guides (modules affichés et permis)
  const reperes = useMemo(() => (ouvert && norm(q).trim().length >= 3 ? rechercheReperes(db, uid, (m) => niveau(m) !== 'aucun', q) : []), [ouvert, q, db, uid, LANGUE]);
  const res = useMemo(() => [...res0, ...parTexte.map((x) => ({ ...x, sous: x.extrait || x.sous })), ...reperes], [res0, parTexte, reperes]);
  const voirTrace = moduleActif(db, 'trace') && moduleAutorise(db, uid, 'trace'); const [hab, setHab] = useState(null);
  // 0.187.0-alpha.1 (T09) : la saisie elle-même (opération, habillage, mise en carton)
  const saisie = (x) => { setOuvert(false); setQ(''); if (x.type === 'hab') { setHab(habDe(db, x.id)); return; } const o = (db.ops || []).find((y) => y.id === x.id); if (o) openOp(o.type, null, o.id); };
  const aSaisie = (x) => x.type === 'op' || x.type === 'hab';
  const ouvrir = (x) => {
    // opération, habillage ou mise en carton : sa chaîne de traçabilité, avec la saisie à un clic
    if (x && aSaisie(x)) { if (!voirTrace) { saisie(x); return; } TRACE_RECHERCHE_DEMANDE.q = q; TRACE_RECHERCHE_DEMANDE.cible = { type: x.type, id: x.id }; setOuvert(false); setQ(''); setTab('trace'); return; }
    setOuvert(false); setQ('');
    if (!x) return; if (x.cache) { setTab('params', 'structure', x.cache); return; } if (x.type === 'page' || x.type === 'reglage') { repereOuvrir(x, setTab); return; } if (x.type === 'guide') { openAide({ guide: x.id }); return; }
    if (x.type === 'lot') showLot(x.id); else if (x.type === 'fini') showFini(x.id); else if (x.type === 'cont') showCont(x.id); else if (x.type === 'lotp') setLotP(x.x); else if (x.type === 'ech') openEchFiche(x.id); else if (x.type === 'part') setPartFiche(x.id); else if (x.type === 'doc') setDoc((db.docs || []).find((y) => y && y.id === x.id) || null);
  };
  const toutVoir = () => { TRACE_RECHERCHE_DEMANDE.q = q; TRACE_RECHERCHE_DEMANDE.cible = null; setOuvert(false); setQ(''); setTab('trace'); };
  const clavier = (e) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setSel((s) => Math.min(res.length, s + 1)); setOuvert(true); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setSel((s) => Math.max(0, s - 1)); }
    else if (e.key === 'Enter') { e.preventDefault(); if (sel < res.length) ouvrir(res[sel]); else toutVoir(); }
    else if (e.key === 'Escape') { setOuvert(false); }
  };
  const trace = moduleActif(db, 'trace'); let etroit = false; try { etroit = window.innerWidth < 760; } catch (e) { /* ignoré */ }
  return (
    <div className="recherche-g" ref={ref} data-recherche-globale="">
      {etroit && ICONES_DESSINEES && !q ? <span className="recherche-g-ic" aria-hidden="true"><Icone c="🔎" texte={false} /></span> : null /* 0.85.0-alpha.1 : loupe dessinée */}
      <input ref={champ} className="inp" type="search" value={q} placeholder={etroit ? (ICONES_DESSINEES ? '' : '🔎') : 'Rechercher (Ctrl+K)'} aria-label="Rechercher un lot, une cuve, une pesée, un réglage…" role="combobox" aria-expanded={ouvert && q.trim().length >= 2} aria-controls="recherche-g-liste" aria-autocomplete="list" aria-activedescendant={ouvert && q.trim().length >= 2 && (res.length || trace) ? `recherche-g-o${sel}` : undefined}
        onChange={(e) => { setQ(e.target.value); setSel(0); setOuvert(true); }} onFocus={() => setOuvert(true)} onKeyDown={clavier} />
      {ouvert && q.trim().length >= 2 ? (
        <div className="recherche-pop" id="recherche-g-liste" role="listbox" aria-label="Résultats">
          {res.length ? res.map((x, i) => (
            <div key={`${x.type}:${x.id}`} id={`recherche-g-o${i}`} role="option" aria-selected={i === sel} onPointerDown={(e) => e.preventDefault()} onClick={() => ouvrir(x)} data-rg={x.type} data-rg-cache={x.cache || undefined}>
              <span className="rg-type">{rgType(db, x)}</span><span className="min-w-0 flex-1"><b translate={RG_REPERES[x.type] ? undefined : 'no'}>{x.titre}</b>{x.sous ? <span className="block text-xs text-ink2" translate={RG_REPERES[x.type] ? undefined : 'no'}>{x.sous}</span> : null}</span>
              {aSaisie(x) && voirTrace ? <button type="button" className="btn btn-sm rg-saisie" tabIndex={-1} title="Ouvrir la saisie" aria-label="Ouvrir la saisie" onClick={(e) => { e.stopPropagation(); saisie(x); }} data-rg-saisie={x.id}>✎</button> : null}{x.cache ? <span className="btn btn-sm" aria-hidden="true">Afficher</span> : null}
            </div>)) : <div className="p-2 text-sm text-ink2">Aucun résultat.</div>}
          {trace ? <div id={`recherche-g-o${res.length}`} role="option" aria-selected={sel === res.length} onPointerDown={(e) => e.preventDefault()} onClick={toutVoir} data-rg="trace"><span className="rg-type">🔎</span><span>Tout voir dans Traçabilité</span></div> : null}
        </div>) : null}
      {partFiche ? ReactDOM.createPortal(<PartenaireFiche id={partFiche} onClose={() => setPartFiche(null)} />, document.body) : null}
      {hab ? <HabillageForm type={hab.type === 'carton' ? 'carton' : 'habillage'} editId={hab.id} onClose={() => setHab(null)} /> : null}
      {lotP ? <ProduitLotSheet domaine={lotP.domaine} produitId={lotP.produitId} numLot={lotP.numLot} onClose={() => setLotP(null)} /> : null}
      {doc ? ReactDOM.createPortal(<DocViewer doc={doc} onClose={() => setDoc(null)} />, document.body) : null}
    </div>
  );
}

function FilAriane({ tab, sub }) {
  const g = ongletDe(tab); const parts = [];
  if (g !== tab) parts.push(moduleNom(g));
  parts.push(moduleNom(tab));
  if (!parts.length || parts.length < 2) return null;
  return <div className="fil-ariane" data-fil-ariane="">{parts.map((p, i) => <span key={i}>{i ? ' › ' : ''}{i === parts.length - 1 ? <b>{p}</b> : p}</span>)}</div>;
}

// message passager (0.48.0-alpha.1) : erreur annoncée tout de suite (role=alert), action « Annuler » éventuelle
function ToastVue({ t, onFin }) {
  return (
    <div className={cx('toast', t.kind === 'bad' && 'bad')} role={t.kind === 'bad' ? 'alert' : 'status'} aria-live={t.kind === 'bad' ? 'assertive' : 'polite'} data-toast="">
      {t.msg}{t.action ? <button type="button" className="annuler-toast" onClick={() => { onFin(); t.action.fn(); }} data-toast-action="">{t.action.label}</button> : null}
    </div>
  );
}

/* 0.58.0-alpha.2 — plein écran au téléphone et sur tablette (menu « ⋯ » de l'en-tête) : Fullscreen API (navigationUI « hide »), état suivi par
   fullscreenchange ; sans l'API (Safari sur iPhone), le bouton explique l'ajout à l'écran d'accueil. Rien n'est enregistré (ni base ni appareil). */
const pleinEcranElement = () => { try { return document.fullscreenElement || document.webkitFullscreenElement || null; } catch (e) { return null; } };
const pleinEcranPossible = () => { try { const el = document.documentElement; return !!(el && (el.requestFullscreen || el.webkitRequestFullscreen)) && document.fullscreenEnabled !== false; } catch (e) { return false; } };
function PleinEcranBouton({ onFait }) {
  const [actif, setActif] = useState(() => !!pleinEcranElement()); const [aide, setAide] = useState(false); const possible = pleinEcranPossible();
  useEffect(() => { const f = () => setActif(!!pleinEcranElement()); document.addEventListener('fullscreenchange', f); document.addEventListener('webkitfullscreenchange', f); return () => { document.removeEventListener('fullscreenchange', f); document.removeEventListener('webkitfullscreenchange', f); }; }, []);
  const basculer = async () => {
    if (!possible) { setAide(!aide); return; }
    try {
      if (pleinEcranElement()) { if (document.exitFullscreen) await document.exitFullscreen(); else if (document.webkitExitFullscreen) document.webkitExitFullscreen(); }
      else { const el = document.documentElement; if (el.requestFullscreen) await el.requestFullscreen({ navigationUI: 'hide' }); else el.webkitRequestFullscreen(); }
      setAide(false); if (onFait) onFait();
    } catch (e) { setAide(true); }
  };
  return (<span className="hdr-plein" data-plein-ecran-zone="">
    <button type="button" className="btn btn-sm" onClick={basculer} aria-pressed={possible ? actif : undefined} aria-expanded={possible ? undefined : aide} title={actif ? 'Quitter le plein écran' : 'Afficher Œnotrack en plein écran'} data-plein-ecran={actif ? 'actif' : possible ? 'possible' : 'indisponible'}>{actif ? '⛶ Quitter le plein écran' : '⛶ Plein écran'}</button>
    {aide ? <span className="hdr-plein-aide" role="note" data-plein-ecran-aide="">Ajoutez Œnotrack à l’écran d’accueil (Partager › Sur l’écran d’accueil) pour l’ouvrir en plein écran.</span> : null}
  </span>);
}

/* 0.76.0-alpha.1 (audit d'ergonomie, choix validé « 5 boutons fixes ») — barre de navigation en bas de l'écran au téléphone et sur tablette
   en portrait (jusqu'à 900 px, CSS) : Cuverie · ＋ Opération · À réaliser · Recherche · Menu. Chaque bouton n'apparaît que si son module est
   affiché et autorisé ; « Menu » ouvre la liste de tous les espaces et modules, Paramètres, « Comment faire ? » et la visite guidée.
   Rien n'est gardé : simple navigation. */
const BARRE_BASSE = [
  { id: 'cuverie', ic: '🛢', label: 'Cuverie', module: 'cuverie' },
  { id: 'operation', ic: '＋', label: 'Opération', module: 'ops' },
  { id: 'afaire', ic: '☀', label: 'Ma journée' }, // 0.107.0-alpha.1 : « Ma journée » remplace « À faire » (identifiant gardé)
  { id: 'recherche', ic: '🔎', label: 'Recherche' },
  { id: 'menu', ic: '☰', label: 'Menu' },
];
function BarreBasse({ visibles, tab, badge, figee, onTab, onOperation, onMenu, menuOuvert, aFaire, onAFaire, aFaireOuvert }) {
  const chercher = () => { try { window.scrollTo({ top: 0 }); } catch (e) { /* ignoré */ } const c = document.querySelector('[data-recherche-globale] input'); if (c) { try { c.focus({ preventScroll: true }); } catch (e) { c.focus(); } } };
  const items = BARRE_BASSE.filter((x) => !x.module || visibles.includes(x.module));
  const actif = (x) => (x.id === 'menu' ? menuOuvert : x.id === 'afaire' ? aFaireOuvert : x.module && x.id !== 'operation' && tab === x.module);
  return (
    <nav className="barre-basse no-print" aria-label="Navigation rapide" data-barre-basse="">
      {items.map((x) => { const b = x.id === 'afaire' ? aFaire : x.module ? badge[x.module] : null; const dis = x.id === 'operation' && figee;
        return (<button key={x.id} type="button" className={cx('bb-btn', x.id === 'operation' && 'bb-op', actif(x) && 'actif')} aria-current={actif(x) && x.id !== 'menu' && x.id !== 'afaire' ? 'page' : undefined} aria-expanded={x.id === 'menu' ? !!menuOuvert : x.id === 'afaire' ? !!aFaireOuvert : undefined} disabled={dis} title={dis ? 'Campagne figée' : undefined} data-barre-basse-item={x.id}
          onClick={() => (x.id === 'operation' ? onOperation() : x.id === 'menu' ? onMenu() : x.id === 'afaire' ? onAFaire() : x.id === 'recherche' ? chercher() : onTab(x.module))}>
          <span className="bb-ic" aria-hidden="true">{x.module === 'cuverie' ? moduleIcone('cuverie') : x.ic}{b && x.id !== 'operation' ? <span className={`bb-pastille chip-${b.tone}`} aria-hidden="true">{b.n}</span> : null}</span><span className="bb-l">{x.label}</span>{b && x.id !== 'operation' ? <span className="sr-only">{` (${b.n})`}</span> : null}
        </button>); })}
    </nav>
  );
}
// 0.93.0-alpha.1 (audit E-M9) : « À faire » de la barre du bas — remplacé en 0.107.0-alpha.1 par « Ma journée » (MaJourneeSheet, 89b)
// menu de la barre basse : espaces et leurs modules, puis Paramètres, aide, visite
function MenuModulesSheet({ onglets, visibles, tab, badge, onTab, onAide, onVisite, onClose }) {
  return (
    <Sheet title="Menu" sub="Tous les espaces et modules d’Œnotrack" onClose={onClose}>
      <div className="menu-modules space-y-4" data-menu-modules="">
        {onglets.map((o) => { const M = ongletMembres(o, visibles); const seul = M.length === 1 && M[0] === o; // 0.84.0-alpha.1 : module hors espace (Tirages…) sans titre répété
          return (<div key={o} data-menu-espace={o}>{seul ? null : <div className="lbl kpi-lbl">{moduleNom(o)}</div>}<div className="menu-modules-l">
            {M.map((m) => <button key={m} type="button" className={cx('menu-module', tab === m && 'actif')} aria-current={tab === m ? 'page' : undefined} onClick={() => onTab(m)} data-menu-module={m}><span aria-hidden="true">{moduleIcone(m)}</span><span className="min-w-0 flex-1 text-left">{moduleNom(m)}</span>{badge[m] ? <span className={`chip chip-${badge[m].tone}`}>{badge[m].n}</span> : null}</button>)}
          </div></div>); })}
        <div><div className="lbl kpi-lbl">Œnotrack</div><div className="menu-modules-l">
          {visibles.includes('params') ? <button type="button" className={cx('menu-module', tab === 'params' && 'actif')} onClick={() => onTab('params')} data-menu-module="params"><span aria-hidden="true">⚙</span><span className="min-w-0 flex-1 text-left">Paramètres</span></button> : null}
          <button type="button" className="menu-module" onClick={onAide} data-menu-aide=""><span aria-hidden="true">💬</span><span className="min-w-0 flex-1 text-left">Comment faire ?</span></button>
          <button type="button" className="menu-module" onClick={onVisite} data-menu-visite=""><span aria-hidden="true">❓</span><span className="min-w-0 flex-1 text-left">Visite guidée</span></button>
        </div></div>
      </div>
    </Sheet>
  );
}

/* 0.84.0-alpha.1 (audit de la navigation, choix validés « menu latéral » et « nombre au plus précis ») — au bureau (au-delà de 900 px),
   un menu à gauche réunit les espaces et leurs modules : en haut de la page ne reste que la barre des pages du module (une barre de moins).
   Identifiants gardés : `#tab-<espace>` (titre d'un espace, ouvre son dernier module) et `#tab-<module>` ; `role=tab` + `aria-selected`.
   Pastilles : nombre sur un module (et une entrée seule), point coloré sur un titre d'espace (détail au survol). Téléphone et tablette en
   portrait : barre des espaces et barre du bas inchangées.
   Largeur (réglage de cet appareil `oenotrack-menu-lateral`, jamais dans la base) : absent = automatique — gardé ouvert à partir de
   1 440 px (MENU_LAT_LARGE), en dessous rail d'icônes ; « replie » = rail ; « deplie » = gardé ouvert.
   0.94.0-alpha.3 (demande de l'exploitation) : le rail s'ouvre TOUJOURS au survol ou au clavier, par-dessus la page (les tableaux denses
   gardent leur largeur), et se referme quand la souris le quitte — aussi quand il a été réduit exprès (avant : seulement en automatique) ;
   le bouton du bas « Garder le menu ouvert » le bloque ouvert, « Réduire le menu » le rend au survol. */
const MENU_LAT_CLE = 'oenotrack-menu-lateral';
const MENU_LAT_LARGE = 1440;
const MENU_LAT_PREFS = ['auto', 'replie', 'deplie'];
const menuLatPrefLire = () => { try { const v = localStorage.getItem(MENU_LAT_CLE); return MENU_LAT_PREFS.includes(v) ? v : 'auto'; } catch (e) { return 'auto'; } };
const menuLatPrefGarder = (v) => { try { if (v === 'replie' || v === 'deplie') localStorage.setItem(MENU_LAT_CLE, v); else localStorage.removeItem(MENU_LAT_CLE); } catch (e) { /* ignoré */ } };
// rail replié après un clic ? seulement au toucher ou au stylet (0.86.0-alpha.2) — jamais à la souris ni au clavier (detail 0)
const menuLatReplieApresClic = (type, detail) => detail !== 0 && (type === 'touch' || type === 'pen');
// déplié ? (réglage, largeur de la fenêtre)
// 0.133.0-alpha.2 : hauteur du menu = partie de la fenêtre sous son bord haut (jamais au-delà du bas de l'écran), 160 px au moins
const menuLatHauteur = (fenetre, haut) => Math.max(160, Math.round((Number(fenetre) || 0) - Math.max(0, Number(haut) || 0)));
const menuLatDeplie = (pref, large) => pref === 'deplie' || (pref !== 'replie' && !!large);
// pastille d'un onglet : nombre (module, entrée seule) ou point (espace), libellé en clair au survol et pour les lecteurs d'écran
function PastilleOnglet({ b, texte }) {
  if (!b) return null;
  if (b.point) return <span className={`pastille-point chip-${b.tone}`} role="img" aria-label={texte} title={texte} data-pastille-point={b.tone} />;
  return <span className={`chip chip-${b.tone}`} title={texte} aria-label={texte} data-pastille={b.n}>{b.n}</span>;
}
const ongletIcone = (id) => ((MODULE_DEFS[id] || ONGLET_GROUPE_DEFS[id] || {}).icone || '•');
function MenuLateral({ entrees, tab, pastille, pastilleTexte, onEspace, onTab, nouvelleOp, peutOp, journee, journeeOuverte, onJournee, figee, replie, onReplier }) {
  const actifEsp = ongletDe(tab); const survol = !!replie; // 0.94.0-alpha.3 : un rail s'ouvre toujours au survol
  // rail (0.86.0-alpha.2, demande de l'exploitation) : à la souris, il reste déplié tant qu'elle est sur le menu et se replie quand elle
  // le quitte ; au toucher ou au stylet (aucun « quitter »), il se replie après le choix d'une entrée et se déplie de nouveau au
  // contact suivant du rail ; au clavier, il reste déplié tant que le focus y est
  const [ferme, setFerme] = useState(false);
  const pointeur = useRef('');
  // 0.133.0-alpha.2 (signalé par l'exploitation) : le menu commence sous l'en-tête ; à 100 % de la hauteur de la fenêtre, son bas
  // (derniers modules, « Réduire le menu ») restait sous l'écran à l'ouverture, tant que la page n'avait pas défilé : sa hauteur
  // suit la partie visible de la fenêtre (menuLatHauteur), le reste défile dans le menu
  const asideRef = useRef(null);
  useEffect(() => {
    const el = asideRef.current; if (!el) return undefined;
    let raf = 0;
    const ajuster = () => { raf = 0; const h = menuLatHauteur(window.innerHeight, el.getBoundingClientRect().top); if (el.style.height !== h + 'px') el.style.height = h + 'px'; };
    const demander = () => { if (!raf) raf = requestAnimationFrame(ajuster); };
    ajuster(); window.addEventListener('scroll', demander, { passive: true }); window.addEventListener('resize', demander);
    return () => { if (raf) cancelAnimationFrame(raf); window.removeEventListener('scroll', demander); window.removeEventListener('resize', demander); };
  }, []);
  const appui = (e) => { pointeur.current = e.pointerType || ''; };
  const clic = (e) => { if (survol && menuLatReplieApresClic(pointeur.current, e.detail) && e.target.closest && e.target.closest('.menu-lat-item,[data-nouvelle-op-global]')) setFerme(true); pointeur.current = ''; };
  const bouge = (e) => { if (!ferme) return; const r = e.currentTarget.getBoundingClientRect(); if (e.clientX - r.left <= 64) setFerme(false); };
  // 0.198.0-alpha.1 (audit E-m14) : le menu compte pour un seul arrêt de Tab (l'entrée en cours, sinon la première) ; ↑ ↓, Début et Fin y circulent
  const page = entrees.some((e) => e.id === tab || (e.modules || []).includes(tab)) ? tab : ''; const premiere = entrees.length ? entrees[0].id : '';
  const arret = (id, extra) => (page ? (extra.membres && extra.cls === 'menu-lat-seul' ? extra.membres.split(' ').includes(page) : extra.cls !== 'menu-lat-espace' && id === page) : id === premiere);
  const fleches = (e) => {
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key) || e.ctrlKey || e.altKey || e.metaKey) return;
    const L = [...e.currentTarget.querySelectorAll('.menu-lat-item')]; const i = L.indexOf(document.activeElement); if (i < 0) return;
    e.preventDefault(); const j = e.key === 'Home' ? 0 : e.key === 'End' ? L.length - 1 : (i + (e.key === 'ArrowDown' ? 1 : -1) + L.length) % L.length; L[j].focus();
  };
  const item = (id, sel, onClick, extra) => (
    <button key={id} type="button" id={`tab-${id}`} tabIndex={arret(id, extra) ? 0 : -1} aria-current={sel ? (extra.cls === 'menu-lat-espace' ? 'true' : 'page') : undefined} onClick={onClick}
      className={cx('menu-lat-item', extra.cls, sel && 'actif')} aria-label={replie ? moduleNom(id) : undefined}
      data-niveau={extra.niveau} data-onglet-membres={extra.membres}>
      <span className="menu-lat-ic" aria-hidden="true" data-ic={ICONES_DESSINEES ? undefined : ongletIcone(id)}>{ICONES_DESSINEES ? <Icone c={ongletIcone(id)} dessin={ICONES_MODULES[id]} texte={false} /> : null}</span><span className="menu-lat-l">{moduleNom(id)}</span>
      <PastilleOnglet b={pastille(id)} texte={pastilleTexte(id)} />
    </button>);
  return (
    <aside ref={asideRef} className={cx('menu-lat no-print', replie && 'replie', replie && survol && 'survol', ferme && 'ferme')} aria-label="Menu principal" data-menu-lateral={replie ? 'replie' : 'ouvert'}
      onPointerDownCapture={appui} onClickCapture={clic} onMouseMove={bouge} onMouseLeave={() => ferme && setFerme(false)}>
      <div className="menu-lat-int">
        {peutOp ? <button type="button" className="btn btn-primary menu-lat-op" onClick={nouvelleOp} disabled={figee} title={figee ? 'Campagne figée' : 'Choisir et saisir une opération, depuis n’importe quel écran'} aria-label={replie ? 'Nouvelle opération' : undefined} data-nouvelle-op-global="">＋<span className="menu-lat-l"> Opération</span></button> : null}
        {onJournee ? <button type="button" className={cx('menu-lat-item menu-lat-journee', journeeOuverte && 'actif')} onClick={onJournee} aria-expanded={!!journeeOuverte} aria-label={replie ? 'Ma journée' : undefined} data-ma-journee-ouvrir="">{/* 0.107.0-alpha.1 : « Ma journée » (tâches du jour) */}
          <span className="menu-lat-ic" aria-hidden="true" data-ic={ICONES_DESSINEES ? undefined : '☀'}>{ICONES_DESSINEES ? <Icone c="☀" texte={false} /> : null}</span><span className="menu-lat-l">Ma journée</span>
          <PastilleOnglet b={journee} texte={journee ? `${journee.n} tâche(s) du jour` : ''} /></button> : null}
        {/* 0.93.0-alpha.1 (audit E-M3) : un menu de navigation (nav + boutons, page en cours par aria-current), plus des onglets */}
        <nav className="navtabs menu-lat-liste" aria-label="Espaces et modules" onKeyDown={fleches}>
          {entrees.map((e) => (e.groupe
            ? <div key={e.id} className={cx('menu-lat-groupe', actifEsp === e.id && 'ouvert')} data-menu-groupe={e.id}>
                {item(e.id, actifEsp === e.id, () => onEspace(e.id), { cls: 'menu-lat-espace', niveau: 'espace', membres: e.modules.join(' ') })}
                <div className="menu-lat-modules" data-onglet-groupe={actifEsp === e.id ? e.id : undefined}>{/* modules de l'espace ouvert : même repère que la barre des modules d'un espace (tablette, téléphone) */}{e.modules.map((m) => item(m, tab === m, () => onTab(m), { cls: 'menu-lat-module', niveau: 'module' }))}</div>
              </div>
            : item(e.id, e.modules.includes(tab) || tab === e.id, () => (e.id === e.modules[0] ? onTab(e.id) : onEspace(e.id)), { cls: 'menu-lat-seul', niveau: 'espace', membres: e.id !== e.modules[0] ? e.modules.join(' ') : undefined })))}
        </nav>
        <button type="button" className="menu-lat-replier" onClick={() => onReplier(!replie)} aria-expanded={!replie} title={replie ? 'Garder le menu ouvert (sinon il s’ouvre au passage de la souris et se referme quand elle le quitte)' : 'Réduire le menu en icônes : il s’ouvrira au passage de la souris'} aria-label={replie ? 'Garder le menu ouvert' : 'Réduire le menu en icônes'} data-menu-lateral-replier=""><span aria-hidden="true">{replie ? '»' : '«'}</span><span className="menu-lat-l">{replie ? 'Garder le menu ouvert' : 'Réduire le menu'}</span></button>
      </div>
    </aside>
  );
}
