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
  const { db, uid } = useApp(); const act = useActFiche(); const { add } = useDocActions(); const old = id ? fdDoc(db, id) : null; const p0 = preset || {};
  const [f, setF] = useState(() => ({ fournisseurId: old ? old.fournisseurId : p0.fournisseurId || fournisseurId || '', type: old ? old.type : p0.type || '', organisme: old ? old.organisme || '' : p0.organisme || '', numero: old ? old.numero || '' : p0.numero || '',
    debut: old ? old.debut || '' : p0.debut || '', fin: old ? old.fin || '' : p0.fin || '', portee: old ? old.portee || 'tous' : p0.portee || 'tous', produitIds: old ? (old.produitIds || []).slice() : (p0.produitIds || []).slice(), notes: old ? old.notes || '' : '', ia: p0.ia || null }));
  const set = (k, v) => setF((x) => ({ ...x, [k]: v }));
  const [fichiers, setFichiers] = useState(fichier ? [fichier] : []); const [nomDoc, setNomDoc] = useState(null); // 0.149.0-alpha.1 : nom du document (proposé tant qu'il n'est pas changé)
  const nomPropose = fdDocNomPropose(db, { ...f, domaine }); const nomEffectif = nomDoc === null ? nomPropose : nomDoc;
  const produits = f.fournisseurId ? (domaine === 'intrants' ? db.produits.filter((p) => p.fournisseurId === f.fournisseurId) : fdProduitsDu(db, domaine, f.fournisseurId)) : [];
  const tog = (pid) => set('produitIds', f.produitIds.includes(pid) ? f.produitIds.filter((x) => x !== pid) : [...f.produitIds, pid]);
  const save = async () => {
    const r = act((d) => fdDocSave(d, { ...f, domaine }, id || null, uid), old ? 'Document enregistré.' : 'Document ajouté.'); if (!r || !r.ok) return;
    if (fichiers.length) await add(fichiers, { type: 'fournisseurDoc', id: r.id }, 'certificat', nomEffectif ? { titre: nomEffectif } : undefined);
    onClose(r.id);
  };
  const fourn = domaine === 'intrants' ? db.fournisseurs : fdListe(db, domaine);
  return (<FormSheet title={old ? 'Modifier le document' : 'Nouveau document du fournisseur'} sub="Certificat ou attestation : dates de validité, organisme, produits couverts." onClose={() => onClose(null)} onSave={save}>
    <div className="space-y-3" data-fd-doc-form={domaine}>
      <G><Field label="Fournisseur" champ="fournisseurId"><SI plain value={f.fournisseurId} onChange={(v) => setF((x) => ({ ...x, fournisseurId: v, produitIds: [] }))} options={[{ value: '', label: 'Choisir…' }, ...fourn.slice().sort((a, b) => String(a.nom).localeCompare(String(b.nom), 'fr')).map((x) => ({ value: x.id, label: x.nom }))]} aria-label="Fournisseur" data-fd-fournisseur="" /></Field>
        <Field label="Type de document" champ="type"><SI plain value={f.type} onChange={(v) => set('type', v)} options={[{ value: '', label: 'Choisir…' }, ...fdTypesOptions(f.type)]} aria-label="Type de document" data-fd-type="" /></Field></G>
      <G><Field label="Organisme (certificateur, laboratoire…)"><TI value={f.organisme} onChange={(v) => set('organisme', v)} aria-label="Organisme" data-fd-organisme="" /></Field>
        <Field label="N° du certificat ou de l’attestation"><TI value={f.numero} onChange={(v) => set('numero', v)} aria-label="Numéro du document" data-fd-numero="" /></Field></G>
      <G><Field label="Valable à partir du" champ="debut"><DI value={f.debut} onChange={(v) => set('debut', v)} aria-label="Début de validité" data-fd-debut="" /></Field>
        <Field label="Valable jusqu’au" champ="fin" help={`Rappel ${FD_BIENTOT_JOURS} jours avant (pastille de l’onglet).`}><DI value={f.fin} onChange={(v) => set('fin', v)} aria-label="Fin de validité" data-fd-fin="" /></Field></G>
      <Group label="Produits couverts" champ="produitIds">
        <div className="flex flex-wrap gap-x-4 gap-y-1" data-fd-portee="">
          <label className="inline-flex items-center gap-1.5"><input type="radio" checked={f.portee !== 'produits'} onChange={() => set('portee', 'tous')} data-fd-portee-choix="tous" />{' '}Tous ses produits</label>
          <label className="inline-flex items-center gap-1.5"><input type="radio" checked={f.portee === 'produits'} onChange={() => set('portee', 'produits')} data-fd-portee-choix="produits" />{' '}Certains produits</label>
        </div>
        {f.portee === 'produits' ? (produits.length ? <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" data-fd-produits="">{produits.map((p) => <span key={p.id} data-fd-produit={p.id}><Check checked={f.produitIds.includes(p.id)} onChange={() => tog(p.id)} label={<span translate="no">{p.nom}</span>} /></span>)}</div> : <p className="help mt-2">Aucun produit de ce fournisseur pour l’instant.</p>) : null}
      </Group>
      <Field label="Notes"><TA value={f.notes} onChange={(v) => set('notes', v)} /></Field>
      {old ? <div><div className="lbl mb-1">Fichier</div><DocsMateriel cible={{ type: 'fournisseurDoc', id }} kind="fournisseurDoc" /></div>
        : <div data-fd-fichier="">{fichiers.length ? <><p className="text-sm">{`Fichier joint à l’enregistrement : `}<span translate="no">{fichiers.map((x) => x.name).join(', ')}</span></p>
            <Field label="Nom du document" help="Proposé d’après le type, l’organisme et les dates ; affiché à la place du nom du fichier."><input className="inp" value={nomEffectif} maxLength={DOC_TITRE_MAX} onChange={(e) => setNomDoc(e.target.value)} aria-label="Nom du document" data-fd-doc-nom="" /></Field></> : null}
          <ZoneDepot onFiles={(fs) => setFichiers(fs.slice(0, 1))} multiple={false} accept={DOC_ACCEPT} label="Joindre le fichier" inputLabel="Fichier du document" /></div>}
      {f.ia ? <IaTrace propose /> : null}
    </div>
  </FormSheet>);
}

// fiche du fournisseur : coordonnées, produits, documents
function FdFournisseurSheet({ domaine, id, onClose, onModifier }) {
  const { db } = useApp(); const lect = useFdLecture(domaine); const [form, setForm] = useState(null); const [view, setView] = useState(null); const suppr = useSupprimer();
  const fo = domaine === 'intrants' ? (db.fournisseurs || []).find((x) => x.id === id) : fdFournisseur(db, domaine, id); if (!fo) return null;
  const today = todayISO(); const docs = fdDocs(db, domaine, id).slice().sort((a, b) => fdTypeNom(a.type).localeCompare(fdTypeNom(b.type), 'fr') || String(b.fin || '').localeCompare(String(a.fin || '')));
  const produits = domaine === 'intrants' ? db.produits.filter((p) => p.fournisseurId === id) : fdProduitsDu(db, domaine, id);
  return (<Sheet wide title={fo.nom} sub={(fdDomaineDef(domaine) || [])[1]} onClose={onClose} footer={<><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="space-y-4" data-fd-fiche={id}>
      <dl className="kv">{fo.contact ? <><dt>Contact</dt><dd translate="no">{fo.contact}</dd></> : null}<dt>Produits</dt><dd>{produits.length ? <span translate="no">{produits.map((p) => p.nom).join(', ')}</span> : '—'}</dd></dl>
      {onModifier && !lect ? <Btn size="sm" onClick={onModifier}>Modifier le fournisseur</Btn> : null}
      <Sec title={`Documents et certifications (${docs.length})`} right={lect ? null : <Btn kind="primary" onClick={() => setForm({})} data-fd-doc-nouveau="">＋ Document</Btn>}>
        <Tbl rows={docs} id="fournisseur-documents" perso={false} empty="Aucun document : rangez ici les certificats (bio, ISO 22000…) et les attestations du fournisseur." onRow={lect ? null : (x) => setForm({ id: x.id })} cols={[
          { h: 'Type', r: (x) => <span data-fd-doc={x.id}><b>{fdTypeNom(x.type)}</b>{fdRemplace(db, x) ? <Chip className="ml-1">remplacé</Chip> : null}</span> },
          { h: 'Organisme · n°', r: (x) => <span translate="no">{[x.organisme, x.numero].filter(Boolean).join(' · ') || '—'}</span> },
          { h: 'Validité', r: (x) => <FdEtatChip x={x} date={today} /> },
          { h: 'Produits couverts', r: (x) => <span className="text-xs" translate={x.portee === 'produits' ? 'no' : undefined}>{fdPorteeTexte(db, domaine, x)}</span> },
          { h: 'Document', r: (x) => { const F = fdFichiers(db, x.id); return F.length ? <span className="inline-flex flex-wrap items-center gap-1"><button type="button" className="linkish" onClick={(e) => { e.stopPropagation(); setView(F[0]); }} data-fd-fichier-ouvrir={x.id}><DocNomAffiche d={F[0]} origine={false} /></button><DocRenommerBtn d={F[0]} locked={lect} />{docRenomme(F[0]) ? <span className="block w-full text-xs text-ink2" data-doc-fichier-origine={F[0].id}><span>fichier :</span>{' '}<span translate="no">{F[0].nom}</span></span> : null}</span> : '—'; } }, // 0.149.0-alpha.1 : nom du document, renommable
          { h: '', r: (x) => (lect ? null : <LigneActions titre={fdTypeNom(x.type)} onModifier={() => setForm({ id: x.id })} onSupprimer={() => suppr(`Retirer « ${fdTypeNom(x.type)} » ?`, (d) => fdDocDelete(d, x.id), 'Document retiré.', { corps: 'Le document et son fichier sont retirés de la fiche du fournisseur.' })} />) }]} />
      </Sec>
      {form ? <FdDocForm domaine={domaine} fournisseurId={id} id={form.id} onClose={() => setForm(null)} /> : null}
      {view ? <DocViewer doc={view} onClose={() => setView(null)} locked={lect} /> : null}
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
  const lireIa = async (i) => {
    const l = L[i]; setBusy(true);
    try {
      const images = l.texte ? [] : await iaImagesDepuisFichiers([l.f], { pages: 2 }); const P = iaPromptDocFournisseur(db, domaine, { texte: l.texte, fichier: l.f.name, images });
      const R = await ia.demander('docFournisseur', P); if (R) { const v = iaLireDocFournisseur(db, domaine, R.valeur || iaJson(R.texte)); setL((x) => x.map((y, j) => (j === i ? { ...fdReunirLectures(y, v), ia: { usage: 'docFournisseur', le: new Date().toISOString() } } : y))); }
    } finally { setBusy(false); }
  };
  const maj = (i, k, v) => setL((x) => x.map((y, j) => (j === i ? { ...y, [k]: v } : y)));
  const coches = L.filter((l) => l.coche);
  const enregistrer = async () => {
    let n = 0;
    for (const l of coches) {
      const r = act((d) => fdDocSave(d, { domaine, fournisseurId: l.fournisseurId, type: l.type, organisme: l.organisme, numero: l.numero, debut: l.debut, fin: l.fin, portee: l.portee || 'tous', produitIds: l.produitIds || [], ia: l.ia || null }, null, uid), null);
      if (!r || !r.ok) return; const t = l.nom != null ? l.nom : fdDocNomPropose(db, { ...l, domaine }); await add([l.f], { type: 'fournisseurDoc', id: r.id }, 'certificat', t ? { titre: t } : undefined); n += 1; setL((x) => x.filter((y) => y.cle !== l.cle)); // 0.149.0-alpha.1 : nom du document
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
            <Field label="Type"><SI plain value={l.type} onChange={(v) => maj(i, 'type', v)} options={[{ value: '', label: 'Choisir…' }, ...fdTypesOptions(l.type)]} aria-label={`Type ${i + 1}`} data-fd-depot-type={i} /></Field>
            <Field label="Organisme"><TI value={l.organisme} onChange={(v) => maj(i, 'organisme', v)} aria-label={`Organisme ${i + 1}`} /></Field>
            <Field label="N°"><TI value={l.numero} onChange={(v) => maj(i, 'numero', v)} aria-label={`Numéro ${i + 1}`} data-fd-depot-numero={i} /></Field>
            <Field label="Du"><DI value={l.debut} onChange={(v) => maj(i, 'debut', v)} aria-label={`Début ${i + 1}`} data-fd-depot-debut={i} /></Field>
            <Field label="Au"><DI value={l.fin} onChange={(v) => maj(i, 'fin', v)} aria-label={`Fin ${i + 1}`} data-fd-depot-fin={i} /></Field>
          </div>
          <div className="mt-2"><Field label="Nom du document" help="Proposé d’après le type, l’organisme et les dates ; affiché à la place du nom du fichier."><input className="inp" value={l.nom != null ? l.nom : fdDocNomPropose(db, { ...l, domaine })} maxLength={DOC_TITRE_MAX} onChange={(e) => maj(i, 'nom', e.target.value)} aria-label={`Nom du document ${i + 1}`} data-fd-depot-nom={i} /></Field></div>
          {l.ia ? <IaTrace propose /> : null}
        </div>))}
      {!L.length ? <p className="help">Déposez un ou plusieurs PDF (certificat bio, ISO 22000, attestation d’alimentarité…). Rien n’est enregistré avant « Enregistrer ».</p> : null}
    </div>
  </Sheet>);
}

// fiche de synthèse imprimable : fournisseurs × documents
function FdSyntheseSheet({ domaine, onClose }) {
  const { db } = useApp(); const ref = useRef(null); const S = fdSynthese(db, domaine, todayISO()); const out = useReportOutput(ref, `documents-fournisseurs-${domaine}`, { orientation: 'paysage' });
  const cell = (c) => (c ? `${fdEtatNom(c.etat)}${isoOK(c.fin) ? ` (${fmtDate(c.fin)})` : ''}${c.partiel ? ' — certains produits' : ''}` : '—');
  return (<Sheet wide title="Fiche de synthèse des fournisseurs" sub={(fdDomaineDef(domaine) || [])[1]} onClose={onClose} footer={<><BoutonsSortie out={out} /><Btn onClick={onClose}>Fermer</Btn></>}>
    <div className="overflow-x-auto"><div ref={ref} className="report" data-fd-synthese={domaine}>
      <ReportHead title="Documents et certifications des fournisseurs" sub={`${(fdDomaineDef(domaine) || [])[1]} — au ${fmtDate(S.date)}`} />
      {S.types.length ? <RTable head={['Fournisseur', 'Produits', ...S.types.map(fdTypeNom)]} rows={S.lignes.map((l) => [l.f.nom, String(l.produits), ...S.types.map((t) => cell(l.cases[t]))])} /> : <p>Aucun document rangé sur les fournisseurs.</p>}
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
  const nouveau = onNouveau || (() => setForm({}));
  const modifier = onModifier || ((x) => setForm({ id: x.id }));
  const supprimer = onSupprimer || ((x) => suppr(`Supprimer « ${x.nom} » ?`, (d) => fdFournisseurDelete(d, domaine, x.id), 'Fournisseur supprimé.'));
  return (<div data-fd-vue={domaine}>
    {A.length ? <div className="mb-4" data-fd-a-traiter={A.length}><Notice tone={A.some((r) => r.etat === 'expire') ? 'bad' : 'warn'} title={`Documents à renouveler (${A.length})`}>
      <ul className="mt-1 space-y-1">{A.map((r) => <li key={r.x.id} data-fd-a-traiter-doc={r.x.id}><button type="button" className="linkish" onClick={() => setFiche(r.x.fournisseurId)} translate="no">{fdNomFournisseur(db, domaine, r.x.fournisseurId) !== '—' ? fdNomFournisseur(db, domaine, r.x.fournisseurId) : ((db.fournisseurs || []).find((f) => f.id === r.x.fournisseurId) || {}).nom}</button>{' · '}{fdTypeNom(r.x.type)}{' · '}<FdEtatChip x={r.x} date={today} /></li>)}</ul>
    </Notice></div> : null}
    <Sec title={(fdDomaineDef(domaine) || [])[1]} right={<div className="flex flex-wrap gap-2">
      <Btn onClick={() => setSynth(true)} data-fd-synthese-ouvrir="">🖨 Fiche de synthèse</Btn>
      {lect ? null : <><Btn onClick={() => setTypes(true)} data-fd-types-ouvrir="">⚙ Types de documents</Btn><Btn onClick={() => setDepot(true)} data-fd-depot-ouvrir="">📥 Déposer des documents</Btn><Btn kind="primary" onClick={nouveau} data-fd-nouveau="">＋ Nouveau fournisseur</Btn></>}</div>}>
      <Tbl rows={L} id={`fournisseurs-${domaine}`} onRow={(x) => setFiche(x.id)} empty={empty || <VideAction data={`fournisseurs-${domaine}`} titre="Aucun fournisseur" texte="Ajoutez vos fournisseurs pour ranger leurs certificats et attestations." action="＋ Nouveau fournisseur" onAction={lect ? null : nouveau} />} cols={[
        { h: 'Nom', r: (x) => <b translate="no">{x.nom}</b> }, { h: 'Contact', r: (x) => (x.contact ? <span translate="no">{x.contact}</span> : '—') },
        ...(colonnes || [{ h: 'Produits', cls: 'r', r: (x) => <span className="num">{fdProduitsDu(db, domaine, x.id).length}</span> }]),
        { h: 'Documents', r: (x) => { const s = fdResume(db, domaine, x.id, today); return <span data-fd-resume={x.id} data-fd-resume-etat={s.etat || 'aucun'}>{s.n ? <Chip tone={fdEtatTon(s.etat) || undefined}>{s.expire ? `${s.n} · ${s.expire} expiré(s)` : s.bientot ? `${s.n} · ${s.bientot} à renouveler` : `${s.n} document(s)`}</Chip> : '—'}</span>; } },
        { h: '', r: (x) => <LigneActions titre={x.nom} avant={<Btn size="sm" onClick={() => setFiche(x.id)} data-fd-fiche-ouvrir={x.id}>Documents</Btn>} onModifier={lect ? null : () => modifier(x)} onSupprimer={lect ? null : () => supprimer(x)} /> }]} />
    </Sec>
    {fiche ? <FdFournisseurSheet domaine={domaine} id={fiche} onClose={() => setFiche(null)} onModifier={() => { const x = L.find((y) => y.id === fiche); setFiche(null); if (x) modifier(x); }} /> : null}
    {depot ? <FdDepotSheet domaine={domaine} onClose={() => setDepot(false)} /> : null}
    {synth ? <FdSyntheseSheet domaine={domaine} onClose={() => setSynth(false)} /> : null}
    {types ? <FdTypesSheet onClose={() => setTypes(false)} /> : null}
    {form && domaine !== 'intrants' ? <FdFournisseurForm domaine={domaine} id={form.id} onClose={() => setForm(null)} /> : null}
  </div>);
}

// documents du fournisseur qui couvrent un produit (fiche du produit)
function FdDocsProduitBloc({ domaine, produitId }) {
  const { db } = useApp(); const today = todayISO(); const L = fdDocsProduit(db, domaine, produitId, today).filter((r) => !r.remplace);
  if (!L.length) return null;
  return (<div className="mt-3" data-fd-docs-produit={produitId}><div className="lbl mb-1">{`Documents du fournisseur (${L.length})`}</div>
    <ul className="space-y-1">{L.map((r) => <li key={r.x.id} className="text-sm" data-fd-doc-produit={r.x.id}>{fdTypeNom(r.x.type)}{r.x.numero ? <span translate="no">{` · ${r.x.numero}`}</span> : null}{' '}<FdEtatChip x={r.x} date={today} /></li>)}</ul></div>);
}
// alerte à la saisie d'un intrant dans un lot bio
function FdAlerteBio({ lotIds, lignes, date }) {
  const { db } = useApp(); const A = useMemo(() => fdAlertesBio(db, lotIds, lignes, date || todayISO()), [db, (lotIds || []).join(','), JSON.stringify((lignes || []).map((g) => [g && g.produitId, g && g.arrivageId])), date]);
  if (!A.length) return null;
  return <div data-fd-alerte-bio={A.length}><Notice tone="warn" title="Certificat bio du fournisseur">{A.map((a, i) => <div key={i}>{`${fdProduitNom(db, 'intrants', a.produitId)} : ${a.msg}`}</div>)}<div className="help">{`Lot bio : ${A[0].lots.join(', ')}. Enregistrement possible.`}</div></Notice></div>;
}
// lecture seule : module de la liste (maintenance : aussi l'Hygiène, où elle se range quand l'onglet Équipements n'est pas affiché)
const useFdLecture = (domaine) => { const a = useLectureSeule(fdModule(domaine)); const b = useLectureSeule('hygiene'); return domaine === 'maintenance' ? a && b : a; };
// pastille d'un onglet des fournisseurs
const useFdBadge = (domaine) => { const { db } = useApp(); const t = todayISO(); return useMemo(() => fdATraiter(db, domaine, t), [db, domaine, t]); };
