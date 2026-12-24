/* Œnotrack 0.185.0-alpha.1 — contrats d'achat, suite : livraison rattachée à la main, prix par cru et par cépage, export en tableur.
   - rattachement à la main : contratsAchat[].rattaches = { [clé de la livraison]: { le, par, aucun? } } — la livraison compte pour ce contrat
     (aucun : pour aucun contrat, sans être signalée) ; le choix à la main passe avant le rattachement calculé ; s'il ne tient plus (autre
     vendeur, autre produit, campagne hors du contrat), il est ignoré. Deux appareils : le choix le plus récent l'emporte. Rien n'est écrit
     dans les opérations ;
   - prix par cru et par cépage : contratsAchat[].prixLignes = [{ id, cruId, cepageId, valeur }], dans l'unité du prix de base (prix.unite) ;
     la ligne la plus précise l'emporte : cru et cépage, puis cru, puis cépage, puis le prix de base. Gardé à part de `prix`, qu'une version
     antérieure réécrit ;
   - export : document préparatoire en tableur, aucun format officiel. */
const CA_PRIX_LIGNES_MAX = 80;
const CA_AUCUN = 'aucun';
const CA_EXPORT_MENTION = 'Document préparatoire : ce fichier n’a pas de format officiel et ne vaut pas transmission des contrats à l’interprofession.';

/* ---------- livraison rattachée à la main ---------- */
const caLivraisonCle = (r) => (r.kind === 'mout' ? `${r.opId}|${r.ligne}|${r.partenaireId}` : String(r.opId));
// { clé: { contratId, aucun, le, par } } : le choix le plus récent
function caRattachesIndex(db) {
  const out = {};
  caContrats(db).forEach((c) => { const m = c.rattaches && typeof c.rattaches === 'object' ? c.rattaches : {}; Object.keys(m).forEach((k) => { const x = m[k]; if (!x || typeof x !== 'object') return; const y = { contratId: c.id, aucun: x.aucun === true, le: String(x.le || ''), par: x.par || '' }; if (!out[k] || y.le > out[k].le) out[k] = y; }); });
  return out;
}
const caRattachable = (c, r) => !!(c && c.partenaireId === r.partenaireId && ((c.objet || {}).produit) === r.produit && caCampagneDans(c, r.campagne));
const caRattachables = (db, r) => caContrats(db).filter((c) => caRattachable(c, r));
const caLivraisonDe = (db, cle) => { const id = String(cle || '').split('|')[0]; const o = ((db && db.ops) || []).find((x) => x && x.id === id); return o ? caReceptions({ ...db, ops: [o] }).find((r) => caLivraisonCle(r) === cle) || null : null; };
// cible : identifiant d'un contrat, CA_AUCUN, ou '' (rattachement calculé)
function caRattacher(db, cle, cible, uid, maintenant) {
  const r = caLivraisonDe(db, cle); if (!r) return fail('Livraison introuvable.', { champ: 'contratId' });
  const L = caRattachables(db, r); const c = cible === CA_AUCUN ? L[0] : cible ? caContratDe(db, cible) : null;
  if (cible === CA_AUCUN && !c) return fail('Ce partenaire n’a pas de contrat pour cette livraison.', { champ: 'contratId' });
  if (cible && !c) return fail('Contrat introuvable.', { champ: 'contratId' });
  if (c && !caRattachable(c, r)) return fail('Choisissez un contrat du même vendeur, pour le même produit et la même campagne.', { champ: 'contratId' });
  db.contratsAchat = db.contratsAchat.map((x) => { if (!x) return x; const a = x.rattaches && typeof x.rattaches === 'object' ? x.rattaches : null; const ici = c && x.id === c.id; if (!ici && !(a && cle in a)) return x;
    const m = { ...(a || {}) }; delete m[cle]; if (ici) m[cle] = { le: maintenant || new Date().toISOString(), par: uid || '', ...(cible === CA_AUCUN ? { aucun: true } : {}) }; return { ...x, rattaches: m }; });
  return okr();
}

/* ---------- prix par cru et par cépage ---------- */
const caPrixLignes = (c) => (c && Array.isArray(c.prixLignes) ? c.prixLignes : []).filter((l) => l && l.valeur != null && (l.cruId || l.cepageId));
// saisie : { lignes } | { msg, champ } ; une ligne entièrement vide est ignorée
function caPrixLignesNorm(db, L0, prix) {
  const out = []; const L = Array.isArray(L0) ? L0 : []; if (L.length > CA_PRIX_LIGNES_MAX) return { msg: `Au plus ${CA_PRIX_LIGNES_MAX} prix par cru et par cépage.`, champ: 'prixLignes' };
  for (let i = 0; i < L.length; i += 1) {
    const x = L[i] || {}; const cruId = (db.crus || []).some((c) => c && c.id === x.cruId) ? x.cruId : ''; const cepageId = ((db.lists && db.lists.cepages) || []).some((c) => c && c.id === x.cepageId) ? x.cepageId : '';
    const v = caNombre(x.valeur, `prixLignes.${i}.valeur`, 'Prix'); if (v.msg) return v; if (!cruId && !cepageId && v.v == null) continue;
    if (!cruId && !cepageId) return { msg: `Prix ${i + 1} : choisissez un cru, un cépage, ou les deux.`, champ: `prixLignes.${i}.cruId` };
    if (v.v == null) return { msg: `Prix ${i + 1} : indiquez le prix.`, champ: `prixLignes.${i}.valeur` };
    if (out.some((y) => y.cruId === cruId && y.cepageId === cepageId)) return { msg: `Prix ${i + 1} : ce cru et ce cépage ont déjà un prix.`, champ: `prixLignes.${i}.cruId` };
    let id = String(x.id || ''); if (!id || out.some((y) => y.id === id)) { let n = i + 1; do { id = `pl${n}`; n += 1; } while (out.some((y) => y.id === id) || L.some((y) => y && y.id === id)); }
    out.push({ ...x, id, cruId, cepageId, valeur: v.v });
  }
  if (out.length && !(prix && prix.unite)) return { msg: 'Unité du prix : par kg, par hL ou par bouteille.', champ: 'prix.unite' };
  return { lignes: out };
}
// prix d'une livraison : { valeur (null : aucun prix), regle: 'cru_cepage' | 'cru' | 'cepage' | 'base' | 'mixte' | '' } ; plusieurs cépages ou crus : parts égales
function caPrixLivraison(c, r) {
  const base = c && c.prix && c.prix.valeur != null ? num(c.prix.valeur) : null; const L = caPrixLignes(c); const crus = r.cruIds.length ? r.cruIds : ['']; const ceps = r.cepageIds.length ? r.cepageIds : [''];
  const P = crus.flatMap((cru) => ceps.map((cep) => {
    let best = null; let s = 0; L.forEach((l) => { if ((l.cruId && l.cruId !== cru) || (l.cepageId && l.cepageId !== cep)) return; const n = (l.cruId ? 2 : 0) + (l.cepageId ? 1 : 0); if (n > s) { best = l; s = n; } });
    return best ? { v: num(best.valeur), k: ['', 'cepage', 'cru', 'cru_cepage'][s] } : { v: base, k: base == null ? '' : 'base' };
  }));
  if (P.some((p) => p.v == null)) return { valeur: null, regle: '' };
  return { valeur: sum(P, (p) => p.v) / P.length, regle: P.every((p) => p.k === P[0].k) ? P[0].k : 'mixte' };
}
const CA_PRIX_REGLES = { cru_cepage: 'Prix du cru et du cépage', cru: 'Prix du cru', cepage: 'Prix du cépage', base: 'Prix de base', mixte: 'Moyenne à parts égales' };
const caPrixCalculable = (c) => { const p = (c && c.prix) || {}; return (p.mode === 'fixe' || p.mode === 'plancher') && (p.unite === 'kg' || p.unite === 'hL') && (p.valeur != null || caPrixLignes(c).length > 0); };
// montant attendu d'une campagne : { montant (null : un prix manque, ou rien n'est reçu), groupes [{ prix, regle, qte, montant }], sansPrix [livraisons] } | null (prix non fixe)
function caMontantDetail(c, l) {
  if (!l || !caPrixCalculable(c)) return null; const kg = c.prix.unite === 'kg'; const G = {}; const sansPrix = []; let tot = 0; let n = 0;
  (l.items || []).forEach((r) => { const q = kg ? num(r.kg) : num(r.volL) / 100; if (!(q > 0)) return; const p = caPrixLivraison(c, r); if (p.valeur == null) { sansPrix.push(r); return; }
    const k = `${p.regle}|${p.valeur}`; const g = G[k] || (G[k] = { prix: p.valeur, regle: p.regle, qte: 0, montant: 0 }); g.qte += q; g.montant += q * p.valeur; tot += q * p.valeur; n += 1; });
  const groupes = Object.values(G).map((g) => ({ ...g, qte: caRond(g.qte), montant: caRond(g.montant) })).sort((x, y) => y.montant - x.montant);
  return { montant: n && !sansPrix.length ? caRond(tot) : null, groupes, sansPrix, unite: c.prix.unite };
}

/* ---------- export en tableur ---------- */
const caNomListe = (L) => L.filter(Boolean).join(', ');
function caExportFeuilles(db, a, o) {
  const prix = financesAffichees() && !(o && o.prix === false); const S = caSuivi(db, a); const autres = caContrats(db).filter((c) => caCampagneDans(c, a, true) && !S.lignes.some((l) => l.contrat.id === c.id));
  const L = [...S.lignes, ...autres.map((c) => ({ contrat: c, campagne: a, engage: caEngage(c, a), unite: (c.objet || {}).unite, items: [], recuKg: 0, recuHL: 0, suivi: false, etat: '' }))].sort((x, y) => frCompareNum(String(x.contrat.numero || ''), String(y.contrat.numero || '')));
  const nomC = (id) => lbl(db, 'cepages', id); const nomA = (id) => lbl(db, 'appellations', id); const parc = (id) => ((db.parcelles || []).find((p) => p && p.id === id) || {}).nom || ''; const v = (x) => (x == null ? '' : x); const jour = (x) => (x ? fmtDate(x) : ''); const oui = (x) => (x ? 'oui' : 'non');
  const ent = entrepriseIdentifiants(db); const nature = (r) => (r.kind === 'pesee' ? 'Raisins (pesée)' : r.kind === 'mout' ? 'Moûts' : 'Vin en vrac');
  const tete = [['Contrats d’achat', `vendanges ${a}`], ['Acheteur', (db.entreprise || {}).nom || ''], ...[['N° EVV (CVI)', ent.evv], ['N° d’accise', ent.accise], ['N° de récoltant (CIVC)', ent.recoltant]].filter((x) => x[1]), ['Édité le', jour(todayISO())], ['Mention', CA_EXPORT_MENTION], []];
  const contrats = [['N° du contrat', 'N° d’enregistrement', 'Enregistré le', 'Type', 'Statut du contrat', 'Vendeur', 'Commune', 'Statut du vendeur', 'SIRET', 'N° de TVA', 'Identifiant officiel', 'Courtier', 'Première campagne', 'Dernière campagne', 'Tacite reconduction', 'Proposition reçue le', 'Signé le', 'Résilié le', 'Contrat-cadre', 'Produit', 'Appellations', 'Couleur', 'Cépages', 'Crus', 'Parcelles', 'Revendication', 'Millésime', 'Unité', 'Quantité du contrat', `Engagé ${a}`, 'Minimum', 'Maximum', 'Reçu (kg)', 'Reçu (hL)', 'Reçu − engagé', 'État', ...(prix ? ['Mode de prix', 'Prix de base (€)', 'Par', 'Prix par cru ou cépage', 'Formule, indicateurs', 'Échéancier', 'Montant attendu (€)'] : []), 'Réserve de propriété', 'Centre de pressurage', 'Préavis', 'Notes'],
    ...L.map((l) => { const c = l.contrat; const ob = c.objet || {}; const p = (db.apporteurs || []).find((x) => x && x.id === c.partenaireId) || {}; const pr = c.prix || {}; const m = caMontant(c, l);
      return [c.numero || '', c.numeroInterpro || '', jour(c.enregistreLe), finTypeLabel(c.type), caLabel(CA_STATUTS, c.statut), p.nom || '', p.commune || '', partenaireStatutLabel(p), partenaireSiret(p), partenaireTva(p), p.ident || '', c.courtierId ? apporteurName(db, c.courtierId) : '', v(c.campagneDebut), v(c.campagneFin), oui(c.tacite), jour(c.dateProposition), jour(c.dateSignature), jour(c.resilieLe), c.parentId ? (caContratDe(db, c.parentId) || {}).numero || '' : '',
        caLabel(CA_PRODUITS, ob.produit), caNomListe((ob.appellationIds || []).map(nomA)), ob.couleur ? couleurLabel(db, ob.couleur) : '', caNomListe((ob.cepageIds || []).map(nomC)), caNomListe((ob.cruIds || []).map((id) => cruName(db, id))), caNomListe((ob.parcelleIds || []).map(parc)), ob.qualif ? qLabel(ob.qualif) : '', ob.millesime || '', caLabel(CA_UNITES, ob.unite), v(ob.quantite), l.engage, v(l.suivi ? l.min : ob.min), v(l.suivi ? l.max : ob.max), l.recuKg || '', l.recuHL || '', l.suivi ? caRond(l.recu - l.engage) : '', l.etat ? (CA_ETATS[l.etat] || [''])[0] : '',
        ...(prix ? [pr.mode ? caLabel(CA_PRIX_MODES, pr.mode) : '', v(pr.valeur), pr.unite || '', caPrixLignes(c).length || '', pr.texte || '', pr.paiement ? caLabel(CA_PAIEMENTS, pr.paiement) : '', v(m)] : []), oui(c.reserveProp), c.centrePressurage || '', c.preavis || '', c.notes || '']; })];
  const avenants = [['N° du contrat', 'Vendeur', 'Date', 'Campagne', 'Quantité', 'Unité', 'Motif', 'N° d’enregistrement'], ...L.flatMap((l) => (Array.isArray(l.contrat.avenants) ? l.contrat.avenants : []).filter(Boolean).slice().sort((x, y) => String(x.date).localeCompare(String(y.date))).map((x) => [l.contrat.numero || '', apporteurName(db, l.contrat.partenaireId), jour(x.date), v(x.campagne), v(x.quantite), caLabel(CA_UNITES, l.unite), x.motif || '', x.numeroInterpro || '']))];
  const lig = (r) => [jour(r.date), nature(r), v(r.num), caNomListe(r.cepageIds.map(nomC)), caNomListe(r.cruIds.map((id) => cruName(db, id))), r.parcelleId ? parc(r.parcelleId) : '', r.appellationId ? nomA(r.appellationId) : '', r.kg ? r.kg : '', r.volL ? caRond(r.volL / 100) : '', v(r.tap), r.ref || ''];
  const TL = ['Date', 'Livraison', 'N° de pesée', 'Cépage', 'Cru', 'Parcelle', 'Appellation', 'Poids (kg)', 'Volume (hL)', 'TAP (% vol.)', 'Pièce'];
  const recu = [['N° du contrat', 'Vendeur', ...TL, 'Rattachement', ...(prix ? ['Prix (€)', 'Règle du prix'] : [])], ...L.flatMap((l) => l.items.map((r) => { const p = prix && caPrixCalculable(l.contrat) ? caPrixLivraison(l.contrat, r) : null; return [l.contrat.numero || '', apporteurName(db, r.partenaireId), ...lig(r), r.manuel ? 'choisi à la main' : 'd’après le contrat', ...(prix ? [p && p.valeur != null ? caRond(p.valeur) : '', p ? CA_PRIX_REGLES[p.regle] || '' : ''] : [])]; }))];
  const hors = [['Vendeur', ...TL, 'Motif'], ...S.hors.map((r) => [apporteurName(db, r.partenaireId), ...lig(r), (r.ecarts || []).map((e) => `${CA_ECARTS[e.k] || e.k} : ${e.v || '—'}`).join(' ; ')]), ...S.laisses.map((r) => [apporteurName(db, r.partenaireId), ...lig(r), 'laissée hors contrat'])];
  const F = [{ nom: 'Contrats', lignes: [...tete, ...contrats] }, { nom: 'Avenants', lignes: avenants }, { nom: 'Livraisons', lignes: recu }, { nom: 'Hors contrat', lignes: hors }];
  if (prix) {
    F.push({ nom: 'Prix par cru et cépage', lignes: [['N° du contrat', 'Vendeur', 'Cru', 'Cépage', 'Prix (€)', 'Par'], ...L.flatMap((l) => caPrixLignes(l.contrat).map((x) => [l.contrat.numero || '', apporteurName(db, l.contrat.partenaireId), x.cruId ? cruName(db, x.cruId) : 'tous', x.cepageId ? nomC(x.cepageId) : 'tous', x.valeur, (l.contrat.prix || {}).unite || '']))] });
    F.push({ nom: 'Échéances', lignes: [['N° du contrat', 'Vendeur', 'Date', 'Échéance', '%', 'Montant (€)', 'Payée le', 'Référence'], ...caEcheancesEtat(db, a).map((x) => [x.contrat.numero || '', apporteurName(db, x.contrat.partenaireId), jour(x.echeance.date), x.echeance.libelle || '', v(x.echeance.pct), v(x.montant), jour(x.echeance.payeLe), x.echeance.ref || ''])] });
  }
  return F;
}
