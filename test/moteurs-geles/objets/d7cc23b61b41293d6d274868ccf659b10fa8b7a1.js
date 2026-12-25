/* ============ REPLI DE REVENDICATION, RÉSERVE BLOQUÉE EN CHAMPAGNE, RÉSERVE PERPÉTUELLE (0.176.0-alpha.1 : lot T8, constats OP38 et OP44) ============
   Trois familles d'opérations tracées, toutes sur un comportement existant (rejouées par toutes les versions) :
   1. REPLI (type « declassement », sousType « repli_revendication ») : l'exploitation décide elle-même de replier un lot — revendication plus basse
      (Demeter → BIO → conventionnel…) et / ou appellation de repli (ou vin sans indication géographique).
      - op.qualifId est TOUJOURS écrit (une version antérieure l'applique telle quelle) ; op.repli = { deQualif, appellationId?, sansIg?, motif, precision?, ref?, note? } ;
      - jamais vers le haut ; le vin ne bouge pas ; les lots déjà nés de ce lot reçoivent une alerte de déclassement (propagate, 30) ;
      - appellation : R.lots[lot].appRepli posé au rejeu, lu par lotAppellations (16oc) pour le lot et tout ce qui en est assemblé ensuite ;
      - droits : ceux d'un déclassement (droit spécial « déclasser »). Une version antérieure ignore l'appellation de repli et garde le champ ;
      - UNE SEULE CUVE d'un lot réparti (choix validé le 24/12/2026 « lot entier ou une cuve ») : l'opération saisie est un assemblage de même
        sousType (tout le contenu de cette cuve, versé dans la même cuve = sous-lot au nouveau n°, op.repli complété de versQualif) et le
        déclassement du sous-lot est son opération liée (op.lie.pour « repli », 16je) : saisies, corrigées et supprimées ensemble ; id de
        l'opération liée « <origine>-r » (le même partout). Une version antérieure rejoue un assemblage puis un déclassement ; si elle
        corrige l'assemblage, elle retire le déclassement : repliCuveReparer (normalizeDb) le remet.
   2. RÉSERVE BLOQUÉE (type « suivi », sousTypes « blocage_reserve », « deblocage_reserve », « report_reserve ») : volume d'un lot bloqué au titre
      d'une année de récolte. op.reserve = { action, lotId, volL, annee, decision?, versLotId? }. Le vin ne bouge pas : aucun mouvement de stock.
      Solde par lot et par année calculé d'après le journal, jamais gardé, jamais négatif à aucune date. Un vin bloqué qui serait tiré, assemblé ou
      sorti est SIGNALÉ (jamais refusé) ; « Reporter » passe le blocage sur un autre lot. Aucun volume ni taux réglementaire n'est proposé :
      les quantités et les décisions sont celles que l'exploitation a reçues du Comité Champagne (à vérifier auprès de lui).
   3. RÉSERVE PERPÉTUELLE OU SOLERA : db.soleras = [{ id, nom, code, contenantIds (du plus ancien au plus jeune), debut?, notes, par, le, maj }].
      La recharge est un assemblage (sousType « recharge_solera ») du contenu de la cuve et du vin ajouté, versé dans la même cuve : nouveau lot,
      toute la filiation gardée. Historique, part par année et âge moyen recalculés au rejeu.
   Interface : 52m-repli-reserve.jsx (formulaires), 62d-reserves.jsx (Opérations & Assemblages › Réserves). */

/* ---------- 1. repli ---------- */
const REPLI_SOUS_TYPE = 'repli_revendication';
const REPLI_SANS_IG = 'sans'; // valeur du formulaire : vin sans indication géographique
const REPLI_SANS_IG_LABEL = 'Vin sans indication géographique';
const REPLI_MOTIFS = [['choix', 'Choix de l’exploitation'], ['controle', 'Analyse ou dégustation non conforme'], ['pratique', 'Pratique ou intrant non autorisé'], ['volume', 'Volume au-delà du rendement ou de la revendication'], ['autre', 'Autre motif']];
const estRepli = (o) => !!o && o.type === 'declassement' && (o.sousType === REPLI_SOUS_TYPE || normObj(o.repli));
const estRepliCuve = (o) => !!o && o.type === 'assemblage' && o.sousType === REPLI_SOUS_TYPE && normObj(o.repli);
// opérations à retirer du rejeu pour corriger un repli (l'opération et son déclassement lié)
const repliExclus = (db, old) => (old ? [old.id, ...liesDe(db, old.id).map((x) => x.id)] : []);
const repliMotifLabel = (r) => { const m = REPLI_MOTIFS.find((x) => x[0] === (r || {}).motif); return m ? m[1] : ''; };
const repliAppLabel = (db, r) => (!r ? '' : r.sansIg ? REPLI_SANS_IG_LABEL : r.appellationId ? ((((db.lists || {}).appellations || []).find((x) => x && x.id === r.appellationId) || {}).label || r.appellationId) : '');
// texte lisible par toutes les versions (gardé dans op.notes)
const repliTexte = (db, r) => [repliAppLabel(db, r) ? `appellation de repli : ${repliAppLabel(db, r)}` : '', [repliMotifLabel(r), r.precision].filter(Boolean).join(' — '), r.ref ? `réf. ${r.ref}` : '', r.note || ''].filter(Boolean).join(' · ');
// rejeu (20-engine, « declassement ») : appellation de repli du lot
function repliRejouer(R, op) {
  const r = op && op.repli; const lot = R.lots[op.lotId]; if (!lot || !normObj(r) || !(r.sansIg || r.appellationId)) return;
  lot.appRepli = r.sansIg ? { sansIg: true } : { appId: r.appellationId }; (R.appReplis = R.appReplis || {})[op.lotId] = op.id;
}
// part de chaque appellation (« appId|niveau », « ? » inconnue, « ~sans » sans indication) d'après les parcelles
function appellationsParcelles(db, R, lotId) {
  const P = composition(db, R, lotId).parcelles || {}; const out = {};
  Object.keys(P).forEach((pid) => { const p = (db.parcelles || []).find((x) => x.id === pid); const k = p && p.appellationId ? `${p.appellationId}|${p.niveau || ''}` : '?'; out[k] = (out[k] || 0) + P[pid]; });
  return out;
}
// même répartition quand un lot de la lignée a été replié : null si aucun (calcul d'avant inchangé)
function appellationsRepliees(db, R, lotId) {
  if (!R || !R.appReplis) return null; const memo = {};
  const f = (id) => {
    if (memo[id]) return memo[id]; memo[id] = { touche: false, m: {} }; const lot = R.lots[id]; if (!lot) return memo[id];
    let res; if (lot.appRepli) res = { touche: true, m: { [lot.appRepli.sansIg ? '~sans' : `${lot.appRepli.appId}|`]: 1 } };
    else {
      const S = compSources(R, lot).map((s) => ({ v: num(s.volL), r: f(s.lotId) })); const tot = sum(S, (s) => s.v);
      if (S.some((s) => s.r.touche) && tot > 0) { const m = {}; S.forEach((s) => { const t = sum(Object.values(s.r.m)); if (!(t > 0)) { m['?'] = (m['?'] || 0) + s.v / tot; return; } Object.keys(s.r.m).forEach((k) => { m[k] = (m[k] || 0) + (s.r.m[k] / t) * (s.v / tot); }); }); res = { touche: true, m }; }
      else res = { touche: false, m: appellationsParcelles(db, R, id) };
    }
    memo[id] = res; return res;
  };
  const r = f(lotId); return r.touche ? r.m : null;
}
// lots que l'on peut replier à cette date : du vin en cuve ou des flacons en cave
const repliLots = (db, R) => Object.values(R.lots || {}).filter((l) => l && (num((R.lotVol || {})[l.id]) > 0.5 || ((R.tir || {})[l.id] && R.tir[l.id].nb > 0))).sort((a, b) => String(a.code).localeCompare(String(b.code), 'fr', { numeric: true }));
// revendication, appellation, motif d'un repli → okr({ cur, q, repli }) (0.196.0-alpha.1 : commun aux lots et aux lots finis)
function repliChamps(db, s, old, cur) {
  const q = s.qualifId || cur;
  if (!qualifList(db).some((x) => x.id === q)) return fail('Revendication inconnue.', { champ: 'qualifId' });
  if (rang(q) > rang(cur)) return fail(`Un repli ne remonte jamais une revendication : ${qLabel(q)} est au-dessus de ${qLabel(cur)}.`, { champ: 'qualifId' });
  const app = String(s.appellationId || ''); const sansIg = app === REPLI_SANS_IG;
  if (app && !sansIg && !((db.lists || {}).appellations || []).some((x) => x && x.id === app)) return fail('Appellation introuvable.', { champ: 'appellationId' });
  if (q === cur && !app) return fail('Rien ne change : choisissez une revendication plus basse ou une appellation de repli.', { champ: 'qualifId' });
  if (!REPLI_MOTIFS.some((m) => m[0] === s.motif)) return fail('Indiquez le motif du repli.', { champ: 'motif' });
  const precision = String(s.precision || '').trim().slice(0, 300); if (s.motif === 'autre' && !precision) return fail('Précisez le motif du repli.', { champ: 'precision' });
  const ref = String(s.ref || '').trim().slice(0, 80); const note = String(s.note || '').trim().slice(0, 1000);
  const repli = { ...(old && normObj(old.repli) ? old.repli : {}), deQualif: cur, motif: s.motif }; ['appellationId', 'sansIg', 'precision', 'ref', 'note'].forEach((k) => { delete repli[k]; });
  Object.assign(repli, sansIg ? { sansIg: true } : app ? { appellationId: app } : {}, precision ? { precision } : {}, ref ? { ref } : {}, note ? { note } : {});
  return okr({ cur, q, repli });
}
function repliSpec(db, s, old) {
  if (s.finiId) return repliFiniSpec(db, s, old); // 0.196.0-alpha.1 : flacons finis
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' });
  const R0 = replayAvant(db, { date: s.date, seq: opSeqPour(db, s, old) }, repliExclus(db, old)); const lot = R0.lots[s.lotId]; const memeLot = old && (estRepliCuve(old) ? (old.sources[0] || {}).lotId : old.lotId) === s.lotId;
  if (!lot) return fail('Choisissez le lot à replier.', { champ: 'lotId' });
  if (!memeLot && !repliLots(db, R0).some((l) => l.id === lot.id)) return fail(`Le lot ${lot.code} n’a ni vin en cuve ni flacons à cette date.`, { champ: 'lotId' });
  const cc = repliChamps(db, s, old, lot.qualif || 'conv'); if (!cc.ok) return cc; const { cur, q, repli } = cc;
  if (s.portionId) { const c = repliCuveSpec(db, s, old, R0, lot, { q, cur, repli }); return c.ok ? okr({ ...c, lot, de: cur, vers: q }) : c; }
  return okr({ spec: { type: 'declassement', sousType: REPLI_SOUS_TYPE, date: s.date, heure: s.heure || '', lotId: lot.id, qualifId: q, repli, notes: repliTexte(db, repli), operateurs: Array.isArray(s.operateurs) ? s.operateurs : [] }, lot, de: cur, vers: q });
}
/* ---- une seule cuve d'un lot réparti : sous-lot créé puis replié ---- */
// cuves du lot entre lesquelles choisir ; [] quand le repli ne peut porter que sur tout le lot (une seule cuve et aucun flacon, mixtion, lies)
function repliCuves(R, lotId) {
  const l = R.lots[lotId]; if (!l || l.mixtion || lotEstLies(l)) return []; const P = Object.values(R.portions || {}).filter((p) => p.lotId === lotId && p.vol > 0.5);
  return P.length > 1 || (P.length && (R.tir || {})[lotId] && R.tir[lotId].nb > 0) ? P : [];
}
const repliCuveCtx = (db, R0, s, p, old) => ({ date: s.date, choix: s.codifChoix || {}, exclure: codifPropres(old), ...codifCtxSources(db, R0, [{ lotId: p.lotId, volL: p.vol }]), ...codifParentLot(db, R0, p.lotId), contenantId: p.contenantId });
// n° proposé : règle « Lots de cuve » (sous-lots compris), sinon LCaa-nn
const repliCuveCode = (db, R0, s, p, old) => codifCodePropose(db, 'cuve', repliCuveCtx(db, R0, s, p, old)) || cuveAutoCodeDefaut(db, s.date, [], codifPropres(old));
function repliCuveSpec(db, s, old, R0, lot, x) {
  const P = repliCuves(R0, lot.id); if (!P.length) return fail(`Le repli porte sur tout le lot ${lot.code} : il n’occupe pas plusieurs cuves à cette date.`, { champ: 'portionId' });
  const p = P.find((y) => y.id === s.portionId); if (!p) return fail(`Cette cuve ne contient plus le lot ${lot.code} à cette date.`, { champ: 'portionId' });
  const code = String(s.code || '').trim(); if (!code) return fail('Indiquez le n° du sous-lot.', { champ: 'code' }); const own = old && estRepliCuve(old) ? [old.lotId] : [];
  if (codifUnicite(db, 'cuve', s.date) === 'refus' && codePrisEtape(db, 'cuve', code, own)) return fail(`Le code de lot « ${code} » existe déjà.`, { champ: 'code' });
  const k = codifTraceSaisie(db, 'cuve', repliCuveCtx(db, R0, s, p, old), code, s.codifChoix, own.length ? lotById(db, own[0]) : null); const type = ['vin_clair', 'vin_reserve'].includes(lot.type) ? lot.type : 'assemblage';
  return okr({ cuve: p, spec: { type: 'assemblage', sousType: REPLI_SOUS_TYPE, date: s.date, heure: s.heure || '', sources: [{ portionId: p.id, lotId: lot.id, volL: r2(p.vol) }], destId: p.contenantId, pertes: [], lignes: [],
    lotSpec: { code, designation: lot.designation || code, millesime: lot.millesime || '', type, ...(lot.fractionId ? { fractionId: lot.fractionId } : {}), ...(k ? { codif: k } : {}) }, repli: { ...x.repli, versQualif: x.q }, notes: repliTexte(db, x.repli), operateurs: Array.isArray(s.operateurs) ? s.operateurs : [] } });
}
// déclassement lié d'un repli sur une cuve (16je, liesAppliquer ; réparation à l'ouverture)
function repliCuveLiee(op, commun) {
  const repli = { ...op.repli }; delete repli.versQualif;
  return { ...commun, id: `${op.id}-r`, type: 'declassement', sousType: REPLI_SOUS_TYPE, lotId: op.lotId, qualifId: op.repli.versQualif, repli, notes: op.notes || '' };
}
// à l'ouverture : une version antérieure qui a corrigé l'assemblage a retiré le déclassement lié → remis (objets remplacés, idempotent)
function repliCuveReparer(out) {
  const L = Array.isArray(out.ops) ? out.ops : []; const M = L.filter((o) => estRepliCuve(o) && o.lotId && o.repli.versQualif && !L.some((x) => x && x.id === `${o.id}-r`)); if (!M.length) return;
  out.ops = [...L, ...M.map((o) => { const s1 = L.filter((x) => x && x.id !== o.id && x.date === o.date && num(x.seq) > num(o.seq)).map((x) => num(x.seq)); const fin = s1.length ? Math.min(...s1) : num(o.seq) + 1;
    return repliCuveLiee(o, { date: o.date, heure: o.heure || '', seq: (num(o.seq) + fin) / 2, operateurs: Array.isArray(o.operateurs) ? o.operateurs : [], lie: { origineId: o.id, origineType: o.type, pour: 'repli', rang: 0, nb: 1 }, av: APP_NUM }); })];
}
// enregistre le repli ; les lots déjà nés de ce lot et de rang plus élevé reçoivent une alerte de déclassement (jamais appliquée d'office)
function repliSave(db, s, editId, opts) {
  const old = editId ? (db.ops || []).find((o) => o && o.id === editId) : null; if (editId && ((!estRepli(old) && !estRepliCuve(old)) || lieEst(old))) return fail('Opération introuvable.');
  const c = repliSpec(db, s, old); if (!c.ok) return c; let id = editId; const garde = {}; const sv = { ops: db.ops.slice(), lots: db.lots.slice(), alertes: (db.alertes || []).slice(), docs: db.docs, seq: db.meta.opSeq };
  const remettre = (r) => { db.ops = sv.ops; db.lots = sv.lots; db.alertes = sv.alertes; db.docs = sv.docs; db.meta.opSeq = sv.seq; return r; };
  // tout le lot ↔ une cuve : l'opération change de nature, elle est refaite (refus si le sous-lot a déjà servi)
  if (old && old.type !== c.spec.type) { const x = opDelete(db, old.id, opts); if (!x.ok) return x; id = null; ['saisiPar', 'saisiLe'].forEach((k) => { if (old[k] !== undefined) garde[k] = old[k]; }); }
  const Rav = c.cuve && !id ? replay(db) : null;
  const r = opSave(db, { ...garde, ...c.spec }, id, opts); if (!r.ok) return id === editId ? r : remettre(r);
  // saisi après coup : le vin de cette cuve ne doit pas avoir déjà servi (il porterait un autre lot)
  if (Rav) { const k = opDependantsCasses(db, Rav, replay(db), r.op.id); if (k.length) return remettre(fail(`Le vin de cette cuve est déjà repris après cette date par ${k.length} opération(s) (${k.slice(0, 3).map((y) => `${y.nom} du ${fmtDate(y.date)}`).join(', ')}${k.length > 3 ? '…' : ''}) : repliez tout le lot, ou datez le repli après elles.`, { champ: 'portionId' })); }
  const n0 = (db.alertes || []).length; if (c.vers !== c.de && r.op.lotId && !(opts && opts.apercu)) propagate(db, r.op.lotId);
  return okr({ op: r.op, alertes: (db.alertes || []).length - n0 });
}
function repliVersForm(op) {
  const r = (op && op.repli) || {}; const cv = estRepliCuve(op) ? op.sources[0] || {} : null;
  return { date: op.date, heure: op.heure || '', lotId: cv ? cv.lotId : op.lotId, ...(op.finiId ? { finiId: op.finiId } : {}), portionId: cv ? cv.portionId : '', code: cv ? (op.lotSpec || {}).code || '' : '', ...(cv ? { codifChoix: ((op.lotSpec || {}).codif || {}).choix || {} } : {}), qualifId: (cv ? r.versQualif : op.qualifId) || '', appellationId: r.sansIg ? REPLI_SANS_IG : r.appellationId || '', motif: r.motif || '', precision: r.precision || '', ref: r.ref || '', note: r.note || '', operateurs: op.operateurs || [] };
}
const repliResume = (db, op) => [op.finiId ? `lot fini ${(finiDe(db, op.finiId) || {}).code || '?'}` : '', estRepliCuve(op) ? `${lieContNom(db, op.destId)} : lot ${((op.sources || [])[0] && (lotById(db, op.sources[0].lotId) || {}).code) || '?'} → sous-lot ${(op.lotSpec || {}).code || ''} (${fmtL((op.sources[0] || {}).volL)})` : '', op.repli && op.repli.deQualif && op.repli.deQualif !== (op.repli.versQualif || op.qualifId) ? `${qLabel(op.repli.deQualif)} → ${qLabel(op.repli.versQualif || op.qualifId)}` : '', repliTexte(db, op.repli || {})].filter(Boolean).join(' · ');

/* ---------- 2. réserve bloquée (Champagne) ---------- */
const RESERVE_BLOCAGE = 'blocage_reserve'; const RESERVE_DEBLOCAGE = 'deblocage_reserve'; const RESERVE_REPORT = 'report_reserve';
const RESERVE_ACTIONS = { [RESERVE_BLOCAGE]: 'blocage', [RESERVE_DEBLOCAGE]: 'deblocage', [RESERVE_REPORT]: 'report' };
const RESERVE_MOTIFS = { blocage: 'Vin bloqué en réserve', deblocage: 'Vin débloqué de la réserve', report: 'Blocage reporté sur ce lot' };
const RESERVE_TOLERANCE_L = 0.5;
const estReserveOp = (o) => !!o && normObj(o.reserve) && ['blocage', 'deblocage', 'report'].includes(o.reserve.action);
const reserveOps = (db, o) => (db.ops || []).filter((x) => estReserveOp(x) && isoOK(x.date) && (!o || !o.date || x.date <= o.date) && !(o && o.sauf && x.id === o.sauf)).sort(byDate);
const reserveCle = (lotId, annee) => `${lotId}|${annee}`;
// effets d'une opération sur les soldes : [{ lotId, annee, v }]
const reserveEffets = (o) => { const r = o.reserve; const v = num(r.volL); return r.action === 'blocage' ? [{ lotId: r.lotId, annee: r.annee, v }] : r.action === 'deblocage' ? [{ lotId: r.lotId, annee: r.annee, v: -v }] : [{ lotId: r.lotId, annee: r.annee, v: -v }, { lotId: r.versLotId, annee: r.annee, v }]; };
function reserveSoldes(db, o) { const S = {}; reserveOps(db, o).forEach((x) => reserveEffets(x).forEach((e) => { const k = reserveCle(e.lotId, e.annee); S[k] = (S[k] || 0) + e.v; })); return S; }
const reserveBloqueLot = (S, lotId) => sum(Object.keys(S).filter((k) => k.split('|')[0] === lotId), (k) => Math.max(0, S[k]));
// premier solde négatif d'une suite d'opérations (null sinon)
function reserveDecouvert(L) {
  const S = {}; for (const x of L) for (const e of reserveEffets(x)) { const k = reserveCle(e.lotId, e.annee); S[k] = (S[k] || 0) + e.v; if (S[k] < -RESERVE_TOLERANCE_L) return { lotId: e.lotId, annee: e.annee, date: x.date }; } return null;
}
const reserveLotVol = (R, lotId) => sum(Object.values((R && R.portions) || {}).filter((p) => p.lotId === lotId), (p) => p.vol);
// état de la réserve : par lot, ce qui est bloqué par année, le stock, et ce qui manque (vin bloqué parti ailleurs)
function reserveEtat(db, R) {
  const S = reserveSoldes(db, { date: (R && R.upTo) || '' }); const par = {}; const parAnnee = {};
  Object.keys(S).forEach((k) => { if (!(S[k] > RESERVE_TOLERANCE_L)) return; const [lotId, a] = k.split('|'); (par[lotId] = par[lotId] || []).push({ annee: Number(a), volL: S[k] }); parAnnee[a] = (parAnnee[a] || 0) + S[k]; });
  const lignes = Object.keys(par).map((lotId) => { const l = R.lots[lotId] || lotById(db, lotId) || {}; const bloqueL = sum(par[lotId], (x) => x.volL); const stockL = reserveLotVol(R, lotId);
    return { id: lotId, lotId, code: l.code || '', annees: par[lotId].sort((a, b) => a.annee - b.annee), bloqueL, stockL, manqueL: bloqueL - stockL > RESERVE_TOLERANCE_L ? bloqueL - stockL : 0, contIds: uniq(Object.values(R.portions).filter((p) => p.lotId === lotId).map((p) => p.contenantId)) }; }).sort((a, b) => String(a.code).localeCompare(String(b.code), 'fr', { numeric: true }));
  return { lignes, totalL: sum(lignes, (x) => x.bloqueL), manqueL: sum(lignes, (x) => x.manqueL), parAnnee: Object.keys(parAnnee).sort().map((a) => ({ annee: Number(a), volL: parAnnee[a] })) };
}
const reserveUtilisee = (db) => (db.ops || []).some(estReserveOp);
const reserveVisible = (db) => profilAChampagne(db) || reserveUtilisee(db);
// s : { action, date, heure, portionId (blocage, déblocage : une cuve du lot ; report : la cuve qui reçoit le blocage), deLotId (report), annee, volL, decision, notes, operateurs }
function reserveSpec(db, s, old) {
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' }); const act = s.action; if (!RESERVE_MOTIFS[act]) return fail('Opération inconnue.');
  const seq = opSeqPour(db, s, old); const R0 = replayAvant(db, { date: s.date, seq }, old ? [old.id] : []); const p = R0.portions[s.portionId];
  if (!p || !(p.vol > 0)) return fail(act === 'report' ? 'Choisissez la cuve du vin qui reçoit le blocage.' : 'Choisissez la cuve concernée.', { champ: 'portionId' });
  const an = Number(s.annee); if (!(Number.isInteger(an) && an >= 1990 && an <= Number(s.date.slice(0, 4)))) return fail('Année de récolte invalide.', { champ: 'annee' });
  const v = num(s.volL); if (!(v > 0)) return fail('Indiquez le volume.', { champ: 'volL' });
  const lotId = act === 'report' ? s.deLotId : p.lotId; if (act === 'report' && (!lotId || lotId === p.lotId)) return fail('Choisissez un autre lot que celui dont le blocage est reporté.', { champ: 'portionId' });
  const avant = (x) => x.date < s.date || (x.date === s.date && num(x.seq) < seq); const S = {}; reserveOps(db, { sauf: old ? old.id : '' }).filter(avant).forEach((x) => reserveEffets(x).forEach((e) => { const k = reserveCle(e.lotId, e.annee); S[k] = (S[k] || 0) + e.v; }));
  if (act !== 'blocage') { const solde = Math.max(0, S[reserveCle(lotId, an)] || 0); if (v > solde + RESERVE_TOLERANCE_L) return fail(!(solde > 0) ? `Rien n’est bloqué sur ce lot au titre de ${an} à cette date.` : `Seulement ${fmtL(solde)} bloqués sur ce lot au titre de ${an} à cette date.`, { champ: 'volL' }); }
  if (act !== 'deblocage') { const libre = reserveLotVol(R0, p.lotId) - reserveBloqueLot(S, p.lotId); if (v > libre + RESERVE_TOLERANCE_L) return fail(`Le lot ${(R0.lots[p.lotId] || {}).code || ''} n’a que ${fmtL(Math.max(0, libre))} de vin non bloqué à cette date.`, { champ: 'volL' }); }
  const decision = String(s.decision || '').trim().slice(0, 200); if (act === 'deblocage' && !decision) return fail('Indiquez la décision ou le motif du déblocage.', { champ: 'decision' });
  const reserve = { ...(old && normObj(old.reserve) ? old.reserve : {}), action: act, lotId, volL: Math.round(v * 100) / 100, annee: an }; delete reserve.decision; delete reserve.versLotId; if (decision) reserve.decision = decision; if (act === 'report') reserve.versLotId = p.lotId;
  const sousType = Object.keys(RESERVE_ACTIONS).find((k) => RESERVE_ACTIONS[k] === act);
  return okr({ spec: { type: 'suivi', sousType, date: s.date, heure: s.heure || '', portionId: s.portionId, motif: RESERVE_MOTIFS[act], reserve, lignes: [], notes: String(s.notes || '').slice(0, 1000), operateurs: Array.isArray(s.operateurs) ? s.operateurs : [] } });
}
function reserveSave(db, s, editId, opts) {
  const old = editId ? (db.ops || []).find((o) => o && o.id === editId) : null; if (editId && !estReserveOp(old)) return fail('Opération introuvable.');
  const c = reserveSpec(db, s, old); if (!c.ok) return c; const sauve = db.ops.slice(); const seq0 = db.meta.opSeq; const r = opSave(db, c.spec, editId, opts); if (!r.ok) return r;
  const m = reserveRefus(db, ''); if (m) { db.ops = sauve; db.meta.opSeq = seq0; return fail(m, { champ: 'volL' }); }
  return r;
}
// message quand un solde deviendrait négatif à une date (correction ou suppression d'une opération ancienne) ; '' sinon
function reserveRefus(db, saufId) {
  const d = reserveDecouvert(reserveOps(db, { sauf: saufId })); if (!d) return '';
  return `Le volume bloqué du lot ${(lotById(db, d.lotId) || {}).code || '?'} au titre de ${d.annee} deviendrait négatif le ${fmtDate(d.date)} : corrigez d’abord le déblocage ou le report suivant.`;
}
function reserveVersForm(op) { const r = op.reserve; return { action: r.action, date: op.date, heure: op.heure || '', portionId: op.portionId, deLotId: r.action === 'report' ? r.lotId : '', annee: String(r.annee), volL: String(r.volL).replace('.', ','), decision: r.decision || '', notes: op.notes || '', operateurs: op.operateurs || [] }; }
const reserveResume = (db, op) => { const r = op.reserve; return [`${fmtL(r.volL)} ${r.action === 'blocage' ? 'bloqués' : r.action === 'deblocage' ? 'débloqués' : `de blocage reportés du lot ${(lotById(db, r.lotId) || {}).code || '?'}`}`, `récolte ${r.annee}`, r.decision || ''].filter(Boolean).join(' · '); };
// un assemblage, un tirage ou une sortie qui entamerait du vin bloqué : [{ lotId, code, bloqueL, resteL }] — alerte, jamais un refus
function reserveAlertes(db, Rd, type, f) {
  if (!Rd || !reserveUtilisee(db)) return []; // 0.196.0-alpha.1 : toute opération où le vin quitte son lot, tous les contenants d'une saisie
  const pris = {}; fictifOpPrises(type, f).filter((x) => x.sort).forEach((x) => { const p = Rd.portions[x.portionId]; if (p) pris[p.lotId] = (pris[p.lotId] || 0) + x.volL; });
  const S = reserveSoldes(db, { date: f.date || Rd.upTo || '' });
  return Object.keys(pris).map((lotId) => { const bloqueL = reserveBloqueLot(S, lotId); const resteL = reserveLotVol(Rd, lotId) - pris[lotId]; return { lotId, code: (Rd.lots[lotId] || {}).code || '', bloqueL, resteL: Math.max(0, resteL) }; }).filter((x) => x.bloqueL - x.resteL > RESERVE_TOLERANCE_L);
}
const reserveAlerteTexte = (x) => `Lot ${x.code} : ${fmtL(x.bloqueL)} bloqués en réserve, il n’en resterait que ${fmtL(x.resteL)}.`;
// registre des opérations de réserve (hL)
const RESERVE_REGISTRE_ENTETES = ['Date', 'Opération', 'Lot', 'Vers le lot', 'Année de récolte', 'Volume (hL)', 'Décision ou motif', 'Opérateur(s)', 'Notes'];
const reserveRegistre = (db, ok) => reserveOps(db).filter((o) => !ok || ok(o.date)).map((o) => { const r = o.reserve; const c = (id) => (id ? (lotById(db, id) || {}).code || '' : ''); return [o.date, opNom(o), c(r.lotId), c(r.versLotId), r.annee, num(r.volL) / 100, r.decision || '', operateursNoms(db, o.operateurs), o.notes || '']; });

/* ---------- 3. réserve perpétuelle, solera ---------- */
const SOLERA_SOUS_TYPE = 'recharge_solera'; const SOLERAS_MAX = 100; const SOLERA_ETAGES_MAX = 12;
const soleras = (db) => (Array.isArray(db && db.soleras) ? db.soleras.filter((x) => x && x.id) : []);
const soleraDe = (db, id) => soleras(db).find((x) => x.id === id) || null;
const soleraDuContenant = (db, cid) => soleras(db).find((x) => (x.contenantIds || []).includes(cid)) || null;
const soleraEtageNom = (sol, i) => ((sol.contenantIds || []).length > 1 ? (i === 0 ? 'Le plus ancien' : `Étage ${i + 1}`) : '');
const soleraCodeBase = (nom) => { const m = String(nom || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().match(/[A-Z0-9]+/g) || []; return `RP${m.filter((x) => !/^(RESERVE|PERPETUELLE|SOLERA|DE|LA|DU|DES|LE|LES)$/.test(x)).map((x) => (/^\d+$/.test(x) ? x : x[0])).join('').slice(0, 4)}`; };
function soleraSave(db, s, id, uid, maintenant) {
  const L = Array.isArray(db.soleras) ? db.soleras : (db.soleras = []); const x0 = id ? L.find((x) => x && x.id === id) : null; if (id && !x0) return fail('Réserve perpétuelle introuvable.');
  const nom = String(s.nom || '').trim().slice(0, 60); if (!nom) return fail('Donnez un nom à la réserve perpétuelle.', { champ: 'nom' });
  if (soleras(db).some((x) => x.id !== id && norm(x.nom) === norm(nom))) return fail('Ce nom est déjà pris par une autre réserve perpétuelle.', { champ: 'nom' });
  const ids = (Array.isArray(s.contenantIds) ? s.contenantIds : []).filter(Boolean); if (!ids.length) return fail('Choisissez au moins un contenant.', { champ: 'contenantIds' });
  if (ids.length > SOLERA_ETAGES_MAX) return fail(`Au plus ${SOLERA_ETAGES_MAX} contenants.`, { champ: 'contenantIds' }); if (new Set(ids).size !== ids.length) return fail('Un contenant est cité deux fois.', { champ: 'contenantIds' });
  for (const cid of ids) { const c = (db.contenants || []).find((x) => x && x.id === cid); if (!c) return fail('Contenant introuvable.', { champ: 'contenantIds' }); if (typeof contEstCadre === 'function' && contEstCadre(db, c)) return fail(`${c.nom} est divisé en compartiments : choisissez un compartiment.`, { champ: 'contenantIds' }); const a = soleraDuContenant(db, cid); if (a && a.id !== id) return fail(`${c.nom} fait déjà partie de « ${a.nom} ».`, { champ: 'contenantIds' }); }
  if (s.debut && !isoOK(s.debut)) return fail('Date invalide.', { champ: 'debut' }); if (!id && soleras(db).length >= SOLERAS_MAX) return fail(`Au plus ${SOLERAS_MAX} réserves perpétuelles.`);
  const le = maintenant || new Date().toISOString(); const v = { nom, code: String(s.code || '').trim().slice(0, 20) || soleraCodeBase(nom), contenantIds: ids, debut: s.debut || '', notes: String(s.notes || '').trim().slice(0, 1000), maj: le, majPar: uid || '' };
  if (x0) { Object.assign(x0, v); return okr({ solera: x0 }); } const x = { id: nid(db, 'sol'), ...v, par: uid || '', le }; L.push(x); return okr({ solera: x });
}
// les lots et les opérations restent : seul le regroupement est retiré
function soleraDelete(db, id) { const n = soleras(db).length; db.soleras = (db.soleras || []).filter((x) => !x || x.id !== id); return soleras(db).length === n ? fail('Réserve perpétuelle introuvable.') : okr(); }
const soleraCodeSuivant = (db, sol, date) => { const b = `${sol.code || soleraCodeBase(sol.nom)}-${String(date).slice(2, 4)}`; const pris = (c) => (db.lots || []).some((l) => l && norm(l.code) === norm(c)); let c = b; let k = 2; while (pris(c)) { c = `${b}-${k}`; k += 1; } return c; };
const soleraPortions = (R, cid) => Object.values((R && R.portions) || {}).filter((p) => p.contenantId === cid && p.vol > 0.5).sort((a, b) => b.vol - a.vol);
// recharges et prélèvements d'une cuve, du plus récent au plus ancien
function soleraMouvements(db, R, cid) {
  const dans = (pid) => (R.pinfo[pid] || {}).contenantId === cid; const out = []; const ops = Object.fromEntries((db.ops || []).filter((o) => o && o.id).map((o) => [o.id, o]));
  (db.ops || []).filter((o) => o && isoOK(o.date) && (!R.upTo || o.date <= R.upTo)).sort(byDate).forEach((o) => {
    const S = Array.isArray(o.sources) ? o.sources.filter((x) => x && num(x.volL) > 0) : [];
    if (o.type === 'assemblage' && o.destId === cid && S.some((x) => dans(x.portionId))) {
      const tot = sum(S, (x) => x.volL); const mere = o.cuveAuto && ops[o.cuveAuto.origineId]; // réunion au versement : le vin ajouté est celui du transfert
      const ajout = mere ? Math.min(tot, Math.max(0, num(opVolumeVerse(mere)))) : sum(S.filter((x) => !dans(x.portionId)), (x) => x.volL); if (!(ajout > 0)) return;
      out.push({ id: o.id, date: o.date, kind: 'recharge', volL: ajout, avantL: tot - ajout, pct: tot > 0 ? ajout / tot : 0, lotId: o.lotId });
    } else {
      const v = ['transfert', 'soutirage', 'debourbage', 'sortie'].includes(o.type) && dans(o.portionId) && !o.cuveAuto ? num(o.volL) : ['assemblage', 'tirage'].includes(o.type) ? sum(S.filter((x) => dans(x.portionId)), (x) => x.volL) : 0;
      if (v > 0) out.push({ id: o.id, date: o.date, kind: 'prelevement', volL: v, lotId: ((R.pinfo[o.portionId || (S.find((x) => dans(x.portionId)) || {}).portionId]) || {}).lotId || '' });
    }
  });
  return out.reverse();
}
const opVolumeVerse = (o) => num(o.volL) - sum(Array.isArray(o.pertes) ? o.pertes : [], (x) => num(x && x.volL));
// un étage : volume, lots, part de chaque année, âge moyen (à la date donnée), recharges et prélèvements
function soleraEtage(db, R, cid, date, debut) {
  const P = soleraPortions(R, cid); const volL = sum(P, (p) => p.vol); const c = (db.contenants || []).find((x) => x && x.id === cid) || {};
  const M = P.length ? mixComp(P.map((p) => ({ comp: composition(db, R, p.lotId), w: p.vol }))).millesimes || {} : {};
  const annees = Object.keys(M).map((k) => ({ an: /^\d{4}$/.test(k) ? Number(k) : null, part: M[k], volL: volL * M[k] })).reduce((L, x) => { const y = L.find((z) => z.an === x.an); if (y) { y.part += x.part; y.volL += x.volL; } else L.push(x); return L; }, []).sort((a, b) => (b.an || 0) - (a.an || 0));
  const ref = Number(String(date || '').slice(0, 4)); const K = annees.filter((x) => x.an); const pk = sum(K, (x) => x.part);
  const mv = soleraMouvements(db, R, cid).filter((x) => !debut || x.date >= debut); const rec = mv.filter((x) => x.kind === 'recharge');
  return { id: cid, contenantId: cid, nom: c.nom || '', capaciteL: num(c.volMax), volL, lots: P.map((p) => ({ lotId: p.lotId, portionId: p.id, code: (R.lots[p.lotId] || {}).code || '', volL: p.vol })), annees, connu: pk, ageMoyen: pk > 0 && ref ? sum(K, (x) => x.part * (ref - x.an)) / pk : null, mouvements: mv, recharges: rec.length, derniere: rec[0] || null };
}
function soleraEtat(db, R, sol, date) { const E = (sol.contenantIds || []).map((cid) => soleraEtage(db, R, cid, date, sol.debut)); return { solera: sol, etages: E, volL: sum(E, (x) => x.volL), recharges: sum(E, (x) => x.recharges) }; }
// formulaire d'assemblage prérempli : tout le contenu de l'étage i, puis une ligne pour le vin ajouté (étage plus jeune s'il existe)
function soleraRechargePreset(db, R, sol, i, date) {
  const cid = (sol.contenantIds || [])[i]; if (!cid) return null; const P = soleraPortions(R, cid); const V = (v) => String(Math.round(v * 100) / 100).replace('.', ',');
  const jeune = (sol.contenantIds || [])[i + 1]; const pj = jeune ? soleraPortions(R, jeune)[0] : null;
  return { sources: [...P.map((p) => ({ portionId: p.id, volL: V(p.vol) })), { portionId: pj ? pj.id : '', volL: '' }], destId: cid, code: soleraCodeSuivant(db, sol, date), designation: sol.nom, millesime: 'NV', ltype: 'vin_reserve' };
}
// page « Réserves » (62d) : vignoble de Champagne, blocage ou réserve perpétuelle enregistrés, ou recharge affichée dans le catalogue
const reservesPageVisible = (db) => reserveVisible(db) || soleras(db).length > 0 || opList(db).some((x) => x && x.id === SOLERA_SOUS_TYPE && !x.masque);
