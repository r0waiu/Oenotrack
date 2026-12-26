/* ============ RECHERCHE DES PAGES, RÉGLAGES ET GUIDES ; TROIS GUIDES DE PRISE EN MAIN (0.198.0-alpha.1, audit E-M11) ============
   La recherche de l'en-tête ne trouvait que des données. Ici, sans interface : les pages des modules, les réglages des Paramètres avec
   leurs mots courants (logo, langue, verrouillage, mot de passe, sauvegarde…) et leur classement. Rien n'est gardé dans la base.
   Libellés et mots-clés traduits comme les guides (table 17…-trad-198-c.js). */
// pages : t = module, s = sous-onglet, l = libellé (celui de la page), m = mots-clés, si(db) = page affichée seulement dans ce cas
const RECHERCHE_PAGES = [
  { t: 'cuverie', s: 'plan', l: 'Plan de cave', m: 'cuve contenant carte zone site prêt consigne' }, { t: 'cuverie', s: 'lots', l: 'Lots', m: 'lot stock vin' }, { t: 'cuverie', s: 'liste', l: 'Contenants (liste)', m: 'cuve fût barrique foudre' }, { t: 'cuverie', s: 'fermentations', l: 'Fermentations', m: 'densité température relevé' }, { t: 'cuverie', s: 'jaugeage', l: 'Barèmes de jaugeage', m: 'épalement hauteur volume' },
  { t: 'ops', s: 'journal', l: 'Journal des opérations', m: 'opération historique corriger modifier supprimer' }, { t: 'ops', s: 'pieds', l: 'Pieds de cuve', m: 'levain levure' }, { t: 'ops', s: 'liqueurs', l: 'Liqueurs de chaptalisation', m: 'sucre enrichissement' }, { t: 'ops', s: 'declass', l: 'Déclassements', m: 'revendication', si: (db) => moduleActif(db, 'declass') }, { t: 'ops', s: 'catalogue', l: 'Catalogue des opérations', m: 'formulaire personnaliser masquer opération' },
  { t: 'pressoir', s: 'pesees', l: 'Pesées', m: 'pesée raisin vendange ticket vente acheteur' }, { t: 'pressoir', s: 'marcs', l: 'Pressurages', m: 'marc carnet pressoir' }, { t: 'pressoir', s: 'releves', l: 'Relevés par apporteur', m: 'livreur kilos' }, { t: 'pressoir', s: 'bilan', l: 'Bilan', m: 'rendement kilos' }, { t: 'pressoir', s: 'contrats', l: 'Contrats & apports', m: 'contrat achat associé adhérent coopérative', si: (db) => caActif(db) }, // 0.200.0-alpha.1
  { t: 'tirage', s: 'preparer', l: 'Préparer', m: 'levain liqueur calcul tirage' }, { t: 'tirage', s: 'tirer', l: 'Tirer', m: 'chantier mixtion tirage' }, { t: 'tirage', s: 'fournitures', l: 'Fournitures', m: 'bouteille capsule bouchon' },
  { t: 'cave', s: 'bouteilles', l: 'Flacons', m: 'lattes remuage pointes bouteille' }, { t: 'cave', s: 'emplacements', l: 'Emplacements', m: 'galerie travée pile' }, { t: 'cave', s: 'remise', l: 'Remise en cercle', m: 'cuve flacons' }, { t: 'cave', s: 'caisses', l: 'Caisses & pupitres', m: 'gyropalette' },
  { t: 'degorgement', s: 'degorger', l: 'Dégorger', m: 'dosage dégorgement' }, { t: 'degorgement', s: 'liqueurs', l: 'Liqueurs d’expédition', m: 'dosage' }, { t: 'degorgement', s: 'habillage', l: 'Habillage & expédition', m: 'carton étiquette' }, { t: 'degorgement', s: 'transvasage', l: 'Transvasage', m: 'format flacon déclaration' }, // 0.200.0-alpha.1
  { t: 'mise', s: 'mettre', l: 'Mettre', m: 'mise bouteille flacons' }, { t: 'analyses', s: 'saisies', l: 'Saisies d’analyses', m: 'bulletin laboratoire' }, { t: 'analyses', s: 'echantillons', l: 'Échantillons', m: 'laboratoire code étiquette' },
  { t: 'degustation', s: 'seances', l: 'Dégustations', m: 'séance note' }, { t: 'degustation', s: 'fictifs', l: 'Projets d’assemblage', m: 'essai assemblage' },
  { t: 'intrants', s: 'stocks', l: 'Stocks & arrivages', m: 'réception intrant lot fournisseur' }, { t: 'intrants', s: 'regles', l: 'Produits & règles par revendication', m: 'intrant dose autorisé bio' }, { t: 'intrants', s: 'fiches', l: 'Fiches FT & FDS', m: 'fiche technique sécurité document' }, { t: 'intrants', s: 'labels', l: 'Labels & cahiers des charges', m: 'plafond SO₂ bio' }, { t: 'intrants', s: 'fourn', l: 'Fournisseurs', m: 'certificat' }, { t: 'intrants', s: 'catalogues', l: 'Catalogues', m: 'fournisseur produit œnologique' }, // 0.200.0-alpha.1
  { t: 'hygiene', s: 'journal', l: 'Journal d’hygiène', m: 'nettoyage désinfection' }, { t: 'hygiene', s: 'afaire', l: 'À faire', m: 'nettoyage tâche retard' }, { t: 'hygiene', s: 'plan', l: 'Plan de nettoyage', m: 'fréquence échéance' }, { t: 'hygiene', s: 'produits', l: 'Produits d’hygiène', m: 'détergent désinfectant' },
  { t: 'equipements', s: 'parc', l: 'Parc', m: 'matériel équipement pompe' }, { t: 'equipements', s: 'maintenance', l: 'Maintenance', m: 'entretien panne' }, { t: 'equipements', s: 'verif', l: 'Vérifications', m: 'contrôle périodique étalonnage' },
  { t: 'trace', s: 'chercher', l: 'Chercher', m: 'traçabilité chaîne lot' }, { t: 'trace', s: 'rappel', l: 'Rappel d’un lot', m: 'bloquer retrait clients prévenir' }, { t: 'trace', s: 'audit', l: 'Audits', m: 'auditeur certification' }, { t: 'trace', s: 'conformite', l: 'Conformité réglementaire', m: 'alerte plafond dépassement' }, { t: 'trace', s: 'documents', l: 'Documents à imprimer', m: 'rapport fiche imprimer' },
  { t: 'registres', s: 'registres', l: 'Registres', m: 'contrôle douane exporter' }, { t: 'registres', s: 'declarations', l: 'Déclarations', m: 'douane récolte production' }, { t: 'registres', s: 'drm', l: 'DRM', m: 'douane déclaration mensuelle', si: (db) => docExpActif(db, 'drm') }, { t: 'registres', s: 'bilan', l: 'Bilan matière', m: 'entrées sorties pertes' },
];
// mots courants des rubriques des Paramètres (leur libellé vient de PARAMS_ITEMS, 68-params)
const RECHERCHE_RUBRIQUES = {
  structure: 'vigneron négoce coopérative prestataire activité essentiel complet simplifier afficher masquer cacher page niveau formulaire champs alléger', // 0.200.0-alpha.1 ; 0.201.0-alpha.1 : formulaires allégés
  entreprise: 'société adresse identifiant EVV accise', sites: 'bâtiment pièce local zone', apporteurs: 'client fournisseur vendeur partenaire certificat bio', profil: 'cru parcelle appellation région cépage', campagnes: 'année millésime figer', listes: 'cépage stade couleur fraction bio perte', codification: 'numéro de lot code règle', contenants: 'matière couleur forme cuve', calculs: 'coefficient seuil sucre alerte',
  utilisateurs: 'compte identifiant connexion profil', garde: 'virus fichier restauration', ia: 'intelligence artificielle clé', sauvegarde: 'copie synchronisation cloud', modules: 'onglet afficher masquer', experimental: 'douane DRM déclaration', carte: 'IGN parcelle', base: 'version thème',
};
// réglages précis : r = rubrique, l = libellé, m = mots-clés, c = endroit montré à l'ouverture
const RECHERCHE_REGLAGES = [
  { r: 'entreprise', l: 'Logo de la société', m: 'logo en-tête image', c: '.logo-depot' },
  { r: 'base', l: 'Langue de l’interface', m: 'langue traduction anglais allemand espagnol italien portugais', c: '[data-langue-params]' }, { r: 'base', l: 'Charte graphique', m: 'couleur thème apparence', c: '[data-charte-choix]' }, { r: 'base', l: 'Mode d’affichage', m: 'sombre clair nuit', c: '[data-mode-choix]' }, { r: 'base', l: 'Animations', m: 'réduire mouvement', c: '[data-animations-reglage]' }, { r: 'base', l: 'Installer l’application', m: 'téléphone tablette icône', c: '[data-installer]' }, { r: 'base', l: 'Configuration guidée', m: 'questionnaire démarrer commencer', c: '[data-config-guidee]' },
  { r: 'utilisateurs', l: 'Verrouillage automatique', m: 'verrouiller écran délai inactivité', c: '[data-champ="verrouMin"] || [data-activation]' }, { r: 'utilisateurs', l: 'Mots de passe et comptes', m: 'mot de passe identifiant connexion administrateur', c: '[data-utilisateurs] || [data-activation]' }, { r: 'utilisateurs', l: 'Empreinte, visage ou code PIN', m: 'clé d’accès empreinte', c: '[data-mes-cles] || [data-activation]' }, { r: 'utilisateurs', l: 'Journal des accès', m: 'historique qui modifié', c: '[data-journal-acces] || [data-activation]' },
  { r: 'sauvegarde', l: 'Sauvegarder ou restaurer la base', m: 'sauvegarde restaurer importer exporter fichier copie', c: '[data-fichier-complet]' }, { r: 'sauvegarde', l: 'Synchronisation entre appareils', m: 'Google Drive OneDrive Dropbox dossier réseau', c: '[data-sync-section]' }, { r: 'sauvegarde', l: 'Mot de passe de l’équipe (chiffrement)', m: 'chiffrer mot de passe', c: '[data-chiffrement]' }, { r: 'sauvegarde', l: 'Documents joints', m: 'pdf place espace', c: '[data-docs-joints]' }, { r: 'sauvegarde', l: 'Réinitialiser à vide', m: 'effacer repartir zéro exemple', c: '[data-reinit-vide]' },
  { r: 'garde', l: 'Points de restauration', m: 'revenir en arrière annuler', c: '[data-points-restauration]' }, { r: 'modules', l: 'Onglet ouvert au démarrage', m: 'démarrage connexion première page', c: '[data-onglet-defaut]' },
  { r: 'calculs', l: 'Seuils du suivi et de « Ma journée »', m: 'seuil rappel ouillage relevé', c: '[data-suivi-seuils]' }, { r: 'calculs', l: 'Enrichissement et chaptalisation', m: 'sucre coefficient MCR', c: '[data-enrich-reglages]' }, { r: 'listes', l: 'Revendications', m: 'bio demeter HVE label', c: '[data-qualifs-editor]' },
];
const rechercheMots = (q) => norm(q || '').split(/[^\p{L}\p{N}₂]+/u).filter((x) => x.length > 1);
// rang d'un élément : 0 = tous les mots dans le libellé, 1 = libellé et mots-clés, 2 = avec le texte ; -1 : absent. `champs` = [libellé, mots-clés, texte]
// `debut` : chaque mot cherché au début d'un mot (pages et réglages) ; sinon n'importe où (guides, comme avant)
// un champ = un texte ou une liste de textes, chacun traduit à part (une phrase assemblée n'a pas de traduction : chaque motif serait essayé, plusieurs secondes hors du français) ; `max` : rang au-delà duquel rien n'est lu
function rechercheRang(champs, mots, t, debut, max) {
  const tr = typeof t === 'function' ? t : (x) => x; const texte = (c) => { const s = ` ${[].concat(c).filter(Boolean).map((x) => `${norm(x)} ${norm(tr(x))}`).join(' ')}`; return debut ? s.replace(/['’«»(),.:;/&-]+/g, ' ') : s; }; let T = '';
  const fin = max === undefined ? champs.length : Math.min(champs.length, max + 1);
  for (let i = 0; i < fin; i += 1) { T += texte(champs[i]); if (mots.every((m) => T.includes(debut ? ` ${m}` : m))) return i; }
  return -1;
}
// éléments classés par rang puis dans leur ordre : L = [{ l, m, ou… }] → même objets
function pagesChercher(L, q, t) {
  const mots = rechercheMots(q); if (!mots.length || norm(q).trim().length < 3) return [];
  return (L || []).map((x, i) => ({ x, i, k: rechercheRang([x.l, x.m, x.ou], mots, t, true) })).filter((y) => y.k >= 0).sort((a, b) => a.k - b.k || a.i - b.i).map((y) => y.x);
}
// pages affichées et permises (`voir(module)`) ; 0.200.0-alpha.1 : une page cachée (type de structure, niveau, module désactivé) est trouvée aussi,
// marquée `cache` = clé de l'élément à réafficher dans Paramètres › Structure & affichage
const recherchePages = (db, voir, uid) => RECHERCHE_PAGES.filter((x) => (uid !== undefined || moduleActif(db, x.t)) && (!voir || voir(x.t)) && (!x.si || x.si(db)))
  .map((x) => { const c = uid === undefined ? '' : rechercheCache(db, uid, x.t, x.s); return c ? { ...x, cache: c } : x; });
// clé de l'élément qui cache une page (le module d'abord), '' si elle est affichée
const rechercheCache = (db, uid, mod, sub) => (!structureVisible(db, uid, `module:${mod}`) ? `module:${mod}` : sub && !structurePageVisible(db, uid, mod, sub) ? (mod === 'params' ? `params:${sub}` : `sub:${mod}:${sub}`) : '');

/* ---------- trois guides de prise en main (demandés par l'audit) ---------- */
GUIDES.unshift(
  { id: 'bien-commencer', theme: 'prise', modules: [], titre: 'Bien commencer', resume: 'De la société au premier vin en cuve : l’ordre conseillé pour une base neuve.', mots: 'commencer démarrer débuter premier pas début installation base vide configuration langue logo stock de départ',
    etapes: [
      { titre: 'Répondre à quelques questions', texte: 'Paramètres › Affichage & application › « Configuration guidée » : région, types de vins, équipe. Œnotrack n’affiche ensuite que ce qui vous sert ; tout reste modifiable. La langue se change sur la même page.', module: 'params', sub: 'base', cible: '[data-config-guidee] || [data-params-rubrique="base"] .params-retour' },
      { titre: 'Société, logo et opérateurs', texte: 'Paramètres › Société & opérateurs : nom, adresse, logo (repris sur les fiches et les rapports) et liste des personnes qui saisissent.', module: 'params', sub: 'entreprise', cible: '.logo-depot || [data-identifiants-societe] || [data-params-rubrique="entreprise"] .params-retour' },
      { titre: 'Créer les cuves et les fûts', texte: 'Cuverie › « ＋ Nouveau contenant », ou « ＋ Plusieurs contenants » pour une série : nom, capacité, matière.', module: 'cuverie', sub: 'plan', cible: '[data-cont-lot-ouvrir]' },
      { titre: 'Saisir le vin déjà en cave', texte: '« ＋ Opération » › « Réception de vin », origine « Stock de départ » : un lot par cuve, ou un lot réparti dans plusieurs cuves. Les volumes et la traçabilité partent de là.', module: 'ops', sub: 'journal', cible: '[data-nouvelle-op] || [data-groupe]' },
      { titre: 'Entrer les produits œnologiques', texte: 'Intrants & Stocks › « Stocks & arrivages » : produits et lots reçus. Une opération propose ensuite le bon lot du fournisseur.', module: 'intrants', sub: 'stocks', cible: '@onglets || main' },
      { titre: 'Protéger et sauvegarder', texte: 'Paramètres › Sauvegarde & Drive : reliez un dossier ou enregistrez une sauvegarde. À plusieurs, créez les comptes dans « Utilisateurs & droits ».', module: 'params', sub: 'sauvegarde', cible: '[data-sync-section] || [data-params-rubrique="sauvegarde"] .params-retour' },
    ] },
);
GUIDES.push(
  { id: 'corriger-operation', theme: 'vinif', modules: ['ops'], titre: 'Corriger ou supprimer une opération', resume: 'Modifier une saisie, la supprimer, revenir en arrière, reprendre une saisie fermée.', mots: 'corriger modifier erreur supprimer annuler effacer retour en arrière reprendre saisie fermée historique',
    etapes: [
      { titre: 'Retrouver l’opération', texte: 'Opérations & Assemblages › Journal : filtrez par date, lot ou type. La fiche d’une cuve ou d’un lot liste aussi ses opérations.', module: 'ops', sub: 'journal', cible: '[data-journal]' },
      { titre: 'La modifier', texte: '« Modifier » sur la ligne rouvre le formulaire. Volumes, doses et composition sont recalculés ; si des opérations saisies ensuite en dépendent, Œnotrack les liste avant d’enregistrer.', module: 'ops', sub: 'journal' },
      { titre: 'La supprimer', texte: '« ⋯ » sur la ligne › « Supprimer… », puis confirmez. Le message qui suit propose « Annuler » pendant dix secondes.', module: 'ops', sub: 'journal' },
      { titre: 'Corriger une saisie groupée', texte: 'Sur la ligne d’un groupe, « ✎ Corriger le groupe » rouvre tous ses contenants ; « ⋯ » › « Annuler le groupe… » les retire ensemble.', module: 'ops', sub: 'journal' },
      { titre: 'Reprendre une saisie fermée', texte: 'Un formulaire fermé sans enregistrer (Échap, « Annuler », retour) n’est pas perdu : « Saisie fermée · Reprendre » le rouvre tel quel pendant dix secondes.' },
      { titre: 'Revenir plus loin en arrière', texte: 'Paramètres › Sécurité des importations › « Points de restauration » : l’état de la base avant un import ou un remplacement. Une campagne figée se rouvre d’abord par le bouton à côté de son nom.', module: 'params', sub: 'garde', cible: '[data-points-restauration] || [data-garde] || [data-params-rubrique="garde"] .params-retour' },
    ] },
  { id: 'ouiller', theme: 'vinif', modules: ['cuverie', 'ops'], titre: 'Ouiller les fûts', resume: 'Voir quels fûts attendent, les remplir d’une même cuve en une saisie, régler le rappel.', mots: 'ouiller ouillage ouillages fût barrique foudre plein compléter remplir niveau rappel',
    etapes: [
      { titre: 'Voir les fûts à ouiller', texte: '« Ma journée » liste les contenants en bois dont le dernier ouillage est trop ancien ; « ⤓ Ouiller » ouvre le formulaire sur le bon fût.', cible: '[data-ma-journee-ouvrir] || [data-barre-basse-item="afaire"]' },
      { titre: 'Les repérer sur le plan', texte: 'Cuverie › « Suivi » › « Ouillage » : chaque fût porte le nombre de jours depuis son dernier ouillage ou remplissage.', module: 'cuverie', sub: 'plan', cible: '[data-suivi-choix] || [data-cuverie-affichage] || .sitebar' },
      { titre: 'Saisir l’ouillage', texte: '« ＋ Opération » › « Ouillage » : cuve d’où vient le vin, fût à remplir, volume. « ＋ Autre destination » ajoute d’autres fûts remplis de la même cuve.', module: 'ops', sub: 'journal', cible: '[data-nouvelle-op] || [data-groupe]' },
      { titre: 'Ce que devient le lot', texte: 'Le vin d’ouillage rejoint le lot déjà dans le fût et sa composition en tient compte. S’il est d’une revendication inférieure, Œnotrack le signale.' },
      { titre: 'Régler le rappel', texte: 'Paramètres › Calculs œnologiques › « Suivi de la cuverie et « Ma journée » » : ouillage tous les n jours et délai avant retard.', module: 'params', sub: 'calculs', cible: '[data-suivi-seuils] || [data-params-item="calculs"] || [data-params-rubrique="calculs"] .params-retour' },
    ] },
);

/* ---------- 0.200.0-alpha.1 : type de structure et niveau ---------- */
GUIDES.unshift(
  { id: 'structure', theme: 'prise', modules: [], titre: 'Montrer moins d’écrans, ou retrouver une page cachée', resume: 'Votre activité et le niveau Essentiel ou Complet règlent ce qui est affiché ; chaque page se réaffiche au même endroit.', mots: 'simplifier essentiel complet cacher masquer afficher page disparue menu vigneron négoce coopérative adhérent prestataire activité niveau',
    etapes: [
      { titre: 'Dire votre activité', texte: 'Paramètres › Structure & affichage : cochez Vigneron, Négoce, Coopérative ou Prestataire (plusieurs choix possibles). Ce qui est propre à une autre activité est caché.', module: 'params', sub: 'structure', cible: '[data-structure-type] || [data-params-item="structure"] || [data-params-rubrique="structure"] .params-retour' },
      { titre: 'Choisir le niveau de l’équipe', texte: '« Essentiel » garde les écrans de tous les jours ; « Complet » montre tout ce qui sert à votre activité. Une page cachée revient d’elle-même dès qu’elle contient des données. Rien n’est supprimé.', module: 'params', sub: 'structure', cible: '[data-structure-niveau] || [data-params-item="structure"] || [data-params-rubrique="structure"] .params-retour' },
      { titre: 'Choisir votre propre niveau', texte: '« Pour moi » : quand chacun a son identifiant, chaque personne peut passer en Essentiel ou en Complet, sur tous ses appareils, sans changer celui des autres. Le même choix est dans la fiche de son compte (son nom, en haut de la page).', module: 'params', sub: 'structure', cible: '[data-structure-moi] || [data-params-item="structure"] || [data-params-rubrique="structure"] .params-retour' },
      { titre: 'Activer les options de votre activité', texte: 'Contrats d’achat, coopérative, vins de vos clients et documents administratifs (expérimentaux, activés par un administrateur) sont réunis plus bas sur la même page.', module: 'params', sub: 'structure', cible: '[data-structure-options] || [data-params-item="structure"] || [data-params-rubrique="structure"] .params-retour' },
      { titre: 'Retrouver une page cachée', texte: 'Tapez son nom dans la recherche de l’en-tête : « Afficher » mène à son réglage, dans la carte de son module. Basculez son interrupteur : la page revient pour toute l’équipe. Une ligne cachée dit pourquoi (le niveau, votre activité, vous) ; « ↺ » la remet au choix automatique.', module: 'params', sub: 'structure', cible: '[data-structure-elements] || [data-params-item="structure"] || [data-params-rubrique="structure"] .params-retour' },
    ] },
);
