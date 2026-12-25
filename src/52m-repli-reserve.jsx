/* ============ REPLI D'UN LOT, RÉSERVE BLOQUÉE EN CHAMPAGNE : FORMULAIRES (0.176.0-alpha.1, lot T8) ============
   RepliForm (« Repli ou déclassement » du choix des opérations, de la fiche d'un lot ou du journal), ReserveForm (blocage, déblocage,
   report), ReserveAlerteOp (vin bloqué entamé par un assemblage, un tirage ou une sortie : alerte, jamais un refus), LotReplisChips
   (pastilles de la fiche d'un lot). Moteur : 13j-repli-reserve-solera.js. */
function RepliForm({ editId, preset, prevId, onClose, reprise }) {
  const { db, defaultDate, moi, toast } = useApp(); const actDep = useActDependants(); const act1 = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null;
  const [f, setF] = useState(() => (reprise ? reprise.f : (old ? repliVersForm(old) : { date: defaultDate, heure: '', lotId: '', portionId: '', code: '', qualifId: '', appellationId: '', motif: '', precision: '', ref: '', note: '', autres: [], operateurs: moi ? [moi] : [], ...(preset || {}) })));
  const fermer = useSaisieReprise(RepliForm, { editId, preset, prevId }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const R0 = useRd(db, f.date, repliExclus(db, old)); const fini = f.finiId ? finiDe(db, f.finiId) : null; const lot = fini ? null : R0.lots[f.lotId] || null; const cur = fini ? finiQualifAu(db, fini, f.date, editId || '') : lot ? lot.qualif || 'conv' : '';
  const finis = useMemo(() => { const L = repliFinis(db, isoOK(f.date) ? f.date : ''); return fini && !L.some((x) => x.id === fini.id) ? [fini, ...L] : L; }, [db, f.date, f.finiId]); // 0.196.0-alpha.1 : flacons finis, plusieurs lots, repli planifié
  const lots = repliLots(db, R0); const opts = lots.concat(lot && !lots.some((l) => l.id === lot.id) ? [lot] : []);
  const basses = qualifOptions(db, f.qualifId).filter((o) => !cur || rang(o.value) <= rang(cur));
  const apps = lot ? lotAppellations(db, R0, lot.id).filter((x) => x.label) : []; const enfants = lot ? childrenOf(db, lot.id).length : 0;
  const listeApp = [{ value: '', label: 'Inchangée' }, { value: REPLI_SANS_IG, label: REPLI_SANS_IG_LABEL }, ...((db.lists || {}).appellations || []).filter((a) => a && (!a.masque || a.id === f.appellationId)).map((a) => ({ value: a.id, label: a.label, donnee: true }))];
  // 0.176.0-alpha.1 : tout le lot (par défaut) ou une seule cuve d'un lot réparti → sous-lot créé puis replié, une seule saisie
  const cuves = lot ? repliCuves(R0, lot.id) : []; const cuve = cuves.find((p) => p.id === f.portionId) || null; const oldCuve = old && estRepliCuve(old) ? old : null; const contNom = (id) => ((db.contenants || []).find((c) => c.id === id) || {}).nom || '';
  const choisirCuve = (pid) => { const p = cuves.find((x) => x.id === pid); const code = !p ? '' : oldCuve ? (oldCuve.lotSpec || {}).code || '' : repliCuveCode(db, R0, f, p, null); setF((x) => ({ ...x, portionId: pid, code, codifAuto: code })); };
  const fCuve = cuve ? { ...f, sousType: REPLI_SOUS_TYPE, sources: [{ portionId: cuve.id, lotId: lot.id, volL: String(cuve.vol) }], destId: cuve.contenantId } : null;
  const cibles = [...opts.map((l) => ({ value: l.id, label: `${l.code}${l.designation ? ` · ${l.designation}` : ''}`, donnee: true })), ...finis.map((x) => ({ value: `fini:${x.id}`, label: `🍾 ${x.code}${x.designation ? ` · ${x.designation}` : ''}`, donnee: true }))];
  const autres = Array.isArray(f.autres) ? f.autres : []; const restants = cibles.filter((x) => x.value !== repliCibleVal(f) && !autres.includes(x.value)); const nomCible = (v) => (cibles.find((x) => x.value === v) || {}).label || repliCibleCode(db, v);
  const choisirLot = (v) => setF((x) => ({ ...x, ...repliCible(v), autres: autres.filter((y) => y !== v), qualifId: '', portionId: '', code: '' }));
  const planifier = () => { const nom = repliCibleVal(f) ? repliCibleCode(db, repliCibleVal(f)) : ''; const r = act1((d) => proprePlanifier(d, REPLI_SOUS_TYPE, f, ['Repli ou déclassement', [nom, ...autres.map((v) => repliCibleCode(db, v))].filter(Boolean).join(', '), f.qualifId && f.qualifId !== cur ? `→ ${qLabel(f.qualifId)}` : ''].filter(Boolean).join(' · '), prevId), prevId ? 'Opération à réaliser mise à jour.' : `Repli planifié pour le ${fmtDate(f.date)} : il attend dans « À réaliser ».`); if (r && r.ok) onClose(); };
  const enregistrer = async () => { let n = 0; const r = await actDep((d, o) => { const x = editId ? repliSave(d, f, editId, o) : repliMultiSave(d, f, o); if (x.ok) { n = x.alertes; if (prevId) previsionStatut(d, prevId, 'realisee', x.op.id); } return x; }, autres.length ? `${autres.length + 1} replis enregistrés.` : 'Repli enregistré.', !!old); if (r && r.ok) { if (n) toast(`${n} alerte(s) de déclassement à valider pour des lots issus de celui-ci.`, 'warn'); onClose(); } };
  return (
    <Sheet title="Repli ou déclassement" sub="Vous décidez de replier ce lot : le vin ne bouge pas, sa revendication ou son appellation change à cette date." onClose={fermer}
      footer={<><Btn onClick={fermer}>Annuler</Btn>{!old && moduleActif(db, 'previsions') ? <Btn onClick={planifier} data-repli-planifier="">{prevId ? 'Enregistrer (à réaliser)' : '📋 Planifier (à réaliser)'}</Btn> : null}<Btn kind="primary" onClick={enregistrer} data-repli-ok="">{autres.length ? `✓ Valider (${autres.length + 1})` : '✓ Valider'}</Btn></>}>
      <div className="space-y-3" data-repli-form="">
        <G><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field>
          <Field label="Lot ou lot fini" champ="lotId"><SI value={repliCibleVal(f)} onChange={choisirLot} options={blocOptions(db, cibles, (v) => (v.startsWith('fini:') ? ['fini', v.slice(5)] : ['lot', v]))} placeholder="Choisir le lot…" aria-label="Lot à replier" /></Field></G>
        {lot ? <div className="flex flex-wrap items-center gap-2 text-sm" data-repli-actuel=""><span className="text-ink2">Aujourd’hui :</span><QChip id={cur} />{apps.map((a, i) => <Chip key={i} tone="info"><span translate={a.sansIg ? 'yes' : 'no'}>{a.label}</span></Chip>)}<span>{fmtL(reserveLotVol(R0, lot.id))}</span></div> : null}
        {fini ? <div className="flex flex-wrap items-center gap-2 text-sm" data-repli-fini={fini.id}><span className="text-ink2">Aujourd’hui :</span><QChip id={cur} /><span>{`${fmt(finiStockTotal(db, fini, f.date))} flacons en stock`}</span></div> : null}
        {!old && repliCibleVal(f) && !f.portionId ? <Group label="Autres lots repliés de la même façon" champ="autres" help="Même date, même revendication, même appellation et même motif ; une opération est enregistrée par lot."><div className="grid gap-2" data-repli-autres={autres.length}>
          {autres.length ? <div className="flex flex-wrap gap-2">{autres.map((v) => <span key={v} className="chip" data-repli-autre={v}><span translate="no">{nomCible(v)}</span> <button type="button" className="linkish" onClick={() => set('autres', autres.filter((y) => y !== v))} aria-label={`Retirer le lot ${nomCible(v)}`}>✕</button></span>)}</div> : null}
          <SI value="" onChange={(v) => { if (v) set('autres', [...autres, v]); }} options={restants} placeholder="＋ Ajouter un lot…" aria-label="Ajouter un lot à replier" /></div></Group> : null}
        {!fini && (cuves.length || f.portionId) ? <G><Field label="Ce qui est replié" champ="portionId" help={cuve ? 'Le vin de cette cuve devient un sous-lot, replié en même temps ; le reste du lot ne change pas.' : 'Ce lot occupe plusieurs cuves.'}><SI plain value={f.portionId} onChange={choisirCuve} options={[{ value: '', label: 'Tout le lot' }, ...cuves.map((p) => ({ value: p.id, label: `${contNom(p.contenantId)} · ${fmtL(p.vol)}`, donnee: true }))]} aria-label="Ce qui est replié" /></Field>
          {cuve ? <Field label="N° du sous-lot" champ="code"><TI value={f.code} onChange={(v) => set('code', v)} aria-label="N° du sous-lot" /></Field> : null}</G> : null}
        {cuve ? <CodifCode db={db} Rd={R0} type="assemblage" f={fCuve} upd={(x) => setF((y) => ({ ...y, ...x }))} old={oldCuve} /> : null}
        {cuve ? <ReserveAlerteOp Rd={R0} type="assemblage" f={fCuve} /> : null}
        <G><Field label="Nouvelle revendication" champ="qualifId" help="Seules les revendications plus basses, ou la même, sont proposées."><SI plain value={f.qualifId || cur} onChange={(v) => set('qualifId', v)} options={basses} aria-label="Nouvelle revendication" /></Field>
          <Field label="Appellation de repli" champ="appellationId" help="Appellations de votre liste. Vérifiez dans le cahier des charges que ce repli est permis."><SI value={f.appellationId} onChange={(v) => set('appellationId', v)} options={listeApp} aria-label="Appellation de repli" /></Field></G>
        <G><Field label="Motif" champ="motif"><SI plain value={f.motif} onChange={(v) => set('motif', v)} options={REPLI_MOTIFS.map(([value, label]) => ({ value, label }))} placeholder="Choisir…" aria-label="Motif du repli" /></Field>
          <Field label="Précision" champ="precision"><TI value={f.precision} onChange={(v) => set('precision', v)} aria-label="Précision du motif" /></Field></G>
        <Field label="Référence de la déclaration (facultatif)" champ="ref" help="N° ou date de la déclaration envoyée à l’organisme ou à la douane, si elle est exigée."><TI value={f.ref} onChange={(v) => set('ref', v)} aria-label="Référence de la déclaration" /></Field>
        {enfants && !cuve ? <div data-repli-enfants={enfants}><Notice tone="warn" title="Lots déjà issus de ce lot">{`${enfants} lot(s) ont déjà été faits avec ce vin : une alerte de déclassement sera proposée pour ceux dont la revendication est plus élevée.`}</Notice></div> : null}
        {fini ? <p className="help">La revendication du lot fini change à cette date ; ses étiquettes et ses habillages déjà faits ne sont pas modifiés.</p> : null}
        <p className="help">Pour replier une partie du vin d’une cuve, transférez-la d’abord dans une autre cuve. DRM : rattachez ensuite le lot au bon produit (Registres › Déclarations).</p>
        <OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} />
        <Field label="Notes"><TA value={f.note} onChange={(v) => set('note', v)} /></Field>
      </div>
    </Sheet>
  );
}
const RESERVE_FORM_TITRES = { blocage: 'Bloquer du vin en réserve', deblocage: 'Débloquer du vin de la réserve', report: 'Reporter un blocage sur un autre lot' };
function ReserveForm({ action, editId, preset, prevId, onClose, reprise }) {
  const { db, defaultDate, moi } = useApp(); const act = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null;
  const [f, setF] = useState(() => (reprise ? reprise.f : (old ? reserveVersForm(old) : { action, date: defaultDate, heure: '', portionId: '', deLotId: '', annee: String(caCampagneDe(defaultDate)), volL: '', decision: '', notes: '', operateurs: moi ? [moi] : [], ...(preset || {}) })));
  const fermer = useSaisieReprise(ReserveForm, { action, editId, preset, prevId }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const Rd = useRd(db, f.date, editId);
  const p = Rd.portions[f.portionId] || null; const S = reserveSoldes(db, { date: f.date, sauf: editId || '' }); const lotSolde = action === 'report' ? f.deLotId : p ? p.lotId : '';
  const soldes = Object.keys(S).filter((k) => k.split('|')[0] === lotSolde && S[k] > RESERVE_TOLERANCE_L).map((k) => ({ annee: k.split('|')[1], volL: S[k] })).sort((a, b) => a.annee - b.annee);
  const libre = p ? Math.max(0, reserveLotVol(Rd, p.lotId) - reserveBloqueLot(S, p.lotId)) : 0;
  const bloques = uniq(Object.keys(S).filter((k) => S[k] > RESERVE_TOLERANCE_L).map((k) => k.split('|')[0])); const deLot = lotById(db, f.deLotId);
  const choisir = (pid) => { const q = Rd.portions[pid]; const L = q && action === 'deblocage' ? Object.keys(S).filter((k) => k.split('|')[0] === q.lotId && S[k] > RESERVE_TOLERANCE_L).sort() : [];
    setF((x) => ({ ...x, portionId: pid, ...(L.length ? { annee: L[0].split('|')[1], volL: String(Math.round(S[L[0]] * 100) / 100) } : {}) })); };
  const planifier = () => { const cat = Object.keys(RESERVE_ACTIONS).find((k) => RESERVE_ACTIONS[k] === action); const r = act((d) => proprePlanifier(d, cat, f, [RESERVE_FORM_TITRES[action], p ? (Rd.lots[p.lotId] || {}).code : '', num(f.volL) > 0 ? fmtL(num(f.volL)) : ''].filter(Boolean).join(' · '), prevId), prevId ? 'Opération à réaliser mise à jour.' : `Opération planifiée pour le ${fmtDate(f.date)} : elle attend dans « À réaliser ».`); if (r && r.ok) onClose(); }; // 0.196.0-alpha.1
  const enregistrer = () => { const r = act((d) => { const x = reserveSave(d, f, editId); if (x.ok && prevId) previsionStatut(d, prevId, 'realisee', x.op.id); return x; }, action === 'blocage' ? 'Vin bloqué en réserve.' : action === 'deblocage' ? 'Vin débloqué.' : 'Blocage reporté.'); if (r && r.ok) onClose(); };
  return (
    <Sheet title={RESERVE_FORM_TITRES[action]} sub="Suivi du volume bloqué : aucun mouvement de vin, aucun effet sur la DRM." onClose={fermer}
      footer={<><Btn onClick={fermer}>Annuler</Btn>{!old && moduleActif(db, 'previsions') ? <Btn onClick={planifier} data-reserve-planifier="">{prevId ? 'Enregistrer (à réaliser)' : '📋 Planifier (à réaliser)'}</Btn> : null}<Btn kind="primary" onClick={enregistrer} data-reserve-ok="">✓ Valider</Btn></>}>
      <div className="space-y-3" data-reserve-form={action}>
        {action === 'report' && deLot ? <Notice tone="info">{`Blocage du lot ${deLot.code} : choisissez le vin qui le reprend.`}</Notice> : null}
        <G><Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field>
          <Field label={action === 'report' ? 'Cuve du vin qui reçoit le blocage' : 'Cuve (lot)'} champ="portionId" help={p ? (action === 'deblocage' ? '' : `Vin non bloqué du lot : ${fmtL(libre)}`) : ''}><PortionSelect db={db} Rd={Rd} value={f.portionId} onChange={choisir} filter={action === 'deblocage' ? (q) => bloques.includes(q.lotId) : action === 'report' ? (q) => q.lotId !== f.deLotId : undefined} /></Field></G>
        {soldes.length ? <div className="flex flex-wrap items-center gap-2 text-sm" data-reserve-soldes=""><span className="text-ink2">Déjà bloqué sur ce lot :</span>{soldes.map((x) => <Chip key={x.annee} tone="info">{`${x.annee} : ${fmtL(x.volL)}`}</Chip>)}</div> : null}
        <G><Field label="Année de récolte" champ="annee"><input className="inp num" inputMode="numeric" value={f.annee} onChange={(e) => set('annee', e.target.value.replace(/\D/g, '').slice(0, 4))} aria-label="Année de récolte" /></Field>
          <Field label="Volume (hL)" champ="volL"><VI value={f.volL} onChange={(v) => set('volL', v)} aria-label="Volume (hL)" /></Field></G>
        <Field label={action === 'deblocage' ? 'Décision ou motif' : 'Décision ou référence (facultatif)'} champ="decision" help="Par exemple la date et la référence de la décision reçue du Comité Champagne."><TI value={f.decision} onChange={(v) => set('decision', v)} aria-label="Décision ou motif" /></Field>
        <OperateursPicker value={f.operateurs} onChange={(v) => set('operateurs', v)} />
        <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
      </div>
    </Sheet>
  );
}
// formulaire d'une opération : vin bloqué entamé (jamais un refus)
function ReserveAlerteOp({ Rd, type, f }) {
  const { db } = useApp(); const L = reserveAlertes(db, Rd, type, f); if (!L.length) return null;
  return <div data-reserve-alerte={L.length}><Notice tone="warn" title="Vin bloqué en réserve">{L.map((x) => <div key={x.lotId}>{reserveAlerteTexte(x)}</div>)}<div className="help mt-1">Enregistrez d’abord le déblocage, ou reportez le blocage sur un autre vin (Opérations & Assemblages › Réserves). L’opération peut quand même être enregistrée.</div></Notice></div>;
}
// 0.196.0-alpha.1 : formulaires propres — vin attendu par un projet ou une opération à réaliser, vin bloqué en réserve (jamais un refus)
function VinAttenduNotices({ Rd, type = 'sortie', f, prevId }) { return <><FictifOpAlerte Rd={Rd} type={type} f={f} prevId={prevId} /><ReserveAlerteOp Rd={Rd} type={type} f={f} /></>; }
// fiche du lot : vin bloqué, lot replié
function LotReplisChips({ lotId }) {
  const { db, R } = useApp(); const S = reserveUtilisee(db) ? reserveBloqueLot(reserveSoldes(db, { date: R.upTo || '' }), lotId) : 0; const ig = R.appReplis ? lotAppellations(db, R, lotId).filter((x) => x.sansIg) : [];
  return (<>{ig.length ? <Chip tone="warn" title="Appellation de repli" data-lot-sans-ig="">{REPLI_SANS_IG_LABEL}</Chip> : null}{S > RESERVE_TOLERANCE_L ? <Chip tone="info" title="Volume bloqué en réserve sur ce lot" data-lot-reserve={Math.round(S)}>{`🔒 ${fmtL(S)} bloqués en réserve`}</Chip> : null}</>);
}
// 0.196.0-alpha.1 : fiche d'un lot fini, replis décidés par l'exploitation
function FiniReplisTexte({ id }) {
  const { db, openOp, camp } = useApp(); const L = finiReplis(db, id); if (!L.length) return null;
  return <div className="mb-5 grid gap-1 text-sm" data-fini-replis={L.length}>{L.map((o) => { const r = o.repli || {}; return <div key={o.id} className="flex flex-wrap items-center gap-2"><Chip tone="warn">Repli</Chip><span>{fmtDate(o.date)}</span><QChip id={r.deQualif} /><span>→</span><QChip id={o.qualifId} />{repliAppLabel(db, r) ? <span translate={r.sansIg ? undefined : 'no'}>{repliAppLabel(db, r)}</span> : null}<span className="text-ink2">{repliMotifLabel(r)}</span>{camp.figee ? null : <Btn size="sm" kind="ghost" onClick={() => openOp(o.type, null, o.id)}>Modifier</Btn>}</div>; })}</div>;
}
