/* ============ PIEDS DE CUVE — levures (FA) et bactéries lactiques (FML) (0.69.0-alpha.1) ============
   Un pied de cuve est une préparation (opération « preparation ») : ptype `pied_fa` (levures, fermentation alcoolique) ou `pied_mlf`
   (bactéries lactiques, fermentation malolactique — type existant). Son protocole est noté dans `op.pied = { organisme: 'fa' | 'fml',
   protocole }`. Chaque étape (réhydratation, acclimatation à l'alcool, 1re et 2e multiplication) est une opération « alimentation »
   (comme le levain de tirage) avec `etape` et `piedDe` ('fa' | 'fml' : droits de la Vinification) ; l'ensemencement de la cuve est un
   ajout d'intrants qui incorpore la préparation (prepUses). Se saisit dans Vinification › Opérations & Assemblages › « 🧫 Pieds de cuve ».
   Les protocoles sont des trames usuelles, **à vérifier** auprès du fournisseur des levures ou des bactéries (fiche technique).
   Versions antérieures : un pied de levures apparaît comme une « préparation » (type inconnu d'elles) ; volumes et stocks identiques. */
const PIED_ORGANISMES = {
  fa: { id: 'fa', ptype: 'pied_fa', label: 'Levures — fermentation alcoolique (FA)', court: 'FA', icone: '🍞' },
  fml: { id: 'fml', ptype: 'pied_mlf', label: 'Bactéries lactiques — fermentation malolactique (FML)', court: 'FML', icone: '🦠' },
};
const PIED_ETAPES = [
  { id: 'rehydratation', label: 'Réhydratation' },
  { id: 'acclimatation', label: 'Acclimatation à l’alcool' },
  { id: 'mult1', label: '1re multiplication' },
  { id: 'mult2', label: '2e multiplication' },
  { id: 'alimentation', label: 'Alimentation ou relevé' },
];
// trames usuelles (à vérifier) : étapes suivies avant l'ensemencement de la cuve
const PIED_PROTOCOLES = [
  { id: 'fa_direct', organisme: 'fa', label: 'Levures sèches actives — réhydratation puis ensemencement', etapes: ['rehydratation'], aide: 'Réhydratation dans l’eau tiède (avec ou sans protecteur), puis incorporation au moût.' },
  { id: 'fa_acclimate', organisme: 'fa', label: 'Levures réhydratées et acclimatées au moût', etapes: ['rehydratation', 'acclimatation'], aide: 'Réhydratation, puis ajout progressif de moût pour réduire l’écart de température et de sucre.' },
  { id: 'fa_pied', organisme: 'fa', label: 'Pied de cuve levurien (deux multiplications)', etapes: ['rehydratation', 'acclimatation', 'mult1', 'mult2'], aide: 'Pied préparé quelques jours avant, puis ensemencé à environ 2 à 5 % du volume de la cuve.' },
  { id: 'fa_relance', organisme: 'fa', label: 'Relance d’une fermentation languissante ou arrêtée', etapes: ['rehydratation', 'acclimatation', 'mult1', 'mult2'], aide: 'Levures acclimatées progressivement à l’alcool avant d’être mêlées au vin à relancer.' },
  { id: 'fml_direct', organisme: 'fml', label: 'Bactéries à inoculation directe', etapes: ['rehydratation'], aide: 'Bactéries lyophilisées réhydratées (ou ajoutées directement selon le fournisseur), puis incorporées au vin.' },
  { id: 'fml_reactivation', organisme: 'fml', label: 'Bactéries à réactiver (réactivation et acclimatation)', etapes: ['rehydratation', 'acclimatation'], aide: 'Réactivation dans un milieu nutritif, puis acclimatation au vin avant l’ensemencement.' },
  { id: 'fml_pied', organisme: 'fml', label: 'Pied de cuve malolactique (multiplication en vin)', etapes: ['rehydratation', 'acclimatation', 'mult1', 'mult2'], aide: 'Multiplication dans un vin dilué et désacidifié, suivie jusqu’à la dégradation de l’acide malique.' },
  { id: 'fml_coinoculation', organisme: 'fml', label: 'Co-inoculation (bactéries ajoutées pendant la FA)', etapes: ['rehydratation'], aide: 'Bactéries ajoutées peu après les levures : surveillance de l’acidité volatile.' },
];
const PIED_PTYPES = ['pied_fa', 'pied_mlf'];
const piedEstType = (ptype) => PIED_PTYPES.includes(ptype);
const piedOrganismeDe = (ptype) => (ptype === 'pied_fa' ? 'fa' : ptype === 'pied_mlf' ? 'fml' : '');
const piedProtocolesDe = (organisme) => PIED_PROTOCOLES.filter((p) => p.organisme === organisme);
const piedProtocoleDef = (id) => PIED_PROTOCOLES.find((p) => p.id === id) || null;
const piedEtapeLabel = (id) => (PIED_ETAPES.find((x) => x.id === id) || { label: levainEtapeLabel(id) }).label;
// opération de préparation d'un pied de cuve
const piedOp = (db, prepId) => (db.ops || []).find((o) => o && o.type === 'preparation' && o.prepId === prepId) || null;
// protocole d'un pied (absent : le plus complet de son organisme, pour les pieds créés avant 0.69)
function piedProtocole(db, prepId) {
  const op = piedOp(db, prepId); const org = op ? piedOrganismeDe(op.ptype) : '';
  const p = op && op.pied && piedProtocoleDef(op.pied.protocole); if (p) return p;
  return org ? piedProtocolesDe(org).find((x) => x.id.endsWith('_pied')) || null : null;
}
// spécification du pied (protocole) contrôlée : → { organisme, protocole } ou fail
function piedSpec(ptype, pied) {
  const org = piedOrganismeDe(ptype); if (!org) return okr({ pied: null });
  const pr = pied && pied.protocole ? piedProtocoleDef(pied.protocole) : null;
  if (pied && pied.protocole && (!pr || pr.organisme !== org)) return fail('Protocole inconnu pour ce type de pied de cuve.', { champ: 'protocole' });
  return okr({ pied: { organisme: org, protocole: pr ? pr.id : piedProtocolesDe(org).find((x) => x.id.endsWith('_pied')).id } });
}
// avancement : étapes du protocole (faites ou non, dans l'ordre), autres relevés, ensemencements (cuves qui ont reçu le pied)
function piedAvancement(db, R, prepId) {
  const pr = piedProtocole(db, prepId); const suivi = levainSuivi(db, prepId); const p = (R.preps || {})[prepId] || null;
  const etapes = (pr ? pr.etapes : []).map((id) => ({ id, label: piedEtapeLabel(id), op: suivi.find((o) => o.etape === id) || null }));
  const ens = (R.prepUse || []).filter((u) => u.prepId === prepId);
  const prochaine = etapes.find((e) => !e.op) || null;
  const statut = ens.length ? (p && p.remaining > 0.05 ? 'ensemence' : 'termine') : prochaine ? 'en_cours' : 'pret';
  return { protocole: pr, etapes, prochaine, ensemencements: ens.map((u) => ({ date: u.date, lotId: u.lotId, volL: num(u.volL) })), statut, faites: etapes.filter((e) => e.op).length, total: etapes.length, releves: suivi.filter((o) => !(pr && pr.etapes.includes(o.etape))) };
}
const PIED_STATUTS = { en_cours: ['warn', 'en préparation'], pret: ['ok', 'prêt à ensemencer'], ensemence: ['info', 'ensemencé (reste disponible)'], termine: ['', 'terminé'] };
// pieds de cuve de la base, plus récents d'abord ; organisme : 'fa' | 'fml' | '' (tous)
function piedsCuve(db, R, organisme) {
  return Object.values(R.preps || {}).filter((p) => piedEstType(p.ptype) && (!organisme || piedOrganismeDe(p.ptype) === organisme))
    .map((p) => ({ ...p, organisme: piedOrganismeDe(p.ptype), av: piedAvancement(db, R, p.id) })).sort((a, b) => String(b.date).localeCompare(String(a.date)));
}
