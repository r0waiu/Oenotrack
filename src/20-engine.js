/* ============ MOTEUR : rejeu du journal d'opérations ============ */
// Source de vérité = db.ops (journal). Les stocks (portions), quantités d'intrants restantes,
// avertissements de capacité, doses, etc. sont recalculés par rejeu chronologique.
// 0.58.0-alpha.2 (audit, lot B) : portion fusionnée retrouvée par son identifiant d'origine (R.alias), éléments vides ignorés,
// quantités en texte lues comme des nombres, volume négatif refusé, jaugeage d'ajout de mutage relatif (recalage.ajoutL),
// dépendances : jaugeage de recalage lié, état rejoué fourni (dependentsOf(db, op, Rf)).

const ruleFor = (db, produitId, qualifId) => (db.regles || []).find((x) => x.produitId === produitId && x.qualifId === qualifId) || null;
const ruleAllows = (db, produitId, qualifId) => { const r = ruleFor(db, produitId, qualifId); return !!(r && r.autorise); };

// Entrée de moûts : lots créés (un par cuve) avec la part de chaque moût reçu (ligne / compartiment) qui y est versée
function moutLots(op) {
  const L0 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []); // 0.58.0-alpha.2 : éléments vides ignorés
  return L0(op.lots).map((l) => {
    const parts = []; (Array.isArray(op.entrees) ? op.entrees : []).forEach((e, i) => e && L0(e.dests).forEach((d) => { if (d.contenantId === l.contenantId && num(d.volL) > 0) parts.push({ e, i, vol: num(d.volL) }); }));
    return { ...l, parts, vol: sum(parts, (p) => p.vol), qualifs: uniq(parts.map((p) => p.e.qualifId || 'conv')) };
  });
}
// événements des contenants pour les plans d'hygiène (0.26.0-alpha.1) : vidange (le contenant devient vide), remplissage (vide → plein),
// avec les revendications du contenu sorti, du contenu entré et du contenu précédent (avant la dernière vidange)
const volsParContenant = (P) => { const m = {}; for (const k in P) { const p = P[k]; if (p.vol) m[p.contenantId] = (m[p.contenantId] || 0) + p.vol; } return m; };
const lotsEnContenant = (R, cid) => uniq(Object.values(R.portions).filter((p) => p.contenantId === cid && p.vol > 0.005).map((p) => p.lotId).filter(Boolean));
const qualifsDe = (R, cid) => uniq(Object.values(R.portions).filter((p) => p.contenantId === cid && p.vol > 0.005).map((p) => (R.lots[p.lotId] || {}).qualif).filter(Boolean));
// 0.198.0-alpha.1 (audit T-06) : un relevé ou un ajout d'intrant ne déplace aucun volume — les cuves ne sont pas relues pour lui
const opSansVolume = (op) => op.type === 'suivi' || (op.type === 'intrant' && !(Array.isArray(op.prepUses) && op.prepUses.length));
function evenementsOp(R, op, avant) {
  const apres = volsParContenant(R.portions); R._vols = apres; R.evts = R.evts || []; R._contenu = R._contenu || {}; R._vidange = R._vidange || {}; R._contenuLots = R._contenuLots || {};
  const tous = op.type === 'declassement'; // revendication changée sans mouvement : contenu de chaque cuve relu
  [...new Set([...Object.keys(avant), ...Object.keys(apres)])].forEach((cid) => {
    const a = avant[cid] || 0; const b = apres[cid] || 0; if (!tous && Math.abs(a - b) < 1e-9) return; // seulement les cuves dont le volume a changé
    if (a > 0.5 && b <= 0.5) { R.evts.push({ type: 'vidange', date: op.date, opId: op.id, opType: op.type, contenantId: cid, qualifs: R._contenu[cid] || [] }); R._vidange[cid] = op.date; }
    else if (a <= 0.5 && b > 0.5) R.evts.push({ type: 'remplissage', date: op.date, opId: op.id, opType: op.type, contenantId: cid, qualifs: qualifsDe(R, cid), avant: R._contenu[cid] || [], depuisVidange: R._vidange[cid] || '', lots: lotsEnContenant(R, cid), avantLots: R._contenuLots[cid] || [] }); // 0.77.0-alpha.1 : lots (changement de qualité)
    if (b > 0.5) { R._contenu[cid] = qualifsDe(R, cid); R._contenuLots[cid] = lotsEnContenant(R, cid); }
  });
}
// 0.88.0-alpha.1 (audit M-M5, M-M8) : format des bouteilles d'un lot sur lattes — choisi, sinon le seul format qui y reste ; contenance
const tirFormatDe = (t, f) => { if (f) return f; const R0 = t && t.restants ? Object.keys(t.restants).filter((k) => t.restants[k] > 0) : []; return R0.length === 1 ? R0[0] : ''; };
const tirFormatL = (t, f, volL, tirVol) => num((t && t.formatsL && f && t.formatsL[f]) || (f && (tirageFormat(f) || {}).L) || volL) || (tirVol && t && t.mis ? tirVol / t.mis : 0.75);
const tirFormatNom = (f) => { const x = tirageFormat(f); return x ? x.label : 'Autre format'; };
// bouteilles encore sur lattes par format : [{ format, nb, L }] (lot repris en bouteilles : un seul format inconnu)
const tirRestants = (t) => (t && t.restants ? Object.keys(t.restants).filter((k) => t.restants[k] > 0).map((k) => ({ format: k, nb: t.restants[k], L: num((t.formatsL || {})[k]) || (tirageFormat(k) || {}).L || 0.75 })) : []);
const R_FINIS = new WeakSet(); // états rejoués terminés (0.38.0-alpha.3, voir contParts)
function replay(db, upTo, opts) {
  syncConfig(db);
  const R = { upTo: upTo || null, volTraite: {}, fusions: {}, alias: {}, lots: {}, portions: {}, pinfo: {}, contVol: {}, preps: {}, tir: {}, raisins: {}, arrUsed: {}, apps: [], warn: {}, flows: [], prepUse: [], opsByLot: {}, capOver: {}, stadeHist: {},
    conc: {}, concDir: {}, concPrep: {}, tirVol: {}, so2Ev: {}, depass: {}, arrRegul: {}, mises: {}, etapeConts: {}, finiVol: {},
    concP: {}, prepLots: {}, liensAmont: {}, ouillages: {}, prises: {}, prepEntrees: {}, prepDans: [], liesApports: {}, liesJus: {}, finisRemis: {}, btEtapes: {}, enrichis: {}, volAjouts: {}, titres: {}, sortieFerm: {}, catOps: 0 }; // 0.88.0-alpha.1 (audit, lot 4) : intrants par portion, lots d'origine des préparations, liens, ouillages, volumes réellement prélevés
  // régularisations manuelles de stock (0.36.0-alpha.1) : ajoutées au restant de leur lot fournisseur, à leur date
  const regAv = {}; (Array.isArray(db.regulStocks) ? db.regulStocks : []).forEach((x) => { if (!x || !x.arrivageId || !isoOK(x.date) || (upTo && x.date > upTo)) return; R.arrRegul[x.arrivageId] = (R.arrRegul[x.arrivageId] || 0) + num(x.qty); (regAv[x.arrivageId] = regAv[x.arrivageId] || []).push(x); });
  const regulAu = (aid, date) => sum((regAv[aid] || []).filter((x) => x.date <= date), (x) => x.qty); // cumul des intrants, SO₂ ajouté, dépassements (0.30.0-alpha.1)
  for (const l of db.lots || []) {
    if (!l || !l.id) continue; // 0.58.0-alpha.2 : élément vide d'une base abîmée ignoré
    const st = l.stade || stadeFromType(l.type); const co = l.couleur || couleurDefaut(db);
    R.lots[l.id] = { ...l, stade: st, couleur: co };
    R.stadeHist[l.id] = [{ date: l.date || '', stade: st, couleur: co, opId: l.opId || null, init: true }];
  }
  // stade (et couleur) d'un lot après une opération : historique daté, consultable sur la fiche du lot
  const setStade = (op, lotId, stade, couleur) => {
    const L = R.lots[lotId]; if (!L || (!stade && !couleur)) return;
    const ns = stade || L.stade, nc = couleur || L.couleur; if (ns === L.stade && nc === L.couleur) return;
    // 0.204.0-alpha.1 : fin de la fermentation d'un lot — un titre analysé avant (sucres d'un moût) ne vaut plus pour le vin fini (16lb)
    if (ns !== L.stade && ['mout', 'ferm'].includes(stadePhase(db, L.stade)) && ['vin', 'bout'].includes(stadePhase(db, ns)) && !R.sortieFerm[lotId]) R.sortieFerm[lotId] = op.date;
    L.stade = ns; L.couleur = nc; (R.stadeHist[lotId] = R.stadeHist[lotId] || []).push({ date: op.date, stade: ns, couleur: nc, opId: op.id });
  };
  // 0.103.0-alpha.1 (lot 6 de l'audit des opérations) : bouteilles suivies par tas (format × stade × emplacement) — voir 16jf-bouteilles.js
  const btR = btRangs(db);
  // la somme des tas reste égale au stock du lot (rejeu tolérant : une saisie d'avant, incohérente, ne décale jamais les deux)
  const btCaler = (t, lotId) => { if (!t) return; const d = Math.round((num(t.nb) - sum(btTas(t), (c) => c.nb)) * 1000) / 1000; if (d > 1e-9) btTasAjouter(t, '', (R.lots[lotId] || {}).stade || '', '', d); else if (d < -1e-9) btTasPrendre(t, -d, {}, btR, 'peu'); };
  const btSortir = (op, t, n, sens, plus) => { const P = btTasPrendre(t, n, btFiltreOp(op, plus), btR, sens); btCaler(t, t.lotId); return P; };
  const prod = Object.fromEntries((db.produits || []).filter((p) => p && p.id).map((p) => [p.id, p]));
  const arr = Object.fromEntries((db.arrivages || []).filter((a) => a && a.id).map((a) => [a.id, a]));
  const cont = Object.fromEntries((db.contenants || []).filter((c) => c && c.id).map((c) => [c.id, c]));
  // 0.58.0-alpha.2 : portion désignée par l'identifiant créé par une opération qui a versé dans une portion existante (même lot, même cuve)
  const portion = (id) => (id && (R.portions[id] || R.portions[R.alias[id]])) || null;
  const L0 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []); // sous-liste sans élément vide
  const warn = (op, m) => { (R.warn[op.id] = R.warn[op.id] || []).push(m); };
  const touch = (op, lotId) => { if (!lotId) return; const a = (R.opsByLot[lotId] = R.opsByLot[lotId] || []); if (!a.includes(op.id)) a.push(op.id); };
  const pq = (pid) => { const pi = R.pinfo[pid]; return pi && R.lots[pi.lotId] ? R.lots[pi.lotId].qualif : null; };
  const mixWarn = (op, qs, what) => { const u = uniq(qs.filter(Boolean)); if (u.length > 1) warn(op, `Revendications mélangées (${u.map(qLabel).join(' + ')}) : ${what} hérite de ${qLabel(minQualif(u))} (rang le plus bas).`); };
  const flow = (op, kind, L, extra) => { if (Math.abs(L) > 1e-9) R.flows.push({ date: op.date, opId: op.id, kind, L, ...extra }); };
  // 0.170.0-alpha.1 : une perte récupérée reste en cave (recup) ; envoyée directement en distillerie, c'est une sortie (jamais aussi une perte)
  const fluxPerte = (op, x, i, lotId) => { const e = distEnvoiPerte(op, i); flow(op, e ? 'sortie' : 'perte', -num(x && x.volL), { typeId: x && x.typeId, lotId, ...(x && x.recupId ? { recup: true } : {}), ...(e ? { envoi: true, motif: 'Prestations viniques' } : {}) }); };
  // bourbes d'un marc ou dépôt d'un dégorgement gardés ou envoyés : volume qui n'était compté dans aucun lot, entré puis sorti du lot d'origine
  const fluxDepot = (op, kind, marque) => liesDepots(op).forEach((d) => { if (!d.hors || !(d.recupId || d.envoiDist)) return; liesSourcesDepot(db, R, op, d.volL).forEach((s) => { flow(op, kind, s.volL, { lotId: s.lotId, [marque]: true }); flow(op, d.envoiDist ? 'sortie' : 'perte', -s.volL, { typeId: d.typeId, lotId: s.lotId, ...(d.envoiDist ? { envoi: true, motif: 'Prestations viniques' } : { recup: true }) }); }); });
  // lots d'origine des lies prises dans un lot de lies, à cette date (composition d'un jus filtré, sans boucle quand ce jus rejoint le vin d'origine)
  const liesEclat = (lotId, v) => { const A = (R.liesApports[lotId] || []).filter((a) => a.lotId !== lotId && a.volL > 0); const t = sum(A, (a) => a.volL); return t > 0 && lotEstLies(R.lots[lotId]) ? A.map((a) => ({ lotId: a.lotId, volL: (v * a.volL) / t })) : [{ lotId, volL: v }]; };
  const contTotal = (cid) => sum(Object.values(R.portions).filter((p) => p.contenantId === cid), (p) => p.vol) + sum(Object.values(R.preps).filter((p) => p.contenantId === cid && p.remaining > 0), (p) => p.remaining); // 0.109.0-alpha.1 : liqueur stockée comprise
  const checkCap = (op, cid) => {
    const c = cont[cid]; if (!c) return;
    const t = contTotal(cid);
    if (num(c.volMax) > 0 && t > num(c.volMax) + 0.5) warn(op, `Capacité dépassée en ${c.nom} : ${fmtL(t)} pour ${fmtL(c.volMax)} max.`);
  };
  // cumul des intrants par lot (0.30.0-alpha.1) : dose apportée par hL du lot (toutes ses cuves), transmise au prorata des volumes quand du vin
  // d'autres lots entre (assemblage, tirage) ; « @so2 » : SO₂ apporté (g/hL) par les produits dont la teneur est connue
  const volLot = (lotId) => { let v = 0; for (const k in R.portions) { const q = R.portions[k]; if (q.lotId === lotId) v += q.vol; } return v; };
  const concAjout = (lotId, pid, d, direct) => { if (!lotId || !(d > 0)) return; const c = (R.conc[lotId] = R.conc[lotId] || {}); c[pid] = (c[pid] || 0) + d; if (direct) { const k = (R.concDir[lotId] = R.concDir[lotId] || {}); k[pid] = (k[pid] || 0) + d; } };
  const concMelange = (lotId, v0, cin, vin) => { // vin litres de concentration cin entrent dans le lot qui en avait v0
    if (!lotId || !(vin > 0)) return; const t = v0 + vin; const c = R.conc[lotId] || {}; const n = {};
    for (const k of new Set([...Object.keys(c), ...Object.keys(cin || {})])) { const v = ((c[k] || 0) * v0 + ((cin || {})[k] || 0) * vin) / t; if (v > 1e-12) n[k] = v; }
    R.conc[lotId] = n; const d = R.concDir[lotId]; if (d) { const m = {}; for (const k in d) { const v = d[k] * v0 / t; if (v > 1e-12) m[k] = v; } R.concDir[lotId] = m; }
  };
  const concDe = (parts) => { const tot = sum(parts, (x) => x.vol); const r = {}; if (!(tot > 0)) return r; parts.forEach((x) => { const c = x.conc || R.conc[x.lotId] || {}; for (const k in c) r[k] = (r[k] || 0) + c[k] * x.vol / tot; }); return r; }; // 0.88.0-alpha.1 : intrants de la portion prélevée
  // 0.88.0-alpha.1 (audit M-M4) : intrants suivis par portion (cuve) — un ajout ne touche que la cuve traitée ; le vin qui en sort emporte
  // ce qu'elle contient ; R.conc d'un lot en vrac = la cuve la plus chargée de ses portions (plafonds, SO₂ total, teneurs : jamais sous-estimés)
  const concPMix = (pid, v0, cin, vin) => { if (!pid || !(vin > 0)) return; const c = R.concP[pid] || {}; const t = v0 + vin; const n = {}; for (const k of new Set([...Object.keys(c), ...Object.keys(cin || {})])) { const v = ((c[k] || 0) * v0 + ((cin || {})[k] || 0) * vin) / t; if (v > 1e-12) n[k] = v; } R.concP[pid] = n; };
  const lotConcMaj = (lotId) => { if (!lotId) return; let any = false; const m = {}; for (const k in R.portions) { const p = R.portions[k]; if (p.lotId !== lotId || !(p.vol > 0.005)) continue; any = true; const c = R.concP[p.id] || {}; for (const x in c) if (c[x] > (m[x] || 0)) m[x] = c[x]; } if (any) R.conc[lotId] = m; };
  const so2Max = (lotId) => num((R.conc[lotId] || {})['@so2']);
  const so2Delta = (op, lotId, s0) => { const d = (so2Max(lotId) - s0) * 10; if (d > 1e-9) so2Ev(op, lotId, d); }; // SO₂ ajouté = hausse de la cuve la plus chargée (mg/L)
  // 0.88.0-alpha.1 (audit M-M1) : lots d'origine du vin d'une préparation (vin prélevé, préparations versées) et liens vers les lots ou lots finis qui la reçoivent
  const prepLotsAjout = (prepId, lots) => { if (!prepId) return; const S = (R.prepLots[prepId] = R.prepLots[prepId] || new Set()); (lots || []).forEach((l) => { if (l) S.add(l); }); };
  const prepEntree = (prepId, x) => { if (prepId && x.volL > 0) (R.prepEntrees[prepId] = R.prepEntrees[prepId] || []).push(x); }; // 0.185.0-alpha.1 : vins et préparations entrés dans une préparation
  const lienAjout = (cible, lots, via) => { if (!cible) return; const S = (R.liensAmont[cible] = R.liensAmont[cible] || new Map()); (lots || []).forEach((l) => { if (l && l !== cible && !S.has(l)) S.set(l, via); }); };
  const lienPrep = (cible, prepId) => lienAjout(cible, [...(R.prepLots[prepId] || [])], 'prep');
  const so2Ev = (op, lotId, mgL) => { if (lotId && mgL > 1e-9) (R.so2Ev[lotId] = R.so2Ev[lotId] || []).push({ date: op.date, opId: op.id, mgL }); };
  const depasse = (op, x) => { const a = (R.depass[op.id] = R.depass[op.id] || []); const motif = op.depassement && op.depassement.motif ? String(op.depassement.motif) : '';
    if (motif && !a.length) warn(op, `Dépassement justifié : « ${motif.slice(0, 200)} »`); a.push({ ...x, opId: op.id, date: op.date, justifie: !!motif }); };
  // préparation (pied de cuve, liqueur) versée dans un lot : ses intrants entrent avec son volume
  const concPrepAt = (prepId, date) => { const c = R.concPrep[prepId]; const a = liqSo2Analyse(db, prepId, date); return a == null ? c : { ...(c || {}), '@so2': a / 10 }; }; // 0.109.0-alpha.1 : SO₂ de la dernière analyse de la préparation
  const prepVerse = (op, prepId, lotId, v0, volL, portionId, avantLot) => { const c = concPrepAt(prepId, op.date); if (!lotId || !(volL > 0)) return; lienPrep(lotId, prepId);
    R.prepDans.push({ opId: op.id, date: op.date, prepId, lotId, volL, avantL: avantLot != null ? avantLot : v0 }); // 0.185.0-alpha.1 : part du vin d’une préparation dans le lot
    if (portionId && R.portions[portionId]) { const s0 = so2Max(lotId); concPMix(portionId, v0, c || {}, volL); lotConcMaj(lotId); so2Delta(op, lotId, s0); return; } // 0.88.0-alpha.1 : versée dans une cuve
    concMelange(lotId, v0, c || {}, volL); if (c && c['@so2']) so2Ev(op, lotId, c['@so2'] * volL / (v0 + volL) * 10); };
  const cuvesAuto = new Set((db.ops || []).filter((o) => o && o.cuveAuto && o.destId).map((o) => `${o.cuveAuto.origineId}|${o.destId}`)); // 0.64.0-alpha.1 : cuve aussitôt réunie en un lot de cuve
  // cin : intrants du moût ou du vin venu d'ailleurs ({} : sans intrant ; absent : même lot déplacé) ; cinP (0.88.0-alpha.1) : intrants de la portion d'où vient le vin
  const addPortion = (op, lotId, cid, vol, id, cin, cinP) => {
    if (vol <= 0) return null;
    if (cin !== undefined) concMelange(lotId, volLot(lotId), cin, vol);
    const inc = cinP !== undefined ? cinP : cin !== undefined ? cin : null;
    const ex = Object.values(R.portions).find((p) => p.lotId === lotId && p.contenantId === cid);
    if (ex) { concPMix(ex.id, ex.vol, inc || R.concP[ex.id] || {}, vol); ex.vol += vol; lotConcMaj(lotId); if (op && op.id) (R.fusions[op.id] || (R.fusions[op.id] = [])).push(ex.id); if (id && id !== ex.id && !R.portions[id]) R.alias[id] = ex.id; return ex; } // 0.38.0-alpha.3 : versé dans une portion existante (dependentsOf) ; 0.58.0-alpha.2 : son identifiant y mène (R.alias)
    const p = { id, lotId, contenantId: cid, vol, since: op.date };
    R.portions[id] = p; R.pinfo[id] = { lotId, contenantId: cid }; R.concP[id] = { ...(inc || R.conc[lotId] || {}) }; lotConcMaj(lotId);
    const others = Object.values(R.portions).filter((q) => q.contenantId === cid && q.lotId !== lotId);
    { const lq = liqEnContenant(R, cid); if (lq) warn(op, `${cont[cid] ? cont[cid].nom : 'Contenant'} contient la liqueur ${lq.code} (${fmtL(lq.remaining)}) : vin versé dans une cuve de liqueur.`); } // 0.109.0-alpha.1
    if (others.length && !(op && cuvesAuto.has(`${op.id}|${cid}`)) && !(op && op.lie && op.lie.pour === 'lies')) warn(op, `${cont[cid] ? cont[cid].nom : 'Contenant'} contient déjà un autre lot (${others.map((q) => (R.lots[q.lotId] || {}).code).join(', ')}).`);
    return p;
  };
  const take = (op, portionId, vol) => {
    const p = portion(portionId);
    if (!p) { warn(op, 'Cuve source introuvable ou déjà vidée à cette date.'); return null; }
    if (num(vol) < 0) warn(op, `Volume négatif (${fmtL(vol)}) ignoré.`); // 0.58.0-alpha.2 : jamais un volume ajouté par une sortie
    const v = Math.max(0, Math.min(num(vol), p.vol));
    if (num(vol) > p.vol + 0.5) warn(op, `Volume demandé (${fmtL(vol)}) supérieur au stock de la cuve (${fmtL(p.vol)}).`);
    const res = { lotId: p.lotId, contenantId: p.contenantId, vol: v, before: p.vol, conc: { ...(R.concP[p.id] || R.conc[p.lotId] || {}) } }; // 0.88.0-alpha.1 : intrants de la cuve prélevée
    p.vol -= v;
    if (p.vol < 0.005) { delete R.portions[p.id]; lotConcMaj(p.lotId); }
    touch(op, p.lotId);
    return res;
  };
  // 0.204.0-alpha.1 (audit L4-01, L4-03, L5-09) : enrichissement vu par le rejeu ; hausse de TAV cumulée de la cuve (« @enr », suivie comme une dose)
  const enrichir = (op, tg) => {
    const x = tg.kind === 'portion' ? enrRejeu(db, R, op, tg, (id) => prod[id]) : null; const q = x && portion(tg.portionId); if (!q) return; R.enrichis[op.id] = x;
    if (x.ecart > 0) { const c = (R.concP[q.id] = R.concP[q.id] || {}); c['@enr'] = (c['@enr'] || 0) + x.ecart * (x.avantL + x.liqL) / x.avantL; lotConcMaj(tg.lotId); }
    const e = op.enrichissement; if (x.declare && e && num(e.volL) > 0 && Math.abs(num(e.volL) - x.avantL) > ENR_ECART_VOL_L) warn(op, `Volume de la cuve à cette date (${fmtL(x.avantL)}) différent de celui noté à la saisie (${fmtL(e.volL)}) : ouvrez l’opération puis validez-la pour recalculer ses valeurs.`);
  };
  const applyLignes = (op, lignes, tg) => {
    enrichir(op, tg);
    L0(lignes).forEach((l) => {
      const pr = prod[l.produitId]; if (!pr) { warn(op, 'Produit introuvable dans une ligne d’intrant.'); return; }
      const a = arr[l.arrivageId]; const q = num(l.qty);
      if (!a) warn(op, `${pr.nom} : aucun arrivage (lot fournisseur) sélectionné.`);
      else {
        const rest = num(a.qty) + regulAu(a.id, op.date) - (R.arrUsed[a.id] || 0);
        if (q > rest + 1e-6) warn(op, `${pr.nom} (lot ${a.numLot}) : quantité utilisée supérieure au restant (${fmt(rest, 2)} ${pr.unite}).`);
        if (a.dluo && op.date > a.dluo) warn(op, `${pr.nom} (lot ${a.numLot}) : DDM dépassée au ${fmtDate(a.dluo)}.`);
        if (a.date && op.date < a.date) warn(op, `${pr.nom} (lot ${a.numLot}) : utilisé avant sa réception (${fmtDate(a.date)}).`);
        R.arrUsed[a.id] = (R.arrUsed[a.id] || 0) + q;
      }
      const dose = tg.vol && tg.kind !== 'prep' ? doseHL(q, pr.unite, tg.vol) : null; // la dose légale se juge sur le vin final, pas sur la préparation
      const lotV = tg.lotId && R.lots[tg.lotId] ? R.lots[tg.lotId].labelsVises : null; // labels visés par le lot (0.40.0-alpha.1)
      const rule = tg.qualif && pr.categorie !== 'sec' ? regleEffective(db, pr, tg.qualif, lotV) : null; // règle du produit + règles de substance du cahier des charges
      const unauth = !!(tg.qualif && pr.categorie !== 'sec' && !(rule && rule.autorise));
      if (unauth && tg.kind === 'prep') warn(op, `${pr.nom} n’est pas autorisé pour une préparation ${qLabel(tg.qualif)}.`);
      if (unauth && tg.kind === 'deg' && !(rule && rule.refInterdit)) warn(op, `${pr.nom} n’est pas autorisé pour ${qLabel(tg.qualif)} (lot fini).`); // 0.88.0-alpha.1
      const over = !!(rule && rule.autorise && rule.doseMax != null && rule.doseMax !== '' && dose != null && dose > num(rule.doseMax) + 1e-9);
      if (over) warn(op, `${pr.nom} : dose ${fmt(dose, 1)} ${doseUnit(pr.unite)} supérieure à la dose légale max (${fmt(rule.doseMax, 1)}) pour ${qLabel(tg.qualif)}.`);
      // cumul par lot : dose rapportée au volume du lot (ou au vin tiré), SO₂ ajouté quand la teneur du produit est connue
      let volLotA = null; let cumul = null; let so2 = 0; const pp = tg.kind === 'portion' ? portion(tg.portionId) : null;
      if (tg.lotId && pp) { // 0.88.0-alpha.1 (audit M-M4) : dose et SO₂ rapportés à la cuve traitée, pas à tout le lot
        const V = pp.vol; volLotA = V || null; const s0 = so2Max(tg.lotId); const c = (R.concP[pp.id] = R.concP[pp.id] || {}); const k = (R.concDir[tg.lotId] = R.concDir[tg.lotId] || {});
        const dl = V > 0 ? doseHL(q, pr.unite, V) : null; if (dl != null && dl > 0) { c[pr.id] = (c[pr.id] || 0) + dl; k[pr.id] = (k[pr.id] || 0) + dl; cumul = c[pr.id]; }
        const t = so2Teneur(pr); if (t != null && V > 0 && q > 0) { so2 = q * t * 1000 / V; c['@so2'] = (c['@so2'] || 0) + so2 / 10; k['@so2'] = (k['@so2'] || 0) + so2 / 10; }
        lotConcMaj(tg.lotId); so2Delta(op, tg.lotId, s0);
      } else if (tg.kind === 'deg' && tg.finiId && tg.vol > 0) { // 0.88.0-alpha.1 (audit M-M3) : intrant ajouté au dégorgement → lot fini (bouteilles dégorgées)
        volLotA = tg.vol; const dl = doseHL(q, pr.unite, tg.vol); if (dl != null) { concAjout(tg.finiId, pr.id, dl, true); cumul = (R.conc[tg.finiId] || {})[pr.id]; }
        const t = so2Teneur(pr); if (t != null && q > 0) { so2 = q * t * 1000 / tg.vol; concAjout(tg.finiId, '@so2', so2 / 10, true); so2Ev(op, tg.finiId, so2); }
      } else if (tg.lotId && (tg.kind === 'portion' || tg.kind === 'tirage')) {
        const V = tg.kind === 'portion' ? volLot(tg.lotId) : (R.tirVol[tg.lotId] || tg.vol || 0); volLotA = V || null;
        const dl = V > 0 ? doseHL(q, pr.unite, V) : null; if (dl != null) { concAjout(tg.lotId, pr.id, dl, true); cumul = (R.conc[tg.lotId] || {})[pr.id]; }
        const t = so2Teneur(pr); if (t != null && V > 0 && q > 0) { so2 = q * t * 1000 / V; concAjout(tg.lotId, '@so2', so2 / 10, true); so2Ev(op, tg.lotId, so2); }
      } else if (tg.kind === 'prep' && tg.prepId && tg.vol > 0) {
        const c = (R.concPrep[tg.prepId] = R.concPrep[tg.prepId] || {}); const dl = doseHL(q, pr.unite, tg.vol); if (dl != null) c[pr.id] = (c[pr.id] || 0) + dl;
        const t = so2Teneur(pr); if (t != null && q > 0) c['@so2'] = (c['@so2'] || 0) + q * t * 100 / tg.vol;
      }
      const maxD = rule && rule.autorise && rule.doseMax != null && rule.doseMax !== '' ? num(rule.doseMax) : null;
      const overC = !over && maxD != null && cumul != null && cumul > maxD + 1e-9 && !produitSulfitant(pr) && !confAuxiliaire(pr); // 0.142.0-alpha.1 : auxiliaire éliminé → dose de chaque traitement // sulfitants : contrôlés par le SO₂ total estimé
      if (overC) warn(op, `${pr.nom} : dose cumulée ${fmt(cumul, 1)} ${doseUnit(pr.unite)} dans le lot ${(R.lots[tg.lotId] || {}).code || ''}, supérieure à la dose maximale (${fmt(maxD, 1)}) pour ${qLabel(tg.qualif)}.`);
      if (over || overC) depasse(op, { type: over ? 'dose' : 'cumul', produitId: pr.id, lotId: tg.lotId || null, valeur: over ? dose : cumul, max: maxD, unite: doseUnit(pr.unite), qualif: tg.qualif, aVerifier: !!(rule && rule.aVerifier), label: (rule && rule.refDosePar) || null });
      // référentiel réglementaire (0.40.0-alpha.1) : intrant refusé par un label de la revendication ou visé par le lot, teneur maximale dans le vin franchie
      if (rule && rule.refInterdit && tg.kind !== 'prep') { warn(op, `${pr.nom} : non autorisé (${refLabelNom(rule.refInterditPar)}) pour le lot ${(R.lots[tg.lotId] || {}).code || ''}.`); depasse(op, { type: 'interdit', produitId: pr.id, lotId: tg.lotId || null, qualif: tg.qualif, label: rule.refInterditPar, compose: rule.refInterditCompose || null, aVerifier: !!rule.aVerifier }); }
      if (tg.lotId && cumul != null && (tg.kind === 'portion' || tg.kind === 'tirage') && refActif(db)) {
        const esp = uniq(refComposesDe(pr).map((c) => (refCompose(c.id) || {}).espece).filter(Boolean));
        if (esp.length) refTeneursLot(db, R, tg.lotId).filter((t) => t.depasse && esp.includes(t.espece)).forEach((t) => { warn(op, `${t.libelle} : ${fmt(t.mgL, 1)} mg/L dans le lot ${(R.lots[tg.lotId] || {}).code || ''}, au-delà de la teneur maximale (${fmt(t.max, t.max < 1 ? 2 : 0)} mg/L, ${refLabelNom(t.maxPar)}).`); depasse(op, { type: 'teneur', produitId: pr.id, lotId: tg.lotId, espece: t.espece, valeur: t.mgL, max: t.max, unite: 'mg/L', qualif: tg.qualif, label: t.maxPar, aVerifier: t.aVerifier }); });
      }
      R.apps.push({ opId: op.id, date: op.date, opType: op.type, opSousType: op.sousType || '', produitId: pr.id, arrivageId: l.arrivageId || null, numLot: a ? a.numLot : '', qty: q, unite: pr.unite, ...(dose != null ? { dose } : {}), kind: tg.kind, portionId: tg.portionId || null, lotId: tg.lotId || null, ...(tg.finiId ? { finiId: tg.finiId } : {}), contenantId: tg.contenantId || null, prepId: tg.prepId || null, vol: tg.vol || null, dose, qualif: tg.qualif || null, unauth, over, volLot: volLotA, cumul, so2 });
    });
  };
  const usePrep = (op, u, lotId) => {
    const p = R.preps[u.prepId];
    if (!p) { warn(op, 'Préparation introuvable.'); return null; }
    p.remaining -= num(u.volL); if (p.titreReel && op.type !== 'alimentation') warn(op, `Liqueur ${p.code || ''} : titre recalculé ${fmt(p.titreReel, 0)} g/L au lieu de ${fmt(p.titreGL, 0)} g/L noté : les sucres calculés ici sont à revoir.`); // 0.204.0-alpha.1 (audit L4-04)
    if (p.remaining < -0.01) warn(op, `Préparation ${p.code} : volume utilisé supérieur au restant.`);
    R.prepUse.push({ opId: op.id, date: op.date, prepId: p.id, volL: num(u.volL), lotId: lotId || null });
    return p;
  };

  const ops = (db.ops || []).filter((o) => o && typeof o === 'object').sort(byDate); // 0.58.0-alpha.2 : éléments vides ignorés
  for (const op of ops) {
    // opts.repriseOn : jour d'ouverture d'une campagne dont les « reprises de stock » font partie du stock d'ouverture
    if (upTo && op.date > (opts && opts.repriseOn ? opts.repriseOn : upTo)) break;
    if (upTo && op.date > upTo && !(opts && op.type === 'reprise' && op.date === opts.repriseOn)) continue;
    const evAvant = opts && opts.evenements && !opSansVolume(op) ? (R._vols || volsParContenant(R.portions)) : null; // plans d'hygiène (0.26.0-alpha.1) : vidanges et remplissages
    // 0.86.0-alpha.3 (audit F-C1, m3) : une opération de forme inattendue (champ qui n'est pas une liste, reçue d'une base abîmée ou d'une
    // version plus récente) est signalée sur l'opération au lieu d'arrêter tout le rejeu — l'écran ne plante plus, les autres opérations restent rejouées
    try {
    switch (op.type) {
      case 'apport':
        // 0.200.0-alpha.1 : raisins vendus, jamais reçus en cave
        if (estVenteRaisins(op)) break;
        R.raisins[op.id] = { id: op.id, date: op.date, cepageId: op.cepageId, ...(apportComplante(op) ? { complantation: apportCepages(op) } : {}), kg: peseeRefusee(op) ? 0 : num(op.kg), ...(peseeRefusee(op) ? { refusee: true, kgRefuses: num(op.kg) } : {}), qualifId: op.qualifId, apporteurId: op.apporteurId || '', cruId: op.cruId || '', parcelleId: op.parcelleId || '', ref: op.ref || '', used: 0 };
        break;
      case 'pressurage': {
        L0(op.charges).forEach((c) => { const r = R.raisins[c.apportId]; if (!r) { warn(op, 'Apport de vendange introuvable.'); return; } if (r.refusee) warn(op, `Pesée du ${fmtDate(r.date)} refusée à la réception : elle ne peut pas être pressée.`); r.used += num(c.kg); if (r.used > r.kg + 0.5) warn(op, `Apport du ${fmtDate(r.date)} : plus de raisin pressé (${fmt(r.used)} kg) que reçu (${fmt(r.kg)} kg).`); });
        touch(op, op.parentLotId);
        { const aq = L0(op.charges).map((c) => (R.raisins[c.apportId] || {}).qualifId).filter(Boolean); const want = (op.parentSpec || {}).qualifId; if (aq.length && want && rang(want) > rang(minQualif(aq))) warn(op, `Revendication choisie (${qLabel(want)}) supérieure à celle d’un apport pressé (${qLabel(minQualif(aq))}).`); }
        L0(op.fractions).forEach((f) => { if (num(f.volL) <= 0) return; touch(op, f.lotId); addPortion(op, f.lotId, f.contenantId, num(f.volL), f.portionId, {}); flow(op, 'entree', num(f.volL), { lotId: f.lotId }); checkCap(op, f.contenantId); });
        fluxDepot(op, 'entree', 'bourbes'); // 0.170.0-alpha.1 : bourbes gardées ou envoyées (les fractions sont des moûts débourbés)
        break;
      }
      case 'debourbage': case 'soutirage': case 'transfert': {
        const t = take(op, op.portionId, op.volL); if (!t) break;
        const lossV = sum(L0(op.pertes), (x) => x.volL);
        if (lossV > t.vol + 0.01) warn(op, 'Les pertes dépassent le volume repris.');
        L0(op.pertes).forEach((x, i) => fluxPerte(op, x, i, t.lotId)); // 0.102.0-alpha.1 : lies récupérées dans un contenant (le volume ne quitte pas la cave)
        const recv = Math.max(0, t.vol - lossV);
        if (op.destId === t.contenantId) warn(op, 'Contenant de destination identique à la source.');
        // 0.88.0-alpha.1 (audit M-M6) : ouillage d'un fût qui contient un autre lot → le vin d'ouillage rejoint ce lot (composition,
        // intrants et traçabilité) au lieu de rester un second lot dans le fût ; une version antérieure garde les deux lots (comme avant)
        const ouille = (op.sousType || '') === 'ouillage' ? Object.values(R.portions).filter((q) => q.contenantId === op.destId && q.lotId !== t.lotId && q.vol > 0.005).sort((a, b) => b.vol - a.vol) : [];
        if (ouille.length && uniq(ouille.map((q) => q.lotId)).length === 1 && recv > 0) {
          const px = ouille[0]; const lx = px.lotId; const s0 = so2Max(lx); const avantL = volLot(lx);
          concPMix(px.id, px.vol, t.conc, recv); px.vol += recv; lotConcMaj(lx); so2Delta(op, lx, s0); touch(op, lx);
          (R.ouillages[lx] = R.ouillages[lx] || []).push({ opId: op.id, date: op.date, lotId: t.lotId, volL: recv, avantL }); lienAjout(lx, [t.lotId], 'ouillage');
          { const q0 = (R.lots[lx] || {}).qualif; const q1 = (R.lots[t.lotId] || {}).qualif; if (q0 && q1 && rang(q1) < rang(q0)) warn(op, `Ouillage avec un vin de revendication inférieure (${qLabel(q1)}) dans le lot ${(R.lots[lx] || {}).code || ''} (${qLabel(q0)}) : à vérifier.`); }
          checkCap(op, op.destId); applyLignes(op, op.lignes, { kind: 'portion', portionId: px.id, lotId: lx, contenantId: op.destId, vol: px.vol, qualif: R.lots[lx] && R.lots[lx].qualif });
          break;
        }
        const np = addPortion(op, t.lotId, op.destId, recv, op.outPortionId, undefined, t.conc);
        checkCap(op, op.destId);
        if (np) applyLignes(op, op.lignes, { kind: 'portion', portionId: np.id, lotId: t.lotId, contenantId: op.destId, vol: np.vol, qualif: R.lots[t.lotId] && R.lots[t.lotId].qualif });
        if (op.stade) setStade(op, t.lotId, op.stade);
        if (op.lie && op.lie.pour === 'repartition' && num(op.lie.rang) === num(op.lie.nb) - 1) checkCap(op, t.contenantId); // 0.102.0-alpha.1 : cuve d'assemblage jugée après le dernier transfert de répartition
        break;
      }
      case 'sortie': { // vin ou moût qui quitte la cave (vente en vrac, distillerie, destruction)
        const t = take(op, op.portionId, op.volL); if (!t) break;
        flow(op, 'sortie', -t.vol, { lotId: t.lotId, motif: op.motif || '' });
        break;
      }
      case 'intrant': case 'froid': case 'filtration': case 'suivi': {
        const p = portion(op.portionId);
        if (!p) { warn(op, 'Cuve visée introuvable ou vidée à cette date.'); break; }
        touch(op, p.lotId);
        // 0.160.0-alpha.1 : volume traité (usage du matériel, plan de maintenance), jamais gardé
        if (opEquipIds(op).length) R.volTraite[op.id] = p.vol;
        const lot = R.lots[p.lotId];
        // 0.204.0-alpha.1 (audit L4-04) : mutage dont le volume de départ a changé depuis
        { const va = op.mutage && op.recalageId ? R.volAjouts[op.recalageId] : null; if (va && hasNum(op.mutage.volAvantL) && Math.abs(va.avantL - num(op.mutage.volAvantL)) > 0.5) warn(op, `Volume de la cuve à cette date (${fmtL(va.avantL)}) différent de celui noté à la saisie (${fmtL(op.mutage.volAvantL)}) : ouvrez l’opération puis validez-la pour recalculer ses valeurs.`); }
        if (op.type === 'filtration' && L0(op.pertes).length) { const lv = sum(L0(op.pertes), (x) => x.volL); L0(op.pertes).forEach((x, i) => fluxPerte(op, x, i, p.lotId)); p.vol = Math.max(0, p.vol - lv); }
        applyLignes(op, op.lignes, { kind: 'portion', portionId: p.id, lotId: p.lotId, contenantId: p.contenantId, vol: p.vol, qualif: lot && lot.qualif });
        if (op.stade) setStade(op, p.lotId, op.stade);
        L0(op.prepUses).forEach((u) => { const pr = usePrep(op, u, p.lotId); if (pr) { prepVerse(op, pr.id, p.lotId, p.vol, num(u.volL), p.id, volLot(p.lotId)); p.vol += num(u.volL); flow(op, 'ajout', num(u.volL), { lotId: p.lotId, prepId: pr.id }); if (lot && rang(pr.qualif) < rang(lot.qualif)) R.apps.push({ opId: op.id, date: op.date, opType: op.type, opSousType: op.sousType || '', kind: 'prep', prepId: pr.id, lotId: p.lotId, portionId: p.id, contenantId: p.contenantId, qualif: lot.qualif, prepQualif: pr.qualif, unauth: true, qty: num(u.volL), unite: 'L', produitId: null }); } });
        if ((op.sousType === 'arret_fermentation' || op.sousType === 'mutage') && !R.sortieFerm[p.lotId]) R.sortieFerm[p.lotId] = op.date; // 0.204.0-alpha.1 : fermentation arrêtée, même si le stade n'a pas suivi
        // 0.204.0-alpha.1 : catégorie du vin et titres après l'opération (mutage, cuve close, désalcoolisation, gazéification, voile…) — 16lb
        if (R.portions[p.id] === p && p.vol > 0.005 && catPoser(db, R, op, p, volLot(p.lotId))) lotConcMaj(p.lotId);
        if (L0(op.prepUses).length) checkCap(op, p.contenantId); // seul un ajout de volume peut faire déborder
        if (op.type === 'filtration' && p.vol < 0.005 && R.portions[p.id] === p) delete R.portions[p.id]; // 0.38.0-alpha.3 : tout perdu → cuve vide (comme le jaugeage)
        break;
      }
      case 'jaugeage': {
        const p = portion(op.portionId); if (!p) { warn(op, 'Cuve visée introuvable ou vidée à cette date.'); break; }
        touch(op, p.lotId);
        // 0.58.0-alpha.2 : jaugeage de recalage (mutage, encuvage) — volume de la cuve différent de celui noté à la saisie : signalé ;
        // jaugeage d'ajout du mutage avec recalage.ajoutL : l'alcool ajouté s'ajoute au volume rejoué (une sortie saisie ensuite, plus tôt, compte)
        const rc = op.recalage && typeof op.recalage === 'object' ? op.recalage : null;
        if (rc && rc.cause !== 'enrichissement' && hasNum(rc.avantL) && Math.abs(p.vol - num(rc.avantL)) > 0.5) warn(op, `Volume de la cuve à cette date (${fmtL(p.vol)}) différent de celui noté au recalage (${fmtL(rc.avantL)}) : une opération antérieure a changé depuis.`);
        const vm = rc && rc.pour === 'mutage' && hasNum(rc.ajoutL) ? p.vol + num(rc.ajoutL) : num(op.volMesure);
        const delta = vm - p.vol; if (rc && rc.pour === 'mutage') R.volAjouts[op.id] = { avantL: p.vol, apresL: vm };
        flow(op, 'jaugeage', delta, { lotId: p.lotId, typeId: op.typeId, ...(rc && rc.cause === 'enrichissement' ? { ajoutDe: 'enrichissement' } : {}) });
        p.vol = Math.max(0, vm);
        if (p.vol < 0.005) delete R.portions[p.id];
        checkCap(op, p.contenantId);
        break;
      }
      case 'assemblage': {
        let tot = 0; touch(op, op.lotId);
        mixWarn(op, [...L0(op.sources).map((s) => pq(s.portionId)), ...(op.mixtion ? L0(op.prepUses).map((u) => (R.preps[u.prepId] || {}).qualif) : [])], `le lot ${(R.lots[op.lotId] || {}).code || ''}`); // 0.109.0-alpha.1 : liqueur et levain de la mixtion comptés
        const parts = []; L0(op.sources).forEach((s) => { const t = take(op, s.portionId, s.volL); if (t) { tot += t.vol; parts.push({ lotId: t.lotId, vol: t.vol, conc: t.conc }); } });
        { const LS = parts.filter((x) => lotEstLies(R.lots[x.lotId])); if (LS.length) R.liesJus[op.id] = parts.flatMap((x) => (LS.includes(x) ? liesEclat(x.lotId, x.vol) : [{ lotId: x.lotId, volL: x.vol }])); } // 0.170.0-alpha.1
        R.prises[op.id] = parts.map((x) => ({ lotId: x.lotId, vol: x.vol })); // 0.88.0-alpha.1 (audit M-M2) : volumes réellement prélevés (composition)
        const lossV = sum(L0(op.pertes), (x) => x.volL);
        if (lossV > tot + 0.5) warn(op, `Les pertes (${fmtL(lossV)}) dépassent le volume assemblé (${fmtL(tot)}).`);
        L0(op.pertes).forEach((x, i) => fluxPerte(op, x, i, op.lotId));
        // cuve de mixtion (0.42.0-alpha.2) : levain et liqueur versés avec le vin ; composition (vin, liqueur, eau) gardée pour le VRTP
        const pu = op.mixtion ? L0(op.prepUses).map((u) => ({ u, p: usePrep(op, u, op.lotId) })).filter((x) => x.p) : []; const vp = sum(pu, (x) => x.u.volL);
        if (op.mixtion) { const cp = prepCompoVide(); parts.forEach((x) => { const c = (R.lotCompo || {})[x.lotId]; if (c) Object.keys(cp).forEach((k) => { cp[k] += x.vol * c[k]; }); else cp.vin += x.vol; }); pu.forEach((x) => { const c = prepCompo(R, x.p.id); Object.keys(cp).forEach((k) => { cp[k] += num(x.u.volL) * c[k]; }); }); const tt = sum(Object.values(cp)); R.lotCompo = R.lotCompo || {}; if (tt > 0) R.lotCompo[op.lotId] = Object.fromEntries(Object.entries(cp).map(([k, v]) => [k, v / tt])); }
        const np = addPortion(op, op.lotId, op.destId, Math.max(0, tot + vp - lossV), op.outPortionId, concDe(parts)); // intrants des lots d'origine au prorata
        if (np && pu.length) { let v0 = tot - lossV; pu.forEach((x) => { prepVerse(op, x.p.id, op.lotId, v0, num(x.u.volL), np.id); flow(op, 'ajout', num(x.u.volL), { lotId: op.lotId, prepId: x.p.id }); v0 += num(x.u.volL); }); } // 0.109.0-alpha.1 : liqueur et levain versés = ajout au bilan matière
        if (!L0(op.repartition).length) checkCap(op, op.destId); // 0.102.0-alpha.1 : assemblage réparti dans d'autres cuves → capacité jugée après la répartition
        if (np) applyLignes(op, op.lignes, { kind: 'portion', portionId: np.id, lotId: op.lotId, contenantId: op.destId, vol: np.vol, qualif: R.lots[op.lotId] && R.lots[op.lotId].qualif });
        break;
      }
      case 'etape': if (R.lots[op.lotId]) { if (op.newType) R.lots[op.lotId].type = op.newType;
        { const tb = R.tir[op.lotId]; // 0.103.0-alpha.1 : étape sur des bouteilles — seules les bouteilles concernées changent de stade ou d'emplacement ; le lot garde le stade des moins avancées
          if (tb && tb.nb > 0 && btTas(tb).length) {
            const fini = hasNum(op.nb) && num(op.nb) > 0; const F = btFiltreOp(op, op.newStade && !op.deStade && fini ? { sauf: op.newStade } : {}); const vers = btPlaceChamp(op.versPlace);
            const P = fini ? btEtapePrendre(tb, op, num(op.nb), F, btR) /* 0.175.0-alpha.1 : caisses par format */ : btTasPrendre(tb, btDispo(tb, F), F, btR, 'peu', true); const pris = sum(P, (c) => c.nb);
            if (fini && pris < num(op.nb) - 1e-9) warn(op, `Étape sur ${fmt(op.nb)} flacons pour ${fmt(pris)} en stock.`);
            const rg = btRangTas(btRangementDe(op)); P.forEach((c) => btTasAjouter(tb, c.format, op.newStade || c.stade, vers !== undefined ? vers : c.place, c.nb, btRangPour(rg, c.format, c))); btCaler(tb, op.lotId); // 0.146.0-alpha.1 : rangement (pupitre, caisses) demandé, sinon gardé
            R.btEtapes[op.id] = { nb: pris, de: P.map((c) => ({ format: c.format, stade: c.stade, place: c.place, nb: c.nb })) };
            setStade(op, op.lotId, btStadeLot(tb, btR) || op.newStade, op.couleur);
          } else setStade(op, op.lotId, op.newStade, op.couleur); }
        touch(op, op.lotId); R.etapeConts[op.id] = Object.values(R.portions).filter((p) => p.lotId === op.lotId && p.vol > 0.5).sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0)).map((p) => p.contenantId); } break; // 0.75.0-alpha.1 : contenants du lot à cette date (état rejoué, jamais gardé)
      case 'declassement': if (R.lots[op.lotId]) { R.lots[op.lotId].qualif = op.qualifId || R.lots[op.lotId].qualif; if (op.repli) repliRejouer(R, op); /* 0.176.0-alpha.1 : appellation de repli */ touch(op, op.lotId); } break;
      case 'preparation': {
        let srcLot = null;
        let srcConc = null; if (op.sourcePortionId && num(op.sourceVolL) > 0) { const t = take(op, op.sourcePortionId, op.sourceVolL); if (t) { flow(op, 'prelevement', -t.vol, { lotId: t.lotId }); srcLot = t.lotId; srcConc = t.conc; prepEntree(op.prepId, { lotId: t.lotId, volL: t.vol }); } }
        // composition (0.42.0-alpha.1) : vin prélevé, liqueur utilisée (préparations), eau ; le reste (levures, sucre…) en « autre »
        prepLotsAjout(op.prepId, [srcLot]); // 0.88.0-alpha.1 (audit M-M1) : lot d'origine du vin de la préparation
        let liqUse = 0; L0(op.prepUses).forEach((u) => { const pr = usePrep(op, u, null); if (pr) { liqUse += num(u.volL); prepEntree(op.prepId, { prepId: pr.id, volL: num(u.volL) }); prepLotsAjout(op.prepId, [...(R.prepLots[pr.id] || [])]); } });
        const vinP = srcLot ? num(op.sourceVolL) : 0; const eauP = num(op.eauL);
        R.preps[op.prepId] = { id: op.prepId, code: op.code, ptype: op.ptype, qualif: op.qualifId, vol: num(op.volL), remaining: num(op.volL), date: op.date, opId: op.id, srcLot,
          compo: { vin: vinP, liqueur: liqUse, eau: eauP, autre: Math.max(0, num(op.volL) - vinP - liqUse - eauP) } };
        { const pp = R.preps[op.prepId]; const tt = liqTitreOp(op); if (tt) pp.titreGL = tt; const tr = liqTitrePerime(op); if (tr) { pp.titreReel = tr; warn(op, `Titre recalculé ${fmt(tr, 0)} g/L d’après le sucre et le volume, différent du titre noté (${fmt(tt, 0)} g/L).`); } // 0.109.0-alpha.1 : titre gardé, cuve de stockage
          if (op.contenantId && cont[op.contenantId]) { const cid = op.contenantId; const vin = sum(Object.values(R.portions).filter((x) => x.contenantId === cid), (x) => x.vol); const lq = liqEnContenant(R, cid);
            if (vin > 0.5) warn(op, `${cont[cid].nom} contient du vin (${fmtL(vin)}) : la liqueur ne peut pas y être stockée.`); if (lq) warn(op, `${cont[cid].nom} contient déjà la liqueur ${lq.code}.`);
            pp.contenantId = cid; checkCap(op, cid); } else if (op.contenantId) warn(op, 'Cuve de stockage de la liqueur introuvable.'); }
        if (srcLot && num(op.volL) > 0) { const c = srcConc || R.conc[srcLot] || {}; const f = Math.min(1, num(op.sourceVolL) / num(op.volL)); const k = {}; for (const x in c) k[x] = c[x] * f; R.concPrep[op.prepId] = k; }
        applyLignes(op, op.lignes, { kind: 'prep', prepId: op.prepId, vol: num(op.volL), qualif: op.qualifId });
        break;
      }
      case 'alimentation': { // levain (0.42.0-alpha.1) : étape, alimentation ou relevé — vin prélevé, liqueur utilisée, eau, autres ajouts ; volume mesuré
        const p = R.preps[op.prepId]; if (!p) { warn(op, 'Préparation introuvable.'); break; }
        let vin = 0; if (op.sourcePortionId && num(op.sourceVolL) > 0) { const t = take(op, op.sourcePortionId, op.sourceVolL); if (t) { flow(op, 'prelevement', -t.vol, { lotId: t.lotId }); vin = t.vol; prepEntree(op.prepId, { lotId: t.lotId, volL: t.vol }); prepLotsAjout(op.prepId, [t.lotId]); } }
        let liq = 0; L0(op.prepUses).forEach((u) => { const pr = usePrep(op, u, null); if (pr) { liq += num(u.volL); prepEntree(op.prepId, { prepId: pr.id, volL: num(u.volL) }); prepLotsAjout(op.prepId, [...(R.prepLots[pr.id] || [])]); } });
        const eau = num(op.eauL); const autre = num(op.autreL); const ajout = vin + liq + eau + autre;
        p.vol += ajout; p.remaining += ajout; p.compo = p.compo || prepCompoVide(); p.compo.vin += vin; p.compo.liqueur += liq; p.compo.eau += eau; p.compo.autre += autre;
        if (hasNum(op.volMesureL) && num(op.volMesureL) >= 0) { const ecart = num(op.volMesureL) - p.remaining; p.remaining = num(op.volMesureL); p.ecartL = (p.ecartL || 0) + ecart; }
        if (op.versContenantId) { const cid = op.versContenantId; if (!cont[cid]) warn(op, 'Cuve de destination introuvable.'); else { if (sum(Object.values(R.portions).filter((x) => x.contenantId === cid), (x) => x.vol) > 0.5) warn(op, `${cont[cid].nom} contient du vin : la liqueur ne peut pas y être transférée.`); p.contenantId = cid; checkCap(op, cid); } } // 0.109.0-alpha.1
        applyLignes(op, op.lignes, { kind: 'prep', prepId: op.prepId, vol: p.remaining, qualif: p.qualif });
        p.suivi = (p.suivi || 0) + 1; break;
      }
      case 'tirage': {
        touch(op, op.lotId);
        mixWarn(op, [...L0(op.sources).map((s) => pq(s.portionId)), ...L0(op.prepUses).map((u) => (R.preps[u.prepId] || {}).qualif)], `la cuvée de tirage ${(R.lots[op.lotId] || {}).code || ''}`);
        const parts = []; L0(op.sources).forEach((s) => { const t = take(op, s.portionId, s.volL); if (t) { flow(op, 'tirage', -t.vol, { lotId: t.lotId, ...(estMise(op) ? { mise: true } : {}) }); parts.push({ lotId: t.lotId, vol: t.vol, conc: t.conc }); } });
        R.prises[op.id] = parts.map((x) => ({ lotId: x.lotId, vol: x.vol })); // 0.88.0-alpha.1 : volumes réellement prélevés
        { const v = sum(parts, (x) => x.vol); if (v > 0) { const v0 = R.tirVol[op.lotId] || 0; concMelange(op.lotId, v0, concDe(parts), v); R.tirVol[op.lotId] = v0 + v; } }
        L0(op.prepUses).forEach((u) => { const pr = usePrep(op, u, op.lotId); if (pr) { const v0 = R.tirVol[op.lotId] || 0; prepVerse(op, pr.id, op.lotId, v0, num(u.volL)); R.tirVol[op.lotId] = v0 + num(u.volL); } });
        // 0.50.0-alpha.2 : mise en bouteille d'un vin tranquille ou doux → bouteilles finies (lot fini), jamais sur lattes
        if (estMise(op)) { R.mises[op.lotId] = { lotId: op.lotId, opId: op.id, nb: num(op.nbBouteilles), date: op.date, formats: tirageFormatsDe(op), ...(num(op.casse) > 0 ? { casse: num(op.casse) } : {}) }; setStade(op, op.lotId, stadeRole(db, 'mise') || 'en_bouteille'); }
        else { const FF = tirageFormatsDe(op); const rest = {}; FF.forEach((x) => { if (x.nb > 0) rest[x.format] = (rest[x.format] || 0) + x.nb; }); // 0.88.0-alpha.1 (audit M-M5) : bouteilles restantes par format
          R.tir[op.lotId] = { lotId: op.lotId, nb: num(op.nbBouteilles), mis: num(op.nbBouteilles), date: op.date, ...(Array.isArray(op.formats) && op.formats.length ? { formats: op.formats.map((x) => ({ format: x.format, nb: num(x.nb), L: num(x.L) })) } : {}), ...(num(op.casse) > 0 ? { casse: num(op.casse) } : {}), restants: rest, tires: { ...rest }, formatsL: Object.fromEntries(FF.map((x) => [x.format, x.L])) };
          { const t0 = R.tir[op.lotId]; const st0 = (R.lots[op.lotId] || {}).stade || ''; const pl0 = btPlaceChamp(op.placeId) || ''; const rg0 = btRangTas(btRangementDe(op)); FF.forEach((x) => { if (x.nb > 0) btTasAjouter(t0, x.format, st0, pl0, x.nb, btRangPour(rg0, x.format, null)); }); btCaler(t0, op.lotId); } } // 0.146.0-alpha.1 : flacons tirés mis en caisses
        applyLignes(op, op.lignes, { kind: 'tirage', lotId: op.lotId, vol: num(op.nbBouteilles) * num(op.volBouteilleL || 0.75), qualif: R.lots[op.lotId] && R.lots[op.lotId].qualif });
        // 0.204.0-alpha.1 : tirage d'un vin pétillant (choisi à la saisie) — 16lb
        if (op.categorie && !estMise(op)) R.conc[op.lotId] = { ...(R.conc[op.lotId] || {}), ...catSaisie(R, op) };
        // 0.42.0-alpha.3 : fournitures suivies par lot fournisseur sans décompte → tracées (quantité 0, quantité utilisée gardée à part)
        (Array.isArray(op.fournitures) ? op.fournitures : []).filter((x) => x && !x.decompte && x.produitId && prod[x.produitId]).forEach((x) => { const a = arr[x.arrivageId]; R.apps.push({ opId: op.id, date: op.date, opType: op.type, opSousType: '', produitId: x.produitId, arrivageId: x.arrivageId || null, numLot: a ? a.numLot : '', qty: 0, nonDecompte: num(x.qty), unite: prod[x.produitId].unite, kind: 'tirage', portionId: null, lotId: op.lotId || null, contenantId: null, prepId: null, vol: null, dose: null, qualif: null, unauth: false, over: false, volLot: null, cumul: null, so2: 0 }); });
        break;
      }
      case 'degorgement': {
        touch(op, op.sourceLotId);
        mixWarn(op, [(R.lots[op.sourceLotId] || {}).qualif, ...L0(op.prepUses).map((u) => (R.preps[u.prepId] || {}).qualif)], 'le lot fini');
        const t = R.tir[op.sourceLotId];
        // 0.88.0-alpha.1 (audit M-M5) : format des bouteilles dégorgées (choisi, sinon le seul format encore sur lattes) ; contenance du lot fini
        const fm = tirFormatDe(t, op.format); const Lb = tirFormatL(t, fm, op.volBouteilleL, R.tirVol[op.sourceLotId]);
        if (!t) warn(op, 'Lot de tirage introuvable (aucun flacon en stock à cette date).');
        else { const ecN = btEcartTotal(op); const prisN = num(op.nb) + ecN; // 0.104.0-alpha.1 : bouteilles écartées au dégorgement (par motif) — sorties du stock en plus des bouteilles dégorgées
          if (prisN > t.nb) warn(op, ecN > 0 ? `Dégorgement de ${fmt(op.nb)} flacons et ${fmt(ecN)} écarté(s) pour ${fmt(t.nb)} en stock.` : `Dégorgement de ${fmt(op.nb)} flacons pour ${fmt(t.nb)} en stock.`); const avantDeg = t.nb; t.nb = Math.max(0, t.nb - prisN); t.deg = (t.deg || 0) + num(op.nb);
          btSortir(op, t, Math.min(prisN, avantDeg), 'avance', fm ? { format: fm } : {}); // 0.103.0-alpha.1 : les bouteilles les plus avancées (sur pointes) d'abord
          if (ecN > 0) { const ee = Math.max(0, Math.min(ecN, avantDeg - Math.min(num(op.nb), avantDeg))); if (ee > 0) { t.sortis = t.sortis || {}; t.sortis.ecart = (t.sortis.ecart || 0) + ee; flow(op, 'casse', -ee * Lb, { lotId: op.sourceLotId, nb: ee, format: fm || '', nature: 'ecart' }); } }
          if (t.nb <= 0) { if (op.sousType !== SANS_DEGORGEMENT) setStade(op, op.sourceLotId, stadeRole(db, 'degorgement')); } else if (btTas(t).length) setStade(op, op.sourceLotId, btStadeLot(t, btR));
          if (t.restants && fm) { const d = num(t.restants[fm]); if (prisN > d + 1e-9) warn(op, `Dégorgement de ${fmt(prisN)} flacons « ${tirFormatNom(fm)} » pour ${fmt(d)} sur lattes dans ce format.`); t.restants[fm] = Math.max(0, d - prisN); }
          else if (t.restants && !fm && Object.keys(t.restants).filter((k) => t.restants[k] > 0).length > 1) warn(op, 'Format des flacons dégorgés non précisé (le lot de tirage en a plusieurs).'); }
        // 0.38.0-alpha.3 : la liqueur ne va que dans les bouteilles dégorgées → imputée au LOT FINI (jamais cumulée sur le lot de tirage,
        // qui garde ses bouteilles sur lattes) ; le lot fini reprend ce que contenait le lot de tirage à cette date (SO₂ compris)
        // 0.88.0-alpha.1 (audit M-M3) : aussi sans liqueur (zéro dosage) — le lot fini hérite toujours du lot de tirage
        // 0.165.0-alpha.1 : transvasage versé dans un lot fini existant — calculé à part puis mélangé aux flacons de ce lot, au prorata des volumes
        const versF = !op.lotFiniId && op.versFiniId ? op.versFiniId : ''; const fid = versF ? `~${op.id}` : op.lotFiniId; if (fid && !R.conc[fid]) { R.conc[fid] = { ...(R.conc[op.sourceLotId] || {}) }; R.concDir[fid] = {}; const h = so2Herite(db, R, op.sourceLotId, op.date); R.conc[fid]['@so2'] = h / 10; if (h > 1e-9) (R.so2Ev[fid] = R.so2Ev[fid] || []).push({ date: op.date, opId: op.id, mgL: h, herite: op.sourceLotId }); }
        const vd0 = num(op.nb) * (fm || num(op.volBouteilleL) ? Lb : (R.tirVol[op.sourceLotId] && t && t.mis ? R.tirVol[op.sourceLotId] / t.mis : 0.75));
        const vd = estTransvasage(op) && transvasageVolApres(op) > 0 ? transvasageVolApres(op) : vd0; // 0.104.0-alpha.1 : transvasage — la liqueur est rapportée au volume des flacons remplis
        L0(op.prepUses).forEach((u) => { const pr = usePrep(op, u, op.sourceLotId); if (pr && fid) lienPrep(fid, pr.id);
          const c = pr && concPrepAt(pr.id, op.date); if (fid && c && vd > 0) for (const k in c) { const d = c[k] * num(u.volL) / vd; concAjout(fid, k, d, true); if (k === '@so2') so2Ev(op, fid, d * 10); } });
        { const vl = sum(L0(op.prepUses).filter((u) => R.preps[u.prepId]), (u) => num(u.volL)); if (vd > 0) L0(op.prepUses).forEach((u) => { if (R.preps[u.prepId] && num(u.volL) > 0) R.prepDans.push({ opId: op.id, date: op.date, prepId: u.prepId, finiId: versF || op.lotFiniId || '', volL: num(u.volL), avantL: Math.max(0, vd - vl) + (versF ? num(R.finiVol[versF]) : 0) }); }); } // 0.185.0-alpha.1
        const qf = minQualif([(R.lots[op.sourceLotId] || {}).qualif, ...L0(op.prepUses).map((u) => (R.preps[u.prepId] || {}).qualif)].filter(Boolean));
        applyLignes(op, op.lignes, { kind: 'deg', lotId: null, finiId: fid || null, vol: vd > 0 ? vd : null, qualif: qf || null });
        if (versF) { const fv = finiDe(db, versF); if (!fv) warn(op, 'Lot fini d’arrivée introuvable.'); const v1 = num(R.finiVol[versF]) || (fv ? num((finiPropre(db, fv) || {}).nb) * finiContenance(fv) : 0); const vt = v1 + vd;
          if (vd > 0) { const dir = R.concDir[fid] || {}; concMelange(versF, v1, R.conc[fid] || {}, vd); const cd = (R.concDir[versF] = R.concDir[versF] || {}); for (const k in dir) cd[k] = (cd[k] || 0) + dir[k] * vd / vt;
            R.so2Ev[versF] = [...(R.so2Ev[versF] || []).map((e) => ({ ...e, mgL: e.mgL * v1 / vt })), ...(R.so2Ev[fid] || []).map((e) => ({ ...e, mgL: e.mgL * vd / vt }))]; }
          if (R.liensAmont[fid]) R.liensAmont[fid].forEach((via, l) => lienAjout(versF, [l], via)); R.apps.forEach((a) => { if (a.finiId === fid) a.finiId = versF; });
          delete R.conc[fid]; delete R.concDir[fid]; delete R.so2Ev[fid]; delete R.liensAmont[fid]; R.finiVol[versF] = vt; }
        else if (fid) R.finiVol[fid] = vd;
        fluxDepot(op, 'ajout', 'depot'); // 0.170.0-alpha.1 : dépôt sorti des flacons, gardé dans une cuve à lies ou envoyé en distillerie
        break;
      }
      case 'casse': { // 0.88.0-alpha.1 (audit M-M8) : bouteilles cassées sur lattes (nombre, format, motif) — sortent du stock et de la DRM
        if (op.finiId) { // 0.105.0-alpha.1 : sortie ou écart d'inventaire d'un lot fini (flacons dégorgés ou mis) — le stock du lot fini se lit dans la base (finiStock)
          const fi = finiDe(db, op.finiId); if (!fi) { warn(op, 'Lot fini introuvable.'); break; } touch(op, fi.sourceLotId); const Lb = finiVolFormat(fi, op.format); const nn = Math.max(0, Math.round(num(op.nb))); const aj = finiAjout(op); const natS = btSortieNature(db, op);
          if (aj > 0) flow(op, 'casse', aj * Lb, { lotId: fi.sourceLotId, nb: aj, format: op.format || '', nature: 'inventaire_plus', finiId: fi.id, fini: true });
          if (nn > 0 || !aj) flow(op, 'casse', -nn * Lb, { lotId: fi.sourceLotId, nb: nn, format: op.format || '', motif: op.motif || '', finiId: fi.id, fini: true, ...(natS !== 'casse' ? { nature: natS } : {}) });
          break; }
        touch(op, op.sourceLotId); const t = R.tir[op.sourceLotId];
        if (!t) { warn(op, 'Lot de tirage introuvable (aucun flacon sur lattes à cette date).'); break; }
        const n = Math.max(0, Math.round(num(op.nb))); const fm = tirFormatDe(t, op.format); const Lb = tirFormatL(t, fm, op.volBouteilleL, R.tirVol[op.sourceLotId]);
        if (n > t.nb) warn(op, `Casse de ${fmt(n)} flacons pour ${fmt(t.nb)} sur lattes.`);
        const nn = Math.min(n, t.nb); t.nb -= nn; const natS = btSortieNature(db, op); // 0.103.0-alpha.1 : casse, prélèvement, vente ou cession sur lattes
        if (natS === 'casse') t.casseLattes = (t.casseLattes || 0) + nn; else { t.sortis = t.sortis || {}; t.sortis[natS] = (t.sortis[natS] || 0) + nn; }
        if (t.restants && fm) t.restants[fm] = Math.max(0, num(t.restants[fm]) - nn);
        btSortir(op, t, nn, 'peu', fm ? { format: fm } : {});
        // 0.104.0-alpha.1 : inventaire des bouteilles — excédent compté : les bouteilles entrent dans le stock du lot (stade et emplacement du comptage)
        { const aj = btInventaireAjout(op); if (aj > 0) { const I = op.inventaire; t.nb += aj; t.ajustes = (t.ajustes || 0) + aj; if (t.restants && fm) t.restants[fm] = num(t.restants[fm]) + aj;
          btTasAjouter(t, fm || '', I.stade || (R.lots[op.sourceLotId] || {}).stade || '', I.place || '', aj, I.rang && I.rang.cond ? I.rang : null); /* 0.148.0-alpha.1 : rangement compté */ btCaler(t, op.sourceLotId); flow(op, 'casse', aj * Lb, { lotId: op.sourceLotId, nb: aj, format: fm || '', nature: 'inventaire_plus' }); } }
        if (t.nb > 0 && btTas(t).length) setStade(op, op.sourceLotId, btStadeLot(t, btR));
        if (nn > 0 || !btInventaireAjout(op)) flow(op, 'casse', -nn * Lb, { lotId: op.sourceLotId, nb: nn, format: fm || '', motif: op.motif || '', ...(natS !== 'casse' ? { nature: natS } : {}) });
        break;
      }
      case 'entree_mout': { // un lot de moût par cuve de destination ; plusieurs moûts (compartiments) peuvent aller dans la même cuve
        moutLots(op).forEach((l) => {
          touch(op, l.lotId);
          mixWarn(op, l.qualifs, `le lot ${l.code || ''} (${cont[l.contenantId] ? cont[l.contenantId].nom : 'cuve'})`);
          if (l.vol > 0) { addPortion(op, l.lotId, l.contenantId, l.vol, l.portionId, {}); flow(op, 'entree', l.vol, { lotId: l.lotId, mout: true }); checkCap(op, l.contenantId); }
        });
        break;
      }
      case 'reprise': {
        touch(op, op.lotId);
        if (Array.isArray(op.flacons) && op.flacons.length && !estRemise(op)) { // 0.105.0-alpha.1 : réception de flacons (format + état par ligne) — sur lattes et sur pointes dans le lot, dégorgés ou mis dans le lot fini
          const S = receptionSurLattes(receptionFlacons(op)); const n = receptionNb(S);
          if (n > 0) { const rest = {}; S.forEach((x) => { rest[x.format] = (rest[x.format] || 0) + x.nb; });
            const t = R.tir[op.lotId] = { lotId: op.lotId, nb: n, mis: n, date: op.date, reprise: true, formats: S.map((x) => ({ format: x.format, nb: x.nb, L: x.L })), restants: rest, tires: { ...rest }, formatsL: Object.fromEntries(S.map((x) => [x.format, x.L])) };
            S.forEach((x) => btTasAjouter(t, x.format, receptionStadeLigne(db, x.etat), receptionLignePlace(x, op), x.nb, btRangTas(btRangementDe(x)))); /* 0.148.0-alpha.1 : emplacement et rangement de chaque ligne */ btCaler(t, op.lotId); setStade(op, op.lotId, btStadeLot(t, btRangs(db))); }
        } else if (num(op.nbBouteilles) > 0) { R.tir[op.lotId] = { lotId: op.lotId, nb: num(op.nbBouteilles), mis: num(op.nbBouteilles), date: op.date, reprise: true }; btTasAjouter(R.tir[op.lotId], '', (R.lots[op.lotId] || {}).stade || '', btPlaceChamp(op.placeId) || '', num(op.nbBouteilles)); }
        // 0.103.0-alpha.1 : remise en cercle — les bouteilles (sur lattes, sur pointes, dégorgées) quittent leurs lots ; le nouveau lot en hérite (lignée, composition, intrants)
        const remR = estRemise(op) ? remiseSources(op) : []; const remParts = [];
        remR.forEach((s) => {
          if (s.kind === 'fini') { const nb = Math.max(0, num(s.nb)); R.finisRemis[s.finiId] = (R.finisRemis[s.finiId] || 0) + nb; const v = nb * (num(s.L) || 0.75);
            if (s.lotId) { touch(op, s.lotId); (R.liesApports[op.lotId] = R.liesApports[op.lotId] || []).push({ opId: op.id, date: op.date, lotId: s.lotId, volL: v }); remParts.push({ lotId: s.lotId, vol: v }); }
            flow(op, 'remise', -v, { lotId: s.lotId || '', nb, finiId: s.finiId, remise: true }); return; }
          const t = R.tir[s.lotId]; touch(op, s.lotId); if (!t) { warn(op, 'Remise en cercle : lot de flacons introuvable à cette date.'); return; }
          const fm = tirFormatDe(t, s.format); const Lb = tirFormatL(t, fm, s.L, R.tirVol[s.lotId]); const n = Math.max(0, Math.round(num(s.nb)));
          if (n > t.nb) warn(op, `Remise en cercle de ${fmt(n)} flacons pour ${fmt(t.nb)} en stock.`);
          const nn = Math.min(n, t.nb); t.nb -= nn; t.remis = (t.remis || 0) + nn; if (t.restants && fm) t.restants[fm] = Math.max(0, num(t.restants[fm]) - nn);
          btSortir(s, t, nn, 'peu', fm ? { format: fm } : {}); if (t.nb > 0 && btTas(t).length) setStade(op, s.lotId, btStadeLot(t, btR));
          (R.liesApports[op.lotId] = R.liesApports[op.lotId] || []).push({ opId: op.id, date: op.date, lotId: s.lotId, volL: nn * Lb }); // lignée : lots parents du lot créé (db.lots, lue par toutes les versions)
          // 0.204.0-alpha.1 : ligne remise en service (avalée par le commentaire précédent) — le vin remis en cuve garde les intrants de ses flacons
          remParts.push({ lotId: s.lotId, vol: nn * Lb });
          flow(op, 'remise', -nn * Lb, { lotId: s.lotId, nb: nn, format: fm || '', remise: true });
        });
        // 0.204.0-alpha.1 : catégorie du vin reçu, choisie à la saisie (muté, pétillant, désalcoolisé…) — 16lb
        const catIn = catSaisie(R, op); if (Object.keys(catIn).length && !(num(op.volL) > 0 && op.contenantId)) R.conc[op.lotId] = { ...(R.conc[op.lotId] || {}), ...catIn };
        const liesR = !!(op.lie && op.lie.pour === 'lies'); // 0.102.0-alpha.1 : lies et bourbes récupérées dans une cuve à lies (lignée, composition, revendication la plus basse)
        if (num(op.volL) > 0 && op.contenantId) { addPortion(op, op.lotId, op.contenantId, num(op.volL), op.portionId, { ...(remParts.length ? catSansBulles(concDe(remParts)) : {}), ...catIn }); flow(op, 'entree', num(op.volL), { lotId: op.lotId, reprise: true, ...(liesR ? { lies: true } : {}), ...(remR.length ? { remise: true } : {}) }); checkCap(op, op.contenantId); }
        if (liesR) L0(op.lie.sources).forEach((s) => { if (!s.lotId || !(num(s.volL) > 0)) return; const EC = liesEclat(s.lotId, num(s.volL)); if (s.lotId !== op.lotId) EC.forEach((a) => (R.liesApports[op.lotId] = R.liesApports[op.lotId] || []).push({ opId: op.id, date: op.date, lotId: a.lotId, volL: a.volL })); if (s.lotId !== op.lotId) lienAjout(op.lotId, [s.lotId], 'lies'); touch(op, s.lotId);
          const q0 = (R.lots[op.lotId] || {}).qualif; const q1 = (R.lots[s.lotId] || {}).qualif; if (R.lots[op.lotId] && q1 && (!q0 || rang(q1) < rang(q0))) R.lots[op.lotId].qualif = q1; });
        break;
      }
      default: break;
    }
    } catch (e) { warn(op, `Opération illisible, ignorée en partie au rejeu (${String((e && e.message) || e).slice(0, 120)}) : à corriger ou supprimer.`); (R.illisibles = R.illisibles || []).push(op.id); }
    if (evAvant) evenementsOp(R, op, evAvant);
    // 0.189.0-alpha.1 : état relevé après chaque opération (comptes par produit et par site, 25f-registres-exiges.js) ; jamais avec un état gardé par getR
    if (opts && opts.apresOp) opts.apresOp(op, R);
  }
  const pa = Object.values(R.portions);
  R.lotVol = {}; pa.forEach((p) => { R.lotVol[p.lotId] = (R.lotVol[p.lotId] || 0) + p.vol; });
  R.contLiq = {}; Object.values(R.preps).forEach((p) => { if (p && p.contenantId && p.remaining > LIQ_RESTE_MIN_L) R.contLiq[p.contenantId] = { prepId: p.id, code: p.code, ptype: p.ptype, vol: p.remaining, titreGL: p.titreGL || null, qualif: p.qualif }; }); // 0.109.0-alpha.1 : liqueurs stockées en cuve
  (db.contenants || []).forEach((c) => { if (!c) return; const t = sum(pa.filter((p) => p.contenantId === c.id), (p) => p.vol); R.contVol[c.id] = t; if (num(c.volMax) > 0 && t + ((R.contLiq[c.id] || {}).vol || 0) > num(c.volMax) + 0.5) R.capOver[c.id] = true; });
  R.totalVol = sum(pa, (p) => p.vol);
  R_FINIS.add(R); // rejeu terminé : R ne change plus (index des contenants, contParts)
  return R;
}

const _rc = new WeakMap(); const GETR_DATES_MAX = 24;
function getR(db, upTo) {
  let m = _rc.get(db); if (!m) { m = new Map(); _rc.set(db, m); }
  const k = upTo || '*'; if (m.has(k)) { const r = m.get(k); if (k !== '*') { m.delete(k); m.set(k, r); } return r; }
  // 0.85.0-alpha.1 (audit de stabilité) : au plus GETR_DATES_MAX états datés par base (les plus anciens consultés retirés) — un champ de
  // date parcouru jour par jour gardait un rejeu complet par date jusqu'à la modification suivante ; l'état complet ('*') reste toujours
  if (k !== '*') { const ds = [...m.keys()].filter((x) => x !== '*'); if (ds.length >= GETR_DATES_MAX) m.delete(ds[0]); }
  m.set(k, replay(db, upTo, upTo || !hygEvenementsUtiles(db) ? undefined : { evenements: true })); return m.get(k); // état complet : avec les événements des contenants si les plans d'hygiène sont suivis (0.26.0-alpha.1)
}

/* ---------- 0.58.0-alpha.2 : ordre des opérations d'une même journée, état juste avant une opération ---------- */
// le rejeu trie par date puis par seq (byDate, inchangé : les versions antérieures trient de même) ; une opération saisie avec son heure
// reçoit un seq placé entre ses voisines du jour classées par heure (seq fractionnaire, comme le « seq − 0,5 » des recalages)
const OP_HEURE_RE = /^([01]\d|2[0-3]):[0-5]\d/;
const opHeure = (o) => (o && OP_HEURE_RE.test(String(o.heure || '')) ? String(o.heure).slice(0, 5) : '');
// seq que recevra l'opération spec (old : version enregistrée, sauf : identifiants écartés du jour)
function opSeqPour(db, spec, old, sauf) {
  const nouveau = () => num(db.meta && db.meta.opSeq) + 1; const h = opHeure(spec); const garde = old && hasNum(old.seq) ? num(old.seq) : null;
  if (old && spec.date === old.date && h === opHeure(old) && garde !== null) return garde; // heure et jour inchangés : place gardée
  if (!h) return garde !== null ? garde : nouveau();
  const ex = new Set([...(sauf || []), old && old.id].filter(Boolean));
  const J = (db.ops || []).filter((o) => o && o.date === spec.date && !ex.has(o.id)).sort((a, b) => num(a.seq) - num(b.seq));
  const i = J.findIndex((o) => opHeure(o) && opHeure(o) > h);
  if (i < 0) { if (garde !== null && spec.date === (old && old.date) && (!J.length || garde > num(J[J.length - 1].seq))) return garde; return garde !== null && J.length ? num(J[J.length - 1].seq) + 0.5 : garde !== null ? garde : nouveau(); }
  const suiv = num(J[i].seq); const prec = i > 0 ? num(J[i - 1].seq) : null;
  if (garde !== null && spec.date === (old && old.date) && garde < suiv && (prec === null || garde > prec)) return garde;
  return prec === null ? suiv - 0.5 : (prec + suiv) / 2;
}
// seq juste avant seq dans la journée (recalage tracé enregistré avant son opération)
function opSeqAvant(db, date, seq, sauf) {
  const ex = new Set((sauf || []).filter(Boolean)); let m = null;
  (db.ops || []).forEach((o) => { if (o && o.date === date && !ex.has(o.id) && num(o.seq) < seq && (m === null || num(o.seq) > m)) m = num(o.seq); });
  return m === null ? seq - 0.5 : (m + seq) / 2;
}
// état juste avant une opération : rejoué jusqu'à sa date, sans les opérations du même jour placées après elle (seq ≥ o.seq) ni celles
// d'exclure (l'opération corrigée, son recalage) ; o.seq absent : après toutes celles du jour (comme avant)
function replayAvant(db, o, exclure) {
  const ex = new Set((exclure || []).filter(Boolean)); const seq = o && hasNum(o.seq) ? num(o.seq) : Infinity;
  return replay({ ...db, ops: (db.ops || []).filter((x) => x && !ex.has(x.id) && !(x.date === o.date && num(x.seq) >= seq)) }, o.date);
}

/* ---------- arrivages / DDM ---------- */
const arrivalRest = (R, a) => num(a.qty) + ((R.arrRegul || {})[a.id] || 0) - (R.arrUsed[a.id] || 0); // régularisations comprises (0.36.0-alpha.1)
function dluoState(dluo, ref) {
  if (!dluo) return { k: 'none', label: 'Sans DDM', cls: '' };
  const d = daysBetween(ref || todayISO(), dluo);
  if (d < 0) return { k: 'expire', label: `Périmé depuis ${-d} j`, cls: 'chip-bad' };
  if (d <= 30) return { k: 'bientot', label: `DDM dans ${d} j`, cls: 'chip-warn' };
  return { k: 'ok', label: `DDM ${fmtDate(dluo)}`, cls: 'chip-ok' };
}

/* ---------- généalogie ---------- */
const lotById = (db, id) => db.lots.find((l) => l.id === id);
const parentsOf = (db, id) => { const l = lotById(db, id); return l ? (l.parentIds || []) : []; };
const childrenOf = (db, id) => db.lots.filter((l) => (l.parentIds || []).includes(id));
const finisOf = (db, id) => (db.lotsFinis || []).filter((f) => f.sourceLotId === id);
// 0.88.0-alpha.1 (audit M-M1, M-M6) : liens qui ne sont pas des sources du lot — vin d'une liqueur ou d'un levain (lot où le vin a été prélevé
// → lots et lots finis qui ont reçu la préparation) et vin d'ouillage (lot du vin d'ouillage → lot du fût) ; rejoués, jamais gardés
// (composition inchangée : un pas en amont, un pas en aval, règlement (CE) n° 178/2002, article 18)
const _liensLots = new WeakMap();
function liensLots(db) {
  if (!db || !Array.isArray(db.ops) || !Array.isArray(db.lots)) return { amont: {}, aval: {} };
  const R = getR(db); let x = _liensLots.get(R); if (x) return x;
  const amont = {}; const aval = {};
  Object.keys(R.liensAmont || {}).forEach((cible) => R.liensAmont[cible].forEach((via, src) => { (amont[cible] = amont[cible] || []).push({ id: src, via }); (aval[src] = aval[src] || []).push({ id: cible, via }); }));
  x = { amont, aval }; _liensLots.set(R, x); return x;
}
const lienAmontDe = (db, id) => (liensLots(db).amont[id] || []).map((x) => x.id);
const lienAvalDe = (db, id) => (liensLots(db).aval[id] || []).map((x) => x.id);
function ancestors(db, id, seen = new Set()) { [...parentsOf(db, id), ...lienAmontDe(db, id)].forEach((p) => { if (!seen.has(p) && p !== id) { seen.add(p); ancestors(db, p, seen); } }); return seen; }
function descendants(db, id, seen = new Set()) { [...childrenOf(db, id).map((c) => c.id), ...lienAvalDe(db, id).filter((x) => lotById(db, x))].forEach((c) => { if (!seen.has(c) && c !== id) { seen.add(c); descendants(db, c, seen); } }); return seen; }
// lots finis en aval d'un lot : dégorgés ou mis de ce lot, et ceux qui ont reçu une liqueur faite avec son vin
const finisAval = (db, id) => { const ids = new Set(finisOf(db, id).map((f) => f.id)); lienAvalDe(db, id).forEach((x) => ids.add(x)); return (db.lotsFinis || []).filter((f) => f && ids.has(f.id)); };
// lots d'origine d'un lot fini : lot de tirage (ou de mise) et lots du vin des liqueurs reçues
const finiAmont = (db, f) => uniq([f && f.sourceLotId, ...lienAmontDe(db, f && f.id)].filter(Boolean));

/* ---------- composition calculée (cépages, millésimes, revendications, crus, apporteurs, échelle) ---------- */
const COMP_KEYS = ['cepages', 'millesimes', 'fractions', 'qualifs', 'crus', 'apporteurs', 'echelles', 'parcelles'];
const emptyComp = () => ({ cepages: {}, millesimes: {}, fractions: {}, qualifs: {}, crus: {}, apporteurs: {}, echelles: {}, parcelles: {} });
const norm1 = (o) => { const t = sum(Object.values(o)); const r = {}; if (t > 0) Object.keys(o).forEach((k) => { r[k] = o[k] / t; }); return r; };
function mixComp(parts) { // parts : [{ comp, w }] → composition pondérée (au prorata des volumes)
  const acc = emptyComp(); const tot = sum(parts, (p) => p.w);
  const cpl = {}; // 0.71.0-alpha.1 : part issue de vignes complantées, au prorata des volumes (jamais ramenée à 1)
  parts.forEach((p) => { const w = tot > 0 ? num(p.w) / tot : 0; COMP_KEYS.forEach((k) => Object.keys(p.comp[k] || {}).forEach((x) => { acc[k][x] = (acc[k][x] || 0) + p.comp[k][x] * w; })); Object.keys(p.comp.complantation || {}).forEach((x) => { cpl[x] = (cpl[x] || 0) + num(p.comp.complantation[x]) * w; }); });
  COMP_KEYS.forEach((k) => { acc[k] = norm1(acc[k]); });
  if (Object.keys(cpl).some((x) => cpl[x] > 0)) acc.complantation = cpl;
  return acc;
}
// 0.63.0-alpha.1 : répartition cépage × fraction d'un lot (« cépage|fraction » → part), pour distinguer la cuvée des tailles d'un même cépage :
// lots mélangés au prorata de leurs sources ; moûts reçus d'après lot.origine.cepFrac ; sinon cépages × fractions du lot (un seul rôle)
function compCepFrac(db, R, lotId, memo) {
  memo = memo || (R._cf = R._cf || {}); if (memo[lotId]) return memo[lotId];
  const lot = R.lots[lotId]; if (!lot) return {}; memo[lotId] = {}; let res = {};
  const srcs = compSources(R, lot); if (srcs.length) { const tot = sum(srcs, (x) => num(x.volL)) || 1; srcs.forEach((x) => { const m = compCepFrac(db, R, x.lotId, memo); Object.keys(m).forEach((k) => { res[k] = (res[k] || 0) + m[k] * (num(x.volL) / tot); }); }); }
  else if (lot.origine && lot.origine.cepFrac && sum(Object.values(lot.origine.cepFrac)) > 0) res = norm1(lot.origine.cepFrac);
  else { const c = composition(db, R, lotId); Object.keys(c.cepages || {}).forEach((cp) => Object.keys(c.fractions || {}).forEach((f) => { res[`${cp}|${f}`] = num(c.cepages[cp]) * num(c.fractions[f]); })); }
  memo[lotId] = res; return res;
}
// Échelle d'un lot = rang le plus bas des crus connus ; « partiel » si une part de l'origine n'est pas renseignée.
function echelleInfo(comp) {
  const e = (comp && comp.echelles) || {}; const inconnu = e.inconnu || 0;
  const id = minEchelle(Object.keys(e).filter((k) => eDef(k) && e[k] > 0.0005));
  return { id, inconnu, partiel: !!id && inconnu > 0.0005 };
}
function composition(db, R, lotId, memo) {
  memo = memo || (R._cm = R._cm || {});
  if (memo[lotId]) return memo[lotId];
  const lot = R.lots[lotId];
  if (!lot) return emptyComp();
  memo[lotId] = emptyComp(); // garde anti-cycle
  const unk = (r) => { r.crus = { '?': 1 }; r.apporteurs = { '?': 1 }; r.echelles = { inconnu: 1 }; return r; };
  let res;
  const srcs = compSources(R, lot); // 0.88.0-alpha.1 (audit M-M2) : volumes réellement prélevés quand le rejeu les connaît
  const lies = ((R.liesApports || {})[lotId] || []).filter((x) => x.lotId !== lotId && x.volL > 0); // 0.102.0-alpha.1 : lot de lies = mélange des lots dont viennent les lies
  if (lies.length && !srcs.length) {
    res = mixComp(lies.map((x) => ({ comp: composition(db, R, x.lotId, memo), w: x.volL })));
  } else if (srcs.length) {
    res = mixComp(srcs.map((s) => ({ comp: composition(db, R, s.lotId, memo), w: num(s.volL) })));
  } else if (lot.type === 'fraction' && (lot.parentIds || []).length && lot.apports == null) {
    res = { ...composition(db, R, lot.parentIds[0], memo) };
  } else if (lot.apports && lot.apports.length) {
    const ce = {}, cr = {}, ap = {}, ec = {}; const add = (m, k, v) => { m[k] = (m[k] || 0) + v; };
    // 0.71.0-alpha.1 : pesée en complantation → kilos à parts égales entre ses cépages, part complantée gardée à part (comp.complantation)
    const cpl = {}; let kgT = 0;
    lot.apports.forEach((a) => { const kg = num(a.kg); kgT += kg; const src = apportSource(R, a); const rep = apportRepartition(src, kg); Object.keys(rep).forEach((c) => { add(ce, c, rep[c]); if (apportComplante(src)) add(cpl, c, rep[c]); }); add(cr, a.cruId || '?', kg); add(ap, a.apporteurId || '?', kg); add(ec, cruEchelle(db, a.cruId) || 'inconnu', kg); });
    res = { cepages: norm1(ce), millesimes: { [lot.millesime || 'NV']: 1 }, qualifs: { [lot.qualif]: 1 }, crus: norm1(cr), apporteurs: norm1(ap), echelles: norm1(ec) };
    if (kgT > 0 && Object.keys(cpl).length) { res.complantation = {}; Object.keys(cpl).forEach((c) => { res.complantation[c] = cpl[c] / kgT; }); }
  } else if (lot.origine && (sum(Object.values(lot.origine.cepages || {})) > 0 || sum(Object.values(lot.origine.crus || {})) > 0 || lot.origine.echelle)) {
    const o = lot.origine; const w = (m) => (sum(Object.values(m || {})) > 0 ? norm1(m) : null);
    const cr = w(o.crus); const ap = w(o.apporteurs); let ec = {};
    if (cr) Object.keys(cr).forEach((k) => { const e = cruEchelle(db, k) || 'inconnu'; ec[e] = (ec[e] || 0) + cr[k]; });
    else ec = o.echelle && eDef(o.echelle) ? { [o.echelle]: 1 } : { inconnu: 1 };
    res = { cepages: w(o.cepages) || {}, millesimes: w(o.millesimes) || { [lot.millesime || 'NV']: 1 }, qualifs: w(o.qualifs) || { [lot.qualif]: 1 }, crus: cr || { '?': 1 }, apporteurs: ap || { '?': 1 }, echelles: ec };
  } else {
    res = unk({ cepages: {}, millesimes: { [lot.millesime || 'NV']: 1 }, qualifs: { [lot.qualif]: 1 }, crus: {}, apporteurs: {}, echelles: {} });
  }
  // fraction de moût (cuvée, taille, rebêche…) : portée par le lot d'origine, puis mélangée au prorata des volumes dans les assemblages
  if (!(lot.sources && lot.sources.length) && !lies.length) res = { ...res, fractions: lot.origine && sum(Object.values(lot.origine.fractions || {})) > 0 ? norm1(lot.origine.fractions) : { [lot.fractionId || '?']: 1 } };
  // parcelle d'origine : portée par les apports pressés (au prorata des kg) ou par les moûts reçus, héritée par les fractions
  if (!res.parcelles) {
    if (lot.apports && lot.apports.length) { const pa = {}; lot.apports.forEach((a) => { pa[a.parcelleId || '?'] = (pa[a.parcelleId || '?'] || 0) + num(a.kg); }); res = { ...res, parcelles: norm1(pa) }; }
    else res = { ...res, parcelles: lot.origine && sum(Object.values(lot.origine.parcelles || {})) > 0 ? norm1(lot.origine.parcelles) : { '?': 1 } };
  }
  // 0.88.0-alpha.1 (audit M-M6) : vin d'ouillage entré dans le lot, au prorata des volumes, ouillage après ouillage
  ((R.ouillages || {})[lotId] || []).forEach((o) => { if (o.lotId !== lotId && o.volL > 0) res = { ...mixComp([{ comp: res, w: Math.max(0, num(o.avantL)) }, { comp: composition(db, R, o.lotId, memo), w: o.volL }]) }; });
  memo[lotId] = res; return res;
}
// sources d'un lot (assemblage, tirage) : volumes réellement prélevés au rejeu, sinon volumes saisis
function compSources(R, lot) {
  const J = lot && lot.opId && R && R.liesJus ? R.liesJus[lot.opId] : null; if (J && J.length) { const m = {}; J.forEach((x) => { m[x.lotId] = (m[x.lotId] || 0) + x.volL; }); return Object.keys(m).filter((k) => m[k] > 1e-9).map((k) => ({ lotId: k, volL: m[k] })); } // 0.170.0-alpha.1 : jus d'un lot de lies = lots dont venaient ces lies
  const P = lot && lot.opId && R && R.prises ? R.prises[lot.opId] : null;
  if (P && P.length && lot.sources && lot.sources.length) { const m = {}; P.forEach((x) => { m[x.lotId] = (m[x.lotId] || 0) + x.vol; }); const out = Object.keys(m).filter((k) => m[k] > 1e-9).map((k) => ({ lotId: k, volL: m[k] })); if (out.length) return out; }
  return (lot && lot.sources) || [];
}
const lotEchelle = (db, R, lotId) => echelleInfo(composition(db, R, lotId));
// contenu d'un contenant = mélange (au prorata des volumes) de toutes les portions qu'il contient
// 0.38.0-alpha.3 : sur un état terminé (R_FINIS), index des portions par contenant construit une fois (les cartes de cuves appelaient
// ce calcul trois fois par cuve, en parcourant toutes les portions) ; toujours une liste neuve (les appelants la trient sur place)
const _rParCont = new WeakMap();
const contPartsTout = (R, cid) => Object.values(R.portions).filter((p) => p.contenantId === cid);
function contParts(R, cid) {
  let ps;
  if (R && R_FINIS.has(R)) {
    let ix = _rParCont.get(R); if (!ix) { ix = {}; Object.values(R.portions).forEach((p) => { (ix[p.contenantId] || (ix[p.contenantId] = [])).push(p); }); _rParCont.set(R, ix); }
    ps = ix[cid] || [];
  } else ps = contPartsTout(R, cid);
  return ps.map((p) => ({ lotId: p.lotId, vol: p.vol, portionId: p.id, since: p.since }));
}
function contentComp(db, R, cid) { const ps = contParts(R, cid); return ps.length ? mixComp(ps.map((p) => ({ comp: composition(db, R, p.lotId), w: p.vol }))) : null; }

/* ---------- état à une date : photo de stocks ---------- */
// 0.58.0-alpha.2 : Rd = état déjà rejoué à cette date (getR, interface) ; sinon rejoué ici
function snapshotAt(db, date, opts, Rd) {
  const R = Rd || replay(db, date, opts);
  return {
    date, creeLe: todayISO(),
    portions: Object.values(R.portions).map((p) => ({ lotId: p.lotId, code: (R.lots[p.lotId] || {}).code, designation: (R.lots[p.lotId] || {}).designation, qualif: (R.lots[p.lotId] || {}).qualif, contenantId: p.contenantId, contenant: (db.contenants.find((c) => c.id === p.contenantId) || {}).nom, volL: r2(p.vol) })),
    bouteilles: Object.values(R.tir).filter((t) => t.nb > 0).map((t) => ({ lotId: t.lotId, code: (R.lots[t.lotId] || {}).code, nb: t.nb })),
    intrants: db.arrivages.filter((a) => a.date <= date).map((a) => { const p = db.produits.find((x) => x.id === a.produitId) || {}; return { arrivageId: a.id, produit: p.nom, unite: p.unite, numLot: a.numLot, dluo: a.dluo, restant: r2(arrivalRest(R, a)) }; }).filter((x) => x.restant > 0),
    preparations: Object.values(R.preps).filter((p) => p.remaining > 0.005).map((p) => ({ prepId: p.id, code: p.code, type: p.ptype, qualif: p.qualif, restantL: r2(p.remaining) })),
    totalL: r2(R.totalVol),
    totalBouteilles: sum(Object.values(R.tir), (t) => t.nb),
  };
}

/* ---------- dépendances avant suppression d'une opération ---------- */
function opCreates(op) {
  const c = { lots: [], portions: [], preps: [], finis: [], apports: [] }; const L0 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []);
  if (op.type === 'pressurage') { c.lots.push(op.parentLotId, ...L0(op.fractions).map((f) => f.lotId)); c.portions.push(...L0(op.fractions).map((f) => f.portionId)); }
  if (['debourbage', 'soutirage', 'transfert', 'assemblage'].includes(op.type)) c.portions.push(op.outPortionId);
  if (op.type === 'assemblage' || op.type === 'tirage' || (op.type === 'reprise' && !op.lotPartage)) c.lots.push(op.lotId); // 0.73.0-alpha.1 : lot réparti créé par la première
  if (op.type === 'reprise' && op.portionId) c.portions.push(op.portionId);
  if (op.type === 'entree_mout') { L0(op.lots).forEach((l) => { c.lots.push(l.lotId); c.portions.push(l.portionId); }); if (op.lotId) c.lots.push(op.lotId); }
  if (op.type === 'preparation') c.preps.push(op.prepId);
  if (op.type === 'degorgement' || ((op.type === 'tirage' || op.type === 'reprise') && op.lotFiniId)) c.finis.push(op.lotFiniId); // 0.50.0-alpha.2 : lot fini d'une mise en bouteille ; 0.105.0-alpha.1 : d'une réception de flacons
  if (op.type === 'apport') c.apports.push(op.id);
  return c;
}
function opRefs(op) {
  const r = { lots: [], portions: [], preps: [], apports: [] }; const L0 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []);
  const P = (x) => x && r.portions.push(x);
  ['portionId', 'sourcePortionId'].forEach((k) => P(op[k]));
  L0(op.sources).forEach((s) => P(s.portionId));
  L0(op.prepUses).forEach((u) => r.preps.push(u.prepId));
  L0(op.charges).forEach((c) => r.apports.push(c.apportId));
  if (op.sourceLotId) r.lots.push(op.sourceLotId);
  if (op.type === 'etape' || op.type === 'declassement') r.lots.push(op.lotId);
  if (op.type === 'alimentation' && op.prepId) r.preps.push(op.prepId); // suivi d'un levain (0.42.0-alpha.1)
  if (op.remise) L0(op.remise.sources).forEach((x) => { if (x.lotId) r.lots.push(x.lotId); }); // 0.103.0-alpha.1 : lots de bouteilles remis en cercle
  return r;
}
// 0.58.0-alpha.2 : Rf = état rejoué de la base telle qu'elle est (facultatif : une liste de marcs n'en rejoue qu'un) ; un jaugeage de recalage
// créé par une opération (op.recalageId : mutage, écoulage, pressurage des marcs) dépend de cette opération (jamais supprimé seul)
function dependentsOf(db, op, Rf) {
  const made = opCreates(op); const out = [];
  const lotsMade = new Set(made.lots), portMade = new Set(made.portions), prepMade = new Set(made.preps), appMade = new Set(made.apports);
  // 0.38.0-alpha.3 : volume versé dans une portion qui existait déjà (même lot, même cuve) : les opérations suivantes sur cette portion en dépendent
  let fus = new Set(); try { const R1 = Rf && Rf.fusions ? Rf : replay(db); // rejeu direct (la base peut avoir changé depuis le dernier getR)
     fus = new Set(((R1 && R1.fusions) || {})[op.id] || []); } catch (e) { /* rejeu impossible : dépendances directes seules */ }
  const apres = (o) => o.date > op.date || (o.date === op.date && (o.seq || 0) > (op.seq || 0));
  (db.ops || []).forEach((o) => {
    if (!o || o.id === op.id) return;
    if (o.recalageId && o.recalageId === op.id) { out.push(o); return; }
    const r = opRefs(o);
    if (r.portions.some((p) => portMade.has(p) || (fus.has(p) && apres(o))) || r.preps.some((p) => prepMade.has(p)) || r.apports.some((p) => appMade.has(p)) || r.lots.some((l) => lotsMade.has(l))) out.push(o);
  });
  (db.lots || []).forEach((l) => { if (l && !lotsMade.has(l.id) && (l.parentIds || []).some((p) => lotsMade.has(p))) { const lo = db.ops.find((o) => o.id === l.opId); if (lo && lo.id !== op.id && !out.includes(lo)) out.push(lo); } });
  (db.lotsFinis || []).forEach((f) => { if (f && lotsMade.has(f.sourceLotId)) { const lo = db.ops.find((o) => o.id === f.opId); if (lo && lo.id !== op.id && !out.includes(lo)) out.push(lo); } });
  return out;
}
