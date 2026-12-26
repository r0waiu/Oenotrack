/* ============ CATÉGORIE DU VIN (0.204.0-alpha.1 — audit L4-05, L4-15, L6c-04, L6c-05, L6c-12, L6c-13, L6c-16, L6c-20, L6c-21) ============
   La catégorie d'un lot est CALCULÉE par le rejeu d'après ses opérations, jamais gardée :
     vin · vin muté · mousseux (seconde fermentation en flacon) · mousseux de cuve close · pétillant · mousseux ou pétillant gazéifié · moût,
     avec des mentions : sous voile, édulcoré, partiellement désalcoolisé, désalcoolisé.
   Trace dans la cuve : clés « @cat:… » des concentrations par cuve (R.concP, 0 à 1 = part du vin concerné) — elles suivent donc le vin comme
   un intrant (transfert, assemblage, ouillage, tirage, dégorgement, au prorata des volumes) ; un lot prend une catégorie quand elle concerne
   au moins la moitié de son vin. Un lot sans opération qui prouve une catégorie garde celle d'avant (lotTypeVin, drmNatureLot).
   Ce qui ne peut pas se déduire est choisi à la saisie : op.categorie d'une réception de vin ou de flacons, et d'un tirage (« pétillant »).
   Titres après une opération (R.titres[lot] : tav, sucres, tap, av) : mutage, désalcoolisation, édulcoration, concentration, réduction de
   l'acidité volatile ; lotTitre les compare à la dernière analyse (la plus récente l'emporte).
   Textes relus le 26/12/2026 (Office des publications de l'Union européenne) :
     - règlement (UE) n° 1308/2013, annexe VII, partie II : vin (1 : TAV acquis au moins 8,5 % vol en zones A et B, 9 % ailleurs), vin de liqueur
       (3 : 15 à 22 % vol), vin mousseux (4 : 3 bar), mousseux de qualité (5 : 3,5 bar), mousseux gazéifié (7 : 3 bar, sans AOP ni IGP),
       pétillant (8 : 1 à 2,5 bar), pétillant gazéifié (9 : 1 à 2,5 bar) ;
     - règlement (UE) 2021/2117, article 1er (article 119 modifié) : « désalcoolisé » jusqu'à 0,5 % vol, « partiellement désalcoolisé » au-dessus
       de 0,5 % vol et en dessous du minimum de la catégorie ; la catégorie d'origine est gardée ;
     - règlement délégué (UE) 2019/934 : annexe I, partie B (SO₂ total : B vins de liqueur 150 mg/L sous 5 g/L de sucres, 200 à partir de 5 ;
       A vins autres que mousseux et de liqueur ; C 1 b) autres vins mousseux 235), partie D (édulcoration : moût, moût concentré, MCR ;
       TAV total + 4 % vol au plus), appendice 8 (correction de la teneur en alcool : 20 % au plus, jamais après un enrichissement) ;
     - directive 92/83/CEE, articles 8 et 17 : vin tranquille (alcool venu entièrement d'une fermentation), vin mousseux (bouchon « champignon »
       ou 3 bar et plus), produits intermédiaires (les autres, de 1,2 à 22 % vol) ; en dessous de 1,2 % vol, pas d'accise sur le vin.
   À vérifier auprès de l'administration : classement en DRM, plafond du bio pour les vins mutés, minimum de TAV d'une appellation. */
// flacons finis sans dégorgement (pétillant, méthode ancestrale vendue sur ses lies) : comportement « dégorgement » de sous-type propre (audit L6c-20)
const SANS_DEGORGEMENT = 'sans_degorgement'; const estSansDegorgement = (op) => !!op && op.type === 'degorgement' && op.sousType === SANS_DEGORGEMENT;
// bouton « Sans dégorgement… » : lot en cave de catégorie pétillant, ou tiré en méthode ancestrale
const sansDegorgementPropose = (db, R, lotId) => { if (['petillant', 'gaz_petillant'].includes(lotCategorie(db, R, lotId).id)) return true; const l = (R.lots || {})[lotId]; const o = l && (db.ops || []).find((x) => x && x.id === l.opId); return !!o && o.type === 'tirage' && o.mode === 'ancestrale'; };
const CAT_VINS = [
  { id: 'vin', label: 'Vin', court: 'Vin' },
  { id: 'liqueur', label: 'Vin muté (vin de liqueur, vin doux naturel, mistelle)', court: 'Vin muté' },
  { id: 'mousseux', label: 'Vin mousseux (seconde fermentation en flacon)', court: 'Mousseux' },
  { id: 'cuve_close', label: 'Vin mousseux de cuve close', court: 'Mousseux de cuve close' },
  { id: 'petillant', label: 'Vin pétillant (1 à 2,5 bar)', court: 'Pétillant' },
  { id: 'gazeifie', label: 'Vin mousseux gazéifié (3 bar et plus)', court: 'Mousseux gazéifié' },
  { id: 'gaz_petillant', label: 'Vin pétillant gazéifié (1 à 2,5 bar)', court: 'Pétillant gazéifié' },
  { id: 'mout', label: 'Moût', court: 'Moût' },
  { id: 'lies', label: 'Lies et bourbes', court: 'Lies' },
];
const CAT_MENTIONS = [['desalc_total', 'Désalcoolisé'], ['desalc_part', 'Partiellement désalcoolisé'], ['voile', 'Élevé sous voile'], ['edulcore', 'Édulcoré']];
// clé du rejeu de chaque catégorie ou mention
const CAT_CLES = { liqueur: '@cat:mute', cuve_close: '@cat:cc', petillant: '@cat:pet', gazeifie: '@cat:gazm', gaz_petillant: '@cat:gazp', desalc_total: '@cat:dest', desalc_part: '@cat:desp', voile: '@cat:voile', edulcore: '@cat:edul' };
// catégories qu'on peut choisir à la réception d'un vin dont l'histoire n'est pas dans la base
const CAT_RECEPTION = ['liqueur', 'cuve_close', 'petillant', 'gazeifie', 'gaz_petillant', 'desalc_part', 'desalc_total', 'edulcore', 'voile'];
const catDef = (id) => CAT_VINS.find((c) => c.id === id) || null;
const catNom = (id) => (catDef(id) || {}).label || (CAT_MENTIONS.find((m) => m[0] === id) || [])[1] || '';
const catCourt = (id) => (catDef(id) || {}).court || (CAT_MENTIONS.find((m) => m[0] === id) || [])[1] || '';
const catReceptionOptions = () => CAT_RECEPTION.map((id) => ({ value: id, label: catNom(id) }));
const CAT_DESALC_TOTAL = 0.5; const CAT_DESALC_BAISSE_MAX = 20; const CAT_EDULC_TAV_MAX = 4; const CAT_ACCISE_TAV_MIN = 1.2;
// TAV acquis minimal d'un « vin » : 8,5 % vol si tous les vignobles de l'exploitation sont en zone B, sinon 9 % vol (à vérifier selon l'appellation)
function catTavMin(db) {
  let RR = []; try { RR = typeof profilRegions === 'function' ? profilRegions(db) : []; } catch (e) { RR = []; }
  const D = RR.map((id) => PROFIL_REGIONS.find((r) => r.id === id)).filter(Boolean); return D.length && D.every((r) => num(r.enrichMax) >= 2) ? 8.5 : 9;
}
// valeur d'un champ propre à l'opération (formulaire d'origine), null si absent
const catChamp = (op, id) => { const c = (Array.isArray(op && op.champs) ? op.champs : []).find((x) => x && x.id === id); return c && c.valeur !== undefined && c.valeur !== null && c.valeur !== '' ? c.valeur : null; };
const catChampNb = (op, id) => { const v = catChamp(op, id); return hasNum(v) ? num(v) : null; };
// ce qu'une opération sur une cuve fait au vin : { plus: [ids], moins: [ids], titres: { tav, sucres, tap, av } } ou null
const CAT_OPS = new Set(['mutage', 'desalcoolisation', 'gazeification', 'edulcoration', 'elevage_voile', 'prise_mousse_cuve', 'concentration_mout', 'reduction_av']);
function catEffet(db, op) {
  const st = op && op.sousType; if (!st || !CAT_OPS.has(st)) return null;
  const T = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== null && v !== undefined && hasNum(v)).map(([k, v]) => [k, num(v)]));
  if (st === 'mutage') { const m = op.mutage || {}; return { plus: ['liqueur'], moins: [], titres: T({ tav: m.tavObtenu, sucres: m.sucresApres }) }; }
  if (st === 'prise_mousse_cuve') return { plus: ['cuve_close'], moins: [], titres: {} };
  if (st === 'elevage_voile') return { plus: ['voile'], moins: [], titres: {} };
  if (st === 'edulcoration') return { plus: ['edulcore'], moins: [], titres: T({ sucres: catChampNb(op, 'osucresap') }) };
  if (st === 'gazeification') { const p = String(catChamp(op, 'oproduitgaz') || ''); const b = catChampNb(op, 'opressiongaz'); const pet = /^Vin p[ée]tillant/.test(p) || (!p && b !== null && b < 3); return { plus: [pet ? 'gaz_petillant' : 'gazeifie'], moins: [pet ? 'gazeifie' : 'gaz_petillant'], titres: {} }; }
  if (st === 'concentration_mout') return { plus: [], moins: [], titres: T({ tap: catChampNb(op, 'otapap') }) };
  if (st === 'reduction_av') return { plus: [], moins: [], titres: T({ av: catChampNb(op, 'oavap') }) };
  // désalcoolisation : le TAV après décide ; à défaut le choix « partielle » ou « totale »
  const tav = catChampNb(op, 'otavap'); const k = tav !== null ? (tav <= CAT_DESALC_TOTAL + 1e-9 ? 'desalc_total' : tav < catTavMin(db) - 1e-9 ? 'desalc_part' : '') : String(catChamp(op, 'otypedesalc') || '') === 'Totale' ? 'desalc_total' : 'desalc_part';
  return { plus: k ? [k] : [], moins: ['desalc_total', 'desalc_part'].filter((x) => x !== k), titres: T({ tav }) };
}
// rejeu (20-engine) : pose l'effet sur la cuve traitée ; les titres valent pour le lot entier, donc seulement quand tout le lot est dans cette cuve
function catPoser(db, R, op, p, volLotL) {
  const e = catEffet(db, op); if (!e || !p) return false;
  if (e.plus.length || e.moins.length) {
    const c = { ...(R.concP[p.id] || {}) }; e.moins.forEach((k) => { delete c[CAT_CLES[k]]; }); e.plus.forEach((k) => { c[CAT_CLES[k]] = 1; });
    R.concP[p.id] = c; R.catOps = (R.catOps || 0) + 1;
  }
  if (Math.abs(num(volLotL) - p.vol) <= 0.5) Object.keys(e.titres).forEach((k) => { (R.titres[p.lotId] = R.titres[p.lotId] || {})[k] = { v: e.titres[k], date: op.date, opId: op.id, sousType: op.sousType }; });
  return e.plus.length > 0 || e.moins.length > 0;
}
// catégorie choisie à la saisie (réception, tirage) : clés à poser avec le vin reçu ou sur le lot de flacons
function catSaisie(R, op) { const cle = op && typeof op.categorie === 'string' ? CAT_CLES[op.categorie] : ''; if (!cle) return {}; R.catOps = (R.catOps || 0) + 1; return { [cle]: 1 }; }
// vin remis en cuve : il n'a plus de bulles à lui (nouveau tirage ou vin tranquille), le reste de son histoire est gardé
const catSansBulles = (c) => { const o = { ...(c || {}) }; ['petillant', 'cuve_close', 'gazeifie', 'gaz_petillant'].forEach((k) => { delete o[CAT_CLES[k]]; }); return o; };
// part (0 à 1) du vin d'un lot concernée par chaque clé ; lot en cuve : au prorata de ses cuves ; lot en flacons ou vidé : dernier état connu
const _catFr = new WeakMap();
function catFractions(R, lotId) {
  if (!R || !R.catOps || !lotId) return {};
  const calc = (P, id) => { const V = sum(P, (p) => p.vol); const S = P.length && V > 0 ? P.map((p) => [R.concP[p.id] || {}, p.vol / V]) : [[R.conc[id] || {}, 1]]; const o = {}; S.forEach(([c, k]) => { for (const x in c) if (x.startsWith('@cat:')) o[x] = (o[x] || 0) + c[x] * k; }); return o; };
  if (!R_FINIS.has(R)) return calc(Object.values(R.portions).filter((p) => p.lotId === lotId && p.vol > 0.005), lotId);
  let m = _catFr.get(R); if (!m) { m = { par: {}, f: {} }; Object.values(R.portions).forEach((p) => { if (p.vol > 0.005) (m.par[p.lotId] = m.par[p.lotId] || []).push(p); }); _catFr.set(R, m); }
  return m.f[lotId] || (m.f[lotId] = calc(m.par[lotId] || [], lotId));
}
/* catégorie d'un lot ou d'un lot fini à la date du rejeu : { id, mentions: [ids], part (part du vin concernée, 1 = tout), melange (autre
   catégorie présente à moins de la moitié), prouvee (une opération ou une saisie la prouve) } */
function lotCategorie(db, R, lotId) {
  const l = (R && R.lots && R.lots[lotId]) || (db.lots || []).find((x) => x && x.id === lotId) || null;
  if (!l) {
    const fi = (db.lotsFinis || []).find((x) => x && x.id === lotId); if (!fi) return { id: '', mentions: [], part: 1, melange: '', prouvee: false };
    const s = lotCategorie(db, R, fi.sourceLotId); return !fi.mise && ['vin', 'mout', ''].includes(s.id) ? { ...s, id: 'mousseux' } : s;
  }
  const F = catFractions(R, l.id); const f = (k) => F[CAT_CLES[k]] || 0; const M = CAT_MENTIONS.map((m) => m[0]).filter((k) => f(k) >= 0.5 - 1e-9);
  const C = ['liqueur', 'gazeifie', 'gaz_petillant', 'petillant', 'cuve_close']; const mix = C.filter((k) => f(k) > 0.005 && f(k) < 0.5 - 1e-9).sort((a, b) => f(b) - f(a))[0] || '';
  const r = (id, prouvee) => ({ id, mentions: M, part: prouvee && f(id) > 0 ? Math.min(1, f(id)) : 1, melange: mix && mix !== id ? mix : '', prouvee });
  if (typeof lotEstLies === 'function' && lotEstLies(l)) return r('lies', false);
  const k = C.find((x) => f(x) >= 0.5 - 1e-9); if (k) return r(k, true);
  if (l.type === 'mise_bouteille') return r(typeof estMiseIsobaro === 'function' && estMiseIsobaro((db.ops || []).find((o) => o && o.id === l.opId)) ? 'cuve_close' : 'vin', false);
  if ((R && R.tir && R.tir[l.id]) || l.type === 'cuvee_tirage') return r('mousseux', false);
  const ph = stadePhase(db, l.stade); return r(ph === 'bout' ? 'mousseux' : ph === 'mout' || ph === 'ferm' ? 'mout' : 'vin', false);
}
// type de vin des plafonds pour une catégorie PROUVÉE ('' : la règle d'avant s'applique)
function catTypeVin(db, R, lotId, couleur) {
  if (!R || !R.catOps) return ''; const c = lotCategorie(db, R, lotId); if (!c.prouvee) return '';
  return c.id === 'cuve_close' || c.id === 'gazeifie' ? 'effervescent' : couleur === 'rouge' ? 'rouge' : 'blanc_rose';
}
// catégorie qui a son propre plafond de SO₂ : 'liqueur' | 'gazeifie' | ''
const catSo2 = (db, R, lotId) => { if (!R || !R.catOps) return ''; const c = lotCategorie(db, R, lotId); return c.prouvee && ['liqueur', 'gazeifie'].includes(c.id) ? c.id : ''; };
const catUtile = (c) => !!c && (!['vin', 'mout', 'lies', ''].includes(c.id) || c.mentions.length > 0); // à montrer sur une fiche
const catTexte = (c) => (c ? [['vin', 'mout'].includes(c.id) && c.mentions.length ? '' : catCourt(c.id), ...c.mentions.map(catCourt)].filter(Boolean).join(' · ') : '');

/* ---------- titres d'un lot : dernière analyse ou dernière opération qui les change ---------- */
const CAT_TITRES_PARAMS = { sucres: ['sucres', 'sucresReducteurs'] };
// k : tav | sucres | tap | av → { v, date, source: 'analyse' | 'operation' | 'origine', sousType? } ou null ; date : jamais une valeur d'après
function lotTitre(db, R, lotId, k, date, profondeur) {
  if (!lotId) return null; const ks = CAT_TITRES_PARAMS[k] || [k]; let an = null;
  const A = (db.analyses || []).filter((a) => a && a.lotId === lotId && a.valeurs && (!date || String(a.date || '') <= date)).sort(byDate);
  ks.some((x) => { const L = A.filter((a) => hasNum(a.valeurs[x])); if (!L.length) return false; an = { v: num(L[L.length - 1].valeurs[x]), date: L[L.length - 1].date || '', source: 'analyse' }; return true; });
  const o = R && R.titres && R.titres[lotId] && R.titres[lotId][k]; if (o && (!date || o.date <= date) && (!an || o.date >= an.date)) return { v: o.v, date: o.date, source: 'operation', sousType: o.sousType };
  if (an || num(profondeur) >= 6) return an;
  // vin mis en flacons, ou même vin sous un nouveau n° (sous-lot, lot de cuve ; assemblage ou écoulage d'un vin de catégorie prouvée) : titre de ses lots d'origine, au prorata des volumes
  const l = (R && R.lots && R.lots[lotId]) || (db.lots || []).find((x) => x && x.id === lotId); if (!l) return null; const S = (l.sources || []).filter((s) => s && s.lotId && num(s.volL) > 0); if (!S.length) return null;
  const op = (db.ops || []).find((x) => x && x.id === l.opId); if (!op || !((estMise(op) && !estMiseIsobaro(op)) || (op.type === 'assemblage' && (op.sousType === 'lot_cuve' || (R && R.catOps && lotCategorie(db, R, lotId).prouvee))))) return null;
  const V = S.map((s) => { const t = lotTitre(db, R, s.lotId, k, date && date < op.date ? date : op.date, num(profondeur) + 1); if (!t) return null; const fin = R && R.sortieFerm && R.sortieFerm[s.lotId]; return k === 'sucres' && fin && t.date < fin ? null : { ...t, vol: num(s.volL) }; });
  if (V.some((x) => !x)) return null; const tot = sum(V, (x) => x.vol); return { v: Math.round(sum(V, (x) => x.v * x.vol) / tot * 100) / 100, date: V.map((x) => x.date).sort()[V.length - 1], source: 'origine' };
}
const lotTitreTexte = (db, t, unite) => (t ? (t.source === 'operation' ? `${fmt(t.v, 1)} ${unite} (${(opDef(db, t.sousType) || {}).label || t.sousType} du ${fmtDate(t.date)})` : `${fmt(t.v, 1)} ${unite} (analyse du ${fmtDate(t.date)})`) : '');

/* ---------- élevage sous voile : durée du cahier des charges (alerte, jamais un refus) ---------- */
// texte du cahier : « sans ouillage jusqu'au 15 décembre de la 6e année…, dont 60 mois au moins sous voile » → { mois, jusqu: { jour, mois, annee } }
function voileDureeTexte(t) {
  const s = norm(String(t || '')); if (!/sous voile/.test(s)) return null; const m = s.match(/(\d+)\s*mois[^;]*sous voile/); const d = s.match(/jusqu.au\s+(\d{1,2})(?:er)?\s+([a-z]+)\s+de la\s+(\d+)e?\s+annee/);
  const mo = d ? EFF_MOIS.indexOf(d[2]) + 1 : 0; return m || mo ? { mois: m ? num(m[1]) : null, jusqu: mo ? { jour: num(d[1]), mois: mo, annee: num(d[3]) } : null } : null;
}
// premier jour sous voile d'un lot ou de ses lots d'origine : première opération « Élevage sous voile » ou passage au stade « Sous voile »
function voileDepuis(db, R, lotIds) {
  const ids = new Set(); (lotIds || []).filter(Boolean).forEach((id) => { ids.add(id); ancestors(db, id).forEach((a) => ids.add(a)); }); let d = '';
  const st = stadeOrigine(db, 'sous_voile'); const v = (x) => { if (isoOK(x) && (!d || x < d)) d = x; };
  (db.ops || []).forEach((o) => { if (o && o.sousType === 'elevage_voile' && ids.has(((R.pinfo || {})[o.portionId] || {}).lotId)) v(o.date); });
  if (st) ids.forEach((id) => ((R.stadeHist || {})[id] || []).forEach((h) => { if (h.stade === st && !h.init) v(h.date); })); return d;
}
// contrôle à la mise : { depuis, mois, alertes: [{ type, msg }] } ; null si aucun lot n'est élevé sous voile
function voileControle(db, R, lotIds, date) {
  const ids = uniq((lotIds || []).filter(Boolean)); const depuis = voileDepuis(db, R, ids); if (!depuis || !isoOK(date)) return null; const mois = moisEntre(depuis, date); const alertes = [];
  const vus = new Set(); ids.forEach((id) => { const lot = (R.lots || {})[id] || lotById(db, id) || {}; lotAppellations(db, R, id).filter((a) => a.appId && !vus.has(a.appId)).forEach((a) => {
    vus.add(a.appId); const cdc = cdcDeListe(db, a.appId); if (!cdc) return; const D = cdcBlocs(cdc, { couleur: lot.couleur || '' }).map((b) => voileDureeTexte(b.el)).filter(Boolean)[0]; if (!D) return; const an = effRecolteLot(db, R, id);
    const lim = D.jusqu && an ? `${an + D.jusqu.annee}-${String(D.jusqu.mois).padStart(2, '0')}-${String(D.jusqu.jour).padStart(2, '0')}` : '';
    if (D.mois && mois < D.mois) alertes.push({ type: 'duree', appellation: a.label, msg: `${fmt(mois)} mois sous voile : le cahier des charges « ${a.label} » en demande au moins ${fmt(D.mois)}.` });
    if (lim && date < lim) alertes.push({ type: 'date', appellation: a.label, msg: `Le cahier des charges « ${a.label} » demande un élevage sans ouillage jusqu’au ${fmtDate(lim)} (récolte ${an}).` });
  }); });
  return { depuis, mois, alertes };
}

/* ---------- alertes à la saisie (jamais un refus) ---------- */
const CAT_EDULC_RE = /mo[uû]t|\bmcr\b|\bmc\b/i;
// f : état du formulaire ; R : état à la date de la saisie (opération corrigée exclue) → [{ type, msg }]
function catAlertes(db, R, type, f) {
  const out = []; const add = (t, msg) => out.push({ type: t, msg }); const st = (f && f.sousType) || ''; const V = (id) => { const v = ((f && f.champs) || {})[id]; return hasNum(v) ? num(v) : null; };
  const p = f && f.portionId ? (R.portions || {})[f.portionId] : null; const lot = p ? R.lots[p.lotId] : null;
  if (st === 'ouillage' && f.destId && contParts(R, f.destId).some((x) => x.vol > 0.005 && ((R.concP[x.portionId] || {})[CAT_CLES.voile] > 0.5)) && suiviSansOuillage(db, R).has(f.destId)) add('voile', `${contName(db, f.destId)} est élevé sous voile : on ne l’ouille pas. Un ouillage mettrait fin à l’élevage sous voile.`);
  // l'opération change la catégorie : tout le lot doit la recevoir
  const effet = catEffet(db, { sousType: st, champs: [] });
  if (p && effet && effet.plus.length && st !== 'elevage_voile') { const autres = Object.values(R.portions).filter((x) => x.lotId === p.lotId && x.id !== p.id && x.vol > 0.5);
    if (autres.length) add('partiel', `Le lot ${lot ? lot.code : ''} est aussi dans ${autres.slice(0, 3).map((x) => contName(db, x.contenantId)).join(', ')}${autres.length > 3 ? '…' : ''} : cette opération ne change que cette cuve. Donnez-lui d’abord son propre n° de lot (transfert, « Créer un sous-lot »), sinon les deux vins restent confondus dans vos registres.`); }
  if (st === 'desalcoolisation' && p) {
    const av = V('otavav'); const ap = V('otavap'); const av0 = av !== null ? av : (lotTitre(db, R, p.lotId, 'tav', f.date) || {}).v;
    if (ap === null) add('tav', 'Indiquez le TAV après : il décide de la catégorie du vin (désalcoolisé, partiellement désalcoolisé, ou vin).');
    if (!(sum(f.pertes || [], (x) => num(x.volL)) > 0)) add('volume', 'Indiquez le volume retiré (« Alcool retiré ») : sans lui, le volume de la cuve ne change pas.');
    if (ap !== null && hasNum(av0) && ap >= num(av0)) add('tav', 'Le TAV après doit être plus petit que le TAV avant.');
    else if (ap !== null && ap >= catTavMin(db) && hasNum(av0) && num(av0) - ap > num(av0) * CAT_DESALC_BAISSE_MAX / 100 + 1e-9) add('baisse', `Le TAV baisse de ${fmt((num(av0) - ap) / num(av0) * 100, 0)} % : une correction de la teneur en alcool ne peut pas dépasser ${CAT_DESALC_BAISSE_MAX} % (règlement (UE) 2019/934, appendice 8).`);
    if ((R.opsByLot[p.lotId] ? [...R.opsByLot[p.lotId]] : []).some((id) => { const o = (db.ops || []).find((x) => x && x.id === id); return o && (o.sousType === 'enrichissement' || o.sousType === 'concentration_mout'); })) add('enrichi', 'Ce lot a été enrichi : l’alcool d’un vin enrichi ne peut pas être corrigé (règlement (UE) 2019/934, appendice 8).');
  }
  if (st === 'concentration_mout' && p) { if (V('otapap') === null) add('tap', 'Indiquez le TAV en puissance après : c’est la richesse du moût concentré.'); if (!(sum(f.pertes || [], (x) => num(x.volL)) > 0)) add('volume', 'Indiquez le volume d’eau retirée : sans lui, le volume de la cuve ne change pas.'); }
  if (st === 'reduction_av' && p && V('oavap') === null) add('av', 'Indiquez l’acidité volatile après : elle sera reprise sur la fiche du lot.');
  if (st === 'gazeification' && p) { if (!String(((f && f.champs) || {}).oproduitgaz || '')) add('produit', 'Choisissez le produit obtenu : pétillant gazéifié ou mousseux gazéifié.');
    if (!/^Vin p[ée]tillant/.test(String(((f && f.champs) || {}).oproduitgaz || '')) && lotAppellations(db, R, p.lotId).some((a) => a.appId)) add('appellation', 'Un vin mousseux gazéifié ne peut pas venir d’un vin à appellation ou à indication géographique (règlement (UE) n° 1308/2013, annexe VII).'); }
  if (st === 'edulcoration' && p) {
    const av = V('osucresav'); const ap = V('osucresap'); const k = mutageSucresTap(db); const noms = (f.lignes || []).map((l) => ((db.produits || []).find((x) => x && x.id === l.produitId) || {}).nom || '').filter(Boolean);
    if (ap === null) add('sucres', 'Indiquez les sucres après : ils décident du plafond de SO₂ et de l’étiquetage.'); if (av !== null && ap !== null && (ap - av) / k > CAT_EDULC_TAV_MAX + 1e-9) add('tav', `L’édulcoration augmente le TAV total de ${fmt((ap - av) / k, 1)} % vol : ${CAT_EDULC_TAV_MAX} % vol au plus (règlement (UE) 2019/934, annexe I, partie D).`);
    if (noms.some((n) => !CAT_EDULC_RE.test(n))) add('produit', 'Un vin ne s’édulcore qu’avec du moût de raisins, du moût concentré ou du moût concentré rectifié (règlement (UE) 2019/934, annexe I, partie D).');
  }
  // lots de catégories différentes réunis
  if (type === 'assemblage') { const C = uniq((f.sources || []).map((s) => (R.portions[s.portionId] || {}).lotId).filter(Boolean)).map((id) => lotCategorie(db, R, id)); const pr = uniq(C.map((c) => c.id).filter((id) => id !== 'mout')); if (C.some((c) => c.prouvee) && pr.length > 1) add('melange', `Vins de catégories différentes réunis (${pr.map(catCourt).join(', ')}) : le lot obtenu prend la catégorie qui fait au moins la moitié du volume. À vérifier avant l’étiquetage.`); }
  return out;
}

/* ---------- cuve close : la part mise en cuve close reçoit son propre n° de lot (audit L6c-04) ---------- */
// autres cuves du lot (null si tout le lot est dans la cuve choisie)
function catSousLotAutres(R, portionId) { const p = (R.portions || {})[portionId]; if (!p) return null; const A = Object.values(R.portions).filter((x) => x.lotId === p.lotId && x.id !== p.id && x.vol > 0.5); return A.length ? A : null; }
// n° proposé : règle « Lots de cuve » de la codification, sinon LCaa-nn
function catSousLotCode(db, R, portionId, date) {
  const p = (R.portions || {})[portionId]; if (!p) return { code: '' };
  if (codifActif(db, 'cuve', date)) { try { const l = R.lots[p.lotId] || {}; const ctx = { date, choix: codifChoixHerites(db, 'cuve', date, l.codif), exclure: [], reserves: [], ...codifCtxSources(db, R, [{ lotId: p.lotId, volL: p.vol }]), contenantId: p.contenantId, parent: codifParent(l), parentCtx: codifCtxLot(db, R, p.lotId) }; const g = codifGenerer(db, 'cuve', ctx); if (g && g.ok && g.code) return { code: g.code, codif: codifTrace(g, g.code, ctx.choix) }; } catch (e) { /* règle illisible : n° d'Œnotrack */ } }
  return { code: cuveAutoCodeDefaut(db, date) };
}
/* sous-lot créé juste avant l'opération : assemblage interne « lot_cuve » de tout le contenu de la cuve dans la même cuve (une version
   antérieure rejoue les mêmes volumes) ; le lot garde stade, couleur, millésime, fraction et labels visés → okr({ op, portionId, lotId }) */
function catSousLotCreer(db, R0, s, pour) {
  const p = R0.portions[s.portionId]; const l = p && R0.lots[p.lotId]; if (!l) return fail('Cuve introuvable à cette date.', { champ: 'portionId' });
  const prop = catSousLotCode(db, R0, s.portionId, s.date); const code = String(s.sousLotCode || '').trim() || prop.code;
  if (codePrisEtape(db, 'cuve', code, [])) return fail(`Le n° de lot « ${code} » existe déjà.`, { champ: 'sousLotCode' });
  const r = opSave(db, { type: 'assemblage', sousType: 'lot_cuve', date: s.date, heure: s.heure || '', sources: [{ portionId: p.id, lotId: p.lotId, volL: Math.round(p.vol * 100) / 100 }], destId: p.contenantId, pertes: [], lignes: [], stade: l.stade, couleur: l.couleur,
    lotSpec: { code, designation: l.designation || code, millesime: l.millesime || '', type: 'assemblage', ...(prop.codif && prop.code === code ? { codif: prop.codif } : {}), ...(l.fractionId ? { fractionId: l.fractionId } : {}) }, sousLotPour: pour, operateurs: Array.isArray(s.operateurs) ? s.operateurs : [], notes: '' });
  if (!r.ok) return r; const lo = lotById(db, r.op.lotId); if (lo && Array.isArray(l.labelsVises) && l.labelsVises.length) lo.labelsVises = l.labelsVises.slice();
  return okr({ op: r.op, portionId: r.op.outPortionId, lotId: r.op.lotId });
}
// suppression d'une opération et de ce qu'elle a créé juste avant elle : jaugeage lié (mutage, écoulage), sous-lot d'une cuve close
function opAvecLieesSupprimer(db, id, opts) {
  const op = (db.ops || []).find((o) => o && o.id === id); if (!op) return fail('Opération introuvable.'); const sl = op.sousLotId ? (db.ops || []).find((o) => o && o.id === op.sousLotId) : null;
  const r = op.recalageId ? rougeOpSupprimer(db, id, opts) : opDelete(db, id, opts); if (!r.ok || !sl) return r;
  // le sous-lot repris par une autre opération (relevé, mise) reste : le vin garde son n°
  return dependentsOf(db, sl).length ? r : opDelete(db, sl.id, opts);
}
