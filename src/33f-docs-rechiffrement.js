/* ============ DOCUMENTS DU DOSSIER RECHIFFRÉS APRÈS UN CHANGEMENT DU MOT DE PASSE DE L'ÉQUIPE (0.124.0-alpha.1) ============
   Constat relevé en 0.100.0-alpha.1 : après un changement du mot de passe de l'équipe, les documents déjà dans le dossier relié restaient
   chiffrés avec l'ancien (la synchronisation ne les renvoyait pas : même nom « <id>.chiffre ») — un appareil relié ensuite ne pouvait pas
   les lire. Choix validé « rechiffrer tout de suite » : juste après le changement, l'appareil réécrit chaque document du dossier avec le
   nouveau mot de passe, en montrant l'avancement ; coupé en route, il reprend à la synchronisation suivante ; un document qu'il n'a pas
   est rechiffré par un appareil qui l'a (tout appareil qui a la nouvelle clé fait le travail qui reste).
   Base : settings.docsRechiffrement = { cleId (nouvelle clé), de (clé d'avant), ids [documents à rechiffrer, notés au changement],
   faits { [id]: 1 }, le, par } — réuni champ par champ à la synchronisation (SYNC_SOUS_OBJETS) ; une version antérieure le garde sans
   s'en servir. Rien n'est jamais déchiffré avec l'ancien mot de passe : les documents sont renvoyés depuis la copie de l'appareil. */
const DOCS_RECHIFFRE_LOT = 10; // documents notés « faits » dans la base par lots (une synchronisation coupée ne refait que le dernier lot)
// changement du mot de passe de l'équipe : documents de la base à rechiffrer dans le dossier (o : { cleId, de, maintenant, uid })
function docsRechiffrementDebut(db, o) {
  o = o || {}; db.settings = db.settings || {};
  const ids = ((db && db.docs) || []).filter((d) => d && d.id).map((d) => String(d.id));
  if (!o.cleId || !o.de || o.de === o.cleId || !ids.length) { delete db.settings.docsRechiffrement; return null; }
  db.settings.docsRechiffrement = { cleId: String(o.cleId), de: String(o.de), ids, faits: {}, le: o.maintenant || new Date().toISOString(), ...(o.uid ? { par: o.uid } : {}) };
  return db.settings.docsRechiffrement;
}
// → null (rien en cours) | { cleId, de, le, total, n (faits), reste [ids encore cités par la base], fini }
function docsRechiffrementEtat(db) {
  const r = db && db.settings && db.settings.docsRechiffrement; if (!r || typeof r !== 'object' || !r.cleId || !Array.isArray(r.ids)) return null;
  const presents = new Set(((db && db.docs) || []).filter((d) => d && d.id).map((d) => String(d.id))); const faits = (r.faits && typeof r.faits === 'object') ? r.faits : {};
  const ids = [...new Set(r.ids.map(String))].filter((id) => presents.has(id)); // un document supprimé depuis ne compte plus
  const reste = ids.filter((id) => !faits[id]);
  return { cleId: String(r.cleId), de: String(r.de || ''), le: String(r.le || ''), total: ids.length, n: ids.length - reste.length, reste, fini: !reste.length };
}
// documents réécrits avec la nouvelle clé (sur une copie de la base)
function docsRechiffrementNoter(db, ids) {
  const r = db && db.settings && db.settings.docsRechiffrement; if (!r || !Array.isArray(ids) || !ids.length) return db;
  r.faits = { ...((r.faits && typeof r.faits === 'object') ? r.faits : {}) }; ids.forEach((id) => { r.faits[String(id)] = 1; });
  return db;
}
// phrase de l'état (carte du chiffrement, Sauvegarde & Drive) ; absents = documents de la liste qui ne sont pas sur cet appareil
function docsRechiffrementTexte(x, absents) {
  if (!x) return ''; if (x.fini) return `Documents du dossier rechiffrés avec le nouveau mot de passe : ${x.total} sur ${x.total}.`;
  const base = `Documents du dossier rechiffrés avec le nouveau mot de passe : ${x.n} sur ${x.total}.`;
  return absents ? `${base} ${absents} document(s) ne sont pas sur cet appareil : un appareil qui les a les rechiffrera à sa prochaine synchronisation.` : base;
}
