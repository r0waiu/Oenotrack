/* ============ CODIFICATION DANS LES FORMULAIRES QUI CRÉENT UN LOT (0.62.0-alpha.1) ============
   Contextes de codification lus dans un formulaire (avant : 51b-codif-spec.jsx, déplacés ici pour être testés sans navigateur) et
   nouveaux formulaires codifiés : carnet de pressoir (marc et fractions, règles « marc » et « fraction »), encuvage des rouges (stade
   « vendange_cuve »), écoulage (« goutte ») et pressurage des marcs (« presse »), mise en bouteille (« mise »).
   Choix validé « message + mise à jour » : tant que la règle ne peut pas produire tout le code (choix de table à faire, donnée du lot encore
   inconnue — codifManques), le champ garde le code d'Œnotrack, l'encadré dit ce qui manque et le code se remplit dès que c'est saisi.
   Trace gardée avec le lot (codifTraceSaisie : celle d'avant si le code n'a pas changé ; « manuel » si le code a été retouché). */

// lots sources d'un formulaire (portions + volumes)
const codifSourcesForm = (Rd, sources) => (sources || []).filter((s) => s && s.portionId && num(s.volL) > 0 && Rd.portions[s.portionId]).map((s) => ({ lotId: Rd.portions[s.portionId].lotId, volL: num(s.volL) }));
const codifPropres = (old) => { if (!old) return []; const m = opCreates(old); return [...(m.lots || []), ...(m.finis || []), ...(old.prepId ? [old.prepId] : [])]; };
// lot dont le code est repris (lot majoritaire des sources, lot de tirage dégorgé, lot qui change de stade)
const codifParentLot = (db, Rd, lotId, old) => {
  const l = Rd.lots[lotId] || lotById(db, lotId); if (!l) return { parent: null, parentCtx: null };
  const prev = old && (l.codesPrecedents || []).find((p) => p && p.opId === old.id); // étape modifiée : le code d'avant le changement
  return { parent: prev ? { code: prev.code, codif: prev.codif || null } : codifParent(l), parentCtx: codifCtxLot(db, Rd, lotId) };
};
function codifCtxPressurage(db, f, old) {
  const comp = { cepages: {}, crus: {}, qualifs: {}, apporteurs: {}, echelles: {} }; const add = (m, k, v) => { if (k) m[k] = (m[k] || 0) + v; };
  (f.charges || []).forEach((c) => { const a = (db.ops || []).find((o) => o.id === c.apportId); if (!a || !(num(c.kg) > 0)) return; { const rp = apportRepartition(a, c.kg); Object.keys(rp).forEach((k) => add(comp.cepages, k, rp[k])); /* 0.71.0-alpha.1 : complantation à parts égales */ } add(comp.crus, a.cruId, num(c.kg)); add(comp.qualifs, a.qualifId || 'conv', num(c.kg)); add(comp.apporteurs, a.apporteurId, num(c.kg)); add(comp.echelles, cruEchelle(db, a.cruId) || 'inconnu', num(c.kg)); });
  const marc = old && old.marc && old.marc.num ? old.marc.num : (typeof numeroSuivant === 'function' ? numeroSuivant(db, 'marc', yearOf(f.date)) : '');
  return { date: f.date, heure: f.heureDebut || '', comp, qualif: f.qualifId || 'conv', millesimes: { [String(f.millesime || yearOf(f.date))]: 1 }, marc, choix: f.codifChoix || {}, exclure: codifPropres(old) };
}
// contexte du code principal d'une opération
function codifCtxForm(db, Rd, type, f, old) {
  const base = { date: f.date, choix: f.codifChoix || {}, exclure: codifPropres(old) };
  switch (type) {
    case 'assemblage': case 'tirage': {
      const S = codifSourcesForm(Rd, f.sources); const c = codifCtxSources(db, Rd, S); const p = c.parentLotId ? codifParentLot(db, Rd, c.parentLotId) : {};
      return { ...base, ...c, ...p, contenantId: f.destId || '', ...(type === 'tirage' ? { nb: f.nbBouteilles, volBouteilleL: f.volBouteilleL } : {}), ...(f.millesime ? { millesimes: { [f.millesime]: 1 } } : {}) };
    }
    case 'degorgement': {
      const c = f.sourceLotId ? codifCtxLot(db, Rd, f.sourceLotId) : {}; const tir = (db.ops || []).find((o) => o && o.type === 'tirage' && o.lotId === f.sourceLotId);
      return { ...base, ...c, ...(f.sourceLotId ? codifParentLot(db, Rd, f.sourceLotId) : {}), dosage: f.dosageGL, nb: f.nb, volBouteilleL: tir ? tir.volBouteilleL : (db.settings || {}).volBouteilleL };
    }
    case 'preparation': { const p = f.sourcePortionId && Rd.portions[f.sourcePortionId]; return { ...base, ...(p ? codifCtxLot(db, Rd, p.lotId) : {}), qualif: f.qualifId || 'conv', ptype: f.ptype }; }
    case 'reprise': {
      const comp = { cepages: {}, crus: {}, echelles: {} }; Object.keys(f.cepages || {}).forEach((k) => { if (num(f.cepages[k]) > 0) comp.cepages[k] = num(f.cepages[k]); });
      (f.crus || []).forEach((x) => { if (x.cruId) { comp.crus[x.cruId] = (comp.crus[x.cruId] || 0) + (num(x.pct) || 1); const e = cruEchelle(db, x.cruId); if (e) comp.echelles[e] = (comp.echelles[e] || 0) + (num(x.pct) || 1); } });
      return { ...base, comp, ...(Object.keys(comp.echelles).length ? {} : { echelle: f.echelle || '' }), qualif: f.qualifId || 'conv', millesimes: /^\d{4}$/.test(String(f.millesime || '')) ? { [f.millesime]: 1 } : {}, contenantId: f.contenantId || '', apporteurId: f.apporteurId || '', codeFournisseur: f.codeFournisseur || '', nb: f.kind === 'bouteilles' ? (Array.isArray(f.flacons) ? String(sum(f.flacons, (x) => (x && hasNum(x.nb) ? num(x.nb) : 0)) || '') : f.nbBouteilles) : '' }; // 0.105.0-alpha.1 : flacons de toutes les lignes
    }
    case 'pressurage': return codifCtxPressurage(db, f, old);
    case 'etape': { if (!f.lotId) return base; const c = codifCtxLot(db, Rd, f.lotId); return { ...base, ...c, ...codifParentLot(db, Rd, f.lotId, old), stade: f.newStade || c.stade, couleur: f.couleur || c.couleur, exclure: [...base.exclure, f.lotId] }; }
    default: return base;
  }
}
// codes proposés aux fractions d'une pressée (règle « fraction » : code du marc repris, compteur partagé) → { fractionId: résultat }
function pressFractionsAuto(db, f, code, Rd, old) {
  const out = {}; if (!codifActif(db, 'fraction', f.date)) return out;
  const ctx = codifCtxPressurage(db, f, old); const gm = codifGenerer(db, 'marc', ctx); const parent = { code, codif: codifTrace(gm, code, f.codifChoix) }; const reserves = [];
  fracPress(db, Object.keys(f.frac || {})).filter((fr) => (f.frac || {})[fr.id]).forEach((fr) => {
    const g = codifGenerer(db, 'fraction', { ...ctx, fractionId: fr.id, comp: { ...ctx.comp, fractions: { [fr.id]: 1 } }, parent, parentCtx: ctx, reserves, groupe: 'pressee' }); out[fr.id] = g; // 0.63.0-alpha.1 : groupe = même pressurage (compteur commun)
    if (g.ok && g.code) reserves.push({ cle: g.cle, cpt: g.cpt, code: g.code, groupe: 'pressee' });
  });
  return out;
}
function pressFractionAuto(db, f, fr, code, Rd, old) { const g = pressFractionsAuto(db, f, code, Rd, old)[fr.id]; return g && g.ok && g.code ? g.code : `${code}-${fr.suffix}`; }


/* ---------- ce qui manque à la règle pour produire le code ---------- */
// éléments du premier niveau (sans condition) : choix de table non fait, donnée du lot vide sans valeur par défaut → [{ type, id, label }]
function codifManques(db, stade, ctx) {
  const v = codifVersion(db, stade, (ctx || {}).date); if (!v) return []; const out = []; const c = ctx || {};
  (v.briques || []).filter((b) => b && !b.si).forEach((b) => {
    if (b.type === 'choix') { const t = codifTable(db, b.tableId); const lid = (c.choix || {})[b.tableId]; if (t && !String(b.defaut || '') && !(t.lignes || []).some((x) => x.id === lid || x.cle === lid)) out.push({ type: 'choix', id: t.id, label: t.nom }); }
    else if (b.type === 'variable' && !String(b.defaut || '')) {
      let s = ''; try { s = codifBriqueRendu(db, c, b, {}, []); } catch (e) { s = ''; }
      if (!String(s || '').trim()) { const d = CODIF_VARS.find((x) => x.id === b.variable); if (!out.some((m) => m.id === b.variable)) out.push({ type: 'donnee', id: b.variable, label: d ? d.label : b.variable }); }
    }
  });
  return out;
}
// texte de ce qui manque (interface)
const codifManquesPhrases = (M) => { const ch = M.filter((m) => m.type === 'choix').map((m) => `« ${m.label} »`); const dn = M.filter((m) => m.type === 'donnee').map((m) => m.label);
  return [ch.length ? `Choisissez ${ch.join(', ')}.` : '', dn.length ? `Données encore inconnues : ${dn.join(', ')}.` : ''].filter(Boolean); };
const codifManquesTexte = (M) => codifManquesPhrases(M).join(' ');
// code proposé par la règle : '' si aucune règle, si la règle échoue ou s'il manque un choix ou une donnée
function codifCodePropose(db, stade, ctx) {
  if (!codifActif(db, stade, (ctx || {}).date)) return ''; if (codifManques(db, stade, ctx).length) return '';
  const g = codifGenerer(db, stade, ctx); return g && g.ok && g.code ? g.code : '';
}
// trace d'un code saisi : celle d'avant si le code n'a pas changé (modification), sinon parties et compteur (ou « manuel »)
function codifTraceSaisie(db, stade, ctx, code, choix, ancien) {
  if (ancien && ancien.codif && norm(String(ancien.code || '')).trim() === norm(String(code || '')).trim()) return ancien.codif;
  if (!codifActif(db, stade, (ctx || {}).date)) return null;
  return codifTrace(codifGenerer(db, stade, ctx), code, choix);
}

/* ---------- nouveaux formulaires codifiés ---------- */
// encuvage d'une vendange rouge : s = { date, heure, charges [{ apportId, kg }], contenantId, millesime, qualifId, codifChoix }
function codifCtxEncuvage(db, s, old) {
  const c = codifCtxPressurage(db, { date: s.date, heureDebut: s.heure || '', charges: s.charges, millesime: s.millesime, qualifId: s.qualifId, codifChoix: s.codifChoix }, old);
  return { ...c, fractionId: 'vendange', comp: { ...c.comp, fractions: { vendange: 1 } }, couleur: s.couleur || encuvageCouleur(db, getR(db, s.date), s.charges) /* 0.203.0-alpha.1 */, contenantId: s.contenantId || '' };
}
// écoulage (vin de goutte) ou pressurage des marcs (vin de presse) : s = { date, heure, portionId, destId, codifChoix }
function codifCtxRougeSortie(db, R, s, sousType, old) {
  const fr = sousType === 'pressurage_marcs' ? 'presse' : 'goutte'; const p = R && R.portions && R.portions[s.portionId];
  const base = { date: s.date, heure: s.heure || '', choix: s.codifChoix || {}, exclure: codifPropres(old), fractionId: fr, contenantId: s.destId || '' };
  if (!p) return { ...base, comp: { fractions: { [fr]: 1 } } };
  const c = codifCtxLot(db, R, p.lotId); return { ...c, ...codifParentLot(db, R, p.lotId), ...base, comp: { ...(c.comp || {}), fractions: { [fr]: 1 } } };
}
// mise en bouteille : s = { date, heure, sources [{ portionId, volL }], formats, codifChoix } (comme un tirage : lots mis, cuve majoritaire)
function codifCtxMise(db, R, s, old) {
  const S = codifSourcesForm(R, s.sources); const c = codifCtxSources(db, R, S); const p = c.parentLotId ? codifParentLot(db, R, c.parentLotId) : {};
  const F = (s.formats || []).filter((x) => num(x.nb) > 0); const nb = sum(F, (x) => num(x.nb));
  return { date: s.date, heure: s.heure || '', choix: s.codifChoix || {}, exclure: codifPropres(old), ...c, ...p, ...(nb ? { nb } : {}) };
}
// pressée du carnet de pressoir : code proposé à chaque fraction (règle « fraction »), sinon code du marc + suffixe (comme avant)
function marcFractionCode(db, f, fractionId, code, old) {
  const fr = fracDef(db, fractionId) || { id: fractionId, suffix: fractionId }; if (!codifActif(db, 'fraction', f.date)) return `${code}-${fr.suffix}`;
  const g = pressFractionsAuto(db, f, code, null, old)[fractionId]; return g && g.ok && g.code ? g.code : `${code}-${fr.suffix}`;
}
// traces du carnet de pressoir (marcSave) : marc et fractions
function codifMarcTracer(db, f, spec, old) {
  if (!spec || !spec.parentSpec) return; const choix = f.codifChoix || {};
  const ancien = (id) => (id ? (db.lots || []).find((l) => l && l.id === id) : null);
  if (codifActif(db, 'marc', f.date)) { const k = codifTraceSaisie(db, 'marc', codifCtxPressurage(db, f, old), spec.parentSpec.code, choix, ancien(old && old.parentLotId)); if (k) spec.parentSpec.codif = k; }
  if (codifActif(db, 'fraction', f.date)) {
    const G = pressFractionsAuto(db, f, spec.parentSpec.code, null, old);
    (spec.fractions || []).forEach((x) => { const of = old && (old.fractions || []).find((y) => y.fractionId === x.fractionId); const a = ancien(of && of.lotId);
      const k = a && a.codif && norm(String(a.code || '')).trim() === norm(String(x.code || '')).trim() ? a.codif : codifTrace(G[x.fractionId], x.code, choix); if (k) x.codif = k; });
  }
}

/* ---------- règle pas encore en vigueur à la date de l'opération ---------- */
// une version datée après l'opération (ex. règle créée aujourd'hui, pesée des vendanges saisie après coup) → { des } sinon null
function codifVersionAVenir(db, stade, date) {
  if (!stade || !isoOK(date) || codifActif(db, stade, date)) return null;
  const v = codifVersions(db, stade).find((x) => x && x.des && x.des > date && !x.defaut && (x.briques || []).length); return v ? { des: v.des, version: v.id } : null;
}
// date d'effet proposée dans l'atelier : début de la campagne active quand il est passé (les lots déjà créés ne changent jamais)
function codifDesCampagne(db) {
  const c = (db.campagnes || []).find((x) => x && x.id === (db.settings || {}).campagneActive) || null; const d = c && isoOK(c.debut) ? c.debut : '';
  return d && d < todayISO() ? d : '';
}
