/* ============ PLANS DES LIEUX (0.162.0-alpha.1) — Paramètres › Lieux ============
   Demandes de l'exploitation du 22/12/2026 : « proposer d'importer un plan et le personnaliser », « le plan de cuverie reste indépendant (l'espace
   y est occupé autrement, à cause des cuves et des fûts) », « des zones du même nom peuvent être séparées sur la carte (des bureaux) ». Choix
   validés : plan importé (photo, scan, PDF) servant de fond, lieux dessinés dessus, pièces proposées par l'IA à cocher ; autant de plans par
   site qu'on veut (par niveau, par bâtiment…).
   Données : db.plansLieux = [{ id, siteId, nom, ratio (largeur ÷ hauteur), docId? (image du fond, db.docs cible { type: 'planLieux', id }),
   formes: [{ id, cle, x, y, w, h (parts de 0 à 1 du plan), couleur? }], par, le, maj }]. `cle` désigne un lieu : 'nett:<zone de nettoyage>',
   'zone:<site>:<zone du plan de cave>', 'emp:<emplacement>', 'local:<local>' ; plusieurs formes peuvent porter la même (parties séparées d'un
   même lieu). Une forme ne change jamais le plan de cuverie, et le plan de cuverie ne change jamais une forme. */
const PLANS_LIEUX_MAX = 60; const PLAN_FORMES_MAX = 300; const PLAN_FORME_MIN = 0.015; const PLAN_RATIO_DEFAUT = 1.5;
const PLAN_LIEUX_COULEURS = ['#8454B3', '#B3372F', '#C07A2C', '#5F7A8A', '#3E8E4E', '#A88B2D', '#6E8B3D', '#2F6FB3', '#1E9AA0', '#7A5A3A', '#77808A', '#C2589B'];
const PLAN_LIEUX_TYPES = { nett: 'Zone de nettoyage', local: 'Pièce', element: 'Élément à nettoyer', zone: 'Cuves et fûts', emp: 'Flacons', site: 'Site entier', equip: 'Matériel', cont: 'Contenant' }; // 0.164.0-alpha.1 : d'après l'usage
const planLieuTypeNom = (db, x) => PLAN_LIEUX_TYPES[x && x.type === 'local' && lieuGenre(locauxDe(db).find((l) => l && `local:${l.id}` === x.cle)) === 'element' ? 'element' : x && x.type] || '';
const plansLieux = (db, siteId) => (Array.isArray(db && db.plansLieux) ? db.plansLieux : []).filter((p) => p && p.id && (!siteId || p.siteId === siteId));
const planLieuxDe = (db, id) => plansLieux(db).find((p) => p.id === id) || null;
// lieux et éléments qu'on peut dessiner sur les plans d'un site : pièces et éléments du site (ou sans site), zones du plan de cave, emplacements
// (0.166.0-alpha.1 : plus de zone de nettoyage, qui n'est que le type d'un lieu ; 16cu sépare les deux couches)
// o.tous (0.175.0-alpha.1) : aussi les travées, piles, palettes… déjà posées sur un plan de cave
function lieuxDessinables(db, siteId, o) {
  const L = locauxDe(db).filter((l) => l && !l.masque && !l.elementDe && !(l.place && hygPlace(db, l.place)) && (!elemSites(db, l).length || elemSites(db, l).includes(siteId))).map((l) => ({ cle: `local:${l.id}`, type: 'local', nom: l.label, zone: hygLocalLieu(db, l) }));
  const P = hygPlaces(db).filter((p) => p.type !== 'site' && p.siteId === siteId).map((p) => ({ cle: p.cle, type: p.type, nom: p.nom, zone: hygPlaceLieu(db, p.cle) }));
  if (o && o.tous) { const K = new Set(P.map((x) => x.cle)); emplacements(db).forEach((e) => { const cle = `emp:${e.id}`; if (e.siteId === siteId && !e.masque && !K.has(cle)) P.push({ cle, type: 'emp', nom: emplacementChemin(db, e.id), zone: hygPlaceLieu(db, cle) }); }); }
  return [...P, ...L];
}
// lieu d'une forme, même masqué ou d'un autre site ; null = supprimé depuis
function lieuDeCle(db, cle) {
  const [t, ...r] = String(cle || '').split(':'); const id = r.join(':');
  if (planPoseCle(cle)) return planPoseDe(db, cle); // 0.197.0-alpha.1 : matériel, contenant
  if (t === 'nett') { const z = hygListeItems(db, 'hygZones').find((x) => x.id === id && !hygListeSupprime(x)); return z ? { cle, type: t, nom: z.label, zone: id } : null; }
  if (t === 'local') { const l = locauxDe(db).find((x) => x && x.id === id); return l ? { cle, type: t, nom: l.label, zone: hygLocalLieu(db, l) } : null; }
  if (t === 'emp') { const e = (db.emplacements || []).find((x) => x && x.id === id); return e ? { cle, type: t, nom: emplacementChemin(db, id), zone: hygPlaceLieu(db, cle) } : null; }
  if (t === 'zone') { const s = (db.sites || []).find((x) => x && x.id === r[0]); const z = s && (s.zones || []).find((x) => x && x.id === r[1]); return z ? { cle, type: t, nom: z.label || '—', zone: hygPlaceLieu(db, cle) } : null; }
  return null;
}
// couleur d'une forme : la sienne, sinon celle de sa zone de nettoyage (même couleur pour toutes les parties d'un même lieu)
// 0.168.0-alpha.1 : au-delà de douze zones, une teinte plus foncée au lieu de la même couleur
const planLieuCouleurRang = (i) => { const n = PLAN_LIEUX_COULEURS.length; const c = PLAN_LIEUX_COULEURS[i % n]; return i < n ? c : impMele(c, i % (2 * n) < n ? '#ffffff' : '#000000', 0.62); };
function planFormeCouleur(db, f) {
  if (f && /^#[0-9a-f]{6}$/i.test(f.couleur || '')) return f.couleur;
  const l = lieuDeCle(db, f && f.cle); const Z = hygListeItems(db, 'hygZones').map((z) => z.id); const i = l && l.zone ? Z.indexOf(l.zone) : -1;
  return i >= 0 ? planLieuCouleurRang(i) : '#9AA39B';
}
// image du fond remplacée (0.164.0-alpha.1 : l'originale et, s'il y en a une, l'image nettoyée)
function planFondPoser(p, s) { if (s.docId) p.docId = s.docId; else delete p.docId; if (s.docId && s.docNetId) { p.docNetId = s.docNetId; p.fond = 'net'; } else { delete p.docNetId; delete p.fond; } delete p.fondVue; }
function planLieuxTouche(p, uid, maintenant) { p.maj = maintenant || new Date().toISOString(); if (uid) p.par = uid; }
function planLieuxSave(db, s, id, uid, maintenant) {
  const nom = String((s && s.nom) || '').trim().slice(0, 60); if (!nom) return fail('Donnez un nom au plan (rez-de-chaussée, cave, bâtiment B…).', { champ: 'nom' });
  const p0 = id ? planLieuxDe(db, id) : null; if (id && !p0) return fail('Plan introuvable.');
  const siteId = p0 ? p0.siteId : s.siteId; if (!(db.sites || []).some((x) => x && x.id === siteId)) return fail('Site introuvable.', { champ: 'siteId' });
  if (plansLieux(db, siteId).some((x) => x.id !== id && norm(x.nom).trim() === norm(nom).trim())) return fail(`Ce site a déjà un plan « ${nom} ».`, { champ: 'nom' });
  if (!Array.isArray(db.plansLieux)) db.plansLieux = []; if (!p0 && db.plansLieux.length >= PLANS_LIEUX_MAX) return fail(`Au plus ${PLANS_LIEUX_MAX} plans.`);
  let p = p0; if (!p) { p = { id: nid(db, 'pl'), siteId, nom, ratio: PLAN_RATIO_DEFAUT, formes: [], le: maintenant || new Date().toISOString() }; db.plansLieux.push(p); }
  p.nom = nom; if (s.ratio !== undefined) p.ratio = Math.min(5, Math.max(0.2, num(s.ratio) || PLAN_RATIO_DEFAUT));
  if (s.docId !== undefined) planFondPoser(p, s);
  planLieuxTouche(p, uid, maintenant); return okr({ id: p.id });
}
// plan supprimé : les lieux restent, l'image du fond part avec lui (docs = fichiers à effacer de l'appareil)
function planLieuxDelete(db, id) {
  const p = planLieuxDe(db, id); if (!p) return fail('Plan introuvable.');
  const docs = (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'planLieux' && d.cible.id === id).map((d) => d.id);
  db.plansLieux = db.plansLieux.filter((x) => x !== p); if (docs.length) db.docs = db.docs.filter((d) => !d || !docs.includes(d.id)); return okr({ docs });
}
// rectangle ramené dans le plan
function planCadre(r) {
  const b = (v, min, max) => Math.min(max, Math.max(min, Number.isFinite(v) ? v : min)); const a = (v) => Math.round(v * 10000) / 10000;
  const w = b(Number(r && r.w), PLAN_FORME_MIN, 1); const h = b(Number(r && r.h), PLAN_FORME_MIN, 1);
  return { x: a(b(Number(r && r.x), 0, 1 - w)), y: a(b(Number(r && r.y), 0, 1 - h)), w: a(w), h: a(h) };
}
function planFormeSave(db, planId, f, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); if (!Array.isArray(p.formes)) p.formes = [];
  const old = f && f.id ? p.formes.find((x) => x && x.id === f.id) : null; if (f && f.id && !old) return fail('Ce dessin n’existe plus sur le plan.');
  const cle = f.cle !== undefined ? f.cle : old && old.cle; if (!old || f.cle !== undefined) { if (!cle) return fail('Choisissez le lieu dessiné.', { champ: 'cle' }); if (!lieuDeCle(db, cle)) return fail('Lieu introuvable.', { champ: 'cle' }); if (lieuDeZone(cle) && !(old && old.cle === cle)) return fail('Une zone de nettoyage ne se dessine plus : dessinez un lieu et donnez-lui ce type de zone.', { champ: 'cle' }); }
  if (!old && p.formes.length >= PLAN_FORMES_MAX) return fail(`Au plus ${PLAN_FORMES_MAX} dessins par plan.`);
  const element = lieuEstElement(db, cle); const mode = !element ? '' : PLAN_ELEMENT_MODES[f.mode] ? f.mode : old ? old.mode || '' : ''; // 0.166.0-alpha.1 : repère ou contour d'un élément
  if (old && mode === 'contour' && old.mode === 'repere' && f.w === undefined && old.w <= PLAN_REPERE_COTE + 0.005) f = { ...f, ...planElementCadre(p, [old.x + old.w / 2, old.y + old.h / 2], 'contour') };
  let cad = planCadre({ ...(old || {}), ...f }); const n = { ...(old || { id: nid(db, 'fl') }), cle, ...cad };
  if (f.pts !== undefined) { if (f.pts) { const N = planPtsNorm(f.pts); if (!N) return fail('Contour trop petit : placez au moins trois points écartés.', { champ: 'pts' }); cad = planCadre(planPtsCadre(N)); Object.assign(n, { pts: N, ...cad }); } else delete n.pts; }
  else if (old && Array.isArray(old.pts)) n.pts = planFormePts({ ...old, pts: planFormePts(old), ...cad }); // 0.164.0-alpha.1 : le contour suit son cadre
  // 0.197.0-alpha.1 : numéro fixe et icône suivent l'élément (autre place du même élément), jamais un autre élément
  if (!old || old.cle !== cle) { const fr = p.formes.find((x) => x && x.cle === cle && x !== old); ['numero', 'icone'].forEach((k) => { if (fr && fr[k]) n[k] = fr[k]; else delete n[k]; }); }
  if (mode) n.mode = mode; else delete n.mode; if (mode === 'repere') delete n.pts;
  if (f.couleur !== undefined) { if (/^#[0-9a-f]{6}$/i.test(f.couleur || '')) n.couleur = f.couleur; else delete n.couleur; }
  p.formes = old ? p.formes.map((x) => (x === old ? n : x)) : [...p.formes, n]; planLieuxTouche(p, uid, maintenant); return okr({ id: n.id });
}
function planFormeDelete(db, planId, id, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p || !(p.formes || []).some((x) => x && x.id === id)) return fail('Ce dessin n’existe plus sur le plan.');
  p.formes = p.formes.filter((x) => !x || x.id !== id); planLieuxTouche(p, uid, maintenant); return okr();
}
// nombre de dessins d'un lieu, tous plans confondus
const lieuNbDessins = (db, cle) => sum(plansLieux(db), (p) => (p.formes || []).filter((f) => f && f.cle === cle).length);
// ---------- pièces proposées par l'IA : lues avec le tracé (16cr, iaPlanTraceLire) ----------
// pièces cochées : locaux créés une seule fois par nom (plusieurs dessins pour des parties séparées), tout ou rien
function planLieuxAppliquer(db, planId, pieces, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); if (!(pieces || []).length) return fail('Cochez au moins une pièce.');
  const av = { locaux: JSON.stringify((db.lists || {}).locaux || null), formes: p.formes }; const cles = {}; let crees = 0;
  const annule = (r) => { if (db.lists) { const L = JSON.parse(av.locaux); if (L) db.lists.locaux = L; else delete db.lists.locaux; } p.formes = av.formes; return r; };
  for (const x of pieces) {
    const k = norm(x.nom).trim(); let cle = x.cle || cles[k] || '';
    if (!cle) {
      const l = locauxDe(db).find((y) => y && norm(y.label).trim() === k); if (l) cle = `local:${l.id}`;
      else { const r = elemSave(db, { label: x.nom, genre: 'piece', lieux: [`site:${p.siteId}`], ...(x.zone ? { zones: [x.zone] } : {}) }); if (!r.ok) return annule(r); cle = `local:${r.id}`; crees += 1; }
    }
    cles[k] = cle; const r2 = planFormeSave(db, planId, { cle, x: x.x, y: x.y, w: x.w, h: x.h, ...(x.pts ? { pts: x.pts } : {}) }, uid, maintenant); if (!r2.ok) return annule(r2);
  }
  return okr({ n: pieces.length, crees });
}
