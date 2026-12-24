/* Œnotrack 0.135.0-alpha.1 — contrats d'achat et coopérative : option (Paramètres › Partenaires), Pressoir › « 🤝 Contrats & apports »
   (engagé / reçu par campagne, livraisons hors contrat, échéances de paiement, fichier des associés, relevés d'apports, document
   récapitulatif de l'engagement), fiche du partenaire (contrats, fiche associé). Moteur : 16yg-contrats-achat.js. */

// option de l'exploitation (Paramètres › Partenaires), droit d'écriture des paramètres
function CaReglageCard() {
  const { db, act, uid } = useApp(); const lect = useLectureSeule('params'); const r = caReglage(db);
  return (<div className="mb-3 rounded-md border border-line p-3" data-ca-reglage={r.actif ? 'actif' : 'inactif'}>
    <Check checked={r.actif} disabled={lect} onChange={(v) => act((d) => caReglageSet(d, { actif: v }, uid), v ? 'Contrats d’achat activés : Pressoir › Contrats & apports.' : 'Contrats d’achat désactivés.')} label={<span data-ca-actif="">Suivre les contrats d’achat (raisins, moûts, vins en vrac)</span>} />
    <span className="help block">{financesAffichees() ? 'Quantités engagées par campagne comparées aux pesées, aux entrées de moûts et aux réceptions de vin ; livraisons hors contrat signalées ; prix et échéances de paiement.' : 'Quantités engagées par campagne comparées aux pesées, aux entrées de moûts et aux réceptions de vin ; livraisons hors contrat signalées.'}</span>
    {r.actif ? <div className="mt-2 space-y-2">
      <Check checked={r.cooperative} disabled={lect} onChange={(v) => act((d) => caReglageSet(d, { cooperative: v }, uid), v ? 'Coopérative activée.' : 'Coopérative désactivée.')} label={<span data-ca-coop="">Cave coopérative : fiche associé, relevé d’apports, document récapitulatif de l’engagement</span>} />
      <div className="grid2">
        <Field label="Tolérance sur l’engagement (%)" help="Écart admis entre la quantité engagée et la quantité reçue, si le contrat n’en fixe pas."><NIB valeur={String(r.tolerance).replace('.', ',')} disabled={lect} onValide={(v) => act((d) => caReglageSet(d, { tolerance: v }, uid))} aria-label="Tolérance sur l’engagement en %" data-ca-tolerance="" /></Field>
      </div>
      {r.cooperative ? <div className="grid2">
        <Field label="Modalités de retrait (document récapitulatif)"><TAD value={r.retrait} disabled={lect} onChange={(v) => act((d) => caReglageSet(d, { retrait: v }, uid))} aria-label="Modalités de retrait" data-ca-retrait="" /></Field>
        {financesAffichees() ? <Field label="Modalités de paiement et de détermination du prix"><TAD value={r.prix} disabled={lect} onChange={(v) => act((d) => caReglageSet(d, { prix: v }, uid))} aria-label="Modalités de paiement et de détermination du prix" data-ca-prix-coop="" /></Field> : null}
      </div> : null}
    </div> : null}
  </div>);
}

// choix de plusieurs éléments : liste à recherche pour ajouter, pastilles pour retirer
function CaChoixMulti({ value, onChange, options, titre, data }) {
  const V = Array.isArray(value) ? value : []; const nom = (id) => (options.find((o) => o.value === id) || { label: `(${id})` }).label;
  return (<div data-ca-multi={data}>
    <div className="mb-1 flex flex-wrap gap-1">{V.length ? V.map((id) => <span key={id} className="chip"><span translate="no">{nom(id)}</span> <button type="button" className="linkish" onClick={() => onChange(V.filter((x) => x !== id))} aria-label={`Retirer ${nom(id)}`} data-ca-multi-retirer={id}>✕</button></span>) : <span className="text-xs text-ink2">Tous</span>}</div>
    <Combo value="" onChange={(v) => { if (v && !V.includes(v)) onChange([...V, v]); }} options={options.filter((o) => !V.includes(o.value))} placeholder="＋ Ajouter…" aria-label={`Ajouter (${titre})`} />
  </div>);
}

// objet d'un contrat : textes de l'interface et données séparés (traduction)
function CaObjet({ c }) {
  const { db } = useApp(); const o = (c && c.objet) || {};
  const donnees = [(o.appellationIds || []).map((id) => lbl(db, 'appellations', id)).join(', '), (o.cepageIds || []).map((id) => lbl(db, 'cepages', id)).join(', '), (o.cruIds || []).map((id) => cruName(db, id)).join(', '), o.qualif ? qLabel(o.qualif) : '', o.millesime || ''].filter(Boolean).join(' · ');
  return <span data-ca-objet=""><span>{caLabel(CA_PRODUITS, o.produit)}</span>{o.couleur ? <> · <span>{couleurLabel(db, o.couleur)}</span></> : null}{donnees ? <> · <span translate="no">{donnees}</span></> : null}{(o.parcelleIds || []).length ? <span>{` · ${o.parcelleIds.length} parcelle(s)`}</span> : null}</span>;
}
// écarts d'une livraison hors contrat : libellés de l'interface, valeurs des données
function CaHorsMotif({ r }) {
  const E = r.ecarts || []; if (!E.length) return <span data-ca-hors-motif="">Ne correspond à aucun contrat de ce partenaire.</span>;
  return <span data-ca-hors-motif="">{E.map((e, i) => <span key={i}>{i ? ' · ' : ''}<span>{CA_ECARTS[e.k] || e.k}</span>{' : '}<span translate="no">{e.v || '—'}</span></span>)}</span>;
}
const CaEtatChip = ({ etat }) => { const e = CA_ETATS[etat] || [etat, '']; return <Chip tone={e[1]} data-ca-etat={etat}>{e[0]}</Chip>; };
const CaStatutChip = ({ statut }) => { const s = caDef(CA_STATUTS, statut) || { label: statut, tone: '' }; return <Chip tone={s.tone} data-ca-statut={statut}>{s.label}</Chip>; };

/* ---------- formulaire d'un contrat ---------- */
function CaContratForm({ id, preset, annee, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const c0 = id ? caContratDe(db, id) : null; const p = c0 || preset || {};
  const S_ = (v) => (v == null ? '' : String(v).replace('.', ','));
  const o0 = p.objet || {}; const pr0 = p.prix || {};
  const [f, set] = useDraft({ partenaireId: p.partenaireId || '', type: p.type || 'pluriannuel', statut: p.statut || 'signe', numero: p.numero || '', numeroInterpro: p.numeroInterpro || '', enregistreLe: p.enregistreLe || '',
    campagneDebut: p.campagneDebut != null ? String(p.campagneDebut) : String(annee || caCampagneDe(todayISO())), campagneFin: p.campagneFin != null ? String(p.campagneFin) : '', tacite: !!p.tacite, preavis: p.preavis || '',
    dateProposition: p.dateProposition || '', dateSignature: p.dateSignature || '', resilieLe: p.resilieLe || '', parentId: p.parentId || '', courtierId: p.courtierId || '', centrePressurage: p.centrePressurage || '', reserveProp: !!p.reserveProp, notes: p.notes || '',
    objet: { produit: o0.produit || 'raisins', unite: o0.unite || 'kg', quantite: S_(o0.quantite), min: S_(o0.min), max: S_(o0.max), tolerance: S_(o0.tolerance), appellationIds: o0.appellationIds || [], cepageIds: o0.cepageIds || [], cruIds: o0.cruIds || [], parcelleIds: o0.parcelleIds || [], couleur: o0.couleur || '', qualif: o0.qualif || '', millesime: o0.millesime || '', notes: o0.notes || '' },
    prix: { mode: pr0.mode || '', valeur: S_(pr0.valeur), unite: pr0.unite || '', paiement: pr0.paiement || '', texte: pr0.texte || '' }, prixLignes: caPrixLignesForm(p) }); // 0.185.0-alpha.1 : prix par cru et par cépage
  const o = f.objet; const setO = (k, v) => set('objet', { ...o, [k]: v }); const pr = f.prix; const setP = (k, v) => set('prix', { ...pr, [k]: v });
  const unites = CA_UNITES_PRODUIT[o.produit] || ['kg'];
  const save = () => { const r = act((d) => caSave(d, finSaisieContrat(f), id || null, uid), id ? 'Contrat modifié.' : 'Contrat enregistré.'); if (r && r.ok) onClose(); };
  const parts = (db.apporteurs || []).filter((a) => a.apporteur !== false || a.vendeur || a.id === f.partenaireId);
  const cadres = caContrats(db).filter((c) => c.id !== id && c.type === 'cadre' && (!f.partenaireId || c.partenaireId === f.partenaireId));
  const ctl = useMemo(() => caControle(db, finSaisieContrat(f)), [db, f]); const alertes = ctl.contrat ? caContratAlertes(db, ctl.contrat) : [];
  const parcs = (db.parcelles || []).slice().sort((x, y) => ((x.apporteurId === f.partenaireId) === (y.apporteurId === f.partenaireId) ? 0 : x.apporteurId === f.partenaireId ? -1 : 1));
  const A = (db.lists.appellations || []).filter((a) => !a.masque || o.appellationIds.includes(a.id));
  return (<FormSheet title={id ? `Modifier le contrat ${c0.numero}` : 'Nouveau contrat d’achat'} sub={CA_MENTION} onClose={onClose} onSave={save} wide>
    <div className="space-y-3" data-ca-form="">
      <div className="grid2">
        <Field label="Vendeur" champ="partenaireId" help={(() => { const v = (db.apporteurs || []).find((a) => a.id === f.partenaireId); const s = partenaireStatutDe(v); return s ? <span data-ca-vendeur-statut={s.id}>{s.label}</span> : undefined; })()}><SI plain value={f.partenaireId} onChange={(v) => set('partenaireId', v)} options={[{ value: '', label: '—' }, ...parts.map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Vendeur" data-ca-partenaire="" /></Field>
        <Field label="Type de contrat" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={CA_TYPES.map((t) => ({ value: t.id, label: finTypeLabel(t.id) }))} aria-label="Type de contrat" data-ca-type="" /></Field>
        <Field label="Statut" champ="statut"><SI plain value={f.statut} onChange={(v) => set('statut', v)} options={CA_STATUTS.map((t) => ({ value: t.id, label: t.label }))} aria-label="Statut du contrat" data-ca-statut-choix="" /></Field>
        <Field label="N° du contrat" champ="numero" help="Proposé par Œnotrack (CA-année-n°), modifiable."><TI value={f.numero} onChange={(v) => set('numero', v)} placeholder={caNumeroSuivant(db, num(f.campagneDebut) || caCampagneDe(todayISO()))} aria-label="N° du contrat" /></Field>
        <Field label="N° d’enregistrement de l’interprofession" champ="numeroInterpro" help="Comité Champagne, visa d’une interprofession ou de FranceAgriMer."><TI value={f.numeroInterpro} onChange={(v) => set('numeroInterpro', v)} aria-label="N° d’enregistrement de l’interprofession" data-ca-interpro="" /></Field>
        <Field label="Enregistré le" champ="enregistreLe"><DI value={f.enregistreLe} onChange={(v) => set('enregistreLe', v)} aria-label="Enregistré le" /></Field>
        <Field label="Première campagne (vendanges)" champ="campagneDebut"><TI value={f.campagneDebut} onChange={(v) => set('campagneDebut', v)} inputMode="numeric" aria-label="Première campagne" data-ca-debut="" /></Field>
        <Field label="Dernière campagne" champ="campagneFin" help="Vide : sans fin."><TI value={f.campagneFin} onChange={(v) => set('campagneFin', v)} inputMode="numeric" aria-label="Dernière campagne" data-ca-fin="" /></Field>
        <Field label="Proposition du vendeur reçue le" champ="dateProposition"><DI value={f.dateProposition} onChange={(v) => set('dateProposition', v)} aria-label="Proposition reçue le" /></Field>
        <Field label="Signé le" champ="dateSignature"><DI value={f.dateSignature} onChange={(v) => set('dateSignature', v)} aria-label="Signé le" /></Field>
        {f.statut === 'resilie' ? <Field label="Résilié le" champ="resilieLe"><DI value={f.resilieLe} onChange={(v) => set('resilieLe', v)} aria-label="Résilié le" /></Field> : null}
        {f.type === 'application' ? <Field label="Contrat-cadre" champ="parentId"><SI plain value={f.parentId} onChange={(v) => set('parentId', v)} options={[{ value: '', label: '—' }, ...cadres.map((c) => ({ value: c.id, label: c.numero }))]} aria-label="Contrat-cadre" /></Field> : null}
        <Field label="Courtier (facultatif)" champ="courtierId"><SI plain value={f.courtierId} onChange={(v) => set('courtierId', v)} options={[{ value: '', label: '—' }, ...(db.apporteurs || []).slice().sort((x, y) => (y.statutPro === 'courtier') - (x.statutPro === 'courtier')).map((a) => ({ value: a.id, label: a.nom }))]} aria-label="Courtier" /></Field>
        <Field label="Centre de pressurage désigné (facultatif)"><TI value={f.centrePressurage} onChange={(v) => set('centrePressurage', v)} aria-label="Centre de pressurage" /></Field>
        <Field label="Préavis, résiliation"><TI value={f.preavis} onChange={(v) => set('preavis', v)} aria-label="Préavis et clauses de résiliation" /></Field>
      </div>
      <div className="flex flex-wrap gap-4"><Check checked={f.tacite} onChange={(v) => set('tacite', v)} label="Tacite reconduction" /><Check checked={f.reserveProp} onChange={(v) => set('reserveProp', v)} label={financesAffichees() ? 'Clause de réserve de propriété (suivie dans les lots jusqu’au paiement)' : 'Clause de réserve de propriété (suivie dans les lots jusqu’à sa levée)'} /></div>
      <Group label="Objet du contrat" champ="objet.produit">
        <div className="space-y-2" data-ca-objet-champs="">
          <div className="grid2">
            <Field label="Produit acheté" champ="objet.produit"><SI plain value={o.produit} onChange={(v) => set('objet', { ...o, produit: v, unite: (CA_UNITES_PRODUIT[v] || ['kg']).includes(o.unite) ? o.unite : CA_UNITES_PRODUIT[v][0] })} options={CA_PRODUITS.map((x) => ({ value: x.id, label: x.label }))} aria-label="Produit acheté" data-ca-produit="" /></Field>
            <Field label="Unité de l’engagement" champ="objet.unite" help={caUniteSuivie(o.unite) ? 'Comparée chaque campagne à ce qui est reçu.' : 'Notée sur le contrat ; le reçu est affiché sans comparaison.'}><SI plain value={o.unite} onChange={(v) => setO('unite', v)} options={unites.map((u) => ({ value: u, label: caLabel(CA_UNITES, u) }))} aria-label="Unité de l’engagement" data-ca-unite="" /></Field>
            <Field label="Quantité engagée par campagne" champ="objet.quantite"><NI value={o.quantite} unite={o.unite} onChange={(v) => setO('quantite', v)} aria-label="Quantité engagée par campagne" data-ca-quantite="" /></Field>
            <Field label="Tolérance (%)" champ="objet.tolerance" help={`Vide : ${fmt(caReglage(db).tolerance, 1)} % (réglage commun).`}><NI value={o.tolerance} onChange={(v) => setO('tolerance', v)} aria-label="Tolérance en %" data-ca-tolerance-contrat="" /></Field>
            <Field label="Minimum (facultatif)" champ="objet.min"><NI value={o.min} onChange={(v) => setO('min', v)} aria-label="Minimum" /></Field>
            <Field label="Maximum (facultatif)" champ="objet.max"><NI value={o.max} onChange={(v) => setO('max', v)} aria-label="Maximum" /></Field>
            <Field label="Couleur"><SI plain value={o.couleur} onChange={(v) => setO('couleur', v)} options={[{ value: '', label: '—' }, ...couleurList(db).filter((x) => ['blanc', 'rose', 'rouge'].includes(x.id)).map((x) => ({ value: x.id, label: x.label }))]} aria-label="Couleur" /></Field>
            <Field label="Revendication"><SI plain value={o.qualif} onChange={(v) => setO('qualif', v)} options={[{ value: '', label: '—' }, ...QUALIFS.map((q) => ({ value: q.id, label: q.code }))]} aria-label="Revendication" /></Field>
            {o.produit === 'vins' ? <Field label="Millésime (année de récolte de référence)"><TI value={o.millesime} onChange={(v) => setO('millesime', v)} aria-label="Millésime" /></Field> : null}
          </div>
          <div className="grid2">
            <Field label="Appellations"><CaChoixMulti value={o.appellationIds} onChange={(v) => setO('appellationIds', v)} options={A.map((a) => ({ value: a.id, label: a.label }))} titre="appellations" data="appellations" /></Field>
            <Field label="Cépages"><CaChoixMulti value={o.cepageIds} onChange={(v) => setO('cepageIds', v)} options={(db.lists.cepages || []).map((x) => ({ value: x.id, label: x.label }))} titre="cépages" data="cepages" /></Field>
            <Field label="Crus"><CaChoixMulti value={o.cruIds} onChange={(v) => setO('cruIds', v)} options={(db.crus || []).filter((x) => !x.masque || o.cruIds.includes(x.id)).map((x) => ({ value: x.id, label: x.nom }))} titre="crus" data="crus" /></Field>
            <Field label="Parcelles"><CaChoixMulti value={o.parcelleIds} onChange={(v) => setO('parcelleIds', v)} options={parcs.map((x) => ({ value: x.id, label: x.nom || x.id }))} titre="parcelles" data="parcelles" /></Field>
          </div>
          <span className="help block">Une livraison du vendeur qui ne correspond pas à ces critères est signalée « hors contrat ». Vide = tous.</span>
        </div>
      </Group>
      {financesAffichees() ? <Group label="Prix et paiement" champ="prix.valeur">
        <div className="grid2" data-ca-prix="">
          <Field label="Prix"><SI plain value={pr.mode} onChange={(v) => setP('mode', v)} options={CA_PRIX_MODES.map((x) => ({ value: x.id, label: x.label }))} aria-label="Mode de prix" data-ca-prix-mode="" /></Field>
          <Field label="Prix (€)" champ="prix.valeur"><NI value={pr.valeur} onChange={(v) => setP('valeur', v)} aria-label="Prix en euros" data-ca-prix-valeur="" /></Field>
          <Field label="Par" champ="prix.unite"><SI plain value={pr.unite} onChange={(v) => setP('unite', v)} options={[{ value: '', label: '—' }, { value: 'kg', label: 'kg' }, { value: 'hL', label: 'hL' }, { value: 'bouteille', label: 'bouteille' }]} aria-label="Unité du prix" data-ca-prix-unite="" /></Field>
          <Field label="Échéancier de paiement"><SI plain value={pr.paiement} onChange={(v) => setP('paiement', v)} options={[{ value: '', label: '—' }, ...CA_PAIEMENTS.map((x) => ({ value: x.id, label: x.label }))]} aria-label="Échéancier de paiement" data-ca-paiement="" /></Field>
        </div>
        <CaPrixLignesChamps f={f} set={set} />{/* 0.185.0-alpha.1 */}
        <Field label="Formule, indicateurs, primes"><TA value={pr.texte} onChange={(v) => setP('texte', v)} aria-label="Formule, indicateurs et primes" /></Field>
      </Group> : null}
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} aria-label="Notes du contrat" /></Field>
      {alertes.length ? <div data-ca-contrat-alertes=""><Notice tone="info">{alertes.map((a, i) => <div key={i}>{a}</div>)}</Notice></div> : null}
    </div>
  </FormSheet>);
}

/* ---------- avenants ---------- */
function CaAvenantsSheet({ cid, annee, onClose }) {
  const { db, uid, defaultDate } = useApp(); const act = useActFiche(); const lect = useLectureSeule('pressoir'); const c = caContratDe(db, cid); const suppr = useSupprimer();
  const [f, set] = useDraft({ date: defaultDate, campagne: String(annee || ''), quantite: '', motif: '', numeroInterpro: '' });
  if (!c) return null;
  const ajouter = () => act((d) => caAvenantSave(d, cid, f, null, uid), 'Avenant enregistré.');
  const L = (c.avenants || []).slice().sort((x, y) => (x.date < y.date ? 1 : -1)); const u = (c.objet || {}).unite;
  return (<Sheet title={`Avenants — contrat ${c.numero}`} sub="Changement de la quantité engagée pour une campagne : l’avenant le plus récent l’emporte." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-3" data-ca-avenants={L.length}>
      <Tbl rows={L} empty="Aucun avenant." cols={[{ h: 'Date', r: (a) => fmtDate(a.date) }, { h: 'Campagne', r: (a) => a.campagne }, { h: 'Quantité', cls: 'r', r: (a) => <b className="num">{caQteTexte(a.quantite, u)}</b> },
        { h: 'Motif', r: (a) => <span translate="no">{a.motif || ''}</span> }, { h: 'N° interprofession', r: (a) => <span translate="no">{a.numeroInterpro || ''}</span> },
        { h: '', r: (a) => (lect ? null : <Btn size="sm" kind="danger" onClick={() => suppr('Supprimer cet avenant ?', (d) => caAvenantDelete(d, cid, a.id), 'Avenant supprimé.')} data-ca-avenant-supprimer={a.id}>Supprimer</Btn>) }]} />
      {!lect ? <Group label="Nouvel avenant" champ="date"><div className="grid2" data-ca-avenant-form="">
        <Field label="Date" champ="date"><DI value={f.date} onChange={(v) => set('date', v)} aria-label="Date de l’avenant" /></Field>
        <Field label="Campagne" champ="campagne"><TI value={f.campagne} onChange={(v) => set('campagne', v)} inputMode="numeric" aria-label="Campagne de l’avenant" data-ca-avenant-campagne="" /></Field>
        <Field label={`Quantité engagée (${caLabel(CA_UNITES, u)})`} champ="quantite"><NI value={f.quantite} onChange={(v) => set('quantite', v)} aria-label="Nouvelle quantité engagée" data-ca-avenant-quantite="" /></Field>
        <Field label="Motif"><TI value={f.motif} onChange={(v) => set('motif', v)} aria-label="Motif de l’avenant" /></Field>
        <Field label="N° d’enregistrement de l’avenant"><TI value={f.numeroInterpro} onChange={(v) => set('numeroInterpro', v)} aria-label="N° d’enregistrement de l’avenant" /></Field>
      </div><Btn kind="primary" className="mt-2" onClick={ajouter} data-ca-avenant-ajouter="">＋ Ajouter l’avenant</Btn></Group> : null}
    </div>
  </Sheet>);
}

/* ---------- échéances de paiement d'une campagne ---------- */
function CaEcheancesSheet({ cid, annee, onClose }) {
  const { db } = useApp(); const act = useActFiche(); const lect = useLectureSeule('pressoir'); const c = caContratDe(db, cid);
  const S = useMemo(() => caSuivi(db, annee).lignes.find((l) => l.contrat.id === cid) || null, [db, annee, cid]);
  const S_ = (v) => (v == null ? '' : String(v).replace('.', ','));
  const init = () => caPaiements(c, annee).map((e) => ({ ...e, pct: S_(e.pct), montant: S_(e.montant) }));
  const [L, setL] = useState(init);
  if (!c) return null;
  const tot = caMontant(c, S); const maj = (i, k, v) => setL(L.map((e, j) => (j === i ? { ...e, [k]: v } : e)));
  const proposer = () => setL(caEcheancesProposees(c, annee, S ? S.items : []).map((e) => ({ ...e, pct: S_(e.pct), montant: '' })));
  const save = () => { const r = act((d) => caEcheancesSet(d, cid, annee, L), 'Échéancier enregistré.'); if (r && r.ok) onClose(); };
  const alertes = caEcheancesAlertes(c, L.map((e) => ({ ...e, pct: hasNum(e.pct) ? num(e.pct) : null })));
  return (<FormSheet title={`Échéances — contrat ${c.numero} · vendanges ${annee}`} sub={tot != null ? `Montant d’après le prix et le reçu : ${fmt(tot, 2)} €` : 'Montant à indiquer par échéance (le prix n’est pas fixe ou rien n’est reçu).'} onClose={onClose} onSave={save} readOnly={lect} wide>
    <div className="space-y-2" data-ca-echeances={L.length}>
      {!lect ? <div className="flex flex-wrap gap-2"><Btn onClick={proposer} disabled={!((c.prix || {}).paiement) || c.prix.paiement === 'libre'} data-ca-echeances-proposer="">Proposer l’échéancier du contrat</Btn><Btn onClick={() => setL([...L, { id: '', date: '', libelle: '', pct: '', montant: '', payeLe: '', ref: '' }])} data-ca-echeance-ajouter="">＋ Échéance</Btn></div> : null}
      {L.map((e, i) => <div key={i} className="grid gap-2 rounded-md border border-line p-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(130px,1fr))' }} data-ca-echeance={i}>
        <Field label="Date" champ={`echeances.${i}.date`}><DI value={e.date} onChange={(v) => maj(i, 'date', v)} aria-label={`Date de l’échéance ${i + 1}`} /></Field>
        <Field label="Libellé"><TI value={e.libelle} onChange={(v) => maj(i, 'libelle', v)} aria-label={`Libellé de l’échéance ${i + 1}`} /></Field>
        <Field label="%" champ={`echeances.${i}.pct`}><NI value={e.pct} onChange={(v) => maj(i, 'pct', v)} aria-label={`Pourcentage de l’échéance ${i + 1}`} /></Field>
        <Field label="Montant (€)" champ={`echeances.${i}.montant`}><NI value={e.montant} onChange={(v) => maj(i, 'montant', v)} aria-label={`Montant de l’échéance ${i + 1}`} /></Field>
        <Field label="Payée le" champ={`echeances.${i}.payeLe`}><DI value={e.payeLe} onChange={(v) => maj(i, 'payeLe', v)} aria-label={`Échéance ${i + 1} payée le`} data-ca-echeance-payee={i} /></Field>
        <Field label="Référence"><TI value={e.ref} onChange={(v) => maj(i, 'ref', v)} aria-label={`Référence du paiement ${i + 1}`} /></Field>
        {!lect ? <div className="self-end"><Btn size="sm" kind="danger" onClick={() => setL(L.filter((_, j) => j !== i))} aria-label={`Retirer l’échéance ${i + 1}`}>✕</Btn></div> : null}
      </div>)}
      {!L.length ? <p className="text-sm text-ink2">Aucune échéance pour cette campagne.</p> : null}
      {alertes.length ? <div data-ca-echeances-alertes=""><Notice tone="warn">{alertes.map((a, i) => <div key={i}>{a}</div>)}</Notice></div> : null}
    </div>
  </FormSheet>);
}

/* ---------- détail d'un contrat pour une campagne ---------- */
function CaContratSheet({ l, onClose }) {
  const { db } = useApp(); const c = l.contrat; const u = l.unite; const alertes = caContratAlertes(db, c); const lect = useLectureSeule('pressoir'); const [rat, setRat] = useState(null); const avecPrix = financesAffichees() && caPrixCalculable(c);
  return (<Sheet wide title={`Contrat ${c.numero} — ${apporteurName(db, c.partenaireId)}`} sub={`Vendanges ${l.campagne}`} onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-3" data-ca-contrat={c.id}>
      <div className="flex flex-wrap items-center gap-2"><CaStatutChip statut={c.statut} /><CaEtatChip etat={l.etat} /><span className="text-sm"><CaObjet c={c} /></span></div>
      <div className="grid gap-2 text-sm" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(160px,1fr))' }}>
        <div><div className="lbl">Engagé</div><b className="num">{caQteTexte(l.engage, u)}</b></div>
        <div><div className="lbl">Reçu</div><b className="num" data-ca-recu-detail="">{l.suivi ? caQteTexte(l.recu, u) : `${fmt(l.recuKg, 0)} kg · ${fmt(l.recuHL, 2)} hL`}</b></div>
        {l.suivi ? <div><div className="lbl">Tolérance</div><span className="num">{`${caQteTexte(l.min, u)} – ${caQteTexte(l.max, u)}`}</span></div> : null}
        {c.numeroInterpro ? <div><div className="lbl">N° d’enregistrement</div><span translate="no">{c.numeroInterpro}</span></div> : null}
      </div>
      {alertes.length ? <Notice tone="info">{alertes.map((a, i) => <div key={i}>{a}</div>)}</Notice> : null}
      {l.suivi && l.parCepage.length ? <div className="grid2"><div><div className="lbl">Par cépage</div><ul className="text-sm">{l.parCepage.map((x) => <li key={x.id} className="flex justify-between gap-2"><span translate="no">{x.id ? lbl(db, 'cepages', x.id) : '—'}</span><span className="num">{caQteTexte(x.q, u)}</span></li>)}</ul></div>
        <div><div className="lbl">Par cru</div><ul className="text-sm">{l.parCru.map((x) => <li key={x.id} className="flex justify-between gap-2"><span translate="no">{x.id ? cruName(db, x.id) : '—'}</span><span className="num">{caQteTexte(x.q, u)}</span></li>)}</ul></div></div> : null}
      {financesAffichees() ? <CaMontantBloc l={l} /> : null}{/* 0.185.0-alpha.1 */}
      <Tbl rows={l.items.map((r, i) => ({ ...r, id: `${r.opId}-${i}` }))} empty="Rien de reçu pour ce contrat cette campagne." rowProps={(r) => ({ 'data-ca-livraison': caLivraisonCle(r) })} cols={[
        { h: 'Date', r: (r) => fmtDate(r.date) }, { h: 'Réception', r: (r) => (r.kind === 'pesee' ? `Pesée n° ${r.num || '?'}` : r.kind === 'mout' ? 'Entrée de moûts' : 'Réception de vin') },
        { h: 'Cépage, cru', r: (r) => <span translate="no">{[r.cepageIds.map((x) => lbl(db, 'cepages', x)).join(', '), r.cruIds.map((x) => cruName(db, x)).join(', ')].filter(Boolean).join(' · ')}</span> },
        { h: 'Quantité', cls: 'r', r: (r) => <span className="num">{r.kind === 'pesee' ? `${fmt(r.kg, 0)} kg` : fmtL(r.volL)}</span> }, { h: 'Pièce', r: (r) => <span translate="no">{r.ref || ''}</span> },
        ...(avecPrix ? [{ h: 'Prix', cls: 'r', r: (r) => { const p = caPrixLivraison(c, r); return p.valeur != null ? <span className="num" title={CA_PRIX_REGLES[p.regle]}>{`${fmt(p.valeur, 2)} €`}</span> : <Chip tone="warn">sans prix</Chip>; } }] : []),
        { h: 'Rattachement', r: (r) => <span className="flex flex-wrap items-center gap-1">{r.manuel ? <Chip tone="info" data-ca-manuel="">choisi à la main</Chip> : null}{r.manuel && (r.ecarts || []).length ? <span className="text-xs"><CaHorsMotif r={r} /></span> : null}{lect ? null : <Btn size="sm" onClick={() => setRat(caLivraisonCle(r))} data-ca-changer="">Changer…</Btn>}</span> }]} />
      {rat ? <CaRattacherSheet cle={rat} onClose={() => setRat(null)} /> : null}
    </div>
  </Sheet>);
}

/* ---------- impressions ---------- */
function CaReleveRapport({ pid, annee }) {
  const { db } = useApp(); const rel = caReleveApports(db, pid, annee); const p = (db.apporteurs || []).find((a) => a.id === pid) || {}; const as = caAssocieDe(p);
  const desc = (r) => [r.cepageIds.map((x) => lbl(db, 'cepages', x)).join(', '), r.cruIds.map((x) => cruName(db, x)).join(', '), r.parcelleId ? ((db.parcelles || []).find((x) => x.id === r.parcelleId) || {}).nom || '' : '', r.appellationId ? lbl(db, 'appellations', r.appellationId) : ''].filter(Boolean).join(' · ');
  return (<div className="rpt-item" data-ca-releve={pid}>
    <ReportHead title={`Relevé d’apports — ${p.nom || ''}`} sub={`Vendanges ${annee}${as ? ` · associé n° ${as.numero}` : ''}`} />
    <PartenaireIdents p={p} />
    <RTable head={['Date', 'Réception', 'Cépage, cru, parcelle, appellation', 'Quantité', 'TAP (% vol.)', 'État sanitaire']} rows={rel.apports.map((r) => [fmtDate(r.date), r.kind === 'pesee' ? `Pesée n° ${r.num || '?'}` : r.kind === 'mout' ? 'Entrée de moûts' : 'Réception de vin', desc(r), r.kind === 'pesee' ? `${fmt(r.kg, 0)} kg` : fmtL(r.volL), r.tap != null ? fmt(r.tap, 2) : '', r.etat ? (ETATS_SANITAIRES.find((e) => e.id === r.etat) || { label: r.etat }).label : ''])} empty="Aucun apport cette campagne." />
    {rel.refus.length ? <><h2>Apports refusés</h2><RTable head={['Date', 'Pesée', 'Cépage, cru', 'Poids (kg)', 'Motif']} rows={rel.refus.map((r) => [fmtDate(r.date), `n° ${r.num || '?'}`, desc({ ...r, parcelleId: '', appellationId: '' }), fmt(r.kg, 0), r.motif])} /></> : null}
    <p data-ca-releve-total=""><b><span>{`Raisins : ${fmt(rel.kg, 0)} kg`}</span>{rel.hL > 0 ? <span>{` · Moûts et vins : ${fmt(rel.hL, 2)} hL`}</span> : null}{rel.tap != null ? <span>{` · TAP moyen : ${fmt(rel.tap, 2)} % vol.`}</span> : null}</b></p>
    {rel.parCepage.length ? <RTable head={['Cépage', 'Poids (kg)']} rows={rel.parCepage.map((x) => [x.id ? lbl(db, 'cepages', x.id) : '—', fmt(x.kg, 0)])} /> : null}
    {rel.parCru.length ? <RTable head={['Cru', 'Poids (kg)']} rows={rel.parCru.map((x) => [x.id ? cruName(db, x.id) : '—', fmt(x.kg, 0)])} /> : null}
    <CaReleveReserve pid={pid} annee={annee} />{/* 0.185.0-alpha.1 */}
    <p className="muted">{CA_MENTION}</p>
  </div>);
}
function CaRelevesSheet({ pids, annee, onClose }) {
  const ref = useRef(null); const out = useReportOutput(ref, `releves-apports-${annee}`, { orientation: 'portrait' });
  return (<Sheet wide title={`Relevés d’apports — vendanges ${annee}`} sub="une page par partenaire" onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-ca-releves={pids.length}>{pids.map((pid) => <CaReleveRapport key={pid} pid={pid} annee={annee} />)}</div></div>
  </Sheet>);
}
function CaRecapSheet({ pid, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const R = caRecapitulatif(db, pid); const out = useReportOutput(ref, `recapitulatif-engagement-${R ? R.partenaire.nom : ''}`, { orientation: 'portrait' });
  if (!R) return null; const e = R.engagement;
  return (<Sheet wide title={`Document récapitulatif de l’engagement — ${R.partenaire.nom}`} sub="À remettre à l’associé à l’adhésion, à chaque modification et après chaque assemblée générale ordinaire (code rural, art. L521-3 h)." onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-ca-recap={pid}>
      <ReportHead title={`Engagement de l’associé coopérateur — ${R.partenaire.nom}`} sub={`n° d’inscription ${R.associe.numero} · adhésion le ${fmtDate(R.associe.adhesion)}`} />
      <h2>Capital souscrit</h2>
      <RTable head={['Catégorie de parts', 'Nombre', 'Valeur d’une part (€)', 'Montant (€)']} rows={[...R.parts.map((x) => [x.categorie, fmt(x.nombre, 0), x.valeur != null ? fmt(x.valeur, 2) : '', x.valeur != null ? fmt(x.nombre * x.valeur, 2) : '']), ['Total', '', '', fmt(R.capital, 2)]]} empty="Aucune part saisie." />
      <h2>Engagement d’apport</h2>
      <RTable head={['', '']} rows={[['Nature', caLabel(CA_ENGAGEMENTS, e.type)], ['Durée', e.duree ? `${fmt(e.duree, 0)} an(s)` : ''], ['Début', fmtDate(e.debut)], ['Échéance', R.echeance ? fmtDate(R.echeance) : ''], ['Reconduction', e.tacite ? 'tacite, par périodes de même durée, sauf retrait notifié avant le terme' : 'non'], ['Surface engagée', e.surfaceHa != null ? `${fmt(e.surfaceHa, 4)} ha` : ''], ['Quantités et caractéristiques des produits', e.quantites || '']]} />
      {R.parcelles.length ? <RTable head={['Parcelle', 'Cru', 'Cépage', 'Surface']} rows={R.parcelles.map((x) => [x.nom, x.cru, x.cepage, x.surface ? `${fmt(x.surface, 2)} a` : ''])} /> : null}
      <h2>Modalités de retrait</h2><p data-ca-recap-retrait="">{R.retrait || 'Selon les statuts de la coopérative.'}</p>
      {/* 0.194.0-alpha.1 : prix masqués → la rubrique demandée par la loi ne s'imprime qu'avec le texte déjà saisi */}
      {financesAffichees() || R.prix ? <><h2>Modalités de paiement et de détermination du prix</h2><p data-ca-recap-prix="">{R.prix || 'Selon les statuts et le règlement intérieur de la coopérative (acomptes, compléments de prix, ristournes).'}</p></> : null}
      <p className="muted"><span>{`Édité le ${fmtDate(R.date)}.`}</span> <span>{CA_MENTION}</span></p>
    </div></div>
  </Sheet>);
}
function CaSuiviSheet({ annee, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const S = caSuivi(db, annee); const out = useReportOutput(ref, `contrats-achat-${annee}`, { orientation: 'paysage' });
  return (<Sheet wide title={`Contrats d’achat — vendanges ${annee}`} sub={CA_MENTION} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-ca-suivi-impression="">
      <ReportHead title={`Contrats d’achat — engagé et reçu`} sub={`Vendanges ${annee}`} />
      <RTable head={['Contrat', 'Vendeur', 'Objet', 'Engagé', 'Reçu', 'Reste', 'Au-delà', 'État']} rows={S.lignes.map((l) => [l.contrat.numero, apporteurName(db, l.contrat.partenaireId), caObjetTexte(db, l.contrat), caQteTexte(l.engage, l.unite), l.suivi ? caQteTexte(l.recu, l.unite) : `${fmt(l.recuKg, 0)} kg`, l.suivi ? caQteTexte(l.reste, l.unite) : '', l.suivi ? caQteTexte(l.depassement, l.unite) : '', (CA_ETATS[l.etat] || [l.etat])[0]])} empty="Aucun contrat pour cette campagne." />
      {S.hors.length ? <><h2>Livraisons hors contrat</h2><RTable head={['Date', 'Vendeur', 'Quantité', 'Hors contrat']} rows={S.hors.map((r) => [fmtDate(r.date), apporteurName(db, r.partenaireId), r.kind === 'pesee' ? `${fmt(r.kg, 0)} kg` : fmtL(r.volL), <CaHorsMotif r={r} />])} /></> : null}
      <p className="muted">{CA_MENTION}</p>
    </div></div>
  </Sheet>);
}

/* ---------- Pressoir › Contrats & apports ---------- */
function ContratsAchatView({ annee }) {
  const { db, act, defaultDate } = useApp(); const lect = useLectureSeule('pressoir'); const lectP = useLectureSeule('params'); const suppr = useSupprimer();
  const S = useMemo(() => caSuivi(db, annee), [db, annee]); const fin = financesAffichees(); const E = useMemo(() => (fin ? caEcheancesEtat(db, annee) : []), [db, annee, fin]);
  const coop = caCoopActif(db); const A = useMemo(() => (coop ? caAssocies(db) : []), [db, coop]);
  const [form, setForm] = useState(null); const [av, setAv] = useState(null); const [ech, setEch] = useState(null); const [det, setDet] = useState(null); const [imp, setImp] = useState(false);
  const [rel, setRel] = useState(null); const [recap, setRecap] = useState(null); const [fiche, setFiche] = useState(null); const [relPid, setRelPid] = useState('');
  const [paye, setPaye] = useState(null); const annulerPaye = useRpAnnuler(); const [rat, setRat] = useState(null); const [exp, setExp] = useState(false); // 0.185.0-alpha.1
  const autres = caContrats(db).filter((c) => !S.lignes.some((l) => l.contrat.id === c.id));
  const avecApports = uniq(caReceptions(db, annee).map((r) => r.partenaireId));
  const payer = (x) => act((d) => caEcheancePayer(d, x.contrat.id, annee, x.echeance.id, defaultDate), 'Échéance marquée payée.');
  const u = (l) => l.unite;
  return (<div data-contrats-achat={S.lignes.length}>
    <Notice tone="info">{CA_MENTION}</Notice>
    {S.alertes.length ? <div className="mt-2" data-ca-alertes={S.alertes.length}><Notice tone="warn">{S.alertes.map((a, i) => <div key={i}>{a.msg}</div>)}</Notice></div> : null}
    <Sec className="mt-4" title={`Contrats — vendanges ${annee}`} right={<>{!lect ? <Btn kind="primary" onClick={() => setForm({})} data-ca-nouveau="">＋ Nouveau contrat</Btn> : null}<Btn onClick={() => setImp(true)} data-ca-imprimer="">🖨 Imprimer le suivi</Btn>{caContrats(db).length ? <Btn onClick={() => setExp(true)} data-ca-exporter="">⬇ Exporter (Excel)</Btn> : null}</>}>
      <Tbl rows={S.lignes.map((l) => ({ ...l, id: l.contrat.id }))} onRow={(l) => setDet(l)} empty="Aucun contrat pour cette campagne." rowProps={(l) => ({ 'data-ca-ligne': l.contrat.id })} cols={[
        { h: 'Contrat', r: (l) => <span><b translate="no">{l.contrat.numero}</b>{l.contrat.numeroInterpro ? <span className="block text-xs text-ink2" translate="no">{l.contrat.numeroInterpro}</span> : null}</span> },
        { h: 'Vendeur', r: (l) => <span translate="no">{apporteurName(db, l.contrat.partenaireId)}</span> }, { h: 'Objet', r: (l) => <span className="text-sm"><CaObjet c={l.contrat} /></span> },
        { h: 'Engagé', cls: 'r', r: (l) => <span className="num" data-ca-engage="">{caQteTexte(l.engage, u(l))}</span> },
        { h: 'Reçu', cls: 'r', r: (l) => { const n = l.items.filter((r) => r.manuel).length; return <span><b className="num" data-ca-recu="">{l.suivi ? caQteTexte(l.recu, u(l)) : `${fmt(l.recuKg, 0)} kg`}</b>{n ? <span className="block text-xs text-ink2" data-ca-manuels={n}>{`dont ${n} livraison(s) choisie(s) à la main`}</span> : null}</span>; } },
        { h: 'Reste · au-delà', cls: 'r', r: (l) => (l.suivi ? <span className="num">{l.depassement > 0 ? `+ ${caQteTexte(l.depassement, u(l))}` : caQteTexte(l.reste, u(l))}</span> : '—') },
        { h: 'État', r: (l) => <CaEtatChip etat={l.etat} /> },
        { h: '', r: (l) => (lect ? null : <LigneActions titre={l.contrat.numero} onModifier={() => setForm({ id: l.contrat.id })} onSupprimer={() => suppr(`Supprimer le contrat ${l.contrat.numero} ?`, (d) => caDelete(d, l.contrat.id), 'Contrat supprimé.')}>{(fermer) => <>
          <MenuItem ic="📄" onClick={() => { fermer(); setAv(l.contrat.id); }} data-ca-avenants-ouvrir="">Avenants…</MenuItem>
          {fin ? <MenuItem ic="📅" onClick={() => { fermer(); setEch(l.contrat.id); }} data-ca-echeances-ouvrir="">Échéances de paiement…</MenuItem> : null}
          {/* 0.177.0-alpha.1 : campagne réglée en un geste, annulable ; 0.194.0-alpha.1 : sans les prix, seulement la levée d'une réserve */}
          {rpPaye(l.contrat, annee, l).complet || (!fin && !l.contrat.reserveProp) ? null : <MenuItem ic="✓" onClick={() => { fermer(); setPaye(l.contrat.id); }} data-ca-contrat-paye="">{fin ? 'Contrat payé…' : 'Lever la réserve de propriété…'}</MenuItem>}
          {rpSolde(l.contrat, annee) && (fin || l.contrat.reserveProp) ? <MenuItem ic="↺" onClick={() => { fermer(); annulerPaye(l.contrat, annee); }} data-ca-contrat-paye-annuler="">{fin ? 'Annuler « contrat payé »…' : 'Remettre la réserve de propriété…'}</MenuItem> : null}</>}</LigneActions>) }]} />
      {autres.length ? <details className="mt-2" data-ca-autres={autres.length}><summary className="cursor-pointer text-sm">{`Autres contrats (${autres.length}) : propositions, autres campagnes`}</summary>
        <Tbl rows={autres} cols={[{ h: 'Contrat', r: (c) => <b translate="no">{c.numero}</b> }, { h: 'Vendeur', r: (c) => <span translate="no">{apporteurName(db, c.partenaireId)}</span> }, { h: 'Campagnes', r: (c) => `${c.campagneDebut}${c.campagneFin != null ? ` – ${c.campagneFin}` : ' –'}` }, { h: 'Statut', r: (c) => <CaStatutChip statut={c.statut} /> },
          { h: '', r: (c) => (lect ? null : <LigneActions titre={c.numero} onModifier={() => setForm({ id: c.id })} onSupprimer={() => suppr(`Supprimer le contrat ${c.numero} ?`, (d) => caDelete(d, c.id), 'Contrat supprimé.')} />) }]} /></details> : null}
    </Sec>
    {S.hors.length ? <Sec title={`Livraisons hors contrat (${S.hors.length})`} data-ca-hors={S.hors.length}>
      <Tbl rows={S.hors.map((r, i) => ({ ...r, id: `${r.opId}-${i}` }))} cols={[{ h: 'Date', r: (r) => fmtDate(r.date) }, { h: 'Vendeur', r: (r) => <span translate="no">{apporteurName(db, r.partenaireId)}</span> },
        { h: 'Quantité', cls: 'r', r: (r) => <span className="num">{r.kind === 'pesee' ? `${fmt(r.kg, 0)} kg` : fmtL(r.volL)}</span> }, { h: 'Hors contrat', r: (r) => <CaHorsMotif r={r} /> }, { h: '', r: (r) => (lect ? null : <Btn size="sm" onClick={() => setRat(caLivraisonCle(r))} data-ca-rattacher-ouvrir={caLivraisonCle(r)}>Rattacher…</Btn>) }]} />
    </Sec> : null}
    <CaLaissesSec L={S.laisses} lect={lect} onChanger={setRat} />
    {rat ? <CaRattacherSheet cle={rat} onClose={() => setRat(null)} /> : null}
    {exp ? <CaExportSheet annee={annee} onClose={() => setExp(false)} /> : null}
    <RpSec />{/* 0.177.0-alpha.1 */}
    {paye ? <RpPayerSheet cid={paye} annee={annee} onClose={() => setPaye(null)} /> : null}
    {fin ? <Sec title="Échéances de paiement" data-ca-echeances-liste={E.length}>
      <Tbl rows={E.map((x) => ({ ...x, id: `${x.contrat.id}-${x.echeance.id}` }))} empty="Aucune échéance pour cette campagne : « Échéances de paiement… » dans le menu d’un contrat." rowProps={(x) => ({ 'data-ca-echeance-etat': x.etat })} cols={[
        { h: 'Date', r: (x) => fmtDate(x.echeance.date) }, { h: 'Contrat', r: (x) => <span translate="no">{`${x.contrat.numero} · ${apporteurName(db, x.contrat.partenaireId)}`}</span> }, { h: 'Échéance', r: (x) => <span translate="no">{x.echeance.libelle || ''}</span> },
        { h: '%', cls: 'r', r: (x) => (x.echeance.pct != null ? <span className="num">{fmt(x.echeance.pct, 1)}</span> : '') }, { h: 'Montant', cls: 'r', r: (x) => (x.montant != null ? <span className="num">{`${fmt(x.montant, 2)} €`}</span> : '—') },
        { h: 'État', r: (x) => { const e = CA_ECHEANCE_ETATS[x.etat]; return <Chip tone={e[1]}>{x.etat === 'paye' ? `${e[0]} le ${fmtDate(x.echeance.payeLe)}` : e[0]}</Chip>; } },
        { h: '', r: (x) => (!lect && x.etat !== 'paye' ? <Btn size="sm" onClick={() => payer(x)} data-ca-payer={x.echeance.id}>✓ Payée</Btn> : null) }]} />
    </Sec> : null}
    <Sec title="Relevés d’apports" right={<>{avecApports.length ? <><SI plain value={relPid} onChange={setRelPid} options={[{ value: '', label: 'Choisir un partenaire…' }, ...avecApports.map((id) => ({ value: id, label: apporteurName(db, id) }))]} aria-label="Partenaire du relevé d’apports" data-ca-releve-choix="" style={{ width: 'auto' }} />
      <Btn onClick={() => setRel([relPid])} disabled={!relPid} data-ca-releve-ouvrir="">🖨 Relevé d’apports</Btn></> : null}</>}>
      <p className="help">Apports d’un partenaire pour la campagne : pesées (cépage, cru, parcelle, appellation, poids, TAP, état sanitaire), entrées de moûts, apports refusés, totaux par cépage et par cru.</p>
    </Sec>
    {coop ? <Sec title={`Fichier des associés coopérateurs (${A.length})`} right={A.length ? <Btn onClick={() => setRel(A.map((x) => x.partenaire.id))} data-ca-releves-tous="">🖨 Relevés de tous les associés</Btn> : null} data-ca-associes={A.length}>
      <p className="help mb-2">Par ordre d’adhésion. Un associé se déclare dans la fiche du partenaire (Paramètres › Partenaires).</p>
      <Tbl rows={A.map((x) => ({ ...x, id: x.partenaire.id }))} empty="Aucun associé : cochez « Associé coopérateur » dans la fiche d’un partenaire." rowProps={(x) => ({ 'data-ca-associe': x.partenaire.id })} cols={[
        { h: 'N°', r: (x) => <b translate="no">{x.associe.numero}</b> }, { h: 'Associé', r: (x) => <span translate="no">{x.partenaire.nom}</span> }, { h: 'Adhésion', r: (x) => fmtDate(x.associe.adhesion) },
        fin ? { h: 'Capital', cls: 'r', r: (x) => <span className="num">{`${fmt(x.capital, 2)} €`}</span> } : { h: 'Parts sociales', cls: 'r', r: (x) => <span className="num">{fmt(sum(x.associe.parts || [], (p) => num(p.nombre)), 0)}</span> }, { h: 'Engagement', r: (x) => <span>{caLabel(CA_ENGAGEMENTS, (x.associe.engagement || {}).type)}</span> },
        { h: 'Échéance', r: (x) => (x.echeance ? fmtDate(x.echeance) : '—') }, { h: 'État', r: (x) => { const e = CA_ASSOCIE_ETATS[x.etat] || [x.etat, '']; return <Chip tone={e[1]} data-ca-associe-etat={x.etat}>{e[0]}</Chip>; } },
        { h: '', r: (x) => <LigneActions titre={x.partenaire.nom} onModifier={lectP ? null : () => setFiche(x.partenaire.id)}>{(fermer) => <>
          <MenuItem ic="🖨" onClick={() => { fermer(); setRel([x.partenaire.id]); }} data-ca-associe-releve="">Relevé d’apports</MenuItem>
          <MenuItem ic="📄" onClick={() => { fermer(); setRecap(x.partenaire.id); }} data-ca-associe-recap="">Document récapitulatif de l’engagement</MenuItem></>}</LigneActions> }]} />
    </Sec> : null}
    {form ? <CaContratForm id={form.id} annee={annee} onClose={() => setForm(null)} /> : null}
    {av ? <CaAvenantsSheet cid={av} annee={annee} onClose={() => setAv(null)} /> : null}
    {ech ? <CaEcheancesSheet cid={ech} annee={annee} onClose={() => setEch(null)} /> : null}
    {det ? <CaContratSheet l={S.lignes.find((l) => l.contrat.id === det.contrat.id) || det} onClose={() => setDet(null)} /> : null}
    {imp ? <CaSuiviSheet annee={annee} onClose={() => setImp(false)} /> : null}
    {rel ? <CaRelevesSheet pids={rel} annee={annee} onClose={() => setRel(null)} /> : null}
    {recap ? <CaRecapSheet pid={recap} onClose={() => setRecap(null)} /> : null}
    {fiche ? <ApporteurForm id={fiche} onClose={() => setFiche(null)} /> : null}
  </div>);
}

/* ---------- fiche du partenaire ---------- */
function CaAssocieChamps({ f, set }) {
  const { db } = useApp(); const a0 = f.associe || { actif: false }; const maj = (p) => set('associe', { ...a0, ...p }); const e = a0.engagement || {}; const majE = (p) => maj({ engagement: { ...e, ...p } });
  const parts = Array.isArray(a0.parts) && a0.parts.length ? a0.parts : [{ categorie: '', nombre: '', valeur: '' }];
  const majPart = (i, k, v) => maj({ parts: parts.map((x, j) => (j === i ? { ...x, [k]: v } : x)) });
  const r = a0.retrait || {};
  return (<Group label="Associé coopérateur" champ="associe.numero">
    <div className="space-y-2" data-ca-associe-champs="">
      <Check checked={!!a0.actif} onChange={(v) => maj(v ? { actif: true, numero: a0.numero || caNumeroAssocieSuivant(db), adhesion: a0.adhesion || todayISO() } : { actif: false })} label={<span data-ca-associe-coche="">Associé coopérateur (fichier des associés)</span>} />
      {a0.actif ? <>
        <div className="grid2">
          <Field label="N° d’inscription au fichier" champ="associe.numero"><TI value={a0.numero || ''} onChange={(v) => maj({ numero: v })} aria-label="N° d’inscription au fichier des associés" data-ca-associe-numero="" /></Field>
          <Field label="Date d’adhésion" champ="associe.adhesion"><DI value={a0.adhesion || ''} onChange={(v) => maj({ adhesion: v })} aria-label="Date d’adhésion" data-ca-associe-adhesion="" /></Field>
          <Field label="Période probatoire jusqu’au" champ="associe.probatoireJusquau"><DI value={a0.probatoireJusquau || ''} onChange={(v) => maj({ probatoireJusquau: v })} aria-label="Fin de la période probatoire" /></Field>
        </div>
        <div className="lbl">Parts sociales</div>
        {parts.map((x, i) => <div key={i} className="grid2" data-ca-associe-part={i}>
          <Field label="Catégorie"><TI value={x.categorie} onChange={(v) => majPart(i, 'categorie', v)} aria-label={`Catégorie de parts ${i + 1}`} /></Field>
          <Field label="Nombre" champ={`associe.parts.${i}.nombre`}><NI value={x.nombre == null ? '' : String(x.nombre).replace('.', ',')} onChange={(v) => majPart(i, 'nombre', v)} aria-label={`Nombre de parts ${i + 1}`} data-ca-associe-parts-nombre={i} /></Field>
          <Field label="Valeur d’une part (€)" champ={`associe.parts.${i}.valeur`}><NI value={x.valeur == null ? '' : String(x.valeur).replace('.', ',')} onChange={(v) => majPart(i, 'valeur', v)} aria-label={`Valeur d’une part ${i + 1}`} /></Field>
        </div>)}
        <Btn size="sm" onClick={() => maj({ parts: [...parts, { categorie: '', nombre: '', valeur: '' }] })}>＋ Catégorie de parts</Btn>
        <div className="grid2">
          <Field label="Engagement d’apport"><SI plain value={e.type || 'total'} onChange={(v) => majE({ type: v })} options={CA_ENGAGEMENTS.map((x) => ({ value: x.id, label: x.label }))} aria-label="Engagement d’apport" data-ca-associe-engagement="" /></Field>
          <Field label="Surface engagée (ha)" champ="associe.engagement.surfaceHa"><NI value={e.surfaceHa == null ? '' : String(e.surfaceHa).replace('.', ',')} onChange={(v) => majE({ surfaceHa: v })} aria-label="Surface engagée en hectares" /></Field>
          <Field label="Durée (années)" champ="associe.engagement.duree"><NI value={e.duree == null ? '' : String(e.duree).replace('.', ',')} onChange={(v) => majE({ duree: v })} aria-label="Durée de l’engagement en années" data-ca-associe-duree="" /></Field>
          <Field label="Début de l’engagement" champ="associe.engagement.debut" help="Vide : date d’adhésion."><DI value={e.debut || ''} onChange={(v) => majE({ debut: v })} aria-label="Début de l’engagement" /></Field>
          <Field label="Échéance" champ="associe.engagement.echeance" help="Vide : calculée d’après la durée."><DI value={e.echeance || ''} onChange={(v) => majE({ echeance: v })} aria-label="Échéance de l’engagement" /></Field>
          <Field label="Quantités et caractéristiques des produits"><TI value={e.quantites || ''} onChange={(v) => majE({ quantites: v })} aria-label="Quantités et caractéristiques des produits" /></Field>
        </div>
        <Field label="Parcelles engagées"><CaChoixMulti value={e.parcelleIds || []} onChange={(v) => majE({ parcelleIds: v })} options={(db.parcelles || []).map((x) => ({ value: x.id, label: x.nom || x.id }))} titre="parcelles engagées" data="associe-parcelles" /></Field>
        <Check checked={e.tacite !== false} onChange={(v) => majE({ tacite: v })} label="Reconduction tacite par périodes de même durée" />
        <div className="grid2">
          <Field label="Retrait le" champ="associe.retrait.date"><DI value={r.date || ''} onChange={(v) => maj({ retrait: { ...r, date: v } })} aria-label="Date du retrait" /></Field>
          <Field label="Motif du retrait"><TI value={r.motif || ''} onChange={(v) => maj({ retrait: { ...r, motif: v } })} aria-label="Motif du retrait" /></Field>
        </div>
      </> : null}
    </div>
  </Group>);
}
function CaContratsResume({ pid }) {
  const { db, setTab } = useApp(); const C = caContratsDe(db, pid); if (!C.length) return null;
  return (<div className="rounded-md border border-line p-2 text-sm" data-ca-resume={C.length}><div className="lbl">Contrats d’achat</div>
    <ul className="space-y-0.5">{C.map((c) => <li key={c.id} className="flex flex-wrap justify-between gap-2"><span><b translate="no">{c.numero}</b> · <CaObjet c={c} /></span><span className="flex items-center gap-1"><span className="num">{`${c.campagneDebut}${c.campagneFin != null ? ` – ${c.campagneFin}` : ' –'}`}</span><CaStatutChip statut={c.statut} /></span></li>)}</ul>
    <button type="button" className="linkish mt-1" onClick={() => setTab('pressoir', 'contrats')} data-ca-voir="">Voir le suivi des contrats ›</button></div>);
}
