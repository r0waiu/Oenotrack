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
