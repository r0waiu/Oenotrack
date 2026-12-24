/* ============ OÙ SONT LES FLACONS : PLAN DE CAVE, CAISSES PAR EMPLACEMENT, CAISSES PAR FORMAT (0.175.0-alpha.1) ============
   Lot T7 de l'état des lieux. Trois ajouts, sans nouvelle collection :
   1. plan de cave dessiné : les emplacements se dessinent sur les plans des bâtiments (db.plansLieux, clé « emp:<emplacement> », 16cq) ; la
      Cave les relit avec leurs flacons (remplissage, état, lots) ; un emplacement dessiné se partage en ses sous-emplacements en un geste ;
   2. caisses par emplacement : nombre de caisses calculé d'après les tas rejoués, capacité en caisses facultative
      (emplacements[].capaciteCaisses), palette déplacée avec tout son contenu, trace gardée (emplacements[].deplacements =
      [{ date, de, vers (chemins), par }]) ;
   3. contenance des caisses par format : op.rangement.formats = [{ format, nbCaisses, par, derniere? }] quand les flacons concernés sont de
      plusieurs formats ; nbCaisses (total) et par (le plus grand) restent écrits pour les versions antérieures, qui rangent alors tous les
      formats avec la même contenance.
   Rien n'est gardé d'un état calculé. Le moteur ne dépend d'aucune fonction de l'interface. */

/* ---------- caisses par format ---------- */
const btRangFormats = (r) => (r && r.mode === 'caisse' && Array.isArray(r.formats) ? r.formats.filter((x) => x && x.format && num(x.nbCaisses) > 0 && num(x.par) > 0) : []);
const btCaissesFlacons = (x) => (num(x.nbCaisses) - 1) * num(x.par) + (num(x.derniere) || num(x.par));
// caisses qu'il faut pour n flacons : { nbCaisses, derniere? } (null si l'un des nombres manque)
function btCaissesPour(n, par) { const f = caisseEntier(n); const p = caisseEntier(par); if (!(f > 0) || !(p > 0)) return null; const c = Math.ceil(f / p); const d = f - (c - 1) * p; return { nbCaisses: c, ...(d !== p ? { derniere: d } : {}) }; }
/* lignes saisies [{ format, nbCaisses, par, derniere }] (une ligne sans caisses est laissée de côté : ces flacons gardent leur rangement) →
   { formats } | { msg, champ } ; contenance de la référence reprise format par format */
function btRangFormatsNorm(db, L, refId) {
  const out = []; const vus = {};
  for (let i = 0; i < (L || []).length; i += 1) {
    const x = L[i] || {}; const ch = `rangement.formats.${i}`; if ([x.nbCaisses, x.derniere].every((v) => v === undefined || v === null || String(v).trim() === '')) continue;
    if (x.format && !tirageFormat(x.format)) return { msg: 'Format inconnu.', champ: `${ch}.nbCaisses` }; if (vus[x.format]) return { msg: 'Ce format est déjà saisi.', champ: `${ch}.nbCaisses` }; vus[x.format] = 1;
    const n = caisseEntier(x.nbCaisses); if (!(n >= 1 && n <= CAISSES_NB_MAX)) return { msg: 'Indiquez le nombre de caisses (nombre entier).', champ: `${ch}.nbCaisses` };
    let par = caisseEntier(x.par); if ((par === null || par === undefined) && refId) par = caisseContenance(db, refId, x.format);
    if (!(par >= 1 && par <= CAISSE_PAR_MAX)) return { msg: 'Indiquez le nombre de flacons par caisse (nombre entier).', champ: `${ch}.par` };
    const d0 = caisseEntier(x.derniere); const der = d0 === null || d0 === undefined ? par : d0; if (!(der >= 1 && der <= par)) return { msg: `La dernière caisse contient de 1 à ${fmt(par)} flacons.`, champ: `${ch}.derniere` };
    out.push({ format: x.format, nbCaisses: n, par, ...(der !== par ? { derniere: der } : {}) });
  }
  return { formats: out };
}
// rangement porté par un tas d'un format donné : celui de son format quand les caisses sont détaillées, sinon celui de l'opération ; c = rangement gardé
function btRangPour(rg, format, c) { if (!rg) return c; if (!rg.parF) return rg; const p = rg.parF[format || '']; return p ? { cond: rg.cond, caisse: rg.caisse, ref: rg.ref, par: p } : c; }
// flacons pris par une étape : format par format quand les caisses sont détaillées
function btEtapePrendre(t, op, n, F, rangs) {
  const L = btRangFormats(btRangementDe(op)); if (!L.length || F.format) return btTasPrendre(t, n, F, rangs, 'peu');
  return L.flatMap((x) => btTasPrendre(t, btCaissesFlacons(x), { ...F, format: x.format }, rangs, 'peu'));
}
// contrôle des caisses par format : dispo(format) → flacons de ce format ; exact = tous les flacons du format (tirage)
function btRangFormatsControle(r, dispo, exact) {
  const L = Array.isArray(r && r.formats) ? r.formats : [];
  for (let i = 0; i < L.length; i += 1) { const x = L[i]; const f = btCaissesFlacons(x); const d = dispo(x.format); const nom = btFormatNom(x.format) || 'Autre format';
    if (exact ? f !== d : f > d + 1e-9) return { msg: exact ? `${nom} : les caisses contiennent ${fmt(f)} flacons pour ${fmt(d)} flacons tirés.` : `${nom} : les caisses contiennent ${fmt(f)} flacons pour ${fmt(d)} flacons disponibles à cette date.`, champ: 'rangement.formats', format: x.format }; }
  return null;
}

/* ---------- caisses par emplacement ---------- */
const EMPLACEMENT_MOBILES = ['palette', 'caisse', 'gyropalette', 'pupitre'];
const emplacementMobile = (e) => !!e && EMPLACEMENT_MOBILES.includes(e.genre || '');
const caisseCleNom = (db, c) => ((c.ref && caisseRefDe(db, c.ref)) || {}).nom || caisseTypeNom(c.caisse);
// { par { place: { n (caisses), nb (flacons), types [{ cle, nom, n, nb }] } }, total(id) (sous-emplacements compris), sans }
function emplacementsCaisses(db, R) {
  const m = {}; const enfants = {}; emplacements(db).forEach((e) => { (enfants[e.parentId || ''] = enfants[e.parentId || ''] || []).push(e.id); });
  Object.values((R && R.tir) || {}).forEach((t) => btTas(t).forEach((c) => { const n = btTasCaisses(c); if (!n) return; const x = (m[c.place || ''] = m[c.place || ''] || {}); const k = `${c.caisse || 'autre'}|${c.ref || ''}`; const y = (x[k] = x[k] || { cle: k, nom: caisseCleNom(db, c), n: 0, nb: 0 }); y.n += n; y.nb += c.nb; }));
  // 0.181.0-alpha.1 : cartons rangés
  flaconsRanges(db, R).forEach((c) => { if (!c.cartons) return; const x = (m[c.place] = m[c.place] || {}); const y = (x['carton|'] = x['carton|'] || { cle: 'carton|', nom: 'Cartons', n: 0, nb: 0 }); y.n += c.cartons; y.nb += c.nb; });
  const plat = (o) => { const types = Object.values(o).sort((a, b) => frCompareNum(a.nom, b.nom)); return { n: sum(types, (x) => x.n), nb: sum(types, (x) => x.nb), types }; };
  const total = (id) => { const o = {}; const va = (i, p) => { Object.values(m[i] || {}).forEach((x) => { const y = (o[x.cle] = o[x.cle] || { cle: x.cle, nom: x.nom, n: 0, nb: 0 }); y.n += x.n; y.nb += x.nb; }); if (p < 20) (enfants[i] || []).forEach((k) => va(k, p + 1)); }; va(id, 0); return plat(o); };
  return { par: Object.fromEntries(Object.keys(m).map((k) => [k, plat(m[k])])), total, sans: m[''] ? plat(m['']) : { n: 0, nb: 0, types: [] } };
}
const emplacementsTropCaisses = (db, R) => { const o = emplacementsCaisses(db, R); return emplacements(db).filter((e) => num(e.capaciteCaisses) > 0 && o.total(e.id).n > num(e.capaciteCaisses)).map((e) => ({ id: e.id, chemin: emplacementChemin(db, e.id), n: o.total(e.id).n, capacite: num(e.capaciteCaisses) })); };
// palettes, et tout emplacement qui porte lui-même des caisses : [{ e, chemin, n, nb, types, capacite, libres }]
function palettesEtat(db, R) {
  const O = emplacementsCaisses(db, R); const L = emplacements(db).filter((e) => (O.par[e.id] || {}).n || (e.genre === 'palette' && !e.masque)).map((e) => { const t = O.total(e.id); const capacite = num(e.capaciteCaisses) > 0 ? num(e.capaciteCaisses) : null; return { e, chemin: emplacementChemin(db, e.id), n: t.n, nb: t.nb, types: t.types, capacite, libres: capacite === null ? null : capacite - t.n }; });
  return { lignes: L.sort((a, b) => frCompareNum(a.chemin, b.chemin)), sans: O.sans };
}
// capacité en caisses saisie : { v } (undefined = aucune) | { msg }
function emplacementCaissesLire(v0) { const v = String(v0 === null || v0 === undefined ? '' : v0).trim(); if (!v) return { v: undefined }; const n = caisseEntier(v); return n !== null && n >= 0 && n <= CAISSES_NB_MAX ? { v: n || undefined } : { msg: 'Capacité invalide (nombre entier de caisses).' }; }
// trace d'un emplacement rangé ailleurs (chemins lisibles même si un emplacement disparaît) ; e = emplacement déjà modifié
const EMPLACEMENT_DEPL_MAX = 200;
function emplacementTracer(db, e, de, date, uid) { const vers = emplacementChemin(db, e.id); if (de === vers) return; e.deplacements = [...(Array.isArray(e.deplacements) ? e.deplacements : []), { date: isoValide(date) ? date : todayISO(), de, vers, par: uid || '' }].slice(-EMPLACEMENT_DEPL_MAX); }
const emplacementDeplacements = (e) => (Array.isArray(e && e.deplacements) ? e.deplacements : []).filter((x) => x && x.date).slice().sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
/* palette, caisse-palette, pupitre ou gyropalette rangé ailleurs avec tout son contenu : les flacons gardent leur emplacement (la palette),
   c'est elle qui change de place */
function emplacementDeplacer(db, id, s, uid) {
  const e = emplacementDe(db, id); if (!e) return fail('Emplacement introuvable.'); if (!isoValide(s && s.date)) return fail('Indiquez la date.', { champ: 'date' });
  if (s.date > todayISO()) return fail('La date du déplacement est dans le futur.', { champ: 'date' });
  if (String(s.parentId || '') === String(e.parentId || '') && (s.parentId || !s.siteId || s.siteId === e.siteId)) return fail('Choisissez un autre endroit : c’est déjà là qu’il est rangé.', { champ: 'parentId' });
  return emplacementSave(db, { nom: e.nom, parentId: s.parentId || '', siteId: s.siteId || e.siteId, date: s.date }, id, uid);
}

/* ---------- plan de cave : emplacements dessinés sur les plans des bâtiments ---------- */
const planEmpId = (f) => (String((f && f.cle) || '').startsWith('emp:') ? String(f.cle).slice(4) : '');
const planEmpFormes = (p) => planListe(p, 'formes').filter((f) => planEmpId(f));
// plans d'un site, ceux qui portent le plus d'emplacements d'abord
const plansCave = (db, siteId) => plansLieux(db, siteId).map((p) => ({ p, n: new Set(planEmpFormes(p).map((f) => f.cle)).size })).sort((a, b) => b.n - a.n);
const PLAN_FLACONS_THEMES = [{ id: 'remplissage', label: 'Remplissage' }, { id: 'stade', label: 'État des flacons' }, { id: 'lot', label: 'Lots' }];
const PLAN_REMPLI_CLASSES = [{ id: 'vide', label: 'Vide', couleur: '#9AA39B' }, { id: 'peu', label: 'Moins de la moitié', couleur: '#8FB8A0' }, { id: 'moitie', label: 'De la moitié à 90 %', couleur: '#3E8E4E' }, { id: 'plein', label: 'Plein (90 % et plus)', couleur: '#C07A2C' }, { id: 'depasse', label: 'Capacité dépassée', couleur: '#B3372F' }, { id: 'sans', label: 'Flacons, capacité inconnue', couleur: '#2F6FB3' }];
function planRempliClasse(nb, cap, n, capC) { if (!(nb > 0)) return 'vide'; const T = [cap > 0 ? nb / cap : null, capC > 0 ? n / capC : null].filter((x) => x !== null); if (!T.length) return 'sans'; const k = Math.max(...T); return k > 1 ? 'depasse' : k >= 0.9 ? 'plein' : k >= 0.5 ? 'moitie' : 'peu'; }
// couleurs des états : celle du stade, sauf si elle se confond avec celle d'un autre état du plan (dégradés de violet d'origine) → palette des plans
function planCouleursStades(db, S) {
  const out = {}; const pris = []; const rvb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16)); const proche = (a, b) => rvb(a).reduce((n, x, i) => n + Math.abs(x - rvb(b)[i]), 0) < 110;
  S.forEach((s) => { let c = stadeColor(db, s); if (!/^#[0-9a-f]{6}$/i.test(c) || pris.some((x) => proche(x, c))) c = PLAN_LIEUX_COULEURS.slice(1).find((x) => !pris.some((y) => proche(y, x))) || planLieuCouleurRang(pris.length); pris.push(c); out[s] = c; }); return out;
}
/* état d'un plan : { formes [{ f, id, e, nom, chemin, nb, caisses, capacite, capaciteCaisses, pct, lots [{ lotId, nb }], stades [{ stade, nb }],
   classe, couleur, contient (d'autres emplacements dessinés), reste (flacons qui ne sont dans aucun d'eux), cherche }], classes [{ id, label, couleur, n, lot? }], hors [{ id, chemin, nb }]
   (flacons rangés hors de tout dessin du plan), sans (flacons sans emplacement), cherche [ids] } ; o = { theme, lotId } */
function planFlaconsEtat(db, R, p, o) {
  const O = o || {}; const theme = PLAN_FLACONS_THEMES.some((x) => x.id === O.theme) ? O.theme : 'remplissage'; const occ = emplacementsOccupation(db, R); const cai = emplacementsCaisses(db, R); const F = planEmpFormes(p); const dess = new Set(F.map(planEmpId)); const rg = btRangs(db); const memo = {};
  const etat = (id) => { if (memo[id]) return memo[id]; const L = {}; const S = {}; [id, ...emplacementDescendants(db, id)].forEach((k) => ((occ.par[k] || {}).tas || []).forEach((c) => { L[c.lotId] = (L[c.lotId] || 0) + c.nb; S[c.stade] = (S[c.stade] || 0) + c.nb; }));
    memo[id] = { nb: sum(Object.values(L)), lots: Object.keys(L).map((k) => ({ lotId: k, nb: L[k] })).sort((a, b) => b.nb - a.nb), stades: Object.keys(S).map((k) => ({ stade: k, nb: S[k] })).sort((a, b) => (hasNum(rg[a.stade]) ? rg[a.stade] : -1) - (hasNum(rg[b.stade]) ? rg[b.stade] : -1)) }; return memo[id]; };
  const code = (l) => ((R.lots || {})[l] || {}).code || l; const lots = [...new Set(F.flatMap((f) => etat(planEmpId(f)).lots.map((x) => x.lotId)))].sort((a, b) => frCompareNum(code(a), code(b)));
  const cs = planCouleursStades(db, stadeList(db).map((s) => s.id).filter((s) => F.some((f) => etat(planEmpId(f)).stades.some((x) => x.stade === s)))); const cl = {}; const compte = (id, label, couleur, x) => { cl[id] = cl[id] || { id, label, couleur, n: 0, ...x }; return cl[id]; };
  const resteDe = (id) => ((occ.par[id] || {}).nb || 0) + sum(emplacementEnfants(db, id), (k) => (dess.has(k.id) ? 0 : resteDe(k.id)));
  const formes = F.map((f) => {
    const id = planEmpId(f); const e = emplacementDe(db, id); if (!e) return { f, id, e: null, nom: '', chemin: '', nb: 0, caisses: 0, lots: [], stades: [], classe: '', couleur: '#9AA39B', contient: false, cherche: false };
    const x = etat(id); const c = cai.total(id); const cap = num(e.capacite) > 0 ? num(e.capacite) : null; const capC = num(e.capaciteCaisses) > 0 ? num(e.capaciteCaisses) : null; let K = null;
    if (theme === 'remplissage') { const d = PLAN_REMPLI_CLASSES.find((y) => y.id === planRempliClasse(x.nb, cap, c.n, capC)); K = compte(d.id, d.label, d.couleur); }
    else if (!x.nb) K = compte('vide', PLAN_REMPLI_CLASSES[0].label, PLAN_REMPLI_CLASSES[0].couleur);
    else if (theme === 'stade') { const s = x.stades.slice().sort((a, b) => b.nb - a.nb)[0].stade; K = compte(`s:${s}`, stadeLabel(db, s) || '—', cs[s] || stadeColor(db, s), { stade: s }); }
    else { const l = x.lots[0].lotId; K = compte(`l:${l}`, code(l), planLieuCouleurRang(lots.indexOf(l)), { lot: l }); }
    return { f, id, e, nom: e.nom, chemin: emplacementChemin(db, id), nb: x.nb, caisses: c.n, capacite: cap, capaciteCaisses: capC, pct: cap ? x.nb / cap : null, lots: x.lots, stades: x.stades, classe: K.id, couleur: K.couleur, contient: emplacementDescendants(db, id).some((k) => dess.has(k)), reste: resteDe(id), cherche: !!O.lotId && x.lots.some((y) => y.lotId === O.lotId) };
  });
  // une classe se compte par emplacement (jamais deux fois un emplacement dessiné en plusieurs parties, ni celui qui en contient d'autres)
  const vus = new Set(); formes.forEach((x) => { if (!x.e || x.contient || vus.has(x.id)) return; vus.add(x.id); cl[x.classe].n += 1; });
  const ordre = theme === 'remplissage' ? PLAN_REMPLI_CLASSES.map((x) => x.id) : null; const classes = Object.values(cl).filter((x) => x.n).sort((a, b) => (ordre ? ordre.indexOf(a.id) - ordre.indexOf(b.id) : (a.id === 'vide' ? 1 : 0) - (b.id === 'vide' ? 1 : 0) || frCompareNum(a.label, b.label)));
  const surPlan = (id) => emplacementLignee(db, id).some((e) => dess.has(e.id));
  const hors = Object.keys(occ.par).filter((k) => k && occ.par[k].nb > 0 && (emplacementDe(db, k) || {}).siteId === p.siteId && !surPlan(k)).map((k) => ({ id: k, chemin: emplacementChemin(db, k), nb: occ.par[k].nb, cherche: !!O.lotId && occ.par[k].tas.some((c) => c.lotId === O.lotId) })).sort((a, b) => frCompareNum(a.chemin, b.chemin));
  // d'abord les emplacements qui en contiennent d'autres, puis du plus grand au plus petit : le plus petit se touche toujours
  formes.sort((a, b) => (a.contient ? 0 : 1) - (b.contient ? 0 : 1) || b.f.w * b.f.h - a.f.w * a.f.h);
  return { theme, formes, classes, hors, sans: occ.sans };
}
// où est un lot : [{ place, chemin, nb, caisses, siteId, plan (plan qui le montre, '' sinon) }]
function lotOuEstIl(db, R, lotId) {
  const t = ((R && R.tir) || {})[lotId]; const P = plansLieux(db).map((p) => ({ id: p.id, s: new Set(planEmpFormes(p).map(planEmpId)) })); const n = {}; btTas(t).forEach((c) => { n[c.place || ''] = (n[c.place || ''] || 0) + btTasCaisses(c); });
  const PL = btParPlace(db, t).slice(); flaconsRanges(db, R).filter((c) => c.lotId === lotId).forEach((c) => { const x = PL.find((y) => y.place === c.place); if (x) PL[PL.indexOf(x)] = { ...x, nb: x.nb + c.nb }; else PL.push({ place: c.place, chemin: emplacementChemin(db, c.place), nb: c.nb }); n[c.place] = (n[c.place] || 0) + (c.cartons || 0); }); // 0.181.0-alpha.1 : flacons finis du lot
  return PL.map((x) => { const L = emplacementLignee(db, x.place); let plan = ''; for (let i = L.length - 1; i >= 0 && !plan; i -= 1) plan = (P.find((y) => y.s.has(L[i].id)) || {}).id || ''; return { place: x.place, chemin: x.chemin, nb: x.nb, caisses: n[x.place || ''] || 0, siteId: L.length ? L[0].siteId : '', plan }; });
}
// sous-emplacements d'un emplacement dessiné, pas encore sur ce plan
const planEmpReste = (db, p, id) => { const d = new Set(planEmpFormes(p).map(planEmpId)); return emplacementEnfants(db, id).filter((e) => !e.masque && !d.has(e.id)); };
/* partage du dessin d'un emplacement en ses sous-emplacements : rangs lignes (sens 'h' : de gauche à droite) ou rangs colonnes (sens 'v' : de haut
   en bas), dans l'ordre des noms. Tout ou rien. */
function planEmpRepartir(db, planId, id, o, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); const f = planEmpFormes(p).find((x) => planEmpId(x) === id); if (!f) return fail('Dessinez d’abord cet emplacement sur le plan.');
  const E = planEmpReste(db, p, id); if (!E.length) return fail('Tous ses sous-emplacements sont déjà sur ce plan.'); const rangs = caisseEntier(o && o.rangs); if (!(rangs >= 1 && rangs <= 20)) return fail('Indiquez un nombre de rangées (1 à 20).', { champ: 'rangs' });
  if (planListe(p, 'formes').length + E.length > PLAN_FORMES_MAX) return fail(`Au plus ${PLAN_FORMES_MAX} dessins par plan.`);
  const R = Math.min(rangs, E.length); const N = Math.ceil(E.length / R); const v = !!(o && o.sens === 'v'); const c = planCadre(f); const r = planRatio(p); const mx = Math.min(c.w * 0.06, 0.012); const my = Math.min(c.h * 0.06, 0.012 * r); const haut = Math.min(c.h * 0.2, 0.03 * r); // place du nom
  const w = (c.w - 2 * mx) / (v ? R : N); const h = (c.h - 2 * my - haut) / (v ? N : R); if (w * 0.9 < PLAN_FORME_MIN || h * 0.9 < PLAN_FORME_MIN) return fail('Le dessin est trop petit pour autant de sous-emplacements : agrandissez-le sur le plan, ou changez le nombre de rangées.', { champ: 'rangs' });
  const av = p.formes; for (let i = 0; i < E.length; i += 1) { const a = Math.floor(i / N); const b = i % N; const x = planFormeSave(db, planId, { cle: `emp:${E[i].id}`, x: c.x + mx + (v ? a : b) * w + w * 0.05, y: c.y + my + haut + (v ? b : a) * h + h * 0.05, w: w * 0.9, h: h * 0.9 }, uid, maintenant); if (!x.ok) { p.formes = av; return x; } }
  return okr({ n: E.length });
}
// emplacement posé sur le plan : dans le dessin de celui qui le contient, sinon à une place libre ; ensuite déplacé dans l'éditeur des plans
function planEmpPlacer(db, planId, id, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); const e = emplacementDe(db, id); if (!e || e.siteId !== p.siteId) return fail('Emplacement introuvable.'); if (planEmpFormes(p).some((f) => planEmpId(f) === id)) return fail('Cet emplacement est déjà sur ce plan.');
  const L = emplacementLignee(db, id).slice(0, -1).reverse(); const par = L.map((x) => planEmpFormes(p).find((f) => planEmpId(f) === x.id)).find(Boolean); const c = par ? planCadre(par) : { x: 0.02, y: 0.02, w: 0.96, h: 0.96 }; const w = Math.max(PLAN_FORME_MIN, c.w * (par ? 0.3 : 0.2)); const h = Math.max(PLAN_FORME_MIN, c.h * (par ? 0.3 : 0.2));
  const pris = planListe(p, 'formes').filter((f) => !par || f.id !== par.id).filter((f) => !(planEmpId(f) && emplacementLignee(db, id).some((x) => x.id === planEmpId(f)))); let q = null;
  for (let j = 0; j < 12 && !q; j += 1) for (let i = 0; i < 12 && !q; i += 1) { const x = c.x + (c.w - w) * (i / 11); const y = c.y + (c.h - h) * (j / 11); if (!pris.some((f) => x < f.x + f.w && f.x < x + w && y < f.y + f.h && f.y < y + h)) q = { x, y }; }
  return planFormeSave(db, planId, { cle: `emp:${id}`, ...(q || { x: c.x + (c.w - w) / 2, y: c.y + (c.h - h) / 2 }), w, h }, uid, maintenant);
}
// droits : un profil de la Cave change les plans seulement pour y placer des emplacements de flacons
function planChangeEmpSeul(avant, apres) {
  const A = plansLieux({ plansLieux: avant }); const B = plansLieux({ plansLieux: apres }); if (A.length !== B.length) return false; const nu = (p) => JSON.stringify({ ...p, formes: planListe(p, 'formes').filter((f) => !planEmpId(f)), maj: '', par: '' });
  return B.every((p) => { const o = A.find((x) => x.id === p.id); return !!o && nu(o) === nu(p); });
}
