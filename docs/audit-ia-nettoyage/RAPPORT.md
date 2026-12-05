# Audit — l'assistant IA crée-t-il le plan de nettoyage d'après les documents de l'exploitation ?

Œnotrack 0.80.0-alpha.1 — 05/12/2026 — usage `planNettoyageDocs` (Hygiène › Plan de nettoyage › « 🤖 Proposer un plan »).

**Question de l'exploitation :** l'IA est-elle parfaitement adaptée pour intégrer ses plans de nettoyage dans l'application, avec 100 % des informations, sur Claude comme sur Gemini ?

**Réponse courte :**
- **Aujourd'hui, non.** Sur les quatre documents de l'exploitation :
  - les deux tableurs sont refusés (0 %) ;
  - les deux procédures PDF sont reprises à **48 % avec Claude** et **34 % avec Gemini**.
- **Les modèles savent faire.** Les pertes viennent de l'application, pas des modèles. Avec un prototype corrigé (hors dépôt, mêmes fonctions de lecture), les deux IA reprennent **98 à 100 % des lignes** du premier PND et **89 à 93 %** du second. Les tableurs passent de 0 ligne à 141–166 lignes.
- **Ce qui reste manquant** relève de l'application : le modèle de données et la réunion des parties. Ces écarts sont détaillés plus bas.

## Documents examinés (hors dépôt)

Les documents réels de l'exploitation ne sont **ni dans le dépôt ni dans les fixtures**. Les mesures détaillées, la référence et les réponses des IA sont conservées hors dépôt.

| Document | Forme | Contenu |
|---|---|---|
| PND site 1 (pressoirs, cuverie, filtration) | PDF texte, 13 pages, 28 000 caractères | Introduction (objet, typologie, protection des revendications, règles de sécurité chimique), 4 sections, 19 fiches, **41 couples équipement × action** |
| PND site 2 (production, habillage, cuverie, prestataires) | PDF texte, 15 pages, 29 000 caractères | Créneaux collectifs, rotation des zones, mode dégradé, 5 sections, 32 fiches (dont déchets et prestataires), **45 couples** |
| Plan d'hygiène vinicole (PMS) | Tableur, 7 feuilles | Fiche des produits (fabricant, matière active, couleur du bidon, dangers, EPI, utilisable en bio, dates FT / FDS), **≈ 200 tâches** sur 5 feuilles |
| Plan de nettoyage (ancien) | Tableur, 1 feuille | **63 tâches** avec des modes opératoires très détaillés |

La référence liste les 86 couples attendus des deux PND, chacun avec sa fréquence et ses valeurs : produits, concentrations, temps de contact, contrôles, enregistrements.

## Mesures (services réels)

Les essais ont été faits avec Claude Sonnet 5.5 et Gemini Flash (dernière version). La chaîne est celle de l'application :
1. lecture du PDF par `nettoyageDocLire` (pdf.js) ;
2. consigne par `iaNettoyageDocsPrompt` ;
3. envoi par `iaUsageEnvoyer` ;
4. lecture par `iaNettoyageDocsLire` ;
5. intégration par `iaNettoyageDocsAppliquer`.

| Essai | Claude | Gemini |
|---|---|---|
| **A. Aujourd'hui** (deux PDF ensemble, plan d'exemple existant) | 33 lignes, **41 / 86 couples (48 %)**, valeurs 44 % ; 295 s, réponse coupée puis relancée | 21 lignes, **29 / 86 (34 %)**, valeurs 32 % ; 147 s |
| Tableurs | refusés à l'ouverture (0 %) | refusés (0 %) |
| **C. Texte complet**, un document à la fois, plan vide (consigne inchangée) | PND 1 : **100 %** (valeurs 98 %) ; PND 2 : 53 % (habillage, robots, bureaux, déchets jugés « hors plan ») | PND 1 : 95 % (41ᵉ ligne abandonnée par le plafond de 40) ; PND 2 : 67 % |
| **C + consigne et schéma corrigés, réponse unique** | réponse coupée deux fois (plus de 32 000 jetons) | coupée sur le PND 1 |
| **Prototype : C + consigne corrigée + découpage en parties** (4 à 12 parties envoyées ensemble) | PND 1 : **100 %**, 19 fiches retrouvées sur 19, 32 s ; PND 2 : 89 % (écarts dus au prototype, voir plus bas) ; PMS : 166 lignes, 43 s ; PDN : 60 lignes | PND 1 : **98 %**, 19 fiches, 37 s ; PND 2 : **93 %** (100 % des couples) ; PMS : 144 lignes ; PDN : 56 lignes |

Dans le prototype, les deux IA remplissent aussi des informations qui n'ont pas de place aujourd'hui :
- température : 15 lignes ;
- EPI : 10 ;
- enregistrement (codes) : 37 ;
- contrôles multiples : 18 ;
- encadrés : 6 à 13 ;
- plages de concentration : 3 à 6.

Écarts restants du prototype, aucun propre au modèle sauf un :
- **Prototype :** des règles de fréquence (créneau du vendredi) et des locaux déclarés dans une partie mais cités dans une autre ne sont pas réunis.
- **Application :** une catégorie d'équipement inconnue fait refuser la ligne au lieu de proposer un local.
- **Application :** les valeurs sans champ dans l'application (voir plus bas) ne sont pas reprises.
- **Modèle :** un oubli de Claude (« 1 vendredi sur 2 » des capots).

## Constats

### Lecture des documents

- **N01 — Tableurs refusés.** Le dépôt n'accepte que .docx, .odt, PDF, texte et photo. `codifDocTexte` répond « ni Word ni OpenDocument ». Le lecteur de tableur existe ailleurs (`planImpDocLire`, modèle d'impression) mais ne lit que les 4 premières feuilles, en CSV : cellules fusionnées vides et suites de « | | | ». Le PMS en a 7 : Tirage et Dégorgement seraient perdus.
- **N02 — Texte coupé à 20 000 caractères par document** (60 000 en tout, `DOC_IA_TEXTE_MAX`). Les deux PND en font 28 000 et 29 000. Les pages 10 à 13 de l'un et 12 à 15 de l'autre ne partent jamais : matériel de transfert, citernes, fûts, petit matériel, froid, filtre, tirage, dégorgement. **Rien ne le signale dans l'interface.** Seule l'IA le voit (« extrait »), et c'est Claude qui l'a écrit dans ses remarques.
- **N03 — En-têtes et pieds de page répétés à chaque page** (≈ 350 caractères × 15 pages) : ils occupent du budget pour rien.
- **N04 — Tableaux à deux colonnes** (« Fréquence » | « Produits ») : l'extraction PDF les entremêle ligne à ligne. Les modèles les démêlent bien, mais c'est fragile.

### Réponse de l'IA

- **N05 — Une seule demande pour tout.** Un PND complet demande plus de 32 000 jetons de réponse (`IA_SORTIE_MAX`). Résultat : réponse coupée, relance, puis échec, avec 2 à 6 minutes d'attente. Découpé en parties envoyées ensemble, chaque partie répond en 30 à 45 s.
- **N06 — Plafonds silencieux.** Au-delà de 40 lignes, les suivantes sont **abandonnées sans le dire** (`maxItems` de `iaSchemaValider`) : Gemini en a proposé 41, l'application en a gardé 40. Le mode opératoire est coupé à 1 200 caractères, le contact et le résultat attendu à 60. Un document de 63 ou 200 tâches ne peut pas tenir.

### Consigne

- **N07 — Cadrage « cave (vinification) ».** Sur le PND du site 2, Claude écarte volontairement les lignes d'habillage, les robots, la laveuse de bouteilles, les bureaux et sanitaires et toute la gestion des déchets (« hors du plan de la cave »).
- **N08 — Lignes déjà dans le plan écartées.** Consigne « ne reprends pas une ligne déjà présente », et doublon jugé sur la **catégorie** d'équipement. Exemples :
  - l'extérieur des pressoirs est jugé doublon de « Pressoirs : intérieur » du plan type, et sa ligne est décochée ;
  - le nettoyage hebdomadaire du sol de cuverie n'est pas repris parce que le plan type a « tous les 7 jours ».

  Les valeurs précises du document (produits, concentrations, contrôles) sont alors perdues : l'IA ne peut qu'ajouter, jamais compléter une ligne existante.
- **N09 — Une fiche par action au lieu d'une fiche par équipement.** Les libellés sont différents pour chaque action (« Sol du pressoir : désinfection du soir »). L'impression « Fiches de nettoyage (PND) », qui regroupe par libellé, produit alors une fiche par action. Avec la consigne corrigée, les deux IA retrouvent exactement les 19 fiches du document.

### Ce que l'application ne sait pas garder

- **N10 — Champs de la ligne absents de la demande à l'IA.** La température, les EPI, l'enregistrement et les encadrés existent dans l'application depuis 0.69 / 0.77 mais ne sont ni demandés ni lus. Reprise : **0 %**, alors que les documents les donnent presque partout.
- **N11 — Un seul contrôle par ligne.** Les documents en donnent souvent deux ou trois (visuel + papier pH = 7 + languette APA = 0). La languette d'acide peracétique est rangée dans « papier peroxyde ».
- **N12 — Concentration en plage.** « Soude 5–10 % » : la ligne n'a qu'une valeur par produit. Claude laisse la case vide et met la plage dans le mode opératoire.
- **N13 — Produits au choix.** Pour un même usage, les documents citent 4 ou 5 noms commerciaux au choix. Une ligne a au plus 4 produits, sans notion d'alternative. Les IA ramènent ces noms à un produit générique de la cave, ou créent un produit dont le nom réunit les cinq.
- **N14 — Recettes de dilution** (litres de produit pour litres d'eau, température de la solution, durée de circulation). Elles n'ont de place que dans le mode opératoire.
- **N15 — Unité g/hL absente** (méchage 5 g/hL, soit 10 g par pièce de 205 L).
- **N16 — Six actions seulement** (nettoyage, rinçage, désinfection, détartrage, vapeur, méchage). Il manque « gestion des déchets », « dépoussiérage / balayage » et « nettoyage intensif ». L'IA ne peut pas proposer d'action nouvelle, alors qu'elle peut proposer un produit ou un local.
- **N17 — Zones fixes** (pressoir, cuverie, tirage, dégorgement, autres). Habillage, préparation de commandes, expéditions, cave / remueurs, locaux sociaux et déchets tombent tous dans « autres ».
- **N18 — Sites.** Une ligne qui vise des locaux n'a pas de site. Deux PND de deux sites ne se distinguent que par le libellé.
- **N19 — Catégorie d'équipement inconnue.** La ligne est refusée (« aucune cible ») au lieu de proposer un local à créer.
- **N20 — Présentation du document non reprise par cette demande.** L'introduction (objet, typologie, protection des revendications, règles de sécurité, créneaux, mode dégradé, règles terrain), les titres de sections, l'en-tête et l'historique ne sont pas lus par « Proposer un plan ». La lecture du modèle d'impression (`planImpressionModele`) lit l'en-tête et l'historique, mais ni l'introduction ni les sections (champs de 0.77).
- **N21 — Fiche des produits du tableur.** La matière active, la couleur du bidon, « utilisable en bio » et les dates FT / FDS ne sont pas demandées à l'IA.
- **N22 — Revue sans bilan.** L'utilisateur ne voit ni combien de tâches le document contenait, ni ce qui n'a pas été repris, ni que le document a été coupé.

### Ce qui marche déjà bien

Les **fréquences** sont bien comprises par les deux IA, dans toutes leurs formes :
- rotation de 8 semaines par zone, au plus 12 en mode dégradé ;
- créneau collectif du vendredi 13 h 30 – 16 h ;
- après chaque marc ;
- avant remplissage si le dernier rinçage date de plus de 24 h ;
- changement de qualité ou de revendication ;
- fin de FML, assemblages, tirage ;
- tous les 40 000 cols ;
- fin de prestation ;
- eau trop sale ;
- dès que la benne est pleine.

L'injection de consignes dans un document reste ignorée. Les remarques de Claude sont précises : ambiguïtés, interprétations retenues, parties tronquées.

## Lots proposés

1. **Tout lire.**
   - Tableurs (.xlsx, .xls, .ods, .csv) acceptés : toutes les feuilles, cellules fusionnées reportées, une tâche par ligne écrite « colonne : valeur ».
   - En-têtes et pieds de page répétés retirés.
   - Plus de coupure : le document est **découpé en parties** (pages, feuilles, sections), envoyées par petits groupes. Les réponses sont réunies : codes des produits, des locaux et des règles, doublons entre parties.
   - Progression affichée, reprise d'une partie en échec, réflexion basse par partie.
   - Plus aucun plafond silencieux : tout dépassement est dit.
2. **Tout reprendre.**
   - Consigne : toutes les sections (habillage, locaux, déchets, prestataires) ; un même libellé pour toutes les actions d'un équipement (une fiche) ; le site en tête quand il y en a plusieurs.
   - Champs demandés et lus : température, EPI, enregistrement, encadrés.
   - Catégorie inconnue → local proposé.
3. **Compléter le modèle.**
   - Contrôles multiples.
   - Plage de concentration par produit de la ligne.
   - Produits au choix.
   - Unité g/hL.
   - Actions ajoutées (déchets, dépoussiérage) et action nouvelle proposée par l'IA.
   - Zones ajoutées.
   - Mode opératoire plus long.
   - Fiche produit : matière active, couleur, bio, dates FT / FDS.
4. **Présentation et plan existant.**
   - Introduction, titres de sections, en-tête et historique lus dans la même demande, pour l'impression PND.
   - Ligne déjà dans le plan → **proposition de la compléter**, champ par champ.
   - Doublon jugé sur la cible précise.
   - Bilan de couverture dans la revue.
   - Banc d'essai fictif de même structure dans `test/banc-ia/`.

## Suivi

- 05/12/2026 : rapport remis. Choix validés :
  - les 4 lots ;
  - ligne déjà dans le plan → **compléter la ligne**, champ par champ, à cocher ;
  - produits au choix → **un produit d'hygiène par nom commercial**, listés « au choix » dans la ligne ;
  - zones → **zones ajoutées** (habillage et conditionnement, stockage et expéditions, locaux sociaux et bureaux, déchets) **et site sur chaque ligne**, proposé par l'IA.
- Réalisation : 0.81.0-alpha.1.
- Mesures après réalisation (mêmes documents, mêmes services, plan vide, circuit de l'application) :

  | Document | Claude Sonnet 5.5 | Gemini Flash |
  |---|---|---|
  | Procédure PDF 1 (13 pages, 41 couples équipement × action) | 41 / 41 couples, bonne fréquence 100 %, valeurs 100 % (43 s) | 41 / 41, 100 %, valeurs 100 % (63 s) |
  | Procédure PDF 2 (15 pages, 45 couples) | 45 / 45, 100 %, valeurs 97 % (51 s) | 44 / 45, 98 %, valeurs 100 % (59 s) |
  | Grand tableur (7 feuilles, 205 lignes de tâche, 20 parties) | 205 / 205 lignes retrouvées, 274 lignes proposées (207 s) | 205 / 205, 198 lignes (224 s) |
  | Petit tableur (68 lignes de tâche, 6 parties) | 68 / 68, 62 lignes (63 s) | 68 / 68, 59 lignes (88 s) |

  Aucune partie sans réponse, aucune ligne refusée (la seule ligne refusée au premier essai — action « autre » pour un séchage — devient une action à créer, signalée). Avant : 48 % (Claude) et 34 % (Gemini) des couples des PDF, tableurs refusés.
- Défauts trouvés pendant les essais et corrigés : en-tête d'un tableur pris sur la ligne de titre (en-tête sur deux lignes réuni), nombre du contenu égal au nombre de pages pris pour la pagination, ligne ne visant qu'un local à créer rapprochée d'une ligne existante, réponse de Claude résumée « par manque de place » (longueur portée à 24 000 et consigne).
- Écarts restants : un mot d'un libellé reformulé (« capots et caméra » sans « vitre ») ; Gemini regroupe parfois deux lignes d'un même équipement en une ligne à deux fréquences (aucune tâche perdue).
