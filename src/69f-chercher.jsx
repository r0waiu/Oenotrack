/* ============ TRAÇABILITÉ › CHERCHER (0.188.0-alpha.1) ============
   Un seul champ (lot, cuve, carton, flacon, intrant, partenaire, n° de document, date), quatre questions prêtes, question à l'assistant IA
   seulement s'il est réglé, recherche par intrant, cru, parcelle, partenaire ou niveau de l'échelle, stock à une date.
   Moteur : 25h-registres-pages.js, 25b-trace-etapes.js, 25-trace.js. */
/* 0.49.0-alpha.1 (IA12, usage « traceRecherche », niveau 0) — « Poser la question… » : l'IA reçoit la question et la liste des filtres
   possibles (jamais les résultats ni les noms de la base) et renvoie le filtre et le texte à chercher ; les noms dits sont retrouvés sur
   l'appareil (iaRechercheAppliquer) et la recherche s'exécute sur l'appareil. */
function IaRechercheChamp({ onAppliquer }) {
  const { db } = useApp(); const ia = useIaUsage(); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [compris, setCompris] = useState(null);
  const raison = ia.refus('traceRecherche');
  const lancer = async () => {
    const t = q.trim(); if (!t || busy) return; const P = iaRecherchePrompt(t, { aujourdhui: todayISO() });
    setBusy(true); const r = await ia.demander('traceRecherche', P); setBusy(false); if (!r) return;
    const x = iaRechercheAppliquer(db, r.valeur); setCompris(x); onAppliquer(x);
  };
  const nomFiltre = (f) => (f === 'echelle' ? ECH.nom : (TRACE_FILTRES.find((y) => y.id === f) || TRACE_FILTRES[0]).label);
  return (
    <div className="mb-3" data-ia-recherche="">
      <div className="flex flex-wrap items-center gap-2">
        <input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Poser la question…" aria-label="Poser une question de traçabilité" disabled={!!raison} title={raison || 'ex. « quels lots ont reçu la bentonite lot B-1234 ? », « tout ce qui vient d’Avize »'} data-ia-recherche-question=""
          onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); lancer(); } }} />
        <IaBouton usage="traceRecherche" busy={busy} disabled={!q.trim()} onClick={lancer} data-ia-recherche-ok="">Chercher</IaBouton>
      </div>
      {compris ? <div className="mt-1 flex flex-wrap items-center gap-2 text-sm" data-ia-recherche-compris=""><span className="text-ink2">Compris :</span><Chip tone="info">{nomFiltre(compris.filtre)}</Chip>{compris.q ? <q translate="no">{compris.q}</q> : null}{compris.explication ? <span className="text-ink2" translate="no">{compris.explication}</span> : null}
        {compris.avert.map((a, i) => <Chip key={i} tone="warn">{a}</Chip>)}<span className="text-xs text-ink2">La recherche s’exécute sur cet appareil.</span></div> : null}
    </div>
  );
}
// recherche par origine (cru, parcelle, partenaire, échelle des crus) ou rappel d'un intrant ; sel = élément choisi (repris des résultats et de l'IA)
function TraceOrigine({ mode, sel, onSel, rappel }) { // rappel (0.198.0-alpha.1, audit E-m10) : actions du rappel et clients livrés dans le même bloc
  const { db, R, toast } = useApp(); const { prod, arrs, cru, app, parc, ech } = sel;
  const setProd = (v) => onSel({ ...sel, prod: v, arrs: [] }); const setArrs = (v) => onSel({ ...sel, arrs: v }); const setCru = (v) => onSel({ ...sel, cru: v }); const setApp = (v) => onSel({ ...sel, app: v }); const setParc = (v) => onSel({ ...sel, parc: v }); const setEch = (v) => onSel({ ...sel, ech: v });
  const [printing, setPrinting] = useState(false); const ref = useRef(null);
  const prods = db.produits.filter((p) => db.arrivages.some((a) => a.produitId === p.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const res = useMemo(() => {
    if (mode === 'intrant') return prod ? traceIntrant(db, R, { produitId: prod, arrivageIds: arrs }) : null;
    if (mode === 'cru') return cru ? traceOrigin(db, R, 'cru', cru) : null;
    if (mode === 'apporteur') return app ? traceOrigin(db, R, 'apporteur', app) : null;
    if (mode === 'parcelle') return parc ? traceOrigin(db, R, 'parcelle', parc) : null;
    if (mode !== 'echelle') return null;
    return traceOrigin(db, R, 'echelle', ech);
  }, [db, R, mode, prod, arrs, cru, app, parc, ech]);
  const subject = mode === 'intrant' ? (prod ? `${prodOf(db, prod).nom}${arrs.length ? ` · lot(s) ${arrs.map((a) => arrOf(db, a).numLot).join(', ')}` : ' · tous lots fournisseurs'}` : '') : mode === 'cru' ? (cru ? `Cru ${cruName(db, cru)} (${eLabel(cruEchelle(db, cru))})` : '') : mode === 'apporteur' ? (app ? `Apporteur ${apporteurName(db, app)}` : '') : mode === 'parcelle' ? (parc ? `Parcelle ${parcelleName(db, parc)} (${cruName(db, ((db.parcelles || []).find((x) => x.id === parc) || {}).cruId)})` : '') : `${ECH.nom} : ${eLabel(ech)}`;
  const csv = async () => {
    if (!res) return;
    const rows = [['Recherche', subject], [], ['Lot', 'Désignation', 'Stade', 'Lien', 'Part estimée (%)', 'Volume en stock (hL)', 'Flacons', 'Contenants']];
    res.lots.forEach((r) => rows.push([r.lot.code, r.lot.designation, stadeLabel(db, (R.lots[r.lot.id] || r.lot).stade), r.direct === undefined ? '' : r.direct ? 'direct' : 'assemblage', r2(r.share * 100), r2(r.vol / 100), r.bottles || '', r.conts.map((c) => contName(db, c)).join(' + ')]));
    if (res.finis.length) { rows.push([], ['Lot fini', 'Désignation', 'Date', 'Flacons', 'Part estimée (%)']); res.finis.forEach((f) => rows.push([f.fini.code, f.fini.designation, f.fini.date, f.fini.nb, r2(f.share * 100)])); }
    if ((res.ventes || []).length) { rows.push([], VENTE_RAISINS_ENTETES); res.ventes.forEach((o) => rows.push(venteRaisinsLigne(db, o))); } // 0.200.0-alpha.1
    if (mode === 'intrant' && liv.length) { rows.push([], LIV_ENTETES); liv.forEach((x) => rows.push([x.date, x.lot, x.designation, x.tiers, x.doc, x.volL == null ? '' : r2(x.volL / 100), x.nb == null ? '' : x.nb])); }
    const r = await saveFile(`oenotrack-tracabilite-${todayISO()}.csv`, toCSV(rows), 'text/csv'); if (r.ok) toast('Export CSV enregistré.'); else if (!r.declined) toast(failMsg(r), 'bad');
  };
  const titreFiche = mode === 'intrant' ? 'Fiche de rappel d’un lot d’intrant' : 'Fiche d’origine des lots'; // 0.187.0-alpha.1 (T11) : plus le même titre que le rapport modulaire
  const liv = useMemo(() => (mode === 'intrant' && res ? regLivraisons(db, R, res) : []), [db, R, mode, res]); // (T03) destinataires livrés
  const out = useReportOutput(ref, `oenotrack-origine-et-rappel-${todayISO()}`, { numeros: true });
  const Body = () => !res ? <Empty>{mode === 'intrant' ? 'Choisissez un produit (et éventuellement ses n° de lots fournisseurs) pour retrouver tous les lots qui peuvent le contenir.' : 'Choisissez l’élément à tracer.'}</Empty> : (
    <div className="space-y-5">
      <div className="grid4">
        {mode === 'intrant' ? <><Kpi label="Ajouts trouvés" value={fmt(res.apps.length)} sub={`${res.arrs.length} lot(s) fournisseur(s)`} /><Kpi label="Lots concernés" value={fmt(res.tot.nLots)} sub={`${res.lots.filter((l) => l.direct).length} directs · ${res.lots.filter((l) => !l.direct).length} par assemblage`} tone={res.tot.nLots ? 'bad' : undefined} /></>
          : <><Kpi label={mode === 'echelle' ? 'Raisins / moûts' : 'Raisin reçu'} value={`${fmt(res.tot.kg)} kg`} sub={`${res.raisins.length} apport(s) · ${fmtL(res.tot.lMout)} de moût`} /><Kpi label="Lots concernés" value={fmt(res.tot.nLots)} /></>}
        <Kpi label="Volume en cuve concerné" value={fmtL(res.tot.vol)} sub={`dont ≈ ${fmtL(res.tot.volExpo)} issus de l’élément`} />
        <Kpi label="Flacons" value={fmt(res.tot.bottles + (mode === 'intrant' ? 0 : 0))} sub={res.finis.some((f) => f.fini.mise) ? `${res.finis.length} lot(s) fini(s) · ${fmt(sum(res.finis, (f) => f.fini.nb))} bt dégorgées ou mises en flacons` : `${res.finis.length} lot(s) fini(s) · ${fmt(sum(res.finis, (f) => f.fini.nb))} bt dégorgées`} />
      </div>
      {mode === 'intrant' ? <Sec title="Lots fournisseurs (arrivages)"><TblCartes data-trace-tbl="" rows={res.arrs} cols={[{ h: 'N° lot', r: (x) => <b>{x.a.numLot}</b> }, { h: 'Reçu le', r: (x) => fmtDate(x.a.date) }, { h: 'DDM', cls: 'hm', r: (x) => fmtDate(x.a.dluo) }, { h: 'Reçu', cls: 'r', r: (x) => <span className="num">{fmt(x.recu, 2)}</span> }, { h: 'Utilisé', cls: 'r', r: (x) => <span className="num">{fmt(x.utilise, 2)}</span> }, { h: 'Restant', cls: 'r', r: (x) => <span className="num">{fmt(x.reste, 2)} {prodOf(db, prod).unite}</span> }, { h: 'Ajouts', cls: 'r', r: (x) => x.nApps }]} /></Sec> : null}
      {mode !== 'intrant' && (res.raisins.length || res.mouts.length) ? <Sec title="Entrées d’origine (raisins et moûts)"><TblCartes data-trace-tbl="" rows={[...res.raisins.map((r) => ({ id: 'r' + r.id, date: r.date, nat: 'Raisin', cep: r.cepageId, cepTxt: apportCepageTexte(db, r), cru: r.cruId, ap: r.apporteurId, q: `${fmt(r.kg)} kg` })), ...res.mouts.map((m, i) => ({ id: 'm' + i, date: m.op.date, nat: `Moût${m.e.fractionId ? ` · ${fracLabel(db, m.e.fractionId)}` : ''}${m.e.compartiment ? ` · ${m.e.compartiment}` : ''}${m.op.immat ? ` · ${m.op.immat}` : ''}`, cep: m.e.cepageId, cru: m.e.cruId, apTxt: ligneApporteursNoms(db, m.e, m.op), q: fmtL(m.e.volL) }))]} cols={[
        { h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Nature', r: (x) => x.nat }, { h: 'Cépage', r: (x) => x.cepTxt || lbl(db, 'cepages', x.cep) }, { h: 'Cru', r: (x) => (x.cru ? <CruBadge id={x.cru} /> : '—') }, { h: 'Partenaire(s)', cls: 'hm', r: (x) => x.apTxt || (x.ap ? apporteurName(db, x.ap) : '—') }, { h: 'Quantité', cls: 'r', r: (x) => <span className="num">{x.q}</span> }]} /></Sec> : null}
      {mode !== 'intrant' && (res.ventes || []).length ? <Sec title="Raisins vendus" right={<span className="text-xs text-ink2">{`${fmt(res.tot.kgVendus)} kg partis chez l’acheteur, jamais entrés en cave`}</span>}><div data-trace-ventes={res.ventes.length}><TblCartes data-trace-tbl="" rows={res.ventes} cols={[{ h: 'Date', r: (o) => fmtDate(o.date) }, { h: 'Acheteur', r: (o) => <b translate="no">{venteAcheteurNom(db, o)}</b> }, { h: 'Cépage', r: (o) => apportCepageTexte(db, o) }, { h: 'Parcelle', r: (o) => (o.parcelleId ? parcelleName(db, o.parcelleId) : '—') }, { h: 'N° de bon', r: (o) => o.ref || '—' }, { h: 'Poids vendu', cls: 'r', r: (o) => <span className="num">{kgTxt(venteRaisinsKg(o))}</span> }]} /></div></Sec> : null}
      <Sec title="Lots pouvant contenir cet élément" right={<span className="text-xs text-ink2">part estimée au prorata des volumes engagés</span>}><TraceLotsTable rows={res.lots} showApps={mode === 'intrant'} /></Sec>
      <Sec title={traceFinisTitre(res.finis)}><TblCartes data-trace-tbl="" rows={res.finis} empty="Aucun lot fini concerné." cols={[{ h: 'Lot fini', r: (f) => <b>{f.fini.code}</b> }, { h: 'Désignation', cls: 'hm', r: (f) => f.fini.designation }, { h: traceFinisDate(res.finis), r: (f) => fmtDate(f.fini.date) }, { h: 'Flacons', cls: 'r', r: (f) => <span className="num">{fmt(f.fini.nb)}</span> }, { h: 'Part estimée', cls: 'r', r: (f) => <span className="num">{pct(f.share)}</span> }, { h: 'Via', r: (f) => (f.via ? <LotLink id={f.via} /> : '—') }]} /></Sec>
      {mode === 'intrant' && !rappel ? <Sec title={`Destinataires livrés (${uniq(liv.map((x) => x.tiers).filter(Boolean)).length})`} right={<span className="text-xs text-ink2">depuis le premier ajout de cet intrant</span>}><div data-trace-livraisons={liv.length}><TblCartes data-trace-tbl="" rows={liv} empty="Aucune sortie ni expédition des lots concernés." cols={[{ h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Destinataire', r: (x) => (x.tiers ? <b translate="no">{x.tiers}</b> : <Chip tone="warn">non renseigné</Chip>) }, { h: 'Quantité', cls: 'r', r: (x) => <span className="num">{regLivQte(x)}</span> }, { h: 'Document', r: (x) => (x.doc ? <span translate="no">{x.doc}</span> : '—') }, { h: 'Lot', r: (x) => <span translate="no">{[x.lot, x.designation].filter(Boolean).join(' · ')}</span> }, { h: 'Opération', cls: 'hm', r: (x) => x.op }]} /></div></Sec> : null}
    </div>
  );
  return (
    <div data-trace-origine={mode}>
        <div className="panel mb-5">
        {mode === 'intrant' ? <div className="grid2">
          <Field label="Produit (intrant)"><SI value={prod} onChange={setProd} placeholder="Choisir le produit…" options={prods.map((p) => ({ value: p.id, label: `${p.nom} (${CATEGORIES[p.categorie]})` }))} /></Field>
          <Group label="N° de lots fournisseurs concernés (aucun coché = tous)">{prod ? <div className="flex flex-wrap gap-x-4 gap-y-1">{db.arrivages.filter((a) => a.produitId === prod).map((a) => <Check key={a.id} checked={arrs.includes(a.id)} onChange={() => setArrs(arrs.includes(a.id) ? arrs.filter((x) => x !== a.id) : [...arrs, a.id])} label={`${a.numLot} (${fmtDate(a.date)})`} />)}</div> : <div className="help">Choisissez d’abord un produit.</div>}</Group>
        </div> : mode === 'cru' ? <Field label="Cru (village)"><CruSelect value={cru} onChange={setCru} allowAdd={false} includeHidden /></Field>
          : mode === 'parcelle' ? <Field label="Parcelle" help={(db.parcelles || []).length ? undefined : 'Aucune parcelle : ajoutez-les dans Paramètres › Vignoble › Parcelles.'}><ParcelleSelect value={parc} onChange={setParc} allowAdd={false} /></Field>
          : mode === 'apporteur' ? <Field label="Partenaire (apporteur, vendeur de vins)"><ApporteurSelect value={app} onChange={setApp} allowAdd={false} /></Field>
            : <div className="flex flex-wrap gap-2" data-trace-echelle={ech}>{ECHELLES.slice().reverse().map((e) => <Btn key={e.id} kind={ech === e.id ? 'primary' : undefined} onClick={() => setEch(e.id)}>{e.label}</Btn>)}</div>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="help mr-auto">{mode === 'intrant' ? 'Recherche descendante : ajouts directs, puis tous les assemblages, cuvées de tirage et lots finis issus de ces lots.' : 'Recherche à partir de la composition calculée de chaque lot (raisins et moûts → pressées → assemblages → tirage).'}</span>
          <Btn disabled={!res} onClick={csv}>⬇ Exporter (CSV)</Btn><Btn disabled={!res} onClick={() => setPrinting(true)}>🖨 Fiche imprimable</Btn>
        </div>
      </div>
      {rappel && res ? <RappelVue choix={{ prod, arrs }}>{Body()}</RappelVue> : Body() /* 0.38.0-alpha.3 : appelée, plus montée comme composant (recréé à chaque rendu) */}
      {printing && res ? <Sheet wide title={titreFiche} sub={subject} onClose={() => setPrinting(false)} footer={<><BoutonsSortie out={out} /></>}>
        <div ref={ref} className="report"><ReportHead title={titreFiche} sub={subject} />
          <div className="rpt-item">
            <h2>Synthèse</h2><table><tbody><tr><th>Lots concernés</th><td>{res.lots.length}</td><th>Volume en cuve</th><td>{fmtL(res.tot.vol)}</td></tr><tr><th>Flacons sur lattes</th><td>{fmt(res.tot.bottles)}</td><th>Lots finis</th><td>{res.finis.length} ({fmt(sum(res.finis, (f) => f.fini.nb))} bt)</td></tr></tbody></table>
            {mode === 'intrant' ? <><h3>Lots fournisseurs</h3><RTable head={['N° lot', 'Reçu le', 'DDM', 'Reçu', 'Utilisé', 'Restant']} rows={res.arrs.map((x) => [x.a.numLot, fmtDate(x.a.date), fmtDate(x.a.dluo), fmt(x.recu, 2), fmt(x.utilise, 2), fmt(x.reste, 2)])} /></> : null}
            <h3>Lots concernés</h3><RTable head={['Lot', 'Désignation', 'Lien', 'Part estimée', 'Stock', 'Contenants']} rows={res.lots.map((r) => [r.lot.code, r.lot.designation, r.direct === undefined ? '' : r.direct ? 'direct' : 'assemblage', pct(r.share, 1), `${r.vol > 0.5 ? fmtL(r.vol) : ''}${r.bottles ? ` ${fmt(r.bottles)} bt` : ''}`, r.conts.map((c) => contName(db, c)).join(', ')])} />
            <h3>Lots finis</h3><RTable head={['Lot fini', 'Désignation', traceFinisDate(res.finis), 'Flacons', 'Part estimée']} rows={res.finis.map((f) => [f.fini.code, f.fini.designation, fmtDate(f.fini.date), fmt(f.fini.nb), pct(f.share)])} empty="Aucun." />
            {mode === 'intrant' ? <><h3>Destinataires livrés</h3><RTable head={['Date', 'Destinataire', 'Quantité', 'Document', 'Lot', 'Opération']} rows={liv.map((x) => [fmtDate(x.date), x.tiers || 'non renseigné', regLivQte(x), x.doc || '—', [x.lot, x.designation].filter(Boolean).join(' · '), x.op])} empty="Aucune sortie ni expédition des lots concernés." /></> : null}
          </div></div>
      </Sheet> : null}
    </div>
  );
}
/* ---------- réponses aux questions prêtes ---------- */
// « Où est parti ce lot ? » : destinataires livrés avec leur document, et ce qui reste en cave
function CherSuiviSec({ cible, ch, nom }) {
  const { db, R } = useApp(); const X = useMemo(() => cherSuivi(db, R, cible, ch), [db, R, cible, ch]); const L = X.livraisons;
  const tete = ['Date', 'Destinataire', 'Quantité', 'Document', 'Lot', 'Opération']; const lignes = () => [{ titre: 'Destinataires livrés', head: tete, rows: L.map((x) => [fmtDate(x.date), x.tiers || 'non renseigné', regLivQte(x), x.doc || '—', [x.lot, x.designation].filter(Boolean).join(' · '), x.op]) }];
  return (
    <div data-chercher-suivi={L.length}>
      <div className="grid4 mb-4"><Kpi label="Destinataires livrés" value={fmt(X.tiers)} sub={`${fmt(L.length)} sortie(s)`} /><Kpi label="Encore en cuve" value={fmtL(X.reste.volL)} /><Kpi label="Encore sur lattes" value={fmt(X.reste.lattes)} sub="flacons" /><Kpi label="Flacons finis en cave" value={fmt(X.reste.finis)} sub="habillés, en cartons ou non" /></div>
      <Sec title="Destinataires livrés" right={<ImprimerListe nom="destinataires-livres" titre="Destinataires livrés" sub={nom} sections={lignes} />}>
        <TblCartes data-trace-tbl="" rows={L} empty="Aucune sortie ni expédition de ce lot." cols={[{ h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Destinataire', r: (x) => (x.tiers ? <b translate="no">{x.tiers}</b> : <Chip tone="warn">non renseigné</Chip>) }, { h: 'Quantité', cls: 'r', r: (x) => <span className="num">{regLivQte(x)}</span> }, { h: 'Document', r: (x) => (x.doc ? <span translate="no">{x.doc}</span> : '—') }, { h: 'Lot', r: (x) => <span translate="no">{[x.lot, x.designation].filter(Boolean).join(' · ')}</span> }, { h: 'Opération', cls: 'hm', r: (x) => x.op }]} /></Sec>
    </div>);
}
// « Qu'a-t-on fait à ce lot ? » : blocs du rapport de traçabilité (produits et doses, opérations, analyses), sans rien régler
const CHER_FAIT = { nom: '', blocs: ['essentiel', 'operations', 'analyses'], amont: true, aval: false };
const CHER_FAIT_COLS = { essentiel: ['Date', 'Produit', 'N° de lot fournisseur', 'Quantité', 'Unité', 'Dose', 'Unité de dose', 'Lot traité', 'Opération', 'Contrôle'], operations: ['Date', 'Opération', 'Contenants', 'Détail', 'Opérateur(s)'] };
const CHER_FAIT_TITRES = { essentiel: 'Produits ajoutés et doses', operations: 'Opérations', analyses: 'Analyses' };
function CherFaitSec({ ch }) {
  const { db, R } = useApp(); const rap = useMemo(() => (ch.base.length ? rtConstruire(db, R, { type: 'lots', ids: ch.base }, CHER_FAIT, rtOptsInterface(db, R)) : null), [db, R, ch]);
  if (!rap || !rap.ok) return <Empty>Aucun lot de vin derrière cet élément.</Empty>;
  return (<div data-chercher-fait="">{rap.blocs.map((b) => b.tables.map((t, k) => { const K = t.cols.map((c, i) => i).filter((i) => !CHER_FAIT_COLS[b.id] || CHER_FAIT_COLS[b.id].includes(t.cols[i][0])); if (CHER_FAIT_COLS[b.id]) K.sort((x, y) => CHER_FAIT_COLS[b.id].indexOf(t.cols[x][0]) - CHER_FAIT_COLS[b.id].indexOf(t.cols[y][0]));
    return (<Sec key={`${b.id}${k}`} title={`${CHER_FAIT_TITRES[b.id]} (${fmt(t.rows.length)})`}><TblCartes data-chercher-bloc={b.id} rows={t.rows.map((r, i) => { const o = r.slice(); o.id = `${b.id}${i}`; return o; })} empty="Rien d’enregistré." cols={K.map((i) => ({ h: t.cols[i][0], cls: t.cols[i][1] === 'n' || t.cols[i][1] === 'L' ? 'r' : undefined, r: (r) => <span translate={['Produit', 'Lot traité', 'N° de lot fournisseur', 'Contenants', 'Opérateur(s)'].includes(t.cols[i][0]) ? 'no' : undefined}>{rtCellule(r[i], t.cols[i]) || '—'}</span> }))} /></Sec>); }))}</div>);
}
// « Que contenait la cave le… ? » : stock par produit (vin en cuve, flacons) et par cuve
function CherStockSec() {
  const { db, R } = useApp(); const [date, setDate] = useState(todayISO()); const S = useMemo(() => cherStock(db, R, date), [db, R, date]); const passee = situationPassee(date, todayISO());
  const nomP = (c) => [c.appellationId ? lbl(db, 'appellations', c.appellationId) : '', c.couleur ? couleurLabel(db, c.couleur) : '', c.qualif ? qLabel(c.qualif) : ''].filter(Boolean).join(' · ') || 'Sans appellation';
  const lots = (c) => c.lots.map((id) => lotCode(db, R, id)).join(', ');
  const sections = () => [{ titre: 'Par produit', head: ['Produit', 'En cuve', 'Flacons', 'Volume des flacons', 'Total'], rows: [...S.produits.map((x) => [nomP(x.cat), fmtL(x.cuveL), fmt(x.nb), fmtL(x.flaconsL), fmtL(x.cuveL + x.flaconsL)]), ['Total', fmtL(S.total.cuveL), fmt(S.total.nb), fmtL(S.total.flaconsL), fmtL(S.total.cuveL + S.total.flaconsL)]] }, { titre: 'Par cuve', head: ['Contenant', 'Lots', 'Volume'], rows: S.cuves.map((c) => [c.nom, lots(c), fmtL(c.volL)]) }];
  const N = ({ v }) => <span className="num">{v}</span>;
  return (
    <div data-chercher-stock={date}>
      <div className="mb-3 flex flex-wrap items-end gap-3"><Field label="Que contenait la cave le" className="min-w-44"><DI value={date} onChange={(v) => setDate(isoValide(v) ? v : todayISO())} aria-label="Que contenait la cave le" /></Field>
        {passee ? <Btn size="sm" kind="ghost" onClick={() => setDate(todayISO())}>↺ Aujourd’hui</Btn> : null}<span className="ml-auto"><ImprimerListe nom="stock-a-une-date" titre="Stock de la cave" sub={`Situation au ${fmtDate(date)}`} sections={sections} /></span></div>
      <Sec title="Par produit" right={<span className="text-sm text-ink2">{`Situation au ${fmtDate(date)}`}</span>}>
        <TblCartes data-chercher-produits={S.produits.length} rows={[...S.produits.map((x) => ({ ...x, id: x.cle })), ...(S.produits.length > 1 ? [{ id: 'total', tot: true, ...S.total }] : [])]} empty="Aucun vin en cave à cette date." cols={[{ h: 'Produit', r: (x) => (x.tot ? <b>Total</b> : <b translate="no">{nomP(x.cat)}</b>) }, { h: 'En cuve', cls: 'r', r: (x) => <N v={fmtL(x.cuveL)} /> }, { h: 'Flacons', cls: 'r', r: (x) => <N v={fmt(x.nb)} /> }, { h: 'Volume des flacons', cls: 'r', r: (x) => <N v={fmtL(x.flaconsL)} /> }, { h: 'Total', cls: 'r', r: (x) => <b><N v={fmtL(x.cuveL + x.flaconsL)} /></b> }]} perso={false} /></Sec>
      <Sec title="Par cuve"><TblCartes data-chercher-cuves={S.cuves.length} rows={S.cuves} empty="Aucune cuve ne contient de vin à cette date." cols={[{ h: 'Contenant', r: (c) => <ContLink id={c.id} /> }, { h: 'Lots', r: (c) => <span className="flex flex-wrap gap-1">{c.lots.map((id) => <LotLink key={id} id={id} />)}</span> }, { h: 'Volume', cls: 'r', r: (c) => <N v={fmtL(c.volL)} /> }]} /></Sec>
      <p className="help">D’après les saisies telles qu’elles sont aujourd’hui.</p>
    </div>);
}

/* ---------- le champ unique ---------- */
function ChercherTout({ demande, question, setQuestion, onOrigine }) {
  const { db, R, openOp, openRapportTrace } = useApp(); const [q, setQ] = useState(demande.q || ''); const [cible, setCible0] = useState(demande.cible || null); const [hab, setHab] = useState(null); const tel = useTel(); const champ = useRef(null);
  const saisie = (type, id) => { if (type === 'hab') { setHab(habDe(db, id)); return; } const o = (db.ops || []).find((x) => x.id === id); if (o) openOp(o.type, null, o.id); };
  const res = useMemo(() => (q.trim() ? traceChercher(db, R, q) : []), [db, R, q]); const plus = useMemo(() => cherPlus(db, q), [db, q]); const lotsP = useMemo(() => lotsProduitsChercher(db, q), [db, q]);
  const ch = useMemo(() => (cible ? traceChaine(db, R, cible) : null), [db, R, cible]); const Q = CHER_QUESTIONS.find((x) => x.id === question) || null; const stock = question === 'stock';
  const setCible = (c) => { setCible0(c); if (stock) setQuestion(''); };
  const poser = (id) => { setQuestion(id); if (id !== 'stock' && !cible && champ.current) champ.current.focus(); };
  // 0.198.0-alpha.1 (audit E-m11) : Entrée ouvre le résultat unique, ou celui dont le n° est tapé en entier
  const ouvrirSeul = () => { const t = norm(q).trim(); if (!t) return; const X = [...res.map((x) => [x, () => setCible({ type: x.type, id: x.id })]), ...plus.map((x) => [x, () => onOrigine(x)])]; const exacts = X.filter(([x]) => norm(String(x.titre || '')).trim() === t); const un = exacts.length === 1 ? exacts[0] : X.length === 1 && !lotsP.length ? X[0] : null; if (un) un[1](); };
  const vide = !q.trim() && !cible; const nom = cible ? traceNomCible(db, R, cible, res) : ''; const docs = useDocumentsImprimables(q.trim().length > 2 ? q : '');
  const depart = () => (cible.type === 'fini' ? rtDepartFinis([`f:${cible.id}`]) : cible.type === 'hab' ? rtDepartFinis([`h:${cible.id}`]) : { type: 'lots', ids: ch.base });
  return (
    <div data-trace-etapes="">
      <div className="card mb-3 p-3">
        <Field label="Chercher" help={vide ? 'Lot, cuve, carton, flacon, intrant, partenaire, n° de pesée, de marc ou de document, date.' : undefined}>
          <input ref={champ} className="inp" type="search" value={q} onChange={(e) => { setQ(e.target.value); if (stock) setQuestion(''); }} placeholder={Q && Q.ex ? Q.ex : 'ex. pesée 12, P26-03, LF-26-001, Cuve 07, DAE 26FR…'} aria-label="Rechercher une étape" autoFocus={!tel} onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) { e.preventDefault(); ouvrirSeul(); } }} data-chercher-champ="" />
        </Field>
        {q.trim() && !res.length && !lotsP.length && !plus.length && !docs.length ? <p className="help mt-2">Rien trouvé : essayez un autre repère.</p> : null}
        {res.length ? <TraceResultats res={res} cible={cible} onChoisir={setCible} /> : null}
        {plus.length ? <div className="mt-3 space-y-2" data-chercher-plus="">{Object.keys(CHER_TYPES).filter((t) => plus.some((x) => x.type === t)).map((t) => (<div key={t}><div className="lbl mb-1">{CHER_TYPES[t]}</div><div className="flex flex-wrap gap-1.5">{plus.filter((x) => x.type === t).map((x) => <button key={x.id} type="button" className="chip" onClick={() => onOrigine(x)} title={x.sous || ''} data-chercher-plus-choix={`${t}:${x.id}`}><b translate="no">{x.titre}</b>{x.sous ? <span className="ml-1 text-ink2" translate="no">{x.sous}</span> : null}</button>)}</div></div>))}</div> : null}
        <LotsProduitsResultats L={lotsP} />{q.trim() ? <DocsTrouvesSec q={q} /> : null}
        {docs.length ? <div className="mt-3" data-chercher-imprimables={docs.length}><div className="lbl mb-1">🖨 Documents à imprimer</div><DocumentsListe L={docs.slice(0, 6)} compact /></div> : null}
      </div>
      {vide || stock ? <div className={cx('chercher-questions mb-3', stock && 'reponse')} data-chercher-questions="">{CHER_QUESTIONS.map((x) => <button key={x.id} type="button" className={cx('chercher-question', question === x.id && 'on')} aria-pressed={question === x.id} onClick={() => poser(x.id)} data-chercher-question={x.id}><b>{x.titre}</b><span>{x.aide}</span></button>)}</div> : null}
      {vide && Q && !stock ? <p className="help mb-3" data-chercher-attente={Q.id}>Écrivez un repère dans le champ : la réponse s’affiche ici.</p> : null}
      {stock ? <CherStockSec /> : ch ? <div data-chercher-reponse={question || 'chaine'}>
        <div className="mb-3 flex flex-wrap items-center gap-2"><div className="trace-filtres" role="group" aria-label="Ce que vous voulez savoir" data-chercher-vues="">{[{ id: '', titre: 'Toute la chaîne' }, ...CHER_QUESTIONS.filter((x) => x.id !== 'stock')].map((x) => <button key={x.id} type="button" className={cx('trf', (question || '') === x.id && 'on')} aria-pressed={(question || '') === x.id} onClick={() => setQuestion(x.id)} data-chercher-vue={x.id || 'chaine'}>{x.id === 'origine' ? 'D’où vient-il ?' : x.id === 'suivi' ? 'Où est-il parti ?' : x.id === 'fait' ? 'Qu’a-t-on fait ?' : x.titre}</button>)}</div>
          {ch.base.length ? <Btn size="sm" onClick={() => openRapportTrace({ depart: depart() })} data-chercher-rapport="">🖨 Rapport complet…</Btn> : null}</div>
        {question === 'suivi' || question === 'fait' ? <h3 className="sec-t mb-2 text-xl font-semibold" translate="no" data-chercher-cible="">{nom}</h3> : null}
        {question === 'suivi' ? <CherSuiviSec cible={cible} ch={ch} nom={nom} /> : question === 'fait' ? <CherFaitSec ch={ch} /> : <TraceChaineSec cible={cible} ch={ch} nom={nom} onChoisir={setCible} onSaisie={saisie} etapes={question === 'origine' ? CHER_ETAPES.origine : undefined} />}
      </div> : q.trim() ? <p className="help">Choisissez un résultat : la chaîne complète s’affiche, des pesées aux expéditions.</p> : null}
      {hab ? <HabillageForm type={hab.type === 'carton' ? 'carton' : 'habillage'} editId={hab.id} onClose={() => setHab(null)} /> : null}
    </div>
  );
}
// page Chercher : pastilles (tout, intrant, cru, parcelle, partenaire, échelle), puis le champ unique ou la recherche par origine
function ChercherVue({ demande }) {
  const { db } = useApp(); const [filtre, setFiltre] = useState(demande.filtre || 'tout'); const [question, setQuestion] = useState(demande.question || ''); const [sel, setSel] = useState(() => ({ prod: '', arrs: [], cru: '', app: '', parc: '', ech: echTop() || 'grand' }));
  const [rep, setRep] = useState({ q: demande.q || '', cible: demande.cible || null, n: 0 });
  const origine = (x) => { const S = { ...sel }; if (x.type === 'intrant') { S.prod = x.produitId; S.arrs = x.arrivageId ? [x.arrivageId] : []; } else if (x.type === 'cru') S.cru = x.id; else if (x.type === 'parcelle') S.parc = x.id; else if (x.type === 'apporteur') S.app = x.id; else S.ech = x.id; setSel(S); setFiltre(x.type); };
  // question posée en langage courant (0.49) : filtre, élément retrouvé sur l'appareil, texte à chercher
  const iaAppliquer = (x) => {
    if (x.filtre === 'tout') { setFiltre('tout'); setRep((r) => ({ q: x.q, cible: null, n: r.n + 1 })); return; }
    setSel({ ...sel, ...(x.filtre === 'intrant' ? { prod: x.prod, arrs: x.arrs || [] } : x.filtre === 'cru' ? { cru: x.cru } : x.filtre === 'parcelle' ? { parc: x.parc } : x.filtre === 'apporteur' ? { app: x.app } : x.ech ? { ech: x.ech } : {}) }); setFiltre(x.filtre);
  };
  const L = TRACE_FILTRES.filter((x) => x.id !== 'parcelle' || (db.parcelles || []).length || filtre === 'parcelle');
  return (
    <div data-page-trace="chercher">
      <div className="trace-filtres trace-filtres-ligne mb-3" role="group" aria-label="Filtre de la recherche" data-trace-filtres="">{L.map((x) => <button key={x.id} type="button" className={cx('trf', filtre === x.id && 'on')} aria-pressed={filtre === x.id} title={x.aide} onClick={() => setFiltre(x.id)} data-trace-filtre={x.id}>{x.id === 'echelle' ? ECH.nom : x.label}</button>)}</div>
      {/* 0.198.0-alpha.1 : un seul champ pour les deux pages, sinon « ce que l'assistant a compris » disparaissait au changement de filtre */}
      {iaActive(null, 'traceRecherche').pret ? <IaRechercheChamp onAppliquer={iaAppliquer} /> : null}
      {filtre === 'tout' ? <ChercherTout key={rep.n} demande={rep} question={question} setQuestion={setQuestion} onOrigine={origine} /> : <>
        <TraceOrigine mode={filtre} sel={sel} onSel={setSel} rappel={filtre === 'intrant' && typeof RappelVue === 'function'} />
      </>}
    </div>
  );
}
