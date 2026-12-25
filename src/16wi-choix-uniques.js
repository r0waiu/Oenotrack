/* ============ UN SEUL CHOIX POSSIBLE : DÉJÀ FAIT (0.200.0-alpha.1) ============
   Petit domaine : un seul lot sur lattes, une seule cuve pleine → déjà choisis dans une nouvelle saisie (étapes de cave, dégorgement, sortie de
   flacons, relevés, mise en flacons), toujours modifiables. Les cuves à lies ne comptent pas. Rien n'est écrit tant que la saisie n'est pas validée. */
const choixPortions = (R) => Object.values((R && R.portions) || {}).filter((p) => p && p.vol > 0.5 && !lotEstLies((R.lots || {})[p.lotId]));
const choixPortionUnique = (R) => { const P = choixPortions(R); return P.length === 1 ? P[0].id : ''; };
const choixLattes = (R) => Object.values((R && R.tir) || {}).filter((t) => t && t.nb > 0);
// dégorgement : le seul lot en stock, sinon le seul lot qui a des flacons à dégorger (sur pointes)
function choixLotDegorgement(db, R) { const T = choixLattes(R); if (T.length === 1) return T[0].lotId; const P = T.filter((t) => btDegorgeables(db, t) > 0); return P.length === 1 && btRegleDegorgement(db) ? P[0].lotId : ''; }
// valeurs à poser dans l'état d'une nouvelle saisie (champs encore vides seulement) ; {} : plusieurs choix possibles, ou aucun
function choixUnique(db, R, type, catId, s) {
  const cat = opDef(db, catId) || {}; const cave = cat.groupe === OP_GROUPE_BOUTEILLES;
  if (type === 'suivi') { const p = !s.portionId && choixPortionUnique(R); return p ? { portionId: p } : {}; }
  if (type === 'degorgement') { const l = !s.sourceLotId && choixLotDegorgement(db, R); return l ? { sourceLotId: l } : {}; }
  if (type === 'casse') { const T = choixLattes(R); return !s.sourceLotId && !s.finiId && !s.habId && (s.sourceKind || 'lot') === 'lot' && T.length === 1 ? { sourceLotId: T[0].lotId } : {}; }
  if (type === 'etape' && !s.lotId) {
    if (cave) { const T = choixLattes(R); return T.length === 1 ? { lotId: T[0].lotId } : {}; }
    const L = uniq(choixPortions(R).map((p) => p.lotId)); if (L.length !== 1) return {}; const l = R.lots[L[0]]; const nx = stadeNext(db, l.stade);
    return { lotId: L[0], ...(s.newStade ? {} : { newStade: (nx && nx.id) || l.stade }) };
  }
  return {};
}
// création de plusieurs contenants : une cuve (inox) d'abord sur une cuverie vide, des fûts ensuite
function contLotDepart(db) {
  const T = (db.lists || {}).typesContenant || []; const M = (db.lists || {}).matieres || []; const vide = !(db.contenants || []).length;
  const t = (vide && (T.find((x) => x.id === 'cuve') || T.find((x) => x.forme === 'cuve'))) || null;
  return t ? { type: t.id, matiere: ((M.find((m) => m.finition === 'metal') || M[0]) || {}).id } : { type: ((T.find((x) => x.forme === 'fut') || T[0]) || {}).id, matiere: ((M.find((m) => m.finition === 'bois') || M[0]) || {}).id };
}
