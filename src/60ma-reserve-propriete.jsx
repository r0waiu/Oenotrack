/* Œnotrack 0.177.0-alpha.1 — réserve de propriété des contrats d'achat suivie dans les lots et les assemblages (moteur : 16ygb-reserve-propriete.js) :
   Pressoir › Contrats & apports, fiche d'un lot, formulaires qui prennent du vin (jamais un refus), document imprimable. */
const rpPct = (v) => `${fmt(Math.round(v * 1000) / 10)} %`;
// état d'une réserve en clair ; 0.194.0-alpha.1 : sans parler de paiement quand les prix sont masqués
const rpEtatTexte = (x) => (!x.active ? (x.paye.le ? `Réserve levée le ${fmtDate(x.paye.le)}` : 'Réserve levée') : !financesAffichees() ? 'Réserve en cours' : x.paye.sans ? 'Aucun paiement noté' : `Payé à ${rpPct(x.paye.part)}`);
function RpPaieChip({ x }) { return <Chip tone={x.active ? 'warn' : 'ok'} data-rp-etat={x.active ? 'en_cours' : 'levee'}>{rpEtatTexte(x)}</Chip>; }

// tableau d'une réserve : lots, sur lattes ou en flacons, qui contiennent ce que le vendeur a livré
function RpLots({ x, onLot }) {
  return (<Tbl perso={false} rows={x.lots.map((l) => ({ ...l, id0: l.id, id: `${l.kind}:${l.id}` }))} empty="Plus rien en cave ne vient de ces livraisons." rowProps={(l) => ({ 'data-rp-lot': l.id0 })} cols={[
    { h: 'Lot', r: (l) => (l.kind === 'lot' && onLot ? <LotLink id={l.id0} /> : <b translate="no">{l.code}</b>) }, { h: 'État', r: (l) => <span>{rpNature(l.nature)}</span> },
    { h: 'Part du lot', cls: 'r', r: (l) => <span className="num" data-rp-part="">{rpPct(l.part)}</span> }, { h: 'Volume du contrat', cls: 'r', r: (l) => <span className="num">{fmtL(l.resL)}</span> }, ...(financesAffichees() ? [{ h: 'Part non payée', cls: 'r', r: (l) => <span className="num">{fmtL(l.duL)}</span> }] : []),
    { h: '', r: (l) => (l.part < 0.9995 ? <Chip data-rp-melange="">mélangé</Chip> : null) }]} />);
}
const rpRecu = (x) => (x.ligne.recuKg ? `${fmt(x.ligne.recuKg, 0)} kg` : fmtL(x.ligne.recuHL * 100));

// « Contrat payé » : une campagne réglée en un geste (tout contrat, avec ou sans clause)
function RpPayerSheet({ cid, annee, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const c = caContratDe(db, cid); const [f, set] = useDraft({ payeLe: todayISO(), ref: '' }); const l = useMemo(() => rpLigne(db, cid, annee), [db, cid, annee]);
  if (!c) return null; const P = caPaiements(c, annee); const reste = P.filter((e) => !e.payeLe).length; const tot = l ? caMontant(c, l) : null;
  const fin = financesAffichees(); const save = () => { const r = act((d) => rpContratPayer(d, cid, annee, f, uid), fin ? 'Contrat marqué payé pour cette campagne.' : 'Réserve de propriété levée pour cette campagne.'); if (r && r.ok) onClose(); };
  // 0.194.0-alpha.1 : prix et paiements masqués → levée de la réserve seulement
  if (!fin) return (<FormSheet title={`Lever la réserve de propriété — ${c.numero} · vendanges ${annee}`} onClose={onClose} onSave={save} saveLabel="✓ Lever la réserve">
    <div className="space-y-3" data-rp-payer-fiche={cid}>
      <Notice tone="info"><span>Ce qui a été livré pour cette campagne n’est plus suivi comme propriété du vendeur.</span> <span>Vous pourrez la remettre.</span></Notice>
      <div className="grid2"><Field label="Levée le" champ="payeLe"><DI value={f.payeLe} onChange={(v) => set('payeLe', v)} aria-label="Date de la levée" data-rp-paye-le="" /></Field><Field label="Référence (facultatif)"><TI value={f.ref} onChange={(v) => set('ref', v)} aria-label="Référence de la levée" /></Field></div>
    </div>
  </FormSheet>);
  return (<FormSheet title={`Contrat payé — ${c.numero} · vendanges ${annee}`} onClose={onClose} onSave={save} saveLabel="✓ Contrat payé">
    <div className="space-y-3" data-rp-payer-fiche={cid}>
      <Notice tone="info"><span>{P.length ? `${reste} échéance(s) restante(s) seront marquées payées à cette date.` : 'Aucune échéance n’est notée : une échéance de 100 %, payée à cette date, est ajoutée.'}</span> <span>Vous pourrez l’annuler.</span></Notice>
      {tot != null ? <p className="text-sm">{`Montant d’après le prix et le reçu : ${fmt(tot, 2)} €`}</p> : null}
      <div className="grid2"><Field label="Payé le" champ="payeLe"><DI value={f.payeLe} onChange={(v) => set('payeLe', v)} aria-label="Date du paiement" data-rp-paye-le="" /></Field><Field label="Référence (facultatif)"><TI value={f.ref} onChange={(v) => set('ref', v)} aria-label="Référence du paiement" /></Field></div>
    </div>
  </FormSheet>);
}
// annuler le règlement en un geste, après confirmation
function useRpAnnuler() { const suppr = useSupprimer(); return (c, a) => (!financesAffichees() ? suppr(`Remettre la réserve de propriété de ${c.numero} (vendanges ${a}) ?`, (d) => rpContratPayerAnnuler(d, c.id, a), 'Réserve de propriété remise.', { corps: 'Ce qui a été livré pour cette campagne est de nouveau suivi dans les lots.', ok: 'Remettre la réserve' }) : suppr(`Annuler « contrat payé » de ${c.numero} (vendanges ${a}) ?`, (d) => rpContratPayerAnnuler(d, c.id, a), 'Paiement annulé.', { corps: 'Les échéances marquées par ce geste redeviennent à payer. Celles qui étaient déjà payées le restent.', ok: 'Annuler le paiement' })); }
function RpSoldeTexte({ c, a }) { const { db } = useApp(); const s = rpSolde(c, a); return s ? <span className="text-ink2" data-rp-solde=""><span>{`${financesAffichees() ? 'Marqué payé' : 'Levée notée'} le ${fmtDate(String(s.le).slice(0, 10))}`}</span>{s.par ? <> <span>par</span> <span translate="no">{utilisateurNom(db, s.par)}</span></> : null}</span> : null; }

// Pressoir › Contrats & apports
function RpSec() {
  const { db, R } = useApp(); const lect = useLectureSeule('pressoir'); const [payer, setPayer] = useState(null); const annuler = useRpAnnuler(); const [imp, setImp] = useState(false); const [tous, setTous] = useState(false); const E = useMemo(() => (rpActif(db) ? rpEtat(db, R) : null), [db, R]);
  if (!E) return null; const L = E.lignes.filter((x) => tous || x.active); const levees = E.lignes.filter((x) => !x.active).length;
  return (<Sec title={`Réserve de propriété (${E.lignes.filter((x) => x.active).length})`} data-rp={E.lignes.length} right={<>{levees ? <Btn onClick={() => setTous(!tous)} aria-pressed={tous} data-rp-levees={levees}>{tous ? 'Masquer les réserves levées' : `Voir les réserves levées (${levees})`}</Btn> : null}<Btn onClick={() => setImp(true)} data-rp-imprimer="">🖨 Imprimer</Btn></>}>
    <p className="help mb-2"><span>{financesAffichees() ? 'Raisins, moûts et vins livrés avec une clause de réserve de propriété et pas encore entièrement payés, suivis dans les lots, les assemblages et les flacons au prorata des volumes.' : 'Raisins, moûts et vins livrés avec une clause de réserve de propriété, suivis dans les lots, les assemblages et les flacons au prorata des volumes, jusqu’à la levée de la réserve.'}</span> <span>{rpMention()}</span></p>
    {L.length ? <div className="space-y-3">{L.map((x) => (<div key={x.cle} className="card p-3" data-rp-ligne={x.cle} data-rp-active={x.active ? 'oui' : 'non'}>
      <div className="flex flex-wrap items-center gap-2"><b translate="no">{x.contrat.numero}</b><span className="mr-auto" translate="no">{apporteurName(db, x.contrat.partenaireId)}</span><span className="text-sm">{`Vendanges ${x.campagne}`}</span><RpPaieChip x={x} />
        {lect ? null : x.active ? <Btn size="sm" onClick={() => setPayer(x)} data-rp-payer={x.cle}>{financesAffichees() ? '✓ Contrat payé…' : '✓ Lever la réserve…'}</Btn> : rpSolde(x.contrat, x.campagne) ? <Btn size="sm" onClick={() => annuler(x.contrat, x.campagne)} data-rp-payer-annuler={x.cle}>{financesAffichees() ? 'Annuler le paiement…' : 'Remettre la réserve…'}</Btn> : null}</div>
      <p className="text-sm"><span>{`Livré : ${rpRecu(x)}`}</span>{x.active ? <> · <span data-rp-en-cave="">{`Encore en cave : ${fmtL(x.enCaveL)}`}</span>{financesAffichees() ? <> · <b data-rp-du="">{`Part non payée : ${fmtL(x.duL)}`}</b></> : null}</> : <> · <RpSoldeTexte c={x.contrat} a={x.campagne} /></>}</p>
      {x.active ? <RpLots x={x} onLot /> : null}
    </div>))}</div> : <Empty>{financesAffichees() ? 'Aucune réserve en cours : toutes les livraisons sont payées, ou rien n’est encore livré.' : 'Aucune réserve en cours : toutes sont levées, ou rien n’est encore livré.'}</Empty>}
    {imp ? <RpSheet onClose={() => setImp(false)} /> : null}
    {payer ? <RpPayerSheet cid={payer.contrat.id} annee={payer.campagne} onClose={() => setPayer(null)} /> : null}
  </Sec>);
}
function RpSheet({ onClose }) {
  const { db, R } = useApp(); const fin = financesAffichees(); const ref = useRef(null); const E = useMemo(() => rpEtat(db, R), [db, R]); const L = E.lignes.filter((x) => x.active); const out = useReportOutput(ref, `reserve-propriete-${todayISO()}`, { orientation: 'portrait' });
  return (<Sheet wide title="Réserve de propriété" sub={rpMention()} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-rp-rapport={L.length}>
      <ReportHead title="Réserve de propriété — état des stocks" sub={`Au ${fmtDate(todayISO())}`} />
      {L.map((x) => <div key={x.cle} className="rpt-item"><h2><span translate="no">{`${x.contrat.numero} — ${apporteurName(db, x.contrat.partenaireId)}`}</span></h2>
        <p><span>{`Vendanges ${x.campagne}`}</span> · <span>{`Livré : ${rpRecu(x)}`}</span> · <span>{rpEtatTexte(x)}</span></p>
        <RTable head={['Lot', 'État', 'Part du lot', 'Volume du contrat', ...(fin ? ['Part non payée'] : [])]} rows={[...x.lots.map((l) => [l.code, rpNature(l.nature), rpPct(l.part), fmtL(l.resL), ...(fin ? [fmtL(l.duL)] : [])]), ['Total', '', '', fmtL(x.enCaveL), ...(fin ? [fmtL(x.duL)] : [])]]} empty="Plus rien en cave ne vient de ces livraisons." /></div>)}
      {L.length ? null : <p>Aucune réserve en cours.</p>}
      <p className="muted">{rpMention()}</p>
    </div></div>
  </Sheet>);
}
// une réserve en une ligne : vendeur et contrat (données), part, part non payée
function RpTexte({ y }) { const { db } = useApp(); return <span><b translate="no">{`${apporteurName(db, y.ligne.contrat.partenaireId)} · ${y.ligne.contrat.numero}`}</b> : <span>{financesAffichees() ? `${rpPct(y.part)} du lot (${fmtL(y.resL)}), part non payée ${fmtL(y.duL)}.` : `${rpPct(y.part)} du lot (${fmtL(y.resL)}).`}</span></span>; }
// fiche d'un lot ou d'un lot fini
function RpLotNotice({ kind = 'lot', id }) {
  const { db, R } = useApp(); const L = useMemo(() => rpDuLot(db, R, kind, id), [db, R, kind, id]); if (!L.length) return null;
  return (<div className="mb-3" data-rp-lot-notice={L.length}><Notice tone="warn" title="Réserve de propriété"><ul>{L.map((y) => <li key={y.ligne.cle}><RpTexte y={y} /></li>)}</ul></Notice></div>);
}
// formulaires d'assemblage, de tirage, de dégorgement et de sortie : rappel, jamais un refus
function RpSaisieNotice({ type, f, Rd }) {
  const { db } = useApp(); const L = useMemo(() => rpAlerteSaisie(db, Rd, type, f), [db, Rd, type, f]); if (!L.length) return null;
  return (<div className="mb-3" data-rp-saisie={L.length}><Notice tone="warn" title="Ce vin contient une part sous réserve de propriété"><ul>{L.flatMap((x) => x.lots.map((y) => <li key={`${x.ligne.cle}-${y.id}`}><span translate="no">{y.code}</span> — <RpTexte y={{ ...y, ligne: x.ligne }} /></li>))}</ul>
    <span>{type === 'sortie' || type === 'casse' ? (financesAffichees() ? 'Vérifiez avec le contrat que ce vin peut quitter la cave avant le paiement complet.' : 'Vérifiez avec le contrat que ce vin peut quitter la cave avant la levée de la réserve.') : 'La réserve suit le vin dans le nouveau lot, au prorata des volumes.'}</span></Notice></div>);
}
