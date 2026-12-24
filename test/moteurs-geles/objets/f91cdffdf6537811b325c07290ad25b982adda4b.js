/* ============ FIN DE CHAÎNE DES FLACONS (0.165.0-alpha.1) ============
   Demande de l'exploitation : sorties et inventaire des flacons habillés, réception de plusieurs lots en une saisie, transvasage vers un
   lot fini existant, codification des lots remis en cercle et des lots de lies. Choix validés :
   - mise en carton : avec un destinataire, les flacons sont expédiés à cette date ; sans destinataire, les cartons restent en stock et
     l'expédition se saisit ensuite, en une ou plusieurs fois ;
   - inventaire des lots habillés : cartons pleins et flacons à l'unité, total calculé, seuls les écarts enregistrés ;
   - transvasage vers un lot fini existant : même lot de tirage et même dosage seulement ;
   - réception de plusieurs lots : bon commun, un vin par lot.
   Stock physique : un flacon est à un seul endroit (lot fini non habillé, lot habillé, carton). Avant, un lot fini habillé en totalité pouvait
   aussi être mis en carton en totalité depuis le lot fini : les mêmes flacons étaient comptés deux fois.
   Données : habillages[].expeditions = [{ id, date, nb, nbCartons?, destinataire, ref, par, le }] d'une mise en carton (le destinataire et la
   référence de la mise en carton en reprennent le texte pour les versions antérieures) ; op.habId d'une sortie ou d'un écart d'inventaire
   (toujours avec op.finiId = lot fini d'origine : la DRM et les versions antérieures le comptent sur ce lot) ; op.versFiniId et
   op.versFiniSpec d'un transvasage versé dans un lot fini existant. Le moteur ne dépend d'aucune fonction de l'interface. */

const HAB_EXPEDITIONS_MAX = 200;
const HAB_EXP_AUTO = 'auto';

/* ---------- expéditions d'une mise en carton ---------- */
// une mise en carton qui a un destinataire (ou mise au compte d'un client) sans liste d'expéditions est partie en entier à sa date
function habExpeditions(h) {
  if (!h || h.type !== 'carton') return [];
  if (Array.isArray(h.expeditions)) {
    const L = h.expeditions.filter((e) => e && e.id && num(e.nb) > 0);
    // destinataire corrigé par une version antérieure : repris quand il n'y a qu'une expédition
    if (L.length === 1 && String(h.destinataire || '').trim() && h.destinataire !== L[0].destinataire) return [{ ...L[0], destinataire: h.destinataire, ref: h.ref || L[0].ref || '' }];
    if (L.length || !String(h.destinataire || '').trim()) return L;
  }
  const compte = !!(h.compte && h.compte.actif && h.compte.partenaireId);
  if (!String(h.destinataire || '').trim() && !compte) return [];
  return [{ id: HAB_EXP_AUTO, auto: true, date: h.date || '', nb: num(h.nb), ...(h.nbCartons != null ? { nbCartons: num(h.nbCartons) } : {}), destinataire: String(h.destinataire || '').trim(), ref: String(h.ref || '').trim() }];
}
const habExpAuto = (h) => habExpeditions(h).some((e) => e.auto);
// expéditions de tous les cartons d'un lot fini, habillages intermédiaires compris : [{ h, code, date, nb, destinataire, ref }]
function habExpeditionsDuFini(db, finiId) {
  const out = []; habillages(db).forEach((h) => { if (h.type !== 'carton' || (habillageFini(db, h) || {}).id !== finiId) return; habExpeditions(h).forEach((e) => out.push({ h, code: h.code || '', date: e.date || h.date || '', nb: num(e.nb), destinataire: e.destinataire || '', ref: e.ref || '' })); });
  return out.sort((a, b) => String(a.date).localeCompare(String(b.date)));
}

/* ---------- stock physique d'un lot fini, d'un lot habillé ou d'une mise en carton ---------- */
// mouvements datés d'un nœud : flacons produits, puis remises en cercle, sorties, écarts d'inventaire, habillages, cartons, expéditions
// o : { sauf (opération exclue), sansHab (habillage exclu), sansExp (expédition exclue) }
function habEvts(db, s, o) {
  const x = o || {}; const src = habillageSource(db, s); if (!src) return []; const E = [];
  const add = (date, n) => { if (n) E.push({ date: date || '', n }); };
  if (s.type === 'fini') {
    const A = finiApports(db, s.id); add(src.date, num(src.nb) - sum(A, (a) => transvasageNbApres(a))); A.forEach((a) => { if (a.id !== x.sauf) add(a.date, transvasageNbApres(a)); });
    (db.ops || []).forEach((op) => { if (!op || op.id === x.sauf) return;
      if (opFiniSortie(op)) { if (op.finiId === s.id && !op.habId) add(op.date, finiAjout(op) - Math.max(0, Math.round(num(op.nb)))); return; }
      if (estRemise(op)) add(op.date, -sum(remiseSources(op).filter((r) => r.kind === 'fini' && r.finiId === s.id), (r) => num(r.nb))); });
  } else {
    add(src.date, num(src.nb));
    (db.ops || []).forEach((op) => { if (opFiniSortie(op) && op.habId === s.id && op.id !== x.sauf) add(op.date, finiAjout(op) - Math.max(0, Math.round(num(op.nb)))); });
    habRecus(src).forEach((r) => add(r.date, num(r.nb))); if (src.type === 'carton') habillages(db).forEach((h) => { if (h.id !== s.id) habRecus(h).forEach((r) => { if (r.de === s.id) add(r.date, -num(r.nb)); }); }); // 0.181.0-alpha.1 : cartons reconstitués
    if (src.type === 'carton') habExpeditions(src).forEach((e) => { if (e.id !== x.sansExp && !(x.sansAuto && e.auto)) add(e.date || src.date, -num(e.nb)); });
  }
  habillages(db).forEach((h) => { if (h.id !== x.sansHab && h.source && h.source.type === s.type && h.source.id === s.id) add(h.date, -num(h.nb)); });
  return E;
}
const habSolde = (db, s, o) => sum(habEvts(db, s, o), (e) => e.n);
// flacons présents à la fin d'un jour (sans date : au bout de toutes les saisies)
const habStock = (db, s, o) => { const D = o && o.date; return Math.max(0, sum(habEvts(db, s, o).filter((e) => !D || !e.date || e.date <= D), (e) => e.n)); };
// flacons disponibles à partir d'une date sans vider une saisie postérieure
function habDispo(db, s, o) {
  const D = (o && o.date) || ''; const E = habEvts(db, s, o); let n = sum(E.filter((e) => !D || !e.date || e.date <= D), (e) => e.n); if (!D) return Math.max(0, n);
  let min = n; const J = {}; E.forEach((e) => { if (e.date && e.date > D) J[e.date] = (J[e.date] || 0) + e.n; });
  Object.keys(J).sort().forEach((d) => { n += J[d]; if (n < min) min = n; }); return Math.max(0, min);
}
// lots où plus de flacons sont repris qu'il n'y en a (saisies d'avant 0.165 : mêmes flacons habillés et mis en carton depuis le lot fini)
function habIncoherences(db) {
  const out = []; const voir = (s, x) => { const n = habSolde(db, s); if (n < -0.5) out.push({ type: s.type, id: x.id, code: x.code || '', nb: Math.round(-n) }); };
  const avec = new Set(habillages(db).map((h) => h.source && `${h.source.type}|${h.source.id}`));
  (db.lotsFinis || []).forEach((f) => { if (f && avec.has(`fini|${f.id}`)) voir({ type: 'fini', id: f.id }, f); });
  habillages(db).forEach((h) => { if (avec.has(`habillage|${h.id}`) || h.type === 'carton') voir({ type: 'habillage', id: h.id }, h); });
  return out;
}
const habDe = (db, id) => habillages(db).find((h) => h.id === id) || null;
const habNature = (db, h) => (!h ? '' : h.type === 'carton' ? 'En carton' : 'Habillé');
// cartons pleins et flacons à l'unité d'un nombre de flacons
function habCartons(h, n) { const p = Math.round(num(h && h.parCarton)); if (!h || h.type !== 'carton' || !(p > 0)) return null; const t = Math.max(0, Math.round(num(n))); return { cartons: Math.floor(t / p), unites: t % p, par: p }; }

/* ---------- contrôles d'une saisie d'habillage ou de mise en carton ---------- */
// flacons d'un lot habillé ou d'un carton déjà repris (cartons, réétiquetage, expéditions saisies, sorties)
const habUtilises = (db, h) => Math.max(0, Math.round(num(h.nb) + sum(habRecus(h), (r) => num(r.nb)) - habSolde(db, { type: 'habillage', id: h.id }, { sansAuto: true })));
function habSaisieControle(db, x, old, src) {
  const s = x.source; const n = num(x.nb);
  if (src.date && x.date < src.date && !(old && old.date === x.date)) return { msg: `Le lot « ${src.code || ''} » n’existe pas encore à cette date.`, champ: 'date' };
  if (!(old && num(old.nb) === n && old.date === x.date && old.source && old.source.type === s.type && old.source.id === s.id)) {
    const d = habDispo(db, s, { date: x.date, sansHab: old && old.id });
    if (n > d + 1e-9) return { msg: `Seulement ${fmt(d)} flacon(s) disponible(s) dans « ${src.code || ''} ».`, champ: 'nb' };
  }
  if (old) {
    const u = habUtilises(db, old); if (n + 1e-9 < u) return { msg: `${fmt(u)} flacon(s) de ce lot sont déjà mis en carton, réétiquetés, expédiés ou sortis : le nombre ne peut pas descendre en dessous.`, champ: 'nb' };
    if (x.date > old.date) { const E = habEvts(db, { type: 'habillage', id: old.id }, { sansAuto: true }).filter((e) => e.n < 0 && e.date).map((e) => e.date).sort(); if (E.length && E[0] < x.date) return { msg: `Des flacons de ce lot sont repris dès le ${fmtDate(E[0])} : la date ne peut pas être postérieure.`, champ: 'date' }; }
  }
  return null;
}

/* ---------- expédier des cartons gardés en stock ---------- */
const habTexteReuni = (L, k) => uniq(L.map((e) => String(e[k] || '').trim()).filter(Boolean)).join(' ; ');
// 0.181.0-alpha.1 : les mouvements du compte d'un client suivent les expéditions qui lui sont rendues
const habCompteSuivre = (db, h, av, uid, le) => (typeof pcLieConcerne === 'function' && pcLieConcerne(db, 'hab', h, av) ? pcLieAppliquer(db, 'hab', h, { nouveau: false, uid: uid || '', maintenant: le }) : okr());
function habExpEcrire(db, h, L) {
  const E = L.slice().sort((a, b) => String(a.date).localeCompare(String(b.date))); const nv = { ...h, destinataire: habTexteReuni(E, 'destinataire'), ref: habTexteReuni(E, 'ref') };
  if (E.length) nv.expeditions = E; else delete nv.expeditions;
  db.habillages = db.habillages.map((y) => (y && y.id === h.id ? nv : y)); return nv;
}
// cartons à expédier à une date : [{ id, code, nb, cartons }]
function habCartonsEnStock(db, date) {
  return habillages(db).filter((h) => h.type === 'carton' && (!date || h.date <= date)).map((h) => ({ id: h.id, code: h.code || '', designation: h.designation || '', nb: habDispo(db, { type: 'habillage', id: h.id }, { date }), par: num(h.parCarton) })).filter((x) => x.nb > 0).sort((a, b) => frCompareNum(a.code, b.code));
}
// s : { date, destinataire, ref, nb? (une seule mise en carton : expédition partielle) } → toutes les mises en carton choisies, tout ou rien
function habExpedier(db, ids, s, o) {
  const x = s || {}; const c0 = o || {}; const L = uniq(ids || []).map((id) => habDe(db, id)); if (!L.length || L.some((h) => !h)) return fail('Choisissez au moins une mise en carton.', { champ: 'cartons' });
  if (L.some((h) => h.type !== 'carton')) return fail('Seule une mise en carton s’expédie.', { champ: 'cartons' });
  if (!isoValide(x.date)) return fail('Choisissez la date de l’expédition.', { champ: 'date' });
  const c = campOf(db, x.date); if (!c) return fail('Aucune campagne ne couvre cette date. Créez-la dans Paramètres › Campagnes.', { champ: 'date' }); if (c.figee) return fail(`La campagne ${c.nom} est figée.`, { champ: 'date' });
  const dest = String(x.destinataire || '').trim().slice(0, 200); if (!dest) return fail('Indiquez le destinataire.', { champ: 'destinataire' });
  const old = c0.expId ? habExpeditions(L[0]).find((e) => e.id === c0.expId) : null;
  if (c0.expId && (!old || L.length > 1)) return fail('Expédition introuvable.'); if (old && old.auto) return fail('Cette expédition se modifie dans la mise en carton.'); if (old && isLocked(db, old.date)) return fail('Cette opération appartient à une campagne figée.');
  const cp = x.compte !== undefined ? (typeof pcCompteNormOp === 'function' ? pcCompteNormOp(x.compte) : null) : old && old.compte; const compte = cp && cp.actif && cp.partenaireId ? cp : null; // 0.181.0-alpha.1 : expédition rendue à un client
  const faits = [];
  for (const h of L) {
    if (x.date < h.date) return fail(`« ${h.code} » a été mis en carton le ${fmtDate(h.date)} : l’expédition ne peut pas être antérieure.`, { champ: 'date' });
    const d = habDispo(db, { type: 'habillage', id: h.id }, { date: x.date, sansExp: old && old.id }); const total = !hasNum(x.nb) || L.length > 1; const n = total ? d : num(x.nb);
    if (!total && (!(n > 0) || Math.round(n) !== n)) return fail('Indiquez le nombre de flacons expédiés (nombre entier).', { champ: 'nb' });
    if (!(d > 0)) return fail(`Plus aucun flacon de « ${h.code} » en stock à cette date.`, { champ: L.length > 1 ? 'cartons' : 'nb' });
    if (n > d + 1e-9) return fail(`Seulement ${fmt(d)} flacon(s) de « ${h.code} » en stock à cette date.`, { champ: 'nb' });
    const av = Array.isArray(h.expeditions) ? h.expeditions.filter((e) => e && e.id) : []; if (!old && av.length >= HAB_EXPEDITIONS_MAX) return fail(`Au plus ${HAB_EXPEDITIONS_MAX} expéditions par mise en carton.`);
    faits.push({ h, n, av });
  }
  const le = c0.maintenant || new Date().toISOString(); const out = []; const sauve = { h: db.habillages, cm: db.comptesMouvements, ca: db.comptesAttributions }; const nvx = [];
  faits.forEach(({ h, n, av }) => { const p = Math.round(num(h.parCarton)); const e = { ...(old || {}), id: old ? old.id : nid(db, 'exp'), date: x.date, nb: Math.round(n), destinataire: dest, ref: String(x.ref || '').trim().slice(0, 120), par: c0.par || '', le };
    if (p > 0) e.nbCartons = Math.ceil(n / p); else delete e.nbCartons;
    if (compte) e.compte = compte; else delete e.compte;
    nvx.push({ nv: habExpEcrire(db, h, old ? av.map((y) => (y.id === old.id ? e : y)) : [...av, e]), h }); out.push(e.id); });
  for (const y of nvx) { const r = habCompteSuivre(db, y.nv, y.h, c0.par, le); if (!r.ok) { db.habillages = sauve.h; db.comptesMouvements = sauve.cm; db.comptesAttributions = sauve.ca; return r; } }
  return okr({ ids: out, n: faits.length, nb: sum(faits, (f) => f.n) });
}
function habExpeditionRetirer(db, habId, expId) {
  const h = habDe(db, habId); const e = h && habExpeditions(h).find((y) => y.id === expId); if (!e) return fail('Expédition introuvable.');
  if (e.auto) return fail('Cette expédition se modifie dans la mise en carton.'); if (isLocked(db, e.date)) return fail('Opération verrouillée : la campagne est figée.');
  const sv = { h: db.habillages, cm: db.comptesMouvements, ca: db.comptesAttributions }; const nv = habExpEcrire(db, h, h.expeditions.filter((y) => y && y.id !== expId)); const r = habCompteSuivre(db, nv, h, '', new Date().toISOString()); if (!r.ok) { db.habillages = sv.h; db.comptesMouvements = sv.cm; db.comptesAttributions = sv.ca; return r; } return okr();
}

/* ---------- sorties des flacons habillés ou en carton (casse, prélèvement, vente, destruction) ---------- */
function habSortieProposes(db, date, garder, sauf) {
  return habillages(db).filter((h) => !date || !h.date || h.date <= date).map((h) => ({ id: h.id, code: h.code || '', carton: h.type === 'carton', designation: h.designation || '', nb: habDispo(db, { type: 'habillage', id: h.id }, { date, sauf }), finiId: (habillageFini(db, h) || {}).id || '' }))
    .filter((x) => x.finiId && (x.nb > 0 || x.id === garder)).sort((a, b) => frCompareNum(a.code, b.code));
}
function habSortieControle(db, spec, oldId) {
  const h = habDe(db, spec.habId); if (!h) return { msg: 'Lot habillé introuvable.', champ: 'habId' }; const f = habillageFini(db, h); if (!f || f.id !== spec.finiId) return { msg: 'Lot fini d’origine introuvable.', champ: 'habId' };
  if (spec.date && h.date && spec.date < h.date) return { msg: 'Ce lot habillé n’existe pas encore à cette date.', champ: 'date' };
  const inv = !!(spec.inventaire && spec.inventaire.bouteilles); const s = { type: 'habillage', id: h.id }; const d = inv ? habStock(db, s, { date: spec.date, sauf: oldId }) : habDispo(db, s, { date: spec.date, sauf: oldId }); const n = Math.round(num(spec.nb));
  if (n > d + 1e-9) return { msg: `Seulement ${fmt(d)} flacon(s) disponible(s) dans « ${h.code || ''} » à cette date.`, champ: 'nb' };
  return null;
}
const habOpsDe = (db, habId) => (db.ops || []).filter((o) => opFiniSortie(o) && o.habId === habId);

/* ---------- inventaire : lots habillés et cartons en stock ---------- */
const habInventaireCle = (id) => `hab|${id}`;
// lot habillé en tête d'une suite (réétiquetage, cartons) : les lignes d'un même lot habillé se suivent dans la fiche
function habTete(db, h) { let x = h; for (let i = 0; i < 50 && x && x.source && x.source.type === 'habillage'; i += 1) { const p = habDe(db, x.source.id); if (!p) break; x = p; } return x; }
function habInventaireLignes(db, R, o) {
  const lots = o && Array.isArray(o.lotIds) && o.lotIds.length ? new Set(o.lotIds) : null; const D = R && R.upTo ? R.upTo : '';
  return habillages(db).filter((h) => !D || !h.date || h.date <= D).map((h) => {
    const f = habillageFini(db, h); if (!f || (lots && !lots.has(h.id) && !lots.has(f.id) && !lots.has(f.sourceLotId))) return null;
    const n = habStock(db, { type: 'habillage', id: h.id }, { date: D }); const F = (f.formats || []).filter((x) => x && x.format); const t = habTete(db, h); const c = habCartons(h, n);
    return { hab: true, fini: true, habId: h.id, finiId: f.id, lotId: f.sourceLotId || '', format: F.length === 1 ? F[0].format : '', stade: '', place: '', cle: habInventaireCle(h.id), code: h.code || '', carton: h.type === 'carton', par: c ? c.par : 0, cartons: c ? c.cartons : 0, unites: c ? c.unites : n, groupe: t.id, groupeCode: t.code || '', finiCode: f.code || '', chemin: '', attendu: n };
  }).filter((x) => x && x.attendu > 0).sort((a, b) => frCompareNum(a.groupeCode, b.groupeCode) || (a.carton === b.carton ? frCompareNum(a.code, b.code) : a.carton ? 1 : -1));
}
// compte saisi : nombre de flacons, ou { cartons, unites } pour des cartons → { vide } | { n } | { erreur }
function habCompteLire(l, v) {
  const vide = (y) => y === undefined || y === null || String(y).trim() === ''; const ent = (y) => hasNum(y) && num(y) >= 0 && Math.round(num(y)) === num(y);
  if (v && typeof v === 'object') { if (vide(v.cartons) && vide(v.unites)) return { vide: true }; if ((!vide(v.cartons) && !ent(v.cartons)) || (!vide(v.unites) && !ent(v.unites))) return { erreur: true }; return { n: num(v.cartons) * num(l && l.par) + num(v.unites) }; }
  if (vide(v)) return { vide: true }; return ent(v) ? { n: num(v) } : { erreur: true };
}

/* ---------- transvasage versé dans un lot fini existant (même lot de tirage, même dosage) ---------- */
const opFiniId = (o) => (o && (o.lotFiniId || o.versFiniId)) || '';
const finiApports = (db, finiId) => (db.ops || []).filter((o) => estTransvasage(o) && !o.lotFiniId && o.versFiniId && o.versFiniId === finiId);
const memeDosage = (a, b) => (hasNum(a) ? num(a) : null) === (hasNum(b) ? num(b) : null);
// lots finis proposés : issus du même lot de tirage, dégorgés (jamais une mise), existants à cette date ; dosage : le même s'il est saisi
function transvasageFinisProposes(db, s) {
  const x = s || {}; if (!x.sourceLotId) return [];
  return (db.lotsFinis || []).filter((f) => f && f.id && !f.mise && f.sourceLotId === x.sourceLotId && (!x.date || !f.date || f.date <= x.date) && !(x.sauf && f.opId === x.sauf) && (!hasNum(x.dosageGL) || memeDosage(x.dosageGL, f.dosageGL)))
    .map((f) => ({ id: f.id, code: f.code || '', dosageGL: hasNum(f.dosageGL) ? num(f.dosageGL) : null, nb: num(f.nb), date: f.date || '' })).sort((a, b) => frCompareNum(a.code, b.code));
}
// flacons propres d'un lot fini (sans les transvasages versés ensuite) d'après l'opération qui l'a créé : { nb, formats, prepIds, transvasage } | null
function finiPropre(db, f) {
  const o = (db.ops || []).find((y) => y && (y.id === f.opId || y.lotFiniId === f.id) && y.lotFiniId === f.id); if (!o) return null;
  if (o.type === 'reprise') { const F = receptionFinis(receptionFlacons(o)); return { op: o, nb: receptionNb(F), formats: F.map((x) => ({ format: x.format, nb: x.nb, L: x.L })), prepIds: [], transvasage: false }; }
  if (o.type !== 'degorgement') return null; const P = (o.prepUses || []).map((u) => u && u.prepId).filter(Boolean);
  if (estTransvasage(o) && transvasageNbApres(o) > 0) return { op: o, nb: transvasageNbApres(o), formats: transvasageFormats(o).map((x) => ({ format: x.format, nb: x.nb, L: x.L })), prepIds: P, transvasage: true };
  const t = (db.ops || []).find((y) => y && y.type === 'tirage' && y.lotId === o.sourceLotId); const TF = t && typeof tirageFormatsDe === 'function' ? tirageFormatsDe(t) : []; const fm = o.format || (TF.length === 1 ? TF[0].format : 'bouteille');
  const L = (o.format && num(o.volBouteilleL)) || (tirageFormat(fm) || {}).L || 0.75; return { op: o, nb: num(o.nb), formats: [{ format: fm, nb: num(o.nb), L }], prepIds: P, transvasage: false };
}
// nombre, formats, contenance et liqueurs des lots finis qui reçoivent des transvasages, recalculés (objets remplacés, jamais modifiés)
function finisApportsRecaler(db) {
  if (!db || !Array.isArray(db.lotsFinis) || !Array.isArray(db.ops)) return db;
  const par = new Map(); db.ops.forEach((o) => { if (estTransvasage(o) && !o.lotFiniId && o.versFiniId) { if (!par.has(o.versFiniId)) par.set(o.versFiniId, []); par.get(o.versFiniId).push(o); } });
  if (!par.size && !db.lotsFinis.some((f) => f && f.apports)) return db; let change = false;
  const L = db.lotsFinis.map((f) => {
    const A = f && par.get(f.id); if (!f || (!A && !f.apports)) return f; const p = finiPropre(db, f); if (!p) return f;
    const nv = { ...f }; const F = p.formats.map((x) => ({ ...x }));
    (A || []).forEach((o) => transvasageFormats(o).forEach((x) => { const y = F.find((z) => z.format === x.format && Math.abs(num(z.L) - num(x.L)) < 1e-6); if (y) y.nb = num(y.nb) + num(x.nb); else F.push({ format: x.format, nb: num(x.nb), L: num(x.L) }); }));
    nv.nb = sum(F, (x) => num(x.nb)); if (nv.nb > 0) { nv.formats = F; nv.volBouteilleL = Math.round(sum(F, (x) => num(x.nb) * num(x.L)) / nv.nb * 1e6) / 1e6; }
    if (p.op.type === 'degorgement') nv.prepIds = uniq([...p.prepIds, ...(A || []).flatMap((o) => (o.prepUses || []).map((u) => u && u.prepId).filter(Boolean))]);
    if (A) nv.apports = A.slice().sort(byDate).map((o) => ({ opId: o.id, date: o.date, nb: transvasageNbApres(o) })); else delete nv.apports;
    if (JSON.stringify(nv) === JSON.stringify(f)) return f; change = true; return nv; });
  if (change) db.lotsFinis = L; return db;
}
// à l'ouverture : corrections faites par une version antérieure, qui donne son propre lot fini au transvasage ou supprime le lot d'arrivée
function transvasageApportsReparer(db) {
  if (!db || !Array.isArray(db.ops) || !db.ops.some((o) => estTransvasage(o) && o.versFiniId)) return finisApportsRecaler(db);
  const finis = Array.isArray(db.lotsFinis) ? db.lotsFinis.slice() : []; const servi = (id) => habillages(db).some((h) => h.source && h.source.type === 'fini' && h.source.id === id) || db.ops.some((o) => o && (o.finiId === id || (o.versFiniId === id && o.lotFiniId !== id)) );
  const ops = db.ops.map((o) => { if (!estTransvasage(o) || !o.versFiniId) return o; const cible = finis.find((f) => f && f.id === o.versFiniId); const x = { ...o };
    if (o.lotFiniId && o.lotFiniId !== o.versFiniId) {
      if (cible && !servi(o.lotFiniId)) { const i = finis.findIndex((f) => f && f.id === o.lotFiniId); if (i >= 0) finis.splice(i, 1); delete x.lotFiniId; delete x.lotFiniSpec; return x; } // lot fini en double, jamais utilisé
      delete x.versFiniId; delete x.versFiniSpec; return x; }
    if (!cible) { // lot d'arrivée supprimé ailleurs : le transvasage reprend son propre lot fini, sous le même identifiant
      const sp = o.versFiniSpec || {}; x.lotFiniId = o.versFiniId; x.lotFiniSpec = { code: sp.code || 'LF', designation: sp.designation || sp.code || 'LF', dosageGL: hasNum(sp.dosageGL) ? num(sp.dosageGL) : null }; delete x.versFiniId; delete x.versFiniSpec; const F = transvasageFormats(o); const n = sum(F, (y) => y.nb); const lo = (db.lots || []).find((l) => l && l.id === o.sourceLotId) || {};
      finis.push({ id: x.lotFiniId, code: x.lotFiniSpec.code, designation: x.lotFiniSpec.designation, sourceLotId: o.sourceLotId, date: o.date, nb: n, qualif: lo.qualif || 'conv', dosageGL: x.lotFiniSpec.dosageGL, formats: F, volBouteilleL: n > 0 ? Math.round(sum(F, (y) => y.nb * y.L) / n * 1e6) / 1e6 : 0.75, transvasage: true, prepIds: (o.prepUses || []).map((u) => u && u.prepId).filter(Boolean), opId: o.id, couleur: lo.couleur || 'blanc', stade: 'degorge' }); return x; }
    return o; });
  db.ops = ops; db.lotsFinis = finis; return finisApportsRecaler(db);
}
// contrôle d'un dégorgement ou d'un transvasage : lot d'arrivée, puis flacons déjà habillés, sortis ou remis en cercle jamais dépassés
const degFlaconsProduits = (o) => (!o ? 0 : estTransvasage(o) && transvasageNbApres(o) > 0 ? transvasageNbApres(o) : num(o.nb));
function finiArriveeControle(db, spec, old) {
  if (spec.versFiniId) {
    if (spec.type !== 'degorgement' || spec.sousType !== TRANSVASAGE_SOUS_TYPE) return { msg: 'Seul un transvasage se verse dans un lot fini existant.', champ: 'versFiniId' };
    const f = finiDe(db, spec.versFiniId); if (!f) return { msg: 'Lot fini introuvable.', champ: 'versFiniId' };
    if (f.mise || f.sourceLotId !== spec.sourceLotId) return { msg: `« ${f.code || ''} » ne vient pas du même lot de tirage.`, champ: 'versFiniId' };
    if (old && old.lotFiniId === f.id) return { msg: 'Ce transvasage a créé ce lot fini.', champ: 'versFiniId' };
    if (spec.date && f.date && spec.date < f.date) return { msg: 'Ce lot fini n’existe pas encore à cette date.', champ: 'versFiniId' };
    if (!memeDosage((spec.versFiniSpec || {}).dosageGL, f.dosageGL)) return { msg: `Le dosage de « ${f.code || ''} » est différent : seuls des flacons au même dosage rejoignent ce lot.`, champ: 'dosageGL' };
  }
  if (!old) return null; const av = opFiniId(old); if (!av) return null; const f = finiDe(db, av); if (!f) return null;
  const garde = spec.versFiniId ? spec.versFiniId === av : !!old.lotFiniId; const reste = garde ? degFlaconsProduits(spec) : 0; const d = degFlaconsProduits(old) - reste; if (!(d > 0)) return null;
  if (!garde && old.lotFiniId && finiApports(db, av).length) return { msg: `D’autres transvasages ont été versés dans « ${f.code || ''} » : ce lot fini ne peut pas disparaître.`, champ: 'versFiniId' };
  if (habSolde(db, { type: 'fini', id: av }) - d < -1e-9) return { msg: `Des flacons de « ${f.code || ''} » sont déjà habillés, mis en carton, sortis ou remis en cercle : il doit en garder assez.`, champ: spec.versFiniId !== old.versFiniId ? 'versFiniId' : estTransvasage(spec) ? 'transvasage.formats' : 'nb' };
  return null;
}
// suppression : lot fini encore cité par des sorties ou des transvasages, flacons d'un transvasage déjà utilisés → message ou null
function finiSuppressionControle(db, op) {
  const made = op && op.lotFiniId ? op.lotFiniId : ''; const dit = (L) => `${L.slice(0, 3).map((o) => `${opNom(o)} du ${fmtDate(o.date)}`).join(', ')}${L.length > 3 ? '…' : ''}`;
  if (made && ['degorgement', 'tirage', 'reprise'].includes(op.type)) {
    const A = finiApports(db, made); if (A.length) return `Suppression impossible : ${A.length} transvasage(s) ont été versés dans ce lot fini (${dit(A)}). Supprimez-les d’abord.`;
    const S = (db.ops || []).filter((o) => o && o.id !== op.id && ((opFiniSortie(o) && o.finiId === made) || (estRemise(o) && remiseSources(o).some((s) => s.kind === 'fini' && s.finiId === made)))); if (S.length) return `Suppression impossible : ${S.length} opération(s) reprennent des flacons de ce lot fini (${dit(S)}). Supprimez-les d’abord.`;
  }
  if (op && !op.lotFiniId && op.versFiniId && estTransvasage(op)) { const f = finiDe(db, op.versFiniId); if (f && habSolde(db, { type: 'fini', id: f.id }) - transvasageNbApres(op) < -1e-9) return `Suppression impossible : des flacons de ce transvasage sont déjà habillés, mis en carton ou sortis de « ${f.code || ''} ».`; }
  return null;
}

/* ---------- réception de flacons de plusieurs lots en une saisie ---------- */
// état du formulaire (jamais gardé) : f.lotsPlus = [{ cle, g }] — g : état propre du lot (n°, vin, flacons) ; le bon est commun
const RECEPTION_LOTS_MAX = 50;
const RECEPTION_COMMUNS = ['date', 'heure', 'apporteurId', 'origine', 'sousType', 'kind', 'operateurs', 'notes', 'compte'];
const RECEPTION_PROPRES_VIDES = ['lotsPlus', 'docs', 'finiDdm', 'codeFournisseur', 'placeId', 'champs'];
// nouveau lot : vin du premier proposé, n° et nombres à saisir
function receptionLotNouveau(f, cle) {
  const g = clone(f || {}); RECEPTION_PROPRES_VIDES.forEach((k) => { delete g[k]; }); g.code = ''; g.designation = ''; g.codeFournisseur = ''; delete g.codifAuto; g.placeId = (f && f.placeId) || ''; if (f && f.champs) g.champs = clone(f.champs);
  g.flacons = (Array.isArray(g.flacons) && g.flacons.length ? g.flacons : [{ format: 'bouteille', etat: 'lattes' }]).slice(0, 1).map((x) => ({ format: x.format || 'bouteille', nb: '', etat: x.etat || 'lattes' })); return { cle: cle || `r${Math.random().toString(36).slice(2, 9)}`, g };
}
const receptionLots = (f) => (f && f.kind === 'bouteilles' && Array.isArray(f.lotsPlus) ? f.lotsPlus.filter((x) => x && x.g) : []);
// état complet d'un lot supplémentaire : le bon (date, partenaire, origine, opérateurs, notes) vient du premier
function receptionLotForm(f, x) { const g = { ...(x && x.g) }; RECEPTION_COMMUNS.forEach((k) => { if (f && f[k] !== undefined) g[k] = f[k]; else delete g[k]; }); delete g.lotsPlus; return g; }
function receptionLotsControle(db, f) {
  const L = receptionLots(f); if (L.length + 1 > RECEPTION_LOTS_MAX) return { msg: `Au plus ${RECEPTION_LOTS_MAX} lots par réception.`, champ: 'lotsPlus' };
  const vus = new Set([codeCle(f.code)]);
  for (let i = 0; i < L.length; i += 1) { const c = codeCle(L[i].g.code); if (!c) return { msg: `Lot ${i + 2} : indiquez le n° de lot.`, champ: `lotsPlus.${i}.code` }; if (vus.has(c)) return { msg: `Lot ${i + 2} : le n° « ${String(L[i].g.code).trim()} » est déjà dans la saisie.`, champ: `lotsPlus.${i}.code` }; vus.add(c); }
  return null;
}
// specs = [première spécification, …] → une réception par lot, réunies en une saisie groupée (tout ou rien : act travaille sur une copie)
function receptionLotsSave(db, specs, opts) {
  const S = (specs || []).filter(Boolean); if (S.some((s) => s.type !== 'reprise' || !Array.isArray(s.flacons) || !s.flacons.length)) return fail('Plusieurs lots en une saisie : seulement pour des flacons.');
  const gid = groupeNouvelId(db); const action = S[0].sousType === 'entree_vin' ? 'entree_vin' : 'reprise'; const ids = []; let op = null;
  for (let i = 0; i < S.length; i += 1) {
    const r = opSave(db, S.length > 1 ? { ...S[i], groupe: { action, id: gid, rang: i + 1, nb: S.length } } : S[i], null, opts);
    if (!r.ok) return i === 0 ? r : fail(`Lot ${i + 1} : ${r.msg}`, { champ: `lotsPlus.${i - 1}.${r.champ || 'code'}` }); if (!op) op = r.op; ids.push(r.op.id); }
  return okr({ ids, op, n: S.length, ...(S.length > 1 ? { gid } : {}) });
}

/* ---------- codification des lots remis en cercle et des lots de lies ---------- */
// contexte d'une remise en cercle : lots des flacons au prorata des volumes ; code du lot majoritaire repris si la règle le demande
function codifCtxRemise(db, R, s, old) {
  const S = (Array.isArray(s.sources) ? s.sources : []).filter((x) => x && num(x.nb) > 0 && (x.lotId || x.finiId)).map((x) => { const f = x.kind === 'fini' ? finiDe(db, x.finiId) : null; return { lotId: f ? f.sourceLotId : x.lotId, volL: num(x.nb) * remiseSourceL(db, R, x) }; }).filter((x) => x.lotId && x.volL > 0);
  const c = S.length ? codifCtxSources(db, R, S) : {}; const p = c.parentLotId ? codifParentLot(db, R, c.parentLotId) : {};
  return { date: s.date, heure: s.heure || '', choix: s.codifChoix || {}, exclure: codifPropres(old), ...c, ...p, contenantId: s.contenantId || '', nb: sum(Array.isArray(s.sources) ? s.sources : [], (x) => num(x && x.nb)) || '' };
}
// n° d'un nouveau lot de lies : règle « Lots de lies » si elle peut l'écrire seule (aucun choix à faire), sinon LIaa-nn → { code, codif }
function liesCodeCodif(db, R, date, sources, contenantId, partis, choix) {
  const defaut = () => ({ code: liesCodeDefaut(db, date, partis) }); if (!codifActif(db, 'lies', date)) return defaut();
  const S = (sources || []).filter((x) => x && x.lotId).map((x) => ({ lotId: x.lotId, volL: num(x.volL) || 1 })); const c = S.length ? codifCtxSources(db, R, S) : {}; const p = c.parentLotId ? codifParentLot(db, R, c.parentLotId) : {};
  const ctx = { date, choix: choix || {}, exclure: partis || [], ...c, ...p, contenantId: contenantId || '' }; let g = null; try { if (!codifManques(db, 'lies', ctx).length) g = codifGenerer(db, 'lies', ctx); } catch (e) { g = null; }
  if (!g || !g.ok || !g.code || (codifUnicite(db, 'lies', date) === 'refus' && codePrisEtape(db, 'lies', g.code, partis))) return defaut();
  const t = codifTrace(g, g.code, choix || {}); return { code: g.code, ...(t ? { codif: t } : {}) };
}
