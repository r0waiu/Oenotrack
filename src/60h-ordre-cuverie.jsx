/* ============ CUVERIE — ORDRE D'AFFICHAGE DES SITES, DES CONTENANTS ET DES ZONES (0.62.0-alpha.1) ============
   Fiche « ⇅ Ordre d'affichage » ouverte depuis la barre des sites ou les vues Cartes / Liste : trois onglets (sites, contenants d'un site,
   zones d'un site). Liste réordonnable au glisser-déposer, par les boutons ↑ ↓ ou au clavier (Alt + ↑ / ↓) ; brouillon enregistré en une
   fois (« Enregistrer l'ordre »). Moteur : 31-crud (sitesOrdonner, contenantsOrdonner, siteContTriSet, zonesOrdonner, contenantsTries). */

// liste réordonnable : items [{ id, label, sub }] → onChange(ids)
function OrdreListe({ items, onChange, nom }) {
  const [glisse, setGlisse] = useState(null); const [sur, setSur] = useState(null); const refs = useRef({});
  const ids = items.map((x) => x.id);
  const deplacer = (id, delta, vers) => { const nv = ordreDeplacer(ids, id, delta, vers); onChange(nv); setTimeout(() => { const b = refs.current[id]; if (b) b.focus(); }, 0); };
  if (!items.length) return <Empty>Rien à ordonner ici.</Empty>;
  return (<ol className="ordre-liste grid gap-1" aria-label={nom} data-ordre-liste="">{items.map((x, i) => (
    <li key={x.id} className={cx('ordre-item flex min-w-0 items-center gap-2 rounded-md border border-line px-2 py-1', glisse === x.id && 'glisse', sur === x.id && glisse !== x.id && 'sur')} data-ordre-item={x.id}
      draggable onDragStart={(e) => { setGlisse(x.id); try { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.id); } catch (er) { /* ignoré */ } }}
      onDragOver={(e) => { if (!glisse) return; e.preventDefault(); setSur(x.id); }} onDragLeave={() => setSur((s) => (s === x.id ? null : s))}
      onDrop={(e) => { e.preventDefault(); if (glisse && glisse !== x.id) deplacer(glisse, 0, i); setGlisse(null); setSur(null); }} onDragEnd={() => { setGlisse(null); setSur(null); }}>
      <span className="ordre-poignee text-ink2" aria-hidden="true">⠿</span><span className="num text-ink2" aria-hidden="true">{i + 1}</span>
      <button type="button" ref={(b) => { refs.current[x.id] = b; }} className="ordre-nom min-w-0 flex-1 text-left" onKeyDown={(e) => { if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) { e.preventDefault(); deplacer(x.id, e.key === 'ArrowUp' ? -1 : 1); } }} aria-label={`${x.label}, position ${i + 1} sur ${items.length} (Alt + flèches pour déplacer)`}>
        <b translate="no" className="break-words">{x.label}</b>{x.sub ? <span className="ml-2 text-xs text-ink2">{x.sub}</span> : null}</button>
      <Btn size="sm" kind="ghost" disabled={i === 0} onClick={() => deplacer(x.id, -1)} aria-label={`Monter ${x.label}`} data-ordre-monter={x.id}>↑</Btn>
      <Btn size="sm" kind="ghost" disabled={i === items.length - 1} onClick={() => deplacer(x.id, 1)} aria-label={`Descendre ${x.label}`} data-ordre-descendre={x.id}>↓</Btn>
    </li>))}</ol>);
}

function OrdreCuverieSheet({ vue: vue0, siteId: site0, onClose }) {
  const { db, R } = useApp(); const actF = useActFiche();
  const [vue, setVue] = useState(vue0 || 'sites');
  const [siteId, setSiteId] = useState(site0 && site0 !== 'all' && db.sites.some((s) => s.id === site0) ? site0 : (db.sites[0] || {}).id);
  const site = db.sites.find((s) => s.id === siteId) || db.sites[0] || { zones: [] };
  const [sites, setSites] = useState(() => db.sites.map((s) => s.id));
  const contsSite = useMemo(() => contenantsTries(db, db.contenants.filter((c) => c && c.siteId === site.id && !c.compDe)), [db, site.id]);
  const [conts, setConts] = useState(null); const [tri, setTri] = useState(null); const [zones, setZones] = useState(null);
  useEffect(() => { setConts(null); setTri(null); setZones(null); }, [siteId]);
  const ordreC = conts || contsSite.map((c) => c.id); const triC = tri || siteContTri(db, site.id); const ordreZ = zones || (site.zones || []).map((z) => z.id);
  const sitesChange = sites.join() !== db.sites.map((s) => s.id).join();
  const contsChange = triC !== siteContTri(db, site.id) || (triC === 'manuel' && conts !== null && conts.join() !== contsSite.map((c) => c.id).join());
  const zonesChange = zones !== null && zones.join() !== (site.zones || []).map((z) => z.id).join();
  const change = vue === 'sites' ? sitesChange : vue === 'contenants' ? contsChange : zonesChange;
  const enregistrer = () => {
    if (vue === 'sites') return actF((d) => sitesOrdonner(d, sites), 'Ordre des sites enregistré.');
    if (vue === 'contenants') return actF((d) => (triC === 'manuel' ? contenantsOrdonner(d, site.id, ordreC) : siteContTriSet(d, site.id, 'nom')), triC === 'manuel' ? 'Ordre des contenants enregistré.' : 'Contenants rangés par nom.');
    return actF((d) => zonesOrdonner(d, site.id, ordreZ), 'Ordre des zones enregistré.');
  };
  const parId = (L) => new Map(L.map((x) => [x.id, x]));
  const S = parId(db.sites); const C = parId(db.contenants); const Z = parId(site.zones || []);
  const choixSite = db.sites.length > 1 ? <Field label="Site"><ListeSelect className="inp w-full" style={{ minWidth: 0 }} value={site.id} onChange={(e) => setSiteId(e.target.value)} aria-label="Site à ordonner" data-ordre-site="">{db.sites.map((s) => <option key={s.id} value={s.id} translate="no">{s.nom}</option>)}</ListeSelect></Field> : null;
  return (<Sheet title="⇅ Ordre d’affichage" sub="Sites de cuverie, contenants et zones du plan" onClose={onClose}
    footer={<><Btn onClick={onClose}>Fermer</Btn><Btn kind="primary" disabled={!change} onClick={() => { const r = enregistrer(); if (r && r.ok) { setConts(null); setZones(null); setTri(null); } }} data-ordre-enregistrer="">Enregistrer l’ordre</Btn></>}>
    <div className="grid min-w-0 gap-3" data-ordre-cuverie="">
      <SubNav value={vue} onChange={setVue} items={[{ id: 'sites', label: 'Sites' }, { id: 'contenants', label: 'Contenants' }, { id: 'zones', label: 'Zones du plan' }]} />
      <p className="help">Glissez une ligne, ou utilisez ↑ ↓ (au clavier : Alt + flèches), puis « Enregistrer l’ordre ».</p>
      {vue === 'sites' ? <OrdreListe nom="Ordre des sites" items={sites.map((id) => S.get(id)).filter(Boolean).map((s) => ({ id: s.id, label: s.nom, sub: `${db.contenants.filter((c) => c.siteId === s.id && c.statut !== 'archive').length} contenants` }))} onChange={setSites} /> : null}
      {vue === 'contenants' ? <>{choixSite}
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Tri des contenants" data-ordre-tri="">
          {[['nom', 'Par nom (alphabétique)'], ['manuel', 'Ordre choisi']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={triC === k} className={cx('btn btn-sm', triC === k && 'btn-primary')} onClick={() => setTri(k)} data-ordre-tri-choix={k}>{l}</button>)}</div>
        {triC === 'manuel' ? <OrdreListe nom="Ordre des contenants" items={ordreC.map((id) => C.get(id)).filter(Boolean).map((c) => ({ id: c.id, label: c.nom, sub: `${lbl(db, 'typesContenant', c.type)} · ${fmtL(c.volMax)}${c.statut === 'archive' ? ' · archivé' : ''}${(R.contVol[c.id] || 0) > 0 ? ` · ${fmtL(R.contVol[c.id])} en cuve` : ''}` }))} onChange={setConts} />
          : <p className="help">Les contenants de ce site s’affichent par ordre alphabétique (cuves numérotées dans l’ordre des nombres) dans les vues Cartes et Liste et dans les listes de choix.</p>}
        <p className="help">L’ordre sert aux vues Cartes et Liste et aux listes de choix ; le plan de cave garde les positions dessinées.</p></> : null}
      {vue === 'zones' ? <>{choixSite}
        <p className="help">La première zone est dessinée au fond, la dernière au premier plan (utile quand des zones se chevauchent).</p>
        <OrdreListe nom="Ordre des zones" items={ordreZ.map((id) => Z.get(id)).filter(Boolean).map((z) => ({ id: z.id, label: z.label || 'Zone sans nom', sub: '' }))} onChange={setZones} /></> : null}
    </div>
  </Sheet>);
}
