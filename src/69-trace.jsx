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
    { id: 'bilan-revendications', titre: '🌿 Bilan matière par revendication', txt: 'Reçu, élaboré, en stock, vendu et pertes d’une campagne, avec les destinataires et le rendement.', tab: 'registres', sub: 'bilanbio' }, // 0.192.0-alpha.1
    { id: 'documents-annuels', titre: '📅 Inventaire annuel, stock au 31 juillet, clôture annuelle', txt: 'Documents de fin d’exercice à vérifier et à reporter vous-même.', tab: 'registres', sub: 'annuelles', si: (db) => daActifs(db).length > 0 }, // 0.192.0-alpha.1 : documents expérimentaux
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
function RapportsPanel({ onRecherche }) {
  const { db, R, uid, openReport, openRapportTrace, setTab } = useApp();
  const nLots = Object.keys(R.lotVol).filter((l) => R.lotVol[l] > 0.5).length + Object.values(R.tir).filter((t) => t.nb > 0).length;
  const lien = (x) => {
    if (x.rapport === 'lot') return <Btn kind="primary" onClick={() => openRapportTrace({})} data-rapport-trace-ouvrir="">Composer un rapport…</Btn>;
    if (x.rapport) return <Btn kind="primary" onClick={() => openReport({ kind: x.rapport, ids: [] })} data-rapport-conts-ouvrir="">Choisir les contenants…</Btn>;
    if (x.recherche) return <Btn onClick={onRecherche}>Ouvrir la recherche…</Btn>;
    const eq = x.maintenance ? maintDansEquipements(db, uid) : false; const tab = x.maintenance ? (eq ? 'equipements' : 'hygiene') : x.tab; const sub = x.maintenance ? 'maintenance' : x.sub;
    if (!moduleActif(db, tab)) return <span className="help">{`module ${moduleNom(tab)} désactivé`}</span>;
    if (!moduleAutorise(db, uid, tab)) return <span className="help">accès non autorisé</span>;
    return <Btn onClick={() => setTab(tab, sub)} data-sommaire-lien={`${tab}${sub ? `:${sub}` : ''}`}>{`Ouvrir → ${moduleNom(tab)}`}</Btn>;
  };
  return (
    <div className="space-y-5" data-sommaire-impression="">
      <p className="text-sm text-ink2">Tous les documents à imprimer ou à enregistrer en PDF, et où les trouver. Les rapports de lots ({fmt(nLots)} en stock) et de contenants ({fmt(db.contenants.filter((c) => !c.archive).length)}) se composent ici, rubrique par rubrique.</p>
      {DOCS_IMPRIMABLES.map(([g, L]) => (<section key={g}><h3 className="sec-t mb-2 text-lg font-semibold">{g}</h3>
        <div className="grid gap-3" style={{ gridTemplateColumns: 'repeat(auto-fit,minmax(min(100%,260px),1fr))' }}>{L.filter((x) => (x.id === 'drm' ? docExpActif(db, 'drm') : x.id === 'declarations' ? docExpActif(db, 'declarationsTirage') : x.si ? x.si(db) : true)).map((x) => ( // 0.52.0-alpha.1 : documents expérimentaux non activés masqués
          <div key={x.id} className="card flex flex-col gap-2 p-4" data-document={x.id}><div className="font-semibold">{x.titre}</div><div className="text-sm text-ink2">{x.txt}</div><div className="mt-auto flex flex-wrap gap-2 pt-1">{lien(x)}</div></div>))}</div>
      </section>))}
    </div>
  );
}

// 0.48.0-alpha.1 (U08) : une seule recherche, filtrée par des pastilles (Tout · Intrant · Cru · Parcelle · Partenaire) ; les anciens
// identifiants de sous-onglet (`setTab('trace', 'intrant' | 'cru' | 'parcelle' | 'apporteur' | 'etapes')`) ouvrent la recherche avec ce filtre
const TRACE_FILTRES = [{ id: 'tout', label: 'Tout', aide: 'Toutes les étapes, du raisin au dégorgé' }, { id: 'intrant', label: 'Intrant', aide: 'Rappel de lot d’un intrant' }, { id: 'cru', label: 'Cru', aide: 'Cru (village)' }, { id: 'parcelle', label: 'Parcelle', aide: 'Parcelle' }, { id: 'apporteur', label: 'Partenaire', aide: 'Partenaire (apporteur, vendeur de vins)' }];
const TRACE_VUES = ['etapes', 'echelle', 'conformite', 'audit', 'rapports'];
const traceNavDe = (sub) => (sub === 'etapes' || sub === 'recherche' ? { vue: 'etapes', filtre: 'tout' } : TRACE_FILTRES.some((x) => x.id === sub && x.id !== 'tout') ? { vue: 'etapes', filtre: sub } : TRACE_VUES.includes(sub) ? { vue: sub } : null);
/* 0.49.0-alpha.1 (IA12, usage « traceRecherche », niveau 0) — « Poser la question… » : l'IA reçoit la question et la liste des filtres
   possibles (jamais les résultats ni les noms de la base) et renvoie le filtre et le texte à chercher ; les noms dits sont retrouvés sur
   l'appareil (iaRechercheAppliquer) et la recherche s'exécute sur l'appareil. */
function IaRechercheChamp({ onAppliquer }) {
  const { db } = useApp(); const ia = useIaUsage(); const [q, setQ] = useState(''); const [busy, setBusy] = useState(false); const [compris, setCompris] = useState(null);
  const raison = ia.refus('traceRecherche');
  const lancer = async () => {
    const t = q.trim(); if (!t || busy) return; const P = iaRecherchePrompt(t, { aujourdhui: todayISO() });
    setBusy(true); const r = await ia.demander('traceRecherche', P); setBusy(false); if (!r) return;
    const x = iaRechercheAppliquer(db, r.valeur); setCompris(x); onAppliquer(x);
  };
  const nomFiltre = (f) => (f === 'echelle' ? ECH.nom : (TRACE_FILTRES.find((y) => y.id === f) || TRACE_FILTRES[0]).label);
  return (
    <div className="mb-3" data-ia-recherche="">
      <div className="flex flex-wrap items-center gap-2">
        <input className="inp min-w-0 flex-1" style={{ minWidth: 200 }} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Poser la question…" aria-label="Poser une question de traçabilité" disabled={!!raison} title={raison || 'ex. « quels lots ont reçu la bentonite lot B-1234 ? », « tout ce qui vient d’Avize »'} data-ia-recherche-question=""
          onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); lancer(); } }} />
        <IaBouton usage="traceRecherche" busy={busy} disabled={!q.trim()} onClick={lancer} data-ia-recherche-ok="">Chercher</IaBouton>
      </div>
      {compris ? <div className="mt-1 flex flex-wrap items-center gap-2 text-sm" data-ia-recherche-compris=""><span className="text-ink2">Compris :</span><Chip tone="info">{nomFiltre(compris.filtre)}</Chip>{compris.q ? <q translate="no">{compris.q}</q> : null}{compris.explication ? <span className="text-ink2" translate="no">{compris.explication}</span> : null}
        {compris.avert.map((a, i) => <Chip key={i} tone="warn">{a}</Chip>)}<span className="text-xs text-ink2">La recherche s’exécute sur cet appareil.</span></div> : null}
    </div>
  );
}
function TabTrace() {
  const { db, R, toast, nav } = useApp();
  // recherche demandée par l'en-tête (« Tout voir dans Traçabilité ») : texte repris une fois, filtre « Tout »
  const demandeLire = () => { const q = typeof TRACE_RECHERCHE_DEMANDE !== 'undefined' && TRACE_RECHERCHE_DEMANDE.q ? String(TRACE_RECHERCHE_DEMANDE.q) : ''; const c = typeof TRACE_RECHERCHE_DEMANDE !== 'undefined' ? TRACE_RECHERCHE_DEMANDE.cible : null; if (q) { TRACE_RECHERCHE_DEMANDE.q = ''; TRACE_RECHERCHE_DEMANDE.cible = null; } return { q, cible: c || null }; };
  const [demande, setDemande] = useState(() => ({ ...demandeLire(), n: 0 }));
  const n0 = demande.q ? { vue: 'etapes', filtre: 'tout' } : traceNavDe(nav && nav.sub) || { vue: 'etapes', filtre: 'tout' }; // « Recherche » d'abord (0.28.0-alpha.1 : « Toutes les étapes »)
  const [vue, setVue] = useState(n0.vue); const [filtre, setFiltre] = useState(n0.filtre || 'tout');
  const premier = useRef(true);
  useEffect(() => {
    if (premier.current) { premier.current = false; return; } // montage : déjà lu ci-dessus
    const dm = demandeLire(); if (dm.q) { setVue('etapes'); setFiltre('tout'); setDemande((d) => ({ ...dm, n: d.n + 1 })); return; }
    const x = traceNavDe(nav && nav.sub); if (x) { setVue(x.vue); if (x.filtre) setFiltre(x.filtre); }
  }, [nav]);
  const mode = vue === 'etapes' ? (filtre === 'tout' ? 'etapes' : filtre) : vue; // mode de recherche d'avant 0.48 (etapes, intrant, cru, parcelle, apporteur, echelle…)
  const [prod, setProd] = useState(''); const [arrs, setArrs] = useState([]);
  const [cru, setCru] = useState(''); const [app, setApp] = useState(''); const [parc, setParc] = useState(''); const [ech, setEch] = useState(() => echTop() || 'grand');
  const [printing, setPrinting] = useState(false); const ref = useRef(null);
  // recherche posée en langage courant (IA12) : filtre, élément retrouvé sur l'appareil, texte à chercher
  const iaAppliquer = (x) => {
    if (x.filtre === 'echelle') { setVue('echelle'); if (x.ech) setEch(x.ech); return; }
    setVue('etapes'); setFiltre(x.filtre);
    if (x.filtre === 'tout') setDemande((d) => ({ q: x.q, n: d.n + 1 }));
    if (x.filtre === 'intrant') { setProd(x.prod); setArrs(x.arrs || []); }
    if (x.filtre === 'cru') setCru(x.cru); if (x.filtre === 'parcelle') setParc(x.parc); if (x.filtre === 'apporteur') setApp(x.app);
  };
  const nonConf = useMemo(() => lotsNonConformes(db, R, true), [db, R]); const nNonConf = nonConf.filter((x) => x.alertes.some(confCompte)).length; /* 0.142.0-alpha.1 : ni informations ni alertes écartées */ // 0.40.0-alpha.1
  const prods = db.produits.filter((p) => db.arrivages.some((a) => a.produitId === p.id)).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const res = useMemo(() => {
    if (mode === 'intrant') return prod ? traceIntrant(db, R, { produitId: prod, arrivageIds: arrs }) : null;
    if (mode === 'cru') return cru ? traceOrigin(db, R, 'cru', cru) : null;
    if (mode === 'apporteur') return app ? traceOrigin(db, R, 'apporteur', app) : null;
    if (mode === 'parcelle') return parc ? traceOrigin(db, R, 'parcelle', parc) : null;
    if (mode !== 'echelle') return null;
    return traceOrigin(db, R, 'echelle', ech);
  }, [db, R, mode, prod, arrs, cru, app, parc, ech]);
  const subject = mode === 'intrant' ? (prod ? `${prodOf(db, prod).nom}${arrs.length ? ` · lot(s) ${arrs.map((a) => arrOf(db, a).numLot).join(', ')}` : ' · tous lots fournisseurs'}` : '') : mode === 'cru' ? (cru ? `Cru ${cruName(db, cru)} (${eLabel(cruEchelle(db, cru))})` : '') : mode === 'apporteur' ? (app ? `Apporteur ${apporteurName(db, app)}` : '') : mode === 'parcelle' ? (parc ? `Parcelle ${parcelleName(db, parc)} (${cruName(db, ((db.parcelles || []).find((x) => x.id === parc) || {}).cruId)})` : '') : `${ECH.nom} : ${eLabel(ech)}`;
  const csv = async () => {
    if (!res) return;
    const rows = [['Recherche', subject], [], ['Lot', 'Désignation', 'Stade', 'Lien', 'Part estimée (%)', 'Volume en stock (hL)', 'Flacons', 'Contenants']];
    res.lots.forEach((r) => rows.push([r.lot.code, r.lot.designation, stadeLabel(db, (R.lots[r.lot.id] || r.lot).stade), r.direct === undefined ? '' : r.direct ? 'direct' : 'assemblage', r2(r.share * 100), r2(r.vol / 100), r.bottles || '', r.conts.map((c) => contName(db, c)).join(' + ')]));
    if (res.finis.length) { rows.push([], ['Lot fini', 'Désignation', 'Date', 'Flacons', 'Part estimée (%)']); res.finis.forEach((f) => rows.push([f.fini.code, f.fini.designation, f.fini.date, f.fini.nb, r2(f.share * 100)])); }
    if (mode === 'intrant' && liv.length) { rows.push([], LIV_ENTETES); liv.forEach((x) => rows.push([x.date, x.lot, x.designation, x.tiers, x.doc, x.volL == null ? '' : r2(x.volL / 100), x.nb == null ? '' : x.nb])); }
    const r = await saveFile(`oenotrack-tracabilite-${todayISO()}.csv`, toCSV(rows), 'text/csv'); if (r.ok) toast('Export CSV enregistré.'); else if (!r.declined) toast(failMsg(r), 'bad');
  };
  const titreFiche = mode === 'intrant' ? 'Fiche de rappel d’un lot d’intrant' : 'Fiche d’origine des lots'; // 0.187.0-alpha.1 (T11) : plus le même titre que le rapport modulaire
  const liv = useMemo(() => (mode === 'intrant' && res ? regLivraisons(db, R, res) : []), [db, R, mode, res]); // (T03) destinataires livrés
  const out = useReportOutput(ref, `oenotrack-origine-et-rappel-${todayISO()}`, { numeros: true });
  const Body = () => !res ? <Empty>{mode === 'intrant' ? 'Choisissez un produit (et éventuellement ses n° de lots fournisseurs) pour retrouver tous les lots qui peuvent le contenir.' : 'Choisissez l’élément à tracer.'}</Empty> : (
    <div className="space-y-5">
      <div className="grid4">
        {mode === 'intrant' ? <><Kpi label="Ajouts trouvés" value={fmt(res.apps.length)} sub={`${res.arrs.length} lot(s) fournisseur(s)`} /><Kpi label="Lots concernés" value={fmt(res.tot.nLots)} sub={`${res.lots.filter((l) => l.direct).length} directs · ${res.lots.filter((l) => !l.direct).length} par assemblage`} tone={res.tot.nLots ? 'bad' : undefined} /></>
          : <><Kpi label={mode === 'echelle' ? 'Raisins / moûts' : 'Raisin reçu'} value={`${fmt(res.tot.kg)} kg`} sub={`${res.raisins.length} apport(s) · ${fmtL(res.tot.lMout)} de moût`} /><Kpi label="Lots concernés" value={fmt(res.tot.nLots)} /></>}
        <Kpi label="Volume en cuve concerné" value={fmtL(res.tot.vol)} sub={`dont ≈ ${fmtL(res.tot.volExpo)} issus de l’élément`} />
        <Kpi label="Flacons" value={fmt(res.tot.bottles + (mode === 'intrant' ? 0 : 0))} sub={res.finis.some((f) => f.fini.mise) ? `${res.finis.length} lot(s) fini(s) · ${fmt(sum(res.finis, (f) => f.fini.nb))} bt dégorgées ou mises en flacons` : `${res.finis.length} lot(s) fini(s) · ${fmt(sum(res.finis, (f) => f.fini.nb))} bt dégorgées`} />
      </div>
      {mode === 'intrant' ? <Sec title="Lots fournisseurs (arrivages)"><TblCartes data-trace-tbl="" rows={res.arrs} cols={[{ h: 'N° lot', r: (x) => <b>{x.a.numLot}</b> }, { h: 'Reçu le', r: (x) => fmtDate(x.a.date) }, { h: 'DDM', cls: 'hm', r: (x) => fmtDate(x.a.dluo) }, { h: 'Reçu', cls: 'r', r: (x) => <span className="num">{fmt(x.recu, 2)}</span> }, { h: 'Utilisé', cls: 'r', r: (x) => <span className="num">{fmt(x.utilise, 2)}</span> }, { h: 'Restant', cls: 'r', r: (x) => <span className="num">{fmt(x.reste, 2)} {prodOf(db, prod).unite}</span> }, { h: 'Ajouts', cls: 'r', r: (x) => x.nApps }]} /></Sec> : null}
      {mode !== 'intrant' && (res.raisins.length || res.mouts.length) ? <Sec title="Entrées d’origine (raisins et moûts)"><TblCartes data-trace-tbl="" rows={[...res.raisins.map((r) => ({ id: 'r' + r.id, date: r.date, nat: 'Raisin', cep: r.cepageId, cepTxt: apportCepageTexte(db, r), cru: r.cruId, ap: r.apporteurId, q: `${fmt(r.kg)} kg` })), ...res.mouts.map((m, i) => ({ id: 'm' + i, date: m.op.date, nat: `Moût${m.e.fractionId ? ` · ${fracLabel(db, m.e.fractionId)}` : ''}${m.e.compartiment ? ` · ${m.e.compartiment}` : ''}${m.op.immat ? ` · ${m.op.immat}` : ''}`, cep: m.e.cepageId, cru: m.e.cruId, apTxt: ligneApporteursNoms(db, m.e, m.op), q: fmtL(m.e.volL) }))]} cols={[
        { h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Nature', r: (x) => x.nat }, { h: 'Cépage', r: (x) => x.cepTxt || lbl(db, 'cepages', x.cep) }, { h: 'Cru', r: (x) => (x.cru ? <CruBadge id={x.cru} /> : '—') }, { h: 'Partenaire(s)', cls: 'hm', r: (x) => x.apTxt || (x.ap ? apporteurName(db, x.ap) : '—') }, { h: 'Quantité', cls: 'r', r: (x) => <span className="num">{x.q}</span> }]} /></Sec> : null}
      <Sec title="Lots pouvant contenir cet élément" right={<span className="text-xs text-ink2">part estimée au prorata des volumes engagés</span>}><TraceLotsTable rows={res.lots} showApps={mode === 'intrant'} /></Sec>
      <Sec title={traceFinisTitre(res.finis)}><TblCartes data-trace-tbl="" rows={res.finis} empty="Aucun lot fini concerné." cols={[{ h: 'Lot fini', r: (f) => <b>{f.fini.code}</b> }, { h: 'Désignation', cls: 'hm', r: (f) => f.fini.designation }, { h: traceFinisDate(res.finis), r: (f) => fmtDate(f.fini.date) }, { h: 'Flacons', cls: 'r', r: (f) => <span className="num">{fmt(f.fini.nb)}</span> }, { h: 'Part estimée', cls: 'r', r: (f) => <span className="num">{pct(f.share)}</span> }, { h: 'Via', r: (f) => (f.via ? <LotLink id={f.via} /> : '—') }]} /></Sec>
      {mode === 'intrant' ? <Sec title={`Destinataires livrés (${uniq(liv.map((x) => x.tiers).filter(Boolean)).length})`} right={<span className="text-xs text-ink2">depuis le premier ajout de cet intrant</span>}><div data-trace-livraisons={liv.length}><TblCartes data-trace-tbl="" rows={liv} empty="Aucune sortie ni expédition des lots concernés." cols={[{ h: 'Date', r: (x) => fmtDate(x.date) }, { h: 'Destinataire', r: (x) => (x.tiers ? <b translate="no">{x.tiers}</b> : <Chip tone="warn">non renseigné</Chip>) }, { h: 'Quantité', cls: 'r', r: (x) => <span className="num">{regLivQte(x)}</span> }, { h: 'Document', r: (x) => (x.doc ? <span translate="no">{x.doc}</span> : '—') }, { h: 'Lot', r: (x) => <span translate="no">{[x.lot, x.designation].filter(Boolean).join(' · ')}</span> }, { h: 'Opération', cls: 'hm', r: (x) => x.op }]} /></div></Sec> : null}
    </div>
  );
  return (
    <div>
      <SubNav value={vue} onChange={setVue} items={[{ id: 'etapes', label: '🔎 Recherche' }, { id: 'echelle', label: ECH.nom }, { id: 'conformite', label: '⚖ Conformité réglementaire', badge: nNonConf || null, tone: 'bad', badgeTitre: `${nNonConf} lot(s) non conforme(s)` }, { id: 'audit', label: '🧾 Mode audit' }, { id: 'rapports', label: '🖨 Rapports imprimables' }]} />
      {vue === 'etapes' || vue === 'echelle' ? <IaRechercheChamp onAppliquer={iaAppliquer} /> : null}
      {vue === 'etapes' ? <div className="trace-filtres mb-3" role="group" aria-label="Filtre de la recherche" data-trace-filtres="">{TRACE_FILTRES.map((x) => <button key={x.id} type="button" className={cx('trf', filtre === x.id && 'on')} aria-pressed={filtre === x.id} title={x.aide} onClick={() => setFiltre(x.id)} data-trace-filtre={x.id}>{x.label}</button>)}</div> : null}
      {mode === 'etapes' ? <TraceEtapes key={demande.n} qInit={demande.q} cibleInit={demande.cible} /> : mode === 'conformite' ? <ConformiteRegistre liste={nonConf} /> : mode === 'audit' ? <AuditsView /> : mode === 'rapports' ? <RapportsPanel onRecherche={() => { setVue('etapes'); setFiltre('tout'); }} /> : <>
        <div className="panel mb-5">
        {mode === 'intrant' ? <div className="grid2">
          <Field label="Produit (intrant)"><SI value={prod} onChange={(v) => { setProd(v); setArrs([]); }} placeholder="Choisir le produit…" options={prods.map((p) => ({ value: p.id, label: `${p.nom} (${CATEGORIES[p.categorie]})` }))} /></Field>
          <Group label="N° de lots fournisseurs concernés (aucun coché = tous)">{prod ? <div className="flex flex-wrap gap-x-4 gap-y-1">{db.arrivages.filter((a) => a.produitId === prod).map((a) => <Check key={a.id} checked={arrs.includes(a.id)} onChange={() => setArrs(arrs.includes(a.id) ? arrs.filter((x) => x !== a.id) : [...arrs, a.id])} label={`${a.numLot} (${fmtDate(a.date)})`} />)}</div> : <div className="help">Choisissez d’abord un produit.</div>}</Group>
        </div> : mode === 'cru' ? <Field label="Cru (village)"><CruSelect value={cru} onChange={setCru} allowAdd={false} includeHidden /></Field>
          : mode === 'parcelle' ? <Field label="Parcelle" help={(db.parcelles || []).length ? undefined : 'Aucune parcelle : ajoutez-les dans Paramètres › Vignoble › Parcelles.'}><ParcelleSelect value={parc} onChange={setParc} allowAdd={false} /></Field>
          : mode === 'apporteur' ? <Field label="Partenaire (apporteur, vendeur de vins)"><ApporteurSelect value={app} onChange={setApp} allowAdd={false} /></Field>
            : <div className="flex flex-wrap gap-2">{ECHELLES.slice().reverse().map((e) => <Btn key={e.id} kind={ech === e.id ? 'primary' : undefined} onClick={() => setEch(e.id)}>{e.label}</Btn>)}</div>}
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="help mr-auto">{mode === 'intrant' ? 'Recherche descendante : ajouts directs, puis tous les assemblages, cuvées de tirage et lots finis issus de ces lots.' : 'Recherche à partir de la composition calculée de chaque lot (raisins et moûts → pressées → assemblages → tirage).'}</span>
          <Btn disabled={!res} onClick={csv}>⬇ Exporter (CSV)</Btn><Btn disabled={!res} onClick={() => setPrinting(true)}>🖨 Fiche imprimable</Btn>
        </div>
      </div>
      {Body() /* 0.38.0-alpha.3 : appelée, plus montée comme composant (recréé à chaque rendu) */}</>}
      {printing && res ? <Sheet wide title={titreFiche} sub={subject} onClose={() => setPrinting(false)} footer={<><BoutonsSortie out={out} /></>}>
        <div ref={ref} className="report"><ReportHead title={titreFiche} sub={subject} />
          <div className="rpt-item">
            <h2>Synthèse</h2><table><tbody><tr><th>Lots concernés</th><td>{res.lots.length}</td><th>Volume en cuve</th><td>{fmtL(res.tot.vol)}</td></tr><tr><th>Flacons sur lattes</th><td>{fmt(res.tot.bottles)}</td><th>Lots finis</th><td>{res.finis.length} ({fmt(sum(res.finis, (f) => f.fini.nb))} bt)</td></tr></tbody></table>
            {mode === 'intrant' ? <><h3>Lots fournisseurs</h3><RTable head={['N° lot', 'Reçu le', 'DDM', 'Reçu', 'Utilisé', 'Restant']} rows={res.arrs.map((x) => [x.a.numLot, fmtDate(x.a.date), fmtDate(x.a.dluo), fmt(x.recu, 2), fmt(x.utilise, 2), fmt(x.reste, 2)])} /></> : null}
            <h3>Lots concernés</h3><RTable head={['Lot', 'Désignation', 'Lien', 'Part estimée', 'Stock', 'Contenants']} rows={res.lots.map((r) => [r.lot.code, r.lot.designation, r.direct === undefined ? '' : r.direct ? 'direct' : 'assemblage', pct(r.share, 1), `${r.vol > 0.5 ? fmtL(r.vol) : ''}${r.bottles ? ` ${fmt(r.bottles)} bt` : ''}`, r.conts.map((c) => contName(db, c)).join(', ')])} />
            <h3>Lots finis</h3><RTable head={['Lot fini', 'Désignation', traceFinisDate(res.finis), 'Flacons', 'Part estimée']} rows={res.finis.map((f) => [f.fini.code, f.fini.designation, fmtDate(f.fini.date), fmt(f.fini.nb), pct(f.share)])} empty="Aucun." />
            {mode === 'intrant' ? <><h3>Destinataires livrés</h3><RTable head={['Date', 'Destinataire', 'Quantité', 'Document', 'Lot', 'Opération']} rows={liv.map((x) => [fmtDate(x.date), x.tiers || 'non renseigné', regLivQte(x), x.doc || '—', [x.lot, x.designation].filter(Boolean).join(' · '), x.op])} empty="Aucune sortie ni expédition des lots concernés." /></> : null}
          </div></div>
      </Sheet> : null}
    </div>
  );
}
TABS_REG.trace = TabTrace;
