/* ============ VINS DOUX : MUTAGE ET TRIES (0.54.0-alpha.1) ============
   0.74.0-alpha.1 : « 🖨 Fiche à remplir » du mutage (FicheBrouillonBtn, 46-fiches).
   MutageForm (ouvert par « Mutage » du sélecteur d'opérations ou depuis l'opération) : alcool tracé (produit, lot fournisseur, titre),
   calcul dans les deux sens, alertes des cahiers des charges. TriesView : Pressoir › « 🍯 Tries » (profil avec des vins doux), bilan
   par parcelle et par trie. Moteur : 16wd-vins-doux.js. */
function MutageForm({ editId, preset, onClose, reprise }) {
  const { db, R, defaultDate, moi } = useApp(); const act = useActFiche(); const old = editId ? db.ops.find((o) => o.id === editId) : null; const m0 = (old && old.mutage) || {};
  const prods = useMemo(() => mutageProduits(db), [db]); const alcools = prods.filter(mutageEstAlcool); const autres = prods.filter((x) => !mutageEstAlcool(x)); // 0.58.0-alpha.2
  const [f, setF] = useState(() => (reprise ? reprise.f : formPropreInit(db, 'mutage', 'mutage', old ? { date: old.date, heure: old.heure || '', portionId: old.portionId || '', produitId: ((old.lignes || [])[0] || {}).produitId || '', arrivageId: ((old.lignes || [])[0] || {}).arrivageId || '', titre: String(m0.titre || MUTAGE_TITRE_DEFAUT).replace('.', ','),
    mode: m0.tavVise ? 'tav' : 'alcool', alcoolL: m0.tavVise ? '' : String(m0.alcoolL || '').replace('.', ','), tavVise: m0.tavVise ? String(m0.tavVise).replace('.', ',') : '', tav: hasNum(m0.tav) ? String(m0.tav).replace('.', ',') : '', sucres: hasNum(m0.sucres) ? String(m0.sucres).replace('.', ',') : '', notes: old.notes || '', operateurs: old.operateurs || [] }
    : { date: defaultDate, heure: '', portionId: (preset || {}).portionId || '', produitId: mutageProduitDefaut(db), arrivageId: '', titre: String(MUTAGE_TITRE_DEFAUT), mode: 'tav', alcoolL: '', tavVise: '', tav: '', sucres: '', notes: '', operateurs: moi ? [moi] : [] }, old)));
  const fermer = useSaisieReprise(MutageForm, { editId, preset }, { f }, onClose, { reprise }); // 0.198.0-alpha.1 (audit E-M4)
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const FP = useFormPropre('mutage', 'mutage', f, setF, old); // 0.115.0-alpha.1
  const R0 = useMemo(() => replay(old ? { ...db, ops: db.ops.filter((o) => o.id !== editId && o.id !== old.recalageId) } : db, f.date), [db, f.date, editId]);
  const p = R0.portions[f.portionId]; const lotId = p ? p.lotId : '';
  // TAV et sucres repris de la dernière analyse du lot (nouveau mutage)
  // valeurs proposées d'après l'analyse : elles suivent la cuve et la date tant qu'elles n'ont pas été changées à la main (0.203.0-alpha.1)
  const autoV = useRef({ tav: '', sucres: '' });
  useEffect(() => { if (old || !lotId) return; const v = mutageValeursLot(db, lotId, f.date, (p || {}).contenantId, R0); const t = (n) => (n !== null ? String(n).replace('.', ',') : ''); const av = autoV.current; const ap = { tav: t(v.tav), sucres: t(v.sucres) };
    autoV.current = ap; setF((x) => ({ ...x, tav: !x.tav || x.tav === av.tav ? ap.tav : x.tav, sucres: !x.sucres || x.sucres === av.sucres ? ap.sucres : x.sucres })); }, [lotId, f.date]);
  const arrs = (db.arrivages || []).filter((a) => a.produitId === f.produitId);
  useEffect(() => { if (!arrs.some((a) => a.id === f.arrivageId)) set('arrivageId', (arrs.slice().sort((a, b) => arrivalRest(R0, b) - arrivalRest(R0, a))[0] || {}).id || ''); }, [f.produitId]);
  const s = { ...f, alcoolL: f.mode === 'alcool' ? f.alcoolL : '', tavVise: f.mode === 'tav' ? f.tavVise : '' };
  const an = lotId ? mutageValeursLot(db, lotId, f.date, p.contenantId, R0) : { tav: null }; const tavV = hasNum(s.tav) ? s.tav : an.tav; // 0.203.0-alpha.1 (audit L4-02)
  const c = p ? mutageCalcul({ volL: p.vol, tav: tavV, sucres: s.sucres, titre: s.titre, alcoolL: s.alcoolL, tavVise: s.tavVise }, db) : null;
  const alertes = c && c.ok ? mutageAlertes(db, R0, lotId, c) : [];
  const pr = prods.find((x) => x.id === f.produitId);
  const enregistrer = () => act((d) => mutageSave(d, s, editId), 'Mutage enregistré : alcool tracé, volume et TAV de la cuve mis à jour.');
  return (
    <Sheet title="Mutage" sub="Alcool ajouté pour arrêter la fermentation : l’alcool sort du stock et son volume entre dans la cuve." onClose={fermer}
      footer={<><FicheBrouillonBtn save={(d) => mutageSave(d, s, editId)} editId={editId} partiel={{ type: 'intrant', sousType: 'mutage', date: f.date, portionId: f.portionId, operateurs: f.operateurs }} /><Btn onClick={fermer}>Annuler</Btn><Btn kind="primary" onClick={() => { if (!FP.verifier()) return; const r = enregistrer(); if (r && r.ok) { onClose(); FP.ensuite(r); } }} data-mutage-ok="">Valider</Btn></>}>
      <FormCfgCtx.Provider value={FP.cfgv}><div className="space-y-3" data-mutage-form="">{FP.barre}{FP.debut}
        <G><CF k="date" label="Date"><DI value={f.date} onChange={(v) => set('date', v)} /></CF><CF k="heure" label="Heure"><TI value={f.heure} onChange={(v) => set('heure', v)} placeholder="hh:mm" /></CF></G>
        <OpPerimeesNotice op={old} />
        <CF k="portionId" label="Cuve à muter"><SI value={f.portionId} onChange={(v) => set('portionId', v)} options={portionOptions(db, R0)} placeholder="Choisir la cuve…" aria-label="Cuve à muter" /></CF>
        <G><CF k="produitId" label="Alcool de mutage (intrant)" help={alcools.length ? undefined : 'Aucun alcool en stock : ajoutez-le dans Intrants (produit liquide, lot fournisseur).'}><SI plain value={f.produitId} onChange={(v) => set('produitId', v === '__autres' ? '' : v)} placeholder="Choisir l’alcool…" options={[...alcools.map((x) => ({ value: x.id, label: x.nom, donnee: true })), ...(autres.length ? [{ value: '__autres', label: '— Autres produits —', disabled: true }, ...autres.map((x) => ({ value: x.id, label: x.nom, donnee: true }))] : [])]} aria-label="Alcool de mutage" data-mutage-produit="" /></CF>
          <CF k="arrivageId" label="Lot fournisseur"><SI value={f.arrivageId} onChange={(v) => set('arrivageId', v)} options={blocOptions(db, arrs.map((a) => ({ value: a.id, label: `${a.numLot || '—'} · reste ${fmt(arrivalRest(R0, a), 1)} ${(pr || {}).unite || ''}` })), 'arrivage')} aria-label="Lot fournisseur de l’alcool" /></CF>
          <CF k="titre" label="Titre de l’alcool (% vol)"><NI value={f.titre} onChange={(v) => set('titre', v)} aria-label="Titre de l’alcool" /></CF></G>
        <G><FormCfgCtx.Provider value={an.tav === null && !cfVisible(FP.cfgv, 'tav') ? null : FP.cfgv}>{/* 0.203.0-alpha.1 : masqué par l’exploitation, il revient quand aucune analyse ne donne le TAV */}<CF k="tav" label="TAV acquis du vin (% vol)" help={an.tav !== null ? an.tavSource === 'operation' ? `TAV après la dernière opération qui l’a changé, le ${fmtDate(an.tavLe)} : ${fmt(an.tav, 2)} % vol.` : `${hasNum(s.tav) && num(s.tav) !== an.tav ? 'Dernière analyse' : 'Repris de l’analyse'} du ${fmtDate(an.tavLe)} : ${fmt(an.tav, 2)} % vol.${an.cuve ? ` Attention : analyse d’une autre cuve (${an.cuve}).` : ''}` : 'À saisir : aucune analyse de ce lot ne le donne. 0 pour un moût qui n’a pas fermenté.'}><NI value={f.tav} onChange={(v) => set('tav', v)} aria-label="TAV du vin" /></CF></FormCfgCtx.Provider>
          <CF k="sucres" label="Sucres du vin (g/L)"><NI value={f.sucres} onChange={(v) => set('sucres', v)} aria-label="Sucres du vin" /></CF></G>
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Calcul" data-mutage-mode="">
          {[['tav', 'TAV visé → alcool à ajouter'], ['alcool', 'Alcool ajouté → TAV obtenu']].map(([k, l]) => <label key={k} className="flex items-center gap-1"><input type="radio" name="mutage-mode" checked={f.mode === k} onChange={() => set('mode', k)} />{l}</label>)}
        </div>
        {f.mode === 'tav' ? <Field label="TAV visé après mutage (% vol)" champ="alcoolL"><NI value={f.tavVise} onChange={(v) => set('tavVise', v)} aria-label="TAV visé" /></Field>
          : <Field label="Volume d’alcool ajouté (L)" champ="alcoolL"><NI value={f.alcoolL} onChange={(v) => set('alcoolL', v)} aria-label="Volume d’alcool (L)" /></Field>}
        {p ? <VinAttenduNotices Rd={R0} f={{ date: f.date, portionId: f.portionId, volL: p.vol }} /> : null}{/* 0.196.0-alpha.1 : tout le vin de la cuve change de nature */}
        {c && c.ok ? <div className="card p-3" data-mutage-calcul="">
          <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
            <Kpi label="Alcool à ajouter" value={`${fmt(c.alcoolL, 1)} L`} /><Kpi label="Volume après mutage" value={fmtL(c.volApresL)} /><Kpi label="TAV obtenu" value={`${fmt(c.tavObtenu, 2)} % vol`} />
            {c.sucresApres !== null ? <Kpi label="Sucres après mutage" value={`${fmt(c.sucresApres, 1)} g/L`} /> : null}{c.tavTotal !== null ? <Kpi label="TAV total" value={`${fmt(c.tavTotal, 2)} % vol`} /> : null}
          </div><p className="help mt-2">{`Calcul par simple addition des volumes. En réalité l’eau et l’alcool se resserrent : jusqu’à ${fmtL(mutageContraction(c))} de moins et un TAV un peu plus haut (jusqu’à ${fmt(mutageTavContracte(c), 2)} % vol). Jaugez la cuve pour recaler le volume.`}</p></div>
          : c && f.portionId ? <p className={cx('help', c.champ === 'tav' && 'text-warn')} data-mutage-manque={c.champ || 'dose'}>{c.msg}</p> : null}
        {(() => { const al = mutageVraisemblance(c); return al ? <div data-mutage-vraisemblance=""><Notice tone="warn">{al.msg}</Notice></div> : null; })()}{/* 0.204.0-alpha.1 (audit L4-11) */}
        {(() => { const al = p && !old ? catAlertes(db, R0, 'intrant', { sousType: 'mutage', portionId: f.portionId, date: f.date }) : []; return al.length ? <div data-cat-alertes={al.map((x) => x.type).join(' ')}><Notice tone="warn" title="Catégorie du vin">{al.map((x) => <div key={x.type}>{x.msg}</div>)}</Notice></div> : null; })()}{/* 0.204.0-alpha.1 */}
        {alertes.length ? <div data-mutage-alertes=""><Notice tone="warn" title="Cahier des charges">{alertes.map((a, i) => <div key={i}>{a.msg}</div>)}<div className="help mt-1">Alerte seulement : le mutage peut être enregistré.</div></Notice></div> : null}
        {FP.fin}
        <CF k="notes" label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></CF>
      </div></FormCfgCtx.Provider>{FP.editeur}
    </Sheet>
  );
}
// Pressoir › « 🍯 Tries » : bilan par parcelle et par trie
function TriesView() {
  const { db, camp } = useApp(); const B = useMemo(() => triesBilan(db, camp), [db, camp]);
  const etat = (id) => ((TRIE_ETATS.find((e) => e.id === id) || {}).label || id);
  return (
    <div className="space-y-4" data-tries="">
      <Aide id="tries" resume="Pesées marquées « trie n° », regroupées par parcelle.">
        <span>Pour les liquoreux et les vendanges tardives, chaque passage dans la parcelle est une trie : indiquez son numéro, la richesse en sucre et l’état des raisins dans la pesée (section « Trie »). Le bilan compare la richesse de chaque trie au minimum du cahier des charges de l’appellation de la parcelle (alerte seulement).</span>
      </Aide>
      {B.length ? <div className="flex justify-end"><ImprimerListe nom="tries" titre="Tries" sub={`Campagne ${camp.nom || ''}`} sections={() => B.map((P) => ({ titre: [P.parcelle || 'Parcelle non précisée', P.appellation].filter(Boolean).join(' · '), head: ['Trie', 'Dates', 'Kilos', 'Sucres', 'TAP', 'État'], rows: P.tries.map((t) => [`n° ${t.n}`, t.dates.map(fmtDate).join(', '), fmt(t.kg), t.sucres !== null ? `${fmt(t.sucres, 0)} g/L` : '—', t.tap !== null ? `${fmt(t.tap, 1)} % vol` : '—', t.etats.map(etat).join(', ')]) }))} /></div> : null}{/* 0.58.0-alpha.2 */}
      {!B.length ? <p className="help" data-tries-vide="">Aucune trie cette campagne : indiquez le n° de trie dans les pesées.</p> : B.map((P) => (
        <Sec key={P.parcelleId || '?'} title={P.parcelle || 'Parcelle non précisée'} data-tries-parcelle={P.parcelleId}>
          {P.appellation ? <p className="help"><span translate="no">{P.appellation}</span>{P.suMin !== null ? <span>{` · `}<span>{`richesse en sucre minimale ${fmt(P.suMin, 0)} g/L`}</span></span> : null}{P.tnMin !== null ? <span>{` · `}<span>{`TAV naturel minimal ${fmt(P.tnMin, 1)} % vol`}</span></span> : null}</p> : null}
          <Tbl rows={P.tries} cols={[
            { h: 'Trie', r: (t) => <b>{`n° ${t.n}`}</b> }, { h: 'Dates', r: (t) => t.dates.map(fmtDate).join(', ') }, { h: 'Kilos', cls: 'r', r: (t) => <span className="num">{fmt(t.kg)}</span> },
            { h: 'Sucres', cls: 'r', r: (t) => (t.sucres !== null ? <span className={cx('num', t.alertes.some((a) => a.type === 'sucres') && 'text-warn')}>{`${fmt(t.sucres, 0)} g/L`}</span> : '—') },
            { h: 'TAP', cls: 'r', r: (t) => (t.tap !== null ? <span className="num">{`${fmt(t.tap, 1)} % vol`}</span> : '—') }, { h: 'État', r: (t) => t.etats.map(etat).join(', ') }]} />
          {P.tries.some((t) => t.alertes.length) ? <div data-tries-alertes=""><Notice tone="warn" title="Cahier des charges">{P.tries.flatMap((t) => t.alertes).map((a, i) => <div key={i}>{a.msg}</div>)}</Notice></div> : null}
          <p className="help">{`Total : ${fmt(P.kg)} kg en ${P.tries.length} trie(s).`}</p>
        </Sec>))}
    </div>
  );
}
