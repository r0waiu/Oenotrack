/* ============ OPÉRATIONS PAR PHASE DU VIN (0.95.0-alpha.2 — audit des opérations, OP54 ; sur le modèle des couleurs de 0.70) ============
   Chaque opération du catalogue porte les phases auxquelles elle s'applique : lists.operations[].phases = ids des phases des stades
   (mout, ferm, vin, bout — le champ « phase » de lists.stades) ; absent ou vide = opération de toutes les phases (sulfitage, transfert…).
   Les opérations d'origine reçoivent leurs phases par défaut (normalizeDb complète les champs absents) ; des phases réglées par
   l'exploitation (Catalogue des opérations) sont gardées ; une version antérieure garde le champ.
   Le menu d'une cuve ou d'un lot se filtre d'office sur la phase du lot (son stade), le choix « ＋ Nouvelle opération » par pastilles ;
   une opération choisie pour un lot d'une autre phase n'est JAMAIS refusée : une alerte le signale. */
const OP_PHASES = [['mout', 'Moût'], ['ferm', 'Fermentation'], ['vin', 'Vin'], ['bout', 'Flacons']];
const OP_PHASES_IDS = OP_PHASES.map((c) => c[0]);
// phases normalisées : ids connus, sans doublon, dans l'ordre ; les quatre phases = toutes ([])
function opPhasesNorm(v) { const L = OP_PHASES_IDS.filter((id) => Array.isArray(v) && v.includes(id)); return L.length === OP_PHASES_IDS.length ? [] : L; }
const opPhasesDe = (db, x) => { const d = typeof x === 'string' ? opDef(db, x) : x; return opPhasesNorm(d && d.phases); };
// l'opération convient-elle à un vin de cette phase ? (phase vide ou inconnue : oui)
function opPourPhase(db, x, phase) { if (!phase || !OP_PHASES_IDS.includes(phase)) return true; const c = opPhasesDe(db, x); return !c.length || c.includes(phase); }
const opPhaseNom = (id) => (OP_PHASES.find((c) => c[0] === id) || [id, id])[1];
function opPhasesTexte(db, x) { const c = opPhasesDe(db, x); return c.length ? c.map(opPhaseNom).join(' · ') : 'Toutes phases'; }
const opsPourPhase = (db, L, phase) => (L || []).filter((x) => opPourPhase(db, x, phase));
// phase d'un lot : celle de son stade (état rejoué d'abord, sinon la base)
function opPhaseLot(db, R, lotId) {
  const l = (R && R.lots && R.lots[lotId]) || ((db && db.lots) || []).find((x) => x && x.id === lotId) || null;
  const p = l && l.stade ? stadePhase(db, l.stade) : ''; return OP_PHASES_IDS.includes(p) ? p : '';
}
// alerte non bloquante : l'opération n'est pas prévue pour la phase d'un des lots visés (null sinon)
function opPhaseAlerte(db, R, catId, s) {
  // 0.204.0-alpha.1 (audit L6c-11) : méthode ancestrale — le vin est tiré pendant sa fermentation
  const c0 = opPhasesDe(db, catId); if (!c0.length) return null; const c = s && s.mode === 'ancestrale' && !c0.includes('ferm') ? opPhasesNorm([...c0, 'ferm']) : c0;
  const hors = opLotsVises(R, s).map((id) => ({ id, ph: opPhaseLot(db, R, id) })).filter((x) => x.ph && !c.includes(x.ph));
  if (!hors.length) return null;
  const d = opDef(db, catId) || {}; const l = (R && R.lots && R.lots[hors[0].id]) || {}; const st = stadeDef(db, l.stade) || {};
  return { phases: c, lots: hors.map((x) => x.id), msg: `« ${d.label || catId} » (phases : ${c.map(opPhaseNom).join(' · ')}) ne correspond pas au stade du lot ${l.code || ''} (${st.label || opPhaseNom(hors[0].ph)}) : vérifiez l’opération choisie ou le stade du lot.` };
}
// nombre d'opérations proposées par phase (pastilles) ; seules les phases qui retirent au moins une opération sont utiles
function opsPhasesComptes(db, ids) { const out = { tous: (ids || []).length }; OP_PHASES_IDS.forEach((c) => { out[c] = opsPourPhase(db, ids, c).length; }); return out; }
