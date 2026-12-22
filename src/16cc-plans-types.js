/* ============ PLAN DE NETTOYAGE — PLANS TYPES SELON LE VIGNOBLE (0.69.0-alpha.1, choix validé « Selon le Vignoble ») ============
   « Rétablir l'origine » devient « Charger un plan type » : lignes communes (réception, pressoir, cuverie, transferts, fûts) + lignes
   propres à chaque type de vin produit (Paramètres › Vignoble : settings.profilViticole.types ; autres types proposés décochés).
   Valeurs génériques de bonnes pratiques d'hygiène, toujours « à vérifier » (aVerifier, modele, planType) ; ajout sans doublon (même
   identifiant, ou même libellé et même action déjà au plan) ou remplacement du plan. Locaux et matériel manquants ajoutés à la liste. */
const PLAN_TYPE_LOCAUX = [
  { id: 'egrappoir', label: 'Érafloir-égrappoir, fouloir et table de tri' }, { id: 'ligne_mise', label: 'Ligne de mise en flacons (tireuse, boucheuse)' },
  { id: 'remuage', label: 'Gyropalettes et pupitres de remuage' }, { id: 'materiel_mutage', label: 'Matériel de mutage (cuve et pompe doseuse d’alcool)' },
  { id: 'filtre', label: 'Filtres (plaques, cartouches, tangentiel)' }, { id: 'cuves_closes', label: 'Cuves closes (sous pression) et leurs vannes' },
];
const PT = (type, id, zone, libelle, cible, actionId, quand, o) => ({ ...PN(id, zone, libelle, cible, actionId, quand, o), aVerifier: true, planType: type });
// lignes propres à chaque type de vin (PROFIL_TYPES) ; les lignes de tirage et de dégorgement du modèle d'origine vont aux effervescents
const PLAN_NETTOYAGE_TYPES = () => ({
  blanc: [
    PT('blanc', 'pt_blanc_debourbage', 'cuverie', 'Cuves de débourbage', { type: 'contenants', formes: CUVES_TYPES }, 'nettoyage', [{ type: 'vidange', delai: 1 }], { produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], mode: 'Évacuer les bourbes, rincer, solution alcaline (boule de lavage), rincer jusqu’à pH neutre.', contact: '15 min', responsable: 'Opérateur de cuverie' }),
    PT('blanc', 'pt_blanc_mise', 'autre', 'Ligne de mise en flacons', { type: 'locaux', ids: ['ligne_mise'] }, 'desinfection', [{ type: 'texte', texte: 'Avant chaque mise ; rinçage à la fin de chaque journée de mise' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin : rinçage à l’eau chaude, désinfection, rinçage à l’eau stérile ou filtrée ; becs de tirage et boucheuse démontés et nettoyés.', contact: '20 min', responsable: 'Responsable de la mise' }),
    PT('blanc', 'pt_blanc_filtre', 'cuverie', 'Filtres', { type: 'locaux', ids: ['filtre'] }, 'nettoyage', [{ type: 'texte', texte: 'Après chaque filtration' }], { mode: 'Rincer à contre-courant, nettoyer selon la notice du fabricant ; stocker propre et sec (ou en solution conservatrice).', responsable: 'Opérateur de cuverie' }),
  ],
  rose: [
    PT('rose', 'pt_rose_maceration', 'cuverie', 'Cuves de macération courte (saignée)', { type: 'contenants', formes: CUVES_TYPES }, 'nettoyage', [{ type: 'vidange', delai: 1 }], { produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], mode: 'Retirer les parties solides, rincer, solution alcaline contre les dépôts de couleur, rincer jusqu’à pH neutre.', contact: '15 min', responsable: 'Opérateur de cuverie' }),
    PT('rose', 'pt_rose_mise', 'autre', 'Ligne de mise en flacons', { type: 'locaux', ids: ['ligne_mise'] }, 'desinfection', [{ type: 'texte', texte: 'Avant chaque mise ; rinçage à la fin de chaque journée de mise' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin : rinçage à l’eau chaude, désinfection, rinçage final ; becs et boucheuse démontés et nettoyés.', contact: '20 min', responsable: 'Responsable de la mise' }),
  ],
  rouge: [
    PT('rouge', 'pt_rouge_egrappoir', 'pressoir', 'Érafloir-égrappoir, fouloir et table de tri', { type: 'locaux', ids: ['egrappoir'] }, 'nettoyage', [{ type: 'vendangesSoir' }, { type: 'apresVendanges' }], { produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], mode: 'Jet d’eau pour retirer rafles et baies, solution alcaline, brosser, rincer ; graisser selon le constructeur.', contact: '10 min', responsable: 'Opérateur de réception' }),
    PT('rouge', 'pt_rouge_maceration', 'cuverie', 'Cuves de macération (après décuvage)', { type: 'contenants', formes: CUVES_TYPES }, 'detartrage', [{ type: 'vidange', delai: 1 }], { produits: [{ type: 'alcalin', conc: 3, concUnite: '%' }], mode: 'Décuvage complet du marc, rinçage haute pression, solution alcaline (tartre et matières colorantes), rinçage jusqu’à pH neutre ; ventiler avant d’entrer (CO₂).', contact: '20 min', responsable: 'Opérateur de cuverie', danger: 'chimique' }),
    PT('rouge', 'pt_rouge_pressoir_marc', 'pressoir', 'Pressoir à marc et convoyeur', { type: 'equipements', motCle: '^pressoir' }, 'nettoyage', [{ type: 'texte', texte: 'Après chaque pressurage des marcs' }], { mode: 'Évacuer le marc, rinçage haute pression (toiles, drains, convoyeur), eau de rinçage claire.', responsable: 'Opérateur de cuverie' }),
    PT('rouge', 'pt_rouge_mise', 'autre', 'Ligne de mise en flacons', { type: 'locaux', ids: ['ligne_mise'] }, 'desinfection', [{ type: 'texte', texte: 'Avant chaque mise ; rinçage à la fin de chaque journée de mise' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin : rinçage à l’eau chaude, désinfection, rinçage final ; becs et boucheuse démontés et nettoyés.', contact: '20 min', responsable: 'Responsable de la mise' }),
  ],
  effervescent: [
    PT('effervescent', 'pn_tirage', 'tirage', 'Chaîne de tirage', { type: 'locaux', ids: ['chaine_tirage'] }, 'desinfection', [{ type: 'texte', texte: 'Chaque semaine pendant le tirage ; rinçage du circuit à chaque changement de revendication' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Nettoyage puis désinfection du circuit (cuve de mixtion, tireuse, becs), rinçage final.', contact: '20 min', responsable: 'Responsable du tirage' }),
    PT('effervescent', 'pt_eff_remuage', 'tirage', 'Gyropalettes et pupitres de remuage', { type: 'locaux', ids: ['remuage'] }, 'nettoyage', [{ type: 'periodique', jours: 30 }], { mode: 'Dépoussiérer, laver les surfaces au contact des flacons, sécher.', controle: 'visuel', danger: 'physique', responsable: 'Opérateur de cave' }),
    PT('effervescent', 'pn_degorgement', 'degorgement', 'Chaîne de dégorgement', { type: 'locaux', ids: ['chaine_degorgement'] }, 'desinfection', [{ type: 'texte', texte: 'Rinçage en début de journée ; nettoyage et désinfection chaque semaine' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin et de la liqueur d’expédition : rinçage, désinfection, rinçage final ; bac de congélation des goulots nettoyé.', contact: '20 min', responsable: 'Responsable du dégorgement' }),
  ],
  ancestrale: [
    PT('ancestrale', 'pt_anc_filtre', 'cuverie', 'Filtres (arrêt de fermentation)', { type: 'locaux', ids: ['filtre'] }, 'desinfection', [{ type: 'texte', texte: 'Après chaque filtration' }], { produits: [{ type: 'desinfectant', conc: 0.2, concUnite: '%' }], mode: 'Rinçage à contre-courant, désinfection du circuit, rinçage ; stocker propre et sec.', contact: '15 min', responsable: 'Opérateur de cuverie' }),
    PT('ancestrale', 'pt_anc_mise', 'tirage', 'Ligne de mise en flacons (prise de mousse en flacons)', { type: 'locaux', ids: ['ligne_mise'] }, 'desinfection', [{ type: 'texte', texte: 'Avant chaque mise' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin : rinçage, désinfection, rinçage final ; capsuleuse ou agrafeuse nettoyée.', contact: '20 min', responsable: 'Responsable de la mise' }),
    PT('ancestrale', 'pn_degorgement', 'degorgement', 'Chaîne de dégorgement', { type: 'locaux', ids: ['chaine_degorgement'] }, 'desinfection', [{ type: 'texte', texte: 'Rinçage en début de journée ; nettoyage et désinfection chaque semaine' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Si le vin est dégorgé : circuit rincé, désinfecté, rincé.', contact: '20 min', responsable: 'Responsable du dégorgement' }),
  ],
  doux: [
    PT('doux', 'pt_doux_mutage', 'cuverie', 'Matériel de mutage (cuve et pompe doseuse d’alcool)', { type: 'locaux', ids: ['materiel_mutage'] }, 'rincage', [{ type: 'texte', texte: 'Après chaque mutage' }], { mode: 'Rinçage à l’eau du circuit d’alcool après chaque mutage ; local ventilé, aucune flamme (vapeurs inflammables).', controle: 'visuel', danger: 'chimique', responsable: 'Maître de chai' }),
    PT('doux', 'pt_doux_cuves', 'cuverie', 'Cuves de vins doux', { type: 'contenants', formes: CUVES_TYPES }, 'nettoyage', [{ type: 'vidange', delai: 1 }], { produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], mode: 'Rinçage à l’eau chaude (sucres résiduels), solution alcaline, rinçage jusqu’à pH neutre ; contrôle des levures et moisissures.', contact: '15 min', responsable: 'Opérateur de cuverie' }),
    PT('doux', 'pt_doux_mise', 'autre', 'Ligne de mise en flacons', { type: 'locaux', ids: ['ligne_mise'] }, 'desinfection', [{ type: 'texte', texte: 'Avant chaque mise' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin désinfecté et rincé (vins sucrés : risque de refermentation).', contact: '20 min', responsable: 'Responsable de la mise' }),
  ],
  cuve_close: [
    PT('cuve_close', 'pt_cc_cuves', 'cuverie', 'Cuves closes (sous pression) et leurs vannes', { type: 'locaux', ids: ['cuves_closes'] }, 'nettoyage', [{ type: 'vidange', delai: 1 }], { produits: [{ type: 'alcalin', conc: 2, concUnite: '%' }], mode: 'Décompression complète avant ouverture ; boule de lavage, solution alcaline, rinçage ; joints et soupapes vérifiés.', contact: '20 min', danger: 'physique', responsable: 'Opérateur de cuverie' }),
    PT('cuve_close', 'pt_cc_mise', 'tirage', 'Tireuse isobarométrique', { type: 'locaux', ids: ['ligne_mise'] }, 'desinfection', [{ type: 'texte', texte: 'Avant chaque mise' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin et de contre-pression : rinçage, désinfection, rinçage final.', contact: '20 min', responsable: 'Responsable de la mise' }),
  ],
});
const planNettoyageTypesVignoble = (db) => { const t = (((db && db.settings) || {}).profilViticole || {}).types; return (Array.isArray(t) ? t : []).filter((x) => PROFIL_TYPES.some((y) => y[0] === x)); };
const planTypeCle = (x) => `${String(x.libelle || '').trim().toLowerCase()}|${x.actionId || ''}|${canon((x.quand || []).map((q) => q && q.type))}`; // même libellé, même action, mêmes moments
// lignes proposées : [{ ligne, groupe: 'commun' | type | 'lieux' (0.162), deja (déjà au plan), coche (proposée cochée) }]
function planTypeLignes(db) {
  const types = planNettoyageTypesVignoble(db); const T = PLAN_NETTOYAGE_TYPES(); const P = planNettoyage(db);
  const deja = (x) => P.some((y) => y.id === x.id || planTypeCle(y) === planTypeCle(x));
  const commun = PLAN_NETTOYAGE_MODELE().filter((x) => x.id !== 'pn_tirage' && x.id !== 'pn_degorgement').map((x) => ({ ...x, aVerifier: true, planType: 'commun' }));
  const out = commun.map((l) => ({ ligne: l, groupe: 'commun', deja: deja(l), coche: !deja(l) }));
  const vus = new Set(commun.map((l) => l.id));
  PROFIL_TYPES.forEach(([t]) => (T[t] || []).forEach((l) => { if (vus.has(l.id)) return; vus.add(l.id); const d = deja(l); out.push({ ligne: l, groupe: t, deja: d, coche: !d && types.includes(t) }); }));
  // 0.162.0-alpha.1 : bureaux, sanitaires, cave et abords (16co) — jamais cochées d'office
  HYG_PLAN_LIEUX().forEach((l) => out.push({ ligne: l, groupe: 'lieux', deja: deja(l), coche: false }));
  return out;
}
// charge les lignes choisies (identifiants) : ajout sans doublon, ou remplacement du plan
function planTypeCharger(db, ids, remplacer, uid) {
  const L = planTypeLignes(db); const pris = L.filter((x) => (ids || []).includes(x.ligne.id)); if (!pris.length) return fail('Cochez au moins une ligne.');
  if (!Array.isArray(db.planNettoyage) || remplacer) db.planNettoyage = [];
  // 0.162.0-alpha.1 : local déjà saisi sous le même nom par l'exploitation repris (pas de doublon)
  const idLocal = (id) => { const d = HYG_LOCAUX_COURANTS.find((x) => x.id === id); const l = d && hygLocalCourant(db, d); return l ? l.id : id; };
  const le = new Date().toISOString(); let n = 0;
  pris.forEach(({ ligne }) => { if (db.planNettoyage.some((y) => y.id === ligne.id || planTypeCle(y) === planTypeCle(ligne))) return; db.planNettoyage.push({ ...clone(ligne), ...(ligne.planType === 'lieux' ? { cible: { ...ligne.cible, ids: uniq((ligne.cible.ids || []).map(idLocal)) } } : {}), chargePar: uid || '', chargeLe: le }); n += 1; });
  hygListesAssurer(db, { hygZones: pris.map(({ ligne }) => ligne.zone), hygTypes: pris.flatMap(({ ligne }) => (ligne.produits || []).map((p) => p.type)) }); // 0.162.0-alpha.1 : zones et natures connues des versions antérieures
  // locaux et matériel visés absents de la liste : ajoutés (jamais renommés)
  if (!db.lists) db.lists = {}; if (!Array.isArray(db.lists.locaux)) db.lists.locaux = [];
  const vises = uniq(pris.flatMap(({ ligne }) => (ligne.cible && ligne.cible.type === 'locaux' ? (ligne.cible.ids || []).map(idLocal) : []))); let nl = 0;
  vises.forEach((id) => { if (db.lists.locaux.some((x) => x.id === id)) return; const d = PLAN_TYPE_LOCAUX.find((x) => x.id === id) || HYG_LOCAUX_COURANTS.find((x) => x.id === id) || (LISTS_DEFAUT_LOCAUX().find((x) => x.id === id)); if (d) { db.lists.locaux.push({ ...d }); nl += 1; } });
  return okr({ n, locaux: nl });
}
const LISTS_DEFAUT_LOCAUX = () => (DEFAULT_LISTS().locaux || []);
