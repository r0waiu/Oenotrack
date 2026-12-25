/* ============ LOT D'UN PRODUIT D'HYGIÈNE OU DE MAINTENANCE TRACÉ, FICHE IMPRIMÉE RÉAFFICHÉE (0.172.0-alpha.1) — moteur : 25d-lots-produits.js ============ */
const lotProdIcone = (dom) => (dom === 'maintenance' ? '🔧' : '🧽');
// résultats « lots des produits » de la recherche de traçabilité
function LotsProduitsResultats({ L }) {
  const [voir, setVoir] = useState(null); if (!L.length && !voir) return null;
  return (<div className="mt-3" data-trace-lots-produits={L.length}><div className="lbl mb-1">Lots des produits d’hygiène et de maintenance</div>
    <div className="flex flex-wrap gap-1.5">{L.map((x) => <button key={x.cle} type="button" className="chip" onClick={() => setVoir(x)} data-lot-produit-resultat={x.numLot} title={LOT_PROD_DOMAINES[x.domaine]}>{lotProdIcone(x.domaine)} <b className="ml-1" translate="no">{x.numLot}</b><span className="ml-1 text-ink2" translate="no">{x.nom}</span></button>)}</div>
    {voir ? <ProduitLotSheet domaine={voir.domaine} produitId={voir.produitId} numLot={voir.numLot} onClose={() => setVoir(null)} /> : null}</div>);
}
// dossier d'un lot : réceptions, utilisations par cuve / matériel / lieu, vins passés ensuite, lots finis ; impression, PDF
function ProduitLotSheet({ domaine, produitId, numLot, onClose }) {
  const { db, R, showLot, showFini } = useApp(); const ref = useRef(null); const D = useMemo(() => lotProduitDossier(db, domaine, produitId, numLot), [db, domaine, produitId, numLot]); const out = useReportOutput(ref, `lot-produit-${nomFichierPropre(numLot)}`, { orientation: 'paysage', numeros: true });
  if (!D.ok) return <Sheet title="Lot introuvable" onClose={onClose}><p>{D.msg}</p></Sheet>;
  const p = D.produit; const maint = D.domaine === 'maintenance'; const u = maint ? p.unite || 'u' : hygLib(HYG_UNITES, p.unite); const finiDeId = (id) => (db.lotsFinis || []).find((x) => x && x.id === id) || {};
  const lignes = D.utilisations.flatMap((x) => (x.cibles.length ? x.cibles : [{ nom: '—', ensuite: null }]).map((c, i) => ({ x, c, cle: `${x.id}:${i}` })));
  const ens = (c) => { const e = c.ensuite; if (!e) return c.type === 'local' ? 'lieu : pas de vin suivi' : 'rien n’est passé depuis'; return ''; }; const q = (x) => (x.qty != null ? `${fmt(x.qty, 2)} ${maint ? x.unite || u : hygLib(HYG_UNITES, x.unite)}` : '—');
  const titre = `${p.nom} — lot ${D.numLot}`;
  return (
    <Sheet wide title={titre} sub={LOT_PROD_DOMAINES[D.domaine]} onClose={onClose} footer={<><Btn onClick={onClose} className="mr-auto">Fermer</Btn><BoutonsSortie out={out} /></>}>
      <div data-lot-produit={D.numLot}>
        <div className="mb-3 flex flex-wrap items-center gap-2 text-sm">{D.peremption ? <Chip tone={D.peremption < todayISO() ? 'bad' : ''}>{`à utiliser avant le ${fmtDate(D.peremption)}`}</Chip> : null}<Chip>{`${D.utilisations.length} utilisation(s)`}</Chip><Chip tone={D.vins.length ? 'info' : ''}>{`${D.vins.length} lot(s) de vin passés ensuite`}</Chip>{D.finis.length ? <Chip>{`${D.finis.length} lot(s) fini(s)`}</Chip> : null}{!maint && D.lot.restant != null ? <Chip><span>reste</span> <span className="ml-1" translate="no">{`${fmt(D.lot.restant, 2)} ${u}`}</span></Chip> : null}</div>
        <Sec title={`Réceptions (${D.receptions.length})`}>{D.receptions.length ? <Tbl perso={false} rows={D.receptions} cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.date)}</span> }, { h: 'Quantité', cls: 'r', r: (x) => <span className="num" translate="no">{`${fmt(x.qty, 2)} ${u}`}</span> }, { h: 'Fournisseur', r: (x) => <span translate="no">{x.fournisseur || '—'}</span> }, { h: 'N° de bon', r: (x) => <span translate="no">{x.bon || '—'}</span> }]} /> : <p className="text-sm text-ink2">Aucune réception enregistrée pour ce lot.</p>}</Sec>
        <Sec title={`Utilisations (${D.utilisations.length})`} className="mt-4">{lignes.length ? <Tbl perso={false} rows={lignes.map((y) => ({ ...y, id: y.cle }))} cols={[{ h: 'Date', r: (y) => <span className="num">{fmtDate(y.x.date)}</span> }, { h: 'Où', r: (y) => <b translate="no">{y.c.nom}</b> }, { h: 'Action', r: (y) => <span className="text-xs">{y.x.action}</span> }, { h: 'Quantité', cls: 'r', r: (y) => <span className="num" translate="no">{q(y.x)}</span> },
          { h: 'Vin passé ensuite', r: (y) => (y.c.ensuite ? <span data-lot-produit-ensuite={y.c.id}><span className="num">{fmtDate(y.c.ensuite.date)}</span> {y.c.ensuite.lots.map((id) => <span key={id} className="mr-1"><LotLink id={id} /></span>)}{y.c.ensuite.repris ? <span className="block text-xs text-ink2">{`nettoyé de nouveau le ${fmtDate(y.c.ensuite.repris)}, avant ce passage`}</span> : null}</span> : <span className="text-xs text-ink2">{ens(y.c)}</span>) },
          { h: 'Opérateurs', r: (y) => <span className="text-xs" translate="no">{operateursNoms(db, y.x.operateurs) || '—'}</span> }]} /> : <p className="text-sm text-ink2">Ce lot n’a pas encore servi.</p>}</Sec>
        {D.vins.length ? <Sec title={`Lots de vin concernés (${D.vins.length})`} className="mt-4"><div className="flex flex-wrap gap-1.5" data-lot-produit-vins={D.vins.length}>{D.vins.map((id) => <button key={id} type="button" className="chip chip-info" onClick={() => showLot(id)} translate="no">{lotCode(db, R, id)}</button>)}{D.finis.map((id) => <button key={id} type="button" className="chip" onClick={() => showFini(id)} translate="no">{finiDeId(id).code || id}</button>)}</div>
          <p className="help mt-2">Le premier vin entré dans la cuve, ou la première opération faite avec le matériel, après l’utilisation du produit. Un rinçage ou un nouveau nettoyage entre les deux est signalé.</p></Sec> : null}
      </div>
      <div className="hidden"><div ref={ref} className="report"><ReportHead title={titre} sub={[LOT_PROD_DOMAINES[D.domaine], D.peremption ? `à utiliser avant le ${fmtDate(D.peremption)}` : ''].filter(Boolean).join(' · ')} />
        <h3>Réceptions</h3><RTable head={['Date', 'Quantité', 'Fournisseur', 'N° de bon']} rows={D.receptions.map((x) => [fmtDate(x.date), `${fmt(x.qty, 2)} ${u}`, x.fournisseur || '—', x.bon || '—'])} empty="Aucune réception enregistrée pour ce lot." />
        <h3>Utilisations</h3><RTable head={['Date', 'Où', 'Action', 'Quantité', 'Vin passé ensuite', 'Opérateurs']} rows={lignes.map((y) => [fmtDate(y.x.date), y.c.nom, y.x.action, q(y.x), y.c.ensuite ? `${fmtDate(y.c.ensuite.date)} ${y.c.ensuite.lots.map((id) => lotCode(db, R, id)).join(', ')}${y.c.ensuite.repris ? ` (nettoyé de nouveau le ${fmtDate(y.c.ensuite.repris)})` : ''}` : ens(y.c), operateursNoms(db, y.x.operateurs) || '—'])} empty="Ce lot n’a pas encore servi." />
        <h3>Lots de vin et lots finis concernés</h3><p>{[...D.vins.map((id) => lotCode(db, R, id)), ...D.finis.map((id) => finiDeId(id).code || id)].join(', ') || 'Aucun.'}</p></div></div>
    </Sheet>
  );
}

/* ---------- fiches d'enregistrement imprimées ---------- */
// éléments d'une fiche en une ligne (registre, « Fiches imprimées »)
const ficheElementsTexte = (db, x) => [...(x.sources || []).map((s) => { const o = s.kind === 'op' ? (db.ops || []).find((y) => y && y.id === s.id) : (db.previsions || []).find((y) => y && y.id === s.id); return o ? `${opNom(o)} (${fmtDate(o.date)})` : s.kind === 'op' ? 'opération supprimée' : 'opération planifiée supprimée'; }),
  ...(Array.isArray(x.entites) ? x.entites : []).map((s) => ficheEntiteNom(db, s))].join(', ');
// fiche refaite d'après les saisies d'aujourd'hui, avec son modèle et son numéro (pièce d'audit)
function FicheRelueRendu({ id }) {
  const { db } = useApp(); const x = (db.fiches || []).find((y) => y && y.id === id); if (!x) return <p className="help">Fiche introuvable.</p>;
  const M = fichesModeles(db); const tpl = M.find((m) => m.id === x.modele); const items = ficheElements(db, x).map((s) => ({ s, st: ficheSrcState(db, s) })).filter((y) => y.st);
  if (!tpl || !items.length) return <p className="help">Les saisies de cette fiche ont été supprimées.</p>;
  const st = items[0].st; const rows = (tpl.tableaux || []).map((t) => items.flatMap((y) => ficheRows(db, y.st, t.fill))); const ops = operateursNoms(db, uniq(items.flatMap((y) => (y.st.f && y.st.f.operateurs) || [])));
  return <div className="fiches" data-fiche-relue={x.id}><FichePage tpl={tpl} ctx={{ ordre: x.ordre || '', date: x.date, f: st.f, type: st.type, Rd: st.Rd, op: st.op, entite: st.entite, rows, remarque: '', plus: 0, champs: {}, operateursTexte: ops }} /></div>;
}
