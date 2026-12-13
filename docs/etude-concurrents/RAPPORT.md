# Étude des concurrents et propositions d'amélioration

Œnotrack 0.105.0-alpha.1 — étude du 13/12/2026, demandée par l'exploitation : « faire une étude afin de proposer des améliorations, en s'inspirant notamment de Lavilog, Isacuve et ID Systèmes ».

## 1. Méthode et limites

- **Sources** : pages publiques des éditeurs, articles de presse professionnelle (Réussir, Vinitech), annuaires d'avis (Capterra, G2, GetApp), consultés le 13/12/2026.
- **Limites** :
  - aucun logiciel concurrent n'a été essayé ;
  - les fonctions viennent surtout du discours commercial des éditeurs, et les fonctions d'IA d'InnoVint sont en bêta ;
  - ni manuel ni brochure d'Isacuve n'ont été trouvés ;
  - les anciens sites d'ID Systèmes et de Lavilog ne répondent plus, et les archives du web étaient inaccessibles ;
  - ce qui n'a pas pu être vérifié est marqué *incertain*.
- **Comparaison** : faite avec ce qu'Œnotrack sait faire aujourd'hui (relevé dans le code et dans `CLAUDE.md`).

## 2. Le marché en bref

### 2.1 ID Systèmes et Lavilog : aujourd'hui une seule gamme, Orisha Agrifood

- **Histoire des deux marques** :
  - **ID Systèmes** (Gironde) a pris le nom de **Gaïana** en 2023 *(incertain : vu seulement dans un extrait de recherche)* ;
  - Gaïana a racheté en 2024 l'activité logicielle de **Lamouroux**, l'éditeur de **Lavilog** ;
  - **Orisha** a racheté Gaïana en 2024 *(sa propre page indique 2025)* ;
  - à Vinitech 2024, les produits historiques (PAC, Lavilog) sont réunis dans **iDFloWine** ;
  - lavilog.com renvoie aujourd'hui vers orisha.com.
- **Gamme et cible** :
  - cible : domaines, **maisons de Champagne**, négoce, coopératives, spiritueux ;
  - revendiqué : environ 2 000 clients, hébergement en France certifié ISO 27001 ;
  - produits :
    - **iDFloWine** (production) ;
    - **iDRegiFlow** (douane) ;
    - **iDViniStoria** (commercial, 3 à 15 postes) ;
    - **iDErp** (Sage X3, 9 à 18 mois de déploiement) ;
    - **Asape One** (CRM, extranet, vente en ligne entre professionnels).
- **Fonctions marquantes** :
  - vigne : parcellaire avec images satellite, travaux et temps, IFT, aide HVE / Terra Vitis ;
  - vendanges : **bons de vendange sur smartphone**, apports des coopérateurs jusqu'à leur facturation, **déclaration de récolte** ;
  - cuverie : plan de cave interactif ;
  - stocks : valorisation (prix moyen pondéré, premier entré premier sorti), pertes et manquants ;
  - **iDRegiFlow** :
    - DRM avec les déclarations aux interprofessions ;
    - **DAE, DSA, DAES, MVV émis par EDI Gamma 2 certifié** ;
    - calcul des droits, stock à une date, écarts et alertes sur la DRM ;
  - liens par webservices entre les produits ; objets connectés annoncés.
- **Tarifs** : non publiés (abonnement).
- **Lavilog** (presse 2019) : courbes de fermentation, application mobile des ouvriers ; « le paramétrage prend du temps la première année ».

### 2.2 Isacuve (Isagri)

- **Produit** : « ISACUVE Web », entièrement en ligne, **dès 49,90 €/mois** plus des options à 5,90 €/mois (utilisateur, droits, entreprise, **coûts**).
- **Fonctions** :
  - plan de cave interactif ;
  - « arbre de traçabilité » cherché par n° de lot (vin, intrant, mise) ;
  - stocks vrac, conditionnés, intrants et matières sèches, avec **volumes réservés** ;
  - **import des analyses des laboratoires** (format non précisé) ;
  - suivi HACCP et bio ;
  - tableaux de bord et **gestion des coûts** ;
  - ancienne version : module d'assemblage qui calcule les prélèvements par cuve.
- **Écosystème** :
  - **Isavigne** : DRM CIEL, DAE, registres, ventes, Factur-X, QR codes d'étiquette, liens avec la vente en ligne et les transporteurs ;
  - **Geofolia** (parcellaire, sur smartphone) ;
  - **Isacompta** (comptabilité).
- **Ce qui n'a pas été trouvé** : effervescents, Champagne, ordres de travaux, mode hors ligne.
- **Critique relevée** : trois abonnements séparés, logiciels jugés « devenus lourds », facilité d'usage notée 3,6/5.

### 2.3 Autres logiciels, pour les idées

| Logiciel | Idées à retenir |
|---|---|
| **InnoVint** (États-Unis) | Ordres de travail du jour **hors ligne** sur mobile, puis synchronisés. Lecture en continu des QR codes des contenants. Ordres de travail dictés et structurés par l'IA. Photo d'une feuille manuscrite convertie en relevés. Rapports demandés en langage courant. Essais d'assemblage avec coût et analyses estimées. Coût de revient par lot. Intégrations (laboratoires, sondes de cuves, barriques). **Portail client de la vinification à façon**. |
| **vintrace** (Australie) | **Code-barres sur l'échantillon de laboratoire** : on scanne l'échantillon pour saisir son résultat. Essais d'assemblage avec **statut d'approbation**. Codification propre à chaque apporteur. Contrats d'apporteurs et coût du raisin. |
| **Vinsight** (Nouvelle-Zélande) | Feuilles de travail, graphiques de fermentation, valorisation des stocks, ventes. Dès 59 $ par utilisateur et par mois. |
| **Ekos** (États-Unis) | Coût par bouteille en temps réel (intrants, emballages). |
| **Ok César** (France) | Saisie vocale structurée par l'IA puis relue. DRM XML, DAE / DSA. **Option Effervescents à 18 €/mois** ; module Cave à 59 €/mois. |
| **Agreo Vigne & Vin** (Smag) | Plan de cave **coloré par jeux de couleurs** (occupation, planification). **Échange de données entre vignerons et coopérative**. Contrats de vendange et de prestation. |
| **Baqio Bulles** (Champagne) | Lattes et pointes, liqueurs, **déclarations CIVC des ventes par pays et par qualité**, export (contrôle des n° d'accise, DAE). |
| **Wineriz** | DRM CIVC avec les mouvements de tirage, de dégorgement et d'encapsulation. |
| **TankNet / ifm** | **Brix en continu** calculé par deux capteurs de pression posés sur la cuve, avec la température, dans un tableau de bord de fermentation. |

## 3. Comparaison avec Œnotrack

Légende : ✔ fait · ◐ en partie · ✘ absent.

| Fonction du marché | Orisha (ID / Lavilog) | Isacuve | Autres | **Œnotrack** |
|---|---|---|---|---|
| Plan de cave interactif | ✔ | ✔ | ✔ | ✔ (plan, zones, filtres, impression) |
| Traçabilité par n° de lot | ✔ | ✔ | ✔ | ✔ (chaîne complète, cartons compris) |
| Pesées, carnet de pressoir, apports | ✔ | ◐ | ✔ | ✔ (registre, ticket lu par l'IA) |
| Effervescents (tirage, lattes, pointes, dégorgement) | ◐ *(Champagne citée)* | ✘ | ◐ (Ok César, Baqio) | ✔ **très en avance** (levain, VRTP, remuage partiel, transvasage, remise en cercle) |
| Essais d'assemblage | ◐ | ◐ (ancien) | ✔ | ✔ (assemblages fictifs, plan des mouvements) — sans coût ni statut d'approbation |
| Mode hors ligne | ✘ | ✘ | ◐ (InnoVint, caisse Vitisoft) | ✔ **tout fonctionne hors ligne** (local-first) |
| Ordres de travail attribués et cochés sur mobile | ◐ | ✘ | ✔ | ◐ (« À réaliser » par opérateur, fiches imprimées relues par l'IA) — pas de tournée du jour pensée pour le téléphone |
| Saisie vocale structurée par l'IA | ✘ | ✘ | ✔ | ✔ (saisie en langage courant, dictée) |
| Photo d'une feuille manuscrite → relevés | ✘ | ✘ | ✔ | ✔ (fiche remplie relue par l'IA) |
| Lecture des QR codes au chai | ✘ | ✘ | ✔ | ◐ (étiquettes et lecteur ; pas de lecture en continu, pas d'échantillon codé) |
| Import des analyses des laboratoires | ? | ✔ | ✔ | ◐ (bulletins PDF lus) — pas de liaison directe ni de fichier standard |
| Courbes et tableau de bord de fermentation | ✔ | ✔ | ✔ | ✔ (suivi de fermentation, IA « pourquoi ? ») — pas de vue de toutes les cuves en fermentation |
| Sondes et capteurs de cuves | ◐ *(annoncé)* | ✘ | ✔ | ✘ |
| **Coût de revient par lot / par bouteille** | ✔ | ✔ (option) | ✔ | ✘ |
| Valorisation des stocks, volumes réservés | ✔ | ✔ | ✔ | ◐ (réservés par les assemblages fictifs seulement) |
| DRM | ✔ | ✔ | ✔ | ✔ (XML CIEL et CIVC, expérimental) |
| **DAE / DSA émis (EMCS, Gamma 2)** | ✔ | ✔ (Isavigne) | ✔ | ✘ (n° de DAE seulement saisi) |
| **Déclaration de récolte, apports des coopérateurs** | ✔ | ✘ | ◐ | ✘ |
| Déclarations CIVC des ventes | ? | ? | ✔ (Baqio) | ✘ |
| Vinification à façon : stock et portail client | ◐ | ✘ | ✔ | ◐ (pressurage à façon seulement) |
| Échange vigneron ↔ coopérative / prestataire | ✔ (extranet) | ✘ | ✔ (Smag) | ◐ (synchronisation interne seulement) |
| Vigne : parcellaire, traitements, IFT | ✔ | ✔ (Geofolia) | ◐ | ◐ (parcelles, cadastre, aires AOC, complantation ; pas de traitements) |
| Ventes, facturation, comptabilité | ✔ | ✔ | ✔ | ✘ *(hors du périmètre actuel)* |
| Hygiène, plan de nettoyage, maintenance | ? | ◐ (HACCP) | ◐ | ✔ **très en avance** |
| Dégustation et statistiques sensorielles | ✘ | ◐ (citée) | ✘ | ✔ **en avance** |
| Référentiel réglementaire (cahiers des charges, labels) | ✘ | ◐ | ✘ | ✔ **en avance** |
| Prix | devis | 49,90 €/mois et plus | 59 $–399 $/mois | gratuit |

## 4. Ce qui distingue Œnotrack (à garder et à mettre en avant)

1. **Tout hors ligne, rien chez l'éditeur** : aucun concurrent étudié ne fonctionne entièrement sans réseau. C'est le premier argument au chai, dans une cave enterrée.
2. **Effervescents de bout en bout**, au vocabulaire champenois exact. Ailleurs, c'est une option sommaire (Ok César) ou un module commercial (Baqio).
3. **Conformité intégrée** : cahiers des charges de 447 appellations, labels, plafonds, alertes à la saisie.
4. **Hygiène, maintenance et dégustation** au niveau de logiciels spécialisés.
5. **Simplicité d'accès** : gratuit, rien à installer, en six langues. La critique la plus fréquente des concurrents est justement la lourdeur (« le paramétrage prend du temps la première année », logiciels « devenus lourds »).

## 5. Propositions d'amélioration

Chaque proposition indique sa source d'inspiration, son intérêt, l'effort estimé (S = une version, M = deux ou trois versions, L = un chantier), et sa compatibilité avec l'architecture sans serveur.

### Lot A — Le chai au quotidien sur téléphone (priorité haute)

| # | Proposition | Inspiration | Effort |
|---|---|---|---|
| A1 | **« Ma journée »** : tournée du jour pour chaque opérateur, opérations à réaliser triées par emplacement, cochées d'un geste, validées avec une valeur relevée. Fonctionne déjà hors ligne : c'est l'avantage sur InnoVint, qui doit télécharger la journée. | InnoVint, vintrace | M |
| A2 | **Lecture en continu des QR codes** : scanner une cuve ouvre ses actions rapides (relevé, ouillage, déplacement) ; scanner une suite de fûts les sélectionne tous pour une saisie groupée. | InnoVint | S |
| A3 | **Échantillon de laboratoire codé** : un prélèvement crée une étiquette QR. Au retour du bulletin, ou à la saisie à la main, scanner l'échantillon place les résultats sur la bonne cuve et à la bonne date. | vintrace | S–M |
| A4 | **Tableau de bord des fermentations** : toutes les cuves en fermentation sur un écran, avec leurs courbes de densité et de température, les cuves qui ralentissent en tête, et le dernier relevé et son âge. | Lavilog, TankNet, Vinsight | S |
| A5 | **Plan de cave coloré selon un thème choisi** : couleur, stade, revendication, jours depuis le dernier ouillage, tâche d'hygiène en retard, réservations des assemblages fictifs. | Smag | S |

### Lot B — Coûts et valeur des stocks (priorité haute, à décider)

| # | Proposition | Inspiration | Effort |
|---|---|---|---|
| B1 | **Prix des intrants et des matières sèches** saisis à la réception (prix unitaire du lot fournisseur). | tous | S |
| B2 | **Coût de revient d'un lot**, calculé au rejeu comme les doses : raisin ou moût (prix au kg ou au litre, par apporteur), intrants consommés, matières sèches, prestations (pressurage, tirage à façon), pertes réparties au volume ; puis **coût par bouteille** d'un lot fini. Jamais gardé dans la base (règle du moteur rejoué). | Ekos, InnoVint, Isacuve | M–L |
| B3 | **Coût d'un assemblage fictif** et comparaison des essais (déjà composés au prorata). | InnoVint | S, après B2 |
| B4 | **Valorisation des stocks à une date** (prix moyen pondéré), export pour le comptable. | Orisha, Isacuve | M |

### Lot C — Déclarations et documents de circulation (priorité moyenne, réglementaire)

| # | Proposition | Inspiration | Effort |
|---|---|---|---|
| C1 | **Brouillon de DAE / DSA** préparé depuis une sortie (expédition en vrac, vente sur lattes) : rubriques, volume, TAV, destinataire, n° d'accise contrôlé. Le dépôt reste sur le portail de la douane. Document **expérimental**, comme la DRM. | Orisha, Ok César, Baqio | M |
| C2 | **Déclaration de récolte** (rendements, volumes par appellation et par parcelle) préparée depuis les pesées, les pressurages et les rouges. | Orisha | M |
| C3 | **Contrôle de la DRM avant envoi** : écarts avec le mois précédent, stocks négatifs, mouvements non classés. | iDRegiFlow | S |
| C4 | *Écarté pour l'instant* : envoi direct par EDI Gamma 2 (certification de la douane et serveur nécessaires, hors du modèle sans serveur). | — | — |

### Lot D — Partenaires : apporteurs, prestataires, coopérative (priorité moyenne)

| # | Proposition | Inspiration | Effort |
|---|---|---|---|
| D1 | **Vinification à façon** : stock par client (lots, cuves, bouteilles sur lattes appartenant à un tiers), relevé de stock et de prestations imprimable par client. | InnoVint, vintrace | M |
| D2 | **Échange de fichiers avec un partenaire** : une page chiffrée, comme celle de l'audit, envoyée à un apporteur ou à un client de prestation (ses lots, ses analyses, ses mouvements), sans serveur. | InnoVint (portail), Smag | M |
| D3 | **Contrats d'apporteurs** : prix au kg, primes selon le TAP ou l'état sanitaire, kilos attendus et livrés, relevé de fin de vendanges. Prépare B2. | vintrace, Orisha | M |

### Lot E — Liaisons et capteurs (priorité basse, exploratoire)

| # | Proposition | Inspiration | Effort |
|---|---|---|---|
| E1 | **Import de fichiers de laboratoire** (CSV ou tableur d'export des laboratoires courants), en plus de la lecture des PDF. | Isacuve, InnoVint | S par format |
| E2 | **Import de relevés de sondes** (fichier CSV ou Bluetooth Web : densité, température, pression) rattachés à la cuve, qui alimentent les courbes de A4. Sans serveur, pas de lecture en continu quand l'application est fermée. | TankNet, Winely | M |
| E3 | **Export comptable** (écritures de stock, coûts) vers un fichier lisible par les logiciels de comptabilité. | Isacompta, Xero | S, après B |

### Lot F — Petites idées

- **Statut d'approbation d'un assemblage fictif** (proposé → retenu → réalisé), avec qui l'a décidé et pourquoi. *Déjà prévu dans la refonte de la Dégustation (décision d'un responsable).*
- **Volumes réservés** aussi par une opération à réaliser (pas seulement par un assemblage fictif).
- **Rapports en langage courant** : étendre la recherche de traçabilité par l'IA aux registres (« volume de cuvée 2026 en fût de chêne au 1er mars »).
- **Inventaire à une date passée** dans tous les registres, à l'écran (le moteur sait déjà rejouer à une date).
- **Fiche « prise en main » de dix minutes** à la première ouverture, pour répondre à la critique de lourdeur des concurrents ; la configuration guidée existe déjà.

### Ce qui est écarté

- **Ventes, facturation, CRM, e-commerce, caisse** : métier différent, abondamment couvert (Isavigne, iDViniStoria, Baqio, Vitisoft) ; à relier par un export (E3) plutôt qu'à refaire.
- **Travaux de la vigne, traitements, IFT** : couvert par Geofolia, Mes Parcelles et Agreo ; un import des parcelles (déjà relevé, M-O3) suffirait.
- **ERP, paie** : hors du périmètre.

## 6. Ordre conseillé

1. **Lot A** (A4, A5, A2, puis A1, puis A3) : visible tout de suite au chai, sans rien changer à la base au-delà de champs nouveaux.
2. **Lot B**, si l'exploitation veut suivre ses coûts (question 1).
3. **C3 puis C1**, documents expérimentaux.
4. **D1 et D3**, si la cave fait de la prestation ou reçoit des apporteurs payés.
5. **Lot E** à la demande, format par format.

## 7. Questions à l'exploitation

1. **Coûts** : suivre le coût de revient des lots et des bouteilles vous servirait-il, ou les coûts restent-ils dans votre comptabilité ?
2. **Tournée du jour** : les opérateurs travaillent-ils sur téléphone au chai, ou sur papier (fiches imprimées relues ensuite) ?
3. **DAE / DSA** : un brouillon préparé par Œnotrack, à recopier sur le portail de la douane, vous ferait-il gagner du temps ?
4. **Prestations et apporteurs** : faites-vous de la vinification ou du tirage à façon pour d'autres ? Payez-vous vos apporteurs selon des contrats (prix, primes) ?
5. **Sondes** : avez-vous, ou envisagez-vous, des sondes de température ou de densité sur les cuves ? De quelle marque ?
6. **Laboratoire** : votre laboratoire fournit-il un fichier (CSV, tableur) en plus du PDF ?

## 8. Suivi

- 13/12/2026 : étude livrée.
- 13/12/2026 — **réponses de l'exploitation** (questionnaire intégré) :
  1. coûts : **pas pour l'instant** (lot B reporté) ;
  2. au chai : **téléphone et papier** (soigner les deux voies : « Ma journée » et les fiches imprimées) ;
  3. DAE / DSA : **oui, un brouillon** (C1, document expérimental) ;
  4. partenaires : **prestations à façon, apporteurs sous contrat, coopérative**, et **stockage pour d'autres sociétés, à activer seulement si nécessaire** (option désactivée par défaut) ;
  5. sondes : **non** (E2 écarté) ;
  6. laboratoire : **fichier CSV ou tableur fourni** (E1 retenu) ;
  7. priorité : **commencer par le lot A, le chai sur téléphone**.
- 13/12/2026 — **décisions sur le lot A** :
  - **0.106.0-alpha.1** : tableau de bord des fermentations (A4), plan de cave coloré par thème (A5), lecture en continu des codes QR (A2) ;
  - **« Ma journée » (A1)** dans une version suivante ; tâches retenues : opérations à réaliser (attribuées ou non attribuées, dues ou en retard), hygiène et maintenance, ouillages dus, relevés de fermentation manquants ;
  - **échantillons codés (A3) et import des fichiers CSV du laboratoire (E1)** ensemble dans la version d'après, à partir d'un fichier fictif ou anonymisé fourni par l'exploitation.
