/* ============ USAGE D'UN MATÉRIEL : UN SEUL ACCÈS (0.172.0-alpha.1) ============
   Le matériel d'une opération est écrit à plusieurs endroits : equipementId (pressoir d'un marc), equipementIds (champ « Équipements
   utilisés »), pesee.balanceId (bascule d'une pesée) et, depuis 0.172, un champ personnalisé de type « Équipement » (op.champs[].ids).
   Tout ce qui demande « quel matériel a servi ? » passe par opEquipIds : plan de nettoyage, plan de maintenance, fiche du matériel, fiche d'un
   lot, suppression, traçabilité d'un lot de produit. Rien n'est ajouté à la base : simple lecture.
   Champ personnalisé : valeur gardée { type: 'equip', valeur: 'Pompe A, Pompe B', ids: ['…'] } — une version antérieure lit les noms. */
const opEquipIds = (op) => {
  if (!op || typeof op !== 'object') return [];
  const champs = (Array.isArray(op.champs) ? op.champs : []).flatMap((c) => (c && c.type === 'equip' && Array.isArray(c.ids) ? c.ids : []));
  return uniq([op.equipementId, ...(Array.isArray(op.equipementIds) ? op.equipementIds : []), op.pesee && op.pesee.balanceId, ...champs].filter((x) => typeof x === 'string' && x));
};
const opUtiliseEquip = (op, id) => opEquipIds(op).includes(id);

/* ---------- champ personnalisé de type « Équipement » ---------- */
const CP_EQUIP_MAX = 40;
let CP_EQUIP_NOMS = {}; // { id: nom } du parc, tenu à jour avec les formulaires (syncFormulaires)
const cpEquipSync = (db) => { const o = {}; (((db && db.lists) || {}).equipements || []).forEach((e) => { if (e && e.id) o[e.id] = String(e.label || e.id); }); CP_EQUIP_NOMS = o; };
// état du formulaire (liste d'identifiants) → { valeur (noms), ids } ; vide → null. Un identifiant inconnu est écarté.
function cpEquipValeur(v) {
  const ids = uniq((Array.isArray(v) ? v : []).filter((x) => typeof x === 'string' && CP_EQUIP_NOMS[x])).slice(0, CP_EQUIP_MAX);
  return ids.length ? { valeur: ids.map((x) => CP_EQUIP_NOMS[x]).join(', '), ids } : null;
}
// valeur gardée → état du formulaire ; texte retapé par une version antérieure (sans ids) : retrouvé par les noms
function cpEquipEtat(c) {
  if (Array.isArray(c && c.ids)) return c.ids.filter((x) => typeof x === 'string');
  const T = String((c && c.valeur) || '').split(',').map((x) => norm(x).trim()).filter(Boolean);
  return Object.keys(CP_EQUIP_NOMS).filter((id) => T.includes(norm(CP_EQUIP_NOMS[id]).trim()));
}
// matériel proposé par le champ : types choisis dans le réglage du champ (aucun = tout le parc en service), plus ce qui est déjà choisi
const cpEquipTypes = (d) => { const C = EQUIP_CATEGORIES.map((c) => c[0]); return uniq((Array.isArray(d && d.equipTypes) ? d.equipTypes : []).filter((t) => C.includes(t))); };
function cpEquipProposes(db, d, garder) {
  const G = Array.isArray(garder) ? garder : []; const T = cpEquipTypes(d); const L = equipementsProposes(db, G);
  return T.length ? L.filter((e) => G.includes(e.id) || T.includes(equipCategorie(e))) : L;
}
