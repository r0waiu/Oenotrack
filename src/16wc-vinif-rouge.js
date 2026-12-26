/* ============ VINIFICATION EN ROUGE : ENCUVAGE, ÉCOULAGE, PRESSURAGE DES MARCS (0.53.0-alpha.1) ============
   Choix validés par l'exploitation : « lot de vendange en cuve » saisi depuis le Pressoir ; volume estimé par un rendement PAR CÉPAGE
   (L de jus pour 100 kg, « à vérifier ») ; deux lots distincts, vin de goutte (écoulage) et vin de presse (pressurage des marcs) ;
   l'écart entre le volume estimé et les volumes mesurés est RECALÉ et TRACÉ (jaugeage créé d'office, jamais compté comme une perte).
   Opérations existantes, rejouées par toutes les versions :
   - encuvage = `pressurage` + sousType `encuvage` : les apports (pesées) entrent, un lot « vendange » (fraction `vendange`) va en cuve
     avec le volume estimé (op.encuvage = { rendements, kg, volEstimeL }) ; le lot parent (marc pressé) garde la traçabilité ;
   - écoulage = `assemblage` + sousType `ecoulage` : volume de goutte MESURÉ pris dans la cuve de vendange → nouveau lot (fraction
     `goutte`, type `goutte`) ; si la goutte dépasse le volume estimé restant, jaugeage de recalage juste avant (op.recalageId) ;
   - pressurage des marcs = `assemblage` + sousType `pressurage_marcs` : jaugeage de recalage de la vendange au volume de presse
     mesuré, puis tout le reste → nouveau lot (fraction `presse`, type `presse`) : la cuve de vendange est vide.
   Une version antérieure voit un pressurage, des assemblages et des jaugeages ; les champs nouveaux sont gardés. */
const ROUGE_RENDEMENT_DEFAUT = 75; // L / 100 kg, à vérifier
const ROUGE_FRACTIONS = [{ id: 'vendange', label: 'Vendange en cuve', role: 'autre' }, { id: 'goutte', label: 'Vin de goutte', role: 'goutte' }, { id: 'presse', label: 'Vin de presse', role: 'presse' }];
const ROUGE_RECALAGE_MOTIF = 'Recalage de l’estimation de l’encuvage';
// rendement d'encuvage d'un cépage (L / 100 kg) : réglé dans Paramètres › Calculs œnologiques, sinon 75 (à vérifier)
const rougeRendements = (db) => ((db && db.settings && db.settings.rendementsEncuvage) || {});
const rougeRendement = (db, cepageId) => { const v = num(rougeRendements(db)[cepageId]); return v > 0 ? v : ROUGE_RENDEMENT_DEFAUT; };
function rougeRendementSet(db, cepageId, v) {
  if (!cepageId) return fail('Cépage requis.'); db.settings = db.settings || {}; const R = { ...rougeRendements(db) };
  if (v === '' || v == null) delete R[cepageId]; else { const n = num(v); if (!(n >= 30 && n <= 95)) return fail('Rendement d’encuvage entre 30 et 95 L pour 100 kg.'); R[cepageId] = n; }
  db.settings.rendementsEncuvage = R; return okr();
}
// fractions « vendange », « goutte », « presse » ajoutées une fois à la liste (hors pressurage)
function rougeFractionsAssurer(db) {
  db.lists = db.lists || {}; if (!Array.isArray(db.lists.fractions)) db.lists.fractions = clone(typeof dlFr0 === 'function' && Array.isArray(dlFr0(db)) ? dlFr0(db) : (db.lists.fractions || []));
  ROUGE_FRACTIONS.forEach((f) => { if (!db.lists.fractions.some((x) => x && x.id === f.id)) db.lists.fractions.push({ id: f.id, label: f.label, suffix: f.id === 'goutte' ? 'G' : f.id === 'presse' ? 'P' : 'V', pressurage: false, role: f.role }); });
}
// code de lot déjà pris (sauf les lots de l'opération modifiée ; règle de codification « aucune unicité » respectée)
const rougeCodePris = (db, stade, date, code, sauf) => !(typeof codifUnicite === 'function' && codifUnicite(db, stade, date) === 'aucune') && codePrisEtape(db, stade, code, sauf || []); // 0.127.0-alpha.1 : à la même étape seulement
const estEncuvage = (o) => !!o && o.type === 'pressurage' && o.sousType === 'encuvage';
const estEcoulage = (o) => !!o && o.type === 'assemblage' && o.sousType === 'ecoulage';
const estPresseMarcs = (o) => !!o && o.type === 'assemblage' && o.sousType === 'pressurage_marcs';
// estimation : Σ kg × rendement du cépage de l'apport
function encuvageEstimation(db, R, charges, rendements) {
  let kg = 0; let vol = 0; const parCep = {};
  (charges || []).forEach((c) => { const r = R.raisins[c.apportId]; if (!r || !(num(c.kg) > 0)) return; const k = num(c.kg); kg += k; const rp = apportRepartition(r, k); // 0.71.0-alpha.1 : complantation → kilos à parts égales, rendement de chaque cépage
    Object.keys(rp).forEach((cp) => { const rd = num((rendements || {})[cp]) > 0 ? num(rendements[cp]) : rougeRendement(db, cp); vol += (rp[cp] * rd) / 100; parCep[cp] = rd; }); });
  return { kg, volL: Math.round(vol * 10) / 10, rendements: parCep };
}
// 0.203.0-alpha.1 (audit L6c-07, L4-14) : couleur du vin d'après les cépages mis en cuve — raisins blancs, gris ou roses seulement → blanc (vin
// orange compris), sinon rouge ; proposée, toujours modifiable (rosé de macération). Avant : « rouge » pour tout encuvage.
const ENCUVAGE_CEPAGES_CLAIRS = ['B', 'G', 'Rs'];
function encuvageCouleur(db, R, charges) {
  const C = uniq((charges || []).flatMap((c) => { const r = c && num(c.kg) > 0 ? R.raisins[c.apportId] : null; return r ? apportCepages(r) : []; }).filter(Boolean));
  const lettre = (id) => { const c = ((db.lists && db.lists.cepages) || []).find((x) => x && x.id === id); return cepageCouleurCdc(c ? c.label : id === 'chard' ? 'Chardonnay' : id); };
  return C.length && C.every((id) => ENCUVAGE_CEPAGES_CLAIRS.includes(lettre(id))) && couleurDef(db, 'blanc') ? 'blanc' : 'rouge';
}
// couleur corrigée à l'encuvage : les lots de goutte et de presse déjà tirés de cette cuve la suivent (seulement ceux qui avaient la même)
function encuvageCouleurSuivre(db, lotId, avant, apres) {
  let n = 0; if (!lotId || !avant || avant === apres) return n;
  (db.ops || []).forEach((o) => { if (!(estEcoulage(o) || estPresseMarcs(o)) || o.couleur !== avant || !(o.sources || []).some((x) => x.lotId === lotId)) return;
    o.couleur = apres; const l = (db.lots || []).find((x) => x && x.id === o.lotId && x.opId === o.id); if (l && l.couleur === avant) l.couleur = apres; n += 1; });
  return n;
}
// s : { date, heure, charges [{ apportId, kg }], contenantId, couleur, rendements { cepageId: L/100 kg }, code, designation, millesime, qualifId, operateurs, notes }
function encuvageSpec(db, R, s) {
  if (!isoOK(s.date)) return { error: 'Date invalide.', champ: 'date' };
  const C = (s.charges || []).filter((c) => c && c.apportId && num(c.kg) > 0); if (!C.length) return { error: 'Choisissez les pesées (apports) et les kilos mis en cuve.', champ: 'charges' };
  for (const c of C) { const r = R.raisins[c.apportId]; if (!r) return { error: 'Apport de vendange introuvable à cette date.', champ: 'charges' }; if (num(c.kg) > r.kg - r.used + 0.5) return { error: `Apport du ${fmtDate(r.date)} : ${fmt(num(c.kg))} kg demandés, ${fmt(r.kg - r.used)} kg disponibles.`, champ: 'charges' }; }
  if (!s.contenantId || !(db.contenants || []).some((k) => k.id === s.contenantId)) return { error: 'Choisissez la cuve de vendange.', champ: 'contenantId' };
  const code = String(s.code || '').trim(); if (!code) return { error: 'Indiquez le code du lot de vendange.', champ: 'code' };
  for (const k of Object.keys(s.rendements || {})) { const v = num(s.rendements[k]); if (!(v >= 30 && v <= 95)) return { error: 'Rendement d’encuvage entre 30 et 95 L pour 100 kg.', champ: 'rendements' }; }
  const est = encuvageEstimation(db, R, C, s.rendements); if (!(est.volL > 0)) return { error: 'Volume estimé nul.', champ: 'charges' };
  if (s.couleur && !couleurDef(db, s.couleur)) return { error: 'Choisissez la couleur du vin.', champ: 'couleur' };
  const qs = C.map((c) => (R.raisins[c.apportId] || {}).qualifId).filter(Boolean);
  const spec = { type: 'pressurage', sousType: 'encuvage', date: s.date, heure: s.heure || '', charges: C.map((c) => ({ apportId: c.apportId, kg: num(c.kg) })), couleur: s.couleur || encuvageCouleur(db, R, C), stade: s.stade || '',
    parentSpec: { code: `${code}-M`, designation: `${String(s.designation || code).trim()} – marc`, millesime: s.millesime || String(s.date).slice(0, 4), qualifId: s.qualifId || (qs.length ? minQualif(qs) : 'conv') },
    fractions: [{ fractionId: 'vendange', contenantId: s.contenantId, volL: est.volL, code }], encuvage: { rendements: est.rendements, kg: est.kg, volEstimeL: est.volL },
    operateurs: Array.isArray(s.operateurs) ? s.operateurs : [], notes: String(s.notes || '').slice(0, 1000) };
  if (!spec.stade) delete spec.stade;
  return { spec };
}
function encuvageSave(db, s, editId, opts) {
  const old = editId ? (db.ops || []).find((o) => o.id === editId) : null; if (editId && !estEncuvage(old)) return fail('Encuvage introuvable.');
  const R0 = isoOK(s.date) ? replayAvant(db, { date: s.date, seq: opSeqPour(db, s, old) }, old ? [editId] : []) : replay(old ? { ...db, ops: db.ops.filter((o) => o.id !== editId) } : db); // 0.58.0-alpha.2 : état juste avant l'encuvage
  s = { ...s, couleur: s.couleur || (old && old.couleur) || '' }; // 0.203.0-alpha.1 : saisie sans couleur = couleur d'avant, sinon d'après les cépages
  const x = encuvageSpec(db, R0, s); if (x.error) return fail(x.error, { champ: x.champ });
  if (rougeCodePris(db, 'vendange_cuve', s.date, x.spec.fractions[0].code, old ? [old.parentLotId, ...(old.fractions || []).map((f) => f.lotId)] : [])) return fail(`Le code de lot « ${x.spec.fractions[0].code} » existe déjà.`, { champ: 'code' }); // 0.62.0-alpha.1 : unicité de la règle « vendange_cuve »
  { const of = old && (old.fractions || [])[0]; const k = codifTraceSaisie(db, 'vendange_cuve', codifCtxEncuvage(db, s, old), x.spec.fractions[0].code, s.codifChoix, of ? (db.lots || []).find((l) => l && l.id === of.lotId) : null); if (k) x.spec.fractions[0].codif = k; }
  formPropreSpec(db, x.spec, 'encuvage', 'encuvage', s, old); // 0.115.0-alpha.1 : champs personnalisés
  rougeFractionsAssurer(db); const avant = old ? old.couleur : ''; const lotV = old ? ((old.fractions || [])[0] || {}).lotId : '';
  const r = opSave(db, x.spec, editId, opts); if (r.ok && old) { const n = encuvageCouleurSuivre(db, lotV, avant, x.spec.couleur); if (n) r.couleurSuivie = n; } return r;
}
// vendanges en cuve (portions des lots de fraction « vendange » encore pleines)
function vendangesEnCuve(db, R) {
  return Object.values(R.portions || {}).filter((p) => p.vol > 0.05 && R.lots[p.lotId] && R.lots[p.lotId].fractionId === 'vendange').map((p) => ({ portion: p, lot: R.lots[p.lotId], encuvage: (db.ops || []).find((o) => estEncuvage(o) && (o.fractions || []).some((f) => f.lotId === p.lotId)) || null }));
}
// écoulage / pressurage des marcs : s = { date, heure, portionId, volL (mesuré), destId, code, designation, operateurs, notes }
function rougeSortieSave(db, s, sousType, editId, opts) {
  const old = editId ? (db.ops || []).find((o) => o.id === editId) : null; if (editId && !(old && old.sousType === sousType)) return fail('Opération introuvable.');
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' });
  const seqM = opSeqPour(db, s, old, old ? [old.recalageId] : []); const R0 = replayAvant(db, { date: s.date, seq: seqM }, old ? [editId, old.recalageId] : []); // 0.58.0-alpha.2 : état juste avant l'opération (avant : fin de journée)
  const p = R0.portions[s.portionId]; if (!p || !(R0.lots[p.lotId] && R0.lots[p.lotId].fractionId === 'vendange')) return fail('Choisissez une cuve de vendange.', { champ: 'portionId' });
  const v = num(s.volL); if (!(v > 0)) return fail(sousType === 'ecoulage' ? 'Indiquez le volume de vin de goutte mesuré.' : 'Indiquez le volume de vin de presse mesuré.', { champ: 'volL' });
  if (!s.destId || !(db.contenants || []).some((k) => k.id === s.destId)) return fail('Choisissez la cuve de destination.', { champ: 'destId' });
  if (s.destId === p.contenantId) return fail('La cuve de destination doit être une autre cuve.', { champ: 'destId' });
  const code = String(s.code || '').trim(); if (!code) return fail('Indiquez le code du lot.', { champ: 'code' });
  const goutte = sousType === 'ecoulage'; const stadeC = goutte ? 'goutte' : 'presse'; // 0.62.0-alpha.1 : règles « goutte » et « presse »
  if (rougeCodePris(db, stadeC, s.date, code, old ? [old.lotId] : [])) return fail(`Le code de lot « ${code} » existe déjà.`, { champ: 'code' });
  const trace = codifTraceSaisie(db, stadeC, codifCtxRougeSortie(db, R0, s, sousType, old), code, s.codifChoix, old ? (db.lots || []).find((l) => l && l.id === old.lotId) : null);
  // recalage tracé : écoulage plus grand que le volume estimé restant, ou pressurage (la vendange est vidée exactement)
  const recale = goutte ? v > p.vol + 0.05 : Math.abs(v - p.vol) > 0.05;
  const opsAvant = db.ops.slice(); // 0.58.0-alpha.2 : rien n'est changé si l'enregistrement est refusé
  if (old && old.recalageId) db.ops = db.ops.filter((o) => o.id !== old.recalageId);
  let recalageId = '';
  if (recale) { const r = opSave(db, { type: 'jaugeage', sousType: 'recalage_encuvage', date: s.date, heure: s.heure || '', portionId: s.portionId, volMesure: v, motif: ROUGE_RECALAGE_MOTIF, recalage: { avantL: Math.round(p.vol * 10) / 10, pour: sousType }, operateurs: Array.isArray(s.operateurs) ? s.operateurs : [] }); if (!r.ok) return r; recalageId = r.op.id;
    if (old) { const i = db.ops.findIndex((o) => o.id === recalageId); const j = db.ops.findIndex((o) => o.id === old.id); const rec = db.ops[i]; rec.seq = opSeqAvant(db, s.date, seqM, [rec.id, old.id]); if (i > j) { db.ops.splice(i, 1); db.ops.splice(j, 0, rec); } } }
  rougeFractionsAssurer(db);
  const spec = { type: 'assemblage', sousType, date: s.date, heure: s.heure || '', sources: [{ portionId: s.portionId, lotId: p.lotId, volL: v }], destId: s.destId, couleur: R0.lots[p.lotId].couleur || 'rouge', pertes: [], lignes: [], prepUses: [],
    lotSpec: { code, designation: String(s.designation || '').trim() || `${(R0.lots[p.lotId] || {}).designation || ''} – ${goutte ? 'vin de goutte' : 'vin de presse'}`, millesime: (R0.lots[p.lotId] || {}).millesime, type: goutte ? 'goutte' : 'presse', fractionId: goutte ? 'goutte' : 'presse', ...(trace ? { codif: trace } : {}) },
    ...(recalageId ? { recalageId } : {}), operateurs: Array.isArray(s.operateurs) ? s.operateurs : [], notes: String(s.notes || '').slice(0, 1000) };
  if (!goutte) { const e = marcsPoser(spec, s, old); if (e) { db.ops = opsAvant; return e; } } // 0.199.0-alpha.1 : marcs de raisin sortis
  formPropreSpec(db, spec, sousType, 'rouge_sortie', s, old); // 0.115.0-alpha.1 : champs personnalisés
  const r = opSave(db, spec, editId, opts); if (!r.ok) db.ops = opsAvant; return r;
}
const ecoulageSave = (db, s, editId, opts) => rougeSortieSave(db, s, 'ecoulage', editId, opts);
const presseMarcsSave = (db, s, editId, opts) => rougeSortieSave(db, s, 'pressurage_marcs', editId, opts);
// suppression d'un écoulage ou d'un pressurage des marcs : son recalage part avec lui
function rougeOpSupprimer(db, id, opts) { // 0.58.0-alpha.2 : opts.forcer (éléments rattachés aux lots, confirmés)
  const op = (db.ops || []).find((o) => o.id === id); if (!op) return fail('Opération introuvable.');
  const rec = op.recalageId ? (db.ops || []).find((o) => o.id === op.recalageId) : null;
  if (rec) { const dep = dependentsOf(db, rec).filter((o) => o.id !== id); if (dep.length) return fail(`Suppression impossible : ${dep.length} opération(s) sur la cuve de vendange suivent (${dep.slice(0, 2).map((o) => `${opNom(o)} du ${fmtDate(o.date)}`).join(', ')}). Supprimez-les d’abord.`); }
  const r = opDelete(db, id, opts); if (!r.ok) return r; if (rec && db.ops.some((o) => o.id === rec.id)) { const r2 = opDelete(db, rec.id, opts); if (!r2.ok) return r2; } return okr();
}
// bilan d'un encuvage : kg, volume estimé, goutte, presse, recalages, rendement réel (L / 100 kg)
function rougeBilan(db, R, encuvageId) {
  const e = (db.ops || []).find((o) => o.id === encuvageId && estEncuvage(o)); if (!e) return null; const lotV = ((e.fractions || [])[0] || {}).lotId;
  const sorties = (db.ops || []).filter((o) => (estEcoulage(o) || estPresseMarcs(o)) && (o.sources || []).some((x) => x.lotId === lotV));
  const goutte = sum(sorties.filter(estEcoulage), (o) => sum(o.sources, (x) => num(x.volL))); const presse = sum(sorties.filter(estPresseMarcs), (o) => sum(o.sources, (x) => num(x.volL)));
  const kg = num((e.encuvage || {}).kg) || sum(e.charges, (c) => num(c.kg)); const est = num((e.encuvage || {}).volEstimeL);
  const reste = (R && R.lotVol && R.lotVol[lotV]) || 0; const fini = sorties.some(estPresseMarcs) && reste < 0.05;
  return { op: e, lotId: lotV, kg, estimeL: est, goutteL: goutte, presseL: presse, totalL: goutte + presse, ecartL: fini ? goutte + presse - est : null, rendementReel: fini && kg > 0 ? Math.round(((goutte + presse) / kg) * 1000) / 10 : null, pctPresse: goutte + presse > 0 ? Math.round((presse / (goutte + presse)) * 1000) / 10 : null, termine: fini, resteL: reste };
}
// le Pressoir montre l'encuvage si l'exploitation produit des rouges (ou des rosés), ou si un encuvage existe déjà
const profilVeutRouge = (db) => { const t = (((db || {}).settings || {}).profilViticole || {}).types || []; return t.includes('rouge') || t.includes('rose') || (typeof champagneRoseActif === 'function' && champagneRoseActif(db)) || (db.ops || []).some(estEncuvage); }; // 0.63.0-alpha.1 : Champagne rosé
