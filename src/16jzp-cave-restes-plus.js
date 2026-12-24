/* ============ RESTES DE LA CAVE ET DE LA CUVERIE (0.181.0-alpha.1) ============
   Points laissés par les versions précédentes (état des lieux, section 4) :
   1. « Autres lots » d'une étape de cave ou d'une sortie : caisses, rangement d'origine, date et heure propres à chaque lot ;
   2. flacons dégorgés, mis, habillés ou en cartons rangés dans les emplacements de cave (lotsFinis[] et habillages[].placements) ;
   3. cartons d'un lot : cartons reconstitués (habillages[].reconstitutions) ;
   4. QR d'un emplacement ou d'une palette ;
   5. contenants masqués du plan pour cet appareil ; compartiments créés en série ou depuis un cahier d'épalement ;
   6. contenants ajoutés à une saisie par zone, stade ou type ; hauteur lue au barème.
   Rien n'est gardé d'un état calculé. Le moteur ne dépend d'aucune fonction de l'interface. */

/* ---------- 1. autres lots d'une saisie : valeurs propres ---------- */
// rangement demandé pour un autre lot : celui du premier ; en caisses, mêmes caisses (type, référence, contenance) mais nombre propre au lot
function btLigneRangement(f, a) {
  const r = f && f.rangement; const x = a && a.rangement; if (!r || r.mode !== 'caisse') return r;
  const y = { ...(x || {}) }; ['par', 'type', 'refId'].forEach((k) => { if (!y[k]) delete y[k]; });
  return { mode: 'caisse', type: r.type || '', refId: r.refId || '', par: r.par || '', nbCaisses: '', derniere: '', ...y };
}
// état du formulaire d'un autre lot : date, heure, rangement et rangement d'origine
function btLignePoser(type, g, f, a) {
  ligneDatesPoser(g, f, a); if (type === 'etape' && f.rangement) g.rangement = btLigneRangement(f, a);
  if (a.deRangChoix !== undefined) g.deRangChoix = a.deRangChoix; return g;
}
// valeurs propres d'un autre lot d'après son formulaire g (opération ou prévision existante) ; f = formulaire du premier lot
function btLignePropres(f, g) {
  const out = ligneDatesDepuis(f, g); if ((g.deRangChoix || '') !== ((f || {}).deRangChoix || '')) out.deRangChoix = g.deRangChoix || '';
  if (g.rangement && g.rangement.mode === 'caisse') { const r = { ...g.rangement }; delete r.mode; out.rangement = r; } return out;
}
