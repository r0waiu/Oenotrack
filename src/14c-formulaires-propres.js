/* ============ FORMULAIRES PROPRES PERSONNALISABLES (0.115.0-alpha.1, audit des opérations OP48, lot 7) ============
   Demande de l'exploitation du 14/12/2026 : « ⚙ Personnaliser ce formulaire » aussi sur la mise en flacons, le mutage, l'encuvage,
   l'écoulage et le pressurage des marcs, la cuve close et le suivi du levain. Choix validés : « comme les autres opérations » (champs
   affichés, repliés ou masqués, obligatoires, valeurs par défaut, champs personnalisés ; les champs indispensables jamais masquables),
   champ « Équipements utilisés » ajouté au froid et au chauffage, au tirage, au dégorgement et à la mise, « replié » par défaut, types
   d'origine par opération (16jn).
   Chaque formulaire propre a son « type de formulaire » (clé de CHAMPS_STD, jamais un type d'opération) : les réglages restent dans
   db.formulaires sous l'identifiant de l'opération du catalogue (mise_bouteille, mutage…), les valeurs des champs personnalisés dans
   op.champs comme toute opération. L'écoulage et le pressurage des marcs ouvrent un transfert quand aucune vendange n'est encuvée :
   le même réglage garde alors les champs des deux formulaires (formulaireSave(db, catId, s, type)). */
const FORMULAIRES_PROPRES = {
  mise_bouteille: 'mise', mutage: 'mutage', encuvage: 'encuvage', ecoulage: 'rouge_sortie', pressurage_marcs: 'rouge_sortie',
  prise_mousse_cuve: 'cuve_close', suivi_cuve_close: 'cuve_close_releve', arret_cuve_close: 'cuve_close_releve', alimentation: 'alimentation',
};
const FORM_PROPRES_TYPES = ['mise', 'mutage', 'encuvage', 'rouge_sortie', 'cuve_close', 'cuve_close_releve', 'alimentation'];
const formulaireTypePropre = (catId) => FORMULAIRES_PROPRES[catId] || '';
// champ « Équipements utilisés » replié par défaut (« Replié » tant que l'exploitation n'a pas choisi « Affiché »)
const CH_EQUIPS_R = ['equipementIds', 'Équipements utilisés', { bare: true, def: 'equips', replie: true }];
CHAMPS_STD.froid.push(CH_EQUIPS_R); CHAMPS_STD.tirage.push(CH_EQUIPS_R); CHAMPS_STD.degorgement.push(CH_EQUIPS_R);
// 0.196.0-alpha.1 : équipements d'un assemblage, d'un jaugeage et d'une expédition ; destination facultative d'une filtration ou d'un froid réglable dans l'éditeur
CHAMPS_STD.assemblage.push(CH_EQUIPS_R); CHAMPS_STD.jaugeage.push(CH_EQUIPS_R); CHAMPS_STD.sortie.push(CH_EQUIPS_R);
const CH_ENVOI = ['envoiDestId', 'Contenant de destination (facultatif)', { bare: true }]; ['filtration', 'froid'].forEach((t) => CHAMPS_STD[t].splice(CHAMPS_STD[t].findIndex((x) => x[0] === 'equipementIds'), 0, CH_ENVOI));
const CH_HEURE = ['heure', 'Heure', {}];
const CH_NOTES = ['notes', 'Notes', { def: 'texte' }];
CHAMPS_STD.mise = [CH_DATE, CH_HEURE, ['chantierId', 'Chantier de mise'], ['code', 'N° de lot', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], ['ddm', 'DDM'],
  ['sources', 'Vin mis en flacons (cuves)', { ess: true, bare: true }], ['formats', 'Cols mis par format', { ess: true, bare: true }], ['casse', 'Casse', { def: 'nombre' }],
  ['bouchage', 'Bouchage'], ['capsule', 'Capsule de surbouchage'], ['filtration', 'Filtration à la mise'], ['isobaro', 'Mise isobarométrique (cuve close)', { bare: true, noObl: true }],
  ['gaz', 'Inertage (gaz)', { bare: true }], ['controles', 'Contrôles en ligne', { bare: true }], ['fournitures', 'Fournitures de la mise', { bare: true }], CH_EQUIPS_R, CH_NOTES];
CHAMPS_STD.mutage = [CH_DATE, CH_HEURE, ['portionId', 'Cuve à muter', { ess: true }], ['produitId', 'Alcool de mutage (intrant)', { ess: true }], ['arrivageId', 'Lot fournisseur', { ess: true }],
  ['titre', 'Titre de l’alcool (% vol)', { def: 'nombre' }], ['tav', 'TAV acquis du vin (% vol)', { ess: true }], ['sucres', 'Sucres du vin (g/L)'], ['alcoolL', 'Calcul (TAV visé ou alcool ajouté)', { ess: true, bare: true }], CH_NOTES];
CHAMPS_STD.encuvage = [CH_DATE, CH_HEURE, ['contenantId', 'Cuve de vendange', { ess: true }], ['charges', 'Pesées mises en cuve', { ess: true, bare: true }], ['couleur', 'Couleur du vin', { ess: true }] /* 0.203.0-alpha.1 */, ['rendements', 'Rendement d’encuvage', { bare: true, noObl: true }],
  ['code', 'Code du lot de vendange', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], CH_NOTES];
CHAMPS_STD.rouge_sortie = [CH_DATE, CH_HEURE, ['portionId', 'Cuve de vendange', { ess: true }], ['volL', 'Volume mesuré (hL)', { ess: true }], ['destId', 'Cuve de destination', { ess: true }],
  ['code', 'Code du lot', { ess: true }], ['designation', 'Désignation', { def: 'texte' }], CH_NOTES];
CHAMPS_STD.cuve_close = [CH_DATE, CH_HEURE, ['portionId', 'Cuve close', { ess: true }], ['prepUses', 'Liqueur de tirage et levain versés', { ess: true, bare: true }], ['pointGL', 'Sucre ajouté (g/L)', { def: 'nombre' }],
  ['pressionVisee', 'Pression visée (bar)', { def: 'nombre' }], ['pression', 'Pression (bar)'], ['temp', 'Température (°C)'], ['densite', 'Densité'], CH_NOTES];
CHAMPS_STD.cuve_close_releve = [CH_DATE, CH_HEURE, ['portionId', 'Cuve close', { ess: true }], ['pression', 'Pression (bar)'], ['temp', 'Température (°C)'], ['densite', 'Densité'], CH_NOTES];
CHAMPS_STD.alimentation = [CH_DATE, CH_HEURE, ['etape', 'Étape', { ess: true }], ['prepId', 'Levain ou pied de cuve', { ess: true }], ['source', 'Vin ou moût ajouté', { bare: true }], ['liqueur', 'Liqueur ajoutée', { bare: true }],
  ['eauL', 'Eau déchlorée (hL)'], ['autreL', 'Autres ajouts (hL)'], ['lignes', 'Levures, activateur, phosphates…', { bare: true }],
  ['m.tempCible', 'Température visée (°C)'], ['m.tempReleve', 'Température relevée (°C)'], ['m.densite', 'Densité (mustimètre)'], ['m.populationMml', 'Population (millions/mL)'], ['m.viabilitePct', 'Viabilité (%)'],
  ['volMesureL', 'Volume mesuré (hL)'], ['aerations', 'Aérations du matin et du soir', { bare: true }], ['operateurs', 'Opérateur(s)', { bare: true }], CH_NOTES];
// champ vide d'un formulaire propre (clés qui ne sont pas une simple valeur de l'état du formulaire) ; undefined = règle générale
function champPropreVide(k, f) {
  if (/^m\./.test(k)) return vide(((f && f.m) || {})[k.slice(2)]);
  switch (k) {
    case 'bouchage': return !((f.bouchage || {}).type); case 'capsule': return !((f.bouchage || {}).capsule);
    case 'isobaro': return !((f.isobaro || {}).actif); case 'controles': return !(f.controles || []).some((c) => c && c.type);
    case 'fournitures': return !(f.fournitures || []).some((x) => x && x.produitId); case 'gaz': return !(f.gaz || []).length;
    case 'liqueur': return !(f.liqueurId && num(f.liqueurL) > 0); case 'aerations': return !((f.m || {}).aerationMatin || (f.m || {}).aerationSoir);
    case 'charges': return !Object.values(f.charges || {}).some((v) => num(v) > 0); case 'rendements': return false;
    case 'volL': return !(num(f.volL) > 0 || num(f.volHL) > 0);
    default: return undefined;
  }
}
// valeurs des champs d'un formulaire propre à garder avec l'opération : champs personnalisés (op.champs) et équipements utilisés
// s.champs = valeurs saisies (objet de l'état du formulaire) ; l'opération corrigée garde les valeurs d'anciens champs retirés depuis
function formPropreChamps(db, catId, type, s, old) {
  const cfg = formulaireDe(db, catId); if (!cfg.perso.length && !(old && Array.isArray(old.champs) && old.champs.length)) return null;
  return champsValeurs(cfg.perso, (s && s.champs && !Array.isArray(s.champs) ? s.champs : {}), formuleVarsStd(type, s || {}), old && old.champs);
}
// à poser sur la spécification d'une opération d'un formulaire propre (moteur : miseSave, mutageSave…) ; s.champs absent = rien à changer
function formPropreSpec(db, spec, catId, type, s, old) {
  if (s && s.champs !== undefined) { const ch = Array.isArray(s.champs) ? s.champs : formPropreChamps(db, catId, type, s, old); if (ch && ch.length) spec.champs = ch; }
  else if (old && Array.isArray(old.champs) && old.champs.length) spec.champs = old.champs;
  if (s && Array.isArray(s.equipementIds)) { const L = uniq(s.equipementIds.filter((x) => typeof x === 'string' && x)); if (L.length) spec.equipementIds = L; }
  else if (s && s.equipementIds === undefined && old && Array.isArray(old.equipementIds) && old.equipementIds.length) spec.equipementIds = old.equipementIds;
  return spec;
}
// contrôle des champs obligatoires et personnalisés avant l'enregistrement (null ou { msg, champ })
const formPropreErreur = (db, catId, type, s, old) => champsErreurDetail(db, catId, type, s || {}, { nouveau: !old });
