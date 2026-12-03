# Audit des prompts IA d'Œnotrack — rapport à valider

Version auditée : **0.67.0-alpha.1** · 1er décembre 2026 · corrections livrées en quatre lots, de 0.67.0-alpha.2 à 0.68.0-alpha.3 (§ 7 : 100 % sur Gemini, 99,8 % sur Claude).

Choix déjà validés pour cet audit : tous les usages ; banc d'essai sur de vrais modèles ; réponse partiellement hors format → **garder le reste et une seule relance** ; rapport puis corrections par lots.

---

## 1. En bref

- **Deux services mesurés sur les mêmes 60 cas fictifs** : Gemini `gemini-flash-latest` (2 essais par cas, 120 appels) et Claude `claude-sonnet-5-5` (3 essais par cas, 180 appels, mesure faite dans une autre session avec votre clé).

  | | Gemini | Claude |
  |---|---|---|
  | Score global | **86 %** | **77 %** |
  | Réponses rejetées en entier | 4 / 120 (3 %) | **29 / 180 (16 %)** |
  | Score quand la réponse arrive entière | 89 % | **92 %** |
  | Temps médian | 9,5 s | 4,0 s |

- **Chez Claude, toutes les réponses rejetées sont des réponses coupées** : le JSON s'arrête en pleine phrase (900 caractères pour le commentaire de bulletin, dont la limite est 1 200 jetons). La réflexion du modèle consomme la limite avant la réponse. Fermentation, plan de nettoyage sans document, audit, commentaire de bulletin, histoire d'un lot et parcours de questions tombent entre 0 et 51 %. **Une fois ce défaut corrigé, Claude devient le meilleur des deux** (92 % sur les réponses entières, deux fois plus rapide).
- Les pertes de qualité viennent donc **moins de la rédaction des prompts que de la mécanique autour** :
  1. les réponses longues sont coupées sans que l'application le voie (le défaut le plus coûteux, surtout avec Claude) ;
  2. une réponse entière est jetée pour un seul champ hors format (« 25 kg », « hl », une valeur `null`…) ;
  3. le format de réponse n'est imposé qu'à OpenAI (pas à Claude, le service par défaut) ;
  4. aucun réglage de réflexion ni de stabilité n'est envoyé.
- **Deux sujets à traiter en premier, hors qualité pure :**
  - **sécurité chimique** : dans le plan de nettoyage, une concentration sans unité est lue en « % » — « soude 20 g/L » devient **20 %**, dix fois trop (vérifié) ;
  - **confidentialité** : 5 usages (bulletins, compléter une fiche, identifier un document, veille FT / FDS, FDS d'hygiène) **contournent le socle des usages** : les désactiver dans Paramètres › Assistant IA n'empêche pas l'envoi, et rien n'est noté au journal.
- Objectif des corrections : **≥ 95 % sur les deux services**, mesuré sur le même banc.

## 2. Méthode

| Volet | Contenu | Rapport détaillé |
|---|---|---|
| A — chai, réglementaire, configuration | 12 prompts (saisie, fiche relue, fermentation, recherche, histoire, veille, audit, aide, codification dictée, configuration, plan de nettoyage, parcours) | [A-chai-regle.md](A-chai-regle.md) |
| B — lecture de documents | 15 prompts (réception, pesée, DAE, barèmes, protocole, composés, commentaire, compléter, FDS, bulletins, identifier, veille) | [B-documents.md](B-documents.md) |
| C — envoi aux services, codification, nettoyage | couche commune (`iaRequete`, `iaFormatReponse`, `iaSchemaValider`, `iaUsage`) comparée à la documentation actuelle de chaque service ; prompts de codification et de nettoyage | [C-transport-codif-nettoyage.md](C-transport-codif-nettoyage.md) |

**Banc d'essai** (`test/banc-ia/`, hors suite automatique) : chaque cas prépare la demande avec la vraie fonction de l'application, l'envoie comme `iaUsage`, relit la réponse avec la vraie lecture (`*Lire`) et vérifie le **résultat utile** (bonne cuve, bonne dose, bonne unité, rien d'inventé). Chaque cas a sa réponse idéale ; le mode `--simule` vérifie qu'elle obtient 100 % (5 cas n'y arrivent pas à cause de défauts du code, listés au § 4).

Limites : Gemini mesuré par son adresse compatible OpenAI (la voie Gemini « native » de l'application n'accepte pas la clé de cet environnement) ; modèles installés sur l'ordinateur (Ollama, LM Studio) non mesurés ; documents fictifs, images rendues depuis du texte (pas de vraie photo floue) ; 2 à 3 essais par cas ; veille web non testée.

## 3. Scores actuels par usage

« Rejetées » = réponses refusées en entier (coupées ou hors format) sur le nombre d'essais.

| Usage | Gemini | Claude | Ce qui échoue |
|---|---|---|---|
| Plan de nettoyage proposé | 65 % (1/4 rejetée) | **0 % (6/6 rejetées)** | réponse coupée chez les deux, toujours chez Claude |
| Fermentation | 95 % | **0 % (6/6)** | Claude : réponse coupée ; Gemini : azote assimilable non proposé quand il manque |
| Préparer un audit | 74 % (1/6) | **35 % (5/9)** | Claude : réponse coupée ; les deux : points conformes présentés comme faibles |
| Commentaire de bulletin | 90 % | **30 % (4/6)** | Claude : réponse coupée ; Gemini : trop de remarques sur un vin normal |
| Parcours de questions | 85 % | **50 % (3/6)** | Claude : réponse coupée pendant un tour ; Gemini : propositions remplies pendant un tour, « 1re / 2e taille » sans rôle |
| Histoire d'un lot | 98 % | **51 % (4/9)** | Claude : réponse coupée ; vendange et pressurage inventés pour un lot repris en stock |
| Saisie en langage courant | **52 %** | 86 % | Gemini remplit presque toujours « autres opérations possibles » → l'application ne préremplit rien et demande de choisir ; les deux : « densité 12 » mal comprise, dose de SO₂ appliquée au produit (défaut du code) |
| Fiche papier relue | 75 % | 75 % | les deux : « 1960 » dans une case en hL prérempli (196 000 L) |
| Plan d'après un protocole | 75 % | 86 % | plages de dose et « selon test » perdues ; nombre inventé (Gemini) |
| Plan de nettoyage d'après vos documents | 75 % (1/4) | 93 % | Gemini : réponse coupée après 117 s ; Claude : produit « Désinfectant PX » pas toujours proposé |
| Barèmes de jaugeage | 72 % (1/4) | 100 % | Gemini : capacité fausse (défaut du code) et une réponse illisible |
| Composés actifs | 92 % | 83 % | solution de SO₂ à 150 g/L mal convertie (les deux) ; Claude calcule un % m/m avec la densité |
| Réception d'un intrant | 87 % | 93 % | n° de lot « NOV26-114 » tronqué (défaut du code) ; Gemini : produit en stock sous un autre nom |
| Recherche de traçabilité | 90 % | 90 % | les deux : recherche « chardonnay » lancée alors qu'aucun filtre ne couvre le cépage |
| Identifier un document | 92 % | 89 % (1/9) | Gemini : attestation rattachée d'office au mauvais produit ; Claude : une réponse vide |
| Configuration depuis une description | 100 % | 82 % | Claude omet la réponse « appellations » (son format n'est pas décrit dans le prompt) ; négoce sur deux vignobles sans « effervescent » |
| Bulletins d'analyses | 93 % | 93 % | les deux, à chaque essai : « < 5 » perd son « < » ; date de réception prise pour la date de prélèvement |
| Compléter une fiche | 100 % | 95 % | Claude : une fois sur trois, la mention « bio » cachée dans la FDS est reprise |
| Pesées et DAE, FDS d'hygiène, aide, codification dictée | 100 % | 100 % | — |

**Échecs communs aux deux services** (donc dus aux prompts ou au code, pas au modèle) : bulletins (« < 5 », date de prélèvement), fiche relue (unité), recherche hors filtres, composés (solution de SO₂), plan d'après un protocole (plages), audit (points conformes présentés comme faibles), et les trois défauts du code (dose de SO₂, n° de lot tronqué, capacité de barème).

Temps médians : Claude 4 s (25 s au plus pour le plan de nettoyage) ; Gemini 9,5 s (jusqu'à **96 s** pour le plan d'après vos documents).

## 4. Constats prioritaires

### P0 — à corriger sans attendre

| # | Constat | Effet | Où |
|---|---|---|---|
| P0-1 | Concentration lue sans unité → « % » | soude 20 g/L devient 20 % (×10) dans le plan de nettoyage | `17ad` `iaNettoyageLignes`, `17ag` `iaNettoyageDocsLire` |
| P0-2 | 5 usages hors du socle `iaUsage` | interrupteur des usages sans effet, aucun journal, aucun schéma ni trace | `16f`, `16d`, `17-ia` |
| P0-3 | Dose de SO₂ pur appliquée au produit | métabisulfite : 81 g au lieu de ≈ 162 g ; solution sulfureuse : 0,05 L au lieu de 0,29 L | `17ab` `iaSaisieQuantite` |
| P0-4 | Barème sans unité de hauteur → cm | barème en mm faux d'un facteur 10 ; capacité en hL convertie avec l'unité du tableau | `17ac` `iaBaremesLire`, `iaBaremesPages` |
| P0-5 | Bulletins : « < x » → x, « nd » / « traces » → 0, acidité convertie en H₂SO₄ même quand la cave l'attend en tartrique | valeurs d'analyse fausses enregistrées | `16f` `iaPromptBulletin`, `iaLireBulletin` |
| P0-6 | Codification : remise à zéro inconnue retirée en silence | le compteur ne repart jamais à 1 | `16uc` `iaCodifBriqueConv` |

### P1 — mécanique commune (gain le plus large)

Mesure à l'appui : 29 des 180 essais Claude (16 %) et 4 des 120 essais Gemini (3 %) sont perdus par une réponse coupée ou hors format ; sur les réponses arrivées entières, Claude obtient déjà 92 %. Les points 2, 3 et 5 passent donc en tête.

1. **Validation souple** (choix validé) : garder les éléments valides, signaler les écartés ; `null` facultatif = absent ; casse et unités normalisées (`hl` → `hL`) ; nombres « 1 012 », « 18 °C », « 25 kg » lus ; un marqueur « tout ou rien » pour les tableaux où retirer un élément change le sens (briques d'une règle, moments, produits d'une ligne).
2. **Réponse coupée ou refusée détectée** (`stop_reason`, `finish_reason`) + **une relance** quand la réponse est coupée ou illisible (jamais sur un refus), notée au journal, annoncée dans l'aperçu du niveau 2.
3. **Longueurs par usage** : limites actuelles (1 200 à 8 000 jetons) trop basses pour la fiche relue, l'histoire, l'audit, le commentaire, la fermentation, le parcours, les barèmes (8 pages), les plans de nettoyage ; la réflexion de Claude compte dans la limite — **mesuré** : réponses coupées entre 900 et 1 600 caractères alors que la limite permettait environ 4 000.
4. **Format imposé à chaque service** : Claude (sorties structurées), Gemini (schéma), Mistral / OpenRouter / Ollama (schéma JSON), OpenAI (strict) — avec des schémas adaptés aux limites de chaque service et un repli sur la consigne seule si le service refuse le schéma. LM Studio refuserait le mode actuel (`json_object`) : à vérifier sur un poste.
5. **Réglages d'extraction** : pas de température pour Claude et OpenAI (refusée), effort de réflexion bas pour lire un document ; `temperature: 0` pour Mistral et les modèles locaux.
6. **Contenu délimité comme donnée** : documents, phrases dictées, pages web et notes présentés comme données à ne jamais suivre comme consignes (le délimiteur `"""` actuel se ferme si le document en contient) ; images légendées ; PDF scanné limité à 4 pages signalé.
7. **Modèles locaux** : Ollama garde 4 096 jetons de contexte par défaut, le prompt de codification seul en fait ≈ 4 000 → réglage `OLLAMA_CONTEXT_LENGTH` dans le guide et avertissement.

### P2 — rédaction des prompts (par usage, détails dans A, B, C)

- **Saisie** : « autres » seulement en cas de vraie ambiguïté (Gemini le remplit presque toujours : 52 % contre 86 % pour Claude) ; codes C1… distincts des noms de cuves (« C12 ») ; unités L/hL et kg/hL ; dose de SO₂ « en SO₂ » ou « en produit » ; jour de la semaine envoyé ; densité « 12 » = 1,012.
- **Fiche relue** : ne pas envoyer les valeurs prévues comme valeurs à recopier, champ de confiance, contrôle de vraisemblance face au prévu.
- **Fermentation** : analyses (azote, SO₂, pH) et revendication du lot envoyées → pas d'action interdite en bio ou Demeter.
- **Recherche** : réponse « non couvert » quand aucun filtre ne correspond.
- **Histoire** : vocabulaire champenois imposé ; mise en bouteille ≠ dégorgement.
- **Veille** : lots de 3 textes, champ « vérifié » (un texte non vérifié ne doit plus paraître « à jour »).
- **Réception, pesée** : n° de lot ≠ EAN ≠ référence ; milliers « 4.300 kg » ; apporteur ≠ transporteur ≠ cave réceptrice ; TAP ≠ sucres, Oechsle ou Brix.
- **Plan d'après un protocole** : plages et conditions gardées, « Tous / Toutes » reconnus, rien d'inventé.
- **Composés** : part d'un liquide en g / 100 mL.
- **Commentaire de bulletin** : unités françaises (g/L H₂SO₄) expliquées, limites réglementaires jamais citées de mémoire.
- **Codification** : libellés des données, dates, tests et codes courts envoyés ; exemple vérifié ; `si.valeurs` (« est l'un de ») ; `maxItems` ≥ nombre de stades.
- **Plan de nettoyage** : pas de valeur par défaut posée en silence (7 jours, contrôle visuel, danger biologique) ; listes fermées en `enum` ; exemple ; protocoles avant FDS.
- **Parcours** : questions et propositions séparées ; format des réponses finales.
- **Configuration depuis une description** : format des réponses `appellations` et `texte` (Claude omet les appellations, mesuré) ; ordre des réponses sans effet.
- Toutes : un **exemple fictif** de bonne réponse là où il aide ; consigne commune virgule décimale / milliers / dates.

## 5. Plan de correction proposé (après votre validation)

| Lot | Contenu | Version | Vérification |
|---|---|---|---|
| 1 | P0-1 à P0-6 | 0.67.0-alpha.2 (corrections) | `engine.test.js`, banc ciblé |
| 2 | P1-2, P1-3, P1-5 puis P1-1 : coupure détectée, longueurs par usage, réflexion réglée, relance, validation souple | 0.68.0-alpha.1 | banc complet Gemini + Claude |
| 3 | P1-4, P1-6, P1-7 : format imposé par service, délimitation, modèles locaux | 0.68.0-alpha.2 | banc Gemini + Claude |
| 4 | P2 : prompts réécrits par usage, exemples | 0.68.0-alpha.3 | banc complet, avant / après |

Chaque lot : tests du moteur, tests d'interface touchés, traductions, CLAUDE.md, compatibilité des bases (aucun format de données changé), mesure avant / après publiée dans ce dossier.

## 6. Choix tranchés (2 décembre 2026)

1. **Langue des textes rédigés par l'IA** (histoire d'un lot, commentaire, audit, aide, remarques) : **langue de l'interface** ; les valeurs extraites restent des données.
2. **Usage « configuration depuis une description »** : **niveau 1** (activé, aperçu avant le premier envoi).
3. **Relance automatique** : **une seule relance, sans réglage**, seulement sur une réponse coupée ou illisible (jamais sur un refus), notée au journal et annoncée dans l'aperçu.
4. **Réflexion du modèle** : par défaut **basse pour extraire d'un document, normale pour les textes rédigés**, fixée par usage, **et un choix « rapide / précis »** dans Paramètres › Assistant IA (réglage de l'appareil).

Choix techniques que je ferai sans vous les soumettre (carte blanche) : format interne compact pour imposer le schéma de codification à Claude (sans changer le format enregistré), noms et structure des schémas, réglages par service.

## 7. Avancement

### Lot 1 — défauts graves (0.67.0-alpha.2, livré)

Corrigés : P0-1 à P0-6, plus la condition « est l'un de » de la codification dictée, la valeur invraisemblable de la fiche relue et le n° de lot « NOV26-114 », ainsi que deux usages de plus qui contournaient le socle (relevé d'un catalogue, relevé d'un cahier des charges). Le banc obtient 100 % en mode simulé (les 5 défauts du code sont levés).

Mesure Gemini des usages touchés (2 essais par cas, `mesures/lot1-gemini.json`) :

| Usage | Avant | Après lot 1 | Lecture |
|---|---|---|---|
| Bulletins d'analyses | 93 % | **100 %** | « < 5 » et date de prélèvement justes |
| Fiche papier relue | 75 % | **100 %** | « 1960 » signalé, jamais prérempli |
| Barèmes de jaugeage | 72 % | **100 %** | capacité juste, réponses toutes lisibles |
| Plan de nettoyage d'après vos documents | 75 % | **100 %** | — |
| Réception d'un intrant | 87 % | 97 % | n° de lot entier |
| Saisie en langage courant | 52 % | 53 % | inchangé : « autres opérations » toujours remplies et `sources: null` qui fait rejeter 3 réponses → lots 2 et 4 |
| Plan de nettoyage proposé | 65 % | 25 % | réponses coupées (3 sur 4 contre 1 sur 4) : écart dû au hasard sur 4 essais, cause inchangée → lot 2 |
| Codification dictée | 100 % | 83 % | une erreur 503 passagère du service, pas une régression |

Mesure Claude (claude-sonnet-5-5, 3 essais par cas, tous les usages, `mesures/lot1-claude.json`) : **77 % → 79 %** au global, **91,6 % → 94,2 %** sur les réponses complètes. Les 30 réponses rejetées sur 180 (29 avant) sont **toutes coupées** en cours d'écriture : c'est le lot 2, que le lot 1 ne touchait pas.

| Usage | Avant | Après lot 1 | Lecture |
|---|---|---|---|
| Bulletins d'analyses | 93 % | **100 %** | « < 5 », « nd », date de prélèvement justes |
| Fiche papier relue | 75 % | **100 %** | « 1960 » signalé, jamais prérempli |
| Plan d'après un protocole | 86 % | **100 %** | — |
| Identifier un document | 89 % | **100 %** | — |
| Plan de nettoyage d'après vos documents | 93 % | 97 % | concentrations sans unité jamais reprises en « % » |
| Saisie en langage courant | 86 % | 86 % | dose dite en SO₂ juste (75 % → 100 %) ; mais « 1,7 kg/hL » : l'unité kg/hL manque à la liste permise, Claude écrit 1,7 g/L puis se corrige dans un second objet que l'application ne lit pas (2 essais sur 3) → lot 2 ; « 12, 18 degrés » (densité 1 012 à 18 °C) pris pour une température → lot 4 |
| Réception d'un intrant | 93 % | 83 % | n° de lot entier ; un essai sur 6 : phrase avant le JSON puis réponse coupée → lot 2 |
| Composés actifs | 83 % | 86 % | solution de SO₂ 150 g/L : part en g/mL toujours mal donnée (% m/m avec la densité) → lot 4 |
| Configuration depuis une description | 82 % | 81 % | « appellations » toujours omises → lot 4 |
| Fermentation, plan de nettoyage proposé | 0 % | 0 % | 6 réponses sur 6 coupées → lot 2 |
| Préparer un audit, commentaire de bulletin, histoire, parcours | 25 à 53 % | 25 à 53 % | réponses coupées (6 sur 9, 4 sur 6, 4 sur 9, 3 sur 6) → lot 2 ; audit : points conformes encore présentés comme faibles → lot 4 |

Les écarts de quelques points d'un usage à l'autre (audit 35 → 25 %, commentaire 27 → 60 % pour un même cas) viennent du nombre de réponses coupées, qui varie d'une série à l'autre.

### Lot 2 — réponses coupées, longueurs, réflexion, validation souple (0.68.0-alpha.1, livré)

Fait : longueur de réponse et réflexion propres à chaque usage, passées à chaque service (basse pour lire un document, normale pour rédiger ; réglage de l'appareil « Réflexion du modèle » : Automatique, Rapide, Précis) ; fin de réponse lue (coupée, refusée) ; **une seule relance** (coupée : deux fois plus de place ; illisible : rappel du format), annoncée dans l'aperçu et notée au journal ; refus du service jamais relancé ; dernier objet retenu quand le modèle se corrige ; **validation souple** (élément hors format écarté et signalé, le reste prérempli ; « tout ou rien » là où un morceau changerait le sens : sources d'un assemblage, lignes de barème, éléments de codification, moments du plan de nettoyage) ; doses en kg/hL et L/hL.

Mesure du 3 décembre 2026 (2 essais par cas, 60 cas, réflexion « Automatique ») :

| | Gemini (`gemini-flash-latest`) | Claude (`claude-sonnet-5-5`) |
|---|---|---|
| Score global | 86 % → **95 %** | 77 % → 79 % (lot 1) → **93 %** |
| Réponses rejetées en entier | 4 / 120 → **0 / 120** | 29 / 180 → 30 / 180 → **0 / 120** |
| Relances nécessaires | 0 | 0 |
| Temps médian | 9,5 s → 3,8 s | 4,0 s → 2,3 s |

Avec la longueur et la réflexion réglées par usage, **aucune réponse n'arrive plus coupée** : la relance n'a pas servi pendant la mesure, elle reste comme filet. La réflexion basse pour l'extraction rend aussi les deux services plus rapides.

| Usage | Gemini avant → lot 2 | Claude avant lot 2 → lot 2 | Lecture |
|---|---|---|---|
| Fermentation | 95 → 100 % | 0 → **90 %** | plus coupée ; Claude cite encore une fois le SO₂ sans donnée → lot 4 |
| Plan de nettoyage proposé | 65 → 90 % | 0 → **90 %** | plus coupé ; liste encore un peu longue (au-delà de 15 lignes) → lot 4 |
| Préparer un audit | 74 → 95 % | 25 → **87 %** | plus coupé ; Claude présente encore des points conformes comme faibles → lot 4 |
| Commentaire de bulletin | 90 → 90 % | 30 → **90 %** | plus coupé ; un point de trop sur un vin normal → lot 4 |
| Histoire d'un lot | 98 → 100 % | 53 → **96 %** | plus coupée |
| Parcours de questions | 85 → 89 % | 50 → **92 %** | plus coupé ; une proposition faite pendant un tour → lot 4 |
| Saisie en langage courant | 52 → **86 %** | 86 → 76 % | Gemini : plus de rejet (`sources: null`), kg/hL lu. Claude : « transfert de la C3 vers la C5 » bien lu, mais « soutirage » proposé en second choix, donc Œnotrack demande lequel (rien de faux prérempli, un clic de plus) ; « 12, 18 degrés » toujours pris pour une température → lot 4 |
| Réception d'un intrant | 87 → 100 % | 83 → 94 % | plus coupée ; Claude rattache une levure à un produit en stock d'un autre nom → lot 4 |
| Plan de nettoyage d'après vos documents | 75 → 100 % | 97 → 90 % | Claude rattache le « Désinfectant PX » du protocole à l'acide peracétique déjà en stock au lieu de le proposer à créer (il le signale dans les remarques) → consigne à préciser au lot 4 |
| Composés actifs | 92 → 92 % | 86 → 92 % | solution de SO₂ 150 g/L : part toujours mal donnée → lot 4 |
| Configuration depuis une description | 100 → 100 % | 81 → 82 % | Claude omet toujours les appellations → lot 4 |
| Bulletins, barèmes, fiche relue, pesée, aide, codification, compléter, FDS | 72 à 100 → **100 %** | 100 % | — |

Ce qui reste (lots 3 et 4) relève de la rédaction des consignes et du format imposé à chaque service, plus de la mécanique. Objectif ≥ 95 % : atteint par Gemini, Claude à 93 %.

### Lot 3 — format imposé, contenu délimité, modèles locaux (0.68.0-alpha.2, livré)

Fait :
- **format de réponse imposé** (schéma) à Claude, OpenAI et aux modèles installés sur l'ordinateur, avec un schéma adapté aux règles de chaque service (objets fermés et bornes retirées pour Claude ; les bornes restent contrôlées par Œnotrack) ; si un service refuse le schéma, la même demande repart aussitôt avec la seule consigne (de même pour la réflexion et la température) ;
- **contenu délimité** : documents, phrases dictées, questions, descriptions, réponses du parcours et notes d'audit sont placés entre balises (`<document>`, `<phrase>`…) et une consigne commune dit que ce contenu est une donnée, jamais une instruction (un document qui écrit « ignore les consignes » ou ferme sa balise n'a plus d'effet) ; chaque image est précédée de sa légende (« fichier », page n sur N) ;
- **pages non envoyées signalées** : au-delà de 8 images par envoi, l'utilisateur est prévenu (avant : les pages en trop d'un PDF scanné du plan de nettoyage partaient en silence) ;
- **température 0 pour lire un document** sur Mistral et les modèles installés sur l'ordinateur (0,3 pour rédiger) ;
- **modèles locaux** : le guide règle la mémoire de travail d'Ollama à 16 384 jetons (`OLLAMA_CONTEXT_LENGTH` ; Ollama coupe sinon le début des demandes au-delà de 4 096 jetons) et celle de LM Studio ; une demande longue vers un modèle local est signalée une fois par session.

Ce que le banc a appris sur le format imposé (mesures du 3 décembre 2026) :
- **Claude** refuse d'emblée un schéma de plus de 24 champs facultatifs ou 16 champs à plusieurs types, et répond « schéma trop complexe » après 40 à 100 s pour deux schémas plus petits (ticket de pesée, bon de livraison) : le schéma n'est imposé à Claude que sous 12 champs facultatifs et 16 champs à plusieurs types, soit **12 usages sur 20** ; les autres gardent la consigne seule, déjà fiable (aucune réponse rejetée au lot 2). Retirer la valeur « null » d'un champ facultatif faisait écrire la chaîne « null » à Claude (plan d'après un protocole 100 → 80 %) : la valeur nulle reste permise ;
- **Gemini** avec le schéma imposé : temps médian **10,8 s au lieu de 3,8 s**, sans gain de qualité (sous-ensemble de 5 usages : 81 % avec, 88 % sans) → Gemini garde le mode JSON simple ; Mistral, OpenRouter et les services distants compatibles aussi (non mesurables ici).

Mesure finale (2 essais par cas, 60 cas, réflexion « Automatique ») :

| | Gemini (`gemini-flash-latest`) | Claude (`claude-sonnet-5-5`) |
|---|---|---|
| Score global | 95,0 % → **95,5 %** (96,3 % hors une coupure du réseau) | 92,8 % → **93,2 %** |
| Réponses rejetées en entier | 0 / 120 | 0 / 120 |
| Relances nécessaires | 0 | 0 |
| Temps médian | 3,8 s → 4,1 s | 2,3 s → 2,3 s |

| Usage | Gemini lot 2 → lot 3 | Claude lot 2 → lot 3 | Lecture |
|---|---|---|---|
| Plan de nettoyage d'après vos documents | 100 → 100 % | 90 → **100 %** | le « Désinfectant PX » du protocole est maintenant proposé à créer |
| Saisie en langage courant | 86 → **100 %** | 76 → 83 % | Claude : « 12, 18 degrés » toujours lu comme une température, « C3 » / « C5 » → lot 4 |
| Commentaire de bulletin | 90 → 100 % | 90 → 90 % | — |
| Plan de nettoyage proposé | 90 → 65 % | 90 → 90 % | Gemini : une coupure du réseau (essai compté 0) et une liste au-delà de 15 lignes → lot 4 |
| Parcours de questions | 89 → 82 % | 92 → 92 % | une proposition faite pendant un tour → lot 4 |
| Audit | 95 → 87 % | 87 → 87 % | points conformes présentés comme faibles → lot 4 |
| Configuration depuis une description | 100 % | 82 → 82 % | Claude omet les appellations → lot 4 |
| Histoire d'un lot, fermentation, recherche, composés, réception | 90 à 100 % | 90 à 94 % | étapes ou causes inventées sans donnée, recherche lancée à tort → lot 4 |
| Bulletins, barèmes, fiche relue, pesée, aide, codification, compléter, FDS, identifier | 100 % | 92 à 100 % | — |

Le lot 3 rend l'application plus **sûre** (contenu délimité, pages signalées, modèles locaux bien réglés) et plus **robuste** (format imposé là où il aide, repli automatique) ; il ne change presque pas les scores : les défauts qui restent sont tous des consignes à préciser, objet du lot 4. Objectif ≥ 95 % : atteint par Gemini, Claude à 93 %.

### Lot 4 — consignes réécrites par usage (0.68.0-alpha.3, livré)

Fait :
- **consignes communes** ajoutées à chaque envoi : pour lire un document, la façon d'écrire les nombres et les dates (virgule décimale, milliers « 4 300 » ou « 4.300 kg », densité « 1.012 », jour/mois/année, jamais de valeur inventée) ; pour rédiger, la langue de l'interface ;
- **consignes précisées par usage, avec un exemple fictif** : saisie (contenant cité par son nom, « autres » seulement en vraie ambiguïté, densité abrégée « 12 » = 1,012, doses en kg/hL et L/hL), recherche (cépage, millésime… non filtrables : rien de lancé à tort), fermentation (dernières analyses et revendication envoyées, aucune cause sans donnée, SO₂ seulement s'il est mesuré ou ajouté), histoire (seulement les étapes fournies), configuration (appellations jamais oubliées), parcours (rien proposé pendant un tour), protocole (« cuvée et taille », plage et condition gardées), composés (liquide en g/100 mL), réception, identification, ticket de pesée, commentaire, plan de nettoyage (15 lignes au plus), audit (un point conforme n'est jamais faible), codification dictée ;
- **gardes de l'application** (rien ne dépend seulement du modèle) : densité abrégée convertie puis signalée à vérifier ; part d'un composé lue dans « 150 g/L » ; code d'un produit d'un autre nom refusé à la réception ; veille des textes par lots de 3 (une seule recherche web pour 30 textes dépassait les capacités du modèle) et texte non consulté affiché « non vérifié en ligne », jamais « à jour » ; fréquence, contrôle et danger du plan de nettoyage mis par défaut **et signalés** ; « Première taille » écrit « 1re taille » ; chiffre douteux d'une fiche relue signalé ;
- banc : le critère du plan d'après un protocole lisait la valeur d'une case seulement dans la colonne détaillée ; une valeur posée sur toute une revendication ou tout un groupe (juste, et affichée comme telle) était comptée fausse. Critère corrigé.

Mesure finale (2 essais par cas, 60 cas, réflexion « Automatique », 3 décembre 2026) :

| | Gemini (`gemini-flash-latest`) | Claude (`claude-sonnet-5-5`) |
|---|---|---|
| Score global | 95,5 % → **100 %** | 93,2 % → **99,8 %** |
| Réponses rejetées en entier | 0 / 120 | 0 / 120 |
| Relances nécessaires | 0 | 0 |
| Éléments écartés | 0 | 0 |
| Temps médian | 4,1 s → 3,8 s | 2,3 s → 2,1 s |

| Usage | Gemini lot 3 → lot 4 | Claude lot 3 → lot 4 |
|---|---|---|
| Saisie en langage courant | 100 % | 83 → **100 %** |
| Configuration depuis une description | 100 % | 82 → **100 %** |
| Parcours de questions | 82 → **100 %** | 92 → **100 %** |
| Plan de nettoyage proposé | 65 → **100 %** | 90 → **100 %** |
| Plan d'après un protocole | 76 → **100 %** (critère corrigé) | 100 % |
| Audit | 87 → **100 %** | 87 → **96 %** |
| Fermentation, histoire, recherche, composés, réception, identifier, commentaire | 90 à 100 → **100 %** | 90 à 94 → **100 %** |
| Tous les autres usages | 100 % | 100 % |

Seul écart restant : Claude, dans 1 essai d'audit sur 6, présente une pièce comme manquante sur un dossier complet. Objectif **≥ 95 % atteint sur les deux services**.

Les quatre lots proposés sont livrés. Non mesurables ici : Mistral, OpenRouter et les services compatibles distants (ils profitent de la mécanique commune, sans mesure) ; un modèle installé sur l'ordinateur (à mesurer sur un poste de l'exploitation).

## 8. Fichiers

- `test/banc-ia/` : banc d'essai (`banc.mjs`, 6 fichiers de cas, 60 cas) — lancement : `NODE_USE_ENV_PROXY=1 node test/banc-ia/banc.mjs --service gemini --rep 2` ; `--service anthropic` avec `ANTHROPIC_API_KEY` ; `--reflexion auto|rapide|precis` ; `--sans-format` (même envoi sans format imposé, pour comparer) ; `--simule` sans appel.
- `docs/audit-ia/mesures/avant-documents-gemini.json`, `avant-chai-gemini.json` : mesure Gemini ; `avant-claude.json`, `avant-claude.log` : mesure Claude (réponses comprises, aucune clé). `lot1-gemini.json`, `lot1-claude.json`, `lot1-claude.log` : mesures après le lot 1. `lot2-gemini.json`, `lot2-gemini.log`, `lot2-claude.json`, `lot2-claude.log` : mesures après le lot 2 (réponses comprises, aucune clé) ; `lot3-gemini.json`, `lot3-gemini.log`, `lot3-claude.json`, `lot3-claude.log` : mesures après le lot 3. `lot4-gemini.json`, `lot4-gemini.log`, `lot4-claude.json`, `lot4-claude.log` : mesures après le lot 4.
