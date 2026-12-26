/* ============ LISTES DE PRODUITS : LES RESTES — interface (0.182.0-alpha.1) ============
   Moteur : 16cy-listes-produits-restes.js. Planche d'étiquettes autocollantes aux dimensions exactes (gabarit des étiquettes QR, 60e), couleurs des
   produits sur les listes à l'écran (choix de l'appareil, mêmes couleurs que les impressions). */
// une étiquette de produit : le texte est réduit jusqu'à tenir ; trop de données → signalée (data-lp-trop)
function LpEtiquette({ T, l, P, contour, onTrop }) {
  const ref = useRef(null); const p = l.p; const mm = (x) => `${x}mm`; const cle = JSON.stringify([l.v, T.champs.map((x) => x.id), P.largeur, P.hauteur]);
  useLayoutEffect(() => {
    const e = ref.current; if (!e) return; let k = 1; const pose = () => e.style.setProperty('--lp-k', String(k)); pose(); while (k > 0.42 && (e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1)) { k -= 0.04; pose(); }
    const trop = e.scrollHeight > e.clientHeight + 1 || e.scrollWidth > e.clientWidth + 1; e.dataset.lpTrop = trop ? 'oui' : 'non'; onTrop(l.id, trop);
  }, [cle]); // eslint-disable-line
  const s = Math.max(9, Math.min(30, P.hauteur * 0.62)); const C = l.teintes;
  return (<div ref={ref} className={cx('etq lp-etq', contour && 'etq-contour')} style={{ width: mm(P.largeur), height: mm(P.hauteur), padding: mm(P.pad), ...cpStyle(C) }} data-lp-etiquette={l.id}>
    <div className="lp-etq-t"><div className="lp-etq-nom" translate="no">{lpNom(p)}</div>{lpA(T, 'mention') ? <LpMention p={p} /> : null}<CpBandeau C={C} haut={5} />
      {(lpA(T, 'pictos') && (p.pictos || []).length) || (lpA(T, 'epi') && (p.epi || []).length) ? <div className="lp-signaux">{lpA(T, 'pictos') ? <LpPictos p={p} size={s} /> : null}{lpA(T, 'epi') ? <LpEpi p={p} size={s * 0.85} /> : null}</div> : null}<LpDetails T={T} l={l} /></div>
    {lpA(T, 'qr') ? <LpQr dom={T.domaine} p={p} /> : null}</div>);
}
function LpPlancheSheet({ T, r, set, fichier, onClose }) {
  const g = r.planche || { ...ETIQ_PERSO_DEFAUT, contour: false }; const P = etiqPersoMise(g); const [debut, setDebut] = useState(1); const [copies, setCopies] = useState('1'); const [trop, setTrop] = useState({}); const ref = useRef(null);
  const L = {}; T.groupes.forEach((x) => x.lignes.forEach((l) => { L[l.id] = L[l.id] || l; })); const pages = lpPlanchePages(Object.keys(L), g, debut, copies); const nT = Object.keys(L).filter((id) => trop[id]).length;
  const out = useReportOutput(ref, `${fichier}-etiquettes`, { format: 'etiq-a4', units: (root) => Array.from(root.querySelectorAll('.etq-page')).map((el) => ({ el, orientation: 'portrait', fit: 'page', format: 'A4', marge: 0, svgScale: 4 })) });
  const page = { paddingTop: `${P.margeHaut}mm`, paddingLeft: `${P.margeGauche}mm`, gridTemplateColumns: `repeat(${P.cols}, ${P.largeur}mm)`, gridTemplateRows: `repeat(${P.lignes}, ${P.hauteur}mm)`, columnGap: `${P.espH}mm`, rowGap: `${P.espV}mm` };
  return (<Sheet wide title="Planche d’étiquettes" sub="Étiquettes autocollantes : dimensions exactes de votre planche, à imprimer à 100 % (taille réelle)." onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><BoutonsSortie out={out} html={false} /></>}>
    <div className="no-print mb-4 space-y-3" data-lp-planche={P.parPage}><EtiqGabaritChamps perso={g} onChange={(v) => { set({ planche: { ...v, contour: !!g.contour } }); setDebut(1); }} contour={!!g.contour} onContour={(v) => set({ planche: { ...g, contour: v } })} />
      <div className="flex flex-wrap items-end gap-3"><Field label="Étiquettes par produit"><span style={{ display: 'inline-block', width: 90 }}><NI value={copies} onChange={setCopies} aria-label="Étiquettes par produit" /></span></Field>
        <Field label="Commencer à l’étiquette n°"><ListeSelect className="inp" style={{ width: 'auto' }} value={Math.min(debut, P.parPage)} onChange={(e) => setDebut(num(e.target.value))} aria-label="Première étiquette de la planche">{Array.from({ length: P.parPage }, (_, i) => <option key={i} value={i + 1}>{i + 1}</option>)}</ListeSelect></Field></div>
      {nT ? <span className="block" data-lp-planche-trop={nT}><Notice tone="warn" title={`${nT} étiquette(s) trop petite(s) pour tout contenir`}>Retirez des données de la liste, ou choisissez une étiquette plus grande.</Notice></span> : null}</div>
    <div className="etq-scroll"><div ref={ref} className="report etiquettes lp" data-format="etiq-a4">{pages.map((pg, i) => <div key={i} className="etq-page etq-page-perso" style={page}>{pg.map((id, k) => (id && L[id] ? <LpEtiquette key={k} T={T} l={L[id]} P={P} contour={g.contour} onTrop={(x, v) => setTrop((t) => (!!t[x] === v ? t : { ...t, [x]: v }))} /> : <div key={k} className={cx('etq etq-vide', g.contour && 'etq-contour')} />))}</div>)}</div></div>
    {lpA(T, 'qr') ? <QrAdresse className="mt-3" /> : null}
  </Sheet>);
}
/* ---------- couleurs des produits sur les listes à l'écran ---------- */
const cpEcranLire = (dom) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; return String((x.ecran || {})[dom] || ''); } catch (e) { return ''; } };
const cpEcranEcrire = (dom, v) => { try { const x = JSON.parse(localStorage.getItem(LP_PREF_CLE) || '{}') || {}; localStorage.setItem(LP_PREF_CLE, JSON.stringify({ ...x, ecran: { ...(x.ecran || {}), [dom]: v } })); } catch (e) { /* choix non gardé */ } };
// { choix (liste déroulante), pastille(p), legende } — P : produits affichés
function useCpEcran(dom, P) {
  const { db } = useApp(); const [param, setP] = useState(() => cpEcranLire(dom)); const X = useMemo(() => cpEcran(db, dom, param, P), [db, dom, param, P.map((p) => p.id).join()]); // eslint-disable-line
  const choix = <SI value={param} onChange={(v) => { setP(v || ''); cpEcranEcrire(dom, v || ''); }} placeholder="Couleurs : aucune" className="combo-filtre" options={cpParams(lpDomaine(dom)).filter((x) => x.id).map((x) => ({ value: x.id, label: x.label }))} aria-label="Couleurs de la liste" />;
  const pastille = (p) => { const C = X && X.par[p.id]; return C && C.length ? <span className="cp-ecran" data-cp-ecran={C.map((x) => x.id).join(' ')} title={C.map((x) => traduire(x.label)).filter(Boolean).join(', ') || undefined}>{C.slice(0, 5).map((x) => <span key={x.id} style={{ backgroundColor: x.couleur }} />)}</span> : null; };
  const legende = X && X.legende ? <div className="mb-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink2" data-cp-ecran-legende={param}>{X.legende.rev ? <span translate="no">{X.legende.rev}</span> : null}{X.legende.valeurs.map((v) => <span key={v.id} className="inline-flex items-center gap-1.5"><span className="cp-ecran"><span style={{ backgroundColor: v.couleur }} /></span><span>{v.label}</span></span>)}</div> : null;
  return { choix: <span data-cp-ecran-choix={param}>{choix}</span>, pastille, legende };
}
