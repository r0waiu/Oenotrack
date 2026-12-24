/* ============ CAVE ET OPÉRATIONS : LES RESTES (0.196.0-alpha.1) ============
   – mise en flacons : emplacement des flacons finis (op.finiPlaceId, lu par toutes les versions depuis 0.181) ;
   – réception : emplacement d'une ligne de flacons dégorgés ou mis (flacons[].placeFini) ;
   – repli de plusieurs lots, d'un lot fini, repli ou blocage planifié ; vin bloqué rappelé dans tous les formulaires ;
   – destination facultative et heure : voir les formulaires. Rien de calculé n'est gardé. */

/* ---------- emplacement d'arrivée des flacons finis d'une réception ---------- */
// ligne de flacons finis d'une réception : { placeFini } | {} | { msg, champ }
function receptionLignePlaceFini(db, x, ch) {
  if (!receptionEtatFini(x.etat)) return {}; const pl = x.placeFini ? String(x.placeFini) : ''; if (!pl || pl === BT_SANS_PLACE) return {};
  return emplacementDe(db, pl) ? { placeFini: pl } : { msg: 'Emplacement introuvable.', champ: `${ch}.placeFini` };
}
// flacons finis reçus, par emplacement choisi sur leur ligne : [{ place, nb }] (vide : aucun emplacement choisi)
function receptionFinisPlaces(op) {
  if (!op || op.type !== 'reprise') return []; const M = new Map(); receptionFinis(receptionFlacons(op)).forEach((x) => { if (x.placeFini) M.set(x.placeFini, (M.get(x.placeFini) || 0) + num(x.nb)); });
  return [...M.entries()].map(([place, nb]) => ({ place, nb }));
}
// lignes d'arrivée ramenées au stock : les flacons déjà sortis sont pris dans les dernières lignes
function flaconsArriveeLignes(op, stock) { let r = Math.max(0, stock); return receptionFinisPlaces(op).map((x) => { const n = Math.min(r, x.nb); r -= n; return { place: x.place, nb: n }; }).filter((x) => x.nb > 0); }

/* ---------- repli d'un lot fini ----------
   Opération « declassement » de sous-type repli_revendication avec finiId (lotId vide : une version antérieure la garde sans effet).
   La revendication du lot fini suit : lotsFinis[].qualif = celle du dernier repli, qualifAvant = celle d'avant, qualifRepli = celle posée
   ici (reconnaît une valeur réécrite par la correction du dégorgement). L'appellation de repli est lue sur la fiche. */
const estRepliFini = (o) => estRepli(o) && !!o.finiId;
const finiReplis = (db, finiId) => (db.ops || []).filter((o) => estRepliFini(o) && o.finiId === finiId).sort(byDate);
// revendication d'un lot fini avant tout repli
const finiQualifBase = (f) => (f ? (f.qualifRepli !== undefined && f.qualif === f.qualifRepli ? f.qualifAvant : f.qualif) || 'conv' : 'conv');
// revendication posée par les replis d'avant une date (sans une opération)
function finiQualifAu(db, f, date, sauf) { const L = finiReplis(db, f.id).filter((o) => o.id !== sauf && (!date || o.date <= date)); return L.length ? L[L.length - 1].qualifId : finiQualifBase(f); }
// à refaire après tout enregistrement, suppression ou ouverture : objets remplacés, idempotent
function finisRepliAppliquer(db) {
  const L = Array.isArray(db.lotsFinis) ? db.lotsFinis : []; const M = {}; let n = 0; (db.ops || []).forEach((o) => { if (estRepliFini(o)) (M[o.finiId] = M[o.finiId] || []).push(o); });
  if (!Object.keys(M).length && !L.some((f) => f && f.qualifRepli !== undefined)) return 0;
  db.lotsFinis = L.map((f) => { if (!f) return f; const R = (M[f.id] || []).slice().sort(byDate); const base = finiQualifBase(f);
    if (!R.length) { if (f.qualifRepli === undefined) return f; n += 1; const g = { ...f, qualif: base }; delete g.qualifRepli; delete g.qualifAvant; return g; }
    const q = R[R.length - 1].qualifId; if (f.qualif === q && f.qualifRepli === q && f.qualifAvant === base) return f; n += 1; return { ...f, qualif: q, qualifRepli: q, qualifAvant: base }; });
  return n;
}
// lots finis que l'on peut replier à une date : des flacons en stock (nus, habillés ou en cartons)
const repliFinis = (db, date) => (db.lotsFinis || []).filter((f) => f && f.id && (!date || !f.date || f.date <= date) && finiStockTotal(db, f, date) > 0).sort((a, b) => frCompareNum(a.code || '', b.code || ''));
function finiStockTotal(db, f, date) { const o = { date: date || '' }; return Math.max(0, habStock(db, { type: 'fini', id: f.id }, o)) + sum(habillages(db).filter((h) => (!date || h.date <= date) && (habillageFini(db, h) || {}).id === f.id), (h) => Math.max(0, habStock(db, { type: 'habillage', id: h.id }, o))); }
function repliFiniSpec(db, s, old) {
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' }); const f = finiDe(db, s.finiId); if (!f) return fail('Choisissez le lot fini à replier.', { champ: 'lotId' });
  if (f.date && s.date < f.date) return fail('Ce lot fini n’existe pas encore à cette date.', { champ: 'date' });
  if (!(old && old.finiId === f.id) && !repliFinis(db, s.date).some((x) => x.id === f.id)) return fail(`Le lot fini ${f.code || ''} n’a plus de flacons à cette date.`, { champ: 'lotId' });
  const c = repliChamps(db, s, old, finiQualifAu(db, f, s.date, old ? old.id : '')); if (!c.ok) return c;
  return okr({ spec: { type: 'declassement', sousType: REPLI_SOUS_TYPE, date: s.date, heure: s.heure || '', lotId: '', finiId: f.id, qualifId: c.q, repli: c.repli, notes: repliTexte(db, c.repli), operateurs: Array.isArray(s.operateurs) ? s.operateurs : [] }, lot: f, de: c.cur, vers: c.q });
}

/* ---------- repli de plusieurs lots en une saisie ----------
   s.autres = [identifiants de lots, ou « fini:<id> »] : même date, même revendication, même appellation et même motif ; une opération par
   lot, réunies en une saisie (groupe.action « op:repli_revendication »), tout ou rien. */
const REPLI_MULTI_MAX = 100;
const repliCible = (v) => { const x = String(v || ''); return x.startsWith('fini:') ? { lotId: '', finiId: x.slice(5) } : { lotId: x, finiId: '' }; };
const repliCibleVal = (s) => (s && s.finiId ? `fini:${s.finiId}` : (s && s.lotId) || '');
const repliCibleCode = (db, v) => { const c = repliCible(v); return (c.finiId ? finiDe(db, c.finiId) : lotById(db, c.lotId) || {}).code || '?'; };
function repliMultiSave(db, s, opts) {
  const A = (Array.isArray(s.autres) ? s.autres : []).filter(Boolean); if (!A.length) return repliSave(db, s, null, opts);
  if (s.portionId) return fail('Le repli d’une seule cuve se saisit seul : retirez les autres lots.', { champ: 'autres' }); const T = [repliCibleVal(s), ...A];
  if (new Set(T).size !== T.length) return fail('Ce lot est déjà dans la liste.', { champ: 'autres' }); if (T.length > REPLI_MULTI_MAX) return fail(`Au plus ${REPLI_MULTI_MAX} lots par saisie.`, { champ: 'autres' });
  const gid = nid(db, 'grp'); const ids = []; let alertes = 0;
  for (let i = 0; i < T.length; i += 1) { const r = repliSave(db, { ...s, autres: [], ...repliCible(T[i]) }, null, opts); if (!r.ok) return fail(`Lot ${repliCibleCode(db, T[i])} : ${r.msg}`, { champ: i ? 'autres' : r.champ }); r.op.groupe = { id: gid, action: `op:${REPLI_SOUS_TYPE}`, rang: i, nb: T.length }; ids.push(r.op.id); alertes += r.alertes || 0; }
  return okr({ op: (db.ops || []).find((o) => o.id === ids[0]), ids, gid, alertes });
}

/* ---------- repli ou blocage planifié ---------- */
// opération à réaliser d'un formulaire propre (repli, réserve) : type de base du catalogue, sous-type dans le formulaire
function proprePlanifier(db, catId, f, resume, prevId) {
  const c = opDef(db, catId); if (!c) return fail('Opération inconnue.'); return previsionSave(db, { type: c.base || catId, date: f.date, f: { ...f, sousType: catId }, resume, notes: f.notes || f.note || '' }, prevId || undefined);
}

/* ---------- plan de cave : dessin déplacé à la souris (ou aux flèches) ---------- */
// déplacement permis : le cadre du dessin reste dans le plan
function planEmpDecalage(plan, id, dx, dy) { const F = planEmpFormes(plan).filter((f) => planEmpId(f) === id); if (!F.length) return { dx: 0, dy: 0 }; const x0 = Math.min(...F.map((f) => f.x)); const y0 = Math.min(...F.map((f) => f.y)); const x1 = Math.max(...F.map((f) => f.x + f.w)); const y1 = Math.max(...F.map((f) => f.y + f.h)); return { dx: Math.max(-x0, Math.min(1 - x1, num(dx))), dy: Math.max(-y0, Math.min(1 - y1, num(dy))) }; }
// dessins qui suivent : les siens et ceux de ses sous-emplacements
const planEmpSuivis = (db, plan, id) => planEmpFormes(plan).filter((f) => emplacementLignee(db, planEmpId(f)).some((e) => e.id === id));
/* dessin déplacé de (dx, dy), en parts du plan → okr({ n, dans }) ; dans = autre emplacement dans lequel une palette, un pupitre, une
   gyropalette ou une caisse vient d'être posé ('' sinon) : c'est à l'utilisateur de dire s'il y est aussi rangé */
function planEmpDeplacer(db, planId, id, dx, dy, uid, maintenant) {
  const p = planLieuxDe(db, planId); const e = emplacementDe(db, id); if (!p) return fail('Plan introuvable.'); if (!e || !planEmpFormes(p).some((f) => planEmpId(f) === id)) return fail('Cet emplacement n’est pas dessiné sur ce plan.');
  const D = planEmpDecalage(p, id, dx, dy); if (Math.abs(D.dx) < 0.0005 && Math.abs(D.dy) < 0.0005) return okr({ n: 0, dans: '' }); const L = planEmpSuivis(db, p, id).map((f) => f.id);
  for (const fid of L) { const f = planListe(planLieuxDe(db, planId), 'formes').find((y) => y.id === fid); const r = planFormeSave(db, planId, { id: fid, x: Math.max(0, Math.min(1 - f.w, f.x + D.dx)), y: Math.max(0, Math.min(1 - f.h, f.y + D.dy)), w: f.w, h: f.h }, uid, maintenant); if (!r.ok) return r; }
  return okr({ n: L.length, dans: planEmpDans(db, planLieuxDe(db, planId), id) });
}
// plus petit emplacement du plan qui contient le centre du dessin, s'il n'est pas déjà celui où l'emplacement mobile est rangé
function planEmpDans(db, plan, id) {
  const e = emplacementDe(db, id); if (!emplacementMobile(e)) return ''; const f = planEmpFormes(plan).find((x) => planEmpId(x) === id); if (!f) return ''; const c = [f.x + f.w / 2, f.y + f.h / 2]; const pris = new Set(planEmpSuivis(db, plan, id).map(planEmpId));
  const L = planEmpFormes(plan).filter((x) => !pris.has(planEmpId(x)) && emplacementDe(db, planEmpId(x)) && planDedans(planFormePts(x), c)).sort((a, b) => a.w * a.h - b.w * b.h); const v = L.length ? planEmpId(L[0]) : ''; return v && v !== (e.parentId || '') ? v : '';
}
