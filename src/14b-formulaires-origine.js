/* ============ FORMULAIRES D'ORIGINE PAR OPÉRATION (0.96.0-alpha.1 — audit des opérations, lot 2 : constats OP01–OP14) ============
   Avant : un formulaire par comportement (14 opérations « suivi » et 8 « froid » au même formulaire, aides qui promettaient des champs
   absents, durée en jours seulement). Désormais chaque opération du catalogue a son formulaire d'origine, DANS LE CODE (jamais dans la base) :
     FORMULAIRES_ORIGINE[<id du catalogue>] = { champs: { <champ standard>: { vis: 'replie' | 'masque' } }, perso: [<champ d'origine>] }
   - formulaireDe (14) le rend tant que l'opération n'a pas de formulaire personnalisé (entrée dans db.formulaires) : un formulaire déjà
     personnalisé n'est jamais touché ; « Rétablir l'origine » y revient ; l'enregistrer tel quel ne crée aucune entrée ;
   - un champ d'origine est un champ personnalisé comme les autres (mêmes types, mêmes valeurs dans op.champs, lues par toutes les versions),
     marqué origine: true ; replie: true = rangé dans « Plus de relevés » ; type 'duree' = nombre + unité (min, h, j) ;
     planifier: '<opération>' sur une date = case « Planifier … à cette date » (opération à réaliser, jamais sans accord) ;
   - identifiants stables (lettre o + nom) : le même champ garde son identifiant d'une opération à l'autre (fiches : clé cf<id>).
   Tout reste réglable dans Paramètres › Opérations › Formulaire (affiché, replié, masqué, obligatoire, libellé, retrait). */
const foN = (id, label, unite, o) => ({ id, label, type: 'nombre', ...(unite ? { unite } : {}), ...(o || {}) });
const foD = (id, label, unites, o) => ({ id, label, type: 'duree', unites, unite: unites[0], ...(o || {}) });
const foL = (id, label, options, o) => ({ id, label, type: 'liste', options, ...(o || {}) });
const foC = (id, label, o) => ({ id, label, type: 'ouinon', ...(o || {}) });
const foT = (id, label, o) => ({ id, label, type: 'texte', ...(o || {}) });
const foJ = (id, label, o) => ({ id, label, type: 'date', ...(o || {}) });
const FO_R = { replie: true };
// champs partagés par plusieurs opérations
const FO_DEBUT = foJ('odebut', 'Début le', FO_R); const FO_FIN = foJ('ofin', 'Fin le', FO_R);
const FO_TURB_AV = foN('oturbav', 'Turbidité avant', 'NTU', FO_R); const FO_TURB_AP = foN('oturbap', 'Turbidité après', 'NTU');
const FO_O2_AV = foN('oo2av', 'Oxygène dissous avant', 'mg/L', FO_R); const FO_O2_AP = foN('oo2ap', 'Oxygène dissous après', 'mg/L', FO_R);
const FO_PH_AV = foN('ophav', 'pH avant', '', { ...FO_R, dec: 2 }); const FO_PH_AP = foN('ophap', 'pH après', '', { ...FO_R, dec: 2 });
const FO_AT_AV = foN('oatav', 'Acidité totale avant', 'g/L H₂SO₄', FO_R); const FO_AT_AP = foN('oatap', 'Acidité totale après', 'g/L H₂SO₄', FO_R);
const FO_SOUTIRAGE = foJ('osoutirage', 'Soutirage prévu le', { planifier: 'soutirage', aide: 'Fin du contact : la colle et ses dépôts sont séparés du vin par un soutirage.' });
const FO_TRANSPORTEUR = foT('otransporteur', 'Transporteur'); const FO_IMMAT = foT('oimmat', 'Immatriculation du véhicule');
const FO_TAV = foN('otav', 'TAV', '% vol.', { min: 0, max: 100 });
const FO_DOC = foL('odocument', 'Document d’accompagnement', ['DAE', 'DSA', 'Document simplifié (droits acquittés)', 'Sans document']);
const FO_TEST_TARTRIQUE = foL('otesttartre', 'Test de stabilité tartrique', ['Non réalisé', 'Stable', 'Instable']);
const FO_MASQUE = { vis: 'masque' }; const FO_REPLIE = { vis: 'replie' };
const FORMULAIRES_ORIGINE = {
  /* ---------- vendange & moûts ---------- */
  debourbage: { perso: [foD('oduree', 'Durée du débourbage', ['h', 'j']), foN('otempmout', 'Température du moût', '°C'), foN('oturbclair', 'Turbidité du moût clair', 'NTU')] },
  filtration_bourbes: { perso: [foL('ofiltrebourbes', 'Matériel', ['Filtre rotatif sous vide', 'Filtre-presse', 'Filtre tangentiel', 'Autre']), foN('oturbclair', 'Turbidité du jus clair', 'NTU'), foD('oduree', 'Durée', ['h', 'min'], FO_R)] }, // 0.170.0-alpha.1
  debourbage_froid: { perso: [foD('oduree', 'Durée du débourbage', ['h', 'j']), foN('otempmout', 'Température du moût', '°C'), foN('oturbclair', 'Turbidité du moût clair', 'NTU')] },
  flottation: { perso: [foL('ogaz', 'Gaz de flottation', ['Azote', 'Air', 'Oxygène']), foN('oturbclair', 'Turbidité du moût clair', 'NTU'), foD('oduree', 'Durée', ['min', 'h'], FO_R)] },
  enzymage: { champs: { prepUses: FO_MASQUE }, perso: [foD('oduree', 'Durée de contact', ['h', 'j'], FO_R), foN('otemp', 'Température', '°C', FO_R)] },
  maceration: { perso: [foD('oduree', 'Durée de macération', ['j', 'h']), FO_DEBUT, FO_FIN] },
  saignee: { perso: [foD('oduree', 'Durée de contact avant la saignée', ['h', 'j'])] },
  eraflage: { champs: { densite: FO_MASQUE, tempC: FO_MASQUE, lignes: FO_REPLIE }, perso: [foL('oeraflage', 'Éraflage', ['Total', 'Partiel', 'Aucun (vendange entière)']), foN('oentiere', 'Vendange entière gardée', '%', { min: 0, max: 100 }), foL('ofoulage', 'Foulage', ['Aucun', 'Léger', 'Complet'])] },
  mpf_froid: { perso: [foL('omodefroid', 'Refroidissement', ['Groupe de froid', 'Glace carbonique', 'Échangeur'], FO_R), FO_DEBUT, FO_FIN] },
  mac_carbonique: { perso: [foD('oduree', 'Durée de macération', ['j', 'h']), foC('oco2', 'Cuve saturée de CO₂'), FO_DEBUT, FO_FIN] },
  mac_semi_carbonique: { perso: [foD('oduree', 'Durée de macération', ['j', 'h']), FO_DEBUT, FO_FIN] },
  thermovinification: { champs: { jours: FO_MASQUE }, perso: [foD('oduree', 'Durée du chauffage', ['min', 'h'])] },
  flash_detente: { champs: { jours: FO_MASQUE }, perso: [foD('oduree', 'Durée du chauffage', ['min', 'h']), foN('ovide', 'Niveau de vide', 'mbar', FO_R)] },
  /* ---------- vinification ---------- */
  levurage: { perso: [foL('omodelevurage', 'Mode d’ensemencement', ['Levures sèches réhydratées', 'Levain (pied de cuve)', 'Ensemencement direct'], FO_R), foN('otempmout', 'Température du moût', '°C', FO_R)] },
  nutrition: { champs: { prepUses: FO_MASQUE }, perso: [foL('omoment', 'Moment de l’ajout', ['Au levurage', 'Début de FA', 'Tiers de FA', 'Mi-FA'], FO_R), foN('oazote', 'Azote assimilable mesuré', 'mg/L', FO_R)] },
  remontage: { perso: [foD('oduree', 'Durée', ['min', 'h']), foN('ovolremonte', 'Volume remonté', 'hL'), foL('oaeration', 'Aération', ['Sans aération (fermé)', 'À l’air', 'Avec apport d’oxygène'])] },
  delestage: { perso: [foD('oduree', 'Durée', ['min', 'h']), foN('ovoldeleste', 'Volume délesté', 'hL'), foD('oegouttage', 'Égouttage du marc', ['min', 'h'], FO_R), foC('oaere', 'Avec aération', FO_R)] },
  pigeage: { perso: [foD('oduree', 'Durée', ['min', 'h']), foL('omodepigeage', 'Mode de pigeage', ['Manuel', 'Mécanique (pigeur)', 'Pneumatique']), foN('opassages', 'Nombre de passages', '', FO_R)] },
  mfc: { perso: [FO_DEBUT, FO_FIN] },
  arret_fermentation: { perso: [foN('odensitearret', 'Densité à l’arrêt', '', { dec: 4 }), foN('osucres', 'Sucres résiduels visés', 'g/L'), FO_DEBUT, FO_FIN] },
  rechauffage: { perso: [foL('omodechauffe', 'Mode de chauffage', ['Drapeau', 'Thermorégulation de la cuve', 'Échangeur', 'Chauffage du local'], FO_R), FO_DEBUT, FO_FIN] },
  ensemencement_fml: { perso: [foL('omodefml', 'Mode d’ensemencement', ['Co-inoculation', 'Séquentiel (après la FA)', 'Pied de cuve']), foN('otempvin', 'Température du vin', '°C', FO_R), foN('omalique', 'Acide malique', 'g/L', FO_R)] },
  fin_fa: { perso: [foN('odensite', 'Densité relevée', '', { ...FO_R, dec: 4 }), foN('osucres', 'Sucres résiduels', 'g/L', FO_R)] },
  fin_fml: { perso: [foN('omalique', 'Acide malique', 'g/L', FO_R)] },
  sulfitage: { champs: { prepUses: FO_MASQUE }, perso: [foN('oso2av', 'SO₂ libre avant', 'mg/L', FO_R), foN('oso2vise', 'SO₂ libre visé', 'mg/L', FO_R)] },
  acidification: { champs: { prepUses: FO_MASQUE }, perso: [FO_AT_AV, FO_PH_AV, FO_AT_AP, FO_PH_AP] },
  desacidification: { champs: { prepUses: FO_MASQUE }, perso: [FO_AT_AV, FO_PH_AV, FO_AT_AP, FO_PH_AP] },
  /* ---------- mouvements de vin ---------- */
  soutirage: { perso: [foL('oair', 'Contact avec l’air', ['À l’abri de l’air', 'À l’air (aération)'], FO_R)] },
  /* ---------- élevage & stabilisation ---------- */
  batonnage: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE }, perso: [foD('oduree', 'Durée', ['min', 'h']), foL('omodebatonnage', 'Mode', ['Canne (bâton)', 'Pompe', 'Agitateur', 'Roulage du fût', 'Gaz'])] },
  elevage_bois: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE }, perso: [foL('oniveau', 'Niveau du fût', ['Plein', 'Léger creux', 'Creux important']), foC('oouillage', 'Ouillage à prévoir'), foN('oso2libre', 'SO₂ libre mesuré', 'mg/L', FO_R)] },
  elevage_voile: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE }, perso: [foL('ovoile', 'État du voile', ['Absent', 'En formation', 'Mince', 'Épais', 'Tombé']), foN('ocreux', 'Creux', 'cm'), foN('oethanal', 'Éthanal', 'mg/L', FO_R)] },
  micro_oxygenation: { champs: { densite: FO_MASQUE }, perso: [foN('odoseo2', 'Dose d’oxygène', 'mL/L/mois'), foD('oduree', 'Durée', ['j', 'h']), foN('oo2', 'Oxygène dissous', 'mg/L', FO_R), FO_DEBUT, FO_FIN] },
  degustation: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE, lignes: FO_MASQUE } },
  // 0.200.0-alpha.1 : pesée (onglet Pressoir) — champs peu utilisés rangés dans « Plus de champs » ; un formulaire déjà personnalisé n'est pas touché
  pesee: { champs: { balanceId: FO_REPLIE, heureCueillette: FO_REPLIE, ref: FO_REPLIE, operateurs: FO_REPLIE, notes: FO_REPLIE } },
  inertage: { champs: { lignes: FO_REPLIE, prepUses: FO_MASQUE }, perso: [foL('ogaz', 'Gaz', ['Azote', 'CO₂', 'Mélange azote – CO₂', 'Argon', 'Glace carbonique']), foL('omodeinertage', 'Mode', ['Ciel de cuve', 'Barbotage (désoxygénation)', 'Contenant vide avant remplissage', 'Poussée au gaz']), foD('oduree', 'Durée', ['min', 'h'], FO_R), FO_O2_AV, FO_O2_AP, foN('oco2av', 'CO₂ dissous avant', 'mg/L', { min: 0, replie: true }), foN('oco2ap', 'CO₂ dissous après', 'mg/L', { min: 0, replie: true })] },
  collage: { champs: { prepUses: FO_MASQUE }, perso: [foD('oduree', 'Durée de contact prévue', ['j', 'h']), FO_SOUTIRAGE, foC('oessai', 'Essai de collage réalisé', FO_R), foL('oincorporation', 'Incorporation', ['Au remontage', 'À la pompe doseuse', 'Raccord de collage (venturi)', 'Au bâton'], FO_R), foL('otestproteique', 'Test de stabilité protéique', ['Non réalisé', 'Test à la chaleur', 'Bentotest', 'Autre'], FO_R)] },
  froid: { perso: [foL('omethodefroid', 'Méthode', ['Stabulation longue au froid', 'Contact (ensemencement en crème de tartre)', 'En continu (échangeur)']), FO_TEST_TARTRIQUE, foN('ocreme', 'Crème de tartre', 'g/hL', FO_R), FO_DEBUT, FO_FIN] },
  stab_tartrique: { champs: { prepUses: FO_MASQUE }, perso: [FO_TEST_TARTRIQUE, foL('omethodetest', 'Méthode du test', ['Test au froid', 'Mini-contact', 'Degré d’instabilité tartrique (DIT)'], FO_R)] },
  stab_electrodialyse: { champs: { methodeId: FO_MASQUE }, perso: [foN('odesionisation', 'Taux de désionisation', '%', { min: 0, max: 100 }), foN('oconductav', 'Conductivité avant', 'µS/cm', FO_R), foN('oconductap', 'Conductivité après', 'µS/cm', FO_R), FO_TEST_TARTRIQUE] },
  stab_cations: { champs: { methodeId: FO_MASQUE }, perso: [foN('oparttraitee', 'Part du volume traitée', '%', { min: 0, max: 100 }), FO_PH_AV, FO_PH_AP, FO_TEST_TARTRIQUE] },
  stab_proteique: { champs: { prepUses: FO_MASQUE }, perso: [foL('otestproteique', 'Test de stabilité protéique', ['Non réalisé', 'Test à la chaleur', 'Bentotest', 'Autre']), foD('oduree', 'Durée de contact prévue', ['j', 'h']), FO_SOUTIRAGE] },
  filtration: { perso: [foN('oseuil', 'Seuil de filtration', 'µm'), FO_TURB_AV, FO_TURB_AP, foL('ointegrite', 'Test d’intégrité', ['Non réalisé', 'Conforme', 'Non conforme'], FO_R), foN('ocolmatage', 'Indice de colmatage', '', FO_R), foN('opression', 'Pression en fin de cycle', 'bar', FO_R)] },
  centrifugation: { champs: { methodeId: FO_MASQUE }, perso: [foN('odebit', 'Débit', 'hL/h'), FO_TURB_AV, FO_TURB_AP] },
  /* ---------- contrôles & mesures ---------- */
  jaugeage: { perso: [foL('omethodejauge', 'Méthode de mesure', ['Barème de jaugeage', 'Compteur volumétrique', 'Pesée', 'Niveau (flotteur, sonde)'], FO_R), foN('otempvin', 'Température du vin', '°C', FO_R)] },
  /* ---------- tirage & bouteilles ---------- */
  remuage: { perso: [foL('omoderemuage', 'Méthode', ['Gyropalette', 'Pupitres (à la main)', 'Autre']), foT('oprogramme', 'Programme'), foD('oduree', 'Durée du cycle', ['j', 'h'])] },
  degorgement: { perso: [foL('omethodedeg', 'Méthode', ['À la glace (col gelé)', 'À la volée']), foC('ojetting', 'Jetting', FO_R), foN('opressiondeg', 'Pression contrôlée', 'bar', FO_R), foN('oniveaudeg', 'Niveau de remplissage contrôlé', 'mm', FO_R)] }, // 0.104.0-alpha.1 : les bouteilles écartées sont un vrai champ du dégorgement (par motif, sorties du stock) — plus un simple relevé
  transvasage: { perso: [foL('omethodedeg', 'Méthode', ['À la glace (col gelé)', 'À la volée']), foC('ojetting', 'Jetting', FO_R), foN('opressiondeg', 'Pression contrôlée', 'bar', FO_R)] },
  /* 0.103.0-alpha.1 (lot 6) : étapes de cave sur des bouteilles, sorties sur lattes */
  mise_lattes: { perso: [foL('omodelattes', 'Rangement sur lattes', ['Sur lattes (entreillage)', 'En caisses-palettes', 'Autre'])] },
  poignettage: { perso: [foL('omodepoignettage', 'Méthode de poignettage', ['À la main', 'Mécanique (caisses retournées)', 'Autre'])] },
  mise_pointes: { perso: [foL('omodepointes', 'Rangement sur pointes', ['En masse', 'En caisses-palettes', 'Sur pupitres', 'Autre'])] },
  // 0.146.0-alpha.1 : caisses et pupitres (le rangement lui-même est un champ propre de l'étape)
  mise_pupitre: { perso: [foL('oremuagepupitre', 'Remuage prévu', ['À la main', 'Autre'])] },
  mise_caisse: { perso: [foT('oetiquettecaisse', 'Repère des caisses')] },
  mise_gyropalette: { perso: [foN('ocaissesgyro', 'Caisses par gyropalette', '', { min: 0 })] },
  controle_mousse: { perso: [foN('opressionmousse', 'Pression dans le flacon', 'bar', { min: 0 }), foN('otempmousse', 'Température de la mesure', '°C'), foN('osucresres', 'Sucres résiduels', 'g/L', { min: 0 }), foN('otemoins', 'Flacons contrôlés', '', { min: 0 }), foL('omesuremousse', 'Appareil de mesure', ['Aphromètre', 'Capsule à manomètre', 'Autre'], FO_R)] },
  prelevement_bouteilles: { perso: [foL('ousageprel', 'Destination du prélèvement', ['Dégustation', 'Laboratoire', 'Œnothèque', 'Échantillon commercial', 'Autre'])] },
  vente_lattes: { perso: [FO_DOC, { ...FO_TRANSPORTEUR, replie: true }] },
  /* ---------- 0.113.0-alpha.1 (audit des opérations, lot 5) : opérations ajoutées ---------- */
  tri_vendange: { champs: { densite: FO_MASQUE, tempC: FO_MASQUE, lignes: FO_REPLIE }, perso: [foL('omodetri', 'Méthode de tri', ['Table de tri manuelle', 'Tri optique', 'Tri densimétrique', 'À la vigne']), foN('oecarte', 'Vendange écartée', '%', { min: 0, max: 100 }), foN('okgecartes', 'Kilos écartés', 'kg', { ...FO_R, min: 0 })] },
  mac_pelliculaire: { champs: { densite: FO_MASQUE }, perso: [foD('oduree', 'Durée de macération', ['h', 'j']), foC('oprotection', 'Sous protection (CO₂, azote)', FO_R)] },
  stabulation: { champs: { jours: FO_MASQUE }, perso: [foD('oduree', 'Durée de stabulation', ['j', 'h']), foN('oremises', 'Remises en suspension par jour', '', { min: 0 }), foN('oturbclair', 'Turbidité du moût clair', 'NTU', FO_R), FO_DEBUT, FO_FIN] },
  hyperoxygenation: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE }, perso: [foN('odoseo2mg', 'Dose d’oxygène', 'mg/L', { min: 0 }), foL('omodeoxy', 'Méthode', ['Injection d’oxygène pur', 'Remontage à l’air', 'Débourbage aéré'])] },
  mac_blancs: { perso: [foD('oduree', 'Durée de macération', ['j', 'h']), FO_DEBUT, FO_FIN] },
  cryoextraction: { perso: [foN('otempcryo', 'Température des raisins', '°C'), foD('oduree', 'Durée du refroidissement', ['h', 'j']), foN('osucresmout', 'Sucres du moût obtenu', 'g/L', { min: 0 })] },
  concentration_mout: { champs: { methodeId: FO_MASQUE }, perso: [foL('oprocedeconc', 'Procédé', ['Osmose inverse', 'Évaporation sous vide', 'Cryoconcentration']), foN('otapav', 'TAV en puissance avant', '% vol.', { min: 0, max: 100 }), foN('otapap', 'TAV en puissance après', '% vol.', { min: 0, max: 100 })] },
  aeration_fa: { perso: [foL('omomentaer', 'Moment', ['Début de FA', 'Tiers de FA', 'Mi-FA', 'Fin de FA']), foL('omodeaer', 'Méthode', ['Remontage à l’air', 'Cliquage (injection)', 'Délestage aéré']), foN('odoseo2mg', 'Dose d’oxygène', 'mg/L', { ...FO_R, min: 0 })] },
  refroidissement: { champs: { jours: FO_MASQUE }, perso: [foN('oconsigne', 'Température de consigne', '°C'), foL('omodefroidir', 'Mode', ['Drapeau', 'Double paroi', 'Échangeur', 'Glace carbonique']), foD('oduree', 'Durée', ['h', 'j'], FO_R)] },
  reprise_fermentation: { perso: [foN('odensitedep', 'Densité au départ', '', { dec: 4 }), foL('omodereprise', 'Méthode', ['Levain de reprise (pied de cuve)', 'Levures adaptées', 'Écorces de levures puis levurage']), foN('osucres', 'Sucres résiduels', 'g/L', FO_R)] },
  co_inoculation: { perso: [foL('omomentcoi', 'Moment', ['Avec les levures', '24 à 48 h après le levurage', 'Début de FA']), foN('omalique', 'Acide malique', 'g/L', FO_R)] },
  elevage_lies: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE }, perso: [foL('otypelies', 'Lies', ['Lies fines', 'Lies totales']), foL('ocontenantlies', 'Contenant', ['Cuve', 'Fût', 'Œuf béton', 'Amphore', 'Autre'], FO_R), FO_DEBUT, FO_FIN] },
  cliquage: { champs: { densite: FO_MASQUE }, perso: [foN('odoseo2mg', 'Dose d’oxygène', 'mg/L', { min: 0 }), foD('oduree', 'Durée', ['min', 'h'], FO_R), foN('oo2', 'Oxygène dissous', 'mg/L', FO_R)] },
  elevage_oxydatif: { champs: { densite: FO_MASQUE, tempC: FO_REPLIE }, perso: [foL('ocontenantox', 'Contenant', ['Fût en vidange', 'Bonbonne', 'Demi-muid', 'Autre']), foC('osoleil', 'Exposé au soleil et aux intempéries', FO_R), FO_DEBUT] },
  ajustement_co2: { champs: { lignes: FO_REPLIE, prepUses: FO_MASQUE }, perso: [foN('oco2av', 'CO₂ dissous avant', 'mg/L', { min: 0 }), foN('oco2ap', 'CO₂ dissous après', 'mg/L', { min: 0 }), FO_O2_AV, FO_O2_AP] },
  charbon: { champs: { prepUses: FO_MASQUE }, perso: [foD('oduree', 'Durée de contact', ['h', 'j']), foL('obutcharbon', 'But', ['Décoloration', 'Défaut (goût, odeur)', 'Autre'], FO_R)] },
  traitement_cuivre: { champs: { prepUses: FO_MASQUE }, perso: [foL('odefaut', 'Défaut traité', ['Goût de réduit (sulfure d’hydrogène)', 'Mercaptans', 'Autre']), foC('oessaicuivre', 'Essai au laboratoire réalisé', FO_R), foN('ocuivreres', 'Cuivre résiduel', 'mg/L', FO_R)] },
  stab_microbio: { champs: { prepUses: FO_MASQUE }, perso: [foL('ocible', 'Micro-organisme visé', ['Brettanomyces', 'Bactéries lactiques', 'Levures de refermentation', 'Autre']), foN('opopulation', 'Population avant traitement', 'UFC/mL', FO_R)] },
  flash_pasteurisation: { champs: { jours: FO_MASQUE }, perso: [foN('odureesec', 'Durée du chauffage', 's', { min: 0 }), foN('otempsortie', 'Température de sortie', '°C', FO_R)] },
  tanisage: { champs: { prepUses: FO_MASQUE }, perso: [foL('obuttanin', 'But', ['Protection contre l’oxydation', 'Structure', 'Stabilisation de la couleur', 'Collage'])] },
  gomme_arabique: { champs: { prepUses: FO_MASQUE }, perso: [foC('oavantmise', 'Juste avant la mise'), foN('ocolmatage', 'Indice de colmatage', '', FO_R)] },
  reduction_av: { champs: { methodeId: FO_MASQUE }, perso: [foN('oavav', 'Acidité volatile avant', 'g/L H₂SO₄', { min: 0 }), foN('oavap', 'Acidité volatile après', 'g/L H₂SO₄', { min: 0 }), foN('ovoltraite', 'Volume traité', 'hL', FO_R)] },
  desalcoolisation: { champs: { methodeId: FO_MASQUE }, perso: [foL('oprocede', 'Procédé', ['Osmose inverse', 'Distillation sous vide', 'Colonne à cônes rotatifs', 'Autre']), foL('otypedesalc', 'Désalcoolisation', ['Partielle', 'Totale']), foN('otavav', 'TAV avant', '% vol.', { min: 0, max: 100 }), foN('otavap', 'TAV après', '% vol.', { min: 0, max: 100 }), foT('oprestataire', 'Prestataire', FO_R)] },
  /* ---------- 0.204.0-alpha.1 (audit L6c-21) ---------- */
  edulcoration: { perso: [foN('osucresav', 'Sucres avant', 'g/L', { min: 0 }), foN('osucresap', 'Sucres après', 'g/L', { min: 0 })] },
  gazeification: { champs: { prepUses: FO_MASQUE }, perso: [foL('oproduitgaz', 'Produit obtenu', ['Vin pétillant gazéifié (1 à 2,5 bar)', 'Vin mousseux gazéifié (3 bar et plus)']), foN('opressiongaz', 'Pression à 20 °C', 'bar', { min: 0, max: 12 })] },
  destruction: { champs: { ref: FO_REPLIE }, perso: [foL('ocausedest', 'Cause', ['Vin altéré', 'Non conforme', 'Décision de l’administration', 'Autre']), foT('oattestation', 'N° de l’attestation de destruction', FO_R)] },
  vinaigrerie: { perso: [FO_DOC, { ...FO_TRANSPORTEUR, replie: true }, { ...FO_TAV, replie: true }] },
  consommation_interne: { champs: { ref: FO_MASQUE, destinataire: FO_MASQUE } },
  envoi_prestation: { perso: [foL('otravail', 'Travail demandé', ['Filtration', 'Mise en flacons', 'Stabilisation', 'Désalcoolisation', 'Autre']), foJ('oretour', 'Retour prévu le'), { ...FO_DOC, replie: true }] },
  /* ---------- sorties de cave ---------- */
  sortie: { perso: [FO_DOC, FO_TRANSPORTEUR, FO_IMMAT, FO_TAV, foT('oaccise', 'N° d’accise du destinataire', FO_R), foT('oscelles', 'N° des scellés', FO_R)] },
  distillerie: { perso: [foL('odestination', 'Livré à', ['Distillerie', 'Vinaigrerie']), foL('onature', 'Nature du produit', ['Vin', 'Lies', 'Bourbes']), FO_TAV, { id: 'oalcoolpur', label: 'Alcool pur', type: 'calcul', formule: 'volume * otav / 100', unite: 'hL AP', dec: 2 }, { ...FO_DOC, options: ['MVV', ...FO_DOC.options], replie: true } /* 0.170.0-alpha.1 : MVV des lies et des bourbes */, { ...FO_TRANSPORTEUR, replie: true }] },
  echantillon: { perso: [foL('oobjet', 'Objet du prélèvement', ['Analyse au laboratoire', 'Concours', 'Client, courtier', 'Dégustation interne', 'Agrément, contrôle']), foN('onbech', 'Nombre d’échantillons', '', { min: 0 })] },
  perte: { champs: { ref: FO_MASQUE, destinataire: FO_MASQUE }, perso: [foL('ocause', 'Cause', ['Fuite', 'Casse', 'Débordement', 'Vin altéré détruit', 'Autre']), foC('odeclaree', 'Perte déclarée (douane, assurance)', FO_R)] },
};
// code des formules = identifiant (stable, jamais renommé par un autre champ) ; marque « d'origine »
const FORMULAIRES_ORIGINE_NORM = {};
function formulaireOrigine(catId) {
  if (!Object.prototype.hasOwnProperty.call(FORMULAIRES_ORIGINE, catId)) return null;
  if (!FORMULAIRES_ORIGINE_NORM[catId]) {
    const src = FORMULAIRES_ORIGINE[catId]; const cat = DEFAULT_OPERATIONS().find((x) => x.id === catId); const type = cat ? cat.base : catId;
    const rp = formulairePersoNorm(type, (src.perso || []).map((p) => ({ ...p, code: p.code || p.id, origine: true })));
    FORMULAIRES_ORIGINE_NORM[catId] = { id: catId, champs: formulaireChampsNorm(type, src.champs || {}), perso: rp.perso || [], erreur: rp.msg || '' };
  }
  const o = FORMULAIRES_ORIGINE_NORM[catId]; return { id: catId, champs: clone(o.champs), perso: clone(o.perso) };
}
const formulaireAOrigine = (catId) => Object.prototype.hasOwnProperty.call(FORMULAIRES_ORIGINE, catId);
// réglages (déjà normalisés) identiques au formulaire d'origine de l'opération ?
const foCle = (champs, perso) => JSON.stringify([Object.keys(champs || {}).sort().map((k) => [k, champs[k]]), perso || []]);
function formulaireEgalOrigine(catId, champs, perso) { const o = formulaireOrigine(catId); return !!o && foCle(o.champs, o.perso) === foCle(champs, perso); }
// champs d'origine absents d'un formulaire personnalisé (proposés par « ＋ Champs d'origine » dans l'éditeur) : ni même identifiant, ni même nom
function formulaireOrigineManquants(catId, perso) {
  const o = formulaireOrigine(catId); if (!o) return [];
  const ids = new Set((perso || []).map((p) => p && p.id)); const noms = new Set((perso || []).map((p) => norm((p && p.label) || '')));
  return o.perso.filter((p) => !ids.has(p.id) && !noms.has(norm(p.label)));
}
// [identifiant, libellé] de tous les champs d'origine (fiches à imprimer : une donnée pré-remplie par champ)
// (un champ partagé sous plusieurs noms — « Durée », « Durée de contact »… — porte ici le plus court)
function formulairesOrigineChamps() { const m = new Map(); Object.keys(FORMULAIRES_ORIGINE).forEach((k) => { ((formulaireOrigine(k) || {}).perso || []).forEach((p) => { const a = m.get(p.id); if (!a || p.label.length < a.length) m.set(p.id, p.label); }); }); return [...m.entries()]; }
// champs personnalisés affichés d'emblée, et repliés (« Plus de relevés ») — un champ replié déjà rempli reste dans le bloc replié, ouvert
const persoVisibles = (defs) => (defs || []).filter((d) => !d.replie);
const persoReplies = (defs) => (defs || []).filter((d) => d.replie);
const persoReplieRempli = (defs, fv) => persoReplies(defs).some((d) => !cpVide(d, (fv || {})[d.id]));
/* ---------- planifier depuis une date du formulaire (collage : soutirage prévu) ---------- */
// dates du formulaire qui proposent une opération à réaliser : [{ d, date, catId, coche }] — cochée d'office dès que la date est saisie
function planifsDuFormulaire(db, perso, fv) {
  return (perso || []).filter((d) => d.type === 'date' && d.planifier && opDef(db, d.planifier)).map((d) => { const date = (fv || {})[d.id]; const c = (fv || {})[cpClePlan(d.id)]; return { d, date: isoOK(date) ? date : '', catId: d.planifier, coche: isoOK(date) && c !== false }; });
}
// opérations à réaliser créées avec l'opération enregistrée (une par date cochée) : même portion, liées à l'opération d'origine
function planifsEnregistrer(db, perso, fv, op) {
  const ids = []; if (!op || !op.portionId) return okr({ ids });
  for (const x of planifsDuFormulaire(db, perso, fv).filter((y) => y.coche)) {
    if (x.date < op.date) return fail(`« ${x.d.label} » : la date est avant celle de l’opération.`, { champ: `perso:${x.d.id}` });
    const cat = opDef(db, x.catId); const type = cat.base || x.catId; const src = opDef(db, op.sousType || op.type) || {};
    const r = previsionSave(db, { type, date: x.date, f: { date: x.date, portionId: op.portionId, ...(x.catId !== type ? { sousType: x.catId } : {}), planifieDe: op.id }, resume: `${cat.label} — après « ${src.label || OP_LABELS[op.type] || op.type} » du ${fmtDate(op.date)}` }, null);
    if (!r.ok) return r; ids.push(r.id);
  }
  return okr({ ids });
}
