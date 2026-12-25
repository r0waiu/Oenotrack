/* ============ HYGIÈNE › PLAN DE NETTOYAGE — « 🤖 PROPOSER UN PLAN » AVEC VOS DOCUMENTS (0.67.0-alpha.1, choix validés) ============
   Moteur : 17ag-ia-nettoyage-docs.js (et 17ad pour la proposition générique). Fenêtre en deux temps :
   1. documents : déposés (Word .docx, OpenDocument .odt, PDF texte, texte ; PDF scannés et photos envoyés en images, 8 au plus par envoi)
      ou FT / FDS déjà jointes aux produits d'hygiène, cochées ; consigne facultative ; lus sur l'appareil, jamais gardés ;
      « Proposer sans document » (usage planNettoyage, niveau 0) ou « Proposer d'après vos documents » (usage planNettoyageDocs, niveau 2,
      aperçu et accord à chaque envoi) ;
   2. revue : lignes à cocher (déjà dans le plan → décochées), produits d'hygiène à créer, locaux et matériel à ajouter, remarques de l'IA ;
      « Ajouter au plan » : iaNettoyageDocsAppliquer (tout ou rien), lignes et produits « proposé par l'IA, à vérifier ».
   0.81.0-alpha.1 (audit de l'IA du plan de nettoyage, choix validés, moteur 17ai) : tableurs (.xlsx, .xls, .ods) lus feuille par feuille, PDF
   page par page (en-têtes et pieds répétés retirés), documents découpés en parties envoyées à part après un seul aperçu (3 à la fois,
   progression, parties en échec relancées) ; revue : bilan de la lecture, lignes qui COMPLÈTENT une ligne du plan (champs cochés un par un),
   actions à créer, présentation du document (en-tête, historique, introduction, sections), site, produits au choix, contrôles. */

// document → { genre: texte | docx | odt | pdf | tableur | image | scan, texte?, images?, taches? } ou { erreur }
const ND_TABLEUR_RE = /\.(xlsx|xlsm|xls|ods)$/i;
const ND_PDF_PAGES_MAX = 80;
const ND_FEUILLES_MAX = 20; // 0.86.0-alpha.3 : feuilles d'un tableur lues au plus
// 0.81.0-alpha.1 (N01) : tableur lu feuille par feuille (cellules fusionnées reportées), une tâche par ligne
async function nettoyageTableurLire(f) {
  // 0.86.0-alpha.3 (audit S-M1) : lecture surveillée comme les autres tableurs (pollution de prototype refusée et réparée), au plus ND_FEUILLES_MAX feuilles
  const X = await loadXlsx(); const ab = new Uint8Array(await f.arrayBuffer());
  const wb = await xlsxClasseur(ab, 'array'); const feuilles = gardeSurveiller(() => { return (wb.SheetNames || []).slice(0, ND_FEUILLES_MAX).map((nom) => { const ws = wb.Sheets[nom]; return { nom, lignes: X.utils.sheet_to_json(ws, { header: 1, defval: '', raw: false }), fusions: ws['!merges'] || [] }; }); });
  const r = nettoyageFeuillesTexte(feuilles); return r.texte.replace(/\s/g, '').length > 20 ? { genre: 'tableur', texte: r.texte, taches: r.taches, feuilles: r.feuilles } : { erreur: `« ${f.name} » : aucune donnée lue dans le tableur.` };
}
// 0.81.0-alpha.1 (N02) : PDF texte page par page, en-têtes et pieds de page répétés retirés
async function nettoyagePdfLire(f) {
  return pdfAvecDocument(f, async (doc) => {
    const n = Math.min(doc.numPages, ND_PDF_PAGES_MAX); const pages = [];
    for (let i = 1; i <= n; i += 1) { const pg = await doc.getPage(i); pages.push(fdsTexteDePages([{ n: i, ...(await pdfPageItems(pg)) }]).trim()); }
    const r = nettoyagePagesTexte(pages); if (r.texte.replace(/— page \d+ —/g, '').replace(/\s/g, '').length <= 40) return null;
    return { genre: 'pdf', texte: r.texte, pages: doc.numPages, ...(doc.numPages > n ? { pagesLues: n } : {}) };
  });
}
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
  if (ND_TABLEUR_RE.test(nom)) return nettoyageTableurLire(f);
  const u8 = new Uint8Array(await f.arrayBuffer());
  if (docTypeOctets(u8) === 'pdf') { const r = await nettoyagePdfLire(f); return r || enImages('scan', { pages: place }); }
  const r = await codifDocTexte(u8, nom); return r.ok ? { genre: r.genre, texte: r.texte } : { erreur: r.msg };
}

function PlanNettoyageIa({ onClose }) {
  const { db, act, toast } = useApp(); const ia = useIaUsage(); const verifier = useGarde(); const ref = useRef(null);
  const [docs, setDocs] = useState([]); const [consigne, setConsigne] = useState(''); const [busy, setBusy] = useState(''); const [lecture, setLecture] = useState(false);
  const [prop, setProp] = useState(null); const [coches, setCoches] = useState({ lignes: [], produits: [], locaux: [] }); const [prog, setProg] = useState(null);
  const envoisRef = useRef(null); // 0.81.0-alpha.1 : { envois, valeurs, noms, trace } de la dernière lecture (parties en échec relancées)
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
  const dep = useDepot((fs) => deposer(fs, true), { multiple: true, accept: ND_ACCEPT, refus: 'Joignez un document Word (.docx), OpenDocument (.odt), PDF, un tableur (.xlsx, .xls, .ods), un texte ou une photo.', garde: 'nettoyageDoc' });
  const basculerJoint = async (j, v) => {
    if (!v) { setDocs((D) => D.filter((d) => d.cle !== j.id)); return; }
    let b = null; try { b = await docGet(j.id); } catch (e) { b = null; }
    if (!b) { toast('Fichier introuvable dans ce navigateur (sauvegarde des documents à restaurer ?).', 'bad'); return; }
    await ajouterFichiers([new File([b], j.nom || 'document', { type: j.mime || b.type || '' })], j);
  };
  const lisibles = docs.filter((d) => d.texte || (d.images || []).length);
  const textes = lisibles.filter((d) => d.texte).map((d) => ({ nom: d.nom, texte: d.texte }));
  const parties = useMemo(() => iaNettoyageParties(textes), [docs]); // eslint-disable-line react-hooks/exhaustive-deps
  const revue = (x, trace, usage) => { setProp({ ...x, trace, usage }); setCoches(iaNettoyageCochesDefaut(x)); };
  const generique = async () => {
    if (busy) return; setBusy('generique');
    try { const r = await ia.demander('planNettoyage', iaNettoyagePrompt(iaNettoyageDonnees(db))); if (r) revue(iaNettoyageGeneriqueLire(db, r.valeur), r.trace, 'planNettoyage'); } finally { setBusy(''); }
  };
  // réponses des parties → une proposition (réunie, lue, bilan)
  const lire = (E) => {
    const ok = E.valeurs.filter((v) => v && v.ok); if (!ok.length) { toast('Aucune partie n’a reçu de réponse utilisable : réessayez plus tard.', 'bad'); return; }
    const R = iaNettoyagePartiesReunir(E.valeurs.map((v) => (v && v.ok ? v.valeur : null))); const x = iaNettoyageDocsLire(db, R);
    x.parties = E.envois.length; x.partiesKo = E.valeurs.map((v, k) => (v && v.ok ? null : { k, nom: E.noms[k], erreur: (v && v.erreur) || '' })).filter(Boolean);
    x.taches = R.taches; x.ecartes = ok.reduce((n, v) => n + (v.ecartes || []).length, 0);
    if (!x.lignes.length && !x.produits.length && !x.locaux.length) toast('L’IA n’a rien proposé d’utilisable : joignez le protocole de nettoyage ou précisez la consigne.', 'bad');
    revue(x, ok[0].trace, 'planNettoyageDocs');
  };
  const envoyer = async (E, ks) => {
    setProg({ n: 0, t: ks.length });
    const R = await ia.demanderParties('planNettoyageDocs', ks.map((k) => E.envois[k]), { concurrence: IA_ND_CONCURRENCE, onProgres: (n, t) => setProg({ n, t }), documents: E.docs });
    setProg(null); if (!R) return false; ks.forEach((k, j) => { E.valeurs[k] = R[j]; }); return true;
  };
  const documents = async () => {
    if (busy || !lisibles.length) return;
    if (parties.length > IA_ND_PARTIES_MAX) { toast(`Documents trop longs : ${parties.length} parties pour ${IA_ND_PARTIES_MAX} au plus par envoi. Envoyez-les en plusieurs fois.`, 'bad'); return; }
    setBusy('docs');
    try {
      const img = lisibles.filter((d) => (d.images || []).length);
      const envois = parties.map((pt) => iaNettoyageDocsPrompt(db, { documents: [{ nom: pt.nom, texte: pt.texte }], partie: pt.n > 1 || parties.length > 1 ? pt : null, consigne }));
      const noms = parties.map((pt) => (pt.n > 1 ? `${pt.nom} (${pt.k} / ${pt.n})` : pt.nom));
      if (img.length) { const P = iaNettoyageDocsPrompt(db, { documents: [], images: img.map((d) => ({ nom: d.nom, n: d.images.length })), consigne }); envois.push({ ...P, images: img.flatMap((d) => d.images).slice(0, IA_IMAGES_MAX) }); noms.push(img.map((d) => d.nom).join(', ')); }
      const E = { envois, noms, valeurs: new Array(envois.length).fill(null), docs: [...textes.map((d) => ({ nom: d.nom, taille: d.texte.length })), ...img.map((d) => ({ nom: d.nom, taille: 0 }))] };
      if (!(await envoyer(E, envois.map((_, k) => k)))) return; envoisRef.current = E; lire(E);
    } finally { setBusy(''); setProg(null); }
  };
  const relancer = async () => { // parties en échec seulement (nouvel aperçu, nouvel accord)
    const E = envoisRef.current; if (!E || busy) return; const ks = E.valeurs.map((v, k) => (v && v.ok ? -1 : k)).filter((k) => k >= 0); if (!ks.length) return;
    setBusy('relance'); try { if (await envoyer(E, ks)) lire(E); } finally { setBusy(''); setProg(null); }
  };
  const basc = (k, v, on) => setCoches((C) => (k === 'presentation' ? { ...C, presentation: !!on } : { ...C, [k]: on ? uniq([...(C[k] || []), v]) : (C[k] || []).filter((y) => y !== v) }));
  const bascChamp = (i, cle, on) => setCoches((C) => { const L = (C.champs || {})[i] || []; return { ...C, champs: { ...(C.champs || {}), [i]: on ? uniq([...L, cle]) : L.filter((y) => y !== cle) } }; });
  const ajouter = () => {
    const L = prop.lignes.filter((x) => x.ok && coches.lignes.includes(x.i)).map((x) => (x.complete ? { completer: x.complete.id, champs: (coches.champs || {})[x.i] || [], spec: x.spec } : x.spec)).filter((l) => !l.completer || l.champs.length);
    const P = prop.produits.filter((p) => p.ok && coches.produits.includes(p.code)).map((p) => ({ code: p.code, spec: p.spec }));
    const Lx = prop.locaux.filter((l) => l.ok && coches.locaux.includes(l.code)).map((l) => ({ code: l.code, label: l.label }));
    const RG = (prop.regles || []).filter((x) => x.ok && (coches.regles || []).includes(x.code)).map((x) => ({ code: x.code, spec: x.spec })); // 0.78.0-alpha.1
    const AX = (prop.actions || []).filter((x) => x.ok && (coches.actions || []).includes(x.code)).map((x) => ({ code: x.code, label: x.label })); // 0.81.0-alpha.1
    const PR = coches.presentation && prop.presentation ? prop.presentation : null; const nC = L.filter((l) => l.completer).length; const nN = L.length - nC;
    const msg = `Ajouté au plan, à vérifier : ${nN} ligne(s) nouvelle(s), ${nC} ligne(s) complétée(s), ${P.length} produit(s) d’hygiène, ${Lx.length} local(aux), ${AX.length} action(s), ${RG.length} règle(s) de fréquence${PR ? ' ; présentation du document reprise' : ''}.`;
    const r = act((d) => iaNettoyageDocsAppliquer(d, { lignes: L, produits: P, locaux: Lx, regles: RG, actions: AX, presentation: PR, trace: prop.trace }), msg);
    if (r && r.ok) onClose();
  };
  if (prop) return <PlanNettoyageRevue prop={prop} coches={coches} basc={basc} bascChamp={bascChamp} busy={busy} prog={prog} onRelancer={relancer} onRetour={() => setProp(null)} onClose={onClose} onAjouter={ajouter} />;
  return (<Sheet wide title="Proposer un plan de nettoyage" sub="L’assistant IA propose, vous cochez ce qui entre dans le plan." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="grid min-w-0 gap-3" data-plan-ia-saisie="">
      <Aide id="plan-nettoyage-docs" resume="Joignez vos protocoles, plans de nettoyage (même en tableur), fiches techniques, FDS : l’IA en reprend tout le contenu.">
        <p>Les documents sont lus sur cet appareil, montrés avant l’envoi et jamais gardés. Un long document part en plusieurs parties, lues chacune en entier. Les PDF scannés et les photos partent en images (8 au plus par envoi). Rien n’est ajouté au plan sans votre relecture : les lignes, produits, locaux et actions proposés se cochent un par un ; une ligne qui précise une ligne de votre plan la complète, champ par champ.</p>
      </Aide>
      <div {...dep.props} className={cx('codif-depot grid gap-2 rounded-xl border border-dashed border-line p-3', dep.sur && 'sur')} data-plan-ia-docs="">
        <div className="flex flex-wrap items-center gap-2"><span className="text-sm">📎 Protocoles et plans de nettoyage (Word, PDF, tableur), fiches techniques, FDS : glissez-les ici ou</span><Btn size="sm" onClick={() => ref.current && ref.current.click()}>Choisir des fichiers…</Btn>
          <input ref={ref} type="file" multiple accept={ND_ACCEPT} hidden onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) deposer(fs); }} aria-label="Documents pour le plan de nettoyage" data-plan-ia-fichier="" />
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
      {prog ? <NdProgres prog={prog} /> : null}
      <p className="help" data-plan-ia-condition="">{lisibles.length ? (parties.length > 1 ? `${lisibles.length} document(s) prêt(s), envoyés en ${parties.length + (lisibles.some((d) => (d.images || []).length) ? 1 : 0)} parties : ce qui part vous est montré avant l’envoi.` : `${lisibles.length} document(s) prêt(s) : ce qui part vous est montré avant l’envoi.`) : 'Sans document, la proposition reste générique (types de contenants et d’équipements, noms de vos produits).'}</p>
    </div>
  </Sheet>);
}
const ND_ACCEPT = '.docx,.odt,.pdf,.txt,.md,.csv,.xlsx,.xls,.ods,image/*,application/pdf,text/*';
const NdProgres = ({ prog }) => <p className="help" role="status" data-plan-ia-progres={`${prog.n}/${prog.t}`}><Sablier />{prog.t > 1 ? `Lecture par l’IA : ${prog.n} partie(s) sur ${prog.t}…` : 'Lecture par l’IA…'}</p>;
const DocNettoyageEtat = ({ d }) => (d.erreur ? <span className="text-bad">{d.erreur}</span> : d.texte ? <span className="text-ink2">{d.genre === 'tableur' ? `${d.feuilles} feuille(s) · ${d.taches} ligne(s) lues` : d.genre === 'pdf' && d.pages ? (d.pagesLues ? `${d.pages} page(s) · ${fmt(d.texte.length)} caractères lus (${d.pagesLues} premières pages)` : `${d.pages} page(s) · ${fmt(d.texte.length)} caractères lus`) : `${fmt(d.texte.length)} caractères lus`}</span> : <span className="text-ink2">{`${(d.images || []).length} image(s), envoyée(s) à l’IA`}{d.omises ? <span className="text-warn" data-plan-ia-doc-omises="">{` · ${iaImagesOmisesTexte([{ nom: d.nom, ...d.omises }])}`}</span> : null}</span>);
function DocNettoyageLigne({ d, onRetirer }) {
  return (<li className="flex flex-wrap items-center gap-2 text-sm" data-plan-ia-doc={d.erreur ? 'refuse' : d.texte ? 'ok' : 'image'}>
    <span>{d.erreur ? '⚠' : d.genre === 'tableur' ? '📊' : d.texte ? '📄' : '🖼'}</span><b translate="no">{d.nom}</b><DocNettoyageEtat d={d} />
    <button type="button" className="linkish ml-auto" onClick={onRetirer} aria-label={`Retirer ${d.nom}`}>✕</button></li>);
}

// revue de la proposition : bilan, lignes (nouvelles ou qui complètent une ligne du plan), produits à créer, locaux et actions à ajouter,
// règles de fréquence, présentation du document, remarques
function PlanNettoyageRevue({ prop, coches, basc, bascChamp, busy, prog, onRelancer, onRetour, onClose, onAjouter }) {
  const { db } = useApp();
  const pDe = (code) => prop.produits.find((p) => p.code === code); const lDe = (code) => prop.locaux.find((l) => l.code === code); const aDe = (code) => (prop.actions || []).find((x) => x.code === code);
  const nomId = (id) => { const c = String(id || ''); if (c.startsWith('@')) { const x = pDe(c.slice(1)); return x ? x.spec.nom : c; } return hygNom(db, c); };
  const nomProduit = (p) => (p.produitId ? [nomId(p.produitId), ...(p.choix || []).map(nomId)].join(' ou ') : hygLib(HYG_TYPES, p.type));
  const concTxt = (p) => (p.concUnite === 'pur' ? 'pur' : hasNum(p.conc) ? `${hygNb(p.conc)}${p.concMax != null ? ` à ${hygNb(p.concMax)}` : ''} ${p.concUnite || '%'}` : '');
  const cibleTxt = (c) => { if (!c) return ''; if (c.type !== 'locaux') return hygCibleTexte(db, c); return (c.ids || []).map((id) => (String(id).startsWith('@') ? ((lDe(String(id).slice(1)) || {}).label || id) : localNom(db, id))).join(', '); };
  const actionTxt = (id) => (String(id || '').startsWith('@') ? ((aDe(id.slice(1)) || {}).label || id) : lbl(db, 'actionsHygiene', id) || id);
  const siteTxt = (id) => ((db.sites || []).find((x) => x.id === id) || {}).nom || id;
  const B = iaNettoyageBilan(prop); const RG = prop.regles || []; const AX = prop.actions || []; const PR = prop.presentation;
  const n = coches.lignes.length + coches.produits.length + coches.locaux.length + (coches.regles || []).length + (coches.actions || []).length + (coches.presentation && PR ? 1 : 0);
  return (<Sheet wide title="Plan de nettoyage proposé" sub={prop.usage === 'planNettoyageDocs' ? 'D’après vos documents, à vérifier : cochez ce qui entre dans le plan.' : 'Proposé par l’IA, à vérifier : cochez les lignes à ajouter au plan.'} onClose={onClose}
    footer={<><Btn onClick={onRetour} data-plan-ia-retour="">← Documents</Btn><Btn onClick={onClose}>Fermer sans ajouter</Btn><Btn kind="primary" disabled={!n || !!busy} onClick={onAjouter} data-plan-ia-ajouter="">Ajouter au plan</Btn></>}>
    <div className="space-y-2" data-plan-ia="">
      {prop.usage === 'planNettoyageDocs' ? <div className="card p-3 text-sm" data-plan-ia-bilan="">
        <div className="flex flex-wrap gap-x-4 gap-y-1">
          {B.parties > 1 ? <span>{`${B.parties} parties lues`}</span> : null}{B.taches ? <span data-plan-ia-taches={B.taches}>{`${B.taches} tâche(s) relevée(s) dans les documents`}</span> : null}
          <span data-plan-ia-nb-lignes={B.lignes}>{`${B.lignes} ligne(s) proposée(s)`}</span><span>{`${B.nouvelles} nouvelle(s)`}</span>{B.completer ? <span data-plan-ia-nb-completer={B.completer}>{`${B.completer} qui complètent votre plan`}</span> : null}
          {B.identiques ? <span>{`${B.identiques} déjà dans le plan`}</span> : null}{B.refusees ? <span className="text-bad">{`${B.refusees} refusée(s)`}</span> : null}</div>
        {B.partiesKo.length ? <div className="mt-1.5 flex flex-wrap items-center gap-2 text-bad" data-plan-ia-parties-ko={B.partiesKo.length}>
          <span>{`${B.partiesKo.length} partie(s) sans réponse : ${B.partiesKo.map((x) => x.nom).join(' ; ')}`}</span>
          <Btn size="sm" disabled={!!busy} onClick={onRelancer} data-plan-ia-relancer="">{busy === 'relance' ? <Sablier taille={16} /> : '↻ '}Relancer ces parties</Btn></div> : null}
        {prog ? <NdProgres prog={prog} /> : null}
      </div> : null}
      {!prop.lignes.length ? <Empty>Aucune ligne proposée.</Empty> : prop.lignes.map((x) => { const coche = x.ok && coches.lignes.includes(x.i); const orph = coche && !x.complete && iaNettoyageLigneOrpheline(x, coches.locaux); const sansF = coche && !x.complete && iaNettoyageLigneSansFrequence(x, coches.regles);
        const sansA = coche && !x.complete && String(x.spec.actionId || '').startsWith('@') && !(coches.actions || []).includes(x.spec.actionId.slice(1)); const CH = (coches.champs || {})[x.i] || []; return (
        <div key={x.i} className={cx('card p-3', !x.ok && 'estompe')} data-plan-ia-ligne={x.i}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!x.ok || !!x.doublon} checked={coche} onChange={(v) => basc('lignes', x.i, v)} label={<b translate="no">{x.spec.libelle || '—'}</b>} />
            {x.spec.actionId ? <Chip tone="info">{actionTxt(x.spec.actionId)}</Chip> : null}<Chip>{hygLib(HYG_ZONES, x.spec.zone)}</Chip>{x.spec.siteId ? <Chip data-plan-ia-site={x.i}><span translate="no">{siteTxt(x.spec.siteId)}</span></Chip> : null}{x.ok ? null : <Chip tone="bad">{x.msg}</Chip>}
            {x.doublon ? <Chip tone="warn" data-plan-ia-doublon={x.i}>déjà dans le plan : <span translate="no">{x.doublon.libelle}</span></Chip> : null}
            {x.complete ? <Chip tone="info" data-plan-ia-complete={x.i}>complète : <span translate="no">{x.complete.libelle}</span></Chip> : null}
            {x.nouveauxProduits.length ? <Chip tone="ok">nouveau produit</Chip> : null}{x.nouveauxLocaux.length ? <Chip tone="ok">nouveau local</Chip> : null}{(x.nouvellesRegles || []).length ? <Chip tone="ok" data-plan-ia-ligne-regle={x.i}>nouvelle règle de fréquence</Chip> : null}{(x.nouvellesActions || []).length ? <Chip tone="ok" data-plan-ia-ligne-action={x.i}>nouvelle action</Chip> : null}</div>
          {x.complete ? <div className="mt-1.5 grid gap-1" data-plan-ia-champs={x.i}>
            <div className="help">Champs à reprendre dans la ligne de votre plan (les autres restent tels quels) :</div>
            {x.complete.champs.map((c) => <div key={c.cle} className="grid gap-x-3 text-sm" style={{ gridTemplateColumns: 'minmax(150px,auto) 1fr' }} data-plan-ia-champ={`${x.i}:${c.cle}`}>
              <Check disabled={!coche} checked={coche && CH.includes(c.cle)} onChange={(v) => bascChamp(x.i, c.cle, v)} label={c.libelle} />
              <span><span className="text-ink2" translate="no">{c.avant || '—'}</span>{' → '}<b translate="no">{c.apres}</b></span></div>)}
          </div> : <>
          <div className="mt-1 grid gap-x-4 gap-y-0.5 text-sm" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))' }}>
            <span><span className="text-ink2">Quand : </span><QuandPlan e={x.spec} /></span>{x.spec.cible ? <span><span className="text-ink2">Cible : </span><span>{cibleTxt(x.spec.cible)}</span></span> : null}
            {x.spec.produits.length ? <span data-plan-ia-produits-ligne={x.i}><span className="text-ink2">Produits : </span>{x.spec.produits.map((p, k) => <span key={k}>{k ? ' + ' : ''}<span translate="no">{nomProduit(p)}</span>{concTxt(p) ? <span className="num">{` ${concTxt(p)}`}</span> : null}</span>)}{x.spec.contact ? <span translate="no">{` · ${x.spec.contact}`}</span> : null}</span> : null}
            {hygControlesTexte(x.spec) && x.spec.controle !== 'aucun' ? <span><span className="text-ink2">Contrôle : </span>{hygControlesTexte(x.spec)}{x.spec.attendu ? <span translate="no">{` (${x.spec.attendu})`}</span> : null}</span> : null}
            {x.spec.temperature ? <span><span className="text-ink2">Eau : </span><span translate="no">{x.spec.temperature}</span></span> : null}{x.spec.epi ? <span><span className="text-ink2">Protections : </span><span translate="no">{x.spec.epi}</span></span> : null}
            {x.spec.responsable ? <span><span className="text-ink2">Responsable : </span><span translate="no">{x.spec.responsable}</span></span> : null}{x.spec.enregistrement ? <span><span className="text-ink2">Enregistrement : </span><span translate="no">{x.spec.enregistrement}</span></span> : null}
            {x.spec.source ? <span><span className="text-ink2">D’après : </span><span translate="no">{x.spec.source}</span></span> : null}
          </div>
          {x.spec.mode ? <div className="mt-1 whitespace-pre-line text-xs text-ink2" translate="no">{x.spec.mode}</div> : null}
          {(x.spec.encadres || []).length ? <div className="mt-1 text-xs" data-plan-ia-encadres={x.i}>{x.spec.encadres.map((y, k) => <div key={k}><b>{planEncadreTitre(y)}</b>{' : '}<span translate="no">{y.texte}</span></div>)}</div> : null}</>}
          {(x.avert || []).length ? <ul className="mt-1 text-sm text-warn" data-plan-ia-avert={x.i}>{x.avert.map((m, k) => <li key={k}>⚠ {m}</li>)}</ul> : null}
          {orph ? <p className="mt-1 text-sm text-bad" data-plan-ia-orpheline={x.i}>Ne vise que des locaux non retenus : cochez-les ci-dessous ou décochez la ligne.</p> : null}
          {sansF ? <p className="mt-1 text-sm text-bad" data-plan-ia-sans-frequence={x.i}>Sa fréquence est une règle non retenue : cochez la règle ci-dessous ou décochez la ligne.</p> : null}
          {sansA ? <p className="mt-1 text-sm text-bad" data-plan-ia-sans-action={x.i}>Son action n’est pas retenue : cochez-la ci-dessous ou décochez la ligne.</p> : null}
        </div>); })}
      {prop.produits.length ? <Sec title={`Produits d’hygiène à créer (${prop.produits.filter((p) => p.ok).length})`}><div className="space-y-2" data-plan-ia-produits="">{prop.produits.map((p) => (
        <div key={p.code} className={cx('card p-3', !p.ok && 'estompe')} data-plan-ia-produit={p.code}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!p.ok} checked={p.ok && coches.produits.includes(p.code)} onChange={(v) => basc('produits', p.code, v)} label={<b translate="no">{p.spec.nom}</b>} />
            <Chip>{hygLib(HYG_TYPES, p.spec.type)}</Chip>{p.existantId ? <Chip tone="info">déjà dans vos produits</Chip> : null}{p.msg ? <Chip tone="bad">{p.msg}</Chip> : null}</div>
          <div className="mt-1 text-sm text-ink2" translate="no">{[p.spec.fabricant, p.spec.composition, hygPlage(p.spec), p.spec.temperature, p.spec.contact, p.spec.couleur].filter(Boolean).join(' · ')}</div>
          {(p.spec.revendications || []).length || p.spec.ftDate || p.spec.fdsDate ? <div className="text-xs text-ink2" data-plan-ia-produit-fiche={p.code}>{[(p.spec.revendications || []).length ? 'utilisable en bio' : '', p.spec.ftDate ? `FT du ${fmtDate(p.spec.ftDate)}` : '', p.spec.fdsDate ? `FDS du ${fmtDate(p.spec.fdsDate)}` : ''].filter(Boolean).join(' · ')}</div> : null}
          {p.source ? <div className="text-xs text-ink2">D’après : <span translate="no">{p.source}</span></div> : null}
          {(p.avert || []).length ? <ul className="mt-1 text-sm text-warn" data-plan-ia-produit-avert={p.code}>{p.avert.map((m, k) => <li key={k}>⚠ {m}</li>)}</ul> : null}
        </div>))}<p className="help">Fiche créée « à vérifier » : joignez-y ensuite la FDS. Un produit non retenu est remplacé, dans les lignes, par un produit au choix retenu ou par son type (détergent alcalin, désinfectant…).</p></div></Sec> : null}
      {prop.locaux.length ? <Sec title={`Pièces et éléments à ajouter (${prop.locaux.filter((l) => l.ok).length})`}><div className="flex flex-wrap gap-3" data-plan-ia-locaux="">{prop.locaux.map((l) => (
        <span key={l.code} className={cx(!l.ok && 'estompe')} data-plan-ia-local={l.code}><Check disabled={!l.ok} checked={l.ok && coches.locaux.includes(l.code)} onChange={(v) => basc('locaux', l.code, v)} label={<span translate="no">{l.label}</span>} />{l.existantId ? <Chip tone="info">déjà dans la liste</Chip> : null}{l.auto ? <Chip title="Aucun équipement de cette catégorie dans la cave">matériel non enregistré</Chip> : null}</span>))}</div></Sec> : null}
      {AX.length ? <Sec title={`Actions d’hygiène à ajouter (${AX.filter((x) => x.ok).length})`}><div className="flex flex-wrap gap-3" data-plan-ia-actions="">{AX.map((x) => (
        <span key={x.code} className={cx(!x.ok && 'estompe')} data-plan-ia-action={x.code}><Check disabled={!x.ok} checked={x.ok && (coches.actions || []).includes(x.code)} onChange={(v) => basc('actions', x.code, v)} label={<span translate="no">{x.label}</span>} />{x.existantId ? <Chip tone="info">déjà dans la liste</Chip> : null}{x.msg ? <Chip tone="bad">{x.msg}</Chip> : null}</span>))}</div></Sec> : null}
      {RG.length ? <Sec title={`Règles de fréquence à créer (${RG.filter((x) => x.ok).length})`}><div className="space-y-2" data-plan-ia-regles="">{RG.map((x) => (
        <div key={x.code} className={cx('card p-3', !x.ok && !x.existantId && 'estompe')} data-plan-ia-regle={x.code}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!x.ok} checked={x.ok && (coches.regles || []).includes(x.code)} onChange={(v) => basc('regles', x.code, v)} label={<b translate="no">{x.spec.nom}</b>} />
            <Chip tone={hygRegleTypo(x.spec) === 'critique' ? 'bad' : 'info'}>{hygLib(HYG_FREQ_TYPOS, hygRegleTypo(x.spec))}</Chip>{x.existantId ? <Chip tone="info">déjà dans vos règles</Chip> : null}{x.msg ? <Chip tone="bad">{x.msg}</Chip> : null}</div>
          <div className="mt-1 text-sm" data-plan-ia-regle-phrase={x.code}>{hygReglePhrase(x.spec, db)}</div>
          {x.source ? <div className="text-xs text-ink2">D’après : <span translate="no">{x.source}</span></div> : null}
        </div>))}<p className="help">Règle créée « à vérifier » dans Plan de nettoyage › Règles de fréquence : modifiable ensuite, partagée par toutes les lignes qui l’utilisent.</p></div></Sec> : null}
      {PR ? <Sec title="Présentation du document"><div className="card p-3 text-sm" data-plan-ia-presentation="">
        <span data-plan-ia-presentation-coche=""><Check checked={!!coches.presentation} onChange={(v) => basc('presentation', true, v)} label="Reprendre dans le modèle d’impression du plan" /></span>
        <div className="mt-1 grid gap-0.5 text-ink2" translate="no">
          {PR.entete ? <span>{[PR.entete.code, PR.entete.version && `version ${PR.entete.version}`, PR.entete.application && fmtDate(PR.entete.application), PR.entete.redacteur, PR.entete.approbateur].filter(Boolean).join(' · ')}</span> : null}
          {(PR.historique || []).length ? <span>{`Historique : ${PR.historique.length} version(s)`}</span> : null}
          {(PR.introduction && PR.introduction.lignes.length) ? <span>{`Introduction : ${PR.introduction.lignes.map((l) => l.intitule).filter(Boolean).join(', ') || PR.introduction.lignes.length}`}</span> : null}
          {Object.keys(PR.sections || {}).length ? <span>{`Sections : ${Object.entries(PR.sections).map(([z, t]) => `${hygLib(HYG_ZONES, z)} → ${t}`).join(' ; ')}`}</span> : null}
        </div></div></Sec> : null}
      {prop.remarques.length ? <div data-plan-ia-remarques=""><Notice tone="warn" title="Remarques de l’assistant IA"><ul className="list-disc pl-5" translate="no">{prop.remarques.map((r, k) => <li key={k}>{r}</li>)}</ul></Notice></div> : null}
      <p className="help">Vérifiez les produits, les concentrations et les temps de contact avec les fiches techniques et les FDS de vos produits.</p>
    </div>
  </Sheet>);
}
