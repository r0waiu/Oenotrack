/* ============ PROJETS D'ASSEMBLAGE — PROJET DANS UN PROJET, PERTES PRÉVUES, VARIANTE DU PLAN, VOLUMES RÉSERVÉS (0.180.0-alpha.1) ============
   Prolonge 16zi. Rien ne bouge en cave, rien n'est refusé à une opération réelle.
   - projet dans un projet : f.recette = [{ id, lotId | projetId, contenantId?, pct, ml?, nom? }] = la recette telle que saisie ; f.parts
     garde les LOTS une fois les projets dépliés (pourcentages réels) : calculs, analyses, plan, dégustation et versions antérieures lisent
     f.parts sans rien savoir. f.recetteSig = empreinte de f.parts : une version antérieure qui change les parts rend la recette sans effet.
     Jamais de boucle. Volumes réservés : un projet repris par un autre n'est pas compté deux fois (fictifResidu).
   - pertes prévues : f.pertes = { valeur, unite: 'pct' | 'L' }, comprises dans le volume à assembler (volume obtenu = volume − pertes).
   - variante du plan : f.planVariante = { prel [{ lotId, contenantId, volL }], ia?, le, par } ; relue par le script à chaque calcul, jamais
     suivie quand elle ne convient plus (cuve vidée, volume ou recette changés). */
const FICTIF_PLAT_MAX = 40; // lots d'un projet une fois ses projets dépliés
const FICTIF_PERTES_MAX_PCT = 50;
const fictifPartSig = (parts) => hash36((parts || []).map((p) => `${p.lotId}|${p.contenantId || ''}|${fictifR4(p.pct)}`).join(';'));
// recette saisie (avec ses projets) tant que les parts sont celles qu'elle a données ; null = recette faite de lots seulement
const fictifRecette = (f) => (f && Array.isArray(f.recette) && f.recette.some((x) => x && x.projetId) && f.recetteSig === fictifPartSig(f.parts) ? f.recette.filter((x) => x && (x.projetId || x.lotId)) : null);
const fictifSousProjets = (f) => uniq((fictifRecette(f) || []).map((x) => x.projetId).filter(Boolean));
// le projet id contient-il (directement ou non) le projet cible ?
function fictifContient(db, id, cible, vus) {
  const V = vus || new Set(); if (V.has(id)) return false; V.add(id); const f = fictifDe(db, id); if (!f) return false;
  return fictifSousProjets(f).some((x) => x === cible || fictifContient(db, x, cible, V));
}
const fictifParents = (db, id) => fictifs(db).filter((f) => fictifSousProjets(f).includes(id));
// projets qu'un projet peut reprendre : en cours, sans boucle
const fictifProjetsProposes = (db, id) => fictifs(db).filter((f) => f.id !== id && fictifActif(f) && (f.parts || []).length && !(id && fictifContient(db, f.id, id)));
/* recette dépliée en lots → { parts [{ id, lotId, contenantId?, pct }], origine [rang de la ligne de recette] } ; un lot pris en entier et par
   cuve est compté en entier */
function fictifDeplier(db, recette) {
  const L = []; recette.forEach((x, i) => { if (x.lotId) L.push({ lotId: x.lotId, contenantId: x.contenantId || '', pct: num(x.pct), i }); else { const g = fictifDe(db, x.projetId); ((g && g.parts) || []).forEach((p) => L.push({ lotId: p.lotId, contenantId: p.contenantId || '', pct: (num(p.pct) * num(x.pct)) / 100, i })); } });
  const entiers = new Set(L.filter((x) => !x.contenantId).map((x) => x.lotId)); const M = new Map();
  L.forEach((x) => { const c = entiers.has(x.lotId) ? '' : x.contenantId; const k = `${x.lotId}|${c}`; const y = M.get(k); if (y) y.pct += x.pct; else M.set(k, { lotId: x.lotId, contenantId: c, pct: x.pct, i: x.i }); });
  const out = [...M.values()]; return { parts: out.map((x, n) => ({ id: `p${n + 1}`, lotId: x.lotId, ...(x.contenantId ? { contenantId: x.contenantId } : {}), pct: fictifR4(x.pct) })), origine: out.map((x) => x.i) };
}
/* recette saisie contrôlée : { parts, origine, recette? } | { msg, champ } ; sans projet : parts seules, comme avant */
function fictifRecetteNorm(db, parts, saisie, id) {
  const P = (Array.isArray(parts) ? parts : []).filter(Boolean); const n = fictifPartsNorm(P.map((p) => (p.projetId ? { ...p, lotId: `p:${p.projetId}`, contenantId: '' } : p)), saisie); if (n.msg) return n;
  if (!P.some((p) => p.projetId)) return { parts: n.parts, origine: n.parts.map((_, i) => i) };
  const recette = [];
  for (let i = 0; i < n.parts.length; i += 1) { const p = n.parts[i]; if (!String(p.lotId).startsWith('p:')) { recette.push(p); continue; }
    const pid = p.lotId.slice(2); const g = fictifDe(db, pid); const c = `parts.${i}.lotId`; if (!g || !(g.parts || []).length) return { msg: `Ligne ${i + 1} : projet d’assemblage introuvable.`, champ: c };
    if (pid === id || (id && fictifContient(db, pid, id))) return { msg: `Ligne ${i + 1} : « ${g.nom} » contient déjà ce projet, il ne peut pas en faire partie.`, champ: c };
    if (!fictifActif(g)) return { msg: `Ligne ${i + 1} : « ${g.nom} » n’est plus en cours. Prenez un projet en cours, ou le lot obtenu en cave.`, champ: c };
    const { lotId, contenantId, ...r } = p; recette.push({ ...r, projetId: pid, nom: g.nom }); }
  const d = fictifDeplier(db, recette); if (d.parts.length < 2) return { msg: 'Un assemblage réunit au moins deux lots.', champ: 'parts' }; if (d.parts.length > FICTIF_PLAT_MAX) return { msg: `Au plus ${FICTIF_PLAT_MAX} lots une fois les projets dépliés.`, champ: 'parts' };
  return { ...d, recette };
}
const fictifPoserRecette = (f, n) => { if (n.recette) { f.recette = n.recette; f.recetteSig = fictifPartSig(f.parts); } else { delete f.recette; delete f.recetteSig; } };
/* un projet a changé : les projets en cours qui le reprennent suivent (parts dépliées de nouveau) → noms des projets mis à jour, et ceux
   à qui il manque maintenant du vin (signalés, jamais refusés) */
function fictifSuivreParents(db, id, vus) {
  const V = vus || new Set(); const maj = []; if (V.has(id)) return maj; V.add(id);
  fictifParents(db, id).filter(fictifActif).forEach((f) => { const r = fictifRecette(f); if (!r) return; const p = fictifDeplier(db, r).parts; if (fictifPartSig(p) !== fictifPartSig(f.parts)) { f.parts = p; f.recetteSig = fictifPartSig(p); f.recette = r.map((x) => { const g = x.projetId ? fictifDe(db, x.projetId) : null; return g ? { ...x, nom: g.nom } : x; }); f.maj = new Date().toISOString(); maj.push(f.id); } maj.push(...fictifSuivreParents(db, f.id, V)); });
  return uniq(maj);
}
// la recette d'un projet repris a changé ailleurs (autre appareil, version antérieure) : à réenregistrer
const fictifRecetteAChange = (db, f) => { const r = fictifRecette(f); return !!r && r.every((x) => !x.projetId || fictifDe(db, x.projetId)) && fictifPartSig(fictifDeplier(db, r).parts) !== fictifPartSig(f.parts); };
/* ---------- volumes réservés sans double compte ---------- */
// ce que les autres projets en cours prennent d'un projet (saufId = projet en saisie, prend = { projet: volume } de cette saisie)
function fictifUtilise(db, id, saufId, prend, vus) {
  let v = num((prend || {})[id] === Infinity ? 0 : (prend || {})[id]); if ((prend || {})[id] === Infinity) return Infinity; const V = vus || new Set(); if (V.has(id)) return v; V.add(id);
  fictifParents(db, id).forEach((f) => { if (f.id === saufId || !fictifActif(f)) return; const d = Math.max(num(f.volL) > 0 ? num(f.volL) : 0, fictifUtilise(db, f.id, saufId, prend, new Set(V))); if (!(d > 0)) return; v += (sum((fictifRecette(f) || []).filter((x) => x.projetId === id), (x) => num(x.pct)) / 100) * d; });
  return v;
}
// volume d'un projet encore réservé en son propre nom (le reste l'est par les projets qui le reprennent)
const fictifResidu = (db, f, saufId, prend) => { const u = fictifUtilise(db, f.id, saufId, prend); return u === Infinity ? 0 : Math.max(0, r2(num(f.volL) - u)); };
// volumes pris dans chaque projet par une recette (V = volume à assembler ; sans volume : tout ce que le projet réserve)
const fictifPrend = (recette, V) => { const M = {}; (recette || []).forEach((x) => { if (x && x.projetId) M[x.projetId] = V > 0 ? num(M[x.projetId]) + (num(x.pct) / 100) * V : Infinity; }); return M; };
/* recette en clair, projets compris : « 50 % « Base 2026 » (PA-2026-001) + 50 % LOT-B » */
const fictifRecetteTexte = (db, R, r) => r.map((p) => { const g = p.projetId ? fictifDe(db, p.projetId) : null; return `${fmt(p.pct, Math.abs(p.pct - Math.round(p.pct)) < 0.05 ? 0 : 1)} % ${p.projetId ? `« ${g ? g.nom : p.nom || '?'} »${g && g.numero ? ` (${g.numero})` : ''}` : `${(((R || {}).lots || {})[p.lotId] || {}).code || p.lotId}${p.contenantId ? ` (${fictifCuveNom(db, p)})` : ''}`}`; }).join(' + ');
/* ---------- pertes prévues (soutirage, lies, transport) ---------- */
function fictifPertesNorm(p, volL) {
  if (!p || typeof p !== 'object' || p.valeur === undefined || p.valeur === null || String(p.valeur).trim() === '') return { pertes: null };
  const u = p.unite === 'L' ? 'L' : 'pct'; if (!hasNum(p.valeur) || num(p.valeur) < 0) return { msg: 'Pertes prévues : nombre positif attendu.', champ: 'pertes' }; if (!num(p.valeur)) return { pertes: null };
  if (u === 'pct' && num(p.valeur) > FICTIF_PERTES_MAX_PCT) return { msg: `Pertes prévues : au plus ${FICTIF_PERTES_MAX_PCT} %.`, champ: 'pertes' };
  if (u === 'L' && volL > 0 && num(p.valeur) >= volL) return { msg: 'Pertes prévues : moins que le volume à assembler.', champ: 'pertes' };
  return { pertes: { valeur: r2(num(p.valeur)), unite: u } };
}
const fictifPertesL = (f, V) => { const p = f && f.pertes; if (!p || !(num(p.valeur) > 0) || !(V > 0)) return 0; return Math.min(V, r2(p.unite === 'L' ? num(p.valeur) : (V * num(p.valeur)) / 100)); };
/* pertes réelles d'un projet (0.196.0-alpha.1) : mouvements du plan validés depuis « À réaliser » (previsions[].opId) — volume pris dans les
   cuves de départ (un relais, citerne ou cuve remplie par le plan, n'est pas compté deux fois), pertes saisies ; null sans mouvement fait */
function fictifPertesReelles(db, R, f) {
  if (!f || !f.id) return null; const P = fictifPrevisions(db, f.id); const O = P.map((p) => (p.opId ? (db.ops || []).find((o) => o && o.id === p.opId) : null)).filter(Boolean); if (!O.length) return null;
  const RR = R || getR(db); const cont = (o) => { const q = fictifPortionDe(RR, o.portionId) || (RR.pinfo || {})[o.portionId]; return q ? q.contenantId : ''; }; const relais = new Set(O.map((o) => o.destId).filter(Boolean)); const T = new Map(); let prelL = 0; let pertesL = 0;
  O.forEach((o) => { if (!relais.has(cont(o)) || cont(o) === '') prelL += num(o.volL); (o.pertes || []).forEach((x) => { const v = num(x && x.volL); if (v > 0) { pertesL += v; T.set(x.typeId || '', num(T.get(x.typeId || '')) + v); } }); });
  prelL = r2(prelL); pertesL = r2(pertesL); const V = num(f.volL); const prevuL = V > 0 && f.pertes ? fictifPertesL(f, V) : null;
  return { n: O.length, total: P.length, prelL, pertesL, obtenuL: r2(prelL - pertesL), pct: prelL > 0 ? r2((pertesL / prelL) * 100) : null, prevuL, prevuPct: prevuL == null ? null : r2((prevuL / V) * 100), types: [...T.entries()].map(([typeId, volL]) => ({ typeId, volL: r2(volL) })).sort((a, b) => b.volL - a.volL) };
}
/* ---------- variante du plan des mouvements ---------- */
/* tirages imposés [{ lotId, contenantId, volL }] relus par le script → { prel } | { raisons } : cuve inconnue, lot absent de la cuve, volume
   au-delà du contenu, total d'un lot différent de sa part, cuve d'une recette par cuve non respectée, cuve d'assemblage */
function fictifVarianteControle(db, R, f, prel) {
  const lots = fictifLots(db, R); const V = num(f && f.volL); const L = (Array.isArray(prel) ? prel : []).filter((x) => x && x.lotId && x.contenantId && num(x.volL) > 0); const raisons = []; const out = []; const pris = {};
  if (!L.length) return { raisons: ['Aucun prélèvement dans la proposition.'] };
  const parts = (f && f.parts) || []; const deja = {};
  L.forEach((x) => { const lot = lots.find((y) => y.lotId === x.lotId); const code = lot ? lot.code : ((R.lots || {})[x.lotId] || {}).code || x.lotId; const p = lot ? lot.portions.find((y) => y.contenantId === x.contenantId) : null; const nom = contName(db, x.contenantId);
    if (!parts.some((y) => y.lotId === x.lotId)) { raisons.push(`Lot ${code} : il ne fait pas partie de la recette.`); return; }
    if (x.contenantId === f.destId) { raisons.push(`${nom} : c’est la cuve d’assemblage.`); return; }
    if (!p) { raisons.push(`Lot ${code} : il n’est plus dans ${nom}.`); return; }
    const c = pris[x.contenantId] = pris[x.contenantId] || {}; c[x.lotId] = r2(num(c[x.lotId]) + num(x.volL)); if (c[x.lotId] > p.vol + FICTIF_TOLERANCE_L) { raisons.push(`${nom} : ${fmtL(c[x.lotId])} demandés pour ${fmtL(p.vol)} en cuve.`); return; }
    out.push({ lotId: x.lotId, code, qualif: lot.qualif || 'conv', rang: fictifRang(db, R, x.lotId), portionId: p.portionId, contenantId: x.contenantId, nom: p.nom, siteId: p.siteId, volL: Math.min(r2(num(x.volL)), p.vol), vide: c[x.lotId] >= p.vol - 0.005 }); });
  parts.forEach((p) => { const cle = p.contenantId ? `${p.lotId}|${p.contenantId}` : `${p.lotId}|`; if (deja[cle]) return; deja[cle] = 1; const lot = lots.find((y) => y.lotId === p.lotId); const code = lot ? lot.code : ((R.lots || {})[p.lotId] || {}).code || p.lotId;
    const sur = lot && (!p.contenantId || p.contenantId === f.destId) ? lot.portions.find((x) => x.contenantId === f.destId) : null; const besoin = r2((num(p.pct) / 100) * V); const veut = Math.max(0, r2(besoin - (sur ? Math.min(sur.vol, besoin) : 0)));
    const a = r2(sum(out.filter((x) => x.lotId === p.lotId && (!p.contenantId || x.contenantId === p.contenantId)), (x) => x.volL)); if (Math.abs(a - veut) > FICTIF_TOLERANCE_L * 2) raisons.push(`Lot ${code}${p.contenantId ? ` (${fictifCuveNom(db, p)})` : ''} : ${fmtL(a)} prélevés au lieu de ${fmtL(veut)}.`); });
  return raisons.length ? { raisons: uniq(raisons) } : { prel: out };
}
/* plan suivi : la variante retenue si elle convient encore, sinon le plan calculé → { plan, variante, raisons } */
function fictifPlanSuivi(db, R, f) {
  const calc = () => fictifPlan(db, R, f); const v = f && f.planVariante; if (!v || !Array.isArray(v.prel) || !(num(f.volL) > 0) || !f.destId) return { plan: calc(), variante: false, raisons: [] };
  const c = fictifVarianteControle(db, R, f, v.prel); if (c.raisons) return { plan: calc(), variante: false, raisons: c.raisons }; const p = fictifPlan(db, R, f, { prel: c.prel }); return p.ok ? { plan: p, variante: true, raisons: [] } : { plan: calc(), variante: false, raisons: [p.msg] };
}
// chiffres d'un plan pour la comparaison
const fictifPlanChiffres = (p) => ({ mouvements: p.mouvements, voyages: p.voyages, nettoyages: p.etapes.filter((e) => e.type === 'nettoyage').length, vides: p.etapes.filter((e) => e.vide).length });
function fictifVarianteSet(db, id, prel, ia, uid) {
  const f = fictifDe(db, id); if (!f) return fail('Projet d’assemblage introuvable.'); if (!prel) { delete f.planVariante; f.maj = new Date().toISOString(); return okr(); } if (!fictifActif(f)) return fail('Ce projet d’assemblage n’est plus en cours.');
  const c = fictifVarianteControle(db, getR(db), f, prel); if (c.raisons) return fail(`Variante refusée : ${c.raisons[0]}`); const le = new Date().toISOString(); const tr = ia ? iaTraceNorm(ia) : null;
  f.planVariante = { prel: c.prel.map((x) => ({ lotId: x.lotId, contenantId: x.contenantId, volL: x.volL })), ...(tr ? { ia: tr } : {}), par: uid || '', le }; f.maj = le; return okr();
}
/* ---------- opérations réelles et volumes réservés (avertissements, jamais un refus) ---------- */
// vin pris par une opération (formulaire ou opération à réaliser) → [{ portionId, volL, sort }] ; sort = le vin quitte son lot ou la cave
const FICTIF_OP_SORT = ['assemblage', 'tirage', 'sortie', 'preparation', 'alimentation'];
function fictifOpPrises(type, f) {
  const x = f || {}; const out = []; const add = (portionId, volL, sort) => { if (portionId && num(volL) > 0) out.push({ portionId, volL: r2(num(volL)), sort: !!sort }); };
  if (type === 'assemblage' || type === 'tirage') (x.sources || []).forEach((s) => s && add(s.portionId, s.volL, true));
  else if (type === 'sortie') { add(x.portionId, x.volL, true); (x.multi || []).forEach((m) => m && add(m.portionId, m.ov && m.ov.volL != null ? m.ov.volL : x.volL, true)); }
  else if (type === 'preparation' || type === 'alimentation') add(x.sourcePortionId, x.sourceVolL, true);
  else if (MOUV_TYPES.includes(type)) mouvLignes(x).forEach((m) => add(m.portionId, m.volL, false));
  return out;
}
const fictifPortionDe = (R, id) => R.portions[id] || R.portions[(R.alias || {})[id]] || null;
// opérations à réaliser (pas encore faites) qui prennent du vin : [{ p, lib, portion, lotId, contenantId, volL, sort }]
function fictifPrevuesPrises(db, R, sauf) {
  const out = []; (db.previsions || []).forEach((p) => { if (!p || p.statut !== 'prevue' || (sauf && sauf(p))) return; let L = []; try { L = fictifOpPrises(p.type, p.f); } catch (e) { L = []; }
    L.forEach((x) => { const q = fictifPortionDe(R, x.portionId); if (q) out.push({ p, lib: opNom(p), portionId: q.id, lotId: q.lotId, contenantId: q.contenantId, volL: x.volL, sort: x.sort }); }); });
  return out;
}
/* avertissements d'une saisie : ce que l'opération laisse ne couvre plus un projet d'assemblage en cours, ou une opération à réaliser de la
   même cuve. prevId = opération à réaliser que l'on valide (elle et son projet ne s'avertissent pas eux-mêmes) */
function fictifOpAlertes(db, Rd, type, f, prevId) {
  const L = fictifOpPrises(type, f).map((x) => ({ ...x, q: fictifPortionDe(Rd, x.portionId) })).filter((x) => x.q); if (!L.length) return []; const out = [];
  const pv = prevId ? (db.previsions || []).find((p) => p && p.id === prevId) : null; const projet = pv && pv.fictif ? pv.fictif.id : ''; const avant = new Set(projet ? [projet, ...fictifs(db).filter((g) => fictifContient(db, projet, g.id)).map((g) => g.id)] : []);
  const res = fictifReserves(db, ''); const lots = fictifLots(db, Rd); const vus = new Set();
  uniq(L.map((x) => x.q.lotId)).forEach((lotId) => { const RL = (res[lotId] || []).filter((x) => !avant.has(x.id)); if (!RL.length) return; const lot = lots.find((y) => y.lotId === lotId); const code = ((Rd.lots || {})[lotId] || {}).code || lotId; const noms = (A) => uniq(A.map((x) => `« ${x.nom} »`)).join(', ');
    const sort = sum(L.filter((x) => x.q.lotId === lotId && x.sort), (x) => x.volL); const v = sum(RL, (x) => x.volL); const reste = (lot ? lot.stockL : 0) - sort;
    if (sort > 0 && reste < v - FICTIF_TOLERANCE_L) { out.push({ type: 'projet', lotId, code, volL: v, reste: Math.max(0, r2(reste)), noms: noms(RL), ids: uniq(RL.map((x) => x.id)) }); RL.forEach((x) => vus.add(x.id)); return; }
    uniq(RL.map((x) => x.contenantId).filter(Boolean)).forEach((cid) => { const A = RL.filter((x) => x.contenantId === cid); const vc = sum(A, (x) => x.volL); const p = L.find((x) => x.q.lotId === lotId && x.q.contenantId === cid); if (!p) return; const r = p.q.vol - sum(L.filter((x) => x.q.id === p.q.id), (x) => x.volL); if (r < vc - FICTIF_TOLERANCE_L) { out.push({ type: 'projet', lotId, code, cuve: contName(db, cid), volL: vc, reste: Math.max(0, r2(r)), noms: noms(A), ids: uniq(A.map((x) => x.id)) }); A.forEach((x) => vus.add(x.id)); } }); });
  const P = fictifPrevuesPrises(db, Rd, (p) => p.id === prevId || (p.fictif && (vus.has(p.fictif.id) || avant.has(p.fictif.id))) || (!!pv && !!journalGid(pv) && journalGid(pv) === journalGid(p)));
  uniq(L.map((x) => x.q.id)).forEach((pid) => { const A = P.filter((x) => x.portionId === pid); if (!A.length) return; const q = L.find((x) => x.q.id === pid).q; const r = q.vol - sum(L.filter((x) => x.q.id === pid), (x) => x.volL); const v = sum(A, (x) => x.volL);
    if (r < v - FICTIF_TOLERANCE_L) out.push({ type: 'prevue', lotId: q.lotId, code: ((Rd.lots || {})[q.lotId] || {}).code || q.lotId, cuve: contName(db, q.contenantId), volL: v, reste: Math.max(0, r2(r)), noms: uniq(A.map((x) => x.lib)).join(', '), ids: uniq(A.map((x) => x.p.id)) }); });
  return out;
}
// phrase d'un avertissement
const fictifAlerteTexte = (a) => (a.type === 'prevue' ? `${a.cuve} : ${fmtL(a.volL)} sont prévus par une opération à réaliser ; il n’en resterait que ${fmtL(a.reste)}.` : a.cuve ? `Lot ${a.code}, ${a.cuve} : ${fmtL(a.volL)} sont réservés par un projet d’assemblage ; il n’en resterait que ${fmtL(a.reste)}.` : `Lot ${a.code} : ${fmtL(a.volL)} sont réservés par un projet d’assemblage ; il n’en resterait que ${fmtL(a.reste)}.`);
/* volumes des lots d'un projet déjà prévus par d'autres opérations à réaliser → { [part.id]: { volL, par [{ id, lib, date, cuve, volL }] } } :
   sortie du lot, ou mouvement de la cuve quand la recette prend le lot dans une cuve */
function fictifPrevuAilleurs(db, R, f) {
  const M = {}; if (!f) return M; const P = fictifPrevuesPrises(db, R, (p) => p.fictif && (p.fictif.id === f.id || fictifContient(db, f.id, p.fictif.id) || fictifContient(db, p.fictif.id, f.id)));
  (f.parts || []).forEach((q) => { const A = P.filter((x) => x.lotId === q.lotId && (q.contenantId ? x.contenantId === q.contenantId : x.sort)); if (A.length) M[q.id] = { volL: r2(sum(A, (x) => x.volL)), par: A.map((x) => ({ id: x.p.id, lib: x.lib, date: x.p.sansDate ? '' : x.p.date, cuve: contName(db, x.contenantId), volL: x.volL })) }; });
  return M;
}
