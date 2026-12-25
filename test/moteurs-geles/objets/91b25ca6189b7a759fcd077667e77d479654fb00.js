/* ============ PLANS D'HYGIÈNE (0.26.0-alpha.1) : plan de nettoyage et de désinfection (PND) et plan de maintenance du matériel ============
   Bonnes pratiques d’hygiène : pour chaque zone, ce qui se nettoie, quand, avec quoi, comment, comment on le vérifie et qui l'enregistre ; des règles
   en tirent les tâches à faire et les non-conformités (alertes), d'après les opérations réellement enregistrées.
   db.planNettoyage [{ id, zone, libelle, cible { type: 'contenants' | 'equipements' | 'locaux', formes [], ids [], motCle }, actionId,
     quand [{ type, delai, heures, jours, siVide, pendantVendanges, ops [], texte }], produits [{ type | produitId, conc, concUnite }],
     mode, contact, controle, attendu, enregistrement, enregistrer (alertes si la trace manque), responsable, danger, dangers (0.83.0-alpha.1 : plusieurs, le premier = danger), actif, modele }]
   db.planMaintenance [{ id, libelle, equipementIds [], motCle, annee, type: 'preventive' | 'reglementaire' | type ajouté, frequence { n, unite },
     avantVendanges, interventions, enregistrement, intervenant, derniere (date connue avant Œnotrack), actif, modele }]
   db.maintenance [{ id, date, entreeId, equipementId, libelle, type: 'preventive' | 'curative' | 'reglementaire' | type ajouté, statut: 'faite' | 'ouverte',
     probleme, interventions, intervenant, resultat: 'conforme' | 'a_suivre' | 'hors_service', notes, operateurs }]
   db.hygieneAcquits [{ id (clé de la tâche), date, par, motif }] : non-conformités vues et justifiées, plus signalées.
   settings.planHygieneDepuis : mise en place du plan (seuls les événements suivants sont contrôlés) ; settings.planHygieneActif.
   Journal d'hygiène : entrée + controle { type, resultat, valeur }, changementRevendication { de, vers }, planId ; cible « local »
   (lists.locaux : sols, caisses, matériel de transfert…). Les versions précédentes gardent ces champs et ces collections. */
const HYG_ZONES = [['pressoir', 'Pressoir et réception'], ['cuverie', 'Cuverie'], ['tirage', 'Tirage'], ['degorgement', 'Dégorgement'], ['cave', 'Cave et galeries'] /* 0.162.0-alpha.1 */, ['habillage', 'Habillage et conditionnement'], ['stockage', 'Stockage et expéditions'], ['locaux', 'Locaux sociaux et bureaux'], ['sanitaires', 'Sanitaires et vestiaires'], ['exterieurs', 'Extérieurs, quai et abords'] /* 0.162.0-alpha.1 */, ['dechets', 'Déchets'], ['autre', 'Autres zones']]; // 0.81.0-alpha.1 : habillage, stockage, locaux, déchets (audit de l'IA, N17)
const HYG_DANGERS = [['biologique', 'Biologique (levures, bactéries, moisissures)'], ['chimique', 'Chimique (résidus de produits)'], ['physique', 'Physique (tartre, corps étrangers)'], ['certification', 'Revendication (bio, biodynamie)']];
const HYG_CONTROLES = [['visuel', 'Visuel'], ['ph', 'Papier pH'], ['peroxyde', 'Papier peroxyde'], ['apa', 'Languette acide peracétique (APA)'], ['olfactif', 'Olfactif'], ['aucun', 'Aucun']]; // 0.81.0-alpha.1 : APA, olfactif (N11)
const HYG_CONTROLE_ATTENDU = { ph: 'pH 7', peroxyde: '0 (aucun résidu)', apa: '0 (languette blanche)' };
const HYG_QUAND = [
  ['vidange', 'Après chaque vidange'], ['avantRemplissage', 'Avant chaque remplissage (dernier passage de plus de 24 h)'], ['changementRevendication', 'Changement de revendication (vers une revendication supérieure)'],
  ['apresOp', 'Après chaque marc ou opération'], ['periodique', 'Périodique (tous les … jours)'], ['vendangesSoir', 'Chaque soir en période de vendanges'],
  ['avantVendanges', 'Avant les vendanges'], ['apresVendanges', 'Après les vendanges'], ['avantAssemblages', 'Avant les assemblages'], ['apresAssemblages', 'Après les assemblages'], ['apresTirage', 'Après le tirage'],
  ['texte', 'Autre moment (consigne, sans alerte)'],
];
// une action plus complète vaut la plus simple : un nettoyage vaut un rinçage, la vapeur vaut une désinfection…
const HYG_SATISFAIT = { rincage: ['rincage', 'nettoyage', 'desinfection', 'detartrage', 'vapeur'], nettoyage: ['nettoyage', 'detartrage'], desinfection: ['desinfection', 'vapeur'], detartrage: ['detartrage'], vapeur: ['vapeur'], soufrage: ['soufrage'] };
const hygSatisfait = (requis, fait) => !!requis && (requis === fait || (HYG_SATISFAIT[requis] || []).includes(fait));
const MAINT_TYPES = [['preventive', 'Préventive'], ['curative', 'Curative'], ['reglementaire', 'Réglementaire']];
const MAINT_UNITES = [['jour', 'jour(s)'], ['semaine', 'semaine(s)'], ['mois', 'mois'], ['an', 'an(s)']];
const MAINT_RESULTATS = [['conforme', 'En service, conforme'], ['a_suivre', 'À suivre'], ['hors_service', 'Hors service']];
const hygLibQuand = (q) => { if (q && q.type === 'texte') return q.texte || 'Autre moment'; if (!q || q.type !== 'periodique') return hygLib(HYG_QUAND, q && q.type); const n = q.jours || 7; return q.pendantVendanges && q.siVide ? `Tous les ${n} jours, pendant les vendanges, contenant vide` : q.pendantVendanges ? `Tous les ${n} jours, pendant les vendanges` : q.siVide ? `Tous les ${n} jours, contenant vide` : `Tous les ${n} jours`; };

/* ---------- modèles d'origine (génériques, bonnes pratiques d’hygiène ; à adapter à chaque exploitation) ---------- */
const CUVES_TYPES = ['cuve', 'foudre', 'jarre', 'amphore', 'oeuf', 'bombonne'];
// 0.77.0-alpha.1 : moments du modèle en fréquences structurées (16cd), avec leur équivalent pour les versions antérieures
const PN = (id, zone, libelle, cible, actionId, quand, o) => ({ id, zone, libelle, cible, actionId, ...hygFrequencesEcrire({}, quand.flatMap(hygFreqDepuisQuand)), produits: [], mode: '', contact: '', controle: 'visuel', attendu: '', enregistrement: '', enregistrer: true, responsable: '', danger: 'biologique', actif: true, modele: true, ...(o || {}) });
const PLAN_NETTOYAGE_MODELE = () => [
  PN('pn_pressoir_rincage', 'pressoir', 'Pressoirs : intérieur', { type: 'equipements', motCle: '^pressoir' }, 'rincage', [{ type: 'apresOp', ops: ['pressurage'] }], { mode: 'Rinçage au jet d’eau potable : parois, toiles et zones de contact avec le marc ; évacuer les eaux de rinçage.', enregistrer: false, responsable: 'Opérateur du pressoir' }),
  PN('pn_pressoir_nettoyage', 'pressoir', 'Pressoirs : intérieur', { type: 'equipements', motCle: '^pressoir' }, 'nettoyage', [{ type: 'avantVendanges' }, { type: 'changementRevendication' }], { mode: 'Rinçage manuel au jet (parois, vis, drains), puis programme de lavage du pressoir ; l’eau évacuée doit être claire. En cas de changement de revendication, cochez-le dans l’entrée du journal.', responsable: 'Opérateur du pressoir', danger: 'certification' }),
  PN('pn_pressoir_fin', 'pressoir', 'Pressoirs : intérieur', { type: 'equipements', motCle: '^pressoir' }, 'nettoyage', [{ type: 'apresVendanges' }], { produits: [{ type: 'alcalin', conc: 3.5, concUnite: '%' }], mode: 'Démonter et nettoyer les drains ; solution alcaline dans le pressoir en rotation, puis rinçages automatique et manuel.', contact: '30 min', controle: 'ph', attendu: 'pH 7', responsable: 'Opérateur du pressoir', danger: 'chimique' }),
  PN('pn_pressoir_desinfection', 'pressoir', 'Pressoirs, maies, goulottes et trémies', { type: 'equipements', motCle: '^pressoir' }, 'desinfection', [{ type: 'vendangesSoir' }], { produits: [{ type: 'desinfectant', conc: 0.2, concUnite: '%' }], mode: 'Nettoyeur haute pression, rinçage, puis pulvérisation de la solution désinfectante ; laisser agir, rincer à l’eau claire.', contact: '15 à 20 min', controle: 'peroxyde', attendu: '0 (aucun résidu)', responsable: 'Opérateur du pressoir' }),
  PN('pn_sol_pressoir', 'pressoir', 'Sol et murs du pressoir', { type: 'locaux', ids: ['sol_pressoir'] }, 'nettoyage', [{ type: 'avantVendanges' }, { type: 'apresVendanges' }], { produits: [{ type: 'alcalin', conc: 10, concUnite: '%' }], mode: 'Haute pression sur sols, murs et trémies ; solution alcaline, frotter, rincer et passer la raclette.', contact: '15 à 20 min', controle: 'ph', attendu: 'pH 7', responsable: 'Opérateur du pressoir', danger: 'chimique' }),
  PN('pn_caisses_rincage', 'pressoir', 'Caisses à vendanges', { type: 'locaux', ids: ['caisses'] }, 'rincage', [{ type: 'apresMarc' }], { mode: 'Laveuse de caisses ou jet d’eau : aucune caisse remise en service sans rinçage.', enregistrer: false, responsable: 'Opérateur des caisses' }),
  PN('pn_caisses_nettoyage', 'pressoir', 'Caisses à vendanges', { type: 'locaux', ids: ['caisses'] }, 'nettoyage', [{ type: 'periodique', jours: 7, pendantVendanges: true }, { type: 'apresVendanges' }], { produits: [{ type: 'alcalin', conc: 10, concUnite: '%' }], mode: 'Nettoyage chimique dans la laveuse, rinçage final au jet ; contrôler le rinçage sur quelques caisses.', controle: 'ph', attendu: 'pH 7', responsable: 'Opérateur des caisses', danger: 'chimique' }),
  PN('pn_cuves_rincage', 'cuverie', 'Intérieur des cuves vides', { type: 'contenants', formes: CUVES_TYPES }, 'rincage', [{ type: 'vidange', delai: 1 }, { type: 'avantRemplissage', heures: 24 }], { mode: 'Rincer abondamment à l’eau (chaude en cas de tartre) ; vérifier la propreté avant de remplir.', responsable: 'Opérateur de cuverie' }),
  PN('pn_cuves_revendication', 'cuverie', 'Cuves : changement de revendication', { type: 'contenants', formes: CUVES_TYPES }, 'rincage', [{ type: 'changementRevendication' }], { mode: 'Avant de recevoir un vin d’une revendication supérieure (Conventionnel → Bio, Bio → Demeter / biodynamie : Biodyvin…) : rinçage complet, enregistré avec la mention « changement de revendication ».', responsable: 'Opérateur de cuverie', danger: 'certification' }),
  PN('pn_cuves_detartrage', 'cuverie', 'Intérieur des cuves vides', { type: 'contenants', formes: CUVES_TYPES }, 'detartrage', [{ type: 'avantVendanges' }, { type: 'avantAssemblages' }, { type: 'apresTirage' }], { produits: [{ type: 'alcalin', conc: 10, concUnite: '%' }], mode: 'Solution alcaline en circulation (pompe et boule de lavage) ; brosser vannes, dégustateurs et jauges ; rincer abondamment.', contact: '15 à 20 min', controle: 'ph', attendu: 'pH 7', responsable: 'Opérateur de cuverie', danger: 'physique' }),
  PN('pn_transfert_rincage', 'cuverie', 'Matériel de transfert (pompes, tuyaux, raccords)', { type: 'locaux', ids: ['materiel_transfert'] }, 'rincage', [{ type: 'apresTransfert', delai: 1 }, { type: 'changementRevendication' }, { type: 'changementQualite' }], { mode: 'Faire circuler de l’eau propre jusqu’à disparition de la mousse ; rincer raccords et vannes au jet.', enregistrer: false, responsable: 'Opérateur de cuverie' }),
  PN('pn_transfert_desinfection', 'cuverie', 'Matériel de transfert (pompes, tuyaux, raccords)', { type: 'locaux', ids: ['materiel_transfert'] }, 'desinfection', [{ type: 'periodique', jours: 7 }, { type: 'vendangesSoir' }], { produits: [{ type: 'desinfectant', conc: 0.2, concUnite: '%' }], mode: 'Boucle de circulation (pompes, tuyaux, raccords) avec la solution désinfectante et une balle de nettoyage, puis rinçage abondant.', contact: '10 à 15 min', controle: 'peroxyde', attendu: '0 (aucun résidu)', responsable: 'Opérateur de cuverie' }),
  PN('pn_transfert_nettoyage', 'cuverie', 'Matériel de transfert (pompes, tuyaux, raccords)', { type: 'locaux', ids: ['materiel_transfert'] }, 'nettoyage', [{ type: 'avantVendanges' }, { type: 'apresTirage' }], { produits: [{ type: 'alcalin', conc: 10, concUnite: '%' }], mode: 'Solution alcaline en circulation, brosser les raccords ; rincer jusqu’à pH neutre ; nettoyer aussi l’extérieur des tuyaux.', contact: '10 à 15 min', controle: 'ph', attendu: 'pH 7', responsable: 'Opérateur de cuverie', danger: 'chimique' }),
  PN('pn_sol_cuverie', 'cuverie', 'Sol de la cuverie', { type: 'locaux', ids: ['sol_cuverie'] }, 'nettoyage', [{ type: 'periodique', jours: 7 }], { produits: [{ type: 'alcalin', conc: 5, concUnite: '%' }], mode: 'Pulvériser la solution, laisser agir, frotter au balai-brosse (joints, grilles de caniveaux), rincer.', contact: '15 à 20 min', controle: 'ph', attendu: 'pH 7', responsable: 'Opérateur de cuverie', danger: 'chimique' }),
  PN('pn_sol_desinfection', 'cuverie', 'Sol de la cuverie', { type: 'locaux', ids: ['sol_cuverie'] }, 'desinfection', [{ type: 'vendangesSoir' }], { produits: [{ type: 'desinfectant', conc: 0.2, concUnite: '%' }], mode: 'Pulvériser la solution désinfectante sur tout le sol, laisser agir, rincer.', contact: '15 à 20 min', controle: 'peroxyde', attendu: '0 (aucun résidu)', responsable: 'Opérateur de cuverie' }),
  PN('pn_futs_rincage', 'cuverie', 'Fûts', { type: 'contenants', formes: ['fut'] }, 'rincage', [{ type: 'vidange', delai: 1 }], { mode: 'Canne de lavage à l’eau froide (environ 5 min), égoutter fût retourné.', responsable: 'Opérateur de cuverie' }),
  PN('pn_futs_vapeur', 'cuverie', 'Fûts', { type: 'contenants', formes: ['fut'] }, 'vapeur', [{ type: 'apresAssemblages' }], { mode: 'Après rinçage, vapeur dans le fût (environ 20 min), rincer de nouveau, égoutter.', contact: '20 min', responsable: 'Opérateur de cuverie', danger: 'physique' }),
  PN('pn_futs_mechage', 'cuverie', 'Fûts vides en stock', { type: 'contenants', formes: ['fut'] }, 'soufrage', [{ type: 'periodique', jours: 45, siVide: true }], { mode: 'Méchage sur fût propre et sec (environ 10 g de mèche par fût), bonde fermée ; renouveler pendant le stockage.', controle: 'aucun', responsable: 'Opérateur de cuverie' }),
  PN('pn_citerne', 'cuverie', 'Citerne de transport', { type: 'contenants', formes: ['citerne'] }, 'rincage', [{ type: 'vidange', delai: 0 }, { type: 'changementRevendication' }], { mode: 'Rinçage à l’eau après déchargement ; vérifier les compartiments avant chargement. Moût ou vin Bio / Demeter (biodynamie : Biodyvin…) : attestation de nettoyage.', responsable: 'Conducteur de la citerne', danger: 'certification' }),
  PN('pn_tirage', 'tirage', 'Chaîne de tirage', { type: 'locaux', ids: ['chaine_tirage'] }, 'desinfection', [{ type: 'finSemaine', precision: 'pendant le tirage' }, { type: 'changementRevendication', precision: 'rinçage du circuit' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Nettoyage puis désinfection de la chaîne et du circuit du vin ; rinçage, contrôle des résidus.', controle: 'peroxyde', attendu: '0 (aucun résidu)', enregistrer: false, responsable: 'Prestataire de tirage' }),
  PN('pn_degorgement', 'degorgement', 'Chaîne de dégorgement', { type: 'locaux', ids: ['chaine_degorgement'] }, 'desinfection', [{ type: 'finSemaine', precision: 'pendant le dégorgement ; rinçage en début de journée' }], { produits: [{ type: 'desinfectant', conc: 0.5, concUnite: '%' }], mode: 'Circuit du vin : solution de nettoyage puis de désinfection en circulation ; rinçage, contrôle des résidus.', controle: 'peroxyde', attendu: '0 (aucun résidu)', enregistrer: false, responsable: 'Prestataire de dégorgement' }),
];
const PM = (id, libelle, motCle, type, n, unite, interventions, o) => ({ id, libelle, equipementIds: [], motCle, annee: '', type, frequence: { n, unite }, avantVendanges: false, interventions, enregistrement: '', intervenant: 'Interne', derniere: '', actif: true, modele: true, ...(o || {}) });
const PLAN_MAINTENANCE_MODELE = () => [
  PM('pm_pressoirs', 'Pressoirs', '^pressoir', 'preventive', 1, 'an', 'Révision avant vendanges : membrane, toiles, joints, programmes et sécurités ; essai de fonctionnement.', { avantVendanges: true, intervenant: 'Constructeur ou interne' }),
  PM('pm_pompes', 'Pompes à vin', 'pompe', 'preventive', 1, 'an', 'Rotor ou pistons, joints et garnitures ; essai de fonctionnement.'),
  PM('pm_tuyaux', 'Tuyaux et raccords vinicoles', '', 'preventive', 1, 'an', 'Recherche de fuites, état intérieur (fissures, dépôts) ; remplacer ce qui est abîmé.'),
  PM('pm_agitateurs', 'Agitateurs', 'agitat', 'preventive', 1, 'an', 'Essai de fonctionnement, étanchéité.'),
  PM('pm_froid', 'Groupe froid et thermorégulation', 'froid', 'reglementaire', 1, 'an', 'Entretien et contrôle d’étanchéité du circuit frigorifique (obligatoire selon la charge en fluide).', { intervenant: 'Frigoriste' }),
  PM('pm_filtres', 'Filtres', 'filtre', 'preventive', 1, 'an', 'Joints, plaques, membranes et manomètres selon le constructeur.'),
  PM('pm_co2', 'Détection et extraction du CO₂', 'co2', 'preventive', 1, 'an', 'Essai des détecteurs et de l’extracteur (sécurité du personnel en cuverie).', { intervenant: 'Prestataire' }),
  PM('pm_bascule', 'Bascule et balances', 'bascule|balance', 'reglementaire', 1, 'an', 'Vérification périodique par un organisme agréé (vignette verte).', { avantVendanges: true, intervenant: 'Organisme agréé' }),
  PM('pm_instruments', 'Instruments de mesure (thermomètres, réfractomètre, densimètres, pH-mètre)', '', 'preventive', 1, 'an', 'Vérification ou étalonnage avant les vendanges.', { avantVendanges: true }),
  PM('pm_extincteurs', 'Extincteurs', '', 'reglementaire', 1, 'an', 'Vérification annuelle par un organisme agréé (registre de sécurité).', { intervenant: 'Organisme agréé' }),
  PM('pm_levage', 'Chariots élévateurs et équipements de levage', '', 'reglementaire', 6, 'mois', 'Vérification générale périodique.', { intervenant: 'Organisme agréé' }),
  PM('pm_remueurs', 'Gyropalettes et remueurs', 'remu|gyro', 'preventive', 1, 'an', 'Vérifications et maintenance courante.'),
  PM('pm_tirage', 'Tireuse et ligne de dégorgement', 'tireuse|degorg', 'preventive', 1, 'an', 'Maintenance avant la campagne de tirage ou de dégorgement (souvent par le prestataire).', { intervenant: 'Prestataire' }),
  PM('pm_nettoyage', 'Nettoyeur haute pression et laveuse de caisses', '', 'preventive', 1, 'an', 'Entretien courant (buses, joints, filtres) ; essai avant vendanges.', { avantVendanges: true }),
];

/* ---------- plan en vigueur ---------- */
const planNettoyage = (db) => (db && Array.isArray(db.planNettoyage) ? db.planNettoyage : []);
const planMaintenance = (db) => (db && Array.isArray(db.planMaintenance) ? db.planMaintenance : []);
const planHygieneActif = (db) => !(db && db.settings && db.settings.planHygieneActif === false);
// le rejeu complet (getR) relève les vidanges et remplissages seulement si les plans servent (module Hygiène actif, plans actifs)
const hygEvenementsUtiles = (db) => planHygieneActif(db) && (typeof moduleActif !== 'function' || moduleActif(db, 'hygiene'));
const planDepuis = (db, today) => { const d = db && db.settings && db.settings.planHygieneDepuis; return isoOK(d) ? d : today || todayISO(); };
const nomContenant = (db, id) => (((db && db.contenants) || []).find((c) => c.id === id) || {}).nom || '—';
const locauxDe = (db) => (db && db.lists && Array.isArray(db.lists.locaux) ? db.lists.locaux : []);
const localNom = (db, id) => (locauxDe(db).find((x) => x.id === id) || {}).label || id || '';
const hygCibleNom = (db, type, id) => (type === 'contenant' ? nomContenant(db, id) : type === 'local' ? localNom(db, id) : lbl(db, 'equipements', id));
// 0.91.0-alpha.1 (audit M-M13) : un seul prédicat — un matériel réformé ou masqué, un local masqué ne sont plus des cibles
// (ni tâche, ni non-conformité, ni proposition) ; « à l'arrêt » reste une cible (arrêt passager : le nettoyage continue)
const equipActif = (e) => !!(e && e.id && !e.masque && e.etat !== 'reforme');
const localActif = (l) => !!(l && l.id && !l.masque);
// matériel et locaux à proposer dans un formulaire : ceux en service, plus ceux déjà choisis (garder = ids), marqués
const equipHorsService = (e) => (e && e.etat === 'reforme' ? 'réformé' : e && e.masque ? 'masqué' : '');
const equipLibelle = (e) => (equipHorsService(e) ? `${e.label} (${equipHorsService(e)})` : (e && e.label) || '');
const equipementsProposes = (db, garder) => { const G = Array.isArray(garder) ? garder : garder ? [garder] : []; return ((db && db.lists && db.lists.equipements) || []).filter((e) => e && e.id && (equipActif(e) || G.includes(e.id))); };
const locauxProposes = (db, garder) => { const G = Array.isArray(garder) ? garder : garder ? [garder] : []; return locauxDe(db).filter((l) => l && l.id && ((localActif(l) && !elemSepare(db, l)) || G.includes(l.id))); }; // 0.164.0-alpha.1 : un élément suivi par endroit laisse la place à ses sous-éléments
// cibles concrètes d'une ligne du plan : contenants (par type ou choisis), équipements (choisis ou d'après un mot du nom), locaux
// o.tous : toutes les cibles désignées, même hors service (historique, rattachement des interventions)
function hygCibles(db, cible, o) {
  const tous = !!(o && o.tous);
  const c = cible || {}; const ids = Array.isArray(c.ids) ? c.ids.filter(Boolean) : [];
  if (c.type === 'contenants') { const F = Array.isArray(c.formes) ? c.formes : []; return (db.contenants || []).filter((x) => x.statut !== 'archive' && (ids.length ? ids.includes(x.id) : !F.length || F.includes(x.type))).map((x) => ({ type: 'contenant', id: x.id, nom: x.nom })); }
  if (c.type === 'equipements') { let re = null; try { re = c.motCle ? new RegExp(plier(c.motCle)) : null; } catch (e) { re = null; } return ((db.lists && db.lists.equipements) || []).filter((x) => x && (tous || equipActif(x)) && (ids.length ? ids.includes(x.id) : re ? re.test(plier(x.label || '')) : false)).map((x) => ({ type: 'equipement', id: x.id, nom: x.label })); }
  if (c.type === 'locaux') return elemCibles(db, locauxDe(db).filter((x) => x && (tous || localActif(x))), ids, tous).map((x) => ({ type: 'local', id: x.id, nom: x.label }));
  return [];
}
const hygCibleTexte = (db, cible) => { const L = hygCibles(db, cible); if (L.length) return L.map((x) => x.nom).join(', '); const T = hygCibles(db, cible, { tous: true }); return T.length ? `aucune cible en service (${T.map((x) => x.nom).join(', ')} : réformé ou masqué)` : 'aucune cible trouvée'; };

/* ---------- ce qui s'est passé : événements des contenants, usages du matériel, jours de vendange ---------- */
const _hygEv = new WeakMap();
function hygEvenements(db) {
  if (_hygEv.has(db)) return _hygEv.get(db);
  const R0 = getR(db); const R = R0.evts ? R0 : replay(db, null, { evenements: true }); const ev = { R, evts: R.evts || [], usages: hygUsagesQualite(db, R, hygUsagesMateriel(db, R)), jours: hygJoursVendange(db) }; // 0.77.0-alpha.1 : qualité des usages (changement de qualité)
  _hygEv.set(db, ev); return ev;
}
// usages du matériel : pressoir des marcs, équipements nommés dans les opérations ; revendication de ce qui y est passé
function hygUsagesMateriel(db, R) {
  const U = {}; const add = (eid, op, qs) => { if (!eid) return; (U[eid] = U[eid] || []).push({ date: op.date, opId: op.id, type: op.type, cat: hygOpCat(op), qualifs: uniq(qs.filter(Boolean)) }); };
  [...(db.ops || [])].sort(byDate).forEach((op) => {
    if (op.type === 'pressurage') add(op.equipementId, op, [(op.parentSpec || {}).qualifId || minQualif((op.charges || []).map((c) => ((db.ops || []).find((a) => a.id === c.apportId) || {}).qualifId).filter(Boolean))]);
    opEquipIds(op).filter((eid) => !(op.type === 'pressurage' && eid === op.equipementId)).forEach((eid) => add(eid, op, (R.opsByLot ? Object.keys(R.opsByLot).filter((l) => R.opsByLot[l].includes(op.id)).map((l) => (R.lots[l] || {}).qualif) : [])));
  });
  return U;
}
// jours de vendange : jours où l'on a pesé ou pressé
const hygJoursVendange = (db) => uniq((db.ops || []).filter((o) => (o.type === 'apport' && !estVenteRaisins(o)) || o.type === 'pressurage').map((o) => o.date).filter(isoOK)).sort();
// entrées du journal d'hygiène par cible (triées par date)
function hygIndex(db) { const I = {}; hygAPlat(db.hygiene).forEach((h) => { if (!h || !isoOK(h.date)) return; (I[`${h.cibleType}:${h.cibleId}`] = I[`${h.cibleType}:${h.cibleId}`] || []).push(h); }); Object.values(I).forEach((L) => L.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))); return I; }
const hygFait = (I, cle, actionId, d1, d2) => (I[cle] || []).find((h) => hygSatisfait(actionId, h.actionId) && (!d1 || h.date >= d1) && (!d2 || h.date <= d2)) || null;
const hygDernier = (I, cle, actionId) => { const L = (I[cle] || []).filter((h) => hygSatisfait(actionId, h.actionId)); return L.length ? L[L.length - 1] : null; };
const rangMin = (qs) => { const r = (qs || []).map((q) => rang(q)).filter((x) => x > 0); return r.length ? Math.min(...r) : 0; };
// nom de l'action tel qu'il est dans la liste (« Rinçage ») : les messages le placent là où la majuscule va de soi, ce qui permet de
// les traduire (motifs) sans élision « de / d’ » ni accord
const actionNom = (db, id) => lbl(db, 'actionsHygiene', id) || '';

/* ---------- tâches et alertes du plan de nettoyage ---------- */
// → [{ cle, origine: 'nettoyage', etat: 'retard' | 'afaire' | 'nonconforme', entreeId, cible { type, id }, actionId, date, echeance, msg, opId, revendication { de, vers } }]
function hygTaches(db, today, E) {
  const t = today || todayISO(); if (!planHygieneActif(db)) return [];
  const depuis = planDepuis(db, t); const ev = E || hygEvenements(db); const I = hygIndex(db); const out = [];
  const vides = (cid) => (ev.R.contVol[cid] || 0) <= 0.5;
  const jours = ev.jours.filter((d) => d >= depuis && d <= t); const annee = yearOf(t);
  const anneeJ = ev.jours.filter((d) => yearOf(d) === annee); const premierJ = anneeJ[0] || ''; const dernierJ = anneeJ[anneeJ.length - 1] || '';
  const camp = (typeof campOf === 'function' ? campOf(db, t) : null) || null;
  // 0.58.0-alpha.2 (audit, lot F) : opérations de la campagne triées une fois par type (plus à chaque cible), événements indexés par contenant
  const opsCampC = {}; const opsCamp = (type) => opsCampC[type] || (opsCampC[type] = (db.ops || []).filter((o) => o.type === type && (!camp || (o.date >= camp.debut && o.date <= camp.fin)) && o.date <= t).sort(byDate));
  const evParCont = new Map(); for (const x of ev.evts) { if (!x) continue; const L = evParCont.get(x.contenantId); if (L) L.push(x); else evParCont.set(x.contenantId, [x]); }
  const evDe = (cid) => evParCont.get(cid) || [];
  const push = (e, x) => out.push({ origine: 'nettoyage', entreeId: e.id, actionId: e.actionId, libelle: e.libelle, ...x });
  // 0.78.0-alpha.2 (audit F05) : contenant vide à une date (événements rejoués : dernière vidange ou dernier remplissage avant cette date)
  const videA = (cid, d) => { if (!d || d >= t) return vides(cid); const V = evDe(cid).filter((x) => x.type === 'vidange' || x.type === 'remplissage'); let r = null; for (const x of V) { if (x.date <= d) r = x.type === 'vidange'; } if (r !== null) return r; const n = V.find((x) => x.date > d); return n ? n.type === 'remplissage' : vides(cid); };
  // 0.78.0-alpha.2 : opérations qui touchent chaque contenant (index calculé une fois), transferts successifs (locaux et matériel)
  let opsCont = null; const opsDeCont = (cid) => { if (!opsCont) { opsCont = new Map(); [...(db.ops || [])].filter((o) => o && isoOK(o.date)).sort(byDate).forEach((o) => hygOpConts(o, ev.R).forEach((id) => { const L = opsCont.get(id); if (L) L.push(o); else opsCont.set(id, [o]); })); } return opsCont.get(cid) || []; };
  let trf = null; const lotsOp = () => { const M = {}; Object.keys(ev.R.opsByLot || {}).forEach((l) => (ev.R.opsByLot[l] || []).forEach((id) => { (M[id] = M[id] || []).push(l); })); return M; };
  const transferts = () => { if (!trf) { const M = lotsOp(); trf = [...(db.ops || [])].filter((o) => o && isoOK(o.date) && o.date <= t && (HYG_TRANSFERTS.includes(o.type) || HYG_TRANSFERTS.includes(hygOpCat(o))) && !o.cuveAuto && !estRepliCuve(o)).sort(byDate).map((o) => { const lots = M[o.id] || []; return { opId: o.id, date: o.date, lots, qualifs: uniq(lots.map((l) => (ev.R.lots[l] || {}).qualif).filter(Boolean)) }; }); } return trf; };
  const qOp = new Map(); const qualiteOp = (u) => { if (!qOp.has(u.opId)) qOp.set(u.opId, hygQualiteLots(db, ev.R, u.lots)); return qOp.get(u.opId); };
  // 0.80.0-alpha.1 : lots de chaque opération (allergènes, couleur des utilisations du matériel) ; périodes de fermeture
  let lotsM = null; const lotsDeOp = (id) => { if (!lotsM) lotsM = lotsOp(); return lotsM[id] || []; };
  const Fer = typeof hygFermetures === 'function' ? hygFermetures(db) : [];
  const ctxF = { db, t, depuis, ev, I, vides, videA, jours, push, opsCamp, evDe, opsDeCont, transferts, qualiteOp, lotsDeOp };
  for (const e of planNettoyage(db)) {
    if (!e || e.actif === false || e.enregistrer === false || !e.actionId) continue;
    const C = hygCibles(db, e.cible); const act = actionNom(db, e.actionId);
    // 0.77.0-alpha.1 : fréquences structurées ; celles qui valent un moment d'avant gardent son calcul, les autres ont le leur (16cd)
    // 0.78.0-alpha.1 : une règle de l'exploitation se calcule déclencheur par déclencheur, avec ses conditions et ses délais (16ce)
    // 0.79.0-alpha.1 (audit F09, F14) : typologie portée par chaque tâche (calendrier, simulation) ; délais propres de la ligne (e.delais)
    // appliqués aux fréquences prêtes — une règle de l'exploitation garde les siens
    const Dl = hygLigneDelais(e);
    for (const { f, r, f0 } of hygFrequences(e).flatMap((f0) => hygFreqsCalcul(db, f0).map((x) => ({ ...x, f0 })))) {
      const q = hygFreqMoment(f) || {}; const typo = hygFreqTypoDe(f0, db); const pushT = (e1, x) => push(e1, { typo, ...x });
      for (const c of C) {
        // 0.78.0-alpha.2 (audit F05, choix validé) : conditions d'une règle vérifiées à la date de la tâche (échéance ou événement), plus
        // au jour de consultation — une tâche échue ne disparaît plus quand la condition cesse (fin de période, cuve remplie) ;
        // elle reste jusqu'au passage au journal ou sa clôture avec une raison
        // conditions remplies aujourd'hui ou à la date de la tâche ; une échéance d'avant la période en cours est ramenée à son début
        // (la tâche reste ensuite après la fin de la période)
        const okA = (d) => hygRegleCondOk({ ...ctxF, t: d, vides: (cid) => videA(cid, d) }, r, c);
        // 0.80.0-alpha.1 : fréquence calendaire dont l'échéance tombe pendant une fermeture → reportée au premier jour ouvert (avant les délais)
        const ferm = (pp) => (Fer.length && HYG_FREQ_CALENDAIRES.includes(f.type) ? hygFermeturePush(pp, Fer, ctxF) : pp);
        const P0 = r ? ferm(hygReglePush(pushT, r, t)) : null; const debP = r ? hygReglePeriodeDebut(r, t, true) : '';
        const P = r ? (e1, x) => { const y = debP && x.echeance && x.echeance < debP ? { ...x, echeance: debP } : x; const d = y.echeance || y.date || t; if (okA(t) || okA(d < t ? d : t)) P0(e1, y); } : ferm(Dl ? hygDelaisPush(pushT, Dl, t) : pushT);
        const ctxX = { ...ctxF, push: P };
        hygFreqTaches(ctxX, e, f, c);
        if (typeof hygFreqTachesPlus === 'function') hygFreqTachesPlus(ctxX, e, f, c); // 0.80.0-alpha.1 : nouvelles exigences (16cg)
        const k = `${c.type}:${c.id}`; const base = { cible: { type: c.type, id: c.id } };
        if (q.type === 'vidange' && c.type === 'contenant' && vides(c.id)) {
          const V = evDe(c.id).filter((x) => x.date >= depuis && x.date <= t); const last = V[V.length - 1];
          if (last && last.type === 'vidange' && daysBetween(last.date, t) <= HYG_ECHUES_JOURS && !hygFait(I, k, e.actionId, last.date)) { const d = Math.max(0, num(q.delai == null ? 1 : q.delai)); P(e, { ...base, cle: `pn:${e.id}:vid:${c.id}:${last.opId}`, etat: daysBetween(last.date, t) > d ? 'retard' : 'afaire', date: last.date, echeance: addDays(last.date, d), opId: last.opId, msg: `${c.nom} — ${act} à faire (vidange du ${fmtDate(last.date)}).` }); }
        }
        if ((q.type === 'avantRemplissage' || q.type === 'changementRevendication') && c.type === 'contenant') {
          evDe(c.id).filter((x) => x.type === 'remplissage' && x.date >= depuis && x.date <= t && daysBetween(x.date, t) <= HYG_ECHUES_JOURS).forEach((x) => {
            if (q.type === 'avantRemplissage') { const j = Math.max(1, Math.ceil(num(q.heures || 24) / 24)); if (!hygFait(I, k, e.actionId, addDays(x.date, -j), x.date)) P(e, { ...base, cle: `pn:${e.id}:remp:${c.id}:${x.opId}`, etat: 'nonconforme', date: x.date, opId: x.opId, msg: `${c.nom} — remplissage du ${fmtDate(x.date)} sans « ${act} » au journal dans les ${num(q.heures || 24)} h précédentes.` }); }
            else if (hygRevPassage(x.avant, x.qualifs, q.vers) && !hygFait(I, k, e.actionId, x.depuisVidange || addDays(x.date, -365), x.date)) {
              const de = minQualif(x.avant); const vers = minQualif(x.qualifs);
              P(e, { ...base, cle: `pn:${e.id}:rev:${c.id}:${x.opId}`, etat: 'nonconforme', date: x.date, opId: x.opId, revendication: { de, vers }, msg: `${c.nom} — ${qLabel(de)} puis ${qLabel(vers)} le ${fmtDate(x.date)}, sans « ${act} » au journal entre les deux.` });
            }
          });
        }
        if (q.type === 'changementRevendication' && c.type === 'equipement') {
          const U = (ev.usages[c.id] || []).filter((u) => u.qualifs.length);
          U.forEach((u, i) => { const p = U[i - 1]; if (!p || u.date < depuis || u.date > t || daysBetween(u.date, t) > HYG_ECHUES_JOURS) return; if (hygRevPassage(p.qualifs, u.qualifs, q.vers) && !hygFait(I, k, e.actionId, p.date, u.date)) { const de = minQualif(p.qualifs); const vers = minQualif(u.qualifs); P(e, { ...base, cle: `pn:${e.id}:rev:${c.id}:${u.opId}`, etat: 'nonconforme', date: u.date, opId: u.opId, revendication: { de, vers }, msg: `${c.nom} — ${qLabel(de)} puis ${qLabel(vers)} le ${fmtDate(u.date)}, sans « ${act} » au journal entre les deux.` }); } });
        }
        if (q.type === 'apresOp' && c.type === 'equipement') {
          // 0.133.0-alpha.1 : opération du catalogue (sous-type) et opérations réunies en 0.131 comptées
          const T = hygOpsElargir(Array.isArray(q.ops) && q.ops.length ? q.ops : ['pressurage']); const parJour = {};
          (ev.usages[c.id] || []).filter((u) => (T.includes(u.type) || T.includes(u.cat)) && u.date >= depuis && u.date <= t && daysBetween(u.date, t) <= HYG_ECHUES_JOURS).forEach((u) => { parJour[u.date] = u; });
          Object.values(parJour).forEach((u) => { if (!hygFait(I, k, e.actionId, u.date, addDays(u.date, 1))) P(e, { ...base, cle: `pn:${e.id}:op:${c.id}:${u.date}`, etat: u.date < t ? 'retard' : 'afaire', date: u.date, opId: u.opId, msg: `${c.nom} — ${act} après l’utilisation du ${fmtDate(u.date)}.` }); });
        }
        if (q.type === 'periodique') {
          const n = Math.max(1, Math.round(num(q.jours) || 7));
          const L = hygDernierLigne(I, k, e); const b = hygBaseDe(L, depuis); const ech = addDays(b, n); const ref = ech < t ? ech : t; // 0.78.0-alpha.2 : conditions à l'échéance, dernier passage connu
          if (q.siVide && c.type === 'contenant' && !vides(c.id) && !videA(c.id, ref)) continue; // vide aujourd'hui ou à l'échéance
          if (q.pendantVendanges && ![t, ref].some((j) => jours.some((d) => d <= j && daysBetween(d, j) <= n))) continue;
          if (t >= addDays(ech, -1)) P(e, { ...base, cle: `pn:${e.id}:per:${c.id}:${ech}`, etat: t > ech ? 'retard' : 'afaire', date: L ? L.date : '', echeance: ech, msg: q.lib ? (L ? `${c.nom} — ${act} : ${q.lib} (dernier le ${fmtDate(L.date)}).` : `${c.nom} — ${act} : ${q.lib}.`) : L ? `${c.nom} — ${act} tous les ${n} jours (dernier le ${fmtDate(L.date)}).` : `${c.nom} — ${act} tous les ${n} jours.` });
        }
        if (q.type === 'vendangesSoir') {
          jours.filter((d) => daysBetween(d, t) <= HYG_ECHUES_JOURS).forEach((d) => { if (!hygFait(I, k, e.actionId, d, addDays(d, 1))) P(e, { ...base, cle: `pn:${e.id}:soir:${c.id}:${d}`, etat: d < t ? 'retard' : 'afaire', date: d, echeance: d, msg: d < t ? `${c.nom} — pas de « ${act} » au journal le soir du ${fmtDate(d)} (jour de vendange).` : `${c.nom} — ${act} ce soir (jour de vendange).` }); });
        }
        if (q.type === 'avantVendanges') {
          if (c.type === 'contenant' && !videA(c.id, premierJ || t)) continue;
          const debut = `${annee}-06-01`; const ouvert = !premierJ ? t >= `${annee}-08-01` : premierJ >= depuis; // 0.78.0-alpha.2 : reste toute l'année (avant : 7 jours après le début des vendanges)
          if (ouvert && !hygFait(I, k, e.actionId, debut, premierJ || t)) P(e, { ...base, cle: `pn:${e.id}:av:${c.id}:${annee}`, etat: premierJ ? 'retard' : 'afaire', date: premierJ || '', msg: premierJ ? `${c.nom} — pas de « ${act} » au journal avant les vendanges (commencées le ${fmtDate(premierJ)}).` : `${c.nom} — ${act} avant les vendanges.` });
        }
        if (q.type === 'apresVendanges') {
          if (dernierJ && dernierJ >= depuis && t >= addDays(dernierJ, 10) && !hygFait(I, k, e.actionId, dernierJ)) P(e, { ...base, cle: `pn:${e.id}:ap:${c.id}:${annee}`, etat: t > addDays(dernierJ, 30) ? 'retard' : 'afaire', date: dernierJ, echeance: addDays(dernierJ, 30), msg: `${c.nom} — ${act} après les vendanges (dernier jour le ${fmtDate(dernierJ)}).` });
        }
        if (q.type === 'avantAssemblages') {
          const A = opsCamp('assemblage').filter((o) => o.date >= depuis);
          if (c.type === 'contenant') A.filter((o) => o.destId === c.id && daysBetween(o.date, t) <= HYG_ECHUES_JOURS).forEach((o) => { if (!hygFait(I, k, e.actionId, addDays(o.date, -30), o.date)) P(e, { ...base, cle: `pn:${e.id}:aa:${c.id}:${o.id}`, etat: 'nonconforme', date: o.date, opId: o.id, msg: `${c.nom} — assemblage reçu le ${fmtDate(o.date)} sans « ${act} » au journal dans les 30 jours précédents.` }); });
          else if (A.length && daysBetween(A[0].date, t) <= HYG_ECHUES_JOURS && !hygFait(I, k, e.actionId, addDays(A[0].date, -30), A[0].date)) P(e, { ...base, cle: `pn:${e.id}:aa:${c.id}:${A[0].id}`, etat: 'retard', date: A[0].date, opId: A[0].id, msg: `${c.nom} — ${act} avant les assemblages (premier assemblage le ${fmtDate(A[0].date)}).` });
        }
        if (q.type === 'apresAssemblages' || q.type === 'apresTirage') {
          const T = opsCamp(q.type === 'apresTirage' ? 'tirage' : 'assemblage').filter((o) => o.date >= depuis && t >= addDays(o.date, 3) && t <= addDays(o.date, HYG_ECHUES_JOURS));
          const sources = (o) => (o.sources || []).map((s) => (ev.R.pinfo[s.portionId] || {}).contenantId).filter(Boolean);
          const derniere = T[T.length - 1]; const apres = (o) => (q.type === 'apresTirage' ? `${c.nom} — ${act} après le tirage du ${fmtDate(o.date)}.` : `${c.nom} — ${act} après l’assemblage du ${fmtDate(o.date)}.`);
          if (c.type === 'contenant') { const o = [...T].reverse().find((x) => sources(x).includes(c.id)); if (o && evDe(c.id).some((x) => x.type === 'vidange' && x.date >= o.date && x.date <= t) && !hygFait(I, k, e.actionId, o.date)) P(e, { ...base, cle: `pn:${e.id}:${q.type}:${c.id}:${o.id}`, etat: t > addDays(o.date, 30) ? 'retard' : 'afaire', date: o.date, opId: o.id, msg: apres(o) }); }
          else if (derniere && !hygFait(I, k, e.actionId, derniere.date)) P(e, { ...base, cle: `pn:${e.id}:${q.type}:${c.id}:${derniere.id}`, etat: t > addDays(derniere.date, 30) ? 'retard' : 'afaire', date: derniere.date, opId: derniere.id, msg: apres(derniere) });
        }
      }
    }
  }
  const vu = new Set(); return out.filter((x) => { if (vu.has(x.cle)) return false; vu.add(x.cle); return true; });
}

/* ---------- plan de maintenance : échéances ---------- */
const maintFreqTexte = (f) => (f && num(f.n) > 0 ? `${fmt(num(f.n))} ${hygLib(MAINT_UNITES, f.unite || 'an')}` : '—');
const maintAjout = (d, f) => { const n = Math.max(1, Math.round(num(f && f.n) || 1)); const u = (f && f.unite) || 'an'; if (u === 'an' || u === 'mois') { const [y, m, j] = d.split('-').map(Number); const mm = m - 1 + (u === 'an' ? 12 * n : n); const dt = new Date(Date.UTC(y + Math.floor(mm / 12), ((mm % 12) + 12) % 12, 1)); const fin = new Date(Date.UTC(dt.getUTCFullYear(), dt.getUTCMonth() + 1, 0)).getUTCDate(); return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(Math.min(j, fin)).padStart(2, '0')}`; } return addDays(d, n * (u === 'semaine' ? 7 : 1)); };
// tout le matériel désigné par la ligne (réformé compris : l'historique et le rattachement des interventions ne changent pas)
const maintEquipements = (db, e) => hygCibles(db, { type: 'equipements', ids: e.equipementIds, motCle: e.motCle }, { tous: true });
// 0.91.0-alpha.1 (audit M-M13) : ligne dont tout le matériel désigné est réformé ou masqué → plus d'échéance à suivre
const maintLigneHorsService = (db, e) => { const L = maintEquipements(db, e); return L.length > 0 && !L.some((c) => equipActif(((db.lists && db.lists.equipements) || []).find((x) => x.id === c.id))); };
// dernière intervention faite (journal de maintenance, sinon date connue avant Œnotrack) et prochaine échéance
function maintEtat(db, e, today) {
  const t = today || todayISO(); const J = (db.maintenance || []).filter((m) => m && m.entreeId === e.id && m.statut !== 'ouverte' && isoOK(m.date) && m.type !== 'curative').sort((a, b) => (a.date < b.date ? 1 : -1));
  // 0.160.0-alpha.1 : fréquence en mois facultative, délais de la ligne, autres échéances (usage, compteur, moments) : la première atteinte compte (16qb)
  const cal = maintCalendaire(e); const D = maintDelaisNorm(e.delais).v || {};
  const derniere = J[0] ? J[0].date : isoOK(e.derniere) ? e.derniere : ''; const echeance = cal && derniere && e.frequence && num(e.frequence.n) > 0 ? maintAjout(derniere, e.frequence) : '';
  const calendrier = !cal ? '' : !derniere ? 'inconnue' : echeance && t > addDays(echeance, num(D.retard) || 0) ? 'retard' : echeance && daysBetween(t, echeance) <= (D.avant != null ? D.avant : MAINT_AVANT_JOURS) ? 'bientot' : 'ok';
  const decl = maintDeclEtats(db, e, { derniere, interventions: J }, t);
  return { derniere, echeance, etat: maintPire([calendrier, ...decl.map((x) => x.etat)]) || 'ok', interventions: J, calendrier, decl };
}
// → tâches : préventive ou réglementaire échue, révision avant vendanges, panne signalée, vignette de la bascule
function maintTaches(db, today, E) {
  const t = today || todayISO(); if (!planHygieneActif(db)) return []; const out = []; const annee = yearOf(t);
  const ev = E || null; const jours = ev ? ev.jours : hygJoursVendange(db); const premierJ = jours.find((d) => yearOf(d) === annee) || '';
  for (const e of planMaintenance(db)) {
    if (!e || e.actif === false || !maintAlertesActives(e) || maintLigneHorsService(db, e)) continue; const s = maintEtat(db, e, t);
    maintLigneTaches(db, e, s, t).forEach((x) => out.push(x)); // 0.160.0-alpha.1 : calendrier, usage, compteur, moments
    if (e.avantVendanges && !premierJ && t >= `${annee}-07-15` && !(s.derniere && s.derniere >= `${annee}-01-01`)) out.push({ origine: 'maintenance', cle: `pm:${e.id}:av:${annee}`, entreeId: e.id, etat: 'afaire', libelle: e.libelle, msg: `${e.libelle} — vérification avant les vendanges.` });
  }
  (db.maintenance || []).filter((m) => m && m.statut === 'ouverte' && !(m.equipementId && ((db.lists && db.lists.equipements) || []).some((x) => x && x.id === m.equipementId && !equipActif(x)))).forEach((m) => { const e = planMaintenance(db).find((x) => x.id === m.entreeId); const nom = m.equipementId ? lbl(db, 'equipements', m.equipementId) : (e && e.libelle) || m.libelle || 'Matériel'; out.push({ origine: 'maintenance', cle: `pm:panne:${m.id}`, interventionId: m.id, entreeId: m.entreeId || '', etat: daysBetween(m.date, t) > 7 ? 'retard' : 'afaire', date: m.date, libelle: nom, msg: m.probleme ? `${nom} — panne signalée le ${fmtDate(m.date)}, intervention à faire : ${m.probleme}` : `${nom} — panne signalée le ${fmtDate(m.date)}, intervention à faire.` }); });
  if (typeof balancesDe === 'function') balancesDe(db).filter((b) => isoOK(b.valideJusquau) && equipActif(((db.lists && db.lists.equipements) || []).find((x) => x && x.id === b.id))).forEach((b) => { const d = daysBetween(t, b.valideJusquau); if (d <= 30) out.push({ origine: 'maintenance', cle: `pm:vignette:${b.id}:${b.valideJusquau}`, etat: d < 0 ? 'retard' : 'afaire', echeance: b.valideJusquau, libelle: b.nom, msg: d < 0 ? `${b.nom} — vérification périodique expirée (vignette valable jusqu’au ${fmtDate(b.valideJusquau)}).` : `${b.nom} — vérification périodique à renouveler (vignette valable jusqu’au ${fmtDate(b.valideJusquau)}).` }); });
  return [...out, ...maintSuiviTaches(db, t)]; // 0.160.0-alpha.1 : remises en service attendues, compteurs à relever
}
// toutes les tâches à jour (non-conformités déjà justifiées retirées), les plus urgentes d'abord
const HYG_ORDRE = { nonconforme: 0, retard: 1, afaire: 2 };
function planTaches(db, today) {
  const t = today || todayISO(); const E = hygEvenements(db); const acq = new Set((db.hygieneAcquits || []).map((a) => a && a.id));
  // 0.200.0-alpha.1 : base encore vide, aucun matériel confirmé → les lignes modèles des plans ne rappellent rien
  const nue = structureBaseNue(db) ? new Set([...(db.planNettoyage || []), ...(db.planMaintenance || [])].filter((x) => x && x.modele).map((x) => x.id)) : null; const garder = (x) => !acq.has(x.cle) && !(nue && nue.has(x.entreeId));
  return [...hygTaches(db, t, E), ...maintNettoyageTaches(db, t), ...maintTaches(db, t, E)].filter(garder).sort((a, b) => (HYG_ORDRE[a.etat] - HYG_ORDRE[b.etat]) || String(b.date || '').localeCompare(String(a.date || '')) || String(a.msg).localeCompare(String(b.msg)));
}

// 0.58.0-alpha.2 (audit, lot F) : mêmes tâches gardées pour une base et un jour — l'interface (badges des onglets, Hygiène, Équipements)
// les demandait 3 à 4 fois à chaque modification ; chaque modification passe par une nouvelle base (act), donc rien de périmé.
// planTaches reste sans cache (le moteur et les tests modifient parfois une base en place).
const _planTachesC = new WeakMap();
const planTachesOublier = (db) => { _planTachesC.delete(db); }; // 0.128.0-alpha.1 : base modifiée en place après une lecture (journeeEcarter)
function planTachesMemo(db, today) {
  const t = today || todayISO(); let M = _planTachesC.get(db); if (!M) { M = new Map(); _planTachesC.set(db, M); }
  if (!M.has(t)) M.set(t, planTaches(db, t)); return [...M.get(t)];
}

/* ---------- contrôles à la saisie d'une opération (avant d'enregistrer) ---------- */
// spec : opération en cours de saisie ; → [{ tone, msg, faire { cibleType, cibleId, actionId, planId, changementRevendication } }]
// pre : aperçu déjà calculé par le formulaire (previewOp : base simulée, rejeu avec événements, n° de l'opération) ; sinon simulé ici
// (opSave en aperçu : lots créés comme à l'enregistrement, donc revendication du contenu connue)
// 0.78.0-alpha.1 : moments calculés d'une ligne (fréquences d'avant et déclencheurs des règles de l'exploitation, avec la règle)
const hygMomentsDe = (db, e) => hygFrequences(e).flatMap((f0) => hygFreqsCalcul(db, f0)).map(({ f, r }) => ({ q: hygFreqMoment(f) || { type: f.type }, f, r }));
function hygControlesSaisie(db, spec, editId, today, pre) {
  if (!spec || !planHygieneActif(db) || !isoOK(spec.date)) return [];
  let R; let id;
  if (pre && pre.R && pre.R.evts && pre.opId) { R = pre.R; id = pre.opId; }
  else { try { const d = clone(db); const { id: x0, ...sp } = spec; const r = opSave(d, sp, editId || null, { apercu: true }); if (!r.ok) return []; id = r.op.id; R = replay(d, null, { evenements: true }); } catch (e) { return []; } }
  const evts = (R.evts || []).filter((x) => x.opId === id); const I = hygIndex(db); const out = [];
  const ctxS = { db, t: spec.date, ev: { R, usages: {} }, vides: (cid) => (R.contVol[cid] || 0) <= 0.5, jours: hygJoursVendange(db) }; // conditions des règles de l'exploitation
  evts.filter((x) => x.type === 'remplissage').forEach((x) => {
    planNettoyage(db).filter((e) => e && e.actif !== false && e.actionId && hygCibles(db, e.cible).some((c) => c.type === 'contenant' && c.id === x.contenantId)).forEach((e) => {
      const k = `contenant:${x.contenantId}`; const nom = nomContenant(db, x.contenantId); const act = actionNom(db, e.actionId);
      hygMomentsDe(db, e).forEach(({ q, r }) => {
        if (r && !hygRegleCondOk(ctxS, r, { type: 'contenant', id: x.contenantId })) return;
        if (q.type === 'avantRemplissage') { const j = Math.max(1, Math.ceil(num(q.heures || 24) / 24)); const L = hygDernier(I, k, e.actionId); if (!hygFait(I, k, e.actionId, addDays(x.date, -j), x.date)) out.push({ tone: 'warn', msg: L ? `${nom} — ${act} à faire avant le remplissage (dernier le ${fmtDate(L.date)}).` : `${nom} — ${act} à faire avant le remplissage.`, faire: { cibleType: 'contenant', cibleId: x.contenantId, actionId: e.actionId, planId: e.id } }); }
        if (q.type === 'changementRevendication' && hygRevPassage(x.avant, x.qualifs, q.vers) && !hygFait(I, k, e.actionId, x.depuisVidange || addDays(x.date, -365), x.date)) { const de = minQualif(x.avant); const vers = minQualif(x.qualifs); out.push({ tone: 'bad', msg: `${nom} — ${qLabel(de)} avant ce remplissage en ${qLabel(vers)} : ${act} (changement de revendication) à enregistrer d’abord.`, faire: { cibleType: 'contenant', cibleId: x.contenantId, actionId: e.actionId, planId: e.id, changementRevendication: { de, vers } } }); }
      });
      // 0.77.0-alpha.1 : changement de qualité (cépage noir → blanc, taille → cuvée)
      if (hygMomentsDe(db, e).some((m) => m.f.type === 'changementQualite') && (x.avantLots || []).length) {
        const ch = hygQualiteChange(hygQualiteLots(db, R, x.avantLots), hygQualiteLots(db, R, x.lots));
        if (ch && !hygFait(I, k, e.actionId, x.depuisVidange || addDays(x.date, -365), x.date)) out.push({ tone: 'bad', msg: `${nom} — ${ch.de} avant ce remplissage en ${ch.vers} : ${act} (changement de qualité) à enregistrer d’abord.`, faire: { cibleType: 'contenant', cibleId: x.contenantId, actionId: e.actionId, planId: e.id } });
      }
    });
  });
  if (spec.type === 'pressurage' && spec.equipementId) {
    const Uq = (hygUsagesMateriel(db, getR(db))[spec.equipementId] || []).filter((u) => u.opId !== editId && u.date <= spec.date); const pq = Uq[Uq.length - 1];
    const opq = pq && (db.ops || []).find((o) => o.id === pq.opId); const ch = opq ? hygQualiteChange(hygQualitePressurage(db, opq), hygQualitePressurage(db, spec)) : null;
    if (ch) planNettoyage(db).filter((e) => e && e.actif !== false && hygMomentsDe(db, e).some((m) => m.f.type === 'changementQualite') && hygCibles(db, e.cible).some((c) => c.type === 'equipement' && c.id === spec.equipementId)).forEach((e) => {
      if (!hygFait(I, `equipement:${spec.equipementId}`, e.actionId, pq.date, spec.date)) out.push({ tone: 'bad', msg: `${lbl(db, 'equipements', spec.equipementId)} — dernier marc en ${ch.de}, celui-ci en ${ch.vers} : ${actionNom(db, e.actionId)} (changement de qualité) à enregistrer d’abord.`, faire: { cibleType: 'equipement', cibleId: spec.equipementId, actionId: e.actionId, planId: e.id } });
    });
  }
  if (spec.type === 'pressurage' && spec.equipementId) {
    const qs = [(spec.parentSpec || {}).qualifId].filter(Boolean); const U = (hygUsagesMateriel(db, getR(db))[spec.equipementId] || []).filter((u) => u.opId !== editId && u.date <= spec.date && u.qualifs.length); const p = U[U.length - 1];
    if (p && qs.length && rangMin(qs) > rangMin(p.qualifs)) planNettoyage(db).filter((e) => e && e.actif !== false && hygMomentsDe(db, e).some((m) => m.q.type === 'changementRevendication' && hygRevPassage(p.qualifs, qs, m.q.vers)) && hygCibles(db, e.cible).some((c) => c.type === 'equipement' && c.id === spec.equipementId)).forEach((e) => {
      if (!hygFait(I, `equipement:${spec.equipementId}`, e.actionId, p.date, spec.date)) { const de = minQualif(p.qualifs); const vers = minQualif(qs); out.push({ tone: 'bad', msg: `${lbl(db, 'equipements', spec.equipementId)} — dernier marc en ${qLabel(de)}, celui-ci en ${qLabel(vers)} : ${actionNom(db, e.actionId)} (changement de revendication) à enregistrer d’abord.`, faire: { cibleType: 'equipement', cibleId: spec.equipementId, actionId: e.actionId, planId: e.id, changementRevendication: { de, vers } } }); }
    });
  }
  // 0.78.0-alpha.2 (audit F02) : locaux et matériel (tuyaux, pompes) — transfert d'un vin d'une revendication supérieure (ou d'une meilleure
  // qualité) que le transfert précédent, sans passage au journal entre les deux
  if (HYG_TRANSFERTS.includes(spec.type) || HYG_TRANSFERTS.includes(spec.sousType)) {
    const lignes = planNettoyage(db).filter((e) => e && e.actif !== false && e.actionId && (e.cible || {}).type === 'locaux' && hygMomentsDe(db, e).some((m) => m.f.type === 'changementRevendication' || m.f.type === 'changementQualite'));
    if (lignes.length) {
      const inv = (RR) => { const M = {}; Object.keys(RR.opsByLot || {}).forEach((l) => (RR.opsByLot[l] || []).forEach((o) => { (M[o] = M[o] || []).push(l); })); return M; };
      const lotsCe = inv(R)[id] || []; const R0 = getR(db); const M0 = inv(R0);
      const prec = [...(db.ops || [])].filter((o) => o && o.id !== editId && isoOK(o.date) && o.date <= spec.date && !o.cuveAuto && !estRepliCuve(o) && (HYG_TRANSFERTS.includes(o.type) || HYG_TRANSFERTS.includes(hygOpCat(o))) && (M0[o.id] || []).length).sort(byDate).pop();
      if (prec && lotsCe.length) {
        const qA = uniq((M0[prec.id] || []).map((l) => (R0.lots[l] || {}).qualif).filter(Boolean)); const qB = uniq(lotsCe.map((l) => (R.lots[l] || {}).qualif).filter(Boolean));
        const chQ = hygQualiteChange(hygQualiteLots(db, R0, M0[prec.id]), hygQualiteLots(db, R, lotsCe));
        lignes.forEach((e) => hygCibles(db, e.cible).forEach((c) => {
          const k = `local:${c.id}`; if (hygFait(I, k, e.actionId, prec.date, spec.date)) return; const act = actionNom(db, e.actionId); const M = hygMomentsDe(db, e);
          const mr = M.find((m) => m.f.type === 'changementRevendication' && hygRevPassage(qA, qB, m.f.vers));
          if (mr) { const de = minQualif(qA); const vers = minQualif(qB); out.push({ tone: 'bad', msg: `${c.nom} — dernier transfert en ${qLabel(de)}, celui-ci en ${qLabel(vers)} : ${act} (changement de revendication) à enregistrer d’abord.`, faire: { cibleType: 'local', cibleId: c.id, actionId: e.actionId, planId: e.id, changementRevendication: { de, vers } } }); }
          else if (chQ && M.some((m) => m.f.type === 'changementQualite')) out.push({ tone: 'bad', msg: `${c.nom} — dernier transfert en ${chQ.de}, celui-ci en ${chQ.vers} : ${act} (changement de qualité) à enregistrer d’abord.`, faire: { cibleType: 'local', cibleId: c.id, actionId: e.actionId, planId: e.id } });
        }));
      }
    }
  }
  evts.filter((x) => x.type === 'vidange').forEach((x) => { const e = planNettoyage(db).find((y) => y && y.actif !== false && hygMomentsDe(db, y).some((m) => m.q.type === 'vidange') && hygCibles(db, y.cible).some((c) => c.type === 'contenant' && c.id === x.contenantId)); if (e) out.push({ tone: 'info', msg: `${nomContenant(db, x.contenantId)} sera vide — ${actionNom(db, e.actionId)} à faire ensuite (plan de nettoyage).`, faire: { cibleType: 'contenant', cibleId: x.contenantId, actionId: e.actionId, planId: e.id } }); });
  const vu = new Set(); return out.filter((x) => { const k = x.msg; if (vu.has(k)) return false; vu.add(k); return true; });
}

/* ---------- enregistrement : plan de nettoyage, plan de maintenance, interventions, justifications ---------- */
const nvIdPlan = (p) => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
/* ---------- 0.81.0-alpha.1 (audit de l'IA du plan de nettoyage) : produits au choix, plages, contrôles multiples, mode long, site ---------- */
const HYG_MODE_MAX = 4000; const HYG_CHOIX_MAX = 8; const HYG_LIGNE_PRODUITS_MAX = 8;
const hygProduitsSig = (P) => hash36(JSON.stringify((P || []).map((p) => [p.produitId || '', p.type || '', hasNum(p.conc) ? num(p.conc) : '', p.concUnite || ''])));
// produits d'une ligne (formulaire, IA) → { L: [{ produitId | type, conc, concMax, concUnite, choix [ids] }] } ou { msg, champ }
function hygLigneProduitsNorm(P) {
  const L = []; const A = (Array.isArray(P) ? P : []).filter((p) => p && (p.produitId || p.type)).slice(0, HYG_LIGNE_PRODUITS_MAX);
  for (let i = 0; i < A.length; i += 1) {
    const p = A[i]; const r3 = (v) => Math.round(num(v) * 1000) / 1000; const conc = hasNum(p.conc) ? r3(p.conc) : null; const concMax = hasNum(p.concMax) ? r3(p.concMax) : null;
    if ((conc != null && conc < 0) || (concMax != null && concMax < 0)) return { msg: 'Concentration : valeur positive attendue.', champ: `produits.${i}.conc` };
    if (conc != null && concMax != null && concMax < conc) return { msg: 'Concentration : le maximum est plus petit que le minimum.', champ: `produits.${i}.concMax` };
    const choix = uniq((Array.isArray(p.choix) ? p.choix : []).filter((x) => x && x !== p.produitId)).slice(0, HYG_CHOIX_MAX);
    L.push({ ...(p.produitId ? { produitId: p.produitId } : { type: p.type }), ...(conc != null || concMax != null ? { conc: conc != null ? conc : concMax, concUnite: p.concUnite || '%' } : {}), ...(concMax != null && conc != null && concMax > conc ? { concMax } : {}), ...(choix.length ? { choix } : {}) });
  }
  return { L };
}
// produits lus : forme complète (0.81) tant qu'une version antérieure n'a pas changé les produits de la ligne, sinon forme simple
function hygLigneProduits(e) {
  const P = Array.isArray(e && e.produits) ? e.produits.filter(Boolean) : [];
  return Array.isArray(e && e.produitsPlus) && e.produitsSig === hygProduitsSig(P) ? e.produitsPlus.filter(Boolean) : P;
}
function hygLigneControlesNorm(L, c) {
  const ok = (x) => HYG_CONTROLES.some((y) => y[0] === x && x !== 'aucun');
  const A = uniq([...(Array.isArray(L) ? L : []), c].filter(ok)).slice(0, 4);
  return A.length ? A : [c === 'aucun' ? 'aucun' : 'visuel'];
}
// contrôles lus : liste (0.81) tant que son premier est le contrôle de la ligne (une version antérieure le change seul)
const hygLigneControles = (e) => (Array.isArray(e && e.controles) && e.controles[0] === e.controle ? e.controles : [(e && e.controle) || 'visuel']);
const hygLigneMode = (e) => (e && typeof e.modeLong === 'string' && e.mode && e.modeLong.startsWith(e.mode) ? e.modeLong : (e && e.mode) || '');
// 0.83.0-alpha.1 : plusieurs dangers maîtrisés par ligne (biologique, chimique, physique, revendication…) ; le premier reste dans danger
// (lu par les versions antérieures), la liste complète dans dangers — lue tant que son premier est le danger de la ligne
const HYG_DANGERS_MAX = 8;
function hygLigneDangersNorm(L, d) {
  const ok = (x) => typeof x === 'string' && HYG_DANGERS.some((y) => y[0] === x);
  const A = uniq((Array.isArray(L) ? L : []).filter(ok)).slice(0, HYG_DANGERS_MAX);
  return A.length ? A : [ok(d) ? d : 'biologique']; // au moins un danger (choix validé) : « Biologique » par défaut, comme avant
}
const hygLigneDangers = (e) => (!e ? [] : Array.isArray(e.dangers) && e.dangers.length && e.dangers[0] === e.danger ? uniq(e.dangers.filter((x) => typeof x === 'string' && x)) : e.danger ? [e.danger] : []);
const hygDangerCourt = (id) => String(hygLib(HYG_DANGERS, id) || id || '').split(' (')[0];
const hygDangersTexte = (e, sep) => hygLigneDangers(e).map(hygDangerCourt).filter(Boolean).join(sep || ' · ');
const hygControlesTexte = (e) => hygLigneControles(e).filter((c) => c !== 'aucun').map((c) => hygLib(HYG_CONTROLES, c)).join(' + ');
// texte des produits : « Soude (Produit A ou Produit B) 5 à 10 % + Peroxyde 5 % »
// 0.91.0-alpha.1 (audit M-M14) : produit d'une ligne qui n'existe plus → sa nature si la ligne la garde, sinon « produit supprimé »
// (jamais une ligne affichée ou imprimée comme si elle n'avait pas de produit)
const HYG_PRODUIT_SUPPRIME = 'produit supprimé';
const hygLigneProduitNom = (db, p, id) => { const d = hygDef(db, id); return d ? d.nom : ((p && id === p.produitId && p.type && hygLib(HYG_TYPES, p.type)) || HYG_PRODUIT_SUPPRIME); };
// lignes du plan de nettoyage qui citent un produit (produit principal ou produit au choix)
const hygProduitLignesPlan = (db, id) => (Array.isArray(db && db.planNettoyage) ? db.planNettoyage : []).filter((e) => e && hygLigneProduits(e).some((p) => p && (p.produitId === id || (Array.isArray(p.choix) && p.choix.includes(id)))));
function hygLigneProduitsTexte(db, e) {
  return hygLigneProduits(e).map((p) => {
    const nom = (id) => (hygDef(db, id) ? hygNomAffiche(hygDef(db, id)) : hygTr(hygLigneProduitNom(db, p, id))); const n = p.produitId ? nom(p.produitId) : hygTr(hygLib(HYG_TYPES, p.type)) || p.type || ''; // 0.83.0-alpha.1 : eau et natures dans la langue de l'interface
    const ch = (p.choix || []).map(nom).filter(Boolean); const c = p.concUnite === 'pur' ? 'pur' : hasNum(p.conc) ? `${hygNb(p.conc)}${p.concMax != null ? ` à ${hygNb(p.concMax)}` : ''} ${p.concUnite || '%'}` : '';
    return `${ch.length ? [n, ...ch].join(' ou ') : n}${c ? ` ${c}` : ''}`;
  }).filter(Boolean).join(' + ');
}
// identifiants d'origine ajoutés en 0.81 : écrits dans db.lists quand une ligne s'en sert, pour qu'une version antérieure les connaisse
const HYG_LISTES_081 = { hygZones: ['habillage', 'stockage', 'locaux', 'dechets'], hygControles: ['apa', 'olfactif'], hygConc: ['g/hL', 'mL/hL'] };
const HYG_LISTES_083 = { hygTypes: ['eau'] }; // 0.83.0-alpha.1 : nature « Eau » (16ch)
function hygListesAssurer(db, ids) {
  Object.keys(ids || {}).forEach((key) => {
    const nv = (ids[key] || []).filter((x) => [...(HYG_LISTES_081[key] || []), ...(HYG_LISTES_083[key] || []), ...(HYG_LISTES_162[key] || []), ...(HYG_LISTES_163[key] || [])].includes(x)); if (!nv.length) return;
    const cur = db.lists && Array.isArray(db.lists[key]) ? db.lists[key] : null; if (cur && nv.every((x) => cur.some((y) => y && y.id === x))) return;
    const def = hygListeDef(key); if (!def) return; hygListeEcrire(db, def, hygListeItems(db, def));
  });
}
function planEntreeSave(db, s, id) {
  const libelle = String((s && s.libelle) || '').trim().slice(0, 120); if (!libelle) return fail('Indiquez ce qui est nettoyé (équipement, contenant ou local).');
  if (!s.actionId || !(db.lists.actionsHygiene || []).some((a) => a.id === s.actionId)) return fail('Choisissez l’action (rinçage, nettoyage, désinfection…).');
  const cible = s.cible && ['contenants', 'equipements', 'locaux'].includes(s.cible.type) ? { type: s.cible.type, ...(Array.isArray(s.cible.ids) && s.cible.ids.length ? { ids: s.cible.ids.filter(Boolean) } : {}), ...(Array.isArray(s.cible.formes) && s.cible.formes.length ? { formes: s.cible.formes.filter(Boolean) } : {}), ...(s.cible.motCle ? { motCle: String(s.cible.motCle).trim().slice(0, 60) } : {}) } : null;
  if (!cible) return fail('Choisissez la cible : contenants, équipements ou locaux.');
  // 0.77.0-alpha.1 : fréquences structurées (5 typologies) ; « quand » d'un appelant d'avant (IA, plans types) converti
  const F0 = Array.isArray(s.frequences) ? s.frequences : hygFrequences({ quand: Array.isArray(s.quand) ? s.quand : [] });
  const pbF = hygFrequencesControle(F0, db); if (pbF) return fail(pbF.msg, { champ: pbF.champ });
  const freqs = hygFrequencesEcrire({}, F0, db); // 0.78.0-alpha.1 : règles de l'exploitation vérifiées, leur nom gardé
  // 0.81.0-alpha.1 (audit de l'IA, N12-N13) : plage de concentration (concMax) et produits au choix (choix) gardés dans produitsPlus ;
  // produits = forme lue par les versions antérieures (premier produit au choix, concentration minimale)
  const PP = hygLigneProduitsNorm(s.produits); if (PP.msg) return fail(PP.msg, { champ: PP.champ });
  const produits = PP.L.map((p) => ({ ...(p.produitId ? { produitId: p.produitId } : { type: p.type }), ...(hasNum(p.conc) ? { conc: p.conc, concUnite: p.concUnite } : {}) }));
  const plus = PP.L.some((p) => p.concMax != null || (p.choix || []).length);
  const C = hygLigneControlesNorm(s.controles, s.controle); // 0.81.0-alpha.1 (N11) : plusieurs contrôles, le premier dans controle
  if (s.siteId && !(db.sites || []).some((x) => x && x.id === s.siteId)) return fail('Site inconnu.', { champ: 'siteId' }); // 0.81.0-alpha.1 (N18)
  const Dg = hygLigneDangersNorm(s.dangers, s.danger); // 0.83.0-alpha.1 : plusieurs dangers maîtrisés
  const T = (k, n) => String((s && s[k]) || '').trim().slice(0, n);
  const modeTout = String((s && s.mode) || '').trim().slice(0, HYG_MODE_MAX); // 0.81.0-alpha.1 (N06) : mode opératoire long, les 1 200 premiers caractères dans mode
  const item = { zone: HYG_ZONES.some((z) => z[0] === s.zone) ? s.zone : 'autre', libelle, cible, actionId: s.actionId, ...freqs, produits, mode: modeTout.slice(0, 1200), contact: T('contact', 60), temperature: T('temperature', 60), epi: T('epi', 160), // 0.69.0-alpha.1 : eau (température), protections
    controle: C[0] || 'visuel', attendu: T('attendu', 60), enregistrement: T('enregistrement', 160), enregistrer: s.enregistrer !== false, responsable: T('responsable', 120), danger: Dg[0], actif: s.actif !== false };
  if (s.encadres !== undefined) item.encadres = planEncadresNorm(s.encadres); // 0.77.0-alpha.1 : encadrés imprimés (absent = gardés)
  // 0.81.0-alpha.1 : champs ajoutés (absents = retirés, sauf site et produits ajoutés seulement quand ils servent) ; listes nouvelles écrites pour les versions antérieures
  item.produitsPlus = plus ? PP.L : null; item.produitsSig = plus ? hygProduitsSig(produits) : null;
  item.controles = C.length > 1 ? C : null; item.modeLong = modeTout.length > 1200 ? modeTout : null; item.siteId = s.siteId || null;
  item.dangers = Dg.length > 1 ? Dg : null; // 0.83.0-alpha.1 : liste seulement quand il y en a plusieurs
  hygListesAssurer(db, { hygZones: [item.zone], hygControles: C, hygConc: PP.L.map((p) => p.concUnite).filter(Boolean), hygTypes: PP.L.map((p) => p.type).filter(Boolean) });
  if (s.derniere !== undefined) { if (s.derniere && !isoOK(s.derniere)) return fail('Date du dernier passage connu invalide.', { champ: 'derniere' }); item.derniere = s.derniere || ''; } // 0.78.0-alpha.2 (audit F07)
  if (s.delais !== undefined) { const Dn = hygDelaisNorm(s.delais); if (Dn.msg) return fail(Dn.msg, { champ: Dn.champ }); item.delais = Dn.v; } // 0.79.0-alpha.1 (audit F09) : null = retirés
  if (!Array.isArray(db.planNettoyage)) db.planNettoyage = [];
  const nuls = ['produitsPlus', 'produitsSig', 'controles', 'modeLong', 'siteId', 'dangers'];
  if (id) { const x = db.planNettoyage.find((y) => y.id === id); if (!x) return fail('Ligne du plan introuvable.'); Object.assign(x, item); delete x.modele; if (x.derniere === '') delete x.derniere; if (x.delais === null) delete x.delais; nuls.forEach((k) => { if (x[k] == null) delete x[k]; }); return okr({ id }); } // champs inconnus (version plus récente) gardés
  if (item.derniere === '') delete item.derniere; if (item.delais === null) delete item.delais; nuls.forEach((k) => { if (item[k] == null) delete item[k]; });
  const nid0 = nvIdPlan('pn'); db.planNettoyage.push({ id: nid0, ...item }); return okr({ id: nid0 });
}
function planEntreeDelete(db, id) { if (!(db.planNettoyage || []).some((x) => x.id === id)) return fail('Ligne du plan introuvable.'); db.planNettoyage = db.planNettoyage.filter((x) => x.id !== id); return okr(); }
// modèle d'origine : remplace le plan, ou ajoute seulement les lignes manquantes
function planModeleCharger(db, quoi, remplacer) {
  const M = quoi === 'maintenance' ? PLAN_MAINTENANCE_MODELE() : PLAN_NETTOYAGE_MODELE(); const k = quoi === 'maintenance' ? 'planMaintenance' : 'planNettoyage';
  if (remplacer || !Array.isArray(db[k])) db[k] = M; else M.forEach((x) => { if (!db[k].some((y) => y.id === x.id)) db[k].push(x); });
  return okr({ n: db[k].length });
}
function maintEntreeSave(db, s, id) {
  const libelle = String((s && s.libelle) || '').trim().slice(0, 120); if (!libelle) return fail('Indiquez le matériel concerné.');
  // 0.182.0-alpha.1 : règle d'échéances suivie ('' = échéances propres ; absente = gardée)
  const RG = s.regleId ? regleMaintDe(db, s.regleId) : null; if (s.regleId && !RG && s.regleId !== ((planMaintenance(db).find((y) => y && y.id === id) || {}).regleId || '')) return fail('Règle introuvable.', { champ: 'regleId' }); if (RG) s = { ...s, ...regleMaintEcheances(RG) };
  if (s.type === 'curative' || !MAINT_TYPES.some((x) => x[0] === s.type)) return fail('Type de maintenance : choisissez-le dans la liste (une réparation s’enregistre comme intervention).'); // types ajoutés (Hygiène › Listes) acceptés
  const n = Math.round(num(s.frequence && s.frequence.n)) || (s.sansCalendrier ? 1 : 0); if (!(n > 0)) return fail('Indiquez la fréquence (tous les combien).', { champ: 'frequence' });
  // 0.160.0-alpha.1 : autres échéances, délais, alertes, produits prévus (absents = gardés)
  const x0 = id ? planMaintenance(db).find((y) => y && y.id === id) : null; const DC = s.declencheurs === undefined ? null : maintDeclNorm(s.declencheurs); if (DC && DC.msg) return fail(DC.msg, { champ: DC.champ });
  const DL = s.delais === undefined ? null : maintDelaisNorm(s.delais); if (DL && DL.msg) return fail(DL.msg, { champ: DL.champ });
  const PP = s.produits === undefined ? null : maintProduitsPrevusNorm(db, s.produits, x0 && x0.produits); if (PP && PP.msg) return fail(PP.msg, { champ: PP.champ });
  if (s.sansCalendrier && !s.avantVendanges && !(DC ? DC.L : maintDecl(x0)).length) return fail('Gardez la fréquence, ou ajoutez au moins une autre échéance.', { champ: 'declencheurs' });
  const plus = (x) => { if (DC) { if (DC.L.length) x.declencheurs = DC.L; else delete x.declencheurs; } if (DL) { if (DL.v) x.delais = DL.v; else delete x.delais; } if (PP) { if (PP.L.length) x.produits = PP.L; else delete x.produits; }
    if (s.sansCalendrier !== undefined) { if (s.sansCalendrier) x.sansCalendrier = true; else delete x.sansCalendrier; } if (s.alertes !== undefined) { if (s.alertes === false) x.alertes = false; else delete x.alertes; } if (s.regleId !== undefined) { if (s.regleId) x.regleId = s.regleId; else delete x.regleId; } return x; };
  if (s.derniere && !isoOK(s.derniere)) return fail('Date de la dernière intervention invalide.');
  const T = (k, m) => String((s && s[k]) || '').trim().slice(0, m);
  const item = { libelle, equipementIds: (Array.isArray(s.equipementIds) ? s.equipementIds : []).filter(Boolean), motCle: T('motCle', 60), annee: T('annee', 10), type: s.type, frequence: { n, unite: MAINT_UNITES.some((u) => u[0] === (s.frequence || {}).unite) ? s.frequence.unite : 'an' }, avantVendanges: !!s.avantVendanges, interventions: T('interventions', 800), enregistrement: T('enregistrement', 160), intervenant: T('intervenant', 120), derniere: isoOK(s.derniere) ? s.derniere : '', actif: s.actif !== false };
  if (!Array.isArray(db.planMaintenance)) db.planMaintenance = [];
  if (id) { const x = db.planMaintenance.find((y) => y.id === id); if (!x) return fail('Ligne du plan introuvable.'); Object.assign(x, item); plus(x); delete x.modele; return okr({ id }); }
  const nid0 = nvIdPlan('pm'); db.planMaintenance.push(plus({ id: nid0, ...item })); return okr({ id: nid0 });
}
function maintEntreeDelete(db, id) { if ((db.maintenance || []).some((m) => m.entreeId === id)) return fail('Des interventions sont enregistrées pour ce matériel : désactivez la ligne plutôt.'); db.planMaintenance = (db.planMaintenance || []).filter((x) => x.id !== id); return okr(); }
// intervention : faite (préventive, réglementaire ou réparation) ou panne signalée (curative ouverte)
function maintInterventionSave(db, s, id, uid) {
  if (!isoOK(s.date)) return fail('Date invalide.', { champ: 'date' }); if (isLocked(db, s.date) && !id) return fail('Cette date appartient à une campagne figée.', { champ: 'date' });
  if (!MAINT_TYPES.some((x) => x[0] === s.type)) return fail('Type d’intervention inconnu.');
  if (!s.entreeId && !s.equipementId && !String(s.libelle || '').trim()) return fail('Indiquez le matériel concerné.', { champ: 'equipementId' });
  // 0.91.0-alpha.1 (audit) : le matériel et la ligne du plan choisis doivent exister (une intervention d'avant garde les siens)
  const avant = id ? (db.maintenance || []).find((y) => y && y.id === id) : null;
  if (s.equipementId && !(avant && avant.equipementId === s.equipementId) && !((db.lists && db.lists.equipements) || []).some((x) => x && x.id === s.equipementId)) return fail('Matériel introuvable : choisissez-le dans la liste.', { champ: 'equipementId' });
  if (s.entreeId && !(avant && avant.entreeId === s.entreeId) && !planMaintenance(db).some((x) => x && x.id === s.entreeId)) return fail('Ligne du plan de maintenance introuvable.', { champ: 'entreeId' });
  // produits de maintenance utilisés (0.91.0-alpha.1) : absent du formulaire (version antérieure) = lignes gardées telles quelles
  const P = Array.isArray(s.produits) && typeof maintInterventionProduits === 'function' ? maintInterventionProduits(db, s.produits, avant) : null; if (P && P.msg) return fail(P.msg, { champ: P.champ });
  const statut = s.type === 'curative' && s.statut === 'ouverte' ? 'ouverte' : 'faite';
  // 0.160.0-alpha.1 : contrôle de remise en service, nettoyage à faire ensuite, relevé du compteur (absents = gardés, vides = retirés)
  const RM = s.remise === undefined || statut === 'ouverte' ? null : maintRemiseNorm(db, s.remise, s); if (RM && RM.msg) return fail(RM.msg, { champ: RM.champ });
  const NT = s.nettoyage === undefined ? null : { v: s.nettoyage && s.nettoyage.actionId ? { actionId: s.nettoyage.actionId } : null }; if (NT && NT.v && !((db.lists && db.lists.actionsHygiene) || []).some((a) => a && a.id === NT.v.actionId)) return fail('Action de nettoyage inconnue.', { champ: 'nettoyage' });
  const releve = s.compteur !== undefined && s.compteur !== null && s.compteur !== '';
  if (releve) { if (!s.equipementId) return fail('Choisissez l’équipement dont le compteur est relevé.', { champ: 'equipementId' }); const c = maintReleveControle(db, s.equipementId, { date: s.date, valeur: s.compteur, raz: !!s.compteurRaz }, id ? { source: 'intervention', id } : null); if (c) return fail(c.msg, { champ: 'compteur' }); }
  if (statut === 'ouverte' && !String(s.probleme || '').trim()) return fail('Décrivez la panne ou le dysfonctionnement.');
  const ids = Array.isArray(s.operateurs) ? operateursValides(db, s.operateurs) : [];
  const T = (k, m) => String((s && s[k]) || '').trim().slice(0, m);
  const item = { date: s.date, entreeId: s.entreeId || '', equipementId: s.equipementId || '', libelle: T('libelle', 120), type: s.type, statut, probleme: T('probleme', 400), interventions: T('interventions', 800), intervenant: T('intervenant', 120), resultat: MAINT_RESULTATS.some((r) => r[0] === s.resultat) ? s.resultat : statut === 'ouverte' ? 'hors_service' : 'conforme', notes: T('notes', 600), ...(ids.length ? { operateurs: ids } : {}) };
  if (!Array.isArray(db.maintenance)) db.maintenance = [];
  if (P) item.produits = P.lignes;
  let x;
  if (id) { x = db.maintenance.find((y) => y.id === id); if (!x) return fail('Intervention introuvable.'); Object.assign(x, item); if (!ids.length) delete x.operateurs; if (P && !P.lignes.length) delete x.produits; }
  else { x = { id: nid(db, 'mt'), ...item }; if (P && !P.lignes.length) delete x.produits; db.maintenance.push(x); }
  if (RM) { if (RM.v) x.remise = RM.v; else delete x.remise; }
  if (NT) { if (NT.v && statut !== 'ouverte') x.nettoyage = NT.v; else delete x.nettoyage; }
  if (s.compteur !== undefined) { if (releve) { x.compteur = num(s.compteur); if (s.compteurRaz) x.compteurRaz = true; else delete x.compteurRaz; } else { delete x.compteur; delete x.compteurRaz; } }
  // 0.159.0-alpha.1 : écarts notés (produit non alimentaire sur un matériel en contact avec le vin, revendication, lot périmé)
  { const E = maintProduitEcarts(db, null, x); if (E.length) x.ecarts = E; else delete x.ecarts; }
  // sorties de stock des produits suivis : créées, corrigées ou retirées avec l'intervention
  if (typeof maintInterventionMouvements === 'function' && (P || (avant && Array.isArray(avant.produits)))) { const r = maintInterventionMouvements(db, x, uid); if (!r.ok) return r; }
  return okr({ id: x.id });
}
function maintInterventionDelete(db, id) { const x = (db.maintenance || []).find((y) => y.id === id); if (!x) return fail('Intervention introuvable.'); if (isLocked(db, x.date)) return fail('Intervention verrouillée (campagne figée).'); const docs = (db.docs || []).filter((d) => d.cible && d.cible.type === 'maintenance' && d.cible.id === id).map((d) => d.id); db.maintenance = db.maintenance.filter((y) => y.id !== id); if (docs.length) db.docs = db.docs.filter((d) => !docs.includes(d.id)); if (Array.isArray(db.mouvementsMaintenance)) db.mouvementsMaintenance = db.mouvementsMaintenance.filter((m) => !(m && m.interventionId === id)); /* 0.91.0-alpha.1 : ses sorties de stock partent avec elle */ return okr({ docs }); }
// non-conformité vue et justifiée (motif obligatoire) : elle reste dans l'historique des justifications, plus dans les alertes
// 0.78.0-alpha.2 (audit F05, choix validé) : toute tâche échue (en retard ou non conforme) se clôture avec une raison ; etat gardé pour l'historique
function hygAcquitter(db, cle, s) {
  const motif = String((s && s.motif) || '').trim().slice(0, 300); if (!cle) return fail('Alerte introuvable.'); if (!motif) return fail('Indiquez la raison (ex. nettoyage fait mais non enregistré, cuve neuve…).', { champ: 'motif' });
  if (!Array.isArray(db.hygieneAcquits)) db.hygieneAcquits = []; if (db.hygieneAcquits.some((a) => a.id === cle)) return okr();
  db.hygieneAcquits.push({ id: cle, date: (s && s.date) || todayISO(), par: (s && s.par) || '', motif, msg: String((s && s.msg) || '').slice(0, 300), ...(s && s.etat ? { etat: String(s.etat).slice(0, 20) } : {}) }); return okr();
}
// plusieurs tâches à la fois, même raison (tout ou rien) : T = [{ cle, msg, etat }]
function hygAcquitterLot(db, T, s) {
  const L = (Array.isArray(T) ? T : []).filter((x) => x && x.cle); if (!L.length) return fail('Choisissez au moins une tâche.');
  if (!String((s && s.motif) || '').trim()) return fail('Indiquez la raison (ex. nettoyage fait mais non enregistré, cuve neuve…).', { champ: 'motif' });
  L.forEach((x) => hygAcquitter(db, x.cle, { ...s, msg: x.msg, etat: x.etat })); return okr({ n: L.length });
}
// réglages du plan : actif, mise en place
function planReglages(db, s) {
  if (s.depuis !== undefined) { if (!isoOK(s.depuis)) return fail('Date de mise en place invalide.'); db.settings.planHygieneDepuis = s.depuis; }
  if (s.actif !== undefined) db.settings.planHygieneActif = !!s.actif;
  return okr();
}
// entrée du journal proposée pour une tâche : cible, action, produits du plan (ceux de l'exploitation, du type demandé), ligne du plan
function hygPresetTache(db, x) {
  const e = x && x.entreeId ? planNettoyage(db).find((y) => y.id === x.entreeId) : null; const H = hygListe(db).filter((p) => !p.archive);
  const produits = e ? (e.produits || []).map((p) => { const d = p.produitId ? hygDef(db, p.produitId) : H.find((h) => h.type === p.type); return d ? { produitId: d.id, conc: hasNum(p.conc) ? String(p.conc).replace('.', ',') : '', quantite: '' } : null; }).filter(Boolean) : [];
  return { cibleType: x.cible ? x.cible.type : (x.cibleType || 'contenant'), cibleId: x.cible ? x.cible.id : (x.cibleId || ''), actionId: (e && e.actionId) || x.actionId || '', planId: e ? e.id : (x.planId || ''), ...(produits.length ? { produits } : {}), ...(x.revendication || x.changementRevendication ? { changementRevendication: x.revendication || x.changementRevendication } : {}), ...(e && e.controle && e.controle !== 'aucun' ? { controle: { type: e.controle, resultat: '', valeur: '' } } : {}) };
}
