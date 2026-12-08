# Œnotrack — kit du logo

Deux logos complémentaires :

- **Logo complet (M1)** : le Œ-cuve à bulles, puis « no », le **t doré**, et « rack ». C'est le logo à utiliser dès que la place le permet.
- **Monogramme (A1)** : le Œ seul. Le O est une cuve avec trois bulles, et le bord droit du O, doré, est traversé par la barre du milieu du E pour former le t de « track ». À utiliser quand le nom complet ne tient pas : icônes d'application, favicon, avatar, petits espaces.

Le t doré relie les deux logos. Dans le logo complet, il « sort » du Œ pour reprendre sa place dans « track ». C'est pourquoi le Œ du logo complet n'a pas de t doré.

Logo animé (`web/oenotrack-logo-anime.js`, démo `web/demo-animations.html`) :
- **Animations automatiques.**
  - Monogramme : apparition, ronde du t, effervescence, jonglage, chargement.
  - Logo complet : apparition, le t rentre à la cuve, bulle voyageuse, chargement.
- **t joueur** : il renvoie les bulles comme un flipper et recule quand elles le percutent ; celui de « track » se penche du côté où filent les bulles.
- **Easter egg** (secret, à ne jamais annoncer dans l'application) : une bulle touchée par le curseur part comme une boule de billard, puis revient en place.

## Palette
| Rôle | Thème clair | Thème sombre |
|---|---|---|
| Trait (Œ, lettres) | `#1F4D3A` vert vigne | `#FFFFFF` |
| t doré | `#B98F45` | `#C9A24E` |
| Bulles | `#D9A441` | `#E3B55A` |
| Fond des icônes | `#1F4D3A` | `#1F4D3A` |

Police des lettres : Space Grotesk Medium, déjà vectorisée dans les fichiers (aucune police à installer).

## Fichiers
- `svg/oenotrack-logo-complet-*.svg` : logo complet M1 (couleur, fond sombre, noir, blanc)
- `svg/oenotrack-monogramme-*.svg` : monogramme A1 (couleur, fond sombre, noir, blanc, simplifié)
- `svg/oenotrack-icone-app-1024.svg` : icône carrée plein cadre (iOS, PWA, Windows, Linux) ; `-claire` = variante sur fond blanc
- `svg/oenotrack-icone-macos-1024.svg` : gabarit macOS (carré arrondi de 824 px dans 1024)
- `svg/oenotrack-icone-maskable-512.svg` : icône web « maskable »
- `svg/android-adaptive-*-108.svg` : premier plan, arrière-plan et monochrome de l'icône adaptative Android
- `svg/favicon.svg`, `favicon.ico`, `svg/safari-pinned-tab.svg`
- `png/` : exports prêts à l'emploi
- `web/oenotrack-logo-anime.js` : module du logo animé (animations, t joueur, easter egg) ; `web/demo-animations.html` : balisage de référence et page de test (0.85.0-alpha.5 : rien ne se relance après `detruire()` — minuterie de l’animation au hasard, boucle, chargement)
- `PROMPT-CLAUDE-CODE.md` : instructions d'intégration dans Œnotrack

## Règles d'usage
- Logo complet dès que la place le permet (au moins 120 px de large) ; sinon le monogramme.
- Monogramme sous 32 px : version simplifiée (trait plus épais, une seule bulle).
- Zone de protection : laisser autour du logo un espace au moins égal à la hauteur de la barre du milieu du E.
- Ne pas déformer, ne pas changer la géométrie, ne pas changer la couleur du t (il est doré ou, en version monochrome, de la même couleur que le reste).

Le nom et le logo « Œnotrack » sont réservés, comme tout Œnotrack (licence d’utilisation « tous droits réservés », LICENCE.txt ; versions jusqu’à 0.81.0-alpha.1 sous AGPL 3.0, le nom et le logo n’en relevaient déjà pas).
