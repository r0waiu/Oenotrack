/* ============ LIES ET BOURBES : INTERFACE (0.170.0-alpha.1) ============
   – DepotDevenir : devenir d'un dépôt (perte, cuve à lies, envoi direct en distillerie), commun aux pertes (41), au carnet de pressoir (60b)
     et au dégorgement (52) ; DistEnvoiChamps : destinataire, document, n°, TAV ;
   – FiltrBourbesCorps : formulaire « Filtration des bourbes » (52) ;
   – EnvoiDistillerieSheet : une ou plusieurs cuves à lies envoyées en une saisie ; BonDistillerieSheet : bon imprimable, détail par lot ;
   – LiesCuveBloc (fiche d'un contenant), LiesLotBloc (fiche d'un lot de lies), DistBonMenuItem (journal). */

const DEPOT_ENVOI = '@envoi';
function DistEnvoiChamps({ db, value, onChange, champ, lecture, n }) {
  const e = value || {}; const set = (patch) => onChange({ ...e, ...patch }); const options = useMemo(() => distDestinataires(db), [db]); const s = n ? ` ${n}` : '';
  return (
    <div className="grid gap-2" data-dist-champs={champ}>
      <Field label="Distillerie destinataire" champ={`${champ}.envoiDist.destinataire`}><ComboLibre value={e.destinataire || ''} onChange={(v) => set({ destinataire: v })} options={options} disabled={lecture} placeholder="Partenaire ou nom" aria-label={`Distillerie destinataire${s}`} /></Field>
      <G n={3}><Field label="Document"><SI plain value={e.document || ''} onChange={(v) => set({ document: v })} options={[{ value: '', label: '—' }, ...DIST_DOCUMENTS.map((x) => ({ value: x, label: x }))]} disabled={lecture} aria-label={`Document d’accompagnement${s}`} /></Field>
        <Field label="N° du document"><TI value={e.ref || ''} onChange={(v) => set({ ref: v })} disabled={lecture} aria-label={`N° du document${s}`} /></Field>
        <Field label="TAV (% vol.)" champ={`${champ}.envoiDist.tav`}><NI value={e.tav === undefined || e.tav === null ? '' : String(e.tav).replace('.', ',')} onChange={(v) => set({ tav: v })} disabled={lecture} placeholder="facultatif" aria-label={`TAV du dépôt${s}`} /></Field></G>
    </div>
  );
}
// value : { recupId } | { envoiDist } | {} ; recup : { Rd, aussi, sauf } (contenants proposés, 41-forms)
function DepotDevenir({ db, value, onChange, champ, recup, lecture, label, vide, n, ...p }) {
  const v = value || {}; const sel = v.recupId ? v.recupId : v.envoiDist ? DEPOT_ENVOI : '';
  const choisir = (x) => onChange(x === DEPOT_ENVOI ? { envoiDist: v.envoiDist || distEnvoiVide(db) } : x ? { recupId: x } : {});
  const O = pertesRecupOptions(db, recup, v.recupId); const cuves = O.slice(1); const Rl = (recup || {}).Rd; const ch = v.recupId && Rl ? liesChoixDemandes(db, Rl, Rl.upTo || todayISO(), v.recupId, v.recupChoix) : null; // 0.196.0-alpha.1
  return (
    <div className="grid gap-2" data-depot-devenir={sel === DEPOT_ENVOI ? 'envoi' : sel ? 'cuve' : 'perte'}>
      <div className="min-w-0" data-champ={`${champ}.recupId`}><ListeSelect className="inp" value={sel} onChange={(e) => choisir(e.target.value)} disabled={lecture} aria-label={label} {...p}>
        <option value="">{vide || O[0].label}</option><option value={DEPOT_ENVOI}>Envoyer directement en distillerie</option>
        {cuves.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}</ListeSelect></div>
      {ch && !lecture ? <div className="grid gap-1" data-lies-choix={ch.manques.length}><CodifChoixSelects db={db} stade="lies" date={Rl.upTo || todayISO()} choix={v.recupChoix} onChange={(c) => onChange({ recupId: v.recupId, recupChoix: c })} />
        <p className="help">{ch.manques.length ? 'Choix demandés par la règle « Lots de lies » : sans eux, le lot reçoit le code d’Œnotrack.' : 'Le nouveau lot de lies suit la règle de codification.'}</p></div> : null}
      {sel === DEPOT_ENVOI ? <DistEnvoiChamps db={db} value={v.envoiDist} onChange={(e) => onChange({ envoiDist: e })} champ={champ} lecture={lecture} n={n} /> : null}
    </div>
  );
}
// bourbes d'un marc (carnet de pressoir)
function MarcBourbesDevenir({ f, setF, lecture }) {
  const { db } = useApp(); const Rd = useMemo(() => getR(db, isoOK(f.date) ? f.date : undefined), [db, f.date]);
  if (!(num(f.bourbesL) > 0)) return null;
  return (<Group label="Devenir des bourbes" help="Une cuve à lies ou un envoi direct gardent l’origine des bourbes. Sans choix, elles restent notées au carnet sans entrer en cave. Ne les ressaisissez pas en perte au débourbage de ces moûts.">
    <div data-marc-bourbes=""><DepotDevenir db={db} value={f.bourbesRecup} onChange={(v) => setF((x) => ({ ...x, bourbesRecup: v }))} champ="bourbes" recup={{ Rd, aussi: [], sauf: Object.values(f.frac || {}).filter((x) => num(x.volL) > 0).map((x) => x.contenantId) }} lecture={lecture} label="Devenir des bourbes" vide="Notées au carnet seulement" data-marc-bourbes-choix="" /></div></Group>);
}
// débourbage d'une fraction dont les bourbes ont déjà un devenir au carnet de pressoir : rappel, jamais un refus
function BourbesDejaNotice({ Rd, f }) {
  const { db } = useApp(); if (!(sum(f.pertes || [], (x) => (x.typeId === 'bourbes' ? num(x.volL) : 0)) > 0)) return null; const m = bourbesDejaRecup(db, Rd, f.portionId); if (!m) return null;
  return <div data-bourbes-deja={m.id}><Notice tone="warn" title="Bourbes déjà comptées">{`Les bourbes du marc n° ${(m.marc || {}).num || '?'} (${fmtL(m.marc.bourbesL)}) ont déjà été gardées ou envoyées depuis le carnet de pressoir : ne les comptez pas une seconde fois ici.`}</Notice></div>;
}
// dépôt d'un dégorgement
function DegDepot({ db, Rd, f, upd, lecture }) {
  const d = f.depot || {}; const set = (patch) => upd({ depot: { ...d, ...patch } }); const [ouvert, setOuvert] = useState(num(d.volL) > 0 || !!d.recupId || !!d.envoiDist);
  return (
    <details className="cp-replies" open={ouvert} onToggle={(e) => setOuvert(e.currentTarget.open)} data-deg-depot={num(d.volL) > 0 ? '1' : '0'}>
      <summary>Dépôt récupéré (facultatif)</summary>
      <div className="mt-2 grid gap-2">
        <Field label="Volume du dépôt (hL)" champ="depot.volL" help="Vin et lies sortis des flacons au dégorgement. Sans volume ni choix, rien n’est compté."><VI value={d.volL || ''} onChange={(v) => set({ volL: v })} disabled={lecture} aria-label="Volume du dépôt (hL)" data-deg-depot-vol="" /></Field>
        <DepotDevenir db={db} value={d} onChange={(v) => upd({ depot: { volL: d.volL || '', ...v } })} champ="depot" recup={{ Rd, aussi: [], sauf: [] }} lecture={lecture} label="Devenir du dépôt" data-deg-depot-choix="" />
      </div>
    </details>
  );
}

/* ---------- filtration des bourbes ---------- */
function FiltrBourbesCorps({ db, Rd, f, upd, old, type, lignesProps, lecture, volDans }) {
  const S = Array.isArray(f.sources) ? f.sources : []; const tot = sum(S, (s) => num(s.volL)); const pertes = sum(f.pertes || [], (x) => num(x.volL)); const jus = Math.max(0, tot - pertes);
  const src = S.map((s) => (Rd.portions[s.portionId] || {}).contenantId).filter(Boolean); const q = !src.length ? '' : minQualif(S.map((s) => (Rd.portions[s.portionId] ? (Rd.lots[Rd.portions[s.portionId].lotId] || {}).qualif : '')).filter(Boolean));
  return (<div className="grid gap-4" data-filtr-bourbes="">
    <CF k="date" label="Date"><DI value={f.date} onChange={(v) => upd({ date: v })} /></CF>
    {!liesCuves(db, Rd).length && !old ? <Notice tone="warn">Aucune cuve ne contient de lies ou de bourbes à cette date. Récupérez-les d’abord : pertes d’un débourbage ou d’un soutirage, bourbes d’un marc, dépôt d’un dégorgement.</Notice> : null}
    <SourcesEditor db={db} Rd={Rd} sources={S} onChange={(v) => upd({ sources: v })} label="Cuves à lies filtrées" filter={(p) => lotEstLies(Rd.lots[p.lotId])} />
    <CF k="pertes" group label="Reste après filtration (lies épaissies, pertes)" help={`Jus clair obtenu : ${fmtL(jus)}`}><PertesEditor db={db} pertes={f.pertes} onChange={(v) => upd({ pertes: v })} defaultType="bourbes" recup={{ Rd, aussi: src, sauf: [f.destId] }} /></CF>
    <CF k="destId" label="Cuve de moût qui reçoit le jus clair" help={f.destId && jus > 0 ? <NiveauAttendu contId={f.destId} volL={volDans(f.destId) + jus} /> : 'Le jus rejoint le moût déjà en cuve : leurs lots sont réunis, l’origine est gardée.'}><SI value={f.destId} onChange={(v) => upd({ destId: v })} placeholder="Destination…" options={contOptions(db).filter((o) => o.value === f.destId || !src.includes(o.value))} /></CF>
    {q ? <p className="help" data-filtr-qualif="">Revendication du jus : <b>{qLabel(q)}</b> (la plus basse des lots d’origine).</p> : null}
    <G n={3}><CF k="code" label="Code du lot de jus"><TI value={f.code} onChange={(v) => upd({ code: v })} /></CF><CF k="designation" label="Désignation"><TI value={f.designation} onChange={(v) => upd({ designation: v })} /></CF><CF k="millesime" label="Millésime"><TI value={f.millesime} onChange={(v) => upd({ millesime: v })} placeholder="2026 ou non millésimé" /></CF></G>
    <CodifCode db={db} Rd={Rd} type={type} f={f} upd={upd} old={old} />
    <CF k="equipementIds" label="Équipements utilisés" bare compte={(f.equipementIds || []).length}><Eq db={db} catId={FILTR_BOURBES} date={f.date} value={f.equipementIds} onChange={(v) => upd({ equipementIds: v })} /></CF>
    <CF k="lignes" group label="Adjuvants de filtration (facultatif)" replieTel={(f.lignes || []).filter((l) => l.produitId).length}><LignesEditor {...lignesProps} qualif={q} vol={jus} cats={['oeno', 'aux']} /></CF>
  </div>);
}

/* ---------- envoi en distillerie ---------- */
// 0.196.0-alpha.1 : TAV demandé à un échantillon codé (le bon reprend le résultat dès qu'il est saisi)
function DistTavEch({ lotId, contId, date, tav }) {
  const { db, uid, secu } = useApp(); const [ouvert, setOuvert] = useState(false); if (!lotId || hasNum(tav) || !moduleActif(db, 'analyses') || (secu && niveauModule(db, uid, 'analyses') !== 'ecriture')) return null; const e = distEchAttente(db, lotId);
  return <div className="mt-1 text-sm" data-dist-ech={e ? 'attente' : 'demander'}>{e ? <span><span>Échantillon en attente :</span> <b translate="no">{e.code}</b></span> : <Btn size="sm" kind="ghost" onClick={() => setOuvert(true)} data-dist-ech-demander="">🏷 Demander à un échantillon</Btn>}
    {ouvert ? <EchantillonForm preset={{ date, lignes: [{ contenantId: contId, lotId }] }} onClose={() => setOuvert(false)} /> : null}
    {e ? <p className="help">Le bon reprendra le TAV dès que le résultat sera saisi.</p> : null}</div>;
}
function EnvoiDistillerieSheet({ preset, onClose }) {
  const { db, defaultDate, moi, openBon } = useApp(); const act = useActFiche(); const P = preset || {}; const [initial] = useState(() => distEnvoiForm(db, getR(db, defaultDate), P.contIds, defaultDate));
  const [f, set, setF] = useDraft({ ...initial, operateurs: moi ? [moi] : [] }); const Rd = useMemo(() => getR(db, isoOK(f.date) ? f.date : undefined), [db, f.date]);
  const C = useMemo(() => liesCuves(db, Rd), [db, Rd]); const options = useMemo(() => distDestinataires(db), [db]); const ligne = (cid) => f.lignes.findIndex((x) => x.contenantId === cid);
  const cocher = (c) => setF((x) => { const i = x.lignes.findIndex((l) => l.contenantId === c.contenantId); if (i >= 0) return { ...x, lignes: x.lignes.filter((_, k) => k !== i) }; const n = distEnvoiForm(db, Rd, [c.contenantId], x.date).lignes; return { ...x, lignes: [...x.lignes, ...n] }; });
  const maj = (i, patch) => setF((x) => ({ ...x, lignes: x.lignes.map((l, k) => (k === i ? { ...l, ...patch } : l)) }));
  const L = [...C, ...f.lignes.filter((l) => !C.some((c) => c.contenantId === l.contenantId)).map((l) => ({ contenantId: l.contenantId, nom: lieContNom(db, l.contenantId), code: '', volL: 0, origines: [], absent: true }))];
  const tot = sum(f.lignes, (l) => num(l.volL));
  const save = () => { let cle = ''; const r = act((d) => { const x = distEnvoyer(d, f); if (x.ok) cle = x.gid ? `g:${x.gid}` : `o:${x.ids[0]}`; return x; }, f.lignes.length > 1 ? `${f.lignes.length} cuves envoyées en distillerie.` : 'Lies envoyées en distillerie.'); if (r && r.ok) { onClose(); if (openBon) openBon(cle); } };
  return (
    <FormSheet wide title="Envoyer en distillerie" sub="Le volume sort de la cave ; un bon imprimable reprend le détail par lot" onClose={onClose} onSave={save} saveLabel={`✓ Envoyer (${f.lignes.length})`}>
      <div className="grid gap-3" data-envoi-dist={f.lignes.length}>
        <G><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field>
          <Field label="Distillerie destinataire" champ="destinataire" help="Vos partenaires et les destinataires déjà saisis ; le dernier utilisé est proposé."><ComboLibre value={f.destinataire} onChange={(v) => set('destinataire', v)} options={options} placeholder="Partenaire ou nom" aria-label="Distillerie destinataire" /></Field></G>
        <G n={3}><Field label="Document d’accompagnement"><SI plain value={f.document} onChange={(v) => set('document', v)} options={DIST_DOCUMENTS.map((x) => ({ value: x, label: x }))} aria-label="Document d’accompagnement" /></Field>
          <Field label="N° du document"><TI value={f.ref} onChange={(v) => set('ref', v)} aria-label="N° du document" /></Field>
          <Field label="Transporteur"><TI value={f.transporteur} onChange={(v) => set('transporteur', v)} aria-label="Transporteur" placeholder="facultatif" /></Field></G>
        <Group label="Cuves à lies"><div className="grid gap-2" data-champ="lignes">{L.length ? L.map((c) => { const i = ligne(c.contenantId); const l = i >= 0 ? f.lignes[i] : null; return (
          <div key={c.contenantId} className="card grid gap-2" style={{ padding: 10 }} data-envoi-cuve={c.contenantId} data-champ={i >= 0 ? `lignes.${i}.contenantId` : undefined}>
            <label className="flex min-w-0 items-center gap-2 font-semibold"><input type="checkbox" checked={!!l} onChange={() => cocher(c)} data-envoi-cuve-choix={c.contenantId} /><span className="min-w-0" translate="no">{c.nom}{c.code ? ` · ${c.code}` : ''}</span></label>
            <div className="text-sm text-ink2">{c.absent ? 'Pas de lies dans cette cuve à cette date.' : <><span className="num">{fmtL(c.volL)}</span>{c.origines.length ? <> · <span>Origine :</span> <span translate="no">{c.origines.slice(0, 4).map((o) => o.code).join(', ')}{c.origines.length > 4 ? '…' : ''}</span></> : null}</>}</div>
            {l ? <G n={3}><Field label="Volume envoyé (hL)" champ={`lignes.${i}.volL`}><VI value={l.volL} onChange={(v) => maj(i, { volL: v })} aria-label={`Volume envoyé — ${c.nom}`} data-envoi-vol-cuve={c.contenantId} /></Field>
              <Field label="TAV (% vol.)" champ={`lignes.${i}.tav`}><NI value={l.tav} onChange={(v) => maj(i, { tav: v })} placeholder="facultatif" aria-label={`TAV — ${c.nom}`} /><DistTavEch lotId={(C.find((x) => x.contenantId === c.contenantId) || {}).lotId} contId={c.contenantId} date={f.date} tav={l.tav} /></Field>
              <Field label="Nature du produit"><SI plain value={l.nature} onChange={(v) => maj(i, { nature: v })} options={['Lies', 'Bourbes'].map((x) => ({ value: x, label: x }))} aria-label={`Nature du produit — ${c.nom}`} /></Field></G> : null}
          </div>); }) : <Empty>Aucune cuve ne contient de lies ou de bourbes à cette date.</Empty>}</div></Group>
        <p className="text-sm" data-envoi-total="">{`Total envoyé : ${fmtL(tot)}`}</p>
        <OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} />
        <Field label="Notes"><TI value={f.notes} onChange={(v) => set('notes', v)} placeholder="Observations (facultatif)" /></Field>
      </div>
    </FormSheet>
  );
}

/* ---------- bon imprimable ---------- */
function BonDistillerieRapport({ B, refEl }) {
  const { db } = useApp(); const ligne = (l, v, data) => (v ? <Fragment key={l}><dt>{l}</dt><dd translate={data ? 'no' : undefined}>{v}</dd></Fragment> : null); const e = db.entreprise || {};
  return (<div ref={refEl} className="report" data-bon-dist={B.cle}>
    <ReportHead title="Bon d’envoi en distillerie" sub={`${fmtDate(B.date)}${B.heure ? ` ${B.heure}` : ''}`} />
    <dl className="kv" data-bon-entete="">
      {ligne('Expéditeur', [e.nom, e.adresse].filter(Boolean).join(' — '), true)}{ligne('Destinataire', B.destinataire, true)}{ligne('Document', B.document)}{ligne('N° du document', B.ref, true)}{ligne('Transporteur', B.transporteur, true)}{ligne('Envoi direct depuis', B.origine)}{ligne('Opérateur(s)', B.operateurs, true)}
    </dl>
    <h3>Produits envoyés</h3>
    <table className="tbl" data-bon-lignes={B.lignes.length}><thead><tr><th>N° de lot</th><th>Cuve</th><th>Nature</th><th>Revendication</th><th className="r">Volume (hL)</th><th className="r">TAV (% vol.)</th><th className="r">Alcool pur (hL)</th></tr></thead>
      <tbody>{B.lignes.map((x, i) => <tr key={i}><td translate="no"><b>{x.lot || '—'}</b></td><td translate="no">{x.cuve || '—'}</td><td>{x.nature}</td><td>{x.qualif ? qLabel(x.qualif) : '—'}</td><td className="r num">{fmt(x.volL / 100, 2)}</td><td className="r num">{x.tav === null ? '—' : fmt(x.tav, 1)}{x.tavAnalyse ? ' *' : ''}</td><td className="r num">{x.apHL === null ? '—' : fmt(x.apHL, 3)}</td></tr>)}
        <tr><td colSpan={4}><b>Total</b></td><td className="r num"><b data-bon-total="">{fmt(B.totalL / 100, 2)}</b></td><td /><td className="r num"><b>{B.apTotalHL === null ? '—' : fmt(B.apTotalHL, 3)}</b></td></tr></tbody></table>
    {B.lignes.some((x) => x.origines.length || x.cepages || x.crus) ? <><h3>Origine de chaque lot</h3>
      <table className="tbl" data-bon-origines=""><thead><tr><th>N° de lot</th><th>Lots d’origine</th><th>Cépages</th><th>Crus</th></tr></thead>
        <tbody>{B.lignes.map((x, i) => <tr key={i}><td translate="no"><b>{x.lot || '—'}</b></td><td translate="no">{x.origines.length ? x.origines.map((o) => `${o.code} (${fmt(o.volL / 100, 2)} hL)`).join(', ') : '—'}</td><td translate="no">{x.cepages || '—'}</td><td translate="no">{x.crus || '—'}</td></tr>)}</tbody></table></> : null}
    {B.lignes.some((x) => x.tavAnalyse) ? <p className="muted" style={{ marginTop: 8 }}>* TAV repris de l’analyse du lot.</p> : null}
    {B.lignes.some((x) => (x.analyses || []).length) ? <><h3>Analyses des lots envoyés</h3>
      <table className="tbl" data-bon-analyses=""><thead><tr><th>N° de lot</th><th>Analyse</th><th className="r">Valeur</th><th>Date</th></tr></thead>
        <tbody>{B.lignes.flatMap((x, i) => (x.analyses || []).map((a) => <tr key={`${i}-${a.id}`}><td translate="no"><b>{x.lot || '—'}</b></td><td>{a.nom}</td><td className="r num">{fmt(a.valeur, a.dec)} <span translate="no">{a.unite}</span></td><td>{fmtDate(a.date)}</td></tr>))}</tbody></table></> : null}
    {(B.marcs || []).length ? <p style={{ marginTop: 8 }} data-bon-marcs={B.marcs.length}><b>Marcs de raisin</b>{' : '}<span>{B.marcs.map((x) => marcsKgTexte(x.m)).join(' + ')}</span></p> : null}{/* 0.199.0-alpha.1 */}
    {B.notes ? <p style={{ marginTop: 8 }} translate="no">{B.notes}</p> : null}
    {B.direct ? <p className="muted" style={{ marginTop: 8 }}>Envoi direct, sans passage par une cuve à lies : compté en sortie définitive dans la DRM, classement à vérifier auprès du service des douanes.</p> : null}
    <h3>Signatures</h3>
    <table className="tbl" data-bon-signatures=""><thead><tr><th>Rôle</th><th>Nom</th><th>Date et heure</th><th>Signature</th></tr></thead><tbody>{['Expéditeur', 'Transporteur', 'Destinataire'].map((r) => <tr key={r}><td>{r}</td><td /><td /><td style={{ height: 40 }} /></tr>)}</tbody></table>
  </div>);
}
function BonDistillerieSheet({ cle, onClose }) {
  const { db, openTitre, toast } = useApp(); const ref = useRef(null); const B = useMemo(() => distBon(db, getR(db), cle), [db, cle]); const T = B && docExpActif(db, 'titresMouvement') ? distBonTitre(db, B) : null; const mvv = B && distBonType(B) === 'mvv';
  const titre = () => { if (T) { onClose(); openTitre({ id: T.id }); return; } const r = distBonTitrePreset(db, getR(db), cle); if (!r.ok) { toast(r.msg, 'bad'); return; } onClose(); openTitre({ preset: r.titre }); }; // 0.196.0-alpha.1
  const out = useReportOutput(ref, `bon-distillerie-${slug((B && (B.ref || B.date)) || 'envoi')}`, { orientation: 'paysage' });
  return <Sheet wide title="Bon d’envoi en distillerie" sub="A4 paysage" onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn>{B && docExpActif(db, 'titresMouvement') ? <Btn onClick={titre} data-bon-titre={T ? T.id : 'nouveau'}>{T ? `🚚 Titre de mouvement ${T.numero}` : mvv ? '🚚 Préparer le MVV 🧪' : '🚚 Préparer le DAE 🧪'}</Btn> : null}{B ? <BoutonsSortie out={out} /> : null}</>}><div className="overflow-x-auto">{B ? <BonDistillerieRapport B={B} refEl={ref} /> : <p className="text-sm text-ink2">Envoi introuvable.</p>}</div></Sheet>;
}
// journal des opérations, menu « ⋯ »
function DistBonMenuItem({ op, fermer }) {
  const { openBon } = useApp(); if (!distEstEnvoi(op) && !liesEnvoisDirects(op).length) return null;
  return <MenuItem ic="🖨" onClick={() => { fermer(); openBon(distBonCle(op)); }} data-dist-bon-menu={op.id}>Bon d’envoi en distillerie</MenuItem>;
}

/* ---------- fiches ---------- */
function LiesActions({ contId, portionId, volL }) {
  const { db, camp, openEnvoiDist, openOp, uid, secu } = useApp(); if (camp.figee || (secu && niveauModule(db, uid, 'ops') !== 'ecriture')) return null; const op = opDef(db, FILTR_BOURBES);
  return (<div className="no-print flex flex-wrap gap-2"><Btn kind="primary" onClick={() => openEnvoiDist({ contIds: [contId] })} data-lies-envoyer={contId}>⚗ Envoyer en distillerie</Btn>
    {op && !op.masque ? <Btn onClick={() => openOp(FILTR_BOURBES, { sources: [{ portionId, volL: String(r2(volL)) }] })} data-lies-filtrer={contId}>Filtrer les bourbes</Btn> : null}</div>);
}
function LiesCuveBloc({ contId }) {
  const { db, R } = useApp(); const c = liesCuveDe(db, R, contId); if (!c) return null;
  return (<div className="card mb-5 grid gap-2" style={{ padding: 12 }} data-lies-cuve={contId}><div className="font-semibold">{`Cuve à lies : ${fmtL(c.volL)}`}</div>
    <div className="text-sm text-ink2"><span>Lots d’origine :</span> {c.origines.length ? c.origines.map((o, i) => <span key={o.lotId}>{i ? ' · ' : ''}<LotLink id={o.lotId} /> <span className="num">{fmtL(o.volL)}</span></span>) : '—'}</div><LiesActions contId={contId} portionId={c.portionId} volL={c.volL} /></div>);
}
function LiesLotBloc({ lotId }) {
  const { db, R, openBon } = useApp(); const l = R.lots[lotId]; if (!lotEstLies(l)) return null;
  const C = liesCuves(db, R).filter((x) => x.lotId === lotId); const A = ((R.liesApports || {})[lotId] || []); const parOp = []; A.forEach((a) => { let x = parOp.find((y) => y.opId === a.opId); if (!x) { const r = db.ops.find((o) => o.id === a.opId); x = { opId: a.opId, date: a.date, origine: r ? lieOrigine(db, r) : null, volL: 0, lots: [] }; parOp.push(x); } x.volL += a.volL; if (!x.lots.includes(a.lotId)) x.lots.push(a.lotId); });
  const E = db.ops.filter((o) => distEstEnvoi(o) && ((R.pinfo || {})[o.portionId] || {}).lotId === lotId).sort(byDate);
  const J = childrenOf(db, lotId).filter((x) => x.type !== 'cuvee_tirage');
  return (<Sec title="Lies et bourbes : origine et devenir" className="mb-5"><div className="grid gap-3" data-lies-lot={lotId}>
    <Tbl perso={false} rows={parOp} empty="Aucun apport enregistré." cols={[{ h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Récupérées par', r: (x) => (x.origine ? <span>{opNom(x.origine)}{x.origine.marc && x.origine.marc.num ? ` n° ${x.origine.marc.num}` : ''}</span> : '—') }, { h: 'Lots d’origine', r: (x) => <span className="flex flex-wrap gap-1">{x.lots.map((id) => <LotLink key={id} id={id} />)}</span> }, { h: 'Volume', cls: 'r', r: (x) => <span className="num">{fmtL(x.volL)}</span> }]} />
    {J.length ? <div className="text-sm" data-lies-jus={J.length}><span>Jus filtré :</span> {J.map((x, i) => <span key={x.id}>{i ? ' · ' : ''}<LotLink id={x.id} /></span>)}</div> : null}
    {E.length ? <div className="grid gap-1 text-sm" data-lies-envois={E.length}>{E.map((o) => <div key={o.id} className="flex flex-wrap items-center gap-2"><span>{fmtDate(o.date)}</span><span className="num">{fmtL(o.volL)}</span><span translate="no">{o.destinataire || ''}{o.ref ? ` · ${o.ref}` : ''}</span><Btn size="sm" onClick={() => openBon(distBonCle(o))} data-lies-bon={o.id}>🖨 Bon</Btn></div>)}</div> : null}
    {C.map((x) => <LiesActions key={x.contenantId} contId={x.contenantId} portionId={x.portionId} volL={x.volL} />)}
  </div></Sec>);
}
