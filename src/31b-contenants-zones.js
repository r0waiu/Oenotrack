/* ============ CONTENANTS : documents, fûts, création en lot, zones du plan (0.72.0-alpha.1) ============
   Choix validés par l'exploitation :
   - documents joints aux équipements ET aux contenants (même liste de catégories : fiche technique, alimentarité, notice, conformité,
     rapport de contrôle…), classés (catégorie modifiable), ouverts et téléchargés depuis la fiche ; cible { type: 'contenant', id } ;
   - bloc « Fût » (contenants en bois) : `c.fut = { essence, origine, chauffe, grain, premierVin }` — le tonnelier est le fabricant ;
     nombre de vins calculé d'après le millésime du premier vin, corrigeable en changeant ce millésime ;
   - création en lot de contenants identiques (tous les types) : préfixe + n° (noms déjà pris sautés) ou liste de noms, tout ou rien ;
   - zone d'un contenant : `c.zoneId` (zone du site), `'aucune'` (hors zone choisi), absent = déduite du plan (centre du dessin dans le
     rectangle enregistré de la zone ; zones dessinées avant 0.72 et zones réglées à la main) ;
   - zone automatique par défaut (`zone.mode` absent ou 'auto') : l'encadré suit ses contenants ; glisser ou redimensionner à la souris →
     `mode: 'manuel'` (gardée telle quelle), déplacer la zone emmène ses contenants ; « Ajuster aux contenants » la remet en automatique.
   Rétrocompatibilité : champs ajoutés seulement ; une version antérieure garde `zoneId`, `fut`, `mode` (Object.assign) et dessine le
   rectangle enregistré, réécrit à chaque recalage pour lui ressembler. */

/* ---------- documents du matériel (équipements et contenants) ---------- */
const MATERIEL_DOC_CATS = [['ft', 'Fiche technique'], ['alimentarite', 'Certificat d’aptitude au contact alimentaire (alimentarité)'], ['notice', 'Notice d’utilisation, d’entretien'], ['conformite', 'Certificat de conformité'], ['controle', 'Rapport de contrôle'], ['verification', 'Certificat de vérification, étalonnage'], ['facture', 'Facture, garantie'], ['contrat', 'Contrat d’entretien'], ['photo', 'Photo'], ['autre', 'Autre document']];
// 0.198.0-alpha.1 (audit E-m5) : type d'un fichier joint d'après son nom (« FDS … », « BL 24118 »), parmi les types permis ici ; sinon le type
// proposé — jamais quand la personne a choisi le type elle-même
const DOC_CATS_MOTS = [[/\b(?:fds|sds|msds)\b|donnees de securite|safety data/, ['fds']], [/\bft\b|fiche tech|technical data/, ['ft', 'fiche_technique']], [/\bbl\b|\bdae\b|\bbon\b/, ['bon']], [/\bfactures?\b|\binvoice\b/, ['facture']],
  [/\banalyses?\b|\bbulletins?\b/, ['certificat_lot', 'analyse']], [/alimentarite|contact alimentaire/, ['alimentarite', 'contact']], [/\bnotice\b/, ['notice']], [/\bcertificats?\b|\battestations?\b/, ['certificat', 'conformite', 'certif']]];
function docCatDevine(cats, nom, defaut) {
  const ids = (cats || []).map((c) => c[0]); const t = norm(nom).replace(/\.[a-z0-9]{2,5}$/, '').replace(/[^a-z0-9]+/g, ' ').trim();
  for (const [re, L] of DOC_CATS_MOTS) if (re.test(t)) { const c = L.find((x) => ids.includes(x)); if (c) return c; }
  return defaut;
}
const DOC_CAT_MAX = 40;
// classer un document joint : nouvelle catégorie (identifiant court, inconnu accepté pour une catégorie d'une version plus récente)
function docCategorieSet(db, docId, cat) {
  const d = (db.docs || []).find((x) => x && x.id === docId); if (!d) return fail('Document introuvable.');
  const c = String(cat == null ? '' : cat).trim(); if (!c || c.length > DOC_CAT_MAX || !/^[\w-]+$/.test(c)) return fail('Catégorie de document invalide.');
  d.cat = c; return okr();
}
// documents rangés par catégorie, dans l'ordre de la liste (catégories inconnues à la fin) ; archivés exclus
function docsParCategorie(docs, cats) {
  const L = (docs || []).filter((d) => d && !d.archive); const ordre = (cats || []).map((c) => c[0]);
  const ids = uniq([...ordre.filter((k) => L.some((d) => d.cat === k)), ...L.map((d) => d.cat || 'autre').filter((k) => !ordre.includes(k))]);
  return ids.map((cat) => ({ cat, docs: L.filter((d) => (d.cat || 'autre') === cat).sort((a, b) => String(b.date || '').localeCompare(String(a.date || ''))) }));
}
const contDocs = (db, id) => (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'contenant' && d.cible.id === id);

/* ---------- fûts ---------- */
const FUT_ESSENCES = [['chene_fr', 'Chêne français'], ['chene_am', 'Chêne américain'], ['chene_eu', 'Chêne d’Europe centrale et de l’Est'], ['acacia', 'Acacia'], ['chataignier', 'Châtaignier'], ['cerisier', 'Cerisier'], ['autre', 'Autre essence']];
const FUT_CHAUFFES = [['legere', 'Chauffe légère'], ['moyenne', 'Chauffe moyenne'], ['moyenne_plus', 'Chauffe moyenne +'], ['forte', 'Chauffe forte'], ['sans', 'Sans chauffe']];
const FUT_GRAINS = [['extra_fin', 'Grain extra-fin'], ['fin', 'Grain fin'], ['moyen', 'Grain moyen'], ['gros', 'Gros grain']];
const FUT_ORIGINE_MAX = 60;
// contenant en bois : forme fût ou foudre, ou matière à finition « bois » (demi-muid, tonneau… ajoutés par l'exploitation)
function contEstBois(db, c) {
  if (!c) return false; const t = ((db.lists && db.lists.typesContenant) || []).find((x) => x.id === c.type); const f = (t && t.forme) || '';
  const m = ((db.lists && db.lists.matieres) || []).find((x) => x.id === c.matiere);
  return f === 'fut' || f === 'foudre' || !!(m && m.finition === 'bois');
}
// caractéristiques d'un fût : valeurs connues gardées, inconnues (version plus récente) gardées telles quelles ; rien → null
function futSpec(s) {
  if (!s || typeof s !== 'object') return null; const o = {};
  const choix = (k, L) => { const v = String(s[k] == null ? '' : s[k]).trim(); if (v && (L.some((x) => x[0] === v) || /^[\w-]{1,30}$/.test(v))) o[k] = v; };
  choix('essence', FUT_ESSENCES); choix('chauffe', FUT_CHAUFFES); choix('grain', FUT_GRAINS);
  const or = String(s.origine == null ? '' : s.origine).trim().slice(0, FUT_ORIGINE_MAX); if (or) o.origine = or;
  if (s.premierVin != null && String(s.premierVin).trim() !== '') { const a = parseInt(String(s.premierVin).trim(), 10); if (!(a >= 1900 && a <= 2100)) return { erreur: 'Millésime du premier vin : une année, par exemple 2024.' }; o.premierVin = a; }
  return Object.keys(o).length ? o : null;
}
// millésime du vin qui entre ou vient d'entrer en fût : celui de l'année à partir d'août (vendanges), sinon celui de l'année précédente
const futAnneeRef = (date) => { const d = String(date || todayISO()); const a = parseInt(d.slice(0, 4), 10) || new Date().getFullYear(); return parseInt(d.slice(5, 7), 10) >= 8 ? a : a - 1; };
// nombre de vins logés AVANT le millésime de référence (0 = fût neuf) ; null sans millésime du premier vin
function futNbVins(c, date) { const p = c && c.fut && num(c.fut.premierVin); if (!p) return null; return Math.max(0, futAnneeRef(date) - p); }
const futVinsTexte = (n) => (n == null ? '' : n === 0 ? 'neuf' : n === 1 ? '1 vin' : `${n} vins`);
const futLib = (L, id) => ((L.find((x) => x[0] === id) || [id, id || ''])[1]);
function futResume(c, date) {
  const f = (c && c.fut) || {}; const n = futNbVins(c, date);
  return [f.essence ? futLib(FUT_ESSENCES, f.essence) : '', f.origine || '', f.chauffe ? futLib(FUT_CHAUFFES, f.chauffe).toLowerCase() : '', f.grain ? futLib(FUT_GRAINS, f.grain).toLowerCase() : '', futVinsTexte(n)].filter(Boolean).join(' · ');
}

/* ---------- zones du plan ---------- */
const ZONE_AUCUNE = 'aucune'; const ZONE_HORS = '_hors'; // ZONE_HORS : choix « Hors zone » du filtre (jamais enregistré dans un contenant)
const ZONE_MARGE = { cote: 20, haut: 34, bas: 20 };
const zoneAuto = (z) => !!z && z.mode !== 'manuel';
const zoneRect = (z) => ({ x: num(z.x), y: num(z.y), w: num(z.w), h: num(z.h) });
const siteDe = (db, siteId) => (db.sites || []).find((s) => s && s.id === siteId);
// centre du dessin d'un contenant (sans l'étiquette), position donnée ou enregistrée
function contCentre(db, c, pos) { const t = tileSize(db, c); const p = pos || { x: num(c.x), y: num(c.y) }; return { x: p.x + t.w / 2, y: p.y + t.sh / 2 }; }
const dansRect = (p, r) => p.x >= r.x && p.x <= r.x + r.w && p.y >= r.y && p.y <= r.y + r.h;
// zone d'un contenant : choisie (zone du site), « aucune », sinon déduite du plan (zone d'avant 0.72 ou réglée à la main dont le
// rectangle enregistré contient le centre du dessin ; la plus petite si plusieurs) ; '' = hors zone
function contZoneId(db, c) {
  if (!c) return ''; if (c.compDe) { const p = (db.contenants || []).find((x) => x && x.id === c.compDe); if (p && !p.compDe) return contZoneId(db, p); } // 0.144.0-alpha.1 : zone du cadre
  if (c.zoneId === ZONE_AUCUNE) return '';
  const st = siteDe(db, c.siteId); const zones = (st && st.zones) || [];
  if (c.zoneId && zones.some((z) => z && z.id === c.zoneId)) return c.zoneId;
  if (c.x == null || c.y == null) return '';
  const p = contCentre(db, c); const cand = zones.filter((z) => z && (z.mode == null || z.mode === 'manuel') && dansRect(p, zoneRect(z)));
  if (!cand.length) return ''; cand.sort((a, b) => num(a.w) * num(a.h) - num(b.w) * num(b.h)); return cand[0].id;
}
const contZoneChoisie = (c) => !!(c && c.zoneId); // zone choisie (ou « aucune ») plutôt que déduite
function zoneMembres(db, siteId, zoneId) { return (db.contenants || []).filter((c) => c && c.siteId === siteId && contZoneId(db, c) === zoneId); }
// encadré affiché : zone automatique → autour de ses contenants (archivés exclus s'il en reste d'autres), marges comprises, sur la grille ;
// zone manuelle ou sans contenant → rectangle enregistré ; pos(c) = position affichée (glisser-déposer en cours)
function zoneCadre(db, siteId, z, pos) {
  const r = zoneRect(z); if (!zoneAuto(z)) return { ...r, auto: false };
  let M = zoneMembres(db, siteId, z.id).filter((c) => c.x != null && c.y != null && !contPlanExclu(c)); const actifs = M.filter((c) => c.statut !== 'archive'); if (actifs.length) M = actifs;
  if (!M.length) return { ...r, auto: true, vide: true };
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  M.forEach((c) => { const p = (pos && pos(c)) || { x: num(c.x), y: num(c.y) }; const t = tileSize(db, c); x0 = Math.min(x0, p.x); y0 = Math.min(y0, p.y); x1 = Math.max(x1, p.x + t.w); y1 = Math.max(y1, p.y + t.h); });
  const x = Math.max(0, Math.floor((x0 - ZONE_MARGE.cote) / GRID) * GRID); const y = Math.max(0, Math.floor((y0 - ZONE_MARGE.haut) / GRID) * GRID);
  const w = Math.max(60, Math.ceil((x1 + ZONE_MARGE.cote - x) / GRID) * GRID); const h = Math.max(40, Math.ceil((y1 + ZONE_MARGE.bas - y) / GRID) * GRID);
  return { x, y, w, h, auto: true };
}
// recalage enregistré (pour les versions antérieures et la déduction) : les contenants déduits d'une zone automatique y sont fixés
// (zoneId), puis son rectangle prend l'encadré calculé ; la zone reçoit `mode: 'auto'` (plus de déduction : seuls ses contenants choisis)
function zonesRecaler(db, siteId) {
  const st = siteDe(db, siteId); if (!st || !Array.isArray(st.zones)) return 0; let n = 0;
  const membres = new Map(st.zones.filter((z) => z && zoneAuto(z)).map((z) => [z.id, zoneMembres(db, siteId, z.id)]));
  st.zones.forEach((z) => {
    if (!z || !zoneAuto(z)) return; const M = membres.get(z.id) || [];
    M.forEach((c) => { if (c.zoneId !== z.id) c.zoneId = z.id; });
    if (z.mode !== 'auto') z.mode = 'auto';
    if (!M.length) return; const k = zoneCadre(db, siteId, z);
    if (k.x !== num(z.x) || k.y !== num(z.y) || k.w !== num(z.w) || k.h !== num(z.h)) { Object.assign(z, { x: k.x, y: k.y, w: k.w, h: k.h }); n += 1; }
  });
  return n;
}
function zonesRecalerTous(db) { (db.sites || []).forEach((s) => { if (s && (s.zones || []).length) zonesRecaler(db, s.id); }); }
// place libre pour un contenant dans une zone : d'abord dans la largeur de la zone (sous son titre), en descendant ; la zone suit
function freeSlotZone(db, siteId, z, w, h, exclure) {
  const rects = (db.contenants || []).filter((c) => c && c.siteId === siteId && c.x != null && c.y != null && !contPlanExclu(c) && !(exclure && exclure.has(c.id))).map((c) => { const t = tileSize(db, c); return { x: num(c.x), y: num(c.y), w: t.w, h: t.h }; });
  const k = zoneCadre(db, siteId, z); const x0 = k.x + ZONE_MARGE.cote; const largeur = Math.max(k.w - 2 * ZONE_MARGE.cote, w); const y0 = k.y + ZONE_MARGE.haut;
  for (let y = y0; y < y0 + 6000; y += GRID) for (let x = x0; x + w <= x0 + largeur; x += GRID) {
    if (!rects.some((r) => x < r.x + r.w + 14 && x + w + 14 > r.x && y < r.y + r.h + 14 && y + h + 14 > r.y)) return { x, y };
  }
  return { x: x0, y: y0 };
}
function contPlacerDansZone(db, c, zoneId) {
  const st = siteDe(db, c.siteId); const z = st && (st.zones || []).find((q) => q && q.id === zoneId); if (!z) return false;
  const t = tileSize(db, c); const p = freeSlotZone(db, c.siteId, z, t.w, t.h, new Set([c.id])); c.x = p.x; c.y = p.y; return true;
}
// zone choisie dans le formulaire d'un contenant : '' = déduite du plan (comme avant), ZONE_AUCUNE = hors zone, sinon zone du site
function contZoneNorm(db, siteId, v) {
  const s = String(v == null ? '' : v); if (!s) return { val: '' }; if (s === ZONE_AUCUNE) return { val: ZONE_AUCUNE };
  const st = siteDe(db, siteId); return st && (st.zones || []).some((z) => z && z.id === s) ? { val: s } : { erreur: 'Cette zone n’existe pas sur le site choisi.' };
}
// zone enregistrée : membres choisis (liste d'identifiants : les autres contenants qui y étaient choisis passent « hors zone »)
function zoneMembresSet(db, siteId, zoneId, ids) {
  const set = new Set((ids || []).map(String)); if (!siteDe(db, siteId)) return fail('Site introuvable.');
  const avant = new Set(zoneMembres(db, siteId, zoneId).map((c) => c.id));
  (db.contenants || []).forEach((c) => { if (!c || c.siteId !== siteId) return; if (set.has(c.id)) c.zoneId = zoneId; else if (avant.has(c.id)) c.zoneId = ZONE_AUCUNE; });
  return okr();
}
// glisser-déposer d'une zone : rectangle déplacé (mode manuel), ses contenants suivent
function zoneDeplacer(db, siteId, zoneId, x, y) {
  const st = siteDe(db, siteId); const z = st && (st.zones || []).find((q) => q && q.id === zoneId); if (!z) return fail('Zone introuvable.');
  const k = zoneCadre(db, siteId, z); const nx = Math.max(0, Math.round(num(x) / GRID) * GRID); const ny = Math.max(0, Math.round(num(y) / GRID) * GRID); const dx = nx - k.x; const dy = ny - k.y;
  const M = zoneMembres(db, siteId, zoneId);
  M.forEach((c) => { c.zoneId = zoneId; if (c.x != null && c.y != null) { c.x = Math.max(0, num(c.x) + dx); c.y = Math.max(0, num(c.y) + dy); } });
  Object.assign(z, { x: nx, y: ny, w: k.w, h: k.h, mode: 'manuel' });
  zonesRecaler(db, siteId); return okr();
}
// redimensionnement à la souris : mode manuel ; les contenants déduits gardent leur zone (fixés avant que le rectangle change)
function zoneRedimensionner(db, siteId, zoneId, w, h) {
  const st = siteDe(db, siteId); const z = st && (st.zones || []).find((q) => q && q.id === zoneId); if (!z) return fail('Zone introuvable.');
  const k = zoneCadre(db, siteId, z); zoneMembres(db, siteId, zoneId).forEach((c) => { c.zoneId = zoneId; });
  Object.assign(z, { x: k.x, y: k.y, w: Math.max(60, Math.round(num(w) / GRID) * GRID), h: Math.max(40, Math.round(num(h) / GRID) * GRID), mode: 'manuel' });
  return okr();
}
// « ↺ Ajuster aux contenants » : la zone redevient automatique
function zoneAjuster(db, siteId, zoneId) {
  const st = siteDe(db, siteId); const z = st && (st.zones || []).find((q) => q && q.id === zoneId); if (!z) return fail('Zone introuvable.');
  zoneMembres(db, siteId, zoneId).forEach((c) => { c.zoneId = zoneId; }); z.mode = 'auto'; zonesRecaler(db, siteId); return okr();
}
// contenant déposé sur le plan : dans une autre zone → il y entre ; hors de toute zone → il garde une zone automatique (qui le suit)
// et quitte une zone manuelle dont il sort
function contDeposer(db, id, x, y) {
  const c = (db.contenants || []).find((k) => k && k.id === id); if (!c) return fail('Contenant introuvable.');
  const st = siteDe(db, c.siteId); const zones = ((st && st.zones) || []).filter(Boolean);
  const avant = contZoneId(db, c); const cadres = zones.map((z) => ({ z, k: zoneCadre(db, c.siteId, z) }));
  const nx = Math.max(0, Math.round(num(x) / GRID) * GRID); const ny = Math.max(0, Math.round(num(y) / GRID) * GRID);
  const p = contCentre(db, c, { x: nx, y: ny }); const sous = cadres.filter(({ k }) => dansRect(p, k)).sort((a, b) => a.k.w * a.k.h - b.k.w * b.k.h);
  c.x = nx; c.y = ny;
  if (sous.length && sous[0].z.id !== avant) c.zoneId = sous[0].z.id;
  else if (!sous.length && avant) { const za = zones.find((z) => z.id === avant); if (zoneAuto(za)) c.zoneId = avant; else c.zoneId = ZONE_AUCUNE; }
  else if (sous.length && avant && !c.zoneId) c.zoneId = avant;
  // les autres contenants déduits restent dans leur zone (fixés) avant le recalage
  zones.forEach((z) => { if (zoneAuto(z)) zoneMembres(db, c.siteId, z.id).forEach((m) => { if (!m.zoneId) m.zoneId = z.id; }); });
  zonesRecaler(db, c.siteId); return okr();
}
// 0.72.0-alpha.2 — ranger un ou plusieurs contenants (menu « ⋯ », fiche, sélection multiple) : val = zone du site, ZONE_AUCUNE (hors
// zone) ou '' (selon sa place sur le plan). Vers une zone : chaque contenant qui n'y était pas y est placé (place libre sous son titre).
// Hors zone : un contenant resté dans l'encadré d'une zone en est sorti (place libre hors des zones). Tout ou rien.
function contsZoneSet(db, ids, val) {
  const L = uniq((Array.isArray(ids) ? ids : [ids]).map(String)).map((id) => (db.contenants || []).find((c) => c && c.id === id));
  if (!L.length) return fail('Aucun contenant choisi.'); if (L.some((c) => !c)) return fail('Contenant introuvable.');
  const v = String(val == null ? '' : val); const sites = uniq(L.map((c) => c.siteId));
  if (v && v !== ZONE_AUCUNE) {
    if (sites.length > 1) return fail('Ces contenants sont sur plusieurs sites : une zone ne regroupe que des contenants d’un même site.', { champ: 'zoneId' });
    const n = contZoneNorm(db, sites[0], v); if (n.erreur) return fail(n.erreur, { champ: 'zoneId' });
  }
  // les autres contenants déduits restent dans leur zone (fixés) avant tout déplacement
  sites.forEach((sid) => { const st = siteDe(db, sid); ((st && st.zones) || []).filter((z) => z && zoneAuto(z)).forEach((z) => zoneMembres(db, sid, z.id).forEach((m) => { if (!m.zoneId) m.zoneId = z.id; })); });
  let n = 0;
  L.forEach((c) => {
    const avant = contZoneId(db, c);
    if (!v) { if (c.zoneId !== undefined) { delete c.zoneId; n += 1; } return; }
    if (v === ZONE_AUCUNE) { if (c.zoneId !== ZONE_AUCUNE) { c.zoneId = ZONE_AUCUNE; n += 1; } return; }
    if (avant === v && c.zoneId === v) return;
    c.zoneId = v; n += 1; if (avant !== v || c.x == null || c.y == null) contPlacerDansZone(db, c, v);
  });
  sites.forEach((sid) => zonesRecaler(db, sid));
  if (v === ZONE_AUCUNE) L.forEach((c) => {
    if (c.x == null || c.y == null) return; const st = siteDe(db, c.siteId); const zones = ((st && st.zones) || []).filter(Boolean);
    const p = contCentre(db, c); if (!zones.some((z) => dansRect(p, zoneCadre(db, c.siteId, z)))) return;
    const t = tileSize(db, c); const rects = [...(db.contenants || []).filter((k) => k && k !== c && k.siteId === c.siteId && k.x != null && k.y != null && !contPlanExclu(k)).map((k) => { const tk = tileSize(db, k); return { x: num(k.x), y: num(k.y), w: tk.w, h: tk.h }; }), ...zones.map((z) => zoneCadre(db, c.siteId, z))];
    const q = freeSlot(rects, t.w, t.h); c.x = q.x; c.y = q.y;
  });
  sites.forEach((sid) => zonesRecaler(db, sid));
  return okr({ n });
}
/* ---------- contenants masqués du plan (0.127.0-alpha.1) ----------
   Demande de l'exploitation : « masquer des cuves sur un plan (bien dans la liste mais pas apparaissant dans le plan de cuverie) ».
   Choix validés : « liste et cartes » (seul le plan dessiné ne les montre plus, à l'écran et à l'impression) et « toute l'équipe »
   (`contenants[].horsPlan`, gardé dans la base et synchronisé ; false = remis sur le plan). Un contenant masqué garde sa place, sa zone
   et tout le reste ; il ne compte plus dans l'encadré de sa zone et ne retient plus de place. Remis sur le plan : à sa place si elle
   est libre, sinon à une place libre (dans sa zone s'il en a une). Une version antérieure le dessine sur le plan et garde le champ. */
const contHorsPlan = (c) => !!(c && c.horsPlan === true);
const contsHorsPlan = (db, siteId) => (db.contenants || []).filter((c) => c && contHorsPlan(c) && (!siteId || siteId === 'all' || c.siteId === siteId));
function contPlaceLibre(db, c) {
  if (c.x == null || c.y == null) return false; const t = tileSize(db, c);
  return !(db.contenants || []).some((k) => { if (!k || k === c || k.siteId !== c.siteId || k.x == null || k.y == null || contHorsPlan(k)) return false; const tk = tileSize(db, k); return num(c.x) < num(k.x) + tk.w && num(c.x) + t.w > num(k.x) && num(c.y) < num(k.y) + tk.h && num(c.y) + t.h > num(k.y); });
}
function contsPlanMasquer(db, ids, masquer) {
  const L = uniq((Array.isArray(ids) ? ids : [ids]).map(String)).map((id) => (db.contenants || []).find((c) => c && c.id === id));
  if (!L.length) return fail('Aucun contenant choisi.'); if (L.some((c) => !c)) return fail('Contenant introuvable.');
  const sites = uniq(L.map((c) => c.siteId)); let n = 0;
  // les contenants déduits d'une zone y restent (fixés) avant que son encadré change
  sites.forEach((sid) => { const st = siteDe(db, sid); ((st && st.zones) || []).filter((z) => z && zoneAuto(z)).forEach((z) => zoneMembres(db, sid, z.id).forEach((m) => { if (!m.zoneId) m.zoneId = z.id; })); });
  L.forEach((c) => {
    if (masquer) { if (!contHorsPlan(c)) { c.horsPlan = true; n += 1; } return; }
    if (!contHorsPlan(c)) return; c.horsPlan = false; n += 1;
    if (contPlaceLibre(db, c)) return; const z = contZoneId(db, c);
    if (z && contPlacerDansZone(db, c, z)) return;
    const st = siteDe(db, c.siteId); const zones = ((st && st.zones) || []).filter(Boolean); const t = tileSize(db, c);
    const rects = [...(db.contenants || []).filter((k) => k && k !== c && k.siteId === c.siteId && k.x != null && k.y != null && !contPlanExclu(k)).map((k) => { const tk = tileSize(db, k); return { x: num(k.x), y: num(k.y), w: tk.w, h: tk.h }; }), ...zones.map((q) => zoneCadre(db, c.siteId, q))];
    const q = freeSlot(rects, t.w, t.h); c.x = q.x; c.y = q.y;
  });
  sites.forEach((sid) => zonesRecaler(db, sid));
  return okr({ n });
}
// filtre par zone (vue de l'appareil) : identifiants des zones choisies et/ou ZONE_HORS ; liste vide = site entier
function zonesFiltreNorm(db, siteId, sel) {
  const st = siteDe(db, siteId); const ids = new Set(((st && st.zones) || []).filter(Boolean).map((z) => z.id));
  return uniq((Array.isArray(sel) ? sel : []).map(String).filter((x) => x === ZONE_HORS || ids.has(x)));
}
function contDansZones(db, c, sel) { if (!sel || !sel.length) return true; const z = contZoneId(db, c); return z ? sel.includes(z) : sel.includes(ZONE_HORS); }
function zonesFiltrees(db, siteId, sel) { const st = siteDe(db, siteId); const Z = ((st && st.zones) || []).filter(Boolean); return sel && sel.length ? Z.filter((z) => sel.includes(z.id)) : Z; }

/* ---------- création en lot ---------- */
const CONT_LOT_MAX = 200; const CONT_NOM_MAX = 60;
// noms en série : préfixe + n° (complété de zéros) + suffixe ; un nom déjà pris est sauté et la série continue jusqu'au nombre demandé
function contNomsSerie(db, o) {
  const pre = String((o && o.prefixe) || ''); const suf = String((o && o.suffixe) || ''); const n = Math.round(num(o && o.nombre));
  const debut = Math.round(num(o && o.debut)); const ch = clamp(Math.round(num(o && o.chiffres)) || 1, 1, 6);
  if (!(n >= 1)) return { noms: [], sautes: [], erreur: 'Nombre de contenants : au moins 1.' };
  if (n > CONT_LOT_MAX) return { noms: [], sautes: [], erreur: `Au plus ${CONT_LOT_MAX} contenants à la fois.` };
  const noms = []; const sautes = []; let k = Number.isFinite(debut) ? debut : 1; let garde = 0;
  while (noms.length < n && garde < n + 5000) {
    garde += 1; const nom = `${pre}${String(Math.max(0, k)).padStart(ch, '0')}${suf}`.trim(); k += 1;
    if (nameTaken(db.contenants || [], nom, null) || noms.some((x) => norm(x) === norm(nom))) sautes.push(nom); else noms.push(nom);
  }
  return { noms, sautes };
}
// liste de noms collée (un par ligne, ou séparés par « ; ») ; lignes vides ignorées
function contNomsListe(texte) { return String(texte || '').split(/\r?\n|;/).map((x) => x.trim()).filter(Boolean); }
// contrôle d'une liste de noms : doublons dans la liste, noms déjà pris, longueur
function contNomsControle(db, noms) {
  const L = (noms || []).map((x) => String(x || '').trim()).filter(Boolean);
  if (!L.length) return { ok: false, msg: 'Indiquez au moins un nom.' };
  if (L.length > CONT_LOT_MAX) return { ok: false, msg: `Au plus ${CONT_LOT_MAX} contenants à la fois.` };
  const longs = L.filter((x) => x.length > CONT_NOM_MAX); if (longs.length) return { ok: false, msg: `Nom trop long (${CONT_NOM_MAX} caractères au plus) : « ${longs[0]} ».` };
  const vus = new Set(); const doubles = []; L.forEach((x) => { const k = norm(x).trim(); if (vus.has(k)) doubles.push(x); vus.add(k); });
  if (doubles.length) return { ok: false, msg: `Nom en double dans la liste : « ${doubles[0]} ».` };
  const pris = L.filter((x) => nameTaken(db.contenants || [], x, null));
  if (pris.length) return { ok: false, msg: `Déjà utilisé : ${pris.slice(0, 5).map((x) => `« ${x} »`).join(', ')}${pris.length > 5 ? ` (+${pris.length - 5})` : ''}.`, pris };
  return { ok: true, noms: L };
}
// création de plusieurs contenants identiques : caractéristiques communes s (comme contSave), un nom chacun ; tout ou rien
function contsCreerLot(db, s, noms) {
  const k = contNomsControle(db, noms); if (!k.ok) return fail(k.msg, { champ: 'noms' });
  const ids = [];
  const V = Array.isArray(s.compVolumes) && s.compVolumes.length ? s.compVolumes : null; const b = { ...s }; delete b.compVolumes; // 0.181.0-alpha.1 : mêmes compartiments pour tous
  for (const nom of k.noms) { const r = contSave(db, { ...b, nom, ...(V ? { compartiments: compartimentsSerie(nom, V) } : {}) }, null); if (!r.ok) return r; ids.push(r.id); }
  return okr({ ids, n: ids.length });
}

/* ---------- 0.97.0-alpha.1 — type de contenant « Belon » (demande de l'exploitation) ----------
   Type d'origine d'une base neuve (DEFAULT_LISTS : forme « cuve verticale »). Base existante : ajouté une seule fois à l'ouverture
   (normalizeDb), trace settings.typeBelon097 = { version, id, ajoute } sans date (même trace sur tous les appareils) ; un type déjà nommé
   « Belon » par l'exploitation est repris (aucun doublon) ; retiré ensuite, il ne revient pas. Une version antérieure garde type et trace. */
const TYPE_BELON_ID = 'belon';
const TYPE_BELON_TRACE = 'typeBelon097';
function typeBelonAssurer(db) {
  if (!db || typeof db !== 'object') return db;
  const S = db.settings && typeof db.settings === 'object' ? db.settings : {};
  if (S[TYPE_BELON_TRACE]) return db;
  const L = db.lists && Array.isArray(db.lists.typesContenant) ? db.lists.typesContenant.filter((x) => x && typeof x === 'object') : [];
  let t = L.find((x) => x.id === TYPE_BELON_ID) || L.find((x) => norm(String(x.label || '')).trim() === 'belon');
  const ajoute = !t;
  if (ajoute) { t = { id: TYPE_BELON_ID, label: 'Belon', forme: 'cuve' }; db.lists = { ...(db.lists || {}), typesContenant: [...L, t] }; }
  db.settings = { ...S, [TYPE_BELON_TRACE]: { version: '0.97.0-alpha.1', id: t.id, ajoute } };
  return db;
}
