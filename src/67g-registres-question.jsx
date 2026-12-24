/* ============ REGISTRES : POSER UNE QUESTION (0.183.0-alpha.1) ============
   Moteur : 17ak-ia-registres.js. L'IA (usage « registresQuestion », niveau 2 : aperçu et accord) ne reçoit que la question et la description
   des registres ; le filtre rendu est contrôlé puis appliqué ici, sur la même situation (« Situation au ») que les registres affichés. */
function RegistresQuestion({ db, R, asOf, ouvrir }) {
  const { camp, toast, act, uid, confirm } = useApp(); const ecr = peutModule(db, uid, 'registres', 'ecriture'); const Q = regqListe(db); // 0.197.0-alpha.1 : questions enregistrées
  const ia = useIaUsage(); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [x, setX] = useState(null); const raison = ia.refus('registresQuestion');
  // titres et colonnes seulement (aucune ligne calculée) ; pesées et carnet ne donnent leurs colonnes qu'avec leur calcul
  const decrire = () => buildRegisters(db, R, { camp, scope: 'camp', asOf, seul: '-' }).map((r) => (r.headers.length ? r : { ...r, headers: (buildRegisters(db, R, { camp, scope: 'camp', asOf, seul: r.id }).find((y) => y.id === r.id) || r).headers }));
  const lancer = async () => {
    const t = q.trim(); if (!t || busy) return; const regs = decrire(); setBusy(true);
    try { const r = await ia.demander('registresQuestion', iaRegistresPrompt(t, regs, { aujourdhui: todayISO() })); if (!r) return; const y = iaRegistresLire(r.valeur, regs, { campagnes: db.campagnes }); setX({ ...y, question: t }); } finally { setBusy(false); }
  };
  const P = x && x.ok ? tabPeriode(db, camp, x.periode) : null; const cle = P ? JSON.stringify([x.reg, P]) : '';
  const res = useMemo(() => { if (!P) return null; const g = buildRegisters(db, R, { camp, P, asOf, seul: x.reg }).find((r) => r.id === x.reg); return g ? { reg: g, ...iaRegistresAppliquer(g.headers, g.rows, x) } : null; }, [db, R, camp, cle, x, asOf]);
  const vu = res ? { ...res.reg, id: `${res.reg.id}-question`, headers: res.titres, rows: res.lignes } : null;
  return (
    <div className="card mb-3 p-3" data-reg-question="">
      <div className="flex flex-wrap items-center gap-2">
        <input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Poser une question aux registres…" aria-label="Poser une question aux registres" disabled={!!raison} title={raison || 'ex. « les pesées de chardonnay de plus de 4 000 kg », « les sulfitages de septembre »'} onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); lancer(); } }} data-reg-question-champ="" />
        <IaBouton usage="registresQuestion" busy={busy} disabled={!q.trim()} onClick={lancer} data-reg-question-ok="">Chercher</IaBouton>
      </div>
      <p className="help mt-1">L’IA ne reçoit que votre question et les titres des registres et de leurs colonnes, jamais leurs lignes : la recherche se fait sur cet appareil.</p>
      {Q.length ? <div className="mt-2 flex flex-wrap items-center gap-2 text-sm" data-reg-questions={Q.length}><span className="text-ink2">Questions enregistrées :</span>{Q.map((s) => <span key={s.id} className="inline-flex items-center"><button type="button" className={cx('chip', x && x.enregistree === s.id && 'chip-info')} aria-pressed={!!(x && x.enregistree === s.id)} onClick={() => setX(regqOuvrir(s))} title="Relancer sans l’IA" data-reg-question-relancer={s.id}><span translate="no">{s.nom}</span></button>
        {ecr ? <button type="button" className="linkish px-1" aria-label={`Retirer la question « ${s.nom} »`} onClick={async () => { if (!(await confirm({ title: `Retirer la question « ${s.nom} » ?`, body: 'Les registres ne changent pas.', ok: 'Retirer', danger: true }))) return; act((d) => regqDelete(d, s.id), 'Question retirée.'); if (x && x.enregistree === s.id) setX(null); }} data-reg-question-retirer={s.id}>✕</button> : null}</span>)}</div> : null}
      {x && !x.ok ? <div className="mt-2" data-reg-question-rien=""><Notice tone="warn"><span>{x.msg}</span>{x.explication ? <span translate="no">{` ${x.explication}`}</span> : null}</Notice></div> : null}
      {vu ? <div className="mt-3" data-reg-question-res={x.reg}>
        <div className="mb-2 flex flex-wrap items-center gap-2 text-sm"><b>{res.reg.title}</b><Chip tone="info">{tabPeriodeTexte(P)}</Chip>
          {x.conditions.map((k, i) => <Chip key={i} tone="info"><span data-reg-question-cond={k.cle}><span>{k.cle}</span>{' : '}{iaRegistresCondTextes(k).map((t, j) => <Fragment key={j}>{j ? ', ' : ''}<span>{t}</span></Fragment>)}</span></Chip>)}
          {x.tri ? <Chip>{`${x.tri.sens === 'desc' ? '▼' : '▲'} ${x.tri.col}`}</Chip> : null}{x.avert.map((a, i) => <Chip key={`a${i}`} tone="warn">{a}</Chip>)}
          <span className="ml-auto flex flex-wrap gap-2"><Btn size="sm" onClick={() => exportRegister(vu, 'csv', slug(x.question).slice(0, 40) || 'question', toast)}>⬇ Exporter (CSV)</Btn><Btn size="sm" onClick={() => exportRegister(vu, 'xlsx', slug(x.question).slice(0, 40) || 'question', toast)}>⬇ Exporter (Excel)</Btn>{ecr && !x.enregistree ? <Btn size="sm" onClick={() => { const r = act((d) => regqSave(d, { nom: x.question, filtre: x }, uid), 'Question enregistrée : relancez-la sans l’IA.'); if (r && r.ok) setX({ ...x, enregistree: r.id }); }} data-reg-question-garder="">💾 Enregistrer la question</Btn> : null}<Btn size="sm" onClick={() => ouvrir(x.reg)} data-reg-question-ouvrir="">Ouvrir ce registre</Btn><Btn size="sm" kind="ghost" onClick={() => setX(null)} data-reg-question-effacer="">✕ Effacer</Btn></span></div>
        {x.explication ? <p className="mb-2 text-sm text-ink2" translate="no">{x.explication}</p> : null}
        <p className="help mb-2" data-reg-question-n={res.lignes.length}>{`${fmt(res.lignes.length)} ligne(s) trouvée(s).`}</p>
        {res.lignes.length ? <div style={{ maxHeight: 460, overflow: 'auto' }}><Tbl id={`regq:${x.reg}`} perso={false} cartes={false} rows={res.lignes.slice(0, 500).map((l, i) => { const o = l.slice(); o.id = `q${i}`; return o; })} cols={res.titres.map((h, j) => ({ h, r: (row) => { const v = row[j]; return typeof v === 'number' ? <span className="r num block">{fmt(v, Number.isInteger(v) ? 0 : 2)}</span> : String(v ?? ''); } }))} /></div> : null}
        {res.lignes.length > 500 ? <p className="help">Les 500 premières lignes sont affichées ; l’export contient tout.</p> : null}
      </div> : null}
    </div>
  );
}
