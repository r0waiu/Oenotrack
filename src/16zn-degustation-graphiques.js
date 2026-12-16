/* ============ DÉGUSTATION : FICHE PROPOSÉE PAR ÉTAPE, COURBES D'UN VIN (0.123.0-alpha.1) ============
   Choix validés le 16/12/2026 :
   - « Proposée d'après l'étape » : dans les réglages, une fiche par étape de dégustation (fiche d'origine ou de l'exploitation) ;
     à la création d'une séance la fiche de l'étape est proposée, toujours modifiable. Réglage commun :
     settings.degustation.fichesEtapes = { [étape]: id de fiche } (absent = fiche d'origine de l'étape, DG_ETAPES[].fiche) ;
     une fiche supprimée depuis ne compte plus (fiche d'origine de l'étape). Une version antérieure garde le réglage et propose la fiche d'origine.
   - « Courbes d'un vin dans le temps » : sur la fiche du lot, note moyenne de chaque séance (ramenée sur 20 quand les barèmes diffèrent)
     et moyenne d'un critère d'une séance à l'autre. Rien n'est gardé : tout est recalculé depuis les séances. */
const DG_COURBE_MAX = 40;
// fiche proposée pour une étape : réglage de l'exploitation (fiche encore présente), sinon fiche d'origine de l'étape
function degFicheEtape(db, etape) {
  const R = ((degReglage(db).fichesEtapes || {}))[etape]; if (R && ftChoix(db).some((x) => x.id === R)) return R;
  return degEtape(etape).fiche || 'complete';
}
// fiches réglées par étape (seulement les étapes réglées, fiche encore présente)
function degFichesEtapes(db) { const R = degReglage(db).fichesEtapes || {}; const out = {}; DG_ETAPES.forEach((e) => { if (R[e.id] && ftChoix(db).some((x) => x.id === R[e.id])) out[e.id] = R[e.id]; }); return out; }
// enregistrer le réglage : { étape: id | '' } (vide ou fiche d'origine de l'étape = réglage retiré pour cette étape)
function degFichesEtapesSet(db, map, uid) {
  const m = map && typeof map === 'object' ? map : {}; const cur = { ...(degReglage(db).fichesEtapes || {}) }; const choix = ftChoix(db);
  for (const [et, id] of Object.entries(m)) {
    if (!DG_ETAPES.some((e) => e.id === et)) return fail('Étape de dégustation inconnue.', { champ: `etape:${et}` });
    if (!id || id === degEtape(et).fiche) { delete cur[et]; continue; }
    if (!choix.some((x) => x.id === id)) return fail('Fiche de dégustation introuvable.', { champ: `etape:${et}` });
    cur[et] = id;
  }
  if (!db.settings) db.settings = {}; db.settings.degustation = { ...((db.settings.degustation) || {}), fichesEtapes: cur, par: uid || '', le: new Date().toISOString() };
  if (!Object.keys(cur).length) delete db.settings.degustation.fichesEtapes;
  return okr();
}
// fiche proposée et niveau proposé pour une nouvelle séance d'une étape
function degFicheProposee(db, etape) { const id = degFicheEtape(db, etape); const t = ftEstType(id) ? ftDe(db, id) : null; return { fiche: id, niveauDefaut: t ? ftNiveau(t.niveauDefaut) : 'simple' }; }
/* courbes d'un lot : L = dégustations du lot (degDuLot, déjà filtrées selon les droits) → points du plus ancien au plus récent
   { degId, date, numero, etape, note, total, note20, n, criteres { id: moyenne (rang) } } et critères communs à au moins deux séances */
// 0.126.0-alpha.1 : match(e, d) = échantillon retenu (par défaut : celui du lot) ; chaque point dit aussi l'échantillon retenu (libellé, lot fini ou non)
function degCourbeLot(db, lotId, L, match) {
  const pts = []; const crit = new Map(); const M = match || ((e) => e.lotId === lotId);
  (L || degDuLot(db, lotId)).filter((x) => x && x.d && (x.d.genre || 'fiche') === 'fiche').forEach((x) => {
    const d = x.d; const retenus = (d.echantillons || []).filter((e) => M(e, d)); const ids = new Set(retenus.map((e) => e.id)); const res = degResultats(db, d); const E = ((res && res.echantillons) || []).filter((e) => ids.has(e.id) && e.n);
    if (!E.length) return; const B = degBareme(d, db); const notes = E.flatMap((e) => (e.notesDetail || []).map((n) => n.note)); const note = dgMoy(notes);
    const cr = {}; const parId = new Map(); E.forEach((e) => (e.criteres || []).forEach((c) => { const p = parId.get(c.id) || { label: c.label, niveaux: c.niveaux, s: 0, n: 0 }; if (c.moyenne != null) { p.s += c.moyenne * c.n; p.n += c.n; } parId.set(c.id, p); }));
    parId.forEach((p, id) => { if (!p.n) return; cr[id] = p.s / p.n; const k = crit.get(id); if (!k) crit.set(id, { id, label: p.label, niveaux: p.niveaux, n: 1 }); else if (k.niveaux.length === p.niveaux.length) k.n += 1; });
    pts.push({ degId: d.id, date: d.date, numero: d.numero || '', etape: d.etape, vin: retenus.map((e) => e.libelle).join(', '), fini: retenus.some((e) => e.kind === 'fini' || e.finiId), note, total: B.total, note20: note == null ? null : (note * 20) / (B.total || 20), n: E.reduce((a, e) => a + e.n, 0), criteres: cr });
  });
  pts.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const P = pts.slice(-DG_COURBE_MAX); const memeBareme = P.every((p) => p.total === (P[0] || {}).total);
  return { points: P, memeBareme, total: memeBareme && P.length ? P[0].total : 20, criteres: [...crit.values()].filter((c) => P.filter((p) => p.criteres[c.id] != null).length >= 2) };
}
/* ============ 0.126.0-alpha.1 : contexte d'un échantillon (conditions des critères) et courbe d'un lot fini ============ */
// lots d'un échantillon : lot, lot de la portion, lot de tirage d'un lot fini, lots d'un projet d'assemblage
function degEchLots(db, e, R) {
  if (!e) return []; if (e.lotId) return [e.lotId];
  if (e.portionId && R && R.portions && R.portions[e.portionId]) return [R.portions[e.portionId].lotId].filter(Boolean);
  if (e.finiId) { const f = ((db && db.lotsFinis) || []).find((x) => x && x.id === e.finiId); return f && f.sourceLotId ? [f.sourceLotId] : []; }
  const P = (e.fictif && e.fictif.parts) || []; return uniq(P.map((p) => p.lotId).filter(Boolean));
}
/* contexte d'un échantillon d'une séance → { etape, qualifs [revendication retenue], phases } : revendication = la plus basse des lots (assemblage
   d'un projet compris) ; phase = celle du stade du lot à la date de la séance (« Flacons » pour un lot fini) ; inconnu = listes vides */
function degEchContexte(db, d, e) {
  const R = d && d.date ? getR(db, d.date) : getR(db); const lots = degEchLots(db, e, R);
  const qs = lots.map((id) => ((R && R.lots && R.lots[id]) || lotById(db, id) || {}).qualif).filter(Boolean);
  const phases = e && e.finiId ? ['bout'] : uniq(lots.map((id) => opPhaseLot(db, R, id)).filter(Boolean));
  return { etape: (d && d.etape) || '', qualifs: qs.length ? [minQualif(qs)] : [], phases };
}
/* courbe d'un lot fini (choix validé « lot fini + lots d'origine ») : séances du lot fini et de ses lots d'origine (lot de tirage ou de mise,
   assemblages, vins clairs — ancestors), de la cuve à la flacon ; filtre(d) = séances dont on voit les résultats → courbe (degCourbeLot) + lignes */
function degCourbeFini(db, finiId, filtre) {
  const f = ((db && db.lotsFinis) || []).find((x) => x && x.id === finiId); if (!f) return { points: [], memeBareme: true, total: 20, criteres: [], lignes: [], lots: [] };
  const amont = new Set(f.sourceLotId ? [f.sourceLotId, ...ancestors(db, f.sourceLotId)] : []);
  const match = (e) => e.finiId === f.id || (!!e.lotId && amont.has(e.lotId));
  const L = ((db && db.degustations) || []).filter((d) => d && (d.echantillons || []).some(match) && (!filtre || filtre(d))).map((d) => ({ d }));
  const C = degCourbeLot(db, '', L, match);
  const lignes = L.map(({ d }) => { const pt = C.points.find((p) => p.degId === d.id); const E = (d.echantillons || []).filter(match);
    return { d, vin: E.map((e) => e.libelle).join(', '), fini: E.some((e) => e.finiId === f.id), note: pt ? pt.note : null, total: degBareme(d, db).total }; })
    .sort((a, b) => (a.d.date < b.d.date ? 1 : a.d.date > b.d.date ? -1 : 0));
  return { ...C, lignes, lots: [...amont] };
}
