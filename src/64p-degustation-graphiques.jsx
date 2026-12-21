/* ============ DÉGUSTATION : GRAPHIQUES DES RÉSULTATS (0.123.0-alpha.1) ============
   Choix validés le 16/12/2026 : radar par niveau (fiches simplifiées, expert, ou les deux superposées), dispersion des notes du jury,
   arômes et altérations cités (barres), courbes d'un vin d'une séance à l'autre (fiche du lot). Couleurs des séries de .dg-viz
   (quatre au plus, jamais recyclées), repère de forme en plus de la couleur, valeur au survol, tableau des valeurs à côté. Rien n'est gardé. */
const DG_NIVEAUX_VUE = [['tous', 'Toutes les fiches'], ['simple', 'Fiches simplifiées'], ['expert', 'Fiches expert'], ['comparer', 'Comparer les deux']];
// axe de notes : graduations régulières (au plus 5 intervalles)
const dgGraduations = (max) => { const pas = max <= 10 ? 2 : max <= 20 ? 5 : max <= 50 ? 10 : 25; const out = []; for (let v = 0; v <= max + 1e-9; v += pas) out.push(v); if (out[out.length - 1] < max) out.push(max); return out; };
/* ---------- dispersion des notes du jury : une ligne par vin, un repère par dégustateur, la moyenne en trait ---------- */
function DgDispersion({ E, B, nom, nomD, imprime }) {
  const lignes = E.filter((e) => (e.notesDetail || []).length); if (!lignes.length) return null;
  const W = 560; const G = 150; const D = 24; const H = 34; const haut = 26 + lignes.length * H; const x = (v) => G + ((W - G - D) * Math.max(0, Math.min(B.total, v))) / (B.total || 20);
  const simples = lignes.some((e) => e.notesDetail.some((n) => n.niveau === 'simple'));
  return (<figure className="dg-viz" data-dg-dispersion={lignes.length}>
    <svg viewBox={`0 0 ${W} ${haut}`} role="img" aria-label="Note de chaque dégustateur pour chaque vin, et la moyenne" className="dg-disp">
      {dgGraduations(B.total).map((v) => <g key={v}><line x1={x(v)} y1={4} x2={x(v)} y2={haut - 22} className="dg-grille" /><text x={x(v)} y={haut - 8} textAnchor="middle" className="dg-axe">{fmt(v)}</text></g>)}
      {lignes.map((e, k) => { const y = 16 + k * H; const vus = {};
        return (<g key={e.id} data-dg-disp-ligne={e.id}>
          <text x={G - 8} y={y} textAnchor="end" dominantBaseline="middle" className="dg-axe" translate="no">{nom(e).length > 22 ? `${nom(e).slice(0, 21)}…` : nom(e)}</text>
          {e.note != null ? <line x1={x(e.note)} y1={y - 11} x2={x(e.note)} y2={y + 11} className="dg-disp-moy" data-dg-disp-moy={fmt(e.note, 1)}><title>{`Moyenne : ${fmt(e.note, 1)} / ${B.total}`}</title></line> : null}
          {e.notesDetail.map((n, i) => { const c = (vus[n.note] = (vus[n.note] || 0) + 1) - 1; const dy = c ? (c % 2 ? -1 : 1) * Math.ceil(c / 2) * 6 : 0; const cx0 = x(n.note);
            return <g key={i} data-dg-disp-point={n.note}>{n.niveau === 'simple' ? <rect x={cx0 - 4.5} y={y + dy - 4.5} width="9" height="9" fill="var(--dg-s2)" stroke="var(--surface)" strokeWidth="1.5" /> : <circle cx={cx0} cy={y + dy} r="5" fill="var(--dg-s1)" stroke="var(--surface)" strokeWidth="1.5" />}
              <circle cx={cx0} cy={y + dy} r="10" fill="transparent"><title>{`${nomD(n.degustateurId)} : ${fmt(n.note, 1)} / ${B.total} (${n.niveau === 'simple' ? 'fiche simplifiée' : 'fiche expert'})`}</title></circle></g>; })}
        </g>); })}
    </svg>
    <figcaption className="dg-legende"><span className="dg-legende-item"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="var(--dg-s1)" /></svg><span>Fiche expert</span></span>
      {simples ? <span className="dg-legende-item"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><rect x="2.5" y="2.5" width="9" height="9" fill="var(--dg-s2)" /></svg><span>Fiche simplifiée</span></span> : null}
      <span className="dg-legende-item"><svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true"><line x1="7" y1="1" x2="7" y2="13" className="dg-disp-moy" /></svg><span>Moyenne</span></span></figcaption>
    {imprime ? null : <details className="mt-1 text-sm"><summary>Notes de chaque dégustateur</summary><div className="tblwrap"><table className="tbl" data-dg-disp-table=""><thead><tr><th>Échantillon</th><th>Dégustateur</th><th className="r">Note</th><th>Fiche</th></tr></thead>
      <tbody>{lignes.flatMap((e) => e.notesDetail.map((n, i) => <tr key={`${e.id}${i}`}><td translate="no">{nom(e)}</td><td translate="no">{nomD(n.degustateurId)}</td><td className="r num">{`${fmt(n.note, 1)} / ${B.total}`}</td><td>{n.niveau === 'simple' ? 'Simplifiée' : 'Expert'}</td></tr>))}</tbody></table></div></details>}
  </figure>);
}
/* ---------- arômes et altérations cités : barres, part des fiches qui les citent ---------- */
function DgCites({ E, nom }) {
  const L = E.filter((e) => e.aromes.length || e.defauts.length); if (!L.length) return null;
  const ligne = (a, e, alt) => (<div key={a.cle} className="dg-barre" data-dg-barre={a.cle} title={`${a.familleLabel} · ${a.n} fiche(s) sur ${e.n}`}>
    <span className="dg-barre-l">{alt ? '⚠ ' : ''}{a.descripteur}</span>
    <span className="dg-barre-piste"><span className={cx('dg-barre-v', alt && 'alt')} style={{ width: `${Math.max(3, Math.round(a.part * 100))}%` }} /></span>
    <span className="dg-barre-n num">{`${a.n} / ${e.n}`}</span></div>);
  return (<div className="dg-viz dg-cites" data-dg-cites="">{L.map((e) => (<div key={e.id} className="dg-cites-vin" data-dg-cites-vin={e.id}>
    <b className="block mb-1" translate="no">{nom(e)}</b>
    {e.aromes.slice(0, 8).map((a) => ligne(a, e, false))}
    {e.aromes.length > 8 ? <p className="help">{`et ${e.aromes.length - 8} autre(s) arôme(s)`}</p> : null}
    {e.defauts.slice(0, 6).map((a) => ligne(a, e, true))}
  </div>))}</div>);
}
/* ---------- courbe d'un vin d'une séance à l'autre (fiche du lot) ---------- */
function DgCourbe({ points, valeur, yMax, yLab, titre, data, unite }) {
  const P = points.filter((p) => valeur(p) != null); if (P.length < 2) return null;
  const W = 560; const G = yLab ? 104 : 40; const D = 16; const H = 190; const bas = H - 30; const t0 = new Date(P[0].date).getTime(); const t1 = new Date(P[P.length - 1].date).getTime();
  const x = (p) => (t1 === t0 ? (G + W - D) / 2 : G + ((W - G - D) * (new Date(p.date).getTime() - t0)) / (t1 - t0)); const y = (v) => bas - ((bas - 12) * v) / (yMax || 1);
  const ticks = yLab ? yLab.map((_, i) => i) : dgGraduations(yMax); const dates = P.length > 2 ? [P[0], P[Math.floor((P.length - 1) / 2)], P[P.length - 1]] : [P[0], P[P.length - 1]];
  return (<figure className="dg-viz" {...data}>
    <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titre} className="dg-courbe">
      {ticks.map((v) => <g key={v}><line x1={G} y1={y(v)} x2={W - D} y2={y(v)} className="dg-grille" /><text x={G - 6} y={y(v)} textAnchor="end" dominantBaseline="middle" className="dg-axe">{yLab ? (yLab[v].length > 14 ? `${yLab[v].slice(0, 13)}…` : yLab[v]) : fmt(v)}</text></g>)}
      {dates.map((p, i) => <text key={i} x={x(p)} y={H - 10} textAnchor={i === 0 ? 'start' : i === dates.length - 1 ? 'end' : 'middle'} className="dg-axe num">{fmtDate(p.date)}</text>)}
      <polyline points={P.map((p) => `${x(p)},${y(valeur(p))}`).join(' ')} fill="none" stroke="var(--dg-s1)" strokeWidth="2" strokeLinejoin="round" />
      {P.map((p) => <g key={p.degId} data-dg-courbe-point={p.degId}><circle cx={x(p)} cy={y(valeur(p))} r="4.5" fill="var(--dg-s1)" stroke="var(--surface)" strokeWidth="1.5" />
        <circle cx={x(p)} cy={y(valeur(p))} r="11" fill="transparent"><title>{`${fmtDate(p.date)} · ${p.numero} · ${degEtape(p.etape).court} : ${yLab ? `${yLab[Math.round(valeur(p))] || ''} (${fmt(valeur(p) + 1, 1)} sur ${yLab.length})` : `${fmt(valeur(p), 1)}${unite}`}`}</title></circle></g>)}
    </svg>
  </figure>);
}
function DgCourbesLot({ lotId, L }) {
  const { db } = useApp(); const C = useMemo(() => degCourbeLot(db, lotId, L), [db, lotId, L]); const [crit, setCrit] = useState('');
  if (C.points.filter((p) => p.note != null).length < 2 && !C.criteres.length) return null;
  const k = C.criteres.find((c) => c.id === crit) || C.criteres[0]; const tot = C.memeBareme ? C.total : 20;
  return (<div className="mb-3" data-dg-courbes={C.points.length}>
    <div className="lbl mb-1">{C.memeBareme ? `Note moyenne / ${tot}` : 'Note moyenne ramenée sur 20 (barèmes différents)'}</div>
    <DgCourbe points={C.points} valeur={(p) => (p.note == null ? null : C.memeBareme ? p.note : p.note20)} yMax={tot} titre="Note moyenne du lot à chaque dégustation" data={{ 'data-dg-courbe-note': '' }} unite={` / ${tot}`} />
    {k ? <div className="mt-2"><div className="flex flex-wrap items-center gap-2 mb-1"><span className="lbl">Critère</span>
      <ListeSelect className="inp" style={{ width: 'auto' }} value={k.id} onChange={(e) => setCrit(e.target.value)} aria-label="Critère suivi" data-dg-courbe-critere="">{C.criteres.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</ListeSelect></div>
      <DgCourbe points={C.points} valeur={(p) => (p.criteres[k.id] == null ? null : p.criteres[k.id])} yMax={k.niveaux.length - 1} yLab={k.niveaux} titre={`${k.label} : moyenne à chaque dégustation`} data={{ 'data-dg-courbe-crit': k.id }} unite="" /></div> : null}
  </div>);
}
/* ---------- 0.126.0-alpha.1 : graphiques des résultats imprimés (et du PDF) — choix validé « les quatre » ----------
   Notes du jury, profil comparé (quatre vins par radar, avec le tableau des valeurs), descripteurs cités, évolution des notes de chaque lot
   dégusté (séances dont on voit les résultats). Les noms sont ceux des échantillons (résultats : séance close ou animateur). */
const dgParQuatre = (L) => { const out = []; for (let i = 0; i < L.length; i += 4) out.push(L.slice(i, i + 4)); return out; };
function DgGraphiquesImpression({ d }) {
  const { db, uid } = useApp(); const res = useMemo(() => degResultats(db, d), [db, d]); const E = res.echantillons || []; if (!res.nEvaluations) return null;
  const B = degBareme(d, db); const nom = (e) => e.libelle; const nomD = (id) => ((d.degustateurs || []).find((x) => x.id === id) || {}).nom || '';
  const radars = dgParQuatre(E.filter((e) => e.criteres.length >= 3)).map((grp) => { const series = grp.map((e) => ({ nom: nom(e), crit: e.criteres, valeurs: Object.fromEntries(e.criteres.map((c) => [c.id, c.moyenne])) }));
    const ids = uniq(series.flatMap((s) => s.crit.map((c) => c.id))).filter((id) => series.every((s) => s.crit.some((c) => c.id === id)));
    return { series, axes: ids.map((id) => { const c = series[0].crit.find((x) => x.id === id); return { id, label: c.label, niveaux: c.niveaux }; }).slice(0, 12) }; }).filter((r) => r.axes.length >= 3);
  const lots = uniq((d.echantillons || []).map((e) => e.lotId).filter(Boolean));
  const courbes = lots.map((lotId) => { const L = degDuLot(db, lotId).filter((x) => degAcces(db, x.d, uid).resultats); const C = degCourbeLot(db, lotId, L); return { lotId, C }; }).filter((x) => x.C.points.filter((p) => p.note != null).length >= 2);
  return (<div data-dg-impression-graphiques="">
    {E.some((e) => (e.notesDetail || []).length) ? <><h3>Notes du jury</h3><DgDispersion E={E} B={B} nom={nom} nomD={nomD} imprime /></> : null}
    {radars.length ? <><h3>Profil comparé</h3>{radars.map((r, k) => (<div key={k} className="dg-profil" data-dg-impression-radar={k}><DgRadar axes={r.axes} series={r.series} />
      <table><thead><tr><th>Critère</th>{r.series.map((s, i) => <th key={i} translate="no">{s.nom}</th>)}</tr></thead><tbody>{r.axes.map((ax) => <tr key={ax.id}><td>{ax.label}</td>{r.series.map((s, i) => <td key={i}>{`${ax.niveaux[Math.round(s.valeurs[ax.id])] || ''} (${fmt(s.valeurs[ax.id] + 1, 1)} / ${ax.niveaux.length})`}</td>)}</tr>)}</tbody></table></div>))}</> : null}
    {E.some((e) => e.aromes.length || e.defauts.length) ? <><h3>Descripteurs cités</h3><DgCites E={E} nom={nom} /></> : null}
    {courbes.length ? <><h3>Évolution des notes du lot</h3>{courbes.map(({ lotId, C }) => { const tot = C.memeBareme ? C.total : 20; return (<div key={lotId} data-dg-impression-courbe={lotId}>
      <p><b translate="no">{(lotById(db, lotId) || {}).code || lotId}</b>{' — '}<span>{C.memeBareme ? `note moyenne / ${tot}` : 'note moyenne ramenée sur 20 (barèmes différents)'}</span></p>
      <DgCourbe points={C.points} valeur={(p) => (p.note == null ? null : C.memeBareme ? p.note : p.note20)} yMax={tot} titre="Note moyenne du lot à chaque dégustation" data={{}} unite={` / ${tot}`} /></div>); })}</> : null}
  </div>);
}
/* ---------- 0.126.0-alpha.1 : dégustations d'un lot fini et de ses lots d'origine (fiche du lot fini) — de la cuve au flacon ---------- */
function DegFiniBloc({ finiId }) {
  const { db, uid, openDeg } = useApp(); const C = useMemo(() => degCourbeFini(db, finiId, (d) => degAcces(db, d, uid).resultats), [db, finiId, uid]); const [crit, setCrit] = useState('');
  if (!moduleActif(db, 'degustation')) return null;
  const k = C.criteres.find((c) => c.id === crit) || C.criteres[0]; const tot = C.memeBareme ? C.total : 20;
  return (<Sec title={`Dégustations, de la cuve au flacon (${C.lignes.length})`} className="mb-5" data-fini-degustations={C.lignes.length} right={dgDroit(db, uid, 'animer') ? <Btn size="sm" onClick={() => openDeg({ finiId })}>＋ Déguster</Btn> : null}>
    {C.lignes.length ? <p className="help mb-2">Séances du lot fini et de ses lots d’origine (vins clairs, assemblage, lot de tirage ou de mise) : la courbe suit le même vin d’une étape à l’autre.</p> : null}
    {C.points.filter((p) => p.note != null).length >= 2 ? <div className="mb-3"><div className="lbl mb-1">{C.memeBareme ? `Note moyenne / ${tot}` : 'Note moyenne ramenée sur 20 (barèmes différents)'}</div>
      <DgCourbe points={C.points} valeur={(p) => (p.note == null ? null : C.memeBareme ? p.note : p.note20)} yMax={tot} titre="Note moyenne du vin à chaque dégustation, du lot d’origine au lot fini" data={{ 'data-fini-courbe-note': '' }} unite={` / ${tot}`} />
      {k ? <div className="mt-2"><div className="flex flex-wrap items-center gap-2 mb-1"><span className="lbl">Critère</span>
        <ListeSelect className="inp" style={{ width: 'auto' }} value={k.id} onChange={(e) => setCrit(e.target.value)} aria-label="Critère suivi" data-fini-courbe-critere="">{C.criteres.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}</ListeSelect></div>
        <DgCourbe points={C.points} valeur={(p) => (p.criteres[k.id] == null ? null : p.criteres[k.id])} yMax={k.niveaux.length - 1} yLab={k.niveaux} titre={`${k.label} : moyenne à chaque dégustation`} data={{ 'data-fini-courbe-crit': k.id }} unite="" /></div> : null}</div> : null}
    <Tbl rows={C.lignes.slice(0, 20)} empty="Aucune dégustation de ce vin." onRow={(x) => openDeg({ id: x.d.id })} cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.d.date)}</span> }, { h: 'Étape', r: (x) => degEtape(x.d.etape).court },
      { h: 'Vin dégusté', r: (x) => <span><span translate="no">{x.vin}</span>{x.fini ? <> <Chip tone="info">lot fini</Chip></> : null}</span> }, { h: 'Note', cls: 'r', r: (x) => <b className="num">{x.note == null ? '—' : `${fmt(x.note, 1)} / ${x.total}`}</b> }]} />
  </Sec>);
}
