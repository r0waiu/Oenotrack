/* =================================================================================================
   16yi-edr-champagne.js — 0.136.0-alpha.1 : déclaration de récolte Champagne (eDR du Comité Champagne)
   Forme relevée le 18/12/2026 sur une eDR et la notice de la déclaration de récolte 2026 du Comité Champagne fournies par
   l'exploitation (documents hors dépôt, jamais copiés) : surfaces en production, 1re et 2e feuille ; cadres par mode de faire-valoir
   (I propriété, II fermage, III métayages en espèces, IV métayages en nature, V bailleur) — surface, kg vendus, kg conservés, kg en
   réserve, total, dépassement du rendement autorisé (kg), rebêches (hL) ; récapitulatif par pressoir, lieu de stockage et
   dénomination particulière — kg vendus, kg conservés, CAF individuelle et collective, réserve, kg de raisin, moûts blancs et rouges
   (hL), dépassement (kg, hL), rebêches (hL) ; engagement de livrer le dépassement à la transformation en alcool avant le 15 décembre
   de l'année suivante. Notice 2026 : rendement disponible 8 800 kg/ha, réserve jusqu'à 6 700 kg/ha si le plafond du récoltant le
   permet ; dépôt au plus tard le 5 novembre ; un centre de pressurage informatisé télétransmet pour ses livreurs sous mandat.
   Valeurs proposées (rendement, réserve) : à vérifier chaque année, réglées dans la déclaration (d.champagne).
   parcelles[].faireValoir (EDR_FV), .bailleur (nom du bailleur ou du métayer), .partage (0 à 1), .feuille ('' en production, '1', '2')
   d.champagne = { rendementKg, reserveMaxKg, reserveRestanteKg, pressoir, lignes { [clé]: { vendus, reserve } }, caf { [clé]: { i, c } } }
   ================================================================================================= */

const EDR_FV = [
  { id: 'propriete', label: 'Propriété', cadre: 'I' }, { id: 'fermage', label: 'Fermage', cadre: 'II' },
  { id: 'metayage_especes', label: 'Métayage en espèces', cadre: 'III' }, { id: 'metayage_nature', label: 'Métayage en nature', cadre: 'IV' },
  { id: 'bailleur', label: 'Vigne donnée en métayage (vous êtes le bailleur)', cadre: 'V' },
];
const EDR_CADRES = [['I', 'Cadre I — propriété'], ['II', 'Cadre II — fermage'], ['III', 'Cadre III — métayages en espèces'], ['IV', 'Cadre IV — métayages en nature'], ['V', 'Cadre V — bailleur']];
const EDR_FEUILLES = [{ id: '', label: 'En production' }, { id: '1', label: '1re feuille' }, { id: '2', label: '2e feuille' }];
const EDR_RENDEMENT_DEFAUT = 8800; // kg/ha disponibles (notice 2026 du Comité Champagne, à vérifier chaque année)
const EDR_RESERVE_DEFAUT = 6700; // kg/ha au plus en réserve (notice 2026, à vérifier)
const EDR_MENTION = 'Données à reporter dans la déclaration de récolte du Comité Champagne (extranet professionnel), au plus tard le 5 novembre (date 2026, à vérifier chaque année). Rendement et réserve proposés d’après la notice 2026 : à vérifier.';

// faire-valoir d'une parcelle (fiche de la parcelle) : champs absents = gardés ; refus sous le champ
function edrParcelleNorm(s) {
  const o = {};
  if ('faireValoir' in s) { const v = String(s.faireValoir || ''); if (v && !EDR_FV.some((x) => x.id === v)) return { msg: 'Mode de faire-valoir inconnu.', champ: 'faireValoir' }; o.faireValoir = v; }
  if ('bailleur' in s) o.bailleur = String(s.bailleur || '').trim().slice(0, 120);
  if ('partage' in s) { if (s.partage === '' || s.partage === null || s.partage === undefined) o.partage = null; else { if (!hasNum(s.partage) || num(s.partage) <= 0 || num(s.partage) > 1) return { msg: 'Partage : un nombre entre 0 et 1 (ex. 0,75).', champ: 'partage' }; o.partage = num(s.partage); } }
  if ('feuille' in s) { const f = String(s.feuille || ''); if (!EDR_FEUILLES.some((x) => x.id === f)) return { msg: 'Âge de la vigne inconnu.', champ: 'feuille' }; o.feuille = f; }
  return { o };
}
const edrFv = (p) => EDR_FV.find((x) => x.id === ((p && p.faireValoir) || 'propriete')) || EDR_FV[0];

// produit de l'AOC Champagne : référence du référentiel, sinon village champenois sans appellation
function edrAppChampagne(db, appId) { const a = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); return !!(a && a.ref && a.ref.id === 'champagne:champagne'); }
function edrParcelleChampagne(db, p) {
  if (!p) return false; if (p.appellationId) return edrAppChampagne(db, p.appellationId);
  const c = (db.crus || []).find((x) => x && x.id === p.cruId); return (typeof cruRegionDe === 'function' ? cruRegionDe(c) : (c && c.region)) === 'champagne';
}
function edrDenomination(db, cruId) {
  const c = (db.crus || []).find((x) => x && x.id === cruId); if (!c || !c.echelle) return '';
  const e = ((db.lists && db.lists.echelles) || []).find((x) => x && x.id === c.echelle); const l = String((e && e.label) || '');
  return /grand/i.test(l) ? 'GRAND CRU' : /premier|1er/i.test(l) ? 'PREMIER CRU' : '';
}
// répartition de chaque pesée : moûts (hors rebêches) par couleur, rebêches, lieu de stockage
function edrPesees(db, R) {
  const out = {}; const role = (fid) => (typeof fracRole === 'function' ? fracRole(db, fid) : '');
  (db.ops || []).forEach((o) => {
    if (!o || o.type !== 'pressurage') return; const ch = (o.charges || []).filter((c) => c && num(c.kg) > 0); const mk = sum(ch, (c) => num(c.kg)); if (!(mk > 0)) return;
    let blanc = 0; let rouge = 0; let reb = 0; const sites = {};
    if (o.sousType === 'encuvage' && typeof rougeBilan === 'function') { const b = rougeBilan(db, R, o.id); rouge = b ? (b.termine ? b.totalL : Math.max(b.estimeL, b.totalL)) : 0; const s = drSiteDe(db, ((o.fractions || [])[0] || {}).contenantId); if (s) sites[s] = rouge; }
    else (o.fractions || []).forEach((f) => { const v = num(f.volL); if (!(v > 0)) return; if (role(f.fractionId) === 'rebeche') reb += v; else if (drLotCouleur(db, f.lotId) === 'rouge') rouge += v; else blanc += v; const s = drSiteDe(db, f.contenantId); if (s) sites[s] = (sites[s] || 0) + v; });
    ch.forEach((c) => { const k = num(c.kg) / mk; const x = out[c.apportId] || (out[c.apportId] = { blanc: 0, rouge: 0, reb: 0, sites: {}, kgPresses: 0 }); x.blanc += blanc * k; x.rouge += rouge * k; x.reb += reb * k; x.kgPresses += num(c.kg); Object.keys(sites).forEach((s) => { x.sites[s] = (x.sites[s] || 0) + sites[s] * k; }); });
  });
  return out;
}
function edrReglage(d) {
  const c = (d && d.champagne) || {}; const n = (v, def) => (hasNum(v) && num(v) >= 0 ? num(v) : def);
  return { rendementKg: n(c.rendementKg, EDR_RENDEMENT_DEFAUT), reserveMaxKg: n(c.reserveMaxKg, EDR_RESERVE_DEFAUT), reserveRestanteKg: hasNum(c.reserveRestanteKg) ? num(c.reserveRestanteKg) : null, pressoir: String(c.pressoir || ''), lignes: c.lignes || {}, caf: c.caf || {} };
}
// eDR d'un récoltant : o = { propre: true } (votre récolte) ou { pid } (un livreur) ; d = déclaration (réglages et corrections) ou null
function edrCalcul(db, R, a, o, d) {
  const reg = drReglage(db); const G0 = edrReglage(d); const G = o && o.pid ? { ...G0, reserveRestanteKg: null, pressoir: '', lignes: {}, caf: {} } : G0; const P = edrPesees(db, R); const vend = !!(o && o.pid);
  const p0 = o && o.pid ? (db.apporteurs || []).find((x) => x && x.id === o.pid) : null; const coop = !!(p0 && typeof caCoopActif === 'function' && caCoopActif(db) && p0.associe);
  const proprio = (pid) => (o && o.pid ? pid === o.pid : drEstPropre(db, pid, reg));
  const parc = (db.parcelles || []).filter((p) => p && !p.masque && proprio(p.apporteurId || '') && edrParcelleChampagne(db, p));
  const surfaces = { production: 0, f1: 0, f2: 0 }; parc.forEach((p) => { const s = num(p.surface); if (p.feuille === '1') surfaces.f1 += s; else if (p.feuille === '2') surfaces.f2 += s; else surfaces.production += s; });
  // 0.200.0-alpha.1 : les raisins vendus (votre récolte seulement) comptent comme une pesée, dans les kg vendus
  const kgDe = (x) => (estVenteRaisins(x) ? venteRaisinsKg(x) : num(x && x.kg));
  const pesees = (db.ops || []).filter((x) => x && x.type === 'apport' && x.sousType !== 'encuvage' && !peseeRefusee(x) && (!estVenteRaisins(x) || !vend) && isoOK(x.date) && caCampagneDe(x.date) === a && proprio(x.apporteurId || '')).filter((x) => {
    const p = (db.parcelles || []).find((y) => y && y.id === x.parcelleId); const ps = x.pesee || {};
    return estVenteRaisins(x) ? edrAppChampagne(db, venteAppellation(db, x)) : ps.appellationId ? edrAppChampagne(db, ps.appellationId) : p ? edrParcelleChampagne(db, p) : edrAppChampagne(db, drAppDuCru(db, x.cruId)); });
  // lignes des cadres : propriété et fermage réunis par cadre ; métayages et bailleur par nom
  const L = {}; const ligneDe = (p) => { const fv = edrFv(p); const k = fv.cadre === 'I' || fv.cadre === 'II' ? fv.cadre : `${fv.cadre}|${(p && p.bailleur) || ''}|${p && p.partage != null ? p.partage : ''}`;
    return L[k] || (L[k] = { cle: k, cadre: fv.cadre, bailleur: fv.cadre === 'I' || fv.cadre === 'II' ? '' : String((p && p.bailleur) || ''), partage: fv.cadre === 'I' || fv.cadre === 'II' ? null : (p && p.partage != null ? p.partage : null), ares: 0, kg: 0, kgVendus: 0, pesees: [] }); };
  parc.filter((p) => !p.feuille).forEach((p) => { ligneDe(p).ares += num(p.surface); });
  pesees.forEach((x) => { const p = (db.parcelles || []).find((y) => y && y.id === x.parcelleId); const l = ligneDe(p); l.kg += kgDe(x); l.kgVendus += venteRaisinsKg(x); l.pesees.push(x); });
  // rendement et réserve jugés sur toute la récolte (surface en production), puis répartis entre les cadres au prorata des kilos
  const haTot = surfaces.production / 100; const kgTot = sum(Object.values(L), (l) => l.kg); const resMaxHa = G.reserveRestanteKg != null ? Math.min(G.reserveMaxKg, G.reserveRestanteKg) : G.reserveMaxKg;
  const dispoTot = G.rendementKg * haTot; const resAutorisee = resMaxHa * haTot; const resPropTot = Math.max(0, Math.min(kgTot - dispoTot, resAutorisee));
  const lignes = EDR_CADRES.flatMap(([c]) => Object.values(L).filter((l) => l.cadre === c).sort((x, y) => x.bailleur.localeCompare(y.bailleur, 'fr'))).map((l) => {
    const part = kgTot > 0 ? l.kg / kgTot : 0; const dispo = dispoTot * part;
    const ov = G.lignes[l.cle] || {}; const reserve = Math.round(hasNum(ov.reserve) ? num(ov.reserve) : resPropTot * part);
    const total = Math.round(Math.min(l.kg, dispo + reserve)); const depassement = Math.round(l.kg) - total;
    const vendus = Math.round(hasNum(ov.vendus) ? num(ov.vendus) : vend && !coop ? total - reserve : Math.min(l.kgVendus, Math.max(0, total - reserve))); const conserves = total - vendus - reserve;
    const reb = sum(l.pesees, (x) => (P[x.id] || {}).reb || 0);
    const al = []; if (conserves < 0) al.push({ k: 'vendus', msg: 'Kilos vendus et en réserve au-delà du total.' });
    return { cle: l.cle, cadre: l.cadre, bailleur: l.bailleur, partage: l.partage, ares: Math.round(l.ares * 100) / 100, kg: Math.round(l.kg), vendus, conserves, reserve, total, depassement, rebecheL: Math.round(reb), kgVendus: Math.round(l.kgVendus), corrige: { vendus: hasNum(ov.vendus), reserve: hasNum(ov.reserve) }, alertes: al, peseeIds: l.pesees.map((x) => x.id) };
  });
  // récapitulatif par pressoir, lieu de stockage et dénomination particulière ; parts des lignes réparties au prorata des kilos de chaque pesée
  const nomExpl = String(((db.entreprise || {}).nom) || ''); const pressoir = G.pressoir || nomExpl; const Rc = {};
  lignes.forEach((l) => { const kgL = sum(l.peseeIds, (id) => kgDe((db.ops || []).find((x) => x.id === id))) || 1; const kgG = kgL - l.kgVendus;
    l.peseeIds.forEach((id) => { const x = (db.ops || []).find((y) => y.id === id); const pp = P[id] || { blanc: 0, rouge: 0, reb: 0, sites: {} }; const k = kgDe(x) / kgL; const vr = estVenteRaisins(x); const kv = l.kgVendus > 0 ? (vr ? kgDe(x) / l.kgVendus : 0) : k; const kc = l.kgVendus > 0 && kgG > 0.5 ? (vr ? 0 : kgDe(x) / kgG) : k; const p = (db.parcelles || []).find((y) => y && y.id === x.parcelleId);
      const lieuId = Object.keys(pp.sites).sort((s1, s2) => pp.sites[s2] - pp.sites[s1])[0] || ''; const lieu = lieuId ? siteName(db, lieuId) : ''; const den = edrDenomination(db, x.cruId || (p && p.cruId));
      const cle = `${pressoir}|${lieu}|${den}`; const r = Rc[cle] || (Rc[cle] = { cle, pressoir, lieu, denomination: den, vendus: 0, conserves: 0, reserve: 0, kg: 0, blancL: 0, rougeL: 0, depKg: 0, depL: 0, rebecheL: 0 });
      const dans = l.kg > 0 ? l.total / l.kg : 1; r.vendus += l.vendus * kv; r.conserves += l.conserves * kc; r.reserve += l.reserve * k; r.kg += l.total * k; r.depKg += l.depassement * k;
      r.blancL += pp.blanc * dans; r.rougeL += pp.rouge * dans; r.depL += (pp.blanc + pp.rouge) * (1 - dans); r.rebecheL += pp.reb; }); });
  const recap = Object.values(Rc).sort((x, y) => (x.lieu + x.denomination).localeCompare(y.lieu + y.denomination, 'fr')).map((r) => { const cf = G.caf[r.cle] || {};
    return { ...r, vendus: Math.round(r.vendus), conserves: Math.round(r.conserves), reserve: Math.round(r.reserve), kg: Math.round(r.kg), depKg: Math.round(r.depKg), blancL: Math.round(r.blancL), rougeL: Math.round(r.rougeL), depL: Math.round(r.depL), rebecheL: Math.round(r.rebecheL), cafI: hasNum(cf.i) ? num(cf.i) : 0, cafC: hasNum(cf.c) ? num(cf.c) : 0 }; });
  const tot = (k) => sum(lignes, (l) => l[k]); const totR = (k) => sum(recap, (r) => r[k]);
  const alertes = []; if (tot('reserve') > resAutorisee + 0.5) alertes.push({ k: 'reserve', msg: `Réserve au-delà de ${fmt(Math.round(resMaxHa))} kg/ha.` });
  if (!(haTot > 0) && kgTot > 0) alertes.push({ k: 'surface', msg: 'Surface en production inconnue : indiquez la surface des parcelles.' });
  const kgNonPresses = sum(pesees.filter((x) => !estVenteRaisins(x)), (x) => Math.max(0, num(x.kg) - ((P[x.id] || {}).kgPresses || 0)));
  const ent = drDeclarant(db); const id = typeof entrepriseIdentifiants === 'function' ? entrepriseIdentifiants(db) : {};
  const ent2 = p0 ? { nom: p0.nom || '', adresse: typeof tmAdresseTexte === 'function' && p0.titre ? tmAdresseTexte(p0.titre) : (p0.commune || ''), recoltant: '', evv: p0.ident || '' } : { nom: ent.nom, adresse: ent.adresse, recoltant: id.recoltant || '', evv: id.evv || '' };
  return { campagne: a, declarant: ent2, pressoir, reglage: { rendementKg: G.rendementKg, reserveMaxKg: G.reserveMaxKg, reserveRestanteKg: G.reserveRestanteKg }, vendeur: vend, coop,
    surfaces: { production: Math.round(surfaces.production * 100) / 100, f1: Math.round(surfaces.f1 * 100) / 100, f2: Math.round(surfaces.f2 * 100) / 100 }, lignes, recap,
    totaux: { ares: Math.round(tot('ares') * 100) / 100, kg: tot('kg'), vendus: tot('vendus'), conserves: tot('conserves'), reserve: tot('reserve'), total: tot('total'), depassement: tot('depassement'), rebecheL: tot('rebecheL'), blancL: totR('blancL'), rougeL: totR('rougeL'), depL: totR('depL'), cafI: totR('cafI'), cafC: totR('cafC') },
    alertes, kgNonPresses: Math.round(kgNonPresses), engagement: `${a + 1}-12-15`, vide: !pesees.length && !parc.length };
}
const edrHaTexte = (ares) => { const t = Math.round(num(ares) * 100); return `${Math.floor(t / 10000)} HA ${String(Math.floor(t / 100) % 100).padStart(2, '0')} A ${String(t % 100).padStart(2, '0')} CA`; };
// eDR de la déclaration (déposée : instantané)
function edrDeclaration(db, R, d) { if (d && d.statut === 'deposee' && d.instantane) return d.instantane.edr || null; const e = edrCalcul(db, R, num(d && d.campagne), { propre: true }, d); return e.vide ? null : e; }
// réglages et corrections de l'eDR (déclaration en brouillon)
function edrDeclReglage(db, id, champ, valeur, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; d.champagne = { ...(d.champagne || {}) }; const vide = valeur === '' || valeur === null || valeur === undefined;
  if (['rendementKg', 'reserveMaxKg', 'reserveRestanteKg'].includes(champ)) { if (vide) delete d.champagne[champ]; else { if (!hasNum(valeur) || num(valeur) < 0 || num(valeur) > 30000) return fail('Quantité invalide (kg/ha).', { champ: `edr:${champ}` }); d.champagne[champ] = Math.round(num(valeur)); } }
  else if (champ === 'pressoir') { const t = String(valeur || '').trim().slice(0, 120); if (t) d.champagne.pressoir = t; else delete d.champagne.pressoir; }
  else return fail('Champ inconnu.');
  drTouche(d, uid); return okr();
}
function edrDeclLigne(db, id, cle, champ, valeur, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; if (!['vendus', 'reserve'].includes(champ)) return fail('Champ inconnu.');
  d.champagne = { ...(d.champagne || {}) }; const L = { ...(d.champagne.lignes || {}) }; const o = { ...(L[cle] || {}) };
  if (valeur === '' || valeur === null || valeur === undefined) delete o[champ]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Quantité invalide (kg).', { champ: `edr:${cle}:${champ}` }); o[champ] = Math.round(num(valeur)); }
  if (Object.keys(o).length) L[cle] = o; else delete L[cle]; d.champagne.lignes = L; drTouche(d, uid); return okr();
}
function edrDeclCaf(db, id, cle, champ, valeur, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; if (!['i', 'c'].includes(champ)) return fail('Champ inconnu.');
  d.champagne = { ...(d.champagne || {}) }; const C = { ...(d.champagne.caf || {}) }; const o = { ...(C[cle] || {}) };
  if (valeur === '' || valeur === null || valeur === undefined) delete o[champ]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Quantité invalide (kg).', { champ: `caf:${cle}:${champ}` }); o[champ] = Math.round(num(valeur)); }
  if (Object.keys(o).length) C[cle] = o; else delete C[cle]; d.champagne.caf = C; drTouche(d, uid); return okr();
}
// tableur : une feuille eDR (votre récolte) ; une feuille des livreurs (télétransmission sous mandat)
function edrLignesTableur(e, titre) {
  const L = [[titre, e.declarant.nom, e.declarant.evv ? `EVV ${e.declarant.evv}` : '', e.declarant.recoltant ? `N° de récoltant ${e.declarant.recoltant}` : ''],
    ['Surface en production (ha)', e.surfaces.production / 100, '1re feuille (ha)', e.surfaces.f1 / 100, '2e feuille (ha)', e.surfaces.f2 / 100], [],
    ['Cadre', 'Bailleur', 'Partage', 'Surface (ha)', 'Kg vendus', 'Kg conservés', 'Kg en réserve', 'Total (kg)', 'Dépassement du rendement autorisé (kg)', 'Rebêches (hL)']];
  e.lignes.forEach((l) => L.push([l.cadre, l.bailleur, l.partage == null ? '' : l.partage, l.ares / 100, l.vendus, l.conserves, l.reserve, l.total, l.depassement, drHL(l.rebecheL)]));
  L.push([]); L.push(['Pressoir', 'Lieu de stockage', 'Dénomination particulière', 'Kg vendus', 'Kg conservés', 'CAF individuelle', 'CAF collective', 'Réserve (kg)', 'Kg de raisin', 'Moûts blancs (hL)', 'Moûts rouges (hL)', 'Dépassement (kg)', 'Dépassement (hL)', 'Rebêches (hL)']);
  e.recap.forEach((r) => L.push([r.pressoir, r.lieu, r.denomination, r.vendus, r.conserves, r.cafI, r.cafC, r.reserve, r.kg, drHL(r.blancL), drHL(r.rougeL), r.depKg, drHL(r.depL), drHL(r.rebecheL)]));
  return L;
}
function edrLivreursFeuille(db, R, a, pids) {
  const d = drDeclCampagne(db, a); const ids = drReleveVendeurs(db, R, a).filter((v) => (!pids || pids.includes(v.partenaireId)) && v.produits.some((p) => edrAppChampagne(db, p.appellationId) && p.kg > 0)).map((v) => v.partenaireId);
  const L = [[`eDR des livreurs — vendanges ${a}`], [EDR_MENTION], [], ['Livreur', 'Identifiant (CVI)', 'Pressoir', 'Lieu de stockage', 'Dénomination particulière', 'Surface (ha)', 'Kg vendus', 'Kg conservés', 'Réserve (kg)', 'Kg de raisin', 'Moûts blancs (hL)', 'Moûts rouges (hL)', 'Dépassement (kg)', 'Dépassement (hL)', 'Rebêches (hL)']];
  ids.forEach((pid) => { const e = edrCalcul(db, R, a, { pid }, d); e.recap.forEach((r, i) => L.push([e.declarant.nom, e.declarant.evv, r.pressoir, r.lieu, r.denomination, i === 0 ? e.totaux.ares / 100 : '', r.vendus, r.conserves, r.reserve, r.kg, drHL(r.blancL), drHL(r.rougeL), r.depKg, drHL(r.depL), drHL(r.rebecheL)])); });
  return { nom: 'eDR livreurs', lignes: L, n: ids.length };
}
