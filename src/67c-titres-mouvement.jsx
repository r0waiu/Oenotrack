/* ============ TITRES DE MOUVEMENT GAMMA 2 : MVV, DAE, DSA (0.130.0-alpha.1) ============
   Registres › « 🚚 Titres de mouvement » : réglages de l'expéditeur, liste, formulaire, fiche avec ses contrôles, fichier à
   déposer soi-même dans Gamma 2 (« Intégration DTI+ »), dépôt noté avec le n° rendu par la douane. Lien dans les deux sens
   avec le journal : « Préparer le titre » depuis une sortie de cave, une entrée de moûts (enlèvement à la propriété) ou une
   mise en carton ; « Enregistrer la sortie de cave » depuis un titre. Moteur : 16ye-titres-mouvement.js.
   0.186.0-alpha.1 : MVV de raisins depuis les pesées, pièces jointes, documents cités dans un DAE, prix d'un DSA, titre montré dans
   l'opération (moteur : 16yea-titres-restes.js). Document expérimental (`titresMouvement`) : rien n'est jamais envoyé à la douane par Œnotrack. */

const tmFr = (v) => (v === null || v === undefined || v === '' ? '' : String(v).replace('.', ','));
const tmCleLigne = () => `k${Math.random().toString(36).slice(2, 9)}`;
const TM_ARTICLE_NOMBRES = ['poidsBrut', 'poidsNet', 'refracto', 'sucre', 'nbRecipients', 'contenance', 'volumeHL', 'quantiteL', 'tav', 'prix'];
const tmArticleForm = (a) => { const x = { cle: tmCleLigne(), ...a }; TM_ARTICLE_NOMBRES.forEach((k) => { if (x[k] !== undefined) x[k] = tmFr(x[k]); }); x.colis = (a.colis || []).map((c) => ({ ...c, nb: tmFr(c.nb) })); return x; };
function tmVersForm(db, t) {
  const S = tmReglage(db); const tr = t.transport || {};
  return { type: tmTypeDe(t) || 'dae', action: t.action || 'creation', circulation: t.circulation || 'france', numero: t.numero || '', date: t.date || '', heure: t.heure || '',
    destinataire: { partenaireId: '', ident: '', tva: '', ut: '', nom: '', rue: '', numero: '', cp: '', ville: '', ...(t.destinataire || {}) }, livraison: { ident: '', nom: '', rue: '', numero: '', cp: '', ville: '', ...(t.livraison || {}) },
    expedition: { nom: '', rue: '', numero: '', cp: '', ville: '', ...(t.expedition || {}) }, vendeurId: t.vendeurId || '', paysTiers: t.paysTiers || '', bureauExport: t.bureauExport || '', bureauDest: t.bureauDest || '',
    facture: { numero: '', date: '', ...(t.facture || {}) }, destinationType: t.destinationType || '1', garantie: t.garantie || S.garantie,
    transport: { mode: tr.mode || '3', duree: tmFr(tr.duree), uniteDuree: tr.uniteDuree || 'H', organisateur: tr.organisateur || '1', transporteur: { nom: '', tva: '', rue: '', numero: '', cp: '', ville: '', ...(tr.transporteur || {}) },
      unites: ((tr.unites || []).length ? tr.unites : [{ code: '2', immat: '', scelle: '' }]).map((u) => ({ cle: tmCleLigne(), ...u })) },
    documents: (t.documents || []).map((d) => ({ cle: tmCleLigne(), description: d.description || '', reference: d.reference || '' })),
    articles: (t.articles || []).map(tmArticleForm), opIds: t.opIds || [], notes: t.notes || '', retenir: false, retenirTransp: false };
}
const tmOpt = (L) => L.map(([value, label]) => ({ value, label: `${value} — ${label}` }));

// champ d'un code de la douane (cépage, appellation) : le code, son libellé, et une recherche dans la table relevée
function TmCodeChamp({ value, onChange, chercher, libelle, placeholder, disabled, nom, data }) {
  const [q, setQ] = useState(null); const L = useMemo(() => (q && q.trim().length >= 2 ? chercher(q, 12) : []), [q]); // eslint-disable-line react-hooks/exhaustive-deps
  const lib = value ? libelle(value) : '';
  return (<span className="grid gap-1" {...{ [data]: '' }}>
    <span className="flex flex-wrap items-center gap-1"><TI value={value || ''} onChange={onChange} placeholder={placeholder} disabled={disabled} aria-label={`Code ${nom}`} style={{ maxWidth: 130 }} translate="no" />
      {disabled ? null : <Btn size="sm" kind="ghost" onClick={() => setQ(q === null ? '' : null)} aria-label={`Chercher un code ${nom}`}>🔎 Chercher</Btn>}</span>
    {value ? <span className={cx('help', !lib && 'text-warn')} translate="no">{lib || ''}{lib ? null : <span translate="yes">Code absent de la table relevée : à vérifier.</span>}</span> : null}
    {q !== null ? <span className="grid gap-1"><TI value={q} onChange={setQ} placeholder="Nom ou début du code…" aria-label={`Recherche d’un code ${nom}`} autoFocus />
      {L.map((x) => <button key={x[0]} type="button" className="linkish text-left text-sm" onClick={() => { onChange(x[0]); setQ(null); }} data-tm-code={x[0]} translate="no">{`${x[0]} — ${x[1]}`}</button>)}
      {q.trim().length >= 2 && !L.length ? <span className="help">Aucun code trouvé dans la table relevée.</span> : null}</span> : null}
  </span>);
}

// adresse d'un opérateur (nom, rue, n°, code postal, commune) : champs communs au destinataire, au lieu de livraison, au transporteur
function TmAdresse({ v, set, base, lect, quoi }) {
  return (<><G n={2}><Field label={`Nom ou raison sociale ${quoi}`} champ={`${base}.nom`}><TI value={v.nom} onChange={(x) => set({ nom: x })} disabled={lect} aria-label={`Nom ${quoi}`} /></Field>
    <Field label="Rue" champ={`${base}.rue`}><TI value={v.rue} onChange={(x) => set({ rue: x })} disabled={lect} aria-label={`Rue ${quoi}`} /></Field></G>
    <G n={3}><Field label="N° dans la rue"><TI value={v.numero} onChange={(x) => set({ numero: x })} disabled={lect} aria-label={`N° dans la rue ${quoi}`} /></Field>
      <Field label="Code postal" champ={`${base}.cp`}><TI value={v.cp} onChange={(x) => set({ cp: x })} disabled={lect} aria-label={`Code postal ${quoi}`} /></Field>
      <Field label="Commune" champ={`${base}.ville`}><TI value={v.ville} onChange={(x) => set({ ville: x })} disabled={lect} aria-label={`Commune ${quoi}`} /></Field></G></>);
}

/* ---------- réglages de l'expéditeur ---------- */
function TitreReglagesSheet({ onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const [f, setF] = useState(() => { const S = tmReglage(db); return { ...S }; }); const set = (p) => setF((x) => ({ ...x, ...p }));
  return (<FormSheet title="Expéditeur des titres de mouvement" sub="Ces coordonnées sont celles de votre agrément dans Gamma 2 : elles sont reprises dans chaque titre." onClose={onClose}
    onSave={() => { const r = act((d) => tmReglageSet(d, { nom: f.nom, rue: f.rue, numero: f.numero, cp: f.cp, ville: f.ville, accise: f.accise, entrepot: f.entrepot, certifie: f.certifie, bureau: f.bureau, tva: f.tva, zoneMvv: f.zoneMvv, zoneDae: f.zoneDae, garantie: f.garantie }, uid), 'Expéditeur enregistré.'); if (r && r.ok) onClose(); }}>
    <div className="space-y-3" data-titre-reglages-form="">
      <TmAdresse v={f} set={set} base="adresse" quoi="de l’expéditeur" />
      <G n={2}><Field label="N° d’accise (entrepositaire agréé)" champ="accise" help="Deux lettres puis onze caractères."><TI value={f.accise} onChange={(v) => set({ accise: v.toUpperCase() })} aria-label="N° d’accise de l’expéditeur" translate="no" /></Field>
        <Field label="N° de l’entrepôt fiscal d’expédition" champ="entrepot" help="Treize caractères ; il peut différer du n° d’accise."><TI value={f.entrepot} onChange={(v) => set({ entrepot: v })} aria-label="N° de l’entrepôt fiscal" translate="no" /></Field></G>
      <Field label="N° d’expéditeur certifié (DAES, facultatif)" champ="certifie" help="Pour des vins en droits acquittés vers un autre État de l’Union européenne : deux lettres puis onze caractères."><TI value={f.certifie} onChange={(v) => set({ certifie: v.toUpperCase() })} aria-label="N° d’expéditeur certifié" translate="no" data-titre-certifie="" /></Field>
      <G n={2}><Field label="Bureau de douane de rattachement" champ="bureau" help="Code de huit caractères, par exemple FR005120."><TI value={f.bureau} onChange={(v) => set({ bureau: v })} aria-label="Bureau de douane de rattachement" translate="no" /></Field>
        <Field label="N° de TVA (titres vers l’Union européenne)"><TI value={f.tva} onChange={(v) => set({ tva: v })} aria-label="N° de TVA de l’expéditeur" translate="no" /></Field></G>
      <G n={3}><Field label="Zone viticole (MVV)"><SI plain value={f.zoneMvv} onChange={(v) => set({ zoneMvv: v })} options={[{ value: '', label: '—' }, ...TM_ZONES_MVV.map(([value, label]) => ({ value, label }))]} aria-label="Zone viticole des MVV" /></Field>
        <Field label="Zone viticole (DAE, DSA)"><SI plain value={f.zoneDae} onChange={(v) => set({ zoneDae: v })} options={[{ value: '', label: '—' }, ...TM_ZONES_DAE.map(([value, label]) => ({ value, label }))]} aria-label="Zone viticole des DAE et des DSA" /></Field>
        <Field label="Garant du mouvement (DAE)"><SI plain value={f.garantie} onChange={(v) => set({ garantie: v })} options={TM_GARANTS.map(([value, label]) => ({ value, label }))} aria-label="Garant du mouvement" /></Field></G>
    </div>
  </FormSheet>);
}

/* ---------- un produit du titre ---------- */
function TitreArticle({ type, a, i, maj, retirer, lect }) {
  const mvv = type === 'mvv'; const col = (c) => tmMvvCol(a.produit, c); const P = tmProduitMvv(a.produit); const k = (c) => `articles.${i}.${c}`; const n = i + 1;
  const bascule = (liste, v) => (liste.includes(v) ? liste.filter((x) => x !== v) : v === '0' ? ['0'] : [...liste.filter((x) => x !== '0'), v]);
  return (<div className="rounded-md border border-line p-3" data-titre-article={i} data-champ={`articles.${i}`}>
    <div className="mb-2 flex flex-wrap items-center gap-2"><strong>{`Produit n° ${n}`}</strong>{a.code ? <Chip translate="no">{a.code}</Chip> : null}{a.designation ? <span className="help" translate="no">{a.designation}</span> : null}
      {lect ? null : <Btn size="sm" kind="ghost" className="ml-auto" onClick={retirer} aria-label={`Retirer le produit n° ${n}`}>✕</Btn>}</div>
    {mvv ? (<div className="space-y-2">
      <G n={3}><Field label="Type de produit" champ={k('produit')}><SI plain value={a.produit || ''} onChange={(v) => maj({ produit: v, nc: (tmProduitMvv(v) || { nc: [''] }).nc[0] })} options={[{ value: '', label: 'Choisir…' }, ...tmOpt(TM_PRODUITS_MVV.map((p) => [p.id, p.label]))]} disabled={lect} aria-label={`Type de produit, produit n° ${n}`} data-titre-produit={i} /></Field>
        <Field label="Nomenclature combinée" champ={k('nc')}><SI plain value={a.nc || ''} onChange={(v) => maj({ nc: v })} options={[{ value: '', label: 'Choisir…' }, ...((P ? P.nc : []).concat(a.nc && !(P ? P.nc : []).includes(a.nc) ? [a.nc] : [])).map((c) => ({ value: c, label: `${c} — ${TM_NC_LIBELLES[c] || ''}` }))]} disabled={lect} aria-label={`Nomenclature combinée, produit n° ${n}`} /></Field>
        {col('zone') ? <Field label="Zone viticole" champ={k('zone')}><SI plain value={a.zone || ''} onChange={(v) => maj({ zone: v })} options={[{ value: '', label: '—' }, ...TM_ZONES_MVV.map(([value, label]) => ({ value, label }))]} disabled={lect} aria-label={`Zone viticole, produit n° ${n}`} /></Field> : null}</G>
      {col('ao') ? <G n={3}><Field label="Appellation d’origine" champ={k('ao')}><SI plain value={a.ao || ''} onChange={(v) => maj({ ao: v })} options={[{ value: '', label: 'Choisir…' }, ...TM_AO.map(([value, label]) => ({ value, label }))]} disabled={lect} aria-label={`Appellation d’origine, produit n° ${n}`} /></Field>
        <Field label="Code de l’appellation" champ={k('appellation')}><TmCodeChamp value={a.appellation} onChange={(v) => maj({ appellation: v })} chercher={tmAppellationsChercher} libelle={tmAppellationLibelle} placeholder="1B080M" disabled={lect} nom={`d’appellation, produit n° ${n}`} data="data-titre-appellation" /></Field>
        {col('cepage') ? <Field label="Cépage principal" champ={k('cepage')}><TmCodeChamp value={a.cepage} onChange={(v) => maj({ cepage: v })} chercher={tmCepagesChercher} libelle={tmCepageLibelle} placeholder="1511" disabled={lect} nom={`de cépage, produit n° ${n}`} data="data-titre-cepage" /></Field> : null}</G> : null}
      <G n={3}>{col('millesime') ? <Field label="Millésime (facultatif)" champ={k('millesime')}><TI value={a.millesime || ''} onChange={(v) => maj({ millesime: v })} disabled={lect} aria-label={`Millésime, produit n° ${n}`} /></Field> : null}
        {col('refracto') ? <Field label="Richesse du moût" champ={k('refracto')}><span className="grid gap-1"><SI plain value={a.refractoUnite || ''} onChange={(v) => maj({ refractoUnite: v })} options={[{ value: '', label: 'Unité…' }, ...TM_REFRACTO.map((u) => ({ value: u, label: u }))]} disabled={lect} aria-label={`Unité de la richesse du moût, produit n° ${n}`} />
          <NI value={a.refracto} onChange={(v) => maj({ refracto: v })} disabled={lect} aria-label={`Richesse du moût, produit n° ${n}`} data-titre-refracto={i} /></span></Field> : null}
        {col('sucre') ? <Field label="Teneur en sucre" champ={k('sucre')}><NI value={a.sucre} onChange={(v) => maj({ sucre: v })} disabled={lect} aria-label={`Teneur en sucre, produit n° ${n}`} /></Field> : null}</G>
      {col('recipient') ? <Check checked={!!a.recipients} onChange={(v) => maj({ recipients: v })} label="En récipients de 60 litres au plus (sinon : en vrac)" disabled={lect} /> : null}
      <G n={3}>{a.recipients && col('recipient') ? <><Field label="Nombre de récipients" champ={k('nbRecipients')}><NI entier value={a.nbRecipients} onChange={(v) => maj({ nbRecipients: v })} disabled={lect} aria-label={`Nombre de récipients, produit n° ${n}`} /></Field>
          <Field label="Contenance (L)" champ={k('contenance')}><NI value={a.contenance} onChange={(v) => maj({ contenance: v })} disabled={lect} aria-label={`Contenance, produit n° ${n}`} /></Field>
          <Field label="Poids brut (kg)" champ={k('poidsBrut')}><NI value={a.poidsBrut} onChange={(v) => maj({ poidsBrut: v })} disabled={lect} aria-label={`Poids brut, produit n° ${n}`} /></Field></> : null}
        <Field label="Poids net (kg)" champ={k('poidsNet')}><NI value={a.poidsNet} onChange={(v) => maj({ poidsNet: v })} disabled={lect} aria-label={`Poids net, produit n° ${n}`} data-titre-poids-net={i} /></Field>
        {col('vracVolume') || col('nvVolume') ? <Field label="Volume total (hL)" champ={k('volumeHL')}><NI value={a.volumeHL} onChange={(v) => maj({ volumeHL: v })} disabled={lect} aria-label={`Volume total, produit n° ${n}`} data-titre-volume={i} /></Field> : null}</G>
      {col('manips') ? <div data-champ={k('manips')}><span className="lbl">Manipulations du moût</span><div className="flex flex-wrap gap-x-4 gap-y-1" data-titre-manips={i}>{TM_MANIPS_MOUTS.map(([c, l]) => <Check key={c} checked={(a.manips || []).includes(c)} onChange={() => maj({ manips: bascule(a.manips || [], c) })} label={l} disabled={lect} />)}</div>
        {(a.manips || []).includes('8') ? <Field label="Précision (50 caractères au plus)" champ={k('manipCommentaire')}><TI value={a.manipCommentaire || ''} onChange={(v) => maj({ manipCommentaire: v })} disabled={lect} maxLength={50} aria-label={`Précision de la manipulation, produit n° ${n}`} /></Field> : null}</div> : null}
    </div>) : (<div className="space-y-2">
      <G n={3}><Field label="Catégorie de produit soumis à accise" champ={k('accise')}><SI plain value={a.accise || ''} onChange={(v) => maj({ accise: v })} options={[{ value: '', label: 'Choisir…' }, ...tmOpt(TM_ACCISES)]} disabled={lect} aria-label={`Catégorie de produit, produit n° ${n}`} data-titre-accise={i} /></Field>
        <Field label="Nomenclature combinée (8 chiffres)" champ={k('nc')} help={TM_NC_LIBELLES[a.nc] || ''}><ComboLibre value={a.nc || ''} onChange={(v) => maj({ nc: v })} options={(TM_NC_VIN[a.accise] || []).map((c) => ({ value: c, label: `${c} — ${TM_NC_LIBELLES[c] || ''}` }))} disabled={lect} aria-label={`Nomenclature combinée, produit n° ${n}`} /></Field>
        <Field label="Titre alcoométrique (% vol)" champ={k('tav')}><NI value={a.tav} onChange={(v) => maj({ tav: v })} disabled={lect} aria-label={`Titre alcoométrique, produit n° ${n}`} data-titre-tav={i} /></Field></G>
      <G n={3}><Field label="Quantité (L)" champ={k('quantiteL')}><NI value={a.quantiteL} onChange={(v) => maj({ quantiteL: v })} disabled={lect} aria-label={`Quantité en litres, produit n° ${n}`} data-titre-quantite={i} /></Field>
        <Field label="Poids net (kg)" champ={k('poidsNet')}><NI value={a.poidsNet} onChange={(v) => maj({ poidsNet: v })} disabled={lect} aria-label={`Poids net, produit n° ${n}`} /></Field>
        <Field label="Poids brut (kg)" champ={k('poidsBrut')}><NI value={a.poidsBrut} onChange={(v) => maj({ poidsBrut: v })} disabled={lect} aria-label={`Poids brut, produit n° ${n}`} /></Field></G>
      <div data-champ={k('colis')}><span className="lbl">Conditionnement</span>{(a.colis || []).map((c, j) => (<div key={j} className="mb-1 flex flex-wrap items-center gap-2">
        <span style={{ maxWidth: 280 }}><SI plain value={c.type || ''} onChange={(v) => maj({ colis: a.colis.map((x, m) => (m === j ? { ...x, type: v } : x)) })} options={[{ value: '', label: 'Choisir…' }, ...TM_COLIS.map((x) => ({ value: x.id, label: `${x.id} — ${x.label}` }))]} disabled={lect} aria-label={`Type de colis ${j + 1}, produit n° ${n}`} /></span>
        {(tmColis(c.type) || { nb: true }).nb ? <span style={{ maxWidth: 120 }}><NI entier value={c.nb} onChange={(v) => maj({ colis: a.colis.map((x, m) => (m === j ? { ...x, nb: v } : x)) })} disabled={lect} placeholder="Nombre" aria-label={`Nombre de colis ${j + 1}, produit n° ${n}`} /></span> : null}
        {lect || a.colis.length < 2 ? null : <Btn size="sm" kind="ghost" onClick={() => maj({ colis: a.colis.filter((x, m) => m !== j) })} aria-label={`Retirer le colis ${j + 1}, produit n° ${n}`}>✕</Btn>}</div>))}
        {lect ? null : <Btn size="sm" onClick={() => maj({ colis: [...(a.colis || []), { type: '', nb: '' }] })}>＋ Colis</Btn>}</div>
      <G n={3}><Field label="Catégorie du produit vitivinicole" champ={k('categorieVin')}><SI plain value={a.categorieVin || ''} onChange={(v) => maj({ categorieVin: v })} options={[{ value: '', label: 'Choisir…' }, ...TM_CATEG_VIN.map(([value, label]) => ({ value, label }))]} disabled={lect} aria-label={`Catégorie du produit vitivinicole, produit n° ${n}`} /></Field>
        <Field label="Zone viticole"><SI plain value={a.zoneVin || ''} onChange={(v) => maj({ zoneVin: v })} options={[{ value: '', label: '—' }, ...TM_ZONES_DAE.map(([value, label]) => ({ value, label }))]} disabled={lect} aria-label={`Zone viticole, produit n° ${n}`} /></Field>
        <Field label="Marque fiscale (capsule représentative de droits)"><TI value={a.marqueFiscale || ''} onChange={(v) => maj({ marqueFiscale: v })} disabled={lect} aria-label={`Marque fiscale, produit n° ${n}`} /></Field></G>
      <G n={2}><Field label="Désignation commerciale (appellation, cru, millésime, revendication)"><TI value={a.descCom || ''} onChange={(v) => maj({ descCom: v })} disabled={lect} aria-label={`Désignation commerciale, produit n° ${n}`} data-titre-desc={i} /></Field>
        {type === 'dae' || type === 'daes' ? <Field label="Appellation d’origine (en toutes lettres)"><TI value={a.origine || ''} onChange={(v) => maj({ origine: v })} disabled={lect} aria-label={`Appellation d’origine, produit n° ${n}`} /></Field> : <Field label="Marque commerciale"><TI value={a.marque || ''} onChange={(v) => maj({ marque: v })} disabled={lect} aria-label={`Marque commerciale, produit n° ${n}`} /></Field>}</G>
      {type === 'dsa' && financesAffichees() ? <Field label="Prix (facultatif)" champ={k('prix')} help="Repris dans le fichier d’un DSA seulement ; vide : rien n’est écrit."><NI value={a.prix || ''} onChange={(v) => maj({ prix: v })} disabled={lect} aria-label={`Prix, produit n° ${n}`} data-titre-prix={i} /></Field> : type === 'dsa' && num(a.prix) > 0 ? <div className="text-sm" data-titre-prix-garde=""><span>Ce produit porte un prix saisi avant : il figure dans le fichier.</span>{lect ? null : <> <Btn size="sm" onClick={() => maj({ prix: '' })}>Retirer le prix</Btn></>}</div> : null}
      <Field label="Autres informations (cépages, manipulations…)"><TI value={a.autreInfo || ''} onChange={(v) => maj({ autreInfo: v })} disabled={lect} aria-label={`Autres informations, produit n° ${n}`} /></Field>
      <div><span className="lbl">Manipulations du vin</span><div className="flex flex-wrap gap-x-4 gap-y-1">{TM_OPS_VIN.map(([c, l]) => <Check key={c} checked={(a.operations || []).includes(c)} onChange={() => maj({ operations: bascule(a.operations || [], c) })} label={l} disabled={lect} />)}</div></div>
    </div>)}
  </div>);
}

/* ---------- formulaire d'un titre ---------- */
function TitreForm({ id, preset, onClose }) {
  const { db, R, uid, defaultDate } = useApp(); const act = useActFiche(); const old = id ? tmDe(db, id) : null; const lect = useLectureSeule('registres') || (old && old.statut === 'depose');
  const [f, setF] = useState(() => tmVersForm(db, old || { date: defaultDate, ...(preset || {}) })); const set = (p) => setF((x) => ({ ...x, ...p }));
  const sous = (k) => (p) => setF((x) => ({ ...x, [k]: { ...x[k], ...p } })); const tr = (p) => setF((x) => ({ ...x, transport: { ...x.transport, ...p } }));
  const mvv = f.type === 'mvv'; const daes = f.type === 'daes'; const dae = f.type === 'dae' || daes; const enl = !dae && f.action === 'enlevement'; const S = tmReglage(db); const lots = useMemo(() => tmLotsProposes(db, R), [db, R]);
  const majA = (cle, p) => setF((x) => ({ ...x, articles: x.articles.map((a) => (a.cle === cle ? { ...a, ...p } : a)) }));
  const ajouterLot = (v) => { const l = lots.find((x) => `${x.kind}:${x.id}` === v); if (!l) return; const a = tmArticleDepuisLot(db, R, f.type, l.id, l.kind === 'flacons' ? { nb: l.nb, contenanceL: l.contenanceL, volL: l.nb * l.contenanceL, fini: true, date: f.date } : { date: f.date }); setF((x) => ({ ...x, articles: [...x.articles, tmArticleForm(a)] })); };
  const changerType = (type) => setF((x) => ({ ...x, type, action: type === 'dae' || type === 'daes' ? 'creation' : x.action, destinationType: type === 'daes' ? '9' : ['9', '10'].includes(x.destinationType) ? '1' : x.destinationType, circulation: type === 'mvv' ? x.circulation : 'france', articles: x.articles.map((a) => (a.lotId ? { ...tmArticleForm(tmArticleDepuisLot(db, R, type, a.lotId, { volL: type === 'mvv' ? num(a.quantiteL) : num(a.volumeHL) * 100, opId: a.opId, date: x.date })), cle: a.cle } : { cle: a.cle, code: a.code, designation: a.designation })) }));
  const partenaire = (pid, vers) => { const p = pid ? tmPartenaire(db, pid) : null; if (vers === 'expedition') setF((x) => ({ ...x, vendeurId: pid || '', expedition: p ? { nom: p.nom, rue: p.rue, numero: p.numero, cp: p.cp, ville: p.ville } : x.expedition }));
    else setF((x) => ({ ...x, destinataire: p ? { ...x.destinataire, partenaireId: pid, ident: p.ident, tva: p.tva, nom: p.nom, rue: p.rue, numero: p.numero, cp: p.cp, ville: p.ville } : { ...x.destinataire, partenaireId: '' }, livraison: p && p.entrepot ? { ...x.livraison, ident: p.entrepot } : x.livraison })); };
  const enregistrer = () => {
    const r = act((d) => { const r1 = tmSave(d, f, id, uid); if (!r1.ok) return r1;
      const pid = enl ? f.vendeurId : f.destinataire.partenaireId; if (f.retenir && pid) { const r2 = tmPartenaireRetenir(d, pid, enl ? f.expedition : { ...f.destinataire, entrepot: f.livraison.ident }); if (!r2.ok) return r2; }
      if (f.retenirTransp && f.transport.transporteur.nom) { const r3 = tmTransporteurRetenir(d, f.transport.transporteur, uid); if (!r3.ok) return r3; } return r1; }, old ? 'Titre de mouvement mis à jour.' : 'Titre de mouvement enregistré en brouillon.');
    if (r && r.ok) onClose(r.id || id);
  };
  const T = f.transport.transporteur;
  return (<FormSheet wide title={old ? `Titre de mouvement ${old.numero}` : 'Nouveau titre de mouvement'} sub="Le titre reste un brouillon dans Œnotrack : vous déposez vous-même son fichier dans Gamma 2." onClose={() => onClose()} onSave={enregistrer} readOnly={lect}>
    <div className="space-y-4" data-titre-form={f.type}>
      <G n={3}><Field label="Type de titre" champ="type" help={(tmType(f.type) || {}).aide}><SI plain value={f.type} onChange={changerType} options={TM_TYPES.map((t) => ({ value: t.id, label: `${t.label} — ${t.nom}` }))} disabled={lect || !!old} aria-label="Type de titre" data-titre-type="" /></Field>
        {dae ? <Field label="Destination"><SI plain value={daes ? tmDestDaes(f) : f.destinationType} onChange={(v) => set({ destinationType: v })} options={(daes ? TM_DEST_DAES : TM_DEST_TYPES).map(([value, label]) => ({ value, label }))} disabled={lect} aria-label="Type de destination" data-titre-destination="" /></Field>
          : <Field label="Mouvement"><SI plain value={f.action} onChange={(v) => set({ action: v, circulation: v === 'enlevement' ? 'france' : f.circulation })} options={TM_ACTIONS.map((x) => ({ value: x.id, label: x.label }))} disabled={lect} aria-label="Mouvement" data-titre-action="" /></Field>}
        {mvv && !enl ? <Field label="Circulation"><SI plain value={f.circulation} onChange={(v) => set({ circulation: v })} options={TM_CIRCULATIONS.map((x) => ({ value: x.id, label: x.label }))} disabled={lect} aria-label="Circulation" /></Field> : null}</G>
      <G n={3}><Field label="N° de référence (LRN)" champ="numero" help="Laissé vide : numéroté à la suite, par année."><TI value={f.numero} onChange={(v) => set({ numero: v })} placeholder={tmNumero(db, f.type, f.date, id)} disabled={lect} maxLength={22} aria-label="N° de référence" translate="no" /></Field>
        <Field label="Départ des marchandises le" champ="date"><DI value={f.date} onChange={(v) => set({ date: v })} disabled={lect} aria-label="Date de départ" /></Field>
        <Field label="Heure de départ" champ="heure"><TI value={f.heure} onChange={(v) => set({ heure: v })} placeholder="hh:mm" disabled={lect} aria-label="Heure de départ" data-titre-heure="" /></Field></G>

      {enl ? (<div className="space-y-2" data-titre-enlevement="">
        <Notice tone="info" title="Enlèvement à la propriété">Vous établissez le titre pour des produits que vous enlevez chez le vendeur : vous êtes à la fois l’expéditeur et le destinataire, le lieu d’expédition est celui du vendeur, le lieu de livraison le vôtre.</Notice>
        <Field label="Vendeur (partenaire)"><ApporteurSelect value={f.vendeurId} onChange={(v) => partenaire(v, 'expedition')} ariaLabel="Vendeur" /></Field>
        <TmAdresse v={f.expedition} set={sous('expedition')} base="expedition" lect={lect} quoi="du lieu d’enlèvement" />
        {f.vendeurId && !lect ? <Check checked={f.retenir} onChange={(v) => set({ retenir: v })} label="Retenir cette adresse pour ce partenaire" /> : null}
      </div>) : (<div className="space-y-2" data-titre-destinataire="">
        <span className="lbl">Destinataire</span>
        <Field label="Partenaire (facultatif)"><ApporteurSelect value={f.destinataire.partenaireId} onChange={(v) => partenaire(v)} ariaLabel="Partenaire destinataire" /></Field>
        <TmAdresse v={f.destinataire} set={sous('destinataire')} base="destinataire" lect={lect} quoi="du destinataire" />
        <G n={3}>{mvv && f.circulation !== 'france' ? null : <Field label={daes ? 'N° d’accise du destinataire certifié' : dae ? 'N° d’accise du destinataire' : 'N° d’identification du destinataire (facultatif)'} champ="destinataire.ident"><TI value={f.destinataire.ident} onChange={(v) => sous('destinataire')({ ident: v })} disabled={lect} aria-label="N° d’accise du destinataire" translate="no" data-titre-dest-ident="" /></Field>}
          {dae && !daes && f.destinationType === '1' ? <Field label="N° de l’entrepôt fiscal de livraison" champ="livraison.ident"><TI value={f.livraison.ident} onChange={(v) => sous('livraison')({ ident: v })} disabled={lect} aria-label="N° de l’entrepôt fiscal de livraison" translate="no" data-titre-entrepot="" /></Field> : null}
          {mvv && f.circulation === 'ue' ? <Field label="N° de TVA du destinataire"><TI value={f.destinataire.tva} onChange={(v) => sous('destinataire')({ tva: v })} disabled={lect} aria-label="N° de TVA du destinataire" translate="no" /></Field> : null}
          {f.type === 'dsa' ? <Field label="N° d’utilisateur (livraison en exonération)"><TI value={f.destinataire.ut} onChange={(v) => sous('destinataire')({ ut: v })} disabled={lect} aria-label="N° d’utilisateur" translate="no" /></Field> : null}
          {mvv && f.circulation === 'france' ? <Field label="Bureau de douane de destination (facultatif)" champ="bureauDest"><TI value={f.bureauDest} onChange={(v) => set({ bureauDest: v })} disabled={lect} aria-label="Bureau de douane de destination" translate="no" /></Field> : null}</G>
        {(dae && !daes && f.destinationType === '6') || (mvv && f.circulation === 'export') ? <G n={2}><Field label="Pays de destination (deux lettres)" champ="paysTiers"><TI value={f.paysTiers} onChange={(v) => set({ paysTiers: v.toUpperCase() })} disabled={lect} maxLength={2} aria-label="Pays de destination" translate="no" /></Field>
          <Field label="Bureau d’export" champ="bureauExport"><TI value={f.bureauExport} onChange={(v) => set({ bureauExport: v })} disabled={lect} aria-label="Bureau d’export" translate="no" /></Field></G> : null}
        {f.destinataire.partenaireId && !lect ? <Check checked={f.retenir} onChange={(v) => set({ retenir: v })} label="Retenir ces coordonnées pour ce partenaire" /> : null}
      </div>)}

      {mvv ? null : <G n={2}><Field label={dae ? 'N° de facture ou de bon de livraison' : 'N° de facture (facultatif)'} champ="facture.numero"><TI value={f.facture.numero} onChange={(v) => sous('facture')({ numero: v })} disabled={lect} aria-label="N° de facture" data-titre-facture="" /></Field>
        <Field label="Date de la facture" champ="facture.date"><DI value={f.facture.date} onChange={(v) => sous('facture')({ date: v })} disabled={lect} aria-label="Date de la facture" /></Field></G>}

      <div className="space-y-2" data-titre-transport="">
        <span className="lbl">Transport</span>
        <G n={3}><Field label="Mode de transport" champ="transport.mode"><SI plain value={f.transport.mode} onChange={(v) => tr({ mode: v })} options={TM_MODES.map(([value, label]) => ({ value, label }))} disabled={lect} aria-label="Mode de transport" /></Field>
          <Field label="Durée du transport" champ="transport.duree"><span className="flex items-center gap-1"><NI value={f.transport.duree} onChange={(v) => tr({ duree: v })} disabled={lect} aria-label="Durée du transport" data-titre-duree="" />
            <SI plain value={f.transport.uniteDuree} onChange={(v) => tr({ uniteDuree: v })} options={[{ value: 'H', label: 'heures' }, { value: 'J', label: 'jours' }]} disabled={lect} aria-label="Unité de la durée" /></span></Field>
          {dae ? <Field label="Transport organisé par"><SI plain value={f.transport.organisateur} onChange={(v) => tr({ organisateur: v })} options={TM_ORGANISATEURS.map(([value, label]) => ({ value, label }))} disabled={lect} aria-label="Organisateur du transport" /></Field> : null}</G>
        <div data-champ="transport.unites">{f.transport.unites.map((u, j) => (<div key={u.cle} className="mb-1 flex flex-wrap items-center gap-2" data-champ={`transport.unites.${j}.immat`}>
          <span style={{ maxWidth: 190 }}><SI plain value={u.code} onChange={(v) => tr({ unites: f.transport.unites.map((x) => (x.cle === u.cle ? { ...x, code: v } : x)) })} options={TM_UNITES.map(([value, label]) => ({ value, label }))} disabled={lect} aria-label={`Unité de transport ${j + 1}`} /></span>
          <TI value={u.immat} onChange={(v) => tr({ unites: f.transport.unites.map((x) => (x.cle === u.cle ? { ...x, immat: v } : x)) })} placeholder="Immatriculation" disabled={lect} aria-label={`Immatriculation ${j + 1}`} style={{ maxWidth: 170 }} translate="no" data-titre-immat={j} />
          {dae ? <TI value={u.scelle} onChange={(v) => tr({ unites: f.transport.unites.map((x) => (x.cle === u.cle ? { ...x, scelle: v } : x)) })} placeholder="N° du scellé" disabled={lect} aria-label={`N° du scellé ${j + 1}`} style={{ maxWidth: 170 }} translate="no" /> : null}
          {lect || f.transport.unites.length < 2 ? null : <Btn size="sm" kind="ghost" onClick={() => tr({ unites: f.transport.unites.filter((x) => x.cle !== u.cle) })} aria-label={`Retirer l’unité de transport ${j + 1}`}>✕</Btn>}</div>))}
          {lect ? null : <Btn size="sm" onClick={() => tr({ unites: [...f.transport.unites, { cle: tmCleLigne(), code: '3', immat: '', scelle: '' }] })}>＋ Unité de transport</Btn>}</div>
        <details data-champ="transport.transporteur" open={!!T.nom}><summary className="cursor-pointer text-sm">Transporteur (facultatif)</summary><div className="mt-2 space-y-2">
          {S.transporteurs.length && !lect ? <Field label="Transporteur retenu"><SI plain value="" onChange={(v) => { const t0 = S.transporteurs.find((x) => x.id === v); if (t0) tr({ transporteur: { nom: t0.nom, tva: t0.tva, rue: t0.rue, numero: t0.numero, cp: t0.cp, ville: t0.ville } }); }} options={[{ value: '', label: 'Reprendre un transporteur…' }, ...S.transporteurs.map((x) => ({ value: x.id, label: x.nom }))]} aria-label="Transporteur retenu" /></Field> : null}
          <TmAdresse v={T} set={(p) => tr({ transporteur: { ...T, ...p } })} base="transport.transporteur" lect={lect} quoi="du transporteur" />
          <Field label="N° de TVA du transporteur (facultatif)"><TI value={T.tva} onChange={(v) => tr({ transporteur: { ...T, tva: v } })} disabled={lect} aria-label="N° de TVA du transporteur" translate="no" /></Field>
          {T.nom && !lect ? <Check checked={f.retenirTransp} onChange={(v) => set({ retenirTransp: v })} label="Retenir ce transporteur pour les prochains titres" /> : null}</div></details>
      </div>

      <div className="space-y-2" data-champ="articles" data-titre-articles={f.articles.length}>
        <div className="flex flex-wrap items-center gap-2"><span className="lbl" style={{ margin: 0 }}>Produits</span>
          {lect ? null : <><span style={{ minWidth: 240 }} data-titre-lot-ajouter=""><SI value="" onChange={ajouterLot} placeholder="＋ Produit d’un lot de la cave…" options={blocOptions(db, lots.map((l) => ({ value: `${l.kind}:${l.id}`, label: l.kind === 'flacons' ? `${l.code} · ${fmt(l.nb)} flacons` : `${l.code} · ${fmt(l.volL / 100, 2)} hL` })), (v) => ['lot', v.slice(v.indexOf(':') + 1)])} aria-label="Ajouter le produit d’un lot" /></span>
            <Btn size="sm" onClick={() => setF((x) => ({ ...x, articles: [...x.articles, tmArticleForm(mvv ? { produit: '', manips: [], zone: S.zoneMvv } : { accise: '', colis: [{ type: 'VL' }], operations: [], zoneVin: S.zoneDae })] }))} data-titre-article-ajouter="">＋ Produit sans lot</Btn></>}</div>
        {f.articles.length ? f.articles.map((a, i) => <TitreArticle key={a.cle} type={f.type} a={a} i={i} lect={lect} maj={(p) => majA(a.cle, p)} retirer={() => setF((x) => ({ ...x, articles: x.articles.filter((y) => y.cle !== a.cle) }))} />) : <Empty>Aucun produit : choisissez un lot de la cave, ou ajoutez un produit sans lot.</Empty>}
      </div>
      {dae ? <TitreDocsCites f={f} set={set} lect={lect} /> : null}
      <Field label="Notes (gardées dans Œnotrack, jamais dans le fichier)"><TA value={f.notes} onChange={(v) => set({ notes: v })} rows={2} disabled={lect} aria-label="Notes du titre" /></Field>
    </div>
  </FormSheet>);
}

// 0.186.0-alpha.1 : documents cités dans le fichier d'un DAE (certificat, facture…) : description et référence, 9 au plus
function TitreDocsCites({ f, set, lect }) {
  const L = f.documents || []; const maj = (cle, p) => set({ documents: L.map((x) => (x.cle === cle ? { ...x, ...p } : x)) });
  return (<div className="space-y-2" data-champ="documents" data-titre-documents={L.length}>
    <span className="lbl">Documents cités dans le fichier (facultatif)</span>
    {L.map((x, i) => <div key={x.cle} className="flex flex-wrap items-center gap-2"><span style={{ flex: '1 1 200px' }}><TI value={x.description} onChange={(v) => maj(x.cle, { description: v })} placeholder="Description" disabled={lect} aria-label={`Description du document ${i + 1}`} data-titre-doc-description={i} /></span>
      <span style={{ flex: '1 1 140px' }}><TI value={x.reference} onChange={(v) => maj(x.cle, { reference: v })} placeholder="Référence" disabled={lect} aria-label={`Référence du document ${i + 1}`} translate="no" data-titre-doc-reference={i} /></span>
      {lect ? null : <Btn size="sm" kind="ghost" onClick={() => set({ documents: L.filter((y) => y.cle !== x.cle) })} aria-label={`Retirer le document ${i + 1}`}>✕</Btn>}</div>)}
    {lect || L.length >= TM_DOCS_MAX ? null : <Btn size="sm" onClick={() => set({ documents: [...L, { cle: tmCleLigne(), description: '', reference: '' }] })} data-titre-doc-ajouter="">＋ Document</Btn>}
  </div>);
}

/* ---------- récapitulatif imprimable (ce n'est pas le document officiel) ---------- */
function TitreRapport({ db, t, refEl }) {
  const S = tmReglage(db); const def = tmType(tmTypeDe(t)) || {}; const daes = tmEstDaes(t); const enl = t.action === 'enlevement'; const d = enl ? { nom: S.nom, ident: S.accise, ...S } : t.destinataire || {}; const exp = tmExpedition(db, t); const tr = t.transport || {};
  const ligne = (l, v) => <tr><th style={{ width: '38%', textAlign: 'left', textTransform: 'none', letterSpacing: 0, fontSize: 11 }}>{l}</th><td translate="no">{v || '—'}</td></tr>;
  const mode = (TM_MODES.find((m) => m[0] === tr.mode) || [])[1] || '';
  return (<div ref={refEl} className="report" data-titre-rapport={t.id}><DocExpFiligrane id="titresMouvement" />
    <ReportHead title={`${def.label || ''} — ${def.nom || 'Titre de mouvement'}`} sub="Récapitulatif préparé pour Gamma 2 : le document officiel est celui que Gamma 2 délivre après le dépôt du fichier." />
    <table className="rtbl"><tbody>
      {ligne('N° de référence local (LRN)', t.numero)}{t.reference ? ligne('N° rendu par Gamma 2', t.reference) : null}{ligne('Départ des marchandises', `${fmtDate(t.date)}${t.heure ? ` à ${t.heure}` : ''}`)}
      {ligne('Expéditeur', [S.nom, daes ? S.certifie : S.accise, tmAdresseTexte(S)].filter(Boolean).join(' · '))}{ligne(enl ? 'Lieu d’enlèvement (vendeur)' : 'Lieu d’expédition', [exp.nom, enl || daes ? '' : S.entrepot, tmAdresseTexte(exp)].filter(Boolean).join(' · '))}
      {ligne('Destinataire', [d.nom, d.ident, tmAdresseTexte(d)].filter(Boolean).join(' · '))}{!enl && (t.livraison || {}).ident ? ligne('Entrepôt de livraison', t.livraison.ident) : null}
      {ligne('Transport', [mode, tr.duree ? `${fmt(tr.duree)} ${tr.uniteDuree === 'J' ? 'jour(s)' : 'heure(s)'}` : '', (tr.transporteur || {}).nom, (tr.unites || []).map((u) => u.immat).filter(Boolean).join(', ')].filter(Boolean).join(' · '))}
      {(t.facture || {}).numero ? ligne('Facture ou bon de livraison', [t.facture.numero, t.facture.date ? fmtDate(t.facture.date) : ''].filter(Boolean).join(' du ')) : null}
      {(t.documents || []).length ? ligne('Documents cités', t.documents.map((x) => [x.description, x.reference].filter(Boolean).join(' : ')).join(' ; ')) : null}
    </tbody></table>
    <h3>Produits</h3>
    {t.type === 'mvv' ? <RTable head={['N° de lot', 'Produit', 'Appellation', 'Cépage', 'Millésime', 'Poids net (kg)', 'Volume (hL)', 'Manipulations']}
      rows={(t.articles || []).map((a) => [a.code || '', `${a.produit || ''} ${tmProduitNom(t, a)}`, [a.appellation, tmAppellationLibelle(a.appellation)].filter(Boolean).join(' — '), [a.cepage, tmCepageLibelle(a.cepage)].filter(Boolean).join(' — '), a.millesime || '', a.poidsNet > 0 ? fmt(a.poidsNet, 1) : '', a.volumeHL > 0 ? fmt(a.volumeHL, 2) : '', (a.manips || []).map((c) => (TM_MANIPS_MOUTS.find((m) => m[0] === c) || [])[1]).filter(Boolean).join(', ')])} />
      : <RTable head={['N° de lot', 'Produit', 'Nomenclature', 'Désignation', 'TAV (% vol)', 'Quantité (L)', 'Poids net (kg)', 'Poids brut (kg)', 'Colis']}
        rows={(t.articles || []).map((a) => [a.code || '', `${a.accise || ''} ${tmProduitNom(t, a)}`, a.nc || '', a.descCom || a.designation || '', a.tav > 0 ? fmt(a.tav, 2) : '', a.quantiteL > 0 ? fmt(a.quantiteL, 2) : '', a.poidsNet > 0 ? fmt(a.poidsNet, 1) : '', a.poidsBrut > 0 ? fmt(a.poidsBrut, 1) : '', (a.colis || []).map((c) => `${c.nb > 0 ? `${fmt(c.nb)} ` : ''}${(tmColis(c.type) || {}).label || c.type}`).join(', ')])} />}
    {(t.articles || []).some((a) => a.designation) ? <><h3>Désignation des lots dans la cave</h3><RTable head={['N° de lot', 'Appellation, couleur, millésime, revendication, crus, cépages']} rows={(t.articles || []).filter((a) => a.designation).map((a) => [a.code || '', a.designation])} /></> : null}
    {t.notes ? <p style={{ fontSize: 11 }} translate="no">{t.notes}</p> : null}
  </div>);
}

/* ---------- fiche d'un titre : contrôles, fichier, dépôt, sorties de cave ---------- */
function TitreSheet({ id, onClose }) {
  const { db, R, act, uid, confirm, defaultDate, openOp, toast } = useApp(); const lect = useLectureSeule('registres'); const t = tmDe(db, id); const ref = useRef(null);
  const [ed, setEd] = useState(false); const [dep, setDep] = useState(null); const [motif, setMotif] = useState(null);
  const out = useReportOutput(ref, docExpNomFichier('titresMouvement', `titre-de-mouvement-${t ? t.numero : ''}`), { orientation: 'paysage', numeros: true });
  const P = useMemo(() => (t ? tmVerifier(db, t, new Date().toISOString()) : []), [db, t]); const G0 = tmGraves(P);
  if (!t) return <Sheet title="Titre introuvable" onClose={onClose}><Empty>Ce titre de mouvement n’existe plus.</Empty></Sheet>;
  const depose = t.statut === 'depose'; const ops = tmOps(db, t); const E = depose ? tmEcarts(db, t) : []; const prop = depose || !lect ? tmSortiesProposees(db, R, t) : [];
  const fichier = async () => { const r = tmFichier(db, t, new Date().toISOString()); if (!r.ok) { toast(r.msg, 'bad'); return; } const s = await saveFile(docExpNomFichier('titresMouvement', r.nom), r.texte, 'application/json'); if (s && s.ok) toast('Fichier enregistré : déposez-le dans Gamma 2, rubrique « Intégration DTI+ ».'); };
  const suppr = async () => { if (await confirm({ title: 'Supprimer ce titre de mouvement ?', ok: 'Supprimer', danger: true })) { const r = act((x) => tmDelete(x, id), 'Titre de mouvement supprimé.'); if (r && r.ok) onClose(); } };
  return (<Sheet wide title={`Titre de mouvement ${t.numero}`} sub={depose ? `${(tmType(tmTypeDe(t)) || {}).label} · déposé le ${fmtDate(t.deposeLe)} · ${t.reference}` : `${(tmType(tmTypeDe(t)) || {}).label} · brouillon`} onClose={onClose}
    footer={<>{lect ? null : depose ? <Btn onClick={() => setMotif('')} data-titre-rouvrir="">Rouvrir…</Btn> : <><Btn onClick={() => setEd(true)} data-titre-modifier="">Modifier</Btn><Btn kind="ghost" onClick={suppr} data-titre-supprimer="">Supprimer</Btn></>}
      <BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <DocExpBandeau id="titresMouvement" />
    <div className="space-y-3" data-titre={id} data-titre-statut={t.statut} data-titre-points={G0.length}>
      {E.length ? <div data-titre-ecarts={E.length}><Notice tone="bad" title="Ce titre déposé ne correspond plus à la saisie"><TitreEcartListe E={E} /><p className="mt-1">Corrigez la saisie si elle est fausse ; sinon rectifiez le titre dans Gamma 2, puis rouvrez-le ici avec son motif. Rien n’est changé tout seul.</p></Notice></div> : null}
      {depose ? null : <div data-titre-controles={P.length}>{P.length ? <Notice tone={G0.length ? 'bad' : 'warn'} title={G0.length ? `${G0.length} point(s) à corriger avant de préparer le fichier` : 'Points à vérifier'}>
        <ul className="list-disc pl-5">{P.map((p, i) => <li key={i} data-titre-point={p.champ} data-titre-point-grave={p.grave ? 'oui' : 'non'}>{p.msg}</li>)}</ul></Notice>
        : <Notice tone="ok" title="Aucun point à corriger">Le fichier peut être préparé. Gamma 2 fera ses propres contrôles au dépôt (agréments, numéros d’accise, bureaux).</Notice>}</div>}
      {depose ? null : <div className="flex flex-wrap items-center gap-2" data-titre-actions="">
        <Btn kind="primary" onClick={fichier} disabled={!!G0.length} data-titre-fichier="">⬇ Fichier pour Gamma 2 (JSON)</Btn>
        {lect ? null : <Btn onClick={() => setDep({ deposeLe: defaultDate, reference: '' })} disabled={!!G0.length} data-titre-deposer="">Marquer déposé…</Btn>}
        <span className="help">Dans Gamma 2 : « Recherche de documents de circulation », puis « Intégration DTI+ ». Vous y relisez le brouillon, puis vous le validez.</span></div>}
      <div className="overflow-x-auto"><TitreRapport db={db} t={t} refEl={ref} /></div>
      {t.action === 'enlevement' && ops.length ? <Sec title="Opérations reliées" data-titre-operations={ops.length}><ul className="text-sm">{ops.map((o) => <li key={o.id} data-titre-op={o.id}><span className="num">{fmtDate(o.date)}</span>{' · '}<span translate="no">{opNom(o)}</span>{o.type === 'apport' && o.kg ? <span className="num">{` · ${fmt(num(o.kg))} kg`}</span> : null}
        <Btn size="sm" kind="ghost" className="ml-2" onClick={() => openOp(o.type, null, o.id)}>Ouvrir</Btn></li>)}</ul></Sec> : null}
      <div data-titre-pieces=""><div className="lbl mb-1">Pièces jointes</div><DocsMateriel cible={{ type: 'titre', id: t.id }} kind="titre" titre={t.numero} locked={lect} /><p className="help">Document rendu par Gamma 2, lettre de voiture, bon de livraison : gardés avec le titre, jamais dans le fichier.</p></div>
      {t.action === 'enlevement' ? null : <Sec title="Sorties de cave" data-titre-sorties={ops.length}>
        {ops.length ? <ul className="text-sm">{ops.map((o) => <li key={o.id} data-titre-op={o.id}><span className="num">{fmtDate(o.date)}</span>{' · '}<span translate="no">{opNom(o)}</span>{o.volL ? <span className="num">{` · ${fmt(num(o.volL) / 100, 2)} hL`}</span> : null}
          {lect || o.titreId === t.id ? null : <Btn size="sm" kind="ghost" className="ml-2" onClick={() => act((x) => tmLierOp(x, id, o.id, false), 'Sortie déliée du titre.')}>Délier</Btn>}</li>)}</ul> : <p className="help">Aucune sortie de cave n’est reliée à ce titre.</p>}
        {lect ? null : prop.map((p) => <div key={p.articleId} className="mt-2"><Btn onClick={() => openOp('sortie', p.preset)} disabled={!p.portionId} data-titre-sortie={p.lotId}>{`＋ Enregistrer la sortie de cave du lot ${p.code}`}</Btn>{p.portionId ? null : <span className="help ml-2">Ce lot n’est plus en cuve.</span>}</div>)}
      </Sec>}
      {(t.historique || []).length ? <p className="help" data-titre-historique="">{`Déjà déposé ${t.historique.length} fois, puis rouvert : ${t.historique.map((h) => `${h.reference} (${fmtDate(h.deposeLe)}) — ${h.motif}`).join(' ; ')}`}</p> : null}
    </div>
    {dep ? <FormSheet title="Titre déposé dans Gamma 2" sub="Le titre est figé tel qu’il a été déposé ; une rectification passe par une réouverture motivée." onClose={() => setDep(null)} onSave={() => { const r = act((x) => tmDeposer(x, id, dep, uid), 'Titre marqué déposé.'); if (r && r.ok) setDep(null); }}>
      <G><Field label="Déposé le" champ="deposeLe"><DI value={dep.deposeLe} onChange={(v) => setDep({ ...dep, deposeLe: v })} aria-label="Déposé le" /></Field>
        <Field label="N° rendu par Gamma 2" champ="reference" help="Code de référence administratif d’un DAE, ou n° du MVV ou du DSA."><TI value={dep.reference} onChange={(v) => setDep({ ...dep, reference: v })} aria-label="N° rendu par Gamma 2" translate="no" data-titre-reference="" /></Field></G>
    </FormSheet> : null}
    {motif !== null ? <FormSheet title="Rouvrir le titre" onClose={() => setMotif(null)} onSave={() => { const r = act((x) => tmRouvrir(x, id, motif, uid), 'Titre rouvert.'); if (r && r.ok) setMotif(null); }}>
      <Field label="Motif de la réouverture" champ="motif"><TA value={motif} onChange={setMotif} rows={2} aria-label="Motif de la réouverture" /></Field>
    </FormSheet> : null}
    {ed ? <TitreForm id={id} onClose={() => setEd(false)} /> : null}
  </Sheet>);
}

// fenêtres ouvertes depuis toute l'application (openTitre du contexte) : { id } la fiche, { preset } ou { opIds } ou { habId } un nouveau titre
function TitreDialogue({ dlg, onClose, onOuvrir }) {
  const { db, R, toast } = useApp(); const pre = useMemo(() => {
    if (!dlg || dlg.id) return null; const r = dlg.opIds ? tmDepuisOps(db, R, dlg.opIds, dlg.type) : dlg.habId ? tmDepuisHabillage(db, R, dlg.habId, dlg.type) : okr({ titre: dlg.preset || { type: dlg.type || 'dae' } }); return r; }, [dlg]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (pre && !pre.ok) { if (pre.titreId) onOuvrir(pre.titreId); else { toast(pre.msg, 'bad'); onClose(); } } }, [pre]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!dlg) return null; if (dlg.id) return <TitreSheet id={dlg.id} onClose={onClose} />;
  if (!pre || !pre.ok) return null;
  return <TitreForm preset={pre.titre} onClose={(nid0) => (nid0 ? onOuvrir(nid0) : onClose())} />;
}
// entrée de menu d'une opération du journal : son titre, ou « Préparer le titre de mouvement »
function TitreMenuOp({ op, fermer }) {
  const { db, openTitre } = useApp(); if (!docExpActif(db, 'titresMouvement') || !tmOpTitrable(op)) return null; const t = tmDeOp(db, op.id);
  return <MenuItem ic="🚚" onClick={() => { fermer(); openTitre(t ? { id: t.id } : { opIds: [op.id] }); }} aria-label={t ? `Titre de mouvement ${t.numero}` : 'Préparer le titre de mouvement'} data-titre-op-menu={op.id}>{t ? `Titre de mouvement ${t.numero}` : op.type === 'entree_mout' || op.type === 'apport' ? 'Préparer le titre d’enlèvement (MVV)' : 'Préparer le titre de mouvement'}</MenuItem>;
}
// 0.203.0-alpha.1 (audit L5-08) : saisie corrigée après le dépôt de son titre — dit sur la saisie, sur le titre et dans la liste ; jamais corrigé d'office
function TitreEcartChip({ op }) {
  const { db, openTitre } = useApp(); const E = tmEcartsOp(db, op); if (!E.length) return null; const t = tmTitreDeOp(db, op);
  return <button type="button" className="rounded-full" onClick={(e) => { e.stopPropagation(); openTitre({ id: t.id }); }} title={E.map((x) => LANGUE === 'fr' ? x.msg : traduire(x.msg)).join(' ')} data-op-titre-ecart={op.id}><Chip tone="bad">≠ titre déposé</Chip></button>;
}
const TitreEcartListe = ({ E }) => <ul className="list-disc pl-5">{E.map((x) => <li key={`${x.k}-${x.id}`} data-titre-ecart={x.k}>{x.msg}</li>)}</ul>;
// 0.186.0-alpha.1 : titre relié montré dans l'opération enregistrée (lu seulement : l'opération n'est jamais modifiée)
function TitreOpNotice({ op, onClose }) {
  const { db, openTitre } = useApp(); if (!op || !docExpActif(db, 'titresMouvement')) return null; const t = tmTitreDeOp(db, op); if (!t) return null;
  const depose = t.statut === 'depose' && t.reference; const E = tmEcartsOp(db, op);
  return (<>{E.length ? <div className="mb-2" data-op-titre-ecarts={E.length}><Notice tone="bad" title="Le titre déposé ne correspond plus à cette saisie"><TitreEcartListe E={E} /></Notice></div> : null}
    {depose && !E.length ? <p className="help mb-2" data-op-titre-prevenir="">Titre déjà déposé : si vous changez la date ou la quantité, il faudra le rectifier dans Gamma 2.</p> : null}
    <div className="mb-2 flex flex-wrap items-center gap-2 text-sm" data-op-titre={t.id}><span>🚚</span><span>Titre de mouvement</span> <b translate="no">{tmFicheTexte(db, op)}</b>
    <Chip tone={depose ? 'ok' : 'warn'}>{depose ? 'déposé' : 'brouillon'}</Chip><Btn size="sm" kind="ghost" onClick={() => { onClose(); openTitre({ id: t.id }); }} data-op-titre-ouvrir="">Ouvrir le titre</Btn></div></>);
}
// bouton d'une mise en carton (Habillage & expédition)
function TitreBoutonHab({ hab }) {
  const { db, openTitre } = useApp(); if (!docExpActif(db, 'titresMouvement') || !hab || hab.type !== 'carton') return null; const t = tmDeHab(db, hab.id);
  return <Btn size="sm" kind="ghost" onClick={(e) => { e.stopPropagation(); openTitre(t ? { id: t.id } : { habId: hab.id }); }} title={t ? `Titre de mouvement ${t.numero}` : 'Préparer le titre de mouvement'} aria-label={t ? `Titre de mouvement ${t.numero}` : 'Préparer le titre de mouvement'} data-titre-hab={hab.id}>🚚{t ? ' ✓' : ''}</Btn>;
}

// 0.186.0-alpha.1 : MVV de raisins (M001) depuis les pesées d'un même vendeur, sans titre
function TitrePeseesSheet({ onClose }) {
  const { db, openTitre } = useApp(); const P = useMemo(() => tmPeseesSansTitre(db), [db]); const vendeurs = uniq(P.map((o) => o.apporteurId)); const [v, setV] = useState(vendeurs.length === 1 ? vendeurs[0] : ''); const [ch, setCh] = useState([]);
  const L = P.filter((o) => o.apporteurId === v); const kg = sum(L.filter((o) => ch.includes(o.id)), (o) => num(o.kg));
  const choisir = (x) => { setV(x); setCh([]); }; const nom = (o) => [`${(o.pesee || {}).num ? `n° ${o.pesee.num} · ` : ''}${fmtDate(o.date)}`, `${fmt(num(o.kg))} kg`, apportCepageTexte(db, o), o.cruId ? cruName(db, o.cruId) : ''].filter(Boolean).join(' · ');
  return (<Sheet title="MVV de raisins" sub="Choisissez les pesées d’un même vendeur : un produit par appellation et par cépage est préparé." onClose={onClose}
    footer={<><Btn onClick={onClose} className="mr-auto">Annuler</Btn><Btn kind="primary" disabled={!ch.length} onClick={() => { onClose(); openTitre({ opIds: ch, type: 'mvv' }); }} data-titre-pesees-ok={ch.length}>{`Préparer le titre (${ch.length})`}</Btn></>}>
    {P.length ? <div className="space-y-3" data-titre-pesees={L.length}>
      <Field label="Vendeur"><SI plain value={v} onChange={choisir} options={[{ value: '', label: 'Choisir…' }, ...vendeurs.map((id) => ({ value: id, label: `${apporteurName(db, id)} (${P.filter((o) => o.apporteurId === id).length})` }))]} aria-label="Vendeur des raisins" /></Field>
      {L.length ? <><div className="flex flex-wrap items-center gap-2"><Btn size="sm" kind="ghost" onClick={() => setCh(ch.length === L.length ? [] : L.map((o) => o.id))} data-titre-pesees-tout="">{ch.length === L.length ? 'Tout décocher' : `Tout cocher (${L.length})`}</Btn>{ch.length ? <span className="num text-sm">{`${fmt(kg)} kg`}</span> : null}</div>
        <div className="space-y-1">{L.map((o) => <div key={o.id} data-titre-pesee={o.id}><Check checked={ch.includes(o.id)} onChange={() => setCh(ch.includes(o.id) ? ch.filter((x) => x !== o.id) : [...ch, o.id])} label={<span translate="no">{nom(o)}</span>} /></div>)}</div></> : null}
      <p className="help">Les pesées refusées, celles de votre récolte et celles qui ont déjà leur titre ne sont pas proposées.</p>
    </div> : <Empty>Aucune pesée d’un vendeur sans titre de mouvement.</Empty>}
  </Sheet>);
}

/* ---------- Registres › Titres de mouvement ---------- */
function TitresVue() {
  const { db, openTitre } = useApp(); const lect = useLectureSeule('registres'); const [regl, setRegl] = useState(false); const [pes, setPes] = useState(false); const [filtre, setFiltre] = useState('');
  const S = tmReglage(db); const L = tmTitres(db).filter((t) => !filtre || tmTypeDe(t) === filtre).sort((a, b) => String(b.date).localeCompare(String(a.date)) || String(b.numero).localeCompare(String(a.numero)));
  const sans = useMemo(() => { const d = new Date(); d.setDate(d.getDate() - 30); return tmOpsSansTitre(db, d.toISOString().slice(0, 10)); }, [db]); const pret = !!(S.accise && S.nom && S.rue && S.cp && S.ville);
  return (<div data-titres={L.length}>
    <DocExpBandeau id="titresMouvement" />
    <Aide id="titres-mouvement" resume="Titres de mouvement : Œnotrack prépare le fichier, vous le déposez dans Gamma 2">
      Œnotrack prépare le titre à partir de la cave (lot, volume, appellation, cépage, millésime, titre alcoométrique) et produit un fichier au format demandé par la douane. Vous déposez ce fichier vous-même dans Gamma 2, rubrique « Intégration DTI+ » : vous y relisez le brouillon, puis vous le validez. Œnotrack n’envoie rien à la douane.
      Le MVV accompagne les raisins, les moûts, les bourbes et les lies ; le DAE les vins en droits suspendus ; le DSA les vins en droits acquittés, en France. Les codes proposés (appellation, cépage, nomenclature) sont à vérifier.
    </Aide>
    <Sec title="Expéditeur" data-titres-expediteur={pret ? 'pret' : 'incomplet'} right={lect ? null : <Btn onClick={() => setRegl(true)} data-titres-reglages="">✎ Modifier l’expéditeur</Btn>}>
      {pret ? <p className="text-sm" translate="no">{[S.nom, tmAdresseTexte(S), S.accise ? `accise ${S.accise}` : '', S.entrepot ? `entrepôt ${S.entrepot}` : '', S.bureau ? `bureau ${S.bureau}` : ''].filter(Boolean).join(' · ')}</p>
        : <Notice tone="warn" title="Coordonnées de l’expéditeur à compléter">Indiquez votre nom, votre adresse et votre n° d’accise : ils sont repris dans chaque titre.</Notice>}
    </Sec>
    <Sec title="Titres de mouvement" right={lect ? null : <span className="flex flex-wrap gap-1">{TM_TYPES.map((t) => <Btn key={t.id} kind={t.id === 'mvv' ? 'primary' : undefined} onClick={() => openTitre({ type: t.id })} title={t.aide} data-titre-nouveau={t.id}>{`＋ ${t.label}`}</Btn>)}<Btn onClick={() => setPes(true)} data-titres-pesees="">＋ MVV de raisins…</Btn></span>}>
      {sans.length ? <p className="my-2 text-sm text-warn" data-titres-sans={sans.length}>{`⚠ ${sans.length} sortie(s) de cave ou entrée(s) de moûts des trente derniers jours sans titre de mouvement.`}</p> : null}
      <div className="mb-2 flex flex-wrap gap-1" role="group" aria-label="Type de titre">{[['', 'Tous'], ...TM_TYPES.map((t) => [t.id, t.label])].map(([v, l]) => <Btn key={v || 'tous'} size="sm" kind={filtre === v ? 'primary' : 'ghost'} aria-pressed={filtre === v} onClick={() => setFiltre(v)} data-titres-filtre={v || 'tous'}>{l}</Btn>)}</div>
      {L.length ? <Tbl rows={L} onRow={(t) => openTitre({ id: t.id })} rowProps={(t) => ({ 'data-titre-ligne': t.id })} cols={[{ h: 'N°', r: (t) => <span translate="no">{t.numero}</span> }, { h: 'Type', r: (t) => <Chip>{(tmType(tmTypeDe(t)) || {}).label}</Chip> },
        { h: 'Départ le', r: (t) => <span className="num whitespace-nowrap">{fmtDate(t.date)}</span> }, { h: 'Destinataire', r: (t) => <span translate="no">{tmDestinataireNom(db, t)}</span> },
        { h: 'Produits', r: (t) => <span className="text-sm" translate="no">{(t.articles || []).map((a) => a.code || tmProduitNom(t, a)).filter(Boolean).join(', ')}</span> }, { h: 'Quantité', cls: 'r', r: (t) => <span className="num">{tmQuantiteTexte(t)}</span> },
        { h: 'État', r: (t) => (t.statut === 'depose' ? <span className="flex flex-wrap gap-1"><Chip tone="ok">{`déposé · ${t.reference}`}</Chip>{tmEcarts(db, t).length ? <span data-titre-ligne-ecart={t.id}><Chip tone="bad">≠ saisie corrigée</Chip></span> : null}</span> : <Chip tone="warn">brouillon</Chip>) }]} />
        : <VideAction titre="Aucun titre de mouvement" texte="Préparez un titre ici, ou depuis une sortie de cave, une entrée de moûts ou une mise en carton (menu « ⋯ » de l’opération)." />}
    </Sec>
    {regl ? <TitreReglagesSheet onClose={() => setRegl(false)} /> : null}
    {pes ? <TitrePeseesSheet onClose={() => setPes(false)} /> : null}
  </div>);
}
