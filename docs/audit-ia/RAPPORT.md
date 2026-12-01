# Audit des prompts IA d'Œnotrack — rapport à valider

Version auditée : **0.67.0-alpha.1** · 1er décembre 2026 · aucune correction appliquée (rapport d'abord, choix validé).

Choix déjà validés pour cet audit : tous les usages ; banc d'essai sur de vrais modèles ; réponse partiellement hors format → **garder le reste et une seule relance** ; rapport puis corrections par lots.

---

## 1. En bref

- **Score actuel mesuré : 86 %** sur 60 cas fictifs × 2 essais (120 appels réels à Gemini `gemini-flash-latest`). Six usages sont à 100 %, la saisie en langage courant est à **52 %**.
- Les pertes de qualité viennent **moins de la rédaction des prompts que de la mécanique autour** :
  1. une réponse entière est jetée pour un seul champ hors format (« 25 kg », « hl », une valeur `null`…) ;
  2. les réponses longues sont coupées sans que l'application le voie ;
  3. le format de réponse n'est imposé qu'à OpenAI (pas à Claude, le service par défaut) ;
  4. aucun réglage de stabilité (température, effort de réflexion) n'est envoyé.
- **Deux sujets à traiter en premier, hors qualité pure :**
  - **sécurité chimique** : dans le plan de nettoyage, une concentration sans unité est lue en « % » — « soude 20 g/L » devient **20 %**, dix fois trop (vérifié) ;
  - **confidentialité** : 5 usages (bulletins, compléter une fiche, identifier un document, veille FT / FDS, FDS d'hygiène) **contournent le socle des usages** : les désactiver dans Paramètres › Assistant IA n'empêche pas l'envoi, et rien n'est noté au journal.
- Gain attendu des corrections : nous visons **≥ 95 %** sur le même banc, puis la même mesure avec Claude (clé à ajouter dans une nouvelle session).

## 2. Méthode

| Volet | Contenu | Rapport détaillé |
|---|---|---|
| A — chai, réglementaire, configuration | 12 prompts (saisie, fiche relue, fermentation, recherche, histoire, veille, audit, aide, codification dictée, configuration, plan de nettoyage, parcours) | [A-chai-regle.md](A-chai-regle.md) |
| B — lecture de documents | 15 prompts (réception, pesée, DAE, barèmes, protocole, composés, commentaire, compléter, FDS, bulletins, identifier, veille) | [B-documents.md](B-documents.md) |
| C — envoi aux services, codification, nettoyage | couche commune (`iaRequete`, `iaFormatReponse`, `iaSchemaValider`, `iaUsage`) comparée à la documentation actuelle de chaque service ; prompts de codification et de nettoyage | [C-transport-codif-nettoyage.md](C-transport-codif-nettoyage.md) |

**Banc d'essai** (`test/banc-ia/`, hors suite automatique) : chaque cas prépare la demande avec la vraie fonction de l'application, l'envoie comme `iaUsage`, relit la réponse avec la vraie lecture (`*Lire`) et vérifie le **résultat utile** (bonne cuve, bonne dose, bonne unité, rien d'inventé). Chaque cas a sa réponse idéale ; le mode `--simule` vérifie qu'elle obtient 100 % (5 cas n'y arrivent pas à cause de défauts du code, listés au § 4).

Limites : un seul service mesuré (Gemini par son adresse compatible OpenAI — la voie Gemini « native » de l'application n'accepte pas la clé de cet environnement) ; Claude non mesuré (clé absente de cette session) ; modèles installés sur l'ordinateur (Ollama, LM Studio) non mesurés ; documents fictifs, images rendues depuis du texte (pas de vraie photo floue) ; 2 essais par cas ; veille web non testée.

## 3. Scores actuels par usage (Gemini, 2 essais par cas)

| Usage | Score | Cas | Ce qui échoue |
|---|---|---|---|
| Saisie en langage courant | **52 %** | 6 | le modèle remplit presque toujours « autres opérations possibles » → l'application ne préremplit rien et demande de choisir ; « densité 12 » mal comprise ; dose de SO₂ appliquée au produit |
| Plan de nettoyage proposé | 65 % | 2 | réponse coupée (« lignes : obligatoire ») |
| Barèmes de jaugeage | 72 % | 2 | capacité fausse (défaut du code) ; une réponse illisible |
| Préparer un audit | 74 % | 3 | points conformes présentés comme faibles |
| Plan d'après un protocole | 75 % | 2 | plages de dose et « selon test » perdues ; nombre inventé |
| Fiche papier relue | 75 % | 2 | « 1960 » dans une case en hL prérempli (196 000 L) |
| Plan de nettoyage d'après vos documents | 75 % | 2 | réponse coupée après 117 s |
| Parcours de questions | 85 % | 2 | propositions remplies pendant un tour ; « 1re / 2e taille » sans rôle |
| Réception d'un intrant | 87 % | 2 | n° de lot « NOV26-114 » tronqué (code) ; produit en stock sous un autre nom |
| Commentaire de bulletin | 90 % | 2 | trop de remarques sur un vin normal |
| Recherche de traçabilité | 90 % | 5 | recherche « chardonnay » lancée alors qu'aucun filtre ne couvre le cépage |
| Identifier un document | 92 % | 3 | attestation rattachée d'office au mauvais produit |
| Composés actifs | 92 % | 3 | solution de SO₂ à 150 g/L mal convertie |
| Bulletins d'analyses | 93 % | 3 | « < 5 » perd son « < » ; date de réception prise pour la date de prélèvement |
| Fermentation | 95 % | 2 | azote assimilable non proposé quand il manque |
| Histoire d'un lot | 98 % | 3 | revendication BIO non citée |
| Pesées et DAE, compléter une fiche, FDS d'hygiène, configuration, aide, codification dictée | 100 % | 16 | — |

Temps médians : 2 à 15 s pour la plupart ; 42 s (plan de nettoyage) et **96 s** (plan d'après vos documents).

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

1. **Validation souple** (choix validé) : garder les éléments valides, signaler les écartés ; `null` facultatif = absent ; casse et unités normalisées (`hl` → `hL`) ; nombres « 1 012 », « 18 °C », « 25 kg » lus ; un marqueur « tout ou rien » pour les tableaux où retirer un élément change le sens (briques d'une règle, moments, produits d'une ligne).
2. **Réponse coupée ou refusée détectée** (`stop_reason`, `finish_reason`) + **une relance** quand la réponse est coupée ou illisible (jamais sur un refus), notée au journal, annoncée dans l'aperçu du niveau 2.
3. **Longueurs par usage** : limites actuelles (1 600 à 8 000 jetons) trop basses pour la fiche relue, l'histoire, l'audit, les barèmes (8 pages), les plans de nettoyage ; la réflexion de Claude compte dans la limite.
4. **Format imposé à chaque service** : Claude (sorties structurées), Gemini (schéma), Mistral / OpenRouter / Ollama (schéma JSON), OpenAI (strict) — avec des schémas adaptés aux limites de chaque service et un repli sur la consigne seule si le service refuse le schéma. LM Studio refuserait le mode actuel (`json_object`) : à vérifier sur un poste.
5. **Réglages d'extraction** : pas de température pour Claude et OpenAI (refusée), effort de réflexion bas pour lire un document ; `temperature: 0` pour Mistral et les modèles locaux.
6. **Contenu délimité comme donnée** : documents, phrases dictées, pages web et notes présentés comme données à ne jamais suivre comme consignes (le délimiteur `"""` actuel se ferme si le document en contient) ; images légendées ; PDF scanné limité à 4 pages signalé.
7. **Modèles locaux** : Ollama garde 4 096 jetons de contexte par défaut, le prompt de codification seul en fait ≈ 4 000 → réglage `OLLAMA_CONTEXT_LENGTH` dans le guide et avertissement.

### P2 — rédaction des prompts (par usage, détails dans A, B, C)

- **Saisie** : « autres » seulement en cas de vraie ambiguïté ; codes C1… distincts des noms de cuves (« C12 ») ; unités L/hL et kg/hL ; dose de SO₂ « en SO₂ » ou « en produit » ; jour de la semaine envoyé ; densité « 12 » = 1,012.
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
- **Configuration depuis une description** : format des réponses `appellations` et `texte` ; ordre des réponses sans effet.
- Toutes : un **exemple fictif** de bonne réponse là où il aide ; consigne commune virgule décimale / milliers / dates.

## 5. Plan de correction proposé (après votre validation)

| Lot | Contenu | Version | Vérification |
|---|---|---|---|
| 1 | P0-1 à P0-6 | 0.67.0-alpha.2 (corrections) | `engine.test.js`, banc ciblé |
| 2 | P1-1 et P1-2 : validation souple, coupure, relance | 0.68.0-alpha.1 | banc complet Gemini |
| 3 | P1-3 à P1-7 : longueurs, format imposé par service, réglages, délimitation, modèles locaux | 0.68.0-alpha.2 | banc Gemini + Claude (nouvelle session) |
| 4 | P2 : prompts réécrits par usage, exemples | 0.68.0-alpha.3 | banc complet, avant / après |

Chaque lot : tests du moteur, tests d'interface touchés, traductions, CLAUDE.md, compatibilité des bases (aucun format de données changé), mesure avant / après publiée dans ce dossier.

## 6. Choix à trancher

1. **Langue des textes rédigés par l'IA** (histoire d'un lot, commentaire, audit, aide, remarques) : toujours en français (comme aujourd'hui, sauf fermentation et histoire), ou **dans la langue de l'interface** (recommandé : cohérent avec les 6 langues de l'application ; les valeurs extraites restent des données) ?
2. **Usage « configuration depuis une description »** : aujourd'hui niveau 0 (activé par défaut, sans aperçu) alors que la description porte sur l'exploitation. Le passer au **niveau 1** (activé, aperçu au premier envoi — recommandé) ou au niveau 2 ?
3. **Relance automatique** : elle double le coût d'une demande ratée. La limiter aux réponses coupées ou illisibles (recommandé, choix déjà validé) ou ajouter un réglage par appareil pour la couper ?
4. **Délais** : 96 s pour le plan d'après vos documents. Proposer par défaut un modèle plus rapide pour ces usages longs (effort de réflexion bas), au prix d'un peu de finesse ?

Choix techniques que je ferai sans vous les soumettre (carte blanche) : format interne compact pour imposer le schéma de codification à Claude (sans changer le format enregistré), noms et structure des schémas, réglages par service.

## 7. Fichiers

- `test/banc-ia/` : banc d'essai (`banc.mjs`, 6 fichiers de cas, 60 cas) — lancement : `NODE_USE_ENV_PROXY=1 node test/banc-ia/banc.mjs --service gemini --rep 2` ; `--service anthropic` avec `ANTHROPIC_API_KEY` ; `--simule` sans appel.
- `docs/audit-ia/mesures/avant-*.json` : résultats bruts de la mesure actuelle (réponses comprises).
