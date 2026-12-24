/* ============ ÉCHANTILLONS CODÉS : RAPPROCHÉS PAR LA DATE, ÉTIQUETTES LUES PAR LE SCANNER (0.174.0-alpha.1) ============
   Le laboratoire ne reprend pas toujours le code (EC26-0001) : le résultat était rattaché à sa cuve ou à son lot, l'échantillon restait
   « en attente ». Rapprochement par la date de prélèvement, dans la revue d'un bulletin :
   - même cuve, lot, préparation ou essai, prélevé le même jour, un seul échantillon et un seul résultat possibles → rattaché d'office,
     signalé « par la date » et détachable ;
   - sinon (date à ECH_DATE_ECART jours près, ou cuve non reconnue dans le bulletin) → proposé seulement, jamais rattaché seul.
   Étiquettes : le QR ne contient que le code (echQrLire). Rien de nouveau dans la base. */
const ECH_DATE_ECART = 3; const ECH_PROPOSES_MAX = 6;
const echAUneCible = (r) => !!(r && (r.contenantId || r.lotId || r.prepId || r.essai || essaiCible(r)));
// l'échantillon et la ligne du bulletin désignent-ils le même vin ? (cuve si les deux la connaissent, sinon lot ; préparation ; essai)
function echMemeCible(e, r) {
  const er = r.essai || essaiCible(r); const ee = essaiCible(e); if (er || ee) return !!er && !!ee && essaiMeme(er, ee);
  if (r.prepId || e.prepId) return !!r.prepId && r.prepId === e.prepId;
  if (r.contenantId && e.contenantId) return r.contenantId === e.contenantId && (!r.lotId || !e.lotId || r.lotId === e.lotId);
  return !!r.lotId && r.lotId === e.lotId;
}
// rows = [{ k, date (lue dans le bulletin, '' sinon), contenantId, lotId, prepId, essai, echantillonId, deja }] → { [k]: { echantillonId?, proposes: [ids] } }
function echRapprocherDates(db, rows) {
  const L = Array.isArray(rows) ? rows : []; const pris = new Set(L.map((r) => r.echantillonId).filter(Boolean)); const out = {};
  const att = echEnAttente(db).filter((e) => isoOK(e.date)); const libres = L.filter((r) => r && !r.echantillonId && !r.deja && isoOK(r.date));
  libres.forEach((r) => { if (!echAUneCible(r)) return; const C = att.filter((e) => !pris.has(e.id) && e.date === r.date && echMemeCible(e, r)); if (C.length !== 1) return;
    if (libres.some((x) => x !== r && echAUneCible(x) && x.date === r.date && echMemeCible(C[0], x))) return; // deux résultats du même vin ce jour-là : au choix
    out[r.k] = { echantillonId: C[0].id, proposes: [] }; });
  Object.values(out).forEach((x) => pris.add(x.echantillonId));
  libres.forEach((r) => { if (out[r.k]) return; const C = att.filter((e) => !pris.has(e.id) && Math.abs(daysBetween(e.date, r.date)) <= ECH_DATE_ECART && (!echAUneCible(r) || echMemeCible(e, r)))
    .sort((a, b) => Math.abs(daysBetween(a.date, r.date)) - Math.abs(daysBetween(b.date, r.date)) || frCompareNum(a.code, b.code)).slice(0, ECH_PROPOSES_MAX); if (C.length) out[r.k] = { echantillonId: '', proposes: C.map((e) => e.id) }; });
  return out;
}
// ce qu'une ligne de la revue reprend de son échantillon : cible et date du prélèvement
const echVersLigne = (e) => ({ echantillonId: e.id, date: e.date, lotId: e.lotId || '', contenantId: e.contenantId || '', prepId: e.prepId || '', essai: essaiCible(e) });

/* ---------- étiquette lue : { id } (échantillon de cette base) | { inconnu: code } | null (pas une étiquette d'échantillon) ---------- */
function echQrLire(db, texte) {
  const s = String(texte || '').trim(); if (!s || s.length > 40) return null;
  const e = echParCode(db, s); if (e) return { id: e.id }; return ECH_CODE_RE.test(echCodeCle(s)) ? { inconnu: echCodeCle(s) } : null;
}
// code tapé à la main : exact, sinon le seul qui le contient (« 0007 »)
function echCodeChercher(db, texte) {
  const k = echCodeCle(texte); if (!k) return null; const e = echParCode(db, k); if (e) return e;
  const L = echantillons(db).filter((x) => echCodeCle(x.code).includes(k)); return L.length === 1 ? L[0] : null;
}
