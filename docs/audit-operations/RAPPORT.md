# Audit des opérations — Œnotrack 0.94.0-alpha.3

Relevé du 10/12/2026, sur le code de la 0.94.0-alpha.3 (catalogue `13-operations.js`, formulaires `14-formulaires.js`, `51-opspec.jsx`,
`52-opform.jsx`, saisie groupée `16j-cave.js`, `31c-entrees-multi.js`, `60d-groupe.jsx`, Tirages / Cave / Dégorgement `63-tirage.jsx`,
Mise en bouteille `63h`, catalogue des réglages `68e`, champs personnalisés `68i`) et sur la base d'exemple. Demande de l'exploitation :
« un audit complet des opérations (tirage, cave, mise en bouteille, dégorgement inclus) : la personnalisation la plus intéressante, toutes
les opérations envisageables en vinification (tout type de vinification), un formulaire par défaut et un nom qui représentent parfaitement
l'opération, et l'élargissement des opérations à plusieurs contenants pour simplifier la saisie tout en restant exact ».

Trois axes : **praticité** (moins de saisies), **modularité** (ce que l'exploitation peut régler), **exactitude** (nom, formulaire, volumes,
registres). Les décisions de l'exploitation sont au § 5, le suivi des lots au § 6.

Les valeurs réglementaires citées (limites d'acidification, de concentration, de désalcoolisation…) sont **à vérifier** dans les textes
avant d'être intégrées.

## 1. Mesures (aujourd'hui)

| Mesure | Valeur |
|---|---|
| Opérations du catalogue d'origine | **80** : 50 proposées d'office, 22 masquées (affichées par le Vignoble : rouges, rosés, doux, Jura, cuve close), 8 internes |
| Comportements du moteur | 21 (`apport`, `pressurage`, `entree_mout`, `reprise`, `debourbage`, `soutirage`, `transfert`, `intrant`, `suivi`, `froid`, `filtration`, `jaugeage`, `assemblage`, `etape`, `preparation`, `alimentation`, `tirage`, `degorgement`, `casse`, `sortie`, `declassement`) |
| Formulaires standard | 17 (un par comportement ; débourbage, soutirage et transfert partagent le même) + 7 formulaires propres (mutage, cuve close, encuvage, écoulage / pressurage des marcs, mise en bouteille, suivi du levain, habillage) |
| Opérations qui partagent exactement le même formulaire | **14** sur « suivi » (Objet, Densité, Température, Intrants), **15** sur « intrant », **8** sur « froid » (Température, Durée en jours), 6 sur « transfert », 4 sur « filtration », 4 sur « sortie », 5 sur « étape » |
| Comportements proposés pour créer une opération | 7 sur 21 (suivi, intrant, transfert, filtration, froid, sortie, étape) |
| Opérations saisissables sur plusieurs contenants en une fois | **17 sur 72** : sulfitage, levurage, collage, autre intrant, relevé, changement de stade + 11 opérations « intrant » ou « suivi » du catalogue ; entrée de vin / reprise / entrée de moûts (plusieurs destinations) |
| Mouvements (transfert, soutirage, débourbage, ouillage, entonnage) sur plusieurs contenants | **0** : une source → une destination |
| Points d'entrée de la saisie groupée | 1 (Cuverie › sélection multiple) — ni « ＋ Opération », ni le formulaire d'une opération, ni la Cave |
| Types de champs personnalisés | 9 (texte, texte long, nombre, calcul, date, heure, case, liste, choix multiples) |
| Formulaires personnalisables (« ⚙ Personnaliser ce formulaire ») | les 17 formulaires standard et la pesée ; **aucun** des 7 formulaires propres ni la saisie groupée |

## 2. Constats

Gravité : **haute** = saisie fausse, impossible ou très répétitive ; **moyenne** = détour ou imprécision ; **basse** = confort.

### 2.1 Formulaires par défaut : exactitude

| N° | Constat | Gravité |
|---|---|---|
| OP01 | **Le formulaire suit le comportement, pas l'opération.** Une variante du catalogue ne change que le nom, l'aide, l'objet proposé et le stade automatique. Les 14 opérations « suivi » demandent toutes « Densité » et « Température » — y compris le bâtonnage, l'éraflage, la dégustation, la micro-oxygénation, l'élevage sous voile. | haute |
| OP02 | **L'aide promet des champs que le formulaire n'a pas** : Éraflage / foulage (« proportion de vendange entière gardée »), Micro-oxygénation (« dose en mL/L/mois et durée »), Élevage sous voile (« état du voile, éthanal, niveau »), Contrôle d'élevage sous bois (« niveau, ouillage à prévoir »), Macération et macérations carboniques (« durée »), Dégustation (« aspect, odeur, goût »). Tout finit dans « Notes », donc ni triable, ni imprimé en colonne, ni exploitable dans les fiches. | haute |
| OP03 | **Durée en jours seulement** (« froid ») : flash-détente (minutes), thermovinification (heures), macération préfermentaire à froid (heures ou jours), arrêt de fermentation. Aucune opération n'a d'heure de début ni de fin (sauf pesée, marc, levain) : une cuvaison, une macération pelliculaire ou une stabulation n'ont pas de « du … au … ». | haute |
| OP04 | **Remontage, pigeage, délestage** : ni durée, ni volume remonté, ni « avec / sans aération », ni nombre de passages dans la journée. Le relevé densité / température est facultatif mais reste le seul contenu. | moyenne |
| OP05 | **Centrifugation, électrodialyse, échangeurs de cations** héritent du champ « Méthode de filtration » (terre, plaques, tangentielle, cartouches), sans objet pour elles ; rien sur la conductivité visée, le taux de désionisation, le volume traité, le prestataire. La **filtration** n'a ni type (dégrossissante, clarifiante, stérilisante), ni seuil (µm), ni test d'intégrité, ni contrôle de turbidité. | moyenne |
| OP06 | **« Passage au froid »** (stabilisation tartrique) : pas de méthode (stabulation longue, contact avec ensemencement, continu), pas de test de tenue ; la crème de tartre se saisit comme un intrant quelconque. | moyenne |
| OP07 | **Inertage** = ajout d'intrant dosé par hectolitre : un gaz ne se dose pas en g/hL de vin ; pas de choix du gaz ni d'oxygène dissous mesuré. | basse |
| OP08 | **Acidification / désacidification** : une seule opération pour deux pratiques opposées, toutes deux réglementées et inscrites séparément aux registres ; aucune alerte sur le cumul avec un enrichissement du même produit ni sur les limites (à vérifier dans le règlement). | haute |
| OP09 | **Collage** : pas de durée de contact ni de date de soutirage prévue (qui pourrait créer l'opération « à réaliser »), pas de lien avec l'essai de collage. | basse |
| OP10 | **Sorties** (vente en vrac, distillerie, échantillons, perte) : un seul formulaire ; il manque le type de document (DAE, DSA), le n° d'accise du destinataire, le transporteur et l'immatriculation, le TAV — utiles à la DRM ; « Prélèvement d'échantillons » demande un DAE et un destinataire. | moyenne |
| OP11 | **Jaugeage** : pas de température du vin (correction de volume), pas de motif distinct « inventaire ». | basse |
| OP12 | **Dégorgement** : pas de méthode (à la glace, à la volée), pas de bouteilles écartées ou cassées au dégorgement (la casse se saisit à part, après coup), pas de jetting, pas de volume de liqueur par bouteille calculé depuis le dosage, pas de contrôle (niveau, pression). | moyenne |
| OP13 | **Remuage** = simple changement de stade : ni méthode (pupitres, gyropalettes), ni programme, ni durée, ni matériel (cages — alors que le plan de nettoyage a une fréquence « cage »), ni nombre de bouteilles. | moyenne |
| OP14 | **Tirage** : nom « Tirage (mixtion) » alors que la mixtion est une opération distincte (cuve de mixtion = assemblage) ; pas de contrôle de prise de mousse ensuite (voir OP41). | basse |

### 2.2 Noms et classement

| N° | Constat | Gravité |
|---|---|---|
| OP15 | **Deux noms pour un même comportement** : « Entrée de vin » (groupe Vendange & moûts) et « Reprise de stock (externes) » (groupe Assemblage & stock) ouvrent le même formulaire. La différence (achat ou réception / stock de départ) n'est pas dite par les noms, et « Entrée de vin » n'est pas une opération de vendange. | moyenne |
| OP16 | **Famille de la stabilisation tartrique incohérente** : « Passage au froid », « Stabilisation tartrique (CMC, KPA…) », « Stabilisation tartrique par électrodialyse », « Traitement par échangeurs de cations ». « Passage au froid » se confond avec « Débourbage à froid » et « Arrêt de fermentation (froid) ». | moyenne |
| OP17 | **Aides contredites par l'usage** : « Remontage » (proposé à tous, aide « vins rouges et macérations ») ; « Macération (cuvaison) » dit « encuvage des raisins » alors que l'encuvage a son propre formulaire ; « Vente de vin en vrac » couvre aussi les moûts ; « Prestations viniques (distillerie) » parle de lies et de bourbes qui ne sont plus en stock (OP33). | moyenne |
| OP18 | **Constats de fin de fermentation** : « Fin de FA constatée » / « FML terminée » (deux formes) ; ce sont des changements de stade rangés dans Vinification, alors que « Changement de stade » et « Jaugeage » sont dans « Élevage & stabilisation ». | basse |
| OP19 | **Six groupes fixes** : pas de groupe pour les entrées et le stock de départ, ni pour les contrôles et mesures (jaugeage, dégustation, relevés). Un groupe ajouté par l'exploitation est possible (nom libre) mais sans ordre réglable. | basse |
| OP20 | **Libellés à préciser** : « Dégustation / contrôle », « Contrôle d'élevage sous bois », « Nutrition (activateur, azote) », « Ajout d'intrants » (le fourre-tout), « Préparation » (levain, pied de cuve, liqueurs), « Morceaux de bois de chêne », icône « S » du sulfitage. | basse |

### 2.3 Cohérence : deux chemins pour une même opération

| N° | Constat | Gravité |
|---|---|---|
| OP21 | **« Écoulage » et « Pressurage des marcs » existent deux fois** : dans le catalogue (comportement « transfert » : le vin reste le même lot, le marc est une perte) et dans Pressoir › Encuvage & écoulage (formulaire propre : lot de goutte, lot de presse, recalage tracé de l'estimation). Choisies dans « ＋ Opération », elles ouvrent le formulaire de transfert : la vendange en cuve n'est pas recalée et aucun lot de goutte ou de presse n'est créé. | haute |
| OP22 | **« Saignée »** : transfert simple ; la couleur rosé est à préciser à la main et le lot saigné garde le code du lot de vendange (pas de nouveau lot proposé d'office). | moyenne |
| OP23 | **« Macération (cuvaison) », « Éraflage / foulage »** portent sur une cuve déjà remplie, alors que l'encuvage (pesées → cuve) se fait ailleurs : l'éraflage est une information de l'encuvage, pas une opération de suivi. | moyenne |
| OP24 | **Enrichissement** : opération du catalogue (ajout d'intrant) et simulateur de la fiche de cuve ; les méthodes soustractives (osmose inverse, évaporation sous vide) n'existent pas. | moyenne |
| OP25 | **Filtrer, centrifuger, passer au froid se font « sur place »** : en cave, une filtration envoie presque toujours le vin dans une autre cuve. Il faut deux opérations (filtration puis transfert, ou l'inverse) et choisir sur laquelle porter les pertes. | haute |

### 2.4 Plusieurs contenants

| N° | Constat | Gravité |
|---|---|---|
| OP26 | **Un mouvement = une source → une destination.** Cas courants impossibles en une saisie : une cuve vers 12 fûts (entonnage), une cuve vers 2 cuves (relogement), **ouillage** de 20 fûts depuis une cuve (20 formulaires), soutirage de 10 fûts d'un même lot vers une cuve, soutirages en série (chaque fût vers un autre). | haute |
| OP27 | **Saisie groupée limitée à « intrant », « suivi » et « changement de stade »** : pas de passage au froid, de réchauffage, de filtration, de jaugeage, de sortie, d'enrichissement sur plusieurs cuves. | haute |
| OP28 | **Un seul point d'entrée** : il faut être dans la Cuverie et cocher des contenants. Depuis « ＋ Opération » ou depuis un formulaire ouvert, aucun « ＋ Autre contenant » (sauf entrée de vin et reprise). On ne peut pas dire « tous les contenants de ce lot », « tous les fûts de cette zone », « toutes les cuves en fermentation ». | haute |
| OP29 | **Saisie groupée : un seul produit**, pas de pertes, pas d'équipement, pas de documents ; les **champs personnalisés n'y figurent pas** — un champ personnalisé rendu obligatoire sur le sulfitage est exigé à l'enregistrement de chaque ligne (« … est obligatoire. », contrôle du moteur vérifié) sans pouvoir être rempli : la saisie groupée de cette opération est alors bloquée. | haute |
| OP30 | **Assemblage** : plusieurs sources, une seule destination. Une cuvée répartie dans plusieurs cuves demande un assemblage puis des transferts. | moyenne |
| OP31 | **Inventaire** : pas de jaugeage de toute la cave en une fois (volume attendu → volume mesuré par cuve, écarts typés). | moyenne |
| OP32 | **Sorties** : un enlèvement (un DAE) pris dans plusieurs cuves = plusieurs sorties à ressaisir ; même chose pour des échantillons prélevés sur dix cuves. | moyenne |
| OP33 | **Lies et bourbes** : au soutirage et au débourbage elles sont des pertes et quittent le stock ; elles ne peuvent donc pas être réunies dans une cuve à lies, filtrées (jus récupéré) ni livrées ensuite à la distillerie par « Prestations viniques », qui prélève du vin. | haute |
| OP34 | **Cave et Dégorgement : aucune saisie sur plusieurs lots** (remuage de trois lots, dégorgement de plusieurs lots le même jour) : la sélection multiple n'existe que pour les contenants de la Cuverie. | moyenne |

### 2.5 Opérations absentes du catalogue

Proposées masquées par défaut et affichées par le Vignoble (types de vins), comme les opérations des rouges aujourd'hui.

| N° | Famille | Opérations à ajouter | Comportement |
|---|---|---|---|
| OP35 | Avant fermentation (blancs, rosés, orange) | Macération pelliculaire ; stabulation sur bourbes ; hyperoxygénation du moût ; filtration des bourbes (jus récupéré, voir OP33) ; macération de raisins blancs (vin orange — la couleur « orange » n'existe pas dans les couleurs d'opération) ; tri de la vendange | suivi avec durée, récupération de volume |
| OP36 | Moûts et enrichissement | Concentration du moût (osmose inverse, évaporation sous vide : eau retirée, volume et TAV avant / après) ; cryoextraction ; acidification et désacidification séparées (OP08) | traitement avec volume retiré |
| OP37 | Fermentation | Aération / oxygénation en cours de FA (cliquage) ; régulation de température (refroidissement — seul le réchauffage existe) ; reprise de fermentation (levain de reprise) ; co-inoculation | suivi, intrant avec préparation |
| OP38 | Élevage | Élevage sur lies (début / fin) ; soutirage à l'air ou à l'abri de l'air ; cliquage ; élevage oxydatif (rancio, bonbonnes) ; réserve perpétuelle (solera : tirage et recomplètement) ; ajustement du CO₂ (carbonication, désoxygénation) | suivi, transfert |
| OP39 | Corrections et stabilisation | Traitement au charbon ; traitement au cuivre (goûts de réduit) ; stabilisation microbiologique (lysozyme, chitosane, DMDC, sorbate) ; flash-pasteurisation ; tanisage ; gomme arabique ; réduction de l'acidité volatile | intrant (familles de produits proposées), traitement thermique |
| OP40 | Vins désalcoolisés | Désalcoolisation partielle ou totale (osmose inverse, distillation sous vide, colonne à cônes rotatifs) : volume retiré, TAV avant / après, prestataire | traitement avec volume retiré |
| OP41 | Bouteilles sur lattes | Contrôle de prise de mousse (pression, sucres résiduels) ; mise sur lattes / entreillage ; poignettage ; mise sur pointes en masse ; **déplacement de bouteilles** (aucun emplacement de cave n'existe pour les lots en bouteilles) ; **prélèvement de bouteilles** (dégustation, laboratoire, œnothèque — seule la casse sort des bouteilles) ; **vente ou cession sur lattes** ; **remise en cuve** de bouteilles (vin de retour) ; transvasage (quarts et grands formats) | étape avec quantité, sortie de bouteilles, entrée en cuve |
| OP42 | Effervescents hors méthode traditionnelle | Méthode par transfert (vidange sous pression, filtration, remise en bouteille) ; gazéification | — (rare, à confirmer) |
| OP43 | Mise en bouteille | Conditionnements autres que la bouteille (bag-in-box, fût inox ou KeyKeg, cubitainer) ; pasteurisation en bouteille | formats de mise |
| OP44 | Stock et réglementaire | Inventaire (OP31) ; repli ou changement de revendication proposé comme opération ; envoi en prestation et retour (travail à façon) ; destruction, vinaigrerie, consommation interne ; en Champagne : blocage et déblocage de la réserve | étape, sortie |

### 2.6 Bouteilles : Tirages, Cave, Dégorgement, Mise en bouteille

| N° | Constat | Gravité |
|---|---|---|
| OP45 | **Une étape de cave porte sur tout le lot** : on ne peut pas remuer 5 000 bouteilles d'un lot de 20 000 (le stade est une propriété du lot). Le dégorgement, lui, est partiel : après un remuage partiel, le stock « sur pointes » est faux. | haute |
| OP46 | **Aucun emplacement** pour les bouteilles (cave, travée, pile, caisse-palette) : les contenants ont des sites et des zones, pas les lots sur lattes. | moyenne |
| OP47 | **Seules sorties des bouteilles sur lattes : dégorgement et casse.** Prélèvements, ventes sur lattes, remise en cuve passent par « casse » (faux motif, faux registre) ou ne se saisissent pas. | haute |
| OP48 | **Formulaires propres non personnalisables** : mise en bouteille, habillage, cuve close, mutage, encuvage, écoulage, suivi du levain n'ont pas « ⚙ Personnaliser ce formulaire » (ni champs masqués, ni champs ajoutés, ni valeurs par défaut). | moyenne |
| OP49 | **Mise en bouteille** : une mise prend dans plusieurs cuves (bien), mais plusieurs lots mis le même jour sur le même chantier se saisissent un par un sans reprise des réglages (bouchage, filtration, gaz). | basse |
| OP50 | **Opérations de Cave ajoutées par l'exploitation** : possibles seulement comme « étape » rangée dans le groupe « Tirage & bouteilles » — donc sans quantité, sans champ de mesure d'origine. | moyenne |

### 2.7 Personnalisation et modularité

| N° | Constat | Gravité |
|---|---|---|
| OP51 | **Créer une opération : 7 comportements sur 21.** Impossible de créer sa variante d'un assemblage, d'un jaugeage, d'une entrée, d'une préparation, d'un dégorgement, d'une sortie de bouteilles. | moyenne |
| OP52 | **Pas de formulaire d'origine par opération** : le mécanisme existe (champs masqués, repliés, obligatoires, valeurs par défaut, champs ajoutés, par opération du catalogue), mais Œnotrack ne livre aucun réglage d'origine : chaque exploitation doit construire à la main ce qui distingue un bâtonnage d'une dégustation. | haute |
| OP53 | **Types de champs** : pas de durée (avec unité), d'heure de début et de fin, d'équipement, de contenant, d'intrant, de note sur une échelle, de photo ; pas de champ affiché selon un autre (« si méthode = gyropalette, demander le programme »), pas de champ par ligne dans une saisie sur plusieurs contenants. | moyenne |
| OP54 | **Filtre par couleur seulement** (0.70) : ni par phase (moût, fermentation, vin, bouteilles), ni par type de vin. Le menu d'une cuve de moût propose « Filtration », « Collage », « Passage au froid » au même rang que « Débourbage ». | moyenne |
| OP55 | **Familles d'intrants non liées à l'opération** : « Collage », « Levurage », « Nutrition » proposent tous les produits œnologiques ; l'opération ne présélectionne ni la famille (colles, levures, nutriments), ni le produit habituel, ni la dose du plan de vinification hors préremplissage du plan. | moyenne |
| OP56 | **Réglages non transportables** : un catalogue d'opérations et ses formulaires réglés ne s'exportent pas vers une autre exploitation (la codification, elle, a ses modèles). | basse |
| OP57 | **Enchaînements** : une opération ne peut pas proposer la suivante (collage → soutirage dans n jours, passage au froid → filtration, tirage → contrôle de prise de mousse), alors que « À réaliser » sait porter des opérations prévues. | basse |

## 3. Ce qui fonctionne et doit être gardé

- Une opération enregistrée garde `type` = comportement et `sousType` = variante : toutes les versions savent la rejouer. Toute proposition
  ci-dessous garde ce principe (nouveaux champs, jamais de rupture).
- Les champs personnalisés enregistrent leur libellé avec leur valeur (`op.champs`) : l'historique reste lisible et une version antérieure
  les garde. C'est le bon support pour des champs d'origine propres à chaque opération (OP52) — aucun changement du moteur de rejeu.
- La saisie groupée enregistre une opération par contenant, reliées par `op.groupe` (tout ou rien, journal regroupé, fiche multi-lignes,
  dépassements simulés) : c'est le bon support pour étendre les saisies à plusieurs contenants (OP26 à OP32).
- Volumes contrôlés à la saisie, doses et SO₂ par cuve, « ⤒ Remplir la cuve », réunion en un seul lot au versement, lot réparti dans
  plusieurs contenants : déjà en place, à réutiliser tels quels pour les mouvements multiples.
- Filtre et alerte non bloquante par couleur : le modèle à reprendre pour les phases (OP54).

## 4. Lots proposés

| Lot | Contenu | Constats | Effet sur la base |
|---|---|---|---|
| **1 — Noms, classement, doublons** | Renommages (seulement les libellés encore d'origine, tracés, comme en 0.47) ; « Écoulage » et « Pressurage des marcs » du catalogue ouvrent le formulaire propre ; acidification et désacidification séparées ; groupes « Entrées & stock » et « Contrôles & mesures » ; aides corrigées ; phases des opérations (filtre et alerte non bloquante). | OP08, OP14 à OP24, OP54 | champs ajoutés au catalogue |
| **2 — Formulaires d'origine par opération** | Pour chaque opération : champs du comportement masqués quand ils sont sans objet, champs propres d'origine (durée avec unité, du … au …, méthode, mesures), familles d'intrants proposées ; tout reste réglable par « ⚙ Personnaliser ce formulaire » ; un formulaire déjà personnalisé n'est jamais touché. Nouveaux types de champs. | OP01 à OP07, OP09 à OP13, OP52, OP53, OP55 | valeurs dans `op.champs` (déjà lu par toutes les versions) |
| **3 — Plusieurs contenants dans tout formulaire** | « ＋ Autre contenant » dans toute opération sur une cuve (intrants, suivi, froid, filtration, jaugeage, sortie), depuis « ＋ Opération », le menu d'une cuve ou la sélection ; ajout par lot, par zone, par stade ; plusieurs produits ; champs personnalisés et pertes par ligne ; inventaire. | OP27 à OP29, OP31, OP32 | une opération par contenant, reliées (`op.groupe`, existant) |
| **4 — Mouvements multiples** | Une source → plusieurs destinations (entonnage, relogement, ouillage avec « remplir chaque fût »), plusieurs sources → une destination (même lot : sans nouveau code), en série ; filtration, centrifugation, froid avec destination facultative ; assemblage vers plusieurs cuves ; lies et bourbes récupérables dans un contenant. | OP25, OP26, OP30, OP33 | opérations reliées ; lot de lies = nouveau champ des pertes |
| **5 — Opérations manquantes en cuverie** | Les familles OP35 à OP40 et OP44, masquées par défaut et affichées par le Vignoble, chacune avec son formulaire d'origine (lot 2). | OP35 à OP40, OP44 | nouvelles variantes de comportements existants ; « volume retiré » à ajouter |
| **6 — Bouteilles** | Étapes de cave avec quantité (remuage partiel exact), remuage et dégorgement détaillés, contrôle de prise de mousse, prélèvement et vente sur lattes, remise en cuve, transvasage, emplacements, saisie sur plusieurs lots, conditionnements de mise. | OP12, OP13, OP34, OP41 à OP47, OP49, OP50 | nouveaux champs du rejeu des bouteilles (versions antérieures : opérations ignorées et gardées, comme la casse) |
| **7 — Personnalisation étendue** | Créer une opération sur tous les comportements ; « ⚙ Personnaliser » sur les formulaires propres ; champs conditionnels ; enchaînements proposés ; modèles d'opérations à exporter et importer ; **impression des plans** de vinification, de nettoyage et de maintenance personnalisable (format, nombre de feuilles, couleurs — demande du 11/12/2026, voir § 6). | OP48, OP51, OP53, OP56, OP57 | réglages, rien dans les opérations |

Ordre conseillé : **1 → 2 → 3 → 4** (exactitude d'abord, puis la saisie sur plusieurs contenants qui s'appuie sur les formulaires
d'origine), puis 6, 5 et 7. Chaque lot = une version, sa fixture, ses tests, ses traductions.

## 5. Décisions de l'exploitation (10/12/2026)

| Sujet | Décision |
|---|---|
| Ordre des lots | **1 → 2 → 3 → 4**, puis 6, 5 et 7 |
| Lot 2 — formulaires d'origine | **Livrés d'office** : chaque opération reçoit ses champs d'origine et masque ceux sans objet ; tout reste réglable ; un formulaire déjà personnalisé n'est jamais touché |
| Lots 3 et 4 — plusieurs contenants | **Un seul formulaire** : « ＋ Autre contenant » dans toute opération, où qu'on l'ouvre ; la saisie groupée y est fondue |
| Lot 4 — filtration, centrifugation, froid | **Destination facultative** dans le même formulaire |
| Lot 4 — lies et bourbes | **Récupérables en option** dans un contenant (cuve à lies), sinon une perte comme aujourd'hui |
| Lot 6 — bouteilles | **Quantités partielles et emplacements** de cave |
| Lot 5 — opérations à ajouter | **Les quatre familles** : avant fermentation ; corrections et stabilisation ; concentration et désalcoolisation ; élevage et stock |
| Lot 1 — noms | Table ci-dessous (réponses de l'exploitation, ajustées pour la cohérence comme elle y invitait) |

### Noms retenus (lot 1)

Seuls les libellés encore d'origine changent ; un nom modifié par l'exploitation est gardé ; les identifiants ne changent jamais.

| Avant | Après | Remarque |
|---|---|---|
| Entrée de vin | **Réception de vin** | couvre aussi le retour d'un stockage externe et le stock de départ |
| Reprise de stock (externes) | *retirée des propositions* | même formulaire que « Réception de vin » ; l'historique garde son nom |
| Passage au froid | **Stabilisation tartrique par le froid** | |
| Stabilisation tartrique (CMC, KPA…) | **Stabilisation tartrique par additif (CMC, polyaspartate…)** | |
| Traitement par échangeurs de cations | **Stabilisation tartrique par échangeurs de cations** | l'exploitation proposait « Électrodialyse » : ce sont deux techniques distinctes et « Stabilisation tartrique par électrodialyse » existe déjà |
| FML terminée | *inchangé* | « Fin de FA constatée » inchangé aussi |
| Acidification / désacidification | **Acidification** + **Désacidification** | deux opérations |
| Dégustation / contrôle | **Dégustation** | |
| Contrôle d'élevage sous bois | **Suivi d'élevage en fût** | |
| Nutrition (activateur, azote) | **Nutrition des levures** | |
| Ajout d'intrants | **Ajout d'intrants ou d'auxiliaires technologiques** | l'exploitation : « Ajouts d'intrants / auxiliaire technologique » |
| Remontage | *inchangé* | aide corrigée (aussi homogénéisation des blancs) |
| Tirage (mixtion) | **Tirage** | |
| Préparation | **Préparation (levain, liqueur)** | |
| Vente de vin en vrac | **Expédition de vin en vrac** | l'exploitation : « Expédition de vin » ; « en vrac » gardé pour ne pas confondre avec l'expédition des bouteilles |
| Morceaux de bois de chêne | *retirée des propositions* | c'est un ajout d'auxiliaire ; l'historique garde son nom |
| Entrée de moûts | **Réception de moûts** | même mot que pour le vin (choix du 10/12/2026 d'après les logiciels du métier) |

Groupes du catalogue (lot 1) : « Vendange & moûts », « Vinification », **« Mouvements de vin »** (soutirage, transfert, mise en fût, ouillage), « Élevage & stabilisation », **« Contrôles & mesures »** (dégustation, jaugeage, changement de stade), **« Assemblages & réserve »** (avant : « Assemblage & stock »), « Tirage & bouteilles », **« Entrées & stock »** (réception de vin), « Sorties de cave ».

### Ce que font les logiciels du métier (relevé du 10/12/2026)

L'exploitation a demandé de s'inspirer, pour les noms et pour le rangement, d'ID Systèmes, d'Isacuve et de Lavilog. Relevé fait sur les pages publiques (le site de Lavilog et celui d'ID Systèmes renvoient désormais à un même éditeur ; les pages d'aide d'Isacuve sont des PDF non lus) :

- rangement par **flux** : « entrée / sortie de chai » (réception des citernes, enlèvements) à part des « opérations de cuverie » (mouvements de vin, assemblages) et de la planification (ordres de travaux) ;
- les mouvements (transferts, soutirages) forment un ensemble à part des traitements ; les mots « réception », « mouvement de vin », « transferts », « élevages », « mises en bouteilles » reviennent partout ;
- les registres distinguent l'acidification de la désacidification, et l'enrichissement.

Trois décisions en sont sorties (questions posées à l'exploitation) : un groupe **« Mouvements de vin »** ; **deux groupes** pour les entrées et les sorties (« Entrées & stock », « Sorties de cave ») ; **« Réception de moûts »** à côté de « Réception de vin ». Lavilog n'a pas pu être lu.

## 6. Suivi

| Lot | Version | État |
|---|---|---|
| 1 — Noms, classement, doublons, phases | 0.95.0-alpha.2 | **fait** (voir ci-dessous) |
| 2 — Formulaires d'origine par opération | 0.96.0-alpha.1 | **fait** (voir ci-dessous) |
| 3 — Plusieurs contenants dans tout formulaire | 0.99.0-alpha.1 | **fait** (voir ci-dessous) |
| 4 — Mouvements multiples | 0.102.0-alpha.1 | **fait** (voir ci-dessous) |
| 6 — Bouteilles | 0.103.0-alpha.1 (première partie), 0.104.0-alpha.1 (seconde partie) | **fait** (voir ci-dessous) |
| 5 — Opérations manquantes | 0.113.0-alpha.1 | **fait** (27 opérations ; voir CLAUDE.md) |
| 7 — Personnalisation étendue (dont l'impression des plans, demande du 11/12/2026) | 0.101.0-alpha.1 (impression des plans), 0.114.0-alpha.1 (équipements par opération, quinze comportements), 0.115.0-alpha.1 (formulaires propres), 0.116.0-alpha.1 (champs conditionnels), 0.117.0-alpha.1 (enchaînements), 0.118.0-alpha.1 (export / import) | impression des plans, équipements proposés selon l'opération (demande du 14/12/2026), création sur quinze comportements (OP51) et formulaires propres personnalisables (OP48 : mise, mutage, encuvage, écoulage, cuve close, levain) , champs conditionnels (OP53), enchaînements (OP57), export / import (OP56) : faits — **lot terminé** |
| Module Dégustation (demande du 10/12/2026, hors audit) | 0.97.0-alpha.1 | **fait** (voir ci-dessous) |
| Assemblages fictifs et essais de dosage (demande du 11/12/2026, hors audit) | 0.98.0-alpha.1 | **fait** (voir ci-dessous) |
| Dégustation et assemblages : accès par utilisateur, module plus personnalisable et plus graphique, choix d'assemblage, travail par cuve, analyses par essai (demande du 11/12/2026, hors audit) | | à faire, à la fin de la liste (décisions du 11/12/2026 ci-dessous) |

### Lot 1 — 0.95.0-alpha.2 (fait)

Constats traités : OP noms et classement (§ 2.2), doublons et chemins doubles (§ 2.3), filtre par phase.

- **Noms et groupes** : table du § 5 ; seuls les libellés, aides, groupes et motifs **encore d'origine** changent (43 valeurs, trace `settings.termes095`), une valeur réglée par l'exploitation est gardée, les identifiants ne changent pas.
- **Acidification et désacidification** : deux opérations ; une opération d'avant « Acidification / désacidification » est lue « Acidification » ; alerte **non bloquante** quand un lot reçoit deux pratiques qui s'excluent (acidification et désacidification, acidification et enrichissement — règlement (UE) n° 1308/2013, annexe VIII, **à vérifier**).
- **Réception de vin** : un seul formulaire avec l'**origine du vin** (achat, retour d'un stockage extérieur, stock de départ) ; le partenaire n'est obligatoire que pour un achat ; « Reprise de stock (externes) » n'est plus proposée (l'historique garde son nom, complété de l'origine) ; en Cave : « Réception de bouteilles sur lattes ».
- **Écoulage et pressurage des marcs** choisis dans le catalogue ouvrent le formulaire propre de la vinification en rouge quand une vendange est en cuve ; sinon le transfert s'ouvre et le dit.
- **Phases du vin** : chaque opération porte les phases où elle a un sens (moût, fermentation, vin, bouteilles ; vide = toutes), réglables dans le catalogue ; pastilles « Phase du vin » dans le choix des opérations ; menu d'une cuve et fiche d'un lot filtrés sur la phase du lot, « Opérations des autres phases (n)… » montre le reste ; alerte non bloquante dans le formulaire, jamais un refus.
- **« Morceaux de bois de chêne »** : plus proposée (c'est un ajout d'auxiliaire).

Choix par défaut retenus : échangeurs de cations gardés distincts de l'électrodialyse ; « Expédition de vin **en vrac** » ; « Assemblage & stock » renommé « Assemblages & réserve » ; phases d'origine de chaque opération (réglables) ; stock de départ et retour enregistrés comme avant (reprise sans sous-type : lus par toutes les versions) ; DRM inchangée.

Laissé pour les lots suivants : formulaires d'origine par opération (lot 2), plusieurs contenants dans tout formulaire (lot 3).

### Décisions du lot 2 (10/12/2026)

- Niveau de détail : **complet** (tous les relevés de l'audit, les moins courants repliés).
- Durées : **les deux** — une durée avec son unité (minutes, heures ou jours selon l'opération) partout, et les dates de début et de fin, repliées, pour les opérations longues.
- Collage : la date de soutirage prévue **propose de planifier** le soutirage (case cochée d'office, décochable ; jamais sans accord).
- Dégustation : l'opération reste simple dans ce lot ; un **module Dégustation** complet est demandé (voir plus bas).

### Lot 2 — 0.96.0-alpha.1 (fait)

Constats traités : OP01–OP14 (§ 2.1).

- **Un formulaire d'origine par opération** (48 opérations, 145 champs) : il est dans le code, jamais dans la base, et s'affiche tant que l'opération n'a pas été personnalisée. **Un formulaire déjà personnalisé n'est pas touché.**
- **Relevés propres à la pratique** : remontage (durée, volume remonté, aération), pigeage (durée, mode, passages), délestage (durée, volume, égouttage), macérations (durée, début, fin), éraflage (éraflage, vendange entière gardée, foulage), bâtonnage (durée, mode), élevage en fût (niveau, ouillage à prévoir, SO₂ libre), élevage sous voile (état du voile, creux, éthanal), micro-oxygénation (dose, durée, oxygène dissous), inertage (gaz, mode, durée, oxygène dissous avant et après), collage (durée de contact, soutirage prévu, essai, incorporation), stabilisations tartriques (méthode, test, crème de tartre, taux de désionisation, conductivité, part traitée, pH), stabilisation protéique (test, durée de contact, soutirage prévu), filtration (seuil, turbidités, test d'intégrité, indice de colmatage, pression), centrifugation (débit, turbidités), débourbages et flottation (durée, température, turbidité, gaz), levurage, nutrition, ensemencement malolactique, sulfitage, acidification et désacidification (acidité et pH avant et après), fins de FA et de FML, arrêt de fermentation, réchauffage, thermovinification et flash-détente (durée en minutes ou heures), jaugeage (méthode, température), remuage (méthode, programme, durée du cycle), dégorgement (méthode, bouteilles écartées, jetting, pression), expédition en vrac (document, transporteur, immatriculation, TAV, n° d'accise, scellés), prestations viniques (nature, TAV, alcool pur calculé), échantillons (objet, nombre), perte (cause, déclaration).
- **Champs sans objet masqués ou repliés** : densité d'une dégustation, d'un bâtonnage, d'un élevage ; « Préparations ajoutées » d'un collage, d'un sulfitage ; « Méthode de filtration » d'une centrifugation ou d'une électrodialyse ; durée en jours d'une thermovinification.
- **Durée avec son unité** : nouveau type de champ (nombre + unité choisie parmi celles de l'opération), aussi pour les champs de l'exploitation.
- **« Plus de relevés (n) »** : bloc replié des relevés moins courants, ouvert dès que l'un d'eux est rempli.
- **Planifier depuis une date** : après un collage ou une stabilisation protéique, « Planifier « Soutirage » à cette date » ajoute le soutirage à « À réaliser » quand l'opération est validée ; une date antérieure à l'opération est refusée sous le champ. Aussi réglable sur les dates de l'exploitation.
- **Éditeur** (Paramètres › Opérations › Formulaire) : champs marqués « d'origine », « Rétablir l'origine » revient au formulaire de l'opération, « ＋ Champs d'origine (n) » ajoute ceux qui manquent à un formulaire personnalisé ; un formulaire enregistré identique à l'origine ne crée aucune entrée.

Choix par défaut retenus : aucun champ d'origine n'est obligatoire ; les valeurs des listes sont gardées en français dans la base (les libellés et les choix sont traduits à l'écran, le résumé du journal reste tel que saisi) ; la stabilisation par le froid, la macération préfermentaire, la macération finale à chaud, l'arrêt de fermentation et le réchauffage gardent la durée **en jours** du comportement (lue par les fiches et le journal), avec début et fin repliés ; les opérations à formulaire propre (mutage, cuve close, enrichissement, réceptions, pressurage, assemblage, tirage, préparations) ne reçoivent pas de champs d'origine ; les aides du catalogue ne changent pas.

Laissé pour la suite : saisie groupée (les champs d'origine n'y sont pas encore — lot 3), colonnes des fiches d'enregistrement à aligner sur ces champs, résumé du journal traduit, module Dégustation.

### Assemblages fictifs et essais de dosage — 0.98.0-alpha.1 (fait)

Demande de l'exploitation (11/12/2026, hors audit) : « pour les essais d'assemblage, intégrer les dosages en différents lots de vin
(fictifs) ». Réponses aux questions : parts saisies en pourcentages **ou** en mL d'éprouvette ; montrer la composition calculée, les
analyses estimées, le volume et le nombre de bouteilles réalisables ; les volumes d'un assemblage fictif ne peuvent pas être repris par
un autre, sauf à modifier le premier ; pour l'essai retenu, un plan des mouvements par script (citerne entre sites, transferts, ordre qui
respecte qualités et revendications) ; essais de dosage : dose en g/L.

Fait : Dégustation › « Assemblages fictifs » (recette, calculs en direct, volumes réservés dès qu'un volume à assembler est saisi, plan
des mouvements à imprimer ou à ajouter aux opérations à réaliser, variante, essai écarté ou réalisé) ; dégustation des essais avec leur
recette figée ; dose en g/L, mention et liqueur par bouteille des essais de dosage ; fiche du lot : volume réservé.

Choix par défaut : la réservation ne bloque que les autres assemblages fictifs (jamais une opération réelle) ; plan calculé sans IA ;
ordre = revendication la plus exigeante, puis meilleure fraction, puis du plus clair au plus coloré ; cuves du site d'assemblage
d'abord, puis les plus petites ; citerne = la plus grande citerne vide, sinon 250 hL supposés et signalés ; les mouvements deviennent
des transferts « à réaliser » sans date ; analyses estimées par moyenne pondérée (indicatives).

Laissé pour la suite : avertissement dans une opération réelle qui prend un volume réservé, assemblage fictif d'assemblages fictifs,
pertes prévues, essais de dosage reliés à la liqueur d'expédition du dégorgement.

### Module Dégustation — 0.97.0-alpha.1 (fait)

Demande de l'exploitation (10/12/2026, hors audit) : un module de dégustation complet — dégustation à chaque étape, options désactivables,
formulaire simple et complet, analyse statistique des essais (triangulaire…) — en s'inspirant des outils d'analyse sensorielle.

Décisions : espace « **Analyses & dégustation** » ; les autres modules de « Qualité & stocks » deviennent « **Intrants** seul » et l'espace
« **Hygiène & matériel** » ; notation **sur 20** comme la fiche de l'exploitation (œil 3, nez 6, bouche 8, harmonie 3) ; « BF » = bouteille
finie ; statistiques dès la première version (tests discriminatifs, classement et préférence, profil du panel, descripteurs cochés) ;
séance à plusieurs : **les deux** (un appareil et des fiches papier à codes, puis chacun sur son appareil).

Livré :

- **dix étapes** : moûts à la réception, fermentation, vins clairs, essais d'assemblage, élevage, vins sur lattes, essais de dosage,
  bouteilles finies, achats, autre ; les vins se choisissent dans la cave (cuves, lots sur lattes, lots finis) ou se saisissent librement
  (achat, essai préparé) ;
- **fiche** : une note et un mot suffisent ; la fiche complète décrit l'œil, le nez et la bouche par des échelles à un geste, les arômes
  (19 familles) et les altérations (11 familles, avec leur cause probable) à cocher, la note sur 20 par partie, le commentaire et l'avis
  (à retenir, à revoir, à écarter) ; modèles « rapide », « complète », « effervescent », « moût » ;
- **séance** : plusieurs vins, plusieurs dégustateurs, à l'aveugle (codes à trois chiffres tirés au sort, noms révélés à la clôture),
  fiches à remplir imprimées, saisie par chacun sur son appareil (fiches réunies par la synchronisation), clôture avec conclusion ;
- **essais comparatifs** : triangulaire, duo-trio, par paires, 3-AFC, tétrade, 2 sur 5, A – non A, préférence par paires — plan de
  présentation équilibré tiré au sort, feuilles de réponse, conclusion chiffrée (seuil des normes, probabilité du hasard, part de
  dégustateurs qui perçoivent la différence, écart sensoriel d′, similitude, effectif conseillé) ;
- **classements** : rangs par dégustateur, test de Friedman et plus petite différence significative, test de Page sur un ordre attendu ;
- **résultats d'une séance** : note moyenne et écart-type par vin, profil comparé (radar, quatre vins au plus, avec son tableau),
  descripteurs cités, analyse de variance (vins, dégustateurs), accord de chaque dégustateur avec le groupe, Q de Cochran ;
- **calculateur** pour un essai fait ailleurs et pour l'effectif à réunir ;
- **réglages** : étapes, critères, familles d'arômes et d'altérations désactivables ; notation ; risque d'erreur ; à l'aveugle d'office ;
- **au fil du travail** : « Déguster » depuis la fiche d'un lot et le menu d'une cuve, dégustations rappelées sur la fiche du lot,
  registre « Dégustations », opération « Dégustation » du catalogue qui ouvre le module.

Choix par défaut (non demandés) : identifiants d'espaces `labo` et `entretien` (l'ancien « Qualité & stocks » reste lu pour un onglet
d'ouverture réglé avant) ; droits du module = ceux des Analyses pour un profil d'avant ; aucune pastille sur l'onglet ; valeurs des
descripteurs gardées en français dans la base ; aucune IA dans ce module.

Laissé pour la suite : note de préférence et « juste comme il faut » dans une séance (le calcul existe dans le moteur), descripteurs
ajoutés par l'exploitation (réglage prêt dans la base, pas encore à l'écran), courbes d'un vin au fil de ses dégustations, export des
résultats vers un tableur autre que le registre.

Sources lues (hors dépôt, jamais copiées) : la fiche de dégustation de l'exploitation et le document de l'OIV sur l'analyse sensorielle.

### Lot 3 — la même opération dans plusieurs contenants, inventaire de cave — 0.99.0-alpha.1 (fait)

Décisions de l'exploitation (11/12/2026) : quantités d'intrants des autres contenants « au choix à la saisie » (même dose par défaut, ou même
quantité, par produit) ; valeurs par contenant « tout modifiable » ; ajout rapide « même lot » ; inventaire « seulement les écarts ».

- **Un seul formulaire** (OP27, OP28) : dans un ajout d'intrants, un relevé, un traitement par le froid, une filtration, un jaugeage ou une
  sortie, la section « Autres contenants » répète l'opération dans d'autres contenants — depuis « ＋ Opération », le menu d'une cuve, la fiche
  d'un contenant ou la sélection multiple de la Cuverie. « ＋ Tous les contenants de ce lot » ajoute ceux d'un lot réparti.
- **Valeurs de chaque contenant** (OP29) : plusieurs produits ; quantités à la même dose (au prorata du volume) ou à la même quantité, modifiables
  ligne par ligne ; relevés par contenant (densité, température, volume jaugé ou sorti, pertes, nombres du formulaire) ; « ✎ Détail » ouvre le
  formulaire complet du contenant (valeurs propres, « ↺ » pour les rendre au premier) ; les champs personnalisés et d'origine s'appliquent à chaque
  contenant (un champ obligatoire ne bloque plus : il se remplit une fois, ou par contenant).
- **Saisie groupée fondue dedans** : la sélection, « Corriger le groupe » et « Valider le groupe… » ouvrent ce formulaire ; « 📋 Planifier » crée
  une opération à réaliser par contenant ; le changement de stade garde son tableau par lot.
- **Enregistrement** : une opération par contenant, tout ou rien, reliées par `op.groupe` ; dépassements simulés sur toute la saisie (un motif) ;
  refus affiché sous la ligne du contenant concerné.
- **Inventaire de cave** (OP31) : « 📋 Inventaire » (site affiché) ou « Inventaire de ces contenants » (sélection) — volume attendu → volume
  mesuré ; seuls les contenants en écart (au-delà de 0,5 L) reçoivent un jaugeage, réunis « Inventaire de cave » ; feuille d'inventaire à imprimer.
- **Sorties** (OP32) : un enlèvement pris dans plusieurs cuves se saisit en une fois (document, transporteur et destinataire communs, volume
  par cuve).

Choix par défaut : mesures jamais reprises du premier contenant (densité, température d'un relevé, volume jaugé, pertes) ; température d'un
traitement par le froid, méthode, durée, matériel, notes et opérateurs communs ; volume sorti repris du premier (modifiable) ; documents joints à
l'opération du premier contenant ; préparations (levain, pied de cuve) au prorata du volume ; contenant de plusieurs lots : une ligne par lot ;
inventaire : écart porté par le lot principal du contenant.

Laissé pour la suite : ajout par zone, par stade ou par type ; documents par contenant ; inventaire des bouteilles ; mouvements multiples (lot 4).

### Lot 4 — mouvements multiples, destination facultative, lies récupérables — 0.102.0-alpha.1 (fait)

Décisions de l'exploitation (10 et 12/12/2026) : filtration, centrifugation et froid avec destination facultative ; lies et bourbes récupérables
en option ; volumes proposés vers plusieurs contenants « remplir chaque contenant » ; plusieurs contenants de lots différents vidés vers un seul
« réunir comme un versement » ; lies récupérées « un lot par cuve à lies ».

- **Plusieurs mouvements en une saisie** (OP25, OP30) : dans un transfert, un soutirage ou un débourbage (mise en fût, ouillage, relogement),
  la section « Autres mouvements » ajoute « ＋ Autre destination » (même source), « ＋ Autre source » (même destination), « ＋ Autre mouvement »
  (série), « ＋ Plusieurs destinations… » et « ＋ Plusieurs sources… » (contenants cochés). Volume et pertes par ligne ; « ⤒ Remplir chaque
  contenant » remplit chaque destination tant que la source le permet ; la pastille de la source dit ce qui lui reste. Aussi depuis la sélection
  multiple de la Cuverie : « Transfert vers ces contenants » et « Soutirage de ces contenants vers une cuve ».
- **Enregistrement** : une opération par mouvement, tout ou rien, reliées par `op.groupe` (action `mouv:<opération>`) ; une ligne au journal,
  « Corriger le groupe » rouvre le formulaire ; plusieurs contenants vidés vers une cuve occupée : une seule réunion au versement, portée par le
  dernier mouvement (pas de lot de passage).
- **Filtration, centrifugation, traitement par le froid avec destination** (OP26) : « Destination » facultative — le vin traité part dans une
  autre cuve (tout, ou un volume) par un transfert enregistré avec l'opération.
- **Assemblage réparti** : « ＋ Répartir dans une autre cuve » — le lot d'assemblage est créé dans la cuve d'assemblage, puis réparti par un
  transfert par autre cuve ; la capacité de la cuve d'assemblage est jugée après la répartition.
- **Lies et bourbes récupérées** (OP33) : chaque perte d'un mouvement, d'une filtration ou d'un assemblage a son devenir — « Perte : quitte la
  cave » (comme avant) ou « Récupérer dans <contenant> ». Le volume entre alors dans un lot de lies (type « Lies et bourbes », code `LIaa-nn`),
  un seul lot par cuve à lies ; il garde la lignée et la composition des lots d'origine, se filtre, se transfère ou sort comme un autre lot ;
  ni perte ni entrée dans le bilan matière et la DRM.
- **Opérations liées** : le transfert d'une destination ou d'une répartition et la réception des lies sont créés, corrigés et supprimés avec
  l'opération qui les demande (pastille « ↳ liée », consultation seulement, lien vers l'opération d'origine).

Choix par défaut : destination facultative non réglable dans l'éditeur de formulaire ; lot de lies codé `LIaa-nn` (pas de règle de codification
propre) ; intrants des autres mouvements à la même dose que le premier ; lies admises dans la cuve soutirée (sous le vin du même lot qui n'en
est pas encore sorti), refusées dans une cuve qui contient un autre vin ; revendication du lot de lies = la plus basse de ses lots d'origine ;
un lot de lies n'est jamais réuni en lot de cuve ; une version antérieure voit des transferts et des réceptions ordinaires (mêmes volumes).

Vocabulaire (demande du 12/12/2026) : « portion », mot interne, n'apparaît plus à l'écran ni dans les messages — « Cuve source », « Cuve
concernée », « Stock de la cuve »… (six langues).

Laissé pour la suite : destination de plusieurs cuves pour une filtration ; lies récupérées au débourbage du carnet de pressoir et au
dégorgement ; règle de codification des lots de lies ; envoi des lies en distillerie en un geste (prestations viniques) ; date et heure propres
à chaque mouvement.

### Lot 6 — bouteilles, première partie — 0.103.0-alpha.1 (fait)

Décisions de l'exploitation (12/12/2026) : emplacements en **arborescence** (cave › galerie › travée › pile) ; dégorgement d'un lot en partie
remué : **« sur pointes seulement »** ; vin remis en cuve : **« nouveau lot »** ; livraison en **deux versions** (0.103 puis 0.104) ; les
bouteilles vidées et remises en cuve s'appellent une **remise en cercle**, à déclarer (document à créer d'après ce qui est légalement à
transmettre, **pas seulement en Champagne**) ; document **expérimental** comme la DRM et les déclarations de tirage.

- **Bouteilles suivies par quantité** (OP41, OP42) : une étape de cave (remuage, mise sur lattes, mise sur pointes, poignettage, contrôle de
  prise de mousse, déplacement) porte sur un nombre de bouteilles — tout le lot si le nombre est vide. Le lot garde le stade de ses bouteilles
  les moins avancées ; la Cave montre les bouteilles par état et par emplacement.
- **Emplacements de cave** (OP44) : Cave › Emplacements — cave, galerie, travée, pile, caisse-palette, gyropalette, pupitre, palette, en
  arborescence (six niveaux au plus), capacité facultative (dépassement signalé, jamais refusé), série numérotée en un geste ; emplacement
  indiqué au tirage, à la réception de bouteilles, à chaque étape de cave ; jamais obligatoire.
- **Dégorgement** (OP43) : seules les bouteilles sur pointes se dégorgent ; le formulaire propose leur nombre et dit combien ne sont pas
  remuées ; refus sous le champ au-delà.
- **Plusieurs lots en une saisie** (OP34) : « ＋ Autre lot » dans une étape de cave, une casse, un prélèvement ou une vente sur lattes — une
  opération par lot, toutes ensemble (`op.groupe`, action `bt:<opération>`).
- **Sorties sur lattes** (OP45) : « Prélèvement de bouteilles » et « Vente ou cession sur lattes » (destinataire, document d'accompagnement)
  à côté de la casse ; nature gardée dans les registres et la DRM.
- **Remise en cercle** (OP46) : bouteilles sur lattes, sur pointes ou dégorgées (non habillées) vidées, vin remis en cuve dans un nouveau lot
  relié à ses lots d'origine (lignée, composition, intrants) ; versé dans une cuve occupée, il suit la réunion au versement ; ni sortie ni
  entrée de la cave au bilan matière et dans la DRM, seul le vin perdu à la vidange est une perte.
- **Déclaration préalable de remise en cercle** (document expérimental) : règle lue dans le cahier des charges de chaque appellation —
  48 heures avant, à l'organisme de contrôle agréé (Champagne, Crémant d'Alsace, Clairette de Die, Crémant de Die, Crémant de Limoux, Limoux,
  Vouvray, Vin de Savoie ; IGP Lorraine : aussi à l'organisme de défense et de gestion) ; « selon le plan de contrôle » (Montlouis-sur-Loire,
  Saint-Péray) ; aucune règle trouvée dans les cahiers des autres appellations à vins mousseux lus le 12/12/2026 (le plan de contrôle peut en
  disposer autrement). Rubriques du formulaire de l'AIDAC (Champagne) : déclarant, siège, téléphone, n° EVV, n° CIVC, date de l'opération,
  volume prévisionnel obtenu, une ligne par qualité (nature, qualité, année de tirage, millésime, volume unitaire, cols), lieu, date,
  signature ; à transmettre à l'organisme de contrôle et à la recette des douanes, copie gardée. Numérotée, déposée (figée), rouverte avec un
  motif. La période minimale d'élevage repart de la date du nouveau tirage (rappelé).

Choix par défaut : règle du dégorgement active seulement si l'opération « Remuage » est proposée et le module Cave affiché ; stades
dégorgeables = « sur pointes » et les suivants ; emplacement cité par une opération : masqué plutôt que supprimé ; remise en cercle d'un lot
dégorgé limitée aux bouteilles non habillées ; nouveau lot codé `RCaa-nn`, stade « vin clarifié », revendication la plus basse des lots
d'origine ; volume obtenu jamais supérieur au contenu des bouteilles ; sorties sur lattes rangées sous le comportement « casse » ; classement
DRM (prélèvement → dégustation, vente → sorties définitives, remise en cercle → transfert entre produits et perte de vidange) **à vérifier** ;
droits d'une étape de cave inchangés (module Opérations).

Laissé pour la seconde partie (0.104) : dégorgement détaillé (bouteilles écartées, liqueur par bouteille), transvasage avec sa déclaration et
son registre (Champagne), « valider et saisir le lot suivant » au dégorgement et à la mise, conditionnements de mise, inventaire des
bouteilles ; plus tard : répartition des bouteilles sur la fiche du lot, plan de cave dessiné, règle de codification des lots remis en cercle.

### Lot 6 — bouteilles, seconde partie — 0.104.0-alpha.1 (fait)

Décisions de l'exploitation (12/12/2026) : bouteilles écartées au dégorgement : **un nombre par motif** ; transvasage : **opération,
déclaration et registre** ; inventaire des bouteilles : **par lot et par emplacement, seulement les écarts** ; conditionnements de mise :
**bag-in-box, fûts et kegs, avec la possibilité de personnaliser**.

- **Bouteilles écartées** (OP12) : au dégorgement, « ＋ Motif » compte les bouteilles écartées motif par motif (couleuse, manque de pression,
  dépôt resté, défaut du col ou de la bague, cassée au dégorgement, autre motif à préciser). Elles sortent du stock sur pointes avec les
  bouteilles dégorgées, sans entrer dans le lot fini ; le formulaire dit leur part.
- **Liqueur par bouteille** (OP12) : avec le titre de la liqueur d'expédition, le dosage donne le volume de liqueur par bouteille et le
  volume total à préparer, et l'inverse ; « ⤒ Reporter le volume » l'écrit dans la liqueur utilisée.
- **« ✓ Valider et lot suivant »** (OP34, OP49) : au dégorgement, au transvasage et à la mise en bouteille, le formulaire se rouvre pour le lot
  suivant avec les réglages gardés (date, opérateurs, liqueur, dosage, matières sèches ; chantier, bouchage, filtration, gaz et formats).
- **Transvasage** (lot 6) : opération du Dégorgement — bouteilles vidées, flacons remplis (format et nombre), température de remplissage,
  contre-pression, gaz ; le lot fini reçoit les flacons remplis. Formats permis relevés dans quinze cahiers des charges (Champagne : moins de
  75 cL ou plus de 150 cL ; la plupart des autres : 37,5 cL au plus ou plus de 150 cL) : un format ou une température hors du cahier est
  signalé, jamais refusé. Registre de transvasement (rubriques du cahier de l'AOC Champagne), imprimable.
- **Déclaration de transvasement** (document expérimental) : en Champagne, à l'organisme de défense et de gestion au plus tard 48 heures
  après la fin de l'opération (volume avant et après, type de flacons, revendications particulières) ; préparée d'après les transvasages
  réalisés, numérotée, déposée (figée), rouverte avec un motif ; rappel des transvasages sans déclaration. Aucune déclaration ni registre
  trouvés dans les autres cahiers lus le 12/12/2026 (le plan de contrôle peut en disposer autrement).
- **Inventaire des bouteilles** (OP44) : Cave › Bouteilles › « 📋 Inventaire » — un tas par ligne (lot, format, état, emplacement) avec le
  nombre attendu ; seuls les écarts sont enregistrés, réunis en une saisie : des bouteilles qui manquent à un emplacement et se retrouvent à
  un autre deviennent un déplacement, le reste un manquant ou un excédent. Feuille d'inventaire imprimable.
- **Conditionnements de la mise** (OP43) : bag-in-box de 3, 5 et 10 L, fûts ou kegs de 20 et 30 L à côté des bouteilles ; Mise en bouteille ›
  ⚙ Réglages masque ceux qui ne servent pas et ajoute ceux de l'exploitation (nom, contenance, genre).
- **Bilan des bouteilles** (Registres) : casse, bouteilles écartées, prélèvements, ventes sur lattes, remises en cercle et écarts
  d'inventaire comptés (avant : un écart).

Choix par défaut : « autre motif » exige sa précision et peut revenir plusieurs fois ; les écartées sortent parmi les bouteilles sur pointes
(même règle que le dégorgement) ; la liqueur par bouteille est une aide et une trace, la liqueur utilisée reste saisie à part ; transvasage
rangé sous le comportement « dégorgement » (une version antérieure y voit un dégorgement) ; volume des flacons remplis jamais supérieur au
volume vidé et à la liqueur ; excédent d'inventaire ajouté au tas compté ; contenance d'un conditionnement figée dès qu'il a servi ;
classement DRM (bouteilles écartées et manquants → autres sorties, excédents → autres entrées, écart de volume d'un transvasage comme celui
d'un dégorgement) **à vérifier**.

Laissé pour la suite : transvasage vers un lot fini existant ; liqueur différente par format d'arrivée ; inventaire des bouteilles dégorgées
(lots finis, habillages) ; conditionnements dans les fournitures (poches, robinets, fûts consignés) ; répartition des bouteilles sur la fiche
du lot ; plan de cave dessiné.

### Dégustation et assemblages — demande du 11/12/2026 (à faire)

Demande de l'exploitation : faire de la Dégustation un vrai logiciel de dégustation professionnel — accès gérés par les accès utilisateurs,
module plus personnalisable et plus graphique (couleurs du document d'exemple de l'exploitation, hors dépôt) ; assemblages : accès par
utilisateur, dégustations et choix d'assemblage, travail par cuve en plus du travail par lot, vraies analyses par essai (mode simplifié et mode
expert) ; recherche complète des solutions commerciales existantes d'abord, pour servir à la fois des novices et de grandes entreprises.
D'autres questions à poser avant de coder.

Décisions de l'exploitation (11/12/2026) :

- **ordre** : « à la fin de la liste » — impression des plans (lot 7), lots 4, 6, 5, puis cette refonte ;
- **accès** : « rôles par séance + droits du profil » — le profil dit qui peut créer une séance, voir les résultats, décider d'un assemblage ;
  chaque séance a un animateur et des dégustateurs invités nommément ; un dégustateur ne voit que sa fiche jusqu'à la clôture, puis les
  résultats si son profil le permet ;
- **analyses par essai** : « les deux » — analyses de laboratoire mesurées sur l'échantillon de l'essai, comparées aux valeurs estimées, et
  analyse des dégustations ; mode simplifié : quelques valeurs et un verdict en clair ; mode expert : bulletin complet, écarts estimé / mesuré,
  statistiques détaillées ;
- **choix d'assemblage** : « avis de chacun, décision d'un responsable » — chacun note, classe et donne son avis ; le classement du jury est
  montré ; la personne autorisée retient l'essai, décision tracée avec son motif.

Relevé des solutions du marché (pages publiques, 11/12/2026 ; rien n'est copié) :

| Famille | Ce qu'elles proposent | À retenir pour Œnotrack |
|---|---|---|
| Logiciels d'analyse sensorielle | Gestion du panel et des séances, tests discriminatifs et descriptifs, profils temporels (TDS, TCATA), descripteurs cochés ou notés (CATA, RATA), cartographie par regroupement (Napping), questionnaires types réutilisables, rapports automatiques, valeur d'origine gardée quand une donnée est corrigée | Modèles de fiche réutilisables, rapport de séance automatique, correction tracée ; méthodes avancées derrière le mode expert |
| Suivi de la performance du panel | Discrimination, répétabilité et accord de chaque dégustateur (ISO 11132), graphiques par dégustateur | Tableau de bord du jury en mode expert (l'accord avec le groupe existe déjà) |
| Applications de dégustation guidée | Parcours pas à pas, peu de choix à l'écran | Mode simplifié pour un utilisateur peu expérimenté |
| Logiciels de cave (essais d'assemblage) | Essai simulé sans toucher aux lots, échantillons de paillasse, statut d'approbation d'un essai, coût par version d'essai | Statut « retenu par le responsable » avec motif, travail par cuve, coût d'un essai (à décider) |

Les noms des produits consultés ne sont pas repris ici ; aucune fonction n'est promise avant les questions de conception.

### Impression des plans — demande du 11/12/2026 (lot 7 : fait en 0.101.0-alpha.1)

Demande de l'exploitation : « améliorer la personnalisation de l'impression du plan de vinification, du plan de nettoyage et du plan de
maintenance, notamment par la personnalisation du format, du nombre de feuilles, des couleurs, tout en restant ergonomique ».

État actuel : plan de nettoyage — modèle d'impression réglable (formes tableau, fiches, déclencheurs, étapes, logigramme, frise, PND ;
rubriques, regroupement, en-tête) ; plan de vinification — trois formes (graphique, tableau, colonnes) sans réglage gardé ; plan de
maintenance — impression simple. Aucun des trois ne règle le format du papier, le nombre de feuilles ni les couleurs.

Décisions du 11/12/2026 : formats A4 portrait et paysage, A3 et affiche en plusieurs A4 (pas d'A5) ; nombre de feuilles « les deux »
(« tenir sur n feuilles » par défaut, taille du texte réglable à la main) ; couleurs : jeux prêts (charte, noir et blanc, contrasté)
plus une couleur d'accent libre ; réglages gardés par plan dans la base, un même panneau pour les trois plans.

Décisions complémentaires du 11/12/2026 : **un réglage par type de plan** (plans de vinification, plan de nettoyage, plan de
maintenance) ; affiche **« recouvrement + repères »** (2, 4, 6 ou 9 feuilles A4, recouvrement de 10 mm, traits de coupe, repère
« ligne 1 · colonne 2 » sur chaque feuille) ; réglages enregistrés par **qui peut modifier le plan** (les autres ajustent pour une
impression, sans enregistrer).

Toutes les décisions sont prises : rien ne reste à décider avant de coder.

**Livré en 0.101.0-alpha.1** : un panneau « Mise en page » commun aux trois plans, au-dessus de l'aperçu — papier (A4, A3, affiche en
plusieurs A4), sens du papier (selon la forme, portrait, paysage), « tenir sur un nombre de feuilles » (boutons − et ＋) ou taille du
texte réglée à la main, jeu de couleurs (charte, noir et blanc, contrasté) et couleur d'accent. L'aperçu montre par des tirets où
commence chaque feuille ; pour une affiche, les feuilles et leur repère. Le PDF et l'impression directe donnent le nombre de feuilles
annoncé (la taille est vérifiée avec la police du PDF et avec celles de l'écran). Affiche : Œnotrack choisit la disposition des
feuilles qui donne le plus grand texte ; chaque feuille porte ses traits de coupe, les tirets du recouvrement et son repère. Le réglage
est gardé dans la base, un par type de plan ; il s'enregistre avec le droit de modifier le plan, les autres l'ajustent pour une
impression. Choix par défaut retenus : sans réglage, A4 dans le sens de la forme et à la taille normale ; texte petit signalé sous
70 %, jamais refusé ; marges de 10 mm ; le modèle d'impression du plan de nettoyage (rubriques, en-tête) reste à part. Laissé pour la
suite : mise en page des autres impressions, marges réglables, en-tête répété sur chaque feuille.
