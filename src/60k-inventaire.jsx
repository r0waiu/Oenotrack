/* ============ INVENTAIRE DE CAVE (0.99.0-alpha.1 — lot 3 de l'audit des opérations, constat OP31 ; choix validé « seulement les écarts ») ============
   Cuverie › « 📋 Inventaire » (site affiché) ou sélection multiple › « Inventaire de ces contenants » : volume attendu → volume mesuré
   de chaque contenant ; seuls les contenants dont le volume mesuré diffère de l'attendu (au-delà de 0,5 L) reçoivent un jaugeage, réunis
   en une saisie groupée « Inventaire de cave ». Une ligne laissée vide n'est pas comptée. Feuille d'inventaire à imprimer pour le chai.
   Moteur : 16jd-operations-multi.js (inventaireLignes, inventaireEcarts, inventaireEnregistrer). */
function InventaireSheet({ siteId, contIds, onClose, onFait }) {
  const { db, defaultDate, moi, uid } = useApp(); const act = useActFiche();
  const site = siteId && siteId !== 'all' ? siteId : '';
  const [date, setDate] = useState(defaultDate); const [mes, setMes] = useState({}); const [operateurs, setOperateurs] = useState(moi ? [moi] : []); const [notes, setNotes] = useState('');
  const [typeId, setTypeId] = useState(() => ((db.lists.typesPerte || []).some((t) => t.id === 'ecart') ? 'ecart' : ((db.lists.typesPerte || [])[0] || {}).id || ''));
  const Rd = useRd(db, date, null);
  const L = useMemo(() => inventaireLignes(db, Rd, { siteId: site, contIds }), [db, Rd, site, contIds]);
  const res = useMemo(() => inventaireEcarts(db, Rd, L, mes), [db, Rd, L, mes]);
  const ecartDe = (cid) => res.ecarts.find((e) => e.contId === cid) || null; const erreurDe = (cid) => res.erreurs.find((e) => e.contId === cid) || null;
  const siteNom = site ? ((db.sites || []).find((s) => s.id === site) || {}).nom || '' : '';
  const valider = () => {
    const r = act((d) => inventaireEnregistrer(d, { date, siteId: site, contIds, mesures: mes, typeId, operateurs, notes }, { par: uid, maintenant: new Date().toISOString() }),
      res.ecarts.length ? `Inventaire : ${res.mesurees} contenant(s) mesuré(s), ${res.ecarts.length} écart(s) enregistré(s) en jaugeages.` : `Inventaire : ${res.mesurees} contenant(s) mesuré(s), aucun écart — rien à enregistrer.`);
    if (r && r.ok) { onClose(); if (onFait) onFait(); }
    return r;
  };
  const sections = () => [{ head: ['Contenant', 'Lot(s)', 'Volume attendu (hL)', 'Volume mesuré (hL)', 'Hauteur ou creux (cm)', 'Observations'],
    rows: L.map((l) => [l.nom, l.portions.map((p) => p.code).join(', '), fmt(l.attenduL / 100, 2), '', '', '']), vide: 'Aucun contenant avec du vin à cette date.' }];
  return (
    <FormSheet wide title="Inventaire de cave" sub={contIds ? `${L.length} contenant(s) sélectionné(s)` : siteNom ? `Site : ${siteNom}` : 'Tous les sites'} onClose={onClose} onSave={valider} saveLabel={`✓ Enregistrer les écarts (${res.ecarts.length})`}
      extraFooter={<span className="mr-auto"><ImprimerListe nom="inventaire" titre="Feuille d’inventaire de cave" sub={`${siteNom || 'Cave'} · ${fmtDate(date)}`} sections={sections} label="🖨 Feuille d’inventaire" /></span>}>
      <div data-inventaire={L.length} className="grid gap-3">
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))' }}>
          <Field label="Date de l’inventaire" champ="date"><DI value={date} onChange={setDate} /></Field>
          <Field label="Nature des écarts" help="Liste modifiable dans Paramètres › Revendications, stades & listes."><SI value={typeId} onChange={setTypeId} options={opts(db, 'typesPerte')} /></Field>
          <div><OperateursPicker value={operateurs} onChange={setOperateurs} /></div>
        </div>
        <Aide id="inventaire" resume="Saisissez le volume mesuré des contenants jaugés ; laissez vides ceux qui ne l’ont pas été." titre="Comment ça marche">Chaque contenant qui contient du vin à cette date est listé avec le volume attendu d’après les opérations saisies. Seuls les contenants dont le volume mesuré diffère de l’attendu (au-delà de 0,5 L) reçoivent un jaugeage, qui recale leur stock ; les autres ne changent pas. Les jaugeages sont réunis dans le journal sous « Inventaire de cave ». Un contenant vide dans Œnotrack mais plein en cave se saisit par une réception de vin.</Aide>
        {L.length ? <div className="tblwrap tbl-cartes" data-champ="mesures"><table className="tbl" data-inventaire-table="">
          <thead><tr><th>Contenant</th><th>Lot(s)</th><th className="r">Volume attendu (hL)</th><th>Volume mesuré (hL)</th><th className="r">Écart</th></tr></thead>
          <tbody>{L.map((l) => { const e = ecartDe(l.contId); const er = erreurDe(l.contId); const v = mes[l.contId]; const mesure = v !== undefined && v !== '' && hasNum(v);
            return (<tr key={l.contId} data-inventaire-ligne={l.contId} data-champ={`mesures.${l.contId}`}>
              <td className="tc-titre" translate="no"><b>{l.nom}</b></td><td translate="no"><span className="tc-l" translate="yes">Lot(s)</span>{l.portions.map((p) => p.code).join(', ')}{l.portions.length > 1 ? <span className="text-xs text-ink2" translate="yes"> · l’écart est porté par le lot principal</span> : null}</td>
              <td className="r num"><span className="tc-l">Volume attendu (hL)</span>{fmt(l.attenduL / 100, 2)}</td>
              <td style={{ minWidth: 120 }}><span className="tc-l">Volume mesuré (hL)</span><VI value={v === undefined ? '' : String(v)} onChange={(x) => setMes((m) => ({ ...m, [l.contId]: x }))} aria-label={`Volume mesuré — ${l.nom}`} data-inventaire-mesure={l.contId} /></td>
              <td className="r num" data-inventaire-ecart={l.contId}><span className="tc-l">Écart</span>{er ? <Chip tone="bad" title={er.msg}>à jauger lot par lot</Chip> : e ? <Chip tone={e.ecartL < 0 ? 'warn' : 'info'}>{`${e.ecartL > 0 ? '+' : '−'} ${fmtL(Math.abs(e.ecartL))}`}</Chip> : mesure ? <Chip tone="ok">conforme</Chip> : '—'}</td>
            </tr>); })}</tbody>
        </table></div> : <Empty>Aucun contenant avec du vin à cette date.</Empty>}
        <p className="text-sm" data-inventaire-bilan="">{`${res.mesurees} contenant(s) mesuré(s) sur ${L.length} · ${res.ecarts.length} écart(s) à enregistrer`}{res.ecarts.length ? <span className="num"> · <span>{`Écart total : ${sum(res.ecarts, (e) => e.ecartL) >= 0 ? '+' : '−'} ${fmtL(Math.abs(sum(res.ecarts, (e) => e.ecartL)))}`}</span></span> : null}</p>
        <Field label="Notes"><TI value={notes} onChange={setNotes} placeholder="Observations (facultatif)" /></Field>
      </div>
    </FormSheet>
  );
}
