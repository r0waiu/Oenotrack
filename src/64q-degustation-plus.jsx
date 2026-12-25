/* ============ DÉGUSTATION ET PROJETS D'ASSEMBLAGE — COMPLÉMENTS (0.180.0-alpha.1) ============
   Moteur : 16zo (questions, critères à choix, descripteurs, dosage retenu), 16zia (projets, pertes, variante du plan, volumes réservés),
   17ak (IA : synthèse des avis, variante du plan ; jamais enregistrée ni décidante sans un geste). */
/* ---------- questions d'une séance : réglage, réponses, fiches à remplir, résultats ---------- */
function DegQuestionsChamps({ f, set }) {
  const { db } = useApp();
  const q = f.questions || {}; const jar = q.jar || []; const poser = (p) => set({ questions: { preference: !!q.preference, jar, ...p } });
  return (<div className="mt-3" data-dg-questions-champs="">
    <Group label="Questions posées à chaque dégustateur (facultatif)">
      <div data-dg-question-preference={q.preference ? 'oui' : 'non'}><Check checked={!!q.preference} onChange={(v) => poser({ preference: v })} label="Appréciation : « Ce vin vous plaît-il ? », sur une échelle de 9 degrés" /></div>
      <p className="help mt-2">« Juste comme il faut » : le dégustateur dit si chaque caractère est trop faible, juste ou trop fort. Choisissez les caractères :</p>
      <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Caractères « juste comme il faut »">{dgJarChoix(db, q).map(([id, l]) => { const on = jar.includes(id); return <button key={id} type="button" className={cx('opr-tog', on && 'on')} aria-pressed={on} onClick={() => poser({ jar: on ? jar.filter((x) => x !== id) : [...jar, id] })} data-dg-question-jar={id}><span translate={dgJarPlusEst(id) ? 'no' : undefined}>{l}</span></button>; })}</div>
    </Group>
  </div>);
}
function DegQuestionsSaisie({ d, f, set, lect }) {
  const Q = degQuestions(d); if (!Q) return null; const J = f.jar || {};
  return (<div className="dg-criteres" data-dg-questions="">
    {Q.preference ? <Group label="Ce vin vous plaît-il ?" className="dg-large" champ="preference"><div className="dg-echelle" role="radiogroup" aria-label="Ce vin vous plaît-il ?" data-dg-preference={f.preference || ''}>{DG_HEDONIQUE.map((n, i) => <button key={n} type="button" role="radio" aria-checked={f.preference === i + 1} disabled={lect} className={cx('dg-cran', f.preference === i + 1 && 'on')} onClick={() => set({ preference: f.preference === i + 1 ? null : i + 1 })} data-dg-preference-choix={i + 1}>{n}</button>)}</div></Group> : null}
    {(Q.jar || []).map((k) => <Group key={k} label={dgJarPlusEst(k) ? <span translate="no">{dgJarLabel(k)}</span> : dgJarLabel(k)} className="dg-large"><div className="dg-echelle" role="radiogroup" aria-label={dgJarLabel(k)} data-dg-jar={k}>{DG_JAR_NIVEAUX.map((n, i) => <button key={n} type="button" role="radio" aria-checked={J[k] === i} disabled={lect} className={cx('dg-cran', J[k] === i && 'on')} onClick={() => { const x = { ...J }; if (J[k] === i) delete x[k]; else x[k] = i; set({ jar: x }); }} data-dg-jar-choix={i}>{n}</button>)}</div></Group>)}
  </div>);
}
function DegQuestionsPapier({ d }) {
  const Q = degQuestions(d); if (!Q) return null; const cases = (L) => <span className="dg-cases">{L.map((n) => <span key={n}><span className="dg-case" />{n}</span>)}</span>;
  return (<div data-dg-questions-papier=""><h3 className="ft-papier-t">Questions de la séance</h3>{Q.preference ? <p className="dg-ligne dg-petit"><b>Ce vin vous plaît-il ?</b>{cases(DG_HEDONIQUE)}</p> : null}{(Q.jar || []).map((k) => <p key={k} className="dg-ligne dg-petit"><b translate={dgJarPlusEst(k) ? 'no' : undefined}>{dgJarLabel(k)}</b>{cases(DG_JAR_NIVEAUX)}</p>)}</div>);
}
const dgPct0 = (x) => `${fmt(num(x) * 100, 0)} %`;
// écart « trop faible » ou « trop fort » en clair : part, et chute de l'appréciation quand elle est retenue
const dgJarEcart = (x, sens) => (x && x.n ? `${sens} : ${dgPct0(x.part)}${x.retenu ? `, ${x.chute >= 0 ? '−' : '+'} ${fmt(Math.abs(x.chute), 1)}` : ''}` : '');
function DegQuestionsVue({ d, nom, expert }) {
  const { db } = useApp(); const q = useMemo(() => degQuestionsResultats(db, d), [db, d]); if (!q) return null; const E = d.echantillons || []; const de = (id) => nom(E.find((e) => e.id === id) || {}); const P = q.preference;
  return (<Sec title="Questions de la séance" className="mt-4 mb-2"><div className="grid gap-4" data-dg-questions-resultats="">
    {P ? <div data-dg-preference-resultats=""><h4 className="lbl mb-1">Appréciation (sur 9)</h4>
      <TblCartes rows={P.lignes} perso={false} cols={[{ h: 'Vin', r: (x) => <b translate="no">{de(x.id)}</b> }, { h: 'Réponses', cls: 'r', r: (x) => <span className="num">{x.n}</span> }, { h: 'Moyenne', cls: 'r', r: (x) => <b className="num" data-dg-preference-moyenne={x.id}>{x.moyenne == null ? '—' : fmt(x.moyenne, 1)}</b> },
        { h: 'En clair', r: (x) => (x.moyenne == null ? '—' : <span>{DG_HEDONIQUE[Math.round(x.moyenne) - 1]}</span>) }, { h: 'Répartition', r: (x) => <span className="flex flex-wrap gap-1">{x.rep.map((n, i) => (n ? <Chip key={i} title={DG_HEDONIQUE[i]}>{`${i + 1} × ${n}`}</Chip> : null))}</span> }]} />
      {P.anova ? <p className="text-sm mt-1" data-dg-preference-verdict={P.anova.produit.significatif ? 'oui' : 'non'}><DgVerdict ok={P.anova.produit.significatif} oui="Les vins ne plaisent pas autant" non="Pas de préférence démontrée" />{expert ? <span className="num">{` analyse de variance : p = ${dgP(P.anova.produit.p)}${P.friedman ? ` · Friedman : p = ${dgP(P.friedman.p)}` : ''}`}</span> : null}</p> : <p className="help mt-1">Pour comparer les vins, il faut au moins deux dégustateurs ayant répondu pour tous les vins.</p>}</div> : null}
    {q.jar.length ? <div data-dg-jar-resultats=""><h4 className="lbl mb-1">Juste comme il faut</h4>
      {q.jar.map((c) => <div key={c.id} className="mb-3" data-dg-jar-critere={c.id}><b className="text-sm" translate={c.plus ? 'no' : undefined}>{c.label}</b><TblCartes rows={c.lignes} perso={false} cols={[{ h: 'Vin', r: (x) => <span translate="no">{de(x.id)}</span> }, { h: 'Trop faible', cls: 'r', r: (x) => <span className="num">{dgPct0(x.pasAssez.part)}</span> }, { h: 'Juste', cls: 'r', r: (x) => <b className="num" data-dg-jar-juste={x.id}>{dgPct0(x.juste.part)}</b> }, { h: 'Trop fort', cls: 'r', r: (x) => <span className="num">{dgPct0(x.trop.part)}</span> },
        { h: 'À corriger', r: (x) => { const L = [[x.pasAssez, 'trop faible'], [x.trop, 'trop fort']].filter(([y]) => y.retenu && y.chute > 0); return L.length ? L.map(([y, l]) => <Chip key={l} tone="warn">{`${l} : − ${fmt(y.chute, 1)}`}</Chip>) : '—'; } }]} /></div>)}
      <p className="help">{q.surPreference ? '« À corriger » : au moins 20 % des dégustateurs le disent, et ils apprécient moins le vin (écart de leur appréciation moyenne).' : '« À corriger » : au moins 20 % des dégustateurs le disent, et ils notent moins bien le vin (écart de leur note moyenne).'}</p></div> : null}
  </div></Sec>);
}
/* ---------- critères à choix : effectifs par réponse et test Q de Cochran ---------- */
function DegChoixStatsVue({ d, nom, expert }) {
  const { db } = useApp(); const L = useMemo(() => degChoixStats(db, d), [db, d]); if (!L.length) return null; const E = d.echantillons || [];
  return (<Sec title="Critères à choix" className="mt-4 mb-2"><div className="grid gap-3" data-dg-choix-stats={L.length}>{L.map((c) => <div key={c.id} data-dg-choix-stat={c.id}><b className="text-sm" translate="no">{c.label}</b>
    <Tbl cartes={false} perso={false} rows={c.options} cols={[{ h: 'Réponse', r: (o) => <span translate={c.type === 'ouinon' ? undefined : 'no'}>{o.option}</span> }, ...E.map((e) => { const n = (c.lignes.find((x) => x.id === e.id) || {}).n || 0; return { h: <span translate="no">{nom(e)}</span>, cls: 'r', r: (o) => <span className="num">{`${o.effectifs[e.id]} / ${n}`}</span> }; }),
      ...(expert && c.complets >= 2 ? [{ h: 'p', cls: 'r', r: (o) => <span className="num">{o.test ? dgP(o.test.p) : '—'}</span> }, { h: '', r: (o) => (o.test && o.test.significatif ? <Chip tone="ok">distingue</Chip> : <span className="text-ink2">—</span>) }] : [])]} />
    {expert && c.complets < 2 && E.length > 1 ? <p className="help">Pour comparer les vins, il faut au moins deux dégustateurs ayant répondu pour tous les vins.</p> : null}</div>)}</div></Sec>);
}
/* résultats imprimés : questions, critères à choix, décision */
function DegPlusImpression({ d }) {
  const { db } = useApp(); const q = degQuestionsResultats(db, d); const C = degChoixStats(db, d); const E = d.echantillons || []; const de = (id) => (E.find((e) => e.id === id) || {}).libelle || ''; const R = degDecisionRetenus(d); const c = degDecision(d);
  return (<>{q && q.preference ? <><h3>Appréciation (sur 9)</h3><RTable head={['Vin', 'Réponses', 'Moyenne', 'En clair']} rows={q.preference.lignes.map((x) => [de(x.id), x.n, x.moyenne == null ? '—' : fmt(x.moyenne, 1), x.moyenne == null ? '—' : DG_HEDONIQUE[Math.round(x.moyenne) - 1]])} /></> : null}
    {q && q.jar.length ? <><h3>Juste comme il faut</h3><RTable head={['Caractère', 'Vin', 'Trop faible', 'Juste', 'Trop fort']} rows={q.jar.flatMap((k) => k.lignes.map((x) => [k.label, de(x.id), dgPct0(x.pasAssez.part), dgPct0(x.juste.part), dgPct0(x.trop.part)]))} /></> : null}
    {C.length ? <><h3>Critères à choix</h3><RTable head={['Critère', 'Réponse', ...E.map((e) => e.libelle)]} rows={C.flatMap((k) => k.options.map((o) => [k.label, o.option, ...E.map((e) => o.effectifs[e.id])]))} /></> : null}
    {R.length ? <><h3>Décision</h3><RTable head={['Ordre', 'Essai retenu', 'Motif']} rows={R.map((x, i) => [i + 1, de(x.echantillonId), x.motif])} /><p>{`Décidé le ${fmtDate(String(c.le || '').slice(0, 10))}`}{c.sansCloture ? <span>{` — séance encore ouverte : ${c.sansCloture.fiches} fiche(s) sur ${c.sansCloture.attendues}.`}</span> : null}</p></> : null}</>);
}
/* ---------- Dégustation › Réglages : descripteurs ajoutés ---------- */
function DgAromesPlus({ lect }) {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const g = degReglage(db); const F = DG_AROMES.filter((f) => !g.famillesOff.includes(f[0])); const [fam, setFam] = useState((F[0] || [])[0] || ''); const [txt, setTxt] = useState(''); const cur = F.some((f) => f[0] === fam) ? fam : (F[0] || [])[0] || '';
  const ajouter = () => { const r = act((b) => degAromeAjouter(b, cur, txt, uid), 'Descripteur ajouté.'); if (r && r.ok) setTxt(''); }; const A = DG_AROMES.filter((f) => (g.aromesPlus[f[0]] || []).length); if (!F.length) return null;
  return (<Group label="Vos descripteurs d’arômes" className="mb-3"><div data-dg-aromes-plus="">
    {lect ? null : <div className="flex flex-wrap items-end gap-2"><Field label="Famille"><ListeSelect className="inp" value={cur} onChange={(e) => setFam(e.target.value)} aria-label="Famille d’arômes" data-dg-arome-famille="">{F.map((f) => <option key={f[0]} value={f[0]}>{f[1]}</option>)}</ListeSelect></Field>
      <Field label="Descripteur" champ={`aromesPlus.${cur}`}><input className="inp" value={txt} maxLength={40} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } }} aria-label="Descripteur à ajouter" data-dg-arome-texte="" /></Field><Btn onClick={ajouter} data-dg-arome-ajouter="">＋ Ajouter</Btn></div>}
    {A.length ? <ul className="mt-2 grid gap-1 text-sm">{A.map((f) => <li key={f[0]} data-dg-arome-liste={f[0]}><span className="text-ink2">{f[1]}</span>{' : '}<span className="inline-flex flex-wrap gap-1">{g.aromesPlus[f[0]].map((x) => (lect ? <Chip key={x}><span translate="no">{x}</span></Chip> : <button key={x} type="button" className="chip" onClick={() => suppr('Retirer ce descripteur ?', (b) => degAromeRetirer(b, f[0], x, uid), 'Descripteur retiré.', { ok: 'Retirer', corps: <span>{`Il n’est plus proposé dans les fiches. Les fiches déjà saisies le gardent (${degAromeUsage(db, f[0], x)}).`}</span> })} aria-label={`Retirer ${x}`} data-dg-arome-retirer={x}><span translate="no">{x}</span> ✕</button>))}</span></li>)}</ul> : <p className="help mt-1">Aucun descripteur ajouté : ceux d’Œnotrack sont proposés.</p>}
  </div></Group>);
}
/* ---------- Dégustation › Réglages : caractères « juste comme il faut » ajoutés (0.196.0-alpha.1) ---------- */
function DgJarPlus({ lect }) {
  const { db, act, uid } = useApp(); const suppr = useSupprimer(); const [txt, setTxt] = useState(''); const L = dgJarPlusReglage(db);
  const ajouter = () => { const r = act((b) => dgJarPlusAjouter(b, txt, uid), 'Caractère ajouté.'); if (r && r.ok) setTxt(''); };
  return (<Group label="Vos caractères « juste comme il faut »" className="mb-3" help="Proposés dans les questions d’une séance, à côté de ceux d’Œnotrack."><div data-dg-jar-plus={L.length}>
    {lect ? null : <div className="flex flex-wrap items-end gap-2"><Field label="Caractère" champ="jarPlus"><input className="inp" value={txt} maxLength={40} onChange={(e) => setTxt(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(); } }} aria-label="Caractère à ajouter" data-dg-jar-texte="" /></Field><Btn onClick={ajouter} data-dg-jar-ajouter="">＋ Ajouter</Btn></div>}
    {L.length ? <div className="mt-2 flex flex-wrap gap-1">{L.map((x) => (lect ? <Chip key={x}><span translate="no">{x}</span></Chip> : <button key={x} type="button" className="chip" onClick={() => suppr('Retirer ce caractère ?', (b) => dgJarPlusRetirer(b, x, uid), 'Caractère retiré.', { ok: 'Retirer', corps: <span>{`Il n’est plus proposé. Les séances qui le demandent déjà le gardent (${dgJarPlusUsage(db, x)}).`}</span> })} aria-label={`Retirer ${x}`} data-dg-jar-retirer={x}><span translate="no">{x}</span> ✕</button>))}</div> : <p className="help mt-1">Aucun caractère ajouté.</p>}
  </div></Group>);
}
/* ---------- projet d'assemblage : pertes prévues et pertes réelles (0.196.0-alpha.1) ---------- */
function FictifPertesReelles({ f }) {
  const { db, R } = useApp(); const p = useMemo(() => fictifPertesReelles(db, R, f), [db, R, f]); if (!p) return null; const pc = (x) => `${fmt(x, 1)} %`; const plus = p.pct != null && p.prevuPct != null && p.pct > p.prevuPct + 0.05;
  return (<Sec title="Pertes prévues et réelles" className="mt-4"><div data-af-pertes-reelles={p.n}>
    <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Kpi label="Pertes prévues" value={p.prevuPct == null ? '—' : pc(p.prevuPct)} sub={p.prevuPct == null ? 'aucune saisie dans le projet' : fmtL(p.prevuL)} />
      <Kpi label="Pertes réelles" value={<span data-af-pertes-pct="">{p.pct == null ? '—' : pc(p.pct)}</span>} sub={`${fmtL(p.pertesL)} sur ${fmtL(p.prelL)} prélevés`} tone={plus ? 'warn' : undefined} />
      <Kpi label="Volume obtenu" value={fmtL(p.obtenuL)} sub={`${p.n} mouvement(s) fait(s) sur ${p.total}`} /></div>
    {p.types.length ? <p className="text-sm mt-1">{p.types.map((x, i) => <Fragment key={x.typeId}>{i ? ' · ' : ''}<span>{lbl(db, 'typesPerte', x.typeId)}</span>{' : '}<span className="num">{fmtL(x.volL)}</span></Fragment>)}</p> : null}
    <p className="help">{p.n < p.total ? 'Calculées sur les mouvements du plan déjà validés : le chiffre change jusqu’au dernier.' : 'Calculées d’après les pertes saisies dans les mouvements du plan.'}</p></div></Sec>);
}
/* ---------- décision : un essai retenu (projet d'assemblage ouvert, mouvements planifiés) ---------- */
function DegEssaiRetenu({ x, i, n, nom, lectM, onVoir }) {
  const { db, act, confirm, setTab } = useApp(); const f = x.fictifId ? fictifDe(db, x.fictifId) : null; const planifiable = !!(f && num(f.volL) > 0 && f.destId && fictifActif(f)); const prevues = f ? fictifPrevisions(db, f.id).filter((p) => p.statut === 'prevue').length : 0; const a = x.analyse;
  const planifier = async () => { if (prevues && !(await confirm({ title: 'Remplacer les opérations déjà prévues ?', body: `${prevues} opération(s) à réaliser de ce plan, pas encore faites, seront remplacées.`, ok: 'Remplacer' }))) return; act((b) => fictifPlanifier(b, f.id), 'Mouvements ajoutés aux opérations à réaliser.'); };
  return (<div className={i ? 'mt-3 border-t pt-2' : undefined} style={i ? { borderColor: 'var(--line)' } : undefined} data-dg-retenu={x.echantillonId}>
    <p><Chip tone="ok">{'★ Essai retenu'}</Chip> {n > 1 ? <Chip>{`Choix n° ${i + 1}`}</Chip> : null} <b translate="no">{nom(x.echantillonId)}</b></p>
    <p className="text-sm mt-1"><span className="text-ink2">{'Motif : '}</span><span translate="no">{x.motif}</span></p>
    {a ? <p className="mt-1" data-dg-decision-trace={a.mesure ? (a.alertes || []).length ? 'ecart' : 'conforme' : 'sans'}>{!a.mesure ? <Chip tone="warn">décidé sans analyse de l’essai</Chip> : (a.alertes || []).length ? <Chip tone="warn">décidé avec un écart à l’analyse</Chip> : <Chip tone="ok">analyse conforme à la décision</Chip>}</p> : null}
    {f ? <div className="mt-2 flex flex-wrap gap-2 no-print">
      {!lectM && moduleActif(db, 'previsions') ? (planifiable ? <Btn kind="primary" size="sm" onClick={planifier} data-dg-decision-planifier={x.echantillonId}>📋 Ajouter les mouvements à « À réaliser »</Btn> : fictifActif(f) ? <Btn size="sm" onClick={() => onVoir(f.id)} data-dg-decision-completer={x.echantillonId}>Indiquer le volume et la cuve d’assemblage…</Btn> : null) : null}
      <Btn size="sm" onClick={() => onVoir(f.id)} data-dg-decision-fictif={x.echantillonId}>⛙ Voir le projet d’assemblage</Btn>
      {prevues ? <button type="button" className="linkish text-sm" onClick={() => setTab('previsions')} data-dg-decision-prevues={prevues}>{`${prevues} opération(s) à réaliser`}</button> : null}</div> : null}
  </div>);
}
/* formulaire de la décision : un essai et son motif, d'autres essais ensuite ; séance ouverte : avertissement */
function DegDecisionForm({ d, J, nom }) {
  const { uid } = useApp(); const actF = useActFiche(); const ouverte = d.statut !== 'cloturee'; const [essai, setEssai] = useState(''); const [motif, setMotif] = useState(''); const [plus, setPlus] = useState([]);
  const L = J ? J.lignes : d.echantillons; const choisi = essai || (J && J.tete) || ''; const pris = [choisi, ...plus.map((x) => x.id)]; const manque = Math.max(0, d.echantillons.length * d.degustateurs.length - (d.evaluations || []).length);
  const decider = () => { const x = actF((b) => degDecider(b, d.id, [choisi, ...plus.map((y) => y.id).filter(Boolean)], motif, uid, { sansCloture: ouverte, motifs: Object.fromEntries(plus.filter((y) => y.id).map((y) => [y.id, y.motif])) }), pris.filter(Boolean).length > 1 ? 'Décision enregistrée : les essais sont retenus.' : 'Décision enregistrée : l’essai est retenu.'); if (x && x.ok) { setMotif(''); setPlus([]); } };
  const setP = (i, p) => setPlus(plus.map((x, j) => (j === i ? { ...x, ...p } : x))); const libres = (id) => L.filter((x) => x.id === id || !pris.includes(x.id)); const options = (id) => libres(id).map((x) => <option key={x.id} value={x.id} translate="no">{nom(x.id)}</option>); const grille = { gridTemplateColumns: 'repeat(auto-fit,minmax(min(220px,100%),1fr))' };
  return (<div className="dg-decision-form mt-3" data-dg-decision={ouverte ? 'ouverte' : 'close'}>
    <h4 className="lbl mb-1">Décision</h4>
    {ouverte ? <div className="mb-2" data-dg-decision-ouverte={manque}><Notice tone="warn">{manque ? `La séance est encore ouverte : ${manque} fiche(s) peuvent encore arriver. La décision gardera ce nombre.` : 'La séance est encore ouverte : des fiches peuvent encore être corrigées. La décision le gardera.'}</Notice></div> : null}
    <div className="grid gap-3" style={grille}>
      <Field label="Essai retenu" champ="echantillonId"><ListeSelect className="inp" value={choisi} onChange={(e) => setEssai(e.target.value)} aria-label="Essai retenu" data-dg-decision-essai=""><option value="">— Choisir —</option>{options(choisi)}</ListeSelect></Field>
      <Field label="Motif de la décision" champ="motif"><TA rows={2} value={motif} onChange={setMotif} placeholder="Préféré du jury, équilibre, volume disponible…" data-dg-decision-motif="" /></Field>
    </div>
    <EssaiDecisionRappel d={d} echId={choisi} />
    {plus.map((x, i) => <div key={i} className="mt-3 border-t pt-2" style={{ borderColor: 'var(--line)' }} data-dg-decision-plus={i}><div className="grid gap-3" style={grille}>
      <Field label={`Choix n° ${i + 2}`}><ListeSelect className="inp" value={x.id} onChange={(e) => setP(i, { id: e.target.value })} aria-label={`Choix n° ${i + 2}`} data-dg-decision-plus-essai={i}><option value="">— Choisir —</option>{options(x.id)}</ListeSelect></Field>
      <Field label="Son motif (facultatif)" help="Vide : le motif de la décision."><TA rows={2} value={x.motif} onChange={(v) => setP(i, { motif: v })} aria-label={`Motif du choix n° ${i + 2}`} data-dg-decision-plus-motif={i} /></Field></div>
      {x.id ? <EssaiDecisionRappel d={d} echId={x.id} /> : null}<Btn size="sm" kind="ghost" className="mt-1" onClick={() => setPlus(plus.filter((_, j) => j !== i))}>Retirer ce choix</Btn></div>)}
    <div className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" onClick={decider} data-dg-decider="">{plus.some((x) => x.id) ? '✓ Retenir ces essais' : '✓ Retenir cet essai'}</Btn>{pris.length < d.echantillons.length ? <Btn onClick={() => setPlus([...plus, { id: '', motif: '' }])} data-dg-decision-plus-ajouter="">＋ Retenir aussi un autre essai</Btn> : null}</div>
    <p className="help mt-1">Les autres projets d’assemblage de la séance sont écartés (leurs volumes sont libérés). Rien ne bouge en cave : les mouvements des essais retenus peuvent ensuite être ajoutés à « À réaliser ».</p>
  </div>);
}
// un assistant IA est réglé sur cet appareil (ou pour l'équipe) : sans lui, le bouton n'est pas montré
const iaPrete = (usage) => { const c = iaPour(usage); return !!(c && c.pret); };
/* ---------- synthèse des avis par l'IA : affichée, jamais enregistrée, sans décision ---------- */
function DegSyntheseBouton({ d, nom }) {
  const { db } = useApp(); const ia = useIaUsage(); const [v, setV] = useState(null); const [busy, setBusy] = useState(false); if (!(d.evaluations || []).length || !iaPrete('degustationSynthese')) return null;
  const lancer = async () => { setBusy(true); setV(null); try { const D = iaDegSyntheseDonnees(db, d); const r = await ia.demander('degustationSynthese', iaDegSynthesePrompt(D.donnees)); if (!r) { setV(null); return; } const x = iaDegSyntheseLire(r.valeur, D.codes); setV(x.ok ? { ...x, trace: r.trace } : { erreur: x.msg }); } finally { setBusy(false); } };
  const code = (t) => { const L = d.echantillons || []; return String(t || '').replace(/\bE(\d+)\b/g, (m, k) => (L[k - 1] ? `« ${nom(L[k - 1].id)} »` : m)); };
  return (<div className="mb-4" data-dg-synthese="">
    <IaBouton usage="degustationSynthese" size="sm" onClick={lancer} disabled={busy} explique data-dg-synthese-btn="">Résumer les avis</IaBouton>
    {busy ? <p className="text-sm text-ink2 mt-2" role="status"><Sablier />L’IA lit les avis…</p> : null}
    {v && v.erreur ? <div className="mt-2"><Notice tone="bad">{v.erreur}</Notice></div> : null}
    {v && !v.erreur ? <div className="card p-3 mt-2" data-dg-synthese-texte="">
      <div className="flex flex-wrap items-center gap-2 mb-1"><b>Synthèse des avis</b><IaTrace propose ia={v.trace} /><Btn size="sm" kind="ghost" className="ml-auto" onClick={() => setV(null)}>Fermer la synthèse</Btn></div>
      <p className="text-sm" translate="no">{code(v.synthese)}</p>
      {v.essais.length ? <ul className="mt-2 grid gap-1 text-sm">{v.essais.map((x) => <li key={x.id} data-dg-synthese-essai={x.id}><b translate="no">{nom(x.id)}</b>{x.forts ? <span className="block"><span className="text-ink2">{'Aimé : '}</span><span translate="no">{code(x.forts)}</span></span> : null}{x.faibles ? <span className="block"><span className="text-ink2">{'Critiqué : '}</span><span translate="no">{code(x.faibles)}</span></span> : null}</li>)}</ul> : null}
      {v.accords ? <p className="mt-2 text-sm"><span className="text-ink2">{'Points d’accord : '}</span><span translate="no">{code(v.accords)}</span></p> : null}{v.desaccords ? <p className="mt-1 text-sm"><span className="text-ink2">{'Points de désaccord : '}</span><span translate="no">{code(v.desaccords)}</span></p> : null}
      {v.questions.length ? <div className="mt-2 text-sm"><span className="text-ink2">À vérifier avec le jury</span><ul className="list-disc pl-5">{v.questions.map((q, i) => <li key={i} translate="no">{code(q)}</li>)}</ul></div> : null}
      <p className="help mt-2">Une aide à la lecture : elle n’est pas enregistrée et ne retient aucun essai. La décision reste la vôtre.</p></div> : null}
  </div>);
}
/* ---------- dégorgement : dose retenue à la dégustation du lot ---------- */
function DegDoseRetenue({ db, Rd, f, upd, lecture }) {
  const z = useMemo(() => degDosageRetenu(db, f.sourceLotId), [db, f.sourceLotId]); if (!z || lecture) return null; const p = z.prepId ? (Rd.preps || {})[z.prepId] : null; const dispo = !!(p && p.remaining > LIQ_RESTE_MIN_L); const u = (f.prepUses || []).filter((x) => x && x.prepId); const deja = hasNum(f.dosageGL) && Math.abs(num(f.dosageGL) - z.gL) < 0.05 && (!dispo || u.some((x) => x.prepId === z.prepId));
  const reprendre = () => upd({ dosageGL: String(z.gL).replace('.', ','), mentionVisee: '', ...(dispo && !u.length ? { prepUses: [{ prepId: z.prepId, volL: '' }] } : {}), ...(z.titre && !dispo && !hasNum(f.liqueurTitre) ? { liqueurTitre: String(z.titre) } : {}) });
  return (<div data-deg-dose-retenue={z.gL}><Notice tone="info">
    <span>{`Dose retenue à la dégustation : ${fmt(z.gL, z.gL % 1 ? 1 : 0)} g/L (${z.numero}, ${fmtDate(z.date)}).`}</span>{z.prepCode ? <>{' '}<span>{'Liqueur de l’essai : '}</span><span translate="no">{z.prepCode}</span>{dispo ? null : <span>{' (plus disponible)'}</span>}</> : null}{z.autres.length ? <>{' '}<span>{`Autres doses retenues : ${z.autres.map((x) => fmt(x, x % 1 ? 1 : 0)).join(' · ')} g/L.`}</span></> : null}
    {deja ? <> <Chip tone="ok">✓ reprise</Chip></> : <> <Btn size="sm" onClick={reprendre} data-deg-dose-reprendre="">Reprendre cette dose</Btn></>}</Notice></div>);
}
/* ---------- formulaire d'une opération : volume réservé ou déjà prévu entamé (jamais un refus) ---------- */
function FictifOpAlerte({ Rd, type, f, prevId }) {
  const { db } = useApp(); const L = useMemo(() => { try { return fictifOpAlertes(db, Rd, type, f, prevId); } catch (e) { return []; } }, [db, Rd, type, f, prevId]); if (!L.length) return null;
  return (<div data-op-reserve-projet={L.length}><Notice tone="warn" title="Ce vin est attendu ailleurs">{L.map((a, i) => <div key={i} data-op-reserve-type={a.type}><span>{fictifAlerteTexte(a)}</span> <span translate="no" className="text-sm">{`(${a.noms})`}</span></div>)}
    <div className="help mt-1">{L.some((a) => a.type === 'projet') ? 'L’opération peut quand même être enregistrée. Si elle réalise ce projet, marquez-le « Réalisé en cave » dans Dégustation › Projets d’assemblage.' : 'L’opération peut quand même être enregistrée. Pensez à corriger l’opération prévue dans « À réaliser & fiches ».'}</div></Notice></div>);
}
/* ---------- plan des mouvements : variante proposée par l'IA, relue par le script ---------- */
function FictifVariante({ f, suivi, lect }) {
  const { db, R, act, uid } = useApp(); const ia = useIaUsage(); const [v, setV] = useState(null); const [busy, setBusy] = useState(false); const v0 = f.planVariante;
  const lancer = async () => { setBusy(true); setV(null); try { const D = iaPlanMouvDonnees(db, R, f); const r = await ia.demander('planMouvements', iaPlanMouvPrompt(D.donnees)); if (!r) return; const x = iaPlanMouvLire(db, R, f, r.valeur, D.codes); setV({ ...x, trace: r.trace }); } finally { setBusy(false); } };
  const utiliser = () => { const r = act((b) => fictifVarianteSet(b, f.id, v.prel, v.trace, uid), 'Variante suivie par le plan des mouvements.'); if (r && r.ok) setV(null); }; const ch = [['mouvements', 'Mouvements'], ['voyages', 'Voyages de citerne'], ['nettoyages', 'Nettoyages du matériel'], ['vides', 'Cuves vidées']];
  return (<div className="mt-3" data-af-variante-plan={suivi.variante ? 'suivie' : v0 ? 'perimee' : ''}>
    {v0 && suivi.variante ? <p className="mb-2 text-sm"><Chip tone="info">Variante proposée par l’IA</Chip> <IaTrace ia={v0.ia} /> {lect ? null : <Btn size="sm" onClick={() => act((b) => fictifVarianteSet(b, f.id, null, null, uid), 'Plan calculé par Œnotrack.')} data-af-variante-origine="">↺ Plan calculé</Btn>}</p> : null}
    {v0 && !suivi.variante ? <div className="mb-2" data-af-variante-perimee=""><Notice tone="warn"><span>La variante retenue ne convient plus : le plan calculé par Œnotrack est de nouveau suivi.</span><ul className="list-disc pl-5 text-sm">{suivi.raisons.map((x, i) => <li key={i}>{x}</li>)}</ul></Notice></div> : null}
    {lect || !iaPrete('planMouvements') ? null : <IaBouton usage="planMouvements" size="sm" onClick={lancer} disabled={busy} explique data-af-variante-ia="">Proposer une variante</IaBouton>}
    {busy ? <p className="text-sm text-ink2 mt-2" role="status"><Sablier />L’IA compare les cuves…</p> : null}
    {v && !v.ok ? <div className="mt-2" data-af-variante-refusee=""><Notice tone="bad"><span>La variante de l’IA ne respecte pas les volumes : elle ne peut pas être utilisée.</span><ul className="list-disc pl-5 text-sm">{(v.raisons || [v.msg]).slice(0, 6).map((x, i) => <li key={i}>{x}</li>)}</ul></Notice></div> : null}
    {v && v.ok ? <div className="card p-3 mt-2" data-af-variante-proposee="">
      <div className="mb-2 flex flex-wrap items-center gap-2"><b>Variante du plan</b><IaTrace propose ia={v.trace} /></div>
      <div className="tblwrap"><table className="tbl"><thead><tr><th /><th className="r">Plan calculé</th><th className="r">Variante</th></tr></thead><tbody>{ch.map(([k, l]) => <tr key={k}><td>{l}</td><td className="r num">{v.avant ? v.avant[k] : '—'}</td><td className="r num" data-af-variante-chiffre={k}><b>{v.apres[k]}</b></td></tr>)}</tbody></table></div>
      {v.explication ? <p className="text-sm mt-2" translate="no">{v.explication}</p> : null}
      <details className="mt-2"><summary className="linkish text-sm">Voir les étapes de la variante</summary><div className="tblwrap mt-1"><FictifPlanTable plan={v.plan} /></div></details>
      <p className="help mt-2">Les volumes ont été vérifiés par Œnotrack, qui ajoute les voyages et les nettoyages nécessaires. Rien n’est changé tant que vous ne l’utilisez pas.</p>
      <div className="mt-2 flex flex-wrap gap-2"><Btn kind="primary" size="sm" onClick={utiliser} data-af-variante-utiliser="">✓ Utiliser cette variante</Btn><Btn size="sm" onClick={() => setV(null)}>Garder le plan calculé</Btn></div></div> : null}
  </div>);
}
