/* ============ DESSIN DES PLANS (0.164.0-alpha.1) — murs, ouvertures, pièces de forme libre, échelle, repères ============
   Demandes de l'exploitation du 23/12/2026 : « utiliser l'IA afin qu'elle retravaille un plan au propre lors de son importation (et pouvoir
   modifier grâce à un outil intégré) ; faire de même pour le plan de cuverie, qui est séparé ». Choix validés : au moment de l'import, image
   nettoyée sur l'appareil (sans IA) ou plan redessiné par l'IA en tracé modifiable ; outil avec murs, portes, fenêtres, pièces de forme
   libre, échelle et mesures, textes et repères ; pour la cuverie : murs, zones et cuves proposés, à cocher.
   Un plan = élément de db.plansLieux (bâtiments, 16cq) ou de db.plansCuverie (fond du plan de cuverie, 16ct). Données ajoutées, toutes en parts
   de 0 à 1 du plan (x de la largeur, y de la hauteur) :
     murs [{ id, x1, y1, x2, y2, t: 'mur' | 'cloison' }] ; ouvertures [{ id, t: porte | double | coulissante | fenetre | passage, mur, pos (0 à 1 le
     long du mur), l (largeur, part de la largeur du plan), x, y, a (place et angle, recalculés avec le mur), s (sens 0 à 3) }] ;
     reperes [{ id, t (PLAN_REPERES), x, y, a, k (taille), texte }] ; formes[].pts = [[x, y]…] (contour libre ; x, y, w, h = son cadre, lu par
     les versions antérieures) ; echelle = largeur réelle du plan en mètres ; docId = image d'origine, docNetId = image nettoyée,
     fond: 'net' | 'origine', fondVue: 'plein' | 'leger' | 'masque'. */
const PLAN_MURS_MAX = 1500; const PLAN_OUVERTURES_MAX = 600; const PLAN_REPERES_MAX = 400; const PLAN_PTS_MAX = 60; const PLAN_TOL = 0.012;
const PLAN_MUR_TYPES = { mur: 'Mur', cloison: 'Cloison' };
const PLAN_OUVERTURE_TYPES = { porte: 'Porte', double: 'Porte double', coulissante: 'Porte coulissante', fenetre: 'Fenêtre', passage: 'Passage' };
const PLAN_OUVERTURE_LARGEUR = { porte: 0.9, double: 1.8, coulissante: 3, fenetre: 1.2, passage: 1 };
const PLAN_REPERES = { texte: 'Texte', fleche: 'Flèche', escalier: 'Escalier', evacuation: 'Évacuation des eaux', eau: 'Point d’eau', elec: 'Tableau électrique', extincteur: 'Extincteur', issue: 'Issue de secours', poteau: 'Poteau' };
const PLAN_COLLS = { murs: PLAN_MURS_MAX, ouvertures: PLAN_OUVERTURES_MAX, reperes: PLAN_REPERES_MAX };
const PLAN_FOND_VUES = { plein: 'Visible', leger: 'Léger', masque: 'Masqué' };
const planDe = (db, id) => planLieuxDe(db, id) || (Array.isArray(db && db.plansCuverie) ? db.plansCuverie : []).find((p) => p && p.id === id) || null;
const planRatio = (p) => (p && p.ratio > 0 ? p.ratio : PLAN_RATIO_DEFAUT);
const planListe = (p, k) => (Array.isArray(p && p[k]) ? p[k] : []).filter((x) => x && x.id);
const plan01 = (v) => Math.round(Math.min(1, Math.max(0, Number(v) || 0)) * 100000) / 100000;
// distances dans l'unité « largeur du plan » (les hauteurs sont ramenées à la même unité)
const planDist = (p, a, b) => Math.hypot(b[0] - a[0], (b[1] - a[1]) / planRatio(p));
const planAngle = (p, a, b) => Math.atan2((b[1] - a[1]) / planRatio(p), b[0] - a[0]) * 180 / Math.PI;
const planMetres = (p, d) => (p && p.echelle > 0 ? d * p.echelle : null);
const planMurLong = (p, m) => planDist(p, [m.x1, m.y1], [m.x2, m.y2]);
// contour d'une pièce : ses points, remis à l'échelle si une version antérieure a déplacé son cadre
function planFormePts(f) {
  if (!f) return []; const R = [[f.x, f.y], [f.x + f.w, f.y], [f.x + f.w, f.y + f.h], [f.x, f.y + f.h]]; if (!Array.isArray(f.pts) || f.pts.length < 3) return R;
  const c = planPtsCadre(f.pts); if (Math.abs(c.x - f.x) + Math.abs(c.y - f.y) + Math.abs(c.w - f.w) + Math.abs(c.h - f.h) < 0.002) return f.pts;
  return f.pts.map(([x, y]) => [plan01(f.x + ((x - c.x) / (c.w || 1)) * f.w), plan01(f.y + ((y - c.y) / (c.h || 1)) * f.h)]);
}
function planPtsCadre(L) { const X = L.map((p) => p[0]); const Y = L.map((p) => p[1]); const x = Math.min(...X); const y = Math.min(...Y); return { x, y, w: Math.max(...X) - x, h: Math.max(...Y) - y }; }
// aire d'un contour, en part de (largeur du plan)² ; × échelle² = m²
function planAire(p, L) { const r = planRatio(p); let a = 0; L.forEach((q, i) => { const s = L[(i + 1) % L.length]; a += (q[0] * s[1] - s[0] * q[1]) / r; }); return Math.abs(a) / 2; }
const planAireM2 = (p, f) => (p && p.echelle > 0 ? planAire(p, planFormePts(f)) * p.echelle * p.echelle : null);
function planCentre(L) { let a = 0; let x = 0; let y = 0; L.forEach((q, i) => { const s = L[(i + 1) % L.length]; const k = q[0] * s[1] - s[0] * q[1]; a += k; x += (q[0] + s[0]) * k; y += (q[1] + s[1]) * k; }); if (Math.abs(a) < 1e-9) { const c = planPtsCadre(L); return [c.x + c.w / 2, c.y + c.h / 2]; } return [x / (3 * a), y / (3 * a)]; }
// contour contrôlé : points distincts dans le plan, au moins trois, surface non nulle
function planPtsNorm(L) {
  const N = []; (Array.isArray(L) ? L : []).forEach((q) => { if (!Array.isArray(q) || !Number.isFinite(Number(q[0])) || !Number.isFinite(Number(q[1]))) return; const n = [plan01(q[0]), plan01(q[1])]; const d = N[N.length - 1]; if (!d || Math.abs(d[0] - n[0]) + Math.abs(d[1] - n[1]) > 0.002) N.push(n); });
  if (N.length > 2 && Math.abs(N[0][0] - N[N.length - 1][0]) + Math.abs(N[0][1] - N[N.length - 1][1]) <= 0.002) N.pop();
  const c = N.length > 2 ? planPtsCadre(N) : null; return c && c.w >= PLAN_FORME_MIN && c.h >= PLAN_FORME_MIN && planAire({ ratio: 1 }, N) > 0.00005 ? N.slice(0, PLAN_PTS_MAX) : null;
}
// ---------- murs et ouvertures ----------
// place d'un point sur un mur : { mur, pos, d (distance), x, y }
function planProjeter(p, m, q) {
  const r = planRatio(p); const ax = m.x1; const ay = m.y1 / r; const dx = m.x2 - m.x1; const dy = (m.y2 - m.y1) / r; const n = dx * dx + dy * dy; const t = n ? Math.min(1, Math.max(0, ((q[0] - ax) * dx + (q[1] / r - ay) * dy) / n)) : 0;
  const x = ax + dx * t; const y = (ay + dy * t) * r; return { mur: m.id, pos: t, x, y, d: planDist(p, q, [x, y]) };
}
function planMurProche(p, q, tol, sauf) { let b = null; planListe(p, 'murs').forEach((m) => { if (sauf && sauf.includes(m.id)) return; const k = planProjeter(p, m, q); if (k.d <= tol && (!b || k.d < b.d)) b = k; }); return b; }
// ouverture remise sur son mur (place, angle, largeur bornée au mur) ; mur disparu : laissée où elle est
function planOuverturePoser(p, o) {
  const m = planListe(p, 'murs').find((x) => x.id === o.mur); if (!m) return o; const L = planMurLong(p, m); const l = Math.min(o.l, L); const demi = L ? l / L / 2 : 0.5; const pos = Math.min(1 - demi, Math.max(demi, o.pos)); const r5 = (v) => Math.round(v * 100000) / 100000;
  return { ...o, l: r5(l), pos: r5(pos), x: plan01(m.x1 + (m.x2 - m.x1) * pos), y: plan01(m.y1 + (m.y2 - m.y1) * pos), a: Math.round(planAngle(p, [m.x1, m.y1], [m.x2, m.y2]) * 10) / 10 };
}
/* accrochage d'un point qu'on trace : bout de mur, sommet de pièce, mur, puis alignement (horizontal, vertical, 45°) sur le point de départ
   et sur les bouts déjà tracés. o = { de (point de départ), tol, sauf (murs ignorés), libre } → { x, y, sur: 'bout' | 'mur' | 'axe' | 'ligne' | '' } */
function planAccroche(p, q, o) {
  const k = o || {}; const tol = k.tol || PLAN_TOL; const r = planRatio(p); if (k.libre) return { x: plan01(q[0]), y: plan01(q[1]), sur: '' };
  const B = []; planListe(p, 'murs').forEach((m) => { if (!(k.sauf || []).includes(m.id)) B.push([m.x1, m.y1], [m.x2, m.y2]); }); planListe(p, 'formes').forEach((f) => { if (f.id !== k.forme && Array.isArray(f.pts)) B.push(...planFormePts(f)); }); (k.pts || []).forEach((x) => B.push(x));
  let b = null; B.forEach((x) => { const d = planDist(p, q, x); if (d <= tol && (!b || d < b.d)) b = { d, x }; }); if (b) return { x: plan01(b.x[0]), y: plan01(b.x[1]), sur: 'bout' };
  const m = planMurProche(p, q, tol * 0.8, k.sauf); let x = q[0]; let y = q[1]; let sur = '';
  if (k.de) {
    const a = planAngle(p, k.de, q); const L = planDist(p, k.de, q); const c = Math.round(a / 45) * 45; if (L > 0 && Math.abs(a - c) < 6) { const h = c % 90 === 0; if (h) { if (c % 180 === 0) y = k.de[1]; else x = k.de[0]; } else { const l = L * Math.cos((a - c) * Math.PI / 180); x = k.de[0] + l * Math.cos(c * Math.PI / 180); y = k.de[1] + l * Math.sin(c * Math.PI / 180) * r; } sur = 'axe'; }
  }
  if (m) { // rencontre de l'axe tracé et du mur, sinon le point du mur
    const w = planListe(p, 'murs').find((z) => z.id === m.mur); if (sur === 'axe' && k.de) { const i = planCroise(k.de, [x, y], [w.x1, w.y1], [w.x2, w.y2]); if (i && planDist(p, i, q) <= tol * 1.5) return { x: plan01(i[0]), y: plan01(i[1]), sur: 'mur' }; }
    return { x: plan01(m.x), y: plan01(m.y), sur: 'mur' };
  }
  const al = (i, v, s) => { let g = null; B.forEach((z) => { const d = Math.abs(z[i] - v) / (i ? r : 1); if (d < tol * 0.6 && (!g || d < g.d)) g = { d, v: z[i] }; }); return g ? g.v : s; };
  if (sur !== 'axe') { const nx = al(0, x, x); const ny = al(1, y, y); if (nx !== x || ny !== y) sur = 'ligne'; x = nx; y = ny; } else if (k.de) { if (y === k.de[1]) { x = al(0, x, x); } else if (x === k.de[0]) { y = al(1, y, y); } }
  return { x: plan01(x), y: plan01(y), sur };
}
// rencontre de deux droites (points [x, y]) ; null si parallèles
function planCroise(a, b, c, d) { const e = (b[0] - a[0]) * (d[1] - c[1]) - (b[1] - a[1]) * (d[0] - c[0]); if (Math.abs(e) < 1e-9) return null; const t = ((c[0] - a[0]) * (d[1] - c[1]) - (c[1] - a[1]) * (d[0] - c[0])) / e; return [a[0] + t * (b[0] - a[0]), a[1] + t * (b[1] - a[1])]; }
function planElementNorm(p, k, s, old) {
  const x = { ...(old || {}), ...s }; const n01 = (v) => Number.isFinite(Number(v)) && v !== null && v !== '';
  if (k === 'murs') {
    if (!['x1', 'y1', 'x2', 'y2'].every((c) => n01(x[c]))) return { msg: 'Mur incomplet.' }; const m = { ...x, x1: plan01(x.x1), y1: plan01(x.y1), x2: plan01(x.x2), y2: plan01(x.y2), t: PLAN_MUR_TYPES[x.t] ? x.t : 'mur' };
    return planMurLong(p, m) < 0.004 ? { msg: 'Mur trop court : tracez-le plus long.' } : { el: m };
  }
  if (k === 'ouvertures') {
    const t = PLAN_OUVERTURE_TYPES[x.t] ? x.t : 'porte'; const m = planListe(p, 'murs').find((z) => z.id === x.mur); if (!m) return { msg: 'Placez l’ouverture sur un mur.', champ: 'mur' };
    const l = Number(x.l) > 0 ? Math.min(0.5, Number(x.l)) : p.echelle > 0 ? PLAN_OUVERTURE_LARGEUR[t] / p.echelle : PLAN_OUVERTURE_LARGEUR[t] / 25;
    return { el: planOuverturePoser(p, { ...x, t, l, pos: n01(x.pos) ? Math.min(1, Math.max(0, Number(x.pos))) : 0.5, s: ((Math.round(Number(x.s) || 0) % 4) + 4) % 4 }) };
  }
  const t = PLAN_REPERES[x.t] ? x.t : 'texte'; if (!n01(x.x) || !n01(x.y)) return { msg: 'Repère sans place.' }; const texte = String(x.texte || '').trim().slice(0, 80); if (t === 'texte' && !texte) return { msg: 'Écrivez le texte.', champ: 'texte' };
  const r = { ...x, t, x: plan01(x.x), y: plan01(x.y) }; if (texte) r.texte = texte; else delete r.texte; const a = ((Math.round(Number(x.a) || 0) % 360) + 360) % 360; if (a) r.a = a; else delete r.a; const g = Math.min(4, Math.max(0.5, Number(x.k) || 1)); if (g !== 1) r.k = g; else delete r.k; return { el: r };
}
// mur, ouverture ou repère ajouté ou modifié
function planElementSave(db, planId, k, s, uid, maintenant) {
  const p = planDe(db, planId); if (!p) return fail('Plan introuvable.'); if (!PLAN_COLLS[k]) return fail('Élément inconnu.');
  const L = Array.isArray(p[k]) ? p[k] : []; const old = s && s.id ? L.find((x) => x && x.id === s.id) : null; if (s && s.id && !old) return fail('Ce dessin n’existe plus sur le plan.'); if (!old && L.length >= PLAN_COLLS[k]) return fail(`Au plus ${PLAN_COLLS[k]} éléments de ce genre par plan.`);
  const n = planElementNorm(p, k, s || {}, old); if (n.msg) return fail(n.msg, n.champ ? { champ: n.champ } : {}); const el = { ...n.el, id: old ? old.id : nid(db, k === 'murs' ? 'mu' : k === 'ouvertures' ? 'ou' : 're') };
  p[k] = old ? L.map((x) => (x === old ? el : x)) : [...L, el]; if (k === 'murs' && old) planOuverturesSuivre(p, [el.id]); planLieuxTouche(p, uid, maintenant); return okr({ id: el.id });
}
function planOuverturesSuivre(p, ids) { if (Array.isArray(p.ouvertures)) p.ouvertures = p.ouvertures.map((o) => (o && ids.includes(o.mur) ? planOuverturePoser(p, o) : o)); }
/* bout ou mur entier déplacé : les bouts d'autres murs et les sommets de pièces posés au même endroit suivent (les angles restent fermés) */
function planMurBouger(db, planId, id, n, uid, maintenant) {
  const p = planDe(db, planId); const m = planListe(p, 'murs').find((x) => x.id === id); if (!m) return fail('Ce dessin n’existe plus sur le plan.');
  const T = [[[m.x1, m.y1], [n.x1, n.y1]], [[m.x2, m.y2], [n.x2, n.y2]]].map(([a, b]) => [a, [plan01(b[0]), plan01(b[1])]]).filter(([a, b]) => a[0] !== b[0] || a[1] !== b[1]); if (!T.length) return okr({ id });
  const suivre = (q) => { const t = T.find(([a]) => planDist(p, a, q) < 0.0015); return t ? t[1] : q; }; const av = p.murs;
  p.murs = p.murs.map((x) => { if (!x || !x.id) return x; const a = suivre([x.x1, x.y1]); const b = suivre([x.x2, x.y2]); return { ...x, x1: a[0], y1: a[1], x2: b[0], y2: b[1] }; }); if (p.murs.some((x) => x && x.id && planMurLong(p, x) < 0.004)) { p.murs = av; return fail('Mur trop court : tracez-le plus long.'); }
  p.formes = (p.formes || []).map((f) => { if (!f || !Array.isArray(f.pts)) return f; const N = planPtsNorm(planFormePts(f).map(suivre)); return N ? { ...f, pts: N, ...planCadre(planPtsCadre(N)) } : f; });
  planOuverturesSuivre(p, p.murs.filter(Boolean).map((x) => x.id)); planLieuxTouche(p, uid, maintenant); return okr({ id });
}
// mur retiré : ses portes et fenêtres partent avec lui
function planElementDelete(db, planId, k, id, uid, maintenant) {
  const p = planDe(db, planId); if (!p || !PLAN_COLLS[k] || !planListe(p, k).some((x) => x.id === id)) return fail('Ce dessin n’existe plus sur le plan.');
  p[k] = p[k].filter((x) => !x || x.id !== id); if (k === 'murs' && Array.isArray(p.ouvertures)) p.ouvertures = p.ouvertures.filter((o) => !o || o.mur !== id); planLieuxTouche(p, uid, maintenant); return okr();
}
// échelle : la distance réelle entre deux points du plan (mètres) ; vide = retirée
function planEchelleSet(db, planId, a, b, metres, uid, maintenant) {
  const p = planDe(db, planId); if (!p) return fail('Plan introuvable.'); if (metres === '' || metres == null) { delete p.echelle; planLieuxTouche(p, uid, maintenant); return okr(); }
  const m = num(metres); const d = planDist(p, a, b); if (!(m > 0) || m > 5000) return fail('Indiquez la longueur réelle, en mètres.', { champ: 'metres' }); if (d < 0.01) return fail('Les deux points sont trop proches : mesurez une plus grande longueur.', { champ: 'metres' });
  const e = m / d; if (e > 20000) return fail('Cette échelle est impossible : vérifiez la longueur.', { champ: 'metres' }); p.echelle = Math.round(e * 1000) / 1000; planLieuxTouche(p, uid, maintenant); return okr({ echelle: p.echelle });
}
// longueur d'un mur corrigée en mètres : son second bout avance ou recule dans le même axe
function planMurLongueurSet(db, planId, id, metres, uid, maintenant) {
  const p = planDe(db, planId); const m = planListe(p, 'murs').find((x) => x.id === id); if (!m) return fail('Ce dessin n’existe plus sur le plan.'); if (!(p.echelle > 0)) return fail('Réglez d’abord l’échelle du plan.'); const v = num(metres); const L = planMurLong(p, m); if (!(v > 0)) return fail('Indiquez la longueur réelle, en mètres.', { champ: 'metres' });
  const k = v / p.echelle / L; const x2 = m.x1 + (m.x2 - m.x1) * k; const y2 = m.y1 + (m.y2 - m.y1) * k; if (x2 < 0 || x2 > 1 || y2 < 0 || y2 > 1) return fail('Ce mur sortirait du plan.', { champ: 'metres' }); return planMurBouger(db, planId, id, { ...m, x2, y2 }, uid, maintenant);
}
function planFondSet(db, planId, s, uid, maintenant) { const p = planDe(db, planId); if (!p) return fail('Plan introuvable.'); if (s.fond === 'net' || s.fond === 'origine') p.fond = s.fond; if (PLAN_FOND_VUES[s.fondVue]) p.fondVue = s.fondVue; planLieuxTouche(p, uid, maintenant); return okr(); }
const planDocFond = (p) => (p ? (p.fond !== 'origine' && p.docNetId ? p.docNetId : p.docId || '') : '');
const planTrace = (p) => planListe(p, 'murs').length + planListe(p, 'ouvertures').length + planListe(p, 'reperes').length;
// annuler / rétablir : état du dessin (jamais le nom, le site ni l'image)
const PLAN_INSTANT = ['murs', 'ouvertures', 'reperes', 'formes', 'echelle'];
const planInstantane = (p) => JSON.stringify(PLAN_INSTANT.map((k) => (p && p[k] !== undefined ? p[k] : null)));
function planRemettre(db, planId, instant, uid, maintenant) { const p = planDe(db, planId); if (!p) return fail('Plan introuvable.'); JSON.parse(instant).forEach((v, i) => { const k = PLAN_INSTANT[i]; if (v === null) delete p[k]; else p[k] = v; }); planLieuxTouche(p, uid, maintenant); return okr(); }
// ---------- plan redessiné par l'IA (usages planLieux et planCuverie : l'image du plan, et les noms des zones de nettoyage pour un bâtiment) ----------
const IA_PT = { type: 'array', items: { type: 'number' }, minItems: 2, maxItems: 2 };
const iaPlanSchema = (cuverie) => ({ type: 'object', required: ['murs'], properties: {
  murs: { type: 'array', maxItems: 250, items: { type: 'object', required: ['de', 'a'], toutOuRien: true, properties: { de: IA_PT, a: IA_PT, cloison: { type: 'boolean', nullable: true } } } },
  ouvertures: { type: 'array', nullable: true, maxItems: 120, items: { type: 'object', required: ['type', 'de', 'a'], toutOuRien: true, properties: { type: { type: 'string', enum: Object.keys(PLAN_OUVERTURE_TYPES) }, de: IA_PT, a: IA_PT } } },
  [cuverie ? 'zones' : 'pieces']: { type: 'array', nullable: true, maxItems: 60, items: { type: 'object', required: ['nom', 'contour'], properties: { nom: { type: 'string', maxLength: 80 }, ...(cuverie ? {} : { zone: { type: 'string', nullable: true, maxLength: 40 } }), contour: { type: 'array', minItems: 3, maxItems: 24, items: IA_PT } } } },
  ...(cuverie ? { contenants: { type: 'array', nullable: true, maxItems: 200, items: { type: 'object', required: ['nom', 'x', 'y'], properties: { nom: { type: 'string', maxLength: 60 }, x: { type: 'number' }, y: { type: 'number' }, l: { type: 'number', nullable: true }, h: { type: 'number', nullable: true }, forme: { type: 'string', nullable: true, enum: ['ronde', 'rectangulaire', 'fut'] }, volumeHL: { type: 'number', nullable: true } } } } } : {}),
  reperes: { type: 'array', nullable: true, maxItems: 80, items: { type: 'object', required: ['type', 'x', 'y'], properties: { type: { type: 'string', enum: Object.keys(PLAN_REPERES) }, x: { type: 'number' }, y: { type: 'number' }, texte: { type: 'string', nullable: true, maxLength: 80 } } } },
  cote: { type: 'object', nullable: true, properties: { de: IA_PT, a: IA_PT, metres: { type: 'number' } } },
  remarques: { type: 'array', nullable: true, maxItems: 6, items: { type: 'string', maxLength: 300 } },
} });
function iaPlanTracePrompt(db, cuverie) {
  const Z = cuverie ? [] : hygListeItems(db, 'hygZones').filter((z) => !z.masque && z.id !== 'autre');
  const system = `Tu redessines au propre le plan d’un bâtiment d’exploitation viticole à partir d’une image (photo, scan, dessin à main levée, plan d’architecte). Tu relèves le tracé des murs, les ouvertures, ${cuverie ? 'les zones, les cuves et les fûts' : 'les pièces'} et les repères visibles. Tu ne relèves que ce qui est dessiné ou écrit ; tu n’inventes rien. Les traits de cote, le quadrillage du papier, les hachures, le mobilier et le cadre de la feuille ne sont pas des murs.`;
  const texte = [
    'Toutes les coordonnées vont de 0 à 1000 : x = 0 au bord gauche de l’image et 1000 au bord droit ; y = 0 en haut et 1000 en bas. Un point s’écrit [x, y].',
    'murs : un segment par portion droite de mur, {"de": [x, y], "a": [x, y], "cloison": true pour une cloison fine, sinon false}. Place chaque segment au milieu de l’épaisseur du mur. Deux murs qui se touchent partagent exactement le même point. Un mur continu percé d’une porte ou d’une fenêtre reste un seul segment. Une cloison qui sépare deux pièces va d’un mur à l’autre.',
    `ouvertures : {"type": ${Object.keys(PLAN_OUVERTURE_TYPES).join(' | ')}, "de": [x, y], "a": [x, y]} — les deux bords de l’ouverture, sur le mur.`,
    ...(cuverie ? ['zones : chaque partie nommée ou délimitée de la cuverie (chai à barriques, pressoir, quai…), {"nom", "contour": [[x, y], …]}.', 'contenants : chaque cuve, foudre, fût ou citerne, {"nom": le nom ou numéro écrit sur le plan (sinon « Cuve 1 », « Cuve 2 »…), "x", "y": son centre, "l", "h": sa largeur et sa hauteur sur l’image, "forme": ronde | rectangulaire | fut, "volumeHL": la capacité écrite, en hectolitres, sinon null}.']
      : [`pieces : {"nom": celui écrit sur le plan, sinon un nom simple en français, "zone": l’identifiant de la zone de nettoyage qui lui correspond (null si aucune), "contour": [[x, y], …] en suivant les murs, dans l’ordre}. Un même nom peut revenir : des bureaux séparés donnent une entrée chacun. Zones de nettoyage (identifiant = nom) : ${Z.map((z) => `${z.id} = ${z.label}`).join(' ; ')}`]),
    `reperes : {"type": ${Object.keys(PLAN_REPERES).join(' | ')}, "x", "y", "texte"} — escaliers, points d’eau, évacuations, poteaux… et les textes utiles qui ne sont ni un nom de ${cuverie ? 'zone ou de cuve' : 'pièce'} ni une cote.`,
    'cote : si une longueur en mètres est écrite sur le plan, la plus grande : {"de": [x, y], "a": [x, y], "metres": nombre} ; sinon null. N’en déduis aucune.',
    `Réponds par : {"murs": […], "ouvertures": […], "${cuverie ? 'zones": […], "contenants' : 'pieces'}": […], "reperes": […], "cote": {…} ou null, "remarques": [textes courts]}`,
  ].join('\n\n');
  return { system, texte, schema: iaPlanSchema(cuverie), nom: 'plan_redessine' };
}
/* tracé remis au propre : murs presque droits rendus droits, bouts voisins réunis, murs presque alignés mis sur la même ligne, bouts qui
   s'arrêtent près d'un mur amenés dessus, murs confondus réunis. L = [{ x1, y1, x2, y2, t }] (0 à 1) */
function planMursNettoyer(p, L, tol0) {
  const r = planRatio(p); const tol = tol0 || 0.014; let M = (L || []).map((m) => ({ ...m })).filter((m) => planMurLong(p, m) >= 0.008);
  const axe = (m) => { const a = Math.abs(planAngle(p, [m.x1, m.y1], [m.x2, m.y2])); return a < 5 || a > 175 ? 'h' : Math.abs(a - 90) < 5 ? 'v' : ''; };
  M.forEach((m) => { const a = axe(m); if (a === 'h') { m.y1 = (m.y1 + m.y2) / 2; m.y2 = m.y1; } else if (a === 'v') { m.x1 = (m.x1 + m.x2) / 2; m.x2 = m.x1; } });
  // lignes communes : ordonnées des murs horizontaux, abscisses des murs verticaux, regroupées (moyenne pondérée par la longueur)
  const aligner = (a, k1, k2, t) => { const G = M.filter((m) => axe(m) === a).sort((x, y) => x[k1] - y[k1]); let i = 0; while (i < G.length) { let j = i; while (j + 1 < G.length && G[j + 1][k1] - G[i][k1] < t) j += 1; const N = G.slice(i, j + 1); const w = sum(N, (m) => planMurLong(p, m)) || 1; const v = sum(N, (m) => m[k1] * planMurLong(p, m)) / w; N.forEach((m) => { m[k1] = v; m[k2] = v; }); i = j + 1; } };
  aligner('h', 'y1', 'y2', tol * 0.75 * r); aligner('v', 'x1', 'x2', tol * 0.75);
  // bouts : prolongés ou raccourcis jusqu'au mur voisin
  M.forEach((m) => { [['x1', 'y1', 'x2', 'y2'], ['x2', 'y2', 'x1', 'y1']].forEach(([kx, ky, ox, oy]) => {
    let b = null; M.forEach((w) => { if (w === m) return; const i = planCroise([m[ox], m[oy]], [m[kx], m[ky]], [w.x1, w.y1], [w.x2, w.y2]); if (!i) return; const d = planDist(p, i, [m[kx], m[ky]]); const s = planProjeter(p, w, i); if (d <= tol * 1.6 && s.d <= tol * 1.2 && (!b || d < b.d)) b = { d, i }; });
    if (b && planDist(p, [m[ox], m[oy]], b.i) >= 0.008) { [m[kx], m[ky]] = b.i; } }); });
  // segments dans le même alignement qui se recouvrent ou se touchent, de même sorte : un seul mur
  let n = -1; while (n !== M.length) { n = M.length; for (let i = 0; i < M.length; i += 1) for (let j = i + 1; j < M.length; j += 1) {
    const a = M[i]; const b = M[j]; const x = axe(a); if (!x || axe(b) !== x || a.t !== b.t) continue; const h = x === 'h'; const [f, g] = h ? ['y1', 'x'] : ['x1', 'y']; if (Math.abs(a[f] - b[f]) > 1e-6) continue;
    const s = (m) => [Math.min(m[`${g}1`], m[`${g}2`]), Math.max(m[`${g}1`], m[`${g}2`])]; const [a0, a1] = s(a); const [b0, b1] = s(b); if (b0 > a1 + 0.002 || a0 > b1 + 0.002) continue; a[`${g}1`] = Math.min(a0, b0); a[`${g}2`] = Math.max(a1, b1); M.splice(j, 1); j -= 1; } }
  return M.map((m) => ({ ...m, x1: plan01(m.x1), y1: plan01(m.y1), x2: plan01(m.x2), y2: plan01(m.y2) })).filter((m) => planMurLong(p, m) >= 0.008);
}
/* mur calé sur l'image : décalé (au plus `marge` de la largeur) là où le trait est le plus sombre — g = niveaux de gris (0 noir à 255 blanc),
   l × h points. Seulement un mur horizontal ou vertical ; sans trait net à côté, il reste où l'IA l'a placé. */
function planMurCaler(g, l, h, m, marge) {
  const hz = Math.abs(m.y1 - m.y2) * h < 2; const vt = Math.abs(m.x1 - m.x2) * l < 2; if (hz === vt) return m; const k = Math.round((marge || 0.02) * l); const c = Math.round(hz ? m.y1 * h : m.x1 * l); const [a, b] = (hz ? [m.x1 * l, m.x2 * l] : [m.y1 * h, m.y2 * h]).sort((x, y) => x - y); const n = Math.max(8, Math.min(240, Math.round(b - a)));
  const lim = hz ? h : l; const noir = (o) => { const q = c + o; if (q < 0 || q >= lim) return 0; let s = 0; for (let i = 0; i < n; i += 1) { const t = Math.min((hz ? l : h) - 1, Math.max(0, Math.round(a + ((b - a) * (i + 0.5)) / n))); s += 255 - g[hz ? q * l + t : t * l + q]; } return s / n; };
  const V = []; for (let o = -k; o <= k; o += 1) V.push(noir(o)); const max = Math.max(...V); const moy = V.reduce((x, y) => x + y, 0) / V.length; if (max < 60 || max < moy * 1.6) return m;
  // milieu du trait le plus sombre le plus proche de la place d'origine
  let best = null; for (let i = 0; i < V.length; i += 1) { if (V[i] < max * 0.75) continue; let j = i; while (j + 1 < V.length && V[j + 1] >= max * 0.75) j += 1; const o = (i + j) / 2 - k; if (best === null || Math.abs(o) < Math.abs(best)) best = o; i = j; }
  const v = plan01((c + best) / lim); return hz ? { ...m, y1: v, y2: v } : { ...m, x1: v, x2: v };
}
/* deux tronçons d'un même mur séparés par une ouverture (« le mur s'arrête à la porte ») : un seul mur, percé. O = milieux des ouvertures déjà
   relevées ; un vide sans ouverture relevée devient un passage. Rend { murs, passages: [{ x, y, l }] } */
function planMursPercer(p, L, O, max) {
  const r = planRatio(p); const M = L.map((m) => ({ ...m })); const V = []; const h = (m) => Math.abs(m.y1 - m.y2) < 1e-6; const v = (m) => Math.abs(m.x1 - m.x2) < 1e-6;
  for (let i = 0; i < M.length; i += 1) for (let j = 0; j < M.length; j += 1) {
    if (i === j) continue; const a = M[i]; const b = M[j]; const hz = h(a) && h(b); if (!hz && !(v(a) && v(b))) continue; const [f, g] = hz ? ['y1', 'x'] : ['x1', 'y']; const k = hz ? 1 : 1 / r; if (Math.abs(a[f] - b[f]) > 1e-6) continue;
    const fin = Math.max(a[`${g}1`], a[`${g}2`]); const deb = Math.min(b[`${g}1`], b[`${g}2`]); const vide = (deb - fin) * k; if (vide <= 0.002 || vide > (max || 0.16)) continue;
    const c = hz ? [(fin + deb) / 2, a.y1] : [a.x1, (fin + deb) / 2]; if (M.some((w, n) => n !== i && n !== j && planProjeter(p, w, c).d < 0.01)) continue;
    if (!(O || []).some((o) => planDist(p, o, c) < Math.max(0.02, vide * 0.6))) V.push({ x: c[0], y: c[1], l: vide });
    const x0 = Math.min(a[`${g}1`], a[`${g}2`]); const x1 = Math.max(b[`${g}1`], b[`${g}2`]); a[`${g}1`] = x0; a[`${g}2`] = x1; if (b.t === 'mur') a.t = 'mur'; M.splice(j, 1); i = -1; break;
  }
  return { murs: M, passages: V };
}
// sens d'une porte lu sur l'image : le battant (trait qui part d'un bord de l'ouverture, d'équerre au mur) le plus sombre des quatre possibles
function planPorteSens(p, o, im) {
  const u = Math.cos((o.a || 0) * Math.PI / 180); const w = Math.sin((o.a || 0) * Math.PI / 180); const lg = o.l * im.l; const lu = (X, Y) => { let m = 0; for (let j = -3; j <= 3; j += 1) { const x = Math.round(o.x * im.l + (X + j) * u - Y * w); const y = Math.round(o.y * im.h + (X + j) * w + Y * u); if (x >= 0 && y >= 0 && x < im.l && y < im.h) m = Math.max(m, 255 - im.g[y * im.l + x]); } return m; };
  const N = [0, 1, 2, 3].map((s) => { const sx = s % 2 ? -1 : 1; const sy = s > 1 ? -1 : 1; let v = 0; for (let i = 0; i < 20; i += 1) v += lu((-lg / 2) * sx, lg * (0.25 + (0.65 * i) / 19) * sy); return v / 20; });
  const max = Math.max(...N); const s = N.indexOf(max); const suite = [...N].sort((x, y) => y - x)[1]; return max > 110 && max > suite * 1.4 ? s : null;
}
// réponse de l'IA → tracé proposé (rien d'enregistré) ; image = { g, l, h } facultative (murs calés sur l'image)
function iaPlanTraceLire(db, plan, v, image) {
  const P = (q) => (Array.isArray(q) && q.length >= 2 && Number.isFinite(Number(q[0])) && Number.isFinite(Number(q[1])) ? [plan01(Number(q[0]) / 1000), plan01(Number(q[1]) / 1000)] : null); const p = { ratio: planRatio(plan), murs: [] };
  let M = ((v && v.murs) || []).map((m) => { const a = P(m.de); const b = P(m.a); return a && b ? { x1: a[0], y1: a[1], x2: b[0], y2: b[1], t: m.cloison ? 'cloison' : 'mur' } : null; }).filter(Boolean);
  M = planMursNettoyer(p, M); if (image && image.g) M = planMursNettoyer(p, M.map((m) => planMurCaler(image.g, image.l, image.h, m)), 0.01);
  const G = ((v && v.ouvertures) || []).map((o) => { const a = P(o.de); const b = P(o.a); return a && b ? [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2] : null; }).filter(Boolean); const per = planMursPercer(p, M, G); M = per.murs;
  p.murs = M.map((m, i) => ({ id: `m${i}`, ...m }));
  const O = [...((v && v.ouvertures) || []), ...per.passages.map((x) => ({ passage: x }))].map((o) => { if (o.passage) { const x = o.passage; const k = planMurProche(p, [x.x, x.y], 0.01); return k ? planOuverturePoser(p, { t: 'passage', mur: k.mur, pos: k.pos, l: x.l, s: 0 }) : null; } const a = P(o.de); const b = P(o.a); if (!a || !b) return null; const c = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; const k = planMurProche(p, c, 0.04); if (!k) return null; return planOuverturePoser(p, { t: PLAN_OUVERTURE_TYPES[o.type] ? o.type : 'porte', mur: k.mur, pos: k.pos, l: Math.min(0.3, Math.max(0.01, planDist(p, a, b))), s: 0 }); }).filter(Boolean).filter((o, i, L) => !L.slice(0, i).some((z) => z.mur === o.mur && planDist(p, [z.x, z.y], [o.x, o.y]) < 0.01));
  /* battant de porte pris pour un mur : trait court, libre à un bout, posé au bord d'une ouverture de même largeur → retiré, l'ouverture devient
     une porte qui s'ouvre de ce côté */
  p.murs = p.murs.filter((m) => { const lg = planMurLong(p, m); if (lg > 0.12) return true; const B = [[m.x1, m.y1], [m.x2, m.y2]]; const o = O.find((x) => { if (x.mur === m.id || Math.abs(lg - x.l) > x.l * 0.45) return false; const d = B.map((q) => planDist(p, q, [x.x, x.y])); return Math.min(...d) < x.l * 0.5 + 0.015; }); if (!o || O.some((x) => x.mur === m.id)) return true;
    const w = p.murs.find((z) => z.id === o.mur); const dw = B.map((q) => planProjeter(p, w, q).d); const pied = dw[0] <= dw[1] ? 0 : 1; if (dw[pied] > 0.015 || dw[1 - pied] < lg * 0.6 || p.murs.some((z) => z !== m && z !== w && planProjeter(p, z, B[1 - pied]).d < 0.01)) return true;
    const q = B[pied]; const e = B[1 - pied]; const r = planRatio(p); const ux = w.x2 - w.x1; const uy = (w.y2 - w.y1) / r; const cote = ux * (e[1] - q[1]) / r - uy * (e[0] - q[0]) > 0 ? 0 : 1; o.t = 'porte'; o.s = (planProjeter(p, w, q).pos > o.pos ? 1 : 0) + cote * 2; return false; });
  if (image && image.g) O.forEach((o) => { if (!['porte', 'passage'].includes(o.t) || o.l > 0.08) return; const s = planPorteSens(p, o, image); if (s !== null) { o.t = 'porte'; o.s = s; } });
  // contour d'une pièce : sommets amenés sur les angles et les murs voisins
  const contour = (L) => planPtsNorm((L || []).map(P).filter(Boolean).map((q) => { const a = planAccroche(p, q, { tol: 0.03 }); return a.sur === 'bout' || a.sur === 'mur' ? [a.x, a.y] : q; }));
  const rects = (x) => (x.contour ? x.contour : ['x', 'y', 'w', 'h'].every((k) => Number.isFinite(Number(x[k]))) ? [[x.x, x.y], [x.x + x.w, x.y], [x.x + x.w, x.y + x.h], [x.x, x.y + x.h]] : []);
  const D = plan && plan.siteId ? lieuxDessinables(db, plan.siteId) : []; const noms = (x) => String((x && x.nom) || '').trim().slice(0, 80);
  const pieces = ((v && v.pieces) || []).map((x) => { const nom = noms(x); const pts = contour(rects(x)); if (!nom || !pts) return null; const l = D.find((y) => norm(y.nom).trim() === norm(nom).trim() && !lieuEstElement(db, y.cle)); const zn = l ? null : hygListeItems(db, 'hygZones').find((z) => z.id !== 'autre' && norm(z.label).trim() === norm(nom).trim()); return { nom: l ? l.nom : nom, zone: l ? l.zone : hygLieuConnu(x.zone) ? x.zone : zn ? zn.id : '', cle: l ? l.cle : '', pts, ...planCadre(planPtsCadre(pts)) }; }).filter(Boolean).map((x, i) => ({ ...x, i }));
  const zones = ((v && v.zones) || []).map((x) => { const nom = noms(x); const pts = contour(rects(x)); return nom && pts ? { nom: nom.slice(0, 60), pts, ...planCadre(planPtsCadre(pts)) } : null; }).filter(Boolean).map((x, i) => ({ ...x, i }));
  const contenants = ((v && v.contenants) || []).map((x) => { const nom = noms(x).slice(0, 60); const q = P([x.x, x.y]); return nom && q ? { nom, x: q[0], y: q[1], l: Math.min(0.5, Math.max(0, Number(x.l) / 1000 || 0)), h: Math.min(0.8, Math.max(0, Number(x.h) / 1000 || 0)), forme: x.forme || '', volumeHL: Number(x.volumeHL) > 0 ? Number(x.volumeHL) : null } : null; }).filter(Boolean).map((x, i) => ({ ...x, i }));
  const reperes = ((v && v.reperes) || []).map((x) => { const q = P([x.x, x.y]); if (!q) return null; const n = planElementNorm(p, 'reperes', { t: x.type, x: q[0], y: q[1], texte: x.texte }); return n.el || null; }).filter(Boolean);
  const c = (v && v.cote) || null; const a = c && P(c.de); const b = c && P(c.a); const echelle = a && b && Number(c.metres) > 0 && planDist(p, a, b) > 0.02 ? Math.round((Number(c.metres) / planDist(p, a, b)) * 1000) / 1000 : null;
  // une « porte » trop large pour un seul battant : double, puis coulissante (largeur d'après l'échelle, sinon un plan de 28 m)
  O.forEach((o) => { const m = o.l * (echelle || 28); if (o.t === 'porte' && m > 1.5) o.t = m > 3 ? 'coulissante' : 'double'; });
  return { murs: p.murs, ouvertures: O, reperes, pieces, zones, contenants, echelle, remarques: ((v && v.remarques) || []).map((x) => String(x || '').trim()).filter(Boolean) };
}
/* tracé retenu écrit sur le plan, tout ou rien. o = { murs, ouvertures, reperes, echelle : booléens ; remplacer (le tracé d'avant est remplacé,
   les lieux dessinés aussi si des pièces sont ajoutées ; les éléments restent) } ; pieces = celles cochées (bâtiments seulement) */
function planTraceAppliquer(db, planId, T, o, pieces, uid, maintenant) {
  const p = planDe(db, planId); if (!p) return fail('Plan introuvable.'); const av = planInstantane(p); const loc = JSON.stringify((db.lists || {}).locaux || null); const avLoc = db.lists && 'locaux' in db.lists;
  const annule = (r) => { planRemettre(db, planId, av, uid, maintenant); if (db.lists) { if (avLoc) db.lists.locaux = JSON.parse(loc); else delete db.lists.locaux; } return r; };
  if (!(o.murs || o.reperes || o.echelle || (pieces || []).length)) return fail('Cochez au moins une partie du dessin.');
  if (o.remplacer) { if (o.murs) { p.murs = []; p.ouvertures = []; } if (o.reperes) p.reperes = []; if ((pieces || []).length) p.formes = planCouches(db, p).elements; } // 0.166.0-alpha.1 : les éléments posés restent
  const ids = {}; let n = 0;
  if (o.murs) for (const m of T.murs) { const { id, ...x } = m; const r = planElementSave(db, planId, 'murs', x, uid, maintenant); if (!r.ok) return annule(r); ids[id] = r.id; n += 1; }
  if (o.murs && o.ouvertures !== false) for (const x of T.ouvertures) { const r = planElementSave(db, planId, 'ouvertures', { ...x, mur: ids[x.mur] }, uid, maintenant); if (!r.ok) return annule(r); n += 1; }
  if (o.reperes) for (const x of T.reperes) { const r = planElementSave(db, planId, 'reperes', x, uid, maintenant); if (!r.ok) return annule(r); n += 1; }
  if (o.echelle && T.echelle > 0) p.echelle = T.echelle;
  let crees = 0; if ((pieces || []).length) { const r = planLieuxAppliquer(db, planId, pieces, uid, maintenant); if (!r.ok) return annule(r); crees = r.crees; n += pieces.length; }
  if (planListe(p, 'murs').length && p.docId && !p.fondVue) p.fondVue = 'leger';
  planLieuxTouche(p, uid, maintenant); return okr({ n, crees });
}
// ---------- image nettoyée sur l'appareil (aucune IA) : fonctions pures sur les points de l'image ----------
// niveaux de gris d'une image RVBA
function imgGris(d, n) { const g = new Uint8ClampedArray(n); for (let i = 0, j = 0; i < n; i += 1, j += 4) g[i] = (d[j] * 77 + d[j + 1] * 150 + d[j + 2] * 29) >> 8; return g; }
/* fond du papier : par carreau, la valeur claire la plus fréquente (90e centile), lissée puis interpolée ; divise l'image pour effacer ombres,
   jaunissement et éclairage inégal, puis renforce le trait. Rend une image RVBA (traits de couleur gardés). */
function imgNettoyer(d, l, h, o) {
  const k = Math.max(16, Math.round(Math.max(l, h) / 40)); const cx = Math.ceil(l / k); const cy = Math.ceil(h / k); const g = imgGris(d, l * h); let F = new Float32Array(cx * cy);
  for (let j = 0; j < cy; j += 1) for (let i = 0; i < cx; i += 1) { const H = new Uint32Array(256); let n = 0; for (let y = j * k; y < Math.min(h, (j + 1) * k); y += 2) for (let x = i * k; x < Math.min(l, (i + 1) * k); x += 2) { H[g[y * l + x]] += 1; n += 1; } let s = 0; let v = 255; while (v > 0 && s + H[v] < n * 0.1) { s += H[v]; v -= 1; } F[j * cx + i] = Math.max(40, v); }
  // carreau presque tout sombre (aplat, mur épais) : fond repris des voisins
  for (let t = 0; t < 2; t += 1) { const N = new Float32Array(F.length); for (let j = 0; j < cy; j += 1) for (let i = 0; i < cx; i += 1) { const V = []; for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) { const x = i + a; const y = j + b; if (x >= 0 && y >= 0 && x < cx && y < cy) V.push(F[y * cx + x]); } V.sort((a, b) => a - b); const m = V[Math.floor(V.length * 0.7)]; N[j * cx + i] = Math.max(F[j * cx + i], m); } F = N; }
  const bas = (o && o.bas) || 0.55; const haut = (o && o.haut) || 0.9; const S = new Uint8ClampedArray(d.length);
  for (let y = 0; y < h; y += 1) { const v = Math.min(cy - 1, Math.max(0, y / k - 0.5)); const j = Math.floor(v); const j2 = Math.min(cy - 1, j + 1); const b = v - j;
    for (let x = 0; x < l; x += 1) { const u = Math.min(cx - 1, Math.max(0, x / k - 0.5)); const i = Math.floor(u); const i2 = Math.min(cx - 1, i + 1); const a = u - i; const f = (F[j * cx + i] * (1 - a) + F[j * cx + i2] * a) * (1 - b) + (F[j2 * cx + i] * (1 - a) + F[j2 * cx + i2] * a) * b;
      const q = y * l + x; const t = Math.min(1, Math.max(0, (g[q] / f - bas) / (haut - bas))); const e = q * 4; for (let c = 0; c < 3; c += 1) S[e + c] = 255 * t + (1 - t) * d[e + c] * 0.8; S[e + 3] = 255; } }
  return S;
}
// inclinaison du plan (degrés, de -6 à 6) : celle qui aligne le mieux les traits sombres en lignes et en colonnes ; 0 si rien de net
function imgAngle(g, l, h) {
  const P = []; const pas = Math.max(1, Math.floor(Math.sqrt((l * h) / 250000))); for (let y = pas; y < h - pas; y += pas) for (let x = pas; x < l - pas; x += pas) if (g[y * l + x] < 120) P.push([x - l / 2, y - h / 2]); if (P.length < 200) return 0; const Q = P.length > 20000 ? P.filter((_, i) => i % Math.ceil(P.length / 20000) === 0) : P;
  const note = (a) => { const c = Math.cos(a * Math.PI / 180); const s = Math.sin(a * Math.PI / 180); const n = Math.ceil(Math.hypot(l, h) / 2) + 2; const X = new Uint32Array(n * 2); const Y = new Uint32Array(n * 2); Q.forEach(([x, y]) => { X[Math.round(x * c + y * s) + n] += 1; Y[Math.round(-x * s + y * c) + n] += 1; }); let t = 0; for (let i = 0; i < n * 2; i += 1) t += X[i] * X[i] + Y[i] * Y[i]; return t; };
  const z = note(0); let b = [0, z]; for (let a = -6; a <= 6.001; a += 0.5) { const v = note(a); if (v > b[1]) b = [a, v]; } const c = b[0]; for (let a = c - 0.4; a <= c + 0.41; a += 0.1) { const v = note(a); if (v > b[1]) b = [a, v]; }
  return Math.abs(b[0]) < 0.2 || b[1] < z * 1.05 ? 0 : Math.round(b[0] * 10) / 10;
}
