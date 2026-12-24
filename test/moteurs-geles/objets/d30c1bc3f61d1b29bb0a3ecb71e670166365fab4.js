/* ============ ÉQUIPEMENTS PROPOSÉS SELON L'OPÉRATION (0.114.0-alpha.1) ============
   Demande de l'exploitation du 14/12/2026 : « lors des opérations tous les équipements sont proposés ; je souhaite que seuls les
   équipements associés (choix / type) à l'opération soient proposés ». Choix validés : « types + équipements », « types d'origine par
   opération », « Autres équipements (n) replié ».
   lists.operations[].equipements = { types: [catégories du parc (EQUIP_CATEGORIES)], ids: [équipements précis] } posé par l'exploitation
   (Paramètres › Opérations › Catalogue) ; absent = types d'origine du comportement (OP_EQUIP_ORIGINE, dans le code, jamais dans la base) ;
   { types: [], ids: [] } = aucun filtre (tous les équipements). Une version antérieure garde le champ (opération du catalogue) et propose tout. */
// 0.115.0-alpha.1 : aussi le froid et le chauffage (base « froid » : froid, thermovinification, flash, stabulation…), le tirage, le dégorgement
// et la mise en flacons (champ replié par défaut) ; types d'origine propres à une opération : OP_EQUIP_ORIGINE_ID (mise : habillage + pompes)
const OP_EQUIP_BASES = ['transfert', 'soutirage', 'debourbage', 'filtration', 'froid', 'tirage', 'degorgement', 'intrant', 'suivi', 'assemblage', 'jaugeage', 'sortie' /* 0.196.0-alpha.1 */]; // formulaires qui ont le champ « Équipements utilisés »
const OP_EQUIP_ORIGINE = { transfert: ['transfert'], soutirage: ['transfert'], debourbage: ['transfert', 'cuverie'], filtration: ['filtration'], froid: ['froid'], tirage: ['tirage'], degorgement: ['degorgement'], intrant: ['transfert', 'cuverie'], suivi: ['mesure'], assemblage: ['transfert', 'cuverie'], jaugeage: ['mesure'], sortie: ['transfert'] }; // 0.172.0-alpha.1 : ajout d'intrants (pompe, agitateur) et relevés (instruments)
const OP_EQUIP_ORIGINE_ID = { filtration_bourbes: ['filtration', 'transfert'], recharge_solera: ['transfert'],  mise_bouteille: ['degorgement', 'transfert'], remontage: ['transfert'], delestage: ['transfert', 'cuverie'], aeration_fa: ['transfert'], pigeage: ['cuverie'], batonnage: ['cuverie'], micro_oxygenation: ['cuverie'] };
const opEquipOrigineDe = (catId, base) => (OP_EQUIP_ORIGINE_ID[catId] || OP_EQUIP_ORIGINE[base] || []).slice();
const OP_EQUIP_MAX = 200;
const opEquipBase = (db, catId) => { const d = opDef(db, catId); return (d && d.base) || catId || ''; };
const opEquipPossible = (db, catId) => OP_EQUIP_BASES.includes(opEquipBase(db, catId));
// réglage nettoyé : catégories connues, équipements existants (un équipement retiré de la liste reste dans la base, mais n'est plus compté)
function opEquipNorm(x, db) {
  if (!x || typeof x !== 'object') return null;
  const cats = EQUIP_CATEGORIES.map((c) => c[0]); const ids = new Set(((db && db.lists && db.lists.equipements) || []).filter((e) => e && e.id).map((e) => e.id));
  const types = uniq((Array.isArray(x.types) ? x.types : []).filter((t) => cats.includes(t)));
  const eq = uniq((Array.isArray(x.ids) ? x.ids : []).filter((i) => typeof i === 'string' && i && (!db || ids.has(i)))).slice(0, OP_EQUIP_MAX);
  return { types: cats.filter((c) => types.includes(c)), ids: eq };
}
// réglage en vigueur d'une opération : { types, ids, origine (types d'origine), filtre (au moins un type ou un équipement) }
function opEquipReglage(db, catId) {
  const d = opDef(db, catId); const base = opEquipBase(db, catId);
  const r = d && d.equipements && typeof d.equipements === 'object' ? opEquipNorm(d.equipements, db) : null;
  if (r) return { ...r, origine: false, filtre: !!(r.types.length || r.ids.length) };
  const types = opEquipOrigineDe(catId, base); return { types, ids: [], origine: true, filtre: types.length > 0 };
}
const opEquipOrigine = (db, catId) => opEquipOrigineDe(catId, opEquipBase(db, catId));
// équipements du formulaire : associés (type coché ou choisi un par un, plus ceux déjà choisis) et autres (rangés à part, repliés)
// Aucun équipement associé en service : tout est proposé directement (tous: true), sinon le formulaire n'offrirait rien.
function opEquipementsProposes(db, catId, garder) {
  const G = Array.isArray(garder) ? garder : garder ? [garder] : []; const L = equipementsProposes(db, G); const R = opEquipReglage(db, catId);
  if (!R.filtre) return { associes: L, autres: [], filtre: false, tous: false, reglage: R };
  const ok = (e) => R.ids.includes(e.id) || R.types.includes(equipCategorie(e));
  const associes = L.filter((e) => ok(e) || G.includes(e.id)); const autres = L.filter((e) => !associes.includes(e));
  if (!L.some(ok)) return { associes: L, autres: [], filtre: true, tous: true, reglage: R };
  return { associes, autres, filtre: true, tous: false, reglage: R };
}
// enregistrement (catalogue) : null = retour aux types d'origine ; { types: [], ids: [] } = tous les équipements
function opEquipSet(db, catId, x) {
  const L = opCatEnsure(db); const it = L.find((y) => y.id === catId); if (!it) return fail('Opération introuvable.');
  if (x == null) { delete it.equipements; syncOps(db); return okr({ origine: true }); }
  const cats = EQUIP_CATEGORIES.map((c) => c[0]);
  if ((x.types || []).some((t) => !cats.includes(t))) return fail('Type d’équipement inconnu.', { champ: 'equipements.types' });
  const ids = new Set((db.lists.equipements || []).map((e) => e && e.id)); if ((x.ids || []).some((i) => !ids.has(i))) return fail('Équipement introuvable.', { champ: 'equipements.ids' });
  const n = opEquipNorm(x, db); const o = opEquipOrigineDe(it.id, it.base);
  if (!n.ids.length && n.types.length === o.length && n.types.every((t) => o.includes(t))) { delete it.equipements; syncOps(db); return okr({ origine: true }); } // identique à l'origine : rien à garder
  it.equipements = n; syncOps(db); return okr({ origine: false });
}
/* ---------- créer une opération sur tous les comportements (audit OP51) ----------
   0.114.0-alpha.1 : en plus des sept comportements d'avant, une opération de l'exploitation peut reprendre un soutirage, un débourbage,
   un assemblage, un jaugeage, une réception de vin, une préparation, un dégorgement ou une sortie de flacons sur lattes. Le formulaire
   est celui du comportement ; le sous-type = l'identifiant de l'opération (lu par toutes les versions : type connu). Restent propres
   (jamais une variante) : pesée, pressurage, réception de moûts, tirage et mise, déclassement, suivi du levain. */
const OP_COMPORTEMENTS_PLUS = [
  ['soutirage', 'Soutirage vers un autre contenant', 'soutirage sur lies, passage en fût… avec lies et pertes'],
  ['debourbage', 'Débourbage d’un moût', 'débourbage, flottation… bourbes enregistrées comme perte'],
  ['assemblage', 'Assemblage de plusieurs cuves', 'assemblage de cuvée, coupage… crée un nouveau lot'],
  ['jaugeage', 'Mesure du volume (jaugeage)', 'jaugeage, recalage du volume après contrôle'],
  ['reprise', 'Entrée de vin en cave', 'achat, retour de stockage, stock de départ… crée un lot'],
  ['preparation', 'Préparation (levain, pied de cuve, liqueur)', 'préparation saisie dans les Tirages'],
  ['degorgement', 'Dégorgement de flacons', 'dégorgement saisi dans le Dégorgement : crée un lot fini'],
  ['casse', 'Sortie de flacons sur lattes', 'casse, prélèvement, vente… flacons retirés du stock'],
];
const OP_COMPORTEMENTS_PROPRES = ['apport', 'pressurage', 'entree_mout', 'tirage', 'declassement', 'alimentation'];
// groupe proposé à la création selon le comportement (modifiable)
const OP_GROUPE_PAR_BASE = () => ({ soutirage: OP_GROUPE_MOUVEMENTS, transfert: OP_GROUPE_MOUVEMENTS, debourbage: OP_GROUPE_VENDANGE, assemblage: OP_GROUPE_ASSEMBLAGES, jaugeage: OP_GROUPE_CONTROLES, reprise: OP_GROUPE_ENTREES, preparation: OP_GROUPE_BOUTEILLES, degorgement: OP_GROUPE_BOUTEILLES, casse: OP_GROUPE_BOUTEILLES, sortie: OP_GROUPE_SORTIES, etape: OP_GROUPE_BOUTEILLES });
const opComportementsTous = () => [...OP_COMPORTEMENTS, ...OP_COMPORTEMENTS_PLUS];
// nature d'une sortie de flacons (opération de l'exploitation à base « casse ») : choisie dans le catalogue
const OP_SORTIES_NATURES = () => ['casse', 'prelevement', 'vente', 'destruction'];
