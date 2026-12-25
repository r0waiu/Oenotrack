/* ============ REGISTRES : PAGES « REGISTRES » ET « DÉCLARATIONS » (0.188.0-alpha.1) ============
   Moteur : 25h-registres-pages.js. Cartes groupées des registres, ouverture d'un registre en pleine largeur avec un retour, déclarations
   dans l'ordre des dates. La saisie reste aussi dans son module (Cave, Dégorgement, Tirages, Pressoir).
   Aspects déclaratifs et douaniers : expérimentaux (pastille, dates « à vérifier », seulement les documents activés). */
const PuceExperimental = () => <span className="chip chip-warn" title="À vérifier avant tout usage officiel" data-experimental="">🧪 expérimental</span>;
// retour vers les cartes ou la liste, titre et boutons de la page ouverte
// 0.198.0-alpha.1 (audit E-m9) : la page porte le nom de sa carte, le titre complet dessous
function RegRetour({ onRetour, titre, sous, texte, experimental, children }) {
  return (<div className="mb-2 flex flex-wrap items-center gap-2" data-reg-entete=""><Btn size="sm" onClick={onRetour} data-reg-retour="">{texte || '‹ Tous les registres'}</Btn>
    {titre ? <div className="min-w-0"><h3 className="text-xl font-semibold" data-reg-titre-page="">{titre}</h3>{sous && sous !== titre ? <div className="text-sm text-ink2" data-reg-titre-complet="">{sous}</div> : null}</div> : null}{experimental ? <span data-doc-exp-chip={REG_EXP_ID}><PuceExperimental /></span> : null}{children ? <span className="ml-auto flex flex-wrap gap-2">{children}</span> : null}</div>);
}
function RegAllerSaisir({ ou }) {
  const { db, uid, setTab } = useApp(); if (!moduleActif(db, ou.tab) || !moduleAutorise(db, uid, ou.tab)) return null;
  return <p className="mt-2"><Btn size="sm" onClick={() => setTab(ou.tab, ou.sub || undefined)} data-reg-saisir={ou.tab}><span>Ouvrir</span>{' : '}<span>{moduleNom(ou.tab)}</span></Btn></p>;
}
// ouvrir ce qui est derrière une ligne : { kind: 'op' | 'hab' | 'doc' | 'arrivage' | 'analyse' | 'hygiene', id }
function useRegSuite() {
  const { db, uid, openOp, toast } = useApp(); const [f, setF] = useState(null);
  const ouvrir = (l) => {
    if (!l || !l.id) { toast('Cette ligne ne vient pas d’une seule saisie.'); return; }
    if (l.kind === 'op') { const o = (db.ops || []).find((x) => x.id === l.id); if (o) openOp(o.type, null, o.id); return; }
    const m = { hab: null, doc: null, arrivage: 'intrants', analyse: 'analyses', hygiene: 'hygiene' }[l.kind]; if (m && (!moduleActif(db, m) || !moduleAutorise(db, uid, m))) { toast(`Votre profil ne donne pas accès au module « ${moduleNom(m)} ».`, 'bad'); return; }
    setF(l);
  };
  const fermer = () => setF(null); const doc = f && f.kind === 'doc' ? (db.docs || []).find((d) => d && d.id === f.id) : null; const hab = f && f.kind === 'hab' ? habDe(db, f.id) : null;
  const fenetres = !f ? null : doc ? <DocViewer doc={doc} onClose={fermer} /> : hab ? <HabillageForm type={hab.type === 'carton' ? 'carton' : 'habillage'} editId={hab.id} onClose={fermer} /> : f.kind === 'arrivage' ? <ArrivageForm id={f.id} onClose={fermer} /> : f.kind === 'analyse' ? <AnalyseForm id={f.id} onClose={fermer} /> : f.kind === 'hygiene' ? <HygieneForm id={f.id} onClose={fermer} /> : null;
  return { ouvrir, fenetres };
}
// une carte : nom, dernière écriture, nombre de lignes, points à compléter
function RegCarte({ id, titre, aide, etat, experimental, onOuvrir }) {
  const vide = etat && etat.n === 0;
  return (<button type="button" className={cx('reg-carte', vide && 'vide')} onClick={() => onOuvrir(id)} title={aide || undefined} data-reg-carte={id}>
    <b>{titre}</b>
    <span className="reg-carte-etat">{etat && etat.aCompleter ? <span className="chip chip-warn">{`${fmt(etat.aCompleter)} à compléter`}</span> : null}{experimental ? <span className="chip chip-warn" data-experimental="">🧪 expérimental</span> : null}
      {etat === null ? null : etat === undefined ? <span>…</span> : vide ? <span>aucune ligne</span> : <><span data-reg-carte-n={etat.n}>{`${fmt(etat.n)} ligne(s)`}</span>{etat.derniere ? <span>{`dernière le ${fmtDate(etat.derniere)}`}</span> : null}</>}</span>
  </button>);
}
function RegCartes({ regs, etats, q, setQ, onOuvrir, options, question, avis }) {
  const { db, uid } = useApp(); const mots = norm(q).trim();
  // 0.200.0-alpha.1 : registres qui servent à cette structure, ou qui ont des lignes ; la recherche les trouve tous
  const montre = (id) => !!mots || structureVisible(db, uid, `registre:${id}`, etats[id] || null); const L = regCartes((regs || []).filter((r) => montre(r.id)), q, (x) => traduire(x)); const docs = useDocumentsImprimables(mots.length > 2 ? q : '');
  // écrans propres rangés parmi les registres : vins des clients (0.134), écritures et corrections (lot 0.191)
  const propres = [{ id: 'bilanbio', groupe: 'qualite', titre: 'Bilan par revendication', aide: 'Bio et autres revendications : reçu, élaboré, en stock, vendu, pertes et déclassements.' }, ...(pcActif(db) ? [{ id: 'comptes', groupe: 'travail', titre: 'Vins de vos clients', aide: 'Comptes des partenaires : vins confiés, mouvements, soldes et relevés.' }] : []), ...(typeof EcrituresVue === 'function' ? [{ id: 'ecritures', groupe: 'travail', titre: 'Écritures et corrections', aide: 'Saisies corrigées, avec l’ancienne et la nouvelle valeur.' }] : [])].filter((x) => montre(x.id)).filter((x) => !mots || norm([x.titre, x.aide, traduire(x.titre), traduire(x.aide)].join(' ')).includes(mots));
  const G = REG_GROUPES.map((g) => ({ ...g, regs: (L.find((x) => x.id === g.id) || { regs: [] }).regs, propres: propres.filter((x) => x.groupe === g.id) })).filter((g) => g.regs.length || g.propres.length);
  return (
    <div data-page-registres="registres">
      <div className="mb-3"><input className="inp" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un registre" aria-label="Chercher un registre" data-reg-recherche="" /></div>
      {avis}
      {G.map((g) => (<section key={g.id} className="mb-5" data-reg-groupe={g.id}><div className="mb-2 flex flex-wrap items-baseline gap-x-3 gap-y-1"><h3 className="sec-t text-lg font-semibold">{g.label}</h3><span className="text-sm text-ink2 reg-groupe-aide">{g.aide}</span></div>
        <div className={cx('reg-cartes', g.id === 'travail' && 'reg-cartes-liste')}>{g.propres.map((x) => <RegCarte key={x.id} id={x.id} titre={x.titre} aide={x.aide} etat={null} onOuvrir={onOuvrir} />)}{g.regs.map((r) => <RegCarte key={r.id} id={r.id} titre={regCourt(r)} aide={r.aide || r.desc} etat={etats[r.id]} experimental={regCarteExp(r)} onOuvrir={onOuvrir} />)}</div></section>))}
      {!G.length && !docs.length ? <Empty>Aucun registre ne correspond : essayez un autre mot.</Empty> : null}
      {docs.length ? <section className="mb-5" data-reg-documents={docs.length}><h3 className="sec-t mb-2 text-lg font-semibold">Autres documents à imprimer</h3><DocumentsListe L={docs.slice(0, 8)} compact /></section> : null}
      {mots ? null : <><RepliTel titre="Période et export de tous les registres" className="mb-4" data-reg-options="">{options}</RepliTel>{question}</>}
      <p className="help mt-2" data-registres-mention="">{REG_MENTION}</p>
    </div>
  );
}

/* ---------- déclarations ---------- */
function DeclLigne({ x, points, onOuvrir }) {
  const { db, uid } = useApp(); const E = DECL_ETATS[x.etat] || DECL_ETATS.averifier; const iso = isoValide(x.echeance); const n = points != null ? points : x.n; const bloque = x.ouvrir && x.ouvrir.tab && x.ouvrir.tab !== 'registres' ? (!moduleActif(db, x.ouvrir.tab) || !moduleAutorise(db, uid, x.ouvrir.tab)) : false;
  return (<button type="button" className="decl-ligne" onClick={() => onOuvrir(x)} disabled={bloque} title={bloque ? 'accès non autorisé' : undefined} data-decl-ligne={x.id} data-decl-etat={x.etat}>
    <span className="decl-date">{x.etat === 'deposee' && x.le ? <span className="num">{fmtDate(x.le)}</span> : iso ? <span className="num">{fmtDate(x.echeance)}</span> : <span>{x.echeance}</span>}{x.etat === 'deposee' ? null : <small>à vérifier</small>}</span>
    <span className="decl-nom"><b><span>{x.label}</span>{x.ref ? <span translate="no">{` ${x.ref}`}</span> : null}</b><small>{x.pour}</small></span>
    <span className="decl-etat"><Chip tone={E.tone}>{E.label}</Chip>{n ? <span className="text-xs text-ink2">{`${fmt(n)} `}<span>{points != null ? 'point(s) à vérifier' : x.nTexte || 'point(s) à vérifier'}</span></span> : null}<PuceExperimental /></span>
  </button>);
}
// accès direct aux déclarations tenues dans Registres, même sans ligne à préparer (campagne précédente, réglages)
const DECL_NOMS = { drm: 'DRM', titres: 'Titres de mouvement', recolte: 'Déclaration de récolte', production: 'Déclaration de production', annuelles: 'Documents annuels' };
function DeclAcces({ onVue }) {
  const { db } = useApp(); const L = Object.keys(REG_VUES_DECL).filter((v) => docExpActif(db, REG_VUES_DECL[v])); if (daActifs(db).length) L.push('annuelles'); if (!L.length) return null;
  return (<div className="mb-4" data-decl-acces={L.length}><div className="lbl mb-1">Ouvrir une déclaration</div><div className="trace-filtres" role="group" aria-label="Ouvrir une déclaration">{L.map((v) => <button key={v} type="button" className="trf" onClick={() => onVue(v)} data-decl-ouvrir={v}>{DECL_NOMS[v]}</button>)}</div></div>);
}
function DeclarationsVue({ onVue }) {
  const { db, R, uid, setTab } = useApp(); const auj = todayISO(); const L = useMemo(() => declEcheances(db, R, auj), [db, R, auj]); const off = declNonActives(db);
  const afaire = L.filter((x) => x.etat !== 'deposee'); const dep = L.filter((x) => x.etat === 'deposee'); const admin = !securiteActive(db) || estAdmin(db, uid);
  const ouvrir = (x) => { const o = x.ouvrir || {}; if (o.vue) onVue(REG_VUES_DECL[o.vue] ? o.vue : `decl:${o.vue}`); else if (o.tab) setTab(o.tab, o.sub, o.sub2); };
  // DRM du mois écoulé : nombre de points signalés par son contrôle, calculé après l'affichage
  const mois = (L.find((x) => x.doc === 'drm' && x.etat !== 'deposee' && x.echeance.slice(0, 7) === auj.slice(0, 7)) || {}).id; const [pts, setPts] = useState({});
  useEffect(() => { if (!mois) return undefined; const h = setTimeout(() => { try { const c = drmCalcul(db, `M:${mois.slice(4)}`); if (c) setPts({ [mois]: drmControles(db, c).filter((y) => y.niveau !== 'info').length }); } catch (e) { setPts({}); } }, 400); return () => clearTimeout(h); }, [db, mois]);
  const [toutes, setToutes] = useState(false); const D = toutes ? dep : dep.slice(0, 5);
  return (
    <div data-page-registres="declarations">
      {!L.length ? <VideAction data="declarations" titre={off.length ? 'Aucune déclaration activée.' : 'Rien à préparer pour l’instant.'} texte="Œnotrack peut préparer des déclarations à partir de vos saisies : DRM, titres de mouvement, récolte, production, tirage, remise en cercle, transvasement. Elles sont expérimentales et s’activent une par une." action={off.length && admin ? 'Choisir les déclarations' : ''} onAction={() => setTab('params', 'experimental')} /> : null}
      {!L.length ? <div className="mt-4"><DeclAcces onVue={onVue} /></div> : <>
        <div className="mb-3" data-decl-avis=""><Notice tone="warn"><b>🧪 Expérimental.</b> <span>Dates et chiffres à vérifier : Œnotrack prépare, il n’envoie rien.</span></Notice></div>
        <section className="mb-5" data-decl-afaire={afaire.length}><div className="decl-tete" aria-hidden="true"><span>Avant le</span><span>Déclaration</span><span>État</span></div>
          {afaire.length ? <div className="decl-liste">{afaire.map((x) => <DeclLigne key={x.id} x={x} points={pts[x.id]} onOuvrir={ouvrir} />)}</div> : <Empty>Tout est déposé.</Empty>}</section>
        {dep.length ? <section className="mb-5" data-decl-deposees={dep.length}><h3 className="sec-t mb-2 text-lg font-semibold">Déposées</h3><div className="decl-liste">{D.map((x) => <DeclLigne key={x.id} x={x} onOuvrir={ouvrir} />)}</div>{dep.length > D.length ? <Btn size="sm" className="mt-2" onClick={() => setToutes(true)}>{`Voir les ${dep.length} déclarations déposées`}</Btn> : null}</section> : null}
        <DeclAcces onVue={onVue} />
        {off.length ? <p className="help" data-decl-autres={off.length}><span>{`${off.length} autre(s) déclaration(s) à activer.`}</span>{admin ? <> <button type="button" className="linkish" onClick={() => setTab('params', 'experimental')}>Choisir les déclarations</button></> : null}</p> : null}
      </>}
    </div>
  );
}

/* ---------- le module ---------- */
function TabRegistres() {
  const { db, R, nav } = useApp(); const [etat, setEtat] = useState(() => regNavDe(db, nav && nav.sub) || { page: 'registres', vue: '' }); const premier = useRef(true);
  useEffect(() => { if (premier.current) { premier.current = false; return; } const x = regNavDe(db, nav && nav.sub); if (x) setEtat(x); }, [nav]);
  const { page, vue } = etat; const aller = (p, v) => { setEtat({ page: p, vue: v || '' }); try { window.scrollTo({ top: 0 }); } catch (e) { /* ignoré */ } };
  useRetourCouche(!!vue, () => aller(page, '')); // « retour » du téléphone : du registre ou de la déclaration vers la liste
  const nRetard = useMemo(() => declEcheances(db, R).filter((x) => x.etat === 'retard').length, [db, R]);
  const reste = page === 'registres'
    ? vue === 'bilan' ? <><RegRetour onRetour={() => aller('registres')} titre="Bilan matière" experimental={regCarteExp({ id: 'bilan' })} /><BilanView /></> : vue === 'comptes' ? <><RegRetour onRetour={() => aller('registres')} titre="Vins de vos clients" /><ComptesVue /></> : vue === 'bilanbio' ? <><RegRetour onRetour={() => aller('registres')} titre="Bilan par revendication" /><BilanBioVue /></> : vue === 'ecritures' && typeof EcrituresVue === 'function' ? <><RegRetour onRetour={() => aller('registres')} titre="Écritures et corrections" /><EcrituresVue /></>
      : <RegistresView ouvert={vue} onOuvrir={(id) => aller('registres', id)} />
    : !vue ? <DeclarationsVue onVue={(v) => aller('declarations', v)} />
      : <><RegRetour onRetour={() => aller('declarations')} texte="‹ Toutes les déclarations" />{vue === 'drm' ? <DrmView /> : vue === 'titres' ? <TitresVue /> : vue === 'recolte' ? <RecolteVue /> : vue === 'production' ? <ProductionVue /> : typeof DeclarationsAnnuellesVue === 'function' ? <DeclarationsAnnuellesVue quoi={vue === 'annuelles' ? '' : vue.replace(/^decl:/, '')} /> : null}</>;
  return (<div><SitesCompletNote /><SubNav module="registres" value={page} onChange={(p) => aller(p, '')} items={[{ id: 'registres', label: '📒 Registres' }, { id: 'declarations', label: '📮 Déclarations', badge: nRetard || null, tone: 'warn', badgeTitre: 'déclarations dont la date est passée, à vérifier' }]} />{reste}</div>);
}
TABS_REG.registres = TabRegistres;
