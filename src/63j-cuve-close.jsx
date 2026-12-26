/* ============ EFFERVESCENTS EN CUVE CLOSE (0.54.0-alpha.2) ============
   0.74.0-alpha.1 : « 🖨 Fiche à remplir » (prise de mousse, relevé, arrêt).
   CuveCloseForm : prise de mousse (liqueur de tirage et levain versés dans la cuve, sucre ajouté, pression visée), relevé (pression,
   température, densité) et arrêt ; CuvesClosesSec : module Mise en bouteille › Mettre, cuves en prise de mousse et « Mise
   isobarométrique… ». Moteur : 16wf-cuve-close.js. */
const CUVE_CLOSE_TITRES = { prise: 'Prise de mousse en cuve close', suivi: 'Relevé de la cuve close', arret: 'Arrêt de la prise de mousse' };
function CuveCloseForm({ etape: e0, editId, preset, onClose, reprise }) {
  const { db, R, defaultDate, moi } = useApp(); const act = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null; const etape = old ? cuveCloseEtape(old) : e0 || 'prise';
  const c0 = (old && old.cuveClose) || {}; const S = (v) => (hasNum(v) ? String(v).replace('.', ',') : '');
  const catC = CUVE_CLOSE_OPS[etape]; const typeC = formulaireTypePropre(catC); // 0.115.0-alpha.1 : formulaire personnalisable par étape
  const [f, setF] = useState(() => (reprise ? reprise.f : formPropreInit(db, catC, typeC, old ? { date: old.date, heure: old.heure || '', portionId: old.portionId || '', prepUses: (old.prepUses || []).map((u) => ({ ...u })), pression: S(c0.pression), temp: S(c0.temp), densite: S(c0.densite), pressionVisee: S(c0.pressionVisee), pointGL: S(c0.pointGL), notes: old.notes || '', operateurs: old.operateurs || [] }
    : { date: defaultDate, heure: '', portionId: (preset || {}).portionId || '', prepUses: [], pression: '', temp: '', densite: '', pressionVisee: '', pointGL: '', notes: '', operateurs: moi ? [moi] : [], sousLot: true, sousLotCode: '' }, old)));
  const fermer = useSaisieReprise(CuveCloseForm, { etape: e0, editId, preset }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const FP = useFormPropre(catC, typeC, f, setF, old);
  const Rd = useMemo(() => replay(old ? { ...db, ops: db.ops.filter((o) => o.id !== editId) } : db, isoOK(f.date) ? f.date : undefined), [db, f.date, editId]);
  // 0.204.0-alpha.1 (audit L6c-04) : lot réparti dans plusieurs cuves — la part mise en cuve close reçoit son propre n° de lot
  const autres = !old && etape === 'prise' && Rd.portions[f.portionId] ? catSousLotAutres(Rd, f.portionId) : null; const lotP = autres ? Rd.lots[Rd.portions[f.portionId].lotId] || {} : {};
  const codeSL = useMemo(() => (autres ? catSousLotCode(db, Rd, f.portionId, isoOK(f.date) ? f.date : defaultDate).code : ''), [db, Rd, f.portionId, f.date]);
  const enregistrer = () => act((d) => cuveCloseSave(d, f, etape, editId), etape === 'prise' ? 'Prise de mousse en cuve close enregistrée.' : etape === 'arret' ? 'Arrêt de la prise de mousse enregistré.' : 'Relevé enregistré.');
  return (
    <Sheet title={CUVE_CLOSE_TITRES[etape]} sub="Cuve résistant à la pression : la pression est relevée jusqu’à l’arrêt, puis le vin est mis en flacons sous contre-pression (mise isobarométrique)." onClose={fermer}
      footer={<><FicheBrouillonBtn save={(d) => cuveCloseSave(d, f, etape, editId)} editId={editId} partiel={{ type: CUVE_CLOSE_BASES[etape], sousType: CUVE_CLOSE_OPS[etape], date: f.date, portionId: f.portionId, operateurs: f.operateurs }} /><Btn onClick={fermer}>Annuler</Btn><Btn kind="primary" onClick={() => { if (!FP.verifier()) return; const r = enregistrer(); if (r && r.ok) { onClose(); FP.ensuite(r); } }} data-cuve-close-ok="">Valider</Btn></>}>
      <FormCfgCtx.Provider value={FP.cfgv}><div className="space-y-3" data-cuve-close-form={etape}>{FP.barre}{FP.debut}
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => set('date', v)} /></CF><CF k="heure" label="Heure"><TI value={f.heure} onChange={(v) => set('heure', v)} placeholder="hh:mm" /></CF></G>
        <CF k="portionId" label="Cuve close"><SI value={f.portionId} onChange={(v) => set('portionId', v)} options={portionOptions(db, Rd)} placeholder="Choisir la cuve…" aria-label="Cuve close" /></CF>
        {autres ? <div className="rounded-md border border-line p-3" data-cuve-close-sous-lot={f.sousLot ? 'oui' : 'non'}>
          <p className="text-sm">{`Le lot ${lotP.code || ''} est aussi dans ${autres.length} autre(s) contenant(s) : seule cette cuve devient un vin mousseux.`}</p>
          <Check checked={f.sousLot !== false} onChange={(v) => set('sousLot', v)} label="Donner son propre n° de lot au vin de la cuve close" />
          {f.sousLot !== false ? <Field label="N° du nouveau lot" champ="sousLotCode"><TI value={f.sousLotCode} onChange={(v) => set('sousLotCode', v)} placeholder={codeSL} aria-label="N° du nouveau lot" /></Field> : <p className="help">Sans nouveau n°, les deux vins restent confondus sous le même n° dans vos registres.</p>}</div> : null}
        {etape === 'prise' ? <><CF k="prepUses" group label="Liqueur de tirage et levain versés"><PrepUsesEditor db={db} Rd={Rd} uses={f.prepUses} onChange={(v) => set('prepUses', v)} types={['liqueur_tirage', 'levain']} /></CF><BioAlerteSaisie Rd={Rd} f={f} />
          <G><CF k="pointGL" label="Sucre ajouté (g/L)"><NI value={f.pointGL} onChange={(v) => set('pointGL', v)} aria-label="Sucre ajouté" /></CF><CF k="pressionVisee" label="Pression visée (bar)"><NI value={f.pressionVisee} onChange={(v) => set('pressionVisee', v)} aria-label="Pression visée" /></CF></G></> : null}
        {etape === 'prise' && Rd.portions[f.portionId] ? <VinAttenduNotices Rd={Rd} f={{ date: f.date, portionId: f.portionId, volL: Rd.portions[f.portionId].vol }} /> : null}{/* 0.196.0-alpha.1 */}
        <G n={3}><CF k="pression" label="Pression (bar)"><NI value={f.pression} onChange={(v) => set('pression', v)} aria-label="Pression" /></CF><CF k="temp" label="Température (°C)"><NI value={f.temp} onChange={(v) => set('temp', v)} aria-label="Température" /></CF>
          <CF k="densite" label="Densité"><NI value={f.densite} onChange={(v) => set('densite', v)} placeholder="ex. 0,995" aria-label="Densité" /></CF></G>
        {FP.fin}
        <CF k="notes" label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></CF>
      </div></FormCfgCtx.Provider>{FP.editeur}
    </Sheet>
  );
}
// module Mise en bouteille › Mettre : cuves en prise de mousse
function CuvesClosesSec({ onMise }) {
  const { db, R, camp } = useApp(); const lect = useLectureSeule('mise'); const [form, setForm] = useState(null);
  const C = useMemo(() => cuvesCloses(db, R), [db, R]); const pv = (db.settings && db.settings.profilViticole) || {};
  if (!C.length && !(pv.types || []).includes('cuve_close')) return null;
  return (
    <Sec title="Cuves closes" data-cuves-closes="" right={lect || camp.figee ? null : <Btn onClick={() => setForm({ etape: 'prise' })} data-cuve-close-nouvelle="">＋ Prise de mousse en cuve close</Btn>}>
      <Tbl rows={C} empty="Aucune cuve en prise de mousse." cols={[
        { h: 'Cuve', r: (x) => <b translate="no">{x.portion ? contName(db, x.portion.contenantId) : '—'}</b> }, { h: 'Lot', r: (x) => <><span translate="no">{(x.lot || {}).code || ''}</span>{x.partiel ? <span className="block text-xs text-warn" data-cuve-close-partiel={x.lotId}>Ce n° de lot est aussi dans une autre cuve</span> : null}</> },
        { h: 'Prise de mousse', r: (x) => fmtDate(x.prise.date) }, { h: 'Pression', cls: 'r', r: (x) => (x.pression !== null ? <span className="num">{`${fmt(x.pression, 1)} bar`}</span> : '—') },
        { h: 'Visée', cls: 'r', r: (x) => (x.pressionVisee !== null ? <span className="num">{`${fmt(x.pressionVisee, 1)} bar`}</span> : '—') }, { h: 'État', r: (x) => (x.arretee ? <Chip tone="ok">arrêtée</Chip> : <Chip tone="info">en cours</Chip>) },
        { h: '', r: (x) => (lect || camp.figee || !x.portion ? null : <span className="flex flex-wrap gap-1"><Btn size="sm" onClick={() => setForm({ etape: 'suivi', portionId: x.portion.id })} data-cuve-close-releve={x.lotId}>Relevé…</Btn>
          {x.arretee ? null : <Btn size="sm" onClick={() => setForm({ etape: 'arret', portionId: x.portion.id })} data-cuve-close-arret={x.lotId}>Arrêt…</Btn>}<Btn size="sm" kind="primary" onClick={() => onMise({ portionId: x.portion.id, volL: x.portion.vol, isobaro: true })} data-cuve-close-mise={x.lotId}>Mise isobarométrique…</Btn></span>) }]} />
      {form ? <CuveCloseForm etape={form.etape} preset={{ portionId: form.portionId }} onClose={() => setForm(null)} /> : null}
    </Sec>
  );
}
