# Audit de la Traçabilité et des Registres

24/12/2026 · écrans mesurés sur la 0.184.0-alpha.1, code lu dans la 0.185.0-alpha.1 · aucun code changé.
Détail et sources : [relevé A, les écrans](releve-A-ecrans.md) (constats T01 à T24) et [relevé B, les exigences](releve-B-exigences.md) (constats R01 à R34). Ce rapport n'est pas un avis juridique.

## 1. En bref

- **Un défaut à corriger tout de suite** : les flacons expédiés en cartons n'apparaissent ni dans « Entrées / sorties », ni dans « Sorties de cave », ni dans le dossier « Douanes » (T01). Dans le jeu d'exemple, 2 160 flacons livrés à trois clients n'y laissent aucune ligne.
- **Les données sont là, la présentation manque.** Presque tout ce que demandent les contrôleurs est déjà saisi dans Œnotrack, mais réparti : 30 registres à plat dans une bande, 41 cartes de « rapports » dont 38 renvoient ailleurs, des déclarations dans quatre modules.
- **Les registres exigés sont incomplets dans leur forme** : ni document d'accompagnement, ni destinataire, ni solde par produit, ni n° de page, ni identité, ni impression directe.
- **Rien n'est prévu pour la personne en face** : un contrôleur sur place voit soit tout Œnotrack avec ses boutons de saisie, soit seulement les pièces envoyées une à une.
- **Valeur légale** : Œnotrack prépare les registres, il ne remplace pas une comptabilité matières informatisée au sens du code des impôts (R01). L'écran doit le dire (R02).
- La vitesse n'est pas en cause : tout s'ouvre en 0,1 à 0,4 s.

## 2. Pour qui, et la question que chacun pose

| Public | Sa question | Aujourd'hui | Cible |
|---|---|---|---|
| Douane, DGCCRF | « Montrez-moi vos registres et votre stock. » | 5 clics, dossier de 19 pages non numérotées, expéditions absentes | dossier prêt, paginé, daté, en deux gestes |
| ODG, bio, Demeter | « D'où vient ce lot, qu'avez-vous mis dedans ? » | rapport à régler avant de voir | n° de lot tapé, réponse affichée, preuves à un clic |
| Courtier, client, prestataire, expert-comptable, œnologue | « Ce qui me concerne, et rien d'autre. » | mode audit, pensé pour un contrôle | un dossier par public, limité, envoyé par page chiffrée ou PDF |
| Bureau de la maison | « Qu'est-ce que je dois rendre, et quand ? » | dates dispersées dans quatre modules | une page des échéances |
| Personnes du chai | « Qu'est-ce qu'on a fait à cette cuve ? » | deux champs de recherche, dont un grisé | une seule recherche, en clair |

## 3. Organisation proposée : quatre pages, une par besoin

| Page | Contient | Remplace |
|---|---|---|
| **Chercher** | un seul champ (lot, cuve, flacon, carton, intrant, client, n° de document) et quatre questions prêtes : d'où vient ce lot, où est parti ce lot, qu'a-t-on fait, que contenait la cave le… | Recherche, Échelle des crus, rapport de la recherche, « Situation au » |
| **Registres** | trois groupes : exigés, qualité et sécurité, listes de travail ; sur chaque registre : dernière écriture, points à compléter, imprimer | la bande de 30 boutons, Bilan matière, registres rangés dans Pressoir, Cave et Dégorgement (toujours accessibles là-bas) |
| **Déclarations** | toutes les déclarations avec échéance et état : DRM, titres, récolte, production, tirage, remise en cercle, transvasement, inventaire annuel, stock au 31 juillet | cinq sous-onglets et trois modules (la saisie peut rester sur place) |
| **Contrôles** | dossiers prêts par contrôleur et par tiers, ouverture sur place, envoi à distance, suivi des demandes, conformité des lots | Mode audit, Conformité, Rapports imprimables |

« Comptes des partenaires » devient un registre (« Vins de vos clients »). Le sommaire des 41 documents devient une recherche de documents dans la page Registres.

Deux façons de la mettre en place :
- **A. Un seul module « Traçabilité & registres »** à quatre pages. Le plus simple à comprendre ; les pages changent de place, les anciens liens y mènent.
- **B. Deux modules gardés**, « Traçabilité » (Chercher, Contrôles) et « Registres » (Registres, Déclarations). Moins de changement, mais il faut encore choisir entre deux portes.

**Décisions de l'exploitation (24/12/2026)** : organisation **B**, deux modules gardés ; registres et déclarations saisis ailleurs visibles **aux deux endroits** ; **validation du mois en option** (désactivée au départ) ; rappel d'un lot = **alerte à la saisie** avec motif et confirmation tracée, jamais un refus ; publics : personnes du chai, intermédiaires extérieurs, organismes et certificateurs, employés administratifs ; consultation sur place, dossier imprimé ou PDF, pages chiffrées et tableur ; tout ce qui est déclaratif ou douanier reste **expérimental**.

## 4. Registres exigés à compléter

| Registre | À ajouter |
|---|---|
| Entrées et sorties | expéditions de flacons, un compte par produit avec solde, document (nature, n°, date), provenance ou destinataire, cuve, site, n° d'ordre |
| Manipulations | désignation et cuve avant et après, quantité obtenue |
| Détention (sucre, moût concentré, acides) | nouveau registre : un compte par produit, fournisseur avec son adresse, n° de bon, solde |
| Cuvée des mousseux | nouveau : une ligne par cuvée, composants et TAV, liqueurs, tirage, dégorgement |
| Conditionnement | contenance, volume, conditionneur à façon, analyse, échantillon conservé |
| Coupage | nouveau : cuves d'origine, parts de millésime et de cépage, preuve des 85 % |
| Sous-produits | nouveau récapitulatif : lies, bourbes, marcs, destination, alcool |
| Enrichissement | heure, référence de la déclaration |
| Pesées, carnet de pressoir, transvasement, réserve | déjà complets ou presque ; impression à ajouter pour les pesées |

Une ligne de registre ouvre l'opération et le document joint : du chiffre à la preuve.

## 5. Consulter

1. **Sur place** : « Ouvrir un contrôle » choisit le contrôleur et la période, puis affiche un écran simple, en lecture seule, limité aux registres, à la recherche et aux pièces. Fermer demande votre code. Limite connue : cela organise la consultation, sans protéger d'une personne laissée seule devant le poste.
2. **Dossier imprimé ou PDF** : page de garde avec identité et identifiants, sommaire, pages numérotées, totaux, légende des abréviations, place pour les signatures.
3. **À distance** : les pages chiffrées du partage avec l'auditeur, étendues aux tiers.
4. **Tableur** : une feuille par registre, avec identité, période et totaux.

## 6. Corrections et valeur des écritures

- Garder pour chaque correction l'ancienne valeur, la nouvelle, la date, la personne et le motif (T04) ; montrer les lignes corrigées dans le registre.
- Signaler les écritures saisies après le délai (R06) : entrées et manipulations le jour ouvrable suivant, sorties le troisième.
- En option, **valider un mois** : les écritures reçoivent leur n° et ne changent plus que par une écriture de correction. Cela rapproche des conditions demandées, sans suffire : un engagement auprès de la douane reste nécessaire. Position du service à demander (R01).

## 7. Découpage proposé

| Lot | Contenu | Taille |
|---|---|---|
| 1. Corrections | T01, exports avec identité, période et totaux, impression paginée de tout registre, dates et nombres des pièces d'audit, recherche de l'en-tête, mention « document de préparation » | M |
| 2. Nouvelle organisation | quatre pages, registres groupés, recherche unique, échéances, téléphone | L |
| 3. Registres exigés | § 4, et de la ligne à l'opération et au document | L |
| 4. Contrôles | dossiers par public, écran sur place, envoi à distance, rappel d'un lot avec les clients livrés | L |
| 5. Écritures | corrections avec valeurs, délais, validation du mois en option | M |
| 6. Déclarations manquantes | inventaire annuel, stock au 31 juillet, bilan bio par revendication | M |

## 8. À demander aux organismes

Service viticulture des douanes : forme acceptée d'un registre tiré d'Œnotrack, délais et regroupements mensuels. Organisme de contrôle : plan de contrôle AOC Champagne et documents attendus. DDPP : compétence sur la cave. Certificateur bio : durée de conservation. Dates de votre exercice, qui fixent l'inventaire annuel.
