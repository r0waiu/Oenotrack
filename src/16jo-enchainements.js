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
// 0.179.0-alpha.1 : aussi une analyse à saisir ou un échantillon codé à prélever (identifiants « @… », ignorés par une version antérieure)
const ENSUITE_CIBLES_PLUS = [{ id: '@analyse', label: 'Analyse à saisir', module: 'analyses' }, { id: '@echantillon', label: 'Échantillon codé à prélever', module: 'analyses' }];
// 0.196.0-alpha.1 : habillage et mise en carton à saisir (formulaires hors du catalogue), après des flacons finis
ENSUITE_CIBLES_PLUS.push({ id: '@habillage', label: 'Habillage', module: 'degorgement', modules: ['degorgement', 'mise'], hab: 'habillage' }, { id: '@carton', label: 'Mise en carton', module: 'degorgement', modules: ['degorgement', 'mise'], hab: 'carton' });
const ENSUITE_ORIGINE_PLUS = { habillage: [{ catId: '@carton', jours: 0 }] };
const ensuiteCibleActive = (db, x) => (x.modules || [x.module]).some((m) => moduleActif(db, m));
const ENSUITE_HORS = ['habillage', 'carton']; // formulaires hors du catalogue : réglage dans settings.ensuitePlus
const ensuiteHors = (catId) => ENSUITE_HORS.includes(catId);
const ensuiteCiblePlus = (catId) => ENSUITE_CIBLES_PLUS.find((x) => x.id === catId) || null;
const ensuiteCibleDef = (db, catId) => ensuiteCiblePlus(catId) || opDef(db, catId) || null;
const ensuiteCiblePossible = (db, catId) => { if (ensuiteCiblePlus(catId)) return true; const d = opDef(db, catId); return !!d && !d.interne; };
const ensuiteOrigineDe = (catId) => (ENSUITE_ORIGINE[catId] || ENSUITE_ORIGINE_PLUS[catId] || []).map((x) => ({ ...x }));
// liste nettoyée : opérations connues, jours entiers 0–365, condition nettoyée ; au plus six
function ensuiteNorm(db, L) {
  return (Array.isArray(L) ? L : []).filter((x) => x && ensuiteCiblePossible(db, x.catId)).slice(0, ENSUITE_MAX).map((x) => {
    const j = hasNum(x.jours) ? Math.round(num(x.jours)) : 0; const si = fcNorm(x.si);
    return { catId: x.catId, jours: Math.max(0, Math.min(ENSUITE_JOURS_MAX, j)), ...(si ? { si } : {}) };
  });
}
// réglage en vigueur : { liste, origine (enchaînements d'origine en vigueur) }
function ensuiteReglage(db, catId) {
  if (ensuiteHors(catId)) { const x = (((db.settings || {}).ensuitePlus) || {})[catId]; return Array.isArray(x) ? { liste: ensuiteNorm(db, x), origine: false } : { liste: ensuiteNorm(db, ensuiteOrigineDe(catId)), origine: true }; }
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
  if (ensuiteHors(catId)) { // 0.196.0-alpha.1 : habillage, mise en carton
    const e = L == null ? null : ensuiteControle(db, catId, L); if (e) return fail(e.msg, { champ: e.champ });
    const n = L == null ? null : ensuiteNorm(db, L); const orig = !n || ensuiteEgal(n, ensuiteNorm(db, ensuiteOrigineDe(catId))); if (!db.settings) db.settings = {}; const x = { ...(db.settings.ensuitePlus || {}) };
    if (orig) delete x[catId]; else x[catId] = n;
    if (Object.keys(x).length) db.settings.ensuitePlus = x; else delete db.settings.ensuitePlus;
    return okr({ origine: orig });
  }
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
  return R.liste.map((x, i) => ({ ...x, i })).filter((x) => { const p = ensuiteCiblePlus(x.catId); return !p || ensuiteCibleActive(db, p); }).filter((x) => !x.si || fcEtat({ champs: { ...cfg.champs, [ENSUITE_CLE]: { si: x.si } }, perso: cfg.perso }, type, f, ctx).actif(ENSUITE_CLE))
    .map((x) => { const c = ensuiteCibleDef(db, x.catId) || {}; return { i: x.i, catId: x.catId, label: c.label || x.catId, base: c.base || x.catId, jours: x.jours, date: addDays(date0, x.jours) }; });
}
// 0.179.0-alpha.1 : plusieurs opérations enregistrées ensemble (autres contenants, mouvements) → une proposition par enchaînement, avec les
// opérations concernées (opIds) ; entrees = [{ opId, f, ctx }], la condition est évaluée pour chacune
function ensuitePropositionsDe(db, catId, entrees) {
  const par = new Map();
  (entrees || []).filter((e) => e && e.opId).forEach((e) => ensuitePropositions(db, catId, e.f, e.ctx).forEach((p) => { const q = par.get(p.i); if (!q) par.set(p.i, { ...p, opIds: [e.opId] }); else { q.opIds.push(e.opId); if (p.date > q.date) q.date = p.date; } }));
  return [...par.values()].sort((a, b) => a.i - b.i);
}
// cuve (portion) à reprendre après une opération : destination du vin, sinon la cuve de l'opération, sinon celles des lots créés
function ensuitePortions(db, op, Rx) {
  if (!op) return []; const R = Rx || getR(db); const P = Object.values(R.portions || {}).filter((p) => p && p.vol > 0.5); const dest = (op.envoi || {}).destId || op.destId || '';
  const p0 = op.portionId ? R.portions[op.portionId] : null; const px = op.outPortionId ? R.portions[op.outPortionId] : null; if (px && px.vol > 0.5) return [px.id];
  if (dest) { const lot = p0 ? p0.lotId : op.lotId || ''; const D = P.filter((p) => p.contenantId === dest); const x = D.find((p) => p.lotId === lot) || D[0]; if (x) return [x.id]; }
  if (p0 && p0.vol > 0.5) return [p0.id];
  if (p0) { const x = P.find((p) => p.contenantId === p0.contenantId); if (x) return [x.id]; }
  const crees = new Set([op.lotId, op.parentLotId, ...(op.fractions || []).map((x) => x && x.lotId), ...(op.lots || []).map((x) => x && x.lotId)].filter(Boolean));
  return P.filter((p) => crees.has(p.lotId)).map((p) => p.id);
}
const ensuiteCuves = (db, opIds) => { const R = getR(db); return uniq([].concat(...(opIds || []).map((id) => ensuitePortions(db, (db.ops || []).find((o) => o.id === id), R)))); };
/* ---------- flacons finis : habillage, mise en carton, réception de flacons (0.196.0-alpha.1) ---------- */
// saisie d'où viennent les propositions : opération du journal, ou habillage / mise en carton → { id, hab?, op?, date, label, code, source }
function ensuiteSource(db, id) {
  const o = (db.ops || []).find((x) => x && x.id === id); const fini = o && o.lotFiniId ? finiDe(db, o.lotFiniId) : null;
  if (o) return { id, op: o, date: o.date, label: (opDef(db, o.sousType || o.type) || {}).label || OP_LABELS[o.type] || o.type, code: fini ? fini.code : ((db.lots || []).find((l) => l && l.id === o.lotId) || {}).code || '', source: fini ? { type: 'fini', id: fini.id } : null };
  const h = habillages(db).find((x) => x && x.id === id); if (!h) return null;
  return { id, hab: h, date: h.date, label: FORMULAIRES_HORS_CATALOGUE[h.type === 'carton' ? 'carton' : 'habillage'].label, code: h.code, source: { type: 'habillage', id: h.id } };
}
// flacons à habiller ou à mettre en carton après ces saisies (un lot mis en carton ne se rhabille pas ; rien de libre : écarté)
const ensuiteHabSources = (db, ids, hab) => (ids || []).map((id) => ensuiteSource(db, id)).filter((s) => s && s.source && !(s.hab && s.hab.type === 'carton') && habillageRestant(db, s.source, hab) > 0);
// préréglage du formulaire d'une opération sur des flacons : lot habillé, lot fini ou lot sur lattes de la saisie
function ensuiteFlaconPreset(db, base, s) {
  if (!s) return {}; if (base === 'casse' && s.source) return s.hab ? { sourceKind: 'hab', habId: s.hab.id } : { sourceKind: 'fini', finiId: s.source.id };
  const l = s.op && s.op.lotId ? s.op.lotId : ''; const t = l ? getR(db).tir[l] : null; if (!t || !(t.nb > 0)) return {};
  return ['etape', 'casse', 'degorgement'].includes(base) ? { [btLotChamp(base)]: l } : {};
}
// préréglage du formulaire de l'opération proposée pour ces cuves → { preset, reste } (reste = cuves que le formulaire ne prend pas ensemble)
function ensuitePreset(db, catId, portions, op) {
  const P = (portions || []).filter(Boolean); const d = opDef(db, catId) || {}; const base = d.base || catId; const prep = op && op.type === 'alimentation' ? op.prepId : '';
  if (prep && base === 'alimentation') return { preset: { prepId: prep }, reste: [] };
  if (P.length < 2) return { preset: P[0] ? { portionId: P[0] } : op ? ensuiteFlaconPreset(db, base, ensuiteSource(db, op.id)) : {}, reste: [] };
  if (opMultiPossible(db, base, catId)) return { preset: { portionId: P[0], multi: P.slice(1, OPS_MULTI_MAX).map((id) => opMultiLigneVide(id)) }, reste: [] };
  if (mouvPossible(db, base)) return { preset: { portionId: P[0], mouvs: P.slice(1, MOUV_MAX).map((id) => mouvLigneVide('', { portionId: id })) }, reste: [] };
  return { preset: { portionId: P[0] }, reste: P.slice(1) };
}
// cible d'une analyse ou d'un échantillon : la cuve et son lot, sinon la préparation
function ensuiteAnalyseCibles(db, portions, op) {
  const R = getR(db); const L = (portions || []).map((id) => R.portions[id]).filter(Boolean).map((p) => ({ lotId: p.lotId, contenantId: p.contenantId }));
  if (!L.length && op && !op.lotId) { const s = ensuiteSource(db, op.id); const f = s && s.hab ? habillageFini(db, s.hab) : null; if (f && f.sourceLotId) return [{ lotId: f.sourceLotId }]; }
  return L.length ? L : op && op.prepId && op.type === 'alimentation' ? [{ prepId: op.prepId }] : op && op.lotId ? [{ lotId: op.lotId }] : [];
}
// planifier une proposition dans « À réaliser » : une opération à réaliser par cuve (réunies quand le formulaire les prend ensemble) ;
// une analyse ou un échantillon codé est planifié comme un prélèvement d'échantillons (f.planifiePour : le bon formulaire s'ouvre)
function ensuitePlanifier(db, prop, op) {
  { const ids = prop && Array.isArray(prop.opIds) && prop.opIds.length ? prop.opIds : op ? [op.id] : []; const S = ids.map((id) => ensuiteSource(db, id)).filter(Boolean); const plus = prop ? ensuiteCiblePlus(prop.catId) : null; if (S.length && ((plus && plus.hab) || S.some((s) => s.hab) || (S[0].op && S[0].op.type === 'reprise' && Array.isArray(S[0].op.flacons)))) return ensuiteFlaconsPlanifier(db, prop, S, plus); }
  const ids = prop && Array.isArray(prop.opIds) && prop.opIds.length ? prop.opIds : op ? [op.id] : []; const op0 = op || (db.ops || []).find((o) => o.id === ids[0]);
  if (!prop || !op0) return fail('Opération introuvable.'); const plus = ensuiteCiblePlus(prop.catId); const catP = plus ? 'echantillon' : prop.catId; const cat = opDef(db, catP); if (!cat) return fail('Opération introuvable.');
  const type = cat.base || catP; const src = opDef(db, op0.sousType || op0.type) || {}; const date = isoOK(prop.date) ? prop.date : addDays(op0.date, prop.jours || 0);
  const portions = ensuiteCuves(db, ids); const avant = ids.length === 1 && op0.portionId ? [op0.portionId] : []; const P = plus || portions.length ? portions : avant;
  const resume = (pid) => { const p = pid && ids.length + P.length > 2 ? getR(db).portions[pid] : null; return `${(plus || cat).label}${p ? ` · ${contName(db, p.contenantId)}` : ''} — après « ${src.label || OP_LABELS[op0.type] || op0.type} » du ${fmtDate(op0.date)}`; };
  const prev = (pid) => ({ type, date, f: { date, ...(pid ? { portionId: pid } : {}), ...(op0.type === 'alimentation' && op0.prepId && !pid ? { prepId: op0.prepId } : {}), ...(catP !== type ? { sousType: catP } : {}), ...(plus ? { planifiePour: plus.id } : {}), planifieDe: op0.id }, resume: resume(pid) });
  if (P.length < 2) return previsionSave(db, prev(P[0] || ''));
  const items = P.map(prev); const ensemble = !plus && (opMultiPossible(db, type, catP) || mouvPossible(db, type));
  if (ensemble) { const action = opMultiPossible(db, type, catP) ? opMultiAction(db, type, catP) : mouvAction(type, catP); const r = previsionsGroupeEnregistrer(db, groupeNouvelId(db), items.map((x) => ({ ...x, groupe: { action } })), []); return r.ok ? okr({ id: r.ids[0], ids: r.ids }) : r; }
  const out = []; for (const x of items) { const r = previsionSave(db, x); if (!r.ok) return r; out.push(r.id); }
  return okr({ id: out[0], ids: out });
}
// 0.196.0-alpha.1 : après un habillage, une mise en carton ou une réception de flacons — une opération à réaliser par lot de flacons
function ensuiteFlaconsPlanifier(db, prop, S, plus) {
  const catP = plus ? 'echantillon' : prop.catId; const cat = opDef(db, catP); if (!cat) return fail('Opération introuvable.'); const type = cat.base || catP; const out = [];
  const L = plus && plus.hab ? S.filter((s) => ensuiteHabSources(db, [s.id], plus.hab).length) : S; if (!L.length) return fail('Aucun flacon libre pour cette opération.');
  for (const s of L) {
    const date = isoOK(prop.date) ? prop.date : addDays(s.date, prop.jours || 0); const an = plus && !plus.hab ? ensuiteAnalyseCibles(db, [], s.op || { id: s.id })[0] || {} : {};
    const f = { date, ...(plus ? {} : ensuiteFlaconPreset(db, type, s)), ...(an.lotId ? { lotId: an.lotId } : {}), ...(catP !== type ? { sousType: catP } : {}), ...(plus ? { planifiePour: plus.id } : {}), ...(plus && plus.hab ? { habSource: s.source } : {}), planifieDe: s.id };
    const r = previsionSave(db, { type, date, f, resume: `${(plus || cat).label}${s.code ? ` · ${s.code}` : ''} — après « ${s.label} » du ${fmtDate(s.date)}` }); if (!r.ok) return r; out.push(r.id);
  }
  return okr({ id: out[0], ids: out });
}
