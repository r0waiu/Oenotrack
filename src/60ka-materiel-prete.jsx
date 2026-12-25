/* ============ FÛTS ET CAISSES-PALETTES PRÊTÉS, CONSIGNÉS OU LOUÉS — ÉCRANS (0.199.0-alpha.1) ============
   Moteur : 31f. Ligne « Prêt » de la fiche d'un contenant, liste « Prêts et retours » de la Cuverie (fûts, caisses-palettes…), retour
   noté en un geste. Aucun montant. « Ma journée » rappelle un retour dont la date est arrivée. */
function MpEtatChip({ x }) { const [l, t] = MP_ETATS[mpEtat(x)]; return <span data-mp-etat={mpEtat(x)}><Chip tone={t}>{x.renduLe ? `rendu le ${fmtDate(x.renduLe)}` : l}</Chip></span>; }
function MpForm({ id, contenantId, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const o = id ? mpDe(db, id) : null;
  const [f, setF] = useState(() => ({ contenantId: (o && o.contenantId) || contenantId || '', libelle: o ? o.libelle || '' : contenantId ? '' : 'Caisses-palettes', nb: o && o.nb ? String(o.nb) : '', sens: o ? o.sens : 'recu', type: o ? o.type : 'prete', partenaireId: (o && o.partenaireId) || '', tiers: (o && o.tiers) || '', date: o ? o.date : todayISO(), retourPrevu: (o && o.retourPrevu) || '', notes: (o && o.notes) || '' }));
  const [quoi, setQuoi] = useState(f.contenantId ? 'cont' : 'libre'); const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const fixe = !!contenantId;
  const save = () => { const r = act((d) => mpSave(d, { ...f, contenantId: quoi === 'cont' ? f.contenantId || '?' : '' }, id || null, uid), id ? 'Prêt corrigé.' : 'Prêt noté.'); if (r && r.ok) onClose(); };
  return (<FormSheet title={id ? 'Corriger le prêt' : 'Matériel prêté, consigné ou loué'} sub={fixe ? <span translate="no">{contName(db, contenantId)}</span> : 'Fût, caisses-palettes ou autre matériel.'} onClose={onClose} onSave={save}><div className="space-y-3" data-mp-form="">
    {fixe ? null : <Field label="Matériel"><SI plain value={quoi} onChange={setQuoi} options={[{ value: 'libre', label: 'Caisses-palettes ou autre matériel' }, { value: 'cont', label: 'Un fût ou un contenant de la cuverie' }]} aria-label="Matériel" data-mp-quoi="" /></Field>}
    {fixe ? null : quoi === 'cont' ? <Field label="Contenant" champ="contenantId"><SI value={f.contenantId} onChange={(v) => set('contenantId', v)} placeholder="Contenant…" options={contOptions(db, true)} aria-label="Contenant prêté" /></Field>
      : <G><Field label="Désignation" champ="libelle"><TI value={f.libelle} onChange={(v) => set('libelle', v)} aria-label="Désignation du matériel" data-mp-libelle="" /></Field><Field label="Nombre" champ="nb"><NI entier value={f.nb} onChange={(v) => set('nb', v)} placeholder="1" aria-label="Nombre" data-mp-nb="" /></Field></G>}
    <G><Field label="Sens"><SI plain value={f.sens} onChange={(v) => set('sens', v)} options={[{ value: 'recu', label: 'Reçu : à rendre' }, { value: 'donne', label: 'Confié : à récupérer' }]} aria-label="Sens du prêt" data-mp-sens="" /></Field>
      <Field label="Prêté, consigné ou loué" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={MP_TYPES.map(([value, label]) => ({ value, label }))} aria-label="Prêté, consigné ou loué" data-mp-type="" /></Field></G>
    <G><Field label="Partenaire" champ="partenaireId"><ApporteurSelect value={f.partenaireId} onChange={(v) => set('partenaireId', v)} /></Field>
      {f.partenaireId ? <div /> : <Field label="Ou un autre nom" help="Tonnelier, loueur, prestataire…"><TI value={f.tiers} onChange={(v) => set('tiers', v)} aria-label="Autre nom" data-mp-tiers="" /></Field>}</G>
    <G><Field label="Depuis le" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date du prêt" data-mp-date="" /></Field>
      <Field label="Retour prévu le" champ="retourPrevu" help="Facultatif ; rappelé dans « Ma journée » ce jour-là."><DI value={f.retourPrevu} onChange={(v) => set('retourPrevu', v)} aria-label="Retour prévu" data-mp-retour="" /></Field></G>
    <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
  </div></FormSheet>);
}
// retour noté : date (aujourd'hui proposée)
function MpRendreSheet({ id, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const x = mpDe(db, id); const [date, setDate] = useState(todayISO()); if (!x) return null;
  return (<FormSheet title="Noter le retour" sub={<span translate="no">{`${mpNom(db, x)} · ${mpTiers(db, x)}`}</span>} onClose={onClose} onSave={() => { const r = act((d) => mpRendre(d, id, date || '?', uid), 'Retour noté.'); if (r && r.ok) onClose(); }}>
    <div data-mp-rendre-form=""><Field label="Rendu le" champ="renduLe"><DI value={date} onChange={setDate} aria-label="Rendu le" data-mp-rendu-le="" /></Field></div></FormSheet>);
}
// fiche d'un contenant : prêt en cours, sinon « noter un prêt » (fûts et contenants en bois)
function MpContLigne({ c }) {
  const { db } = useApp(); const lect = useLectureSeule('cuverie'); const [f, setF] = useState(null); const [r, setR] = useState(null); const x = mpEnCours(db, c.id); if (!x && !contEstBois(db, c)) return null;
  return (<><dt>Prêt</dt><dd className="flex flex-wrap items-center gap-2" data-mp-cont={x ? x.id : ''}>
    {x ? <><span>{mpTypeNom(x.type)}</span><span translate="no">{mpTiers(db, x)}</span><span className="num">{fmtDate(x.date)}</span><Chip tone={mpEtat(x) === 'retard' ? 'bad' : 'info'}>{x.retourPrevu ? (x.sens === 'donne' ? `à récupérer le ${fmtDate(x.retourPrevu)}` : `à rendre le ${fmtDate(x.retourPrevu)}`) : mpSensNom(x.sens)}</Chip></> : <span className="text-ink2">Aucun</span>}
    {lect ? null : x ? <span className="no-print inline-flex flex-wrap gap-1"><Btn size="sm" onClick={() => setR(x.id)} data-mp-rendre={x.id}>✓ Rendu</Btn><Btn size="sm" onClick={() => setF({ id: x.id })} data-mp-corriger={x.id}>Modifier</Btn></span> : <Btn size="sm" className="no-print" onClick={() => setF({ contenantId: c.id })} data-mp-noter="">Prêté, consigné ou loué…</Btn>}
    {f ? <MpForm {...f} onClose={() => setF(null)} /> : null}{r ? <MpRendreSheet id={r} onClose={() => setR(null)} /> : null}</dd></>);
}
// Cuverie › « Prêts et retours »
function MaterielPreteSheet({ onClose }) {
  const { db, act } = useApp(); const lect = useLectureSeule('cuverie'); const suppr = useSupprimer(); const [f, setF] = useState(null); const [r, setR] = useState(null); const L = mpListe(db);
  const cols = [{ h: 'Matériel', r: (y) => <b translate="no" data-mp-ligne={y.id}>{y.nom}</b> }, { h: 'Sens', r: (y) => <span>{mpSensNom(y.x.sens)}</span> }, { h: 'Nature', r: (y) => <span>{mpTypeNom(y.x.type)}</span> }, { h: 'Partenaire', r: (y) => <span translate="no">{y.tiers}</span> },
    { h: 'Depuis le', r: (y) => <span className="num">{fmtDate(y.x.date)}</span> }, { h: 'Retour prévu', r: (y) => <span className="num">{y.x.retourPrevu ? fmtDate(y.x.retourPrevu) : '—'}</span> }, { h: 'État', r: (y) => <MpEtatChip x={y.x} /> },
    { h: '', r: (y) => (lect ? null : <LigneActions titre={y.nom} onModifier={() => setF({ id: y.id })} onSupprimer={() => suppr('Supprimer ce prêt ?', (d) => mpDelete(d, y.id), 'Prêt supprimé.', { corps: 'Pour un matériel revenu, notez plutôt son retour : la trace reste.' })} avant={y.x.renduLe ? <Btn size="sm" onClick={() => act((d) => mpRendre(d, y.id, ''), 'Prêt de nouveau en cours.')} data-mp-rouvrir={y.id}>Remettre en cours</Btn> : <Btn size="sm" kind="primary" onClick={() => setR(y.id)} data-mp-rendre={y.id}>✓ Rendu</Btn>} />) }];
  const sections = () => [{ head: ['Matériel', 'Sens', 'Nature', 'Partenaire', 'Depuis le', 'Retour prévu', 'Notes'], rows: L.ouverts.map((y) => [y.nom, mpSensNom(y.x.sens), mpTypeNom(y.x.type), y.tiers, fmtDate(y.x.date), y.x.retourPrevu ? fmtDate(y.x.retourPrevu) : '', y.x.notes || '']), vide: 'Rien à rendre ni à récupérer.' }];
  return (<Sheet wide title="Prêts et retours" sub="Fûts, caisses-palettes et autre matériel prêtés, consignés ou loués." onClose={onClose} footer={<><ImprimerListe nom="prets-retours" titre="Matériel à rendre ou à récupérer" sections={sections} /><Btn onClick={onClose}>Fermer</Btn>{lect ? null : <Btn kind="primary" onClick={() => setF({})} data-mp-nouveau="">＋ Prêt</Btn>}</>}>
    <div className="space-y-3" data-materiel-prete={L.ouverts.length}><Tbl rows={L.ouverts} id="prets-en-cours" perso={false} empty="Rien à rendre ni à récupérer." cols={cols} />
      {L.rendus.length ? <details data-mp-rendus={L.rendus.length}><summary className="cursor-pointer text-sm font-semibold">{`Rendus (${L.rendus.length})`}</summary><div className="mt-2"><Tbl rows={L.rendus} id="prets-rendus" perso={false} cols={cols} /></div></details> : null}</div>
    {f ? <MpForm {...f} onClose={() => setF(null)} /> : null}{r ? <MpRendreSheet id={r} onClose={() => setR(null)} /> : null}</Sheet>);
}
// bouton de la barre de la Cuverie
function MaterielPreteBtn() {
  const { db } = useApp(); const [o, setO] = useState(false); const L = mpListe(db).ouverts; const n = L.filter((x) => x.etat === 'retard' || x.etat === 'jour').length;
  return (<><Btn onClick={() => setO(true)} title="Fûts et caisses-palettes prêtés, consignés ou loués : ce qui est à rendre ou à récupérer" data-mp-ouvrir={L.length}>{L.length ? `📦 Prêts et retours (${L.length})` : '📦 Prêts et retours'}{n ? <span className="ml-1"><Chip tone="warn">{`${n} à rendre`}</Chip></span> : null}</Btn>{o ? <MaterielPreteSheet onClose={() => setO(false)} /> : null}</>);
}
