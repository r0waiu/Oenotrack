/* ============ ENCHAÎNEMENTS D'OPÉRATIONS (0.117.0-alpha.1, audit des opérations OP57, lot 7) ============
   Demande de l'exploitation du 14/12/2026, choix validés : après l'enregistrement d'une opération, « Ensuite ? » propose les opérations
   suivantes — saisir maintenant, planifier dans « À réaliser » à J+n, ou ignorer (rien n'est fait sans accord) ; quelques enchaînements
   d'origine (collage → soutirage J+10, stabilisation protéique → soutirage J+7, levurage → relevé de fermentation J+1, sulfitage →
   prélèvement d'échantillons J+2), modifiables et retirables ; chaque enchaînement peut dépendre d'une condition (même réglage que les
   champs conditionnels de 0.116 : valeur d'un champ de l'opération, couleur, phase, revendication du vin).
   lists.operations[].ensuite = [{ catId, jours, si? }] posé par l'exploitation ; absent = enchaînements d'origine (ENSUITE_ORIGINE, dans le
   code) ; [] = aucun. Une version antérieure garde le champ (opération du catalogue) et ne propose rien. */
const ENSUITE_MAX = 6;
const ENSUITE_JOURS_MAX = 365;
const ENSUITE_CLE = '__ensuite'; // clé fictive pour évaluer une condition avec fcEtat
const ENSUITE_ORIGINE = { collage: [{ catId: 'soutirage', jours: 10 }], stab_proteique: [{ catId: 'soutirage', jours: 7 }], levurage: [{ catId: 'suivi', jours: 1 }], sulfitage: [{ catId: 'echantillon', jours: 2 }] };
// opérations qui peuvent suivre : celles du catalogue, ni internes ni à formulaire hors catalogue (pesée)
const ensuiteCiblePossible = (db, catId) => { const d = opDef(db, catId); return !!d && !d.interne; };
const ensuiteOrigineDe = (catId) => (ENSUITE_ORIGINE[catId] || []).map((x) => ({ ...x }));
// liste nettoyée : opérations connues, jours entiers 0–365, condition nettoyée ; au plus six
function ensuiteNorm(db, L) {
  return (Array.isArray(L) ? L : []).filter((x) => x && ensuiteCiblePossible(db, x.catId)).slice(0, ENSUITE_MAX).map((x) => {
    const j = hasNum(x.jours) ? Math.round(num(x.jours)) : 0; const si = fcNorm(x.si);
    return { catId: x.catId, jours: Math.max(0, Math.min(ENSUITE_JOURS_MAX, j)), ...(si ? { si } : {}) };
  });
}
// réglage en vigueur : { liste, origine (enchaînements d'origine en vigueur) }
function ensuiteReglage(db, catId) {
  const d = opDef(db, catId); if (d && Array.isArray(d.ensuite)) return { liste: ensuiteNorm(db, d.ensuite), origine: false };
  return { liste: ensuiteNorm(db, ensuiteOrigineDe(catId)), origine: true };
}
const ensuiteEgal = (a, b) => JSON.stringify(a) === JSON.stringify(b);
// contrôle d'une liste saisie dans le catalogue → null ou { msg, champ: 'ensuite.<i>.catId|jours|si' }
function ensuiteControle(db, catId, L) {
  if ((L || []).length > ENSUITE_MAX) return { msg: `Au plus ${ENSUITE_MAX} opérations proposées ensuite.`, champ: 'ensuite' };
  const d = opDef(db, catId) || {}; const type = formulaireTypePropre(catId) || d.base || catId; const cibles = fcChampsCibles(formulaireDe(db, catId), type);
  for (let i = 0; i < (L || []).length; i += 1) {
    const x = L[i] || {};
    if (!ensuiteCiblePossible(db, x.catId)) return { msg: 'Choisissez l’opération proposée ensuite.', champ: `ensuite.${i}.catId` };
    if (hasNum(x.jours) ? (num(x.jours) < 0 || num(x.jours) > ENSUITE_JOURS_MAX || Math.round(num(x.jours)) !== num(x.jours)) : String(x.jours ?? '').trim() !== '') return { msg: `Délai : un nombre entier de jours entre 0 et ${ENSUITE_JOURS_MAX}.`, champ: `ensuite.${i}.jours` };
    const si = fcNorm(x.si); for (const c of ((si || {}).conditions || []).filter((y) => y.type === 'champ')) { const t = cibles.find((y) => y.cle === c.cle); if (!t) return { msg: 'Condition : le champ visé n’existe pas dans le formulaire de l’opération.', champ: `ensuite.${i}.si` }; if (!(FC_TESTS_NATURE[t.nature] || []).includes(c.test)) return { msg: `Condition : ce test ne convient pas au champ « ${t.label} ».`, champ: `ensuite.${i}.si` }; }
  }
  return null;
}
// enregistrement (catalogue) : null = retour aux enchaînements d'origine ; [] = aucun
function ensuiteSet(db, catId, L) {
  const ops = opCatEnsure(db); const it = ops.find((y) => y.id === catId); if (!it) return fail('Opération introuvable.');
  if (L == null) { delete it.ensuite; syncOps(db); return okr({ origine: true }); }
  const e = ensuiteControle(db, catId, L); if (e) return fail(e.msg, { champ: e.champ });
  const n = ensuiteNorm(db, L); if (ensuiteEgal(n, ensuiteNorm(db, ensuiteOrigineDe(catId)))) { delete it.ensuite; syncOps(db); return okr({ origine: true }); }
  it.ensuite = n; syncOps(db); return okr({ origine: false });
}
// propositions après l'enregistrement d'une opération : f = état du formulaire (valeurs des champs), ctx = contexte du vin (fcContexte)
// → [{ i, catId, label, base, jours, date }]
function ensuitePropositions(db, catId, f, ctx) {
  const R = ensuiteReglage(db, catId); if (!R.liste.length) return [];
  const d = opDef(db, catId) || {}; const type = formulaireTypePropre(catId) || d.base || catId; const cfg = formulaireDe(db, catId); f = f || {};
  const date0 = isoOK(f.date) ? f.date : todayISO();
  return R.liste.map((x, i) => ({ ...x, i })).filter((x) => !x.si || fcEtat({ champs: { ...cfg.champs, [ENSUITE_CLE]: { si: x.si } }, perso: cfg.perso }, type, f, ctx).actif(ENSUITE_CLE))
    .map((x) => { const c = opDef(db, x.catId) || {}; return { i: x.i, catId: x.catId, label: c.label || x.catId, base: c.base || x.catId, jours: x.jours, date: addDays(date0, x.jours) }; });
}
// planifier une proposition dans « À réaliser » (même cuve que l'opération d'origine)
function ensuitePlanifier(db, prop, op) {
  if (!prop || !op) return fail('Opération introuvable.'); const cat = opDef(db, prop.catId); if (!cat) return fail('Opération introuvable.');
  const type = cat.base || prop.catId; const src = opDef(db, op.sousType || op.type) || {}; const date = isoOK(prop.date) ? prop.date : addDays(op.date, prop.jours || 0);
  return previsionSave(db, { type, date, f: { date, ...(op.portionId ? { portionId: op.portionId } : {}), ...(prop.catId !== type ? { sousType: prop.catId } : {}), planifieDe: op.id },
    resume: `${cat.label} — après « ${src.label || OP_LABELS[op.type] || op.type} » du ${fmtDate(op.date)}` });
}
