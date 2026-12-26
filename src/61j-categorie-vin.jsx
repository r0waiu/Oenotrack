/* ============ CATÉGORIE DU VIN SUR LES FICHES (0.204.0-alpha.1 — moteur 16lb-categories-vin.js) ============
   LotCategorieLigne : catégorie d'un lot ou d'un lot fini (vin muté, pétillant, cuve close, sous voile, désalcoolisé…), part concernée quand
   une partie du lot seulement l'a reçue, titres après la dernière opération qui les change ; rien pour un vin ordinaire.
   VoileMiseNotice : durée d'élevage sous voile à la mise en flacons (alerte, jamais un refus). */
function LotCategorieLigne({ lotId, finiId }) {
  const { db, R } = useApp(); const c = useMemo(() => lotCategorie(db, R, finiId || lotId), [db, R, lotId, finiId]);
  const T = ((R.titres || {})[lotId]) || {}; const t = [['tav', 'TAV acquis', '% vol'], ['sucres', 'Sucres', 'g/L'], ['tap', 'TAV en puissance', '% vol'], ['av', 'Acidité volatile', '']].map(([k, l, u]) => { const x = T[k] ? lotTitre(db, R, lotId, k) : null; return x && x.source === 'operation' ? { k, l, u, x } : null; }).filter(Boolean);
  const util = catUtile(c) && (c.prouvee || c.id === 'cuve_close' || c.mentions.length > 0); if (!util && !t.length && !(c.part < 0.995) && !c.melange) return null;
  return (<div className="mb-2 flex flex-wrap items-center gap-2 text-sm" data-lot-categorie={c.id} data-lot-mentions={c.mentions.join(' ')}>
    {c.prouvee || c.id === 'cuve_close' ? <Chip tone="info">{catCourt(c.id)}</Chip> : null}{c.mentions.map((m) => <Chip key={m} tone="info">{catCourt(m)}</Chip>)}
    {c.prouvee && c.part < 0.995 ? <span className="text-ink2">{`${fmt(c.part * 100, 0)} % du lot`}</span> : null}
    {c.melange ? <span className="text-warn" data-lot-categorie-melange={c.melange}><span>Une partie de ce lot est d’une autre catégorie :</span>{' '}<span>{catCourt(c.melange)}</span></span> : null}
    {t.map(({ k, l, u, x }) => <span key={k} data-lot-titre={k}><span className="text-ink2">{l}</span> <b className="num">{`${fmt(x.v, k === 'av' || k === 'tav' ? 2 : 1)}${u ? ` ${u}` : ''}`}</b> <span className="text-ink2">{`après l’opération du ${fmtDate(x.date)}`}</span></span>)}
  </div>);
}
function VoileMiseNotice({ Rd, f }) {
  const { db } = useApp(); const ids = (f.sources || []).map((s) => (Rd.portions[s.portionId] || {}).lotId).filter(Boolean);
  const v = useMemo(() => voileControle(db, Rd, ids, f.date), [db, Rd, ids.join(' '), f.date]); if (!v) return null;
  return (<div data-voile-mise={v.mois}><Notice tone={v.alertes.length ? 'warn' : 'info'} title="Élevage sous voile"><div>{`Sous voile depuis le ${fmtDate(v.depuis)} : ${fmt(v.mois)} mois.`}</div>{v.alertes.map((a, i) => <div key={i} data-voile-alerte={a.type}>{a.msg}</div>)}</Notice></div>);
}
