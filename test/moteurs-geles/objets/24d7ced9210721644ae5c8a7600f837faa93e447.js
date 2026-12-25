/* ============ PLANS DES BÂTIMENTS ET LIEUX : LES RESTES (0.182.0-alpha.1) ============
   Plan copié vers un autre niveau (murs, ouvertures, symboles, échelle ; lieux et image au choix), couleur d'un plan selon l'état du nettoyage
   (tâches du plan de nettoyage du jour, jamais gardées), étiquettes QR des lieux : le QR ouvre la fiche du lieu (ce qui est à nettoyer, derniers
   passages, saisie sur place). Rien de nouveau dans la base. Interface : 68be-plans-lieux-restes.jsx. */
/* ---------- plan copié vers un autre niveau ---------- */
// s : { nom, siteId?, lieux? (dessins des lieux et éléments), image? (= { docId, docNetId? } déjà copiée) } ; les identifiants sont neufs
function planLieuxCopier(db, id, s, uid, maintenant) {
  const p = planLieuxDe(db, id); if (!p) return fail('Plan introuvable.');
  const siteId = (s && s.siteId) || p.siteId; const r = planLieuxSave(db, { nom: s && s.nom, siteId, ratio: planRatio(p), ...(s && s.image ? s.image : {}) }, null, uid, maintenant); if (!r.ok) return r;
  const n = planLieuxDe(db, r.id); const M = {}; const neuf = (x, pre) => { const y = JSON.parse(JSON.stringify(x)); y.id = nid(db, pre); M[x.id] = y.id; return y; };
  ['murs', 'ouvertures', 'reperes'].forEach((k) => { const L = planListe(p, k); if (L.length) n[k] = L.map((x) => neuf(x, 'tr')); });
  (n.ouvertures || []).forEach((o) => { if (o.mur && M[o.mur]) o.mur = M[o.mur]; });
  if (p.echelle) n.echelle = p.echelle;
  if (s && s.lieux) n.formes = planListe(p, 'formes').filter((f) => siteId === p.siteId || (lieuEstElement(db, f.cle) && planElementsChoix(db, siteId).some((x) => x.cle === f.cle))).map((f) => neuf(f, 'fl'));
  return okr({ id: n.id, n: (n.formes || []).length });
}
/* ---------- éléments posés d'un coup ---------- */
// éléments pas encore posés dont un des lieux est dessiné : un repère numéroté dans chacun de ces lieux
function planElementsAPoser(db, plan) {
  const C = planCouches(db, plan); const D = new Set(C.lieux.map((f) => f.cle)); const P = new Set(C.elements.map((f) => f.cle));
  return planElementsANettoyer(db, plan.siteId).filter((x) => !P.has(x.cle)).map((x) => ({ ...x, lieux: elemCles(db, locauxDe(db).find((l) => l && `local:${l.id}` === x.cle)).filter((k) => D.has(k)) })).filter((x) => x.lieux.length);
}
function planElementsPoser(db, planId, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); const L = planElementsAPoser(db, p); if (!L.length) return fail('Aucun élément à poser : reliez d’abord vos éléments à un lieu dessiné sur ce plan.'); let n = 0; const av = p.formes; p.formes = [...(p.formes || [])];
  for (const x of L) for (const k of x.lieux) {
    const f = planCouches(db, planLieuxDe(db, planId)).lieux.find((y) => y.cle === k); const G = planFormePts(f); const c = planFormeCentre(f); const E = planCouches(db, planLieuxDe(db, planId)).elements.map(planFormeCentre); const pas = PLAN_REPERE_COTE * 1.4; let z = c;
    // place libre la plus proche du milieu du lieu
    ch: for (let i = 0; i < 7; i += 1) for (let a = 0; a < (i ? i * 8 : 1); a += 1) { const t = (2 * Math.PI * a) / (i * 8 || 1); const q = [c[0] + Math.cos(t) * i * pas, c[1] + Math.sin(t) * i * pas * planRatio(p)]; if (planDedans(G, q) && !E.some((y) => planDist(p, y, q) < pas * 0.9)) { z = q; break ch; } }
    const r = planFormeSave(db, planId, { cle: x.cle, mode: 'repere', ...planElementCadre(p, z, 'repere') }, uid, maintenant); if (!r.ok) { planLieuxDe(db, planId).formes = av; return r; } n += 1;
  }
  return okr({ n, elements: L.length });
}
/* ---------- état du nettoyage d'un lieu ---------- */
const PLAN_NET_ETATS = [
  { id: 'nonconforme', label: 'Non conforme', couleur: '#B3372F' }, { id: 'retard', label: 'En retard', couleur: '#C07A2C' }, { id: 'afaire', label: 'À faire', couleur: '#D9B23C' },
  { id: 'ajour', label: 'À jour', couleur: '#3E8E4E' }, { id: 'sans', label: 'Rien de prévu au plan', couleur: '#9AA39B' },
];
// cibles du plan de nettoyage contenues dans un lieu : ['local:…', 'contenant:…']
function lieuNetCibles(db, cle) {
  const K = new Set(); const L = locauxDe(db).filter((l) => l && localActif(l)); const pose = (l) => { if (!l) return; K.add(`local:${l.id}`); L.filter((x) => x.elementDe === l.id).forEach((x) => K.add(`local:${x.id}`)); };
  const [t, a, b] = String(cle || '').split(':');
  if (planPoseCle(cle)) return [`${t === 'equip' ? 'equipement' : 'contenant'}:${planPoseId(cle)}`]; // 0.197.0-alpha.1
  if (lieuEstElement(db, cle)) { pose(L.find((l) => l.id === a)); return [...K]; }
  // un élément suivi endroit par endroit ne compte que pour cet endroit
  elemDuLieu(db, cle).forEach((l) => { const S = L.filter((x) => x.elementDe === l.id); if (S.length) S.filter((x) => x.lieuCle === cle).forEach((x) => K.add(`local:${x.id}`)); else if (localActif(l)) K.add(`local:${l.id}`); });
  if (t === 'local') pose(L.find((l) => l.id === a)); else pose(hygPlaceLocal(db, cle));
  if (t === 'zone') (db.contenants || []).filter((c) => c && c.statut !== 'archive' && c.siteId === a && contZoneId(db, c) === b).forEach((c) => K.add(`contenant:${c.id}`));
  return [...K];
}
// tâches du jour et cibles suivies, une fois par base et par jour
const _netIdx = new WeakMap();
function planNetIndex(db, jour) {
  const t = jour || todayISO(); const c = _netIdx.get(db); if (c && c.t === t) return c.x;
  const T = {}; const S = new Set(); if (planHygieneActif(db)) {
    planTachesMemo(db, t).forEach((x) => { if (x.cible && x.origine !== 'maintenance') { const k = `${x.cible.type}:${x.cible.id}`; (T[k] = T[k] || []).push(x); } });
    planNettoyage(db).filter((e) => e && e.actif !== false && planAlertesActives(e)).forEach((e) => hygCibles(db, e.cible).forEach((y) => S.add(`${y.type}:${y.id}`)));
  }
  const x = { T, S }; _netIdx.set(db, { t, x }); return x;
}
// { etat, taches } d'un lieu ; « à jour » = une ligne du plan de nettoyage le suit et rien n'est dû
function lieuNettoyage(db, cle, jour) {
  const I = planNetIndex(db, jour); const K = lieuNetCibles(db, cle); const L = K.flatMap((k) => I.T[k] || []).sort((a, b) => HYG_ORDRE[a.etat] - HYG_ORDRE[b.etat]);
  return { etat: L.length ? L[0].etat : K.some((k) => I.S.has(k)) ? 'ajour' : 'sans', taches: L, cibles: K };
}
const planNetCouleur = (etat) => (PLAN_NET_ETATS.find((x) => x.id === etat) || PLAN_NET_ETATS[4]).couleur;
// par dessin : { cle: { etat, n } } et légende comptée (un lieu dessiné en plusieurs parties compte une fois)
function planNettoyageEtats(db, plan, jour) {
  const par = {}; planListe(plan, 'formes').forEach((f) => { if (!par[f.cle] && lieuDeCle(db, f.cle)) { const x = lieuNettoyage(db, f.cle, jour); par[f.cle] = { etat: x.etat, n: x.taches.length }; } });
  return { par, classes: PLAN_NET_ETATS.map((e) => ({ ...e, n: Object.values(par).filter((x) => x.etat === e.id).length })).filter((e) => e.n) };
}
// feuille imprimée : lieux (nom, usage, type de zone, surface, nettoyage) puis éléments numérotés
function planLieuxTableau(db, plan, jour) {
  const C = planCouches(db, plan); const E = planNettoyageEtats(db, plan, jour); const N = planNumeros(db, plan); const net = (cle) => (PLAN_NET_ETATS.find((x) => x.id === (E.par[cle] || {}).etat) || PLAN_NET_ETATS[4]).label; const vus = new Set(); const lieux = [];
  const T = [...C.lieux, ...C.zones]; T.forEach((f) => { const l = lieuDeCle(db, f.cle); if (!l || vus.has(f.cle)) return; vus.add(f.cle); const F = T.filter((x) => x.cle === f.cle); const a = F.map((x) => planAireM2(plan, x)); lieux.push({ cle: f.cle, nom: l.nom, usage: planLieuTypeNom(db, l), zone: l.zone ? hygLieuNom(l.zone) : '', aire: a.every((x) => x > 0) ? sum(a, (x) => x) : null, parties: F.length, net: net(f.cle) }); });
  const elements = Object.keys(N).map((cle) => { const l = locauxDe(db).find((x) => x && `local:${x.id}` === cle); return { n: N[cle], cle, type: planPoseType(cle), nom: l ? l.label : (lieuDeCle(db, cle) || {}).nom || '', ou: l ? elemEndroits(db, l).map((y) => elemLieuNom(db, y)).join(', ') : '', net: net(cle) }; }).sort((a, b) => a.n - b.n);
  return { lieux: lieux.sort((a, b) => frCompareNum(a.nom, b.nom)), elements };
}
/* ---------- étiquettes QR des lieux ---------- */
const QR_LIEU_PREFIXE = 'OENOTRACK:LIEU:'; const LIEU_CLE_RE = /^(site|zone|emp|local):[\w.:-]{1,160}$/;
const lienLieu = (base, cle) => `${String(base || '').trim().replace(/#.*$/, '')}#lieu=${encodeURIComponent(cle)}`;
const lienLieuLire = (hash) => { const m = /(?:^|&)lieu=([^&]+)/.exec(String(hash || '').replace(/^#/, '')); if (!m) return null; try { const c = decodeURIComponent(m[1]); return LIEU_CLE_RE.test(c) ? c : null; } catch (e) { return null; } };
const qrTexteLieu = (db, cle, baseDefaut) => { const q = qrReglages(db); const base = q.base || baseDefaut || ''; return q.mode === 'lien' && qrBaseValide(base) ? lienLieu(base, cle) : `${QR_LIEU_PREFIXE}${cle}`; };
const lieuQrLire = (texte) => { const s = String(texte || '').trim(); if (s.toUpperCase().startsWith(QR_LIEU_PREFIXE)) { const c = s.slice(QR_LIEU_PREFIXE.length).trim(); return LIEU_CLE_RE.test(c) ? c : null; } try { return lienLieuLire(new URL(s).hash); } catch (e) { return null; } };
// fiche d'un lieu, site compris ; null = supprimé depuis
function lieuInfos(db, cle) {
  const [t, a, b] = String(cle || '').split(':'); const site = (id) => ((db.sites || []).find((s) => s && s.id === id) || {}).nom || '';
  if (t === 'site') { const s = (db.sites || []).find((x) => x && x.id === a); return s ? { cle, type: 'site', nom: s.nom || '', site: '', zone: hygPlaceRegle(db, cle) } : null; }
  const l = lieuDeCle(db, cle); if (!l || l.type === 'nett') return null;
  const loc = t === 'local' ? locauxDe(db).find((x) => x && x.id === a) : null; const S = t === 'zone' ? [a] : t === 'emp' ? [(emplacementDe(db, a) || {}).siteId] : loc ? elemSites(db, loc) : [];
  return { cle, type: l.type, nom: l.nom, site: S.map(site).filter(Boolean).join(', '), zone: l.zone || '', ...(b ? { zoneId: b } : {}) };
}
// lieux qu'on peut étiqueter : le site, ses zones, emplacements, pièces et éléments
function lieuxEtiquetables(db, siteId) {
  const s = (db.sites || []).find((x) => x && x.id === siteId); if (!s) return []; return [{ cle: `site:${s.id}`, type: 'site', nom: s.nom || '' }, ...lieuxDessinables(db, siteId)].map((x) => ({ ...x, usage: planLieuTypeNom(db, x), piece: x.type === 'local' && !lieuEstElement(db, x.cle) }));
}
// ce qu'on peut nettoyer dans un lieu et les derniers passages notés
function lieuFiche(db, cle, jour) {
  const i = lieuInfos(db, cle); if (!i) return null; const x = lieuNettoyage(db, cle, jour); const nom = (k) => { const [t, id] = k.split(':'); return t === 'local' ? (locauxDe(db).find((l) => l && l.id === id) || {}).label || '' : nomContenant(db, id); };
  const cibles = x.cibles.map((k) => { const j = k.indexOf(':'); const T = planNetIndex(db, jour).T[k] || []; return { cle: k, type: k.slice(0, j), id: k.slice(j + 1), nom: nom(k), etat: T.length ? T[0].etat : '', taches: T }; }).sort((a, b) => (a.etat ? HYG_ORDRE[a.etat] : 9) - (b.etat ? HYG_ORDRE[b.etat] : 9) || frCompareNum(a.nom, b.nom));
  const passages = (db.hygiene || []).filter((h) => h && x.cibles.some((k) => { const j = k.indexOf(':'); return hygVise(h, k.slice(0, j), k.slice(j + 1)); })).sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 8);
  return { ...i, etat: x.etat, taches: x.taches, cibles, passages };
}
