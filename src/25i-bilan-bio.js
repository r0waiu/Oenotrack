/* =================================================================================================
   25i-bilan-bio.js — 0.192.0-alpha.1 : bilan matière par revendication et par campagne (bio, Demeter…), pour le contrôle de
   l'organisme certificateur. Toujours disponible : ce n'est pas un document expérimental.
   Demandé par les règlements (UE) 2018/848, délégué (UE) 2021/771 et d'exécution (UE) 2021/2119 (lus hors dépôt) : quantités reçues,
   utilisées, en stock et vendues, destinataires, pertes par étape, produits vendus sans la revendication, rendement de l'année et de
   la précédente.
   Tout est recalculé : le vin d'un lot est compté dans la revendication qu'il avait ce jour-là ; un déclassement ou un assemblage dans
   un vin d'une autre revendication fait passer le volume d'un compte à l'autre. Seule l'explication écrite à la main est gardée :
   db.bilansBio = [{ id: 'bb-<campagne>-<revendication>', campagneId, qualifId, note, par, le }]
   ================================================================================================= */

const BB_NOTE_MAX = 2000;
const BB_ETAPES = [['debourbage', 'Débourbage'], ['soutirage', 'Soutirages et transferts'], ['filtration', 'Filtration, centrifugation et froid'], ['assemblage', 'Assemblages et décuvages'], ['stockage', 'Mesures et stockage en cuve'], ['tirage', 'Tirage et mise en flacons'], ['degorgement', 'Dégorgement'], ['flacons', 'Casse et écarts de flacons'], ['autres', 'Autres pertes']];
const bbEtape = (op, f) => (f.kind === 'casse' ? 'flacons' : f.kind === 'jaugeage' || op.type === 'jaugeage' ? 'stockage' : { debourbage: 'debourbage', soutirage: 'soutirage', transfert: 'soutirage', filtration: 'filtration', froid: 'filtration', assemblage: 'assemblage', tirage: 'tirage', degorgement: 'degorgement' }[op.type] || 'autres');
const bbCampagnes = (db) => [...(db.campagnes || [])].filter((c) => c && isoOK(c.debut) && isoOK(c.fin)).sort((a, b) => (a.debut < b.debut ? 1 : -1));
const bbPrecedente = (db, c) => bbCampagnes(db).find((x) => x.fin < c.debut) || null;
const bbL = (x) => { const v = Math.round(num(x) * 10) / 10; return Object.is(v, -0) ? 0 : v; };
// revendication d'un lot à un moment donné : l'actuelle, sauf si un déclassement a eu lieu depuis
function bbQualifs(db, R) {
  const D = {}; (db.ops || []).filter((o) => o && o.type === 'declassement' && o.lotId && isoOK(o.date)).sort((a, b) => (a.date === b.date ? num(a.seq) - num(b.seq) : a.date < b.date ? -1 : 1)).forEach((o) => { const al = (db.alertes || []).find((a) => a && a.id === o.alerteId); const avant = (getR(db, addDays(o.date, -1)).lots[o.lotId] || {}).qualif || (al && al.from) || ''; (D[o.lotId] = D[o.lotId] || []).push({ o, avant }); });
  const q = (lotId, date, seq) => { const L = (D[lotId] || []).find((x) => x.avant && (x.o.date > date || (x.o.date === date && seq !== undefined && num(x.o.seq) > num(seq)))); return (L ? L.avant : (R.lots[lotId] || lotById(db, lotId) || {}).qualif) || 'conv'; };
  return { q, D };
}
// flacons finis d'un lot fini, à leur contenance : produits, reçus, sortis, expédiés jusqu'à une date
function bbFinis(db, R, ok) {
  const out = []; const add = (date, seq, lotId, L, quoi, x) => { if (lotId && Math.abs(L) > 1e-9 && ok(date)) out.push({ date, seq, lotId, L, quoi, ...(x || {}) }); };
  (db.ops || []).forEach((o) => { if (!o || !isoOK(o.date)) return; if (estMise(o) && num(o.nbBouteilles) > 0) add(o.date, o.seq, o.lotId, tirageVolFormats(tirageFormatsDe(o)), 'mise'); if (o.type === 'degorgement' && num(o.nb) > 0) add(o.date, o.seq, o.sourceLotId, regDegorgement(db, o).volF, 'degorgement'); if (o.type === 'reprise' && !estRemise(o)) add(o.date, o.seq, o.lotId, receptionVolL(receptionFinis(receptionFlacons(o))), 'recu', { op: o }); });
  const ops = {}; (db.ops || []).forEach((o) => { if (o) ops[o.id] = o; });
  (R.flows || []).forEach((f) => { if ((f.kind === 'casse' && f.fini) || (f.kind === 'remise' && f.finiId)) add(f.date, (ops[f.opId] || {}).seq, f.lotId, f.L, f.kind, { f, op: ops[f.opId] || {} }); });
  regExpeditions(db, ok).forEach((x) => add(x.date, 1e12, (x.f || {}).sourceLotId, -x.nb * x.L, 'expedition', { exp: x })); return out;
}
// un sens de compte vers une autre revendication
const bbVide = () => ({ recu: { kg: 0, moutL: 0, vinL: 0, flaconsL: 0, tiers: {} }, elabore: 0, presseKg: 0, presseL: 0, ouverture: { cuves: 0, lattes: 0, finis: 0 }, cloture: { cuves: 0, lattes: 0, finis: 0 }, preparations: 0, recalages: 0, excedents: 0, vendu: { L: 0, tiers: {} }, autresSorties: {}, pertes: {}, vers: {}, depuis: {}, declasses: [], ares: 0, kgParcelles: 0 });
function bilanBioCalcul(db, c) {
  if (!c || !isoOK(c.debut) || !isoOK(c.fin)) return null; const d1 = c.debut; const d2 = c.fin; const R0 = getR(db, addDays(d1, -1)); const R1 = getR(db, d2); const { q, D } = bbQualifs(db, R1); const X = {}; const g = (id) => (X[id] = X[id] || bbVide()); const dans = (d) => isoOK(d) && d >= d1 && d <= d2;
  const ops = {}; (db.ops || []).forEach((o) => { if (o && o.id) ops[o.id] = o; }); const lot = (id) => (R1.lots[id] || lotById(db, id) || {}).code || '';
  // stocks d'ouverture et de clôture
  [[R0, addDays(d1, -1), 'ouverture'], [R1, d2, 'cloture']].forEach(([R, d, k]) => { Object.values(R.portions).forEach((p) => { g(q(p.lotId, d))[k].cuves += p.vol; }); Object.values(R.tir).forEach((t) => { if (t.nb > 0) g(q(t.lotId, d))[k].lattes += drmStockLattesL(R, t); }); });
  const F = bbFinis(db, R1, (d) => isoOK(d) && d <= d2); F.forEach((x) => { if (x.date < d1) g(q(x.lotId, addDays(d1, -1))).ouverture.finis += x.L; g(q(x.lotId, d2)).cloture.finis += x.L; });
  const passe = (a, b, L) => { if (a === b || !(L > 1e-9)) return; g(a).vers[b] = (g(a).vers[b] || 0) + L; g(b).depuis[a] = (g(b).depuis[a] || 0) + L; };
  const tiers = (o, nom, x) => { const n = nom || ''; const e = (o[n] = o[n] || { nom: n, kg: 0, L: 0, nb: 0, refs: [] }); ['kg', 'L', 'nb'].forEach((k) => { e[k] += num(x[k]); }); if (x.ref && !e.refs.includes(x.ref)) e.refs.push(x.ref); };
  const vendre = (Q, L, nom, ref, nb) => { Q.vendu.L += L; tiers(Q.vendu.tiers, nom, { L, nb, ref }); }; const autre = (Q, k, L) => { Q.autresSorties[k] = (Q.autresSorties[k] || 0) + L; }; const perte = (Q, k, L) => { Q.pertes[k] = (Q.pertes[k] || 0) + L; };
  // raisins reçus, et leur surface
  const surf = {}; Object.values(R1.raisins || {}).forEach((r) => { if (!dans(r.date) || peseeRefusee(ops[r.id] || {})) return; const Q = g(r.qualifId || 'conv'); const o = ops[r.id] || {}; Q.recu.kg += num(r.kg); tiers(Q.recu.tiers, regPartenaire(db, r.apporteurId), { kg: r.kg, ref: regDocRef(o.ref, o.ref ? 'Bon' : '') });
    const pa = r.parcelleId && (db.parcelles || []).find((y) => y && y.id === r.parcelleId); if (pa && num(pa.surface) > 0) { Q.kgParcelles += num(r.kg); const s = (surf[r.qualifId || 'conv'] = surf[r.qualifId || 'conv'] || {}); s[pa.id] = num(pa.surface); } }); Object.keys(surf).forEach((k) => { g(k).ares = Object.values(surf[k]).reduce((a, b) => a + b, 0); });
  (db.ops || []).forEach((o) => { if (!o || !dans(o.date)) return;
    if (o.type === 'pressurage') { const kg = {}; (o.charges || []).forEach((x) => { const a = R1.raisins[x.apportId] || {}; const k = a.qualifId || 'conv'; kg[k] = (kg[k] || 0) + num(x.kg); }); const tot = Object.values(kg).reduce((a, b) => a + b, 0); const vol = sum(o.fractions || [], (f) => num(f.volL)); Object.keys(kg).forEach((k) => { g(k).presseKg += kg[k]; g(k).presseL += tot > 0 ? vol * kg[k] / tot : 0; }); }
    if (o.type === 'assemblage') { const qb = q(o.lotId, o.date, o.seq); (o.sources || []).forEach((s) => { const pi = s && R1.pinfo[s.portionId]; if (pi) passe(q(pi.lotId, o.date, o.seq), qb, num(s.volL)); }); }
    if (o.type === 'reprise' && !estRemise(o)) { const v = receptionVolL(receptionFlacons(o)); if (v > 0) { const Q = g(q(o.lotId, o.date, o.seq)); Q.recu.flaconsL += v; tiers(Q.recu.tiers, regPartenaire(db, o.apporteurId), { L: v, ref: regDocument(db, { op: o, ref: regRef(o) }) }); } }
    if (o.type === 'tirage') { const qt = q(o.lotId, o.date, o.seq); g(qt).preparations += sum(o.prepUses || [], (u) => num(u.volL)); (o.sources || []).forEach((s) => { const pi = s && R1.pinfo[s.portionId]; if (pi) passe(q(pi.lotId, o.date, o.seq), qt, num(s.volL)); }); if (estMise(o)) { const e = sum(o.sources || [], (s) => num(s && s.volL)) - tirageVolFormats(tirageFormatsDe(o)) + sum(o.prepUses || [], (u) => num(u.volL)); const deja = sum(R1.flows.filter((f) => f.opId === o.id && f.kind === 'perte'), (f) => Math.abs(f.L)); if (e - deja > 0.05) perte(g(qt), 'tirage', e - deja); else if (e - deja < -0.05) g(qt).excedents += deja - e; } }
    if (o.type === 'degorgement' && num(o.nb) > 0) { const t = R1.tir[o.sourceLotId]; const av = num(o.nb) * (t ? (o.format ? drmVolFormat(R1, t, o.format) : drmVolBouteille(R1, t)) : DRM_BOUTEILLE_L); const ap = regDegorgement(db, o).volF; const Q = g(q(o.sourceLotId, o.date, o.seq)); if (av > ap) perte(Q, 'degorgement', av - ap); else Q.preparations += ap - av; } });
  // vin versé dans un fût d'une autre revendication (ouillage)
  Object.keys(R1.ouillages || {}).forEach((lx) => R1.ouillages[lx].forEach((x) => { if (dans(x.date)) passe(q(x.lotId, x.date, (ops[x.opId] || {}).seq), q(lx, x.date, (ops[x.opId] || {}).seq), num(x.volL)); }));
  // mouvements rejoués
  R1.flows.forEach((f) => { if (!dans(f.date)) return; const op = ops[f.opId] || {}; const Q = g(q(f.lotId, f.date, op.seq)); const v = f.kind === 'casse' ? daFluxL(R1, f) : Math.abs(f.L); const m = norm(f.motif || op.motif || '');
    if (f.recup) { const cible = R1.lots[((db.ops || []).find((y) => y && y.lie && y.lie.origineId === op.id && y.lie.pour === 'lies') || {}).lotId]; passe(q(f.lotId, f.date, op.seq), cible ? cible.qualif : q(f.lotId, f.date, op.seq), v); return; } if (f.kind === 'entree' && f.lies) return;
    if (f.kind === 'entree' && f.remise) { const S = remiseSources(op).filter((s) => s.lotId); const L = S.map((s) => ({ a: q(s.lotId, f.date, op.seq), L: num(s.nb) * (num(s.L) || DRM_BOUTEILLE_L) })); const tot = sum(L, (s) => s.L); const b = q(f.lotId, f.date, op.seq); L.forEach((s) => { const p = tot > 0 ? Math.min(s.L, v * s.L / tot) : 0; passe(s.a, b, p); }); return; }
    if (f.kind === 'remise') { const ent = R1.flows.find((y) => y.opId === f.opId && y.kind === 'entree'); const S = R1.flows.filter((y) => y.opId === f.opId && y.kind === 'remise'); const tot = sum(S, (y) => Math.abs(y.L)); const e = v - (ent && tot > 0 ? num(ent.L) * v / tot : 0); if (e > 0.05) perte(Q, 'flacons', e); return; }
    if (f.kind === 'entree') { if (f.reprise) { Q.recu.vinL += v; tiers(Q.recu.tiers, regPartenaire(db, op.apporteurId), { L: v, ref: regDocument(db, { op, ref: regRef(op) }) }); } else if (f.mout) { Q.recu.moutL += v; const P = uniq(moutPartenaires(op).map((p) => regPartenaire(db, p.apporteurId)).filter(Boolean)).join(' + ') || regPartenaire(db, op.apporteurId); tiers(Q.recu.tiers, P, { L: v, ref: regDocument(db, { op, ref: regRef(op) }) }); } else Q.elabore += v; return; }
    if (f.kind === 'perte') { perte(Q, bbEtape(op, f), v); return; } if (f.kind === 'jaugeage') { if (op.recalage) Q.recalages += f.L; else if (f.L > 0) Q.excedents += v; else perte(Q, 'stockage', v); return; }
    if (f.kind === 'ajout') { Q.preparations += v; return; } if (f.kind === 'prelevement') { Q.preparations -= v; return; }
    if (f.kind === 'sortie') { const st = op.sousType || ''; if (f.envoi || ['distillerie', 'vinaigrerie'].includes(st)) autre(Q, 'Prestations viniques', v); else if (st === 'destruction' || /destruction/.test(m)) autre(Q, 'Destruction', v); else if (st === 'perte' || /perte|casse/.test(m)) perte(Q, 'autres', v); else if (st === 'echantillon' || st === 'consommation_interne') autre(Q, 'Échantillons et consommation interne', v); else if (st === 'envoi_prestation') autre(Q, 'Envoi en prestation', v); else vendre(Q, v, regTiersOp(db, op), regDocument(db, { op, ref: regRef(op) }), 0); return; }
    if (f.kind === 'casse') { const n = f.nature || ''; if (n === 'inventaire_plus' || f.L > 0) Q.excedents += v; else if (n === 'vente') vendre(Q, v, regTiersOp(db, op), regDocument(db, { op, ref: regRef(op) }), num(f.nb)); else if (n === 'prelevement') autre(Q, 'Échantillons et consommation interne', v); else if (n === 'destruction') autre(Q, 'Destruction', v); else perte(Q, 'flacons', v); } });
  regExpeditions(db, dans).forEach((x) => { const l = (x.f || {}).sourceLotId; if (l) vendre(g(q(l, x.date)), x.nb * x.L, x.tiers, x.doc, x.nb); });
  // déclassements décidés : tout le volume du lot ce jour-là change de compte
  Object.keys(D).forEach((l) => D[l].forEach(({ o, avant }) => { const vers = o.qualifId || ''; if (!dans(o.date) || !avant || !vers || avant === vers) return; const R = getR(db, o.date); const v = sum(Object.values(R.portions).filter((p) => p.lotId === l), (p) => p.vol) + (R.tir[l] && R.tir[l].nb > 0 ? drmStockLattesL(R, R.tir[l]) : 0) + sum(F.filter((x) => x.lotId === l && x.date <= o.date), (x) => x.L); passe(avant, vers, v); g(avant).declasses.push({ date: o.date, lot: lot(l), vers, volL: bbL(v), motif: o.notes || '' }); }));
  return X;
}
const _bilansBio = new WeakMap(); // base → { campagne: comptes }
function bbComptes(db, c) { if (!c) return null; let m = _bilansBio.get(db); if (!m) { m = {}; _bilansBio.set(db, m); } const k = `${c.id}|${c.debut}|${c.fin}`; if (!m[k]) m[k] = bilanBioCalcul(db, c); return m[k]; }
const bbRendements = (Q) => ({ litres100kg: Q && Q.presseKg > 0 ? Math.round(Q.presseL / Q.presseKg * 1000) / 10 : null, kgHa: Q && Q.ares > 0 ? Math.round(Q.kgParcelles / Q.ares * 100) : null });
const bbVariation = (a, b) => (a !== null && b !== null && b > 0 ? Math.round((a - b) / b * 1000) / 10 : null);
const bbRevendications = (db) => qualifList(db).map((x) => ({ id: x.id, label: qualifAffiche(x), bio: qualifEstBio(x) }));
// bilan d'une campagne : une fiche par revendication qui a reçu, élaboré, gardé ou vendu quelque chose
// 0.203.0-alpha.1 (audit L5-12) : ou d'une période { debut, fin } (dossier du certificateur) ; l'explication est celle de la campagne qui commence ce jour-là
function bilanBio(db, campagneId) {
  const per = campagneId && typeof campagneId === 'object' ? campagneId : null;
  const c = per ? { nom: '', ...per, id: per.id || (bbCampagnes(db).find((x) => x.debut === per.debut) || {}).id || '' } : bbCampagnes(db).find((x) => x.id === campagneId) || bbCampagnes(db)[0]; if (!c) return null; const X = bbComptes(db, c); const pr = bbPrecedente(db, c); const Y = pr ? bbComptes(db, pr) : null; const conv = 'conv'; const liste = (o) => Object.values(o).map((e) => ({ ...e, kg: Math.round(e.kg), L: bbL(e.L) })).sort((a, b) => b.L - a.L || b.kg - a.kg);
  const lignes = Object.keys(X).map((id) => {
    const Q = X[id]; const def = bbRevendications(db).find((x) => x.id === id) || { id, label: qLabel(id), bio: false }; const tot = (o) => o.cuves + o.lattes + o.finis; const S = (o) => Object.values(o).reduce((a, b) => a + num(b), 0);
    const pertes = BB_ETAPES.filter(([k]) => Q.pertes[k] > 0.05).map(([k, label]) => ({ id: k, label, L: bbL(Q.pertes[k]) })); const recuL = Q.recu.moutL + Q.recu.vinL + Q.recu.flaconsL; const entrees = recuL + Q.elabore + S(Q.depuis) + Math.max(0, Q.preparations) + Math.max(0, Q.recalages) + Q.excedents; const sorties = Q.vendu.L + S(Q.autresSorties) + S(Q.pertes) + S(Q.vers) + Math.max(0, -Q.preparations) + Math.max(0, -Q.recalages);
    const calcule = tot(Q.ouverture) + entrees - sorties; const rend = bbRendements(Q); const prec = Y && Y[id] ? bbRendements(Y[id]) : { litres100kg: null, kgHa: null }; const passages = (o) => Object.keys(o).filter((k) => o[k] > 0.05).map((k) => ({ qualifId: k, label: qLabel(k), L: bbL(o[k]) }));
    return { qualifId: id, label: def.label, bio: def.bio, recu: { kg: Math.round(Q.recu.kg), moutL: bbL(Q.recu.moutL), vinL: bbL(Q.recu.vinL), flaconsL: bbL(Q.recu.flaconsL), tiers: liste(Q.recu.tiers) }, elaboreL: bbL(Q.elabore), presseKg: Math.round(Q.presseKg), ouverture: { cuves: bbL(Q.ouverture.cuves), lattes: bbL(Q.ouverture.lattes), finis: bbL(Q.ouverture.finis), total: bbL(tot(Q.ouverture)) }, cloture: { cuves: bbL(Q.cloture.cuves), lattes: bbL(Q.cloture.lattes), finis: bbL(Q.cloture.finis), total: bbL(tot(Q.cloture)) },
      preparationsL: bbL(Q.preparations), recalagesL: bbL(Q.recalages), excedentsL: bbL(Q.excedents), vendu: { L: bbL(Q.vendu.L), tiers: liste(Q.vendu.tiers) }, autresSorties: Object.keys(Q.autresSorties).map((k) => ({ label: k, L: bbL(Q.autresSorties[k]) })), pertes, pertesL: bbL(S(Q.pertes)), vers: passages(Q.vers), depuis: passages(Q.depuis), versConvL: bbL(id === conv ? 0 : num(Q.vers[conv])), declasses: Q.declasses,
      calculeL: bbL(calcule), ecartL: bbL(tot(Q.cloture) - calcule), rendement: { ...rend, prec, varLitres: bbVariation(rend.litres100kg, prec.litres100kg), varKgHa: bbVariation(rend.kgHa, prec.kgHa) }, note: bbNote(db, c.id, id) };
  }).filter((x) => x.recu.kg || x.elaboreL || x.recu.moutL || x.recu.vinL || x.recu.flaconsL || x.ouverture.total || x.cloture.total || x.vendu.L || x.depuis.length || x.vers.length).sort((a, b) => (a.bio === b.bio ? rang(b.qualifId) - rang(a.qualifId) : a.bio ? -1 : 1));
  return { campagne: c, precedente: pr, lignes, drmManuelle: (db.drmSorties || []).some((x) => { const f = x && drmFinPeriode(db, x.periode); return f && f >= c.debut && f <= c.fin; }) };
}
// compte écrit poste par poste : [libellé, volume en litres, nature]
function bbCompte(x) {
  const L = [['Stock d’ouverture', x.ouverture.total, 'stock']]; const p = (l, v, s) => { if (Math.abs(v) > 0.05) L.push([l, v, s || (v > 0 ? 'plus' : 'moins')]); };
  p('Vin et moût élaborés (pressurages)', x.elaboreL); p('Moûts reçus', x.recu.moutL); p('Vins reçus', x.recu.vinL); p('Flacons reçus', x.recu.flaconsL); x.depuis.forEach((d) => p(`Venu d’une autre revendication : ${d.label}`, d.L)); p('Préparations ajoutées ou prélevées', x.preparationsL); p('Recalages tracés (encuvage, mutage, enrichissement)', x.recalagesL); p('Excédents constatés', x.excedentsL);
  p('Vendu', -x.vendu.L); x.autresSorties.forEach((d) => p(d.label, -d.L)); x.pertes.forEach((d) => p(`Pertes : ${d.label}`, -d.L)); x.vers.forEach((d) => p(`Passé dans une autre revendication : ${d.label}`, -d.L)); L.push(['Stock calculé', x.calculeL, 'stock'], ['Stock de clôture', x.cloture.total, 'stock'], ['Écart non expliqué', x.ecartL, 'ecart']); return L;
}
// tableaux du bilan pour un dossier remis (certificateur bio, Demeter) : résumé de toutes les revendications, puis le compte de chaque revendication bio
function bbTables(db, debut, fin) {
  const B = isoOK(debut) && isoOK(fin) && debut <= fin ? bilanBio(db, { debut, fin }) : null; const L = B ? B.lignes : []; const h = (l) => Math.round(num(l)) / 100; const bio = L.filter((x) => x.bio);
  const plus = (x) => sum(bbCompte(x).filter((y) => y[2] === 'plus'), (y) => y[1]); const moins = (x) => -sum(bbCompte(x).filter((y) => y[2] === 'moins'), (y) => y[1]); const rend = (r) => (r.litres100kg === null ? '' : r.litres100kg);
  return [{ titre: 'Entrées, sorties et stock par revendication', titres: ['Revendication', 'Raisins reçus (kg)', 'Stock d’ouverture (hL)', 'Entrées (hL)', 'Sorties et pertes (hL)', 'Stock de clôture (hL)', 'Écart non expliqué (hL)', 'Rendement (L/100 kg)', 'Année précédente (L/100 kg)'], vide: 'Aucun mouvement sur la période.',
    lignes: L.map((x) => [x.label, x.recu.kg || '', h(x.ouverture.total), h(plus(x)), h(moins(x)), h(x.cloture.total), h(x.ecartL), rend(x.rendement), rend(x.rendement.prec)]) },
  ...(L.length && !bio.length ? [{ titre: 'Revendications bio', titres: ['Revendication', 'Poste', 'Volume (hL)'], lignes: [], vide: 'Aucun raisin ni vin bio sur la période.' }] : []),
  ...bio.flatMap((x) => [{ titre: `Compte détaillé : ${x.label}`, titres: ['Poste', 'Volume (hL)'], lignes: bbCompte(x).map((y) => [y[0], h(y[1])]) },
    ...(x.recu.tiers.length ? [{ titre: `Reçu de : ${x.label}`, titres: ['Fournisseur ou apporteur', 'Raisins (kg)', 'Volume (hL)', 'Documents'], lignes: x.recu.tiers.map((t) => [t.nom || 'Votre récolte ou non indiqué', t.kg || '', t.L ? h(t.L) : '', t.refs.join(' ; ')]) }] : []),
    ...(x.vendu.tiers.length ? [{ titre: `Vendu à : ${x.label}`, titres: ['Destinataire', 'Volume (hL)', 'Flacons', 'Documents'], lignes: x.vendu.tiers.map((t) => [bbTiersNom(t), h(t.L), t.nb || '', t.refs.join(' ; ')]) }] : []),
    ...(x.declasses.length ? [{ titre: `Déclassements : ${x.label}`, titres: ['Date', 'Lot', 'Vers', 'Volume (hL)', 'Motif'], lignes: x.declasses.map((d) => [d.date, d.lot, qLabel(d.vers), h(d.volL), d.motif]) }] : []),
    ...(x.note ? [{ titre: `Explication : ${x.label}`, titres: ['Explication de l’exploitation'], lignes: [[x.note]] }] : [])])];
}
// phrases qui expliquent la différence entre ce qui est entré et ce qui reste ou a été vendu
function bbExplications(x) {
  const E = []; if (x.pertesL > 0.05) E.push(`Pertes de l’année : ${fmtL(x.pertesL)}.`); if (x.versConvL > 0.05) E.push(`Passé en conventionnel : ${fmtL(x.versConvL)}.`); if (x.rendement.varLitres !== null) E.push(`Rendement au pressurage : ${fmt(x.rendement.litres100kg, 1)} L pour 100 kg, contre ${fmt(x.rendement.prec.litres100kg, 1)} l’année précédente.`); if (x.rendement.varKgHa !== null) E.push(`Rendement à la vigne : ${fmt(x.rendement.kgHa)} kg/ha, contre ${fmt(x.rendement.prec.kgHa)} l’année précédente.`);
  E.push(Math.abs(x.ecartL) > 1 ? `Écart de ${fmtL(Math.abs(x.ecartL))} entre le compte et le stock : à expliquer.` : 'Le compte retrouve le stock de clôture.'); return E;
}
const bbNoteDe = (db, cid, qid) => (Array.isArray(db && db.bilansBio) ? db.bilansBio : []).find((x) => x && x.campagneId === cid && x.qualifId === qid) || null;
const bbNote = (db, cid, qid) => (bbNoteDe(db, cid, qid) || {}).note || '';
function bbNoteSet(db, cid, qid, note, uid) {
  if (!(db.campagnes || []).some((c) => c && c.id === cid)) return fail('Campagne introuvable.'); if (!qid) return fail('Revendication introuvable.'); const n = String(note || '').trim().slice(0, BB_NOTE_MAX); const L = Array.isArray(db.bilansBio) ? db.bilansBio : []; const id = `bb-${cid}-${qid}`; const reste = L.filter((x) => x && x.id !== id);
  db.bilansBio = n ? [...reste, { ...(bbNoteDe(db, cid, qid) || {}), id, campagneId: cid, qualifId: qid, note: n, par: uid || '', le: new Date().toISOString() }] : reste; return okr();
}
const bbTiersNom = (x) => x.nom || 'Destinataire non indiqué';
// feuilles d'un tableur : résumé, puis une feuille par sujet
function bbFeuilles(db, B, ids) {
  const L = B.lignes.filter((x) => !ids || ids.includes(x.qualifId)); const h = (l) => Math.round(num(l)) / 100; const v = (x) => (x === null ? '' : x);
  return [
    { nom: 'Bilan', lignes: [[`Bilan matière par revendication — campagne ${B.campagne.nom}`], [(db.entreprise || {}).nom || ''], [], ['Revendication', 'Raisins reçus (kg)', 'Moûts reçus (hL)', 'Vins reçus (hL)', 'Élaboré (hL)', 'Stock d’ouverture (hL)', 'Stock de clôture (hL)', 'Vendu (hL)', 'Pertes (hL)', 'Passé en conventionnel (hL)', 'Rendement (L/100 kg)', 'Année précédente (L/100 kg)', 'Rendement (kg/ha)', 'Année précédente (kg/ha)', 'Écart non expliqué (hL)', 'Explication'], ...L.map((x) => [x.label, x.recu.kg, h(x.recu.moutL), h(x.recu.vinL + x.recu.flaconsL), h(x.elaboreL), h(x.ouverture.total), h(x.cloture.total), h(x.vendu.L), h(x.pertesL), h(x.versConvL), v(x.rendement.litres100kg), v(x.rendement.prec.litres100kg), v(x.rendement.kgHa), v(x.rendement.prec.kgHa), h(x.ecartL), x.note])] },
    { nom: 'Compte', lignes: [['Revendication', 'Poste', 'Volume (hL)'], ...L.flatMap((x) => bbCompte(x).map((y) => [x.label, y[0], h(y[1])]))] },
    { nom: 'Fournisseurs', lignes: [['Revendication', 'Fournisseur ou apporteur', 'Raisins (kg)', 'Volume (hL)', 'Documents'], ...L.flatMap((x) => x.recu.tiers.map((t) => [x.label, t.nom || 'Votre récolte ou non indiqué', t.kg, h(t.L), t.refs.join(' ; ')]))] },
    { nom: 'Destinataires', lignes: [['Revendication', 'Destinataire', 'Volume (hL)', 'Flacons', 'Documents'], ...L.flatMap((x) => x.vendu.tiers.map((t) => [x.label, bbTiersNom(t), h(t.L), t.nb || '', t.refs.join(' ; ')]))] },
    { nom: 'Déclassements', lignes: [['Date', 'Lot', 'De', 'Vers', 'Volume (hL)', 'Motif'], ...L.flatMap((x) => x.declasses.map((d) => [fmtDate(d.date), d.lot, x.label, qLabel(d.vers), h(d.volL), d.motif]))] },
  ];
}
