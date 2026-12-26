/* 16yfa-comptes-relies.js — 0.138.0-alpha.1 : comptes des partenaires reliés aux opérations
   (demande de l'exploitation : « Comptes reliés » ; choix validés : case dans le formulaire, cochée d'office ; réception de vin, entrée de moûts,
   expédition en vrac et flacons ; lot reçu attribué d'office ; ventes de flacons de la DRM déduites ; attribution d'une partie d'un lot)

   - une opération (ou une mise en carton) qui concerne un client porte `compte = { actif, partenaireId? }` (partenaireId : expédition et
     mise en carton, où le client n'est pas un champ de l'opération) ; actif → ses mouvements de compte sont créés, corrigés et retirés avec
     elle : `comptesMouvements[].lie = { kind: 'op' | 'hab', id, rang }`, attributions `comptesAttributions[].lie` de même ;
   - une opération d'avant (sans `compte`) n'est jamais reliée d'office : un mouvement saisi à part la décrit peut-être déjà ;
   - jamais un compte négatif : l'opération est refusée sous le champ `compte` ;
   - transfert d'un client à un autre = deux cessions (du client, au client) reliées par `transfert = { id, de, vers }`, lues par toutes les
     versions ;
   - ventes de flacons saisies dans la DRM : déduites des lots finis du même produit, les plus anciens d'abord, ceux d'aucun client d'abord ;
   - relevé d'un client en tableur. */

/* ---------- protections ---------- */
// message si le mouvement ne se modifie pas seul : '' sinon
function pcMouvProtege(db, m) {
  if (!m) return '';
  if (m.lie && m.lie.id) {
    if (m.lie.kind === 'hab') { const h = ((db && db.habillages) || []).find((x) => x && x.id === m.lie.id); if (h) return `Ce mouvement a été créé par la mise en carton ${h.code || ''} du ${fmtDate(h.date)} : modifiez cette mise en carton.`; }
    else { const o = ((db && db.ops) || []).find((x) => x && x.id === m.lie.id); if (o) return `Ce mouvement a été créé par « ${opNom(o)} » du ${fmtDate(o.date)} : modifiez cette opération.`; }
  }
  if (m.transfert && m.transfert.id) return 'Ce mouvement fait partie d’un transfert entre deux clients : modifiez ou supprimez le transfert.';
  return '';
}
const pcMouvsLies = (db, kind, id) => (id ? pcMouvements(db).filter((m) => m.lie && m.lie.kind === kind && m.lie.id === id) : []);
const pcAttrsLiees = (db, kind, id) => (id ? pcAttributions(db).filter((a) => a.lie && a.lie.kind === kind && a.lie.id === id) : []);

/* ---------- réglage de l'opération ---------- */
function pcCompteNormOp(c) {
  if (!c || typeof c !== 'object') return null;
  const o = { actif: c.actif === true }; const pid = String(c.partenaireId || '').trim(); if (pid) o.partenaireId = pid;
  return o;
}
const pcOpCompteActif = (o) => !!(o && o.compte && o.compte.actif === true);
// clients concernés par une opération (ou une saisie) : partenaires marqués « client » ; [] si l'option est désactivée
function pcOpClients(db, o) {
  if (!o || !pcActif(db)) return [];
  let ids = [];
  if (o.type === 'reprise') ids = [o.apporteurId];
  else if (o.type === 'entree_mout') ids = uniq((o.entrees || []).flatMap((e) => (e ? ligneApporteurs(e, o).map((a) => a.id) : [])).concat(o.apporteurId ? [o.apporteurId] : []));
  else if (o.type === 'casse') ids = [(o.sortie || {}).destinataireId || (o.compte || {}).partenaireId];
  else if (o.type === 'sortie' || o.type === 'carton') ids = [(o.compte || {}).partenaireId];
  return uniq(ids.filter(Boolean)).filter((id) => pcClient(pcPartenaire(db, id)));
}
// le formulaire propose-t-il la case ? (expédition et carton : toujours, avec le choix du client, s'il y a des clients)
const pcOpProposable = (db, type) => pcActif(db) && ['reprise', 'entree_mout', 'casse', 'sortie', 'carton'].includes(type) && pcClients(db).length > 0;

// état de la case du formulaire : undefined (jamais touchée) = cochée pour une nouvelle saisie, décochée pour une saisie d'avant
const pcCaseCochee = (f, old) => (f && f.compte !== undefined && f.compte !== null ? f.compte.actif === true : f && f.compte === null ? false : !old);
// réglage `compte` à enregistrer avec la saisie : undefined = ne rien écrire (aucun client, saisie d'avant jamais reliée)
function pcOpSpecCompte(db, type, f, spec, old) {
  if (!pcActif(db) || !['reprise', 'entree_mout', 'sortie', 'casse'].includes(type)) return undefined;
  const pid = f && f.compte && f.compte.partenaireId ? f.compte.partenaireId : '';
  const c = { actif: pcCaseCochee(f, old), ...(pid ? { partenaireId: pid } : {}) };
  const cand = pcOpClients(db, { ...spec, type, compte: c });
  if (!cand.length) return old && old.compte ? { actif: false } : undefined;
  // jamais relié et case jamais touchée : rien d’écrit
  if (!c.actif && !(old && old.compte) && !(f && f.compte)) return undefined;
  return c;
}
/* ---------- mouvements et attributions voulus ---------- */
const pcOpMotif = (o) => `${opNom(o)} du ${fmtDate(o.date)}`;
const pcHabMotif = (h) => `Mise en carton ${h.code || ''} du ${fmtDate(h.date)}`.replace(/\s+/g, ' ');
const pcPiece = (...L) => String(L.find((x) => x && String(x).trim()) || '').trim().slice(0, 80);
// effets d'une opération : { mouvs: [{ partenaireId, type, cat, volL, nb?, rang, lotIds }], attrs: [{ partenaireId, kind, id, volL? }] }
function pcOpEffets(db, R, o) {
  const out = { mouvs: [], attrs: [] }; if (!pcActif(db) || !pcOpCompteActif(o)) return out;
  const clients = pcOpClients(db, o); if (!clients.length) return out;
  const piece = pcPiece(o.ref, (o.sortie || {}).ref); const mv = (x) => out.mouvs.push({ ...x, date: o.date, motif: pcOpMotif(o), ...(piece ? { piece } : {}) });
  if (o.type === 'reprise') {
    const pid = clients[0]; const F = Array.isArray(o.flacons) && o.flacons.length ? receptionFlacons(o) : [];
    if (F.length) {
      const lat = receptionSurLattes(F); const fin = receptionFinis(F);
      if (lat.length && o.lotId) { const e = pcLotEtat(db, R, o.lotId); if (e) { mv({ partenaireId: pid, type: 'confie', cat: { ...e.cat, nature: 'tirage' }, volL: pcRond(receptionVolL(lat)), rang: 'lattes', lotIds: [o.lotId] }); if (!o.lotPartage) out.attrs.push({ partenaireId: pid, kind: 'lot', id: o.lotId }); } }
      if (fin.length && o.lotFiniId) { const e = pcFiniEtat(db, R, o.lotFiniId); if (e) { mv({ partenaireId: pid, type: 'confie', cat: e.cat, volL: pcRond(receptionVolL(fin)), nb: receptionNb(fin), rang: 'finis', lotIds: [o.lotFiniId] }); out.attrs.push({ partenaireId: pid, kind: 'fini', id: o.lotFiniId }); } }
    } else if (num(o.nbBouteilles) > 0 && o.lotId) { // réception de bouteilles d'avant 0.105 (sur lattes)
      const e = pcLotEtat(db, R, o.lotId); if (e) { mv({ partenaireId: pid, type: 'confie', cat: { ...e.cat, nature: 'tirage' }, volL: pcRond(num(o.nbBouteilles) * (num(o.volBouteilleL) || DRM_BOUTEILLE_L)), rang: 'lattes', lotIds: [o.lotId] }); if (!o.lotPartage) out.attrs.push({ partenaireId: pid, kind: 'lot', id: o.lotId }); }
    } else if (o.lotId && num(o.volL) > 0) {
      const e = pcLotEtat(db, R, o.lotId); if (e) { mv({ partenaireId: pid, type: 'confie', cat: e.cat, volL: pcRond(o.volL), rang: 'vin', lotIds: [o.lotId] }); out.attrs.push(o.lotPartage ? { partenaireId: pid, kind: 'lot', id: o.lotId, volL: pcRond(o.volL) } : { partenaireId: pid, kind: 'lot', id: o.lotId }); }
    }
  } else if (o.type === 'entree_mout') {
    const set = new Set(clients);
    (typeof moutLots === 'function' ? moutLots(o) : []).forEach((l) => {
      if (!l.lotId) return; const tot = sum(l.parts || [], (p) => p.vol); const par = {};
      (l.parts || []).forEach((p) => ligneApporteurs(p.e, o).forEach((a) => { if (set.has(a.id)) par[a.id] = (par[a.id] || 0) + p.vol * a.part; }));
      const e = pcLotEtat(db, R, l.lotId); if (!e) return;
      Object.keys(par).forEach((pid) => { const v = pcRond(par[pid]); if (!(v > 0.005)) return;
        mv({ partenaireId: pid, type: 'confie', cat: { ...e.cat, nature: 'mout' }, volL: v, rang: `mout:${l.contenantId || l.lotId}`, lotIds: [l.lotId] });
        out.attrs.push(tot > 0 && v < tot - PC_TOLERANCE_L ? { partenaireId: pid, kind: 'lot', id: l.lotId, volL: v } : { partenaireId: pid, kind: 'lot', id: l.lotId }); });
    });
  } else if (o.type === 'sortie') {
    const lot = opLots(o, R)[0]; const e = lot ? pcLotEtat(db, R, lot) : null;
    if (e && num(o.volL) > 0) mv({ partenaireId: clients[0], type: 'restitue', cat: e.cat, volL: pcRond(o.volL), rang: 'sortie', lotIds: [lot] });
  } else if (o.type === 'casse' && num(o.nb) > 0) {
    if (o.finiId) { const f = finiDe(db, o.finiId); const e = f ? pcFiniEtat(db, R, o.finiId) : null; if (e) mv({ partenaireId: clients[0], type: 'restitue', cat: e.cat, volL: pcRond(num(o.nb) * finiVolFormat(f, o.format)), nb: Math.round(num(o.nb)), rang: 'flacons', lotIds: [o.finiId] }); }
    else if (o.sourceLotId) { const e = pcLotEtat(db, R, o.sourceLotId); const t = R && R.tir && R.tir[o.sourceLotId]; if (e) mv({ partenaireId: clients[0], type: 'restitue', cat: { ...e.cat, nature: 'tirage' }, volL: pcRond(num(o.nb) * tirFormatL(t, o.format)), rang: 'lattes', lotIds: [o.sourceLotId] }); }
  }
  return out;
}
// mise en carton (habillages) à destination d'un client : flacons restitués
// 0.181.0-alpha.1 : client d'une expédition saisie à part (expeditions[].compte), et ses mouvements « Restitué » (un par expédition)
const pcExpClient = (db, e) => (e && e.compte && e.compte.actif ? pcOpClients(db, { type: 'carton', compte: e.compte })[0] || '' : '');
const pcHabExpCompte = (h) => !!(h && Array.isArray(h.expeditions) && h.expeditions.some((e) => e && e.compte && e.compte.actif));
function pcHabExpEffets(db, R, h) {
  const out = { mouvs: [], attrs: [] }; if (!pcHabExpCompte(h)) return out; const f = habillageFini(db, h); const e0 = f && pcFiniEtat(db, R, f.id); if (!e0) return out;
  h.expeditions.forEach((e) => { const pid = pcExpClient(db, e); if (!pid || !(num(e.nb) > 0)) return; const piece = pcPiece(e.ref);
    out.mouvs.push({ partenaireId: pid, type: 'restitue', cat: e0.cat, volL: pcRond(num(e.nb) * finiContenance(f)), nb: Math.round(num(e.nb)), rang: `exp:${e.id}`, lotIds: [f.id], date: e.date || h.date, motif: pcHabMotif(h), ...(piece ? { piece } : {}) }); });
  return out;
}
function pcHabEffets(db, R, h) {
  const out = { mouvs: [], attrs: [] }; if (!h || h.type !== 'carton' || !pcActif(db)) return out; if (!pcOpCompteActif(h)) return pcHabExpEffets(db, R, h); // 0.181.0-alpha.1 : expéditions rendues à un client, une par une
  const pid = pcOpClients(db, { type: 'carton', compte: h.compte })[0]; if (!pid || !(num(h.nb) > 0)) return out;
  const f = h.source && h.source.type === 'fini' ? habillageSource(db, h.source) : habillageFini(db, habillageSource(db, h.source)); if (!f) return out;
  const e = pcFiniEtat(db, R, f.id); if (!e) return out; const piece = pcPiece(h.ref);
  out.mouvs.push({ partenaireId: pid, type: 'restitue', cat: e.cat, volL: pcRond(num(h.nb) * finiContenance(f)), nb: Math.round(num(h.nb)), rang: 'carton', lotIds: [f.id], date: h.date, motif: pcHabMotif(h), ...(piece ? { piece } : {}) });
  return out;
}

/* ---------- application ---------- */
// faut-il relier (ou délier) cette opération ? (vrai aussi pour une opération reliée dont la case a été décochée)
const pcLieConcerne = (db, kind, src, old) => !!(pcActif(db) && ((src && (pcOpCompteActif(src) || (kind === 'hab' && pcHabExpCompte(src)))) || (old && (pcMouvsLies(db, kind, old.id).length || pcAttrsLiees(db, kind, old.id).length || pcApresMouvs(db, kind, old.id).length || pcApresAttrs(db, kind, old.id).length)))); // 0.177.0-alpha.1 : reliée après coup
// crée, corrige ou retire les mouvements et attributions reliés : okr | fail (rien n'est remis en place ici : l'appelant restaure sa copie)
function pcLieAppliquer(db, kind, src0, o) {
  const x = o || {}; const id = src0 && src0.id; if (!id) return okr();
  // 0.177.0-alpha.1 : saisie reliée après coup (elle ne porte pas de `compte`) : ses mouvements suivent la correction, pour les clients déjà reliés
  const ap = pcApresOuvrir(db, kind, src0); const src = ap.src;
  const R = x.R || replay(db, src.date); const eff = kind === 'hab' ? pcHabEffets(db, R, src) : pcOpEffets(db, R, src);
  if (ap.pids) { eff.mouvs = eff.mouvs.filter((m) => ap.pids.has(m.partenaireId)); eff.attrs = eff.attrs.filter((a) => ap.pids.has(a.partenaireId)); }
  const le = x.maintenant || new Date().toISOString(); const uid = x.uid || src.saisiPar || src.par || '';
  // 1. mouvements : retirés d'abord (un compte peut se libérer), puis créés ou corrigés ; appariés par client et rang
  const avant = pcMouvsLies(db, kind, id); const cle = (m) => `${m.partenaireId}|${(m.lie && m.lie.rang) || m.rang}`;
  const voulus = new Map(eff.mouvs.map((m) => [cle(m), m]));
  db.comptesMouvements = (db.comptesMouvements || []).filter((m) => !(m && m.lie && m.lie.kind === kind && m.lie.id === id && !voulus.has(cle(m))));
  for (const m of eff.mouvs) {
    const ex = avant.find((y) => cle(y) === cle(m) && (db.comptesMouvements || []).includes(y));
    const s = { date: m.date, partenaireId: m.partenaireId, type: m.type, cat: m.cat, volL: m.volL, ...(m.nb ? { nb: m.nb } : {}), motif: m.motif, ...(m.piece || (ex && ex.piece) ? { piece: m.piece || ex.piece } : {}), ...(ex && ex.notes ? { notes: ex.notes } : {}), lotIds: m.lotIds, ...(kind === 'op' ? { opId: id } : {}), lie: { kind, id, rang: m.rang } };
    const r = pcMouvSave(db, s, ex ? ex.id : null, uid, le, { interne: true });
    if (!r.ok) return fail(/deviendrait négatif/.test(r.msg) ? `${String(r.msg).replace(/\.$/, '')} : décochez « Mettre au compte du client » ou corrigez les mouvements du compte.` : r.msg, { champ: 'compte' });
  }
  { const touches = uniq([...avant.map((m) => m.partenaireId), ...eff.mouvs.map((m) => m.partenaireId)]); for (const pid of touches) { const dec = pcPremierDecouvert(db, pid); if (dec) return fail(`Le compte de ${(pcPartenaire(db, pid) || {}).nom || '?'} en « ${pcCatTexte(db, pcCatDeCle(dec.cle))} » deviendrait négatif le ${fmtDate(dec.m.date)} (${fmtL(dec.solde)}) : décochez « Mettre au compte du client » ou corrigez les mouvements du compte.`, { champ: 'compte' }); } }
  // 2. attributions : créées seulement pour une nouvelle saisie (retirées ensuite à la main : jamais remises), corrigées, retirées si le lot change
  const A0 = pcAttrsLiees(db, kind, id); const ac = (a) => (a.cible ? `${a.partenaireId}|${a.cible.kind}:${a.cible.id}` : `${a.partenaireId}|${a.kind}:${a.id}`);
  const voulues = new Map(eff.attrs.map((a) => [ac(a), a]));
  db.comptesAttributions = (db.comptesAttributions || []).filter((a) => !(a && a.lie && a.lie.kind === kind && a.lie.id === id && !voulues.has(ac(a))));
  for (const a of eff.attrs) {
    const k = ac(a); const ex = A0.find((y) => ac(y) === k && (db.comptesAttributions || []).includes(y));
    if (ex) { const e = pcEtat(db, R, ex.cible); const i = db.comptesAttributions.indexOf(ex); // volume attribué mis à jour (saisie corrigée)
      if (ex.part && a.volL != null) db.comptesAttributions[i] = { ...ex, volL: a.volL, lotVolL: e ? e.volL : ex.lotVolL };
      else if (!ex.part && e && a.volL == null) db.comptesAttributions[i] = { ...ex, cle: e.cle, volL: e.volL, nb: e.nb };
      continue; }
    if (!x.nouveau) continue;
    if (pcAttributionsCible(db, a.kind, a.id).some((y) => y.partenaireId === a.partenaireId)) continue; // déjà attribué à ce client (lot réparti)
    pcAttribuer(db, R, { partenaireId: a.partenaireId, kind: a.kind, id: a.id, date: src.date, ...(a.volL != null ? { volL: a.volL } : {}), lie: { kind, id } }, uid, le); // refus (lot d'un autre client) : rien
  }
  ap.fin();
  return okr({ mouvements: eff.mouvs.length });
}
// retrait avec l'opération (ou la mise en carton) : fail si un compte deviendrait négatif ; dryRun : seulement le contrôle
function pcLieRetirer(db, kind, id, dryRun) {
  // 0.177.0-alpha.1 : mouvements créés après coup retirés avec la saisie ; un mouvement tapé à la main reste, délié
  const AM = pcApresMouvs(db, kind, id); const L = [...pcMouvsLies(db, kind, id), ...AM.filter((m) => !m.apresCoup.saisi)]; const A = [...pcAttrsLiees(db, kind, id), ...pcApresAttrs(db, kind, id)]; if (!L.length && !A.length && !AM.length) return okr();
  const avant = db.comptesMouvements; db.comptesMouvements = (avant || []).filter((m) => !L.includes(m));
  for (const pid of uniq(L.map((m) => m.partenaireId))) { const dec = pcPremierDecouvert(db, pid); if (dec) { db.comptesMouvements = avant; return fail(`Suppression impossible : sans les mouvements créés par cette saisie, le compte de ${(pcPartenaire(db, pid) || {}).nom || '?'} deviendrait négatif le ${fmtDate(dec.m.date)}. Corrigez d’abord les mouvements suivants du compte.`); } }
  if (dryRun) { db.comptesMouvements = avant; return okr(); }
  db.comptesAttributions = (db.comptesAttributions || []).filter((a) => !A.includes(a));
  if (AM.length) pcApresFermer(db, kind, id);
  return okr({ mouvements: L.length });
}

/* ---------- transfert d'un client à un autre ---------- */
const pcTransfertMouvs = (db, tid) => pcMouvements(db).filter((m) => m.transfert && m.transfert.id === tid);
function pcTransfertSave(db, s, tid, uid, maintenant) {
  const x = s || {}; const de = pcPartenaire(db, x.de); const vers = pcPartenaire(db, x.vers);
  if (!de) return fail('Choisissez le client qui cède le vin.', { champ: 'de' });
  if (!vers) return fail('Choisissez le client qui le reçoit.', { champ: 'vers' });
  if (de.id === vers.id) return fail('Choisissez deux clients différents.', { champ: 'vers' });
  const anciens = tid ? pcTransfertMouvs(db, tid) : []; if (tid && !anciens.length) return fail('Transfert introuvable.');
  const id = tid || nid(db, 'pct'); const tr = { id, de: de.id, vers: vers.id };
  const base = { date: x.date, type: 'cession', cat: x.cat, volL: x.volL, ...(x.nb != null && String(x.nb).trim() !== '' ? { nb: x.nb } : {}), motif: String(x.motif || '').trim() || `Transfert de ${de.nom} à ${vers.nom}`, piece: x.piece, notes: x.notes, transfert: tr };
  const sauve = (db.comptesMouvements || []).slice();
  db.comptesMouvements = (db.comptesMouvements || []).filter((m) => !anciens.includes(m)); // corrigé : les deux moitiés réécrites (identifiants gardés)
  const aDe = anciens.find((m) => m.sens === 'du_client'); const aVers = anciens.find((m) => m.sens === 'au_client');
  const put = (m0, extra) => { if (m0) db.comptesMouvements.push(m0); return pcMouvSave(db, { ...base, ...extra }, m0 ? m0.id : null, uid, maintenant, { interne: true }); };
  const r1 = put(aDe, { partenaireId: de.id, sens: 'du_client' }); if (!r1.ok) { db.comptesMouvements = sauve; return fail(r1.msg, { champ: r1.champ === 'partenaireId' ? 'de' : r1.champ }); }
  const r2 = put(aVers, { partenaireId: vers.id, sens: 'au_client' }); if (!r2.ok) { db.comptesMouvements = sauve; return fail(r2.msg, { champ: r2.champ === 'partenaireId' ? 'vers' : r2.champ }); }
  for (const m of anciens) { const d = pcPremierDecouvert(db, m.partenaireId); if (d) { db.comptesMouvements = sauve; return fail(`Le compte de ${(pcPartenaire(db, m.partenaireId) || {}).nom || '?'} deviendrait négatif le ${fmtDate(d.m.date)}.`, { champ: 'volL' }); } }
  return okr({ id });
}
function pcTransfertDelete(db, tid) {
  const L = pcTransfertMouvs(db, tid); if (!L.length) return fail('Transfert introuvable.');
  const sauve = db.comptesMouvements; db.comptesMouvements = sauve.filter((m) => !L.includes(m));
  const r = L.map((m) => pcPremierDecouvert(db, m.partenaireId)).find(Boolean); if (r) { db.comptesMouvements = sauve; return fail(`Sans ce transfert, le compte de ${(pcPartenaire(db, r.m.partenaireId) || {}).nom || '?'} deviendrait négatif le ${fmtDate(r.m.date)}.`); }
  return okr();
}
// saisie d'un transfert à partir d'une de ses moitiés (formulaire)
function pcTransfertForm(db, tid) {
  const L = pcTransfertMouvs(db, tid); const m = L.find((x) => x.sens === 'du_client') || L[0]; if (!m) return null;
  return { id: tid, date: m.date, de: m.transfert.de, vers: m.transfert.vers, cat: m.cat, volL: m.volL, nb: m.nb != null ? m.nb : '', motif: m.motif || '', piece: m.piece || '', notes: m.notes || '' };
}

/* ---------- ventes de flacons saisies dans la DRM ---------- */
// flacons vendus (nets des entrées) par produit de la DRM jusqu'à une date ; une saisie annuelle n'est comptée que pour un produit sans
// saisie mensuelle dans la même campagne
function pcVentesDrm(db, date) {
  const S = (db && db.drmSorties) || []; const out = {}; const D = date || todayISO();
  const mens = S.filter((x) => x && String(x.periode || '').startsWith('M:'));
  S.forEach((x) => {
    if (!x || !x.produitId) return; const per = typeof drmPeriode === 'function' ? drmPeriode(db, x.periode) : null; if (!per || per.d2 > D) return;
    if (per.type === 'A' && mens.some((y) => y.produitId === x.produitId && String(y.periode).slice(2) >= per.d1.slice(0, 7) && String(y.periode).slice(2) <= per.d2.slice(0, 7))) return;
    const n = num(x.ventesFrance) + num(x.ventesFranceAnt) + num(x.definitives) + num(x.degustation) + num(x.autres) - num(x.entrees);
    out[x.produitId] = (out[x.produitId] || 0) + n;
  });
  return out;
}
// { [lot fini]: flacons vendus } : volume vendu de chaque produit (flacons de 75 cL) retiré des lots finis de ce produit, ceux d'aucun client
// d'abord, puis les plus anciens ; jamais plus que le lot
function pcFinisVendus(db, R, date) {
  // 0.204.0-alpha.1 (audit L5-01) : cartons comptés dans la DRM par leur régime — leur lot fini est connu, ils en sortent d'abord
  const out = {}; drmCartonsComptes(db, '', date).forEach((x) => { out[x.f.id] = (out[x.f.id] || 0) + x.nb; });
  const V = pcVentesDrm(db, date); const prods = Object.keys(V).filter((k) => V[k] > 0); if (!prods.length) return out;
  const P = drmProduitsDe(db); const cache = {}; const parProd = {};
  ((db && db.lotsFinis) || []).forEach((f) => { if (!f || !f.id || !f.sourceLotId) return; if (date && f.date && f.date > date) return; let pid = ''; try { pid = drmProduitDuLot(db, P, [R], f.sourceLotId, cache); } catch (e) { pid = ''; } if (pid && V[pid] > 0) (parProd[pid] = parProd[pid] || []).push(f); });
  prods.forEach((pid) => {
    let reste = V[pid] * DRM_BOUTEILLE_L;
    (parProd[pid] || []).map((f) => ({ f, e: pcFiniEtat(db, R, f.id, out), client: pcAttributionsCible(db, 'fini', f.id).length > 0 }))
      .filter((x) => x.e && x.e.nb > 0).sort((a, b) => (a.client - b.client) || String(a.f.date || '').localeCompare(String(b.f.date || '')) || String(a.f.id).localeCompare(String(b.f.id)))
      .forEach((x) => { if (reste <= 1e-9) return; const vb = num(x.f.volBouteilleL) || DRM_BOUTEILLE_L; const n = Math.min(x.e.nb, Math.ceil(reste / vb - 1e-9)); if (n > 0) { out[x.f.id] = (out[x.f.id] || 0) + n; reste -= n * vb; } });
  });
  return out;
}

/* ---------- relevé en tableur ---------- */
const pcHL = (v) => Math.round(num(v)) / 100;
function pcReleveFeuilles(db, R, pid, du, au) {
  const r = pcReleve(db, R, pid, du, au); if (!r) return [];
  const cat = (c) => pcCatTexte(db, c);
  const tete = [['Relevé de compte'], ['Client', r.partenaire.nom], ...[['Statut', partenaireStatutLabel(r.partenaire)], ['SIRET', partenaireSiret(r.partenaire)], ['N° de TVA', partenaireTva(r.partenaire)]].filter((x) => x[1]), ['Période', `${r.du ? fmtDate(r.du) : 'depuis le début'} au ${fmtDate(r.au)}`], ['Pertes convenues (% par an)', r.taux], ['Mention', r.mention], []];
  const cats = [['Catégorie', 'Ouverture (hL)', 'Entrées (hL)', 'Sorties (hL)', 'Clôture (hL)', 'Flacons à la clôture', 'Pertes convenues dues (hL)'],
    ...r.categories.map((c) => [cat(c.cat), pcHL(c.ouverture), pcHL(sum(c.mouvements.filter((x) => x.volL > 0), (x) => x.volL)), pcHL(-sum(c.mouvements.filter((x) => x.volL < 0), (x) => x.volL)), pcHL(c.cloture), c.nbCloture || '', pcHL(c.perte.volL)])];
  const mouv = [['Date', 'Mouvement', 'Catégorie', 'Volume (hL)', 'Flacons', 'Pièce', 'Motif', 'Saisie liée'],
    ...r.categories.flatMap((c) => c.mouvements.map((x) => ({ c, x }))).sort((a, b) => pcMouvTri(a.x.m, b.x.m)).map(({ c, x }) => [fmtDate(x.m.date), pcMouvTexte(db, x.m), cat(c.cat), pcHL(x.volL), x.nb || '', x.m.piece || '', x.m.motif || '', x.m.lie ? (x.m.lie.kind === 'hab' ? 'Mise en carton' : 'Opération') : x.m.transfert ? 'Transfert' : ''])];
  const attr = [['Lot', 'Catégorie', 'Part', 'Volume au client (hL)', 'Flacons', 'Depuis'],
    ...r.attribues.map(({ a, e }) => [e ? e.code : a.cible.id, e ? cat(e.cat) : '', a.part ? `${Math.round(pcPart(a) * 1000) / 10} %` : 'Tout le lot', e ? pcHL(e.volL) : '', e && e.nb ? e.nb : '', fmtDate(a.depuis)])];
  const ops = [['Date', 'Opération', 'Lots'], ...r.operations.map((o) => [fmtDate(o.date), opNom(o), opLots(o, R).map((l) => ((R.lots && R.lots[l]) || {}).code || '').filter(Boolean).join(', ')])];
  const intr = [['Date', 'Produit', 'Lot fournisseur', 'Quantité', 'Unité', 'Lot traité'], ...r.intrants.map((x) => { const p = (db.produits || []).find((y) => y.id === x.produitId) || {}; return [fmtDate(x.date), p.nom || (x.kind === 'prep' ? 'Préparation' : ''), x.numLot || '', num(x.qty), x.unite || p.unite || '', ((R.lots && R.lots[x.lotId]) || {}).code || '']; })];
  return [{ nom: 'Relevé', lignes: [...tete, ...cats] }, { nom: 'Mouvements', lignes: mouv }, { nom: 'Lots attribués', lignes: attr }, { nom: 'Opérations', lignes: ops }, { nom: 'Intrants', lignes: intr }];
}
