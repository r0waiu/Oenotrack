<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="branding/logo/svg/oenotrack-logo-complet-fond-sombre.svg">
    <img src="branding/logo/svg/oenotrack-logo-complet-couleur.svg" width="360" height="61" alt="Œnotrack">
  </picture>
</p>

<h1 align="center">Œnotrack</h1>

<p align="center">
  <b>Traçabilité de cuverie et de chai, pour les vignerons.</b><br>
  Logiciel gratuit, qui s’ouvre dans le navigateur, sur ordinateur, tablette et téléphone.
</p>

<p align="center">
  <a href="https://oenotrack.pages.dev">oenotrack.pages.dev</a> ·
  <a href="CHANGELOG.md">Nouveautés</a> ·
  <a href="#mettre-œnotrack-en-ligne">Mettre en ligne</a> ·
  <a href="#développement">Développement</a> ·
  <a href="#licence">Licence : tous droits réservés</a> ·
  <a href="#in-english">English</a>
</p>

<p align="center">
  <img alt="Version" src="https://img.shields.io/badge/version-0.133.0--alpha.2-8C6E2F">
  <img alt="Licence" src="https://img.shields.io/badge/licence-tous%20droits%20r%C3%A9serv%C3%A9s-1E242B">
  <img alt="Langues" src="https://img.shields.io/badge/langues-FR%20%C2%B7%20EN%20%C2%B7%20ES%20%C2%B7%20IT%20%C2%B7%20DE%20%C2%B7%20PT-5B636D">
</p>

> [!NOTE]
> Œnotrack est en **version de test (alpha)** : gardez vos registres habituels en parallèle et faites des sauvegardes régulières.

---

## Sommaire

- [Ce que fait Œnotrack](#ce-que-fait-œnotrack)
- [Le pressoir](#le-pressoir)
- [Bulletins d’analyses et fichiers de traçabilité](#bulletins-danalyses-et-fichiers-de-traçabilité)
- [Protection des importations](#protection-des-importations)
- [Hygiène (méthode HACCP)](#hygiène-méthode-haccp)
- [Équipements](#équipements)
- [Au chai : fiches, saisie groupée, fermentation, étiquettes QR](#au-chai--fiches-saisie-groupée-fermentation-étiquettes-qr)
- [Intrants : catalogues, doses cumulées, plafonds](#intrants--catalogues-doses-cumulées-plafonds)
- [Plan de vinification](#plan-de-vinification)
- [Tirage et prise de mousse](#tirage-et-prise-de-mousse)
- [Labels et cahiers des charges](#labels-et-cahiers-des-charges)
- [DRM (douane) et registre d’enrichissement](#drm-douane-et-registre-denrichissement)
- [Traçabilité à chaque étape et mode audit](#traçabilité-à-chaque-étape-et-mode-audit)
- [Connexion simplifiée et impression](#connexion-simplifiée-et-impression)
- [Région, types de vins et appellations](#région-types-de-vins-et-appellations)
- [Prise en main : configuration et visite guidées](#prise-en-main--configuration-et-visite-guidées)
- [Langues](#langues)
- [Vos données](#vos-données)
- [Essayer](#essayer)
- [Mettre Œnotrack en ligne](#mettre-œnotrack-en-ligne)
- [Développement](#développement)
- [Numérotation des versions](#numérotation-des-versions)
- [Licence](#licence)
- [In English](#in-english)

## Ce que fait Œnotrack

| | |
|---|---|
| 🍇 **Pressoir et vendange** | Registre des pesées et tickets, carnet de pressoir (cuvée, tailles, rebêches), entrées de moûts par compartiment, crus, partenaires, analyses par lot. |
| 🛢️ **Cuverie et lots** | Plan de cave (ordre des sites, des contenants et des zones au choix ; zones qui suivent leurs contenants, affichées et imprimées à part), cuves, fûts (créés en série, essence, chauffe, nombre de vins), foudres, citernes avec leurs barèmes de jaugeage (cahier d’épalement lu en PDF, photo ou tableur), lots, cuves et composition (cépages, crus, millésimes, revendications) ; fiches personnalisables, courbes de fermentation et alertes, calculs (SO₂ moléculaire, enrichissement), étiquettes QR. |
| ⚙️ **Opérations, tous les vins** | Champagne et vins tranquilles, rouges, rosés ou doux : débourbage, levurage, macérations, pigeage, mutage, élevage sous bois ou sous voile, stabilisation (dont l’électrodialyse), soutirages, assemblages, froid, filtration… rangées par couleur de vin (pastilles « Blanc · Rosé · Rouge », menu d’une cuve filtré sur la couleur de son lot, opération d’une autre couleur signalée sans être refusée), avec des formulaires personnalisables et des fiches d’enregistrement à imprimer ; saisie groupée sur plusieurs cuves, doses dans l’unité du produit. |
| 🗂️ **Plan de vinification** | L’instruction de travail par cépage, revendication et fraction, importée d’un tableur, modifiable case par case, avec des variantes selon l’apporteur, le cru ou l’état sanitaire ; ses étapes sont proposées à la création de chaque lot. |
| 🍾 **Tirage et prise de mousse** | Calculateur de tirage, levains (plan, suivi, recalibrage) et liqueurs, chantiers de tirage à plusieurs cuvées, cuve de mixtion ou pompe doseuse, fournitures prises dans les intrants, VRTP, déclarations préalable et de fin de tirage, ordre de tirage imprimé. |
| 🥂 **Cave, dégorgement, expédition** | Bouteilles sur lattes, remuage, dégorgement et liqueur d’expédition (SO₂ imputé au lot fini), habillage, réétiquetage et mise en carton ; codification des lots selon vos propres règles (modèles de votre exploitation importés ou enregistrés, aperçu sur un exemple fictif) (vue d’ensemble des stades, assistant en questions simples, modèles par stade et chaînes types complètes, atelier visuel avec conditions « Selon… », n° interne des partenaires, assistant IA qui lit vos procédures et propose une règle par stade à relire), sans jamais renommer un lot existant ; deux niveaux en cave (n° de chaque moût reçu, lot de cuve — un transfert, un soutirage, une entrée de moûts ou un pressurage versé dans une cuve déjà remplie propose « Réunir en un seul lot » avec le n° de votre règle, modifiable pour ce lot ; un transfert vers une cuve vide peut créer un sous-lot ; ou réunion automatique si vous le choisissez : code gardé ou nouveau rang selon votre règle et le seuil du lot minoritaire) et code modifiable pour un seul lot sans changer la règle. |
| 🔎 **Traçabilité et registres** | Une seule recherche à n’importe quelle étape (pesée, marc, lot, cuve, lot fini, DAE, lot d’un produit, date) et la chaîne complète du raisin au dégorgé ; traçabilité par intrant, par parcelle ; registres et bilan matière exportés en CSV ou Excel (dont le registre d’enrichissement) ; **DRM** mensuelle ou DRA annuelle calculée d’après les opérations, fichier XML pour CIEL (douane) et pour le CIVC ; fichier de traçabilité remis au destinataire d’un moût ou d’un vin, et repris à la réception ; **rapport de traçabilité composé de blocs** (intrants ajoutés un à un avec leur dose et leur n° de lot du fournisseur, raisins et moûts, filiation des lots, opérations complètes, analyses, hygiène, sorties…) depuis des lots, un lot fini ou habillé, une période ou un intrant, avec des modèles prêts (l’essentiel, complet, hygiène et sécurité des aliments, audit bio / Demeter) ou les vôtres, à imprimer, en PDF, en tableur ou comme pièce d’un audit ; **titres de mouvement** (MVV, DAE, DSA — document expérimental) préparés depuis une sortie de cave, une entrée de moûts ou une mise en carton, avec les codes de la douane (produit, appellation, cépage), les points à corriger et le fichier à déposer dans Gamma 2 — rien n’est envoyé à la douane par Œnotrack. |
| 🧾 **Mode audit** | Visites d’audit préparées et présentées chapitre par chapitre : agriculture biologique, Demeter, douanes, hygiène (HACCP), appellation, ou vos propres types ; points de contrôle notés, test de traçabilité chronométré, dossier imprimable ; demandes de l’auditeur notées, pièces communiquées par un dossier Google Drive ou OneDrive partagé en lecture (pages chiffrées, code d’accès donné à part) ou un compte auditeur sur place, retirées quand vous voulez. |
| 🧪 **Intrants, analyses** | Stocks d’intrants avec fiches techniques et FDS (lues à leur dépôt, ou photographiées depuis un téléphone ; la FT et la FDS d’un même produit réunies, sécurité — pictogrammes, phrases H, protections, premiers secours — reprise sur la fiche), allergènes, règles par revendication (BIO avec le code d’agrément de votre organisme, Demeter…), déclassements (à valider dans **Opérations & Assemblages › Déclassements**), analyses et import des bulletins du laboratoire (plusieurs échantillons, plusieurs tableaux). |
| 🧮 **Plusieurs contenants, inventaire** | La même opération dans plusieurs contenants depuis son formulaire : « ＋ Autre contenant » ou tous les contenants d’un lot, quantités à la même dose ou à la même quantité, relevés par contenant, détail pour changer n’importe quel champ d’un contenant ; une opération par contenant, enregistrées ensemble. Inventaire de cave : volume attendu et volume mesuré de chaque contenant, seuls les écarts deviennent des jaugeages. |
| 🍾 **Flacons en cave, remise en cercle** | Les flacons d’un lot de tirage suivis par quantité : remuage d’une partie du lot, bouteilles sur lattes et sur pointes, emplacements de cave en arborescence (cave, galerie, travée, pile, caisse-palette), plusieurs lots en une saisie, prélèvements et ventes sur lattes ; seules les bouteilles sur pointes se dégorgent. La remise en cercle remet en cuve le vin de bouteilles vidées, dans un nouveau lot relié à ses lots d’origine, et prépare la déclaration préalable à l’organisme de contrôle (document expérimental, règle lue dans le cahier des charges de l’appellation). |
| 🍾 **Dégorgement détaillé, transvasage, inventaire des flacons** | Au dégorgement : bouteilles écartées comptées motif par motif (couleuses, manque de pression, dépôt, col, casse), volume de liqueur par bouteille calculé d’après le dosage et le titre de la liqueur, « ✓ Valider et lot suivant » pour enchaîner les lots. Transvasage vers un autre format (quarts, demies, grands formats) avec les formats permis par le cahier des charges de l’appellation, le registre de transvasement et la déclaration de transvasement (document expérimental). Inventaire des flacons par lot et par emplacement, lots finis compris : seuls les écarts sont enregistrés (déplacement, manquant, excédent). À la mise en bouteille : bag-in-box, fûts et kegs, et vos propres conditionnements. |
| 🔀 **Plusieurs mouvements, lies récupérées** | Un transfert, un soutirage ou un débourbage en plusieurs mouvements dans le même formulaire : une cuve vers plusieurs fûts, plusieurs fûts vers une cuve, soutirages en série ; « ⤒ Remplir chaque contenant » propose les volumes. Une filtration ou un traitement par le froid peut envoyer le vin dans une autre cuve, un assemblage se répartir dans plusieurs cuves. Les lies et les bourbes d’une perte peuvent être récupérées dans une cuve à lies (un lot de lies par cuve), au lieu de quitter la cave. |
| 🍷 **Dégustation** | Une fiche à chaque étape — moûts à la réception, vins clairs, essais d’assemblage et de dosage, vins sur lattes, bouteilles finies, achats : une note et un mot suffisent, la fiche complète décrit l’œil, le nez et la bouche, les arômes et les altérations, avec la note sur 20. Séances à plusieurs et à l’aveugle (codes tirés au sort, fiches à remplir imprimées, ou chacun sur son appareil), essais comparatifs (triangulaire, duo-trio, par paires, préférence…) et classements avec leur conclusion chiffrée, profil comparé des vins, calculateur d’essais ; choix d’assemblage tour par tour avec la décision tracée ; analyses de chaque essai comparées à l’estimation (écarts signalés, essais côte à côte avec les notes du jury) ; étapes, critères et familles d’arômes désactivables. Chaque dégustateur choisit sa fiche : simplifiée (vignerons) ou expert (panel). Fiches personnalisables : rubriques, critères (affichés selon une condition au besoin : autre critère, couleur, revendication, étape ou phase du vin), échelles et couleurs, notation, descripteurs, présentation, une fiche proposée par étape ; export et import. Graphiques : notes du jury, profil par niveau de fiche, arômes cités, courbe d’un vin d’une dégustation à l’autre, jusqu’au lot fini ; résultats imprimés avec leurs graphiques. |
| ⛙ **Projets d’assemblage** | Composez un essai d’assemblage avec les lots de la cave, en pourcentages ou en millilitres d’éprouvette, sans rien déplacer : composition calculée, analyses estimées, volume et bouteilles réalisables. Les volumes d’un essai lui sont réservés ; dégustez plusieurs essais côte à côte, puis obtenez le plan des mouvements de celui qui est retenu (transferts, citerne entre sites, ordre qui respecte les revendications). Essais de dosage : la dose en g/L de chaque échantillon, sa mention et la liqueur par bouteille. |
| ⚖️ **Labels et cahiers des charges** | Référentiel réglementaire des intrants (UE, AOC Champagne, bio UE, Demeter, Biodyvin, Nature & Progrès, Vin Méthode Nature, S.A.I.N.S. ; à l’export, Bio Suisse « Bourgeon » et USDA NOP « organic » / « made with organic grapes ») avec le texte source de chaque règle, plafonds de SO₂ comparés, conformité de chaque lot. |
| 🗺️ **Appellations et régions** | Référentiel officiel de 1 692 appellations (France AOP et IGP, Union européenne, Suisse, États-Unis, Australie) ; types de vins « hors appellation » signalés ; hiérarchie des crus propre à chaque appellation (Chablis, Bourgogne, Médoc, DOCG, pyramide allemande…), proposée puis confirmée. |
| 🛡 **Importations protégées** | Chaque fichier importé est vérifié avant d’être gardé : programmes et pages web déguisés refusés, PDF désarmés, macros refusées, sauvegardes nettoyées, journal de sécurité et points de restauration. |
| 🧽 **Hygiène (HACCP)** | Plan de nettoyage et de désinfection, journal d’hygiène avec contrôles après rinçage, tâches et alertes (cuve vidée sans rinçage, changement de revendication…), produits d’hygiène créés d’après leur FT et leur FDS (concentration, protections systématiques et selon les cas, premiers secours). |
| 🛠 **Équipements** | Parc de matériel (une fiche par équipement, documents), maintenance préventive et réglementaire, pannes, vérifications périodiques des bascules, balances, instruments et extincteurs. |
| 👥 **À plusieurs** | Opérateurs, identifiants et droits par profil, connexion par empreinte, visage ou code PIN sur les appareils acceptés (gérés utilisateur par utilisateur), journal des accès ; partage entre appareils et personnes par votre Google Drive, OneDrive, Dropbox ou le dossier réseau de l’entreprise. |
| 🧩 **Navigation simple** | Au bureau, un menu latéral (déplié sur grand écran, en icônes sinon) : Vendanges, Vinification, Tirages, Cave, Dégorgement et Mise en bouteille selon les vins que vous produisez, Analyses & dégustation, Intrants, Hygiène & matériel, Traçabilité & registres — une seule barre de pages au-dessus du contenu, « ⚙ Réglages » à droite, des pastilles qui disent ce qu’elles comptent ; ⚙ Paramètres et « Comment faire ? » dans l’en-tête ; « ＋ Opération » depuis n’importe quel écran. Au téléphone et sur tablette en portrait, une barre en bas de l’écran (Cuverie, ＋ Opération, À réaliser, Recherche, Menu) et des tableaux présentés en cartes. |
| 🎨 **Icônes dessinées pour Œnotrack** | Toutes les icônes de l’application (imprimer, valider, alertes, documents, vin, raisin, cuves…) sont dessinées pour Œnotrack, en deux couleurs qui suivent la charte choisie (sa couleur d’accent et son or, en clair comme en sombre), nettes à toutes les tailles, imprimées et reprises dans les PDF aux couleurs de la charte ; les emoji de l’appareil restent au choix (Paramètres › Affichage & application). |
| 🧭 **Prise en main guidée** | Une configuration guidée (basique, avancée, ou par questions-réponses avec l’IA qui propose aussi opérations, sous-fractions de pressurage et codification) règle Œnotrack pour votre exploitation (statuts cumulables, un ou plusieurs vignobles puis les appellations produites, types de vins limités à ce qu’elles autorisent, modes de tirage combinés, informations administratives sur un écran, clé d’IA facultative saisie sur place) ; une visite guidée par chapitres présente chaque module ; 29 guides pas à pas « 💬 Comment faire ? », lisibles sans IA, avec « Me montrer » ; onglet ouvert au démarrage, à la connexion et au déverrouillage au choix (dont « dernière page visitée »). |
| 🤖 **Assistant IA facultatif** | Avec votre propre compte et votre clé (Claude, ChatGPT, Gemini, Mistral…) ou un modèle installé sur votre ordinateur : opération dictée en une phrase, photo d’une fiche remplie, d’une étiquette, d’un ticket de pesée ou d’un DAE, barèmes et protocoles difficiles à lire, FT et FDS lues et suivies, bulletins lus et commentés, alerte de fermentation expliquée, question de traçabilité, histoire d’un lot, veille des textes réglementaires, préparation d’audit, « 💬 Comment faire ? ». Chaque usage a son interrupteur et son niveau de données ; ceux qui envoient des données de l’exploitation sont désactivés par défaut et montrés avant le premier envoi ; l’IA ne fait que proposer, vous relisez avant d’enregistrer. Un **guide pas à pas** installe et relie un modèle gratuit sur l’ordinateur (Ollama ou LM Studio : modèle conseillé, autorisation, détection, test), sans compte ni clé ; l’administrateur peut le choisir pour toute l’équipe (« modèle installé sur chaque ordinateur »). |

## Le pressoir

L’onglet **Pressoir** tient les documents du centre de pressurage :

- **Registre des pesées** : numéro continu dans l’année, date et heure, apporteur, cru et son **échelle des crus** (Grand Cru, 1er Cru, Autre cru : affichée dès la saisie, dans le registre et dans la recherche), parcelle, revendication particulière (mention, lieu-dit), poids brut, tare et net, caisses, état sanitaire, bascule utilisée.
- **Bon de pesée**, remis à l’apporteur à chaque livraison : centre de pressurage et apporteur (avec leurs identifiants officiels : CVI, accise…, réglés dans **Paramètres › Société** et sur la fiche du partenaire), ce qui est livré (cépage, cru, échelle, parcelle, caisses, poids), les relevés de qualité et le **cumul de la campagne** de cet apporteur (pesées, caisses, poids ; par cépage et par échelle des crus).
- **Pourriture acide** (%) et **TAP** (titre alcoométrique probable, % vol.) relevés à la réception : repris sur le bon de pesée, dans le registre, le bilan (TAP moyen pondéré par le poids), les relevés par apporteur et le carnet (TAP moyen des pesées chargées) ; alerte quand le TAP est sous le minimum de richesse en sucre (143 g/L, soit 8,5 % vol.).
- **Formulaire de pesée personnalisable** (« ⚙ Personnaliser ce formulaire », ou **Pressoir › Réglages**) : champs affichés, repliés ou masqués, obligatoires, renommés, valeurs proposées et relevés à vous (pourriture grise, acidité…). Les mentions obligatoires du registre et du bon de pesée (date et heure, poids, cépage, apporteur, revendication particulière) restent toujours affichées.
- Les relevés de pourriture (pourriture acide, vos relevés comme la pourriture grise) n’apparaissent que si l’état sanitaire n’est pas « Sain ».
- **Pesées et pressurages se saisissent seulement ici** : l’onglet **Opérations** ne propose ni « Pesée de vendange » ni « Pressurage » (un lien y mène à l’onglet Pressoir), même quand l’onglet Pressoir est masqué ; son journal garde l’historique, et « Modifier » ouvre le formulaire du Pressoir.
- **Pressurages** (le carnet de pressoir), rempli au fur et à mesure : « + Nouveau pressurage » charge un marc avec les pesées pressées (choisies par leur numéro, avec le poids restant à presser) et les cuves des moûts ; sur chaque pesée, **« Presser »** ouvre le pressurage avec le reste de la pesée déjà chargé. Le marc est enregistré dès son chargement (heure du début), puis complété (volumes de cuvée, de tailles et de rebêches et leurs cuves, TAV en puissance, bourbes) et validé. Un marc validé crée ses lots dans les cuves.
- **Bon de pressoir** de chaque marc, distinct du bon de pesée : heures du pressurage, pressoir, raisins chargés (pesée, apporteur, cru, échelle, cépage, poids) et leur répartition, moûts obtenus avec leurs cuves et lots, revendicable, plafond, rendement, contrôles et signatures.
- **Corrections et annulations avec motif**, gardées dans un **journal** dont chaque ligne porte une empreinte SHA-256 : une modification faite hors d’Œnotrack se voit. Les numéros ne sont jamais réattribués.
- **Relevés par apporteur** (répartition des moûts au prorata du poids), **bilan de campagne**, exports CSV du registre et du carnet.

Contrôles du profil **AOC Champagne**, d’après le cahier des charges homologué par l’arrêté du 31 juillet 2025 :

| Règle | Contrôle |
|---|---|
| 102 litres de moûts débourbés pour 160 kg de raisins (réglable si un arrêté le réduit) | bloquant ; le surplus passe en rebêches |
| Taux minimum de rebêches fixé chaque année (0 à 10 %) | bloquant |
| 6 marcs au plus par 24 heures et par pressoir ; moyennes selon l’agrément | bloquant / alerte |
| Pressoirs de 2 000 à 12 000 kg, chargés à leur capacité agréée | alerte, motif du sous-chargement |
| Bourbes de 1 à 4 % ; rebêches en distillerie avant le 15 décembre, bourbes éliminées avant le 31 janvier de l’année suivante | alertes et rappels |
| Usages : 20,50 hl de cuvée et 5,00 hl de taille pour un marc de 4 000 kg | alerte seulement |
| Heure de début, TAV en puissance, vignette de la bascule, saisie tardive | contrôles du carnet |
| Richesse en sucre des raisins : au moins 143 g/L (TAP de 8,5 % vol.) | alerte à la pesée et au bilan |

> [!IMPORTANT]
> Œnotrack aide à tenir ces documents ; il ne remplace ni vos registres officiels ni les textes en vigueur. Aucun format d’échange officiel n’étant publié, les exports servent de copie et de contrôle.

## Bulletins d’analyses et fichiers de traçabilité

- **Bulletins d’analyses** (onglet **Analyses**) : déposez les bulletins du laboratoire (PDF, scan, photo, tableur ou CSV). Les paramètres, valeurs et unités sont reconnus (acidités converties en g/L H₂SO₄, « < 0,10 » gardé), chaque échantillon est rattaché au lot ou à la cuve cité, à la date du prélèvement. Vous vérifiez avant d’enregistrer ; les paramètres inconnus sont proposés, et le bulletin est joint à chaque analyse (📄). Avec un assistant IA configuré, l’IA complète la lecture : elle reçoit le texte du bulletin et la liste de vos paramètres, jamais vos codes de lots ni vos noms de cuves (réglage dans **Paramètres › Assistant IA**).
- **Fichier de traçabilité** : sur une sortie vers un partenaire (vente en vrac…), « 📤 » prépare un fichier pour le destinataire. Vous choisissez ce que vous partagez : expéditeur, composition, crus, apporteurs, parcelles, intrants, analyses, historique, noms des cuves, traçabilité reçue de vos fournisseurs (le minimum : le produit et l’expédition ; jamais les opérateurs). Une empreinte SHA-256 montre si le fichier a été modifié.
- **À la réception**, le destinataire dépose ce fichier dans l’entrée de moût ou de vin : le formulaire est prérempli (un expéditeur inconnu se crée en partenaire d’un clic) et la traçabilité d’avant la réception est gardée : journal (📥), fiche des lots qui en descendent, et transmise à son tour s’il réexpédie.

## Protection des importations

Chaque fichier qui entre dans Œnotrack (documents joints, FT et FDS, barèmes, bulletins, logo, sauvegardes, fichier du Drive, fichiers de traçabilité) est vérifié sur l’appareil avant d’être gardé :

- le **type réel** est lu dans le contenu : programmes, scripts, pages web et archives sont refusés, même renommés en .pdf ou .jpg ; les noms trompeurs aussi ;
- les **PDF** avec du contenu actif (JavaScript, actions automatiques, lancement de programme, fichiers incorporés) sont désarmés : seul le document propre est gardé ;
- les documents **Office** avec macros, contrôles ActiveX, objets incorporés ou modèle chargé depuis internet sont refusés ;
- les **données importées** (sauvegardes, Drive, traçabilité) sont nettoyées des clés piégées et leur structure est vérifiée ; un **point de restauration** est créé avant qu’une base importée remplace celle de l’appareil ;
- les documents s’ouvrent **sans exécuter leur contenu**, et les exports CSV ne lancent aucune formule à l’ouverture dans un tableur.

Refus et désarmements sont notés dans le **journal de sécurité** (**Paramètres › 🛡 Sécurité des importations**), qui suit l’appareil même quand une autre base est restaurée ; les documents déjà joints sont vérifiés une fois en arrière-plan.

## Hygiène (méthode HACCP)

L’onglet **Hygiène** tient le plan de nettoyage et de désinfection et son suivi (le plan de maintenance est dans l’onglet **Équipements** ; il revient dans l’Hygiène si cet onglet est désactivé) :

- **Plan de nettoyage** : pour chaque zone (pressoir et réception, cuverie, tirage, dégorgement…), ce qui se nettoie (cuves par type, équipements, locaux et matériel), quand — une ou plusieurs fréquences choisies dans cinq typologies, sans texte libre : calendaires fixes (chaque soir en vendanges, milieu et fin de semaine, tous les 15 jours sur un créneau collectif, rotation des zones toutes les 8 semaines, tous les 1 à 2 mois, trimestriel, annuel), événementielles (après chaque marc, après transfert ou vidange, avant remplissage après plus de 24 h, déchargement de cage, tous les 40 000 cols), de campagne (avant et après vendanges, fin de FML, assemblages, tirage, fin de prestation), conditionnelles (salissures, encrassement, déchets : consignes sans alerte) et critiques (changement de revendication — vers une revendication supérieure de votre liste, ou vers celles que vous cochez — ou de qualité — cépage noir puis blanc, taille puis cuvée), avec une précision facultative imprimée entre parenthèses ; et vos **propres règles de fréquence** (« 🧩 Règles de fréquence », construites comme une règle de codification : un ou plusieurs déclencheurs — tous les N jours, semaines ou mois, certains jours de la semaine, toutes les N opérations choisies, tous les N cols, avant chaque remplissage, étape de la campagne, changement de revendication ou de qualité —, des conditions — période de l’année, vendanges, contenant vide, revendication ou couleur du contenu, types de contenants ou locaux — et des délais avant le retard et la non-conformité ; la règle se lit en clair, montre les tâches du jour et sert à toutes les lignes qui la choisissent) —, avec quels produits, comment, le temps de contact, le contrôle après rinçage (visuel, papier pH, papier peroxyde), le responsable et l’enregistrement. Un modèle d’origine est fourni, à adapter ; les lignes « consigne » rappellent la bonne pratique sans alerte. Imprimable pour le classeur qualité, au choix en **fiches de nettoyage** (sections numérotées, une fiche par équipement ou local : objectif, fréquence, produits et concentrations, mode opératoire, encadrés Bio / Demeter ou sécurité, contrôle et enregistrement, à la couleur de la charte ; introduction et titres des sections réglables), en tableau, en logigramme vertical (une colonne par équipement : quand, action, consignes, contrôle, enregistrement) ou en frise des moments de l’année ; le plan de maintenance s’imprime de même (frise des échéances sur douze mois). Avec l’assistant IA, « 🤖 Proposer un plan » tire le plan de **vos documents** — protocoles de nettoyage, fiches techniques et FDS de vos produits, plans d’équipements, plans d’hygiène en tableur (Word, OpenDocument, PDF, Excel, texte ; scans et photos lus en images), ou fiches déjà jointes à vos produits d’hygiène — tout est lu : PDF page par page, tableurs feuille par feuille, longs documents envoyés en plusieurs parties lues chacune en entier, avec un bilan et la relance d’une partie restée sans réponse : lignes à cocher (site, produits au choix et plages de concentration, plusieurs contrôles, mode opératoire complet, encadrés), une ligne du document qui précise une ligne de votre plan la **complète champ par champ**, celles déjà au plan signalées, actions, produits d’hygiène (matière active, couleur, bio, dates FT / FDS) et locaux manquants proposés à créer, présentation du document (code, version, introduction) reprise pour l’impression, produits d’hygiène et locaux manquants proposés à créer, tout marqué « à vérifier » avec le document d’origine ; chaque fréquence proposée arrive avec ses réglages, vos règles de fréquence sont reprises quand elles conviennent et l’IA peut proposer de nouvelles règles, à cocher. Les documents sont lus sur l’appareil, montrés avant chaque envoi et jamais gardés. La fréquence se choisit dans une fiche avec recherche, typologies et exemples (celles qui donnent des alertes pour la cible en tête) ; chaque ligne peut avoir ses délais « en retard après » et « non conforme après », une fréquence prête peut être **copiée en règle** pour l’adapter, et **« 🔮 Simuler »** montre les échéances des 8 prochaines semaines et ce qu’aurait demandé la campagne passée. Chaque ligne montre son état et sa **prochaine échéance** ; le **calendrier** du plan (frise, grille du mois ou agenda, au choix) s’imprime.
- **Mise en page de l’impression** (plan de nettoyage, plan de maintenance, plans de vinification) : papier A4 ou A3, en portrait ou en paysage, ou affiche de 2, 4, 6 ou 9 feuilles A4 (traits de coupe, recouvrement de 10 mm, repère de chaque feuille) ; « tenir sur un nombre de feuilles » ou taille du texte réglée à la main ; couleurs de la charte, noir et blanc ou contrasté, avec une couleur d’accent au choix. Le réglage est gardé par type de plan pour toute l’équipe.
- **À faire** : tâches et alertes tirées du plan et des opérations enregistrées (vidanges et remplissages rejoués) : cuve vidée à rincer, remplissage sans rinçage récent, changement de revendication (par exemple Conventionnel → Bio) sans nettoyage, nettoyages périodiques et des soirs de vendange, rotation des zones (échéance par zone, non-conforme au-delà du mode dégradé), cols comptés, fin de FML, fin de prestation, changement de qualité, maintenance échue, pannes ; sur les tuyaux, pompes et autre matériel de transfert, le changement de revendication ou de qualité est vérifié d’un transfert à l’autre ; « après chaque opération » vaut aussi pour les cuves. Une tâche en retard ou non conforme reste jusqu’à l’entrée au journal ou jusqu’à sa **clôture avec une raison** (une à une ou plusieurs à la fois, historique « Tâches clôturées »). Une fréquence qui ne peut rien calculer pour la cible choisie est montrée « consigne pour cette cible », avec la raison. Seuls les événements depuis la mise en place du plan sont contrôlés, sauf le « dernier passage connu » indiqué sur une ligne. Les tâches du plan sont regroupées par ligne, avec « Voir la ligne ». Dans vos règles, de nouvelles exigences : **avant chaque utilisation** (cuve à chaque remplissage, matériel à chaque utilisation), **après un contrôle non conforme**, **après une intervention de maintenance**, **allergène** (passage d’un vin traité avec un produit allergène — œuf, lait… — à un vin sans cet allergène sans nettoyage entre les deux), **changement de couleur** vers plus clair (rouge → rosé → blanc), le 1er lundi ou le dernier vendredi du mois, un jour du mois, et la condition « pendant une activité » (pressurage, tirage, dégorgement, mise en bouteille). **🏖 Fermetures** : pendant les congés ou l’inventaire, les échéances du calendrier sont reportées au premier jour ouvert.
- **À la saisie** : les formulaires d’opération et le carnet de pressoir préviennent avant d’enregistrer (cuve à rincer avant remplissage, changement de revendication), et le rinçage est proposé dès qu’une opération vide une cuve.
- **Journal d’hygiène** : entrées par contenant, équipement ou local, avec la ligne du plan suivie, le contrôle après rinçage et le changement de revendication.
- **Listes personnalisables** (**Hygiène › ⚙ Listes**) : contrôles après rinçage (avec le résultat attendu : conductimètre, bandelette ATP…), zones, dangers, natures, formes et unités des produits, protections individuelles, moments du plan. Renommez, masquez, réordonnez, ajoutez vos éléments ; un élément utilisé se masque (l’historique le garde). Un moyen de contrôle s’ajoute aussi depuis le journal.

## Équipements

L’onglet **Équipements** (après l’Hygiène) rassemble le matériel et son entretien :

- **Parc** : une fiche par équipement, rangée par catégorie (pressoirs, réception, pompes, filtration, froid, cuverie, tirage, dégorgement, pesage et mesure, nettoyage, sécurité, levage…) : marque, modèle, n° de série, année, fournisseur, site et emplacement, garantie, état (en service, à l’arrêt, réformé), **vos informations** (puissance, contrat d’entretien…), documents joints (notice, certificat, facture, contrat, photo). Recherche et filtres ; la fiche s’imprime.
- **Maintenance** : le plan de maintenance (préventive, réglementaire, curative), les interventions et les pannes signalées jusqu’à leur réparation.
- **Vérifications** : vérifications périodiques des bascules et balances (vignette), instruments de mesure, extincteurs, appareils de levage ; la validité se calcule d’après la dernière vérification et la périodicité, et l’échéance arrive dans **À faire** un mois avant.
- **Listes** : catégories du parc, types et résultats des interventions, personnalisables. Un matériel déjà utilisé ne se supprime pas : il passe en « Réformé » et son historique reste lisible.

## Au chai : fiches, saisie groupée, fermentation, étiquettes QR

- **Fûts et zones du plan** : « ＋ Plusieurs contenants » crée d’un coup des fûts ou des cuves identiques (préfixe et numéro, ou liste de noms ; noms déjà pris sautés), avec le bloc **Fût** (essence, forêt, chauffe, grain, millésime du premier vin → nombre de vins ; le tonnelier est le fabricant). Chaque contenant appartient à une **zone** du plan (choisie, ou déduite de sa place) : « 📍 Ranger dans une zone » dans le menu « ⋯ » d’un contenant ou sur sa fiche, ou pour plusieurs contenants depuis « ☑ Sélection multiple » (une zone peut être créée sur place, « ＋ Zone » est au-dessus du plan) ; l’encadré d’une zone suit ses contenants, ou garde la place et la taille réglées à la souris (« ↺ Ajuster aux contenants » pour revenir). Les pastilles des zones limitent le plan, les cartes, la liste et les indicateurs (choix retenu sur l’appareil) et l’impression du plan (une page par zone au choix) ; « Site entier » revient à tout le site.
- **Documents du matériel** : fiche technique, certificat d’alimentarité, notice, certificat de conformité, rapport de contrôle… joints à la fiche d’un contenant ou d’un équipement, classés par catégorie, ouverts et téléchargés.
- **Fiches personnalisables** : « ⚙ Personnaliser la fiche » sur une fiche de cuve ou de lot choisit les rubriques affichées et leur ordre ; un réglage commun à l’équipe, que chacun peut ajuster pour lui-même.
- **Saisie groupée** : « ☑ Sélection multiple » dans la **Cuverie**, puis sulfitage, levurage, collage, autre intrant, relevé densité / température ou changement de stade en une fois — une opération par cuve (quantité = dose × volume), corrigées, annulées ou imprimées ensemble, planifiables puis validées en groupe. « 🖨 Fiche du jour… » imprime une fiche multi-lignes (une ligne par cuve, colonne visa). « ⋯ Autres opérations » ajoute toute opération du catalogue qui s’y prête (bâtonnage, remontage, enzymage, nutrition, dégustation…), l’entrée de vin ou la reprise de stock dans les cuves choisies, l’entrée de moûts et l’hygiène en une seule entrée.
- **Réception de vin en flacons** : une ligne par format et par état — sur lattes, sur pointes (remués), dégorgés ou mis en flacons (vins tranquilles et doux) ; formats de tirage (du quart au nabuchodonosor) ou de la mise (bag-in-box, fûts, kegs, les vôtres) selon l’état ; les flacons dégorgés ou mis forment aussitôt un lot fini (habillage, cartons, DRM à la contenance réelle). Casse, prélèvement, vente ou destruction et inventaire aussi sur les lots finis. Le vocabulaire dit « flacons » partout où un lot peut être d’un autre format que la bouteille.
- **Réception de vin dans plusieurs contenants** : « ＋ Autre contenant » dans le formulaire d’une réception de vin (achat, retour d’un stockage extérieur, stock de départ) — mêmes caractéristiques (partenaire, revendication, cépages, crus, millésime), un volume par contenant ; un seul lot réparti dans les contenants, ou, en cochant « Un lot par contenant », des lots aux codes en série.
- **Un formulaire propre à chaque opération** : durée avec son unité (minutes, heures ou jours), relevés de la pratique (volume remonté et aération d’un remontage, seuil et turbidité d’une filtration, test de stabilité d’une stabilisation tartrique, gaz et oxygène dissous d’un inertage, document, transporteur et TAV d’une expédition, méthode et bouteilles écartées d’un dégorgement…), les moins courants rangés dans « Plus de relevés ». Après un collage, la date de soutirage prévue propose de **planifier le soutirage** dans « À réaliser ». Tout se règle dans **Paramètres › Opérations › Formulaire** ; « Rétablir l’origine » revient au formulaire livré, un formulaire que vous avez personnalisé n’est jamais modifié.
- **Fiches d’enregistrement pour toutes les opérations** : chaque opération du catalogue (vendange, pressurage, débourbage, enzymage, levurage, remontage, pigeage, sulfitage, collage, filtration, élevage, tirage, remuage, dégorgement, mise en bouteille, mutage, cuve close…) a sa fiche à imprimer pour les opérateurs, préremplie (valeurs prévues en gris, cases « relevé » à remplir) ; les opérations de cuvaison listent aussi toutes les cuves en fermentation pour le tour de chai. Aussi pour l’hygiène, l’habillage et la mise en carton, les régularisations et l’inventaire des intrants, la maintenance : « 🖨 Fiche à remplir » dans chaque formulaire et « 🖨 » sur chaque ligne des listes.
- **Un même lot dans plusieurs cuves** : saisir à nouveau le n° d’un lot déjà enregistré par une réception de vin y rattache le vin, avec les caractéristiques du lot.
- **Fermentation** : courbes densité et température, vitesse de baisse de la densité, alerte « fermentation lente » ou « arrêtée » (seuils réglables), signalée sur les cartes des cuves. Cuverie › « 🌡 Fermentations » : toutes les cuves en fermentation sur un écran, les plus inquiétantes d’abord, avec la petite courbe de leurs quatorze derniers jours ; « ＋ Relevés de ces cuves » les saisit en un seul formulaire.
- **Échantillons codés et fichier du laboratoire** : chaque prélèvement (cuve, lot, liqueur ou levain) reçoit un code (EC26-0001…), une étiquette à QR et sa ligne sur la feuille d’envoi ; repris par le laboratoire, le code rattache seul les résultats du fichier importé à la bonne cuve et à la date du prélèvement. Résultat déjà importé signalé, libellés du laboratoire rattachés à vos paramètres et colonnes d’un fichier inconnu retenues pour les imports suivants.
- **Fonte de liqueur de tirage** (Tirages › Préparer) : le besoin vient d’une cuvée prévue, le titre et le volume donnent le sucre et le vin de fonte, le sucre choisi devient une ligne d’intrant ; la liqueur peut être **stockée dans une cuve** (dessinée sur le plan, jamais mêlée à du vin, prise sans jamais dépasser ce qui reste) ; masse volumique contrôlée et alertes réglementaires (hausse de TAV, hausse de volume en Champagne).
- **Liqueur d’expédition et liqueur de chaptalisation** : la liqueur d’expédition a son propre formulaire (saccharose ou MCR, vin de réserve et son TAV, cuve de stockage) ; au dégorgement, son titre est repris, le sucre résiduel du vin est déduit, la mention de dosage tient compte de la tolérance et les limites sont rappelées (hausse de TAV, SO₂ total) ; la liqueur de chaptalisation (de moût ou de vin, selon les tables) se stocke en cuve, ou se prépare directement dans la cuve à enrichir, et l’enrichissement en calcule la quantité et le volume final, avec un registre juste.
- **Liqueurs : fiche de fonte, bilan, valeurs proposées** : « 🖨 Fiche » sur chaque liqueur (recette et quantités, lots des ingrédients, signatures de l’opérateur et du vérificateur) ; section « Liqueurs » à part dans le bilan matière (fontes, liqueur versée au tirage, au dégorgement et à l’enrichissement, stock) ; sucres du MCR, titre de la liqueur d’expédition et dosage proposé pour chaque mention réglés pour l’équipe — au dégorgement, « Mention visée » écrit le dosage.
- **SO₂ selon la mention** : au dégorgement, le plafond de SO₂ total suit la teneur en sucre du vin fini et les labels du lot (Demeter 70 mg/L pour un brut, 100 mg/L dès 12 g/L ; Biodyvin 96 puis 104 mg/L ; bio européen 155 mg/L ; sinon 185 mg/L) — le plafond retenu est affiché sous la liqueur et l’alerte s’y réfère.
- **Jeu d’exemple complet** : une maison fictive à deux vignobles (Champagne et Val de Loire, trois sites) montre chaque grande fonction — rouges, blanc sec, liquoreux par tries, cuve close, mutage, flacons et emplacements, remise en cercle, dégustations et projets d’assemblage, hygiène, audit, DRM et titres de mouvement ; il s’ouvre déjà construit, en un instant.
- **Opérations réunies** : une seule opération là où deux faisaient double emploi — la stabilisation protéique avec le collage, l’ajustement du CO₂ avec l’inertage, l’assemblage de millésimes avec l’assemblage, la livraison en vinaigrerie avec les prestations viniques ; la recherche trouve encore l’ancien nom.
- **Opérations moins courantes** : 27 opérations ajoutées au catalogue, chacune avec son formulaire — tri de la vendange, macération pelliculaire, stabulation sur bourbes, hyperoxygénation, vin orange, cryoextraction, concentration du moût et désalcoolisation (eau ou alcool retirés enregistrés comme une perte), aération et refroidissement en fermentation, reprise de fermentation, co-inoculation, élevage sur lies, cliquage, élevage oxydatif, ajustement du CO₂, charbon, cuivre, stabilisation microbiologique, flash-pasteurisation, tanisage, gomme arabique, réduction de l’acidité volatile, destruction, vinaigrerie, consommation interne, envoi en prestation ; masquées tant qu’elles ne servent pas, proposées selon les types de vins du Vignoble.
- **Équipements selon l'opération** : chaque opération ne propose que ses types d'équipement et les équipements choisis (pompes pour un soutirage, filtres pour une filtration…), les autres restant accessibles ; une opération de l'exploitation peut reprendre quinze comportements (soutirage, assemblage, jaugeage, réception de vin, dégorgement, sortie de flacons…).
- **Formulaires propres personnalisables** : la mise en flacons, le mutage, l'encuvage, l'écoulage, la cuve close et le suivi du
  levain se personnalisent comme les autres opérations (champs affichés, repliés ou masqués, obligatoires, valeurs par défaut, vos
  propres champs) ; « Équipements utilisés » s'ajoute au froid, au tirage, au dégorgement et à la mise, replié par défaut.
- **Champs conditionnels** : un champ d'un formulaire peut n'apparaître que si une condition est remplie (valeur d'un autre champ,
  couleur, phase ou revendication du vin) ; caché, il n'est jamais exigé.
- **Enchaînements d'opérations** : après une opération, « Ensuite ? » propose les suivantes pour la même cuve (collage → soutirage à
- **Partager le catalogue des opérations** : « ⬇ Exporter le catalogue » enregistre vos opérations, vos réglages et vos formulaires personnalisés dans un fichier ; « ⬆ Importer un catalogue… » montre, sur une autre base, ce qui sera ajouté ou remplacé, à cocher avant tout changement.
  J+10…) : les saisir aussitôt, les planifier ou les ignorer ; réglables dans le catalogue, avec une condition au besoin.
- **Ma journée** (bouton de la barre du bas au téléphone, sous « ＋ Opération » au bureau) : ce qui est à faire aujourd’hui, ligne par ligne, les urgences d’abord — opérations prévues, cuves en fermentation qui attendent leur relevé, fûts à ouiller, hygiène et maintenance ; chaque ligne ouvre le formulaire prérempli et disparaît une fois saisie. Seuils réglables pour toute l’équipe (Paramètres › Calculs œnologiques).
- **Pastilles de suivi** du plan et des cartes (« 🎨 Affichage et légende » › « Suivi ») : remplissage, jours depuis le dernier ouillage, fermentation, hygiène, âge de la dernière analyse, volume réservé par un projet d’assemblage — une couleur par contenant, comptée dans la légende.
- **🧪 Calculs** : SO₂ moléculaire et SO₂ libre nécessaire pour un objectif ; simulateur d’enrichissement selon les **tables de chaptalisation du Comité Champagne** (saccharose en kg/hL, liqueur préparée dans du vin ou dans du moût, MCR ; sucres du moût d’après les analyses ou la masse volumique à 20 °C) qui prépare l’opération (plafonds donnés à titre indicatif, à vérifier dans la réglementation en vigueur).
- **Étiquettes QR** des cuves (planche A4 de 24 étiquettes ou grande étiquette A6) : l’appareil photo du téléphone ouvre directement la fiche de la cuve dans Œnotrack en ligne ; « 📷 Scanner » dans la cuverie, une étiquette à la fois ou « Plusieurs à la suite » (les contenants lus deviennent la sélection, prête pour une saisie sur tous). L’étiquette ne contient que l’adresse et l’identifiant de la cuve.

## Intrants : catalogues, doses cumulées, plafonds

- **Catalogues des fournisseurs** préinstallés (Laffort, IOC, Sofralab : Oenofrance, SOEC, Martin Vialatte — 906 produits œnologiques) : nom, famille, dose conseillée, conditionnements, mentions bio et vegan, avec leur source (catalogue, page). Seules des données factuelles sont reprises ; à vérifier sur la fiche technique du produit avant usage. Un fournisseur ou une marque peut être masqué pour toute l’équipe ; un autre catalogue s’importe (tableur, CSV, PDF lu par le script ou par l’assistant IA) et ses lignes restent « à vérifier » jusqu’à leur validation.
- **Noms lisibles** : un nom écrit tout en capitales (catalogues, produits, fournisseurs) s’affiche avec une majuscule puis des minuscules — « Lysis UC », « Vitilevure DV10 », « IOC fresh » — en gardant les raccourcis et les codes ; un nom déjà écrit en minuscules ne change jamais.
- **Saisie d’un intrant** : on choisit d’abord le fournisseur (ou « En stock »), puis le produit — y compris ceux de ses catalogues, ajoutés à vos produits avec des règles d’exemple « à vérifier ». « ＋ Réception… » enregistre le lot fournisseur sans quitter l’opération.
- **Doses cumulées** de chaque produit dans un lot, héritées des lots d’origine au prorata des volumes (assemblages, tirage, liqueurs), et **SO₂ total estimé** = dernière analyse + ajouts depuis (produits dont la teneur en SO₂ est connue), sur les fiches de lot et de cuve.
- **Revendications & plafonds** : plafonds de SO₂ total d’exemple (UE, bio, Demeter) et règles de substances, à vérifier ; import d’un cahier des charges dont chaque limite est relue avant d’être appliquée. Un dépassement n’est jamais bloqué : l’opération demande un motif, tracé au journal et au registre des intrants.

## Plan de vinification

**Vinification › Plan de vinification** : l’instruction de travail de la cave, sous la forme d’un tableau — pour chaque étape (sulfitage, enzymage, débourbage, levurage, thermorégulation, chaptalisation, FML, passage au froid, filtration, tirage…) et chaque produit, la dose selon le **groupe de cépages** (blancs, noirs), la **revendication** (conventionnel, BIO, Demeter…) et la **fraction** (cuvée, tailles). Doses par colonne, réunies pour la cuvée et les tailles ou pour tout un groupe, titres de section et notes, comme dans votre document qualité (référence, version).

**Plan par type de vin (0.51)** : « ＋ Plan pour un type de vin » crée le plan depuis le Vignoble (cépages, fractions et revendications en colonnes, étapes usuelles du type). La vue **🎨 Graphique** montre d’un coup d’œil ce que subit chaque qualité : en-têtes groupés, une couleur par famille d’intrant, cases identiques réunies, parcours d’une qualité. Un clic sur une case choisit les intrants et leur dose ; ces doses **préremplissent les opérations** saisies sur une cuve (quantité = dose × volume, toujours modifiable, écart au plan signalé). Une case hors règles (intrant refusé par le label, dose au-delà du maximum, pratique interdite par le cahier des charges d’une appellation) est surlignée avec son motif, sans rien bloquer.

- **Nouvelle revendication** (0.58) : sa colonne est ajoutée aux plans qui détaillent les revendications, juste après la revendication dont elle reprend les règles, doses copiées et plan marqué « à vérifier » (une colonne retirée ensuite à la main n’est jamais remise).
- **Importer votre tableur** (Excel, LibreOffice, CSV) : titre, en-têtes fusionnés (cépages, revendications, fractionnement), étapes et produits sont reconnus ; le plan lu se vérifie avant d’être enregistré.
- **Modifier directement** le tableau : chaque case s’enregistre en la quittant (Échap annule) ; insérer, monter, descendre ou retirer une ligne, la relier à une opération du catalogue.
- **Variantes** selon l’apporteur, le cru, l’échelle, la revendication, le cépage, la fraction ou l’état sanitaire : la plus précise qui correspond au lot est retenue.
- **Proposé à la création d’un lot** (marc validé, réception de moûts) : les étapes de sa colonne, dans l’ordre du tableau, avec les produits en stock et les quantités calculées sur le volume du lot, s’ajoutent en un clic dans **À réaliser** (sans date) ; la fiche du lot suit « étape n / m ».
- **Imprimer** en A4 paysage, couleurs comprises. L’exemple fourni (doses génériques) est **à vérifier** avec votre œnologue. Les anciens schémas par lot ont été convertis en variantes du plan.

## Tirage et prise de mousse

**Tirages** se partage en quatre sous-onglets :

- **⚗ Préparer** : calculateur de tirage dans les deux sens (volume de vin ou nombre de cols par format, du quart au nabuchodonosor), liqueur de tirage (fonte du sucre), correction du point de tirage, plan du levain (étapes, propagation jour par jour, recalibrage d’après le levain réellement disponible), suivi des alimentations, VRTP prévisionnel. Le point de tirage se choisit pour chaque cuvée ; le profil (levain, titre de liqueur, adjuvants) est **à vérifier**.
- **🍾 Tirer** : chantiers de tirage (interne ou prestataire, ligne de tirage, documents), **cuvées prévues** d’un même chantier avec leur qualité calculée depuis les vins de base (couleur, revendication, échelle, millésime, mentions comme Blanc de blancs ou Blanc de noirs), cuve de mixtion ou pompe doseuse (contrôles en cours de tirage), méthode ancestrale ; bilan par lot (cols par format, casse, VRTP limité à 1 % des volumes mis en œuvre).
- **📦 Fournitures** : bouteilles, obturateurs, capsules, bouchons, agrafes et adjuvants sont des intrants (aucun stock en double), décomptés au tirage d’après les cols et la casse, retours au fournisseur.
- **📄 Déclarations** : déclaration préalable (au moins 48 h avant, une ligne par cuvée) et déclaration de fin de tirage et de revendication (ventilations, VRTP distinct, CSV), figées une fois déposées ; ordre de tirage imprimé.

## DRM (douane) et registre d’enrichissement

**Registres › 📮 DRM (douane)** : la déclaration récapitulative des entrées et sorties de vins, **mensuelle (DRM) ou annuelle (DRA)** au choix, calculée d’après vos opérations — stocks de début et de fin par produit (vrac en cuve, bouteilles sur lattes, bouteilles finies), récolte, entrées de moûts, transferts entre produits au tirage et à l’assemblage, liqueurs, pertes (bourbes, lies, soutirages), sorties en vrac ou à la distillerie, échantillons.

- **Bouteilles finies** : les bouteilles dégorgées restent dans votre stock (droits suspendus) jusqu’à leur sortie, que vous saisissez à chaque DRM — ventes en France sous capsules (CRD), export et UE (DAE), dégustation, casse, retours — en équivalent 75 cl.
- **Produits** : pré-remplis selon la région (Champagne : vins tranquilles, vins mousseux, rebêches, lies et bourbes, Coteaux champenois, Rosé des Riceys) et **à vérifier** : le libellé doit être exactement celui de votre compte CIEL, avec le code INAO (à défaut, le libellé fiscal) et, si besoin, votre code CIVC. Chaque lot va au produit dont la règle lui convient (nature, fractions), ou à celui que vous choisissez.
- **Trois moyens** : le **fichier XML** à importer dans CIEL (format DTI+ de la douane, vérifié avec son schéma), le **même fichier avec vos codes CIVC** pour la plateforme de l’interprofession (à vérifier avec le CIVC), ou l’**impression** et le **CSV** pour reporter les chiffres. Pas de compte CRD.
- **Contrôles** avant le dépôt (n° d’accise, codes, stock négatif, écarts, continuité avec la DRM déposée précédente) ; **« ✓ Marquer comme déposée »** fige les chiffres et verrouille les saisies ; une opération modifiée ensuite est signalée.
- **Registre d’enrichissement** (Registres) : chaque enrichissement enregistré — lot, contenant, volume traité, TAP avant et TAV visé, méthode (saccharose ou MCR), produits et quantités.
- Œnotrack prépare la déclaration ; **vous la vérifiez et la validez dans CIEL**, et vous en restez responsable.

## Traçabilité à chaque étape et mode audit

- **Toutes les étapes** (onglet **Traçabilité**) : une seule recherche — n° de pesée (« pesée 12 ») ou de marc (« marc 3 »), code de lot, lot fini, cuve, apporteur, cru, lieu-dit, n° de DAE, n° de lot d’un produit, date — puis la chaîne complète, étape par étape : raisins (pesées), pressurage (marcs), moûts et vins, assemblages et vins de réserve, tirage, dégorgé, expéditions. Chaque carte peut devenir le centre de la chaîne ; la chaîne s’imprime.
- **Mode audit** : des types d’audit fournis — agriculture biologique, Demeter, douanes (contributions indirectes), hygiène (HACCP, plan de maîtrise sanitaire), appellation (ODG, contrôle AOC) — et les vôtres. Chaque type réunit les **pièces** attendues (registres, bilan matière, stocks, intrants et leurs fiches, SO₂ total, durée sur lattes, lots finis, plan de nettoyage, équipements, test de traçabilité…) et ses **points de contrôle**. Pendant la visite, tout se présente chapitre par chapitre sur la période choisie ; les réponses (conforme, observation, non-conformité, sans objet) et les notes sont gardées, le test de traçabilité est chronométré, le dossier s’imprime, puis l’audit se clôt. Le chapitre **« 🔗 Partage avec l’auditeur »** note ses demandes et lui communique, au fil de la visite, registres, rapports de traçabilité d’un lot et documents joints : par un dossier de votre Google Drive ou OneDrive partagé en lecture avec son adresse e-mail (chaque pièce y est une page chiffrée, qu’il ouvre dans son navigateur avec un code d’accès que vous lui donnez à part, par téléphone ou SMS), par des pages chiffrées à transmettre vous-même, ou par un **compte auditeur sur place** qui ne voit que les pièces communiquées, en lecture, jusqu’à la date choisie. Chaque pièce se retire ; à la clôture, Œnotrack propose de tout retirer. Tout reste noté dans l’audit.
- Les types fournis sont des **aide-mémoire, pas les référentiels officiels** : les réglages proposés (durée sur lattes, SO₂ maximum…) sont à vérifier avec votre organisme et votre cahier des charges.

## Connexion simplifiée et impression

- **Appareils par utilisateur** : chaque clé d’accès appartient à un seul compte (vérifié à chaque connexion). L’administrateur voit les appareils de chacun, les accepte, retire ou rétablit leur accès, choisit qui peut enregistrer ses propres appareils, et peut enregistrer l’appareil du poste pour un autre compte.
- **Clés d’accès** : sur un appareil accepté, connexion et déverrouillage par **empreinte, visage ou code PIN** — Windows Hello, Touch ID et Face ID (Mac, iPhone, iPad), déverrouillage Android ; sous Linux et ChromeOS : clé de sécurité, téléphone (QR code) ou code PIN du navigateur. Chacun active ses appareils depuis **Mon compte** ; un administrateur les accepte dans **Paramètres › Utilisateurs & droits** (réglable). Œnotrack ne garde que la clé publique ; le mot de passe reste toujours possible. Les clés d’accès demandent la version en ligne (https) ou l’application installée.
- **Impression** : « 🖨 Imprimer » ouvre la boîte d’impression de l’appareil (ordinateur, Android, iPhone, iPad) et n’imprime que le document ; « ⬇ PDF » enregistre le PDF en parallèle. Là où l’impression directe n’est pas possible, le PDF prend le relais (sur téléphone : Partager › Imprimer).

## Vignoble : région, appellations, types de vins, crus et parcelles

**Paramètres › 🍇 Vignoble** réunit tout ce qui décrit votre vignoble, en six étapes :

1. **Région** : cliquez **chacun de vos bassins** sur la **carte de France** (14 bassins : Champagne, Alsace, Bourgogne, Beaujolais, Bordeaux, Val de Loire, Vallée du Rhône, Languedoc-Roussillon, Provence, Sud-Ouest, Jura et Savoie, Corse, Charentes, Normandie) ou ajoutez un pays (Italie, Espagne, Portugal, Allemagne, Suisse, Autriche, États-Unis, Australie) : une exploitation peut produire dans **plusieurs vignobles**, tous égaux — le profil de pressurage d’un marc et l’enrichissement maximal d’un lot suivent l’origine de la vendange (appellation de la pesée ou de la parcelle), et un vignoble retiré emporte ses appellations encore inutilisées ;
2. **Appellations** produites, cochées dans le référentiel officiel — AOP, IGP, **dénominations rattachées** (Côtes du Rhône Villages + commune, Côtes de Provence Sainte-Victoire, Muscadet Sèvre et Maine + cru communal, Val de Loire + département…), **Vin de France** ; la recherche retrouve aussi les anciens noms (Corbières-Boutenac, Minervois-La Livinière…) ; dénominations, mentions et couleurs **lues dans les cahiers des charges en vigueur** (Bulletin officiel, fiches de l’INAO), chacune avec son texte et sa date d’homologation ; une appellation absente du référentiel se saisit à la main au même endroit (la liste n’est plus en double dans Paramètres › Listes) ;
3. **Types de vins** (tranquilles blancs, rosés, rouges, effervescents en méthode traditionnelle ou ancestrale, moelleux, liquoreux, vins doux naturels et vins de liqueur) : **déduits de vos appellations**, ou cochés à la main ; un type qu’aucune appellation de la région n’autorise est signalé **« hors appellation »**, jamais interdit ;
   Chaque appellation cochée ouvre sa fiche **📜 Cahier des charges** (447 appellations françaises relevées dans les textes en vigueur, 439 contrôlées ; la fiche signale un texte contrôlé ou une modification en cours) : cépages, rendements, richesse en sucre, titres alcoométriques, enrichissement, sucres, élevage, mise en marché, pratiques imposées ou interdites, avec le lien vers le texte et sa date ; un clic ajoute ses cépages à votre liste. Des **alertes non bloquantes** signalent un cépage hors cahier des charges (lot, parcelle), un enrichissement interdit, un TAV total dépassé ou un rendement en kg/ha au-delà du plafond ;
4. **Communes & crus** (en Champagne : villages de l’échelle des crus) : les communes de l’**aire géographique** de chaque appellation retenue, relevée dans son cahier des charges en vigueur, s’ajoutent d’office (un Corton-Charlemagne : Aloxe-Corton, Ladoix-Serrigny et Pernand-Vergelesses) ; les crus hors de vos appellations, jamais utilisés, sont masqués des listes de saisie (jamais supprimés), et les cépages du cahier des charges rejoignent votre liste. L’**échelle des crus** suit vos appellations, automatiquement (plus de préréglage à choisir) ; la hiérarchie de chaque appellation se règle à l’étape des appellations. À la **pesée**, l’appellation choisie ne propose que les crus et parcelles de son aire (case « Afficher aussi hors de l’aire ») ;
5. **Parcelles** : une parcelle peut être en **complantation** (plusieurs cépages, sans nombre de pieds à indiquer) ; sa pesée « Complantation (…) » répartit les kilos à parts égales entre ses cépages, signalé « proportions non connues » dans la composition des lots, les registres et la traçabilité ;
6. **Adaptations**, appliquées **aussitôt** : onglets Tirages, Cave et Dégorgement selon les effervescents ; opérations des rouges, rosés, effervescents et vins doux (éraflage, macérations, pigeage, délestage, écoulage, saignée, mutage, remuage…) ; tailles et rebêche au pressurage ; spécificités champenoises (pressoir AOC Champagne, échelle des crus) et déclarations de tirage (AIDAC, Innov OI). Chaque élément peut être forcé **« toujours affiché »** ou **« toujours masqué »**.

Rien n’est supprimé : un onglet ou une opération masqués reviennent dès qu’ils redeviennent utiles, les réglages faits à la main restent (un changement fait dans Paramètres › Modules ou dans le catalogue des opérations devient une exception), et les valeurs réglées d’un profil de pressoir sont reprises quand on y revient. L’identité de la société et **Pressoir › Réglages** montrent le résumé du vignoble, avec un lien. Seuil indicatif d’enrichissement maximal de la zone viticole : exemple non officiel, **à vérifier**.

## Vinification en rouge

**Pressoir › 🍷 Encuvage & écoulage** (affiché quand vous produisez des rouges ou des rosés) : l’**encuvage** prend les kilos des pesées et met la vendange en cuve avec un volume estimé par le rendement de chaque cépage (litres pour 100 kg, à vérifier, réglés dans Paramètres › 🧪 Calculs œnologiques) ; l’**écoulage** sépare le **vin de goutte** et le **pressurage des marcs** donne le **vin de presse**, deux lots distincts qui gardent la traçabilité des parcelles. L’écart entre l’estimation et les volumes mesurés est recalé par un jaugeage tracé (jamais compté comme perte) et le bilan donne le rendement réel.

## Vins doux : mutage et tries

- **Mutage** (vins doux naturels, vins de liqueur), depuis « ＋ Nouvelle opération » : l’alcool (alcool neutre, eau-de-vie de vin) est un **intrant tracé** — produit, lot fournisseur, titre — qui sort du stock ; son volume entre dans la cuve. Le formulaire calcule l’alcool à ajouter pour un TAV visé, ou le TAV obtenu pour un volume donné, ainsi que les sucres et le TAV total après mutage (contraction du mélange négligée, à vérifier). Les minimums des cahiers des charges des appellations du lot (TAV acquis, TAV total, sucres) donnent une alerte, jamais un refus.
- **Tries** (liquoreux, vendanges tardives) : la pesée reçoit un **n° de trie**, la richesse en sucre et l’état des raisins (pourriture noble, passerillé, surmûri). **Pressoir › 🍯 Tries** fait le bilan par parcelle et par trie, comparé à la richesse minimale du cahier des charges de l’appellation de la parcelle.

## Crémants et autres effervescents

Au **dégorgement**, Œnotrack lit dans les cahiers des charges des appellations du lot le temps minimal sur lies (9 mois pour les crémants, 12 en Champagne, 4 pour la méthode ancestrale de la Clairette de Die…) et le délai avant mise en marché (12 mois, ou 15 / 36 mois en Champagne) : une alerte signale un dégorgement trop précoce (jamais un refus) et la fiche du lot fini donne la date de mise en marché possible. La mention de dosage (brut nature, extra brut, brut…) est proposée d’après le dosage (à vérifier). Un crémant ne reçoit pas de mention « Grand Cru » ou « Premier Cru » ; son appellation est proposée parmi les mentions de la cuvée. Le pressoir « Crémant » applique le plafond de 100 L pour 150 kg ; les déclarations de tirage (AIDAC, Innov OI) restent réservées à la Champagne.

## Effervescents en cuve close

Type de vin **« cuve close »** dans le Vignoble. La **prise de mousse en cuve close** verse la liqueur de tirage et le levain dans une cuve résistant à la pression ; les **relevés** (pression, température, densité) et l’**arrêt** par le froid suivent la cuve. Dans **Mise en bouteille › Cuves closes**, « Mise isobarométrique… » ouvre une mise sous contre-pression (pression, température, dosage) qui crée un lot fini effervescent, compté en vins mousseux dans la DRM.

## Carte du cadastre

**Vignoble › Parcelles › 🗺 Carte du cadastre** : pour chaque commune de vos parcelles, Œnotrack télécharge à la demande, après confirmation, les données publiques du **cadastre** (Etalab) et des **aires des AOC viticoles** (INAO, diffusées par l’IGN). Seuls le code de la commune et son emprise sont envoyés ; ces données restent sur votre appareil, et une mise à jour est proposée au bout de six mois ou quand un cadastre plus récent est connu. Un clic sur une parcelle cadastrale (ou sa recherche par section et numéro) crée ou complète une parcelle de l’exploitation : contour, référence et surface. L’appellation déduite de l’aire est **proposée, à vérifier** : la délimitation officielle est celle de l’INAO, et la Champagne n’est pas couverte. Une **parcelle culturale** peut regrouper **plusieurs parcelles cadastrales** (sélection sur la carte, ou références « AB 12, AB 13 » saisies dans le formulaire de la parcelle : le cadastre de la commune du cru est proposé au téléchargement, puis les numéros retrouvés et ceux de l’aire AOC de l’appellation choisie sont proposés à valider ; contour réuni, surface additionnée). La carte s’affiche sur un fond neutre ; le fond IGN (plan, photographie aérienne) se choisit directement sur la carte (droit d’écriture sur les paramètres, confirmation avant le premier appel) ou dans **Paramètres › Carte & cadastre**. Le tracé est contrasté selon le fond (foncé sur le fond neutre et le plan, jaune cerné sur la photographie aérienne). Dans la liste des parcelles, **« 📍 Localiser »** centre la carte sur la parcelle et la met en évidence ; la **référence cadastrale** de la fiche et la carte disent la même chose (une référence saisie est reliée à l’enregistrement, une référence effacée est déliée après confirmation, une référence introuvable reste dans le texte). Sources : DGFiP / Etalab, INAO / IGN, © IGN — Licence Ouverte 2.0 ; carte MapLibre GL (BSD-3-Clause).

## Documents réglementaires expérimentaux

La **DRM / DRA** (XML CIEL et CIVC) et les **déclarations de tirage** (préalable AIDAC, fin de tirage Innov OI) restent **🧪 expérimentales** tant qu’un dépôt réel n’a pas été approuvé et inscrit dans une version d’Œnotrack. Elles sont désactivées par défaut ; un administrateur les active dans **Paramètres › 🧪 Documents expérimentaux**. Activées, elles affichent un bandeau « à vérifier avant tout envoi », un filigrane « EXPÉRIMENTAL » à l’impression et dans le PDF, et leurs fichiers portent « -EXPERIMENTAL » dans leur nom.

## Mise en bouteille (vins tranquilles et doux)

Onglet **Mise en bouteille** (affiché dès que vous produisez des vins tranquilles ou doux ; les Tirages, la Cave et le Dégorgement restent ceux des effervescents) :

- **🍷 Mettre** : une mise prend le vin dans une ou plusieurs cuves et crée aussitôt le **lot fini** — n° de lot, DDM, cols par format, casse, bouchage (liège naturel, colmaté, technique, synthétique, capsule à vis, verre, couronne), capsule de surbouchage CRD ou non, filtration et inertage à la mise, contrôles en ligne (niveau, volume, SO₂ libre, oxygène dissous, TPO, CO₂…), rappel des dernières analyses des cuves, fournitures décomptées ;
- **chantiers de mise** : une journée de mise en interne ou chez un prestataire (camion d’embouteillage, embouteilleur à façon), la ligne, le bilan (cols, équivalent bouteilles, pertes, casse) et les documents ;
- **📦 Fournitures** : bouteilles, bouchons, capsules, étiquettes — vos intrants, sans stock en double ;
- **🏷 Habillage & cartons** : habillage, réétiquetage et mise en carton des lots en bouteilles ;
- **DRM** : la mise fait passer le vin du vrac au conditionné dans le même produit.
- **conditionnements** : bag-in-box (3, 5 et 10 L), fûts ou kegs (20 et 30 L) et vos propres conditionnements (Mise en bouteille › ⚙ Réglages : masquer, ajouter avec la contenance) ; « ✓ Valider et lot suivant » rouvre le formulaire pour le lot suivant, réglages du chantier gardés ;
- **formats** propres à la mise (50 cL, clavelin, pot lyonnais, litre) en plus des formats du tirage ; registre **« Mises en bouteille »** (n° de lot, cuves, DDM, bouchage, matières sèches) dans Registres.

**Appellations** (Paramètres › Listes) : recherche dans le **référentiel officiel de 1 692 appellations** relevé sur les sources officielles (INAO et eAmbrosia pour la France et l’Union européenne, OFAG, TTB, Wine Australia) et ajout à votre liste. Chaque appellation reçoit sa **hiérarchie des crus** (Champagne, Bourgogne, Chablis, Beaujolais, Côtes du Rhône, Médoc, Saint-Émilion, Sauternes, Graves, Alsace, Loire, Languedoc, DOC / DOCG, DO / DOCa, pyramide allemande de 2021, DAC autrichiennes, Portugal, Suisse…), proposée d’après son nom et sa région puis confirmée ; chaque parcelle porte son appellation et son niveau, et la fiche d’un lot en montre la répartition. Hiérarchies et repères sont **à vérifier**.

## Prise en main : configuration et visite guidées

- **Configuration guidée** à la première ouverture (ou depuis **Paramètres › Affichage & application**) : une question par écran, en mode basique ou avancé, ou un parcours de questions-réponses avec votre IA (séries de questions adaptées, propositions à cocher) — entreprise, région et types de vins, revendications (HVE, VDC, BIO et son code d’agrément…), modules, identifiants DRM, opérateurs, campagne, verrouillage, base vide ou exemple. Un aperçu liste chaque changement ; rien n’est supprimé.
- **Visite guidée par chapitres** (« ❓ Visite guidée » dans l’en-tête) : « Prise en main » puis un chapitre par module affiché (Tirages en neuf étapes : calcul, levains, fonte de liqueur, chantiers et prestataire, cuvées prévues, mixtion ou pompe doseuse, lots tirés, fournitures, déclarations), le parcours « ★ L’essentiel » (10 étapes) ou « Tout voir » ; les étapes propres à un type de vin ou à un document activé n’apparaissent que si elles servent ; au téléphone, la visite ouvre le menu « ⋯ » quand il le faut.
- **Guides « 💬 Comment faire ? »** (en-tête et Paramètres › Affichage & application) : 43 guides pas à pas classés par thème (prise en main et vignoble, rouges et vins doux, cuve close et crémants, cahiers des charges, enrichissement, documents expérimentaux, vendange et pressoir, vinification, intrants et conformité, tirage et prise de mousse, cave, dégorgement et mise en bouteille, équipe et sécurité, données et réglages), avec une recherche dans votre langue ; chaque étape a « Ouvrir l’écran » et « Me montrer », qui la désigne à l’écran comme la visite. Lisibles sans IA ; avec un service d’IA réglé, l’assistant y répond aussi à une question posée en une phrase.
- **Recherche dans l’en-tête** (Ctrl+K) : un lot, une cuve, une pesée, un n° de lot fournisseur… ouvre directement sa fiche ; « Tout voir dans Traçabilité » pour la chaîne complète.
- **Au téléphone** : en-tête compact, tableaux du chai en cartes, fiches de saisie compactes ; une suppression peut être annulée pendant 10 secondes.
- **Onglet ouvert** (Paramètres › Modules) : un réglage pour le démarrage, un pour la connexion et un pour le déverrouillage — un onglet, le premier de la barre, ou la **dernière page visitée** (retenue sur l’appareil, pour chaque personne).

## Langues

Français, English, Español, Italiano, Deutsch, Português : la langue se choisit sur la page d’accueil, l’écran de connexion et dans **Paramètres**. À la première ouverture, Œnotrack propose celle du navigateur. La traduction de l’interface se fait par étapes : la page d’accueil, la connexion, les onglets, le **Pressoir**, la **Cuverie**, les **Opérations** (journal, déclassements, tous les formulaires), les fiches des contenants et des lots, les **Équipements**, la **Traçabilité** (toutes les étapes, mode audit), les registres, **Utilisateurs & droits** et les **Intrants** (stocks, produits et règles, catalogues, revendications et plafonds) sont traduits ; ce qui ne l’est pas encore reste en français. Ce que vous saisissez (noms des cuves, désignations, produits, libellés personnalisés) n’est jamais traduit.

## Vos données

- Tout ce que vous saisissez est enregistré et **chiffré sur votre appareil** (AES-256, coffre de l’appareil, mot de passe de l’appareil en option), jamais chez l’éditeur : pas de compte à créer, pas de publicité, pas de mesure d’audience, pas de cookie.
- Une sauvegarde complète tient dans un seul fichier ; toutes les sauvegardes, de toutes les versions, s’importent.
- **À plusieurs** : reliez Œnotrack à votre Google Drive, OneDrive ou Dropbox, ou au dossier réseau de l’entreprise (serveur interne, NAS) ; il lit et écrit ses fichiers dans le dossier que vous choisissez, directement depuis votre navigateur. Vous pouvez retirer cet accès à tout moment. Google n’accorde cet accès que pour une heure : quand il a expiré, votre premier clic dans Œnotrack le renouvelle (la fenêtre de Google se referme seule si vous êtes connecté à Google, au plus une fois par heure, jamais pendant une saisie) ; sinon un bandeau le signale sur tous les écrans (avec la date des données) et « Se reconnecter » rétablit l’échange ; à l’ouverture, la reconnexion est proposée avant toute saisie. Un administrateur peut remplacer le contenu du dossier par les données de son appareil (en tapant le nom du dossier) : une copie de l’ancien contenu est gardée dans le dossier, et les autres appareils choisissent de reprendre ces données ou de les réunir avec les leurs.
- **Place sur l’appareil** (**Paramètres › Sauvegarde & Drive › Documents joints**) : avec un dossier relié, la copie locale des documents déjà envoyés peut être libérée — ils restent listés (« ☁ en ligne ») et se téléchargent à l’ouverture. Quand la place manque, Œnotrack le fait de lui-même (versions archivées d’abord) ; les FDS en vigueur et les documents épinglés « Garder ici » restent toujours sur l’appareil. Un document qui ne s’enregistre pas dit sa vraie cause (place, rangement du navigateur, fichier illisible, coffre fermé).
- **Chiffrement** (facultatif, **Paramètres › Sauvegarde & Drive**) : un mot de passe commun à l’équipe chiffre les sauvegardes, le fichier du Drive, ses copies et documents (AES-256). Le mot de passe et la clé restent sur chaque appareil : un mot de passe perdu rend les fichiers chiffrés illisibles. Quand le mot de passe change, les documents déjà dans le dossier relié sont rechiffrés aussitôt avec le nouveau. À l’activation, les copies en clair déjà dans le dossier relié sont chiffrées puis mises à la corbeille du service (Google Drive, OneDrive, Dropbox).
- Quand les données ne sont que dans ce navigateur, un **rappel de sauvegarde** propose « ⬇ Sauvegarder maintenant » si aucune sauvegarde n’est récente.
- Les clés des assistants IA restent sur votre appareil ; elles ne vont ni dans la base, ni dans les sauvegardes, ni sur le Drive. Chaque envoi à l’IA est noté dans un journal gardé sur l’appareil (jamais son contenu) ; l’administrateur peut réserver les usages qui envoient des données de l’exploitation à un modèle installé sur l’ordinateur.

Détails : [politique de confidentialité](https://oenotrack.pages.dev/confidentialite.html).

## Essayer

Ouvrez **[oenotrack.pages.dev](https://oenotrack.pages.dev)** : au premier lancement, un jeu de données d’exemple — une maison fictive à deux vignobles, Champagne et Val de Loire, des vendanges aux flacons expédiés — permet de tout essayer. Œnotrack s’installe comme une application sur **Windows, macOS, iPhone et iPad, Android et Linux** — gratuitement, sans magasin d’applications — et fonctionne aussi sans connexion. La page de présentation reconnaît votre appareil et montre les gestes à faire.

## Mettre Œnotrack en ligne

Le paquet `oenotrack-web` (fabriqué par `tools/paquet-web.py`) contient Œnotrack prêt à être mis en ligne :

| Fichier | Rôle |
|---|---|
| `index.html` | l’application, avec sa page d’accueil |
| `config.json` | les identifiants publics de Google, Microsoft et Dropbox, et les mentions du site (étapes 3 et 6) |
| `confidentialite.html`, `mentions-legales.html`, `cgu.html`, `licence.html` | les informations légales en pages fixes, lisibles sans JavaScript (écrans de connexion, moteurs de recherche) |
| `manifest.webmanifest`, `sw.js`, icônes | pour installer Œnotrack comme une application |
| `code-source.zip`, `LICENCE.txt` | le code source de cette version et sa licence |
| `vendor/` | les bibliothèques (React, SheetJS, pdf-lib, PDF.js, Tesseract) et les polices, embarquées et vérifiées : le site ne contacte aucun CDN (depuis 0.38.0-alpha.1) ; leurs licences dans `vendor/LICENCES/` |

**Mise à jour** : remplacez `index.html`, `sw.js`, les pages `.html` et le dossier `vendor/` (ajoutez les fichiers nouveaux) et gardez votre `config.json`.

**Sécurité** : `index.html` porte une politique de sécurité du contenu (CSP) stricte : seuls les scripts de la page et du site s’exécutent, et les connexions sont limitées aux services d’Œnotrack (Google Drive, OneDrive, Dropbox, services d’IA proposés, `localhost`). Pour un service d’IA « compatible OpenAI » hébergé ailleurs, ajoutez son adresse dans `config.json` (`"securite": { "connexions": ["https://ia.exemple.fr"] }`) **avant** de fabriquer le paquet.

### 1. Mettre en ligne (gratuit, environ 5 minutes)

- **Netlify** : créez un compte sur [netlify.com](https://www.netlify.com), ouvrez [app.netlify.com/drop](https://app.netlify.com/drop) et glissez-y le dossier `oenotrack-web` décompressé. Renommez ensuite l’adresse proposée (*Site configuration › Change site name*).
- **GitHub Pages** : mettez les fichiers du paquet à la racine d’un dépôt, puis *Settings › Pages › Deploy from a branch*.
- **Hébergeur classique** (OVHcloud, o2switch, Scaleway…) : envoyez tous les fichiers dans le dossier du site (souvent `www`) par le gestionnaire de fichiers ou un logiciel FTP. L’adresse doit être en **https**.

### 2. Ouvrir Œnotrack en ligne

Ouvrez votre adresse, puis **Paramètres › Sauvegarde & Drive › Stockage sur votre Drive**. Les identifiants des services ne se saisissent plus dans l’application : déposez votre `config.json` à côté d’`index.html` (voir ci-dessous).

### 3. Déclarer Œnotrack chez votre Drive (une fois, environ 10 minutes par service)

- **Google Drive** : [console.cloud.google.com](https://console.cloud.google.com) — projet, API Google Drive, écran de consentement, utilisateurs test, ID client OAuth « Application Web » avec votre adresse en origine autorisée.
- **OneDrive** : [portal.azure.com](https://portal.azure.com) › Inscriptions d’applications — application monopage, adresse de retour, autorisation `Files.ReadWrite.All`.
- **Dropbox** : [dropbox.com/developers/apps](https://www.dropbox.com/developers/apps) — Scoped access, Full Dropbox, Redirect URI, PKCE autorisé.

Collez chaque identifiant dans Œnotrack, puis **Télécharger config.json** : remplacez le `config.json` du dossier et remettez-le en ligne pour que tous les appareils l’aient.

### 4. Choisir le dossier du Drive

**Se connecter**, puis choisir (ou créer) le dossier : Œnotrack y enregistre `oenotrack-base.json`, `documents/` et `historique/`. Partagez ce dossier en modification avec vos collaborateurs : chacun se connecte avec son compte et choisit le même dossier.

Autres Drive (iCloud Drive, kDrive, pCloud…) : **Dossier de l’ordinateur** (Chrome ou Edge sur ordinateur), avec le dossier que l’application du Drive crée sur l’ordinateur.

### 5. Installer l’application (sans magasin d’applications)

La page de présentation, Paramètres › Affichage & application et l’icône 📲 en bas à droite (tant qu’Œnotrack n’est pas installé) reconnaissent le système et montrent les gestes :

- **Windows** (Edge, Chrome) : icône d’installation à droite de la barre d’adresse, ou menu › *Installer Œnotrack…* ; l’application rejoint le menu Démarrer.
- **macOS** : Safari (Sonoma ou plus récent) › Fichier › *Ajouter au Dock* ; ou Chrome, Edge comme sous Windows.
- **iPhone / iPad** : Safari (ou Chrome, Edge, Firefox) › bouton Partager › *Sur l’écran d’accueil*.
- **Android** : Chrome, menu ⋮ › *Installer l’application* ; Samsung Internet › *Ajouter la page à* › *Écran d’accueil* ; Edge › *Ajouter au téléphone*.
- **Linux** (Chrome, Chromium, Edge) : icône d’installation à droite de la barre d’adresse ; l’application rejoint le menu des applications.

### 6. Mentions légales (obligatoires pour un site en ligne)

Les coordonnées du site se mettent dans `config.json`, rubrique `mentions` :

```json
{
  "google": { "clientId": "" },
  "mentions": {
    "editeur": { "statut": "particulier", "nom": "…", "email": "…" },
    "hebergeur": { "id": "ovh" },
    "site": "https://…",
    "depot": "https://github.com/…"
  }
}
```

- `statut` : `particulier`, `pro` ou `association` ; un professionnel ajoute `adresse`, `tel` et `immatriculation`.
- Hébergeurs connus : `ovh`, `o2switch`, `scaleway`, `netlify`, `github`, `cloudflare` ; sinon `nom`, `adresse`, `tel`.
- Gardez les identifiants Drive déjà présents dans le même fichier. Après un changement de la rubrique `mentions`, refaites le paquet pour mettre à jour les pages fixes.

### 7. Connexion Google, Microsoft et Dropbox pour tous (site officiel : oenotrack.pages.dev)

- Les identifiants du site officiel sont dans le `config.json` de la racine et repris par `tools/paquet-web.py` (`CONFIG_VIDE=1` : paquet sans identifiants, pour un autre hébergement). Ils désignent l’application, pas une personne : **communs à tous les utilisateurs**, qui se connectent chacun à leur propre compte et n’autorisent que l’accès à leurs fichiers. Ce ne sont pas des secrets (jamais de « client secret » ni d’« App secret »).
- Ils ne fonctionnent qu’à l’adresse déclarée (`https://oenotrack.pages.dev`) : un autre hébergement déclare la sienne ou crée ses propres identifiants, à mettre dans son `config.json`.
- **Connexion Google permanente (0.95)** : le site officiel a un petit relais (`functions/api/google-jeton.js`, Cloudflare Pages Functions) qui garde le **secret client** de Google — dans les variables chiffrées du projet Cloudflare (`GOOGLE_CLIENT_SECRET`), jamais dans le dépôt — et renouvelle l’accès sans fenêtre ni clic. Il ne garde rien et ne voit aucune donnée : les fichiers vont directement du navigateur au Drive. À déclarer chez Google : URI de redirection `https://oenotrack.pages.dev/` et `https://oenotrack.pages.dev/index.html`, application « En production ». Sans relais (autre hébergement, `CONFIG_VIDE=1`) ou sans secret, la connexion Google dure une heure et se renouvelle au premier clic.
- Page d’accueil déclarée : `https://oenotrack.pages.dev/` ; politique de confidentialité : `https://oenotrack.pages.dev/confidentialite.html` ; conditions d’utilisation : `https://oenotrack.pages.dev/cgu.html`.
- **Google** : l’accès au Drive est une autorisation « restreinte » ; au-delà des utilisateurs de test, la vérification de l’application est nécessaire (justification, vidéo de démonstration). **Dropbox** : 500 utilisateurs en mode développement, puis demande de production. **Microsoft** (Entra ID) : multi-annuaire et comptes personnels.

## Développement

Œnotrack est une application d’une seule page, en React, sans serveur : les fichiers de `src/` sont concaténés dans l’ordre de leur nom puis compilés par esbuild en un fichier HTML autonome.

```bash
npm ci --ignore-scripts && node tools/lier-outils.cjs   # outils de construction et de test, versions figées (package.json) ; une fois
node tools/verifier-moteur.cjs # le moteur ne dépend d’aucune fonction de l’interface
node build.mjs                 # src/*.js(x) + src/head.html → dist/cuverie.html (compacté ; --dev : lisible, --source : code source joint, --sortie=chemin)
node test/engine.test.js       # tests du moteur (dont la compatibilité des bases de toutes les versions)
node test/t45.mjs              # un test d’interface (Playwright)
node tools/suite-interface.cjs # tous les tests d’interface, quatre à la fois (npx playwright install chromium une fois)
python3 tools/paquet-web.py    # dist/web/oenotrack-web/ : site prêt à mettre en ligne (+ zip)
node tools/textes-a-traduire.cjs [fichiers]   # textes de l’interface pas encore traduits
```

| Dossier | Contenu |
|---|---|
| `src/1x-*.js`, `src/2x-*.js`, `src/3x-*.js` | le moteur (sans interface) : listes, crus, vin, pressoir, rejeu des opérations, traçabilité, stockage, synchronisation, droits, jeu d’exemple |
| `src/4x-*.jsx` à `src/9x-*.jsx` | l’interface : composants, formulaires, onglets, paramètres, application |
| `src/head.html` | styles et en-tête de la page |
| `test/` | tests du moteur et de l’interface ; `test/moteurs-geles/` : moteurs des versions précédentes, gelés (un fichier par contenu différent), pour vérifier que chaque version ouvre et synchronise les bases des autres — `test/anciennes/` en est reconstruit à la demande (`node tools/moteurs-geles.cjs restaurer`) |
| `tools/` | paquet du site, pages fixes, icônes, données de test, textes à traduire |

La construction et les tests cherchent leurs outils dans `/opt/npm-tools/node_modules` : `node tools/lier-outils.cjs` y pose un lien vers ceux que `npm ci` a installés dans le dépôt (aux versions de `package.json`). Sur GitHub, les contrôles du moteur et la construction se lancent seuls à chaque demande de fusion (`.github/workflows/tests.yml`) ; les captures et fichiers produits par les tests vont dans `$OENOTRACK_TESTS` (par défaut `/tmp/oenotrack-tests`).

Les fichiers de la DRM peuvent être vérifiés avec le schéma XML de la douane (schéma DTI+ des entrepositaires agréés viticoles ; il n’est pas fourni ici) : indiquez son chemin dans `OENOTRACK_XSD_DTI` et les tests (`test/engine.test.js`, `test/t65.mjs`) le passent à `xmllint`.

Règles du projet :

- **Compatibilité** : toute base, de toute version, s’ouvre dans toutes les autres sans rien perdre (champs inconnus gardés, une base d’essai par version, moteur précédent gelé et testé).
- **Langues** : toute modification de l’interface est traduite dans les six langues (tables `src/17c-…` à `src/17p-…`, une ligne par texte : français, anglais, espagnol, italien, allemand, portugais ; `tools/textes-a-traduire.cjs` liste ce qui manque).
- **Confidentialité** : aucune donnée n’est envoyée à l’éditeur ; les clés d’API restent sur l’appareil.

Signalez un problème ou proposez une amélioration dans les [Issues](https://github.com/r0waiu/Oenotrack/issues).

## Numérotation des versions

`X.Y.Z-étiquette.N` : **X** majeure (refonte profonde, rupture de compatibilité — jamais pour un changement graphique ou une nouvelle fonctionnalité), **Y** mineure (nouvelle fonctionnalité rétrocompatible, amélioration notable, refonte graphique), **Z** correctif (correction, performance, sécurité, retouche de texte). Étiquettes : `-alpha.N` (développement), `-beta.N` (test par les utilisateurs), `-rc.N` (candidate) ; aucune pour une version finale. Le détail de chaque version est dans [CHANGELOG.md](CHANGELOG.md) et dans l’application (*Nouveautés*).

## Licence

Œnotrack est protégé par le droit d’auteur : **tous droits réservés** ([LICENCE.txt](LICENCE.txt), qui fait foi ; traduction anglaise dans [LICENSE](LICENSE)).

- **Gratuit pour tous** : chacun peut télécharger, installer et utiliser Œnotrack, pour tout usage personnel ou professionnel, y compris commercial (exploitation, maison, coopérative, prestataire…), et lire son code source.
- **Pas de réutilisation** : le code, les textes, les traductions et les données de référence ne peuvent être ni réutilisés dans un autre projet, ni modifiés, ni redistribués, ni hébergés pour d’autres sans l’accord écrit de l’auteur. Le nom « Œnotrack », son logo et les icônes ([`branding/logo/`](branding/logo/), [`branding/icones/`](branding/icones/)) sont réservés.
- **Participer** : signalements, idées et modifications sont les bienvenus ; une modification n’est intégrée qu’après l’acceptation de l’accord de cession de droits du contributeur ([CLA.md](CLA.md)). Marche à suivre : [CONTRIBUTING.md](CONTRIBUTING.md).
- **Versions antérieures** : les versions publiées jusqu’à 0.81.0-alpha.1 incluse l’ont été sous licence GNU AGPL v3 ou ultérieure ; les copies déjà obtenues de ces versions restent régies par cette licence.

Les composants d’autres auteurs restent sous leur propre licence (liste dans l’application : *Informations légales › Code source & licence*).

## In English

**Œnotrack** is free-of-charge cellar traceability software for winegrowers, running entirely in the browser (computer, tablet, phone; installable like an app on Windows, macOS, iPhone and iPad, Android and Linux, without an app store; works offline). Data stays on your device, encrypted at rest; optional sharing goes through your own Google Drive, OneDrive or Dropbox folder, or the company network folder.

It covers the **press house** (weighing register with the cru scale and weighing slips showing each supplier’s campaign total, press logbook filled as you go with a pressing slip per press load, AOC Champagne pressing rules: 102 litres of settled must per 160 kg, minimum *rebêches* rate, at most 6 press cycles per 24 hours per press…), the **tank room** (tanks and barrels with calibration tables, lots and their composition), **cellar operations**, **traceability and registers** (CSV/Excel), **additives and analyses** (technical and safety data sheets read when added, or photographed from a phone; laboratory analysis reports imported from PDF, scans, photos or spreadsheets), **traceability files** handed to the buyer of a must or wine and read back at reception (you choose what you share; a SHA-256 fingerprint shows any change), **protected imports** (every imported file is checked: disguised programs and web pages refused, PDFs disarmed, macros refused, backups cleaned, security log and restore points), **hygiene following the HACCP method** (cleaning and disinfection plan, tasks and alerts such as a tank emptied without rinsing or a switch from conventional to organic without cleaning), an **equipment** tab (fleet records, maintenance plan, breakdowns, periodic checks of weighbridges, scales and instruments), **traceability at any stage** (one search, then the full chain from grapes to disgorged bottles and shipments), an **audit mode** (organic, Demeter, customs, HACCP, appellation or your own audit types, presented chapter by chapter with checkpoints, a timed traceability test and a printable file), **direct printing** with a PDF alongside, **multi-user rights** with sign-in by fingerprint, face or PIN (passkeys) on accepted devices, and day-to-day cellar tools: customisable tank and lot sheets, grouped entry over several tanks (sulphiting, yeast, readings…), fermentation curves with slow / stuck fermentation alerts, molecular SO₂ and enrichment calculators, QR labels that open a tank’s sheet from a phone camera, optional encryption of backups and of the shared Drive file with a team password, and additive tracking with preinstalled supplier catalogues (906 oenological products, facts only, to be checked against the technical data sheet), supplier-first entry, cumulative doses inherited through blends, an estimated total SO₂ and example limits per designation (to be checked), any exceedance requiring a recorded reason, and a **winemaking plan** (the cellar’s work instruction by grape variety, claim and fraction, imported from a spreadsheet, edited cell by cell, with variants by supplier, cru or grape health; its steps are suggested when a lot is created), **tirage and second fermentation** (tirage calculator, yeast starters and liqueurs, tirage runs with several planned cuvées, mixtion tank or dosing pump, supplies, VRTP, advance and end-of-tirage declarations), disgorging, dressing and packing with your own lot coding rules, a **regulatory register of additives** (EU, AOC Champagne, organic, Demeter, Biodyvin, Nature & Progrès, Vin Méthode Nature, S.A.I.N.S.) with lot compliance, the French **customs return (DRM)**, monthly or annual, calculated from your operations with finished bottles leaving the cellar entered each month, exported as the customs XML file for CIEL (DTI+ format, checked against the customs schema), the same file with CIVC product codes, a printout or a CSV, and an **enrichment register**. A **wine-region profile** (13 French regions, 8 countries), an official register of **1,692 appellations** (France, EU, Switzerland, United States, Australia) with the cru hierarchy of each, and the **wine types** produced (red, rosé, white, sparkling, sweet and fortified wines; types no appellation allows are flagged) adapt the tabs, operations, stages, grape varieties, appellations, fractions, press rules and indicative thresholds, each change listed in a preview with tick boxes and your own settings never overwritten; Champagne-specific rules can be switched off for other wine regions (no cap, or *crémant*: 100 litres per 150 kg).

The screens are grouped into **five areas** — Harvest, Winemaking, Bottles, Quality & stocks, Traceability & registers — on a single line, with Settings (⚙) and “How do I?” in the header and “＋ Operation” available from every screen; on phones and tablets held upright, a bar at the bottom of the screen (Tanks, ＋ Operation, To do, Search, Menu) and tables shown as cards.

The interface is available in French, English, Spanish, Italian, German and Portuguese (translated in stages: welcome page, sign-in, tabs, press house, tank room, operations and their forms, equipment, traceability and audit mode, registers, users & rights, additives — stock, products, catalogues and limits — so far). A guided setup and a guided tour by chapter help you get started. Try it at **[oenotrack.pages.dev](https://oenotrack.pages.dev)**. Licence: all rights reserved — free to download and use for anyone (including commercial use), source code readable, but no reuse, modification or redistribution of the code without the author’s written consent; contributions are welcome under a contributor rights assignment agreement ([CLA.md](CLA.md)). Versions up to 0.81.0-alpha.1 were released under AGPL-3.0-or-later.
