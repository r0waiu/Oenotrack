# Périmètre de l'audit général d'Œnotrack — synthèse des dix passes

Étude du 25/12/2026, faite sur la version 0.200.0-alpha.1, en lecture seule. Ce document dit **sur quoi** l'audit doit porter. Il ne dit pas encore ce qui est juste ou faux.

## 1. En bref

- Les dix passes ont proposé 168 lignes d'axes en plus des onze axes cités. Une fois les doublons réunis, il reste **20 familles à ajouter**, soit **31 axes** avec les onze cités.
- Les huit familles les plus importantes : appareils et navigateurs réels ; survie des données (appareil perdu, sauvegarde vraiment restaurée) ; synchronisation réelle à plusieurs et entre versions éloignées ; données réglementaires datées et mentions « à vérifier » ; justesse des calculs et concordance des chiffres d'un document à l'autre ; registres et valeur de preuve ; fabrication et livraison des versions ; textes légaux, licence et données personnelles.
- S'y ajoute l'axe demandé après coup par l'exploitant : **attaques assistées par IA et risque quantique**. Aucune passe ne l'a traité à fond : il est à instruire entièrement.
- Ce que cela change : les onze axes jugent **une version, sur un appareil, dans le navigateur d'essai**. Les passes montrent que les risques sont surtout **entre** les choses : entre appareils, entre versions, entre documents, entre personnes, entre le texte promis et le code, entre aujourd'hui et dans deux ans.
- L'audit n° 2 (0.197) dit lui-même ce qu'il n'a pas contrôlé : téléphone réel, Safari, Firefox, lecteur d'écran, vrai service de stockage, session de plusieurs heures, défauts publiés des bibliothèques, dépôt réel d'un document. Neuf passes sur dix repartent de là.
- Une part de l'audit ne peut pas se faire d'ici (appareils, comptes réels, organismes) : il faudra un protocole d'essais confié à l'exploitant.

## 2. Méthode

Dix passes indépendantes, chacune avec un point de vue et la même consigne (une trentaine d'appels d'outils, rien de construit ni de lancé, rien sur les coûts ni les prix) :

| Passe | Point de vue |
|---|---|
| 01 | Vigneron seul ou petit domaine : téléphone, peu de réseau, personne pour dépanner |
| 02 | Maison de négoce ou cave coopérative : beaucoup de personnes, d'appareils, de sites |
| 03 | Celui qui contrôle de l'extérieur : douane, ODG, certificateur, auditeur d'hygiène, client |
| 04 | Conseil en vinification : justesse des calculs et des pratiques |
| 05 | Sécurité d'une application web sans serveur |
| 06 | Fiabilité des données |
| 07 | Ergonomie, accessibilité, prise en main |
| 08 | Textes : six langues, mots du métier, textes légaux, données datées |
| 09 | Celui qui maintiendra le code dans deux ans |
| 10 | Produit : sortir de l'alpha, ouvrir à d'autres exploitations |

**Ce qui a déjà été audité, d'après les passes.**

- Audit complet n° 1, sur la 0.86 : sécurité, ergonomie et langues, stabilité, métier ; corrigé de la 0.86 à la 0.94.
- Audit complet n° 2, sur la 0.197 : sécurité, stabilité, ergonomie, interfaces ; corrigé en 0.198 et 0.199. Il ne regarde pas le métier (passes 03, 04).
- Audits par thème : opérations (0.94), navigation, ergonomie, consignes de l'IA (0.67), traçabilité (étude des exigences, faite avant l'écriture des registres : passe 03), étude des structures (0.198, livrée en 0.200).
- Les passes ne datent pas toutes ces rapports de la même façon : ergonomie 0.75 ou 0.76, navigation 0.83 ou 0.84, traçabilité 0.184 à 0.186. Sans effet sur le périmètre.
- Arrivé après le dernier audit : quai de pesée, import en nombre, profils prêts « quai », « administratif », « qualité », type de structure et niveau « Essentiel » (passes 02, 05, 06, 07).

**Limite à garder en tête.** Tout ce qui suit est une **piste à vérifier**, pas un constat. Les passes ont lu le dépôt ; elles n'ont rien essayé. Elles signalent elles-mêmes comme hypothèses :

- un profil « Quai / pesées » pourrait écrire les contrats d'achat ; un compte retiré pourrait rester utilisable sur un poste qui n'a pas validé le changement (passe 02, « à confirmer ») ;
- aucun élagage trouvé pour `historique/` dans le dossier partagé, aucun archivage d'une campagne ancienne (passes 02 et 06, « à confirmer ») ;
- aucune version minimale exigée par le dossier partagé (« à confirmer » pour la passe 02 ; les passes 06 et 10 l'écrivent sans réserve) ;
- sur iPhone, l'application installée et Safari n'auraient pas le même stockage (« en principe » pour la passe 01, « pas forcément » pour la passe 07 ; la passe 06 l'écrit sans réserve) : à essayer sur un appareil ;
- un plafond de 25 Mio par fichier chez l'hébergeur (passe 09, « à vérifier ») ;
- les impressions tirées du jeu d'exemple ne seraient pas marquées ; aucune empreinte du dossier remis à un contrôleur ; fuseau des horodatages (passe 03, « à vérifier ») ;
- les préversions de l'hébergeur recevraient le vrai secret du relais Google (passe 05, « si » l'hébergeur déploie chaque branche) ;
- la page fixe de confidentialité « semble » produite pour le fichier seul (passe 08).

**Là où les passes ne disent pas la même chose** (à trancher par l'audit) :

- *Écriture dans Google Drive.* La passe 02 lit une écriture « conditionnée par la révision puis nouvel essai » (`33-cloud.js`). La passe 06 lit que `ecrireBase` (`34-cloud-fournisseurs.js`) « relit la version puis écrit, sans condition côté service ».
- *Service hors ligne.* L'audit n° 2 le dit « sain » (repris par les passes 01 et 05). La passe 01 relève pourtant que la page est demandée « le réseau d'abord », sans délai maximal ; la passe 05 note que « sain » est écrit sans dire par quel essai.
- *Chiffres.* Mentions « à vérifier » dans le moteur : 549 (passe 03), 267 (passe 08, environ 500 avec l'interface), 567 (passe 10). Essais d'interface : 285 (passes 01, 06, 07, 08, 10), « quelque 290 » (passe 02), 287 fichiers (passe 09). Guides : 78 (passes 01, 07) ou 77 (passe 08). Usages de l'IA : 40 (passe 05) ou « 27+ » (passe 08). Versions livrées le 24/12 : « au moins douze » (passe 01), « une vingtaine » (passe 06), « 0.170 à 0.200 » (passe 10). Tables de la douane : relevé du 09/04/2025 (passes 03, 08) ou du 13/07/2026 (passe 10 ; la passe 08 explique que c'est la date de la documentation lue, pas celle des tables).
- *Priorités.* Textes juridiques : basse (passe 02), moyenne (passe 01), haute (passes 08, 10). Valeur de preuve des essais : basse (passe 01), haute (passes 09, 10). Pannes des services tiers : basse (passe 06), haute (passe 10). Appareils en versions mêlées : moyenne (passe 02), haute (passes 06, 10).

## 3. Les onze axes cités, découpés

**Sécurité**
- Dix sous-axes, chacun avec sa preuve : coffre de l'appareil ; comptes, sessions et clés d'accès ; synchronisation ; connexion aux services et relais ; fichiers importés ; règles de la page et service hors ligne ; bibliothèques ; assistant IA ; partage ; journaux (passe 05).
- Droits par profil prêt et par site ; ce que contient chaque appareil, quels que soient les droits (passe 02).
- Intégrité des écritures : qui peut corriger, supprimer, valider un mois, déposer, rouvrir (passe 03).
- Téléphone perdu ou volé, sauvegarde en clair restée dans les téléchargements, retrait d'un accès à distance (passes 01, 06).
- Chaîne de fabrication, site unique servi à tous, défauts publiés des bibliothèques (passes 01, 05, 09, 10).
- Ce que les textes promettent face à ce que fait le code (passe 08).

**Stabilité**
- Ouverture de toute base, base abîmée, base illisible jamais remplacée (passe 06).
- Écriture après « Valider », coupure, place pleine, onglet unique (passes 01, 06).
- Synchronisation : réunions simultanées, coupure au quai puis retour, élément abîmé reçu (passes 02, 06).
- Entre versions : ancienne vers nouvelle, nouvelle vers ancienne éloignée, migrations, retour à une version précédente (passes 06, 09).
- Durée : session d'une journée ou d'une semaine, années de données (passes 01, 02, 06, 09).
- Perte de preuve après restauration, import ou réinitialisation (passe 03) ; un fichier reçu ne doit jamais fermer l'application (passe 05).

**Efficacité**
- Des cibles chiffrées par geste, sur un appareil de référence, à trois tailles de base (passes 02, 06).
- Premier affichage d'une page de 20,9 Mo (relevé par les passes 06, 08, 09, 10), mémoire au repos (passes 01, 06, 09).
- Durée d'un « Valider » de bout en bout ; calcul complet à chaque saisie, point T-05 resté ouvert (passes 01, 02, 06, 09, 10).
- Poids retéléchargé à chaque version (passes 01, 09) ; coût du chiffrement sur un téléphone (passe 05) ; coût des migrations à chaque ouverture (passe 09).
- Gestes répétés : relevés de 40 cuves, ouillage de 200 fûts (passe 04) ; impressions et exports sur une grosse base (passes 02, 06).

**Ergonomie**
- Dix tâches courantes comptées et chronométrées par support (passe 07) ; écran de 390 px en situation, cibles au toucher, lisibilité dehors (passe 01).
- Accessibilité : clavier seul, lecteur d'écran, zoom, contrastes des neuf chartes, temps limités (passe 07).
- Charge de lecture et messages de refus : même tournure, sous le bon champ, sans mot du code (passes 07, 08).
- Cohérence des composants, du vocabulaire, des états vides, des libellés de boutons (passes 07, 08).
- Alertes de sécurité comprises et suivies ; fatigue devant les accords répétés (passe 05).

**Utilisation**
- Une journée par rôle (quai, chai, bureau, qualité, auditeur), avec son profil et son appareil, et non un parcours d'administrateur (passes 02, 10) ; journée de vendange d'un vigneron seul (passe 01).
- Cinq situations : au quotidien, en pointe, rarement, à plusieurs, après une erreur (passe 07).
- Saisie rattrapée le soir, semaine sans ouvrir l'application, erreur de la veille à corriger (passes 01, 04).
- Travail hors ligne au chai ; deux personnes sur la même cuve le même jour (passe 06).

**Visite guidée**
- Justesse du texte de chaque étape, par activité et par niveau : 96 à 148 étapes selon l'étude des structures (relevé par les passes 07 et 10) ; justesse des guides de vinification (passe 04).
- Une cible absente est sautée sans rien dire ; étapes qui visent une page cachée par le niveau (passes 01, 07, 08).
- Mécanique : bulle aux trois largeurs, clavier, lecteur d'écran, six langues, téléphone (passes 07, 08).
- Durée annoncée contre durée réelle ; « L'essentiel » convient-il à un compte de quai ou à une coopérative (passes 02, 07, 10).
- Ce qu'elle dit de la valeur des documents (passe 03), des identifiants, du chiffrement et de la sauvegarde (passe 05).
- Les guides « Comment faire ? » et l'assistant d'aide, à auditer à part (passes 07, 08).

**Configuration au démarrage**
- Trois cas à séparer : premier appareil, appareil suivant, nouvel arrivant (passes 02, 06, 07).
- Questions réellement posées (15 ou 26, relevé par la passe 07), durée annoncée, au téléphone, sans réseau, retour en arrière, abandon (passes 01, 07, 08).
- Les trois chemins (basique, avancé, avec l'IA) donnent-ils le même résultat (passe 10) ; résultat par profil type (passe 04).
- Ce qui conditionne l'exactitude : n° EVV, accise, site, statut, exercice, revendications (passe 03) ; réglages d'origine sûrs (passe 05).
- Sortie du jeu d'exemple, première sauvegarde, première heure et pages vides (passes 01, 06, 07).
- Ce que le questionnaire ne règle pas : sites, synchronisation, comptes, chiffrement (passes 02, 10).

**Options de personnalisation**
- Une ligne par couche de réglage : où, qui, pour qui, retour à l'origine, effet à la synchronisation (passes 07, 10).
- Ce qui suit la personne et ce qui reste sur l'appareil et se perd en changeant de téléphone (passes 01, 02, 07, 10).
- Ce qu'un réglage peut fausser : champ masqué, coefficient modifié, opération créée qui contourne un calcul, alerte écartée (passes 03, 04).
- Chaque fichier d'échange est un import ; réglages qui pointent vers l'extérieur (passe 05).
- Compter les réglages, repérer ceux qui ne servent plus (passe 09) ; libellés renommés et traductions (passe 08).

**Documents administratifs et douaniers**
- Un sous-point par document expérimental (seize, relevé par la passe 10 ; tous à `approuve: null`, passes 03 et 10) : texte source et sa date, rubrique par rubrique, contrôles avant dépôt, dépôt figé, mention, dépôt réel fait ou non (passes 03, 09, 10).
- Par activité (récoltant, négociant, coopérative, prestataire) et hors Champagne (passes 01, 02, 10).
- Sur une même base : DRM, registres, bilan matière, stock au 31 juillet, titres (passe 10) ; registre des manipulations, enrichissement, VRTP (passe 04).
- Mention, filigrane, langue, libellés fidèles au formulaire officiel, nom du fichier (passe 08) ; identifiants officiels dans les fichiers, rien n'est envoyé (passe 05).
- Faisables au téléphone ? (passe 01).

**Opérations par type de vinification**
- Une grille « type × sept contrôles » : blanc sec, rosé, rouge, base de crémant, traditionnelle, ancestrale, cuve close, liquoreux par tries, VDN, mistelle, voile, orange, désalcoolisé (passe 04).
- Par pratique : autorisée pour la revendication, déclaration préalable, limite chiffrée, registre, délai d'inscription (passe 03).
- Chaque parcours de bout en bout au téléphone ; prestataire, vente de raisins, ce que masque « Essentiel » (passe 01).
- Opérations d'une grande structure : citerne à plusieurs partenaires, vin d'un client en cuve partagée (passe 02) ; suite de chaque opération dans les registres, la DRM, l'hygiène (passe 10).
- Nom, aide, champs, unités, alertes et fiche de chaque opération (passe 08).

**Possibilités d'évolution**
- Les limites du « sans serveur », une par une, séparées du « pas encore fait » (passes 01, 02, 03, 10).
- La capacité du socle : base en un seul fichier réécrit à chaque geste, page unique, absence de modules (passes 06, 09).
- Le reste à faire trié en « utile à tous », « propre à cette maison », « écarté » (passe 10).
- Le chemin pour lever « expérimental », document par document (passe 03).
- Nouvelles catégories de vins, valeurs annuelles mises à jour sans nouvelle version, sortie de France (passes 04, 08).
- Effet sur la sécurité d'un changement d'adresse, des droits par site, d'une balance reliée (passe 05).

## 4. Les axes à ajouter (20 familles)

Règle de priorité : haute si au moins trois passes citent la famille, ou si une perte de données ou une erreur réglementaire est en jeu. Presque tout sort en « haute » : l'ordre des lots du § 7 départage.

| Famille | Ce qu'il faut vérifier | Passes | Déjà audité ? | Méthode | Priorité |
|---|---|---|---|---|---|
| Appareils, navigateurs et matériels réels | iPhone et Safari, Android, Firefox, tablette : lecteur de QR (`BarcodeDetector` absent de Safari), dictée, clés d'accès, dossier de l'ordinateur (Chrome et Edge seulement), installation, clavier virtuel. Balance, imprimante à étiquettes, instruments vérifiés. | 01, 02, 03, 05, 06, 07, 09, 10 | Non (dit par l'audit n° 2, § 5) | Appareils réels ; moteurs Safari et Firefox du banc d'essai | haute |
| Données de référence datées et mentions « à vérifier » | Un inventaire unique : chaque table, sa source, sa date de relevé, qui la relit, ce que voit l'utilisateur quand elle a vieilli. Valeurs annuelles sans date de fin (rendement et réserve de l'eDR, `rebechesPct` qui s'arrête à 2025). Un tiers peut-il refaire le relevé ? | 01, 02, 03, 04, 08, 09, 10 | Par morceaux ; jamais en bloc | Lecture de code, relecture d'un échantillon de textes officiels, question à l'exploitant | haute |
| Synchronisation réelle, à plusieurs, entre versions éloignées, horloge | Vrai service ; 10 à 15 appareils sur un seul fichier ; poste resté dix ou cent versions en arrière qui réécrit le dossier ; numéros de pesée donnés hors ligne sur deux quais ; horloge fausse ou en retard ; deux exploitations réunies par erreur. | 01, 02, 03, 05, 06, 09, 10 | Simulé seulement ; compatibilité d'une version à la précédente | Moteurs gelés, dossier simulé puis compte d'essai, horloge simulée | haute |
| Survie des données et reprise après sinistre | Appareil perdu, volé ou remplacé ; sauvegarde complète restaurée sur un appareil neuf, documents compris ; écriture quand le téléphone coupe l'application ; mot de passe de l'équipe perdu ; conservation sur cinq ou six ans. | 01, 02, 03, 05, 06, 10 | Mécanismes un à un ; jamais de bout en bout | Essai dans un navigateur (processus tué), deux appareils, question à l'exploitant | haute |
| Fabrication, livraison et valeur de preuve des essais | Qui peut publier ; le site recopié à la main correspond-il aux sources ; préversions ; défauts publiés des bibliothèques (`xlsx` 0.18.5) ; suite complète lancée ou non avant chaque version ; essais « adaptés » ; retour à une version précédente ; version stable. | 01, 02, 05, 06, 09, 10 | Outillage (0.94) ; le reste non | Lecture, relance de la suite, bases de défauts en ligne, question à l'exploitant | haute |
| Pérennité, continuité, assistance | Un seul auteur ; ce qui n'est pas dans le dépôt ; plafonds et pannes des services partagés du site (relais Google, limites d'utilisateurs) ; changement ou perte de l'adresse ; se dépanner seul ; relevé d'erreur utilisable ; que devient l'utilisateur si le site ferme. | 01, 02, 05, 06, 09, 10 | Non | Lecture, essai de reconstruction sur une machine neuve, question à l'exploitant | haute |
| Textes légaux, licence, données personnelles, promesse publique | Chaque phrase des textes légaux face au code (le mot « relais » absent, relevé par la passe 08) ; mentions légales « à compléter » ; droit d'effacement annoncé face aux copies et journaux ; droit de redistribuer les données embarquées ; README et présentation face à l'état réel. | 01, 02, 05, 08, 09, 10 | Non (§ 7 de la confidentialité relu pour l'IA seulement) | Lecture croisée texte et code, avis d'un juriste | haute |
| Tenue en charge et dans la durée, poids de la page, réseau faible | Cinq à dix campagnes, 2 000 adhérents, 10 000 à 30 000 pesées ; ce qui grossit sans fin ; page de 20,9 Mo retéléchargée à chaque version ; ouverture avec une barre de réseau ; session longue ; mesures rejouables d'une version à l'autre. | 01, 02, 06, 09, 10 | En partie (3 000 et 10 000 opérations, audit n° 2) | Mesure sur bases fictives générées, réseau et processeur bridés | haute |
| Usage en conditions réelles, parcours complets, cycle annuel | Tâches courantes d'une main, hors réseau, écran qui se verrouille ; une campagne entière par structure et par type de vin, sur base vide ; saisie après coup ; clôture et nouvelle campagne ; bandeaux et alertes empilés. | 01, 02, 04, 07, 10 | Clics comptés en émulation (audit n° 2) | Essai dans un navigateur et sur appareil, scénarios écrits | haute |
| Assistant IA : usages ajoutés, fond, trace | Usages ajoutés depuis l'audit des consignes ; passent-ils tous par `iaUsage` ; le texte « ce qui est envoyé » est-il exact ; conseils chiffrés bornés et marqués indicatifs ; marque « lu par l'IA » gardée jusque dans le registre remis. | 01, 03, 04, 05, 08 | Forme des réponses (0.67), contenu envoyé (0.197) | Lecture, banc `test/banc-ia` | haute (règle des trois passes ; les passes disent basse à moyenne) |
| Langues, vocabulaire, usage hors de France | Écrans récents en allemand, espagnol, italien, portugais ; traductions du métier jamais relues ; dates jj/mm/aaaa dans toutes les langues ; langue du document remis à un tiers ; mots champenois montrés ailleurs ; vignobles étrangers proposés sans leurs règles. | 03, 04, 07, 08, 09 | Oui en 0.89 et 0.197 ; beaucoup d'écrans depuis | Essai dans un navigateur, relecture par un locuteur | haute |
| Registres et valeur de preuve | Registres construits face aux exigences R01 à R34 ; qui, quand, quoi pour chaque écriture ; ce qui est figé et ce qui bouge encore après impression ; chaîne d'empreintes recalculable par qui tient la base ; PDF « désarmé » qui perd sa signature ; valeur calculée gardée après une correction en amont. | 03, 04, 05, 06, 10 | Exigences relevées avant l'écriture (0.185) ; réalisation jamais relue | Jeu d'exemple dans un navigateur, lecture, relecture des articles | haute |
| Droits, cloisonnement entre tiers et surface restante | Table des droits relue rôle par rôle et par site ; preuve par énumération qu'aucune collection ne manque ; écran de contrôle sur place (code de 4 caractères). Ce qui est remis à un tiers ne montre que le sien : relevés d'un client ou d'un vendeur, dossiers par public, feuilles cachées des tableurs, « jamais de prix » dans les exports. Liens d'entrée `#cuve=`, adresse des étiquettes QR, ce qui reste en clair sur l'appareil, modes de diffusion. | 02, 03, 05, 07 | Collection par collection (0.197), avant les profils prêts ; cloisonnement entre tiers : non | Script d'énumération, essai par profil, relecture des fichiers produits | haute |
| Arrivées, départs, reprise de l'existant | Du 2e au 15e appareil ; saisonnier, compte de quai : que voient-ils le premier jour ; départ d'une personne ; reprise en cours de campagne avec un stock et un historique ; import en nombre et sortie des données. | 02, 06, 07, 10 | Non | Essai chronométré, tableur fictif | haute |
| Concordance des chiffres, traçabilité de bout en bout, rappel, certifications | Le même kilo lu sur le ticket, le registre, le relevé, la déclaration, la DRM ; bilan de masse d'un lot fournisseur ; rappel parti du n° de l'étiquette ; bilan bio et Demeter ; ce que l'hygiène couvre et ne couvre pas. | 02, 03, 04, 10 | Lignée en 0.88 ; rien sur les filières ajoutées depuis | Rapprochement sur une base fictive, scénarios chronométrés | haute |
| Accessibilité avec les aides réelles | Lecteur d'écran, zoom à 200 et 400 %, contraste forcé ; temps limités de 10 s ; glisser-déposer sans autre moyen ; information portée par une infobulle. | 07, 08 (02 et 10 en reprenant la liste de l'audit n° 2) | Non (relu dans le code seulement) | Essai avec lecteur d'écran, outil d'analyse | haute |
| Couches qui montrent ou cachent, portée des réglages, cohérence d'ensemble | Sept couches croisées (modules, Vignoble, Structure, droits, catalogue, formulaires, tableaux) et bientôt une huitième ; aucune page orpheline ; la raison d'une absence dite partout ; notions voisines qui se recoupent ; 96 « choix par défaut » relus ou non. | 05, 07, 10 (et 01, 02, 03, 04, 09 au titre de la personnalisation) | Non depuis la livraison de la 0.200 | Matrice de cas sur bases fictives, lecture | haute |
| Justesse des calculs et des pratiques de vinification | 30 à 40 cas recalculés à la main (mutage, enrichissement, tirage, liqueurs, SO₂) ; unités et arrondis ; catégorie du produit après mutage ou désalcoolisation ; analyse d'une cuve appliquée à tout le lot ; ordre des opérations ; suivi de fermentation selon le vin. | 01, 03, 04 | Audit n° 1 (0.86) ; rien depuis la 0.112 | Recalcul indépendant dans un tableur, relecture des textes | haute |
| **Attaques assistées par IA et risque quantique** | Hameçonnage sur mesure, devinette de mots de passe, documents piégés pour l'assistant, faux fichiers de synchronisation. Tenue d'AES-256-GCM, de PBKDF2, des clés d'accès ES256 et RS256, du TLS des services et des empreintes SHA face à l'ordinateur quantique ; « récolter aujourd'hui, déchiffrer demain » pour les sauvegardes et le dossier partagé ; ce qu'une page web peut faire sans attendre les navigateurs. La passe 05 donne les points d'entrée : page web lue par l'IA, adresse des QR menant à un faux site, code de 4 caractères, sauvegarde « sans chiffrement ». | Exploitant ; 05 | En partie (fichiers falsifiés et documents piégés, 0.197) ; jamais le quantique | Inventaire des algorithmes dans le code, banc avec documents piégés fictifs, relecture de textes officiels | haute (demandée par l'exploitant) |
| Socle du code et mémoire du projet | 762 fichiers réunis par ordre alphabétique (relevé par la passe 09) ; noms de tables qui s'allongent à chaque version ; code qui ne sert plus ; `CLAUDE.md` de 2 768 lignes ; outils qui dépendent d'une version figée. | 09, 10 | Non | Lecture, comptage, construction sur une machine neuve | moyenne (haute pour la passe 09) |

**Points précis à ne pas perdre dans ces regroupements** (cités par une seule passe, mais concrets) :

- numéros de pesée ou de marc donnés hors ligne sur deux quais, puis renumérotés après l'impression du ticket (passe 02) ;
- preuve par énumération que chaque collection est bien dans les tables de droits et de synchronisation ; trois défauts (S-01, S-11, S-12) avaient d'abord été manqués faute de cette preuve (passe 05) ;
- valeurs calculées gardées dans une opération (`op.mutage.tavObtenu`, `op.enrichissement.volFinalL`) après une correction en amont (passe 04) ;
- réparations silencieuses de `normalizeDb` : dites à l'utilisateur ? identiques sur deux appareils ? ; `profils200Migrer` appelée dans `loadDb` seulement (passe 06) ;
- sauvegarde complète en une seule chaîne de texte : taille maximale jamais mesurée, pas d'empreinte en en-tête (passe 06) ;
- vin de tiers et travail à façon : questions restées ouvertes dans l'étude des partenaires (passe 03) ;
- températures et volumes à 20 °C ; seuils d'analyse à la mise en marché (passe 04) ;
- papier de secours : tenir une journée sur papier puis tout ressaisir (passe 01) ;
- plusieurs entités sur un même appareil : une seule base par navigateur (passe 10) ;
- dépôt public : constats publiés avec fichier et ligne, pas d'adresse pour signaler un défaut (passe 05) ;
- état des lieux du reste à faire : sections 5 et 6 vides, questions aux organismes sans responsable ni date (passes 09, 10).

## 5. Angles morts

1. **iPhone : installer peut donner une application vide.** Qui commence dans Safari puis installe peut croire sa base perdue (passes 01, 06, 07 ; à essayer).
2. **Le réseau faible est pire que l'absence de réseau.** La page attend le réseau sans délai : en cave, l'ouverture peut rester blanche (passe 01).
3. **La sauvegarde rassure sans protéger.** Le fichier reste sur le téléphone ; une synchronisation compte pour une sauvegarde et fait taire le rappel ; les points de restauration vivent dans le navigateur qu'ils protègent (passes 01, 06).
4. **Une version alpha s'installe seule entre deux pressées**, chez tout le monde le jour même, sans retour possible (passes 01, 06, 10).
5. **L'horloge de l'appareil.** Elle décide du gagnant d'un conflit, des délais, des échéances, des sessions. Un poste en retard perd tous les conflits sans message (passes 01, 02, 03, 05, 06).
6. **La tablette des vendanges.** Elle dort onze mois, revient avec une application très ancienne, à la limite des marques de suppression gardées 12 mois (passes 02, 06, 10).
7. **Le dossier partagé grossit sans fin** : une copie de la base par jour dans `historique/`, dans l'espace de l'exploitant (passes 02, 06).
8. **Ticket remis, puis pesée renumérotée** : l'adhérent garde un papier dont le n° ne correspond plus au registre (passe 02).
9. **Mêmes données, autres chiffres.** Tout est recalculé : une saisie antidatée ou une correction change un registre déjà remis, et rien ne le signale (passes 03, 04).
10. **Le dossier propre qui cache un manque.** Les manques ne sont jamais imprimés ; l'alerte bio ne joue que si un document existe (passe 03).
11. **Le certificat désarmé** : la copie gardée d'un PDF signé n'est plus le fichier reçu (passe 03).
12. **L'adresse des étiquettes QR voyage par la synchronisation** : changée dans le dossier, elle mène à un faux site (passe 05).
13. **Changer ou perdre l'adresse du site** : base, coffre et clés d'accès ne suivent pas (passe 05).
14. **Un écran caché n'est pas un écran interdit** : l'administrateur croit avoir interdit (passe 05) ; deux personnes ne voient plus la même application (passe 07).
15. **L'opérateur proposé d'office vient de l'appareil** : sur une tablette partagée, les opérations partent sous le mauvais nom (passe 07).
16. **« Ma journée » réclame l'ouillage d'un fût sous voile** ; un arrêt voulu de fermentation reste affiché comme une panne (passe 04).
17. **Les noms des tables de traduction s'allongent d'un caractère par version** (155 relevés par la passe 09) : un jour la version ne pourra plus être créée.
18. **Le dossier relié appartient au compte personnel de celui qui l'a créé** : il part, l'équipe perd son dossier (passe 10).

## 6. Ce que l'audit ne pourra pas faire depuis ici

- Essayer sur un **iPhone, un iPad, un téléphone Android réels**, en cave, au soleil, avec des gants (passes 01, 06, 07, 10).
- Synchroniser avec un **vrai compte** Google, Microsoft ou Dropbox, à plusieurs appareils (passes 01, 02, 06, 10).
- Lire les **consoles** de l'hébergeur et des trois services : qui publie, plafonds d'utilisateurs, préversions (passes 05, 10).
- Brancher une **balance**, une imprimante à étiquettes, un dossier réseau d'entreprise (passes 02, 10).
- Obtenir une **réponse de la douane, de l'ODG, du Comité Champagne, du certificateur** ; faire un dépôt réel (passes 03, 04, 10).
- Faire relire une langue par un **locuteur du métier**, les textes légaux par un **juriste** (passes 01, 08, 10).
- Entendre un **lecteur d'écran réel** ; observer des personnes qui découvrent l'application (passe 07).
- Tenir une **session de plusieurs jours** sur un poste de chai ; lire les relevés de stabilité des vrais postes (passe 06).

Pour ces points, l'audit peut écrire un **protocole court** que l'exploitant joue lui-même (proposé par les passes 01 et 06).

## 7. Proposition d'organisation de l'audit

L'audit doit porter sur **la version qui contiendra la 0.201** (droits par site, lecture de la balance, formulaires allégés) : ces trois nouveautés touchent les droits, les matériels et les couches d'affichage (passes 02, 05, 07).

**Bornes déjà fixées par l'exploitant :**
- l'application sert à la traçabilité ; ce n'est pas un outil financier : prix, montants et échéances restent masqués, coûts de revient écartés. L'audit vérifie seulement que rien de tel ne sort dans un document remis ;
- le déclaratif et le douanier restent **expérimentaux** : l'audit juge les sources, les mentions et la cohérence des chiffres, pas un dépôt réel ;
- l'analyse qualité de la maintenance n'est pas à pousser.

| Lot | Contenu | Méthode | Ordre |
|---|---|---|---|
| 1. Préparation | Réponses aux questions du § 8 ; suite complète relancée ; quatre inventaires : collections et droits, réglages et leur portée, données datées, clés gardées sur l'appareil | Lecture, scripts de comptage | D'abord |
| 2. Survie des données et synchronisation | Écriture coupée, sauvegarde restaurée, appareil perdu, versions éloignées, horloge, 10 à 15 appareils, ce qui grossit | Moteurs gelés, dossier simulé, horloge simulée, moteurs Safari et Firefox | Tôt : perte de données en jeu |
| 3. Sécurité et menaces nouvelles | Droits par rôle et par site, énumération, cloisonnement entre tiers, contrôle sur place, publication, bibliothèques, attaques assistées par IA, risque quantique | Lecture, essai par profil, bases de défauts, banc avec documents piégés | Après le lot 1 |
| 4. Justesse | Calculs recalculés à la main, unités, catégorie du produit, concordance des chiffres, grille par type de vin | Tableur indépendant, base fictive | En parallèle du lot 3 |
| 5. Vu par le contrôleur | Registres face aux exigences, preuve, figé ou modifiable, traçabilité et rappel, bio, données de référence | Jeu d'exemple, relecture d'articles | Après le lot 4 |
| 6. Usage | Tâches par rôle, couches d'affichage, visite et guides, configuration, arrivée d'un deuxième utilisateur, accessibilité, messages | Essai dans un navigateur, matrice de cas | Après la 0.201 |
| 7. Textes | Six langues, vocabulaire, textes légaux, licence, promesse publique, textes de l'IA | Relecture croisée, outil des textes à traduire | En parallèle du lot 6 |
| 8. Durée | Charge, poids de la page, réseau faible, livraison, version stable, pérennité, socle du code, évolution | Mesures, lecture, construction sur une machine neuve | Vers la fin |
| 9. Essais réels et synthèse | Protocole joué par l'exploitant (téléphone, restauration, vrai service) ; rapport final classé par gravité | Appareils réels, question à l'exploitant | En dernier |

Chaque lot rend la même chose : ce qui a été vérifié et comment, ce qui est juste, ce qui est faux avec sa preuve, ce qui n'a pas pu être vérifié. Les lots 2 à 5 passent avant les lots 6 à 8 parce qu'une perte de données ou une erreur réglementaire y est en jeu.

## 8. Questions à poser à l'exploitant avant de lancer l'audit

**Qui utilise l'application, et sur quoi**
1. Quels appareils et navigateurs servent vraiment (iPhone ou Android, tablette partagée, application installée ou non), combien de personnes, de sites, quel stockage partagé, quels matériels ? (passes 01, 02, 06, 07)
2. Quelle taille faut-il tenir : pesées et opérations par campagne, adhérents ou vendeurs, documents joints, nombre d'années ? (passes 02, 06)
3. Quelles vinifications pratiquez-vous réellement, et lesquelles l'application doit-elle seulement permettre ? Les vignobles étrangers sont-ils une promesse ou une simple liste ? (passes 04, 08)
4. D'autres exploitations utilisent-elles déjà le site officiel ? À qui voulez-vous l'ouvrir, et par quel chemin ? (passes 05, 09, 10)

**Quel niveau d'exigence**
5. Œnotrack doit-il être jugé comme un outil de préparation, ou comme un registre présenté tel quel ? Un document en est-il déjà sorti pour un contrôle, et qui vous contrôle ? (passe 03)
6. L'application doit-elle rester un carnet, ou conseiller (dose à ajouter, SO₂ à viser) ? (passe 04)
7. Combien de saisies acceptez-vous de perdre après une panne, quel arrêt est supportable un jour de vendange, avez-vous déjà fait une vraie restauration ? (passes 02, 06)
8. Contre qui faut-il se protéger en premier : collègue sur le poste partagé, prestataire, vol du téléphone, contrôleur laissé seul ? (passe 05)
9. Quelles langues sont réellement lues, et quel niveau d'accessibilité visez-vous ? (passes 07, 08)

**Quels moyens pour l'audit**
10. L'audit peut-il sortir du dépôt (bases de défauts en ligne, compte de stockage d'essai), et acceptez-vous de jouer vous-même un protocole d'une heure sur vos appareils ? (passes 01, 05, 06)
11. Pouvez-vous fournir, hors dépôt et sans nom, des pièces étalon : fiches déjà calculées à la main, plan de contrôle, modèle de registre accepté, relevés de stabilité de vos postes ? (passes 03, 04, 06)
12. Qui a la main sur l'hébergeur, le dépôt et les consoles des trois services ? (passe 05)

**Ce que l'audit a le droit de conclure**
13. Voulez-vous des versions gelées pendant les vendanges et une adresse stable distincte de l'adresse d'essai ? Acceptez-vous des versions « de ménage » sans nouveauté ? (passes 01, 09, 10)
14. Qui maintiendra l'application dans deux ans, qui relit chaque année les valeurs datées, et qui est l'éditeur à nommer dans les textes légaux ? (passes 04, 08, 09)
