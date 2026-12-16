/* ============ DÉGUSTATION : RÉFÉRENTIEL (0.97.0-alpha.1 — module Dégustation) ============
   Listes d'origine, toutes réglables par l'exploitation (chaque rubrique et chaque descripteur se désactive) :
   étapes où l'on déguste, rubriques de la fiche (œil, nez, bouche, harmonie), échelles, familles d'arômes et descripteurs,
   altérations (d'après la classification usuelle : végétal, moisi-terreux, acétique, réduit, oxydé, animal, lactique), barèmes de notation. */
// étapes (contextes) d'une dégustation : ce que l'on déguste et pourquoi — chacune propose sa fiche par défaut
const DG_ETAPES = [
  { id: 'mout', label: 'Moûts à la réception', court: 'Moût', icone: '🫗', objets: ['mout'], fiche: 'mout' },
  { id: 'fermentation', label: 'Suivi de fermentation', court: 'Fermentation', icone: '🌡', objets: ['portion'], fiche: 'rapide' },
  { id: 'vin_clair', label: 'Vins clairs', court: 'Vin clair', icone: '🥂', objets: ['portion', 'lot'], fiche: 'complete' },
  { id: 'assemblage', label: 'Essais d’assemblage', court: 'Assemblage', icone: '⛙', objets: ['essai'], fiche: 'complete' },
  { id: 'elevage', label: 'Élevage (cuves, fûts)', court: 'Élevage', icone: '🛢', objets: ['portion'], fiche: 'rapide' },
  { id: 'lattes', label: 'Vins sur lattes', court: 'Sur lattes', icone: '🍾', objets: ['tirage'], fiche: 'effervescent' },
  { id: 'dosage', label: 'Essais de dosage', court: 'Dosage', icone: '⚗', objets: ['essai'], fiche: 'effervescent' },
  { id: 'fini', label: 'Flacons finis', court: 'Flacon fini', icone: '🍷', objets: ['fini'], fiche: 'complete' },
  { id: 'achat', label: 'Achats de vin ou de moûts', court: 'Achat', icone: '⇲', objets: ['externe'], fiche: 'complete' },
  { id: 'autre', label: 'Autre dégustation', court: 'Autre', icone: '◉', objets: ['portion', 'lot', 'fini', 'externe'], fiche: 'rapide' },
];
// échelles ordonnées (un seul choix, du plus faible au plus fort) : curseurs à crans de la fiche
const DG_ECHELLES = {
  intensite: ['Faible', 'Moyenne', 'Intense'], purete: ['Faible', 'Moyenne', 'Importante'], complexite: ['Simple', 'Moyenne', 'Complexe'], persistance: ['Courte', 'Moyenne', 'Longue'],
  couleur_blanc: ['Citron', 'Doré', 'Ambré', 'Brun'], couleur_rose: ['Rose violacé', 'Saumon', 'Orangé'], couleur_rouge: ['Violet', 'Rubis', 'Grenat', 'Tuilé', 'Brun'],
  // 0.120.0-alpha.1 : couleur plus détaillée (critère « teinte », libellé « Couleur ») ; intensité de la couleur du pâle au profond (mêmes rangs que « intensite »)
  teinte_blanc: ['Vert pâle', 'Citron', 'Paille', 'Doré', 'Ambré', 'Brun'], teinte_rose: ['Gris', 'Pétale de rose', 'Framboise', 'Saumon', 'Pelure d’oignon', 'Orangé'], teinte_rouge: ['Violet', 'Pourpre', 'Rubis', 'Grenat', 'Tuilé', 'Brun'],
  intensite_couleur: ['Pâle', 'Moyenne', 'Profonde'],
  limpidite: ['Trouble', 'Voilé', 'Limpide', 'Brillant'], effervescence: ['Tranquille', 'Légère', 'Moyenne', 'Importante'], bulle: ['Grossière', 'Moyenne', 'Fine'], cordon: ['Absent', 'Fugace', 'Persistant'],
  acidite: ['Plate', 'Fraîche', 'Vive', 'Verte'], sucre: ['Sec', 'Demi-sec', 'Doux', 'Liquoreux'], tanins: ['Aucun', 'Gouleyants', 'Souples', 'Astringents'], alcool: ['Léger', 'Généreux', 'Chaud'],
  // 0.122.0-alpha.1 : équilibre en bouche (fiche simplifiée), potentiel de garde (fiche expert)
  equilibre: ['Déséquilibré', 'Correct', 'Harmonieux'], garde: ['À boire maintenant', '1 à 3 ans', '3 à 5 ans', '5 à 10 ans', 'Plus de 10 ans'],
  texture: ['Dure', 'Fondue', 'Ronde', 'Onctueuse'], corps: ['Léger', 'Moyen', 'Corsé'], amertume: ['Aucune', 'Légère', 'Marquée'], sucre_mout: ['Peu sucré', 'Sucré', 'Très sucré'], acidite_mout: ['Molle', 'Équilibrée', 'Vive'],
};
// rubriques de la fiche : chaque critère = { id, label, echelle | type } ; « si » : couleur du vin ou vin effervescent
const DG_RUBRIQUES = [
  { id: 'oeil', label: 'L’œil', icone: '👁', criteres: [
    // 0.120.0-alpha.1 : « teinte » remplace « couleur » dans les nouvelles fiches (plus de teintes par famille) ; « couleur » reste lisible (ancien : fiches déjà saisies)
    { id: 'teinte', label: 'Couleur', echelleParCouleur: { blanc: 'teinte_blanc', rose: 'teinte_rose', rouge: 'teinte_rouge' } },
    { id: 'couleur', label: 'Couleur (ancienne échelle)', ancien: true, echelleParCouleur: { blanc: 'couleur_blanc', rose: 'couleur_rose', rouge: 'couleur_rouge' } }, { id: 'intensiteCouleur', label: 'Intensité de la couleur', echelle: 'intensite_couleur' }, { id: 'limpidite', label: 'Limpidité', echelle: 'limpidite' },
    { id: 'effervescence', label: 'Effervescence', echelle: 'effervescence', si: 'effervescent' }, { id: 'bulle', label: 'Finesse des bulles', echelle: 'bulle', si: 'effervescent' }, { id: 'cordon', label: 'Cordon', echelle: 'cordon', si: 'effervescent' }] },
  { id: 'nez', label: 'Le nez', icone: '🌿', criteres: [
    { id: 'intensiteNez', label: 'Intensité des arômes', echelle: 'intensite' }, { id: 'pureteNez', label: 'Pureté des arômes', echelle: 'purete' }, { id: 'complexiteNez', label: 'Complexité au nez', echelle: 'complexite' }, { id: 'aromes', label: 'Arômes', type: 'aromes' }] },
  { id: 'bouche', label: 'La bouche', icone: '🥂', criteres: [
    { id: 'attaque', label: 'Attaque', type: 'texte' }, { id: 'milieu', label: 'Milieu de bouche', type: 'texte' }, { id: 'finale', label: 'Finale', type: 'texte' },
    { id: 'acidite', label: 'Acidité', echelle: 'acidite' }, { id: 'sucre', label: 'Sucre', echelle: 'sucre' }, { id: 'tanins', label: 'Tanins', echelle: 'tanins', si: 'rouge_rose' }, { id: 'alcool', label: 'Alcool', echelle: 'alcool' }, { id: 'amertume', label: 'Amertume', echelle: 'amertume' },
    { id: 'texture', label: 'Texture', echelle: 'texture' }, { id: 'corps', label: 'Corps', echelle: 'corps' }, { id: 'pureteBouche', label: 'Pureté des flaveurs', echelle: 'purete' }, { id: 'complexiteBouche', label: 'Complexité en bouche', echelle: 'complexite' }, { id: 'persistance', label: 'Persistance', echelle: 'persistance' },
    // 0.122.0-alpha.1 : critère ajouté — valeur gardée dans « valeursPlus » (plus : true), qu'une version antérieure qui réenregistre la fiche garde
    { id: 'equilibre', label: 'Équilibre', echelle: 'equilibre', plus: true }] },
  { id: 'defauts', label: 'Altérations', icone: '⚠', criteres: [{ id: 'defauts', label: 'Altérations perçues', type: 'defauts' }] },
  { id: 'note', label: 'Note', icone: '★', criteres: [{ id: 'note', label: 'Note globale', type: 'note' }, { id: 'garde', label: 'Potentiel de garde', echelle: 'garde', plus: true, expertSeul: true }, { id: 'commentaire', label: 'Commentaires', type: 'texteLong' }, { id: 'decision', label: 'Avis', type: 'decision' }] },
];
// barèmes de notation : parties et maximum de chacune
const DG_BAREMES = {
  sur20: { label: 'Sur 20 (œil, nez, bouche, harmonie)', total: 20, parties: [['oeil', 'L’œil', 3], ['nez', 'Le nez', 6], ['bouche', 'La bouche', 8], ['harmonie', 'Harmonie', 3]] },
  sur100: { label: 'Sur 100', total: 100, parties: [['oeil', 'L’œil', 15], ['nez', 'Le nez', 30], ['bouche', 'La bouche', 44], ['harmonie', 'Harmonie', 11]] },
  simple20: { label: 'Note unique sur 20', total: 20, parties: [] }, simple10: { label: 'Note unique sur 10', total: 10, parties: [] }, hedonique9: { label: 'Appréciation sur 9 points', total: 9, parties: [] },
};
const DG_DECISIONS = [['retenu', 'À retenir', 'ok'], ['a_revoir', 'À revoir', 'warn'], ['ecarte', 'À écarter', 'bad']];
// familles d'arômes et descripteurs (roue des arômes)
const DG_AROMES = [
  ['fruits_blancs', 'Fruits blancs et jaunes', ['Pomme', 'Poire', 'Pêche', 'Abricot', 'Mirabelle', 'Melon', 'Coing', 'Raisin muscat']],
  ['agrumes', 'Agrumes', ['Citron', 'Pamplemousse', 'Orange', 'Mandarine', 'Bergamote', 'Zeste']],
  ['fruits_exotiques', 'Fruits exotiques', ['Ananas', 'Fruit de la passion', 'Litchi', 'Mangue', 'Banane', 'Noix de coco']],
  ['fruits_rouges', 'Fruits rouges et noirs', ['Fraise', 'Framboise', 'Groseille', 'Cerise', 'Cassis', 'Mûre', 'Myrtille']],
  ['fruits_cuits', 'Fruits cuits et confits', ['Compote', 'Confiture', 'Pâte de coing', 'Pâte de fruits', 'Fruits confits']],
  ['fruits_secs', 'Fruits secs et à coque', ['Amande', 'Noisette', 'Noix', 'Pistache', 'Raisin sec', 'Abricot sec', 'Figue sèche', 'Pruneau', 'Datte']],
  ['fleurs', 'Fleurs', ['Fleurs blanches', 'Acacia', 'Aubépine', 'Tilleul', 'Fleur d’oranger', 'Rose', 'Violette', 'Fleurs séchées']],
  ['vegetal_frais', 'Végétal frais', ['Herbe coupée', 'Bourgeon de cassis', 'Buis', 'Fougère', 'Menthe', 'Poivron', 'Rafle']],
  ['vegetal_sec', 'Végétal sec et plantes aromatiques', ['Foin', 'Paille', 'Tabac', 'Thé', 'Infusion', 'Réglisse', 'Eucalyptus', 'Pin']],
  ['epices', 'Épices', ['Vanille', 'Cannelle', 'Clou de girofle', 'Poivre', 'Anis', 'Gingembre', 'Muscade', 'Curry']],
  ['boulangerie', 'Boulangerie et pâtisserie', ['Mie de pain', 'Pain frais', 'Brioche', 'Biscuit', 'Pâtisserie', 'Levure']],
  ['lacte', 'Lacté', ['Beurre', 'Crème', 'Lait', 'Yaourt', 'Caramel au lait']],
  ['miel', 'Miel et cire', ['Miel', 'Cire d’abeille', 'Pain d’épices', 'Hydromel']],
  ['grille', 'Grillé et torréfié', ['Pain grillé', 'Biscotte', 'Café', 'Moka', 'Cacao', 'Chocolat', 'Caramel', 'Fumé']],
  ['boise', 'Boisé', ['Chêne', 'Bois neuf', 'Bois sec', 'Santal', 'Cèdre']],
  ['mineral', 'Minéral', ['Craie', 'Silex', 'Pierre à fusil', 'Iode', 'Mine de crayon']],
  ['sous_bois', 'Sous-bois', ['Humus', 'Mousse (sous-bois)', 'Champignon', 'Truffe', 'Feuille morte']],
  ['animal', 'Animal', ['Cuir', 'Gibier', 'Fourrure', 'Musc']],
  ['evolution', 'Évolution', ['Fruits à l’alcool', 'Madère', 'Noix (rancio)', 'Liqueur']],
];
// altérations, par famille — chacune avec ses descripteurs usuels et une cause à rechercher (aide, jamais un diagnostic)
const DG_DEFAUTS = [
  ['vegetal', 'Végétal', ['Herbacé', 'Poivron vert', 'Lierre', 'Rafle'], 'Vendange insuffisamment mûre, triturations, extraction'],
  ['moisi', 'Moisi et terreux', ['Terre humide', 'Champignon', 'Poussière', 'Cave humide', 'Goût de bouchon'], 'Vendange altérée, contenant ou bouchon (géosmine, anisoles)'],
  ['acetique', 'Acétique', ['Piqué (vinaigre)', 'Acescent (colle, vernis)'], 'Acide acétique, acétate d’éthyle : bactéries acétiques, contact avec l’air'],
  ['reduit', 'Réduit', ['Œuf pourri', 'Ail, oignon', 'Chou', 'Caoutchouc', 'Allumette'], 'Composés soufrés : manque d’azote ou d’oxygène, lies'],
  ['oxyde', 'Oxydé', ['Pomme blette', 'Noix', 'Madérisé', 'Éventé'], 'Éthanal : contact avec l’air, protection insuffisante'],
  ['animal', 'Animal', ['Écurie', 'Sueur de cheval', 'Cuir', 'Encre', 'Goût de souris'], 'Phénols volatils (Brettanomyces), composés azotés'],
  ['lactique', 'Lactique', ['Beurre rance', 'Lait caillé', 'Yaourt', 'Choucroute'], 'Bactéries lactiques : piqûre lactique, diacétyle'],
  ['soufre', 'Dioxyde de soufre', ['Piquant', 'Allumette brûlée'], 'Sulfitage récent ou excessif'],
  ['lumiere', 'Goût de lumière', ['Chou cuit', 'Laine mouillée'], 'Exposition à la lumière (flacons clairs)'],
  ['visuel', 'Aspect', ['Trouble', 'Brunissement', 'Rosissement', 'Dépôt', 'Manque de couleur', 'Tuilé prématuré'], 'Casse, oxydation, levures ou bactéries, instabilité'],
  ['gout', 'Goût et toucher', ['Acide', 'Amer', 'Astringent', 'Sec', 'Mou'], 'Équilibre du vin : maturité, extraction, élevage'],
];
// fiches d'origine : rubriques et critères affichés (tout le reste est masqué, réglable)
const DG_FICHES = {
  rapide: { label: 'Fiche rapide', bareme: 'simple20', criteres: ['intensiteNez', 'aromes', 'acidite', 'defauts', 'note', 'commentaire', 'decision'] },
  complete: { label: 'Fiche complète', bareme: 'sur20', criteres: null }, // null : tous les critères qui conviennent au vin
  effervescent: { label: 'Fiche effervescent', bareme: 'sur20', criteres: null, effervescent: true },
  mout: { label: 'Fiche moût', bareme: 'simple20', criteres: ['intensiteCouleur', 'limpidite', 'intensiteNez', 'pureteNez', 'aromes', 'sucreMout', 'aciditeMout', 'amertume', 'defauts', 'note', 'commentaire', 'decision'] },
};
