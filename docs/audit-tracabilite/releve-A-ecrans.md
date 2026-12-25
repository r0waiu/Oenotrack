# Relevé A — Traçabilité et registres : l'existant, écran par écran

Relevé du 24/12/2026. Écrans mesurés sur la 0.184.0-alpha.1 construite (jeu d'exemple complet, date fixée au 15/12/2026, 1 440 × 900 et 390 × 844) ; code lu dans la 0.185.0-alpha.1. Aucun code changé. Temps mesurés pendant qu'une suite de tests tournait : ordre de grandeur seulement.

## 1. Inventaire

| Écran | Sert à | Pour qui | Taille |
|---|---|---|---|
| Traçabilité › Recherche | chaîne raisin → expédition ; pastilles Tout, Intrant, Cru, Parcelle, Partenaire | vigneron | 2 champs (question à l'IA + recherche), 5 pastilles, 8 étapes |
| › Échelle des crus | lots contenant du Grand Cru, etc. | vigneron | un onglet entier pour un seul filtre |
| › Conformité réglementaire | lots hors référentiel | vigneron, certificateur | liste + alertes écartées |
| › Mode audit | dossier par type de contrôle (bio, Demeter, douanes, hygiène, AOC) | contrôle préparé | 5 types, 9 à 12 pièces, partage |
| › Rapports imprimables | sommaire des documents | tous | 41 cartes, 3 432 px de haut (8 580 px au téléphone), 38 ne font que renvoyer ailleurs |
| Rapport de traçabilité (fenêtre) | rapport par blocs, 4 départs, modèles | contrôle, client | 12 blocs et plus |
| Registres › Registres (CSV / Excel) | exports | administration, comptable | 30 registres (28 sur base vide) dans une seule bande |
| › Bilan matière | vin, liqueurs, flacons d'une campagne | administration | 1 campagne, arrêt à une date |
| › DRM | déclaration mensuelle ou annuelle | administration | expérimental |
| › Titres, Comptes, Récolte (et Production) | documents préparatoires | administration | 1 sous-onglet chacun |

Ailleurs : registre des pesées et carnet (Vendanges), journal des opérations (Vinification), journal d'hygiène (Hygiène), registre et déclaration de transvasement (Dégorgement), remise en cercle (Cave), déclarations de tirage (Tirages), stocks figés (Paramètres › Campagnes), journal des accès et ses archives (Paramètres › Utilisateurs), recherche de l'en-tête, « Rapport… » de la fiche du lot et des cuves.

## 2. Dix parcours (depuis la Cuverie, ordinateur ; clics hors saisie)

| # | Tâche | Clics | Résultat |
|---|---|---|---|
| 1 | Rappel d'un lot d'intrant | 7 (Traçabilité, Intrant, champ, produit, lot, rapport, imprimer) | incomplet : aucun client livré. Avec les clients : environ 10, par un autre chemin |
| 2 | Origine d'un flacon expédié (code du carton) | 3 + saisie par Traçabilité ; en-tête : 1 clic sans effet | chaîne juste |
| 3 | Manipulations d'une période | 4 + 2 dates | export seul, pas d'impression |
| 4 | Registre des entrées et sorties | 3 | **faux : expéditions de flacons absentes** |
| 5 | Stock à une date | 4 + défilement | juste, sans total |
| 6 | DRM du mois | 4 (+ activation par un administrateur la première fois) | juste, imprimable |
| 7 | Registre des pesées | 3 + défilement jusqu'au 27e bouton sur 30 | export seul, **aucune impression** |
| 8 | Preuve d'un sulfitage sur un lot | 5 environ | juste ; la recherche ouvre parfois le marc en modification au lieu du lot |
| 9 | Journal d'hygiène d'un trimestre | 6 + 2 dates | bon (seul registre correctement imprimable) |
| 10 | Contrôle inopiné | 5, dossier douanes de 19 pages | rapide, mais reprend les défauts T01, T02, T05, T06 |

## 3. Constats

### Critiques
- **T01 — Les flacons expédiés n'apparaissent dans aucun registre de sortie.** « Entrées / sorties » lit les flux, les tirages, les dégorgements et les reprises (`67-registres.jsx:45-47`) ; « Sorties de cave » ne lit que les opérations `sortie` et les envois directs. Jeu d'exemple : 3 mises en carton (2 160 flacons, 3 clients) → 0 ligne. Le dossier « Douanes » reprend ces deux registres. Ils ne sont que dans « Habillages et mises en carton ». Captures 20, 21, 22, 33.
- **T02 — Le registre des entrées et sorties n'est pas une comptabilité matières.** Une liste signée : ni stock d'ouverture, ni solde, ni total, ni séparation entrées / sorties, ni appellation, couleur, millésime ou TAV en colonnes, ni n° de document. Le dégorgement sort 1 180 flacons sans entrée de flacons finis ; la casse sur lattes est en hL sans nombre de flacons. Captures 20, 32.
- **T03 — Le rappel de lot d'intrant ne dit pas chez qui sont les flacons.** Écran et « Rapport imprimable » s'arrêtent aux lots finis (`69-trace.jsx`, `Body` et rapport) : ni destinataire, ni quantité livrée, ni bon. Il faut composer un autre rapport. « Restant (à bloquer) » : aucune fonction de blocage trouvée. Captures 81, 82.
- **T04 — Une correction ne garde ni l'ancienne ni la nouvelle valeur.** Journal des accès : nom et date de l'opération seulement (`34-acces.js:284-286`), et seulement avec les identifiants activés ; registre : « Corrigée par / le » de la dernière correction. Exceptions : pesées et marcs validés (motif tracé).

### Majeurs
- **T05 — Aucun registre ne s'imprime depuis Registres** : CSV et Excel seulement. Ctrl+P donne une page, coupée après 5 lignes sur 159, avec les menus et boutons. Le registre des pesées n'a d'impression nulle part ; le bilan matière non plus. Captures 40p, `40-…pdf`, `42-…pdf`.
- **T06 — Exports et impressions sans mentions de registre.** CSV et Excel : ni société, ni identifiants, ni période, ni date d'édition, ni total. Rapports : en-tête avec société, période et date, mais aucun n° de page (dossier douanes : 19 pages), aucun total de volume, aucune place de signature (sauf bons et fiches) ; n° d'accise et CVI sur la DRM et la page « Société » seulement.
- **T07 — 30 registres dans une bande qui défile** : 6 554 px pour 1 164 visibles (4 boutons et demi) ; au téléphone 358 px. Registres légaux, listes de référence (Opérateurs, Contenants, Parcellaire) et bilans mêlés, sans groupe ni recherche. Capture 10.
- **T08 — Mode audit et pièces au téléphone comme à l'ordinateur : tableaux bruts.** Dates coupées en deux (« 2026-08- / 01 »), nombres au point (« 20.5 ») dans l'écran et le dossier imprimé, alors que l'aperçu des registres met la virgule. Captures 32, 34.
- **T09 — Recherche de l'en-tête : une mise en carton s'affiche « hab » et le clic ne fait rien** (`89-coque.jsx:82-83`, type `hab` non traité). Vérifié. Un n° de DAE ou de marc ouvre la fenêtre de **modification** de la saisie, pas sa traçabilité.
- **T10 — Même contenu à plusieurs endroits.** Stock à une date : 4 (État des stocks, Bilan arrêté au, Campagnes, pièce d'audit). Journal des opérations : 3. Pesées et carnet : 4 (Pressoir, son export, Registres, audit). Sorties : 4, avec des contenus différents. Rapports de lot : 3 (rapport modulaire, « Rapport imprimable » de la recherche, impression de la chaîne).
- **T11 — Un même titre pour deux documents** : « Rapport de traçabilité » désigne le rapport par blocs et le petit rapport de la recherche, sans le même contenu.
- **T12 — Registres et déclarations dispersés.** Remise en cercle dans Cave, transvasement dans Dégorgement, tirage dans Tirages, récolte dans Registres. Le sommaire range DRM et mises sous « Registres », mais titres, récolte, contrats et comptes sous « Tirage, cave et dégorgement » (`69-trace.jsx:71` et suivantes).
- **T13 — Le sommaire « Rapports imprimables » n'imprime presque rien** : 3 cartes sur 41 agissent, les autres ouvrent un module où il reste à trouver le bouton. Capture 05-trace-rapports.
- **T14 — Rien pour un contrôleur présent sur place.** Profil « Consultation » : 17 modules, le menu de saisie complet (« ＋ Opération », « ＋ Nouveau contenant », « Préparer un audit », « Supprimer »), refus seulement au clic. Il ne peut pas ouvrir un nouveau dossier d'audit. L'espace auditeur ne montre que les pièces envoyées une à une ; la création du compte sur place a été retirée en 0.92. Captures 70, 72.
- **T15 — Téléphone : le contenu est loin.** Trois niveaux de navigation ; première ligne d'un registre à 1 102 px, balance DRM à 1 560 px, dossiers d'audit à 1 879 px sur un écran de 844. Tableau de registre : 1 699 px dans 356. Captures 52 à 56.
- **T16 — Traçabilité ouvre sur deux champs de recherche**, le premier grisé sans assistant IA (« Poser la question… »), et sur aucune action courante (rappel, dossier de contrôle, registre).

### Mineurs
- **T17** — Dates ISO dans les registres (2026-08-01), françaises dans le registre des pesées et les rapports ; identifiants bruts (« equipement », « contenant ») dans « Type de cible ».
- **T18** — Mots flous ou en double : « Reprise de stock (externes) », « Flacons sortis du stock sur lattes » (casse, prélèvement, vente ?), « Vin mis en flacons (tirage) » puis « Mise en flacons » pour le même fait, « Situation au » à côté de « Période », « Conformité » (lots) et « Mode audit » (contrôle), « Registres (CSV / Excel) » nommé par son format.
- **T19** — Ordre des colonnes : « Campagne » répétée à chaque ligne et colonnes vides prennent la place du détail.
- **T20** — « Échelle des crus » : un sous-onglet pour un filtre de la recherche.
- **T21** — Registres sur base vide : 28 boutons « 0 », « Aucune ligne pour cette période. », sans dire où saisir. L'état vide de Traçabilité est correct.
- **T22** — Mode audit : liste déroulante des chapitres affichée aussi à l'ordinateur, au-dessus du menu qui dit la même chose. Capture 32.
- **T23** — « N° DAE / DSA » : la colonne n'existe que pour le vrac ; les bons de livraison des cartons sont ailleurs.
- **T24** — Le profil « Laboratoire » n'a pas accès aux Registres mais voit la Traçabilité, le mode audit et ses pièces : même contenu, droits différents (`34-acces.js:127`).

## 4. Temps d'ouverture (ordinateur)
Traçabilité 0,16 s ; Registres 0,35 s ; changement de registre 0,15 à 0,4 s ; sous-onglets 0,12 à 0,33 s ; dossier douanes 0,2 s. **La vitesse n'est pas un problème.**

## 5. Droits
Consultation : tout en lecture sauf Paramètres (exports permis). Auditeur : aucun module, seulement les pièces communiquées. Laboratoire : Registres fermés. Aucun profil « contrôle » limité aux registres, à la traçabilité et aux documents.

## 6. Ce qui manque à un contrôleur qui ne connaît pas Œnotrack
Une page d'entrée par question (que contient la cave ? qu'est-il entré, sorti ? qu'a-t-on fait à ce lot ? où est parti ce lot ?) ; la liste des registres obligatoires avec leur dernière écriture ; un stock comptable à rapprocher du stock physique, par cuve et par produit ; le document d'accompagnement en face de chaque sortie ; les corrections visibles ; une impression paginée avec identité, période et totaux ; une légende des abréviations et des revendications ; un accès limité à ces écrans.

## 7. À garder
Chaîne par étapes (claire), rapport par blocs et ses modèles, « Situation au », types d'audit prêts, calcul du bilan avec contrôle d'écart, DRM (contrôles, dépôt figé), impression du journal d'hygiène comme modèle, colonnes et filtres personnels.
