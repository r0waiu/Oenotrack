/* ============ OPÉRATIONS PAR COULEUR DE VIN (0.70.0-alpha.1, choix validé « filtre auto + pastilles ») ============
   Chaque opération du catalogue porte les couleurs de vin auxquelles elle s'applique : lists.operations[].couleurs = ids de
   DEFAULT_COULEURS_VIN (blanc, rose, rouge) ; absent ou vide = opération commune à tous les vins (sulfitage, filtration, transfert…).
   Les opérations d'origine reçoivent leurs couleurs par défaut (normalizeDb complète les champs absents d'après DEFAULT_OPERATIONS) ;
   une couleur réglée par l'exploitation (Paramètres › Catalogue des opérations) est gardée. Une version antérieure garde le champ.
   Le choix « ＋ Nouvelle opération » se filtre par pastilles, le menu d'une cuve ou d'un lot sur la couleur du lot ; une opération
   choisie pour un lot d'une autre couleur n'est jamais refusée : une alerte le signale. */
const OP_COULEURS = [['blanc', 'Blanc'], ['rose', 'Rosé'], ['rouge', 'Rouge']];
const OP_COULEURS_IDS = OP_COULEURS.map((c) => c[0]);
// couleurs normalisées : ids connus, sans doublon, dans l'ordre blanc, rosé, rouge ; les trois couleurs = commune ([])
function opCouleursNorm(v) {
  const L = OP_COULEURS_IDS.filter((id) => Array.isArray(v) && v.includes(id));
  return L.length === OP_COULEURS_IDS.length ? [] : L;
}
const opCouleursDe = (db, x) => { const d = typeof x === 'string' ? opDef(db, x) : x; return opCouleursNorm(d && d.couleurs); };
const opEstCommune = (db, x) => !opCouleursDe(db, x).length;
// l'opération convient-elle à un vin de cette couleur ? (couleur vide ou inconnue : oui)
function opPourCouleur(db, x, couleur) {
  if (!couleur || !OP_COULEURS_IDS.includes(couleur)) return true;
  const c = opCouleursDe(db, x); return !c.length || c.includes(couleur);
}
// texte court : « Rouge · Rosé », « Toutes couleurs »
const opCouleurNom = (id) => (OP_COULEURS.find((c) => c[0] === id) || [id, id])[1];
function opCouleursTexte(db, x) { const c = opCouleursDe(db, x); return c.length ? c.map(opCouleurNom).join(' · ') : 'Toutes couleurs'; }
// filtre d'une liste d'opérations (ids ou définitions) sur une couleur
const opsPourCouleur = (db, L, couleur) => (L || []).filter((x) => opPourCouleur(db, x, couleur));
// couleur d'un lot (état rejoué d'abord, sinon la base)
function opCouleurLot(db, R, lotId) {
  const l = (R && R.lots && R.lots[lotId]) || (db.lots || []).find((x) => x && x.id === lotId) || null;
  const c = l && l.couleur; return OP_COULEURS_IDS.includes(c) ? c : '';
}
// lots visés par une saisie (portion, lot, sources)
function opLotsVises(R, s) {
  s = s || {}; const P = (R && R.portions) || {}; const ids = [];
  if (s.portionId && P[s.portionId]) ids.push(P[s.portionId].lotId);
  if (s.lotId) ids.push(s.lotId);
  (Array.isArray(s.sources) ? s.sources : []).forEach((x) => { const p = x && P[x.portionId]; if (p) ids.push(p.lotId); });
  return uniq(ids.filter(Boolean));
}
// alerte non bloquante : l'opération n'est pas prévue pour la couleur d'un des lots visés (null sinon)
function opCouleurAlerte(db, R, catId, s) {
  const c = opCouleursDe(db, catId); if (!c.length) return null;
  const hors = opLotsVises(R, s).map((id) => ({ id, coul: opCouleurMenuLot(db, R, id) })).filter((x) => x.coul && !c.includes(x.coul));
  if (!hors.length) return null;
  const d = opDef(db, catId) || {}; const l = (R && R.lots && R.lots[hors[0].id]) || {};
  return { couleurs: c, lots: hors.map((x) => x.id), msg: `« ${d.label || catId} » (vins : ${c.map(opCouleurNom).join(' · ')}) ne correspond pas à la couleur du lot ${l.code || ''} (${opCouleurNom(hors[0].coul)}) : vérifiez l’opération choisie.` };
}
// nombre d'opérations proposées par couleur (pastilles)
function opsCouleursComptes(db, ids) {
  const out = { tous: (ids || []).length }; OP_COULEURS_IDS.forEach((c) => { out[c] = opsPourCouleur(db, ids, c).length; }); return out;
}
