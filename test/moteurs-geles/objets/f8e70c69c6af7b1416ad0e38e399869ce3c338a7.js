/* ============ OPÉRATIONS FUSIONNÉES (0.131.0-alpha.1) ============
   Demande de l'exploitation du 18/12/2026 : quatre opérations du catalogue faisaient double emploi ; choix validé « fusionner les opérations ».
     Stabilisation protéique (bentonite)                 → Collage
     Ajustement du CO₂ (carbonication, désoxygénation)   → Inertage et gaz dissous (azote, CO₂)
     Assemblage de millésimes                            → Assemblage
     Livraison en vinaigrerie                            → Prestations viniques (distillerie, vinaigrerie)
   L'opération en double devient INTERNE (plus proposée nulle part ; son nom reste lisible dans le journal, les fiches et les registres) ;
   ses champs propres rejoignent le formulaire d'origine de l'opération gardée (14b : test de stabilité protéique, CO₂ dissous avant et
   après, destination). Rien n'est modifié dans les opérations déjà saisies. Un plan de vinification ou un favori qui visait le doublon mène
   à l'opération gardée (opFusionVers).
   « Stabilisation tartrique par électrodialyse » et « … par échangeurs de cations » restent deux opérations (choix validé : deux techniques).
   Base existante : libellés et aides des opérations gardées mis à jour UNE fois, seulement s'ils sont encore ceux d'origine
   (trace settings.ops131 SANS DATE, dans SYNC_TRACES) ; « interne » vient du catalogue d'origine à l'ouverture (30-store).
   Une version antérieure garde la trace et les libellés (ils sont dans la base) et ne propose plus les doublons d'une base réenregistrée ici. */
const OPS_FUSIONNEES = { stab_proteique: 'collage', ajustement_co2: 'inertage', assemblage_millesimes: 'assemblage', vinaigrerie: 'distillerie' };
const opFusionVers = (id) => OPS_FUSIONNEES[id] || id;
const opFusionDoublons = (id) => Object.keys(OPS_FUSIONNEES).filter((k) => OPS_FUSIONNEES[k] === id);
const opFusionnee = (id) => !!OPS_FUSIONNEES[id];
// valeurs d'origine d'avant la 0.131 : [opération, champ, valeur d'avant] — la nouvelle valeur vient de DEFAULT_OPERATIONS
const OPS_131_ORIGINE = [
  ['inertage', 'label', 'Inertage (azote, CO₂)'],
  ['inertage', 'aide', 'Ciel de cuve ou contenant inerté au gaz pour protéger le vin de l’oxygène.'],
  ['collage', 'aide', 'Clarification par une colle (bentonite, gélatine, protéines végétales, colle de poisson…).'],
  ['distillerie', 'label', 'Prestations viniques (distillerie)'],
  ['distillerie', 'aide', 'Vins, lies ou bourbes livrés à la distillerie (prestations viniques, obligation réglementaire) : le volume saisi sort du stock. Les lies et bourbes déjà enregistrées comme pertes d’un soutirage ou d’un débourbage ne sont pas à ressaisir.'],
];
const OPS_131_TRACE = 'ops131';
function opsFusionMigrer131(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {}; if (S[OPS_131_TRACE]) return db;
  const L = db.lists && Array.isArray(db.lists.operations) ? db.lists.operations : null; const ch = [];
  if (L) {
    const D = DEFAULT_OPERATIONS();
    OPS_131_ORIGINE.forEach(([id, f, de]) => {
      const i = L.findIndex((x) => x && x.id === id); const d = D.find((x) => x.id === id); if (i < 0 || !d) return;
      const a = d[f] == null ? '' : d[f]; if (a === de || (L[i][f] == null ? '' : L[i][f]) !== de) return;
      // une autre opération proposée porte déjà ce nom : libellé gardé
      if (f === 'label' && L.some((y, j) => j !== i && y && norm(y.label) === norm(a))) return;
      L[i] = { ...L[i], [f]: a }; ch.push({ cle: `lists.operations.${id}.${f}`, de, a });
    });
  }
  // sans date : même trace sur tous les appareils
  db.settings = { ...S, [OPS_131_TRACE]: { version: '0.131.0-alpha.1', changements: ch } };
  return db;
}
