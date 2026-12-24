/* ============ ENCHAÎNEMENTS D'OPÉRATIONS : « Ensuite ? » ET RÉGLAGE DU CATALOGUE (0.117.0-alpha.1, audit des opérations OP57) ============
   Après l'enregistrement d'une opération : les opérations proposées ensuite — saisir maintenant, planifier dans « À réaliser » à J+n, ou
   ignorer. Réglage dans le catalogue (OpCatForm) : opérations proposées, délai, condition. Moteur : 16jo-enchainements.js. */
function EnsuiteSheet({ opId, props, onClose }) {
  const { db, act, openOp, openAnalyse, openEch, camp } = useApp(); const src0 = ensuiteSource(db, opId); const op = src0 ? src0.op || { id: src0.id, type: src0.hab.type, date: src0.date } : null; const [hab, setHab] = useState(null); // 0.196.0-alpha.1 : aussi un habillage ou une mise en carton
  const [faits, setFaits] = useState({}); const marquer = (i, v) => setFaits((x) => ({ ...x, [i]: v }));
  // 0.179.0-alpha.1 : toutes les cuves de la saisie (autres contenants, mouvements) ; analyse ou échantillon codé en plus d'une opération
  const cuves = useMemo(() => Object.fromEntries(props.map((p) => [p.i, ensuiteCuves(db, p.opIds || [opId])])), [db, props, opId]);
  if (!op) return null; const src = { label: src0.label }; const restants = props.filter((p) => !faits[p.i]);
  const planifier = (p) => { const r = act((d) => ensuitePlanifier(d, p.opIds ? p : { ...p, opIds: [opId] }, d.ops.find((o) => o.id === ((p.opIds || [])[0] || opId))), `« ${p.label} » planifié le ${fmtDate(p.date)} : il attend dans « À réaliser ».`); if (r && r.ok) marquer(p.i, 'planifie'); };
  const habDe0 = (p) => { const x = ensuiteCiblePlus(p.catId); return x && x.hab ? ensuiteHabSources(db, p.opIds || [opId], x.hab) : null; };
  const nomCuve = (pid) => { const q = getR(db).portions[pid]; return q ? contName(db, q.contenantId) : ''; };
  const saisir = (p, P) => {
    const C = P || cuves[p.i] || [];
    if (p.catId === '@echantillon') { const L = ensuiteAnalyseCibles(db, C, op); openEch({ lignes: L.length ? L : [{}] }); return; }
    if (p.catId === '@analyse') { openAnalyse(ensuiteAnalyseCibles(db, C, op)[0] || {}); return; }
    onClose(); if (openOp) openOp(p.catId, ensuitePreset(db, p.catId, C, op).preset);
  };
  // plusieurs cuves que le formulaire ne prend pas ensemble (analyse, assemblage…) : un bouton par cuve
  const parCuve = (p) => { const C = cuves[p.i] || []; return C.length > 1 && (p.catId === '@analyse' || (!ensuiteCiblePlus(p.catId) && ensuitePreset(db, p.catId, C, op).reste.length)) ? C : null; };
  return (<Sheet title="Ensuite ?" sub={`Après « ${src.label || OP_LABELS[op.type] || op.type} » : opérations proposées pour la même cuve. Rien n’est fait sans votre accord.`} onClose={onClose}
    footer={<Btn kind={restants.length ? undefined : 'primary'} onClick={onClose} data-ensuite-fermer="">{restants.length ? 'Plus tard' : 'Fermer'}</Btn>}>
    <div className="space-y-2" data-ensuite={props.length}>
      {props.map((p) => (<div key={p.i} className="card flex flex-wrap items-center gap-2 p-3" data-ensuite-prop={p.catId}>
        <div className="min-w-0 flex-1"><b>{p.label}</b><div className="text-sm text-ink2">{p.jours ? `Dans ${p.jours} jour(s) : ${fmtDate(p.date)}` : 'Le jour même'}</div>{(cuves[p.i] || []).length > 1 ? <div className="text-sm text-ink2" data-ensuite-cuves={cuves[p.i].length} translate="no">{cuves[p.i].map(nomCuve).join(', ')}</div> : null}</div>
        {faits[p.i] === 'saisi' ? <Chip tone="ok"><span data-ensuite-fait="saisi">enregistré</span></Chip> : faits[p.i] === 'planifie' ? <Chip tone="ok"><span data-ensuite-fait="planifie">planifié</span></Chip> : faits[p.i] === 'ignore' ? <Chip><span data-ensuite-fait="ignore">ignoré</span></Chip> : camp.figee ? null : <span className="flex flex-wrap gap-1">
          {habDe0(p) ? (habDe0(p).length ? habDe0(p).map((s) => <Btn key={s.id} size="sm" kind="primary" onClick={() => setHab({ i: p.i, type: ensuiteCiblePlus(p.catId).hab, s })} data-ensuite-hab={s.id}><span>Saisir :</span> <span translate="no">{s.code}</span></Btn>) : <span className="text-sm text-ink2">Aucun flacon libre</span>) : parCuve(p) ? parCuve(p).map((c) => <Btn key={c} size="sm" kind="primary" onClick={() => saisir(p, [c])} data-ensuite-saisir-cuve={`${p.i}:${c}`}><span>Saisir :</span> <span translate="no">{nomCuve(c)}</span></Btn>) : <Btn size="sm" kind="primary" onClick={() => saisir(p)} data-ensuite-saisir={p.i}>Saisir maintenant</Btn>}
          {moduleActif(db, 'previsions') ? <Btn size="sm" onClick={() => planifier(p)} data-ensuite-planifier={p.i}>{`📋 Planifier le ${fmtDate(p.date)}`}</Btn> : null}
          <Btn size="sm" kind="ghost" onClick={() => marquer(p.i, 'ignore')} data-ensuite-ignorer={p.i}>Ignorer</Btn></span>}
      </div>))}
      <p className="help">Les opérations proposées se règlent dans Opérations & Assemblages › ⚙ Catalogue des opérations (« Ensuite, proposer »).</p>
    </div>
    {hab ? <HabillageForm type={hab.type} preset={{ source: hab.s.source, nb: String(habillageRestant(db, hab.s.source, hab.type)) }} onFait={() => marquer(hab.i, 'saisi')} onClose={() => setHab(null)} /> : null}
  </Sheet>);
}
// réglage du catalogue : liste des opérations proposées ensuite (catalogue, délai, condition)
function EnsuiteReglage({ db, catId, base, liste, origine, onSet, onOrigine }) {
  const ops = opList(db).filter((x) => !x.interne).sort((a, b) => frCompareBase(a.label, b.label)); const type = formulaireTypePropre(catId) || base;
  const cibles = fcChampsCibles(formulaireDe(db, catId || ''), type); const [cond, setCond] = useState(null);
  const setI = (i, p) => onSet(liste.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (<Group label="Ensuite, proposer" help="Après l’enregistrement de cette opération, « Ensuite ? » propose ces opérations, une analyse à saisir ou un échantillon codé à prélever, pour la même cuve (ou pour toutes les cuves de la saisie) : saisir maintenant, planifier dans « À réaliser » au délai indiqué, ou ignorer.">
    <div className="space-y-2" data-ensuite-reglage={liste.length}>
      {liste.map((x, i) => (<div key={i} className="rounded border border-line p-2" data-ensuite-ligne={i}>
        <div className="flex flex-wrap items-center gap-2">
          <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 260 }} value={x.catId || ''} onChange={(e) => setI(i, { catId: e.target.value })} aria-label={`Opération proposée ${i + 1}`} data-champ={`ensuite.${i}.catId`}><option value="">—</option>{ENSUITE_CIBLES_PLUS.filter((o) => ensuiteCibleActive(db, o) || o.id === x.catId).map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}{ops.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</ListeSelect>
          <span className="flex items-center gap-1 text-sm"><span>J +</span><span style={{ width: 80 }} data-champ={`ensuite.${i}.jours`}><NI value={x.jours == null ? '' : String(x.jours)} onChange={(v) => setI(i, { jours: v })} aria-label={`Délai en jours ${i + 1}`} /></span></span>
          <Btn size="sm" onClick={() => setCond(cond === i ? null : i)} aria-expanded={cond === i} data-ensuite-condition={i}>{fcNorm(x.si) ? 'Condition ✓' : 'Condition…'}</Btn>
          <Btn size="sm" kind="ghost" onClick={() => onSet(liste.filter((_, k) => k !== i))} aria-label={`Retirer l’opération proposée ${i + 1}`}>✕</Btn>
        </div>
        {fcNorm(x.si) && cond !== i ? <p className="help mt-1"><FcResume si={fcNorm(x.si)} cibles={cibles} /></p> : null}
        {cond === i ? <div className="mt-2" data-champ={`ensuite.${i}.si`}><FcEditeur si={x.si} onChange={(si) => setI(i, { si: si || undefined })} cibles={cibles} cleSoi={`${ENSUITE_CLE}${i}`} /></div> : null}
      </div>))}
      {!liste.length ? <p className="text-sm text-ink2">Aucune opération proposée ensuite.</p> : null}
      <div className="flex flex-wrap items-center gap-2">
        {liste.length < ENSUITE_MAX ? <Btn size="sm" onClick={() => onSet([...liste, { catId: '', jours: '0' }])} data-ensuite-ajouter="">＋ Opération proposée</Btn> : null}
        <span className="text-xs text-ink2" data-ensuite-etat="">{origine ? 'Enchaînements d’origine de l’opération.' : 'Réglage de l’exploitation.'}</span>
        {!origine ? <Btn size="sm" onClick={onOrigine} data-ensuite-origine="">↺ Enchaînements d’origine</Btn> : null}
      </div>
    </div>
  </Group>);
}
// 0.179.0-alpha.1 : « Ensuite ? » après un formulaire propre (mise, mutage, encuvage, cuve close, suivi du levain, marc) — même message
function ensuiteApres(db, catId, f, op, openEnsuite) {
  if (!op || !openEnsuite) return; const ctx = fcContexte(db, getR(db, isoOK((f || {}).date) ? f.date : undefined), f || {});
  const P = ensuitePropositionsDe(db, catId, [{ opId: op.id, f, ctx }]); if (P.length) openEnsuite({ opId: op.id, props: P });
}
// opération à réaliser qui attend une analyse ou un échantillon codé : le bon formulaire s'ouvre, la ligne est réalisée à l'enregistrement
function EnsuitePrevue({ prevId, onClose }) {
  const { db, act } = useApp(); const p = (db.previsions || []).find((x) => x.id === prevId); if (!p) return null;
  const op = (db.ops || []).find((o) => o.id === (p.f || {}).planifieDe) || null; const C = ensuiteAnalyseCibles(db, p.f.portionId ? [p.f.portionId] : [], op || (p.f.lotId ? { lotId: p.f.lotId } : null));
  const fait = () => act((d) => previsionStatut(d, prevId, 'realisee'));
  { const x = ensuiteCiblePlus(p.f.planifiePour); if (x && x.hab) { const s = p.f.habSource || null; return <HabillageForm type={x.hab} preset={{ date: todayISO(), ...(s ? { source: s, nb: String(habillageRestant(db, s, x.hab)) } : {}) }} onFait={fait} onClose={onClose} />; } } // 0.196.0-alpha.1
  return p.f.planifiePour === '@analyse' ? <AnalyseForm preset={C[0] || {}} onFait={fait} onClose={onClose} /> : <EchantillonForm preset={{ lignes: C.length ? C : [{}] }} onClose={(r) => { onClose(); if (r && r.ok) fait(); }} />;
}
