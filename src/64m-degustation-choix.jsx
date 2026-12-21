/* ============ DÉGUSTATION — CHOIX D'ASSEMBLAGE, DÉCISION, TOURS, CUVES (0.120.0-alpha.1 — refonte, lot 2) ============
   Moteur : 16zk. Séance de choix : chacun classe les essais (du préféré au moins aimé) et donne son avis dans sa fiche ; classement du jury ;
   la personne qui a le droit « Décider d'un assemblage » retient un essai une fois la séance clôturée (motif) ; l'assemblage fictif retenu
   peut ajouter ses mouvements à « À réaliser ». « Tour suivant » prépare une nouvelle séance avec les essais gardés. Fiche d'un contenant :
   ses dégustations. */
/* ---------- classement d'un dégustateur (séance, accueil) ---------- */
function DegChoixClasser({ d, dgId, voir, onFait, gros }) {
  const { act } = useApp(); const erreur = useErreurFiche(); const E = d.echantillons || []; const cur = degChoixRangDe(d, dgId);
  const [ordre, setOrdre] = useState(() => (cur ? cur.ordre : E.map((e) => e.id))); useEffect(() => { setOrdre(cur ? cur.ordre : E.map((e) => e.id)); }, [dgId, d]);
  const bouger = (i, s) => { const j = i + s; if (j < 0 || j >= ordre.length) return; const o = [...ordre]; [o[i], o[j]] = [o[j], o[i]]; setOrdre(o); };
  const nom = (id) => degEchNom(d, E.find((e) => e.id === id) || {}, voir);
  const enregistrer = () => { const x = act((b) => degChoixRang(b, d.id, dgId, ordre), 'Classement enregistré.'); if (x && !x.ok) erreur(x.msg, x.champ); else if (onFait) onFait(); };
  return (<div data-dg-choix-classer={dgId}>
    <p className="help mb-1">Du préféré (1) au moins aimé : touchez ↑ ou ↓ pour déplacer un essai.</p>
    <ol className={cx('dg-ordre', gros && 'dg-ordre-gros')} data-dg-choix-ordre="">{ordre.map((id, i) => <li key={id} data-dg-choix-item={id}><span className="dg-rang num">{i + 1}</span><b translate="no">{nom(id)}</b><span className="ml-auto flex gap-1"><Btn size="sm" disabled={i === 0} onClick={() => bouger(i, -1)} aria-label={`Monter ${nom(id)}`} data-dg-choix-monter={id}>↑</Btn><Btn size="sm" disabled={i === ordre.length - 1} onClick={() => bouger(i, 1)} aria-label={`Descendre ${nom(id)}`} data-dg-choix-descendre={id}>↓</Btn></span></li>)}</ol>
    <div className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" onClick={enregistrer} data-dg-choix-classer-ok="">✓ Enregistrer mon classement</Btn>{cur ? <Chip tone="ok" data-dg-choix-classe="">✓ classement enregistré</Chip> : null}</div>
  </div>);
}
/* ---------- section « Choix d'assemblage » de la séance ---------- */
function DegChoixSec({ d, acc, lect, voir, moiD, expert }) {
  const { db, act, confirm, uid, setTab, toast } = useApp(); const actF = useActFiche(); const lectM = useLectureSeule('degustation');
  const anim = acc.animateur; const close = d.statut === 'cloturee'; const J = useMemo(() => (acc.resultats ? degChoixJury(db, d) : null), [db, d, acc.resultats]);
  const dec = degDecision(d); const peutDecider = dgDroit(db, uid, 'decider') && !isLocked(db, d.date); const rangs = degChoixRangs(d);
  const [qui, setQui] = useState(() => moiD || (d.degustateurs.find((g) => !rangs.some((r) => r.degustateurId === g.id)) || d.degustateurs[0] || {}).id || '');
  const [essai, setEssai] = useState(''); const [motif, setMotif] = useState(''); const [fictifOuvert, setFictifOuvert] = useState('');
  const nom = (id) => degEchNom(d, d.echantillons.find((e) => e.id === id) || {}, voir);
  const choisi = essai || (J && J.tete) || '';
  const decider = () => { const x = actF((b) => degDecider(b, d.id, choisi, motif, uid), 'Décision enregistrée : l’essai est retenu.'); if (x && x.ok) setMotif(''); };
  const annuler = async () => { if (!(await confirm({ title: 'Annuler la décision ?', body: 'L’essai retenu perd sa marque et les projets d’assemblage écartés par cette décision reviennent en cours (si leurs volumes sont encore disponibles). Les opérations à réaliser déjà ajoutées restent.', ok: 'Annuler la décision', danger: true }))) return; let nr = []; act((b) => { const r = degDecisionAnnuler(b, d.id, uid); if (r.ok) nr = r.nonRepris || []; return r; }, 'Décision annulée.'); if (nr.length) toast(`Restés écartés (volumes déjà pris) : ${nr.join(', ')}.`, 'warn'); };
  const fRet = dec && dec.fictifId ? fictifDe(db, dec.fictifId) : null; const planifiable = !!(fRet && num(fRet.volL) > 0 && fRet.destId && fictifActif(fRet));
  const prevues = fRet ? fictifPrevisions(db, fRet.id).filter((p) => p.statut === 'prevue').length : 0;
  const planifier = async () => { if (prevues && !(await confirm({ title: 'Remplacer les opérations déjà prévues ?', body: `${prevues} opération(s) à réaliser de ce plan, pas encore faites, seront remplacées.`, ok: 'Remplacer' }))) return; act((b) => fictifPlanifier(b, fRet.id), 'Mouvements ajoutés aux opérations à réaliser.'); };
  const peutClasser = !lect && (anim || !!moiD);
  return (<Sec title="Choix d’assemblage" className="mb-4" data-dg-choix-sec={rangs.length}>
    {dec ? (<div className="dg-decision mb-3" data-dg-decision-faite={dec.echantillonId}>
      <p><Chip tone="ok">{'★ Essai retenu'}</Chip> <b translate="no">{nom(dec.echantillonId)}</b></p>
      <p className="text-sm mt-1"><span className="text-ink2">{'Motif : '}</span><span translate="no">{dec.motif}</span></p>
      {dec.analyse ? <p className="mt-1" data-dg-decision-trace={dec.analyse.mesure ? (dec.analyse.alertes || []).length ? 'ecart' : 'conforme' : 'sans'}>{!dec.analyse.mesure ? <Chip tone="warn">décidé sans analyse de l’essai</Chip> : (dec.analyse.alertes || []).length ? <Chip tone="warn">décidé avec un écart à l’analyse</Chip> : <Chip tone="ok">analyse conforme à la décision</Chip>}</p> : null}
      <p className="text-xs text-ink2 mt-1"><span>{'Décidé le '}</span><span className="num">{fmtDate(String(dec.le || '').slice(0, 10))}</span>{dec.nom ? <><span>{' par '}</span><span translate="no">{dec.nom}</span></> : null}{(dec.ecartes || []).length ? <>{' · '}<span>{`${dec.ecartes.length} projet(s) d’assemblage écarté(s)`}</span></> : null}</p>
      <div className="mt-2 flex flex-wrap gap-2 no-print">
        {fRet && !lectM && moduleActif(db, 'previsions') ? (planifiable ? <Btn kind="primary" size="sm" onClick={planifier} data-dg-decision-planifier="">📋 Ajouter les mouvements à « À réaliser »</Btn> : <Btn size="sm" onClick={() => setFictifOuvert(fRet.id)} data-dg-decision-completer="">Indiquer le volume et la cuve d’assemblage…</Btn>) : null}
        {fRet ? <Btn size="sm" onClick={() => setFictifOuvert(fRet.id)} data-dg-decision-fictif="">⛙ Voir le projet d’assemblage</Btn> : null}
        {prevues ? <button type="button" className="linkish text-sm" onClick={() => setTab('previsions')} data-dg-decision-prevues={prevues}>{`${prevues} opération(s) à réaliser`}</button> : null}
        {peutDecider && !lectM ? <Btn size="sm" kind="ghost" className="text-bad" onClick={annuler} data-dg-decision-annuler="">Annuler la décision…</Btn> : null}
      </div>
    </div>) : null}
    {peutClasser ? (<div className="mb-3">
      {anim && d.degustateurs.length > 1 ? <div className="mb-2 flex flex-wrap items-end gap-3"><Field label="Classement de"><ListeSelect className="inp" value={qui} onChange={(e) => setQui(e.target.value)} aria-label="Classement de" data-dg-choix-qui="">{d.degustateurs.map((g) => <option key={g.id} value={g.id} translate="no">{`${rangs.some((x) => x.degustateurId === g.id) ? '✓ ' : ''}${g.nom}`}</option>)}</ListeSelect></Field>{anim ? <Chip>{`${rangs.length} / ${d.degustateurs.length} classement(s)`}</Chip> : null}</div> : null}
      {(anim ? qui : moiD) ? <DegChoixClasser d={d} dgId={anim ? qui : moiD} voir={voir} onFait={anim ? () => { const nx = d.degustateurs.find((g) => g.id !== qui && !rangs.some((r) => r.degustateurId === g.id)); if (nx) setQui(nx.id); } : null} /> : null}
    </div>) : null}
    {J ? (<div data-dg-jury={J.nRangs}>
      <h4 className="lbl mb-1">Classement du jury</h4>
      <Tbl cartes={false} rows={J.lignes} cols={[
        { h: 'Rang', cls: 'r', r: (x) => <b className="num" data-dg-jury-rang={x.id}>{x.n || x.nAvis || x.nNotes ? x.rangJury : '—'}</b> },
        { h: 'Essai d’assemblage', r: (x) => <span data-dg-jury-ligne={x.id}><b translate="no">{nom(x.id)}</b>{dec && dec.echantillonId === x.id ? <span className="ml-1"><Chip tone="ok">★ retenu</Chip></span> : null}</span> },
        { h: 'Rang moyen', cls: 'r', r: (x) => <span className="num">{x.rangMoyen == null ? '—' : fmt(x.rangMoyen, 2)}</span> },
        { h: 'Premières places', cls: 'r', r: (x) => <span className="num">{x.n ? x.premiers : '—'}</span> },
        { h: 'Avis', r: (x) => (x.nAvis ? <span className="flex flex-wrap gap-1" data-dg-jury-avis={x.id}>{DG_DECISIONS.filter((k) => x.avis[k[0]]).map((k) => <Chip key={k[0]} tone={k[2]}>{`${k[1]} × ${x.avis[k[0]]}`}</Chip>)}</span> : '—') },
        { h: 'Note moyenne', cls: 'r', r: (x) => <span className="num">{x.note == null ? '—' : fmt(x.note, 1)}</span> },
      ]} />
      <p className="help mt-1"><span>{`${J.nRangs} classement(s) sur ${J.attendus}. Ordre du jury : rang moyen des classements, puis avis « À retenir », puis note.`}</span>{expert && J.friedman ? <>{' '}<span>{`Test de Friedman : p = ${dgP(J.friedman.p)}.`}</span>{' '}<span>{J.friedman.significatif ? 'Les essais sont classés différemment.' : 'Pas de différence significative de classement.'}</span></> : null}</p>
    </div>) : !acc.resultats ? <Notice tone="info">Le classement du jury s’ouvre à la clôture de la séance.</Notice> : null}
    {!dec && peutDecider && !lectM ? (close ? (<div className="dg-decision-form mt-3" data-dg-decision="">
      <h4 className="lbl mb-1">Décision</h4>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }}>
        <Field label="Essai retenu" champ="echantillonId"><ListeSelect className="inp" value={choisi} onChange={(e) => setEssai(e.target.value)} aria-label="Essai retenu" data-dg-decision-essai=""><option value="">— Choisir —</option>{(J ? J.lignes : d.echantillons).map((x) => <option key={x.id} value={x.id} translate="no">{nom(x.id)}</option>)}</ListeSelect></Field>
        <Field label="Motif de la décision" champ="motif"><TA rows={2} value={motif} onChange={setMotif} placeholder="Préféré du jury, équilibre, volume disponible…" data-dg-decision-motif="" /></Field>
      </div>
      <EssaiDecisionRappel d={d} echId={choisi} />
      <div className="mt-2"><Btn kind="primary" onClick={decider} data-dg-decider="">✓ Retenir cet essai</Btn></div>
      <p className="help mt-1">Les autres projets d’assemblage de la séance sont écartés (leurs volumes sont libérés). Rien ne bouge en cave : les mouvements de l’essai retenu peuvent ensuite être ajoutés à « À réaliser ».</p>
    </div>) : <p className="help mt-2" data-dg-decision-attente="">La décision se prend une fois la séance clôturée : le classement du jury est alors complet.</p>) : null}
    {fictifOuvert ? <FictifSheet id={fictifOuvert} onClose={() => setFictifOuvert('')} /> : null}
  </Sec>);
}
/* ---------- tours enchaînés ---------- */
function DegToursChips({ d, onOuvrir }) {
  const { db } = useApp(); const T = degTours(db, d); if (!T.length) return null;
  return (<span className="flex flex-wrap items-center gap-1" data-dg-tours={T.length}>{T.map((x) => <button key={x.id} type="button" className={cx('chip', x.id === d.id && 'chip-accent')} aria-current={x.id === d.id ? 'true' : undefined} onClick={() => (x.id === d.id ? null : onOuvrir(x.id))} data-dg-tour={degTourN(x)}>{`Tour ${degTourN(x)}`}</button>)}</span>);
}
function DegTourSuivantSheet({ d, voir, onClose, onCree }) {
  const { db, uid } = useApp(); const actF = useActFiche(); const [ids, setIds] = useState(() => degTourProposes(db, d)); const [date, setDate] = useState(todayISO());
  const J = useMemo(() => degChoixJury(db, d), [db, d]); const L = J ? J.lignes : d.echantillons.map((e) => ({ id: e.id }));
  const basc = (id) => setIds(ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id]);
  const creer = () => { const r = actF((b) => degTourSuivant(b, d.id, d.echantillons.map((e) => e.id).filter((x) => ids.includes(x)), uid, date), `Tour ${degTourN(d) + 1} créé.`); if (r && r.ok) onCree(r.id); };
  return (<Sheet title={`Tour ${degTourN(d) + 1} — essais gardés`} sub={`${d.numero} · ${degTitre(d)}`} onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={creer} data-dg-tour-creer="">{`✓ Créer le tour ${degTourN(d) + 1}`}</Btn></>}>
    <div data-dg-tour-suivant-sheet="" data-champ="echantillons">
      <p className="help mb-2">Proposés : la meilleure moitié du classement du jury, sans les essais que la majorité écarte. Mêmes dégustateurs, même fiche, nouveaux codes.</p>
      <div className="grid gap-1.5">{L.map((x) => { const on = ids.includes(x.id); return <button key={x.id} type="button" className={cx('dg-choix-item', on && 'on')} aria-pressed={on} onClick={() => basc(x.id)} data-dg-tour-ech={x.id}><b translate="no">{degEchNom(d, d.echantillons.find((e) => e.id === x.id) || {}, voir)}</b>{x.rangJury && (x.n || x.nAvis || x.nNotes) ? <span className="text-xs text-ink2 num"><span>{`rang ${x.rangJury}`}</span>{x.note != null ? ` · ${fmt(x.note, 1)}` : ''}</span> : null}</button>; })}</div>
      <div className="mt-3"><Field label="Date du tour" champ="date"><DI value={date} onChange={setDate} /></Field></div>
    </div>
  </Sheet>);
}
/* ---------- fiche d'un contenant : ses dégustations ---------- */
function DegContenantBloc({ contId }) {
  const { db, openDeg, uid } = useApp(); const L = useMemo(() => degDuContenant(db, contId).filter((x) => degAcces(db, x.d, uid).resultats), [db, contId, uid]);
  if (!moduleActif(db, 'degustation') || !moduleAutorise(db, uid, 'degustation')) return null;
  return (<Sec title={`Dégustations (${L.length})`} className="mb-5" data-cont-degustations={L.length}>
    <Tbl rows={L.slice(0, 12)} empty="Aucune dégustation de ce contenant." onRow={(x) => openDeg({ id: x.d.id })} cols={[{ h: 'Date', r: (x) => <span className="num">{fmtDate(x.d.date)}</span> }, { h: 'Étape', r: (x) => degEtape(x.d.etape).court }, { h: 'Lot', r: (x) => <span translate="no">{x.e.libelle}</span> },
      { h: 'Note', cls: 'r', r: (x) => <b className="num">{x.note == null ? '—' : `${fmt(x.note, 1)} / ${degBareme(x.d, db).total}`}</b> },
      { h: 'Avis', r: (x) => (x.retenu ? <Chip tone="ok">★ retenu</Chip> : x.avis.length ? DG_DECISIONS.filter((k) => x.avis.includes(k[0])).map((k) => <Chip key={k[0]} tone={k[2]}>{`${k[1]} × ${x.avis.filter((y) => y === k[0]).length}`}</Chip>) : '—') },
      { h: 'Rang du jury', cls: 'r', r: (x) => <span className="num">{x.rangJury || '—'}</span> }]} />
  </Sec>);
}
