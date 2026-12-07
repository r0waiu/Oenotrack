/* ============ GUIDES « COMMENT FAIRE ? » (0.56.0-alpha.1) ============
   Bibliothèque de guides pas à pas, dans le code (jamais dans la base), lisibles sans IA. Chaque guide appartient à un thème
   (GUIDES_THEMES) et à un ou plusieurs modules (`modules` : tous affichés et autorisés, sinon le guide n'est pas proposé) ; chaque étape
   a un titre court, un texte, et éventuellement l'écran à ouvrir (`module`, `sub` ou `clic` comme la visite guidée) et l'élément à
   montrer (`cible`, même syntaxe que VISITE_CHAPITRES : « A || B », « @onglets », `ouvrir`). « Me montrer » rejoue les étapes qui ont une
   cible dans la visite guidée (guideParcours). Les guides alimentent aussi la documentation de l'assistant IA (iaAideDoc, `guides`).
   `si(db)` (guide ou étape) : proposé seulement si la fonction est en service (déclarations de tirage, cuves closes), conditions de la visite.
   Un guide = une entrée de GUIDES traduite dans les 6 langues (table 17zzo) ; une cible nouvelle = vérifiée par t113. */
const GUIDES_THEMES = [
  { id: 'prise', label: 'Prise en main', icone: '🧭' },
  { id: 'vendange', label: 'Vendange & pressoir', icone: '🍇' },
  { id: 'vinif', label: 'Vinification', icone: '🛢' },
  { id: 'intrants', label: 'Intrants & conformité', icone: '⚖' },
  { id: 'tirage', label: 'Tirage & prise de mousse', icone: '🍾' },
  { id: 'cave', label: 'Cave, dégorgement & expédition', icone: '🥂' },
  { id: 'equipe', label: 'Équipe & sécurité', icone: '🔐' },
  { id: 'donnees', label: 'Données & réglages', icone: '⚙' },
];
const GUIDES = [
  { id: 'naviguer', theme: 'prise', modules: [], titre: 'Trouver un écran et une information', resume: 'Onglets, recherche globale et onglet ouvert au démarrage.', mots: 'navigation recherche onglet ctrl+k démarrage dernière page',
    etapes: [
      { titre: 'Chercher partout', texte: 'Tapez un code de lot, une cuve ou une pesée dans la recherche de l’en-tête (Ctrl+K) : la fiche s’ouvre directement ; « Tout voir dans Traçabilité » élargit la recherche.', cible: '[data-recherche-globale]' },
      { titre: 'Les onglets', texte: 'Un onglet par module ; « Vinification » regroupe Cuverie & lots, Opérations, À réaliser et le Plan de vinification. Le dernier sous-onglet ouvert est retenu.', cible: '#tab-vinification || [role=tablist]' },
      { titre: 'Onglet ouvert au démarrage', texte: 'Paramètres › Modules : choisissez l’onglet ouvert au démarrage, à la connexion et au déverrouillage (par exemple la dernière page visitée).', module: 'params', sub: 'modules', cible: '[data-onglet-defaut] || [data-params-rubrique="modules"] .params-retour' },
    ] },
  // 0.66.0-alpha.1 : installer Œnotrack comme une application sur chaque système
  { id: 'installer', theme: 'prise', modules: [], titre: 'Installer Œnotrack sur un ordinateur, un téléphone ou une tablette', resume: 'Windows, macOS, iPhone et iPad, Android et Linux : gratuit, sans magasin d’applications.', mots: 'installer installation application appli windows mac macos iphone ipad android linux écran d’accueil dock bureau hors ligne pwa',
    etapes: [
      { titre: 'Votre système reconnu', texte: 'Paramètres › Affichage & application › « Application sur téléphone, tablette et ordinateur » : le système de l’appareil est reconnu et les gestes à faire sont affichés ; les autres systèmes restent consultables.', module: 'params', sub: 'base', cible: '[data-installer] || [data-params-item="base"] || [data-params-rubrique="base"] .params-retour' },
      { titre: 'Installer', texte: '« 📲 Installer maintenant » quand le navigateur le permet ; sinon, suivez les étapes (par exemple, sur iPhone : Partager › « Sur l’écran d’accueil »).', module: 'params', sub: 'base', cible: '[data-installer] || [data-params-item="base"] || [data-params-rubrique="base"] .params-retour' },
      { titre: 'Sur les autres appareils', texte: 'Ouvrez Œnotrack en ligne (oenotrack.pages.dev ou votre adresse) sur chaque appareil et installez-le de la même façon ; la page de présentation montre aussi les gestes. Pour partager les données, reliez les appareils par votre Drive.' },
    ] },
  { id: 'campagne', theme: 'prise', modules: [], titre: 'Changer de campagne, la figer ou la rouvrir', resume: 'La pastille de la campagne et la gestion des campagnes.', mots: 'campagne millésime figer rouvrir clôture vendange',
    etapes: [
      { titre: 'Campagne affichée', texte: 'Choisissez la campagne dans l’en-tête : tout l’affichage suit (lots, volumes, registres).', cible: '.hdr-camp' },
      { titre: 'Figer ou rouvrir', texte: 'La pastille « Ouverte » ouvre le menu « Figer la campagne… » ; une campagne figée n’est plus modifiable, sa réouverture est tracée.', cible: '[data-camp-etat] || .hdr-camp' },
      { titre: 'Créer une campagne', texte: 'Paramètres › Campagnes : dates de début et de fin ; une campagne antérieure démarre vide.', module: 'params', sub: 'campagnes', cible: '[data-params-item="campagnes"] || [data-params-rubrique="campagnes"] .params-retour' },
    ] },
  { id: 'vignoble', theme: 'prise', modules: [], titre: 'Décrire son vignoble et ses parcelles', resume: 'Région, appellations, types de vins, parcelles et carte du cadastre.', mots: 'vignoble région appellation type de vin commune parcelle cadastre carte IGN complantation',
    etapes: [
      { titre: 'Vignoble', texte: 'Région, appellations, types de vins, communes et parcelles : Œnotrack s’adapte aussitôt (onglets, opérations, fractions), avec des exceptions possibles.', module: 'params', sub: 'profil', cible: '[data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' },
      { titre: 'Plusieurs vignobles', texte: 'Vignoble › Région : cliquez sur chaque bassin où vous produisez ; pressurage et enrichissement suivent l’origine de la vendange, les appellations inutilisées d’un vignoble quitté sont retirées.', module: 'params', sub: 'profil', cible: '[data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' }, // 0.57.0-alpha.1
      { titre: 'Carte & cadastre', texte: 'Carte du cadastre des parcelles (Vignoble › Parcelles) : données publiques téléchargées à la demande, fond de carte choisi sur la carte, une parcelle sur plusieurs numéros cadastraux, numéros retrouvés à la création d’une parcelle.', module: 'params', sub: 'carte', cible: '[data-params-item="carte"] || [data-params-rubrique="carte"] .params-retour' },
      { titre: 'Localiser une parcelle', texte: 'Dans la liste des parcelles, « 📍 Localiser » centre la carte sur la parcelle et la met en évidence ; sa référence cadastrale et la carte disent la même chose (saisir une référence la relie, l’effacer la délie).', module: 'params', sub: 'profil', cible: '[data-vignoble] [role=tablist] || [data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' }, // 0.58.0-alpha.1
      { titre: 'Parcelles en complantation', texte: 'Une parcelle peut porter plusieurs cépages : case « Complantation » de son formulaire, sans nombre de pieds. À la pesée, « Complantation (…) » répartit les kilos à parts égales entre ses cépages, signalé « proportions non connues » jusqu’aux lots et aux bouteilles.', module: 'params', sub: 'profil', cible: '[data-vignoble] [role=tablist] || [data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' }, // 0.71.0-alpha.1
    ] },
  { id: 'pesee-marc', theme: 'vendange', modules: ['pressoir'], titre: 'Enregistrer une pesée puis un pressurage', resume: 'Registre des pesées, marcs, fractions et carnet de pressoir.', mots: 'pesée ticket balance marc pressurage carnet cuvée taille rebêche fraction TAP',
    etapes: [
      { titre: 'Nouvelle pesée', texte: 'Pressoir › Pesées › « ＋ Nouvelle pesée » : apporteur, cru, cépage, poids, TAP et état sanitaire ; le ticket de pesée se joint ou se lit par l’assistant IA.', module: 'pressoir', sub: 'pesees', cible: '[data-nouvelle-pesee]' },
      { titre: 'Nouveau marc', texte: 'Sous-onglet Pressurages : regroupez les pesées d’un marc, puis saisissez les fractions (cuvée, taille, rebêches) et leurs cuves.', module: 'pressoir', sub: 'marcs', cible: '[data-nouveau-marc] || @onglets' },
      { titre: 'Valider le marc', texte: 'La validation crée les lots dans les cuves et propose les étapes du plan de vinification ; un marc validé ne change ensuite qu’avec un motif tracé.', module: 'pressoir', sub: 'marcs', cible: '[data-valider-marc] || [data-nouveau-marc] || @onglets' },
      { titre: 'Carnet et relevés', texte: 'Carnet de pressoir, relevés par apporteur et bilan s’exportent depuis leurs sous-onglets.', module: 'pressoir', sub: 'bilan', cible: '@onglets' },
    ] },
  { id: 'rouge', theme: 'vendange', modules: ['pressoir'], si: (db) => profilVeutRouge(db), titre: 'Encuver, écouler et presser une vendange rouge', resume: 'Encuvage depuis les pesées, vin de goutte, vin de presse et rendement réel.', mots: 'rouge rosé encuvage écoulage vin de goutte vin de presse pressurage des marcs rendement cépage recalage',
    etapes: [
      { titre: 'Encuver la vendange', texte: 'Pressoir › Encuvage & écoulage › « ＋ Encuvage » : choisissez les pesées ; le volume en cuve est estimé par le rendement de chaque cépage, corrigeable à la saisie.', module: 'pressoir', sub: 'rouges', cible: '[data-encuvage-nouveau]' },
      { titre: 'Écouler le vin de goutte', texte: 'Le volume mesuré de vin de goutte part dans une nouvelle cuve et devient son propre lot, avec la composition et les parcelles de la vendange.', module: 'pressoir', sub: 'rouges', cible: '[data-vinif-rouge] > :first-child || [data-vinif-rouge]' },
      { titre: 'Presser les marcs', texte: 'Le vin de presse forme un second lot ; la cuve de vendange est vidée exactement, l’écart avec l’estimation est recalé par un jaugeage tracé, jamais compté comme perte. Le bilan donne le rendement réel et la part de presse.', module: 'pressoir', sub: 'rouges', cible: '[data-vinif-rouge] > :first-child || [data-vinif-rouge]' },
      { titre: 'Rendements par cépage', texte: 'Paramètres › Calculs œnologiques : litres par 100 kg de chaque cépage pour l’estimation (valeurs à vérifier).', module: 'params', sub: 'calculs', cible: '[data-rendements-encuvage] || [data-params-calculs] > :first-child || [data-params-item="calculs"] || [data-params-rubrique="calculs"] .params-retour' },
    ] },
  { id: 'doux', theme: 'vendange', modules: ['pressoir'], si: (db) => profilVeutTries(db), titre: 'Tries et mutage des vins doux', resume: 'Pesées marquées « trie n° », bilan par parcelle et mutage tracé.', mots: 'trie liquoreux moelleux vendanges tardives botrytis passerillé mutage alcool vin doux naturel vin de liqueur',
    etapes: [
      { titre: 'Marquer les tries', texte: 'À la pesée, indiquez le n° de trie, la richesse en sucre et l’état des raisins (botrytis, passerillé, surmûri).', module: 'pressoir', sub: 'pesees', cible: '[data-nouvelle-pesee]' },
      { titre: 'Bilan des tries', texte: 'Pressoir › Tries : kilos, sucres et TAP par parcelle et par trie, comparés à la richesse minimale du cahier des charges (alerte seulement).', module: 'pressoir', sub: 'tries', cible: '[data-tries]' },
      { titre: 'Muter', texte: 'Opérations › « ＋ Nouvelle opération » › Mutage : l’alcool est un intrant tracé (lot fournisseur, titre) ; son volume entre dans la cuve par un jaugeage tracé ; TAV obtenu ou alcool à ajouter pour un TAV visé, alertes des cahiers des charges.', module: 'ops', sub: 'journal', cible: '[data-nouvelle-op] || [data-groupe]' },
    ] },
  { id: 'enrichissement', theme: 'vinif', modules: [], titre: 'Calculer un enrichissement', resume: 'Saccharose, liqueur ou MCR selon les tables de chaptalisation du Comité Champagne.', mots: 'enrichissement chaptalisation saccharose sucre MCR moût concentré rectifié liqueur masse volumique TAP',
    etapes: [
      { titre: 'Réglages', texte: 'Paramètres › Calculs œnologiques : 16,83 g/L de glucose-fructose pour 1 % vol, saccharose et méthodes (sucre en kg/hL, liqueur dans du vin ou du moût, MCR en L/hL).', module: 'params', sub: 'calculs', cible: '[data-params-calculs] > :first-child || [data-params-item="calculs"] || [data-params-rubrique="calculs"] .params-retour' },
      { titre: 'À l’entrée des moûts', texte: 'Le formulaire d’entrée de moûts calcule l’enrichissement d’après les analyses ou la masse volumique à 20 °C, pour le TAV visé.', module: 'ops', sub: 'journal', cible: '[data-nouvelle-op] || [data-groupe]' },
      { titre: 'Simulateur de la cuve', texte: 'Dans la fiche d’une cuve, le simulateur d’enrichissement donne la quantité de sucre, de liqueur ou de MCR ; le seuil de la zone viticole de l’UE et celui de l’appellation sont rappelés.', module: 'cuverie', sub: 'plan', cible: '.planwrap || [data-cuverie-vide]' },
    ] },
  // 0.72.0-alpha.1 : fûts créés en lot, zones du plan, documents du matériel
  { id: 'zones-futs', theme: 'vinif', modules: ['cuverie'], titre: 'Ranger la cuverie en zones et créer des fûts en série', resume: 'Plusieurs contenants identiques d’un coup, zones du plan qui suivent leurs contenants, affichage et impression par zone, documents joints.', mots: 'zone fût barrique foudre série plan cuverie chai impression document alimentarité tonnelier',
    etapes: [
      { titre: 'Créer plusieurs fûts d’un coup', texte: 'Cuverie › « ＋ Plusieurs contenants » : capacité, matière, tonnelier, bloc « Fût » (essence, chauffe, millésime du premier vin), puis un préfixe et un numéro ou une liste de noms ; les noms déjà pris sont sautés.', module: 'cuverie', sub: 'plan', cible: '[data-cont-lot-ouvrir]' },
      { titre: 'Ranger les contenants dans des zones', texte: 'Au-dessus du plan, « ＋ Zone » : nommez la zone et cochez ses contenants. Pour un contenant : « 📍 Ranger dans une zone » de son menu « ⋯ » ou de sa fiche ; pour plusieurs : « ☑ Sélection multiple » puis « 📍 Ranger dans une zone ». L’encadré les entoure et les suit quand ils bougent.', module: 'cuverie', sub: 'plan', cible: '[data-zone-nouvelle] || .planwrap || [data-cuverie-vide]' },
      { titre: 'Régler une zone à la main', texte: 'Plan déverrouillé, glissez la zone (ses contenants suivent) ou tirez son coin : elle garde alors sa place et sa taille. Dans sa fiche, « ↺ Ajuster aux contenants » la fait de nouveau suivre ses contenants.', module: 'cuverie', sub: 'plan' },
      { titre: 'Afficher et imprimer une zone', texte: 'Sur un site, touchez une ou plusieurs zones au-dessus du plan : plan, cartes, liste et indicateurs s’y limitent ; « 🖨 Imprimer le plan » les reprend, une page par zone au choix. « Site entier » revient à tout le site.', module: 'cuverie', sub: 'plan', cible: '[data-zones-filtre] || .sitebar' },
      { titre: 'Joindre les documents', texte: 'Fiche d’un contenant ou d’un équipement › « 📎 Documents » : fiche technique, alimentarité, notice, certificats, rapports de contrôle, classés par catégorie, ouverts et téléchargés.', module: 'cuverie', sub: 'plan' },
    ] },
  { id: 'operation', theme: 'vinif', modules: ['ops'], titre: 'Saisir une opération de cuverie', resume: 'Sulfitage, débourbage, soutirage, assemblage… et où saisir le reste.', mots: 'opération sulfitage soutirage débourbage collage filtration assemblage journal motif remplir plein capacité',
    etapes: [
      { titre: 'Choisir l’opération', texte: 'Opérations › « ＋ Nouvelle opération » : cherchez l’opération, ou choisissez-la dans vos favoris, les dernières utilisées ou sa famille.', module: 'ops', sub: 'journal', cible: '[data-nouvelle-op] || [data-groupe]' },
      { titre: 'Remplir et valider', texte: 'Cuves de départ et d’arrivée, volumes, intrants avec leur lot fournisseur et opérateurs. Un message sous un champ indique ce qui manque ; un dépassement de dose demande un motif.', module: 'ops', sub: 'journal' },
      { titre: 'Remplir la cuve', texte: 'Les boutons « ⤒ Remplir la cuve » et « ⤒ Plein » d’une entrée de vin, d’une reprise, d’une entrée de moûts ou d’un transfert saisissent le volume qui fait le plein de chaque cuve, d’après ce qu’elle contient déjà (autre lot compris) ; le volume reste modifiable.', module: 'ops', sub: 'journal' }, // 0.75.0-alpha.1
      { titre: 'Opérations des autres onglets', texte: 'Les préparations et le tirage se saisissent dans Tirages, le remuage dans Cave, le dégorgement dans Dégorgement ; le journal reste complet.', module: 'ops', sub: 'journal', cible: 'select[aria-label="Type d’opération"]' },
      { titre: 'Corriger', texte: 'Dans le journal, « Modifier » ou « ⋯ » sur la ligne : toute modification garde sa trace.', module: 'ops', sub: 'journal', cible: 'select[aria-label="Type d’opération"]' },
    ] },
  { id: 'plan-vinif', theme: 'vinif', modules: ['plan'], titre: 'Mettre en place le plan de vinification', resume: 'Importer son tableur, l’adapter par variantes et le proposer à chaque nouveau lot.', mots: 'plan vinification instruction schéma protocole variante tableur excel étapes',
    etapes: [
      { titre: 'Importer le tableur', texte: 'Plan de vinification › « Importer un tableur » : votre plan Excel est repris tel quel (fractionnement, revendications, groupes de cépages, étapes).', module: 'plan', sub: 'plan', cible: '[data-planv-importer]' },
      { titre: 'Un plan par type de vin', texte: 'Créé depuis le Vignoble : cépages, fractions et revendications en colonnes ; un clic sur une case choisit les intrants et leur dose, qui préremplissent ensuite les opérations sur les cuves.', module: 'plan', sub: 'plan', cible: '[data-planv-nouveau-type]' },
      { titre: 'Modifier sur place', texte: 'Cliquez une case pour la modifier ; Entrée enregistre, Échap annule. Les outils de ligne insèrent, déplacent ou retirent une étape.', module: 'plan', sub: 'plan', cible: '[data-planv-edit] thead || [data-planv-tableau] thead || [data-planv-edit], [data-planv-tableau]' },
      { titre: 'Créer une variante', texte: 'Une variante vaut pour certains partenaires, crus, échelles, revendications, cépages ou fractions ; la plus précise s’applique au lot.', module: 'plan', sub: 'plan', cible: '[data-planv-variante]' },
      { titre: 'Proposer à la création d’un lot', texte: 'Activez la proposition : à chaque marc validé ou entrée de moûts, les étapes arrivent dans « À réaliser », dans l’ordre et sans date.', module: 'plan', sub: 'plan', cible: '[data-planv-proposer]' },
    ] },
  { id: 'reception', theme: 'intrants', modules: ['intrants'], titre: 'Réceptionner un intrant et suivre son stock', resume: 'Arrivage par lot fournisseur, utilisations et régularisations.', mots: 'arrivage réception intrant stock lot fournisseur inventaire régularisation casse péremption',
    etapes: [
      { titre: 'Nouvel arrivage', texte: 'Intrants › Stocks & arrivages › « ＋ Nouvel arrivage » : produit, lot fournisseur, quantité, DDM ; la photo de l’étiquette peut préremplir la fiche avec l’assistant IA.', module: 'intrants', sub: 'stocks', cible: '[data-recap-ouvrir]' },
      { titre: 'Suivre le restant', texte: 'Chaque lot fournisseur montre son restant et les lots de vin qui l’ont reçu ; la vue « Historique des mouvements » retrace tout.', module: 'intrants', sub: 'stocks', cible: 'select[aria-label="Vue"] || [data-recap-ouvrir]' },
      { titre: 'Régulariser', texte: '« ± Régulariser » : inventaire, casse, perte, péremption, échantillon ou retour, toujours avec son motif.', module: 'intrants', sub: 'stocks', cible: '[data-regul-ouvrir]' },
    ] },
  { id: 'regles', theme: 'intrants', modules: ['intrants'], titre: 'Régler les intrants autorisés par revendication', resume: 'Produits & règles par revendication, doses maximales et plafonds de SO₂.', mots: 'règle revendication bio demeter autorisé dose maximale plafond SO2 produit',
    etapes: [
      { titre: 'Produits & règles', texte: 'Intrants › Produits & règles par revendication : pour chaque produit, Oui / Non par revendication et dose maximale ; « Aligner » reprend l’avis du référentiel.', module: 'intrants', sub: 'regles', cible: '@onglets' },
      { titre: 'Plafonds et labels', texte: 'Labels & cahiers des charges : SO₂ total retenu par revendication, substances par label, produits concernés des catalogues.', module: 'intrants', sub: 'labels', cible: '[data-labels] [role=tablist] || [data-labels]' },
      { titre: 'À la saisie', texte: 'Un intrant refusé ou une dose au-delà du plafond demande un motif ; un intrant non autorisé propose un déclassement à valider dans Opérations.', module: 'ops', sub: 'declass', cible: '[data-vg="declass"] > :first-child || [data-vg="declass"]' },
    ] },
  // 0.84.0-alpha.1 : mode audit — partage avec l'auditeur
  { id: 'audit-partage', theme: 'intrants', modules: ['trace'], titre: 'Préparer un audit et partager des pièces avec l’auditeur', resume: 'Mode audit, demandes de l’auditeur, dossier en ligne ou pages chiffrées, compte sur place, tout retirer à la clôture.', mots: 'audit auditeur contrôle partage partager dossier lien code accès certificateur organisme pièces documents demande retirer',
    etapes: [
      { titre: 'Préparer l’audit', texte: 'Traçabilité › Mode audit : choisissez le type (bio, Demeter, douanes, hygiène, AOC), la période, puis « Ouvrir le mode audit ».', module: 'trace', sub: 'audit', cible: '[data-audits]' },
      { titre: 'Noter les demandes', texte: 'Chapitre « 🔗 Partage avec l’auditeur » : notez ce que l’auditeur demande ; « Répondre » lui communique la pièce et passe la demande en « répondue ».', module: 'trace', sub: 'audit', cible: '[data-audits]' },
      { titre: 'Ouvrir l’accès', texte: '« Ouvrir l’accès de l’auditeur » : dossier de votre Google Drive ou OneDrive partagé en lecture avec son e-mail, ou pages chiffrées à télécharger. Le code d’accès n’est montré qu’une fois : dictez-le ou envoyez-le par SMS, jamais avec le lien.', module: 'trace', sub: 'audit', cible: '[data-audits]' },
      { titre: 'Compte sur place', texte: 'Pour une visite à la cave (identifiants activés) : « Créer le compte auditeur » ; il ne voit que les pièces communiquées, en lecture, jusqu’à la date choisie.', module: 'trace', sub: 'audit', cible: '[data-audits]' },
      { titre: 'Retirer', texte: '« Retirer » une pièce, « Fin du partage », ou « Clore l’audit » puis « Tout retirer ». Tout reste noté dans l’audit ; une copie déjà téléchargée par l’auditeur reste chez lui.', module: 'trace', sub: 'audit', cible: '[data-audits]' },
    ] },
  { id: 'conformite', theme: 'intrants', modules: ['intrants', 'trace'], titre: 'Contrôler la conformité multi-labels', resume: 'Référentiel réglementaire, labels visés par lot et registre de conformité.', mots: 'conformité label référentiel règlement UE AOC bio demeter biodyvin VMN teneur SO2 total audit',
    etapes: [
      { titre: 'Labels de la revendication', texte: 'Labels & cahiers des charges › Revendications & labels : les référentiels de chaque revendication (UE, AOC, bio, Demeter…).', module: 'intrants', sub: 'labels', cible: '[data-labels] [role=tablist] || [data-labels]' },
      { titre: 'Corriger une règle', texte: 'Vue « Substances & composés » : chaque règle cite son texte ; une correction de l’exploitation est tracée et remplace l’exemple sans le modifier.', module: 'intrants', sub: 'labels', cible: '[data-labels]' },
      { titre: 'Labels visés d’un lot', texte: 'Dans la fiche d’un lot, ajoutez les labels visés en plus de la revendication (par exemple un export Demeter) : le bloc Conformité les contrôle.', module: 'cuverie', sub: 'lots', cible: '@onglets' },
      { titre: 'Registre de conformité', texte: 'Traçabilité › Conformité réglementaire : tous les lots non conformes, avec le produit, la dose, la teneur ou le SO₂ total en cause.', module: 'trace', sub: 'conformite', cible: '[data-conformite-registre] > :first-child || [data-conformite-registre]' },
    ] },
  // 0.67.0-alpha.1 : plan de nettoyage tiré des documents de l'exploitation
  { id: 'plan-nettoyage', theme: 'intrants', modules: ['hygiene'], titre: 'Établir le plan de nettoyage depuis vos documents', resume: 'Protocoles, fiches techniques, FDS et plans d’équipements lus par l’assistant IA ; proposition relue ligne par ligne.', mots: 'nettoyage désinfection haccp plan protocole fiche technique fds hygiène ia documents produits locaux tableur excel compléter parties',
    etapes: [
      { titre: 'Ouvrir la proposition', texte: 'Hygiène › Plan de nettoyage › « 🤖 Proposer un plan ».', module: 'hygiene', sub: 'plan', cible: '[data-plan-ia-ouvrir]', ouvrir: '[data-plan-plus]' },
      { titre: 'Joindre vos documents', texte: 'Déposez vos protocoles de nettoyage, fiches techniques, FDS ou plans d’équipements (Word, OpenDocument, PDF, texte, photos), ou cochez les fiches déjà jointes à vos produits d’hygiène ; ajoutez une consigne si besoin. Activez une fois l’usage « Plan de nettoyage depuis vos documents » : ce qui part vous est montré avant chaque envoi.' },
      { titre: 'Relire et ajouter', texte: 'Cochez les lignes à ajouter : celles déjà dans le plan sont signalées et décochées. Les produits d’hygiène et les locaux absents d’Œnotrack sont proposés à créer ; « Ajouter au plan » enregistre le tout.' },
      { titre: 'Tableurs, longs documents et lignes à compléter', texte: 'Les tableurs (Excel, OpenDocument) sont lus feuille par feuille et les longs documents envoyés en plusieurs parties, lues chacune en entier : le bilan dit ce qui a été lu, et « Relancer ces parties » reprend une partie restée sans réponse. Une ligne du document qui correspond à une ligne de votre plan la complète : cochez les champs à reprendre (fréquences ajoutées aux siennes, produits, contrôles, mode opératoire…). Actions nouvelles et présentation du document (code, version, introduction) sont aussi proposées.' }, // 0.81.0-alpha.1
      { titre: 'Vérifier', texte: 'Lignes et produits créés portent « proposé par l’IA, à vérifier » et le document d’origine : « ✓ Vérifiée » une fois relus avec vos FT et FDS.', module: 'hygiene', sub: 'plan', cible: '[data-plan-reglages]' },
    ] },
  // 0.69.0-alpha.1 : modèle d'impression et plans types du plan de nettoyage ; pieds de cuve
  { id: 'plan-nettoyage-impression', theme: 'intrants', modules: ['hygiene'], titre: 'Imprimer le plan de nettoyage à votre façon', resume: 'Plan type selon vos vins, rubriques, regroupement, en-tête de la procédure et historique des versions.', mots: 'plan nettoyage impression modèle rubriques procédure version fiches zone déclencheur plan type règle fréquence',
    etapes: [
      { titre: 'Charger un plan type', texte: 'Hygiène › Plan de nettoyage › « 📋 Charger un plan type » : les lignes communes et celles de vos types de vins sont cochées ; ajoutez-les sans doublon ou remplacez le plan. Valeurs à vérifier.', module: 'hygiene', sub: 'plan', cible: '[data-plan-type-ouvrir]', ouvrir: '[data-plan-plus]' },
      { titre: 'Régler les fréquences', texte: '« Modifier » une ligne du plan : choisissez chaque fréquence dans la fiche de choix (recherche, typologies, exemples ; celles qui donnent des alertes pour la cible en tête), ses réglages, ses délais et une précision facultative ; ajoutez les encadrés à mettre en avant (Bio / Demeter, sécurité chimique, interdiction).', module: 'hygiene', sub: 'plan', cible: '[data-plan-ligne]' }, // 0.77.0-alpha.1
      { titre: 'Créer ses règles de fréquence', texte: 'Hygiène › Plan de nettoyage › « 🧩 Règles de fréquence » : un ou plusieurs déclencheurs (calendrier, activité de la cave, campagne, changements critiques), des conditions (période, vendanges, contenant vide, contenu, types de contenants ou locaux) et des délais. La règle se lit en clair, montre les tâches du jour et se choisit dans la fréquence de chaque ligne (« ＋ Créer une règle… » sur place).', module: 'hygiene', sub: 'plan', cible: '[data-regles-frequence-ouvrir]', ouvrir: '[data-plan-plus]' }, // 0.78.0-alpha.1
      { titre: 'Vérifier les échéances', texte: '« 🔮 Simuler » dans une ligne ou une règle : échéances des 8 prochaines semaines et tâches qu’aurait demandées la campagne passée ; « 📅 Calendrier » : toutes les échéances à venir en frise, grille ou agenda.', module: 'hygiene', sub: 'plan', cible: '[data-plan-calendrier-ouvrir]' }, // 0.79.0-alpha.1
      { titre: 'Nouvelles exigences et fermetures', texte: 'Dans une règle de fréquence : « Avant chaque utilisation », « Après un contrôle non conforme », « Après une intervention de maintenance », allergène (avant un vin sans l’allergène du vin précédent), changement de couleur (rouge → rosé → blanc), « Le … de chaque mois », « Un jour du mois », condition « Pendant une activité ». « 🏖 Fermetures » : les échéances du calendrier pendant les congés sont reportées au premier jour ouvert.', module: 'hygiene', sub: 'plan', cible: '[data-plan-fermetures-ouvrir]', ouvrir: '[data-plan-plus]' }, // 0.80.0-alpha.1
      { titre: 'Choisir la forme', texte: '« 🖨 Imprimer le plan » : fiches de nettoyage (PND), tableau, fiches par zone, planification par déclencheur, tableau détaillé par étape, logigramme ou frise.', module: 'hygiene', sub: 'plan', cible: '[data-plan-reglages]' },
      { titre: 'Régler le modèle', texte: '« ⚙ Modèle d’impression… » : rubriques et leur ordre, regroupement, logo, introduction et titres des sections des fiches de nettoyage, code et version de la procédure, historique des versions — commun à toute l’équipe.', module: 'hygiene', sub: 'plan', cible: '[data-plan-reglages]' },
      { titre: 'Reprendre votre document', texte: 'Joignez votre plan déjà mis en forme comme document de référence : « 🤖 Proposer d’après ce document » en reprend la présentation (jamais les lignes), à appliquer puis enregistrer.', module: 'hygiene', sub: 'plan', cible: '[data-plan-reglages]' },
    ] },
  { id: 'pieds-cuve', theme: 'vinif', modules: ['ops'], titre: 'Préparer un pied de cuve (FA ou FML)', resume: 'Protocole, étapes de réhydratation, d’acclimatation et de multiplication, ensemencement des cuves.', mots: 'pied de cuve levure levurage FA FML bactéries malolactique réhydratation acclimatation multiplication ensemencement co-inoculation',
    etapes: [
      { titre: 'Créer le pied de cuve', texte: 'Vinification › Opérations & Assemblages › « 🧫 Pieds de cuve » : « ＋ Pied de cuve levurien (FA) » ou « ＋ Pied de cuve malolactique (FML) », avec le protocole suivi.', module: 'ops', sub: 'pieds', cible: '[data-pieds-cuve]' },
      { titre: 'Suivre les étapes', texte: 'Ouvrez le pied de cuve : chaque étape du protocole (réhydratation, acclimatation à l’alcool, 1re et 2e multiplications) se saisit avec ses mesures (température, densité, population).', module: 'ops', sub: 'pieds', cible: '[data-pieds-cuve]' },
      { titre: 'Ensemencer', texte: '« Ensemencer une cuve » prend le volume voulu du pied de cuve et le verse dans la cuve : la traçabilité suit les levures ou les bactéries jusqu’au lot.', module: 'ops', sub: 'pieds', cible: '[data-pieds-cuve]' },
    ] },
  { id: 'cahier', theme: 'intrants', modules: [], titre: 'Suivre le cahier des charges d’une appellation', resume: 'Fiche du cahier, cépages proposés, alertes sur les lots et les parcelles.', mots: 'cahier des charges appellation AOC IGP cépage rendement richesse TAV enrichissement mise en marché alerte',
    etapes: [
      { titre: 'Ouvrir la fiche', texte: 'Paramètres › Vignoble › Appellations : « 📜 Cahier des charges » montre cépages, rendements, richesse en sucre, TAV, enrichissement, élevage et mise en marché, avec le texte et sa date.', module: 'params', sub: 'profil', cible: '[data-vignoble] [role=tablist] || [data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' },
      { titre: 'Ajouter les cépages', texte: 'La fiche propose d’ajouter à vos listes les cépages autorisés qui manquent ; rien n’est ajouté sans votre confirmation.', module: 'params', sub: 'profil', cible: '[data-vignoble] [role=tablist] || [data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' },
      { titre: 'Alertes', texte: 'Sur la fiche d’un lot (cépage hors cahier, enrichissement interdit, TAV dépassé) et d’une parcelle (cépage, rendement) : des alertes, jamais un refus.', module: 'params', sub: 'profil', cible: '[data-vignoble] [role=tablist] || [data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' },
    ] },
  { id: 'levain', theme: 'tirage', modules: ['tirage'], titre: 'Préparer et propager un levain de tirage', resume: 'Calcul des cols, plan de propagation, alimentations et recalibrage.', mots: 'levain pied levurage propagation réhydratation acclimatation multiplication alimentation recalibrer tirage',
    etapes: [
      { titre: 'Calculer le besoin', texte: 'Tirages › Préparer › Calculer : choisissez le point de tirage de la cuvée et le volume de vin (ou les cols) ; le levain nécessaire s’affiche.', module: 'tirage', sub: 'preparer', cible: '[data-tirage-calcul] > :first-child || [data-tirage-calcul]' },
      { titre: 'Créer le levain', texte: '« ＋ Levain » : revendication, ingrédients avec leurs lots fournisseurs ; le levain apparaît dans « Levains de tirage ».', module: 'tirage', sub: 'preparer', cible: '[data-vg="levains"] > :first-child || [data-vg="levains"]' },
      { titre: 'Plan de propagation', texte: 'Dans la fiche du levain, « ✎ Jours et taux » : cols à tirer par jour ; le plan se calcule du dernier jour vers le premier (alimentation de 15 % du levain du lendemain par défaut).', module: 'tirage', sub: 'preparer', cible: '[data-vg="levains"]' },
      { titre: 'Alimenter et recalibrer', texte: '« ＋ Étape, alimentation ou relevé » : vin, liqueur, eau, températures, densité, population. « Recalibrer » refait le plan depuis le levain réellement disponible.', module: 'tirage', sub: 'preparer', cible: '[data-vg="levains"]' },
    ] },
  { id: 'liqueur', theme: 'tirage', modules: ['tirage'], titre: 'Faire une fonte de liqueur de tirage', resume: 'Volume, sucre et vin de base calculés l’un depuis l’autre.', mots: 'liqueur fonte sucre saccharose titre tirage vin de base',
    etapes: [
      { titre: 'Calculer la fonte', texte: 'Préparer › « ＋ Fonte de liqueur » : donnez le volume, le sucre ou le vin ; les deux autres se calculent avec le titre de liqueur du profil de tirage.', module: 'tirage', sub: 'preparer', cible: '[data-liqueurs-tirage] > :first-child || [data-liqueurs-tirage]' },
      { titre: 'Revendication', texte: 'La liqueur garde la revendication de son vin de base : une liqueur de revendication inférieure versée dans une cuvée demande une confirmation.', module: 'tirage', sub: 'preparer', cible: '[data-liqueurs-tirage]' },
      { titre: 'Régler le profil', texte: 'Titre de liqueur, saccharose (0,6329 L/kg pour les calculs, 0,66 L/kg pour les déclarations) : Paramètres › Calculs œnologiques.', module: 'params', sub: 'calculs', cible: '[data-params-calculs] > :first-child || [data-params-item="calculs"] || [data-params-rubrique="calculs"] .params-retour' },
    ] },
  { id: 'mixtion-pompe', theme: 'tirage', modules: ['tirage'], titre: 'Choisir entre cuve de mixtion et pompe doseuse', resume: 'Une seule façon par lot de tirage, et ce que chacune trace.', mots: 'mixtion pompe doseuse ancestrale tirage lot densité correction liqueur contrôles',
    etapes: [
      { titre: 'Cuve de mixtion', texte: 'Le vin, le levain et la liqueur sont réunis dans une cuve (assemblage « mixtion ») : densités avant et après, correction de liqueur proposée, puis le lot de tirage prend le vin de cette cuve.', module: 'tirage', sub: 'tirer', cible: '[data-vg="tirage-nouveau"]' },
      { titre: 'Pompe doseuse', texte: 'Le vin vient d’une cuve ordinaire ; liqueur et levain sont dosés en ligne (consignes en % du volume, mL par col), avec des contrôles en cours de tirage et la dérive calculée.', module: 'tirage', sub: 'tirer', cible: '[data-vg="tirage-nouveau"]' },
      { titre: 'Saisir le lot de tirage', texte: '« ＋ Nouveau tirage » : choisissez le mode (mixtion, pompe ou méthode ancestrale), les formats, la casse et le chantier ; le VRTP est calculé.', module: 'tirage', sub: 'tirer', cible: '[data-vg="tirage-nouveau"]' },
    ] },
  { id: 'chantier', theme: 'tirage', modules: ['tirage'], titre: 'Organiser un chantier de tirage et sa prestation', resume: 'Chantier interne ou prestataire, cuvées prévues, documents, ordre de tirage.', mots: 'chantier prestataire prestation tireur ligne de tirage cuvée prévue ordre de tirage documents',
    etapes: [
      { titre: 'Déclarer le prestataire', texte: 'Intrants › Fournisseurs : cochez « prestataire de tirage » sur la fiche du fournisseur.', module: 'intrants', sub: 'fourn', cible: '@onglets' },
      { titre: 'Créer le chantier', texte: 'Tirages › Tirer › « ＋ Chantier » : dates, réalisation interne ou par le prestataire, ligne de tirage (tireuse, becs, capsuleuse…).', module: 'tirage', sub: 'tirer', cible: '[data-vg="chantiers"] > :first-child || [data-vg="chantiers"]' },
      { titre: 'Cuvées prévues', texte: 'Dans la fiche du chantier, « ＋ Cuvée prévue » : vins de base, point de tirage, mode et formats ; la qualité (couleur, revendication, mentions) se calcule et reste corrigeable. La mixtion et le lot de tirage se créent depuis la ligne.', module: 'tirage', sub: 'tirer', cible: '[data-vg="chantiers"]' },
      { titre: 'Documents et ordre de tirage', texte: 'Documents de prestation (ordre de fabrication, attestation de nettoyage, fiche de chantier signée) et ordre de tirage imprimable depuis la fiche du chantier.', module: 'tirage', sub: 'tirer', cible: '[data-vg="chantiers"]' },
    ] },
  { id: 'fournitures', theme: 'tirage', modules: ['tirage'], titre: 'Suivre les fournitures de tirage', resume: 'Bouteilles, obturateurs, capsules : des intrants décomptés au tirage.', mots: 'fourniture bouteille obturateur bidule capsule bouchon agrafe verrerie stock retour fournisseur',
    etapes: [
      { titre: 'Articles', texte: 'Tirages › Fournitures : vos matières sèches, reconnues d’après leur nom ou choisies (type, format, verrier, teinte…).', module: 'tirage', sub: 'fournitures', cible: '[data-tirage-fournitures] > :first-child || [data-tirage-fournitures]' },
      { titre: 'Au tirage', texte: 'Le lot de tirage propose la bouteille de chaque format, l’obturateur et la capsule les plus en stock ; les quantités (cols + casse) sont décomptées lot par lot.', module: 'tirage', sub: 'tirer', cible: '[data-vg="tirage-nouveau"]' },
      { titre: 'Sans décompte et retours', texte: 'Un article peut être suivi par lot sans décompte ; un retour au fournisseur se trace avec son bon et sa raison.', module: 'tirage', sub: 'fournitures', cible: '[data-tirage-fournitures]' },
    ] },
  { id: 'declarations', theme: 'tirage', modules: ['tirage'], si: (db) => visiteDeclarationsTirage(db), titre: 'Établir les déclarations préalable et de fin de tirage', resume: 'AIDAC 48 h avant, Innov OI après, VRTP distinct et dépôt figé.', mots: 'déclaration préalable fin de tirage AIDAC Innov OI VRTP revendication dépôt douane CIVC',
    etapes: [
      { titre: 'Identifiants', texte: 'Numéros EVV, accise et CIVC (réglages de la DRM) et code récoltant : repris par chaque déclaration.', module: 'tirage', sub: 'declarations', cible: '[data-tirage-declarations] > :first-child || [data-tirage-declarations]' },
      { titre: 'Déclaration préalable', texte: '« ＋ Déclaration préalable » au moins 48 h avant le tirage : vin à mettre en œuvre, sucre, total à tirer, une ligne par cuvée prévue du chantier.', module: 'tirage', sub: 'declarations', cible: '[data-tirage-declarations]' },
      { titre: 'Fin de tirage', texte: 'Après le tirage : volumes tirés, VRTP (limite de 1 % des volumes mis en œuvre), lots dans l’ordre de la saisie Innov OI, revendications particulières, export CSV.', module: 'tirage', sub: 'declarations', cible: '[data-tirage-declarations]' },
      { titre: 'Déposer', texte: 'Une déclaration déposée est figée telle qu’envoyée ; la rouvrir demande un motif et garde l’ancienne version.', module: 'tirage', sub: 'declarations', cible: '[data-tirage-declarations]' },
    ] },
  { id: 'cave-degorgement', theme: 'cave', modules: ['cave', 'degorgement'], titre: 'Remuer, dégorger et habiller', resume: 'Du lot de tirage sur lattes au lot fini mis en carton.', mots: 'remuage pointes lattes dégorgement liqueur expédition dosage lot fini habillage carton étiquette',
    etapes: [
      { titre: 'Remuage en cave', texte: 'Cave › Saisir : remuage, mise sur pointes et mouvements des bouteilles, lot de tirage par lot de tirage.', module: 'cave', cible: '[data-vg="cave-saisir"]' },
      { titre: 'Liqueur d’expédition', texte: 'Dégorgement › Liqueurs d’expédition : préparez la liqueur ; son SO₂ ira au lot fini, jamais au lot de tirage.', module: 'degorgement', cible: '[data-vg="liqueurs-expedition"] > :first-child || [data-vg="liqueurs-expedition"]' },
      { titre: 'Dégorger', texte: 'Dégorgement › Saisir : bouteilles, liqueur et dosage ; le lot fini est créé avec son code.', module: 'degorgement', cible: '[data-vg="degorgement-saisir"]' },
      { titre: 'Habiller et mettre en carton', texte: 'Habillage & mise en carton : un ou plusieurs habillages par lot fini, réétiquetage, cartons et destinataire.', module: 'degorgement', cible: '[data-habillages]' },
    ] },
  { id: 'mise', theme: 'cave', modules: ['mise'], titre: 'Mettre en bouteille un vin tranquille ou doux', resume: 'Lot fini, bouchage, DDM, contrôles, chantiers de mise et cuves closes.', mots: 'mise en bouteille lot fini bouchage bouchon DDM chantier de mise cuve close isobarométrique',
    etapes: [
      { titre: 'Mettre en bouteille', texte: 'Le vin pris en cuve devient un lot fini : n° de lot, DDM, bouchage, contrôles en ligne et fournitures.', module: 'mise', cible: '[data-mise-nouvelle]' },
      { titre: 'Chantiers de mise', texte: 'Une journée de mise, en interne ou chez un prestataire, avec la ligne et ses documents.', module: 'mise', cible: '[data-chantier-mise-nouveau]' },
      { si: (db) => visiteCuveClose(db), titre: 'Cuves closes', texte: 'Prise de mousse en cuve close : pression relevée jusqu’à l’arrêt, puis mise isobarométrique (pression, dosage) qui crée un lot fini effervescent.', module: 'mise', cible: '[data-cuves-closes]' },
    ] },
  { id: 'cuve-close', theme: 'cave', modules: ['mise'], si: (db) => visiteCuveClose(db), titre: 'Faire une prise de mousse en cuve close', resume: 'Prise de mousse, relevés, arrêt par le froid et mise isobarométrique.', mots: 'cuve close charmat prise de mousse pression arrêt froid mise isobarométrique dosage effervescent',
    etapes: [
      { titre: 'Type de vin', texte: 'Paramètres › Vignoble › Types de vins : cochez « cuve close » ; les opérations et la section « Cuves closes » apparaissent.', module: 'params', sub: 'profil', cible: '[data-vignoble] [role=tablist] || [data-params-item="profil"] || [data-params-rubrique="profil"] .params-retour' },
      { titre: 'Prise de mousse', texte: 'Mise en bouteille › Cuves closes : liqueur de tirage et levain versés dans la cuve et tracés, puis pression, température et densité relevées jusqu’à l’arrêt par le froid.', module: 'mise', cible: '[data-cuves-closes]' },
      { titre: 'Mise isobarométrique', texte: 'Depuis la cuve arrêtée, « Mise isobarométrique… » ouvre la mise en bouteille avec pression et dosage : le lot fini est un effervescent (DRM : mousseux).', module: 'mise', cible: '[data-cuves-closes]' },
    ] },
  { id: 'effervescents', theme: 'cave', modules: ['degorgement'], titre: 'Respecter les durées sur lies et la mention de dosage', resume: 'Crémants et autres effervescents : durées des cahiers, mise en marché, mentions.', mots: 'crémant effervescent durée sur lies mise en marché mention de dosage brut extra brut demi-sec grand cru',
    etapes: [
      { titre: 'Au dégorgement', texte: 'Le formulaire rappelle la durée minimale sur lies du cahier des charges des appellations du lot (alerte si elle n’est pas atteinte) et la date de mise en marché.', module: 'degorgement', cible: '[data-vg="degorgement-saisir"]' },
      { titre: 'Mention de dosage', texte: 'D’après le sucre de la liqueur d’expédition, la mention (brut nature, extra brut, brut…) est proposée, à vérifier ; elle figure sur la fiche du lot fini avec la date de mise en marché.', module: 'degorgement', cible: '[data-vg="degorgement-lots"] > :first-child || [data-vg="degorgement-lots"]' },
      { titre: 'Mentions des cuvées', texte: 'Pour un crémant, ni Grand Cru ni Premier Cru : l’appellation vient en tête des mentions proposées pour une cuvée prévue.', module: 'tirage', sub: 'tirer', cible: '[data-vg="chantiers"] > :first-child || [data-vg="chantiers"]' },
    ] },
  { id: 'codification', theme: 'donnees', modules: [], titre: 'Personnaliser les codes de lots par étape', resume: 'Vue d’ensemble, assistant, modèles, atelier visuel, tables et versions datées.', mots: 'codification code lot numéro compteur stade brique élément table version renommer assistant modèle selon condition partenaire', // 0.59.0-alpha.1 : refonte
    etapes: [
      { titre: 'Vue d’ensemble', texte: 'Paramètres › Codification des lots s’ouvre sur la chaîne des stades (marc, fraction, moût, vin, assemblage, tirage, dégorgement, habillage…), avec la règle et un code d’exemple de chacun ; sans règle, le code d’Œnotrack reste. Cliquez sur un stade pour le régler.', module: 'params', sub: 'codification', cible: '[data-codif-ensemble] || [data-codification] || [data-params-rubrique="codification"] .params-retour' },
      { titre: 'Créer la règle', texte: '« 🪄 Avec l’assistant » (quelques questions : début du code, date, données, compteur), « 📋 D’après un modèle », ou « ＋ Nouvelle règle » pour composer élément par élément ; rien n’est enregistré avant « Enregistrer la règle ».', module: 'params', sub: 'codification', cible: '[data-codif-commencer] || [data-codification] || [data-params-rubrique="codification"] .params-retour' },
      { titre: 'Composer dans l’atelier', texte: 'Le code d’exemple est découpé en segments colorés : cliquez pour régler un élément, faites-le glisser pour le déplacer ; la palette ajoute texte, séparateur, date (code champenois possible), millésime, compteur, donnée du lot (dont le n° interne du partenaire), choix à la saisie, reprise du code précédent ; le diagramme montre les conditions et l’aperçu le code d’un vrai lot.', module: 'params', sub: 'codification', cible: '[data-codif-editeur] || [data-codification] || [data-params-rubrique="codification"] .params-retour' },
      { titre: 'Avec l’IA et vos documents', texte: 'Onglet « 🤖 Assistant IA & modèles » : décrivez votre codification et joignez vos procédures (.docx, .odt, PDF, texte), ou partez d’un modèle de l’exploitation ; chaque règle proposée se relit carte par carte (accepter, refuser, ajuster, préciser) avant l’enregistrement.', module: 'params', sub: 'codification', cible: '[data-codif-ia] || [data-codification] || [data-params-rubrique="codification"] .params-retour' }, // 0.60.0-alpha.1
      { titre: 'Selon… (si, sinon si, sinon)', texte: 'Pour écrire autre chose selon une condition (ex. B pour un blanc, R pour un rosé, N sinon) : chaque cas peut contenir plusieurs éléments ; les cas sont lus dans l’ordre.', module: 'params', sub: 'codification', cible: '[data-codif-selon] || [data-codification] || [data-params-rubrique="codification"] .params-retour' },
      { titre: 'Tables de codes', texte: 'Une table traduit une valeur (cépage, cru, choix libre) en code court ; elle se crée aussi depuis l’élément qui l’utilise (« ＋ Créer une table »).', module: 'params', sub: 'codification', cible: '[data-codif-tables] || [data-codification] || [data-params-rubrique="codification"] .params-retour' },
      { titre: 'Deux niveaux en cave', texte: 'Règle « Lots de moûts reçus » pour le n° de chaque moût d’une entrée, règle « Lots de cuve » pour les lots réunis dans une cuve. Un transfert, un soutirage, une entrée de moûts ou un pressurage versé dans une cuve occupée propose « Réunir en un seul lot » (cochée), et un transfert vers une cuve vide « Créer un sous-lot » : n° proposé par la règle, modifiable pour ce lot seulement.', module: 'params', sub: 'codification', cible: '[data-codification] || [data-params-rubrique="codification"] .params-retour' }, // 0.58.0-alpha.1 ; 0.70.0-alpha.1 : réunion au versement
      { titre: 'Lots de cuve automatiques', texte: 'Case à cocher en tête de la vue d’ensemble : même sans formulaire (saisies importées ou de l’IA), un pressurage, une entrée de moûts, un transfert ou un assemblage versé dans une cuve déjà remplie est aussitôt réuni en un lot de cuve (code gardé tant que la règle donne le même code, sinon rang suivant ; vins : code gardé si le lot minoritaire ne dépasse pas le seuil) ; un pressurage versé dans une cuve vide crée son lot de cuve.', module: 'params', sub: 'codification', cible: '[data-cuve-auto-reglage] || [data-codification]' }, // 0.64.0-alpha.1
      { titre: 'Dans les formulaires', texte: 'Le code du lot est proposé dans les formulaires qui créent un lot : pressoir (marc et fractions), entrée de moûts, assemblage, encuvage, écoulage et pressurage des marcs, tirage, mise en bouteille, dégorgement. S’il manque un choix ou une donnée, l’encadré « 🏷 Code du lot » le dit et le code se remplit dès que c’est saisi ; une règle datée après l’opération est signalée.', module: 'params', sub: 'codification', cible: '[data-codification] || [data-params-rubrique="codification"] .params-retour' }, // 0.62.0-alpha.1
      { titre: 'Versions datées', texte: 'Une version qui a servi ne se modifie plus : créez-en une nouvelle à partir d’une date. Aucun lot existant n’est recodé ; un changement de code passe par l’étape « Changement de stade » ou un renommage motivé.', module: 'params', sub: 'codification', cible: '[data-codification] || [data-params-rubrique="codification"] .params-retour' },
    ] },
  { id: 'cles-acces', theme: 'equipe', modules: [], titre: 'Gérer les comptes et les clés d’accès', resume: 'Comptes, droits par module, empreinte ou visage, accès retiré personne par personne.', mots: 'utilisateur compte droit profil mot de passe clé d’accès empreinte visage code PIN webauthn verrouillage révoquer',
    etapes: [
      { titre: 'Activer les identifiants', texte: 'Paramètres › Utilisateurs & droits : activez les comptes ; un code de secours s’affiche une seule fois, à garder.', module: 'params', sub: 'utilisateurs', cible: '[data-activation] || [data-utilisateurs] || [data-params-item="utilisateurs"] || [data-params-rubrique="utilisateurs"] .params-retour' },
      { titre: 'Droits par module', texte: 'Chaque profil donne « aucun », « lecture » ou « écriture » par module, plus des droits spéciaux.', module: 'params', sub: 'utilisateurs', cible: '[data-utilisateurs] || [data-activation] || [data-params-item="utilisateurs"] || [data-params-rubrique="utilisateurs"] .params-retour' },
      { titre: 'Empreinte, visage ou code PIN', texte: '« ＋ Activer sur cet appareil » enregistre une clé d’accès : la connexion et le déverrouillage se font ensuite d’abord par l’empreinte. Une clé de sécurité ou un autre téléphone s’ajoute aussi.', module: 'params', sub: 'utilisateurs', cible: '[data-mes-cles] || [data-utilisateurs] || [data-activation] || [data-params-rubrique="utilisateurs"] .params-retour' },
      { titre: 'Accepter ou retirer l’accès', texte: 'Appareils acceptés, utilisateur par utilisateur : accepter, retirer l’accès (la clé reste listée), rétablir ou supprimer ; l’administrateur choisit qui peut enregistrer ses appareils.', module: 'params', sub: 'utilisateurs', cible: '[data-appareils-utilisateurs] || [data-utilisateurs] || [data-activation] || [data-params-rubrique="utilisateurs"] .params-retour' },
    ] },
  { id: 'experimental', theme: 'donnees', modules: [], titre: 'Activer les documents réglementaires expérimentaux', resume: 'DRM et déclarations de tirage, désactivées par défaut, activées par un administrateur.', mots: 'expérimental DRM DRA déclaration de tirage AIDAC Innov OI douane CIEL CIVC filigrane administrateur',
    etapes: [
      { titre: 'Activer un document', texte: 'Paramètres › Documents expérimentaux : un administrateur active la DRM ou les déclarations de tirage, document par document ; l’activation est tracée au journal d’audit.', module: 'params', sub: 'experimental', cible: '[data-docs-experimentaux] > :first-child || [data-params-item="experimental"] || [data-params-rubrique="experimental"] .params-retour' },
      { titre: 'À vérifier avant tout envoi', texte: 'Un document activé affiche un bandeau, un filigrane à l’impression et dans le PDF, et ses fichiers portent « -EXPERIMENTAL » ; le XML reste conforme au schéma.', module: 'params', sub: 'experimental', cible: '[data-docs-experimentaux] || [data-params-item="experimental"] || [data-params-rubrique="experimental"] .params-retour' },
      { titre: 'Où les trouver', texte: 'Une fois activés : Registres › DRM et Tirages › Déclarations, ainsi que leur ligne dans le sommaire des documents imprimables.', module: 'registres', cible: '@onglets' },
    ] },
  { id: 'sauvegarde', theme: 'donnees', modules: [], titre: 'Sauvegarder et synchroniser', resume: 'Sauvegarde complète, Drive ou dossier partagé, chiffrement de l’équipe.', mots: 'sauvegarde synchronisation drive onedrive dropbox dossier réseau NAS chiffrement restauration',
    etapes: [
      { titre: 'Sauvegarde complète', texte: 'Paramètres › Sauvegarde & Drive : exportez la base complète ; un rappel s’affiche quand la dernière sauvegarde est ancienne.', module: 'params', sub: 'sauvegarde', cible: '[data-params-item="sauvegarde"] || [data-params-rubrique="sauvegarde"] .params-retour' },
      { titre: 'Synchroniser l’équipe', texte: 'Google Drive, OneDrive, Dropbox, un dossier de l’ordinateur ou le dossier réseau de l’entreprise : chaque poste fusionne les modifications, rien n’est perdu.', module: 'params', sub: 'sauvegarde', cible: '[data-dossier-choix] || [data-params-item="sauvegarde"] || [data-params-rubrique="sauvegarde"] .params-retour' },
      { titre: 'Chiffrer', texte: 'Le chiffrement de l’équipe protège sauvegardes et dossiers partagés ; sur l’appareil, la base est chiffrée par le coffre.', module: 'params', sub: 'sauvegarde', cible: '[data-params-item="sauvegarde"] || [data-params-rubrique="sauvegarde"] .params-retour' },
    ] },
  // 0.58.0-alpha.1 : modèle d'IA installé sur l'ordinateur (Ollama, LM Studio), sans compte ni clé
  { id: 'ia-local', theme: 'donnees', modules: [], titre: 'Utiliser une IA installée sur l’ordinateur', resume: 'Ollama ou LM Studio, gratuits, sans compte ni clé : rien ne sort de l’exploitation.', mots: 'ia locale ollama lm studio modèle ordinateur gratuit sans clé confidentialité gemma',
    etapes: [
      { titre: 'Ouvrir le guide', texte: 'Paramètres › Assistant IA › « 🖥 Modèle d’IA installé sur cet ordinateur » : « Installer et relier pas à pas… ».', module: 'params', sub: 'ia', cible: '[data-ia-local] || [data-params-item="ia"] || [data-params-rubrique="ia"] .params-retour' },
      { titre: 'Installer et autoriser', texte: 'Téléchargez Ollama ou LM Studio et le modèle conseillé, puis autorisez Œnotrack (commande à copier, adresse de la page déjà remplie).', module: 'params', sub: 'ia', cible: '[data-ia-local] || [data-params-item="ia"] || [data-params-rubrique="ia"] .params-retour' },
      { titre: 'Détecter et tester', texte: '« 🔎 Détecter » trouve le logiciel et ses modèles ; « Utiliser ce modèle » règle l’assistant et fait un essai. Pour toute l’équipe, l’administrateur choisit « modèle installé sur chaque ordinateur » dans l’assistant commun.', module: 'params', sub: 'ia', cible: '[data-ia-local] || [data-params-item="ia"] || [data-params-rubrique="ia"] .params-retour' },
    ] },
  { id: 'ia', theme: 'donnees', modules: [], titre: 'Régler l’assistant IA', resume: 'Service, usages, données envoyées et journal.', mots: 'ia assistant intelligence artificielle clé api claude openai mistral usage journal confidentialité',
    etapes: [
      { titre: 'Service et clé', texte: 'Paramètres › Assistant IA : choisissez le service et votre clé personnelle (gardée chiffrée sur l’appareil), ou la clé commune réglée par un administrateur.', module: 'params', sub: 'ia', cible: '[data-params-item="ia"] || [data-params-rubrique="ia"] .params-retour' },
      { titre: 'Usages', texte: 'Chaque usage a son interrupteur et son niveau de données ; ceux qui envoient des données de l’exploitation sont désactivés par défaut et montrent un aperçu avant le premier envoi.', module: 'params', sub: 'ia', cible: '[data-params-item="ia"] || [data-params-rubrique="ia"] .params-retour' },
      { titre: 'L’IA propose, vous validez', texte: 'Un formulaire prérempli par l’IA porte la mention « 🤖 IA » ; rien n’est enregistré sans votre relecture.', module: 'params', sub: 'ia', cible: '[data-params-item="ia"] || [data-params-rubrique="ia"] .params-retour' },
      { titre: 'Configurer avec l’IA', texte: 'Paramètres › Affichage & application › Configuration guidée › « 🎲 Avec l’IA : questions-réponses » : séries de questions adaptées à vos réponses, puis propositions à cocher (réponses du questionnaire, opérations à afficher, sous-fractions de pressurage).', module: 'params', sub: 'base', cible: '[data-config-guidee] || [data-params-rubrique="base"] .params-retour' }, // 0.62.0-alpha.1
    ] },
];
// guides proposés : tous leurs modules affichés et autorisés (`voir(module)` = accès) ; Paramètres toujours (module fixe)
function guidesListe(db, voir) {
  const ok = (m) => m === 'params' || (moduleActif(db, m) && (!voir || voir(m)));
  return GUIDES.filter((g) => (g.modules || []).every(ok) && (!g.si || g.si(db))).map((g) => ({ ...g, etapes: g.etapes.filter((e) => !e.si || e.si(db)).map((e) => ({ ...e, ouvrable: !e.module || ok(e.module) })) }));
}
const guideDe = (id) => GUIDES.find((g) => g.id === id) || null;
const guideTheme = (id) => GUIDES_THEMES.find((t) => t.id === id) || { id, label: id, icone: '' };
// recherche sans accents ni casse, dans le texte d'origine et sa traduction (`t`, fonction de traduction de l'interface)
function guidesChercher(L, q, t) {
  const tr = typeof t === 'function' ? t : (x) => x; const mots = norm(q || '').split(/\s+/).filter(Boolean);
  if (!mots.length) return L;
  return L.filter((g) => { const T = [g.titre, g.resume, g.mots, ...g.etapes.map((e) => `${e.titre} ${e.texte}`)].map((x) => `${norm(x)} ${norm(tr(x))}`).join(' ');
    return mots.every((m) => T.includes(m)); });
}
// « Me montrer » : étapes qui ont une cible et un écran ouvrable → chapitres de la visite guidée (un chapitre par étape), à partir de `depuis`
function guideParcours(g, depuis) {
  const d = Math.max(0, depuis || 0);
  return (g.etapes || []).map((e, i) => ({ e, i })).filter(({ e, i }) => i >= d && e.cible && e.ouvrable !== false)
    .map(({ e, i }) => ({ id: `guide:${g.id}`, titre: g.titre, module: e.module || null, etapes: [{ cible: e.cible, titre: e.titre, texte: e.texte, rang: i, ...(e.sub ? { sub: e.sub } : {}), ...(e.clic != null ? { clic: e.clic } : {}), ...(e.ouvrir ? { ouvrir: e.ouvrir } : {}) }] }));
}
// contrôle de la bibliothèque (tests) : thèmes connus, modules connus, identifiants uniques, au moins deux étapes
function guidesControle(modulesConnus) {
  const E = []; const ids = new Set(); const mods = new Set([...(modulesConnus || []), 'params']);
  GUIDES.forEach((g) => {
    if (ids.has(g.id)) E.push(`${g.id} : identifiant en double`); ids.add(g.id);
    if (!GUIDES_THEMES.some((t) => t.id === g.theme)) E.push(`${g.id} : thème inconnu`);
    (g.modules || []).forEach((m) => { if (!mods.has(m)) E.push(`${g.id} : module inconnu ${m}`); });
    if (!g.titre || !g.resume || (g.etapes || []).length < 2) E.push(`${g.id} : titre, résumé ou étapes manquants`);
    g.etapes.forEach((e, i) => { if (!e.titre || !e.texte) E.push(`${g.id}.${i} : étape incomplète`); if (e.module && !mods.has(e.module)) E.push(`${g.id}.${i} : module inconnu ${e.module}`); if (e.sub && !e.module) E.push(`${g.id}.${i} : sous-onglet sans module`); });
  });
  return E;
}
