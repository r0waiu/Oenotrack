/* ============ COMPLANTATION : PLUSIEURS CÉPAGES DANS UNE PARCELLE (0.71.0-alpha.1) ============
   Choix validés par l'exploitation : pesée « en complantation » (tous les cépages de la parcelle vendangés ensemble ; un seul cépage reste
   possible si la vendange a été séparée), parts égales entre les cépages dans la composition des lots — signalées partout « proportions
   non connues » —, pesées seulement (les moûts reçus gardent un seul cépage). Aucun nombre de pieds n'est demandé.
   Données :
   - parcelle : `cepages = [ids]` (au moins deux, le premier = cépage principal) ; `cepageId` = le premier, seul lu par les versions
     antérieures ;
   - pesée (opération `apport`) : `complantation = [ids]` (au moins deux) ; `cepageId` = le premier (versions antérieures : 100 % de ce
     cépage) ; R.raisins[id].complantation, lots pressés : `apports[].complantation` ;
   - composition d'un lot : `comp.cepages` reçoit les kilos à parts égales ; `comp.complantation = { cépage: part du lot }` (somme = part
     du lot qui vient de vignes complantées), mélangée au prorata des volumes par `mixComp`.
   Règle de cohérence : une liste ne compte que si elle contient le cépage principal (`cepageId`) — une version antérieure qui change le
   cépage d'une pesée ou d'une parcelle sans connaître la liste la rend sans effet, sans rien effacer. */
const COMPLANTATION_MAX = 12;
// ids connus de la liste des cépages, sans doublon, dans l'ordre donné ; [] s'il en reste moins de deux
function complantationNorm(db, ids) {
  const connus = new Set((((db && db.lists) || {}).cepages || []).filter((c) => c && c.id).map((c) => c.id));
  const L = uniq((Array.isArray(ids) ? ids : []).filter((x) => typeof x === 'string' && x && connus.has(x))).slice(0, COMPLANTATION_MAX);
  return L.length >= 2 ? L : [];
}
// liste valable d'un objet (parcelle : `cepages`, pesée : `complantation`) : au moins deux cépages et le cépage principal dedans
const complantationListe = (L, principal) => (Array.isArray(L) && L.length >= 2 && (!principal || L.includes(principal)) ? uniq(L.filter((x) => typeof x === 'string' && x)) : []);
// cépages d'une parcelle (complantation ou cépage principal seul)
function parcelleCepages(p) {
  if (!p) return []; const L = complantationListe(p.cepages, p.cepageId);
  if (L.length >= 2) return p.cepageId ? [p.cepageId, ...L.filter((x) => x !== p.cepageId)] : L;
  return p.cepageId ? [p.cepageId] : [];
}
const parcelleComplantee = (p) => parcelleCepages(p).length >= 2;
// cépages d'une pesée (opération, raisin rejoué ou apport d'un lot pressé)
function apportCepages(a) {
  if (!a) return []; const L = complantationListe(a.complantation, a.cepageId);
  if (L.length >= 2) return a.cepageId ? [a.cepageId, ...L.filter((x) => x !== a.cepageId)] : L;
  return a.cepageId ? [a.cepageId] : [];
}
const apportComplante = (a) => apportCepages(a).length >= 2;
// apport d'un lot pressé : la pesée rejouée fait foi (une complantation ajoutée ou retirée après le pressurage est suivie) tant que son
// cépage principal est le même
function apportSource(R, a) { const r = a && R && R.raisins ? R.raisins[a.apportId] : null; return r && r.cepageId === a.cepageId ? r : a; }
// kilos d'une pesée répartis à parts égales entre ses cépages → { cépage: kg }
function apportRepartition(a, kg) { const L = apportCepages(a); const out = {}; if (!L.length) return out; const k = num(kg) / L.length; L.forEach((c) => { out[c] = (out[c] || 0) + k; }); return out; }
// textes
const complantationTexte = (db, L) => `Complantation (${(L || []).map((c) => lbl(db, 'cepages', c)).join(', ')})`;
const apportCepageTexte = (db, a) => (apportComplante(a) ? complantationTexte(db, apportCepages(a)) : lbl(db, 'cepages', a && a.cepageId));
const parcelleCepageTexte = (db, p) => (parcelleComplantee(p) ? complantationTexte(db, parcelleCepages(p)) : p && p.cepageId ? lbl(db, 'cepages', p.cepageId) : '');
// part d'un lot issue de vignes complantées (0 à 1) et ses cépages
const compComplantationPart = (comp) => (comp && comp.complantation ? sum(Object.values(comp.complantation)) : 0);
function compComplantationTexte(db, comp) {
  const p = compComplantationPart(comp); if (!(p > 0.0005)) return '';
  const L = Object.keys(comp.complantation).filter((k) => comp.complantation[k] > 0.00005);
  return `dont ${fmt(p * 100, p < 0.1 ? 1 : 0)} % en complantation (${L.map((c) => lbl(db, 'cepages', c)).join(', ')} : proportions non connues, comptées à parts égales)`;
}
// cépages proposés à la pesée quand la parcelle est complantée : valeur spéciale du choix du cépage
const COMPLANTATION_CHOIX = '__complantation';
