# Petit vigneron, négoce, coopérative : une application à la mesure de chacun

Étude du 24/12/2026, sur la 0.198.0-alpha.1. Mesures faites à l'écran sur cinq bases fictives (vigneron, négoce et coopérative vides ; négoce de 60 vendeurs et coopérative de 200 associés, 1 500 pesées chacun). Aucune donnée réelle.

## 1. Ce que l'étude a trouvé

- **Tout le monde recevait la même application.** Un vigneron seul, base vide : 15 modules, 64 sous-onglets, 25 rubriques de Paramètres, 36 registres dont 32 sans aucune ligne, 42 opérations proposées, et 7 tâches de nettoyage avant sa première saisie.
- **La question « récoltant, négociant, coopérative » ne changeait rien à l'écran.** Elle ne servait qu'aux déclarations, et l'une d'elles ne la lisait pas (une coopérative se voyait proposer la déclaration du négociant).
- **Les réglages qui montrent ou cachent étaient dispersés** dans au moins neuf endroits. L'option « coopérative » se cachait sous « contrats d'achat », et son guide n'apparaissait qu'une fois l'option activée.
- **Masquer un module pouvait alourdir** : sans Tirages, Cave ni Dégorgement, leurs opérations revenaient dans Vinification (42 → 59 choix).

| Ce qui gêne | Vigneron | Négoce | Coopérative |
|---|---|---|---|
| À l'écran | trop de pages, de registres et d'opérations | 13 documents à activer un par un | option introuvable, listes de 1 500 lignes d'un coup |
| À la saisie | pesée de 23 champs, tirage exigeant même chez un prestataire | un compte après l'autre | pas de pesée en série, n° d'adhérent introuvable |
| Ce qui manque | tirage simple, vente de raisins | droits par site, profils « quai » et « administratif » | import des adhérents et des parcelles, bons en lot, plusieurs centres |

## 2. Les choix de l'exploitation

1. **Type + niveau.** Quatre activités cumulables — vigneron, négoce, coopérative, prestataire — et deux niveaux, Essentiel ou Complet.
2. **Caché, à réactiver dans Paramètres.** Une page inutile disparaît ; elle n'est ni grisée ni doublée d'un bouton « Tout afficher ».
3. **Équipe + choix de chacun.** Le niveau est commun ; chaque personne peut prendre le sien, sur tous ses appareils.

## 3. Ce que fait la 0.200.0-alpha.1

**Une seule page**, Paramètres › Structure & affichage : activité, niveau de l'équipe, « Pour moi », options et documents de l'activité, puis chaque page avec trois réponses (automatique, toujours affichée, toujours masquée) et la raison de son état. La configuration guidée pose l'activité et le niveau en premier.

Quatre règles :

- une page qui **contient des données reste affichée** ;
- une base déjà utilisée **ne change pas** tant que rien n'est réglé ;
- le journal des opérations, la traçabilité, les registres et la sauvegarde **ne se cachent jamais** ;
- la recherche **trouve encore** une page cachée et mène à son réglage.

| Activité | Propre à elle | Gardé en Essentiel, en plus du commun |
|---|---|---|
| Vigneron | — | rien de plus : Cuverie, Opérations, Pressoir, Analyses, Intrants, Hygiène, flacons selon ses vins, Traçabilité, Registres |
| Négoce | contrats d'achat, vins de clients, travail à façon, relevés par apporteur | À réaliser, Équipements, déclarations, déclassements, réserves, échantillons, codification, catalogues, fournisseurs, transvasage |
| Coopérative | contrats et fiche associé (activés avec l'activité), relevés par apporteur | comme le négoce, plus le journal du pressoir ; sans transvasage ni travail à façon |
| Prestataire | vins de clients, travail à façon, relevés par apporteur | À réaliser, Équipements, déclarations, fournitures, emplacements, transvasage |

Le niveau **Complet** montre tout, sauf ce qui est propre à une autre activité.

Mesures à l'écran, avant et après :

| Base | | Modules | Pages | Rubriques | Registres | Opérations | Guides | Étapes de visite |
|---|---|---|---|---|---|---|---|---|
| Vigneron, vide | avant | 15 | 66 | 26 | 36 | 42 | 65 | 143 |
| | **Essentiel** | **11** | **27** | **12** | **11** | **31** | **55** | **96** |
| | Complet | 15 | 65 | 26 | 36 | 42 | 65 | 143 |
| Négoce, 1 500 pesées | avant | 15 | 67 | 26 | 36 | 42 | 66 | 144 |
| | **Essentiel** | **13** | **51** | **15** | **19** | **41** | **61** | **119** |
| Coopérative, 1 500 pesées | avant | 16 | 71 | 27 | 36 | 42 | 67 | 148 |
| | **Essentiel** | **14** | **54** | **15** | **19** | **41** | **62** | **121** |

« Avant » compte la nouvelle rubrique et son guide. Les tâches d'hygiène d'une base neuve passent de 7 à 0 : le plan modèle ne rappelle rien avant le premier contenant, la première opération ou la première fiche de matériel.

## 4. Les suites

| Suite | Ce qu'elle apporte | État |
|---|---|---|
| Quai de pesée rapide | pesées en série, n° d'adhérent dans la recherche, parcelles de l'apporteur seulement, bons en lot | choisie, développée à part |
| Import en nombre | adhérents, parcelles et cuves depuis un tableur | choisi, développé à part |
| Rôles et sites | profils « quai », « administratif » et « qualité », site de chaque pesée et de chaque personne | choisie, développée à part ; des droits limités à un site restent à décider |
| Petit vigneron | tirage simple chez un prestataire, vente de raisins, cuves en série dès le départ, pesée à champs repliés | à décider |

Restent aussi, sans décision : restitution en nombre aux adhérents, accès de l'adhérent à ses propres relevés, vocabulaire « adhérent » ou « vendeur » selon l'activité.
