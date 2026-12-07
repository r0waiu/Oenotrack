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
- `oenotrack-icones.woff2` : police COLRv0 générée (couche accent doux = palette 1, accent = palette 0, trait = couleur du texte) ;
  insérée en `data:` dans `src/head.html` (bloc `ICONES-DEBUT … ICONES-FIN`, `unicode-range` : seuls ces caractères) ;
  les couleurs d'accent suivent la charte et le mode par `font-palette` (`@font-palette-values --oei-<charte>-<mode>`, généré par
  `tools/chartes.py` : page, bandeau de l'en-tête, boutons pleins) ; papier blanc (rapports, fiches, impression) = charte de base.
- `src/16cj-icones-donnees.js` : les mêmes dessins en contours, pour le PDF (dessinés en vecteurs par `49-pdf`).
- `icones.json` : liste des caractères et des fichiers.

## Modifier ou ajouter une icône

1. Dessiner ou corriger le SVG dans `svg/` (respecter les couleurs repères ; un caractère par fichier).
2. Régénérer : `<python avec fonttools, brotli, picosvg, skia-pathops> -I tools/icones-interface.py` (police, bloc de `head.html`,
   contours) ; `--essai --apercu planche.html` produit une planche d'aperçu sans rien écrire.
3. `node test/engine.test.js` (bloc 128 : chaque symbole d'icône écrit dans l'application doit avoir son dessin) et `test/t152.mjs`.

Ne pas modifier à la main `oenotrack-icones.woff2`, le bloc de `head.html` ni `src/16cj-icones-donnees.js`.
