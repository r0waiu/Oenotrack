/* ============ PLAN ET PRODUITS DE MAINTENANCE DEPUIS VOS DOCUMENTS (0.161.0-alpha.1) ============
   Moteur : 17aj-ia-maintenance-docs.js ; lecture des fichiers : nettoyageDocLire (66g, sur l'appareil, gardés seulement si on les joint au matériel, 0.182) ; envoi par parties.
   - MaintPlanIa : documents (plan, carnet, notices…) ou proposition sans document → relecture MaintPlanRevue : lignes (nouvelles ou qui
     complètent une ligne, champ par champ), matériel et produits à créer, interventions passées — PROPOSÉES SEULEMENT, décochées ;
   - MaintProduitsImport : une liste (tableur, facture, photo) → produits à cocher. */

// documents déposés, consigne, envoi par parties et parties relancées ; construire(o) = prompt d'une partie
function useDocsIa({ usage, construire, lire }) {
  const { toast } = useApp(); const ia = useIaUsage(); const verifier = useGarde(); const [docs, setDocs] = useState([]); const [busy, setBusy] = useState(''); const [lecture, setLecture] = useState(false); const [prog, setProg] = useState(null); const E0 = useRef(null);
  const ajouter = async (fs) => {
    setLecture(true); try { let D = docs.slice(); for (const f of fs) { let r; try { r = await nettoyageDocLire(f, IA_IMAGES_MAX - D.reduce((s, d) => s + (d.images || []).length, 0)); } catch (e) { r = { erreur: (e && e.message) || `« ${f.name} » n’a pas pu être lu.` }; } D = [...D, { cle: `${f.name}|${f.size}|${D.length}|${Date.now()}`, nom: f.name, fichier: f, ...r }]; } setDocs(D); } finally { setLecture(false); }
  };
  const deposer = async (fs, verifies) => { const ok = verifies ? fs : await verifier(fs, 'maintenanceDoc'); if (ok.length) await ajouter(ok); };
  const dep = useDepot((fs) => deposer(fs, true), { multiple: true, accept: ND_ACCEPT, refus: 'Joignez un document Word (.docx), OpenDocument (.odt), PDF, un tableur (.xlsx, .xls, .ods), un texte ou une photo.', garde: 'maintenanceDoc' });
  const lisibles = docs.filter((d) => d.texte || (d.images || []).length); const textes = lisibles.filter((d) => d.texte).map((d) => ({ nom: d.nom, texte: d.texte })); const parties = useMemo(() => iaNettoyageParties(textes), [docs]); // eslint-disable-line react-hooks/exhaustive-deps
  const conclure = (E) => {
    const ok = E.valeurs.filter((v) => v && v.ok); if (!ok.length) { toast('Aucune partie n’a reçu de réponse utilisable : réessayez plus tard.', 'bad'); return; }
    const x = lire(iaMdReunir(E.valeurs.map((v) => (v && v.ok ? v.valeur : null)))); x.parties = E.envois.length; x.partiesKo = E.noms.filter((_, k) => !(E.valeurs[k] && E.valeurs[k].ok)); x.trace = ok[0].trace; E0.fin(x);
  };
  const partir = async (E, ks) => {
    setProg({ n: 0, t: ks.length }); const R = await ia.demanderParties(usage, ks.map((k) => E.envois[k]), { concurrence: IA_ND_CONCURRENCE, onProgres: (n, t) => setProg({ n, t }), documents: E.docs }); setProg(null);
    if (!R) return; ks.forEach((k, j) => { E.valeurs[k] = R[j]; }); E0.current = E; conclure(E);
  };
  const envoyer = async (consigne, fin) => {
    if (busy || !lisibles.length) return; E0.fin = fin; if (parties.length > IA_ND_PARTIES_MAX) { toast(`Documents trop longs : ${parties.length} parties pour ${IA_ND_PARTIES_MAX} au plus par envoi. Envoyez-les en plusieurs fois.`, 'bad'); return; }
    setBusy('docs');
    try {
      const img = lisibles.filter((d) => (d.images || []).length); const envois = parties.map((pt) => construire({ documents: [{ nom: pt.nom, texte: pt.texte }], partie: parties.length > 1 ? pt : null, consigne })); const noms = parties.map((pt) => (pt.n > 1 ? `${pt.nom} (${pt.k} / ${pt.n})` : pt.nom));
      if (img.length) { envois.push({ ...construire({ documents: [], images: img.map((d) => ({ nom: d.nom, n: d.images.length })), consigne }), images: img.flatMap((d) => d.images).slice(0, IA_IMAGES_MAX) }); noms.push(img.map((d) => d.nom).join(', ')); }
      await partir({ envois, noms, valeurs: new Array(envois.length).fill(null), docs: [...textes.map((d) => ({ nom: d.nom, taille: d.texte.length })), ...img.map((d) => ({ nom: d.nom, taille: 0 }))] }, envois.map((_, k) => k));
    } finally { setBusy(''); setProg(null); }
  };
  const relancer = async () => { const E = E0.current; if (!E || busy) return; const ks = E.valeurs.map((v, k) => (v && v.ok ? -1 : k)).filter((k) => k >= 0); if (!ks.length) return; setBusy('relance'); try { await partir(E, ks); } finally { setBusy(''); setProg(null); } };
  return { docs, setDocs, dep, deposer, lecture, busy, setBusy, prog, lisibles, envoyer, relancer, ia };
}
function DocsIaZone({ D, texte, nom }) {
  const ref = useRef(null);
  return (<div {...D.dep.props} className={cx('codif-depot grid gap-2 rounded-xl border border-dashed border-line p-3', D.dep.sur && 'sur')} data-maint-ia-docs="">
    <div className="flex flex-wrap items-center gap-2"><span className="text-sm">{texte}</span><Btn size="sm" onClick={() => ref.current && ref.current.click()}>Choisir des fichiers…</Btn>
      <input ref={ref} type="file" multiple accept={ND_ACCEPT} hidden onChange={(e) => { const fs = [...(e.target.files || [])]; e.target.value = ''; if (fs.length) D.deposer(fs); }} aria-label={nom} data-maint-ia-fichier="" />{D.lecture ? <span className="help"><Sablier />Lecture…</span> : null}</div>
    {D.docs.length ? <ul className="grid gap-1">{D.docs.map((d) => <DocNettoyageLigne key={d.cle} d={d} onRetirer={() => D.setDocs(D.docs.filter((x) => x.cle !== d.cle))} />)}</ul> : null}
  </div>);
}
const MaintIaBilan = ({ prop, D, children }) => ((prop.parties || 0) > 1 || (prop.partiesKo || []).length || prop.taches || children ? <div className="card p-3 text-sm" data-maint-ia-bilan="">
  <div className="flex flex-wrap gap-x-4 gap-y-1">{prop.parties > 1 ? <span>{`${prop.parties} parties lues`}</span> : null}{children}</div>
  {(prop.partiesKo || []).length ? <div className="mt-1.5 flex flex-wrap items-center gap-2 text-bad" data-maint-ia-parties-ko={prop.partiesKo.length}><span>{`${prop.partiesKo.length} partie(s) sans réponse : ${prop.partiesKo.join(' ; ')}`}</span><Btn size="sm" disabled={!!D.busy} onClick={D.relancer} data-maint-ia-relancer="">{D.busy === 'relance' ? <Sablier taille={16} /> : '↻ '}Relancer ces parties</Btn></div> : null}
  {D.prog ? <NdProgres prog={D.prog} /> : null}</div> : null);
const MaintIaRemarques = ({ L }) => (L.length ? <div data-maint-ia-remarques=""><Notice tone="warn" title="Remarques de l’assistant IA"><ul className="list-disc pl-5" translate="no">{L.map((r, k) => <li key={k}>{r}</li>)}</ul></Notice></div> : null);
const MaintIaAvert = ({ L }) => ((L || []).length ? <ul className="mt-1 text-sm text-warn" data-maint-ia-avert={L.length}>{L.map((m, k) => <li key={k}>⚠ <span>{m}</span></li>)}</ul> : null);
const MaintIaSource = ({ s }) => (s ? <div className="text-xs text-ink2"><span>D’après : </span><span translate="no">{s}</span></div> : null);
// produits à créer (communs au plan et à la liste)
function MaintIaProduits({ L, coches, basc }) {
  return <div className="space-y-2" data-maint-ia-produits={L.length}>{L.map((p) => (<div key={p.code} className={cx('card p-3', !p.ok && 'estompe')} data-maint-ia-produit={p.code}>
    <div className="flex flex-wrap items-center gap-2"><Check disabled={!p.ok} checked={p.ok && coches.includes(p.code)} onChange={(v) => basc(p.code, v)} label={<b translate="no">{p.spec.nom}</b>} />{p.spec.nature ? <Chip>{hygLib(PMAINT_NATURES, p.spec.nature)}</Chip> : null}{p.spec.classeAlim ? <Chip tone={maintClasseContact(p.spec.classeAlim) === 'oui' ? 'ok' : 'bad'}>{hygLib(PMAINT_CLASSES, p.spec.classeAlim)}</Chip> : null}{p.existantId ? <Chip tone="info">déjà dans vos produits</Chip> : null}{p.msg ? <Chip tone="bad">{p.msg}</Chip> : null}</div>
    <div className="mt-1 text-sm text-ink2" translate="no">{[p.spec.fabricant, p.spec.fournisseur, p.spec.reference, p.spec.conditionnement, p.spec.usage].filter(Boolean).join(' · ')}</div><MaintIaSource s={p.source} /><MaintIaAvert L={p.avert} /></div>))}</div>;
}

/* ---------- plan de maintenance ---------- */
function MaintPlanIa({ onClose }) {
  const { db, act, uid, toast } = useApp(); const [consigne, setConsigne] = useState(''); const [prop, setProp] = useState(null); const [coches, setCoches] = useState(iaMdCochesDefaut(null));
  const D = useDocsIa({ usage: 'maintenanceDocs', construire: (o) => iaMdPrompt(db, o), lire: (v) => iaMdLire(db, v) });
  const revue = (x, usage) => { setProp({ ...x, usage }); setCoches(iaMdCochesDefaut(x)); };
  const generique = async () => { if (D.busy) return; D.setBusy('generique'); try { const r = await D.ia.demander('maintenancePlan', iaMdGeneriquePrompt(db)); if (r) { const x = iaMdLire(db, { ...r.valeur, interventions: [] }); x.trace = r.trace; revue(x, 'maintenancePlan'); } } finally { D.setBusy(''); } };
  const basc = (k, v, on) => setCoches((C) => ({ ...C, [k]: on ? uniq([...(C[k] || []), v]) : (C[k] || []).filter((y) => y !== v) })); const bascChamp = (i, cle, on) => setCoches((C) => { const L = (C.champs || {})[i] || []; return { ...C, champs: { ...(C.champs || {}), [i]: on ? uniq([...L, cle]) : L.filter((y) => y !== cle) } }; });
  const [joints, setJoints] = useState({}); // 0.182.0-alpha.1 : document lu → matériel à qui le joindre
  const ajouter = async () => {
    const documents = []; try { for (const x of D.docs.filter((y) => joints[y.cle] && y.fichier)) documents.push({ materiel: joints[x.cle], piece: await pieceEnAttente(x.fichier, iaMdDocCat(x.nom)) }); } catch (e) { toast(e && e.message ? e.message : 'Document non enregistré.', 'bad'); return; }
    const pris = (k, f) => prop[k].filter((x) => x.ok && (coches[k] || []).includes(f ? x[f] : x.i)); const L = pris('lignes').map((x) => ({ i: x.i, spec: x.spec, ...(x.complete ? { completer: x.complete.id, champs: (coches.champs || {})[x.i] || [] } : {}) })).filter((x) => !x.completer || x.champs.length);
    const o = { lignes: L, materiels: pris('materiels', 'code').map((x) => ({ code: x.code, spec: x.spec, source: x.source })), produits: pris('produits', 'code').map((x) => ({ code: x.code, spec: x.spec, source: x.source })), interventions: pris('interventions').map((x) => ({ spec: x.spec })), trace: prop.trace, documents,
      identiques: Object.fromEntries(prop.lignes.filter((x) => x.identique || x.complete).map((x) => [x.i, (x.identique || x.complete).id])), nomsMateriels: Object.fromEntries(prop.materiels.map((x) => [`@${x.code}`, x.spec.label])) };
    const nC = L.filter((x) => x.completer).length; const r = act((d) => iaMdAppliquer(d, o, uid), `Ajouté : ${L.length - nC} ligne(s) nouvelle(s), ${nC} ligne(s) complétée(s), ${o.materiels.length} matériel(s), ${o.produits.length} produit(s), ${o.interventions.length} intervention(s) passée(s).`); if (r && r.ok) onClose(); else documents.forEach((x) => docDel(x.piece.id).catch(() => { /* déjà absent */ }));
  };
  if (prop) return <MaintPlanRevue prop={prop} coches={coches} basc={basc} bascChamp={bascChamp} tout={(k, L) => setCoches((C) => ({ ...C, [k]: L }))} D={D} onRetour={() => setProp(null)} onClose={onClose} onAjouter={ajouter} joints={joints} setJoints={setJoints} />;
  return (<Sheet wide title="Importer ou proposer un plan de maintenance" sub="L’assistant IA lit vos documents ; vous cochez ce qui entre dans Œnotrack." onClose={onClose} footer={<Btn onClick={onClose}>Fermer</Btn>}>
    <div className="grid min-w-0 gap-3" data-maint-ia-saisie="">
      <Aide id="plan-maintenance-docs" resume="Joignez votre plan d’entretien (même en tableur), un carnet, des notices ou des rapports : l’IA en reprend les échéances, le matériel, les produits et les interventions passées.">
        <p>Les documents sont lus sur cet appareil, montrés avant l’envoi ; aucun n’est gardé, sauf ceux que vous choisissez ensuite de joindre à la fiche d’un matériel. Rien n’est ajouté sans votre relecture : chaque ligne, matériel, produit et intervention se coche un par un. Les interventions passées sont seulement proposées : aucune n’est cochée au départ. Une ligne qui précise une ligne de votre plan la complète, champ par champ.</p></Aide>
      <DocsIaZone D={D} texte="📎 Plan ou carnet d’entretien, notices, contrats, rapports (Word, PDF, tableur, photo) : glissez-les ici ou" nom="Documents pour le plan de maintenance" />
      <Field label="Consigne (facultative)" help="Ex. « Pressoirs et pompes seulement » ou « ne pas reprendre l’historique avant 2024 »."><TA value={consigne} onChange={setConsigne} rows={2} aria-label="Consigne pour l’assistant IA" data-maint-ia-consigne="" /></Field>
      <div className="flex flex-wrap items-start gap-2"><IaBouton usage="maintenanceDocs" explique busy={D.busy === 'docs'} disabled={!D.lisibles.length || D.lecture || !!D.busy} onClick={() => D.envoyer(consigne, (x) => revue(x, 'maintenanceDocs'))}>Lire vos documents</IaBouton><IaBouton usage="maintenancePlan" busy={D.busy === 'generique'} disabled={D.lecture || !!D.busy} onClick={generique}>Proposer sans document</IaBouton></div>
      {D.prog ? <NdProgres prog={D.prog} /> : null}
      <p className="help">Sans document, l’IA propose un plan usuel d’après les noms et les catégories de votre matériel, à vérifier avec les notices des constructeurs.</p>
    </div></Sheet>);
}
// 0.182.0-alpha.1 : les documents lus peuvent aussi rester joints à la fiche d'un matériel (jamais d'office)
function MaintIaDocsJoindre({ D, prop, coches, joints, setJoints }) {
  const { db, uid } = useApp(); const F = D.docs.filter((d) => d.fichier); if (!F.length || niveauModule(db, uid, 'equipements') !== 'ecriture') return null;
  const options = (d) => { const P = iaMdDocMateriels(db, prop, d.nom); const O = [...prop.materiels.filter((m) => m.ok && coches.materiels.includes(m.code)).map((m) => ({ value: `@${m.code}`, label: m.spec.label, donnee: true })), ...equipementsProposes(db, []).map((e) => ({ value: e.id, label: equipLibelle(e), donnee: true }))]; return [{ value: '', label: '— ne pas joindre —' }, ...O.filter((o) => P.includes(o.value)), ...O.filter((o) => !P.includes(o.value))]; };
  return (<Sec title="Documents à garder sur la fiche d’un matériel"><div className="space-y-2" data-maint-ia-joindre={F.length}>{F.map((d) => <div key={d.cle} className="flex flex-wrap items-center gap-2"><span className="min-w-0 flex-1 truncate" style={{ flexBasis: 180 }} translate="no">{d.nom}</span><span style={{ width: 280, maxWidth: '100%' }}><SI value={joints[d.cle] || ''} onChange={(v) => setJoints((x) => ({ ...x, [d.cle]: v }))} options={options(d)} placeholder="— ne pas joindre —" aria-label={`Matériel pour ${d.nom}`} /></span></div>)}
    <p className="help">Facultatif : le document choisi est enregistré sur la fiche du matériel (Équipements › Parc). Les autres ne sont pas gardés.</p></div></Sec>);
}
function MaintPlanRevue({ prop, coches, basc, bascChamp, tout, D, onRetour, onClose, onAjouter, joints, setJoints }) {
  const { db } = useApp(); const nomM = (id) => (String(id).startsWith('@') ? ((prop.materiels.find((x) => `@${x.code}` === id) || {}).spec || {}).label || id : lbl(db, 'equipements', id)); const nomP = (id) => (String(id).startsWith('@') ? ((prop.produits.find((x) => `@${x.code}` === id) || {}).spec || {}).nom || id : (maintProdDef(db, id) || {}).nom || id);
  const L = prop.lignes; const IT = prop.interventions; const okI = IT.filter((x) => x.ok).map((x) => x.i); const n = ['lignes', 'materiels', 'produits', 'interventions'].reduce((s, k) => s + (coches[k] || []).length, 0) + Object.values(joints).filter(Boolean).length; const nI = (coches.interventions || []).length;
  const Dit = ({ t, children }) => (children ? <span><span className="text-ink2">{t}</span>{' '}{children}</span> : null);
  return (<Sheet wide title="Plan de maintenance proposé" sub={prop.usage === 'maintenanceDocs' ? 'D’après vos documents, à vérifier : cochez ce qui entre dans Œnotrack.' : 'Proposé par l’IA d’après votre matériel, à vérifier : cochez les lignes à ajouter.'} onClose={onClose}
    footer={<><Btn onClick={onRetour} data-maint-ia-retour="">← Documents</Btn><Btn onClick={onClose}>Fermer sans ajouter</Btn><Btn kind="primary" disabled={!n || !!D.busy} onClick={onAjouter} data-maint-ia-ajouter={n}>{`Ajouter la sélection (${n})`}</Btn></>}>
    <div className="space-y-3" data-maint-ia="">
      <MaintIaBilan prop={prop} D={D}>{prop.taches ? <span>{`${prop.taches} travaux relevés dans les documents`}</span> : null}<span>{`${L.filter((x) => x.ok && !x.complete).length} ligne(s) nouvelle(s)`}</span><span>{`${L.filter((x) => x.complete).length} qui complètent votre plan`}</span>{L.some((x) => x.identique) ? <span>{`${L.filter((x) => x.identique).length} déjà dans le plan`}</span> : null}<span>{`${okI.length} intervention(s) passée(s)`}</span></MaintIaBilan>
      <Sec title={`Lignes du plan (${L.length})`}><div className="space-y-2" data-maint-ia-lignes={L.length}>{L.length ? L.map((x) => { const s = x.spec; const on = x.ok && coches.lignes.includes(x.i); const CH = (coches.champs || {})[x.i] || []; return (
        <div key={x.i} className={cx('card p-3', !x.ok && 'estompe')} data-maint-ia-ligne={x.i}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!x.ok} checked={on} onChange={(v) => basc('lignes', x.i, v)} label={<b translate="no">{s.libelle || '—'}</b>} /><Chip>{hygLib(MAINT_TYPES, s.type)}</Chip>
            {x.msg ? <Chip tone="bad">{x.msg}</Chip> : null}{x.identique ? <Chip tone="info"><span>déjà dans le plan : </span><span translate="no">{x.identique.libelle}</span></Chip> : null}{x.complete ? <Chip tone="info" data-maint-ia-complete={x.i}><span>complète : </span><span translate="no">{x.complete.libelle}</span></Chip> : null}</div>
          {x.complete ? <div className="mt-1.5 grid gap-1"><div className="help">Champs à reprendre dans la ligne de votre plan (les autres restent tels quels) :</div>{x.complete.champs.map((c) => <div key={c.cle} className="grid gap-x-3 text-sm" style={{ gridTemplateColumns: 'minmax(120px,auto) 1fr' }} data-maint-ia-champ={`${x.i}:${c.cle}`}><Check disabled={!on} checked={on && CH.includes(c.cle)} onChange={(v) => bascChamp(x.i, c.cle, v)} label={c.libelle} /><span className="min-w-0"><span className="text-ink2">{c.avant || '—'}</span>{' → '}<b>{c.apres}</b></span></div>)}</div>
            : <div className="mt-1 grid gap-x-4 gap-y-0.5 text-sm" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,240px),1fr))' }}>
              <Dit t="Échéances :"><MaintFreqs e={s} /></Dit><Dit t="Matériel :">{s.equipementIds.length ? <span translate="no">{s.equipementIds.map(nomM).join(', ')}</span> : null}</Dit><Dit t="Produits prévus :">{s.produits.length ? <span translate="no">{s.produits.map((p) => nomP(p.produitId)).join(', ')}</span> : null}</Dit><Dit t="Intervenant :">{s.intervenant ? <span translate="no">{s.intervenant}</span> : null}</Dit><Dit t="Dernière :">{s.derniere ? <span className="num">{fmtDate(s.derniere)}</span> : null}</Dit></div>}
          {!x.complete && s.interventions ? <div className="mt-1 whitespace-pre-line text-xs text-ink2" translate="no">{s.interventions}</div> : null}<MaintIaSource s={s.source} /><MaintIaAvert L={x.avert} /></div>); }) : <Empty>Aucune ligne proposée.</Empty>}</div></Sec>
      {prop.materiels.length ? <Sec title={`Matériel à ajouter au parc (${prop.materiels.filter((x) => x.ok).length})`}><div className="space-y-2" data-maint-ia-materiels="">{prop.materiels.map((m) => (<div key={m.code} className={cx('card p-3', !m.ok && 'estompe')} data-maint-ia-materiel={m.code}>
        <div className="flex flex-wrap items-center gap-2"><Check disabled={!m.ok} checked={m.ok && coches.materiels.includes(m.code)} onChange={(v) => basc('materiels', m.code, v)} label={<b translate="no">{m.spec.label}</b>} /><Chip>{hygLib(EQUIP_CATEGORIES, m.spec.categorie)}</Chip>{m.existantId ? <Chip tone="info">déjà dans votre parc</Chip> : null}{m.msg ? <Chip tone="bad">{m.msg}</Chip> : null}</div>
        <div className="mt-1 text-sm text-ink2" translate="no">{[m.spec.marque, m.spec.modele, m.spec.numSerie, m.spec.annee, m.spec.emplacement].filter(Boolean).join(' · ')}</div><MaintIaSource s={m.source} /></div>))}<p className="help">Un matériel non retenu est retiré des lignes et des interventions, qui gardent son nom.</p></div></Sec> : null}
      {prop.produits.length ? <Sec title={`Produits de maintenance à créer (${prop.produits.filter((x) => x.ok).length})`}><MaintIaProduits L={prop.produits} coches={coches.produits} basc={(c, v) => basc('produits', c, v)} /><p className="help">Fiche créée « à vérifier » : joignez-y ensuite la fiche technique et la FDS.</p></Sec> : null}
      {IT.length ? <Sec title={`Interventions passées (${okI.length})`} right={<span className="flex flex-wrap gap-1"><Btn size="sm" disabled={nI === okI.length} onClick={() => tout('interventions', okI)} data-maint-ia-interv-tout="">Tout cocher</Btn><Btn size="sm" disabled={!nI} onClick={() => tout('interventions', [])}>Tout décocher</Btn></span>}><div className="space-y-2" data-maint-ia-interventions={IT.length}>
        <Notice tone="info">Proposées seulement : cochez celles que vous voulez dans l’historique. Elles servent ensuite de départ aux échéances.</Notice>
        {IT.map((x) => { const s = x.spec; return (<div key={x.i} className={cx('card p-3', !x.ok && 'estompe')} data-maint-ia-intervention={x.i}>
          <div className="flex flex-wrap items-center gap-2"><Check disabled={!x.ok} checked={x.ok && (coches.interventions || []).includes(x.i)} onChange={(v) => basc('interventions', x.i, v)} label={<b><span className="num">{s.date ? fmtDate(s.date) : '—'}</span>{' — '}<span translate="no">{s.equipementId ? nomM(s.equipementId) : s.libelle}</span></b>} /><Chip>{hygLib(MAINT_TYPES, s.type)}</Chip>{s.resultat !== 'conforme' ? <Chip tone="warn">{hygLib(MAINT_RESULTATS, s.resultat)}</Chip> : null}{x.msg ? <Chip tone="bad">{x.msg}</Chip> : null}</div>
          <div className="mt-1 text-sm" translate="no">{[s.probleme, s.interventions].filter(Boolean).join(' — ')}</div><div className="flex flex-wrap gap-x-4 text-xs text-ink2">{s.intervenant ? <span translate="no">{s.intervenant}</span> : null}{s.compteur != null ? <span>{`Compteur : ${maintCptTxt(s.compteur)}`}</span> : null}{s.produits.length ? <span translate="no">{s.produits.map(nomP).join(', ')}</span> : null}</div><MaintIaSource s={s.source} /><MaintIaAvert L={x.avert} /></div>); })}</div></Sec> : null}
      {prop.usage === 'maintenanceDocs' ? <MaintIaDocsJoindre D={D} prop={prop} coches={coches} joints={joints} setJoints={setJoints} /> : null}
      <MaintIaRemarques L={prop.remarques} /><p className="help">Vérifiez les échéances avec les notices des constructeurs et les obligations de vérification de votre matériel.</p>
    </div></Sheet>);
}

/* ---------- liste de produits ---------- */
function MaintProduitsImport({ onClose }) {
  const { db, act, uid } = useApp(); const [prop, setProp] = useState(null); const [coches, setCoches] = useState([]); const D = useDocsIa({ usage: 'maintenanceProduits', construire: iaMpPrompt, lire: (v) => iaMpLire(db, v) });
  const lire = () => D.envoyer('', (x) => { setProp(x); setCoches(x.produits.filter((p) => p.ok).map((p) => p.code)); });
  const ajouter = () => { const P = prop.produits.filter((p) => p.ok && coches.includes(p.code)); const r = act((d) => iaMdAppliquer(d, { produits: P, trace: prop.trace }, uid), `${P.length} produit(s) de maintenance ajouté(s), à vérifier.`); if (r && r.ok) onClose(); };
  return (<Sheet wide title="Importer une liste de produits de maintenance" sub="Tableur, inventaire, facture, bon de livraison ou photo : l’IA relève les produits, vous cochez ceux à créer." onClose={onClose}
    footer={prop ? <><Btn onClick={() => setProp(null)} data-maint-ia-retour="">← Documents</Btn><Btn onClick={onClose}>Fermer sans ajouter</Btn><Btn kind="primary" disabled={!coches.length || !!D.busy} onClick={ajouter} data-maint-ia-ajouter={coches.length}>{`Créer les produits (${coches.length})`}</Btn></> : <Btn onClick={onClose}>Fermer</Btn>}>
    <div className="grid min-w-0 gap-3" data-maint-liste-ia={prop ? 'revue' : 'documents'}>
      {prop ? <><MaintIaBilan prop={prop} D={D}><span>{`${prop.produits.length} produit(s) relevé(s)`}</span><span>{`${prop.produits.filter((p) => p.existantId).length} déjà dans vos produits`}</span></MaintIaBilan>{prop.produits.length ? <MaintIaProduits L={prop.produits} coches={coches} basc={(c, v) => setCoches((C) => (v ? uniq([...C, c]) : C.filter((y) => y !== c)))} /> : <Empty>Aucun produit de maintenance reconnu.</Empty>}<MaintIaRemarques L={prop.remarques} /></>
        : <><DocsIaZone D={D} texte="📎 Liste de produits (tableur, PDF, Word, facture, photo) : glissez-la ici ou" nom="Liste de produits de maintenance" /><div className="flex flex-wrap items-start gap-2"><IaBouton usage="maintenanceProduits" explique busy={D.busy === 'docs'} disabled={!D.lisibles.length || D.lecture || !!D.busy} onClick={lire}>Relever les produits</IaBouton></div>{D.prog ? <NdProgres prog={D.prog} /> : null}
          <p className="help">Une facture est envoyée telle quelle au service d’IA choisi : masquez ce que vous ne voulez pas transmettre. Prix et coordonnées ne sont pas repris.</p></>}
    </div></Sheet>);
}
