/* ============ RECHERCHE DES GUIDES : PETITS MOTS ET MOTS COURANTS (0.203.0-alpha.1) ============
   Écrits à la main, sans accents, jamais affichés : ce que tape une personne → les mots des guides (16zazj). */
const RECH_VIDES = new Set(('a ai as au aux avec avoir c ce ces cet cette comment d dans de des deux du elle en est et etre fait faire faut il ils j je l la le les leur lui m ma mais me mes mon n ne nos notre nous on ou par pas plus pour pouvoir puis puisje qu quand que quel quelle qui quoi s sa se ses si sont suis sur ta te tes ton tout tous toute tu un une va veut veux vos votre vous y '
  + 'how do i to the an of my is are can what where when with for in from '
  + 'como el los las mi mis para por con una del que '
  + 'come il gli dei delle mio mia miei per di '
  + 'wie ich der die das den dem ein eine einen mein meine und zu fur mit ist kann von '
  + 'os as um uma meu minha meus com no na do da').split(/\s+/));
// mots tapés → mots des guides ; un mot tapé vaut aussi pour sa famille (rechFamille). Quelques mots d'autres langues mènent aux mêmes guides
const RECH_SYNONYMES = [
  ['bouteille bottle bottles botella botellas bottiglia bottiglie flasche flaschen garrafa garrafas', 'flacon flacons'], ['casser casse cassee brise briser perdu perdue broken', 'casse prelevement'],
  ['soufre soufrer so2 sulfite sulfites sulfiter metabisulfite sulphur sulfur azufre zolfo schwefel enxofre', 'sulfitage'],
  ['salarie employe saisonnier stagiaire collegue ouvrier collaborateur personne equipier embaucher recruter employee worker', 'utilisateur compte'],
  ['tromper trompe trompee faux fausse bourde rate ratee mistake wrong', 'erreur corriger'], ['effacer enlever retirer annuler undo delete', 'supprimer annuler'],
  ['oublie oublier oubliee perdu perdue egare forgot forgotten olvidado vergessen esquecido', 'oublie'], ['restaurer recuperer retrouver rendre revenir restore recover', 'restaurer restauration recuperer'],
  ['changer remplacer nouveau nouvelle neuf neuve change', 'changer autre nouveau remplacer'], ['donnees donnee base cave data datos daten dati dados', 'donnees sauvegarde base'], ['portable mobile smartphone phone', 'telephone'], ['pc mac tablette ipad', 'ordinateur appareil tablette'],
  ['sauver copie backup copier', 'sauvegarde'], ['drive cloud nuage', 'drive synchronisation'], ['synchro synchroniser', 'synchronisation'], ['ouiller ouillage', 'ouiller ouillage'],
  ['barrique barriques futs tonneau tonneaux fut barrel barrels', 'fut barrique'], ['plein remplir completer', 'plein ouillage remplir'],
  ['cahier livre registre registres', 'registre cahier'], ['douanier douane douanes fraudes fraude repression inspecteur inspection', 'douane controle'],
  ['vendre vente ventes vendu client clients', 'vente expedition vendre client'], ['raisin raisins vendange vendanges', 'raisin pesee vendange'], ['mettre mise embouteiller embouteillage tirer', 'mise mettre'],
  ['assembler assemblage melanger melange coupage', 'assemblage'], ['onglet onglets page pages menu ecran bouton module', 'page onglet ecran'], ['cacher masquer enlever disparu disparue', 'cacher masquer disparue'],
  ['debuter demarrer debut debutant', 'commencer debuter'], ['sucre sucrer chaptaliser chaptalisation', 'enrichissement sucre'], ['labo laboratoire resultat resultats', 'laboratoire resultats analyses'],
  ['nettoyer laver lavage menage cleaning', 'nettoyage'], ['reparer reparation panne entretien', 'maintenance panne entretien'], ['imprimante papier print', 'imprimer impression'], ['etiquette etiquettes', 'etiquette code'],
  ['commande livraison recevoir recu', 'reception arrivage'], ['peser poids balance camion', 'pesee balance'], ['mdp password contrasena passwort', 'mot de passe'], ['rappeler rappel retirer', 'rappel retrait'],
  ['prelevement gouter degustation deguster', 'degustation prelevement'], ['temperature densite releve releves', 'releve fermentation densite'], ['tache taches rappels', 'taches ma journee'],
  ['chef patron admin administrateur', 'administrateur compte'], ['part partir parti partie depart licencie quitte quitter', 'depart quitter desactiver'], ['excel tableur csv', 'tableur excel'], ['cadastre parcelle vigne vignes', 'parcelle vignoble'],
].map(([de, vers]) => [de.split(' '), vers.split(' ').filter((x) => x !== 'de' && x !== 'ma')]);
