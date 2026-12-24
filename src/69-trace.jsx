/* ============ ONGLET TRAÇABILITÉ : rappel de lot d'intrant, crus, apporteurs, échelle ; conformité réglementaire (0.40.0-alpha.1) ============
   0.48.0-alpha.1 : une seule recherche filtrée par pastilles (Tout · Intrant · Cru · Parcelle · Partenaire ; anciens sous-onglets repris par
   setTab('trace', id)), recherche reprise de l'en-tête (TRACE_RECHERCHE_DEMANDE), « Rapports imprimables » = sommaire de tous les documents.
   0.49.0-alpha.1 : « Poser la question… » (IA12, recherche en langage courant, exécutée sur l'appareil). */
// registre des alertes a posteriori : lots dont les intrants, les teneurs ou le SO₂ total ne respectent pas les référentiels de leur revendication et de leurs labels visés
function ConformiteRegistre({ liste }) {
  const { db, R } = useApp(); const [tout, setTout] = useState(false); const [ecart, setEcart] = useState(null); /* 0.142.0-alpha.1 : alertes écartables, informations */
  const lect = useLectureSeule('trace');
  const visible = (a) => !a.info && !a.ecarte; // justifiées montrées comme avant ; informations et écartées sur demande
  const vus = liste.filter((x) => tout || x.alertes.some(visible)).sort((x, y) => Number(y.alertes.some(confCompte)) - Number(x.alertes.some(confCompte)));
  const nAutres = liste.length - liste.filter((x) => x.alertes.some(visible)).length;
  const ecarts = (db.conformiteEcarts || []).filter((e) => e && R.lots[e.lotId]);
  return (
    <div className="space-y-3" data-conformite-registre="">
      <Notice tone={liste.some((x) => x.alertes.some(confCompte)) ? 'bad' : 'info'} title="Conformité des lots au référentiel réglementaire">
        <span>Recalculée à chaque modification : intrants ajoutés ou hérités, revendication changée (déclassement, passage en bio…), labels visés. Valeurs d’exemple à vérifier (Intrants › Labels & cahiers des charges).</span>
        <span className="mt-1 block text-xs">Sans analyse de SO₂ total, le SO₂ ajouté n’est qu’une information à confirmer par une analyse. Charbon, bentonite, PVPP, colles et adjuvants de filtration se jugent traitement par traitement. Une alerte écartée avec son motif revient si la valeur augmente.</span>
      </Notice>
      <div className="flex flex-wrap items-center gap-3"><span data-conformite-tout=""><Check checked={tout} onChange={setTout} label={`Voir aussi les informations et les alertes écartées (${nAutres} lot(s))`} /></span></div>
      <TblCartes data-trace-tbl="" rows={vus.map((x) => ({ ...x, id: x.lotId }))} empty="Aucun lot en alerte." cols={[
        { h: 'Lot', r: (x) => <LotLink id={x.lotId} /> }, { h: 'Revendication', r: (x) => <QChip id={(R.lots[x.lotId] || {}).qualif} /> }, { h: 'Référentiels', r: (x) => <LabelsChips lotId={x.lotId} /> },
        { h: 'Alertes', r: (x) => <ul className="list-disc pl-4 text-sm">{x.alertes.filter((a) => tout || visible(a)).map((a, i) => <li key={i} data-conformite-alerte={`${x.lotId}|${confCle(a)}`} data-conformite-etat={a.ecarte ? 'ecartee' : a.info ? 'info' : a.justifie ? 'justifiee' : 'alerte'}><span className={a.ecarte || a.info ? 'text-ink2' : undefined}>{refAlerteTexte(db, a)}</span>{a.justifie ? <> <Chip tone="warn">justifié</Chip></> : null}{a.info ? <> <Chip tone="info">information</Chip></> : null}{a.ecarte ? <> <Chip title={`Écartée par ${a.ecarte.par ? confParNom(db, a.ecarte.par) : '—'} le ${fmtDate(String(a.ecarte.le || '').slice(0, 10))}`}>{`écartée : ${a.ecarte.motif}`}</Chip></> : null}{!lect && confCompte(a) ? <> <button type="button" className="linkish text-xs" onClick={() => setEcart({ lotId: x.lotId, cle: confCle(a), texte: refAlerteTexte(db, a) })} data-conformite-ecarter={`${x.lotId}|${confCle(a)}`}>Écarter…</button></> : null}</li>)}</ul> },
        { h: '', r: (x) => <ConformiteChip alertes={x.alertes} /> },
      ]} />
      {ecarts.length ? <ConformiteEcartsSec ecarts={ecarts} lect={lect} /> : null}
      {ecart ? <ConformiteEcartSheet {...ecart} onClose={() => setEcart(null)} /> : null}
    </div>
  );
}
// alertes écartées : motif, qui, quand ; « Remettre » la rétablit
function ConformiteEcartsSec({ ecarts, lect }) {
  const { db, R, act } = useApp();
  return (
    <details className="card p-3" data-conformite-ecarts={ecarts.length}><summary className="cursor-pointer font-semibold">{`Alertes écartées (${ecarts.length})`}</summary>
      <Tbl rows={ecarts} cols={[{ h: 'Lot', r: (e) => <LotLink id={e.lotId} /> }, { h: 'Alerte', r: (e) => { const a = lotConformite(db, R, e.lotId).find((x) => confCle(x) === e.cle); return a ? refAlerteTexte(db, a) : <span className="text-ink2">Plus d’alerte pour ce lot</span>; } },
        { h: 'Motif', r: (e) => e.motif }, { h: 'Par', r: (e) => (e.par ? confParNom(db, e.par) : '—') }, { h: 'Le', r: (e) => <span className="num">{fmtDate(String(e.le || '').slice(0, 10))}</span> },
        { h: '', r: (e) => (lect ? null : <Btn size="sm" onClick={() => act((d) => conformiteRemettre(d, e.id), 'Alerte remise.')} data-conformite-remettre={e.id}>Remettre</Btn>) }]} />
    </details>
  );
}
function ConformiteEcartSheet({ lotId, cle, texte, onClose }) {
  const { db, R, uid } = useApp(); const [motif, setMotif] = useState(''); const fiche = useActFiche();
  const ok = () => { const r = fiche((d) => conformiteEcarter(d, getR(d), lotId, cle, motif, uid, null), 'Alerte écartée.'); if (r && r.ok) onClose(); };
  return (
    <Sheet title="Écarter l’alerte" sub={`${lotCode(db, R, lotId)} · ${texte}`} onClose={onClose} footer={<><Btn onClick={onClose}>Annuler</Btn><Btn kind="primary" onClick={ok} data-conformite-ecart-ok="">Écarter l’alerte</Btn></>}>
      <div data-conformite-ecart-sheet="">
        <Field label="Motif" champ="motif" help="Obligatoire, tracé avec votre nom et la date. L’alerte revient si la valeur augmente."><TI value={motif} onChange={setMotif} placeholder="Ex. : charbon éliminé au débourbage, analyse à venir…" aria-label="Motif" data-conformite-motif="" /></Field>
      </div>
    </Sheet>
  );
}
function TraceLotsTable({ rows, showApps }) {
  const { db, R } = useApp();
  return <TblCartes data-trace-tbl="" rows={rows} empty="Aucun lot concerné." cols={[
    { h: 'Lot', r: (r) => <LotLink id={r.lotId} /> }, { h: 'Désignation', cls: 'hm', r: (r) => r.lot.designation },
    { h: 'Stade', cls: 'hm', r: (r) => <StadeChip id={(R.lots[r.lot.id] || r.lot).stade} compact /> },
    { h: 'Lien', r: (r) => (r.direct === undefined ? null : r.direct ? <Chip tone="bad">ajout direct</Chip> : <Chip tone="warn">par assemblage{r.from && r.from.length ? ` (${uniq(r.from).map((x) => lotCode(db, R, x)).join(', ')})` : ''}</Chip>) },
    { h: 'Part estimée', cls: 'r', r: (r) => <span className="num">{pct(r.share, r.share < 0.1 ? 1 : 0)}</span> },
    { h: 'En stock', cls: 'r', r: (r) => <span className="num">{r.vol > 0.5 ? fmtL(r.vol) : ''}{r.bottles ? `${r.vol > 0.5 ? ' · ' : ''}${fmt(r.bottles)} bt` : ''}{r.vol <= 0.5 && !r.bottles ? '—' : ''}</span> },
    { h: 'Où ?', r: (r) => <span className="flex flex-wrap gap-1">{r.conts.map((c) => <ContLink key={c} id={c} />)}</span> },
    { h: 'Conformité', r: (r) => <ConformiteChip alertes={lotConformite(db, R, r.lot.id)} /> },
    ...(showApps ? [{ h: 'Ajouts', cls: 'hm', r: (r) => r.apps.map((a) => `${fmtDate(a.date)} ${fmt(a.qty, 2)} ${a.unite}`).join(' · ') }] : []),
  ]} />;
}

// 0.58.0-alpha.2 : lots finis d'une mise en bouteille → « Mis en bouteille le » (plus « Dégorgé le »)
const traceFinisDate = (L) => { const m = (L || []).filter((f) => f.fini.mise).length; return !m ? 'Dégorgé le' : m === L.length ? 'Mis en flacons le' : 'Dégorgé ou mis en flacons le'; };
const traceFinisTitre = (L) => { const m = (L || []).filter((f) => f.fini.mise).length; return !m ? 'Lots finis (flacons dégorgés)' : m === L.length ? 'Lots finis (mis en flacons)' : 'Lots finis (dégorgés ou mis en flacons)'; };
// Rapports imprimables (0.48.0-alpha.1, U32) : sommaire de tous les documents imprimables de l'application, avec un lien vers chacun ;
// les rapports de lots et de contenants s'ouvrent ici, les autres dans leur onglet (module désactivé ou non autorisé : signalé)
const DOCS_IMPRIMABLES = [
  ['Traçabilité', [
    { id: 'lots', titre: '🧾 Rapport de traçabilité', txt: 'Depuis des lots, un lot fini ou habillé, une période ou un intrant : l’essentiel (dose et n° de lot des intrants), le rapport complet, l’hygiène, l’audit bio ou Demeter, ou vos blocs. Impression, PDF, tableur, pièce d’audit.', rapport: 'lot' }, // 0.129.0-alpha.1
    { id: 'conts', titre: '🛢 Rapport de contenants', txt: 'Une ou plusieurs cuves : contenu, origine du vin, lots passés, opérations, analyses, hygiène.', rapport: 'cont' },
    { id: 'trace', titre: '🔎 Recherche de traçabilité', txt: 'Rappel de lot d’intrant, recherche par cru, parcelle ou partenaire, chaîne complète d’un lot : « 🖨 Fiche imprimable » après la recherche.', recherche: true },
  ]],
  ['Vinification', [
    { id: 'plan-cave', titre: '🗺 Plan de cave', txt: 'Plan imprimable avec les couleurs de contour, d’intérieur et les motifs : « 🖨 Imprimer le plan ».', tab: 'cuverie', sub: 'plan' },
    { id: 'qr', titre: '🏷 Étiquettes QR des contenants', txt: 'Planches A4 ou A6 : sélectionnez les contenants de la liste, puis « 🏷 Étiquettes QR ».', tab: 'cuverie', sub: 'liste' },
    { id: 'fiches', titre: '📋 Fiches d’enregistrement', txt: 'Fiches à remplir des opérations à réaliser, fiche du jour.', tab: 'previsions', sub: 'previsions' },
    { id: 'modeles', titre: '📄 Modèles de fiches vierges', txt: 'Chaque modèle de fiche, imprimé vierge.', tab: 'previsions', sub: 'modeles' },
    { id: 'plan-vinif', titre: '🗂 Plan de vinification', txt: 'Instruction de travail par cépage, revendication et fraction (A4 paysage).', tab: 'plan' },
  ]],
  ['Pressoir', [
    { id: 'carnet', titre: '📒 Carnet de pressoir', txt: 'Marcs de l’année, fractions et rendements : « 🖨 Imprimer le carnet ».', tab: 'pressoir', sub: 'marcs' },
    { id: 'releves', titre: '🧾 Relevés par apporteur', txt: 'Moûts de chaque marc au prorata du poids apporté : « 🖨 Imprimer les relevés ».', tab: 'pressoir', sub: 'releves' },
    { id: 'pesees', titre: '🎫 Tickets de pesée et bons de pressoir', txt: 'Depuis chaque pesée ou chaque marc.', tab: 'pressoir', sub: 'pesees' },
    { id: 'encuvages', titre: '🍷 Encuvage et écoulage', txt: 'Vendanges en cuve, encuvages, goutte, presse et rendement réel : « 🖨 Imprimer / PDF ».', tab: 'pressoir', sub: 'rouges', si: (db) => profilVeutRouge(db) }, // 0.58.0-alpha.2
    { id: 'tries', titre: '🍯 Tries', txt: 'Tries de la campagne par parcelle : kilos, sucres, TAP et état des raisins : « 🖨 Imprimer / PDF ».', tab: 'pressoir', sub: 'tries', si: (db) => profilVeutTries(db) },
  ]],
  ['Tirage, cave et dégorgement', [
    { id: 'levain', titre: '🧫 Plan du levain', txt: 'Préparation et propagation d’un levain (fiche du levain).', tab: 'tirage', sub: 'preparer' },
    { id: 'bon-distillerie', titre: '⚗ Bon d’envoi en distillerie', txt: 'Lies et bourbes envoyées : destinataire, document, volume et TAV de chaque lot, origine et signatures. Journal des opérations › « ⋯ » d’un envoi, ou fiche du lot de lies.', tab: 'ops', sub: 'journal' }, // 0.170.0-alpha.1
    { id: 'fiche-fonte', titre: '🖨 Fiche de fonte', txt: 'Recette et quantités, lots des ingrédients et signatures d’une liqueur (« 🖨 Fiche » dans la liste des liqueurs de tirage, d’expédition ou de chaptalisation).', tab: 'tirage', sub: 'preparer' }, // 0.111.0-alpha.1
    { id: 'ordre', titre: '🍾 Ordre de tirage', txt: 'Lots, vin, liqueur, levain, formats et fournitures d’un chantier (fiche du chantier).', tab: 'tirage', sub: 'tirer' },
    { id: 'releve-compte', titre: '🤝 Relevé du compte d’un client', txt: 'Vins confiés par un partenaire : mouvements et soldes par catégorie, pertes convenues, opérations et intrants des lots attribués (document préparatoire).', tab: 'registres', sub: 'comptes', si: (db) => pcActif(db) }, // 0.134.0-alpha.1
    { id: 'reserve-propriete', titre: '🔒 Réserve de propriété : état des stocks', txt: 'Lots, assemblages et flacons qui contiennent des raisins, moûts ou vins livrés et pas encore entièrement payés (calcul indicatif).', tab: 'pressoir', sub: 'contrats', si: (db) => rpActif(db) }, // 0.177.0-alpha.1
    { id: 'contrats-achat', titre: '🤝 Contrats d’achat : engagé et reçu', txt: 'Quantités engagées et reçues par contrat et par campagne, livraisons hors contrat.', tab: 'pressoir', sub: 'contrats', si: (db) => caActif(db) }, // 0.135.0-alpha.1
    { id: 'releve-apports', titre: '🖨 Relevé d’apports d’un partenaire', txt: 'Pesées, entrées de moûts et apports refusés d’une campagne, totaux par cépage et par cru.', tab: 'pressoir', sub: 'contrats', si: (db) => caActif(db) },
    { id: 'recap-engagement', titre: '📄 Document récapitulatif de l’engagement d’un associé', txt: 'Capital souscrit, durée et échéance de l’engagement, modalités de retrait et de paiement (code rural, art. L521-3 h).', tab: 'pressoir', sub: 'contrats', si: (db) => caCoopActif(db) },
    { id: 'titres-mouvement', titre: '🚚 Titres de mouvement (Gamma 2)', txt: 'Récapitulatif d’un MVV, d’un DAE ou d’un DSA préparé pour Gamma 2, et son fichier à déposer.', tab: 'registres', sub: 'titres', si: (db) => docExpActif(db, 'titresMouvement') }, // 0.130.0-alpha.1 : document expérimental
    { id: 'declaration-production', titre: '🏭 Déclaration de production', txt: 'Négociant vinificateur ou cave coopérative : achats ou apports par produit et par fournisseur, volumes issus, rebêches, sites, à reporter dans VENDANGES.', tab: 'registres', sub: 'production', si: (db) => docExpActif(db, 'declarationProduction') }, // 0.139.0-alpha.1
    { id: 'declaration-recolte', titre: '🍇 Déclaration de récolte', txt: 'Lignes A à T préparées pour VENDANGES (vos parcelles), destinations, sites, et relevés remis à vos vendeurs.', tab: 'registres', sub: 'recolte', si: (db) => docExpActif(db, 'declarationRecolte') }, // 0.136.0-alpha.1 : document expérimental
    { id: 'remise-cercle', titre: '↩ Déclaration préalable de remise en cercle', txt: 'À transmettre à l’organisme de contrôle avant de remettre des flacons en cuve : déclarant, date, nature, qualité, année de tirage, cols et volume prévisionnel.', tab: 'cave', sub: 'remise', si: (db) => docExpActif(db, 'remiseCercle') }, // 0.103.0-alpha.1 : document expérimental
    { id: 'transvasement', titre: '🍾 Déclaration de transvasement', txt: 'À transmettre à l’organisme de défense et de gestion après un transvasage : détenteur, dates, volume avant et après, type de flacons, revendications particulières.', tab: 'degorgement', sub: 'transvasage', si: (db) => docExpActif(db, 'transvasage') && moduleActif(db, 'degorgement') }, // 0.104.0-alpha.1 : document expérimental
    { id: 'registre-transvasement', titre: '🍾 Registre de transvasement', txt: 'Une ligne par transvasage : date et heure, flacons vidés, flacons remplis, volumes, température de remplissage, contre-pression.', tab: 'degorgement', sub: 'transvasage', si: (db) => moduleActif(db, 'degorgement') && transvasages(db).length > 0 },
    { id: 'inventaire-bouteilles', titre: '📋 Feuille d’inventaire des flacons', txt: 'Les tas de flacons par emplacement, lot, format et état, avec le nombre attendu et une colonne à remplir.', tab: 'cave', sub: 'bouteilles', si: (db) => moduleActif(db, 'cave') },
    { id: 'declarations', titre: '📄 Déclarations de tirage', txt: 'Déclaration préalable et déclaration de fin de tirage.', tab: 'tirage', sub: 'declarations' },
    { id: 'cave', titre: '🍾 Flacons en cave', txt: 'Lots de tirage sur lattes, âge et mouvements : « 🖨 Imprimer / PDF ».', tab: 'cave' },
    { id: 'degorgement', titre: '🥂 Dégorgement et lots finis', txt: 'Lots à dégorger et lots finis : « 🖨 Imprimer / PDF ».', tab: 'degorgement' },
    { id: 'mises', titre: '🍷 Mises en flacons', txt: 'Mises en flacons, n° de lot, bouchage, DDM et chantier : « 🖨 Imprimer / PDF ».', tab: 'mise', sub: 'mettre' }, // 0.58.0-alpha.2
  ]],
  ['Analyses et dégustation', [
    { id: 'degustations', titre: '🥂 Dégustations', txt: 'Fiches à remplir (à codes, à l’aveugle) et résultats d’une dégustation : boutons « 🖨 » de la dégustation.', tab: 'degustation', sub: 'seances' }, // 0.97.0-alpha.1
  ]],
  ['Intrants, hygiène et équipements', [
    { id: 'recap', titre: '🧪 Fiche récapitulative des intrants', txt: 'Stocks, lots fournisseurs, allergènes et revendications, colonnes au choix.', tab: 'intrants', sub: 'stocks' },
    { id: 'hygiene', titre: '🧽 Journal d’hygiène', txt: 'Nettoyages, désinfections et contrôles : « 🖨 Imprimer / PDF ».', tab: 'hygiene', sub: 'journal' },
    { id: 'nettoyage', titre: '🧹 Plan de nettoyage', txt: 'Tâches, produits, fréquences et contrôles.', tab: 'hygiene', sub: 'plan' },
    { id: 'liste-hygiene', titre: '🧽 Liste des produits d’hygiène', txt: 'Tableau, affiche murale, vignettes ou liste par rubrique, données au choix ; aussi en PDF, Excel ou CSV.', tab: 'hygiene', sub: 'produits' }, // 0.167.0-alpha.1
    { id: 'liste-maintenance', titre: '🔧 Liste des produits de maintenance', txt: 'Tableau, affiche murale, vignettes ou liste par rubrique, données au choix ; aussi en PDF, Excel ou CSV.', maintenance: true },
    { id: 'securite', titre: '⚠ Fiches de sécurité des produits d’hygiène', txt: 'Pictogrammes, précautions et premiers secours.', tab: 'hygiene', sub: 'produits' },
    { id: 'maintenance', titre: '🔧 Plan de maintenance', txt: 'Interventions prévues et réalisées, produits de maintenance.', maintenance: true },
  ]],
  ['Registres', [
    { id: 'registres', titre: '📒 Registres et bilan matière', txt: 'Chaque registre avec sa page de garde, ses totaux et des pages numérotées : « 🖨 Imprimer / PDF » au-dessus du tableau ; de même pour le bilan matière.', tab: 'registres', sub: 'registres' }, // 0.187.0-alpha.1
    { id: 'registre-mises', titre: '📑 Registre des mises en flacons', txt: 'N° de lot, DDM, bouchage et matières sèches de chaque mise : « Mises en flacons » dans la liste des registres (CSV / Excel).', tab: 'registres', sub: 'registres' }, // 0.58.0-alpha.2
    { id: 'drm', titre: '📮 DRM', txt: 'Déclaration récapitulative mensuelle ou annuelle, à imprimer ou en XML.', tab: 'registres', sub: 'drm' },
  ]],
];
// 0.188.0-alpha.1 : le sommaire devient une recherche de documents (page Contrôles, recherche de Chercher, recherche des Registres)
const docImprimableVu = (db, x) => (x.id === 'drm' ? docExpActif(db, 'drm') : x.id === 'declarations' ? docExpActif(db, 'declarationsTirage') : x.si ? x.si(db) : true); // 0.52.0-alpha.1 : documents expérimentaux non activés masqués
function documentsImprimables(db, q, T) {
  const mots = norm(String(q || '')).trim().split(/\s+/).filter(Boolean); const tr = T || ((x) => x);
  return DOCS_IMPRIMABLES.flatMap(([g, L]) => L.filter((x) => docImprimableVu(db, x)).map((x) => ({ ...x, groupe: g }))).filter((x) => { if (!mots.length) return true; const s = norm([x.titre, x.txt, x.groupe].flatMap((y) => [y, tr(y)]).join(' ')); return mots.every((m) => s.includes(m)); });
}
// q vide : aucun (les listes complètes appellent documentsImprimables)
function useDocumentsImprimables(q) { const { db } = useApp(); return useMemo(() => (String(q || '').trim() ? documentsImprimables(db, q, (x) => traduire(x)) : []), [db, q, LANGUE]); }
function DocumentsListe({ L, compact }) {
  const { db, uid, openReport, openRapportTrace, setTab } = useApp();
  const lien = (x) => {
    if (x.rapport === 'lot') return <Btn kind="primary" onClick={() => openRapportTrace({})} data-rapport-trace-ouvrir="">Composer un rapport…</Btn>;
    if (x.rapport) return <Btn kind="primary" onClick={() => openReport({ kind: x.rapport, ids: [] })} data-rapport-conts-ouvrir="">Choisir les contenants…</Btn>;
    if (x.recherche) return <Btn onClick={() => setTab('trace', 'chercher')}>Ouvrir la recherche…</Btn>;
    const eq = x.maintenance ? maintDansEquipements(db, uid) : false; const tab = x.maintenance ? (eq ? 'equipements' : 'hygiene') : x.tab; const sub = x.maintenance ? 'maintenance' : x.sub;
    if (!moduleActif(db, tab)) return <span className="help">{`module ${moduleNom(tab)} désactivé`}</span>;
    if (!moduleAutorise(db, uid, tab)) return <span className="help">accès non autorisé</span>;
    return <Btn onClick={() => setTab(tab, sub)} data-sommaire-lien={`${tab}${sub ? `:${sub}` : ''}`}>{`Ouvrir → ${moduleNom(tab)}`}</Btn>;
  };
  return (<div className={compact ? 'grid gap-2' : 'grid gap-3'} style={{ gridTemplateColumns: `repeat(auto-fill,minmax(min(100%,${compact ? 300 : 260}px),1fr))` }}>{L.map((x) => (
    <div key={x.id} className={cx('card flex flex-col gap-2', compact ? 'p-3' : 'p-4')} data-document={x.id}><div className="font-semibold">{x.titre}</div>{compact ? null : <div className="text-sm text-ink2">{x.txt}</div>}<div className="mt-auto flex flex-wrap gap-2 pt-1">{lien(x)}</div></div>))}</div>);
}
// sans recherche : le rapport de traçabilité et le rapport de contenants, puis les familles à ouvrir
function DocumentsRecherche() {
  const { db } = useApp(); const [q, setQ] = useState(''); const [g, setG] = useState(''); const T = documentsImprimables(db, ''); const res = useDocumentsImprimables(q);
  const L = q.trim() ? res : g ? T.filter((x) => x.groupe === g) : T.filter((x) => x.rapport); const G = DOCS_IMPRIMABLES.map(([n]) => [n, T.filter((x) => x.groupe === n).length]).filter((x) => x[1]);
  return (
    <div data-sommaire-impression={L.length}>
      <Field label="Quel document cherchez-vous ?" help={`${fmt(T.length)} documents à imprimer ou à enregistrer en PDF, dans tous les modules.`}><input className="inp" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="ex. carnet de pressoir, étiquettes, plan de nettoyage" aria-label="Chercher un document à imprimer" data-documents-recherche="" /></Field>
      {q.trim() ? null : <div className="trace-filtres my-3" role="group" aria-label="Familles de documents" data-documents-familles="">{[['', 0], ...G].map(([n, k]) => <button key={n || 'rapports'} type="button" className={cx('trf', g === n && 'on')} aria-pressed={g === n} onClick={() => setG(n)} data-documents-famille={n || 'rapports'}><span>{n || 'Rapports à composer'}</span>{k ? ` (${k})` : ''}</button>)}</div>}
      <div className="mt-3">{L.length ? <DocumentsListe L={L} /> : <Empty>Aucun document ne correspond : essayez un autre mot.</Empty>}</div>
    </div>
  );
}

/* ---------- pages du module : Chercher, Contrôles ---------- */
// Contrôles : écran du lot 0.190 (dossiers par contrôleur, conformité comprise) quand il est là, sinon audits et conformité ; puis les documents
function ControlesPage({ vue, setVue, nonConf, nNonConf }) {
  const neuf = typeof ControlesVue === 'function'; const V = neuf ? [['audit', 'Contrôles'], ['documents', 'Documents à imprimer']] : [['audit', 'Préparer un contrôle'], ['conformite', 'Conformité des lots'], ['documents', 'Documents à imprimer']];
  const v = neuf && vue === 'conformite' ? 'audit' : vue;
  return (
    <div data-page-trace="controles">
      <div className="trace-filtres trace-filtres-ligne mb-4" role="group" aria-label="Contrôles" data-controles-vues="">{V.map(([id, l]) => <button key={id} type="button" className={cx('trf', v === id && 'on')} aria-pressed={v === id} onClick={() => setVue(id)} data-controles-vue={id}><span>{l}</span>{id === 'conformite' && nNonConf ? <Chip tone="bad">{nNonConf}</Chip> : null}</button>)}</div>
      {v === 'documents' ? <DocumentsRecherche /> : neuf ? <ControlesVue vue={vue} /> : v === 'conformite' ? <ConformiteRegistre liste={nonConf} /> : <AuditsView />}
    </div>
  );
}
function TabTrace() {
  const { db, R, nav } = useApp();
  // recherche demandée par l'en-tête (« Tout voir dans Traçabilité ») : texte et résultat repris une fois
  const demandeLire = () => { const X = typeof TRACE_RECHERCHE_DEMANDE !== 'undefined' ? TRACE_RECHERCHE_DEMANDE : null; const q = X && X.q ? String(X.q) : ''; const c = X ? X.cible : null; if (q) { X.q = ''; X.cible = null; } return { q, cible: c || null }; };
  const lire = () => { const dm = demandeLire(); return dm.q ? { page: 'chercher', filtre: 'tout', ...dm } : traceNavDe(nav && nav.sub); };
  const [etat, setEtat] = useState(() => ({ page: 'chercher', vue: 'audit', ...(lire() || {}), n: 0 })); const premier = useRef(true);
  useEffect(() => { if (premier.current) { premier.current = false; return; } const x = lire(); if (x) setEtat((e) => ({ page: 'chercher', vue: e.vue, ...x, n: e.n + 1 })); }, [nav]);
  const nonConf = useMemo(() => lotsNonConformes(db, R, true), [db, R]); const nNonConf = nonConf.filter((x) => x.alertes.some(confCompte)).length; // 0.142.0-alpha.1 : ni informations ni alertes écartées
  return (
    <div>
      <SubNav value={etat.page} onChange={(p) => setEtat((e) => ({ ...e, page: p }))} items={[{ id: 'chercher', label: '🔎 Chercher' }, { id: 'controles', label: '🧾 Contrôles', badge: nNonConf || null, tone: 'bad', badgeTitre: `${nNonConf} lot(s) non conforme(s)` }]} />
      {etat.page === 'controles' ? <ControlesPage vue={etat.vue} setVue={(v) => setEtat((e) => ({ ...e, vue: v }))} nonConf={nonConf} nNonConf={nNonConf} /> : <ChercherVue key={etat.n} demande={etat} />}
    </div>
  );
}
TABS_REG.trace = TabTrace;
