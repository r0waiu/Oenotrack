/* ============ RAPPORTS IMPRIMABLES (lots / contenants, sections au choix) ============ */
const RPT_SECTIONS = [
  { id: 'ident', label: 'Identification' }, { id: 'contenu', label: 'Contenu (cuves)' }, { id: 'comp', label: 'Composition (cépages, millésimes, fractions, revendications)' },
  { id: 'origine', label: 'Origines (échelle, crus, apporteurs)' }, { id: 'intrants', label: 'Intrants cumulés (n° de lots fournisseurs)' }, { id: 'ops', label: 'Historique des opérations' },
  { id: 'analyses', label: 'Analyses' }, { id: 'hygiene', label: 'Hygiène' }, { id: 'genea', label: 'Généalogie (lots d’origine / dérivés)' },
];

function RBar({ items }) {
  const l = items.filter((i) => i.share > 0.0005);
  if (!l.length) return <div className="muted">—</div>;
  return (<div><div className="cbar">{l.map((i) => <i key={i.key} style={{ width: `${i.share * 100}%`, background: i.color }} />)}</div>
    <div className="muted" style={{ fontSize: 11.5 }}>{l.map((i) => `${i.label} ${pct(i.share, i.share < 0.1 ? 1 : 0)}`).join(' · ')}</div></div>);
}
function RComp({ comp, keys }) {
  const { db } = useApp(); const it = compItems(db, comp);
  const T = { cepages: 'Cépages', millesimes: 'Millésimes', fractions: 'Fractions de moût', qualifs: 'Revendications', echelles: ECH.nom, crus: 'Crus (villages)', apporteurs: 'Partenaires' };
  return <div className="rcols">{keys.map((k) => <div key={k}><b>{T[k]}</b><RBar items={it[k]} /></div>)}</div>;
}
function RTable({ head, rows, empty, id, dates }) {
  if (id) return <RTablePerso id={id} head={head} rows={rows} empty={empty} dates={dates} />; // 0.143.0-alpha.1 : aperçu personnalisable
  if (!rows.length) return <div className="muted">{empty || 'Aucune donnée.'}</div>;
  return <table><thead><tr>{head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table>;
}
const rIntrants = (db, rows) => rows.map((r) => [prodOf(db, r.produitId).nom || '?', r.numLot || '—', `${fmt(r.qty, 2)} ${r.unite || ''}`, r.n, r.direct ? 'sur ce contenu' : 'en amont (lots d’origine)', r.unauth ? 'non autorisé' : '']);
const rAnalyses = (db, list) => list.map((a) => [fmtDate(a.date), lotCode(db, null, a.lotId), a.contenantId ? contName(db, a.contenantId) : '', db.analysesParams.filter((p) => a.valeurs && a.valeurs[p.id] != null).map((p) => `${p.nom} ${fmt(a.valeurs[p.id], p.dec)}${p.unite ? ' ' + p.unite : ''}`).join(' · ')]);
const rHyg = (db, list) => list.map((h) => [fmtDate(h.date), hygCiblesTexte(db, h), hygActionsTexte(db, h), h.produit || '', operateursNoms(db, h.operateurs) || h.operateur || '']);

function RptLot({ id, S, brk }) {
  const { db, R } = useApp(); const l = R.lots[id] || lotById(db, id); if (!l) return null;
  const comp = composition(db, R, id); const ei = echelleInfo(comp); const ps = Object.values(R.portions).filter((p) => p.lotId === id); const tir = R.tir[id];
  const ops = (R.opsByLot[id] || []).map((oid) => db.ops.find((o) => o.id === oid)).filter(Boolean).sort(byDate);
  const conts = uniq(Object.values(R.pinfo).filter((p) => p.lotId === id).map((p) => p.contenantId));
  return (
    <div className={cx('rpt-item', brk && 'pdf-break')}>
      <h2>Lot {l.code} <span className="muted" style={{ fontWeight: 400 }}>— {l.designation}</span></h2>
      {S.ident ? <table><tbody>
        <tr><th>Nature</th><td>{LOT_TYPES[l.type]}{l.fractionId ? ` · ${fracLabel(db, l.fractionId)}` : ''}</td><th>Millésime</th><td>{millesimeAffiche(l.millesime) || '—'}</td></tr>
        <tr><th>Revendication</th><td>{qLabel(l.qualif)}</td><th>{ECH.nom}</th><td>{eLabel(ei.id)}{ei.partiel ? ' (origine partielle)' : ''}</td></tr>
        <tr><th>Stade</th><td>{stadeLabel(db, l.stade)}</td><th>Couleur</th><td>{couleurLabel(db, l.couleur)}</td></tr>
        <tr><th>Volume en cuverie</th><td>{fmtL(R.lotVol[id] || 0)}</td><th>Flacons</th><td>{tir ? `${fmt(tir.nb)} sur lattes${tir.deg ? ` · ${fmt(tir.deg)} dégorgées` : ''}` : '—'}</td></tr>
      </tbody></table> : null}
      {S.contenu ? <><h3>Cuves du lot</h3><RTable head={['Contenant', 'Site', 'Volume', 'Depuis']} rows={ps.map((p) => [contName(db, p.contenantId), siteName(db, (db.contenants.find((c) => c.id === p.contenantId) || {}).siteId), fmtL(p.vol), fmtDate(p.since)])} empty="Aucune cuve ne contient ce lot à ce jour." /></> : null}
      {S.comp ? <><h3>Composition calculée</h3><RComp comp={comp} keys={['cepages', 'millesimes', 'fractions', 'qualifs']} /></> : null}
      {S.origine ? <><h3>Origines</h3><RComp comp={comp} keys={['echelles', 'crus', 'apporteurs']} /></> : null}
      {S.intrants ? <><h3>Intrants cumulés</h3><RTable head={['Produit', 'N° lot fournisseur', 'Quantité', 'Ajouts', 'Portée', 'Contrôle']} rows={rIntrants(db, intrantsForLots(db, R, [id], true))} empty="Aucun intrant." /></> : null}
      {S.ops ? <><h3>Opérations</h3><RTable head={['Date', 'Opération', 'Détail', 'Opérateur(s)']} rows={ops.map((o) => [fmtDate(o.date), opNom(o), opSummary(db, R, o), operateursNoms(db, o.operateurs)])} /></> : null}
      {S.analyses ? <><h3>Analyses</h3><RTable head={['Date', 'Lot', 'Contenant', 'Résultats']} rows={rAnalyses(db, db.analyses.filter((a) => a.lotId === id).sort(byDate))} empty="Aucune analyse." /></> : null}
      {S.hygiene ? <><h3>Hygiène des contenants utilisés</h3><RTable head={['Date', 'Cible', 'Action', 'Produit', 'Opérateur(s)']} rows={rHyg(db, db.hygiene.filter((h) => hygVise(h, 'contenant', conts)).sort(byDate))} empty="Aucune entrée." /></> : null}
      {S.genea ? <><h3>Généalogie</h3><table><tbody><tr><th>Lots d’origine</th><td>{[...ancestors(db, id)].map((x) => lotCode(db, R, x)).join(', ') || '—'}</td></tr><tr><th>Lots dérivés</th><td>{[...descendants(db, id)].map((x) => lotCode(db, R, x)).concat(finisOf(db, id).map((f) => f.code)).join(', ') || '—'}</td></tr></tbody></table></> : null}
    </div>
  );
}
// Sorties d'un rapport (0.28.0-alpha.1) : « 🖨 Imprimer » (boîte d'impression de l'appareil ; à défaut le PDF), « ⬇ PDF », « ⬇ HTML »
function useReportOutput(ref, filename, opts = {}) {
  const { toast, db } = useApp();
  // opts : { orientation, format (zone d'impression : 'etiq-a4', 'etiq-a6'…), units(racine) → pages du PDF (0.29.0-alpha.1 : étiquettes) }
  // 0.101.0-alpha.1 : mise en page d'un plan — affiche (PDF découpé en feuilles), zoneEl (élément prêt pour l'impression directe), zoom, pageCss (HTML exporté)
  // 0.187.0-alpha.1 (T05) : numeros → titre et exploitation en haut, date d'édition et « page n sur N » en bas de chaque feuille, au PDF comme à l'impression directe
  const numerote = !!opts.numeros && !('entete' in opts) && !opts.units && !opts.format && !opts.affiche;
  const enteteDe = () => { const h = ref.current && ref.current.querySelector('h1'); const x = ref.current && ref.current.querySelector('.doc-exp-filigrane.multi'); return impEnteteTextes([(h && h.textContent.trim()) || filename, x ? x.textContent.trim() : ''].filter(Boolean).join(' · '), (db.entreprise || {}).nom || '', fmtDate(todayISO())); };
  const feuilleDe = () => { if (!numerote) return opts.feuilleCss; const T = enteteDe(); const tr9 = (s) => traduireAffiche(s, LANGUE); return impFeuilleCss({ ...impDefaut(), entete: true }, { format: 'A4', orientation: opts.orientation || 'portrait' }, { haut: T.haut, bas: tr9(T.bas) }, tr9(impPageTexte(1, 2)).split(/\s*[12]\s*/).filter(Boolean)); };
  const meta = () => ({ units: opts.units ? opts.units(ref.current) : [{ el: ref.current, orientation: opts.orientation || 'portrait', fit: 'width' }], root: ref.current, filename: `${nomFichierPropre(filename)}.pdf`, title: filename, author: (db.entreprise || {}).nom, toast, affiche: opts.affiche, entete: numerote ? enteteDe() : opts.entete });
  // 0.197.0-alpha.1 : même zone pour « 🖨 Imprimer » et pour Ctrl+P avec le rapport ouvert
  const zoneDe = () => (ref.current ? { racine: ref.current, els: opts.zoneEl ? opts.zoneEl(ref.current) : ref.current, o: { titre: filename, orientation: opts.orientation, format: opts.format, zoom: opts.zoom, feuilleCss: feuilleDe() } } : null);
  const zoneRef = useRef(null); zoneRef.current = zoneDe; useEffect(() => rapportOuvrir(() => zoneRef.current()), []);
  const pdf = async () => { if (!ref.current) return; await printPdf(meta()); };
  const print = async () => { if (!ref.current) return; const z = zoneDe(); const r = await imprimerZone(z.els, z.o); if (r === 'bloque') await pdfRepli(meta()); };
  const direct = print;
  const download = async () => {
    const css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent).join('\n').split('/* rapports imprimables */')[1] || '';
    const html = `<!doctype html><html lang="${typeof LANGUE === 'string' ? LANGUE : 'fr'}"><head><meta charset="utf-8"><title>${htmlEchap(filename)}</title><style>*,*::before,*::after{-webkit-print-color-adjust:exact;print-color-adjust:exact;color-adjust:exact}body{margin:0;font-family:Barlow,Arial,sans-serif}${css.split('@media (max-width')[0]}${iconesCssExport()}${opts.pageCss || `@page{size:A4${opts.orientation === 'paysage' ? ' landscape' : ''};margin:12mm}`}.report .rpt-item+.rpt-item{break-before:page}</style></head><body>${ref.current ? ref.current.outerHTML : ''}</body></html>`;
    const r = await saveFile(`${nomFichierPropre(filename)}.html`, html, 'text/html'); if (r.ok) toast('Rapport enregistré : ouvrez-le puis imprimez-le (Ctrl/Cmd + P).'); else if (!r.declined) toast(failMsg(r), 'bad');
  };
  return { print, pdf, download, direct };
}
// boutons de sortie d'un rapport : « 🖨 Imprimer » ouvre la boîte d'impression ; « ⬇ PDF » et « ⬇ HTML » en parallèle
function BoutonsSortie({ out, html = true }) {
  return <>{html ? <Btn onClick={out.download} title="Page web prête à imprimer, à garder ou à envoyer">⬇ HTML</Btn> : null}<Btn onClick={out.pdf} title="Enregistrer le PDF (à envoyer, archiver ou imprimer plus tard)" data-sortie-pdf="">⬇ PDF</Btn><Btn kind="primary" onClick={out.print} title="Ouvrir la boîte d’impression de l’appareil" data-sortie-imprimer="">🖨 Imprimer</Btn></>;
}
// « 🖨 Imprimer / PDF » en haut à droite d'une liste (0.48.0-alpha.1, U32) : aperçu (en-tête de l'exploitation, un tableau par section),
// puis impression, PDF ou HTML ; `sections` (fonction) n'est calculée qu'à l'ouverture
function ImprimerListe({ nom, titre, sub, sections, orientation = 'paysage', label = '🖨 Imprimer / PDF' }) {
  const [ouvert, setOuvert] = useState(false);
  return <><Btn onClick={() => setOuvert(true)} data-imprimer-liste={nom} title="Aperçu à imprimer ou à enregistrer en PDF">{label}</Btn>{ouvert ? <ImprimerListeFeuille nom={nom} titre={titre} sub={sub} sections={sections} orientation={orientation} onClose={() => setOuvert(false)} /> : null}</>;
}
// 0.183.0-alpha.1 : mise en page des listes (papier, marges, en-tête répété…) — sans réglage, l'impression d'avant
function ImprimerListeFeuille({ nom, titre, sub, sections, orientation, onClose }) {
  const ref = useRef(null); const boite = useRef(null); const mp = useMiseEnPage(impListeCle(nom), ref, boite, nom, orientation === 'portrait' ? 'portrait' : 'paysage', titre);
  const out = useReportOutput(ref, `oenotrack-${nom}-${todayISO()}`, { orientation, numeros: true, ...mp.sortie });
  const S = typeof sections === 'function' ? sections() : sections || [];
  return (<Sheet wide title={titre} sub={mp.actif ? sub || titre : `${sub ? `${sub} · ` : ''}A4 ${orientation === 'portrait' ? 'portrait' : 'paysage'}`} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
    <MiseEnPagePanneau mp={mp} />
    <div className="fiche-scroll" ref={boite}><MiseEnPageApercu mp={mp}><div ref={ref} className={cx('report', ...mp.classes)} style={mp.style} data-liste-impression={nom}><ReportHead title={titre} sub={sub || titre} noir={mp.noir} />
      {S.map((x, i) => <div key={i}>{x.titre ? <h3>{x.titre}</h3> : null}<RTable id={`imp:${nom}:${i}`} dates head={x.head} rows={x.rows} empty={x.vide || 'Aucun.'} /></div>)}</div></MiseEnPageApercu></div>
  </Sheet>);
}
// 0.184.0-alpha.1 : chaque partie du sous-titre dans son propre texte (traduite seule) ; noms de la société et des sites jamais traduits
const ReportHead = ({ title, sub, sansLogo, aucunLogo, noir }) => { const { db } = useApp(); const e = db.entreprise || {}; return (<div style={{ display: 'flex', alignItems: 'center', gap: 14, marginBottom: 14 }}>{aucunLogo ? null : e.logo && !sansLogo ? <img src={e.logo} alt={e.nom || 'Logo'} style={{ maxHeight: 54, maxWidth: 170, objectFit: 'contain' }} /> : <LogoOenotrack variante="complet" hauteur={28} statique={noir ? 'noir' : true} />}<div><h1>{title}</h1><div className="muted" style={{ fontSize: 12 }}><span translate="no">{`${e.nom ? `${e.nom} · ` : ''}Œnotrack · `}</span>{typeof sub === 'string' ? sub.split(' · ').map((x, i) => <React.Fragment key={i}><span>{x}</span> · </React.Fragment>) : <>{sub} · </>}<span>{`édité le ${fmtDate(todayISO())}`}</span>{db.sites.length ? <span translate="no">{` · ${db.sites.map((s) => s.nom).join(', ')}`}</span> : null}</div></div></div>); };
// 0.171.0-alpha.1 : l'ancien « Rapport de contenants » (ReportDialog) est un point de départ du rapport de traçabilité (25d, 70b)
