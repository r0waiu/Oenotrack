/* Œnotrack 0.177.0-alpha.1 — réserve de propriété des contrats d'achat suivie jusque dans les assemblages.
   Clause du contrat (contratsAchat[].reserveProp, 0.135) : le vendeur reste propriétaire de ce qu'il a livré jusqu'au paiement complet.
   La propriété n'est pas une donnée du vin, du lot ni de la cuve : **rien n'est écrit**, tout est calculé à la demande d'après
   - les livraisons rattachées au contrat (caRattachement : pesées, entrées de moûts, réceptions de vin d'achat) ;
   - les échéances payées (contratsAchat[].paiements) : la réserve tombe quand toutes sont payées et font 100 % (ou le montant dû) ;
   - la composition des lots : part de chaque lot, sur lattes ou en flacons, qui vient de ces livraisons (pressurages, assemblages, réunions,
     ouillages, lies), au prorata des volumes réellement prélevés.
   - 0.185.0-alpha.1 : le vin d'une liqueur ou d'un levain est suivi aussi (R.prepEntrees : ce qui est entré dans la préparation ; R.prepDans : ce
     qui en est versé dans un lot ou dans des flacons dégorgés) ; ce qui reste de la préparation est compté avec le stock.
   Deux volumes sont donnés : « volume du contrat » (tout ce qui vient du vendeur) et « part non payée » (le même × ce qui reste à payer) ;
   ce que la clause permet vraiment se lit dans le contrat.
   - « Contrat payé » (rpContratPayer) règle la campagne en un geste : échéances non payées marquées payées, complément à 100 % ajouté ;
     écrit dans les échéances (lisible par une version antérieure), avec `solde = { par, le, ref?, cree? }` : qui, quand, et ce qu'il faut
     défaire. */
const RP_MENTION = 'Calcul indicatif d’après les livraisons, les paiements notés et la composition des lots : il ne remplace ni le contrat ni un avis juridique.';
const RP_TOL_PCT = 0.05;
const rpCle = (c, a) => `${c.id}|${a}`;
const rpContrats = (db) => (caActif(db) ? caContrats(db).filter((c) => c.reserveProp && c.statut !== 'proposition') : []);
const rpActif = (db) => rpContrats(db).length > 0;

// paiement d'une campagne : { part (0 à 1), complet, le (dernier paiement), sans (aucune échéance) }
function rpPaye(c, a, l) {
  const P = caPaiements(c, a); if (!P.length) return { part: 0, complet: false, le: '', sans: true };
  const tot = caMontant(c, l); const w = (e) => (e.pct != null ? num(e.pct) / 100 : tot > 0 && e.montant != null ? num(e.montant) / tot : null);
  const paye = P.filter((e) => e.payeLe); const connus = P.every((e) => w(e) != null);
  const le = paye.map((e) => e.payeLe).sort().pop() || '';
  // poids inconnus (montants sans prix fixe) : part des montants de l'échéancier
  const sm = sum(P, (e) => num(e.montant)); const part = connus ? sum(paye, w) : sm > 0 && P.every((e) => e.montant != null) ? sum(paye, (e) => num(e.montant)) / sm : paye.length === P.length ? 1 : 0;
  const complet = paye.length === P.length && part * 100 >= 100 - RP_TOL_PCT;
  return { part: complet ? 1 : Math.max(0, Math.min(1, part)), complet, le, sans: false };
}
// contrats avec clause, campagne par campagne : [{ cle, contrat, campagne, ligne, paye, reste (0 à 1), active }]
function rpLignes(db) {
  const C = rpContrats(db); if (!C.length) return []; const ids = new Set(C.map((c) => c.id)); const out = [];
  uniq(caReceptions(db).map((r) => r.campagne)).sort().forEach((a) => {
    if (!C.some((c) => caCampagneDans(c, a))) return;
    caSuivi(db, a).lignes.forEach((l) => { if (!ids.has(l.contrat.id) || !l.items.length) return; const paye = rpPaye(l.contrat, a, l); out.push({ cle: rpCle(l.contrat, a), contrat: l.contrat, campagne: a, ligne: l, paye, reste: 1 - paye.part, active: !paye.complet }); });
  });
  return out;
}
// origines réservées : pesées { opId: clé }, moûts { 'opId|rang|partenaire': clé }, vins { opId: clé }
function rpOrigines(L) {
  const o = { pesees: {}, mouts: {}, vins: {} };
  L.filter((x) => x.active).forEach((x) => x.ligne.items.forEach((r) => { if (r.kind === 'pesee') o.pesees[r.opId] = x.cle; else if (r.kind === 'mout') o.mouts[`${r.opId}|${r.ligne}|${r.partenaireId}`] = x.cle; else o.vins[r.opId] = x.cle; }));
  return o;
}
const rpAdd = (m, k, v) => { if (v > 1e-9) m[k] = (m[k] || 0) + v; };
const rpMix = (L) => { const t = sum(L, (x) => num(x.w)); const m = {}; if (t > 0) L.forEach((x) => Object.keys(x.m).forEach((k) => rpAdd(m, k, x.m[k] * num(x.w) / t))); return m; };
// part de chaque contrat dans un lot : { clé: 0 à 1 } (même parcours que composition(), 20-engine)
function rpPartsLot(db, R, O, lotId, memo) {
  if (memo[lotId]) return memo[lotId]; const lot = R.lots && R.lots[lotId]; if (!lot) return {}; memo[lotId] = {}; let m = {};
  const srcs = compSources(R, lot); const lies = ((R.liesApports || {})[lotId] || []).filter((x) => x.lotId !== lotId && x.volL > 0);
  if (srcs.length) m = rpMix(srcs.map((s) => ({ m: rpPartsLot(db, R, O, s.lotId, memo), w: s.volL })));
  else if (lies.length) m = rpMix(lies.map((x) => ({ m: rpPartsLot(db, R, O, x.lotId, memo), w: x.volL })));
  else if (lot.type === 'fraction' && (lot.parentIds || []).length && lot.apports == null) m = { ...rpPartsLot(db, R, O, lot.parentIds[0], memo) };
  else if (Array.isArray(lot.apports) && lot.apports.length) m = rpMix(lot.apports.map((a) => ({ m: O.pesees[a.apportId] ? { [O.pesees[a.apportId]]: 1 } : {}, w: a.kg })));
  else {
    // moûts reçus : compartiments versés dans la cuve, au prorata ; vin reçu : toutes les réceptions du lot (lot réparti entre plusieurs cuves)
    const o = (db.ops || []).find((x) => x && x.id === lot.opId);
    if (o && o.type === 'entree_mout') { const l = moutLots(o).find((x) => x.lotId === lotId); if (l) m = rpMix(l.parts.map((p) => { const y = {}; ligneApporteurs(p.e, o).forEach((ap) => { const k = O.mouts[`${o.id}|${p.i}|${ap.id}`]; if (k) rpAdd(y, k, ap.part); }); return { m: y, w: p.vol }; })); }
    else { const V = (db.ops || []).filter((x) => x && x.type === 'reprise' && x.lotId === lotId && num(x.volL) > 0); m = rpMix(V.map((x) => ({ m: O.vins[x.id] ? { [O.vins[x.id]]: 1 } : {}, w: x.volL }))); }
  }
  // ouillages, puis liqueurs et levains versés dans le lot (0.185.0-alpha.1), dans l'ordre des dates
  const plus = [...((R.ouillages || {})[lotId] || []).filter((x) => x.lotId !== lotId), ...(R.prepDans || []).filter((x) => x.lotId === lotId)].filter((x) => x.volL > 0).sort((a, b) => String(a.date).localeCompare(String(b.date)));
  plus.forEach((x) => { m = rpMix([{ m, w: Math.max(0, num(x.avantL)) }, { m: x.prepId ? rpPartsPrep(db, R, O, x.prepId, memo) : rpPartsLot(db, R, O, x.lotId, memo), w: x.volL }]); });
  memo[lotId] = m; return m;
}
// part de chaque contrat dans une préparation : vins et préparations qui y sont entrés, rapportés à tout son volume (sucre, eau et levures compris)
function rpPartsPrep(db, R, O, prepId, memo) {
  const k = `prep:${prepId}`; if (memo[k]) return memo[k]; const p = (R.preps || {})[prepId]; memo[k] = {}; if (!p) return {};
  const E = (R.prepEntrees || {})[prepId] || []; const v = sum(E, (x) => x.volL); const reste = Math.max(0, num(p.vol) - v);
  memo[k] = rpMix([...E.map((x) => ({ m: x.prepId ? rpPartsPrep(db, R, O, x.prepId, memo) : rpPartsLot(db, R, O, x.lotId, memo), w: x.volL })), { m: {}, w: reste }]); return memo[k];
}
// part de chaque contrat dans un lot fini : flacons du lot de tirage et liqueur reçue au dégorgement
function rpPartsFini(db, R, O, f, memo) {
  let m = rpPartsLot(db, R, O, f.sourceLotId, memo);
  (R.prepDans || []).filter((x) => x.finiId === f.id && x.volL > 0).forEach((x) => { m = rpMix([{ m, w: x.avantL }, { m: rpPartsPrep(db, R, O, x.prepId, memo), w: x.volL }]); }); return m;
}
/* ---------- « Contrat payé » : une campagne réglée en un geste ---------- */
const rpSoldes = (c, a) => caPaiements(c, a).filter((e) => e.solde && typeof e.solde === 'object');
// trace du dernier règlement en un geste : { par, le, payeLe } | null
function rpSolde(c, a) { const e = rpSoldes(c, a).filter((x) => x.payeLe).sort((x, y) => String(y.solde.le || '').localeCompare(String(x.solde.le || '')))[0]; return e ? { par: e.solde.par || '', le: e.solde.le || '', payeLe: e.payeLe } : null; }
const rpLigne = (db, cid, a) => caSuivi(db, a).lignes.find((y) => y.contrat.id === cid) || null;
function rpContratPayer(db, cid, a, s, uid, maintenant) {
  const c = caContratDe(db, cid); if (!c) return fail('Contrat introuvable.');
  if (!caCampagneDans(c, a, true)) return fail(`La campagne ${a} est hors de la durée du contrat.`);
  const x = s || {}; const d = caDate(x.payeLe, 'payeLe', finRpTexte('nom')); if (d.msg) return fail(d.msg, { champ: d.champ }); if (!d.v) return fail(finRpTexte('date'), { champ: 'payeLe' });
  const le = maintenant || new Date().toISOString(); if (d.v > (maintenant ? maintenant.slice(0, 10) : todayISO())) return fail(finRpTexte('futur'), { champ: 'payeLe' });
  const l = rpLigne(db, cid, a); const P = caPaiements(c, a);
  if (rpPaye(c, a, l).complet) return fail(finRpTexte('deja'), { champ: 'payeLe' });
  const ref = caTexte(x.ref, 80); const solde = { par: uid || '', le, ...(financesAffichees() ? {} : { levee: true }) }; // 0.194.0-alpha.1 : levée = réserve levée sans parler de paiement
  const avant = c.paiements;
  const L = P.map((e) => (e.payeLe ? e : { ...e, payeLe: d.v, ...(ref ? { ref } : {}), solde: { ...solde, ...(e.ref ? { ref: e.ref } : {}) } }));
  const poser = (E) => { c.paiements = { ...(avant || {}), [a]: E }; return rpPaye(c, a, l); };
  // échéancier absent ou incomplet : une échéance pour ce qui manque
  const p = L.length ? poser(L) : { part: 0, complet: false };
  if (!p.complet) {
    if (L.length >= CA_ECHEANCES_MAX) { c.paiements = avant; return fail(`Au plus ${CA_ECHEANCES_MAX} échéances par campagne.`); }
    let id = 'solde'; for (let i = 2; L.some((e) => e.id === id); i += 1) id = `solde${i}`;
    poser([...L, { id, date: d.v, pct: caRond((1 - p.part) * 100), montant: null, libelle: !financesAffichees() ? 'Réserve levée' : L.length ? 'Solde' : 'Paiement complet', payeLe: d.v, ref, solde: { ...solde, cree: true } }].sort((y, z) => (y.date < z.date ? -1 : y.date > z.date ? 1 : 0)));
  }
  return okr({ n: P.filter((e) => !e.payeLe).length, cree: !p.complet });
}
// annule le règlement en un geste : échéance ajoutée retirée, les autres redeviennent à payer ; ce qui était payé avant le reste
function rpContratPayerAnnuler(db, cid, a) {
  const c = caContratDe(db, cid); if (!c) return fail('Contrat introuvable.'); if (!rpSoldes(c, a).length) return fail(finRpTexte('rien'));
  const L = caPaiements(c, a).filter((e) => !(e.solde && e.solde.cree)).map((e) => { if (!e.solde) return e; const y = { ...e, payeLe: '', ref: e.solde.ref || '' }; delete y.solde; return y; });
  c.paiements = { ...c.paiements }; if (L.length) c.paiements[a] = L; else delete c.paiements[a];
  return okr();
}
const RP_MEMO = new WeakMap();
// état de toutes les réserves : { lignes [{ …, lots [{ kind, id, code, nature, volL, part, resL, duL }], enCaveL, duL }], parLot { 'lot:<id>' | 'fini:<id>': [{ ligne, part, resL, duL }] } }
function rpEtat(db, R) {
  const c = RP_MEMO.get(R); if (c && c.db === db) return c.v;
  const L = rpLignes(db); const O = rpOrigines(L); const memo = {}; const par = {}; const parLot = {};
  if (L.some((x) => x.active)) {
    const add = (e, m) => { if (!e || !(e.volL > PC_TOLERANCE_L)) return;
      Object.keys(m).forEach((k) => { const x = L.find((y) => y.cle === k); if (!x || m[k] < 0.0005) return; const resL = pcRond(e.volL * m[k]); const y = { kind: e.kind, id: e.id, code: e.code, nature: e.cat.nature, volL: e.volL, nb: e.nb, part: m[k], resL, duL: pcRond(resL * x.reste) }; (par[k] = par[k] || []).push(y); (parLot[pcCibleCle(e)] = parLot[pcCibleCle(e)] || []).push({ ligne: x, ...y }); }); };
    new Set([...Object.keys(pcVracParLot(R)), ...Object.keys((R && R.tir) || {}).filter((k) => num(R.tir[k].nb) > 0)]).forEach((id) => add(pcLotEtat(db, R, id), rpPartsLot(db, R, O, id, memo)));
    ((db && db.lotsFinis) || []).forEach((f) => { if (f && f.id && f.sourceLotId) add(pcFiniEtat(db, R, f.id), rpPartsFini(db, R, O, f, memo)); });
    Object.values((R && R.preps) || {}).forEach((p) => { if (p && p.remaining > PC_TOLERANCE_L) add({ kind: 'prep', id: p.id, code: p.code || '', cat: { nature: 'prep' }, volL: pcRond(p.remaining), nb: 0 }, rpPartsPrep(db, R, O, p.id, memo)); }); // 0.185.0-alpha.1
  }
  const lignes = L.map((x) => { const lots = (par[x.cle] || []).sort((a, b) => b.resL - a.resL);
    // jamais plus que les moûts ou les vins livrés (l'alcool d'un mutage ou le sucre d'une liqueur ne viennent pas du vendeur)
    const recu = num(x.ligne.recuHL) * 100; const enCaveL = pcRond(recu > 0 ? Math.min(recu, sum(lots, (y) => y.resL)) : sum(lots, (y) => y.resL)); return { ...x, lots, enCaveL, duL: pcRond(enCaveL * x.reste) }; });
  const v = { lignes, parLot }; RP_MEMO.set(R, { db, v }); return v;
}
const rpDuLot = (db, R, kind, id) => (rpActif(db) ? rpEtat(db, R).parLot[`${kind}:${id}`] || [] : []);
// saisie qui prend du vin sous réserve (assemblage, tirage, sortie de cave ou de flacons) : [{ ligne, codes, resL }], une ligne par contrat ; jamais un refus
const RP_OPS = ['assemblage', 'tirage', 'sortie', 'casse', 'degorgement'];
function rpAlerteSaisie(db, R, type, s) {
  if (!RP_OPS.includes(type) || !rpActif(db)) return []; const x = s || {};
  const T = opLotsVises(R, x).map((id) => ['lot', id]); if (x.finiId) T.push(['fini', x.finiId]); else if (x.sourceLotId) T.push(['lot', x.sourceLotId]); (Array.isArray(x.prepUses) ? x.prepUses : []).forEach((u) => { if (u && u.prepId && num(u.volL) > 0) T.push(['prep', u.prepId]); });
  const m = new Map(); T.forEach(([k, id]) => rpDuLot(db, R, k, id).forEach((y) => { const z = m.get(y.ligne.cle) || { ligne: y.ligne, lots: [] }; if (!z.lots.some((l) => l.id === y.id)) z.lots.push(y); m.set(y.ligne.cle, z); }));
  return [...m.values()];
}
/* ---------- relevé remis au vendeur (0.185.0-alpha.1) ---------- */
// réserves en cours ou levées d'un vendeur pour une campagne : [ligne de rpEtat]
const rpDuVendeur = (db, R, pid, a) => (rpActif(db) ? rpEtat(db, R).lignes.filter((x) => x.contrat.partenaireId === pid && x.campagne === a) : []);
const rpNature = (n) => (n === 'prep' ? 'Liqueur ou levain' : pcNatureLabel(n));
