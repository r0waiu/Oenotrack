/* ============ CONTRÔLES : UN DOSSIER PAR PUBLIC, CONTRÔLE SUR PLACE (0.190.0-alpha.1) ============
   Lot 4 de la refonte Traçabilité et Registres (docs/audit-tracabilite/RAPPORT.md, § 5 ; relevé B, § 2 et 3) :
   - un dossier prêt par public (CTRL_PUBLICS) : administrations et organismes (douane, DGCCRF, organisme de contrôle de l'appellation, bio,
     Demeter, hygiène) et partenaires (client ou acheteur, courtier, prestataire, expert-comptable, conseiller) ; ses pièces sont
     celles du mode audit (27-audits.js), les registres, et des pièces propres (CTRL_PIECES, identifiants « c_… ») calculées ici ;
     un partenaire ne reçoit que ce qui concerne sa livraison, son lot ou son chantier ; ce qui manque est dit (ctrlManques) ;
   - un contrôle préparé, ouvert sur place ou partagé est un audit (db.audits) avec ces champs en plus : public, cible { type, id },
     surPlace [{ ouvertLe, ouvertPar, fermeLe?, fermePar? }] ; une version antérieure l'ouvre comme un audit du type le plus proche ;
   - contrôle sur place : état de cet appareil (CTRL_ETAT_CLE, jamais dans la base) — l'application ne montre alors que l'écran du contrôle ;
     avec identifiants, fermer verrouille la session ; sans identifiants, un code choisi à l'ouverture (empreinte seulement). Il organise la
     consultation, il ne protège pas d'une personne laissée seule devant le poste ;
   - tout ce qui touche à la douane ou à la répression des fraudes est expérimental (règle de 16yb-docs-experimentaux.js). */
const CTRL_GROUPES = [['organismes', 'Administrations et organismes'], ['partenaires', 'Vos partenaires']];
// cible : ce que le dossier concerne ; periode : période proposée ; base : type d'audit d'origine (lu par les versions antérieures)
const CTRL_PUBLICS = [
  { id: 'douane', groupe: 'organismes', nom: 'Douane', icone: '🏛', base: 'douanes', exp: true, aide: 'Entrées, sorties, manipulations, stocks et récipients, avec les documents qui les accompagnent.',
    pieces: ['identite', 'entrees_sorties', 'apports', 'operations', 'enrichissement', 'sorties', 'stocks', 'c_recipients', 'bilan', 'lotsfinis', 'mises', 'c_declarations'] },
  { id: 'dgccrf', groupe: 'organismes', nom: 'Répression des fraudes (DGCCRF)', icone: '⚖', base: 'douanes', exp: true, aide: 'Origine et composition des vins, pratiques, doses, enrichissement, SO₂ et allergènes.',
    pieces: ['identite', 'apports', 'operations', 'enrichissement', 'intrants', 'arrivages', 'intrants_fiches', 'analyses', 'so2', 'c_allergenes', 'lotsfinis', 'mises', 'sorties'] },
  { id: 'aoc', groupe: 'organismes', nom: 'Organisme de contrôle (appellation)', icone: '🏷', base: 'aoc', aide: 'Pesées, pressoir, pratiques, durées sur lattes et plan de cave demandés par le cahier des charges.',
    pieces: ['identite', 'pesees', 'carnet', 'apports', 'operations', 'intrants', 'lotsfinis', 'lattes', 'analyses', 'declassements', 'stocks', 'c_recipients', 'tracabilite', 'c_declarations'] },
  { id: 'bio', groupe: 'organismes', nom: 'Certificateur bio', icone: '🌿', base: 'bio', aide: 'Bilan matière, intrants et certificats des fournisseurs, séparation des lots, nettoyages, traçabilité.',
    pieces: ['identite', 'c_bilan_bio' /* 0.203.0-alpha.1 (audit L5-12) */, 'bilan', 'apports', 'intrants', 'arrivages', 'intrants_fiches', 'c_fournisseurs', 'c_conformite', 'declassements', 'so2', 'tracabilite', 'c_rappels', 'hygiene', 'sorties'] },
  { id: 'demeter', groupe: 'organismes', nom: 'Demeter', icone: '🌙', base: 'demeter', aide: 'Les pièces du bio, plus les pratiques de vinification et la conformité au cahier des charges Demeter.',
    pieces: ['identite', 'c_bilan_bio', 'bilan', 'apports', 'operations', 'intrants', 'arrivages', 'intrants_fiches', 'c_fournisseurs', 'c_conformite', 'so2', 'declassements', 'tracabilite', 'c_rappels', 'sorties'] },
  { id: 'hygiene', groupe: 'organismes', nom: 'Services d’hygiène', icone: '🧽', base: 'haccp', aide: 'Plan de nettoyage, enregistrements, produits, matériel, retrait et rappel d’un lot.',
    pieces: ['identite', 'plan_hygiene', 'hygiene', 'produits_hygiene', 'stock_hygiene', 'fiches', 'produits_maintenance', 'equipements', 'intrants', 'arrivages', 'c_allergenes', 'tracabilite', 'c_rappels', 'operateurs'] },
  { id: 'client', groupe: 'partenaires', nom: 'Client ou acheteur', icone: '🤝', base: 'aoc', cible: 'livraison', aide: 'Une livraison : lots, quantités, document, analyses, allergènes et certificats. Rien des autres clients.',
    pieces: ['c_livraison', 'c_fiche_lot', 'c_analyses_lot', 'c_allergenes_lot', 'c_certificats'] },
  { id: 'courtier', groupe: 'partenaires', nom: 'Courtier', icone: '🍷', base: 'aoc', cible: 'lot', aide: 'La fiche d’un lot sur une page : volume, appellation, cépages, analyses récentes. Aucune donnée interne.',
    pieces: ['c_fiche_lot', 'c_analyses_lot'] },
  { id: 'prestataire', groupe: 'partenaires', nom: 'Prestataire (tirage, mise)', icone: '🏭', base: 'aoc', cible: 'chantier', aide: 'Un chantier : ordre de travail, lots, formats, matières et analyses des vins.',
    pieces: ['c_chantier', 'c_chantier_analyses'] },
  { id: 'comptable', groupe: 'partenaires', nom: 'Expert-comptable', icone: '📒', base: 'douanes', periode: 'annee', aide: 'Un exercice : stocks à l’ouverture et à la clôture, mouvements, achats d’intrants, vins de tiers à part.',
    pieces: ['identite', 'c_stock_ouverture', 'c_stock_cloture', 'bilan', 'entrees_sorties', 'sorties', 'arrivages', 'c_stock_intrants', 'c_tiers'] },
  { id: 'oenologue', groupe: 'partenaires', nom: 'Conseiller', icone: '🔬', base: 'aoc', aide: 'Suivi des lots, fermentations, analyses, intrants et doses, dégustations.',
    pieces: ['c_suivi_lots', 'c_fermentations', 'analyses', 'intrants', 'c_conformite', 'degustations'] },
];
// pièces propres et registres absents des pièces du mode audit : [id, nom]
const CTRL_PIECES = [
  ['enrichissement', 'Enrichissements'], ['mises', 'Mises en flacons'], ['degustations', 'Dégustations'], ['contenants', 'Contenants'],
  ['c_recipients', 'Récipients : contenance et contenu'], ['c_declarations', 'Déclarations et documents de la période'], ['c_allergenes', 'Allergènes des lots en cave'],
  ['c_fournisseurs', 'Certificats et attestations des fournisseurs d’intrants'], ['c_conformite', 'Conformité des lots'], ['c_rappels', 'Rappels, exercices de traçabilité et lots bloqués'],
  ['c_livraison', 'Livraison'], ['c_fiche_lot', 'Fiche du lot'], ['c_analyses_lot', 'Analyses du lot'], ['c_allergenes_lot', 'Allergènes du lot'], ['c_certificats', 'Certification du lot'],
  ['c_chantier', 'Ordre de travail'], ['c_chantier_analyses', 'Analyses des vins du chantier'], ['c_stock_ouverture', 'Stocks à l’ouverture de l’exercice'], ['c_stock_cloture', 'Stocks à la clôture de l’exercice'],
  ['c_stock_intrants', 'Intrants en stock à la clôture'], ['c_tiers', 'Vins appartenant à des tiers'], ['c_suivi_lots', 'Suivi des lots'], ['c_fermentations', 'Fermentations en cours'], ['c_bilan_bio', 'Bilan matière par revendication (bio)'],
];
// pièces douanières : expérimentales même dans un dossier qui ne l'est pas (même liste que les registres douaniers de 0.187)
const CTRL_DOUANIERES = ['entrees_sorties', 'apports', 'enrichissement', 'mises', 'sorties', 'stocks', 'bilan', 'c_recipients', 'c_declarations', 'c_stock_ouverture', 'c_stock_cloture'];
const ctrlPieceNom = (id) => (CTRL_PIECES.find((p) => p[0] === id) || [])[1] || '';
const ctrlPropre = (id) => /^c_/.test(String(id || '')) && !!ctrlPieceNom(id);
const ctrlPublic = (id) => CTRL_PUBLICS.find((p) => p.id === id) || null;
// document douanier : expérimental tant que le code ne porte pas son approbation (celui des registres douaniers quand il existe, sinon la DRM)
const ctrlExpId = () => (docExpDef('registresDouaniers') ? 'registresDouaniers' : 'drm');
const ctrlExp = (oui) => !!oui && docExpEstExperimental(ctrlExpId());
const ctrlPieceExp = (pub, id, regs) => ctrlExp((pub && pub.exp) || CTRL_DOUANIERES.includes(id) || (typeof regExperimental === 'function' && regExperimental(id)) || ((regs || []).find((r) => r && r.id === id) || {}).groupe === 'exiges');

/* ---------- cibles ---------- */
const ctrlLivrable = (x) => !!x.tiers && (x.type === 'expedition' || x.type === 'casse' || (x.type === 'sortie' && !/^(perte|destruction|distillerie|vinaigrerie|consommation_interne|envoi_prestation)$/.test(x.sousType || '')));
// livraisons, de la plus récente à la plus ancienne : [{ id (stable), date, tiers, lot, designation, volL, nb, doc, lotId, finiId }]
function ctrlLivraisons(db, R) {
  return regSorties(db, R, () => true).filter(ctrlLivrable).map((x) => ({ ...x, id: String(x.id).startsWith('op:') ? String(x.id).split(':').slice(0, 2).join(':') : x.id })).reverse();
}
const ctrlLivraisonTexte = (x) => `${fmtDate(x.date)} · ${x.tiers} · ${x.lot || x.designation} · ${regLivQte(x)}`;
function ctrlChantiers(db) {
  return [...chantiersTirage(db).map((c) => ({ id: `t:${c.id}`, c, mise: false })), ...chantiersMise(db).map((c) => ({ id: `m:${c.id}`, c, mise: true }))]
    .sort((a, b) => String(b.c.dateDebut || '').localeCompare(String(a.c.dateDebut || ''))).map((x) => ({ ...x, texte: [x.c.numero, x.c.nom, x.c.dateDebut ? fmtDate(x.c.dateDebut) : ''].filter(Boolean).join(' · ') }));
}
// lots proposés au courtier : vins en cuve ou sur lattes, lots finis en stock
function ctrlLots(db, R) {
  const L = Object.values((R && R.lots) || {}).filter((l) => l && l.code && ((R.lotVol || {})[l.id] > 0.5 || (((R.tir || {})[l.id] || {}).nb > 0)) && !lotEstLies(l)).map((l) => ({ id: `lot:${l.id}`, texte: [l.code, l.designation].filter(Boolean).join(' · ') }));
  const F = (db.lotsFinis || []).filter((f) => f && f.id && finiStock(db, f.id) > 0).map((f) => ({ id: `fini:${f.id}`, texte: [f.code, f.designation].filter(Boolean).join(' · ') }));
  return [...L, ...F].sort((a, b) => frCompareNum(a.texte, b.texte));
}
const ctrlCiblesDe = (db, R, type) => (type === 'livraison' ? ctrlLivraisons(db, R).map((x) => ({ id: x.id, texte: ctrlLivraisonTexte(x) })) : type === 'lot' ? ctrlLots(db, R) : type === 'chantier' ? ctrlChantiers(db) : []);
// lot(s) d'une cible : { lotId, finiId, lots [ids], livraison?, chantier?, texte }
function ctrlCible(db, R, pub, id) {
  if (!pub || !pub.cible || !id) return null; const s = String(id);
  if (pub.cible === 'livraison') { const x = ctrlLivraisons(db, R).find((y) => y.id === s); return x ? { lotId: x.lotId, finiId: x.finiId || '', lots: x.lotId ? [x.lotId] : [], livraison: x, texte: ctrlLivraisonTexte(x) } : null; }
  if (pub.cible === 'chantier') { const x = ctrlChantiers(db).find((y) => y.id === s); if (!x) return null; const ops = x.mise ? chantierMises(db, x.c.id) : chantierTirages(db, x.c.id); return { lotId: '', finiId: '', lots: uniq(ops.flatMap((o) => (o.sources || []).map((y) => y.lotId || (((R.pinfo || {})[y.portionId]) || {}).lotId).filter(Boolean))), chantier: x, ops, texte: x.texte }; }
  const [k, i] = [s.slice(0, s.indexOf(':')), s.slice(s.indexOf(':') + 1)]; const x = blocCible(db, k, i); if (!x) return null; const lotId = k === 'fini' ? x.sourceLotId : x.id;
  return { lotId, finiId: k === 'fini' ? x.id : '', lots: [lotId], texte: [x.code, x.designation].filter(Boolean).join(' · ') };
}
// période proposée : campagne en cours, ou année civile pour un exercice comptable
function ctrlPeriode(db, pub, aujourdhui) {
  const t = aujourdhui || todayISO(); if (pub && pub.periode === 'annee') return { debut: `${t.slice(0, 4)}-01-01`, fin: `${t.slice(0, 4)}-12-31` };
  const c = campOf(db, t) || (db.campagnes || [])[0]; return c ? { debut: c.debut, fin: t < c.fin ? t : c.fin } : { debut: `${t.slice(0, 4)}-01-01`, fin: t };
}

/* ---------- pièces propres : [{ titre?, titres, lignes, vide? }] ---------- */
const ctrlHL = (L) => (num(L) > 0 ? r2(num(L) / 100) : '');
const ctrlPct = (p) => `${fmt(num(p) * 100, 1)} %`;
function ctrlCompTexte(db, R, lotId, cle, nom) { const c = (composition(db, R, lotId) || {})[cle] || {}; return Object.keys(c).filter((k) => c[k] > 0.005 && k !== '?').sort((a, b) => c[b] - c[a]).map((k) => `${nom(k)} ${ctrlPct(c[k])}`).join(', '); }
function ctrlAnalysesLot(db, lotId, jusqua) {
  const V = essaiDernieresLot(db, lotId, jusqua); return (db.analysesParams || []).filter((p) => p && V[p.id]).map((p) => [p.nom || p.id, `${fmt(V[p.id].v, p.dec != null ? p.dec : 2)}${p.unite ? ` ${p.unite}` : ''}`, V[p.id].date]);
}
// lot tiré, mis en flacons ou assemblé sans analyse : dernières analyses de ses vins d'origine directs
const ctrlAnalysesOrigine = (db, R, lotId, t) => (((R.lots || {})[lotId] || lotById(db, lotId) || {}).parentIds || []).map((p) => ({ titre: `Vin d’origine ${regLot(db, R, p)}`, titres: ['Paramètre', 'Dernière valeur', 'Date'], lignes: ctrlAnalysesLot(db, p, t) })).filter((x) => x.lignes.length);
// fiche d'un lot pour une personne extérieure : ni apporteur, ni parcelle, ni cuve, ni prix
function ctrlFicheLot(db, R, C, date) {
  const l = (R.lots || {})[C.lotId] || lotById(db, C.lotId); if (!l) return []; const f = C.finiId ? blocCible(db, 'fini', C.finiId) : null; const x = f || l;
  const app = lotAppellations(db, R, l.id).filter((a) => a.label && a.part >= 0.005).map((a) => (a.part > 0.995 ? a.label : `${a.label} ${ctrlPct(a.part)}`)).join(', '); const nb = f ? finiStock(db, f.id) : ((R.tir || {})[l.id] || {}).nb || 0; const vol = f ? 0 : (R.lotVol || {})[l.id] || 0;
  const L = [['N° de lot', x.code || ''], ['Désignation', x.designation || l.designation || ''], ['Appellation', app], ['Couleur', l.couleur ? couleurLabel(db, l.couleur) : ''], ['Millésime', millesimeAffiche(l.millesime) || ''], ['Revendication', (f && f.qualif) || l.qualif ? qLabel((f && f.qualif) || l.qualif) : ''],
    ['Cépages', ctrlCompTexte(db, R, l.id, 'cepages', (k) => lbl(db, 'cepages', k))], ['Crus', ctrlCompTexte(db, R, l.id, 'crus', (k) => cruName(db, k))], ['Dosage', f && hasNum(f.dosageGL) ? `${fmt(f.dosageGL, 1)} g/L` : ''], ['Volume (hL)', ctrlHL(vol)], ['Flacons', nb || ''], ['Stade', l.stade && !f ? stadeLabel(db, l.stade) : f ? 'Lot fini' : '']];
  const E = (db.echantillons || []).filter((e) => e && e.lotId === l.id && e.statut !== 'annule').map((e) => `${e.code} (${fmtDate(e.date)})`); if (E.length) L.push(['Échantillons', E.join(', ')]);
  return [{ titres: ['Rubrique', 'Valeur'], lignes: L.filter((y) => y[1] !== '' && y[1] != null), cle: 'fiche', date }];
}
const ctrlAllergenesLot = (db, R, lotId) => { const S = new Set(); intrantsForLots(db, R, [lotId], true).forEach((r) => allergenesDe(prodOf(db, r.produitId)).forEach((a) => S.add(allergeneCourt(a)))); return [...S].sort((a, b) => a.localeCompare(b, 'fr')); };
// certification de l'exploitation : codes d'agrément réglés avec les revendications bio (celle du lot, ou toutes)
const ctrlCertificats = (db, qualif) => ((db.lists || {}).qualifs || []).filter((q) => q && !q.masque && qualifEstBio(q) && (!qualif || q.id === qualif)).map((q) => [q.nom || q.label || q.id, q.codeAgrement || '', q.organisme || '']);
const ctrlQualif = (db, R, C) => (C.finiId ? (blocCible(db, 'fini', C.finiId) || {}).qualif : '') || ((R.lots || {})[C.lotId] || lotById(db, C.lotId) || {}).qualif || '-';
// stocks par catégorie de vin à une date ; les vins de tiers d'après leurs comptes
function ctrlStocks(db, R, date, aujourdhui) {
  const s = situation(db, R, date, aujourdhui); const C = pcStockPhysique(s.db, s.R); const L = Object.values(C).sort((a, b) => pcCatTexte(db, a.cat).localeCompare(pcCatTexte(db, b.cat), 'fr'));
  return [{ titre: `Stock au ${fmtDate(date)}`, titres: ['Catégorie', 'Lots', 'Volume (hL)', 'Flacons'], lignes: L.map((o) => [pcCatTexte(db, o.cat), o.cibles.map((c) => c.code).filter(Boolean).join(', '), ctrlHL(o.volL), o.nb || '']), vide: 'Aucun stock à cette date.', total: true }];
}
const ctrlPeriodeDrm = (p) => (p.type === 'A' ? `campagne ${(p.campagne || {}).nom || ''}` : `${String(p.mois).padStart(2, '0')}/${p.annee}`);
// déclarations et documents enregistrés dont la période ou la date tombe entre les deux dates
function ctrlDeclarations(db, du, au) {
  const L = []; const dans = (d) => isoOK(d) && d >= du && d <= au; const etat = (d) => (d.statut === 'deposee' || d.statut === 'depose' ? 'déposée' : 'brouillon') + (d.rangeLe ? ', rangée' : '');
  (db.drmDeclarations || []).forEach((d) => { const p = d && drmPeriode(db, d.periode); if (p && p.d1 <= au && p.d2 >= du) L.push([d.deposeeLe || p.d2, 'DRM', ctrlPeriodeDrm(p), 'déposée', '']); });
  const A = [['titresMouvement', 'Titre de mouvement'], ['declarationsTirage', 'Déclaration de tirage'], ['declarationsRemise', 'Remise en cercle'], ['declarationsTransvasage', 'Transvasement'], ['declarationsRecolte', 'Déclaration de récolte'], ['declarationsProduction', 'Déclaration de production']];
  A.forEach(([k, nom]) => (db[k] || []).forEach((d) => { if (d && dans(d.date)) L.push([d.date, nom, d.numero || (k === 'titresMouvement' ? String(d.type || '').toUpperCase() : ''), etat(d), d.reference || '']); }));
  return L.sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}
function ctrlChantierTables(db, R, C) {
  const { c, mise } = C.chantier; const F = {}; const B = mise ? chantierMiseBilan(db, R, c.id) : chantierBilan(db, R, c.id); const presta = c.realisation === 'prestataire' ? ((db.fournisseurs || []).find((x) => x && x.id === c.prestataireId) || {}).nom || '' : '';
  const L = [['Chantier', [c.numero, c.nom].filter(Boolean).join(' · ')], ['Nature', mise ? 'Mise en flacons' : 'Tirage'], ['Du', c.dateDebut ? fmtDate(c.dateDebut) : ''], ['Au', c.dateFin ? fmtDate(c.dateFin) : ''], ['Prestataire', presta], ['Notes', c.notes || '']].filter((x) => x[1]);
  const nomF = (id) => (tirageFormat(id) || {}).label || id || ''; const lignes = C.ops.length ? C.ops.map((o) => [regLot(db, R, o.lotId) || (o.lotSpec || {}).code || '', o.date, (o.sources || []).map((s) => regLot(db, R, s.lotId || (((R.pinfo || {})[s.portionId]) || {}).lotId)).filter(Boolean).join(' + '), tirageFormatsDe(o).map((f) => `${fmt(f.nb)} × ${nomF(f.format)}`).join(', '), num(o.nbBouteilles) || '', ctrlHL(tirageVolFormats(tirageFormatsDe(o)))])
    : (c.cuvees || []).map((v) => [v.nom || '', c.dateDebut || '', (v.sources || []).map((s) => regLot(db, R, s.lotId)).filter(Boolean).join(' + '), (v.formats || []).map((f) => `${fmt(f.nb)} × ${nomF(f.format)}`).join(', '), sum(v.formats || [], (f) => num(f.nb)) || '', '']);
  C.ops.forEach((o) => [...tirageFournituresDe(db, o).map((x) => [x.produitId, x.arrivageId, x.qty]), ...(o.lignes || []).filter((x) => x && !x.fourniture).map((x) => [x.produitId, x.arrivageId, x.qty])].forEach(([p, a, q]) => { if (!p) return; const k = `${p}|${a || ''}`; F[k] = F[k] || { p, a, q: 0 }; F[k].q += num(q); }));
  return [{ titres: ['Rubrique', 'Valeur'], lignes: L, cle: 'fiche' }, { titre: C.ops.length || !(c.cuvees || []).length ? 'Lots' : 'Cuvées prévues', titres: ['Lot', 'Date', 'Vins mis en œuvre', 'Formats', 'Flacons', 'Volume (hL)'], lignes, vide: 'Aucun lot ni aucune cuvée prévue.', total: true },
    { titre: 'Matières et intrants', titres: ['Produit', 'N° de lot du fournisseur', 'Quantité', 'Unité'], lignes: Object.values(F).map((x) => [prodOf(db, x.p).nom || '', (blocCible(db, 'arrivage', x.a) || {}).numLot || '', r2(x.q), prodOf(db, x.p).unite || '']), vide: 'Aucune matière enregistrée.' },
    ...(num(B && B.casse) > 0 ? [{ titres: ['Rubrique', 'Valeur'], lignes: [['Casse (flacons)', num(B.casse)]] }] : [])];
}
// tableaux d'une pièce ; o : { debut, fin, cible (ctrlCible), aujourdhui } ; null = pièce rendue par le mode audit ou par son registre
function ctrlTables(db, R, id, o) {
  const x = o || {}; const C = x.cible; const t = x.aujourdhui || todayISO(); const lots = (C && C.lots) || [];
  if (id === 'c_fiche_lot') return C && C.lotId ? ctrlFicheLot(db, R, C, t) : [];
  if (id === 'c_livraison') { const v = C && C.livraison; return v ? [{ cle: 'fiche', titres: ['Rubrique', 'Valeur'], lignes: [['Date', fmtDate(v.date)], ['Destinataire', v.tiers], ['Lot', v.lot], ['Désignation', v.designation], ['Volume (hL)', ctrlHL(v.volL)], ['Flacons', v.nb || ''], ['Document', v.doc]].filter((y) => y[1] !== '' && y[1] != null) }] : []; }
  if (id === 'c_analyses_lot' || id === 'c_chantier_analyses') return lots.map((l) => ({ titre: lots.length > 1 ? `Lot ${regLot(db, R, l)}` : '', titres: ['Paramètre', 'Dernière valeur', 'Date'], lignes: ctrlAnalysesLot(db, l, t), vide: 'Aucune analyse enregistrée.' })).flatMap((T, i) => (T.lignes.length ? [T] : [T, ...ctrlAnalysesOrigine(db, R, lots[i], t)]));
  if (id === 'c_allergenes_lot') return lots.map((l) => { const A = ctrlAllergenesLot(db, R, l); return { titres: ['Lot', 'Allergènes des intrants employés'], lignes: [[regLot(db, R, l), A.length ? A.join(', ') : 'Aucun allergène connu']] }; });
  if (id === 'c_allergenes') return [{ titres: ['Lot', 'Désignation', 'Allergènes des intrants employés'], lignes: Object.values(R.lots || {}).filter((l) => l && ((R.lotVol || {})[l.id] > 0.5 || (((R.tir || {})[l.id] || {}).nb > 0))).map((l) => [l.code || '', l.designation || '', ctrlAllergenesLot(db, R, l.id).join(', ')]).filter((r) => r[2]).sort((a, b) => frCompareNum(a[0], b[0])), vide: 'Aucun allergène connu dans les lots en cave.' }];
  if (id === 'c_certificats') return [{ titres: ['Revendication', 'Code d’agrément', 'Organisme certificateur'], lignes: C && C.lotId ? ctrlCertificats(db, ctrlQualif(db, R, C)) : ctrlCertificats(db).filter((y) => y[1]), vide: 'Ce lot n’est pas certifié en agriculture biologique.' }];
  if (id === 'c_recipients') { const s = situation(db, R, x.fin || t, t); return [{ titres: ['Contenant', 'Site', 'Type', 'Capacité (hL)', 'Volume (hL)', 'Lots'], total: true, lignes: (s.db.contenants || []).filter((c) => c && c.statut !== 'archive').map((c) => { const P = Object.values(s.R.portions || {}).filter((p) => p.contenantId === c.id && p.vol > 0.05); return [contName(db, c.id), c.siteId ? siteName(db, c.siteId) : '', (((db.lists || {}).typesContenant || []).find((y) => y.id === c.type) || {}).label || '', ctrlHL(c.volMax), ctrlHL(sum(P, (p) => p.vol)), uniq(P.map((p) => regLot(db, s.R, p.lotId))).join(', ')]; }).sort((a, b) => a[1].localeCompare(b[1], 'fr') || frCompareNum(a[0], b[0])), vide: 'Aucun contenant.' }]; }
  if (id === 'c_declarations') return [{ titres: ['Date', 'Document', 'N° ou période', 'État', 'Référence'], lignes: ctrlDeclarations(db, x.debut, x.fin), vide: 'Aucune déclaration enregistrée sur la période.' }];
  if (id === 'c_bilan_bio') return bbTables(db, x.debut, x.fin && x.fin < t ? x.fin : t);
  if (id === 'c_fournisseurs') { const L = fdDocs(db, 'intrants'); return [{ titres: ['Fournisseur', 'Document', 'Organisme', 'N°', 'Valable du', 'Valable jusqu’au', 'État'], lignes: L.map((d) => [(fdFournisseur(db, 'intrants', d.fournisseurId) || {}).nom || '', ((FD_TYPES.find((y) => y[0] === d.type) || [])[1]) || d.type || '', d.organisme || '', d.numero || '', d.debut || '', d.fin || '', CTRL_FD_ETATS[fdEtat(d, t)] || '']).sort((a, b) => a[0].localeCompare(b[0], 'fr')), vide: 'Aucun document de fournisseur enregistré.' }]; }
  if (id === 'c_conformite') { const L = lotsNonConformes(db, R, true).flatMap((y) => y.alertes.map((a) => [regLot(db, R, y.lotId || (y.lot || {}).id), refAlerteTexte(db, a), a.ecarte ? 'écartée avec un motif' : a.info ? 'information' : a.justifie ? 'justifiée' : 'à traiter'])); return [{ titres: ['Lot', 'Constat', 'État'], lignes: L, vide: 'Aucun écart relevé sur les lots.' }]; }
  if (id === 'c_rappels') return [{ titre: 'Rappels et exercices', titres: ['N°', 'Date', 'Nature', 'Lot recherché', 'Temps', 'Lots', 'Clients', 'Conclusion'], lignes: (db.rappels || []).filter(Boolean).map((r) => [r.numero || '', r.date || '', RAPPEL_TYPES[r.type] || '', r.titre || '', rappelDureeTexte(r.secondes), num((r.resultat || {}).lots), num((r.resultat || {}).clients), r.conclusion || r.motif || '']), vide: 'Aucun rappel ni exercice enregistré.' },
    { titre: 'Lots bloqués', titres: ['Lot', 'Nature', 'Motif', 'Bloqué le', 'Levé le', 'Emplois confirmés'], lignes: blocages(db).map((b) => [blocNom(db, b.kind, b.cibleId), BLOC_KINDS[b.kind], b.motif || '', String(b.le || '').slice(0, 10), b.leveLe ? String(b.leveLe).slice(0, 10) : '', blocageEmplois(db, b.id).length || '']), vide: 'Aucun lot bloqué.' }];
  if (id === 'c_chantier') return C && C.chantier ? ctrlChantierTables(db, R, C) : [];
  if (id === 'c_stock_ouverture') return ctrlStocks(db, R, addDays(x.debut, -1), t);
  if (id === 'c_stock_cloture') return ctrlStocks(db, R, x.fin < t ? x.fin : t, t);
  if (id === 'c_stock_intrants') { const s = situation(db, R, x.fin < t ? x.fin : t, t); return [{ titres: ['Produit', 'N° de lot du fournisseur', 'Reçu le', 'Reste', 'Unité'], lignes: (s.db.arrivages || []).filter((a) => a && arrivalRest(s.R, a) > 0.005).map((a) => [prodOf(db, a.produitId).nom || '', a.numLot || '', a.date || '', r2(arrivalRest(s.R, a)), prodOf(db, a.produitId).unite || '']).sort((a, b) => a[0].localeCompare(b[0], 'fr') || String(a[2]).localeCompare(String(b[2]))), vide: 'Aucun intrant en stock.' }]; }
  if (id === 'c_tiers') { const P = pcComptes(db, { date: x.fin }); return [{ titres: ['Partenaire', 'Catégorie', 'Volume (hL)', 'Flacons'], total: true, lignes: Object.keys(P).flatMap((p) => Object.values(P[p]).filter((s) => Math.abs(s.volL) > 0.5 || s.nb).map((s) => [regPartenaire(db, p), pcCatTexte(db, s.cat), r2(s.volL / 100), s.nb || ''])).sort((a, b) => a[0].localeCompare(b[0], 'fr')), vide: 'Aucun vin de tiers dans les comptes des partenaires.' }]; }
  if (id === 'c_suivi_lots') return [{ titres: ['Lot', 'Désignation', 'Stade', 'Cuves', 'Volume (hL)', 'Dernière analyse', 'SO₂ total (mg/L)', 'pH', 'TAV'], total: true, lignes: Object.values(R.lots || {}).filter((l) => l && (R.lotVol || {})[l.id] > 0.5).map((l) => { const V = essaiDernieresLot(db, l.id, t); const v = (k, n) => (V[k] ? fmt(V[k].v, n) : ''); const d = Object.values(V).map((y) => y.date).filter(Boolean).sort().pop() || ''; return [l.code || '', l.designation || '', l.stade ? stadeLabel(db, l.stade) : '', uniq(Object.values(R.portions || {}).filter((p) => p.lotId === l.id && p.vol > 0.05).map((p) => contName(db, p.contenantId))).join(', '), ctrlHL(R.lotVol[l.id]), d, v('so2t', 0), v('ph', 2), v('tav', 2)]; }).sort((a, b) => frCompareNum(a[0], b[0])), vide: 'Aucun vin en cuve.' }];
  if (id === 'c_fermentations') return [{ titres: ['Cuve', 'Lot', 'État', 'Densité', 'Température (°C)', 'Dernier relevé'], lignes: fermTableau(db, R, t).lignes.map((f) => [contName(db, f.contId), regLot(db, R, f.lotId), fermTableauEtatDef(f.etat).label, f.dernier && f.dernier.densite != null ? fmt(f.dernier.densite, 3) : '', f.temp ? fmt(f.temp.valeur, 1) : '', f.dernier ? f.dernier.date : '']), vide: 'Aucune fermentation en cours.' }];
  return null;
}
const CTRL_FD_ETATS = { valide: 'valable', bientot: 'à renouveler bientôt', expire: 'expiré', avenir: 'pas encore valable', sansDate: 'sans date de fin' };

/* ---------- dossier ---------- */
// type d'audit d'un contrôle : pièces du public, réglages du type d'origine
function ctrlModele(db, a) {
  const pub = ctrlPublic(a && a.public); if (!pub) return auditModele(db, a && a.modeleId); const m = auditModele(db, pub.base) || { points: [], reglages: {} };
  return { id: m.id, nom: pub.nom, icone: pub.icone, desc: pub.aide, points: pub.id === 'dgccrf' || pub.groupe === 'partenaires' ? [] : m.points || [], reglages: m.reglages || {}, pieces: pub.pieces };
}
// dossier d'un public : pièces dans l'ordre (registres à présenter ajoutés s'ils existent), ce qui manque
function ctrlDossier(db, R, s, regs, aujourdhui) {
  const pub = ctrlPublic(s && s.public); if (!pub) return null; const cible = pub.cible ? ctrlCible(db, R, pub, s.cible) : null; const o = { debut: s.debut, fin: s.fin, cible, aujourdhui };
  const plus = pub.groupe === 'organismes' && ['douane', 'dgccrf', 'aoc'].includes(pub.id) ? (regs || []).filter((r) => r && r.groupe === 'exiges' && !pub.pieces.includes(r.id)).map((r) => r.id) : [];
  const ids = [...pub.pieces, ...plus].filter((id) => ctrlPieceConnue(id, regs));
  return { pub, cible, o, pieces: ids.map((id) => ({ id, nom: ctrlPieceTitre(id, regs), exp: ctrlPieceExp(pub, id, regs) })), exp: ctrlExp(pub.exp), titre: `Dossier — ${pub.nom}`, sous: pub.cible ? (cible ? cible.texte : '') : `Période du ${fmtDate(s.debut)} au ${fmtDate(s.fin)}`, manques: pub.cible && !cible ? [] : ctrlManques(db, R, pub, o, regs) };
}
const ctrlPieceConnue = (id, regs) => ctrlPropre(id) || AUDIT_PIECES.some((p) => p[0] === id) || (regs || []).some((r) => r && r.id === id);
const ctrlPieceTitre = (id, regs) => ctrlPieceNom(id) || (AUDIT_PIECES.find((p) => p[0] === id) || [])[1] || ((regs || []).find((r) => r && r.id === id) || {}).title || id;
// ce qui manque ou reste à vérifier : [{ id, texte, tab?, sub? }] — dit sur l'appareil, jamais imprimé dans le dossier
function ctrlManques(db, R, pub, o, regs) {
  const L = []; const add = (id, texte, tab, sub) => L.push({ id, texte, ...(tab ? { tab, sub } : {}) }); const e = db.entreprise || {}; const P = pub.pieces; const C = o.cible; const t = o.aujourdhui || todayISO(); const dans = (d) => isoOK(d) && d >= o.debut && d <= o.fin; const org = pub.groupe === 'organismes';
  if (!String(e.nom || '').trim() || !String(e.adresse || '').trim()) add('identite', 'Nom ou adresse de la société non renseignés.', 'params', 'entreprise');
  if (org && !entrepriseIdentTexte(db)) add('identifiants', 'Aucun identifiant officiel renseigné (n° EVV, n° d’accise).', 'params', 'entreprise');
  if (['bio', 'demeter'].includes(pub.id) && !ctrlCertificats(db).some((y) => y[1])) add('certificats', 'Code d’agrément bio non renseigné : le certificat est à présenter à part.', 'params', 'listes');
  if (pub.id === 'client' && C && ctrlCertificats(db, ctrlQualif(db, R, C)).some((y) => !y[1])) add('certificats', 'Lot bio sans code d’agrément renseigné : le certificat est à joindre à part.', 'params', 'listes');
  if (P.includes('c_bilan_bio')) { const B = bilanBio(db, { debut: o.debut, fin: o.fin < t ? o.fin : t }); const bio = B ? B.lignes.filter((x) => x.bio) : []; const e2 = bio.filter((x) => Math.abs(x.ecartL) > 1).length; const sans = sum(bio, (x) => x.recu.tiers.filter((y) => !y.nom && y.L > 0.5).length); if (e2) add('bilanbio', `${e2} revendication(s) bio avec un écart à expliquer dans le bilan matière.`, 'registres', 'bilanbio'); if (sans) add('biosans', 'Du vin bio a été reçu sans fournisseur indiqué.', 'registres', 'bilanbio'); }
  if (P.includes('sorties')) { const S = regSorties(db, R, dans).filter((x) => x.type === 'expedition' || x.type === 'sortie'); const sd = S.filter((x) => !x.doc).length; const st = S.filter((x) => !x.tiers && x.type === 'expedition').length; if (sd) add('documents', `${sd} sortie(s) sans document d’accompagnement.`, 'registres', 'registres'); if (st) add('destinataires', `${st} expédition(s) sans destinataire.`, 'registres', 'registres'); }
  if (P.includes('sorties') && typeof tmTitresEnEcart === 'function') { const n = tmTitresEnEcart(db, o.debut, o.fin).length; if (n) add('titres', `${n} titre(s) de mouvement déposé(s) ne correspondent plus à la saisie corrigée ensuite.`, 'registres', 'titres'); } // 0.203.0-alpha.1 (audit L5-08)
  if (P.includes('arrivages')) { const n = (db.arrivages || []).filter((a) => a && dans(a.date) && !String(a.numLot || '').trim()).length; if (n) add('numlot', `${n} arrivage(s) d’intrant sans n° de lot du fournisseur.`, 'intrants', 'stocks'); }
  if (P.includes('c_fournisseurs')) { const D = fdATraiter(db, 'intrants', t); if (D.length) add('fournisseurs', `${D.length} document(s) de fournisseur expiré(s) ou à renouveler.`, 'intrants', 'fourn'); else if (!fdDocs(db, 'intrants').length) add('fournisseurs', 'Aucun certificat de fournisseur enregistré.', 'intrants', 'fourn'); }
  if (P.includes('so2') && !(db.analyses || []).some((a) => a && dans(a.date) && a.valeurs && hasNum(a.valeurs.so2t))) add('so2', 'Aucune analyse de SO₂ total sur la période.', 'analyses');
  if (P.includes('tracabilite')) { const lim = addDays(t, -365); const ok = (db.rappels || []).some((r) => r && r.date >= lim) || (db.audits || []).some((a) => (a.tests || []).some((x) => String(x.le || '').slice(0, 10) >= lim)); if (!ok) add('exercice', 'Aucun exercice de traçabilité depuis un an.', 'trace', 'controles'); }
  if (P.includes('plan_hygiene')) { const V = auditHygieneOuvertes(db, t); if (V.taches.length) add('hygiene', `${V.taches.length} tâche(s) du plan de nettoyage en retard ou non conforme(s).`, 'hygiene', 'afaire'); if (!(db.planNettoyage || []).length) add('plan', 'Aucun plan de nettoyage.', 'hygiene', 'plan'); }
  if (P.includes('produits_hygiene')) { const n = (db.produitsHygiene || []).filter((p) => p && p.actif !== false && hygFdsEtat(db, p, t).k === 'manquante').length; if (n) add('fds', `${n} produit(s) d’hygiène sans fiche de données de sécurité.`, 'hygiene', 'produits'); }
  if (P.includes('c_conformite')) { const n = lotsNonConformes(db, R).length; if (n) add('conformite', `${n} lot(s) avec un écart de conformité à traiter.`, 'trace', 'conformite'); }
  (regs || []).forEach((r) => { if (r && P.includes(r.id) && num(r.aCompleter) > 0) add(`reg:${r.id}`, `${num(r.aCompleter)} ligne(s) à compléter : ${r.title}.`, 'registres', 'registres'); });
  if (C && C.livraison) { if (!C.livraison.doc) add('document', 'Cette livraison n’a pas de document d’accompagnement.', 'registres', 'registres'); }
  if (C && C.lotId && P.includes('c_analyses_lot') && !ctrlAnalysesLot(db, C.lotId, t).length && !ctrlAnalysesOrigine(db, R, C.lotId, t).length) add('analyses', 'Aucune analyse enregistrée pour ce lot.', 'analyses');
  if (C && C.lotId) { const b = blocageDe(db, C.finiId ? 'fini' : 'lot', C.finiId || C.lotId); if (b) add('bloque', `Ce lot est bloqué : ${b.motif}`); }
  if (C && C.chantier) { const c = C.chantier.c; if (!C.ops.length && !(c.cuvees || []).length) add('lots', 'Aucun lot ni aucune cuvée prévue dans ce chantier.', C.chantier.mise ? 'mise' : 'tirage'); if (!c.dateDebut) add('dates', 'Date du chantier non renseignée.', C.chantier.mise ? 'mise' : 'tirage'); if (C.lots.length && C.lots.some((l) => !ctrlAnalysesLot(db, l, t).length)) add('analyses', 'Des vins du chantier n’ont aucune analyse.', 'analyses'); }
  if (pub.id === 'comptable' && o.fin > t) add('cloture', `L’exercice n’est pas terminé : la clôture est calculée au ${fmtDate(t)}.`);
  return L;
}
// abréviations expliquées en fin de dossier, seulement celles qui y figurent
const CTRL_ABREVIATIONS = [['AOC', 'appellation d’origine contrôlée'], ['BL', 'bon de livraison'], ['CRD', 'capsule représentative de droits'], ['DAE', 'document administratif électronique'], ['DDM', 'date de durabilité minimale'], ['DRM', 'déclaration récapitulative mensuelle'], ['DSA', 'document simplifié d’accompagnement'], ['EVV', 'exploitation vitivinicole'],
  ['FDS', 'fiche de données de sécurité'], ['FML', 'fermentation malolactique'], ['FT', 'fiche technique'], ['hL', 'hectolitre'], ['MCR', 'moût concentré rectifié'], ['MVV', 'marché vitivinicole (titre de mouvement)'], ['SO₂', 'dioxyde de soufre (sulfites)'], ['TAP', 'titre alcoométrique en puissance'], ['TAV', 'titre alcoométrique volumique']];
const ctrlAbreviations = (texte) => CTRL_ABREVIATIONS.filter(([a]) => new RegExp(`(^|[^\\p{L}\\p{N}])${a}(?![\\p{L}\\p{N}])`, 'u').test(String(texte || '')));
// classeur : une feuille par pièce, mentions en tête ; tablesPlus(id) : tableaux fournis par l'interface (bilan matière)
function ctrlFeuilles(db, R, D, regs, tablesPlus) {
  const pris = new Set(); const F = []; const som = []; const entete = regMentions(db, { titre: D.titre }).filter(([k]) => k !== 'Registre');
  D.pieces.forEach((p, i) => {
    const reg = (regs || []).find((r) => r && r.id === p.id); let T = ctrlTables(db, R, p.id, D.o); if (!T && reg) T = [{ titres: reg.headers, lignes: reg.rows, totaux: regTotaux(reg.id, reg.headers, reg.rows) }]; if (!T) T = (tablesPlus && tablesPlus(p.id)) || ctrlTablesAudit(db, p.id, D.o, ctrlModele(db, { public: D.pub.id }));
    som.push([i + 1, p.nom, T ? sum(T, (t) => t.lignes.length) : '', T ? '' : 'dans le dossier imprimé seulement', p.exp ? 'expérimental, à vérifier' : '']); if (!T) return;
    const L = [[p.nom], [D.sous], ...(p.exp ? [[CTRL_EXP_MENTION]] : []), []]; T.forEach((t) => { if (t.titre) L.push([t.titre]); L.push(t.titres); if (t.lignes.length) t.lignes.forEach((r) => L.push(r)); else L.push([t.vide || 'Aucune ligne pour cette période.']); (t.totaux || (t.total ? ctrlTotaux(t) : [])).forEach((x) => L.push(x.cells.map((c, j) => (j === 0 ? x.label : c)))); L.push([]); });
    F.push({ nom: rtFeuilleNom(`${i + 1} ${p.nom}`, pris), lignes: L });
  });
  return [{ nom: rtFeuilleNom('Sommaire', pris), lignes: [[D.titre], [D.sous], ...(D.exp ? [[CTRL_EXP_MENTION]] : []), [], ...entete, [], ['N°', 'Pièce', 'Lignes', 'Remarque', ''], ...som] }, ...F];
}
const CTRL_EXP_MENTION = 'EXPÉRIMENTAL — à vérifier avant tout usage auprès de l’administration.';
const ctrlTotaux = (t) => { const J = t.titres.map((h, j) => (REG_TOTAL_RE.test(h) && t.lignes.some((r) => typeof r[j] === 'number') ? j : -1)).filter((j) => j >= 0); return t.lignes.length > 1 && J.length ? [{ label: 'Total', cells: t.titres.map((h, j) => (J.includes(j) ? r2(sum(t.lignes, (r) => num(r[j]))) : '')) }] : []; };
// pièces du mode audit mises en tableau pour le classeur
function ctrlTablesAudit(db, id, o, m) {
  if (id === 'identite') return [{ titres: ['Rubrique', 'Valeur'], lignes: regMentions(db, { titre: '' }).filter(([k]) => k !== 'Registre') }];
  if (id === 'so2') return [{ titres: ['Lot', 'Date', 'SO₂ total (mg/L)'], lignes: auditSo2(db, o.debut, o.fin, (m.reglages || {}).so2Max).map((x) => [(x.lot || {}).code || '', x.a.date, x.v]) }];
  if (id === 'lattes') return [{ titres: ['Lot fini', 'Tirage', 'Dégorgement', 'Mois sur lies'], lignes: auditLattes(db, m.reglages, o.debut, o.fin).map((x) => [x.f.code || '', x.debut || '', x.f.date || '', x.mois == null ? '' : x.mois]) }];
  if (id === 'tracabilite') return [{ titres: ['Lot recherché', 'Date', 'Temps'], lignes: ctrlExercices(db) }];
  return null;
}
const ctrlExercices = (db) => [...(db.rappels || []).filter(Boolean).map((r) => [r.titre || '', r.date || '', rappelDureeTexte(r.secondes)]), ...(db.audits || []).flatMap((a) => ((a && a.tests) || []).map((t) => [t.titre || '', String(t.le || '').slice(0, 10), rappelDureeTexte(t.secondes)]))].sort((a, b) => String(b[1]).localeCompare(String(a[1])));

/* ---------- contrôle préparé : un audit de plus ---------- */
// s : { public, debut, fin, cible (identifiant), personne, organisme } ; o : { uid, surPlace, maintenant, reprendre }
function ctrlOuvrir(db, R, s, o) {
  const x = o || {}; const pub = ctrlPublic(s && s.public); if (!pub) return fail('Choisissez le contrôleur ou le partenaire.', { champ: 'public' });
  if (!isoValide(s.debut) || !isoValide(s.fin) || s.debut > s.fin) return fail('Période invalide.', { champ: 'debut' });
  if (pub.cible && !ctrlCible(db, R, pub, s.cible)) return fail(pub.cible === 'livraison' ? 'Choisissez la livraison.' : pub.cible === 'lot' ? 'Choisissez le lot.' : 'Choisissez le chantier.', { champ: 'cible' });
  const le = x.maintenant || new Date().toISOString(); let a = null;
  if (x.reprendre) a = [...(db.audits || [])].reverse().find((y) => y && y.public === pub.id && y.statut !== 'clos' && y.debut === s.debut && y.fin === s.fin && ((y.cible || {}).id || '') === (pub.cible ? s.cible : '')) || null;
  if (!a) { const r = auditSave(db, null, { modeleId: pub.base, debut: s.debut, fin: s.fin, date: s.date || todayISO(), auditeur: s.personne, organisme: s.organisme }); if (!r.ok) return r; a = auditDe(db, r.id); Object.assign(a, { nom: pub.nom, public: pub.id, ...(pub.cible ? { cible: { type: pub.cible, id: s.cible } } : {}) }); }
  if (x.surPlace) a.surPlace = [...(Array.isArray(a.surPlace) ? a.surPlace : []), { ouvertLe: le, ouvertPar: x.uid || '' }].slice(-50);
  return okr({ id: a.id });
}
function ctrlFermer(db, id, uid, maintenant) {
  const a = auditDe(db, id); if (!a) return fail('Contrôle introuvable.'); const L = Array.isArray(a.surPlace) ? a.surPlace : []; const d = L[L.length - 1]; if (d && !d.fermeLe) Object.assign(d, { fermeLe: maintenant || new Date().toISOString(), fermePar: uid || '' }); return okr({ id });
}
const ctrlListe = (db) => (db.audits || []).filter((a) => a && ctrlPublic(a.public)).sort((a, b) => String(b.creeLe || b.date).localeCompare(String(a.creeLe || a.date)));

/* ---------- contrôle ouvert sur cet appareil ---------- */
const CTRL_ETAT_CLE = 'oenotrack-controle'; const CTRL_DUREE_MS = 12 * 3600 * 1000; const CTRL_CODE_MIN = 4;
// état lu : { v, id (audit), ouvertLe, uid?, code? (empreinte) } ; sans identifiants, un code oublié ne bloque pas l'appareil : fermé d'office après 12 heures
function controleEtatNorm(x, maintenant) {
  if (!x || typeof x !== 'object' || !x.id || !x.ouvertLe) return null; const t0 = Date.parse(x.ouvertLe); if (!(t0 > 0)) return null;
  if (x.code && (maintenant || Date.now()) - t0 > CTRL_DUREE_MS) return null; return x;
}
function controleOuvert(maintenant) { try { return controleEtatNorm(JSON.parse(window.localStorage.getItem(CTRL_ETAT_CLE) || 'null'), maintenant); } catch (e) { return null; } }
function controleEcrire(x) { try { if (x) window.localStorage.setItem(CTRL_ETAT_CLE, JSON.stringify(x)); else window.localStorage.removeItem(CTRL_ETAT_CLE); return true; } catch (e) { return false; } }
// code choisi : refus ou null
const controleCodeRefus = (a, b) => (String(a || '').trim().length < CTRL_CODE_MIN ? { msg: `Choisissez un code d’au moins ${CTRL_CODE_MIN} caractères.`, champ: 'code' } : a !== b ? { msg: 'Les deux codes sont différents.', champ: 'code2' } : null);
