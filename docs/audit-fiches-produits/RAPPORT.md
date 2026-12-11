# Audit — lecture des fiches techniques (FT) et des fiches de données de sécurité (FDS) des produits

Œnotrack 0.83.0-alpha.1 → 0.84.0-alpha.1 — 07/12/2026.

**Question de l'exploitation :** les informations des produits d'hygiène, puis des produits œnologiques, sont-elles reconnues et entrées automatiquement depuis leurs FT et FDS, par l'assistant IA et par la lecture automatique (script) quand l'IA n'est pas utilisée ?

**Réponse courte :**
- **Avant (0.83)**, la lecture automatique sans IA reprenait **31 %** des informations des produits d'hygiène et **53 %** de celles des produits œnologiques. Les protections individuelles (2 %), les premiers secours (0 %), la composition (5 %) et tout l'emploi d'un produit d'hygiène (concentration, température, temps de contact, mode d'emploi : 0 %) n'étaient pas lus. Pour un intrant, ni la sécurité (pictogrammes, phrases H, protections, secours, urgence) ni la famille, la forme, le conditionnement ou la dose maximale n'étaient lus.
- **Avec l'IA**, 80 à 82 % étaient justes, mais la FT et la FDS d'un même produit étaient lues séparément : rien ne les réunissait, et le dernier document lu écrasait le précédent.
- **Après (0.84)**, sur les mêmes champs : script **55 %** (hygiène) et **63 %** (œnologie, 61 % en comptant les nouveaux champs) ; **Claude 85 % / 92 %**, **Gemini 86 % / 92 %**. La FT et la FDS sont réunies, chaque information prise dans le bon document, et les désaccords montrés.

## Documents examinés (hors dépôt)

Les documents réels de l'exploitation (Drive : Produits Entretien et Produits œnologiques) ne sont **ni dans le dépôt ni dans les fixtures**. Les textes extraits, la référence établie à la main par document, les réponses des IA et les scripts du banc d'essai sont conservés hors dépôt.

| Ensemble | Documents | Avec référence |
|---|---|---|
| Produits d'hygiène et de maintenance | 53 FT, 52 FDS | 105 |
| Produits œnologiques | 103 FT, 105 FDS (+ 9 documents sans référence : certificats, tirages) | 208 |

La référence a été établie document par document (valeur attendue de chaque champ, tel que le document l'écrit). Les protections individuelles ont une référence séparée pour 157 FDS : **systématiques** (exigées à chaque utilisation) et **selon les cas** (avec leur condition).

## Méthode

Le banc d'essai appelle **les vraies fonctions de l'application** (concaténées comme dans `test/engine.test.js`) :
1. texte de chaque PDF extrait comme dans l'application (pdf.js, lignes reconstituées) ;
2. lecture par le script : avant `fdsAnalyser` / `ficheInfosScript` / `ficheDetections`, après `fpLire` ;
3. lecture par l'IA : avant les usages `fdsHygiene` et `completer` séparés, après une seule consigne `iaPromptFicheProduit` lue par `iaLireFicheProduit` (services réels : Claude Sonnet 5.5, Gemini Flash) ;
4. réunion : avant la fusion propre à chaque écran, après `fpFusion` (script + IA, au cas par cas) ;
5. comparaison à la référence champ par champ (texte : mots communs ; nombres, dates, codes : valeur exacte ; fabricant : premier mot).

## Constats (avant 0.84)

| N° | Constat | Effet |
|---|---|---|
| P01 | Les lettres en faux gras des PDF (mêmes mots écrits deux fois au même endroit) étaient lues en double (« PRO PRO FOOD FOOD ») | nom, fabricant et rubriques non reconnus |
| P02 | En-têtes et pieds de page répétés (« Quick-FDS … », « Page 2/8 ») pris pour des valeurs | dates, versions, compositions fausses |
| P03 | Dates « 20-mars-2025 », « March 20, 2025 », « 5 janv. 2024 », date d'impression préférée à la date de révision, « remplace la version du … » pris pour la révision | date fausse ou absente (50 %) |
| P04 | Versions « 1 . 1 », « Version CLP : N°5 », « révision 5 », « version 8.1 (08-09-2025) » non reconnues | 36 % |
| P05 | Fabricant : l'étiquette elle-même (« Fabricant/Distributeur »), le titre de la rubrique 1 (« … de la société/l'entreprise »), une adresse sur la même ligne | 33 % (hygiène) |
| P06 | Composition : seuls les noms connus étaient cherchés ; aucun ancrage sur le n° CAS ni sur la concentration | 5 % |
| P07 | Protections : toutes les protections citées étaient cochées, même « en cas de ventilation insuffisante » ou « si nécessaire » ; un intitulé seul (« Protection des yeux / du visage ») comptait comme exigence | 2 % justes, beaucoup en trop |
| P08 | Premiers secours non lus | 0 % |
| P09 | Rubrique écrite sur la ligne de son titre (« 10.5. Matières incompatibles : … », « 8.2. Protection des mains : … ») ignorée | incompatibilités, stockage, protections manquants |
| P10 | FT d'un produit d'hygiène : concentration, température, temps de contact, rinçage, mode d'emploi jamais lus par le script | 0 % |
| P11 | FT et FDS d'un même produit lues séparément, sans réunion : la dernière lue écrase la précédente, sans dire quel document a fourni quoi | informations perdues |
| P12 | IA : FDS coupée aux 20 000 premiers caractères (souvent avant la rubrique 8) ; scans sans texte jamais envoyés en images | protections, incompatibilités manquantes |
| P13 | IA : consignes séparées pour l'hygiène et les intrants, sans les champs de sécurité pour un intrant | sécurité des intrants jamais lue |
| P14 | Intrant : ni rubrique de sécurité, ni forme, ni conditionnement dans la fiche ; dose maximale lue nulle part | rien à enregistrer |
| P15 | Dépôt groupé : un document ne pouvait créer qu'un intrant (jamais un produit d'hygiène ou de maintenance), sans regroupement FT + FDS | doubles saisies |
| P16 | Genre du document (FT, FDS, certificat) : les mots d'un certificat cités dans une FDS l'emportaient sur le nom du fichier | 90 % |
| P17 | Fabricant d'une FT d'intrant cité sans forme juridique (« … SOFRALAB et ne peut être modifié … ») non reconnu | 39 % sans IA |
| P18 | Plage de concentration (« 1 à 3 % ») perdue derrière une valeur seule citée avant (« diluer à 2 % ») | concentration fausse |

## Corrections (0.84.0-alpha.1), choix validés par l'exploitation

- **Sécurité des intrants « comme l'hygiène »** : mention d'avertissement, pictogrammes, phrases H, protections, matières incompatibles, premiers secours, numéro d'urgence ; nouvelle rubrique « Sécurité (FDS) » de la fiche, colonnes de la fiche récapitulative (P13, P14).
- **Champs des intrants** : famille, dose maximale (reportée sur les règles qui n'en ont pas, « à vérifier »), forme, conditionnement, unité (jamais changée sur un intrant existant) (P14).
- **Création « les deux »** : dépôt groupé qui réunit la FT et la FDS d'un même produit et crée un produit d'hygiène, de maintenance ou un intrant (sorte proposée, modifiable) ; fiche d'un produit d'hygiène qui lit plusieurs documents à la fois (P11, P15).
- **Priorité « au cas par cas »** : codes (phrases H, pictogrammes), dates, version et numéro d'urgence d'après le script ; textes et classements d'après l'IA ; sans IA, le script seul, corrigé (P01–P10, P16–P18).
- **Protections « systématiques + note »** : seules les protections exigées à chaque utilisation sont cochées ; les autres sont notées avec leur condition (« Protection respiratoire : en cas de ventilation insuffisante ») (P07).
- **Scans « oui, les images »** : un document sans texte part en images à l'IA (P12).
- **FT et FDS « selon la rubrique »** : la FT pour l'emploi, la FDS pour la sécurité et la composition, sinon le plus récent ; les valeurs différentes sont montrées dans la revue (P11).

## Mesures après correction (% de champs justes)

Claude : produits d'hygiène mesurés après la dernière précision de la consigne (unité « pur »), produits œnologiques au premier essai ; Gemini : premier essai.

Mêmes documents, même référence. « Non lu » : champ que l'application ne lisait pas. Les champs de date et de version comptent désormais aussi les FT (avant : FDS seulement).

### Produits d'hygiène (105 documents : 53 FT, 52 FDS)

| Champ | Script avant | Script après | Claude avant | Claude après | Gemini avant | Gemini après |
|---|---|---|---|---|---|---|
| Nom | 48 % | 90 % | 96 % | 97 % | 96 % | 99 % |
| Fabricant | 33 % | 50 % | 76 % | 89 % | 74 % | 90 % |
| Nature | 24 % | 38 % | 92 % | 86 % | 92 % | 97 % |
| Forme | 48 % | 62 % | 86 % | 82 % | 86 % | 82 % |
| Composition | 5 % | 28 % | 36 % | 76 % | 24 % | 71 % |
| Date de révision | 50 % | 77 % | 96 % | 88 % | 96 % | 93 % |
| Version | 36 % | 58 % | 60 % | 88 % | 57 % | 73 % |
| Mention d'avertissement | 68 % | 72 % | 100 % | 100 % | 96 % | 96 % |
| Pictogrammes | 83 % | 83 % | 85 % | 83 % | 83 % | 83 % |
| Phrases H | 86 % | 86 % | 86 % | 86 % | 86 % | 86 % |
| Protections systématiques | 2 % | 48 % | 61 % | 85 % | 62 % | 89 % |
| Protections selon les cas | 0 % | 76 % | non lu | 83 % | non lu | 87 % |
| Matières incompatibles | 38 % | 45 % | 77 % | 85 % | 71 % | 81 % |
| Stockage | 45 % | 56 % | 88 % | 94 % | 89 % | 94 % |
| Premiers secours | 0 % | 68 % | 100 % | 95 % | 100 % | 94 % |
| N° d'urgence | 89 % | 89 % | 98 % | 100 % | 100 % | 100 % |
| Concentration min. / max. | 0 % | 25 / 34 % | 72 / 89 % | 83 / 80 % | 92 / 91 % | 86 / 89 % |
| Unité de concentration | 0 % | 48 % | 85 % | 79 % | 88 % | 75 % |
| Température | 0 % | 22 % | 97 % | 88 % | 94 % | 94 % |
| Temps de contact | 0 % | 11 % | 86 % | 75 % | 86 % | 78 % |
| Mode d'emploi | 0 % | 17 % | 89 % | 55 % | 75 % | 57 % |
| Rinçage | non lu | 72 % | non lu | 94 % | non lu | 94 % |
| Contact alimentaire | non lu | 52 % | non lu | 87 % | non lu | 100 % |
| Utilisable en bio | non lu | 82 % | non lu | 91 % | non lu | 100 % |
| Couleur | non lu | 12 % | non lu | 73 % | non lu | 65 % |
| **Global (champs lus avant)** | **31 %** | **55 %** | **82 %** | **85 %** | **80 %** | **86 %** |

### Produits œnologiques (208 documents : 103 FT, 105 FDS)

| Champ | Script avant | Script après | Claude avant | Claude après | Gemini avant | Gemini après |
|---|---|---|---|---|---|---|
| Genre (FT / FDS) | 90 % | 98 % | 90 % | 98 % | 90 % | 98 % |
| Nom | 89 % | 87 % | 89 % | 94 % | 89 % | 94 % |
| Date de révision | 75 % | 91 % | 75 % | 96 % | 75 % | 96 % |
| Version | 27 % | 30 % | 27 % | 81 % | 27 % | 90 % |
| Fabricant | 39 % | 93 % | 88 % | 100 % | 88 % | 100 % |
| Composition | 8 % | 13 % | 79 % | 82 % | 71 % | 76 % |
| Dose d'emploi | 46 % | 46 % | 81 % | 86 % | 78 % | 81 % |
| Mode d'emploi | 45 % | 45 % | 82 % | 83 % | 73 % | 83 % |
| Stockage | 49 % | 50 % | 97 % | 99 % | 97 % | 97 % |
| Conservation | 31 % | 31 % | 98 % | 91 % | 96 % | 93 % |
| Allergènes | 89 % | 89 % | 89 % | 94 % | 89 % | 100 % |
| Famille | non lu | 46 % | non lu | 80 % | non lu | 90 % |
| Dose maximale | non lu | 46 % | non lu | 51 % | non lu | 51 % |
| Unité de stock | non lu | 51 % | non lu | 63 % | non lu | 68 % |
| Forme | non lu | 51 % | non lu | 87 % | non lu | 90 % |
| Conditionnement | non lu | 28 % | non lu | 96 % | non lu | 93 % |
| Mention d'avertissement | non lu | 54 % | non lu | 100 % | non lu | 100 % |
| Pictogrammes | non lu | 94 % | non lu | 94 % | non lu | 100 % |
| Phrases H | non lu | 92 % | non lu | 97 % | non lu | 97 % |
| Protections systématiques | non lu | 48 % | non lu | 78 % | non lu | 91 % |
| Matières incompatibles | non lu | 73 % | non lu | 84 % | non lu | 84 % |
| Premiers secours | non lu | 90 % | non lu | 99 % | non lu | 97 % |
| N° d'urgence | non lu | 85 % | non lu | 85 % | non lu | 85 % |
| **Global (champs lus avant)** | **53 %** | **63 %** | **80 %** | **92 %** | **79 %** | **92 %** |
| **Global (tous les champs)** | — | **61 %** | — | **88 %** | — | **90 %** |

## Écarts qui restent, et pourquoi

- **Mode d'emploi d'un produit d'hygiène (55–57 % avec l'IA, document par document)** : la consigne demande « préparation et mise en œuvre » ; la référence reprenait souvent la description d'usage (« désodorisant d'atmosphère… ») ou un texte de la FDS. Dans l'application, la FT et la FDS sont lues ensemble : la FT fournit le mode d'emploi. La mesure document par document pénalise donc les FDS, qui n'en ont pas.
- **Unité de concentration** : les produits prêts à l'emploi (« pur ») n'étaient pas demandés explicitement à l'IA (71 % avec Claude au premier essai) ; la consigne le précise désormais (79 %), et le script reconnaît aussi « sans dilution », « non dilué », les aérosols. Les autres écarts d'un essai à l'autre (± 3 points) tiennent aux réponses du modèle.
- **Dose maximale (51 %)** : la moitié des références sont des renvois sans valeur (« doses légales suivant l'annexe… », « voir la réglementation ») : l'application ne retient qu'une valeur chiffrée, ce qui est voulu. Les écarts restants sont des conversions justes comptées fausses par la comparaison (12,9 cL/hL = 129 mL/hL ; 1 g/L = 100 g/hL).
- **Version des FT d'intrants (30 % sans IA)** : beaucoup de FT n'ont qu'une date (dans le nom du fichier ou en pied de page) ; la version vient alors de l'IA.
- **Pictogrammes et phrases H (83–86 %)** : identiques sans et avec IA (le script fait foi) ; les écarts sont des FDS scannées et des mélanges où la référence a retenu les substances de la rubrique 3.
- **Contact alimentaire d'un intrant (23 % sans IA)** : rarement écrit en toutes lettres dans une FT d'intrant ; l'IA le lit mieux (Gemini 92 %).

## Tests

- `test/engine.test.js`, bloc 127 : lecture des formats relevés (textes **entièrement fictifs**, `test/fixtures/fiches-produits/textes-fictifs.json`), réunion FT + FDS et conflits, priorités script / IA, consigne et lecture de l'IA, propositions, création d'un intrant, d'un produit d'hygiène et de maintenance, dose maximale, fiche récapitulative, fixture `base-0.84.0-alpha.1-fiches-produits.json`, compatibilité avec la 0.83.0-alpha.1 gelée.
- `test/t151.mjs` : formulaire de l'intrant (sécurité), dépôt groupé d'une FT et d'une FDS, produit d'hygiène depuis sa FT et sa FDS, anglais au téléphone.

## Contrôle du 07/12/2026 sur les documents de l'exploitation (version reprise dans la 0.84.0-alpha.1)

Quinze documents de l'exploitation (dossier partagé, **hors dépôt**) : trois FT et trois FDS de produits de nettoyage d'un même fabricant et d'un autre, une FT de graisse alimentaire (maintenance), quatre FT ou fiches produit et quatre FDS d'intrants œnologiques de deux fournisseurs (une FT scannée). Lecture dans le navigateur avec le code de l'application (dépôt groupé), puis par Claude et Gemini avec les consignes de l'application.

- **Stabilité** : quinze documents lus à la suite sans hausse de mémoire (29 → 31 Mo), aucune erreur.
- **Script — défauts trouvés et corrigés** :
  - température et temps de contact d'une FT d'hygiène pris à côté du texte (« érature », « contact : 15 ») : la recherche se faisait sur la liste des lignes jointe par des virgules et la valeur était recopiée d'un texte décalé — désormais « de 20 à 60 °C », « 15 à 30 minutes », « Ambiante à 60 °C » ;
  - trois FDS d'intrants œnologiques prises pour des produits d'hygiène : « œnologie » plié en « onologie » n'était pas reconnu, et les conseils de nettoyage de la rubrique 6 (« nettoyer les sols ») l'emportaient — la rubrique 1.2 (« Utilisation identifiée ») fait foi ;
  - composition absente de quatre FDS : n° CAS écrit avec des espaces (« 16731 - 55 - 8 »), titre de la rubrique 3 absent du texte (dessiné en image), n° INDEX (« 016-094-00-1 ») pris pour un n° CAS ;
  - nom d'une FT : titre répété par la mise en page (« MOUSNET MOUSNET »), slogan en gros caractères pris pour le nom alors que le fichier nomme le produit ;
  - couleur suivie de la rubrique suivante sur la même ligne (« beige • Pectinase … »).
- **IA** : quatorze documents en texte lus sans erreur par les deux services (Claude 2,6–4,6 s, Gemini 4,2–6,7 s par document) ; noms, fabricants, mentions, phrases H et compositions concordants ; Claude omet parfois les pictogrammes (le script fait foi pour eux) ; Gemini a pris une fois la plage d'un autre usage pour la concentration (« 0,2 à 20 % » au lieu de « 0,2 à 0,7 % ») et a réuni plusieurs temps de contact — les valeurs proposées restent à relire et à cocher avant d'être appliquées ; la famille d'un produit à base de chitosane est mieux lue par l'IA que par le script (« sulfitage » à tort).
- **Reste** : une FDS dont les n° CAS sont coupés à l'intérieur (« 9012 - 7 6 - 4 ») n'a pas de composition sans l'IA ; la FT scannée passe par la reconnaissance de caractères ou les images envoyées à l'IA (chemin couvert par `t39` et `t151`).
- Tests ajoutés au bloc 127 (textes fictifs reprenant ces mises en page).

## Correction du 11/12/2026 (0.99.0-alpha.2) : formulaire ouvert pendant un dépôt

Constat de l'exploitation (captures) : après l'import d'une FDS, les protections à porter sont bien détectées, mais la rubrique
« Sécurité » du formulaire n'est pas complétée (cases des pictogrammes et des protections).

| Constat | Cause | Correction |
|---|---|---|
| Pictogrammes de danger et protections lus, puis absents du formulaire ouvert et effacés à « Enregistrer » | Le suivi du formulaire comparait une liste vide (`[]`) à un champ absent (`''`) : la liste n'était jamais reconnue « non modifiée » | Règle déplacée dans le moteur (`fpSuiviFormulaire`) : liste vide, case décochée et champ absent sont un même « vide » ; la rubrique « Sécurité (FDS) » s'ouvre après le dépôt |
| Produit d'hygiène : seuls six textes suivaient (concentration, mention, pictogrammes, protections perdus de même) | Liste de champs suivis incomplète | Tout champ qu'un dépôt écrit est suivi (`FP_SUIVI_CLES`, contrôlé par un test) ; même chose pour les produits de maintenance |
| Protections d'un second document restées décochées dans la revue | « Changerait une valeur » : décoché par défaut | Pictogrammes et protections : ce que le document ajoute est coché d'office et s'ajoute à la liste ; rien n'est retiré |
| « H319 : Provoque une s é v è re irritation » | Le PDF écrit les lettres accentuées dans des morceaux séparés, réunis avec des espaces | Morceaux de lettres qui se touchent recollés (textes des FT et FDS seulement, jamais les barèmes) |
| Champs « Allergènes : précisions » et « Utilisation en bio : précisions » inutiles | Les allergènes se cochent, le bio se règle par revendication | Champs retirés du formulaire et de l'import ; un texte déjà enregistré reste lisible et retirable |

Tests : bloc 156 du moteur, `t172` (documents fictifs).
