/* ============ SUIVI DE LA CUVERIE (0.106.0-alpha.1) — étude des concurrents, lot A (le chai sur téléphone) ============
   - tableau de bord des fermentations : une ligne par cuve d'un lot en fermentation alcoolique, la plus inquiétante d'abord (arrêtée,
     lente, sans relevé suffisant ou trop ancien, active, densité de fin atteinte), avec la petite courbe de ses derniers jours ;
   - thèmes de suivi du plan et des cartes de la Cuverie : une pastille par contenant (remplissage, ouillage, fermentation, hygiène,
     dernière analyse, volume réservé par un assemblage fictif) — choix gardé sur cet appareil, jamais dans la base ;
   - lecture des codes QR à la suite : liste des contenants scannés (un même code lu plusieurs fois de suite n'est compté qu'une fois).
   Rien n'est gardé dans la base : tout est recalculé depuis l'état rejoué (règle du moteur rejoué). */

/* ---------- tableau de bord des fermentations ---------- */
const FERM_TABLEAU_ORDRE = { arretee: 0, lente: 1, sans: 2, ancien: 3, active: 4, finie: 5 };
const FERM_TABLEAU_JOURS = 14; // jours montrés dans la petite courbe de chaque cuve
const FERM_TABLEAU_ETATS = [
  ['arretee', 'Arrêtée ?', 'bad'], ['lente', 'Lente', 'warn'], ['sans', 'Relevés insuffisants', 'warn'], ['ancien', 'Dernier relevé ancien', 'warn'],
  ['active', 'Active', 'ok'], ['finie', 'Densité de fin atteinte', 'info'],
];
const fermTableauEtatDef = (id) => { const x = FERM_TABLEAU_ETATS.find((e) => e[0] === id) || FERM_TABLEAU_ETATS[2]; return { id: x[0], label: x[1], tone: x[2] }; };
// cuves des lots en fermentation alcoolique (stade « En FA » ou fermentation personnalisée autre que la FML) → lignes triées
// → { lignes [{ cle, contId, lotId, portionId, volL, stade, etat, vitesse, jours, age, dernier, temp, pts, surveiller }], n, aSurveiller, comptes }
function fermTableau(db, R, aujourdhui) {
  const t = aujourdhui || todayISO(); const reg = fermReglages(db); const lignes = [];
  const archives = new Set((db.contenants || []).filter((c) => c && c.statut === 'archive').map((c) => c.id));
  Object.values(R.portions || {}).forEach((p) => {
    if (!p || !(p.vol > 0.005) || archives.has(p.contenantId)) return; const L = R.lots[p.lotId]; if (!L || !enFA(db, L.stade)) return;
    const pts = fermentationPoints(db, R, { lotIds: [p.lotId], contId: p.contenantId });
    const e = fermentationEtat(pts, reg, t);
    const D = pts.filter((x) => x.densite != null); const der = D.length ? D[D.length - 1] : (pts.length ? pts[pts.length - 1] : null);
    const T = pts.filter((x) => x.temp != null); const derT = T.length ? T[T.length - 1] : null;
    const age = der ? joursEntre(der.date, t) : null;
    let etat = e ? e.etat : 'sans'; if (e && e.ancien && etat === 'active') etat = 'ancien';
    const debut = addDays(t, -FERM_TABLEAU_JOURS);
    lignes.push({
      cle: `${p.contenantId}|${p.lotId}`, contId: p.contenantId, lotId: p.lotId, portionId: p.id, volL: r2(p.vol), stade: L.stade, etat,
      vitesse: e && e.vitesse != null ? e.vitesse : null, jours: e ? e.jours : 0, age, dernier: der ? { date: der.date, densite: der.densite } : null,
      temp: derT ? { date: derT.date, valeur: derT.temp } : null, pts: D.filter((x) => x.date >= debut && x.date <= t).map((x) => ({ date: x.date, densite: x.densite })),
      surveiller: etat === 'arretee' || etat === 'lente' || etat === 'sans' || etat === 'ancien',
    });
  });
  const nom = (id) => { const c = (db.contenants || []).find((x) => x && x.id === id); return c ? String(c.nom || '') : ''; };
  lignes.sort((a, b) => (FERM_TABLEAU_ORDRE[a.etat] - FERM_TABLEAU_ORDRE[b.etat]) || ((b.age == null ? 1e6 : b.age) - (a.age == null ? 1e6 : a.age)) || frCompareNum(nom(a.contId), nom(b.contId)));
  const comptes = {}; lignes.forEach((l) => { comptes[l.etat] = (comptes[l.etat] || 0) + 1; });
  return { lignes, n: lignes.length, aSurveiller: lignes.filter((l) => l.surveiller).length, comptes };
}
// petite courbe d'une cuve : points ramenés à une boîte larg × haut (densité qui baisse = courbe qui descend) → « x,y x,y… » ou ''
function fermTableauTrace(pts, larg, haut) {
  const P = (pts || []).filter((p) => p && p.densite != null && isoOK(p.date)); if (P.length < 2) return '';
  const j0 = P[0].date; const xs = P.map((p) => joursEntre(j0, p.date)); const xmax = Math.max(1, ...xs);
  const ds = P.map((p) => p.densite); let dmin = Math.min(...ds); let dmax = Math.max(...ds); if (dmax - dmin < 0.002) { const m = (dmax + dmin) / 2; dmin = m - 0.001; dmax = m + 0.001; }
  const W = num(larg) || 120; const H = num(haut) || 32; const mg = 2;
  return P.map((p, i) => `${(mg + (xs[i] / xmax) * (W - 2 * mg)).toFixed(1)},${(mg + ((dmax - p.densite) / (dmax - dmin)) * (H - 2 * mg)).toFixed(1)}`).join(' ');
}
// lignes à saisir ensemble (« ＋ Relevés de ces cuves ») : contenants distincts, dans l'ordre du tableau
const fermTableauContenants = (lignes) => uniq((lignes || []).map((l) => l.contId).filter(Boolean));

/* ---------- thèmes de suivi du plan et des cartes ---------- */
const SUIVI_THEMES = [
  { id: 'remplissage', label: 'Remplissage', icone: '🧪' }, { id: 'ouillage', label: 'Ouillage', icone: '⤓' }, { id: 'fermentation', label: 'Fermentation', icone: '🌡' },
  { id: 'hygiene', label: 'Hygiène', icone: '🧽' }, { id: 'analyses', label: 'Dernière analyse', icone: '🔬' }, { id: 'reserve', label: 'Réservé par un projet d’assemblage', icone: '🔒' },
];
const SUIVI_OUILLAGE_JOURS = [7, 14]; // vert jusqu'à 7 jours, orange jusqu'à 14, rouge au-delà (valeurs d'origine ; 0.107 : réglables)
const SUIVI_ANALYSES_JOURS = [30, 90];
const SUIVI_REMPLI_PCT = [90, 98];
/* 0.107.0-alpha.1 (choix validé « réglage commun ») — seuils du suivi et de « Ma journée », communs à toute l'équipe :
   settings.suiviSeuils = { releveJours, ouillageJours, ouillageRetard, analysesJours, analysesAncien, rempliMin, rempliPlein, par, le }
   (droit d'écriture des paramètres) ; absents ou invalides = valeurs d'origine. Une version antérieure les ignore (garde le champ). */
const SUIVI_SEUILS_DEFAUT = { releveJours: 1, ouillageJours: SUIVI_OUILLAGE_JOURS[0], ouillageRetard: SUIVI_OUILLAGE_JOURS[1], analysesJours: SUIVI_ANALYSES_JOURS[0], analysesAncien: SUIVI_ANALYSES_JOURS[1], rempliMin: SUIVI_REMPLI_PCT[0], rempliPlein: SUIVI_REMPLI_PCT[1], resultatsJours: 7 /* 0.178.0-alpha.1 */ };
const SUIVI_SEUILS_BORNES = { releveJours: [1, 30], ouillageJours: [1, 90], ouillageRetard: [2, 365], analysesJours: [1, 365], analysesAncien: [2, 730], rempliMin: [50, 99], rempliPlein: [51, 100], resultatsJours: [1, 90] };
const SUIVI_SEUILS_LIBELLES = { releveJours: 'Relevé de fermentation tous les (jours)', ouillageJours: 'Ouillage tous les (jours)', ouillageRetard: 'Ouillage en retard après (jours)', analysesJours: 'Analyse récente pendant (jours)', analysesAncien: 'Analyse ancienne après (jours)', rempliMin: 'À compléter à partir de (%)', rempliPlein: 'Plein à partir de (%)', resultatsJours: 'Résultats du laboratoire attendus après (jours)' };
const suiviSeuilOk = (k, v) => { const b = SUIVI_SEUILS_BORNES[k]; return !!b && Number.isInteger(v) && v >= b[0] && v <= b[1]; };
// seuils en vigueur (valeurs gardées valides, sinon d'origine ; paires incohérentes ramenées à l'origine)
function suiviSeuils(db) {
  const s = ((db && db.settings) || {}).suiviSeuils || {}; const o = {};
  Object.keys(SUIVI_SEUILS_DEFAUT).forEach((k) => { const v = hasNum(s[k]) ? num(s[k]) : null; o[k] = v != null && suiviSeuilOk(k, v) ? v : SUIVI_SEUILS_DEFAUT[k]; });
  if (!(o.ouillageRetard > o.ouillageJours)) { o.ouillageJours = SUIVI_SEUILS_DEFAUT.ouillageJours; o.ouillageRetard = Math.max(SUIVI_SEUILS_DEFAUT.ouillageRetard, o.ouillageJours + 1); }
  if (!(o.analysesAncien > o.analysesJours)) { o.analysesJours = SUIVI_SEUILS_DEFAUT.analysesJours; o.analysesAncien = Math.max(SUIVI_SEUILS_DEFAUT.analysesAncien, o.analysesJours + 1); }
  if (!(o.rempliPlein > o.rempliMin)) { o.rempliMin = SUIVI_SEUILS_DEFAUT.rempliMin; o.rempliPlein = SUIVI_SEUILS_DEFAUT.rempliPlein; }
  return o;
}
// 0.128.0-alpha.1 (demande de l'exploitation : « et les désactiver dans les seuils ») — rappels de « Ma journée » désactivables, pour toute
// l'équipe : settings.suiviSeuils.rappels = { <rubrique>: false } (seules les rubriques désactivées sont écrites ; absent = toutes rappelées)
const JOURNEE_RAPPELS = ['previsions', 'releves', 'ouillages', 'hygiene', 'echantillons', 'resultats', 'stock', 'nsf', 'retours']; // 0.178.0-alpha.1 : quatre rubriques de plus
const JOURNEE_RAPPELS_LIBELLES = { previsions: 'Opérations à réaliser', releves: 'Relevés de fermentation', ouillages: 'Ouillages', hygiene: 'Hygiène et maintenance', echantillons: 'Échantillons à envoyer', resultats: 'Résultats en attente', stock: 'Stock d’hygiène', nsf: 'Certificats NSF', retours: 'Matériel à rendre ou à récupérer' /* 0.199.0-alpha.1 */ };
function suiviRappels(db) { const r = (((db && db.settings) || {}).suiviSeuils || {}).rappels; const o = {}; JOURNEE_RAPPELS.forEach((k) => { o[k] = !(r && typeof r === 'object' && r[k] === false); }); return o; }
// contrôle d'une saisie complète → null | { msg, champ }
function suiviSeuilsControle(s) {
  for (const k of Object.keys(SUIVI_SEUILS_DEFAUT)) {
    const t = s ? s[k] : undefined; const b = SUIVI_SEUILS_BORNES[k];
    if (!hasNum(t)) return { msg: `${SUIVI_SEUILS_LIBELLES[k]} : indiquez un nombre.`, champ: k };
    const v = num(t); if (!suiviSeuilOk(k, v)) return { msg: `${SUIVI_SEUILS_LIBELLES[k]} : un nombre entier de ${b[0]} à ${b[1]}.`, champ: k };
  }
  if (!(num(s.ouillageRetard) > num(s.ouillageJours))) return { msg: 'Le retard d’ouillage doit venir après l’intervalle d’ouillage.', champ: 'ouillageRetard' };
  if (!(num(s.analysesAncien) > num(s.analysesJours))) return { msg: 'Une analyse « ancienne » doit l’être après la durée d’une analyse récente.', champ: 'analysesAncien' };
  if (!(num(s.rempliPlein) > num(s.rempliMin))) return { msg: 'Le seuil « plein » doit être plus haut que le seuil « à compléter ».', champ: 'rempliPlein' };
  return null;
}
// enregistrement : valeurs reprises des seuils en vigueur pour les champs non envoyés ; champs inconnus d'une version plus récente gardés
function suiviSeuilsSet(db, s, uid, maintenant) {
  const S = { ...suiviSeuils(db), ...(s || {}) }; const pb = suiviSeuilsControle(S); if (pb) return fail(pb.msg, { champ: pb.champ });
  const av = (db.settings || {}).suiviSeuils || {}; const o = { ...av };
  Object.keys(SUIVI_SEUILS_DEFAUT).forEach((k) => { o[k] = num(S[k]); });
  if (s && s.rappels && typeof s.rappels === 'object') { // rubriques non envoyées : gardées
    const cur = suiviRappels(db); const r = {}; JOURNEE_RAPPELS.forEach((k) => { if ((k in s.rappels ? s.rappels[k] !== false : cur[k]) === false) r[k] = false; });
    if (Object.keys(r).length) o.rappels = r; else delete o.rappels;
  }
  o.par = uid || ''; o.le = maintenant || new Date().toISOString();
  db.settings = db.settings || {}; db.settings.suiviSeuils = o; return okr({ seuils: suiviSeuils(db) });
}
const suiviSeuilsRetablir = (db, uid, maintenant) => suiviSeuilsSet(db, { ...SUIVI_SEUILS_DEFAUT }, uid, maintenant); // les rappels désactivés sont gardés
// classes d'un thème selon les seuils (libellés avec les nombres en vigueur ; identiques à SUIVI_CLASSES avec les valeurs d'origine)
function suiviClasses(th, S0) {
  const S = S0 || SUIVI_SEUILS_DEFAUT; const base = SUIVI_CLASSES[th] || [];
  const lib = { remplissage: { creux: `De ${S.rempliMin} à ${S.rempliPlein} % : à compléter`, plein: `Plein (${S.rempliPlein} % et plus)`, partiel: `Moins de ${S.rempliMin} %` },
    ouillage: { ancien: `Plus de ${S.ouillageRetard} jours`, moyen: `De ${S.ouillageJours + 1} à ${S.ouillageRetard} jours`, recent: `${S.ouillageJours} jours ou moins` },
    analyses: { ancienne: `Plus de ${S.analysesAncien} jours`, moyenne: `De ${S.analysesJours + 1} à ${S.analysesAncien} jours`, recente: `${S.analysesJours} jours ou moins` } }[th] || {};
  return base.map(([id, label, tone]) => [id, lib[id] || label, tone]);
}
const SUIVI_CLASSES = {
  remplissage: [['depasse', 'Capacité dépassée', 'bad'], ['creux', 'De 90 à 98 % : à compléter', 'warn'], ['plein', 'Plein (98 % et plus)', 'ok'], ['partiel', 'Moins de 90 %', 'info'], ['vide', 'Vide', ''], ['sanscap', 'Capacité inconnue', '']],
  ouillage: [['ancien', 'Plus de 14 jours', 'bad'], ['moyen', 'De 8 à 14 jours', 'warn'], ['recent', '7 jours ou moins', 'ok'], ['jamais', 'Aucun ouillage ni remplissage enregistré', '']],
  fermentation: FERM_TABLEAU_ETATS.map((x) => [...x]),
  hygiene: [['nonconforme', 'Non conforme', 'bad'], ['retard', 'En retard', 'warn'], ['afaire', 'À faire', 'info'], ['ajour', 'À jour', 'ok']],
  analyses: [['ancienne', 'Plus de 90 jours', 'bad'], ['moyenne', 'De 31 à 90 jours', 'warn'], ['recente', '30 jours ou moins', 'ok'], ['aucune', 'Aucune analyse', '']],
  reserve: [['reserve', 'Lot réservé', 'warn'], ['libre', 'Aucune réservation', '']],
};
const suiviThemeNorm = (v) => (SUIVI_THEMES.some((x) => x.id === v) ? v : '');
const suiviThemeDef = (id) => SUIVI_THEMES.find((x) => x.id === id) || null;
// dernier ouillage ou remplissage de chaque contenant (date) : ouillage = transfert de sous-type « ouillage » versé dedans,
// remplissage = passage de vide à plein rejoué (R.evts)
function suiviOuillages(db, R) {
  const M = {}; const plus = (cid, d) => { if (cid && isoOK(d) && (!M[cid] || d > M[cid])) M[cid] = d; };
  (db.ops || []).forEach((o) => { if (o && (o.sousType || '') === 'ouillage') plus(o.destId, o.date); });
  (R.evts || []).forEach((x) => { if (x && x.type === 'remplissage') plus(x.contenantId, x.date); });
  return M;
}
// 0.203.0-alpha.1 (audit L4-06) : contenants que l'on n'ouille pas exprès — le vin qu'ils contiennent est élevé sous voile ou à l'air : dernier
// suivi « Élevage sous voile » ou « Élevage oxydatif » du même lot dans ce contenant, ou stade du lot qui le dit. Le rappel revient dès
// qu'un ouillage ou un suivi d'élevage en fût est saisi après, ou quand le voile est noté « Tombé ».
const SUIVI_SANS_OUILLAGE = ['elevage_voile', 'elevage_oxydatif'];
function suiviSansOuillage(db, R) {
  const der = {}; const pi = R.pinfo || {};
  (db.ops || []).forEach((o) => {
    const st = (o && o.sousType) || ''; if (!o || ![...SUIVI_SANS_OUILLAGE, 'elevage_bois', 'ouillage'].includes(st)) return;
    const p = pi[o.portionId] || {}; const cid = st === 'ouillage' ? o.destId : p.contenantId; if (!cid) return;
    if (!der[cid] || byDate(der[cid].o, o) < 0) der[cid] = { o, st, lotId: p.lotId };
  });
  const tombe = (o) => Object.values(o.champs || {}).some((x) => x && x.valeur === 'Tombé');
  return new Set((db.contenants || []).filter((c) => c).map((c) => c.id).filter((cid) => {
    const P = contParts(R, cid).filter((p) => p.vol > 0.005); if (!P.length) return false; const d = der[cid];
    if (d && SUIVI_SANS_OUILLAGE.includes(d.st) && !tombe(d.o) && P.some((p) => p.lotId === d.lotId)) return true;
    // 0.204.0-alpha.1 : l'opération « Élevage sous voile » pose désormais le stade « Sous voile » — un voile noté tombé, ou un suivi d'élevage en fût
    // saisi depuis ce changement de stade, remet le fût dans les rappels d'ouillage
    const fin = !!d && P.some((p) => p.lotId === d.lotId) && (d.st === 'elevage_bois' || (SUIVI_SANS_OUILLAGE.includes(d.st) && tombe(d.o))); const hs = d ? ((R.stadeHist || {})[d.lotId] || []).slice(-1)[0] : null;
    if (fin && hs && (d.o.id === hs.opId || (d.o.date >= hs.date && tombe(d.o)) || d.o.date > hs.date)) return false;
    return P.every((p) => /sous voile|oxydatif/i.test((stadeDef(db, (R.lots[p.lotId] || {}).stade) || {}).label || '')) && !(d && d.st === 'ouillage');
  }));
}
// date de la dernière analyse de chaque lot
function suiviAnalysesLots(db) { const M = {}; (db.analyses || []).forEach((a) => { if (a && a.lotId && isoOK(a.date) && (!M[a.lotId] || a.date > M[a.lotId])) M[a.lotId] = a.date; }); return M; }
// pastille de chaque contenant pour un thème → { theme, classes [{ id, label, tone, n }], par { contId: { cls, texte, titre } } }
function cuverieSuivi(db, R, theme, aujourdhui, contIds) {
  const th = suiviThemeNorm(theme); const out = { theme: th, classes: [], par: {} }; if (!th) return out;
  const t = aujourdhui || todayISO(); const S = suiviSeuils(db);
  const cad = compCadres(db); const conts = (db.contenants || []).filter((c) => c && c.statut !== 'archive' && !cad.has(c.id) && (!contIds || contIds.includes(c.id))); // 0.144.0-alpha.1 : un cadre n'a pas de pastille (ses compartiments, si)
  const lotsDe = (cid) => uniq(contParts(R, cid).filter((p) => p.vol > 0.005).map((p) => p.lotId));
  const pose = (cid, cls, texte, titre) => { out.par[cid] = { cls, texte: texte == null ? '' : String(texte), titre: titre || '' }; };
  if (th === 'remplissage') conts.forEach((c) => {
    const v = R.contVol[c.id] || 0; const cap = num(c.volMax);
    if (v <= 0.5) pose(c.id, 'vide', ''); else if (!(cap > 0)) pose(c.id, 'sanscap', '');
    else { const pct = (v / cap) * 100; const k = R.capOver[c.id] || pct > 100.5 ? 'depasse' : pct >= S.rempliPlein ? 'plein' : pct >= S.rempliMin ? 'creux' : 'partiel'; pose(c.id, k, `${fmt(Math.min(999, Math.round(pct)))} %`); }
  });
  else if (th === 'ouillage') { const O = suiviOuillages(db, R); const V = suiviSansOuillage(db, R); conts.filter((c) => !V.has(c.id)).forEach((c) => {
    if ((R.contVol[c.id] || 0) <= 0.5) return; const d = O[c.id]; if (!d) { pose(c.id, 'jamais', '—'); return; }
    const j = Math.max(0, joursEntre(d, t)); pose(c.id, j > S.ouillageRetard ? 'ancien' : j > S.ouillageJours ? 'moyen' : 'recent', `${j} j`, d);
  }); }
  else if (th === 'fermentation') { const F = fermTableau(db, R, t); const ids = contIds ? new Set(contIds) : null; F.lignes.forEach((l) => {
    if (ids && !ids.has(l.contId)) return; const prev = out.par[l.contId]; if (prev && FERM_TABLEAU_ORDRE[prev.cls] <= FERM_TABLEAU_ORDRE[l.etat]) return;
    pose(l.contId, l.etat, l.dernier && l.dernier.densite != null ? fmt(l.dernier.densite, 3) : '—', l.dernier ? l.dernier.date : '');
  }); }
  else if (th === 'hygiene') {
    if (!planHygieneActif(db)) return out;
    const T = planTachesMemo(db, t); const parC = {}; const rang = { nonconforme: 0, retard: 1, afaire: 2 };
    T.forEach((x) => { const c = x.cible ? x.cible : { type: x.cibleType, id: x.cibleId }; if (!c || c.type !== 'contenant' || !c.id) return; const P = parC[c.id] || (parC[c.id] = { etat: x.etat, n: 0 }); P.n++; if (rang[x.etat] < rang[P.etat]) P.etat = x.etat; });
    conts.forEach((c) => { const P = parC[c.id]; if (P) pose(c.id, P.etat, String(P.n)); else pose(c.id, 'ajour', ''); });
  }
  else if (th === 'analyses') { const A = suiviAnalysesLots(db); conts.forEach((c) => {
    const lots = lotsDe(c.id); if (!lots.length) return; const ds = lots.map((l) => A[l]).filter(Boolean).sort(); const d = ds.length ? ds[0] : ''; // le lot le moins récemment analysé
    if (!d) { pose(c.id, 'aucune', '—'); return; } const j = Math.max(0, joursEntre(d, t));
    pose(c.id, j > S.analysesAncien ? 'ancienne' : j > S.analysesJours ? 'moyenne' : 'recente', `${j} j`, d);
  }); }
  else if (th === 'reserve') { const Rs = typeof fictifReserves === 'function' ? fictifReserves(db, '') : {}; conts.forEach((c) => {
    const lots = lotsDe(c.id); if (!lots.length) return; const par = lots.flatMap((l) => Rs[l] || []);
    if (par.length) pose(c.id, 'reserve', fmtL(sum(par, (x) => x.volL)), uniq(par.map((x) => x.nom)).join(', ')); else pose(c.id, 'libre', '');
  }); }
  const n = {}; Object.values(out.par).forEach((x) => { n[x.cls] = (n[x.cls] || 0) + 1; });
  out.classes = suiviClasses(th, S).map(([id, label, tone]) => ({ id, label, tone, n: n[id] || 0 }));
  return out;
}

/* ---------- lecture des codes QR à la suite ---------- */
const SCAN_REPETITION_MS = 2500; // le même code relu dans ce délai n'est pas recompté (l'étiquette reste devant l'appareil photo)
// liste { ids, dernier: { id, t } } + contenant lu à l'instant t → { liste, ajoute: bool, deja: bool }
function scanSuiteAjouter(liste, id, t) {
  const L = liste && Array.isArray(liste.ids) ? liste : { ids: [], dernier: null }; const now = num(t);
  if (!id) return { liste: L, ajoute: false, deja: false };
  if (L.dernier && L.dernier.id === id && now - num(L.dernier.t) < SCAN_REPETITION_MS) return { liste: { ...L, dernier: { id, t: now } }, ajoute: false, deja: false };
  if (L.ids.includes(id)) return { liste: { ids: L.ids, dernier: { id, t: now } }, ajoute: false, deja: true };
  return { liste: { ids: [...L.ids, id], dernier: { id, t: now } }, ajoute: true, deja: false };
}
const scanSuiteRetirer = (liste, id) => ({ ids: ((liste && liste.ids) || []).filter((x) => x !== id), dernier: null });
