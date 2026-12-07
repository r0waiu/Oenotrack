/* ============ SAISIE GROUPÉE : CONTENANTS D'UN CHANGEMENT DE STADE ; DÉFILEMENT CHAÎNÉ DU PLAN (0.74.0-alpha.4) ============
   Le stade est une propriété du LOT : une saisie groupée « Changement de stade » enregistre une opération par lot. Le formulaire
   n'affichait que le premier contenant de chaque lot (une cuve et un fût sur 1 cuve + 10 fûts) et le récapitulatif aucun.
   Désormais : une ligne par lot qui liste TOUS les contenants sélectionnés de ce lot (choix validé « une ligne par lot »,
   « seulement les sélectionnés ») ; ils sont gardés avec l'opération (op.contenantsSel, simple information : le rejeu n'en
   dépend pas, une version antérieure garde le champ). Une opération sans ce champ (saisie cuve par cuve, version antérieure) montre
   les contenants qui contiennent le lot à sa date (R.etapeConts, calculé au rejeu, jamais gardé). */
const ETAPE_CONTS_MAX = 500;
// liste des contenants choisis : identifiants texte, sans doublon, ordre gardé
const etapeContsNorm = (L) => (Array.isArray(L) ? uniq(L.filter((x) => typeof x === 'string' && x)).slice(0, ETAPE_CONTS_MAX) : []);
// contenants d'un changement de stade : choisis à la saisie groupée, sinon ceux du lot à la date de l'opération (état rejoué)
function etapeContenants(op, R) {
  if (!op || op.type !== 'etape') return [];
  const sel = etapeContsNorm(op.contenantsSel); if (sel.length) return sel;
  return (((R && R.etapeConts) || {})[op.id] || []).slice();
}
// lignes d'une saisie groupée de changement de stade : une par lot, contenants (sélectionnés) réunis, volume additionné ;
// L = [{ cle, contId, portionId, lotId, vol, … }] dans l'ordre d'affichage ; la clé et la portion de la première ligne du lot restent
function groupeLignesParLot(L) {
  const parLot = new Map(); const out = [];
  (L || []).forEach((l) => {
    if (!l || !l.lotId) return;
    const x = parLot.get(l.lotId);
    const cs = etapeContsNorm(Array.isArray(l.contIds) && l.contIds.length ? l.contIds : [l.contId]); // contIds déjà connus (correction) ou le contenant de la ligne
    if (!x) { const n = { ...l, contIds: cs, vol: num(l.vol) }; parLot.set(l.lotId, n); out.push(n); return; }
    cs.forEach((c) => { if (!x.contIds.includes(c)) x.contIds.push(c); });
    x.vol += num(l.vol);
  });
  return out;
}

/* ---------- défilement chaîné du plan de cuverie ----------
   Le plan a son propre défilement (max-height) : arrivé à un bord, la suite du mouvement de la molette fait défiler la page dans le
   même sens au lieu d'être perdue. pos = position actuelle du plan, max = défilement maximal (hauteur du contenu − hauteur visible),
   delta = mouvement demandé (positif : vers le bas) → { interne (pris par le plan), externe (passé à la page) }. */
function defilementPartage(pos, max, delta) {
  const d = Number(delta) || 0; const M = Math.max(0, Number(max) || 0); const p = Math.min(M, Math.max(0, Number(pos) || 0));
  if (!d) return { interne: 0, externe: 0 };
  const place = d > 0 ? M - p : p; const reste = place < 1 ? 0 : place; // moins d'un pixel : déjà au bord
  const interne = d > 0 ? Math.min(d, reste) : -Math.min(-d, reste);
  return { interne, externe: d - interne };
}
// delta de la molette en pixels (deltaMode : 0 pixels, 1 lignes, 2 pages)
const defilementPixels = (delta, mode, hauteurPage) => (mode === 1 ? delta * 16 : mode === 2 ? delta * (hauteurPage || 600) : delta);
