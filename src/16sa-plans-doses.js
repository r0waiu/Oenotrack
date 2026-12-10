/* ============ PLAN DE VINIFICATION — PLAN PAR TYPE DE VIN, DOSES STRUCTURÉES, ALERTES, PRÉREMPLISSAGE (0.51.0-alpha.1) ============
   Refonte validée par l'exploitation :
   - un plan par type de vin (plan.typeVin : id de PROFIL_TYPES ; absent = tous les types, comme avant) ;
   - colonnes proposées depuis le Vignoble (planVinifAxesVignoble) : cépages (ou groupes de cépages), fractions, revendications ;
   - chaque case = un ou plusieurs intrants avec leur dose : l.doses = { [clé de la case]: [{ produitId, dose, unite }] } ; le texte de la
     case (l.valeurs[clé]) est réécrit à partir des doses, pour l'affichage et pour les versions antérieures (qui ne lisent que le texte) ;
   - couleur de la ligne selon la famille d'intrant (planVinifFamille, planVinifTeinte) ;
   - alertes non bloquantes par case (planVinifAlertes) : intrant refusé par le label de la revendication, dose au-delà du maximum
     (regleEffective), pratique interdite par le cahier des charges d'une appellation produite pour ce type de vin ;
   - à la saisie d'une opération sur une cuve, produit et quantité préremplis d'après la colonne du lot (planVinifPrefill), modifiables. */
const planVinifProd = (db, id) => ((db && db.produits) || []).find((p) => p && p.id === id) || null;
const PLANV_UNITES = [['g/hL', 'g', 1], ['mg/L', 'g', 0.1], ['g/L', 'g', 100], ['kg/hL', 'g', 1000], ['mL/hL', 'mL', 1], ['cL/hL', 'mL', 10], ['L/hL', 'mL', 1000], ['mL/L', 'mL', 100]];
// étapes proposées à la création d'un plan, selon le type de vin : [libellé, opération du catalogue]
const PLANV_ETAPES_TYPES = {
  effervescent: [['Sulfitage', 'sulfitage'], ['Enzymage', 'enzymage'], ['Débourbage', 'debourbage'], ['Levurage', 'levurage'], ['Nutrition', 'nutrition'], ['Enrichissement', 'enrichissement'], ['FML', 'ensemencement_fml'], ['Collage', 'collage'], ['Stabilisation tartrique', 'froid'], ['Filtration', 'filtration']],
  ancestrale: [['Sulfitage', 'sulfitage'], ['Enzymage', 'enzymage'], ['Débourbage', 'debourbage'], ['Levurage', 'levurage'], ['Nutrition', 'nutrition'], ['Filtration', 'filtration']],
  blanc: [['Sulfitage', 'sulfitage'], ['Enzymage', 'enzymage'], ['Débourbage', 'debourbage'], ['Levurage', 'levurage'], ['Nutrition', 'nutrition'], ['Enrichissement', 'enrichissement'], ['FML', 'ensemencement_fml'], ['Collage', 'collage'], ['Stabilisation tartrique', 'stab_tartrique'], ['Filtration', 'filtration']],
  rose: [['Sulfitage', 'sulfitage'], ['Enzymage', 'enzymage'], ['Débourbage', 'debourbage'], ['Levurage', 'levurage'], ['Nutrition', 'nutrition'], ['Enrichissement', 'enrichissement'], ['Collage', 'collage'], ['Stabilisation tartrique', 'stab_tartrique'], ['Filtration', 'filtration']],
  rouge: [['Éraflage', 'eraflage'], ['Sulfitage', 'sulfitage'], ['Enzymage', 'enzymage'], ['Levurage', 'levurage'], ['Nutrition', 'nutrition'], ['Enrichissement', 'enrichissement'], ['Remontage', 'remontage'], ['Écoulage', 'ecoulage'], ['Pressurage des marcs', 'pressurage_marcs'], ['FML', 'ensemencement_fml'], ['Élevage', 'elevage_bois'], ['Collage', 'collage'], ['Filtration', 'filtration']],
  doux: [['Sulfitage', 'sulfitage'], ['Enzymage', 'enzymage'], ['Débourbage', 'debourbage'], ['Levurage', 'levurage'], ['Nutrition', 'nutrition'], ['Arrêt de fermentation', 'arret_fermentation'], ['Mutage', 'mutage'], ['Collage', 'collage'], ['Filtration', 'filtration']],
};
// type de vin d'un plan ↔ type de vin d'un lot (lotTypeVin : effervescent | rouge | blanc_rose)
const PLANV_TYPE_LOT = { effervescent: 'effervescent', ancestrale: 'effervescent', blanc: 'blanc_rose', rose: 'blanc_rose', doux: 'blanc_rose', rouge: 'rouge' };
const planVinifTypeLabel = (t) => ((PROFIL_TYPES.find((x) => x[0] === t) || [])[1] || '');
const planVinifPourType = (p, typeLot) => !p.typeVin || !typeLot || PLANV_TYPE_LOT[p.typeVin] === typeLot;
// couleur d'un cépage : noir (ou gris / rosé) d'après le nom ; sinon blanc
const PLANV_NOIRS = /pinot noir|meunier|gamay|syrah|shiraz|merlot|cabernet|grenache|malbec|\bcot\b|mourvedre|carignan|cinsau|tannat|pinot gris|poulsard|trousseau|mondeuse|negrette|fer servadou|duras|braucol|niellucciu|sciaccarell|petit verdot|carmenere|pineau d.aunis|grolleau|tempranillo|sangiovese|nebbiolo|zweigelt|blaufrankisch|spatburgunder|dornfelder|touriga|counoise|marselan|caladoc|cesar|tressot|abouriou/;
const planVinifCepageNoir = (label) => PLANV_NOIRS.test(norm(String(label || '')));

/* ---------- colonnes proposées depuis le Vignoble ---------- */
function planVinifAxesVignoble(db, typeVin) {
  const L = db.lists || {}; const cepActifs = (L.cepages || []).filter((c) => c && c.id && c.masque !== true && !/^autres?\b/i.test(String(c.label || '').trim()));
  const parc = uniq((db.parcelles || []).filter((p) => p && p.actif !== false && p.cepageId).flatMap((p) => parcelleCepages(p))); // 0.71.0-alpha.1 : cépages des complantations
  let cep = parc.length ? cepActifs.filter((c) => parc.includes(c.id)) : cepActifs;
  if (typeVin === 'rouge') { const n = cep.filter((c) => planVinifCepageNoir(c.label)); if (n.length) cep = n; }
  const groupes = cep.map((c) => ({ id: `g-${c.id}`.slice(0, 30), label: c.label, cepages: [c.id] }));
  if (!groupes.length) groupes.push({ id: 'g-tous', label: 'Tous les cépages', cepages: [] });
  const fr = (L.fractions || []).filter((f) => f && f.id && f.masque !== true && f.pressurage !== false && ['cuvee', 'taille', 'rebeche'].includes(fracRole(db, f.id)));
  // 0.53.0-alpha.1 : en rouge, vin de goutte (avec la vendange en cuve, avant l'écoulage) et vin de presse
  const fractions = typeVin === 'rouge' ? [{ id: 'f-goutte', label: 'Vin de goutte', fractions: ['goutte', 'vendange'] }, { id: 'f-presse', label: 'Vin de presse', fractions: ['presse'] }] : !fr.length ? [{ id: 'f-toutes', label: 'Toutes fractions', fractions: [] }] : fr.map((f) => ({ id: `f-${f.id}`.slice(0, 30), label: f.label, fractions: [f.id] }));
  const revendications = (L.qualifs || []).filter((q) => q && q.id && q.masque !== true).map((q) => ({ id: q.id, label: qLabel(q.id) || q.label }));
  if (!revendications.length) revendications.push({ id: 'conv', label: 'Conventionnel' });
  return { groupes, fractions, revendications };
}
// nouveau plan pour un type de vin : colonnes du Vignoble, étapes usuelles du type (sans dose), à compléter
function planVinifCreerVignoble(db, s, uid) {
  s = s || {}; const t = s.typeVin; if (!PROFIL_TYPES.some((x) => x[0] === t)) return fail('Choisissez le type de vin du plan.', { champ: 'typeVin' });
  const ax = planVinifAxesVignoble(db, t); const E = PLANV_ETAPES_TYPES[t] || PLANV_ETAPES_TYPES.blanc;
  const lignes = E.filter(([, op]) => opDef(db, op)).map(([etape, op], i) => ({ id: `l${i + 1}`, type: 'etape', etape, produit: '', etendue: 'colonne', valeurs: {}, opId: op }));
  const nom = planVinifTexte(s.nom, 100) || `Plan — ${planVinifTypeLabel(t)}`;
  return planVinifSave(db, { nom, typeVin: t, actif: true, ...ax, lignes, sousTitre: 'Doses à adapter à chaque lot, avec votre œnologue.', aVerifier: true }, null, uid);
}
function planVinifTypeVinSet(db, id, typeVin, uid) {
  const p = plansVinifMaterialiser(db).find((x) => x && x.id === id); if (!p) return fail('Plan de vinification introuvable.');
  if (typeVin && !PROFIL_TYPES.some((x) => x[0] === typeVin)) return fail('Type de vin inconnu.');
  if (typeVin) p.typeVin = typeVin; else delete p.typeVin; delete p.exemple; p.maj = { par: uid || '', le: new Date().toISOString() }; return okr();
}

/* ---------- doses d'une case ---------- */
const planVinifUnite = (u) => PLANV_UNITES.find((x) => x[0] === u) || null;
const planVinifDosesDe = (l, cle) => ((l && l.doses && Array.isArray(l.doses[cle])) ? l.doses[cle] : []);
const planVinifNb = (v) => String(r3(num(v))).replace('.', ','); // dose sans zéros inutiles (5 ; 0,5 ; 12,25)
const planVinifDosesTexte = (db, items) => (items || []).map((x) => `${(planVinifProd(db, x.produitId) || {}).nom || '?'} ${planVinifNb(x.dose)} ${x.unite}`).join(' ; ');
function planVinifDosesSet(db, id, ligneId, cle, items, uid) {
  const p = plansVinifMaterialiser(db).find((x) => x && x.id === id); if (!p) return fail('Plan de vinification introuvable.');
  const l = (p.lignes || []).find((x) => x.id === ligneId); if (!l || l.type !== 'etape') return fail('Ligne du plan introuvable.');
  if (!/^[\w-]+(\|[\w-]+){0,2}$/.test(String(cle))) return fail('Case du plan inconnue.');
  const net = [];
  for (const x of (Array.isArray(items) ? items : [])) {
    if (!x || !x.produitId) continue; const pr = planVinifProd(db, x.produitId); if (!pr || !pr.id) return fail('Produit introuvable.', { champ: 'produit' });
    if (!(num(x.dose) > 0)) return fail(`Dose de « ${pr.nom} » à indiquer.`, { champ: 'dose' }); const u = planVinifUnite(x.unite); if (!u) return fail('Unité de dose inconnue.', { champ: 'unite' });
    const base = pr.unite === 'g' || pr.unite === 'kg' ? 'g' : pr.unite === 'mL' || pr.unite === 'L' || pr.unite === 'cL' ? 'mL' : '';
    if (base && base !== u[1]) return fail(`« ${pr.nom} » se compte en ${pr.unite} : choisissez une dose ${base === 'g' ? 'en masse (g/hL, mg/L…)' : 'en volume (mL/hL, cL/hL…)'}.`, { champ: 'unite' });
    net.push({ produitId: pr.id, dose: r3(num(x.dose)), unite: u[0] });
  }
  l.doses = { ...(l.doses || {}) }; l.valeurs = { ...(l.valeurs || {}) };
  if (net.length) { l.doses[cle] = net.slice(0, 6); l.valeurs[cle] = planVinifTexte(planVinifDosesTexte(db, net), 120); } else { delete l.doses[cle]; delete l.valeurs[cle]; }
  if (!Object.keys(l.doses).length) delete l.doses;
  delete p.exemple; p.maj = { par: uid || '', le: new Date().toISOString() }; return okr();
}
// dose ramenée à l'hectolitre : { v, base: g | mL }
function planVinifDoseHL(x) { const u = planVinifUnite(x && x.unite); return u && num(x.dose) > 0 ? { v: num(x.dose) * u[2], base: u[1] } : null; }
// quantité de produit (dans son unité) pour un volume en litres
function planVinifQteItem(x, volL, unite) {
  const d = planVinifDoseHL(x); if (!d || !(num(volL) > 0)) return null; const tot = (d.v * num(volL)) / 100;
  const fac = d.base === 'g' ? { g: 1, kg: 1000 }[unite] : { mL: 1, cL: 10, L: 1000 }[unite]; if (!fac) return null; return r3(tot / fac);
}

/* ---------- couleur de la ligne (famille d'intrant) ---------- */
const PLANV_OP_FAMILLE = { sulfitage: 'sulfitage', enzymage: 'enzyme', levurage: 'levure', nutrition: 'nutriment', enrichissement: 'sucre / MCR', ensemencement_fml: 'bactérie', collage: 'colle', stab_tartrique: 'stabilisant tartrique', froid: 'stabilisant tartrique', filtration: 'filtration', copeaux: 'bois', elevage_bois: 'bois', acidification: 'acidifiant', desacidification: 'désacidifiant', mutage: 'sucre / MCR', debourbage: 'enzyme', stab_proteique: 'bentonite' };
const PLANV_TEINTES = { sulfitage: 48, enzyme: 280, levure: 28, nutriment: 95, 'nutriment bactéries': 110, 'produit de levure': 20, bactérie: 200, 'sucre / MCR': 330, colle: 12, bentonite: 25, pvpp: 260, charbon: 0, tanin: 355, bois: 35, 'gomme arabique': 70, 'stabilisant tartrique': 185, 'stabilisant microbiologique': 300, 'traitement métaux / oxydation': 240, antioxydant: 60, acidifiant: 150, désacidifiant: 165, conservateur: 310, filtration: 215, méchage: 50 };
function planVinifFamille(db, l) {
  const k = Object.keys((l && l.doses) || {})[0]; const it = k ? l.doses[k][0] : null; const pr = it ? planVinifProd(db, it.produitId) : null;
  return (pr && pr.famille) || PLANV_OP_FAMILLE[planVinifOpDe(db, l)] || '';
}
const planVinifTeinte = (fam) => (fam && PLANV_TEINTES[fam] != null ? PLANV_TEINTES[fam] : null);

/* ---------- alertes par case (jamais bloquantes) ---------- */
const PLANV_CDC_MOTS = [['bois', /copeaux|morceaux de bois|fragments de bois/], ['charbon', /charbon/], ['sucre / MCR', /enrichissement|chaptalis/], ['acidifiant', /acidification/], ['désacidifiant', /desacidification/],
  ['conservateur', /sorbique|sorbate/], ['stabilisant microbiologique', /lysozyme|dicarbonate|chitosane/], ['colle', /caseine|gelatine|albumine|ichtyocolle/], ['gomme arabique', /gomme arabique/], ['tanin', /tanins?/]];
// pratiques interdites des cahiers des charges des appellations produites pour ce type de vin
function planVinifCdcInterdits(db, typeVin) {
  const out = [];
  ((db.lists && db.lists.appellations) || []).forEach((a) => {
    if (!a || a.masque || !a.ref || typeof cdcDeListe !== 'function') return; const cdc = cdcDeListe(db, a.id); if (!cdc) return;
    if (typeVin && typeof appTypes === 'function') { const ref = typeof appRefDef === 'function' ? appRefDef(a.ref.id) : null; const T = ref ? appTypes(ref) : []; if (T.length && !T.includes(typeVin)) return; }
    const I = ((cdc.fiche && cdc.fiche.p && cdc.fiche.p.i) || []).map((x) => ({ texte: x, n: norm(String(x)) }));
    out.push({ app: a.label, cdc, interdites: I, enrichInterdit: typeof cdcEnrichInterdit === 'function' && cdcEnrichInterdit(cdc, {}) });
  });
  return out;
}
function planVinifAlertesItem(db, p, col, x, interdits) {
  const out = []; const pr = planVinifProd(db, x.produitId); if (!pr || !pr.id) return out;
  const revs = col.r ? [col.r] : planVinifListe(p.revendications);
  revs.forEach((r) => {
    const reg = typeof regleEffective === 'function' ? regleEffective(db, pr, r.id) : null; if (!reg) return;
    if (reg.autorise === false) out.push({ type: 'interdit', msg: `${pr.nom} : refusé pour la revendication ${r.label}${reg.refInterditPar ? ` (${reg.refInterditPar})` : ''}.` });
    else if (hasNum(reg.doseMax)) { const d = planVinifDoseHL(x); const du = doseUnit(pr.unite); if (d && ((du === 'g/hL' && d.base === 'g') || (du === 'mL/hL' && d.base === 'mL')) && d.v > num(reg.doseMax) + 1e-9) out.push({ type: 'dose', msg: `${pr.nom} : ${fmt(d.v, 2)} ${du} au-delà du maximum de ${fmt(num(reg.doseMax), 2)} ${du} (${r.label}).` }); }
  });
  const mots = PLANV_CDC_MOTS.filter(([f]) => f === pr.famille).map(([, re]) => re);
  (interdits || []).forEach((c) => {
    if (pr.famille === 'sucre / MCR' && c.enrichInterdit) out.push({ type: 'cdc', msg: `${pr.nom} : enrichissement interdit par le cahier des charges « ${c.app} ».` });
    else { const t = c.interdites.find((i) => mots.some((re) => re.test(i.n))); if (t) out.push({ type: 'cdc', msg: `${pr.nom} : « ${t.texte} » (cahier des charges « ${c.app} »).` }); }
  });
  return out;
}
// { 'ligne|clé': [alertes] } pour les cases qui ont des doses
function planVinifAlertes(db, p) {
  const out = {}; if (!p) return out; const interdits = planVinifCdcInterdits(db, p.typeVin);
  (Array.isArray(p.lignes) ? p.lignes : []).filter((l) => l && l.type === 'etape' && l.doses).forEach((l) => { // 0.58.0-alpha.2 : ligne vide ignorée
    planVinifCellules(p, l).forEach((c) => {
      const items = planVinifDosesDe(l, c.key); if (!items.length) return;
      const col = l.etendue === 'colonne' ? c.col : l.etendue === 'revendication' ? { ...c.col } : { ...c.col, r: null };
      const A = []; items.forEach((x) => planVinifAlertesItem(db, p, col, x, interdits).forEach((a) => { if (!A.some((y) => y.msg === a.msg)) A.push(a); }));
      if (A.length) out[`${l.id}|${c.key}`] = A;
    });
  });
  return out;
}

/* ---------- préremplissage d'une opération d'après le plan du lot ---------- */
// opération catId (sous-type du catalogue ou type) sur la portion portionId à la date : plan du type de vin du lot, colonne du lot, ligne de
// l'opération, produits et quantités pour le volume de la portion ; null si le plan ne donne rien
function planVinifPrefill(db, catId, portionId, date) {
  if (!catId || !portionId) return null; const R = getR(db, date || todayISO()); const po = R.portions && R.portions[portionId]; if (!po || !po.lotId) return null;
  const typeLot = typeof lotTypeVin === 'function' ? lotTypeVin(db, R, po.lotId) : null;
  const plans = planVinifPourLotChoix(db, R, po.lotId).proposes.filter((p) => planVinifPourType(p, typeLot));
  for (const p of plans) {
    const c = planVinifColonnePourLot(db, R, p, po.lotId); if (!c.col) continue;
    const l = (p.lignes || []).find((x) => x.type === 'etape' && planVinifOpDe(db, x) === catId && planVinifDosesDe(x, planVinifCle(x.etendue, c.col)).length); if (!l) continue;
    const items = planVinifDosesDe(l, planVinifCle(l.etendue, c.col)); const volL = num(po.vol);
    const lignes = items.map((x) => { const pr = planVinifProd(db, x.produitId) || {}; const q = planVinifQteItem(x, volL, pr.unite); const ar = (db.arrivages || []).filter((y) => y.produitId === x.produitId && (typeof arrivalRest !== 'function' || arrivalRest(R, y) > 0)).sort((u, v) => ((u.dluo || '9999') < (v.dluo || '9999') ? -1 : 1))[0]; return { produitId: x.produitId, arrivageId: ar ? ar.id : '', qty: q == null ? '' : String(q) }; }); // lot fournisseur : la DDM la plus proche, comme le formulaire
    return { planId: p.id, planNom: p.nom, ligneId: l.id, etape: l.etape, colonne: `${c.col.g.label} · ${c.col.r.label} · ${c.col.f.label}`, volL, items, lignes };
  }
  return null;
}
// lignes saisies comparées au plan : écart en % par produit (rappel, jamais bloquant)
function planVinifEcarts(pre, lignes) {
  if (!pre) return []; const out = [];
  pre.lignes.forEach((x) => { const s = (lignes || []).filter((y) => y && y.produitId === x.produitId); const q = sum(s, (y) => num(y.qty)); if (!s.length) out.push({ produitId: x.produitId, manque: true }); else if (num(x.qty) > 0 && Math.abs(q - num(x.qty)) / num(x.qty) > 0.1) out.push({ produitId: x.produitId, prevu: num(x.qty), saisi: q }); });
  return out;
}
