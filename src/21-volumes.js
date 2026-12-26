/* ============ VOLUMES IMPOSSIBLES REFUSÉS (0.88.0-alpha.1, audit complet, lot 4, constat M-M2) ============
   Choix validé par l'exploitation : un volume prélevé au-delà du stock d'une portion (cuve) à la date de l'opération, des pertes plus
   grandes que le volume repris, ou plus de bouteilles dégorgées ou cassées que celles sur lattes sont REFUSÉS (message sous le champ),
   avec une tolérance de 0,5 L (arrondis des jaugeages). Avant : seule la sortie de cave était contrôlée — un assemblage de 3 000 + 1 000 L
   sur 1 000 + 1 000 L disponibles était accepté (composition 75/25 au lieu de 50/50), 5 000 bouteilles dégorgées pour 1 000 sur lattes.
   Le contrôle porte sur l'état juste avant l'opération (replayAvant : les opérations du même jour placées après elle ne comptent pas) ;
   une opération corrigée sans toucher à ses volumes (notes, opérateurs…) n'est jamais refusée, même si une saisie d'avant était fausse. */
const VOL_TOLERANCE_L = 0.5;
// 0.204.0-alpha.1 (audit L4-16) : petit contenant — tolérance ramenée à 5 % de son contenu (8,5 L n'est plus accepté d'une bonbonne de 8 L)
const volTolerance = (stockL) => Math.min(VOL_TOLERANCE_L, Math.max(0.02, num(stockL) * 0.05));
// champs d'une opération qui décident de ses volumes (comparés avant / après une correction)
const VOL_CHAMPS = ['type', 'sousType', 'date', 'portionId', 'volL', 'sources', 'pertes', 'nb', 'sourceLotId', 'sourcePortionId', 'sourceVolL', 'format', 'prepUses', 'finiId', 'habId', 'destId', 'envoi', 'repartition', 'depot', 'deStade', 'dePlace', 'deRang', 'deRef'];
const volEmpreinte = (o) => JSON.stringify(VOL_CHAMPS.map((k) => (o && o[k] !== undefined ? o[k] : null)));
// état rejoué juste avant l'opération ; seq : place prévue dans la journée
function volEtatAvant(db, spec, old, seq) {
  const exclure = [old && old.id, old && old.recalageId, ...((db.ops || []).filter((o) => o && old && o.cuveAuto && o.cuveAuto.origineId === old.id).map((o) => o.id))];
  return replayAvant(db, { date: spec.date, seq: hasNum(seq) ? num(seq) : Infinity }, exclure);
}
// portion d'un état rejoué (identifiant d'origine d'une portion fusionnée compris)
const volPortion = (R, id) => (id && ((R.portions || {})[id] || (R.portions || {})[(R.alias || {})[id]])) || null;
// contrôle → { msg, champ } ou null
function opVolumesControle(db, spec, old, seq) {
  if (!spec || !isoOK(spec.date)) return null;
  const t = spec.type; const T = VOL_TOLERANCE_L;
  { const cp = compSaisieControle(db, spec, old); if (cp) return cp; } // 0.144.0-alpha.1 : le vin va dans un compartiment, jamais dans son cadre
  { const lq = liqSaisieControle(db, spec, old, seq); if (lq) return lq; } // 0.109.0-alpha.1 : liqueur en cuve, prises au-delà du restant
  // 0.103.0-alpha.1 : étape sur des bouteilles (nombre, format, état et emplacement d'origine) — contrôlée quand ces champs changent
  if (t === 'etape' || t === 'tirage') { // 0.146.0-alpha.1 : rangement des flacons (pupitre, caisses × flacons = flacons concernés)
    const rk = (o) => JSON.stringify((o && o.rangement) || null); if (!old || rk(old) !== rk(spec) || (spec.rangement && JSON.stringify(old.nb) !== JSON.stringify(spec.nb))) {
      const rn = btRangementNorm(db, spec.rangement); if (rn.msg) return { msg: rn.msg, champ: rn.champ };
      const rc = btRangementControle(db, rn.rangement, t === 'tirage' ? spec.nbBouteilles : spec.nb, t === 'etape' ? spec.sousType : '', t === 'tirage' ? spec.formats : null); if (rc) return rc; }
  }
  if (t === 'etape') {
    const E = ['date', 'lotId', 'nb', 'format', 'deStade', 'dePlace', 'versPlace', 'newStade', 'deRang', 'deRef']; const v = (o, k) => JSON.stringify(o && o[k] !== undefined && o[k] !== '' ? o[k] : null);
    if (old && E.every((k) => v(old, k) === v(spec, k))) return null;
    if (!hasNum(spec.nb) && !spec.dePlace && !spec.versPlace && !spec.deStade && !spec.deRang) return null; // étape sur tout le lot, comme avant
    return btEtapeControle(db, volEtatAvant(db, spec, old, seq), spec);
  }
  if (t === 'reprise' && old && Array.isArray(spec.flacons) && typeof receptionFiniControle === 'function') { const rc = receptionFiniControle(db, old, receptionFlacons(spec)); if (rc) return rc; } // 0.105.0-alpha.1 : lot fini d'une réception jamais sous ses flacons déjà utilisés
  if (t === 'degorgement') { const fa = finiArriveeControle(db, spec, old); if (fa) return fa; } // 0.165.0-alpha.1 : lot fini d'arrivée d'un transvasage, flacons déjà utilisés d'un lot fini
  if (!['debourbage', 'soutirage', 'transfert', 'sortie', 'filtration', 'assemblage', 'tirage', 'preparation', 'alimentation', 'degorgement', 'casse'].includes(t)) return null;
  if (old && volEmpreinte(old) === volEmpreinte(spec)) return null; // rien de ce qui décide des volumes n'a changé
  const R = volEtatAvant(db, spec, old, seq);
  const pertes = (L) => sum((Array.isArray(L) ? L : []).filter((x) => x && typeof x === 'object'), (x) => Math.max(0, num(x.volL)));
  if (['debourbage', 'soutirage', 'transfert', 'sortie'].includes(t)) {
    const p = volPortion(R, spec.portionId); if (!p) return null; // portion absente : déjà signalée par le rejeu (« introuvable »)
    if (num(spec.volL) > p.vol + volTolerance(p.vol)) return { msg: `Volume supérieur au stock de la cuve à cette date (${fmtL(p.vol)} disponibles).`, champ: 'volL' };
    if (pertes(spec.pertes) > Math.max(0, num(spec.volL)) + T) return { msg: `Les pertes (${fmtL(pertes(spec.pertes))}) dépassent le volume repris (${fmtL(spec.volL)}).`, champ: 'pertes' };
    return null;
  }
  if (t === 'filtration') { const p = volPortion(R, spec.portionId); if (p && pertes(spec.pertes) > p.vol + T) return { msg: `Les pertes (${fmtL(pertes(spec.pertes))}) dépassent le volume de la cuve (${fmtL(p.vol)}).`, champ: 'pertes' }; return null; }
  if (t === 'assemblage' || t === 'tirage') {
    const S = (Array.isArray(spec.sources) ? spec.sources : []).map((s, i) => ({ s, i })).filter((x) => x.s && typeof x.s === 'object');
    const par = {}; S.forEach(({ s, i }) => { const p = volPortion(R, s.portionId); if (!p) return; const k = p.id; (par[k] = par[k] || { p, v: 0, i }).v += Math.max(0, num(s.volL)); });
    for (const k of Object.keys(par)) { const x = par[k]; if (x.v > x.p.vol + volTolerance(x.p.vol)) return { msg: `Volume pris dans cette cuve supérieur à son stock à cette date (${fmtL(x.v)} demandés, ${fmtL(x.p.vol)} disponibles).`, champ: `sources.${x.i}.volL` }; }
    const tot = sum(Object.values(par), (x) => x.v) + sum((Array.isArray(spec.prepUses) ? spec.prepUses : []).filter((u) => u && typeof u === 'object'), (u) => Math.max(0, num(u.volL)));
    { const fb = t === 'assemblage' ? filtrBourbesControle(R, spec) : null; if (fb) return fb; } // 0.170.0-alpha.1 : filtration des bourbes
    if (t === 'assemblage' && pertes(spec.pertes) > tot + T) return { msg: `Les pertes (${fmtL(pertes(spec.pertes))}) dépassent le volume assemblé (${fmtL(tot)}).`, champ: 'pertes' };
    return null;
  }
  if (t === 'preparation' || t === 'alimentation') {
    if (!spec.sourcePortionId || !(num(spec.sourceVolL) > 0)) return null; const p = volPortion(R, spec.sourcePortionId); if (!p) return null;
    if (num(spec.sourceVolL) > p.vol + volTolerance(p.vol)) return { msg: `Vin prélevé supérieur au stock de la cuve à cette date (${fmtL(p.vol)} disponibles).`, champ: 'sourceVolL' };
    return null;
  }
  if (t === 'casse' && spec.finiId) return typeof finiSortieControle === 'function' ? finiSortieControle(db, spec, old && old.id) : null; // 0.105.0-alpha.1 : sortie d'un lot fini
  if (t === 'degorgement' || t === 'casse') {
    const tr = (R.tir || {})[spec.sourceLotId]; if (!tr) return null; { const dp = depotControle(R, spec); if (dp) return dp; } /* 0.170.0-alpha.1 : dépôt récupéré */ const ecN = t === 'degorgement' ? btEcartTotal(spec) : 0; const n = num(spec.nb) + ecN; // 0.104.0-alpha.1 : bouteilles écartées comptées avec les dégorgées
    if (n > tr.nb + 1e-9) return { msg: t === 'casse' ? `Flacons cassés plus nombreux que ceux sur lattes à cette date (${fmt(tr.nb)}).` : ecN > 0 ? `Flacons dégorgés et écartés plus nombreux que ceux sur lattes à cette date (${fmt(tr.nb)}).` : `Flacons dégorgés plus nombreux que ceux sur lattes à cette date (${fmt(tr.nb)}).`, champ: 'nb' };
    const fm = spec.format; if (fm && tr.restants && hasNum(tr.restants[fm]) && n > num(tr.restants[fm]) + 1e-9) return { msg: `Seulement ${fmt(tr.restants[fm])} flacons « ${tirFormatNom(fm)} » sur lattes à cette date.`, champ: 'nb' };
    if (fm && tr.restants && Object.keys(tr.restants).length && !hasNum(tr.restants[fm])) return { msg: 'Ce lot n’a pas été tiré dans ce format.', champ: 'format' };
    // 0.103.0-alpha.1 : emplacement et état d'origine ; dégorgement des bouteilles sur pointes seulement (choix de l'exploitation)
    if (spec.dePlace && spec.dePlace !== BT_SANS_PLACE && !emplacementDe(db, spec.dePlace)) return { msg: 'Emplacement introuvable.', champ: 'dePlace' };
    if (btTas(tr).length) {
      const f1 = tirFormatDe(tr, fm); const F = btFiltreOp({ format: f1, deStade: t === 'casse' ? spec.deStade : '', dePlace: spec.dePlace, deRang: spec.deRang, deRef: spec.deRef }); // 0.148.0-alpha.1 : rangement d'origine
      if (t === 'degorgement' && spec.sousType !== SANS_DEGORGEMENT && btRegleDegorgement(db)) { const d = btDegorgeables(db, tr, F); const ici = btDispo(tr, F);
        if (n > d + 1e-9) return { msg: d > 0 ? (spec.dePlace ? `Seulement ${fmt(d)} flacon(s) sur pointes à cet emplacement à cette date (${fmt(ici)} en stock) : enregistrez d’abord le remuage des autres.` : `Seulement ${fmt(d)} flacon(s) sur pointes à cette date (${fmt(ici)} en stock) : enregistrez d’abord le remuage des autres.`) : ici > 0 ? 'Aucun flacon de ce choix n’est sur pointes à cette date : enregistrez d’abord le remuage.' : 'Aucun flacon ne correspond à ce choix à cette date.', champ: 'nb' }; }
      else { const d = btDispo(tr, F); if (n > d + 1e-9) return { msg: d > 0 ? `Seulement ${fmt(d)} flacon(s) correspondent à ce choix à cette date (${fmt(tr.nb)} en stock pour ce lot).` : 'Aucun flacon ne correspond à ce choix à cette date.', champ: 'nb' }; }
    }
    return null;
  }
  return null;
}

/* ---------- format des bouteilles dégorgées ou cassées (0.88.0-alpha.1, audit M-M5, M-M8) ---------- */
// formats encore sur lattes d'un lot à la date du formulaire : [{ format, nb, L, label }] (un lot repris en bouteilles n'en a pas)
const degFormatsOptions = (Rd, lotId) => tirRestants(((Rd && Rd.tir) || {})[lotId]).map((x) => ({ ...x, label: (tirageFormat(x.format) || {}).label || 'Autre format' }));
// format retenu d'un formulaire : choisi, sinon le seul format sur lattes ; plusieurs formats sans choix → refus
function degFormatChoix(Rd, f) {
  const t = ((Rd && Rd.tir) || {})[f.sourceLotId]; const F = t && t.restants ? Object.keys(t.restants) : [];
  const fm = f.format || (F.filter((k) => t.restants[k] > 0).length === 1 ? F.find((k) => t.restants[k] > 0) : '');
  if (!fm) return F.filter((k) => t.restants[k] > 0).length > 1 ? { err: 'Choisissez le format des flacons (le lot en a plusieurs sur lattes).' } : { spec: {} };
  const L = num((t && t.formatsL && t.formatsL[fm]) || (tirageFormat(fm) || {}).L);
  return { spec: { format: fm, ...(L > 0 ? { volBouteilleL: L } : {}) } };
}
