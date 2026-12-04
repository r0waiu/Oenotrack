# Audit d'ergonomie (UX / UI) — Œnotrack 0.75.0-alpha.1

Relevé du 04/12/2026, sur l'application construite (`node build.mjs`) et la base d'exemple, au bureau (1 440 × 900), à la tablette
(1 024 × 768, tactile) et au téléphone (390 × 844, tactile), en clair et en sombre. Il prolonge l'audit d'interface de la 0.48.0-alpha.1
(U01–U35, déjà appliqué : en-tête compact, sélecteur d'opérations, erreurs sous le champ, `TblCartes`…) : seuls les constats nouveaux
ou restés ouverts depuis sont listés. **Aucun code n'a été modifié** : les lots ci-dessous attendent la validation de l'exploitation.

## 1. Mesures

Position (en px depuis le haut de la page) du premier contenu utile — tableau, plan, liste — de chaque module :

| Module | Bureau | Téléphone | Remarque |
|---|---|---|---|
| (tous) début du contenu `main` | **259** | 178 | en-tête sur 2 lignes + bandeau d'exemple + 13 onglets sur 2 lignes |
| Vinification › Cuverie (plan) | **785** | — (cartes après ≈ 900) | 6 rangées de commandes avant le plan |
| Vinification › Opérations (journal) | 757 | ≈ 1 070 | page de 13 400 px au téléphone (50 cartes) |
| Plan de vinification | 809 | 1 322 | |
| Tirages | 787 | 1 035 | |
| Hygiène (journal) | **1 319** | **4 310** | ≈ 50 cartes « dernière action » avant le journal |
| Paramètres (contenu de la rubrique) | 1 189 | — | menu en boutons encadrés |

- Barres d'onglets superposées : jusqu'à **3 au téléphone** (modules, Vinification, sous-onglets du module) + la rangée des sites, soit
  ≈ 400 px de navigation avant les filtres ; au bureau, **4 niveaux** (onglet › groupe › sous-onglet › vue : Vinification › Cuverie & Lots ›
  Plan de cave), plus le menu latéral dans Paramètres.
- 13 onglets de premier niveau : « Paramètres » passe seul sur une 2e ligne à 1 440 px.
- Code : 1 040 `<Btn>` (93 en `kind="danger"`, souvent « Supprimer » rouge sur chaque ligne), 110 `<Sheet>`, 109 `<Tbl>` + 56 `<table>`
  directs pour seulement 18 `<TblCartes>`, 89 `<Kpi>`, 205 `<Notice>`, 588 `style={{…}}` en ligne (11 tailles de police différentes).

Captures de référence (hors dépôt) : dossier de travail de la session, `audit/desk*`, `audit/tel*`.

## 2. Constats

### A. Navigation et architecture de l'information

| N° | Constat | Recommandation |
|---|---|---|
| E01 | **En-tête trop haut au bureau** (≈ 100 px sur 2 lignes) : campagne, état, recherche, puis 3 pastilles d'état (Qui saisit ?, sauvegarde, stockage), « Visite guidée », « Comment faire ? », « Thème ». Le thème et la visite servent rarement. | En-tête sur **une ligne** : logo · campagne + état · recherche · pastille d'état unique (menu : opérateur, sauvegarde, stockage) · « ? Aide » (menu : Comment faire ?, Visite guidée) · « ⋯ » (thème, plein écran). |
| E02 | **13 onglets de premier niveau** (2 lignes au bureau, défilement horizontal au téléphone : « Ca› »). Seule la Vinification est regroupée. | Étendre les groupes existants (`ONGLETS_GROUPES`, identifiants de modules inchangés → rétrocompatible) — voir question 1. |
| E03 | **Téléphone : aucune navigation fixe**. Pour saisir une opération depuis la Cuverie : remonter, ouvrir « Vinification », « Opérations », puis le sélecteur. | Barre basse au téléphone (Cuverie, ＋ Opération, À réaliser, Recherche, Menu) — voir question 2. |
| E04 | **« ＋ Nouvelle opération » n'existe que dans Opérations** ; au bureau le panneau de choix est ouvert par défaut et repousse le journal (757 px), avec deux champs voisins (« Décrire l'opération… » pour l'IA et « Rechercher une opération… ») et deux boutons de fermeture (« ▴ Masquer le choix », « ✕ Fermer »). | Bouton ＋ global (en-tête au bureau, barre basse au téléphone) qui ouvre le sélecteur partout ; panneau fermé par défaut ; un seul champ « Rechercher ou décrire… » (la dictée IA en mode secondaire) ; une seule fermeture. |
| E05 | **Cuverie : 6 rangées avant le plan** (filtre Actifs / Archivés / Tous, recherche, contour, intérieur, motif, 6 boutons d'action, légende, texte d'aide, titre du site, zoom). Au téléphone, les réglages d'affichage occupent tout le premier écran. | Une barre d'outils : recherche · « Affichage ▾ » (contour, intérieur, motif, légende, archivés) · « Actions ▾ » (Scanner, Sélection multiple, Imprimer, Modifier le plan, Plusieurs contenants) · « ＋ Nouveau contenant ». Légende repliée sous le plan. |
| E06 | **Hygiène : la grille « Dernière action par cuve, équipement et local »** (≈ 50 cartes, y compris celles sans rien à signaler) précède le journal. | N'afficher par défaut que ce qui est à traiter (en retard, non conforme) avec « Tout voir (n) » ; journal juste dessous. |
| E07 | **Tuiles d'indicateurs en tête de chaque module** (2 × 2 au téléphone ≈ 370 px). | Au téléphone : une rangée défilante de tuiles compactes ; au bureau : hauteur réduite (≈ 72 px). |

### B. Cohérence visuelle et sobriété

| N° | Constat | Recommandation |
|---|---|---|
| E08 | **Unités faussées par les capitales** : les libellés (`.lbl`, `th`) sont en capitales CSS → « VOLUME REPRIS (HL) », « LIQUEUR (G/L) », « SO₂ LIBRE (MG/L) », « MESURE (ML OU G) ». « HL » au lieu de « hL » est une faute de notation (SI : préfixe hecto = h minuscule). | Voir question 3. |
| E09 | **Emoji incohérents** : sous-onglets avec (⚗ Préparer, 🍾 Tirer, 🧫 Pieds de cuve) ou sans (Pesées, Journal) ; rendu différent selon Windows / Apple / Android, alignements variables ; 3 pastilles d'en-tête à emoji. | Règle : pas d'emoji dans les onglets et sous-onglets ; icônes seulement sur les actions principales et le menu des Paramètres ; à terme, un jeu d'icônes SVG monochromes en ligne (sans bibliothèque) qui prennent la couleur du texte. |
| E10 | **Actions de ligne hétérogènes** : journal = « Modifier » + « ⋯ » ; Cave, Pressoir, Analyses, Intrants, Hygiène, Paramètres… = « Modifier » + « Supprimer » rouge encadré sur chaque ligne (93 boutons « danger ») : bruit visuel et risque de toucher à côté au chai. | Généraliser `OpActions` / `MenuDeroulant` : action principale + « ⋯ » qui contient « Supprimer » (confirmation inchangée). |
| E11 | **Trop d'encadrés** : tout bouton secondaire, chaque entrée du menu des Paramètres, chaque tuile est une boîte bordée. | Trois niveaux de boutons — principal (plein), secondaire (bordé), tertiaire (texte, `ghost`) pour les barres d'outils ; menu des Paramètres en liste avec barre d'accent (comme la barre des stades de la codification). |
| E12 | **Fiche du lot** : trois rangées de boutons et pastilles avant le contenu ; frise des stades coupée aux bords (« n FML », « En boute… »). | Pastilles sur une ligne sous le titre ; « Calculs », « Personnaliser la fiche », « Labels visés » dans « ⋯ » ; frise recentrée sur le stade courant, étiquettes jamais coupées. |
| E13 | **Cartes de la cuverie au téléphone** : le volume dépasse le bord (« / 100,00 hL » coupé). | Volume sous le dessin, ou dessin réduit sous 400 px. |
| E14 | **Aides repliables** : quand l'aide est dépliée, le résumé est répété mot pour mot dans le corps. | Résumé masqué quand l'aide est ouverte (ou corps sans le résumé). |
| E15 | **États vides génériques** : 107 tableaux affichent « Aucune donnée. » sans dire quoi faire. | Composant `Vide` : phrase métier + bouton d'action (« ＋ Nouvelle pesée »), sur les listes principales. |

### C. Formulaires et saisies métier

| N° | Constat | Recommandation |
|---|---|---|
| E16 | **Ordre de lecture en zigzag** sur deux colonnes : Transfert = Date │ Portion source / Volume │ Destination ; le volume vient avant la destination alors que « ⤒ Remplir la destination » en dépend. | Ordre « d'où → vers où → combien » (source, destination, volume + Remplir) dans les mouvements (transfert, soutirage, débourbage, assemblage), date et heure sur une ligne en tête. |
| E17 | **Filtres du journal au téléphone** : 3 listes + bascule + recherche = 5 rangées pleine largeur avant la 1re opération. | Recherche + bouton « Filtres (n) » qui ouvre une fiche ; filtres actifs en pastilles retirables. |
| E18 | **Cartes du journal au téléphone** (≈ 170 px chacune) : ligne « — » quand il n'y a pas de note, « Modifier » et « ⋯ » sur une ligne à part. | Champs vides masqués, date et volume sur la ligne du titre, actions dans « ⋯ » à droite du titre (≈ 110 px par carte). |
| E19 | **Saisie groupée et formulaires longs** : pied « Fiche à remplir · Annuler · Planifier · Valider » au bureau (4 boutons), le bouton « Fiche à remplir » à gauche ressemble à une action principale. | « Fiche à remplir » en tertiaire (texte) ; Planifier / Valider à droite, inchangés. |

### D. Multi-supports (bureau, tablette, téléphone)

| N° | Constat | Recommandation |
|---|---|---|
| E20 | **Tableaux non adaptés au téléphone** : 109 `Tbl` + 56 `<table>` pour 18 `TblCartes` ; ex. journal d'hygiène coupé à droite (colonnes « Produit » invisibles). | `Tbl` passe seul en cartes sous 768 px (libellés tirés de `cols`), option pour garder le tableau (registres larges, première colonne figée). |
| E21 | **Tablette (1 024 px)** : en-tête compact + 3 barres (≈ 224 px) ; la tablette au chai est souvent tenue en paysage. | Mêmes allègements que E01 / E02 ; barre basse aussi en tablette portrait (< 900 px) — à décider avec la question 2. |
| E22 | **Pastille d'état de campagne au téléphone** : « 🔓 ▾ » seul, peu compréhensible. | Texte court « Ouverte ▾ » / « Figée ▾ » gardé, ou couleur seule + infobulle accessible. |

## 3. Priorisation (impact utilisateur × effort)

| Lot | Contenu | Impact | Effort | Risque |
|---|---|---|---|---|
| **1 — Gains rapides** | E08 (unités), E13, E14, E18, E19, E22, E12 (frise) | moyen | faible | nul (CSS et rendu) |
| **2 — En-tête et navigation** | E01, E02, E04 (＋ global, sélecteur fermé, un seul champ) | **fort** | moyen | moyen (tests d'interface qui cliquent `#tab-…` : le harnais `ui.mjs` sait déjà passer par un groupe) |
| **3 — Téléphone et tablette au chai** | E03 (barre basse), E05, E07, E17, E20 | **fort** | moyen à élevé | moyen (cartes automatiques : vérifier chaque tableau) |
| **4 — Cohérence des composants** | E09, E10, E11, E15 | moyen | élevé (≈ 40 fichiers) | faible (présentation seule) |
| **5 — Parcours métier** | E06 (hygiène), E16 (ordre des champs des mouvements) | moyen | faible à moyen | faible |

Toutes ces améliorations sont de **présentation** : aucune donnée, aucune clé de la base ni du moteur rejoué ne change ; les seules nouvelles
clés éventuelles sont des commodités de l'appareil (`localStorage`), comme les vues retenues existantes. Chaque lot livré suivra les règles
de CLAUDE.md : 6 langues (table `17zzzv-trad-076*.js`), visite guidée et guides mis à jour, tests d'interface (`t142`…) et bloc
d'`engine.test.js` pour les éventuelles fonctions pures (ex. regroupement des onglets, ordre des barres), fixture et compatibilité avec la
0.75.0-alpha.1 gelée.
