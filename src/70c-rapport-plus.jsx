/* ============ RAPPORT ET RECHERCHE, SUITE — interface (0.171.0-alpha.1, lot T3) ============
   Moteur : 25d-rapports-plus.js. Colonnes d'un bloc (gardées dans le modèle), graphiques de composition du rapport, rapports préparés d'un
   audit (ouvrir, retirer), étape à côté d'un n° que portent deux lots, avis court sous le code d'une fraction ou d'un lot de moût. */

// ---------- colonnes d'un bloc : cochées = imprimées ; gardées dans le modèle (équipe, auditeur), en plus des colonnes de chacun à l'écran
// 0.183.0-alpha.1 : ordre des colonnes (↑ ↓), gardé de même dans le modèle
function RtColonnesSheet({ bloc, depart, modele, off, setOff, ordre, setOrdre, onClose }) {
  const { db, R } = useApp(); const T = useMemo(() => rtBlocColonnes(db, R, bloc.id, depart, modele), [db, R, bloc.id]);
  const tog = (t, c) => { const L = off[t.cle] || []; const N = L.includes(c) ? L.filter((x) => x !== c) : [...L, c]; if (t.cols.filter((x) => !N.includes(x)).length < 1) return; const o = { ...off }; if (N.length) o[t.cle] = N; else delete o[t.cle]; setOff(o); };
  const tout = () => { const o = { ...off }; const p = { ...ordre }; T.forEach((t) => { delete o[t.cle]; delete p[t.cle]; }); setOff(o); setOrdre(p); };
  const bouger = (t, c, sens) => { const L = rtColonneBouger(t.cols, ordre[t.cle], c, sens); const p = { ...ordre }; if (L) p[t.cle] = L; else delete p[t.cle]; setOrdre(p); };
  return (<Sheet title="Colonnes du bloc" sub={bloc.label} onClose={onClose} footer={<><Btn onClick={tout} className="mr-auto" data-rt-colonnes-toutes="">Colonnes d’origine</Btn><Btn kind="primary" onClick={onClose} data-rt-colonnes-ok="">✓ Terminé</Btn></>}>
    <div className="space-y-4" data-rt-colonnes={bloc.id}>
      {T.map((t) => <fieldset key={t.cle} className="card p-3" data-rt-colonnes-table={t.cle}>{t.titre ? <legend className="font-semibold">{t.titre}</legend> : null}
        <div className="rt-colonnes-l">{rtOrdreColonnes(t.cols, ordre[t.cle]).map((c, i, L) => { const on = !(off[t.cle] || []).includes(c); return (
          <div key={c} className="flex items-center gap-1" data-rt-colonne-ligne={c}><label className="check-l flex min-w-0 flex-1 items-center gap-2 text-sm"><input type="checkbox" className="h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={on} onChange={() => tog(t, c)} data-rt-colonne={c} data-rt-colonne-cochee={on ? 'oui' : 'non'} /><span>{c}</span></label>
            <Btn size="sm" disabled={i === 0} onClick={() => bouger(t, c, -1)} aria-label={`Avancer la colonne ${c}`} data-rt-colonne-monter={c}>↑</Btn><Btn size="sm" disabled={i === L.length - 1} onClick={() => bouger(t, c, 1)} aria-label={`Reculer la colonne ${c}`} data-rt-colonne-descendre={c}>↓</Btn></div>); })}</div></fieldset>)}
      <p className="help">Les colonnes décochées ne sont ni affichées, ni imprimées, ni exportées. L’ordre, de haut en bas, est celui des colonnes de gauche à droite. Enregistrez le modèle pour garder ce choix pour toute l’équipe ; il vaut aussi pour un rapport ajouté à un audit.</p>
    </div>
  </Sheet>);
}

// ---------- graphiques de composition : une barre par rubrique, pour chaque lot ou contenant
function RtGraphes({ graphes }) {
  if (!graphes || !graphes.length) return null;
  return (<div data-rt-graphes={graphes.length}>{graphes.map((g, i) => <div key={i} className="rt-graphe" data-rt-graphe={g.nom}><h3 translate="no">{g.nom}</h3><RComp comp={g.comp} keys={RT_GRAPHES_CLES.filter((k) => Object.keys(g.comp[k] || {}).some((x) => g.comp[k][x] > 0.0005))} /></div>)}</div>);
}

// ---------- rapports préparés d'un audit : ouvrir, retirer
function AuditRapportsSec({ a }) {
  const { openRapportTrace } = useApp(); const suppr = useSupprimer(); const lect = useLectureSeule('trace'); const L = auditRapports(a); const clos = a.statut === 'clos';
  return (<section className="card p-3" data-audit-rapports={L.length}><div className="mb-1 font-semibold">Rapports de traçabilité préparés</div>
    {L.length ? <ul className="space-y-1">{L.map((r) => <li key={r.id} className="flex flex-wrap items-center gap-2 text-sm" data-audit-rapport-ligne={r.id}><span translate="no">{r.titre}</span>{r.office ? <Chip>préparé d’office</Chip> : null}
      <span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => openRapportTrace({ depart: r.depart, modeleLibre: r.modele, direct: true, auditId: a.id })} data-audit-rapport-ouvrir={r.id}>Ouvrir le rapport</Btn>
        {!clos && !lect ? <Btn size="sm" kind="ghost" onClick={() => suppr(`Retirer le rapport « ${r.titre} » de l’audit ?`, (d) => auditRapportRetirer(d, a.id, r.id), 'Rapport retiré de l’audit.', { corps: 'Le rapport préparé est retiré des pièces de cet audit. Rien d’autre ne change.', ok: 'Retirer' })} aria-label={`Retirer le rapport ${r.titre}`}>✕</Btn> : null}</span></li>)}</ul> : <p className="help">Aucun rapport préparé.</p>}
    {!clos && !lect ? <div className="mt-2"><Btn size="sm" onClick={() => openRapportTrace({ auditId: a.id })} data-audit-rapport-nouveau="">＋ Préparer un rapport de traçabilité…</Btn></div> : null}
    <p className="help">Un rapport se communique à l’auditeur par « Partage avec l’auditeur » ; il est recalculé à chaque fois.</p>
  </section>);
}

// ---------- étape à côté d'un n° que portent deux lots (rien sinon)
function LotEtapeCote({ id }) { const { db } = useApp(); const e = codeEtapeCote(db, id); return e ? <span className="lot-etape" data-lot-etape={id}><span>{e}</span></span> : null; }
// avis court sous le code d'une fraction ou d'un lot de moût (jamais un refus)
function CodeAutreEtapeCourt({ db, etape, code, exclure }) {
  const cle = (exclure || []).join('|'); const A = useMemo(() => (String(code || '').trim() ? codeAutresEtapes(db, etape, code, exclure) : []), [db, etape, code, cle]);
  if (!A.length) return null;
  return (<div className="help" style={{ gridColumn: '1 / -1' }} data-code-etape-court={A.length}><span>N° déjà porté à une autre étape (accepté) :</span>{' '}{A.slice(0, 3).map((x) => <span key={x.id} className="chip mr-1"><span>{x.nom}</span>{x.date ? <span translate="no">{` · ${fmtDate(x.date)}`}</span> : null}</span>)}</div>);
}
