/* ============ PLANS DES BÂTIMENTS ET LIEUX : LA SUITE (0.197.0-alpha.1) ============
   Restes des 0.162, 0.164 et 0.166 : matériel et contenants posés sur les plans des bâtiments (comme les éléments à nettoyer : repère ou
   contour), numéro fixe choisi à la main, icône d'un élément, dessin d'un bâtiment repris comme fond de la cuverie (une copie, jamais un
   lien : le plan de cuverie reste indépendant), lieux d'emploi devinés d'après la fiche technique d'un produit.
   Données : plansLieux[].formes[].cle = 'equip:<matériel>' | 'cont:<contenant>' (en plus des lieux et éléments), .numero (1 à 999, le même
   pour toutes les places d'un élément), .icone (code du dessin). Une version antérieure garde ces dessins et les montre « lieu supprimé ». */
const PLAN_NUMERO_MAX = 999;
const planPoseCle = (cle) => /^(equip|cont):./.test(String(cle || ''));
const planPoseType = (cle) => (String(cle).startsWith('equip:') ? 'equip' : String(cle).startsWith('cont:') ? 'cont' : '');
const planPoseId = (cle) => String(cle || '').replace(/^(equip|cont):/, '');
// matériel ou contenant d'un dessin ; null = supprimé depuis
function planPoseDe(db, cle) {
  const t = planPoseType(cle); const id = planPoseId(cle); if (!t) return null;
  if (t === 'equip') { const e = ((db.lists || {}).equipements || []).find((x) => x && x.id === id); return e ? { cle, type: t, nom: equipLibelle(e), zone: '' } : null; }
  const c = (db.contenants || []).find((x) => x && x.id === id); return c ? { cle, type: t, nom: compEst(c) ? compLibelle(db, c) : c.nom || '', zone: '' } : null;
}
// matériel en service (du site, ou sans site) et contenants du site, qu'on peut poser sur ses plans
function planPosesChoix(db, siteId) {
  const E = ((db.lists || {}).equipements || []).filter((e) => e && equipActif(e) && (!e.siteId || e.siteId === siteId)).map((e) => planPoseDe(db, `equip:${e.id}`));
  const C = (db.contenants || []).filter((c) => c && c.siteId === siteId && c.statut !== 'archive' && !compEst(c)).map((c) => planPoseDe(db, `cont:${c.id}`));
  return [...E, ...C].filter(Boolean).sort((a, b) => (a.type === b.type ? frCompareNum(a.nom, b.nom) : a.type === 'equip' ? -1 : 1));
}
// ---------- numéros fixes et icônes ----------
// dessins proposés pour un élément (codes des icônes d'Œnotrack) ; vide = le numéro seul
const PLAN_ICONES = [[57345, 'Cuve'], [57346, 'Pressoir'], [57347, 'Cave'], [128738, 'Fût'], [127870, 'Flacons'], [9881, 'Machine'], [128295, 'Outil'], [128736, 'Atelier'], [9889, 'Électricité'], [10052, 'Froid'], [9832, 'Chaud'], [127777, 'Température'],
  [129533, 'Éponge'], [129529, 'Balai'], [128465, 'Poubelle'], [129514, 'Laboratoire'], [128682, 'Porte'], [129695, 'Fenêtre'], [128666, 'Quai'], [128230, 'Cartons'], [127991, 'Étiquetage'], [128737, 'Sécurité']];
const planIcone = (f) => { const c = Number(f && f.icone); return PLAN_ICONES.some((x) => x[0] === c) ? c : 0; };
const planNumeroFixe = (f) => { const n = Number(f && f.numero); return Number.isInteger(n) && n >= 1 && n <= PLAN_NUMERO_MAX ? n : 0; };
// { cle: numéro } : les numéros fixes d'abord, les autres éléments prennent les suivants encore libres, dans l'ordre des dessins
function planNumerosCalc(E) {
  const N = {}; const pris = new Set(); E.forEach((f) => { const n = planNumeroFixe(f); if (n && !N[f.cle] && !pris.has(n)) { N[f.cle] = n; pris.add(n); } });
  let k = 0; E.forEach((f) => { if (N[f.cle]) return; do k += 1; while (pris.has(k)); N[f.cle] = k; pris.add(k); }); return N;
}
// icône d'un élément sur un plan : celle d'un de ses dessins
const planIcones = (db, p) => { const I = {}; planCouches(db, p).elements.forEach((f) => { if (!I[f.cle] && planIcone(f)) I[f.cle] = planIcone(f); }); return I; };
// numéro ('' = automatique) et icône (0 = aucune) d'un élément : écrits sur toutes ses places
function planElementReglages(db, planId, cle, s, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); const E = planCouches(db, p).elements; if (!E.some((f) => f.cle === cle)) return fail('Ce dessin n’existe plus sur le plan.');
  const t = String(s.numero == null ? '' : s.numero).trim(); let n = 0;
  if (s.numero !== undefined && t) {
    n = /^\d+$/.test(t) ? Number(t) : 0; if (n < 1 || n > PLAN_NUMERO_MAX) return fail(`Numéro : un entier de 1 à ${PLAN_NUMERO_MAX}, ou rien pour un numéro automatique.`, { champ: 'numero' });
    const autre = E.find((f) => f.cle !== cle && planNumeroFixe(f) === n); if (autre) return fail(`Le numéro ${n} est déjà donné à « ${(lieuDeCle(db, autre.cle) || {}).nom || '?'} » sur ce plan.`, { champ: 'numero' });
  }
  const ic = planIcone({ icone: s.icone });
  p.formes = p.formes.map((f) => { if (!f || f.cle !== cle) return f; const y = { ...f }; if (s.numero !== undefined) { if (n) y.numero = n; else delete y.numero; } if (s.icone !== undefined) { if (ic) y.icone = ic; else delete y.icone; } return y; });
  planLieuxTouche(p, uid, maintenant); return okr({ numero: n, icone: ic });
}
// ---------- dessin d'un bâtiment repris comme fond de la cuverie ----------
/* copie des murs, ouvertures, textes et échelle (et de l'image, déjà copiée : s.image = { docId, docNetId }) ; le fond actuel est remplacé.
   Aucun lien : modifier l'un ne change jamais l'autre ; les cuves et les zones ne bougent pas. */
function planCuverieDepuisLieux(db, siteId, planId, s, uid, maintenant) {
  const o = planLieuxDe(db, planId); if (!o) return fail('Choisissez le plan à reprendre.', { champ: 'plan' }); const img = s && s.image && s.image.docId;
  if (!planTrace(o) && !img) return fail('Ce plan n’a ni murs, ni portes, ni textes à reprendre : dessinez-les d’abord, ou reprenez aussi son image.', { champ: 'plan' });
  const p0 = planCuverieDe(db, siteId); const docs = p0 ? [p0.docId, p0.docNetId].filter(Boolean) : [];
  const r = planCuverieSave(db, siteId, { ratio: planRatio(o), docId: img ? s.image.docId : '', docNetId: img ? s.image.docNetId || '' : '', visible: true }, uid, maintenant); if (!r.ok) return r;
  const p = planCuverieDe(db, siteId); const M = {}; const neuf = (x) => { const y = JSON.parse(JSON.stringify(x)); y.id = nid(db, 'tr'); M[x.id] = y.id; return y; };
  ['murs', 'ouvertures', 'reperes'].forEach((k) => { const L = planListe(o, k); if (L.length) p[k] = L.map(neuf); else delete p[k]; }); (p.ouvertures || []).forEach((x) => { if (x.mur && M[x.mur]) x.mur = M[x.mur]; });
  if (o.echelle) p.echelle = JSON.parse(JSON.stringify(o.echelle)); else delete p.echelle;
  if (img && planTrace(p)) p.fondVue = 'leger';
  if (docs.length) db.docs = (db.docs || []).filter((d) => !d || !docs.includes(d.id));
  return okr({ id: p.id, docs, murs: planListe(p, 'murs').length });
}
// ---------- lieux d'emploi devinés d'après une fiche technique ----------
// mots d'une FT → zones de nettoyage ; seulement une proposition, jamais cochée d'office (un lieu coché limite les propositions du produit)
const FP_LIEUX_MOTS = [
  ['pressoir', /\bpressoirs?\b|\begrappoirs?\b|\bconquets?\b|\btables? de tri\b/], ['cuverie', /\bcuves?\b|\bcuverie\b|\bfuts?\b|\bbarriques?\b|\btonneaux?\b|\bcirculation en circuit ferme\b/], ['tirage', /\btireuses?\b|\bsoutireuses?\b|\bchaines? d.embouteillage\b|\bgroupes? d.embouteillage\b/],
  ['habillage', /\betiqueteuses?\b|\bconvoyeurs?\b/], ['locaux', /\bbureaux?\b|\bsalles? de reunion\b|\brefectoires?\b|\blocaux sociaux\b|\bvitres?\b|\bmobilier\b/], ['sanitaires', /\bsanitaires?\b|\bw\.?c\.?\b|\btoilettes?\b|\bvestiaires?\b|\blavabos?\b|\bdouches?\b|\burinoirs?\b/],
  ['exterieurs', /\bterrasses?\b|\bfacades?\b|\bparkings?\b|\bquais? de chargement\b/], ['dechets', /\bpoubelles?\b|\bconteneurs? a dechets\b|\bbacs? a ordures\b/],
];
function fpLieuxDevines(texte) {
  const F = plier(String(texte || '')).replace(/\bne (?:pas|jamais) (?:utiliser|employer|appliquer)[^.\n]*/g, ' '); return FP_LIEUX_MOTS.filter(([z, re]) => hygLieuConnu(z) && re.test(F)).map((x) => x[0]);
}
