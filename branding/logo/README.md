# Œnotrack — kit du logo (monogramme Œ)

Le O du Œ est une cuve vue de face, avec trois bulles dorées dedans. Le E en partage le bord droit.
Clin d'œil : une bulle touchée par le curseur part comme une boule de billard. Elle roule, freine, rebondit de façon amortie sur le bord du O, puis revient en place (`web/`). Le curseur ne change pas d'apparence.

## Palette
| Rôle | Couleur |
|---|---|
| Vert vigne (trait, fonds d'icône) | `#1F4D3A` |
| Or bulles (thème clair) | `#D9A441` |
| Or bulles (thème sombre) | `#E3B55A` |
| Blanc (trait sur fond sombre) | `#FFFFFF` |

## Fichiers
- `svg/oenotrack-monogramme-*.svg` : monogramme seul (couleur, fond sombre, noir, blanc, simplifié)
- `svg/oenotrack-logo-horizontal-*.svg` : monogramme + « notrack » (texte vectorisé, Space Grotesk Medium)
- `svg/oenotrack-icone-app-1024.svg` : icône carrée plein cadre (iOS, PWA, Windows, Linux) ; `-claire` = variante fond blanc
- `svg/oenotrack-icone-macos-1024.svg` : gabarit macOS (carré arrondi de 824 px dans 1024)
- `svg/oenotrack-icone-maskable-512.svg` : icône web « maskable »
- `svg/android-adaptive-*-108.svg` : premier plan, arrière-plan et monochrome de l'icône adaptative Android
- `svg/favicon.svg`, `favicon.ico`, `svg/safari-pinned-tab.svg`
- `png/` : exports prêts à l'emploi
- `web/oenotrack-bulles-billard.js` : animation « billard » ; `web/demo-logo-anime.html` : démo
- `PROMPT-CLAUDE-CODE.md` : instructions d'intégration dans Œnotrack

## Règles d'usage
- Sous 32 px de haut : version simplifiée (trait plus épais, une seule bulle).
- Logo horizontal : 96 px de large au minimum.
- Zone de protection : laisser autour du logo un espace au moins égal au rayon d'une grosse bulle × 4 (environ la hauteur de la barre du milieu du E).
- Ne pas déformer, ne pas changer la géométrie, ne pas placer les bulles hors du O.

Le nom et le logo « Œnotrack » sont réservés et ne relèvent pas de la licence AGPL 3.0 du code.
