/* Œnotrack 0.177.0-alpha.1 — réserve de propriété des contrats d'achat suivie dans les lots et les assemblages (moteur : 16ygb-reserve-propriete.js) :
   Pressoir › Contrats & apports, fiche d'un lot, formulaires qui prennent du vin (jamais un refus), document imprimable. */
const rpPct = (v) => `${fmt(Math.round(v * 1000) / 10)} %`;
function RpPaieChip({ x }) { return x.active ? <Chip tone="warn" data-rp-etat="en_cours">{x.paye.sans ? 'Aucun paiement noté' : `Payé à ${rpPct(x.paye.part)}`}</Chip> : <Chip tone="ok" data-rp-etat="levee">{x.paye.le ? `Réserve levée le ${fmtDate(x.paye.le)}` : 'Réserve levée'}</Chip>; }

// tableau d'une réserve : lots, sur lattes ou en flacons, qui contiennent ce que le vendeur a livré
function RpLots({ x, onLot }) {
  return (<Tbl perso={false} rows={x.lots.map((l) => ({ ...l, id0: l.id, id: `${l.kind}:${l.id}` }))} empty="Plus rien en cave ne vient de ces livraisons." rowProps={(l) => ({ 'data-rp-lot': l.id0 })} cols={[
    { h: 'Lot', r: (l) => (l.kind === 'lot' && onLot ? <LotLink id={l.id0} /> : <b translate="no">{l.code}</b>) }, { h: 'État', r: (l) => <span>{pcNatureLabel(l.nature)}</span> },
    { h: 'Part du lot', cls: 'r', r: (l) => <span className="num" data-rp-part="">{rpPct(l.part)}</span> }, { h: 'Volume du contrat', cls: 'r', r: (l) => <span className="num">{fmtL(l.resL)}</span> }, { h: 'Part non payée', cls: 'r', r: (l) => <span className="num">{fmtL(l.duL)}</span> },
    { h: '', r: (l) => (l.part < 0.9995 ? <Chip data-rp-melange="">mélangé</Chip> : null) }]} />);
}
const rpRecu = (x) => (x.ligne.recuKg ? `${fmt(x.ligne.recuKg, 0)} kg` : fmtL(x.ligne.recuHL * 100));

// Pressoir › Contrats & apports
function RpSec() {
  const { db, R } = useApp(); const [imp, setImp] = useState(false); const [tous, setTous] = useState(false); const E = useMemo(() => (rpActif(db) ? rpEtat(db, R) : null), [db, R]);
  if (!E) return null; const L = E.lignes.filter((x) => tous || x.active); const levees = E.lignes.filter((x) => !x.active).length;
  return (<Sec title={`Réserve de propriété (${E.lignes.filter((x) => x.active).length})`} data-rp={E.lignes.length} right={<>{levees ? <Btn onClick={() => setTous(!tous)} aria-pressed={tous} data-rp-levees={levees}>{tous ? 'Masquer les réserves levées' : `Voir les réserves levées (${levees})`}</Btn> : null}<Btn onClick={() => setImp(true)} data-rp-imprimer="">🖨 Imprimer</Btn></>}>
    <p className="help mb-2"><span>Raisins, moûts et vins livrés avec une clause de réserve de propriété et pas encore entièrement payés, suivis dans les lots, les assemblages et les flacons au prorata des volumes.</span> <span>{RP_MENTION}</span></p>
    {L.length ? <div className="space-y-3">{L.map((x) => (<div key={x.cle} className="card p-3" data-rp-ligne={x.cle} data-rp-active={x.active ? 'oui' : 'non'}>
      <div className="flex flex-wrap items-center gap-2"><b translate="no">{x.contrat.numero}</b><span className="mr-auto" translate="no">{apporteurName(db, x.contrat.partenaireId)}</span><span className="text-sm">{`Vendanges ${x.campagne}`}</span><RpPaieChip x={x} /></div>
      <p className="text-sm"><span>{`Livré : ${rpRecu(x)}`}</span>{x.active ? <> · <span data-rp-en-cave="">{`Encore en cave : ${fmtL(x.enCaveL)}`}</span> · <b data-rp-du="">{`Part non payée : ${fmtL(x.duL)}`}</b></> : null}</p>
      {x.active ? <RpLots x={x} onLot /> : null}
    </div>))}</div> : <Empty>Aucune réserve en cours : toutes les livraisons sont payées, ou rien n’est encore livré.</Empty>}
    {imp ? <RpSheet onClose={() => setImp(false)} /> : null}
  </Sec>);
}
function RpSheet({ onClose }) {
  const { db, R } = useApp(); const ref = useRef(null); const E = useMemo(() => rpEtat(db, R), [db, R]); const L = E.lignes.filter((x) => x.active); const out = useReportOutput(ref, `reserve-propriete-${todayISO()}`, { orientation: 'portrait' });
  return (<Sheet wide title="Réserve de propriété" sub={RP_MENTION} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-rp-rapport={L.length}>
      <ReportHead title="Réserve de propriété — état des stocks" sub={`Au ${fmtDate(todayISO())}`} />
      {L.map((x) => <div key={x.cle} className="rpt-item"><h2><span translate="no">{`${x.contrat.numero} — ${apporteurName(db, x.contrat.partenaireId)}`}</span></h2>
        <p><span>{`Vendanges ${x.campagne}`}</span> · <span>{`Livré : ${rpRecu(x)}`}</span> · <span>{x.paye.sans ? 'Aucun paiement noté' : `Payé à ${rpPct(x.paye.part)}`}</span></p>
        <RTable head={['Lot', 'État', 'Part du lot', 'Volume du contrat', 'Part non payée']} rows={[...x.lots.map((l) => [l.code, pcNatureLabel(l.nature), rpPct(l.part), fmtL(l.resL), fmtL(l.duL)]), ['Total', '', '', fmtL(x.enCaveL), fmtL(x.duL)]]} empty="Plus rien en cave ne vient de ces livraisons." /></div>)}
      {L.length ? null : <p>Aucune réserve en cours.</p>}
      <p className="muted">{RP_MENTION}</p>
    </div></div>
  </Sheet>);
}
// une réserve en une ligne : vendeur et contrat (données), part, part non payée
function RpTexte({ y }) { const { db } = useApp(); return <span><b translate="no">{`${apporteurName(db, y.ligne.contrat.partenaireId)} · ${y.ligne.contrat.numero}`}</b> : <span>{`${rpPct(y.part)} du lot (${fmtL(y.resL)}), part non payée ${fmtL(y.duL)}.`}</span></span>; }
// fiche d'un lot ou d'un lot fini
function RpLotNotice({ kind = 'lot', id }) {
  const { db, R } = useApp(); const L = useMemo(() => rpDuLot(db, R, kind, id), [db, R, kind, id]); if (!L.length) return null;
  return (<div className="mb-3" data-rp-lot-notice={L.length}><Notice tone="warn" title="Réserve de propriété"><ul>{L.map((y) => <li key={y.ligne.cle}><RpTexte y={y} /></li>)}</ul></Notice></div>);
}
// formulaires d'assemblage, de tirage, de dégorgement et de sortie : rappel, jamais un refus
function RpSaisieNotice({ type, f, Rd }) {
  const { db } = useApp(); const L = useMemo(() => rpAlerteSaisie(db, Rd, type, f), [db, Rd, type, f]); if (!L.length) return null;
  return (<div className="mb-3" data-rp-saisie={L.length}><Notice tone="warn" title="Ce vin contient une part sous réserve de propriété"><ul>{L.flatMap((x) => x.lots.map((y) => <li key={`${x.ligne.cle}-${y.id}`}><span translate="no">{y.code}</span> — <RpTexte y={{ ...y, ligne: x.ligne }} /></li>))}</ul>
    <span>{type === 'sortie' || type === 'casse' ? 'Vérifiez avec le contrat que ce vin peut quitter la cave avant le paiement complet.' : 'La réserve suit le vin dans le nouveau lot, au prorata des volumes.'}</span></Notice></div>);
}
