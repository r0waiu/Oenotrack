/* ============ RAPPEL D'UN LOT, LOTS BLOQUÉS (0.190.0-alpha.1) ============
   Moteur : 25g-rappel-blocage.js. RappelVue (choix du lot, clients livrés, ce qui reste, liste à prévenir, exercice daté), pastille d'un lot
   bloqué, et confirmation demandée quand une saisie emploie ou expédie un lot bloqué : posée en un seul endroit (act, 90-app) pour tous les
   formulaires ; une fois le motif donné, le bouton de validation est actionné de nouveau et la confirmation est gardée avec la saisie. */
let BLOC_AUTORISATION = null; let BLOC_DEMANDER = null; const BLOC_CLICS = []; const BLOC_AUTORISATION_MS = 120000;
// appelée par act avant d'enregistrer : null = rien à confirmer (ou déjà confirmé), sinon refus provisoire et fenêtre de confirmation
function blocageIntercepter(avant, apres, uid) {
  if (!blocagesActifs(apres).length) return null; let U = [];
  try { U = blocUsagesNouveaux(avant, apres); } catch (e) { console.error(e); return null; }
  if (!U.length) return null; const A = BLOC_AUTORISATION;
  if (A && Date.now() < A.jusqua && U.every((u) => A.ids.includes(u.b.id))) { blocageConfirmer(U, A.motif, uid); BLOC_AUTORISATION = null; return null; }
  if (!BLOC_DEMANDER) return null; const bouton = [...BLOC_CLICS].reverse().find((b) => b && b.isConnected) || null; BLOC_DEMANDER({ usages: U, bouton, k: Date.now() });
  return fail('Lot bloqué : confirmez son emploi pour enregistrer.');
}
// une seule fois dans l'application : retient le dernier bouton actionné et montre la fenêtre
function BlocageHote() {
  const { db, toast } = useApp(); const [dem, setDem] = useState(null);
  useEffect(() => {
    BLOC_DEMANDER = setDem; const clic = (e) => { const b = e.target && e.target.closest ? e.target.closest('button') : null; if (!b || b.closest('[data-blocage-confirmer]')) return; BLOC_CLICS.push(b); if (BLOC_CLICS.length > 6) BLOC_CLICS.shift(); };
    document.addEventListener('click', clic, true); return () => { BLOC_DEMANDER = null; document.removeEventListener('click', clic, true); };
  }, []);
  if (!dem) return null;
  const confirmer = (motif) => {
    BLOC_AUTORISATION = { ids: dem.usages.map((u) => u.b.id), motif, jusqua: Date.now() + BLOC_AUTORISATION_MS }; const b = dem.bouton; setDem(null);
    if (b && b.isConnected && !b.disabled) setTimeout(() => b.click(), 60); else toast('Confirmation prise en compte : validez de nouveau la saisie.');
  };
  return <BlocageConfirmerSheet key={dem.k} db={db} usages={dem.usages} onClose={() => setDem(null)} onConfirmer={confirmer} />;
}
function BlocageConfirmerSheet({ db, usages, onClose, onConfirmer }) {
  const [motif, setMotif] = useState(''); const vus = new Set(); const L = usages.filter((u) => !vus.has(u.b.id) && vus.add(u.b.id)); const exp = usages.some((u) => u.nature === 'expedition');
  return (<Sheet title={exp ? 'Expédier un lot bloqué ?' : 'Employer un lot bloqué ?'} sub="Rien n’est encore enregistré" onClose={onClose} footer={<><Btn onClick={onClose} data-blocage-non="">Ne pas enregistrer</Btn><Btn kind="danger" disabled={!motif.trim()} onClick={() => onConfirmer(motif.trim())} data-blocage-oui="">{exp ? 'Expédier quand même' : 'Employer quand même'}</Btn></>}>
    <div className="space-y-3" data-blocage-confirmer="">
      {L.map((u) => <div key={u.b.id} className="card p-3"><b translate="no">{blocNom(db, u.b.kind, u.b.cibleId)}</b> <span className="text-sm text-ink2">{BLOC_KINDS[u.b.kind]}</span><div className="text-sm"><span>Motif du blocage :</span> <span translate="no">{u.b.motif}</span></div><div className="text-xs text-ink2">{`Bloqué le ${fmtDateHeure(u.b.le)}`}</div></div>)}
      <Field label="Pourquoi le faire quand même ?" help="Gardé avec la saisie et montré avec le lot bloqué."><TI value={motif} onChange={setMotif} aria-label="Motif de la confirmation" data-blocage-motif="" autoFocus maxLength={BLOC_MOTIF_MAX} /></Field>
    </div>
  </Sheet>);
}
// pastille d'un élément bloqué (rien sinon)
// 0.198.0-alpha.1 (audit E-M5) : la pastille ouvre « Lever le blocage » ; bouton = « 🔒 Bloquer… » quand rien n'est bloqué (fiche d'un lot, d'un lot fini)
function BlocageChip({ kind, id, bouton }) {
  const { db } = useApp(); const lect = useLectureSeule('trace'); const [ouvert, setOuvert] = useState(false); const b = blocageDe(db, kind, id); const stop = (e) => e.stopPropagation();
  const fiche = ouvert ? <span onClick={stop}>{b ? <LeverSheet b={b} onClose={() => setOuvert(false)} /> : <BloquerSheet items={[{ kind, id }]} titre={`Bloquer ${blocNom(db, kind, id)}`} onClose={() => setOuvert(false)} />}</span> : null;
  if (b) return <>{lect ? <Chip tone="bad" title={b.motif} data-blocage-chip={id}>🔒 bloqué</Chip> : <button type="button" className="chip chip-bad" title={b.motif} onClick={(e) => { stop(e); setOuvert(true); }} data-blocage-chip={id} data-blocage-lever-ouvrir="">🔒 bloqué</button>}{fiche}</>;
  return bouton && !lect ? <><Btn size="sm" kind="ghost" onClick={(e) => { stop(e); setOuvert(true); }} title="Avertir avant toute expédition ou tout emploi de ce lot" data-blocage-ouvrir={id}>🔒 Bloquer…</Btn>{fiche}</> : null;
}
// bloquer des éléments, avec leur motif
function BloquerSheet({ items, rappelId, motif0, titre, onClose }) {
  const { db, uid } = useApp(); const actF = useActFiche(); const [motif, setMotif] = useState(motif0 || ''); const libres = items.filter((i) => !blocageDe(db, i.kind, i.id)); const [sel, setSel] = useState(() => libres.map((i) => `${i.kind}|${i.id}`));
  const ok = () => { const L = libres.filter((i) => sel.includes(`${i.kind}|${i.id}`)); const r = actF((d) => blocagePoser(d, L, motif, { uid, rappelId }), `${L.length} lot(s) bloqué(s).`); if (r && r.ok) onClose(); };
  return (<Sheet title={titre || 'Bloquer ce qui reste'} sub="Une expédition ou un emploi demandera une confirmation" onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={ok} data-bloquer-ok="">🔒 Bloquer</Btn></>}>
    <div className="space-y-3" data-bloquer={libres.length}>
      <Field label="Motif" champ="motif"><TI value={motif} onChange={setMotif} aria-label="Motif du blocage" data-bloquer-motif="" maxLength={BLOC_MOTIF_MAX} placeholder="ex. rappel du fournisseur, résultat d’analyse attendu…" /></Field>
      <Group label="Lots à bloquer" champ="items"><div className="space-y-1">{libres.map((i) => { const k = `${i.kind}|${i.id}`; return <div key={k} data-bloquer-item={k}><Check checked={sel.includes(k)} onChange={(v) => setSel((S) => (v ? [...S, k] : S.filter((y) => y !== k)))} label={<span><b translate="no">{blocNom(db, i.kind, i.id)}</b> · <span>{BLOC_KINDS[i.kind]}</span></span>} /></div>; })}</div></Group>
      <p className="help">Rien n’est refusé : la personne qui emploie ou expédie un lot bloqué est avertie, donne son motif, et sa confirmation est gardée. Un simple déplacement d’une cuve à l’autre n’avertit pas.</p>
    </div>
  </Sheet>);
}
function LeverSheet({ b, onClose }) {
  const { db, uid } = useApp(); const actF = useActFiche(); const [motif, setMotif] = useState(''); const E = blocageEmplois(db, b.id);
  const ok = () => { const r = actF((d) => blocageLever(d, [b.id], motif, { uid }), 'Blocage levé.'); if (r && r.ok) onClose(); };
  return (<Sheet title="Lever le blocage" sub={blocNom(db, b.kind, b.cibleId)} onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={ok} data-lever-ok="">Lever le blocage</Btn></>}>
    <div className="space-y-3"><p className="text-sm"><span>Motif du blocage :</span> <span translate="no">{b.motif}</span></p>{E.length ? <p className="help">{`${E.length} emploi(s) confirmé(s) pendant le blocage.`}</p> : null}
      <Field label="Pourquoi est-il levé ?" champ="motif"><TI value={motif} onChange={setMotif} aria-label="Motif de la levée" data-lever-motif="" maxLength={BLOC_MOTIF_MAX} /></Field></div>
  </Sheet>);
}
// lots bloqués, en cours puis levés
function BlocagesSec() {
  const { db } = useApp(); const lect = useLectureSeule('trace'); const [lever, setLever] = useState(null); const [tout, setTout] = useState(false); const [vus, setVus] = useState(null);
  const L = blocages(db).slice().sort((a, b) => Number(!!a.leveLe) - Number(!!b.leveLe) || String(b.le).localeCompare(String(a.le))); const actifs = L.filter((b) => !b.leveLe); const V = tout ? L : actifs;
  return (<Sec title={`Lots bloqués (${actifs.length})`} data-blocages={actifs.length} right={L.length > actifs.length ? <Check checked={tout} onChange={setTout} label={`Voir aussi les blocages levés (${L.length - actifs.length})`} /> : null}>
    <TblCartes rows={V} empty="Aucun lot bloqué." cols={[
      { h: 'Lot', r: (b) => (b.kind === 'lot' ? <LotLink id={b.cibleId} /> : <b translate="no">{blocNom(db, b.kind, b.cibleId)}</b>) }, { h: 'Nature', r: (b) => BLOC_KINDS[b.kind] }, { h: 'Motif', r: (b) => <span translate="no">{b.motif}</span> },
      { h: 'Bloqué le', r: (b) => <span className="num">{fmtDate(String(b.le).slice(0, 10))}</span> },
      { h: 'Emplois confirmés', r: (b) => { const n = blocageEmplois(db, b.id).length; return n ? <button type="button" className="linkish" onClick={() => setVus(b)} data-blocage-emplois={n}>{fmt(n)}</button> : '—'; } },
      { h: 'État', r: (b) => (b.leveLe ? <span title={b.leveMotif}><Chip>{`levé le ${fmtDate(String(b.leveLe).slice(0, 10))}`}</Chip></span> : <Chip tone="bad">🔒 bloqué</Chip>) },
      { h: '', r: (b) => (!lect && !b.leveLe ? <Btn size="sm" onClick={() => setLever(b)} data-lever={b.id}>Lever…</Btn> : null) }]} />
    {lever ? <LeverSheet b={lever} onClose={() => setLever(null)} /> : null}
    {vus ? <Sheet title="Emplois confirmés" sub={blocNom(db, vus.kind, vus.cibleId)} onClose={() => setVus(null)}><RTable head={['Date', 'Opération', 'Motif', 'Par']} rows={blocageEmplois(db, vus.id).map((e) => [fmtDate(e.date), e.nom, e.motif, e.par ? utilisateurNom(db, e.par) : ''])} /></Sheet> : null}
  </Sec>);
}
// feuille imprimable d'un rappel : clients à prévenir, puis ce qui reste
function RappelFeuille({ E, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const out = useReportOutput(ref, `rappel-${todayISO()}`, { orientation: 'paysage', numeros: true }); const M = regMentions(db, { titre: 'Liste à prévenir' }).filter(([k]) => k !== 'Registre');
  return (<Sheet wide title="Liste à prévenir" sub={E.titre} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn><BoutonsSortie out={out} /></>}>
    <div className="fiche-scroll"><div ref={ref} className="report" data-rappel-impression=""><ReportHead title="Rappel d’un lot : liste à prévenir" sub={<span translate="no">{E.titre}</span>} />
      <table className="reg-garde"><tbody>{M.map(([k, v]) => <tr key={k}><th>{k}</th><td translate="no">{v}</td></tr>)}</tbody></table>
      <h3>Clients et destinataires livrés</h3><RegTableau id="rappel-clients" titres={RAPPEL_ENTETES} lignes={rappelListe(E)} tout vide="Aucune livraison des lots concernés." />
      <h3>Ce qui reste en cave et en stock</h3><RegTableau id="rappel-restes" titres={RAPPEL_RESTES_ENTETES} lignes={rappelRestes(E)} tout vide="Rien ne reste en cave ni en stock." />
      <RegSignatures /></div></div>
  </Sheet>);
}
// garder un exercice ou un rappel
function RappelSaveSheet({ E, secondes, onClose, onFait }) {
  const { uid, R } = useApp(); const actF = useActFiche(); const [f, set] = useDraft({ type: 'exercice', motif: '', conclusion: '' });
  const ok = () => { const r = actF((d) => rappelSave(d, R, { ...f, depart: E.depart, secondes }, uid), f.type === 'exercice' ? 'Exercice de traçabilité enregistré.' : 'Rappel enregistré.'); if (r && r.ok) onFait(r.id, f); };
  return (<FormSheet title="Garder ce résultat" sub={E.titre} onClose={onClose} onSave={ok}>
    <div className="space-y-3" data-rappel-form="">
      <Group label="Nature" champ="type"><div className="flex flex-wrap gap-2">{Object.keys(RAPPEL_TYPES).map((k) => <Btn key={k} kind={f.type === k ? 'primary' : undefined} aria-pressed={f.type === k} onClick={() => set('type', k)} data-rappel-type={k}>{RAPPEL_TYPES[k]}</Btn>)}</div></Group>
      <Field label={f.type === 'rappel' ? 'Motif du rappel' : 'Motif (facultatif)'} champ="motif"><TI value={f.motif} onChange={(v) => set('motif', v)} aria-label="Motif du rappel" maxLength={BLOC_MOTIF_MAX} data-rappel-motif="" /></Field>
      <Field label="Conclusion"><TA value={f.conclusion} onChange={(v) => set('conclusion', v)} rows={3} aria-label="Conclusion" placeholder="ex. tous les clients retrouvés en 2 minutes" /></Field>
      <p className="help">{`Gardé avec la date du jour, le temps mis (${rappelDureeTexte(secondes) || '—'}) et ce qui a été trouvé : ${E.resume.lots} lot(s), ${E.resume.clients} client(s).`}</p>
    </div>
  </FormSheet>);
}
// rappel d'un lot : depuis un lot de fournisseur, un lot de vin ou un lot fini
// 0.198.0-alpha.1 (audit E-m10) : `choix` = { prod, arrs } choisis dans Chercher › Intrant — un seul choix, un seul résumé : les actions en haut,
// la recherche (`children`) sans ses chiffres répétés, puis les clients livrés et ce qui reste
function RappelVue({ produitId, arrivageId, numLot, lotId, finiId, choix, children }) {
  const { db, R } = useApp(); const lect = useLectureSeule('trace'); const d0 = lotId ? { type: 'lot', id: lotId } : finiId ? { type: 'fini', id: finiId } : rappelDepartDe(db, { type: 'intrant', produitId, arrivageId, numLot });
  const [mode, setMode] = useState(d0 && d0.type !== 'intrant' ? 'vin' : 'intrant'); const [prod, setProd] = useState((d0 && d0.produitId) || ''); const [arrs, setArrs] = useState((d0 && d0.arrivageIds) || []); const [vin, setVin] = useState(d0 && d0.type !== 'intrant' ? `${d0.type}:${d0.id}` : '');
  const t0 = useRef(Date.now()); const [feuille, setFeuille] = useState(false); const [garder, setGarder] = useState(0); const [bloquer, setBloquer] = useState(null);
  const depart = choix ? { type: 'intrant', produitId: choix.prod, arrivageIds: choix.arrs } : mode === 'intrant' ? (prod ? { type: 'intrant', produitId: prod, arrivageIds: arrs } : null) : vin ? { type: vin.slice(0, vin.indexOf(':')), id: vin.slice(vin.indexOf(':') + 1) } : null;
  const E = useMemo(() => (depart ? rappelEtat(db, R, depart) : null), [db, R, mode, prod, arrs, vin, choix && choix.prod, choix && choix.arrs]); useEffect(() => { t0.current = Date.now(); }, [choix && choix.prod, choix && choix.arrs]);
  const prods = useMemo(() => (db.produits || []).filter((p) => (db.arrivages || []).some((a) => a.produitId === p.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr')), [db]);
  const vins = useMemo(() => [...(db.lots || []).filter((l) => l && l.code).map((l) => ({ value: `lot:${l.id}`, label: [l.code, l.designation].filter(Boolean).join(' · ') })), ...(db.lotsFinis || []).filter((f) => f && f.code).map((f) => ({ value: `fini:${f.id}`, label: [f.code, f.designation].filter(Boolean).join(' · ') }))].sort((a, b) => frCompareNum(a.label, b.label)), [db]);
  const changer = (fn) => { t0.current = Date.now(); fn(); }; const restes = E ? E.restes.filter((r) => !r.blocage) : []; const A = (db.arrivages || []).filter((a) => a && a.produitId === prod);
  return (<div className="space-y-5" data-rappel={E ? 'oui' : 'non'}>
    {choix ? null : <div className="panel space-y-3">
      <div className="flex flex-wrap gap-2" role="group" aria-label="Lot recherché"><Btn kind={mode === 'intrant' ? 'primary' : undefined} aria-pressed={mode === 'intrant'} onClick={() => changer(() => setMode('intrant'))} data-rappel-mode="intrant">Lot d’un fournisseur</Btn><Btn kind={mode === 'vin' ? 'primary' : undefined} aria-pressed={mode === 'vin'} onClick={() => changer(() => setMode('vin'))} data-rappel-mode="vin">Lot de vin ou de flacons</Btn></div>
      {mode === 'intrant' ? <div className="grid2"><Field label="Produit"><SI search value={prod} onChange={(v) => changer(() => { setProd(v); setArrs([]); })} placeholder="Choisir le produit…" options={prods.map((p) => ({ value: p.id, label: p.nom }))} aria-label="Produit rappelé" /></Field>
        <Group label="N° de lot du fournisseur (aucun coché : tous)">{prod ? <div className="flex flex-wrap gap-x-4 gap-y-1">{A.map((a) => <span key={a.id} data-rappel-arrivage={a.id}><Check checked={arrs.includes(a.id)} onChange={() => setArrs(arrs.includes(a.id) ? arrs.filter((x) => x !== a.id) : [...arrs, a.id])} label={`${a.numLot || 'sans n°'} (${fmtDate(a.date)})`} /></span>)}</div> : <span className="help">Choisissez d’abord le produit.</span>}</Group></div>
        : <Field label="Lot de vin ou lot fini"><SI search value={vin} onChange={(v) => changer(() => setVin(v))} placeholder="Choisir le lot…" options={vins} aria-label="Lot rappelé" /></Field>}
    </div>}
    {!E ? <Empty>Choisissez le lot à rappeler : les clients livrés et ce qui reste s’affichent aussitôt.</Empty> : <>
      {choix ? null : <div className="grid4"><Kpi label="Clients livrés" value={fmt(E.resume.clients)} sub={`${E.resume.livraisons} livraison(s)`} tone={E.resume.clients ? 'bad' : undefined} /><Kpi label="Lots concernés" value={fmt(E.resume.lots)} sub={`${E.resume.finis} lot(s) fini(s)`} /><Kpi label="Reste en cuve" value={fmtL(E.resume.resteL)} /><Kpi label="Flacons restants" value={fmt(E.resume.resteNb)} /></div>}
      {E.resume.sansNom ? <div data-rappel-sans-nom={E.resume.sansNom}><Notice tone="warn" title={`${E.resume.sansNom} livraison(s) sans destinataire`}>Complétez-les : ces personnes ne peuvent pas être prévenues.</Notice></div> : null}
      <div className="flex flex-wrap gap-2"><Btn kind="primary" onClick={() => setFeuille(true)} data-rappel-liste="">🖨 Liste à prévenir</Btn>{!lect ? <><Btn disabled={!restes.length} onClick={() => setBloquer({})} data-rappel-bloquer={restes.length}>{`🔒 Bloquer ce qui reste (${restes.length})…`}</Btn><Btn onClick={() => setGarder(Math.max(1, Math.round((Date.now() - t0.current) / 1000)))} data-rappel-garder="">⏱ Garder l’exercice ou le rappel…</Btn></> : null}</div>
      {children}
      <Sec title={`Clients et destinataires livrés (${E.clients.length})`}><div data-rappel-clients={E.clients.length} data-trace-livraisons={choix ? E.resume.livraisons : undefined}><TblCartes rows={E.clients.map((c, i) => ({ id: i, ...c }))} empty="Aucune livraison des lots concernés." cols={[{ h: 'Destinataire', r: (c) => (c.tiers ? <b translate="no">{c.tiers}</b> : <Chip tone="warn">non renseigné</Chip>) }, { h: 'Coordonnées', r: (c) => (c.contact ? <span translate="no">{c.contact}</span> : '—') }, { h: 'Livraisons', r: (c) => <span className="text-sm">{c.livraisons.map((x, i) => <span key={i} className="block"><span className="num">{fmtDate(x.date)}</span> · <span translate="no">{[x.lot, x.designation].filter(Boolean).join(' ')}</span> · <span>{regLivQte(x)}</span></span>)}</span> }, { h: 'Documents', r: (c) => (c.docs.length ? <span translate="no">{c.docs.join(' ; ')}</span> : '—') }]} /></div></Sec>
      <Sec title={`Ce qui reste en cave et en stock (${E.restes.length})`}><div data-rappel-restes={E.restes.length}><TblCartes rows={E.restes.map((r) => ({ ...r, cle: r.id, id: `${r.kind}|${r.id}` }))} empty="Rien ne reste en cave ni en stock." cols={[{ h: 'Lot', r: (r) => (r.kind === 'lot' ? <LotLink id={r.cle} /> : <b translate="no">{r.nom}</b>) }, { h: 'Désignation', r: (r) => <span translate="no">{r.designation}</span> }, { h: 'Nature', r: (r) => r.etat }, { h: 'Où', r: (r) => (r.lieu ? <span translate="no">{r.lieu}</span> : '—') }, { h: 'Quantité', cls: 'r', r: (r) => <span className="num">{[r.volL ? fmtL(r.volL) : '', r.nb ? `${fmt(r.nb)} flacon(s)` : '', r.qte ? `${fmt(r.qte, 2)} ${r.unite}` : ''].filter(Boolean).join(' · ')}</span> }, { h: 'État', r: (r) => (r.blocage ? <Chip tone="bad" title={r.blocage.motif}>🔒 bloqué</Chip> : <Chip>non bloqué</Chip>) }]} /></div></Sec>
    </>}
    {feuille ? <RappelFeuille E={E} onClose={() => setFeuille(false)} /> : null}
    {garder ? <RappelSaveSheet E={E} secondes={garder} onClose={() => setGarder(0)} onFait={(id, f) => { setGarder(0); if (f.type === 'rappel' && restes.length) setBloquer({ rappelId: id, motif: f.motif }); }} /> : null}
    {bloquer ? <BloquerSheet items={restes} rappelId={bloquer.rappelId} motif0={bloquer.motif} onClose={() => setBloquer(null)} /> : null}
  </div>);
}
// rappels et exercices gardés
function RappelsSec() {
  const { db } = useApp(); const L = (db.rappels || []).filter(Boolean).slice().sort((a, b) => String(b.le || b.date).localeCompare(String(a.le || a.date)));
  return (<Sec title={`Rappels et exercices gardés (${L.length})`} data-rappels={L.length}><TblCartes rows={L} empty="Aucun : faites un exercice de traçabilité au moins une fois par an." cols={[{ h: 'N°', r: (r) => <b translate="no">{r.numero}</b> }, { h: 'Date', r: (r) => <span className="num">{fmtDate(r.date)}</span> }, { h: 'Nature', r: (r) => <Chip tone={r.type === 'rappel' ? 'bad' : 'info'}>{RAPPEL_TYPES[r.type]}</Chip> }, { h: 'Lot recherché', r: (r) => <span translate="no">{r.titre}</span> }, { h: 'Temps', r: (r) => rappelDureeTexte(r.secondes) || '—' }, { h: 'Trouvé', r: (r) => `${num((r.resultat || {}).lots)} lot(s) · ${num((r.resultat || {}).clients)} client(s)` }, { h: 'Conclusion', r: (r) => <span translate="no">{r.conclusion || r.motif || '—'}</span> }]} /></Sec>);
}
