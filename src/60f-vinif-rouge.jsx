/* ============ VINIFICATION EN ROUGE : PRESSOIR › « 🍷 ENCUVAGE & ÉCOULAGE » (0.53.0-alpha.1) ============
   0.74.0-alpha.1 : « 🖨 Fiche à remplir » (encuvage, écoulage, pressurage des marcs).
   Encuvage depuis les pesées (volume estimé par le rendement de chaque cépage), écoulage (vin de goutte mesuré), pressurage des marcs
   (vin de presse mesuré), recalage tracé, bilan (rendement réel). Moteur : 16wc-vinif-rouge.js. */
const rougeOptsCuves = (db) => (db.contenants || []).filter((c) => !c.archive).map((c) => ({ value: c.id, label: contName(db, c.id) }));
function VinifRougeView() {
  const { db, R, act, camp, showLot, confirm } = useApp(); const lect = useLectureSeule('pressoir');
  const [form, setForm] = useState(null);
  const V = useMemo(() => vendangesEnCuve(db, R), [db, R]);
  const E = useMemo(() => (db.ops || []).filter((o) => estEncuvage(o) && o.date >= camp.debut && o.date <= camp.fin).sort((a, b) => (a.date < b.date ? 1 : -1)).map((o) => rougeBilan(db, R, o.id)).filter(Boolean), [db, R, camp]);
  const suppr = (o) => opSupprimerDemander({ db, confirm, act }, o, { titre: 'Supprimer cet encuvage ?', corps: 'Les kilos reviennent aux pesées et le lot de vendange est retiré (refusé si un écoulage le suit).', msg: 'Encuvage supprimé.' }); // 0.58.0-alpha.2
  return (
    <div className="space-y-4" data-vinif-rouge="">
      <Aide id="vinif-rouge" resume="Vendange rouge mise en cuve, puis vin de goutte et vin de presse.">
        <span>L’encuvage prend les kilos des pesées et met la vendange en cuve avec un volume estimé (rendement en litres pour 100 kg de chaque cépage, à vérifier, réglé dans Paramètres › Calculs œnologiques). L’écoulage sépare le vin de goutte, mesuré ; le pressurage des marcs donne le vin de presse, mesuré. Le volume estimé est recalé sur les mesures (jaugeage tracé, jamais compté comme perte) et le rendement réel s’affiche.</span>
      </Aide>
      {lect || camp.figee ? null : <div className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => setForm({ type: 'encuvage' })} data-encuvage-nouveau="">＋ Encuvage</Btn></div>}
      <Sec title="Vendanges en cuve">
        <Tbl rows={V} empty="Aucune vendange en cuve." cols={[
          { h: 'Cuve', r: (x) => <b translate="no">{contName(db, x.portion.contenantId)}</b> }, { h: 'Lot', r: (x) => <button type="button" className="linkish" onClick={() => showLot(x.lot.id)} translate="no">{x.lot.code}</button> },
          { h: 'Encuvée le', r: (x) => (x.encuvage ? fmtDate(x.encuvage.date) : '') }, { h: 'Kilos', cls: 'r', r: (x) => (x.encuvage ? <span className="num">{fmt((x.encuvage.encuvage || {}).kg)}</span> : '') },
          { h: 'Volume en cuve', cls: 'r', r: (x) => <span className="num">{fmtL(x.portion.vol)}</span> },
          { h: '', r: (x) => (lect || camp.figee ? null : <span className="flex flex-wrap gap-1"><Btn size="sm" onClick={() => setForm({ type: 'ecoulage', portionId: x.portion.id })} data-ecouler={x.portion.id}>Écouler…</Btn><Btn size="sm" onClick={() => setForm({ type: 'pressurage_marcs', portionId: x.portion.id })} data-presser={x.portion.id}>Presser les marcs…</Btn></span>) }]} />
      </Sec>
      <Sec title="Encuvages de la campagne" right={<ImprimerListe nom="encuvages" titre="Encuvage et écoulage" sub={`Campagne ${camp.nom || ''} · ${E.length} encuvage(s)`} sections={() => [
        { titre: 'Vendanges en cuve', head: ['Cuve', 'Lot', 'Encuvée le', 'Kilos', 'Volume en cuve'], rows: V.map((x) => [contName(db, x.portion.contenantId), x.lot.code, x.encuvage ? fmtDate(x.encuvage.date) : '', x.encuvage ? fmt((x.encuvage.encuvage || {}).kg) : '', fmtL(x.portion.vol)]), vide: 'Aucune vendange en cuve.' },
        { titre: 'Encuvages de la campagne', head: ['Date', 'Lot', 'Kilos', 'Estimé', 'Goutte', 'Presse', 'Rendement réel', 'Écart à l’estimation'], rows: E.map((b) => [fmtDate(b.op.date), ((b.op.fractions || [])[0] || {}).code || '', fmt(b.kg), fmtL(b.estimeL), b.goutteL ? fmtL(b.goutteL) : '—', b.presseL ? fmtL(b.presseL) : '—', b.rendementReel != null ? `${fmt(b.rendementReel, 1)} L/100 kg` : 'en cours', b.ecartL != null ? `${b.ecartL >= 0 ? '+' : ''}${fmtL(b.ecartL)}` : '']), vide: 'Aucun encuvage.' }]} />}>{/* 0.58.0-alpha.2 */}
        <Tbl rows={E} empty="Aucun encuvage." cols={[
          { h: 'Date', r: (b) => fmtDate(b.op.date) }, { h: 'Lot', r: (b) => <span translate="no">{((b.op.fractions || [])[0] || {}).code}</span> }, { h: 'Kilos', cls: 'r', r: (b) => <span className="num">{fmt(b.kg)}</span> },
          { h: 'Estimé', cls: 'r', r: (b) => <span className="num">{fmtL(b.estimeL)}</span> }, { h: 'Goutte', cls: 'r', r: (b) => <span className="num">{b.goutteL ? fmtL(b.goutteL) : '—'}</span> }, { h: 'Presse', cls: 'r', r: (b) => <span className="num">{b.presseL ? fmtL(b.presseL) : '—'}</span> },
          { h: 'Rendement réel', cls: 'r', r: (b) => (b.rendementReel != null ? <span className="num" data-rendement-reel="">{`${fmt(b.rendementReel, 1)} L/100 kg`}</span> : <Chip>en cours</Chip>) },
          { h: 'Écart à l’estimation', cls: 'r', r: (b) => (b.ecartL != null ? <span className="num">{`${b.ecartL >= 0 ? '+' : ''}${fmtL(b.ecartL)}`}</span> : '') },
          { h: '', r: (b) => (lect || camp.figee ? null : <span className="flex gap-1"><Btn size="sm" onClick={() => setForm({ type: 'encuvage', editId: b.op.id })}>Modifier</Btn><Btn size="sm" kind="ghost" onClick={() => suppr(b.op)}>Supprimer</Btn></span>) }]} />
      </Sec>
      {form && form.type === 'encuvage' ? <EncuvageForm editId={form.editId} onClose={() => setForm(null)} /> : null}
      {form && form.type !== 'encuvage' ? <RougeSortieForm sousType={form.type} portionId={form.portionId} editId={form.editId} onClose={() => setForm(null)} /> : null}
    </div>
  );
}
function EncuvageForm({ editId, onClose, reprise }) {
  const { db, defaultDate, moi } = useApp(); const act = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null;
  const [f, setF] = useState(() => (reprise ? reprise.f : formPropreInit(db, 'encuvage', 'encuvage', old ? { date: old.date, heure: old.heure || '', contenantId: ((old.fractions || [])[0] || {}).contenantId || '', code: ((old.fractions || [])[0] || {}).code || '', designation: String((old.parentSpec || {}).designation || '').replace(/ – marc$/, ''), charges: Object.fromEntries((old.charges || []).map((c) => [c.apportId, String(c.kg)])), rendements: Object.fromEntries(Object.entries((old.encuvage || {}).rendements || {}).map(([k, v]) => [k, String(v).replace('.', ',')])), couleur: old.couleur || '', notes: old.notes || '', operateurs: old.operateurs || [] }
    : { date: defaultDate, heure: '', contenantId: '', code: nextCode(db, 'V', defaultDate), designation: '', couleur: '', charges: {}, rendements: {}, notes: '', operateurs: moi ? [moi] : [] }, old)));
  const fermer = useSaisieReprise(EncuvageForm, { editId }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const FP = useFormPropre('encuvage', 'encuvage', f, setF, old); // 0.115.0-alpha.1
  const R0 = useMemo(() => replay(old ? { ...db, ops: db.ops.filter((o) => o.id !== editId) } : db, f.date), [db, f.date, editId]);
  const apports = Object.values(R0.raisins || {}).filter((r) => r.kg - r.used > 0.5 || f.charges[r.id] != null).sort((a, b) => (a.date < b.date ? 1 : -1));
  const charges = Object.entries(f.charges).filter(([, kg]) => num(kg) > 0).map(([apportId, kg]) => ({ apportId, kg: num(kg) }));
  const ceps = uniq(charges.flatMap((c) => apportCepages(R0.raisins[c.apportId])).filter(Boolean)); // 0.71.0-alpha.1 : complantation
  const rend = Object.fromEntries(ceps.map((c) => [c, hasNum(f.rendements[c]) ? num(f.rendements[c]) : rougeRendement(db, c)]));
  const est = encuvageEstimation(db, R0, charges, rend);
  const couleurP = encuvageCouleur(db, R0, charges); const couleur = f.couleur || couleurP; // 0.203.0-alpha.1 : proposée d'après les cépages
  const ctxC = useMemo(() => codifCtxEncuvage(db, { ...f, couleur, charges }, old), [db, f, couleur, old]); // 0.62.0-alpha.1 : règle « vendange_cuve »
  const actDep = useActDependants(); // 0.58.0-alpha.2 : modification qui touche des opérations dépendantes → confirmation
  const cuveSeule = useMemo(() => cuveVideSeule(db, R0), [db, R0]); const cuveOffice = useChoixSeul(f.contenantId, (v) => set('contenantId', v), cuveSeule, !old); // 0.203.0-alpha.1 (L6c-01)
  const enregistrer = () => actDep((d, o) => encuvageSave(d, { ...f, couleur, charges, rendements: rend }, editId, o), editId ? 'Encuvage modifié.' : 'Vendange mise en cuve.', !!editId);
  return (
    <Sheet wide title={editId ? 'Modifier l’encuvage' : 'Encuvage de la vendange'} sub="Vendange mise en cuve : volume estimé, recalé à l’écoulage et au pressurage des marcs." onClose={fermer}
      footer={<><FicheBrouillonBtn save={(d) => encuvageSave(d, { ...f, couleur, charges, rendements: rend }, editId, { forcer: true })} editId={editId} partiel={{ type: 'pressurage', sousType: 'encuvage', date: f.date, operateurs: f.operateurs }} /><Btn onClick={fermer}>Annuler</Btn><Btn kind="primary" onClick={async () => { if (!FP.verifier()) return; const r = await enregistrer(); if (r && r.ok) { onClose(); FP.ensuite(r); } }} data-encuvage-ok="">Valider</Btn></>}>
      <FormCfgCtx.Provider value={FP.cfgv}><div className="space-y-3" data-encuvage-form="">{FP.barre}{FP.debut}
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => set('date', v)} /></CF><CF k="heure" label="Heure"><TI value={f.heure} onChange={(v) => set('heure', v)} placeholder="hh:mm" /></CF>
          <CF k="contenantId" label="Cuve de vendange"><SI value={f.contenantId} onChange={(v) => set('contenantId', v)} options={rougeOptsCuves(db)} aria-label="Cuve de vendange" /><ChoixSeulNote on={cuveOffice} texte="Seule cuve vide à cette date : choisie d’office, à changer si besoin." /></CF></G>
        <CF k="charges" group label="Pesées mises en cuve">
          {apports.length ? <div className="space-y-1" data-encuvage-apports="">{apports.map((r) => (<div key={r.id} className="flex flex-wrap items-center gap-2 text-sm">
            <Check checked={f.charges[r.id] != null} onChange={(v) => setF((x) => { const c = { ...x.charges }; if (v) c[r.id] = String(Math.round(r.kg - r.used)); else delete c[r.id]; return { ...x, charges: c }; })} label={`${fmtDate(r.date)} · ${apportCepageTexte(db, r)}${r.parcelleId ? ` · ${parcelleName(db, r.parcelleId)}` : ''} · ${fmt(r.kg - r.used)} kg disponibles`} />
            {f.charges[r.id] != null ? <div className="w-32"><NI value={f.charges[r.id]} onChange={(v) => setF((x) => ({ ...x, charges: { ...x.charges, [r.id]: v } }))} aria-label={`Kilos ${fmtDate(r.date)}`} /></div> : null}</div>))}</div> : <Empty>Aucune pesée disponible à cette date (onglet Pressoir › Pesées).</Empty>}
        </CF>
        <CF k="couleur" label="Couleur du vin"><span data-encuvage-couleur={couleur} data-encuvage-couleur-proposee={ceps.length ? couleurP : ''}><SI plain value={couleur} onChange={(v) => set('couleur', v)} options={couleurOptions(db, couleur)} aria-label="Couleur du vin" /></span>
          {ceps.length ? <span className="help">{`Proposée d’après les cépages : ${couleurLabel(db, couleurP)}. `}</span> : null}<span className="help">Raisins blancs en macération (vin orange) : blanc. Macération courte de raisins noirs : rosé.</span>
          {old && old.couleur && couleur !== old.couleur ? <span className="help" data-encuvage-couleur-suivie=""> La goutte et la presse déjà enregistrées suivront.</span> : null}</CF>{/* 0.203.0-alpha.1 (audit L6c-07) */}
        {ceps.length ? <CF k="rendements" group label="Rendement d’encuvage (L pour 100 kg, à vérifier)"><div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>{ceps.map((c) => <Field key={c} label={lbl(db, 'cepages', c)}><NI value={hasNum(f.rendements[c]) ? f.rendements[c] : String(rougeRendement(db, c)).replace('.', ',')} onChange={(v) => setF((x) => ({ ...x, rendements: { ...x.rendements, [c]: v } }))} aria-label={`Rendement ${lbl(db, 'cepages', c)}`} /></Field>)}</div></CF> : null}
        {est.kg > 0 ? <div className="card p-3 text-sm" data-encuvage-estimation=""><span>{`${fmt(est.kg)} kg → volume estimé `}</span><b className="num">{fmtL(est.volL)}</b></div> : null}
        <G><CF k="code" label="Code du lot de vendange"><TI value={f.code} onChange={(v) => set('code', v)} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => set('designation', v)} placeholder="ex. Pinot noir parcelle des Chaillots" /></CF></G>
        <CodifCode db={db} Rd={R0} type="pressurage" f={f} upd={(patch) => setF((x) => ({ ...x, ...patch }))} old={old} stadeFixe="vendange_cuve" ctxFixe={ctxC} />{/* 0.62.0-alpha.1 */}
        {FP.fin}
        <CF k="notes" label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></CF>
      </div></FormCfgCtx.Provider>{FP.editeur}
    </Sheet>
  );
}
function RougeSortieForm({ sousType, portionId, editId, onClose, reprise }) {
  const { db, R, defaultDate, moi } = useApp(); const act = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null; const goutte = sousType === 'ecoulage';
  const [f, setF] = useState(() => (reprise ? reprise.f : formPropreInit(db, sousType, 'rouge_sortie', old ? { marcsRaisin: old.marcsRaisin || {}, date: old.date, heure: old.heure || '', portionId: ((old.sources || [])[0] || {}).portionId || '', volHL: String(r2(num(((old.sources || [])[0] || {}).volL) / 100)).replace('.', ','), destId: old.destId || '', code: (old.lotSpec || {}).code || '', designation: (old.lotSpec || {}).designation || '', notes: old.notes || '', operateurs: old.operateurs || [] }
    : { date: defaultDate, heure: '', portionId: portionId || '', volHL: '', destId: '', code: nextCode(db, goutte ? 'G' : 'P', defaultDate), designation: '', notes: '', operateurs: moi ? [moi] : [] }, old)));
  const fermer = useSaisieReprise(RougeSortieForm, { sousType, portionId, editId }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const FP = useFormPropre(sousType, 'rouge_sortie', f, setF, old); // 0.115.0-alpha.1
  const V = useMemo(() => vendangesEnCuve(db, R), [db, R]);
  const R0 = useMemo(() => replay(old ? { ...db, ops: db.ops.filter((o) => o.id !== editId && o.id !== old.recalageId) } : db, f.date), [db, f.date, editId]);
  const p = R0.portions[f.portionId]; const v = num(f.volHL) * 100;
  const ctxC = useMemo(() => codifCtxRougeSortie(db, R0, f, sousType, old), [db, R0, f, sousType, old]); // 0.62.0-alpha.1 : règles « goutte » et « presse »
  const recale = p && v > 0 && (goutte ? v > p.vol + 0.05 : Math.abs(v - p.vol) > 0.05);
  const opts = [...V.map((x) => ({ value: x.portion.id, label: `${contName(db, x.portion.contenantId)} · ${x.lot.code} · ${fmtL(x.portion.vol)}` })), ...(f.portionId && !V.some((x) => x.portion.id === f.portionId) && p ? [{ value: f.portionId, label: `${contName(db, p.contenantId)} · ${fmtL(p.vol)}` }] : [])];
  const actDep = useActDependants(); // 0.58.0-alpha.2
  const vendSeule = !portionId && V.length === 1 ? V[0].portion.id : ''; const vendOffice = useChoixSeul(f.portionId, (x) => set('portionId', x), vendSeule, !old && !portionId); // 0.203.0-alpha.1 (L6c-01)
  const destSeule = useMemo(() => cuveVideSeule(db, R0, p ? p.contenantId : ''), [db, R0, p && p.contenantId]); const destOffice = useChoixSeul(f.destId, (x) => set('destId', x), destSeule, !old);
  const enregistrer = () => actDep((d, o) => (goutte ? ecoulageSave : presseMarcsSave)(d, { ...f, volL: v }, editId, o), goutte ? 'Écoulage enregistré : vin de goutte en cuve.' : 'Pressurage des marcs enregistré : vin de presse en cuve.');
  return (
    <Sheet title={goutte ? 'Écoulage (vin de goutte)' : 'Pressurage des marcs (vin de presse)'} sub={goutte ? 'Volume de goutte mesuré dans la cuve de destination.' : 'Volume de presse mesuré : la cuve de vendange est vidée.'} onClose={fermer}
      footer={<><FicheBrouillonBtn save={(d) => (goutte ? ecoulageSave : presseMarcsSave)(d, { ...f, volL: v }, editId, { forcer: true })} editId={editId} partiel={{ type: 'assemblage', sousType: goutte ? 'ecoulage' : 'pressurage_marcs', date: f.date, operateurs: f.operateurs }} /><Btn onClick={fermer}>Annuler</Btn><Btn kind="primary" onClick={async () => { if (!FP.verifier()) return; const r = await enregistrer(); if (r && r.ok) { onClose(); FP.ensuite(r); } }} data-rouge-ok="">Valider</Btn></>}>
      <FormCfgCtx.Provider value={FP.cfgv}><div className="space-y-3" data-rouge-sortie={sousType}>{FP.barre}{FP.debut}
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v2) => set('date', v2)} /></CF><CF k="heure" label="Heure"><TI value={f.heure} onChange={(v2) => set('heure', v2)} placeholder="hh:mm" /></CF></G>
        <CF k="portionId" label="Cuve de vendange"><SI value={f.portionId} onChange={(v2) => set('portionId', v2)} options={opts} aria-label="Cuve de vendange" /><ChoixSeulNote on={vendOffice} texte="Seule vendange en cuve : choisie d’office." /></CF>
        <G><CF k="volL" label={goutte ? 'Vin de goutte mesuré (hL)' : 'Vin de presse mesuré (hL)'}><NI value={f.volHL} onChange={(v2) => set('volHL', v2)} aria-label="Volume mesuré (hL)" /></CF>
          <CF k="destId" label="Cuve de destination"><SI value={f.destId} onChange={(v2) => set('destId', v2)} options={rougeOptsCuves(db).filter((o) => !p || o.value !== p.contenantId)} aria-label="Cuve de destination" /><ChoixSeulNote on={destOffice} texte="Seule cuve vide à cette date : choisie d’office, à changer si besoin." /></CF></G>
        {p && v > 0 ? <VinAttenduNotices Rd={R0} type="assemblage" f={{ date: f.date, sources: [{ portionId: f.portionId, volL: goutte ? v : p.vol }] }} /> : null}{/* 0.196.0-alpha.1 */}
        {(() => { const al = rougeSortieVraisemblance(db, R0, { portionId: f.portionId, volL: v }, editId); return al ? <div data-rouge-vraisemblance=""><Notice tone="warn">{al.msg}</Notice></div> : null; })()}{/* 0.204.0-alpha.1 (audit L4-11) : jamais un refus */}
        {recale ? <div data-rouge-recalage=""><Notice tone="info" title="Recalage de l’estimation"><span>{`Volume en cuve estimé ${fmtL(p.vol)}, mesuré ${fmtL(v)} : un jaugeage de recalage est enregistré avec l’opération (écart d’estimation, pas une perte).`}</span></Notice></div> : null}
        <G><CF k="code" label="Code du lot"><TI value={f.code} onChange={(v2) => set('code', v2)} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v2) => set('designation', v2)} /></CF></G>
        <CodifCode db={db} Rd={R0} type="assemblage" f={f} upd={(patch) => setF((x) => ({ ...x, ...patch }))} old={old} stadeFixe={goutte ? 'goutte' : 'presse'} ctxFixe={ctxC} />{/* 0.62.0-alpha.1 */}
        {goutte ? null : <MarcsRaisinChamps f={f} setF={setF} />}{/* 0.199.0-alpha.1 */}
        {FP.fin}
        <CF k="notes" label="Notes"><TA value={f.notes} onChange={(v2) => set('notes', v2)} /></CF>
      </div></FormCfgCtx.Provider>{FP.editeur}
    </Sheet>
  );
}
// Paramètres › Calculs œnologiques : rendement d'encuvage par cépage (enregistré en quittant le champ)
function RendementCepage({ cepageId, label, lect }) {
  const { db, act } = useApp(); const cur = rougeRendements(db)[cepageId]; const txt = hasNum(cur) ? String(cur).replace('.', ',') : '';
  const [v, setV] = useState(txt); useEffect(() => setV(txt), [txt]);
  const commit = () => { if (v === txt) return; const r = act((d) => rougeRendementSet(d, cepageId, v.trim() === '' ? '' : v), 'Rendement d’encuvage enregistré.'); if (!r || !r.ok) setV(txt); };
  return <NI value={v} placeholder={String(ROUGE_RENDEMENT_DEFAUT)} disabled={lect} onChange={(saisi) => setV(saisi)} onBlur={commit} onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} aria-label={`Rendement d’encuvage ${label}`} />;
}
function RendementsEncuvageCard() {
  const { db, act } = useApp(); const lect = useLectureSeule('params'); const ceps = ((db.lists || {}).cepages || []).filter((c) => c && c.masque !== true && !/^autres?\b/i.test(String(c.label || '')));
  return (<div className="card p-4" data-rendements-encuvage=""><div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
    {ceps.map((c) => <Field key={c.id} label={c.label}><RendementCepage cepageId={c.id} label={c.label} lect={lect} /></Field>)}
  </div><p className="help mt-2">{`Litres de jus pour 100 kg de vendange, par cépage, pour estimer le volume à l’encuvage (${ROUGE_RENDEMENT_DEFAUT} par défaut, à vérifier). Le rendement réel s’affiche après le pressurage des marcs.`}</p></div>);
}
