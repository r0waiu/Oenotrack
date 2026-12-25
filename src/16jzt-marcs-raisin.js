/* ============ MARCS DE RAISIN : QUANTITÉ ET DESTINATION (0.199.0-alpha.1) ============
   Saisie facultative au pressurage (carnet de pressoir) et au pressurage des marcs d'un rouge (16wc) :
   op.marcsRaisin = { kg?, dest? (distillerie | compostage | methanisation | autre), destinataire?, document?, ref?, note? }.
   Sans quantité pesée, une estimation est montrée et dite comme telle : kilos chargés moins le poids des moûts et des bourbes
   (MARCS_KG_PAR_L kg par litre de moût, à vérifier) ; jamais gardée. Repris au registre des sous-produits (25f) et au bon d'envoi en
   distillerie du même document (16jzl). Une version antérieure garde le champ. Interface : 60pb-marcs-raisin.jsx. */
const MARCS_DESTS = [['distillerie', 'Distillerie'], ['compostage', 'Compostage'], ['methanisation', 'Méthanisation'], ['autre', 'Autre destination']];
const MARCS_KG_PAR_L = 1.075;
const marcsDestNom = (d) => (MARCS_DESTS.find((x) => x[0] === d) || ['', ''])[1];
// saisie → { v: données ou null } | { msg, champ }
function marcsNorm(s) {
  if (!s || typeof s !== 'object') return { v: null }; const t = (x, n) => String(x === undefined || x === null ? '' : x).trim().slice(0, n); const v = {};
  if (t(s.kg, 20)) { if (!hasNum(s.kg) || !(num(s.kg) > 0) || num(s.kg) > 1e6) return { msg: 'Marcs de raisin : poids invalide (kg).', champ: 'marcsRaisin.kg' }; v.kg = r2(num(s.kg)); }
  if (MARCS_DESTS.some((d) => d[0] === s.dest)) v.dest = s.dest; else if (t(s.dest, 20)) return { msg: 'Marcs de raisin : destination inconnue.', champ: 'marcsRaisin.dest' };
  if (v.dest) { [['destinataire', DIST_NOM_MAX], ['ref', DIST_REF_MAX], ['note', 200]].forEach(([k, n]) => { if (t(s[k], n)) v[k] = t(s[k], n); }); if (DIST_DOCUMENTS.includes(s.document)) v.document = s.document; }
  return { v: Object.keys(v).length ? v : null };
}
// estimation d'un marc du carnet : kilos chargés − poids du jus ; null quand elle n'a pas de sens
function marcsEstimation(op) {
  if (!op || op.type !== 'pressurage' || op.sousType === 'encuvage') return null; const kg = sum(op.charges || [], (c) => num(c && c.kg)); const jus = sum(op.fractions || [], (f) => num(f && f.volL)) + num((op.marc || {}).bourbesL);
  if (!(kg > 0) || !(jus > 0)) return null; const e = Math.round((kg - jus * MARCS_KG_PAR_L) / 10) * 10; return e > 0 && e < kg ? e : null;
}
const marcsRaisinDe = (op) => { const m = op && op.marcsRaisin; if (!m || typeof m !== 'object' || !(num(m.kg) > 0 || m.dest)) return null; const est = num(m.kg) > 0 ? null : marcsEstimation(op); return { ...m, kg: num(m.kg) > 0 ? num(m.kg) : est, estime: !(num(m.kg) > 0) && est !== null }; };
// saisies de la cave : [{ op, m }] dans l'ordre des dates
const marcsLignes = (db, ok) => (db.ops || []).filter((o) => o && o.marcsRaisin && (!ok || ok(o.date))).map((op) => ({ op, m: marcsRaisinDe(op) })).filter((x) => x.m).sort((a, b) => byDate(a.op, b.op));
const marcsKgTexte = (m) => (m && m.kg ? `${fmt(m.kg)} kg${m.estime ? ' (estimation)' : ''}` : 'quantité non notée');
// pose la saisie sur l'opération à enregistrer (absente du formulaire : gardée telle quelle)
function marcsPoser(spec, s, old) { if (!s || s.marcsRaisin === undefined) { if (old && old.marcsRaisin) spec.marcsRaisin = old.marcsRaisin; return null; } const r = marcsNorm(s.marcsRaisin); if (r.msg) return fail(r.msg, { champ: r.champ }); spec.marcsRaisin = r.v || undefined; return null; }
// marcs partis avec le même document (bon d'envoi en distillerie)
const marcsDuDocument = (db, destinataire, ref) => { const k = distDocCle(destinataire, ref); return k ? marcsLignes(db).filter((x) => x.m.dest === 'distillerie' && distDocCle(x.m.destinataire, x.m.ref) === k) : []; };
