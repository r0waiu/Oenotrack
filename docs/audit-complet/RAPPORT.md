# Audit complet multi-axes — Œnotrack 0.86.0-alpha.2

08/12/2026 · lecture seule, aucun fichier du dépôt modifié · six audits parallèles (sécurité locale et cloud ; sécurité audit, IA et imports ; ergonomie, accessibilité et langues ; stabilité et intégrité ; métier et calculs ; IA, extracteurs et modules annexes), constats critiques revérifiés dans le code.

Niveaux : **Critique** (perte ou corruption de données, erreur de traçabilité réglementaire, saisie faussée sans message) · **Majeur** · **Mineur** · **Optimisation**. Preuve : **C** = confirmé dans le code ou par un essai chiffré, **P** = plausible, à confirmer.

Mesure objective : `node test/engine.test.js` → **2 164 assertions passées, 0 échec**, puis arrêt : `pdf-lib` introuvable dans `/opt/npm-tools` (voir F-M5). Scripts d'essai hors dépôt (`s2.js`…`s13.js` métier, `e1.cjs`…`e10.cjs` extracteurs, `lignee.js`, `gros.js`, `fuzz.js` stabilité, `tables.cjs` traductions).

Deux points de la demande ne correspondent pas au code : **pas de TypeScript** (JavaScript/JSX sans typage, voir F-O4) et **pas d'import MesParcelles** (voir M-O3).

---

## 1. Sécurité et confidentialité

### Points forts
- Coffre de l'appareil : AES-256-GCM, clé de données emballée par une clé maîtresse non extractible ou PBKDF2 600 000 it. ; clé de stockage dans les données authentifiées ; base illisible jamais écrasée.
- Secrets (jetons cloud, clés IA, clé de l'équipe, clé de session) dans le coffre ; anciennes copies en clair migrées puis effacées.
- OAuth : PKCE S256 (384 bits), `state` de 128 bits par `crypto.getRandomValues`, vérifié avant d'afficher `error_description` ; URL nettoyée ; jeton Google révoqué à la déconnexion ; délai de 5 min par requête.
- CSP du site sans `unsafe-inline` pour les scripts (empreintes), `object-src 'none'`, `frame-ancestors 'none'` ; SRI + SHA-256 des bibliothèques ; service worker limité aux ressources statiques.
- Mode audit : pages chiffrées AES-256-GCM avec AAD, CSP `default-src 'none'`, code d'accès de 80 bits sans biais, base ne gardant que sel + témoin ; compte auditeur réduit à `EspaceAuditeur` ; partages Drive `reader` / OneDrive `read` dans un dossier distinct.
- Imports : `gardeFichier` (taille, type réel, double extension, bidi, macros, PDF désarmés, XML à entités refusé, SVG refusé), `jsonSur` (prototype, profondeur, nœuds), `lienNorm`, `htmlEchap` ; aucun `eval`/`new Function`/`srcdoc` ; un seul `dangerouslySetInnerHTML` (QR, attributs échappés) ; pdf.js `isEvalSupported:false`.
- IA : point d'entrée unique `iaUsage`, accord avant envoi au niveau 2, journal sans contenu, clé Gemini en en-tête, contenu délimité, réponses validées, l'IA ne fait que proposer.

### Constats

**Majeur**

| ID | Constat | Fichiers | Impact | Recommandation |
|---|---|---|---|---|
| S-M1 (C) | Tableur du plan de nettoyage lu par SheetJS **sans `gardeSurveiller`** (seul cas sur 6) ; xlsx 0.18.5 a CVE-2023-30533 (pollution de prototype) et CVE-2024-22363 (ReDoS). | `66g-plan-nettoyage-docs.jsx:19` | Un tableur piégé (prestataire) peut polluer `Object.prototype` → droits faussés dans `gardeDroits` pour la session. | Envelopper dans `gardeSurveiller`, limiter les feuilles ; à terme xlsx ≥ 0.20.3 (cdn.sheetjs.com, empreinte dans `BIB_TABLE`) ou lecture dans un Worker. |
| S-M2 (C) | Identifiants, verrouillage et **compte auditeur sur place = barrière d'interface** : base déchiffrée en mémoire (`_coffre.clair`), fonctions globales (`coffreLire`, `coffreSecret('sessionCle')`, `sessionEcrire`), clé IA commune déchiffrée même en session auditeur (`_iaEspace`). Rien ne le dit à l'utilisateur. | `33d-coffre.js:144`, `48-acces.jsx:11`, `68k-ia.jsx:15-20`, `90-app.jsx:364` | Un auditeur seul devant le poste (F12) lit toute la base, la clé de l'équipe, la clé IA, et peut fabriquer une session administrateur. | Le dire (Identifiants, mode audit, confidentialité) ; ne déchiffrer ni clé IA ni clé d'équipe en session auditeur ; en mode mot de passe, oublier la clé de données au verrouillage ; conseiller pages chiffrées / poste à outils de développement désactivés. |
| S-M3 (C) | **Portées OAuth maximales** : Google `drive` complet, OneDrive `Files.ReadWrite.All`, Dropbox application « Full » (P). | `34-cloud-fournisseurs.js:81, 144, ~227` | Un jeton volé ouvre tout le Drive / OneDrive / Dropbox de l'utilisateur, pas seulement le dossier Œnotrack. | Google `drive.file` + Picker ; OneDrive `Files.ReadWrite.AppFolder` (ou sans `.All`) ; Dropbox « App folder ». Choix documenté à rediscuter (vérification Google). |
| S-M4 (C) | **Base en clair dans le dossier cloud** par défaut (chiffrement de l'équipe facultatif) — contient empreintes PBKDF2 des comptes et du code de secours, journal des accès. | `68n-chiffrement.jsx:6` | Lisible par le fournisseur et par quiconque accède au dossier partagé ; attaque hors ligne des mots de passe. | Proposer d'office (ou imposer) le chiffrement à la première liaison ; bandeau permanent « dossier en clair ». |
| S-M5 (C) | Ancienne clé **`cuverie-champenoise-db-v1`** jamais supprimée après migration : copie complète **en clair**, non purgée à la réinitialisation, et **réimportée** si `oenotrack-db-v2` disparaît. | `30-store.js:222-224` | Données en clair sur les postes anciens ; une base disparue est remplacée par une très ancienne. | Supprimer la clé après la première écriture chiffrée réussie ; l'ajouter à la purge. |

**Mineur**

| ID | Constat | Fichiers | Recommandation |
|---|---|---|---|
| S-m1 (C) | `estAdmin` ignore `u.audit` et `u.actif` : un compte auditeur à qui l'on donne un profil « utilisateurs » devient administrateur pour `gardeDroits`, la quarantaine, les archives ; un compte désactivé compte comme « administrateur actif ». | `34-acces.js:134` | `estAdmin` faux si `actif === false` ou `audit` ; profil d'un compte auditeur non modifiable. |
| S-m2 (C) | « Tout retirer » à la clôture : sur échec réseau, `return` avant le retrait du compte sur place, sans le dire. | `69d-audit-partage.jsx:233` | Retirer le compte d'abord ; messages séparés. |
| S-m3 (C) | Dossier d'audit partagé **orphelin** si une permission ou `act` échoue (rien n'est noté avant la fin). | `69d:83-92, 144-147` | Noter dossier et permissions au fur et à mesure, ou supprimer le dossier dans le `catch`. |
| S-m4 (C) | Métadonnées en clair des pages d'audit : nom de l'exploitation, de l'audit, titre du document / code de lot dans le **nom du fichier**. | `27b:203`, `69d:141` | Noms neutres (« 02 - Pièce.html »), vrai titre dans l'en-tête chiffré. |
| S-m5 (C) | Type MIME du document chiffré = type déclaré, pas le type réel. | `69d:37` | `gardeSignature` ; `application/octet-stream` hors PDF et image. |
| S-m6 (C) | Niveaux IA sous-déclarés : `veille` (0) envoie produits / fournisseurs / dates ; `planNettoyage` (0) envoie locaux, produits d'hygiène, règles ; `configuration` au niveau 0 alors que CLAUDE.md dit 1 ; `planNettoyageDocs` envoie les noms des sites sans le dire. | `17a-ia-usages.js:24,44,47`, `17ad:290-300`, `17ag:64-68` | Passer au niveau 1 (ou 2) ; compléter `envoie` et la politique de confidentialité § 7. |
| S-m7 (C) | Verrouillage : l'application reste montée sous le voile (fiches ouvertes visibles dans l'inspecteur ; `#fatal` et la visite passent au-dessus). | `90-app.jsx:239` | Démonter le contenu ou au moins fermer fiches et menus. |
| S-m8 (C) | Horodatage `t` de `oenotrack-session` non signé ; pas d'expiration absolue d'une session « rester connecté ». | `48-acces.jsx:20`, `90-app.jsx:94` | `t` dans le HMAC ; durée maximale. |
| S-m9 (C) | Compteur d'essais de mot de passe dans l'état React (remis à zéro au rechargement). | `48-acces.jsx:87` | Compteur et délai croissant persistés dans le coffre. |
| S-m10 (C) | Jetons OneDrive / Dropbox jamais révoqués à la déconnexion (rafraîchissement Dropbox longue durée). | `34-cloud-fournisseurs.js:206, 250` | `POST /2/auth/token/revoke` (Dropbox) ; message pour Microsoft. |
| S-m11 (C) | `oenotrack-pkce` (vérificateur, `state`) en clair dans localStorage, jamais nettoyé après une connexion abandonnée. | `34-cloud-fournisseurs.js:68` | sessionStorage seul ou expiration + nettoyage. |
| S-m12 (C) | Documents, points de restauration, instantanés d'avant 0.38 (ou écrits sans coffre) **jamais rechiffrés**. | `33d:185,196` | Rechiffrement en tâche de fond une fois le coffre prêt. |
| S-m13 (C) | Sans identifiants, aucune quarantaine : quiconque écrit dans le dossier partagé peut activer `settings.securite` avec son propre compte administrateur. | `32b-sync-securite.js:89` | Toujours mettre en attente le passage de `securite.actif` à vrai et un changement de `settings.chiffrement`. |
| S-m14 (P) | Onglet bloqué : `coffreEcrire(secrets)` non gardé par `ongletBloque()` (une synchro en cours peut réécrire des secrets anciens). | `30-store.js:228` | Vérifier `ongletBloque()` dans `coffreEcrire`. |
| S-m15 (C) | CSP du fichier seul : `script-src https://cdn.jsdelivr.net/npm/` = tout npm exécutable en cas d'injection. | `build.mjs:80` | Chemins avec versions exactes ; Trusted Types. |
| S-m16 (C) | `oenotrack-stabilite` garde des messages d'erreur (jusqu'à 160 caractères de réponses cloud) en clair, non purgés. | `16ze:54-57`, `34-cloud-fournisseurs.js:52` | Ajouter à `APPAREIL_PREFS_PURGE`, filtrer les messages. |

**Optimisation** : `Permissions-Policy` (caméra `self`), COOP, HSTS pour oenotrack.fr, CSP en en-tête HTTP (`_headers`) ; `alea()` sans repli `Math.random` ; plafond d'itérations dans `chiffrementDeriver` (archives reçues) ; nettoyage des copies `oenotrack-db-v2-illisible-*` ; expiration native des partages (`expirationTime` Google, `expirationDateTime` OneDrive) et `copyRequiresWriterPermission` ; exclure `[data-espace-auditeur]` de la reconnexion Google au premier clic (`68g:17`) ; `lienNorm` sur les liens du catalogue (`65c:38`) ; proposer « clé pour cette session » d'office sans coffre (`17-ia.js:48`).

### Stockage non chiffré ou non purgé

| Clé / magasin | Contenu | Chiffré | Purgé (réinitialisation) |
|---|---|---|---|
| `cuverie-champenoise-db-v1` | base complète (ancienne) | non | non (S-M5) |
| `oenotrack-pkce` | vérificateur, `state` | non | non (S-m11) |
| `oenotrack-stabilite` | écrans, messages d'erreur | non | non (S-m16) |
| `oenotrack-cloud` | e-mail du compte, dossier, liste des documents distants | non | oui (délier) |
| `oenotrack-identifiant`, `oenotrack-cles-ici`, `oenotrack-session` | dernier identifiant, clés de l'appareil, session signée | non | non (choix) |
| IndexedDB `oenotrack-docs` / `-garde` / `-sync` | documents, points de restauration, instantanés | oui depuis 0.38 ; **en clair avant** (S-m12) | oui / dernier gardé |
| IndexedDB `oenotrack-garde` (`motif`, `resume`) | nom de fichier, nombre de lots | non | dernier gardé |
| Sans coffre (http hors localhost) | base, jetons (dont rafraîchissement Dropbox), clé de l'équipe | non (signalé) | — |

### Usages IA : niveau déclaré → ce qui part réellement

| Usage | Niveau | Envoi réel | Verdict |
|---|---|---|---|
| veille | 0 | nom, fournisseur, référence, dates des fiches | sous-déclaré |
| configuration | 0 | description et questions | CLAUDE.md dit 1 |
| planNettoyage | 0 | contenants par type, locaux, produits d'hygiène, règles, catalogue | sous-déclaré |
| veilleTextes, aide, traceRecherche, codification | 0 | noms des textes, question, filtres, phrase dictée | conforme |
| identifier, reception, bulletins, completer, fdsHygiene, catalogue, cahier, baremes, planProtocole, composes, planImpressionModele | 1 | le document + liste codée | conforme |
| saisie, pesee, fermentation, histoireLot, ficheRelue, audit, bulletinCommentaire, codificationDocs, configurationParcours | 2 | données de l'exploitation (sans partenaires selon l'usage) | conforme |
| planNettoyageDocs | 2 | documents, plan, locaux, produits, **noms des sites** | description incomplète |

---

## 2. Ergonomie, accessibilité, langues

### Points forts
- Aucune boîte native du navigateur ; 96 confirmations par `ConfirmDialog` (focus sur « Annuler » si dangereux).
- Tables de traduction complètes : 119 fichiers, 10 953 lignes + 2 033 motifs, 0 colonne manquante, `{a}…{j}` cohérents dans les 6 langues ; attributs (`placeholder`, `title`, `aria-label`, `alt`) traduits, `html lang` mis à jour.
- ≈ 98 % des 1 142 contrôles de saisie nommés ; 109/111 boutons-icônes nommés ; 8/8 images avec `alt`.
- `Sheet` exemplaire (focus initial, Tab retenu, retour au déclencheur, page inerte, erreur sous le champ `role=alert`) ; tableaux en cartes sous 768 px ; règle « estompe » quasi respectée.
- « ＋ Opération » partout : relevé ou sulfitage en 2–3 clics.

### Constats

**Critique**

| ID | Constat | Preuve | Impact | Recommandation |
|---|---|---|---|---|
| E-C1 (C) | **Nombres saisis lus à la française dans les 6 langues** : `numTexte` remplace la première virgule par un point. « 4,300 » → **4,3** ; « 1,234.5 » → **1,234** ; « 4.300 » (allemand) → **4,3**. Affichage toujours en `fr-FR` (`fmt`, `fmtChamp`, `hygNb`), tri `Collator('fr')`. | `10-core.js:264-271` | Un anglophone saisit 4 300 kg de raisin ou 1 234,5 L et enregistre 4,3 kg / 1,234 L **sans aucun message** — registres, pressoir, DRM faussés. | Lire et afficher selon `LANGUE` ; refuser les formes ambiguës (deux séparateurs, groupe de 3 chiffres après le séparateur décimal) avec un message sous le champ. |

**Majeur**

| ID | Constat | Fichiers | Recommandation |
|---|---|---|---|
| E-M1 (C) | ≈ 11 suppressions **sans confirmation** (ni « Annuler » 10 s) : crus, parcelles, partenaires, sites, **zone du plan** (retire la zone de tous ses contenants), **appellation** (déclenche `profilSynchroniser` qui peut masquer modules et opérations), règle de stade, commune du cadastre, « Délier » une parcelle cadastrale. Les opérateurs, eux, ont une confirmation. | `68b-studio.jsx:93,144,185,201`, `44-menu.jsx:181`, `68o-profil.jsx:132`, `68e-operations.jsx:152`, `68v-carte.jsx:137,321` | Confirmation `danger` partout ; passer par `LigneActions`. |
| E-M2 (C) | Lignes de tableaux cliquables **inutilisables au clavier** (`onClick` sur `<tr>` sans `tabIndex` ni touches) — 19 tables ; pour partenaires, crus, parcelles, sites, chantiers, levains, pieds de cuve, opérateurs, c'est le seul accès à la fiche ; au clavier, seul « Supprimer » (sans confirmation) est atteignable. | `40-ui.jsx:233`, `63-tirage.jsx:44` | Bouton explicite en 1re colonne, ou `tabIndex=0` + Entrée/Espace. |
| E-M3 (C) | Menu latéral codé en `role=tab` / `tablist` (navigation), espace **et** module `aria-selected` ensemble, aucune flèche (aussi `SubNav`). | `89-coque.jsx:220,231`, `40-ui.jsx:80` | `<nav>` + boutons `aria-current` ; flèches + tabindex mobile pour `SubNav`. |
| E-M4 (C) | **Ctrl+P hors d'un rapport → pages blanches** : `@media print { body *{visibility:hidden} }` toujours actif. `ImprimerListe` seulement dans Cave, Dégorgement, Hygiène. | `head.html:923-925` | Masquer la page seulement quand un rapport est ouvert (classe sur `html`), sinon impression lisible de la page. |
| E-M5 (C) | **184 messages d'erreur du moteur sur 877 (21 %) non traduits** (`31-crud` 110, `34-acces` 21, `30-store` 16…) : français sous le champ d'une interface anglaise. | `traduire(…,'en')` inchangé | Les ajouter à une table de traduction ; bloc de test qui passe tous les `fail('…')` au traducteur. |
| E-M6 (C) | `tools/textes-a-traduire.cjs` : **2 032 textes JSX signalés** (part de faux positifs) avec de vrais trous : synchronisation (« Synchronisé : {a} reçu{b}… »), connexion (« Mot de passe trop faible : {a} »), lecture des FDS ; l'outil **bloque** > 45 s sur `16t-referentiel.js` (passage complet > 5 min). | `46-fiches`, `57-jauge`, `65b`, `48-acces`, `68f`, `68g` | Traduire les parcours essentiels ; corriger l'outil (exclusion des données, expression régulière). |
| E-M7 (C) | Habillage, cartons et fournitures **en double** : `HabillageSec` dans Dégorgement ET Mise en bouteille, `TirageFournitures` dans Tirages ET Mise (et Intrants) ; Dégorgement et Cave en page longue sans sous-onglets alors que Tirages (4) et Mise (3) en ont. | `63-tirage.jsx:85,208`, `63h-mise-bouteille.jsx:14` | Dégorgement à sous-onglets (Dégorger · Liqueurs · Habillage & expédition) ; habillage filtré selon la source. |
| E-M8 (C) | Réglages à **cinq endroits** (Paramètres, Réglages des modules, « ⚙ Réglages » de 4 modules, catalogue dans Opérations, Calculs œnologiques) ; identifiants incohérents (`reglages`, `modeles`, `listes`, `catalogue`) ; Tirages sans onglet Réglages. | `68-params.jsx:217` | Un endroit canonique par réglage, renvoi en lecture ailleurs. |
| E-M9 (C) | Téléphone / tablette portrait : toujours **3 barres empilées + barre basse** (suivi S10 de l'audit de navigation non fait) ; pas d'« À faire » unifié (hygiène + maintenance + à réaliser). | `90-app.jsx:419,426`, `SubNav` | Réaliser S10 ; « À faire » central dans la barre basse. |
| E-M10 (C) | 94 boutons `danger` dont 67 « Supprimer » / « ✕ » posés sur les lignes ; `LigneActions` utilisé 6 fois seulement. | 46 fichiers | Généraliser `LigneActions`. |

**Mineur** : 38 tables sur 130 sans état vide propre (« Aucune donnée. »), `VideAction` 5 fois ; 3 textes estompés par `opacity` (`45-docs.jsx:120`, `44-menu.jsx:131`, `61-lotsheet.jsx:24`) ; 49 `fontSize` < 12 px dans le JSX, 74 dans le CSS dont les **fiches d'enregistrement remplies à la main** (9,5 / 9 / 7 px, `head.html:614-630`) ; 4 libellés « + » au lieu de « ＋ » non vus par `libelles-boutons.cjs` (expressions JSX) ; aides non reliées (`aria-describedby` 4 fois pour 135 `Group`) ; `main aria-labelledby` vers un onglet absent (espace à un seul module) ; recherche globale sans `aria-activedescendant` ; pastilles de la barre basse `aria-hidden` sans texte ; toast monté avec son texte (annonce manquée, P) ; entrées du menu latéral 38 px non couvertes par `(pointer:coarse)` (tablette paysage) ; HTML exportés `lang="fr"` en dur ; `.report{position:absolute}` à l'impression (Firefox, longs rapports, P) ; libellés allemands > 1,5 × le français dans 137 cas (sous-onglets en `nowrap`, `kpi-lbl` 11 px) ; pluriels par `{b}` restants (`17f`) ; codification à 5 niveaux de profondeur ; 2 boutons-icônes sans nom (`68-params.jsx:73`, `68s-codification.jsx:155`).

**Optimisation** : 623 styles en ligne, 24 boutons faits à la main hors `Btn`.

---

## 3. Stabilité, fiabilité, intégrité

### Points forts
- `normalizeDb` **idempotent sur les 131 fixtures** ; 130/131 sans clé perdue (la seule : `meta.syncQuarantaine`, voulu).
- 400 bases abîmées au hasard → 399 ouvertes et rejouées sans erreur.
- `loadDb` ne remplace jamais une base illisible ; documents écrits **avant** la base au cloud ; 4 essais + délai.
- Toutes les collections de `emptyDb`/`sampleDb` dans `SYNC_NOMS` (et `GARDE_*`) ; fusion à 3 voies champ par champ ; dates futures ignorées.
- 5 066 déclarations globales, **aucun doublon** ; 3 444 assertions moteur, 153 tests d'interface, 131 fixtures, 121 moteurs gelés.

### Constats

**Critique**

| ID | Constat | Preuve | Scénario | Recommandation |
|---|---|---|---|---|
| F-C1 (C) | **L'unique écran d'erreur propose « Effacer les données locales et recharger »** : `localStorage.removeItem(STORAGE_KEY)` sans confirmation, sans export, même session verrouillée. Une seule limite d'erreur autour de `<App/>`, pas de « Recharger ». | `90-app.jsx:482-485` | Une opération mal formée reçue par synchro (`op.charges` non tableau → `replay` plante, vu au fuzz) → écran d'erreur → clic → base locale perdue (et `cuverie-champenoise-db-v1` ou le jeu d'exemple revient). | « Recharger » et « ⬇ Exporter la base » d'abord ; effacement derrière confirmation `danger` + point de restauration ; limite d'erreur par module ; erreur notée dans l'enregistreur de stabilité. |
| F-C2 (C) | **Suppressions qui reviennent** : la base commune n'est cherchée que dans `[idR, ...ancetres]`, chaîne **limitée à 20**, 8 instantanés gardés. Un appareil absent pendant ≥ 20 écritures ailleurs fusionne **sans base commune** (premier contact) : les éléments supprimés ailleurs reviennent, ses propres suppressions sont annulées, et le résultat est renvoyé à tous — sans message. | `33-cloud.js:50,70,97`, `68f-drive.jsx:17-27` ; simulation `lignee.js` : 5 écritures → OK, 25 → l'analyse supprimée réapparaît | Un téléphone peu utilisé fait réapparaître une opération supprimée → volumes rejoués, registres et DRM faussés. | Marques de suppression synchronisées (`meta.supprimes { coll|id: date }`, élaguées après N mois) ; ou base commune par appareil indépendante de la chaîne ; au minimum prévenir et demander quand la fusion se fait sans base commune. |

**Majeur**

| ID | Constat | Fichiers | Recommandation |
|---|---|---|---|
| F-M1 (C mécanisme, P seuil) | Toute la base dans **une seule clé localStorage** (~5 M caractères) ; enveloppe chiffrée base64 = 1,34 × le JSON → échec au-delà de **~3,7 Mo** de JSON (≈ 11 000 opérations + journal). Pas d'alerte préalable ; message trompeur (« navigation privée ou blocage », `90-app.jsx:410`) ; fermeture de l'onglet pendant un échec non protégée. | `33d-coffre.js:159`, `30-store.js` | Base dans IndexedDB ; alerte à 70 % ; `beforeunload` tant que l'enregistrement échoue. |
| F-M2 (C) | **`navigator.storage.persist()` jamais appelé** : Safari efface après 7 jours sans visite (hors écran d'accueil), Chrome peut évincer sous pression disque — base, instantanés (→ F-C2), documents, points de restauration. | — | `persist()` au démarrage, état affiché dans Sauvegarde & Drive. |
| F-M3 (C code, P scénario) | Reprise du dossier cloud **sans point de restauration** (le mode fichier en écrit un) ; `meta.exemple` ne redevient jamais faux : un jeu d'exemple sur lequel on a saisi du réel reste « vierge » et est remplacé. | `33-cloud.js:57`, `68g-stockage.jsx:41`, `30b:30`, `35-seed.js:10` | Point de restauration avant toute reprise ; retirer `meta.exemple` à la 1re donnée de l'exploitation. |
| F-M4 (C, mesuré) | Fusion de synchronisation **quadratique** (`memeOrdre` : `filter(includes)` imbriqués) : 0,5 s à 5 200 opérations, **5 s à 20 800** (4 s dans `memeOrdre`), sur le fil principal. | `32-sync.js:165` | `Set` (quelques lignes, ×10). |
| F-M5 (C) | **Build non reproductible, aucune CI** : pas de `package.json` ni de verrou ; `build.mjs` et `engine.test.js` lisent `/opt/npm-tools/node_modules` (vide ici : build impossible, tests moteur arrêtés à `pdf-lib`) ; `.github/` sans workflow. | `build.mjs:16`, `engine.test.js:4402` | `package.json` à versions figées + `npm ci` ; workflow (build, `engine.test.js`, échantillon Playwright). |

**Mineur** : `termesMigrer047` modifie la base reçue en place (54 fixtures concernées ; appelants actuels clonent) ; migrations datées (`termes047`, `nomsCasse076`, `frequences077`) → 3 conflits inutiles quand deux appareils migrent la même base ; `replay` plante si `op.charges` n'est pas un tableau (combiné à F-C1) ; verrou du dossier réseau basé sur `lastModified:size` (NAS à 2 s, P) ; suppression massive légitime (≥ 20 et > 50 %) jamais transmise, sans moyen de forcer ; `opSave` ne garde de l'opération d'avant que les champs listés dans `marques` (liste à la main, P) ; `NORM_COLLECTIONS` ne nettoie pas `null` dans `catalogues`, `plafonds`, `audits`, `drm*`, `codifModelesExpl`, `gardeJournal`… ; 4 fichiers `.js` non chargés par les tests (`34c`, `49-pdf`, `42a`, `48-chartes-data`), listes `files` et 2 380 noms exposés tenues à la main.

**Optimisation** (mesures Node, 5 200 opérations ≈ 5,15 Mo ; ×3 à ×5 sur téléphone) : par modification `clone` 32 ms + `opSave` 101 ms + `getR` 94 ms + `stringify` 19 ms ; `syncEmpreinte` 114 ms toutes les 30 s (382 ms à 20 800) → copie partielle, rejeu depuis l'opération changée, empreinte par collection ; `MutationObserver` du traducteur actif même en français (`40c-langue.jsx:80`) ; page : `src/` 13 Mo dont **4,4 Mo de traductions** toutes chargées et `16of-cahiers-donnees` 796 Ko → charger la langue choisie et les données à la demande ; JS sans typage (`tsc --checkJs` + JSDoc sur le moteur), 146 lignes > 2 000 caractères, `engine.test.js` 2 Mo, **`test/anciennes` 591 Mo / 14 807 fichiers suivis** (archives ou Git LFS).

| Mesure | 5 200 ops | 20 800 ops |
|---|---|---|
| `normalizeDb` | 30 ms | 75 ms |
| `replay`/`getR` | 94 ms | 435–533 ms |
| `syncEmpreinte` | 114 ms | 382 ms |
| `syncFusion` | 501 ms | **5 032 ms** |

---

## 4. Fonctionnel : métier, scripts, IA, modules annexes

### Points forts
- Chaîne pesées → marcs → débourbage → soutirage → assemblage → liqueur + levain → tirage → dégorgement **sans perte de volume** (2 050 → 1 970 → 2 000 → 2 950 L), chaque mouvement tracé en flux.
- Composition au prorata juste (66,3 % Chardonnay / 33,7 % Pinot noir, crus, parcelles, fractions ; réunion en lot de cuve juste) ; remontée lot fini → pesées / marcs / parcelle et descente parcelle → lot fini correctes ; rappel d'un lot fournisseur jusqu'aux lots finis, préparations comprises.
- Calculs vérifiés : enrichissement (tables du Comité Champagne, 16,83, ×0,94), mutage dans les deux sens, interpolation des barèmes, liqueur de tirage (24 g/L à 500 g/L → 4,8 %), SO₂ (10 g/hL de métabisulfite → 50 mg/L ; solution 180 g/L en L et mL) ; DRM sans écart sur un tirage simple.
- IA : toujours une proposition (pastille 🤖, trace `ia`) ; `fpPropositions` décoche ce qui changerait un intrant ; bulletins : valeur du script gardée, « nd / traces / < LQ » jamais 0 ; messages clairs pour 401, 402, 404, 429, 5xx, délai, réseau ; chaque fonction a une voie sans IA.
- Contenants archivés exclus du plan de nettoyage ; l'audit couvre hygiène, plan, produits, équipements.

### Constats

**Critique**

| ID | Constat | Preuve | Impact | Recommandation |
|---|---|---|---|---|
| M-C1 (C) | **Code avalé par un commentaire** dans `intrantsForLots` : `r.lots.add(a.lotId); if (lotIds.includes(a.lotId)) r.direct = true; if (a.unauth) r.unauth = true;` est sur la même ligne que `// 0.58.0-alpha.2 : …` → jamais exécuté. Essai : lot sulfité directement → `lots: [], direct: false`. | `25-trace.js:11` | Rapport de traçabilité d'un lot / contenant : « Portée » toujours « en amont », **« non autorisé » jamais affiché** même pour un intrant interdit en BIO ; doses par lot fournisseur vides dans la fiche du contenant (`60-cuverie.jsx:440`) ; `surCeLot` jamais posé dans le fichier exporté (`16g:60`). Régression silencieuse depuis 0.58.0-alpha.2. | Remettre les trois instructions avant le commentaire + bloc de test (`direct`, `unauth`, `lots`). Chercher d'autres lignes avalées (`// … ; code` sur une ligne). |

**Majeur**

| ID | Constat | Fichiers | Résultat d'essai | Recommandation |
|---|---|---|---|---|
| M-M1 (C) | Vin des **liqueurs et levains hors de la lignée** : `parentIds`/`sources` = `op.sources` seulement, jamais `prepUses`. | `30-store.js:321` | Liqueur d'expédition faite avec 30 L de taille → **aucun lot fini** en aval de la taille ; taille absente en amont du lot fini. | Liens préparation → lot source → lots / lots finis dans `traceChaine` et `descendants` (composition inchangée). Trou dans « un pas en amont, un pas en aval » (178/2002). |
| M-M2 (C) | **Volumes impossibles acceptés** (assemblage, transfert, tirage, dégorgement ; seule la sortie contrôle) ; `lot.sources` garde le volume demandé. | `51-opspec.jsx:236-260,307`, `20-engine.js:110,228` | Assemblage 3 000 + 1 000 L sur 1 000 + 1 000 disponibles → composition **75/25 au lieu de 50/50** ; 500 L de pertes pour 100 L **sans avertissement** ; **5 000 bouteilles dégorgées pour 1 000 sur lattes**. | Refus ou confirmation (tolérance 0,5 L) ; `sources` = volumes réellement prélevés ; pertes et bouteilles bornées. |
| M-M3 (C) | Lot fini d'un **dégorgement sans liqueur** (zéro dosage) : n'hérite ni du SO₂ ni des intrants ; une ligne d'intrant saisie au dégorgement n'est ni dosée, ni contrôlée (bio, motif), ni comptée en SO₂. | `20-engine.js:286-288` | SO₂ du lot fini `null` au lieu de ≈ 31,6 mg/L. | Initialiser le lot fini hors de la boucle `prepUses` ; lignes appliquées au lot fini (nb × contenance, revendication). |
| M-M4 (C) | **Doses cumulées et SO₂ total rapportés à tout le lot**, toutes cuves confondues. | `20-engine.js:132` | Lot réparti 2 × 2 050 L, sulfité dans une cuve → **25 mg/L estimés pour 50 réels**, transmis au lot de tirage ; plafond bio sous-estimé. | `conc` par portion (comme `R.lotCompo`) ou sous-lot dès qu'un intrant ne touche qu'une partie. |
| M-M5 (C) | **Dégorgement d'un tirage multi-formats** : pas de format au dégorgement ; DRM compte nb × 0,75 L. | `51-opspec.jsx:89`, `16n-drm.js:151,185` | 200 magnums dégorgés → lot fini **150 L au lieu de 300 L**, 30 L de perte fictive, lattes valorisées 720 L au lieu de 600 L. | Format (ou répartition) au dégorgement = contenance du lot fini ; décrémenter `R.tir.formats`. |
| M-M6 (C) | **Ouillage d'un fût avec un autre lot** = transfert sans réunion : deux lots dans le fût, composition inchangée, 5 L orphelins après soutirage. | `13-operations.js:64` | — | Proposer la réunion en nouveau lot (comme au versement) ou intégrer le vin d'ouillage aux `sources`. |
| M-M7 (C) | **Cartons et destinataires absents de la chaîne** (étape « Expéditions » = sorties vrac seulement ; fichier exporté idem). | `25b-trace-etapes.js:82`, `16g` | — | Habillages / cartons (code, destinataire, DAE) en aval des lots finis. |
| M-M8 (C) | **Aucune casse sur lattes déclarable** (seul le dégorgement fait baisser `R.tir.nb`). | `20-engine.js:282` | Bouteilles cassées « sur lattes » indéfiniment, DRM fausse. | Opération « casse sur lattes » (nombre, format, motif) → flux et sortie DRM. |
| M-M9 (C) | **Fusion script / IA d'un même document : l'IA l'emporte sans conflit** (hors phrases H, pictos, urgence, date, version), contrairement au commentaire de `66b:109` et à la règle des bulletins. | `16da-fiches-produits.js:275-284` | Script `doseMax` 20 g/hL, IA 200 → **200 retenu**, aucun conflit. | Conflit script/IA pour les champs chiffrés ou à choix (`doseMax`, `conc*`, `mention`, `forme`, `famille`), ou « script d'abord ». |
| M-M10 (C) | Relecture d'une FDS d'un **produit d'hygiène existant** : valeurs qui remplacent l'actuelle **cochées** par défaut (décochées pour les intrants). | `66b-hygiene-produits.jsx` (`FdsRevue`), `65b:124` | Une valeur vérifiée remplacée par une valeur 🤖 en un clic. | Ne cocher que les champs vides. |
| M-M11 (C) | **Composition perdue** quand un n° CAS espacé est suivi d'une concentration (« 1310 - 73 - 2   10 - 20 % ») — la présentation la plus courante ; rien n'est signalé. | `16-hygiene.js` (`fdsCasNorm`) | Hydroxyde de sodium absent de la composition. | Motif `(?!\s?-\s?\d)` ; cas ajouté au bloc 127. |
| M-M12 (C moteur, P impact) | Validation souple de l'IA : **unité retirée sans comparaison** (« 4,3 t » → 4,3 kg accepté ; « 2 g/L » dans un champ en g/hL). Risque pour Gemini, Mistral, services compatibles (pas de schéma imposé). | `17a-ia-usages.js:159-164` | — | Unité attendue dans le schéma ; suffixe différent → écarté ou converti, champ incertain. |
| M-M13 (C) | **Équipement réformé / local masqué produisent encore des tâches** ; équipements réformés proposés dans le formulaire du plan ; journal d'hygiène filtre `masque` mais pas `etat` (et rien du tout lignes 129, 135). | `16c-plans-hygiene.js:93-94`, `66c:170`, `66-hygiene.jsx:38,129,135` | Tâches et non-conformités fantômes. | Un seul prédicat `equipActif` partout. |
| M-M14 (C) | **Suppressions qui laissent des références pendantes** : `contDelete` ignore plan de nettoyage et prévisions ; `equipementSupprimer` / `listUsage('equipements')` ignorent le plan ; `hygProduitDelete` ne compte que le journal → produit d'une ligne active supprimé, **disparaît du plan imprimé (PND)**. | `31-crud.js:437`, `16i:90`, `30-store.js:259`, `16-hygiene.js:117` | — | Compléter les contrôles ; à défaut signaler « Plan de nettoyage : n ligne(s) » et proposer d'archiver. |

**Mineur** : rappel d'un lot fournisseur sans tenir compte des dates (sulfitage du 10/01 attribué à un assemblage du 01/12 — prudent mais gonfle les rappels, `25-trace.js:59`) ; teneur SO₂ « 18 % » non lue (`16l-plafonds.js:150`) ; DDM d'une ligne d'intrant comparée à aujourd'hui et non à la date de l'opération dans le formulaire (`41-forms.jsx:38`), stock fournisseur négatif accepté avec une simple pastille ; `regleEffective` appelé sans les labels visés dans le formulaire (P) ; **VRTP négatif sans alerte** (−2,54 % ; seul `> 1 %` est signalé, `16v-tirage.js:184`) ; pas de lot fournisseur ni DDM pour les produits d'hygiène ; produits de maintenance non reliés aux interventions ni au matériel (graisse au contact alimentaire non traçable) ; `fpDoseMaxDe` : « 1 000 mg/L » non lu, « 1.000 mg/L » → 0,1 g/hL, « < 0,5 g/L » perd le « < », texte cité amputé de sa 1re lettre ; FT à deux produits : seul le premier lu, sans avertissement ; dates jj/mm imposées aux FDS anglaises (« 03/04/25 ») ; barèmes « 12.500 litres » → 12,5 L (atténué) et `organisme` = « Date de la vérification… » ; bulletin : référence d'échantillon prise sur la date de prélèvement ; **cadastre « AB12-AB13 » / « AB 12 à 15 » → AB 12 seul, et le reste effacé du texte** (`cadTexteFusion`) ; réponse IA coupée acceptée vide (`iaJson` prend un objet intérieur ; `IA_FP_SCHEMA` sans champ requis → `{}` valide) ; date impossible « 31/02/2026 » gardée, `maxLength` coupe sans le signaler ; aucune nouvelle tentative sur 429 / 5xx / réseau (`Retry-After` ignoré) ; assistant « Comment faire ? » ne renvoie que les 3 questions précédentes (jamais les réponses : « et pour les rouges ? » perd le contexte), documentation tronquée à 60 000 caractères sans le dire (47 k aujourd'hui) ; audit : non-conformités d'hygiène **encore ouvertes** absentes de la pièce `plan_hygiene` (`69c-audits.jsx:113`).

**Optimisation** : `mutageCalcul` suppose TAV 0 s'il est inconnu (`16wd:28`) → l'exiger ; `remplirPlace` ignore les remplissages saisis plus tard ; lecture IA automatique des FT/FDS au dépôt (≤ 10 documents) → réglage « lire automatiquement » ; `maintInterventionSave` sans contrôle de l'équipement ; fiches imprimées absentes des pièces d'audit ; recommandations encore ouvertes des audits précédents (CAS coupé « 9012 - 7 6 - 4 », Mistral / OpenRouter / locaux non mesurés, F11 usage d'un équipement seulement par `equipementIds`, F12 `find` dans toutes les opérations par charge `16c:110`, Gemini réunit parfois deux lignes d'un même équipement) ; **M-O3 import MesParcelles** inexistant : un import CSV/GeoJSON des parcelles (cépages, surfaces, références cadastrales) passerait par `parcelleSave` et `cadRefsParse`.

### Essais (extraits)

| Scénario | Résultat | Verdict |
|---|---|---|
| Pesées → … → dégorgement | volumes exacts, composition 66,3/33,7 | OK |
| Sulfitage + rappel du lot fournisseur | `direct: false`, `lots: []` | **KO (M-C1)** |
| Liqueur d'expédition faite avec la taille | aucun lot fini en aval | **KO (M-M1)** |
| Assemblage au-delà du stock | 75/25 au lieu de 50/50 | **KO (M-M2)** |
| Lot sur 2 cuves, SO₂ dans une seule | 25 mg/L pour 50 | **KO (M-M4)** |
| Dégorgement de 200 magnums | DRM 150 L au lieu de 300 | **KO (M-M5)** |
| Script 20 g/hL / IA 200 g/hL | 200 sans conflit | **KO (M-M9)** |
| « Sodium hydroxide 1310 - 73 - 2 10 - 20 % » | absent | **KO (M-M11)** |
| « 4,300 » saisi en anglais | 4,3 | **KO (E-C1)** |
| FDS anglaise complète | nom, fabricant, version, EPI, SGH05 | OK |
| Bulletin « < 5 mg/L », « 0,085 g/L », « nd » | <5 ; 85 ; note | OK |

---

## 5. Synthèse par niveau

| Niveau | Sécurité | Ergonomie / langues | Stabilité | Fonctionnel | Total |
|---|---|---|---|---|---|
| Critique | 0 | 1 | 2 | 1 | **4** |
| Majeur | 5 | 10 | 5 | 14 | **34** |
| Mineur | 16 | ≈ 15 | 8 | ≈ 20 | ≈ 59 |
| Optimisation | ≈ 9 | 2 | 4 | ≈ 9 | ≈ 24 |

## 6. Plan d'action proposé (lots cohérents)

Chaque lot = une version, sa fixture, le moteur précédent gelé, un bloc de compatibilité, les traductions dans les 6 langues, CLAUDE.md mis à jour, paquet web recopié à la racine.

| Lot | Contenu | Version | Taille |
|---|---|---|---|
| **0 — Rapport** | Ranger ce rapport dans `docs/audit-complet/RAPPORT.md`, mention dans CLAUDE.md | — | XS |
| **1 — Urgences sans perte** | M-C1 (ligne avalée + recherche d'autres cas), F-C1 (écran d'erreur : Recharger / Exporter / effacement confirmé + point de restauration, limites d'erreur par module, `replay` tolérant `Array.isArray`), S-M1 (`gardeSurveiller`), S-m1 (`estAdmin`), F-M4 (`memeOrdre` en `Set`) | correctif 0.86.0-alpha.3 | S |
| **2 — Synchronisation et stockage** | F-C2 (marques de suppression ou base commune par appareil + avertissement), F-M1 (base dans IndexedDB, alerte de quota, `beforeunload`), F-M2 (`persist()`), F-M3 (point de restauration avant reprise, `meta.exemple`), S-M5 (ancienne clé), S-m12 (rechiffrement), S-m13 (quarantaine sans identifiants), S-m14, S-m16, migrations datées | 0.87.0-alpha.1 | L |
| **3 — Nombres et langues** | E-C1 (lecture/affichage selon la langue, refus des formes ambiguës), E-M5 (184 messages), E-M6 (parcours essentiels + outil débloqué), `lang` des exports, pluriels `{b}` | 0.88.0-alpha.1 | M–L |
| **4 — Traçabilité et volumes** | M-M1 (liqueurs/levains dans la lignée), M-M2 (volumes bornés), M-M3 (lot fini sans liqueur), M-M4 (SO₂ par portion), M-M5 (format au dégorgement + DRM), M-M6 (ouillage), M-M7 (cartons dans la chaîne), M-M8 (casse sur lattes), VRTP négatif, SO₂ « 18 % », DDM à la date de l'opération | 0.89.0-alpha.1 (peut être scindé) | L |
| **5 — Extracteurs et IA** | M-M9, M-M10, M-M11, M-M12, doses maximales, dates anglaises, deux produits, cadastre en plages, barèmes « 12.500 », réponses coupées, dates impossibles, nouvelles tentatives 429/5xx, contexte de l'assistant | 0.90.0-alpha.1 | M |
| **6 — Cohérence hygiène / maintenance / audit** | M-M13 (`equipActif`), M-M14 (références pendantes), non-conformités ouvertes dans l'audit, lot fournisseur des produits d'hygiène, produits de maintenance ↔ interventions | 0.91.0-alpha.1 | M |
| **7 — Sécurité cloud et audit** | S-M2 (avertissements, pas de clés déchiffrées en session auditeur, oubli de la clé au verrouillage), S-M3 (portées réduites), S-M4 (chiffrement proposé d'office), S-m2 à S-m11, S-m15, niveaux IA (S-m6), en-têtes HTTP | 0.92.0-alpha.1 | M–L |
| **8 — Ergonomie et accessibilité** | E-M1 (confirmations), E-M2 (clavier sur les lignes), E-M3 (rôles du menu), E-M4 (Ctrl+P), E-M7 (Dégorgement à sous-onglets, doublons), E-M8 (réglages), E-M9 (barres au téléphone, « À faire »), E-M10 (`LigneActions`), mineurs | 0.93.0-alpha.1 | L |
| **9 — Outillage et performance** | F-M5 (`package.json`, CI), `test/anciennes` hors git, `tsc --checkJs` sur le moteur, liste des fonctions exposées générée, chargement de la langue choisie et des données à la demande, rejeu incrémental, traducteur coupé en français | 0.94.0-alpha.1 | M–L |

---

## 7. Décisions de l'exploitation (08/12/2026)

| Question | Choix validé |
|---|---|
| Ordre des lots | 1 → 2 → 4 → 3 → les autres (lot 0 avec le lot 1) |
| Suppressions qui reviennent (F-C2) | **Marques de suppression** synchronisées (`meta.supprimes`), élaguées après quelques mois |
| Volumes impossibles (M-M2) | **Refuser** (sous le champ, tolérance 0,5 L), le lot garde les volumes réellement prélevés |
| Nombres (E-C1) | **Selon la langue** de l'interface (lecture et affichage), forme ambiguë refusée sous le champ |
| Droits demandés aux services cloud (S-M3) | **Réduits au lot 7** : Google `drive.file` + choix du dossier, OneDrive dossier de l'application, Dropbox « App folder » |
| Chiffrement du dossier cloud (S-M4) | **Proposé fortement** à la première liaison + bandeau « dossier en clair » |
| Compte auditeur sur place (S-M2) | **Avertir clairement**, **aucune clé déchiffrée** en session auditeur, **retirer le compte sur place** (accès en ligne par pages chiffrées seulement ; comptes existants lisibles) |
| Rapport | Rangé ici, `docs/audit-complet/` |

## 8. Suivi

- **Lot 1 — 0.86.0-alpha.3 (fait)** :
  - M-C1 : trois instructions avalées par un commentaire de fin de ligne remises en service — `25-trace.js` (`intrantsForLots` : lots touchés, portée « sur ce lot », contrôle « non autorisé »), `31-crud.js` (`fournisseurSave`, `produitSave` : nom vide de nouveau refusé, `champ: 'nom'`) ; `prodOf` déplacé de `40-ui.jsx` dans le moteur (`25-trace.js`) — `intrantsForLots` ne tournait pas en Node, d'où une régression jamais vue par les tests ; contrôle automatique des lignes avalées (bloc 139) ;
  - F-C1 : écran d'erreur de toute l'application revu (« Recharger la page » d'abord, copie de la base sans identifiants, effacement seulement après confirmation — « Annuler » a le focus — et point de restauration écrit, sinon rien d'effacé, erreur notée dans l'enregistreur de stabilité) ; écran d'erreur propre à chaque module (`ModuleBoundary`, « Réessayer ») ; rejeu tolérant : une opération de forme inattendue est signalée (« Opération illisible… », `R.illisibles`) au lieu d'arrêter tout le rejeu (1 008 bases abîmées : 8 plantages en 0.86.0-alpha.2, 0 ici) ;
  - S-M1 : tableur du plan de nettoyage lu sous `gardeSurveiller`, 20 feuilles au plus ;
  - S-m1 : `estAdmin` et `adminsActifs` excluent les comptes désactivés et les comptes auditeurs ;
  - F-M4 : `memeOrdre` par ensembles ;
  - tests : bloc 139 d'`engine.test.js`, `t158` (écrans d'erreur), fixture `base-0.86.0-alpha.3-correctifs.json`, 0.86.0-alpha.2 gelée.
- Lot 2 (synchronisation et stockage) : **fait en 0.87.0-alpha.1** — F-C2 (marques de suppression `meta.supprimes`, gardées 12 mois, appliquées seulement sans version commune ; instantané de l'appareil pour ses propres suppressions ; élément modifié depuis gardé et noté), F-M1 (base volumineuse rangée dans IndexedDB avec un repère dans le localStorage, message selon la cause, alerte à 70 %, fermeture retenue), F-M2 (`persist()` au démarrage, état dans Sauvegarde & Drive), F-M3 (point de restauration avant reprise et avant une réunion sans version commune ; `meta.exemple` gardé tel que choisi en 0.82), S-M5, S-m12 (rechiffrement en tâche de fond), S-m13 (activation des identifiants et chiffrement reçus en attente sans identifiants), S-m14, S-m16, traces de migration sans conflit. Vérifié : bloc 140 (moteur), `t159` (interface), toute la suite d'interface. Relevé au passage (déjà présent en 0.86.0-alpha.3, à traiter au lot 9) : `t41` « IA : début du texte et liste des produits envoyés » échoue depuis que l'identification passe par la consigne commune des FT et FDS (0.84), et le test ne rend pas de code d'erreur.
- Lot 4 (traçabilité et volumes) : **fait en 0.88.0-alpha.1** — M-M1 (liqueurs, levains et ouillages dans la lignée : liens rejoués, jamais stockés ; lots finis en aval d'un vin entré dans une liqueur d'expédition), M-M2 (volumes impossibles refusés sous le champ, tolérance 0,5 L, seulement quand les volumes changent ; le lot garde les volumes réellement prélevés), M-M3 (lot fini sans liqueur : SO₂ et intrants hérités, ligne d'intrant du dégorgement dosée et contrôlée), M-M4 (doses et SO₂ par cuve ; le lot affiche sa cuve la plus chargée), M-M5 (format au dégorgement quand il en reste plusieurs sur lattes ; DRM au volume du format), M-M6 (ouillage d'un fût : le vin rejoint le lot du fût, composition mise à jour, avertissement de revendication), M-M7 (habillages et cartons dans l'étape « Expéditions et sorties », recherche par destinataire), M-M8 (opération « Casse sur lattes » : Cave, DRM « autres sorties »), VRTP négatif signalé, teneur en SO₂ « 18 % », DDM jugée à la date de l'opération. Choix par défaut retenus (sans nouvelle question) : SO₂ du lot = cuve la plus chargée ; format demandé seulement s'il reste plusieurs formats ; ouillage fusionné seulement quand le fût contient un seul autre lot ; fichier de traçabilité exporté inchangé (vrac) ; une version antérieure ignore l'opération « casse » (bouteilles encore sur lattes pour elle) et voit deux lots dans un fût ouillé. Essais du § 5 repassés : liqueur d'expédition faite avec la taille → lot fini en aval ; assemblage au-delà du stock → refusé ; lot sur 2 cuves sulfité dans une seule → 50 mg/L sur la cuve ; 200 magnums → 300 L. Vérifié : bloc 141 (moteur, 31 essais), `t160` (interface), toute la suite d'interface.
- Lot 3 (nombres et langues) : **fait en 0.89.0-alpha.1** — E-C1 (nombres lus selon la langue à la saisie : point décimal en anglais, virgule ailleurs ; forme ambiguë « 4,300 » / « 4.300 » ou mal écrite refusée sous le champ avec ses deux lectures, rien n'est enregistré tant qu'elle est à l'écran ; affichage au point décimal en anglais ; le moteur, la base et les fichiers exportés ne changent pas), E-M5 (tous les messages de refus du moteur écrits en clair traduits dans les six langues, vérifié par un test), E-M6 (parcours essentiels restés en français traduits : synchronisation et stockage, comptes et droits, fiches FT / FDS, barèmes de jaugeage, listes), attribut `lang` des fichiers HTML exportés, outil des textes à traduire réparé (il lisait les tables comme du code : plus de 5 min → 11 s) et doté d'un contrôle des tables. Choix par défaut retenus (sans nouvelle question) : en français rien ne change (le point du pavé numérique reste une décimale, aucun refus) ; les milliers restent séparés par une espace dans les six langues (convention SI), seul le séparateur décimal de l'anglais change à l'affichage ; « 0,300 » et « 12,5 » ne sont jamais ambigus ; les formes mêlées valides (« 1,234.5 », « 1.234,5 ») sont lues dans toutes les langues ; les champs d'entiers, l'ordre alphabétique (comparateur français, identique sur tous les appareils), les données (`translate="no"`) et les fichiers exportés ne sont pas touchés. Reste (lot 8) : textes des écrans secondaires encore en français, listés par `node tools/textes-a-traduire.cjs`. Vérifié : bloc 142 (moteur, 26 essais), `t161` (interface), toute la suite d'interface.
- Lot 5 (extracteurs et IA) : **fait en 0.90.0-alpha.1** — M-M9 (écart entre la lecture automatique et l'IA signalé pour les nombres et les choix, valeur jamais cochée d'office), M-M10 (FDS relue d'un produit d'hygiène existant : seules les informations qui complètent un champ vide sont cochées, plus la date et la version du document), M-M11 (n° CAS espacé suivi de sa concentration), M-M12 (unité attendue d'un nombre rendu par l'IA : converti dans la même grandeur, écarté sinon), doses maximales (« 1 000 mg/L », « 1.000 mg/L », « < 0,5 g/L », phrase citée entière), fiche technique de plusieurs produits signalée, date impossible refusée et date anglaise ambiguë non devinée, réponse coupée jamais acceptée presque vide, texte trop long coupé et signalé, deux nouvelles tentatives sur 429 / 5xx / réseau (en-tête Retry-After), « Comment faire ? » avec les trois derniers échanges et leurs réponses, documentation coupée dite, cadastre « AB12-AB13 » et « AB 12 à 15 » lus en entier et reste du texte gardé, barèmes « 12.500 litres » et organisme. Choix par défaut retenus (sans nouvelle question) : en cas d'écart la valeur de l'IA reste proposée mais décochée (les deux lectures sont montrées) ; « 1.000 » devant des mg ou des mL = 1 000, devant des g = 1 ; une plage cadastrale n'est étendue qu'avec « à » ou « au », dans la même section, sur 30 numéros au plus (« AB 12-15 » garde « -15 » en texte) ; une date anglaise ambiguë reste vide plutôt que devinée ; nouvelles tentatives jamais vers un modèle installé sur l'ordinateur. Essais du § 5 repassés : script 20 g/hL / IA 200 g/hL → écart signalé ; « Sodium hydroxide 1310 - 73 - 2 10 - 20 % » → lu. Reste : comparaison d'un nombre avec son champ d'unité voisin, référence d'échantillon d'un bulletin, réglage « lire automatiquement », import MesParcelles (M-O3). Vérifié : bloc 143 (moteur, 33 essais), `t162` (interface), toute la suite d'interface.
- Lot 6 (cohérence hygiène / maintenance / audit) : **fait en 0.91.0-alpha.1** — M-M13 (un seul prédicat `equipActif` / `localActif` : un matériel réformé ou masqué et un local masqué ne donnent plus de tâche ni de non-conformité et ne sont plus proposés dans aucun formulaire ; un matériel « à l'arrêt » reste suivi ; l'historique garde tout), M-M14 (contenant, matériel et produit d'hygiène encore cités par le plan de nettoyage ou une opération à réaliser : suppression refusée, même compte pour la fiche du matériel et Paramètres › Listes ; un produit déjà supprimé reste écrit « produit supprimé » sur le plan imprimé), lot du fournisseur et date de péremption des produits d'hygiène (proposés à l'entrée suivante, produit périmé signalé, lots d'un produit avec les cibles nettoyées, colonne du registre), produits de maintenance dans les interventions (quantité, lot, sortie de stock liée, produit non apte au contact alimentaire signalé, historique du matériel et du produit), `maintInterventionSave` contrôle le matériel et la ligne du plan, mode audit : tâches du plan encore ouvertes en tête du chapitre (leur nombre seul est dit à l'IA).
  - choix par défaut : « à l'arrêt » reste une cible ; seul le lot **utilisé** est noté pour l'hygiène (pas de stock ni de réception des produits d'hygiène) ; une sortie de stock liée se corrige dans l'intervention, jamais dans les mouvements ; les tâches ouvertes de l'audit sont celles du jour de la consultation.
  - laissé de côté : fiches imprimées parmi les pièces d'audit, usage d'un matériel par un seul champ (F11), index des opérations par charge (F12, lot 9), recherche d'un lot d'hygiène depuis la Traçabilité.
  - tests : bloc 144 d'`engine.test.js`, `t163`, fixture `base-0.91.0-alpha.1-coherence.json`, 0.90.0-alpha.1 gelée.
- Lot 7 (sécurité cloud et audit) : **fait en 0.92.0-alpha.1** — S-M3 (Google : `drive.file` par défaut, Œnotrack ne voit que ce qu'il a créé ; accès à tout le Drive seulement sur demande expresse, pour un dossier partagé entre plusieurs comptes ; OneDrive : `Files.ReadWrite` par défaut ; un appareil déjà relié garde son accès et peut le réduire ; jeton Dropbox révoqué à la déconnexion ; étendue de l'accès dite en clair), S-M4 (chiffrement de l'équipe proposé dans le choix du dossier, bandeau « dossier en clair » sur tous les écrans — « Plus tard » : 30 jours —, toujours dit dans Sauvegarde & Drive), S-M2 (création d'un compte auditeur sur place retirée, comptes d'avant lisibles et retirables, avertissement ; clé commune de l'IA jamais déchiffrée sans personne connectée, session verrouillée ou compte auditeur ; pages chiffrées et dossier au nom neutre, plus rien en clair dans la page), sessions (30 jours au plus, date de connexion signée, essais manqués gardés avec délai croissant, menus refermés au verrouillage, coffre refermé au verrouillage en option), mineurs (PKCE gardé 15 minutes, aléa cryptographique partout, itérations démesurées refusées, type réel des pièces, liens normalisés, usages de l'IA reclassés au niveau 1 avec ce qu'ils envoient, CSP du fichier seul limitée aux paquets exacts, en-têtes `Permissions-Policy`, `Cross-Origin-Opener-Policy`, `Strict-Transport-Security`).
  - choix par défaut : accès réduit pour toute **nouvelle** liaison, jamais retiré d'office à un appareil déjà relié ; bandeau « dossier en clair » montré seulement à qui peut activer le chiffrement ; sessions d'avant 0.92 verrouillées une fois ; coffre refermé au verrouillage décoché par défaut (une saisie en cours serait perdue) ; au verrouillage les fiches ouvertes gardent leur saisie.
  - laissé de côté (dit à la livraison) : sélecteur de dossier de Google (clé d'API et n° de projet à déclarer dans la console Google), dossier de l'application OneDrive (aperçu, comptes personnels seulement), application Dropbox « App folder » (à créer par le titulaire : `dropbox.dossierApplication` dans `config.json`), révocation chez Microsoft (impossible depuis une page), CSP en en-tête HTTP, Trusted Types, date d'expiration native des partages ; la clé de l'équipe reste lisible par toute session ouverte sur le poste (architecture sans serveur) — dit dans l'application.
  - tests : bloc 145 d'`engine.test.js`, `t164`, fixture `base-0.92.0-alpha.1-securite.json`, 0.91.0-alpha.1 gelée.
- Lot 8 (ergonomie et accessibilité) : **fait en 0.93.0-alpha.1** — E-M1 (confirmation `danger` avant de supprimer un cru, une parcelle, un partenaire, un site, une zone, une fraction, un type de contenant, une matière, un élément de liste, une règle de stade, avant de retirer une appellation ou une commune de la carte et avant de délier une parcelle cadastrale), E-M10 (crus, parcelles, partenaires, sites : « Modifier » et « ⋯ » à la place du bouton rouge), E-M2 (ligne de tableau ouverte au clavier), E-M3 (menu latéral en navigation avec `aria-current` ; flèches, Début et Fin dans les barres d'onglets), E-M4 (Ctrl+P hors d'un rapport imprime l'écran en cours), E-M7 (Dégorgement en trois pages ; habillages et fournitures montrés par module), E-M8 (Tirages › ⚙ Réglages, renvoi depuis Calculs œnologiques, `setTab(module, 'reglages')` partout), E-M9 (téléphone : lieu en cours à la place de la barre des espaces, « À faire » central dans la barre du bas), mineurs (recherche annoncée, pastilles lues, cibles tactiles du menu, titres sans transparence, « ＋ »).
  - choix par défaut : au téléphone seulement (≤ 760 px) la barre des espaces disparaît, la tablette garde ses barres ; « À faire » remplace « À réaliser » dans la barre du bas (« À réaliser & fiches » y reste à un geste) ; le Dégorgement ne montre les seuls habillages des lots dégorgés que si la Mise en bouteille est affichée ; la page du Dégorgement est retenue sur l'appareil ; le profil de tirage garde les droits des paramètres.
  - laissé de côté : `LigneActions` sur les autres listes (suppressions déjà confirmées), Cave en sous-onglets, états vides restants, polices sous 12 px des fiches imprimées, libellés allemands longs, impression des très longs rapports sous Firefox, réglages restants à plusieurs endroits (catalogue des opérations, modèles d'analyses).
  - tests : bloc 146 d'`engine.test.js`, `t165`, fixture `base-0.93.0-alpha.1-ergonomie.json`, 0.92.0-alpha.1 gelée.

- Lot 9 (outillage et performance) : **fait en 0.94.0-alpha.1** — F-M5 (`package.json` et verrou à versions exactes, `tools/lier-outils.cjs`, workflow `.github/workflows/tests.yml` : contrôle du moteur, traductions, construction, tests du moteur et essai de l'interface à chaque demande de fusion ; suite d'interface complète à la main ; `tools/suite-interface.cjs`), `test/anciennes` hors de git (dépôt compact `test/moteurs-geles/` : un fichier par contenu différent, 51 Mo au lieu de 657, reconstruit à la demande ; `tools/moteurs-geles.cjs`), contrôle du moteur à la place de `tsc --checkJs` (`tools/verifier-moteur.cjs` : aucune fonction de l'interface dans le moteur, aucun nom en double, aucune instruction avalée ; deux dépendances trouvées et corrigées : `contName`, `sdbRun`), liste des fichiers et des fonctions exposées générée dans `engine.test.js`, traducteur arrêté en français.
  - laissé de côté : `tsc --checkJs` complet (fichiers concaténés sans modules), chargement à la demande de la langue et des données (fichier unique hors ligne, CSP par empreintes ; gain ≈ 0,5 s), rejeu incrémental (le rejeu complet reste la référence d'intégrité), empreinte de synchronisation par collection, F12, M-O3 (import MesParcelles).
- **Les neuf lots du plan d'action sont faits** (0.86.0-alpha.3 → 0.94.0-alpha.1).
