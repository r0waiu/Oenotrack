/* ============ CONFORMITÉ RÉGLEMENTAIRE : ALERTES JUSTES ET ÉCARTABLES (0.142.0-alpha.1) ============
   Demande de l'exploitation (capture de Traçabilité › Conformité réglementaire) : « des alertes fausses ou qui doivent être effaçables ».
   Choix validés le 18/12/2026 :
   - sans analyse de SO₂ total, le cumul des sulfitages n'est plus une non-conformité mais une information « à confirmer par une analyse »
     (le SO₂ ajouté au moût se combine ensuite) ; une analyse au-dessus du plafond reste non conforme ;
   - charbon et auxiliaires éliminés ensuite (bentonite, PVPP, colles, adjuvants de filtration) : jugés sur la dose de chaque traitement,
     le cumul seulement affiché ;
   - une alerte s'écarte avec un motif, tracée (qui, quand), et revient seulement si la valeur augmente ; « Remettre » la rétablit.
   Données : db.conformiteEcarts = [{ id, lotId, cle, valeur, motif, par, le }] (un écart par lot et par alerte). */
const CONF_AUX_FAMILLES = ['charbon', 'bentonite', 'pvpp', 'colle', 'filtration'];
const CONF_AUX_MOTS = /charbon|noir activ|bentonite|pvpp|polyvinylpolypyrrolidone|gelatine|ichtyocolle|colle de poisson|casein|albumin|proteines? (de pois|vegetale)|kaolin|silice|diatom|perlite|kieselguhr/;
const CONF_MOTIF_MAX = 300; const CONF_ECARTS_MAX = 5000;
const confCleTexte = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
// produit éliminé après usage (adsorbant, clarifiant, adjuvant de filtration) : dose jugée traitement par traitement
function confAuxiliaire(p) {
  if (!p) return false; const f = confCleTexte(p.famille);
  if (CONF_AUX_FAMILLES.some((x) => confCleTexte(x) === f)) return true;
  return CONF_AUX_MOTS.test(confCleTexte(p.nom));
}
// dose la plus forte d'un traitement de ce produit sur le lot ou ses lots d'origine (g/hL ou mL/hL du produit)
function confDoseTraitementMax(db, R, lotId, produitId) {
  const ids = new Set([lotId, ...(typeof ancestors === 'function' ? ancestors(db, lotId) : [])]);
  return (R.apps || []).filter((x) => x && x.produitId === produitId && x.lotId && ids.has(x.lotId) && x.dose != null).reduce((m, x) => Math.max(m, x.dose), 0);
}
// clé d'une alerte (type et produit ou composé), pour l'écarter
const confCle = (a) => `${a.type}|${a.produitId || a.espece || a.apporteurId || ''}`;
const confEcartDe = (db, lotId, cle) => (db.conformiteEcarts || []).find((e) => e && e.lotId === lotId && e.cle === cle) || null;
// alerte écartée : écart du même lot et de la même alerte, valeur pas plus haute qu'au moment de l'écart
function confEcartee(db, lotId, a) {
  const e = confEcartDe(db, lotId, confCle(a)); if (!e) return null;
  if (a.valeur != null && e.valeur != null && a.valeur > num(e.valeur) + 1e-6) return null; return e;
}
// alerte qui compte (pastille, « non conforme ») : ni justifiée, ni simple information, ni écartée
const confCompte = (a) => !!a && !a.justifie && !a.info && !a.ecarte;
function conformiteEcarter(db, R, lotId, cle, motif, uid, maintenant) {
  const m = String(motif || '').trim(); if (!m) return fail('Indiquez le motif pour écarter cette alerte.', { champ: 'motif' });
  const bil = vbBilanAlertes(db, lotId); if (!bil && (!R.lots || !R.lots[lotId])) return fail('Lot introuvable.'); // 0.199.0-alpha.1 : aussi une alerte du bilan par revendication
  const a = (bil ? bil.alertes : lotConformite(db, R, lotId)).find((x) => confCle(x) === cle); if (!a) return fail('Cette alerte n’existe plus pour ce lot.');
  if (!Array.isArray(db.conformiteEcarts)) db.conformiteEcarts = [];
  const le = maintenant || new Date().toISOString(); const ex = confEcartDe(db, lotId, cle);
  const val = { lotId, cle, valeur: a.valeur != null ? a.valeur : null, motif: m.slice(0, CONF_MOTIF_MAX), par: uid || '', le };
  if (ex) Object.assign(ex, val); else { if (db.conformiteEcarts.length >= CONF_ECARTS_MAX) return fail('Trop d’alertes écartées : remettez-en d’abord.'); db.conformiteEcarts.push({ id: nid(db, 'ce'), ...val }); }
  return okr({ lotId, cle });
}
function conformiteRemettre(db, id) {
  const i = (db.conformiteEcarts || []).findIndex((e) => e && e.id === id); if (i < 0) return fail('Écart introuvable.');
  db.conformiteEcarts.splice(i, 1); return okr();
}
// nom de la personne qui a écarté l'alerte (compte, sinon opérateur, sinon « l'appareil »)
const confParNom = (db, id) => { if (!id) return '—'; const u = (db.utilisateurs || []).find((x) => x && x.id === id) || (db.operateurs || []).find((x) => x && x.id === id); return u ? (u.nom || u.identifiant || id) : id; };
