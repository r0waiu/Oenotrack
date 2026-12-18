# Étude A — Vin d'une autre société : douane, registres, déclarations

Recherche réglementaire pour Œnotrack, faite le 18/12/2026. Elle couvre le stockage pour le compte d'un tiers, la prestation de vinification ou d'élaboration à façon, la traçabilité par propriétaire, ainsi que les CRD et le conditionnement pour un tiers.

**Comment lire les statuts**
- **Vérifié** : le texte en vigueur a été lu. Pour le droit de l'UE, c'est la dernière version consolidée de l'Office des publications. Pour les codes français, c'est l'édition de codes.droit.org. Cette édition est faite à partir des API de Légifrance (Légifrance elle-même est inaccessible depuis le conteneur, bloquée par Cloudflare). Elle ne contient que le droit positif, voir la date d'édition de chaque code.
- **Lu (doctrine)** : une circulaire ou une fiche de la douane a été lue. Son maintien en vigueur n'est pas garanti. Elles datent pour la plupart de 2001 à 2020 et citent des articles du CGI abrogés depuis.
- **À vérifier** : déduction, interprétation, ou point non trouvé dans un texte.

Les sources téléchargées sont dans `/tmp/claude-0/s/827905476345/scratchpad/etude-partenaires/src/`.

---

## 0. Changement de cadre à connaître (2024–2026)

| Constat | Source | Statut |
|---|---|---|
| L'accise sur les alcools (catégories fiscales, fait générateur, redevables) est dans le **Code des impositions sur les biens et services (CIBS)**, livre III, chapitre III « Alcools » (L. 313-1 et s.). Les mesures de suivi et de gestion figurent aux art. L. 311-39 à L. 311-42. | CIBS, édition codes.droit.org du 05/12/2026 (dernière modification 10/10/2026) : https://codes.droit.org/PDF/Code%20des%20impositions%20sur%20les%20biens%20et%20services.pdf | vérifié |
| L. 311-39, 6° : les mesures de suivi portent notamment sur « la tenue de comptabilités des stocks, mouvements, **transferts de propriété** et consommations ». | idem | vérifié |
| Le **statut d'entrepositaire agréé (EA)** reste au **CGI art. 302 G**. Sa rédaction est issue de l'ordonnance 2021-1843 et il est présent dans l'édition du 17/12/2026. Légifrance annonce son abrogation selon l'art. 38 de l'ord. 2021-1843 et l'art. 41 de l'ord. 2023-1210, sans date lisible ici. | CGI, édition du 17/12/2026 : https://codes.droit.org/PDF/Code%20g%C3%A9n%C3%A9ral%20des%20imp%C3%B4ts.pdf | vérifié (en vigueur au 17/12/2026) ; date d'abrogation à vérifier |
| Les **art. 302 D, 302 M ter, 407 et 438 du CGI ne figurent plus** dans le CGI en vigueur. Les circulaires douanières citées ci-dessous y renvoient encore. | CGI, édition du 17/12/2026 (absence constatée) | vérifié (absence) |
| Les règles non fiscales de la viticulture sont passées au **Code rural** par l'ordonnance 2023-1210 (art. L. 665-1 et s.) : documents de circulation, déclarations de production, de stock et de récolte, registres (section 3, L. 665-20 à L. 665-26). | Code rural, édition du 17/12/2026 : https://codes.droit.org/PDF/Code%20rural%20et%20de%20la%20p%C3%AAche%20maritime.pdf | vérifié |
| Depuis le **26/06/2025**, tous les titres de mouvement sont émis dans **GAMMA2**. Les **marcs, lies, moûts, jus de raisin, raisins frais** ne circulent plus sous DAE/DSA mais sous **MVV** (codes M001… M009). Le DSA ne couvre plus que les alcools et boissons alcooliques en droits acquittés entre professionnels en France. | Fiche douane « Évolutions à venir dans les modalités de circulation des produits soumis à accises », mise à jour le 13/06/2025 : https://www.douane.gouv.fr/fiche/evolutions-venir-dans-les-modalites-de-circulation-des-produits-soumis-accises | lu (doctrine) |
| Le **décret n° 2025-590 du 27/06/2025** permettrait qu'une facture tienne lieu de DSA. | articles de presse professionnelle ; texte non lu | à vérifier |

**Conséquence** : un registre ou une DRM « exacte » se juge aujourd'hui d'après trois sources :
- le règlement délégué (UE) 2018/273 et le règlement d'exécution (UE) 2018/274 (registre des entrées et sorties, déclarations) ;
- le CGI 302 G avec ses annexes II (286 H–J) et IV (50-00 A–H, 54-0) (comptabilité matières, DRM, CRD) ;
- le CIBS (qui est redevable).

---

## 1. Stockage pour le compte d'un tiers

### 1.1 Règles

| # | Règle | Source exacte | Statut |
|---|---|---|---|
| S1 | Doit être EA toute personne qui **produit ou transforme** des vins (« produits visés à l'article 438 »), ou qui **détient** des produits reçus ou achetés destinés à l'expédition ou à la revente au-delà de seuils. La détention et la production se font **en suspension dans un entrepôt suspensif**. | CGI art. 302 G I 1°, 3° et II | vérifié |
| S2 | L'EA tient « **par entrepôt fiscal suspensif** » une comptabilité matières des productions, transformations, stocks et mouvements. Pour les produits vitivinicoles, cette comptabilité est constituée par les **registres vitivinicoles**. | CGI 302 G III ; CGI ann. II art. 286 I-I 1° | vérifié |
| S3 | Les registres sont tenus **par entrepôt fiscal et sur les lieux mêmes où les produits sont détenus**. L'identité du détenteur figure en première page. | CGI ann. II 286 I-II 1° et VI ; règl. (UE) 2018/273 art. 28 §5 | vérifié |
| S4 | Une DRM est déposée **par entrepôt fiscal** au plus tard le 10 du mois. Elle porte stock de début, entrées, sorties et stock de fin, par appellation ou dénomination. | CGI ann. II 286 I-III ; ann. IV 50-00 G | vérifié |
| S5 | **La DRM est celle du détenteur (stockeur EA), pas celle du propriétaire.** Question de la douane : « Le stockeur doit-il tenir une sous-comptabilité matières par propriétaire ? » Réponse : la gestion du stock « est assumée **globalement** par l'entrepositaire agréé « négociant » qui fait figurer ces produits dans **sa** comptabilité matières. Dans ce cas, il n'existe pas d'obligation pour les propriétaires. » | BOD 6533 du 13/11/2001 (circ. 01-138), Q. 19 : https://www.douane.gouv.fr/sites/default/files/uploads/files/2019-02/BOD%206533%20CI.odt | lu (doctrine de 2001, toujours en ligne) ; en vigueur à vérifier |
| S6 | Le document d'accompagnement est établi par « **le détenteur réel de la marchandise, qu'il en soit ou non le propriétaire** ». | Douane, « La vente de vin à l'étranger – les fondamentaux », mai 2016, p. 2 : https://www.douane.gouv.fr/sites/default/files/uploads/files/2019-04/la-vente-de-vin-a-l-etranger-les-fondamentaux-dossier-11-fiches.pdf | lu (doctrine) |
| S7 | En cas de sortie du régime suspensif, est redevable celui qui procède à la sortie **et** « toute personne autorisée » (l'EA). En détention hors régime suspensif, est redevable « toute personne ayant participé à la détention ou au stockage ». La douane précise pour le relogement : en cas de disparition injustifiée, le **détenteur connu** est responsable des droits. | CIBS L. 311-26 2°, L. 311-27, L. 311-28 ; fiche douane relogement du 01/12/2020 | vérifié (CIBS) ; lu (fiche) |
| S8 | **Régime du sous-entrepositaire** : un EA propriétaire qui confie la détention ou la production de ses produits à un autre EA devient sous-entrepositaire de cet « EA principal », qui agit comme mandataire. Deux formules existent. **Formule I (mandat total)** : l'EA principal « doit **individualiser dans sa propre comptabilité matières les comptes** de ses sous-entrepositaires » et dépose **une DRM globale**. **Formule II (mandat partiel)** : il tient « **autant de comptabilités matières** » et dépose **autant de DRM** qu'il a de sous-entrepositaires. La caution de l'EA principal nomme chaque sous-entrepositaire. Le sous-entrepositaire en formule II a un n° d'accise par lieu. Le régime **n'est pas nécessaire** en travail à façon avec retour au donneur d'ordre. | BOD 6533, annexe III § II (modifie le BOD 6464 du 03/11/2000) | lu (doctrine de 2001) ; en vigueur à vérifier |
| S9 | **Relogement** (stockage chez un autre EA faute de place). C'est une **dérogation** sur autorisation préalable du service, qui demande un acte régulier (location). Elle impose des **cuves séparées et identifiées au nom du propriétaire**, un DAE portant la mention « **transfert pour relogement** », une sortie de la comptabilité matières de l'expéditeur et une entrée chez le relogeur avec la même mention, et un **retour au chai d'origine avant la fin de la campagne**. La DGCCRF est informée. Depuis 2020 : le relogement est possible chez un négociant sans perte du statut de récoltant ; il n'y a pas de sous-entrepositaire si les deux sont EA. | BOD 6481 du 16/01/2001, § 1.5 b : https://www.douane.gouv.fr/sites/default/files/dana/files/6481.pdf ; BOD 6533 Q. 25 ; fiche douane « Avis … stockage de vin hors chais », 01/12/2020 : https://www.douane.gouv.fr/fiche/avis-de-la-douane-sur-lassouplissement-des-conditions-de-stockage-de-vin-hors-chais | lu (doctrine) |
| S10 | La DRM (CIEL, DTI+) a, en entrée comme en sortie, une ligne « **mouvements temporaires** » : « Prestations de service, relogement, ou pour élaboration à façon de vins mousseux […]. **Retour obligatoire à la propriété** ». Elle est détaillée en `embouteillage` (retour de prestation d'embouteillage hors site), `relogement`, `travail-a-facon`, `distillation-a-facon`. | Documentation fonctionnelle du DTI+ viti, v17 du 22/10/2025, § 3.7.1, 3.7.2.1, 3.11 : https://www.douane.gouv.fr/sites/default/files/2025-11/14/Documentation%20fonctionnelle%20DTI+%20viti_v17.pdf | vérifié (spécification officielle) |
| S11 | La DRM n'a **aucune rubrique « stock appartenant à des tiers »**. Le produit est déclaré par libellé fiscal ou code INAO, sans propriétaire. | même document (champs listés) | vérifié (absence) |
| S12 | **Changement de propriétaire sans déplacement** (vin vendu, laissé chez le vendeur ou le stockeur) : **aucun texte lu ne prévoit de document propre**. Le règl. 2018/273 art. 8 n'impose un document d'accompagnement qu'en cas de **transport**. L'art. 9 §1 a) exempte le transport **sans changement de propriétaire** entre locaux d'une même entreprise. La douane rattache ce cas au **sous-entrepositaire** : « Si les bouteilles sont cédées sur le site de l'apposition des capsules, le régime du travail à façon ne s'applique pas : l'EA « récoltant » doit alors être sous-entrepositaire, avec mandat partiel, chez le prestataire ». Pour une expédition directe depuis le prestataire, voir l'« enlèvement tiers » (§ 2.1, T6). | règl. (UE) 2018/273 art. 8, 9 (consolidé au 04/06/2025) ; BOD 6533 Q. 142 | vérifié (UE) ; lu (doctrine) ; **procédure exacte à vérifier auprès du service viticulture** |
| S13 | La déclaration de stock annuelle (vin et moût au 31 juillet, dépôt le 10 septembre) est due par « les producteurs, transformateurs, embouteilleurs et négociants **qui détiennent des stocks** ». Elle indique le « **lieu de détention** » et le « **type de titulaire du stock** (producteur ou négociant) ». En France elle se fait en ligne (service STOCK), **par installation de stockage**. | règl. (UE) 2018/273 art. 32 ; règl. (UE) 2018/274 art. 23 (consolidé au 12/03/2025) ; Code rural L. 665-21 ; manuel STOCK 2024 : https://www.douane.gouv.fr/sites/default/files/2024-08/26/manuel_STOCK_operateur.pdf | vérifié ; **qui déclare un vin détenu chez un tiers : à vérifier** (le texte dit « détiennent » ; le « titulaire » laisse penser au propriétaire) |

### 1.2 Réponses aux questions posées

- **Le tiers propriétaire doit-il être EA ?** S'il produit ou transforme du vin, oui (302 G I 1°, dès le premier litre : BOD 6533 Q. 11). S'il fait seulement **stocker** son vin chez un EA, deux cas :
  - EA sous-entrepositaire ;
  - non identifié, en mandat total : formule I, « connu au moyen de son numéro de TVA », par exemple un opérateur étranger (BOD 6533 Q. 105 et annexe III).
  
  Statut : lu (doctrine) / à vérifier.
- **Le vin d'autrui figure-t-il dans la DRM du détenteur ?** **Oui** : comptabilité matières par entrepôt fiscal, gérée globalement par le stockeur (S2–S5). Le propriétaire le fait sortir de **sa** DRM (« mouvements temporaires ») quand il quitte son entrepôt, et rentrer au retour (S10).
- **Comment la DRM distingue-t-elle les stocks de tiers ?** **Elle ne les distingue pas** (S11). La distinction se fait par la **comptabilité matières** : comptes individualisés (formule I) ou comptabilités séparées (formule II). Elle se fait aussi par l'**identification physique** : cuves au nom du propriétaire (S9).
- **Changement de propriétaire sans déplacement** : aucun DAE ni DSA prévu par un texte lu ; régime du sous-entrepositaire selon la douane (S12). **À vérifier**.

---

## 2. Prestation à façon (vinification, tirage, remuage, dégorgement, mise)

### 2.1 Règles douanières (circulation, comptabilité matières, pertes)

Source principale : **Circulaire du 19 février 2018, NOR CPAD1804153C**, « Modalités de mise en œuvre de l'enlèvement à la propriété […] et du travail à façon à l'aide de la téléprocédure EMCS-GAMMA », fiche 2 : https://www.douane.gouv.fr/sites/default/files/bod/src/dana/da/F_18-006.pdf. Statut : **lu (doctrine de 2018)**. Elle précède GAMMA2 (2025) et cite 302 D, aujourd'hui abrogé : **maintien à vérifier**.

| # | Règle | Statut |
|---|---|---|
| T1 | Le travail à façon (TAF) s'applique « lorsque les opérateurs se limitent à traiter les marchandises et à les **renvoyer** après traitement aux entrepositaires agréés qui les leur ont confiées ». **Le prestataire possède la qualité d'EA.** Le TAF « implique, en pratique, un **retour de la marchandise au donneur d'ordre** ». | lu |
| T2 | Exemples d'opérations : conditionnement (embouteillage, étiquetage, marquage, capsulage) ; **élaboration de vins mousseux : tirage, remuage, dégorgement** ; traitements à matériel spécifique (enrichissement soustractif, filtration, centrifugation, stabilisation tartrique). | lu |
| T3 | Statut du prestataire : EA « cautionné a minima pour la seule détention ». Sa responsabilité « peut être limitée à la détention physique ». La garantie couvre les produits mis en œuvre **et les produits finis** si leur nature change (ex. W200 → W300). | lu |
| T4 | Aller : le donneur d'ordre émet un **DAE vers le n° d'accise du prestataire**, avec la mention « **travail à façon** » en case 16f et la nomenclature **avant** façonnage. Le prestataire **apure** le DAE et « **intègre les marchandises dans sa comptabilité matières** ». | lu |
| T5 | Retour (solution à « privilégier ») : le **prestataire** émet un nouveau DAE vers le donneur d'ordre, avec la nomenclature et le code accise **après** façonnage (W200 → W300 possible). | lu |
| T6 | Autre retour : le **donneur d'ordre** émet le DAE en « **enlèvement tiers** » (autorisation préalable du service). Les quantités ne sont **pas** inscrites en sortie de sa comptabilité ; elles le sont en entrée à réception. **Vente directe depuis le prestataire** : soit le donneur d'ordre émet en enlèvement tiers vers l'acheteur et inscrit l'opération dans une « comptabilité matières des expéditions **indépendante** » (date, nature, n° et date des DAE), le prestataire tenant la sienne ; soit le prestataire émet le DAE et l'inscrit en sortie chez lui. | lu |
| T7 | « Le travailleur à façon comme tout EA tient une comptabilité matière et dépose une **DRM** pour les opérations réalisées. » Embouteilleurs et élaborateurs de mousseux ont en plus des **registres de manipulation** pour les produits du TAF. | lu |
| T8 | **Pertes** : « Les pertes et déchets constatés lors du façonnage sont **supportés par le travailleur à façon** » (fiscalement). Elles sont inscrites en sortie dès leur constatation et taxées au-delà de la déduction. Les taux de pertes sont dans CGI ann. IV 50-0 K à 50-0 M : méthode traditionnelle 1,5 % global des volumes élaborés en bouteilles ; option 3,5 % en cuves ou 6 % sous bois. | lu (circulaire) ; ann. IV 50-0 L, 50-0 M **vérifiés** |
| T9 | Avec la vendange : les raisins et moûts allant vers un prestataire circulent sous **MVV** depuis juin 2025 (§ 0). Le transport vers le chai d'**une autre entreprise** n'entre pas dans l'exemption de l'art. 9 §1 a) (même entreprise, sans changement de propriétaire, 70 km). | vérifié (UE) ; lu (fiche douane) |
| T10 | **Vinification hors du siège** : un EA récoltant fait vinifier chez un autre EA récoltant, sur autorisation du directeur régional. Conditions : **cuves séparées portant le nom du propriétaire, la qualité, la couleur et la quantité** ; contrat de location ; les **deux** tiennent une comptabilité matières ; la durée est limitée à la vinification (FML comprise), puis les « règles de la vinification à façon » s'appliquent. | BOD 6481 § 1.5 a — lu (doctrine de 2001) |
| T11 | Coopérative prestataire : la coopérative et le donneur d'ordre gardent le statut « récoltant » si **chacun tient une comptabilité matières** et si la coopérative « procède à une **individualisation des vins du donneur d'ordre** ». Une vinification **en commun** avec des tiers non associés fait perdre le statut récoltant (déclaration de production « SV12 »). | BOD 6533 Q. 22–23 — lu |
| T12 | Un négociant qui veut garder le statut récoltant pour ses vins de propriété : calendrier, dates de début et de fin dans les registres, cuveries distinctes, **deux comptabilités matières et deux DRM** (deux n°). | BOD 6533 Q. 24 — lu |

### 2.2 Registres (droit de l'UE) : qui inscrit quoi

| # | Règle | Source | Statut |
|---|---|---|---|
| R1 | « Producteur » au sens des déclarations : celui « qui transforme lui-même […] ou **qui les fait transformer pour son compte** ». Les définitions de récoltant, transformateur et embouteilleur visent aussi celui qui « **fait** réaliser pour son compte ». | règl. (UE) 2018/273 art. 2 §1 e), f), i) et §2 (consolidé au 04/06/2025) | vérifié |
| R2 | Le registre inscrit l'entrée et la sortie de chaque lot « à destination ou au départ de **leurs locaux** », ainsi que les opérations de l'art. 29 « **lorsque celles-ci sont effectuées dans leurs locaux** ». | règl. (UE) 2018/274 art. 13 §1 a) et c) (consolidé au 12/03/2025) | vérifié |
| R3 | Il est tenu « individuellement pour chaque entreprise » et « sur les lieux mêmes où les produits sont détenus ». | règl. 2018/273 art. 28 §4–5 | vérifié |
| R4 | Opérations à inscrire : pratiques œnologiques, traitements notifiables (enrichissement, acidification, désacidification, charbons, ferrocyanure, électrodialyse, DMDC, copeaux…), coupage, **embouteillage (nombre et contenance)**, **élaboration de mousseux**, vins de liqueur… | règl. 2018/273 art. 29 | vérifié |
| R5 | Pour ces opérations, il faut inscrire : date, nature et quantités mises en œuvre, quantité obtenue, produits ajoutés, désignation avant et après, **marquage des récipients avant et après**, et « **lorsqu'il s'agit d'un embouteillage à façon, le nom et l'adresse de l'embouteilleur** ». | règl. 2018/274 art. 16 §1 | vérifié |
| R6 | **Registre de cuvées** des mousseux : date de préparation, date de tirage, volume et composants (volume, TAV acquis et en puissance), liqueur de tirage, liqueur d'expédition, nombre de récipients, mention de sucre. | règl. 2018/274 art. 17 | vérifié |
| R7 | Pour chaque entrée ou sortie : n° de lot, date, quantité, produit, **référence du document d'accompagnement** ; les **récipients** sont identifiés (ou le lot si les récipients font ≤ 600 L). | règl. 2018/274 art. 15 | vérifié |
| R8 | Comptes séparés par catégorie, AOP, IGP… **et** pour saccharose, MCR, produits d'acidification et de désacidification, alcools, avec **nom et adresse du fournisseur** à l'entrée. | règl. 2018/274 art. 14, 18 | vérifié |
| R9 | Délais : entrée au plus tard le jour ouvrable suivant ; sortie et pertes au plus tard le 3e jour ouvrable ; enrichissement **le jour même**. En France : possible le 10 du mois suivant si un contrôle reste possible sur pièces. | règl. 2018/274 art. 20 ; CGI ann. II 286 I-II 1° | vérifié |
| R10 | **Registre informatisé (si Œnotrack sert de comptabilité matières)** : suites chronologiques **ininterrompues**, **compteur** d'enregistrement inaccessible et jamais remis à zéro, « après validation […] leur **annulation ou modification devient impossible** », journal automatique de chaque saisie, consultation en temps réel par la douane. | CGI ann. IV 50-00 D | vérifié |
| R11 | Le registre d'embouteillage est obligatoire pour l'EA qui embouteille « **pour leur propre compte ou pour le compte d'autrui** ». | BOD 6533 Q. 100 ; BOD 6481 § 2.3 a | lu |

**Lecture d'ensemble** (déduite de R2, R5 et T4–T7, **à faire confirmer**) :
- le **prestataire** inscrit dans **son** registre l'entrée, les opérations faites chez lui (intrants compris), les pertes et la sortie (retour) ;
- le **propriétaire** inscrit dans **son** registre la sortie vers le prestataire, l'entrée au retour et, pour un embouteillage à façon, le nom et l'adresse de l'embouteilleur ;
- les deux comptabilités se répondent par les **références des DAE ou MVV**.

### 2.3 Déclarations (récolte, production, stock, revendication)

| # | Règle | Source | Statut |
|---|---|---|---|
| D1 | Les déclarations de production, de stocks et de récolte (art. 31, 32, 33 du 2018/273) se font **en ligne**. La déclaration de récolte se fait aux conditions d'un décret. | Code rural L. 665-21 | vérifié |
| D2 | La **déclaration de production** est due par le **producteur** (R1, donc **le donneur d'ordre** qui « fait transformer pour son compte »). Elle indique le **lieu de détention des produits**, les fournisseurs, les volumes au terme de la fermentation alcoolique, lies comprises. | règl. 2018/273 art. 31 ; 2018/274 art. 22 | vérifié (texte) ; **application en France au prestataire ou au client : à vérifier** |
| D3 | Déclaration de récolte : récoltant ; destination des raisins (vinifiés par le déclarant « en tant que producteur », livrés à une coopérative, vendus…). En France, service **VENDANGES** (remplace Récolte, SV11 et SV12) : rubriques « Récolte vinifiée par le bailleur », « Récolte conservée en cave particulière » et « **Répartition des volumes dans les sites** ». Date limite : 10/12 pour les récoltants, 10/01 pour les caves coopératives et négociants vinificateurs. | règl. 2018/274 art. 24 ; tableau de correspondance Récolte / Vendanges (douane, 2025) : https://www.douane.gouv.fr/sites/default/files/2025-11/28/Tableau%20de%20correspondance%20Recolte%20vs%20Vendanges.pdf ; démarche négociant vinificateur : https://www.douane.gouv.fr/demarche/declarer-la-production-de-vin-dun-negociant-vinificateur | vérifié (rubriques) ; dates : lu ; **une vendange vinifiée chez un prestataire est-elle « conservée en cave particulière » avec le site du prestataire ? À vérifier** |
| D4 | **Ressortissants du CIVC et du CIVA : ils ne passent pas par VENDANGES**, ils déclarent à leur interprofession. | démarche douane ci-dessus | lu |
| D5 | Une coopérative peut déclarer pour ses apporteurs (mandat). Un récoltant qui a tout livré à la coopérative et garde moins de 10 hL pour sa consommation est dispensé. | règl. 2018/273 art. 31 §2 ; presse pro (Bergerac 2026) | vérifié (UE) / lu |
| D6 | **Déclaration de revendication** (AOC) : « Tout opérateur préalablement habilité et **vinifiant** une AOC » la présente. Le volume revendiqué « figure sur la comptabilité matière de l'opérateur ». | Code rural D. 644-5 | vérifié ; « vinifiant » appliqué au prestataire ou au donneur d'ordre : **à vérifier (ODG)** |
| D7 | Est un **opérateur** soumis à identification et **habilitation** auprès de l'ODG toute personne qui « participe effectivement » à la production, transformation, élaboration **ou conditionnement**. Le **prestataire** doit donc lui aussi être habilité pour les activités qu'il réalise. | Code rural L. 642-3 | vérifié |
| D8 | **Champagne** (cahier des charges homologué le 31/07/2025, BO agri du 07/08/2025) : https://info.agriculture.gouv.fr/boagri/document_administratif-677d59b2-d392-4220-9fa3-e65dbc723244/telechargement — | | |
| | – « Pour les centres réalisant le **pressurage pour le compte de tiers**, le registre des pesées précise […] le **nom de l'opérateur apportant les raisins**. Un ticket de pesée […] est délivré à celui-ci » (ch. II, II 1°) ; | | vérifié |
| | – carnet de pressoir : « le nom de l'opérateur ayant apporté les raisins » pour chaque marc (ch. II, II 2°) ; | | vérifié |
| | – déclaration de revendication valant déclaration de tirage : « nom et adresse du **demandeur** », n° EVV ou d'accise, « **lieu d'entrepôt du vin** » (ch. II, I 4°), ce qui laisse entendre que le demandeur peut faire entreposer ailleurs ; | | vérifié (texte) ; demandeur = propriétaire : à vérifier |
| | – transvasement : déclaration par « le **détenteur** des lots transvasés » ; registre tenu par « l'opérateur qui **effectue** l'opération » (ch. II, I 6° et II 3°) ; | | vérifié |
| | – étiquetage : mention de l'**élaborateur** ; « immatriculations prescrites par le **CIVC** » sur étiquetages et documents commerciaux (ch. I, XII f, h). | | vérifié |
| D9 | Déclarations d'**enrichissement, d'acidification, de désacidification, de concentration** : en ligne (L. 665-15). L'UE vise « les opérateurs qui **effectuent** les opérations », donc le prestataire. | Code rural L. 665-15 ; règl. 2018/273 art. 30 §2 | vérifié (texte) ; qui déclare en façon : à vérifier |

### 2.4 Pertes et intrants

- **Pertes** : supportées fiscalement par le **prestataire** (T8). Inscrites en sortie de **sa** comptabilité. Le propriétaire reçoit au retour le volume réellement renvoyé. Les pertes au-delà des seuils fixés par l'État membre sont signalées à l'administration (règl. 2018/274 art. 19). **Vérifié (UE) / lu (circulaire)**.
- **Intrants ajoutés** : inscrits par l'opérateur qui fait l'opération dans ses locaux (R2, R4, R8). Le saccharose, le MCR et les produits d'acidification ou de désacidification ont un **compte séparé** avec leur fournisseur (R8). Traçabilité selon le règl. 178/2002 art. 18 (§ 3). **Vérifié**.

---

## 3. Traçabilité (règl. (CE) 178/2002, art. 18)

Texte consolidé au 01/07/2024 (Office des publications, CELEX 02002R0178-20240701). **Vérifié.**
- Le §2 impose d'identifier « toute personne leur ayant fourni » une denrée ou une substance incorporée : intrants, vendange, vin reçu.
- Le §3 impose d'identifier « les entreprises auxquelles leurs produits ont été fournis ».

Le texte ne parle pas de « propriétaire ». Le prestataire qui **reçoit** le vin d'un client et le lui **rend** est un maillon : il doit pouvoir dire de qui il l'a reçu, ce qu'il y a incorporé (avec les lots des fournisseurs) et à qui il l'a rendu ou livré.

**Ce qu'il faut pouvoir montrer par propriétaire** (synthèse des sources ; la mention « par propriétaire » est une exigence **pratique** déduite de S8, S9, T10, T11 et du contrôle, pas d'un texte qui la formule ainsi) :
- les **entrées** : date, volume, produit, n° de lot, document d'accompagnement (DAE, MVV, ticket de pesée), origine ;
- les **contenants** : cuve, fût, latte, identifiés au nom du propriétaire ;
- les **opérations** faites (art. 29 du 2018/273) avec les intrants, leurs lots de fournisseur et les doses ;
- les **pertes** ;
- les **analyses** ;
- le **changement de catégorie** (W200 → W300 ; vin → vin mousseux) ;
- les **sorties** et retours avec les références des documents ;
- le **solde restant** chez le prestataire ;
- au conditionnement : nombre de récipients, contenance, n° de lot, CRD utilisées.

---

## 4. CRD, capsules et conditionnement pour un tiers

| # | Règle | Source | Statut |
|---|---|---|---|
| C1 | La capsule porte le **numéro d'agrément de la personne responsable de l'embouteillage** (« Récoltant » R, « Non récoltant » N ou E, n° de département, n° d'ordre). | CGI ann. IV art. 54-0 C a) | vérifié |
| C2 | « Dans le cas où un **négociant** est autorisé à embouteiller des boissons alcooliques **pour le compte d'un ou plusieurs autres entrepositaires agréés**, les bouteilles […] doivent être revêtues, par le soin de l'embouteilleur, d'étiquettes mentionnant obligatoirement le **nom et l'adresse de l'entrepositaire agréé pour le compte duquel l'embouteillage a été réalisé**. » | CGI ann. IV art. 54-0 C, dernier alinéa | vérifié |
| C3 | Étiquetage UE : en embouteillage à façon, « **mis en bouteille pour […]** » ou « **mis en bouteille pour […] par […]** ». Un embouteillage hors du lieu de l'embouteilleur (hors proximité immédiate) mentionne le lieu. « **Producteur** » désigne celui « par qui **ou pour le compte de qui** » est réalisée la transformation, y compris en vin mousseux. | règl. délégué (UE) 2019/33 art. 46 §1 c) et §2 (consolidé au 18/01/2025, inchangé) | vérifié |
| C4 | CRD en TAF : quand l'embouteillage et la pose des CRD sont faits par un tiers chez lui, la circulation du vin **et** des CRD « s'analyse comme un travail à façon ». CRD personnalisées ou collectives en droits suspendus : les bouteilles circulent sous DAE avec la mention case 17i « bouteilles revêtues de CRD », et les **droits sont acquittés en sortie de chai du récoltant donneur d'ordre**. CRD collectives achetées en droits acquittés et livrées chez le prestataire : pas de DAE au retour. | circulaire du 19/02/2018, fiche 2 § 4 (renvoie à la circ. 13-028, BOD 6987 du 29/08/2013) | lu (doctrine) |
| C5 | Le récoltant peut faire poser **ses** CRD par le prestataire en TAF, avec retour. Sous-entrepositaire en mandat total : ce sont les CRD **« non-récoltant » du prestataire** qui sont posées. Le prestataire inscrit les CRD en entrée de sa comptabilité matières et en sortie au retour des bouteilles. | BOD 6533 Q. 113, 130, 141 | lu (doctrine de 2001) |
| C6 | L'EA est « **comptable des droits représentés par les capsules reçues** » et les intègre dans sa comptabilité matières. Il donne une caution pour les capsules reçues, utilisées ou manquantes (sauf dispositions propres au vin). La DRM a des comptes CRD par catégorie fiscale et contenance (RG24 à RG29 du DTI+). | CGI ann. IV 54-0 U, 54-0 Y ; DTI+ v17 | vérifié |
| C7 | Depuis le 01/06/2019, la pose de CRD est **facultative**. | presse professionnelle | à vérifier |
| C8 | Champagne : **aucune bouteille ne circule** « sauf entre deux sites du même opérateur ou entre deux opérateurs » si elle n'est pas « terminée, habillée et revêtue d'un étiquetage conforme ». Les vins sur lattes peuvent donc circuler entre deux opérateurs (prestataire ↔ client). | cahier AOC Champagne 31/07/2025, ch. I, XII g | vérifié |

---

## 5. Ce qu'Œnotrack doit enregistrer et produire

Propositions déduites des règles ci-dessus. Les mentions **[texte]** renvoient à une règle vérifiée, les mentions **[pratique]** à une exigence de contrôle ou de doctrine.

### 5.1 Données
1. **Propriétaire** de chaque lot et de chaque portion, distinct du **détenteur** (l'entrepôt fiscal où se trouve le vin). Un partenaire porte son n° d'accise, son n° EVV, son statut (EA récoltant, EA négociant, coopérative, sans statut, étranger) et, en Champagne, son immatriculation CIVC [texte : 286 J IX, 50-00 G ; cahier Champagne XII h].
2. **Nature de la relation** pour chaque lot de tiers : `stockage` (relogement), `vinification hors siège`, `travail à façon` (avec retour obligatoire), `sous-entrepositaire` (formule I ou II), `pressurage pour compte de tiers` [pratique : S8, S9, T1, T10].
3. Contrat ou **autorisation** : date et service de l'autorisation de relogement ou de vinification hors siège, date de fin (fin de campagne) [pratique : S9, T10].
4. **Entrepôt fiscal** : n° d'accise par site ; un « site d'exploitation » peut regrouper des chais [texte : 286 H, 50-00 B].
5. **Contenants identifiés au nom du propriétaire**. Interdiction de mélanger dans un même contenant des vins de propriétaires différents (assemblage, réunion au versement, lots de cuve automatiques, ouillage, lies récupérées), sauf **transfert de propriété** enregistré exprès [pratique : S9, T10, T11 ; texte : 2018/274 art. 15 §3].
6. **Documents** : DAE aller avec la mention « travail à façon » et le DAE retour ; MVV pour raisins et moûts ; DAE « transfert pour relogement » ; référence d'enlèvement tiers ; ticket de pesée au nom de l'apporteur [texte et doctrine : T4–T6, T9, S9, D8].
7. **Changement de nature au façonnage** : nomenclature et code accise avant et après (W200 → W300) [doctrine : T5].
8. **Pertes de façonnage** supportées par le prestataire, et intrants ajoutés chez lui avec le lot du fournisseur [T8, R8].
9. **CRD** : à qui elles appartiennent (donneur d'ordre ou prestataire), personnalisées ou collectives, en droits suspendus ou acquittés, entrées et sorties dans la comptabilité du prestataire [C1, C4–C6].
10. **Embouteillage à façon** : nom et adresse de l'embouteilleur dans le registre du propriétaire ; mentions « mis en bouteille pour … par … » [R5, C2, C3].

### 5.2 Productions
1. **Comptabilité matières du détenteur, par entrepôt fiscal**, qui inclut les vins des tiers. Vue par propriétaire : comptes individualisés (formule I) ou comptabilité séparée par sous-entrepositaire (formule II) [S5, S8].
2. **DRM du détenteur**, avec les lignes « mouvements temporaires » (travail à façon, relogement, embouteillage). **DRM du propriétaire** : sortie « mouvements temporaires » à l'aller et entrée « retour de travail à façon » ou « retour de relogement » [S10]. Œnotrack prépare déjà la DRM (document expérimental) : il manque ces rubriques et le choix « de qui est cette DRM ».
3. **Relevé par propriétaire** (bilan de prestation) : reçu, intrants ajoutés, opérations, pertes, rendu, solde chez le prestataire, documents [pratique ; 178/2002 art. 18].
4. **Registre de cuvées et d'embouteillage** du prestataire pour les produits du TAF [R6, R11].
5. **Champagne** : registre des pesées avec le nom de l'opérateur qui apporte les raisins et un ticket remis à celui-ci ; carnet de pressoir avec le nom de l'apporteur ; déclaration de revendication avec le « lieu d'entrepôt du vin » ; déclaration de transvasement par le **détenteur** [D8]. Œnotrack a déjà le registre, le carnet et les déclarations : vérifier la présence de ces champs.
6. **Données pour VENDANGES / la déclaration de production du client** : volumes par site de vinification [D3].

### 5.3 Contrainte forte à signaler
**CGI ann. IV 50-00 D** (vérifié) : si Œnotrack tient lieu de **comptabilité matières ou de registres vitivinicoles informatisés**, il faut :
- un compteur d'enregistrement inaltérable ;
- des suites chronologiques ininterrompues ;
- **aucune modification ni annulation après validation** ;
- un journal automatique des saisies.

Or Œnotrack **rejoue** des opérations qu'on peut corriger ou supprimer. Il faut alors soit des écritures **figées** avec contre-passation et une numérotation continue, soit présenter Œnotrack comme un outil de préparation et non comme le registre légal. Cela concerne toute la cave, pas seulement les tiers.

---

## 6. Points à vérifier (avant d'écrire du code)

1. Date d'abrogation effective du CGI 302 G et texte qui le remplacera (CIBS ou décret) ; maintien des BOD 6481, 6533 et de la circulaire du 19/02/2018 après la bascule vers GAMMA2 et les ordonnances 2021-1843 et 2023-1210.
2. **Changement de propriétaire sans déplacement** : quel enregistrement attend la douane (sous-entrepositaire, DAE fictif, simple écriture « transfert de propriété ») ? L. 311-39 6° vise les « transferts de propriété » dans les comptabilités, sans détail lu.
3. **Ligne DRM du prestataire** à l'entrée du vin d'un client : « mouvements temporaires » (dont les sous-rubriques sont libellées « retour de… ») ou autre rubrique ?
4. **Déclaration de production et de stock** quand la vinification est faite à façon : le client déclare-t-il avec « lieu de détention = prestataire » (sens du texte de l'UE) ? Le prestataire déclare-t-il aussi ? Comment éviter le double compte dans VENDANGES et STOCK ?
5. **Déclaration de revendication** (D. 644-5, « opérateur vinifiant ») et habilitation ODG : client, prestataire, ou les deux ?
6. Déclarations d'enrichissement et d'acidification en façon : prestataire (« qui effectuent ») ou client ?
7. Texte exact du **décret n° 2025-590** (facture tenant lieu de DSA) et caractère facultatif des CRD.
8. Champagne : règles propres du CIVC sur l'élaboration pour autrui (vins sur lattes, échanges en cours d'élaboration, statuts RM, RC, NM, CM, SR, ND, MA) — texte non lu ici (extranet INAO inaccessible).
9. Consolidations de l'UE lues : 2018/273 au 04/06/2025, 2018/274 au 12/03/2025, 2019/33 au 18/01/2025. Vérifier qu'aucune modification ne leur est postérieure.

## 7. Questions à poser à l'exploitation

1. Faites-vous du **travail à façon** (avec retour au client), du **stockage ou relogement** (vin qui ne vous appartient pas, gardé sans le travailler), ou du **sous-entrepôt** (le client vend depuis votre chai) ? Pour quels clients et quelles opérations : pressurage, vinification, tirage, remuage, dégorgement, mise ?
2. Les clients sont-ils **tous EA** ? Y en a-t-il sans statut (particuliers, étrangers) ?
3. Qui émet le **DAE de retour** : vous ou le client (enlèvement tiers) ? Des clients font-ils **expédier directement** depuis votre chai à leurs acheteurs ?
4. Votre service viticulture vous a-t-il donné une consigne pour la **DRM** (rubrique « mouvements temporaires ») et pour la **déclaration de stock** du vin des clients ?
5. Avez-vous une **autorisation de relogement** ou de **vinification hors siège** (date, durée) ?
6. Quelles **CRD** posez-vous pour les clients (les leurs ou les vôtres, « R » ou « N ») ? Qui les achète ?
7. En Champagne : faites-vous du **pressurage pour compte de tiers** (registre des pesées au nom de l'apporteur) ? Élaborez-vous des **vins sur lattes** rendus à des récoltants (RC, RM) ? Qui dépose la **déclaration de revendication** et la **déclaration de transvasement** ?
8. Êtes-vous à la fois **récoltant** et **négociant ou prestataire** (deux comptabilités, deux DRM, deux n°) ?
9. Voulez-vous qu'Œnotrack serve de **comptabilité matières légale** (contraintes de 50-00 D : écritures figées) ou seulement à préparer les déclarations ?

---

## 8. Les 10 règles les plus importantes

| # | Règle | Source | Statut |
|---|---|---|---|
| 1 | Producteurs et transformateurs de vin, et détenteurs en suspension, sont **EA**. La comptabilité matières est tenue **par entrepôt fiscal**. | CGI 302 G I, II, III ; ann. II 286 H, 286 I | vérifié |
| 2 | Le registre est tenu **là où le vin est détenu** et inscrit les entrées, sorties et opérations faites **dans les locaux** de celui qui le tient. Le vin d'un client figure donc dans le registre du **détenteur**. | règl. (UE) 2018/273 art. 28 §5 ; 2018/274 art. 13 §1 | vérifié |
| 3 | Le stockeur gère « globalement » dans **sa** comptabilité matières les produits que des tiers lui confient. Il n'existe pas d'obligation pour le propriétaire. | BOD 6533 Q. 19 | lu (doctrine de 2001), à vérifier |
| 4 | Le prestataire à façon est **EA**. Il **intègre** le vin du client dans sa comptabilité matières et dépose une **DRM**. Le TAF suppose le **retour au donneur d'ordre** : DAE aller avec la mention « travail à façon », DAE retour de préférence émis par le prestataire. | circulaire du 19/02/2018, NOR CPAD1804153C | lu, à vérifier |
| 5 | Les **pertes** de façonnage sont supportées par le **prestataire**. | même circulaire | lu, à vérifier |
| 6 | Le « producteur » au sens des déclarations est aussi celui qui « **fait transformer pour son compte** ». La déclaration de production indique le **lieu de détention**. La déclaration de stock porte sur ceux qui **détiennent**, avec le lieu de détention et le type de titulaire. | règl. 2018/273 art. 2 §2, 31, 32 ; 2018/274 art. 22, 23 | vérifié (texte) ; application en façon à vérifier |
| 7 | Les cuves d'un vin relogé ou vinifié pour autrui sont **séparées et identifiées au nom du propriétaire**. Le relogement circule sous un DAE « transfert pour relogement » et revient avant la fin de la campagne. | BOD 6481 § 1.5 ; fiche douane du 01/12/2020 | lu, à vérifier |
| 8 | La DRM a la ligne « **mouvements temporaires** » (prestation de service, relogement, travail à façon, embouteillage : « retour obligatoire à la propriété »). Elle n'a **aucune** rubrique « stock de tiers ». | DTI+ viti v17 (22/10/2025) | vérifié |
| 9 | Embouteillage à façon : nom et adresse de l'embouteilleur au registre du propriétaire. Étiquette « mis en bouteille pour … par … ». Un négociant qui embouteille pour d'autres EA met **le nom et l'adresse de l'EA pour le compte duquel** il embouteille. La CRD porte l'agrément du **responsable de l'embouteillage**. | règl. 2018/274 art. 16 §1 e ; 2019/33 art. 46 ; CGI ann. IV 54-0 C | vérifié |
| 10 | Un registre informatisé tenant lieu de comptabilité matières doit être **non modifiable après validation** (compteur, suites ininterrompues, journal). | CGI ann. IV 50-00 D | vérifié |
