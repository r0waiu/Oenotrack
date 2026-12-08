# Icônes de l'interface d'Œnotrack (0.85.0-alpha.1)

Icônes **dessinées pour Œnotrack** (aucune bibliothèque extérieure), protégées comme tout Œnotrack (tous droits réservés, voir
`LICENCE.txt` à la racine). Elles remplacent, partout dans l'application, les emoji et symboles d'avant : chaque fichier dessine le
caractère qu'il remplace, si bien que les textes et leurs traductions dans les six langues restent inchangés.

## Principe

- `svg/u<code>-<nom>.svg` : un dessin par caractère (`u1F5A8-imprimer.svg` dessine « 🖨 »), grille de 24, trait de 1,75 arrondi ;
  seulement des chemins (`<path>`) et des groupes (`<g transform>`), trois couleurs repères :
  - `currentColor` : le trait, qui prend la couleur du texte (bouton, alerte, lien…) ;
  - `#ff00ff` : l'accent, petit élément porteur de sens (le vin dans le verre, la flamme, les grains de raisin) ;
  - `#00ffff` : l'accent doux, grande surface (corps d'un cadenas, bulle, dossier).
- Zone privée Unicode (`uE001`…) : icônes propres des modules — `E001` cuve (Cuverie), `E002` pressoir champenois (Pressoir),
  `E003` voûte et bouteilles sur lattes (Cave), `E004` bouteille sous le bec de tireuse (Mise en bouteille), `E005` goulot qui saute
  (Dégorgement).
- `src/16cj-icones-donnees.js` (généré) : les dessins en contours remplis, `[trait, accent, accent doux]` par caractère.
- À l'écran : **SVG en ligne** (`src/40-icones.jsx`). Au rendu, chaque texte qui contient un caractère dessiné est coupé en morceaux et
  chaque icône devient `<span class="oei"><svg class="oei-svg">…</svg><span class="oei-t">🖨</span></span>` ; le caractère d'origine
  reste dans la page, invisible (copier-coller, recherche, lecteurs d'écran, traduction). Couleurs : trait = couleur du texte, accent et
  accent doux = variables `--oei-accent` / `--oei-doux` de la charte et du mode (`tools/chartes.py`), avec leurs variantes pour le
  bandeau de l'en-tête et les boutons pleins ; papier blanc (rapports, fiches, impression) = charte de base.
- PDF : les mêmes contours dessinés en vecteurs (`49-pdf`, `pdfIcone`) ; fichiers HTML exportés : styles des icônes repris
  (`iconesCssExport`).
- **Aucune police d'icônes** : l'essai d'une police COLR à palettes (`font-palette`), retiré, est soupçonné de plantages de Chrome.
- Réglage de l'appareil : Paramètres › Affichage & application › « Icônes » (`oenotrack-icones` = `systeme` : emoji de l'appareil).
- `icones.json` : liste des caractères et des fichiers.

## Modifier ou ajouter une icône

1. Dessiner ou corriger le SVG dans `svg/` (respecter les couleurs repères ; un caractère par fichier).
2. Régénérer : `<python avec picosvg, skia-pathops, fonttools> -I tools/icones-interface.py` ; `--essai --apercu planche.html`
   produit une planche d'aperçu sans rien écrire.
3. `node test/engine.test.js` (bloc 131 : chaque symbole écrit dans l'application doit avoir son dessin) et `test/t155.mjs`.

Ne pas modifier `src/16cj-icones-donnees.js` à la main.
