/* ============ HYGIÈNE › PLAN DE NETTOYAGE — MODÈLE D'IMPRESSION (0.69.0-alpha.1, choix validé « Modèle réglable + IA ») ============
   Moteur : 16cb-plan-impression.js (réglage commun db.planNettoyageImpression), 17ah-ia-plan-impression.js (lecture du document de
   référence par l'IA, usage planImpressionModele de niveau 1). Fenêtre ouverte depuis l'impression du plan : rubriques cochées et
   ordonnées, regroupement, forme proposée, logo, en-tête de la procédure, historique des versions, document de référence joint
   (cible { type: 'planImpression', id: 'modele' }) et « 🤖 Proposer d'après ce document » (proposition montrée avant d'être appliquée). */

// document de référence → { texte } ou { images } ou { erreur } (Word, OpenDocument, PDF, tableur, texte, photo)
async function planImpDocLire(f) {
  const nom = f.name || 'document';
  if (/\.(xlsx|xls|ods|csv)$/i.test(nom)) {
    try { await loadXlsx(); } catch (e) { /* message ci-dessous */ }
    if (!window.XLSX || !window.XLSX.read) return { erreur: 'Lecture du tableur indisponible (hors ligne ?) : enregistrez-le en PDF.' };
    const ab = await f.arrayBuffer(); const texte = gardeSurveiller(() => { const wb = window.XLSX.read(ab, { type: 'array' }); return wb.SheetNames.slice(0, 4).map((sn) => `Feuille « ${sn} »\n${window.XLSX.utils.sheet_to_csv(wb.Sheets[sn], { FS: ' | ' })}`).join('\n\n'); });
    return texte.trim() ? { texte } : { erreur: `« ${nom} » est vide.` };
  }
  return nettoyageDocLire(f, IA_IMAGES_MAX);
}

function PlanImpressionModeleSheet({ onClose }) {
  const { db, act, toast, uid } = useApp(); const ia = useIaUsage(); const m0 = useMemo(() => planImpressionReglage(db), []); // eslint-disable-line
  const [f, setF] = useState(() => ({ forme: m0.forme, groupe: m0.groupe, logo: m0.logo, rubriques: m0.rubriques.slice(), entete: { ...m0.entete }, historique: m0.historique.map((h) => ({ ...h })), introduction: { titre: m0.introduction.titre, lignes: m0.introduction.lignes.map((l) => ({ ...l })) }, sections: { ...m0.sections }, couleur: m0.couleur })); // 0.77.0-alpha.1 : introduction et titres des sections (fiches de nettoyage)
  const [prop, setProp] = useState(null); const [busy, setBusy] = useState(false);
  const docs = docsOf(db, 'planImpression', 'modele').filter((d) => !d.archive);
  const set = (k, v) => setF((x) => ({ ...x, [k]: v })); const setE = (k, v) => setF((x) => ({ ...x, entete: { ...x.entete, [k]: v } }));
  const cocher = (id, on) => set('rubriques', on ? uniq([...f.rubriques, id]) : f.rubriques.filter((r) => r !== id));
  const deplacer = (i, d) => { const R = f.rubriques.slice(); const j = i + d; if (j < 0 || j >= R.length) return; [R[i], R[j]] = [R[j], R[i]]; set('rubriques', R); };
  const histo = (i, k, v) => set('historique', f.historique.map((h, j) => (j === i ? { ...h, [k]: v } : h)));
  const proposer = async () => {
    const d = docs[0]; if (!d || busy) return; setBusy(true);
    try {
      let b = null; try { b = await docGet(d.id); } catch (e) { b = null; }
      if (!b) { toast('Fichier introuvable dans ce navigateur (sauvegarde des documents à restaurer ?).', 'bad'); return; }
      const lu = await planImpDocLire(new File([b], d.nom || 'document', { type: d.mime || b.type || '' }));
      if (lu.erreur) { toast(lu.erreur, 'bad'); return; }
      const P = iaPlanImpressionPrompt({ documents: lu.texte ? [{ nom: d.nom, texte: lu.texte }] : [], images: (lu.images || []).length ? [{ nom: d.nom, n: lu.images.length }] : [] });
      const r = await ia.demander('planImpressionModele', { ...P, images: (lu.images || []).slice(0, IA_IMAGES_MAX) }); if (!r) return;
      const x = iaPlanImpressionLire(r.valeur); if (!Object.keys(x.reglage).length) { toast('L’IA n’a reconnu aucune rubrique dans ce document.', 'bad'); return; }
      setProp({ ...x, trace: r.trace });
    } finally { setBusy(false); }
  };
  const appliquer = () => { const R = prop.reglage; setF((x) => ({ ...x, ...R, entete: R.entete ? { ...x.entete, ...Object.fromEntries(Object.entries(R.entete).filter(([, v]) => v)) } : x.entete })); setProp((p) => ({ ...p, applique: true })); };
  const save = () => { const r = act((d) => planImpressionSet(d, { ...f, modeleDocId: docs[0] ? docs[0].id : '', ...(prop && prop.applique ? { ia: prop.trace } : {}) }, uid), 'Modèle d’impression enregistré.'); if (r && r.ok) onClose(); };
  const autres = PLAN_IMP_RUBRIQUES.filter((r) => !f.rubriques.includes(r[0]));
  return (
    <FormSheet title="Modèle d’impression du plan de nettoyage" sub="Commun à toute l’équipe : rubriques, regroupement, en-tête de la procédure et historique des versions." onClose={onClose} onSave={save} wide>
      <div className="space-y-4" data-plan-imp-modele-fiche="">
        <Sec title="Rubriques imprimées">
          <Aide id="plan-imp-rubriques" resume="Cochez les rubriques et réglez leur ordre (colonnes du tableau, lignes des fiches).">Les rubriques cochées forment les colonnes du tableau, dans l’ordre choisi. Les fiches par zone reprennent les mêmes rubriques ; la planification par déclencheur et le tableau détaillé par étape ont leurs propres colonnes.</Aide>
          <ol className="space-y-1" data-plan-imp-rubriques="">
            {f.rubriques.map((id, i) => <li key={id} className="flex flex-wrap items-center gap-2" data-plan-imp-rubrique={id}>
              <Check checked label={planImpRubriqueLabel(id)} onChange={(v) => cocher(id, v)} />
              <span className="ml-auto flex gap-1"><Btn size="sm" onClick={() => deplacer(i, -1)} disabled={!i} aria-label={`Monter « ${planImpRubriqueLabel(id)} »`} data-plan-imp-monter={id}>↑</Btn><Btn size="sm" onClick={() => deplacer(i, 1)} disabled={i === f.rubriques.length - 1} aria-label={`Descendre « ${planImpRubriqueLabel(id)} »`} data-plan-imp-descendre={id}>↓</Btn></span>
            </li>)}
          </ol>
          {autres.length ? <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1" data-plan-imp-autres="">{autres.map(([id, l]) => <span key={id} data-plan-imp-rubrique-off={id}><Check checked={false} label={l} onChange={(v) => cocher(id, v)} /></span>)}</div> : null}
        </Sec>
        <Sec title="Présentation">
          <div className="grid gap-3 sm:grid-cols-3">
            <Field label="Forme proposée à l’impression" champ="forme"><SI plain value={f.forme} onChange={(v) => set('forme', v)} options={PLAN_IMP_FORMES.map(([value, label]) => ({ value, label }))} data-plan-imp-forme="" /></Field>
            <Field label="Regroupement des lignes" champ="groupe"><SI plain value={f.groupe} onChange={(v) => set('groupe', v)} options={PLAN_IMP_GROUPES.map(([value, label]) => ({ value, label }))} data-plan-imp-groupe-choix="" /></Field>
            <Group label="Logo"><Check checked={f.logo} label="Logo de la société en tête" onChange={(v) => set('logo', v)} /></Group>
          </div>
        </Sec>
        <Sec title="Couleurs des produits"><CpReglage dom="hygiene" c={f.couleur} set={(v) => set('couleur', v)} produits={planImpProduitsDuPlan(db)} /></Sec>
        <PndModeleSec f={f} set={set} />
        <Sec title="En-tête de la procédure">
          <div className="grid gap-3 sm:grid-cols-3" data-plan-imp-entete-champs="">
            <Field label="Code"><TI value={f.entete.code} onChange={(v) => setE('code', v)} maxLength={40} data-plan-imp-code="" /></Field>
            <Field label="Version"><TI value={f.entete.version} onChange={(v) => setE('version', v)} maxLength={20} /></Field>
            <Field label="Date d’application" champ="application"><DI value={f.entete.application} onChange={(v) => setE('application', v)} /></Field>
            <Field label="Rédigé par"><TI value={f.entete.redacteur} onChange={(v) => setE('redacteur', v)} maxLength={120} /></Field>
            <Field label="Approuvé par"><TI value={f.entete.approbateur} onChange={(v) => setE('approbateur', v)} maxLength={120} /></Field>
          </div>
        </Sec>
        <Sec title="Historique des versions">
          <div className="space-y-2" data-plan-imp-historique-champs="">
            {f.historique.map((h, i) => <div key={i} className="grid gap-2 sm:grid-cols-[90px_150px_1fr_auto]">
              <TI value={h.version} onChange={(v) => histo(i, 'version', v)} aria-label={`Version ${i + 1}`} maxLength={20} /><DI value={h.date} onChange={(v) => histo(i, 'date', v)} aria-label={`Date de la version ${i + 1}`} />
              <TI value={h.objet} onChange={(v) => histo(i, 'objet', v)} aria-label={`Objet de la version ${i + 1}`} maxLength={200} /><Btn size="sm" onClick={() => set('historique', f.historique.filter((_, j) => j !== i))}>Supprimer</Btn></div>)}
            <Btn size="sm" onClick={() => set('historique', [...f.historique, { version: '', date: todayISO(), objet: '' }])} data-plan-imp-version-ajouter="">＋ Version</Btn>
          </div>
        </Sec>
        <Sec title="Document de référence">
          <Aide id="plan-imp-reference" resume="Joignez votre plan déjà mis en forme : l’assistant IA peut en reprendre la présentation.">Le document reste joint au plan (classeur qualité). Seule sa présentation est lue (colonnes, regroupement, en-tête, historique) ; les lignes du plan ne sont pas reprises. Word, OpenDocument, PDF, tableur ou photo.</Aide>
          <DocsPanel cible={{ type: 'planImpression', id: 'modele' }} kind="planImpression" />
          <div className="mt-2 flex flex-wrap items-center gap-2"><IaBouton usage="planImpressionModele" explique busy={busy} disabled={!docs.length || busy} onClick={proposer}>Proposer d’après ce document</IaBouton>{!docs.length ? <span className="help">Joignez d’abord le document.</span> : null}</div>
          {prop ? <div className="mt-2 rounded-md border border-line p-3 text-sm space-y-1" data-plan-imp-proposition="">
            <div className="flex flex-wrap items-center gap-2"><b>Proposition</b><IaTrace propose ia={prop.trace} /></div>
            {prop.reglage.rubriques ? <div data-plan-imp-prop-rubriques=""><span className="muted">Rubriques : </span>{prop.reglage.rubriques.map(planImpRubriqueLabel).join(' · ')}</div> : null}
            {prop.reglage.forme ? <div><span className="muted">Forme : </span>{hygLib(PLAN_IMP_FORMES, prop.reglage.forme)}</div> : null}
            {prop.reglage.groupe ? <div><span className="muted">Regroupement : </span>{hygLib(PLAN_IMP_GROUPES, prop.reglage.groupe)}</div> : null}
            {prop.reglage.entete ? <div><span className="muted">En-tête : </span><span translate="no">{[prop.reglage.entete.code, prop.reglage.entete.version].filter(Boolean).join(' · ')}</span></div> : null}
            {prop.reglage.historique ? <div><span className="muted">Historique : </span>{`${prop.reglage.historique.length} version(s)`}</div> : null}
            {prop.ecartes.length ? <div className="help" data-plan-imp-prop-ecartes="">{`Rubriques sans équivalent écartées : ${prop.ecartes.join(', ')}`}</div> : null}
            {prop.remarques.length ? <ul className="help list-disc pl-5">{prop.remarques.map((x, i) => <li key={i}>{x}</li>)}</ul> : null}
            <Btn size="sm" kind="primary" onClick={appliquer} disabled={prop.applique} data-plan-imp-prop-appliquer="">{prop.applique ? '✓ Appliquée (à enregistrer)' : 'Appliquer la proposition'}</Btn>
          </div> : null}
        </Sec>
      </div>
    </FormSheet>
  );
}

/* ---------- « 📋 Charger un plan type » : lignes communes + lignes des types de vins du Vignoble (16cc) ---------- */
function PlanTypeSheet({ onClose }) {
  const { db, act, uid } = useApp(); const L = useMemo(() => planTypeLignes(db), []); // eslint-disable-line
  const [coches, setCoches] = useState(() => L.filter((x) => x.coche).map((x) => x.ligne.id)); const [remplacer, setRemplacer] = useState(false);
  const types = planNettoyageTypesVignoble(db); const groupes = ['commun', ...PROFIL_TYPES.map((t) => t[0]), 'lieux'].filter((g) => L.some((x) => x.groupe === g));
  const titre = (g) => (g === 'commun' ? 'Commun à tous les vins' : g === 'lieux' ? 'Bureaux, sanitaires, cave et abords (fréquences à vérifier)' : hygLib(PROFIL_TYPES, g));
  const basc = (id, on) => setCoches((C) => (on ? uniq([...C, id]) : C.filter((y) => y !== id)));
  const charger = () => { const r = act((d) => planTypeCharger(d, coches, remplacer, uid), remplacer ? 'Plan remplacé par le plan type (valeurs à vérifier).' : 'Lignes du plan type ajoutées (valeurs à vérifier).'); if (r && r.ok) onClose(); };
  return (
    <FormSheet title="Charger un plan type" sub={types.length ? `Selon votre Vignoble : ${types.map((t) => hygLib(PROFIL_TYPES, t)).join(', ')}` : 'Aucun type de vin dans Paramètres › Vignoble : seules les lignes communes sont cochées.'} onClose={onClose} onSave={charger} saveLabel={remplacer ? 'Remplacer le plan' : 'Ajouter au plan'} wide>
      <div className="space-y-3" data-plan-type="">
        <Notice tone="warn" title="Valeurs génériques à vérifier">Concentrations, temps de contact et fréquences sont des exemples de bonnes pratiques : adaptez-les aux fiches techniques de vos produits et à votre matériel. Chaque ligne chargée reste « à vérifier ».</Notice>
        <div className="flex flex-wrap gap-4" data-plan-type-mode="">
          <label className="check-l inline-flex items-center gap-2 text-sm"><input type="radio" name="plan-type-mode" checked={!remplacer} onChange={() => setRemplacer(false)} data-plan-type-ajouter="" />Ajouter sans doublon</label>
          <label className="check-l inline-flex items-center gap-2 text-sm"><input type="radio" name="plan-type-mode" checked={remplacer} onChange={() => setRemplacer(true)} data-plan-type-remplacer="" />Remplacer le plan (le journal d’hygiène ne change pas)</label>
        </div>
        {groupes.map((g) => <div key={g} data-plan-type-groupe={g}>
          <h4 className="mb-1 text-sm font-semibold">{titre(g)}{g === 'lieux' ? <span className="ml-2"><Btn size="sm" onClick={() => setCoches((C) => uniq([...C, ...L.filter((x) => x.groupe === 'lieux' && !x.deja).map((x) => x.ligne.id)]))} data-plan-type-tout-lieux="">Tout cocher</Btn></span> : g !== 'commun' && !types.includes(g) ? <span className="ml-2 text-xs text-ink2">(type non produit)</span> : null}</h4>
          <ul className="space-y-1">{L.filter((x) => x.groupe === g).map((x) => <li key={x.ligne.id} className="flex flex-wrap items-center gap-2" data-plan-type-ligne={x.ligne.id}>
            <Check checked={coches.includes(x.ligne.id)} onChange={(v) => basc(x.ligne.id, v)} label={`${x.ligne.libelle} — ${lbl(db, 'actionsHygiene', x.ligne.actionId) || x.ligne.actionId}`} />
            {x.deja ? <Chip data-plan-type-deja="">déjà au plan</Chip> : null}</li>)}</ul>
        </div>)}
      </div>
    </FormSheet>
  );
}

/* 0.77.0-alpha.1 — fiches de nettoyage (PND) : section d'introduction (intitulé | texte) et titres des sections, réglés dans le modèle commun */
function PndModeleSec({ f, set }) {
  const { db } = useApp(); const I = f.introduction || { titre: '', lignes: [] }; const setI = (p) => set('introduction', { ...I, ...p });
  const ligne = (i, k, v) => setI({ lignes: I.lignes.map((l, j) => (j === i ? { ...l, [k]: v } : l)) });
  const G = useMemo(() => planImpGroupes(db, planNettoyage(db).filter((e) => e.actif !== false), f.groupe), [db, f.groupe]);
  return (
    <Sec title="Fiches de nettoyage (PND)">
      <Aide id="plan-imp-pnd" resume="Section d’introduction et titres des sections imprimés avec la forme « Fiches de nettoyage (PND) ».">La forme « Fiches de nettoyage (PND) » imprime une fiche par équipement ou local : objectif et responsable, fréquence, produits et concentrations, mode opératoire et consignes, encadrés, contrôle et enregistrement. Les sections suivent le regroupement choisi ; leur titre peut être remplacé ici. La section d’introduction (facultative) s’imprime en tête, sous forme de tableau.</Aide>
      <div className="space-y-2" data-plan-imp-intro="">
        <Field label="Titre de la section d’introduction"><TI value={I.titre} onChange={(v) => setI({ titre: v })} maxLength={120} placeholder={PLAN_IMP_INTRO_TITRE} data-plan-imp-intro-titre="" /></Field>
        {I.lignes.map((l, i) => <div key={i} className="grid gap-2 sm:grid-cols-[200px_1fr_auto]" data-plan-imp-intro-ligne={i}>
          <TI value={l.intitule} onChange={(v) => ligne(i, 'intitule', v)} maxLength={80} aria-label={`Intitulé ${i + 1}`} placeholder="ex. Objet" />
          <TA value={l.texte} onChange={(v) => ligne(i, 'texte', v)} rows={2} aria-label={`Texte ${i + 1}`} />
          <Btn size="sm" onClick={() => setI({ lignes: I.lignes.filter((_, j) => j !== i) })}>Supprimer</Btn></div>)}
        {I.lignes.length < PLAN_IMP_INTRO_MAX ? <Btn size="sm" onClick={() => setI({ lignes: [...I.lignes, { intitule: '', texte: '' }] })} data-plan-imp-intro-ajouter="">＋ Ligne d’introduction</Btn> : null}
      </div>
      {G.length && f.groupe !== 'aucun' ? <div className="mt-3 grid gap-2 sm:grid-cols-2" data-plan-imp-sections="">
        {G.map((g, i) => <Field key={g.cle} label={`Section ${i + 1}`}><TI value={(f.sections || {})[g.cle] || ''} onChange={(v) => set('sections', { ...(f.sections || {}), [g.cle]: v })} maxLength={120} placeholder={g.titre} data-plan-imp-section={g.cle} /></Field>)}
      </div> : null}
    </Sec>
  );
}
