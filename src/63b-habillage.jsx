/* ============ DÉGORGEMENT › HABILLAGE ET MISE EN CARTON / EXPÉDITION (0.41.0-alpha.1) ============
   0.74.0-alpha.1 : « 🖨 Fiche à remplir » (formulaire), « 🖨 » par ligne et fiche de la sélection (habillages choisis).
   Habillage : sous-lot d'un lot fini (bouteilles habillées, date, heure, code) ; un même lot fini peut être habillé plusieurs fois.
   Réétiquetage : nouvel habillage d'un lot déjà habillé — le précédent reste intact, le lien est gardé.
   Mise en carton / expédition : bouteilles d'un lot habillé (ou d'un lot fini) mises en carton, avec cartons, destinataire et référence.
   Le code suit la règle de codification du stade (Paramètres › Codification des lots), sinon H26-001 / C26-001 ; toujours modifiable. */

// changer le code d'un lot à la main (exception, réétiquetage) : motif exigé, l'ancien code reste cherchable
function RenommerLot({ kind, id, code, onFin }) {
  const { act, uid } = useApp(); const [c, setC] = useState(code || ''); const [m, setM] = useState('');
  return (<FormSheet title={`Changer le code — ${code}`} sub="L’ancien code est gardé et reste cherchable en traçabilité." onClose={onFin} onSave={() => { const r = act((d) => lotRenommer(d, kind, id, c, m, uid), 'Code du lot changé.'); if (r && r.ok) onFin(); }}>
    <Field label="Nouveau code"><TI value={c} onChange={setC} aria-label="Nouveau code" /></Field>
    <Field label="Motif"><TI value={m} onChange={setM} placeholder="ex. réétiquetage, erreur de saisie" aria-label="Motif du changement de code" /></Field>
  </FormSheet>);
}
const habSourceNom = (db, s) => { const x = habillageSource(db, s); return x ? x.code : '—'; };
function HabillageForm({ type, editId, preset, onClose, source, onFait }) {
  const { db, R, defaultDate, moi, uid, openEnsuite } = useApp(); const act = useActFiche(); const old = editId ? habillages(db).find((h) => h.id === editId) : null; const T = old ? old.type : type;
  const stade = T === 'carton' ? 'expedition' : 'habillage';
  const [f, setF] = useState(() => (old ? { ...old, champs: champsEtat(old), consommables: consoVersForm(old.consommables), codifChoix: { ...((old.codif || {}).choix || {}) }, codifAuto: null } : formulaireDefauts(db, T, T, { champs: {}, type: T, date: defaultDate, heure: '', source: null, nb: '', code: '', designation: '', notes: '', operateurs: moi ? [moi] : [], nbCartons: '', parCarton: T === 'carton' ? '6' : '', destinataire: '', ref: '', codifChoix: {}, ...(preset || {}) })));
  const FP = useFormPropre(T, T, f, setF, old); // 0.179.0-alpha.1 : formulaire personnalisable (« Habillage », « Mise en carton »)
  const upd = (p) => setF((x) => ({ ...x, ...p }));
  const sources = useMemo(() => {
    const L = []; const libre = (s) => habillageRestant(db, s, T, old && old.id, f.date);
    finisPour(db, source).forEach((x) => { const s = { type: 'fini', id: x.id }; const n = libre(s); if (n > 0 || (old && old.source.id === x.id)) L.push({ value: `fini:${x.id}`, label: `${x.code} · lot fini · ${fmt(n)} flacon(s) libre(s)`, donnee: true }); });
    habillagesPour(db, source).filter((h) => h.type !== 'carton' && (!old || h.id !== old.id)).forEach((h) => { const s = { type: 'habillage', id: h.id }; const n = libre(s); if (n > 0 || (old && old.source.id === h.id)) L.push({ value: `habillage:${h.id}`, label: `${h.code} · ${T === 'carton' ? 'habillé' : 'à réétiqueter'} · ${fmt(n)} flacon(s) libre(s)`, donnee: true }); });
    return blocOptions(db, L, (v) => { const [t, id] = v.split(':'); const y = t === 'fini' ? { id } : habillageFini(db, (db.habillages || []).find((h) => h && h.id === id) || {}); return y ? ['fini', y.id] : null; }); // 0.199.0-alpha.1
  }, [db, T, old, source, f.date]);
  const srcVal = f.source ? `${f.source.type}:${f.source.id}` : '';
  const choisirSource = (v) => { const [t, id] = v.split(':'); const s = id ? { type: t, id } : null; upd({ source: s, ...(s && !old && !f.nb ? { nb: String(habillageRestant(db, s, T, null, f.date)) } : {}) }); };
  const ctx = useMemo(() => codifCtxHabillage(db, R, { ...f, id: old && old.id, choix: f.codifChoix }), [db, R, f, old]);
  const regle = codifActif(db, stade, f.date);
  useEffect(() => { if (old || regle || f.codifAuto === null) return; const c = habillageCodeDefaut(db, T, f.date); if (!f.code || f.code === f.codifAuto) upd({ code: c, codifAuto: c }); }, [f.date, regle]);
  const expedie = !!(old && Array.isArray((habDe(db, old.id) || {}).expeditions) && habDe(db, old.id).expeditions.length); // 0.165.0-alpha.1 : expéditions saisies à part
  const habDonnees = () => {
    const g = regle ? codifGenerer(db, stade, ctx) : null; const keep = old && old.codif && old.code === String(f.code).trim() ? old.codif : null;
    const tr = keep || codifTrace(g, String(f.code || '').trim(), f.codifChoix); const { codifAuto, codifChoix, ...h } = f;
    return { ...h, ...(tr ? { codif: tr } : { codif: undefined }), nbCartons: T === 'carton' && !hasNum(f.nbCartons) && num(f.parCarton) > 0 && num(f.nb) > 0 ? String(Math.ceil(num(f.nb) / num(f.parCarton))) : f.nbCartons };
  };
  const enregistrer = () => {
    if (!FP.verifier()) return;
    const r = act((d) => habillageSave(d, habDonnees(), old && old.id, { par: uid }), old ? 'Opération modifiée.' : T === 'carton' ? 'Mise en carton enregistrée.' : 'Habillage enregistré.');
    if (r && r.ok) { onClose(); if (onFait) onFait(); if (!old) ensuiteApres(db, T, f, { id: r.id }, openEnsuite); } // 0.196.0-alpha.1 : « Ensuite ? »
  };
  return (<FormSheet title={`${old ? 'Modifier — ' : ''}${T === 'carton' ? 'Mise en carton / expédition' : 'Habillage'}`} sub={T === 'carton' ? 'Flacons habillés (ou dégorgés) mis en carton : cartons, destinataire, référence.' : 'Flacons d’un lot fini habillés (ou réétiquetés) : un lot habillé, avec son code.'} onClose={onClose} onSave={enregistrer} wide extraFooter={<FicheBrouillonBtn coll="habillages" kind="habillage" save={(d) => habillageSave(d, habDonnees(), old && old.id, { par: uid })} editId={old && old.id} partiel={{ ...f, type: T }} />}>
    <FormCfgCtx.Provider value={FP.cfgv}>{FP.barre}
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
      <CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} aria-label="Date" /></CF>
      <CF k="heure" label="Heure"><TI value={f.heure || ''} onChange={(v) => upd({ heure: v })} placeholder="hh:mm" aria-label="Heure" /></CF>
      <CF k="srcLot" label={T === 'carton' ? 'Lot mis en carton' : 'Lot habillé'} className="sm:col-span-2"><SI value={srcVal} onChange={choisirSource} placeholder="Lot…" options={sources} aria-label="Lot source" /></CF>
      <CF k="nb" label="Flacons"><NI entier value={f.nb} onChange={(v) => upd({ nb: v })} aria-label="Nombre de flacons" /></CF>
    </div>
    {FP.debut}
    {T === 'carton' ? <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
      <CF k="parCarton" label="Flacons par carton"><NI entier value={f.parCarton} onChange={(v) => upd({ parCarton: v })} aria-label="Flacons par carton" /></CF>
      <CF k="nbCartons" label="Cartons" help={num(f.parCarton) > 0 && num(f.nb) > 0 ? `Calculé : ${Math.ceil(num(f.nb) / num(f.parCarton))}` : undefined}><NI entier value={f.nbCartons} onChange={(v) => upd({ nbCartons: v })} aria-label="Nombre de cartons" /></CF>
      {expedie ? null : <><CF k="destinataire" label="Destinataire" help="Avec un destinataire, les cartons sont expédiés à cette date. Laissez vide pour les garder en stock."><TI value={f.destinataire} onChange={(v) => upd({ destinataire: v })} aria-label="Destinataire" /></CF>
      <CF k="ref" label="Référence (commande, DAE…)"><TI value={f.ref} onChange={(v) => upd({ ref: v })} aria-label="Référence" /></CF></>}
    </div> : null}
    {expedie ? <HabExpeditionsListe id={old.id} /> : null}{old ? <HabRecusListe id={old.id} /> : null}
    {T === 'carton' && !expedie ? <PcCompteCase type="carton" f={f} upd={upd} old={old} /> : null}
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
      <CF k="code" label="Code du lot"><TI value={f.code} onChange={(v) => upd({ code: v })} aria-label="Code du lot" /></CF>
      <CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => upd({ designation: v })} placeholder="ex. Brut — étiquette export" /></CF>
    </div>
    {emplacements(db).some((e) => !e.masque) ? <Field label={T === 'carton' ? 'Emplacement des cartons' : 'Emplacement des flacons habillés'} help="Facultatif : où ils sont rangés à cette date." champ="placeId"><PlaceSelect value={f.placeId || ''} onChange={(v) => upd({ placeId: v })} vide="Sans emplacement" placeholder="Emplacement…" data-hab-place="" /></Field> : null}{/* 0.181.0-alpha.1 */}
    <CodifCode db={db} Rd={R} type={stade} f={f} upd={upd} old={old} stadeFixe={stade} ctxFixe={ctx} />
    <ConsoChamps f={f} upd={upd} genre={T} sauf={old && old.id} />
    {FP.fin}
    <CF k="operateurs" bare><OperateursPicker value={f.operateurs} onChange={(v) => upd({ operateurs: v })} /></CF>
    <CF k="notes" label="Notes"><TA value={f.notes} onChange={(v) => upd({ notes: v })} rows={2} /></CF>
    </FormCfgCtx.Provider>{FP.editeur}
  </FormSheet>);
}
// 0.179.0-alpha.1 : champs ajoutés au formulaire, sous le code (donnée de l'exploitation)
function HabChamps({ h }) { const t = champsTexte(h, true); return t ? <span className="block text-xs text-ink2" translate="no" data-hab-champs={h.id}>{t}</span> : null; }
function HabillageSec({ source }) {
  const { db, camp, confirm, act, showFini, setTab } = useApp(); const lect = useLectureSeule('degorgement'); const [form, setForm] = useState(null); const [exp, setExp] = useState(null); const [ren, setRen] = useState(null); const [sel, setSel] = useState([]); // 0.74.0-alpha.1 : opérations choisies pour une fiche d'enregistrement
  const ailleurs = source ? habillages(db).length - habillagesPour(db, source).length : 0; const finisN = finisPour(db, source).length;
  const H = [...habillagesPour(db, source)].sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.code).localeCompare(String(a.code)));
  const enStock = (h) => h.type === 'carton' && habStock(db, { type: 'habillage', id: h.id }) > 0; const selExp = sel.filter((id) => H.some((h) => h.id === id && enStock(h))); // 0.165.0-alpha.1 : cartons à expédier
  const suppr = async (h) => { if (await confirm({ title: `Supprimer « ${h.code} » ?`, body: 'Cette suppression est définitive.', ok: 'Supprimer', danger: true })) act((d) => habillageDelete(d, h.id), 'Opération supprimée.'); };
  return (<Sec title="Habillage & mise en carton" right={lect || camp.figee ? null : <><Btn kind="primary" disabled={!finisN} onClick={() => setForm({ type: 'habillage' })}>＋ Habillage</Btn><Btn disabled={!finisN} onClick={() => setForm({ type: 'carton' })}>＋ Mise en carton</Btn></>}>
    <div data-habillages="">
      <HabIncoherencesNotice /><HabEntamesNotice ids={H.map((h) => h.id)} lecture={lect || camp.figee} />
      {sel.some((id) => H.some((h) => h.id === id)) ? <div className="mb-2 flex flex-wrap justify-end gap-1" data-hab-fiche-sel="">{!lect && !camp.figee && selExp.length ? <Btn kind="primary" onClick={() => setExp(selExp)} data-hab-expedier-sel={selExp.length}>{`🚚 Expédier la sélection (${selExp.length})`}</Btn> : null}<FicheEntiteBtn kind="habillage" ids={sel.filter((id) => H.some((h) => h.id === id))} label={`🖨 Fiche de la sélection (${sel.filter((id) => H.some((h) => h.id === id)).length})`} /></div> : null}
      <Tbl rows={H} id="habillages" dates={(h) => h.date} empty={H.length ? 'Aucun habillage ni mise en carton pour ces critères.' : <VideAction data="habillages" titre="Aucun habillage ni mise en carton enregistré" texte={finisN ? 'Enregistrez l’habillage d’un lot fini, puis sa mise en carton : le stock et la traçabilité les suivent.' : 'Il faut d’abord un lot fini : un dégorgement, une mise en flacons ou une réception de flacons.'} action="＋ Habillage" onAction={lect || camp.figee || !finisN ? null : () => setForm({ type: 'habillage' })} />} cols={[
        { h: <span className="sr-only">Choisir</span>, r: (h) => <input type="checkbox" checked={sel.includes(h.id)} onChange={(e) => setSel((x) => (e.target.checked ? [...x, h.id] : x.filter((y) => y !== h.id)))} aria-label={`Choisir ${h.code || ''}`} data-hab-choisir={h.id} /> },
        { h: 'Opération', r: (h) => (h.type === 'carton' ? 'Mise en carton' : h.source && h.source.type === 'habillage' ? 'Réétiquetage' : 'Habillage') },
        { h: 'Code', r: (h) => <><b translate="no">{h.code}</b><HabChamps h={h} /></> }, { h: 'Date', r: (h) => <span className="num">{fmtDate(h.date)}{h.heure ? ` ${h.heure}` : ''}</span> },
        { h: 'Lot d’origine', r: (h) => { const f = habillageFini(db, h); return <span translate="no">{habSourceNom(db, h.source)}{f && !(h.source.type === 'fini') ? <button type="button" className="ml-1 text-xs text-ink2 underline" onClick={() => showFini(f.id)}>{f.code}</button> : null}</span>; } },
        { h: 'Flacons', cls: 'r', r: (h) => <span className="num">{fmt(h.nb)}</span> },
        { h: 'Cartons', cls: 'r', r: (h) => (h.type === 'carton' ? <span className="num">{h.nbCartons != null ? fmt(h.nbCartons) : '—'}</span> : <span className="text-ink2">—</span>) },
        { h: 'En stock', r: (h) => <><HabStockCellule h={h} /><FlaconsRangTexte s={{ type: 'habillage', id: h.id }} compact /></> }, { h: 'Destinataire', r: (h) => (h.destinataire ? <span className="text-sm" translate="no">{[h.destinataire, h.ref].filter(Boolean).join(' · ')}</span> : <span className="text-ink2">—</span>) },
        { h: 'Opérateur(s)', r: (h) => <OperateursChips ids={h.operateurs} /> },
        { h: '', r: (h) => (lect ? <FicheEntiteBtn kind="habillage" ids={[h.id]} label="🖨" /> : <LigneActions titre={h.code} onModifier={() => setForm({ editId: h.id, type: h.type })} onSupprimer={() => suppr(h)} avant={<><FicheEntiteBtn kind="habillage" ids={[h.id]} label="🖨" /><TitreBoutonHab hab={h} />
          {!camp.figee && enStock(h) ? <Btn size="sm" onClick={() => setExp([h.id])} data-hab-expedier-ouvrir={h.id}>Expédier…</Btn> : null}
          {h.type !== 'carton' ? <Btn size="sm" onClick={() => setForm({ type: 'carton', preset: { source: { type: 'habillage', id: h.id }, nb: String(habillageRestant(db, { type: 'habillage', id: h.id }, 'carton')) } })}>Mettre en carton</Btn> : null}</>}>{(fermer) => (<>
          {h.type !== 'carton' ? <MenuItem ic="🏷" onClick={() => { fermer(); setForm({ type: 'habillage', preset: { source: { type: 'habillage', id: h.id }, nb: String(habillageRestant(db, { type: 'habillage', id: h.id }, 'habillage')) } }); }}>Réétiqueter</MenuItem> : null}
          <MenuItem ic="✎" onClick={() => { fermer(); setRen(h); }}>Changer le code</MenuItem></>)}</LigneActions>) }]} />
      {ailleurs ? <p className="help mt-2" data-habillages-ailleurs={ailleurs}>{source === 'mise' ? `${ailleurs} habillage(s) ou mise(s) en carton de lots dégorgés : ` : `${ailleurs} habillage(s) ou mise(s) en carton de vins mis en flacons : `}<button type="button" className="linkish" onClick={() => setTab(source === 'mise' ? 'degorgement' : 'mise', 'habillage')}>{source === 'mise' ? 'voir dans Dégorgement' : 'voir dans Mise en flacons'}</button>.</p> : null}
      <p className="help mt-2">Un réétiquetage crée un nouveau lot habillé lié au précédent, qui reste intact. Le code suit la règle « Habillage » ou « Mise en carton » de Paramètres › Codification des lots.</p>
    </div>
    {form ? <HabillageForm type={form.type} editId={form.editId} preset={form.preset} source={source} onClose={() => setForm(null)} /> : null}
    {exp ? <HabExpedierSheet ids={exp} onClose={() => { setExp(null); setSel([]); }} /> : null}
    {ren ? <RenommerLot kind="habillage" id={ren.id} code={ren.code} onFin={() => setRen(null)} /> : null}
  </Sec>);
}

// codes d'un lot : code chez le fournisseur, anciens codes (cherchables), règle de codification ; changer le code (lot fini, habillage)
function CodesLot({ kind, x }) {
  const { db } = useApp(); const lect = useLectureSeule(kind === 'lot' ? 'cuverie' : 'degorgement'); const [ren, setRen] = useState(false);
  if (!x) return null; const P = x.codesPrecedents || []; const c = x.codif; const st = c ? codifStadeDef(c.stade) : null;
  if (!P.length && !x.codeFournisseur && !c && kind === 'lot') return null;
  return (<div className="mb-5 flex flex-wrap items-center gap-2 text-sm" data-codes-lot="">
    {x.codeFournisseur ? <Chip>Code chez le fournisseur : <b translate="no">{x.codeFournisseur}</b></Chip> : null}
    {c && st ? <Chip>🏷 {st.label}{c.manuel ? ' · modifié à la main' : ''}</Chip> : null}
    {P.map((p, i) => <Chip key={i} title={[p.motif, p.jusquau ? `jusqu’au ${fmtDate(p.jusquau)}` : ''].filter(Boolean).join(' — ')}>Ancien code : <span translate="no">{p.code}</span></Chip>)}
    {kind !== 'lot' && !lect ? <Btn size="sm" onClick={() => setRen(true)}>Changer le code</Btn> : null}
    {ren ? <RenommerLot kind={kind} id={x.id} code={x.code} onFin={() => setRen(false)} /> : null}
  </div>);
}
function HabillagesDuFini({ fini }) {
  const { db } = useApp(); const H = habillages(db).filter((h) => { const f = habillageFini(db, h); return f && f.id === fini.id; });
  if (!H.length) return null;
  return (<Sec title="Habillages et mises en carton" className="mb-5"><Tbl rows={H} cols={[{ h: 'Opération', r: (h) => (h.type === 'carton' ? 'Mise en carton' : h.source.type === 'habillage' ? 'Réétiquetage' : 'Habillage') }, { h: 'Code', r: (h) => <><b translate="no">{h.code}</b><HabChamps h={h} /></> }, { h: 'Date', r: (h) => <span className="num">{fmtDate(h.date)}</span> }, { h: 'Flacons', cls: 'r', r: (h) => <span className="num">{fmt(h.nb)}</span> }, { h: 'En stock', r: (h) => <HabStockCellule h={h} /> }, { h: 'Destinataire', r: (h) => (h.destinataire ? <span translate="no">{h.destinataire}</span> : '—') }]} />
    <p className="help mt-1" data-fini-reste="">Encore à habiller ou à mettre en carton : {fmt(habillageRestant(db, { type: 'fini', id: fini.id }, 'habillage'))} flacon(s).</p></Sec>);
}
