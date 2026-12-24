/* ============ 0.184.0-alpha.1 — « CES DONNÉES SONT LES MIENNES » : base saisie par-dessus le jeu d'exemple ============
   Le jeu d'exemple porte meta.exemple : il ne va jamais dans un dossier de synchronisation et ne se réunit jamais (0.126.0-alpha.2). Qui a
   saisi ses vraies données par-dessus restait bloqué : exporter une sauvegarde ne retire pas la marque. L'action retire la marque après une
   confirmation forte ; un administrateur seulement (sans identifiants : la personne de l'appareil) ; un point de restauration est écrit
   avant par l'interface (68wa). Rien n'est supprimé : les données d'exemple encore présentes sont comptées et dites, elles partiront avec
   les autres dans le dossier relié (l'outil « retirer le jeu d'exemple d'une base mêlée » n'a pas été retenu).
   La base ouvre une nouvelle « souche » (meta.souche, motif « miennes ») : un autre appareil déjà relié au même dossier demande quoi faire
   au lieu de réunir d'office — les identifiants du jeu d'exemple sont les mêmes sur tous les appareils. */
const BASE_MIENNE_COLLS = () => [...BASE_DONNEES_METIER, 'planNettoyage', 'planMaintenance'];
// ex : bases d'exemple connues (le jeu de l'application) → { nouveaux, exemple, parColl [{ coll, nouveaux, exemple }] }
function baseMienneBilan(db, ex) {
  const E = (Array.isArray(ex) ? ex : [ex]).filter(Boolean); const parColl = []; let nouveaux = 0; let exemple = 0;
  BASE_MIENNE_COLLS().forEach((k) => {
    const L = Array.isArray(db && db[k]) ? db[k].filter((x) => x && typeof x === 'object' && x.id != null && !x.modele && x.origine !== 'eau') : []; if (!L.length) return;
    const ids = new Set(); E.forEach((b) => { (Array.isArray(b[k]) ? b[k] : []).forEach((x) => { if (x && x.id != null) ids.add(String(x.id)); }); });
    const n = L.filter((x) => !ids.has(String(x.id))).length; nouveaux += n; exemple += L.length - n; parColl.push({ coll: k, nouveaux: n, exemple: L.length - n });
  });
  return { nouveaux, exemple, parColl };
}
const baseMiennePermis = (db, uid) => !!(db && db.meta && db.meta.exemple) && (!securiteActive(db) || estAdmin(db, uid));
// retire la marque du jeu d'exemple (o : { uid, maintenant, appareil, compris, bilan })
function baseMienne(db, o) {
  o = o || {};
  if (!(db && db.meta && db.meta.exemple)) return fail('Cette base n’est pas marquée comme jeu d’exemple.');
  if (!baseMiennePermis(db, o.uid)) return fail('Action réservée aux administrateurs.');
  if (o.bilan && !o.bilan.nouveaux) return fail('Aucune donnée saisie par vous : cette base ne contient que le jeu d’exemple. Réinitialisez à vide pour commencer la vôtre.');
  if (!o.compris) return fail('Cochez la case pour confirmer.', { champ: 'compris' });
  const le = o.maintenant || new Date().toISOString();
  db.meta.exemple = false; db.meta.exempleRepris = { le, version: APP_VERSION, ...(o.uid ? { par: o.uid } : {}), ...(o.bilan ? { exemple: o.bilan.exemple } : {}) };
  db.meta.souche = baseSoucheNouvelle('miennes', { maintenant: le, appareil: o.appareil, uid: o.uid });
  if (securiteActive(db)) auditAjouter(db, { uid: o.uid || '', action: 'securite', resume: 'Base saisie par-dessus le jeu d’exemple reprise comme données de l’exploitation', ...(o.appareil ? { appareil: o.appareil } : {}) });
  return okr({ souche: db.meta.souche });
}
// attente de la synchronisation relue d'après la base actuelle : la marque du jeu d'exemple vient d'être retirée sur cet appareil
function syncAttenteActuelle(a, db) {
  if (!a || (db && db.meta && db.meta.exemple)) return a || null;
  return a.motif === 'exemple' || a.motif === 'exempleSeul' ? { ...a, motif: 'remplace', nature: 'miennesIci', le: '' } : a;
}
