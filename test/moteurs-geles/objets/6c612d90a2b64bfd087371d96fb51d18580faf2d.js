/* ============ STOCKAGE DE CET APPAREIL : PLACE, CONSERVATION, ALERTES (0.87.0-alpha.1, audit F-M1, F-M2) ============
   La base est enregistrée dans le navigateur (33d-coffre.js : localStorage tant qu'elle y tient, IndexedDB au-delà). Ce module calcule
   ce qu'on en montre : part de l'espace accordé par le navigateur utilisée (navigator.storage.estimate), conservation durable accordée
   ou non (navigator.storage.persist : sans elle, Safari efface les données d'un site non visité depuis 7 jours et Chrome peut les
   effacer quand le disque manque de place), cause d'un enregistrement refusé. Rien n'est gardé dans la base. */
const STOCKAGE_ALERTE_PCT = 70; // part de l'espace du navigateur à partir de laquelle l'alerte s'affiche
const STOCKAGE_VERIF_MS = 10 * 60000;
// { usage, quota } (octets, navigator.storage.estimate), persiste (true | false | null = inconnu), ou ('local' | 'indexeddb'),
// taille (caractères de l'enveloppe de la base), erreur ('' | 'quota' | 'refus') → état affichable
function stockageEtat(o) {
  o = o || {}; const usage = Number(o.usage); const quota = Number(o.quota);
  const pct = isFinite(usage) && isFinite(quota) && quota > 0 ? Math.min(100, Math.round((usage / quota) * 1000) / 10) : null;
  const erreur = o.erreur === 'quota' || o.erreur === 'refus' ? o.erreur : '';
  return { pct, usage: isFinite(usage) ? usage : null, quota: isFinite(quota) && quota > 0 ? quota : null, alerte: erreur === 'quota' || (pct !== null && pct >= STOCKAGE_ALERTE_PCT),
    persiste: o.persiste === true ? true : o.persiste === false ? false : null, ou: o.ou === 'indexeddb' ? 'indexeddb' : 'local', taille: Math.max(0, Number(o.taille) || 0), erreur };
}
// message d'un enregistrement refusé : place manquante ou stockage bloqué (navigation privée, réglage du navigateur)
function stockageMessage(erreur) {
  if (erreur === 'quota') return { titre: 'Espace de stockage du navigateur plein : les dernières modifications ne sont pas enregistrées', texte: 'Le navigateur n’accorde plus de place à Œnotrack sur cet appareil. Exportez tout de suite la base complète (Paramètres › Sauvegarde & Drive), puis libérez de la place : documents joints archivés, autres sites, disque presque plein.' };
  return { titre: 'Les données ne sont pas conservées entre deux visites', texte: 'Le stockage local du navigateur est indisponible (navigation privée ou blocage). Exportez régulièrement la base complète (Paramètres › Sauvegarde & Drive) pour ne rien perdre.' };
}
// fermeture de l'onglet : confirmation tant qu'une modification n'a pas pu être enregistrée (jamais pour une base illisible gardée
// telle quelle, ni pour un onglet qui a cédé la main)
const stockageFermetureARetenir = (o) => !!(o && o.echec && !o.illisible && !o.bloque);
