# Audit des sections et de la navigation — Œnotrack 0.83.0-alpha.1 → 0.85.0-alpha.1

Relevé du 07/12/2026, sur l'application construite (`node build.mjs`) et la base d'exemple, au bureau (1 280 et 1 360 × 900), à la
tablette en portrait (820 × 1 100) et au téléphone (390 × 844). Il prolonge l'audit d'ergonomie de la 0.76.0-alpha.1
(`docs/audit-ux/RAPPORT.md`, E01–E22 : cinq espaces métier, barre du bas, en-tête sur une ligne) sur la demande de l'exploitation :
« les rapprochements de sections sont incohérents — “Bouteilles” est trop vague pour contenir tirage / mise en bouteille, travaux de cave
et dégorgement » et « beaucoup de sous-sections en cascade ». Quatre axes : ergonomie, exactitude, facilité d'utilisation, graphisme.

## 1. Mesures (avant)

| Mesure | Bureau | Tablette | Téléphone |
|---|---|---|---|
| Barres d'onglets empilées au-dessus du contenu d'un module d'espace (Hygiène, Intrants…) | **3** (espaces › modules › pages) | 3 | 3 (+ barre du bas) |
| Niveaux pour atteindre une vue des Labels (Qualité & stocks › Intrants › Labels › SO₂ total) | **4** | 4 | 4 |
| Début du contenu `main` (px depuis le haut) | 170 (+ 60 px de barre des pages) | 170 | 174 |
| Pastilles pour une même tâche d'hygiène | **3** (espace 59, Hygiène 55, À faire 55) | 3 | 3 |
| Modules réunis dans « Bouteilles » | 4 (Tirages, Cave, Dégorgement, Mise en bouteille) | | |

## 2. Constats

| N° | Axe | Constat | Gravité |
|---|---|---|---|
| S01 | Exactitude | « Bouteilles » réunit des étapes sans rapport : tirage et dégorgement (méthode traditionnelle, effervescents), cave (bouteilles sur lattes, remuage) et mise en bouteille (vins tranquilles et doux). Le mot ne dit pas ce qu'on y trouve ; un domaine sans effervescent voit un espace « Bouteilles » réduit à la mise. | haute |
| S02 | Ergonomie | Trois barres d'onglets empilées (espace, module, page) — quatre avec les vues des Labels ; même style visuel pour les niveaux 2 et 3 (fond + soulignement) : on ne voit pas quelle barre commande quoi. | haute |
| S03 | Facilité | Pour passer de l'Hygiène aux Tirages : 2 clics et une recherche visuelle dans une autre barre ; l'ensemble des modules n'est visible nulle part au bureau. | moyenne |
| S04 | Exactitude | Pastilles additionnées à chaque niveau (59 = 55 tâches d'hygiène + 4 de maintenance) : un nombre d'espace mélange des sens différents ; le même nombre répété trois fois. | moyenne |
| S05 | Exactitude | Le sens d'un nombre n'est pas dit : « Produits d'hygiène 25 » = FDS manquantes, « Catalogues 9 » = lignes à vérifier, « Bilan 1 » = alerte bloquante. Toutes en orange, même une non-conformité. | moyenne |
| S06 | Ergonomie | « ⚙ Réglages » est un onglet comme les pages de travail (Journal, À faire…) : il allonge la barre et se confond avec le travail courant. | basse |
| S07 | Graphisme | La barre des espaces et celle des modules utilisent le même soulignement doré ; l'onglet actif du niveau 2 a un fond blanc identique au niveau 3. | basse |
| S08 | Facilité | Listes des réglages (Hygiène, Équipements) : un élément d'origine jamais utilisé (zone « Stockage et expéditions », nature « Détergent alcalin chloré »…) ne peut que se masquer — pas de bouton « Supprimer », sans explication (demande de l'exploitation). | moyenne |
| S09 | Exactitude | Fiches des produits d'hygiène : pictogrammes de danger (SGH / CLP) et d'EPI dessinés de façon approchée ; les EPI ne reprennent pas les signaux d'obligation de la norme ISO 7010 (demande de l'exploitation). | moyenne |
| S10 | Ergonomie | Tablette et téléphone : la barre des espaces, la barre des modules et la barre des pages défilent chacune horizontalement (≈ 300 px de navigation) ; la barre du bas et son menu donnent déjà tous les modules. | basse (suivi) |
| S11 | Graphisme | Au bureau à 1 280 px, les tableaux larges (arrivages, registres) dépassent légèrement leur conteneur. | basse (suivi) |

## 3. Choix validés par l'exploitation et mise en œuvre (0.85.0-alpha.1)

| Constat | Choix validé | Mise en œuvre |
|---|---|---|
| S01 | « Tirage (quand effervescent) / Mise en bouteille (quand vin tranquille) / Cave / Dégorgement (quand effervescent) » | Espace « Bouteilles » retiré de `ONGLETS_GROUPES` (`31-crud`) ; les quatre modules sont des entrées seules, affichées selon le Vignoble (adaptations `module:tirage|cave|degorgement|mise` inchangées). Un onglet d'ouverture réglé avant sur « bouteilles » ouvre le premier de ces modules (`ONGLETS_GROUPES_ANCIENS`). |
| S02, S03, S07 | « Menu latéral » | Au bureau (au-delà de 900 px) : `MenuLateral` (`89-coque`) — espaces et leurs modules, « ＋ Opération » en tête ; déplié à partir de 1 440 px, en dessous rail d'icônes qui se déplie au survol par-dessus la page (les tableaux denses gardent leur largeur) ; réduire / déplier retenu sur l'appareil (`oenotrack-menu-lateral`) ; en haut de la page ne reste que la barre des pages du module. Identifiants `#tab-<espace>` / `#tab-<module>` gardés. Tablette et téléphone : barre des espaces et barre du bas inchangées. |
| S04, S05 | « Nombre au plus précis » | Point coloré sur un espace (`pastilleEspace` : couleur la plus grave), nombre sur le module et la page ; chaque pastille dit ce qu'elle compte (`badgeTitre`, `tone` dans `SubNav`). |
| S06 | « Bouton ⚙ en en-tête de page » | `SubNav` range « ⚙ Réglages » à droite de la barre (`[data-subnav-reglages]`), même identifiant ; toujours aussi dans Paramètres › Réglages des modules. |
| S08 | « Origine non utilisée aussi » | `hygListeSupprimer` : élément d'origine jamais utilisé marqué `{ masque, supprime }` (jamais remis par la liste d'origine), confirmation, « Rétablir » ; un élément utilisé reste seulement masquable. Une version antérieure le voit masqué. |
| S09 | « Les deux » | Dessins officiels : SGH / CLP (annexe V du règlement 1272/2008, ONU) et ISO 7010 (M009 gants, M004 lunettes, M013 écran facial, M017 protection respiratoire, M026 tablier, M008 chaussures, M001 générique), domaine public (Wikimedia Commons), nettoyés par `tools/pictos-officiels.py` (aucun script, lien ni style). |

## 4. Mesures (après)

| Mesure | Bureau | Tablette | Téléphone |
|---|---|---|---|
| Barres d'onglets au-dessus du contenu d'un module | **1** (pages) + menu latéral | 3 | 3 (+ barre du bas) |
| Labels › SO₂ total | **2** barres | 4 | 4 |
| Début du contenu `main` | **127** | 169 | 173 |
| Pastilles pour une même tâche d'hygiène | point sur l'espace, nombre sur le module et la page | idem | idem |

## 5. Suivi proposé (non fait)

- S10 : au téléphone et à la tablette, remplacer la barre des espaces par le menu de la barre du bas seul (une barre de moins) — à
  valider : l'exploitation a demandé de garder le téléphone tel quel pour ce lot.
- S11 : fait en partie — sous 1 440 px le menu est un rail d'icônes (journal des opérations : lignes de moins de 90 px à 1 360 px) ;
  reste à signaler le défilement horizontal des tableaux les plus larges.
- Un « À faire » central (hygiène, maintenance, vérifications, opérations à réaliser) depuis l'en-tête.

Captures (hors dépôt) : dossier de travail de la session, `audit/avant-*`, `audit/apres-*`, `pictos-grand.png`.
