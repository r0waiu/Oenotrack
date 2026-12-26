# Nouveautés d’Œnotrack

Toutes les versions publiées, de la plus récente à la plus ancienne (numérotation `X.Y.Z-étiquette.N` : voir le [README](README.md#numérotation-des-versions)). Le même journal est dans l’application : *Nouveautés*, en bas de l’écran.

## 0.204.0-alpha.1 — 26/12/2026

- Enrichissement : le volume du sucre ou du moût concentré rectifié s’ajoute désormais à la cuve, au stock, au bilan et à la DRM (ligne à vérifier auprès de la douane). Vos enrichissements déjà enregistrés ne changent pas : un bouton permet d’ajouter leur volume.
- Plusieurs enrichissements d’un même vin s’additionnent : une alerte paraît quand leur total dépasse la limite de votre zone. Du sucre ajouté à un moût par une opération de la maison entre aussi au registre d’enrichissement.
- Quand une opération d’avant est corrigée, l’enrichissement ou le mutage qui suit signale que ses valeurs (volume, TAV, titre de la liqueur) sont à recalculer. Rien n’est réécrit sans vous : ouvrez l’opération puis validez-la.
- Dégorgement : le volume de liqueur tient compte du vin dilué par la liqueur elle-même. Mutage : le resserrement de l’eau et de l’alcool est annoncé. Une analyse prise dans une autre cuve du lot est toujours signalée.
- Petits volumes en litres : une barrique, une bonbonne ou une dose en grammes ne sont plus arrondies à zéro.
- Chaque vin a sa catégorie : vin muté, pétillant, mousseux de cuve close, vin gazéifié, édulcoré, désalcoolisé, élevé sous voile. Œnotrack la lit dans vos opérations et la montre sur la fiche du lot ; le plafond de SO₂, le titre de mouvement et la DRM la suivent. Pour un vin reçu, elle se choisit dans la réception. Classements en DRM à vérifier dans votre compte.
- Vins mutés et liquoreux : deux nouveaux stades, « Vin muté » et « Sous voile ». Le mutage et l’arrêt de fermentation font sortir le lot des fermentations : plus de relevé réclamé à tort. Un liquoreux garde son plafond de SO₂ après la mise en flacons.
- Cuve close : quand une partie seulement d’un lot y part, cette partie reçoit son propre n° de lot (vous pouvez le changer ou refuser). Le reste du lot demeure un vin tranquille.
- Pétillant et méthode ancestrale vendus sur leurs lies : « Sans dégorgement… » (Cave et Dégorgement) en fait un lot fini à habiller, sans remuage ni dégorgement. Le pétillant se choisit au tirage.
- Nouvelles opérations, masquées au départ : édulcoration et gazéification. Désalcoolisation, concentration et réduction de l’acidité volatile demandent la valeur obtenue et la reportent sur le lot. Des alertes préviennent, sans jamais bloquer : fût sous voile ouillé, durée sous voile trop courte à la mise, édulcoration trop forte.
- Rosé de pressurage : des raisins noirs pressés directement sont proposés en « Rosé » quand votre Vignoble produit des rosés. Un blanc de noirs se choisit à la main ; en Champagne, rien ne change.
- Vin orange, mutage sur grains : une case dans Vignoble › Types de vins affiche la page « Encuvage & écoulage » et ses opérations. Elle s’affiche toute seule pour un vin doux rouge (Banyuls, Maury…).
- Alertes plus justes : un volume impossible pour les kilos récoltés, un moût mis en flacons, un vin rouge mis sans fin de fermentation malolactique et le vin d’un client mélangé au vôtre sont signalés, sans jamais bloquer. Plusieurs alertes qui sonnaient à tort ont disparu.
- Calculs mieux expliqués : le SO₂ moléculaire dit quand le TAV est supposé et donne aussi la valeur des tables usuelles. Une année sans taux de rebêches renseigné est signalée dans le bilan du pressoir.
- DRM : les flacons expédiés en cartons sont maintenant proposés d’office. Pour chaque expédition, vous choisissez : droits acquittés, droits suspendus, ou déjà comptée dans vos saisies. Tant que rien n’est choisi, le rappel reste, aussi les mois suivants. Une DRM déposée n’est jamais modifiée. Rubriques à vérifier avec votre service des douanes.
- DRM plus claire : l’alcool du mutage, les pertes à la mise en flacons et la vendange rouge ramenée à son volume réel sont nommés. La DRM et les déclarations de stock disent aussi comment les flacons sur lattes sont comptés, et que les liqueurs en stock ne le sont pas.
- Registre des sous-produits complet : une ligne de marcs par pressurage, les rebêches envoyées en distillerie, les bourbes et les lies comptées en pertes. Ce qui manque est marqué « à compléter ».
- Registres plus justes : pesées refusées ou annulées hors du total, volumes additionnés au dixième de litre, kilos pesés sans parcelle, n° de contrat d’achat, VCI, un seul n° de titre par sortie. Les raisins reçus et jamais pressés sont signalés.
- Campagne figée : la photo d’ouverture montre le stock de la veille du premier jour, comme le bilan matière et la DRM. Une campagne déjà figée ne change pas : une phrase le dit.

## 0.203.0-alpha.1 — 26/12/2026

- Lecture des fiches techniques : « non autorisé en bio », « interdit », « sauf » ne sont plus lus comme un oui. Une autorisation (bio, Demeter, contact alimentaire) n’est plus jamais cochée d’avance. Une dose maximale lue par l’IA seule non plus. La fiche garde la mention « lu par l’IA, à vérifier » jusqu’à votre vérification.
- Mutage : le TAV du vin est demandé, ou repris de la dernière analyse avec sa date. Tirage : l’alcool gagné est mieux calculé (24 g/L donnent 1,50 % vol, et non 1,43), et les densités de la mixtion se saisissent en 0,9918 ou en 991,8.
- Rappels plus justes : un fût sous voile n’est plus réclamé à l’ouillage, et une méthode ancestrale est contrôlée au dégorgement avec sa propre durée, pas celle de la seconde fermentation.
- Déclaration de récolte : les moûts vendus ne sont plus comptés deux fois dans la récolte totale. Registre des cuvées de mousseux : les vins de la cuvée sont ramenés au volume réellement tiré.
- Encuvage : la couleur du vin est proposée d’après les cépages et se change. Un vin orange reste un blanc, avec le bon plafond de SO₂. Une saignée donne un lot rosé, avec son propre n°.
- Synchronisation : quand deux appareils envoient en même temps leurs saisies (Google Drive, dossier partagé), plus aucune n’est perdue. Chaque envoi est contrôlé, et les deux versions sont réunies.
- Synchronisation : les suppressions sont retenues trois ans, les réglages changés sur deux appareils (DRM, pressoir, déclarations…) sont réunis un par un, et une horloge fausse est signalée.
- Synchronisation arrêtée : un bandeau le dit sur tous les écrans, avec la cause (espace plein, réseau, erreur) et « Réessayer ». Après trois jours, le rappel de sauvegarde revient.
- Sauvegarde & Drive : « Revenir à une copie du dossier… » reprend une copie quotidienne gardée dans votre dossier. Les copies trop anciennes sont retirées pour ne pas remplir votre espace.
- Relier un dossier : un appareil déjà réglé (société, sites, listes, comptes…) n’est plus remplacé sans question. Vous choisissez : reprendre les données du dossier, ou réunir les deux.
- Une saisie validée est gardée même si le navigateur s’arrête d’un coup (téléphone qui ferme l’application, batterie vide, coupure de courant) : elle est écrite aussitôt sur le disque de l’appareil. Avant, les dernières saisies pouvaient disparaître.
- Quand plusieurs appareils pèsent, chacun a sa lettre et sa suite de numéros : A-12, B-12, même sans réseau (Vendanges › ⚙ Réglages). Avec un seul appareil, rien ne change. Corriger une pesée ne change plus jamais son numéro.
- La sauvegarde complète fonctionne aussi avec beaucoup de documents joints. À l’import, Œnotrack dit si le fichier a été abîmé, avant de remplacer quoi que ce soit.
- Après une sauvegarde, Œnotrack vous demande si le fichier est bien enregistré, et rappelle quand il n’est pas chiffré. Si des données abîmées sont réparées à l’ouverture, un bandeau le dit.
- Réseau faible ou site en panne : Œnotrack s’ouvre tout de suite, depuis la copie gardée sur l’appareil. Cette copie n’est remplacée que par une vraie version d’Œnotrack, contrôlée avant d’être gardée. La nouvelle version se prépare derrière et s’installe au démarrage, jamais pendant que vous travaillez.
- Première visite et nouvelles versions : la page n’est plus téléchargée deux fois.
- Étiquettes QR : l’adresse écrite dans les QR codes est montrée sous la planche, avec un avertissement si ce n’est pas celle du site ouvert. Changée depuis un autre appareil, elle attend votre accord (celui d’un administrateur quand les identifiants sont activés), et le journal des accès garde l’ancienne et la nouvelle.
- Pages chiffrées remises à un auditeur ou à un partenaire : préparées depuis le site officiel, elles gardent maintenant la règle qui leur interdit tout échange avec Internet une fois ouvertes.
- Confidentialité : le programme de connexion de Google n’est chargé que lorsque vous vous connectez, l’aide de la dictée dit où part le son, et chaque texte légal porte la date de sa dernière modification.
- Listes de choix : une liste vide affiche « Choisir… » et non plus une cuve que vous n’avez pas choisie. Avec une seule cuve vide, elle est choisie d’office : l’encuvage s’enregistre du premier coup.
- DRM et titres de mouvement : rouvrir une DRM déposée demande un motif et garde la version déposée. Un titre déposé qui ne correspond plus à la saisie corrigée est signalé.
- Rappel d’un lot et contrôle bio : les liqueurs et levains encore en stock sont dans « ce qui reste » ; le dossier bio contient le bilan des entrées, des sorties et du stock.
- Aide : la recherche des guides comprend les mots de tous les jours et les petites fautes. Quatre guides de plus, dont « Restaurer une sauvegarde » et « Mot de passe oublié ». Au téléphone, la visite ne cache plus ce qu’elle montre.
- Réglages : « Basique » et « Avancé » donnent le même résultat. Un champ indispensable ne peut plus être masqué, et « Ma journée » dit quand des rappels sont coupés.
- Google Drive : l’accès réduit et l’accès étendu sont expliqués là où on relie le dossier et dans Sauvegarde & Drive — pourquoi l’accès est réduit au départ, quand l’étendre, et comment passer les écrans de Google, dont l’avertissement « Google n’a pas validé cette appli ». Un guide « Relier Google Drive : accès réduit ou étendu » reprend le tout.
- Connexion à Google Drive : se déconnecter sur un appareil ne déconnecte plus les autres, et un refus passager (wifi d’un hôtel, filtre du réseau) ne fait plus perdre la connexion permanente. Fermer l’application n’a jamais déconnecté : c’est maintenant écrit.

## 0.202.0-alpha.1 — 26/12/2026

- Fiches à imprimer : le fond des cases et le bandeau sous le nom ont chacun leur couleur. Dans « 🎨 Couleurs des produits », deux lignes remplacent « Couleur selon » et « Étendue de la couleur » : « Fond des cases selon » et « Bandeau sous le nom selon » — par exemple le fond selon la nature du produit et le bandeau selon le danger.
- Chaque critère a sa légende imprimée (pastille claire pour le fond, vive pour le bandeau) et ses couleurs à régler, toujours communes à toutes les impressions et à toute l’équipe. Cela vaut pour les listes de produits, les étiquettes, les fiches de sécurité, le plan de nettoyage et le plan de maintenance.
- Vos réglages d’avant s’impriment comme avant : un fond clair reste un fond, un bandeau reste un bandeau. Dans le fichier Excel d’une liste, la couleur du bandeau est portée par la colonne du nom.
- Paramètres › Structure & affichage : « Afficher ou cacher » est rangé par module. Une carte par module (Pressoir, Analyses, Cave…) avec un seul interrupteur ; dépliée, elle montre ses pages, ses opérations et ses registres, chacun avec le sien. Les 113 lignes à trois boutons disparaissent.
- Chaque ligne cachée dit pourquoi : le niveau Essentiel, votre activité, vos vins, vous, ou son module. « ↺ » remet une ligne au choix automatique ; « ↺ Tout remettre en automatique » les remet toutes. La recherche et le filtre « Ce qui est caché » déplient les modules concernés.
- L’écran dit ce que cache chaque interrupteur et pour qui : un module caché disparaît des menus de toute l’équipe, une page est un onglet, une opération ou un registre n’est plus proposé. Rien n’est supprimé, et vos réglages d’avant sont gardés tels quels.

## 0.201.0-alpha.1 — 25/12/2026

- Les droits de chaque personne peuvent être limités à ses sites : Paramètres › Utilisateurs & droits, dans un compte, « Sites de cette personne » — tous, ou certains sites — et, pour les autres sites, « lecture seule » ou « masqué ».
- Une saisie qui touche un autre site est refusée avec le nom du site ; un mouvement entre deux sites demande les deux. En « masqué », les cuves, pesées, opérations, tâches d’hygiène et emplacements des autres sites ne sont plus montrés ; un lot réparti sur plusieurs sites reste visible avec ses seules cuves permises.
- Traçabilité, registres et rapports restent complets, en lecture. Comme les autres droits, ce réglage organise le travail : il ne protège pas d’une personne laissée seule devant le poste, et la synchronisation transporte toujours toute la base.
- Balance reliée : avec Chrome ou Edge, le poids de la balance (câble série, USB ou Bluetooth série) s’affiche en direct dans le formulaire de pesée ; « ⤓ Prendre » le reporte dans le poids brut, puis dans la tare, jamais d’office. Un poids instable, négatif ou hors de la portée demande une confirmation.
- Vendanges › ⚙ Réglages › « ⚖ Balance reliée » : un écran d’essai montre ce que la balance envoie (texte, hexadécimal, poids compris) pour régler la vitesse et le format sur place. Les formats proposés sont à vérifier sur votre balance ; Œnotrack n’étalonne rien, et la pesée garde la mention « poids lu sur la balance ».
- Formulaires allégés au niveau « Essentiel » : les champs peu utilisés de chaque opération (heure, équipements, documents joints, stade automatique, relevés secondaires…) sont rangés dans « Plus de champs », au bas du formulaire. Rien ne disparaît : le bloc s’ouvre d’office dès qu’un de ces champs est rempli ou refusé, et « Remettre ces champs à leur place » les remet à leur place pour la saisie en cours.
- Un seul bloc « Plus de champs » par formulaire réunit désormais les champs repliés et les relevés repliés (avant « Plus de relevés »), à tous les niveaux.
- Un formulaire que vous avez personnalisé n’est pas touché ; l’éditeur de formulaire dit quels champs sont « repliés en Essentiel », et enregistrer vos propres réglages fige le formulaire tel qu’affiché.
- Le mot « œnologue » n’est plus employé dans l’application : les aides disent « à vérifier » ou renvoient à la fiche technique des produits, le dossier de contrôle « Œnologue-conseil » s’appelle « Conseiller », le profil de droits d’origine « Laboratoire / conseil », et la fonction proposée pour un opérateur « Conseiller ». Les textes réglementaires cités et les fonctions que vous avez saisies vous-même ne changent pas.

## 0.200.0-alpha.1 — 24/12/2026

- Dites votre activité (vigneron, négoce, coopérative, prestataire) et choisissez le niveau « Essentiel » ou « Complet » : Œnotrack cache les écrans qui ne vous servent pas. Rien n’est supprimé, une page cachée revient dès qu’elle contient des données ou se réaffiche dans Paramètres › Structure & affichage.
- Le niveau vaut pour l’équipe, et chacun peut choisir le sien (« Pour moi ») sur tous ses appareils quand les identifiants sont activés.
- La configuration guidée demande d’abord l’activité et le niveau ; une base déjà utilisée garde tous ses écrans tant que rien n’est réglé.
- Pesées à la suite : « ✓ Peser et suivante » enregistre la pesée et garde le formulaire ouvert, l’apporteur se trouve par son n° d’associé, son n° interne ou sa commune, et seules ses parcelles sont proposées.
- Tickets de pesée en lot : cochez les pesées, ou prenez celles du jour ou pas encore imprimées, un ticket par page ; le registre et le journal du pressoir s’affichent par pages.
- Plusieurs sites : chaque pesée porte le sien, avec son adresse sur le ticket ; « Site habituel » d’une personne et profils de droits prêts « Quai / pesées », « Administratif » et « Qualité ».
- Import en nombre : adhérents, vendeurs, parcelles et cuves repris d’un tableur, avec une revue à cocher avant d’enregistrer.
- Cuverie vide : « ＋ Plusieurs contenants » et l’import d’un tableur sont proposés dès le départ.
- Tirage par un prestataire : choisissez « Par un prestataire » et indiquez seulement la cuve, les flacons, la date et son nom. La liqueur et le levain sont facultatifs ; sans eux, le VRTP est dit « non calculé » et la déclaration de fin de tirage « à compléter ».
- Vente de raisins : dans Vendanges › Pesées et dans « ＋ Opération », notez les raisins vendus à la récolte (parcelle, cépage, poids, acheteur) et imprimez le bon de livraison. Ils n’entrent pas en cave, mais comptent dans le rendement de la parcelle et la déclaration de récolte.
- Moins de gestes pour un petit domaine : un seul lot ou une seule cuve pleine est déjà choisi, « ＋ Plusieurs contenants » propose des cuves sur une cuverie vide, et le guide « Bien commencer : petit domaine » mène de la première cuve au premier flacon.

## 0.199.0-alpha.1 — 24/12/2026

- Ouiller : « Ma journée » › « ⤓ Ouiller ces fûts » réunit les fûts dus par vin, propose une autre cuve du même vin et le volume qui manque à chacun ; un fût déjà plein est laissé de côté.
- Intrants : le produit se choisit en premier, parmi ce qui est en stock et avec ceux de l’opération en tête ; la quantité se saisit aussi par la dose, en g/hL ou en mL/hL.
- Traçabilité plus complète : journal des corrections étendu aux analyses, à l’hygiène, à la maintenance, aux stocks et aux codes de lots ; lots bloqués signalés dans les listes ; clients d’un rappel notés prévenus un par un.
- Certificats bio des vendeurs de raisins, de moûts et de vins rangés avec leurs dates et rappelés à la réception ; marcs de raisin et prêts de fûts suivis.
- Deux déclarations de la même année : gardez l’une, l’autre est rangée ; une suite d’écritures reçue ne remplace plus un mois validé sans votre accord.
- Téléphone : indicateurs plus courts, « Filtres et outils » repliés dans la Cuverie et les Analyses, saisies repliées en Cave, aux Tirages et au Dégorgement ; la première cuve et le stock se voient sans défiler.
- Impressions : mots entiers dans les grands registres, pièces vides d’un dossier de contrôle réunies à la fin, plan de maintenance en paysage, résumés d’opérations traduits en entier.
- Un tableur importé est lu à part et arrêté s’il bloque la lecture.

## 0.198.0-alpha.1 — 24/12/2026

- Mouvements de vin : le choix d’une cuve de destination dit ce qu’elle contient ; versé sur un autre vin, les différences de couleur, de millésime et de revendication sont écrites avant de valider, et le volume proposé ne dépasse jamais la place libre (un ouillage propose seulement ce qui manque).
- Valeurs impossibles : une densité tapée « 1045 » est lue 1,045 ; une densité, un pH ou une acidité hors de toute mesure est refusé sous son champ.
- Droits et journaux : un compte en consultation ne peut plus changer les règles d’intrants ; le journal des corrections et les mois validés sont gardés quand on revient à un point de restauration ; une correction gardée ne peut plus être réécrite par la synchronisation ; « Annuler » fonctionne de nouveau avec les identifiants.
- Numéros en double : deux appareils hors ligne qui donnent le même numéro à un échantillon, un titre, un contrat, une dégustation ou une déclaration sont signalés, et la lecture d’un bulletin demande de vérifier le lot.
- Saisie : « ＋ Opération » trouve aussi les opérations saisies dans un autre module et y mène ; un produit inconnu se crée depuis l’arrivage ; un formulaire fermé se reprend par « Reprendre ».
- Paramètres : un champ de recherche trouve un réglage par son nom, aussi depuis la recherche de l’en-tête ; « Comment faire ? » classe ses réponses par pertinence.
- Vins bloqués : la pastille « bloqué » s’ouvre d’un clic, et un arrivage se bloque depuis son menu.
- Grosses caves : l’aperçu d’une saisie, les registres et le plan de nettoyage s’affichent plus vite ; un élément abîmé de la base n’empêche plus d’ouvrir une page.
- Impression : les déclarations de récolte et de production tiennent sur la feuille et se lisent, la mention « EXPÉRIMENTAL » et le numéro de page sont sur chaque feuille, et un nom accentué ou une unité ne perd plus de lettre dans un PDF.
- Téléphone et chartes : le nom de l’opération se lit en entier, une fiche large ne fait plus glisser la page, et la pastille de la campagne est lisible dans toutes les chartes.
- Téléphone : les boutons de la sélection multiple restent au-dessus de la barre du bas, et les petites cibles sont plus faciles à toucher.

## 0.197.0-alpha.1 — 24/12/2026

- Listes de choix : au-delà de douze choix, un champ de recherche s’affiche en tête du menu ; au clavier, taper filtre la liste.
- Impressions : chaque liste peut avoir sa propre mise en page, le plan de maintenance s’imprime en couleur avec sa légende, et Ctrl+P avec un rapport ouvert donne la même impression que « 🖨 Imprimer » (en-tête, orientation, n° de page).
- Plans des bâtiments : le matériel et les contenants se placent aussi sur le plan, avec une icône au choix et un numéro fixe ; le dessin d’un bâtiment peut être repris, en copie, comme fond du plan de cuverie.
- Produits : les lieux d’emploi cités par une fiche technique sont proposés à cocher ; une marque peut être commune aux intrants, à l’hygiène et à la maintenance, et deux fiches d’une même marque se réunissent.
- Assistant IA : le certificat NSF en cours d’un produit et les notices d’un matériel se cherchent en ligne à la demande (des liens à ouvrir, rien n’est enregistré sans vous) ; « ↻ Autre assistant » vaut aussi pour un barème, un catalogue, un cahier des charges et un document de fournisseur.
- FDS : « FDS à une date… » montre la version de chaque FDS que la cave avait en main un jour donné, versions archivées comprises ; un audit propose la date de fin de sa période et permet de communiquer ces versions.
- Nombres : une unité tapée avec le nombre est convertie dans l’unité du champ (« 4,3 t » dans un champ en kg donne 4300) ; en anglais, les nombres suivis d’une unité prennent aussi le point décimal dans les données affichées.
- Registres : une question posée peut être enregistrée pour l’équipe et relancée sans l’IA.
- Téléphone et grandes caves : les cartes du journal suivent l’ordre de colonnes choisi, une cuverie de plusieurs centaines de cuves s’affiche plus vite, et Paramètres › Sauvegarde & Drive mesure la place réelle de l’application, du cadastre et des copies.

## 0.196.0-alpha.1 — 24/12/2026

- Lies et distillerie : le titre de mouvement (MVV) se prépare depuis le bon d’envoi, qui montre les dernières analyses des lots et réunit les envois portant le même n° ; le TAV d’un lot se demande à un échantillon. Les choix de la règle de codification des lies se font dans la saisie ; les jus clairs d’une filtration de bourbes ont leur propre règle.
- Opérations : l’heure se saisit dans toute opération, et chaque ligne d’une saisie multiple (transferts, autres lots) reçoit ses propres documents. La destination facultative d’une filtration ou d’un froid se règle dans l’éditeur de formulaire ; les équipements se notent aussi pour un assemblage, un jaugeage et une expédition.
- Cave : l’emplacement des flacons se choisit à la mise en flacons et pour chaque ligne de flacons finis reçus ; sur le plan de cave, les emplacements se déplacent à la souris, au doigt ou au clavier.
- Repli de revendication : plusieurs lots en une saisie, lots finis compris ; un repli ou un blocage de réserve se planifie. Le vin bloqué ou attendu ailleurs est rappelé dans tous les formulaires qui en prennent, mutage, cuve close et écoulage compris (jamais un refus).
- « Ensuite ? » s’affiche aussi après un habillage, une mise en carton ou une réception de plusieurs lots de flacons, et propose l’habillage et la mise en carton. Dans une réception de flacons, les champs ajoutés se remplissent pour chaque lot, selon son vin.
- Les résumés des opérations à réaliser et les textes des fiches imprimées suivent la langue de l’interface ; un modèle de fiche personnalisé s’imprime tel que vous l’avez réglé.
- Un échantillon dont les résultats sont reportés dans une entrée de moûts passe « résultats reçus » ; après la saisie des résultats, sa fiche reste ouverte. « Ma journée » retient le lieu choisi et la mise en page imprimée (sens, rangement par lieu, rubriques) sur l’appareil.
- Dégustation et projets d’assemblage : ajoutez vos propres caractères « juste comme il faut » ; un projet compare ses pertes prévues aux pertes réelles des mouvements faits.

## 0.195.0-alpha.1 — 24/12/2026

- Fichier pour VENDANGES (document expérimental) : dans Récolte et Production, « ⬇ Fichier VENDANGES… » liste ce qui manque ou reste à vérifier (n° EVV, codes produits, superficies, n° de site), puis enregistre le fichier d’un récoltant, d’un négociant vinificateur ou d’une cave coopérative. Vous le déposez vous-même dans VENDANGES : rien n’est envoyé par Œnotrack.
- Produits associés dans la déclaration de récolte : rebêches d’un vin mousseux d’appellation (reprises de vos pressurages, plus comptées dans le produit principal), râpé et complément de rendement, avec leur code ; repris à l’impression et dans le tableur. En Champagne, les rebêches restent dans l’eDR.
- Déclaration de récolte à recopier : l’impression reprend le code produit dans chaque tableau et les achats de vendanges déclarés.
- DAES (titres de mouvement, document expérimental) : vins en droits acquittés vers un professionnel d’un autre État de l’Union européenne, avec votre n° d’expéditeur certifié ; fichier à déposer vous-même dans Gamma 2.

## 0.194.0-alpha.1 — 24/12/2026

- Contrats d’achat : les prix, les montants et les échéances de paiement ne sont plus affichés ; Œnotrack suit les quantités engagées et reçues, les avenants, les livraisons hors contrat et les relevés d’apports. Rien de ce qui a été saisi n’est effacé.
- Réserve de propriété : elle se lève et se remet par un bouton, campagne par campagne ; ce qui était déjà soldé reste levé.
- Engagement d’un associé coopérateur : la rubrique sur le prix du document récapitulatif ne s’imprime que si son texte est déjà saisi. Le prix facultatif d’un DSA n’est plus demandé.

## 0.193.0-alpha.1 — 24/12/2026

- Travail à façon (expérimental, désactivé par défaut) : un dossier suit le vin envoyé à un prestataire ou reçu d’un client, puis son retour. Il réunit les produits, les quantités envoyées, attendues et revenues, les pertes, les dates et les titres de mouvement ; un retour en retard est rappelé.
- Un dossier se relie aux opérations du journal sans jamais les modifier. Il prépare le titre qui part de chez vous avec la mention « travail à façon », et propose à la DRM les lignes « mouvements temporaires », sans compter un volume deux fois. À vérifier avec votre service des douanes.

## 0.192.0-alpha.1 — 24/12/2026

- Documents de fin d’exercice (expérimentaux, à activer par un administrateur) : Registres › Déclarations › Documents annuels prépare la déclaration annuelle d’inventaire, la déclaration de stock au 31 juillet et le procès-verbal de clôture, produit par produit de la DRM. Rien n’est envoyé.
- Inventaire annuel : stock théorique, stock réel (inventaires saisis ou écrit à la main), écart et pertes par type, comparées aux taux relevés dans le code général des impôts. Taux, volumes de base et dates limites sont à vérifier.
- Stock au 31 juillet : vins et moûts par produit et par site, répartition corrigeable. Chaque document se fige, s’imprime, s’exporte en tableur et se rouvre avec un motif.
- Bilan bio : pour chaque revendication et chaque campagne, reçu, élaboré, en stock, vendu avec ses destinataires, pertes par étape, passage en conventionnel, rendement de l’année et de la précédente, et un compte qui retrouve le stock de clôture.

## 0.191.0-alpha.1 — 24/12/2026

- Corrections gardées : corriger ou supprimer une opération, un habillage, une expédition ou un arrivage garde l’ancienne et la nouvelle valeur, la date, la personne et un motif facultatif, même sans identifiants. Registres › Écritures et corrections les montre et les imprime.
- Délais d’inscription (expérimental, désactivé par défaut) : les écritures saisies après leur délai en jours ouvrables sont signalées, jamais bloquées ; le nombre de jours se règle.
- Validation du mois (expérimental, désactivé par défaut) : un administrateur numérote les écritures d’un mois terminé ; ensuite, une modification demande un motif et reste numérotée à la suite. Cela ne suffit pas sans engagement auprès de la douane.

## 0.190.0-alpha.1 — 24/12/2026

- Traçabilité › Contrôles : un dossier prêt pour chaque public — douane, répression des fraudes, organisme de contrôle, certificateur bio, Demeter, services d’hygiène, client, courtier, prestataire, expert-comptable, œnologue-conseil. Il se limite à ce qui concerne la personne ; ce qui manque est dit avant l’envoi. Douane et répression des fraudes sont expérimentaux, à vérifier avant tout usage.
- Dossier en un geste : PDF avec page de garde, sommaire, pages numérotées, abréviations et signatures, ou tableur. Volumes et quantités seulement, jamais de prix.
- Contrôle ouvert sur place : un écran de consultation sans saisie — recherche d’un lot, pièces, stock, demandes notées. Pour le fermer, il faut votre mot de passe ou le code choisi à l’ouverture. Il ne protège pas d’une personne laissée seule devant le poste.
- Envoi à distance d’un dossier à un client, un courtier ou un contrôleur : une page chiffrée, avec un code à donner à part.
- Rappel d’un lot : clients livrés, quantités, documents, reste en cave et en stock, liste à prévenir à imprimer, exercice de traçabilité gardé avec sa date.
- Lots bloqués : un lot de vin, un lot fini ou un lot de fournisseur se bloque avec son motif ; l’expédier ou l’employer demande une confirmation gardée avec la saisie, jamais un refus.

## 0.189.0-alpha.1 — 24/12/2026

- « Entrées et sorties par produit » : un compte par produit (nature, couleur, appellation) et par site, avec stock d’ouverture, chaque mouvement, son lot, son document, sa provenance ou son destinataire, sa cuve et le solde après chaque ligne. Les comptes sont comparés au bilan matière et à la DRM.
- Nouveaux registres, tirés de vos saisies : manipulations (cuves, désignations et quantités avant et après), produits détenus (saccharose, moûts concentrés, acidifiants, désacidifiants, alcool), cuvées de vins mousseux, conditionnement, coupages comparés à 85 %, sous-produits ; l’enrichissement reçoit l’heure et la référence de la déclaration.
- Une ligne d’un registre ouvre son opération, ses documents et ses lots ; « à compléter » dit ce qui manque et mène à la bonne saisie. Quatre informations facultatives s’ajoutent : adresse d’un fournisseur, n° du bon de livraison d’un arrivage, référence de la déclaration, échantillon conservé d’un tirage ou d’une mise.
- Ces registres sont expérimentaux : un bandeau à l’écran, un filigrane sur le papier et le nom des fichiers le disent. Contrôlez-les avant de les présenter.

## 0.188.0-alpha.1 — 24/12/2026

- La Traçabilité a deux pages. « Chercher » : un seul champ pour un lot, une cuve, un carton, un intrant, un partenaire, un n° de document ou une date, et quatre questions prêtes — d’où vient ce flacon, où est parti ce lot, qu’a-t-on fait à ce lot, que contenait la cave à une date. « Contrôles » : les dossiers par type de contrôle, la conformité des lots et les documents à imprimer.
- Les registres sont rangés en trois groupes : à présenter, qualité et sécurité, listes de travail. Chaque carte dit le nombre de lignes, la dernière écriture et ce qui reste à compléter ; un registre s’ouvre en pleine largeur, avec un retour. Le bilan matière et les vins de vos clients y sont aussi. Un registre vide dit où saisir.
- Page « Déclarations » : celles que vous avez activées, dans l’ordre des dates, avec leur état. Elles restent expérimentales : dates et chiffres sont à vérifier. DRM, titres, récolte et production s’ouvrent depuis leur ligne ; tirage, remise en cercle et transvasement se saisissent toujours aussi dans leur module.
- Téléphone : le premier résultat, la première carte ou la première déclaration se voit sans défiler. Les liens d’avant, la visite guidée et les guides mènent aux nouvelles pages.

## 0.187.0-alpha.1 — 24/12/2026

- Registres justes : les flacons finis entrent dans « Registre des entrées / sorties » et « Sorties de cave » — dégorgements, mises, casses, prélèvements, ventes et chaque expédition de cartons, comptée une seule fois, avec le destinataire et le document. Nouvelles colonnes : volume des flacons, stock de flacons, provenance ou destinataire, document (nature et n°), cuve et site ; les anciennes colonnes restent.
- Tout registre et le bilan matière s’impriment ou s’enregistrent en PDF (« 🖨 Imprimer / PDF ») : société et identifiants, période, sites, date d’édition, totaux, pages numérotées, titres de colonnes repris sur chaque page et, si vous le voulez, place des signatures. Le classeur Excel porte les mêmes mentions en tête ; le CSV les ajoute à la fin, sur demande.
- Rapports et dossier d’audit : pages numérotées, dates françaises jamais coupées, virgule décimale, natures en clair ; le PDF du dossier d’audit, qui sortait vide, est réparé. Les fichiers exportés gardent leurs dates et leurs nombres d’avant.
- Recherche en haut de l’écran : une mise en carton ou un habillage s’affiche en clair et s’ouvre ; un n° de bon, de DAE, de titre de mouvement ou de marc ouvre sa chaîne de traçabilité, et « ✎ » ouvre la saisie.
- Rappel d’un lot d’intrant : la recherche et sa fiche imprimable donnent aussi les destinataires livrés, les quantités et les documents. Cette fiche a désormais son propre titre, distinct du rapport de traçabilité.
- Bilan matière : le bilan des flacons sur lattes ne compte plus les mises en flacons des vins tranquilles ni les sorties de flacons finis, qui affichaient un écart à tort.
- Registres douaniers et dossier « Douanes » : signalés « 🧪 expérimental » à l’écran, avec un filigrane sur les impressions et une mention dans les fichiers ; ils restent accessibles, à vérifier avant tout usage officiel.

## 0.186.0-alpha.1 — 24/12/2026

- DRM : un contrôle avant envoi liste les points à vérifier (DRM d’un mois précédent non déposée, stock de début négatif, opérations modifiées depuis le dépôt, sorties sans destinataire ou à classer, lots sans produit, flacons expédiés non saisis), chacun avec un lien vers la saisie ; rien n’est jamais bloqué.
- Titres de mouvement : un MVV de raisins se prépare depuis les pesées d’un vendeur ; le n° rendu par Gamma 2 s’affiche dans l’opération et sur sa fiche d’enregistrement ; un titre garde ses pièces jointes ; un DAE cite des documents ; codes des IGP ajoutés à la recherche.
- Déclaration de production : râpé et complément de rendement en plus des rebêches, avec un code proposé quand il est connu ; adresse et pays d’un fournisseur hors de France ; n° de site de la douane noté dans la fiche du site.
- Déclaration de récolte : lies soutirées (ligne Q) et enrichissement (ligne P) proposés d’après vos opérations ; lignes P1 et P2 pour les vins doux naturels et les vins de liqueur. Ces documents restent expérimentaux : à vérifier avant tout envoi.

## 0.185.0-alpha.1 — 24/12/2026

- Contrats d’achat : une livraison se rattache à la main au contrat de votre choix, ou à aucun ; ce choix passe avant le calcul, il est signalé dans le suivi et se retire.
- Contrats d’achat : prix par cru et par cépage en plus du prix de base, le plus précis s’applique ; le montant attendu et les échéances suivent. « ⬇ Exporter (Excel) » : contrats, avenants, engagé et reçu de la campagne, dans un document préparatoire.
- Partenaires : statut (RM, NM, CM, RC, SR, ND, MA, récoltant, négociant, coopérative…), SIRET et n° de TVA contrôlés par leur clé, repris par les contrats, les relevés, les titres de mouvement et le tirage à façon.
- Comptes des partenaires : chaque expédition d’une mise en carton se relie à part, au nom de son destinataire ; le client se choisit aussi à la main, même quand le destinataire écrit n’est pas un client.
- Réserve de propriété : le vin entré dans une liqueur ou un levain est suivi jusque dans les lots et les flacons qui les reçoivent ; le relevé d’apports du vendeur indique ce qui reste sous réserve.

## 0.184.0-alpha.1 — 24/12/2026

- « Ces données sont les miennes » : une base saisie par-dessus le jeu d’exemple peut devenir celle de l’exploitation (administrateur, confirmation, point de restauration gardé avant) ; elle se synchronise alors comme les autres. Les données d’exemple encore présentes sont comptées et annoncées avant.
- Un PDF désarmé sur un appareil remplace aussi l’ancienne copie du dossier relié (Google Drive, OneDrive, Dropbox, dossier de l’ordinateur ou du réseau), à la même place.
- Registres et longues listes : les premières lignes s’affichent d’abord, le reste suit aussitôt ; l’ouverture est environ deux fois plus rapide sur une grande base.
- Nombres de flacons, de caisses et de cartons : « 1,300 » en anglais et « 1.300 » en allemand, espagnol, italien ou portugais sont lus 1 300, sans refus.
- Assistants IA : leur ordre se choisit dans Paramètres ; un document déjà complété peut être redemandé à un autre assistant (bulletins, fiches des intrants et des produits) ; le journal montre la quantité lue et écrite (jetons) quand le service la donne, sans prix.
- Fiches d’enregistrement imprimées : textes de 12 pixels au moins (9 points), sans page de plus.
- Habillages et plan de nettoyage : les actions rares passent dans « ⋯ » ; plusieurs listes vides expliquent ce qu’elles contiendront et proposent l’action qui les remplit.
- Traductions : les textes restés en français dans les écrans secondaires (fiches à imprimer, plan de cave, analyses, journal d’hygiène, moûts reçus…) sont traduits dans les cinq langues.

## 0.183.0-alpha.1 — 24/12/2026

- Mise en page des impressions : les listes, les schémas d’un lot et le rapport de traçabilité se règlent comme les plans — A4, A3 ou affiche, marges de 5 à 25 mm, en-tête et pied répétés sur chaque feuille avec le n° de page ; sans réglage, l’impression ne change pas.
- Rapport de traçabilité : un lot par page aussi pour une période, ordre des colonnes gardé dans le modèle, nouveau bloc « Replis, réserve et propriété ».
- Documents : recherche dans le texte des PDF, lu et gardé chiffré sur cet appareil à votre demande ; documents aussi dans la recherche de la Traçabilité.
- Documents : choisir le nom d’un fichier avant de le joindre, libérer la copie d’un seul document ; épingle et « en ligne » aussi pour les documents du matériel et des contenants.
- Registres : poser une question en langage courant (assistant IA) ; l’IA ne reçoit que la question et les titres des colonnes, la recherche se fait sur l’appareil et le résultat s’exporte.
- Audit : les registres présentés et communiqués sont ceux de la fin de la période de l’audit.

## 0.182.0-alpha.1 — 24/12/2026

- Consommables de production : une colle, une encre ou un ruban se note avec son n° de lot dans le tirage, la mise en flacons et l’habillage. Un lot rappelé retrouve les flacons concernés, dans la recherche d’un lot comme dans le rapport de traçabilité.
- Lieux : étiquettes QR à coller sur place, qui ouvrent la fiche du lieu (à nettoyer, derniers passages, saisie). Un plan de bâtiment s’imprime, se copie vers un autre niveau et se colore selon l’état du nettoyage.
- Hygiène : bon de livraison joint à la réception, quantité de produit calculée d’après le volume de solution, n° NSF des produits, zones du matériel. Une cuve nettoyée avec un produit interdit pour le vin qui y entre est signalée à la saisie.
- Maintenance : règles d’échéances communes à plusieurs matériels, date estimée d’une échéance d’usage ou de compteur, contrôle de remise en service sur la fiche imprimée, documents lus joints au matériel si vous le voulez.
- Listes de produits : aussi pour les intrants, couleurs gardées dans le fichier Excel et visibles à l’écran, planches d’étiquettes autocollantes aux dimensions exactes.
- Fournisseurs : l’assistant IA cherche la nouvelle version d’un seul document depuis sa ligne ; les documents d’une même marque présents dans une autre liste sont montrés.

## 0.181.0-alpha.1 — 24/12/2026

- Cave : les flacons finis, les lots habillés et les cartons se rangent dans les emplacements de cave (« Ranger… »), comptent dans leur occupation et se voient sur le plan de cave, y compris à une date passée.
- Étiquettes QR des emplacements et des palettes : le scanner ou l’appareil photo du téléphone ouvre leur fiche, avec ce qui y est rangé.
- Cartons entamés d’un même lot réunis en cartons pleins, chaque flacon gardant son lot d’origine ; expédition d’un carton mise au compte d’un client lot par lot ; poches, robinets et fûts consignés suivis dans les fournitures de mise.
- Remise en cercle, transvasage et « Autres lots » : rangement d’origine (pupitre, caisses) et emplacement choisis ligne par ligne, caisses par format, date et heure propres ; volume de liqueur différent pour chaque format rempli par un transvasage.
- Cuverie : pastille de suivi sur chaque compartiment du plan, contenants à compartiments créés en série ou depuis un cahier d’épalement, contenants masqués du plan sur cet appareil seulement.
- Saisies : autres contenants ajoutés par zone, par stade ou par type, hauteur au barème et documents joints sur chaque ligne, date propre à chaque contenant d’une réception, plusieurs cuves filtrées vers une même destination ; une étape de cave se saisit aussi avec le droit d’écriture de la Cave.

## 0.180.0-alpha.1 — 24/12/2026

- Dégustation : la décision peut retenir plusieurs essais, dans l’ordre et chacun avec son motif ; chaque essai retenu a ses mouvements à planifier.
- Dégustation : décider sans clore la séance. Œnotrack prévient que des fiches peuvent encore arriver, garde le nombre de fiches reçues et signale celles arrivées depuis.
- Dégustation : deux questions au choix dans une séance, « Ce vin vous plaît-il ? » (9 degrés) et « Juste comme il faut » ; résultats par vin, avec ce qui est à corriger. Les critères à choix sont comptés et comparés.
- Dégustation : ajoutez vos descripteurs d’arômes dans les réglages ; « Résumer les avis » demande à l’assistant IA une synthèse, jamais enregistrée et sans décision.
- Essais de dosage reliés à une liqueur d’expédition : son titre est repris, et la dose retenue est proposée au dégorgement du lot.
- Projets d’assemblage : un projet peut en reprendre un autre, sans réserver deux fois ses volumes ; pertes prévues en % ou en litres, déduites des flacons.
- Projets d’assemblage : une variante du plan des mouvements peut être demandée à l’assistant IA ; Œnotrack vérifie ses volumes et ne la suit que si vous l’utilisez.
- Opérations : un avertissement quand le vin pris est réservé par un projet d’assemblage ou prévu par une opération « À réaliser » de la même cuve, jamais un refus.

## 0.179.0-alpha.1 — 24/12/2026

- Réception de moûts, carnet de pressoir, habillage et mise en carton : leurs formulaires se personnalisent comme les autres (champs masqués, repliés, obligatoires, valeurs par défaut, vos propres champs, conditions).
- Champs conditionnels : la condition est vérifiée pour chaque contenant d’une saisie et pour chaque moût reçu, et elle est écrite à côté du champ sur les fiches à remplir.
- « Ensuite ? » est proposé aussi après la mise en flacons, le mutage, l’encuvage, la cuve close, le suivi du levain, un marc validé ou une saisie sur plusieurs contenants ; il peut proposer une analyse à saisir ou un échantillon codé à prélever.
- Échange du catalogue : vos modèles de fiches personnalisés sont dans le fichier, un formulaire s’exporte seul, et vos opérations absentes du fichier sont proposées au masquage (décochées, jamais supprimées).
- Fiches d’enregistrement : les champs du formulaire de l’opération et vos champs ajoutés ont leur colonne, préremplie ; vos modèles personnalisés ne changent pas.
- Le résumé de chaque opération est affiché dans votre langue ; vos données, les registres et les exports ne changent pas.

## 0.178.0-alpha.1 — 24/12/2026

- « Ma journée » : bouton « 👁 Vu » sur chaque ligne, ou pour les lignes cochées : elle disparaît sans raison à donner et revient à la prochaine échéance. « Écartés et vus » montre qui, quand et pourquoi ; « ↺ Remettre » annule.
- Quatre rubriques de plus dans « Ma journée », chacune désactivable dans les seuils : échantillons à envoyer, résultats du laboratoire en attente (délai réglable), stock des produits d’hygiène, certificats NSF.
- « Ma journée » et Hygiène › « À faire » se filtrent par lieu ; la journée s’imprime avec une case à cocher par ligne. Les tâches « à faire » et les vérifications périodiques se marquent « Vu » et s’écartent aussi.
- Plan de cave imprimé : pastille de suivi au choix (remplissage, ouillage, fermentation, hygiène, dernière analyse, réservations), avec sa légende.
- Laboratoire : n° de commande noté à l’envoi, imprimé, cherché et reconnu dans le fichier des résultats ; résultats saisis à la main depuis la fiche d’un échantillon, qui passe « Résultats reçus ».
- Bulletin d’une entrée de moûts : rapproché aussi par l’échantillon codé et par la date de prélèvement. Saisie sur plusieurs contenants : l’alerte de certificat bio du fournisseur est évaluée pour chaque contenant.

## 0.177.0-alpha.1 — 24/12/2026

- Comptes des partenaires : les réceptions, moûts, expéditions et mises en carton d’un client enregistrés sans compte sont listés, et se relient en les cochant.
- Un mouvement déjà saisi à la main est reconnu et relié tel quel : jamais de doublon. Les cas incertains sont décochés, avec la raison ; l’opération n’est pas modifiée.
- Contrats d’achat : la clause de réserve de propriété est suivie dans les lots, les assemblages et les flacons jusqu’au paiement complet, avec la part non payée et un état imprimable.
- Contrats d’achat : « Contrat payé » règle une campagne en un geste, avec sa date ; la trace garde qui l’a fait et quand, et le geste s’annule.

## 0.176.0-alpha.1 — 24/12/2026

- « Repli ou déclassement » : vous repliez vous-même un lot vers une revendication plus basse, une autre appellation ou un vin sans indication géographique, avec le motif — tout le lot, ou une seule cuve d’un lot réparti, qui devient un sous-lot dans la même saisie. Le vin ne bouge pas et ce qui en est assemblé ensuite suit.
- Champagne : « Réserves » suit le volume bloqué par lot et par année de récolte, avec le déblocage, le report sur un autre lot et un rappel quand une opération entame du vin bloqué.
- Réserves perpétuelles et soleras : une cuve (ou plusieurs étages) rechargée chaque année, avec la part de chaque année, l’âge moyen et l’historique des recharges et des prélèvements.

## 0.175.0-alpha.1 — 24/12/2026

- Cave › Emplacements › « Plan » : vos emplacements dessinés avec leurs flacons, colorés selon le remplissage, l’état ou le lot. « Où est le lot » le met en évidence, aussi depuis la fiche d’un lot ; le plan s’imprime. Un emplacement posé se partage en travées en un geste.
- Palettes de caisses : chaque emplacement compte ses caisses, avec une capacité et un avertissement si elle est dépassée. « Ranger ailleurs… » déplace une palette avec tout son contenu ; ses déplacements sont gardés sur sa fiche.
- Lot de plusieurs formats : la mise en caisse et le tirage se saisissent format par format, chacun avec ses caisses et sa contenance.

## 0.174.0-alpha.1 — 24/12/2026

- Lot ou préparation bio : les intrants des liqueurs et des levains sont contrôlés aussi. Une alerte dit quand le certificat bio de leur fournisseur était expiré ou absent le jour de leur ajout, à la saisie, dans la conformité réglementaire et dans le rapport de traçabilité.
- Bulletin d’analyses sans le code de l’échantillon : l’échantillon prélevé le même jour dans la même cuve est retrouvé par la date (détachable) ; les autres cas sont proposés, à vous de choisir.
- Le scanner lit les étiquettes des échantillons : fiche de l’échantillon (cuve, date, statut, résultats), ou plusieurs à la suite pour les marquer envoyés. Bouton « 📷 Scanner » dans Analyses › Échantillons ; le scanner de la Cuverie les lit aussi.

## 0.173.0-alpha.1 — 24/12/2026

- Tous les registres se consultent à une date passée : « Situation au » montre les lignes jusqu’au jour choisi, et les volumes, les stades, les restants et les stocks de ce jour ; les exports en CSV et en Excel suivent, et leur nom porte la date.
- L’état des stocks compte aussi les flacons finis, habillés et en cartons, et les produits de maintenance suivis ; le journal des opérations exporté donne l’heure ; le bilan matière peut être arrêté à une date de la campagne.
- Dans une saisie de plusieurs mouvements ou de plusieurs contenants, chaque ligne peut avoir sa date et son heure : les volumes disponibles sont ceux de cette date, et les opérations s’enregistrent dans l’ordre des dates et des heures.

## 0.172.0-alpha.1 — 24/12/2026

- Produits d’hygiène : « ＋ Réception… » enregistre une livraison (bon, lots, dates « à utiliser avant le »). Le stock baisse avec les quantités du journal d’hygiène et se recale par un inventaire ; stock minimal, stock négatif et lots périmés sont signalés.
- Rappel d’un lot : le n° de lot d’un produit d’hygiène ou de maintenance se cherche dans Traçabilité et dans la recherche de l’en-tête. Sa page donne les réceptions, les cuves, le matériel et les lieux concernés, et le vin passé ensuite.
- Mode audit : les fiches d’enregistrement imprimées pendant la période font partie des pièces à communiquer, avec les réceptions et le stock des produits d’hygiène.
- Ajouts d’intrants et relevés : « Équipements utilisés » (replié). Un champ ajouté à un formulaire peut être de type « Équipement (parc) ».

## 0.171.0-alpha.1 — 24/12/2026

- Le « Rapport de contenants » rejoint le rapport de traçabilité : ce que contient une cuve, d’où vient ce vin, les lots qui y sont passés, ses opérations, ses analyses et son hygiène, avec impression, PDF, tableur et pièce d’audit.
- Rapport de traçabilité : un lot (ou un lot fini, un contenant) par page, graphiques de composition, colonnes à imprimer choisies bloc par bloc et gardées avec le modèle pour toute l’équipe.
- Mode audit : le rapport de traçabilité de la période est préparé d’office à la création de l’audit ; les rapports préparés s’ouvrent depuis les points de contrôle.
- La recherche de l’en-tête trouve aussi les documents joints par leur nom et les ouvre directement.
- Deux lots qui portent le même numéro à deux étapes différentes : l’étape s’affiche à côté du numéro, et un avis apparaît sous le code de chaque fraction et de chaque lot de moût.

## 0.170.0-alpha.1 — 24/12/2026

- Lies et bourbes : les bourbes d’un marc (carnet de pressoir) et le dépôt d’un dégorgement peuvent être gardés dans une cuve à lies, comme les pertes d’un soutirage. Ou envoyés directement en distillerie, sans passer par une cuve. Sans choix, rien ne change.
- Nouvelle opération « Filtration des bourbes » : le jus clair d’une cuve à lies rejoint une cuve de moût en gardant son origine (cépages, crus, revendication), le reste devient lies ou perte.
- « Envoyer en distillerie » sur une cuve à lies : tout le volume et la dernière distillerie sont proposés. Plusieurs cuves partent en un seul envoi, avec un bon imprimable qui donne le détail et l’origine de chaque lot.

## 0.169.0-alpha.1 — 24/12/2026

- Assistant IA : enregistrez plusieurs assistants sur votre appareil, chacun avec son nom, son service, son modèle et sa clé — un même service peut y figurer plusieurs fois. L’assistant commun de l’équipe est dans la même liste.
- À côté de chaque bouton de l’IA et des dépôts de documents, une petite liste : l’assistant à employer, ou « Sans IA » quand Œnotrack sait aussi lire seul. Votre dernier choix est retenu pour chaque usage.
- Confidentialité : votre accord pour envoyer des données de l’exploitation ne vaut que pour le service montré ; il est redemandé si vous changez de service. Une clé ne suit jamais un autre service ni une autre adresse.

## 0.168.0-alpha.2 — 24/12/2026

- Téléphone et tablette : la page ne dépasse plus de l’écran. La pastille des changements de sécurité à décider est rangée derrière « ⋯ », avec leur nombre sur le bouton ; tableaux, boutons et pastilles trop larges restent dans l’écran, et la barre du bas est toujours visible.
- Quitter l’application sur le téléphone, ou la balayer, n’est plus signalé comme une fermeture inattendue. Le message reste pour une mémoire qui grimpe et, sur ordinateur, pour une fermeture brutale.

## 0.168.0-alpha.1 — 23/12/2026

- Listes de produits, fiches de sécurité et plan de nettoyage : les produits peuvent être imprimés en couleur, selon leur nature, leur lieu d’emploi, leur danger, une revendication, le contact alimentaire, la classe NSF ou une couleur choisie par produit.
- Au choix sur chaque impression : fond clair ou simple bandeau sous le nom, avec une légende. Les couleurs sont proposées ; en changer une vaut pour toutes les impressions et pour toute l’équipe.
- Fiche d’un produit d’hygiène ou de maintenance : « Couleur sur les impressions », par exemple celle du bidon.
- Correction : le PDF des fiches de sécurité commence une nouvelle page à chaque produit, comme l’impression.

## 0.167.0-alpha.1 — 23/12/2026

- Produits d’hygiène et produits de maintenance : « 🖨 Imprimer ou télécharger la liste ». Quatre formes au choix : tableau, affiche murale, vignettes à découper, liste par rubrique.
- Vous choisissez les données et leur ordre, les produits (filtres et cases à cocher), le regroupement et le tri, le titre, les consignes, les numéros d’urgence et la référence du document. Un QR code par produit peut ouvrir sa fiche.
- Des modèles sont prêts (liste complète, affiche, vignettes, audit…) ; enregistrez les vôtres pour toute l’équipe. La mise en page est celle des plans : A4, A3, affiche en plusieurs feuilles, taille du texte, couleurs.
- La liste s’imprime, ou se télécharge en PDF, Excel, CSV ou page web. Elle remplace la « Fiche récapitulative » des produits de maintenance.

## 0.166.0-alpha.1 — 23/12/2026

- Plans des bâtiments : les lieux et les éléments à nettoyer sont maintenant bien séparés. Un lieu a un type de zone, qui donne sa couleur ; un élément se pose par-dessus, au choix en repère numéroté ou en contour en tirets. Outil « Élément », deux listes (Lieux, Éléments), légende des types et des numéros, chaque couche s’affiche ou se masque, et les noms ne se recouvrent plus.
- Une zone de nettoyage ne se dessine plus : c’est le type d’un lieu. Pour celles déjà dessinées, « Transformer en lieux… » propose un lieu par dessin ; vous gardez le nom, le changez ou choisissez un lieu existant, puis vous validez.
- Un élément posé dans un lieu du plan : Œnotrack propose de le relier à ce lieu ; il suit alors son type de zone.
- Produits d’hygiène et de maintenance, « Créer un produit à partir de sa FT et de sa FDS » : l’écran dit maintenant si l’assistant IA complète la lecture, avec une case pour le choisir ; la fiche dit s’il a relu les documents, et propose « Compléter avec l’IA » s’il ne l’a pas fait.

## 0.165.0-alpha.1 — 23/12/2026

- Habillage & mise en carton : une mise en carton avec un destinataire est expédiée à sa date ; sans destinataire, les cartons restent en stock et s’expédient ensuite, en une ou plusieurs fois, un par un ou par sélection. Le stock de chaque lot habillé et de chaque mise en carton s’affiche.
- Sorties : casse, prélèvement, vente et destruction se saisissent aussi sur des flacons habillés ou en carton. Inventaire des flacons : les lots habillés et les cartons y figurent ; vous comptez les cartons pleins et les flacons à l’unité, seuls les écarts sont enregistrés.
- Un flacon n’est plus compté qu’à un seul endroit : la mise en carton d’un lot fini ne prend que ses flacons non habillés. Les saisies d’avant où les mêmes flacons étaient habillés puis mis en carton depuis le lot fini sont signalées, jamais modifiées.
- Réception de flacons : plusieurs lots en une saisie. Le bon (date, partenaire, référence) est commun ; chaque lot a son n°, son vin et ses flacons, avec les valeurs du premier proposées.
- Transvasage : les flacons remplis peuvent rejoindre un lot fini existant, issu du même lot de tirage et au même dosage. Le lot garde la trace de chaque apport.
- Codification des lots : deux nouvelles étapes, les lots remis en cercle et les lots de lies et de bourbes récupérées, avec leur propre règle.
- Traçabilité : les expéditions de cartons et les ventes, prélèvements ou destructions de flacons figurent dans la recherche, la chaîne d’un lot et le rapport, avec leur date et leur destinataire. L’alerte de mise en marché suit la date d’expédition, plus celle de la mise en carton.

## 0.164.0-alpha.1 — 23/12/2026

- Paramètres › Lieux : « Locaux sans site » devient « Éléments à nettoyer » (sols, murs, trémies, goulottes, petit matériel…). Un élément peut être relié à plusieurs sites, zones, caves et pièces, un par un ou par sélection ; vous choisissez pour chacun une seule tâche pour l’ensemble, ou une tâche et une trace au journal par endroit.
- Un seul bouton « ＋ Ajouter un lieu » : choisissez d’après l’usage — un endroit où sont rangés des cuves ou des fûts, un endroit où sont rangés des flacons (un seul ou toute une série), une pièce, un élément à nettoyer —, le formulaire s’adapte.
- Plan importé d’un bâtiment : au choix, l’image est nettoyée sur votre appareil, sans IA (fond blanc, ombres effacées, plan redressé), ou redessinée au propre par l’assistant IA : murs, portes, fenêtres, pièces, escaliers et échelle deviennent un tracé que vous relisez avant de le garder. L’image d’origine est conservée.
- Outil de dessin intégré : murs, cloisons, portes et fenêtres, pièces rectangulaires ou de forme libre, textes et repères (point d’eau, évacuation, issue de secours…), mesures. Les traits s’accrochent entre eux ; une fois l’échelle réglée, longueurs et surfaces s’affichent en mètres. Annuler, rétablir, zoom, doigt et clavier.
- Plan de cuverie : « 🗺 Fond du plan » dessine les murs, les portes et les textes sous vos cuves, à l’écran et à l’impression. D’après un plan importé, l’assistant IA propose aussi les zones et les cuves : celles du même nom sont remises à leur place, les autres peuvent être créées. Rien ne bouge sans votre accord, et ce plan reste séparé de ceux des bâtiments.

## 0.163.0-alpha.1 — 22/12/2026

- Certificats NSF des produits de maintenance : catégorie (H1, H2, 3H, HT1, S3…), n° d’enregistrement et date sur la fiche, remplis d’office quand vous déposez le certificat ou la fiche technique. Le document est rangé comme « Certificat d’enregistrement NSF ».
- Un certificat NSF n’a pas de date de fin : « Ouvrir l’annuaire NSF » mène au site officiel, puis vous notez « Trouvé aujourd’hui » ou « Introuvable ». Rappel quand la dernière vérification a plus d’un an (délai réglable) ; tuile et pastille pour les certificats manquants ou à vérifier.
- À la saisie d’une intervention, un produit annoncé NSF sans certificat ou jamais vérifié, employé sur un matériel en contact avec le moût ou le vin, donne une simple alerte : rien n’est bloqué ni noté comme écart.
- Consommables de production (colles d’étiquettes, encres de marquage, solvants d’encre, rubans, films…) : même liste et même fiche que les produits de maintenance, avec leur propre famille et un filtre pour les voir seuls.
- Un produit ou un consommable peut être relié au matériel qui l’emploie : il est rappelé sur la fiche de ce matériel et proposé en premier dans ses interventions.
- Tableau des certificats NSF à imprimer ou à exporter (PDF, Excel), aussi dans les Registres et parmi les pièces du mode audit.

## 0.162.0-alpha.1 — 22/12/2026

- Paramètres › Lieux (à la place de « Sites ») : l’endroit unique où se créent vos sites, zones du plan de cave, emplacements de cave, locaux et zones de nettoyage. Les boutons « ＋ Zone » de la Cuverie et « ＋ Emplacement » de la Cave y mènent, puis vous ramènent à votre écran.
- Plans de vos bâtiments : importez une photo, un scan ou un PDF (ou partez d’un plan vierge), autant de plans que voulu par site, et dessinez-y vos lieux. Un même lieu peut être dessiné à plusieurs endroits (des bureaux séparés), et un lieu peut exister sans être sur un plan. L’assistant IA peut proposer les pièces, à cocher et à corriger. Le plan de cuverie reste indépendant.
- Produits d’hygiène : lieux d’emploi à cocher sur chaque fiche. Ce sont vos zones de nettoyage (cuverie, tirage, cave, bureaux, sanitaires, extérieurs…), à renommer et à compléter dans Paramètres › Lieux. Aucun lieu coché : utilisable partout, comme avant.
- Dans la saisie et le plan de nettoyage, les produits prévus pour d’autres lieux sont rangés en fin de liste ; s’ils sont choisis, une alerte le dit, et l’entrée est notée non conforme seulement quand un produit prévu hors du chai y est employé. Rien n’est bloqué.
- Produit réservé aux bureaux ou aux sanitaires : fiche allégée, sans contact alimentaire, revendications ni rinçage ; la sécurité (FDS, pictogrammes, protections) reste demandée.
- Nouvelles natures de produits (sols, vitres, sanitaires, dégraissant, dépoussiérant, savon pour les mains, consommables), nouvelles zones (cave et galeries, sanitaires et vestiaires, extérieurs), locaux courants à ajouter d’un clic, et plan type « Bureaux, sanitaires, cave et abords » dont les lignes sont sans alerte tant que vous ne les activez pas. Produits, journal et plan se filtrent par lieu.

## 0.161.0-alpha.1 — 22/12/2026

- Plan de maintenance : importez votre plan d’entretien, un carnet, des notices ou des rapports (Word, PDF, tableur, photo). L’assistant IA en reprend les lignes et leurs échéances, le matériel absent du parc et les produits cités ; une ligne qui précise votre plan la complète champ par champ. Sans document, il propose un plan usuel d’après votre matériel. Rien n’est ajouté sans votre relecture.
- Interventions passées d’un carnet d’entretien : elles sont proposées une par une, aucune n’est cochée au départ ; vous choisissez celles qui entrent dans l’historique.
- Produits de maintenance : importez une liste (tableur, inventaire, facture, photo) et cochez les produits à créer, ou déposez d’un coup les fiches techniques et les FDS de plusieurs produits.
- Produits d’hygiène et de maintenance : recherche en ligne des dernières fiches techniques et FDS avec l’assistant IA, comme pour les intrants — depuis la liste ou la fiche d’un produit, avec la page du fournisseur ; la veille automatique les suit aussi.

## 0.160.0-alpha.1 — 21/12/2026

- Plan de maintenance : une ligne peut avoir plusieurs échéances — tous les ans, après 1 000 h au compteur, 200 utilisations, 50 000 kg pressés, 2 000 hL passés, 100 000 flacons, après les vendanges, avant le tirage, le dégorgement ou la mise. La première atteinte compte, et une intervention les remet toutes à zéro. L’usage est calculé d’après les opérations où le matériel est choisi.
- Compteur du matériel (heures, cycles…) : relevé depuis sa fiche ou dans une intervention, avec un rappel quand le dernier relevé est trop ancien ; un compteur remis à zéro ou changé est suivi.
- Après une intervention sur un matériel en contact avec le moût ou le vin : contrôle de remise en service (pièces et outils comptés, aucun corps étranger, graisse essuyée, protections remises, essai fait) et nettoyage à faire, rappelé dans l’Hygiène jusqu’à l’entrée au journal. Tant que le contrôle n’est pas terminé, le matériel est proposé en fin de liste dans les opérations, avec une alerte qui n’empêche jamais la saisie.
- Plan de maintenance présenté par type, comme le plan de nettoyage : alertes activables par ligne, par section ou pour tout le plan, délais de rappel, de retard et de non-conformité, produits prévus repris dans l’intervention, calendrier de l’année à imprimer, échéances en retard clôturables avec une raison.

## 0.159.0-alpha.1 — 21/12/2026

- Produits de maintenance (graisses, huiles, joints, dégrippants…) au même niveau que les produits d’hygiène : la fiche technique et la fiche de données de sécurité déposées remplissent la fiche ; nature, classe alimentaire (NSF H1, H2, 3H…), revendications, pictogrammes, protections, premiers secours ; fiche de consultation et fiches de sécurité à afficher à l’atelier.
- Interventions de maintenance : un produit non apte au contact alimentaire, ou interdit pour la revendication d’un vin en cave, est signalé non conforme sur un matériel en contact avec le moût ou le vin (réglable sur la fiche du matériel) ; il est rangé à part dans le choix des produits, l’écart reste noté et figure dans l’audit. Rien n’est bloqué.
- Lots des produits de maintenance : date « à utiliser avant le » à la réception et dans l’intervention, dernier lot proposé d’office, et sur la fiche du produit la liste des lots avec les matériels où ils ont servi.

## 0.158.0-alpha.1 — 21/12/2026

- Toutes les listes de choix ont le même aspect : même champ, même flèche, même menu aux couleurs de la charte, à l’ordinateur comme au téléphone (lignes faciles à toucher), clavier compris. Les champs où l’on choisit ou tape un nom nouveau (fournisseur, fonction, département…) ouvrent le même menu, avec « Utiliser « … » » pour un nom absent de la liste ; une précision s’affiche à droite d’un choix quand elle aide.

## 0.157.0-alpha.1 — 21/12/2026

- Produits d’hygiène : pour chaque revendication, « Autorisé partout », « Hors chai seulement » ou « Non autorisé ». Un produit toléré hors du chai (locaux, extérieur) mais interdit en cuverie, par exemple par Demeter, est signalé non conforme quand il est employé sur une cuve ou dans une zone du chai (zones réglables dans Hygiène › Réglages) ; pastille sur le produit, produits interdits rangés à part dans la saisie et le plan de nettoyage, lignes du plan signalées, écarts repris dans l’audit.
- Produits d’hygiène : la date d’une fiche technique déposée (ou corrigée sur le document) remplit maintenant la date de la fiche technique du produit, et une version plus récente la met à jour, comme pour la FDS.

## 0.156.0-alpha.2 — 21/12/2026

- Sauvegarde & Drive : l’écran s’arrêtait sur une erreur quand le journal des conflits contenait une liste d’éléments (intrants d’une opération, par exemple). Corrigé ; les différences d’intrants montrent aussi l’unité, et une entrée de forme inattendue n’empêche plus l’affichage du journal.

## 0.156.0-alpha.1 — 21/12/2026

- Journal des conflits détaillé : chaque conflit dit précisément de quel élément il s’agit (cuve, lot, volume, n° de bon), quelle version a été gardée et laquelle a été écartée, avec l’appareil et l’heure de chacune (notés à partir de cette version) ; « Voir les différences » montre champ par champ la valeur gardée et la valeur écartée ; « Ouvrir » mène à l’élément.
- Journal des conflits : filtres par type, par date et texte ; cases à cocher pour « Garder tel quel » ou « Reprendre l’autre version » sur toute une sélection (une fois par élément) ; un élément noté plusieurs fois est signalé ; « Afficher plus » au-delà de 50 lignes.
- Plan de nettoyage : les alertes de chaque ligne se règlent par un vrai interrupteur (« Alertes activées / désactivées ») au lieu d’une pastille.

## 0.155.0-alpha.2 — 20/12/2026

- Fournisseurs : une marque supprimée revenait à chaque ouverture tant qu’un revendeur la listait encore (sa fiche était recréée d’office). Supprimer la fiche d’une marque la retire maintenant aussi des marques revendues par ses revendeurs ; la confirmation le dit.
- Fiche d’un fournisseur : la colonne « Marque (fabricant) » montre maintenant le fabricant de chaque produit (Laffort pour le Bisulfite 15 acheté chez Csgv) ; un clic ouvre la fiche de la marque.

## 0.155.0-alpha.1 — 20/12/2026

- Fiche d’une marque ou d’un fournisseur : tableau de ses produits — achetés chez lui ou de sa marque (fabricant, ou marque revendue reconnue) — avec chez qui chacun est acheté ; un clic ouvre la fiche du produit, un clic sur le revendeur ouvre sa fiche.
- Un fournisseur peut être sa propre marque : case « C’est aussi une marque (ses propres produits) » sur sa fiche. Il est alors proposé comme fabricant, rangé aussi sous ses revendeurs, et ses documents valent pour ses produits achetés ailleurs.

## 0.154.0-alpha.2 — 20/12/2026

- « Rester connecté sur cet appareil » : en utilisation continue, l’heure de la dernière activité n’était plus enregistrée ; en rouvrant l’application peu après, l’écran « Session verrouillée » s’affichait comme après une longue absence. L’activité est maintenant enregistrée pendant l’utilisation et à la fermeture ou à la mise en arrière-plan de l’application ; le verrouillage après le délai sans activité (15 min par défaut) ne change pas.

## 0.154.0-alpha.1 — 20/12/2026

- Fabricant d’un produit (intrants, produits d’hygiène) : choisi dans la liste des marques et des fournisseurs, ou tapé. À l’enregistrement, il est relié à la fiche de la marque (créée si besoin) et la marque est ajoutée d’office aux marques revendues par le fournisseur du produit.
- Les documents de la marque valent pour ses produits même si leur revendeur ne la liste pas ; à l’ouverture, un produit est relié à la fiche qui porte déjà le nom de son fabricant (aucune fiche créée).
- Liste des fournisseurs : les marques ne sont plus des lignes à part ; elles sont rangées sous chaque revendeur (▾ / ▸ pour replier). Une marque achetée en direct reste aussi dans la liste.

## 0.153.0-alpha.1 — 20/12/2026

- Marques revendues : une marque ajoutée à un fournisseur est reliée d’office. Les marques saisies avant la 0.151 reçoivent leur fiche commune à l’ouverture (ou celle du fournisseur de même nom) : plus de « sans fiche » ni de « Pas reliée à un fournisseur ».
- Dans le bloc d’une marque, « ⋯ » propose « Relier à une autre fiche… » (marque déjà connue sous un autre nom) et « Retirer la marque ».

## 0.152.0-alpha.1 — 20/12/2026

- « Retour » sur téléphone (geste ou bouton d’Android, balayage depuis le bord sur iPhone) et bouton « Précédent » du navigateur : ils ferment la dernière fenêtre ouverte (fiche, menu, recherche), puis reviennent aux écrans d’avant dans l’ordre où vous les avez visités, au lieu de fermer l’application.
- Une fiche avec une saisie en cours se ferme comme avec Échap, sans question. Au premier écran, un premier « retour » affiche « Refaites retour pour quitter Œnotrack. » ; un second, dans les deux secondes, ferme l’application.

## 0.151.0-alpha.1 — 20/12/2026

- Marques revendues : chaque marque a sa fiche commune dans Fournisseurs (créée d’office quand la marque n’y est pas). Ses certificats et documents, saisis une seule fois, valent pour ses produits chez tous ses revendeurs.
- Fiche d’un revendeur : un bloc dépliable par marque, avec ses documents (validité, fichier, archives), « ＋ Document » et « Chercher les nouvelles versions » pour la marque. Une marque déjà reliée à un fournisseur de la liste garde ce lien.
- Une fiche de marque reste hors des listes de choix des produits et des arrivages ; « Acheter aussi en direct chez cette marque » l’y propose comme fournisseur.

## 0.150.0-alpha.1 — 19/12/2026

- Documents des fournisseurs : un document remplacé par une version plus récente passe dans « Archives » (repliées sous la liste de la fiche) ; un document expiré sans remplaçant reste visible, à renouveler.
- « Chercher les nouvelles versions » (assistant IA, recherche sur Internet) : pour les documents à renouveler du fournisseur et de ses marques, l’assistant rapporte le numéro, les dates, l’organisme et le lien de la source ; « Préparer le document » préremplit le formulaire, il reste à joindre le fichier téléchargé.
- Marques revendues : sur la fiche d’un fournisseur (proposées d’après le fabricant de ses produits), chacune reliée à un fournisseur de la liste. Les documents de la marque valent pour ses produits achetés chez le revendeur (fiche du produit, alerte bio, conformité), et la recherche de la liste trouve un revendeur par ses marques et ses produits.
- Type de document : choisi dans la liste ou saisi ; un nouveau type est ajouté à la liste des types de documents (formulaire et dépôt groupé).

## 0.149.0-alpha.1 — 19/12/2026

- Documents joints : chaque document peut recevoir un nom choisi dans l’application, quel que soit le nom du fichier déposé. « ✎ Renommer » dans toutes les listes de documents et dans la visionneuse ; le nom du fichier d’origine reste affiché en petit.
- Documents des fournisseurs : le nom est proposé d’office d’après le type, l’organisme et les années de validité (« Certificat bio — Ecocert — 2026-2027 »), et modifiable avant l’enregistrement, aussi dans le dépôt groupé. La colonne « Fichier » devient « Document ».
- Un document téléchargé porte le nom choisi (avec l’extension du fichier d’origine), et ce nom est repris dans l’historique d’un lot, le rapport de traçabilité, les pièces d’audit ; le journal des accès note chaque renommage.

## 0.148.0-alpha.1 — 19/12/2026

- Fiche d’un lot sur lattes : « Flacons du lot » montre ses flacons par emplacement, avec leur état, leur rangement (sur pupitre, en caisses) et leur format, un sous-total par emplacement et le total par état.
- Étapes de cave, sorties de flacons et dégorgement : « Rangement d’origine » prend les flacons sur pupitre, en vrac ou dans une référence de caisse. Le dégorgement dit combien de caisses il vide, qui redeviennent libres. Au dégorgement, l’emplacement d’origine s’affiche de nouveau.
- Réception de flacons : chaque ligne sur lattes ou sur pointes peut avoir son emplacement et son rangement (sur pupitre, en caisses : nombre de caisses × flacons par caisse).
- Inventaire des flacons : une ligne par rangement au même emplacement (avant, deux tas rangés différemment partageaient la même ligne), et les caisses vides se comptent dans la même fiche.
- Conformité réglementaire et rapport de traçabilité : un intrant d’un lot bio dont le fournisseur n’avait pas de certificat bio valable le jour de l’ajout est signalé, et l’alerte s’écarte avec un motif. Un nombre de caisses illisible est maintenant refusé.

## 0.147.0-alpha.1 — 19/12/2026

- Fournisseurs : chaque fournisseur a sa fiche de documents et de certifications — certificat bio, ISO 22000 ou FSSC 22000, attestations (alimentarité, non-OGM, allergènes, REACH…), biocides, NSF. Chaque document garde son organisme, son numéro, ses dates de validité et son fichier, et couvre tous les produits du fournisseur ou seulement certains.
- Les documents expirés ou qui expirent dans moins de 30 jours sont listés en tête des fournisseurs et comptés par la pastille de l’onglet. Un document renouvelé remplace l’ancien. La fiche d’un produit montre les documents de son fournisseur qui le couvrent.
- Hygiène › Fournisseurs et Équipements › Fournisseurs : les fournisseurs des produits d’hygiène et de maintenance ont leur propre liste. Les fournisseurs déjà tapés sur vos produits y sont repris d’office.
- Ajout d’un intrant dans un lot bio : une alerte dit quand le certificat bio du fournisseur est expiré ou absent (l’enregistrement reste possible).
- « 📥 Déposer des documents » lit plusieurs PDF à la fois (fournisseur, type, organisme, n°, dates), à vérifier avant d’enregistrer ; l’assistant IA peut compléter un document scanné. « 🖨 Fiche de synthèse » imprime les fournisseurs et l’état de leurs documents. Les types de documents se complètent dans Paramètres › Listes.

## 0.146.0-alpha.1 — 19/12/2026

- Cave › Caisses & pupitres : les flacons se rangent sur pupitre ou en caisses (caisse de remuage, caisse fil, caisse bois). Les nouvelles opérations « Mise sur pupitre », « Mise en caisse » et « Mise en gyropalette » portent sur un nombre de flacons ; une mise en caisse se saisit en nombre de caisses × flacons par caisse, la dernière caisse pouvant être incomplète.
- Le tirage, le remuage et les autres étapes de cave proposent aussi le rangement des flacons. La Cave montre pour chaque lot combien de flacons sont sur pupitre et combien de caisses ils occupent.
- Pupitres et gyropalettes : ce sont des emplacements de cave de type « Pupitre » ou « Gyropalette », avec leur nombre de places ; Cave › Caisses & pupitres montre les places occupées et libres, et crée une série de pupitres.
- Suivi des caisses, à activer dans Cave › Caisses & pupitres : références de caisses (type, matière, flacons par caisse selon le format), caisses possédées, occupées par des flacons et libres, mouvements (entrée, sortie) et inventaire des caisses vides, où seuls les écarts sont enregistrés.

## 0.145.0-alpha.1 — 19/12/2026

- Tableaux : vos colonnes, leur ordre, le tri et la période choisis sont gardés dans la base pour vous, et vous suivent sur tous vos appareils (sans identifiants : un seul réglage pour tous les appareils). Les réglages déjà faits sur un appareil restent lus jusqu’à ce que vous régliez de nouveau le tableau.
- Pressoir : le registre des pesées, le carnet de pressoir et son journal gardent le choix « Vendanges » et peuvent en plus se limiter à quelques jours de ces vendanges (« Du … au … », non gardé). « À réaliser & fiches » et l’historique des mouvements d’un produit reçoivent aussi le choix de la période (toutes les dates par défaut ; les étapes sans date restent toujours affichées).
- Liste des contenants : ses colonnes, le tri et les filtres se règlent comme les autres tableaux, et les compartiments restent toujours rangés sous leur contenant. Au téléphone, les colonnes masquées du journal des opérations le sont aussi dans ses cartes.
- Compatibilité : une version antérieure garde les réglages des tableaux (collection inconnue d’elle) et lit ceux de son appareil.

## 0.144.0-alpha.1 — 19/12/2026

- Contenants à compartiments : un belon, une citerne ou une cuve à plusieurs étages peut avoir des compartiments. Cochez « Plusieurs compartiments » dans sa fiche, puis donnez à chacun son nom et sa capacité. Chaque compartiment est un contenant à part entière : ses lots, ses opérations, ses analyses et son propre barème de jaugeage, réglé dans sa fiche.
- Le contenant qui porte des compartiments ne reçoit jamais de vin : une opération qui le vise est refusée et demande de choisir un compartiment. Sa capacité est la somme de ses compartiments ; son site, son type, sa matière et son archivage s’appliquent à ses compartiments. Des compartiments ne s’ajoutent qu’à un contenant vide.
- Sur le plan de cave, les compartiments sont dessinés dans leur contenant — côte à côte pour un belon ou une citerne, en étages pour une cuve —, chacun avec son niveau ; chacun se touche pour ouvrir sa fiche, son menu ou le choisir dans une sélection. Les cartes montrent une ligne par compartiment, la liste les range sous leur contenant, les listes de choix les proposent à la place du contenant (« Belon 3 › 1 »), le plan imprimé et sa légende les comptent.
- Compatibilité : une version antérieure voit des contenants ordinaires (le contenant vide, ses compartiments placés sur son plan) et garde tous les liens.

## 0.143.0-alpha.1 — 18/12/2026

- Tableaux : un clic sur le titre d’une colonne la trie, la filtre (texte ou valeurs à cocher) ou la masque ; « Colonnes… » choisit les colonnes affichées et leur ordre. Colonnes, ordre et tri sont gardés pour vous sur cet appareil ; les filtres ne le sont pas.
- Période : les listes d’activité (journal des opérations, hygiène, analyses, échantillons, arrivages, tirages, mises, habillages, dégustations, lots de la cuverie, registres) montrent par défaut la campagne de l’en-tête ; chacune peut montrer toutes les campagnes, une autre campagne ou du … au …, retenu jusqu’à « ↺ Campagne en cours ». Une liste de lots montre les lots nés ou travaillés pendant la période.
- Rapports : les tableaux des aperçus à imprimer, des registres et du rapport de traçabilité ont les mêmes menus ; l’impression, le PDF et les exports en tableur reprennent les colonnes, le tri, les filtres et la période.
- Au téléphone, « ⇅ Trier, filtrer » ouvre les mêmes réglages. Les anciens choix « Campagne / Toutes les campagnes » du journal, de l’hygiène, des registres et des moûts reçus sont remplacés par la période commune.

## 0.142.0-alpha.1 — 18/12/2026

- Conformité réglementaire : sans analyse de SO₂ total, le SO₂ ajouté depuis le moût n’est plus compté « non conforme » : il s’affiche en information, « à confirmer par une analyse de SO₂ total ». Une analyse au-dessus du plafond reste non conforme.
- Charbon, bentonite, PVPP, colles et adjuvants de filtration (éliminés après usage) se jugent traitement par traitement : un dépassement n’est signalé que si un traitement dépasse la dose maximale, le cumul reste affiché sur la fiche du lot.
- Une alerte de conformité s’écarte avec son motif (« Écarter… », tracé avec la personne et la date) et revient si la valeur augmente ; « Alertes écartées » permet de les remettre. La case « Voir aussi les informations et les alertes écartées » les montre dans la liste.

## 0.141.0-alpha.1 — 18/12/2026

- Lots tirés : à partir du tirage, un lot n’est plus listé dans la Vinification (liste des lots, stock par stade, filtres) ni dans Tirages › Tirer, et n’est plus proposé dans les opérations de cuve (changement de stade hors Cave). Il se suit en Cave et au Dégorgement ; sa traçabilité reste entière (fiche du lot, recherche, rapports).
- Cave › Flacons : le tableau des tirages enregistrés (formats, VRTP, vins de base, suite au dégorgement) est désormais ici ; il reste dans les Tirages quand la Cave n’est pas affichée.
- Fiche d’un lot ou d’un contenant : une analyse reliée à un bulletin du laboratoire ouvre ce bulletin d’un clic sur sa ligne ou sur « 📄 Bulletin ».

## 0.140.0-alpha.1 — 18/12/2026

- Plan de nettoyage : les alertes s’activent et se désactivent depuis le plan lui-même — « 🔔 Alertes » / « 🔕 Sans alerte » sur chaque ligne, « Tout activer » / « Tout désactiver » en tête de chaque section et pour tout le plan (avec confirmation). Une ligne sans alerte reste dans le plan et à l’impression, sans tâche ni rappel ; la case « Trace attendue au journal » du formulaire de la ligne reste et suit le même réglage.

## 0.139.0-alpha.1 — 18/12/2026

- Déclaration de production (document expérimental, à activer par un administrateur dans Paramètres › Documents expérimentaux) : Registres › Production prépare la déclaration d’un négociant vinificateur ou d’une cave coopérative pour le service en ligne VENDANGES de la douane (remplace les anciennes SV11 et SV12) — une ligne par produit et par fournisseur ou apporteur, d’après vos pesées et vos entrées de moûts : n° EVV, zone de récolte, superficie, raisins achetés et volume issu, moûts achetés et volume issu, rebêches en produit associé.
- Cave coopérative : apport de raisins, moûts concentrés, jus de raisin, alcool ajouté des vins doux naturels, volume à éliminer (dépassement proposé d’après le cahier des charges), VCI, VSI et eau éliminée. Négociant : lies (proposées d’après les fractions « lies » et « bourbes »). Volumes obtenus par site.
- Valeurs calculées puis corrigeables (↺ pour revenir au calcul), points à vérifier, récapitulatifs par produit et par fournisseur ou apporteur, impression, tableur, dépôt noté (figé), réouverture motivée ; après la date limite du 10 janvier, le motif de la modification est demandé. En Champagne : données à reporter auprès du Comité Champagne.
- Déclaration de récolte : « Achats de vendanges » — un récoltant qui achète à titre exceptionnel (sinistre climatique, tolérance administrative) choisit le motif de chaque achat ; l’achat figure alors dans sa déclaration de récolte et plus dans la déclaration de production.

## 0.138.0-alpha.1 — 18/12/2026

- Comptes des partenaires reliés aux opérations : une réception de vin, une entrée de moûts ou une réception de flacons d’un client, une expédition en vrac, une vente de flacons ou une mise en carton pour un client propose la case « Mettre au compte de … », cochée d’office. Le mouvement du compte est créé, corrigé et retiré avec la saisie ; une saisie qui rendrait un compte négatif est refusée.
- Le lot reçu pour un client lui est attribué d’office (une part seulement quand la cuve reçoit aussi le moût d’autres partenaires) ; l’attribution peut être retirée ensuite.
- Attribution d’une partie d’un lot : un volume (ou un nombre de flacons) au lieu du lot entier, pour plusieurs clients dans une même cuve.
- Transfert d’un client à un autre en un geste (Registres › Comptes des partenaires) : le vin change de propriétaire sans bouger. Relevé d’un client exporté en tableur.
- Contrôle des comptes : les ventes de flacons saisies dans la DRM sont déduites du stock de la cave (lots finis d’aucun client d’abord, puis les plus anciens).

## 0.137.0-alpha.1 — 18/12/2026

- Jeu d’exemple complété : la maison fictive à deux vignobles montre aussi les fonctions des dernières versions. Pour le voir : Paramètres › Sauvegarde & Drive › « Recharger le jeu d’exemple » (vos données sont remplacées ; un point de restauration est écrit avant).
- Val de Loire : appellation Crémant de Loire ajoutée, avec un vin de base 2026 (pesées, pressurage, fermentation) enrichi par une liqueur de chaptalisation préparée dans une petite cuve avec le moût de la cuve.
- Partenaires : un client qui confie son vin au chai de Saumur (compte de propriété et lot attribué), trois contrats d’achat de raisins et de moûts (avenant, échéances, une livraison hors contrat) et un associé coopérateur.
- Déclaration de récolte 2026 en brouillon (document expérimental activé dans l’exemple) : lignes A à T du Val de Loire, eDR Champagne avec les modes de faire-valoir des parcelles, relevés pour les vendeurs.
- Documents joints : six PDF fictifs (fiches de données de sécurité, fiche technique, ticket de pesée, certificat de jaugeage, ordre de fabrication), écrits sur l’appareil à l’ouverture du jeu d’exemple.

## 0.136.0-alpha.1 — 18/12/2026

- Déclaration de récolte (document expérimental, à activer par un administrateur dans Paramètres › Documents expérimentaux) : Registres › Récolte prépare, pour chaque produit (appellation et couleur), les lignes A à T du service en ligne VENDANGES de la douane — code produit, zone viticole, superficie, récolte totale, destinations, volumes en vinification, volume revendicable, dépassement du rendement, VSI et VCI.
- Les valeurs sont calculées d’après vos pesées et vos pressurages (volumes bruts, lies et bourbes comprises, encuvages des rouges compris) et restent corrigeables : une valeur corrigée est gardée, les autres suivent vos opérations jusqu’au dépôt ; ↺ revient au calcul. Destinations (raisins ou moûts vendus, apport en cave coopérative), répartition des volumes dans les sites, produit sans récolte avec son motif d’absence ; points à vérifier signalés (lignes qui ne s’additionnent pas, superficie inconnue, raisins pas encore pressés, rendement du cahier des charges dépassé).
- Déclaration marquée déposée : figée telle qu’elle a été déposée, rouverte avec un motif ; impression et tableur (Excel). Rien n’est envoyé : les valeurs sont à reporter dans VENDANGES (en Champagne, dans la déclaration du Comité Champagne).
- Relevés pour vos vendeurs : pour chaque apporteur de la campagne, les données utiles à sa propre déclaration de récolte — superficie, raisins reçus et volume de vin obtenu, moûts reçus, dépassement proposé (ligne Q), ligne I pour un associé de la cave coopérative ; impression d’un relevé ou de tous, tableur, et bouton dans la fiche du partenaire. Les partenaires qui sont l’exploitation elle-même se cochent : leurs pesées comptent dans votre déclaration.
- Champagne : la déclaration de récolte prend la forme de l’eDR du Comité Champagne — surfaces en production, 1re et 2e feuille ; cadres par mode de faire-valoir (propriété, fermage, métayages, bailleur, notés sur la fiche de la parcelle) avec kg vendus, conservés, en réserve et dépassement du rendement ; récapitulatif par pressoir, lieu de stockage et dénomination (Premier Cru, Grand Cru) avec moûts blancs et rouges, CAF et rebêches. Rendement disponible et réserve proposés (8 800 et 6 700 kg/ha, notice 2026, à vérifier), corrigeables ; eDR de chaque livreur pour la télétransmission sous mandat.

## 0.135.0-alpha.1 — 18/12/2026

- Contrats d’achat (option à activer dans Paramètres › Partenaires, désactivée par défaut) : raisins, moûts ou vins en vrac achetés sous contrat, avec le type (pluriannuel, ponctuel, contrat-cadre, contrat d’application, engagement préalable), le statut, le n° d’enregistrement de l’interprofession, les campagnes, le courtier, le centre de pressurage et les avenants.
- Pressoir › Contrats & apports : la quantité engagée par campagne (kg de raisins, hL de moûts ou de vins) est comparée à ce qui est reçu — pesées, entrées de moûts, réceptions de vin d’achat, rattachées d’elles-mêmes au contrat du vendeur qui correspond (appellation, cépage, cru, parcelle, couleur, revendication) ; une livraison hors contrat est signalée, un dépassement de la tolérance aussi.
- Prix et paiement : prix fixe, indexé ou plancher, échéancier proposé (quatre échéances champenoises, ou acompte de 15 % et solde à 60 jours), montant calculé d’après le prix fixe et le reçu, échéances payées ou en retard ; le sous-onglet signale les échéances en retard et les livraisons hors contrat.
- Cave coopérative (option) : fiche de l’associé coopérateur dans la fiche du partenaire (n° d’inscription, adhésion, parts sociales, engagement total ou partiel, durée, échéance, parcelles, retrait), fichier des associés par ordre d’adhésion, relevé d’apports par associé et par campagne et document récapitulatif de l’engagement, imprimables. Document de suivi : il ne remplace ni l’enregistrement des contrats par l’interprofession ni les déclarations.

## 0.134.0-alpha.1 — 18/12/2026

- Comptes des partenaires (option à activer dans Paramètres › Partenaires, désactivée par défaut) : vins confiés par des clients pour un travail à façon, un stockage ou un échange, suivis par un compte de volumes par client et par catégorie de vin (nature, couleur, appellation, revendication, millésime), séparé des lots : le vin peut circuler d’une cuve à l’autre sans changer les comptes.
- Mouvements d’un compte : vin confié, restitué, cédé, échangé contre une autre catégorie, changement de catégorie, pertes convenues, ajustement ; un compte ne peut jamais devenir négatif. Registres › Comptes des partenaires : contrôle par catégorie (la cave contient-elle ce qui est dû aux clients ?), écarts signalés, votre part.
- Lots attribués à un client (facultatif) : quand l’un d’eux change de nature (moût → vin, tirage, flacons) ou passe dans un autre lot, Œnotrack propose de reporter le compte, à valider ou à ignorer.
- Pertes convenues au taux de chaque client (% par an du solde, au jour le jour) ; relevé imprimable par client et par période (mouvements, soldes, pertes dues, opérations et intrants des lots attribués) ; DRM : vue par client ; fin de tirage de l’AIDAC : client propriétaire des vins repris de sa fiche. Document préparatoire : il ne remplace ni la comptabilité matières ni les registres tenus pour la douane.

## 0.133.0-alpha.2 — 18/12/2026

- Menu latéral du bureau : dès l’ouverture, il s’arrête au bas de la fenêtre (avant : son bas, avec « Réduire le menu », restait sous l’écran tant que la page n’avait pas défilé) ; ses entrées défilent à l’intérieur et « Réduire le menu » reste toujours visible.

## 0.133.0-alpha.1 — 18/12/2026

- Hygiène : une ligne du plan de nettoyage ou une règle de fréquence « après chaque opération » qui cite une opération réunie avec une autre en 0.131 (par exemple « Stabilisation protéique ») vaut aussi pour l’opération gardée (« Collage »), et l’inverse. Le matériel nommé dans une opération du catalogue (bâtonnage, remontage…) est aussi compté (avant : seulement pour les opérations de base).
- Synchronisation : en choisissant un dossier qui contient déjà des données, Œnotrack dit tout de suite s’il contient le jeu d’exemple, et ne propose alors ni « Réunir » ni « Utiliser seulement les données du dossier » (avant : dit seulement après le clic).
- Titres de mouvement : une opération reliée à un titre en montre le n° dans son résumé (journal, registres, rapports), avec le n° rendu par Gamma 2 une fois le titre déposé.

## 0.132.0-alpha.1 — 18/12/2026

- Jeu d’exemple : il représente maintenant une maison fictive à deux vignobles — la maison champenoise d’origine et un chai à Saumur (Val de Loire) — avec un exemple de chaque grande fonction : vendange rouge encuvée, écoulée puis pressée, blanc sec, liquoreux par tries, cuve close, mutage, parcelle en complantation, mise en fût, emplacements de cave, remuage partiel, dégorgement détaillé, transvasage, remise en cercle, habillage et cartons, échantillons codés, dégustations et projets d’assemblage, hygiène et maintenance, audit, DRM, titres de mouvement et déclarations.
- Jeu d’exemple : les documents réglementaires expérimentaux (DRM, déclarations de tirage, titres de mouvement, remise en cercle, transvasage) y sont activés pour être essayés ; ils restent désactivés par défaut dans une base réelle. Vos données ne changent pas : le nouveau jeu s’ouvre sur un appareil neuf, ou par « Recharger le jeu d’exemple » dans Paramètres › Sauvegarde & Drive. Il s’ouvre aussi plus vite qu’avant.

## 0.131.0-alpha.1 — 18/12/2026

- Opérations réunies : « Stabilisation protéique (bentonite) » rejoint « Collage », « Ajustement du CO₂ » rejoint « Inertage et gaz dissous (azote, CO₂) », « Assemblage de millésimes » rejoint « Assemblage », « Livraison en vinaigrerie » rejoint « Prestations viniques (distillerie, vinaigrerie) » — une seule opération proposée à chaque fois, avec les champs des deux (test de stabilité protéique, CO₂ dissous avant et après, destination) ; les opérations déjà saisies gardent leur nom dans le journal ; la recherche trouve encore l’ancien nom ; un plan de vinification ou un favori qui visait l’ancienne opération mène à la nouvelle. L’électrodialyse et l’échange de cations restent deux opérations : ce sont deux techniques différentes.
- Sécurité des importations — documents déjà joints : la vérification charge maintenant le module de désarmement (avant, un PDF déjà désarmé pouvait être signalé « module de désarmement injoignable » alors que le module était disponible) ; un PDF au contenu actif trouvé parmi les documents déjà joints est désarmé sur cet appareil et noté au journal de sécurité ; sans connexion, il reste « à revérifier » au lieu d’être signalé ; les documents signalés à tort sont revérifiés seuls à l’ouverture.

## 0.130.0-alpha.1 — 17/12/2026

- Titres de mouvement Gamma 2 (document expérimental, à activer par un administrateur) : Registres › « Titres de mouvement » prépare les MVV (raisins, moûts, bourbes et lies), les DAE (vins en droits suspendus) et les DSA (droits acquittés, en France), et produit le fichier que vous déposez vous-même dans Gamma 2, rubrique « Intégration DTI+ ». Œnotrack n’envoie rien à la douane.
- Titres de mouvement : le titre se remplit depuis la cave — lot, volume, poids, appellation et cépage avec leur code de la douane, millésime, titre alcoométrique, revendication et crus dans la désignation — et les points que Gamma 2 refuserait sont listés avant le fichier. Enlèvement à la propriété : le MVV se prépare depuis une entrée de moûts.
- Titres de mouvement : lien dans les deux sens avec le journal — « Préparer le titre de mouvement » depuis une sortie de cave, une entrée de moûts ou une mise en carton, et « Enregistrer la sortie de cave » depuis un titre préparé avant le départ. Le dépôt se note avec le n° rendu par Gamma 2 ; un titre déposé est figé et se rouvre avec un motif.

## 0.129.0-alpha.1 — 17/12/2026

- Traçabilité : nouveau rapport composé de blocs — identification des lots, intrants ajoutés un à un (date, cuve, produit, n° de lot du fournisseur, DDM, quantité, dose, opérateur), intrants cumulés, raisins et moûts (n° de pesée, de marc, n° de lot des moûts), filiation des lots de vin, opérations complètes, analyses, composition, conformité, hygiène, sorties, documents. Quatre points de départ : des lots, un lot fini ou habillé, une période ou une campagne, un intrant par son n° de lot du fournisseur.
- Rapport de traçabilité : quatre modèles prêts (l’essentiel, complet, hygiène et sécurité des aliments, audit bio / Demeter) ; les blocs se cochent et s’ordonnent, et un choix s’enregistre comme modèle pour toute l’équipe.
- Rapport de traçabilité : impression, PDF, page web, tableur Excel (une feuille par bloc) et ajout aux pièces d’un audit, où il se communique comme les autres pièces. Le rapport de contenants reste à part.

## 0.128.0-alpha.1 — 17/12/2026

- « Ma journée » : chaque ligne se coche pour être écartée (« Tout cocher » par rubrique, puis « Écarter la sélection »), avec une raison proposée et modifiable — utile après un import de données anciennes. Les tâches d’hygiène et de maintenance sont clôturées, les opérations à réaliser annulées, les relevés et les ouillages reviennent quand le suivant est dû ; rien n’est supprimé.
- Seuils du suivi : chaque rappel de « Ma journée » (opérations à réaliser, relevés de fermentation, ouillages, hygiène et maintenance) peut être désactivé pour toute l’équipe.

## 0.127.0-alpha.1 — 17/12/2026

- Numéros de lots : le même numéro est accepté pour deux lots qui ne sont pas nés à la même étape (pressurage, lot de cuve, assemblage, tirage, mise en flacons…) ; il n’est refusé que deux fois à la même étape, selon la règle de codification de cette étape. Le formulaire le signale par un avis, sans bloquer.
- Synchronisation : le message « Deux lots portent le même code » ne s’affiche plus que pour deux lots créés sur deux appareils à la même étape ; un numéro déjà en double sur un appareil n’est plus signalé à chaque synchronisation.
- Cuverie : un contenant peut être masqué du plan de cave (menu « ⋯ », fiche, sélection multiple ou formulaire), pour toute l’équipe ; il reste dans les cartes, la liste et tous les formulaires. « Contenants masqués du plan » les montre et les remet.
- Contenants : le belon a son propre dessin (bac bas et large, ouvert, sur pieds). Le type « Belon » le prend d’office ; la forme « Belon » peut aussi être choisie pour tout type dans Paramètres › Contenants & couleurs.

## 0.126.0-alpha.2 — 17/12/2026

- Synchronisation : un dossier qui contient le jeu d’exemple n’est plus jamais réuni avec vos données ni repris sur l’appareil, même sur un choix exprès : Œnotrack le dit et propose de remplacer le contenu du dossier par les données de l’appareil (l’ancien contenu est gardé dans « historique ») ou de choisir un autre dossier.
- Synchronisation : le jeu d’exemple n’est plus jamais envoyé dans un dossier ni dans le fichier de synchronisation ; pour relier un dossier, réinitialisez à vide ou importez vos données d’abord.
- Synchronisation : après une réunion avec un dossier, le message rappelle comment revenir en arrière (point de restauration « Avant réunion sans version commune avec le dossier »).

## 0.126.0-alpha.1 — 16/12/2026

- Dégustation : les résultats imprimés (et le PDF) montrent les graphiques — notes du jury, profil comparé (quatre vins par graphique, avec leurs valeurs), descripteurs cités et évolution des notes de chaque lot dégusté.
- Dégustation : la fiche d’un lot fini montre ses dégustations et celles de ses lots d’origine (vins clairs, assemblage, lot de tirage ou de mise) sur une même courbe, de la cuve au flacon.
- Fiches de dégustation : un critère peut aussi s’afficher selon la revendication du vin, l’étape de la séance ou la phase du vin (moût, fermentation, vin, flacons).

## 0.125.0-alpha.1 — 16/12/2026

- Chiffrement : quand le chiffrement de l’équipe est activé, les documents déjà envoyés en clair dans le dossier relié sont chiffrés, puis leurs copies en clair mises à la corbeille du service (Google Drive, OneDrive, Dropbox ; supprimées dans un dossier de l’ordinateur ou du réseau). Les copies de la base gardées sous « historique » sont rechiffrées. L’avancement et le bilan s’affichent sous la carte du chiffrement.
- Synchronisation par fichier : un administrateur peut remplacer le contenu du fichier de synchronisation par les données de cet appareil (en tapant le nom du fichier pour confirmer). L’ancien contenu est d’abord enregistré sur cet appareil ; sans cette copie, rien n’est remplacé. Les autres appareils voient que le fichier a été remplacé et choisissent.

## 0.124.0-alpha.1 — 16/12/2026

- Synchronisation : un administrateur peut remplacer le contenu du dossier relié par les données de cet appareil (« Remplacer le contenu du dossier… », en tapant le nom du dossier pour confirmer). Une copie de l’ancien contenu est d’abord gardée dans le dossier, sous « historique » ; les autres appareils le voient et choisissent de reprendre les nouvelles données ou de les réunir avec les leurs.
- Chiffrement : après un changement du mot de passe de l’équipe, les documents déjà dans le dossier relié sont rechiffrés aussitôt avec le nouveau, avec l’avancement affiché. Coupé en route, le travail reprend à la synchronisation suivante ; un document absent de cet appareil est rechiffré par un appareil qui l’a. Un document pas encore rechiffré n’arrête plus la synchronisation.
- Synchronisation : un dossier qui contient une base remplacée avant celle de cet appareil (remise à zéro ou import plus ancien) n’est plus réuni d’office : la synchronisation attend votre choix, comme pour un remplacement plus récent.

## 0.123.0-alpha.1 — 16/12/2026

- Dégustation, graphiques des résultats : notes du jury (la note de chaque dégustateur pour chaque vin, la moyenne en trait), profil comparé par niveau (fiches simplifiées, fiches expert, ou les deux superposées pour deux vins), arômes et altérations cités en barres ; sur la fiche du lot, courbe de la note et d’un critère d’une dégustation à l’autre.
- Fiches de dégustation : un critère peut s’afficher seulement selon la valeur d’un autre critère ou la couleur du vin (« ✎ Réglages » du critère › « Afficher seulement si… »). Caché, il n’est jamais exigé ; une valeur déjà saisie est gardée.
- Dégustation › Réglages : une fiche proposée pour chaque étape (moûts, vins clairs, sur lattes…). À la création d’une séance, la fiche de son étape est proposée ; elle reste modifiable.

## 0.122.0-alpha.1 — 16/12/2026

- Dégustation : chaque dégustateur choisit sa fiche en l’ouvrant — simplifiée (quelques critères, une note et un avis, un vin à la fois : pour les vignerons) ou expert (tous les critères, les descripteurs et la note par partie : pour un panel d’œnologues). Son choix est retenu sur l’appareil ; la séance propose une fiche par défaut. Nouveaux critères : équilibre (fiche simplifiée), potentiel de garde (fiche expert).
- Fiches de dégustation personnalisables (Dégustation › Réglages) : copiez une fiche d’origine ou créez la vôtre — rubriques, critères (échelles avec vos niveaux et vos couleurs, nombres, oui / non, listes, textes), critères obligatoires, aides, notation et parties notées, arômes et altérations propres à la fiche, intensité des arômes, présentation de la fiche imprimée. Chaque élément est marqué « simplifiée et expert » ou « expert seulement » ; un aperçu montre les deux fiches. Les fiches s’exportent et s’importent d’une exploitation à l’autre.
- Le bouton « Affichage simple / Affichage détaillé » des résultats et des analyses (droit « Mode expert ») ne change plus la fiche du dégustateur.

## 0.121.0-alpha.2 — 15/12/2026

- Dégustation : « assemblage fictif » devient « projet d’assemblage » partout (sous-onglet, fiches, séances, messages, guides). Les nouveaux projets sont numérotés PA-AAAA-NNN ; les n° AF-… déjà attribués restent valables, y compris dans les fichiers du laboratoire.

## 0.121.0-alpha.1 — 15/12/2026

- Dégustation, analyses par essai : un essai d’assemblage (assemblage fictif) ou un essai de dosage reçoit ses analyses mesurées, par un échantillon codé repris du fichier du laboratoire ou saisies à la main. Œnotrack les compare aux valeurs estimées (moyenne des lots, dose visée) et signale un écart au-delà du seuil réglé pour l’équipe dans Dégustation › Réglages ; un essai de dosage au-delà du plafond de SO₂ de sa mention est signalé.
- Mode simplifié : six valeurs (TAV, sucres, acidité totale, pH, SO₂ libre et total) et une phrase en clair. Mode expert : tous les paramètres, plusieurs bulletins par essai avec leur moyenne et leur écart-type, essais côte à côte avec les notes du jury (imprimable) et lien indicatif entre les analyses et les notes.
- Au moment de décider d’un assemblage, les analyses de l’essai sont rappelées : un essai sans analyse ou avec un écart est signalé, jamais refusé, et la décision le garde en mémoire.

## 0.120.0-alpha.1 — 15/12/2026

- Dégustation, choix d’assemblage : chacun classe les essais du préféré au moins aimé et donne son avis ; le classement du jury est calculé. Une fois la séance clôturée, la personne qui a le droit « Décider d’un assemblage » retient un essai, avec son motif : l’assemblage fictif retenu est marqué « décidé », les autres sont écartés, et ses mouvements peuvent être ajoutés à « À réaliser ». « Tour suivant » prépare une nouvelle séance avec les essais gardés.
- Travail par cuve : toutes les cuves d’un lot réparti se dégustent en un geste, chacune à part ; un assemblage fictif peut prendre le vin d’une cuve précise ; la fiche d’un contenant montre ses dégustations.
- Nuancier de la couleur revu : les teintes de la famille du vin (blanc, rosé, rouge), reprise du lot et changeable dans la fiche, avec plus de nuances ; l’intensité reprend la teinte choisie, du pâle au profond.

## 0.119.0-alpha.1 — 15/12/2026

- Dégustation, accès par rôle : chaque séance a un animateur (il invite, saisit pour les invités, voit toutes les fiches et clôture) ; un dégustateur ne voit que sa fiche, puis les résultats une fois la séance clôturée. Le profil de droits donne quatre droits de dégustation : créer et animer une séance, voir les résultats de toutes les séances, décider d’un assemblage, mode expert.
- Séance guidée : un vin à la fois, pas à pas (l’œil, le nez, la bouche, l’avis, puis un récapitulatif avant d’enregistrer). « 👥 Accueil des dégustateurs » sur l’appareil de l’animateur : sans identifiants, chacun touche son nom ; avec les identifiants, un invité sans compte saisit son code de séance à six chiffres. Mode simplifié ou expert, au choix de chacun, borné par son profil. La couleur et son intensité se choisissent sur un nuancier des teintes du vin.

## 0.118.0-alpha.1 — 14/12/2026

- Export et import du catalogue des opérations : « ⬇ Exporter le catalogue » enregistre un fichier avec les opérations de l’exploitation, les réglages des opérations d’origine qui diffèrent d’Œnotrack et les formulaires personnalisés (conditions et enchaînements compris) ; « ⬆ Importer un catalogue… » montre une revue à cocher (ajoutée, remplacée, identique, refusée) avant tout changement. Équipements : seuls les types passent, les équipements choisis un par un sont rattachés à ceux du même nom.

## 0.117.0-alpha.1 — 14/12/2026

- Enchaînements d’opérations : après l’enregistrement d’une opération, un message « Ensuite : … » et « Voir la suite » proposent les opérations suivantes pour la même cuve — saisir maintenant, planifier dans « À réaliser » à J+n, ou ignorer. Réglés dans le catalogue (« Ensuite, proposer » : opération, délai, condition) ; d’origine : collage → soutirage à J+10, stabilisation protéique → soutirage à J+7, levurage → suivi de fermentation à J+1, sulfitage → prélèvement d’échantillons à J+2.
- « Débourbage à froid » masqué : c’est la même opération que « Débourbage », dont le formulaire garde la température du moût (une base où il a déjà servi le garde affiché ; il se réaffiche dans le catalogue).

## 0.116.0-alpha.1 — 14/12/2026

- Champs conditionnels : dans « ⚙ Personnaliser ce formulaire », un champ ajouté ou un champ standard non indispensable peut n’être affiché que si une condition est remplie — valeur d’un autre champ (rempli, égal, l’un de, au-dessus, coché…), couleur, phase ou revendication du vin de la cuve choisie ; toutes les conditions ou au moins une. Un champ caché par sa condition n’est jamais exigé, une valeur déjà saisie est gardée.

## 0.115.0-alpha.1 — 14/12/2026

- « ⚙ Personnaliser ce formulaire » sur la mise en flacons, le mutage, l’encuvage, l’écoulage et le pressurage des marcs, la cuve close et le suivi du levain : champs affichés, repliés ou masqués, obligatoires, valeurs par défaut et champs personnalisés, comme les autres opérations ; les champs indispensables restent toujours affichés.
- Champ « Équipements utilisés » ajouté au froid et au chauffage, au tirage, au dégorgement et à la mise en flacons, replié par défaut (ouvert dès qu’un équipement est choisi) : froid et thermorégulation, tirage et remuage, dégorgement et habillage proposés d’origine, réglables dans le catalogue (la mise en flacons : dans son formulaire personnalisé).

## 0.114.0-alpha.1 — 14/12/2026

- Équipements proposés selon l’opération : chaque opération du catalogue reçoit ses types d’équipement et ses équipements choisis un par un (d’origine : pompes, tuyaux et raccords pour les mouvements, filtration pour les filtrations) ; le formulaire ne propose plus qu’eux, les autres restant accessibles dans « Autres équipements », replié.
- Créer une opération sur quinze comportements au lieu de sept : soutirage, débourbage, assemblage, jaugeage, réception de vin, préparation, dégorgement et sortie de flacons sur lattes s’ajoutent ; le groupe est proposé selon le comportement.
- Les pertes des opérations de clarification (filtration, concentration, désalcoolisation…) s’appellent désormais « Pertes ».

## 0.113.0-alpha.1 — 14/12/2026

- Lot 5 de l’audit des opérations : 27 opérations ajoutées au catalogue, chacune avec son formulaire d’origine — avant fermentation (tri de la vendange, macération pelliculaire, stabulation sur bourbes, hyperoxygénation, macération de raisins blancs, cryoextraction), concentration du moût et désalcoolisation (eau ou alcool retirés enregistrés comme une perte typée), fermentation (aération, refroidissement, reprise de fermentation, co-inoculation), élevage (élevage sur lies, cliquage, élevage oxydatif, ajustement du CO₂), corrections et stabilisation (charbon, cuivre, stabilisation microbiologique, flash-pasteurisation, tanisage, gomme arabique, réduction de l’acidité volatile) et sorties de cave (destruction, vinaigrerie, consommation interne, envoi en prestation) ; masquées par défaut, proposées une fois d’après les types de vins du Vignoble.

## 0.112.0-alpha.1 — 14/12/2026

- Au dégorgement, le plafond de SO₂ total suit la teneur en sucre du vin fini (dosage, donc mention) et les labels du lot : Demeter 70 mg/L sous 12 g/L et 100 mg/L au-delà, Biodyvin 96 puis 104 mg/L au-delà de 15 g/L, bio européen 155 mg/L, sinon 185 mg/L (règlement (UE) 2019/934) ; le plafond retenu est affiché sous la liqueur et l’alerte s’y réfère.

## 0.111.0-alpha.1 — 14/12/2026

- Fiche de fonte imprimable : « 🖨 Fiche » sur la ligne d’une liqueur de tirage, d’expédition ou de chaptalisation — recette et quantités (titre, sucre ou MCR, vin de fonte, cuve), lots des ingrédients et cases de signature de l’opérateur et du vérificateur.
- Registres › Bilan matière : section « Liqueurs » à part du vin — stock au début, fontes (vin de fonte, sucre, MCR), liqueur versée au tirage, au dégorgement et à l’enrichissement, vidées ou écarts de mesure, stock à la fin, par type de liqueur ; aussi en registre exportable « Bilan des liqueurs ».
- Paramètres › Calculs œnologiques › « Liqueurs : valeurs proposées » : sucres du MCR, titre de la liqueur d’expédition et dosage proposé pour chaque mention, communs à l’équipe ; au dégorgement, « Mention visée » écrit le dosage réglé. L’alerte de date limite d’enrichissement est retirée.

## 0.110.0-alpha.1 — 14/12/2026

- Dégorgement › Liqueurs d’expédition : formulaire propre (étude des liqueurs) — base sucrée saccharose ou moût concentré rectifié (MCR), vin de réserve et son TAV, SO₂ et intrants autorisés, distillat de vin signalé, cuve de stockage ; titre, base et TAV de la liqueur gardés et montrés dans la liste avec son SO₂ ; elle n’est plus proposée dans les préparations des Tirages.
- Dégorgement : le titre de la liqueur choisie est repris, le sucre résiduel du vin (dernière analyse) est déduit — la liqueur n’apporte que la différence avec le dosage —, la mention proposée tient compte de la tolérance de ± 3 g/L ; effets de la liqueur (TAV, SO₂ total prévu) et alertes : hausse de TAV au-delà de 0,5 % vol, SO₂ total au-delà de 185 mg/L, volume ajouté de la formule du cahier des charges AOC Champagne.
- Liqueur de chaptalisation (Vinification › Opérations & Assemblages › Liqueurs de chaptalisation) : liqueur de moût (600 ou 700 g/L) ou de vin (500 ou 613,5 g/L) selon les tables, sucre calculé d’après les sucres du moût, cuve de stockage ; l’enrichissement ne prend plus qu’une liqueur de chaptalisation, calcule la quantité (saccharose, liqueur de moût préparée dans la cuve, liqueur en cuve, MCR), le volume final et « ⤒ Reporter dans la saisie » ; alertes : zone viticole, 13 % vol après prise de mousse et 1,12 % de volume par % vol en Champagne, date limite ; registre d’enrichissement juste (méthode, titre, liqueur versée, volume final).

## 0.109.0-alpha.1 — 13/12/2026

- Tirages › Préparer › « ＋ Fonte de liqueur » revue (étude des liqueurs) : le besoin vient d’une cuvée prévue d’un chantier (ou du vin et du point de tirage) et compte la liqueur du levain ; le titre et le volume donnent le sucre et le vin de fonte (volume = vin + sucre × 0,6329 L/kg) ; le sucre choisi (produit et lot du fournisseur) devient une ligne d’intrant, sans double saisie ; masse volumique facultative en g/mL à 20 °C, comparée à celle attendue ; alertes : hausse de TAV de la cuvée au-delà de 1,5 % vol, hausse de volume au-delà de 1,12 % par % vol en Champagne, vin de fonte d’une autre appellation, fonte incohérente.
- Liqueurs stockées en cuve : une liqueur peut occuper une cuve vide, dessinée sur le plan et les cartes avec son volume restant et son titre ; la cuve ne reçoit pas de vin tant qu’il en reste, la capacité est contrôlée, chaque prise retire du volume et une prise au-delà du restant est refusée ; « Vider / transférer… » termine la liqueur ou la change de cuve. Les liqueurs déjà enregistrées restent sans cuve.
- Le titre de la liqueur est gardé et repris : correction de la mixtion avec le titre de la liqueur réellement versée (dilution comprise), liste des préparations avec titre et cuve ; la liqueur et le levain versés dans une cuve de mixtion comptent au bilan matière et leur revendication est contrôlée (confirmation avant un déclassement) ; le SO₂ d’une liqueur analysée vient de sa dernière analyse ; la déclaration préalable de tirage compte aussi le sucre de la liqueur du levain.

## 0.108.0-alpha.2 — 13/12/2026

- Écran de connexion : « Changer d’utilisateur » fonctionne de nouveau quand l’appareil a la clé d’accès de la personne (empreinte, visage ou code PIN) — l’écran demande maintenant l’identifiant de l’autre personne au lieu de reproposer l’empreinte de la même ; sur l’écran de connexion, le nom de la personne proposée est affiché, avec « Changer d’utilisateur » pour qu’une autre personne s’identifie.

## 0.108.0-alpha.1 — 13/12/2026

- Analyses › « Échantillons » : chaque prélèvement reçoit un code (EC26-0001, EC26-0002…) — d’une cuve, d’un lot ou d’une préparation (liqueur, levain), un ou plusieurs à la fois, aussi depuis la sélection de la Cuverie. Étiquettes à QR code (le QR ne contient que le code), feuille d’envoi au laboratoire, suivi « prélevé », « envoyé », « résultats reçus ».
- Import du fichier du laboratoire : quand le laboratoire reprend le code dans la référence du client, chaque résultat retrouve seul sa cuve, son lot ou sa préparation et la date du prélèvement ; le n° de l’échantillon au laboratoire et le n° du dossier sont gardés. Les préparations (liqueurs, levains) peuvent désormais être analysées.
- Revue avant d’enregistrer : un résultat déjà importé (même n° du laboratoire, ou mêmes valeurs à la même date) est signalé et décoché, jamais remplacé ; un libellé que le laboratoire écrit autrement se rattache à l’un de vos paramètres, se crée ou s’ignore, et le choix est retenu pour les fichiers suivants.
- Fichier qu’Œnotrack ne lit pas seul : « Indiquer les colonnes… » (n° de l’échantillon, référence, paramètre, résultat, unité, date) ; ces colonnes sont retenues pour ce laboratoire et reprises à chaque import. Réglages : Analyses › ⚙ Réglages › « Fichiers des laboratoires ».

## 0.107.0-alpha.1 — 13/12/2026

- « Ma journée » remplace « À faire » : bouton de la barre du bas au téléphone, entrée sous « ＋ Opération » dans le menu de gauche au bureau. Ce qui est à faire aujourd’hui y est listé ligne par ligne, les urgences d’abord : opérations prévues pour aujourd’hui ou en retard, cuves en fermentation qui attendent leur relevé, fûts et foudres à ouiller, tâches d’hygiène, de maintenance et vérifications du matériel. Ce que signalent les autres modules (opérations à vérifier, intrants périmés…) reste en bas.
- Depuis chaque ligne, la saisie se fait directement : « ✓ Valider… » ouvre l’opération prévue avec ses valeurs, « ＋ Relevé » le relevé de la cuve, « ⤓ Ouiller » l’ouillage du fût, « Enregistrer » l’entrée d’hygiène ou l’intervention de maintenance ; la ligne disparaît une fois saisie. « ＋ Relevés de ces cuves » saisit toutes les cuves en fermentation en un seul formulaire.
- Seuils réglables pour toute l’équipe, dans Paramètres › Calculs œnologiques : relevé de fermentation tous les n jours, ouillage tous les n jours et retard, âge des analyses, remplissage « à compléter » et « plein ». Ils règlent aussi les couleurs des pastilles de suivi du plan et des cartes.
- Rien d’autre n’est enregistré dans la base que les seuils : une version antérieure les garde et ouvre la même base sans rien perdre.

## 0.106.0-alpha.1 — 13/12/2026

- Cuverie › « 🌡 Fermentations » : toutes les cuves en fermentation alcoolique sur un même écran, les plus inquiétantes d’abord — arrêtée, lente, relevés insuffisants, dernier relevé ancien, puis active et densité de fin atteinte. Chaque cuve montre la petite courbe de densité de ses quatorze derniers jours, la dernière densité et la dernière température, l’âge du relevé et la vitesse de baisse. « ＋ Relevés de ces cuves » ouvre la saisie des relevés de toutes les cuves montrées en un seul formulaire ; le sous-onglet porte le nombre de cuves à surveiller.
- Plan de cave et cartes : « Suivi », dans « 🎨 Affichage et légende », ajoute à chaque contenant une pastille de couleur selon un thème — remplissage, jours depuis le dernier ouillage ou remplissage, état de la fermentation, tâches d’hygiène, âge de la dernière analyse, volume réservé par un assemblage fictif. La légende compte les contenants de chaque couleur. Le choix est gardé sur cet appareil ; les couleurs du vin (contour, intérieur, motif) ne changent pas.
- Scanner des étiquettes QR : « Plusieurs à la suite » lit les étiquettes l’une après l’autre et ajoute chaque contenant à une liste (une étiquette restée devant l’appareil photo n’est comptée qu’une fois ; le téléphone vibre à chaque ajout). « Choisir l’opération pour ces contenants » en fait la sélection de la Cuverie, prête pour une saisie sur tous. Le nom d’une cuve tapé à la main s’ajoute de même.
- Inspiré de l’étude des logiciels concurrents (lot A, le chai sur téléphone) ; rien de nouveau n’est enregistré dans la base : une version antérieure ouvre la même base sans rien perdre.

## 0.105.0-alpha.1 — 13/12/2026

- Réception de vin en flacons : « Nature du vin reçu » propose désormais des flacons de tout format, ligne par ligne — un format, un nombre et un état : sur lattes, sur pointes (remués), dégorgés, ou mis en flacons pour les vins tranquilles et doux. Les formats proposés suivent l’état : formats de tirage (du quart au nabuchodonosor) pour les effervescents, formats et conditionnements de la mise (bag-in-box, fûts, kegs, les vôtres) pour les vins mis en flacons.
- Les flacons dégorgés ou mis en flacons reçus forment aussitôt un lot fini, comme un dégorgement ou une mise : habillage, mise en carton et DRM des flacons finis (dosage ou DDM facultatifs). Les flacons sur lattes et sur pointes restent dans le lot, par format et par état ; la DRM compte chaque flacon reçu à sa contenance réelle (avant : 75 cL pour toute bouteille reçue).
- Sorties et inventaire des lots finis : la casse, le prélèvement, la vente ou cession et la destruction se saisissent aussi sur des flacons dégorgés ou mis en flacons (« Flacons concernés » : lot de tirage ou lot fini), dans la limite des flacons non habillés. L’inventaire de la Cave compte aussi les lots finis : seuls les écarts sont enregistrés.
- Vocabulaire : « flacons » remplace « bouteilles » dans toute l’application, puisqu’un lot peut être en magnums, en demies, en bag-in-box ou en fûts — « Mise en flacons », « Tirage & flacons », « Inventaire des flacons », « Flacons écartés »… Les libellés d’origine encore en place dans vos listes (catalogue des opérations, stades) sont renommés une seule fois ; un libellé que vous avez changé est gardé. Les textes réglementaires (DRM, déclarations), les noms de formats (« Bouteille (75 cL) ») et l’« équivalent bouteilles » ne changent pas.

## 0.104.0-alpha.1 — 12/12/2026

- Opérations, sixième lot de l’audit, seconde partie (bouteilles) : le dégorgement compte désormais les bouteilles écartées, motif par motif — couleuses, manque de pression, dépôt resté, défaut du col, cassées au dégorgement, autre motif à préciser. Elles sortent du stock sans entrer dans le lot fini, et la DRM les range dans les autres sorties (classement à vérifier).
- Liqueur par bouteille : avec le titre de la liqueur d’expédition, le dosage donne le volume de liqueur par bouteille et le volume total à préparer (ou l’inverse : le volume par bouteille donne le dosage). « ⤒ Reporter le volume » l’écrit dans la liqueur utilisée.
- « ✓ Valider et lot suivant » : au dégorgement et à la mise en bouteille, ce bouton enregistre le lot puis rouvre le formulaire pour le suivant, avec les réglages gardés (date, opérateurs, liqueur, dosage, matières sèches ; chantier, bouchage, filtration, gaz et formats pour une mise).
- Transvasage : nouvelle opération du Dégorgement. Les bouteilles de la prise de mousse sont dégorgées, puis le vin est transvasé vers un autre format (quarts, demies, grands formats) ; le lot fini reçoit les flacons remplis. Le formulaire rappelle les formats permis par le cahier des charges de l’appellation (relevés dans quinze cahiers : Champagne, crémants, Vouvray, Saumur, Touraine…) et signale un format ou une température de remplissage hors du cahier, sans rien refuser. Dégorgement › Transvasage tient le registre de transvasement, imprimable.
- Déclaration de transvasement : document expérimental, à activer dans Paramètres › Documents expérimentaux. En Champagne, le cahier des charges la demande à l’organisme de défense et de gestion au plus tard 48 heures après la fin de l’opération : elle se prépare depuis les transvasages réalisés, s’imprime, se marque déposée et se rouvre avec un motif.
- Inventaire des bouteilles : Cave › Bouteilles › « 📋 Inventaire » liste chaque tas (lot, format, état, emplacement) avec le nombre attendu ; vous saisissez le nombre compté. Seuls les écarts sont enregistrés : des bouteilles qui manquent à un emplacement et se retrouvent à un autre deviennent un déplacement, le reste un manquant ou un excédent. La feuille d’inventaire s’imprime pour la cave.
- Mise en bouteille, conditionnements : en plus des bouteilles, une mise compte des bag-in-box (3, 5 et 10 L) et des fûts ou kegs (20 et 30 L). Mise en bouteille › ⚙ Réglages permet de masquer ceux que vous n’utilisez pas et d’ajouter les vôtres, avec leur contenance.
- Bilan des bouteilles (Registres) : la casse, les bouteilles écartées, les prélèvements, les ventes sur lattes, les remises en cercle et les écarts d’inventaire comptent désormais dans le bilan — avant, ils y apparaissaient comme un écart.

## 0.103.0-alpha.2 — 12/12/2026

- Synchronisation, correction : quand le contenu du dossier partagé a été remplacé depuis un autre appareil (base remise à zéro ou sauvegarde importée, puis nouvelles données), un appareil resté sur les anciennes données ne les réunit plus d’office avec les nouvelles. La synchronisation se met en attente et un bandeau, sur tous les écrans, propose « Reprendre les données du dossier » (un point de restauration de l’appareil est gardé avant) ou « Réunir quand même avec cet appareil ». Tant que vous n’avez pas choisi, rien n’est envoyé ni reçu.
- Jeu d’exemple : un appareil déjà synchronisé qui se retrouve avec le jeu d’exemple (base de l’appareil perdue, par exemple) ne l’envoie plus dans le dossier et ne le réunit plus avec vos données : la même question est posée.
- Synchronisation après une longue absence : un appareil resté plusieurs jours sans synchroniser retrouve désormais la dernière version qu’il a vue du dossier, même si un autre appareil a beaucoup écrit entre-temps. Avant, au-delà de vingt envois de l’autre appareil, les deux bases étaient réunies « sans version commune » : des éléments identiques arrivaient en nombre au journal des conflits.
- Téléphone et tablette en portrait : l’encadré qui propose d’enregistrer un nettoyage après une opération reste désormais au-dessus de la barre du bas ; il la recouvrait.

## 0.103.0-alpha.1 — 12/12/2026

- Opérations, sixième lot de l’audit (bouteilles) : les bouteilles d’un lot de tirage sont désormais suivies par quantité. Un remuage, une mise sur lattes, une mise sur pointes, un poignettage ou un contrôle de prise de mousse porte sur un nombre de bouteilles — tout le lot si le nombre est laissé vide. La Cave montre pour chaque lot combien de bouteilles sont sur lattes et combien sont sur pointes.
- Emplacements de cave : Cave › Emplacements décrit la cave niveau par niveau — cave, galerie, travée, pile, caisse-palette — avec une capacité facultative, et « ＋ Plusieurs emplacements » crée une série numérotée. Un tirage, une réception de bouteilles, une étape de cave ou un « Déplacement de bouteilles » indique où les bouteilles sont rangées. L’emplacement n’est jamais obligatoire.
- Dégorgement : seules les bouteilles sur pointes se dégorgent. Le formulaire propose leur nombre et dit combien ne sont pas encore remuées ; le remuage se saisit d’abord.
- Plusieurs lots en une saisie : « ＋ Autre lot » dans une étape de cave, une casse, un prélèvement ou une vente sur lattes enregistre la même opération sur plusieurs lots de bouteilles, ensemble.
- Sorties de bouteilles sur lattes : « Prélèvement de bouteilles » (dégustation, laboratoire, œnothèque) et « Vente ou cession sur lattes » (destinataire, document d’accompagnement) s’ajoutent à la casse. Elles sortent du stock avec leur vrai motif, dans les registres comme dans la DRM.
- Remise en cercle : des bouteilles sur lattes, sur pointes ou dégorgées sont vidées et le vin est remis en cuve dans un nouveau lot, relié à ses lots d’origine. Cave › Remise en cercle prépare aussi la déclaration préalable à l’organisme de contrôle : 48 heures avant l’opération selon les cahiers des charges lus (Champagne, Crémant d’Alsace, Crémant et Clairette de Die, Crémant de Limoux, Limoux, Vouvray, Vin de Savoie, IGP Lorraine), avec les rubriques du formulaire de l’AIDAC. C’est un document expérimental : un administrateur l’active dans Paramètres › Documents expérimentaux.

## 0.102.0-alpha.1 — 12/12/2026

- Opérations, quatrième lot de l’audit : un transfert, un soutirage ou un débourbage (mise en fût, ouillage, relogement) se saisit désormais en plusieurs mouvements dans le même formulaire. Sous le premier mouvement, « ＋ Autre destination » envoie la même cuve vers un autre contenant, « ＋ Autre source » vide un autre contenant vers la même destination, et « ＋ Autre mouvement » ajoute un mouvement indépendant (soutirages en série). « ＋ Plusieurs destinations… » et « ＋ Plusieurs sources… » ajoutent d’un coup tous les contenants cochés. Depuis la sélection multiple de la Cuverie : « Transfert vers ces contenants » et « Soutirage de ces contenants vers une cuve ».
- Volumes proposés : chaque contenant de destination reçoit sa place libre, dans l’ordre des lignes, tant que la source le permet. « ⤒ Remplir chaque contenant » recalcule tous les volumes, « ⤒ » remplit une seule ligne, et une pastille dit ce qui reste dans chaque source. Les volumes restent modifiables. Un mouvement est enregistré par ligne, tous ensemble ou aucun ; ils se corrigent, s’annulent et s’impriment en une fois. Quand plusieurs lots arrivent dans la même cuve, la réunion en un seul lot n’est proposée qu’une fois pour cette cuve.
- Filtration, centrifugation, stabilisation par le froid : « Contenant de destination (facultatif) » envoie le vin traité dans une autre cuve — tout le contenu, ou le volume indiqué. Le transfert est enregistré avec l’opération et la suit quand elle est corrigée ou supprimée.
- Assemblage : « ＋ Répartir dans une autre cuve » répartit le lot assemblé dans plusieurs cuves. Le reste demeure dans la cuve de destination et le lot est le même partout.
- Lies et bourbes : chaque perte d’un soutirage, d’un débourbage, d’un transfert, d’une filtration ou d’un assemblage peut être récupérée dans un contenant au lieu de quitter la cave (« Récupérer dans… »), y compris dans la cuve soutirée elle-même. Une cuve à lies ne contient qu’un seul lot de lies (code proposé LI suivi de l’année, modifiable) : les lies qui y arrivent ensuite le rejoignent. Ce lot garde la trace des lots dont viennent les lies ; il se filtre, se transfère ou part en distillerie comme un autre lot.
- Une opération créée par une autre (transfert lié, lies récupérées) porte la pastille « ↳ liée » dans le journal : elle se consulte, et se corrige ou se supprime depuis son opération d’origine.
- Vocabulaire : dans les formulaires et les messages, « portion » est remplacé par « cuve » — « Cuve source », « Cuve concernée », « Stock de la cuve »… Rien ne change dans vos données.

## 0.101.0-alpha.1 — 11/12/2026

- Impression des plans : le plan de vinification, le plan de nettoyage et le plan de maintenance ont désormais la même « Mise en page » — papier A4 ou A3, en portrait ou en paysage, ou affiche en plusieurs feuilles A4. L’aperçu montre par des tirets où commence chaque feuille.
- Nombre de feuilles ou taille du texte : « Tenir sur un nombre de feuilles » ajuste la taille du texte pour que le plan tienne sur le nombre de feuilles choisi (boutons − et ＋) ; « Régler la taille du texte » la fixe à la main. Un texte devenu petit est signalé, sans rien empêcher.
- Affiche : 2, 4, 6 ou 9 feuilles A4 qui se recouvrent de 10 mm, avec les traits de coupe, les tirets du recouvrement et le repère de chaque feuille (ligne et colonne). Œnotrack choisit la disposition des feuilles qui donne le plus grand texte.
- Couleurs des impressions : couleurs de la charte, noir et blanc ou contrasté, avec une couleur d’accent au choix. Le réglage est gardé pour chaque type de plan et sert à toute l’équipe : qui peut modifier le plan l’enregistre, les autres l’ajustent pour une impression.
- Impression directe : plus de page blanche à la fin quand la dernière feuille est pleine.

## 0.100.0-alpha.1 — 11/12/2026

- Documents joints : quand un document ne peut pas être enregistré, Œnotrack dit désormais la vraie cause — place qui manque (avec la place utilisée et accordée par le navigateur), rangement du navigateur qui ne répond pas, fichier devenu illisible, coffre fermé — au lieu du message unique « stockage indisponible ou plein ». Quand le rangement du navigateur a été refermé, il est rouvert et l’enregistrement est retenté de lui-même.
- Documents « à la demande » : avec un dossier relié (Google Drive, OneDrive, Dropbox, dossier de l’ordinateur ou du réseau), la copie locale d’un document déjà envoyé dans ce dossier peut être libérée. Le document reste listé (« ☁ en ligne ») et se télécharge à l’ouverture. Quand la place manque, Œnotrack libère de lui-même les versions archivées, puis les documents les moins ouverts.
- Paramètres › Sauvegarde & Drive › Documents joints : « Place prise par les documents sur cet appareil », avec « Libérer les versions archivées », « Libérer tout ce qui est déjà dans le dossier » et « Tout remettre sur cet appareil ».
- Toujours gardés sur l’appareil : les FDS en vigueur, les documents épinglés « Garder ici » et ceux qui ne sont pas encore dans le dossier. Avant de se déconnecter du dossier, d’en changer ou de changer le mot de passe de l’équipe, les documents qui ne sont plus que dans le dossier sont d’abord remis sur l’appareil.

## 0.99.0-alpha.2 — 11/12/2026

- Fiches techniques et FDS : quand un document est déposé depuis la fiche ouverte d’un produit, les pictogrammes de danger et les protections individuelles lus dans le document sont désormais cochés dans le formulaire, et la rubrique « Sécurité (FDS) » s’ouvre. Avant, ils arrivaient bien sur la fiche mais restaient décochés à l’écran, et « Enregistrer » les effaçait. Même correction pour les produits d’hygiène (concentration, pictogrammes, protections) et de maintenance.
- Pictogrammes et protections déjà cochés sur une fiche : ceux d’un nouveau document s’y ajoutent d’office (rien n’est retiré), au lieu de rester décochés dans la revue du dépôt.
- Intrants : les champs « Allergènes : précisions » et « Utilisation en bio : précisions » sont retirés du formulaire et ne sont plus proposés à l’import d’une FT ou d’une FDS — les allergènes se cochent et le bio se règle par Oui ou Non dans « Allergènes & revendications ». Un texte déjà enregistré reste lisible dans cette rubrique et peut être retiré.
- Lecture des PDF : un mot que le document écrit en plusieurs morceaux (lettres accentuées détachées, comme « s é v è re ») est recollé.

## 0.99.0-alpha.1 — 11/12/2026

- Opérations, troisième lot de l’audit : la même opération se saisit désormais dans plusieurs contenants depuis son formulaire habituel. Sous le premier contenant, « ＋ Autre contenant » ajoute une ligne par contenant, et « ＋ Tous les contenants de ce lot » ajoute d’un coup tous ceux d’un lot réparti. C’est possible pour les ajouts d’intrants, les relevés, les traitements par le froid, les filtrations, les jaugeages et les sorties, depuis « ＋ Opération », le menu d’une cuve ou la sélection multiple de la Cuverie. Une opération est enregistrée par contenant, toutes ensemble, et elles restent reliées dans le journal.
- Plusieurs contenants, valeurs de chacun : les quantités d’intrants sont calculées pour chaque contenant à la même dose (au prorata de son volume) ou à la même quantité, au choix pour chaque produit, et restent modifiables ligne par ligne ; plusieurs produits sont possibles. Les relevés se saisissent par contenant (densité, température, volume jaugé ou sorti, pertes, nombres du formulaire). « ✎ Détail » ouvre le formulaire complet d’un contenant pour y changer n’importe quel champ : ces valeurs propres ne suivent plus le premier contenant, et « ↺ » les lui rend. Les champs personnalisés du formulaire s’appliquent à chaque contenant.
- Saisie groupée : la sélection multiple de la Cuverie ouvre maintenant ce même formulaire, et « Corriger le groupe » ou « Valider le groupe… » aussi. « 📋 Planifier » crée une opération à réaliser par contenant. Le changement de stade garde son tableau par lot.
- Inventaire de cave : « 📋 Inventaire » dans la Cuverie (ou « Inventaire de ces contenants » dans la sélection multiple) liste chaque contenant avec son volume attendu ; saisissez les volumes mesurés. Seuls les contenants en écart reçoivent un jaugeage, réunis dans le journal sous « Inventaire de cave ». Une feuille d’inventaire à remplir s’imprime pour le chai.
- Bandeau supérieur : quand la place manque (long nom d’opérateur, état de la synchronisation, fenêtre étroite), ses éléments passent à la ligne au lieu d’être coupés à droite ; la page ne défile plus jamais en largeur.

## 0.98.0-alpha.1 — 11/12/2026

- Assemblages fictifs : dans Dégustation, composez un essai d’assemblage à partir des lots de la cave, sans rien déplacer. Les parts se saisissent en pourcentages ou en millilitres d’éprouvette (Œnotrack en déduit les pourcentages). Chaque essai montre sa composition calculée (cépages, millésimes, crus, revendication retenue), ses analyses estimées d’après les dernières analyses de chaque lot, le volume réalisable et le nombre de bouteilles réalisables.
- Volumes réservés : dès qu’un assemblage fictif a un volume à assembler, les volumes de ses lots lui sont réservés — un autre assemblage fictif ne peut pas les reprendre, et le refus dit combien il reste et quel essai les tient. Modifier l’essai, l’écarter ou le marquer réalisé libère ces volumes ; la fiche de chaque lot rappelle ce qui est réservé.
- Plan des mouvements : pour l’essai retenu, indiquez le volume et la cuve d’assemblage — Œnotrack calcule les transferts à faire, les voyages de citerne depuis un autre site et leur ordre : la revendication la plus exigeante d’abord, puis les meilleures fractions, puis les vins les plus clairs, avec un nettoyage du matériel quand l’ordre ne peut pas l’éviter. Le plan s’imprime avec une case « Fait » par étape et s’ajoute en un geste aux opérations à réaliser.
- Dégustation des essais : les assemblages fictifs en cours sont proposés à l’étape « Essais d’assemblage », ou créés sur place ; la recette dégustée est gardée avec la dégustation, même si l’essai change ensuite. Essais de dosage : chaque échantillon porte sa dose en g/L — Œnotrack écrit la mention (brut nature, extra brut, brut…), la liqueur à ajouter par bouteille quand son titre est connu, et l’ordre attendu d’un classement du moins dosé au plus dosé.
- Corrections : au téléphone, le guide « Déguster et comparer les vins » montre de nouveau sa première étape ; l’assistant « Comment faire ? » reçoit de nouveau toute la documentation.

## 0.97.0-alpha.1 — 11/12/2026

- Dégustation : nouveau module pour noter les vins à chaque étape — moûts à la réception, suivi de fermentation, vins clairs, essais d’assemblage, élevage, vins sur lattes, essais de dosage, bouteilles finies, achats. Une note et un mot suffisent ; la fiche complète décrit l’œil, le nez et la bouche par des échelles à un geste, les arômes et les altérations à cocher par famille, et la note sur 20 (œil, nez, bouche, harmonie). On déguste seul ou à plusieurs, à l’aveugle si besoin : Œnotrack tire les codes au sort, imprime les fiches à remplir, et chacun peut aussi saisir sur son appareil.
- Dégustation, comparaisons : les résultats d’une séance donnent la note moyenne de chaque vin, un profil comparé, les descripteurs cités, et disent si les vins sont notés différemment (analyse de variance, test de Friedman, test Q de Cochran, accord entre dégustateurs). Les essais comparatifs — triangulaire, duo-trio, par paires, 3-AFC, tétrade, 2 sur 5, A – non A, préférence — et les classements ont leur plan de présentation tiré au sort, leurs feuilles de réponse et leur conclusion chiffrée ; un calculateur traite aussi un essai fait ailleurs et dit combien de dégustateurs réunir.
- Dégustation, au fil du travail : « Déguster » depuis la fiche d’un lot ou le menu d’une cuve, dégustations du lot rappelées sur sa fiche, registre « Dégustations », et réglages pour retirer les étapes, les critères, les familles d’arômes ou d’altérations dont vous ne vous servez pas. L’opération « Dégustation » du catalogue ouvre désormais ce module.
- Navigation : les Analyses et la Dégustation forment l’espace « Analyses & dégustation », placé après la vinification ; l’Hygiène et les Équipements forment l’espace « Hygiène & matériel » ; « Intrants & Stocks » devient une entrée à part. L’espace « Qualité & stocks » disparaît ; aucun module ne change de nom ni de contenu.
- Mode sombre : dans les rapports et les fiches à imprimer (informations légales, rapports, fiches d’enregistrement), les encadrés, le texte secondaire et les bordures restent lisibles — une feuille s’affiche toujours aux couleurs du papier, comme elle s’imprime.
- Contenants : le type « Belon » est proposé d’origine (dessin de cuve verticale) ; il s’ajoute une fois aux bases existantes.

## 0.96.0-alpha.1 — 10/12/2026

- Opérations, deuxième lot de l’audit : chaque opération a désormais son propre formulaire, avec les relevés de la pratique — durée, volume remonté et aération d’un remontage ; mode d’un pigeage ou d’un bâtonnage ; seuil, turbidité et test d’intégrité d’une filtration ; méthode et test de stabilité d’une stabilisation tartrique ; gaz, mode et oxygène dissous d’un inertage ; document d’accompagnement, transporteur, immatriculation et TAV d’une expédition ; méthode et bouteilles écartées d’un dégorgement ; méthode et programme d’un remuage… Les relevés les moins courants sont rangés dans « Plus de relevés », et les champs sans objet (densité d’une dégustation ou d’un bâtonnage) sont masqués.
- Durées : une durée se saisit avec son unité (minutes, heures ou jours selon l’opération) ; les opérations longues (macération, stabilisation par le froid, micro-oxygénation…) ont aussi leurs dates de début et de fin. Collage et stabilisation protéique : la date de soutirage prévue propose « Planifier le soutirage à cette date » — le soutirage rejoint la liste « À réaliser » si la case reste cochée.
- Tout reste réglable dans Paramètres › Opérations › Formulaire : un formulaire que vous aviez déjà personnalisé n’est pas modifié ; « Rétablir l’origine » revient au formulaire d’origine de l’opération, et « ＋ Champs d’origine » ajoute ceux qui manquent à un formulaire personnalisé. Vos propres champs peuvent aussi être une durée avec son unité, être repliés, ou proposer de planifier une opération.

## 0.95.0-alpha.2 — 10/12/2026

- Opérations, premier lot de l’audit : plusieurs opérations changent de nom pour dire exactement ce qu’elles font — « Réception de vin » (avant : « Entrée de vin »), « Réception de moûts » (avant : « Entrée de moûts »), « Stabilisation tartrique par le froid » (avant : « Passage au froid »), « Stabilisation tartrique par additif (CMC, polyaspartate…) », « Stabilisation tartrique par échangeurs de cations », « Dégustation », « Suivi d’élevage en fût », « Nutrition des levures », « Ajout d’intrants ou d’auxiliaires technologiques », « Tirage », « Préparation (levain, liqueur) », « Expédition de vin en vrac ». Seuls les noms encore d’origine changent : un nom que vous avez réglé est gardé, et l’historique reste lisible.
- « Acidification » et « Désacidification » sont désormais deux opérations. Les opérations déjà enregistrées sous « Acidification / désacidification » se lisent « Acidification » : leurs produits restent affichés. Une alerte, sans blocage, signale un lot qui a déjà reçu la pratique opposée ou un enrichissement (règle à vérifier dans les textes).
- « Reprise de stock (externes) » et « Morceaux de bois de chêne » ne sont plus proposées : la « Réception de vin » demande l’origine du vin (achat ou vin d’un partenaire, retour d’un stockage extérieur, stock de départ — le partenaire n’est obligatoire que pour un achat), et le bois se saisit comme un ajout d’auxiliaire technologique. Les opérations déjà enregistrées gardent leur nom.
- Les opérations sont rangées dans trois nouveaux groupes, « Mouvements de vin » (transfert, soutirage, mise en fût, ouillage), « Contrôles & mesures » (jaugeage, dégustation, changement de stade) et « Entrées & stock » ; « Assemblage & stock » devient « Assemblages & réserve ».
- Chaque opération connaît les phases du vin où elle s’applique (moût, fermentation, vin, bouteilles) : le menu d’une cuve ou d’un lot ne propose d’abord que les opérations de la phase du lot, « Opérations des autres phases » montre les autres, et le choix « Nouvelle opération » se filtre par phase. Une opération choisie pour un lot d’une autre phase est signalée, jamais refusée. Les phases se règlent dans le catalogue des opérations.
- « Écoulage » et « Pressurage des marcs » choisis dans la liste des opérations ouvrent le formulaire de Pressoir › Encuvage & écoulage quand une vendange est encuvée (lot de goutte ou de presse, volume estimé recalé) ; sinon ils restent un transfert, et le formulaire le dit.

## 0.95.0-alpha.1 — 10/12/2026

- Google Drive : sur le site officiel, la connexion peut désormais rester permanente. Après une seule reconnexion (« Rester connecté en permanence » dans Paramètres › Sauvegarde & Drive, ou « Se reconnecter »), Œnotrack renouvelle seul son accès : plus de fenêtre de Google ni de clic toutes les heures, sur l’ordinateur comme sur le téléphone. Vos données passent toujours directement de l’appareil à votre Drive ; seul le renouvellement de l’accès passe par le site.

## 0.94.0-alpha.3 — 10/12/2026

- Menu latéral du bureau : réduit en icônes, il s’ouvre désormais toujours au passage de la souris (ou au clavier) et se referme quand elle le quitte, même quand il a été réduit exprès. Le bouton du bas « Garder le menu ouvert » le bloque ouvert ; « Réduire le menu » le rend au survol.

## 0.94.0-alpha.2 — 10/12/2026

- Licence : le titulaire des droits d’auteur d’Œnotrack est désormais nommé dans la page « Code source & licence », dans les fichiers de licence et dans l’accord de cession de droits des contributeurs. Les conditions de la licence ne changent pas.

## 0.94.0-alpha.1 — 10/12/2026

- Outils : les outils de construction et de test ont désormais des versions figées ; le contrôle du moteur, la construction et les tests du moteur se lancent seuls à chaque demande de fusion, la suite d’interface complète à la demande. Les moteurs des versions antérieures, gardés pour les tests de compatibilité, ne sont plus rangés qu’une fois : l’archive du code source est bien plus petite.
- En français, la page n’est plus surveillée par le traducteur, qui ne démarre que pour une autre langue. Un contrôle automatique vérifie que le moteur ne dépend d’aucune fonction de l’écran : deux dépendances trouvées et corrigées (nom d’un contenant dans l’avis d’une entrée de vin rattachée à un lot, dossiers de l’ordinateur et du réseau).

## 0.93.0-alpha.1 — 09/12/2026

- Suppressions : une confirmation est demandée avant de supprimer un cru, une parcelle, un partenaire, un site, une zone du plan, une fraction, un type de contenant, une matière, un élément de liste ou une règle de stade, avant de retirer une appellation ou une commune de la carte, et avant de délier une parcelle cadastrale ; « Annuler » reste proposé dix secondes après. Dans ces listes, « Modifier » et « ⋯ » remplacent le bouton rouge « Supprimer ».
- Clavier et impression : une ligne de tableau qui s’ouvre au clic s’ouvre aussi au clavier (Tab, puis Entrée) ; les flèches passent d’un onglet à l’autre ; le menu de gauche est annoncé comme un menu de navigation. Ctrl+P hors d’un rapport imprime l’écran en cours au lieu de pages blanches.
- Dégorgement en trois pages : Dégorger, Liqueurs d’expédition, Habillage & expédition ; chaque module ne montre plus que ses habillages et ses fournitures (Dégorgement et Tirages pour les effervescents, Mise en bouteille pour les vins tranquilles). Tirages reçoit sa page « ⚙ Réglages » (profil de tirage). Au téléphone, la barre des espaces laisse la place au nom de l’écran en cours, qui ouvre le menu, et « À faire » réunit dans la barre du bas tout ce que les modules signalent à traiter.

## 0.92.0-alpha.1 — 09/12/2026

- Services en ligne : Œnotrack demande moins de droits. Google Drive : par défaut, il ne voit plus que les dossiers et fichiers qu’il a créés lui-même (accès réduit) ; l’accès à tout le Drive ne se demande qu’exprès, pour un dossier partagé entre plusieurs comptes Google. OneDrive : par défaut, seulement vos propres fichiers. Un appareil déjà relié garde son accès et peut le réduire dans Sauvegarde & Drive, qui dit en clair ce que voit le service. À la déconnexion, le jeton Dropbox est révoqué chez Dropbox, et Œnotrack dit où retirer l’autorisation chez Microsoft.
- Dossier de synchronisation en clair : le chiffrement de l’équipe est proposé avant d’utiliser un dossier neuf, rappelé sur tous les écrans tant que le dossier reste en clair (« Plus tard » le masque 30 jours) et toujours signalé dans Sauvegarde & Drive. Mode audit : le compte auditeur sur place n’est plus proposé (un identifiant ne protège pas d’une personne laissée seule devant le poste) — les pièces se communiquent par pages chiffrées ou se montrent sur votre poste ; les comptes déjà créés restent visibles et se retirent. Les pages chiffrées portent un nom neutre, sans titre de document ni nom d’exploitation.
- Sécurité des sessions : une session ouverte depuis plus de 30 jours redemande le mot de passe ou la clé d’accès ; les essais de mot de passe manqués sont comptés même après un rechargement, avec un délai qui s’allonge ; menus et visite guidée se referment au verrouillage ; avec un mot de passe de l’appareil, le coffre peut se refermer à chaque verrouillage. Assistant IA : la veille des fiches, le plan de nettoyage proposé et la configuration depuis une description passent au niveau 1, avec la liste exacte de ce qu’ils envoient ; la clé commune n’est plus déchiffrée tant que personne n’est connecté.

## 0.91.0-alpha.1 — 09/12/2026

- Hygiène et maintenance : un matériel réformé ou masqué et un local masqué ne donnent plus ni tâche ni non-conformité et ne sont plus proposés dans les formulaires (un matériel à l’arrêt reste suivi) ; ils restent lisibles dans l’historique. Un contenant, un matériel ou un produit d’hygiène encore cité par le plan de nettoyage ou par une opération à réaliser ne peut plus être supprimé : archivez-le, réformez-le ou retirez-le d’abord de ces lignes. Un produit déjà supprimé reste écrit sur le plan imprimé (« produit supprimé »).
- Journal d’hygiène : chaque produit utilisé peut recevoir le n° de lot du fournisseur et sa date de péremption (« À utiliser avant le ») ; le dernier lot saisi est proposé à l’entrée suivante, un produit périmé est signalé, et la fiche du produit liste ses lots avec les cuves, le matériel et les locaux nettoyés — pour répondre au rappel d’un lot. Le registre du journal d’hygiène reçoit la colonne « Lots des produits ».
- Maintenance : une intervention indique les produits de maintenance utilisés (graisse, huile, joint…), leur quantité et leur lot ; un produit au stock suivi est sorti du stock avec l’intervention, et un produit non apte au contact alimentaire est signalé. La fiche du matériel et celle du produit montrent ces utilisations. Mode audit : le chapitre « Plan de nettoyage et non-conformités » liste aussi les tâches encore ouvertes (en retard ou non conformes), pas seulement celles qui ont été justifiées.

## 0.90.0-alpha.1 — 09/12/2026

- Fiches FT et FDS : quand la lecture automatique et l’assistant IA lisent deux valeurs différentes dans le même document (dose maximale, concentration, forme, famille…), l’écart est signalé et la valeur n’est plus cochée d’office ; à la relecture d’une FDS d’un produit d’hygiène existant, seules les informations qui complètent un champ vide sont cochées. Un n° CAS écrit avec des espaces et suivi de sa concentration est reconnu dans la composition. Dose maximale : « 1 000 mg/L », « 1.000 mg/L » et « < 0,5 g/L » sont lus ; une fiche technique qui décrit plusieurs produits est signalée ; une date impossible (31/02) est refusée et la date ambiguë d’un document en anglais (03/04/25) n’est plus devinée.
- Assistant IA : un nombre rendu dans une autre unité que celle attendue est converti (« 4,3 t » → 4 300 kg) ou écarté, jamais repris tel quel ; une réponse coupée n’est plus acceptée presque vide ; un texte trop long, coupé, est signalé ; une nouvelle tentative est faite d’office quand le service est saturé ou indisponible (deux au plus) ; « Comment faire ? » garde le fil de la conversation (les trois derniers échanges, avec leurs réponses).
- Références cadastrales : « AB12-AB13 » et « AB 12 à 15 » sont lues en entier, et ce qui suit une référence (« AB 12 (vieilles vignes) ») n’est plus effacé quand elle est reliée. Barèmes de jaugeage : « 12.500 litres » est lu 12 500 L, et la ligne « Date de la vérification » n’est plus prise pour l’organisme.

## 0.89.0-alpha.1 — 08/12/2026

- Nombres selon la langue : dans une autre langue que le français, les nombres saisis sont lus avec le séparateur décimal de la langue (le point en anglais, la virgule en espagnol, italien, allemand et portugais) et affichés de même (« 13.50 hL » en anglais). Une saisie qui peut se lire de deux façons — « 4,300 » en anglais, « 4.300 » en allemand : 4 300 ou 4,3 ? — est refusée sous le champ avec ses deux lectures, et rien n’est enregistré tant qu’elle est à l’écran. En français, rien ne change : le point du pavé numérique reste une décimale. Les données enregistrées et les fichiers exportés gardent leur forme.
- Traductions : les messages de refus à l’enregistrement (opérations, pesées, intrants, hygiène, codification…) et les écrans de la synchronisation, des comptes et des droits, des fiches FT et FDS, des barèmes de jaugeage et des listes sont traduits dans les six langues ; les fichiers HTML exportés (fiches, rapports) indiquent leur langue.

## 0.88.0-alpha.1 — 08/12/2026

- Traçabilité : le vin d’une liqueur ou d’un levain est désormais relié aux lots et aux lots finis qui l’ont reçu (une taille utilisée pour une liqueur d’expédition apparaît en amont du lot fini, et le lot fini en aval de la taille). Les habillages et les mises en carton, avec leur destinataire, figurent dans la chaîne de traçabilité. L’ouillage d’un fût avec un autre vin entre dans la composition du lot du fût.
- Volumes : un volume prélevé au-delà du stock d’une cuve, des pertes plus grandes que le volume repris ou plus de bouteilles dégorgées que celles sur lattes sont refusés à l’enregistrement, avec le message sous le champ (tolérance de 0,5 L). Dégorgement d’un tirage en plusieurs formats : le format se choisit, le lot fini et la DRM comptent la vraie contenance (magnums, demies…). Nouvelle opération « Casse sur lattes » dans la Cave : les bouteilles cassées sortent du stock et de la DRM.
- Intrants : les doses cumulées et le SO₂ total estimé sont suivis cuve par cuve (un sulfitage dans une seule cuve d’un lot réparti n’est plus dilué sur tout le lot). Le lot fini d’un dégorgement sans liqueur hérite du SO₂ et des intrants du lot de tirage ; un intrant ajouté au dégorgement est dosé et contrôlé sur le lot fini. Teneur en SO₂ « 18 % » reconnue, VRTP négatif signalé, DDM d’un lot fournisseur jugée à la date de l’opération.

## 0.87.0-alpha.1 — 08/12/2026

- Synchronisation : un élément supprimé sur un appareil ne revient plus quand un autre appareil, resté longtemps sans synchroniser, se synchronise de nouveau. Chaque suppression est notée et transmise aux autres appareils pendant 12 mois ; un élément modifié depuis sa suppression est gardé et noté au journal des conflits. Un point de restauration est écrit avant toute reprise des données du dossier.
- Stockage : une base volumineuse est désormais rangée dans la base de données du navigateur au-delà de la place du stockage local (avant : plus rien n’était enregistré au-delà d’environ 11 000 opérations). Sauvegarde & Drive montre où est rangée la base, l’espace du navigateur utilisé et si la conservation durable est accordée ; une alerte s’affiche à partir de 70 % de l’espace, et le navigateur demande confirmation avant de fermer l’onglet tant qu’une modification n’a pas pu être enregistrée.
- Sécurité : sans identifiants, l’activation des identifiants ou un changement du chiffrement de l’équipe reçus par synchronisation attendent votre accord ; la copie en clair de « Cuverie champenoise » est retirée dès que la base est enregistrée ; les documents, instantanés et points de restauration encore en clair sont chiffrés en tâche de fond ; l’enregistreur de stabilité ne garde plus d’adresse ni de jeton dans ses messages et s’efface avec la réinitialisation.

## 0.86.0-alpha.3 — 08/12/2026

- Traçabilité : les rapports d’un lot ou d’un contenant indiquent de nouveau si un intrant a été ajouté sur ce lot ou en amont et signalent un intrant non autorisé pour la revendication ; la fiche d’un contenant retrouve ses doses par lot fournisseur (calcul interrompu depuis la 0.58.0-alpha.2).
- Écran d’erreur revu : « Recharger la page » d’abord, copie de la base (sans identifiants), effacement des données locales seulement après confirmation et une copie rangée parmi les points de restauration ; une erreur dans un écran ne bloque plus le reste de l’application, et une opération illisible est signalée sur l’opération au lieu d’empêcher l’affichage.
- Sécurité et fiabilité : le tableur lu pour un plan de nettoyage est contrôlé comme les autres, un compte auditeur ou désactivé n’a jamais les droits d’administrateur, un intrant ou un fournisseur sans nom est de nouveau refusé, et la synchronisation des grosses bases est jusqu’à dix fois plus rapide.

## 0.86.0-alpha.2 — 08/12/2026

- Menu latéral du bureau (rail d’icônes) : après un clic sur une entrée, il reste déplié tant que la souris est dessus et ne se replie qu’en la quittant ; au toucher, il se replie après le choix.

## 0.86.0-alpha.1 — 08/12/2026

- Journal des accès : un administrateur peut archiver les entrées de plus de 24 mois (Paramètres › Utilisateurs & droits › Journal des accès) — elles sont rangées dans un fichier chiffré à garder (clé de l’équipe, sinon mot de passe choisi pour l’archive), retirées de la base et notées au registre des archives ; « Ouvrir une archive… » relit un fichier, vérifie son empreinte et permet de l’exporter. Une entrée archivée n’est jamais rajoutée par la synchronisation ; un poste à identifiants attend l’accord d’un administrateur avant de retirer les entrées archivées ailleurs.

## 0.85.0-alpha.5 — 08/12/2026

- Logo animé : une animation en cours au moment où le logo disparaît (changement d’écran, de taille ou de réglage) ne relance plus rien ensuite — minuterie, mouvement des bulles et animation au hasard s’arrêtent avec lui, sans tâche qui continue en arrière-plan.

## 0.85.0-alpha.4 — 08/12/2026

- Mode sombre : textes revus pour rester lisibles dans les 9 chartes — les éléments masqués, archivés, désactivés ou non retenus ne sont plus estompés par transparence (texte secondaire à pleine couleur, bordure en tirets, images atténuées), message d’erreur en texte foncé sur le rouge clair, chapitre choisi d’un audit et pastilles dorées plus contrastés.

## 0.85.0-alpha.3 — 08/12/2026

- Icônes : les impressions, les PDF et les fichiers HTML exportés prennent aussi les couleurs de la charte choisie (celles de son mode clair, sur papier blanc, même quand l’application est en mode sombre), au lieu de celles de la charte de base.

## 0.85.0-alpha.2 — 08/12/2026

- Icônes : leurs deux couleurs suivent désormais chaque charte (couleur d’accent et or de la charte, en mode clair comme en mode sombre, dans l’en-tête et sur les boutons), et plus seulement celles de la charte de base ; les impressions et les PDF gardent les couleurs de la charte de base.

## 0.85.0-alpha.1 — 08/12/2026

- Icônes : tous les emoji et symboles de l’application (imprimer, valider, alertes, flèches, documents, vin, raisin, cuves…) sont remplacés par 195 icônes dessinées pour Œnotrack, en deux couleurs qui suivent la charte et le mode clair ou sombre ; les modules Cuverie, Pressoir, Cave, Mise en bouteille et Dégorgement ont leur propre icône (cuve, pressoir champenois, bouteilles sur lattes, bec de tireuse, goulot qui saute).
- Les icônes sont de simples dessins vectoriels (aucune police d’icônes) : elles restent nettes à toutes les tailles, s’impriment et sont dessinées dans les PDF et les fichiers HTML exportés ; les textes, leurs traductions, la recherche dans la page et le copier-coller ne changent pas.
- Paramètres › Affichage & application › « Icônes » : revenir aux emoji de l’appareil sur cet appareil, si vous les préférez.
- Stabilité (audit sur une longue session) : la synchronisation par fichier ne réécrit plus tous les documents joints à chaque fichier reçu et ne garde plus en mémoire, toute la session, une copie de chacun ; une requête au service de stockage restée sans réponse est abandonnée au bout de 5 minutes (la synchronisation ne reste plus bloquée « en cours ») ; la carte du cadastre referme sa connexion au stockage de l’appareil ; la caméra du lecteur de QR est coupée si la fenêtre est fermée pendant l’autorisation.

## 0.84.0-alpha.1 — 07/12/2026

- Navigation (audit des sections) : au bureau, un menu à gauche réunit tous les espaces et leurs modules — il ne reste en haut de la page que la barre des pages du module ouvert, au lieu de trois barres d’onglets empilées ; « Réduire le menu » le passe en icônes sur cet appareil. Au téléphone et sur une tablette en portrait, la barre du bas et son menu restent les mêmes.
- L’espace « Bouteilles » disparaît : Tirages, Cave, Dégorgement et Mise en bouteille sont chacun une entrée du menu, affichée selon votre Vignoble (Tirages, Cave et Dégorgement avec des vins effervescents, Mise en bouteille avec des vins tranquilles ou doux ; réglable dans Paramètres › Vignoble › Adaptations). Un onglet d’ouverture réglé sur « Bouteilles » ouvre le premier de ces modules.
- Pastilles : le nombre n’apparaît plus qu’au niveau le plus précis (la page « À faire », le module dans le menu) ; un espace n’affiche qu’un point de couleur, et chaque nombre dit ce qu’il compte au survol (par exemple « 3 FDS manquante(s) »). Les « ⚙ Réglages » d’un module passent en bouton à droite de la barre des pages (toujours aussi dans Paramètres › Réglages des modules).
- Listes des réglages (Hygiène, Équipements) : un élément d’origine jamais utilisé se supprime aussi, après confirmation (par exemple une zone ou une nature de produit qui ne vous sert pas) ; il n’est plus proposé ni affiché, et « Rétablir » en bas de la liste le fait revenir. Un élément déjà utilisé reste seulement masquable : l’historique le cite.
- Fiches des produits d’hygiène : les pictogrammes de danger reprennent les dessins officiels du SGH (règlement CLP) et les protections individuelles les signaux d’obligation de la norme ISO 7010 (gants M009, lunettes M004, écran facial M013, protection respiratoire M017, tablier M026, chaussures M008) ; le code de la norme s’affiche au survol.
- Fiches techniques et FDS mieux lues, avec ou sans assistant IA : nom, fabricant, date et version de révision, mention d’avertissement, pictogrammes, phrases H, protections individuelles (obligatoires, et à part celles demandées seulement dans certains cas), matières incompatibles, stockage, premiers secours, numéro d’urgence, composition, forme, famille, dose d’emploi et dose maximale sont reconnus sur bien plus de formats de documents. Les documents scannés sont lus en images par l’assistant IA.
- Déposez ensemble la FT et la FDS d’un même produit : leurs informations sont réunies (la FT pour l’emploi, la FDS pour la sécurité ; la plus récente sinon), les désaccords entre les deux documents vous sont montrés, et le produit d’hygiène, de maintenance ou l’intrant œnologique est créé d’un coup (sorte de produit proposée, modifiable).
- Fiche des intrants : nouvelle rubrique « Sécurité (FDS) » (mention d’avertissement, pictogrammes, phrases H, protections, matières incompatibles, premiers secours, numéro d’urgence), forme et conditionnement ; une dose maximale lue dans la FT complète les règles qui n’en ont pas (à vérifier). Ces informations s’ajoutent aux colonnes de la fiche récapitulative.
- Enregistreur de stabilité : si Œnotrack se ferme tout seul (page « Aïe aïe aïe » du navigateur), il note désormais sur cet appareil, toutes les 30 secondes, la mémoire utilisée, l’écran ouvert et l’état de la synchronisation — jamais vos données. Au redémarrage suivant, un bandeau propose le relevé de la session fermée, à copier pour le transmettre. Réglage dans Paramètres › Affichage & application.
- Mode audit : dans un audit, la page « 🔗 Partage avec l’auditeur » note ses demandes et vous permet de lui communiquer, au fil de la visite, documents joints, registres et rapports de traçabilité — puis de les retirer. Deux accès : un dossier de votre Google Drive ou OneDrive partagé en lecture avec son adresse e-mail (chaque pièce y est une page chiffrée qu’il ouvre avec un code d’accès que vous lui donnez à part, par téléphone ou SMS), ou un compte auditeur sur place qui ne voit que les pièces communiquées, en lecture, jusqu’à une date choisie.
- À la clôture de l’audit, Œnotrack propose de tout retirer : dossier vidé, partage retiré, compte auditeur désactivé. Tout ce qui a été communiqué ou retiré reste noté dans l’audit. Une copie déjà téléchargée par l’auditeur reste chez lui.

## 0.83.0-alpha.1 — 06/12/2026

- Plan de nettoyage : chaque ligne peut maîtriser plusieurs dangers à la fois (par exemple biologique et chimique, ou physique et revendication) ; ils se cochent dans le formulaire de la ligne, s’affichent sur la ligne, dans l’impression, l’audit et les propositions de l’assistant IA. Les lignes existantes gardent leur danger, et une version antérieure lit toujours le premier.
- L’eau est désormais un produit de nettoyage de base : la fiche « Eau » (sans FDS requise) et la nature « Eau (rinçage, nettoyage mécanique) » sont proposées d’office, dans le plan de nettoyage comme dans le journal d’hygiène — dès la création ou la réinitialisation de la base, et ajoutées une seule fois aux bases existantes (un produit déjà nommé « Eau » est repris). Case « FDS non requise » dans la fiche des produits d’hygiène.

## 0.82.0-alpha.1 — 06/12/2026

- Réinitialiser à vide efface vraiment tout ce navigateur : contenants, lots, opérations, analyses, stocks, hygiène, équipements, locaux à nettoyer, plans de nettoyage et de maintenance, crus, parcelles, sites et zones, réglages, documents joints, préférences d’affichage et cache du cadastre ; aucun modèle de départ ni jeu d’exemple n’est remis. Les comptes et la sécurité sont gardés, le dossier de synchronisation est délié sans être modifié et un point de restauration permet d’annuler.
- Importer une sauvegarde remplace toute la base de ce navigateur par celle du fichier (données, réglages, listes, journaux) : plus aucun reste de la base d’avant ni du jeu d’exemple, documents de l’ancienne base effacés, dossier de synchronisation délié ; une ancienne sauvegarde ne reçoit plus de plan de nettoyage ou de maintenance modèle. Seule exception : un fichier sans aucun compte garde les comptes de cet appareil.
- Synchronisation : un nouvel appareil (jeu d’exemple, même retouché, ou base sans aucune donnée) qui choisit un dossier contenant déjà vos données reprend ces données telles quelles, sans jamais les réunir avec le jeu d’exemple — même s’il avait déjà été relié à ce dossier avant ; « Utiliser seulement les données du dossier » fait de même dans tous les cas.
- Configuration guidée avec l’IA : « un assistant virtuel » pose les questions (au lieu d’« un œnologue virtuel »).
- Sauvegarde & Drive : une seule section « ⇅ Synchronisation entre appareils » — la connexion directe à votre Drive ou à un dossier d’abord, puis « Pas de connexion possible ? Synchroniser par fichier », replié (ouvert d’office quand ce mode est déjà utilisé sur l’appareil ou dans claude.ai) ; le journal des conflits, commun aux deux modes, est toujours visible.
- Licence : Œnotrack passe sous licence d’utilisation « tous droits réservés » — toujours gratuit pour tous, y compris pour un usage professionnel, et son code reste lisible et téléchargeable, mais il ne peut plus être réutilisé, modifié ni redistribué sans l’accord écrit de l’auteur ; les contributions sont acceptées avec un accord de cession de droits (CLA.md). Les versions jusqu’à 0.81.0-alpha.1 restent sous AGPL v3. Pages « Code source & licence », mentions légales et conditions d’utilisation mises à jour.

## 0.81.0-alpha.1 — 05/12/2026

- Plan de nettoyage — l’assistant IA reprend tout le contenu de vos documents : les tableurs (.xlsx, .xls, .ods) sont lus feuille par feuille, les PDF page par page (en-têtes et pieds de page répétés retirés) ; un long document part en plusieurs parties, lues chacune en entier, après un seul aperçu de ce qui part. Plus de texte coupé ni de lignes perdues en silence : le bilan dit combien de tâches ont été relevées et combien de lignes sont proposées, et une partie sans réponse se relance.
- Plan de nettoyage — une ligne porte maintenant tout ce que disent vos procédures : plusieurs contrôles (papier pH, peroxyde, languette d’acide peracétique, olfactif), une plage de concentration (« 5 à 10 % ») en %, g/L, mL/L, g/hL ou mL/hL, des produits au choix pour un même usage (« A ou B »), un site, un mode opératoire jusqu’à 4 000 caractères ; zones ajoutées : habillage et conditionnement, stockage et expéditions, locaux sociaux et bureaux, déchets.
- Revue de la proposition : une ligne du document qui correspond à une ligne de votre plan la complète, champ par champ (cases à cocher, avant → après) au lieu d’être écartée ; actions d’hygiène nouvelles proposées ; en-tête, historique, introduction et titres de sections du document repris dans le modèle d’impression. Une version antérieure garde ces champs et voit le premier contrôle, le premier produit et la concentration minimale.

## 0.80.0-alpha.1 — 05/12/2026

- Plan de nettoyage — nouvelles exigences dans les règles de fréquence : « Avant chaque utilisation » (un contenant à chaque remplissage, un matériel à chaque utilisation, sans passage dans les heures précédentes → non conforme), « Après un contrôle non conforme » (passage à refaire), « Après une intervention de maintenance » (matériel), « Le … de chaque mois » (1er lundi, dernier vendredi…) et « Un jour du mois » (le 15 ; mois plus court : son dernier jour).
- Changements critiques ajoutés : allergène — un contenant, un matériel ou un local de transfert qui passe d’un vin traité avec un produit allergène (œuf, lait… : allergènes des produits, lots d’origine compris) à un vin sans cet allergène, sans passage au journal entre les deux → non conforme ; changement de couleur vers plus clair (rouge → rosé → blanc). Nouvelle condition « Pendant une activité » (pressurage, tirage, dégorgement, mise en bouteille, et N jours après).
- Périodes de fermeture : Hygiène › Plan de nettoyage › « 🏖 Fermetures » (congés, inventaire) ; l’échéance d’une fréquence calendaire qui tombe pendant une fermeture est reportée au premier jour ouvert (« reportée au … », simulation et calendrier compris). Une version antérieure garde règles et fermetures ; elle voit une règle aux seuls déclencheurs nouveaux comme une consigne.

## 0.79.0-alpha.1 — 05/12/2026

- Plan de nettoyage — choisir une fréquence sans se tromper : la fréquence d’une ligne se choisit dans une fiche avec une recherche, des onglets par typologie et un exemple pour chacune ; celles qui donnent des alertes pour la cible de la ligne viennent en tête, les autres sont marquées « consigne pour cette cible » avec la raison ; vos règles ont leur onglet. Les puces ont une icône (🔔 alerte, 📝 consigne, ⚠ critique), la précision se replie derrière « ＋ précision ».
- Délais sur toute ligne du plan : « en retard après » et « non conforme après » se règlent aussi pour les fréquences prêtes (avant : seulement dans les règles). « ⧉ Copier en règle » transforme une fréquence prête en règle de l’exploitation à adapter. « 🔮 Simuler » montre les échéances des 8 prochaines semaines et les tâches qu’aurait demandées la campagne passée, dans la ligne comme dans l’atelier des règles.
- Voir quand ça tombe : chaque ligne du plan montre son état (à jour, à faire, en retard, non conforme) et sa prochaine échéance, avec « Voir les tâches » ; « 📅 Calendrier » montre les échéances à venir en frise, en grille du mois ou en agenda (forme, période, zone et action retenues sur cet appareil), imprimable. « À faire » regroupe les tâches par ligne du plan avec « Voir la ligne ». L’atelier des règles ajoute un déclencheur ou une condition depuis une seule liste.

## 0.78.0-alpha.2 — 05/12/2026

- Plan de nettoyage — alertes justes (audit des fréquences) : « Après chaque opération » et « Après chaque marc » donnent maintenant des tâches sur les cuves ; sur les tuyaux, pompes et autre matériel de transfert, le changement de revendication et le changement de qualité sont vérifiés à chaque transfert, soutirage ou assemblage (et signalés avant d’enregistrer) ; « Tous les 15 jours — 1 vendredi sur 2 » tombe bien le jour choisi.
- Plan de nettoyage : une tâche en retard ou non conforme ne disparaît plus seule (fin de période, cuve remplie, quelques jours passés) : elle reste jusqu’à l’entrée au journal ou jusqu’à sa clôture avec une raison — « Clôturer… » sur chaque tâche, ou plusieurs à la fois (« Clôturer la sélection »), historique « Tâches clôturées ».
- Plan de nettoyage : une fréquence qui ne peut rien calculer pour la cible choisie (ex. « avant remplissage » sur un local) ou une ligne sans trace attendue s’affiche « consigne pour cette cible », avec la raison ; « Dernier passage connu » pour faire partir les échéances de la mise en place ; une valeur hors limites (jours, semaines, mois, cols) est signalée sous son champ au lieu d’être corrigée sans le dire ; les opérations internes ne sont plus proposées dans « Après chaque opération ».

## 0.78.0-alpha.1 — 04/12/2026

- Plan de nettoyage : « 🧩 Règles de fréquence » — créez vos propres fréquences, comme une règle de codification : un ou plusieurs déclencheurs (tous les N jours, semaines ou mois ; certains jours de la semaine ; toutes les N opérations choisies ; tous les N cols ; avant chaque remplissage ; étape de la campagne ; changement de revendication ou de qualité ; à la demande), des conditions (période de l’année, vendanges, contenant vide, revendication ou couleur du contenu, types de contenants ou locaux) et des délais (en retard puis non conforme après N jours). La règle se lit en clair, montre les tâches du jour et sert à toutes les lignes qui la choisissent ; « ＋ Créer une règle… » directement dans la fréquence d’une ligne.
- Changement de revendication : il suit votre liste de revendications (ex. Conventionnel → HVE → BIO → Demeter), affichée dans le libellé ; sur chaque ligne, cochez si besoin les revendications d’arrivée qui comptent (aucune cochée = tout passage vers une revendication supérieure). Le titre par défaut de l’encadré imprimé « bio » reprend vos revendications.
- Assistant IA du plan de nettoyage : chaque fréquence proposée arrive avec ses paramètres (semaines, mois, cols, opérations, revendications d’arrivée…), vos règles de fréquence sont reprises quand elles conviennent, et l’IA peut proposer de nouvelles règles, à cocher dans la revue (créées « à vérifier »).

## 0.77.0-alpha.1 — 04/12/2026

- Plan de nettoyage : les fréquences ne se tapent plus en texte libre — chaque ligne choisit une ou plusieurs fréquences dans cinq typologies : calendaires fixes (quotidien en vendanges, milieu et fin de semaine, tous les 15 jours sur un créneau collectif, rotation des zones toutes les 8 semaines, tous les 1 à 2 mois, trimestriel, annuel), événementielles (après chaque marc, après transfert ou vidange, avant remplissage après plus de 24 h, déchargement de cage, tous les 40 000 cols), de campagne (avant et après vendanges, fin de FML, assemblages, tirage, fin de prestation), conditionnelles (salissures, encrassement, déchets : consignes sans alerte) et critiques (changement de revendication ou de qualité). Une précision facultative s’imprime entre parenthèses.
- Alertes : toutes les fréquences calculables donnent une tâche et une alerte — échéance par zone pour la rotation (non-conforme au-delà de 13 semaines), cols comptés depuis le dernier passage, fin de FML, fin de prestation, changement de qualité (cépage noir puis blanc, taille puis cuvée) détecté au remplissage d’une cuve comme au pressoir. Les fréquences écrites avant en texte sont converties une fois ; ce qui n’est pas reconnu devient « Autre condition », à vérifier.
- Impression du plan de nettoyage : nouvelle forme « Fiches de nettoyage (PND) » — sections numérotées en bandeaux, une fiche par équipement ou local (objectif et responsable, fréquence, produits et concentrations, mode opératoire et consignes, encadrés Bio / Demeter ou sécurité, contrôle et enregistrement), à la couleur de la charte choisie. Le modèle d’impression règle la section d’introduction et les titres des sections.

## 0.76.0-alpha.1 — 04/12/2026

- Navigation : les onglets sont réunis en cinq espaces — Vendanges, Vinification, Bouteilles (tirages, cave, dégorgement, mise en bouteille), Qualité & stocks (analyses, intrants, hygiène, équipements), Traçabilité & registres — sur une seule ligne. Paramètres (⚙) et « Comment faire ? » (?) sont dans l’en-tête, « ＋ Opération » est accessible depuis tous les écrans ; le choix des opérations commence par la recherche.
- Téléphone et tablette en portrait : barre en bas de l’écran — Cuverie, ＋ Opération, À réaliser, Recherche, Menu (tous les modules). Tableaux présentés en cartes, tuiles d’indicateurs sur une ligne qui défile, affichage et légende de la cuverie et filtres du journal repliés.
- Présentation allégée : libellés en casse normale (unités exactes : hL, mg/L, °C), sous-onglets sans pictogramme, menu des Paramètres en liste, « Modifier » et « ⋯ » sur chaque ligne (« Supprimer » rangé dans le menu), listes vides qui proposent l’action utile. Hygiène : seules les cuves, équipements et locaux à traiter sont affichés d’abord (« Tout voir » pour les autres). Transfert, soutirage, débourbage : source, destination puis volume.
- Noms des intrants, des produits d’hygiène et de maintenance et des fournisseurs : un nom écrit tout en capitales s’affiche avec une majuscule puis des minuscules (« Lysis UC », « Vitilevure DV10 », « IOC fresh ») ; les raccourcis de trois lettres au plus et les codes avec un chiffre restent tels quels, un nom déjà écrit en minuscules ne change jamais. Catalogues des fournisseurs et produits créés ensuite écrits ainsi ; les noms de la base changés une fois (nom d’origine gardé dans les réglages).

## 0.75.0-alpha.1 — 04/12/2026

- Opérations : « ⤒ Remplir la cuve » (ou « ⤒ Remplir les 3 cuves ») remplit la ou les cuves en totalité — entrée de vin, reprise de stock (aussi avec « ＋ Autre contenant » et la sélection multiple), entrée de moûts. Le volume tient compte de ce que la cuve contient déjà à la date de l’opération, autre lot compris : seul le volume nécessaire pour faire le plein est saisi. « ⤒ Plein » à côté du volume de chaque cuve ; transfert, soutirage et débourbage : « ⤒ Remplir la destination » (pertes comprises, jamais plus que le stock de la cuve source). Les volumes restent modifiables à la main.

## 0.74.0-alpha.5 — 04/12/2026

- Journal des opérations et « À réaliser & fiches » : une saisie groupée (une opération par cuve ou par lot) tient sur une seule ligne — opération, nombre d’opérations, lots, contenants, volume total, opérateurs — et « ▸ » déplie ses opérations en retrait. « ✎ Corriger le groupe » et « ⋯ » (récapitulatif, fiche multi-lignes, annuler le groupe) sur la ligne ; chaque opération dépliée garde « Modifier ». Avec un filtre, la ligne indique « 3 sur 8 opérations ». « ⛓ Grouper / ☰ Détailler » au-dessus de la liste, retenu sur cet appareil.

## 0.74.0-alpha.4 — 04/12/2026

- Plan de la cuverie : arrivé en haut ou en bas du plan, la suite du défilement à la molette fait défiler la page dans le même sens, sans être bloquée par le plan (au toucher aussi, au geste suivant).
- Saisie groupée « Changement de stade » : chaque lot est sur une ligne qui liste toutes les cuves et tous les fûts sélectionnés (avant : un seul contenant par lot) ; ils sont gardés avec l’opération et affichés dans le récapitulatif du groupe et le journal. Après « ✓ Valider », la fenêtre se ferme au lieu d’ouvrir le récapitulatif (toujours accessible par la pastille « ⛓ groupe » du journal).

## 0.74.0-alpha.3 — 04/12/2026

- Synchronisation Google Drive : quand la connexion à Google a expiré, votre premier clic dans Œnotrack la renouvelle — la fenêtre de Google s’ouvre et se referme seule si vous êtes connecté à Google, puis la synchronisation reprend. Jamais dans un champ de saisie ni sur l’écran de connexion ou de verrouillage, et au plus une fois par heure ; si la fenêtre est fermée, le bandeau reste là avec « Se reconnecter ».

## 0.74.0-alpha.2 — 04/12/2026

- Synchronisation Google Drive : quand la connexion à Google (valable une heure) a expiré, plus rien n’est envoyé ni reçu — des opérations saisies sur l’ordinateur pouvaient ne jamais arriver sur le téléphone, et le téléphone montrait ses anciennes données sans le dire (le seul signal était rangé derrière « ⋯ »). Un bandeau le signale désormais sur tous les écrans (saisies non envoyées, saisies des autres appareils non reçues, « Données à jour au … ») avec « Se reconnecter » ; à l’ouverture, la reconnexion est proposée avant toute saisie.

## 0.74.0-alpha.1 — 04/12/2026

- Fiches d’enregistrement préremplies pour toutes les opérations : chaque opération du catalogue a son propre modèle (vendange, pressurage, débourbage, enzymage, levurage, nutrition, remontage, pigeage, sulfitage, collage, filtration, stabilisations, élevage, tirage, remuage, dégorgement, mise en bouteille, mutage, cuve close, suivi du levain…), avec les mêmes colonnes « prévu / relevé » et le même préremplissage. Un modèle d’origine que vous aviez personnalisé reste utilisé pour toutes les opérations de sa famille.
- Fiches aussi pour l’hygiène et le nettoyage, l’habillage et la mise en carton, les régularisations et l’inventaire des intrants, les interventions de maintenance et les mouvements des produits de maintenance : « 🖨 Fiche à remplir » dans chaque formulaire (préremplie avec ce qui est déjà saisi) et « 🖨 » sur chaque ligne des listes ; plusieurs entrées d’hygiène ou habillages choisis forment une seule fiche. Les opérations de cuvaison (macération, remontage, pigeage…) listent aussi toutes les cuves en fermentation ou en macération pour le tour de chai.
- Entrée de vin et reprise de stock : un n° de lot déjà enregistré par une entrée de vin peut être saisi à nouveau — le vin rejoint ce lot (un même lot divisé en plusieurs cuves), dont il reprend les caractéristiques. Corriger le contenant d’un lot réparti ne refuse plus son propre n° de lot.

## 0.73.0-alpha.1 — 03/12/2026

- Entrée de vin et reprise de stock dans plusieurs contenants : « ＋ Autre contenant » ajoute des contenants à la même saisie (mêmes partenaire, revendication, cépages, crus et millésime, un volume par contenant). Par défaut, un seul lot réparti dans ces contenants ; la case « Un lot par contenant » crée un lot par contenant, codes proposés en série. Les caractéristiques corrigées dans l’une des opérations s’appliquent à tout le lot.
- Sélection multiple du plan : « ⋯ Autres opérations » propose l’entrée de vin, la reprise de stock et l’entrée de moûts dans les contenants choisis, une seule entrée d’hygiène pour tous, leur rapport imprimable, et en saisie groupée toutes les opérations du catalogue qui s’y prêtent (bâtonnage, remontage, enzymage, nutrition, dégustation…), en plus du sulfitage, du levurage, du collage, des relevés et du changement de stade.

## 0.72.0-alpha.2 — 03/12/2026

- Ranger un contenant dans une zone, plus simplement : « 📍 Ranger dans une zone » dans le menu « ⋯ » d’un contenant et sur sa fiche (avec la zone actuelle), ou pour plusieurs contenants à la fois depuis « ☑ Sélection multiple ». Une zone peut être créée sur place, et « ＋ Zone » est proposé au-dessus du plan, à côté des zones, sans déverrouiller le plan. Le contenant rangé est placé dans l’encadré de la zone, qui le suit.

## 0.72.0-alpha.1 — 03/12/2026

- Documents du matériel : la fiche d’un équipement (pompe, pressoir, filtre, tuyaux et raccords…) et celle d’un contenant (cuve, fût, foudre…) ont une rubrique « Documents » pour joindre fiches techniques, certificats d’aptitude au contact alimentaire (alimentarité), notices d’utilisation et d’entretien, certificats de conformité et rapports de contrôle, rangés par catégorie, à ouvrir, télécharger ou reclasser sur place.
- Fûts et contenants identiques : « ＋ Plusieurs contenants » crée d’un coup une série de contenants aux mêmes caractéristiques (capacité, matière, tonnelier, site, zone…), nommés par un préfixe et un numéro (les noms déjà pris sont sautés) ou par une liste de noms. Les contenants en bois ont un bloc « Fût » : essence et origine du bois, chauffe, grain et millésime du premier vin, d’où le nombre de vins (neuf, 1 vin, 2 vins…).
- Zones du plan de cave : chaque contenant peut être rattaché à une zone de son site (champ « Zone du plan », ou d’après sa place sur le plan). L’encadré d’une zone s’ajuste tout seul autour de ses contenants ; déplacé ou redimensionné à la souris, il garde la place et la taille choisies (déplacé, il emmène ses contenants) ; « ↺ Ajuster aux contenants » le fait de nouveau suivre. Des pastilles « Zones » filtrent le plan, les cartes, la liste et les totaux d’un site (choix gardé sur l’appareil, « Site entier » pour tout revoir) ; l’impression du plan reprend les zones choisies, recadrées, avec une page par zone en option.

## 0.71.0-alpha.1 — 03/12/2026

- Parcelles en complantation : une parcelle peut porter plusieurs cépages (case « Complantation » du formulaire de la parcelle, sans nombre de pieds à indiquer). À la pesée, la parcelle propose « Complantation (…) » comme cépage : les kilos sont comptés à parts égales entre ses cépages, et la traçabilité suit chacun d’eux jusqu’aux lots, cuvées et bouteilles — composition, registres, ticket de pesée, fichier de traçabilité —, avec la mention « proportions non connues ». Un seul cépage reste possible quand la vendange a été séparée.
- Personnaliser un formulaire : la fenêtre de confirmation (« Retirer », « Rétablir ») répond toujours au clic, même ouverte depuis une autre fiche. Le site en ligne reçoit les versions 0.69 et 0.70, restées jusqu’ici seulement dans le code.

## 0.70.0-alpha.1 — 03/12/2026

- Opérations par couleur de vin : chaque opération du catalogue indique si elle s’applique aux vins blancs, rosés ou rouges (pigeage, délestage, macération finale à chaud pour les rouges ; saignée pour les rosés ; débourbage, flottation, stabilisation protéique pour les blancs et rosés…) ou à tous les vins. Le choix « ＋ Nouvelle opération » et le catalogue se filtrent par pastilles « Blanc · Rosé · Rouge » ; le menu d’une cuve ou d’un lot ne propose d’office que les opérations de sa couleur (« Opérations des autres couleurs » les montre toutes) ; une opération choisie pour un vin d’une autre couleur est signalée, jamais refusée. Les couleurs se règlent dans Paramètres › Catalogue des opérations.
- « Réunion en lot de cuve » et « Regroupement de cuves » ne sont plus proposées : en cave, ce sont des transferts. Un transfert, un soutirage, un débourbage, une entrée de moûts, un assemblage ou un marc du carnet de pressoir versé dans une cuve déjà occupée propose « Réunir en un seul lot » (case cochée, décochable pour garder les lots séparés) avec le n° proposé par la règle de codification « Lots de cuve », modifiable pour ce lot seulement ; un transfert vers une cuve vide peut créer un sous-lot (case « Créer un sous-lot »). Le bandeau « Cuves à réunir » de la Cuverie est retiré ; les opérations déjà enregistrées gardent leur nom.

## 0.69.0-alpha.1 — 03/12/2026

- Synchronisation Google Drive entre ordinateur et téléphone : plus rien n’est perdu. Deux appareils qui modifient la même parcelle, le même produit ou la même ligne gardent chacun leurs changements (références cadastrales ajoutées des deux côtés réunies) ; une base vide ou amputée d’un côté n’efface plus rien de l’autre ; un changement de sécurité mis en attente n’est plus écrasé. Plus aucune fenêtre Google au clic : quand la connexion est à renouveler, une pastille « ↻ Reconnecter » l’indique et vos saisies restent sur l’appareil.
- Hygiène : une entrée du journal peut viser plusieurs cuves, équipements ou locaux et enchaîner plusieurs actions (soude, rinçage, désinfection…). Plan de nettoyage : « 📋 Charger un plan type » propose les lignes communes et celles de vos types de vins (rouge, rosé, blanc, effervescent, méthode ancestrale, vins doux, cuve close), sans doublon, valeurs à vérifier ; impression en tableau, fiches par zone, planification par déclencheur ou tableau détaillé par étape, selon un modèle réglable (rubriques, regroupement, en-tête de la procédure, historique des versions) que l’assistant IA peut reprendre de votre document. Les mentions HACCP et CCP sont retirées.
- Vinification : nouveaux pieds de cuve levuriens (FA) et malolactiques (FML), avec leur protocole (levurage direct, pied de cuve, relance, réactivation, co-inoculation…) et leurs étapes (réhydratation, acclimatation à l’alcool, 1re et 2e multiplications), puis ensemencement des cuves. Plan de vinification : les doses du plan préremplissent l’opération dès qu’une cuve est choisie (toujours modifiables) ; impression fidèle de la vue graphique, en tableau ou en fiche par qualité ; au téléphone, les tableaux restent dans la feuille.
- Pressoir : une pesée note le pourcentage de pourriture grise (Botrytis) et d’oïdium, et peut être refusée avec son motif (gardée au registre, jamais pressée ni comptée). Parcelles : plusieurs références cadastrales séparées par une virgule ou un point-virgule. Codification : l’exemple fictif reprend les cépages de votre Vignoble. « Reprise de stock » devient « Reprise de stock (externes) ». Personnaliser un formulaire : « Retirer » et « Rétablir » fonctionnent de nouveau.

## 0.68.0-alpha.3 — 03/12/2026

- Assistant IA, audit des prompts (lot 4) : consignes réécrites usage par usage, avec un exemple fictif de bonne réponse. Saisie en langage courant : « la C3 » désigne la cuve nommée C3, une opération nommée n’est plus suivie d’autres choix, une densité dite « 12 » est lue 1,012 (et signalée). Fermentation : les dernières analyses et la revendication du lot sont envoyées, aucune cause n’est avancée sans donnée. Histoire d’un lot : seulement les étapes connues, vocabulaire champenois exact. Configuration : les appellations des vins décrits sont toujours proposées. Composés : la teneur d’un liquide (« SO₂ 150 g/L ») est lue en g pour 100 mL. Réception : un produit en stock d’un autre nom n’est plus rattaché. Audit : un point conforme n’est plus présenté comme faible. Les textes rédigés par l’IA suivent la langue de l’interface.
- Assistant IA, autres corrections : veille des textes réglementaires par lots de trois, un texte que l’IA n’a pas pu consulter est marqué « non vérifié en ligne » au lieu de « à jour » ; plan de nettoyage proposé limité à 15 lignes, une fréquence, un contrôle ou un danger non précisés sont signalés au lieu d’être posés en silence ; fiche relue : les valeurs prévues ne sont plus recopiées, un chiffre lu avec un doute est signalé ; ticket de pesée : l’apporteur n’est plus confondu avec le transporteur, un Oechsle ou un Brix n’est plus pris pour un TAP ; commentaire de bulletin sans point inutile, acidités expliquées en H₂SO₄.

## 0.68.0-alpha.2 — 03/12/2026

- Assistant IA, audit des prompts (lot 3) : le format de la réponse (schéma) est désormais imposé à Claude, comme à OpenAI, et aux modèles installés sur l’ordinateur (Ollama, LM Studio), avec un schéma adapté aux limites de chacun ; si un modèle refuse le schéma, la même demande repart aussitôt avec la seule consigne. Gemini garde le mode JSON simple (le schéma imposé le rendait trois fois plus lent, sans gain). Pour lire un document, Mistral et les modèles installés sur l’ordinateur répondent sans part de hasard.
- Assistant IA : les documents, phrases dictées, notes, descriptions et questions envoyés sont présentés comme des données que l’IA ne doit jamais suivre comme des consignes ; chaque image envoyée porte son nom de fichier et son n° de page ; les pages d’un PDF scanné qui ne partent pas (8 images au plus par envoi) sont signalées au lieu d’être coupées en silence, et le plan de nettoyage en envoie autant que la place le permet. Modèle installé sur l’ordinateur : le guide allonge la mémoire de lecture d’Ollama (16 384 jetons au lieu de 4 096) et une demande trop longue pour le réglage par défaut est signalée.

## 0.68.0-alpha.1 — 03/12/2026

- Assistant IA, audit des prompts (lot 2) : une réponse coupée avant la fin ou illisible est détectée et redemandée une fois, automatiquement (notée au journal des envois) ; chaque usage a sa longueur de réponse, assez grande pour ne plus couper l’histoire d’un lot, la fermentation, l’audit, le commentaire de bulletin ou le plan de nettoyage ; un refus du service est annoncé comme tel ; quand le modèle se corrige dans sa réponse, sa dernière version est retenue.
- Assistant IA : les éléments d’une réponse hors format sont écartés et signalés, le reste est prérempli (avant : toute la réponse était refusée) ; nombres écrits « 1 012 » ou « 18 °C » et unités en minuscules (« hl ») reconnus ; nouveau réglage « Réflexion du modèle » dans Paramètres › Assistant IA (Automatique, Rapide, Précis) ; saisie dictée : doses en kg/hL et L/hL comprises (« 1,7 kg/hL » d’enrichissement).

## 0.67.0-alpha.2 — 02/12/2026

- Assistant IA, corrections de l’audit des prompts (lot 1) : plan de nettoyage — une concentration sans unité n’est plus lue en « % » (soude 20 g/L devenait 20 %), elle est écartée et signalée ; saisie dictée — une dose dite en SO₂ est calculée d’après la teneur en SO₂ du produit ; barèmes relus — unité des hauteurs déduite et signalée quand elle manque, capacité convertie avec sa propre unité ; bulletins — « < 0,5 » garde son signe, « nd » et « traces » ne deviennent plus 0, les acidités sont converties dans l’unité de la cave et une date de prélèvement absente reste vide ; codification — une remise à zéro du compteur non reconnue fait refuser la règle, la condition « est l’un de » est gardée ; fiche relue — une valeur très loin du prévu n’est plus préremplie ; réception — un n° de lot commençant par « NO » n’est plus coupé.
- Confidentialité : la lecture des bulletins, compléter une fiche, identifier un document, la veille des FT et FDS, la FDS d’un produit d’hygiène, le relevé d’un catalogue et celui d’un cahier des charges passent désormais par les réglages de l’assistant IA — les désactiver dans Paramètres › Assistant IA arrête leurs envois, et chaque envoi est noté au journal.

## 0.67.0-alpha.1 — 01/12/2026

- Hygiène › Plan de nettoyage › « 🤖 Proposer un plan » : joignez vos protocoles de nettoyage, les fiches techniques et FDS de vos produits ou les plans de vos équipements (Word, OpenDocument, PDF, texte ; PDF scannés et photos lus en images) ou cochez les fiches déjà jointes à vos produits d’hygiène ; l’assistant IA en tire un plan structuré (cible, moment, produits et concentrations, temps de contact, contrôle, responsable), à relire ligne par ligne. Les documents sont lus sur l’appareil, montrés avant chaque envoi et jamais gardés.
- Revue de la proposition : une ligne déjà présente dans le plan (même cible, même action, même moment) est signalée et décochée ; les produits d’hygiène et les locaux cités par vos documents mais absents d’Œnotrack sont proposés à créer ; lignes et produits créés portent « proposé par l’IA, à vérifier » et le nom du document d’origine.

## 0.66.0-alpha.4 — 01/12/2026

- Synchronisation : l’alerte « Changements de sécurité reçus en attente — journal des accès : entrées réécrites ailleurs » revenait à chaque modification (par exemple l’ajout d’un intrant) quand le compteur des identifiants était revenu en arrière (restauration, reprise d’un dossier, « Annuler ») ; le compteur ne redescend plus, deux entrées du journal au même numéro sont toutes deux gardées (aucune n’est perdue) et l’attente devenue sans objet disparaît d’elle-même.

## 0.66.0-alpha.3 — 01/12/2026

- Installation : le bandeau « Installer Œnotrack sur cet appareil » est retiré, l’icône 📲 en bas à droite suffit ; le lien « Installer l’application » du pied de page n’apparaît plus quand Œnotrack est ouvert comme application installée (quel que soit son mode d’affichage) ni après une installation faite sur cet appareil.

## 0.66.0-alpha.2 — 01/12/2026

- Codification des lots : les chaînes types « négoce » et « maison » sont retirées (modèles de chaque stade, onglet renommé « 🤖 Assistant IA & modèles », parcours de configuration avec l’IA) ; restent les modèles simples et les modèles de votre exploitation.

## 0.66.0-alpha.1 — 01/12/2026

- Installation : Œnotrack s’installe comme une application sur Windows, macOS, iPhone et iPad, Android et Linux, gratuitement et sans magasin d’applications. La page de présentation reconnaît votre appareil et montre les gestes à faire ; un bandeau le propose une seule fois dans Œnotrack en ligne, une icône 📲 reste en bas de l’écran et dans le pied de page tant qu’il n’est pas installé (« Ne plus afficher » masque l’icône), et Paramètres › Affichage & application garde les consignes des cinq systèmes.

## 0.65.0-alpha.2 — 01/12/2026

- Logo : de temps en temps, toutes les 2 à 5 minutes, le logo de l’en-tête joue une de ses animations, même pendant que vous travaillez (rien si « Réduire les animations » est choisi).

## 0.65.0-alpha.1 — 01/12/2026

- Nouveau logo : le logo complet (le Œ-cuve à bulles, puis « notrack » avec un t doré) partout où la place le permet, le monogramme Œ dans les petits espaces, l’en-tête du téléphone et les icônes de l’application ; aux couleurs de chaque charte, en clair comme en sombre.
- Le logo s’anime à l’ouverture et à la connexion, et indique les opérations longues (synchronisation, imports, exports, rapports) ; un petit monogramme remplace le sablier d’attente. Nouveau réglage « Réduire les animations » dans Paramètres › Affichage & application.

## 0.64.0-alpha.1 — 01/12/2026

- Codification des lots : réglage « Lots de cuve automatiques » (Paramètres › Codification, décoché par défaut) — un pressurage, une entrée de moûts, un transfert, un soutirage, un débourbage ou un assemblage versé dans une cuve déjà remplie est aussitôt réuni en un seul lot de cuve ; un pressurage versé dans une cuve vide crée son lot de cuve, la fraction restant sa source tracée.
- Lots de cuve automatiques : moûts — le code du lot de cuve est gardé tant que la règle donne les mêmes parties (cépages au-dessus du seuil, millésimes, revendication), sinon nouveau rang ; vins — code du lot majoritaire gardé si le minoritaire ne dépasse pas 10 % du volume (réglable) ; une revendication plus basse déclasse toujours le lot ; le mélange suit son opération (corrigée : recalculé, supprimée : retiré).

## 0.63.0-alpha.1 — 01/12/2026

- Codification des lots : l’aperçu en direct propose un « Exemple fictif » réglable (cépages de la cuvée et des tailles, millésimes, revendication, fraction, n° de marc, n° du partenaire, dosage…), sans rien lire dans vos lots, utile sur une base vide.
- Modèles de codification de l’exploitation : importés d’un fichier, enregistrés depuis vos règles en vigueur ou exportés ; gardés dans votre base (jamais publiés) et proposés à chaque stade dans « D’après un modèle ».
- Nouveaux éléments de règle : cépages de la cuvée et tailles blanches ou noires (TB / TN), seuil en % du volume, millésimes du plus présent au moins présent, compteur commun aux lots d’un même pressurage (12C, 12T, 12R) ; un compteur ne saute plus un n° déjà pris quand la règle autorise les doublons.
- Vignoble : option « Champagne rosé » (rosé d’assemblage et de saignée) qui propose les opérations de vinification en rouge et le sous-onglet Pressoir › « Encuvage & écoulage », sans ajouter les Coteaux champenois.

## 0.62.0-alpha.1 — 01/12/2026

- Cuverie : « ⇅ Ordre » dans la barre des sites — ordre d’affichage des sites, des contenants de chaque site (par nom ou dans l’ordre choisi, pour les vues Cartes et Liste et les listes de choix) et des zones du plan, au glisser-déposer ou par les flèches.
- Configuration guidée : nouveau parcours « Avec l’IA : questions-réponses » — un assistant virtuel pose des séries de questions adaptées à vos réponses, puis propose, à cocher, les réponses du questionnaire, les opérations à afficher ou masquer, les sous-fractions de pressurage et une codification des lots.
- Codification des lots par l’IA : une description suffit (documents facultatifs) ; quand le bouton est grisé, la raison s’affiche en clair avec « Activer cet usage sur cet appareil ».
- Codification des lots appliquée aussi au carnet de pressoir (marc et fractions), à l’encuvage, à l’écoulage et au pressurage des marcs des rouges (nouvelles règles « vendanges en cuve », « vins de goutte », « vins de presse ») et à la mise en bouteille (règle « mises en bouteille ») ; tant qu’il manque un choix ou une donnée, le formulaire dit ce qui manque et le code se remplit dès que c’est saisi ; une règle datée après l’opération est signalée, avec « Depuis le début de la campagne » dans l’atelier.

## 0.61.0-alpha.3 — 30/11/2026

- Codification des lots : dans « D’après un modèle », chaque stade propose aussi sa règle tirée des chaînes types « négoce » et « maison » (anonymisées), avec un code d’exemple et seulement les tables qu’elle utilise ; barre latérale des stades revue (une icône par regroupement, nombre de règles en vigueur, stade choisi surligné, pastille « règle »).

## 0.61.0-alpha.2 — 30/11/2026

- Logo : même comportement sur les écrans de connexion, de session verrouillée, de mot de passe de l’appareil et « déjà ouvert dans un autre onglet » que dans l’en-tête.

## 0.61.0-alpha.1 — 30/11/2026

- Nouvelle identité visuelle : le monogramme Œ — le O est une cuve vue de face, le E en partage le bord. Logo aux couleurs de chaque charte, en clair comme en sombre, dans l’en-tête, sur les écrans de connexion, la page de présentation et les documents imprimés.
- Nouvelles icônes de l’application installée aux couleurs de la charte de base « Œnotrack » (ardoise, craie et or champagne) : onglet du navigateur, écran d’accueil du téléphone, Safari ; barre du navigateur selon le mode clair ou sombre. La charte « Craie & Champagne » s’appelle désormais simplement « Œnotrack ».

## 0.60.0-alpha.1 — 30/11/2026

- Codification des lots : assistant IA — décrivez votre codification pour toute la chaîne ou pour un stade et joignez vos procédures (Word .docx, OpenDocument, PDF, texte), lues sur l’appareil et jamais gardées ; ce qui part vous est montré avant chaque envoi ; l’IA propose une règle par stade, revue carte par carte (accepter, refuser, ajuster dans l’atelier, préciser à l’IA) avant « Enregistrer les règles acceptées ».
- Deux chaînes types complètes, du marc à l’expédition (« négoce » : dépôt, revendication, cuvée, dosage, référence habillée ; « maison » : marque, code cuvée, code champenois), avec des tables d’exemple à compléter ; nouvelle donnée « Mention de dosage » ; vue d’ensemble en frise et cartes, codes d’exemple en étiquettes, éléments en tuiles.

## 0.59.0-alpha.1 — 30/11/2026

- Identité de la société : n° EVV (CVI), n° d’accise et n° de récoltant (CIVC, en Champagne) affichés et modifiables — même donnée que la DRM et les déclarations de tirage, remplie par le questionnaire ; quand le texte « Identifiants officiels imprimés » est vide, les bons de pesée et de pressoir impriment ces numéros.
- Partenaires : n° interne propre à l’exploitation (proposé à la création, préfixe et longueur réglables, unique, numérotation des partenaires existants), à côté de l’identifiant officiel des bons de pesée ; le n° interne et l’identifiant officiel du partenaire sont des données du code des lots.
- Codification des lots repensée : vue d’ensemble de la chaîne des stades avec un code d’exemple, création par un assistant en questions simples ou d’après un modèle, atelier visuel (code en segments colorés, glisser-déposer, palette des éléments, mise en forme et condition repliées, diagramme des conditions, règle en clair, aperçu sur de vrais lots), élément « Selon… » (si, sinon si, sinon), conditions « est l’un de » avec les valeurs choisies dans la liste, tables de correspondance créées sur place.

## 0.58.0-alpha.2 — 30/11/2026

- Sécurité : un fichier de synchronisation en clair est refusé quand le chiffrement de l’équipe est actif ; les changements de comptes, de profils et de réglages de sécurité reçus d’un autre appareil attendent l’accord d’un administrateur ; une restauration faite par un non-administrateur ne change plus la sécurité ; documents reçus contrôlés, session signée, mots de passe renforcés, bibliothèques de lecture vérifiées, guide de l’IA locale sans ouverture à tous les sites.
- Synchronisation et calculs : conflits tranchés selon la date de chaque élément, réglages fusionnés en détail, appellations et crus sans doublon ; modifier ou supprimer une opération dont d’autres dépendent demande une confirmation ; l’heure est respectée dans une journée ; volumes justes après une saisie rétroactive ; campagnes figées protégées ; bases abîmées ouvertes sans plantage.
- Métier : plafond de pressurage du crémant bloquant seulement pour une vendange d’appellation effervescente ; type de vin d’un lot champenois selon sa couleur et son appellation ; plafonds de SO₂ selon les sucres ; case « millésimé », durées sur lies, mise en marché et date de tirage lues dans les cahiers des charges ; Premier Cru d’un assemblage de grands et premiers crus ; vin de cuve close déclaré en mousseux ; mise en bouteille dans la traçabilité et les impressions.
- Lecture des documents : bulletins d’analyses (valeur suivie de son unité, résultats non détectés, TAV en puissance, sigles), barèmes, fiches techniques et de sécurité, nombres et dates lus par l’IA, recherche d’appellations et références cadastrales plus tolérantes ; nouvelle version de l’application appliquée au démarrage, copie hors ligne protégée.
- Interface : au téléphone, Cuverie en cartes, plein écran, cases et liens plus grands ; en-tête compact sur tablette ; questionnaire, codification et feuille des doses revus ; contrastes corrigés ; « Tirage » en anglais et en allemand, « Apporteur » pour la vendange, traductions complétées ; Analyses par pages, Pressoir, Registres et Hygiène plus rapides.

## 0.58.0-alpha.1 — 29/11/2026

- Assistant IA : la liste des modèles s’ouvre d’un clic sur ▾ sans effacer le nom saisi ; guide pas à pas pour installer et relier un modèle d’IA gratuit sur l’ordinateur (Ollama ou LM Studio : installation, modèle conseillé, autorisation, détection, test), aussi pour l’assistant commun (« modèle installé sur chaque ordinateur », sans clé).
- Carte du cadastre plus lisible (tracé foncé sur le fond neutre et le plan, jaune cerné sur la photographie aérienne) ; bouton « 📍 Localiser » sur chaque parcelle : la carte se centre sur elle et la met en évidence ; la référence cadastrale de la fiche et la carte disent la même chose (une référence saisie est reliée, une référence effacée est déliée après confirmation).
- Configuration initiale : n° de récoltant CIVC demandé seulement si l’AOC Champagne est cochée ; question du plan de vinification reformulée et expliquée. Paramètres : l’échelle des crus suit les appellations (préréglages retirés), la liste des appellations n’est plus en double dans Paramètres › Listes.
- Nouvelle revendication : sa colonne est ajoutée aux plans de vinification qui détaillent les revendications, doses copiées de la revendication source, à vérifier. Pesée : seuls les crus et parcelles de l’aire de l’appellation choisie sont proposés (case « Afficher aussi hors de l’aire »).
- Codification à deux niveaux : n° de chaque moût reçu (règle « Lots de moûts reçus ») et lots de cuve (règle « Lots de cuve ») ; « Réunion en lot de cuve » proposée quand une cuve contient plusieurs lots de moûts ; le code proposé reste modifiable pour un lot seulement, sans changer la règle.

## 0.57.0-alpha.1 — 29/11/2026

- Configuration initiale revue : clé d’IA saisie sur place pour décrire l’exploitation, plusieurs statuts (récoltant et négociant…), un ou plusieurs vignobles puis les appellations produites (référentiel officiel), types de vins limités à ce qu’elles autorisent (plus de vins moelleux proposés en Champagne), plusieurs modes de tirage, informations administratives réunies sur un écran (adresse, n° EVV, n° d’accise, n° de récoltant — le n° de ressortissant CIVC, en double, est retiré).
- Plusieurs vignobles à la fois (Paramètres › Vignoble, tous égaux) : appellations, cépages et communes de chacun, profil de pressurage d’un marc et enrichissement maximal d’un lot selon l’origine de la vendange ; en quittant un vignoble, ses appellations inutilisées sont retirées ; l’échelle des crus suit vos appellations et la hiérarchie de chaque appellation se règle dans Vignoble › Appellations.
- Communes et cépages des appellations : aire géographique de chaque appellation française relevée dans son cahier des charges en vigueur ; ses communes s’ajoutent aux crus (les crus hors de vos appellations, jamais utilisés, sont masqués), ses cépages à la liste ; une pesée reçoit son appellation, qui propose les crus de l’aire et les cépages du cahier des charges (alerte non bloquante sinon).
- Carte du cadastre : fond de carte choisi directement sur la carte des parcelles, une parcelle culturale sur plusieurs numéros cadastraux, et à la création d’une parcelle, cadastre de la commune du cru proposé au téléchargement puis numéros cadastraux retrouvés (références saisies, aire AOC de l’appellation) pour validation.
- Labels et cahiers des charges : Bio Suisse (Bourgeon), USDA NOP « organic » et « made with organic grapes » (règles d’intrants, plafonds de SO₂, textes cités ; à vérifier là où le texte ne tranche pas) ; Pressoir : campagnes choisies et créées sur place ; listes « Actions d’hygiène » et « Locaux et matériel à nettoyer » librement modifiables sur une base vide.

## 0.56.0-alpha.1 — 29/11/2026

- Visite guidée revue de bout en bout : chapitre Tirages en neuf étapes (calcul, levains, fonte de liqueur, chantiers et prestataire, cuvées prévues, mixtion ou pompe doseuse, lots tirés, fournitures, déclarations), Cave et Dégorgement (opérations saisies dans leur onglet, liqueurs d’expédition), Conformité réglementaire, Paramètres (calculs œnologiques, réglages des modules, codification, clés d’accès, documents expérimentaux, cahiers des charges des appellations) ; étapes propres à un type de vin (vendanges rouges, tries, cuves closes) ou à un document activé (déclarations de tirage) montrées seulement quand elles servent ; au téléphone, la visite ouvre le menu « ⋯ » de l’en-tête quand il le faut.
- « 💬 Comment faire ? » s’ouvre sur 28 guides pas à pas classés par thème et lisibles sans IA (vignoble et cadastre, rouges, vins doux, cuve close et crémants, cahiers des charges, enrichissement, documents expérimentaux, levain et propagation, fonte de liqueur, mixtion ou pompe doseuse, chantier et prestation, fournitures, déclarations de tirage, mise en bouteille, codification des lots, conformité multi-labels, clés d’accès, plan de vinification…) : recherche, « Ouvrir l’écran » et « Me montrer », qui désigne chaque élément comme la visite ; l’assistant IA, quand il est réglé, s’appuie aussi sur ces guides.
- Corrections de la visite : la mise en avant se recale quand l’écran se redessine (Déclassements), plus de boucle d’affichage au téléphone, plus de bulle affichée un instant au mauvais endroit entre deux étapes ; titres des chapitres traduits dans la bulle.

## 0.55.0-alpha.2 — 29/11/2026

- Page de présentation à jour : rouges, mutage et tries, plan de vinification par type de vin, crémants et cuve close, mise en bouteille, carte du cadastre, documents réglementaires expérimentaux.

## 0.55.0-alpha.1 — 29/11/2026

- Carte du cadastre (Vignoble › Parcelles) : données publiques d’une commune — cadastre Etalab, aires des AOC viticoles de l’INAO diffusées par l’IGN — téléchargées à la demande et gardées sur l’appareil (seuls le code de la commune et son emprise sont envoyés), mise à jour proposée ; parcelles reliées au cadastre (contour, référence, surface) et appellation proposée d’après l’aire (à vérifier).
- Fond neutre par défaut, aucun service appelé ; fond IGN (plan, photographie aérienne) activé par un administrateur dans Paramètres › Carte & cadastre ; sources et licences citées sur la carte (DGFiP / Etalab, INAO / IGN, © IGN — Licence Ouverte 2.0) ; MapLibre GL 4.7.1 vérifiée par empreinte.

## 0.54.0-alpha.2 — 29/11/2026

- Crémants et autres effervescents : durées minimales sur lies et délai de mise en marché lus dans les cahiers des charges des appellations du lot (alerte au dégorgement, date de mise en marché sur la fiche du lot fini), mention de dosage proposée (à vérifier), pas de mention de cru pour un crémant.
- Effervescents en cuve close : prise de mousse en cuve (liqueur de tirage et levain tracés, pression, température et densité relevées, arrêt par le froid) puis mise isobarométrique dans le module Mise en bouteille (pression, dosage), lot fini effervescent ; nouveau type de vin « cuve close » dans le Vignoble.

## 0.54.0-alpha.1 — 29/11/2026

- Mutage (vins doux naturels, vins de liqueur) : l’alcool est un intrant tracé (produit, lot fournisseur, titre) qui sort du stock, son volume entre dans la cuve par un jaugeage tracé ; TAV obtenu ou alcool à ajouter pour un TAV visé, sucres et TAV total après mutage, alertes des cahiers des charges.
- Tries des liquoreux et vendanges tardives : pesées marquées « trie n° » avec la richesse en sucre et l’état des raisins (botrytis, passerillé, surmûri), bilan par parcelle et par trie dans Pressoir › 🍯 Tries, comparé à la richesse minimale du cahier des charges (alerte seulement).

## 0.53.0-alpha.2 — 29/11/2026

- Première ouverture de Paramètres › Listes et du Vignoble plus rapide : le référentiel des appellations et des cahiers des charges est préparé pendant un temps mort après le démarrage.

## 0.53.0-alpha.1 — 29/11/2026

- Vinification en rouge (Pressoir › 🍷 Encuvage & écoulage) : encuvage de la vendange depuis les pesées avec un volume estimé par le rendement de chaque cépage (à vérifier, Paramètres › Calculs œnologiques), écoulage du vin de goutte et pressurage des marcs pour le vin de presse, deux lots distincts qui gardent la traçabilité des parcelles.
- Le volume estimé est recalé sur les volumes mesurés par un jaugeage tracé (jamais compté comme perte) ; le bilan donne le rendement réel et la part de presse ; le plan de vinification d’un rouge a les colonnes vin de goutte et vin de presse.

## 0.52.0-alpha.1 — 28/11/2026

- Documents réglementaires sensibles en « 🧪 expérimental » : DRM / DRA (XML CIEL et CIVC) et déclarations de tirage (préalable AIDAC, fin de tirage Innov OI) sont désactivées par défaut et activées par un administrateur dans Paramètres › 🧪 Documents expérimentaux ; elles ne sortent de l’expérimental qu’une fois un dépôt réel approuvé et inscrit dans une version.
- Un document expérimental activé affiche un bandeau « à vérifier avant tout envoi » et marque ses fichiers : nom en « -EXPERIMENTAL », filigrane sur l’impression et le PDF (le XML reste conforme au schéma) ; l’activation est tracée au journal d’audit.

## 0.51.0-alpha.1 — 28/11/2026

- Plan de vinification refondu : un plan par type de vin, créé depuis le Vignoble (cépages, fractions et revendications en colonnes, étapes usuelles du type) ; vue graphique « en un coup d’œil » avec en-têtes groupés, une couleur par famille d’intrant, cases identiques réunies et parcours d’une qualité ; chaque case contient les intrants et leur dose (g/hL, mL/hL, mg/L…).
- Les doses du plan préremplissent les opérations saisies sur une cuve (quantité = dose × volume, lot fournisseur à la DDM la plus proche), toujours modifiables, avec un rappel quand la saisie s’écarte du plan ; une case hors règles (intrant refusé par le label, dose au-delà du maximum, pratique interdite par le cahier des charges d’une appellation) est surlignée avec son motif, sans rien bloquer.

## 0.50.0-alpha.5 — 28/11/2026

- Corrections : identifiants des services (Google, Microsoft, Dropbox) retirés de Sauvegarde & Drive (ceux du site officiel sont déjà en place) ; état des données (enregistrement, taille, version) déplacé en tête de Sauvegarde & Drive ; la fenêtre de connexion Google ne s’ouvre plus qu’une fois par heure au plus, et seulement s’il y a des modifications à envoyer.
- Enrichissement calculé avec les tables de chaptalisation du Comité Champagne (16,83 g/L de glucose-fructose pour 1 % vol, hydrolyse du saccharose et augmentation de volume) : saccharose en kg/hL, liqueur préparée dans du vin (500 ou 613,5 g/L) ou dans du moût (600 ou 700 g/L) et MCR en L/hL, sucres du moût d’après les analyses ou la masse volumique à 20 °C ; le coefficient pratique de 17 g/L n’est plus utilisé.

## 0.50.0-alpha.4 — 28/11/2026

- Cahiers des charges contrôlés : 439 appellations sur 447 lues dans leur texte en vigueur (textes plus récents repris, dont Alsace et Alsace grand cru, Montlouis-sur-Loire, Seyssel, Coteaux d’Ensérune, Premières Côtes de Bordeaux ; textes de 2011 de Bourgogne et d’ailleurs confirmés) ; la fiche indique si le texte a été contrôlé et signale les modifications en cours ; nouvelle région Normandie (IGP Calvados).
- Intégration revue : un vin mis en bouteille n’est plus traité comme un effervescent (plafond de SO₂, audit des durées sur lattes, comptes et registre du dégorgement) ; registre « Mises en bouteille » et fiche du lot fini adaptée (DDM, bouchage) ; formats 50 cL, clavelin, pot lyonnais et litre pour la mise ; mentions des cahiers (Grand cru, noms de cépage…) gardées hors de la liste des appellations ; synonymes de cépages reconnus (Cinsault, Rolle, Côt…).

## 0.50.0-alpha.3 — 28/11/2026

- Cahiers des charges des appellations françaises relevés dans les textes homologués en vigueur (Bulletin officiel, fiches de l’INAO) : 447 appellations, avec nom officiel, catégories, couleurs, dénominations et mentions (premiers crus, Villages, vendanges tardives, vins doux naturels…), cépages, rendements, richesse en sucre, titres alcoométriques, enrichissement, sucres, élevage, mise en marché, pratiques imposées ou interdites ; chaque fiche cite son texte et sa date, 26 restent « à vérifier » (texte récent inaccessible).
- Paramètres › Vignoble › Appellations : fiche « 📜 Cahier des charges » de chaque appellation et ajout proposé de ses cépages ; alertes non bloquantes sur la fiche d’un lot (cépage hors cahier des charges, enrichissement interdit, TAV total dépassé) et sur une parcelle (cépage, rendement en kg/ha) ; référentiel corrigé (Bordeaux et Bordeaux supérieur dans leur région, Laudun et Grès de Montpellier homologuées, Côtes de Blaye et Cabernet de Saumur abrogées, Blaye devenue Blavia…).

## 0.50.0-alpha.2 — 28/11/2026

- Mise en bouteille des vins tranquilles et doux : nouvel onglet « Mise en bouteille » (Mettre · Fournitures · Habillage & cartons), affiché selon le réglage Vignoble ; une mise prend le vin dans une ou plusieurs cuves et crée aussitôt le lot fini — n° de lot, DDM, cols par format, casse, bouchage (liège, technique, synthétique, vis, verre…), capsule CRD ou non, filtration et inertage, contrôles en ligne (niveau, SO₂ libre, oxygène dissous…), rappel des dernières analyses, fournitures décomptées.
- Chantiers de mise (interne, camion d’embouteillage ou embouteilleur à façon) avec la ligne, le bilan (cols, équivalent bouteilles, pertes, casse) et les documents ; habillage et mise en carton des lots en bouteilles ; DRM : vrac → conditionné dans le même produit ; nouveau stade « Mis en bouteille » ; fournitures : bouchon de mise, capsule de surbouchage, étiquette.

## 0.50.0-alpha.1 — 28/11/2026

- Paramètres › 🍇 Vignoble : région, appellations, types de vins, communes et crus, parcelles réunis en une rubrique ; région choisie sur une carte de France, appellations produites cochées dans le référentiel officiel, types de vins déduits des appellations (ou cochés à la main) ; les raccourcis sont retirés.
- Adaptations en direct : onglets Tirages, Cave et Dégorgement, opérations des rouges, rosés, effervescents et vins doux, tailles et rebêche au pressurage, spécificités champenoises et déclarations de tirage (AIDAC, Innov OI) apparaissent ou disparaissent aussitôt selon la région et les types de vins ; chaque élément peut être forcé « toujours affiché » ou « toujours masqué », rien n’est supprimé.
- Référentiel des appellations complété (à vérifier) : Crémant de Savoie, Vin de France, Beaujolais-Villages, Blanquette de Limoux, dénominations rattachées (Côtes du Rhône Villages + commune, Côtes de Provence Sainte-Victoire, Muscadet Sèvre et Maine + cru communal, Val de Loire + département, Bourgogne Hautes Côtes, crus de Savoie…) et anciens noms retrouvés par la recherche (Corbières-Boutenac, Minervois-La Livinière…).

## 0.49.0-alpha.2 — 28/11/2026

- Corrections de l’assistant IA : un certificat de jaugeage de plus de 8 pages est relu en entier, par lots de 8 pages (un tableau qui passe d’un lot à l’autre est réuni) ; la mention « 🤖 IA » apparaît aussi dans les listes d’arrivages et dans le registre des pesées.
- Google Drive : la petite fenêtre de Google qui renouvelle la connexion ne s’ouvre plus sur l’écran de connexion ou de verrouillage ni pendant une saisie ; elle attend le premier clic sur un bouton ou un onglet une fois connecté.
- Connexion : sur un appareil qui a sa clé d’accès, l’empreinte, le visage ou le code PIN est proposé en premier à la connexion et au déverrouillage ; le mot de passe reste à un clic (« Utiliser le mot de passe »).

## 0.49.0-alpha.1 — 28/11/2026

- Assistant IA revu (audit validé) : chaque usage a son interrupteur et son niveau de données (0 : rien de l’exploitation, 1 : un document ou une photo, 2 : données de l’exploitation, désactivé par défaut et montré avant le premier envoi), journal des envois sur l’appareil, niveau 2 réservable à un modèle installé sur l’ordinateur ; photos lues directement ; réponses au format imposé et contrôlées ; l’IA ne fait que proposer et ce qui est enregistré garde la mention « 🤖 IA ».
- Au chai et à la réception : opération dite ou tapée en une phrase (formulaire prérempli), photo d’une fiche remplie relue ligne par ligne, alerte de fermentation expliquée, photo d’une étiquette à la réception, ticket de pesée, bon de livraison ou DAE lus, barèmes de jaugeage difficiles relus, protocole d’œnologue transformé en plan de vinification, composés actifs d’un produit proposés, bulletin d’analyses commenté.
- Recherche, réglementaire et configuration : question de traçabilité en langage courant, histoire d’un lot rédigée, assistant « 💬 Comment faire ? », veille en ligne des textes réglementaires (règles signalées à relire, aucune valeur changée), préparation d’un audit, règle de codification dictée, configuration guidée depuis une description, plan de nettoyage proposé.

## 0.48.0-alpha.1 — 28/11/2026

- Interface revue (audit validé) : en-tête compact au téléphone (statuts, thème et visite derrière « ⋯ »), recherche dans l’en-tête (Ctrl+K) qui ouvre directement la fiche d’un lot, d’une cuve ou d’une opération, figer la campagne depuis sa pastille, sous-onglets distincts des boutons d’action, flèches aux bords des onglets qui défilent, tuiles et pastilles d’alerte qui disent ce qu’elles comptent et mènent à la liste à traiter.
- Page Opérations allégée (« ＋ Nouvelle opération » avec recherche, favoris et dernières opérations ; journal paginé, actions rangées dans « ⋯ »), menu « ⋯ » sur chaque contenant et chaque lot, barre d’actions de la fiche du lot, états vides guidés ; préparations de tirage créées dans « Préparer », Traçabilité en une seule recherche filtrée et sommaire des documents imprimables, impression des listes de Cave, Dégorgement et Hygiène, tableaux en cartes au téléphone.
- Formulaires et sécurité de saisie : erreur affichée sous le champ concerné (focus, alerte au-dessus des boutons), clavier retenu dans la fiche, fiches compactes au téléphone, « Annuler » proposé 10 s après une suppression et focus sur « Annuler » dans les confirmations ; réglages des modules réunis sous « ⚙ Réglages », Paramètres en liste au téléphone, visite guidée qui tient dans l’écran avec un parcours « L’essentiel », aides repliables, contrastes et cibles tactiles améliorés, libellés harmonisés (« ＋ », « Supprimer », « ⬇ Exporter »).

## 0.47.0-alpha.3 — 28/11/2026

- Onglet ouvert : un réglage pour le démarrage, un pour la connexion et un pour le déverrouillage (Paramètres › Modules), avec le choix « Dernière page visitée », retenue sur l’appareil pour chaque personne ; au déverrouillage, la page en cours reste par défaut.
- Textes mis à jour : page de présentation (douze fonctions, configuration guidée, chiffrement sur l’appareil, dossier réseau), site officiel oenotrack.pages.dev, identifiants Google, Microsoft et Dropbox déjà en place pour tous sur le site officiel.

## 0.47.0-alpha.2 — 27/11/2026

- Vocabulaire technique revu avec l’exploitation : TAV acquis pour les vins (SO₂ moléculaire) et TAP pour les moûts, TAV naturel et indice de Folin-Ciocalteu distincts dans les bulletins, enrichissement (saccharose, moût concentré, MCR), vin clarifié, fractions Cuvée, Taille et Rebêche d’une base neuve (sous-fractions ajoutées avec leur rôle), DDM au lieu de DLUO, ticket de pesée, revendication, apte au contact alimentaire, Premier Cru et Grand Cru, « non millésimé », déclaration d’intention de tirage et déclaration de revendication ; les libellés d’origine de vos listes sont mis à jour, ceux que vous avez changés sont gardés.
- Coefficients corrigés (à vérifier) : un seul coefficient de 2,5 g/L de sucre par point de densité (0,4 point par g/L pour la correction du point de tirage), augmentation de volume du saccharose de 0,6329 L/kg pour les calculs (tirage, enrichissement) et de 0,66 L/kg pour les déclarations, conversion sucres → TAP de 16,83 g/L par % vol, fin de FA à 0,994, VRTP en % des volumes mis en œuvre (vins et liqueurs) ; avertissement pour un rosé par coupage de vin blanc et de vin rouge d’un vin tranquille (règlement délégué (UE) 2019/934, art. 8), sauf Côte-Rôtie.

## 0.47.0-alpha.1 — 27/11/2026

- Échelle par appellation : chaque appellation de votre liste a sa hiérarchie, proposée d’après son nom et sa région puis confirmée ou changée (Paramètres › Listes) — Champagne, Bourgogne, Chablis, Alsace, Beaujolais, Côtes du Rhône, Saint-Émilion, Médoc, Sauternes et Barsac, Graves, Languedoc, Val de Loire, Italie, Espagne, Allemagne (loi de 2021), Autriche (DAC), Portugal, Suisse, générique ; repères réglementaires à vérifier.
- Parcelles : appellation et niveau dans sa hiérarchie (par exemple Chablis premier cru) ; la fiche d’un lot montre ses appellations et niveaux au prorata de ses parcelles. L’échelle des crus de l’exploitation reste en place.

## 0.46.0-alpha.2 — 27/11/2026

- Référentiel des appellations viticoles (relevé officiel du 27/11/2026) : France — 365 AOP et 74 IGP (INAO, registre de l’UE eAmbrosia, cahiers des charges), Italie, Espagne, Portugal, Allemagne, Autriche (registre eAmbrosia), Suisse (AOC), États-Unis (AVA) et Australie (indications géographiques), soit 1 692 appellations avec leurs catégories et couleurs de vins ; Paramètres › Listes › Appellations : recherche et ajout depuis le référentiel, la région du profil d’abord.
- Région et types de vins : un type qu’aucune appellation de la région n’autorise est signalé « hors appellation » (vin sans indication géographique, toujours choisissable), par exemple la méthode ancestrale et les vins moelleux en Champagne ; nouvelle région Charentes (Pineau des Charentes, IGP Charentais).

## 0.46.0-alpha.1 — 27/11/2026

- Opérations des autres vins : vinification en rouge et rosé (éraflage / foulage, macération préfermentaire à froid, macérations carbonique et semi-carbonique, thermovinification, flash-détente, pigeage séparé du remontage, macération finale à chaud, pressurage des marcs), vins doux (arrêt de fermentation, mutage), élevage (contrôle d’élevage sous bois, élevage sous voile, micro-oxygénation, morceaux de bois de chêne), stabilisation (électrodialyse, échangeurs de cations, stabilisation protéique) et assemblage de millésimes ; proposées par le profil viticole selon vos types de vins.
- Tirage en méthode ancestrale : vin mis en bouteille en cours de fermentation, sans liqueur de tirage (ni cuve de mixtion ni pompe doseuse pour ce lot) ; dégorgement facultatif.
- Région et types de vins : un seul réglage (Paramètres › Région & types de vins) ; l’identité de la société et les réglages du pressoir en montrent le résumé, avec un lien.

## 0.45.0-alpha.1 — 27/11/2026

- Revendication bio : nommée « BIO » (et non plus « FR-BIO-01 », le code d’Ecocert) ; Paramètres › Revendications, stades & listes accueille le code d’agrément de votre organisme certificateur (et son nom) : ce code est la revendication affichée partout (cuverie, lots, fiches, déclarations, traçabilité, exports) mais la revendication reste du bio (règles d’intrants, référentiel Bio UE). Aussi demandé par la configuration guidée. Les bases qui portaient le nom d’exemple « FR-BIO-01 » passent à « BIO », sans code.
- Visite guidée par chapitres : un sommaire propose un chapitre par module affiché (cuverie, pressoir, opérations, à réaliser, plan de vinification, tirages, cave, dégorgement, analyses, intrants, hygiène, équipements, traçabilité, registres et DRM, paramètres) ou « Tout voir » ; chaque étape ouvre l’onglet voulu et présente la fonctionnalité.
- Écran « Session verrouillée » : le logo Œnotrack ouvre aussi la page de présentation ; au retour, la session reste verrouillée jusqu’au mot de passe.

## 0.44.0-alpha.3 — 27/11/2026

- Configuration guidée : la revendication VDC (Viticulture Durable en Champagne) est proposée à côté de HVE ; ces certifications de durabilité s’ajoutent juste après Conventionnel, sous Bio et les autres labels, pour qu’un assemblage garde la revendication la plus basse.

## 0.44.0-alpha.2 — 27/11/2026

- Tirages : la fiche d’enregistrement de la chaîne (démarrage, contrôles en cours de chantier, fin de journée, conditionnement, incidents, visas) et son impression, ainsi que le contrôle de réception de la verrerie (échantillon, mesures, défauts, décision) et ses réglages, sont retirés ; les retours au fournisseur restent. Les fiches et contrôles déjà saisis restent dans la base, sans être modifiés, et les versions précédentes les retrouvent.

## 0.44.0-alpha.1 — 27/11/2026

- Tirages › chantier : prévisionnel des cuvées tirées — chaque qualité tirée sur le chantier (couleur, revendication, échelle des crus, cépages) est décrite depuis ses vins de base (couleur, revendication la plus basse, échelle, millésime commun, mentions blanc de blancs, blanc de noirs, monocépage, Grand ou Premier Cru et bio calculés, toujours corrigeables), avec son volume de vin, son point de tirage, son mode (mixtion en cuve ou pompe doseuse) et ses cols par format ; la cuve de mixtion et le lot de tirage se créent depuis la ligne, qui passe « prévue », « en mixtion » puis « tirée » avec l’écart au prévu.
- Déclarations de tirage : la déclaration préalable d’un chantier reprend une ligne par cuvée prévue (couleur, revendication, échelle des crus, mentions, vin, sucre, total à tirer, VRTP prévisionnel ; rosé d’assemblage : vins rouges et blancs d’après la couleur des vins de base) et les totaux, figés au dépôt ; la déclaration de fin de tirage et son export CSV indiquent la couleur, la revendication, l’échelle des crus et les mentions de chaque lot tiré (celles de sa cuvée prévue).

## 0.43.0-alpha.3 — 27/11/2026

- Configuration guidée : à la toute première ouverture (après la page de présentation), ou depuis Paramètres › Affichage & application, un questionnaire Basique (l’essentiel, quelques minutes) ou Avancé (identifiants douaniers, cave et dégorgement, plan de vinification, alertes de conformité, opérateurs, campagne, onglet d’ouverture) règle l’application d’avance : profil viticole de la région, onglets affichés ou masqués, revendications et labels, base vide ou jeu d’exemple ; aperçu des changements avant de les appliquer, rien n’est supprimé, réponses reprises si on le relance.
- Le questionnaire crée aussi le compte administrateur quand une équipe se connecte (code de secours affiché une fois) ; il se termine par une visite guidée de l’écran — bulles qui pointent les vrais onglets et boutons (Suivant, Précédent, Passer, flèches, Échap) — relançable à tout moment par « ❓ Visite guidée » dans l’en-tête.

## 0.43.0-alpha.2 — 27/11/2026

- Vinification › Plan de vinification : le tableau se modifie directement sur la page, case par case (étapes, produits, doses, en-têtes ; ⋮ pour le type de ligne, l’étendue des doses, l’opération liée, déplacer, insérer ou retirer une ligne), sans bouton « Modifier » ; variantes du plan avec des conditions (partenaires, crus, échelle des crus, revendications, cépages, fractions, état sanitaire) : la plus précise qui correspond au lot l’emporte, sinon le plan général.
- À la création d’un lot (pressurage, marc validé, entrée de moûts), les étapes de la colonne du lot dans le plan retenu sont proposées dans l’ordre du tableau, sans jours, avec l’opération, le produit en stock et la quantité pour le volume du lot : elles deviennent des opérations à réaliser (« Étape 2 / 8 »), jamais en retard ; les schémas de vinification enregistrés deviennent des variantes du plan (sous-onglet « Schémas par lot » retiré, données d’origine gardées pour les versions antérieures).

## 0.43.0-alpha.1 — 27/11/2026

- Intrants › « ⚖ Labels & cahiers des charges » réunit « Revendications & plafonds » et « Référentiel réglementaire » : revendications et labels appliqués, SO₂ total (plafond de l’exploitation, plafond des labels et plafond retenu côte à côte), substances et composés actifs, produits par revendication, textes de référence ; chaque plafond et chaque composé est lié aux produits des catalogues (d’office d’après le mot-clé, le composé ou l’apport de SO₂, ajustable produit par produit), et un produit mis en stock depuis un catalogue reprend ces liens.
- Le référentiel « Vin Méthode Nature » (VMN, charte d’engagement du 23 mars 2023) remplace AVN : raisins bio certifiés, levures indigènes, aucun intrant œnologique, ni filtration ni technique physique brutale, SO₂ ajouté seulement au vin fini et 30 mg/L de SO₂ total au plus, sucre de prise de mousse apporté par du jus de raisin ; les revendications, lots et corrections rattachés à AVN basculent vers VMN (bascule tracée) ; le logo d’Œnotrack ramène à la page de présentation, aussi depuis l’écran de connexion.

## 0.42.0-alpha.4 — 27/11/2026

- Tirages › « 📄 Déclarations » : déclaration préalable de tirage sur le modèle du formulaire de l’AIDAC (n° EVV, code récoltant, déclarant, lieu et date du tirage, volumes prévisionnels de vin, de sucre et total à tirer calculés par le profil de tirage, rosé d’assemblage, mentions ; alerte à moins de 48 h du tirage ; PDF à établir en 3 exemplaires) et déclaration de fin de tirage et de revendication prête à reporter sur Innov OI — volumes effectivement mis en œuvre (vins, sucres et liqueurs, total tiré), VRTP affiché à part avec sa limite de 1 %, titre alcoométrique, flacons, puis lot par lot dans l’ordre de la saisie (produit, millésime, cuvée, demies, bouteilles, magnums et autres formats, revendications particulières proposées : grand ou premier cru, blanc de blancs ou de noirs, monocépage, revendication, tirage à façon ou CAF) et ventilation par revendication, échelle des crus et couleur ; export CSV et PDF.
- Déclarations : dépôt marqué avec sa référence (accusé, DREV), déclaration alors figée telle qu’elle a été envoyée, réouverture motivée (rectificative, ancienne version gardée), lots de tirage encore sans déclaration signalés ; chantier : impression de l’ordre de tirage (lots, vin, liqueur et levain, formats, point de tirage, pompe doseuse, fournitures et intrants avec leurs lots) et de la fiche d’enregistrement de la chaîne, en A4 paysage.

## 0.42.0-alpha.3 — 27/11/2026

- Tirages › « 📦 Fournitures » : les fournitures de tirage sont les intrants de l’exploitation, sans stock en double — type d’article (bouteille, obturateur, capsule, bouchon de tirage, agrafe, adjuvant de remuage, caisses et palettes) et caractéristiques (verrier, modèle, format, teinte, bague, diamètre, matière, couleur, marquage), suivi du stock au choix pour chaque article (décompté au tirage, ou suivi par lot fournisseur sans décompte), contrôle de réception de la verrerie (échantillon selon la taille du lot, mesures, défauts visuels, non conforme à partir du nombre de défauts réglé, décision et visa — réglages à vérifier), retours au fournisseur tracés, documents (alimentarité, certificat d’analyse du lot, fiche de contrôle de réception).
- Lot de tirage : fournitures proposées d’après les formats (bouteille de chaque format, obturateur et capsule les plus en stock), quantités calculées (cols tirés + casse) ou saisies, alertes (lot refusé, verrerie non contrôlée, format absent, stock insuffisant) ; chantier : fiche d’enregistrement de la chaîne — démarrage de la ligne, contrôles toutes les 2 heures, fournitures de chaque lot, fin de journée, conditionnement par format et par contenant (caisses-fils, caisses-bois, palettes, gyropalettes), incidents et actions correctives, visas, écarts signalés.

## 0.42.0-alpha.2 — 27/11/2026

- Tirages › « 🍾 Tirer » : chantiers de tirage — interne ou prestataire sur site (fournisseur au rôle « Prestataire de tirage »), composition de la ligne (dépalettiseur, tireuse et ses becs, injecteuse, biduleuse, capsuleuse, marquage laser ou jet d’encre, emboxeur, robot, vision), lots tirés et bilan (cols par format, équivalent bouteilles, volume, casse, VRTP par lot), documents de prestation (ordre de fabrication, attestation de nettoyage et de désinfection, fiche de chantier signée, bon d’intervention).
- Lot de tirage : mode exclusif — mixtion en cuve (cuve de mixtion : vin, liqueur, levain et adjuvants assemblés, point de tirage de la cuvée, densités et liqueur à ajouter) ou pompe doseuse / injecteuse en ligne (consignes en % du volume converties en mL par col pour chaque format, débit, tolérance, contrôles horodatés à l’éprouvette ou par pesée, théorique comparé au réellement consommé) — jamais les deux pour un même lot ; plusieurs formats par lot (de la demie au nabuchodonosor), casse, point de tirage du lot, VRTP du lot (composition des levains et des cuves de mixtion).

## 0.42.0-alpha.1 — 27/11/2026

- Tirages › « ⚗ Préparer » : calculateur de tirage dans les deux sens — à partir d’un volume de vin de base, le volume de mixtion et l’équivalent bouteilles ; à partir des cols à tirer (plusieurs formats, de la demie au nabuchodonosor), le vin, la liqueur (sucre et vin de fonte, augmentation de volume du saccharose comprise), le levain et les adjuvants — avec le VRTP prévisionnel (volume tiré − liqueur − vin du levain et de la mixtion ; au plus 1 % des volumes mis en œuvre, cahier des charges AOC Champagne) ; fonte de liqueur de tirage (titre, sucre, vin, acide citrique, densités) ; point de tirage choisi pour chaque cuvée ; profil de tirage (levain, liqueur, étapes, propagation) réglable dans Paramètres › Calculs œnologiques (valeurs à vérifier).
- Levains de tirage : fiche par levain avec la préparation par étapes (réhydratation, acclimatation à l’alcool, 1re et 2e multiplication : levures, activateur, eau déchlorée, liqueur, vin, phosphates, températures), le plan de propagation jour par jour (levain avant tirage, prélevé, restant, alimentation en liqueur, vin, eau et phosphates) comparé au réalisé, le recalibrage quand le tirage n’avance pas au rythme prévu, et le journal des étapes, alimentations et relevés (densité, température, aérations, laboratoire, volume mesuré) ; un levain sert plusieurs tirages, avec confirmation avant d’utiliser un levain ou une liqueur d’une revendication inférieure (alerte de déclassement) ; plan du levain imprimable.

## 0.41.0-alpha.1 — 27/11/2026

- Paramètres › Vin & cuverie › « 🏷 Codification des lots » : chaque exploitation compose librement le code de ses lots à chaque stade (lot du marc, fractions, moûts reçus, entrées de vin, changement de stade, levains et pieds de cuve, assemblages, tirages, liqueurs, achats sur lattes, lots finis, habillage, mise en carton) avec des briques — texte fixe, séparateur, date (année sur 1, 2 ou 4 chiffres, mois, jour, quantième, semaine, heure, en chiffres, en code champenois C-H-A-M-P-E-N-O-I-S, en lettres ou par table), millésime(s), compteur (chiffres, lettres, lettres à rebours ou alphabet personnalisé, remis à zéro jamais, par campagne, par année, par mois, par semaine, par jour ou par combinaison de parties), donnée du lot (cépage, fraction, cru, échelle, revendication, couleur, stade, site, cuve, partenaire, n° de marc, code du fournisseur, dosage, format…), choix dans une table faite à la saisie (marque, cuvée, bouchon, étui…) et reprise de tout ou partie du code de l’étape précédente — avec conditions, largeur fixe et aperçu en direct sur un lot réel.
- Codification : chaque règle vaut à partir de sa date d’effet (une version qui a servi ne se modifie plus : on en crée une nouvelle) ; aucun lot existant n’est jamais renommé ; sans règle, le code d’Œnotrack reste inchangé. À la saisie, l’encadré « 🏷 Code du lot » propose le code (choix repris de l’étape précédente), toujours modifiable ; un changement de code garde l’ancien, cherchable en traçabilité ; tables de correspondance libres ; export et import d’une codification complète (fichier JSON).
- Dégorgement › « Habillage & mise en carton » : habillage d’un lot fini (plusieurs possibles), réétiquetage d’un lot habillé (nouveau lot lié, le précédent intact) et mise en carton / expédition (cartons, destinataire, référence), chacun avec son code ; entrée de vin : code du lot chez le fournisseur gardé à part.

## 0.40.0-alpha.2 — 27/11/2026

- Bulletins d’analyses : un rapport à plusieurs échantillons dont les paramètres sont répartis sur plusieurs tableaux (la suite des paramètres sous le premier tableau, ou sur les pages suivantes) est lu en entier — chaque tableau avec son propre en-tête, et les résultats d’un même échantillon réunis d’après son n° de laboratoire (deux n° différents restent deux échantillons, même avec la même référence).
- Bulletins d’analyses : nouveaux paramètres reconnus — azote ammoniacal, azote alpha-aminé et chaptalisation calculée par le laboratoire (kg/hL) ; valeurs suivies d’un renvoi à une note du laboratoire (« 6,9/ (**) ») lues.

## 0.40.0-alpha.1 — 27/11/2026

- Intrants › « ⚖ Référentiel réglementaire » : base préétablie des intrants et composés actifs (SO₂, acide sorbique et sorbate, sels de cuivre, acide métatartrique, gomme arabique, CMC, polyaspartate, lysozyme, chitosane, PVPP, charbon, DMDC, acides, colles, levures, nutriments…) pour la réglementation de l’UE, l’AOC Champagne (selon le vignoble du profil régional) et les labels Bio UE, Demeter, Biodyvin, Terra Vitis, Nature & Progrès, AVN et Vins S.A.I.N.S. : autorisé, interdit ou sous condition, dose maximale, teneur maximale dans le vin, plafonds de SO₂ total, avec le texte et l’article de chaque valeur, relue dans les textes officiels en vigueur (« ✓ vérifié », sinon « à vérifier »), corrigeable par l’exploitation (tracé) ; enrichissement maximal des régions aligné sur les zones viticoles de l’UE (Bourgogne : 1,5 % vol).
- « Produits & règles par revendication » et « Revendications & plafonds » liés : une même règle effective (règle du produit, règles de substance du cahier des charges, avis du référentiel — la plus restrictive l’emporte) dans les deux vues, avec les produits réellement enregistrés, les écarts signalés et « Aligner sur le référentiel » ; chaque revendication choisit ses labels.
- Fiche du produit : composés actifs reconnus d’après le nom et la composition (ex. « Citrate de cuivre 2 % »), teneur modifiable ; les doses cumulées par lot sont converties en teneurs dans le vin (acide sorbique, cuivre, acide métatartrique, CMC…).
- Alerte à la saisie : un intrant refusé par un label du lot, une dose ou une teneur maximale franchie pour l’une des revendications visées demande un motif avant validation (tracé avec l’opération) ; labels visés par lot en plus de sa revendication.
- Alerte persistante sur le lot (fiche du lot et du lot fini) et dans Traçabilité › « ⚖ Conformité réglementaire » : intrant non conforme, dose cumulée, teneur ou SO₂ total au-delà du plafond, recalculés quand la revendication change (déclassement, passage en Bio, Demeter, S.A.I.N.S.…).
- Catalogues : liste Ecocert des intrants utilisables en œnologie biologique (plus de 1 700 produits, règlement (UE) 2018/848) — mention « liste Ecocert » et restrictions d’emploi sur les produits des catalogues, et catalogue « Ecocert » des autres fournisseurs (Lallemand, Agrovin, Lamothe-Abiet, Erbslöh, Enartis…), à afficher dans Intrants › Catalogues ; page du produit, fiche technique et FDS en ligne relevées sur les sites Laffort, Martin Vialatte et Oenofrance, préremplies à l’ajout dans vos produits.

## 0.39.0-alpha.1 — 26/11/2026

- Paramètres réorganisés en quatre rubriques — Exploitation, Vin & cuverie, Équipe & sécurité, Données & application — dans un menu latéral (rangées sur téléphone) ; les calculs œnologiques (tirage, enrichissement, fermentation) ont leur page « 🧪 Calculs œnologiques », la charte et le mode d’affichage la page « 🖥 Affichage & application ».
- Réglages métier rangés dans l’onglet Vinification : le catalogue des opérations dans Opérations & Assemblages (« ⚙ Catalogue des opérations »), les barèmes de jaugeage dans Cuverie & Lots, les schémas de vinification dans le Plan de vinification ; les liens de Paramètres y mènent, et le réglage reste dans Paramètres si le module est désactivé.
- Clés d’accès rattachées à un seul compte : l’appareil confirme le compte à chaque connexion ; l’administrateur gère les appareils utilisateur par utilisateur — accepter, retirer l’accès (l’appareil reste listé), rétablir, supprimer, dernière utilisation —, décide qui peut enregistrer ses propres appareils et peut enregistrer cet appareil pour un autre compte.
- Préparations et mixtions se saisissent dans l’onglet Tirages, le remuage dans la Cave, le dégorgement dans l’onglet Dégorgement ; « Opérations & Assemblages » reste dédié à la vinification en cuve ou en fût et garde le journal complet. Vins de base affichés en cave et au dégorgement, suite de chaque tirage (bouteilles en cave, dégorgées).
- Plan de vinification (Vinification › Plan de vinification) : instruction de travail de la cave — étapes, produits et doses par groupe de cépages, revendication et fraction — à modifier, vérifier, imprimer en A4 paysage, ou à importer depuis votre tableur (Excel, LibreOffice, CSV) ; « Appliquer à un lot » donne la colonne du lot et les quantités pour son volume.

## 0.38.0-alpha.3 — 26/11/2026

- Un seul onglet actif à la fois : un second onglet d’Œnotrack affiche « Œnotrack est déjà ouvert dans un autre onglet » et n’enregistre rien ; « Reprendre la main ici » bloque l’autre onglet (ses enregistrements se terminent) et recharge celui-ci avec la base à jour — deux onglets ne s’effacent plus leurs saisies.
- Dégorgement : le SO₂ de la liqueur d’expédition est imputé au lot fini dégorgé (SO₂ du lot de tirage à cette date + apport de la liqueur sur le volume dégorgé), plus au lot de tirage entier — des dégorgements partiels ne cumulent plus de faux dépassements de plafond ; SO₂ total estimé affiché dans la fiche du lot fini.
- Pressoir : rôle explicite de chaque fraction (Cuvée, Taille, Rebêche, Autre) dans Paramètres, proposé d’après le nom et modifiable ; une fraction ajoutée compte maintenant dans les marcs, les plafonds et les rendements.
- Sûreté des données : une base chiffrée réécrite par une version antérieure est de nouveau reconnue ; une base illisible n’est plus remplacée par l’exemple ; une synchronisation en cours ne relance plus l’envoi après une restauration ; les versions écartées par une fusion sont toutes gardées au journal des conflits ; « Repartir » n’efface plus rien si la copie de côté échoue ; fermeture de l’onglet pendant un enregistrement chiffré : confirmation demandée.
- Corrections : teneurs en SO₂ en « mg/mL » ou « g/KG » ; filtration avec pertes totales (cuve vide) ; régularisation par comptage avec un motif de sortie ; mouvements de produits de maintenance du même jour ; arrivage avec régularisations protégé ; « 1 234 » lu 1 234 ; acidité totale déjà en H₂SO₄ ; CSV d’Excel (Windows-1252, UTF-16) ; n° de bulletin ; caractères interdits retirés du XML de la DRM ; fichiers trop gros refusés avant lecture ; défilement bloqué après la fermeture de plusieurs fiches ; bouton « Identifier avec l’IA » affiché « en cours » pendant le complément automatique des fiches FT / FDS.
- Fluidité et poids : aperçu du formulaire d’opération recalculé après la frappe, notes d’audit et couleurs enregistrées après une pause, listes et cartes de cuves mémorisées, PDF libérés après lecture ; page allégée d’environ 70 Ko et installation hors ligne d’environ 1,4 Mo (polices des autres chartes mises en cache à leur premier usage).

## 0.38.0-alpha.2 — 26/11/2026

- Clés d’accès : « ＋ Activer sur cet appareil » demande maintenant l’empreinte, le visage ou le code PIN intégrés au téléphone ou à l’ordinateur (Android, iPhone et iPad, Windows Hello, Mac, Linux avec le Gestionnaire de mots de passe) au lieu de ne proposer que des clés USB / NFC ou un autre appareil ; « ＋ Clé de sécurité ou autre téléphone » garde les clés externes au choix
- Connexion et déverrouillage par clé d’accès : l’appareil propose d’abord son propre déverrouillage (moyens retenus à l’enregistrement) ; clé publique lue aussi sur les navigateurs plus anciens ; iPad reconnu comme tel

## 0.38.0-alpha.1 — 26/11/2026

- Impression : les couleurs des fiches d’opération à remplir (cases « relevé », en-têtes, bandeaux, lignes alternées) et des rapports sont imprimées telles qu’à l’écran, même quand « Graphiques d’arrière-plan » est décoché, et dans les fichiers HTML enregistrés
- Étiquettes QR des cuves : en plus de la planche A4 de 24 étiquettes et de la grande étiquette A6, une planche A4 personnalisée — colonnes × lignes, largeur × hauteur, marges et espacements en millimètres, modèles courants à vérifier et contour d’alignement
- Assistant IA de l’espace de travail : l’administrateur règle un service, un modèle et une clé API communs (clé chiffrée avec la clé de l’équipe, jamais en clair dans la base ni sur le Drive) et accorde ou retire aux autres utilisateurs le droit d’utiliser leurs propres clés et modèles
- Sécurité sans serveur : la base, les documents, les points de restauration et les secrets (clés d’API, clé de l’équipe, connexions aux services) sont chiffrés dans le navigateur par le coffre de l’appareil, avec en option un mot de passe demandé à l’ouverture ; les données déjà enregistrées sont chiffrées d’office à la première ouverture
- Bibliothèques : Œnotrack en ligne embarque React, SheetJS, pdf-lib, PDF.js, Tesseract et ses polices (plus aucun CDN au chargement) avec une politique de sécurité du contenu stricte ; le fichier seul vérifie l’empreinte de chaque bibliothèque avant de l’exécuter ; Tailwind est précompilé

## 0.37.0-alpha.1 — 26/11/2026

- Entrée de moûts : un bulletin d’analyses (PDF, scan, tableur ou CSV) se glisse directement dans l’opération ou dans l’onglet d’un partenaire ; chaque échantillon d’un bulletin à plusieurs échantillons est reporté sur son moût (n° de lot, compartiment, mêmes nombres), avec une affectation guidée en cas de doute
- Onglet Analyses : lecture des rapports d’analyses à plusieurs échantillons (n° d’échantillon du laboratoire et référence du client, en-têtes de colonnes sur plusieurs lignes, valeurs suivies de leur incertitude) et des exports de laboratoire en tableur à une ligne par résultat ; l’IA distingue aussi chaque échantillon
- Tables d’épalement : les pages d’une même cuve lues séparément sont réunies en une seule table (hauteurs à la suite, même certificat, volumes dans le prolongement) ; deux tables peuvent aussi être fusionnées à la main, à l’import ou depuis la fiche du barème (Paramètres › 📏 Barèmes de jaugeage), l’autre étant archivée

## 0.36.0-alpha.1 — 26/11/2026

- Intrants › Stocks & arrivages : régularisation manuelle du stock d’un lot fournisseur — inventaire (quantité comptée), casse, perte, péremption, écart, échantillon, retour, avec motif et notes — tracée dans le nouvel historique des mouvements (réceptions, utilisations, régularisations, solde)
- Fiche des produits œnologiques : allergènes à cocher (œuf, lait, gluten, sulfites, enzymes, poisson…) et choix Oui / Non par revendication (bio, Demeter, revendications personnalisées), le même que dans « Produits & règles par revendication » ; repérés d’office dans les FT et FDS déposées, à vérifier
- Fiches récapitulatives des produits œnologiques et des produits de maintenance : colonnes au choix (fournisseur, stock actuel, revendications compatibles, allergènes…), à imprimer ou à télécharger en PDF, HTML ou CSV
- Équipements › Maintenance › Produits de maintenance : catalogue avec fournisseur, usage, agrément contact alimentaire, utilisation en cave de vinification, composition et champs personnalisés ; suivi du stock activable par produit (entrées, sorties, régularisations) ; FT, FDS et attestations jointes

## 0.35.0-alpha.1 — 26/11/2026

- Entrée de moûts : plusieurs partenaires dans une même citerne — en-tête commun (date, immatriculation, millésime par défaut), puis un onglet par partenaire avec son n° de bon / DAE et ses moûts (Moût 1, Moût 2…) ; ajout et retrait d’onglets ; les lots créés en cuve, les registres, la fiche de réception et la traçabilité reprennent le partenaire et le n° de bon de chaque moût
- Documents et bulletins d’analyses par partenaire : chaque onglet a ses documents joints, et un bulletin d’analyses déposé dans l’onglet est lu et reporté sur les moûts de ce partenaire (n° de lot, compartiment, sinon dans l’ordre), puis joint à l’onglet
- Analyses des lots reçus : le modèle « Moût · Débourbage » est imposé (plus de liste à choisir) et ses champs sont affichés directement pour chaque moût ; les analyses déjà saisies avec un autre modèle sont gardées
- Volume en centimètres : quand la cuve de destination a une table d’épalement, la hauteur (ou le creux) mesurée après réception calcule le volume reçu (contenu mesuré moins le contenu d’avant, y compris les moûts déjà versés dans la même entrée) ; le volume reste modifiable à la main et la mesure est gardée avec l’opération
- Compatibilité : une entrée à un seul partenaire est enregistrée comme avant ; les versions antérieures ouvrent et modifient les entrées à plusieurs partenaires sans rien perdre (partenaire et n° de bon écrits dans chaque moût, onglets retrouvés ensuite)

## 0.34.0-alpha.1 — 26/11/2026

- Onglet « Vinification » : Cuverie & Lots, Opérations & Assemblages et À réaliser & fiches réunis en sous-onglets d’un seul onglet ; le dernier sous-onglet ouvert est retrouvé ; activation, droits et ordre de chaque module inchangés.
- Onglet ouvert à la connexion et au déverrouillage : le premier onglet de la barre, ou celui choisi dans Paramètres › Modules (indépendant de l’ordre des onglets) — plus « Société & opérateurs » ; un déverrouillage garde la page en cours.
- Campagne antérieure : créée avant les campagnes existantes, elle démarre complètement vide (aucun lot ni volume en cuve) ; les campagnes suivantes ne changent pas.
- Dossier réseau de l’entreprise (Paramètres › Sauvegarde & Drive) : synchronisation sur un serveur interne, un NAS ou un lecteur réseau, sans cloud externe ; chemin commun à tous les postes, écritures protégées par un jeton, saisies de plusieurs postes réunies.

## 0.33.0-alpha.1 — 26/11/2026

- Région et types de vins (Paramètres › 🍇 Région & types de vins) : 12 bassins viticoles français et 8 pays, types de vins produits (tranquilles blancs, rosés, rouges, effervescents, méthode ancestrale, moelleux et liquoreux) ; raccourcis : Champagne, Crémant + vins tranquilles, vins tranquilles, vins rouges
- Aperçu à cocher avant d’appliquer : onglets Tirages, Cave et Dégorgement selon les effervescents, opérations des rouges et des rosés (macération, délestage, écoulage, saignée), stade « En macération », cépages et appellations de la région, fractions goutte et presse, profil de pressurage, spécificités champenoises, échelle de classement, enrichissement maximal (exemple à vérifier)
- Personnalisations jamais écrasées : rien n’est supprimé ni renommé, les réglages faits à la main restent ; nouvelle liste « Appellations » (Paramètres › Revendications, stades & listes), proposée pour le libellé des produits de la DRM

## 0.32.0-alpha.1 — 26/11/2026

- DRM (Registres › 📮 DRM) : déclaration récapitulative des entrées et sorties de vins, mensuelle (DRM) ou annuelle (DRA) au choix, calculée d’après les opérations — stocks de début et de fin (vrac, bouteilles sur lattes, bouteilles finies), récolte, achats, transferts entre produits au tirage et à l’assemblage, pertes, sorties — avec ses contrôles (n° d’accise, codes, stock négatif, écarts, continuité avec la DRM déposée précédente)
- Trois moyens : fichier XML DTI+ à importer dans CIEL (format de la douane, vérifié avec son schéma), le même fichier avec vos codes produits CIVC pour la plateforme du CIVC, impression et CSV ; pas de compte CRD ; « ✓ Marquer comme déposée » fige les chiffres
- Bouteilles finies : les bouteilles dégorgées restent dans le stock de la DRM jusqu’à leur sortie, saisie à chaque DRM (ventes France sous CRD, export et UE, dégustation, autres sorties, entrées)
- Produits de la DRM pré-remplis selon la région (Champagne : vins tranquilles, vins mousseux, rebêches, lies et bourbes, Coteaux champenois, Rosé des Riceys), « à vérifier » : libellé de votre compte CIEL, code INAO ou libellé fiscal, code CIVC ; lots rattachés automatiquement (nature, fractions) ou à la main
- Registre d’enrichissement (Registres) : les enrichissements enregistrés, avec le titre avant et le titre visé, la méthode, les produits et quantités

## 0.31.0-alpha.1 — 26/11/2026

- Schémas de vinification (Paramètres › Schémas de vinification) : suites d’étapes types — jour après la création du lot, opération, famille de produit, dose par hL de produit ou de SO₂ apporté, consigne — choisies selon le cépage majoritaire, la fraction et l’état sanitaire des raisins ; quatre exemples non officiels « à vérifier » (cuvée de Chardonnay, cuvée de noirs avec FML, tailles, raisins altérés), à dupliquer et adapter
- Proposés à la création d’un lot (marc validé au pressoir ou depuis le carnet, entrée de moûts) : le schéma le plus proche est présélectionné, avec les produits en stock et les quantités calculées sur le volume du lot ; « ✓ Créer les opérations à réaliser » les ajoute en un clic à « À réaliser », où chacune se valide avec les quantités réelles
- Fiche du lot : rubrique « Schéma de vinification » (étapes prévues et validées, impression, retrait des étapes à réaliser) ; « 📋 Appliquer un schéma… » pour un lot déjà créé ; pastille « 📋 schéma » dans « À réaliser » et dans le journal
- Impressions au choix : logigramme vertical, frise ou tableau — pour un schéma, les opérations prévues d’un lot (dates, quantités, colonne visa), le plan de nettoyage et de désinfection (frise par moment de l’année) et le plan de maintenance (frise des échéances sur douze mois) ; la forme choisie est gardée pour la prochaine impression

## 0.30.0-alpha.1 — 26/11/2026

- Catalogues de produits œnologiques préinstallés : Laffort, IOC et Sofralab (Oenofrance, SOEC, Martin Vialatte) — 906 produits, avec leur famille, la dose conseillée, les conditionnements, les mentions bio et vegan et leur source (catalogue, page) ; à vérifier sur la fiche technique avant usage
- Intrants › Catalogues : masquer un fournisseur ou une marque, rechercher (fournisseur, famille, bio), ajouter un produit à vos produits ; importer un autre catalogue (tableur, PDF lu par le script ou par l’assistant IA) dont les lignes restent « à vérifier » jusqu’à leur validation
- Saisie d’un intrant : le fournisseur (ou « En stock ») se choisit à chaque ligne, puis ses produits, y compris ceux de ses catalogues ; « ＋ Réception… » enregistre le lot fournisseur sans quitter l’opération
- Doses cumulées par lot : dose de chaque produit par hL du lot, héritée des lots d’origine au prorata des volumes (assemblages, tirage, liqueurs) ; affichées sur les fiches de lot et de cuve, contrôlées à chaque ajout
- SO₂ total estimé = dernière analyse + ajouts depuis (produits dont la teneur en SO₂ est connue : « 150 g/L », « 0,5 g/g »…), comparé au plafond de la revendication
- Intrants › Revendications & plafonds : plafonds de SO₂ total d’exemple (UE, bio, Demeter) « à vérifier », règles de substances (interdiction, dose maximale) ; import d’un cahier des charges (PDF ou texte, script ou assistant IA) dont chaque limite est relue avant d’être appliquée
- Dépassement d’un plafond (dose, dose cumulée, SO₂ total estimé) : jamais bloqué, mais l’opération exige un motif, tracé avec elle (journal, registre des intrants) ; aussi en saisie groupée
- Règles d’exemple venues des catalogues marquées « à vérifier » dans « Produits & règles par revendication », avec « ✓ Vérifiée »
- Onglet Intrants & Stocks traduit dans les six langues (stocks et arrivages, produits et règles, fournisseurs), avec les messages des lignes d’intrants

## 0.29.0-alpha.1 — 26/11/2026

- Fiches de cuve et de lot personnalisables (« ⚙ Personnaliser la fiche ») : rubriques affichées ou masquées et leur ordre, réglage commun à l’équipe et ajustement de chacun (sur son compte, ou sur l’appareil) ; le stade du vin s’affiche sur la fiche de la cuve
- Doses dans l’unité du produit (g/hL, mL/hL, kg/hL ou L/hL au-delà de 1 000) dans l’historique des opérations, les ajouts d’intrants et les récapitulatifs (doses de chaque ajout et leur total)
- Saisie groupée : « ☑ Sélection multiple » sur le plan, les cartes ou la liste des cuves, puis sulfitage, levurage, collage, autre intrant, relevé densité / température ou changement de stade en une fois — une opération par cuve, quantité = dose × volume de chaque cuve, mêmes contrôles qu’une saisie seule ; groupe corrigé, annulé ou imprimé ensemble ; planifiable puis validé en groupe
- Fiches multi-lignes : « 🖨 Fiche du jour… » (À réaliser & fiches) réunit les opérations d’un même type prévues (et validées) ce jour-là, une ligne par cuve, prévu en gris et relevé en cases teintées, colonne visa ; la fiche individuelle reste disponible
- Fermentation : courbes densité et température sur les fiches de cuve et de lot, vitesse de baisse de la densité, alerte « fermentation lente » ou « arrêtée » (seuils réglables dans Paramètres › Données & paramètres), signalée aussi sur les cartes des cuves
- « 🧪 Calculs » sur les fiches : SO₂ moléculaire (SO₂ libre, pH, température, alcool) et SO₂ libre nécessaire pour un objectif ; simulateur d’enrichissement au sucre ou au MCR (quantité, volume final, plafond indicatif) qui prépare l’opération d’enrichissement
- Étiquettes QR des cuves (planche A4 de 24 étiquettes 70 × 37 mm ou grande étiquette A6) : l’adresse d’Œnotrack en ligne et l’identifiant de la cuve seulement ; l’appareil photo du téléphone ouvre directement la fiche ; « 📷 Scanner » dans la cuverie
- Chiffrement (Paramètres › Sauvegarde & Drive) : un mot de passe commun à l’équipe chiffre les sauvegardes, le fichier du Drive, ses copies et documents, et la synchronisation par fichier (AES-256, clé dérivée par PBKDF2, jamais enregistrée dans la base) ; les versions antérieures refusent un Drive chiffré sans rien écraser
- Rappel de sauvegarde : quand les données ne sont que dans ce navigateur (pas de Drive) et qu’aucune sauvegarde n’est récente, un bandeau propose « ⬇ Sauvegarder maintenant »
- Page plus légère (2,8 Mo au lieu de 6,5 Mo) : code compacté, code source publié à part (code-source.zip, GitHub), module Excel chargé seulement à la première utilisation ; compilation réglable (--dev, --source, --sortie)

## 0.28.0-alpha.1 — 22/11/2026

- Impression : « 🖨 Imprimer » ouvre maintenant la boîte d’impression de l’appareil (Windows, Mac, Linux, Android, iPhone et iPad) et n’imprime que le document ; « ⬇ PDF » enregistre le PDF en parallèle. Là où l’impression directe est impossible (aperçu dans claude.ai), le PDF prend le relais.
- Connexion simplifiée : sur un appareil accepté, connexion et déverrouillage par empreinte, visage ou code PIN (Windows Hello, Touch ID et Face ID, Android ; sous Linux : clé de sécurité, téléphone ou code PIN du navigateur) grâce aux clés d’accès. Chacun active ses appareils depuis son compte ; un administrateur les accepte (Paramètres › Utilisateurs & droits). Le mot de passe reste possible.
- Nouvel onglet Équipements : parc de matériel avec une fiche par équipement (catégorie, marque, modèle, n° de série, site, état, garantie, vos informations, documents), maintenance (plan et interventions, déplacés depuis l’Hygiène), pannes, vérifications périodiques (bascules, balances, instruments, extincteurs) et tâches à faire ; catégories, types et résultats d’intervention personnalisables.
- Traçabilité › Toutes les étapes : une seule recherche (n° de pesée ou de marc, lot, lot fini, cuve, apporteur, cru, lieu-dit, DAE, lot d’un produit, date) puis la chaîne complète, des pesées aux expéditions, en amont et en aval de ce qui est choisi ; imprimable.
- Traçabilité › Mode audit : types d’audit fournis et personnalisables (agriculture biologique, Demeter, douanes, hygiène, appellation) ou créés par vous ; pendant la visite, chaque pièce attendue (registres, bilan matière, stocks, SO₂, durée sur lattes, test de traçabilité chronométré…) est présentée chapitre par chapitre, les points de contrôle sont notés et le dossier s’imprime.

## 0.27.0-alpha.2 — 21/11/2026

- Pressoir : le cru et son échelle (Grand Cru, 1er Cru, Autre cru) s’affichent à la pesée, au registre et sur les bons ; le « ticket » devient un bon de pesée (livraison, relevés de qualité, cumul de la campagne de l’apporteur par cépage et par échelle) et chaque marc a son bon de pressoir (raisins chargés et leur origine, moûts obtenus et leurs cuves, rendement, contrôles). Identifiants officiels (CVI, accise…) de la société et des partenaires imprimés sur les bons.
- Opérations & Assemblages : « Pesée de vendange » n’y est plus proposée, même onglet Pressoir masqué (les pesées se font dans l’onglet Pressoir) ; les déclassements y deviennent un sous-onglet (le module reste activable dans Paramètres › Modules).
- Hygiène › Listes : toutes les listes de l’hygiène se personnalisent — contrôles après rinçage (avec le résultat attendu), zones, dangers, natures, formes et unités des produits, protections individuelles, moments du plan, types et résultats de maintenance ; un moyen de contrôle s’ajoute aussi directement depuis le journal.
- Écran de connexion : logo de la société centré sous l’en-tête, choix de la langue toujours visible.

## 0.27.0-alpha.1 — 21/11/2026

- Protection des importations : chaque fichier qui entre dans Œnotrack (documents, fiches FT et FDS, barèmes, bulletins, logo, sauvegardes, Drive, traçabilité) est vérifié en arrière-plan — type réel lu dans le contenu (programmes, scripts, pages web et archives refusés même renommés), PDF à contenu actif désarmés (JavaScript, actions automatiques, fichiers incorporés retirés), documents Office avec macros refusés, données nettoyées des clés piégées ; journal de sécurité et points de restauration dans Paramètres › 🛡 Sécurité des importations.
- Documents : aperçu selon le type réel du fichier (une page web jointe n’est jamais exécutée, un texte s’affiche comme texte) ; documents déjà joints vérifiés une fois en arrière-plan, les suspects signalés ; exports CSV sans formule exécutée à l’ouverture dans un tableur.
- Analyses : import des bulletins d’analyses (PDF, scan, photo, tableur, CSV) — paramètres, valeurs et unités reconnus (acidités converties en g/L H₂SO₄), échantillons rattachés aux lots et aux cuves cités, date de prélèvement ; l’IA complète la lecture si elle est configurée ; vérification avant d’enregistrer, nouveaux paramètres proposés, bulletin joint aux analyses.
- Expéditions : sur une sortie vers un partenaire, « 📤 » prépare un fichier de traçabilité du moût ou du vin ; vous choisissez ce que vous partagez (composition, crus, apporteurs, parcelles, intrants, analyses, historique…), une empreinte garantit qu’il n’a pas été modifié.
- Réceptions : dans l’entrée de moût ou de vin, le fichier de traçabilité de l’expéditeur préremplit le formulaire (partenaire, désignation, millésime, revendication, cépages, crus, n° de lot, analyses, volume) (un expéditeur inconnu se crée en partenaire d’un clic) et la traçabilité d’avant la réception est gardée : journal (📥), fiche des lots qui en descendent, et transmise à votre tour si vous réexpédiez.

## 0.26.0-alpha.2 — 21/11/2026

- Opérations : « Pesée de vendange » et « Pressurage » ne sont plus proposés dans l’onglet Opérations quand l’onglet Pressoir est actif (ils y faisaient double emploi) ; un lien « Pesées et pressurages : onglet Pressoir » y mène. Le journal des opérations garde l’historique des pesées et des marcs, et « Modifier » ouvre le formulaire du Pressoir.
- Pressoir › Pressurages (ancien sous-onglet « Carnet de pressoir ») : « + Nouveau pressurage » charge un marc en choisissant les pesées pressées et les cuves des moûts ; sur chaque pesée du registre, « Presser » ouvre le pressurage avec la pesée déjà chargée (son n°, le poids restant à presser, le cépage et la désignation du marc proposés).
- Onglet Pressoir désactivé (Paramètres › Modules) : les opérations « Pesée de vendange » et « Pressurage » restent proposées dans l’onglet Opérations, comme avant.

## 0.26.0-alpha.1 — 21/11/2026

- Hygiène › Plan de nettoyage : plan de nettoyage et de désinfection (bonnes pratiques d’hygiène) d’après un modèle à adapter à votre exploitation : ce qui se nettoie (cuves, pressoir, locaux et matériel), quand (après une vidange, avant un remplissage, au changement de revendication, chaque soir de vendange…), avec quels produits, comment, le contrôle après rinçage (visuel, papier pH, papier peroxyde) et le responsable. Imprimable pour le classeur qualité.
- Hygiène › À faire : tâches et alertes tirées du plan et des opérations enregistrées : cuve vidée sans rinçage, remplissage sans rinçage récent, changement de revendication (Conventionnel → Bio…) sans nettoyage, nettoyages périodiques et de vendanges ; une non-conformité se justifie. Après une opération qui vide une cuve, le rinçage est proposé tout de suite, et les formulaires d’opération préviennent avant d’enregistrer.
- Hygiène › Maintenance : plan de maintenance du matériel (préventive, réglementaire, curative) avec ses échéances, les vérifications avant vendanges, les pannes signalées jusqu’à leur réparation et l’historique des interventions (documents joints) ; imprimable.
- Photo : sur téléphone et tablette, « 📷 Photo » à côté des zones de dépôt de documents photographie directement une FT, une FDS, un bon ou une fiche remplie ; le choix de fichiers reste possible.
- Fiches produits : chaque FT, FDS ou certificat déposé sur un intrant ou un produit d’hygiène est lu et ses informations sont proposées en complément de la fiche (fabricant, composition, dose et mode d’emploi, stockage, conservation, allergènes, utilisation en bio) ; avec un assistant IA configuré, l’IA complète ce que la lecture automatique n’a pas trouvé.
- Nouveaux produits : le nom est harmonisé à la création (FRESH → Fresh) ; sigles, abréviations et codes restent en majuscules (PROVINHY OX2 → Provinhy OX2, NUTRIEFF AA FRESH → Nutrieff AA Fresh).

## 0.25.0-alpha.2 — 20/11/2026

- Pesée : la pourriture acide et vos relevés de pourriture (pourriture grise…) n’apparaissent que si l’état sanitaire n’est pas « Sain » ; réglable champ par champ dans le formulaire de pesée (« Seulement si l’état sanitaire n’est pas « Sain » »). Une pesée « Sain » ne garde pas ces relevés.
- Opérations reliées au Pressoir : « Pesée de vendange » (anciennement « Apport vendange ») et « Pressurage » ouvrent directement la pesée du registre et le marc du carnet de pressoir (pesées choisies par leur n°) ; le journal affiche les n° de pesée et de marc. Le carnet de pressoir propose aussi la couleur des moûts et les champs personnalisés du pressurage.
- En haut de l’écran, « 💻 Sur cet appareil seulement » remplace « ✓ Enregistrement auto · 100 % local » : sans synchronisation, vos données ne sont que dans ce navigateur ; avec le Drive ou la sauvegarde en ligne, leur pastille indique où elles vont.

## 0.25.0-alpha.1 — 20/11/2026

- Formulaire de pesée personnalisable (Pressoir › Nouvelle pesée › « ⚙ Personnaliser ce formulaire », ou Pressoir › Réglages › Formulaire de pesée) : chaque champ affiché, replié ou masqué, rendu obligatoire, renommé, avec son aide et sa valeur proposée (état sanitaire, balance…), et vos propres relevés (pourriture grise, acidité, température des raisins…), repris sur le ticket, dans le registre exporté et le journal. Les mentions obligatoires du registre et du ticket de pesée (date et heure, poids, cépage, apporteur, revendication particulière) restent toujours affichées.
- Pourriture acide (%) et TAP (titre alcoométrique probable, % vol.) relevés à la réception : sur le ticket de pesée, dans le registre des pesées, le bilan (TAP moyen pondéré par le poids, pourriture acide moyenne), les relevés par apporteur et le carnet de pressoir (TAP moyen des pesées chargées) ; alerte quand le TAP est sous le minimum de richesse en sucre (143 g/L, soit 8,5 % vol. en Champagne). Corriger ces relevés sur une pesée validée ne demande pas de motif : ils ne font pas partie des mentions du registre.
- Correction : effacer un champ facultatif (caisses, heure de cueillette…) d’une pesée déjà enregistrée est désormais pris en compte.

## 0.24.0-alpha.2 — 20/11/2026

- Langues, deuxième étape : onglets Cuverie & Lots et Opérations & Assemblages, fiches du contenant et du lot, menu des contenants, déclassements et tous les formulaires d’opération traduits dans les six langues, avec le catalogue des opérations, les stades, les couleurs, les listes fournies d’origine, les opérateurs et les documents joints ; derniers textes du Pressoir complétés.
- Les phrases qui mêlent texte et valeurs sont traduites d’un seul tenant ; ce que vous avez saisi (noms des cuves, désignations, produits, libellés personnalisés) n’est jamais traduit.
- Plan de cave : le réglage « Motif » s’appelle désormais « Motif intérieur ».

## 0.24.0-alpha.1 — 20/11/2026

- Onglet Pressoir : registre des pesées (n° continu par année, date et heure, poids brut, tare et net, caisses, état sanitaire, apporteur, cru, mention ou lieu-dit, bascule), ticket de pesée à remettre à l’apporteur ; carnet de pressoir rempli au fur et à mesure (marc chargé à son début, puis volumes de cuvée, tailles et rebêches, TAV en puissance, bourbes), validation, corrections avec motif et annulations gardées dans un journal à empreintes ; relevés par apporteur, bilan de campagne et exports CSV.
- Contrôles de l’AOC Champagne (cahier des charges homologué le 31 juillet 2025) : 102 litres de moûts débourbés pour 160 kg (bloquant, réglable si un arrêté le réduit), taux minimum de rebêches de l’année, 6 marcs au plus par 24 heures et par pressoir, chargement à la capacité agréée, bourbes de 1 à 4 %, dates limites d’envoi des rebêches et d’élimination des bourbes, vignette de la bascule ; usages cuvée et taille en simple alerte.
- Les pesées enregistrées au pressoir sont directement proposées dans les opérations de pressurage (et inversement), avec leur n° de pesée et le poids restant à presser ; un marc validé crée les lots de cuvée, de tailles et de rebêches dans les cuves.
- Région viticole (Paramètres › Société, ou Pressoir › Réglages) : « Champagne » ou « Autre région viticole » — hors Champagne, les règles champenoises sont désactivées (profils de pressurage crémant ou sans plafond, registre facultatif) et les villages de l’échelle des crus peuvent être masqués.
- Choix de la langue (français, English, Español, Italiano, Deutsch, Português) sur la page d’accueil, l’écran de connexion et dans Paramètres, proposé d’après la langue du navigateur ; traduction de l’interface par étapes.
- README au format GitHub (à la place du LISEZ-MOI) et journal des nouveautés CHANGELOG ; code source prêt pour le dépôt GitHub du projet (github.com/r0waiu/Oenotrack), lien dans « Code source & licence ».

## 0.23.0-alpha.1 — 19/11/2026

- Page d’accueil : présentation d’Œnotrack (ce qu’il fait, comment il fonctionne, ce qu’il fait de vos données, liens vers les informations légales), affichée seulement à la toute première ouverture sur un appareil, jusqu’au clic sur « Ouvrir Œnotrack » ; jamais pour qui utilisait déjà Œnotrack sur cet appareil ; à revoir quand on veut depuis le lien « Présentation » en bas de l’écran
- Site officiel : oenotrack.fr ; sa page d’accueil et sa politique de confidentialité (…/#confidentialite) servent de pages publiques pour les écrans de connexion Google, Microsoft et Dropbox
- Confidentialité : ce qu’Œnotrack fait de l’accès à votre Google Drive, OneDrive ou Dropbox (nom du compte, liste des dossiers, ses propres fichiers dans le dossier choisi seulement), comment le retirer, respect de la politique de Google sur les données des utilisateurs

## 0.22.0-alpha.2 — 19/11/2026

- Numérotation des versions X.Y.Z-étiquette.N : X majeure (refonte profonde, rupture de compatibilité), Y mineure (nouvelle fonctionnalité, amélioration notable), Z correctif (correction d’une version finale) ; étiquette alpha (développement, test interne), beta (test par les utilisateurs) ou rc (candidate à la production), retirée à la version finale ; N : nouvelle itération de la même version
- Tout l’historique est renuméroté selon ces règles, de 0.1.0-alpha.1 (première version) à 0.22.0-alpha.1 (barème importé à la création d’un contenant) ; les bases, sauvegardes et fichiers existants affichent le nouveau numéro de la version qui les a créés, sans que leurs données changent

## 0.22.0-alpha.1 — 19/11/2026

- Contenants : le barème de jaugeage peut être importé dès la création (ou la modification) d’un contenant — cahier d’épalement en PDF, scan, photo, Excel, CSV ou fichier de barèmes Œnotrack ; nom, capacité, fabricant et matière repris du document, tableau et courbe vérifiables (et corrigeables) avant d’enregistrer ; dans un cahier de plusieurs réservoirs, le tableau du contenant est choisi d’après son nom ; en modification, le nouveau barème remplace l’actuel, qui reste archivé
- Tableau des barèmes : les lignes corrigées, douteuses ou modifiées ne se superposent plus
- Lecture des cahiers : les volumes écrits avec une espace entre les milliers (« 1 050 », « 11 264 ») sont lus en entier (ils étaient lus « 1 » ou « 11 » dans certains PDF, tableurs et tableaux collés)
- Informations légales : réglage des mentions retiré des Paramètres (les coordonnées du site seront ajoutées à sa mise en ligne) ; les pages restent en bas de chaque écran

## 0.21.0-alpha.1 — 19/11/2026

- Informations légales, en bas de chaque écran et sur l’écran de connexion : mentions légales (éditeur, directeur de la publication, hébergeur), politique de confidentialité (données gardées dans le navigateur, aucun cookie ni mesure d’audience, services sollicités, Drive et assistant IA facultatifs, droits RGPD), conditions générales d’utilisation (service gratuit en test, sauvegardes, outil d’aide, responsabilité, droit français), code source & licence (GNU AGPL v3 ou ultérieure, nom et logo réservés, composants d’autres auteurs) et réglementation (registres, pratiques œnologiques, FDS, hygiène) ; impression en PDF, adresses directes …/#mentions-legales, #confidentialite, #cgu, #licence
- Paramètres › ⚖ Mentions légales & licence : coordonnées du site où Œnotrack est mis en ligne (éditeur particulier, professionnel ou association, contact, hébergeur en un clic : OVHcloud, o2switch, Scaleway, Netlify, GitHub Pages), contrôle des mentions obligatoires, config.json à déposer à côté d’index.html (identifiants Drive gardés) ; chaque copie mise en ligne indique les siennes
- Paquet « Œnotrack en ligne » : LICENCE.txt, code source de la version (code-source.zip, proposé depuis la page « Code source & licence »), consignes pour un hébergeur web classique (OVHcloud, o2switch…) et pour les mentions légales

## 0.20.0-alpha.1 — 19/11/2026

- Intrants › Fiches FT & FDS : dépôt groupé des fiches techniques, FDS et certificats (plusieurs fichiers ou un dossier entier) ; chaque document est lu (PDF, scan ou photo), son type, le nom du produit, la date de révision et la version sont reconnus, et il est rattaché au bon produit (intrant ou produit d’hygiène) — à vérifier avant de joindre ; un produit absent peut être créé d’après le document
- Nouvelle version d’une FT ou d’une FDS : elle remplace la version en vigueur, qui est archivée et reste consultable (versions précédentes) ; une version plus ancienne déposée par erreur est rangée directement dans les archives, un fichier déjà joint est ignoré
- Sur chaque intrant : lien vers la page du produit chez le fournisseur (« Ouvrir », « Chercher »), référence, date de révision de la FDS et de la FT, alertes « FDS manquante » et « FDS de plus de 3 ans » (comme pour les produits d’hygiène), case « FDS non requise » ; matières sèches sans objet
- Assistant IA au choix (Paramètres › 🤖 Assistant IA) : Claude, ChatGPT, Gemini, Mistral, OpenRouter ou tout service compatible, avec la propre clé API de chaque utilisateur, gardée sur son appareil (jamais dans la base, la synchronisation, les sauvegardes ni le Drive) ; liste des modèles et test de connexion
- L’assistant identifie les documents non reconnus et fait la veille en ligne : page du produit, dernière FDS et dernière fiche technique chez le fournisseur, avec leurs dates (« 🔎 Vérifier en ligne », ou veille automatique à l’ouverture) ; une version plus récente que la vôtre est signalée

## 0.19.0-alpha.1 — 19/11/2026

- Fiches d’enregistrement à imprimer refaites pour tous les vignerons : 18 modèles (réception de vendange, pressurage, réception de moûts, débourbage, soutirages et transferts, assemblage, traitements, levurage, préparations, stabilisation par le froid, filtration, suivi des fermentations, jaugeage et inventaire des cuves, tirage, dégorgement, sorties, changements de stade, nettoyage et désinfection)
- En-tête compact (logo, titre, n° de fiche) ; plus aucun code ni réglage propre à une entreprise (version et dates du document devenues facultatives) ; impression sobre, économe en encre
- Colonnes « prévu / relevé » : Œnotrack pré-remplit cuves, lots, volumes, doses et n° de lot prévus, l’opérateur note ce qu’il relève (en hL, ou en cm avec un barème) ; dernier relevé de densité sur le suivi des fermentations ; toutes les cuves occupées sur la fiche de jaugeage et d’inventaire
- Case « Saisi dans Œnotrack le … par … » sur chaque fiche ; fiches vierges imprimables depuis « Modèles de fiches » ; n° de fiche lisible (ex. MVT-261119-1)
- Vos modèles personnalisés sont conservés (« Rétablir » reprend le nouveau modèle d’origine)

## 0.18.0-alpha.1 — 19/11/2026

- Produits d’hygiène (Hygiène › Produits d’hygiène) : répertoire des produits de nettoyage, de désinfection et de détartrage, avec leur fiche de données de sécurité (FDS), leur fiche technique et leurs attestations (glisser-déposer) ; nature, fabricant, concentration d’emploi, température, temps de contact, rinçage, contact alimentaire, revendications pour lesquelles le produit est utilisable
- Lecture automatique de la FDS déposée (PDF, scan ou photo) : nom, fabricant, date de révision, version, mention d’avertissement, pictogrammes de danger (ou déduits des mentions H), mentions de danger, protections individuelles, matières incompatibles, stockage, numéro d’urgence et composition sont repris, à vérifier
- Sécurité : pictogrammes de danger et protections obligatoires affichés partout, FDS manquantes ou de plus de 3 ans signalées, fiches de sécurité au poste imprimables (une page par produit)
- Journal d’hygiène : chaque nettoyage indique les produits utilisés (concentration, quantité) et la méthode ; rappels de sécurité, alerte « chloré + acide », concentration hors plage, produit non utilisable pour le vin présent ; filtre par produit ; registre « Produits d’hygiène (FDS) »
- Revendications modifiables (Paramètres › Revendications, stades & listes) : renommer, abréviation, couleur, ajouter (HVE, conversion bio…) au rang voulu en reprenant les règles d’intrants d’une revendication existante, ordre des rangs, masquer ; supprimer une revendication jamais utilisée
- Compatibilité : les bases 0.17.0-alpha.2 et antérieures s’ouvrent sans rien perdre (revendications d’origine et leurs couleurs) ; une version antérieure garde les produits d’hygiène, les nouvelles revendications et le détail des produits utilisés

## 0.17.0-alpha.2 — 19/11/2026

- Application installée (Android, iPhone, ordinateur) : son icône est le logo Œnotrack du modèle de base (anthracite et or), adaptée aux formes d’icônes d’Android ; même logo dans l’onglet du navigateur et sur l’écran de démarrage
- Mise à jour de l’application installée : les nouvelles icônes et la nouvelle version sont reprises automatiquement

## 0.17.0-alpha.1 — 18/11/2026

- Barèmes de jaugeage (Paramètres › 📏 Barèmes de jaugeage) : déposez le cahier d’épalement ou le certificat de jaugeage (PDF, scan, photo, Excel, CSV ou tableau collé) ; Œnotrack lit les tableaux (hauteur → volume, volume → hauteur, creux des citernes), le nom de chaque réservoir ou le compartiment de la citerne, le constructeur, la capacité et les dates, corrige les chiffres mal lus des scans d’après les lignes voisines et vérifie le tout avec la table volumétrique ou les volumes du certificat
- Vérification avant enregistrement : rattachement à vos contenants (reconnus par leur nom) ou création des contenants manquants, valeurs signalées surlignées, tableau corrigeable, courbe ; document d’origine gardé avec le barème
- Calculs partout : dans la fiche de chaque cuve (hauteur ⇄ volume, volume entre deux hauteurs, niveau attendu du contenu), bouton 📏 à côté du volume des transferts, soutirages, débourbages et sorties, hauteur mesurée dans le jaugeage, creux de chaque compartiment de citerne dans l’entrée de moûts, niveau attendu des cuves de destination
- Glisser-déposer des fichiers partout où l’on joint des documents (opérations, arrivages, opérations à réaliser) et pour le logo
- Contenants : fabricant (proposé d’après les fabricants déjà saisis et les barèmes), dans la fiche, la liste, le registre et le rapport
- Œnotrack en ligne installable comme une application (Chrome sur Android : « Installer l’application » ; iPhone : « Sur l’écran d’accueil » ; ordinateur), sans magasin d’applications, et utilisable sans réseau
- Sauvegarde « en ligne, avec cette page » (compte Claude) retirée : sauvegarde complète en fichier et Drive
- Compatibilité : les versions précédentes ouvrent, modifient et synchronisent une base 0.17.0-alpha.1 sans rien perdre (barèmes, fabricant, mesures de jaugeage)

## 0.16.0-alpha.1 — 18/11/2026

- Formulaires d’opération personnalisables (Paramètres › Opérations › ⚙ Formulaire, ou « Personnaliser ce formulaire » dans le formulaire) : chaque champ affiché, replié ou masqué, obligatoire ou facultatif, renommé, avec son aide et sa valeur par défaut ; les champs indispensables aux stocks restent toujours affichés
- Champs personnalisés par opération : texte, texte long, nombre (unité, minimum, maximum), calcul (formule à partir des autres champs : + − × ÷, min, max, abs, arrondi), date, heure, case à cocher, liste de choix, choix multiples ; obligatoires, valeur par défaut, en haut ou en bas du formulaire
- Les champs personnalisés apparaissent dans le journal, les fiches de lot et de cuve, les rapports, le registre des opérations (« Informations complémentaires ») et comme données pré-remplies des fiches à imprimer
- « Afficher tous les champs » dans le formulaire pour remplir quand même un champ masqué ; copie du formulaire d’une opération à une autre de même comportement

## 0.15.0-alpha.1 — 18/11/2026

- Identifiants et droits (Paramètres › Utilisateurs & droits) : à l’activation, un compte administrateur et un code de secours ; puis un identifiant et un mot de passe par personne, reliés à son opérateur
- Profils de droits modifiables (Administrateur, Chef de cave, Opérateur de chai, Laboratoire / œnologue, Consultation…) : pour chaque module aucun accès, lecture ou saisie, et droits particuliers (corriger une opération validée, supprimer, déclassements, campagnes, sauvegardes, utilisateurs)
- Chaque saisie est contrôlée selon le profil et tracée : « saisie par / corrigée par » sur les opérations et dans le registre, journal des accès (connexions, échecs, créations, corrections, suppressions) exportable
- Écran de connexion, mot de passe provisoire à changer, verrouillage automatique après inactivité (réglable), « rester connecté », code de secours pour l’administrateur
- Mots de passe jamais enregistrés : seule leur empreinte salée (PBKDF2-SHA256, 120 000 itérations) est gardée dans la base et les sauvegardes

## 0.14.0-alpha.1 — 18/11/2026

- Vue de la cuverie personnalisable : le contour et l’intérieur des contenants montrent au choix cépages, fractions, millésimes, revendications, classement des crus, stade, couleur ou crus ; l’intérieur peut combiner une couleur et un motif (ex. couleur = cépages, motif = fractions : cuvée unie, taille hachurée, rebêche pointillée), avec légende et plan imprimable
- Partenaires (anciennement « apporteurs ») : apporteurs de raisins ou de moûts et/ou vendeurs de vins (opération « Entrée de vin ») ; crus par défaut proposés à la saisie, appliqués d’office si on l’active
- Entrées de moûts (sortie pressoir ou citerne) : un ou plusieurs partenaires par compartiment (avec leur part), n° de lot et analyses par lot ; moyenne pondérée des analyses par cuve et enrichissement (chaptalisation) à réaliser pour le TAV visé, réglable dans Paramètres
- Fiches à imprimer : colonnes pré-remplies personnalisées — choisissez et ordonnez les données de chaque colonne (ex. partenaire · fraction · cépage · cru · millésime) ; données disponibles pour toutes les fiches
- Documents joints dès la saisie d’une opération (et sur les opérations à réaliser) : ils sont rattachés à l’opération à sa validation
- Rapports imprimables déplacés dans Traçabilité ; boutons d’en-tête « Exporter les registres » et « Rapports » retirés (doublons des onglets)

## 0.13.0-alpha.1 — 18/11/2026

- Modules réorganisables et désactivables (Paramètres › Modules) : glisser-déposer ou flèches, interrupteur par module ; un module désactivé masque son onglet et ses raccourcis sans rien supprimer ; Paramètres reste toujours actif ; le premier module actif s’ouvre au démarrage ; réglage partagé par tous les appareils
- Tirage & Dégorgement séparé en trois modules : Tirages (préparations, mixtions), Cave (bouteilles sur lattes, âge, remuage, mise sur pointes, mouvements) et Dégorgement (lots à dégorger, liqueurs d’expédition, lots finis)
- Registres et Paramètres séparés : Registres (exports, bilan matière) ; Paramètres (société & opérateurs, modules, sauvegarde & Drive, campagnes, listes…)

## 0.12.0-alpha.1 — 18/11/2026

- Opérateurs : liste des personnes de la société (salariés, saisonniers, apprentis, prestataires, œnologue) dans Registres & Paramètres › Société & opérateurs ; un opérateur qui a servi est archivé, jamais supprimé
- Chaque opération indique qui l’a réalisée (une ou plusieurs personnes), proposée d’office selon l’appareil (« 👤 Qui saisit ? ») ; aussi dans le journal d’hygiène, les décisions de déclassement et les opérations à réaliser (qui doit la faire)
- Journal filtrable par opérateur, fiche de chaque opérateur avec toute son activité et export, registres « Activité des opérateurs » et « Opérateurs », colonne Opérateur(s) dans les registres, rapports et fiches imprimées ; réglage « opérateur obligatoire »

## 0.11.0-alpha.1 — 18/11/2026

- Stockage sur votre Drive : Œnotrack en ligne se connecte à Google Drive, OneDrive ou Dropbox (ou à un dossier de l’ordinateur) et y enregistre automatiquement toutes ses données
- Plusieurs appareils et plusieurs personnes sur le même dossier partagé : saisies réunies, conflits gardés au journal, copie quotidienne dans historique/
- Hors réseau : les saisies restent sur l’appareil et partent au retour de la connexion
- Paquet de mise en ligne (Netlify) et guides pour déclarer Œnotrack chez Google, Microsoft et Dropbox

## 0.10.0-alpha.1 — 18/11/2026

- Synchronisation avec votre Drive par glisser-déposer : déposez (ou collez) le fichier Œnotrack du Drive n’importe où, Œnotrack réunit les modifications faites ici et sur les autres appareils
- Mise à jour automatique du fichier relié quand le navigateur le permet (Chrome, Edge sur ordinateur) ; sinon « Envoyer vers le Drive »
- Conflits : la modification la plus récente est gardée, l’autre reste au journal et peut être reprise
- Google Drive, OneDrive, Dropbox, iCloud Drive, kDrive, pCloud ; nom de chaque appareil ; identifiants propres à chaque appareil

## 0.9.0-alpha.1 — 18/11/2026

- Volumes des vins et des contenants en hectolitres (hL, 2 décimales)
- Catalogue d’opérations personnalisable : 49 opérations (levurage, sulfitage, collage, suivi de fermentation, réchauffage, bâtonnage, mise en fût, remuage, regroupement de cuves, ventes en vrac, distillerie…), création d’opérations avec leur fiche
- Changement de stade automatique réglable par opération (soutirage → vin soutiré, filtration → vin filtré…)
- Nouveaux stades (vin soutiré, collé, filtré, sur pointes) et règles de mélange des stades personnalisables
- Sorties de cave (bilan matière, registre), suivi des cuves (densité, température)

## 0.8.0-alpha.1 — 18/11/2026

- Parcelles reliées aux crus (apports, entrées de moûts, composition, traçabilité)
- Sauvegarde complète en un seul fichier (base + documents joints + logo), guide Google Drive / OneDrive / Dropbox / iCloud et sauvegarde en ligne, regroupés dans Registres & Paramètres
- Cartouche des fiches (version, création, modification) modifiable
- Compatibilité : toute base ou sauvegarde d’une version précédente s’ouvre dans les versions suivantes

## 0.7.0-alpha.1 — 18/11/2026

- Stades et couleurs du vin personnalisables, intégrés aux opérations
- Classement des crus personnalisable (préréglages par région)
- Les 9 thèmes en clair et en sombre

## 0.6.0-alpha.1 — 17/11/2026

- Impression en PDF, plan de cave imprimable
- Opérations à réaliser ou à valider depuis n’importe quel formulaire

## 0.5.0-alpha.1 — 17/11/2026

- Chartes graphiques, fiches d’enregistrement imprimables, documents joints, logo

## 0.4.0-alpha.1 — 17/11/2026

- Entrées de moûts par compartiment, fractions, millésime par moût, saisie semi-automatique

## 0.3.0-alpha.1 — 16/11/2026

- Crus (villages), apporteurs, échelle des crus

## 0.2.0-alpha.1 — 16/11/2026

- Œnotrack : sites, plan de cave modifiable, contenants personnalisés, traçabilité des intrants, rapports

## 0.1.0-alpha.1 — 13/11/2026

- Première version (« Cuverie champenoise »)
