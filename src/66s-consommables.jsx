/* ============ CONSOMMABLES DE PRODUCTION RELIÉS AUX FLACONS (0.182.0-alpha.1) — moteur : 16qf-consommables-flacons.js ============ */
// lignes d'un tirage, d'une mise, d'un habillage ou d'une mise en carton ; genre : tirage | mise | habillage | carton
function ConsoChamps({ f, upd, genre, sauf }) {
  const { db, peut } = useApp(); const L = Array.isArray(f.consommables) ? f.consommables : [];
  const P = useMemo(() => consoProduits(db, L.map((l) => l.produitId)), [db, L.map((l) => l.produitId).join('|')]);
  const D = useMemo(() => (L.length ? [] : consoDerniers(db, genre, sauf)), [db, genre, sauf, L.length]);
  const al = useMemo(() => consoAlertes(db, L, f.date, sauf), [db, L, f.date, sauf]);
  if (!P.length && !L.length) return null;
  const set = (i, x) => upd({ consommables: L.map((l, k) => (k === i ? { ...l, ...x } : l)) });
  const nom = (l) => { const p = maintProdDef(db, l.produitId); return (p && p.nom) || l.nom || ''; };
  const options = (cur) => { const O = P.map((p) => ({ value: p.id, label: [p.nom, p.nature ? hygLib(PMAINT_NATURES, p.nature) : ''].filter(Boolean).join(' · '), donnee: true })); return cur && !O.some((o) => o.value === cur) ? [{ value: cur, label: nom({ produitId: cur, ...(L.find((l) => l.produitId === cur) || {}) }) || '?', donnee: true }, ...O] : O; };
  return (<Group label="Consommables (colle, encre, ruban…)" champ="consommables" help="Facultatif : le lot du fournisseur retrouve ces flacons en cas de rappel. Un consommable au stock suivi est décompté d’après la quantité.">
    <div className="space-y-2" data-conso={L.length}>
      {L.map((l, i) => { const p = maintProdDef(db, l.produitId); return (
        <div key={i} className="flex flex-wrap items-center gap-2" data-conso-ligne={i} data-champ={`consommables.${i}.qty`}>
          <div className="min-w-[200px] flex-1" data-champ={`consommables.${i}.produitId`}><SI value={l.produitId} onChange={(v) => set(i, { ...consoLigneNeuve(db, v), qty: l.qty || '' })} placeholder="Consommable…" options={options(l.produitId)} aria-label={`Consommable ${i + 1}`} /></div>
          <input className="inp" style={{ width: 150 }} value={l.numLot || ''} maxLength={60} onChange={(e) => set(i, { numLot: e.target.value })} placeholder="n° de lot" aria-label={`Lot du consommable ${i + 1}`} translate="no" />
          <label className="flex items-center gap-1 text-sm"><NI style={{ width: 84 }} value={l.qty ?? ''} onChange={(v) => set(i, { qty: v })} placeholder="quantité" aria-label={`Quantité du consommable ${i + 1}`} /><span translate="no">{(p && p.unite) || l.unite || ''}</span></label>
          <label className="flex flex-wrap items-center gap-1 text-xs text-ink2" data-champ={`consommables.${i}.peremption`}><span>à utiliser avant le</span><DI value={l.peremption || ''} onChange={(v) => set(i, { peremption: v })} style={{ width: 150 }} aria-label={`À utiliser avant le, consommable ${i + 1}`} /></label>
          <Btn size="sm" kind="ghost" onClick={() => upd({ consommables: L.filter((_, k) => k !== i) })} aria-label={`Retirer le consommable ${i + 1}`}>✕</Btn>
        </div>); })}
      <div className="flex flex-wrap gap-2">{L.length < CONSO_MAX && P.length ? <Btn size="sm" onClick={() => upd({ consommables: [...L, P.length === 1 && !L.length ? consoLigneNeuve(db, P[0].id) : { produitId: '', numLot: '', peremption: '', qty: '' }] })} data-conso-ajouter="">＋ Consommable</Btn> : null}
        {D.length ? <Btn size="sm" onClick={() => upd({ consommables: D })} data-conso-reprendre={D.length} title={D.map(consoTexte).join(' ; ')}>Reprendre ceux de la dernière fois</Btn> : null}</div>
    </div>
    {al.length ? <div className="mt-2 space-y-1" data-conso-alertes={al.length}>{al.map((c, i) => <Notice key={i} tone={c.tone}>{c.msg}</Notice>)}</div> : null}
  </Group>);
}
// consommables d'un lot de tirage ou de mise, d'un lot fini (habillages compris) ; un clic sur le lot ouvre son dossier
function ConsoDuLot({ cible, className }) {
  const { db } = useApp(); const U = useMemo(() => consoDe(db, cible), [db, cible.type, cible.id]); const [lot, setLot] = useState(null); if (!U.length) return null;
  return (<Sec title={`Consommables employés (${U.length})`} className={className || 'mb-5'}><div data-conso-lot={U.length}><Tbl perso={false} rows={U.map((u, i) => ({ ...u, cle: `${u.id}:${i}` })).map((u) => ({ ...u, id: u.cle }))} cols={[{ h: 'Date', r: (u) => <span className="num">{fmtDate(u.date)}</span> }, { h: 'Saisie', r: (u) => <span><span>{u.nom}</span>{u.code ? <span className="ml-1 text-ink2" translate="no">{u.code}</span> : null}</span> },
    { h: 'Consommable', r: (u) => <b translate="no">{(maintProdDef(db, u.l.produitId) || {}).nom || u.l.nom}</b> }, { h: 'Quantité', cls: 'r', r: (u) => <span className="num" translate="no">{hasNum(u.l.qty) ? `${fmt(num(u.l.qty), 2)} ${u.l.unite || ''}` : '—'}</span> },
    { h: 'Lot du fournisseur', r: (u) => (u.l.numLot && maintProdDef(db, u.l.produitId) ? <button type="button" className="linkish" onClick={() => setLot(u.l)} translate="no" data-conso-lot-ouvrir={u.l.numLot}>{u.l.numLot}</button> : <span translate="no">{u.l.numLot || '—'}</span>) }]} /></div>
    {lot ? <ProduitLotSheet domaine="maintenance" produitId={lot.produitId} numLot={lot.numLot} onClose={() => setLot(null)} /> : null}</Sec>);
}
// fiche d'un consommable : flacons sur lesquels il a servi
function ConsoDuProduit({ id }) {
  const { db } = useApp(); const U = useMemo(() => consoUsages(db, id).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), [db, id]); if (!U.length) return null;
  return (<Sec title={`Employé sur des flacons (${U.length})`} className="mt-4"><div data-conso-produit={U.length}><Tbl perso={false} rows={U.slice(0, 60).map((u, i) => ({ ...u, id: `${u.id}:${i}` }))} cols={[{ h: 'Date', r: (u) => <span className="num">{fmtDate(u.date)}</span> }, { h: 'Saisie', r: (u) => u.nom }, { h: 'Lot de flacons', r: (u) => (u.lotId ? <LotLink id={u.lotId} /> : <b translate="no">{u.code || '—'}</b>) },
    { h: 'Quantité', cls: 'r', r: (u) => <span className="num" translate="no">{hasNum(u.l.qty) ? `${fmt(num(u.l.qty), 2)} ${u.l.unite || ''}` : '—'}</span> }, { h: 'Lot', r: (u) => <span translate="no">{u.l.numLot || '—'}</span> }]} /></div></Sec>);
}
