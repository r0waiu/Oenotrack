/* ============ TRAÇABILITÉ À CHAQUE ÉTAPE (0.28.0-alpha.1) : du raisin au dégorgé ============
   Recherche par n'importe quel repère — n° de pesée ou de marc, code de lot (moût, vin, assemblage, cuvée de tirage), lot fini (dégorgé),
   cuve, apporteur ou cru, n° de bon, de DAE ou de lot du fournisseur, date — puis la chaîne complète autour de ce qui est trouvé :
   en amont jusqu'aux pesées et aux entrées de moûts, en aval jusqu'aux lots finis et aux expéditions (un pas en amont, un pas en aval
   à chaque étape : règlement (CE) n° 178/2002, article 18). */
// 0.58.0-alpha.2 : étape « Mise en bouteille » (lot de mise et son lot fini) avant les lots dégorgés
const ETAPES_TRACE = [['raisin', 'Raisins (pesées)'], ['pressurage', 'Pressurage (marcs)'], ['mout', 'Moûts et vins'], ['assemblage', 'Assemblages et vins de réserve'], ['tirage', 'Tirage (sur lattes)'], ['mise', 'Mise en flacons'], ['fini', 'Dégorgé (lots finis)'], ['sortie', 'Expéditions et sorties']];
const etapeLot = (l) => (!l ? 'mout' : l.type === 'cuvee_tirage' ? 'tirage' : l.type === 'mise_bouteille' ? 'mise' : ['assemblage', 'vin_reserve'].includes(l.type) ? 'assemblage' : l.type === 'pressee' ? 'pressurage' : 'mout');
const etapeFini = (f) => (f && f.mise ? 'mise' : 'fini');
const etapeRang = (e) => ETAPES_TRACE.findIndex((x) => x[0] === e);
// date saisie (21/11/2026, 21/11/26, 2026-11-21) → ISO
function traceDateQ(t) {
  const m = String(t || '').trim().match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})$/); if (m) { const y = m[3].length === 2 ? `20${m[3]}` : m[3]; const iso = `${y}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`; return isoValide(iso) ? iso : ''; }
  return isoValide(String(t || '').trim()) ? String(t).trim() : '';
}
function traceChercher(db, R, q) {
  const brut = String(q || '').trim(); const t = norm(brut).trim(); if (t.length < 1) return [];
  const out = []; const vus = new Set(); const add = (x) => { const k = `${x.type}\u0001${x.id}`; if (!vus.has(k)) { vus.add(k); out.push(x); } }; // 0.58.0-alpha.2 : Set (plus de parcours de la liste à chaque ajout)
  // « pesée 12 », « marc 3 » ; aussi dans les autres langues de l'interface (weighing, pesada, pesata, Wägung, pesagem ; press load…)
  const mP = t.match(/^(?:pesee|p|weighing|pesada|pesata|wagung|pesagem)\s*(?:n°|no\.?|nr\.?|n\.?º?|#)?\s*([a-z]\s*[-–]?\s*)?(\d+)$/); const mM = t.match(/^(?:marc|m|press load|load|prensada|pressata|pressung|prensagem)\s*(?:n°|no\.?|nr\.?|n\.?º?|#)?\s*([a-z]\s*[-–]?\s*)?(\d+)$/); const nb = /^\d+$/.test(t) ? Number(t) : null; const nq = regNumLire(brut); const nqP = mP && mP[1] ? regNumLire(mP[1] + mP[2]) : ''; const nqM = mM && mM[1] ? regNumLire(mM[1] + mM[2]) : ''; /* 0.203.0-alpha.1 : « A-12 », « pesée A-12 » */ const dq = traceDateQ(brut);
  const has = (s) => !!s && t.length >= 2 && norm(String(s)).includes(t);
  const nomAp = (id) => { const a = (db.apporteurs || []).find((x) => x.id === id); return a ? a.nom : ''; };
  const nomCru = (id) => { const c = (db.crus || []).find((x) => x.id === id); return c ? c.nom : ''; };
  (db.ops || []).forEach((o) => {
    if (!o) return;
    if (estVenteRaisins(o)) { const parc = (db.parcelles || []).find((x) => x.id === o.parcelleId); const a = venteAcheteurNom(db, o); if (has(o.ref) || has(a) || has(nomCru(o.cruId)) || has(parc && parc.nom) || dq === o.date) add({ etape: 'sortie', type: 'op', id: o.id, titre: o.ref || opNom(o), sous: [a, parc && parc.nom, `${fmt(venteRaisinsKg(o))} kg`].filter(Boolean).join(' · '), date: o.date }); } // 0.200.0-alpha.1
    else if (o.type === 'apport' && o.pesee) { const parc = (db.parcelles || []).find((x) => x.id === o.parcelleId); if ((mP && regNumTrouve(o, Number(mP[2]), nqP)) || (nb !== null && !mM && regNumTrouve(o, nb)) || (nq && regNumTrouve(o, null, nq)) || has(o.ref) || has(nomAp(o.apporteurId)) || has(nomCru(o.cruId)) || has(o.pesee.mention) || has(parc && parc.nom) || dq === o.date) add({ etape: 'raisin', type: 'op', id: o.id, titre: `Pesée n° ${regNum(o)}`, sous: [nomAp(o.apporteurId), nomCru(o.cruId), `${fmt(o.kg)} kg`].filter(Boolean).join(' · '), date: o.date }); }
    else if (o.type === 'pressurage') { const codes = [(o.parentSpec || {}).code, ...(o.fractions || []).map((f) => f.code)]; if ((o.marc && ((mM && regNumTrouve(o, Number(mM[2]), nqM)) || (nb !== null && !mP && regNumTrouve(o, nb)) || (nq && regNumTrouve(o, null, nq)))) || codes.some(has) || dq === o.date) add({ etape: 'pressurage', type: 'op', id: o.id, titre: o.marc ? `Marc n° ${regNum(o)}` : 'Pressurage', sous: [(o.parentSpec || {}).code, (o.parentSpec || {}).designation].filter(Boolean).join(' · '), date: o.date }); }
    else if (o.type === 'sortie') { if (has(o.ref) || has(o.destinataire) || dq === o.date) add({ etape: 'sortie', type: 'op', id: o.id, titre: o.ref || opNom(o), sous: [o.destinataire, `${fmtHL(o.volL)}`].filter(Boolean).join(' · '), date: o.date }); }
    { const ed = liesEnvoisDirects(o).find((d) => has(d.envoiDist.destinataire) || has(d.envoiDist.ref)); if (ed) add({ etape: 'sortie', type: 'op', id: o.id, titre: ed.envoiDist.ref || opNom(o), sous: [ed.envoiDist.destinataire, `${fmtHL(ed.volL)}`].filter(Boolean).join(' · '), date: o.date }); } // 0.170.0-alpha.1 : envoi direct en distillerie
    if (o.type === 'entree_mout') { if (has(o.ref) || has(o.immat) || has(nomAp(o.apporteurId)) || moutPartenaires(o).some((p) => has(p.ref) || has(nomAp(p.apporteurId))) || (o.entrees || []).some((e) => ligneApporteurs(e, o).some((a) => has(nomAp(a.id)))) || (o.entrees || []).some((e) => has(e.numLot)) || dq === o.date) add({ etape: 'mout', type: 'op', id: o.id, titre: `Réception de moûts${o.ref ? ` ${o.ref}` : ''}`, sous: nomAp(o.apporteurId), date: o.date }); }
    else if (o.type === 'degorgement' && dq === o.date && opFiniId(o)) { const f = (db.lotsFinis || []).find((x) => x.id === opFiniId(o)); if (f) add({ etape: etapeFini(f), type: 'fini', id: f.id, titre: f.code, sous: f.designation, date: f.date }); }
  });
  const anc = (x) => (x.codesPrecedents || []).some((p) => p && has(p.code)) || has(x.codeFournisseur); // anciens codes, code du fournisseur (0.41.0-alpha.1)
  (db.lots || []).forEach((l) => { if (has(l.code) || has(l.designation) || anc(l) || (dq && dq === l.date)) add({ etape: etapeLot(l), type: 'lot', id: l.id, titre: l.code, sous: l.designation || LOT_TYPES[l.type] || '', date: l.date }); });
  (db.lotsFinis || []).forEach((f) => { if (has(f.code) || has(f.designation) || anc(f)) add({ etape: etapeFini(f), type: 'fini', id: f.id, titre: f.code, sous: f.designation, date: f.date }); });
  // 0.58.0-alpha.2 : n° et nom des chantiers de tirage (CH-…) et de mise en bouteille (MB-…) → lots tirés, lots finis des mises
  const chs = [...((db.chantiersTirage || []).map((c) => ({ c, mise: false }))), ...((db.chantiersMise || []).map((c) => ({ c, mise: true })))].filter((x) => x.c && x.c.id && (has(x.c.numero) || has(x.c.nom)));
  chs.forEach(({ c, mise }) => (db.ops || []).filter((o) => o && o.type === 'tirage' && o.chantierId === c.id).forEach((o) => {
    const f = mise && o.lotFiniId ? (db.lotsFinis || []).find((x) => x.id === o.lotFiniId) : null; const sous = `${mise ? 'Chantier de mise' : 'Chantier de tirage'} ${c.numero || c.nom || ''}`.trim();
    if (f) add({ etape: 'mise', type: 'fini', id: f.id, titre: f.code, sous, date: f.date });
    else { const l = lotById(db, o.lotId); if (l) add({ etape: etapeLot(l), type: 'lot', id: l.id, titre: l.code, sous, date: l.date }); }
  }));
  // habillages et mises en carton (0.41.0-alpha.1) : le lot fini d'origine
  (db.habillages || []).forEach((h) => { if (!h || !(has(h.code) || anc(h) || has(h.ref) || has(h.destinataire) || (dq && (dq === h.date || habExpeditions(h).some((e) => e.date === dq))))) return; const f = habillageFini(db, h); if (f) { add({ etape: etapeFini(f), type: 'fini', id: f.id, titre: f.code, sous: `${h.type === 'carton' ? 'Mise en carton' : 'Habillage'} ${h.code}`, date: f.date });
    add({ etape: 'sortie', type: 'hab', id: h.id, titre: h.code || h.ref || (h.type === 'carton' ? 'Mise en carton' : 'Habillage'), sous: [h.type === 'carton' ? 'Mise en carton' : 'Habillage', f.code, h.destinataire].filter(Boolean).join(' · '), date: h.date }); } }); // 0.88.0-alpha.1 : l'expédition elle-même
  // 0.187.0-alpha.1 (T09) : n° d'un titre de mouvement (MVV, DAE, DSA) → l'opération ou la mise en carton qu'il accompagne ; bon ou destinataire d'une sortie de flacons, bon d'une réception
  const sortieOp = (o, ref) => { const l = lotById(db, o.sourceLotId || ((R.pinfo || {})[o.portionId] || {}).lotId || o.lotId) || {}; add({ etape: o.type === 'reprise' || o.type === 'entree_mout' ? (l.id ? etapeLot(l) : 'mout') : 'sortie', type: 'op', id: o.id, titre: ref || o.ref || regOpNom(o), sous: [regOpNom(o), regTiersOp(db, o) || nomAp(o.apporteurId), l.code].filter(Boolean).join(' · '), date: o.date }); };
  (typeof tmTitres === 'function' ? tmTitres(db) : []).forEach((x) => { if (!has(x.numero) && !has(x.reference)) return; const n = has(x.reference) ? x.reference : x.numero; tmOps(db, x).forEach((o) => sortieOp(o, n)); uniq((x.articles || []).map((a) => a && a.habId).filter(Boolean)).forEach((id) => { const h = habDe(db, id); if (h) add({ etape: 'sortie', type: 'hab', id: h.id, titre: n, sous: ['Mise en carton', h.code, h.destinataire].filter(Boolean).join(' · '), date: h.date }); }); });
  (db.ops || []).forEach((o) => { if (!o) return; if (o.type === 'casse' && (has(regRef(o)) || has(regTiersOp(db, o)))) sortieOp(o, regRef(o)); else if (o.type === 'reprise' && !o.lie && (has(o.ref) || has(nomAp(o.apporteurId)))) sortieOp(o); });
  // cuve : ce qu'elle contient aujourd'hui
  (db.contenants || []).forEach((c) => { const n = norm(c.nom || '').trim(); if (t.length >= 1 && (n === t || (t.length >= 3 && n.includes(t)))) contParts(R, c.id).forEach((p) => { const l = R.lots[p.lotId] || lotById(db, p.lotId); if (l) add({ etape: etapeLot(l), type: 'lot', id: l.id, titre: l.code, sous: `${l.designation || ''} — ${c.nom}`, date: l.date }); }); });
  // lot d'un produit (n° de lot du fournisseur) : les lots qui l'ont reçu
  // 0.58.0-alpha.2 (audit, lot F) : opérations de chaque lot fournisseur relevées en un seul parcours (plus une recherche dans toutes les
  // opérations pour chaque opération de chaque lot) ; même ordre de résultats
  const arrT = (db.arrivages || []).filter((a) => a && has(a.numLot));
  if (arrT.length) {
    const opsArr = new Map(arrT.map((a) => [a.id, new Set()]));
    (db.ops || []).forEach((o) => { if (o) (o.lignes || []).forEach((li) => { const S = li && opsArr.get(li.arrivageId); if (S) S.add(o.id); }); });
    arrT.forEach((a) => { const S = opsArr.get(a.id); if (!S.size) return; Object.keys(R.opsByLot || {}).forEach((lid) => { if ((R.opsByLot[lid] || []).some((oid) => S.has(oid))) { const l = lotById(db, lid); if (l) add({ etape: etapeLot(l), type: 'lot', id: l.id, titre: l.code, sous: `${l.designation || ''} — ${a.numLot}`, date: l.date }); } }); });
  }
  return out.sort((a, b) => etapeRang(a.etape) - etapeRang(b.etape) || String(b.date || '').localeCompare(String(a.date || ''))).slice(0, 80);
}
// opérations qui ont créé, ou qui touchent, un lot
const traceOpsLot = (db, R, lotId) => ((R.opsByLot || {})[lotId] || []).map((id) => (db.ops || []).find((o) => o.id === id)).filter(Boolean);
// chaîne complète autour d'une cible { type: 'lot' | 'fini' | 'op', id }
function traceChaine(db, R, cible) {
  const opById = (id) => (db.ops || []).find((o) => o.id === id); const finiById = (id) => (db.lotsFinis || []).find((f) => f.id === id);
  let base = []; let finisCible = [];
  if (cible.type === 'lot') base = [cible.id];
  else if (cible.type === 'fini') { const f = finiById(cible.id); if (f) { finisCible = [f.id]; base = [f.sourceLotId]; } }
  else if (cible.type === 'hab') { const h = (db.habillages || []).find((x) => x && x.id === cible.id); const f = h ? habillageFini(db, h) : null; if (f) { finisCible = [f.id]; base = [f.sourceLotId]; } } // 0.88.0-alpha.1 : habillage, mise en carton
  else if (cible.type === 'op') {
    const o = opById(cible.id);
    if (o && o.type === 'apport') base = (db.ops || []).filter((p) => p.type === 'pressurage' && (p.charges || []).some((c) => c.apportId === o.id)).flatMap((p) => [p.parentLotId, ...(p.fractions || []).map((f) => f.lotId)]);
    else if (o && o.type === 'sortie') base = [((R.pinfo || {})[o.portionId] || {}).lotId];
    else if (o && o.type === 'degorgement') { finisCible = [opFiniId(o)]; base = [o.sourceLotId]; }
    else if (o) { const c = opCreates(o); const r = opRefs(o); base = [...c.lots, ...r.lots, ...(o.sources || []).map((s) => s.lotId), ...r.portions.map((pid) => ((R.pinfo || {})[pid] || {}).lotId)]; }
  }
  base = uniq(base.filter(Boolean)).filter((id) => lotById(db, id));
  const amont = new Set(); base.forEach((id) => ancestors(db, id, amont));
  finisCible.forEach((fid) => { const f = finiById(fid); if (f) finiAmont(db, f).forEach((id) => { if (!base.includes(id)) ancestors(db, id, amont).add(id); }); }); // 0.88.0-alpha.1 : vin des liqueurs reçues
  const aval = new Set(); const desc = (id) => descendants(db, id, aval); base.forEach(desc); // 0.88.0-alpha.1 : aussi les lots qui ont reçu une liqueur, un levain ou un ouillage de ce vin
  const ids = uniq([...amont, ...base, ...aval]); const lots = ids.map((id) => lotById(db, id)).filter(Boolean);
  const crea = uniq(lots.map((l) => l.opId)).map(opById).filter(Boolean);
  const press = crea.filter((o) => o.type === 'pressurage');
  const pesees = uniq(press.flatMap((p) => (p.charges || []).map((c) => c.apportId))).map(opById).filter(Boolean);
  const entrees = crea.filter((o) => o.type === 'entree_mout');
  const enAval = uniq([...base, ...aval]);
  const finis = uniq([...finisCible, ...enAval.flatMap((id) => finisAval(db, id).map((f) => f.id))]).map(finiById).filter(Boolean);
  // 0.88.0-alpha.1 (audit M-M7) : habillages et mises en carton des lots finis (destinataire, n° de bon ou de DAE) — expéditions en bouteilles
  const habs = []; const habVus = new Set();
  const habDe = (src) => (db.habillages || []).filter((h) => h && h.source && h.source.type === src.type && h.source.id === src.id);
  const habParcours = (src) => habDe(src).forEach((h) => { if (habVus.has(h.id)) return; habVus.add(h.id); habs.push(h); habParcours({ type: 'habillage', id: h.id }); });
  finis.forEach((f) => habParcours({ type: 'fini', id: f.id }));
  const sorties = (db.ops || []).filter((o) => o && o.type === 'sortie' && (enAval.includes(((R.pinfo || {})[o.portionId] || {}).lotId) || (o.lotFiniId && finis.some((f) => f.id === o.lotFiniId))));
  // 0.165.0-alpha.1 : flacons prélevés, vendus ou cédés, détruits (sur lattes, dégorgés, habillés ou en carton), avec leur destinataire
  (db.ops || []).forEach((o) => { if (!o || o.type !== 'casse' || btInventaireAjout(o) || finiAjout(o)) return; const nat = btSortieNature(db, o); if (nat === 'casse' || nat === 'inventaire') return; if (o.finiId ? finis.some((f) => f.id === o.finiId) : enAval.includes(o.sourceLotId)) sorties.push(o); });
  // 0.170.0-alpha.1 : bourbes, lies ou dépôts envoyés directement en distillerie depuis un marc, un mouvement ou un dégorgement
  distDirects(db, R).forEach((x) => { if (x.lots.some((s) => enAval.includes(s.lotId)) && !sorties.includes(x.op)) sorties.push(x.op); });
  const cibleOp = cible.type === 'op' ? opById(cible.id) : null;
  if (estVenteRaisins(cibleOp)) { pesees.push(cibleOp); sorties.push(cibleOp); } // 0.200.0-alpha.1 : raisins vendus, de la parcelle à l'acheteur
  return {
    cible, base, lots, amont: [...amont], aval: [...aval], pesees, press, entrees, finis, sorties, habillages: habs,
    etapes: {
      raisin: pesees.map((o) => ({ type: 'op', id: o.id, o, cible: !!(cibleOp && cibleOp.id === o.id) })),
      pressurage: [...press.map((o) => ({ type: 'op', id: o.id, o, cible: !!(cibleOp && cibleOp.id === o.id) }))],
      mout: [...entrees.map((o) => ({ type: 'op', id: o.id, o, cible: !!(cibleOp && cibleOp.id === o.id) })), ...lots.filter((l) => etapeLot(l) === 'mout').map((l) => ({ type: 'lot', id: l.id, l, cible: cible.type === 'lot' && cible.id === l.id }))],
      assemblage: lots.filter((l) => etapeLot(l) === 'assemblage').map((l) => ({ type: 'lot', id: l.id, l, cible: cible.type === 'lot' && cible.id === l.id })),
      tirage: lots.filter((l) => etapeLot(l) === 'tirage').map((l) => ({ type: 'lot', id: l.id, l, cible: cible.type === 'lot' && cible.id === l.id })),
      mise: [...lots.filter((l) => etapeLot(l) === 'mise').map((l) => ({ type: 'lot', id: l.id, l, cible: cible.type === 'lot' && cible.id === l.id })), ...finis.filter((f) => f.mise).map((f) => ({ type: 'fini', id: f.id, f, cible: cible.type === 'fini' && cible.id === f.id }))],
      fini: finis.filter((f) => !f.mise).map((f) => ({ type: 'fini', id: f.id, f, cible: cible.type === 'fini' && cible.id === f.id })),
      sortie: [...sorties.map((o) => ({ type: 'op', id: o.id, o, ...(o.type !== 'sortie' && liesEnvoisDirects(o).length ? { envoi: true } : {}), cible: !!(cibleOp && cibleOp.id === o.id) })), ...habs.map((h) => ({ type: 'hab', id: h.id, h, cible: cible.type === 'hab' && cible.id === h.id }))],
    },
  };
}
// résumé d'un lot pour la chaîne : volume présent, cuves, intrants, analyses, opérations
function traceLotResume(db, R, lotId) {
  const ops = traceOpsLot(db, R, lotId);
  const intrants = uniq(ops.flatMap((o) => (o.lignes || []).map((li) => li.produitId))).map((id) => (db.produits || []).find((p) => p.id === id)).filter(Boolean);
  const cuves = uniq(Object.values(R.portions || {}).filter((p) => p.lotId === lotId && p.vol > 0.005).map((p) => p.contenantId)).map((id) => (db.contenants || []).find((c) => c.id === id)).filter(Boolean);
  return { vol: (R.lotVol || {})[lotId] || 0, cuves, intrants, analyses: (db.analyses || []).filter((a) => a && a.lotId === lotId).length, ops: ops.length, bouteilles: ((R.tir || {})[lotId] || {}).nb || 0 };
}

// 0.88.0-alpha.1 (audit M-M7) : détail d'un habillage ou d'une mise en carton dans la chaîne (type, lot fini, bouteilles, cartons, destinataire, n° de bon ou de DAE)
function traceHabDetail(db, h) {
  const f = habillageFini(db, h);
  return [h.type === 'carton' ? 'Mise en carton' : 'Habillage', f ? `lot fini ${f.code}` : '', num(h.nb) > 0 ? `${fmt(h.nb)} bt` : '', num(h.nbCartons) > 0 ? `${fmt(h.nbCartons)} carton(s)` : '', ...(Array.isArray(h.expeditions) && h.expeditions.length ? habExpeditions(h).map((e) => `${fmt(e.nb)} bt expédié(s) le ${fmtDate(e.date)} : ${[e.destinataire, e.ref].filter(Boolean).join(', ')}`) : [h.destinataire || '', h.ref || '']), h.type === 'carton' && !habExpeditions(h).length ? 'en stock' : '', h.designation || ''].filter(Boolean).join(' · ');
}
