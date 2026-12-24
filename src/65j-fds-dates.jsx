/* ============ FDS EN VIGUEUR À UNE DATE (0.197.0-alpha.1) ============
   Moteur : 16bz-fds-dates.js. Bouton « FDS à une date… » des intrants, des produits d'hygiène et de maintenance, et des pièces d'un audit
   (date proposée : fin de la période). Les versions archivées s'ouvrent comme les autres ; rien n'est modifié. */
const FDS_DATE_TYPES = { produit: ['produit'], produitHygiene: ['produitHygiene'], produitMaintenance: ['produitMaintenance'] }; // listes stables (mémorisation)
const FDS_DATE_PIECES = { intrants_fiches: 'produit', produits_hygiene: 'produitHygiene', produits_maintenance: 'produitMaintenance' }; // pièces d'un audit
function FdsDateBtn({ types, date, label = '📅 FDS à une date…' }) {
  const [on, setOn] = useState(false);
  return <><Btn size="sm" onClick={() => setOn(true)} data-fds-date-ouvrir={(types || ['toutes']).join(',')}>{label}</Btn>{on ? <FdsDateSheet types={types} date0={date} onClose={() => setOn(false)} /> : null}</>;
}
function FdsDateSheet({ types, date0, onClose }) {
  const { db, toast } = useApp(); const ref = useRef(null); const [date, setDate] = useState(isoOK(date0) ? date0 : todayISO()); const [inactifs, setInactifs] = useState(false); const [seul, setSeul] = useState(false); const [vu, setVu] = useState(null);
  const L = useMemo(() => (isoValide(date) ? fdsTableauLe(db, date, { types, inactifs }) : []), [db, date, types, inactifs]); const V = seul ? L.filter((x) => x.etat !== 'jointe' || !x.actuelle) : L; const n = (k) => L.filter((x) => x.etat === k).length;
  const out = useReportOutput(ref, `fds-au-${date}`, { orientation: 'paysage' }); const excel = () => drExporterExcel([{ nom: 'FDS', lignes: [FDS_DATE_ENTETES, ...fdsTableauLignes(V)] }], `fds-au-${date}`, toast, '');
  const ligne = (x) => { const C = fdsTableauLignes([x])[0]; return C.map((c, i) => (i === 1 ? <span translate="no" data-fds-date-ligne={x.cle} data-fds-date-etat={x.etat}>{c}</span> : i === 2 || i === 4 ? <span translate="no">{c}</span> : i === 3 && x.doc ? <button type="button" className="linkish" onClick={() => setVu(x.doc)} title="Ouvrir" data-fds-date-doc={x.doc.id}>{c || 'non datée'}</button> : c)); };
  return (<Sheet wide title="FDS en vigueur à une date" sub="Version de chaque FDS que la cave avait en main le jour choisi, versions archivées comprises." onClose={onClose} footer={<><Btn onClick={excel} className="mr-auto">⬇ Exporter (Excel)</Btn><BoutonsSortie out={out} /></>}>
    <div className="no-print mb-3 flex flex-wrap items-end gap-4"><Field label="Au"><DI value={date} onChange={setDate} aria-label="FDS en vigueur au" data-fds-date="" /></Field><Check checked={seul} onChange={setSeul} label="Seulement les versions remplacées ou manquantes" /><Check checked={inactifs} onChange={setInactifs} label="Produits inactifs ou archivés compris" /></div>
    <div className="mb-2 flex flex-wrap gap-2" data-fds-date-bilan={`${n('jointe')}/${n('apres')}/${n('aucune')}`}><Chip tone="ok">{`${n('jointe')} jointe(s) à cette date`}</Chip>{n('apres') ? <Chip tone="warn">{`${n('apres')} jointe(s) plus tard`}</Chip> : null}{n('aucune') ? <Chip tone="bad">{`${n('aucune')} sans FDS à cette date`}</Chip> : null}</div>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-fds-date-tableau={V.length}><ReportHead title={`Fiches de données de sécurité au ${isoValide(date) ? fmtDate(date) : '—'}`} sub={`${V.length} produit(s)`} />
      <RTable head={FDS_DATE_ENTETES} rows={V.map(ligne)} empty="Aucun produit." />
      <p className="muted">« Jointe après cette date » : la révision est antérieure au jour choisi, mais le document a été déposé plus tard dans Œnotrack.</p></div></div>
    {vu ? <DocViewer doc={vu} onClose={() => setVu(null)} locked /> : null}
  </Sheet>);
}
