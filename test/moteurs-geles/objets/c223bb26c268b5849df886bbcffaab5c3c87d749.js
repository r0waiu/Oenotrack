/* ============ OPÉRATIONS LIÉES ET MOUVEMENTS MULTIPLES (0.102.0-alpha.1 — lot 4 de l'audit des opérations, constats OP25, OP26,
   OP30, OP33 ; choix validés le 12/12/2026 : « remplir chaque contenant », « réunir comme un versement », « un lot par cuve à lies » ;
   décisions du 10/12/2026 : destination facultative de la filtration, de la centrifugation et du froid ; lies et bourbes récupérables
   en option) ============
   Rien de nouveau dans le rejeu des volumes : tout se ramène à des opérations que toutes les versions rejouent déjà.
   1. OPÉRATIONS LIÉES — créées, corrigées et retirées avec leur opération d'origine (comme les mélanges automatiques de 0.64) ; elles
      portent op.lie = { origineId, origineType, pour, rang, nb } et ne se modifient ni ne se suppriment seules :
      – « destination » : filtration, centrifugation ou passage au froid avec op.envoi = { destId, volL? } → un transfert du vin traité
        vers le contenant choisi (volL absent = tout le contenu) ;
      – « repartition » : assemblage avec op.repartition = [{ destId, volL }] → un transfert par autre cuve, depuis la cuve d'assemblage
        (le reste y demeure) ;
      – « lies » : perte d'un soutirage, d'un débourbage, d'un transfert, d'une filtration ou d'un assemblage avec pertes[i].recupId =
        contenant → une entrée (type reprise, sous-type lies_recup) dans ce contenant. Un seul lot de lies par cuve à lies : cuve vide =
        nouveau lot (type « lies », code LIaa-nn) ; cuve qui contient déjà des lies = même lot (lot réparti de 0.73 : lotPartage).
        La perte reste une perte pour le lot d'origine ; à l'échelle de la cave le volume ne sort pas (flux marqués recup / lies).
      Une version antérieure voit un transfert ou une entrée de stock ordinaires (mêmes volumes) et garde les champs.
   2. MOUVEMENTS MULTIPLES — transfert, soutirage, débourbage (mise en fût, ouillage, relogement) : un seul formulaire, plusieurs
      mouvements (une source → plusieurs destinations, plusieurs sources → une destination, en série). État du formulaire, jamais gardé
      dans la base : f.mouvs = [{ cle, lie: 'source' | 'dest' | '', portionId, destId, volL, pertes { rang: volume }, pertesL?, lignesL?,
      editId?, prevId? }] (lie « source » : même source que le premier mouvement ; « dest » : même destination). À l'enregistrement :
      une opération par mouvement, réunies par op.groupe (action `mouv:<id du catalogue>`), tout ou rien, dans l'ordre des lignes. La
      réunion au versement (0.70) n'est proposée qu'une fois par cuve de destination, après le dernier mouvement qui y verse. */

const LIE_POURS = ['destination', 'repartition', 'lies', 'repli' /* 0.176.0-alpha.1 : déclassement du sous-lot d'un repli sur une cuve */];
const LIE_ENVOI_TYPES = ['filtration', 'froid'];
const LIE_LIES_TYPES = ['debourbage', 'soutirage', 'transfert', 'filtration', 'assemblage'];
const LIE_REPARTITION_MAX = 30;
const LIE_TOLERANCE_L = 0.5;
const LIES_SOUS_TYPE = 'lies_recup';
const LIES_LOT_TYPE = 'lies';

const lieEst = (op) => !!(op && op.lie && typeof op.lie === 'object' && op.lie.origineId);
const liesDe = (db, origineId) => (origineId ? (db.ops || []).filter((o) => o && lieEst(o) && o.lie.origineId === origineId).sort(byDate) : []);
const lieOrigine = (db, op) => (lieEst(op) ? (db.ops || []).find((o) => o && o.id === op.lie.origineId) || null : null);
const lotEstLies = (l) => !!l && l.type === LIES_LOT_TYPE;
const lieContNom = (db, cid) => ((db.contenants || []).find((c) => c && c.id === cid) || {}).nom || 'Contenant';
const lieTexte = (db, op) => { const o = lieOrigine(db, op); return o ? `${opNom(o)} du ${fmtDate(o.date)}` : ''; };

// demandes normalisées (champs de l'opération d'origine)
function lieEnvoiNorm(e) {
  if (!e || typeof e !== 'object' || !e.destId) return null;
  const out = { destId: String(e.destId) }; if (hasNum(e.volL) && num(e.volL) > 0) out.volL = r2(num(e.volL)); return out;
}
function lieRepartitionNorm(L) {
  return (Array.isArray(L) ? L : []).filter((x) => x && typeof x === 'object' && x.destId && num(x.volL) > 0).map((x) => ({ destId: String(x.destId), volL: r2(num(x.volL)) }));
}
// ce que l'opération demande : { lies [{ i, typeId, volL, cid }], envoi, repartition, n }
function liesDemandes(op) {
  const out = { lies: [], envoi: null, repartition: [], n: 0 }; if (!op || lieEst(op) || op.cuveAuto) return out;
  // 0.170.0-alpha.1 : bourbes d'un marc (carnet de pressoir) et dépôt d'un dégorgement aussi (liesDepots, 16jzl)
  liesDepots(op).forEach((d) => { if (d.recupId) out.lies.push({ i: d.i, typeId: d.typeId, volL: d.volL, cid: d.recupId, ...(d.recupChoix ? { choix: d.recupChoix } : {}), champ: `${d.champ}.recupId` }); });
  if (LIE_ENVOI_TYPES.includes(op.type)) out.envoi = lieEnvoiNorm(op.envoi);
  if (op.type === 'assemblage' && !op.mixtion && !['lot_cuve', 'ecoulage', 'pressurage_marcs', REPLI_SOUS_TYPE].includes(op.sousType || '')) out.repartition = lieRepartitionNorm(op.repartition);
  out.repli = estRepliCuve(op);
  out.n = out.lies.length + (out.envoi ? 1 : 0) + out.repartition.length + (out.repli ? 1 : 0); return out;
}
// contrôles qui ne dépendent pas de l'état de la cave → { msg, champ } ou null
function liesControle(db, op) {
  const C = (id) => (db.contenants || []).some((c) => c && c.id === id); const D = liesDemandes(op); { const c = distControle(db, op); if (c) return c; }
  for (const d of D.lies) { if (!C(d.cid)) return { msg: 'Contenant de récupération des lies introuvable.', champ: d.champ }; if (op.destId && d.cid === op.destId) return { msg: 'Les lies ne se récupèrent pas dans le contenant de destination du vin.', champ: d.champ }; }
  if (D.envoi && !C(D.envoi.destId)) return { msg: 'Contenant de destination introuvable.', champ: 'envoi.destId' };
  if (op && op.type === 'assemblage' && Array.isArray(op.repartition) && op.repartition.length) {
    if (op.mixtion) return { msg: 'Une cuve de mixtion ne se répartit pas dans plusieurs cuves.', champ: 'repartition' };
    if (D.repartition.length > LIE_REPARTITION_MAX) return { msg: `Au plus ${LIE_REPARTITION_MAX} autres cuves par assemblage.`, champ: 'repartition' };
    const vus = new Set([op.destId]);
    for (let i = 0; i < D.repartition.length; i += 1) { const x = D.repartition[i]; if (!C(x.destId)) return { msg: 'Cuve de répartition introuvable.', champ: `repartition.${i}.destId` }; if (vus.has(x.destId)) return { msg: 'Cette cuve figure déjà parmi les destinations de l’assemblage.', champ: `repartition.${i}.destId` }; vus.add(x.destId); }
    const tot = sum((Array.isArray(op.sources) ? op.sources : []).filter(Boolean), (s) => Math.max(0, num(s.volL))) - sum((Array.isArray(op.pertes) ? op.pertes : []).filter(Boolean), (x) => Math.max(0, num(x.volL)));
    const rep = sum(D.repartition, (x) => x.volL);
    if (rep > tot + LIE_TOLERANCE_L) return { msg: `Le volume réparti dans les autres cuves (${fmtL(rep)}) dépasse le volume assemblé (${fmtL(Math.max(0, tot))}).`, champ: `repartition.${D.repartition.length - 1}.volL` };
  }
  return null;
}
// code proposé d'un nouveau lot de lies : LIaa-nn (modifiable ensuite par « Changer le code »)
function liesCodeDefaut(db, date, exclure) {
  const ex = new Set(exclure || []); const lotsV = (db.lots || []).filter((l) => l && !ex.has(l.id));
  const pre = `LI${pad(yearOf(date) % 100)}-`; let n = lotsV.filter((l) => String(l.code || '').startsWith(pre)).length + 1; let c = `${pre}${pad(n)}`;
  const deja = (x) => lotsV.some((l) => norm(l.code).trim() === norm(x).trim());
  while (deja(c)) { n += 1; c = `${pre}${pad(n)}`; } return c;
}
// lot de lies devenu sans opération de tête : la reprise suivante devient la première, sinon le lot est retiré
function liesLotOrphelin(db, lotId) {
  if (!lotId) return; const L = (db.ops || []).filter((o) => o && o.type === 'reprise' && o.lotId === lotId && num(o.volL) > 0 && o.contenantId).sort(byDate);
  if (!L.length) { db.lots = (db.lots || []).filter((l) => !(l && l.id === lotId)); return; }
  if (L.some((o) => !o.lotPartage)) return;
  const nv = L[0]; delete nv.lotPartage; L.slice(1).forEach((o) => { o.lotPartage = nv.id; });
  const lo = (db.lots || []).find((l) => l && l.id === lotId); if (lo) lo.opId = nv.id;
}
// origine des lies d'une opération dans un état rejoué : [{ lotId, volL }] (parts au prorata pour un assemblage)
function liesSourcesDe(R, op, vol) {
  const pi = (id) => (R.pinfo || {})[id] || (R.portions || {})[id] || (R.portions || {})[(R.alias || {})[id]] || null;
  if (op.type === 'assemblage') { const S = (Array.isArray(op.sources) ? op.sources : []).map((s) => ({ lotId: (pi(s && s.portionId) || {}).lotId || (s && s.lotId) || '', v: Math.max(0, num(s && s.volL)) })).filter((x) => x.lotId && x.v > 0); const t = sum(S, (x) => x.v);
    const m = {}; S.forEach((x) => { m[x.lotId] = (m[x.lotId] || 0) + (t > 0 ? (vol * x.v) / t : 0); }); return Object.keys(m).map((k) => ({ lotId: k, volL: r2(m[k]) })); }
  if (op.type === 'degorgement') return op.sourceLotId ? [{ lotId: op.sourceLotId, volL: r2(vol) }] : [];
  const p = pi(op.portionId); return p && p.lotId ? [{ lotId: p.lotId, volL: r2(vol) }] : [];
}
/* après l'enregistrement d'une opération : ses opérations liées sont recréées (identifiants gardés), les autres retirées.
   → okr({ lies: [{ pour, id, … }] }) ou fail(msg, { champ }) — la base passée a pu être modifiée (appelant : opSave, sur une copie) */
function liesAppliquer(db, op) {
  if (!op || lieEst(op) || op.cuveAuto) return okr({ lies: [] });
  const anciens = liesDe(db, op.id); const D = liesDemandes(op);
  if (!D.n && !anciens.length) return okr({ lies: [] });
  const c0 = liesControle(db, op); if (c0) return fail(c0.msg, { champ: c0.champ });
  const autosDe = (a) => (typeof cuveAutoDe === 'function' ? cuveAutoDe(db, a.id) : []);
  // appariement des opérations d'avant (même rôle, même contenant ; même rang d'abord)
  const libres = anciens.slice();
  const prendre = (pour, rang, test) => { const C = libres.filter((a) => a.lie.pour === pour && test(a)); const a = C.find((x) => num(x.lie.rang) === rang) || C[0] || null; if (a) libres.splice(libres.indexOf(a), 1); return a; };
  const paires = { lies: D.lies.map((d) => prendre('lies', d.i, (a) => a.contenantId === d.cid)), envoi: D.envoi ? prendre('destination', 0, () => true) : null, repartition: D.repartition.map((x, i) => prendre('repartition', i, (a) => a.destId === x.destId)) };
  // opérations d'avant qui ne servent plus : leurs mélanges automatiques et leurs lots partent avec elles (lot de lies : la suivante devient la première)
  const lotsAvant = new Set(); anciens.forEach((a) => { if (a.type === 'reprise' && !a.lotPartage && a.lotId) lotsAvant.add(a.lotId); });
  libres.forEach((a) => { autosDe(a).forEach((x) => { const m = opCreates(x); db.ops = db.ops.filter((o) => o !== x); db.lots = db.lots.filter((l) => !m.lots.includes(l.id)); }); });
  const autosGardes = new Set(); anciens.filter((a) => !libres.includes(a)).forEach((a) => autosDe(a).forEach((x) => autosGardes.add(x.id)));
  const ancIds = new Set(anciens.map((a) => a.id)); db.ops = db.ops.filter((o) => !ancIds.has(o.id));
  // place dans la journée : après l'opération et ses mélanges automatiques, avant l'opération suivante
  const s0 = Math.max(num(op.seq), ...(typeof cuveAutoDe === 'function' ? cuveAutoDe(db, op.id) : []).map((a) => num(a.seq)));
  const suiv = db.ops.filter((o) => o && o.id !== op.id && !autosGardes.has(o.id) && o.date === op.date && num(o.seq) > s0).map((o) => num(o.seq));
  const s1 = suiv.length ? Math.min(...suiv) : s0 + 1; const seqDe = (k) => s0 + ((s1 - s0) * (k + 1)) / (D.n + 1);
  let k = 0; let sLim = s0; const faits = []; const lotsApres = new Set();
  const etat = () => replay({ ...db, ops: db.ops.filter((o) => o && !autosGardes.has(o.id) && !(o.date === op.date && num(o.seq) > sLim)) }, op.date);
  const commun = (old, pour, rang, nb) => ({ date: op.date, heure: op.heure || op.heureDebut || '', seq: seqDe(k), operateurs: Array.isArray(op.operateurs) ? op.operateurs : [], lie: { origineId: op.id, origineType: op.type, pour, rang, nb }, id: old ? old.id : nid(db, 'op'), av: APP_NUM });
  const poser = (x) => { db.ops.push(x); syncEntities(db, x); sLim = x.seq; k += 1; faits.push(x); };
  // 1. vin traité envoyé dans un autre contenant (filtration, centrifugation, froid) — avant les lies : elles peuvent rester dans la cuve vidée
  if (D.envoi) {
    const old = paires.envoi; const R = etat(); const p = R.portions[op.portionId] || R.portions[(R.alias || {})[op.portionId]] || null;
    if (!p) return fail('Il ne reste pas de vin à envoyer dans le contenant de destination (cuve vidée par les pertes).', { champ: 'envoi.destId' });
    if (p.contenantId === D.envoi.destId) return fail('Le contenant de destination est celui où se trouve déjà le vin.', { champ: 'envoi.destId' });
    if (D.envoi.volL && D.envoi.volL > p.vol + LIE_TOLERANCE_L) return fail(`Volume envoyé supérieur au contenu de la cuve après l’opération (${fmtL(p.vol)}).`, { champ: 'envoi.volL' });
    const x = { ...(old || {}), type: 'transfert', sousType: '', ...commun(old, 'destination', 0, 1), portionId: p.id, volL: r2(D.envoi.volL ? Math.min(D.envoi.volL, p.vol) : p.vol), destId: D.envoi.destId, pertes: [], lignes: [], outPortionId: (old && old.outPortionId) || nid(db, 'por') };
    delete x.groupe; if (op.reunion) x.reunion = op.reunion; else delete x.reunion; poser(x);
  }
  // 2. lies et bourbes récupérées
  for (let j = 0; j < D.lies.length; j += 1) {
    const d = D.lies[j]; const old = paires.lies[j]; const R = etat();
    const P = Object.values(R.portions).filter((p) => p && p.contenantId === d.cid && p.vol > LIE_TOLERANCE_L).sort((a, b) => b.vol - a.vol);
    // les lies peuvent rester dans la cuve soutirée, sous le vin qui n'en est pas encore sorti (soutirage partiel, cuve vidée en plusieurs mouvements)
    const srcP = MOUV_TYPES.includes(op.type) ? (R.portions[op.portionId] || R.portions[(R.alias || {})[op.portionId]] || (R.pinfo || {})[op.portionId] || null) : null; const srcCid = srcP ? srcP.contenantId : ''; const srcLot = srcP ? srcP.lotId : '';
    const vin = P.find((p) => !lotEstLies(R.lots[p.lotId]) && !(d.cid === srcCid && p.lotId === srcLot));
    if (vin) return fail(`${lieContNom(db, d.cid)} contient du vin (lot ${(R.lots[vin.lotId] || {}).code || ''}) à cette date : les lies et les bourbes se récupèrent dans un contenant vide ou qui contient déjà des lies.`, { champ: d.champ });
    const Rav = op.type === 'pressurage' ? R : replayAvant({ ...db, ops: db.ops.filter((o) => !autosGardes.has(o.id)) }, op, []); const src = op.type === 'pressurage' ? liesDeFractions(db, op, d.volL) : liesSourcesDe(Rav, op, d.volL); /* 0.170.0-alpha.1 : les lots d'un marc naissent avec lui */
    const PL = P.filter((p) => lotEstLies(R.lots[p.lotId])); const hote = PL[0] ? (db.lots || []).find((l) => l && l.id === PL[0].lotId) : null; const tete = hote ? db.ops.find((o) => o && o.id === hote.opId && o.type === 'reprise' && !o.lotPartage) : null;
    const x = { ...(old || {}), type: 'reprise', sousType: LIES_SOUS_TYPE, ...commun(old, 'lies', d.i, D.lies.length), contenantId: d.cid, volL: d.volL, portionId: (old && old.portionId) || nid(db, 'por') };
    x.lie.typeId = d.typeId; x.lie.sources = src; delete x.groupe; delete x.nbBouteilles;
    if (hote && tete) { // la cuve contient déjà des lies : même lot
      x.lotId = hote.id; x.lotPartage = tete.id; x.lotSpec = { ...clone(tete.lotSpec || {}), code: hote.code, designation: hote.designation || hote.code };
      if (tete.couleur) x.couleur = tete.couleur; else delete x.couleur; if (tete.stade) x.stade = tete.stade; else delete x.stade;
    } else { // nouveau lot de lies (ou lot dont cette opération reste la première)
      const mien = old && !old.lotPartage && old.lotId && (!hote || hote.id === old.lotId) ? (db.lots || []).find((l) => l && l.id === old.lotId) : null; const lotId = hote ? hote.id : mien ? mien.id : nid(db, 'lot');
      const l0 = src.length ? Rav.lots[src[0].lotId] || {} : {}; const comp = src.length ? composition(db, Rav, src[0].lotId) : emptyComp(); const sans = (m) => Object.fromEntries(Object.entries(m || {}).filter(([q, v]) => q && q !== '?' && v > 0));
      const ref = hote || mien; const partis = [...lotsAvant].filter((id) => !db.ops.some((o) => o && o.type === 'reprise' && o.lotId === id)); /* lots de lies que cette correction retire : leur n° est repris */ const cd = ref ? { code: ref.code, ...(ref.codif ? { codif: ref.codif } : {}) } : liesCodeCodif(db, Rav, op.date, src, d.cid, partis, d.choix); const code = cd.code; // 0.165.0-alpha.1 : règle « Lots de lies »
      x.lotId = lotId; delete x.lotPartage;
      x.lotSpec = { code, designation: ref ? ref.designation || code : `Lies et bourbes — ${lieContNom(db, d.cid)}`, millesime: l0.millesime || String(yearOf(op.date)), type: LIES_LOT_TYPE, qualifId: src.length ? minQualif(src.map((s) => (Rav.lots[s.lotId] || {}).qualif || 'conv')) : 'conv', cepages: sans(comp.cepages), crus: sans(comp.crus), ...(cd.codif ? { codif: cd.codif } : {}) };
      if (l0.couleur) x.couleur = l0.couleur; else delete x.couleur; { const st = op.type === 'degorgement' ? stadeRole(db, 'clair') || '' : l0.stade; if (st) x.stade = st; else delete x.stade; } // 0.170.0-alpha.1 : dépôt d'un dégorgement = vin en cuve, plus des flacons
    }
    lotsApres.add(x.lotId); poser(x);
  }
  // 3. assemblage réparti dans d'autres cuves
  if (D.repartition.length) {
    const auto = (typeof cuveAutoDe === 'function' ? cuveAutoDe(db, op.id) : []).find((a) => a.destId === op.destId); const pid = auto ? auto.outPortionId : op.outPortionId;
    for (let j = 0; j < D.repartition.length; j += 1) {
      const d = D.repartition[j]; const old = paires.repartition[j]; const R = etat(); const p = R.portions[pid] || R.portions[(R.alias || {})[pid]] || null;
      if (!p || d.volL > p.vol + LIE_TOLERANCE_L) return fail(`Le volume réparti dans ${lieContNom(db, d.destId)} (${fmtL(d.volL)}) dépasse ce qui reste dans la cuve d’assemblage (${fmtL(p ? p.vol : 0)}).`, { champ: `repartition.${j}.volL` });
      const x = { ...(old || {}), type: 'transfert', sousType: '', ...commun(old, 'repartition', j, D.repartition.length), portionId: p.id, volL: r2(Math.min(d.volL, p.vol)), destId: d.destId, pertes: [], lignes: [], outPortionId: (old && old.outPortionId) || nid(db, 'por') };
      delete x.groupe; if (op.reunion) x.reunion = op.reunion; else delete x.reunion; poser(x);
    }
  }
  // 4. repli d'une seule cuve : déclassement du sous-lot que l'opération vient de créer (0.176.0-alpha.1)
  if (D.repli) poser(repliCuveLiee(op, commun(null, 'repli', 0, 1)));
  // lots de lies d'avant qui ne sont plus créés par cette opération
  lotsAvant.forEach((id) => { if (!lotsApres.has(id) || !faits.some((x) => x.lotId === id && !x.lotPartage)) liesLotOrphelin(db, id); });
  // réunion au versement des transferts liés (cuve de destination occupée), dans l'ordre
  const plans = [];
  if (typeof cuveAutoAppliquer === 'function') faits.filter((x) => x.type === 'transfert').forEach((x) => { const r = cuveAutoAppliquer(db, x); (r.plans || []).forEach((p) => plans.push(p)); });
  return okr({ lies: faits.map((x) => lieResume(db, x)), plans });
}
// résumé d'une opération liée (aperçu d'un formulaire, résultat d'un enregistrement)
function lieResume(db, x) {
  const code = (id) => ((db.lots || []).find((l) => l && l.id === id) || {}).code || '';
  return { id: x.id, pour: x.lie.pour, rang: x.lie.rang, type: x.type, contenantId: x.contenantId || x.destId, volL: x.volL, ...(x.lie.pour === 'lies' ? { lotId: x.lotId, code: code(x.lotId), rejoint: !!x.lotPartage } : {}) };
}
// opérations liées de toute une saisie simulée (plusieurs mouvements, plusieurs contenants) : dans l'ordre des lignes
function liesApercuGroupe(d, ids) {
  const out = []; (ids || []).forEach((id) => { liesDe(d, id).forEach((x) => out.push(lieResume(d, x))); }); return out;
}
// phrases de l'aperçu d'un formulaire (opérations liées qui seront créées)
function liesTextes(db, L) {
  return (L || []).map((x) => {
    const nom = lieContNom(db, x.contenantId);
    if (x.pour === 'lies') return x.rejoint ? `${fmtL(x.volL)} de lies récupérés dans ${nom} : ils rejoignent le lot ${x.code}.` : `${fmtL(x.volL)} de lies récupérés dans ${nom} : nouveau lot de lies ${x.code}.`;
    if (x.pour === 'destination') return `${fmtL(x.volL)} envoyés dans ${nom} après l’opération (transfert lié).`;
    return `${fmtL(x.volL)} répartis dans ${nom} (transfert lié).`;
  });
}

/* ---------- mouvements multiples ---------- */
const MOUV_TYPES = ['debourbage', 'soutirage', 'transfert'];
const MOUV_MAX = 200;
const MOUV_LIES = ['source', 'dest', ''];
const mouvPossible = (db, type) => MOUV_TYPES.includes(type);
const mouvAction = (type, catId) => `mouv:${catId || type}`;
const mouvActionCat = (action) => { const m = /^mouv:(.+)$/.exec(String(action || '')); return m ? m[1] : ''; };
let MOUV_CLE = 0;
const mouvCle = () => { MOUV_CLE += 1; return `m${MOUV_CLE}`; };
const mouvLigneVide = (lie, patch) => ({ cle: mouvCle(), lie: MOUV_LIES.includes(lie) ? lie : '', portionId: '', destId: '', volL: '', pertes: {}, ...(patch || {}) });
const mouvSrc = (f, m) => (m && m.lie === 'source' ? (f || {}).portionId || '' : (m || {}).portionId || '');
const mouvDest = (f, m) => (m && m.lie === 'dest' ? (f || {}).destId || '' : (m || {}).destId || '');
const mouvPertesL = (L) => sum((Array.isArray(L) ? L : []).filter((x) => x && typeof x === 'object'), (x) => Math.max(0, num(x.volL)));
// pertes d'un autre mouvement : sa propre liste (opération déjà enregistrée), sinon les types du premier avec ses volumes
function mouvPertes(f, m) {
  if (Array.isArray(m.pertesL)) return m.pertesL.map((x) => ({ ...x }));
  return (Array.isArray((f || {}).pertes) ? f.pertes : []).map((p, k) => ({ ...p, volL: m.pertes && m.pertes[k] !== undefined ? m.pertes[k] : '' }));
}
// état du formulaire d'un autre mouvement (valeurs du premier ; source, destination, volume et pertes propres ; intrants à la même dose)
function mouvLigneForm(db, f, m, Rd) {
  const g = { ...f }; delete g.mouvs; delete g.ia; g.jauges = [];
  ligneDatesPoser(g, f, m); // 0.173.0-alpha.1 : date et heure propres à ce mouvement
  g.portionId = mouvSrc(f, m); g.destId = mouvDest(f, m); g.volL = m.volL === undefined || m.volL === null ? '' : m.volL; g.pertes = mouvPertes(f, m);
  if (Array.isArray(m.lignesL)) g.lignes = m.lignesL.map((l) => ({ ...l }));
  else if (Array.isArray(f.lignes)) { const v0 = Math.max(0, num(f.volL) - mouvPertesL(f.pertes)); const v = Math.max(0, num(g.volL) - mouvPertesL(g.pertes)); g.lignes = f.lignes.map((l) => ({ ...l, qty: opMultiQte('dose', l.qty, v0, v, opMultiUnite(db, l.produitId)) })); }
  return g;
}
// mouvement repris d'une opération ou d'une opération à réaliser existante (rien n'est recalculé)
// f (0.173.0-alpha.1) : état du premier mouvement — une date ou une heure différente est gardée comme propre à ce mouvement
const mouvDepuisOp = (o, f) => ({ cle: o.id, editId: o.id, ...(f ? ligneDatesDepuis(f, o) : {}), lie: '', portionId: o.portionId || '', destId: o.destId || '', volL: hasNum(o.volL) ? String(o.volL).replace('.', ',') : '', pertes: {}, pertesL: distPertes(o).map((x) => ({ typeId: x.typeId, volL: String(x.volL).replace('.', ','), ...(x.recupId ? { recupId: x.recupId } : x.envoiDist ? { envoiDist: { ...x.envoiDist } } : {}) })), lignesL: (Array.isArray(o.lignes) ? o.lignes : []).filter((l) => l && !l.fourniture).map((l) => ({ ...l, qty: String(l.qty === undefined || l.qty === null ? '' : l.qty).replace('.', ',') })) });
const mouvDepuisForm = (g, prevId, f) => ({ cle: prevId || mouvCle(), ...(prevId ? { prevId } : {}), ...(f ? ligneDatesDepuis(f, g) : {}), lie: '', portionId: (g || {}).portionId || '', destId: (g || {}).destId || '', volL: (g || {}).volL || '', pertes: {}, pertesL: (Array.isArray((g || {}).pertes) ? g.pertes : []).map((x) => ({ ...x })), lignesL: (Array.isArray((g || {}).lignes) ? g.lignes : []).map((l) => ({ ...l })) });
// lignes d'une saisie : le premier mouvement (formulaire) puis les autres → [{ i (-1 = premier), portionId, destId, volL, pertesL }]
function mouvLignes(f) {
  const out = [{ i: -1, portionId: (f || {}).portionId || '', destId: (f || {}).destId || '', volL: (f || {}).volL, pertesL: mouvPertesL((f || {}).pertes) }];
  (Array.isArray((f || {}).mouvs) ? f.mouvs : []).forEach((m, i) => { if (m && typeof m === 'object') out.push({ i, portionId: mouvSrc(f, m), destId: mouvDest(f, m), volL: m.volL, pertesL: mouvPertesL(mouvPertes(f, m)) }); });
  return out;
}
const mouvRemplis = (f) => (Array.isArray((f || {}).mouvs) ? f.mouvs : []).filter((m) => m && typeof m === 'object' && (mouvSrc(f, m) || mouvDest(f, m) || hasNum(m.volL)));
/* volume proposé d'un mouvement (choix validé « remplir chaque contenant ») : la place libre de la destination (pertes en plus), compte
   tenu des autres lignes qui y versent, sans dépasser ce qui reste de la source après les autres lignes ; destination sans capacité
   connue ou déjà pleine : tout ce qui reste de la source. → { volL (texte en litres) | null, reste, place, raison } */
function mouvVolPropose(db, Rd, f, i) {
  const L = mouvLignes(f); const l = L.find((x) => x.i === i); if (!l || !l.portionId) return { volL: null, raison: 'sans_source' };
  const p = (Rd && Rd.portions ? Rd.portions[l.portionId] : null); if (!p) return { volL: null, raison: 'sans_source' };
  let pris = 0; let verse = 0; L.forEach((x) => { if (x.i === i) return; if (x.portionId === l.portionId) pris += Math.max(0, num(x.volL)); if (l.destId && x.destId === l.destId) verse += Math.max(0, num(x.volL) - x.pertesL); });
  const reste = Math.max(0, Math.floor((num(p.vol) - pris) * 100) / 100);
  if (!(reste > 0.005)) return { volL: null, reste: 0, raison: 'source_vide' };
  if (!l.destId) return { volL: String(reste), reste, raison: 'sans_contenant' };
  if (l.destId === p.contenantId) return { volL: null, reste, raison: 'meme_contenant' };
  const pl = remplirPlace(db, Rd, l.destId, verse);
  if (pl.raison !== 'ok') return { volL: pl.raison === 'pleine' ? null : String(reste), reste, place: pl.place, raison: pl.raison };
  const voulu = r2(pl.place + l.pertesL); return { volL: String(Math.min(reste, voulu)), reste, place: pl.place, raison: 'ok', limite: voulu > reste ? 'source' : '' };
}
// « ⤒ Remplir chaque contenant » : volumes de toutes les lignes recalculés dans l'ordre → { volL (premier), mouvs, n }
function mouvRemplirTout(db, Rd, f) {
  let g = { ...f, volL: '', mouvs: (Array.isArray(f.mouvs) ? f.mouvs : []).map((m) => ({ ...m, volL: '' })) }; let n = 0;
  const r0 = mouvVolPropose(db, Rd, g, -1); if (r0.volL) { g = { ...g, volL: r0.volL }; n += 1; } else g = { ...g, volL: f.volL };
  g.mouvs.forEach((m, i) => { const r = mouvVolPropose(db, Rd, g, i); const v = r.volL || (f.mouvs[i] || {}).volL || ''; if (r.volL) n += 1; g = { ...g, mouvs: g.mouvs.map((y, k) => (k === i ? { ...y, volL: v } : y)) }; });
  return { volL: g.volL, mouvs: g.mouvs, n };
}
// contrôle de la liste : même mouvement en double, source et destination identiques, nombre de lignes → { msg, champ } ou null
// RdDe (0.173.0-alpha.1) : date → état rejoué à cette date (mouvement daté d'un autre jour) ; le même mouvement un autre jour ou à une autre heure n'est pas un doublon
function mouvControle(db, Rd, f, RdDe) {
  const M = Array.isArray((f || {}).mouvs) ? f.mouvs : []; if (M.length > MOUV_MAX) return { msg: `Au plus ${MOUV_MAX} mouvements par saisie.`, champ: 'mouvs' };
  const vus = new Set([`${(f || {}).portionId || ''}>${(f || {}).destId || ''}>${(f || {}).date || ''}>${(f || {}).heure || ''}`]);
  for (let i = 0; i < M.length; i += 1) {
    const m = M[i]; if (!m || typeof m !== 'object') continue; const s = mouvSrc(f, m); const d = mouvDest(f, m); if (!s && !d && !hasNum(m.volL)) continue;
    if (!s) return { msg: `Mouvement n° ${i + 2} : choisissez la cuve source.`, champ: `mouvs.${i}` };
    if (!d) return { msg: `Mouvement n° ${i + 2} : choisissez le contenant de destination.`, champ: `mouvs.${i}` };
    if (m.heure && !heureOK(m.heure)) return { msg: `Mouvement n° ${i + 2} : heure invalide (hh:mm).`, champ: `mouvs.${i}` };
    const g = ligneDatesPoser({}, f, m); const k = `${s}>${d}>${g.date}>${g.heure}`; if (vus.has(k)) return { msg: `Mouvement n° ${i + 2} : ce mouvement figure déjà dans la saisie.`, champ: `mouvs.${i}` }; vus.add(k);
    const RL = RdDe ? RdDe(g.date) : Rd; const p = RL && RL.portions ? RL.portions[s] : null; if (p && p.contenantId === d) return { msg: `Mouvement n° ${i + 2} : le contenant de destination est celui de la source.`, champ: `mouvs.${i}` };
  }
  return null;
}
/* réunion au versement d'une saisie de plusieurs mouvements : une seule réunion par cuve de destination, portée par le dernier mouvement
   qui y verse (les précédents ne réunissent rien : sinon dix fûts de lots différents vidés dans une cuve créeraient neuf lots de passage) */
function mouvReunionSpecs(specs) {
  const L = (specs || []).map((s) => ({ ...s })); const dernier = {};
  // 0.173.0-alpha.1 : dernier dans l'ordre des dates et des heures
  lignesOrdre(L).forEach((i) => { const s = L[i]; if (s && s.destId) dernier[s.destId] = i; });
  return L.map((s, i) => { if (!s || !s.destId || dernier[s.destId] === i) return s; return { ...s, reunion: { cuves: { [s.destId]: { reunir: false } } } }; });
}
// propositions de réunion d'une saisie simulée (base simulée d, opérations dans l'ordre des lignes) : une par cuve de destination
function mouvReunionCandidats(d, ids) {
  const ops = (ids || []).map((id) => (d.ops || []).find((o) => o && o.id === id)).filter(Boolean); const dernier = {};
  lignesOrdre(ops).map((i) => ops[i]).forEach((o) => { if (o.destId) dernier[o.destId] = o; });
  const out = []; Object.keys(dernier).forEach((cid) => { let C = []; try { C = reunionCandidats(d, dernier[cid]); } catch (e) { C = []; } C.filter((c) => c.cid === cid).forEach((c) => out.push(c)); });
  return out;
}
// préréglages de la sélection de plusieurs contenants (Cuverie) : vers ces contenants (entonnage, relogement), ou depuis ces contenants
function mouvPresetVers(contIds) {
  const C = (contIds || []).filter(Boolean); if (!C.length) return {};
  return { destId: C[0], mouvs: C.slice(1, MOUV_MAX).map((cid) => mouvLigneVide('source', { destId: cid })) };
}
function mouvPresetDepuis(Rd, contIds) {
  const r = opMultiPortionsDe(Rd, contIds); if (!r.portions.length) return { preset: {}, vides: r.vides };
  const vol = (id) => { const p = Rd.portions[id]; return p ? String(r2(p.vol)) : ''; };
  return { preset: { portionId: r.portions[0], volL: vol(r.portions[0]), mouvs: r.portions.slice(1, MOUV_MAX).map((id) => mouvLigneVide('dest', { portionId: id, volL: vol(id) })) }, vides: r.vides };
}
// titre d'un mouvement (messages, fiche)
function mouvTitre(db, Rd, portionId, destId) {
  const p = Rd && Rd.portions ? Rd.portions[portionId] : null; const src = p ? contName(db, p.contenantId) : ''; const dst = destId ? contName(db, destId) : '';
  return `${src || '?'} → ${dst || '?'}`;
}
