/* ============ CERTIFICATS NSF ET CONSOMMABLES DE PRODUCTION (0.163.0-alpha.1) — moteur : 16qc-nsf-consommables.js ============
   Champs du formulaire d'un produit de maintenance, état et vérification dans l'annuaire officiel, synthèse imprimable ; famille
   « Consommables de production » et matériel qui emploie un produit. Le lien vers l'annuaire s'ouvre dans un nouvel onglet : rien n'est envoyé. */
function NsfChip({ p, court }) {
  const { db } = useApp(); const e = nsfEtat(db, p); if (e.k === 'sansobjet') return null;
  return <span data-nsf-etat={e.k}><Chip tone={e.tone} title={e.label}>{court ? (e.k === 'ok' ? 'NSF vérifié' : e.k === 'manquant' ? 'NSF manquant' : e.k === 'absent' ? 'NSF introuvable' : e.k === 'numero' ? 'NSF : n° à saisir' : e.k === 'divergent' ? 'NSF à corriger' : 'NSF à vérifier') : e.label}</Chip></span>;
}
const NSF_CODES_COURANTS = ['H1', 'H2', '3H', 'HT1', 'S3', 'S4', 'K3'];
// catégorie, n° et date du certificat (formulaire d'un produit)
function NsfChamps({ f, setF }) {
  const C = nsfCodesNorm(f.nsfCodes || []); const autres = NSF_CODES.filter(([c]) => !NSF_CODES_COURANTS.includes(c));
  // une catégorie de lubrifiant donne la classe alimentaire (donc l'aptitude au contact) quand elle n'est pas renseignée
  const basculer = (c) => setF((x) => { const L = nsfCodesNorm(x.nsfCodes || []); const n = L.includes(c) ? L.filter((y) => y !== c) : nsfCodesNorm([...L, c]); const cl = !x.classeAlim && n.map((y) => NSF_CLASSES[y]).find(Boolean); const ca = (NSF_CODES.find((y) => y[0] === c) || [])[2];
    return { ...x, nsfCodes: n, ...(cl ? { classeAlim: cl, contactAlimentaire: maintClasseContact(cl) } : !ON_VAL(x.contactAlimentaire) && ca && n.includes(c) ? { contactAlimentaire: ca } : {}) }; });
  return (<Group label="Certificat NSF" champ="nsfCodes" help="Repris du certificat quand vous déposez le document. Le n° de la société (« Company No ») n’est pas celui du produit."><div className="space-y-3" data-nsf-champs="">
    <div className="flex flex-wrap items-center gap-1.5">{NSF_CODES_COURANTS.map((c) => <button key={c} type="button" className={cx('opr-tog', C.includes(c) && 'on')} aria-pressed={C.includes(c)} title={nsfCodeLib(c)} onClick={() => basculer(c)} data-nsf-code={c}><span translate="no">{c}</span></button>)}
      {C.filter((c) => !NSF_CODES_COURANTS.includes(c)).map((c) => <button key={c} type="button" className="opr-tog on" aria-pressed title={nsfCodeLib(c)} onClick={() => basculer(c)} data-nsf-code={c}><span translate="no">{c}</span></button>)}
      <ListeSelect className="inp" style={{ width: 'auto', maxWidth: 260 }} value="" onChange={(e) => { if (e.target.value) basculer(e.target.value); }} aria-label="Autre catégorie NSF"><option value="">Autre catégorie…</option>{autres.filter(([c]) => !C.includes(c)).map(([c, l]) => <option key={c} value={c}>{`${c} — ${traduire(l)}`}</option>)}</ListeSelect></div>
    {C.length ? <p className="help">{C.map((c) => <span key={c} className="mr-3 inline-block"><b translate="no">{c}</b> <span>{nsfCodeLib(c)}</span></span>)}</p> : null}
    <G><Field label="N° d’enregistrement NSF" champ="nsfNumero"><TI value={f.nsfNumero || ''} onChange={(v) => setF((x) => ({ ...x, nsfNumero: v }))} placeholder="ex. 123456" aria-label="N° d’enregistrement NSF" /></Field><Field label="Date du certificat NSF" champ="nsfLe"><DI value={f.nsfLe || ''} onChange={(v) => setF((x) => ({ ...x, nsfLe: v }))} aria-label="Date du certificat NSF" /></Field></G></div></Group>);
}
// fiche d'un produit : état, certificat, vérification dans l'annuaire
function NsfFicheBloc({ p, onModifier, module }) {
  const { db, act, uid } = useApp(); const e = nsfEtat(db, p); if (e.k === 'sansobjet') return null; const ecr = peutModule(db, uid, module || 'equipements', 'ecriture'); const v = e.verif;
  const verifier = (etat) => act((d) => nsfVerifier(d, p.id, etat, uid), etat === 'trouve' ? 'Vérification enregistrée : produit toujours dans l’annuaire NSF.' : 'Vérification enregistrée : produit introuvable dans l’annuaire NSF.');
  return (<div className="card mb-4 p-4" data-nsf-fiche={p.id}><div className="mb-2 flex flex-wrap items-center gap-2"><h3 className="font-semibold">Certificat NSF</h3><NsfChip p={p} /></div>
    <dl className="kv">{e.codes.length ? <><dt>Catégorie</dt><dd>{e.codes.map((c) => <div key={c}><b translate="no">{c}</b> <span className="text-ink2">{nsfCodeLib(c)}</span></div>)}</dd></> : null}<dt>N° d’enregistrement</dt><dd>{e.numero ? <span translate="no" data-nsf-numero="">{e.numero}</span> : <span className="text-bad">non saisi</span>}</dd>{isoOK(p.nsfLe) ? <><dt>Certificat du</dt><dd>{fmtDate(p.nsfLe)}</dd></> : null}
      <dt>Document</dt><dd>{e.docs ? 'certificat joint' : 'aucun certificat joint'}</dd><dt>Dernière vérification</dt><dd>{v ? <><span>{fmtDate(v.le)}</span>{v.par ? <span translate="no">{` · ${utilisateurNom(db, v.par)}`}</span> : null}{e.prochaine ? <span className="block text-xs text-ink2">{`à revérifier à partir du ${fmtDate(e.prochaine)}`}</span> : null}</> : 'jamais'}</dd></dl>
    <div className="mt-3 flex flex-wrap items-center gap-2"><a className="btn btn-sm" href={NSF_ANNUAIRE} target="_blank" rel="noopener noreferrer" data-nsf-annuaire="">Ouvrir l’annuaire NSF ↗</a>
      {ecr ? (e.numero ? <><Btn size="sm" kind="primary" onClick={() => verifier('trouve')} data-nsf-trouve="">✓ Trouvé aujourd’hui</Btn><Btn size="sm" onClick={() => verifier('absent')} data-nsf-absent="">Introuvable</Btn></> : <Btn size="sm" onClick={onModifier}>Saisir le n°</Btn>) : null}{ecr ? <NsfRechercheBtn p={p} /> : null /* 0.197.0-alpha.1 */}</div>
    <p className="help mt-2">Un certificat NSF n’a pas de date de fin : il vaut tant que le produit figure dans l’annuaire. Cherchez-le par son n° ou son nom, puis notez le résultat.</p></div>);
}
function NsfSyntheseSheet({ onClose }) {
  const { db, act, uid, toast } = useApp(); const ref = useRef(null); const [tous, setTous] = useState(false); const out = useReportOutput(ref, 'certificats-nsf', { orientation: 'paysage' }); const L = nsfSynthese(db, null, { nsf: !tous }); const A = nsfATraiter(db); const regler = ['equipements', 'hygiene', 'params'].some((m) => peutModule(db, uid, m, 'ecriture'));
  const excel = () => drExporterExcel([{ nom: 'Certificats NSF', lignes: [NSF_SYNTHESE_ENTETES, ...L.map((x) => x.cells)] }], 'certificats-nsf', toast, '');
  return (<Sheet wide title="Certificats NSF" sub="Produits de maintenance et consommables de production" onClose={onClose} footer={<><Btn onClick={excel} className="mr-auto" data-nsf-excel="">⬇ Exporter (Excel)</Btn><BoutonsSortie out={out} /></>}>
    <div className="no-print mb-3 flex flex-wrap items-center gap-4"><Check checked={tous} onChange={setTous} label="Inclure les produits sans classe NSF" />
      <label className="flex items-center gap-2 text-sm"><span>Revérifier dans l’annuaire tous les</span><span style={{ width: 70 }}><NIB valeur={nsfReglage(db).mois} onValide={(v) => act((d) => nsfReglageSet(d, { mois: v }, uid), 'Délai de vérification enregistré.')} disabled={!regler} aria-label="Délai de vérification (mois)" /></span><span>mois</span></label></div>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-nsf-synthese={L.length}>
      <ReportHead title="Certificats NSF des produits de maintenance et consommables" sub={`Au ${fmtDate(todayISO())} — ${L.length} produit(s), ${A.length} à traiter`} />
      <RTable head={NSF_SYNTHESE_ENTETES} rows={L.map((x) => x.cells.map((c, i) => (i === 0 || i === 3 || i === 11 ? <span translate="no">{c}</span> : c)))} empty="Aucun produit annoncé NSF." />
      <p className="muted">Un certificat NSF n’a pas d’échéance ; la vérification consiste à retrouver le produit dans l’annuaire officiel (nsfwhitebook.org).</p>
    </div></div></Sheet>);
}
// famille d'un produit : liste et formulaire
function MaintFamilleChoix({ value, onChange, tous, compte }) {
  const O = [...(tous ? [['', 'Tous']] : []), ...MAINT_FAMILLES];
  return (<div className="flex flex-wrap gap-1.5" role="group" aria-label="Famille de produits" data-maint-famille={value || 'tous'}>{O.map(([v, l]) => <button key={v || 'tous'} type="button" className={cx('opr-tog', (value || '') === v && 'on')} aria-pressed={(value || '') === v} onClick={() => onChange(v)} data-maint-famille-choix={v || 'tous'}><span>{l}</span>{compte ? <span className="num">{` (${compte(v)})`}</span> : null}</button>)}</div>);
}
// matériel qui emploie le produit
function MaintMaterielChoix({ value, onChange }) {
  const { db } = useApp(); const V = Array.isArray(value) ? value : []; const O = equipementsProposes(db, V); const nom = (id) => { const x = O.find((e) => e.id === id); return x ? equipLibelle(x) : id; };
  return (<div data-maint-materiel={V.length}><div className="mb-1 flex flex-wrap gap-1">{V.map((id) => <span key={id} className="chip"><span translate="no">{nom(id)}</span> <button type="button" className="linkish" onClick={() => onChange(V.filter((x) => x !== id))} aria-label={`Retirer ${nom(id)}`} data-maint-materiel-retirer={id}>✕</button></span>)}</div>
    {O.length ? <Combo value="" onChange={(v) => { if (v && !V.includes(v)) onChange([...V, v]); }} options={O.filter((e) => !V.includes(e.id)).map((e) => ({ value: e.id, label: equipLibelle(e) }))} placeholder="＋ Ajouter un matériel…" aria-label="Ajouter un matériel" /> : <p className="help">Aucun matériel dans le parc : ajoutez-le dans Équipements › Parc.</p>}</div>);
}
// fiche d'un matériel : produits et consommables qu'il emploie
function EquipProduitsPrevus({ e, onProduit }) {
  const { db } = useApp(); const L = equipProduitsPrevus(db, e.id); if (!L.length) return null;
  return (<Sec title={`Produits et consommables employés (${L.length})`} className="no-print mt-5"><ul className="divide-y divide-[var(--line)] text-sm" data-equip-produits-prevus={L.length}>{L.map((p) => <li key={p.id} className="flex flex-wrap items-center gap-2 py-1.5" data-equip-produit-prevu={p.id}>
    <button type="button" className="linkish text-left" onClick={() => onProduit(p.id)}><b translate="no">{p.nom}</b></button>{p.reference ? <span className="text-xs text-ink2" translate="no">{p.reference}</span> : null}<Chip>{p.nature ? hygLib(PMAINT_NATURES, p.nature) : maintFamilleLib(p)}</Chip><NsfChip p={p} court />
    {p.suiviStock ? <span className={cx('num ml-auto text-xs', maintStockBas(db, p) ? 'text-bad' : 'text-ink2')} translate="no">{`${fmt(maintStock(db, p.id), 2)} ${p.unite || 'u'}`}</span> : null}</li>)}</ul></Sec>);
}
