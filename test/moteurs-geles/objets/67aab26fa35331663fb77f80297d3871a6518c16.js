/* ============ FORMULAIRES D'OPÉRATION PERSONNALISABLES (0.16.0-alpha.1) ============
   db.formulaires [{ id: <opération du catalogue>, champs: { <champ>: { vis: 'visible'|'replie'|'masque', obligatoire, libelle, aide, defaut } },
                     perso: [<champ personnalisé>], modifieLe }]
   Champ personnalisé : { id 'c…' (lettres et chiffres), code (pour les formules), label, type, unite, dec, min, max, options [], formule,
                          obligatoire, defaut, aide, position 'debut'|'fin', journal }
   Valeurs saisies : op.champs [{ id, code, label, type, unite, dec, journal, valeur }] — chaque valeur garde son libellé : l'historique reste
   lisible même si le champ est renommé ou supprimé ensuite. Les champs indispensables au calcul des stocks ne peuvent être ni masqués ni facultatifs.
   0.25.0-alpha.1 : formulaire de pesée de l'onglet Pressoir (id 'pesee', hors catalogue des opérations) ; ses mentions obligatoires du registre
   et du ticket de pesée ne peuvent être ni masquées ni facultatives (ess), ou restent toujours affichées (fixe : apporteur, revendication particulière). */
const CP_TYPES = [
  ['texte', 'Texte court'], ['texteLong', 'Texte long'], ['nombre', 'Nombre'], ['calcul', 'Calcul (formule)'], ['date', 'Date'], ['heure', 'Heure'],
  ['ouinon', 'Case à cocher (oui)'], ['liste', 'Liste de choix'], ['multi', 'Choix multiples'],
  ['equip', 'Équipement (parc)'], // 0.172.0-alpha.1 : un ou plusieurs matériels du parc (16qd)
  ['duree', 'Durée (avec son unité)'], // 0.96.0-alpha.1 : nombre + unité choisie à la saisie (min, h, j) — op.champs[] garde l'unité avec la valeur
];
// unités d'une durée (0.96.0-alpha.1) : la valeur reste un nombre, l'unité choisie est gardée avec elle (lue telle quelle par toutes les versions)
const DUREE_UNITES = [['min', 'minutes'], ['h', 'heures'], ['j', 'jours']];
const dureeUnites = (d) => { const L = (Array.isArray(d && d.unites) ? d.unites : []).filter((u) => DUREE_UNITES.some((x) => x[0] === u)); return L.length ? DUREE_UNITES.map((x) => x[0]).filter((u) => L.includes(u)) : DUREE_UNITES.map((x) => x[0]); };
const dureeUnite = (d, u) => { const L = dureeUnites(d); return L.includes(u) ? u : (L.includes(d && d.unite) ? d.unite : L[0]); };
// clés annexes d'un champ dans l'état du formulaire (f.champs) : unité choisie d'une durée, case « planifier » d'une date
const cpCleUnite = (id) => `${id}:u`;
const cpClePlan = (id) => `${id}:plan`;
const CP_NUM = ['nombre', 'calcul'];
// champs de chaque formulaire : [clé, libellé, options] — ess : indispensable ; def : type de valeur par défaut ; ligne : par compartiment ;
// bare : bloc dont le libellé n'est pas modifiable ; noObl : ne peut pas être rendu obligatoire
const CH_DATE = ['date', 'Date', { ess: true, noDef: true }];
const CH_PORTION = ['portionId', 'Cuve (lot)', { ess: true }];
const CH_LIGNES = ['lignes', 'Intrants', { bare: true }];
const CH_PERTES = ['pertes', 'Pertes', { bare: true }];
const CH_EQUIPS = ['equipementIds', 'Équipements utilisés', { bare: true, def: 'equips' }];
const CH_EQUIPS_REP = ['equipementIds', 'Équipements utilisés', { bare: true, def: 'equips', replie: true }]; // 0.172.0-alpha.1 : ajout d'intrants, suivi (replié par défaut)
const CHAMPS_STD = {
  apport: [CH_DATE, ['cepageId', 'Cépage', { ess: true, def: 'cepage' }], ['kg', 'Poids reçu (kg)', { ess: true }], ['qualifId', 'Revendication du raisin', { def: 'qualif' }], ['parcelleId', 'Parcelle'], ['apporteurId', 'Partenaire (apporteur)'], ['cruId', 'Cru (village)'], ['ref', 'N° de ticket de pesée / DAE', { def: 'texte' }]],
  entree_mout: [CH_DATE, ['apporteurId', 'Partenaire (par onglet)'], ['ref', 'N° de bon / DAE (par onglet)', { def: 'texte' }], ['immat', 'Immatriculation de la citerne'], ['millesime', 'Millésime (par défaut)', { def: 'texte' }], // 0.34.0-alpha.1 : modèle d'analyse imposé (« Moût · Débourbage »), plus de choix
    ['e.numLot', 'N° de lot (par compartiment)', { ligne: true }], ['e.compartiment', 'Compartiment', { ligne: true }], ['e.creux', 'Creux mesuré (barème de la citerne)', { ligne: true, noObl: true }], ['e.cepageId', 'Cépage', { ligne: true, ess: true, def: 'cepage' }], ['e.fractionId', 'Fraction', { ligne: true, ess: true, def: 'fraction' }],
    ['e.qualifId', 'Revendication', { ligne: true, def: 'qualif' }], ['e.millesime', 'Millésime du moût', { ligne: true }], ['e.couleur', 'Couleur', { ligne: true, def: 'couleur' }], ['e.parcelleId', 'Parcelle', { ligne: true }],
    ['e.apporteurs', 'Partenaire(s) du compartiment', { ligne: true }], ['e.cruId', 'Cru (village)', { ligne: true }], ['e.analyses', 'Analyses du lot', { ligne: true }], ['d.hauteur', 'Hauteur en cuve (épalement)', { ligne: true, noObl: true }], ['code', 'Préfixe des codes de lots', { noObl: true }]],
  pressurage: [CH_DATE, ['equipementId', 'Pressoir', { def: 'equip' }], ['charges', 'Pesées pressées', { ess: true, bare: true }], ['code', 'Code du lot parent', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], ['millesime', 'Millésime', { def: 'texte' }], ['qualifId', 'Revendication du lot', { def: 'qualif' }], ['frac', 'Fractions obtenues', { ess: true, bare: true }]],
  transfert: [CH_DATE, ['portionId', 'Cuve source', { ess: true }], ['volL', 'Volume repris (hL)', { ess: true }], ['destId', 'Contenant de destination', { ess: true }], CH_PERTES, CH_LIGNES, CH_EQUIPS],
  intrant: [CH_DATE, ['portionId', 'Cuve concernée', { ess: true }], ['motif', 'Objet de l’ajout', { def: 'texte' }], ['lignes', 'Intrants', { bare: true, garde: true }], ['prepUses', 'Préparations ajoutées (pied de cuve, levain…)', { bare: true }], CH_EQUIPS_REP],
  // 0.203.0-alpha.1 (L6b-09) : « Intrants » d'un ajout et partenaire d'un achat de vin jamais masqués (garde : affichés ou repliés) — sans eux la saisie est refusée
  suivi: [CH_DATE, ['portionId', 'Cuve', { ess: true }], ['motif', 'Objet', { def: 'texte' }], ['densite', 'Densité', { def: 'nombre' }], ['tempC', 'Température (°C)', { def: 'nombre' }], CH_LIGNES, CH_EQUIPS_REP],
  sortie: [CH_DATE, CH_PORTION, ['volL', 'Volume sorti (hL)', { ess: true }], ['motif', 'Motif', { def: 'texte' }], ['ref', 'N° de DAE / DSA', { def: 'texte' }], ['destinataire', 'Destinataire (acheteur, distillerie…)', { def: 'texte' }]],
  froid: [CH_DATE, ['portionId', 'Cuve', { ess: true }], ['tempC', 'Température (°C)', { def: 'nombre' }], ['jours', 'Durée (jours)', { def: 'nombre' }], CH_LIGNES],
  filtration: [CH_DATE, ['portionId', 'Cuve filtrée', { ess: true }], ['methodeId', 'Méthode de filtration', { def: 'methode' }], ['lignes', 'Auxiliaires et intrants', { bare: true }], CH_PERTES, CH_EQUIPS],
  jaugeage: [CH_DATE, ['portionId', 'Cuve jaugée', { ess: true }], ['hauteurMesure', 'Hauteur mesurée (barème de jaugeage)'], ['volMesure', 'Volume mesuré (hL)', { ess: true }], ['typeId', 'Nature de l’écart', { def: 'typesPerte' }]],
  assemblage: [CH_DATE, ['sources', 'Cuves sources', { ess: true, bare: true }], ['destId', 'Contenant de destination', { ess: true }], ['ltype', 'Nature du lot résultant', { def: 'ltype' }], ['code', 'Code du nouveau lot', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], ['millesime', 'Millésime', { def: 'texte' }], ['pertes', 'Pertes à l’assemblage', { bare: true }], CH_LIGNES],
  etape: [CH_DATE, ['lotId', 'Lot', { ess: true }], ['newStade', 'Nouveau stade', { ess: true }], ['couleur', 'Couleur du vin', { noObl: true }], ['newType', 'Nature du lot', { noObl: true }]],
  reprise: [CH_DATE, ['origine', 'Origine du vin', { ess: true }], ['kind', 'Nature du stock', { ess: true }], ['apporteurId', 'Partenaire (vendeur)', { garde: true }], ['quantite', 'Contenant et volume / flacons', { ess: true, bare: true }], ['code', 'Code du lot', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], ['millesime', 'Millésime', { def: 'texte' }], ['ltype', 'Nature du lot', { def: 'ltype' }], ['qualifId', 'Revendication', { def: 'qualif' }], ['crus', 'Origine par crus', { bare: true }], ['cepages', 'Composition par cépage', { bare: true }]],
  preparation: [CH_DATE, ['ptype', 'Type de préparation', { ess: true }], ['code', 'Code', { ess: true }], ['volL', 'Volume préparé (hL)', { ess: true }], ['qualifId', 'Revendication', { def: 'qualif' }], ['source', 'Vin prélevé pour la préparation', { bare: true }], ['lignes', 'Ingrédients', { bare: true }]],
  tirage: [CH_DATE, ['sources', 'Vin de base (cuves)', { ess: true, bare: true }], ['prepUses', 'Liqueur de tirage et levain consommés', { bare: true }], ['lignes', 'Adjuvants et matières sèches', { bare: true }], ['nbBouteilles', 'Flacons tirés', { ess: true }], ['volBouteilleL', 'Volume flacon (L)', { def: 'nombre' }], ['densites', 'Densités et sucre de la mixtion', { bare: true }], ['code', 'Code du lot de tirage', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], ['millesime', 'Millésime', { def: 'texte' }]],
  casse: [CH_DATE, ['sourceLotId', 'Lot de flacons sur lattes', { ess: true }], ['format', 'Format des flacons', { ess: true }], ['nb', 'Flacons cassés', { ess: true }], ['motif', 'Motif', { def: 'texte' }]], // 0.88.0-alpha.1
  degorgement: [CH_DATE, ['sourceLotId', 'Lot de tirage', { ess: true }], ['format', 'Format des flacons', { ess: true }], ['nb', 'Flacons dégorgés', { ess: true }], ['prepUses', 'Liqueur d’expédition utilisée', { bare: true }], ['lignes', 'Bouchon, muselet…', { bare: true }], ['code', 'Code du lot fini', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], ['dosageGL', 'Dosage (g/L)', { def: 'nombre' }]],
};
CHAMPS_STD.debourbage = CHAMPS_STD.transfert; CHAMPS_STD.soutirage = CHAMPS_STD.transfert;
// pesée (onglet Pressoir) : 🔒 mentions du registre des pesées et du ticket (cahier des charges de l'AOC Champagne, ch. II-1° : date et heure,
// poids constaté ; cépage, repris au carnet de pressoir) ; fixe : toujours affiché, rempli s'il y a lieu (nom de l'apporteur pour le pressurage
// à façon, revendication particulière)
CHAMPS_STD.pesee = [CH_DATE, ['heure', 'Heure de la pesée', { ess: true }], ['balanceId', 'Balance / bascule', { def: 'balance' }],
  ['apporteurId', 'Apporteur', { fixe: true }], ['cruId', 'Cru (village)'], ['parcelleId', 'Parcelle'], ['cepageId', 'Cépage', { ess: true, def: 'cepage' }],
  ['qualifId', 'Revendication', { def: 'qualif' }], ['mention', 'Revendication particulière : mention, lieu-dit…', { fixe: true }],
  ['brutTare', 'Poids brut et tare', { bare: true }], ['kg', 'Poids net (kg)', { ess: true }], ['caisses', 'Caisses (nombre)', { def: 'nombre' }],
  ['etat', 'État sanitaire', { def: 'etat' }], ['pourritureAcide', 'Pourriture acide (%)', { siAltere: true }], ['botrytis', 'Pourriture grise — Botrytis (%)', { siAltere: true }], ['oidium', 'Oïdium (%)', { siAltere: true }], ['tap', 'TAP (% vol.)'], ['heureCueillette', 'Heure de cueillette'],
  ['ref', 'N° de bon / ticket', { def: 'texte' }], ['operateurs', 'Pesée faite par', { bare: true }], ['notes', 'Notes', { def: 'texte' }]];
// formulaires qui ne sont pas des opérations du catalogue
const FORMULAIRES_HORS_CATALOGUE = { pesee: { id: 'pesee', base: 'pesee', label: 'Pesée (onglet Pressoir)' } };
const formulaireCat = (db, catId) => FORMULAIRES_HORS_CATALOGUE[catId] || opDef(db, catId) || { id: catId, base: catId, label: catId };
const CHAMPS_COMMUNS = [['vin', 'Stade et couleur du vin', { bare: true, noObl: true, vin: true }], ['operateurs', 'Opérateur(s)', { bare: true }], ['notes', 'Notes', { def: 'texte' }], ['docs', 'Documents joints', { bare: true }]];
// opérations qui fixent le stade / la couleur du vin (mêmes listes que VIN_CREE + VIN_APRES des formulaires)
const FORM_VIN = ['pressurage', 'entree_mout', 'assemblage', 'tirage', 'reprise', 'debourbage', 'soutirage', 'transfert', 'intrant', 'froid', 'filtration', 'suivi'];
function champsStd(type) {
  const L = (CHAMPS_STD[type] || [CH_DATE]).concat(FORMULAIRES_HORS_CATALOGUE[type] || FORM_PROPRES_TYPES.includes(type) ? [] : CHAMPS_COMMUNS.filter((c) => !c[2].vin || FORM_VIN.includes(type)));
  return L.map(([k, label, o]) => ({ k, label, ...(o || {}) }));
}
const champStd = (type, k) => champsStd(type).find((c) => c.k === k) || null;
// deux comportements au même formulaire (débourbage, soutirage, transfert) : réglages copiables de l'un à l'autre
const memeFormulaire = (a, b) => a === b || (!!CHAMPS_STD[a] && CHAMPS_STD[a] === CHAMPS_STD[b]);

/* ---------- configuration d'un formulaire ---------- */
const formulaireBrut = (db, catId) => ((db && db.formulaires) || []).find((x) => x && x.id === catId) || null;
// 0.96.0-alpha.1 (audit des opérations, lot 2) : une opération sans formulaire personnalisé reçoit son formulaire d'origine (14b) ;
// un formulaire déjà personnalisé (entrée dans db.formulaires) n'est jamais touché
// 0.201.0-alpha.1 : o = { niveau, type, sauf } — au niveau « essentiel », un formulaire encore d'origine range ses champs peu utilisés dans
// « Plus de champs » (14e) ; rien n'est écrit dans la base, un formulaire personnalisé n'est jamais touché
function formulaireDe(db, catId, o) {
  const b = formulaireBrut(db, catId); const x = b || formulaireOrigine(catId) || {};
  let champs = x.champs && typeof x.champs === 'object' ? x.champs : {}; let perso = Array.isArray(x.perso) ? x.perso.filter((p) => p && p.id) : [];
  // 0.116.0-alpha.1 : conditions aussi gardées à part (b.conditions) — une version antérieure qui réenregistre le formulaire les retire des
  // champs mais garde cette clé ; elles reviennent à la lecture (champ encore présent, sans condition propre)
  const K = b && b.conditions && typeof b.conditions === 'object' ? b.conditions : null;
  if (K) { champs = { ...champs }; Object.keys(K).forEach((k) => { if (k.startsWith('perso:')) return; if (!(champs[k] || {}).si) champs[k] = { ...(champs[k] || {}), si: K[k] }; });
    perso = perso.map((p) => (!p.si && K[`perso:${p.id}`] ? { ...p, si: K[`perso:${p.id}`] } : p)); }
  if (b && Array.isArray(b.lignes)) perso = perso.map((p) => (b.lignes.includes(p.id) && !p.ligne ? { ...p, ligne: true } : p)); // 0.179.0-alpha.1 : même garde pour « chaque moût »
  const out = { id: catId, champs, perso, perso_: !!b, origine: !b && !!formulaireOrigine(catId) };
  return o && formulaireNiveauAllege(o.niveau) ? formulaireAllege(out, o.type || formulaireTypeDe(db, catId), o.sauf) : out;
}
const champCfg = (cfg, k) => (cfg && cfg.champs && cfg.champs[k]) || {};
// pesée (0.25.0-alpha.2) : relevés qui n'ont de sens que si l'état sanitaire n'est pas « Sain » (pourriture acide, pourriture grise…).
// Champ standard marqué siAltere (condition active sauf si on la retire) ; champ personnalisé : sa case, sinon d'après son nom.
const SI_ALTERE_RE = /pourri|botryt|o[iï]dium|mildiou|alt[eé]r[eé]/i;
const etatSain = (f) => !!f && f.etat === 'sain';
const champSiAltere = (cfg, k) => { const s = champStd('pesee', k); if (!s || !s.siAltere) return false; const c = champCfg(cfg, k); return c.siAltere === undefined ? true : !!c.siAltere; };
const persoSiAltere = (d) => !!d && (typeof d.siAltere === 'boolean' ? d.siAltere : SI_ALTERE_RE.test(String(d.label || '')));
// réglage effectif d'un champ standard (un champ indispensable reste toujours visible et n'est jamais « obligatoire » en plus ; un champ fixe
// reste toujours visible et peut être rendu obligatoire)
function champEffectif(cfg, type, k) {
  const s = champStd(type, k) || {}; const c = champCfg(cfg, k);
  return { ...s, vis: s.ess || s.fixe || (s.garde && c.vis === 'masque') ? 'visible' : (['visible', 'replie', 'masque'].includes(c.vis) ? c.vis : s.replie ? 'replie' : 'visible'), // 0.115.0-alpha.1 : s.replie = replié par défaut
     obligatoire: !s.ess && !s.noObl && !!c.obligatoire && (!!s.fixe || c.vis !== 'masque'), libelle: String(c.libelle || '').trim(), aide: String(c.aide || '').trim(), defaut: c.defaut,
    siAltere: !!s.siAltere && (c.siAltere === undefined ? true : !!c.siAltere), ...(c.si && !s.ess && !s.fixe && !s.garde ? { si: c.si } : {}), ...(c.allege && !s.ess && !s.fixe ? { allege: true } : {}) }; // 0.116.0-alpha.1 : condition d'affichage
}
const formulairePerso = (db, catId) => !!formulaireBrut(db, catId) && (() => { const f = formulaireDe(db, catId); return f.perso.length > 0 || Object.keys(f.champs).some((k) => { const c = f.champs[k] || {}; return (c.vis && c.vis !== 'visible') || c.obligatoire || c.libelle || c.aide || (c.defaut != null && c.defaut !== '') || c.siAltere === false; }); })();
const codeDe = (label) => norm(label).replace(/[^a-z0-9]+/g, '').replace(/^[0-9]+/, '').slice(0, 20) || 'champ';
const nouvelIdChamp = () => `c${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.replace(/[^a-z0-9]/g, '');
// variables des formules : champs numériques personnalisés (par leur code) + quelques valeurs de l'opération
const FORMULE_STD = [['volume', 'volume de l’opération (hL)'], ['litres', 'volume de l’opération (L)'], ['kg', 'poids de raisin (kg)'], ['bouteilles', 'nombre de flacons'], ['temperature', 'température saisie (°C)'], ['densite', 'densité saisie'], ['jours', 'durée (jours)'], ['dosage', 'dosage (g/L)']];
function formuleVarsStd(type, f) {
  const n = (x) => (hasNum(x) ? num(x) : null); f = f || {}; if (type === 'marc') type = 'pressurage'; // 0.179.0-alpha.1 : carnet de pressoir
  let L = null;
  if (hasNum(f.volL)) L = num(f.volL); else if (type === 'entree_mout') L = sum(f.entrees || [], (e) => sum(e.dests || [], (d) => d.volL)); else if (['assemblage', 'tirage'].includes(type)) L = sum(f.sources || [], (s) => s.volL); else if (type === 'pressurage') L = sum(Object.values(f.frac || {}), (x) => x.volL); else if (hasNum(f.volMesure)) L = num(f.volMesure);
  const kg = type === 'pressurage' ? sum(f.charges || [], (c) => c.kg) : type === 'pesee' && hasNum(f.brutKg) && hasNum(f.tareKg) ? num(f.brutKg) - num(f.tareKg) : n(f.kg);
  return { volume: L != null ? L / 100 : null, litres: L, kg, bouteilles: n(f.nbBouteilles) != null ? n(f.nbBouteilles) : n(f.nb), temperature: n(f.tempC), densite: n(f.densite), jours: n(f.jours), dosage: n(f.dosageGL) };
}
// formules : + − × ÷, parenthèses, nombres (virgule ou point), variables (code), fonctions min, max, abs, arrondi(x[, décimales])
function formuleAnalyser(src) {
  const s = String(src || ''); let i = 0; const err = (m) => { throw new Error(m); }; const vars = new Set();
  const esp = () => { while (i < s.length && /\s/.test(s[i])) i += 1; };
  const expr = () => { let a = terme(); for (;;) { esp(); const c = s[i]; if (c === '+' || c === '-') { i += 1; const b = terme(); const x = a; a = c === '+' ? { op: '+', a: x, b } : { op: '-', a: x, b }; } else return a; } };
  const terme = () => { let a = facteur(); for (;;) { esp(); const c = s[i]; if (c === '*' || c === '/' || c === '×' || c === '÷') { i += 1; const b = facteur(); a = { op: c === '*' || c === '×' ? '*' : '/', a, b }; } else return a; } };
  const facteur = () => {
    esp(); const c = s[i];
    if (c === '-' || c === '+') { i += 1; const a = facteur(); return c === '-' ? { op: 'neg', a } : a; }
    if (c === '(') { i += 1; const a = expr(); esp(); if (s[i] !== ')') err('parenthèse non fermée'); i += 1; return a; }
    if (c === '{') { const j = s.indexOf('}', i); if (j < 0) err('accolade non fermée'); const v = s.slice(i + 1, j).trim(); i = j + 1; if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(v)) err(`variable « ${v} » invalide`); vars.add(v.toLowerCase()); return { v: v.toLowerCase() }; }
    if (/[0-9.,]/.test(c || '')) { let j = i; while (j < s.length && /[0-9.,]/.test(s[j])) j += 1; const t = s.slice(i, j).replace(',', '.'); i = j; if (!/^\d*\.?\d+$|^\d+\.$/.test(t)) err(`nombre « ${t} » invalide`); return { n: parseFloat(t) }; }
    if (/[A-Za-z]/.test(c || '')) {
      let j = i; while (j < s.length && /[A-Za-z0-9_]/.test(s[j])) j += 1; const id = s.slice(i, j).toLowerCase(); i = j; esp();
      if (s[i] === '(') { i += 1; const args = []; esp(); if (s[i] !== ')') { for (;;) { args.push(expr()); esp(); if (s[i] === ',' || s[i] === ';') { i += 1; continue; } break; } } esp(); if (s[i] !== ')') err('parenthèse non fermée'); i += 1;
        if (!['min', 'max', 'abs', 'arrondi'].includes(id)) err(`fonction « ${id} » inconnue (min, max, abs, arrondi)`); return { f: id, args }; }
      vars.add(id); return { v: id };
    }
    err(c ? `caractère « ${c} » inattendu` : 'formule incomplète');
    return null;
  };
  if (!s.trim()) err('formule vide');
  const arbre = expr(); esp(); if (i < s.length) err(`caractère « ${s[i]} » inattendu`);
  return { arbre, vars: [...vars] };
}
function formuleCalculer(arbre, vals) {
  const ev = (t) => {
    if (!t) return null; if ('n' in t) return t.n; if ('v' in t) { const x = vals[t.v]; return x == null || Number.isNaN(x) ? null : x; }
    if (t.f) { const a = t.args.map(ev); if (a.some((x) => x == null)) return null; if (t.f === 'min') return a.length ? Math.min(...a) : null; if (t.f === 'max') return a.length ? Math.max(...a) : null; if (t.f === 'abs') return Math.abs(a[0]); const k = Math.pow(10, Math.round(a[1] || 0)); return Math.round(a[0] * k) / k; }
    if (t.op === 'neg') { const a = ev(t.a); return a == null ? null : -a; }
    const a = ev(t.a), b = ev(t.b); if (a == null || b == null) return null;
    if (t.op === '+') return a + b; if (t.op === '-') return a - b; if (t.op === '*') return a * b; return b === 0 ? null : a / b;
  };
  const r = ev(arbre); return r == null || !Number.isFinite(r) ? null : r;
}
function formuleEval(src, vals) { try { return formuleCalculer(formuleAnalyser(src).arbre, vals || {}); } catch (e) { return null; } }

/* ---------- valeurs saisies ---------- */
const cpVide = (d, v) => (d.type === 'ouinon' ? v !== true : d.type === 'multi' || d.type === 'equip' ? !(Array.isArray(v) && v.length) : d.type === 'calcul' ? v == null : v == null || String(v).trim() === '');
// valeurs des champs numériques et calculés (les calculs peuvent s'enchaîner)
function champsNumeriques(defs, fv, vars) {
  const vals = { ...(vars || {}) }; defs.filter((d) => d.type === 'nombre').forEach((d) => { const v = fv[d.id]; vals[d.code] = hasNum(v) ? num(v) : null; });
  const calc = defs.filter((d) => d.type === 'calcul'); const res = {};
  for (let pas = 0; pas < calc.length + 1; pas += 1) { let chg = false; calc.forEach((d) => { const r = formuleEval(d.formule, vals); const x = r == null ? null : (hasNum(d.dec) ? Math.round(r * Math.pow(10, num(d.dec))) / Math.pow(10, num(d.dec)) : r); if (res[d.id] !== x) { res[d.id] = x; vals[d.code] = x; chg = true; } }); if (!chg) break; }
  return res;
}
// champs.valeurs (formulaire) → op.champs ; garde les valeurs d'anciens champs (supprimés depuis) pour ne rien perdre
function champsValeurs(defs, fv, vars, anciens) {
  fv = fv || {}; const calc = champsNumeriques(defs, fv, vars); const out = [];
  defs.forEach((d) => {
    let v = d.type === 'calcul' ? calc[d.id] : fv[d.id];
    if (d.type === 'equip') { const e = cpEquipValeur(v); if (e) out.push({ id: d.id, code: d.code, label: d.label, type: 'equip', ...(d.journal === false ? { journal: false } : {}), ...e }); return; } // 0.172.0-alpha.1
    if (d.type === 'nombre' || d.type === 'duree') v = hasNum(v) ? num(v) : null; else if (d.type === 'ouinon') v = v === true ? true : null; else if (d.type === 'multi') v = Array.isArray(v) && v.length ? v.filter(Boolean) : null; else if (d.type !== 'calcul') v = v == null ? null : String(v).trim() || null;
    if (v == null) return; const un = d.type === 'duree' ? dureeUnite(d, fv[cpCleUnite(d.id)]) : d.unite;
    out.push({ id: d.id, code: d.code, label: d.label, type: d.type, ...(un ? { unite: un } : {}), ...(hasNum(d.dec) ? { dec: num(d.dec) } : {}), ...(d.journal === false ? { journal: false } : {}), valeur: v });
  });
  (Array.isArray(anciens) ? anciens : []).forEach((a) => { if (a && a.id && !defs.some((d) => d.id === a.id)) out.push(a); });
  return out;
}
const champsEtat = (op) => { const o = {}; (Array.isArray(op && op.champs) ? op.champs : []).forEach((c) => { if (c && c.id) { o[c.id] = c.type === 'equip' ? cpEquipEtat(c) : typeof c.valeur === 'number' ? String(c.valeur).replace('.', ',') : c.valeur; if (c.type === 'duree' && c.unite) o[cpCleUnite(c.id)] = c.unite; } }); return o; };
// nombre affiché : décimales réglées, sinon celles saisies (jusqu'à 4)
const fmtChamp = (v, dec) => (hasNum(dec) ? fmt(v, num(dec)) : num(v).toLocaleString('fr-FR', { maximumFractionDigits: 4 }));
const champValeurTexte = (c) => { const v = c.valeur; if (v == null || v === '') return ''; if (c.type === 'ouinon') return v === true ? 'oui' : 'non'; if (Array.isArray(v)) return v.join(', '); if (typeof v === 'number') return `${fmtChamp(v, c.dec)}${c.unite ? ` ${c.unite}` : ''}`; if (c.type === 'date') return fmtDate(v); return `${v}${c.unite && c.type === 'texte' ? ` ${c.unite}` : ''}`; };
// « Libellé : valeur · … » (journal : sans les champs marqués « pas dans le journal »)
const champsTexte = (op, journal) => (Array.isArray(op && op.champs) ? op.champs : []).filter((c) => c && (!journal || c.journal !== false)).map((c) => { const t = champValeurTexte(c); return t ? `${c.label} : ${t}` : ''; }).filter(Boolean).join(' · ');

/* ---------- contrôles à la validation ---------- */
const vide = (v) => v == null || (typeof v === 'string' && !v.trim()) || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
function champStdVide(db, type, k, f) {
  switch (k) {
    case 'lignes': return !(f.lignes || []).some((l) => l.produitId);
    case 'pertes': return !(f.pertes || []).some((p) => num(p.volL) > 0);
    case 'prepUses': return !(f.prepUses || []).some((u) => u.prepId);
    case 'operateurs': return !operateursValides(db, f.operateurs).length;
    case 'crus': return !Object.keys(f.crus || {}).some((c) => f.crus[c] != null && f.crus[c] !== '');
    case 'cepages': return !Object.keys(f.cepages || {}).some((c) => num(f.cepages[c]) > 0);
    case 'source': return !f.sourcePortionId;
    case 'densites': return !(hasNum(f.densBase) && hasNum(f.densMix));
    case 'brutTare': return !(hasNum(f.brutKg) && hasNum(f.tareKg));
    default: { const v = champPropreVide(k, f); return v === undefined ? vide(f[k]) : v; } // 0.115.0-alpha.1 : clés des formulaires propres
  }
}
// opts.nouveau === false (correction d'une opération déjà enregistrée) : les champs devenus obligatoires depuis ne bloquent pas la correction
// 0.48.0-alpha.1 : champsErreurDetail → { msg, champ } (champ standard k, « entrees.<i>.<clé> » pour un moût, « perso:<id> ») ou null ;
// champsErreurs (message seul) inchangé
function champsErreurDetail(db, catId, type, f, opts) {
  const cfg = formulaireDe(db, catId); const nom = (c) => c.libelle || c.label; const oblig = !(opts && opts.nouveau === false);
  const sain = type === 'pesee' && etatSain(f); // pesée « Sain » : les relevés de pourriture sont sans objet (ni exigés ni contrôlés)
  // 0.116.0-alpha.1 : un champ dont la condition n'est pas remplie est caché et jamais exigé
  const avecSi = Object.values(cfg.champs || {}).some((c) => c && c.si) || cfg.perso.some((p) => p.si); const mouts = type === 'entree_mout';
  const etat = avecSi ? fcEtat(cfg, type, f, (opts && opts.ctx) || fcContexte(db, typeof getR === 'function' ? getR(db, isoOK(f.date) ? f.date : undefined) : null, f)) : null;
  for (const s of oblig ? champsStd(type) : []) {
    if (['docs', 'vin'].includes(s.k)) continue; const c = champEffectif(cfg, type, s.k); if (!c.obligatoire || (sain && c.siAltere) || (etat && !etat.actif(s.k))) continue;
    if (s.ligne) continue; // 0.179.0-alpha.1 : champs de chaque moût contrôlés moût par moût (lignesErreurDetail)
    if (champStdVide(db, type, s.k, f)) return { msg: `« ${nom(c)} » est obligatoire.`, champ: s.k };
  }
  if (mouts) { const x = lignesErreurDetail(cfg, f, oblig); if (x) return x; } // 0.179.0-alpha.1
  const cache = (d) => !!etat && !etat.actif(`perso:${d.id}`);
  return champsPersoErreurDetail(mouts ? persoDOperation(cfg.perso) : cfg.perso, type, f, oblig, sain ? (d) => persoSiAltere(d) || cache(d) : etat ? cache : null);
}
function champsErreurs(db, catId, type, f, opts) { const d = champsErreurDetail(db, catId, type, f, opts); return d ? d.msg : ''; }
// champs personnalisés seuls (aussi pour le carnet de pressoir : champs personnalisés du pressurage) ; sauf(d) : champ sans objet
function champsPersoErreurDetail(perso, type, f, oblig, sauf) {
  const fv = f.champs || {}; const calc = champsNumeriques(perso, fv, formuleVarsStd(type, f));
  for (const d of perso) {
    if (sauf && sauf(d)) continue;
    const v = d.type === 'calcul' ? calc[d.id] : fv[d.id]; const E = (msg) => ({ msg, champ: `perso:${d.id}` });
    if (oblig && d.obligatoire && cpVide(d, v)) return E(d.type === 'ouinon' ? `« ${d.label} » doit être coché.` : `« ${d.label} » est obligatoire.`);
    if (d.type === 'duree' && v != null && String(v).trim() !== '') { if (!hasNum(v)) return E(`« ${d.label} » : nombre attendu.`); if (num(v) < 0) return E(`« ${d.label} » : au moins 0.`); }
    if (d.type === 'nombre' && v != null && String(v).trim() !== '') { if (!hasNum(v)) return E(`« ${d.label} » : nombre attendu.`); if (hasNum(d.min) && num(v) < num(d.min)) return E(`« ${d.label} » : au moins ${fmt(d.min)}${d.unite ? ` ${d.unite}` : ''}.`); if (hasNum(d.max) && num(v) > num(d.max)) return E(`« ${d.label} » : au plus ${fmt(d.max)}${d.unite ? ` ${d.unite}` : ''}.`); }
    if (d.type === 'liste' && v && (d.options || []).length && !(d.options || []).includes(v)) return E(`« ${d.label} » : choisissez dans la liste.`);
  }
  return null;
}
function champsPersoErreurs(perso, type, f, oblig, sauf) { const d = champsPersoErreurDetail(perso, type, f, oblig, sauf); return d ? d.msg : ''; }
// nouvelle opération : valeurs par défaut des champs (standard et personnalisés)
function formulaireDefauts(db, catId, type, s, garder) {
  const cfg = formulaireDe(db, catId); const g = garder || {};
  champsStd(type).forEach((c) => {
    const x = champCfg(cfg, c.k); if (x.defaut == null || x.defaut === '' || (Array.isArray(x.defaut) && !x.defaut.length) || g[c.k]) return;
    if (c.ligne) { const k = c.k.slice(2); s.entrees = (s.entrees || []).map((e) => (vide(e[k]) || k === 'qualifId' || k === 'couleur' || k === 'cepageId' ? { ...e, [k]: x.defaut } : e)); return; }
    s[c.k] = Array.isArray(x.defaut) ? [...x.defaut] : x.defaut;
  });
  if (type === 'entree_mout' && persoDeLigne(cfg.perso).length) s.entrees = (s.entrees || []).map((e) => ligneChampsDefauts(cfg.perso, e)); // 0.179.0-alpha.1 : champs de chaque moût
  const ch = { ...(s.champs || {}) }; persoDOperation(cfg.perso).forEach((d) => { if (ch[d.id] == null && d.defaut != null && d.defaut !== '' && d.type !== 'calcul') ch[d.id] = d.type === 'multi' || d.type === 'equip' ? [].concat(d.defaut) : d.type === 'ouinon' ? d.defaut === true || d.defaut === 'oui' : d.defaut; });
  if (Object.keys(ch).length) s.champs = ch;
  return s;
}
// valeurs par défaut d'une nouvelle ligne de moût
const ligneDefauts = (db, catId, e) => { const cfg = formulaireDe(db, catId); const out = { ...e }; ['qualifId', 'couleur', 'fractionId', 'cepageId', 'millesime'].forEach((k) => { const x = champCfg(cfg, `e.${k}`); if (x.defaut != null && x.defaut !== '') out[k] = x.defaut; }); return ligneChampsDefauts(cfg.perso, out); };

/* ---------- fiches à imprimer : chaque champ personnalisé devient une donnée pré-remplie (clé cf<id>) ---------- */
const CHAMPS_FICHE = []; // [[clé, libellé (opération)]]
function syncFormulaires(db) {
  cpEquipSync(db); // 0.172.0-alpha.1 : noms du parc (champs personnalisés « équipement »)
  const L = []; ((db && db.formulaires) || []).forEach((x) => { const op = FORMULAIRES_HORS_CATALOGUE[x.id] || opList(db).find((o) => o.id === x.id); (x.perso || []).forEach((p) => { if (p && p.id) L.push([`cf${p.id}`, `${p.label} (${op ? op.label : x.id})`]); }); });
  // 0.96.0-alpha.1 : champs des formulaires d'origine (une clé par champ, commune aux opérations qui le partagent)
  const vus = new Set(L.map((x) => x[0])); formulairesOrigineChamps().forEach(([id, label]) => { if (!vus.has(`cf${id}`)) { vus.add(`cf${id}`); L.push([`cf${id}`, `${label} (formulaire d’origine)`]); } });
  CHAMPS_FICHE.splice(0, CHAMPS_FICHE.length, ...L);
}
// valeurs des champs personnalisés d'une fiche : { cf<id>: texte }
function champsAtomes(db, type, f) {
  const ch = Array.isArray(f && f.champs) ? f.champs : champsValeurs(formulaireDe(db, (f && f.sousType) || type).perso, (f && f.champs) || {}, formuleVarsStd(type, f || {}), []);
  const o = {}; ch.forEach((c) => { if (c && c.id) o[`cf${c.id}`] = champValeurTexte(c); }); return o;
}

/* ---------- enregistrement de la configuration ---------- */
// champs standard réglés d'un formulaire → forme gardée (réglages sans effet écartés)
function formulaireChampsNorm(type, src) {
  const champs = {};
  Object.keys(src || {}).forEach((k) => {
    const c = src[k] || {}; const st = champStd(type, k); const x = {};
    if (st && st.ess) { if (c.libelle) x.libelle = String(c.libelle).trim().slice(0, 60); if (c.aide) x.aide = String(c.aide).trim().slice(0, 300); if (Object.keys(x).length) champs[k] = x; return; }
    const fixe = !!(st && st.fixe); // toujours affiché (mention du ticket de pesée)
    if (st && st.siAltere && c.siAltere === false) x.siAltere = false; // pesée : relevé proposé même si l'état sanitaire est « Sain »
    if (['replie', 'masque'].includes(c.vis) && !fixe && !(st && st.garde && c.vis === 'masque') && !(c.vis === 'replie' && st && st.replie)) x.vis = c.vis; else if (c.vis === 'visible' && st && st.replie) x.vis = 'visible'; // 0.115.0-alpha.1 : champ replié par défaut rendu « affiché »
    if (c.obligatoire && (fixe || c.vis !== 'masque') && !(st && st.noObl)) x.obligatoire = true;
    if (c.libelle && String(c.libelle).trim() && !(st && st.bare)) x.libelle = String(c.libelle).trim().slice(0, 60);
    if (c.aide && String(c.aide).trim()) x.aide = String(c.aide).trim().slice(0, 300);
    { const si = st && st.garde ? null : fcNorm(c.si); if (si) x.si = si; } // 0.116.0-alpha.1 : condition d'affichage (un champ indispensable est refusé par fcControle)
    if (c.defaut != null && c.defaut !== '' && !(Array.isArray(c.defaut) && !c.defaut.length) && (!st || st.def)) x.defaut = Array.isArray(c.defaut) ? c.defaut.slice(0, 30) : String(c.defaut).slice(0, 120);
    if (Object.keys(x).length) champs[k] = x;
  });
  return champs;
}
// champs personnalisés d'un formulaire → { perso } contrôlés, ou { msg } (0.96.0-alpha.1 : aussi pour les formulaires d'origine ; champ replié,
// durée avec ses unités, date qui propose de planifier une opération, marque « d'origine »)
function formulairePersoNorm(type, liste) {
  const perso = []; const codes = new Set(['volume', 'litres', 'kg', 'bouteilles', 'temperature', 'densite', 'jours', 'dosage', 'min', 'max', 'abs', 'arrondi']); const labels = new Set();
  for (const p0 of (liste || [])) {
    const p = { ...p0 }; const label = String(p.label || '').trim().slice(0, 60); if (!label) return { msg: 'Chaque champ personnalisé doit avoir un nom.' };
    if (labels.has(norm(label))) return { msg: `Deux champs s’appellent « ${label} ».` }; labels.add(norm(label));
    if (!CP_TYPES.some((t) => t[0] === p.type)) return { msg: `« ${label} » : type de champ inconnu.` };
    const id = /^[a-z][a-z0-9]{2,30}$/.test(String(p.id || '')) ? p.id : nouvelIdChamp();
    let code = String(p.code || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '') || codeDe(label); if (/^[0-9]/.test(code)) code = `c${code}`;
    const base = code; let k = 2; while (codes.has(code)) { code = `${base}${k}`; k += 1; } codes.add(code);
    const opts = uniq((p.options || []).map((o) => String(o || '').trim()).filter(Boolean)).slice(0, 60);
    if (['liste', 'multi'].includes(p.type) && !opts.length) return { msg: `« ${label} » : ajoutez au moins un choix.` };
    if (hasNum(p.min) && hasNum(p.max) && num(p.min) > num(p.max)) return { msg: `« ${label} » : le minimum dépasse le maximum.` };
    const duree = p.type === 'duree';
    const it = { id, code, label, type: p.type, position: p.position === 'debut' ? 'debut' : 'fin', ...(p.obligatoire && p.type !== 'calcul' ? { obligatoire: true } : {}), ...(p.journal === false ? { journal: false } : {}), ...(type === 'pesee' && typeof p.siAltere === 'boolean' ? { siAltere: p.siAltere } : {}),
      ...(String(p.aide || '').trim() ? { aide: String(p.aide).trim().slice(0, 300) } : {}), ...(!duree && String(p.unite || '').trim() && CP_NUM.concat(['texte']).includes(p.type) ? { unite: String(p.unite).trim().slice(0, 16) } : {}),
      ...(duree ? { unites: dureeUnites(p), unite: dureeUnite(p, p.unite) } : {}),
      ...(CP_NUM.includes(p.type) && hasNum(p.dec) ? { dec: Math.max(0, Math.min(4, Math.round(num(p.dec)))) } : {}), ...(p.type === 'nombre' && hasNum(p.min) ? { min: num(p.min) } : {}), ...(p.type === 'nombre' && hasNum(p.max) ? { max: num(p.max) } : {}),
      ...(['liste', 'multi'].includes(p.type) ? { options: opts } : {}), ...(p.type === 'equip' && cpEquipTypes(p).length ? { equipTypes: cpEquipTypes(p) } : {}),
      ...(p.replie && !p.obligatoire ? { replie: true } : {}), ...(p.type === 'date' && p.planifier && /^[a-z][a-z0-9_]{1,40}$/.test(String(p.planifier)) ? { planifier: String(p.planifier) } : {}), ...(p.origine ? { origine: true } : {}), ...(p.ligne && type === 'entree_mout' ? { ligne: true } : {}) /* 0.179.0-alpha.1 : rempli pour chaque moût */, ...(fcNorm(p.si) ? { si: fcNorm(p.si) } : {}) }; // 0.116.0-alpha.1 : condition d'affichage
    if (p.type === 'calcul') it.formule = String(p.formule || '').trim().slice(0, 300);
    if (p.defaut != null && p.defaut !== '' && p.type !== 'calcul') it.defaut = p.type === 'equip' ? uniq([].concat(p.defaut).filter((x) => typeof x === 'string' && x)).slice(0, CP_EQUIP_MAX) : p.type === 'multi' ? [].concat(p.defaut).filter((x) => opts.includes(x)) : p.type === 'ouinon' ? !!(p.defaut === true || p.defaut === 'oui') : String(p.defaut).slice(0, 120);
    if (it.defaut === false || (Array.isArray(it.defaut) && !it.defaut.length)) delete it.defaut;
    perso.push(it);
  }
  // formules : syntaxe et variables connues (champs numériques de ce formulaire ou valeurs de l'opération)
  const numCodes = new Set([...FORMULE_STD.map((x) => x[0]), ...perso.filter((p) => CP_NUM.includes(p.type)).map((p) => p.code)]);
  for (const p of perso.filter((x) => x.type === 'calcul')) {
    let a; try { a = formuleAnalyser(p.formule); } catch (e) { return { msg: `Formule de « ${p.label} » : ${e.message}.` }; }
    const inc = a.vars.filter((v) => !numCodes.has(v)); if (inc.length) return { msg: `Formule de « ${p.label} » : variable inconnue « ${inc[0]} ».` }; if (a.vars.includes(p.code)) return { msg: `Formule de « ${p.label} » : un champ ne peut pas se calculer à partir de lui-même.` };
  }
  return { perso };
}
// 0.115.0-alpha.1 : typeF = type du formulaire propre (14c) ; l'écoulage garde aussi les réglages de son transfert de secours
function formulaireSave(db, catId, s, typeF) {
  const cat = FORMULAIRES_HORS_CATALOGUE[catId] || opList(db).find((x) => x.id === catId) || (OP_LABELS0[catId] ? { id: catId, base: catId } : null); if (!cat) return fail('Opération introuvable.');
  const type = typeF && (typeF === cat.base || typeF === formulaireTypePropre(catId) || formulaireTypePlus(catId, typeF)) ? typeF : (formulaireTypePropre(catId) && !typeF ? formulaireTypePropre(catId) : cat.base || catId); const champs = formulaireChampsNorm(type, (s && s.champs) || {});
  // 0.179.0-alpha.1 : deux formulaires pour les mêmes réglages (carnet de pressoir, « Pressurage » du catalogue) — un champ indispensable de l'un
  // garde les réglages de l'autre
  if (FORMULAIRES_PLUS[catId]) { const av = ((formulaireBrut(db, catId) || {}).champs) || {}; const autres = [cat.base, ...FORMULAIRES_PLUS[catId]].filter((t) => t !== type); champsStd(type).filter((c) => c.ess || c.fixe).forEach((c) => { if (!av[c.k] || !autres.some((t) => { const o = champStd(t, c.k); return o && !o.ess && !o.fixe; })) return; const { libelle, aide, ...reste } = av[c.k]; const x = { ...reste, ...(champs[c.k] || {}) }; if (Object.keys(x).length) champs[c.k] = x; }); }
  const rp = formulairePersoNorm(type, (s && s.perso) || []); if (rp.msg) return fail(rp.msg); const perso = rp.perso;
  { const fc = fcControle(type, champs, perso); if (fc) return fail(fc.msg, { champ: fc.champ }); } // 0.116.0-alpha.1
  if (!Array.isArray(db.formulaires)) db.formulaires = [];
  // 0.96.0-alpha.1 : réglages identiques au formulaire d'origine → l'opération redevient « non personnalisée » (elle suivra son formulaire d'origine)
  if (formulaireEgalOrigine(catId, champs, perso)) { db.formulaires = db.formulaires.filter((x) => x.id !== catId); return okr({ perso, origine: true }); }
  const i = db.formulaires.findIndex((x) => x.id === catId); const item = { ...(i >= 0 ? db.formulaires[i] : {}), id: catId, champs, perso, modifieLe: todayISO() };
  { const K = {}; Object.keys(champs).forEach((k) => { if (champs[k].si) K[k] = champs[k].si; }); perso.forEach((p) => { if (p.si) K[`perso:${p.id}`] = p.si; }); if (Object.keys(K).length) item.conditions = K; else delete item.conditions; }
  { const G = perso.filter((p) => p.ligne).map((p) => p.id); if (G.length) item.lignes = G; else delete item.lignes; } // 0.179.0-alpha.1 : champs de chaque moût, aussi gardés à part // 0.116.0-alpha.1 : copie des conditions (versions antérieures)
  if (i >= 0) db.formulaires[i] = item; else db.formulaires.push(item);
  return okr({ perso });
}
function formulaireReset(db, catId) { db.formulaires = (db.formulaires || []).filter((x) => x.id !== catId); return okr(); }
function formulaireCopier(db, deId, versId) { const src = formulaireBrut(db, deId); if (!src) return fail('Ce formulaire n’est pas personnalisé.'); const c = clone(src); c.perso = (c.perso || []).map((p) => { const { origine, ...r } = p; return { ...r, id: nouvelIdChamp() }; }); return formulaireSave(db, versId, c); } // 0.96.0-alpha.1 : un champ d'origine copié ailleurs n'y est plus « d'origine »
