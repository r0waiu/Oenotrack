/* ============ LIQUEURS : RÉGLAGES, BILAN, FICHE DE FONTE (0.111.0-alpha.1) ============
   Paramètres › Calculs œnologiques : sucres du MCR, titre de la liqueur d'expédition et dose proposée par mention de dosage (réglage commun,
   droit des paramètres) ; Registres › Bilan matière : section « Liqueurs » à part ; fiche de fonte imprimable (recette et quantités, lots
   des ingrédients, signatures) ouverte depuis les listes des liqueurs. Moteur : 16jm. */

function LiqueursReglagesCard() {
  const { db } = useApp(); const act = useActFiche(); const lect = useLectureSeule('params'); const S = liqReglage(db); const [f, setF] = useState(null);
  const enForm = (s) => ({ mcrTeneurGL: String(s.mcrTeneurGL), titreExpGL: String(s.titreExpGL), dosages: Object.fromEntries(EFF_DOSAGES.map((m) => [m.id, String(s.dosages[m.id]).replace('.', ',')])) });
  const origine = () => enForm({ ...LIQ_REGLAGE_DEFAUT, dosages: Object.fromEntries(EFF_DOSAGES.map((m) => [m.id, liqDosageDefaut(m.id)])) });
  const enr = () => { const r = act((d) => liqReglageSet(d, f, null), 'Réglages des liqueurs enregistrés.'); if (r && r.ok) setF(null); };
  const val = (v) => fmt(v, v % 1 ? 1 : 0);
  return (<Sec title="Liqueurs : valeurs proposées"><div className="card space-y-3 p-4" data-liqueurs-reglages="">
    <div className="grid gap-x-6 gap-y-1" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(260px,1fr))' }}>
      {Object.keys(LIQ_REGLAGE_DEFAUT).map((k) => <div key={k} className="flex items-baseline justify-between gap-2 text-sm" data-liq-reglage={k}><span>{LIQ_REGLAGE_LIBELLES[k]}</span><b className="num">{val(S[k])}</b></div>)}
    </div>
    <div><div className="lbl">Dosage proposé au dégorgement selon la mention visée (g/L)</div>
      <div className="grid gap-x-6 gap-y-1" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(200px,1fr))' }}>{EFF_DOSAGES.map((m) => <div key={m.id} className="flex items-baseline justify-between gap-2 text-sm" data-liq-dosage={m.id}><span>{m.label}</span><b className="num">{val(S.dosages[m.id])}</b></div>)}</div></div>
    <p className="help">Valeurs proposées dans les fontes de liqueur d’expédition, l’enrichissement au MCR et le dégorgement (« Mention visée ») ; toujours modifiables à la saisie. Communes à toute l’équipe. Plages des mentions : règlement délégué (UE) 2019/33, à vérifier.</p>
    {!lect ? <div><Btn onClick={() => setF(enForm(S))} data-liqueurs-reglages-modifier="">✎ Modifier</Btn></div> : null}
    {f ? <FormSheet title="Liqueurs : valeurs proposées" sub="Fonte, enrichissement et dégorgement" onClose={() => setF(null)} onSave={enr} saveLabel="Enregistrer">
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(220px,1fr))' }} data-liqueurs-reglages-form="">
        {Object.keys(LIQ_REGLAGE_DEFAUT).map((k) => <Field key={k} label={LIQ_REGLAGE_LIBELLES[k]} champ={k} help={`De ${LIQ_REGLAGE_BORNES[k][0]} à ${LIQ_REGLAGE_BORNES[k][1]} (${LIQ_REGLAGE_DEFAUT[k]} par défaut).`}><NI value={f[k]} onChange={(v) => setF({ ...f, [k]: v })} aria-label={LIQ_REGLAGE_LIBELLES[k]} data-liq-reglage-champ={k} /></Field>)}
      </div>
      <div className="lbl mt-3">Dosage proposé selon la mention (g/L)</div>
      <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(180px,1fr))' }}>
        {EFF_DOSAGES.map((m) => <Field key={m.id} label={m.label} champ={`dosage:${m.id}`} help={liqDosageTexte(m.id)}><NI value={f.dosages[m.id]} onChange={(v) => setF({ ...f, dosages: { ...f.dosages, [m.id]: v } })} aria-label={`Dosage proposé ${m.label}`} disabled={m.id === 'brut_nature'} data-liq-dosage-champ={m.id} /></Field>)}
      </div>
      <div className="mt-3"><Btn size="sm" kind="ghost" onClick={() => setF(origine())} data-liqueurs-reglages-origine="">↺ Valeurs d’origine</Btn></div>
    </FormSheet> : null}
  </div></Sec>);
}

// Registres › Bilan matière : section « Liqueurs » (une colonne par type de liqueur utilisé, puis le total)
function LiqueursBilanSec({ c }) {
  const { db } = useApp(); const B = useMemo(() => liqBilan(db, c), [db, c]);
  const T = LIQ_PTYPES.filter((t) => liqBilanUtile(B.types[t])); if (!T.length) return <Sec title="Liqueurs"><p className="text-sm text-ink2" data-bilan-liqueurs="0">Aucune liqueur pendant cette campagne.</p></Sec>;
  const cols = [...T.map((t) => ({ id: t, label: PREP_TYPES[t] || t, B: B.types[t] })), ...(T.length > 1 ? [{ id: 'total', label: 'Total', B: B.total }] : [])];
  const val = (l, x) => { const v = liqBilanValeur(x, l.id); return l.kg ? `${fmt(v, 1)} kg` : fmtL(v); };
  return (<Sec title="Liqueurs (hors bilan du vin)"><div className="tblwrap"><table className="tbl" data-bilan-liqueurs={T.length}>
    <thead><tr><th>Poste</th>{cols.map((x) => <th key={x.id} className="r">{x.label}</th>)}</tr></thead>
    <tbody>{liqBilanLignes().map((l) => (<tr key={l.id} data-bilan-liqueur-ligne={l.id} style={l.kind === 'total' ? { background: 'var(--surface2)' } : undefined}>
      <td className={cx(l.kind === 'total' || l.kind === 'open' ? 'font-semibold' : '', l.kind === 'info' ? 'pl-5 text-ink2' : '')}>{l.kind === 'plus' ? '+ ' : l.kind === 'minus' ? '− ' : ''}{l.label}</td>
      {cols.map((x) => <td key={x.id} className={cx('r num', l.kind === 'total' && 'font-semibold', l.kind === 'info' && 'text-ink2')}>{val(l, x.B)}</td>)}</tr>))}</tbody></table></div>
    <p className="help mt-2">Les liqueurs ne sont pas du vin en cuve : elles sont comptées ici à part. La liqueur versée au tirage et à l’enrichissement entre dans le bilan du vin (« Préparations ajoutées ») ; celle du dégorgement va dans les flacons. « Vidées, pertes et écarts de mesure » = ce qui manque entre le début, les fontes, les utilisations et le stock de la fin.</p></Sec>);
}

// fiche de fonte imprimable
function FicheFonteRapport({ F, refEl }) {
  const base = F.ptype === 'liqueur_exp' ? (F.base === 'mcr' ? 'Moût concentré rectifié (MCR)' : 'Saccharose') : F.ptype === 'liqueur_chaptal' ? (F.base === 'liqueur_vin' ? 'Liqueur de vin (tables)' : 'Liqueur de moût (tables)') : 'Saccharose';
  const ligne = (l, v) => (v === null || v === undefined || v === '' ? null : <Fragment key={l}><dt>{l}</dt><dd className="num">{v}</dd></Fragment>);
  return (<div ref={refEl} className="report" data-fiche-fonte={F.prepId}>
    <ReportHead title={`Fiche de fonte — ${F.code}`} sub={`${F.type} · ${fmtDate(F.date)}${F.heure ? ` ${F.heure}` : ''} · ${qLabel(F.qualif)}`} />
    <h3>Recette et quantités</h3>
    <dl className="kv" data-fiche-fonte-recette="">
      {ligne('Base sucrée', base)}{ligne('Titre de la liqueur', F.titreGL != null ? `${fmt(F.titreGL, F.titreGL % 1 ? 1 : 0)} g/L` : '')}{ligne('Teneur réelle (tables)', F.teneurGL != null && F.teneurGL !== F.titreGL ? `${fmt(F.teneurGL, 0)} g/L` : '')}
      {ligne('Volume de liqueur préparé', fmtL(F.volL))}{ligne('Sucre (saccharose)', F.sucreKg != null && F.base !== 'mcr' ? `${fmt(F.sucreKg, 2)} kg` : '')}{ligne('MCR', F.mcrL != null && F.mcrL > 0 ? `${fmtL(F.mcrL)}${F.mcrTeneurGL ? ` à ${fmt(F.mcrTeneurGL, 0)} g/L` : ''}` : '')}
      {ligne('Sucres du moût de fonte', F.sMout != null ? `${fmt(F.sMout, 1)} g/L` : '')}{ligne('Hausse de volume du sucre', F.augmentationL != null && F.base !== 'mcr' ? `${fmtL(F.augmentationL)} (${fmt(F.k, 4)} L/kg)` : '')}
      {ligne(F.ptype === 'liqueur_chaptal' && F.base !== 'liqueur_vin' ? 'Moût de fonte prévu' : 'Vin de fonte prévu', F.vinPrevuL != null ? fmtL(F.vinPrevuL) : '')}
      {ligne('Vin ou moût prélevé', F.vin ? `${fmtL(F.vin.volL)} — ${[F.vin.contenant, F.vin.lot].filter(Boolean).join(' · ')}` : '')}
      {ligne('TAV du vin de réserve', F.tavVin != null ? `${fmt(F.tavVin, 2)} % vol` : '')}{ligne('TAV de la liqueur', F.tavLiqueur != null ? `${fmt(F.tavLiqueur, 2)} % vol` : '')}
      {ligne('Masse volumique mesurée', F.densite != null ? `${fmt(F.densite, 4)} g/mL` : '')}{ligne('Cuve de stockage', F.cuve)}
    </dl>
    {(F.alertes || []).length ? <div data-fiche-fonte-alertes={F.alertes.length}><p><b>À vérifier</b></p><ul style={{ paddingLeft: 18 }}>{F.alertes.map((a, i) => <li key={i}>{a}</li>)}</ul></div> : null}
    <h3>Ingrédients et lots</h3>
    {F.ingredients.length ? <table className="tbl" data-fiche-fonte-lots={F.ingredients.length}><thead><tr><th>Ingrédient</th><th className="r">Quantité</th><th>N° de lot</th><th>DDM</th><th>Fournisseur</th></tr></thead>
      <tbody>{F.ingredients.map((x, i) => <tr key={i}><td>{x.produit}</td><td className="r num">{`${fmt(x.qty, x.qty % 1 ? 2 : 0)} ${x.unite}`}</td><td translate="no">{x.numLot || '—'}</td><td>{x.ddm ? fmtDate(x.ddm) : '—'}</td><td>{x.fournisseur || '—'}</td></tr>)}</tbody></table>
      : <p className="muted">Aucun ingrédient enregistré avec un lot.</p>}
    {F.notes ? <p style={{ marginTop: 8 }}>{F.notes}</p> : null}
    <h3>Signatures</h3>
    <table className="tbl" data-fiche-fonte-signatures=""><thead><tr><th>Rôle</th><th>Nom</th><th>Date et heure</th><th>Signature</th></tr></thead>
      <tbody><tr><td>Opérateur</td><td>{F.operateurs || ''}</td><td>{fmtDate(F.date)}{F.heure ? ` ${F.heure}` : ''}</td><td style={{ height: 40 }} /></tr><tr><td>Vérificateur</td><td /><td /><td style={{ height: 40 }} /></tr></tbody></table>
  </div>);
}
function FicheFonteSheet({ prepId, onClose }) {
  const { db, R } = useApp(); const ref = useRef(null); const F = useMemo(() => liqFicheFonte(db, R, prepId), [db, R, prepId]);
  const out = useReportOutput(ref, `fiche-fonte-${slug((F && F.code) || 'liqueur')}`, { orientation: 'portrait' });
  return <Sheet wide title="Fiche de fonte" sub="A4 portrait" onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn>{F ? <BoutonsSortie out={out} /> : null}</>}>
    <div className="overflow-x-auto">{F ? <FicheFonteRapport F={F} refEl={ref} /> : <p className="text-sm text-ink2">Préparation introuvable.</p>}</div></Sheet>;
}
// bouton d'une liste de liqueurs
function FicheFonteBtn({ prepId, onOpen }) { return <Btn size="sm" onClick={(e) => { e.stopPropagation(); onOpen(prepId); }} title="Recette, lots des ingrédients, signatures" data-fiche-fonte-ouvrir={prepId}>🖨 Fiche</Btn>; }
