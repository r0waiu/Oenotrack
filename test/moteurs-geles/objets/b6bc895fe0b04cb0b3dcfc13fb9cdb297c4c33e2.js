/* ============ JOURNAL : SAISIES GROUPÉES REGROUPÉES (0.74.0-alpha.5) ============
   Une saisie groupée (op.groupe.id : une opération par cuve ou par lot, reliées) apparaît sur UNE ligne repliable du journal des
   opérations et de « À réaliser & fiches » (choix validés « une ligne repliable », « Corriger + ⋯ », « groupe avec les retenues »,
   bascule « Grouper / Détailler » retenue sur l'appareil, aussi « À réaliser ») : la ligne prend la place de la première opération
   retenue du groupe (ordre du journal), « ▸ » déplie les opérations retenues par les filtres ; un groupe filtré dit « n sur m ».
   Rien n'est gardé dans la base : simple présentation. */
const JOURNAL_VUES = ['groupe', 'detail'];
const JOURNAL_VUE_DEFAUT = 'groupe';
const journalVueNorm = (v) => (JOURNAL_VUES.includes(v) ? v : JOURNAL_VUE_DEFAUT);
// identifiant du groupe d'une opération ou d'une opération à réaliser ('' sans groupe)
const journalGid = (x) => (x && x.groupe && typeof x.groupe.id === 'string' ? x.groupe.id : '');
// nombre d'éléments de chaque groupe dans une liste complète (base entière : opérations, ou opérations à réaliser)
function journalGroupesComptes(L) {
  const n = {}; (L || []).forEach((x) => { const g = journalGid(x); if (g) n[g] = (n[g] || 0) + 1; }); return n;
}
/* rows = lignes déjà filtrées et triées ; gidDe(row) → identifiant du groupe ; comptes = { gid: nombre total d'éléments }.
   → [{ kind: 'op', id, r } | { kind: 'groupe', id: 'g:<gid>', gid, rows, total, filtre }] ; un groupe d'un seul élément en tout
   reste une ligne simple ; un groupe dont une seule opération est retenue reste un groupe (« 1 sur 3 »). */
function journalRegrouper(rows, gidDe, comptes) {
  const out = []; const parG = new Map(); const de = gidDe || ((r) => journalGid(r && (r.op || r)));
  (rows || []).forEach((r) => {
    const g = de(r);
    if (!g) { out.push({ kind: 'op', id: r.id, r }); return; }
    let e = parG.get(g);
    if (!e) { e = { kind: 'groupe', id: `g:${g}`, gid: g, rows: [] }; parG.set(g, e); out.push(e); }
    e.rows.push(r);
  });
  return out.map((e) => {
    if (e.kind !== 'groupe') return e;
    const total = Math.max(e.rows.length, num((comptes || {})[e.gid]) || 0);
    if (total <= 1) return { kind: 'op', id: e.rows[0].id, r: e.rows[0] };
    return { ...e, total, filtre: e.rows.length < total };
  });
}
// totaux d'un groupe du journal : lignes { op, lots, conts, vol, warns, locked } → lots et contenants réunis (ordre gardé), volume
// additionné (null si aucune ligne n'a de volume), opérateurs réunis, avertissements comptés, figée si une ligne l'est, dates extrêmes
function journalGroupeTotaux(rows) {
  const L = rows || []; const lots = []; const conts = []; const qui = []; let vol = null; let nWarns = 0; let locked = false; let dMin = ''; let dMax = '';
  const ajout = (A, xs) => (xs || []).forEach((x) => { if (x && !A.includes(x)) A.push(x); });
  L.forEach((r) => {
    ajout(lots, r.lots); ajout(conts, r.conts); ajout(qui, (r.op || {}).operateurs);
    if (r.vol != null && Number.isFinite(Number(r.vol))) vol = (vol || 0) + Number(r.vol);
    nWarns += (r.warns || []).length; if (r.locked) locked = true;
    const d = (r.op || {}).date || ''; if (d) { if (!dMin || d < dMin) dMin = d; if (!dMax || d > dMax) dMax = d; }
  });
  return { lots, conts, operateurs: qui, vol, nWarns, locked, dateMin: dMin, dateMax: dMax, n: L.length };
}
