/* ============ CODE DU LOT DANS LES FORMULAIRES (0.41.0-alpha.1) ============
   Encadré « 🏷 Code du lot » : n'apparaît que si une règle de codification est en vigueur pour le stade à la date de l'opération.
   Choix demandés par la règle (marque, cuvée, format…), repris de l'étape précédente ; code proposé mis à jour en direct tant
   qu'il n'a pas été modifié à la main ; « ↺ Code proposé » le rétablit. f.codifAuto : dernier code proposé (null = code imposé). */
function CodifChoixSelects({ db, stade, date, choix, onChange }) {
  const T = codifChoixTables(db, stade, date); if (!T.length) return null;
  return (<div className="flex flex-wrap gap-2" data-codif-choix>
    {T.map((t) => (<label key={t.id} className="text-sm" style={{ minWidth: 150 }}><span className="lbl">{t.nom}</span>
      <SI plain value={(choix || {})[t.id] || ''} onChange={(v) => onChange({ ...(choix || {}), [t.id]: v })} aria-label={t.nom} options={[{ value: '', label: '—' }, ...(t.lignes || []).map((l) => ({ value: l.id, label: `${l.libelle || l.cle}${l.code ? ` (${l.code})` : ''}` }))]} /></label>))}
  </div>);
}
// 0.127.0-alpha.1 (choix validé « un avis discret ») : n° déjà porté par un lot né à une autre étape — accepté, jamais un refus
function CodeAutreEtapeAvis({ db, etape, code, exclure }) {
  const cle = (exclure || []).join('|');
  const A = useMemo(() => (String(code || '').trim() && etape ? codeAutresEtapes(db, etape, code, exclure) : []), [db, etape, code, cle]);
  if (!A.length) return null;
  return (<p className="help" data-code-autre-etape={A.length}>
    <span>Ce numéro est déjà porté par un lot né à une autre étape :</span>{' '}
    {A.slice(0, 4).map((x) => <span key={x.id} className="chip mr-1" data-code-autre-etape-lot={x.etape}><span>{x.nom}</span>{x.date ? <span translate="no">{` · ${fmtDate(x.date)}`}</span> : null}</span>)}
    <span>Il est accepté : deux lots peuvent porter le même numéro quand ils ne sont pas nés à la même étape.</span>
  </p>);
}
// stadeFixe / ctxFixe : code hors opération (habillage, mise en carton)
function CodifCode({ db, Rd, type, f, upd, old, champ = 'code', sansCode, ctxPlus, stadeFixe, ctxFixe }) {
  const stade = stadeFixe || codifStadePourOp(db, type, f); const actif = !!stade && codifActif(db, stade, f.date);
  const ctx = useMemo(() => (!actif ? null : ctxFixe || { ...codifCtxForm(db, Rd, type, f, old), ...(ctxPlus || {}) }), [actif, db, Rd, type, f, old, ctxPlus, ctxFixe]);
  const g = useMemo(() => (ctx ? codifGenerer(db, stade, ctx) : null), [ctx, db, stade]);
  // choix repris de l'étape précédente (marque, cuvée…) quand ils ne sont pas encore faits
  useEffect(() => { if (!actif || old || !ctx || !ctx.parent || !ctx.parent.codif) return; const h = codifChoixHerites(db, stade, f.date, ctx.parent.codif); const k = Object.keys(h).filter((x) => !(f.codifChoix || {})[x]); if (k.length) upd({ codifChoix: { ...(f.codifChoix || {}), ...Object.fromEntries(k.map((x) => [x, h[x]])) } }); }, [actif, ctx && ctx.parent && ctx.parent.code]);
  // 0.62.0-alpha.1 (choix validé « message + mise à jour ») : tant qu'il manque un choix ou une donnée, le code d'Œnotrack reste et l'encadré
  // dit ce qui manque ; le code de la règle le remplace dès que tout est connu
  const M = useMemo(() => (ctx ? codifManques(db, stade, ctx) : []), [ctx, db, stade]); const complet = !M.length;
  const auto = !old && f.codifAuto !== null && (f.codifAuto === undefined || String(f[champ] || '') === String(f.codifAuto || ''));
  useEffect(() => { if (sansCode || !g || !g.ok || !g.code || !auto || !complet || f[champ] === g.code) return; upd({ [champ]: g.code, codifAuto: g.code }); }, [g && g.code, auto, complet]);
  // 0.127.0-alpha.1 : avis quand le n° est déjà porté à une autre étape (lots seulement ; nouveau code d'un lot : son étape de naissance)
  const exAvis = useMemo(() => (champ === 'nouveauCode' ? [f.lotId].filter(Boolean) : codeLotsDeOp(db, old)), [db, old, champ, f.lotId]);
  const etapeAvis = champ === 'nouveauCode' ? codeEtapeLot(db, (db.lots || []).find((l) => l && l.id === f.lotId)) : stade;
  const avis = !sansCode && stade && ((codifStadeDef(stade) || {}).coll || 'lots') === 'lots' ? <CodeAutreEtapeAvis db={db} etape={etapeAvis} code={f[champ]} exclure={exAvis} /> : null;
  if (!actif) { const av = !old && !sansCode ? codifVersionAVenir(db, stade, f.date) : null; // 0.62.0-alpha.1 : règle datée après l'opération
    return <>{avis}{av ? <p className="help rounded-md border border-dashed border-line p-2" data-codif-a-venir={stade}>{`🏷 La règle de codification « ${(codifStadeDef(stade) || {}).label || stade} » s’applique à partir du ${fmtDate(av.des)} : ce lot, daté du ${fmtDate(f.date)}, reçoit le code d’Œnotrack. Pour coder aussi les opérations antérieures, avancez la date d’effet de la règle (Paramètres › Codification des lots).`}</p> : null}</>; }
  const st = codifStadeDef(stade) || {}; const manuel = !sansCode && complet && g && g.ok && g.code && String(f[champ] || '').trim() !== g.code;
  return (<div className="rounded-md border border-line p-2 text-sm grid gap-2" data-codif={stade}>
    <div className="flex flex-wrap items-center gap-2"><b>🏷 Code du lot</b><span className="text-ink2">— règle « {st.label || stade} »</span>
      {g && g.ok && g.code && !sansCode && complet ? <span className="num" translate="no" data-codif-propose>{g.code}</span> : null}
      {manuel ? <><Chip>✎ modifié à la main</Chip><Btn kind="ghost" size="sm" onClick={() => upd({ [champ]: g.code, codifAuto: g.code })}>↺ Code proposé</Btn></> : null}
    </div>
    <CodifChoixSelects db={db} stade={stade} date={f.date} choix={f.codifChoix} onChange={(v) => upd({ codifChoix: v })} />
    {g && !g.ok ? <p className="text-bad" role="alert">{g.msg}</p> : null}
    {!complet && !sansCode ? <p className="text-warn" data-codif-manques="">{codifManquesPhrases(M).map((x, k) => <span key={k}>{x}{' '}</span>)}<span>Le code de la règle remplacera le code proposé dès que ce sera renseigné.</span></p> : null}
    {g && (g.avert || []).length && complet ? <p className="text-warn">{g.avert.join(' ')}</p> : null}
    {sansCode ? <p className="help">Les codes de chaque lot ci-dessous suivent la règle ; chacun reste modifiable.</p> : <p className="help">Le code suit la règle de codification réglée dans Paramètres › Codification des lots ; modifiez-le ici pour ce lot seulement (exception) : la règle n’est pas changée.</p>}
    {avis}
  </div>);
}
// étape : nouveau code proposé quand le lot passe à un stade choisi dans la règle « Vinification »
function CodifEtape({ db, Rd, f, upd, old }) {
  const dec = codifDeclencheurs(db); const actif = codifActif(db, 'vinification', f.date); const prevu = actif && f.newStade && dec.includes(f.newStade);
  useEffect(() => { if (!old && prevu && f.codifAttribuer === undefined) upd({ codifAttribuer: true }); if (!old && !prevu && f.codifAttribuer && !f.nouveauCode) upd({ codifAttribuer: undefined }); }, [prevu]);
  if (!prevu && !f.codifAttribuer && !(old && old.nouveauCode)) return null;
  return (<div className="grid gap-2">
    <Check checked={f.codifAttribuer} onChange={(v) => upd({ codifAttribuer: v })} label="Attribuer un nouveau code au lot (l’ancien reste cherchable)" />
    {f.codifAttribuer ? <><Field label="Nouveau code du lot"><TI value={f.nouveauCode || ''} onChange={(v) => upd({ nouveauCode: v })} aria-label="Nouveau code du lot" /></Field>
      <CodifCode db={db} Rd={Rd} type="etape" f={f} upd={upd} old={old} champ="nouveauCode" /></> : null}
  </div>);
}
