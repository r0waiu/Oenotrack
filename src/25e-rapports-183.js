/* ============ RAPPORT DE TRAÇABILITÉ, SUITE (0.183.0-alpha.1) ============
   Complète 25c et 25d :
   - bloc « Replis, réserve et propriété » : replis de revendication et d'appellation des lots, vin bloqué en réserve (Champagne) et ses
     mouvements, part du vin encore sous réserve de propriété du vendeur (calcul indicatif, RP_MENTION) ;
   - ordre des colonnes de chaque tableau, gardé dans le modèle (colonnesOrdre, même forme que colonnesOff) ;
   - un lot par page pour une période : chaque lot travaillé dans la période, avec les dates de la période ; au-delà de RT_PARTIES_MAX lots,
     le rapport reste d'un seul tenant et le dit (rap.partiesTrop), rien n'est jamais coupé.
   Dans la base : un champ de plus dans rapportsTrace[] et audits[].rapports[].modele (colonnesOrdre). */

const RT_PARTIES_MAX = 60;

// ---------- bloc « Replis, réserve et propriété »
function rtBlocReserves(db, R, P, C) {
  const T = []; const app = (r) => repliAppLabel(db, r);
  // un repli sur une cuve est un assemblage suivi de son déclassement lié : une seule ligne
  const FI = new Set((P.finis || []).map((x) => x.id)); const L = [...C.ops, ...(db.ops || []).filter((o) => estRepliFini(o) && FI.has(o.finiId) && C.dans(o.date) && !C.ops.includes(o))].filter((o) => (estRepli(o) && !lieEst(o)) || estRepliCuve(o)); /* 0.196.0-alpha.1 : lots finis repliés */
  T.push({ titre: 'Replis de revendication et d’appellation', cols: [['Date', 'd'], ['N° de lot'], ['Portée'], ['Revendication avant'], ['Revendication après'], ['Appellation de repli'], ['Motif'], ['Référence'], ['Opérateur(s)'], ['Notes']],
    rows: L.map((o) => { const r = o.repli || {}; const cuve = estRepliCuve(o); const s0 = cuve ? (o.sources || [])[0] || {} : null;
      return [o.date || '', cuve ? `${C.code(s0.lotId)} → ${C.code(o.lotId)}` : o.finiId ? (finiDe(db, o.finiId) || {}).code || '' : C.code(o.lotId), cuve ? `une cuve : ${contName(db, o.destId)}` : o.finiId ? 'lot fini' : 'tout le lot', r.deQualif ? qLabel(r.deQualif) : '', qLabel(cuve ? r.versQualif : o.qualifId) || '', app(r), [repliMotifLabel(r), r.precision].filter(Boolean).join(' — '), r.ref || '', operateursNoms(db, o.operateurs), r.note || '']; }), vide: 'Aucun repli.' });
  const id = new Set(P.lots.map((l) => l.id)); const O = reserveOps(db).filter((o) => (id.has(o.reserve.lotId) || id.has(o.reserve.versLotId)) && C.dans(o.date));
  if (reserveVisible(db) || O.length) {
    const S0 = reserveSoldes(db, { date: P.au || '' });
    T.push({ titre: 'Vin bloqué en réserve', cols: [['N° de lot'], ['Année de récolte'], ['Volume bloqué', 'L'], ['Volume du lot en cave', 'L']],
      rows: Object.keys(S0).filter((k) => S0[k] > RESERVE_TOLERANCE_L && id.has(k.split('|')[0])).sort((a, b) => frCompareNum(C.code(a.split('|')[0]), C.code(b.split('|')[0])) || a.localeCompare(b)).map((k) => { const [lid, a] = k.split('|'); return [C.code(lid), a, S0[k], reserveLotVol(R, lid)]; }), vide: 'Aucun vin bloqué en réserve.' });
    T.push({ titre: 'Mouvements de la réserve', cols: [['Date', 'd'], ['Mouvement'], ['N° de lot'], ['Vers le lot'], ['Année de récolte'], ['Volume', 'L'], ['Décision ou motif'], ['Opérateur(s)']],
      rows: O.map((o) => { const r = o.reserve; return [o.date, RESERVE_MOTIFS[r.action] || '', C.code(r.lotId), r.versLotId ? C.code(r.versLotId) : '', String(r.annee || ''), num(r.volL), r.decision || '', operateursNoms(db, o.operateurs)]; }), vide: 'Aucun mouvement de réserve.' });
  }
  if (rpActif(db)) {
    const E = rpEtat(db, R).parLot; const rows = []; const lignes = (cle, code, nature) => (E[cle] || []).forEach((y) => rows.push([code, nature, rtNomDe(db.apporteurs, y.ligne.contrat.partenaireId), y.ligne.contrat.numero || '', String(y.ligne.campagne), y.part, y.resL, ...(financesAffichees() ? [y.ligne.paye.part, y.duL] : [])]));
    P.lots.forEach((l) => lignes(`lot:${l.id}`, l.code || '', 'lot')); P.finis.forEach((f) => lignes(`fini:${f.id}`, f.code || '', 'lot fini'));
    T.push({ titre: 'Réserve de propriété des vendeurs', note: rpMention(), cols: [['N° de lot'], ['Nature'], ['Vendeur'], ['Contrat'], ['Vendange'], ['Part du lot', 'p'], ['Volume du contrat', 'L'], ...(financesAffichees() ? [['Payé', 'p'], ['Part non payée', 'L']] : [])], rows, vide: 'Aucun vin sous réserve de propriété dans ces lots.' });
  }
  return T;
}

// ---------- ordre des colonnes : { '<bloc>|<titre du tableau>': [titres dans l'ordre] } ; une colonne nouvelle reste après sa voisine d'origine
function rtOrdreColonnes(cols, ordre) {
  const O = (Array.isArray(ordre) ? ordre : []).filter((c) => cols.includes(c)); const L = uniq(O);
  cols.forEach((c, i) => { if (L.includes(c)) return; let k = i - 1; while (k >= 0 && !L.includes(cols[k])) k -= 1; L.splice(k < 0 ? 0 : L.indexOf(cols[k]) + 1, 0, c); });
  return L;
}
const rtColonnesMemeOrdre = (cols, ordre) => rtOrdreColonnes(cols, ordre).join('\u0001') === cols.join('\u0001');
function rtColonnesOrdonner(blocId, t, ordre) {
  const L = (ordre || {})[rtColCle(blocId, t)]; if (!L || !L.length) return t;
  const noms = t.cols.map((c) => c[0]); if (new Set(noms).size !== noms.length) return t; const O = rtOrdreColonnes(noms, L); const idx = O.map((c) => noms.indexOf(c));
  return idx.every((x, i) => x === i) ? t : { ...t, cols: idx.map((i) => t.cols[i]), rows: t.rows.map((r) => idx.map((i) => r[i])) };
}
// déplace une colonne d'un cran ; rend le nouvel ordre, ou null quand il redevient celui d'origine
function rtColonneBouger(cols, ordre, col, sens) {
  const L = rtOrdreColonnes(cols, ordre); const i = L.indexOf(col); const j = i + sens; if (i < 0 || j < 0 || j >= L.length) return ordre && ordre.length ? ordre : null;
  L[i] = L[j]; L[j] = col; return rtColonnesMemeOrdre(cols, L) ? null : L;
}
