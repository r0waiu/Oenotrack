/* ============ FORMULAIRES PERSONNALISABLES, SUITE (0.179.0-alpha.1) ============
   Choix de l'exploitation du 24/12/2026 : la réception de moûts, le pressurage du carnet de pressoir, l'habillage et la mise en carton se
   personnalisent comme les autres formulaires (0.16, 0.115, 0.116).
   - carnet de pressoir : type de formulaire « marc ». Les réglages restent dans db.formulaires sous « pressurage » (mêmes champs ajoutés que
     le formulaire « Pressurage » du catalogue) ; mentions du registre : indispensables (ess) ou toujours affichées (fixe : TAV en puissance,
     bourbes) ;
   - habillage et mise en carton : deux formulaires hors du catalogue, valeurs dans habillages[].champs ;
   - réception de moûts : un champ ajouté peut être rempli pour chaque moût (perso[].ligne), valeurs dans op.entrees[].champs (copiées dans
     op.entreesExtra, comme le n° de lot et les analyses : une version antérieure qui réécrit les lignes ne les perd pas) ;
   - les conditions d'affichage d'un champ propre au moût sont évaluées moût par moût. */
FORM_PROPRES_TYPES.push('marc');
// formulaires qui partagent les réglages d'une opération du catalogue avec son formulaire ordinaire
const FORMULAIRES_PLUS = { pressurage: ['marc'] };
CHAMPS_STD.marc = [CH_DATE, ['heureDebut', 'Heure du début', { ess: true }], ['heureFin', 'Heure de fin'], ['equipementId', 'Pressoir', { ess: true }], ['code', 'Code du lot (pressée)', { ess: true }],
  ['charges', 'Pesées chargées', { ess: true, bare: true }], ['sousCharge', 'Motif du sous-chargement', { noObl: true }], ['frac', 'Moûts obtenus', { ess: true, bare: true }],
  ['tavp', 'TAV en puissance (% vol.)', { fixe: true }], ['bourbesL', 'Bourbes (hL)', { fixe: true }], ['designation', 'Désignation', { def: 'texte' }], ['couleur', 'Couleur des moûts', { def: 'couleur', noObl: true }],
  ['operateurs', 'Pressurage fait par', { bare: true }], CH_NOTES];
CHAMPS_STD.habillage = [CH_DATE, CH_HEURE, ['srcLot', 'Lot habillé', { ess: true }], ['nb', 'Flacons', { ess: true }], ['code', 'Code du lot', { ess: true }], ['designation', 'Désignation', { def: 'texte' }],
  ['operateurs', 'Opérateur(s)', { bare: true }], CH_NOTES];
CHAMPS_STD.carton = [CH_DATE, CH_HEURE, ['srcLot', 'Lot mis en carton', { ess: true }], ['nb', 'Flacons', { ess: true }], ['parCarton', 'Flacons par carton', { def: 'nombre' }], ['nbCartons', 'Cartons'],
  ['destinataire', 'Destinataire', { def: 'texte' }], ['ref', 'Référence (commande, DAE…)', { def: 'texte' }], ['code', 'Code du lot', { ess: true }], ['designation', 'Désignation', { def: 'texte' }],
  ['operateurs', 'Opérateur(s)', { bare: true }], CH_NOTES];
FORMULAIRES_HORS_CATALOGUE.habillage = { id: 'habillage', base: 'habillage', label: 'Habillage' };
FORMULAIRES_HORS_CATALOGUE.carton = { id: 'carton', base: 'carton', label: 'Mise en carton' };
// type de formulaire admis pour l'enregistrement des réglages d'une opération
const formulaireTypePlus = (catId, type) => (FORMULAIRES_PLUS[catId] || []).includes(type);

/* ---------- champs ajoutés remplis pour chaque moût d'une entrée ---------- */
const persoDeLigne = (perso) => (perso || []).filter((p) => p && p.ligne);
const persoDOperation = (perso) => (perso || []).filter((p) => p && !p.ligne);
// état des conditions pour le moût e de la saisie f : ses propres valeurs d'abord, sinon celles de l'entrée ; couleur et revendication du moût
function fcEtatLigne(cfg, f, e) {
  f = f || {}; e = e || {}; const couleur = e.couleur || f.couleur;
  return fcEtat(cfg, 'entree_mout', { ...f, champs: { ...(f.champs && !Array.isArray(f.champs) ? f.champs : {}), ...(e.champs && !Array.isArray(e.champs) ? e.champs : {}) }, _ligne: e },
    { couleurs: couleur ? [couleur] : [], phases: ['mout'], qualifs: [e.qualifId || 'conv'] });
}
// valeurs d'un moût à garder (op.entrees[i].champs) ; anciens = valeurs déjà gardées (champ retiré du formulaire depuis)
const ligneChampsValeurs = (perso, e, anciens) => champsValeurs(persoDeLigne(perso), e && e.champs && !Array.isArray(e.champs) ? e.champs : {}, formuleVarsLigne(e), anciens);
// valeurs qu'une formule peut reprendre dans un champ de moût : le volume de ce moût
function formuleVarsLigne(e) { const L = sum((e && e.dests) || [], (d) => num(d && d.volL)) || num(e && e.volL); return { volume: L ? L / 100 : null, litres: L || null }; }
// texte des champs d'un moût déjà enregistré (valeurs gardées ou copie d'une ligne réécrite par une version antérieure)
const ligneChamps = (op, e, i) => { const L = Array.isArray(e && e.champs) ? e.champs : ligneExtra(op, i, e).champs; return Array.isArray(L) ? L : []; };
const ligneChampsTexte = (op, e, i, journal) => champsTexte({ champs: ligneChamps(op, e, i) }, journal);
// tous les moûts d'une entrée : « Moût 1 (EM-1) : Température : 12 °C | Moût 2 … »
function entreesChampsTexte(op, journal) {
  if (!op || op.type !== 'entree_mout') return '';
  return (op.entrees || []).map((e, i) => { const t = ligneChampsTexte(op, e, i, journal); const n = ligneNumLot(op, e, i) || (e && e.compartiment) || ''; return t ? `Moût ${i + 1}${n ? ` (${n})` : ''} : ${t}` : ''; }).filter(Boolean).join(' | ');
}
// contrôle des champs propres à chaque moût (null ou { msg, champ }) : obligatoires remplis, conditions du moût, valeurs correctes
function lignesErreurDetail(cfg, f, oblig) {
  const std = champsStd('entree_mout').filter((s) => s.ligne); const perso = persoDeLigne(cfg.perso); const nom = (c) => c.libelle || c.label;
  const L = (f.entrees || []).map((e, i) => ({ e, i })).filter(({ e }) => sum((e && e.dests) || [], (d) => d.volL) > 0);
  for (const { e, i } of L) {
    const etat = fcEtatLigne(cfg, f, e);
    for (const s of oblig ? std : []) {
      const c = champEffectif(cfg, 'entree_mout', s.k); if (!c.obligatoire || !etat.actif(s.k)) continue; const k = s.k.slice(2);
      if (k === 'analyses' ? !Object.keys(e.analyses || {}).some((x) => hasNum(e.analyses[x])) : k === 'apporteurs' ? !(e.apporteurs || []).some((a) => a.id) : vide(e[k])) return { msg: `Moût ${i + 1} : « ${nom(c)} » est obligatoire.`, champ: `entrees.${i}.${k}` };
    }
    if (!perso.length) continue;
    const x = champsPersoErreurDetail(perso, '', { champs: (e.champs && !Array.isArray(e.champs) ? e.champs : {}), volL: formuleVarsLigne(e).litres }, oblig, (d) => !etat.actif(`perso:${d.id}`));
    if (x) return { msg: `Moût ${i + 1} : ${x.msg}`, champ: `entrees.${i}.${x.champ}` };
  }
  return null;
}
// valeurs proposées des champs d'un nouveau moût
function ligneChampsDefauts(perso, e) {
  const L = persoDeLigne(perso); if (!L.length) return e; const ch = { ...((e && e.champs) || {}) };
  L.forEach((d) => { if (ch[d.id] == null && d.defaut != null && d.defaut !== '' && d.type !== 'calcul') ch[d.id] = d.type === 'multi' || d.type === 'equip' ? [].concat(d.defaut) : d.type === 'ouinon' ? d.defaut === true || d.defaut === 'oui' : d.defaut; });
  return Object.keys(ch).length ? { ...e, champs: ch } : e;
}

/* ---------- carnet de pressoir ---------- */
// champs du marc : les champs rendus obligatoires ne sont exigés qu'avec les volumes de moûts (un marc se charge d'abord, se complète ensuite) ;
// un marc déjà complété n'est jamais bloqué par un réglage ajouté depuis. Champs ajoutés : exigés à la création, comme avant.
function marcChampsErreur(db, f, old) {
  const cfg = formulaireDe(db, 'pressurage'); const complet = Object.values(f.frac || {}).some((x) => x && num(x.volL) > 0); const deja = !!old && (old.fractions || []).some((x) => x && num(x.volL) > 0);
  const etat = fcEtat(cfg, 'marc', f, fcContexte(db, null, f));
  if (complet && !deja) for (const s of champsStd('marc')) { const c = champEffectif(cfg, 'marc', s.k); if (c.obligatoire && etat.actif(s.k) && champStdVide(db, 'marc', s.k, f)) return { msg: `« ${c.libelle || c.label} » est obligatoire.`, champ: s.k }; }
  return champsPersoErreurDetail(persoDOperation(cfg.perso), 'pressurage', f, !old, (d) => !etat.actif(`perso:${d.id}`));
}

/* ---------- habillage et mise en carton ---------- */
// vin concerné : lot fini d'origine (couleur, revendication), toujours en flacons
function habillageContexte(db, h) {
  const src = h && h.source ? habillageSource(db, h.source) : null; const fini = src ? (h.source.type === 'fini' ? src : habillageFini(db, src)) : null;
  const lot = fini && fini.sourceLotId ? lotById(db, fini.sourceLotId) : null; const c = (fini && fini.couleur) || (lot && lot.couleur) || ''; const q = (fini && fini.qualif) || (lot && lot.qualif) || '';
  return { couleurs: OP_COULEURS_IDS.includes(c) ? [c] : [], phases: ['bout'], qualifs: q ? [q] : [] };
}
