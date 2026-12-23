/* ============ FOND DU PLAN DE CUVERIE (0.164.0-alpha.1) ============
   Demande de l'exploitation du 23/12/2026 : « faire de même pour le plan de cuverie, qui est séparé ». Choix validé : murs redessinés en fond,
   zones proposées, cuves reconnues à cocher — une cuve du même nom est remise à sa place, une autre est créée ; rien ne change sans accord.
   Données : db.plansCuverie = [{ id: 'pc-<site>', siteId, ratio, x, y, w (place du fond sur le plan de cuverie, en points du plan), visible (false =
   masqué), docId?, docNetId?, murs, ouvertures, reperes, echelle, fond, fondVue (16cr), par, le, maj }] — un fond par site, le même identifiant
   sur tous les appareils. Le fond ne change jamais la place d'une cuve ni d'une zone, sauf la proposition de l'IA acceptée. */
const PLAN_CUV_W_MIN = 400; const PLAN_CUV_W_MAX = 6000;
const plansCuverie = (db) => (Array.isArray(db && db.plansCuverie) ? db.plansCuverie : []).filter((p) => p && p.id);
const planCuverieDe = (db, siteId) => plansCuverie(db).find((p) => p.siteId === siteId) || null;
const planCuverieCadre = (p) => { const w = Math.min(PLAN_CUV_W_MAX, Math.max(PLAN_CUV_W_MIN, num(p && p.w) || PLAN_W)); return { x: Math.max(0, num(p && p.x)), y: Math.max(0, num(p && p.y)), w, h: w / planRatio(p) }; };
const planCuverieVisible = (p) => !!(p && p.visible !== false && ((p.docId && p.fondVue !== 'masque') || planTrace(p)));
// place d'origine d'un fond : autour de ce qui est déjà sur le plan du site
function planCuverieEtendue(db, siteId) { let r = 0; (db.contenants || []).filter((c) => c && c.siteId === siteId && c.x != null && !contPlanExclu(c)).forEach((c) => { r = Math.max(r, num(c.x) + tileSize(db, c).w); }); const s = siteDe(db, siteId); ((s && s.zones) || []).filter(Boolean).forEach((z) => { const k = zoneCadre(db, siteId, z); r = Math.max(r, k.x + k.w); }); return r; }
function planCuverieSave(db, siteId, s, uid, maintenant) {
  if (!siteDe(db, siteId)) return fail('Site introuvable.', { champ: 'siteId' }); if (!Array.isArray(db.plansCuverie)) db.plansCuverie = []; let p = planCuverieDe(db, siteId);
  if (!p) { p = { id: `pc-${siteId}`, siteId, ratio: PLAN_RATIO_DEFAUT, x: 10, y: 10, w: Math.round(Math.max(PLAN_W - 40, planCuverieEtendue(db, siteId) + 20) / GRID) * GRID, le: maintenant || new Date().toISOString() }; db.plansCuverie.push(p); }
  if (s.ratio !== undefined) p.ratio = Math.min(5, Math.max(0.2, num(s.ratio) || PLAN_RATIO_DEFAUT)); if (s.docId !== undefined) planFondPoser(p, s);
  if (s.visible !== undefined) { if (s.visible) delete p.visible; else p.visible = false; }
  if (s.w !== undefined || s.x !== undefined || s.y !== undefined) { const g = (v) => Math.round(v / GRID) * GRID; const k = planCuverieCadre({ ...p, ...s }); p.x = g(k.x); p.y = g(k.y); p.w = g(k.w); }
  planLieuxTouche(p, uid, maintenant); return okr({ id: p.id });
}
function planCuverieDelete(db, siteId) {
  const p = planCuverieDe(db, siteId); if (!p) return fail('Plan introuvable.'); const docs = (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'planCuverie' && d.cible.id === p.id).map((d) => d.id);
  db.plansCuverie = db.plansCuverie.filter((x) => x !== p); if (docs.length) db.docs = db.docs.filter((d) => !d || !docs.includes(d.id)); return okr({ docs });
}
// ---------- proposition de l'IA : zones et contenants rapprochés de ceux du site ----------
const planCuvNom = (s) => norm(String(s || '')).replace(/\b(cuve|n°|no|numero)\b/g, ' ').replace(/[^a-z0-9]+/g, '').replace(/([a-z])0+(\d)/g, '$1$2').replace(/^0+(\d)/, '$1');
function planCuverieType(db, forme) { const T = ((db.lists || {}).typesContenant || []).filter((t) => t && !t.masque); const f = forme === 'fut' ? 'fut' : 'cuve'; return (T.find((t) => typeFormeDe(t) === f) || T[0] || {}).id || ''; }
function planCuverieMatiere(db, forme) { const M = ((db.lists || {}).matieres || []).filter((t) => t && !t.masque); return ((forme === 'fut' ? M.find((m) => m.finition === 'bois') : M.find((m) => m.finition === 'metal')) || M[0] || {}).id || ''; }
/* → { zones: [{ …, id (zone du site du même nom), on }], contenants: [{ …, id, etat: 'ici' | 'ailleurs' | 'nouveau', type, volMax (L, texte), on }] } */
function planCuverieProposer(db, siteId, T) {
  const s = siteDe(db, siteId); const Zs = ((s && s.zones) || []).filter(Boolean); const pris = new Set();
  const zones = (T.zones || []).map((z) => { const x = Zs.find((q) => !pris.has(q.id) && norm(q.label).trim() === norm(z.nom).trim()); if (x) pris.add(x.id); return { ...z, id: x ? x.id : '', on: true }; });
  const C = (db.contenants || []).filter((c) => c && c.statut !== 'archive' && !c.compDe); const vus = new Set();
  const cherche = (nom) => { const n = norm(nom).trim(); const k = planCuvNom(nom); const L = C.filter((c) => !vus.has(c.id)); return L.find((c) => c.siteId === siteId && norm(c.nom).trim() === n) || (k ? (L.filter((c) => c.siteId === siteId && planCuvNom(c.nom) === k).length === 1 ? L.find((c) => c.siteId === siteId && planCuvNom(c.nom) === k) : null) : null) || L.find((c) => norm(c.nom).trim() === n) || null; };
  const contenants = (T.contenants || []).map((x) => { const c = cherche(x.nom); if (c) vus.add(c.id); const etat = !c ? 'nouveau' : c.siteId === siteId ? 'ici' : 'ailleurs'; return { ...x, id: etat === 'ici' ? c.id : '', nom: c ? c.nom : x.nom, etat, type: planCuverieType(db, x.forme), volMax: x.volumeHL ? String(Math.round(x.volumeHL * 100)) : '', on: etat !== 'ailleurs' }; });
  return { zones, contenants };
}
// ce que la proposition ne cite pas : contenants dessinés et zones du site ; ids = identifiants ou noms retenus
function planCuverieAutres(db, siteId, zids, ids) {
  const s = siteDe(db, siteId); const conts = (db.contenants || []).filter((c) => c && c.siteId === siteId && c.x != null && c.y != null && !contPlanExclu(c) && c.statut !== 'archive' && !ids.includes(c.id) && !ids.includes(c.nom)); const zones = ((s && s.zones) || []).filter((z) => z && !zids.includes(z.id)); return { conts, zones, n: conts.length };
}
function planCuverieEcarter(db, siteId, k, A) {
  const Z = A.zones.map((z) => ({ z, c: zoneCadre(db, siteId, z) })); const X = [...A.conts.map((c) => num(c.x)), ...Z.map((q) => q.c.x)]; const Y = [...A.conts.map((c) => num(c.y)), ...Z.map((q) => q.c.y)]; const g = (v) => Math.max(0, Math.round(v / GRID) * GRID); const dx = g(k.x) - Math.min(...X); const dy = g(k.y + k.h + 30) - Math.min(...Y);
  A.conts.forEach((c) => { if (!c.zoneId) c.zoneId = contZoneId(db, c) || ZONE_AUCUNE; }); A.conts.forEach((c) => { c.x = g(num(c.x) + dx); c.y = g(num(c.y) + dy); }); Z.forEach(({ z, c }) => { z.x = g(c.x + dx); z.y = g(c.y + dy); }); zonesRecaler(db, siteId);
}
// largeur du fond pour que deux contenants voisins ne se recouvrent pas (chaque dessin garde sa taille, les murs s'écartent)
function planCuverieLargeur(db, p, L) {
  const r = planRatio(p); let w = PLAN_CUV_W_MIN * 1.5; const T = L.map((x) => ({ x, t: tileSize(db, { type: x.type, volMax: num(x.volMax) || 3000, ...(x.c || {}) }) }));
  for (let i = 0; i < T.length; i += 1) for (let j = i + 1; j < T.length; j += 1) { const a = T[i]; const b = T[j]; const dx = Math.abs(a.x.x - b.x.x); const dy = Math.abs(a.x.y - b.x.y) / r; const k = Math.min(dx > 0.002 ? ((a.t.w + b.t.w) / 2 + 8) / dx : Infinity, dy > 0.002 ? ((a.t.h + b.t.h) / 2 + 8) / dy : Infinity); if (Number.isFinite(k)) w = Math.max(w, k); }
  return Math.min(PLAN_CUV_W_MAX, Math.ceil(Math.max(w, L.length ? 0 : num(p.w) || PLAN_W) / GRID) * GRID);
}
/* proposition retenue, tout ou rien : tracé, zones (rectangle autour du contour, réglé à la main), contenants remis à leur place ou créés.
   o = { murs, reperes, echelle, remplacer, ecarter (les contenants et les zones absents de la proposition sont rangés sous le plan, dans la même
   disposition) } */
function planCuverieAppliquer(db, siteId, T, o, zones, contenants, uid, maintenant) {
  const p = planCuverieDe(db, siteId); if (!p) return fail('Plan introuvable.'); const Z = (zones || []).filter((x) => x.on); const C = (contenants || []).filter((x) => x.on && x.etat !== 'ailleurs');
  if (!(o.murs || o.reperes || o.echelle || Z.length || C.length)) return fail('Cochez au moins une partie du dessin.');
  const av = JSON.stringify([db.contenants, db.sites, p]); const annule = (r) => { const [a, b, c] = JSON.parse(av); db.contenants = a; db.sites = b; db.plansCuverie = db.plansCuverie.map((x) => (x && x.id === c.id ? c : x)); return r; };
  for (const x of C) if (x.etat === 'nouveau') { if (!String(x.nom || '').trim()) return fail('Donnez un nom à chaque contenant à créer.', { champ: `contenants.${x.i}.nom` }); if (!(num(x.volMax) > 0)) return fail(`Indiquez la capacité de « ${x.nom} », ou décochez-le.`, { champ: `contenants.${x.i}.volMax` }); }
  if (o.murs || o.reperes || o.echelle) { const r = planTraceAppliquer(db, p.id, T, o, [], uid, maintenant); if (!r.ok) return annule(r); }
  if (C.length) { const w = planCuverieLargeur(db, p, C.map((x) => ({ ...x, c: x.id ? (db.contenants || []).find((c) => c.id === x.id) : null }))); if (w > num(p.w) || !Z.length) p.w = Math.max(w, Math.min(num(p.w) || PLAN_W, w * 1.6)); }
  const zAvant = new Map((db.contenants || []).filter((c) => c && c.siteId === siteId).map((c) => [c.id, contZoneId(db, c)])); // zones d'avant : celles de la proposition n'attrapent pas les contenants qu'elle ne cite pas
  const k = planCuverieCadre(p); let zn = 0; let place = 0; let crees = 0; const zid = {};
  for (const z of Z) { const x = k.x + z.x * k.w; const y = k.y + z.y * k.h; const s = siteDe(db, siteId); const old = z.id ? (s.zones || []).find((q) => q && q.id === z.id) : null; const r = zoneSave(db, siteId, { ...(old ? { id: old.id, couleur: old.couleur } : { couleur: PLAN_LIEUX_COULEURS[((s.zones || []).length + 7) % PLAN_LIEUX_COULEURS.length] }), label: z.nom, x, y, w: z.w * k.w, h: z.h * k.h, mode: 'manuel' }); if (!r.ok) return annule(r); zid[z.i] = r.id; zn += 1; }
  const hors = o.ecarter ? planCuverieAutres(db, siteId, Object.values(zid), C.map((x) => x.id || x.nom)) : null; if (hors && hors.n) hors.conts.forEach((c) => { if (!c.zoneId) c.zoneId = zAvant.get(c.id) || ZONE_AUCUNE; });
  for (const x of C) {
    let id = x.id; if (!id) { const r = contSave(db, { nom: x.nom, type: x.type || planCuverieType(db, x.forme), matiere: x.matiere || planCuverieMatiere(db, x.forme), volMax: num(x.volMax), siteId }, null); if (!r.ok) return annule({ ...r, champ: `contenants.${x.i}.nom` }); id = r.id || db.contenants[db.contenants.length - 1].id; crees += 1; } else place += 1;
    const c = db.contenants.find((q) => q.id === id); const t = tileSize(db, c); if (c.horsPlan === true) c.horsPlan = false; delete c.zoneId; c.x = 0; c.y = 0;
    const r = contDeposer(db, id, k.x + x.x * k.w - t.w / 2, k.y + x.y * k.h - t.sh / 2); if (!r.ok) return annule(r); }
  if (o.murs && p.docId) p.fondVue = 'masque'; // le tracé remplace l'image (« Visible » la remontre)
  const autres = o.ecarter ? planCuverieAutres(db, siteId, Object.values(zid), C.map((x) => x.id || x.nom)) : { n: 0 }; if (autres.n) planCuverieEcarter(db, siteId, k, autres);
  planLieuxTouche(p, uid, maintenant); return okr({ zones: zn, places: place, crees, ecartes: autres.n });
}
