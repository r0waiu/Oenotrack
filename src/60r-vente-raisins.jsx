/* ============ VENTE DE RAISINS : FORMULAIRE, LISTE DU PRESSOIR, BON DE LIVRAISON (0.200.0-alpha.1) ============
   Moteur : 19c-vente-raisins.js. Ouvert depuis Pressoir › Pesées et « ＋ Opération » (OpForm). */
function VenteRaisinsForm({ editId, preset, onClose, reprise }) {
  const { db, R, defaultDate, moi } = useApp(); const actDep = useActDependants(); const old = editId ? db.ops.find((o) => o.id === editId) : null; const lect = useLectureSeule('pressoir'); const lecture = lect || !!(old && isLocked(db, old.date));
  const [f, setF] = useState(() => (reprise ? reprise.f : old ? venteRaisinsVersForm(old) : { ...venteRaisinsVide(db, defaultDate, moi), ...(preset || {}) })); const [bon, setBon] = useState(null);
  const fermer = useSaisieReprise(VenteRaisinsForm, { editId, preset }, { f }, onClose, { reprise });
  const upd = (p) => setF((x) => ({ ...x, ...p })); const set = (k, v) => upd({ [k]: v });
  const parc = (db.parcelles || []).find((x) => x && x.id === f.parcelleId) || null; const apps = ((db.lists || {}).appellations || []).filter((a) => a && (!a.masque || a.id === f.appellationId));
  const choisirParcelle = (v) => { const p = (db.parcelles || []).find((x) => x && x.id === v); upd({ parcelleId: v, ...(p ? { cruId: p.cruId || f.cruId, ...peseeParcellePatch(p), ...(p.appellationId ? { appellationId: p.appellationId } : {}) } : {}) }); };
  const alertes = useMemo(() => venteRaisinsAlertes(db, R, f, editId), [db, R, f, editId]);
  const enregistrer = async (imprimer) => { const r = await actDep((d, o) => venteRaisinsSave(d, f, editId || null, o), old ? 'Vente de raisins modifiée.' : 'Vente de raisins enregistrée.', !!old); if (r && r.ok) { if (imprimer) setBon(r.op.id); else onClose(); } };
  if (bon) return <BonVenteRaisins id={bon} onClose={onClose} />;
  return (
    <Sheet title="Vente de raisins" sub="Raisins vendus à la récolte : ils n’entrent pas en cave et ne sont ni pesés ni pressés chez vous." onClose={fermer}
      footer={lecture ? <Btn onClick={onClose}>Fermer</Btn> : <><Btn onClick={fermer}>Annuler</Btn><Btn onClick={() => enregistrer(true)} data-vente-raisins-bon="">✓ Valider et imprimer le bon</Btn><Btn kind="primary" onClick={() => enregistrer(false)} data-vente-raisins-ok="">✓ Valider</Btn></>}>
      <fieldset disabled={lecture} className="space-y-3" data-vente-raisins-form="">
        <G><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field>
          <Field label="Poids vendu (kg)" champ="kg"><NI value={f.kg} unite="kg" onChange={(v) => set('kg', v)} placeholder="ex. 4 000" aria-label="Poids vendu" /></Field></G>
        <Field label="Acheteur" champ="acheteurId" help="Négociant, coopérative ou vigneron qui reçoit les raisins."><ApporteurSelect value={f.acheteurId} onChange={(v) => set('acheteurId', v)} placeholder="Acheteur : commencez à écrire…" ariaLabel="Acheteur" /></Field>
        <G><Field label="Parcelle" champ="parcelleId"><ParcelleSelect value={f.parcelleId} preset={{ cruId: f.cruId, cepageId: f.cepageId }} onChange={choisirParcelle} /></Field>
          <Field label="Cru (village)" champ="cruId" help={parc ? undefined : 'À indiquer si la parcelle n’est pas dans votre liste.'}><CruSelect value={f.cruId} onChange={(v) => set('cruId', v)} /></Field></G>
        <G n={3}><Field label="Cépage" champ="cepageId"><CepagePeseeSelect f={f} upd={upd} options={opts(db, 'cepages')} parcelle={parc} placeholder="Choisir…" aria-label="Cépage" /></Field>
          <Field label="Appellation" champ="appellationId"><SI plain value={f.appellationId || ''} onChange={(v) => set('appellationId', v)} options={[{ value: '', label: 'Non précisée' }, ...apps.map((a) => ({ value: a.id, label: a.label, donnee: true }))]} aria-label="Appellation des raisins vendus" /></Field>
          <Field label="Revendication"><SI value={f.qualifId} onChange={(v) => set('qualifId', v)} options={qualifOptions(db, f.qualifId)} aria-label="Revendication" /></Field></G>
        {alertes.map((m) => <Notice key={m} tone="warn">{m}</Notice>)}
        <Field label="N° de bon (facultatif)" champ="ref"><TI value={f.ref} onChange={(v) => set('ref', v)} aria-label="N° de bon" maxLength={80} /></Field>
        <OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} />
        <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} /></Field>
      </fieldset>
    </Sheet>
  );
}
// bon de livraison : même présentation que le ticket de pesée
function BonVenteRaisins({ id, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const o = db.ops.find((x) => x.id === id); const out = useReportOutput(ref, `bon-livraison-raisins-${o ? o.date : ''}`); if (!estVenteRaisins(o)) return null;
  const a = venteAcheteur(db, o); const app = venteAppellation(db, o); const cumul = sum(ventesRaisinsAnnee(db, yearOf(o.date)).filter((x) => x.venteRaisins.acheteurId === o.venteRaisins.acheteurId && (x.date < o.date || (x.date === o.date && num(x.seq) <= num(o.seq)))), venteRaisinsKg);
  const infos = [['Appellation', app ? lbl(db, 'appellations', app) : '—', !!app], ['N° de bon', o.ref || '—', true], ['Livré par', operateursNoms(db, o.operateurs) || '—', true]];
  return (<Sheet wide title="Bon de livraison de raisins" sub="À remettre à l’acheteur" onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><BoutonsSortie out={out} /></>}>
    <div ref={ref} className="report bon" data-bon-vente-raisins="">
      <div className="bon-tete"><div className="bon-bloc"><div className="bon-lbl">Vendeur</div><b translate="no">{(db.entreprise || {}).nom || '—'}</b>{(db.entreprise || {}).adresse ? <div style={{ whiteSpace: 'pre-line' }} translate="no">{db.entreprise.adresse}</div> : null}{entrepriseIdentTexte(db) ? <div className="muted" translate="no">{entrepriseIdentTexte(db)}</div> : null}</div>
        <div className="bon-bloc"><div className="bon-camp">{`Vendanges ${yearOf(o.date)}`}</div><div className="bon-lbl">Acheteur</div><b translate="no">{a ? a.nom : '—'}</b>{a && a.commune ? <div translate="no">{a.commune}</div> : null}{a && a.ident ? <div className="muted" translate="no">{a.ident}</div> : null}</div></div>
      <h1>Bon de livraison de raisins</h1><p className="bon-ligne">{`Livraison du ${fmtDate(o.date)}`}</p>
      <table><thead><tr><th>Cépage</th><th>Cru (village)</th><th>Parcelle</th><th>Revendication</th><th>Poids net</th></tr></thead><tbody><tr><td>{apportCepageTexte(db, o)}</td><td>{o.cruId ? cruName(db, o.cruId) : '—'}</td><td>{o.parcelleId ? parcelleName(db, o.parcelleId) : '—'}</td><td>{qLabel(o.qualifId)}</td><td>{kgTxt(venteRaisinsKg(o))}</td></tr></tbody></table>
      <table><tbody>{infos.map(([k, v]) => <tr key={k}><th style={{ width: '42%' }}>{k}</th><td>{v}</td></tr>)}<tr><th>Cumul livré à cet acheteur</th><td>{kgTxt(cumul)}</td></tr></tbody></table>
      {o.notes ? <><h3>Observations</h3><p style={{ whiteSpace: 'pre-line' }}>{o.notes}</p></> : null}
      <BonSignatures a="Signature du vendeur" b="Signature de l’acheteur" />
    </div></Sheet>);
}
// liste de l'année, sous le registre des pesées
function VentesRaisinsSec({ annee }) {
  const { db, R, camp, act, confirm } = useApp(); const droits = usePressoirDroits(); const [form, setForm] = useState(null); const [bon, setBon] = useState(null); const L = useMemo(() => ventesRaisinsAnnee(db, annee).slice().reverse(), [db, annee]);
  const bouton = droits.ecrit ? <Btn disabled={camp.figee} onClick={() => setForm({})} data-vente-raisins-nouvelle="">＋ Vente de raisins</Btn> : null;
  const del = (o) => opSupprimerDemander({ db, confirm, act }, o, { corps: `${opNom(o)} du ${fmtDate(o.date)} — ${opSummaryEcran(db, R, o)}.`, fn: (d, x) => opDelete(d, o.id, x), msg: 'Vente de raisins supprimée.' });
  return (<div data-ventes-raisins={L.length}>
    {L.length ? <Sec title={`Raisins vendus ${annee}`} right={bouton}>
      <Tbl id="ventes-raisins" perso={false} rows={L} cols={[{ h: 'Date', r: (o) => <span className="num">{fmtDate(o.date)}</span> }, { h: 'Acheteur', r: (o) => <span translate="no">{venteAcheteurNom(db, o)}</span> }, { h: 'Origine', r: (o) => <span translate="no">{[o.cruId ? cruName(db, o.cruId) : '', o.parcelleId ? parcelleName(db, o.parcelleId) : ''].filter(Boolean).join(' · ')}</span> }, { h: 'Cépage', r: (o) => apportCepageTexte(db, o) }, { h: 'N° de bon', r: (o) => o.ref || '—' }, { h: 'Poids vendu', cls: 'r', r: (o) => <span className="num">{kgTxt(venteRaisinsKg(o))}</span> },
        { h: '', r: (o) => <div className="flex flex-wrap items-center gap-1"><Btn size="sm" onClick={() => setBon(o.id)} data-vente-raisins-imprimer={o.id}>🖨 Bon</Btn>{droits.ecrit && !isLocked(db, o.date) ? <LigneActions titre={venteAcheteurNom(db, o)} onModifier={() => setForm({ id: o.id })} onSupprimer={droits.annuler ? () => del(o) : null} /> : null}</div> }]} />
      <p className="help mt-2">{`Total vendu : ${kgTxt(sum(L, venteRaisinsKg))}, hors du registre des pesées et des raisins à presser ; compté dans le rendement des parcelles et la déclaration de récolte.`}</p>
    </Sec> : bouton ? <div className="mb-4 flex flex-wrap items-center gap-2 text-sm text-ink2"><span>Vous vendez une partie de vos raisins ?</span>{bouton}</div> : null}
    {form ? <VenteRaisinsForm editId={form.id || null} onClose={() => setForm(null)} /> : null}
    {bon ? <BonVenteRaisins id={bon} onClose={() => setBon(null)} /> : null}
  </div>);
}
