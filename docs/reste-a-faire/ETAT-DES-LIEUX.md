# État des lieux : ce qui a été proposé mais pas encore fait

Relevé du 18/12/2026, sur la version 0.137.0-alpha.1, recoupé le 20/12/2026 avec toutes les mentions « laissé pour la suite », « laissé de côté » et « non fait » de `CLAUDE.md` ; tenu à jour depuis (0.138.0-alpha.1 : comptes reliés aux opérations faits ; 0.139.0-alpha.1 : déclaration de production d'acheteur faite ; 0.140.0-alpha.1 : alertes du plan de nettoyage depuis le plan ; 0.141.0-alpha.1 : lots tirés hors de la Vinification, bulletin ouvert depuis une fiche ; 0.142.0-alpha.1 : conformité réglementaire ; 0.148.0-alpha.1 : restes de la cave ; 0.149.0-alpha.1 : nom des documents ; 0.150.0-alpha.1 : marques revendues, archives et nouvelles versions des documents des fournisseurs ; 0.151.0-alpha.1 : fiche commune des marques ; 0.152.0-alpha.1 : retour arrière sur téléphone ; 0.153.0-alpha.1 : marques reliées d'office ; 0.165.0-alpha.1 : lot T1, fin de chaîne des flacons ; 0.166.0-alpha.1 : plans des bâtiments, lieux et éléments séparés ; 0.167.0-alpha.1 : listes de produits à imprimer ou à télécharger ; 0.168.0-alpha.1 : couleurs des produits sur les impressions ; 0.168.0-alpha.2 : page à la largeur de l'écran au téléphone, fermetures ordinaires plus signalées ; 0.169.0-alpha.1 : plusieurs assistants IA, choix à côté de chaque bouton). Il reprend :

- les points « laissés pour la suite » ou « laissés de côté » de chaque version (de 0.85 à 0.168, notés dans `CLAUDE.md`) ;
- les propositions des études et des audits (`docs/`) qui ne sont ni faites ni écartées par l'exploitation.

Les points faits plus tard ont été retirés. Le numéro entre parenthèses est la version qui a laissé le point.

**Taille estimée** : S = petit (une version courte), M = moyen (une version), L = grand (plusieurs versions).

## Priorités (choix de l'exploitation du 20/12/2026 : la traçabilité d'abord ; déclarations, finances et comptabilité en dernier)

Lots proposés dans cet ordre ; chaque lot reprend des lignes des sections ci-dessous.

**A. Traçabilité (en premier)**

| Lot | Contenu | Taille |
|---|---|---|
| T2 — Sous-produits | Lies et bourbes récupérées au débourbage du carnet de pressoir et au dégorgement ; envoi en distillerie en un geste ; filtration des bourbes | M |
| T3 — Rapport et recherche | Rapport de contenants dans l'outil du rapport de traçabilité ; un lot par page ; graphiques de composition ; colonnes au choix ; rapport préparé d'office à la création d'un audit ; noms des documents dans la recherche globale ; codes de lot (avis sous chaque fraction et chaque moût, étape à côté du n° quand deux lots le portent) | M |
| T4 — Hygiène et matériel tracés | Lot d'un produit d'hygiène recherché depuis la Traçabilité ; stock et réception des produits d'hygiène ; fiches imprimées parmi les pièces d'audit ; équipements dans l'ajout d'intrants et le suivi (et comme champ personnalisé) ; usage d'un matériel lu dans un seul champ | M |
| T5 — Registres et dates exactes | Inventaire à une date passée dans tous les registres ; date et heure propres à chaque mouvement d'une saisie multiple ; date propre à un contenant dans le tableau « autres contenants » | M |
| T6 — Intrants, bio, échantillons | Alerte bio pour les intrants d'une liqueur ou d'un levain ; échantillon d'un bulletin rapproché aussi par la date de prélèvement ; étiquettes d'échantillons lues par le scanner | S |
| T7 — Où sont les flacons | Plan de cave dessiné (emplacements) ; caisses par emplacement (palette de caisses) ; contenance des caisses par format quand le lot a plusieurs formats | M |
| T8 — Opérations tracées restantes | Repli de revendication comme opération ; blocage et déblocage de la réserve en Champagne ; solera (réserve perpétuelle) | M |
| T9 — Propriété suivie | Saisies d'avant la 0.138 reliées après coup à leur compte ; réserve de propriété suivie dans les assemblages | M |

**B. Travail au quotidien (ensuite)** : sections 5 (formulaires, catalogue, enchaînements), 6 (« Ma journée », suivi), 7 (dégustation, projets d'assemblage), restes des sections 4 et 8 (caisses, tableaux, compartiments, fournisseurs et marques, mise en page des impressions, documents du matériel), 9 (synchronisation) et 10 (langues, interface, performance).

**C. En dernier : déclarations, finances et comptabilité** : section 2 (VENDANGES, DRM, titres de mouvement), section 3 (coûts, valeur des stocks, export comptable), et dans la section 1 : rémunération des associés, prix par cru et par cépage, export des contrats, statuts et SIRET des partenaires, DAE « travail à façon », page chiffrée remise à un partenaire ; section 11 (questions aux organismes) au fil des réponses.

## 1. Partenaires, contrats, coopérative

| Point | Origine | Taille |
|---|---|---|
| Saisies d'avant la 0.138 reliées après coup à leur compte (aujourd'hui : mouvement saisi à part) | 0.138 | S |
| Rémunération des associés de la coopérative : acomptes, compléments de prix, ristournes | 0.135 | M |
| Prix des contrats par cru et par cépage | 0.135 | S |
| Rattachement d'une livraison à un contrat choisi à la main | 0.135 | S |
| Réserve de propriété suivie dans les assemblages | 0.135 | M |
| Export des contrats pour l'interprofession | 0.135 | S |
| Statuts des partenaires (RM, NM, CM, RC, SR, ND, MA), SIRET, statut fiscal | étude des partenaires | S |
| DAE « travail à façon » aller et retour ; lignes « mouvements temporaires » de la DRM | étude des partenaires | M |
| Échange de fichiers avec un partenaire (page chiffrée comme celle de l'audit : ses lots, analyses, mouvements) | étude des concurrents D2 | M |

## 2. Déclarations et documents réglementaires

| Point | Origine | Taille |
|---|---|---|
| Fichier JSON / DTI+ de VENDANGES : récolte, production des négociants et des caves coopératives (schémas relevés le 18/12/2026, hors dépôt) | 0.136, 0.139 | M |
| Déclaration de production : râpés et compléments de rendement (produits associés RAP, CDR), codes des produits associés proposés, n° de site de la douane, fournisseurs étrangers (nom et adresse) | 0.139 | S |
| Lignes P1 et P2 (vins doux naturels), enrichissement dans la ligne P, volume des lies soutirées (ligne Q) | 0.136 | S |
| Dépôt sur mandat ; format du Comité Champagne pour l'eDR | 0.136 | M |
| Contrôle de la DRM avant envoi (écarts avec le mois précédent, stocks négatifs, mouvements non classés) | étude des concurrents C3 | S |
| Titres de mouvement : DAES (droits acquittés entre États membres) | 0.130 | M |
| Titres de mouvement : MVV de raisins (M001) depuis une pesée | 0.130 | S |
| Titres de mouvement : n° rendu par Gamma 2 repris dans l'opération, pièces jointes, prix, plusieurs cépages par produit, IGP dans la table des appellations | 0.130 | S à M |
| Classement en DRM de la hausse de volume due au sucre (à vérifier auprès de la douane) | 0.110 | S |

Non faisable : DAE d'enlèvement à la propriété (la documentation de la douane ne le prévoit que pour le MVV) ; fichier d’un document de fournisseur téléchargé par l’application depuis le site trouvé par l’IA (impossible sans serveur : CSP, CORS).

## 3. Coûts et valeur des stocks (étude des concurrents, lot B — « pas pour l'instant »)

| Point | Taille |
|---|---|
| Prix des intrants et des matières sèches à la réception | S |
| Coût de revient d'un lot, puis par bouteille d'un lot fini (calculé au rejeu, jamais gardé) | M à L |
| Coût d'un projet d'assemblage et d'un essai ; coût des intrants dans le rapport de traçabilité | S, après le coût de revient |
| Valorisation des stocks à une date, export pour le comptable | M |
| Export comptable (écritures de stock, coûts) | S, après les coûts |

## 4. Cave, flacons, opérations

| Point | Origine | Taille |
|---|---|---|
| Caisses et pupitres en cave (fait en 0.146 ; restes faits en 0.148 : rangement à la réception, rangement d'origine au choix, caisses vidées au dégorgement, inventaire par rangement et caisses vides) — laissé pour la suite : caisses par emplacement (palette de caisses), contenance par format reprise quand le lot a plusieurs formats, rangement proposé dans une remise en cercle ou un transvasage | 0.146 / 0.148 | S |
| Tableaux et période (fait en 0.143 ; restes faits en 0.145 : période du Pressoir, d'« À réaliser » et des mouvements d'un produit, liste des contenants en arbre, cartes du journal au téléphone, réglages dans la base par personne) — laissé pour la suite : largeur des colonnes (non retenu) ; ordre des colonnes dans les cartes du journal au téléphone (seules les colonnes masquées le sont) ; période des autres tableaux du Pressoir (encuvages, tries, contrats) | 0.143 / 0.145 | S |
| Contenants à compartiments (fait en 0.144) — laissé pour la suite : pastille de suivi sur chaque compartiment du plan ; compartiments créés depuis un cahier d'épalement à plusieurs réservoirs ; compartiments dans « ＋ Plusieurs contenants » | 0.144 | S |
| Documents et certifications des fournisseurs (fait en 0.147 ; alerte bio dans la conformité réglementaire et le rapport de traçabilité faite en 0.148) — laissé pour la suite : documents à renouveler dans « Ma journée » (non retenu) ; fournisseur commun aux trois listes (non retenu) ; date du document lue dans un scan sans l’IA ; alerte bio pour les intrants d'une liqueur ou d'un levain ; rappel des documents à renouveler par courriel (sans serveur : message préparé à envoyer soi-même) | 0.147 / 0.148 | S |
| Opérations non faites du lot 5 : solera (réserve perpétuelle), blocage et déblocage de la réserve en Champagne, repli de revendication comme opération, filtration des bourbes | 0.113 | M |
| Plan de cave dessiné (emplacements des flacons) | 0.103 | M |
| Droits d'une étape de cave dans le module Cave (aujourd'hui : Opérations) | 0.103 | S |
| Fin de chaîne des flacons (fait en 0.165) — laissé pour la suite : emplacement de cave des lots habillés et des cartons ; expédition mise au compte d’un client lot par lot ; liqueur différente par format d’arrivée d’un transvasage ; cartons entamés reconstitués ; règle des lies avec un choix à la saisie | 0.104 / 0.165 | S |
| Conditionnements dans les fournitures (poches, robinets, fûts consignés) | 0.104 | S |
| Marques revendues, archives, nouvelles versions par l’IA, types saisis (fait en 0.150) — laissé pour la suite : recherche par l’IA d’un seul document depuis sa ligne ; marques communes à plusieurs listes | 0.150 | S |
| Listes de choix homogènes (fait en 0.158) — laissé pour la suite : recherche dans le menu d’une longue liste native (les listes à recherche gardent la leur) ; menu qui sort d’un parent transformé qui coupe son contenu | 0.158 | S |
| Listes de produits d’hygiène et de maintenance à imprimer ou à télécharger (fait en 0.167) — laissé pour la suite : même liste pour les intrants (leur fiche récapitulative reste) ; planches d’étiquettes autocollantes aux dimensions exactes pour les vignettes | 0.167 | S |
| Couleurs des produits sur les impressions (fait en 0.168) — laissé pour la suite : plan de maintenance en couleur, couleurs dans le fichier Excel, couleur sur les listes à l’écran | 0.168 | S |
| Paramètres › Lieux, plans des bâtiments et produits d’hygiène par lieu (fait en 0.162) — laissé pour la suite : couleur d’un plan selon l’état du nettoyage ; matériel et contenants placés sur ces plans ; « À faire » et « Ma journée » filtrés par lieu ; lieux pour les produits de maintenance ; lieu deviné d’après la fiche technique | 0.162 | M |
| Plans des bâtiments : lieux et éléments séparés (fait en 0.166) — laissé pour la suite : plusieurs éléments posés d’un coup ; dessin propre à chaque élément (icône) ; numéros fixes choisis à la main ; case de l’assistant IA aussi au dépôt groupé des intrants | 0.166 | S |
| Éléments à nettoyer dans plusieurs endroits, outil de dessin des plans et fond du plan de cuverie (fait en 0.164) — laissé pour la suite : impression d’un plan de bâtiment ; murs courbes ; copie d’un plan vers un autre niveau ; dessin d’un bâtiment repris comme fond de la cuverie ; étiquettes QR des lieux | 0.164 | M |
| Certificats NSF et consommables de production (fait en 0.163) — laissé pour la suite : consommables reliés au tirage, à la mise et à l’habillage (n° de lot de colle ou d’encre d’un lot de flacons) ; catégorie et n° NSF des produits d’hygiène (A1, D2…) ; rappel dans « Ma journée » ; nouvelle version d’un certificat proposée en ligne | 0.163 | M |
| Plan et produits de maintenance depuis des documents, recherche en ligne des FT et FDS (fait en 0.161) — laissé pour la suite : import d’une liste de produits d’hygiène (non retenu pour l’instant) ; documents lus joints ensuite à la fiche du matériel ; recherche en ligne des notices du matériel | 0.161 | S |
| Plan de maintenance au niveau du plan de nettoyage (fait en 0.160) — laissé pour la suite : règles de l’exploitation pour la maintenance (comme les règles de fréquence) ; date estimée d’une échéance d’usage ou de compteur ; contrôle de remise en service sur la fiche d’intervention imprimée | 0.160 | M |
| Produits de maintenance au niveau des produits d’hygiène (fait en 0.159) — laissé pour la suite : nature et classe alimentaire demandées à l’assistant IA ; pièces détachées (non retenu) | 0.159 | S |
| Produits d’hygiène hors chai seulement (fait en 0.157) — laissé pour la suite : zones d’un local ou d’un équipement saisies sur sa fiche (aujourd’hui d’après les lignes du plan) ; alerte quand un vin d’une revendication restreinte entre dans une cuve nettoyée avec le produit | 0.157 | S |
| Fiche commune des marques (fait en 0.151 ; marques d’avant reliées d’office en 0.153 ; fabricant relié et marques sous leur revendeur en 0.154 ; produits de la fiche et fournisseur qui est sa marque en 0.155 ; marque supprimée retirée de ses revendeurs en 0.155.0-alpha.2) — laissé pour la suite : fiche commune aux trois listes (intrants, hygiène, maintenance) ; fusion de deux fiches d’une même marque ; ordre des marques sous un revendeur choisi à la main | 0.151 / 0.153 / 0.154 / 0.155 | S |
| Retour arrière sur téléphone (fait en 0.152) — laissé pour la suite : menus propres à un écran pas encore branchés (à relever au fil de l’eau) | 0.152 | S |
| Nom des documents (fait en 0.149) — laissé pour la suite : renommer un fichier avant de le joindre (en attente d’enregistrement) ; noms des documents dans la recherche globale | 0.149 | S |
| Mouvements : destination de plusieurs cuves pour une filtration ; date et heure propres à chaque mouvement ; destination facultative réglable dans l'éditeur | 0.102 | S |
| Lies : récupérées au débourbage du carnet de pressoir et au dégorgement ; envoi en distillerie en un geste | 0.102 | M |
| Plusieurs contenants : ajout par zone, par stade ou par type ; documents par contenant ; date propre à un contenant et hauteur au barème directement dans le tableau (aujourd’hui par « ✎ Détail ») | 0.99 | S |
| Avertissement quand une opération réelle prend un volume réservé par un projet d'assemblage ; volumes réservés aussi par une opération à réaliser | 0.98, étude F | S |
| Jeu d'exemple : tirage réel d'un Crémant de Loire ; jeu au choix (« maison champenoise seule ») ; textes du jeu traduits ; liqueur restante de la cuve S11 vidée | 0.132, 0.137 | S |

## 5. Formulaires, catalogue, enchaînements

| Point | Origine | Taille |
|---|---|---|
| Équipements dans les formulaires d'ajout d'intrants et de suivi ; équipement comme type de champ personnalisé | 0.114 | S |
| Personnaliser les formulaires de la réception de moûts, du pressurage, de l'habillage et de la mise en carton | 0.115 | M |
| Champs conditionnels dans les lignes « autres contenants », les fiches imprimées et les lignes d'une entrée de moûts | 0.116 | S |
| « Ensuite ? » après un formulaire propre ou une saisie sur plusieurs contenants ; enchaînement vers une analyse ou un échantillon codé | 0.117 | S |
| Échange du catalogue : modèles de fiches dans le fichier, formulaire propre seul, opérations retirées à l'import | 0.118 | S |
| Colonnes des fiches d'enregistrement alignées sur les champs d'origine | 0.96 | S |
| Résumé du journal traduit (valeurs des listes gardées en français) | 0.96, 0.103 | M |

## 6. « Ma journée », suivi, laboratoire

| Point | Origine | Taille |
|---|---|---|
| Vérifications périodiques des équipements écartables ; liste des relevés et ouillages écartés avec « Remettre » ; écart depuis Hygiène › À faire | 0.128 | S |
| Ouillage des cuves inox (sans chapeau flottant) ; tâche cochée « vu » sans saisie ; impression de la journée | 0.107 | S |
| Échantillons codés dans « Ma journée » ; lecture des étiquettes par le scanner ; n° de commande du laboratoire ; référence de l’échantillon d’un bulletin rapprochée aussi par la date de prélèvement | 0.108, 0.90 | S |
| Pastilles de suivi sur le plan imprimé | 0.106 | S |

## 7. Dégustation et projets d'assemblage

| Point | Origine | Taille |
|---|---|---|
| Décision sans clôture de la séance ; plusieurs essais retenus ; classement proposé par l'IA | 0.120 | S à M |
| Statistiques des critères « choix » ; note de préférence et « juste comme il faut » dans une séance ; descripteurs ajoutés à l'écran | 0.97, 0.122 | S |
| Projet d'assemblage de projets ; pertes prévues ; plan des mouvements proposé par l'IA ; essais de dosage reliés à la liqueur d'expédition | 0.98 | M |

## 8. Traçabilité, impression, documents joints

| Point | Origine | Taille |
|---|---|---|
| Rapport de traçabilité : rapport de contenants dans le même outil, colonnes au choix, graphiques de composition, un lot par page, rapport préparé d'office à la création d'un audit | 0.129 | M |
| Inventaire à une date passée dans tous les registres ; questions en langage courant sur les registres (IA) | étude F | M |
| Mise en page des autres impressions (schémas d'un lot, listes, rapports), marges, en-tête et pied répétés, A3 dans l'affiche, logo en gris | 0.101 | M |
| Documents du matériel : pastille « en ligne » et épingle ; libération par document ; taille réelle du cache | 0.100 | S |
| Fiches imprimées parmi les pièces d'audit ; recherche d'un lot de produit d'hygiène depuis la Traçabilité ; stock et réception des produits d'hygiène | 0.91 | M |
| Codes de lot : avis « même n° à une autre étape » sous chaque fraction d'un pressurage et chaque lot d'une entrée de moûts ; étape écrite à côté du n° dans les listes et la recherche quand deux lots le portent | 0.127 | S |

## 9. Synchronisation, sécurité, appareil

| Point | Origine | Taille |
|---|---|---|
| Action « ces données sont les miennes » (base saisie par-dessus le jeu d'exemple) | 0.126 | S |
| Copie désarmée d'un PDF renvoyée dans le dossier relié | 0.131 | S |
| Sélecteur de dossier de Google (Picker) ; dossier de l'application OneDrive | 0.92 | M |
| CSP en en-tête HTTP ; Trusted Types | 0.92 | M |
| Contenants masqués du plan pour cet appareil seulement | 0.127 | S |

## 10. Langues, interface, outillage

| Point | Origine | Taille |
|---|---|---|
| Textes restants des écrans secondaires (liste par `tools/textes-a-traduire.cjs`) | 0.89 | M |
| Champs d'entiers selon la langue ; nombres des zones de données et des fichiers exportés | 0.89 | S |
| Actions de ligne « ⋯ » sur les dernières listes (habillages, plan de nettoyage, documents) ; états vides restants ; polices sous 12 px des fiches imprimées ; libellés allemands longs ; rapport imprimé en `position:absolute` | 0.93 | S |
| Unité croisée d'un nombre qui a son propre champ d'unité ; lecture automatique des FT et FDS au dépôt | 0.90 | S |
| Import des parcelles depuis MesParcelles | 0.90, 0.94 | M |
| Performance : chargement à la demande de la langue et des données de référence (≈ 0,5 s), empreinte de synchronisation par collection, index des opérations par contenant pour l'hygiène | 0.94 | M |
| Usage d’un matériel lu dans un seul champ des opérations (aujourd’hui `equipementId` et `equipementIds`) | 0.91 | S |

## 11. À vérifier auprès des organismes (aucun code tant que la réponse manque)

- Douane : ligne de la DRM du prestataire à l'entrée du vin d'un client ; changement de propriétaire sans déplacement ; classement des bouteilles écartées, de l'inventaire, des transvasages, des sorties de flacons et de la hausse de volume due au sucre.
- ODG et Comité Champagne : qui déclare en façon ; sens de « CAF individuelle / collective » ; mentions d'étiquette d'un mousseux élaboré à façon ; rendement et réserve de l'eDR à relire chaque année.
- Règlements : bornes des mentions de dosage (2019/33), règle des 1,12 % par % vol, plafonds de SO₂ des vins doux, liqueur de moût.

## Écarté par l'exploitation (rappel)

Sondes de cuves ; ventes, facturation et caisse ; confirmation avant de fermer une saisie par « retour » (0.152, choix 2b) ; travaux de la vigne ; outil « retirer le jeu d'exemple d'une base mêlée » ; tâches d'hygiène nées d'opérations reçues ; « Écarter tout ce qui date d'avant le… » ; comptes et identifiants dans le jeu d'exemple ; rejeu incrémental ; `tsc --checkJs` complet.
