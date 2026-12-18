# Étude : prestation, stockage et élaboration pour une autre société, contrats d'achat, coopérative

Œnotrack 0.133.0-alpha.1 — étude du 18/12/2026, demandée par l'exploitation avant d'écrire le lot D de l'étude des concurrents : « étudie profondément ce qu'il faut faire lors de prestation, stockage et fabrication pour une autre société afin que les choses soient exactes ». **Aucun code n'est changé par cette étude.**

Trois relevés détaillés, avec chaque règle, sa source et son statut :
- [A — douane, comptabilité matières, registres, DRM, CRD](A-douane-registres.md) ;
- [B — élaboration à façon, statuts champenois, étiquetage, cahiers des charges](B-elaboration-etiquetage.md) ;
- [C — contrats d'achat de raisins, moûts et vins, déclarations de l'acheteur, coopératives](C-contrats-cooperatives.md).

## 1. Méthode et limites

- Sources officielles d'abord : textes de l'UE consolidés (Office des publications), codes (CGI et annexes, CIBS, code rural, code de commerce) dans la reprise intégrale de Légifrance publiée par codes.droit.org (Légifrance et EUR-Lex refusent les accès automatiques), documentation et circulaires de la douane, cahiers des charges homologués (Bulletin officiel du ministère de l'Agriculture), formulaires de l'AIDAC, décision n° 196 du Comité Champagne (copie publiée par un syndicat).
- Chaque règle est marquée **vérifiée** (lue dans le texte en vigueur), **lue** (doctrine ou texte d'origine) ou **à vérifier**. La doctrine de la douane sur le stockage pour autrui date de 2001 (BOD 6481, 6533) et de 2018 (circulaire du 19/02/2018) : elle est toujours en ligne, son maintien après GAMMA2 est à vérifier.
- Le cadre change : l'accise est passée au CIBS, le statut d'entrepositaire agréé reste au CGI 302 G (abrogation annoncée, date non trouvée), raisins, moûts et lies circulent sous MVV depuis juin 2025, VENDANGES remplace les déclarations SV11 et SV12.

## 2. Ce qu'il faut retenir

### 2.1 Le vin d'une autre société est compté chez celui qui le détient
- La comptabilité matières et les registres se tiennent **par entrepôt fiscal, là où le vin est détenu** ; la DRM est celle du **détenteur** (règl. (UE) 2018/273 art. 28 ; CGI ann. II 286 I ; BOD 6533 Q. 19 — A, S2 à S5).
- La DRM **n'a aucune rubrique « stock de tiers »** ; elle n'a qu'une ligne « mouvements temporaires » (travail à façon, relogement, embouteillage, retour obligatoire à la propriété) (DTI+ viti v17 — A, S10, S11).
- La distinction par propriétaire se fait dans la comptabilité matières (comptes individualisés ou comptabilités séparées du « sous-entrepositaire ») et **physiquement** : cuves identifiées au nom du propriétaire (A, S8, S9, T10).
- **Conséquence** : le choix du 13/12 et du 18/12 « stockage pour tiers à part, hors de vos bilans » ne correspond pas aux textes : le vin des tiers doit rester **dans** la comptabilité et la DRM du détenteur, avec une **vue par propriétaire**.

### 2.2 Travail à façon (vinification, tirage, remuage, dégorgement, mise)
- Le prestataire est entrepositaire agréé ; il **intègre le vin du client dans sa comptabilité matières**, dépose sa DRM et **supporte fiscalement les pertes** du façonnage ; aller par DAE « travail à façon » (case 16f), retour par DAE du prestataire, ou « enlèvement tiers » du client (circulaire du 19/02/2018 — A, T1 à T8).
- Le prestataire inscrit les opérations faites chez lui, intrants compris ; le propriétaire inscrit la sortie, le retour et, pour un embouteillage à façon, le nom et l'adresse de l'embouteilleur (2018/274 art. 13, 16 — A, R2, R5).
- **Contradiction à faire trancher par la douane** : le formulaire de fin de tirage de l'AIDAC dit que le volume tiré « doit figurer dans la comptabilité matière du propriétaire des vins » (B, § 3). Les deux comptabilités semblent devoir le porter (le propriétaire : stock confié ; le prestataire : stock détenu).
- **Déclarations** : le « producteur » est aussi celui qui fait transformer pour son compte (2018/273 art. 2) — la déclaration de production revient en principe au **client**, avec le lieu de détention ; qui fait la déclaration de revendication, d'enrichissement, de stock en façon est **à vérifier** auprès des ODG et du service viticulture (A, D2 à D9).

### 2.3 Champagne
- Le formulaire de fin de tirage de l'AIDAC (rempli par celui qui tire) prévoit « Tirage à façon de vins appartenant à » récoltant, négociant, CAF individuelle, CAF collective, avec le nom et l'adresse du propriétaire, le lieu de tirage et le lieu de stockage (B, § 3) — Œnotrack a déjà ce choix (`DECL_FACON`) avec un texte libre : à relier aux partenaires.
- Pressurage pour compte de tiers : registre des pesées et carnet de pressoir au nom de l'apporteur, ticket remis (cahier, ch. II, II 1° et 2°) ; transvasement déclaré par le **détenteur**, registre tenu par celui qui transvase (ch. II, I 6° et II 3°).
- Étiquetage : l'**élaborateur** est celui « par qui ou pour le compte de qui » le vin devient mousseux (2019/33 art. 46) — à façon, en principe le donneur d'ordre ; immatriculations du CIVC (RM, NM, CM, RC, ND, MA ; SR à vérifier) sur les étiquettes et documents commerciaux (B, § 1 et 2).
- Calculs **par opérateur propriétaire** : 80 % de millésimés, plafond de la réserve, VRTP (B, § 3).
- Contrats d'achat : tous écrits, **transmis au Comité dès la signature et enregistrés avec un numéro** à reporter ; paiement en 4 échéances ; réserve de propriété obligatoire qui suit le vin dans les assemblages (décision n° 196 — C, § 1.2).

### 2.4 Contrats d'achat et coopérative
- Contrat écrit EGalim obligatoire pour le vin seulement dans certaines appellations (Champagne, Alsace, une partie du Languedoc, de la Loire, de la Provence, Vin de France, 15 IGP) ; clauses minimales : prix et révision, quantité-origine-qualité, livraison, paiement, durée, force majeure, résiliation (code rural L631-24, R631-6-1 — C, § 1.1).
- Négociant vinificateur et coopérative : déclaration de production (VENDANGES, 10 janvier) avec **nom et adresse des fournisseurs, superficies et parcelles** ; dépôt possible des déclarations de récolte des apporteurs sur mandat (C, § 2).
- Coopérative : fichier des associés (ordre d'adhésion, n°, capital par catégorie de parts), engagement total ou partiel, document récapitulatif de l'engagement, rémunération définitive dans le mois qui suit l'assemblée (code rural L521-3, R522-2 à R522-4 — C, § 3). Aucun « registre des apports » réglementaire trouvé sous ce nom.

### 2.5 Contrainte forte pour Œnotrack
Si Œnotrack tient lieu de **comptabilité matières ou de registres informatisés**, le CGI (ann. IV 50-00 D, vérifié) exige un compteur inaltérable, des suites ininterrompues, **aucune modification après validation** et un journal des saisies. Œnotrack rejoue des opérations corrigeables : il est aujourd'hui un **outil de préparation**, pas le registre légal. Cela vaut pour toute la cave.

## 3. Ce qu'Œnotrack devrait enregistrer (synthèse)

1. **Propriétaire** de chaque lot (et de chaque cuve qu'il occupe), distinct du **détenteur** ; changement de propriétaire = opération datée avec sa pièce.
2. **Partenaires** : n° EVV, SIRET, n° d'accise, n° CIVC et statut (RM, RC, CM, NM, SR, ND, MA), statut fiscal (EA récoltant, EA négociant, coopérative, sans statut, étranger) — en partie déjà présents (0.59, 0.130).
3. **Nature de la relation** pour un lot de tiers : travail à façon (retour obligatoire), stockage / relogement, vinification hors siège, sous-entrepôt, pressurage pour compte de tiers ; dates, autorisation, fin prévue.
4. **Contenants au nom du propriétaire** : jamais deux propriétaires dans une même cuve (assemblage, réunion au versement, lots de cuve automatiques, ouillage, lies récupérées), sauf transfert de propriété exprès.
5. **Documents** : DAE aller « travail à façon » et retour, MVV, DAE « transfert pour relogement », enlèvement tiers (titres de mouvement de la 0.130 à compléter).
6. **Pertes du façonnage** chez le prestataire ; intrants avec leur lot de fournisseur ; changement de catégorie (vin → mousseux).
7. **Relevé par propriétaire** : reçu, opérations, intrants, pertes, analyses, rendu, solde, documents.
8. **Contrats d'achat** : parties, courtier, centre de pressurage, n° d'enregistrement interprofessionnel, période, objet (surface, poids, volume, %), appellation, couleur, cru, cépage, parcelles, quantités engagées ; suivi **engagé / reçu** par campagne ; livraison hors contrat signalée.
9. **Coopérative** : fiche associé (n° d'inscription, date, parts, engagement), relevé d'apports par adhérent et par campagne, document récapitulatif de l'engagement.
10. **Déclarations** : fin de tirage avec « tirage à façon » relié au partenaire ; données de la déclaration de production (fournisseurs, superficies, volumes par couleur et appellation) ; DRM avec les lignes « mouvements temporaires ».

## 4. Points à vérifier auprès de la douane, des ODG et du Comité Champagne

1. Ligne de la DRM du prestataire à l'entrée du vin d'un client ; double inscription (propriétaire et prestataire).
2. Changement de propriétaire sans déplacement du vin : quel enregistrement ?
3. Qui fait les déclarations de production, de stock, de revendication, d'enrichissement en façon ; qui signe la déclaration préalable de tirage à façon.
4. Sens de « CAF individuelle / collective » (formulaire AIDAC) ; texte des statuts RM, NM… et existence de SR.
5. Mention d'étiquette d'un mousseux élaboré à façon (« élaboré par » seul ou « élaboré pour … par … ») et d'une marque d'acheteur.
6. Crémant d'Alsace : 9 mois avant circulation entre entrepositaires — retour au donneur d'ordre visé ?
7. Maintien des BOD 6481, 6533 et de la circulaire du 19/02/2018 ; abrogation du CGI 302 G.
8. Format « Achat de vendanges » (JSON) de VENDANGES ; règles de visa des autres interprofessions.
