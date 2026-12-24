/* ============ OPÉRATIONS & ASSEMBLAGES › RÉSERVES (0.176.0-alpha.1, lot T8) ============
   Réserve bloquée de Champagne (volume par lot et par année, vin bloqué parti ailleurs, report) et réserves perpétuelles ou soleras (recharge,
   prélèvement, part de chaque année, âge moyen, historique). Affiché avec un vignoble de Champagne, dès qu'un blocage ou une réserve
   perpétuelle existe, ou quand « Recharge d'une réserve perpétuelle » est affichée dans le catalogue. Moteur : 13j. */
const reservesBadge = (db, R) => (reserveUtilisee(db) ? reserveEtat(db, R).lignes.filter((x) => x.manqueL > 0).length || null : null);
function ReservesVue() {
  const { db, R, camp, defaultDate, setTab } = useApp(); const lect = useLectureSeule('ops') || camp.figee; const [form, setForm] = useState(null); const [solF, setSolF] = useState(null); const suppr = useSupprimer();
  const E = useMemo(() => reserveEtat(db, R), [db, R]); const L = useMemo(() => soleras(db).map((s) => soleraEtat(db, R, s, defaultDate)), [db, R, defaultDate]); const ouvrir = (type, preset) => setForm({ type, preset });
  return (<div className="space-y-5" data-reserves="">
    {reserveVisible(db) ? <Sec title="Réserve bloquée (Champagne)" data-reserve-sec="" right={lect ? null : <span className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => ouvrir(RESERVE_BLOCAGE)} data-reserve-bloquer="">＋ Bloquer du vin</Btn><Btn disabled={!E.lignes.length} onClick={() => ouvrir(RESERVE_DEBLOCAGE)} data-reserve-debloquer="">Débloquer…</Btn></span>}>
      <Aide id="reserve-champagne" resume="Volume bloqué par lot et par année de récolte.">Bloquez ici le volume mis en réserve, puis débloquez-le quand vous recevez la décision. Œnotrack ne propose ni volume ni taux : reprenez ceux que le Comité Champagne vous a notifiés. Un vin bloqué peut changer de cuve ; s’il est assemblé, tiré ou sorti, il est signalé et son blocage se reporte sur un autre lot. Le registre « Réserve bloquée » s’exporte dans Registres.</Aide>
      {E.lignes.length ? <><div className="mt-3 mb-3 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}><Kpi label="Bloqué en réserve" value={fmtL(E.totalL)} />{E.parAnnee.map((x) => <Kpi key={x.annee} label={`Récolte ${x.annee}`} value={fmtL(x.volL)} />)}{E.manqueL ? <Kpi label="Bloqué sans vin" value={fmtL(E.manqueL)} tone="bad" /> : null}</div>
        <Tbl id="reserve-lots" rows={E.lignes} cols={[
          { h: 'Lot', r: (x) => <LotLink id={x.lotId} /> }, { h: 'Cuves', r: (x) => (x.contIds.length ? x.contIds.map((c, i) => <Fragment key={c}>{i ? ', ' : ''}<ContLink id={c} /></Fragment>) : '—') },
          { h: 'Années de récolte', r: (x) => x.annees.map((a) => `${a.annee} : ${fmtL(a.volL)}`).join(' · ') }, { h: 'Bloqué', cls: 'r', r: (x) => <span className="num" data-reserve-bloque={x.lotId}>{fmtL(x.bloqueL)}</span> },
          { h: 'En cuve', cls: 'r', r: (x) => <span className="num">{fmtL(x.stockL)}</span> }, { h: 'État', r: (x) => (x.manqueL ? <span data-reserve-manque={x.lotId}><Chip tone="bad">{`il manque ${fmtL(x.manqueL)}`}</Chip></span> : <Chip tone="ok">Vin en cuve</Chip>) },
          { h: '', r: (x) => (lect ? null : <Btn size="sm" onClick={() => ouvrir(RESERVE_REPORT, { action: 'report', deLotId: x.lotId, annee: String(x.annees[0].annee), volL: String(Math.round((x.manqueL ? Math.min(x.manqueL, x.annees[0].volL) : x.annees[0].volL) * 100) / 100) })} data-reserve-reporter={x.lotId}>Reporter…</Btn>) }]} /></>
        : <p className="help mt-3" data-reserve-vide="">Aucun vin bloqué en réserve.</p>}
    </Sec> : null}
    <Sec title="Réserves perpétuelles et soleras" data-soleras={L.length} right={lect ? null : <Btn kind="primary" onClick={() => setSolF({})} data-solera-nouvelle="">＋ Réserve perpétuelle</Btn>}>
      <Aide id="soleras" resume="Une cuve prélevée et rechargée chaque année, sans jamais être vidée.">« Recharger… » réunit le contenu de la cuve et le vin ajouté en un nouveau lot, dans la même cuve : la filiation, la part de chaque année et l’âge moyen restent calculés. Pour une solera à plusieurs étages, rangez les contenants du plus ancien au plus jeune : chaque étage se recharge avec le suivant. « Prélever… » ouvre un transfert ; un assemblage ou un tirage qui prend du vin dans la cuve compte aussi.</Aide>
      {!L.length ? <p className="help mt-3" data-solera-vide="">Aucune réserve perpétuelle.</p> : <div className="mt-3 space-y-4">{L.map((s) => <SoleraCarte key={s.solera.id} s={s} lect={lect} onOp={ouvrir} onModifier={() => setSolF({ id: s.solera.id })} onSupprimer={() => suppr('Retirer cette réserve perpétuelle ?', (d) => soleraDelete(d, s.solera.id), 'Réserve perpétuelle retirée.', { corps: 'Les lots, les cuves et les opérations restent ; seul ce suivi est retiré.', ok: 'Retirer' })} />)}</div>}
    </Sec>
    {form ? <OpForm type={form.type} preset={form.preset} onClose={() => setForm(null)} /> : null}
    {solF ? <SoleraForm id={solF.id} onClose={() => setSolF(null)} /> : null}
  </div>);
}
function SoleraCarte({ s, lect, onOp, onModifier, onSupprimer }) {
  const { db, R, defaultDate, showLot } = useApp(); const sol = s.solera;
  return (<div className="card p-4" data-solera={sol.id}>
    <div className="flex flex-wrap items-center gap-2"><b className="text-base" translate="no">{sol.nom}</b><Chip>{fmtL(s.volL)}</Chip>{sol.debut ? <span className="help">{`depuis le ${fmtDate(sol.debut)}`}</span> : null}<span className="ml-auto">{lect ? null : <LigneActions titre={sol.nom} onModifier={onModifier} onSupprimer={onSupprimer} />}</span></div>
    {sol.notes ? <p className="help mt-1" translate="no">{sol.notes}</p> : null}
    <div className="mt-3 space-y-4">{s.etages.map((e, i) => (<div key={e.id} data-solera-etage={i}>
      <div className="flex flex-wrap items-center gap-2 text-sm"><ContLink id={e.contenantId} />{soleraEtageNom(sol, i) ? <Chip>{soleraEtageNom(sol, i)}</Chip> : null}<span data-solera-vol={Math.round(e.volL)}>{fmtL(e.volL)}</span>{e.lots.map((x) => <LotLink key={x.portionId} id={x.lotId} />)}
        {e.ageMoyen !== null ? <span data-solera-age={fmt(e.ageMoyen, 1)}>{`Âge moyen : ${fmt(e.ageMoyen, 1)} an(s)`}{e.connu < 0.995 ? ` (sur ${fmt(e.connu * 100, 0)} % du vin)` : ''}</span> : null}
        {lect ? null : <span className="ml-auto flex flex-wrap gap-2"><Btn size="sm" kind="primary" disabled={!(e.volL > 0)} onClick={() => onOp(SOLERA_SOUS_TYPE, soleraRechargePreset(db, R, sol, i, defaultDate))} data-solera-recharger={i}>Recharger…</Btn><Btn size="sm" disabled={!(e.volL > 0)} onClick={() => onOp('transfert', { portionId: e.lots[0].portionId })} data-solera-prelever={i}>Prélever…</Btn></span>}</div>
      {e.lots.length > 1 ? <Notice tone="warn">Plusieurs lots dans cette cuve : « Recharger… » les réunit.</Notice> : null}
      {e.volL > 0 ? <div className="mt-2 grid gap-1" data-solera-annees={e.annees.length}>{e.annees.map((a) => (<div key={a.an || 'nv'} className="flex items-center gap-2 text-sm" data-solera-annee={a.an || 'nv'}>
        <span className="num" style={{ width: 96 }}>{a.an || 'non millésimé'}</span><span style={{ flex: '1 1 0', minWidth: 40, height: 10, borderRadius: 5, background: 'var(--surface2)', overflow: 'hidden' }} aria-hidden="true"><span style={{ display: 'block', height: '100%', width: `${Math.max(1, a.part * 100)}%`, background: 'var(--accent)' }} /></span><span className="num" style={{ width: 120, textAlign: 'right' }}>{`${fmt(a.part * 100, 1)} % · ${fmtL(a.volL)}`}</span></div>))}</div>
        : <p className="help">Cuve vide : versez-y le premier vin par un transfert ou un assemblage.</p>}
      {e.mouvements.length ? <details className="mt-2" data-solera-mouvements={e.mouvements.length}><summary>{`Recharges et prélèvements (${e.mouvements.length})`}</summary>
        <Tbl rows={e.mouvements} cols={[{ h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Mouvement', r: (x) => (x.kind === 'recharge' ? <Chip tone="ok">Recharge</Chip> : <Chip tone="info">Prélèvement</Chip>) }, { h: 'Volume', cls: 'r', r: (x) => <span className="num">{fmtL(x.volL)}</span> },
          { h: 'Part renouvelée', cls: 'r', r: (x) => (x.kind === 'recharge' ? <span className="num">{`${fmt(x.pct * 100, 1)} %`}</span> : '—') }, { h: 'Lot', r: (x) => (x.lotId ? <LotLink id={x.lotId} /> : '—') }]} /></details> : null}
    </div>))}</div>
  </div>);
}
function SoleraForm({ id, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const x0 = id ? soleraDe(db, id) : null;
  const [f, setF] = useState(() => (x0 ? { nom: x0.nom, code: x0.code || '', contenantIds: [...x0.contenantIds], debut: x0.debut || '', notes: x0.notes || '' } : { nom: '', code: '', contenantIds: [''], debut: '', notes: '' }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const cs = f.contenantIds; const maj = (i, v) => set('contenantIds', cs.map((c, j) => (j === i ? v : c)));
  const enregistrer = () => { const r = act((d) => soleraSave(d, f, id, uid), 'Réserve perpétuelle enregistrée.'); if (r && r.ok) onClose(); };
  return (<Sheet title={x0 ? 'Modifier la réserve perpétuelle' : 'Nouvelle réserve perpétuelle'} sub="Le suivi se fait sur le contenant : tout vin qui y entre ou en sort est compté." onClose={onClose}
    footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={enregistrer} data-solera-ok="">✓ Valider</Btn></>}>
    <div className="space-y-3" data-solera-form="">
      <G><Field label="Nom" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} aria-label="Nom de la réserve perpétuelle" /></Field>
        <Field label="Début du code des lots" champ="code" help={`Chaque recharge crée un lot : ${(f.code || soleraCodeBase(f.nom))}-26…`}><TI value={f.code} onChange={(v) => set('code', v)} placeholder={soleraCodeBase(f.nom)} aria-label="Début du code des lots" /></Field></G>
      <Group label="Contenants, du plus ancien au plus jeune" champ="contenantIds"><div className="space-y-2">{cs.map((c, i) => (<div key={i} className="flex items-center gap-2" data-solera-contenant={i}><div style={{ flex: '1 1 0', minWidth: 0 }}><SI value={c} onChange={(v) => maj(i, v)} options={contOptions(db)} placeholder="Choisir le contenant…" aria-label={`Contenant ${i + 1}`} /></div>{cs.length > 1 ? <Btn size="sm" kind="ghost" onClick={() => set('contenantIds', cs.filter((_, j) => j !== i))} aria-label={`Retirer le contenant ${i + 1}`}>✕</Btn> : null}</div>))}
        <Btn size="sm" onClick={() => set('contenantIds', [...cs, ''])} data-solera-contenant-ajouter="">＋ Étage plus jeune</Btn></div></Group>
      <Field label="Commencée le (facultatif)" champ="debut" help="Les mouvements d’avant cette date ne sont pas comptés."><DI value={f.debut} onChange={(v) => set('debut', v)} /></Field>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
    </div>
  </Sheet>);
}
