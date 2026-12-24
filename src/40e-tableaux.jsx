/* ============ TABLEAUX PERSONNALISABLES : MENU DES EN-TÊTES, COLONNES, PÉRIODE (0.143.0-alpha.1) ============ */
// Composant commun de tous les tableaux de liste (Tbl, TblCartes) et briques pour les tableaux faits à la main (journal des opérations,
// registres, rapports) : un clic sur le titre d'une colonne ouvre son menu (trier, filtrer, masquer, « Colonnes… ») ; au téléphone,
// « ⇅ Trier, filtrer » ouvre la même fiche. Réglages gardés par personne sur cet appareil (moteur 16jr) ; les filtres ne sont pas gardés.

// ---- texte d'une cellule, lu dans les éléments React sans rendre les composants (tri, filtre, valeurs à cocher) ----
let TAB_TEXTES = null;
function tabTextes() {
  if (TAB_TEXTES) return TAB_TEXTES;
  const M = new Map(); const rien = () => '';
  M.set(LotLink, (p, a) => lotCode(a.db, a.R, p.id));
  M.set(ContLink, (p, a) => contName(a.db, p.id));
  M.set(QChip, (p) => (p.id ? qLabel(p.id) : ''));
  M.set(OperateursChips, (p, a) => operateursNoms(a.db, p.ids) || '');
  M.set(StadeChip, (p, a) => (p.id ? stadeLabel(a.db, p.id) : ''));
  M.set(CouleurChip, (p, a) => (p.id ? couleurLabel(a.db, p.id) : ''));
  M.set(EChip, (p) => { const e = p.info ? p.info.id : p.id; return e && eDef(e) ? eLabel(e) : 'Non classé'; });
  M.set(PrevResume, (p) => (p.p && p.p.resume) || ''); // 0.196.0-alpha.1
  M.set(OpResume, (p) => opSummary(p.db, p.R, p.op)); // 0.179.0-alpha.1
  M.set(WarnChip, (p) => (p.n ? (p.verified ? 'vérifié' : 'à vérifier') : ''));
  [LigneActions, OpBtns, Check].forEach((C) => { if (typeof C === 'function') M.set(C, rien); });
  if (typeof DocsButton === 'function') M.set(DocsButton, rien);
  TAB_TEXTES = M; return M;
}
function tabTexteEl(el, app, n = 0) {
  if (el == null || el === false || el === true) return '';
  if (typeof el === 'string' || typeof el === 'number') return String(el);
  if (Array.isArray(el)) return el.map((x) => tabTexteEl(x, app, n + 1)).filter((s) => s !== '').join(' ');
  if (typeof el !== 'object' || n > 40) return '';
  const p = el.props || {}; if (p['data-tab-texte'] != null) return String(p['data-tab-texte']);
  const t = el.type;
  if (typeof t === 'string') { if (t === 'input' || t === 'select' || t === 'textarea' || t === 'svg') return ''; return tabTexteEl(p.children, app, n + 1); }
  if (typeof t === 'function') { const f = tabTextes().get(t); if (f) { try { return String(f(p, app) || ''); } catch (e) { return ''; } } return tabTexteEl(p.children, app, n + 1); }
  return tabTexteEl(p.children, app, n + 1);
}
const tabTexteNet = (s) => String(s || '').replace(/\s+/g, ' ').trim();
const tabTraduire = (t) => (typeof LANGUE !== 'undefined' && LANGUE && LANGUE !== 'fr' ? traduireAffiche(t, LANGUE) : '');

// ---- réglages de l'appareil (lus une fois, relus à chaque écriture) ----
let TAB_STOCK = undefined;
function tabStockLire() { if (TAB_STOCK !== undefined) return TAB_STOCK; try { TAB_STOCK = JSON.parse(window.localStorage.getItem(TAB_CLE) || 'null'); } catch (e) { TAB_STOCK = null; } return TAB_STOCK; }
function tabStockEcrire(S) { TAB_STOCK = S; try { window.localStorage.setItem(TAB_CLE, JSON.stringify(S)); } catch (e) { /* stockage plein ou refusé : réglage gardé pour la session */ } }
// 0.145.0-alpha.1 : réglage d'un tableau pour la personne — dans la base, sinon celui de l'appareil (0.143/0.144) ; à lire partout (exports compris)
const tabReglageApp = (db, uid, id) => tabReglageDb(db, uid, id) || tabReglageLire(tabStockLire(), uid, id);

// état d'un tableau : colonnes, tri, période (gardés) ; filtres par colonne (pour cette ouverture seulement)
// 0.145.0-alpha.1 : réglages gardés dans la base pour la personne (ils suivent d'un appareil à l'autre) ; ceux de l'appareil (0.143/0.144)
// restent lus tant que la base n'en a pas, et sont retirés de l'appareil dès que le tableau est réglé de nouveau.
// o.periodeLocale : période propre à l'écran (Pressoir : toutes les vendanges affichées, ou du … au …), jamais gardée ; o.periodeTout = libellé de « toutes »
function useTableau(id, cles, opts) {
  const o = opts || {}; const app = useApp(); const { db, camp, act } = app; const uid = app.uid || '';
  const [, maj] = useState(0); const [filtres, setFiltres] = useState({}); const [perLocale, setPerLocale] = useState(null);
  useEffect(() => { const f = (e) => { if (!e.detail || e.detail === id) maj((x) => x + 1); }; window.addEventListener('oenotrack-tableaux', f); return () => window.removeEventListener('oenotrack-tableaux', f); }, [id]);
  const lire = () => tabReglageApp(app.db, uid, id);
  const reglage0 = lire(); const reglage = o.periodeLocale ? { ...reglage0, periode: undefined } : reglage0;
  if (o.periodeLocale) delete reglage.periode;
  const C = tabColonnes(cles, reglage);
  const ecrire = (patch) => {
    const r = { ...lire(), ...patch }; Object.keys(r).forEach((k) => { if (r[k] == null) delete r[k]; });
    const res = typeof act === 'function' ? act((d) => tabReglageDbSet(d, uid, id, r)) : null;
    if (res && res.ok !== false) tabStockEcrire(tabReglageEcrire(tabStockLire(), uid, id, {})); // gardé dans la base : plus besoin de la copie de l'appareil
    else tabStockEcrire(tabReglageEcrire(tabStockLire(), uid, id, r)); // base refusée (droits) : gardé sur l'appareil comme avant
    window.dispatchEvent(new CustomEvent('oenotrack-tableaux', { detail: id }));
  };
  const P = o.periodeLocale ? tabPeriodeLocale(perLocale) : o.dates ? (o.periodeDefaut === 'tout' && !reglage.periode ? { mode: 'tout', du: '', au: '' } : tabPeriode(db, camp, reglage.periode)) : null;
  const tri = reglage.tri && cles.includes(reglage.tri.col) ? reglage.tri : null;
  return {
    id, cles, reglage: o.periodeLocale ? { ...reglage, periode: perLocale && perLocale.mode === 'dates' ? perLocale : undefined } : reglage, C, P, filtres, tri,
    periodeDefaut: o.periodeLocale ? 'tout' : o.periodeDefaut || 'camp', periodeLocale: !!o.periodeLocale, periodeTout: o.periodeTout || '', bornes: o.bornes || null,
    setTri: (col, sens) => ecrire({ tri: col && sens ? { col, sens } : null }),
    setFiltre: (k, f) => setFiltres((F) => { const n = { ...F }; if (tabFiltreVide(f)) delete n[k]; else n[k] = f; return n; }),
    effacerFiltres: () => setFiltres({}),
    setPeriode: (p) => (o.periodeLocale ? setPerLocale(p && p.mode === 'dates' ? p : null) : ecrire({ periode: p || null })),
    setOrdre: (ordre) => ecrire({ ordre }),
    masquer: (k) => { if (C.visibles.length < 2) return; ecrire({ ordre: C.ordre, masquees: [...C.masquees, k] }); },
    afficher: (k) => ecrire({ ordre: C.ordre, masquees: C.masquees.filter((x) => x !== k) }),
    retablir: () => ecrire({ ordre: null, masquees: null, tri: null }),
  };
}

// ---- menu d'une colonne (clic sur son titre) ----
function TabColMenu({ T, cle, label, ancre, valeurs, peutMasquer, onColonnes, onClose }) {
  useRetourCouche(true, () => onClose(true)); // 0.152.0-alpha.1
  const ref = useRef(null); const [pos, setPos] = useState(null); const f = T.filtres[cle] || {}; const tri = T.tri && T.tri.col === cle ? T.tri.sens : '';
  const narrow = typeof window !== 'undefined' && window.innerWidth < 560;
  useLayoutEffect(() => { const el = ref.current; if (!el || narrow || !ancre) { setPos({}); return; } const r = el.getBoundingClientRect(); const vw = window.innerWidth; const vh = window.innerHeight; setPos({ left: clamp(ancre.left, 8, Math.max(8, vw - r.width - 8)), top: ancre.bottom + 4 + r.height > vh - 8 && ancre.top - r.height - 4 > 8 ? ancre.top - r.height - 4 : clamp(ancre.bottom + 4, 8, Math.max(8, vh - r.height - 8)) }); }, []);
  useEffect(() => {
    const down = (e) => { if (ref.current && !ref.current.contains(e.target) && !(e.target.closest && e.target.closest('[data-tab-col]'))) onClose(); };
    const key = (e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(true); } };
    document.addEventListener('pointerdown', down, true); window.addEventListener('keydown', key, true);
    return () => { document.removeEventListener('pointerdown', down, true); window.removeEventListener('keydown', key, true); };
  }, []);
  useEffect(() => { const c = ref.current && ref.current.querySelector('[data-tab-filtre-q]'); if (c && pos) c.focus({ preventScroll: true }); }, [!!pos]);
  const V = valeurs ? valeurs() : null; const coches = Array.isArray(f.vals) ? f.vals : [];
  const basculer = (v) => T.setFiltre(cle, { ...f, vals: coches.includes(v) ? coches.filter((x) => x !== v) : [...coches, v] });
  const style = narrow ? { left: 8, right: 8, bottom: 8, top: 'auto', maxHeight: '80vh' } : (pos && pos.left != null ? pos : { left: ancre ? ancre.left : 0, top: ancre ? ancre.bottom + 4 : 0, visibility: 'hidden' });
  return (
    <div ref={ref} className="ctxmenu tab-menu no-print" role="dialog" aria-label={`Colonne « ${label} »`} style={style} data-tab-menu={cle} onClick={(e) => e.stopPropagation()}>
      <div className="tab-menu-titre">{label}</div>
      <div className="tab-menu-tri" role="group" aria-label="Trier">
        <button type="button" className={cx('btn btn-sm', tri === 'asc' && 'btn-primary')} aria-pressed={tri === 'asc'} data-tab-tri="asc" onClick={() => T.setTri(cle, tri === 'asc' ? '' : 'asc')}>↑ Croissant</button>
        <button type="button" className={cx('btn btn-sm', tri === 'desc' && 'btn-primary')} aria-pressed={tri === 'desc'} data-tab-tri="desc" onClick={() => T.setTri(cle, tri === 'desc' ? '' : 'desc')}>↓ Décroissant</button>
        {tri ? <button type="button" className="btn btn-sm btn-ghost" data-tab-tri="aucun" onClick={() => T.setTri('', '')}>Sans tri</button> : null}
      </div>
      <label className="tab-menu-filtre"><span className="lbl">Filtrer</span><input className="inp" value={f.q || ''} placeholder="Contient…" aria-label={`Filtrer la colonne « ${label} »`} data-tab-filtre-q="" onChange={(e) => T.setFiltre(cle, { ...f, q: e.target.value })} /></label>
      {V && V.length > 1 ? <div className="tab-menu-valeurs" data-tab-valeurs={V.length}>{V.map((v) => <label key={v} className="check-l flex items-center gap-2 text-sm" data-tab-valeur={v}><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={coches.includes(v)} onChange={() => basculer(v)} />{v === '' ? <span className="text-ink2">(vide)</span> : <span>{v}</span>}</label>)}</div> : null}
      <div className="tab-menu-pied">
        {!tabFiltreVide(f) ? <button type="button" className="btn btn-sm btn-ghost" data-tab-filtre-effacer="" onClick={() => T.setFiltre(cle, null)}>Effacer le filtre</button> : null}
        <button type="button" className="btn btn-sm btn-ghost" disabled={!peutMasquer} data-tab-masquer="" onClick={() => { T.masquer(cle); onClose(); }}>Masquer la colonne</button>
        <button type="button" className="btn btn-sm btn-ghost" data-tab-colonnes-ouvrir="" onClick={() => { onClose(); onColonnes(); }}>Colonnes…</button>
      </div>
    </div>
  );
}
// titre d'une colonne : l'en-tête lui-même s'ouvre au clic, à Entrée ou à Espace (▲ ▼ tri, • filtre) ; aria-sort dit le tri
function TabTh({ T, cle, label, className, valeurs, onColonnes, children, style }) {
  const [ancre, setAncre] = useState(null); const th = useRef(null);
  const tri = T.tri && T.tri.col === cle ? T.tri.sens : ''; const filtre = !tabFiltreVide(T.filtres[cle]);
  const fermer = (rendre) => { setAncre(null); if (rendre && th.current) th.current.focus(); };
  const ouvrir = () => { if (ancre) { fermer(); return; } const r = th.current.getBoundingClientRect(); setAncre({ left: r.left, top: r.top, bottom: r.bottom }); };
  return (<th ref={th} className={cx(className, 'th-clic')} style={style} tabIndex={0} aria-haspopup="dialog" aria-expanded={!!ancre} title="Trier, filtrer, masquer"
    aria-sort={tri === 'asc' ? 'ascending' : tri === 'desc' ? 'descending' : undefined} data-tab-col={cle} data-tab-tri-etat={tri || undefined} data-tab-filtre-etat={filtre ? 'oui' : undefined}
    onClick={(e) => { if (e.target.closest && e.target.closest('.tab-menu')) return; e.stopPropagation(); ouvrir(); }} onKeyDown={(e) => { if (e.target === e.currentTarget && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); ouvrir(); } }}>
    <span className="th-btn">{children || label}<span className="th-ind" aria-hidden="true">{tri === 'asc' ? ' ▲' : tri === 'desc' ? ' ▼' : ''}{filtre ? ' •' : ''}</span></span>
    {ancre ? <TabColMenu T={T} cle={cle} label={label} ancre={ancre} valeurs={valeurs} peutMasquer={T.C.visibles.length > 1} onColonnes={onColonnes} onClose={fermer} /> : null}
  </th>);
}

// ---- fiche « Colonnes, tri et filtres » (aussi au téléphone, où les titres sont cachés) ----
function TabColonnesSheet({ T, libelles, actions, onClose }) {
  const lib = (k) => libelles[k] || k; const cols = T.C.ordre.filter((k) => !(actions || []).includes(k));
  const vis = (k) => !T.C.masquees.includes(k);
  return (<Sheet title="Colonnes, tri et filtres" sub="Gardés pour vous, sur tous vos appareils (sauf les filtres)." onClose={onClose} footer={<><Btn kind="ghost" onClick={() => T.retablir()} data-tab-retablir="">↺ Colonnes et tri d’origine</Btn><Btn kind="primary" onClick={onClose}>Fermer</Btn></>}>
    <div data-tab-colonnes={T.id}>
      <div className="lbl">Colonnes affichées</div>
      <ul className="tab-col-liste">{cols.map((k, i) => (<li key={k} data-tab-colonne={k} className="flex items-center gap-2">
        <label className="check-l flex flex-1 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={vis(k)} disabled={vis(k) && T.C.visibles.length < 2} data-tab-col-visible="" onChange={(e) => (e.target.checked ? T.afficher(k) : T.masquer(k))} />{lib(k)}</label>
        <button type="button" className="btn btn-sm btn-ghost" disabled={i === 0} aria-label={`Monter « ${lib(k)} »`} data-tab-col-monter="" onClick={() => T.setOrdre(tabDeplacer(T.C.ordre, k, -1))}>↑</button>
        <button type="button" className="btn btn-sm btn-ghost" disabled={i === cols.length - 1} aria-label={`Descendre « ${lib(k)} »`} data-tab-col-descendre="" onClick={() => T.setOrdre(tabDeplacer(T.C.ordre, k, 1))}>↓</button>
      </li>))}</ul>
      <div className="mt-3 grid gap-2 sm:grid-cols-2">
        <label><span className="lbl">Trier par</span><ListeSelect className="inp" value={T.tri ? T.tri.col : ''} data-tab-trier-par="" onChange={(e) => T.setTri(e.target.value, e.target.value ? (T.tri ? T.tri.sens : 'asc') : '')}><option value="">Ordre d’origine</option>{cols.map((k) => <option key={k} value={k}>{lib(k)}</option>)}</ListeSelect></label>
        <label><span className="lbl">Sens</span><ListeSelect className="inp" value={T.tri ? T.tri.sens : 'asc'} disabled={!T.tri} data-tab-sens="" onChange={(e) => T.setTri(T.tri.col, e.target.value)}><option value="asc">Croissant</option><option value="desc">Décroissant</option></ListeSelect></label>
      </div>
      <div className="lbl mt-3">Filtres</div>
      <div className="grid gap-2 sm:grid-cols-2">{cols.filter(vis).map((k) => <label key={k}><span className="text-xs text-ink2">{lib(k)}</span><input className="inp" value={(T.filtres[k] || {}).q || ''} placeholder="Contient…" aria-label={`Filtrer la colonne « ${lib(k)} »`} data-tab-filtre-col={k} onChange={(e) => T.setFiltre(k, { ...(T.filtres[k] || {}), q: e.target.value })} /></label>)}</div>
    </div>
  </Sheet>);
}

// ---- choix de la période (campagne de l'en-tête par défaut) ----
// 0.145.0-alpha.1 : période propre à l'écran (Pressoir) — toutes les vendanges affichées, ou du … au … (jamais gardée)
function TabPeriodeLocaleChoix({ T }) {
  const P = T.P || {}; const val = P.mode === 'dates' ? 'dates' : 'tout'; const B = T.bornes || {};
  return (<span className="tab-periode" data-tab-periode={val} data-tab-periode-locale="">
    <ListeSelect className="inp" value={val} aria-label="Période" data-tab-periode-choix="" onChange={(e) => T.setPeriode(e.target.value === 'dates' ? { mode: 'dates', du: B.du || todayISO(), au: B.au || todayISO() } : null)}>
      <option value="tout">{T.periodeTout || 'Toutes les dates'}</option>
      <option value="dates">Du … au …</option>
    </ListeSelect>
    {val === 'dates' ? <><input className="inp" type="date" value={P.du || ''} min={B.du || undefined} max={B.au || undefined} aria-label="Du" data-tab-du="" onChange={(e) => T.setPeriode({ mode: 'dates', du: e.target.value, au: P.au })} /><input className="inp" type="date" value={P.au || ''} min={B.du || undefined} max={B.au || undefined} aria-label="Au" data-tab-au="" onChange={(e) => T.setPeriode({ mode: 'dates', du: P.du, au: e.target.value })} /></> : null}
  </span>);
}
function TabPeriodeChoix({ T }) {
  const { db, camp } = useApp(); if (T.periodeLocale) return <TabPeriodeLocaleChoix T={T} />; const r = T.reglage.periode; const P = T.P || {};
  const val = !r ? (T.periodeDefaut === 'tout' ? 'tout' : 'camp') : r.mode === 'tout' ? 'tout' : r.mode === 'campagne' ? `c:${r.campId}` : 'dates';
  const autres = (db.campagnes || []).filter((c) => c && c.id !== (camp || {}).id).sort((a, b) => String(b.debut).localeCompare(String(a.debut)));
  const choisir = (v) => { if (v === (T.periodeDefaut === 'tout' ? 'tout' : 'camp')) T.setPeriode(null); else if (v === 'camp') T.setPeriode({ mode: 'campagne', campId: camp.id }); else if (v === 'tout') T.setPeriode({ mode: 'tout' }); else if (v.startsWith('c:')) T.setPeriode({ mode: 'campagne', campId: v.slice(2) }); else T.setPeriode({ mode: 'dates', du: P.du || (camp || {}).debut || todayISO(), au: P.au || (camp || {}).fin || todayISO() }); };
  const defaut = !r;
  return (<span className="tab-periode" data-tab-periode={val}>
    <ListeSelect className="inp" value={val} aria-label="Période" onChange={(e) => choisir(e.target.value)} data-tab-periode-choix="">
      {camp ? <option value="camp">{`Campagne ${camp.nom} (en cours)`}</option> : null}
      <option value="tout">Toutes les campagnes</option>
      {autres.map((c) => <option key={c.id} value={`c:${c.id}`}>{`Campagne ${c.nom}`}</option>)}
      <option value="dates">Du … au …</option>
    </ListeSelect>
    {val === 'dates' ? <><input className="inp" type="date" value={P.du || ''} aria-label="Du" data-tab-du="" onChange={(e) => T.setPeriode({ mode: 'dates', du: e.target.value, au: P.au })} /><input className="inp" type="date" value={P.au || ''} aria-label="Au" data-tab-au="" onChange={(e) => T.setPeriode({ mode: 'dates', du: P.du, au: e.target.value })} /></> : null}
    {!defaut && T.periodeDefaut !== 'tout' ? <button type="button" className="linkish text-sm" data-tab-periode-reset="" onClick={() => T.setPeriode(null)}>↺ Campagne en cours</button> : null}
  </span>);
}
// ---- barre au-dessus d'un tableau : période, filtres actifs, colonnes masquées, nombre de lignes, « ⇅ Trier, filtrer » au téléphone ----
function TabBarre({ T, dates, n, total, onColonnes, tel, children }) {
  const nf = tabFiltresActifs(T.filtres); const nm = T.C.masquees.length;
  if (!dates && !nf && !nm && !tel && !children) return null;
  return (<div className={cx('tab-barre no-print', !dates && !nf && !nm && !children && 'tab-barre-tel')} data-tab-barre={T.id}>
    {dates ? <TabPeriodeChoix T={T} /> : null}{children}
    {nf ? <button type="button" className="chip chip-warn" data-tab-filtres-effacer="" onClick={() => T.effacerFiltres()} aria-label="Effacer les filtres des colonnes">{`Filtres (${nf}) ✕`}</button> : null}
    {nm ? <button type="button" className="linkish text-sm" data-tab-masquees={nm} onClick={onColonnes}>{`${nm} colonne(s) masquée(s)`}</button> : null}
    {n != null && total != null && n !== total ? <span className="text-sm text-ink2" data-tab-compte={`${n}/${total}`}>{`${fmt(n)} ligne(s) sur ${fmt(total)}`}</span> : null}
    {tel ? <button type="button" className="btn btn-sm btn-ghost tab-tel-seul" data-tab-tel="" onClick={onColonnes}>⇅ Trier, filtrer</button> : null}
  </div>);
}

// ---- tableau de liste personnalisable (Tbl et TblCartes passent par lui) ----
// dates : true (colonne « Date ») | (ligne) → ISO | { actif(ligne, période) } ; periodeDefaut : 'camp' (défaut) | 'tout' ; perso={false} : tableau figé
// parentDe(ligne) → identifiant du parent : chaque enfant reste sous son parent (tri, filtres) — 0.145.0-alpha.1
// periodeLocale = { tout: libellé de « toutes », du, au } : période propre à l'écran, jamais gardée (0.145.0-alpha.1, Pressoir)
// page = lignes affichées d'abord (« Afficher plus », « Tout afficher ») après la période, les filtres et le tri ; plus = repère data-<plus>-plus
const TAB_AMORCE = 30; // 0.184.0-alpha.1
function TblPerso({ cols, rows, onRow, onCtx, empty = 'Aucune donnée.', foot, rowProps, cartes = true, titreCol, id, dates, periodeDefaut, perso = true, page, plus, pageTexte, onListe, periodeLocale, parentDe, ...rest }) {
  const app = useApp(); const cles = cols.map((c, i) => tabColCle(c, i)); const tid = tabIdDe(cols, id);
  const T = useTableau(tid, cles, { dates: !!dates, periodeDefaut, periodeLocale: !!periodeLocale, periodeTout: periodeLocale && periodeLocale.tout, bornes: periodeLocale }); const [colonnesOuvert, setColonnesOuvert] = useState(false);
  const [nMax, setNMax] = useState(page || 0); const cleRaz = JSON.stringify([T.filtres, T.tri, T.reglage.periode || null, T.P && T.P.du, T.P && T.P.au, rows.length]);
  useEffect(() => { setNMax(page || 0); }, [cleRaz]);
  // 0.184.0-alpha.1 : longue liste — les premières lignes d'abord (écran ouvert aussitôt), le reste de la page juste après le premier affichage
  const [amorcee, setAmorcee] = useState(!(page > TAB_AMORCE && rows.length > TAB_AMORCE));
  useEffect(() => { if (amorcee) return undefined; const h = setTimeout(() => setAmorcee(true), 60); return () => clearTimeout(h); }, []);
  const cellules = new Map(); const cellule = (r, i) => { let a = cellules.get(r); if (!a) { a = []; cellules.set(r, a); } if (!(i in a)) a[i] = cols[i].r(r); return a[i]; };
  const texte = (r, k) => { const i = cles.indexOf(k); return i < 0 ? '' : tabTexteNet(tabTexteEl(cellule(r, i), app)); };
  const colDate = dates === true ? tabColDate(cles) : '';
  const dateDe = typeof dates === 'function' ? dates : colDate ? (r) => tabDateDeTexte(texte(r, colDate)) : null;
  const actif = dates && typeof dates === 'object' && typeof dates.actif === 'function' ? dates.actif : null;
  const avecDates = !!(dateDe || actif);
  if (!rows.length) return typeof empty === 'string' ? <Empty>{empty}</Empty> : empty;
  const dansPeriode = avecDates ? (parentDe ? tabTraiterArbre(rows, parentDe, { P: T.P, dateDe, actif }) : tabTraiter(rows, { P: T.P, dateDe, actif })) : rows;
  const L = perso ? (parentDe ? tabTraiterArbre(dansPeriode, parentDe, { texte, filtres: T.filtres, tri: T.tri, traduire: tabTraduire }) : tabTraiter(dansPeriode, { texte, filtres: T.filtres, tri: T.tri, traduire: tabTraduire })) : dansPeriode; // 0.145.0-alpha.1 : parentDe = liste en arbre (compartiments sous leur contenant)
  if (onListe) onListe(L, { P: T.P, dansPeriode }); // le parent peut reprendre les lignes affichées (impression, export)
  const V = !amorcee && L.length > TAB_AMORCE ? L.slice(0, TAB_AMORCE) : page && L.length > nMax ? L.slice(0, nMax) : L;
  const actions = cles.filter((k, i) => tabColActions(cols[i]));
  const vis = (perso ? T.C.visibles : cles).map((k) => cles.indexOf(k)).filter((i) => i >= 0);
  actions.forEach((k) => { const i = cles.indexOf(k); if (!vis.includes(i)) vis.push(i); });
  const libelles = {}; cols.forEach((c, i) => { if (!tabColActions(c)) libelles[cles[i]] = typeof c.h === 'string' ? c.h : tabTexteNet(tabTexteEl(c.h, app)) || cles[i]; });
  const iT = titreCol != null ? vis.indexOf(titreCol) : cartes ? Math.max(0, vis.findIndex((i) => cols[i].h)) : -1; const der = vis.length - 1;
  const valeurs = (k) => () => tabValeursDistinctes(dansPeriode.map((r) => texte(r, k)));
  const nbCols = cols.filter((c) => !tabColActions(c)).length;
  const barre = perso || avecDates ? <TabBarre T={T} dates={avecDates} n={L.length} total={dansPeriode.length} onColonnes={() => setColonnesOuvert(true)} tel={perso && cartes && rows.length > 1 && nbCols > 1} /> : null;
  const Z = Object.keys(rest).length ? 'div' : React.Fragment; const zp = Object.keys(rest).length ? { className: 'tab-zone', ...rest } : {}; // attributs data-* du parent : sur la zone (barre comprise)
  return (<Z {...zp}>
    {barre}
    {!L.length ? <Empty><span data-tab-vide="">{avecDates && !dansPeriode.length ? 'Aucune ligne pour cette période.' : 'Aucune ligne pour ces filtres.'}</span>{tabFiltresActifs(T.filtres) ? <> <button type="button" className="linkish" onClick={() => T.effacerFiltres()}>Effacer les filtres</button></> : null}</Empty> : (
    <div className={cx('tblwrap', cartes && 'tbl-cartes')} data-tab={tid}><table className="tbl"><thead><tr>{vis.map((i) => { const c = cols[i]; const k = cles[i];
      return perso && !tabColActions(c) ? <TabTh key={k} T={T} cle={k} label={libelles[k]} className={thCls(c)} valeurs={valeurs(k)} onColonnes={() => setColonnesOuvert(true)}>{c.h}</TabTh> : <th key={k} className={thCls(c)}>{c.h}</th>; })}</tr></thead>
      <tbody>{V.map((r, ri) => { const rp = rowProps ? rowProps(r) || {} : {}; return (<tr key={r.id || ri} {...rp} className={cx(onRow && 'clk', rp.className) || undefined} onClick={onRow ? () => onRow(r) : undefined} {...ligneClavier(onRow, r)} onContextMenu={onCtx ? (e) => { e.preventDefault(); onCtx(r, e); } : undefined}>
        {vis.map((i, j) => { const c = cols[i]; return <td key={cles[i]} className={cx(c.cls, j === iT && 'tc-titre', cartes && !c.h && j === der && 'tc-actions') || undefined}>{cartes && c.h && j !== iT ? <span className="tc-l">{c.h}</span> : null}{cellule(r, i)}</td>; })}</tr>); })}</tbody>{foot}</table></div>)}
    {V.length < L.length && amorcee ? <div className="mt-3 flex flex-wrap items-center justify-center gap-2 no-print" {...{ [`data-${plus || 'tab'}-plus`]: '' }}><span className="text-sm text-ink2">{pageTexte ? pageTexte(V.length, L.length) : `${fmt(V.length)} lignes affichées sur ${fmt(L.length)}`}</span><Btn onClick={() => setNMax((n) => n + page)}>Afficher plus</Btn><Btn kind="ghost" onClick={() => setNMax(L.length)}>Tout afficher</Btn></div> : null}
    {colonnesOuvert ? <TabColonnesSheet T={T} libelles={libelles} actions={actions} onClose={() => setColonnesOuvert(false)} /> : null}
  </Z>);
}

// ---- tableau d'un aperçu à imprimer (ImprimerListe, rapports) : mêmes menus d'en-tête, rien d'eux à l'impression ni dans le PDF ----
// head = titres ; rows = lignes (tableaux de cellules) ; dates : true = colonne « Date » ; periodeDefaut 'tout' (le contenu est déjà choisi)
function RTablePerso({ id, head, rows, empty, dates, periodeDefaut = 'tout', onListe, colsStyle }) {
  const app = useApp(); const vus = {}; const cles = head.map((h, i) => { const b = typeof h === 'string' && h.trim() ? h.trim() : `#${i}`; let k = b; let n = 2; while (vus[k]) k = `${b} (${n++})`; vus[k] = 1; return k; });
  const T = useTableau(id, cles, { dates: !!dates, periodeDefaut }); const [colonnesOuvert, setColonnesOuvert] = useState(false);
  if (!rows.length) return <div className="muted">{empty || 'Aucune donnée.'}</div>;
  const texte = (r, k) => { const i = cles.indexOf(k); return i < 0 ? '' : tabTexteNet(tabTexteEl(r[i], app)); };
  const colDate = dates ? tabColDate(cles) : ''; const dateDe = colDate ? (r) => tabDateDeTexte(texte(r, colDate)) : null;
  const dansPeriode = dateDe ? tabTraiter(rows, { P: T.P, dateDe }) : rows;
  const L = tabTraiter(dansPeriode, { texte, filtres: T.filtres, tri: T.tri, traduire: tabTraduire }); if (onListe) onListe(L, { cles, visibles: T.C.visibles, P: T.P });
  const vis = T.C.visibles.map((k) => cles.indexOf(k)).filter((i) => i >= 0); const libelles = {}; cles.forEach((k, i) => { libelles[k] = typeof head[i] === 'string' ? head[i] : k; });
  const valeurs = (k) => () => tabValeursDistinctes(dansPeriode.map((r) => texte(r, k)));
  return (<>
    <TabBarre T={T} dates={!!dateDe} n={L.length} total={dansPeriode.length} onColonnes={() => setColonnesOuvert(true)}><button type="button" className="linkish text-sm" data-tab-colonnes-ouvrir="" onClick={() => setColonnesOuvert(true)}>Colonnes, tri et filtres…</button></TabBarre>
    {!L.length ? <div className="muted" data-tab-vide="">Aucune ligne pour ces filtres.</div> : <table data-tab={id}><thead><tr>{vis.map((i) => <TabTh key={cles[i]} T={T} cle={cles[i]} label={libelles[cles[i]]} style={colsStyle ? colsStyle(i) : undefined} valeurs={valeurs(cles[i])} onColonnes={() => setColonnesOuvert(true)}>{head[i]}</TabTh>)}</tr></thead>
      <tbody>{L.map((r, ri) => <tr key={ri}>{vis.map((i) => <td key={cles[i]} style={colsStyle ? colsStyle(i) : undefined}>{r[i]}</td>)}</tr>)}</tbody></table>}
    {colonnesOuvert ? <TabColonnesSheet T={T} libelles={libelles} actions={[]} onClose={() => setColonnesOuvert(false)} /> : null}
  </>);
}
