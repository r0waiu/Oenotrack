/* =================================================================================================
   16yh-declaration-recolte.js — 0.136.0-alpha.1 : déclaration de récolte de vos parcelles et relevé pour vos vendeurs
   Document expérimental (« declarationRecolte » de DOCS_EXPERIMENTAUX) : Œnotrack prépare les données, rien n'est envoyé.
   Structure relevée le 18/12/2026 dans le « Tableau de correspondance Récolte vs Vendanges » (douane, 28/11/2025) et la
   FAQ VENDANGES (douane, décembre 2026), documents lus hors dépôt : une colonne par produit (code produit, mention, zone),
   lignes A à T ; volumes bruts, lies et bourbes comprises, avant enrichissement ; « vente au négoce » : le DRA est indiqué
   en ligne Q par le récoltant ou par le négociant sur mandat ; apport en cave coopérative : la cave déclare la production.
   db.declarationsRecolte = [{ id, numero (DR-AAAA), campagne (année des vendanges), date, statut: brouillon | deposee,
     valeurs { [clé du produit]: { E, K, L, M, N, O, P, Q, R, S, T (litres), code, mention, zone, ares, motif, motifTexte } },
     destinations { [clé]: [{ id, ligne: G | H | I | J, partenaireId, ident, nom, kg, moutL, volL }] },
     ajouts [{ cle, appellationId, couleur }], sites { [clé]: { [siteId]: litres } }, declarant, faitA, signataire, notes,
     deposeLe, reference, instantane, historique, par, le, maj }]
   settings.recolte = { propres: [ids de partenaires qui sont l'exploitation elle-même], par, le }
   0.186.0-alpha.1 : lignes P1 et P2 (vins doux naturels et vins de liqueur), lies soutirées (Q), enrichissement compris (P) : 16yha.
   0.195.0-alpha.1 : produits associés (rebêches, râpé, complément de rendement) de la récolte, fichier pour VENDANGES : 16yk.
   Les valeurs calculées ne sont jamais gardées : seule une valeur corrigée l'est (« valeurs »), le reste suit la base.
   ================================================================================================= */

const DR_LIGNES = [
  ['A', 'Code produit'], ['B', 'Mention valorisante'], ['C', 'Zone viticole de récolte'], ['D', 'Superficie de la récolte'],
  ['E', 'Récolte totale'], ['F', 'Motif d’absence de récolte'], ['G', 'Récolte vendue sous forme de raisins'], ['H', 'Récolte vendue sous forme de moûts'],
  ['I', 'Récolte apportée en cave coopérative'], ['J', 'Récolte vinifiée par le bailleur'], ['K', 'Récolte conservée en cave particulière'],
  ['L', 'Volume en vinification'], ['M', 'Volume non vinifié'], ['N', 'Volume de MC ou de MCR'], ['O', 'Volume de moût ou de jus de raisins'],
  ['P', 'Volume de vin revendicable en AOP / IGP ou commercialisable sans AOP / IGP (enrichissement compris)'],
  ['P1', 'Volume de moût apte à l’AOP (vins doux naturels, vins de liqueur)'], ['P2', 'Volume d’alcool ajouté (vins doux naturels, vins de liqueur)'],
  ['Q', 'Volume de vin ou de lies en dépassement du rendement autorisé, ou volume de lies soutirées'],
  ['R', 'Volume d’eau éliminée en cas d’enrichissement par concentration partielle'], ['S', 'Volume substituable individuel (VSI)'], ['T', 'Volume complémentaire individuel (VCI)'],
];
const DR_VOLUMES = ['E', 'K', 'L', 'M', 'N', 'O', 'P', 'P1', 'P2', 'Q', 'R', 'S', 'T'];
const DR_DESTINATIONS = ['G', 'H', 'I', 'J'];
const DR_ZONES = ['A', 'B', 'C I', 'C II', 'C III a', 'C III b'];
const DR_MOTIFS = [{ id: 'climat', label: 'Problème climatique' }, { id: 'sanitaire', label: 'Problème sanitaire' }, { id: 'incendie', label: 'Incendie' }, { id: 'gibier', label: 'Dégât causé par du gibier' }, { id: 'autre', label: 'Autre' }];
const DR_TOLERANCE_L = 100; // 1 hL : tolérance de la douane entre les lignes K et L + M
const DR_MAX_DEST = 60;
const DR_MENTION = 'Document préparatoire : les valeurs sont à reporter dans le service en ligne VENDANGES de la douane (en Champagne et en Alsace, dans la déclaration de l’interprofession). Rien n’est envoyé.';
const DR_MENTION_CHAMPAGNE = 'En Champagne, la déclaration de récolte se fait auprès du Comité Champagne : données à reporter (format à vérifier).';
const DR_MENTION_RELEVE = 'Données remises au vendeur pour sa déclaration de récolte (règlement d’exécution (UE) 2018/274, art. 22 § 4) : volumes bruts, lies et bourbes comprises, avant enrichissement.';

// ----- réglage : partenaires qui sont l'exploitation elle-même (vos domaines, vos sociétés) -----
function drReglage(db) { const s = (db && db.settings && db.settings.recolte) || {}; return { propres: uniq((Array.isArray(s.propres) ? s.propres : []).filter((x) => x && ((db.apporteurs || []).some((a) => a && a.id === x)))) }; }
function drReglageSet(db, patch, uid, maintenant) {
  const p = (patch && patch.propres) || []; if (!Array.isArray(p)) return fail('Liste des partenaires invalide.', { champ: 'propres' });
  const ids = uniq(p.filter(Boolean)); const inc = ids.find((x) => !(db.apporteurs || []).some((a) => a && a.id === x)); if (inc) return fail('Partenaire introuvable.', { champ: 'propres' });
  db.settings = db.settings || {}; db.settings.recolte = { ...(db.settings.recolte || {}), propres: ids, par: uid || '', le: maintenant || new Date().toISOString() }; return okr();
}
const drEstPropre = (db, pid, reg) => !pid || (reg || drReglage(db)).propres.includes(pid);

// ----- outils -----
const drCampagnes = (db) => uniq((db.ops || []).filter((o) => o && (o.type === 'apport' || o.type === 'entree_mout') && isoOK(o.date)).map((o) => caCampagneDe(o.date))).sort((a, b) => b - a);
const drCle = (appId, couleur) => `${appId || '_'}|${couleur || 'blanc'}`;
const drCleDecoupe = (cle) => { const [a, c] = String(cle || '').split('|'); return { appellationId: a === '_' ? '' : a, couleur: c || 'blanc' }; };
const drHL = (l) => Math.round(num(l)) / 100; // litres → hL, au litre près
const drHLTexte = (l) => { const h = drHL(l); return fmt(h, Number.isInteger(h) ? 0 : Number.isInteger(h * 10) ? 1 : 2); }; // « 57 », « 6,2 », « 50,85 »
function drLibelle(db, appId, couleur) { const a = appId ? lbl(db, 'appellations', appId) : 'Sans appellation'; return `${a} · ${typeof couleurLabel === 'function' ? couleurLabel(db, couleur) : couleur}`; }
function drCode(db, appId, couleur) {
  if (!appId || typeof tmAppellationPropose !== 'function') return ''; let c = ''; try { c = tmAppellationPropose(lbl(db, 'appellations', appId), couleur, {}); } catch (e) { c = ''; }
  const l = { blanc: 'B', rose: 'S', rouge: 'R' }[couleur]; return c && /^[0-9][BSR]/.test(c) && l && c[1] !== l ? '' : c; // code d'une autre couleur : laissé à saisir
}
function drZonePropose(db, appId) {
  const a = ((db.lists && db.lists.appellations) || []).find((x) => x && x.id === appId); const reg = (a && a.ref && a.ref.region) || ((((db.settings || {}).profilViticole || {}).regions || [])[0]) || ((db.settings || {}).region) || '';
  const r = (typeof PROFIL_REGIONS !== 'undefined' ? PROFIL_REGIONS : []).find((x) => x.id === reg); if (!r || (r.pays && r.pays !== 'France')) return '';
  return num(r.enrichMax) >= 2 ? 'B' : 'C I';
}
function drRendement(db, appId, couleur) {
  if (!appId || typeof cdcDeListe !== 'function') return { r: null, rk: null };
  let c = null; try { c = cdcDeListe(db, appId); } catch (e) { c = null; } if (!c) return { r: null, rk: null };
  const bl = cdcBlocs(c, { couleur }); const r = bl.map((b) => b.r).filter((x) => hasNum(x)); const rk = bl.map((b) => b.rk).filter((x) => hasNum(x));
  return { r: r.length ? Math.max(...r) : null, rk: rk.length ? Math.max(...rk) : null };
}
const drSiteDe = (db, cid) => (((db.contenants || []).find((c) => c && c.id === cid)) || {}).siteId || '';
// appellation d'une réception sans appellation ni parcelle : déduite du cru (aire de l'appellation, sinon AOC Champagne pour un village champenois)
function drAppDuCru(db, cruId) {
  if (!cruId) return ''; const A = ((db.lists && db.lists.appellations) || []).filter((a) => a && a.id && !a.masque);
  const dans = typeof aireContientCru === 'function' ? A.filter((a) => { try { return aireContientCru(db, a.id, cruId) === true; } catch (e) { return false; } }) : [];
  if (dans.length === 1) return dans[0].id;
  const c = (db.crus || []).find((x) => x && x.id === cruId); const reg = typeof cruRegionDe === 'function' ? cruRegionDe(c) : (c && c.region) || '';
  if (reg === 'champagne') { const ch = A.find((a) => a.ref && a.ref.id === 'champagne:champagne'); if (ch) return ch.id; }
  return '';
}
const drLotCouleur = (db, lotId) => ((((db.lots || []).find((l) => l && l.id === lotId)) || {}).couleur) || '';

// volume brut obtenu de chaque pesée (pressurages, encuvages), sites et couleur
function drVolumesPesees(db, R) {
  const out = {}; const ajout = (id, vol, sites, couleur, estime) => { const x = out[id] || (out[id] = { volL: 0, kgPresses: 0, sites: {}, couleurs: {}, estime: false }); x.volL += vol; Object.keys(sites).forEach((s) => { x.sites[s] = (x.sites[s] || 0) + sites[s]; }); if (couleur) x.couleurs[couleur] = (x.couleurs[couleur] || 0) + vol; if (estime) x.estime = true; return x; };
  (db.ops || []).forEach((o) => {
    if (!o || o.type !== 'pressurage') return; const charges = (o.charges || []).filter((c) => c && num(c.kg) > 0); const mk = sum(charges, (c) => num(c.kg)); if (!(mk > 0)) return;
    let tot; let estime = false; let couleur = ''; const sites = {};
    if (o.sousType === 'encuvage' && typeof rougeBilan === 'function') {
      const b = rougeBilan(db, R, o.id); tot = b ? (b.termine ? b.totalL : Math.max(b.estimeL, b.totalL)) : sum(o.fractions || [], (f) => num(f.volL)); estime = !!(b && !b.termine);
      const f0 = (o.fractions || [])[0] || {}; couleur = drLotCouleur(db, f0.lotId) || 'rouge'; const s = drSiteDe(db, f0.contenantId); if (s) sites[s] = tot;
    } else {
      tot = sum(o.fractions || [], (f) => num(f.volL)); const cs = {};
      (o.fractions || []).forEach((f) => { const v = num(f.volL); if (!(v > 0)) return; const s = drSiteDe(db, f.contenantId); if (s) sites[s] = (sites[s] || 0) + v; const c = drLotCouleur(db, f.lotId); if (c) cs[c] = (cs[c] || 0) + v; });
      couleur = Object.keys(cs).sort((a, b) => cs[b] - cs[a])[0] || '';
    }
    charges.forEach((c) => { const part = num(c.kg) / mk; const sp = {}; Object.keys(sites).forEach((s) => { sp[s] = sites[s] * part; }); const x = ajout(c.apportId, tot * part, sp, couleur, estime); x.kgPresses += num(c.kg); });
  });
  return out;
}
// réceptions de la campagne (pesées, moûts) ramenées par produit : { pid, propre, cle, kg, volL, moutL, ares, … }
function drReceptions(db, R, a) {
  const reg = drReglage(db); const V = drVolumesPesees(db, R); const parc = (id) => (db.parcelles || []).find((p) => p && p.id === id) || null; const out = [];
  (db.ops || []).forEach((o) => {
    if (!o || !isoOK(o.date) || caCampagneDe(o.date) !== a) return;
    if (estVenteRaisins(o)) { // 0.200.0-alpha.1 : raisins vendus (ligne G), comptés dans les kilos et la superficie, sans volume chez vous
      const appId = venteAppellation(db, o); const couleur = venteCouleur(db, o, appId);
      out.push({ opId: o.id, kind: 'vente', date: o.date, pid: '', propre: true, appellationId: appId, couleur, cle: drCle(appId, couleur), parcelleId: o.parcelleId || '', kg: venteRaisinsKg(o), kgNonPresse: 0, volL: 0, moutL: 0, sites: {}, estime: false, acheteurId: o.venteRaisins.acheteurId || '' });
    } else if (o.type === 'apport' && o.sousType !== 'encuvage') {
      if (peseeRefusee(o)) return; const ps = o.pesee || {}; const p = parc(o.parcelleId); const v = V[o.id] || { volL: 0, kgPresses: 0, sites: {}, couleurs: {}, estime: false };
      const couleur = Object.keys(v.couleurs).sort((x, y) => v.couleurs[y] - v.couleurs[x])[0] || 'blanc'; const appId = ps.appellationId || (p && p.appellationId) || drAppDuCru(db, o.cruId || (p && p.cruId));
      out.push({ opId: o.id, kind: 'pesee', date: o.date, pid: o.apporteurId || '', propre: drEstPropre(db, o.apporteurId, reg), appellationId: appId, couleur, cle: drCle(appId, couleur), parcelleId: o.parcelleId || '',
        kg: num(o.kg), kgNonPresse: Math.max(0, num(o.kg) - v.kgPresses), volL: v.volL, moutL: 0, sites: v.sites, estime: v.estime });
    } else if (o.type === 'entree_mout') {
      (Array.isArray(o.entrees) ? o.entrees : []).forEach((e) => {
        if (!e) return; const vol = sum(Array.isArray(e.dests) ? e.dests : [], (d) => num(d && d.volL)) || num(e.volL); if (!(vol > 0)) return; const p = parc(e.parcelleId); const appId = (p && p.appellationId) || drAppDuCru(db, e.cruId || (p && p.cruId)); const couleur = e.couleur || 'blanc';
        const sites = {}; (Array.isArray(e.dests) ? e.dests : []).forEach((d) => { const s = drSiteDe(db, d && d.contenantId); if (s && num(d.volL) > 0) sites[s] = (sites[s] || 0) + num(d.volL); });
        ligneApporteurs(e, o).forEach((ap) => { const k = ap.part; const sp = {}; Object.keys(sites).forEach((s) => { sp[s] = sites[s] * k; });
          out.push({ opId: o.id, kind: 'mout', date: o.date, pid: ap.id || '', propre: drEstPropre(db, ap.id, reg), appellationId: appId, couleur, cle: drCle(appId, couleur), parcelleId: e.parcelleId || '', kg: 0, kgNonPresse: 0, volL: vol * k, moutL: vol * k, sites: sp, estime: false }); });
      });
    }
  });
  return out;
}
// superficie d'un ensemble de réceptions : chaque parcelle comptée au prorata des kilos (ou des litres) de la campagne
function drSuperficies(db, recs) {
  const parTot = {}; recs.forEach((r) => { if (r.parcelleId) parTot[r.parcelleId] = (parTot[r.parcelleId] || 0) + (r.kg || r.volL); });
  return (sel) => { let ares = 0; const ps = []; const parS = {}; sel.forEach((r) => { if (r.parcelleId) parS[r.parcelleId] = (parS[r.parcelleId] || 0) + (r.kg || r.volL); });
    Object.keys(parS).forEach((pid) => { const p = (db.parcelles || []).find((x) => x && x.id === pid); if (!p) return; ps.push(pid); if (hasNum(p.surface) && parTot[pid] > 0) ares += num(p.surface) * (parS[pid] / parTot[pid]); });
    return { ares: Math.round(ares * 100) / 100, parcelles: ps }; };
}
const drDraPropose = (L, rend, ares) => (rend && hasNum(rend.r) && ares > 0 ? Math.max(0, Math.round(L - num(rend.r) * (ares / 100) * 100)) : 0);

// ----- colonnes calculées de votre récolte -----
function drCalcul(db, R, a) {
  // 0.186.0-alpha.1 : lies soutirées, enrichissement et mutage de votre récolte
  const V = drVinif(db, R, a);
  // 0.195.0-alpha.1 : les rebêches sont un produit associé, jamais comprises dans le produit principal (Champagne : dans l'eDR)
  const parts = dpPartsPesees(db);
  const recs = drReceptions(db, R, a); const sup = drSuperficies(db, recs); const parCle = {};
  recs.filter((r) => r.propre).forEach((r) => { (parCle[r.cle] = parCle[r.cle] || []).push(r); });
  return Object.keys(parCle).map((cle) => {
    const L = parCle[cle]; const { appellationId, couleur } = drCleDecoupe(cle); const s = sup(L); const reb = edrAppChampagne(db, appellationId) ? 0 : Math.round(sum(L.filter((r) => r.kind === 'pesee'), (r) => (parts[r.opId] || {}).rebecheL || 0)); const vol = Math.max(0, Math.round(sum(L, (r) => r.volL)) - reb); const sites = {};
    L.forEach((r) => Object.keys(r.sites).forEach((k) => { sites[k] = (sites[k] || 0) + r.sites[k]; }));
    return { cle, appellationId, couleur, libelle: drLibelle(db, appellationId, couleur), code: drCode(db, appellationId, couleur), zone: drZonePropose(db, appellationId), ares: s.ares, parcelles: s.parcelles,
      kg: sum(L, (r) => r.kg), kgNonPresse: sum(L, (r) => r.kgNonPresse), moutL: sum(L, (r) => r.moutL), volL: vol, rebeche: reb, sites, estime: L.some((r) => r.estime), receptions: L.length, ventes: L.filter((r) => r.kind === 'vente').map((r) => ({ opId: r.opId, acheteurId: r.acheteurId, kg: r.kg })), rendement: drRendement(db, appellationId, couleur), vinif: V[cle] || { liesL: 0, enrichL: 0, alcoolL: 0, moutApteL: 0 }, calcule: true };
  }).sort((x, y) => x.libelle.localeCompare(y.libelle, 'fr'));
}

// ----- déclarations -----
const drDecls = (db) => (Array.isArray(db && db.declarationsRecolte) ? db.declarationsRecolte : []).filter(Boolean);
const drDeclDe = (db, id) => drDecls(db).find((d) => d.id === id) || null;
const drDeclCampagne = (db, a) => ddRetenue(drDecls(db).filter((d) => num(d.campagne) === num(a))); // 0.199.0-alpha.1 : une déclaration rangée ne compte plus (16ym)
function drDeclarant(db) {
  const e = db.entreprise || {}; const id = typeof entrepriseIdentifiants === 'function' ? entrepriseIdentifiants(db) : {};
  return { nom: String(e.nom || ''), adresse: String(e.adresse || ''), evv: id.evv || '', accise: id.accise || '', recoltant: id.recoltant || '' };
}
function drDeclCreer(db, a, uid, maintenant) {
  const n = Math.round(num(a)); if (!(n >= 1990 && n <= 2100)) return fail('Année des vendanges invalide.', { champ: 'campagne' });
  if (drDeclCampagne(db, n)) return fail(`La déclaration de récolte ${n} existe déjà.`, { champ: 'campagne' });
  if (!Array.isArray(db.declarationsRecolte)) db.declarationsRecolte = []; const id = nid(db, 'dr'); const le = maintenant || new Date().toISOString();
  db.declarationsRecolte.push({ id, numero: `DR-${n}`, campagne: n, date: maintenant ? String(maintenant).slice(0, 10) : todayISO(), statut: 'brouillon', valeurs: {}, destinations: {}, ajouts: [], sites: {}, declarant: drDeclarant(db), faitA: '', signataire: '', notes: '', par: uid || '', le, maj: le });
  return okr({ id });
}
const drModifiable = (d) => (!d ? fail('Déclaration introuvable.') : d.statut === 'deposee' ? fail('Déclaration déposée : rouvrez-la pour la modifier.') : null);
const drTouche = (d, uid) => { d.maj = new Date().toISOString(); d.majPar = uid || ''; };
// colonnes de la déclaration : calcul + produits ajoutés + valeurs corrigées
function drColonnes(db, R, d) {
  if (d && d.statut === 'deposee' && d.instantane && Array.isArray(d.instantane.colonnes)) return d.instantane.colonnes;
  const calc = drCalcul(db, R, num(d && d.campagne)); const cles = new Set(calc.map((c) => c.cle));
  ((d && d.ajouts) || []).forEach((x) => { if (!x || cles.has(x.cle)) return; cles.add(x.cle); const { appellationId, couleur } = drCleDecoupe(x.cle);
    calc.push({ cle: x.cle, appellationId, couleur, libelle: drLibelle(db, appellationId, couleur), code: drCode(db, appellationId, couleur), zone: drZonePropose(db, appellationId), ares: 0, parcelles: [], kg: 0, kgNonPresse: 0, moutL: 0, volL: 0, sites: {}, estime: false, receptions: 0, rendement: drRendement(db, appellationId, couleur), ajout: true }); });
  return calc.map((c) => drColonne(db, c, d));
}
// destination servie en moût, donc prise sur ce qui a été pressé ici (raisins vendus ou apportés : jamais pressés ici)
const drDestMout = (x) => !!x && (x.ligne === 'H' || (['I', 'J'].includes(x.ligne) && num(x.moutL) > 0 && !(num(x.kg) > 0)));
function drColonne(db, c, d) {
  const o = ((d && d.valeurs) || {})[c.cle] || {}; const destM = (((d && d.destinations) || {})[c.cle] || []).filter(Boolean); const dest = [...destM, ...venteDestinations(db, c.ventes, destM)]; const ov = (k) => (hasNum(o[k]) ? num(o[k]) : null); const corr = {};
  const val = (k, def) => { const x = ov(k); if (x != null) { corr[k] = true; return x; } return Math.max(0, Math.round(def)); };
  const ares = hasNum(o.ares) ? (corr.D = true, num(o.ares)) : c.ares; const motif = o.motif || '';
  // 0.203.0-alpha.1 (audit L5-02) : un moût vendu (ligne H, ou parti en moût lignes I et J) sort du volume pressé ici : il était compté deux fois
  const moutsL = sum(dest.filter(drDestMout), (x) => num(x.volL)); const K = val('K', num(c.volL) - moutsL); const destL = sum(dest, (x) => num(x.volL)); const E = val('E', K + destL);
  const M = val('M', 0); const Lv = val('L', K - M);
  // 0.186.0-alpha.1 : Q = dépassement proposé ou lies soutirées (le plus grand des deux) ; P = L − Q, enrichissement et alcool ajouté compris
  const vi = c.vinif || {}; const mu = drMutage(db, c); const dra = drDraPropose(Lv, c.rendement, ares); const Q = val('Q', Math.max(dra, Math.min(num(vi.liesL), Lv))); const P2 = val('P2', mu.alcoolL); const P = val('P', Lv - Q + (Lv > 0 ? num(vi.enrichL) + P2 : 0));
  const v = { E, K, L: Lv, M, N: val('N', 0), O: val('O', 0), P, P1: val('P1', mu.moutApteL), P2, Q, R: val('R', 0), S: val('S', 0), T: val('T', 0), rebeche: val('rebeche', c.rebeche || 0), rape: val('rape', 0), cdr: val('cdr', 0) };
  const sitesC = ((d && d.sites) || {})[c.cle] || {}; const totS = sum(Object.keys(c.sites), (k) => c.sites[k]); const sites = {};
  Object.keys(c.sites).forEach((k) => { sites[k] = totS > 0 ? Math.round((c.sites[k] / totS) * P) : 0; }); Object.keys(sitesC).forEach((k) => { if (hasNum(sitesC[k])) { sites[k] = num(sitesC[k]); corr[`site:${k}`] = true; } });
  const col = { ...c, code: o.code !== undefined ? String(o.code) : c.code, mention: String(o.mention || ''), zone: o.zone !== undefined ? String(o.zone) : c.zone, ares, motif, motifTexte: String(o.motifTexte || ''), destinations: dest, moutsL, v, sites, corrige: corr };
  // 0.195.0-alpha.1 : codes des produits associés (proposés pour les rebêches et le râpé)
  DP_ASSOCIES.forEach((x) => { if (o[x[2]] !== undefined) corr[x[2]] = true; col[x[2]] = o[x[2]] !== undefined ? String(o[x[2]]) : v[x[1]] > 0 ? (DP_CODES_ASSOCIES[x[1]] || {})[c.couleur] || '' : ''; });
  col.cdrMention = String(o.cdrMention || ''); col.associes = drAssociesPour(db, c.appellationId, c.couleur);
  col.alertes = [...drAlertes(db, col), ...drAssociesAlertes(col)]; return col;
}
function drAlertes(db, c) {
  const A = []; const v = c.v; const dests = (c.destinations || []); const somme = sum(dests, (x) => num(x.volL)) + v.K;
  if (c.motif && v.E > 0) A.push({ k: 'motif', msg: 'Motif d’absence de récolte indiqué alors que la récolte totale n’est pas nulle (ligne F ou E à revoir).' });
  if (!c.motif && !(v.E > 0)) A.push({ k: 'vide', msg: 'Ni récolte totale (E) ni motif d’absence (F).' });
  // 0.200.0-alpha.1 : raisins vendus d'après vos opérations
  dests.filter((x) => x.auto).forEach((x) => A.push({ k: 'G', msg: `${fmt(x.kg)} kg de raisins vendus à ${x.nom || '?'} : indiquez le volume de vin obtenu (relevé de l’acheteur) dans la destination, ligne G.` }));
  dests.filter((x) => !x.auto && x.ligne === 'G' && x.partenaireId).forEach((x) => { const kg = Math.round(sum((c.ventes || []).filter((y) => y.acheteurId === x.partenaireId), (y) => y.kg)); const ecrits = sum(dests.filter((y) => !y.auto && y.ligne === 'G' && y.partenaireId === x.partenaireId), (y) => num(y.kg)); if (kg > 0 && Math.abs(kg - ecrits) > 1 && !A.some((y) => y.k === 'Gkg' && y.pid === x.partenaireId)) A.push({ k: 'Gkg', pid: x.partenaireId, msg: `Ligne G : ${fmt(ecrits)} kg écrits pour ${x.nom}, ${fmt(kg)} kg d’après vos ventes de raisins.` }); });
  // 0.203.0-alpha.1 (audit L5-02) : moûts vendus sans sortie de cave en face, ou au-delà de ce qui a été pressé
  if (num(c.moutsL) > 0 && c.volL > 0) {
    const sorti = num((c.vinif || {}).sortiL);
    if (c.moutsL > c.volL + DR_TOLERANCE_L) A.push({ k: 'H', msg: `Moûts vendus (${drHLTexte(c.moutsL)} hL) : plus que le volume pressé (${drHLTexte(c.volL)} hL).` });
    else if (sorti < c.moutsL * 0.98 - 1) A.push({ k: 'H', msg: `Moûts vendus : ${drHLTexte(c.moutsL)} hL déclarés, ${drHLTexte(sorti)} hL sortis de la cave d’après vos opérations. Enregistrez la sortie (expédition de vin en vrac).` });
  }
  if (Math.abs(v.E - somme) > DR_TOLERANCE_L) A.push({ k: 'E', msg: `Récolte totale (E) ${drHLTexte(v.E)} hL : la somme des destinations G à K fait ${drHLTexte(somme)} hL.` });
  if (Math.abs(v.K - v.L - v.M) > DR_TOLERANCE_L) A.push({ k: 'K', msg: `Les lignes L et M (${drHLTexte(v.L + v.M)} hL) doivent égaler la ligne K (${drHLTexte(v.K)} hL), à 1 hL près.` });
  if (drMutage(db, c).hors) A.push({ k: 'mutage', msg: `${drHLTexte(c.vinif.moutApteL)} hL de moût muté(s) : un vin de liqueur (ratafia…) ne relève pas de cette appellation, à déclarer à part.` });
  if (v.P2 > 0 && !(v.P1 > 0)) A.push({ k: 'P1', msg: 'Alcool ajouté (ligne P2) sans volume de moût apte à l’AOP (ligne P1).' });
  if (num((c.vinif || {}).liesL) > 0 && c.corrige.Q && v.Q + DR_TOLERANCE_L < num(c.vinif.liesL)) A.push({ k: 'lies', msg: `Lies et bourbes soutirées : ${drHLTexte(c.vinif.liesL)} hL d’après vos opérations, plus que la ligne Q.` });
  if (v.S > 0 && v.T > 0) A.push({ k: 'ST', msg: 'Le VSI (ligne S) et le VCI (ligne T) s’excluent.' });
  if ((v.S > 0 || v.T > 0) && !(v.Q > 0)) A.push({ k: 'Q', msg: 'Un VSI ou un VCI suppose un volume en dépassement (ligne Q).' });
  if (!c.motif && v.E > 0 && !(c.ares > 0)) A.push({ k: 'D', msg: 'Superficie inconnue : indiquez la surface des parcelles (Vignoble › Parcelles) ou saisissez-la.' });
  if (c.kgNonPresse > 0.5) A.push({ k: 'presse', msg: `${fmt(c.kgNonPresse)} kg reçus pas encore pressés : leur volume n’est pas compté.` });
  if (c.estime) A.push({ k: 'estime', msg: 'Vendange encore en cuve : volume estimé à l’encuvage, à corriger après l’écoulage et le pressurage des marcs.' });
  const r = c.rendement || {}; if (hasNum(r.rk) && c.ares > 0 && c.kg > 0 && c.kg / (c.ares / 100) > num(r.rk) + 0.5) A.push({ k: 'rk', msg: `Rendement de ${fmt(Math.round(c.kg / (c.ares / 100)))} kg/ha au-delà des ${fmt(r.rk)} kg/ha du cahier des charges : dépassement à déclarer (ligne Q), à vérifier.` });
  const totS = sum(Object.keys(c.sites || {}), (k) => c.sites[k]); if (v.P > 0 && Object.keys(c.sites || {}).length && Math.abs(totS - v.P) > DR_TOLERANCE_L) A.push({ k: 'sites', msg: `La répartition dans les sites (${drHLTexte(totS)} hL) diffère du volume de la ligne P (${drHLTexte(v.P)} hL).` });
  return A;
}
function drDeclValeur(db, id, cle, champ, valeur, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; if (!cle) return fail('Produit introuvable.');
  d.valeurs = d.valeurs || {}; const o = { ...(d.valeurs[cle] || {}) }; const c = `v:${cle}:${champ}`; const vide = valeur === '' || valeur === null || valeur === undefined;
  if (DR_VOLUMES.includes(champ) || DP_ASSOCIES.some((x) => x[1] === champ)) { if (vide) delete o[champ]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Volume invalide (en litres, positif).', { champ: c }); o[champ] = Math.round(num(valeur)); } }
  else if (champ === 'ares') { if (vide) delete o.ares; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Superficie invalide.', { champ: c }); o.ares = Math.round(num(valeur) * 100) / 100; } }
  else if (champ === 'zone') { if (vide) delete o.zone; else { if (!DR_ZONES.includes(String(valeur))) return fail('Zone viticole inconnue.', { champ: c }); o.zone = String(valeur); } }
  else if (champ === 'motif') { if (vide) { delete o.motif; delete o.motifTexte; } else { if (!DR_MOTIFS.some((x) => x.id === valeur)) return fail('Motif inconnu.', { champ: c }); o.motif = valeur; } }
  else if (champ === 'cdrMention' || DP_ASSOCIES.some((x) => x[2] === champ)) { if (vide) delete o[champ]; else o[champ] = String(valeur).trim().slice(0, champ === 'cdrMention' ? 120 : 8); }
  else if (champ === 'motifTexte' || champ === 'mention' || champ === 'code') { const t = String(valeur || '').trim().slice(0, champ === 'code' ? 20 : 120); if (t || champ === 'code') o[champ] = t; else delete o[champ]; if (champ === 'code' && vide) delete o.code; }
  else return fail('Champ inconnu.');
  if (Object.keys(o).length) d.valeurs[cle] = o; else delete d.valeurs[cle]; drTouche(d, uid); return okr();
}
function drDeclSite(db, id, cle, siteId, valeur, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; if (!(db.sites || []).some((s) => s && s.id === siteId)) return fail('Site introuvable.');
  d.sites = d.sites || {}; const o = { ...(d.sites[cle] || {}) };
  if (valeur === '' || valeur === null || valeur === undefined) delete o[siteId]; else { if (!hasNum(valeur) || num(valeur) < 0) return fail('Volume invalide.', { champ: `site:${cle}:${siteId}` }); o[siteId] = Math.round(num(valeur)); }
  if (Object.keys(o).length) d.sites[cle] = o; else delete d.sites[cle]; drTouche(d, uid); return okr();
}
function drDeclDestination(db, id, cle, s, did, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; d.destinations = d.destinations || {}; const L = (d.destinations[cle] || []).filter(Boolean);
  const ligne = String((s && s.ligne) || ''); if (!DR_DESTINATIONS.includes(ligne)) return fail('Choisissez la destination (ligne G, H, I ou J).', { champ: 'ligne' });
  const p = s.partenaireId ? (db.apporteurs || []).find((x) => x && x.id === s.partenaireId) : null; if (s.partenaireId && !p) return fail('Partenaire introuvable.', { champ: 'partenaireId' });
  const nom = String((s && s.nom) || (p && p.nom) || '').trim().slice(0, 120); if (!nom) return fail('Indiquez le destinataire.', { champ: 'nom' });
  const nb = (k) => (s[k] === '' || s[k] === undefined || s[k] === null ? 0 : num(s[k]));
  for (const k of ['kg', 'moutL', 'volL']) if (s[k] !== '' && s[k] !== undefined && s[k] !== null && (!hasNum(s[k]) || num(s[k]) < 0)) return fail('Quantité invalide.', { champ: k });
  if (!(nb('volL') > 0)) return fail('Indiquez le volume de vin obtenu (lies et bourbes comprises).', { champ: 'volL' });
  const item = { id: did || nid(db, 'drd'), ligne, partenaireId: p ? p.id : '', ident: String((s && s.ident) || (p && p.ident) || '').trim().slice(0, 40), nom, kg: Math.round(nb('kg')), moutL: Math.round(nb('moutL')), volL: Math.round(nb('volL')) };
  const i = did ? L.findIndex((x) => x.id === did) : -1; if (did && i < 0) return fail('Destination introuvable.'); if (i >= 0) L[i] = item; else { if (L.length >= DR_MAX_DEST) return fail(`Au plus ${DR_MAX_DEST} destinations par produit.`); L.push(item); }
  d.destinations[cle] = L; drTouche(d, uid); return okr({ id: item.id });
}
function drDeclDestinationRetirer(db, id, cle, did, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; const L = ((d.destinations || {})[cle] || []); if (!L.some((x) => x && x.id === did)) return fail('Destination introuvable.');
  d.destinations[cle] = L.filter((x) => x && x.id !== did); if (!d.destinations[cle].length) delete d.destinations[cle]; drTouche(d, uid); return okr();
}
function drDeclAjouterProduit(db, id, s, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; const appId = (s && s.appellationId) || ''; const couleur = (s && s.couleur) || '';
  if (appId && !((db.lists && db.lists.appellations) || []).some((a) => a && a.id === appId)) return fail('Appellation introuvable.', { champ: 'appellationId' });
  if (!['blanc', 'rose', 'rouge'].includes(couleur)) return fail('Choisissez la couleur.', { champ: 'couleur' });
  const cle = drCle(appId, couleur); d.ajouts = (d.ajouts || []).filter(Boolean); if (d.ajouts.some((x) => x.cle === cle)) return fail('Ce produit figure déjà dans la déclaration.', { champ: 'appellationId' });
  d.ajouts.push({ cle, appellationId: appId, couleur }); drTouche(d, uid); return okr({ cle });
}
function drDeclRetirerProduit(db, id, cle, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m; if (!(d.ajouts || []).some((x) => x && x.cle === cle)) return fail('Seul un produit ajouté à la main se retire.');
  d.ajouts = d.ajouts.filter((x) => x && x.cle !== cle); ['valeurs', 'destinations', 'sites'].forEach((k) => { if (d[k]) delete d[k][cle]; }); drTouche(d, uid); return okr();
}
function drDeclInfos(db, id, s, uid) {
  const d = drDeclDe(db, id); const m = drModifiable(d); if (m) return m;
  ['faitA', 'signataire', 'notes'].forEach((k) => { if (s && s[k] !== undefined) d[k] = String(s[k] || '').slice(0, k === 'notes' ? 2000 : 120); });
  if (s && s.declarant) d.declarant = { ...drDeclarant(db), ...(d.declarant || {}), ...Object.fromEntries(['nom', 'adresse', 'evv', 'accise', 'recoltant'].filter((k) => s.declarant[k] !== undefined).map((k) => [k, String(s.declarant[k] || '').slice(0, 160)])) };
  drTouche(d, uid); return okr();
}
function drDeclDeposer(db, R, id, s, uid) {
  const d = drDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee') return fail('Déclaration déjà déposée.');
  const le = isoValide(s && s.deposeLe) ? s.deposeLe : todayISO(); if (le > todayISO()) return fail('La date du dépôt ne peut pas être dans le futur.', { champ: 'deposeLe' });
  const cols = drColonnes(db, R, d); if (!cols.length) return fail('Aucun produit à déclarer pour cette campagne.');
  const vide = cols.find((c) => !c.motif && !(c.v.E > 0)); if (vide) return fail(`« ${vide.libelle} » : indiquez la récolte totale (E) ou un motif d’absence (F).`, { champ: `v:${vide.cle}:E` });
  const dec = d.declarant && d.declarant.nom ? d.declarant : drDeclarant(db); if (!String(dec.nom || '').trim()) return fail('Indiquez le nom du déclarant (Paramètres › Société & opérateurs).', { champ: 'declarant' });
  d.statut = 'deposee'; d.deposeLe = le; d.deposePar = uid || ''; d.reference = String((s && s.reference) || '').trim().slice(0, 80); const edr = typeof edrDeclaration === 'function' ? edrDeclaration(db, R, d) : null; const achats = typeof drAchats === 'function' ? drAchats(db, R, d).filter((x) => x.inclus) : []; d.instantane = { colonnes: clone(cols), ...(edr ? { edr: clone(edr) } : {}), ...(achats.length ? { achats: clone(achats) } : {}), declarant: dec, le: new Date().toISOString() }; drTouche(d, uid); return okr();
}
function drDeclRouvrir(db, id, motif, uid) {
  const d = drDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut !== 'deposee') return fail('Cette déclaration n’est pas déposée.');
  const m = String(motif || '').trim(); if (!m) return fail('Indiquez le motif de la réouverture.', { champ: 'motif' });
  d.historique = [...(Array.isArray(d.historique) ? d.historique : []), { deposeLe: d.deposeLe, reference: d.reference || '', instantane: d.instantane || null, rouvertLe: new Date().toISOString(), motif: m.slice(0, 300), par: uid || '' }];
  d.statut = 'brouillon'; delete d.deposeLe; delete d.instantane; delete d.reference; drTouche(d, uid); return okr();
}
function drDeclDelete(db, id) {
  const d = drDeclDe(db, id); if (!d) return fail('Déclaration introuvable.'); if (d.statut === 'deposee' || (Array.isArray(d.historique) && d.historique.length)) return fail('Une déclaration déposée ne se supprime pas (elle peut être rouverte).');
  db.declarationsRecolte = drDecls(db).filter((x) => x.id !== id); return okr();
}
const drChampagne = (db, cols) => (cols || []).some((c) => /^1[BSR]080M/.test(String(c.code || ''))) || (typeof profilAChampagne === 'function' && profilAChampagne(db) && !(cols || []).length);

// ----- relevé pour vos vendeurs -----
function drReleveVendeurs(db, R, a) {
  const recs = drReceptions(db, R, a); const sup = drSuperficies(db, recs); const coop = typeof caCoopActif === 'function' && caCoopActif(db); const parP = {};
  recs.filter((r) => !r.propre && r.pid).forEach((r) => { (parP[r.pid] = parP[r.pid] || []).push(r); });
  return Object.keys(parP).map((pid) => {
    const p = (db.apporteurs || []).find((x) => x && x.id === pid) || {}; const associe = coop && p.associe && !(p.associe.retrait && p.associe.retrait.date && p.associe.retrait.date <= `${a}-12-31`); const parC = {};
    parP[pid].forEach((r) => { (parC[r.cle] = parC[r.cle] || []).push(r); });
    const produits = Object.keys(parC).map((cle) => { const L = parC[cle]; const { appellationId, couleur } = drCleDecoupe(cle); const s = sup(L); const rais = L.filter((r) => r.kind === 'pesee'); const mts = L.filter((r) => r.kind === 'mout');
      const volL = Math.round(sum(rais, (r) => r.volL)); const moutL = Math.round(sum(mts, (r) => r.moutL)); const rend = drRendement(db, appellationId, couleur);
      return { cle, appellationId, couleur, libelle: drLibelle(db, appellationId, couleur), code: drCode(db, appellationId, couleur), ares: s.ares, parcelles: s.parcelles, kg: sum(rais, (r) => r.kg), volL, moutL, moutVolL: moutL,
        kgNonPresse: sum(rais, (r) => r.kgNonPresse), estime: L.some((r) => r.estime), qL: drDraPropose(volL + moutL, rend, s.ares), rendement: rend, receptions: L.length }; }).sort((x, y) => x.libelle.localeCompare(y.libelle, 'fr'));
    return { partenaireId: pid, nom: p.nom || '', ident: p.ident || '', adresse: typeof tmAdresseTexte === 'function' && p.titre ? tmAdresseTexte(p.titre) : (p.commune || ''), coop: !!associe,
      ligneRaisins: associe ? 'I' : 'G', ligneMouts: associe ? 'I' : 'H', produits, kg: sum(produits, (x) => x.kg), volL: sum(produits, (x) => x.volL), moutL: sum(produits, (x) => x.moutL) };
  }).sort((x, y) => x.nom.localeCompare(y.nom, 'fr'));
}
const drReleveDe = (db, R, a, pid) => drReleveVendeurs(db, R, a).find((x) => x.partenaireId === pid) || null;

// ----- tableur -----
function drFeuilles(db, R, d) {
  const cols = drColonnes(db, R, d); const sites = (db.sites || []).filter((s) => s && cols.some((c) => c.sites[s.id] > 0));
  const head = ['Ligne', 'Intitulé', ...cols.map((c) => c.libelle)]; const ligne = (k, t, f) => [k, t, ...cols.map(f)];
  const L = [[`Déclaration de récolte ${d.campagne}`, (d.declarant || {}).nom || ''], [DR_MENTION], [], head,
    ligne('A', 'Code produit', (c) => c.code), ligne('B', 'Mention valorisante', (c) => c.mention), ligne('C', 'Zone viticole de récolte', (c) => c.zone), ligne('D', 'Superficie de la récolte (ha)', (c) => Math.round(c.ares * 100) / 10000),
    ligne('E', 'Récolte totale (hL)', (c) => drHL(c.v.E)), ligne('F', 'Motif d’absence de récolte', (c) => (c.motif ? `${(DR_MOTIFS.find((x) => x.id === c.motif) || {}).label || ''}${c.motifTexte ? ` : ${c.motifTexte}` : ''}` : ''))];
  DR_DESTINATIONS.forEach((g) => { const t = (DR_LIGNES.find((x) => x[0] === g) || [])[1]; L.push(ligne(g, `${t} (hL)`, (c) => drHL(sum(c.destinations.filter((x) => x.ligne === g), (x) => num(x.volL))) || '')); });
  drLignesVol(db, cols).forEach((k) => L.push(ligne(k, `${(DR_LIGNES.find((x) => x[0] === k) || [])[1]} (hL)`, (c) => drHL(num(c.v[k])))));
  drColonnesAssocies(cols).forEach((x) => { L.push(ligne(x[0], `${x[3]} (produit associé, hL)`, (c) => drHL(num(c.v[x[1]])) || '')); L.push(ligne('', `Code du produit associé (${x[0]})`, (c) => (num(c.v[x[1]]) > 0 ? c[x[2]] : ''))); });
  const D = [['Produit', 'Ligne', 'Destinataire', 'Identifiant (EVV, TVA)', 'Raisins (kg)', 'Moûts (hL)', 'Volume de vin obtenu (hL)']];
  cols.forEach((c) => c.destinations.forEach((x) => D.push([c.libelle, x.ligne, x.nom, x.ident, x.kg || '', x.moutL ? drHL(x.moutL) : '', drHL(x.volL)])));
  const S = [['Code produit', 'Produit', 'Mention valorisante', 'Volume total (hL)', ...sites.map(dpSiteNom)]]; cols.filter((c) => c.v.P > 0).forEach((c) => S.push([c.code, c.libelle, c.mention, drHL(c.v.P), ...sites.map((s) => drHL(c.sites[s.id] || 0))]));
  const E = typeof edrDeclaration === 'function' ? edrDeclaration(db, R, d) : null;
  return [{ nom: 'Déclaration', lignes: L }, { nom: 'Destinations', lignes: D }, { nom: 'Sites', lignes: S }, ...(E ? [{ nom: 'eDR Champagne', lignes: edrLignesTableur(E, `Déclaration de récolte Champagne ${d.campagne}`) }] : []), ...((typeof drAchatsFeuille === 'function' && drAchatsFeuille(db, R, d)) ? [drAchatsFeuille(db, R, d)] : [])]; // 0.139.0-alpha.1 : achats de vendanges
}
function drReleveFeuilles(db, R, a, pids) {
  const V = drReleveVendeurs(db, R, a).filter((x) => !pids || pids.includes(x.partenaireId)); const dec = drDeclarant(db);
  const L = [[`Relevés pour les vendeurs — vendanges ${a}`, dec.nom, dec.evv ? `EVV ${dec.evv}` : ''], [DR_MENTION_RELEVE], [],
    ['Vendeur', 'Identifiant (CVI)', 'Code produit', 'Produit', 'Superficie (ha)', 'Ligne', 'Raisins (kg)', 'Volume de vin obtenu issu des raisins (hL)', 'Moûts (hL)', 'Volume de vin obtenu issu des moûts (hL)', 'Dépassement proposé, ligne Q (hL)', 'Remarque']];
  V.forEach((v) => v.produits.forEach((p) => L.push([v.nom, v.ident, p.code, p.libelle, Math.round(p.ares * 100) / 10000, p.moutL > 0 && !(p.kg > 0) ? v.ligneMouts : v.ligneRaisins, p.kg || '', p.kg ? drHL(p.volL) : '', p.moutL ? drHL(p.moutL) : '', p.moutL ? drHL(p.moutVolL) : '', drHL(p.qL) || '',
    [p.estime ? 'volume estimé (vendange en cuve)' : '', p.kgNonPresse > 0.5 ? `${fmt(p.kgNonPresse)} kg pas encore pressés` : ''].filter(Boolean).join(' ; ')])));
  const E = typeof edrLivreursFeuille === 'function' ? edrLivreursFeuille(db, R, a, pids) : null;
  return [{ nom: 'Relevés vendeurs', lignes: L }, ...(E && E.n ? [{ nom: E.nom, lignes: E.lignes }] : [])];
}
