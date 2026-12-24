/* ============ CAVE › CAISSES & PUPITRES (0.146.0-alpha.1) ============
   Moteur : 16jt-caisses.js. Flacons rangés (sur lattes, sur pupitre, en caisses), pupitres et gyropalettes (emplacements de cave de type
   « Pupitre » ou « Gyropalette », capacité = places), suivi désactivable des caisses : références (type, matière, contenance par format),
   stock (possédées − occupées = libres), mouvements et inventaire. */

const CAISSE_FORMATS = () => TIRAGE_FORMATS.filter((x) => !x.mise && !x.genre);

function CaisseRefForm({ id, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const old = id ? caisseRefDe(db, id) : null;
  const [f, setF] = useState(() => ({ nom: old ? old.nom : '', type: old ? old.type : 'remuage', matiere: old ? old.matiere || '' : '', notes: old ? old.notes || '' : '', contenances: Object.fromEntries(Object.entries((old && old.contenances) || {}).map(([k, v]) => [k, String(v)])) }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => { const r = act((d) => caisseRefSave(d, f, id || null, uid), old ? 'Référence mise à jour.' : 'Référence créée.'); if (r && r.ok) onClose(r.id); };
  return (<FormSheet title={old ? 'Modifier la référence de caisse' : 'Nouvelle référence de caisse'} sub="Type, matière et nombre de flacons par caisse selon le format." onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-caisse-ref-form="">
      <G><Field label="Nom" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} placeholder="Caisse de remuage 500…" aria-label="Nom de la référence" /></Field>
        <Field label="Type" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={CAISSE_TYPES.map((x) => ({ value: x.id, label: x.label }))} aria-label="Type de caisse" /></Field></G>
      <G><Field label="Matière" champ="matiere"><SI plain value={f.matiere} onChange={(v) => set('matiere', v)} options={[{ value: '', label: 'Non précisée' }, ...CAISSE_MATIERES.map((x) => ({ value: x.id, label: x.label }))]} aria-label="Matière" /></Field>
        <Field label="Notes"><TI value={f.notes} onChange={(v) => set('notes', v)} /></Field></G>
      <Group label="Flacons par caisse selon le format" help="Laisser vide les formats que cette caisse ne reçoit pas.">
        <div className="grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }} data-caisse-contenances="">
          {CAISSE_FORMATS().map((x) => (<Field key={x.id} label={x.label} champ={`contenances.${x.id}`}><NI value={f.contenances[x.id] || ''} onChange={(v) => setF((y) => ({ ...y, contenances: { ...y.contenances, [x.id]: v } }))} aria-label={`Flacons par caisse — ${x.label}`} data-caisse-contenance={x.id} /></Field>))}
        </div>
      </Group>
    </div>
  </FormSheet>);
}

function CaisseMouvForm({ id, preset, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const old = id ? caisseMouvs(db).find((m) => m.id === id) : null;
  const [f, setF] = useState(() => (old ? { refId: old.refId, date: old.date, type: old.type, qty: hasNum(old.qty) ? String(old.qty) : '', compte: hasNum(old.compte) ? String(old.compte) : '', motif: old.motif || '' }
    : { refId: (preset && preset.refId) || (caisseRefsOptions(db)[0] || {}).id || '', date: todayISO(), type: (preset && preset.type) || 'entree', qty: '', compte: '', motif: '' }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => { const r = act((d) => caisseMouvSave(d, getR(d, f.date), f, id || null, uid), old ? 'Mouvement mis à jour.' : 'Mouvement enregistré.'); if (r && r.ok) onClose(true); };
  return (<FormSheet title={old ? 'Modifier le mouvement de caisses' : 'Mouvement de caisses'} sub="Entrée (achat, retour), sortie (casse, vente, prêt) ou inventaire des caisses vides." onClose={() => onClose(false)} onSave={save}>
    <div className="space-y-3" data-caisse-mouv-form="">
      <G><Field label="Référence" champ="refId"><SI plain value={f.refId} onChange={(v) => set('refId', v)} options={caisseRefsOptions(db, f.refId).map((x) => ({ value: x.id, label: x.nom }))} aria-label="Référence de caisse" /></Field>
        <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} /></Field></G>
      <G><Field label="Mouvement" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={CAISSE_MOUV_TYPES.map((x) => ({ value: x.id, label: x.label }))} aria-label="Type de mouvement" /></Field>
        {f.type === 'inventaire' ? <Field label="Caisses vides comptées" champ="compte" help="Les caisses occupées par des flacons sont comptées d’après la cave."><NI entier value={f.compte} onChange={(v) => set('compte', v)} aria-label="Caisses vides comptées" data-caisse-mouv-compte="" /></Field>
          : <Field label="Nombre de caisses" champ="qty"><NI value={f.qty} onChange={(v) => set('qty', v)} aria-label="Nombre de caisses" data-caisse-mouv-qty="" /></Field>}</G>
      <Field label="Motif"><TI value={f.motif} onChange={(v) => set('motif', v)} placeholder="Achat, casse, prêt…" /></Field>
    </div>
  </FormSheet>);
}

function CaissesInventaireSheet({ onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const [date, setDate] = useState(todayISO()); const [C, setC] = useState({});
  const R = useMemo(() => getR(db, date), [db, date]); const E = useMemo(() => caissesEtat(db, R, date), [db, R, date]);
  const save = () => { const r = act((d) => caissesInventaire(d, getR(d, date), { date, comptes: C }, uid), 'Inventaire des caisses enregistré.'); if (r && r.ok) onClose(); };
  return (<FormSheet title="Inventaire des caisses" sub="Comptez les caisses vides : les caisses occupées sont calculées d’après les flacons en cave ; seuls les écarts sont enregistrés." onClose={onClose} onSave={save} saveLabel="Enregistrer les écarts">
    <div className="space-y-3" data-caisses-inventaire={E.length}>
      <Field label="Date" champ="date"><DI value={date} onChange={setDate} /></Field>
      <Tbl rows={E.map((x) => ({ ...x, id: x.ref.id }))} perso={false} empty="Aucune référence de caisse." cols={[
        { h: 'Référence', r: (x) => <span translate="no">{x.ref.nom}</span> }, { h: 'Occupées', cls: 'r', r: (x) => <span className="num">{fmt(x.occupees)}</span> },
        { h: 'Vides attendues', cls: 'r', r: (x) => <span className="num">{fmt(Math.max(0, x.libres))}</span> },
        { h: 'Vides comptées', r: (x) => <span data-champ={`comptes.${x.ref.id}`}><NI value={C[x.ref.id] || ''} onChange={(v) => setC((y) => ({ ...y, [x.ref.id]: v }))} aria-label={`Caisses vides comptées — ${x.ref.nom}`} data-caisse-inv={x.ref.id} /></span> },
        { h: 'Écart', cls: 'r', r: (x) => { const v = C[x.ref.id]; if (!hasNum(v)) return null; const ec = num(v) - x.libres; return <span className={cx('num', ec && 'text-bad')} data-caisse-inv-ecart={x.ref.id}>{ec > 0 ? `+${fmt(ec)}` : fmt(ec)}</span>; } }]} />
    </div>
  </FormSheet>);
}

function CaissesVue({ onForm }) {
  const { db, R, uid, camp, act } = useApp(); const lect = useLectureSeule('cave'); const suppr = useSupprimer();
  const creerLieu = useCreerLieu(); const ouvrirEmp = (d) => { if (!creerLieu.ouvrir({ quoi: d.serie ? 'serie' : 'emp', id: d.id, preset: d.preset })) setEmp(d); }; // 0.162.0-alpha.1 : Paramètres › Lieux
  const [refForm, setRefForm] = useState(null); const [mouv, setMouv] = useState(null); const [inv, setInv] = useState(false); const [emp, setEmp] = useState(null);
  const suivi = caissesActif(db); const today = todayISO();
  const rang = useMemo(() => caveRangements(db, R), [db, R]); const pup = useMemo(() => pupitresEtat(db, R), [db, R]);
  const etat = useMemo(() => (suivi ? caissesEtat(db, R, today) : []), [db, R, suivi, today]); const manque = etat.filter((x) => x.libres < 0);
  const mouvs = useMemo(() => caisseMouvs(db).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)), [db]);
  const nbCaisses = sum(Object.values(rang.caisses), (x) => x.caisses);
  const saisir = (catId) => onForm({ type: catId });
  return (<div data-caisses-vue="">
    <div className="mb-5 grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(150px,1fr))' }}>
      <Kpi label="Sur lattes ou en tas" value={fmt(rang.vrac)} sub="flacons" />
      <Kpi label="Sur pupitre" value={fmt(rang.pupitre)} sub="flacons" />
      <Kpi label="En caisses" value={fmt(sum(Object.values(rang.caisses), (x) => x.nb))} sub={`${fmt(nbCaisses)} caisse(s)`} />
    </div>
    <Sec title="Ranger les flacons" data-vg="caisses-saisir" right={camp.figee ? <Chip tone="bad">Campagne figée : saisie impossible</Chip> : null}>
      <div className="flex flex-wrap gap-2">
        {['mise_pupitre', 'mise_caisse', 'mise_gyropalette'].map((id) => { const d = opDef(db, id); if (!d || d.masque) return null; return <Btn key={id} disabled={lect || camp.figee} onClick={() => saisir(id)} data-caisses-op={id}>{d.icone ? `${d.icone} ` : ''}{d.label}</Btn>; })}
      </div>
      <p className="help">Le tirage, le remuage et les autres étapes de cave proposent aussi le rangement des flacons (sur pupitre, en caisses).</p>
      {Object.keys(rang.caisses).length ? <div className="mt-2 flex flex-wrap gap-1" data-caisses-types="">{Object.entries(rang.caisses).map(([k, x]) => <Chip key={k} data-caisses-type={k}><span>📦 </span><span className="num">{fmt(x.caisses)}</span>{' × '}<span>{caisseTypeNom(k)}</span>{' : '}<span className="num">{fmt(x.nb)}</span><span> flacons</span></Chip>)}</div> : null}
    </Sec>
    <Sec title="Pupitres et gyropalettes" data-pupitres={pup.pupitres.length} right={lect ? null : <div className="flex flex-wrap gap-1">
      <Btn size="sm" onClick={() => ouvrirEmp({ preset: { genre: 'pupitre' } })} data-pupitre-nouveau="">＋ Pupitre</Btn>
      <Btn size="sm" onClick={() => ouvrirEmp({ serie: true, preset: { genre: 'pupitre', prefixe: 'Pupitre ' } })} data-pupitres-serie="">＋ Série de pupitres</Btn>
      <Btn size="sm" onClick={() => ouvrirEmp({ preset: { genre: 'gyropalette' } })} data-gyropalette-nouvelle="">＋ Gyropalette</Btn></div>}>
      <Tbl rows={pup.pupitres.map((x) => ({ ...x, id: x.e.id }))} id="pupitres" perso={false} empty="Aucun pupitre ni gyropalette : créez-les ici (ce sont des emplacements de cave de type « Pupitre » ou « Gyropalette »)." cols={[
        { h: 'Pupitre ou gyropalette', r: (x) => <span translate="no" data-pupitre={x.e.id}>{x.chemin}</span> }, { h: 'Type', r: (x) => <span>{emplacementGenreNom(x.genre)}</span> },
        { h: 'Places', cls: 'r', r: (x) => <span className="num">{x.places === null ? '—' : fmt(x.places)}</span> }, { h: 'Flacons', cls: 'r', r: (x) => <span className="num">{fmt(x.occupes)}</span> },
        { h: 'Places libres', cls: 'r', r: (x) => (x.libres === null ? '—' : <span className={cx('num', x.libres < 0 && 'text-bad')} data-pupitre-libres={x.libres}>{fmt(x.libres)}</span>) },
        { h: '', r: (x) => (lect ? null : <LigneActions titre={x.chemin} onModifier={() => ouvrirEmp({ id: x.e.id })} />) }]} />
      {pup.sansPlace ? <p className="help" data-pupitres-sans-place={pup.sansPlace}>{`${fmt(pup.sansPlace)} flacon(s) sur pupitre sans emplacement précisé.`}</p> : null}
    </Sec>
    <PalettesSec onForm={onForm} ouvrirEmp={ouvrirEmp} />{/* 0.175.0-alpha.1 */}
    <Sec title="Suivi des caisses" data-caisses-suivi={suivi ? 'actif' : 'inactif'} right={lect ? null : <span data-caisses-actif=""><Check checked={suivi} onChange={(v) => act((d) => caissesActiver(d, v, uid), v ? 'Suivi des caisses activé.' : 'Suivi des caisses désactivé.')} label="Suivre les caisses (références, stock, inventaire)" /></span>}>
      {!suivi ? <p className="help">Facultatif : activez le suivi pour décrire vos références de caisses (type, matière, flacons par caisse selon le format), connaître les caisses possédées, occupées et libres, et faire l’inventaire.</p> : <>
        {manque.length ? <Notice tone="bad"><span data-caisses-manque={manque.length}>{`Plus de caisses occupées que de caisses possédées : ${manque.map((x) => x.ref.nom).join(', ')}. Enregistrez une entrée ou un inventaire.`}</span></Notice> : null}
        {lect ? null : <div className="mb-2 flex flex-wrap gap-1">
          <Btn size="sm" onClick={() => setRefForm({})} data-caisse-ref-nouvelle="">＋ Référence de caisse</Btn>
          <Btn size="sm" disabled={!etat.length} onClick={() => setMouv({})} data-caisse-mouv-nouveau="">＋ Mouvement de caisses</Btn>
          <Btn size="sm" disabled={!etat.length} onClick={() => setInv(true)} data-caisses-inventaire-ouvrir="">📋 Inventaire des caisses</Btn></div>}
        <Tbl rows={etat.map((x) => ({ ...x, id: x.ref.id }))} id="caisses-refs" perso={false} empty="Aucune référence de caisse." cols={[
          { h: 'Référence', r: (x) => <span translate="no" data-caisse-ref={x.ref.id}>{x.ref.nom}</span> }, { h: 'Type', r: (x) => <span>{caisseTypeNom(x.ref.type)}</span> },
          { h: 'Flacons par caisse', r: (x) => <span className="text-sm">{Object.entries(x.ref.contenances || {}).map(([k, v], i) => <span key={k} className="whitespace-nowrap">{i ? ' · ' : ''}<span>{(tirageFormat(k) || {}).label || k}</span>{' '}<span className="num">{fmt(v)}</span></span>)}</span> },
          { h: 'Possédées', cls: 'r', r: (x) => <span className="num" data-caisse-possedees={x.ref.id}>{fmt(x.possedees)}</span> }, { h: 'Occupées', cls: 'r', r: (x) => <span className="num" data-caisse-occupees={x.ref.id}>{fmt(x.occupees)}</span> },
          { h: 'Libres', cls: 'r', r: (x) => <span className={cx('num', x.libres < 0 && 'text-bad')} data-caisse-libres={x.ref.id}>{fmt(x.libres)}</span> },
          { h: '', r: (x) => (lect ? null : <LigneActions titre={x.ref.nom} onModifier={() => setRefForm({ id: x.ref.id })} onSupprimer={caisseRefUsage(db, x.ref.id).total ? null : () => suppr('Supprimer la référence de caisse ?', (d) => caisseRefDelete(d, x.ref.id), 'Référence supprimée.')}>
            {(fermer) => <MenuItem onClick={() => { fermer(); act((d) => caisseRefMasquer(d, x.ref.id, true), 'Référence masquée.'); }} data-caisse-ref-masquer="">Masquer</MenuItem>}</LigneActions>) }]} />
        <h4 className="lbl mt-4">Mouvements de caisses</h4>
        <Tbl rows={mouvs} id="caisses-mouvements" dates={(m) => m.date} periodeDefaut="tout" empty="Aucun mouvement de caisses." data-caisses-mouvements={mouvs.length} cols={[
          { h: 'Date', r: (m) => <span className="num">{fmtDate(m.date)}</span> }, { h: 'Référence', r: (m) => <span translate="no">{(caisseRefDe(db, m.refId) || {}).nom || '—'}</span> },
          { h: 'Mouvement', r: (m) => <span>{(CAISSE_MOUV_TYPES.find((x) => x.id === m.type) || {}).label || m.type}</span> },
          { h: 'Caisses', cls: 'r', r: (m) => { const e = caisseMouvEffet(m); return <span className="num" data-caisse-mouv-effet={m.id}>{e > 0 ? `+${fmt(e)}` : fmt(e)}</span>; } },
          { h: 'Motif', r: (m) => <span className="text-sm" translate="no">{m.motif || ''}</span> },
          { h: '', r: (m) => (lect ? null : <LigneActions titre={fmtDate(m.date)} onModifier={() => setMouv({ id: m.id })} onSupprimer={() => suppr('Supprimer ce mouvement de caisses ?', (d) => caisseMouvDelete(d, m.id), 'Mouvement supprimé.')} />) }]} />
      </>}
    </Sec>
    {refForm ? <CaisseRefForm id={refForm.id} onClose={() => setRefForm(null)} /> : null}
    {mouv ? <CaisseMouvForm id={mouv.id} preset={mouv.preset} onClose={() => setMouv(null)} /> : null}
    {inv ? <CaissesInventaireSheet onClose={() => setInv(false)} /> : null}
    {emp && emp.serie ? <EmplacementsSerieForm preset={emp.preset} onClose={() => setEmp(null)} /> : emp ? <EmplacementForm id={emp.id} preset={emp.preset} onClose={() => setEmp(null)} /> : null}
  </div>);
}
