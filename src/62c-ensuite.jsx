/* ============ ENCHAÎNEMENTS D'OPÉRATIONS : « Ensuite ? » ET RÉGLAGE DU CATALOGUE (0.117.0-alpha.1, audit des opérations OP57) ============
   Après l'enregistrement d'une opération : les opérations proposées ensuite — saisir maintenant, planifier dans « À réaliser » à J+n, ou
   ignorer. Réglage dans le catalogue (OpCatForm) : opérations proposées, délai, condition. Moteur : 16jo-enchainements.js. */
function EnsuiteSheet({ opId, props, onClose }) {
  const { db, act, openOp, camp } = useApp(); const op = (db.ops || []).find((o) => o.id === opId) || null;
  const [faits, setFaits] = useState({}); const marquer = (i, v) => setFaits((x) => ({ ...x, [i]: v }));
  if (!op) return null; const src = opDef(db, op.sousType || op.type) || {}; const restants = props.filter((p) => !faits[p.i]);
  const planifier = (p) => { const r = act((d) => ensuitePlanifier(d, p, d.ops.find((o) => o.id === opId)), `« ${p.label} » planifié le ${fmtDate(p.date)} : il attend dans « À réaliser ».`); if (r && r.ok) marquer(p.i, 'planifie'); };
  const saisir = (p) => { onClose(); if (openOp) openOp(p.catId, { ...(op.portionId ? { portionId: op.portionId } : {}) }); };
  return (<Sheet title="Ensuite ?" sub={`Après « ${src.label || OP_LABELS[op.type] || op.type} » : opérations proposées pour la même cuve. Rien n’est fait sans votre accord.`} onClose={onClose}
    footer={<Btn kind={restants.length ? undefined : 'primary'} onClick={onClose} data-ensuite-fermer="">{restants.length ? 'Plus tard' : 'Fermer'}</Btn>}>
    <div className="space-y-2" data-ensuite={props.length}>
      {props.map((p) => (<div key={p.i} className="card flex flex-wrap items-center gap-2 p-3" data-ensuite-prop={p.catId}>
        <div className="min-w-0 flex-1"><b>{p.label}</b><div className="text-sm text-ink2">{p.jours ? `Dans ${p.jours} jour(s) : ${fmtDate(p.date)}` : 'Le jour même'}</div></div>
        {faits[p.i] === 'planifie' ? <Chip tone="ok"><span data-ensuite-fait="planifie">planifié</span></Chip> : faits[p.i] === 'ignore' ? <Chip><span data-ensuite-fait="ignore">ignoré</span></Chip> : camp.figee ? null : <span className="flex flex-wrap gap-1">
          <Btn size="sm" kind="primary" onClick={() => saisir(p)} data-ensuite-saisir={p.i}>Saisir maintenant</Btn>
          {moduleActif(db, 'previsions') ? <Btn size="sm" onClick={() => planifier(p)} data-ensuite-planifier={p.i}>{`📋 Planifier le ${fmtDate(p.date)}`}</Btn> : null}
          <Btn size="sm" kind="ghost" onClick={() => marquer(p.i, 'ignore')} data-ensuite-ignorer={p.i}>Ignorer</Btn></span>}
      </div>))}
      <p className="help">Les opérations proposées se règlent dans Paramètres › Opérations › Catalogue (« Ensuite, proposer »).</p>
    </div>
  </Sheet>);
}
// réglage du catalogue : liste des opérations proposées ensuite (catalogue, délai, condition)
function EnsuiteReglage({ db, catId, base, liste, origine, onSet, onOrigine }) {
  const ops = opList(db).filter((x) => !x.interne).sort((a, b) => frCompareBase(a.label, b.label)); const type = formulaireTypePropre(catId) || base;
  const cibles = fcChampsCibles(formulaireDe(db, catId || ''), type); const [cond, setCond] = useState(null);
  const setI = (i, p) => onSet(liste.map((x, k) => (k === i ? { ...x, ...p } : x)));
  return (<Group label="Ensuite, proposer" help="Après l’enregistrement de cette opération, « Ensuite ? » propose ces opérations pour la même cuve : saisir maintenant, planifier dans « À réaliser » au délai indiqué, ou ignorer.">
    <div className="space-y-2" data-ensuite-reglage={liste.length}>
      {liste.map((x, i) => (<div key={i} className="rounded border border-line p-2" data-ensuite-ligne={i}>
        <div className="flex flex-wrap items-center gap-2">
          <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 260 }} value={x.catId || ''} onChange={(e) => setI(i, { catId: e.target.value })} aria-label={`Opération proposée ${i + 1}`} data-champ={`ensuite.${i}.catId`}><option value="">—</option>{ops.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}</ListeSelect>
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
