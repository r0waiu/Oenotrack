/* ============ PLANS DES BÂTIMENTS : LIEUX ET ÉLÉMENTS SÉPARÉS (0.166.0-alpha.1) — Paramètres › Lieux › Plans ============
   Demande de l'exploitation du 23/12/2026 : « des lieux / éléments à nettoyer et des zones de nettoyage […] que ceux-ci soient bien séparés sur
   le plan, afin de pouvoir mettre les éléments, les lieux (reliés à un type de zone) ». Choix validés : une zone de nettoyage n'est plus que le
   type (et la couleur) d'un lieu, elle ne se dessine plus ; celles déjà dessinées sont proposées en lieux, à valider ; un élément se montre par
   un repère numéroté ou par un contour en tirets, au choix, toujours au-dessus des lieux ; posé dans un lieu, le lien est proposé.
   Données : rien ne change de place. Un dessin reste dans plansLieux[].formes ; c'est un élément quand sa fiche en est un (lieuGenre, 16cs) ;
   formes[].mode = 'repere' | 'contour' (absent = contour, comme avant). Le numéro n'est jamais gardé (ordre des dessins du plan). Une version
   antérieure montre un repère comme un petit rectangle. */
const PLAN_ELEMENT_MODES = { repere: 'Repère numéroté', contour: 'Contour en tirets' };
const PLAN_REPERE_COTE = 0.04; const PLAN_CONTOUR_COTE = 0.14;
const lieuDeZone = (cle) => String(cle || '').startsWith('nett:');
// 0.197.0-alpha.1 : le matériel et les contenants posés sur un plan se dessinent comme les éléments (16cz)
function lieuEstElement(db, cle) { if (planPoseCle(cle)) return !!planPoseDe(db, cle); if (!String(cle || '').startsWith('local:')) return false; const l = locauxDe(db).find((x) => x && `local:${x.id}` === cle); return !!l && lieuGenre(l) === 'element'; }
const planElementMode = (f) => (f && f.mode === 'repere' ? 'repere' : 'contour');
// dessins d'un plan par couche : { lieux (dessins de lieux supprimés compris), elements, zones (zones de nettoyage dessinées avant 0.166) }
function planCouches(db, p) {
  const o = { lieux: [], elements: [], zones: [] }; planListe(p, 'formes').forEach((f) => { (lieuDeZone(f.cle) ? o.zones : lieuEstElement(db, f.cle) ? o.elements : o.lieux).push(f); }); return o;
}
// lieux et éléments qu'on peut poser sur les plans d'un site
const planLieuxChoix = (db, siteId, o) => lieuxDessinables(db, siteId, o).filter((x) => !lieuEstElement(db, x.cle));
const planElementsANettoyer = (db, siteId) => lieuxDessinables(db, siteId).filter((x) => lieuEstElement(db, x.cle));
const planElementsChoix = (db, siteId) => [...planElementsANettoyer(db, siteId), ...planPosesChoix(db, siteId)];
// numéros des éléments d'un plan : le même pour toutes les parties d'un élément
const planNumeros = (db, p) => planNumerosCalc(planCouches(db, p).elements); // 0.197.0-alpha.1 : numéros fixes d'abord (16cz)
// cadre d'un élément posé au point q : petit pour un repère, plus grand pour un contour (carré sur le plan)
function planElementCadre(p, q, mode) { const w = mode === 'contour' ? PLAN_CONTOUR_COTE : PLAN_REPERE_COTE; const h = Math.min(0.5, w * planRatio(p)); return planCadre({ x: q[0] - w / 2, y: q[1] - h / 2, w, h }); }
function planDedans(L, q) { let d = false; for (let i = 0, j = L.length - 1; i < L.length; j = i, i += 1) { const [a, b] = L[i]; const [c, e] = L[j]; if ((b > q[1]) !== (e > q[1]) && q[0] < ((c - a) * (q[1] - b)) / (e - b) + a) d = !d; } return d; }
// lieu dessiné sous un point : le plus petit quand plusieurs se recouvrent
function planLieuSous(db, p, q) {
  let b = null; planCouches(db, p).lieux.forEach((f) => { const L = planFormePts(f); if (!planDedans(L, q)) return; const l = lieuDeCle(db, f.cle); const a = planAire(p, L); if (l && (!b || a < b.a)) b = { a, l }; }); return b ? b.l : null;
}
const planFormeCentre = (f) => planCentre(planFormePts(f));
/* lien d'un élément avec le lieu où il est posé : { lieu, relie, ancien (seul endroit actuel, dessiné sur ce plan, où l'élément n'est plus) } ;
   null hors d'un lieu ou pour un lieu */
function planElementLien(db, p, f) {
  if (!f || planPoseCle(f.cle) || !lieuEstElement(db, f.cle)) return null; const lieu = planLieuSous(db, p, planFormeCentre(f)); if (!lieu) return null;
  const l = locauxDe(db).find((x) => `local:${x && x.id}` === f.cle); if (l.elementDe) return null; const K = elemCles(db, l); if (K.includes(lieu.cle)) return { lieu, relie: true, ancien: null };
  const c = planCouches(db, p); const A = K.length === 1 && !K[0].startsWith('site:') ? K[0] : ''; const la = A && c.lieux.some((x) => x.cle === A) && !c.elements.some((x) => x.cle === f.cle && (planLieuSous(db, p, planFormeCentre(x)) || {}).cle === A) ? lieuDeCle(db, A) : null;
  return { lieu, relie: false, ancien: la };
}
// élément relié au lieu où il est posé ; « Tout le site » laisse la place au lieu précis ; o.remplacer = à la place de l'ancien endroit
function planElementLier(db, planId, id, o) {
  const p = planLieuxDe(db, planId); const f = planListe(p, 'formes').find((x) => x.id === id); const k = f && planElementLien(db, p, f); if (!k) return fail('Posez d’abord l’élément dans un lieu dessiné sur le plan.'); if (k.relie) return okr({ lieu: k.lieu.nom });
  const l = locauxDe(db).find((x) => x && `local:${x.id}` === f.cle); const s = (elemLieu(db, k.lieu.cle) || {}).siteId || p.siteId; const K = elemCles(db, l).filter((c) => c !== `site:${s}` && !(o && o.remplacer && k.ancien && c === k.ancien.cle));
  const r = elemSave(db, { label: l.label, lieux: [...K, k.lieu.cle] }, l.id); return r.ok ? okr({ lieu: k.lieu.nom }) : r;
}
// place d'un élément ajouté depuis la liste : dans un de ses lieux dessinés, sinon au milieu ; décalé si un autre élément y est déjà
function planElementPlace(db, p, cle) {
  const l = locauxDe(db).find((x) => x && `local:${x.id}` === cle); const c = planCouches(db, p); const K = l ? elemCles(db, l) : []; const f = c.lieux.find((x) => K.includes(x.cle)); const q = f ? planFormeCentre(f) : [0.5, 0.5]; const L = f ? planFormePts(f) : null; const pas = PLAN_REPERE_COTE * 1.4; const P = c.elements.map(planFormeCentre);
  for (let r = 0; r < 6; r += 1) for (const [i, j] of r ? [[r, 0], [-r, 0], [0, r], [0, -r], [r, r], [-r, r], [r, -r], [-r, -r]] : [[0, 0]]) { const z = [q[0] + i * pas, q[1] + j * pas * planRatio(p)]; if (z[0] < 0.02 || z[0] > 0.98 || z[1] < 0.02 || z[1] > 0.98 || (L && !planDedans(L, z)) || P.some((x) => planDist(p, x, z) < pas * 0.9)) continue; return z; }
  return q;
}
// type de zone (zone de nettoyage) d'un lieu : pièce, zone du plan de cave ou emplacement ; vide = celui par défaut
function planLieuTypeSet(db, cle, zone, uid, maintenant) { return String(cle).startsWith('local:') ? hygLocalZoneSet(db, String(cle).slice(6), zone) : hygPlaceLieuSet(db, cle, zone, uid, maintenant); }
function planLieuTypeRegle(db, cle) { if (!String(cle).startsWith('local:')) return hygPlaceRegle(db, cle); const l = locauxDe(db).find((x) => x && `local:${x.id}` === cle); return l && hygLieuConnu(l.zone) ? l.zone : ''; }
// légende : { types [{ zone, nom, couleur, n lieux }], sans (lieux sans type), elements [{ n, cle, nom, parties, contour }] }
function planLegende(db, p) {
  const c = planCouches(db, p); const T = {}; const S = new Set(); c.lieux.forEach((f) => { const l = lieuDeCle(db, f.cle); if (!l) return; if (!l.zone) { S.add(f.cle); return; } (T[l.zone] = T[l.zone] || new Set()).add(f.cle); });
  const Z = hygListeItems(db, 'hygZones').filter((z) => T[z.id]).map((z) => ({ zone: z.id, nom: z.label, couleur: planFormeCouleur(db, { cle: `nett:${z.id}` }), n: T[z.id].size })); const N = planNumeros(db, p); const I = planIcones(db, p);
  return { types: Z, sans: S.size, elements: Object.keys(N).sort((a, b) => N[a] - N[b]).map((cle) => ({ n: N[cle], cle, type: planPoseType(cle), icone: I[cle] || 0, nom: (lieuDeCle(db, cle) || {}).nom || '', parties: c.elements.filter((f) => f.cle === cle).length, contour: c.elements.some((f) => f.cle === cle && planElementMode(f) === 'contour') })) };
}
// ---------- zones de nettoyage dessinées avant 0.166 → lieux ----------
const planLieuDuNom = (db, siteId, nom) => { const k = norm(nom).trim(); return k ? planLieuxChoix(db, siteId).find((x) => norm(x.nom).trim() === k) || null : null; };
// nom proposé : celui de la zone, suivi du site quand il est déjà pris ailleurs (pièce d'un autre site, élément)
function planNomLibre(db, siteId, nom) { const pris = (x) => locauxDe(db).some((l) => l && norm(l.label).trim() === norm(x).trim()); if (planLieuDuNom(db, siteId, nom) || !pris(nom)) return nom; const s = siteDe(db, siteId); const b = `${nom} (${(s && s.nom) || siteId})`.slice(0, 80); let n = 2; let x = b; while (pris(x) && !planLieuDuNom(db, siteId, x)) { x = `${b.slice(0, 74)} ${n}`; n += 1; } return x; }
function planZonesProposer(db, p) {
  return planCouches(db, p).zones.map((f) => { const z = lieuDeCle(db, f.cle); const nom = z ? planNomLibre(db, p.siteId, z.nom) : ''; const l = nom ? planLieuDuNom(db, p.siteId, nom) : null; return { formeId: f.id, zone: z ? z.zone : '', zoneNom: z ? z.nom : '', nom, cle: l ? l.cle : '' }; });
}
/* rows : [{ formeId, nom }] : lieu du site qui porte ce nom, sinon nouveau lieu (pièce) du même type de zone ; deux dessins au même nom deviennent deux parties d'un même lieu. Tout ou rien. */
function planZonesConvertir(db, planId, rows, uid, maintenant) {
  const p = planLieuxDe(db, planId); if (!p) return fail('Plan introuvable.'); if (!(rows || []).length) return fail('Cochez au moins un dessin.');
  const av = { lists: JSON.stringify(db.lists || null), settings: JSON.stringify((db.settings || {}).hygieneLieux || null), formes: p.formes }; const faits = {}; const annule = (r, i) => { const L = JSON.parse(av.lists); if (L) db.lists = L; else delete db.lists; const S = JSON.parse(av.settings); if (db.settings) { if (S) db.settings.hygieneLieux = S; else delete db.settings.hygieneLieux; } p.formes = av.formes; return i === undefined ? r : fail(r.msg, { champ: `zones.${i}` }); }; let crees = 0;
  for (let i = 0; i < rows.length; i += 1) {
    const x = rows[i]; const f = planListe(p, 'formes').find((y) => y.id === x.formeId); if (!f || !lieuDeZone(f.cle)) return annule(fail('Ce dessin n’existe plus sur le plan.'), i); const zone = f.cle.slice(5); const nom = String(x.nom || '').trim(); const k = norm(nom).trim(); let cle = faits[k] || '';
    if (!cle) { if (!nom) return annule(fail('Donnez un nom à ce lieu, ou choisissez un lieu existant.'), i); const l = planLieuDuNom(db, p.siteId, nom); if (l) cle = l.cle; else { const r = elemSave(db, { label: nom, genre: 'piece', lieux: [`site:${p.siteId}`], zones: hygLieuConnu(zone) ? [zone] : [] }); if (!r.ok) return annule(r, i); cle = `local:${r.id}`; crees += 1; } faits[k] = cle; }
    if (hygLieuConnu(zone) && !(lieuDeCle(db, cle) || {}).zone) { const r = planLieuTypeSet(db, cle, zone, uid, maintenant); if (!r.ok) return annule(r, i); }
    p.formes = p.formes.map((y) => (y && y.id === f.id ? { ...y, cle } : y));
  }
  planLieuxTouche(p, uid, maintenant); return okr({ n: rows.length, crees });
}
// ---------- noms écrits sur le plan ----------
/* noms des lieux et des contours placés sans se recouvrir. I = [{ id, nom, x, y, w, h (cadre en points), c: [x, y] (milieu), sous (texte d'une
   seconde ligne, aire), dedans(x, y)? (contour libre) }] par ordre d'importance ; B = cadres déjà pris (repères). fs = taille des lettres. Rend { id: { x, y, lignes, sous } } ;
   un nom qui ne tient nulle part est absent (il reste dans la légende et au survol). */
function planNoms(I, B, fs) {
  const lt = fs * 0.56; const hl = fs * 1.22; const pris = (B || []).map((b) => ({ ...b })); const out = {};
  const couper = (nom, max) => { const L = []; let c = ''; String(nom).split(/\s+/).filter(Boolean).forEach((m) => { const t = c ? `${c} ${m}` : m; if (t.length <= max || !c) c = t; else { L.push(c); c = m; } }); if (c) L.push(c); return L.map((x) => (x.length > max ? `${x.slice(0, Math.max(1, max - 1))}…` : x)); };
  I.forEach((x) => {
    const max = Math.floor((x.w - 8) / lt); if (max < 3) return; let L = couper(x.nom, max); const n = Math.min(3, Math.floor((x.h - 6) / hl)); if (n < 1) return; if (L.length > n) { L = L.slice(0, n); L[n - 1] = `${L[n - 1].slice(0, Math.max(1, max - 1)).replace(/…$/, '')}…`; }
    const essai = (sous) => { const ht = L.length * hl + (sous ? hl * 0.9 : 0); const lg = Math.max(...L.map((s) => s.length), sous ? String(sous).length : 0) * lt; if (ht > x.h - 4) return null; const X = [x.c[0], x.x + lg / 2 + 5, x.x + x.w - lg / 2 - 5]; const Y = [x.c[1], x.y + ht / 2 + 10, x.y + x.h - ht / 2 - 10, x.y + x.h * 0.3, x.y + x.h * 0.7];
      for (const cy of Y) for (const cx of X) { const b = { x: cx - lg / 2, y: cy - ht / 2, w: lg, h: ht }; if (b.x < x.x || b.x + b.w > x.x + x.w || b.y < x.y || b.y + b.h > x.y + x.h) continue; if (x.dedans && !x.dedans(cx, cy)) continue; if (pris.some((q) => b.x < q.x + q.w + 2 && q.x < b.x + b.w + 2 && b.y < q.y + q.h + 1 && q.y < b.y + b.h + 1)) continue; pris.push(b); return { x: cx, y: cy - ht / 2 + hl / 2, lignes: L, sous: sous || '' }; } return null; };
    const r = (x.sous && essai(x.sous)) || essai(''); if (r) out[x.id] = r;
  }); return out;
}
