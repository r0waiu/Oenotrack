# Audit complet n° 2 — Œnotrack 0.197.0-alpha.1

24/12/2026 · demande de l'exploitation : « stabilité, interfaces, ergonomie, sécurité », sur la version assemblée avant sa livraison. Quatre relevés séparés, en lecture seule, chaque constat reproduit (essai, mesure, capture) ou lu dans le code. Premier audit : `docs/audit-complet/RAPPORT.md` (0.86.0-alpha.2). Données fictives, aucun service appelé.

Niveaux : **critique** (perte ou fausseté de données, faille utilisable, écran inutilisable) · **majeur** (fonction importante gênée) · **mineur**. État : **corrigé** en 0.198.0-alpha.1 · **à décider** (choix ou travail plus grand).

**Résumé.** 3 constats critiques (S-01, E-C1, E-C2) : tous corrigés. Les constats majeurs sont corrigés, sauf quatre, améliorés ou laissés à votre décision : l'affichage de deux déclarations d'une même année (T-03), le temps de calcul sur une très grosse base (T-05), l'ouillage de plusieurs fûts en un geste (E-M8) et la place des indicateurs au téléphone (E-M9). Aucune perte de données n'a été trouvée sur les 252 bases d'essai.

## 1. Sécurité

Méthode : chaque collection modifiée avec un profil en lecture seule, puis avec « écriture partout sauf ce module » ; fichiers reçus falsifiés ; documents piégés ; contenu des demandes à l'IA ; essai à l'écran d'un compte « Consultation ».

| n° | niveau | constat | état |
|---|---|---|---|
| S-01 | critique | un compte « Consultation » pouvait changer une règle d'intrant (autorisé, dose maximale), sans trace au journal des accès | corrigé : droit d'écriture des intrants exigé, changement noté, cases grisées en consultation |
| S-02 | majeur | un journal des conflits retouché dans le dossier partagé contournait la mise en attente des changements de sécurité | corrigé : comptes, sécurité et journaux ne se reprennent jamais depuis le journal des conflits |
| S-03 | majeur | journal des corrections et mois validés perdus au retour à un point de restauration | corrigé : gardés, et le retour est inscrit avec son motif ; remplacer toute la base est réservé à un administrateur quand un mois est validé |
| S-04 | majeur | une correction gardée pouvait être réécrite par la synchronisation | corrigé : la version intacte l'emporte, la même sur tous les appareils |
| S-05 | majeur | un chef de cave pouvait vider le journal des accès par une remise à zéro | corrigé : journal gardé pour un non-administrateur (vidé par un administrateur, choix de la 0.82) |
| S-06 | majeur | « Annuler » après une suppression était toujours refusé avec les identifiants | corrigé |
| S-08 | mineur | document compressé démesuré décompressé en entier avant le contrôle | corrigé : arrêt au budget |
| S-09, S-10 | mineur | l'IA recevait des noms non annoncés (dégustation, recherche d'un produit) | corrigé : noms remplacés, texte de l'usage complété |
| S-11, S-12 | mineur | contrôle des droits incomplet pour les documents et les éléments sans identifiant | corrigé |
| S-07 | mineur | mois validé : une suite plus longue reçue écarte celle de l'appareil (montré, pas demandé) ; document expérimental | corrigé en 0.199.0-alpha.1 (accord demandé) |
| S-13 | mineur | bibliothèque des tableurs xlsx 0.18.5 : deux défauts connus, l'un surveillé, l'autre peut figer l'onglet | corrigé en 0.199.0-alpha.1 (lecture à part, arrêtée après 45 s) |
| S-14 | mineur | actions GitHub désignées par étiquette et non par empreinte | corrigé en 0.199.0-alpha.1 |

Sain : droits de toutes les autres collections, chiffrement, coffre, relais Google, politique de sécurité de la page, service hors ligne, injections, aucun secret dans le dépôt. Rappel : les identifiants organisent le travail, ils ne protègent pas d'une personne laissée seule devant le poste.

## 2. Stabilité et performance

Méthode : toute l'application chargée hors du navigateur, 252 bases d'essai de toutes les versions, éléments abîmés dans chaque collection, 150 gestes au hasard, six réunions de deux appareils, bases de 3 000 et 10 000 opérations, mémoire sur 398 écrans.

| n° | niveau | constat | état |
|---|---|---|---|
| T-01 | majeur | même cause que S-03 (n° d'écriture redonnés après un retour en arrière) | corrigé |
| T-02 | majeur | deux appareils hors ligne donnent le même code d'échantillon : le résultat du laboratoire pouvait aller au mauvais lot | corrigé : signalé à la réunion, et la revue du bulletin demande de vérifier le lot |
| T-03 | majeur | autres numéros en double non signalés (titres, contrats, dégustations, déclarations) | corrigé : signalés au journal des conflits ; un n° de titre en double se change avant le dépôt. À décider : afficher les deux déclarations d'une même année |
| T-04, T-09, T-10 | majeur, mineur | un élément abîmé pouvait fermer Registres ou Opérations | corrigé : élément vide retiré, liste illisible mise de côté sans rien effacer |
| T-05 | majeur | aperçu d'une saisie lent sur une grosse base (3 à 7 calculs complets) | amélioré : un relevé passe de 440 à 240 ms, un transfert de 820 à 630 ms (3 000 opérations) ; le reste à décider |
| T-06 | mineur | registres et contrôles d'hygiène : toutes les cuves relues à chaque relevé | corrigé : 1 140 → 710 ms, mêmes lignes vérifiées sur toutes les bases d'essai |
| T-07 | mineur | Plan de nettoyage : 1,5 à 2 s à l'ouverture sur une grosse base | corrigé : l’état des lignes s’affiche aussitôt, la prochaine échéance est cherchée ensuite sans bloquer la page |
| T-08 | mineur | supprimer une opération ne disait pas les titres et déclarations déposés, le blocage, l'échantillon | corrigé |
| T-11 | mineur | mise à jour des termes de la 0.47 : la base reçue était modifiée | corrigé |

Sain : 252 bases ouvertes sur 252 sans perte ; volumes identiques après 206 opérations réenregistrées ; suite numérotée sans trou ; mémoire stable ; aucune erreur dans la console.

## 3. Ergonomie et accessibilité

Méthode : parcours réels au bureau et au téléphone, clics comptés, base contrôlée après chaque saisie, 70 opérations ouvertes, 110 écrans mesurés, chemins cités par les guides et les messages comparés aux menus.

| n° | niveau | constat | état |
|---|---|---|---|
| E-C1 | critique | le choix d'une cuve de destination ne disait pas ce qu'elle contient ; un vin versé sur un autre était annoncé « sans avertissement » | corrigé : contenu écrit dans la liste, différences de couleur, de millésime et de revendication dites sous la destination et dans l'aperçu |
| E-C2 | critique | l'ouillage proposait tout le contenu de la cuve source | corrigé : volume qui manque pour faire le plein, jamais plus ; volume au-delà de la place dit au-dessus de « Valider » |
| E-M1 | majeur | valeurs impossibles acceptées (densité « 1045 », pH 34) | corrigé : 1045 lu 1,045 ; valeur hors de toute mesure refusée sous le champ |
| E-M2 | majeur | « ＋ Opération » ne trouvait ni dégorgement, ni pesée, ni « SO2 » | corrigé : renvoi vers le module qui les saisit, synonymes |
| E-M3 | majeur | téléphone : boutons de la sélection multiple cachés sous la barre du bas | corrigé |
| E-M4 | majeur | une saisie fermée était perdue | corrigé : « Saisie fermée · Reprendre » |
| E-M5 | majeur | bloquer un lot : huit clics, par le rappel seulement | corrigé : pastille « bloqué » cliquable, « Bloquer ce lot… » sur l'arrivage |
| E-M6 | majeur | première configuration préremplie avec l'exemple fictif | corrigé |
| E-M7 | majeur | arrivage d'un produit inconnu : impasse | corrigé : produit créé sans quitter l'arrivage |
| E-M8 | majeur | ouiller plusieurs fûts : laborieux | amélioré (les fûts non vides sont proposés) ; un seul geste « Ouiller ces fûts » : fait en 0.199.0-alpha.1 |
| E-M9 | majeur | il faut défiler avant de voir l'objet de la page (Cuverie, Journal, Cave au téléphone) | corrigé en 0.199.0-alpha.1 (filtres et saisies repliés) |
| E-M10 | majeur | messages qui citent d'anciens noms de pages | corrigé |
| E-M11 | majeur | aucun moyen de chercher un réglage | corrigé : recherche dans Paramètres et dans l'en-tête ; « Comment faire ? » classe ses réponses |
| E-m3 à E-m5, E-m7 à E-m17 | mineurs | flacons préremplis au dégorgement, refus sans champ, base vide, noms de pages, cibles tactiles, noms accessibles, clavier… | corrigés |
| E-m1, E-m2, E-m6 | mineurs | sulfitage saisi en quantité seulement ; fournisseur demandé avant le produit ; tâches annoncées sur une base vide | corrigé en 0.199.0-alpha.1, sauf la base vide (0.200) |

Sain : refus sous le bon champ pour 69 opérations sur 70 ; clavier et focus ; pas de débordement à 390 px ni à 400 % de zoom ; suppression confirmée et annulable ; recherche d'un lot, rappel et dossier de contrôle en un à trois clics.

## 4. Interfaces

Méthode : 96 écrans et 48 pages de détail à six largeurs et en sept couples charte × mode, environ 170 fiches et formulaires, 17 documents imprimés relus en image, textes comparés en cinq langues.

| n° | niveau | constat | état |
|---|---|---|---|
| I-01 | majeur | déclaration de production : colonnes perdues à l'impression, texte de 2 points dans le PDF ; récolte à peine lisible | corrigé : tableaux de sept colonnes au plus, sans colonne vide ; récapitulatif de l'eDR en deux tableaux |
| I-02 | majeur | mention « EXPÉRIMENTAL » absente à partir de la deuxième feuille des documents déclaratifs | corrigé, avec le numéro de page |
| I-03 | majeur | le PDF supprimait sans le dire les caractères rares (« Dvořák », « H₂SO₄ ») | corrigé |
| I-04 | majeur | pastille « Ouverte / Figée » de la campagne illisible dans huit chartes sur neuf en clair | corrigé, contrôlé dans les neuf chartes |
| I-05 | majeur | téléphone : nom de l'opération coupé dans le titre | corrigé |
| I-06 | majeur | téléphone : fiche d'un équipement et aperçus plus larges que l'écran | corrigé |
| I-07 à I-10, I-13, I-16, I-17, I-19 | mineurs | cartes de cuves larges, recherche écrasée, options de listes coupées, pastilles perdues dans le PDF, débordements en allemand, bas du menu latéral, contrastes de trois chartes, accords | corrigés |
| I-11, I-12, I-14, I-15, I-18, I-20, I-21 | mineurs | mots coupés et largeurs dans certains tableaux imprimés, résumés d'opérations à moitié traduits, blocs collés, petites incohérences de style, espaces insécables | corrigé en 0.199.0-alpha.1, sauf les espaces insécables |

Sain : aucune page plus large que l'écran ailleurs ; mode sombre lisible ; registres et dossiers à présenter corrects ; aucune erreur dans la console ; aucun montant ni prix affiché.

## 5. Ce qui n'a pas été contrôlé

Téléphone réel, Safari et Firefox, lecteur d'écran réel, synchronisation avec un vrai service, session de plusieurs heures, vulnérabilités publiées des bibliothèques (aucune base en ligne consultée), dépôt réel d'un titre ou d'une déclaration.

## 6. Comparaison avec le premier audit

Les constats critiques et majeurs du premier audit réessayés ici restent corrigés (volumes, écran d'erreur, réunion lente, suppressions sans confirmation, droits cloud réduits, sessions). S-01, S-02 et S-06 existaient déjà et avaient été manqués. Restent ouverts des deux audits : la bibliothèque des tableurs (S-13) et le calcul complet à chaque saisie (T-05), choix assumé qui garantit des volumes justes.
