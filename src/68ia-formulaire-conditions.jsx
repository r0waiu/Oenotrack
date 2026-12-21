/* ============ CHAMPS CONDITIONNELS : ÉDITEUR (0.116.0-alpha.1, audit des opérations OP53) ============
   « Afficher seulement si… » dans le réglage d'un champ (standard non indispensable ou ajouté) : valeur d'un autre champ, couleur, phase,
   revendication ; « toutes les conditions » ou « au moins une ». Moteur : 14d-formulaires-conditions.js. */
function FcValeur({ cible, valeur, onChange, i }) {
  const { db } = useApp(); const al = `Valeur de la condition ${i + 1}`;
  const opts = cible && cible.def ? fcValeursChoix(db, cible.def) : cible && cible.options ? cible.options.map(fcOption) : null;
  if (opts) return <ListeSelect className="inp" value={valeur || ''} onChange={(e) => onChange(e.target.value)} aria-label={al}><option value="">—</option>{opts.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect>;
  return cible && cible.nature === 'nombre' ? <NI value={valeur || ''} onChange={onChange} aria-label={al} /> : <TI value={valeur || ''} onChange={onChange} aria-label={al} />;
}
function FcBascules({ options, valeurs, onChange, label }) {
  const V = valeurs || [];
  return <div className="flex flex-wrap gap-1.5" role="group" aria-label={label}>{options.map(([v, l]) => <button key={v} type="button" className={cx('opr-tog', V.includes(v) && 'on')} aria-pressed={V.includes(v)} data-fc-valeur={v} onClick={() => onChange(V.includes(v) ? V.filter((x) => x !== v) : [...V, v])}>{l}</button>)}</div>;
}
// 0.123.0-alpha.1 : options d'une cible données en [valeur, libellé] (critères d'une fiche de dégustation : rang d'une échelle) ou en texte seul
const fcOption = (o) => (Array.isArray(o) ? o : [o, o]);
// types : types de conditions proposés (fiche de dégustation : valeur d'un autre critère, couleur du vin) ; libelles : noms à la place de FC_TYPES
function FcEditeur({ si, onChange, cibles, cleSoi, types, libelles }) {
  const { db } = useApp(); const C = (si && si.conditions) || []; const mode = (si && si.mode) === 'une' ? 'une' : 'toutes'; const TY = [...FC_TYPES, ['etape', 'Étape de la dégustation']].filter((t) => (types ? types.includes(t[0]) : !FC_TYPES_PLUS.includes(t[0]))).map(([v, l]) => [v, (libelles || {})[v] || l]);
  const cib = (cibles || []).filter((x) => x.cle !== cleSoi);
  const set = (cond, m) => onChange(cond.length ? { mode: m || mode, conditions: cond } : null);
  const setI = (i, p) => set(C.map((c, k) => (k === i ? { ...c, ...p } : c)));
  const ajouter = (type) => { if (!type) return; set([...C, type === 'champ' ? { type, cle: (cib[0] || {}).cle || '', test: (FC_TESTS_NATURE[(cib[0] || {}).nature] || ['rempli'])[0] } : { type, valeurs: [] }]); }; // 0.123.0-alpha.1 : premier test permis pour la nature du champ (une case n'a pas « est rempli »)
  const testsDe = (c) => { const t = cib.find((x) => x.cle === c.cle); return FC_TESTS.filter((x) => (FC_TESTS_NATURE[(t || {}).nature] || ['rempli', 'vide']).includes(x[0])); };
  const listes = { couleur: OP_COULEURS, phase: OP_PHASES, revendication: QUALIFS.filter((q) => !q.masque).map((q) => [q.id, qLabel(q.id)]), etape: DG_ETAPES.map((e) => [e.id, e.court || e.label]) }; // 0.126.0-alpha.1 : étape (fiches de dégustation)
  return (<div className="fc-editeur" style={{ gridColumn: '1 / -1' }} data-fc-editeur={cleSoi}>
    <div className="lbl">Afficher seulement si…</div>
    {C.length > 1 ? <div className="mt-1 flex flex-wrap gap-4" role="radiogroup" aria-label="Combinaison des conditions" data-fc-mode={mode}>
      {[['toutes', 'Toutes les conditions'], ['une', 'Au moins une condition']].map(([v, l]) => <label key={v} className="flex items-center gap-1 text-sm"><input type="radio" name={`fc-mode-${cleSoi}`} checked={mode === v} onChange={() => set(C, v)} />{l}</label>)}</div> : null}
    <div className="mt-2 space-y-2">{C.map((c, i) => (<div key={i} className="flex flex-wrap items-center gap-2" data-fc-condition={i}>
      <span className="text-sm text-ink2">{(TY.find((x) => x[0] === c.type) || ['', ''])[1]}</span>
      {c.type === 'champ' ? <>
        <ListeSelect className="inp" style={{ width: 'auto' }} value={c.cle || ''} onChange={(e) => { const t = cib.find((x) => x.cle === e.target.value); setI(i, { cle: e.target.value, test: (FC_TESTS_NATURE[(t || {}).nature] || ['rempli'])[0], valeur: undefined, valeurs: undefined }); }} aria-label={`Champ de la condition ${i + 1}`}><option value="">—</option>{cib.map((x) => <option key={x.cle} value={x.cle}>{x.label}</option>)}</ListeSelect>
        <ListeSelect className="inp" style={{ width: 'auto' }} value={c.test || 'rempli'} onChange={(e) => setI(i, { test: e.target.value })} aria-label={`Test de la condition ${i + 1}`}>{testsDe(c).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect>
        {['egal', 'different', 'sup', 'inf'].includes(c.test) ? <span className="min-w-0" style={{ maxWidth: 220 }}><FcValeur cible={cib.find((x) => x.cle === c.cle)} valeur={c.valeur} onChange={(v) => setI(i, { valeur: v })} i={i} /></span> : null}
        {c.test === 'parmi' ? (() => { const t = cib.find((x) => x.cle === c.cle) || {}; const o = t.def ? fcValeursChoix(db, t.def) : (t.options || []).map(fcOption); return o.length ? <FcBascules options={o} valeurs={c.valeurs} onChange={(v) => setI(i, { valeurs: v })} label={`Valeurs de la condition ${i + 1}`} /> : <TI value={(c.valeurs || []).join(', ')} onChange={(v) => setI(i, { valeurs: v.split(',').map((x) => x.trim()).filter(Boolean) })} aria-label={`Valeurs de la condition ${i + 1}`} />; })() : null}
      </> : <FcBascules options={listes[c.type] || []} valeurs={c.valeurs} onChange={(v) => setI(i, { valeurs: v })} label={`Valeurs de la condition ${i + 1}`} />}
      <Btn size="sm" kind="ghost" onClick={() => set(C.filter((_, k) => k !== i))} aria-label={`Retirer la condition ${i + 1}`}>✕</Btn>
    </div>))}</div>
    {C.length < FC_MAX ? <div className="mt-2"><ListeSelect className="inp" style={{ width: 'auto' }} value="" onChange={(e) => ajouter(e.target.value)} aria-label="Ajouter une condition" data-fc-ajouter=""><option value="">＋ Ajouter une condition…</option>{TY.filter((t) => t[0] !== 'champ' || cib.length).map(([v, l]) => <option key={v} value={v}>{l}</option>)}</ListeSelect></div> : null}
    <p className="help mt-1" data-fc-texte="">{fcNorm(si) ? <><FcResume si={fcNorm(si)} cibles={cibles} /> <span>Sinon caché et jamais exigé.</span></> : 'Toujours affiché.'}</p>
  </div>);
}
// résumé d'une condition, morceau par morceau (chaque morceau se traduit seul ; les noms et valeurs sont des données)
function FcResume({ si, cibles }) {
  const { db } = useApp(); if (!si || !(si.conditions || []).length) return null;
  const testL = (t) => (FC_TESTS.find((x) => x[0] === t) || [t, t])[1]; const D = (x) => <b translate="no">{x}</b>;
  const val = (t, v) => (t && t.def ? fcValeurLabel(db, t.def, v) : t && t.options ? (t.options.map(fcOption).find((o) => String(o[0]) === String(v)) || [v, v])[1] : v);
  const lab = (L, v) => (L.find((y) => y[0] === v) || [v, v])[1];
  const part = (c) => {
    if (c.type === 'couleur') return <><span>couleur</span> {c.valeurs.map((v, k) => <React.Fragment key={v}>{k ? <span> ou </span> : null}<span>{lab(OP_COULEURS, v)}</span></React.Fragment>)}</>;
    if (c.type === 'phase') return <><span>phase</span> {c.valeurs.map((v, k) => <React.Fragment key={v}>{k ? <span> ou </span> : null}<span>{lab(OP_PHASES, v)}</span></React.Fragment>)}</>;
    if (c.type === 'revendication') return <><span>revendication</span> {D(c.valeurs.map((v) => qLabel(v)).join(', '))}</>;
    if (c.type === 'etape') return <><span>étape</span> {c.valeurs.map((v, k) => <React.Fragment key={v}>{k ? <span> ou </span> : null}<span>{degEtape(v).court || degEtape(v).label}</span></React.Fragment>)}</>; // 0.126.0-alpha.1
    const t = (cibles || []).find((x) => x.cle === c.cle);
    return <>{D(t ? t.label : c.cle)} <span>{testL(c.test)}</span>{c.valeur != null ? <> {D(val(t, c.valeur))}</> : null}{c.valeurs ? <> {D(c.valeurs.map((v) => val(t, v)).join(', '))}</> : null}</>;
  };
  return <span data-fc-resume=""><span>Affiché si</span> {si.conditions.map((c, k) => <React.Fragment key={k}>{k ? <span>{si.mode === 'une' ? ' ou ' : ' et '}</span> : null}{part(c)}</React.Fragment>)}<span>.</span></span>;
}
