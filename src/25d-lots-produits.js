/* ============ TRAÇABILITÉ D'UN LOT DE PRODUIT D'HYGIÈNE OU DE MAINTENANCE (0.172.0-alpha.1) ============
   Rappel d'un lot par le fournisseur (« Peracide, lot HY-24-118 ») : où il a servi (cuves, matériel, locaux), quand, et quels vins sont passés
   ensuite. Recherche par le n° de lot dans Traçabilité et dans la recherche de l'en-tête ; rien n'est gardé.
   « Ensuite » : contenant → premier remplissage qui suit le nettoyage ; matériel → première opération qui l'emploie ensuite (opEquipIds). Une autre
   entrée du journal d'hygiène entre les deux est signalée (nettoyé de nouveau). */
const LOT_PROD_DOMAINES = { hygiene: 'Produit d’hygiène', maintenance: 'Produit de maintenance' };
const lotProdCle = (dom, pid, numLot) => `${dom}|${pid}|${hygLotCle(numLot)}`;
// lots dont le n° contient la recherche (au moins deux signes utiles) : [{ cle, domaine, produitId, nom, numLot, recuLe, derniere, n }]
function lotsProduitsChercher(db, q) {
  const k = hygLotCle(q); if (k.length < 2) return []; const out = [];
  hygListe(db).forEach((p) => hygLotsSuivis(db, p.id).forEach((x) => { if (hygLotCle(x.numLot).includes(k)) out.push({ cle: lotProdCle('hygiene', p.id, x.numLot), domaine: 'hygiene', produitId: p.id, nom: p.nom, numLot: x.numLot, recuLe: x.recuLe || '', derniere: x.derniere || '', n: x.n }); }));
  produitsMaint(db).forEach((p) => maintLotsDuProduit(db, p.id).forEach((x) => { if (hygLotCle(x.numLot).includes(k)) out.push({ cle: lotProdCle('maintenance', p.id, x.numLot), domaine: 'maintenance', produitId: p.id, nom: p.nom, numLot: x.numLot, recuLe: x.recuLe || '', derniere: x.derniere || '', n: x.n }); }));
  return out.sort((a, b) => String(b.derniere || b.recuLe).localeCompare(String(a.derniere || a.recuLe)) || a.nom.localeCompare(b.nom, 'fr')).slice(0, 40);
}
// ce qui a suivi un nettoyage ou une intervention : { date, opId, lots [ids], repris (date d'un nouveau nettoyage avant ce passage) } | null
function lotProdEnsuite(db, X, c, date, saufId) {
  let date2 = ''; let opId = ''; let lots = [];
  if (c.type === 'contenant') { const e = (X.evts[c.id] || []).find((x) => x.date >= date); if (!e) return null; date2 = e.date; opId = e.opId; lots = e.lots || []; }
  else if (c.type === 'equipement') { const o = (X.usages[c.id] || []).find((x) => x.date >= date); if (!o) return null; date2 = o.date; opId = o.id; lots = X.lotsDe(o); }
  else return null;
  const r = (X.hyg[`${c.type}:${c.id}`] || []).find((h) => h.id !== saufId && h.date > date && h.date <= date2);
  return { date: date2, opId, lots, repris: r ? r.date : '' };
}
function lotProdIndex(db) {
  const E = hygEvenements(db); const evts = {}; (E.evts || []).forEach((x) => { if (x && x.type === 'remplissage') (evts[x.contenantId] = evts[x.contenantId] || []).push(x); });
  const usages = {}; [...(db.ops || [])].filter((o) => o && isoOK(o.date)).sort(byDate).forEach((o) => opEquipIds(o).forEach((id) => { (usages[id] = usages[id] || []).push(o); }));
  const parOp = new Map(); Object.keys(E.R.opsByLot || {}).forEach((lid) => (E.R.opsByLot[lid] || []).forEach((oid) => { const L = parOp.get(oid); if (L) L.push(lid); else parOp.set(oid, [lid]); }));
  const hyg = {}; [...(db.hygiene || [])].filter((h) => h && isoOK(h.date)).sort((a, b) => (a.date < b.date ? -1 : 1)).forEach((h) => hygCiblesDe(h).forEach((c) => { const k = `${c.type}:${c.id}`; (hyg[k] = hyg[k] || []).push(h); }));
  return { R: E.R, evts, usages, hyg, lotsDe: (o) => (o.type === 'apport' ? [] : uniq(parOp.get(o.id) || [])) };
}
// dossier d'un lot : { ok, domaine, produit, numLot, peremption, lot, receptions, utilisations [{ id, date, action, qty, unite, operateurs, cibles [{ type, id, nom, ensuite }] }], vins [ids], finis [ids] }
function lotProduitDossier(db, domaine, produitId, numLot) {
  const maint = domaine === 'maintenance'; const p = maint ? maintProdDef(db, produitId) : hygDef(db, produitId); if (!p) return fail('Produit introuvable.');
  const k = hygLotCle(numLot); const lot = (maint ? maintLotsDuProduit(db, p.id) : hygLotsSuivis(db, p.id)).find((x) => hygLotCle(x.numLot) === k); if (!lot) return fail('Lot introuvable pour ce produit.');
  const X = lotProdIndex(db); const nomDe = (c) => hygCibleNom(db, c.type, c.id) || c.id;
  const receptions = (maint ? mouvementsMaint(db, p.id) : hygMouvements(db, p.id)).filter((m) => m.type === 'entree' && m.numLot && hygLotCle(m.numLot) === k).sort((a, b) => (a.date < b.date ? -1 : 1)).map((m) => ({ id: m.id, date: m.date, qty: num(m.qty), fournisseur: m.fournisseur || p.fournisseur || '', bon: m.bon || '', peremption: m.peremption || '', notes: m.notes || '' }));
  const utilisations = maint
    ? maintProduitUsages(db, p.id).filter((u) => u.l.numLot && hygLotCle(u.l.numLot) === k).map(({ m, l }) => ({ id: m.id, date: m.date, action: hygLib(MAINT_TYPES, m.type), qty: hasNum(l.qty) ? num(l.qty) : null, unite: l.unite || p.unite || '', operateurs: m.operateurs || [], cibles: maintMaterielDe(db, m).map((e) => ({ type: 'equipement', id: e.id })) }))
    : hygEntreesDuLot(db, numLot, p.id).map((h) => { const l = h.produits.find((y) => y && y.produitId === p.id && y.numLot && hygLotCle(y.numLot) === k); return { id: h.id, date: h.date, action: hygActionsTexte(db, h), qty: hasNum(l.quantite) ? num(l.quantite) : null, unite: l.unite || p.unite || '', operateurs: h.operateurs || [], cibles: hygCiblesDe(h).map((c) => ({ type: c.type, id: c.id })) }; });
  utilisations.forEach((u) => { u.cibles = u.cibles.map((c) => ({ ...c, nom: nomDe(c), ensuite: lotProdEnsuite(db, X, c, u.date, u.id) })); });
  // 0.182.0-alpha.1 : consommables employés sur des flacons — le tirage ou la mise donne son lot, l'habillage son lot fini
  const finisConso = []; if (maint) consoUsages(db, p.id).filter((u) => u.l.numLot && hygLotCle(u.l.numLot) === k).forEach((u) => { if (u.kind === 'hab' && u.finiId) finisConso.push(u.finiId);
    utilisations.push({ id: u.id, date: u.date, action: u.nom, qty: hasNum(u.l.qty) ? num(u.l.qty) : null, unite: u.l.unite || p.unite || '', operateurs: u.x.operateurs || [], conso: u.kind, cibles: [{ type: u.kind === 'hab' ? 'habillage' : 'flacons', id: u.id, nom: u.code || '—', ensuite: u.lotId ? { date: u.date, opId: u.id, lots: [u.lotId], repris: '' } : null }] }); });
  utilisations.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const vins = uniq(utilisations.flatMap((u) => u.cibles.flatMap((c) => (c.ensuite ? c.ensuite.lots : [])))).filter((id) => lotById(db, id));
  const aval = new Set(vins); vins.forEach((id) => descendants(db, id).forEach((x) => aval.add(x))); const finis = uniq([...finisConso, ...[...aval].flatMap((id) => finisAval(db, id).map((f) => f.id))]);
  return okr({ domaine: maint ? 'maintenance' : 'hygiene', produit: p, numLot: lot.numLot, peremption: lot.peremption || '', lot, receptions, utilisations, vins, finis });
}

/* ---------- mode audit : fiches d'enregistrement imprimées ---------- */
const FICHES_AUDIT_MAX = 300;
// une fiche se réaffiche tant qu'au moins un de ses éléments existe encore
const ficheElements = (db, x) => [...(x.sources || []), ...(Array.isArray(x.entites) ? x.entites : [])].filter((s) => s && s.id && (s.kind === 'op' ? (db.ops || []).some((o) => o && o.id === s.id) : s.kind === 'prev' ? (db.previsions || []).some((p) => p && p.id === s.id) : (db[FICHE_ENTITES[s.kind]] || []).some((y) => y && y.id === s.id)));
const fichesImprimees = (db, du, au) => (db.fiches || []).filter((x) => x && x.id && isoOK(x.date) && (!du || x.date >= du) && (!au || x.date <= au)).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : String(b.ordre || '').localeCompare(String(a.ordre || ''))));
const ficheTitreAudit = (x) => `Fiche imprimée ${x.ordre || fmtDate(x.date)}`;
const auditFiches = (db, a) => { const I = { op: new Set((db.ops || []).map((o) => o && o.id)), prev: new Set((db.previsions || []).map((o) => o && o.id)) };
  return fichesImprimees(db, a && a.debut, a && a.fin).filter((x) => (x.sources || []).some((s) => s && I[s.kind] && I[s.kind].has(s.id)) || ficheElements(db, { entites: x.entites }).length).slice(0, FICHES_AUDIT_MAX); };
