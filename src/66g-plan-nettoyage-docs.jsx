/* ============ HYGIÈNE › PLAN DE NETTOYAGE — « 🤖 PROPOSER UN PLAN » AVEC VOS DOCUMENTS (0.67.0-alpha.1, choix validés) ============
   Moteur : 17ag-ia-nettoyage-docs.js (et 17ad pour la proposition générique). Fenêtre en deux temps :
   1. documents : déposés (Word .docx, OpenDocument .odt, PDF texte, texte ; PDF scannés et photos envoyés en images, 8 au plus par envoi)
      ou FT / FDS déjà jointes aux produits d'hygiène, cochées ; consigne facultative ; lus sur l'appareil, jamais gardés ;
      « Proposer sans document » (usage planNettoyage, niveau 0) ou « Proposer d'après vos documents » (usage planNettoyageDocs, niveau 2,
      aperçu et accord à chaque envoi) ;
   2. revue : lignes à cocher (déjà dans le plan → décochées), produits d'hygiène à créer, locaux et matériel à ajouter, remarques de l'IA ;
      « Ajouter au plan » : iaNettoyageDocsAppliquer (tout ou rien), lignes et produits « proposé par l'IA, à vérifier ». */

// document → { genre: texte | docx | odt | pdf | image | scan, texte?, images? } ou { erreur }
async function nettoyageDocLire(f, place) {
  const nom = f.name || 'document'; const img = /^image\//i.test(f.type || '') || /\.(jpe?g|png|webp|gif|bmp)$/i.test(nom);
  const enImages = async (genre, opts) => {
    if (place <= 0) return { erreur: `« ${nom} » : plus de place pour des images (${IA_IMAGES_MAX} au plus par envoi) ; joignez la version Word ou un PDF texte.` };
    // 0.68.0-alpha.2 (lot 3) : autant de pages que de place (avant : 4 au plus, en silence) ; pages non envoyées signalées
    const lues = await iaImagesDepuisFichiers([f], opts); const images = lues.slice(0, place);
    const total = ((lues.omises || [])[0] || {}).total || (genre === 'scan' ? lues.length : 0); const omises = total > images.length ? { envoyees: images.length, total } : null;
    return images.length ? { genre, images, ...(omises ? { omises } : {}) } : { erreur: `« ${nom} » n’a pas pu être lu.` };
  };
  if (img) return enImages('image');
  const u8 = new Uint8Array(await f.arrayBuffer());
  if (docTypeOctets(u8) === 'pdf') { const r = await codifDocLireFichier(f); return r.ok ? { genre: 'pdf', texte: r.texte } : enImages('scan', { pages: place }); }
  const r = await codifDocTexte(u8, nom); return r.ok ? { genre: r.genre, texte: r.texte } : { erreur: r.msg };
}

function PlanNettoyageIa({ onClose }) {
  const { db, act, toast } = useApp(); const ia = useIaUsage(); const verifier = useGarde(); const ref = useRef(null);
  const [docs, setDocs] = useState([]); const [consigne, setConsigne] = useState(''); const [busy, setBusy] = useState(''); const [lecture, setLecture] = useState(false);
  const [prop, setProp] = useState(null); const [coches, setCoches] = useState({ lignes: [], produits: [], locaux: [] });
  const joints = useMemo(() => nettoyageDocsJoints(db), [db]);
  const nbImages = (D) => D.reduce((s, d) => s + ((d.images || []).length), 0);
  const ajouterFichiers = async (fs, origine) => {
    setLecture(true);
    try {
      let D = docs.slice();
      for (const f of fs) {
        const cle = origine ? origine.id : `${f.name}|${f.size}|${Date.now()}`;
        let r; try { r = await nettoyageDocLire(f, IA_IMAGES_MAX - nbImages(D)); } catch (e) { r = { erreur: (e && e.message) || `« ${f.name} » n’a pas pu être lu.` }; }
        D = [...D, { cle, nom: f.name, joint: !!origine, ...(origine ? { produit: origine.produit, cat: origine.cat } : {}), ...r }];
      }
      setDocs(D);
    } finally { setLecture(false); }
  };
  const deposer = async (fs, verifies) => { const ok = verifies ? fs : await verifier(fs, 'nettoyageDoc'); if (ok.length) await ajouterFichiers(ok); };
  const dep = useDepot((fs) => deposer(fs, true), { multiple: true, accept: '.docx,.odt,.pdf,.txt,.md,.csv,image/*,application/pdf,text/*', refus: 'Joignez un document Word (.docx), OpenDocument (.odt), PDF, texte ou une photo.', garde: 'nettoyageDoc' });
  const basculerJoint = async (j, v) => {
    if (!v) { setDocs((D) => D.filter((d) => d.cle !== j.id)); return; }
    let b = null; try { b = await docGet(j.id); } catch (e) { b = null; }
    if (!b) { toast('Fichier introuvable dans ce navigateur (sauvegarde des documents à restaurer ?).', 'bad'); return; }
    await ajouterFichiers([new File([b], j.nom || 'document', { type: j.mime || b.type || '' })], j);
  };
  const lisibles = docs.filter((d) => d.texte || (d.images || []).length);
  const revue = (x, trace, usage) => { setProp({ ...x, trace, usage }); setCoches(iaNettoyageCochesDefaut(x)); };
  const generique = async () => {
    if (busy) return; setBusy('generique');
    try { const r = await ia.demander('planNettoyage', iaNettoyagePrompt(iaNettoyageDonnees(db))); if (r) revue(iaNettoyageGeneriqueLire(db, r.valeur), r.trace, 'planNettoyage'); } finally { setBusy(''); }
  };
  const documents = async () => {
    if (busy || !lisibles.length) return; setBusy('docs');
    try {
      const textes = lisibles.filter((d) => d.texte).map((d) => ({ nom: d.nom, texte: d.texte })); const img = lisibles.filter((d) => (d.images || []).length);
      const P = iaNettoyageDocsPrompt(db, { documents: textes, images: img.map((d) => ({ nom: d.nom, n: d.images.length })), consigne });
      const r = await ia.demander('planNettoyageDocs', { ...P, images: img.flatMap((d) => d.images).slice(0, IA_IMAGES_MAX) }); if (!r) return;
      const x = iaNettoyageDocsLire(db, r.valeur);
      if (!x.lignes.length && !x.produits.length && !x.locaux.length) toast('L’IA n’a rien proposé d’utilisable : joignez le protocole de nettoyage ou précisez la consigne.', 'bad');
      revue(x, r.trace, 'planNettoyageDocs');
    } finally { setBusy(''); }
  };
  const basc = (k, v, on) => setCoches((C) => ({ ...C, [k]: on ? uniq([...C[k], v]) : C[k].filter((y) => y !== v) }));
  const ajouter = () => {
    const L = prop.lignes.filter((x) => x.ok && coches.lignes.includes(x.i)).map((x) => x.spec);
    const P = prop.produits.filter((p) => p.ok && coches.produits.includes(p.code)).map((p) => ({ code: p.code, spec: p.spec }));
    const Lx = prop.locaux.filter((l) => l.ok && coches.locaux.includes(l.code)).map((l) => ({ code: l.code, label: l.label }));
    const RG = (prop.regles || []).filter((x) => x.ok && (coches.regles || []).includes(x.code)).map((x) => ({ code: x.code, spec: x.spec })); // 0.78.0-alpha.1
    const r = act((d) => iaNettoyageDocsAppliquer(d, { lignes: L, produits: P, locaux: Lx, regles: RG, trace: prop.trace }), RG.length ? `Ajouté au plan, à vérifier : ${L.length} ligne(s), ${P.length} produit(s) d’hygiène, ${Lx.length} local(aux), ${RG.length} règle(s) de fréquence.` : `Ajouté au plan, à vérifier : ${L.length} ligne(s), ${P.length} produit(s) d’hygiène, ${Lx.length} local(aux).`);
    if (r && r.ok) onClose();
  };
  if (prop) return <PlanNettoyageRevue prop={prop} coches={coches} basc={basc} onRetour={() => setProp(null)} onClose={onClose} onAjouter={ajouter} />;
  return (<Sheet wide title="Proposer un plan de nettoyage" sub="L’assistant IA propose, vous cochez ce qui entre dans le plan." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="grid min-w-0 gap-3" data-plan-ia-saisie="">
      <Aide id="plan-nettoyage-docs" resume="Joignez vos protocoles, fiches techniques, FDS ou plans d’équipements : l’IA en tire les lignes du plan.">
        <p>Les documents sont lus sur cet appareil, montrés avant chaque envoi et jamais gardés. Les PDF scannés et les photos partent en images (8 au plus par envoi). Rien n’est ajouté au plan sans votre relecture : les lignes, produits et locaux proposés se cochent un par un, et ce qui est déjà dans le plan est signalé.</p>
      </Aide>
      <div {...dep.props} className={cx('codif-depot grid gap-2 rounded-xl border border-dashed border-line p-3', dep.sur && 'sur')} data-plan-ia-docs="">
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm">📎 Protocoles de nettoyage, fiches techniques, FDS, plans d’équipements : glissez-les ici ou</span><Btn size="sm" onClick={() => ref.current && ref.current.click()}>Choisir des fichiers…</Btn>
          <input ref={ref} type="file" multiple accept=".docx,.odt,.pdf,.txt,.md,.csv,image/*" hidden onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) deposer(fs); }} aria-label="Documents pour le plan de nettoyage" data-plan-ia-fichier="" />
          {lecture ? <span className="help"><Sablier />Lecture…</span> : null}</div>
        {docs.filter((d) => !d.joint).length ? <ul className="grid gap-1">{docs.filter((d) => !d.joint).map((d) => <DocNettoyageLigne key={d.cle} d={d} onRetirer={() => setDocs(docs.filter((x) => x.cle !== d.cle))} />)}</ul> : null}
      </div>
      {joints.length ? <div className="grid gap-1" data-plan-ia-joints="">
        <div className="lbl">Fiches déjà jointes à vos produits d’hygiène</div>
        {joints.map((j) => { const d = docs.find((x) => x.cle === j.id); return (<div key={j.id} className="flex flex-wrap items-center gap-2 text-sm" data-plan-ia-joint={j.id}>
          <Check checked={!!d} disabled={lecture} onChange={(v) => basculerJoint(j, v)} label={<span><span translate="no">{j.produit}</span>{' · '}{(DOC_CATS.produitHygiene.find((c) => c[0] === j.cat) || [j.cat, j.cat])[1]}</span>} />
          {d ? <DocNettoyageEtat d={d} /> : <span className="text-ink2" translate="no">{j.nom}</span>}</div>); })}
      </div> : null}
      <Field label="Consigne (facultative)" help="Ex. « Cuverie inox uniquement ; désinfection à l’acide peracétique ; rinçage contrôlé au papier pH. »">
        <TA value={consigne} onChange={setConsigne} rows={2} aria-label="Consigne pour l’assistant IA" data-plan-ia-consigne="" /></Field>
      <div className="flex flex-wrap items-start gap-2">
        <IaBouton usage="planNettoyageDocs" explique busy={busy === 'docs'} disabled={!lisibles.length || lecture || !!busy} onClick={documents}>Proposer d’après vos documents</IaBouton>
        <IaBouton usage="planNettoyage" explique busy={busy === 'generique'} disabled={lecture || !!busy} onClick={generique} kind="ghost">Proposer sans document</IaBouton>
      </div>
      <p className="help" data-plan-ia-condition="">{lisibles.length ? `${lisibles.length} document(s) prêt(s) : ce qui part vous est montré avant l’envoi.` : 'Sans document, la proposition reste générique (types de contenants et d’équipements, noms de vos produits).'}</p>
    </div>
  </Sheet>);
}
const DocNettoyageEtat = ({ d }) => (d.erreur ? <span className="text-bad">{d.erreur}</span> : d.texte ? <span className="text-ink2">{`${fmt(d.texte.length)} caractères lus`}</span> : <span className="text-ink2">{`${(d.images || []).length} image(s), envoyée(s) à l’IA`}{d.omises ? <span className="text-warn" data-plan-ia-doc-omises="">{` · ${iaImagesOmisesTexte([{ nom: d.nom, ...d.omises }])}`}</span> : null}</span>);
function DocNettoyageLigne({ d, onRetirer }) {
  return (<li className="flex flex-wrap items-center gap-2 text-sm" data-plan-ia-doc={d.erreur ? 'refuse' : d.texte ? 'ok' : 'image'}>
    <span>{d.erreur ? '⚠' : d.texte ? '📄' : '🖼'}</span><b translate="no">{d.nom}</b><DocNettoyageEtat d={d} />
    <button type="button" className="linkish ml-auto" onClick={onRetirer} aria-label={`Retirer ${d.nom}`}>✕</button></li>);
}

// revue de la proposition : lignes, produits à créer, locaux à ajouter, remarques
function PlanNettoyageRevue({ prop, coches, basc, onRetour, onClose, onAjouter }) {
  const { db } = useApp();
  const pDe = (code) => prop.produits.find((p) => p.code === code); const lDe = (code) => prop.locaux.find((l) => l.code === code);
  const nomProduit = (p) => { const c = String(p.produitId || ''); if (c.startsWith('@')) { const x = pDe(c.slice(1)); return x ? x.spec.nom : c; } return p.produitId ? hygNom(db, p.produitId) : hygLib(HYG_TYPES, p.type); };
  const cibleTxt = (c) => { if (!c) return ''; if (c.type !== 'locaux') return hygCibleTexte(db, c); return (c.ids || []).map((id) => (String(id).startsWith('@') ? ((lDe(String(id).slice(1)) || {}).label || id) : localNom(db, id))).join(', '); };
  const n = coches.lignes.length + coches.produits.length + coches.locaux.length + (coches.regles || []).length; const RG = prop.regles || [];
  return (<Sheet wide title="Plan de nettoyage proposé" sub={prop.usage === 'planNettoyageDocs' ? 'D’après vos documents, à vérifier : cochez ce qui entre dans le plan.' : 'Proposé par l’IA, à vérifier : cochez les lignes à ajouter au plan.'} onClose={onClose}
    footer={<><Btn onClick={onRetour} data-plan-ia-retour="">← Documents</Btn><Btn onClick={onClose}>Fermer sans ajouter</Btn><Btn kind="primary" disabled={!n} onClick={onAjouter} data-plan-ia-ajouter="">Ajouter au plan</Btn></>}>
    <div className="space-y-2" data-plan-ia="">
      {!prop.lignes.length ? <Empty>Aucune ligne proposée.</Empty> : prop.lignes.map((x) => { const coche = x.ok && coches.lignes.includes(x.i); const orph = coche && iaNettoyageLigneOrpheline(x, coches.locaux); const sansF = coche && iaNettoyageLigneSansFrequence(x, coches.regles); return (
        <div key={x.i} className={cx('card p-3', !x.ok && 'opacity-60')} data-plan-ia-ligne={x.i}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!x.ok} checked={coche} onChange={(v) => basc('lignes', x.i, v)} label={<b translate="no">{x.spec.libelle || '—'}</b>} />
            {x.spec.actionId ? <Chip tone="info">{lbl(db, 'actionsHygiene', x.spec.actionId) || x.spec.actionId}</Chip> : null}<Chip>{hygLib(HYG_ZONES, x.spec.zone)}</Chip>{x.ok ? null : <Chip tone="bad">{x.msg}</Chip>}
            {x.doublon ? <Chip tone="warn" data-plan-ia-doublon={x.i}>déjà dans le plan : <span translate="no">{x.doublon.libelle}</span></Chip> : null}
            {x.nouveauxProduits.length ? <Chip tone="ok">nouveau produit</Chip> : null}{x.nouveauxLocaux.length ? <Chip tone="ok">nouveau local</Chip> : null}{(x.nouvellesRegles || []).length ? <Chip tone="ok" data-plan-ia-ligne-regle={x.i}>nouvelle règle de fréquence</Chip> : null}</div>
          <div className="mt-1 grid gap-x-4 gap-y-0.5 text-sm" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))' }}>
            <span><span className="text-ink2">Quand : </span><QuandPlan e={x.spec} /></span>{x.spec.cible ? <span><span className="text-ink2">Cible : </span><span>{cibleTxt(x.spec.cible)}</span></span> : null}
            {x.spec.produits.length ? <span><span className="text-ink2">Produits : </span>{x.spec.produits.map((p, k) => <span key={k}>{k ? ' + ' : ''}<span translate="no">{nomProduit(p)}</span>{hasNum(p.conc) ? <span className="num">{` ${hygConcTxt(p.conc, p.concUnite)}`}</span> : null}</span>)}{x.spec.contact ? <span translate="no">{` · ${x.spec.contact}`}</span> : null}</span> : null}
            {x.spec.controle && x.spec.controle !== 'aucun' ? <span><span className="text-ink2">Contrôle : </span>{hygLib(HYG_CONTROLES, x.spec.controle)}{x.spec.attendu ? <span translate="no">{` (${x.spec.attendu})`}</span> : null}</span> : null}
            {x.spec.responsable ? <span><span className="text-ink2">Responsable : </span><span translate="no">{x.spec.responsable}</span></span> : null}
            {x.spec.source ? <span><span className="text-ink2">D’après : </span><span translate="no">{x.spec.source}</span></span> : null}
          </div>
          {x.spec.mode ? <div className="mt-1 text-xs text-ink2" translate="no">{x.spec.mode}</div> : null}
          {(x.avert || []).length ? <ul className="mt-1 text-sm text-warn" data-plan-ia-avert={x.i}>{x.avert.map((m, k) => <li key={k}>⚠ {m}</li>)}</ul> : null}
          {orph ? <p className="mt-1 text-sm text-bad" data-plan-ia-orpheline={x.i}>Ne vise que des locaux non retenus : cochez-les ci-dessous ou décochez la ligne.</p> : null}
          {sansF ? <p className="mt-1 text-sm text-bad" data-plan-ia-sans-frequence={x.i}>Sa fréquence est une règle non retenue : cochez la règle ci-dessous ou décochez la ligne.</p> : null}
        </div>); })}
      {prop.produits.length ? <Sec title={`Produits d’hygiène à créer (${prop.produits.filter((p) => p.ok).length})`}><div className="space-y-2" data-plan-ia-produits="">{prop.produits.map((p) => (
        <div key={p.code} className={cx('card p-3', !p.ok && 'opacity-60')} data-plan-ia-produit={p.code}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!p.ok} checked={p.ok && coches.produits.includes(p.code)} onChange={(v) => basc('produits', p.code, v)} label={<b translate="no">{p.spec.nom}</b>} />
            <Chip>{hygLib(HYG_TYPES, p.spec.type)}</Chip>{p.existantId ? <Chip tone="info">déjà dans vos produits</Chip> : null}{p.msg ? <Chip tone="bad">{p.msg}</Chip> : null}</div>
          <div className="mt-1 text-sm text-ink2" translate="no">{[p.spec.fabricant, hygPlage(p.spec), p.spec.temperature, p.spec.contact].filter(Boolean).join(' · ')}</div>
          {p.source ? <div className="text-xs text-ink2">D’après : <span translate="no">{p.source}</span></div> : null}
          {(p.avert || []).length ? <ul className="mt-1 text-sm text-warn" data-plan-ia-produit-avert={p.code}>{p.avert.map((m, k) => <li key={k}>⚠ {m}</li>)}</ul> : null}
        </div>))}<p className="help">Fiche créée « à vérifier » : joignez-y ensuite la FDS. Un produit non retenu est remplacé, dans les lignes, par son type (détergent alcalin, désinfectant…).</p></div></Sec> : null}
      {prop.locaux.length ? <Sec title={`Locaux et matériel à ajouter (${prop.locaux.filter((l) => l.ok).length})`}><div className="flex flex-wrap gap-3" data-plan-ia-locaux="">{prop.locaux.map((l) => (
        <span key={l.code} className={cx(!l.ok && 'opacity-60')} data-plan-ia-local={l.code}><Check disabled={!l.ok} checked={l.ok && coches.locaux.includes(l.code)} onChange={(v) => basc('locaux', l.code, v)} label={<span translate="no">{l.label}</span>} />{l.existantId ? <Chip tone="info">déjà dans la liste</Chip> : null}</span>))}</div></Sec> : null}
      {RG.length ? <Sec title={`Règles de fréquence à créer (${RG.filter((x) => x.ok).length})`}><div className="space-y-2" data-plan-ia-regles="">{RG.map((x) => (
        <div key={x.code} className={cx('card p-3', !x.ok && !x.existantId && 'opacity-60')} data-plan-ia-regle={x.code}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!x.ok} checked={x.ok && (coches.regles || []).includes(x.code)} onChange={(v) => basc('regles', x.code, v)} label={<b translate="no">{x.spec.nom}</b>} />
            <Chip tone={hygRegleTypo(x.spec) === 'critique' ? 'bad' : 'info'}>{hygLib(HYG_FREQ_TYPOS, hygRegleTypo(x.spec))}</Chip>{x.existantId ? <Chip tone="info">déjà dans vos règles</Chip> : null}{x.msg ? <Chip tone="bad">{x.msg}</Chip> : null}</div>
          <div className="mt-1 text-sm" data-plan-ia-regle-phrase={x.code}>{hygReglePhrase(x.spec, db)}</div>
          {x.source ? <div className="text-xs text-ink2">D’après : <span translate="no">{x.source}</span></div> : null}
        </div>))}<p className="help">Règle créée « à vérifier » dans Plan de nettoyage › Règles de fréquence : modifiable ensuite, partagée par toutes les lignes qui l’utilisent.</p></div></Sec> : null}
      {prop.remarques.length ? <div data-plan-ia-remarques=""><Notice tone="warn" title="Remarques de l’assistant IA"><ul className="list-disc pl-5" translate="no">{prop.remarques.map((r, k) => <li key={k}>{r}</li>)}</ul></Notice></div> : null}
      <p className="help">Vérifiez les produits, les concentrations et les temps de contact avec les fiches techniques et les FDS de vos produits.</p>
    </div>
  </Sheet>);
}
