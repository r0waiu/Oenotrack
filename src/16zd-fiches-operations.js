/* ============ FICHES D'ENREGISTREMENT POUR TOUTES LES OPÉRATIONS (0.74.0-alpha.1) ============
   Demande de l'exploitation : étendre les fiches d'enregistrement préremplies (46-fiches.jsx) à toutes les opérations, même architecture
   (modèle = en-tête, champs « Libellé {clé} », tableaux à colonnes « {clé} » préremplies, sous-colonnes « prévu / relevé »), même
   préremplissage et même ligne graphique. Choix validés :
   - « un modèle par opération » : chaque opération du catalogue d'origine reçoit son propre modèle (`op-<id du catalogue>`, titre =
     nom de l'opération, préfixe propre), sauf celles qui en avaient déjà un (pesée, pressurage, entrée de moûts, débourbage, soutirage et
     transfert, assemblage, ajout d'intrants, levurage, préparation, froid, filtration, suivi, jaugeage, tirage, dégorgement, sorties,
     changement de stade) ; un modèle d'origine personnalisé par l'exploitation reste utilisé pour les opérations qu'il couvrait tant que
     le modèle propre à l'opération n'a pas été personnalisé (rien ne change sur une fiche déjà réglée) ;
   - saisies hors du journal : hygiène et nettoyage (modèle « Nettoyage et désinfection » désormais prérempli), habillage, mise en
     carton, régularisation de stock et inventaire des intrants, intervention de maintenance, mouvement d'un produit de maintenance ;
   - « tour de chai » : remontage, pigeage, délestage, bâtonnage, macérations — la cuve de l'opération d'abord, puis toutes les autres
     cuves en fermentation ou en macération ;
   - impression depuis les formulaires (brouillon : `ficheBrouillon`, la saisie est simulée sur une copie, rien n'est enregistré) et
     depuis les listes (plusieurs éléments regroupés par modèle, comme les opérations).
   Moteur sans interface (testable en Node) : modèles (`FICHE_MODELES_OPS`), préremplissages (`ficheLignesOps`), champs (`ficheChampOps`),
   sources hors opérations (`ficheEntiteEtat`, `ficheEntiteNom`). Les fiches imprimées gardent ces sources dans `fiches[].entites`
   (champ nouveau : une version antérieure l'ignore et ne plante pas en réimprimant). */

const fcPr = (t, k, s = 'relevé') => `${t}\n  prévu${k ? ` {${k}}` : ''}\n  ${s}`; // colonne « prévu / relevé » (comme pr2)
const fcCols = (L) => L.filter(Boolean).join('\n');
const FICHE_OPS_COMMUNS = ['Date {date}', 'Opérateur(s) {operateurs}'];

// préremplissages ajoutés (choix « Pré-remplir à partir de » de l'éditeur des modèles)
const FICHE_OPS_FILLS = {
  cuvaison: 'Tour de chai (la cuve + les cuves en fermentation ou en macération)', cuve: 'Cuve(s) de l’opération',
  reprise: 'Réception de vin / reprise (un contenant par ligne)', levain: 'Suivi du levain ou du pied de cuve', mutage: 'Mutage (cuve, alcool, TAV)',
  cuveClose: 'Cuve close (pression, température, densité)', mise: 'Mise en flacons : cuves de départ', formats: 'Mise en flacons : formats et cols',
  hygiene: 'Hygiène : une ligne par cible et par action', habillage: 'Habillage ou mise en carton', regul: 'Régularisation de stock',
  stockIntrants: 'Inventaire des intrants (lots fournisseurs en stock)', maintenance: 'Intervention de maintenance', mouvMaint: 'Mouvement d’un produit de maintenance', mouvHyg: 'Réception ou mouvement d’un produit d’hygiène', maintRemise: 'Contrôle de remise en service (un point par ligne)', maintProduits: 'Produits de maintenance de l’intervention', // 0.182.0-alpha.1
  casse: 'Casse sur lattes (lot, format, flacons)', // 0.88.0-alpha.1
  releves: 'Champs du formulaire (une ligne par opération)', moutChamps: 'Champs du formulaire de chaque moût (une ligne par moût)', // 0.179.0-alpha.1 (16zda)
};
// clés des colonnes préremplies, par préremplissage : [clé, libellé]
const FICHE_OPS_KEYS = {
  releves: [['cuve', 'Cuve'], ['code', 'Lot'], ['ech', 'Case à cocher ☐']], moutChamps: [['comp', 'Compartiment'], ['numLot', 'N° de lot'], ['ech', 'Case à cocher ☐']],
  casse: [['code', 'Lot de tirage'], ['desig', 'Désignation'], ['format', 'Format'], ['stock', 'Sur lattes avant'], ['nb', 'Flacons cassés'], ['action', 'Motif'], ['ech', 'Case à cocher ☐']],
  cuvaison: [['cuve', 'Cuve'], ['code', 'Lot'], ['volHL', 'Volume (hL)'], ['stade', 'Stade'], ['dernier', 'Dernier relevé (densité · T°)'], ['densite', 'Densité relevée'], ['temp', 'Température relevée'], ['action', 'Action / motif'], ['ech', 'Case à cocher ☐']],
  cuve: [['cuve', 'Cuve'], ['code', 'Lot'], ['desig', 'Désignation'], ['volHL', 'Volume (hL)'], ['stade', 'Stade'], ['densite', 'Densité'], ['temp', 'Température'], ['action', 'Action / motif'], ['ech', 'Case à cocher ☐']],
  reprise: [['cuve', 'Contenant'], ['code', 'Lot'], ['desig', 'Désignation'], ['partenaire', 'Partenaire'], ['rev', 'Revendication'], ['millesime', 'Millésime'], ['cepages', 'Cépages'], ['ref', 'Code du lot chez le fournisseur'], ['avHL', 'Contenant avant (hL)'], ['volHL', 'Volume reçu (hL)'], ['apHL', 'Contenant après (hL)'], ['nb', 'Flacons'], ['ech', 'Case à cocher ☐']],
  levain: [['prep', 'Préparation'], ['etape', 'Étape'], ['heure', 'Heure'], ['vin', 'Vin ou moût ajouté'], ['liqueur', 'Liqueur ajoutée'], ['eau', 'Eau (hL)'], ['volMesure', 'Volume mesuré (hL)'], ['tempCible', 'Température visée (°C)'], ['tempReleve', 'Température relevée (°C)'], ['densite', 'Densité'], ['population', 'Population (M/mL)'], ['viabilite', 'Viabilité (%)'], ['ech', 'Case à cocher ☐']],
  mutage: [['cuve', 'Cuve'], ['code', 'Lot'], ['avHL', 'Volume avant (hL)'], ['tav', 'TAV avant (% vol)'], ['sucres', 'Sucres (g/L)'], ['produit', 'Alcool'], ['titre', 'Titre de l’alcool (% vol)'], ['qte', 'Alcool (L)'], ['numLot', 'N° de lot de l’alcool'], ['tavVise', 'TAV visé'], ['tavObtenu', 'TAV obtenu'], ['apHL', 'Volume après (hL)'], ['ech', 'Case à cocher ☐']],
  cuveClose: [['cuve', 'Cuve'], ['code', 'Lot'], ['volHL', 'Volume (hL)'], ['etape', 'Étape'], ['pression', 'Pression (bar)'], ['temp', 'Température (°C)'], ['densite', 'Densité'], ['pressionVisee', 'Pression visée (bar)'], ['ech', 'Case à cocher ☐']],
  mise: [['cuve', 'Cuve de départ'], ['code', 'Lot'], ['desig', 'Désignation'], ['avHL', 'Cuve avant (hL)'], ['volHL', 'Vin à mettre (hL)'], ['apHL', 'Cuve après (hL)'], ['ech', 'Case à cocher ☐']],
  formats: [['format', 'Format'], ['contenance', 'Contenance (L)'], ['nb', 'Cols prévus'], ['volHL', 'Volume (hL)'], ['ech', 'Case à cocher ☐']],
  hygiene: [['cible', 'Cuve, équipement ou local'], ['cibleType', 'Type de cible'], ['action', 'Action'], ['produit', 'Produit(s)'], ['conc', 'Concentration'], ['quantite', 'Quantité'], ['methode', 'Méthode (eau, température…)'], ['controle', 'Contrôle'], ['ech', 'Case à cocher ☐']],
  habillage: [['source', 'Lot habillé (source)'], ['code', 'Code'], ['desig', 'Désignation'], ['nb', 'Flacons'], ['nbCartons', 'Cartons'], ['parCarton', 'Flacons par carton'], ['dest', 'Destinataire'], ['ref', 'Référence (commande, BL)'], ['ech', 'Case à cocher ☐']],
  regul: [['produit', 'Produit'], ['numLot', 'N° de lot fournisseur'], ['unite', 'Unité'], ['restant', 'Restant avant'], ['qte', 'Quantité régularisée'], ['compte', 'Stock compté'], ['motif', 'Motif'], ['notes', 'Notes'], ['ech', 'Case à cocher ☐']],
  stockIntrants: [['produit', 'Produit'], ['numLot', 'N° de lot fournisseur'], ['ddm', 'DDM'], ['unite', 'Unité'], ['restant', 'Restant théorique'], ['ech', 'Case à cocher ☐']],
  maintenance: [['materiel', 'Matériel'], ['type', 'Type d’intervention'], ['probleme', 'Panne ou problème'], ['interventions', 'Interventions'], ['intervenant', 'Intervenant'], ['resultat', 'Résultat'], ['ech', 'Case à cocher ☐']],
  mouvMaint: [['produit', 'Produit de maintenance'], ['type', 'Mouvement'], ['qte', 'Quantité'], ['numLot', 'N° de lot'], ['motif', 'Motif'], ['notes', 'Notes'], ['ech', 'Case à cocher ☐']],
  mouvHyg: [['produit', 'Produit d’hygiène'], ['type', 'Mouvement'], ['qte', 'Quantité'], ['numLot', 'N° de lot'], ['peremption', 'À utiliser avant le'], ['fournisseur', 'Fournisseur'], ['bon', 'N° de bon'], ['motif', 'Motif'], ['notes', 'Notes'], ['ech', 'Case à cocher ☐']],
  maintRemise: [['point', 'Point vérifié'], ['fait', 'Réponse'], ['ech', 'Case à cocher ☐']],
  maintProduits: [['produit', 'Produit'], ['qte', 'Quantité'], ['numLot', 'N° de lot'], ['ech', 'Case à cocher ☐']],
};
// champs sous l'en-tête ajoutés : [clé, libellé, pour quelles opérations]
const FICHE_OPS_CHAMPS = [['operation', 'Opération', 'toutes'], ['lotMise', 'Lot de mise', 'mise en flacons'], ['ddm', 'DDM', 'mise en flacons'], ['bouchage', 'Bouchage', 'mise en flacons'],
  ['filtrationMise', 'Filtration à la mise', 'mise en flacons'], ['prepLevain', 'Levain ou pied de cuve', 'suivi du levain'], ['etapeLevain', 'Étape', 'suivi du levain'], ['enrichissement', 'Enrichissement (TAP, TAV visé, méthode)', 'enrichissement'],
  ['lotSource', 'Lot habillé', 'habillage, mise en carton'], ['materiel', 'Matériel', 'maintenance'], ['typeMaint', 'Type d’intervention', 'maintenance'], ['intervenant', 'Intervenant', 'maintenance'],
  ['produitStock', 'Produit', 'régularisation de stock'], ['motifRegul', 'Motif', 'régularisation de stock'], ['fournisseurHyg', 'Fournisseur', 'réception d’hygiène'], ['bonHyg', 'N° de bon', 'réception d’hygiène'], ['titreMvt', 'Titre de mouvement (n° Gamma 2)', 'sorties de cave, entrées de moûts, pesées']]; // 0.186.0-alpha.1

/* ---------- gabarits par famille (colonnes inspirées des modèles d'origine) ---------- */
// produit de l'opération (en-tête de la colonne « Produit ») et colonnes à écrire en plus, par opération du catalogue
const FICHE_OPS_PRODUIT = { enzymage: 'Enzyme', enrichissement: 'Saccharose, MCR ou moût concentré', nutrition: 'Activateur, azote (DAP…)', sulfitage: 'Produit (SO₂)', acidification: 'Acide (tartrique, malique, lactique…)', desacidification: 'Désacidifiant (bicarbonate, carbonate…)',
  ensemencement_fml: 'Bactéries lactiques ou pied de cuve', copeaux: 'Morceaux de bois (essence, chauffe)', inertage: 'Gaz (azote, CO₂)', edulcoration: 'Moût concentré, MCR', gazeification: 'Gaz carbonique', collage: 'Colle', stab_tartrique: 'Produit (CMC, KPA…)', stab_proteique: 'Bentonite', intrant: 'Produit' };
const FICHE_OPS_EXTRA = {
  enzymage: ['Température du moût (°C)'], enrichissement: ['TAP avant (% vol)', 'TAV visé (% vol)'], nutrition: ['Densité à l’ajout'], sulfitage: ['SO₂ libre après (mg/L)'],
  acidification: ['Acidité totale après (g/L H₂SO₄)', 'pH après'], desacidification: ['Acidité totale après (g/L H₂SO₄)', 'pH après'], ensemencement_fml: ['Température du vin (°C)', 'Acide malique (g/L)'], copeaux: ['Durée de contact prévue'],
  inertage: ['Volume de gaz', 'Contrôle O₂ dissous'], collage: ['Essai préalable (dose retenue)', 'Soutirage prévu le'], stab_tartrique: ['Test de stabilité'], stab_proteique: ['Test de stabilité protéique'],
  saignee: ['Couleur du jus'], entonnage: ['Fût (essence, nombre de vins)'], ouillage: ['Vin d’ouillage'], ecoulage: ['Densité du vin de goutte'], pressurage_marcs: ['Pressoir, cycle'],
  debourbage_froid: ['Température (°C)', 'Turbidité (NTU)'], flottation: ['Gaz, adjuvant', 'Turbidité (NTU)'],
  stab_electrodialyse: ['Prestataire', 'Taux de désionisation (%)'], stab_cations: ['Prestataire', 'pH après'], centrifugation: ['Débit (hL/h)', 'Turbidité (NTU)\n  avant\n  après'],
  mpf_froid: ['Durée (jours)'], thermovinification: ['Température de chauffage (°C)', 'Durée'], flash_detente: ['Température (°C)', 'Vide (mbar)'], mfc: ['Température (°C)', 'Durée (jours)'], arret_fermentation: ['Densité à l’arrêt', 'Sucres (g/L)'],
  fin_fa: ['Densité', 'Sucres (g/L)'], fin_fml: ['Acide malique (g/L)'], mise_reserve: ['Contenant de réserve'], remuage: ['Mode (gyropalette, pupitre)', 'Cycle (jours)'],
  maceration: ['Durée (jours)'], eraflage: ['Égrappoir, fouloir'], mac_carbonique: ['CO₂, durée'], mac_semi_carbonique: ['Durée (jours)'], remontage: ['Durée (min)', 'Aération'], delestage: ['Durée (min)'], pigeage: ['Nombre de pigeages'],
  batonnage: ['Lies remises en suspension'], elevage_bois: ['Ouillage fait', 'Dégustation'], elevage_voile: ['Voile (aspect)', 'Ouillage : non'], micro_oxygenation: ['Dose (mL/L/mois)', 'O₂ dissous'],
  edulcoration: ['Sucres avant (g/L)', 'Sucres après (g/L)'], gazeification: ['Pression à 20 °C (bar)'],
  degustation: ['Aspect', 'Nez', 'Bouche', 'Avis'], lot_cuve: ['Lot de cuve obtenu'], regroupement: ['Lot obtenu'], assemblage_millesimes: ['Millésimes'],
  distillerie: ['Distillerie, bon'], echantillon: ['Destinataire de l’échantillon'], perte: ['Cause de la perte'],
};
const fcTraitements = (prod, extra) => fcCols(['Cuve {cuve}', 'Lot {code}', 'Volume (hL) {volHL}', `${prod} {produit}`, 'Dose {dose}', fcPr('Quantité', 'qte', 'pesée'), fcPr('N° de lot du produit', 'numLot', 'utilisé'), ...(extra || []), 'Heure', 'Fait {ech}', 'Visa']);
const fcMouvements = (extra, arr) => fcCols(['Cuve de départ {dep}', 'Lot {depCode}', fcPr('Départ avant (hL)', 'depAvT'), fcPr('Transféré (hL)', 'volT'), fcPr('Départ après (hL)', 'depApT'), `${arr || 'Cuve d’arrivée'} {arr}`, fcPr('Arrivée avant (hL)', 'arrAvT'), fcPr('Arrivée après (hL)', 'arrApT'), ...(extra || []), 'Lies, pertes (hL) {perteT}']);
const fcEtape = (extra) => fcCols(['Cuve {cuve}', 'Lot {code}', 'Volume (hL) {volHL}', 'Stade actuel {stadeAv}', 'Nouveau stade {stadeAp}', ...(extra || []), 'Contrôle (analyse, dégustation)', 'Visa']);
const fcCuvaison = (extra) => fcCols(['Cuve {cuve}', 'Lot {code}', 'Volume (hL) {volHL}', 'Stade {stade}', 'Dernier relevé {dernier}', 'Fait {ech}', 'Heure', ...(extra || []), 'Densité {densite}', 'Température (°C) {temp}', 'Observations', 'Visa']);
const fcCuve = (extra) => fcCols(['Cuve {cuve}', 'Lot {code}', 'Désignation {desig}', 'Volume (hL) {volHL}', 'Fait {ech}', 'Heure', ...(extra || []), 'Observations', 'Visa']);
const FICHE_OPS_TOUR = ['maceration', 'mac_carbonique', 'mac_semi_carbonique', 'remontage', 'delestage', 'pigeage', 'batonnage']; // tour de chai (choix validé)
// gabarit d'une opération du catalogue : [préfixe, sous-titre, orientation, champs en plus, tableaux]
function ficheOpGabarit(c) {
  const id = c.id; const base = c.base; const ex = FICHE_OPS_EXTRA[id] || [];
  const T = (titre, fill, lignes, cols, zebre) => ({ titre, fill, lignes, zebre: !!zebre, fixes: '', cols });
  switch (base) {
    case 'intrant':
      if (id === 'mutage') return { prefixe: 'MUT', sous: 'Alcool ajouté pour arrêter la fermentation', champs: [], tableaux: [T('', 'mutage', 4, fcCols(['Cuve {cuve}', 'Lot {code}', fcPr('Volume avant (hL)', 'avHL'), 'TAV avant (% vol) {tav}', 'Sucres (g/L) {sucres}', 'Alcool {produit}', 'Titre (% vol) {titre}', fcPr('Alcool (L)', 'qte', 'versé'), fcPr('N° de lot', 'numLot', 'utilisé'), 'TAV visé {tavVise}', fcPr('TAV obtenu', 'tavObtenu', 'mesuré'), fcPr('Volume après (hL)', 'apHL'), 'Heure', 'Visa'])), T('Contrôle après mutage', 'aucun', 3, fcCols(['Date', 'Heure', 'TAV (% vol)', 'Sucres (g/L)', 'Densité', 'Observations', 'Visa']))] };
      if (id === 'prise_mousse_cuve') return { prefixe: 'PMC', sous: 'Liqueur de tirage et levain versés en cuve close', champs: [], tableaux: [T('', 'cuveClose', 3, fcCols(['Cuve {cuve}', 'Lot {code}', 'Volume (hL) {volHL}', 'Pression visée (bar) {pressionVisee}', 'Pression (bar) {pression}', 'Température (°C) {temp}', 'Densité {densite}', 'Heure', 'Visa'])), T('Liqueur de tirage et levain', 'preparations', 3, fcCols(['Préparation {prepType}', 'Code {prepCode}', fcPr('Volume (hL)', 'volHL', 'versé'), 'Heure d’ajout'])), T('Produits ajoutés', 'produits', 3, fcCols(['Produit {produit}', fcPr('Quantité', 'qte', 'pesée'), fcPr('N° de lot', 'numLot', 'utilisé')]))] };
      return { prefixe: '', sous: 'Produits ajoutés aux cuves', champs: id === 'enrichissement' ? ['Enrichissement {enrichissement}'] : [], tableaux: [T('', id === 'levurage' ? 'levurage' : 'traitements', 10, fcTraitements(FICHE_OPS_PRODUIT[id] || 'Produit', ex))] };
    case 'transfert': return { prefixe: '', sous: 'Mouvement de vin entre contenants', champs: [], tableaux: [T('', 'mouvements', 8, fcMouvements(ex, id === 'entonnage' ? 'Fût d’arrivée' : ''))] };
    case 'debourbage': return { prefixe: '', sous: 'Moût, clair et bourbes', champs: [], tableaux: [T('', 'debourbage', 8, fcCols(['Cuve de moût {dep}', 'Lot {depCode}', fcPr('Moût (hL)', 'depAvT'), 'Mise en débourbage (heure)', ...ex, 'Soutirage (date, heure)', 'Cuve du clair {arr}', fcPr('Clair soutiré (hL)', 'clairT'), fcPr('Bourbes (hL)', 'bourbesT'), 'Destination des bourbes']))] };
    case 'filtration': return { prefixe: '', sous: 'Vin traité et auxiliaires', champs: ['Méthode {methode}', 'Équipement ou prestataire {equipement}'], tableaux: [T('Vin traité', 'filtration', 4, fcCols(['Cuve de départ {dep}', 'Lot {depCode}', fcPr('Volume avant (hL)', 'depAvT'), 'Cuve d’arrivée {arr}', 'Volume traité (hL)', ...ex, 'Début (heure)', 'Fin (heure)'])), T('Adjuvants et médias de filtration', 'produits', 3, fcCols(['Produit {produit}', fcPr('Quantité', 'qte', 'utilisée'), fcPr('N° de lot', 'numLot', 'utilisé')]))] };
    case 'froid':
      if (id === 'arret_cuve_close') return { prefixe: 'ACC', sous: 'Arrêt de la prise de mousse en cuve close', champs: [], tableaux: [T('', 'cuveClose', 3, fcCols(['Cuve {cuve}', 'Lot {code}', 'Volume (hL) {volHL}', fcPr('Pression (bar)', 'pression', 'mesurée'), fcPr('Température (°C)', 'temp', 'mesurée'), 'Densité {densite}', 'Froid mis en route (heure)', 'Visa']))] };
      return { prefixe: '', sous: 'Traitement par la température', champs: ['Cuve {cuve}', 'Lot {lot}', 'Volume (hL) {volume}', 'Température visée (°C) {tempVisee}', 'Durée prévue (jours) {jours}'], tableaux: [T('Produits ajoutés', 'froid', 3, fcCols(['Produit {produit}', 'Dose {dose}', fcPr('Quantité', 'qte', 'pesée'), fcPr('N° de lot', 'numLot', 'utilisé'), 'Heure'])), T('Relevés de température', 'aucun', 8, fcCols(['Date', 'Heure', 'Température (°C)', ...ex, 'Observations', 'Visa']))] };
    case 'suivi':
      if (id === 'suivi_cuve_close') return { prefixe: 'SCC', sous: 'Relevés de pression, de température et de densité', champs: [], tableaux: [T('', 'cuveClose', 8, fcCols(['Cuve {cuve}', 'Lot {code}', 'Volume (hL) {volHL}', 'Pression visée (bar) {pressionVisee}', fcPr('Pression (bar)', 'pression', 'relevée'), fcPr('Température (°C)', 'temp', 'relevée'), fcPr('Densité', 'densite', 'relevée'), 'Heure', 'Observations', 'Visa']), true)] };
      if (FICHE_OPS_TOUR.includes(id)) return { prefixe: '', sous: 'La cuve de l’opération, puis les autres cuves en fermentation ou en macération', champs: ['Heure du passage'], tableaux: [T('', 'cuvaison', 12, fcCuvaison(ex), true)] };
      return { prefixe: '', sous: 'Cuves concernées', champs: [], tableaux: [T('', 'cuve', 8, fcCuve(ex))] };
    case 'etape': return { prefixe: '', sous: id === 'remuage' ? 'Remuage des flacons sur pointes' : 'Changement de stade du lot', champs: [], tableaux: [T('', 'etape', 8, fcEtape(ex))] };
    case 'assemblage': return { prefixe: '', sous: 'Une ligne par cuve source', champs: ['Cuve de destination {cuveAss}', 'Lot créé {lotCree}', 'Volume final prévu (hL) {volFinal}', 'Volume final relevé (hL)'], tableaux: [T('', 'assemblage', 8, fcCols(['Cuve source {dep}', 'Lot {depCode}', 'Désignation {depDesignation}', fcPr('Dans la cuve (hL)', 'depAvT'), fcPr('À prélever (hL)', 'volT', 'prélevé'), fcPr('Reste (hL)', 'depApT'), ...ex, 'Fait {ech}']))] };
    case 'sortie': return { prefixe: '', sous: 'Vin ou sous-produit sorti de la cave', champs: ['Destinataire {destinataire}', 'Document (DAE, DSA) {document}'], tableaux: [T('', 'sortie', 5, fcCols(['Cuve {cuve}', 'Lot {code}', 'Nature {motif}', fcPr('Cuve avant (hL)', 'avHL'), fcPr('Volume sorti (hL)', 'volHL'), fcPr('Cuve après (hL)', 'apHL'), ...ex, 'Échantillon conservé {ech}']))] };
    case 'reprise': return { prefixe: '', sous: id === 'entree_vin' ? 'Vin reçu d’un partenaire, un contenant par ligne' : 'Stock repris, un contenant par ligne', champs: ['Partenaire {expediteur}', 'Document (DAE, DSA, bon)', 'Transporteur'], tableaux: [T('', 'reprise', 6, fcCols(['Contenant {cuve}', 'Lot {code}', 'Désignation {desig}', 'Revendication {rev}', 'Millésime {millesime}', 'Cépages {cepages}', 'Code fournisseur {ref}', fcPr('Contenant avant (hL)', 'avHL'), fcPr('Volume reçu (hL)', 'volHL'), fcPr('Contenant après (hL)', 'apHL'), 'Échantillon {ech}']))] };
    case 'alimentation': return { prefixe: 'ALI', sous: 'Étape, alimentation ou relevé du levain ou du pied de cuve', orientation: 'paysage', champs: ['Levain ou pied de cuve {prepLevain}', 'Étape {etapeLevain}'], tableaux: [T('', 'levain', 4, fcCols(['Heure {heure}', 'Vin ou moût ajouté {vin}', 'Liqueur {liqueur}', fcPr('Eau (hL)', 'eau', 'versée'), fcPr('Volume (hL)', 'volMesure', 'mesuré'), 'T° visée (°C) {tempCible}', fcPr('T° (°C)', 'tempReleve', 'relevée'), fcPr('Densité', 'densite', 'relevée'), 'Population (M/mL) {population}', 'Viabilité (%) {viabilite}', 'Visa'])), T('Ingrédients ajoutés', 'produits', 3, fcCols(['Produit {produit}', fcPr('Quantité', 'qte', 'pesée'), fcPr('N° de lot', 'numLot', 'utilisé')]))] };
    case 'pressurage': return { prefixe: 'ENC', sous: 'Raisins encuvés et vendange en cuve (volume estimé)', champs: ['Pressoir ou égrappoir', 'Début de l’encuvage', 'Fin de l’encuvage'], tableaux: [T('Raisins encuvés', 'charges', 6, fcCols(['Apporteur {app}', 'Cru / commune {cru}', 'Cépage {cep}', 'Revendication {rev}', fcPr('Poids (kg)', 'kg', 'pesé')])), T('Vendange en cuve', 'fractions', 3, fcCols(['Fraction {frac}', 'Cuve {cuve}', 'Lot {code}', fcPr('Volume estimé (hL)', 'vol', 'jaugé'), 'Heure', 'Échantillon {ech}']))] };
    case 'casse': return { prefixe: 'CSL', sous: 'Flacons cassés sur lattes : nombre, format, motif', champs: [], tableaux: [T('', 'casse', 6, fcCols(['Lot de tirage {code}', 'Désignation {desig}', 'Format {format}', 'Sur lattes avant {stock}', fcPr('Flacons cassés', 'nb', 'comptées'), 'Motif {action}', 'Visa']))] };
    case 'tirage': return { prefixe: 'MEB', sous: 'Vin mis en flacons, bouchage et contrôles', champs: ['Lot de mise {lotMise}', 'DDM {ddm}', 'Bouchage {bouchage}', 'Filtration {filtrationMise}'], tableaux: [T('Cuves de départ', 'mise', 3, fcCols(['Cuve {cuve}', 'Lot {code}', 'Désignation {desig}', fcPr('Cuve avant (hL)', 'avHL'), fcPr('Vin à mettre (hL)', 'volHL', 'pris'), fcPr('Cuve après (hL)', 'apHL')])), T('Formats', 'formats', 3, fcCols(['Format {format}', 'Contenance (L) {contenance}', fcPr('Cols', 'nb', 'mis'), 'Casse'])), T('Matières sèches', 'produits', 4, fcCols(['Article (bouchons, capsules, étiquettes…) {produit}', fcPr('Quantité', 'qte', 'utilisée'), fcPr('N° de lot', 'numLot', 'utilisé')])), T('Contrôles pendant la mise', 'aucun', 5, fcCols(['Heure', 'Compteur (cols)', 'Niveau de remplissage', 'O₂ dissous', 'Observations', 'Visa']))] };
    default: return null;
  }
}
// opérations qui ont déjà un modèle d'origine (inchangés) ; internes à formulaire lié : jaugeage, jamais de modèle propre
const FICHE_OPS_EXISTANTS = { apport: 'apports', pressurage: 'pressurage', entree_mout: 'reception', debourbage: 'debourbage', soutirage: 'mouvements', transfert: 'mouvements', assemblage: 'assemblages',
  intrant: 'traitements', levurage: 'levurage', preparation: 'preparation', froid: 'froid', filtration: 'filtration', suivi: 'suivi', jaugeage: 'jaugeage', tirage: 'tirage', degorgement: 'degorgement', transvasage: 'degorgement' /* 0.104.0-alpha.1 : même fiche que le dégorgement */, sans_degorgement: 'degorgement' /* 0.204.0-alpha.1 */, sortie: 'sorties', etape: 'etapes', rechauffage: 'suivi' };
const FICHE_OPS_SANS = ['declassement', 'ajout_mutage', 'ajout_enrichissement', 'recalage_encuvage', 'lies_recup', 'inventaire_bouteilles', 'repli_revendication', 'report_reserve' /* 0.176.0-alpha.1 */, 'vente_raisins' /* 0.200.0-alpha.1 : son bon de livraison */]; /* 0.102.0-alpha.1 : la reprise des lies est créée par son opération d'origine */
// comportements dont le modèle d'origine servait déjà (même préremplissage) ; opérations à gabarit propre exclues
const FICHE_OPS_FAMILLES = ['intrant', 'transfert', 'debourbage', 'filtration', 'froid', 'suivi', 'etape', 'assemblage', 'sortie'];
const FICHE_OPS_SPECIAUX = ['mutage', 'prise_mousse_cuve', 'suivi_cuve_close', 'arret_cuve_close'];
const ficheOpModeleId = (catId) => (FICHE_OPS_EXISTANTS[catId] || `op-${catId}`);
// préfixes des n° de fiche (lisibles au chai) ; une opération absente de la table reçoit 3 lettres de son nom
const FICHE_OPS_PREFIXES = { filtration_bourbes: 'FBO', entree_vin: 'ENV', debourbage_froid: 'DBF', flottation: 'FLT', enzymage: 'ENZ', enrichissement: 'ENR', maceration: 'MAC', saignee: 'SAI', eraflage: 'ERA', mpf_froid: 'MPF',
  mac_carbonique: 'MCA', mac_semi_carbonique: 'MSC', thermovinification: 'THV', flash_detente: 'FLD', nutrition: 'NUT', remontage: 'REM', delestage: 'DEL', pigeage: 'PIG', mfc: 'MFC', arret_fermentation: 'AFE',
  mutage: 'MUT', ensemencement_fml: 'EML', fin_fa: 'FFA', fin_fml: 'FFM', ecoulage: 'ECO', pressurage_marcs: 'PMA', sulfitage: 'SUL', acidification: 'ACI', desacidification: 'DAC', entonnage: 'ENT', ouillage: 'OUI', batonnage: 'BAT',
  elevage_bois: 'EBO', elevage_voile: 'EVO', micro_oxygenation: 'MOX', copeaux: 'BOI', degustation: 'DGU', inertage: 'INE', collage: 'COL', stab_tartrique: 'STT', stab_electrodialyse: 'EDI', stab_cations: 'ECA',
  stab_proteique: 'STP', centrifugation: 'CEN', lot_cuve: 'LDC', regroupement: 'RGC', assemblage_millesimes: 'AMI', mise_reserve: 'VRE', recharge_solera: 'RPE', blocage_reserve: 'BLR', deblocage_reserve: 'DBR', reprise: 'RPS', alimentation: 'ALI', remuage: 'RMU', encuvage: 'ENC',
  prise_mousse_cuve: 'PMC', suivi_cuve_close: 'SCC', arret_cuve_close: 'ACC', mise_bouteille: 'MEB', casse_lattes: 'CSL', mise_lattes: 'MLA', poignettage: 'POI', mise_pointes: 'MPT', mise_pupitre: 'MPU', mise_caisse: 'MEC', mise_gyropalette: 'MGY', deplacement_bouteilles: 'DPB', controle_mousse: 'CPM', prelevement_bouteilles: 'PRB', vente_lattes: 'VLA', remise_cercle: 'RCE', distillerie: 'DIS', echantillon: 'ECT', perte: 'PRT',
  /* 0.113.0-alpha.1 (lot 5) */ tri_vendange: 'TRV', mac_pelliculaire: 'MPE', stabulation: 'SBB', hyperoxygenation: 'HOX', mac_blancs: 'MBL', cryoextraction: 'CRY', concentration_mout: 'CMO', aeration_fa: 'AFA', refroidissement: 'RFR',
  reprise_fermentation: 'RFA', co_inoculation: 'COI', elevage_lies: 'ELI', cliquage: 'CLI', elevage_oxydatif: 'EOX', ajustement_co2: 'ACO', charbon: 'CHA', traitement_cuivre: 'CUI', stab_microbio: 'SMB', flash_pasteurisation: 'FPA',
  tanisage: 'TAN', gomme_arabique: 'GAR', reduction_av: 'RAV', desalcoolisation: 'DSA', destruction: 'DTR', vinaigrerie: 'VIN', consommation_interne: 'CIN', envoi_prestation: 'EPR',
  /* 0.204.0-alpha.1 */ edulcoration: 'EDU', gazeification: 'GAZ' };
// préfixe du n° de fiche : 3 lettres du nom (sans accents), suffixées si déjà pris
function ficheOpPrefixe(label, pris) {
  const b = (norm(label).replace(/[^a-z]/g, '').toUpperCase() + 'XXX').slice(0, 3); let p = b; let k = 2;
  while (pris.has(p)) { p = `${b.slice(0, 2)}${k}`; k += 1; } pris.add(p); return p;
}
// modèles propres aux opérations du catalogue d'origine et aux saisies hors du journal (identifiants stables)
function FICHE_MODELES_OPS() {
  const pris = new Set(['VEN', 'PRS', 'REC', 'DEB', 'MVT', 'ASS', 'TRT', 'LEV', 'PRP', 'FRO', 'FIL', 'SFE', 'INV', 'TIR', 'DEG', 'SOR', 'STA', 'NET']);
  const out = [];
  DEFAULT_OPERATIONS().forEach((c) => {
    if (FICHE_OPS_EXISTANTS[c.id] || FICHE_OPS_SANS.includes(c.id)) return;
    const g = ficheOpGabarit(c); if (!g) return;
    const voulu = FICHE_OPS_PREFIXES[c.id] || g.prefixe; const prefixe = voulu && !pris.has(voulu) ? (pris.add(voulu), voulu) : ficheOpPrefixe(c.label, pris);
    const famille = FICHE_OPS_FAMILLES.includes(c.base) && !FICHE_OPS_SPECIAUX.includes(c.id); // même famille qu'un modèle d'origine (voir modeleAuto)
    out.push({ id: `op-${c.id}`, titre: c.label, sous: g.sous || '', prefixe, orientation: g.orientation || 'paysage', types: [c.id], champs: [...FICHE_OPS_COMMUNS, ...(g.champs || [])], tableaux: g.tableaux, notes: '', parOperation: true, ...(famille ? { famille: true } : {}) });
  });
  const T = (titre, fill, lignes, cols, zebre) => ({ titre, fill, lignes, zebre: !!zebre, fixes: '', cols });
  out.push(
    { id: 'habillage', titre: 'Habillage', sous: 'Étiquetage, collerette, contre-étiquette', prefixe: 'HAB', orientation: 'paysage', types: ['habillage'], champs: [...FICHE_OPS_COMMUNS, 'Lot habillé {lotSource}'], tableaux: [T('', 'habillage', 3, fcCols(['Lot habillé {source}', 'Code {code}', 'Désignation {desig}', fcPr('Flacons', 'nb', 'habillées'), 'Casse', 'Visa'])), T('Matières sèches', 'aucun', 4, fcCols(['Article (étiquettes, collerettes, capsules…)', 'Quantité', 'N° de lot']))], notes: '' },
    { id: 'carton', titre: 'Mise en carton et expédition', sous: 'Cartons préparés pour un destinataire', prefixe: 'CAR', orientation: 'paysage', types: ['carton'], champs: [...FICHE_OPS_COMMUNS, 'Destinataire {destinataire}', 'Lot {lotSource}'], tableaux: [T('', 'habillage', 3, fcCols(['Lot {source}', 'Code {code}', fcPr('Flacons', 'nb', 'mises'), 'Par carton {parCarton}', fcPr('Cartons', 'nbCartons', 'faits'), 'Référence (commande, BL) {ref}', 'Visa']))], notes: '' },
    { id: 'regul-stock', titre: 'Régularisation de stock', sous: 'Intrants : casse, perte, péremption, écart constaté…', prefixe: 'RGS', orientation: 'paysage', types: ['regul'], champs: [...FICHE_OPS_COMMUNS, 'Motif {motifRegul}'], tableaux: [T('', 'regul', 4, fcCols(['Produit {produit}', 'N° de lot {numLot}', 'Unité {unite}', 'Restant avant {restant}', fcPr('Quantité régularisée', 'qte', 'constatée'), 'Stock compté {compte}', 'Motif {motif}', 'Visa']))], notes: '' },
    { id: 'inventaire-intrants', titre: 'Inventaire des intrants', sous: 'Lots fournisseurs en stock : restant théorique et compté', prefixe: 'IVI', orientation: 'portrait', types: ['regul_inventaire'], champs: [...FICHE_OPS_COMMUNS], tableaux: [T('', 'stockIntrants', 20, fcCols(['Produit {produit}', 'N° de lot {numLot}', 'DDM {ddm}', 'Unité {unite}', 'Quantité\n  théorique {restant}\n  comptée', 'Écart', 'Visa']), true)], notes: 'Stock compté : à saisir dans Intrants › Stocks & arrivages (régularisation « Inventaire »).' },
    { id: 'maintenance', titre: 'Intervention de maintenance', sous: 'Entretien préventif, réglementaire ou réparation', prefixe: 'MNT', orientation: 'paysage', types: ['maintenance'], champs: [...FICHE_OPS_COMMUNS, 'Matériel {materiel}', 'Type {typeMaint}', 'Intervenant {intervenant}'], tableaux: [T('', 'maintenance', 3, fcCols(['Matériel {materiel}', 'Type {type}', 'Panne ou problème {probleme}', 'Interventions prévues {interventions}', 'Interventions faites', 'Pièces changées', 'Résultat {resultat}', 'Visa'])), T('Produits de maintenance utilisés', 'maintProduits', 3, fcCols(['Produit {produit}', 'Quantité {qte}', 'N° de lot {numLot}'])), T('Contrôle de remise en service', 'maintRemise', 0, fcCols(['Point à vérifier {point}', 'Fait ☐ / sans objet ☐ {fait}', 'Visa']))], notes: 'Remise en service par : ____________________ le ____ / ____ / ________' },
    { id: 'mouv-maint', titre: 'Mouvement de produit de maintenance', sous: 'Réception, utilisation ou régularisation', prefixe: 'MPM', orientation: 'portrait', types: ['mouvMaint'], champs: [...FICHE_OPS_COMMUNS], tableaux: [T('', 'mouvMaint', 6, fcCols(['Produit {produit}', 'Mouvement {type}', fcPr('Quantité', 'qte', 'réelle'), 'N° de lot {numLot}', 'Motif {motif}', 'Visa']))], notes: '' },
    { id: 'mouv-hyg', titre: 'Réception de produits d’hygiène', sous: 'Livraison contrôlée : produits, quantités, lots du fournisseur', prefixe: 'RPH', orientation: 'paysage', types: ['mouvHyg'], champs: [...FICHE_OPS_COMMUNS, 'Fournisseur {fournisseurHyg}', 'N° de bon {bonHyg}'], tableaux: [T('', 'mouvHyg', 6, fcCols(['Produit {produit}', 'Mouvement {type}', fcPr('Quantité', 'qte', 'reçue'), 'N° de lot {numLot}', 'À utiliser avant le {peremption}', 'Emballage intact ☐', 'FDS à jour ☐', 'Visa']))], notes: '' }, // 0.182.0-alpha.1
  );
  return out;
}
// modèle d'origine « Nettoyage et désinfection » : prérempli depuis le journal d'hygiène (0.74.0-alpha.1)
const FICHE_NETTOYAGE_COLS = fcCols(['Cuve, équipement ou local {cible}', 'Action {action}', 'Produit {produit}', 'Concentration {conc}', 'Température', 'Temps de contact', 'Contrôle {controle}', 'Rinçage {ech}', 'Heure', 'Visa']);

// modèle proposé pour une opération ou une saisie (M = modèles avec _perso / _defaut, comme fichesModeles de 46-fiches.jsx) :
// modèle créé par l'exploitation pour cette opération, puis modèle propre à l'opération — sauf si le modèle d'origine de la même
// famille a été personnalisé et pas celui de l'opération (une fiche réglée par l'exploitation ne change pas) —, puis par comportement
function ficheModeleChoisi(M, type, st) {
  const L = M || []; const cree = (m) => m._perso && !m._defaut;
  if (st) {
    const c = L.find((m) => cree(m) && (m.types || []).includes(st)); if (c) return c;
    const t = L.find((m) => (m.types || []).includes(st));
    if (t) { if (t.famille && !t._perso) { const fam = L.find((m) => m._defaut && m._perso && (m.types || []).includes(type)); if (fam) return fam; } return t; }
  }
  const parId = FICHE_ENTITE_MODELE[st] || FICHE_ENTITE_MODELE[type];
  return L.find((m) => (m.types || []).includes(type)) || (parId && L.find((m) => m.id === parId)) || L.find((m) => m.id === 'mouvements') || L[0];
}

/* ---------- sources hors du journal des opérations ---------- */
const FICHE_ENTITES = { hygiene: 'hygiene', habillage: 'habillages', regul: 'regulStocks', maintenance: 'maintenance', mouvMaint: 'mouvementsMaintenance', mouvHyg: 'mouvementsHygiene' };
// modèle d'origine de chaque saisie hors du journal (repli quand un modèle personnalisé avant 0.74 n'a pas le type) et libellés
const FICHE_ENTITE_MODELE = { hygiene: 'nettoyage', habillage: 'habillage', carton: 'carton', regul: 'regul-stock', regul_inventaire: 'inventaire-intrants', maintenance: 'maintenance', mouvMaint: 'mouv-maint', mouvHyg: 'mouv-hyg' };
const FICHE_ENTITE_LIBELLES = { hygiene: 'Hygiène et nettoyage', habillage: 'Habillage', carton: 'Mise en carton', regul: 'Régularisation de stock', regul_inventaire: 'Inventaire des intrants', maintenance: 'Intervention de maintenance', mouvMaint: 'Mouvement de produit de maintenance', mouvHyg: 'Mouvement de produit d’hygiène' };
const ficheEstEntite = (k) => Object.prototype.hasOwnProperty.call(FICHE_ENTITES, k);
const ficheEntiteDe = (db, kind, id) => (ficheEstEntite(kind) && id ? ((db && db[FICHE_ENTITES[kind]]) || []).find((x) => x && x.id === id) || null : null);
// état d'une source « hygiene | habillage | regul | maintenance | mouvMaint » : { entite, type, f (avec sousType), date, Rd } ; null si introuvable
function ficheEntiteEtat(db, s) {
  if (!s || !ficheEstEntite(s.kind)) return null; const e = s.f || ficheEntiteDe(db, s.kind, s.id); if (!e) return null;
  let sousType = s.kind; if (s.kind === 'habillage') sousType = e.type === 'carton' ? 'carton' : 'habillage'; if (s.kind === 'regul' && e.motif === 'inventaire') sousType = 'regul_inventaire';
  const date = isoOK(e.date) ? e.date : todayISO(); let Rd = null; if (s.kind === 'regul') { try { Rd = getR(db, date); } catch (x) { Rd = null; } }
  return { entite: s.kind, type: s.kind, f: { ...e, sousType }, date, Rd, opId: null, id: s.id || null };
}
function ficheEntiteNom(db, s) {
  const e = s && (s.f || ficheEntiteDe(db, s.kind, s.id)); if (!e) return 'élément supprimé';
  switch (s.kind) {
    case 'hygiene': return `Hygiène : ${hygActionsTexte(db, e)} — ${hygCiblesTexte(db, e)}`;
    case 'habillage': return `${e.type === 'carton' ? 'Mise en carton' : 'Habillage'} ${e.code || ''}`.trim();
    case 'regul': return `Régularisation : ${(((db.produits || []).find((p) => p.id === e.produitId)) || {}).nom || ''}`;
    case 'maintenance': return `Maintenance : ${ficheMaintMateriel(db, e)}`;
    case 'mouvMaint': return `Produit de maintenance : ${(maintProdDef(db, e.produitId) || {}).nom || ''}`;
    case 'mouvHyg': return `Produit d’hygiène : ${hygNom(db, e.produitId) || ''}`;
    default: return '';
  }
}
const ficheMaintMateriel = (db, m) => (m.equipementId ? lbl(db, 'equipements', m.equipementId) : '') || (((db.planMaintenance || []).find((e) => e && e.id === m.entreeId)) || {}).libelle || m.libelle || '';
// saisie en cours d'un formulaire spécialisé : la saisie est rejouée sur une copie de la base (rien n'est enregistré) et l'élément
// obtenu prérempli la fiche ; formulaire incomplet → `partiel` (ce que l'on sait déjà). coll : collection où chercher l'élément
function ficheBrouillon(db, coll, save, editId, partiel) {
  const d = clone(db); const avant = new Set(((d[coll]) || []).map((x) => x && x.id)); let r = null;
  try { r = save(d); } catch (e) { r = null; }
  if (r && r.ok) {
    const L = d[coll] || []; let x = editId ? L.find((y) => y && y.id === editId) : null;
    if (!x && r.id) x = L.find((y) => y && y.id === r.id); if (!x && r.op && r.op.id) x = L.find((y) => y && y.id === r.op.id);
    if (!x) x = L.filter((y) => y && !avant.has(y.id)).find((y) => !(y.type === 'jaugeage' && y.recalage)) || null;
    if (x) return { ok: true, x: clone(x) };
  }
  return { ok: false, x: partiel ? { ...partiel } : null, msg: (r && r.msg) || '' };
}

/* ---------- préremplissage des tableaux ---------- */
const fcHL = (L) => (L === null || L === undefined || L === '' || !hasNum(L) ? '' : fmt(num(L) / 100, 2));
const fcVolCont = (Rd, cid) => (Rd && cid ? sum(Object.values(Rd.portions).filter((p) => p.contenantId === cid), (p) => p.vol) : 0);
const fcCont = (db, id) => (id ? nomContenant(db, id) : '');
const fcLot = (db, Rd, lotId) => (lotId ? (Rd && Rd.lots[lotId]) || lotById(db, lotId) || {} : {});
const fcNb = (v, d = 1) => (hasNum(v) && String(v).trim() !== '' ? fmt(num(v), d) : '');
// dernier relevé de densité / température d'un lot avant la date de la fiche (suivis, analyses)
function ficheDernierReleve(db, Rd, lotId, date, sauf) {
  const L = [];
  (db.ops || []).forEach((o) => { if (!o || o.type !== 'suivi' || o.id === sauf || (date && o.date >= date)) return; const p = Rd.portions[o.portionId]; if (!p || p.lotId !== lotId) return; if (hasNum(o.densite) || hasNum(o.tempC)) L.push({ date: o.date, d: o.densite, t: o.tempC }); });
  (db.analyses || []).forEach((a) => { if (!a || a.lotId !== lotId || (date && a.date >= date)) return; const v = a.valeurs || {}; if (hasNum(v.densite) || hasNum(v.temp)) L.push({ date: a.date, d: v.densite, t: v.temp }); });
  const x = L.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0))[0]; if (!x) return '';
  return [hasNum(x.d) ? fmt(num(x.d), 3) : '', hasNum(x.t) ? `${fmt(num(x.t), 1)} °C` : ''].filter(Boolean).join(' · ') + ` (${fmtDate(x.date).slice(0, 5)})`;
}
const fcLigneProduit = (db, l) => { const pr = (db.produits || []).find((p) => p.id === l.produitId) || {}; const a = (db.arrivages || []).find((x) => x.id === l.arrivageId) || {}; const q = hasNum(l.qty) ? num(l.qty) : null;
  return { produit: pr.nom || '', qte: q !== null ? `${fmt(q, Number.isInteger(q) ? 0 : 2)} ${pr.unite || ''}`.trim() : '', numLot: a.numLot || '' }; };
const fcCepagesTexte = (db, cep) => { const o = cep || {}; const t = sum(Object.keys(o), (k) => num(o[k])); return Object.keys(o).filter((k) => num(o[k]) > 0).sort((a, b) => num(o[b]) - num(o[a])).map((k) => `${lbl(db, 'cepages', k)}${t > 0 && num(o[k]) < t ? ` ${Math.round((num(o[k]) / t) * 100)} %` : ''}`).join(' · '); };
// lignes d'un préremplissage ajouté en 0.74.0-alpha.1 ; null = préremplissage d'origine (46-fiches.jsx)
// st : { type, f (formulaire ou élément), op (opération brute, si connue), Rd, date, opId, entite }
function ficheLignesOps(db, st, fill) {
  if (!st || !Object.prototype.hasOwnProperty.call(FICHE_OPS_FILLS, fill)) return null;
  if (fill === 'releves' || fill === 'moutChamps') return ficheLignesChamps(db, st, fill); // 0.179.0-alpha.1
  const Rd = st.Rd; const f = st.f || {}; const o = st.op || f; const rows = []; const P = (pid) => (pid && Rd ? Rd.portions[pid] : null);
  const ligneCuve = (p, extra) => { const l = fcLot(db, Rd, p.lotId); return { _lot: p.lotId, cuve: fcCont(db, p.contenantId), code: l.code || '', desig: l.designation || '', volHL: fcHL(p.vol), stade: l.stade ? stadeCourt(db, l.stade) : '', ech: '☐', ...(extra || {}) }; };
  const mesures = { densite: hasNum(o.densite) ? fmt(num(o.densite), 3) : '', temp: hasNum(o.tempC) ? fmt(num(o.tempC), 1) : '', action: o.motif || '' };
  switch (fill) {
    case 'cuvaison': case 'cuve': {
      if (!Rd) return rows; const p0 = P(o.portionId || f.portionId);
      if (p0) rows.push(ligneCuve(p0, { ...mesures, dernier: ficheDernierReleve(db, Rd, p0.lotId, st.date, st.opId) }));
      if (fill === 'cuvaison') Object.values(Rd.portions).filter((p) => p !== p0 && p.vol > 0 && stadePhase(db, (Rd.lots[p.lotId] || {}).stade) === 'ferm')
        .sort((a, b) => fcCont(db, a.contenantId).localeCompare(fcCont(db, b.contenantId), 'fr', { numeric: true })).forEach((p) => rows.push(ligneCuve(p, { _autre: true, dernier: ficheDernierReleve(db, Rd, p.lotId, st.date, st.opId) })));
      return rows;
    }
    case 'reprise': {
      const ls = o.lotSpec || {}; const code = f.code != null ? f.code : ls.code; const desig = f.designation != null ? f.designation : ls.designation;
      const cep = f.cepages && typeof f.cepages === 'object' ? f.cepages : ls.cepages; const qualif = f.qualifId || ls.qualifId || 'conv'; const mil = f.millesime != null ? f.millesime : ls.millesime;
      const commun = { desig: desig || code || '', partenaire: (f.apporteurId || o.apporteurId) ? apporteurName(db, f.apporteurId || o.apporteurId) : '', rev: qLabel(qualif), millesime: mil ? millesimeAffiche(mil) : '', cepages: fcCepagesTexte(db, cep), ref: f.codeFournisseur || ls.codeFournisseur || '', ech: '☐' };
      const cur = {}; const ligne = (cid, volL, c, lotId) => { const av = cid ? (cur[cid] != null ? cur[cid] : fcVolCont(Rd, cid)) : 0; const v = num(volL); if (cid) cur[cid] = av + v;
        rows.push({ ...commun, _lot: lotId || null, cuve: fcCont(db, cid), code: c || '', volHL: v > 0 ? fcHL(v) : '', avHL: cid && Rd ? fcHL(av) : '', apHL: cid && Rd && v > 0 ? fcHL(av + v) : '' }); };
      if (num(f.nbBouteilles || o.nbBouteilles) > 0) { rows.push({ ...commun, code: code || '', nb: fmt(num(f.nbBouteilles || o.nbBouteilles)) }); return rows; }
      if (f.contenantId || o.contenantId || hasNum(f.volL)) ligne(f.contenantId || o.contenantId, f.volL != null ? f.volL : o.volL, code, st.op ? st.op.lotId : null);
      (Array.isArray(f.autres) ? f.autres : []).forEach((a, i) => { if (a && (a.contenantId || hasNum(a.volL))) ligne(a.contenantId, a.volL, f.lotParContenant ? (a.code || repriseCodeSerie(code, i + 2)) : code); });
      return rows;
    }
    case 'levain': {
      const prep = (Rd && Rd.preps[o.prepId]) || {}; const m = o.mesures || {}; const src = P(o.sourcePortionId);
      const et = (LEVAIN_ETAPES.find((x) => x.id === o.etape) || {}).label || (o.etape ? piedEtapeLabel(o.etape) : '');
      if (!o.prepId && !o.etape) return rows;
      rows.push({ prep: prep.code || '', etape: et, heure: o.heure || '', vin: src ? [fcCont(db, src.contenantId), fcHL(o.sourceVolL) ? `${fcHL(o.sourceVolL)} hL` : ''].filter(Boolean).join(' · ') : '',
        liqueur: (o.prepUses || []).map((u) => [((Rd && Rd.preps[u.prepId]) || {}).code, fcHL(u.volL) ? `${fcHL(u.volL)} hL` : ''].filter(Boolean).join(' · ')).join(', '),
        eau: fcHL(o.eauL), volMesure: fcHL(o.volMesureL), tempCible: fcNb(m.tempCible), tempReleve: fcNb(m.tempReleve), densite: hasNum(m.densite) ? fmt(num(m.densite), 3) : '', population: fcNb(m.populationMml), viabilite: fcNb(m.viabilitePct, 0), ech: '☐' });
      return rows;
    }
    case 'mutage': {
      const p = P(o.portionId); const m = o.mutage || {}; const l0 = (o.lignes || [])[0] || {}; const lp = l0.produitId ? fcLigneProduit(db, l0) : { produit: '', qte: '', numLot: '' };
      if (!p && !l0.produitId) return rows; const l = p ? fcLot(db, Rd, p.lotId) : {};
      rows.push({ _lot: p ? p.lotId : null, cuve: p ? fcCont(db, p.contenantId) : '', code: l.code || '', avHL: hasNum(m.volAvantL) ? fcHL(m.volAvantL) : p ? fcHL(p.vol) : '', tav: fcNb(m.tav), sucres: fcNb(m.sucres, 0),
        produit: lp.produit, titre: fcNb(m.titre), qte: hasNum(m.alcoolL) ? `${fmt(num(m.alcoolL), 1)} L` : lp.qte, numLot: lp.numLot, tavVise: fcNb(m.tavVise), tavObtenu: fcNb(m.tavObtenu, 2), apHL: fcHL(m.volApresL), ech: '☐' });
      return rows;
    }
    case 'cuveClose': {
      const p = P(o.portionId); const c = o.cuveClose || {}; if (!p && !c.lotId) return rows; const lotId = (p && p.lotId) || c.lotId; const l = fcLot(db, Rd, lotId);
      const et = { prise_mousse_cuve: 'Prise de mousse', suivi_cuve_close: 'Relevé', arret_cuve_close: 'Arrêt' }[o.sousType || f.sousType] || '';
      rows.push({ _lot: lotId, cuve: p ? fcCont(db, p.contenantId) : '', code: l.code || '', volHL: p ? fcHL(p.vol) : '', etape: et, pression: fcNb(c.pression), temp: fcNb(c.temp != null ? c.temp : o.tempC), densite: hasNum(c.densite) ? fmt(num(c.densite), 3) : '', pressionVisee: fcNb(c.pressionVisee), ech: '☐' });
      return rows;
    }
    case 'casse': { // 0.88.0-alpha.1 : casse sur lattes
      const lotId = o.sourceLotId || f.sourceLotId; if (!lotId) return rows; const l = fcLot(db, Rd, lotId); const tr = Rd && Rd.tir ? Rd.tir[lotId] : null; const fm = tirFormatDe(tr, o.format || f.format);
      rows.push({ _lot: lotId, code: l.code || '', desig: l.designation || '', format: fm ? (tirageFormat(fm) || {}).label || fm : '', stock: tr ? fmt(num(tr.nb) + (st.opId && st.op ? num(st.op.nb) : 0)) : '', nb: hasNum(o.nb) ? fmt(num(o.nb)) : '', action: o.motif || '', ech: '☐' });
      return rows;
    }
    case 'mise': {
      (o.sources || []).filter((s) => s && s.portionId).forEach((s) => { const p = P(s.portionId); const v = num(s.volL); const l = fcLot(db, Rd, p ? p.lotId : s.lotId);
        rows.push({ _lot: p ? p.lotId : s.lotId || null, cuve: p ? fcCont(db, p.contenantId) : '', code: l.code || '', desig: l.designation || '', avHL: p ? fcHL(p.vol) : '', volHL: v > 0 ? fcHL(v) : '', apHL: p && v > 0 ? fcHL(Math.max(0, p.vol - v)) : '', ech: '☐' }); });
      return rows;
    }
    case 'formats': {
      (Array.isArray(o.formats) ? o.formats : []).filter((x) => x && x.format && num(x.nb) > 0).forEach((x) => { const t = tirageFormat(x.format) || {}; const L = num(x.L) || num(t.L);
        rows.push({ format: t.label || x.format, contenance: L ? fmt(L, 3) : '', nb: fmt(num(x.nb)), volHL: L ? fcHL(L * num(x.nb)) : '', ech: '☐' }); });
      return rows;
    }
    case 'hygiene': {
      if (st.entite !== 'hygiene') return rows; const h = f; const L = (Array.isArray(h.produits) ? h.produits : []).filter((x) => x && x.produitId);
      const prod = L.map((x) => x.nom || hygNom(db, x.produitId)).join(' + ') || h.produit || ''; const conc = L.map((x) => hygConcTxt(x.conc, x.concUnite)).filter(Boolean).join(' + ');
      const qte = L.filter((x) => hasNum(x.quantite)).map((x) => `${fmt(num(x.quantite), 2)} ${x.unite || ''}`.trim()).join(' + ');
      const ctl = h.controle ? [(HYG_CONTROLES.find((c) => c[0] === h.controle.type) || [, ''])[1], h.controle.valeur || '', h.controle.resultat === 'conforme' ? 'conforme' : h.controle.resultat === 'non_conforme' ? 'non conforme' : ''].filter(Boolean).join(' · ') : '';
      const typeLib = { contenant: 'Contenant', equipement: 'Équipement', local: 'Local' };
      hygAPlat([h]).forEach((x) => rows.push({ cible: hygCibleNom(db, x.cibleType, x.cibleId) || '', cibleType: typeLib[x.cibleType] || '', action: lbl(db, 'actionsHygiene', x.actionId) || '', produit: prod, conc, quantite: qte, methode: h.methode || '', controle: ctl, ech: '☐' }));
      return rows;
    }
    case 'habillage': {
      if (st.entite !== 'habillage') return rows; const h = f; const src = h.source || {};
      const s = src.type === 'habillage' ? (db.habillages || []).find((x) => x && x.id === src.id) : (db.lotsFinis || []).find((x) => x && x.id === src.id);
      rows.push({ source: (s && s.code) || '', code: h.code || '', desig: h.designation || '', nb: fcNb(h.nb, 0), nbCartons: fcNb(h.nbCartons, 0), parCarton: fcNb(h.parCarton, 0), dest: h.destinataire || '', ref: h.ref || '', ech: '☐' });
      return rows;
    }
    case 'regul': {
      if (st.entite !== 'regul') return rows; const x = f; const pr = (db.produits || []).find((p) => p.id === x.produitId) || {}; const a = (db.arrivages || []).find((y) => y.id === x.arrivageId) || {};
      rows.push({ produit: pr.nom || '', numLot: a.numLot || '', unite: pr.unite || '', restant: fcNb(x.restantAvant, 2), qte: hasNum(x.qty) ? fmt(num(x.qty), 2) : '', compte: fcNb(x.compte, 2), motif: regulMotifLib(x.motif || 'autre'), notes: x.notes || '', ech: '☐' });
      return rows;
    }
    case 'stockIntrants': {
      if (!Rd) return rows;
      (db.arrivages || []).filter((a) => a && (!st.date || !a.date || a.date <= st.date)).forEach((a) => { const pr = (db.produits || []).find((p) => p.id === a.produitId) || {}; if (pr.suiviStock === false) return; const r = arrivalRest(Rd, a); if (!(r > 1e-6)) return;
        rows.push({ produit: pr.nom || '', numLot: a.numLot || '', ddm: a.dluo ? fmtDate(a.dluo) : '', unite: pr.unite || '', restant: fmt(r, 2), ech: '☐', _tri: `${norm(pr.nom || '')}|${a.date || ''}` }); });
      return rows.sort((a, b) => a._tri.localeCompare(b._tri)).map(({ _tri, ...r }) => r);
    }
    case 'maintenance': {
      if (st.entite !== 'maintenance') return rows; const m = f;
      rows.push({ materiel: ficheMaintMateriel(db, m), type: (MAINT_TYPES.find((x) => x[0] === m.type) || [, m.type || ''])[1], probleme: m.probleme || '', interventions: m.interventions || '', intervenant: m.intervenant || '', resultat: (MAINT_RESULTATS.find((x) => x[0] === m.resultat) || [, ''])[1], ech: '☐' });
      return rows;
    }
    case 'mouvMaint': {
      if (st.entite !== 'mouvMaint') return rows; const m = f; const p = maintProdDef(db, m.produitId) || {};
      rows.push({ produit: p.nom || '', type: (PMAINT_MOUV_TYPES.find((x) => x[0] === m.type) || [, m.type || ''])[1], qte: hasNum(m.qty) ? `${fmt(num(m.qty), 2)} ${p.unite || ''}`.trim() : '', numLot: m.numLot || '', motif: m.motif ? regulMotifLib(m.motif) : '', notes: m.notes || '', ech: '☐' });
      return rows;
    }
    case 'mouvHyg': {
      if (st.entite !== 'mouvHyg') return rows; const L = Array.isArray(f.lignes) ? f.lignes.filter((l) => l && l.produitId).map((l) => ({ ...f, ...l })) : [f];
      L.filter((m) => m.produitId).forEach((m) => { const p = hygDef(db, m.produitId) || {}; rows.push({ produit: p.nom || '', type: (HYG_MOUV_TYPES.find((x) => x[0] === (m.type || 'entree')) || [, ''])[1], qte: hasNum(m.qty) ? `${fmt(num(m.qty), 2)} ${hygLib(HYG_UNITES, p.unite)}`.trim() : '', numLot: m.numLot || '', peremption: isoOK(m.peremption) ? fmtDate(m.peremption) : '', fournisseur: m.fournisseur || '', bon: m.bon || '', motif: m.motif ? regulMotifLib(m.motif) : '', notes: m.notes || '', ech: '☐' }); });
      return rows;
    }
    case 'maintRemise': { if (st.entite !== 'maintenance') return rows; maintRemisePoints(db, f).forEach((p) => rows.push({ point: p.label, fait: p.v ? (MAINT_REMISE_VALEURS.find((x) => x[0] === p.v) || [, ''])[1] : '', ech: '☐' })); return rows; }
    case 'maintProduits': { if (st.entite !== 'maintenance') return rows; (f.produits || []).filter((l) => l && l.produitId).forEach((l) => { const p = maintProdDef(db, l.produitId) || {}; rows.push({ produit: p.nom || l.nom || '', qte: hasNum(l.qty) ? `${fmt(num(l.qty), 2)} ${p.unite || l.unite || ''}`.trim() : '', numLot: l.numLot || '', ech: '☐' }); }); return rows; }
    default: return rows;
  }
}
// champs sous l'en-tête ajoutés ; undefined = clé inconnue ici (46-fiches.jsx continue)
function ficheChampOps(db, key, ctx) {
  const f = ctx.f || {}; const o = ctx.op || f; const Rd = ctx.Rd;
  switch (key) {
    case 'operation': { const k = f.sousType || ctx.type; return (k && OP_LABELS[k]) || OP_LABELS[ctx.type] || ''; }
    case 'lotMise': return ((o.lotSpec || {}).code) || f.code || '';
    case 'ddm': { const d = (o.mise || {}).ddm; return d && isoOK(d) ? fmtDate(d) : ''; }
    case 'bouchage': { const b = (o.mise || {}).bouchage || {}; return [(MISE_BOUCHAGES.find((x) => x.id === b.type) || {}).label, b.capsule ? (MISE_CAPSULES.find((x) => x.id === b.capsule) || {}).label : '', b.fabricant || ''].filter(Boolean).join(' · '); }
    case 'filtrationMise': { const x = (o.mise || {}).filtration; return x ? (MISE_FILTRATIONS.find((y) => y.id === x) || {}).label || '' : ''; }
    case 'prepLevain': { const p = (Rd && Rd.preps[o.prepId]) || {}; return [PREP_TYPES[p.ptype], p.code].filter(Boolean).join(' '); }
    case 'etapeLevain': return (LEVAIN_ETAPES.find((x) => x.id === o.etape) || {}).label || (o.etape ? piedEtapeLabel(o.etape) : '');
    case 'enrichissement': { const e = o.enrichissement || f.enrichissement; if (!e || typeof e !== 'object') return ''; return [hasNum(e.tap) ? `TAP ${fmt(num(e.tap), 2)} % vol` : '', hasNum(e.tavVise) ? `TAV visé ${fmt(num(e.tavVise), 2)} % vol` : '', e.methode ? (CHAPTAL_METHODES.find((m) => m.id === e.methode) || {}).label || '' : ''].filter(Boolean).join(' · '); }
    case 'lotSource': { if (ctx.entite !== 'habillage') return ''; const src = f.source || {}; const s = src.type === 'habillage' ? (db.habillages || []).find((x) => x && x.id === src.id) : (db.lotsFinis || []).find((x) => x && x.id === src.id); return s ? [s.code, s.designation && s.designation !== s.code ? s.designation : ''].filter(Boolean).join(' — ') : ''; }
    case 'materiel': return ctx.entite === 'maintenance' ? ficheMaintMateriel(db, f) : '';
    case 'typeMaint': return ctx.entite === 'maintenance' ? (MAINT_TYPES.find((x) => x[0] === f.type) || [, f.type || ''])[1] : '';
    case 'intervenant': return ctx.entite === 'maintenance' ? f.intervenant || '' : '';
    case 'produitStock': return ctx.entite === 'regul' ? (((db.produits || []).find((p) => p.id === f.produitId)) || {}).nom || '' : '';
    case 'fournisseurHyg': return ctx.entite === 'mouvHyg' ? f.fournisseur || '' : ''; case 'bonHyg': return ctx.entite === 'mouvHyg' ? f.bon || '' : '';
    case 'motifRegul': return ctx.entite === 'regul' && f.motif ? regulMotifLib(f.motif) : '';
    case 'titreMvt': return tmFicheTexte(db, ctx.op || f); // 0.186.0-alpha.1
    default: return undefined;
  }
}
