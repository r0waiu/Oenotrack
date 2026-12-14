# Étude — fonte des liqueurs (chaptalisation, tirage, expédition)

13/12/2026, sur 0.108.0-alpha.1. Demande de l'exploitation : « faire de manière cohérente, exacte et utile les formulaires de fonte des liqueurs (chaptalisation, tirage, dégorgement) ». Elle complète la demande précédente : séparer la liqueur d'expédition et stocker les liqueurs en cuve. Les choix validés le 13/12/2026 sont les suivants :
- un formulaire propre pour la liqueur d'expédition ;
- une vraie occupation de la cuve ;
- une liqueur de chaptalisation préparée en Vinification et prise par l'enrichissement ;
- les liqueurs déjà enregistrées restent sans cuve.

**Aucun code n'est changé par cette étude.**

Méthode :
- relevé complet du code (moteur et interface) ;
- lecture des textes officiels en ligne, chacun marqué **vérifié** (texte lu) ou **à vérifier**.

Les tables de chaptalisation du Comité Champagne ne sont pas publiées en ligne. Les valeurs déjà dans le moteur (500 / 613,5 / 653 / 764 / 844 / 600 / 700 g/L) viennent du document fourni par l'exploitation, gardé hors du dépôt.

## 1. Ce qu'Œnotrack fait aujourd'hui

### 1.1 Une seule « préparation » pour tout

Toutes les liqueurs passent par une même opération `preparation` :
- types : levain, pied de cuve, liqueur de tirage, liqueur d'expédition ;
- données saisies : volume, code, revendication, vin prélevé dans une cuve et son volume, ingrédients (intrants) ;
- pour la liqueur de tirage seulement, une « fonte » (`fonte`).

Le rejeu garde, pour chaque préparation, le volume préparé et le restant, la composition (vin, liqueur, eau, autre), le lot du vin prélevé et le SO₂ apporté (`R.preps`, `R.concPrep`).

**Rien d'autre n'est gardé ni contrôlé** :
- aucune cuve ;
- aucun titre pour la liqueur d'expédition ;
- aucune masse de sucre lue par le moteur ;
- aucune masse volumique calculée.

### 1.2 Défauts relevés

| # | Défaut | Conséquence pour le chai |
|---|---|---|
| L1 | Le titre de la liqueur d'expédition n'est jamais gardé (`fonte` est retirée pour ce type, `51-opspec.jsx:319`) ; `degLiqueurTitre` ne trouve donc jamais rien | le titre se retape à chaque dégorgement, avec un risque d'erreur sur les mL par flacon |
| L2 | Les données de la fonte (sucre, vin, masse volumique, température) ne servent à rien (`liqueurFonteSpec`) ; le sucre se ressaisit dans les ingrédients ; le vin « de fonte » n'est pas comparé au vin prélevé ; le volume n'est pas comparé à vin + sucre × 0,6329 | double saisie, sans aucun contrôle de cohérence |
| L3 | Deux conventions de titre : g/L de saccharose (tirage, dégorgement) et « teneur » en glucose + fructose (tables de chaptalisation : 500 → 653) ; l'hydrolyse (0,94) n'est appliquée qu'à la chaptalisation | chiffres incomparables d'un écran à l'autre |
| L4 | La correction de la mixtion et le calcul de tirage prennent le titre du **profil**, jamais celui de la liqueur réellement utilisée ; la correction ignore la dilution | erreur dès que la liqueur n'est pas à 500 g/L |
| L5 | Masse volumique saisie en g/mL au tirage, en kg/m³ dans la mixtion | « 993 » au lieu de « 0,993 » donne une erreur d'un facteur 1 000 |
| L6 | Une liqueur versée dans une **mixtion** ne crée pas de flux d'ajout et sa revendication est ignorée (seul le tirage la contrôle) | écart au bilan matière ; déclassement oublié |
| L7 | Le volume d'une liqueur se prend au-delà de ce qui reste (simple avertissement au rejeu) ; on peut réduire le volume préparé sous ce qui a déjà servi | stock de liqueur négatif |
| L8 | L'enrichissement garde son calcul (`op.enrichissement`) sans pouvoir le modifier ; le titre y est perdu (`titreL` au lieu de `titre`) ; le registre écrit « Saccharose » pour une liqueur et donne le volume **initial** comme « volume final » | registre d'enrichissement faux |
| L9 | L'enrichissement accepte n'importe quelle préparation, liqueur d'expédition comprise | fausse traçabilité possible |
| L10 | Le SO₂ d'une liqueur ne vient que du vin prélevé et des produits sulfités ; une analyse de la liqueur (0.108 : préparations analysées) n'est pas reprise | SO₂ du lot fini sous-estimé ou surestimé |
| L11 | La déclaration préalable de tirage ne compte que le sucre de la liqueur de la mixtion (pas celui du levain) | volume de sucre déclaré trop bas |
| L12 | Aucune préparation n'occupe de cuve : ni le plan, ni la capacité, ni la Cuverie, ni l'inventaire ne la voient | stock de liqueur invisible au chai |

## 2. Ce que disent les textes

### 2.1 Liqueur de tirage

- **Composition** : saccharose, moût concentré (MC) ou moût concentré rectifié (MCR), **avec** moût, moût partiellement fermenté ou vin « aptes à donner le même vin mousseux » que la cuvée (vérifié : règlement (UE) 2019/934, annexe II, partie C, point 4). Les levures sont ajoutées à part. Les rebêches peuvent servir à faire une liqueur dans l'aire géographique (vérifié : cahier des charges AOC Champagne du 31/07/2025, VIII d).
- **Limites** :
  - la liqueur de tirage ne peut pas augmenter le TAV total de la cuvée de plus de **1,5 % vol** (vérifié : 2019/934, annexe II, A, point 5) ;
  - en Champagne, la hausse de volume après la liqueur ne peut dépasser **1,12 % par % vol** gagné (vérifié : cahier, IX 2° d) ;
  - en Champagne, les volumes d'exigences techniques du tirage sont limités à **1 %** des volumes mis en œuvre (VRTP, déjà contrôlé).
- **Usage** : liqueur de 500 à 625 g/L, dosée pour apporter environ **24 g/L** de sucre à la cuvée, soit une surpression d'environ 6 bars (vérifié : Union des Maisons de Champagne ; Comité Champagne). 24 g/L ÷ 16,83 ≈ **1,4 % vol** au plus (déduction).
- **Déclarations** : la déclaration d'intention de tirage donne le **volume prévisionnel de sucre** (vérifié : cahier, chap. II) ; elle existe déjà dans Œnotrack (document expérimental).

### 2.2 Liqueur d'expédition

- **Composition** : saccharose, moût, moût partiellement fermenté, MC, MCR, vin ou leur mélange, avec éventuellement du **distillat de vin** (vérifié : 2019/934, annexe II, A, point 2).
- **Limite** : pas plus de **0,5 % vol** de TAV acquis en plus (vérifié : 2019/934, annexe II, A, point 6).
- **Champagne** :
  - volume ajouté V (%) = 1,266 × A + 0,0666 × S, où A est la hausse du TAV en % et S la hausse de sucre en g/L ; l'excédent est détruit avant le 15 décembre de l'année qui suit le dégorgement (vérifié : cahier, IX 2° f) ;
  - sous-produits du dégorgement : **0,50 %** du volume (IX 2° g).
- **Mentions** : brut nature < 3 g/L sans sucre ajouté, extra brut 0–6, brut < 12, extra dry 12–17, sec 17–32, demi-sec 32–50, doux > 50, avec une tolérance de **± 3 g/L** (vérifié : règlement (UE) 2019/33, annexe III, A ; déjà dans `EFF_DOSAGES`).
- **SO₂ total** : **185 mg/L** pour les vins mousseux de qualité (vérifié : 2019/934, annexe I, B).
- **Calcul** : mL par flacon = (dosage visé − sucre résiduel du vin) × contenance × 1 000 ÷ titre. Exemple : 8 g/L dans 75 cL avec une liqueur à 600 g/L donne 10 mL. Œnotrack ne tient pas encore compte du sucre résiduel du vin.

### 2.3 Chaptalisation (enrichissement)

- **Zone** : la Champagne est en zone viticole **B**, soit **+2 % vol** au plus et +0,5 % les années exceptionnelles (vérifié : 1308/2013, annexe VII appendice 1 et annexe VIII, A ; `enrichMax: 2` déjà réglé).
- **Moyens** :
  - saccharose, MC, MCR ;
  - le saccharose « par **sucrage à sec** » en zones A, B, C (vérifié : 1308/2013, annexe VIII, B.3) ;
  - **dissoudre le sucre dans une partie du moût à enrichir** est l'usage courant, et les tables de l'exploitation le prévoient (liqueurs de moût à 600 et 700 g/L) ; aucun texte lu ne l'autorise ou ne l'interdit expressément — **point juridique à vérifier**.
- **Champagne** :
  - TAV total après prise de mousse **≤ 13 %** (une dérogation pour la récolte 2026 est annoncée par la presse, à vérifier) ;
  - hausse de volume du moût **≤ 1,12 % par % vol** ;
  - TAV naturel minimal 9 % et richesse minimale 143 g/L (vérifié : cahier, IX 1° f ; déjà dans les cahiers de 0.50).
- **Calendrier** :
  - pas d'enrichissement après le **16 mars** en zone B (vérifié : 1308/2013, annexe VIII, D.6) ;
  - **déclaration d'intention** 48 h avant la première opération, une fois par campagne (vérifié : douane) ;
  - inscription au registre **le jour même** (vérifié : règlement d'exécution (UE) 2018/274, art. 20).

### 2.4 Registres

- Le registre des opérations œnologiques reçoit l'enrichissement et l'élaboration des mousseux (vérifié : 2018/273, art. 29).
- Pour chaque cuvée, il note le volume de la cuvée, **de la liqueur de tirage et de la liqueur d'expédition**, et le nombre de flacons (vérifié : 2018/274, art. 17).
- Pour le saccharose : entrées, sorties et utilisations, notées le jour même (art. 18 et 20).
- Le traitement en DRM de la hausse de volume due au sucre n'a pas été trouvé en ligne : **à vérifier**.

## 3. Principes communs proposés

1. **Une seule convention de titre** : le **titre** d'une liqueur est sa teneur en sucre en g/L, exprimée en saccharose comme sur les fiches de fonte. La « teneur » des tables de chaptalisation (glucose + fructose, 653 pour une liqueur de vin à 500 g/L…) reste un calcul interne de la chaptalisation. Elle est affichée à côté du titre, jamais à sa place.
2. **Le sucre fait le volume**, une seule formule pour les trois liqueurs :
   - volume de la liqueur = vin (ou moût) + sucre en kg × **0,6329 L/kg** (valeur physique, réglable) ;
   - le 0,66 L/kg reste réservé aux déclarations ;
   - ce que l'on saisit (titre visé et volume voulu, ou sucre et vin) donne le reste ;
   - le sucre devient automatiquement une ligne d'intrant (lot du fournisseur, stock) : plus de double saisie.
3. **Le titre voyage avec la liqueur** : il est gardé dans la préparation et repris d'office partout où elle sert (mixtion, tirage à la pompe, dégorgement, enrichissement, correction de mixtion). Le titre du profil ne sert qu'à proposer une valeur.
4. **Contrôle physique facultatif** : masse volumique mesurée, avec sa température, comparée à celle attendue pour le titre ; un écart de plus de 1 % est signalé. Une seule unité partout : **g/mL à 20 °C**. Une valeur saisie en kg/m³ (« 1 230 ») est reconnue et convertie, jamais multipliée par 1 000.
5. **Une liqueur occupe une cuve** (choix validé) :
   - elle apparaît sur le plan et dans la Cuverie avec son volume restant, sous une couleur propre ;
   - la capacité est contrôlée ;
   - la cuve ne reçoit pas de vin tant qu'elle contient une liqueur ;
   - chaque prise retire du volume, **jamais au-delà du restant** (refus sous le champ) ;
   - une liqueur se vide ou se transfère dans une autre cuve.
6. **Revendication de la liqueur = la plus basse de ses ingrédients** (vin, MCR bio ou non, sucre bio ou non). Toute utilisation, mixtion comprise, contrôle la revendication et demande confirmation avant un déclassement.
7. **Contrôles réglementaires = alertes, jamais des refus** (sauf les volumes physiques), avec leur texte cité et « à vérifier » quand c'est le cas.

## 4. Les trois formulaires proposés

### 4.1 « Fonte de liqueur de tirage » (Tirages › Préparer)

1. **Besoin** :
   - à partir d'un chantier ou d'une cuvée prévue : volume de mixtion et point de tirage (24 g/L proposé) ; liqueur à préparer = mixtion × point ÷ titre, levain compris ;
   - ou volume saisi directement.
2. **Recette** :
   - titre visé (profil 500 g/L, modifiable) ;
   - **cuve du vin de fonte** (lot, revendication) et volume calculé ;
   - sucre en kg (produit et lot du fournisseur en stock) ;
   - acide citrique facultatif.
3. **Cuve de stockage** de la liqueur (capacité, vide).
4. **Contrôle** : masse volumique mesurée et température (facultatif).
5. **Alertes** :
   - hausse de TAV de la cuvée prévue ≤ 1,5 % vol ;
   - hausse de volume ≤ 1,12 % par % vol en Champagne ;
   - vin de fonte d'une autre appellation (« apte à donner le même vin mousseux ») ;
   - revendication.
6. **Résultat** : code LT…, sucre, vin, volume, titre gardés ; déclaration préalable alimentée par le sucre réel (liqueur de la mixtion **et** du levain : L11).

### 4.2 « Fonte de liqueur d'expédition » (Dégorgement › Liqueurs d'expédition) — formulaire propre

1. **Recette** :
   - titre visé (600 g/L proposé) ;
   - vin de réserve : cuve et volume ;
   - sucre (saccharose) **ou** MCR (teneur) ;
   - distillat de vin (facultatif, signalé) ;
   - SO₂ (produit, dose en mg/L de liqueur) ;
   - autres intrants autorisés.
2. **Cuve de stockage**.
3. **Calculé et gardé** :
   - titre ;
   - SO₂ apporté par mL ;
   - TAV de la liqueur (vin × TAV ÷ volume) ;
   - sa revendication.
4. **Au dégorgement** :
   - la liqueur choisie donne son titre (fin de L1) ;
   - le dosage visé et le **sucre résiduel du vin** (dernière analyse) donnent les mL par flacon ;
   - la mention proposée tient compte de la tolérance de ± 3 g/L ;
   - alertes : hausse de TAV ≤ 0,5 % vol, SO₂ total prévu ≤ 185 mg/L, volume ajouté par la formule du cahier (1,266 A + 0,0666 S).
5. **Hors des Tirages** : elle n'apparaît plus dans les Tirages, et le formulaire des levains et liqueurs de tirage ne la propose plus.

### 4.3 « Fonte de liqueur de chaptalisation » (Vinification) et enrichissement

1. **Recette** :
   - méthode selon les tables : liqueur **de moût** (600 ou 700 g/L) ou **de vin** (500 ou 613,5 g/L) ;
   - cuve et volume du moût ou du vin de fonte ;
   - sucre en kg calculé (`chaptalLiqueurMout`, déjà juste) ;
   - volume de liqueur obtenu (**aujourd'hui jamais calculé**).
2. **Cuve de stockage**, ou fonte faite dans la cuve à enrichir quand on la prépare au moment même.
3. **Enrichissement d'une cuve** :
   - ne propose que les liqueurs de chaptalisation (fin de L9) ;
   - volume de liqueur calculé par les tables, pris dans sa cuve ;
   - sucre apporté, TAV visé et volume final recalculés et **modifiables** ;
   - registre juste : méthode, titre, volume final (fin de L8).
4. **Alertes** :
   - +2 % vol en zone B ;
   - TAV total après prise de mousse ≤ 13 % (enrichissement + tirage prévu à 24 g/L) ;
   - hausse de volume ≤ 1,12 % par % vol ;
   - après le 16 mars ;
   - **déclaration d'intention d'enrichissement** non notée pour la campagne (simple case à cocher avec sa date : Œnotrack ne la dépose pas) ;
   - sucrage par liqueur : point juridique à vérifier.

## 5. Ce qui change dans le reste d'Œnotrack

- **Moteur** :
  - préparation `contenantId` ; état rejoué de la cuve (volume de liqueur) ;
  - `checkCap` et contrôles de saisie ;
  - liqueur jamais mêlée à du vin (vidage ou transfert seulement) ;
  - mixtion : flux d'ajout et revendication (L6) ;
  - prise refusée au-delà du restant (L7) ;
  - SO₂ repris de la dernière analyse de la liqueur quand elle existe (L10).
- **Cuverie** : liqueur dessinée sur le plan et les cartes (motif propre, « Liqueur LT26-01 · 3,20 hL · 500 g/L ») ; inventaire ; étiquettes.
- **DRM et bilan matière** :
  - le vin prélevé pour une liqueur sort du stock de vin, comme aujourd'hui, puis y revient à l'usage ;
  - la liqueur stockée est comptée à part (« liqueurs en cuve ») dans le bilan.
  - **à vérifier** : traitement douanier de la hausse de volume due au sucre.
- **Fiches** : fiche de fonte imprimable (recette, pesées, masse volumique, signature), une par type de liqueur.
- **Codification** : stades existants (`prep_liqueur_tirage`, `prep_liqueur_exp`) et nouveau `prep_liqueur_chaptal`.
- **Compatibilité** : une liqueur d'avant reste sans cuve, utilisable comme aujourd'hui ; une version antérieure voit une préparation ordinaire, garde les nouveaux champs et ne dessine pas la cuve.

## 6. Découpage proposé

1. **Moteur commun des liqueurs** : titre, sucre, volume, masse volumique, cuve de stockage, prises refusées au-delà du restant, revendication et flux de la mixtion, SO₂.
2. **Liqueur de tirage** : formulaire, besoin d'après le chantier, alertes, déclaration préalable.
3. **Liqueur d'expédition** : formulaire propre, dégorgement (titre repris, sucre résiduel, alertes).
4. **Liqueur de chaptalisation et enrichissement** : formulaire, enrichissement relié, registre corrigé, alertes et calendrier.

Les lots 1 et 2 peuvent former la 0.109, les lots 3 et 4 la 0.110, ou les quatre une seule version. **Décision de l'exploitation.**

## 7. Questions à l'exploitation

1. **Ordre et découpage** : en deux versions (tirage + moteur, puis expédition + chaptalisation) ou en une seule ?
2. **Liqueur d'expédition** : propose-t-on le **distillat de vin** (autorisé par l'UE, rare en Champagne) et le **MCR** comme base sucrée, ou seulement le saccharose et le vin ?
3. **Chaptalisation** : la liqueur se prépare-t-elle **toujours dans une cuve à part**, ou souvent **directement dans la cuve à enrichir** (sucre dissous dans une partie du moût puis réincorporé) ?
4. **Déclaration d'intention d'enrichissement** : faut-il la noter dans Œnotrack (date, campagne) pour l'alerte ?
5. **Masse volumique** : la mesurez-vous (densimètre) à chaque fonte ?

## 8. Décisions de l'exploitation (13/12/2026)

1. **Deux versions** :
   - **0.109** : moteur commun des liqueurs (titre, sucre, volume, cuve de stockage, prises refusées au-delà du restant, flux et revendication de la mixtion, SO₂) et liqueur de tirage ;
   - **0.110** : liqueur d'expédition, liqueur de chaptalisation et enrichissement.
2. **Liqueur d'expédition : saccharose, MCR, vin** :
   - base sucrée au choix, saccharose ou MCR ;
   - vin de réserve, SO₂ et intrants autorisés ;
   - le distillat de vin reste un intrant ordinaire, signalé.
3. **Chaptalisation : les deux** :
   - soit une liqueur dans une cuve à part, stockée puis prise par plusieurs enrichissements ;
   - soit directement pour une cuve : sucre dissous dans une partie de son moût puis réincorporé aussitôt, en une seule saisie.
4. **Déclaration d'intention d'enrichissement : non**. Rien n'est noté, aucune alerte (l'alerte du § 4.3 est retirée).
5. **Masse volumique** (question 5, sans réponse) : choix par défaut, mesure **facultative**, comparée à la valeur attendue quand elle est saisie.
