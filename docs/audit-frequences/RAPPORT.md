# Audit des fréquences du plan de nettoyage — Œnotrack 0.78.0-alpha.1

Date : 05/12/2026. Portée : les fréquences des lignes du plan de nettoyage (Hygiène › Plan de nettoyage), les règles de fréquence de l'exploitation, les tâches et alertes qu'elles produisent (Hygiène › À faire), leur impression et les propositions de l'IA. Le plan de maintenance n'est pas concerné.

## 1. Méthode

- **Lecture du moteur** :
  - `16cd-frequences-hygiene.js` : 32 fréquences, conversion, libellés, alertes propres à 0.77 ;
  - `16ce-regles-frequence.js` : règles, déclencheurs, conditions, délais ;
  - `16c-plans-hygiene.js` : `hygTaches`, calcul hérité des moments d'avant 0.77.
- **Lecture de l'interface** : `66ci` (éditeur des fréquences), `66cj` (atelier des règles), `66c` (plan, formulaire de ligne, À faire).
- **Essais sur le moteur** avec la base d'exemple (fictive) : une ligne par fréquence et par type de cible, tâches calculées le jour d'une opération.
- **Captures** au bureau (1 440 px) et au téléphone (390 px) : le plan, le formulaire d'une ligne, l'atelier des règles et « À faire ».

## 2. En bref

**Points forts :**

- plus aucune fréquence en texte libre ;
- typologies claires ;
- précision imprimée ;
- conversion des anciens textes tracée ;
- règles partagées entre les lignes ;
- changement de revendication qui suit la liste ;
- compatibilité avec les versions antérieures soignée ;
- IA qui envoie les paramètres.

**Cinq problèmes principaux :**

1. **Des fréquences affichées « alerte » ne produisent aucune alerte** selon le type de cible :
   - « Après chaque opération » ou « Après chaque marc » sur des **cuves** ;
   - changement de revendication, changement de qualité ou « Avant remplissage » sur des **locaux et matériel**. Or le matériel de transfert (tuyaux, pompes) est justement le point sensible pour le bio et Demeter.

   Aucun message ne le signale.
2. **La fréquence « Tous les 15 jours — 1 vendredi sur 2 »** est calculée comme « tous les 14 jours » glissants : le jour et le créneau ne servent qu'à l'impression.
3. **Le choix de la fréquence** est une liste déroulante de 32 entrées, sans recherche ni indication de ce qui convient à la cible. Au téléphone, les libellés sont coupés.
4. **Deux façons de faire la même chose** :

   | Fréquence prête (ligne) | Déclencheur de règle |
   |---|---|
   | « Tous les … jours » | « Intervalle » |
   | « Après chaque opération » | « Après des opérations choisies » |

   De plus, les délais (retard, non-conformité) ne se règlent que dans une règle.
5. **On ne voit nulle part quand une ligne tombera** : ni prochaine échéance, ni calendrier, ni simulation. Pour vérifier qu'une fréquence fait ce qu'on veut, il faut attendre que la tâche apparaisse.

## 3. Constats

Gravité : 🔴 alerte manquée ou fausse (conformité) · 🟠 gêne réelle · 🟡 confort.

### A. Justesse et stabilité des alertes

| N° | Gravité | Constat | Preuve |
|---|---|---|---|
| F01 | 🔴 | « Après chaque opération » et « Après chaque marc » sur une ligne de **contenants** : aucune tâche. Le calcul n'existe que pour les équipements (usages) et les locaux. | Essai A : soutirages du 08/11 sur des cuves → 0 tâche (10 tâches sur des locaux). Essai G : marc → 0. |
| F02 | 🔴 | Changement de revendication et changement de qualité sur des **locaux et matériel** : aucune tâche, alors que la puce « alerte » s'affiche. | Essais B, B2 → 0. Ligne d'origine « Matériel de transfert » : les deux fréquences sont inopérantes. |
| F03 | 🟠 | « Avant remplissage » sur un équipement ou un local : aucune tâche (seuls les contenants se remplissent). | Essai C → 0. |
| F04 | 🟠 | Quinzaine « 1 vendredi sur 2, 13h30–16h » : échéance glissante de 14 jours après le dernier passage. Le jour et le créneau n'entrent pas dans le calcul. | Le moment équivalent est `periodique 14`. |
| F05 | 🟠 | **Une tâche en retard disparaît** quand une condition cesse d'être vraie : fin de la période d'une règle, contenant de nouveau plein, plus de vendanges depuis 7 jours. Une non-conformité réelle peut ainsi s'effacer sans trace. | `hygRegleCondOk` est évalué au jour de consultation, pas au jour de l'événement. |
| F06 | 🟠 | Une ligne « consigne » (sans trace attendue au journal) affiche quand même « alerte » sur ses fréquences. Cochée « enregistrée », elle ne produirait pas toujours d'alerte (F02). | Captures : formulaire « Matériel de transfert ». |
| F07 | 🟠 | À la mise en place du plan, toutes les lignes calendaires partent de la même date : toutes les échéances tombent le même jour, et rien ne permet de dire « dernier passage connu le … » (le plan de maintenance le permet). | Calcul : échéance = mise en place + n. |
| F08 | 🟡 | Les bornes sont appliquées **sans le dire** : 0 jour → 1 ; mode dégradé plus court que la rotation → relevé ; « 1 à 2 mois » inversé → corrigé. | `hygFreqNorm` borne en silence. |
| F09 | 🟡 | Les fréquences calendaires prêtes ne deviennent jamais « non conformes » (sauf la rotation). Une règle, elle, le permet : comportement différent pour une même échéance. | Comparaison de `mensuel` (16cd) et de `hygReglePush` (16ce). |
| F10 | 🟡 | Condition de règle « Types de contenants ou locaux » sur une ligne d'**équipements** : la règle ne se déclenche jamais, sans avertissement. | `hygRegleCondOk` renvoie toujours faux pour un équipement. |
| F11 | 🟡 | Les usages d'un équipement ne sont connus que si l'opération le nomme (`equipementIds`). Une pompe jamais citée dans les opérations n'a jamais d'alerte « après utilisation ». | `hygUsagesMateriel`. |
| F12 | 🟡 | Calcul de « toutes les N opérations » : chaque opération de la base est relue pour chaque cible et chaque ligne. Rien de lent sur la base d'exemple, mais à mesurer sur une grosse cave (300 contenants, 20 000 opérations). | `hygRegleOpsDe`, `hygOpConts`. |

### B. Ergonomie et intuitivité

| N° | Gravité | Constat |
|---|---|---|
| F13 | 🟠 | **Choix de la fréquence** : liste native de 32 entrées en 6 groupes, plus les moments de la liste et les règles. Il n'y a ni recherche, ni exemple, ni tri selon la cible. Au téléphone, l'entrée choisie est tronquée (« Après chaque transfert / déchargemen… »). |
| F14 | 🟠 | Les fréquences prêtes et les règles se recouvrent (voir § 2, point 4). L'utilisateur ne sait pas quand créer une règle plutôt que choisir une fréquence. |
| F15 | 🟠 | **Aucune échéance visible** : ni dans le plan (colonne « Quand » en texte seulement), ni dans le formulaire, ni dans l'atelier d'une règle neuve. L'aperçu de l'atelier n'existe que pour une règle déjà utilisée, et ne montre que les tâches du jour. |
| F16 | 🟡 | « Imprimé : … » répète sous chaque fréquence le libellé déjà visible dans la liste. Avec la précision, chaque fréquence prend 3 lignes (5 au téléphone). |
| F17 | 🟡 | L'aide du groupe « Fréquence » parle de « cinq typologies » alors qu'il y en a six (règles de l'exploitation). |
| F18 | 🟡 | Dans « Après chaque opération » d'une ligne, **30 opérations internes ou masquées sont proposées** (macération, saignée, pigeage hors profil, recalages internes…). L'atelier des règles, lui, les filtre déjà. |
| F19 | 🟡 | « À faire » : liste plate. Pas de lien vers la ligne du plan, pas de regroupement par ligne ou par cible, pas de vue « cette semaine / à venir ». |
| F20 | 🟡 | Au téléphone, le plan commence par un long encadré d'explication et 5 boutons empilés avant la première ligne. |

### C. Présentation graphique

| N° | Gravité | Constat |
|---|---|---|
| F21 | 🟡 | La puce « alerte / consigne » ne joue que sur la couleur (aucune icône) ; le rouge des critiques est peu distinct du rouge des boutons ✕ voisins. |
| F22 | 🟡 | Les cartes du plan ne montrent ni l'état de la ligne (à jour, en retard, non conforme), ni sa prochaine échéance. Le plan et « À faire » vivent séparément. |
| F23 | 🟡 | L'atelier est une suite de boutons « ＋ » sur 5 lignes, en plus de la liste déroulante du déclencheur : deux façons d'ajouter, qui chargent l'écran. |

### D. Couverture des exigences du terrain

Les procédures de l'exploitation (QU-PRO-02) et les exigences courantes ont été vérifiées : bonnes pratiques d'hygiène, certifications bio et Demeter, allergènes, contrôles après rinçage, audits.

| Exigence | Couverte ? | Remarque |
|---|---|---|
| Chaque soir de vendanges | ✅ | |
| Fin de semaine, rotation des zones, 1 à 2 mois, annuel | ✅ | |
| Après vidange, avant remplissage d'une cuve | ✅ | |
| Changement de revendication — cuves, pressoir | ✅ | Arrivées au choix. |
| Changement de revendication — **tuyaux, pompes, matériel de transfert** | ❌ | F02 : le cas le plus fréquent en audit bio. |
| Changement de qualité (noir → blanc, taille → cuvée) | ⚠️ | Cuves et équipements seulement. Le changement de **couleur du vin** (rouge → rosé → blanc d'un domaine de rouges) n'est pas détecté si les cépages sont noirs (blanc de noirs, rosé de saignée). |
| Après chaque utilisation d'un matériel | ⚠️ | Seulement si l'opération nomme l'équipement (F11). |
| Avant chaque utilisation (tireuse, ligne de mise) | ❌ | Seul « avant remplissage » d'un contenant existe. |
| Seulement pendant le tirage / le dégorgement / la mise | ❌ | La condition n'existe que pour les vendanges. Aujourd'hui la chaîne de tirage hebdomadaire « pendant le tirage » alerte toute l'année si elle est enregistrée (précision sans effet). |
| Jours ouvrés seulement, fermeture de la cave (congés) | ⚠️ | Possible par une règle « certains jours » ; pas de période de fermeture commune. |
| « Le 1er lundi du mois », « le 15 de chaque mois » | ❌ | |
| Après usage d'un **intrant allergène** (caséine, ovalbumine) avant un vin sans collage allergène | ❌ | Exigence d'étiquetage et de contamination croisée. |
| Après un **contrôle non conforme** (pH ≠ 7, résidu de peroxyde) : refaire le rinçage | ❌ | Le résultat du contrôle est saisi au journal mais ne crée aucune tâche. |
| Après une **intervention de maintenance** : nettoyer avant la remise en service | ❌ | |
| Dernier passage connu à la mise en place | ❌ | F07. |
| Retard et non-conformité réglables par ligne | ⚠️ | Seulement dans les règles (F09). |
| Trace de qui a changé une fréquence et quand | ⚠️ | Journal d'audit général ; rien sur la ligne. |

## 4. Propositions

Chaque lot est indépendant et compatible avec les versions antérieures : nouveaux champs seulement, rien n'est retiré.

### Lot 1 — Des alertes justes (stabilité, conformité)

- **F01** « Après chaque opération » et « après chaque marc » calculés aussi pour les contenants : les opérations qui touchent la cuve, comme les règles le font déjà.
- **F02** Locaux et matériel : changement de revendication et de qualité détectés à chaque **transfert, soutirage ou assemblage** (revendication du vin transporté comparée à celle du transfert précédent).
- **F03, F06, F10** Fréquence sans calcul possible pour la cible choisie : puce « consigne pour cette cible » avec la raison, au lieu de « alerte », et avertissement à l'enregistrement.
- **F04** Quinzaine calculée sur le jour choisi (1 sur 2, semaines paires ou impaires d'après le dernier passage).
- **F05** Une tâche en retard ou non conforme **reste** jusqu'à ce qu'elle soit faite ou justifiée, même si la condition cesse (seules les tâches pas encore échues disparaissent).
- **F07** « Dernier passage connu » par ligne, pour la mise en place.
- **F08** Valeurs hors bornes : message sous le champ au lieu d'une correction silencieuse.
- **F18** Opérations internes et masquées retirées de la liste.

### Lot 2 — Choisir une fréquence sans se tromper (ergonomie)

- **F13** Un **sélecteur de fréquence** en fiche, à la place de la liste déroulante :
  - recherche ;
  - onglets par typologie ;
  - un exemple concret par fréquence ;
  - fréquences adaptées à la cible en tête, les autres marquées « consigne seulement » ;
  - règles de l'exploitation dans leur propre onglet, plus « ＋ Créer une règle ».
- **F14, F09** Délais **« en retard après / non conforme après » sur toute fréquence** (repliés, réglages d'usine par défaut). Les fréquences prêtes et les règles se comportent alors de la même façon. Une fréquence prête peut être « copiée en règle » pour l'adapter.
- **F16, F17** Libellé imprimé montré seulement s'il diffère, précision repliée derrière « ＋ précision » ; aides corrigées.
- **F20** Explication du plan en aide repliable ; boutons secondaires dans « ⋯ » au téléphone.

### Lot 3 — Voir quand ça tombe (graphique)

- **F15, F22** Sur chaque carte du plan : **prochaine échéance** et état (à jour, à faire, en retard, non conforme), avec un lien vers les tâches.
- Dans le formulaire et dans l'atelier : **« Simuler »**, c'est-à-dire les échéances des 8 prochaines semaines et ce que la fréquence aurait demandé sur la campagne passée (nombre de tâches, dates). C'est la vérification qui manque pour faire confiance à une règle.
- **Calendrier prévisionnel** du plan (semaine / mois) : une ligne par cible ou par zone, pastilles colorées par typologie, filtres par zone et par action ; imprimable.
- **F19** « À faire » regroupé par ligne du plan, avec « Voir la ligne ».
- **F21, F23** Puces avec icône (🔔 alerte, 📝 consigne, ⚠ critique) ; palette de l'atelier en une seule liste « ＋ Ajouter un déclencheur ».

### Lot 4 — Nouvelles exigences couvertes (déclencheurs et conditions)

- Condition **« pendant une activité »** : tirage, dégorgement, mise en bouteille, pressurage (jours où l'opération a lieu, plus N jours).
- Déclencheur **« avant chaque utilisation »** : jour d'une opération qui utilise le matériel ou le local.
- Déclencheur **« après un intrant allergène »** : catégorie ou produit, avant le prochain vin sans ce produit.
- Déclencheur **« après un contrôle non conforme »** : tâche de reprise immédiate, non conforme si rien n'est fait.
- Déclencheur **« après une intervention de maintenance »** : nettoyage avant la remise en service.
- **Changement de couleur du vin** (rouge → rosé → blanc) en plus du changement de qualité actuel.
- Calendrier : **« le N-ième jour de la semaine du mois »** et **« le jour N du mois »**.
- **Périodes de fermeture** communes (congés) : aucune échéance calendaire n'y tombe, l'échéance est reportée au premier jour ouvert.

### Ordre conseillé

1. Lot 1 : il corrige des alertes manquées, notamment bio et Demeter sur le matériel de transfert.
2. Lot 2 et lot 3 ensemble : ce sont les mêmes écrans.
3. Lot 4.

Chaque lot reçoit sa version alpha, ses tests (moteur, interface), ses traductions dans les 6 langues, sa fixture et son bloc de compatibilité avec la version précédente gelée.

### Suivi

- Lot 1 : 0.78.0-alpha.2 (fait).
- Lots 2 et 3 : 0.79.0-alpha.1 (fait) ; calendrier au choix (frise, grille du mois, agenda).
- Lot 4 : 0.80.0-alpha.1 (fait) ; allergène « avant un vin sans cet allergène » (allergènes des produits apportés au lot et à ses lots d’origine), périodes de fermeture « report au premier jour ouvert » (une tâche par report, mention affichée à côté du message), contrôle non conforme : reprise le jour même, non conforme ensuite.
