/* ============ ASSEMBLAGES FICTIFS (0.98.0-alpha.1) — Dégustation › « Assemblages fictifs » ============
   Essais d'assemblage composés de lots de la cave (moteur 16zi) : recette en pourcentages ou en volumes d'éprouvette (mL), composition
   calculée, analyses estimées, volume et bouteilles réalisables, volumes réservés (un autre assemblage fictif ne peut pas les reprendre),
   plan des mouvements (transferts, citerne entre sites) à imprimer ou à ajouter aux opérations à réaliser. Rien ne bouge en cave. */
const fictifPct = (x) => fmt(x, Math.abs(num(x) - Math.round(num(x))) < 0.05 ? 0 : 1);
const fictifCouleurNom = (db, id) => (id ? couleurLabel(db, id) : '');
function FictifStatutChip({ f }) { const s = fictifStatutDef(f.statut); return <><Chip tone={s[2] === 'neutral' ? undefined : s[2]} data-af-statut={s[0]}>{s[1]}</Chip>{f.decision && fictifActif(f) ? <Chip tone="ok" data-af-decide="" title={f.decision.motif || undefined}>{'★ Décidé'}</Chip> : null}</>; } // 0.120.0-alpha.1 : essai retenu par une décision du jury
/* ---------- formulaire : recette en % ou en mL d'éprouvette, aperçu calculé en direct ---------- */
function fictifFormInit(db, f, preset) {
  const p = preset || {};
  if (f) return { nom: f.nom, date: f.date, saisie: f.saisie === 'ml' ? 'ml' : 'pct', pertes: f.pertes ? { valeur: String(f.pertes.valeur).replace('.', ','), unite: f.pertes.unite } : { valeur: '', unite: 'pct' }, parts: (fictifRecette(f) || f.parts || []).map((x) => ({ id: x.id, lotId: x.lotId || '', projetId: x.projetId || '', contenantId: x.contenantId || '', pct: String(fictifR4(x.pct)).replace('.', ','), ml: x.ml != null ? String(x.ml).replace('.', ',') : '' })), volL: f.volL != null ? String(f.volL) : '', destId: f.destId || '', citerneL: f.citerneL != null ? String(f.citerneL) : '', formatL: f.formatL || 0.75, notes: f.notes || '' };
  return { nom: p.nom || '', date: todayISO(), saisie: p.saisie === 'ml' ? 'ml' : 'pct', pertes: p.pertes ? { valeur: String(p.pertes.valeur).replace('.', ','), unite: p.pertes.unite } : { valeur: '', unite: 'pct' }, parts: (p.parts && p.parts.length ? p.parts : [{}, {}]).map((x) => ({ lotId: x.lotId || '', projetId: x.projetId || '', contenantId: x.contenantId || '', pct: x.pct != null ? String(fictifR4(x.pct)).replace('.', ',') : '', ml: x.ml != null ? String(x.ml).replace('.', ',') : '' })), volL: '', destId: '', citerneL: '', formatL: p.formatL || 0.75, notes: '' };
}
function FictifForm({ id, preset, onClose, onFait }) {
  const { db, R, toast } = useApp(); const actF = useActFiche(); const f0 = id ? fictifDe(db, id) : null; const [f, setF] = useState(() => fictifFormInit(db, f0, preset)); const set = (p) => setF((x) => ({ ...x, ...p }));
  const lots = useMemo(() => fictifLots(db, R), [db, R]); const V0 = hasNum(f.volL) ? num(f.volL) : 0; const res = useMemo(() => fictifReserves(db, id || '', fictifPrend(f.parts.map((p) => ({ projetId: p.projetId, pct: f.saisie === 'ml' ? 0 : num(p.pct) })), 0)), [db, id, f.parts, f.saisie]); const ml = f.saisie === 'ml';
  const projets = useMemo(() => fictifProjetsProposes(db, id || ''), [db, id]); // 0.180.0-alpha.1 : un projet en cours peut être repris
  const setPart = (i, p) => set({ parts: f.parts.map((x, j) => (j === i ? { ...x, ...p } : x)) });
  const ap = useMemo(() => fictifApercu(db, R, f, id || ''), [db, R, f, id]); const c = ap.calc;
  // 0.120.0-alpha.1 : un lot réparti dans plusieurs cuves peut revenir, une ligne par cuve ; jamais quand une autre ligne le prend en entier
  const options = (lotId, i) => blocOptions(db, lots.filter((l) => l.lotId === lotId || !f.parts.some((p, j) => j !== i && p.lotId === l.lotId && !p.contenantId)).map((l) => { const r = sum(res[l.lotId] || [], (x) => x.volL); return { value: l.lotId, label: `${l.code} · ${qLabel(l.qualif)} · ${fmtL(l.stockL)}${r > 0 ? ` (dont ${fmtL(r)} réservés)` : ''}` }; }), 'lot');
  const basculer = (v) => { if (v === f.saisie) return; set({ saisie: v }); };
  const valider = () => {
    const s = { nom: f.nom, date: f.date, saisie: f.saisie, parts: f.parts, pertes: f.pertes, volL: f.volL, destId: f.destId, citerneL: f.citerneL, formatL: f.formatL, notes: f.notes };
    let suivis = 0; const r = actF((b) => { const x = fictifSave(b, s, id || null, undefined); suivis = x.ok ? (x.parents || []).length : 0; return x; }, id ? 'Projet d’assemblage modifié.' : 'Projet d’assemblage créé.'); if (r && r.ok && suivis) toast(`${suivis} projet(s) qui reprennent celui-ci mis à jour.`, 'info'); if (r && r.ok) { if (onFait) onFait(r.id); onClose(); }
  };
  const reste = ml ? null : r2(100 - ap.total);
  return (<Sheet wide title={id ? 'Modifier le projet d’assemblage' : 'Nouveau projet d’assemblage'} sub={f0 ? f0.numero : 'Une recette d’essai : des lots de la cave et leur part. Rien ne bouge en cave.'} onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={valider} data-af-valider="">{id ? '✓ Valider' : '✓ Créer le projet d’assemblage'}</Btn></>}>
    <div data-af-form="">
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
        <Field label="Nom de l’essai" champ="nom"><TI value={f.nom} onChange={(v) => set({ nom: v })} translate="no" placeholder="Brut sans année — essai A" data-af-nom="" /></Field>
        <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set({ date: v })} /></Field>
        <Group label="Saisie des parts"><div className="flex flex-wrap gap-1.5" role="radiogroup" aria-label="Saisie des parts">{[['pct', 'En pourcentages'], ['ml', 'En mL d’éprouvette']].map(([v, l]) => <button key={v} type="button" role="radio" aria-checked={f.saisie === v} className={cx('opr-tog', f.saisie === v && 'on')} onClick={() => basculer(v)} data-af-saisie={v}>{l}</button>)}</div></Group>
      </div>
      <Sec title={`Lots de l’assemblage (${f.parts.filter((p) => p.lotId || p.projetId).length})`} className="mt-4 mb-2" data-champ="parts" right={f.parts.length < FICTIF_MAX.parts ? <Btn size="sm" onClick={() => set({ parts: [...f.parts, { lotId: '', pct: '', ml: '' }] })} data-af-part-ajouter="">{projets.length ? '＋ Lot ou projet' : '＋ Lot'}</Btn> : null}>
        <div className="grid gap-2">{f.parts.map((p, i) => { const x = c ? c.parts.find((y) => y.lotId === p.lotId && (y.contenantId || '') === (p.contenantId || '')) : null; const d = p.lotId ? fictifDispo(db, R, p.lotId, id || '', lots, res, p.contenantId) : null; const lot = lots.find((l) => l.lotId === p.lotId);
          const pj = p.projetId ? fictifDe(db, p.projetId) : null; const pjV = pj && V0 && !ml ? r2((num(p.pct) / 100) * V0) : 0; const avecCuve = !!(lot && (lot.portions.length > 1 || p.contenantId));
          return (<div key={i} className={cx('af-part', avecCuve && 'af-part-avec-cuve')} data-af-part={i}>
            <Field label={`Lot n° ${i + 1}`} champ={`parts.${i}.lotId`} className="af-part-lot"><SI value={p.projetId ? `p:${p.projetId}` : p.lotId} onChange={(v) => setPart(i, String(v).startsWith('p:') ? { lotId: '', projetId: v.slice(2), contenantId: '' } : { lotId: v, projetId: '', contenantId: '' })} options={[...options(p.lotId, i), ...projets.filter((x) => x.id === p.projetId || !f.parts.some((y) => y.projetId === x.id)).map((x) => ({ value: `p:${x.id}`, label: `⛙ ${x.nom} · ${x.numero}${num(x.volL) > 0 ? ` · ${fmtL(x.volL)}` : ''}` })), ...(pj && !projets.some((x) => x.id === pj.id) ? [{ value: `p:${pj.id}`, label: `⛙ ${pj.nom} · ${pj.numero}` }] : [])]} placeholder="Choisir le lot (code · revendication · volume)…" aria-label={`Lot n° ${i + 1}`} /></Field>
            {avecCuve ? <Field label="Cuve" champ={`parts.${i}.contenantId`} className="af-part-cuve"><ListeSelect className="inp" value={p.contenantId || ''} onChange={(e) => setPart(i, { contenantId: e.target.value })} aria-label={`Cuve du lot n° ${i + 1}`} data-af-cuve={i}><option value="">{`Tout le lot (${lot.portions.length} cuves)`}</option>{lot.portions.map((x) => <option key={x.contenantId} value={x.contenantId} translate="no">{`${x.nom} · ${fmtL(x.vol)}`}</option>)}</ListeSelect></Field> : null}
            {ml ? <Field label="Éprouvette (mL)" champ={`parts.${i}.ml`}><NI value={p.ml} onChange={(v) => setPart(i, { ml: v })} aria-label={`Volume d’éprouvette en mL, lot ${i + 1}`} data-af-ml={i} /></Field>
              : <Field label="Part (%)" champ={`parts.${i}.pct`}><NI value={p.pct} onChange={(v) => setPart(i, { pct: v })} aria-label={`Part en pourcentage, lot ${i + 1}`} data-af-pct={i} /></Field>}
            <div className="af-part-info text-xs text-ink2" data-af-part-info={i}>{pj ? <><span translate="no">{fictifTexte(db, R, pj)}</span>{pjV > 0 ? <span>{` · besoin ${fmtL(pjV)}`}</span> : null}{num(pj.volL) > 0 ? <span>{` · ce projet réserve ${fmtL(pj.volL)}`}</span> : null}</> : d ? <><span>{ml && x ? `${fictifPct(x.pct)} % · ` : ''}</span><span>{`en cave ${fmtL(d.stock)}`}</span>{d.reserve > 0 ? <span>{` · réservé ailleurs ${fmtL(d.reserve)}`}</span> : null}{x && x.besoin > 0 ? <span className={x.manque > 0 ? 'text-bad' : undefined}>{` · besoin ${fmtL(x.besoin)}`}</span> : null}</> : null}</div>
            <Btn size="sm" kind="ghost" onClick={() => set({ parts: f.parts.filter((_, j) => j !== i) })} disabled={f.parts.length <= 2} aria-label={`Retirer le lot ${i + 1}`} data-af-part-retirer={i}>✕</Btn>
          </div>); })}</div>
        <p className={cx('mt-2 text-sm', !ml && ap.total > 0 && Math.abs(reste) > FICTIF_TOTAL_TOLERANCE ? 'text-warn' : 'text-ink2')} data-af-total="">{ml ? `Total de l’éprouvette : ${fictifNb(ap.total)} mL — les pourcentages sont déduits des volumes.` : Math.abs(reste) <= FICTIF_TOTAL_TOLERANCE ? 'Total : 100 %.' : reste > 0 ? `Total : ${fictifNb(ap.total)} % — il reste ${fictifNb(reste)} % à répartir.` : `Total : ${fictifNb(ap.total)} % — ${fictifNb(-reste)} % de trop.`}</p>
      </Sec>
      <Sec title="Volume à assembler (facultatif)" className="mt-4 mb-2">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>
          <Field label="Volume à assembler (hL)" champ="volL" help="Renseigné, il réserve les volumes des lots : un autre projet d’assemblage ne peut plus les reprendre."><VI value={f.volL} onChange={(v) => set({ volL: v })} aria-label="Volume à assembler en hectolitres" data-af-vol="" /></Field>
          <Field label="Cuve d’assemblage" champ="destId"><SI value={f.destId} onChange={(v) => set({ destId: v })} options={contOptions(db)} placeholder="Pour le plan des mouvements…" aria-label="Cuve d’assemblage" /></Field>
          <Field label="Capacité de la citerne (hL)" champ="citerneL" help="Pour les lots d’un autre site. Vide : la plus grande citerne vide de la cave."><VI value={f.citerneL} onChange={(v) => set({ citerneL: v })} aria-label="Capacité de la citerne en hectolitres" /></Field>
          <Field label="Pertes prévues" champ="pertes" help="Lies, soutirage, transport : comprises dans le volume à assembler, elles réduisent les flacons."><div className="flex gap-1.5"><NI value={f.pertes.valeur} onChange={(v) => set({ pertes: { ...f.pertes, valeur: v } })} aria-label="Pertes prévues" data-af-pertes="" /><ListeSelect className="inp" style={{ maxWidth: 110 }} value={f.pertes.unite} onChange={(e) => set({ pertes: { ...f.pertes, unite: e.target.value } })} aria-label="Unité des pertes prévues" data-af-pertes-unite=""><option value="pct">%</option><option value="L">litres</option></ListeSelect></div></Field>
          <Field label="Format des flacons"><ListeSelect className="inp" value={String(f.formatL)} onChange={(e) => set({ formatL: Number(e.target.value) })} aria-label="Format des flacons" data-af-format="">{FICTIF_FORMATS.map(([v, l]) => <option key={v} value={String(v)}>{l}</option>)}</ListeSelect></Field>
        </div>
        {c && f.volL && c.realisableL < num(f.volL) - FICTIF_TOLERANCE_L ? <div className="mt-2"><Notice tone="bad">{`Ce volume dépasse ce qui est réalisable avec cette recette : ${fmtL(c.realisableL)} au plus.`}</Notice></div> : null}
      </Sec>
      {c ? <FictifResultat c={c} apercu complet={ap.complet} /> : <Empty>Choisissez au moins un lot et sa part : la composition, les analyses estimées et le volume réalisable s’affichent ici.</Empty>}
      <div className="mt-3"><Field label="Notes (facultatif)"><TA rows={2} value={f.notes} onChange={(v) => set({ notes: v })} placeholder="Objectif de l’essai, style recherché…" /></Field></div>
    </div>
  </Sheet>);
}
/* ---------- ce qui se calcule : volume et bouteilles réalisables, composition, analyses estimées ---------- */
function FictifResultat({ c, apercu, complet }) {
  const { db } = useApp(); const lim = c.parts.find((p) => p.lotId === c.limitant);
  return (<div data-af-resultat="">
    {apercu && !complet ? <p className="help mb-2" data-af-apercu-partiel="">Aperçu calculé sur les lignes remplies, ramenées à 100 %.</p> : null}
    <div className="mb-3 grid gap-3 kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
      <Kpi label="Volume réalisable" value={<span data-af-realisable="">{fmtL(c.realisableL)}</span>} sub={lim ? <span>{'limité par '}<span translate="no">{lim.code}</span></span> : undefined} />
      <Kpi label="Flacons réalisables" value={<span data-af-bouteilles-max="">{fmt(c.bouteillesMax)}</span>} sub={c.pertesL > 0 ? `au format ${fictifNb(c.formatL * 100)} cL, pertes prévues déduites` : `au format ${fictifNb(c.formatL * 100)} cL, avant pertes`} />
      {c.volL ? <Kpi label="Volume à assembler" value={fmtL(c.volL)} sub={<span data-af-flacons="">{c.pertesL > 0 ? `dont ${fmtL(c.pertesL)} de pertes : ${fmtL(c.obtenuL)}, ${fmt(c.bouteilles)} flacon(s)` : `${fmt(c.bouteilles)} flacon(s)`}</span>} tone={c.volL > c.realisableL + FICTIF_TOLERANCE_L ? 'bad' : undefined} /> : null}
      <Kpi label="Vin obtenu" value={<span>{fictifCouleurNom(db, c.couleur) || '—'}</span>} sub={<span>{c.qualif ? qLabel(c.qualif) : ''}{c.millesime ? ` · ${c.millesime}` : ' · non millésimé'}</span>} />
    </div>
    <Sec title="Composition calculée" className="mb-3"><div data-af-composition=""><CompBlock comp={c.comp} empty="Composition inconnue." /></div></Sec>
    <Sec title="Analyses estimées" className="mb-2">{c.analyses.length ? (<><div className="tblwrap"><table className="tbl" data-af-analyses=""><thead><tr><th>Paramètre</th><th className="r">Valeur estimée</th><th className="r">Lots analysés</th><th>Analyse la plus ancienne</th></tr></thead>
      <tbody>{c.analyses.map((a) => <tr key={a.id} data-af-analyse={a.id}><td translate="no">{a.nom}</td><td className="r"><b className="num">{fmt(a.valeur, a.decimales)}</b>{a.unite ? <span className="text-xs text-ink2" translate="no">{` ${a.unite}`}</span> : null}</td><td className="r"><span className={cx('num', a.couverture < 99.5 && 'text-warn')}>{`${fmt(a.couverture, 0)} %`}</span></td><td><span className="num">{fmtDate(a.depuis)}</span></td></tr>)}</tbody></table></div>
      <p className="help mt-1">Moyenne des dernières analyses de chaque lot, pondérée par sa part : une estimation, à confirmer par une analyse de l’assemblage. Le pH ne se mélange pas en proportion : sa valeur n’est qu’indicative.</p></>) : <p className="text-sm text-ink2">Aucune analyse enregistrée pour ces lots.</p>}</Sec>
  </div>);
}
/* ---------- plan des mouvements : étapes en clair ---------- */
function FictifPlanTable({ plan, papier }) {
  const lotsDe = (e) => (e.type === 'dechargement' || e.type === 'assemblage' ? (e.lots || []).join(' + ') : e.code || '');
  return (<table className={papier ? undefined : 'tbl'} data-af-plan-table=""><thead><tr><th>N°</th><th>Étape</th><th>Lot</th><th>Revendication</th><th>De</th><th>Vers</th><th className="r">Volume (hL)</th>{papier ? <th>Fait</th> : null}</tr></thead>
    <tbody>{plan.etapes.map((e) => (<tr key={e.n} data-af-etape={e.type} className={e.type === 'nettoyage' ? 'af-nettoyage' : undefined}>
      <td className="num">{e.n}</td><td><b>{FICTIF_ETAPE_LIBELLES[e.type]}</b>{e.voyage ? <span>{` (voyage ${e.voyage})`}</span> : null}{e.type === 'assemblage' ? <span className="block text-xs text-ink2">Au dernier versement, réunir en un seul lot.</span> : null}{e.vide ? <span className="block text-xs text-ink2">vide la cuve</span> : null}</td>
      {e.type === 'nettoyage' ? <td colSpan="5"><span>{e.materiel}</span>{' — '}<span>{e.motif}</span></td> : <><td translate="no">{lotsDe(e)}</td><td>{e.qualif ? qLabel(e.qualif) : ''}</td><td translate="no">{e.de || ''}</td><td translate="no">{e.vers || ''}</td><td className="r num">{e.volL != null ? fmtHL(e.volL) : ''}</td></>}
      {papier ? <td>☐</td> : null}</tr>))}</tbody></table>);
}
function FictifPlanPapier({ f, plan, onClose }) {
  const { db, R } = useApp(); const ref = useRef(null); const out = useReportOutput(ref, `oenotrack-plan-mouvements-${f.numero}`, { orientation: 'paysage' }); const c = fictifCalcul(db, R, f);
  return (<Sheet wide title="Plan des mouvements à imprimer" sub={`${f.numero} · A4 paysage`} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
    <div className="fiche-scroll"><div ref={ref} className="report" data-af-impression=""><div className="rpt-item">
      <ReportHead title={`Plan des mouvements — ${f.nom}`} sub={`${f.numero} · ${fmtDate(f.date)} · ${fmtL(f.volL)} → ${plan.dest.nom}`} />
      <h3>Recette</h3><RTable head={['Lot', 'Part (%)', 'Volume (hL)', 'Revendication', 'Cuves']} rows={c.parts.map((p) => [p.code, fictifPct(p.pct), fmtHL(p.besoin), qLabel(p.qualif), (fictifLots(db, R).find((l) => l.lotId === p.lotId) || { portions: [] }).portions.map((x) => x.nom).join(', ')])} />
      <h3>Ordre des opérations</h3><FictifPlanTable plan={plan} papier />
      {plan.alertes.length ? <><h3>Points d’attention</h3><ul>{plan.alertes.map((a, i) => <li key={i}>{a}</li>)}</ul></> : null}
      <p>L’ordre fait passer d’abord les vins de la revendication la plus exigeante, puis les meilleures fractions, puis les vins les plus clairs : le matériel ne passe jamais à un vin « supérieur » sans nettoyage.</p>
    </div></div></div>
  </Sheet>);
}
/* ---------- fiche d'un assemblage fictif ---------- */
function FictifSheet({ id, onClose, onDeguster, onVariante }) {
  const { db, R, act, confirm, showLot, setTab } = useApp(); const lectM = useLectureSeule('degustation'); const lectA = useLectureSeule('analyses'); const mode = useDgMode(); const f = fictifDe(db, id); const [form, setForm] = useState(false); const [papier, setPapier] = useState(false); const [voirDeg, setVoirDeg] = useState(null); // 0.121.0-alpha.1 : analyses de l'essai, mode simplifié ou expert
  const c = useMemo(() => (f ? fictifCalcul(db, R, f) : null), [db, R, f]); const suivi = useMemo(() => (f && num(f.volL) > 0 && f.destId ? fictifPlanSuivi(db, R, f) : null), [db, R, f]); const plan = suivi ? suivi.plan : null; const prevu = useMemo(() => (f && fictifActif(f) ? fictifPrevuAilleurs(db, R, f) : {}), [db, R, f]); // 0.180.0-alpha.1 : variante du plan, volumes prévus par « À réaliser »
  if (!f) return <Sheet title="Projet d’assemblage introuvable" onClose={onClose}><Empty>Ce projet d’assemblage n’existe plus.</Empty></Sheet>;
  const recette = fictifRecette(f); const parents = fictifParents(db, f.id).filter(fictifActif); const prevuL = Object.values(prevu).some((x) => x.volL > 0); const actif = fictifActif(f); const degs = fictifDegustations(db, f.id); const prev = fictifPrevisions(db, f.id); const prevues = prev.filter((p) => p.statut === 'prevue').length;
  const suppr = async () => { if (await confirm({ title: 'Supprimer ce projet d’assemblage ?', body: `${f.numero} — ${f.nom} : sa recette et ses opérations à réaliser non faites sont supprimées. Les dégustations gardent la recette dégustée.`, ok: 'Supprimer', danger: true })) { const r = act((b) => fictifDelete(b, f.id), 'Projet d’assemblage supprimé.'); if (r && r.ok) onClose(); } };
  const planifier = async () => { if (prevues && !(await confirm({ title: 'Remplacer les opérations déjà prévues ?', body: `${prevues} opération(s) à réaliser de ce plan, pas encore faites, seront remplacées.`, ok: 'Remplacer' }))) return; act((b) => fictifPlanifier(b, f.id), 'Mouvements ajoutés aux opérations à réaliser.'); };
  return (<Sheet wide title={<span><span aria-hidden="true">⛙ </span><span translate="no">{f.nom}</span></span>} sub={<span><span translate="no">{f.numero}</span>{` · ${fmtDate(f.date)} · `}<span translate="no">{fictifTexte(db, R, f)}</span></span>} onClose={onClose}
    footer={<><Btn onClick={onClose}>Fermer</Btn>{!lectM && actif && onDeguster ? <Btn kind="primary" onClick={() => onDeguster([f.id])} data-af-deguster="">🥂 Déguster</Btn> : null}</>}>
    <div data-af-fiche={f.id}>
      <div className="mb-3 flex flex-wrap items-center gap-2 no-print">
        <FictifStatutChip f={f} />{c.volL && actif ? <Chip tone="info" data-af-reserve="">{`${fmtL(c.volL)} réservés`}</Chip> : null}{c.qualif ? <QChip id={c.qualif} /> : null}
        {lectM ? null : <span className="ml-auto flex flex-wrap gap-1.5">
          {actif ? <Btn size="sm" onClick={() => setForm(true)} data-af-modifier="">✎ Modifier</Btn> : null}
          {onVariante ? <Btn size="sm" onClick={() => onVariante(f)} data-af-variante="">⧉ Variante</Btn> : null}
          {actif ? <><Btn size="sm" onClick={() => act((b) => fictifStatut(b, f.id, 'realise'), 'Projet d’assemblage marqué réalisé : ses volumes sont libérés.')} data-af-realise="">✓ Réalisé en cave</Btn><Btn size="sm" onClick={() => act((b) => fictifStatut(b, f.id, 'ecarte'), 'Projet d’assemblage écarté : ses volumes sont libérés.')} data-af-ecarter="">Écarter l’essai</Btn></>
            : <Btn size="sm" onClick={() => act((b) => fictifStatut(b, f.id, 'actif'), 'Projet d’assemblage remis en cours.')} data-af-reprendre="">Remettre en cours</Btn>}
          <Btn size="sm" kind="ghost" className="text-bad" onClick={suppr} data-af-supprimer="">Supprimer…</Btn></span>}
      </div>
      {f.notes ? <p className="help mb-2" translate="no">{f.notes}</p> : null}
      {recette ? <Sec title="Projets repris" className="mb-3"><ul className="grid gap-1 text-sm" data-af-projets={recette.filter((x) => x.projetId).length}>{recette.filter((x) => x.projetId).map((x) => { const g = fictifDe(db, x.projetId); return <li key={x.id} data-af-projet={x.projetId}><b className="num">{`${fictifPct(x.pct)} %`}</b>{' '}<span translate="no">{`« ${g ? g.nom : x.nom || '?'} »`}</span>{g ? <><span className="text-ink2">{' : '}</span><span translate="no">{fictifTexte(db, R, g)}</span></> : null}{g && !fictifActif(g) ? <span className="ml-1"><FictifStatutChip f={g} /></span> : null}</li>; })}</ul>
        {fictifRecetteAChange(db, f) ? <div className="mt-2" data-af-recette-change=""><Notice tone="warn">Un projet repris a changé depuis. « ✎ Modifier » puis « ✓ Valider » pour suivre sa nouvelle recette.</Notice></div> : null}<p className="help mt-1">La recette ci-dessous donne les lots de tous les projets repris. Leurs volumes ne sont réservés qu’une fois.</p></Sec> : null}
      {parents.length ? <p className="help mb-2" data-af-parents={parents.length}><span>{'Repris par : '}</span><span translate="no">{parents.map((x) => `${x.nom} (${x.numero})`).join(' · ')}</span></p> : null}
      <Sec title="Recette" className="mb-4"><div className="tblwrap"><table className="tbl" data-af-recette=""><thead><tr><th>Lot</th><th className="r">Part (%)</th>{f.saisie === 'ml' ? <th className="r">Éprouvette (mL)</th> : null}<th>Revendication</th><th className="r">En cave (hL)</th><th className="r">Réservé ailleurs (hL)</th>{prevuL ? <th className="r">Prévu « À réaliser » (hL)</th> : null}<th className="r">Disponible (hL)</th>{c.volL ? <th className="r">Besoin (hL)</th> : null}</tr></thead>
        <tbody>{c.parts.map((p) => (<tr key={p.id} data-af-ligne={p.lotId}><td><button type="button" className="linkish" onClick={() => showLot(p.lotId)} translate="no">{p.code}</button>{p.cuve ? <span className="ml-1 text-sm" data-af-ligne-cuve={p.contenantId}>{'· '}<span translate="no">{p.cuve}</span></span> : null}{!p.enCave ? <span className="ml-1 text-xs text-bad">plus de vin en cuve</span> : null}</td><td className="r num">{fictifPct(p.pct)}</td>{f.saisie === 'ml' ? <td className="r num">{p.ml != null ? fictifNb(p.ml) : ''}</td> : null}<td>{qLabel(p.qualif)}</td>
          <td className="r num">{fmtHL(p.stock)}</td><td className="r num" title={p.reservePar.map((x) => `${x.nom} : ${fmtL(x.volL)}`).join(' · ') || undefined}>{p.reserve > 0 ? fmtHL(p.reserve) : '—'}</td>{prevuL ? <td className="r num" data-af-prevu={p.lotId}>{prevu[p.id] ? fmtHL(prevu[p.id].volL) : '—'}</td> : null}<td className="r num">{fmtHL(p.dispo)}</td>{c.volL ? <td className={cx('r num', p.manque > 0 && 'text-bad')}>{fmtHL(p.besoin)}</td> : null}</tr>))}</tbody></table></div>
        {c.parts.some((p) => p.manque > 0) ? <div className="mt-2"><Notice tone="bad" data-af-manque="">{`Il manque du vin : ${c.parts.filter((p) => p.manque > 0).map((p) => `${p.code} ${fmtL(p.manque)}`).join(' · ')}.`}</Notice></div> : null}
        {prevuL ? <div className="mt-2" data-af-prevu-liste=""><Notice tone={c.parts.some((p) => prevu[p.id] && p.dispo - prevu[p.id].volL < p.besoin - FICTIF_TOLERANCE_L) ? 'warn' : 'info'}><span>Des opérations « À réaliser » prennent aussi ces vins :</span><ul className="list-disc pl-5 text-sm">{c.parts.filter((p) => prevu[p.id]).flatMap((p) => prevu[p.id].par.map((x, i) => <li key={`${p.id}${i}`}><span>{x.lib}</span>{x.date ? <span className="num">{` · ${fmtDate(x.date)}`}</span> : null}{' · '}<span translate="no">{`${p.code}, ${x.cuve}`}</span><span className="num">{` : ${fmtL(x.volL)}`}</span></li>))}</ul></Notice></div> : null}
        {c.volL && actif ? <p className="help mt-1" data-af-reserve-aide="">Tant que ce projet d’assemblage est en cours, ces volumes lui sont réservés : un autre projet d’assemblage ne peut pas les reprendre. Modifiez-le, écartez-le ou marquez-le réalisé pour les libérer.</p> : !c.volL && actif ? <p className="help mt-1">Sans volume à assembler, rien n’est réservé : la recette seule est gardée.</p> : null}</Sec>
      <FictifResultat c={c} />
      <Sec title="Analyses de l’essai" className="mt-4 mb-2" right={<DgModeBascule mode={mode} />}><EssaiAnalysesBloc cible={{ fictifId: f.id }} expert={mode.expert} lect={lectM && lectA} /></Sec>
      <Sec title="Plan des mouvements" className="mt-4 mb-4" data-af-plan={plan && plan.ok ? plan.mouvements : ''} right={plan && plan.ok ? <><Btn size="sm" onClick={() => setPapier(true)} data-af-plan-imprimer="">🖨 Imprimer les mouvements</Btn>{!lectM && actif && moduleActif(db, 'previsions') ? <Btn size="sm" onClick={planifier} data-af-planifier="">📋 Ajouter à « À réaliser »</Btn> : null}</> : null}>
        {plan && plan.ok ? (<>
          <p className="help mb-2"><span>{`${plan.mouvements} mouvement(s)`}</span>{plan.voyages ? <span>{` · ${plan.voyages} voyage(s) de citerne`}</span> : null}<span>{suivi && suivi.variante ? ' — dans l’ordre de la variante retenue, avec les nettoyages nécessaires.' : ' — dans l’ordre qui respecte les revendications et les qualités (la plus exigeante d’abord).'}</span></p>
          <div className="tblwrap"><FictifPlanTable plan={plan} /></div>
          {suivi && actif ? <FictifVariante f={f} suivi={suivi} lect={lectM} /> : null}
          {plan.alertes.length ? <div className="mt-2 grid gap-1.5" data-af-alertes="">{plan.alertes.map((a, i) => <Notice key={i}>{a}</Notice>)}</div> : null}
          {prev.length ? <p className="help mt-2" data-af-prevues="">{`${prev.length} opération(s) à réaliser créées depuis ce plan, dont ${prevues} pas encore faite(s). `}<button type="button" className="linkish" onClick={() => { onClose(); setTab('previsions'); }}>Voir « À réaliser »</button></p> : null}</>)
          : <p className="text-sm text-ink2" data-af-plan-vide="">{plan && !plan.ok ? plan.msg : 'Indiquez le volume à assembler et la cuve d’assemblage (« ✎ Modifier ») : Œnotrack calcule les transferts à faire, les voyages de citerne entre sites et leur ordre.'}</p>}</Sec>
      <FictifPertesReelles f={f} />{/* 0.196.0-alpha.1 */}
      <Sec title={`Dégustations (${degs.length})`} className="mb-2" data-af-degustations={degs.length}>
        <Tbl rows={degs} empty="Ce projet d’assemblage n’a pas encore été dégusté." onRow={(x) => setVoirDeg(x.d.id)} cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.d.date)}</span> }, { h: 'Dégustation', r: (x) => <span><span translate={x.d.titre ? 'no' : undefined}>{degTitre(x.d)}</span> <span className="text-xs text-ink2 num" translate="no">{x.d.numero}</span></span> },
          { h: 'Recette dégustée', r: (x) => <span translate="no">{degFictifTexte(x.e)}</span> }, { h: 'Note', cls: 'r', r: (x) => <b className="num">{x.note == null ? '—' : `${fmt(x.note, 1)} / ${degBareme(x.d, db).total}`}</b> },
          { h: 'Avis', r: (x) => (x.decisions.length ? DG_DECISIONS.filter((k) => x.decisions.includes(k[0])).map((k) => <Chip key={k[0]} tone={k[2]}>{`${k[1]} × ${x.decisions.filter((y) => y === k[0]).length}`}</Chip>) : '—') }]} /></Sec>
    </div>
    {form ? <FictifForm id={f.id} onClose={() => setForm(false)} /> : null}
    {papier && plan && plan.ok ? <FictifPlanPapier f={f} plan={plan} onClose={() => setPapier(false)} /> : null}
    {voirDeg ? <DegSheet id={voirDeg} onClose={() => setVoirDeg(null)} /> : null}
  </Sheet>);
}
/* ---------- fiche d'un lot : volumes réservés par les assemblages fictifs en cours ---------- */
function FictifLotNotice({ lotId }) {
  const { db } = useApp(); const r = useMemo(() => fictifReserveLot(db, lotId), [db, lotId]); if (!(r.volL > 0)) return null;
  return <p className="help mb-2" data-lot-fictifs={r.par.length}>{`Réservé par ${r.par.length} projet(s) d’assemblage en cours : ${fmtL(r.volL)} — `}<span translate="no">{r.par.map((x) => `${x.nom} (${fmtL(x.volL)})`).join(' · ')}</span></p>;
}
/* ---------- Dégustation › Assemblages fictifs ---------- */
function FictifsVue({ onDeguster }) {
  const { db, R, camp } = useApp(); const lect = useLectureSeule('degustation'); const [form, setForm] = useState(null); const [voir, setVoir] = useState(null); const [tous, setTous] = useState(false); const [sel, setSel] = useState([]);
  const L = useMemo(() => fictifs(db).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : (a.numero < b.numero ? 1 : -1))), [db]); const actifs = L.filter(fictifActif); const rows = tous ? L : actifs;
  const C = useMemo(() => { const m = {}; L.forEach((f) => { try { m[f.id] = fictifCalcul(db, R, f); } catch (e) { m[f.id] = null; } }); return m; }, [db, R, L]);
  const reserve = sum(actifs, (f) => num(f.volL)); const choisis = sel.filter((id) => actifs.some((f) => f.id === id)); const basc = (id) => setSel(choisis.includes(id) ? choisis.filter((x) => x !== id) : [...choisis, id]);
  const variante = (f) => { setVoir(null); setForm({ preset: { nom: `${f.nom} — variante`, saisie: f.saisie, parts: (fictifRecette(f) || f.parts).map((p) => ({ lotId: p.lotId || '', projetId: p.projetId || '', contenantId: p.contenantId || '', pct: p.pct, ml: p.ml })), pertes: f.pertes, formatL: f.formatL } }); };
  const peut = !lect && !camp.figee;
  return (<div data-af-vue="">
    <div className="mb-4 grid gap-3 kpis" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
      <Kpi label="Projets d’assemblage en cours" value={fmt(actifs.length)} sub={`${fmt(L.length - actifs.length)} réalisé(s) ou écarté(s)`} /><Kpi label="Volume réservé" value={fmtL(reserve)} sub="par les essais qui ont un volume à assembler" /><Kpi label="Dégustés" value={fmt(actifs.filter((f) => fictifDegustations(db, f.id).length).length)} sub="parmi les essais en cours" />
    </div>
    <Aide id="assemblages-fictifs" resume="Composer un essai d’assemblage à partir des lots de la cave, sans rien déplacer." titre="Comment ça marche">
      <p>Un projet d’assemblage est une recette d’essai : des lots de la cave et leur part, saisie en pourcentages ou en millilitres d’éprouvette. Œnotrack calcule sa composition, ses analyses estimées, le volume et le nombre de flacons réalisables. Avec un volume à assembler, les volumes des lots sont réservés à cet essai. Dégustez plusieurs essais côte à côte, puis demandez le plan des mouvements de celui qui est retenu.</p>
    </Aide>
    <Sec title={`Projets d’assemblage (${rows.length})`} right={<>
      {L.length > actifs.length ? <Check checked={tous} onChange={setTous} label="Voir aussi les réalisés et les écartés" /> : null}
      {peut && onDeguster && choisis.length ? <Btn onClick={() => onDeguster(choisis)} data-af-deguster-sel="">{`🥂 Déguster la sélection (${choisis.length})`}</Btn> : null}
      {peut ? <Btn kind="primary" onClick={() => setForm({})} data-af-nouveau="">＋ Projet d’assemblage</Btn> : null}</>}>
      <TblCartes rows={rows} onRow={(f) => setVoir(f.id)} data-af-liste="" empty={<VideAction data="assemblages-fictifs" titre="Aucun projet d’assemblage" texte="Composez un essai d’assemblage avec les lots de la cave : la recette, sa composition, ses analyses estimées et le volume réalisable, sans rien déplacer." action={peut ? '＋ Projet d’assemblage' : undefined} onAction={() => setForm({})} />} cols={[
        { h: '', r: (f) => (peut && fictifActif(f) ? <span onClick={(e) => e.stopPropagation()}><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={choisis.includes(f.id)} onChange={() => basc(f.id)} aria-label={`Choisir ${f.nom} pour une dégustation`} data-af-choisir={f.id} /></span> : null) },
        { h: 'Essai d’assemblage', r: (f) => <span><b translate="no">{f.nom}</b> <span className="text-xs text-ink2 num" translate="no">{f.numero}</span></span> }, { h: 'Date', r: (f) => <span className="num">{fmtDate(f.date)}</span> },
        { h: 'Recette', r: (f) => <span translate="no">{fictifTexte(db, R, f)}</span> },
        { h: 'À assembler (hL)', cls: 'r', r: (f) => <span className="num">{num(f.volL) > 0 ? fmtHL(f.volL) : '—'}</span> }, { h: 'Réalisable (hL)', cls: 'r', r: (f) => <span className="num">{C[f.id] ? fmtHL(C[f.id].realisableL) : '—'}</span> },
        { h: 'Flacons', cls: 'r', r: (f) => <span className="num">{C[f.id] ? fmt(C[f.id].volL ? C[f.id].bouteilles : C[f.id].bouteillesMax) : '—'}</span> },
        { h: 'Statut', r: (f) => <FictifStatutChip f={f} /> }, { h: '', r: (f) => <Btn size="sm" onClick={(e) => { e.stopPropagation(); setVoir(f.id); }} data-af-ouvrir={f.id}>Ouvrir</Btn> }]} />
    </Sec>
    {form ? <FictifForm preset={form.preset} onClose={() => setForm(null)} onFait={(id) => setVoir(id)} /> : null}
    {voir ? <FictifSheet id={voir} onClose={() => setVoir(null)} onDeguster={onDeguster ? (ids) => { setVoir(null); onDeguster(ids); } : null} onVariante={peut ? variante : null} /> : null}
  </div>);
}
