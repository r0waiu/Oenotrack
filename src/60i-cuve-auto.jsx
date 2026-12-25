/* ============ LOTS DE CUVE AUTOMATIQUES — INTERFACE (0.64.0-alpha.1) ============
   Réglage (Paramètres › Codification › Vue d'ensemble), encadré du formulaire d'opération (mélanges qui suivront l'enregistrement),
   message après un marc du carnet de pressoir, pastille de la fiche du lot. Moteur : 16uf-cuve-auto.js. */

function CuveAutoReglage() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const r = cuveAutoReglage(db);
  const [seuil, setSeuil] = useState(String(r.seuil)); useEffect(() => { setSeuil(String(cuveAutoReglage(db).seuil)); }, [db]);
  const regler = (patch, msg) => act((d) => cuveAutoSet(d, patch, uid), msg);
  return (<div className="card grid gap-2 p-3" data-cuve-auto-reglage="">
    <div className="flex flex-wrap items-center gap-2"><span className="codif-pastille" aria-hidden="true">⧉</span><div className="min-w-0 flex-1 font-semibold">Lots de cuve automatiques</div>{r.actif ? <Chip tone="ok">Activé</Chip> : <Chip>Désactivé</Chip>}</div>
    <div data-cuve-auto=""><Check checked={r.actif} disabled={lect} onChange={(v) => regler({ actif: v }, v ? 'Lots de cuve automatiques activés.' : 'Lots de cuve automatiques désactivés.')} label="Réunir aussitôt en un lot de cuve le moût ou le vin versé dans une cuve" /></div>
    <Aide id="cuve-auto-064" resume="Pressurage, entrée de moûts, transfert, soutirage, débourbage ou assemblage vers une cuve déjà remplie : le contenu est réuni en un seul lot de cuve.">
      <p>Un pressurage versé dans une cuve vide crée aussitôt son lot de cuve (la fraction, par exemple 12C, reste sa source tracée).</p>
      <p>Moûts : le code du lot de cuve est gardé tant que la règle « Lots de cuve » donne les mêmes parties (cépages au-dessus du seuil de la règle, millésimes, revendication) ; sinon un nouveau lot de cuve reçoit le rang suivant. Vins : le code du lot majoritaire est gardé si le lot minoritaire ne dépasse pas le seuil ci-dessous et si les parties ne changent pas. Une revendication plus basse déclasse toujours le lot.</p>
      <p>Le mélange suit son opération : corrigée, il est recalculé ; supprimée, il part avec elle. Les fûts et barriques ne sont pas concernés.</p>
    </Aide>
    {r.actif ? <div className="flex flex-wrap items-end gap-2"><div className="w-48"><Field label="Seuil du lot minoritaire (vins, %)"><NI value={seuil} onChange={setSeuil} disabled={lect} aria-label="Seuil du lot minoritaire (vins, %)" data-cuve-auto-seuil="" /></Field></div>
      {!lect && String(seuil) !== String(r.seuil) ? <Btn onClick={() => regler({ seuil }, 'Seuil enregistré.')}>Enregistrer le seuil</Btn> : null}</div> : null}
    {r.actif && !codifActif(db, 'cuve', todayISO()) ? <p className="help" data-cuve-auto-sans-regle="">Aucune règle pour les « Lots de cuve » : les lots réunis reçoivent le code d’Œnotrack (LC…) et un code de moût se garde tel quel.</p> : null}
  </div>);
}
// mélanges qui suivront l'enregistrement (aperçu du formulaire)
function CuveAutoNotice({ ca }) {
  const { db } = useApp(); if (!ca || (!(ca.plans || []).length && !(ca.ignores || []).length)) return null;
  return (<Notice tone="info" title="⧉ Lots de cuve automatiques"><div data-cuve-auto-apercu="">
    <ul className="list-disc pl-5 text-sm">{(ca.plans || []).map((p) => <li key={p.cid} data-cuve-auto-plan={p.mode}>{cuveAutoTexte(db, p)}</li>)}</ul>
    {(ca.ignores || []).length ? <p className="help">{`${ca.ignores.length} mélange(s) non créé(s) : une opération saisie ensuite utilise déjà le contenu de la cuve. Réunissez-la à la main si besoin.`}</p> : null}
  </div></Notice>);
}
// fiche du lot : lot réuni automatiquement
function CuveAutoLotChip({ lotId }) {
  const { db } = useApp(); const l = lotById(db, lotId); const op = l && (db.ops || []).find((o) => o && o.id === l.opId);
  if (!op || !op.cuveAuto) return null; const ori = cuveAutoOrigine(db, op); const m = op.cuveAuto.mode;
  return (<p className="mb-2 text-sm" data-lot-cuve-auto={m}><Chip tone="info">⧉ Lot de cuve réuni automatiquement</Chip>{' '}
    <span className="text-ink2">{`${ori ? `Par « ${opNom(ori)} » du ${fmtDate(ori.date)}. ` : ''}${m === 'garde' ? 'Code gardé : même lot de cuve qu’avant le versement.' : m === 'cuve' ? 'Lot de cuve créé au pressurage.' : 'Nouveau lot de cuve (composition changée).'}`}</span></p>);
}

/* ---------- 0.70.0-alpha.1 : réunion en un seul lot au versement (choix validés « réunir par défaut », « sous-lot en option ») ----------
   Encadré des formulaires qui versent dans une cuve (transfert, soutirage, débourbage, entrée de moûts, assemblage, carnet de pressoir) :
   une ligne par cuve où le mélange peut être réuni (case cochée par défaut pour une saisie nouvelle) ou un sous-lot créé (case décochée),
   n° proposé par la règle « Lots de cuve », modifiable pour ce lot seulement. Moteur : 16ug-reunion-cuve.js. */
function ReunionCuveBox({ cands, choix, onChange, lecture }) {
  const { db } = useApp(); const RU = getR(db); if (!cands || !cands.length) return null; const C = choix || {};
  const set = (cid, patch) => onChange({ ...C, [cid]: { ...(C[cid] || {}), ...patch } });
  return (<div className="card grid gap-3 p-3" data-reunion-cuve="" data-champ="reunion">
    <div className="flex flex-wrap items-center gap-2"><span className="codif-pastille" aria-hidden="true">⧉</span><div className="min-w-0 flex-1 font-semibold">Lot obtenu en destination</div></div>
    {cands.map((c) => { const nom = contName(db, c.cid); const e = C[c.cid]; const coche = e && typeof e.reunir === 'boolean' ? e.reunir : c.voulu; const code = e && e.code !== undefined ? e.code : c.codeSaisi;
      return (<div key={c.cid} className="grid gap-1 rounded-md border border-line p-2" data-reunion-cand={c.cid} data-reunion-mode={c.mode} data-reunion-coche={coche ? '1' : '0'}>
        <div className="text-sm font-semibold" translate="no">{nom}</div>
        <Check checked={coche} disabled={lecture} onChange={(v) => set(c.cid, { reunir: v })} label={c.mode === 'sous_lot' ? 'Créer un sous-lot (nouveau n°)' : c.mode === 'cuve' ? 'Créer aussitôt le lot de cuve' : 'Réunir en un seul lot'} />
        <div className="help">{reunionTexte(db, c)}</div>
        {(() => { const D = coche ? reunionDifferences(db, RU, c) : []; return D.length ? <div className="cuve-diff" role="alert" data-reunion-differences={D.length}><b>⚠ Vins différents</b>{D.map((x) => <div key={x}>{x}</div>)}</div> : null; })()}{/* 0.198.0-alpha.1 (audit E-C1) */}
        {coche ? <div className="w-64 max-w-full"><Field label="N° du lot"><TI value={code || ''} placeholder={c.code} disabled={lecture} onChange={(v) => set(c.cid, { reunir: true, code: v })} aria-label="N° du lot" data-reunion-code={c.cid} /></Field></div> : null}
      </div>); })}
    <p className="help">N° proposé par la règle « Lots de cuve » (Paramètres › Codification), modifiable pour ce lot seulement. Décochez pour garder les lots séparés dans la cuve.</p>
  </div>);
}
// carnet de pressoir : aperçu des cuves où les fractions rejoignent un autre lot
function MarcReunion({ f, id, lecture, onChange }) {
  const { db } = useApp();
  const cle = JSON.stringify([f.date, f.code, f.reunion, f.reunionCuves, f.qualifId, f.couleur, (f.charges || []).map((c) => [c.apportId, c.kg]), Object.keys(f.frac || {}).map((k) => [k, (f.frac[k] || {}).volL, (f.frac[k] || {}).contenantId, (f.frac[k] || {}).code])]);
  const [cle2, setCle2] = useState(cle); useEffect(() => { const t = setTimeout(() => setCle2(cle), 300); return () => clearTimeout(t); }, [cle]);
  const cands = useMemo(() => { const r = marcSpec(db, f, id ? db.ops.find((x) => x.id === id) : null); return r.ok ? reunionApercu(db, r.spec, id) : []; }, [cle2, db]); // eslint-disable-line react-hooks/exhaustive-deps
  return <ReunionCuveBox cands={cands} choix={f.reunionCuves} onChange={onChange} lecture={lecture} />;
}
