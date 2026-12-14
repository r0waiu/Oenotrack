/* ============ CATALOGUE DES OPÉRATIONS : noms, classement, doublons (0.95.0-alpha.2 — audit des opérations, lot 1) ============
   Décisions de l'exploitation du 10/12/2026 (docs/audit-operations/RAPPORT.md, § 5) :
   - opérations renommées (« Réception de vin », « Réception de moûts », « Stabilisation tartrique par le froid », « Nutrition des levures »…),
     aides corrigées, groupes « Mouvements de vin » (transfert, soutirage, mise en fût, ouillage — comme iDFloWine et Isacuve),
     « Contrôles & mesures » et « Entrées & stock », « Assemblage & stock » devenu « Assemblages & réserve » ;
   - « Acidification » et « Désacidification » séparées (avant : une seule opération) ;
   - « Reprise de stock (externes) » et « Morceaux de bois de chêne » plus proposées (internes : l'historique garde leur nom) ;
   - une réception de vin dit son origine (achat, retour d'un stockage extérieur, stock de départ) ;
   - « Écoulage » et « Pressurage des marcs » du catalogue ouvrent le formulaire propre quand une vendange est encuvée.
   Base existante : seuls les libellés, aides, groupes et objets ENCORE à leur valeur d'origine changent, une fois (settings.termes095,
   tracé) ; une valeur réglée par l'exploitation est gardée ; les identifiants ne changent jamais ; rien n'est supprimé.
   Une version antérieure garde les nouveaux libellés (réglages de la base) et les champs inconnus d'elle. */
// [id de l'opération, champ, valeur d'origine d'avant 0.95] — la nouvelle valeur est celle du catalogue d'origine (DEFAULT_OPERATIONS)
const OPS_095_ORIGINE = [
  ['entree_mout', 'label', 'Entrée de moûts'],
  ['entree_vin', 'label', 'Entrée de vin'],
  ['entree_vin', 'groupe', 'Vendange & moûts'],
  ['entree_vin', 'aide', 'Vin acheté ou reçu d’un partenaire (vendeur de vins) : en contenant ou en bouteilles sur lattes.'],
  ['enzymage', 'aide', 'Ajout d’enzymes pectolytiques au moût : facilite le débourbage et la clarification.'],
  ['maceration', 'aide', 'Vins rouges et rosés de macération : encuvage des raisins, durée et température de macération relevées.'],
  ['saignee', 'aide', 'Rosé de saignée : jus tiré d’une cuve de macération de raisins noirs après quelques heures de contact (précisez la couleur rosé).'],
  ['eraflage', 'aide', 'Vendange éraflée (égrappée) et foulée à l’encuvage : proportion de vendange entière gardée et observations.'],
  ['nutrition', 'label', 'Nutrition (activateur, azote)'],
  ['remontage', 'aide', 'Vins rouges et macérations : extraction, aération, homogénéisation ; densité et température relevées.'],
  ['ecoulage', 'aide', 'Vins rouges : le vin de goutte est séparé du marc en fin de cuvaison (le marc part au pressoir).'],
  ['pressurage_marcs', 'aide', 'Après l’écoulage, le marc est pressé : le vin de presse va dans un autre contenant (assemblé ou non au vin de goutte) ; le marc est enregistré comme perte.'],
  ['acidification', 'label', 'Acidification / désacidification'],
  ['acidification', 'aide', 'Ajustement de l’acidité (acide tartrique, carbonate de calcium…) dans les limites autorisées.'],
  ['acidification', 'motif', 'Ajustement de l’acidité'],
  ['intrant', 'label', 'Ajout d’intrants'],
  ['soutirage', 'groupe', 'Élevage & stabilisation'],
  ['transfert', 'groupe', 'Élevage & stabilisation'],
  ['entonnage', 'groupe', 'Élevage & stabilisation'],
  ['ouillage', 'groupe', 'Élevage & stabilisation'],
  ['elevage_bois', 'label', 'Contrôle d’élevage sous bois'],
  ['copeaux', 'aide', 'Copeaux ou douelles de chêne : pratique autorisée par le règlement (UE) 2019/934, mais interdite par certains cahiers des charges et labels (à vérifier).'],
  ['degustation', 'label', 'Dégustation / contrôle'],
  ['degustation', 'groupe', 'Élevage & stabilisation'],
  ['degustation', 'aide', 'Dégustation ou contrôle de la cuve (aspect, odeur, goût, température) : observations dans les notes.'],
  ['froid', 'label', 'Passage au froid'],
  ['stab_tartrique', 'label', 'Stabilisation tartrique (CMC, KPA…)'],
  ['stab_tartrique', 'aide', 'Stabilisation par additif (carboxyméthylcellulose, polyaspartate de potassium, mannoprotéines…) au lieu ou en complément du froid.'],
  ['stab_cations', 'label', 'Traitement par échangeurs de cations'],
  ['jaugeage', 'groupe', 'Élevage & stabilisation'],
  ['etape', 'groupe', 'Élevage & stabilisation'],
  ['assemblage', 'groupe', 'Assemblage & stock'],
  ['lot_cuve', 'groupe', 'Assemblage & stock'],
  ['regroupement', 'groupe', 'Assemblage & stock'],
  ['assemblage_millesimes', 'groupe', 'Assemblage & stock'],
  ['mise_reserve', 'groupe', 'Assemblage & stock'],
  ['reprise', 'groupe', 'Assemblage & stock'],
  ['preparation', 'label', 'Préparation'],
  ['tirage', 'label', 'Tirage (mixtion)'],
  ['sortie', 'label', 'Vente de vin en vrac'],
  ['sortie', 'aide', 'Vin ou moût vendu en vrac et enlevé (DAE) : le volume sort du stock de la cave.'],
  ['sortie', 'motif', 'Vente en vrac'],
  ['distillerie', 'aide', 'Lies, bourbes ou vins livrés à la distillerie (obligation réglementaire) : le volume sort du stock.'],
];
// groupes renommés : aussi pour les opérations créées par l'exploitation qui y sont rangées
const OPS_095_GROUPES = [['Assemblage & stock', 'Assemblages & réserve']];
function opsMigrer095(out) {
  const s = out.settings || (out.settings = {}); if (s.termes095) return out;
  const L = out.lists && Array.isArray(out.lists.operations) ? out.lists.operations : []; const D = DEFAULT_OPERATIONS(); const ch = [];
  OPS_095_ORIGINE.forEach(([id, f, de]) => {
    const i = L.findIndex((x) => x && x.id === id); const d = D.find((x) => x.id === id); if (i < 0 || !d) return;
    const a = d[f] == null ? '' : d[f]; if (a === de || (L[i][f] == null ? '' : L[i][f]) !== de) return;
    if (f === 'label' && L.some((y, j) => j !== i && y && norm(y.label) === norm(a))) return; // une opération de l'exploitation porte déjà ce nom : libellé gardé
    L[i] = { ...L[i], [f]: a }; ch.push({ cle: `lists.operations.${id}.${f}`, de, a });
  });
  OPS_095_GROUPES.forEach(([de, a]) => L.forEach((x, i) => { if (x && x.groupe === de) { L[i] = { ...x, groupe: a }; if (!ch.some((c) => c.cle === `lists.operations.${x.id}.groupe`)) ch.push({ cle: `lists.operations.${x.id}.groupe`, de, a }); } }));
  // « Désacidification » : l'exploitation a déjà créé la sienne → celle d'origine est masquée (jamais deux opérations du même nom proposées)
  { const i = L.findIndex((x) => x && x.id === 'desacidification'); if (i >= 0 && !L[i].masque && L.some((y, j) => j !== i && y && norm(y.label) === norm(L[i].label))) { L[i] = { ...L[i], masque: true }; ch.push({ cle: 'lists.operations.desacidification.masque', de: false, a: true }); } }
  s.termes095 = { version: APP_VERSION, changements: ch }; // sans date : même trace sur tous les appareils (aucun conflit de synchronisation)
  return out;
}

/* ---------- réception de vin : origine (0.95.0-alpha.2) ----------
   op.origine = achat | retour | depart. « achat » s'enregistre sous « Réception de vin » (sousType entree_vin, partenaire obligatoire) ;
   « retour » et « depart » sous la reprise de stock (sans sous-type, partenaire facultatif) : toutes les versions rejouent et corrigent
   les deux. Une reprise d'avant 0.95 n'a pas d'origine : elle reste « non précisée ». */
const RECEPTION_ORIGINES = [['achat', 'Achat ou vin reçu d’un partenaire'], ['retour', 'Retour d’un stockage extérieur'], ['depart', 'Stock de départ (mise en service d’Œnotrack)']];
const RECEPTION_ORIGINES_COURT = { achat: 'achat ou réception', retour: 'retour de stockage', depart: 'stock de départ' };
const receptionOrigineNorm = (v) => (RECEPTION_ORIGINES.some((x) => x[0] === v) ? v : '');
const receptionOrigineDe = (op) => receptionOrigineNorm(op && op.origine) || (op && op.sousType === 'entree_vin' ? 'achat' : '');
// 0.114.0-alpha.1 : une réception créée par l'exploitation (sous-type perso_…) garde son sous-type ; son origine est dans op.origine
const receptionSousType = (origine, actuel) => (/^perso_/.test(actuel || '') ? actuel : origine === 'achat' ? 'entree_vin' : receptionOrigineNorm(origine) ? '' : actuel || '');
const receptionOrigineTexte = (op) => { const o = receptionOrigineDe(op); return o && !(o === 'achat' && op.sousType === 'entree_vin') ? RECEPTION_ORIGINES_COURT[o] : ''; };

/* ---------- « Écoulage » et « Pressurage des marcs » choisis dans le catalogue (audit OP21) ----------
   Avec une vendange encuvée (Pressoir › Encuvage & écoulage), l'opération ouvre le formulaire propre (lot de goutte ou de presse,
   estimation recalée) ; sans elle, ou sur une cuve qui n'est pas une cuve de vendange, c'est le transfert d'avant. */
const ROUGE_SORTIES_CATALOGUE = ['ecoulage', 'pressurage_marcs'];
function rougeSortieCatalogue(db, R, type, preset) {
  const st = ROUGE_SORTIES_CATALOGUE.includes(type) ? type : ROUGE_SORTIES_CATALOGUE.includes((preset || {}).sousType) ? preset.sousType : ''; if (!st || typeof vendangesEnCuve !== 'function') return null;
  const V = vendangesEnCuve(db, R); const pid = (preset || {}).portionId || '';
  if (pid) return V.some((x) => x.portion.id === pid) ? { sousType: st, portionId: pid } : null;
  return V.length ? { sousType: st, portionId: V.length === 1 ? V[0].portion.id : '' } : null;
}

/* ---------- acidification, désacidification, enrichissement d'un même lot (audit OP08) : alerte, jamais un refus ----------
   Règlement (UE) n° 1308/2013, annexe VIII, partie I, section C : l'acidification et l'enrichissement (sauf dérogation), ainsi que
   l'acidification et la désacidification d'un même produit, s'excluent mutuellement — relevé de mémoire, À VÉRIFIER dans le texte. */
const ACIDITE_EXCLUSIONS = { acidification: ['desacidification', 'enrichissement'], desacidification: ['acidification'], enrichissement: ['acidification'] };
const ACIDITE_NOMS = { acidification: 1, desacidification: 1, enrichissement: 1 };
// phrases entières (traduites telles quelles) : pratique déjà reçue × pratique saisie
const ACIDITE_MSG = {
  desacidification: (c, d) => `Le lot ${c} a déjà reçu une désacidification le ${d} : l’acidification et la désacidification d’un même produit s’excluent (règlement (UE) n° 1308/2013, annexe VIII — à vérifier).`,
  enrichissement: (c, d) => `Le lot ${c} a déjà reçu un enrichissement le ${d} : l’acidification et l’enrichissement d’un même produit s’excluent, sauf dérogation (règlement (UE) n° 1308/2013, annexe VIII — à vérifier).`,
  acidification: (c, d) => `Le lot ${c} a déjà reçu une acidification le ${d} : l’acidification et la désacidification d’un même produit s’excluent (règlement (UE) n° 1308/2013, annexe VIII — à vérifier).`,
  acidification_enrichissement: (c, d) => `Le lot ${c} a déjà reçu une acidification le ${d} : l’acidification et l’enrichissement d’un même produit s’excluent, sauf dérogation (règlement (UE) n° 1308/2013, annexe VIII — à vérifier).`,
};
const aciditePratique = (o) => (o && o.type === 'intrant' && ACIDITE_NOMS[o.sousType] ? o.sousType : o && o.enrichissement ? 'enrichissement' : '');
function aciditeAlerte(db, R, catId, s, sauf) {
  const contre = ACIDITE_EXCLUSIONS[catId]; if (!contre) return null; const ops = (db && db.ops) || [];
  const lots = opLotsVises(R, s); const B = (R && R.opsByLot) || {};
  for (let i = 0; i < lots.length; i += 1) {
    const o = (B[lots[i]] || []).map((id) => ops.find((x) => x && x.id === id)).filter((x) => x && x.id !== sauf && contre.includes(aciditePratique(x))).sort((a, b) => (a.date < b.date ? 1 : -1))[0];
    if (o) { const l = (R.lots || {})[lots[i]] || {}; const p = aciditePratique(o);
      return { lotId: lots[i], opId: o.id, pratique: p, msg: ACIDITE_MSG[p === 'acidification' && catId === 'enrichissement' ? 'acidification_enrichissement' : p](l.code || '', fmtDate(o.date)) }; }
  }
  return null;
}
