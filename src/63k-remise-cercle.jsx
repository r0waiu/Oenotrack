/* ============ REMISE EN CERCLE : formulaire, déclaration préalable (document expérimental) (0.103.0-alpha.1) ============
   Bouteilles sur lattes, sur pointes ou dégorgées vidées et remises en cuve : un nouveau lot, relié à ses lots d'origine (moteur :
   16jf-bouteilles.js). Déclaration préalable à l'organisme de contrôle selon le cahier des charges de l'appellation (48 h avant en
   Champagne, Crémant d'Alsace, Vouvray… — relevé du 12/12/2026) : rubriques du formulaire de l'AIDAC, valables pour les autres
   appellations ; document expérimental tant qu'un dépôt réel n'a pas été accepté (16yb). */

const remiseCle = (s) => (s.kind === 'fini' ? (s.finiId ? `f:${s.finiId}` : '') : s.lotId ? `t:${s.lotId}` : '');
const remiseLigneVide = () => ({ cle: `r${Math.random().toString(36).slice(2, 9)}`, kind: 'tirage', lotId: '', finiId: '', nb: '', format: '', deStade: '', dePlace: '', deRangChoix: '' });

// rappel de la règle du cahier des charges pour les lots choisis
function RemiseRegleNotice({ regle, delai }) {
  if (!regle) return null;
  const quoi = regle.exigee ? (regle.delaiH ? `Déclaration préalable au moins ${regle.delaiH} heures avant le début des opérations` : 'Déclaration à faire selon les délais du plan de contrôle ou d’inspection') : 'Aucune déclaration n’est écrite dans le cahier des charges lu pour ces lots';
  return (<div data-remise-regle={regle.exigee ? (regle.delaiH ? '48' : 'plan') : 'aucune'}><Notice tone={regle.exigee ? (delai && delai.tard ? 'warn' : 'info') : ''} title="Cahier des charges">
    <div>{quoi}</div>{regle.exigee ? <ul className="help mt-1" data-remise-destinataires="">{remiseDestinataires(regle).map((x, i) => <li key={i}>{x}</li>)}</ul> : <div className="help mt-1">Vérifiez le plan de contrôle de l’appellation.</div>}
    {regle.textes.length ? <div className="help mt-1">{regle.textes.map((t, i) => <span key={i}>{i ? ' · ' : ''}<span translate="no">{t.label}</span>{' : '}<span>{t.v}</span></span>)}</div> : null}
    {regle.exigee ? <div className="help mt-1">La période minimale d’élevage repart de la date du nouveau tirage en flacons.</div> : null}
    {delai && delai.tard && regle.delaiH ? <div className="mt-1" data-remise-tard="">{delai.passee ? 'La date de l’opération est passée.' : `Il reste moins de ${regle.delaiH} heures avant l’opération.`}</div> : null}
  </Notice></div>);
}

/* ---------- formulaire de la remise en cercle ---------- */
function RemiseCercleForm({ editId, preset, onClose, reprise }) {
  const { db, defaultDate, moi, uid } = useApp(); const act = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null; const lect = useLectureSeule('cave');
  const [f, setF] = useState(() => { if (reprise) return reprise.f; if (old) return { ...remiseVersForm(db, old), sources: remiseVersForm(db, old).sources.map((s) => ({ ...remiseLigneVide(), ...s })), reunion: old.reunion || null };
    const p = preset || {}; const S = (Array.isArray(p.sources) && p.sources.length ? p.sources : [{}]).map((s) => ({ ...remiseLigneVide(), ...s }));
    return { date: p.date || defaultDate, heure: '', contenantId: p.contenantId || '', volL: '', code: remiseCodeDefaut(db, p.date || defaultDate), designation: '', stade: '', sources: S, declarationId: p.declarationId || '', operateurs: moi ? [moi] : [], notes: '', reunion: { defaut: 'reunir' } }; });
  const fermer = useSaisieReprise(RemiseCercleForm, { editId, preset }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const [decl, setDecl] = useState(null);
  const R0 = useMemo(() => (isoOK(f.date) ? replayAvant(db, { date: f.date, seq: Infinity }, old ? [editId, ...cuveAutoDe(db, editId).map((o) => o.id)] : []) : replay(db)), [db, f.date, editId]); // eslint-disable-line react-hooks/exhaustive-deps
  const lots = useMemo(() => remiseLotsProposes(db, R0, editId), [db, R0, editId]);
  const majL = (cle, patch) => setF((x) => ({ ...x, sources: x.sources.map((s) => (s.cle === cle ? { ...s, ...patch } : s)) }));
  const choisir = (cle, v) => { const [k, id] = String(v || '').split(':'); const l = lots.find((x) => x.kind === (k === 'f' ? 'fini' : 'tirage') && x.id === id); majL(cle, { kind: k === 'f' ? 'fini' : 'tirage', lotId: k === 't' ? id : '', finiId: k === 'f' ? id : '', format: '', deStade: '', dePlace: '', deRangChoix: '', nb: l ? String(l.nb) : '' }); };
  const S = f.sources.filter((s) => (s.lotId || s.finiId) && num(s.nb) > 0); const btL = sum(S, (s) => num(s.nb) * remiseSourceL(db, R0, s));
  const lotIds = uniq(S.map((s) => (s.kind === 'fini' ? ((db.lotsFinis || []).find((x) => x.id === s.finiId) || {}).sourceLotId : s.lotId)).filter(Boolean));
  const regle = useMemo(() => (lotIds.length ? remiseRegle(db, R0, lotIds) : null), [db, R0, lotIds.join('|')]); // eslint-disable-line react-hooks/exhaustive-deps
  // 0.165.0-alpha.1 : règle de codification « Lots remis en cercle »
  const ctxC = useMemo(() => codifCtxRemise(db, R0, f, old), [db, R0, f, old]); const formC = () => { const { codifAuto, codifChoix, ...y } = f; const t = codifTraceSaisie(db, 'remise', ctxC, f.code, f.codifChoix, old ? lotById(db, old.lotId) : null); return { ...y, codif: t || undefined }; };
  const form = { ...formC(), reunion: reunionDeForm(f, old) || undefined };
  const sp = useMemo(() => remiseSpec(db, R0, form, old), [db, R0, f]); // eslint-disable-line react-hooks/exhaustive-deps
  const cands = useMemo(() => (sp.spec ? reunionApercu(db, sp.spec, editId) : []), [db, sp]); // eslint-disable-line react-hooks/exhaustive-deps
  const expOk = docExpActif(db, 'remiseCercle'); const D = declRemises(db).filter((d) => !d.opId || d.opId === editId || d.id === f.declarationId);
  const enregistrer = () => { const r = act((d) => remiseSave(d, form, editId), old ? 'Remise en cercle mise à jour.' : 'Remise en cercle enregistrée : les flacons sont sortis du stock, le vin est en cuve dans un nouveau lot.'); if (r && r.ok) onClose(); };
  const perte = Math.max(0, btL - num(f.volL));
  return (
    <Sheet wide title="Remise en cercle" sub="Flacons sur lattes, sur pointes ou dégorgés, vidés et remis en cuve : un nouveau lot est créé, relié à ses lots d’origine." onClose={fermer}
      footer={<>{expOk && !lect ? <Btn kind="ghost" className="mr-auto" disabled={!S.length} onClick={() => setDecl({ preset: { dateOperation: f.date, lignes: declRemiseLignes(db, R0, S), volPrevuHL: hasNum(f.volL) ? String(Math.round(num(f.volL)) / 100).replace('.', ',') : '', opId: editId || '' } })} data-remise-declaration-ouvrir="">📄 Préparer la déclaration préalable</Btn> : null}
        <Btn onClick={fermer}>{lect ? 'Fermer' : 'Annuler'}</Btn>{lect ? null : <Btn kind="primary" onClick={enregistrer} data-remise-ok="">{old ? 'Enregistrer' : '✓ Valider'}</Btn>}</>}>
      <div className="space-y-3" data-remise-form="">
        <G><Field label="Date de l’opération" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} disabled={lect} /></Field><Field label="Heure"><TI value={f.heure} onChange={(v) => set('heure', v)} placeholder="hh:mm" disabled={lect} /></Field></G>
        <div className="grid gap-2" data-champ="sources">
          <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Flacons remis en cercle</span>{lect ? null : <Btn size="sm" onClick={() => setF((x) => ({ ...x, sources: [...x.sources, remiseLigneVide()].slice(0, REMISE_SOURCES_MAX) }))} data-remise-ligne-ajouter="">＋ Autre lot</Btn>}</div>
          <div className="tblwrap tbl-cartes"><table className="tbl" data-remise-sources="">
            <thead><tr><th>Lot de flacons</th><th>Flacons</th><th>Flacons concernés</th><th className="r th-unite">Contenu (hL)</th><th /></tr></thead>
            <tbody>{f.sources.map((s, i) => { const t = s.kind !== 'fini' && s.lotId ? R0.tir[s.lotId] : null; const nS = t ? btParStade(db, t).length : 0; const P = t ? btParPlace(db, t) : []; const nP = P.length > 1 || P.some((x) => x.place); const nF = t ? tirRestants(t).length : 0; const OR = t ? btDeRangOptions(db, t, btFiltreOp({ format: s.format, deStade: s.deStade, dePlace: s.dePlace })) : [];
              return (<tr key={s.cle} data-remise-ligne={i} data-champ={`sources.${i}`}>
                <td className="tc-titre" style={{ minWidth: 240 }}><span className="tc-l">Lot de flacons</span><span data-champ={`sources.${i}.lotId`}><SI value={remiseCle(s)} onChange={(v) => choisir(s.cle, v)} placeholder="Lot sur lattes, sur pointes ou dégorgé…" disabled={lect} aria-label={`Lot de flacons, ligne ${i + 1}`} data-remise-lot={i}
                  options={blocOptions(db, lots.map((l) => ({ value: `${l.kind === 'fini' ? 'f' : 't'}:${l.id}`, label: `${l.code} · ${fmt(l.nb)} ${l.kind === 'fini' ? 'flacons dégorgés' : 'flacons sur lattes ou sur pointes'}` })), (v) => [v[0] === 'f' ? 'fini' : 'lot', v.slice(2)])} /></span></td>
                <td style={{ minWidth: 110 }}><span className="tc-l">Flacons</span><span data-champ={`sources.${i}.nb`}><NI entier value={s.nb} onChange={(v) => majL(s.cle, { nb: v })} disabled={lect} aria-label={`Nombre de flacons, ligne ${i + 1}`} data-remise-nb={i} /></span></td>
                <td style={{ minWidth: 200 }}><span className="tc-l">Flacons concernés</span><span className="grid gap-1">
                  {t ? <BtStock db={db} t={t} court /> : s.kind === 'fini' && s.finiId ? <Chip>dégorgés, non habillés</Chip> : null}
                  {nF > 1 ? <span data-champ={`sources.${i}.format`}><SI plain value={s.format || ''} onChange={(v) => majL(s.cle, { format: v })} options={[{ value: '', label: 'Format…' }, ...btOptionsFormat(t)]} disabled={lect} aria-label={`Format, ligne ${i + 1}`} /></span> : null}
                  {nS > 1 ? <SI plain value={s.deStade || ''} onChange={(v) => majL(s.cle, { deStade: v })} options={btOptionsStade(db, t, 'État : indifférent')} disabled={lect} aria-label={`État des flacons, ligne ${i + 1}`} /> : null}
                  {nP ? <SI plain value={s.dePlace || ''} onChange={(v) => majL(s.cle, { dePlace: v })} options={btOptionsPlace(db, t).map((o, k) => (k ? o : { ...o, label: 'Emplacement : indifférent' }))} disabled={lect} aria-label={`Emplacement d’origine, ligne ${i + 1}`} /> : null}
                  {OR.length > 1 || s.deRangChoix ? <SI plain value={s.deRangChoix || ''} onChange={(v) => majL(s.cle, { deRangChoix: v })} options={[{ value: '', label: 'Rangement : indifférent' }, ...OR.map((x) => ({ value: x.value, label: `${x.label} · ${fmt(x.nb)}` })), ...(s.deRangChoix && !OR.some((x) => x.value === s.deRangChoix) ? [{ value: s.deRangChoix, label: btDeRangLibelle(db, s.deRangChoix) }] : [])]} disabled={lect} aria-label={`Rangement d’origine, ligne ${i + 1}`} data-remise-rang={i} /> : null}
                </span></td>
                <td className="r num"><span className="tc-l">Contenu (hL)</span>{(s.lotId || s.finiId) && num(s.nb) > 0 ? fmt(num(s.nb) * remiseSourceL(db, R0, s) / 100, 2) : '—'}</td>
                <td className="tc-actions">{lect || f.sources.length < 2 ? null : <Btn size="sm" kind="ghost" onClick={() => setF((x) => ({ ...x, sources: x.sources.filter((y) => y.cle !== s.cle) }))} aria-label={`Retirer la ligne ${i + 1}`} data-remise-ligne-retirer={i}>✕</Btn>}</td>
              </tr>); })}</tbody>
            <tfoot><tr><td colSpan={3} className="r"><b>Contenu des flacons</b></td><td className="r num" data-remise-bouteilles=""><b>{fmt(btL / 100, 2)}</b></td><td /></tr></tfoot>
          </table></div>
        </div>
        <G><Field label="Cuve qui reçoit le vin" champ="contenantId"><SI value={f.contenantId} onChange={(v) => set('contenantId', v)} placeholder="Contenant…" options={contOptions(db)} disabled={lect} aria-label="Cuve qui reçoit le vin" data-remise-cuve="" /></Field>
          <Field label="Volume obtenu en cuve (hL)" champ="volL" help={btL > 0 ? (hasNum(f.volL) ? `Contenu des flacons : ${fmtL(btL)} — vin perdu à la vidange : ${fmtL(perte)}.` : `Contenu des flacons : ${fmtL(btL)}.`) : ''}><VI value={f.volL} onChange={(v) => set('volL', v)} disabled={lect} aria-label="Volume obtenu en cuve" data-remise-vol="" /></Field></G>
        <G n={3}><Field label="N° du nouveau lot" champ="code"><TI value={f.code} onChange={(v) => set('code', v)} disabled={lect} aria-label="N° du nouveau lot" /></Field><Field label="Désignation"><TI value={f.designation} onChange={(v) => set('designation', v)} disabled={lect} /></Field>
          <Field label="Stade du vin remis en cuve" champ="stade"><SI plain value={f.stade || ''} onChange={(v) => set('stade', v)} disabled={lect} options={[{ value: '', label: stadeLabel(db, stadeRole(db, 'clair') || 'vin_clair') || 'Vin clarifié' }, ...stadeOptions(db, f.stade).filter((o) => stadePhase(db, o.value) === 'vin')]} aria-label="Stade du vin remis en cuve" /></Field></G>
        <CodifCode db={db} Rd={R0} type="reprise" f={f} upd={(p) => setF((x) => ({ ...x, ...p }))} old={old} stadeFixe="remise" ctxFixe={ctxC} />
        {cands.length ? <ReunionCuveBox cands={cands} choix={f.reunionCuves} onChange={(v) => set('reunionCuves', v)} lecture={lect} /> : null}
        <RemiseRegleNotice regle={regle} />
        {expOk ? (D.length ? <Field label="Déclaration préalable" help="La déclaration préparée pour cette remise en cercle : elle y est reliée à l’enregistrement."><SI plain value={f.declarationId || ''} onChange={(v) => set('declarationId', v)} disabled={lect} options={[{ value: '', label: 'Aucune' }, ...D.map((d) => ({ value: d.id, label: `${d.numero} · opération du ${fmtDate(d.dateOperation)} · ${d.statut === 'deposee' ? `déposée le ${fmtDate(d.deposeLe)}` : 'brouillon'}` }))]} aria-label="Déclaration préalable" data-remise-declaration="" /></Field> : null)
          : <p className="help" data-remise-doc-inactif="">La déclaration préalable de remise en cercle est un document expérimental : un administrateur l’active dans Paramètres › Documents expérimentaux.</p>}
        <OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} />
        <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} disabled={lect} /></Field>
        {sp.error && S.length ? <div className="text-sm text-ink2" data-remise-a-completer="">{`Pour valider : ${sp.error}`}</div> : null}
      </div>
      {decl ? <DeclRemiseForm preset={decl.preset} onClose={(id) => { setDecl(null); if (id) set('declarationId', id); }} /> : null}
    </Sheet>);
}

/* ---------- déclaration préalable : document ---------- */
function DeclRemiseRapport({ db, R, d, refEl }) {
  const dec = d.instantane ? d.instantane.declarant : { ...declRemiseDeclarant(db), ...(d.declarant || {}) }; const L = d.instantane ? d.instantane.lignes : d.lignes || [];
  const regle = remiseRegle(db, R, uniq(L.map((x) => x.lotId).filter(Boolean))); const dest = remiseDestinataires(regle);
  const ligne = (l, v) => <tr><th style={{ width: '42%', textAlign: 'left', textTransform: 'none', letterSpacing: 0, fontSize: 11 }}>{l}</th><td translate="no">{v || '—'}</td></tr>;
  return (<div ref={refEl} className="report" data-decl-remise-rapport={d.id}><DocExpFiligrane id="remiseCercle" />
    <ReportHead title="Déclaration préalable de remise en cercle" sub={regle.delaiH ? `Document à transmettre au moins ${regle.delaiH} heures avant le début de l’opération` : 'Document à transmettre avant le début de l’opération, selon le plan de contrôle de l’appellation'} />
    <table className="rtbl"><tbody>
      {ligne('Prénom, nom ou raison sociale du déclarant', dec.nom)}{ligne('Adresse complète du siège social', dec.adresse)}{ligne('Téléphone', [dec.telephone, dec.mobile].filter(Boolean).join(' · '))}
      {ligne('N° EVV', dec.evv)}{regle.champagne || dec.civc ? ligne('N° CIVC', dec.civc) : null}{dec.accise ? ligne('N° d’accise', dec.accise) : null}
      {ligne('Date de l’opération', `${fmtDate(d.dateOperation)}${d.heureOperation ? ` à ${d.heureOperation}` : ''}`)}{ligne('Volume prévisionnel obtenu à la fin de l’opération', `${fmt(d.instantane ? d.instantane.volPrevuHL : d.volPrevuHL, 2)} hL`)}
    </tbody></table>
    <h3>Produits mis en œuvre (une qualité par ligne)</h3>
    <RTable head={['Nature (nom de l’AOC ou de l’IG)', 'Qualité', 'Année de tirage', 'Millésime (le cas échéant)', 'Volume unitaire des flacons (L)', 'Nombre de cols']}
      rows={[...L.map((x) => [x.nature || '', x.qualite || '', x.anneeTirage || '', x.millesime || '', fmt(x.volUnitaireL, 3), fmt(x.cols)]), ['Total', '', '', '', `${fmt(sum(L, (x) => num(x.cols) * num(x.volUnitaireL)) / 100, 2)} hL`, fmt(sum(L, (x) => num(x.cols)))]]} />
    {d.notes ? <p style={{ fontSize: 11 }} translate="no">{d.notes}</p> : null}
    <p style={{ marginTop: 18 }}><span>Fait à :</span> <span translate="no">{d.faitA || dec.faitA || '……………'}</span> · <span>Le :</span> <span translate="no">{fmtDate(d.date)}</span></p>
    <p><span>Signature :</span> <span translate="no">{[d.signataire || dec.signataire, d.qualiteSignataire].filter(Boolean).join(', ') || '……………'}</span> <span className="muted" style={{ fontSize: 10.5 }}>(prénom, nom et qualité du signataire)</span></p>
    <div className="muted" style={{ fontSize: 10.5 }} data-decl-remise-destinataires=""><div>Déclaration à transmettre :</div><ul style={{ margin: '2px 0 2px 16px', listStyle: 'disc' }}>{dest.map((x, i) => <li key={i}>{x}</li>)}</ul><div>Une copie de ce document est conservée par l’opérateur.</div></div>
    {regle.textes.length ? <p className="muted" style={{ fontSize: 10.5 }}>{regle.textes.map((t, i) => <span key={i}>{i ? ' · ' : ''}<span>Cahier des charges</span>{' « '}<span translate="no">{t.label}</span>{' » : '}<span>{t.v}</span></span>)}</p> : null}
    {d.statut === 'deposee' ? <p className="muted" style={{ fontSize: 10.5 }}><span>{`Déposée le ${fmtDate(d.deposeLe)}`}</span>{d.reference ? <span>{` · référence ${d.reference}`}</span> : null}</p> : null}
  </div>);
}

/* ---------- déclaration préalable : saisie ---------- */
function DeclRemiseForm({ id, preset, onClose }) {
  const { db, R, uid, defaultDate } = useApp(); const act = useActFiche(); const old = id ? declRemiseDe(db, id) : null; const dec0 = declRemiseDeclarant(db);
  const txt = (v, n) => (hasNum(v) ? String(Math.round(num(v) * (10 ** n)) / (10 ** n)).replace('.', ',') : '');
  const L0 = (L) => (L || []).map((x, i) => ({ cle: `d${i}${Math.random().toString(36).slice(2, 6)}`, ...x, cols: txt(x.cols, 0), volUnitaireL: txt(x.volUnitaireL, 3) }));
  const [f, setF] = useState(() => (old ? { ...old, volPrevuHL: txt(old.volPrevuHL, 2), lignes: L0(old.lignes), declarant: { ...dec0, ...(old.declarant || {}) } }
    : { date: defaultDate, dateOperation: (preset && preset.dateOperation) || '', heureOperation: '', volPrevuHL: (preset && preset.volPrevuHL) || '', lignes: L0((preset && preset.lignes) || [{ nature: '', qualite: '', anneeTirage: '', millesime: '', volUnitaireL: 0.75, cols: '' }]), faitA: dec0.faitA || '', signataire: dec0.signataire || '', qualiteSignataire: '', notes: '', declarant: dec0, opId: (preset && preset.opId) || '' }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const majL = (cle, p) => setF((x) => ({ ...x, lignes: x.lignes.map((l) => (l.cle === cle ? { ...l, ...p } : l)) })); const setD = (k, v) => setF((x) => ({ ...x, declarant: { ...x.declarant, [k]: v } }));
  const btL = sum(f.lignes, (x) => num(x.cols) * num(x.volUnitaireL)); const regle = remiseRegle(db, R, uniq(f.lignes.map((x) => x.lotId).filter(Boolean))); const delai = declRemiseDelai(f);
  const save = () => { let nid0 = null; const r = act((d) => { const r1 = declRemiseSave(d, f, id || null, uid); if (r1.ok) nid0 = r1.id; return r1; }, old ? 'Déclaration mise à jour.' : 'Déclaration préparée : imprimez-la, envoyez-la, puis marquez-la déposée.'); if (r && r.ok) onClose(nid0); };
  return (<FormSheet wide title="Déclaration préalable de remise en cercle" sub="Une qualité par ligne ; les volumes sont prévisionnels." onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-decl-remise-form="">
      <RemiseRegleNotice regle={f.lignes.some((x) => x.lotId) ? regle : null} delai={regle.delaiH ? delai : null} />
      <G n={3}><Field label="Date de la déclaration" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field><Field label="Date de l’opération" champ="dateOperation"><DI value={f.dateOperation} onChange={(v) => set('dateOperation', v)} aria-label="Date de l’opération" /></Field><Field label="Heure de début"><TI value={f.heureOperation} onChange={(v) => set('heureOperation', v)} placeholder="hh:mm" /></Field></G>
      <details className="cf-replie" data-decl-remise-declarant="" open={!String(f.declarant.nom || '').trim()}><summary>Déclarant</summary><div className="mt-2 grid gap-2">
        <G><Field label="Prénom, nom ou raison sociale" champ="declarant"><TI value={f.declarant.nom} onChange={(v) => setD('nom', v)} /></Field><Field label="Adresse complète du siège social"><TI value={f.declarant.adresse} onChange={(v) => setD('adresse', v)} /></Field></G>
        <G n={3}><Field label="Téléphone"><TI value={f.declarant.telephone} onChange={(v) => setD('telephone', v)} /></Field><Field label="Téléphone mobile"><TI value={f.declarant.mobile} onChange={(v) => setD('mobile', v)} /></Field><Field label="N° EVV"><TI value={f.declarant.evv} onChange={(v) => setD('evv', v)} /></Field></G>
        <G><Field label="N° CIVC (Champagne)"><TI value={f.declarant.civc} onChange={(v) => setD('civc', v)} /></Field><Field label="N° d’accise"><TI value={f.declarant.accise} onChange={(v) => setD('accise', v)} /></Field></G>
        <p className="help">Repris de Paramètres › Société & opérateurs ; une correction faite ici ne vaut que pour cette déclaration.</p></div></details>
      <div className="grid gap-2" data-champ="lignes">
        <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Produits mis en œuvre</span><Btn size="sm" onClick={() => setF((x) => ({ ...x, lignes: [...x.lignes, ...L0([{ nature: '', qualite: '', anneeTirage: '', millesime: '', volUnitaireL: 0.75, cols: '' }])] }))} data-decl-remise-ligne-ajouter="">＋ Ligne</Btn></div>
        <div className="tblwrap tbl-cartes"><table className="tbl" data-decl-remise-lignes="">
          <thead><tr><th>Nature (AOC ou IG)</th><th>Qualité</th><th>Année de tirage</th><th>Millésime</th><th className="th-unite">Volume unitaire (L)</th><th>Nombre de cols</th><th /></tr></thead>
          <tbody>{f.lignes.map((x, i) => (<tr key={x.cle} data-decl-remise-ligne={i} data-champ={`lignes.${i}`}>
            <td className="tc-titre" style={{ minWidth: 150 }}><span className="tc-l">Nature (AOC ou IG)</span><TI value={x.nature || ''} onChange={(v) => majL(x.cle, { nature: v })} aria-label={`Nature, ligne ${i + 1}`} /></td>
            <td style={{ minWidth: 200 }}><span className="tc-l">Qualité</span><TI value={x.qualite || ''} onChange={(v) => majL(x.cle, { qualite: v })} aria-label={`Qualité, ligne ${i + 1}`} /></td>
            <td style={{ minWidth: 90 }}><span className="tc-l">Année de tirage</span><span data-champ={`lignes.${i}.anneeTirage`}><TI value={x.anneeTirage || ''} onChange={(v) => majL(x.cle, { anneeTirage: v })} aria-label={`Année de tirage, ligne ${i + 1}`} /></span></td>
            <td style={{ minWidth: 90 }}><span className="tc-l">Millésime</span><TI value={x.millesime || ''} onChange={(v) => majL(x.cle, { millesime: v })} aria-label={`Millésime, ligne ${i + 1}`} /></td>
            <td style={{ minWidth: 90 }}><span className="tc-l">Volume unitaire (L)</span><span data-champ={`lignes.${i}.volUnitaireL`}><NI value={x.volUnitaireL} onChange={(v) => majL(x.cle, { volUnitaireL: v })} aria-label={`Volume unitaire, ligne ${i + 1}`} /></span></td>
            <td style={{ minWidth: 100 }}><span className="tc-l">Nombre de cols</span><span data-champ={`lignes.${i}.cols`}><NI entier value={x.cols} onChange={(v) => majL(x.cle, { cols: v })} aria-label={`Nombre de cols, ligne ${i + 1}`} data-decl-remise-cols={i} /></span></td>
            <td className="tc-actions">{f.lignes.length > 1 ? <Btn size="sm" kind="ghost" onClick={() => setF((y) => ({ ...y, lignes: y.lignes.filter((l) => l.cle !== x.cle) }))} aria-label={`Retirer la ligne ${i + 1}`}>✕</Btn> : null}</td>
          </tr>))}</tbody>
        </table></div>
      </div>
      <G><Field label="Volume prévisionnel obtenu à la fin de l’opération (hL)" champ="volPrevuHL" help={btL > 0 ? `Contenu des flacons : ${fmt(btL / 100, 2)} hL.` : ''}><NI value={f.volPrevuHL} onChange={(v) => set('volPrevuHL', v)} aria-label="Volume prévisionnel obtenu" data-decl-remise-vol="" /></Field><Field label="Fait à"><TI value={f.faitA} onChange={(v) => set('faitA', v)} /></Field></G>
      <G><Field label="Signataire (prénom, nom)"><TI value={f.signataire} onChange={(v) => set('signataire', v)} /></Field><Field label="Qualité du signataire"><TI value={f.qualiteSignataire} onChange={(v) => set('qualiteSignataire', v)} placeholder="gérant, chef de cave…" /></Field></G>
      <Field label="Notes (imprimées)"><TA value={f.notes} onChange={(v) => set('notes', v)} rows={2} /></Field>
    </div>
  </FormSheet>);
}

/* ---------- déclaration préalable : fiche (impression, dépôt) ---------- */
function DeclRemiseSheet({ id, onClose }) {
  const { db, R, act, uid, confirm, defaultDate } = useApp(); const lect = useLectureSeule('cave'); const d = declRemiseDe(db, id); const ref = useRef(null);
  const [ed, setEd] = useState(false); const [dep, setDep] = useState(null); const [motif, setMotif] = useState(null);
  const out = useReportOutput(ref, docExpNomFichier('remiseCercle', `declaration-remise-en-cercle-${d ? d.numero : ''}`), { orientation: 'portrait', numeros: true });
  if (!d) return <Sheet title="Déclaration introuvable" onClose={onClose}><Empty>Cette déclaration n’existe plus.</Empty></Sheet>;
  const suppr = async () => { if (await confirm({ title: 'Supprimer la déclaration ?', ok: 'Supprimer', danger: true })) { const r = act((x) => declRemiseDelete(x, id), 'Déclaration supprimée.'); if (r && r.ok) onClose(); } };
  return (<Sheet wide title="Déclaration préalable de remise en cercle" sub={d.statut === 'deposee' ? `${d.numero} · déposée le ${fmtDate(d.deposeLe)}` : `${d.numero} · brouillon`} onClose={onClose}
    footer={<>{lect ? null : d.statut === 'deposee' ? <Btn onClick={() => setMotif('')} data-decl-remise-rouvrir="">Rouvrir (rectificative)</Btn> : <><Btn onClick={() => setEd(true)}>Modifier</Btn><Btn onClick={() => setDep({ deposeLe: defaultDate, reference: '' })} data-decl-remise-deposer="">Marquer déposée</Btn><Btn kind="ghost" onClick={suppr}>Supprimer</Btn></>}
      <BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <DocExpBandeau id="remiseCercle" />
    <div data-decl-remise={id} className="overflow-x-auto"><DeclRemiseRapport db={db} R={R} d={d} refEl={ref} /></div>
    {dep ? <FormSheet title="Déclaration déposée" sub="La déclaration est figée telle qu’elle a été envoyée ; une rectification passe par une réouverture motivée." onClose={() => setDep(null)} onSave={() => { const r = act((x) => declRemiseDeposer(x, id, dep, uid), 'Déclaration marquée déposée.'); if (r && r.ok) setDep(null); }}>
      <G><Field label="Déposée le" champ="deposeLe"><DI value={dep.deposeLe} onChange={(v) => setDep({ ...dep, deposeLe: v })} aria-label="Déposée le" /></Field><Field label="Référence (accusé de réception)"><TI value={dep.reference} onChange={(v) => setDep({ ...dep, reference: v })} aria-label="Référence du dépôt" /></Field></G>
    </FormSheet> : null}
    {motif !== null ? <FormSheet title="Rouvrir la déclaration" onClose={() => setMotif(null)} onSave={() => { const r = act((x) => declRemiseRouvrir(x, id, motif, uid), 'Déclaration rouverte.'); if (r && r.ok) setMotif(null); }}>
      <Field label="Motif de la rectification" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la rectification" /></Field>
    </FormSheet> : null}
    {ed ? <DeclRemiseForm id={id} onClose={() => setEd(false)} /> : null}
  </Sheet>);
}

/* ---------- Cave › Remise en cercle : remises réalisées et déclarations ---------- */
function RemisesSec({ onForm }) {
  const { db, R, camp } = useApp(); const lect = useLectureSeule('cave'); const [form, setForm] = useState(null); const [ouv, setOuv] = useState(null);
  const ops = (db.ops || []).filter(estRemise).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); const expOk = docExpActif(db, 'remiseCercle');
  const D = declRemises(db).slice().sort((a, b) => String(b.dateOperation).localeCompare(String(a.dateOperation))); const sans = expOk ? remisesSansDeclaration(db) : [];
  return (<div data-remises="">
    <Aide id="remise-cercle" resume="Remise en cercle : des flacons redeviennent du vin en cuve">
      Les flacons sur lattes, sur pointes ou dégorgés sont vidés et le vin est remis en cuve : Œnotrack sort les flacons de leurs lots et crée un nouveau lot, relié à ses lots d’origine (traçabilité, composition, intrants). Selon le cahier des charges de l’appellation, une déclaration préalable est à transmettre à l’organisme de contrôle avant l’opération.
    </Aide>
    <Sec title="Remises en cercle" right={lect || camp.figee ? null : <Btn kind="primary" onClick={() => onForm({ type: 'remise_cercle' })} data-remise-nouvelle="">＋ Remise en cercle</Btn>}>
      <TblCartes rows={ops} id="remises-cercle" dates={(o) => o.date} empty="Aucune remise en cercle enregistrée." cols={[
        { h: 'Date', r: (o) => <span className="num whitespace-nowrap">{fmtDate(o.date)}</span> }, { h: 'Nouveau lot', r: (o) => <LotLink id={o.lotId} /> }, { h: 'Cuve', r: (o) => <ContLink id={o.contenantId} /> },
        { h: 'Flacons', r: (o) => <span className="text-sm">{remiseSources(o).map((s, i) => <span key={i} className="block whitespace-nowrap"><span className="num">{fmt(s.nb)}</span>{' × '}<span translate="no">{s.kind === 'fini' ? ((db.lotsFinis || []).find((x) => x.id === s.finiId) || {}).code || '' : lotCode(db, R, s.lotId)}</span>{s.kind === 'fini' ? <span className="text-ink2"> (dégorgés)</span> : null}</span>)}</span> },
        { h: 'Volume obtenu (hL)', cls: 'r', r: (o) => <span className="num">{fmt(num(o.volL) / 100, 2)}</span> },
        { h: 'Déclaration', r: (o) => { const d = declRemises(db).find((x) => x.opId === o.id || (o.remise && o.remise.declarationId === x.id)); return d ? <button type="button" className="linkish" onClick={(e) => { e.stopPropagation(); setOuv(d.id); }}>{d.numero}</button> : <span className="text-ink2">—</span>; } },
        { h: 'Opérateur(s)', r: (o) => <OperateursChips ids={o.operateurs} /> }, { h: '', r: (o) => <OpBtns op={o} onEdit={(id) => onForm({ editId: id })} /> }]} />
    </Sec>
    {expOk ? <Sec title="Déclarations préalables de remise en cercle" data-decl-remises="" right={lect ? null : <Btn onClick={() => setForm({})} data-decl-remise-nouvelle="">＋ Déclaration préalable</Btn>}>
      <DocExpBandeau id="remiseCercle" />
      {sans.length ? <p className="my-2 text-sm text-warn" data-remises-sans-declaration="">{`⚠ ${sans.length} remise(s) en cercle sans déclaration déposée.`}</p> : null}
      <Tbl rows={D} onRow={(d) => setOuv(d.id)} empty="Aucune déclaration préparée." cols={[{ h: 'N°', r: (d) => <span translate="no">{d.numero}</span> }, { h: 'Opération prévue le', r: (d) => <span className="num">{fmtDate(d.dateOperation)}</span> },
        { h: 'Cols', cls: 'r', r: (d) => <span className="num">{fmt(sum(d.lignes || [], (x) => num(x.cols)))}</span> }, { h: 'Volume prévu (hL)', cls: 'r', r: (d) => <span className="num">{fmt(d.volPrevuHL, 2)}</span> },
        { h: 'État', r: (d) => (d.statut === 'deposee' ? <Chip tone="ok">{`déposée le ${fmtDate(d.deposeLe)}`}</Chip> : <Chip tone="warn">brouillon</Chip>) }, { h: 'Remise réalisée', r: (d) => (d.opId && db.ops.some((o) => o.id === d.opId) ? <Chip tone="ok">oui</Chip> : <span className="text-ink2">—</span>) }]} />
    </Sec> : <p className="help" data-remise-doc-inactif="">La déclaration préalable de remise en cercle est un document expérimental : un administrateur l’active dans Paramètres › Documents expérimentaux.</p>}
    {form ? <DeclRemiseForm {...form} onClose={(id) => { setForm(null); if (id) setOuv(id); }} /> : null}
    {ouv ? <DeclRemiseSheet id={ouv} onClose={() => setOuv(null)} /> : null}
  </div>);
}
