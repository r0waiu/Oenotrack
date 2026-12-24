/* ============ CONSOMMABLES DE PRODUCTION RELIÉS AUX FLACONS (0.182.0-alpha.1) ============
   Colle d'étiquettes, encre de marquage, ruban, film… (16qc) employés par un tirage, une mise en flacons, un habillage ou une mise en carton, avec
   le lot du fournisseur : « quels flacons ont été collés avec le lot C-24-07 ? ».
   Données : ops[].consommables et habillages[].consommables = [{ produitId, nom, numLot?, peremption?, qty?, unite? }] (facultatif).
   Le stock d'un consommable suivi se déduit en rejouant ces saisies (maintStock, 16q) : aucun mouvement n'est créé ni gardé. Une quantité au-delà
   du stock est signalée, jamais refusée. Une version antérieure garde les champs et ne les déduit pas du stock. */
const CONSO_MAX = 12;
const consoPossible = (type) => type === 'tirage'; // mise en flacons comprise (comportement « tirage ») ; habillages à part
// lignes contrôlées → { lignes } | { msg, champ } ; avant = lignes déjà enregistrées (un produit retiré du catalogue reste cité)
function consoNorm(db, L, avant) {
  const A = (Array.isArray(L) ? L : []).filter((l) => l && l.produitId); if (A.length > CONSO_MAX) return { msg: `Consommables : ${CONSO_MAX} lignes au plus.`, champ: 'consommables' };
  const deja = new Set((Array.isArray(avant) ? avant : []).filter(Boolean).map((l) => l.produitId)); const vus = new Set(); const out = [];
  for (let i = 0; i < A.length; i += 1) {
    const l = A[i]; const p = maintProdDef(db, l.produitId); const c = `consommables.${i}`;
    if (!p && !deja.has(l.produitId)) return { msg: 'Consommable introuvable.', champ: `${c}.produitId` };
    const numLot = String(l.numLot == null ? '' : l.numLot).trim().slice(0, 60); const cle = `${l.produitId}|${hygLotCle(numLot)}`;
    if (vus.has(cle)) return { msg: `« ${(p && p.nom) || l.nom || ''} » est cité deux fois avec le même lot.`, champ: `${c}.produitId` }; vus.add(cle);
    if (l.peremption && !isoValide(l.peremption)) return { msg: 'Date « à utiliser avant le » invalide.', champ: `${c}.peremption` };
    if (String(l.qty == null ? '' : l.qty).trim() !== '' && !(hasNum(l.qty) && num(l.qty) >= 0)) return { msg: 'Quantité : valeur positive attendue.', champ: `${c}.qty` };
    const o = { ...l, produitId: l.produitId, nom: (p && p.nom) || l.nom || '' }; ['numLot', 'peremption', 'qty', 'unite'].forEach((k) => { delete o[k]; });
    if (numLot) o.numLot = numLot; if (l.peremption) o.peremption = l.peremption; if (hasNum(l.qty) && num(l.qty) > 0) { o.qty = r3(l.qty); o.unite = (p && p.unite) || l.unite || 'u'; }
    out.push(o);
  }
  return { lignes: out };
}
// état du formulaire ← lignes gardées
const consoVersForm = (L) => (Array.isArray(L) ? L : []).filter(Boolean).map((l) => ({ ...l, numLot: l.numLot || '', peremption: l.peremption || '', qty: hasNum(l.qty) ? String(l.qty).replace('.', ',') : '' }));
// saisies qui ont employé des consommables : { kind: 'op' | 'hab', id, date, nom, code, lotId, finiId, l, x }
function consoUsages(db, pid) {
  const out = []; const lire = (L, f) => { if (Array.isArray(L)) L.forEach((l) => { if (l && l.produitId && (!pid || l.produitId === pid)) out.push(f(l)); }); };
  ((db && db.ops) || []).forEach((o) => { if (o && o.consommables && isoOK(o.date)) lire(o.consommables, (l) => ({ kind: 'op', id: o.id, date: o.date, nom: opNom(o), code: (lotById(db, o.lotId) || {}).code || ((o.lotSpec || {}).code) || '', lotId: o.lotId || '', finiId: o.lotFiniId || '', l, x: o })); });
  ((db && db.habillages) || []).forEach((h) => { if (h && h.consommables && isoOK(h.date)) lire(h.consommables, (l) => ({ kind: 'hab', id: h.id, date: h.date, nom: h.type === 'carton' ? 'Mise en carton' : 'Habillage', code: h.code || '', lotId: '', finiId: consoFiniDe(db, h), l, x: h })); });
  return out;
}
// lot fini d'où viennent les flacons d'un habillage (réétiquetages suivis)
function consoFiniDe(db, h) { let x = h; for (let i = 0; i < 20 && x; i += 1) { const s = x.source || {}; if (s.type === 'fini') return s.id; x = ((db && db.habillages) || []).find((y) => y && y.id === s.id); } return ''; }
// quantité employée (dans l'unité du produit) jusqu'à une date
const consoQte = (db, pid, date) => r3(sum(consoUsages(db, pid).filter((u) => !date || u.date <= date), (u) => num(u.l.qty)));
// produits proposés : consommables de production d'abord, puis les autres produits de maintenance déjà choisis
function consoProduits(db, garder) {
  const G = (Array.isArray(garder) ? garder : []).filter(Boolean);
  return produitsMaint(db).filter((p) => G.includes(p.id) || (p.actif !== false && maintFamille(p) === 'consommable')).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
}
// lot proposé : le dernier employé ou reçu, avec sa date « à utiliser avant le »
const consoLigneNeuve = (db, pid) => { const d = pid ? maintDernierLot(db, pid) : null; return { produitId: pid || '', numLot: (d && d.numLot) || '', peremption: (d && d.peremption) || '', qty: '' }; };
// ceux de la dernière saisie du même genre (tirage, mise, habillage, carton) : produits repris avec leur lot en cours, sans quantité
function consoDerniers(db, genre, sauf) {
  const de = (u) => (u.kind === 'hab' ? (u.x.type === 'carton' ? 'carton' : 'habillage') : typeof estMise === 'function' && estMise(u.x) ? 'mise' : 'tirage');
  const U = consoUsages(db).filter((u) => u.id !== sauf && de(u) === genre).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0)); if (!U.length) return [];
  return uniq(U.filter((u) => u.id === U[0].id).map((u) => u.l.produitId)).filter((id) => { const p = maintProdDef(db, id); return p && p.actif !== false; }).map((id) => consoLigneNeuve(db, id));
}
// rappels d'une saisie (jamais un refus) : lot périmé à cette date, stock insuffisant, lot sans numéro
function consoAlertes(db, L, date, sauf) {
  const out = []; const D = isoOK(date) ? date : todayISO();
  (Array.isArray(L) ? L : []).filter((l) => l && l.produitId).forEach((l) => { const p = maintProdDef(db, l.produitId); if (!p) return;
    if (isoOK(l.peremption) && l.peremption < D) out.push({ tone: 'bad', msg: `${p.nom} : lot à utiliser avant le ${fmtDate(l.peremption)}` });
    if (p.suiviStock && num(l.qty) > 0) { const st = r2(maintStock(db, p.id, D) + sum(consoUsages(db, p.id).filter((u) => u.id === sauf && u.date <= D), (u) => num(u.l.qty))); if (num(l.qty) > st + 1e-6) out.push({ tone: 'warn', msg: `${p.nom} : ${fmt(num(l.qty), 2)} ${p.unite || 'u'} pour ${fmt(Math.max(0, st), 2)} en stock le ${fmtDate(D)}.` }); }
    if (!String(l.numLot || '').trim()) out.push({ tone: 'info', msg: `${p.nom} : sans n° de lot, un rappel du fournisseur ne retrouvera pas ces flacons.` }); });
  return out;
}
// consommables d'un lot (tirage ou mise), d'un lot fini (et de ses habillages) : usages du plus ancien au plus récent
function consoDe(db, cible) {
  const U = consoUsages(db); const f = cible.type === 'fini' ? (db.lotsFinis || []).find((x) => x && x.id === cible.id) : null;
  return U.filter((u) => (cible.type === 'lot' ? u.kind === 'op' && u.lotId === cible.id : cible.type === 'hab' ? u.kind === 'hab' && u.id === cible.id : u.finiId === cible.id || (f && u.kind === 'op' && u.lotId && u.lotId === f.sourceLotId))).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}
const consoTexte = (l) => [l.nom, l.numLot ? `lot ${l.numLot}` : '', hasNum(l.qty) ? `${fmt(num(l.qty), 2)} ${l.unite || ''}`.trim() : ''].filter(Boolean).join(' · ');
const CONSO_ENTETES = ['Date', 'Saisie', 'Lot de flacons', 'Consommable', 'Nature', 'Lot du fournisseur', 'À utiliser avant le', 'Quantité', 'Unité'];
const consoRegistreLignes = (db, U) => U.slice().sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)).map((u) => { const p = maintProdDef(db, u.l.produitId); return [u.date, u.nom, u.code, (p && p.nom) || u.l.nom || '', p && p.nature ? hygLib(PMAINT_NATURES, p.nature) : '', u.l.numLot || '', u.l.peremption || '', hasNum(u.l.qty) ? num(u.l.qty) : '', u.l.unite || '']; });
const consoRegistre = (db, ok) => consoRegistreLignes(db, consoUsages(db).filter((u) => !ok || ok(u.date)));
