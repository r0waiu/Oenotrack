/* ============ DÉGUSTATION : ANALYSES PAR ESSAI (0.121.0-alpha.1 — refonte, lot 3) ============
   Choix validés par l'exploitation (15/12/2026) :
   - les analyses mesurées sur l'échantillon d'un essai arrivent « les deux » façons : échantillon codé (EC26-…) qui vise l'essai, repris du
     fichier du laboratoire comme une cuve, et saisie à la main dans la fiche de l'essai ;
   - mode simplifié : six valeurs essentielles (TAV, sucres, acidité totale, pH, SO₂ libre et total) à côté de l'estimation, et une phrase ;
   - écarts : seuils par paramètre réglables pour l'équipe (Dégustation › Réglages), valeurs d'origine « à vérifier » ; toujours une alerte,
     jamais un refus ;
   - mode expert : bulletin complet, essais côte à côte (notes du jury et analyses), plusieurs bulletins par essai (moyenne, écart-type),
     lien analyses ↔ notes (indicatif) ;
   - essais de dosage : sucres mesurés comparés à la dose visée, SO₂ total au plafond de la mention ;
   - décision : les analyses de l'essai sont rappelées, un essai sans analyse ou avec un écart est signalé, jamais refusé.
   Données : analyses[].fictifId (analyse d'un assemblage fictif, sans lot) ou analyses[].degId + degEchId (essai de dosage d'une séance,
   sans lot) ; echantillons[] : mêmes champs ; settings.degustation.seuilsEcart = { [paramètre]: écart toléré } ; décision :
   d.choix.decision.analyse = { mesure, alertes }. L'analyse d'un essai n'entre jamais dans les analyses d'un lot (pas de lotId). */
const ESSAI_ESSENTIELS = ['tav', 'sucres', 'at', 'ph', 'so2l', 'so2t'];
const ESSAI_SEUILS_DEFAUT = { tav: 0.2, sucres: 1, at: 0.2, ph: 0.05, so2l: 5, so2t: 5 }; // à vérifier : réglables par l'exploitation
const ESSAI_SEUIL_MAX = 1000;
const ESSAI_DOSAGE_JOURS = 365; // essais de dosage proposés comme cible : séances de moins d'un an
const ESSAI_LIEN_MIN = 3; // lien analyses ↔ notes : au moins trois essais notés et mesurés

/* ---------- cible d'un essai ---------- */
// { fictifId } | { degId, degEchId } | null (analyse, échantillon codé, ligne d'un bulletin)
function essaiCible(x) { if (!x || typeof x !== 'object') return null; if (x.fictifId) return { fictifId: String(x.fictifId) }; if (x.degId && x.degEchId) return { degId: String(x.degId), degEchId: String(x.degEchId) }; return null; }
const essaiCibleVal = (c) => (!c ? '' : c.fictifId ? `f:${c.fictifId}` : `d:${c.degId}:${c.degEchId}`);
function essaiCibleDeVal(v) { const s = String(v || ''); const f = /^f:(.+)$/.exec(s); if (f) return { fictifId: f[1] }; const d = /^d:([^:]+):(.+)$/.exec(s); return d ? { degId: d[1], degEchId: d[2] } : null; }
const essaiMeme = (a, b) => !!a && !!b && (a.fictifId ? a.fictifId === b.fictifId : !b.fictifId && a.degId === b.degId && a.degEchId === b.degEchId);
// essai d'un échantillon de dégustation (assemblage fictif, ou essai de dosage), sinon null
function essaiDeDeg(d, e) { if (!d || !e) return null; if (e.fictifId) return { fictifId: e.fictifId }; if (e.dosage && hasNum(e.dosage.gL)) return { degId: d.id, degEchId: e.id }; return null; }
function essaiDosageEch(db, c) { const d = c && c.degId ? degDe(db, c.degId) : null; const e = d ? (d.echantillons || []).find((x) => x && x.id === c.degEchId) : null; return { d, e }; }
// contrôle d'une cible ; message ou null
function essaiCibleControle(db, c) {
  if (!c) return 'Essai introuvable.';
  if (c.fictifId) return fictifDe(db, c.fictifId) ? null : 'Projet d’assemblage introuvable.';
  const { d, e } = essaiDosageEch(db, c); if (!d) return 'Dégustation introuvable.'; if (!e) return 'Échantillon de dégustation introuvable.';
  return e.dosage && hasNum(e.dosage.gL) ? null : 'Seul un essai de dosage (dose en g/L) reçoit une analyse.';
}
// « Essai PA-2026-001 · Nom » (AF- avant 0.121.0-alpha.2) ; « Essai de dosage 9 g/L · Lot T26-01 (DG-2026-004) »
function essaiCibleTexte(db, c) {
  if (!c) return '';
  if (c.fictifId) { const f = fictifDe(db, c.fictifId); return f ? `Essai ${f.numero || ''} · ${f.nom || ''}`.replace(/ · $/, '') : 'Essai supprimé'; }
  const { d, e } = essaiDosageEch(db, c); if (!d || !e) return 'Essai de dosage supprimé';
  let code = ''; try { code = e.lotId ? ((getR(db).lots || {})[e.lotId] || {}).code || '' : ''; } catch (x) { code = ''; }
  return `Essai de dosage ${degDosageTexte(e) || ''} · ${code ? `Lot ${code}` : e.libelle || ''}${d.numero ? ` (${d.numero})` : ''}`;
}
// essais proposés comme cible : assemblages fictifs (sauf écartés), puis essais de dosage des séances de moins d'un an ; garder = cible déjà choisie
function essaiCiblesOptions(db, garder, auj) {
  const g = essaiCibleVal(garder); const jour = isoOK(auj) ? auj : todayISO();
  const F = fictifs(db).filter((f) => f.statut !== 'ecarte' || `f:${f.id}` === g).map((f) => ({ value: `f:${f.id}`, label: essaiCibleTexte(db, { fictifId: f.id }) })).sort((a, b) => frCompareNum(a.label, b.label));
  const D = []; ((db && db.degustations) || []).forEach((d) => { if (!d || !Array.isArray(d.echantillons)) return; const recent = !isoOK(d.date) || daysBetween(d.date, jour) <= ESSAI_DOSAGE_JOURS;
    d.echantillons.forEach((e) => { const c = essaiDeDeg(d, e); if (!c || c.fictifId) return; const v = essaiCibleVal(c); if (recent || v === g) D.push({ value: v, label: essaiCibleTexte(db, c) }); }); });
  return [...F, ...D];
}

/* ---------- analyses mesurées ---------- */
const essaiAnalyses = (db, c) => ((db && db.analyses) || []).filter((a) => a && essaiMeme(essaiCible(a), c)).sort(byDate);
const essaiParam = (db, id) => (db.analysesParams || []).find((p) => p && p.id === id) || null;
const essaiDec = (p) => (p && Number.isInteger(p.dec) ? p.dec : p && Number.isInteger(p.decimales) ? p.decimales : 2);
// mesure par paramètre (répétitions : plusieurs bulletins ou laboratoires) → { n, params { id: { n, valeurs [{ v, date, analyseId }], moyenne, ecartType, min, max } } }
function essaiMesure(db, c) {
  const A = essaiAnalyses(db, c); const P = {};
  A.forEach((a) => Object.keys(a.valeurs || {}).forEach((k) => { if (!hasNum(a.valeurs[k])) return; (P[k] = P[k] || { n: 0, valeurs: [] }).valeurs.push({ v: num(a.valeurs[k]), date: a.date, analyseId: a.id }); }));
  Object.values(P).forEach((x) => { const V = x.valeurs.map((y) => y.v); x.n = V.length; x.moyenne = sum(V, (v) => v) / V.length; x.ecartType = V.length >= 2 ? dgEct(V) : null; x.min = Math.min(...V); x.max = Math.max(...V); });
  return { n: A.length, analyses: A, params: P };
}
// dernières valeurs d'un lot (analyses du lot, jusqu'à une date) → { id: { v, date } }
function essaiDernieresLot(db, lotId, jusqua) {
  const v = {}; const L = ((db && db.analyses) || []).filter((a) => a && lotId && a.lotId === lotId && (!isoOK(jusqua) || !isoOK(a.date) || a.date <= jusqua)).sort(byDate);
  for (let i = L.length - 1; i >= 0; i -= 1) Object.keys(L[i].valeurs || {}).forEach((k) => { if (v[k] === undefined && hasNum(L[i].valeurs[k])) v[k] = { v: num(L[i].valeurs[k]), date: L[i].date }; });
  return v;
}
// estimation d'un essai → { id: { valeur, source: 'parts' (moyenne pondérée des lots) | 'dose' | 'lot', couverture?, depuis? } }
function essaiEstime(db, c) {
  const out = {}; if (!c) return out;
  if (c.fictifId) { const f = fictifDe(db, c.fictifId); if (!f) return out; fictifAnalyses(db, f.parts || []).forEach((x) => { out[x.id] = { valeur: x.valeur, source: 'parts', couverture: x.couverture, depuis: x.depuis }; }); return out; }
  const { d, e } = essaiDosageEch(db, c); if (!e) return out;
  const L = essaiDernieresLot(db, e.lotId, d && d.date); Object.keys(L).forEach((k) => { out[k] = { valeur: L[k].v, source: 'lot', depuis: L[k].date }; });
  if (e.dosage && hasNum(e.dosage.gL)) out.sucres = { valeur: num(e.dosage.gL), source: 'dose' };
  return out;
}

/* ---------- seuils d'écart (réglage commun) ---------- */
function essaiSeuils(db) {
  const s = (((db && db.settings) || {}).degustation || {}).seuilsEcart; const out = { ...ESSAI_SEUILS_DEFAUT };
  if (s && typeof s === 'object') Object.keys(s).forEach((k) => { const v = s[k]; if (v === null || v === '') { delete out[k]; return; } if (Number.isFinite(v) && v >= 0 && v <= ESSAI_SEUIL_MAX) out[k] = v; });
  return out;
}
// map { paramètre: valeur ('' = aucun signal pour ce paramètre) } ; null = valeurs d'origine
function essaiSeuilsSet(db, map, uid) {
  const cur = { ...((((db.settings || {}).degustation || {}).seuilsEcart) || {}) }; const ids = new Set((db.analysesParams || []).map((p) => p.id));
  if (map === null) { const g = { ...((db.settings || {}).degustation || {}) }; delete g.seuilsEcart; db.settings.degustation = { ...g, par: uid || '', le: new Date().toISOString() }; return okr(); }
  for (const k of Object.keys(map || {})) {
    if (!ids.has(k)) return fail('Paramètre d’analyse inconnu.', { champ: `seuil:${k}` });
    const v = map[k]; if (v === '' || v === null) { cur[k] = null; continue; }
    if (!hasNum(v) || num(v) < 0 || num(v) > ESSAI_SEUIL_MAX) return fail(`Écart toléré entre 0 et ${ESSAI_SEUIL_MAX}.`, { champ: `seuil:${k}` });
    cur[k] = num(v);
  }
  Object.keys(cur).forEach((k) => { if (cur[k] !== null && ESSAI_SEUILS_DEFAUT[k] === cur[k]) delete cur[k]; if (cur[k] === null && ESSAI_SEUILS_DEFAUT[k] === undefined) delete cur[k]; });
  db.settings.degustation = { ...((db.settings || {}).degustation || {}), seuilsEcart: cur, par: uid || '', le: new Date().toISOString() }; return okr();
}

/* ---------- comparaison estimé / mesuré ---------- */
// plafond de SO₂ total d'un essai de dosage (mention donnée par la dose) → { valeur, ... } | null
function essaiSo2Plafond(db, R, c) {
  if (!c || c.fictifId || typeof liqSo2Plafond !== 'function') return null; const { e } = essaiDosageEch(db, c); if (!e || !e.dosage) return null; // sans lot : plafond de l'UE pour un vin mousseux
  try { return liqSo2Plafond(db, R || getR(db), e.lotId || '', num(e.dosage.gL)); } catch (x) { return null; }
}
/* → { cible, texte, n (analyses), mesure, lignes [{ id, nom, unite, dec, essentiel, estime, source, mesure, ecartType, nMes, ecart, seuil, alerte: '' | 'ecart' | 'plafond', plafond? }],
   alertes [{ id, nom, type }], verdict: 'sans' | 'conforme' | 'ecart', estimable } ; tous = tous les paramètres (expert), sinon les six essentiels */
function essaiComparaison(db, R, c, opts) {
  const o = opts || {}; const M = essaiMesure(db, c); const E = essaiEstime(db, c); const S = essaiSeuils(db); const pl = essaiSo2Plafond(db, R, c);
  const ids = uniq([...ESSAI_ESSENTIELS.filter((k) => essaiParam(db, k)), ...(db.analysesParams || []).map((p) => p.id)]).filter((k) => E[k] || M.params[k]);
  const toutes = ids.map((k) => { const p = essaiParam(db, k) || { nom: k, unite: '' }; const est = E[k] ? E[k].valeur : null; const m = M.params[k];
    const mes = m ? m.moyenne : null; const ecart = est != null && mes != null ? mes - est : null; const seuil = S[k] != null ? S[k] : null;
    let alerte = ''; if (ecart != null && seuil != null && Math.abs(ecart) > seuil + 1e-9) alerte = 'ecart';
    if (k === 'so2t' && pl && mes != null && mes > num(pl.valeur) + 1e-9) alerte = 'plafond';
    return { id: k, nom: p.nom || k, unite: p.unite || '', dec: essaiDec(p), essentiel: ESSAI_ESSENTIELS.includes(k), estime: est, source: E[k] ? E[k].source : '', mesure: mes, ecartType: m ? m.ecartType : null, nMes: m ? m.n : 0, ecart, seuil, alerte, ...(k === 'so2t' && pl ? { plafond: num(pl.valeur) } : {}) }; });
  const alertes = toutes.filter((l) => l.alerte).map((l) => ({ id: l.id, nom: l.nom, type: l.alerte, ...(l.plafond != null ? { plafond: l.plafond } : {}) }));
  const lignes = o.tous ? toutes : toutes.filter((l) => l.essentiel);
  return { cible: c, texte: essaiCibleTexte(db, c), n: M.n, mesure: M.n > 0, lignes, alertes, verdict: !M.n ? 'sans' : alertes.length ? 'ecart' : 'conforme', estimable: Object.keys(E).length > 0 };
}
// phrase en clair (mode simplifié) → { ton, texte }
function essaiVerdictTexte(cmp) {
  if (!cmp || cmp.verdict === 'sans') return { ton: 'info', texte: 'Aucune analyse mesurée pour cet essai.' };
  if (cmp.verdict === 'conforme') return cmp.estimable ? { ton: 'ok', texte: 'Analyse conforme à l’estimation.' } : { ton: 'info', texte: 'Analyse mesurée ; aucune estimation à comparer.' };
  const ec = cmp.alertes.filter((a) => a.type === 'ecart').map((a) => a.nom); const pl = cmp.alertes.find((a) => a.type === 'plafond');
  const t = [ec.length ? `Écart à vérifier sur : ${ec.join(', ')}.` : '', pl ? `SO₂ total au-delà du plafond de la mention (${fmt(pl.plafond, 0)} mg/L).` : ''].filter(Boolean).join(' ');
  return { ton: pl ? 'bad' : 'warn', texte: t };
}

/* ---------- essais d'une séance, côte à côte ---------- */
// une ligne par échantillon : note du jury, rang, valeurs mesurées (de l'essai, ou dernières du lot pour un vin de cave), verdict
function degEssaisCote(db, R, d) {
  if (!d) return { lignes: [], params: [] }; const jury = degChoixActif(d) ? degChoixJury(db, d) : null; const res = d.genre === 'fiche' ? degResultats(db, d) : null;
  const lignes = (d.echantillons || []).map((e) => {
    const c = essaiDeDeg(d, e); const j = jury ? jury.lignes.find((x) => x.id === e.id) : null; const r = res && res.echantillons ? res.echantillons.find((x) => x.id === e.id) : null;
    let valeurs = {}; let source = ''; let cmp = null;
    if (c) { cmp = essaiComparaison(db, R, c, { tous: true }); const M = essaiMesure(db, c); Object.keys(M.params).forEach((k) => { valeurs[k] = { v: M.params[k].moyenne, n: M.params[k].n, ecartType: M.params[k].ecartType }; }); source = M.n ? 'essai' : ''; }
    else if (e.lotId) { const L = essaiDernieresLot(db, e.lotId, d.date); Object.keys(L).forEach((k) => { valeurs[k] = { v: L[k].v, n: 1, date: L[k].date }; }); source = Object.keys(L).length ? 'lot' : ''; }
    const alertes = cmp ? Object.fromEntries(cmp.alertes.map((a) => [a.id, a.type])) : {};
    return { id: e.id, code: e.code, libelle: e.libelle, cible: c, note: j ? j.note : r ? r.note : null, rangJury: j ? j.rangJury : null, valeurs, source, alertes, verdict: cmp ? cmp.verdict : '' };
  });
  const params = uniq([...ESSAI_ESSENTIELS, ...(db.analysesParams || []).map((p) => p.id)]).filter((k) => lignes.some((l) => l.valeurs[k])).map((k) => { const p = essaiParam(db, k) || { nom: k, unite: '' }; return { id: k, nom: p.nom || k, unite: p.unite || '', dec: essaiDec(p) }; });
  return { lignes, params };
}
// rangs (moyens en cas d'égalité)
function essaiRangs(V) { const I = V.map((v, i) => [v, i]).sort((a, b) => a[0] - b[0]); const r = new Array(V.length); let i = 0; while (i < I.length) { let j = i; while (j + 1 < I.length && Math.abs(I[j + 1][0] - I[i][0]) < 1e-12) j += 1; const m = (i + j) / 2 + 1; for (let k = i; k <= j; k += 1) r[I[k][1]] = m; i = j + 1; } return r; }
// corrélation des rangs de Spearman (Pearson sur les rangs) ; null si une série ne varie pas
function essaiSpearman(X, Y) {
  if (!X || X.length < 2 || X.length !== Y.length) return null; const a = essaiRangs(X); const b = essaiRangs(Y); const n = a.length; const ma = sum(a, (v) => v) / n; const mb = sum(b, (v) => v) / n;
  let sab = 0; let sa = 0; let sb = 0; for (let i = 0; i < n; i += 1) { sab += (a[i] - ma) * (b[i] - mb); sa += (a[i] - ma) ** 2; sb += (b[i] - mb) ** 2; }
  return sa > 0 && sb > 0 ? sab / Math.sqrt(sa * sb) : null;
}
// lien analyses ↔ notes du jury (indicatif, peu de vins) → [{ id, nom, unite, n, r, sens: 'positif' | 'negatif' | 'faible' }]
function degLienNotesAnalyses(db, R, d) {
  const C = degEssaisCote(db, R, d); const out = [];
  C.params.forEach((p) => { const L = C.lignes.filter((l) => l.note != null && l.valeurs[p.id]); if (L.length < ESSAI_LIEN_MIN) return; const r = essaiSpearman(L.map((l) => l.valeurs[p.id].v), L.map((l) => l.note)); if (r == null) return;
    out.push({ id: p.id, nom: p.nom, unite: p.unite, n: L.length, r, sens: r >= 0.5 ? 'positif' : r <= -0.5 ? 'negatif' : 'faible' }); });
  return out.sort((a, b) => Math.abs(b.r) - Math.abs(a.r));
}
const ESSAI_LIEN_TEXTES = { positif: 'mieux notés quand la valeur est plus haute', negatif: 'mieux notés quand la valeur est plus basse', faible: 'pas de lien net' };

/* ---------- décision : rappel des analyses de l'essai ---------- */
// → null (échantillon qui n'est pas un essai) | { cible, cmp, avert: [phrases] }
function degDecisionRappel(db, R, d, echId) {
  const e = d ? (d.echantillons || []).find((x) => x && x.id === echId) : null; const c = essaiDeDeg(d, e); if (!c) return null;
  const cmp = essaiComparaison(db, R, c, { tous: true }); const v = essaiVerdictTexte(cmp);
  return { cible: c, cmp, avert: cmp.verdict === 'conforme' ? [] : [v.texte] };
}
