/* ============ ONGLET 1 : CUVERIE & LOTS (sites · plan de cave modifiable · clic droit · lots) ============
   0.48.0-alpha.1 : bouton « ⋯ » sur chaque contenant du plan et sur les lignes de lots, touche Menu, états vides (cuverie vide ≠ filtre sans résultat),
   tuile « Capacités dépassées » → filtre des contenants en dépassement */
function ContForm({ id, onClose, siteId, onCree }) { // onCree (0.198.0-alpha.1, audit E-m7) : contenant créé depuis une réception
  const { db, act, setTab, uid, secu } = useApp();
  const peutBareme = !secu || estAdmin(db, uid) || niveauModule(db, uid, 'params') === 'ecriture'; // identifiants activés : les barèmes relèvent des Paramètres
  const c = id ? db.contenants.find((x) => x.id === id) : null;
  const [f, set, setF] = useDraft({ compartiments: compDraft(db, c), nom: c ? c.nom : '', type: c ? c.type : (db.lists.typesContenant[0] || {}).id, matiere: c ? c.matiere : (db.lists.matieres[0] || {}).id, annee: c && c.annee ? String(c.annee) : '', volMax: c ? String(c.volMax) : '', statut: c ? c.statut : 'actif', notes: c ? c.notes : '', fabricant: c ? c.fabricant || '' : '', siteId: c ? c.siteId : (siteId && siteId !== 'all' ? siteId : (db.sites[0] || {}).id), zoneId: c ? c.zoneId || '' : '', fut: futDraft(c), horsPlan: !!(c && c.horsPlan === true) }); // 0.72.0-alpha.1 : zone, fût
  const dup = f.nom.trim() && nameTaken(db.contenants, f.nom, id);
  const cadreDuComp = c ? compParent(db, c) : null; const avecComps = (f.compartiments || []).length > 0; // 0.144.0-alpha.1
  const forme = typeFormeDe(db.lists.typesContenant.find((x) => x.id === f.type));
  const mat = db.lists.matieres.find((x) => x.id === f.matiere) || { couleur: '#B9C4CC', finition: 'lisse' };
  // barème de jaugeage importé dans la fiche (0.22.0-alpha.1) : nom, capacité, fabricant (et matière à la création) repris du cahier s'ils sont vides ;
  // une valeur reprise suit le tableau choisi (cahier de plusieurs réservoirs) tant qu'elle n'a pas été modifiée à la main
  const [bar, setBar] = useState(null); const [repris, setRepris] = useState([]); const fRef = useRef(f); fRef.current = f;
  const init = useRef(f); const auto = useRef({});
  const reprise = (b) => {
    const x = fRef.current; const m = b.meta || {}; const n = { ...x }; const L = [];
    const libre = (k) => { const v = String(x[k] == null ? '' : x[k]).trim(); return !v || (k === 'volMax' && !(num(x[k]) > 0)) || x[k] === auto.current[k] || (k === 'matiere' && x[k] === init.current[k]); };
    const prendre = (k, v, nom) => { if (!v || !libre(k)) return; n[k] = v; auto.current[k] = v; L.push(nom); };
    prendre('nom', String((b.reservoir != null ? b.reservoir : b.nom) || '').trim().slice(0, 60), 'nom'); // fichier de barèmes Œnotrack : son nom
    const cap = baremeCapacite(b); prendre('volMax', cap > 0 ? String(cap) : '', 'capacité');
    prendre('fabricant', m.constructeur && m.constructeur !== '-' ? String(m.constructeur).trim() : '', 'fabricant');
    if (!id) { const mt = matierePourBareme(db, m.materiau); prendre('matiere', mt ? mt.id : '', 'matière'); }
    setF(n); setRepris(L);
  };
  const avecB = !!(bar && bar.phase === 'pret'); const capB = avecB ? baremeCapacite(bar.baremes[bar.i]) : 0;
  const enCours = useRef(false); // double clic sur « Enregistrer » pendant le rangement du document : un seul enregistrement
  const save = async () => {
    if (enCours.current) return; enCours.current = true;
    try {
      let doc = null; // document d'origine rangé dans ce navigateur avec le barème
      if (avecB && bar.garderDoc && bar.fichier && bar.fichier.size <= DOC_MAX) { const did = newDocId(); try { await docPut(did, bar.fichier); doc = { id: did, nom: bar.fichier.name, mime: bar.fichier.type, taille: bar.fichier.size }; } catch (e) { doc = null; } }
      const bois = contEstBois(db, f); const spec = { ...f, fut: bois ? f.fut : undefined, compartiments: (f.compartiments || []).map((x) => ({ id: x.id, nom: x.nom, volMax: x.volMax })) }; // 0.144.0-alpha.1 : compartiments // contenant qui n'est pas en bois : caractéristiques de fût gardées telles quelles
      const r = act((d) => { const rc = contSave(d, spec, id); if (!rc.ok) return rc; if (avecB) { const rb = contBaremeEnregistrer(d, bar, rc.id, doc); if (!rb.ok) return rb; } return okr({ id: rc.id }); }, `${id ? 'Contenant modifié' : 'Contenant créé'}${avecB ? ', barème de jaugeage enregistré' : ''}.`);
      if (r.ok) { if (onCree && r.id && !avecComps) onCree(r.id); onClose(); } else if (doc) docDel(doc.id).catch(() => null);
    } finally { enCours.current = false; }
  };
  return (
    <FormSheet title={id ? `Modifier ${c.nom}` : 'Nouveau contenant'} sub="Cuve, fût, foudre, jarre, amphore, œuf, bombonne…" onClose={onClose} onSave={save}>
      <div className="flex items-start gap-4">
        <div className="shrink-0 rounded-md border border-line bg-surface2 p-2"><ContainerSVG forme={forme} matColor={mat.couleur} finition={mat.finition} bands={[{ frac: 0.55, color: cepageColor(db, 'chard') }]} width={78} /></div>
        <div className="min-w-0 flex-1 space-y-3">
          <Field label="Nom (unique)" help={dup ? '⚠ Ce nom est déjà utilisé : il doit être unique.' : ''}><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="ex. Cuve 12" autoFocus /></Field>
          <G><Field label="Type (forme du dessin)"><SI value={f.type} onChange={(v) => set('type', v)} options={opts(db, 'typesContenant')} /></Field><Field label="Matière (couleur, finition)"><SI value={f.matiere} onChange={(v) => set('matiere', v)} options={opts(db, 'matieres')} /></Field></G>
        </div>
      </div>
      <div className="help">Le dessin suit le type et la matière. Ajoutez vos propres types et matières, ou changez leurs couleurs, dans <button type="button" className="linkish" onClick={() => { onClose(); setTab('params', 'contenants'); }}>Paramètres › Contenants &amp; couleurs</button>.</div>
      {cadreDuComp ? <Notice tone="info">{`Compartiment de « ${cadreDuComp.nom} » : son site et sa zone suivent ceux du contenant.`}</Notice> : null}
      <G>{cadreDuComp ? <div /> : <Field label="Site de cuverie"><SI value={f.siteId} onChange={(v) => setF((x) => ({ ...x, siteId: v, zoneId: '' }))} options={db.sites.map((s) => ({ value: s.id, label: s.nom }))} aria-label="Site de cuverie" data-cont-site="" /></Field>}{avecComps ? <Field label="Capacité (hL)"><div className="inp num bg-surface2" data-cont-cap-somme="">{`${fmtHL(sum(f.compartiments, (x) => (num(x.volMax) > 0 ? num(x.volMax) : 0)))} hL · somme des compartiments`}</div></Field> : <Field label="Capacité (hL)"><VI value={f.volMax} onChange={(v) => set('volMax', v)} placeholder="ex. 40" /></Field>}</G>
      {compPossible(db, f.type) && !cadreDuComp ? <CompartimentsChamps f={f} setF={setF} c={c} /> : null}
      {!cadreDuComp && (siteDe(db, f.siteId) || {}).zones && siteDe(db, f.siteId).zones.length ? <G><ZoneChoix siteId={f.siteId} value={f.zoneId} onChange={(v) => set('zoneId', v)} actuelle={c && c.siteId === f.siteId ? contZoneId(db, c) : ''} /><div /></G> : null}
      <G><Field label={contEstBois(db, f) ? 'Tonnelier' : 'Fabricant'}><ComboLibre value={f.fabricant} onChange={(v) => set('fabricant', v)} options={fabricantsConnus(db)} placeholder={contEstBois(db, f) ? 'ex. nom de la tonnellerie' : 'ex. nom du constructeur'} aria-label={contEstBois(db, f) ? 'Tonnelier' : 'Fabricant'} /></Field><Field label="Année de fabrication"><NI value={f.annee} onChange={(v) => set('annee', v)} placeholder="ex. 2019" /></Field></G>
      {contEstBois(db, f) ? <FutChamps v={f.fut} onChange={(p) => setF((x) => ({ ...x, fut: { ...x.fut, ...p } }))} /> : null}
      <G><Field label="Statut"><SI value={f.statut} onChange={(v) => set('statut', v)} options={[{ value: 'actif', label: 'Actif' }, { value: 'archive', label: 'Archivé' }]} /></Field><div /></G>
      <div data-cont-hors-plan=""><Check checked={f.horsPlan === true} onChange={(v) => set('horsPlan', v)} label="Masquer ce contenant du plan de cave (il reste dans les cartes et la liste)" /></div>
      {id && c.siteId !== f.siteId ? <Notice tone="info">Le contenant sera placé automatiquement sur le plan du nouveau site (vous pourrez le déplacer ensuite).</Notice> : null}
      {avecComps ? <p className="help" data-comp-bareme="">Barème de jaugeage : chaque compartiment a le sien, à régler dans sa fiche une fois le contenant enregistré.</p> : <Group label="📏 Barème de jaugeage (facultatif)">
        <ContBareme contId={id} nomCont={f.nom} val={bar} onVal={(v) => { setBar(v); if (!v || v.phase !== 'pret') setRepris([]); }} onReprise={reprise} lecture={!peutBareme} />
        {avecB && repris.length ? <p className="help mt-1" data-cont-repris="">Repris du cahier : {repris.map((x, i) => <span key={x}>{i ? ', ' : ''}<span>{x}</span></span>)} — vérifiez-les ci-dessus.</p> : null}
        {avecB && capB > 0 && num(f.volMax) > 0 && Math.abs(capB - num(f.volMax)) / capB > 0.03 ? <div className="mt-2"><Notice tone="info">Capacité d’après le barème : <b className="num">{fmtHL(capB)} hL</b> (fiche : {fmtHL(num(f.volMax))} hL). <Btn size="sm" onClick={() => set('volMax', String(capB))}>Utiliser la capacité du barème</Btn></Notice></div> : null}
      </Group>}
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
    </FormSheet>
  );
}

/* ---------- plan de cave : positions réelles, déverrouillage → glisser-déposer → verrouillage ---------- */
function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const upd = () => setW(el.clientWidth); upd();
    if (typeof ResizeObserver === 'undefined') { window.addEventListener('resize', upd); return () => window.removeEventListener('resize', upd); }
    const ro = new ResizeObserver(upd); ro.observe(el); return () => ro.disconnect();
  }, []);
  return w;
}
// 0.74.0-alpha.4 : défilement chaîné du plan — arrivé en haut ou en bas du plan, la suite du mouvement de la molette fait défiler la page
// (ou la fiche qui le contient) dans le même sens, sans attendre un nouveau geste ; au toucher, le navigateur chaîne de lui-même
// (overscroll-behavior-y: auto de .planwrap, le défilement horizontal reste retenu pour ne pas déclencher « page précédente »)
function defilementParent(el) {
  for (let p = el && el.parentElement; p && p !== document.body && p !== document.documentElement; p = p.parentElement) {
    let oy = ''; try { oy = getComputedStyle(p).overflowY; } catch (e) { oy = ''; }
    if (/(auto|scroll|overlay)/.test(oy) && p.scrollHeight > p.clientHeight + 1) return p;
  }
  return document.scrollingElement || document.documentElement;
}
function defilementChainer(e, el) {
  if (!el || e.ctrlKey || e.defaultPrevented) return; // Ctrl + molette : zoom du navigateur
  const dy = defilementPixels(e.deltaY, e.deltaMode, el.clientHeight); if (!dy || Math.abs(e.deltaX) > Math.abs(dy)) return;
  const max = el.scrollHeight - el.clientHeight; if (max <= 0) return; // aucun défilement vertical propre : la page défile déjà
  const { interne, externe } = defilementPartage(el.scrollTop, max, dy); if (!externe) return; // le plan prend tout : défilement normal
  e.preventDefault(); if (interne) el.scrollTop += interne;
  const par = defilementParent(el); if (par && par.scrollBy) par.scrollBy(0, externe); else window.scrollBy(0, externe);
}
function useDefilementChaine(ref) {
  useEffect(() => {
    const el = ref.current; if (!el) return undefined;
    const h = (e) => defilementChainer(e, el); el.addEventListener('wheel', h, { passive: false });
    return () => el.removeEventListener('wheel', h);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
}
// 0.58.0-alpha.2 : vue de la cuverie retenue sur cet appareil (« plan » ou « cartes ») ; sans choix : cartes au téléphone, plan ailleurs
const CUVERIE_VUE_KEY = 'oenotrack-cuverie-vue';
const cuverieVueLue = () => { try { const v = window.localStorage.getItem(CUVERIE_VUE_KEY); return v === 'plan' || v === 'cartes' ? v : ''; } catch (e) { return ''; } };
const cuverieVueGarder = (v) => { if (v !== 'plan' && v !== 'cartes') return; try { window.localStorage.setItem(CUVERIE_VUE_KEY, v); } catch (e) { /* ignoré */ } };
const cuverieVueDefaut = () => { const v = cuverieVueLue(); if (v) return v; try { return window.matchMedia && window.matchMedia(TEL_MQ).matches ? 'cartes' : 'plan'; } catch (e) { return 'plan'; } };
const lotsOfCont = (R, id) => contParts(R, id).sort((a, b) => (a.since < b.since ? -1 : 1));
// 0.106.0-alpha.1 : ton de la pastille de suivi d'un contenant (contour coloré du plan et des cartes)
const suiviTon = (suivi, cid) => { const x = suivi && suivi.theme ? suivi.par[cid] : null; if (!x) return undefined; const k = suivi.classes.find((c) => c.id === x.cls); return (k && k.tone) || 'neutre'; };
const lotsShort = (R, id) => { const ps = lotsOfCont(R, id); return ps.length ? `${(R.lots[ps[0].lotId] || {}).code}${ps.length > 1 ? ` +${ps.length - 1}` : ''}` : ''; };

// 0.72.0-alpha.1 : zones = celles à afficher (filtre par zone), encadrés automatiques autour de leurs contenants (zoneCadre), zone glissée
// → mode manuel et contenants emmenés (zoneDeplacer), redimensionnée → mode manuel ; contenant déposé → contDeposer (zone d'arrivée) ;
// recadré sur la sélection quand un filtre est actif (plan verrouillé)
function PlanView({ site, conts, edit, onOpen, onMenu, onZone, sel, zones: zonesVues, recadrer, suivi, onFond }) {
  const { db, R, act } = useApp();
  const wrapRef = useRef(null); const wrapW = useWidth(wrapRef); useDefilementChaine(wrapRef);
  const [zoom, setZoom] = useState(null); const [ghost, setGhost] = useState(null);
  const dragRef = useRef(null); const gRef = useRef(null); const lp = useRef(null); const suppress = useRef(0);
  const zones = (zonesVues || site.zones || []).filter(Boolean);
  const items = conts.map((c) => ({ c, t: tileSize(db, c) }));
  const cad = useMemo(() => compCadres(db), [db]); // 0.144.0-alpha.1 : contenants à compartiments
  const zMembres = useMemo(() => (ghost && ghost.kind === 'z' && ghost.move ? new Set(zoneMembres(db, site.id, ghost.id).map((c) => c.id)) : null), [db, site.id, ghost && ghost.kind, ghost && ghost.id, ghost && ghost.move]);
  const posOf = (c) => (ghost && ghost.kind === 'c' && ghost.id === c.id ? ghost : zMembres && zMembres.has(c.id) ? { x: (c.x || 0) + ghost.x - ghost.x0, y: (c.y || 0) + ghost.y - ghost.y0 } : { x: c.x || 0, y: c.y || 0 });
  const cadreDe = (zn) => (ghost && ghost.kind === 'z' && ghost.id === zn.id ? ghost : zoneCadre(db, site.id, zn, posOf));
  let maxR = 0, maxB = 0, minX = Infinity, minY = Infinity;
  items.forEach((it) => { const p = posOf(it.c); maxR = Math.max(maxR, p.x + it.t.w); maxB = Math.max(maxB, p.y + it.t.h); minX = Math.min(minX, p.x); minY = Math.min(minY, p.y); });
  const cadres = zones.map((zn) => ({ zn, g: cadreDe(zn) }));
  cadres.forEach(({ g }) => { maxR = Math.max(maxR, g.x + g.w); maxB = Math.max(maxB, g.y + g.h); minX = Math.min(minX, g.x); minY = Math.min(minY, g.y); });
  const pf = planCuverieDe(db, site.id); const fv = !recadrer && planCuverieVisible(pf); const kf = fv ? (ghost && ghost.kind === 'f' ? { ...planCuverieCadre(pf), x: ghost.x, y: ghost.y, w: ghost.w, h: ghost.w / planRatio(pf) } : planCuverieCadre(pf)) : null; if (kf) { maxR = Math.max(maxR, kf.x + kf.w); maxB = Math.max(maxB, kf.y + kf.h); minX = Math.min(minX, kf.x); minY = Math.min(minY, kf.y); } // 0.164.0-alpha.1 : fond du plan (murs, textes)
  const off = recadrer && !edit && Number.isFinite(minX) ? { x: Math.max(0, minX - 14), y: Math.max(0, minY - 14) } : { x: 0, y: 0 };
  const planW = Math.max(edit ? PLAN_W : 420, maxR - off.x + (edit ? 200 : 28)); const planH = Math.max(edit ? 460 : 160, maxB - off.y + (edit ? 200 : 20));
  const fit = wrapW ? clamp((wrapW - 2) / planW, 0.42, 1) : 1; const z = zoom == null ? fit : zoom;
  const cancelLP = () => { if (lp.current) { clearTimeout(lp.current.t); lp.current = null; } };
  // clavier (touche Menu, Maj+F10) et bouton « ⋯ » : toujours ouverts ; le délai n'écarte que le doublon appui long → clic droit du navigateur
  const openMenuAt = (id, x, y, force) => { if (!force && Date.now() < suppress.current) return; suppress.current = Date.now() + 800; cancelLP(); onMenu(id, x, y); };

  const down = (e, kind, id, o) => {
    if (e.button != null && e.button !== 0) return;
    if (!edit) { if (kind === 'c' && e.pointerType === 'touch') { cancelLP(); const x = e.clientX, y = e.clientY; lp.current = { x, y, t: setTimeout(() => { lp.current = null; openMenuAt(id, x, y); }, 520) }; } return; }
    e.stopPropagation(); try { e.currentTarget.setPointerCapture(e.pointerId); } catch (er) { /* ignoré */ }
    dragRef.current = { kind, id, sx: e.clientX, sy: e.clientY, ...o, moved: false };
  };
  const move = (e) => {
    if (lp.current && Math.hypot(e.clientX - lp.current.x, e.clientY - lp.current.y) > 10) cancelLP();
    const d = dragRef.current; if (!d) return;
    const dx = (e.clientX - d.sx) / z, dy = (e.clientY - d.sy) / z;
    if (!d.moved && Math.abs(dx) + Math.abs(dy) < 4) return; d.moved = true;
    const g = d.kind === 'fr' ? { kind: 'f', id: d.id, x: d.x0, y: d.y0, w: Math.max(PLAN_CUV_W_MIN, d.w0 + dx) } : d.kind === 'zr' ? { kind: 'z', id: d.id, x: d.x0, y: d.y0, w: Math.max(60, d.w0 + dx), h: Math.max(40, d.h0 + dy) } : { kind: d.kind, id: d.id, x: Math.max(0, d.x0 + dx), y: Math.max(0, d.y0 + dy), w: d.w0, h: d.h0, x0: d.x0, y0: d.y0, move: d.kind === 'z' };
    gRef.current = g; setGhost(g);
  };
  const up = () => {
    cancelLP(); const d = dragRef.current; dragRef.current = null; const g = gRef.current; gRef.current = null; setGhost(null);
    if (!d) return;
    if (d.kind === 'f' || d.kind === 'fr') { if (d.moved) act((x) => planCuverieSave(x, site.id, { x: g.x, y: g.y, w: g.w })); else if (onFond) onFond(site.id); return; }
    if (!d.moved) { if (d.kind === 'c') onOpen(d.id); else if (d.kind === 'z') onZone(d.id); return; }
    if (d.kind === 'c') act((x) => contDeposer(x, d.id, g.x, g.y));
    else if (d.kind === 'zr') act((x) => zoneRedimensionner(x, site.id, d.id, g.w, g.h));
    else act((x) => zoneDeplacer(x, site.id, d.id, g.x, g.y));
  };
  const key = (e, c) => {
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(c.id); }
    else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); const r = e.currentTarget.getBoundingClientRect(); openMenuAt(c.id, r.left + r.width / 2, r.top + r.height / 2, true); }
    else if (edit && e.key.startsWith('Arrow')) { e.preventDefault(); const dx = e.key === 'ArrowLeft' ? -GRID : e.key === 'ArrowRight' ? GRID : 0; const dy = e.key === 'ArrowUp' ? -GRID : e.key === 'ArrowDown' ? GRID : 0; act((x) => contDeposer(x, c.id, (c.x || 0) + dx, (c.y || 0) + dy)); }
  };

  return (
    <div>
      <div className="mb-1 flex flex-wrap items-center gap-1 no-print">
        <span className="text-xs text-ink2">Zoom</span>
        <Btn size="sm" onClick={() => setZoom(clamp(+(z - 0.1).toFixed(2), 0.3, 1.6))} aria-label="Zoom arrière">−</Btn><span className="num w-12 text-center text-xs">{Math.round(z * 100)} %</span><Btn size="sm" onClick={() => setZoom(clamp(+(z + 0.1).toFixed(2), 0.3, 1.6))} aria-label="Zoom avant">+</Btn><Btn size="sm" onClick={() => setZoom(null)}>Ajuster</Btn>
      </div>
      <div className="planwrap" ref={wrapRef} aria-label={`Plan de cave — ${site.nom}`}>
        <div style={{ width: planW * z, height: planH * z, position: 'relative' }}>
          <div className={cx('plan', edit ? 'unlocked' : 'locked', items.length > 60 && 'grand')} style={{ '--plan-z': z, width: planW, height: planH, transform: `scale(${z})`, transformOrigin: '0 0', position: 'absolute', left: 0, top: 0 }}>
            {kf ? <><svg className="plan-fond" width={kf.w} height={kf.h} viewBox={`0 0 ${kf.w} ${kf.h}`} style={{ position: 'absolute', left: kf.x - off.x, top: kf.y - off.y, pointerEvents: 'none', zIndex: 0 }} aria-hidden="true"><PlanCuverieFond p={pf} cadre={{ x: 0, y: 0, w: kf.w, h: kf.h }} /></svg>
              {edit ? <><span className="plan-fond-prise" style={{ left: kf.x - off.x, top: kf.y - off.y }} onPointerDown={(e) => down(e, 'f', pf.id, { x0: kf.x, y0: kf.y, w0: kf.w, h0: kf.h })} onPointerMove={move} onPointerUp={up} onPointerCancel={up} title="Glisser pour déplacer le fond ; toucher pour le modifier" data-cuverie-fond-prise="">🗺 <span>Fond</span></span><span className="rz plan-fond-coin" style={{ left: kf.x - off.x + kf.w - 12, top: kf.y - off.y + kf.h - 12 }} onPointerDown={(e) => down(e, 'fr', pf.id, { x0: kf.x, y0: kf.y, w0: kf.w, h0: kf.h })} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Agrandir ou réduire le fond du plan" data-cuverie-fond-coin="" /></> : null}</> : null}
            {cadres.map(({ zn, g }) => {
              const auto = zoneAuto(zn); const k0 = zoneCadre(db, site.id, zn);
              return (
                <div key={zn.id} className="pzone" data-zone={zn.id} data-zone-mode={auto ? 'auto' : 'manuel'} style={{ left: g.x - off.x, top: g.y - off.y, width: g.w, height: g.h, color: zn.couleur, borderColor: zn.couleur, background: `color-mix(in srgb, ${zn.couleur} 7%, transparent)`, zIndex: 0 }}
                  onPointerDown={(e) => down(e, 'z', zn.id, { x0: k0.x, y0: k0.y, w0: k0.w, h0: k0.h })} onPointerMove={move} onPointerUp={up} onPointerCancel={up} title={edit ? (auto ? 'Zone ajustée à ses contenants · glisser pour la déplacer avec eux · toucher pour modifier' : 'Zone réglée à la main · glisser pour la déplacer avec ses contenants · toucher pour modifier') : undefined}>
                  <span translate="no">{zn.label}</span>{edit && !auto ? <span className="pzone-mode" aria-hidden="true"> ✎</span> : null}
                  {edit ? <span className="rz" onPointerDown={(e) => down(e, 'zr', zn.id, { x0: k0.x, y0: k0.y, w0: k0.w, h0: k0.h })} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label="Redimensionner la zone" /> : null}
                </div>
              );
            })}
            {items.map(({ c, t }) => {
              const p = posOf(c); const estCadre = cad.has(c.id); const vol = estCadre ? compVolCadre(db, R, c) : R.contVol[c.id] || 0;
              return (
                <div key={c.id} role="button" tabIndex={0} aria-pressed={sel ? sel.includes(c.id) : undefined} className={cx('pitem', ghost && ghost.kind === 'c' && ghost.id === c.id && 'drag', c.statut === 'archive' && 'estompe', sel && sel.includes(c.id) && 'is-sel')} data-suivi-ton={suiviTon(suivi, c.id)} style={{ left: p.x - off.x, top: p.y - off.y, width: t.w, height: t.h, zIndex: ghost && ghost.id === c.id ? 30 : 1 }}
                  aria-label={`${c.nom}, ${fmtHL(vol)} hectolitres sur ${fmtHL(c.volMax)}. Touche Menu, clic droit ou appui long pour les opérations.`}
                  onPointerDown={(e) => down(e, 'c', c.id, { x0: c.x || 0, y0: c.y || 0, w0: t.w, h0: t.h })} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
                  onClick={edit ? undefined : () => { if (Date.now() < suppress.current) return; onOpen(c.id); }}
                  onContextMenu={(e) => { e.preventDefault(); openMenuAt(c.id, e.clientX, e.clientY); }} onKeyDown={(e) => key(e, c)}>
                  {!edit ? <button type="button" className="dots pdots no-print" aria-label={`Opérations sur ${c.nom}`} title="Opérations (ou clic droit)" data-plan-menu={c.id}
                    onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') e.stopPropagation(); }} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenuAt(c.id, r.right - 8, r.bottom + 4, true); }}>⋯</button> : null}
                  {!edit ? <SuiviPastille suivi={suivi} contId={c.id} plan /> : null}
                  {estCadre ? <div style={{ position: 'relative', width: t.sw }} data-plan-cadre={c.id}><ContainerGlyph db={db} R={R} c={c} width={t.sw} />{!edit ? <CadreZones db={db} R={R} c={c} width={t.sw} onOpen={onOpen} onMenu={(id, x, y) => openMenuAt(id, x, y, true)} sel={sel} suivi={suivi} /> : null}</div> : <ContainerGlyph db={db} R={R} c={c} width={t.sw} />}
                  <div className="pname" title={c.nom}>{c.nom}</div>
                  <div className="psub num">{fmtHL(vol)} / {fmtL(c.volMax)}</div>
                  <div className="psub">{estCadre ? `${compDe(db, c.id).length} compartiments` : vol > 0 ? lotsShort(R, c.id) : (R.contLiq || {})[c.id] ? <span data-plan-liqueur={c.id}>{`Liqueur ${R.contLiq[c.id].code}`}</span> : 'vide'}</div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}

// légende du plan : contour, couleur de l'intérieur et motif ; seulement les valeurs présentes en cuve (sauf revendication / classement)
const lotsEnCuve_ = (R) => uniq(Object.values(R.portions).filter((p) => p.vol > 0.5).map((p) => p.lotId));
function PlanLegend() {
  const { db, R, setTab } = useApp(); const ap = db.apparence; const mc = ap.contourMode || 'qualif'; const mi = ap.interieurMode || 'cepage'; const mm = ap.interieurMotif || '';
  const lots = lotsEnCuve_(R);
  const contour = mc === 'aucun' ? [] : mc === 'qualif' ? QUALIFS.map((q) => q.id) : mc === 'echelle' ? [...ECHELLES].reverse().map((e) => e.id) : valeursPresentes(db, R, lots, mc, true);
  const cLabel = (v) => (mc === 'qualif' ? qDef(v).code : mc === 'echelle' ? (eDef(v) || {}).un || valLabel(db, mc, v) : valLabel(db, mc, v));
  return (
    <div className="legend mb-3" data-legende="plan">
      <span className="font-semibold text-ink">Contour{mc !== 'aucun' ? ` · ${critLabel(mc).toLowerCase()}` : ''}</span>
      {mc === 'aucun' ? <span>aucun</span> : contour.map((v) => <span key={v}><MotifSwatch ring color={valColor(db, mc, v)} />{cLabel(v)}</span>)}
      <span className="font-semibold text-ink">Intérieur · {critLabel(mi).toLowerCase()}</span>
      {mi === 'cepage' ? <>{db.lists.cepages.map((c) => <span key={c.id}><MotifSwatch color={cepageColor(db, c.id)} />{String(c.label).replace(/ \(.*$/, '')}</span>)}<span>· assemblages : couleur choisie ou mélange</span></>
        : valeursPresentes(db, R, lots, mi).map((v) => <span key={v}><MotifSwatch color={valColor(db, mi, v)} />{valLabel(db, mi, v)}</span>)}
      {mm ? <><span className="font-semibold text-ink">Motif · {critLabel(mm).toLowerCase()}</span>{valeursPresentes(db, R, lots, mm).map((v) => <span key={v} data-motif={motifDe(db, mm, v)}><MotifSwatch color="#CFC6B4" motif={motifDe(db, mm, v)} />{valLabel(db, mm, v)}</span>)}</> : null}
      <button type="button" className="linkish" onClick={() => setTab('params', 'contenants')}>Personnaliser couleurs et motifs</button>
    </div>
  );
}
// 0.76.0-alpha.1 : au téléphone, la légende est dans « 🎨 Affichage et légende » (repliée) ; au bureau, sous la barre d'outils
function LegendeBureau() { const tel = useTel(); return tel ? null : <PlanLegend />; }
function LegendeTel() { const tel = useTel(); return tel ? <PlanLegend /> : null; }
// 0.58.0-alpha.2 : libellé + liste du choix de la vue, déclaré au niveau global (jamais dans le rendu d'un autre composant)
const VueChoixLigne = ({ t, children }) => <label className="flex items-center gap-2 text-sm"><span className="lbl mb-0">{t}</span>{children}</label>;
// choix de la vue : contour, intérieur (couleur) et motif
function VueChoix({ compact }) {
  const { db, act } = useApp(); const ap = db.apparence; const opts = VUE_CRITERES.map((c) => <option key={c.id} value={c.id}>{critLabel(c.id)}</option>);
  const set = (patch) => act((d) => apparenceSet(d, patch));
  return (<>
    <VueChoixLigne t="Contour"><ListeSelect className="inp" style={{ width: 'auto' }} value={ap.contourMode || 'qualif'} onChange={(e) => set({ contourMode: e.target.value })} aria-label="Ce que montre le contour des contenants">{opts}<option value="aucun">Aucun</option></ListeSelect></VueChoixLigne>
    <VueChoixLigne t="Intérieur"><ListeSelect className="inp" style={{ width: 'auto' }} value={ap.interieurMode || 'cepage'} onChange={(e) => set({ interieurMode: e.target.value })} aria-label="Couleur de l’intérieur des contenants">{opts}</ListeSelect></VueChoixLigne>
    <VueChoixLigne t="Motif intérieur"><ListeSelect className="inp" style={{ width: 'auto' }} value={ap.interieurMotif || ''} onChange={(e) => set({ interieurMotif: e.target.value })} aria-label="Motif de l’intérieur des contenants"><option value="">Aucun</option>{opts}</ListeSelect></VueChoixLigne>
  </>);
}

/* ---------- cartes (grille automatique, pratique sur téléphone) ---------- */
function TankCards({ conts, onOpen, onMenu, sel, suivi }) {
  const { db, R } = useApp(); const suppress = useRef(0); const lp = useRef(null);
  const arm = (e, id) => { if (e.pointerType !== 'touch') return; const x = e.clientX, y = e.clientY; clearTimeout(lp.current); lp.current = setTimeout(() => { suppress.current = Date.now() + 800; onMenu(id, x, y); }, 520); };
  const stop = () => clearTimeout(lp.current);
  if (!conts.length) return <Empty>Aucun contenant ne correspond à ce filtre.</Empty>;
  return (
    <div className={cx('tankgrid', conts.length > 60 && 'grande')}>{conts.map((c) => {
      const ps = lotsOfCont(R, c.id); const estCadre = contEstCadre(db, c); const vol = estCadre ? compVolCadre(db, R, c) : R.contVol[c.id] || 0; const ov = !!R.capOver[c.id]; const t = tileSize(db, c); const ei = ps.length ? echelleInfo(contentComp(db, R, c.id)) : null; // 0.144.0-alpha.1 : cadre = vin de ses compartiments
      return (
        <div key={c.id} role="button" tabIndex={0} aria-pressed={sel ? sel.includes(c.id) : undefined} className={cx('tankcard', c.statut === 'archive' && 'arch', sel && sel.includes(c.id) && 'is-sel')} data-suivi-ton={suiviTon(suivi, c.id)} onClick={() => { if (Date.now() < suppress.current) return; onOpen(c.id); }} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onOpen(c.id); } else if (e.key === 'ContextMenu' || (e.shiftKey && e.key === 'F10')) { e.preventDefault(); suppress.current = Date.now() + 800; const r = e.currentTarget.getBoundingClientRect(); onMenu(c.id, r.left + r.width / 2, r.top + r.height / 2); } }}
          onContextMenu={(e) => { e.preventDefault(); if (Date.now() < suppress.current) return; suppress.current = Date.now() + 800; onMenu(c.id, e.clientX, e.clientY); }}
          onPointerDown={(e) => arm(e, c.id)} onPointerUp={stop} onPointerMove={stop} onPointerCancel={stop} aria-label={`${c.nom}, ${fmtHL(vol)} hectolitres sur ${fmtHL(c.volMax)}`}>
          <button type="button" className="dots" aria-label={`Opérations sur ${c.nom}`} title="Opérations (ou clic droit)" data-carte-menu={c.id} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); onMenu(c.id, r.right - 8, r.bottom + 4); }} onPointerDown={(e) => e.stopPropagation()}>⋯</button>
          <div className="min-w-0 w-full pr-6"><div className="disp break-words text-lg leading-tight">{c.nom}</div><div className="text-xs text-ink2">{lbl(db, 'typesContenant', c.type)} · {lbl(db, 'matieres', c.matiere)}{c.annee ? ` · ${c.annee}` : ''}</div>{db.sites.length > 1 ? <div className="text-xs text-ink2">{siteName(db, c.siteId)}</div> : null}</div>
          <div className="flex items-center gap-3">
            <div className="tank-glyphe flex w-[84px] shrink-0 justify-center"><ContainerGlyph db={db} R={R} c={c} width={Math.min(t.sw, 84)} /></div>
            <div className="tank-vol min-w-0 flex-1"><div className="num whitespace-nowrap text-sm font-medium">{fmtL(vol)}</div><div className="num whitespace-nowrap text-xs text-ink2">/ {fmtL(c.volMax)}</div><div className="whitespace-nowrap text-xs text-ink2">{pct(vol / c.volMax)} rempli</div></div>
          </div>
          {estCadre ? <CadreCarteLignes c={c} onOpen={onOpen} onMenu={onMenu} sel={sel} suivi={suivi} /> : null}
          {suivi && suivi.par[c.id] ? <div><SuiviPastille suivi={suivi} contId={c.id} /></div> : null}
          {(() => { const al = fermentationAlerte(db, R, { contId: c.id }, todayISO()); return al ? <div><Chip tone={al.etat === 'arretee' ? 'bad' : 'warn'}>{al.etat === 'arretee' ? '⚠ FA arrêtée ?' : '⚠ FA lente'}</Chip></div> : null; })()}
          <div className="flex flex-wrap gap-1">{ps.map((p) => { const l = R.lots[p.lotId] || {}; return <Fragment key={p.portionId}><span className={`chip chip-c q-${qDef(l.qualif).id}`} style={qStyle(l.qualif)} title={`${l.designation || ''} — ${qLabel(l.qualif)}`}>{l.code} · {fmtL(p.vol)}</span><StadeChip id={l.stade} compact />{l.couleur && l.couleur !== couleurDefaut(db) ? <CouleurChip id={l.couleur} /> : null}</Fragment>; })}{ei ? <EChip info={ei} compact /> : null}{(R.contLiq || {})[c.id] ? <span className="chip" style={{ background: `${LIQ_COULEUR}33`, borderColor: LIQ_COULEUR }} data-carte-liqueur={c.id} title="Liqueur stockée : la cuve ne reçoit pas de vin tant qu’il en reste.">{`🍯 ${liqCuveTexte({ ...R.preps[R.contLiq[c.id].prepId], remaining: R.contLiq[c.id].vol })}`}</span> : null}{c.statut === 'archive' ? <Chip>Archivé</Chip> : null}{contHorsPlan(c) ? <span data-cont-masque-plan={c.id}><Chip>masqué du plan</Chip></span> : null}{ov ? <Chip tone="bad">⚠ à vérifier : capacité</Chip> : null}</div>
        </div>
      );
    })}</div>
  );
}

// 0.48.0-alpha.1 : première utilisation — une phrase, l'action principale, les barèmes, la configuration guidée
function CuverieVide({ onNouveau, onPlusieurs, onImporter, onBaremes, onQuestionnaire }) { // 0.200.0-alpha.1 : plusieurs contenants et import dès le départ
  return (
    <div className="vide-accueil card" data-cuverie-vide="">
      <div className="vide-ic" aria-hidden="true">🛢</div>
      <h3 className="disp text-xl">Votre cuverie est vide</h3>
      <p className="text-sm text-ink2">Créez vos contenants (cuves, fûts, foudres…) : leur barème de jaugeage peut être importé en même temps. Les lots naîtront ensuite des opérations (pressurage, réception de moûts, réception de vin).</p>
      <div className="mt-3 flex flex-wrap justify-center gap-2">
        <Btn kind="primary" onClick={onNouveau} data-vg="cuverie-nouveau">＋ Créer votre premier contenant</Btn>
        {onPlusieurs ? <Btn onClick={onPlusieurs} title="Plusieurs contenants identiques (fûts, barriques, cuves d’une même série) : seul le nom change" data-cont-lot-ouvrir="">＋ Plusieurs contenants</Btn> : null}
        {onImporter ? <ImportNombreBtn sorte="contenants" onOuvrir={onImporter} /> : null}
        {onBaremes ? <Btn onClick={onBaremes} data-vide-baremes="">📏 Importer des barèmes de jaugeage</Btn> : null}
        {onQuestionnaire ? <Btn kind="ghost" onClick={onQuestionnaire} data-vide-questionnaire="">🧭 Configuration guidée</Btn> : null}
      </div>
    </div>
  );
}

function TabCuverie() {
  const { db, R, act, confirm, showCont, showLot, openMenu, setTab, nav, uid, secu, openQuestionnaire, rangerZone, toast, defaultDate, camp } = useApp();
  const lectParams = useLectureSeule('params'); const [impDlg, setImpDlg] = useState(false); // 0.200.0-alpha.1 : import en nombre
  // 0.39.0-alpha.1 : les barèmes de jaugeage (épalement) sont ici, avec les contenants (avant : Paramètres) ; droits des paramètres
  const voirBaremes = !secu || niveauModule(db, uid, 'params') !== 'aucun';
  const SOUS_CUVERIE = ['plan', 'cartes', 'lots', 'liste', 'fermentations', ...(voirBaremes ? ['jaugeage'] : [])];
  const [sub, setSub] = useState(() => (SOUS_CUVERIE.includes(nav.sub) ? nav.sub : cuverieVueDefaut())); useEffect(() => { if (nav.sub && SOUS_CUVERIE.includes(nav.sub)) setSub(nav.sub); }, [nav]); const [filter, setFilter] = useState('actif'); const [depF, setDepF] = useState(false); const [q, setQ] = useState(''); const [form, setForm] = useState(null);
  const [lotF, setLotF] = useState('stock'); const [lq, setLq] = useState(''); const [edit, setEdit] = useState(() => { const v = LIEUX_PLAN_OUVERT; LIEUX_PLAN_OUVERT = false; return v; }); const [siteForm, setSiteForm] = useState(null); const [zoneForm, setZoneForm] = useState(null); const [masquesDlg, setMasquesDlg] = useState(false); const [fondDlg, setFondDlg] = useState(''); const [printPlan, setPrintPlan] = useState(false); const [ordre, setOrdre] = useState(null); const [lotForm, setLotForm] = useState(false); const lectCuverie = useLectureSeule('cuverie');
  // saisie groupée (0.29.0-alpha.1) : sélection de plusieurs cuves, action commune ; étiquettes QR ; scanner
  // 0.106.0-alpha.1 : pastille de suivi (thème choisi sur cet appareil), cuves en fermentation à surveiller (pastille du sous-onglet)
  const [suiviTh, setSuiviTh] = useSuiviTheme(); const vueCont = sub === 'plan' || sub === 'cartes' || sub === 'liste';
  const suivi = useMemo(() => (suiviTh && (sub === 'plan' || sub === 'cartes') ? cuverieSuivi(db, R, suiviTh, todayISO()) : null), [db, R, suiviTh, sub]);
  const fermSurv = useMemo(() => fermTableauSites(db, fermTableau(db, R, todayISO()), uid).aSurveiller, [db, R, uid]); // 0.201.0-alpha.1 : sans les sites masqués de la personne
  const [selMode, setSelMode] = useState(false); const [sel, setSel] = useState([]); const [grp, setGrp] = useState(null); const [etiq, setEtiq] = useState(null); const [scan, setScan] = useState(false);
  // 0.144.0-alpha.1 : en sélection, toucher un cadre choisit (ou retire) tous ses compartiments
  const ouvrir = (id) => { if (!selMode) { showCont(id); return; } const kids = compDe(db, id).filter((k) => k.statut !== 'archive').map((k) => k.id); const ids = kids.length ? kids : [id]; setSel((s) => (ids.every((x) => s.includes(x)) ? s.filter((x) => !ids.includes(x)) : uniq([...s, ...ids]))); };
  const finSel = () => { setSelMode(false); setSel([]); };
  // 0.99.0-alpha.1 (lot 3 de l'audit des opérations) : la sélection ouvre le formulaire de l'opération, premier contenant puis « autres
  // contenants » (le changement de stade garde son tableau par lot) ; inventaire de cave (site affiché ou contenants sélectionnés)
  const [inv, setInv] = useState(null);
  const ouvrirGroupe = (a) => {
    const contIds = sel.slice(); if (a === 'inventaire') { setInv({ contIds }); return; } if (a === 'etape') { setGrp({ action: a, contIds }); return; }
    // 0.102.0-alpha.1 : plusieurs mouvements — vers les contenants choisis (la source se choisit dans le formulaire), ou depuis eux vers une cuve
    if (a === 'mouv:vers') { setGrp({ op: 'transfert', preset: mouvPresetVers(contIds), k: Date.now() }); return; }
    if (a === 'mouv:depuis') { const rm = mouvPresetDepuis(getR(db, defaultDate), contIds); if (!rm.preset.portionId) { toast('Les contenants sélectionnés sont vides à cette date.', 'bad'); return; } if (rm.vides.length) toast(`Contenant(s) vide(s) laissé(s) de côté : ${rm.vides.map((id) => contName(db, id)).join(', ')}.`); setGrp({ op: 'soutirage', preset: rm.preset, k: Date.now() }); return; }
    const r = opMultiPreset(getR(db, defaultDate), contIds);
    if (!r.preset.portionId) { toast('Les contenants sélectionnés sont vides à cette date.', 'bad'); return; }
    if (r.vides.length) toast(`Contenant(s) vide(s) laissé(s) de côté : ${r.vides.map((id) => contName(db, id)).join(', ')}.`);
    setGrp({ op: opMultiActionCat(a) || a, preset: r.preset, k: Date.now() });
  };
  // 0.201.0-alpha.1 : droits limités à un site — « masqué » : seuls les sites de la personne sont montrés (un site masqué resté choisi = tous ses sites)
  const sit = useSites(); const sitesVus = sit.masque ? db.sites.filter((s) => sit.siteVu(s.id)) : db.sites;
  const siteActif = db.settings.siteActif !== 'all' && !sit.siteVu(db.settings.siteActif) ? 'all' : db.settings.siteActif; const multi = db.sites.length > 1;
  const setSite = (id) => { setEdit(false); act((d) => { d.settings.siteActif = id; return okr(); }); };
  // 0.72.0-alpha.1 : filtre par zone d'un site (retenu sur cet appareil) — un seul site affiché ; plan, cartes, liste et indicateurs
  const siteZ = siteActif !== 'all' ? siteActif : (db.sites.length === 1 ? db.sites[0].id : null); const siteZObj = siteZ ? siteDe(db, siteZ) : null;
  const [zSelBrut, setZSelBrut] = useState(() => (siteZ ? cuverieZonesLire(siteZ) : [])); useEffect(() => { setZSelBrut(siteZ ? cuverieZonesLire(siteZ) : []); }, [siteZ]);
  const zSel = siteZ ? zonesFiltreNorm(db, siteZ, zSelBrut) : []; const setZSel = (v) => { setZSelBrut(v); if (siteZ) cuverieZonesGarder(siteZ, v); };
  const inSite = (c) => (siteActif === 'all' || c.siteId === siteActif) && sit.siteVu(c.siteId) && (!zSel.length || c.siteId !== siteZ || contDansZones(db, c, zSel));
  // 0.144.0-alpha.1 : un compartiment est montré dans son cadre (plan, cartes) et rangé sous lui (liste) ; une recherche qui trouve un compartiment montre son cadre
  const contOkF = (c) => inSite(c) && (filter === 'tous' || (filter === 'actif' ? c.statut !== 'archive' : c.statut === 'archive')) && (!depF || R.capOver[c.id]) && (!q || norm(c.nom).includes(norm(q)));
  const contsF = db.contenants.filter(contOkF); const cadVus = new Set(contsF.filter((c) => c.compDe).map((c) => c.compDe));
  const conts = db.contenants.filter((c) => !c.compDe && (contOkF(c) || cadVus.has(c.id))); const contsTries = contenantsTries(db, conts); // 0.62.0-alpha.1 : ordre choisi par site
  const contsListe = contsTries.flatMap((c) => [c, ...compDe(db, c.id).filter((k) => contOkF(k) || !q)]).concat(contsF.filter((c) => c.compDe && !conts.some((p) => p.id === c.compDe)));
  // 0.48.0-alpha.1 : première utilisation (aucun contenant dans la base) ≠ site sans contenant ≠ filtre sans résultat
  const tel = useTel(); // 0.199.0-alpha.1 (audit n° 2, E-M9)
  const cuverieVide = !db.contenants.length; const filtre = filter !== 'actif' || depF || !!q;
  const effacerFiltre = () => { setFilter('actif'); setDepF(false); setQ(''); };
  const voirDepasses = () => { setDepF(true); setFilter('tous'); setQ(''); if (sub !== 'plan' && sub !== 'cartes' && sub !== 'liste') setSub('liste'); };
  const videSite = (sid) => (filtre && db.contenants.some((c) => c.siteId === sid)
    ? <Empty><span>Aucun contenant ne correspond à ce filtre.</span> <button type="button" className="linkish" onClick={effacerFiltre} data-effacer-filtre="">Effacer le filtre</button></Empty>
    : <Empty><span>Aucun contenant sur ce site.</span> <button type="button" className="linkish" onClick={() => setForm('new')}>＋ Ajouter un contenant ici</button></Empty>);
  const scope = db.contenants.filter(inSite); const active = scope.filter((c) => c.statut !== 'archive');
  // 0.127.0-alpha.1 : contenants masqués du plan (toujours dans les cartes et la liste) ; le plan ne dessine que les autres
  const [masquesIci] = usePlanMasquesIci(); const horsPlan = (c) => contHorsPlan(c) || masquesIci.has(c.id); /* 0.181.0-alpha.1 : aussi ceux de cet appareil */ const contsPlan = conts.filter((c) => !horsPlan(c)); const masques = scope.filter(horsPlan);
  const cadS = compCadres(db); const activeV = active.filter((c) => !cadS.has(c.id)); // 0.144.0-alpha.1 : un cadre ne compte pas (ses compartiments, si)
  const capTot = sum(activeV, (c) => c.volMax); const volTot = sum(scope, (c) => R.contVol[c.id] || 0);
  const occupied = scope.filter((c) => (R.contVol[c.id] || 0) > 0).length; const over = scope.filter((c) => R.capOver[c.id]).length;
  const scopeIds = new Set(scope.map((c) => c.id)); const lotsIn = new Set(Object.values(R.portions).filter((p) => scopeIds.has(p.contenantId)).map((p) => p.lotId)); const zFiltre = zSel.length > 0;
  const enStock = (l) => (siteActif === 'all' && !zFiltre && !sit.masque ? ((R.lotVol[l.id] || 0) > 0 || (R.tir[l.id] && R.tir[l.id].nb > 0)) : lotsIn.has(l.id));
  // filtre : en stock / tous / par stade (s:), couleur (c:) ou nature (t:) — stade et couleur parmi les lots en stock
  const lotOk = (l) => { if (lotF === 'stock') return enStock(l); if (lotF === 'tous') return true; const [k, v] = lotF.split(':'); return k === 's' ? enStock(l) && l.stade === v : k === 'c' ? enStock(l) && l.couleur === v : k === 't' ? l.type === v : l.type === lotF; };
  const lots = lotsVinif(R).filter((l) => lotOk(l) && sit.vu('lot', l) && (!lq || norm(`${l.code} ${l.designation}`).includes(norm(lq)))).sort((a, b) => frCompareNum(a.code, b.code));
  const stock = lotsVinif(R).filter(enStock); // 0.141.0-alpha.1 : les lots tirés se suivent en Cave
  const parStade = stadeList(db).map((x) => ({ x, n: stock.filter((l) => l.stade === x.id).length, v: sum(stock.filter((l) => l.stade === x.id), (l) => R.lotVol[l.id] || 0) })).filter((g) => g.n);
  const sitesShown = siteActif === 'all' ? sitesVus : db.sites.filter((s) => s.id === siteActif);
  const siteStat = (s) => { const cs = db.contenants.filter((c) => c.siteId === s.id); return { n: cs.filter((c) => c.statut !== 'archive').length, vol: sum(cs, (c) => R.contVol[c.id] || 0) }; };
  const reorg = async () => { const ok = await confirm({ title: 'Réorganiser automatiquement ?', body: `Les contenants ${siteActif === 'all' ? 'de tous les sites' : 'de ce site'} seront replacés en rangées (cuves, citernes, fûts…). Vos positions actuelles seront perdues.`, ok: 'Réorganiser', danger: true }); if (ok) act((d) => { sitesShown.forEach((s) => planAuto(d, s.id, false)); return okr(); }, 'Plan réorganisé.'); };
  const creerLieu = useCreerLieu(); const nouvelleZone = (siteId) => { if (!creerLieu.ouvrir({ quoi: 'zone', siteId, planOuvert: edit })) setZoneForm({ siteId, zone: null }); }; // 0.162.0-alpha.1 : créée dans Paramètres › Lieux
  const zoneEdit = (sid, zid) => setZoneForm({ siteId: sid, zone: (db.sites.find((s) => s.id === sid).zones || []).find((z) => z.id === zid) });
  return (
    <div>
      <div className="mb-4 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
        <Kpi label={`Vin en cuverie${zFiltre ? ' (zones choisies)' : siteActif === 'all' ? '' : ' (site)'}`} value={fmtL(volTot)} sub={`sur ${fmtL(capTot)} de capacité`} />
        <Kpi label="Contenants occupés" value={`${occupied} / ${activeV.length}`} sub="actifs" />
        <Kpi label="Lots en stock" value={lotsIn.size} sub="en cuve" />
        <Kpi label="Capacités dépassées" value={over} tone={over ? 'bad' : 'ok'} sub={over ? 'à vérifier' : 'aucune'} onClick={over ? voirDepasses : undefined} va={over ? 'Voir les contenants' : undefined} />
      </div>
      <div className="sitebar" role="group" aria-label="Sites de cuverie">
        <button type="button" className="sitebtn" aria-pressed={siteActif === 'all'} onClick={() => setSite('all')}><b>{sit.masque ? 'Tous vos sites' : 'Tous les sites'}</b><span className="text-xs text-ink2">{db.contenants.filter((c) => c.statut !== 'archive' && sit.siteVu(c.siteId)).length} contenants · {fmtL(sit.masque ? sum(db.contenants.filter((c) => sit.siteVu(c.siteId)), (c) => R.contVol[c.id] || 0) : R.totalVol)}</span></button>
        {sitesVus.map((s) => { const st = siteStat(s); return <button key={s.id} type="button" className="sitebtn" aria-pressed={siteActif === s.id} onClick={() => setSite(s.id)}><b>{s.nom}</b><span className="text-xs text-ink2">{st.n} contenants · {fmtL(st.vol)}</span></button>; })}
        {sit.limite ? null : <button type="button" className="sitebtn" onClick={() => setSiteForm('new')} title="Ajouter un site de cuverie"><b>＋ Site</b><span className="text-xs text-ink2">stock commun</span></button>}
        {siteActif !== 'all' && sit.sitePermis(siteActif) ? <button type="button" className="sitebtn" onClick={() => setSiteForm(siteActif)} title="Renommer ou supprimer ce site"><b>✎ Modifier</b><span className="text-xs text-ink2">ce site</span></button> : null}
        {!lectCuverie ? <button type="button" className="sitebtn" onClick={() => setOrdre({ vue: 'sites', siteId: siteActif })} title="Changer l’ordre des sites, des contenants et des zones" data-ordre-ouvrir=""><b>⇅ Ordre</b><span className="text-xs text-ink2">d’affichage</span></button> : null}
      </div>
      {siteZObj && vueCont && !cuverieVide ? <ZonesFiltre site={siteZObj} sel={zSel} onChange={setZSel} onNouvelle={lectCuverie || edit ? null : () => nouvelleZone(siteZObj.id)} /> : null}
      <SubNav module="cuverie" value={sub} onChange={(v) => { setSub(v); cuverieVueGarder(v); if (v !== 'plan') setEdit(false); }} items={[{ id: 'plan', label: 'Plan de cave' }, { id: 'cartes', label: 'Cartes' }, { id: 'lots', label: 'Lots' }, { id: 'liste', label: 'Contenants (liste)' }, { id: 'fermentations', label: '🌡 Fermentations', badge: fermSurv || undefined, tone: 'warn', badgeTitre: fermSurv ? `${fermSurv} cuve(s) en fermentation à surveiller` : undefined }, ...(voirBaremes ? [{ id: 'jaugeage', label: '📏 Barèmes de jaugeage' }] : [])]} />
      {sub === 'jaugeage' ? <div data-cuverie-baremes=""><ParamsLecture /><BaremesView /></div> : null}
      {cuverieVide && sub !== 'jaugeage' && sub !== 'fermentations' && (sub !== 'lots' || !Object.keys(R.lots).length) ? <CuverieVide onNouveau={() => setForm('new')} onPlusieurs={() => setLotForm(true)} onImporter={() => setImpDlg(true)} onBaremes={voirBaremes ? () => setSub('jaugeage') : null} onQuestionnaire={openQuestionnaire && !lectParams ? () => openQuestionnaire({ premiere: false }) : null} /> : null}
      {vueCont && !cuverieVide ? (
        tel && !edit ? (
          // 0.199.0-alpha.1 (audit n° 2, E-M9) : au téléphone, la recherche, le scanner et la sélection d'abord ; le reste dans « Filtres et outils »
          <div className="mb-3 grid gap-2" data-cuverie-barre-tel="">
            <div className="flex items-center gap-2">
              <div style={{ flex: '1 1 96px', minWidth: 96 }}><TI value={q} onChange={setQ} placeholder="Rechercher une cuve…" aria-label="Rechercher un contenant" /></div>
              {!edit ? <><Btn size="sm" onClick={() => setScan(true)} title="Lire l’étiquette QR d’une cuve">📷 Scanner</Btn><Btn size="sm" kind={selMode ? 'primary' : undefined} aria-pressed={selMode} aria-label="Sélection multiple" data-vg="selection-multiple" onClick={() => (selMode ? finSel() : setSelMode(true))} title="Choisir plusieurs cuves pour une saisie groupée (sulfitage, levurage, relevés…) ou leurs étiquettes">{selMode ? '✓ En cours' : '☑ Sélection'}</Btn></> : null}
            </div>
            {depF ? <button type="button" className="chip chip-bad" onClick={() => setDepF(false)} aria-label="Retirer le filtre des capacités dépassées" data-filtre-depasse="">⚠ Capacités dépassées ✕</button> : null}
            <RepliTel titre="Filtres et outils" data-cuverie-outils="">
              <div className="flex gap-1">{[['actif', 'Actifs'], ['archive', 'Archivés'], ['tous', 'Tous']].map(([k, l]) => <button key={k} type="button" className={cx('btn btn-sm', filter === k && 'btn-primary')} onClick={() => setFilter(k)}>{l}</button>)}</div>
              {sub === 'plan' || sub === 'cartes' ? <RepliTel titre="🎨 Affichage et légende" data-cuverie-affichage=""><VueChoix /><SuiviChoix theme={suiviTh} onChange={setSuiviTh} /><LegendeTel /></RepliTel> : null}
              {(sub === 'cartes' || sub === 'liste') && !lectCuverie ? <Btn size="sm" onClick={() => setOrdre({ vue: 'contenants', siteId: siteActif })} data-ordre-contenants="">⇅ Ordre des contenants</Btn> : null}
            {sub === 'plan' ? (edit
              ? <><Btn onClick={() => nouvelleZone((sitesShown[0] || db.sites[0]).id)}>＋ Zone</Btn><Btn onClick={() => setFondDlg((sitesShown[0] || db.sites[0]).id)} title="Murs, portes et textes sous les cuves ; plan importé et redessiné" data-plan-fond-ouvrir="">🗺 Fond du plan</Btn><Btn onClick={reorg}>Réorganiser</Btn><Btn kind="primary" onClick={() => setEdit(false)}>🔒 Verrouiller le plan</Btn></>
              : <><Btn onClick={() => setPrintPlan(true)} title="Plan imprimable (PDF) avec les légendes de votre choix">🖨 Imprimer le plan</Btn><Btn onClick={() => setEdit(true)} title="Déplacer les contenants pour reproduire l’organisation réelle de la cuverie">🔓 Modifier le plan</Btn></>) : null}
            {!edit && !lectCuverie && vueCont ? <Btn onClick={() => setInv({ siteId: siteActif })} disabled={camp.figee} title="Volume attendu et volume mesuré de chaque contenant : seuls les écarts deviennent des jaugeages" data-inventaire-ouvrir="">📋 Inventaire</Btn> : null}
            {!edit && vueCont ? <MaterielPreteBtn /> : null}
            <Btn onClick={() => setLotForm(true)} title="Plusieurs contenants identiques (fûts, barriques, cuves d’une même série) : seul le nom change" data-cont-lot-ouvrir="">＋ Plusieurs contenants</Btn>
            <ImportNombreBtn sorte="contenants" onOuvrir={() => setImpDlg(true)} />
            <Btn kind="primary" onClick={() => setForm('new')} data-vg="cuverie-nouveau">＋ Nouveau contenant</Btn>
            </RepliTel>
          </div>
        ) : (
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="flex gap-1">{[['actif', 'Actifs'], ['archive', 'Archivés'], ['tous', 'Tous']].map(([k, l]) => <button key={k} type="button" className={cx('btn btn-sm', filter === k && 'btn-primary')} onClick={() => setFilter(k)}>{l}</button>)}</div>
          <div className="w-44"><TI value={q} onChange={setQ} placeholder="Rechercher une cuve…" aria-label="Rechercher un contenant" /></div>
          {depF ? <button type="button" className="chip chip-bad" onClick={() => setDepF(false)} aria-label="Retirer le filtre des capacités dépassées" data-filtre-depasse="">⚠ Capacités dépassées ✕</button> : null}
          {sub === 'plan' || sub === 'cartes' ? <RepliTel titre="🎨 Affichage et légende" data-cuverie-affichage=""><VueChoix /><SuiviChoix theme={suiviTh} onChange={setSuiviTh} /><LegendeTel /></RepliTel> : null}
          {(sub === 'cartes' || sub === 'liste') && !lectCuverie ? <Btn size="sm" onClick={() => setOrdre({ vue: 'contenants', siteId: siteActif })} data-ordre-contenants="">⇅ Ordre des contenants</Btn> : null}
          <div className="ml-auto flex flex-wrap items-center gap-2">
            {!edit ? <><Btn onClick={() => setScan(true)} title="Lire l’étiquette QR d’une cuve">📷 Scanner</Btn><Btn kind={selMode ? 'primary' : undefined} aria-pressed={selMode} data-vg="selection-multiple" onClick={() => (selMode ? finSel() : setSelMode(true))} title="Choisir plusieurs cuves pour une saisie groupée (sulfitage, levurage, relevés…) ou leurs étiquettes">{selMode ? '✓ Sélection en cours' : '☑ Sélection multiple'}</Btn></> : null}
            {sub === 'plan' ? (edit
              ? <><Btn onClick={() => nouvelleZone((sitesShown[0] || db.sites[0]).id)}>＋ Zone</Btn><Btn onClick={() => setFondDlg((sitesShown[0] || db.sites[0]).id)} title="Murs, portes et textes sous les cuves ; plan importé et redessiné" data-plan-fond-ouvrir="">🗺 Fond du plan</Btn><Btn onClick={reorg}>Réorganiser</Btn><Btn kind="primary" onClick={() => setEdit(false)}>🔒 Verrouiller le plan</Btn></>
              : <><Btn onClick={() => setPrintPlan(true)} title="Plan imprimable (PDF) avec les légendes de votre choix">🖨 Imprimer le plan</Btn><Btn onClick={() => setEdit(true)} title="Déplacer les contenants pour reproduire l’organisation réelle de la cuverie">🔓 Modifier le plan</Btn></>) : null}
            {!edit && !lectCuverie && vueCont ? <Btn onClick={() => setInv({ siteId: siteActif })} disabled={camp.figee} title="Volume attendu et volume mesuré de chaque contenant : seuls les écarts deviennent des jaugeages" data-inventaire-ouvrir="">📋 Inventaire</Btn> : null}
            {!edit && vueCont ? <MaterielPreteBtn /> : null}
            <Btn onClick={() => setLotForm(true)} title="Plusieurs contenants identiques (fûts, barriques, cuves d’une même série) : seul le nom change" data-cont-lot-ouvrir="">＋ Plusieurs contenants</Btn>
            <ImportNombreBtn sorte="contenants" onOuvrir={() => setImpDlg(true)} />
            <Btn kind="primary" onClick={() => setForm('new')} data-vg="cuverie-nouveau">＋ Nouveau contenant</Btn>
          </div>
        </div>
        )
      ) : null}
      {sub === 'plan' && !cuverieVide ? (<>
        {!edit ? <SuiviLegende suivi={suivi} /> : null}{edit ? <div className="mb-3"><Notice tone="info" title="Plan déverrouillé">Glissez les contenants (ou les zones) pour reproduire l’organisation réelle ; au clavier : flèches. Un toucher ouvre la fiche. Quand c’est fini, « Verrouiller le plan » pour éviter tout déplacement accidentel.</Notice></div> : <LegendeBureau />}
        {!edit ? <div className="mb-2 text-xs text-ink2">{selMode ? 'Sélection multiple : touchez les cuves à traiter ensemble, puis choisissez l’opération en bas de l’écran.' : '« ⋯ », clic droit, appui long ou touche Menu sur un contenant : opérations directes. Clic : fiche avec composition et intrants.'}</div> : null}
        {masques.length ? <div className="mb-2 no-print"><Btn size="sm" onClick={() => setMasquesDlg(true)} data-plan-masques={masques.length} title="Contenants qui ne sont pas dessinés sur le plan ; ils restent dans les cartes et la liste">{`🙈 Contenants masqués du plan (${masques.length})`}</Btn></div> : null}
        <div className="space-y-5">
          {sitesShown.map((s) => (
            <section key={s.id} aria-label={`Plan ${s.nom}`}>
              {sitesShown.length > 1 ? <div className="mb-1 flex flex-wrap items-baseline gap-2"><h3 className="disp text-xl">{s.nom}</h3><span className="text-xs text-ink2">{s.adresse}</span></div> : (s.adresse ? <div className="mb-1 text-xs text-ink2">{s.nom} — {s.adresse}</div> : null)}
              {contsPlan.filter((c) => c.siteId === s.id).length || (s.zones || []).length || planCuverieDe(db, s.id) ? <PlanView onFond={(id) => setFondDlg(id)} site={s} conts={contsPlan.filter((c) => c.siteId === s.id)} zones={s.id === siteZ && zFiltre ? zonesFiltrees(db, s.id, zSel) : null} recadrer={s.id === siteZ && zFiltre} suivi={edit ? null : suivi} edit={edit} onOpen={ouvrir} onMenu={openMenu} onZone={(zid) => zoneEdit(s.id, zid)} sel={selMode ? sel : null} /> : masques.some((c) => c.siteId === s.id) && !conts.some((c) => c.siteId === s.id && !contHorsPlan(c)) && conts.some((c) => c.siteId === s.id) ? <Empty><span>Tous les contenants affichés de ce site sont masqués du plan.</span> <button type="button" className="linkish" onClick={() => setMasquesDlg(true)}>Voir les contenants masqués</button></Empty> : videSite(s.id)}
            </section>
          ))}
        </div>
      </>) : null}
      {sub === 'fermentations' ? <FermentationsVue onGroupe={(ids) => { const r = opMultiPreset(getR(db, defaultDate), ids); if (!r.preset.portionId) { toast('Ces cuves sont vides à cette date.', 'bad'); return; } setGrp({ op: 'suivi', preset: r.preset, k: Date.now() }); }} /> : null}
      {sub === 'cartes' && !cuverieVide ? <><LegendeBureau /><SuiviLegende suivi={suivi} /><TankCards conts={contsTries} onOpen={ouvrir} onMenu={openMenu} sel={selMode ? sel : null} suivi={suivi} /></> : null}
      {sub === 'liste' && !cuverieVide ? (
        <Tbl rows={contsListe} id="contenants" parentDe={(c) => c.compDe || ""} onRow={(c) => ouvrir(c.id)} onCtx={(c, e) => openMenu(c.id, e.clientX, e.clientY)} empty="Aucun contenant ne correspond à ce filtre." cols={[
          ...(selMode ? [{ h: '', r: (c) => <input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={sel.includes(c.id)} onChange={() => ouvrir(c.id)} onClick={(e) => e.stopPropagation()} aria-label={`Sélectionner la cuve ${c.nom}`} /> }] : []),
          { h: 'Nom', r: (c) => <span className="inline-flex items-center gap-2" data-tab-texte={contName(db, c.id)}>{c.compDe ? <span className="text-ink2" aria-hidden="true" data-liste-comp={c.id}>↳</span> : null}<ContainerGlyph db={db} R={R} c={c} width={22} /><b>{c.compDe ? contName(db, c.id) : c.nom}</b>{contHorsPlan(c) ? <span data-cont-masque-plan={c.id}><Chip>masqué du plan</Chip></span> : null}</span> }, ...(multi ? [{ h: 'Site', r: (c) => siteName(db, c.siteId) }] : []), ...(db.sites.some((x) => (x.zones || []).length) ? [{ h: 'Zone', cls: 'hm', r: (c) => { const zid = contZoneId(db, c); const zn = zid ? ((siteDe(db, c.siteId) || {}).zones || []).find((q) => q.id === zid) : null; return zn ? <span translate="no">{zn.label}</span> : '—'; } }] : []), { h: 'Type', r: (c) => lbl(db, 'typesContenant', c.type) }, { h: 'Matière', r: (c) => lbl(db, 'matieres', c.matiere) }, { h: 'Fabricant', cls: 'hm', r: (c) => c.fabricant || '—' }, { h: 'Année', cls: 'hm', r: (c) => c.annee || '—' },
          { h: 'Volume max', cls: 'r', r: (c) => <span className="num">{fmtL(c.volMax)}</span> }, { h: 'Volume actuel', cls: 'r', r: (c) => <span className={cx('num', R.capOver[c.id] && 'text-bad font-semibold')}>{fmtL(cadS.has(c.id) ? compVolCadre(db, R, c) : R.contVol[c.id] || 0)}</span> },
          { h: 'Contenu', r: (c) => (cadS.has(c.id) ? `${compDe(db, c.id).length} compartiments` : lotsOfCont(R, c.id).map((p) => (R.lots[p.lotId] || {}).code).join(', ') || '—') }, { h: 'Statut', cls: 'hm', r: (c) => (c.statut === 'archive' ? <Chip>Archivé</Chip> : <Chip tone="ok">Actif</Chip>) },
          { h: '', r: (c) => <button type="button" className="btn btn-sm" aria-label={`Opérations sur ${c.nom}`} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); openMenu(c.id, r.right - 8, r.bottom + 4); }}>⋯</button> },
        ]} />
      ) : null}
      {sub === 'lots' && (!cuverieVide || Object.keys(R.lots).length) ? (<>
        <div className="mb-3 flex flex-wrap items-center gap-2">
          <div className="w-56"><SI plain value={lotF} onChange={setLotF} options={[{ value: 'stock', label: 'En stock' }, { value: 'tous', label: 'Tous les lots' }, ...stadeList(db).filter((x) => stock.some((l) => l.stade === x.id)).map((x) => ({ value: `s:${x.id}`, label: `Stade : ${x.label}` })), ...couleurList(db).filter((x) => stock.some((l) => l.couleur === x.id)).map((x) => ({ value: `c:${x.id}`, label: `Couleur : ${x.label}` })), ...Object.keys(LOT_TYPES).filter((k) => !LOTS_TIRES_TYPES.includes(k)).map((k) => ({ value: `t:${k}`, label: `Nature : ${LOT_TYPES[k]}` }))]} aria-label="Filtrer les lots" /></div>
          <div className="w-56"><TI value={lq} onChange={setLq} placeholder="Code ou désignation…" aria-label="Rechercher un lot" /></div>
          {parStade.length ? <div className="flex w-full flex-wrap items-center gap-1.5 text-xs" role="group" aria-label="Lots en stock par stade"><span className="text-ink2">En stock par stade :</span>{parStade.map((g) => <button key={g.x.id} type="button" className={cx('chip chip-c', lotF === `s:${g.x.id}` && 'font-bold')} style={{ '--c': g.x.couleur, cursor: 'pointer' }} aria-pressed={lotF === `s:${g.x.id}`} onClick={() => setLotF(lotF === `s:${g.x.id}` ? 'stock' : `s:${g.x.id}`)} title={`${g.n} lot(s) · ${fmtL(g.v)}`}>{g.x.court || g.x.label} · {g.n}{g.v > 0 ? ` · ${fmtL(g.v)}` : ''}</button>)}</div> : null}
          <span className="ml-auto text-sm text-ink2">{lots.length} lot(s){siteActif !== 'all' && lotF === 'stock' ? ' présents sur ce site' : ''} — les lots naissent des opérations (pressurage, réception de moûts, assemblage, tirage, réception de vin).</span>
        </div>
        <Tbl rows={lots} id="cuverie-lots" dates={{ actif: (l, P) => tabLotActif(db, R, l.id, P) }} onRow={(l) => showLot(l.id)} onCtx={(l, e) => ouvrirMenuLot(openMenu, R, l.id, e.clientX, e.clientY)} empty={Object.keys(R.lots).length ? 'Aucun lot pour ce filtre.' : 'Aucun lot pour l’instant : les lots naissent des opérations (pressurage, réception de moûts, réception de vin).'} cols={[
          { h: 'Code', r: (l) => <><b>{l.code}</b><LotEtapeCote id={l.id} /></> }, { h: 'Désignation', r: (l) => l.designation }, { h: 'Millésime', cls: 'hm', r: (l) => millesimeAffiche(l.millesime) || '—' }, { h: 'Stade', r: (l) => <StadeChip id={l.stade} compact /> }, { h: 'Couleur', cls: 'hm', r: (l) => <CouleurChip id={l.couleur} /> }, { h: 'Nature', cls: 'hm', r: (l) => LOT_TYPES[l.type] },
          { h: 'Revendication', r: (l) => <QChip id={l.qualif} /> }, { h: ECH.nom, r: (l) => <EChip info={lotEchelle(db, R, l.id)} /> },
          { h: 'Volume / stock', cls: 'r', r: (l) => <span className="num">{(R.lotVol[l.id] || 0) > 0 ? fmtL(R.lotVol[l.id]) : ''}{R.tir[l.id] && R.tir[l.id].nb > 0 ? ` ${fmt(R.tir[l.id].nb)} btl` : ''}{!(R.lotVol[l.id] > 0) && !(R.tir[l.id] && R.tir[l.id].nb > 0) ? '—' : ''}</span> },
          { h: 'Contenants', cls: 'hm', r: (l) => <>{uniq(Object.values(R.portions).filter((p) => p.lotId === l.id && sit.vu('contenant', p.contenantId)).map((p) => contName(db, p.contenantId))).join(', ') || '—'}{sit.masque ? <> <SitesAussiAilleurs x={l} /></> : null}</> }, // 0.201.0-alpha.1 : seulement les cuves des sites de la personne
          { h: 'Origine', cls: 'hm', r: (l) => ((l.parentIds || []).length ? (l.parentIds || []).map((p) => lotCode(db, R, p)).join(', ') : '—') },
          { h: '', r: (l) => ((R.lotVol[l.id] || 0) > 0 ? <button type="button" className="btn btn-sm" aria-label={`Opérations sur le lot ${l.code}`} title="Opérations (ou clic droit)" data-lot-menu={l.id} onClick={(e) => { e.stopPropagation(); const r = e.currentTarget.getBoundingClientRect(); ouvrirMenuLot(openMenu, R, l.id, r.right - 8, r.bottom + 4); }}>⋯</button> : null) },
        ]} />
      </>) : null}
      {form ? <ContForm id={form === 'new' ? null : form} siteId={siteActif} onClose={() => setForm(null)} /> : null}
      {impDlg ? <ImportNombreSheet sorte="contenants" onClose={() => setImpDlg(false)} /> : null}
      {lotForm ? <ContLotForm siteId={siteActif} onClose={() => setLotForm(false)} /> : null}
      {siteForm ? <SiteForm id={siteForm === 'new' ? null : siteForm} onClose={() => setSiteForm(null)} onSaved={() => act((d) => { d.settings.siteActif = d.sites[d.sites.length - 1].id; return okr(); })} /> : null}
      {zoneForm ? <ZoneForm siteId={zoneForm.siteId} zone={zoneForm.zone} onClose={() => setZoneForm(null)} /> : null}
      {ordre ? <OrdreCuverieSheet vue={ordre.vue} siteId={ordre.siteId} onClose={() => setOrdre(null)} /> : null}
      {printPlan ? <PlanPrintDialog siteIds={sitesShown.map((s) => s.id)} zonesSel={siteZ && zFiltre ? { [siteZ]: zSel } : null} onClose={() => setPrintPlan(false)} /> : null}
      {selMode && vueCont ? <SelectionBar sel={sel} setSel={setSel} conts={(sub === 'plan' ? contsPlan : conts).flatMap((c) => { const k = compDe(db, c.id).filter((x) => x.statut !== 'archive'); return k.length ? k : [c]; })} onAction={ouvrirGroupe} onEtiquettes={() => setEtiq(sel.slice())} onZone={lectCuverie ? null : () => rangerZone(sel.slice())} onPlan={lectCuverie ? null : (masquer) => { const ids = sel.slice(); const r = act((d) => contsPlanMasquer(d, ids, masquer), masquer ? 'Contenants masqués du plan : ils restent dans les cartes et la liste.' : 'Contenants remis sur le plan.'); if (r && r.ok && masquer && sub === 'plan') setSel([]); }} onFin={finSel} /> : null}
      {fondDlg ? <PlanCuverieSheet siteId={fondDlg} onClose={() => setFondDlg('')} /> : null}
      {masquesDlg ? <PlanMasquesSheet ids={masques.map((c) => c.id)} onClose={() => setMasquesDlg(false)} /> : null}
      {grp && grp.op ? <OpForm key={grp.k} type={grp.op} preset={grp.preset} onClose={() => setGrp(null)} onFait={finSel} /> : grp ? <GroupeForm action={grp.action} contIds={grp.contIds} onClose={() => setGrp(null)} onFait={finSel} /> : null}
      {inv ? <InventaireSheet siteId={inv.contIds ? '' : inv.siteId} contIds={inv.contIds || null} onClose={() => setInv(null)} onFait={inv.contIds ? finSel : null} /> : null}
      {etiq ? <EtiquettesSheet contIds={etiq} onClose={() => setEtiq(null)} /> : null}
      {scan ? <ScannerSheet onClose={() => setScan(false)} onSuite={(ids) => { setScan(false); setSel(ids); setSelMode(true); if (!vueCont) { setSub(cuverieVueDefaut()); } }} /> : null}
    </div>
  );
}
TABS_REG.cuverie = TabCuverie;

/* ---------- fiche contenant : contenu, composition (tous lots), intrants cumulés ---------- */
// saisie en langage courant depuis la fiche d'un contenant (0.49.0-alpha.1, IA01) : affichée seulement quand l'usage « saisie » est possible
// 0.70.0-alpha.1 : bandeau « Cuves à réunir » retiré (choix validé « réunir au versement ») — le mélange se réunit dans le formulaire qui
// verse dans la cuve (encadré « Lot obtenu en destination », 60i) ; cuvesAReunir / reunionCuvePreset restent dans le moteur
function IaSaisieContenant({ contId }) {
  const { openOp, camp } = useApp(); const ia = useIaUsage();
  if (ia.refus('saisie')) return null;
  return <div className="mb-4" data-ia-saisie-cont=""><IaSaisieChamp opIds={null} contId={contId} disabled={camp.figee} onOuvrir={(t, p) => openOp(t, p)} /></div>;
}
function ContSheet({ id, onClose, onBack, backLabel, onCloseAll }) {
  const { db, R, act, confirm, showLot, camp, openMenu, openReport, editCont, openAnalyse, openHyg, rangerZone } = useApp();
  const [perso, setPerso] = useState(false); const [calc, setCalc] = useState(null); const [etiq, setEtiq] = useState(false);
  const { dispo } = useFicheDispo('cont');
  const c = db.contenants.find((x) => x.id === id);
  const sitF = useSites(); const horsSites = sitF.raison('contenant', c); // 0.201.0-alpha.1 : contenant d'un site hors de ceux de la personne — fiche en lecture, raison au survol
  const ps = lotsOfCont(R, id);
  const comp = useMemo(() => contentComp(db, R, id), [db, R, id]);
  const cumul = useMemo(() => intrantsForLots(db, R, ps.map((p) => p.lotId), true), [db, R, id]);
  if (!c) return null;
  if (sitF.masque && !sitF.siteVu(c.siteId)) return <Sheet title="Fiche non ouverte" onClose={onClose} onBack={onBack} backLabel={backLabel} onCloseAll={onCloseAll}><div data-sites-fiche-refusee=""><Empty>{SITES_MSG_MASQUE.contenant}</Empty></div></Sheet>; // 0.201.0-alpha.1 : fiche restée ouverte d'un site masqué
  const vol = contEstCadre(db, c) ? compVolCadre(db, R, c) : R.contVol[id] || 0; const mat = matOf(db, c); const ei = comp ? echelleInfo(comp) : null; // 0.144.0-alpha.1 : cadre = vin de ses compartiments
  const zoneDuCont = (() => { const zid = contZoneId(db, c); const st = siteDe(db, c.siteId); return zid && st ? (st.zones || []).find((z) => z.id === zid) : null; })(); // 0.72.0-alpha.1
  const ops = db.ops.filter((o) => opConts(o, R).includes(id)).sort(byDate).reverse();
  const hyg = db.hygiene.filter((h) => hygVise(h, 'contenant', id)).sort(byDate).reverse();
  const apps = R.apps.filter((a) => a.contenantId === id && a.produitId).slice().reverse();
  const ans = db.analyses.filter((a) => a.contenantId === id).sort(byDate).reverse();
  const del = async () => { const ok = await confirm({ title: `Supprimer ${c.nom} ?`, body: 'Possible uniquement si ce contenant n’a aucun historique.', ok: 'Supprimer', danger: true }); if (ok) { const r = act((d) => contDelete(d, id), 'Contenant supprimé.'); if (r.ok) onClose(); } };
  const lotIdsPresents = ps.map((p) => p.lotId);
  // doses de chaque application, par produit et lot fournisseur (lots présents et lots d'origine) : dans l'unité du produit
  const dosesDe = (r) => R.apps.filter((a) => a.produitId === r.produitId && (a.arrivageId || '') === (r.arrivageId || '') && a.lotId && r.lots.has(a.lotId) && a.dose != null).map((a) => a.dose);
  const blocs = {
    so2: ps.length ? <Sec title="SO₂ total estimé (analyse + ajouts depuis)" className="mb-5">{ps.map((p) => <div key={p.lotId} className="mb-2"><div className="text-sm font-semibold"><LotLink id={p.lotId} /></div><So2EstimeBloc lotId={p.lotId} /></div>)}</Sec> : null,
    fermentation: <FermentationSection contId={id} />,
    jauge: <JaugeSection contId={id} />,
    lots: <>{(R.contLiq || {})[id] ? <Sec title="Liqueur stockée" className="mb-5"><div data-cont-liqueur={id}><Notice tone="info">{`${liqCuveTexte({ ...R.preps[R.contLiq[id].prepId], remaining: R.contLiq[id].vol })} — la cuve ne reçoit pas de vin tant qu’il en reste ; pour la vider ou la transférer : Tirages › Préparer › Liqueurs de tirage.`}</Notice></div></Sec> : null}<Sec title={`Lots présents (${ps.length})`} className="mb-5">
      <Tbl rows={ps.map((p) => ({ ...p, id: p.portionId }))} empty="Contenant vide." onRow={(p) => showLot(p.lotId)} cols={[
        { h: 'Lot', r: (p) => <LotLink id={p.lotId} /> }, { h: 'Désignation', cls: 'hm', r: (p) => (R.lots[p.lotId] || {}).designation }, { h: 'Stade', r: (p) => <StadeChip id={(R.lots[p.lotId] || {}).stade} compact /> }, { h: 'Revendication', r: (p) => <QChip id={(R.lots[p.lotId] || {}).qualif} /> }, { h: ECH.nom, r: (p) => <EChip info={lotEchelle(db, R, p.lotId)} compact /> },
        { h: 'Volume', cls: 'r', r: (p) => <span className="num">{fmtL(p.vol)}</span> }, { h: 'Part', cls: 'r hm', r: (p) => <span className="num">{pct(p.vol / (vol || 1))}</span> }, { h: 'Depuis', cls: 'hm', r: (p) => fmtDate(p.since) },
        { h: 'Agir', r: (p) => <div className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>{['intrant', 'transfert', 'jaugeage'].map((t) => <ActBtn key={t} type={t} portionId={p.portionId} />)}</div> },
      ]} />
    </Sec></>,
    composition: <Sec title="Composition du contenu" right={ps.length > 1 ? <span className="text-xs text-ink2">mélange de {ps.length} lots, au prorata des volumes</span> : null} className="mb-5"><CompBlock comp={comp} empty="Contenant vide : aucune composition." /></Sec>,
    intrants: <Sec title="Intrants du contenu (cumulés, lots d’origine inclus)" className="mb-5">
      {ps.map((p) => <DosesCumuleesTable key={p.lotId} lotId={p.lotId} titre={<><span>Doses cumulées du lot</span> <span translate="no">{(R.lots[p.lotId] || {}).code}</span> <span>(dose du produit par hL, lots d’origine au prorata)</span></>} />)}
      <Tbl rows={cumul.map((r, i) => ({ ...r, id: `${r.produitId}|${r.arrivageId}|${i}` }))} empty={ps.length ? 'Aucun intrant enregistré sur ces lots ni sur leurs lots d’origine.' : 'Contenant vide.'} cols={[
        { h: 'Produit', r: (r) => <b>{prodOf(db, r.produitId).nom}</b> }, { h: 'Lot fournisseur', r: (r) => r.numLot || '—' }, { h: 'Quantité cumulée', cls: 'r', r: (r) => <span className="num">{fmt(r.qty, 2)} {r.unite}</span> },
        { h: 'Doses à l’application', cls: 'r', r: (r) => { const t = dosesTexte(dosesDe(r), r.unite, [...r.lots].length > 1); return t ? <span className="num" title="Dose de chaque ajout, dans l’unité du produit, au volume traité ce jour-là">{t}</span> : '—'; } },
        { h: 'Lots concernés', r: (r) => <div className="flex flex-wrap gap-x-2">{[...r.lots].map((l) => <LotLink key={l} id={l} />)}</div> }, { h: 'Origine', cls: 'hm', r: (r) => (r.direct ? <Chip tone="info">appliqué sur le lot présent</Chip> : <Chip>lot d’origine</Chip>) },
        { h: '', r: (r) => (r.unauth ? <Chip tone="bad">non autorisé</Chip> : null) },
      ]} />
    </Sec>,
    ajouts: <Sec title="Ajouts d’intrants réalisés dans ce contenant" className="mb-5"><Tbl rows={apps.slice(0, 40)} empty="Aucun intrant enregistré." cols={[
      { h: 'Date', r: (a) => fmtDate(a.date) }, { h: 'Lot de vin', r: (a) => <LotLink id={a.lotId} /> }, { h: 'Produit', r: (a) => prodOf(db, a.produitId).nom }, { h: 'Quantité', cls: 'r', r: (a) => <span className="num">{fmt(a.qty, 2)} {a.unite}</span> },
      { h: 'Dose', cls: 'r', r: (a) => (a.dose != null ? <span className={cx('num', a.over && 'text-bad')}>{doseTexte(a.dose, a.unite)}</span> : '—') }, { h: 'Lot fournisseur', r: (a) => a.numLot || '—' },
    ]} /></Sec>,
    hygiene: <Sec title="Hygiène" right={<Btn size="sm" onClick={() => openHyg({ cibleType: 'contenant', cibleId: id })}>＋ Ajouter</Btn>}><Tbl rows={hyg.slice(0, 12)} empty="Aucune action d’hygiène." cols={[{ h: 'Date', r: (h) => fmtDate(h.date) }, { h: 'Action', r: (h) => lbl(db, 'actionsHygiene', h.actionId) }, { h: 'Produit', r: (h) => h.produit || '—' }, { h: 'Par', r: (h) => (Array.isArray(h.operateurs) && h.operateurs.length ? <OperateursChips ids={h.operateurs} /> : <span className="text-xs">{h.operateur || '—'}</span>) }]} /></Sec>,
    analyses: <Sec title="Analyses prélevées ici" right={ps.length ? <Btn size="sm" onClick={() => openAnalyse({ lotId: ps[0].lotId, contenantId: id })}>＋ Ajouter</Btn> : null}><AnalysesBulletinTbl rows={ans.slice(0, 12)} empty="Aucune analyse." cols={[{ h: 'Date', r: (a) => fmtDate(a.date) }, { h: 'Lot', r: (a) => <LotLink id={a.lotId} /> }, { h: 'Valeurs', r: (a) => Object.keys(a.valeurs).map((k) => `${(db.analysesParams.find((p) => p.id === k) || {}).nom} ${fmt(a.valeurs[k], (db.analysesParams.find((p) => p.id === k) || {}).dec || 0)}`).join(' · ') }]} /></Sec>,
    mouts: <MoutsRecusSection cid={id} />,
    documents: <Sec title="📎 Documents" className="mb-5" data-cont-docs={id}><DocsMateriel cible={{ type: 'contenant', id }} kind="contenant" titre={c.nom} /></Sec>, // 0.72.0-alpha.1
    degustations: <DegContenantBloc contId={id} />, // 0.120.0-alpha.1
    historique: <Sec title="Historique des opérations"><Tbl rows={ops.slice(0, 30)} empty="Aucune opération." cols={[{ h: 'Date', r: (o) => fmtDate(o.date) }, { h: 'Opération', r: (o) => <span className="inline-flex flex-wrap items-center gap-1"><Chip tone={OP_TONE[o.type]}>{opNom(o)}</Chip><GroupeChip x={o} /></span> }, { h: 'Détail', r: (o) => <OpResume db={db} R={R} op={o} /> }, { h: 'Opérateur(s)', r: (o) => <OperateursChips ids={o.operateurs} /> }, { h: '', r: (o) => <WarnChip n={(R.warn[o.id] || []).length} verified={o.verifie} /> }]} /></Sec>,
  };
  return (
    <Sheet title={c.nom} sub={`${lbl(db, 'typesContenant', c.type)} · ${lbl(db, 'matieres', c.matiere)}${c.fabricant || c.annee ? ` · fabriqué${c.fabricant ? ` par ${c.fabricant}` : ''}${c.annee ? ` en ${c.annee}` : ''}` : ''}${db.sites.length > 1 ? ` · ${siteName(db, c.siteId)}` : ''}`} onClose={onClose} onBack={onBack} backLabel={backLabel} onCloseAll={onCloseAll} wide
      footer={<><Btn kind="danger" onClick={del} className="mr-auto" disabled={!!horsSites} title={horsSites || undefined}>Supprimer</Btn><Btn onClick={() => setEtiq(true)} title="Étiquette QR de ce contenant (fiche ouverte d’un scan)">🏷 Étiquette QR</Btn><Btn onClick={() => openReport({ kind: 'cont', ids: [id] })}>🖨 Rapport…</Btn><Btn disabled={!!horsSites} title={horsSites || undefined} data-cont-operations="" onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); openMenu(id, r.left, r.top - 8, true); }}>Opérations ▾</Btn><Btn disabled={!!horsSites} title={horsSites || undefined} onClick={() => act((d) => contSave(d, { ...c, statut: c.statut === 'archive' ? 'actif' : 'archive' }, id), c.statut === 'archive' ? 'Contenant réactivé.' : 'Contenant archivé.')}>{c.statut === 'archive' ? 'Réactiver' : 'Archiver'}</Btn><Btn kind="primary" disabled={!!horsSites} title={horsSites || undefined} data-cont-modifier="" onClick={() => editCont(id)}>Modifier</Btn></>}>
      <SitesHorsNotice kind="contenant" x={c} />
      {c.statut !== 'archive' && !contEstCadre(db, c) && !horsSites ? <IaSaisieContenant contId={id} /> : null}
      <CadreFicheBloc c={c} />
      <LiesCuveBloc contId={id} />{/* 0.170.0-alpha.1 */}
      <div className="mb-5 flex flex-wrap items-center gap-5">
        <ContainerGlyph db={db} R={R} c={c} width={Math.max(96, tileSize(db, c).sw)} />
        <dl className="kv"><dt>Contenu</dt><dd className="num">{fmtL(vol)} / {fmtL(c.volMax)} ({pct(vol / c.volMax)})</dd><dt>Statut</dt><dd>{c.statut === 'archive' ? 'Archivé' : 'Actif'}</dd>
          {ps.length ? <><dt>Stade</dt><dd className="flex flex-wrap gap-1" data-stade-cuve="">{uniq(ps.map((p) => (R.lots[p.lotId] || {}).stade).filter(Boolean)).map((st) => <StadeChip key={st} id={st} />)}</dd><dt>Revendication</dt><dd className="flex flex-wrap gap-1">{uniq(ps.map((p) => (R.lots[p.lotId] || {}).qualif)).map((qq) => <QChip key={qq} id={qq} />)}</dd><dt>{ECH.nom}</dt><dd><EChip info={ei} /></dd></> : null}
          <dt>Apparence</dt><dd className="flex items-center gap-2"><span className="swatch" style={{ background: mat.couleur }} />{lbl(db, 'matieres', c.matiere)} · {formeLabel(formeOf(db, c))}</dd>
          {!c.compDe ? <><dt>Zone</dt><dd className="flex flex-wrap items-center gap-2">{zoneDuCont ? <span data-cont-zone="" translate="no">{zoneDuCont.label || '—'}</span> : <span className="text-ink2">Hors zone</span>}<Btn size="sm" className="no-print" onClick={() => rangerZone([id])} data-cont-zone-changer="">{zoneDuCont ? '📍 Changer' : '📍 Ranger dans une zone'}</Btn></dd>
          <dt>Plan de cave</dt><dd className="flex flex-wrap items-center gap-2"><span data-cont-plan={contHorsPlan(c) ? 'masque' : 'affiche'}>{contHorsPlan(c) ? 'Masqué du plan' : 'Affiché sur le plan'}</span><Btn size="sm" className="no-print" onClick={() => act((d) => contsPlanMasquer(d, [id], !contHorsPlan(c)), contHorsPlan(c) ? 'Contenant remis sur le plan.' : 'Contenant masqué du plan : il reste dans les cartes et la liste.')} data-cont-plan-changer="">{contHorsPlan(c) ? '👁 Remettre sur le plan' : '🙈 Masquer du plan'}</Btn>{contHorsPlan(c) ? null : <ContPlanIci id={id} />}</dd></> : null}
          {c.fut && futResume(c) ? <><dt>Fût</dt><dd data-cont-fut=""><FutResume c={c} /></dd></> : null}<MpContLigne c={c} />{c.notes ? <><dt>Notes</dt><dd>{c.notes}</dd></> : null}</dl>
        {R.capOver[id] ? <Notice tone="bad" title="À vérifier">Le volume dépasse la capacité maximale du contenant.</Notice> : null}
        <div className="ml-auto flex flex-wrap gap-1 self-start no-print"><Btn size="sm" onClick={() => setCalc('so2')} disabled={!ps.length} title="SO₂ moléculaire, enrichissement">🧪 Calculs</Btn><Btn size="sm" onClick={() => setPerso(true)} title="Rubriques affichées et leur ordre">⚙ Personnaliser la fiche</Btn></div>
      </div>
      <RubriquesRendu dispo={dispo} blocs={blocs} paires={[['hygiene', 'analyses']]} />
      {perso ? <FicheRubriquesSheet kind="cont" onClose={() => setPerso(false)} /> : null}
      {calc ? <CalculsSheet contId={id} onglet={calc} onClose={() => setCalc(null)} /> : null}
      {etiq ? <EtiquettesSheet contIds={[id]} onClose={() => setEtiq(false)} /> : null}
    </Sheet>
  );
}
function ActBtn({ type, portionId }) { const { camp, openOp, R } = useApp(); const hs = useSites().raison('contenant', ((R.pinfo || {})[portionId] || {}).contenantId || ''); if (hs) return null; /* 0.201.0-alpha.1 : hors de ses sites */ return <Btn size="sm" disabled={camp.figee} onClick={() => openOp(type, { portionId })} title={OP_LABELS[type]}>{actBtnLibelle(type)}</Btn>; }
// 0.95.0-alpha.2 : bouton compact — un nom du catalogue trop long (« Ajout d’intrants ou d’auxiliaires technologiques ») laisse la place au nom court du comportement
const actBtnLibelle = (type) => { const l = OP_LABELS[type] || ''; return l.length > 24 ? opBaseLabel(type) : l; };
