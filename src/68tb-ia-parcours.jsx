/* ============ CONFIGURATION GUIDÉE — PARCOURS DE QUESTIONS-RÉPONSES AVEC L'IA (0.62.0-alpha.1) ============
   Troisième façon de configurer (à côté de Basique et Avancé) : l'IA pose des lots de 3 à 5 questions adaptées aux réponses
   (réponses à cliquer, « Autre » en texte libre), jauge de progression, « J'ai fini » à tout moment ; puis récapitulatif à cocher —
   réponses du questionnaire (reprises en mode avancé, à relire écran par écran), opérations à afficher ou masquer, sous-fractions de
   pressurage, chaîne type de codification. Rien n'est appliqué avant « ✓ Appliquer et commencer » du questionnaire. Moteur : 17af. */

function ParcoursQuestion({ q, s, set }) {
  const v = s ? s.v : undefined; const autre = (s && s.autre) || '';
  const maj = (patch) => set({ v, autre, ...patch });
  return (<fieldset className="parcours-q grid gap-2" data-parcours-q={q.id}>
    <legend className="font-semibold">{q.texte}</legend>{q.aide ? <p className="help">{q.aide}</p> : null}
    {q.type === 'choix' || q.type === 'multi' ? <div className="flex flex-wrap gap-2" role={q.type === 'choix' ? 'radiogroup' : 'group'} aria-label={q.texte}>
      {q.options.map((o) => { const on = q.type === 'multi' ? (Array.isArray(v) && v.includes(o.id)) : v === o.id;
        return <button key={o.id} type="button" className="btn btn-sm parcours-opt" aria-pressed={on} data-parcours-opt={`${q.id}:${o.id}`}
          onClick={() => maj({ v: q.type === 'multi' ? (on ? v.filter((x) => x !== o.id) : [...(Array.isArray(v) ? v : []), o.id]) : (on ? '' : o.id) })}>{o.label}</button>; })}
    </div> : null}
    {q.type === 'oui_non' ? <div className="flex gap-2" role="radiogroup" aria-label={q.texte}>{[[true, 'Oui'], [false, 'Non']].map(([k, l]) => <button key={l} type="button" className="btn btn-sm parcours-opt" aria-pressed={v === k} onClick={() => maj({ v: v === k ? '' : k })} data-parcours-opt={`${q.id}:${k ? 'oui' : 'non'}`}>{l}</button>)}</div> : null}
    {q.type === 'nombre' ? <div className="w-40"><NI value={v ?? ''} onChange={(x) => maj({ v: x })} aria-label={q.texte} /></div> : null}
    {q.type === 'texte' ? <TI value={v ?? ''} onChange={(x) => maj({ v: x })} aria-label={q.texte} maxLength={300} /> : null}
    {q.type === 'choix' || q.type === 'multi' ? <TI value={autre} onChange={(x) => maj({ autre: x })} placeholder="Autre réponse ou précision (facultatif)" aria-label={`Autre réponse : ${q.texte}`} maxLength={200} /> : null}
  </fieldset>);
}
// valeur d'une réponse du questionnaire, en clair
function parcoursValeurTexte(id, v) {
  const q = persoQuestion(id); if (!q) return String(v); const O = ['choix', 'multi'].includes(q.type) ? persoOptions(q) : [];
  const lib = (x) => (O.find((o) => o.id === x) || {}).label || (q.type === 'appellations' && appRefDef(x) ? appRefDef(x).nom : String(x));
  if (Array.isArray(v)) return v.map(lib).join(', '); if (v === true) return 'Oui'; if (v === false) return 'Non'; return lib(v);
}

function ParcoursIa({ onRetour, onTermine }) {
  const { db } = useApp(); const ia = useIaUsage(); const [pret, setPret] = useState(() => iaActive().pret);
  const [tours, setTours] = useState([]); const [courant, setCourant] = useState(null); const [saisies, setSaisies] = useState({}); const [busy, setBusy] = useState(false);
  const [fin, setFin] = useState(null); const [coche, setCoche] = useState({}); const [des, setDes] = useState(() => codifDesCampagne(db) || todayISO());
  const tour = (courant ? tours.length + 1 : tours.length);
  const demander = async (T, conclure) => {
    setBusy(true);
    try {
      const P = iaParcoursPrompt(db, T, { conclure }); const r = await ia.demander('configurationParcours', P); if (!r) return;
      const x = iaParcoursLire(db, r.valeur, { conclure: P.conclure }); setTours(T); setSaisies({});
      if (x.fini) { setCourant(null); setFin(x.propositions); const p = x.propositions; const c = {};
        Object.keys(p.reponses).forEach((k) => { c[`r:${k}`] = true; }); p.operations.forEach((o) => { c[`o:${o.id}`] = true; }); p.fractions.forEach((f) => { c[`f:${f.label}`] = true; }); if (p.codification) c.codif = true; setCoche(c); }
      else setCourant(x);
    } finally { setBusy(false); }
  };
  const repondus = () => (courant ? [...tours, { theme: courant.theme, questions: courant.questions.map((q) => iaParcoursRepondre(q, (saisies[q.id] || {}).v, (saisies[q.id] || {}).autre)) }] : tours);
  if (!pret) return (<div className="grid gap-3" data-parcours=""><PersoIaCle onPret={() => setPret(iaActive().pret)} /><div><Btn onClick={onRetour}>← Retour</Btn></div></div>);
  if (fin) { const p = fin; const nb = Object.values(coche).filter(Boolean).length;
    const ligne = (k, contenu) => <li key={k} className="flex items-start gap-2"><input type="checkbox" className="mt-1 h-4 w-4" style={{ accentColor: 'var(--accent)' }} checked={!!coche[k]} onChange={(e) => setCoche({ ...coche, [k]: e.target.checked })} aria-label={`Retenir : ${typeof contenu === 'string' ? contenu : k}`} data-parcours-coche={k} /><div className="min-w-0">{contenu}</div></li>;
    const terminer = () => onTermine({
      reponses: Object.fromEntries(Object.entries(p.reponses).filter(([k]) => coche[`r:${k}`])),
      extras: { operations: p.operations.filter((o) => coche[`o:${o.id}`]).map((o) => ({ id: o.id, label: o.label, afficher: o.afficher })), fractions: p.fractions.filter((f) => coche[`f:${f.label}`]).map((f) => ({ label: f.label, role: f.role })),
        codification: p.codification && coche.codif ? { chaine: p.codification.chaine, label: p.codification.label, stades: p.codification.stades, des } : null } });
    return (<div className="grid gap-3" data-parcours="" data-parcours-fin="">
      <Notice tone="info" title="Propositions du parcours">Cochez ce que vous retenez. Les réponses du questionnaire se relisent ensuite écran par écran (mode avancé) ; rien n’est appliqué avant « Appliquer et commencer ».</Notice>
      {Object.keys(p.reponses).length ? <Group label="Réponses au questionnaire"><ul className="grid gap-1 text-sm" data-parcours-reponses="">{Object.entries(p.reponses).map(([k, v]) => ligne(`r:${k}`, <><span>{(persoQuestion(k) || {}).texte || k}</span>{' → '}<b translate="no">{parcoursValeurTexte(k, v)}</b></>))}</ul></Group> : null}
      {p.operations.length ? <Group label="Opérations du catalogue"><ul className="grid gap-1 text-sm" data-parcours-operations="">{p.operations.map((o) => ligne(`o:${o.id}`, <><b>{o.afficher ? 'Afficher' : 'Masquer'}</b>{' : '}<span translate="no">{o.label}</span>{o.raison ? <div className="text-xs text-ink2">{o.raison}</div> : null}</>))}</ul></Group> : null}
      {p.fractions.length ? <Group label="Sous-fractions de pressurage à ajouter"><ul className="grid gap-1 text-sm" data-parcours-fractions="">{p.fractions.map((f) => ligne(`f:${f.label}`, <><b translate="no">{f.label}</b>{` (${(FRAC_ROLES.find((r) => r[0] === f.role) || [f.role, f.role])[1]})`}{f.raison ? <div className="text-xs text-ink2">{f.raison}</div> : null}</>))}</ul></Group> : null}
      {p.codification ? <Group label="Codification des lots"><ul className="grid gap-1 text-sm" data-parcours-codification="">{ligne('codif', <><b>{p.codification.label}</b>{` : ${p.codification.stades.length} règle(s) pour les stades encore sans règle (${p.codification.stades.map((s) => (codifStadeDef(s) || { label: s }).label).join(', ')})`}{p.codification.raison ? <div className="text-xs text-ink2">{p.codification.raison}</div> : null}</>)}</ul>
        {coche.codif ? <div className="mt-2 w-56"><Field label="Règles valables à partir du"><DI value={des} onChange={setDes} aria-label="Date d’effet de la codification" /></Field></div> : null}</Group> : null}
      {p.remarques.length ? <Group label="À vérifier"><ul className="list-disc pl-5 text-sm">{p.remarques.map((r, k) => <li key={k}>{r}</li>)}</ul></Group> : null}
      {!Object.keys(p.reponses).length && !p.operations.length && !p.fractions.length && !p.codification ? <Empty>Aucune proposition utilisable : relancez le parcours ou répondez au questionnaire.</Empty> : null}
      {p.refusees.length ? <p className="help">{`${p.refusees.length} proposition(s) écartée(s) (réponse non valable).`}</p> : null}
      <div className="flex flex-wrap gap-2"><Btn onClick={onRetour}>← Retour</Btn><Btn kind="primary" onClick={terminer} disabled={!nb} data-parcours-continuer="">{`Continuer avec ${nb} proposition(s) →`}</Btn></div>
    </div>); }
  if (!courant) return (<div className="grid gap-3" data-parcours="">
    <p>Un œnologue virtuel vous pose quelques séries de questions sur vos vins, vos pratiques de cave et votre organisation, puis propose des réglages à cocher : plus loin que le questionnaire avancé (opérations du catalogue, sous-fractions de pressurage, codification des lots).</p>
    <p className="help">{`Au plus ${IA_PARCOURS_TOURS_MAX} séries de ${IA_PARCOURS_QUESTIONS_MAX} questions ; « J’ai fini » à tout moment. Vos réponses et les réglages actuels de l’application partent vers votre service d’IA (jamais les partenaires, les personnes ni les comptes) : ce qui part vous est montré avant le premier envoi.`}</p>
    <div className="flex flex-wrap items-center gap-2"><Btn onClick={onRetour}>← Retour</Btn><IaBouton usage="configurationParcours" explique size="md" kind="primary" busy={busy} onClick={() => demander([], false)}>Commencer le parcours</IaBouton></div>
  </div>);
  const prog = Math.max(courant.progression || 0, Math.round(((tour - 1) / IA_PARCOURS_TOURS_MAX) * 100));
  return (<div className="grid gap-3" data-parcours="" data-parcours-tour={tour}>
    <div className="parcours-jauge" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={prog} aria-label="Avancement du parcours"><span style={{ width: `${prog}%` }} /></div>
    <div className="text-xs text-ink2">{`Série ${tour} / ${IA_PARCOURS_TOURS_MAX}`}{courant.theme ? <>{' · '}<span>{courant.theme}</span></> : null}</div>
    {courant.questions.map((q) => <ParcoursQuestion key={q.id} q={q} s={saisies[q.id]} set={(x) => setSaisies((S) => ({ ...S, [q.id]: x }))} />)}
    <div className="flex flex-wrap items-center gap-2"><Btn onClick={onRetour} disabled={busy}>← Quitter le parcours</Btn>
      <Btn onClick={() => demander(repondus(), true)} disabled={busy} data-parcours-conclure="">J’ai fini : voir les propositions</Btn>
      <Btn kind="primary" onClick={() => demander(repondus(), tour >= IA_PARCOURS_TOURS_MAX)} disabled={busy} data-parcours-suivant="">{busy ? <Sablier taille={16} /> : null}{tour >= IA_PARCOURS_TOURS_MAX ? 'Voir les propositions' : 'Série suivante →'}</Btn></div>
  </div>);
}
