/* ============ LOTS DE CUVE AUTOMATIQUES (0.64.0-alpha.1, choix validés « réglage à cocher » et « lot de cuve aussitôt ») ============
   Réglage commun settings.lotsCuveAuto = { actif, seuil (%), par, le } (Paramètres › Codification, décoché par défaut).
   Activé, chaque opération qui verse du moût ou du vin dans une cuve qui en contient déjà (pressurage — fractions de cuvée et de taille —,
   entrée de moûts, transfert, soutirage, débourbage, assemblage) est suivie d'un mélange automatique : une « Réunion en lot de cuve »
   (assemblage de sous-type lot_cuve, règle de codification « cuve ») qui réunit tout le contenu de la cuve en un seul lot, liée à son
   opération d'origine (op.cuveAuto = { origineId, origineType, mode, reprisLotId?, minoritePct, phase }).
   Un pressurage versé dans une cuve vide crée aussitôt le lot de cuve (le lot de la fraction, 12C, reste sa source tracée).
   Code du lot de cuve :
   - moûts (stades moût et fermentation) : le code du lot de cuve déjà présent est gardé tant que la règle donne les mêmes parties
     (cépages au-dessus du seuil de la règle, millésime, revendication…) ; sinon nouveau code (rang suivant) ;
   - vins : le code du lot majoritaire est gardé si le minoritaire ne dépasse pas le seuil (10 % du volume) et si les parties ne changent
     pas ; sinon nouveau lot de cuve (rang suivant) ;
   - une revendication plus basse déclasse toujours le lot (revendication la plus basse des sources).
   Code gardé = un nouveau lot qui porte le même code (le lot d'avant reste sa source). Une version antérieure voit des assemblages.
   L'opération d'origine corrigée recalcule ses mélanges (identifiants gardés) ; supprimée, elle les emporte ; un mélange automatique ne se
   supprime pas seul.
   0.70.0-alpha.1 (choix validés « réunir par défaut », « sous-lot en option », « réunir au versement ») : le choix est aussi fait
   opération par opération (op.reunion, voir 16ug-reunion-cuve.js) — une saisie de 0.70 réunit par défaut le mélange d'une cuve occupée,
   même sans le réglage ; un transfert vers une cuve vide peut créer un sous-lot (mode « sous_lot ») ; le n° proposé reste modifiable. */
const CUVE_AUTO_SEUIL_DEFAUT = 10;
const CUVE_AUTO_TYPES = ['pressurage', 'entree_mout', 'transfert', 'soutirage', 'debourbage', 'assemblage'];
// 0.103.0-alpha.1 : aussi le vin d'une remise en cercle versé dans une cuve occupée (réunion au versement, comme un transfert)
const cuveAutoTypeOk = (op) => !!op && (CUVE_AUTO_TYPES.includes(op.type) || (typeof estRemise === 'function' && estRemise(op)));
function cuveAutoReglage(db) {
  const s = (db && db.settings && db.settings.lotsCuveAuto) || {};
  const seuil = hasNum(s.seuil) ? Math.min(50, Math.max(0, num(s.seuil))) : CUVE_AUTO_SEUIL_DEFAUT;
  return { actif: !!s.actif, seuil, par: s.par || '', le: s.le || '' };
}
const cuveAutoActif = (db) => cuveAutoReglage(db).actif;
function cuveAutoSet(db, patch, uid) {
  patch = patch || {}; const a = (db.settings.lotsCuveAuto && typeof db.settings.lotsCuveAuto === 'object') ? db.settings.lotsCuveAuto : {};
  const n = { ...a };
  if (patch.actif !== undefined) n.actif = !!patch.actif;
  if (patch.seuil !== undefined) { const s = num(patch.seuil); if (!hasNum(patch.seuil) || s < 0 || s > 50) return fail('Seuil du lot minoritaire : entre 0 et 50 %.', { champ: 'seuil' }); n.seuil = Math.round(s * 10) / 10; }
  n.par = uid || ''; n.le = new Date().toISOString(); db.settings.lotsCuveAuto = n; return okr();
}
// mélanges automatiques créés par une opération
const cuveAutoDe = (db, origineId) => (db.ops || []).filter((o) => o && o.cuveAuto && o.cuveAuto.origineId === origineId).sort(byDate);
const cuveAutoOrigine = (db, op) => (op && op.cuveAuto ? (db.ops || []).find((o) => o && o.id === op.cuveAuto.origineId) || null : null);
// contenant où un lot de cuve a un sens (les fûts et barriques sont laissés tels quels, comme la réunion proposée)
const cuveAutoContenantOk = (db, cid) => { const c = (db.contenants || []).find((x) => x && x.id === cid); return !!c && !(c.type === 'fut' || /f[uû]t|barrique/i.test(String(c.typeId || ''))); };
// lot qui peut entrer dans un lot de cuve : moût ou vin en vrac (jamais une cuve de mixtion, un lot tiré ou mis en bouteille)
function cuveAutoLotOk(db, l) {
  if (!l || l.mixtion || ['tirage', 'cuvee_tirage', 'mise_bouteille', 'pressee', 'lies'].includes(l.type)) return false; // 0.102.0-alpha.1 : un lot de lies n'est jamais réuni à un vin
  const ph = (stadeDef(db, l.stade) || {}).phase; return ph !== 'bout';
}
const cuveAutoPhaseMout = (db, l) => { const ph = (stadeDef(db, l && l.stade) || {}).phase; return !ph || ph === 'mout' || ph === 'ferm'; };
// lot de cuve déjà présent (moûts : son code se garde) — jamais le lot d'une fraction de pressurage
const cuveAutoEstLotCuve = (l) => !!l && l.type !== 'fraction';
// contenants où l'opération verse du moût ou du vin ; pressurage : fractions de cuvée et de taille seulement
function cuveAutoDests(db, op) {
  if (!cuveAutoTypeOk(op) || op.cuveAuto) return [];
  if (op.type === 'reprise') return op.contenantId && num(op.volL) > 0 ? [op.contenantId] : [];
  if (op.type === 'pressurage') { if (op.sousType === 'encuvage') return []; return uniq((op.fractions || []).filter((f) => f && f.contenantId && num(f.volL) > 0 && ['cuvee', 'taille'].includes(fracRole(db, f.fractionId))).map((f) => f.contenantId)); }
  if (op.type === 'entree_mout') return uniq((op.lots || []).map((l) => l && l.contenantId).filter(Boolean));
  if (op.type === 'assemblage') { if (op.mixtion || ['lot_cuve', 'ecoulage', 'pressurage_marcs', REPLI_SOUS_TYPE].includes(op.sousType)) return []; return op.destId ? [op.destId] : []; }
  return op.destId ? [op.destId] : [];
}
// état juste après l'opération (sans ses mélanges automatiques ni les opérations placées après elle)
function cuveAutoEtats(db, op) {
  const ex = new Set(cuveAutoDe(db, op.id).map((o) => o.id));
  const garde = (o) => o && !ex.has(o.id) && !(o.date === op.date && num(o.seq) > num(op.seq));
  return { apres: replay({ ...db, ops: (db.ops || []).filter(garde) }, op.date), avant: replayAvant(db, op, [...ex]) };
}
const cuveAutoPortions = (R, cid) => Object.values(R.portions || {}).filter((p) => p && p.contenantId === cid && num(p.vol) > 0.5);
// parties d'un code sans le compteur (pour comparer deux codes d'une même règle)
function cuveAutoMemesParties(db, date, g1, g2) {
  const v = codifVersion(db, 'cuve', date); if (!v || !g1 || !g2 || !g1.ok || !g2.ok) return false;
  const cles = (v.briques || []).filter(Boolean).map((b, i) => (b.type === 'compteur' ? null : (String(b.nom || '').trim() || `${b.type}${i + 1}`))).filter(Boolean);
  return cles.every((k) => String((g1.parts || {})[k] || '') === String((g2.parts || {})[k] || ''));
}
// 0.70.0-alpha.1 : exclure = lots des mélanges de l'opération corrigée (sinon leur code changeait à chaque correction)
function cuveAutoCodeDefaut(db, date, pris, exclure) {
  const ex = new Set(exclure || []); const lotsV = (db.lots || []).filter((l) => l && !ex.has(l.id));
  const pre = `LC${pad(yearOf(date) % 100)}-`; const L = lotsV.filter((l) => String(l.code || '').startsWith(pre)); let n = L.length + 1; let c = `${pre}${pad(n)}`;
  const deja = (x) => lotsV.some((l) => norm(l.code).trim() === norm(x).trim()) || (pris || []).includes(x);
  while (deja(c)) { n += 1; c = `${pre}${pad(n)}`; } return c;
}
// plan d'une cuve : null (rien à faire) ou { cid, sources, mode, code, codif, designation, millesime, reprisLotId, minoritePct, phase }
function cuveAutoPlanCuve(db, op, cid, E, o) {
  o = o || {}; if (!cuveAutoContenantOk(db, cid)) return null;
  const P = cuveAutoPortions(E.apres, cid); if (!P.length) return null;
  const lots = uniq(P.map((p) => p.lotId)); const L = lots.map((id) => E.apres.lots[id]); if (L.some((l) => !cuveAutoLotOk(db, l))) return null;
  const made = new Set(opCreates(op).lots); const seul = lots.length === 1;
  const fracPress = seul && op.type === 'pressurage' && made.has(lots[0]) && (E.apres.lots[lots[0]] || {}).type === 'fraction';
  // un seul lot : rien, sauf la fraction d'un pressurage (lot de cuve aussitôt) ou un sous-lot demandé (0.70.0-alpha.1 : transfert vers une
  // cuve vide avant l'opération)
  const sousLot = seul && !fracPress && !!o.sousLot && REUNION_SOUS_LOT_TYPES.includes(op.type) && !cuveAutoPortions(E.avant, cid).length;
  if (seul && !fracPress && !sousLot) return null;
  const vol = {}; P.forEach((p) => { vol[p.lotId] = (vol[p.lotId] || 0) + num(p.vol); }); const tot = sum(lots, (id) => vol[id]) || 1;
  const maj = [...lots].sort((a, b) => vol[b] - vol[a])[0]; const minoritePct = Math.round((1 - vol[maj] / tot) * 1000) / 10;
  const phase = L.every((l) => cuveAutoPhaseMout(db, l)) ? 'mout' : 'vin';
  const avantIds = new Set(cuveAutoPortions(E.avant, cid).map((p) => p.lotId));
  const S = lots.map((id) => ({ lotId: id, volL: vol[id] })); const teinte = saigneeCouleur(db, op, L, avantIds);
  // lot dont le code peut être gardé
  let cand = null;
  if (!seul) {
    if (phase === 'mout') { const ex = lots.filter((id) => avantIds.has(id) && !made.has(id) && cuveAutoEstLotCuve(E.apres.lots[id])).sort((a, b) => vol[b] - vol[a]); cand = ex[0] || null; }
    else if (minoritePct <= cuveAutoReglage(db).seuil) cand = maj;
  }
  const date = op.date; const regle = codifActif(db, 'cuve', date); const ex = o.exclure || [];
  const lp = E.apres.lots[cand || maj] || {};
  const ctx = { date, choix: codifChoixHerites(db, 'cuve', date, lp.codif), exclure: ex, reserves: o.reserves || [], ...codifCtxSources(db, E.apres, S), contenantId: cid, parent: codifParent(lp), parentCtx: codifCtxLot(db, E.apres, cand || maj) };
  const gMix = regle ? codifGenerer(db, 'cuve', ctx) : null;
  const mil = (() => { const m = ctx.millesimes || {}; const K = Object.keys(m).filter(Boolean).sort((a, b) => num(m[b]) - num(m[a])); return K.join(' + '); })();
  if (cand) {
    const lk = E.apres.lots[cand] || {}; let garder = true;
    if (regle) { const gK = codifGenerer(db, 'cuve', { ...ctx, ...codifCtxSources(db, E.apres, [{ lotId: cand, volL: vol[cand] }]), contenantId: cid }); garder = cuveAutoMemesParties(db, date, gMix, gK); }
    if (garder && lk.code) return { cid, sources: P, mode: 'garde', code: lk.code, codif: lk.codif ? { ...lk.codif, repris: cand } : null, designation: lk.designation || lk.code, millesime: lk.millesime || mil, reprisLotId: cand, minoritePct, phase, ...(teinte ? { couleur: teinte } : {}) };
  }
  const code = gMix && gMix.ok && gMix.code ? gMix.code : cuveAutoCodeDefaut(db, date, (o.reserves || []).map((r) => r.code), ex);
  const codif = gMix && gMix.ok && gMix.code === code ? codifTrace(gMix, code, ctx.choix) : null;
  return { cid, sources: P, mode: sousLot ? 'sous_lot' : seul ? 'cuve' : 'nouveau', code, codif, gen: gMix && gMix.ok && gMix.code === code ? gMix : null, designation: code, millesime: mil || String(yearOf(date)), minoritePct, phase, ...(teinte ? { couleur: teinte } : {}) };
}
// 0.203.0-alpha.1 (audit L4-14) : rosé de saignée — jus tiré d'une cuve de lot rouge : sous-lot proposé d'office (saisie nouvelle), rosé ;
// versé sur un autre vin, il y compte comme rosé
const estSaignee = (op) => !!op && op.type === 'transfert' && op.sousType === 'saignee';
const saigneeSousLot = (op) => estSaignee(op) && !!(op.reunion && op.reunion.sousLot === true); // une saignée d'avant garde son lot
function saigneeCouleur(db, op, L, avantIds) {
  if (!estSaignee(op) || !couleurDef(db, 'rose')) return '';
  const src = L.filter((l) => l && !avantIds.has(l.id)); if (!src.length || src.some((l) => l.couleur !== 'rouge')) return '';
  return mixCouleur(db, ['rose', ...L.filter((l) => l && avantIds.has(l.id)).map((l) => l.couleur)]);
}
// plans de toutes les cuves de l'opération
// o.filtre(p) : plan retenu (sinon ni gardé ni réservé : le rang de compteur reste libre) ; o.sousLots : sous-lots proposés pour toutes
// les cuves vides (aperçu), sinon seulement là où l'opération en demande un (op.reunion)
function cuveAutoPlans(db, op, o) {
  o = o || {}; const D = cuveAutoDests(db, op); if (!D.length) return [];
  const E = cuveAutoEtats(db, op); const reserves = []; const ex = [...(o.exclure || []), ...cuveAutoDe(db, op.id).map((a) => a.lotId)];
  return D.map((cid) => { const e = reunionEntree(op, cid); const p = cuveAutoPlanCuve(db, op, cid, E, { reserves, exclure: ex, sousLot: !!o.sousLots || !!(e && e.reunir === true) || (saigneeSousLot(op) && !(e && e.reunir === false)) });
    if (!p || (o.filtre && !o.filtre(p))) return null;
    const saisi = reunionCodeSaisi(op, cid); const code = saisi || p.code; if (p.gen) reserves.push({ code, cpt: p.gen.cpt, cle: p.gen.cle }); else if (p.mode !== 'garde') reserves.push({ code }); return p; }).filter(Boolean);
}
// place de chaque mélange : juste après l'opération d'origine, avant la suivante du même jour
function cuveAutoSeqs(db, op, n, ex) {
  const s0 = num(op.seq); const ids = new Set(ex || []);
  const suiv = (db.ops || []).filter((o) => o && o.id !== op.id && !ids.has(o.id) && o.date === op.date && num(o.seq) > s0).map((o) => num(o.seq));
  const s1 = suiv.length ? Math.min(...suiv) : s0 + 1; return Array.from({ length: n }, (_, k) => s0 + ((s1 - s0) * (k + 1)) / (n + 1));
}
// après l'enregistrement d'une opération : mélanges recalculés (identifiants gardés par cuve), créés si le réglage est actif, retirés
// sinon ; renvoie { plans, ignores } (ignores : mélanges non créés parce qu'une opération saisie ensuite en dépend déjà)
function cuveAutoAppliquer(db, op) {
  const anciens = cuveAutoDe(db, op.id); const actif = cuveAutoActif(db);
  if (!actif && !anciens.length && !op.reunion) return { plans: [], ignores: [] };
  if (!cuveAutoTypeOk(op) || op.cuveAuto) return { plans: [], ignores: [] };
  // réglage décoché : les mélanges déjà faits suivent l'opération ; 0.70.0-alpha.1 : choix de l'opération (op.reunion) d'abord
  let plans = cuveAutoPlans(db, op, { filtre: (p) => reunionVoulue(db, op, p, actif, anciens) });
  const seqs = cuveAutoSeqs(db, op, plans.length, anciens.map((a) => a.id)); const garde = new Set();
  const nouveaux = [];
  plans.forEach((p, k) => {
    const old = anciens.find((a) => a.destId === p.cid && !garde.has(a.id)); if (old) garde.add(old.id);
    const lo = old ? (db.lots || []).find((l) => l && l.id === old.lotId) : null; const manuel = !!(lo && ((lo.codif && lo.codif.manuel) || (lo.codesPrecedents || []).length)); // code retouché à la main : gardé
    const saisi = reunionCodeSaisi(op, p.cid); // 0.70.0-alpha.1 : n° saisi dans le formulaire pour ce lot seulement (trace « manuel »)
    const lotSpec = saisi && saisi !== p.code ? { code: saisi, designation: saisi, millesime: p.millesime, type: 'assemblage', ...(p.gen ? { codif: codifTrace(p.gen, saisi, (p.codif && p.codif.choix) || {}) } : {}) }
      : { code: manuel ? lo.code : p.code, designation: manuel ? lo.designation : p.designation, millesime: p.millesime, type: 'assemblage', ...(manuel ? (lo.codif ? { codif: lo.codif } : {}) : p.codif ? { codif: p.codif } : {}) };
    if (lotSpec.codif === null) delete lotSpec.codif;
    const x = { ...(old || {}), type: 'assemblage', sousType: 'lot_cuve', date: op.date, heure: op.heure || op.heureDebut || '', seq: seqs[k], sources: p.sources.map((s) => ({ portionId: s.id, lotId: s.lotId, volL: Math.round(num(s.vol) * 100) / 100 })), destId: p.cid, pertes: [], lignes: [], lotSpec,
      operateurs: Array.isArray(op.operateurs) ? op.operateurs : [], cuveAuto: { origineId: op.id, origineType: op.type, mode: p.mode, ...(p.reprisLotId ? { reprisLotId: p.reprisLotId } : {}), minoritePct: p.minoritePct, phase: p.phase }, id: old ? old.id : nid(db, 'op'), av: APP_NUM };
    if (p.couleur) x.couleur = p.couleur;
    delete x.stade; assignIds(db, x, old);
    if (old) db.ops[db.ops.indexOf(old)] = x; else { db.ops.push(x); nouveaux.push(x); }
    syncEntities(db, x);
  });
  // mélanges devenus inutiles (fraction retirée, cuve vide) : retirés avec leur lot
  anciens.filter((a) => !garde.has(a.id)).forEach((a) => { const m = opCreates(a); db.ops = db.ops.filter((o) => o !== a); db.lots = db.lots.filter((l) => !m.lots.includes(l.id)); });
  // opération saisie après coup, avant d'autres : un nouveau mélange qui casserait une opération suivante n'est pas créé
  let ignores = [];
  if (nouveaux.length && (db.ops || []).some((o) => o && !nouveaux.includes(o) && o.id !== op.id && (o.date > op.date || (o.date === op.date && num(o.seq) > num(op.seq))))) {
    const sans = { ...db, ops: db.ops.filter((o) => !nouveaux.includes(o)) }; const casses = opDependantsCasses(db, replay(sans), replay(db), '').filter((x) => !nouveaux.some((n) => n.id === x.id));
    if (casses.length) { ignores = nouveaux.map((n) => ({ cid: n.destId, code: (n.lotSpec || {}).code })); nouveaux.forEach((n) => { const m = opCreates(n); db.ops = db.ops.filter((o) => o !== n); db.lots = db.lots.filter((l) => !m.lots.includes(l.id)); }); plans = plans.filter((p) => !ignores.some((i) => i.cid === p.cid)); }
  }
  return { plans: plans.map((p) => ({ cid: p.cid, mode: p.mode, code: reunionCodeSaisi(op, p.cid) || p.code, minoritePct: p.minoritePct, phase: p.phase, reprisCode: p.reprisLotId ? ((db.lots || []).find((l) => l && l.id === p.reprisLotId) || {}).code || '' : '', sources: p.sources.map((s) => ({ lotId: s.lotId, vol: Math.round(num(s.vol) * 100) / 100 })) })), ignores };
}
// entrée de moûts dans une cuve déjà occupée (réglage actif) : le lot de la cuve n'est qu'un passage (il est aussitôt réuni) — les moûts
// gardent leur n°, la règle « mout » ne consomme pas de rang
function cuveAutoOccupee(db, cid, date, reunion) {
  if (!cid || !cuveAutoContenantOk(db, cid)) return false;
  const e = reunion && reunion.cuves && reunion.cuves[cid]; if (e && e.reunir === false) return false; // 0.70.0-alpha.1 : choix de la saisie
  if (!cuveAutoActif(db) && !(e && e.reunir === true) && !(reunion && reunion.defaut === 'reunir')) return false;
  const R = getR(db, date); const P = cuveAutoPortions(R, cid); return P.length > 0 && P.every((p) => cuveAutoLotOk(db, R.lots[p.lotId]));
}
// texte d'un plan (formulaire, message)
function cuveAutoTexte(db, p) {
  const nom = ((db.contenants || []).find((c) => c && c.id === p.cid) || {}).nom || p.cid;
  if (p.mode === 'cuve') return `${nom} : lot de cuve ${p.code} créé aussitôt.`;
  if (p.mode === 'sous_lot') return `${nom} : sous-lot ${p.code}.`; // 0.70.0-alpha.1
  if (p.mode === 'garde') return `${nom} : mélange réuni dans le lot de cuve ${p.code} (code gardé${p.phase === 'vin' ? `, minoritaire ${fmt(p.minoritePct)} %` : ''}).`;
  return `${nom} : mélange → nouveau lot de cuve ${p.code}${p.phase === 'vin' && p.minoritePct > 0 ? ` (minoritaire ${fmt(p.minoritePct)} %)` : ''}.`;
}
// opération corrigée ou supprimée : les mélanges automatiques placés après elle reprennent le volume réel de chaque portion réunie
// (sinon une sortie ou un transfert corrigé plus tôt laisserait un mélange qui demande plus, ou moins, que la cuve ne contient)
function cuveAutoRecaler(db, depuis) {
  if (!depuis) return 0; const apres = (o) => o.date > depuis.date || (o.date === depuis.date && num(o.seq) > num(depuis.seq));
  const A = (db.ops || []).filter((o) => o && o.cuveAuto && o.id !== depuis.id && apres(o)).sort(byDate); let n = 0;
  A.forEach((a) => {
    const R = replayAvant(db, a, []); let change = false;
    const S = (a.sources || []).map((s) => { const p = R.portions[s.portionId] || (R.alias && R.alias[s.portionId] ? R.portions[R.alias[s.portionId]] : null); const v = p ? Math.round(num(p.vol) * 100) / 100 : num(s.volL); if (Math.abs(v - num(s.volL)) > 0.004) change = true; return { ...s, volL: v }; }).filter((s) => num(s.volL) > 0);
    if (!change) return; const x = { ...a, sources: S }; db.ops[db.ops.indexOf(a)] = x; syncEntities(db, x); n += 1;
  });
  return n;
}
