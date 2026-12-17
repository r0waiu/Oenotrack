/* ============ CODIFICATION DES LOTS DANS LES FORMULAIRES (0.41.0-alpha.1 ; 0.62.0-alpha.1 : contextes déplacés dans 16ud) ============
   Contexte de codification lu dans le formulaire d'une opération (cépages, crus, revendication, millésimes, cuve, dosage…), code proposé
   par la règle du stade, et trace gardée avec le lot (parties et compteur, ou « manuel » si le code a été modifié à la main). */

// 0.62.0-alpha.1 : contextes de codification des formulaires (codifCtxForm, codifCtxPressurage, pressFractionsAuto…) déplacés dans
// 16ud-codif-formulaires.js (moteur, testables sans navigateur) ; ici : la trace gardée avec chaque lot créé par le formulaire d'une opération.

// codification gardée avec chaque lot créé ; renvoie un message d'erreur ou null
function codifAttacher(type, f, db, Rd, old, spec) {
  if (type === 'reprise' && spec.lotSpec) { const cf = String(f.codeFournisseur || '').trim(); if (cf) spec.lotSpec.codeFournisseur = cf; }
  const stade = codifStadePourOp(db, type, f); const choix = f.codifChoix || {};
  const garde = (coll, id, code) => { const x = (coll || []).find((y) => y && y.id === id); return x && x.codif && norm(x.code).trim() === norm(code).trim() ? x.codif : null; };
  if (type === 'etape') {
    if (!f.codifAttribuer) return null; const nc = String(f.nouveauCode || '').trim(); if (!nc) return 'Indiquez le nouveau code du lot (ou décochez « Attribuer un nouveau code »).';
    // 0.127.0-alpha.1 : refusé seulement si un lot né à la même étape que celui-ci le porte déjà
    if (codifUnicite(db, 'vinification', f.date) === 'refus' && codePrisEtape(db, codeEtapeLot(db, (db.lots || []).find((l) => l && l.id === f.lotId)), nc, [f.lotId])) return `Le code de lot « ${nc} » existe déjà.`;
    spec.nouveauCode = nc; const keep = old && old.nouveauCode === nc && old.codif ? old.codif : null;
    const tr = keep || (codifActif(db, 'vinification', f.date) ? codifTrace(codifGenerer(db, 'vinification', codifCtxForm(db, Rd, type, f, old)), nc, choix) : null); if (tr) spec.codif = tr; return null;
  }
  if (!stade || !codifActif(db, stade, f.date)) return null;
  const tr = (code) => codifTrace(codifGenerer(db, stade, codifCtxForm(db, Rd, type, f, old)), code, choix);
  if (['assemblage', 'tirage', 'reprise'].includes(type) && spec.lotSpec) { const c = garde(db.lots, old && old.lotId, spec.lotSpec.code) || tr(spec.lotSpec.code); if (c) spec.lotSpec.codif = c; }
  if (type === 'degorgement' && spec.lotFiniSpec) { const c = garde(db.lotsFinis, old && old.lotFiniId, spec.lotFiniSpec.code) || tr(spec.lotFiniSpec.code); if (c) spec.lotFiniSpec.codif = c; }
  if (type === 'preparation') { const c = (old && old.codif && norm(old.code) === norm(spec.code) ? old.codif : null) || tr(spec.code); if (c) spec.codif = c; }
  if (type === 'pressurage' && spec.parentSpec) {
    const c = garde(db.lots, old && old.parentLotId, spec.parentSpec.code) || tr(spec.parentSpec.code); if (c) spec.parentSpec.codif = c;
    const G = pressFractionsAuto(db, f, spec.parentSpec.code, Rd, old);
    (spec.fractions || []).forEach((x) => { const of = old && (old.fractions || []).find((y) => y.fractionId === x.fractionId); const k = (of && garde(db.lots, of.lotId, x.code)) || codifTrace(G[x.fractionId], x.code, choix); if (k) x.codif = k; });
  }
  if (type === 'entree_mout') {
    const plan = moutPlan(db, { ...f, entrees: spec.entrees }, codifPropres(old));
    (spec.lots || []).forEach((l) => { const t = plan.find((y) => y.contenantId === l.contenantId); const ol = old && (old.lots || []).find((y) => y.contenantId === l.contenantId); const k = (ol && garde(db.lots, ol.lotId, l.code)) || (t && codifTrace(t.gen, l.code, choix)); if (k) l.codif = k; });
  }
  return null;
}
