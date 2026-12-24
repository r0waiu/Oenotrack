/* ============ RESTES DE LA CAVE : RANGEMENT D'ORIGINE, CAISSES LIBÉRÉES, FLACONS D'UN LOT, CERTIFICAT BIO EN CONFORMITÉ (0.148.0-alpha.1) ============
   Choix de l'exploitation du 19/12/2026 (« Restes de la cave ») :
   - fiche d'un lot sur lattes : tableau des flacons rangé par emplacement (état, rangement, format, nombre), sous-total par emplacement,
     totaux par état en tête ;
   - réception de flacons : emplacement et rangement (vrac, pupitre, caisses) par ligne, pour les lignes sur lattes ou sur pointes ;
   - inventaire des flacons : une ligne par rangement au même emplacement, caisses vides comptées dans la même fiche ;
   - dégorgement : caisses vidées dites dans le formulaire ; rangement d'origine au choix dans toute étape, sortie et dégorgement
     (op.deRang = 'vrac' | 'pupitre' | 'caisse', op.deRef = référence de caisse) ;
   - certificat bio d'un fournisseur expiré ou absent : alerte de conformité comptée, écartable avec un motif, reprise par le rapport
     de traçabilité.
   Le moteur ne dépend d'aucune fonction de l'interface. Une version antérieure garde deRang / deRef (marqueur « av ») et ignore deRef. */

/* ---------- rangement d'origine d'une opération ---------- */
// valeur du choix (formulaire) : '' (indifférent) | 'vrac' | 'pupitre' | 'caisse' (toutes les caisses) | 'caisse:<réf>'
function btDeRangChamp(v) {
  const s = String(v || ''); if (!s) return {};
  if (s === 'vrac' || s === 'pupitre' || s === 'caisse') return { deRang: s };
  if (s.indexOf('caisse:') === 0 && s.length > 7) return { deRang: 'caisse', deRef: s.slice(7) };
  return {};
}
const btDeRangValeur = (op) => (!op || !op.deRang || !BT_RANGEMENTS.some((x) => x.id === op.deRang) ? '' : op.deRang === 'caisse' && op.deRef ? `caisse:${op.deRef}` : op.deRang);
// valeur d'un groupe de flacons (btParRangement) pour ce choix
const btDeRangDeGroupe = (g) => (!g || !g.cond ? 'vrac' : g.cond === 'pupitre' ? 'pupitre' : g.ref ? `caisse:${g.ref}` : 'caisse');
// libellé d'un choix
function btDeRangLibelle(db, v) {
  const c = btDeRangChamp(v); if (!c.deRang) return 'Indifférent';
  if (c.deRang !== 'caisse') return btRangementNom(c.deRang);
  if (c.deRef) { const r = caisseRefDe(db, c.deRef); return r ? `En caisses : ${r.nom}` : 'En caisses (référence retirée)'; }
  return 'En caisses (toutes)';
}
// choix proposés pour un lot : seulement les rangements qu'il contient (avec le nombre de flacons) ; F = filtre déjà choisi (format, état, emplacement)
function btDeRangOptions(db, t, F) {
  const L = btParRangement(db, { tas: btTas(t).filter((c) => btTasOk(c, { ...(F || {}), cond: undefined, ref: undefined })) });
  const out = []; const vus = {};
  L.forEach((g) => { const v = btDeRangDeGroupe(g); vus[v] = (vus[v] || 0) + g.nb; });
  const nC = L.filter((g) => g.cond === 'caisse').length; const totC = sum(L.filter((g) => g.cond === 'caisse'), (g) => g.nb);
  Object.keys(vus).sort((a, b) => (a === 'vrac' ? -1 : b === 'vrac' ? 1 : a === 'pupitre' ? -1 : b === 'pupitre' ? 1 : frCompareNum(btDeRangLibelle(db, a), btDeRangLibelle(db, b)))).forEach((v) => out.push({ value: v, label: btDeRangLibelle(db, v), nb: vus[v] }));
  if (nC > 1 && !vus.caisse) out.push({ value: 'caisse', label: btDeRangLibelle(db, 'caisse'), nb: totC });
  return out;
}

/* ---------- caisses vidées par une prise de flacons ---------- */
// t : flacons d'un lot ; n : flacons pris ; F : filtre ; sens : 'avance' (dégorgement) ou 'peu' → { total, parRef [{ ref, caisse, nom, n }] }
function btCaissesLiberees(db, t, n, F, sens) {
  if (!t || !(num(n) > 0)) return { total: 0, parRef: [] };
  const copie = { tas: btTas(t).map((c) => ({ ...c })) }; const avant = {}; const apres = {};
  const k = (c) => `${c.caisse || 'autre'}|${c.ref || ''}`; const compte = (L, m) => L.forEach((c) => { const x = btTasCaisses(c); if (x) m[k(c)] = (m[k(c)] || 0) + x; });
  compte(copie.tas, avant); btTasPrendre(copie, num(n), F || {}, btRangs(db), sens || 'peu', true); compte(btTas(copie), apres);
  const parRef = Object.keys(avant).map((cle) => { const [caisse, ref] = cle.split('|'); const r = ref ? caisseRefDe(db, ref) : null; return { ref, caisse, nom: r ? r.nom : caisseTypeNom(caisse), n: avant[cle] - (apres[cle] || 0) }; }).filter((x) => x.n > 0).sort((a, b) => frCompareNum(a.nom, b.nom));
  return { total: sum(parRef, (x) => x.n), parRef };
}

/* ---------- flacons d'un lot : tableau par emplacement ---------- */
// → { total, parStade [{ stade, nb }], groupes [{ place, chemin, nb, lignes [{ stade, format, rang, caisses, nb }] }] }
function btTasTableau(db, t) {
  const C = btTasTries(db, t); const m = {};
  C.forEach((c) => { const g = (m[c.place || ''] = m[c.place || ''] || { place: c.place || '', chemin: c.place ? btPlaceNom(db, c.place) : 'Sans emplacement', nb: 0, lignes: [] });
    g.nb += c.nb; g.lignes.push({ stade: c.stade || '', format: c.format || '', cond: c.cond || '', rang: btTasRangTexte(db, c) || 'sur lattes ou en tas', caisses: btTasCaisses(c), caisseNom: c.cond === 'caisse' ? ((c.ref && caisseRefDe(db, c.ref)) || {}).nom || caisseTypeNom(c.caisse) : '', nb: c.nb }); });
  const groupes = Object.values(m).sort((a, b) => (a.place ? 0 : 1) - (b.place ? 0 : 1) || frCompareNum(a.chemin, b.chemin));
  return { total: sum(C, (c) => c.nb), parStade: btParStade(db, t), groupes };
}

/* ---------- réception de flacons : emplacement et rangement par ligne ---------- */
// ligne saisie (sur lattes ou sur pointes) → { place?, rangement? } | { msg, champ }
function receptionLigneRang(db, x, ch, nb) {
  const out = {}; const fini = receptionEtatFini(x.etat);
  const pl = x.place === undefined || x.place === null ? '' : String(x.place);
  if (pl) { if (fini) return { msg: 'L’emplacement ne se règle que pour les flacons sur lattes ou sur pointes.', champ: `${ch}.place` };
    if (pl !== BT_SANS_PLACE && !emplacementDe(db, pl)) return { msg: 'Emplacement introuvable.', champ: `${ch}.place` }; out.place = pl; }
  const r = x.rangement && typeof x.rangement === 'object' && x.rangement.mode ? x.rangement : null;
  if (r) { if (fini) return { msg: 'Le rangement ne se règle que pour les flacons sur lattes ou sur pointes.', champ: `${ch}.rangement` };
    const rn = btRangementNorm(db, r, { format: x.format }); if (rn.msg) return { msg: rn.msg, champ: rn.champ.replace(/^rangement/, `${ch}.rangement`) };
    if (rn.rangement) { if (rn.rangement.mode === 'caisse') { const f = btRangementFlacons(rn.rangement); if (f !== nb) return { msg: `Les caisses contiennent ${fmt(f)} flacons pour ${fmt(nb)} flacons sur cette ligne.`, champ: `${ch}.rangement.nbCaisses` }; }
      out.rangement = rn.rangement; } }
  return out;
}
// emplacement d'une ligne gardée (défaut : celui de la réception) → place d'un tas
const receptionLignePlace = (x, op) => { const v = x && x.place !== undefined && x.place !== '' ? x.place : op && op.placeId; return btPlaceChamp(v) || ''; };

/* ---------- inventaire des flacons : rangement d'une ligne ---------- */
const btRangChamps = (c) => (c && c.cond ? { cond: c.cond, ...(c.cond === 'caisse' ? { caisse: c.caisse || 'autre', ref: c.ref || '', par: num(c.par) || 1 } : {}) } : {});
const btRangVersOp = (c) => (c && c.cond ? { deRang: c.cond, ...(c.cond === 'caisse' && c.ref ? { deRef: c.ref } : {}) } : { deRang: 'vrac' });

/* ---------- certificat bio des fournisseurs : alerte de conformité ---------- */
// lot dont la revendication est bio (et au moins un document de fournisseur d'intrants enregistré) : un intrant (lot ou lots d'origine) dont le fournisseur n'avait pas de certificat bio valable le jour de l'ajout
function confFournisseursBio(db, R, lotId) {
  const fini = (db.lotsFinis || []).find((x) => x && x.id === lotId); const l = (R.lots || {})[lotId] || fini; if (!l || typeof fdBioEtat !== 'function' || typeof qualifList !== 'function') return []; // 0.174.0-alpha.1 : lot fini aussi
  const q = qualifList(db).find((x) => x && x.id === l.qualif); if (!q || !qualifEstBio(q)) return [];
  if (!fdDocs(db, 'intrants').length) return []; // choix par défaut : actif dès le premier document d'un fournisseur d'intrants (sinon chaque intrant d'un lot bio serait en alerte)
  const src = fini ? fini.sourceLotId : lotId; const ids = new Set([src, ...(typeof ancestors === 'function' ? ancestors(db, src) : [])]); const m = {};
  const voir = (a, prep) => { const arr = a.arrivageId ? (db.arrivages || []).find((x) => x && x.id === a.arrivageId) : null;
    const e = fdBioEtat(db, a.produitId, a.date, arr && arr.fournisseurId); if (!e || e.ok) return;
    const x = (m[a.produitId] = m[a.produitId] || { n: 0, e, date: a.date, preps: new Set() }); x.n += 1; if (prep) x.preps.add(prep); if (String(a.date || '') > String(x.date || '')) { x.e = e; x.date = a.date; } };
  (R.apps || []).forEach((a) => { if (a && a.produitId && ((a.lotId && ids.has(a.lotId)) || (fini && a.finiId === lotId))) voir(a, ''); });
  // 0.174.0-alpha.1 : intrants des liqueurs et des levains versés dans le lot ou ses lots d'origine
  bioLotPreparations(db, R, lotId, ids).forEach(({ a, prepId }) => voir(a, ((R.preps || {})[prepId] || {}).code || prepId));
  return Object.keys(m).map((pid) => { const x = m[pid]; const p = (db.produits || []).find((y) => y && y.id === pid) || null;
    return { type: 'fournisseurBio', produitId: pid, p, fournisseurId: x.e.fournisseur.id, fournisseur: x.e.fournisseur.nom, fin: x.e.doc ? x.e.doc.fin || '' : '', valeur: x.n, ...(x.preps.size ? { preps: [...x.preps].sort() } : {}), msg: x.e.msg, date: x.date }; });
}
