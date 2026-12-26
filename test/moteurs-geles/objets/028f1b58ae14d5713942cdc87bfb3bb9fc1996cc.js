/* ============ ÉQUIPEMENTS › MAINTENANCE : PRODUITS DE MAINTENANCE (0.36.0-alpha.1) ============
   Catalogue : db.produitsMaintenance [{ id, nom, fournisseur, fabricant, reference, usage, contactAlimentaire ('oui' | 'non' | ''),
   caveVinif ('oui' | 'non' | '' : utilisation en cave de vinification), composition, stockage, unite, suiviStock (bool), seuil (stock
   minimal), champs [{ label, valeur }] (champs personnalisés), fdsDate, fdsVersion, fdsNonRequise, actif, notes, cree, modifLe }].
   Documents : cible { type: 'produitMaintenance', id } (FDS, FT, attestation contact alimentaire), même dépôt groupé que les intrants.
   Stock (seulement si suiviStock) : db.mouvementsMaintenance [{ id, produitId, date, type ('entree' | 'sortie' | 'regul'), qty (positive
   pour une entrée ou une sortie, signée pour une régularisation), motif, numLot, notes, par, le }] ; le stock est recalculé, jamais stocké. */
const PMAINT_UNITES = ['u', 'kg', 'g', 'L', 'mL'];
const PMAINT_INFOS = [['fabricant', 'Fabricant', 120], ['composition', 'Composition', 600], ['stockage', 'Stockage', 400]];
const PMAINT_MOUV_TYPES = [['entree', 'Entrée (réception)'], ['sortie', 'Sortie (utilisation)'], ['regul', 'Régularisation (inventaire, casse, perte…)']];
const produitsMaint = (db) => (Array.isArray(db && db.produitsMaintenance) ? db.produitsMaintenance.filter((p) => p && p.id) : []);
const maintProdDef = (db, id) => produitsMaint(db).find((p) => p.id === id) || null;
const mouvementsMaint = (db, pid) => (Array.isArray(db && db.mouvementsMaintenance) ? db.mouvementsMaintenance.filter((m) => m && m.id && (!pid || m.produitId === pid)) : []);
const maintMouvSigne = (m) => (m.type === 'sortie' || m.type === 'conso' ? -Math.abs(num(m.qty)) : m.type === 'entree' ? Math.abs(num(m.qty)) : num(m.qty));
// 0.182.0-alpha.1 : consommables employés par un tirage, une mise, un habillage ou une mise en carton déduits (16qf), depuis le premier mouvement de stock
const maintConsoDepuis = (db, pid) => { const M = mouvementsMaint(db, pid); if (!M.length) return []; const d = M.reduce((a, m) => (!a || m.date < a ? m.date : a), ''); return consoUsages(db, pid).filter((u) => u.date >= d && num(u.l.qty) > 0); };
const maintConsoMouv = (u) => ({ id: `conso:${u.kind}:${u.id}:${hygLotCle(u.l.numLot || '')}`, produitId: u.l.produitId, date: u.date, type: 'conso', qty: num(u.l.qty), numLot: u.l.numLot || '', notes: `${u.nom} ${u.code}`.trim(), conso: { kind: u.kind, id: u.id }, le: '~' });
function maintStock(db, pid, date) { return r2(sum(mouvementsMaint(db, pid).filter((m) => !date || m.date <= date), maintMouvSigne) - sum(maintConsoDepuis(db, pid).filter((u) => !date || u.date <= date), (u) => num(u.l.qty))); }
function maintMouvHistorique(db, pid) {
  const M = [...mouvementsMaint(db, pid), ...maintConsoDepuis(db, pid).map(maintConsoMouv)].sort(maintMouvOrdre);
  let s = 0; return M.map((m) => { s += maintMouvSigne(m); return { ...m, signe: maintMouvSigne(m), solde: r2(s) }; });
}
const maintStockBas = (db, p) => !!(p && p.suiviStock && p.actif !== false && hasNum(p.seuil) && maintStock(db, p.id) <= num(p.seuil) + 1e-9);
const maintDocs = (db, id, cat) => ficheDocs(db, 'produitMaintenance', id, cat);
function maintFdsEtat(db, p, today) {
  if (!p) return { k: 'manquante', tone: 'bad', label: 'FDS manquante', n: 0 };
  if (p.fdsNonRequise) return { k: 'sansobjet', tone: '', label: 'FDS non requise', n: 0 };
  const n = maintDocs(db, p.id, 'fds').length; const date = derniereRevision(maintDocs(db, p.id, 'fds')) || (isoOK(p.fdsDate) ? p.fdsDate : '');
  const age = isoOK(date) ? daysBetween(date, today || todayISO()) / 365.25 : null;
  if (!n) return { k: 'manquante', tone: 'bad', label: 'FDS manquante', n };
  if (age != null && age > PROD_FDS_ANS) return { k: 'ancienne', tone: 'warn', label: `FDS du ${fmtDate(date)} (plus de ${PROD_FDS_ANS} ans)`, n, date };
  return { k: 'ok', tone: 'ok', label: date ? `FDS du ${fmtDate(date)}` : 'FDS jointe', n, date };
}
const maintFtEtat = (db, p) => { const L = p ? maintDocs(db, p.id, 'ft') : []; const d = derniereRevision(L); return L.length ? { k: 'ok', label: d ? `FT du ${fmtDate(d)}` : 'FT jointe' } : { k: 'manquante', label: 'pas de FT' }; };
const ON_VAL = (v) => (v === 'oui' || v === true ? 'oui' : v === 'non' || v === false ? 'non' : '');
const onLib = (v) => (ON_VAL(v) === 'oui' ? 'Oui' : ON_VAL(v) === 'non' ? 'Non' : '—');
// champs gérés ici : les autres (version suivante) sont gardés à la modification
function maintProduitSave(db, s, id) {
  s = s || {}; let nom = String(s.nom || '').trim().replace(/\s+/g, ' ').slice(0, 90); if (!id) nom = nomCasse(nom); /* 0.76.0-alpha.1 */ if (!nom) return fail('Nom du produit de maintenance requis.');
  if (produitsMaint(db).some((p) => p.id !== id && norm(p.nom).trim() === norm(nom).trim())) return fail(`Le produit « ${nom} » existe déjà.`);
  const t = (k, n) => String(s[k] == null ? '' : s[k]).trim().slice(0, n);
  const champs = (Array.isArray(s.champs) ? s.champs : []).map((c) => ({ label: String((c && c.label) || '').trim().slice(0, 60), valeur: String((c && c.valeur) || '').trim().slice(0, 300) })).filter((c) => c.label || c.valeur).slice(0, 20);
  if (champs.some((c) => !c.label)) return fail('Champ personnalisé : donnez-lui un nom.');
  if (s.seuil != null && String(s.seuil).trim() !== '' && !(hasNum(s.seuil) && num(s.seuil) >= 0)) return fail('Stock minimal : valeur positive ou nulle.');
  const x = { nom, fournisseur: t('fournisseur', 120), fabricant: t('fabricant', 120), reference: t('reference', 60), usage: t('usage', 300), contactAlimentaire: ON_VAL(s.contactAlimentaire), caveVinif: ON_VAL(s.caveVinif),
    composition: t('composition', 600), stockage: t('stockage', 1000), unite: PMAINT_UNITES.includes(s.unite) ? s.unite : 'u', suiviStock: !!s.suiviStock, seuil: hasNum(s.seuil) && String(s.seuil).trim() !== '' ? num(s.seuil) : null,
    champs, fdsNonRequise: !!s.fdsNonRequise, actif: s.actif !== false, notes: t('notes', 1000), modifLe: todayISO(), ...(clMarqueNorm(s.iaAVerifier) ? { iaAVerifier: clMarqueNorm(s.iaAVerifier) } : {}), ...maintProduitPlus(s) /* 0.159.0-alpha.1 : nature, classe alimentaire, sécurité, revendications… */ };
  const nsf = maintNsfSpec(db, s, id ? maintProdDef(db, id) : null); if (nsf.msg) return fail(nsf.msg, { champ: nsf.champ }); Object.assign(x, nsf.o); // 0.163.0-alpha.1 : certificat NSF, famille, matériel
  if (x.nature && typeof hygListesAssurer === 'function') hygListesAssurer(db, { maintNatures: [x.nature] });
  if (!Array.isArray(db.produitsMaintenance)) db.produitsMaintenance = [];
  if (id) { const p = maintProdDef(db, id); if (!p) return fail('Produit de maintenance introuvable.'); Object.assign(p, x); if (!p.nsfVerif) delete p.nsfVerif; if (typeof fdProduitRelier === 'function') fdProduitRelier(db, 'maintenance', id); if (typeof fdFabricantRelier === 'function') fdFabricantRelier(db, 'maintenance', id); return okr({ id }); }
  const p = { id: nid(db, 'pm'), ...x, cree: todayISO() }; db.produitsMaintenance.push(p); if (typeof fdProduitRelier === 'function') fdProduitRelier(db, 'maintenance', p.id); if (typeof fdFabricantRelier === 'function') fdFabricantRelier(db, 'maintenance', p.id); return okr({ id: p.id }); // 0.147.0-alpha.1 : fournisseur relié à sa liste
}
function maintProduitDelete(db, id) {
  if (!maintProdDef(db, id)) return fail('Produit de maintenance introuvable.');
  const nI = maintProduitUsages(db, id).length; if (nI) return fail(`Ce produit est cité par ${nI} intervention(s) de maintenance : désactivez-le plutôt que de le supprimer.`);
  const nL = maintProduitLignes(db, id).length; if (nL) return fail(`Ce produit est prévu sur ${nL} ligne(s) du plan de maintenance : retirez-le de ces lignes, ou désactivez-le.`); // 0.160.0-alpha.1
  { const nC = consoUsages(db, id).length; if (nC) return fail(`Ce produit est cité par ${nC} tirage(s), mise(s) ou habillage(s) : désactivez-le plutôt que de le supprimer.`); } // 0.182.0-alpha.1
  if (mouvementsMaint(db, id).length) return fail('Ce produit a des mouvements de stock : désactivez-le plutôt que de le supprimer.');
  const docs = (db.docs || []).filter((x) => x && x.cible && x.cible.type === 'produitMaintenance' && x.cible.id === id).map((x) => x.id);
  db.produitsMaintenance = db.produitsMaintenance.filter((p) => !(p && p.id === id)); if (docs.length) db.docs = db.docs.filter((x) => !docs.includes(x.id)); return okr({ docs });
}
/* ---------- produits utilisés dans une intervention de maintenance (0.91.0-alpha.1) ----------
   maintenance[].produits = [{ produitId, nom, qty?, unite?, numLot?, mouvementId? }] : quel produit (graisse, huile, joint…) a servi
   sur quel matériel, avec son lot. Produit au stock suivi + quantité → une sortie de stock liée (mouvementsMaintenance[].interventionId),
   créée, corrigée et retirée avec l'intervention : une version antérieure voit une sortie ordinaire (même stock) et garde les lignes. */
const MAINT_PRODUITS_MAX = 12;
// intervention (encore enregistrée) d'où vient un mouvement, sinon null
const maintMouvIntervention = (db, m) => (m && m.interventionId ? (Array.isArray(db.maintenance) ? db.maintenance : []).find((x) => x && x.id === m.interventionId) || null : null);
// lignes contrôlées → { lignes } | { msg, champ }
function maintInterventionProduits(db, L, avant) {
  const A = (Array.isArray(L) ? L : []).filter((l) => l && l.produitId); if (A.length > MAINT_PRODUITS_MAX) return { msg: `Produits utilisés : ${MAINT_PRODUITS_MAX} au plus par intervention.`, champ: 'produits' };
  const deja = new Set((avant && Array.isArray(avant.produits) ? avant.produits : []).filter(Boolean).map((l) => l.produitId)); const vus = new Set(); const out = [];
  for (let i = 0; i < A.length; i += 1) {
    const l = A[i]; const p = maintProdDef(db, l.produitId);
    if (!p && !deja.has(l.produitId)) return { msg: 'Produit de maintenance introuvable.', champ: `produits.${i}.produitId` };
    if (vus.has(l.produitId)) return { msg: `« ${(p && p.nom) || l.nom || ''} » est cité deux fois : gardez une seule ligne par produit.`, champ: `produits.${i}.produitId` }; vus.add(l.produitId);
    const o = { ...l, produitId: l.produitId, nom: (p && p.nom) || l.nom || '' }; ['qty', 'unite', 'numLot'].forEach((k) => { delete o[k]; }); // champs inconnus (version plus récente) gardés
    if (hasNum(l.qty)) { if (num(l.qty) < 0) return { msg: 'Quantité : valeur positive attendue.', champ: `produits.${i}.qty` }; if (num(l.qty) > 0) { o.qty = r2(num(l.qty)); o.unite = (p && p.unite) || l.unite || ''; } }
    const nl = String(l.numLot == null ? '' : l.numLot).trim().slice(0, 60); if (nl) o.numLot = nl;
    if (l.peremption && !isoValide(l.peremption)) return { msg: 'Date « à utiliser avant le » invalide.', champ: `produits.${i}.peremption` }; if (!l.peremption) delete o.peremption; // 0.159.0-alpha.1
    out.push(o);
  }
  return { lignes: out };
}
// sorties de stock de l'intervention m : une par produit au stock suivi et à la quantité renseignée
function maintInterventionMouvements(db, m, uid) {
  if (!Array.isArray(db.mouvementsMaintenance)) db.mouvementsMaintenance = [];
  const L = Array.isArray(m.produits) ? m.produits.filter(Boolean) : []; const lies = db.mouvementsMaintenance.filter((x) => x && x.interventionId === m.id);
  const veut = (l) => { const p = maintProdDef(db, l.produitId); return !!(p && p.suiviStock && num(l.qty) > 0); };
  const garde = new Set(L.filter((l) => veut(l) && l.mouvementId && lies.some((x) => x.id === l.mouvementId)).map((l) => l.mouvementId));
  db.mouvementsMaintenance = db.mouvementsMaintenance.filter((x) => !(x && x.interventionId === m.id && !garde.has(x.id))); // d'abord ce qui rend du stock
  const nomMat = m.equipementId ? lbl(db, 'equipements', m.equipementId) : ((typeof planMaintenance === 'function' ? planMaintenance(db) : []).find((x) => x && x.id === m.entreeId) || {}).libelle || m.libelle || '';
  for (let i = 0; i < L.length; i += 1) {
    const l = L[i]; if (!veut(l)) { delete l.mouvementId; continue; }
    // sortie déjà juste (même date, même quantité, même lot) : on n'y touche pas (ni date de modification, ni synchronisation inutile)
    const ex = garde.has(l.mouvementId) ? lies.find((x) => x.id === l.mouvementId) : null;
    if (ex && ex.produitId === l.produitId && ex.date === m.date && ex.type === 'sortie' && Math.abs(num(ex.qty) - num(l.qty)) < 1e-9 && String(ex.numLot || '') === String(l.numLot || '')) continue;
    const r = maintMouvementSave(db, { produitId: l.produitId, type: 'sortie', date: m.date, qty: l.qty, numLot: l.numLot || '', notes: `Intervention de maintenance${nomMat ? ` : ${nomMat}` : ''}`.slice(0, 300) }, garde.has(l.mouvementId) ? l.mouvementId : null, uid, { intervention: m.id });
    if (!r.ok) return fail(r.msg, { champ: `produits.${i}.qty` });
    l.mouvementId = r.id;
  }
  return okr();
}
// interventions qui citent un produit (les plus récentes d'abord) : { m, l, materiel }
function maintProduitUsages(db, pid) {
  const out = []; (Array.isArray(db && db.maintenance) ? db.maintenance : []).forEach((m) => { if (!m || !Array.isArray(m.produits)) return; const l = m.produits.find((y) => y && y.produitId === pid); if (!l) return;
    out.push({ m, l, materiel: m.equipementId ? lbl(db, 'equipements', m.equipementId) : ((typeof planMaintenance === 'function' ? planMaintenance(db) : []).find((x) => x && x.id === m.entreeId) || {}).libelle || m.libelle || '' }); });
  return out.sort((a, b) => String(b.m.date).localeCompare(String(a.m.date)));
}
// produits de maintenance utilisés sur un matériel (ses interventions) : { date, interventionId, produitId, nom, qty, unite, numLot, contact ('oui' | 'non' | '') }
function equipProduitsMaint(db, equipId) {
  const out = []; (typeof equipInterventions === 'function' ? equipInterventions(db, equipId) : []).forEach((m) => (Array.isArray(m.produits) ? m.produits : []).filter(Boolean).forEach((l) => { const p = maintProdDef(db, l.produitId);
    out.push({ date: m.date, interventionId: m.id, produitId: l.produitId, nom: (p && p.nom) || l.nom || '', qty: l.qty, unite: l.unite || (p && p.unite) || '', numLot: l.numLot || '', contact: p ? ON_VAL(p.contactAlimentaire) : '' }); }));
  return out;
}
// avertissements d'une intervention en cours de saisie (jamais un refus) : produit non apte au contact alimentaire, produit désactivé
function maintInterventionAlertes(db, s, R) {
  const X = maintProduitEcarts(db, R || null, s);
  const out = []; (Array.isArray(s && s.produits) ? s.produits : []).filter((l) => l && l.produitId).forEach((l) => { const p = maintProdDef(db, l.produitId); if (!p) return;
    const E = X.filter((x) => x.produitId === p.id); E.forEach((x) => out.push({ tone: 'bad', msg: `Non conforme : ${maintEcartTexte(db, x)}.`, ecart: x.type })); // 0.159.0-alpha.1 : noté dans l'intervention
    if (E.some((x) => x.type === 'contact')) { /* déjà dit */ } else if (ON_VAL(p.contactAlimentaire) === 'non') out.push({ tone: 'warn', msg: `${p.nom} n’est pas apte au contact alimentaire : à ne pas utiliser sur une partie en contact avec le moût ou le vin.` });
    else if (!ON_VAL(p.contactAlimentaire)) out.push({ tone: 'info', msg: `${p.nom} : aptitude au contact alimentaire non renseignée sur sa fiche.` });
    if (p.actif === false) out.push({ tone: 'warn', msg: `${p.nom} est désactivé (plus proposé).` }); });
  return [...out, ...maintLieuAlertes(db, s), ...nsfAlertes(db, s)]; // 0.163.0-alpha.1 : certificat NSF absent ou jamais vérifié (alerte simple)
}
// ordre des mouvements : date, puis moment de la saisie (0.38.0-alpha.3 : le même partout ; une modification garde sa place)
const maintMouvOrdre = (a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : String(a.le || '').localeCompare(String(b.le || '')));
// première date où le mouvement saisi creuse un stock négatif, consommables compris ; un manque déjà là (consommable noté sans réception) ne bloque rien
function maintStockManque(avant, apres, C) {
  const fil = (L) => { const M = {}; let s = 0; [...L, ...C].sort(maintMouvOrdre).forEach((m) => { s += maintMouvSigne(m); M[m.date] = s; }); return M; }; const a = fil(avant); const b = fil(apres);
  let sa = 0; let sb = 0; for (const d of uniq([...Object.keys(a), ...Object.keys(b)]).sort()) { const pb = sb; if (a[d] !== undefined) sa = a[d]; if (b[d] !== undefined) sb = b[d]; if (sb < -1e-6 && sb < sa - 1e-6) return { date: d, avant: Math.max(0, pb) }; } return null;
}
function maintMouvementSave(db, s, id, uid, o) {
  s = s || {}; const p = maintProdDef(db, s.produitId); if (!p) return fail('Produit de maintenance introuvable.');
  if (!p.suiviStock) return fail('Le suivi du stock n’est pas activé pour ce produit.');
  if (!PMAINT_MOUV_TYPES.some((x) => x[0] === s.type)) return fail('Type de mouvement inconnu.');
  if (s.peremption && !isoValide(s.peremption)) return fail('Date « à utiliser avant le » invalide.', { champ: 'peremption' }); // 0.159.0-alpha.1
  if (!isoOK(s.date)) return fail('Date du mouvement invalide.'); if (isLocked(db, s.date)) return fail('Cette date appartient à une campagne figée.');
  const old = id ? mouvementsMaint(db).find((m) => m.id === id) : null; if (id && !old) return fail('Mouvement introuvable.'); if (old && isLocked(db, old.date)) return fail('Mouvement verrouillé (campagne figée).');
  // 0.91.0-alpha.1 : la sortie de stock d'une intervention se corrige dans l'intervention (o.intervention = son identifiant)
  if (old && maintMouvIntervention(db, old) && !(o && o.intervention === old.interventionId)) return fail('Cette sortie vient d’une intervention de maintenance : corrigez la quantité dans l’intervention.');
  let qty;
  if (s.type === 'regul' && s.mode === 'compte') { if (!hasNum(s.compte) || num(s.compte) < 0) return fail('Quantité comptée : valeur positive ou nulle requise.'); const st = r2(sum(mouvementsMaint(db, p.id).filter((m) => m.id !== id && m.date <= s.date), maintMouvSigne) - sum(maintConsoDepuis(db, p.id).filter((u) => u.date <= s.date), (u) => num(u.l.qty))); qty = r2(num(s.compte) - st); if (Math.abs(qty) < 1e-9) return fail('Le stock compté est égal au stock calculé : rien à régulariser.'); }
  else { if (!hasNum(s.qty) || Math.abs(num(s.qty)) < 1e-9) return fail('Quantité : valeur non nulle requise.'); qty = s.type === 'regul' ? r2(num(s.qty)) : r2(Math.abs(num(s.qty))); }
  const notes = String(s.notes || '').trim().slice(0, 300); const motif = s.type === 'regul' ? (REGUL_MOTIFS.some((m) => m[0] === s.motif) ? s.motif : 'autre') : '';
  if (s.type === 'regul' && s.mode !== 'compte' && ['casse', 'perte', 'peremption', 'echantillon', 'retour'].includes(motif) && qty > 0) qty = -qty; // un comptage donne le signe de lui-même
  if (motif === 'autre' && !notes) return fail('Motif « Autre » : précisez la raison dans les notes.');
  const x = { produitId: p.id, date: s.date, type: s.type, qty, motif, numLot: String(s.numLot || '').trim().slice(0, 60), notes, ...(s.type === 'entree' && isoOK(s.peremption) ? { peremption: s.peremption } : {}), ...(s.type === 'regul' && s.mode === 'compte' ? { compte: r2(num(s.compte)) } : {}), ...(o && o.intervention ? { interventionId: o.intervention } : {}), par: uid || '', le: new Date().toISOString() };
  // stock jamais négatif après le mouvement (à sa date et ensuite)
  const tous = mouvementsMaint(db, p.id); const L = (old ? tous.map((m) => (m.id === id ? { ...x, id, le: old.le || x.le } : m)) : [...tous, { ...x, id: '_' }]).sort(maintMouvOrdre); // tri stable : à égalité, l'ordre de saisie
  { const C = consoUsages(db, p.id).filter((u) => num(u.l.qty) > 0 && L.length && u.date >= L[0].date).map(maintConsoMouv); if (C.length) { const k = maintStockManque(tous, L, C); if (k) return fail(`Stock insuffisant au ${fmtDate(k.date)} (${fmt(k.avant, 2)} ${p.unite}).`); } } // 0.182.0-alpha.1 : consommables des flacons compris
  let st = 0; for (const m of L) { st += maintMouvSigne(m); if (st < -1e-6) return fail(`Stock insuffisant au ${fmtDate(m.date)} (${fmt(st - maintMouvSigne(m), 2)} ${p.unite}).`); }
  if (!Array.isArray(db.mouvementsMaintenance)) db.mouvementsMaintenance = [];
  if (old) { delete old.compte; delete old.peremption; Object.assign(old, x, { le: old.le || x.le, modifLe: x.le }); return okr({ id: old.id }); }
  const m = { id: nid(db, 'mm'), ...x }; db.mouvementsMaintenance.push(m); return okr({ id: m.id });
}
function maintMouvementDelete(db, id) {
  const m = mouvementsMaint(db).find((x) => x.id === id); if (!m) return fail('Mouvement introuvable.'); if (isLocked(db, m.date)) return fail('Mouvement verrouillé (campagne figée).');
  if (maintMouvIntervention(db, m)) return fail('Cette sortie vient d’une intervention de maintenance : retirez le produit de l’intervention.');
  const reste = mouvementsMaint(db, m.produitId).filter((x) => x.id !== id).sort(maintMouvOrdre); let st = 0;
  for (const x of reste) { st += maintMouvSigne(x); if (st < -1e-6) return fail('Supprimer ce mouvement rendrait le stock négatif.'); }
  db.mouvementsMaintenance = db.mouvementsMaintenance.filter((x) => !(x && x.id === id)); return okr();
}
// « contact alimentaire » lu dans une FT / FDS (NSF H1, règlement (CE) 1935/2004, « food grade »…)
function maintContactDetecter(texte) {
  const L = String(texte || '').split('\n').map((x) => lot3Plier(x)); let pos = false; let neg = false;
  L.forEach((l) => {
    if (!/(contact alimentaire|contact avec (les )?(denrees|aliments)|food contact|food grade|nsf ?h1|nsf ?h2|nsf ?3h|1935\/2004|qualite alimentaire|alimentarite)/.test(l)) return;
    if (/(nsf ?h2|non (agree|homologue|autorise|adapte|apte)|pas (de )?contact|ne (doit|peut) pas|interdit|not (suitable|approved|for food))/.test(l)) neg = true; else pos = true;
  });
  // 0.203.0-alpha.1 (audit L3b-01) : « n'est pas apte au contact alimentaire », « impropre au contact… » : même lecture des refus que le bio (16db)
  if (!neg && pos) neg = clPhrases(texte).some((l) => CL_CONTACT.test(l) && CL_CONTACT_NEG.test(l) && !CL_CONTACT_SAUF.test(l));
  return neg ? 'non' : pos ? 'oui' : '';
}

/* ---------- fiche récapitulative des produits de maintenance ---------- */
const RECAP_MAINT_COLS = [['nom', 'Produit'], ['fournisseur', 'Fournisseur'], ['fabricant', 'Fabricant'], ['reference', 'Référence'], ['usage', 'Usage'], ['contactAlimentaire', 'Apte au contact alimentaire'],
  ['caveVinif', 'Utilisation en cave de vinification'], ['nature', 'Nature'], ['classeAlim', 'Classe alimentaire'], ['nsf', 'Certificat NSF'], ['famille', 'Famille'], ['materiel', 'Matériel qui l’emploie'], ['revendications', 'Revendications'], ['conditionnement', 'Conditionnement'], ['temperature', 'Température d’emploi'], ['mention', 'Mention d’avertissement'], ['pictos', 'Pictogrammes de danger'], ['phrasesH', 'Mentions de danger'], ['epi', 'Protections individuelles'], ['incompatibilites', 'Matières incompatibles'], ['urgence', 'Numéro d’appel d’urgence'], ['composition', 'Composition'], ['stockage', 'Stockage'], ['stock', 'Stock actuel'], ['seuil', 'Stock minimal'], ['fds', 'FDS'], ['ft', 'Fiche technique'], ['champs', 'Champs personnalisés'], ['notes', 'Notes']];
const RECAP_MAINT_DEFAUT = ['nom', 'fournisseur', 'usage', 'contactAlimentaire', 'caveVinif', 'stock', 'fds'];
// valeurs d'un produit de maintenance, par colonne (0.167.0-alpha.1 : partagées avec les listes à imprimer, 16cv)
function maintProduitValeurs(db, p, auj) {
  return { nom: p.nom, fournisseur: p.fournisseur || '', fabricant: p.fabricant || '', reference: p.reference || '', usage: p.usage || '', contactAlimentaire: onLib(p.contactAlimentaire), caveVinif: onLib(p.caveVinif),
    nature: p.nature ? hygLib(PMAINT_NATURES, p.nature) : '', classeAlim: [hygLib(PMAINT_CLASSES, maintClasse(p)), p.classeRef].filter(Boolean).join(' · '), revendications: hygRevPastilles(db, p).map((x) => x.texte).join(' ; '), conditionnement: p.conditionnement || '', temperature: p.temperature || '',
    mention: p.mention ? hygLib(HYG_MENTIONS, p.mention) : '', pictos: (p.pictos || []).map((c) => hygLib(HYG_PICTOS, c)).join(', '), phrasesH: p.phrasesH || '', epi: [(p.epi || []).map((x) => hygLib(HYG_EPI, x)).join(', '), p.epiConditions].filter(Boolean).join(' ; '), incompatibilites: p.incompatibilites || '', urgence: p.urgence || '', // 0.159.0-alpha.1
    nsf: nsfAnnonce(p) ? [nsfCodes(p).join(', '), nsfNumero(p) ? `n° ${nsfNumero(p)}` : '', nsfEtat(db, p, auj).label].filter(Boolean).join(' · ') : '', famille: maintFamilleLib(p), materiel: (p.equipementIds || []).map((id) => lbl(db, 'equipements', id)).filter(Boolean).join(', '), // 0.163.0-alpha.1
    composition: p.composition || '', stockage: p.stockage || '', stock: p.suiviStock ? `${fmt(maintStock(db, p.id), 2)} ${p.unite || 'u'}` : 'non suivi', seuil: p.suiviStock && hasNum(p.seuil) ? `${fmt(p.seuil, 2)} ${p.unite || 'u'}` : '',
    fds: maintFdsEtat(db, p, auj).label, ft: maintFtEtat(db, p).label, champs: (p.champs || []).map((c) => `${c.label} : ${c.valeur}`).join(' ; '), notes: p.notes || '' };
}
function recapMaintenance(db, cols, o = {}) {
  const C = RECAP_MAINT_COLS.filter(([k]) => (cols || RECAP_MAINT_DEFAUT).includes(k)); const auj = o.today || todayISO();
  const P = produitsMaint(db).filter((p) => o.inactifs || p.actif !== false).sort((a, b) => a.nom.localeCompare(b.nom, 'fr'));
  const lignes = P.map((p) => {
    const v = maintProduitValeurs(db, p, auj);
    return { id: p.id, cells: C.map(([k]) => v[k]) };
  });
  return { entetes: C.map((c) => c[1]), cles: C.map((c) => c[0]), lignes };
}
