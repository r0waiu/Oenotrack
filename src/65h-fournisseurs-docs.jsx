/* ============ DOCUMENTS ET CERTIFICATIONS DES FOURNISSEURS (0.147.0-alpha.1) ============
   Moteur : 16jw-fournisseurs-docs.js. Même vue pour les trois listes : Intrants › Fournisseurs, Hygiène › Fournisseurs,
   Équipements › Fournisseurs. Fiche du fournisseur (documents datés, fichier joint, produits couverts), documents à traiter
   (pastille seulement), dépôt groupé de PDF lus (script, IA facultative), fiche de synthèse imprimable, types de documents. */

function FdEtatChip({ x, date }) {
  const e = fdEtat(x, date || todayISO()); const f = isoOK(x.fin) ? fmtDate(x.fin) : '';
  const txt = e === 'valide' ? `valable jusqu’au ${f}` : e === 'bientot' ? `expire le ${f}` : e === 'expire' ? `expiré le ${f}` : e === 'avenir' ? `valable à partir du ${fmtDate(x.debut)}` : 'sans date de fin';
  return <span data-fd-etat={e}><Chip tone={fdEtatTon(e) || undefined}>{txt}</Chip></span>;
}
const fdNomFournisseur = (db, d, id) => (fdFournisseur(db, d, id) || {}).nom || '—';
const fdProduitNom = (db, d, pid) => (fdProduits(db, d).find((p) => p.id === pid) || {}).nom || '—';
const fdPorteeTexte = (db, d, x) => (x.portee === 'produits' ? (x.produitIds || []).map((pid) => fdProduitNom(db, d, pid)).join(', ') : 'Tous ses produits');

// fournisseur d'une liste de l'hygiène ou de la maintenance
function FdFournisseurForm({ domaine, id, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const old = id ? fdFournisseur(db, domaine, id) : null;
  const [f, setF] = useState(() => ({ nom: old ? old.nom : '', contact: old ? old.contact || '' : '', notes: old ? old.notes || '' : '' })); const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const save = () => { const r = act((d) => fdFournisseurSave(d, domaine, f, id || null, uid), old ? 'Fournisseur enregistré.' : 'Fournisseur ajouté.'); if (r && r.ok) onClose(r.id); };
  return (<FormSheet title={old ? 'Modifier le fournisseur' : 'Nouveau fournisseur'} sub={(fdDomaineDef(domaine) || [])[1]} onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-fd-fournisseur-form={domaine}>
      <Field label="Nom" champ="nom"><TI value={f.nom} onChange={(v) => set('nom', v)} autoFocus aria-label="Nom du fournisseur" /></Field>
      <Field label="Contact"><TA value={f.contact} onChange={(v) => set('contact', v)} placeholder="Téléphone, e-mail…" /></Field>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
      {old ? <p className="help">Le nom suit sur les produits qui citent ce fournisseur.</p> : null}
    </div>
  </FormSheet>);
}

// document d'un fournisseur (type, organisme, n°, validité, produits couverts, fichier)
function FdDocForm({ domaine, fournisseurId, id, preset, fichier, onClose }) {
  const { db, uid } = useApp(); const part = domaine === 'partenaires'; /* 0.199.0-alpha.1 : certificat d'un vendeur, sans produits couverts */ const act = useActFiche(); const { add } = useDocActions(); const old = id ? fdDoc(db, id) : null; const p0 = preset || {};
  const [f, setF] = useState(() => ({ fournisseurId: old ? old.fournisseurId : p0.fournisseurId || fournisseurId || '', type: old ? old.type : p0.type || '', organisme: old ? old.organisme || '' : p0.organisme || '', numero: old ? old.numero || '' : p0.numero || '',
    debut: old ? old.debut || '' : p0.debut || '', fin: old ? old.fin || '' : p0.fin || '', portee: old ? old.portee || 'tous' : p0.portee || 'tous', produitIds: old ? (old.produitIds || []).slice() : (p0.produitIds || []).slice(), notes: old ? old.notes || '' : p0.notes || '', ia: p0.ia || null,
    typeTexte: old ? fdTypeNom(old.type) : p0.type ? fdTypeNom(p0.type) : '' })); // 0.150.0-alpha.1 : type choisi ou saisi
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const [fichiers, setFichiers] = useState(fichier ? [fichier] : []); const [nomDoc, setNomDoc] = useState(null); // 0.149.0-alpha.1 : nom du document (proposé tant qu'il n'est pas changé)
  const typeId = fdTypeDeTexte(f.typeTexte); const nomPropose = fdDocNomPropose(db, { ...f, type: typeId || f.typeTexte, domaine }); const nomEffectif = nomDoc === null ? nomPropose : nomDoc;
  const produits = f.fournisseurId ? (domaine === 'intrants' ? db.produits.filter((p) => p.fournisseurId === f.fournisseurId) : fdProduitsDu(db, domaine, f.fournisseurId)) : [];
  const tog = (pid) => set('produitIds', f.produitIds.includes(pid) ? f.produitIds.filter((x) => x !== pid) : [...f.produitIds, pid]);
  const save = async () => {
    const r = act((d) => fdDocSave(d, { ...f, type: fdTypeDeTexte(f.typeTexte), domaine }, id || null, uid), old ? 'Document enregistré.' : 'Document ajouté.'); if (!r || !r.ok) return;
    if (fichiers.length) await add(fichiers, { type: 'fournisseurDoc', id: r.id }, 'certificat', nomEffectif ? { titre: nomEffectif } : undefined);
    onClose(r.id);
  };
  const fourn = domaine === 'intrants' ? db.fournisseurs : fdListe(db, domaine);
  return (<FormSheet title={old ? 'Modifier le document' : part ? 'Nouveau document du partenaire' : 'Nouveau document du fournisseur'} sub={part ? 'Certificat ou attestation : organisme et dates de validité.' : 'Certificat ou attestation : dates de validité, organisme, produits couverts.'} onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-fd-doc-form={domaine}>
      <G><Field label={part ? 'Partenaire' : 'Fournisseur'} champ="fournisseurId"><SI plain value={f.fournisseurId} onChange={(v) => setF((x) => ({ ...x, fournisseurId: v, produitIds: [] }))} options={[{ value: '', label: 'Choisir…' }, ...fourn.slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map((x) => ({ value: x.id, label: x.nom }))]} aria-label={part ? 'Partenaire' : 'Fournisseur'} data-fd-fournisseur="" /></Field>
        <Field label="Type de document" champ="type" help={f.typeTexte && !typeId ? 'Nouveau type : il sera ajouté à la liste des types de documents.' : 'Choisissez dans la liste ou saisissez un nouveau type.'}><ComboLibre value={f.typeTexte} onChange={(v) => set('typeTexte', v)} options={fdTypesOptions(typeId).map((o) => ({ value: o.label, label: o.label }))} placeholder="Choisir ou saisir…" aria-label="Type de document" data-fd-type="" /></Field></G>
      <G><Field label="Organisme (certificateur, laboratoire…)"><TI value={f.organisme} onChange={(v) => set('organisme', v)} aria-label="Organisme" data-fd-organisme="" /></Field>
        <Field label="N° du certificat ou de l’attestation"><TI value={f.numero} onChange={(v) => set('numero', v)} aria-label="Numéro du document" data-fd-numero="" /></Field></G>
      <G><Field label="Valable à partir du" champ="debut"><DI value={f.debut} onChange={(v) => set('debut', v)} aria-label="Début de validité" data-fd-debut="" /></Field>
        <Field label="Valable jusqu’au" champ="fin" help={`Rappel ${FD_BIENTOT_JOURS} jours avant (pastille de l’onglet).`}><DI value={f.fin} onChange={(v) => set('fin', v)} aria-label="Fin de validité" data-fd-fin="" /></Field></G>
      {part ? null : <Group label="Produits couverts" champ="produitIds">
        <div className="flex flex-wrap gap-x-4 gap-y-1" data-fd-portee="">
          <label className="inline-flex items-center gap-1.5"><input type="radio" checked={f.portee !== 'produits'} onChange={() => set('portee', 'tous')} data-fd-portee-choix="tous" />{' '}Tous ses produits</label>
          <label className="inline-flex items-center gap-1.5"><input type="radio" checked={f.portee === 'produits'} onChange={() => set('portee', 'produits')} data-fd-portee-choix="produits" />{' '}Certains produits</label>
        </div>
        {f.portee === 'produits' ? (produits.length ? <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" data-fd-produits="">{produits.map((p) => <span key={p.id} data-fd-produit={p.id}><Check checked={f.produitIds.includes(p.id)} onChange={() => tog(p.id)} label={<span translate="no">{p.nom}</span>} /></span>)}</div> : <p className="help mt-2">Aucun produit de ce fournisseur pour l’instant.</p>) : null}
      </Group>}
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
      {old ? <div><div className="lbl mb-1">Fichier</div><DocsMateriel cible={{ type: 'fournisseurDoc', id }} kind="fournisseurDoc" /></div>
        : <div data-fd-fichier="">{fichiers.length ? <><p className="text-sm">{`Fichier joint à l’enregistrement : `}<span translate="no">{fichiers.map((x) => x.name).join(', ')}</span></p>
            <Field label="Nom du document" help="Proposé d’après le type, l’organisme et les dates ; affiché à la place du nom du fichier."><input className="inp" value={nomEffectif} maxLength={DOC_TITRE_MAX} onChange={(e) => setNomDoc(e.target.value)} aria-label="Nom du document" data-fd-doc-nom="" /></Field></> : null}
          <ZoneDepot onFiles={(fs) => setFichiers(fs.slice(0, 1))} multiple={false} accept={DOC_ACCEPT} label="Joindre le fichier" inputLabel="Fichier du document" /></div>}
      {f.ia ? <IaTrace propose /> : null}
    </div>
  </FormSheet>);
}

// documents d'un fournisseur ou d'une fiche de marque : en vigueur, archives, « ＋ Document », nouvelles versions par l'IA (0.151.0-alpha.1 : bloc commun)
function FdDocsBloc({ domaine, fid, lect, titre, cle = 'fournisseur', vide }) {
  const { db, toast } = useApp(); const [form, setForm] = useState(null); const [view, setView] = useState(null); const suppr = useSupprimer();
  const ia = useIaUsage(); const [busy, setBusy] = useState(false); const [res, setRes] = useState(null);
  const today = todayISO(); const D = fdDocsFiche(db, domaine, fid);
  // docId (0.182.0-alpha.1) : un seul document, depuis sa ligne
  const chercher = async (docId) => {
    const id = typeof docId === 'string' ? docId : ''; const non = id && ia.refus('docFournisseurMaj'); if (non) { toast(non, 'bad'); return; } setBusy(id || true);
    try { const P = iaPromptFdVersions(db, domaine, fid, { date: today, docId: id }); const R = await ia.demander('docFournisseurMaj', P); if (R) setRes(iaLireFdVersions(db, domaine, fid, R.valeur || iaJson(R.texte), P.codes)); } finally { setBusy(false); }
  };
  const ouvrirDoc = (x) => setForm({ id: x.id, fid: x.fournisseurId, dom: x.domaine }); // 0.197.0-alpha.1 : document d'une marque commune, rangé dans une autre liste
  const cols = [
    { h: 'Type', r: (x) => <span data-fd-doc={x.id}><b>{fdTypeNom(x.type)}</b>{fdRemplace(db, x) ? <Chip className="ml-1">remplacé</Chip> : null}{x.domaine !== domaine ? <Chip tone="info" className="ml-1" data-fd-doc-commun={x.domaine}>{(fdDomaineDef(x.domaine) || [])[1]}</Chip> : null}</span> },
    { h: 'Organisme · n°', r: (x) => <span translate="no">{[x.organisme, x.numero].filter(Boolean).join(' · ') || '—'}</span> },
    { h: 'Validité', r: (x) => <FdEtatChip x={x} date={today} /> },
    { h: 'Produits couverts', r: (x) => <span className="text-xs" translate={x.portee === 'produits' ? 'no' : undefined}>{fdPorteeTexte(db, x.domaine, x)}</span> },
    { h: 'Document', r: (x) => { const F = fdFichiers(db, x.id); return F.length ? <span className="inline-flex flex-wrap items-center gap-1"><button type="button" className="linkish" onClick={(e) => { e.stopPropagation(); setView(F[0]); }} data-fd-fichier-ouvrir={x.id}><DocNomAffiche d={F[0]} origine={false} /></button><DocRenommerBtn d={F[0]} locked={lect} />{docRenomme(F[0]) ? <span className="block w-full text-xs text-ink2" data-doc-fichier-origine={F[0].id}><span>fichier :</span>{' '}<span translate="no">{F[0].nom}</span></span> : null}</span> : '—'; } }, // 0.149.0-alpha.1 : nom du document, renommable,
    { h: '', r: (x) => (lect ? null : <LigneActions titre={fdTypeNom(x.type)} onModifier={() => ouvrirDoc(x)} onSupprimer={() => suppr(`Retirer « ${fdTypeNom(x.type)} » ?`, (d) => fdDocDelete(d, x.id), 'Document retiré.', { corps: domaine === 'partenaires' ? 'Le document et son fichier sont retirés de la fiche du partenaire.' : 'Le document et son fichier sont retirés de la fiche du fournisseur.' })}>{fdRemplace(db, x) || domaine === 'partenaires' ? null : (fermer) => <MenuItem ic="🤖" disabled={!!busy} onClick={() => { fermer(); chercher(x.id); }} data-fd-doc-chercher={x.id}>Chercher sa nouvelle version</MenuItem>}</LigneActions>) }].filter((c) => domaine !== 'partenaires' || c.h !== 'Produits couverts');
  const boutons = lect ? null : <div className="flex flex-wrap gap-2">{domaine === 'partenaires' ? null : <IaBouton usage="docFournisseurMaj" busy={busy === true} onClick={() => chercher()} data-fd-ia-versions={cle === 'fournisseur' ? '' : fid}>Chercher les nouvelles versions</IaBouton>}<Btn kind="primary" onClick={() => setForm({})} data-fd-doc-nouveau={cle === 'fournisseur' ? '' : fid}>＋ Document</Btn></div>;
  const corps = (<>
    {typeof busy === 'string' && busy ? <p className="mb-2 flex items-center gap-2 text-sm" role="status"><Sablier taille={18} /><span>Recherche de la nouvelle version…</span></p> : null}
    <Tbl rows={D.actuels} id={`${cle}-documents`} perso={false} empty={vide || 'Aucun document : rangez ici les certificats (bio, ISO 22000…) et les attestations du fournisseur.'} onRow={lect ? null : ouvrirDoc} cols={cols} />
    {D.archives.length ? <details className="mt-3" data-fd-archives={D.archives.length}><summary className="cursor-pointer text-sm font-semibold">{`Archives : documents remplacés (${D.archives.length})`}</summary>
      <div className="mt-2"><Tbl rows={D.archives} id={`${cle}-documents-archives`} perso={false} onRow={lect ? null : ouvrirDoc} cols={cols} /></div></details> : null}
    {form ? <FdDocForm domaine={form.dom || domaine} fournisseurId={form.fid || fid} id={form.id} preset={form.preset} onClose={() => setForm(null)} /> : null}
    {view ? <DocViewer doc={view} onClose={() => setView(null)} locked={lect} /> : null}
    {res ? <FdIaVersionsSheet domaine={domaine} res={res} onClose={() => setRes(null)} onPreparer={(p) => { setRes(null); setForm({ fid: p.fournisseurId, preset: { fournisseurId: p.fournisseurId, type: p.type, organisme: p.organisme, numero: p.numero, debut: p.debut, fin: p.fin, notes: p.url ? `Source : ${p.url}` : '', ia: { usage: 'docFournisseurMaj', le: new Date().toISOString() } } }); }} /> : null}
  </>);
  return titre ? <Sec title={`${titre} (${D.actuels.length})`} right={boutons}>{corps}</Sec> : <div className="space-y-2"><div className="flex flex-wrap justify-end">{boutons}</div>{corps}</div>;
}
// fiche du fournisseur : coordonnées, marques revendues (chacune avec ses documents), produits, documents
function FdFournisseurSheet({ domaine, id, onClose, onModifier }) {
  const { db, uid, act } = useApp(); const lect = useFdLecture(domaine); const [autre, setAutre] = useState(null); const [prod, setProd] = useState(null);
  const fo = fdFournisseurDe(db, domaine, id); if (!fo) return null;
  const rev = fdRevendeurs(db, domaine, id);
  const produits = fdProduitsFiche(db, domaine, id); const seule = fdMarqueSeule(fo); // 0.155.0-alpha.1 : produits de la fiche
  return (<Sheet wide title={fo.nom} sub={seule ? 'Fiche de la marque' : fo.marque ? 'Fournisseur et marque' : (fdDomaineDef(domaine) || [])[1]} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="space-y-4" data-fd-fiche={id}>
      {seule ? <div data-fd-fiche-marque="marque"><Notice tone="info" title="Fiche commune de la marque">
        <div>Ses documents, saisis une seule fois, valent pour ses produits achetés chez chacun de ses revendeurs.</div>
        {lect ? null : <span className="mt-1 inline-block" data-fd-marque-direct=""><Check checked={!!fo.direct} onChange={(v) => act((d) => fdMarqueDirect(d, domaine, id, v, uid), v ? 'La marque est aussi proposée comme fournisseur.' : 'La marque n’est plus proposée comme fournisseur.')} label="Acheter aussi en direct chez cette marque (proposée comme fournisseur des produits et des arrivages)" /></span>}
      </Notice></div> : <div data-fd-fiche-marque={fo.marque ? 'direct' : 'fournisseur'}>
        {lect ? (fo.marque ? <Chip tone="info">aussi une marque</Chip> : null) : <span className="inline-block" data-fd-aussi-marque={fo.marque ? 'oui' : 'non'}><Check checked={!!fo.marque} onChange={(v) => act((d) => fdAussiMarque(d, domaine, id, v, uid), v ? 'Le fournisseur est aussi une marque.' : 'Le fournisseur n’est plus une marque.')} label="C’est aussi une marque (ses propres produits)" /></span>}
        {fo.marque ? <div className="text-xs text-ink2 mt-1">Ses documents valent aussi pour ses produits achetés chez d’autres revendeurs ; elle est proposée comme fabricant.</div> : null}
      </div>}
      {fo.marque ? <FdMarqueCommuneSec domaine={domaine} id={id} lect={lect} /> : null}
      <dl className="kv">{fdAutresNoms(fo).length ? <><dt>Aussi reconnue sous</dt><dd translate="no" data-fd-autres-noms="">{fdAutresNoms(fo).join(', ')}</dd></> : null}{fo.contact ? <><dt>Contact</dt><dd translate="no">{fo.contact}</dd></> : null}
        {rev.length ? <><dt>Revendu par</dt><dd data-fd-revendeurs={rev.length}>{rev.map((r, k) => <span key={r.id}>{k ? ', ' : ''}<button type="button" className="linkish" onClick={() => setAutre(r.id)} translate="no">{r.nom}</button></span>)}</dd></> : null}</dl>
      {onModifier && !lect ? <Btn size="sm" onClick={onModifier}>Modifier le fournisseur</Btn> : null}
      <Sec title={`Produits (${produits.length})`}><div data-fd-produits-fiche={produits.length}>
        {produits.length ? <Tbl id="fiche-fournisseur-produits" perso={false} rows={produits} onRow={(x) => setProd(x.id)} rowProps={(x) => ({ 'data-fd-produit-fiche': x.id })} cols={[
          { h: 'Produit', r: (x) => <b translate="no">{x.nom}</b> },
          { h: 'Acheté chez', r: (x) => (x.chez ? <span data-fd-produit-chez="">{seule ? 'en direct' : 'chez ce fournisseur'}</span> : x.revendeur ? <button type="button" className="linkish" onClick={(e) => { e.stopPropagation(); setAutre(x.revendeur); }} translate="no" data-fd-produit-revendeur={x.revendeur}>{x.revendeurNom}</button> : '—') },
          { h: 'Marque (fabricant)', r: (x) => (x.marque ? <Chip data-fd-produit-de-marque="">{fo.nom}</Chip> : x.fabricantId ? <button type="button" className="linkish" onClick={(e) => { e.stopPropagation(); setAutre(x.fabricantId); }} translate="no" data-fd-produit-fabricant={x.fabricantId}>{x.fabricantNom}</button> : x.fabricantNom ? <span translate="no" data-fd-produit-fabricant="">{x.fabricantNom}</span> : '—') },
        ]} /> : <div className="text-sm text-ink2">Aucun produit acheté chez ce fournisseur ni de cette marque.</div>}
      </div></Sec>
      <FdMarquesSec domaine={domaine} id={id} lect={lect} onOuvrir={setAutre} />
      <FdDocsBloc domaine={domaine} fid={id} lect={lect} titre={seule ? 'Documents et certifications de la marque' : fo.marque ? 'Documents et certifications (fournisseur et marque)' : 'Documents et certifications'} />
      <FdAutresListes domaine={domaine} id={id} />
      {prod && domaine === 'intrants' ? <ProduitForm id={prod} onClose={() => setProd(null)} /> : prod && domaine === 'hygiene' ? <HygProduitSheet id={prod} onClose={() => setProd(null)} /> : prod ? <MaintProduitForm id={prod} onClose={() => setProd(null)} /> : null}
      {autre ? <FdFournisseurSheet domaine={domaine} id={autre} onClose={() => setAutre(null)} /> : null}
    </div>
  </Sheet>);
}
// 0.182.0-alpha.1 : même nom dans une autre liste (intrants, hygiène, maintenance) : documents montrés, jamais recopiés
function FdAutresListes({ domaine, id }) {
  const { db, uid } = useApp(); const [ouv, setOuv] = useState(null); const t = todayISO(); const L = fdMemesFiches(db, domaine, id).filter((x) => peutModule(db, uid, fdModule(x.domaine), 'lecture')); if (!L.length) return null;
  return (<Sec title="Même nom dans vos autres listes"><div className="space-y-2" data-fd-autres-listes={L.length}>{L.map((x) => (<div key={x.domaine} className="card p-2" data-fd-autre-liste={x.domaine}><div className="flex flex-wrap items-center gap-2 text-sm"><b>{x.label}</b><span className="text-ink2">{x.docs.length ? `${x.docs.length} document(s)` : 'aucun document'}</span><span className="ml-auto" /><Btn size="sm" onClick={() => setOuv(x)} data-fd-autre-ouvrir={x.domaine}>Ouvrir la fiche</Btn></div>
    {x.docs.length ? <ul className="mt-1 space-y-1 text-sm">{x.docs.map((y) => <li key={y.id} className="flex flex-wrap items-center gap-2"><span>{fdTypeNom(y.type)}</span>{y.numero ? <span className="text-ink2" translate="no">{y.numero}</span> : null}<FdEtatChip x={y} date={t} /></li>)}</ul> : null}</div>))}<p className="help">{fdMarqueCommune(db, fdFournisseurDe(db, domaine, id)) ? 'Marque commune : ses documents valent dans toutes vos listes.' : 'Les trois listes restent séparées : un document vaut pour les produits de sa liste.'}</p></div>
    {ouv ? <FdFournisseurSheet domaine={ouv.domaine} id={ouv.fiche.id} onClose={() => setOuv(null)} /> : null}</Sec>);
}
// marques revendues : un bloc dépliable par marque avec ses documents (fiche commune de la marque), lien, marques proposées
function FdMarquesSec({ domaine, id, lect, onOuvrir }) {
  const { db, uid, act } = useApp(); const f = fdFournisseurDe(db, domaine, id); const M = fdMarques(f); const P = fdMarquesProposees(db, domaine, id); const [nom, setNom] = useState('');
  const L = fdListeTous(db, domaine).filter((x) => x.id !== id).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  const ecrire = (liste, msg) => act((d) => fdMarquesSet(d, domaine, id, liste, uid), msg);
  const ajouter = (n) => { const t = String(n || '').trim(); if (!t) return; const r = ecrire([...M, { nom: t }], 'Marque ajoutée.'); if (r && r.ok) setNom(''); };
  const today = todayISO(); const [relier, setRelier] = useState(null); // 0.153.0-alpha.1 : lien vers une autre fiche rangé dans « ⋯ »
  if (lect && !M.length) return null;
  return (<Sec title={`Marques revendues (${M.length})`}><div className="space-y-2" data-fd-marques={M.length}>
    {M.length ? <div className="space-y-2">{M.map((m) => { const b = fdMarqueFournisseur(db, domaine, m, id); const s = b ? fdResume(db, domaine, b.id, today) : null; return (
      <details key={m.id} className="card p-2" data-fd-marque={m.nom} data-fd-marque-bloc={m.nom}>
        <summary className="flex cursor-pointer flex-wrap items-center gap-2 text-sm"><b translate="no">{m.nom}</b>
          {b && !b.marque && fdCleNom(b.nom) !== fdCleNom(m.nom) ? <span className="text-xs text-ink2"><span>reliée à</span>{' '}<span translate="no">{b.nom}</span></span> : null}
          {s && s.n ? <Chip tone={fdEtatTon(s.etat) || undefined} data-fd-marque-resume={s.etat || 'aucun'}>{s.expire ? `${s.n} · ${s.expire} expiré(s)` : s.bientot ? `${s.n} · ${s.bientot} à renouveler` : `${s.n} document(s)`}</Chip> : <span className="text-xs text-ink2">aucun document</span>}</summary>
        <div className="mt-2 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            {b ? <Btn size="sm" onClick={() => onOuvrir(b.id)} data-fd-marque-ouvrir={m.nom}>{b.marque ? 'Ouvrir la fiche de la marque' : 'Ouvrir la fiche du fournisseur'}</Btn> : lect ? null : <Btn size="sm" onClick={() => act((d) => fdMarqueFiche(d, domaine, id, m.nom, uid), `Fiche de la marque « ${m.nom} » créée.`)} data-fd-marque-creer={m.nom}>＋ Créer la fiche de la marque</Btn>}
            {lect ? null : <MenuDeroulant label="⋯" title={`Autres actions sur la marque ${m.nom}`} aria-label={`Autres actions sur la marque ${m.nom}`} menuLabel={`Actions sur la marque ${m.nom}`} data-fd-marque-menu={m.nom}>{(fermer) => (<>
              <MenuItem ic="🔗" onClick={() => { fermer(); setRelier(m.nom); }} data-fd-marque-relier={m.nom}>Relier à une autre fiche…</MenuItem>
              <MenuItem ic="✕" tone="bad" onClick={() => { fermer(); ecrire(M.filter((x) => x !== m), 'Marque retirée.'); }} data-fd-marque-retirer={m.nom}>Retirer la marque</MenuItem>
            </>)}</MenuDeroulant>}
          </div>
          {b ? <FdDocsBloc domaine={domaine} fid={b.id} lect={lect} cle={`marque-${b.id}`} vide="Aucun document : rangez ici les certificats de la marque (bio, listes de produits agréés…)." /> : null}
        </div>
      </details>); })}</div>
      : <p className="help">Marques des produits que ce fournisseur revend (ex. un distributeur qui vend des produits Laffort) : leurs certificats valent pour ces produits, et la recherche des nouvelles versions les inclut.</p>}
    {lect ? null : <div className="flex flex-wrap items-end gap-2">
      <Field label="Ajouter une marque"><TI value={nom} onChange={setNom} aria-label="Nouvelle marque" data-fd-marque-ajout="" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); ajouter(nom); } }} /></Field>
      <Btn onClick={() => ajouter(nom)} data-fd-marque-ajouter="">＋ Marque</Btn>
      {P.length ? <span className="flex flex-wrap items-center gap-1 text-sm" data-fd-marques-proposees={P.length}><span className="text-ink2">D’après ses produits :</span>{P.map((n) => <Btn key={n} size="sm" onClick={() => ajouter(n)} data-fd-marque-proposee={n}><span>＋</span>{' '}<span translate="no">{n}</span></Btn>)}</span> : null}
    </div>}
    {relier ? (() => { const m = M.find((x) => x.nom === relier); if (!m) return null; const b = fdMarqueFournisseur(db, domaine, m, id); return (
      <Sheet title={`Relier la marque « ${m.nom} »`} sub="Si la marque a déjà une fiche sous un autre nom (ex. « Laffort SAS »), choisissez-la : ses documents vaudront pour ses produits." onClose={() => setRelier(null)} footer={<Btn onClick={() => setRelier(null)}>Fermer</Btn>}>
        <Field label="Fiche de la marque"><SI value={(b && b.id) || ''} onChange={(v) => { const r = ecrire(M.map((x) => (x === m ? { ...x, fournisseurId: v || undefined } : x)), 'Marque reliée.'); if (r && r.ok) setRelier(null); }} options={[...(b ? [] : [{ value: '', label: '—' }]), ...L.map((x) => ({ value: x.id, label: x.marque ? `${x.nom} (marque)` : x.nom }))]} aria-label={`Fiche de la marque ${m.nom}`} data-fd-marque-lien={m.nom} /></Field>
      </Sheet>); })() : null}
  </div></Sec>);
}
// nouvelles versions trouvées par l'IA : informations et source ; le document se prépare puis le fichier se dépose
function FdIaVersionsSheet({ domaine, res, onPreparer, onClose }) {
  const { db } = useApp(); const L = res.propositions || [];
  return (<Sheet wide title="Nouvelles versions trouvées en ligne" sub="Vérifiez sur la source, téléchargez le fichier, puis « Préparer le document » et joignez-le." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="space-y-3" data-fd-ia-versions-res={L.length}>
      {L.length ? L.map((p, i) => (<div key={i} className="card p-3 space-y-1" data-fd-ia-version={i}>
        <div className="flex flex-wrap items-center gap-2"><b translate="no">{p.titulaire}</b>{p.marque ? <Chip>marque revendue</Chip> : null}{p.type ? <span>{fdTypeNom(p.type)}</span> : null}
          {p.plusRecent ? <Chip tone="ok">plus récent</Chip> : null}{p.deja ? <Chip data-fd-ia-deja="">déjà enregistré</Chip> : null}</div>
        <div className="text-sm"><span translate="no">{[p.organisme, p.numero].filter(Boolean).join(' · ') || '—'}</span>{p.fin ? <span>{` · ${p.debut ? `${fmtDate(p.debut)} → ` : ''}${fmtDate(p.fin)}`}</span> : null}</div>
        {p.url ? <div className="text-sm"><a href={p.url} target="_blank" rel="noopener noreferrer" className="linkish" data-fd-ia-lien={i}>{`Ouvrir la source ↗ (${lienCourt(p.url)})`}</a>{p.source ? <span className="text-ink2" translate="no">{` · ${p.source}`}</span> : null}</div> : null}
        {p.remarque ? <div className="help" translate="no">{p.remarque}</div> : null}
        {p.fournisseurId ? <Btn size="sm" kind="primary" onClick={() => onPreparer(p)} disabled={p.deja} data-fd-ia-preparer={i}>Préparer le document</Btn>
          : <p className="help" data-fd-ia-sans-fournisseur={i}>Ajoutez cette marque aux fournisseurs (fiche du revendeur, « ＋ Ajouter aux fournisseurs ») pour y ranger le document.</p>}
      </div>)) : <Empty>Aucune nouvelle version trouvée en ligne : demandez le document au fournisseur.</Empty>}
      {(res.remarques || []).length ? <div className="help">{res.remarques.map((r, k) => <div key={k} translate="no">{r}</div>)}</div> : null}
      <IaTrace propose />
    </div>
  </Sheet>);
}

// dépôt groupé : chaque fichier lu (texte, sinon IA), revue à corriger, puis enregistré avec son fichier
async function fdFichierTexte(f) {
  try { const u8 = new Uint8Array(await f.arrayBuffer()); if (docTypeOctets(u8) !== 'pdf' && !/\.(txt|docx|odt)$/i.test(f.name || '')) return ''; const r = await codifDocLireFichier(f); return r && r.ok ? r.texte : ''; } catch (e) { return ''; }
}
function FdDepotSheet({ domaine, onClose }) {
  const { db, uid } = useApp(); const act = useActFiche(); const { add } = useDocActions(); const ia = useIaUsage(); const [L, setL] = useState([]); const [busy, setBusy] = useState(false);
  const fourn = (domaine === 'intrants' ? db.fournisseurs : fdListe(db, domaine)).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  const lire = async (fs) => {
    setBusy(true); const out = [];
    for (const f of fs) { const texte = await fdFichierTexte(f); const r = fdLire(db, domaine, texte, { fichier: f.name }); out.push({ cle: `${f.name}-${Date.now()}-${out.length}`, f, texte, coche: true, ...r }); }
    setL((x) => [...x, ...out]); setBusy(false);
  };
  const lireIa = async (i, A) => { // A (0.197.0-alpha.1) : autre assistant
    const l = L[i]; setBusy(true);
    try {
      const images = l.texte ? [] : await iaImagesDepuisFichiers([l.f], { pages: 2 }); const P = iaPromptDocFournisseur(db, domaine, { texte: l.texte, fichier: l.f.name, images });
      const R = await ia.demander('docFournisseur', { ...P, actif: A }); if (R) { const v = iaLireDocFournisseur(db, domaine, R.valeur || iaJson(R.texte)); setL((x) => x.map((y, j) => (j === i ? { ...fdReunirLectures(y, v), ia: { usage: 'docFournisseur', le: new Date().toISOString() }, iaNom: (A || iaPour('docFournisseur')).nom } : y))); }
    } finally { setBusy(false); }
  };
  const maj = (i, k, v) => setL((x) => x.map((y, j) => (j === i ? { ...y, [k]: v } : y)));
  const coches = L.filter((l) => l.coche);
  const enregistrer = async () => {
    let n = 0;
    for (const l of coches) {
      const tx = l.typeTexte != null ? l.typeTexte : null; const r = act((d) => fdDocSave(d, { domaine, fournisseurId: l.fournisseurId, type: tx != null ? fdTypeDeTexte(tx) : l.type, ...(tx != null ? { typeTexte: tx } : {}), organisme: l.organisme, numero: l.numero, debut: l.debut, fin: l.fin, portee: l.portee || 'tous', produitIds: l.produitIds || [], ia: l.ia || null }, null, uid), null);
      if (!r || !r.ok) return; const t = l.nom != null ? l.nom : fdDocNomPropose(db, { ...l, ...(tx != null ? { type: fdTypeDeTexte(tx) || tx } : {}), domaine }); await add([l.f], { type: 'fournisseurDoc', id: r.id }, 'certificat', t ? { titre: t } : undefined); n += 1; setL((x) => x.filter((y) => y.cle !== l.cle)); // 0.149.0-alpha.1 : nom du document
    }
    if (n) onClose();
  };
  return (<Sheet wide title="Déposer des documents de fournisseurs" sub="Certificats et attestations : chaque fichier est lu (fournisseur, type, organisme, n°, dates), à vérifier avant d’enregistrer." onClose={onClose}
    footer={<><Btn onClick={onClose}>Fermer</Btn><Btn kind="primary" disabled={!coches.length || busy} onClick={enregistrer} data-fd-depot-enregistrer="">{`Enregistrer (${coches.length})`}</Btn></>}>
    <div className="space-y-3" data-fd-depot={domaine}>
      <ZoneDepot onFiles={lire} busy={busy} accept={DOC_ACCEPT} label="Déposer des fichiers" inputLabel="Documents des fournisseurs" />
      {L.map((l, i) => (
        <div key={l.cle} className="card p-3" data-fd-depot-ligne={i} data-fd-trouves={l.trouves.length}>
          <div className="flex flex-wrap items-center gap-2"><span data-fd-depot-coche=""><Check checked={l.coche} onChange={(v) => maj(i, 'coche', v)} label={<b translate="no">{l.f.name}</b>} /></span>
            <span className="text-xs text-ink2">{l.texte ? `Lu : ${l.trouves.length} information(s) sur 6` : 'Aucun texte (scan) : à compléter, ou lire avec l’IA'}</span>
            <span className="ml-auto"><IaBouton usage="docFournisseur" busy={busy} onClick={() => lireIa(i)} data-fd-depot-ia={i}>Lire avec l’IA</IaBouton></span></div>
          <div className="mt-2 grid gap-2" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(170px,1fr))' }}>
            <Field label="Fournisseur"><SI plain value={l.fournisseurId} onChange={(v) => maj(i, 'fournisseurId', v)} options={[{ value: '', label: l.fournisseurNom ? `Lu : ${l.fournisseurNom} (à choisir)` : 'Choisir…' }, ...fourn.map((x) => ({ value: x.id, label: x.nom }))]} aria-label={`Fournisseur ${i + 1}`} data-fd-depot-fournisseur={i} /></Field>
            <Field label="Type"><ComboLibre value={l.typeTexte != null ? l.typeTexte : l.type ? fdTypeNom(l.type) : ''} onChange={(v) => maj(i, 'typeTexte', v)} options={fdTypesOptions(l.type).map((o) => ({ value: o.label, label: o.label }))} placeholder="Choisir ou saisir…" aria-label={`Type ${i + 1}`} data-fd-depot-type={i} /></Field>
            <Field label="Organisme"><TI value={l.organisme} onChange={(v) => maj(i, 'organisme', v)} aria-label={`Organisme ${i + 1}`} /></Field>
            <Field label="N°"><TI value={l.numero} onChange={(v) => maj(i, 'numero', v)} aria-label={`Numéro ${i + 1}`} data-fd-depot-numero={i} /></Field>
            <Field label="Du"><DI value={l.debut} onChange={(v) => maj(i, 'debut', v)} aria-label={`Début ${i + 1}`} data-fd-depot-debut={i} /></Field>
            <Field label="Au"><DI value={l.fin} onChange={(v) => maj(i, 'fin', v)} aria-label={`Fin ${i + 1}`} data-fd-depot-fin={i} /></Field>
          </div>
          <div className="mt-2"><Field label="Nom du document" help="Proposé d’après le type, l’organisme et les dates ; affiché à la place du nom du fichier."><input className="inp" value={l.nom != null ? l.nom : fdDocNomPropose(db, { ...l, ...(l.typeTexte != null ? { type: fdTypeDeTexte(l.typeTexte) || l.typeTexte } : {}), domaine })} maxLength={DOC_TITRE_MAX} onChange={(e) => maj(i, 'nom', e.target.value)} aria-label={`Nom du document ${i + 1}`} data-fd-depot-nom={i} /></Field></div>
          {l.ia ? <div className="flex flex-wrap items-center gap-2"><IaTrace propose /><IaRelire usage="docFournisseur" fait={l.iaNom} nom={l.f.name} disabled={busy} onRelire={(A) => lireIa(i, A)} /></div> : null}
        </div>))}
      {!L.length ? <p className="help">Déposez un ou plusieurs PDF (certificat bio, ISO 22000, attestation d’alimentarité…). Rien n’est enregistré avant « Enregistrer ».</p> : null}
    </div>
  </Sheet>);
}

// fiche de synthèse imprimable : fournisseurs × documents
function FdSyntheseSheet({ domaine, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const S = fdSynthese(db, domaine, todayISO()); const out = useReportOutput(ref, `documents-fournisseurs-${domaine}`, { orientation: 'paysage' });
  const cell = (c) => (c ? `${fdEtatNom(c.etat)}${isoOK(c.fin) ? ` (${fmtDate(c.fin)})` : ''}${c.partiel ? ' — certains produits' : ''}` : '—');
  return (<Sheet wide title={domaine === 'partenaires' ? 'Fiche de synthèse des partenaires' : 'Fiche de synthèse des fournisseurs'} sub={(fdDomaineDef(domaine) || [])[1]} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-fd-synthese={domaine}>
      <ReportHead title={domaine === 'partenaires' ? 'Certificats et attestations des partenaires' : 'Documents et certifications des fournisseurs'} sub={`${(fdDomaineDef(domaine) || [])[1]} — au ${fmtDate(S.date)}`} />
      {S.types.length ? <RTable head={domaine === 'partenaires' ? ['Partenaire', ...S.types.map(fdTypeNom)] : ['Fournisseur', 'Produits', ...S.types.map(fdTypeNom)]} rows={S.lignes.map((l) => [l.f.nom, ...(domaine === 'partenaires' ? [] : [String(l.produits)]), ...S.types.map((t) => cell(l.cases[t]))])} /> : <p>Aucun document rangé sur les fournisseurs.</p>}
      <p className="muted">{`« Expire bientôt » : moins de ${FD_BIENTOT_JOURS} jours. Un document remplacé par un plus récent n’apparaît pas.`}</p>
    </div></div>
  </Sheet>);
}
function FdTypesSheet({ onClose }) {
  const def = hygListeDef('fdTypes');
  return (<Sheet title="Types de documents des fournisseurs" onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>{def ? <HygListeCarte def={def} /> : null}</Sheet>);
}

// liste des fournisseurs (les trois listes) avec documents à traiter, dépôt groupé et synthèse
function FournisseursDocsVue({ domaine, colonnes, onNouveau, onModifier, onSupprimer, empty }) {
  const { db } = useApp(); const lect = useFdLecture(domaine); const suppr = useSupprimer();
  const [fiche, setFiche] = useState(null); const [depot, setDepot] = useState(false); const [synth, setSynth] = useState(false); const [types, setTypes] = useState(false); const [form, setForm] = useState(null);
  const today = todayISO(); const A = useMemo(() => fdATraiter(db, domaine, today), [db, domaine, today]);
  const L = (domaine === 'intrants' ? db.fournisseurs : fdListe(db, domaine)).slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr'));
  const [q, setQ] = useState(''); // 0.150.0-alpha.1 : recherche par nom, marque, produit
  // 0.154.0-alpha.1 : les fiches de marque ne sont plus des lignes de la liste ; rangées sous chaque revendeur (repliable)
  const [replies, setReplies] = useState([]); const LF = useMemo(() => fdListeArbre(db, domaine, { q, replies }), [db, domaine, q, replies.join()]);
  const replier = (id) => setReplies((r) => (r.includes(id) ? r.filter((x) => x !== id) : [...r, id]));
  const pourMarque = (c) => ({ ...c, r: (x) => (x.revendeur ? (c.h === 'Produits' ? <span className="num" data-fd-marque-produits={x.fiche}>{fdProduitsDuFabricant(db, domaine, x.fiche).length}</span> : '—') : c.r(x)) });
  const nouveau = onNouveau || (() => setForm({}));
  const modifier = onModifier || ((x) => setForm({ id: x.id }));
  const supprimer = onSupprimer || ((x) => suppr(fdSupprimerTexte(db, domaine, x), (d) => fdFournisseurDelete(d, domaine, x.id), 'Fournisseur supprimé.'));
  return (<div data-fd-vue={domaine}>
    {A.length ? <div className="mb-4" data-fd-a-traiter={A.length}><Notice tone={A.some((r) => r.etat === 'expire') ? 'bad' : 'warn'} title={`Documents à renouveler (${A.length})`}>
      <ul className="mt-1 space-y-1">{A.map((r) => <li key={r.x.id} data-fd-a-traiter-doc={r.x.id}><button type="button" className="linkish" onClick={() => setFiche(r.x.fournisseurId)} translate="no">{fdNomFournisseur(db, domaine, r.x.fournisseurId) !== '—' ? fdNomFournisseur(db, domaine, r.x.fournisseurId) : ((db.fournisseurs || []).find((f) => f.id === r.x.fournisseurId) || {}).nom}</button>{' · '}{fdTypeNom(r.x.type)}{' · '}<FdEtatChip x={r.x} date={today} /></li>)}</ul>
    </Notice></div> : null}
    <Sec title={(fdDomaineDef(domaine) || [])[1]} right={<div className="flex flex-wrap gap-2">
      <Btn onClick={() => setSynth(true)} data-fd-synthese-ouvrir="">🖨 Fiche de synthèse</Btn>
      {lect ? null : <><Btn onClick={() => setTypes(true)} data-fd-types-ouvrir="">⚙ Types de documents</Btn><Btn onClick={() => setDepot(true)} data-fd-depot-ouvrir="">📥 Déposer des documents</Btn><Btn kind="primary" onClick={nouveau} data-fd-nouveau="">＋ Nouveau fournisseur</Btn></>}</div>}>
      <div className="mb-2" style={{ maxWidth: 420 }}><TI value={q} onChange={setQ} placeholder="Rechercher : nom, marque revendue, produit…" aria-label="Rechercher un fournisseur" data-fd-recherche="" /></div>
      <Tbl rows={LF} id={`fournisseurs-${domaine}`} parentDe={(x) => x.revendeur || ''} rowProps={(x) => (x.revendeur ? { 'data-fd-ligne-marque': x.fiche, 'data-fd-ligne-revendeur': x.revendeur } : null)} onRow={(x) => setFiche(x.fiche || x.id)} empty={empty || <VideAction data={`fournisseurs-${domaine}`} titre="Aucun fournisseur" texte="Ajoutez vos fournisseurs pour ranger leurs certificats et attestations." action="＋ Nouveau fournisseur" onAction={lect ? null : nouveau} />} cols={[
        { h: 'Nom', r: (x) => (x.revendeur ? <span className="pl-5" data-fd-marque-ligne={x.fiche}><span aria-hidden="true">↳ </span><b translate="no">{x.nom}</b><Chip className="ml-1" data-fd-est-marque={x.fiche}>{x.direct ? 'marque, achat en direct' : 'marque'}</Chip></span>
          : <span>{x.nbMarques ? <button type="button" className="linkish mr-1" aria-expanded={!replies.includes(x.id)} aria-label={replies.includes(x.id) ? `Déplier les marques de ${x.nom}` : `Replier les marques de ${x.nom}`} onClick={(e) => { e.stopPropagation(); replier(x.id); }} data-fd-replier={x.id}>{replies.includes(x.id) ? '▸' : '▾'}</button> : null}<b translate="no">{x.nom}</b>{x.marque ? <Chip className="ml-1" data-fd-est-marque={x.id}>{x.direct ? 'marque, achat en direct' : 'marque'}</Chip> : null}</span>) }, { h: 'Contact', r: (x) => (x.contact ? <span translate="no">{x.contact}</span> : '—') },
        ...(colonnes || [{ h: 'Produits', cls: 'r', r: (x) => <span className="num">{fdProduitsDu(db, domaine, x.id).length}</span> }]).map(pourMarque),
        { h: 'Marques', r: (x) => (!x.revendeur && fdMarques(x).length ? <span className="text-xs" translate="no" data-fd-marques-liste={x.id}>{fdMarques(x).map((m) => m.nom).join(', ')}</span> : '—') },
        { h: 'Documents', r: (x) => { const s = fdResume(db, domaine, x.fiche || x.id, today); return <span data-fd-resume={x.fiche || x.id} data-fd-resume-etat={s.etat || 'aucun'}>{s.n ? <Chip tone={fdEtatTon(s.etat) || undefined}>{s.expire ? `${s.n} · ${s.expire} expiré(s)` : s.bientot ? `${s.n} · ${s.bientot} à renouveler` : `${s.n} document(s)`}</Chip> : '—'}</span>; } },
        { h: '', r: (x) => { const o = x.revendeur ? fdFournisseurDe(db, domaine, x.fiche) || x : x; return <LigneActions titre={x.nom} avant={<Btn size="sm" onClick={() => setFiche(x.fiche || x.id)} data-fd-fiche-ouvrir={x.fiche || x.id}>Documents</Btn>} onModifier={lect ? null : () => modifier(o)} onSupprimer={lect ? null : () => supprimer(o)} />; } }]} />
    </Sec>
    {fiche ? <FdFournisseurSheet domaine={domaine} id={fiche} onClose={() => setFiche(null)} onModifier={() => { const x = fdFournisseurDe(db, domaine, fiche); setFiche(null); if (x) modifier(x); }} /> : null}
    {depot ? <FdDepotSheet domaine={domaine} onClose={() => setDepot(false)} /> : null}
    {synth ? <FdSyntheseSheet domaine={domaine} onClose={() => setSynth(false)} /> : null}
    {types ? <FdTypesSheet onClose={() => setTypes(false)} /> : null}
    {form && domaine !== 'intrants' ? <FdFournisseurForm domaine={domaine} id={form.id} onClose={() => setForm(null)} /> : null}
  </div>);
}

// 0.154.0-alpha.1 : fabricant d'un produit choisi parmi les fiches de marque et les fournisseurs (ou tapé) ; relié à la fiche à l'enregistrement
function FdFabricantChamp({ domaine, value, onChange, label = 'Fabricant' }) {
  const { db } = useApp(); const nom = String(value || '').trim(); const f = nom ? fdFabricantFiche(db, domaine, { fabricant: nom }) : null;
  const n = f ? fdResume(db, domaine, f.id, todayISO()).n : 0;
  return (<Field label={label} help={!nom ? 'Choisissez la marque dans la liste ou tapez un nouveau nom.' : f ? null : 'Nouvelle marque : sa fiche sera créée dans les fournisseurs à l’enregistrement.'}>
    <ComboLibre value={value || ''} onChange={onChange} options={fdFabricantsOptions(db, domaine)} placeholder="Choisir ou saisir…" aria-label={label} data-fd-fabricant="" />
    {f ? <div className="mt-1 text-xs text-ink2" data-fd-fabricant-fiche={f.id}><span>{f.marque ? 'Fiche de la marque' : 'Fiche du fournisseur'}</span>{' · '}<span>{n ? `${n} document(s)` : 'aucun document'}</span></div> : null}
  </Field>);
}
// documents du fournisseur qui couvrent un produit (fiche du produit)
function FdDocsProduitBloc({ domaine, produitId }) {
  const { db } = useApp(); const today = todayISO(); const L = fdDocsProduit(db, domaine, produitId, today).filter((r) => !r.remplace);
  if (!L.length) return null;
  return (<div className="mt-3" data-fd-docs-produit={produitId}><div className="lbl mb-1">{L.some((r) => r.marque) ? `Documents du fournisseur et de la marque (${L.length})` : `Documents du fournisseur (${L.length})`}</div>
    <ul className="space-y-1">{L.map((r) => <li key={r.x.id} className="text-sm" data-fd-doc-produit={r.x.id}>{fdTypeNom(r.x.type)}{r.marque ? <span className="text-xs text-ink2" data-fd-doc-produit-marque={r.marque}>{' · '}<span>via la marque</span>{' '}<span translate="no">{r.marque}</span></span> : null}{r.x.numero ? <span translate="no">{` · ${r.x.numero}`}</span> : null}{' '}<FdEtatChip x={r.x} date={today} /></li>)}</ul></div>);
}
// 0.174.0-alpha.1 : certificat bio du fournisseur, à la saisie — intrants ajoutés à un lot ou à une préparation bio, et ceux des liqueurs et levains versés
// autres (0.178.0-alpha.1) : [{ f, Rd, titre }] — les autres contenants (ou lots) d'une saisie multiple, chacun jugé avec son vin, ses intrants et sa date
function BioAlerteSaisie({ Rd, f, autres, titre }) {
  const { db } = useApp(); const jour = (x) => (isoOK(x.date) ? x.date : todayISO()); const A = autres || [];
  const cle = (x) => [jour(x), x.portionId, x.lotId, x.sourceLotId, x.sourcePortionId, x.prepId, x.ptype, x.qualifId, x.code, (x.sources || []).map((s) => s && s.portionId), (x.lignes || []).map((g) => [g && g.produitId, g && g.arrivageId]), (x.prepUses || []).map((u) => u && u.prepId), x.fonte && [x.fonte.sucreProduitId, x.fonte.sucreArrivageId]];
  const L = useMemo(() => bioAlertesMulti(db, [{ f, Rd, date: jour(f), titre }, ...A.map((x) => ({ f: x.f, Rd: x.Rd, date: jour(x.f), titre: x.titre }))]), [db, Rd, titre, JSON.stringify([cle(f), ...A.map((x) => [x.titre, cle(x.f)])])]);
  if (!L.length) return null; const D = L.filter((a) => !a.prepId); const P = L.filter((a) => a.prepId); const lots = uniq(L.flatMap((a) => a.lots)); const preps = uniq(L.flatMap((a) => a.preps));
  const ou = (a) => (A.length && a.titres.length ? <span className="block text-xs text-ink2" translate="no" data-bio-contenants={a.titres.length}>{a.titres.join(' ; ')}</span> : null);
  return (
    <div data-fd-alerte-bio={L.length} data-bio-preparations={P.length}><Notice tone="warn" title="Certificat bio du fournisseur">
      {D.map((a, i) => <div key={i}>{`${fdProduitNom(db, 'intrants', a.produitId)} : ${a.msg}`}{ou(a)}</div>)}
      {P.length ? <div className={D.length ? 'mt-1' : ''}><div className="font-medium">Dans les préparations versées, au jour de leur ajout :</div>{P.map((a, i) => <div key={i} data-bio-prep={a.prep}><span translate="no">{`${a.prep} · ${fmtDate(a.date)} · `}</span><span>{`${fdProduitNom(db, 'intrants', a.produitId)} : ${a.msg}`}</span>{ou(a)}</div>)}</div> : null}
      <div className="help">{lots.length ? `Lot bio : ${lots.join(', ')}. Enregistrement possible.` : `Préparation bio : ${preps.join(', ')}. Enregistrement possible.`}</div></Notice></div>
  );
}
// lecture seule : module de la liste (maintenance : aussi l'Hygiène, où elle se range quand l'onglet Équipements n'est pas affiché)
const useFdLecture = (domaine) => { const a = useLectureSeule(fdModule(domaine)); const b = useLectureSeule('hygiene'); return domaine === 'maintenance' ? a && b : a; };
// pastille d'un onglet des fournisseurs
const useFdBadge = (domaine) => { const { db } = useApp(); const t = todayISO(); return useMemo(() => fdATraiter(db, domaine, t), [db, domaine, t]); };
