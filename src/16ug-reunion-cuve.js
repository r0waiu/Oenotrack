/* ============ RÉUNION EN UN SEUL LOT AU VERSEMENT (0.70.0-alpha.1, choix validés « réunir par défaut », « sous-lot en option »,
   « réunir au versement ») ============
   « Réunion en lot de cuve » et « Regroupement de cuves » ne sont plus proposées à la saisie : en cave, ce sont des transferts. Le
   transfert (soutirage, débourbage), l'entrée de moûts, le pressurage ou l'assemblage qui verse dans une cuve déjà occupée propose de
   réunir le mélange en un seul lot ; un transfert vers une cuve vide peut créer un sous-lot. Le n° est proposé par la règle de
   codification « Lots de cuve » (code d'Œnotrack LCaa-nn sans règle) et reste modifiable pour ce lot seulement (trace « manuel »).
   Choix gardé avec l'opération : op.reunion = { defaut: 'reunir' (saisie de 0.70 : un mélange en cuve occupée est réuni sauf case
   décochée), cuves: { [contenantId]: { reunir: true | false, code? } } }. Sans op.reunion (opération d'une version antérieure, saisie par
   le moteur seul) : comportement d'avant (réglage « Lots de cuve automatiques »). Le mélange reste un assemblage interne de sous-type
   lot_cuve (op.cuveAuto, mode 'garde' | 'nouveau' | 'cuve' | 'sous_lot'), créé, recalculé et retiré avec son opération par 16uf : une
   version antérieure voit un assemblage et garde op.reunion. */
const REUNION_SOUS_LOT_TYPES = ['transfert', 'soutirage', 'debourbage'];
const REUNION_CODE_MAX = 40;
// choix normalisé (null quand il n'y a rien à garder)
function reunionNorm(r) {
  if (!r || typeof r !== 'object') return null; const out = {};
  if (r.defaut === 'reunir') out.defaut = 'reunir';
  if (r.sousLot === true) out.sousLot = true; // 0.203.0-alpha.1 : saignée saisie depuis cette version, sous-lot rosé proposé d'office
  const C = {}; Object.keys(r.cuves && typeof r.cuves === 'object' ? r.cuves : {}).forEach((cid) => {
    const e = r.cuves[cid]; if (!cid || !e || typeof e !== 'object' || typeof e.reunir !== 'boolean') return;
    const code = String(e.code || '').trim().slice(0, REUNION_CODE_MAX); C[cid] = { reunir: e.reunir, ...(e.reunir && code ? { code } : {}) };
  });
  if (Object.keys(C).length) out.cuves = C;
  return Object.keys(out).length ? out : null;
}
const reunionEntree = (op, cid) => { const e = op && op.reunion && op.reunion.cuves && op.reunion.cuves[cid]; return e && typeof e === 'object' ? e : null; };
const reunionCodeSaisi = (op, cid) => { const e = reunionEntree(op, cid); return e && e.reunir && e.code ? String(e.code).trim() : ''; };
// le mélange (ou le sous-lot) de cette cuve est-il voulu ?
function reunionVoulue(db, op, p, actif, anciens) {
  const e = reunionEntree(op, p.cid); if (e && typeof e.reunir === 'boolean') return e.reunir;
  if (p.mode === 'sous_lot') return saigneeSousLot(op); // un sous-lot se demande toujours, sauf pour une saignée (0.203.0-alpha.1)
  if (actif === undefined) actif = cuveAutoActif(db);
  if (actif) return true;
  if ((anciens || cuveAutoDe(db, op.id)).some((a) => a.destId === p.cid)) return true; // mélange déjà fait : il suit son opération
  return !!(op.reunion && op.reunion.defaut === 'reunir' && p.mode !== 'cuve'); // pressurage en cuve vide : seulement avec le réglage
}
// choix du formulaire → op.reunion : f.reunion = choix de départ posé à l'ouverture (saisie nouvelle : réunir par défaut ; opération
// corrigée : son choix d'avant), f.reunionCuves = cases et n° changés dans le formulaire
function reunionDeForm(f, old) {
  f = f || {}; const avant = f.reunion !== undefined ? f.reunion : old ? (old.reunion || null) : { defaut: 'reunir' };
  const cuves = { ...((avant && avant.cuves) || {}), ...(f.reunionCuves || {}) };
  return reunionNorm({ defaut: avant && avant.defaut, sousLot: old ? !!(avant && avant.sousLot) : f.sousType === 'saignee', cuves });
}
// propositions pour l'aperçu du formulaire : une ligne par cuve où un lot peut être réuni ou un sous-lot créé
// [{ cid, mode, code (proposé), codeSaisi, voulu, sources [{ lotId, vol }], phase, minoritePct, reprisCode }]
function reunionCandidats(db, op) {
  if (!cuveAutoTypeOk(op) || op.cuveAuto) return [];
  const actif = cuveAutoActif(db); const anciens = cuveAutoDe(db, op.id);
  let voulus = []; let tous = [];
  try { voulus = cuveAutoPlans(db, op, { filtre: (p) => reunionVoulue(db, op, p, actif, anciens) }); tous = cuveAutoPlans(db, op, { sousLots: true }); } catch (e) { return []; }
  const lotCode = (id) => ((db.lots || []).find((l) => l && l.id === id) || {}).code || '';
  return tous.map((p0) => { const v = voulus.find((x) => x.cid === p0.cid); const p = v || p0;
    if (p.mode === 'cuve' && !v && !actif) return null; // lot de cuve aussitôt d'un pressurage : seulement avec le réglage
    return { cid: p.cid, mode: p.mode, code: p.code, codeSaisi: reunionCodeSaisi(op, p.cid), voulu: !!v, phase: p.phase, minoritePct: p.minoritePct, ...(p.couleur ? { couleur: p.couleur } : {}),
      reprisCode: p.reprisLotId ? lotCode(p.reprisLotId) : '', sources: (p.sources || []).map((s) => ({ lotId: s.lotId, vol: Math.round(num(s.vol) * 100) / 100 })) };
  }).filter(Boolean);
}
// aperçu sans enregistrer (formulaires qui n'ont pas previewOp : carnet de pressoir)
function reunionApercu(db, spec, editId) {
  if (!cuveAutoTypeOk(spec)) return [];
  const d = clone(db); let r = null; try { r = opSave(d, spec, editId || null, { apercu: true, forcer: true }); } catch (e) { return []; }
  return r && r.ok ? reunionCandidats(d, r.op) : [];
}
// n° saisis : non vides, différents entre eux, jamais celui d'un autre lot (sauf règle « Lots de cuve » sans unicité)
function reunionCodesControle(db, spec, old) {
  const C = (spec && spec.reunion && spec.reunion.cuves) || {}; const codes = Object.keys(C).map((k) => reunionCodeSaisi(spec, k)).filter(Boolean);
  if (!codes.length) return '';
  if (new Set(codes.map((c) => norm(c).trim())).size !== codes.length) return 'Les n° des lots réunis doivent être différents.';
  const uni = (typeof codifRegleDe === 'function' && (codifRegleDe(db, 'cuve') || {}).unicite) || 'refus'; if (uni === 'aucune') return '';
  const own = old ? [...opCreates(old).lots, ...cuveAutoDe(db, old.id).flatMap((a) => opCreates(a).lots)] : [];
  // un n° « gardé » (celui d'un lot déjà dans la cuve de destination) est permis : c'est le principe du code gardé
  const P = Object.values((getR(db, spec.date) || {}).portions || {}).filter((p) => p && num(p.vol) > 0.5);
  const pris = Object.keys(C).map((cid) => ({ cid, code: reunionCodeSaisi(spec, cid) })).filter((x) => x.code).find((x) => codeLotsDe(db, x.code, own).some((l) => codeEtapeLot(db, l) === 'cuve' && !P.some((p) => p.lotId === l.id && p.contenantId === x.cid)));
  return pris ? `Le n° de lot « ${pris.code} » existe déjà.` : '';
}
// texte d'une proposition (formulaire)
function reunionTexte(db, c) {
  const n = (id) => ((db.lots || []).find((l) => l && l.id === id) || {}).code || '';
  if (c.mode === 'sous_lot') return `Sous-lot de ${n((c.sources[0] || {}).lotId)}${c.couleur ? `, ${couleurLabel(db, c.couleur).toLowerCase()}` : ''}.`;
  if (c.mode === 'cuve') return 'Lot de cuve créé aussitôt (pressurage).';
  if (c.mode === 'garde') return `Mélange de ${c.sources.map((s) => n(s.lotId)).join(' + ')} : même n° que le lot de cuve (${c.code}).`;
  return `Mélange de ${c.sources.map((s) => n(s.lotId)).join(' + ')}.`;
}
// 0.198.0-alpha.1 (audit E-C1) : ce qui distingue les vins qui seront réunis — couleur, moût ou vin, appellation (jamais un refus)
function reunionDifferences(db, R, c) {
  if (!c || c.mode === 'sous_lot' || (c.sources || []).length < 2) return []; const L = c.sources.map((s) => (R && R.lots && R.lots[s.lotId]) || (db.lots || []).find((l) => l && l.id === s.lotId)).filter(Boolean); const out = [];
  const coul = uniq(L.map((l) => l.couleur).filter(Boolean)); if (coul.length > 1) out.push(`Couleurs différentes : ${coul.map((x) => couleurLabel(db, x).toLowerCase()).join(' et ')}.`);
  const ph = uniq(L.map((l) => (stadePhase(db, l.stade) === 'mout' ? 'mout' : 'vin'))); if (ph.length > 1) out.push('Un moût et un vin.');
  const app = (l) => { try { const A = lotAppellations(db, R, l.id).filter((x) => x.appId).sort((a, b) => num(b.part) - num(a.part)); return A.length ? A[0].label : ''; } catch (e) { return ''; } };
  const A = uniq(L.map(app).filter(Boolean)); if (A.length > 1) out.push(`Appellations différentes : ${A.join(' et ')}.`);
  return out;
}
