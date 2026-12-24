/* ============ PRODUITS, LIEUX ET CUVES : LES RESTES (0.182.0-alpha.1) ============
   Zones d'un matériel saisies sur sa fiche (lists.equipements[].zones), alerte quand un vin entre dans une cuve nettoyée avec un produit non
   autorisé pour sa revendication, lieux d'emploi des produits de maintenance (produitsMaintenance[].lieux), certificat NSF des produits d'hygiène
   (produitsHygiene[].nsfNumero, nsfCodes, nsfLe, nsfVerif — mêmes champs qu'en maintenance, 16qc), quantité de produit calculée d'après la
   concentration et le volume de solution (hygiene[].produits[].solutionL), pièce jointe d'une réception (documents de cible receptionHygiene). */

/* ---------- zones d'un matériel ---------- */
const equipZonesNorm = (L) => uniq((Array.isArray(L) ? L : []).filter((z) => typeof z === 'string' && hygLieuConnu(z)));
const equipZones = (db, id) => { const e = (((db && db.lists) || {}).equipements || []).find((x) => x && x.id === id); return e ? equipZonesNorm(e.zones) : []; };

/* ---------- vin versé dans une cuve nettoyée avec un produit non autorisé pour sa revendication ---------- */
// versements de la saisie : [{ cid, qualifs }] ; f = état du formulaire, R = état de la cave à cette date (opération corrigée exclue)
function hygVersements(db, R, type, f) {
  const qDe = (pids) => uniq((pids || []).map((id) => ((R.lots || {})[((R.pinfo || {})[id] || {}).lotId] || {}).qualif).filter(Boolean)); const L0 = (a) => (Array.isArray(a) ? a.filter((x) => x && typeof x === 'object') : []);
  let Q = qDe([f.portionId, ...L0(f.sources).map((s) => s.portionId)]);
  if (!Q.length) Q = uniq([...L0(f.charges).map((c) => ((db.ops || []).find((o) => o && o.id === c.apportId) || {}).qualifId), ...L0(f.entrees).map((e) => e.qualifId), ...(['reprise', 'pressurage'].includes(type) ? [f.qualifId] : [])].filter(Boolean));
  const out = liqDestinations({ ...f, type, ...(f.envoiDestId ? { envoi: { destId: f.envoiDestId } } : {}) }).map((d) => ({ cid: d.cid, qualifs: Q }));
  L0(f.mouvs).forEach((m) => { const cid = m.destId || f.destId; const q = m.portionId ? qDe([m.portionId]) : Q; if (cid) out.push({ cid, qualifs: q }); }); L0(f.autres).forEach((a) => { if (a.contenantId) out.push({ cid: a.contenantId, qualifs: Q }); });
  const par = new Map(); out.forEach((x) => par.set(x.cid, uniq([...(par.get(x.cid) || []), ...x.qualifs]))); return [...par].map(([cid, qualifs]) => ({ cid, qualifs }));
}
// nettoyages de la cuve depuis sa dernière vidange, avec un produit restreint pour ce vin : [{ cid, date, hygieneId, produitId, qualifs, repris }]
function hygCuveNettoyeeAlertes(db, R, type, f) {
  if (!R || !f || !(db.hygiene || []).length) return []; const D = isoOK(f.date) ? f.date : todayISO(); const out = [];
  hygVersements(db, R, type, f).forEach(({ cid, qualifs }) => {
    if (!qualifs.length || Object.values(R.portions || {}).some((p) => p && p.contenantId === cid && num(p.vol) > 0.5)) return; // cuve déjà occupée : le nettoyage est d'avant ce vin
    const v = (R.evts || []).filter((x) => x.contenantId === cid && x.type === 'vidange').map((x) => x.date).pop() || hygJourPlus(D, -365);
    const H = db.hygiene.filter((h) => h && isoOK(h.date) && h.date >= v && h.date <= D && hygVise(h, 'contenant', cid)).sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0)); const vus = new Set();
    H.slice().reverse().forEach((h) => (Array.isArray(h.produits) ? h.produits : []).forEach((l) => { const p = l && hygDef(db, l.produitId); if (!p || vus.has(p.id)) return; vus.add(p.id); const non = qualifs.map((q) => ({ q, statut: hygRevStatut(p, q) })).filter((x) => x.statut === 'horsChai' || x.statut === 'interdit'); if (!non.length) return;
      const apres = H.filter((y) => y !== h && y.date > h.date).pop(); out.push({ cid, date: h.date, hygieneId: h.id, produitId: p.id, qualifs: non, repris: apres ? apres.date : '' }); }));
  });
  return out;
}
const hygJourPlus = (d, n) => { const x = new Date(`${d}T12:00:00Z`); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
function hygCuveNettoyeeTexte(db, a) {
  const hc = a.qualifs.filter((x) => x.statut === 'horsChai').map((x) => qLabel(x.q)); const ni = a.qualifs.filter((x) => x.statut === 'interdit').map((x) => qLabel(x.q));
  return `${contName(db, a.cid)} : nettoyé le ${fmtDate(a.date)} avec « ${hygEcartProduitNom(db, a.produitId)} » (${[hc.length ? `hors chai seulement en ${hc.join(', ')}` : '', ni.length ? `non autorisé en ${ni.join(', ')}` : ''].filter(Boolean).join(' ; ')})`;
}

/* ---------- lieux d'emploi des produits de maintenance ---------- */
const maintLieuxMateriel = (db, s) => uniq(maintMaterielDe(db, s).flatMap((e) => hygLieuxCible(db, 'equipement', e.id)));
// produits prévus pour d'autres lieux que ceux du matériel : { id: [lieux prévus] } — en fin de liste, avec une alerte (jamais un refus)
function maintProduitsAilleurs(db, s) { const L = maintLieuxMateriel(db, s); const out = {}; if (!L.length) return out; produitsMaint(db).forEach((p) => { if (!hygLieuConvient(p, L)) out[p.id] = hygProduitLieux(p); }); return out; }
const maintLieuAlertes = (db, s) => { const A = maintProduitsAilleurs(db, s); return (Array.isArray(s && s.produits) ? s.produits : []).filter((l) => l && A[l.produitId]).map((l) => ({ tone: 'warn', msg: `${(maintProdDef(db, l.produitId) || {}).nom || ''} : prévu pour ${hygLieuxTexte(A[l.produitId])}`, lieu: true })); };

/* ---------- certificat NSF d'un produit d'hygiène ---------- */
// un nettoyant porte une catégorie (A…, D…, E…) hors des catégories de l'atelier : tout code bien formé est gardé, un code d'ingrédient (HX…) jamais
const nsfCodesLibres = (L) => { const V = uniq((Array.isArray(L) ? L : String(L || '').split(/[,;/\s]+/)).map((x) => String(x || '').toUpperCase().replace(/[^A-Z0-9]/g, '')).filter((c) => NSF_CODE_IDS.includes(c) || /^[A-Z]\d{1,2}$/.test(c))); return V.slice(0, 8); };
function hygNsfSpec(s, p0) {
  const o = {}; s = s || {}; if (s.nsfNumero !== undefined) o.nsfNumero = nsfNumeroNorm(s.nsfNumero); if (s.nsfCodes !== undefined) o.nsfCodes = nsfCodesLibres(s.nsfCodes);
  if (s.nsfLe !== undefined) { if (s.nsfLe && !isoValide(s.nsfLe)) return { msg: 'Date du certificat NSF invalide.', champ: 'nsfLe' }; o.nsfLe = s.nsfLe || ''; }
  if (p0 && p0.nsfVerif && o.nsfNumero !== undefined && o.nsfNumero !== nsfNumeroNorm(p0.nsfNumero)) o.nsfVerif = null; return { o };
}

/* ---------- quantité de produit d'une solution ---------- */
// dans l'unité du produit (L ou kg) ; null = calcul impossible (pur, pièces, g/L d'un liquide compté en litres…)
function hygQteSolution(p, conc, volL) {
  if (!p || !hasNum(conc) || !hasNum(volL) || num(conc) <= 0 || num(volL) <= 0) return null; const c = num(conc); const v = num(volL); const u = p.concUnite || '%';
  const k = { L: { '%': 100, 'mL/L': 1000, 'mL/hL': 100000 }, kg: { '%': 100, 'g/L': 1000, 'g/hL': 100000 } }[p.unite || 'L']; return k && k[u] ? r3((v * c) / k[u]) : null;
}

/* ---------- réception d'hygiène : bon joint ---------- */
const hygReceptionLignes = (db, id) => (id ? hygMouvements(db).filter((m) => m.reception === id) : []);
const hygReceptionDocs = (db, id) => (id ? (db.docs || []).filter((d) => d && d.cible && d.cible.type === 'receptionHygiene' && d.cible.id === id && !d.archive) : []);
