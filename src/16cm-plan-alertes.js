/* =================================================================================================
   16cm-plan-alertes.js — 0.140.0-alpha.1 : alertes du plan de nettoyage activées ou désactivées depuis le plan lui-même
   (une ligne, une section, tout le plan ; choix de l'exploitation). Même donnée que la case « Trace attendue au journal » du
   formulaire de la ligne (gardée) : planNettoyage[].enregistrer (false = consigne, sans tâche ni alerte ; la ligne reste dans le
   plan et à l'impression).
   ================================================================================================= */

const planAlertesActives = (e) => !!e && e.enregistrer !== false;
// état d'un ensemble de lignes : { total, actives }
function planAlertesEtat(L) { const T = (L || []).filter(Boolean); return { total: T.length, actives: T.filter(planAlertesActives).length }; }
// active ou désactive les alertes des lignes ids (null = tout le plan) ; une ligne d'origine modifiée cesse d'être « modèle »
function planAlertesSet(db, ids, on) {
  const P = planNettoyage(db); const S = ids == null ? null : new Set((Array.isArray(ids) ? ids : [ids]).filter(Boolean));
  const L = P.filter((e) => e && (!S || S.has(e.id))); if (!L.length) return fail('Aucune ligne du plan.');
  let n = 0; L.forEach((e) => { if (planAlertesActives(e) === !!on) return; e.enregistrer = !!on; delete e.modele; n += 1; });
  return okr({ n, total: L.length });
}
