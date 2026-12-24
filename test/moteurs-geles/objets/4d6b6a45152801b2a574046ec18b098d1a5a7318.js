/* ============ PRODUITS D'HYGIÈNE : RÉCEPTIONS, STOCK ET LOTS (0.172.0-alpha.1) ============
   Le journal d'hygiène dit déjà ce qui est utilisé (produit, quantité, lot). Manquaient la réception et le stock.
   Produit : suiviStock (bool, facultatif), seuil (stock minimal, null = pas d'alerte).
   db.mouvementsHygiene = [{ id, produitId, date, type: entree | sortie | regul, qty (positive ; signée pour un écart), compte? (quantité
   comptée : inventaire), motif (REGUL_MOTIFS), numLot, peremption, fournisseur, bon (n° de bon de livraison), reception? (identifiant commun aux
   lignes d'une même livraison), notes, par, le, modifLe? }].
   Le stock est toujours rejoué, jamais gardé : réceptions − utilisations notées au journal d'hygiène (depuis le premier mouvement) − sorties,
   recalé sur chaque inventaire. Une entrée du journal n'est jamais refusée faute de stock (le nettoyage a eu lieu) : l'écart est signalé.
   Dans une journée : réceptions, puis utilisations et sorties, puis inventaire. Une version antérieure garde la collection et les deux champs. */
const HYG_MOUV_TYPES = [['entree', 'Réception'], ['sortie', 'Sortie (don, perte, produit détruit)'], ['regul', 'Inventaire ou écart']];
const HYG_MOUV_MAX = 20000; const HYG_RECEPTION_MAX = 40;
const hygMouvements = (db, pid) => (Array.isArray(db && db.mouvementsHygiene) ? db.mouvementsHygiene : []).filter((m) => m && m.id && isoOK(m.date) && (!pid || m.produitId === pid));
const hygMouvRang = (m) => (m.type === 'entree' ? 0 : m.type === 'regul' ? 2 : 1);
const hygSuivi = (p) => !!(p && p.suiviStock);
// fil complet d'un produit : { debut, lignes [{ kind: mouv | usage, id, date, type, qty (signée), solde, … }], solde, sansQuantite, autreUnite }
// o : { date (inclus), sauf: { hygieneId, mouvementId } }
function hygStockFil(db, pid, o) {
  const p = hygDef(db, pid) || {}; const S = (o && o.sauf) || {}; const fin = o && isoOK(o.date) ? o.date : '';
  const M = hygMouvements(db, pid).filter((m) => m.id !== S.mouvementId); const out = { debut: '', lignes: [], solde: 0, sansQuantite: 0, autreUnite: 0 }; if (!M.length) return out;
  const debut = M.reduce((a, m) => (!a || m.date < a ? m.date : a), ''); out.debut = debut;
  const memeJour = M.some((m) => m.date === debut && m.type === 'entree'); // premier jour : un inventaire seul est un point de départ (fin de journée)
  const X = M.map((m) => ({ kind: 'mouv', id: m.id, date: m.date, rang: hygMouvRang(m), le: m.le || '', type: m.type, m, numLot: m.numLot || '' }));
  (db.hygiene || []).forEach((h) => {
    if (!h || h.id === S.hygieneId || !isoOK(h.date) || !Array.isArray(h.produits) || h.date < debut || (h.date === debut && !memeJour)) return;
    h.produits.forEach((l) => { if (!l || l.produitId !== pid) return;
      if (!hasNum(l.quantite) || !(num(l.quantite) > 0)) { out.sansQuantite += 1; return; }
      if (l.unite && p.unite && l.unite !== p.unite) { out.autreUnite += 1; return; }
      X.push({ kind: 'usage', id: h.id, date: h.date, rang: 1, le: '', type: 'usage', h, qty: -num(l.quantite), numLot: l.numLot || '' }); });
  });
  X.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : a.rang - b.rang || String(a.le).localeCompare(String(b.le))));
  let s = 0;
  X.forEach((x) => { if (fin && x.date > fin) return;
    if (x.kind === 'mouv') { const m = x.m; x.qty = hasNum(m.compte) && m.type === 'regul' ? r3(num(m.compte) - s) : m.type === 'entree' ? Math.abs(num(m.qty)) : m.type === 'sortie' ? -Math.abs(num(m.qty)) : num(m.qty); }
    s = r3(s + x.qty); out.lignes.push({ ...x, qty: r3(x.qty), solde: s }); });
  out.solde = s; return out;
}
const hygStock = (db, pid, date, sauf) => hygStockFil(db, pid, { date, sauf }).solde;
const hygStockBas = (db, p) => hygSuivi(p) && !p.archive && hasNum(p.seuil) && hygMouvements(db, p.id).length > 0 && hygStock(db, p.id) <= num(p.seuil) + 1e-9;
const hygStockTexte = (db, p) => (hygSuivi(p) ? (hygMouvements(db, p.id).length ? `${fmt(hygStock(db, p.id), 2)} ${hygLib(HYG_UNITES, p.unite)}` : 'à renseigner') : 'non suivi');
// produits dont le stock demande quelque chose : stock minimal atteint, stock négatif (inventaire à faire), lot périmé encore en stock
function hygStockATraiter(db, today) {
  const t = today || todayISO();
  return hygListe(db).filter((p) => hygSuivi(p) && !p.archive && hygMouvements(db, p.id).length).map((p) => { const s = hygStock(db, p.id); const per = hygLotsSuivis(db, p.id).filter((x) => x.restant > 0.0005 && isoOK(x.peremption) && x.peremption < t);
    return { p, stock: s, negatif: s < -0.0005, bas: hygStockBas(db, p), perimes: per }; }).filter((x) => x.negatif || x.bas || x.perimes.length);
}

/* ---------- lots du fournisseur : reçu, utilisé, restant ---------- */
// lots reçus et lots utilisés réunis : { numLot, peremption, recuLe, recu, bon, fournisseur, premiere, derniere, n, cibles, utilise, sorti, restant (null = jamais reçu) }
function hygLotsSuivis(db, pid) {
  const M = new Map(); const de = (n) => { const k = hygLotCle(n); if (!k) return null; if (!M.has(k)) M.set(k, { numLot: String(n).trim(), peremption: '', recuLe: '', recu: 0, bon: '', fournisseur: '', premiere: '', derniere: '', n: 0, cibles: [], utilise: 0, sorti: 0, restant: null }); return M.get(k); };
  hygLotsDuProduit(db, pid).forEach((x) => { const y = de(x.numLot); if (y) Object.assign(y, { peremption: x.peremption || '', premiere: x.premiere, derniere: x.derniere, n: x.n, cibles: x.cibles }); });
  hygMouvements(db, pid).slice().sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((m) => { if (!m.numLot) return; const y = de(m.numLot); if (!y) return;
    if (m.type === 'entree') { y.recu = r3(y.recu + Math.abs(num(m.qty))); if (!y.recuLe) { y.recuLe = m.date; y.bon = m.bon || ''; y.fournisseur = m.fournisseur || ''; } if (isoOK(m.peremption)) y.peremption = m.peremption; }
    else if (m.type === 'sortie') y.sorti = r3(y.sorti + Math.abs(num(m.qty))); else if (!hasNum(m.compte)) y.sorti = r3(y.sorti - num(m.qty)); });
  hygStockFil(db, pid).lignes.forEach((l) => { if (l.kind !== 'usage' || !l.numLot) return; const y = de(l.numLot); if (y) y.utilise = r3(y.utilise - l.qty); });
  return [...M.values()].map((x) => ({ ...x, restant: x.recu > 0 ? Math.max(0, r3(x.recu - x.utilise - x.sorti)) : null })).sort((a, b) => String(b.derniere || b.recuLe).localeCompare(String(a.derniere || a.recuLe)) || String(b.recuLe).localeCompare(String(a.recuLe)));
}
// lot proposé à la saisie : le bidon entamé (dernier lot saisi) tant qu'il en reste, sinon le lot reçu en stock à utiliser le plus tôt
function hygLotPropose(db, pid, sauf, date) {
  const d = hygDernierLot(db, pid, sauf); const p = hygDef(db, pid); if (!hygSuivi(p)) return d;
  const L = hygLotsSuivis(db, pid).filter((x) => x.restant != null && (!isoOK(date) || !x.recuLe || x.recuLe <= date)); if (!L.length) return d;
  const cours = d && L.find((x) => hygLotCle(x.numLot) === hygLotCle(d.numLot)); if (cours && cours.restant > 0.0005) return { ...d, peremption: d.peremption || cours.peremption };
  const E = L.filter((x) => x.restant > 0.0005).sort((a, b) => String(a.peremption || '9').localeCompare(String(b.peremption || '9')) || String(a.recuLe).localeCompare(String(b.recuLe)));
  return E.length ? { numLot: E[0].numLot, peremption: E[0].peremption || '', date: E[0].recuLe } : d;
}
// alertes d'une ligne du journal (jamais un refus) : stock insuffisant à cette date, lot jamais réceptionné
function hygStockAlertes(db, s, sauf) {
  const out = []; const D = s && isoOK(s.date) ? s.date : todayISO(); const vus = {};
  hygLignes(db, s && s.produits).forEach((l) => { const p = hygDef(db, l.produitId); if (!hygSuivi(p) || !hygMouvements(db, p.id).length) return;
    if (l.numLot && hygLotsSuivis(db, p.id).some((x) => x.restant != null) && !hygMouvements(db, p.id).some((m) => m.type === 'entree' && m.numLot && hygLotCle(m.numLot) === hygLotCle(l.numLot))) out.push({ tone: 'warn', msg: `${p.nom} : le lot ${l.numLot} n’a jamais été réceptionné. Vérifiez le n°, ou enregistrez sa réception.`, stock: true });
    vus[p.id] = (vus[p.id] || 0) + num(l.quantite); });
  Object.keys(vus).forEach((pid) => { const p = hygDef(db, pid); const F = hygStockFil(db, pid, { date: D, sauf: { hygieneId: sauf } }); if (!vus[pid] || (F.debut && D < F.debut)) return; if (vus[pid] > F.solde + 0.0005) out.push({ tone: 'warn', msg: `${p.nom} : ${fmt(vus[pid], 2)} ${hygLib(HYG_UNITES, p.unite)} notés pour ${fmt(Math.max(0, F.solde), 2)} en stock le ${fmtDate(D)}. Enregistrez la réception manquante ou un inventaire.`, stock: true }); });
  return out;
}

/* ---------- saisies ---------- */
function hygMouvementSave(db, s, id, uid, maintenant) {
  s = s || {}; const old = id ? hygMouvements(db).find((m) => m.id === id) : null; if (id && !old) return fail('Mouvement introuvable.');
  const p = hygDef(db, s.produitId); if (!p) return fail('Produit d’hygiène introuvable.', { champ: 'produitId' });
  if (!HYG_MOUV_TYPES.some((t) => t[0] === s.type)) return fail('Type de mouvement inconnu.', { champ: 'type' });
  if (!isoOK(s.date) || !isoValide(s.date)) return fail('Date du mouvement invalide.', { champ: 'date' });
  if (isLocked(db, s.date) || (old && isLocked(db, old.date))) return fail('Cette date appartient à une campagne figée.', { champ: 'date' });
  if (s.peremption && !isoValide(s.peremption)) return fail('Date « à utiliser avant le » invalide.', { champ: 'peremption' });
  if (!old && hygMouvements(db).length >= HYG_MOUV_MAX) return fail(`Au plus ${HYG_MOUV_MAX} mouvements.`);
  const t = (v, n) => String(v == null ? '' : v).trim().slice(0, n); const compte = s.type === 'regul' && s.mode === 'compte'; const notes = t(s.notes, 300);
  const x = { produitId: p.id, date: s.date, type: s.type, qty: 0, numLot: t(s.numLot, HYG_LOT_MAX), notes };
  if (compte) { if (!hasNum(s.compte) || num(s.compte) < 0) return fail('Quantité comptée : valeur positive ou nulle requise.', { champ: 'compte' }); x.compte = r3(s.compte); x.motif = 'inventaire'; x.numLot = ''; }
  else {
    if (!hasNum(s.qty) || Math.abs(num(s.qty)) < 1e-9 || (s.type !== 'regul' && num(s.qty) < 0)) return fail('Quantité : valeur positive attendue.', { champ: 'qty' });
    x.qty = r3(s.qty); if (s.type !== 'entree') { x.motif = REGUL_MOTIFS.some((m) => m[0] === s.motif) ? s.motif : 'autre'; if (x.motif === 'autre' && !notes) return fail('Motif « Autre » : précisez la raison dans les notes.', { champ: 'notes' }); }
    if (s.type === 'sortie') { const st = hygStock(db, p.id, s.date, { mouvementId: id }); if (x.qty > st + 0.0005) return fail(`Stock insuffisant au ${fmtDate(s.date)} (${fmt(Math.max(0, st), 2)} ${hygLib(HYG_UNITES, p.unite)}).`, { champ: 'qty' }); }
  }
  if (s.type === 'entree') { if (s.peremption) x.peremption = s.peremption; const f = t(s.fournisseur, 120); if (f) x.fournisseur = f; const b = t(s.bon, 60); if (b) x.bon = b; if (s.reception) x.reception = s.reception; }
  const le = maintenant || new Date().toISOString(); if (!Array.isArray(db.mouvementsHygiene)) db.mouvementsHygiene = [];
  if (!hygSuivi(p)) p.suiviStock = true; // un premier mouvement active le suivi du produit
  if (old) { ['compte', 'motif', 'peremption', 'fournisseur', 'bon'].forEach((k) => { delete old[k]; }); Object.assign(old, x, { le: old.le || le, modifLe: le }); return okr({ id: old.id }); }
  const m = { id: nid(db, 'hm'), ...x, par: uid || '', le }; db.mouvementsHygiene.push(m); return okr({ id: m.id });
}
function hygMouvementDelete(db, id) {
  const m = hygMouvements(db).find((x) => x.id === id); if (!m) return fail('Mouvement introuvable.'); if (isLocked(db, m.date)) return fail('Mouvement verrouillé (campagne figée).');
  db.mouvementsHygiene = db.mouvementsHygiene.filter((x) => !(x && x.id === id));
  // 0.182.0-alpha.1 : dernière ligne d'une réception — son bon de livraison part avec elle
  const D = m.reception && !hygReceptionLignes(db, m.reception).length ? (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'receptionHygiene' && d.cible.id === m.reception).map((d) => d.id) : []; if (D.length) db.docs = db.docs.filter((d) => !d || !D.includes(d.id)); return okr({ docs: D });
}
// une livraison : plusieurs produits, un bon ; tout ou rien
function hygReceptionSave(db, s, uid, maintenant) {
  s = s || {}; const L = (Array.isArray(s.lignes) ? s.lignes : []).map((l, i) => ({ l: l || {}, i })).filter(({ l }) => l.produitId || hasNum(l.qty) || String(l.numLot || '').trim());
  if (!L.length) return fail('Ajoutez au moins un produit reçu.', { champ: 'lignes.0.produitId' }); if (L.length > HYG_RECEPTION_MAX) return fail(`Au plus ${HYG_RECEPTION_MAX} lignes par réception.`);
  const avant = { m: db.mouvementsHygiene ? clone(db.mouvementsHygiene) : null, p: clone(db.produitsHygiene || []), seq: (db.meta || {}).seq }; const rec = nid(db, 'hr'); const ids = [];
  for (const { l, i } of L) {
    const r = hygMouvementSave(db, { produitId: l.produitId, type: 'entree', date: s.date, qty: l.qty, numLot: l.numLot, peremption: l.peremption, fournisseur: s.fournisseur, bon: s.bon, notes: s.notes, reception: rec }, null, uid, maintenant);
    if (!r.ok) { if (avant.m) db.mouvementsHygiene = avant.m; else delete db.mouvementsHygiene; db.produitsHygiene = avant.p; if (db.meta && avant.seq !== undefined) db.meta.seq = avant.seq; return fail(r.msg, { champ: r.champ === 'date' ? 'date' : `lignes.${i}.${r.champ || 'produitId'}` }); }
    ids.push(r.id);
  }
  return okr({ id: rec, ids, n: ids.length });
}

/* ---------- registre « Réceptions et stock des produits d'hygiène » ---------- */
const HYG_STOCK_ENTETES = ['Date', 'Produit', 'Mouvement', 'Quantité', 'Unité', 'Stock après', 'Lot du fournisseur', 'À utiliser avant le', 'Fournisseur', 'N° de bon', 'Détail'];
function hygStockRegistre(db, ok) {
  const out = []; hygListe(db).filter((p) => hygMouvements(db, p.id).length).forEach((p) => { hygStockFil(db, p.id).lignes.forEach((x) => { if (ok && !ok(x.date)) return; const m = x.m || {};
    out.push([x.date, p.nom, x.kind === 'usage' ? 'Utilisation' : hasNum(m.compte) ? 'Inventaire' : m.type === 'regul' ? 'Écart' : m.type === 'sortie' ? 'Sortie' : 'Réception', x.qty, p.unite || 'L', x.solde, x.numLot || '', m.peremption || '', m.fournisseur || '', m.bon || '',
      x.kind === 'usage' ? [hygCiblesTexte(db, x.h), hygActionsTexte(db, x.h)].filter(Boolean).join(' — ') : [m.motif && m.motif !== 'inventaire' ? regulMotifLib(m.motif) : '', m.notes || ''].filter(Boolean).join(' — ')]); }); });
  return out.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : String(a[1]).localeCompare(String(b[1]), 'fr')));
}
