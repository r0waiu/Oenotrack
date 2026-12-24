/* ============ RESTES DE LA CAVE ET DE LA CUVERIE (0.181.0-alpha.1) ============
   Points laissés par les versions précédentes (état des lieux, section 4) :
   1. « Autres lots » d'une étape de cave ou d'une sortie : caisses, rangement d'origine, date et heure propres à chaque lot ;
   2. flacons dégorgés, mis, habillés ou en cartons rangés dans les emplacements de cave (lotsFinis[] et habillages[].placements) ;
   3. cartons d'un lot : cartons reconstitués (habillages[].reconstitutions) ;
   4. QR d'un emplacement ou d'une palette ;
   5. contenants masqués du plan pour cet appareil ; compartiments créés en série ou depuis un cahier d'épalement ;
   6. contenants ajoutés à une saisie par zone, stade ou type ; hauteur lue au barème.
   Rien n'est gardé d'un état calculé. Le moteur ne dépend d'aucune fonction de l'interface. */

/* ---------- 1. autres lots d'une saisie : valeurs propres ---------- */
// rangement demandé pour un autre lot : celui du premier ; en caisses, mêmes caisses (type, référence, contenance) mais nombre propre au lot
function btLigneRangement(f, a) {
  const r = f && f.rangement; const x = a && a.rangement; if (!r || r.mode !== 'caisse') return r;
  const y = { ...(x || {}) }; ['par', 'type', 'refId'].forEach((k) => { if (!y[k]) delete y[k]; });
  return { mode: 'caisse', type: r.type || '', refId: r.refId || '', par: r.par || '', nbCaisses: '', derniere: '', ...y };
}
// état du formulaire d'un autre lot : date, heure, rangement et rangement d'origine
function btLignePoser(type, g, f, a) {
  ligneDatesPoser(g, f, a); if (type === 'etape' && f.rangement) g.rangement = btLigneRangement(f, a);
  if (a.deRangChoix !== undefined) g.deRangChoix = a.deRangChoix; return g;
}
// valeurs propres d'un autre lot d'après son formulaire g (opération ou prévision existante) ; f = formulaire du premier lot
function btLignePropres(f, g) {
  const out = ligneDatesDepuis(f, g); if ((g.deRangChoix || '') !== ((f || {}).deRangChoix || '')) out.deRangChoix = g.deRangChoix || '';
  if (g.rangement && g.rangement.mode === 'caisse') { const r = { ...g.rangement }; delete r.mode; out.rangement = r; } return out;
}

/* ---------- 2. flacons dégorgés, mis, habillés ou en cartons rangés dans les emplacements de cave ----------
   Rangement daté : lotsFinis[].placements ou habillages[].placements = [{ id, date, lignes: [{ place, nb }], par, le }] — la répartition
   complète à cette date (ce qui n'y est pas est « sans emplacement »). Avant le premier rangement : emplacement d'arrivée saisi avec le
   dégorgement ou le transvasage (op.finiPlaceId) ou avec l'habillage ou la mise en carton (habillages[].placeId). Les flacons sortis
   depuis (cartons, expéditions, sorties) sont retirés des dernières lignes et signalés : « rangement à revoir ». */
const FLACONS_RANG_MAX = 200;
const flaconsRangNoeud = (db, s) => (s && s.id ? (s.type === 'habillage' ? habDe(db, s.id) : finiDe(db, s.id)) : null);
const flaconsRangListe = (x) => (Array.isArray(x && x.placements) ? x.placements.filter((p) => p && p.date && Array.isArray(p.lignes)) : []).map((p, i) => ({ p, i })).sort((a, b) => (a.p.date < b.p.date ? -1 : a.p.date > b.p.date ? 1 : a.i - b.i)).map((y) => y.p);
// emplacement d'arrivée d'un lot fini ou d'un lot habillé
function flaconsRangArrivee(db, s) { const x = flaconsRangNoeud(db, s); if (!x) return ''; if (s.type === 'habillage') return x.placeId || ''; const o = x.opId ? (db.ops || []).find((y) => y && y.id === x.opId) : null; return (o && (o.finiPlaceId || (receptionFinisPlaces(o)[0] || {}).place)) || ''; }
// où sont les flacons à une date (vide = aujourd'hui, toutes les saisies) : { stock, lignes [{ place, nb }], sans, trop, date } ; stock compté seulement s'ils sont rangés, sauf o.complet
function flaconsRangEtat(db, s, date, o) {
  const x = flaconsRangNoeud(db, s); const vide = { stock: 0, lignes: [], sans: 0, trop: 0, date: '' }; if (!x || (date && x.date && x.date > date)) return vide;
  const L = flaconsRangListe(x).filter((p) => !date || p.date <= date); const p = L[L.length - 1] || null; const arr = p ? '' : flaconsRangArrivee(db, s); if (!p && !arr && !(o && o.complet)) return vide;
  const stock = Math.round(habStock(db, s, { date: date || '' })); let lignes = p ? p.lignes.filter((y) => y && y.place && num(y.nb) > 0).map((y) => ({ place: y.place, nb: Math.round(num(y.nb)) })) : arr && stock > 0 ? (() => { const o1 = s.type !== 'habillage' && x.opId ? (db.ops || []).find((y) => y && y.id === x.opId) : null; const A = o1 && !o1.finiPlaceId ? flaconsArriveeLignes(o1, stock) : []; return A.length ? A : [{ place: arr, nb: stock }]; })() : [];
  const trop = Math.max(0, sum(lignes, (y) => y.nb) - stock); let r = trop; for (let i = lignes.length - 1; i >= 0 && r > 0; i -= 1) { const n = Math.min(r, lignes[i].nb); lignes[i].nb -= n; r -= n; }
  lignes = lignes.filter((y) => y.nb > 0); return { stock, lignes, sans: stock - sum(lignes, (y) => y.nb), trop, date: p ? p.date : x.date || '' };
}
// flacons finis rangés dans un emplacement : tas de même forme que ceux des lots de tirage, avec leur lot fini, leur lot habillé ou leurs cartons
function flaconsRanges(db, R) {
  const D = (R && R.upTo) || ''; const out = [];
  const poser = (s, x, f) => { if (!flaconsRangListe(x).length && !flaconsRangArrivee(db, s)) return; const e = flaconsRangEtat(db, s, D); if (!e.lignes.length) return; const F = ((f || {}).formats || []).filter((y) => y && y.format); const par = s.type === 'habillage' && x.type === 'carton' ? Math.round(num(x.parCarton)) : 0;
    e.lignes.forEach((l) => out.push({ lotId: (f || {}).sourceLotId || '', format: F.length === 1 ? F[0].format : '', stade: (f || {}).stade || (f && f.mise ? stadeRole(db, 'mise') : stadeRole(db, 'degorgement')) || '', nb: l.nb, place: l.place, fini: { type: s.type, id: s.id, code: x.code || '', carton: s.type === 'habillage' && x.type === 'carton' }, ...(par > 0 ? { cartons: Math.ceil(l.nb / par - 1e-9), par } : {}) })); };
  (db.lotsFinis || []).forEach((f) => { if (f && f.id) poser({ type: 'fini', id: f.id }, f, f); }); habillages(db).forEach((h) => { if (h && h.id) poser({ type: 'habillage', id: h.id }, h, habillageFini(db, h)); }); return out;
}
const flaconsRangGenre = (x) => (x.type === 'fini' ? 'Lot fini' : x.carton ? 'Cartons' : 'Lot habillé');
function flaconsRangUsage(db, id) {
  let n = (db.ops || []).filter((o) => o && (o.finiPlaceId === id || receptionFinisPlaces(o).some((x) => x.place === id))).length; const va = (x) => { if (x && (x.placeId === id || flaconsRangListe(x).some((p) => p.lignes.some((l) => l && l.place === id)))) n += 1; };
  (db.lotsFinis || []).forEach((x) => va(x && { placements: x.placements })); habillages(db).forEach(va); return n;
}
// lignes saisies : [{ place, nb }] ; refus « lignes.<i>.place|nb », « lignes », « date »
function flaconsRangSave(db, s, x, uid, maintenant) {
  const n = flaconsRangNoeud(db, s); const f = x || {}; if (!n) return fail('Lot introuvable.');
  if (!isoValide(f.date)) return fail('Choisissez une date.', { champ: 'date' }); if (n.date && f.date < n.date) return fail(`Le lot « ${n.code || ''} » n’existe pas encore à cette date.`, { champ: 'date' }); if (isLocked(db, f.date)) return fail('Opération verrouillée : la campagne est figée.', { champ: 'date' });
  const L = []; const S = Array.isArray(f.lignes) ? f.lignes : [];
  for (let i = 0; i < S.length; i += 1) { const l = S[i] || {}; if (!l.place && !hasNum(l.nb)) continue; const e = emplacementDe(db, l.place);
    if (!e) return fail('Choisissez l’emplacement.', { champ: `lignes.${i}.place` }); if (L.some((y) => y.place === l.place)) return fail('Cet emplacement est déjà dans la liste.', { champ: `lignes.${i}.place` });
    if (!(num(l.nb) > 0) || Math.round(num(l.nb)) !== num(l.nb)) return fail('Indiquez le nombre de flacons (nombre entier).', { champ: `lignes.${i}.nb` }); L.push({ place: l.place, nb: num(l.nb) }); }
  const st = Math.round(habStock(db, s, { date: f.date })); const t = sum(L, (l) => l.nb); if (t > st) return fail(`${fmt(t)} flacons rangés pour ${fmt(st)} en stock à cette date.`, { champ: L.length === 1 ? 'lignes.0.nb' : 'lignes' });
  const A = (Array.isArray(n.placements) ? n.placements : []).filter((p) => !(p && p.date === f.date)); n.placements = [...A, { id: nid(db, 'rg'), date: f.date, lignes: L, par: uid || '', le: maintenant || new Date().toISOString() }].slice(-FLACONS_RANG_MAX);
  return okr({ rang: t, sans: st - t });
}
function flaconsRangRetirer(db, s, id) { const n = flaconsRangNoeud(db, s); const p = n && flaconsRangListe(n).find((y) => y.id === id); if (!p) return fail('Rangement introuvable.'); if (isLocked(db, p.date)) return fail('Opération verrouillée : la campagne est figée.'); n.placements = n.placements.filter((y) => y !== p); return okr(); }

/* ---------- 3. transvasage : liqueur de chaque format d'arrivée ----------
   Même dosage pour tous : le volume par flacon suit la contenance ; un volume saisi pour un format (op.transvasage.formats[].mlCol)
   l'emporte et donne son dosage. Le lot fini garde un seul dosage : deux dosages différents = deux transvasages. */
function transvasageLiqueur(formats, o) {
  const x = o || {}; const t = num(x.titreGL); const L = (formats || []).map((f) => { const cL = num(f.L) || num((tirageFormat(f.format) || {}).L) || 0.75; const saisi = hasNum(f.mlCol); const c = degLiqueurCalcul({ doseGL: saisi ? '' : x.doseGL, mlCol: saisi ? f.mlCol : '', titreGL: t, contenanceL: cL, nb: f.nb, residuelGL: x.residuelGL });
    return { format: f.format, saisi, mlCol: c.mlCol, doseGL: c.doseGL, totalL: c.totalL, ecart: saisi && c.doseGL != null && hasNum(x.doseGL) && Math.abs(c.doseGL - num(x.doseGL)) > 0.2 }; });
  const P = L.filter((y) => y.totalL != null); return { lignes: L, totalL: P.length ? Math.round(sum(P, (y) => y.totalL) * 1000) / 1000 : null };
}

/* ---------- 4. cartons entamés reconstitués ----------
   Flacons à l'unité de plusieurs mises en carton du même lot (même source, même nombre de flacons par carton) réunis dans l'une d'elles :
   habillages[].reconstitutions = [{ id, date, nb, de: mise en carton d'où ils viennent, par, le }] sur celle qui les reçoit. Le stock des
   deux suit (habEvts) ; ni sortie ni entrée du lot fini. */
const habRecus = (h) => (h && h.type === 'carton' && Array.isArray(h.reconstitutions) ? h.reconstitutions.filter((r) => r && r.id && num(r.nb) > 0) : []);
const habCartonsCle = (h) => `${(h.source || {}).type}:${(h.source || {}).id}|${Math.round(num(h.parCarton))}`;
// groupes à reconstituer à une date : [{ cle, par, lignes [{ h, unites }], unites, pleins }] ; au moins deux cartons entamés du même lot
function habEntames(db, date) {
  const G = {}; habillages(db).forEach((h) => { if (h.type !== 'carton' || (date && h.date > date)) return; const c = habCartons(h, habDispo(db, { type: 'habillage', id: h.id }, { date })); if (!c || !c.unites) return; const k = habCartonsCle(h); (G[k] = G[k] || { cle: k, par: c.par, lignes: [] }).lignes.push({ h, unites: c.unites }); });
  return Object.values(G).filter((g) => g.lignes.length > 1).map((g) => { const u = sum(g.lignes, (l) => l.unites); return { ...g, lignes: g.lignes.sort((a, b) => b.unites - a.unites || frCompareNum(a.h.code || '', b.h.code || '')), unites: u, pleins: Math.floor(u / g.par) }; }).sort((a, b) => frCompareNum(a.lignes[0].h.code || '', b.lignes[0].h.code || ''));
}
// s : { date, versId, lignes [{ id, nb }] } → { ids, nb }
function habReconstituer(db, s, uid, maintenant) {
  const x = s || {}; const v = habDe(db, x.versId); if (!v || v.type !== 'carton') return fail('Choisissez la mise en carton à compléter.', { champ: 'versId' }); if (!isoValide(x.date)) return fail('Choisissez une date.', { champ: 'date' }); if (isLocked(db, x.date)) return fail('Opération verrouillée : la campagne est figée.', { champ: 'date' });
  if (v.date > x.date) return fail(`« ${v.code} » a été mis en carton le ${fmtDate(v.date)} : la date ne peut pas être antérieure.`, { champ: 'date' }); const L = []; const S = Array.isArray(x.lignes) ? x.lignes : [];
  for (let i = 0; i < S.length; i += 1) { const l = S[i]; if (!l || l.id === v.id || !hasNum(l.nb) || num(l.nb) === 0) continue; const h = habDe(db, l.id); const n = num(l.nb);
    if (!h || h.type !== 'carton' || habCartonsCle(h) !== habCartonsCle(v)) return fail('Seuls des cartons du même lot et de la même contenance se complètent.', { champ: `lignes.${i}.nb` });
    if (!(n > 0) || Math.round(n) !== n) return fail('Indiquez le nombre de flacons (nombre entier).', { champ: `lignes.${i}.nb` }); const d = habDispo(db, { type: 'habillage', id: h.id }, { date: x.date }); if (n > d) return fail(`Seulement ${fmt(d)} flacon(s) de « ${h.code} » en stock à cette date.`, { champ: `lignes.${i}.nb` });
    L.push({ id: nid(db, 'rc'), date: x.date, nb: n, de: h.id, par: uid || '', le: maintenant || new Date().toISOString() }); }
  if (!L.length) return fail('Indiquez les flacons qui complètent ces cartons.', { champ: 'lignes' }); v.reconstitutions = [...habRecus(v), ...L]; return okr({ ids: L.map((l) => l.id), nb: sum(L, (l) => l.nb) });
}
function habReconstitutionRetirer(db, habId, id) {
  const h = habDe(db, habId); const r = habRecus(h).find((y) => y.id === id); if (!r) return fail('Reconstitution introuvable.'); if (isLocked(db, r.date)) return fail('Opération verrouillée : la campagne est figée.');
  if (habDispo(db, { type: 'habillage', id: h.id }, { date: r.date }) < num(r.nb)) return fail('Ces flacons ont déjà été expédiés ou sortis : annulez d’abord l’expédition.'); h.reconstitutions = h.reconstitutions.filter((y) => y !== r); if (!h.reconstitutions.length) delete h.reconstitutions; return okr();
}

/* ---------- 5. QR d'un emplacement ou d'une palette ---------- */
const QR_EMP_PREFIXE = 'OENOTRACK:EMPLACEMENT:';
const lienEmplacement = (base, id) => `${String(base || '').trim().replace(/#.*$/, '')}#emplacement=${encodeURIComponent(id)}`;
const lienEmplacementLire = (hash) => { const m = /(?:^|&)emplacement=([^&]+)/.exec(String(hash || '').replace(/^#/, '')); if (!m) return null; try { const id = decodeURIComponent(m[1]); return /^[\w.-]{1,80}$/.test(id) ? { emplacement: id } : null; } catch (e) { return null; } };
const qrTexteEmplacement = (db, id, baseDefaut) => { const q = qrReglages(db); const base = q.base || baseDefaut || ''; return q.mode === 'lien' && qrBaseValide(base) ? lienEmplacement(base, id) : `${QR_EMP_PREFIXE}${id}`; };

/* ---------- 6. droits ---------- */
// étape de cave (remuage, mise en caisse, déplacement…) : opération d'origine du groupe des flacons, ou étape qui porte des champs de flacons
let ETAPES_CAVE = null; const etapesCave = () => { if (!ETAPES_CAVE) ETAPES_CAVE = new Set(DEFAULT_OPERATIONS().filter((o) => o.base === 'etape' && o.groupe === OP_GROUPE_BOUTEILLES).map((o) => o.id)); return ETAPES_CAVE; };
const etapeCaveEst = (x) => !!(x && (etapesCave().has(x.sousType) || num(x.nb) > 0 || x.versPlace || x.dePlace || x.deStade || x.rangement));
// seul le rangement des flacons a changé (jamais un ajout ni un retrait)
function flaconsRangSeul(av, ap) {
  const A = Array.isArray(av) ? av : []; const B = Array.isArray(ap) ? ap : []; if (A.length !== B.length) return false; const M = new Map(A.map((x) => [x && x.id, x])); const nu = (x) => { const y = { ...(x || {}) }; ['placements', 'placeId'].forEach((k) => delete y[k]); return JSON.stringify(Object.keys(y).sort().map((k) => [k, y[k]])); };
  return B.every((x) => M.has(x && x.id) && (M.get(x.id) === x || nu(M.get(x.id)) === nu(x)));
}

/* ---------- 7. contenants masqués du plan sur cet appareil, compartiments en série ou d'après un cahier d'épalement ---------- */
const PLAN_MASQUES_ICI_CLE = 'oenotrack-plan-masques'; const PLAN_MASQUES_ICI_MAX = 2000;
const planMasquesIciNorm = (x) => uniq((Array.isArray(x) ? x : []).filter((id) => typeof id === 'string' && /^[\w.-]{1,80}$/.test(id))).slice(0, PLAN_MASQUES_ICI_MAX);
// compartiments identiques pour chaque contenant créé en série : capacités en litres → lignes de contSave
const compartimentsSerie = (nom, volumes) => volumes.map((v, i) => ({ nom: `${nom} · ${i + 1}`, volMax: v }));
// un contenant à compartiments d'après les réservoirs d'un cahier d'épalement : s = { nom, type, siteId, lignes [{ nom, points, capacite, constructeur, materiau }] } → { id, ids (compartiments, dans l'ordre) }
function contDepuisReservoirs(db, s) {
  const L = Array.isArray(s && s.lignes) ? s.lignes : []; if (L.length < 2) return fail('Au moins deux réservoirs pour un contenant à compartiments.', { champ: 'cadreNom' }); const m = matierePourBareme(db, (L.find((l) => l.materiau) || {}).materiau) || (db.lists.matieres || [])[0] || {};
  const vol = (l) => Math.round(Math.max(num(l.capacite) || 0, 0, ...(l.points || []).map((p) => num(p[1])))); const co = (L.find((l) => l.constructeur && l.constructeur !== '-') || {}).constructeur || '';
  const r = contSave(db, { nom: String(s.nom || '').trim(), type: s.type, matiere: m.id, annee: '', volMax: sum(L, vol), statut: 'actif', notes: '', siteId: s.siteId, fabricant: co, compartiments: L.map((l) => ({ nom: String(l.nom || '').trim(), volMax: vol(l) })) }, null); if (!r.ok) return r;
  return okr({ id: r.id, ids: compDe(db, r.id).map((c) => c.id) });
}

/* ---------- 8. la même opération dans plusieurs contenants : ajout par zone, stade ou type, destination commune, documents ---------- */
// cuves à ajouter, par zone, stade ou type de contenant (même site que le premier contenant ; jamais un lot de lies ni une cuve déjà prise) : [{ genre, id, label, donnee, ids }]
function opMultiGroupes(db, Rd, portionId, prises) {
  const deja = new Set([portionId, ...(prises || [])].filter(Boolean)); const cDe = (id) => (db.contenants || []).find((c) => c && c.id === id); const p0 = portionId ? (Rd.portions || {})[portionId] : null; const site = p0 ? (cDe(p0.contenantId) || {}).siteId : ''; const G = {};
  const add = (genre, id, label, donnee, pid) => { if (!id || !label) return; const k = `${genre}|${id}`; (G[k] = G[k] || { genre, id, label, donnee, ids: [] }).ids.push(pid); };
  const P = Object.values(Rd.portions || {}).filter((p) => p && p.vol > 0.5 && !deja.has(p.id)).map((p) => ({ p, c: cDe(p.contenantId), l: (Rd.lots || {})[p.lotId] || {} })).filter((x) => x.c && (!site || x.c.siteId === site) && !lotEstLies(x.l)).sort((a, b) => frCompareNum(contName(db, a.c.id), contName(db, b.c.id)));
  P.forEach(({ p, c, l }) => { const s = siteDe(db, c.siteId) || {}; const zid = contZoneId(db, c); const z = zid ? (s.zones || []).find((q) => q && q.id === zid) : null; if (z) add('zone', zid, z.label || '', true, p.id); add('stade', l.stade, stadeLabel(db, l.stade), false, p.id); add('type', c.type, lbl(db, 'typesContenant', c.type), false, p.id); });
  const rg = { zone: 0, stade: 1, type: 2 }; const O = stadeList(db).map((s) => s.id); return Object.values(G).sort((a, b) => rg[a.genre] - rg[b.genre] || (a.genre === 'stade' ? O.indexOf(a.id) - O.indexOf(b.id) : frCompareNum(a.label, b.label)));
}
// plusieurs cuves filtrées (ou passées au froid) vers la même destination : une seule réunion, à la dernière
function envoiReunionSpecs(specs) {
  const L = (specs || []).slice(); const D = (s) => (s && s.envoi && s.envoi.destId) || ''; const dernier = {}; const n = {}; L.forEach((s) => { if (D(s)) n[D(s)] = (n[D(s)] || 0) + 1; }); lignesOrdre(L).forEach((i) => { if (D(L[i])) dernier[D(L[i])] = i; });
  return L.map((s, i) => { const d = D(s); if (!d || n[d] < 2 || dernier[d] === i) return s; return { ...s, reunion: { cuves: { [d]: { reunir: false } } } }; });
}
// documents en attente : ceux d'un contenant (ligneCle) vont à son opération, les autres à la première (jamais en correction)
function docsJoindreLignes(db, pieces, type, ids, cles, sansPremier) {
  const P = (pieces || []).filter(Boolean); const rang = (x) => { const i = x.ligneCle ? cles.indexOf(x.ligneCle) : -1; return i >= 0 ? i + 1 : 0; };
  P.forEach((x) => { const i = rang(x); if (!i && sansPremier) return; docsJoindre(db, [x], { type, id: ids[i] || ids[0] }); }); return okr();
}
