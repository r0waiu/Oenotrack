/* ============ QUESTIONS AUX REGISTRES ENREGISTRÉES (0.197.0-alpha.1) ============
   Une question déjà posée (usage « registresQuestion ») se garde avec son FILTRE : la relancer ne demande plus rien à l'IA, le filtre est
   appliqué sur les lignes du jour. Commun à l'équipe : db.registresQuestions = [{ id, nom, filtre { reg, titre, periode, colonnes, tri,
   conditions, explication }, par, le }]. Écriture : module Registres. Aucune ligne de registre n'est gardée. Interface : 67g. */
const REGQ_MAX = 100; const REGQ_NOM_MAX = 200;
function regqFiltreNet(x) {
  if (!x || typeof x !== 'object' || !x.reg) return null; const s = (v, n) => String(v || '').slice(0, n); const P = x.periode && typeof x.periode === 'object' ? x.periode : {};
  const conditions = (Array.isArray(x.conditions) ? x.conditions : []).slice(0, IA_REGISTRES_COND_MAX).filter((k) => k && k.cle).map((k) => ({ cle: s(k.cle, 120), contient: (Array.isArray(k.contient) ? k.contient : []).slice(0, 8).map((t) => s(t, 60)).filter(Boolean), sauf: !!k.sauf, min: hasNum(k.min) ? num(k.min) : null, max: hasNum(k.max) ? num(k.max) : null }));
  return { reg: s(x.reg, 60), titre: s(x.titre, 160), periode: Object.fromEntries(['mode', 'campId', 'du', 'au'].filter((k) => P[k]).map((k) => [k, s(P[k], 60)])), colonnes: (Array.isArray(x.colonnes) ? x.colonnes : []).slice(0, 60).map((c) => s(c, 120)), tri: x.tri && x.tri.col ? { col: s(x.tri.col, 120), sens: x.tri.sens === 'desc' ? 'desc' : 'asc' } : null, conditions, explication: s(x.explication, 240) };
}
const regqListe = (db) => (db.registresQuestions || []).filter((q) => q && q.id && q.filtre).slice().sort((a, b) => frCompareBase(a.nom, b.nom));
// résultat prêt à appliquer (même forme que iaRegistresLire)
const regqOuvrir = (q) => ({ ok: true, avert: [], ...regqFiltreNet(q.filtre), question: q.nom, enregistree: q.id });
function regqSave(db, s, uid, maintenant) {
  const nom = String((s && s.nom) || '').trim().slice(0, REGQ_NOM_MAX); if (!nom) return fail('Écrivez la question à enregistrer.', { champ: 'nom' }); const f = regqFiltreNet(s.filtre); if (!f) return fail('Posez d’abord la question.', { champ: 'nom' });
  const L = db.registresQuestions = db.registresQuestions || []; const le = maintenant || new Date().toISOString(); const deja = L.find((q) => q && norm(q.nom) === norm(nom));
  if (deja) { Object.assign(deja, { filtre: f, par: uid || '', le }); return okr({ id: deja.id, remplacee: true }); }
  if (L.length >= REGQ_MAX) return fail(`Au plus ${REGQ_MAX} questions enregistrées : retirez-en une.`, { champ: 'nom' });
  const q = { id: nid(db, 'rq'), nom, filtre: f, par: uid || '', le }; L.push(q); return okr({ id: q.id });
}
function regqDelete(db, id) { const L = db.registresQuestions || []; const n = L.length; db.registresQuestions = L.filter((q) => q && q.id !== id); return db.registresQuestions.length < n ? okr() : fail('Question introuvable.'); }
