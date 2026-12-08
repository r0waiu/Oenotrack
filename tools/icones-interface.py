#!/usr/bin/env python3
"""Icônes de l'interface d'Œnotrack (0.85.0-alpha.1) — icônes bicolores dessinées pour Œnotrack, droits réservés.

Chaque fichier branding/icones-interface/svg/u<code>-<nom>.svg (grille de 24, trait de 1,75 arrondi) dessine le symbole qu'il remplace
partout dans l'application (emoji, flèches, coches…) :
  - parties en `currentColor` → couche « trait » (couleur du texte, du bouton, de l'alerte) ;
  - parties en #ff00ff → couche « accent » (petits éléments porteurs de sens, le vin, la flamme…) ;
  - parties en #00ffff → couche « accent doux » (grandes surfaces, accent atténué).
Les traits sont convertis en contours remplis (picosvg) et réunis par couleur (skia-pathops). Sortie : src/16cj-icones-donnees.js
(ICONES_CHEMINS : [trait, accent, doux] par caractère). À l'écran, l'application dessine chaque icône en SVG en ligne (42c-icones.jsx) ;
les couleurs d'accent viennent des variables --oei-accent / --oei-doux de la charte (tools/chartes.py) ; le PDF dessine les mêmes
chemins en vecteurs (49-pdf).

0.85.0-alpha.1 : plus aucune police d'icônes (l'essai d'une police COLR à palettes, retiré, est soupçonné de plantages de Chrome).

Usage : <python avec picosvg, skia-pathops, fonttools> -I tools/icones-interface.py [--essai] [--apercu chemin.html]
  --essai : rien n'est écrit dans le dépôt (aperçu seulement).
Ne pas modifier src/16cj-icones-donnees.js à la main : changer un SVG puis relancer.
"""
import glob, json, os, re, sys

from fontTools.pens.svgPathPen import SVGPathPen
from picosvg.svg import SVG
from picosvg.svg_pathops import skia_path
import pathops

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOSSIER = os.path.join(RACINE, 'branding', 'icones-interface')
SVGS = os.environ.get('OENOTRACK_ICONES_SVG') or os.path.join(DOSSIER, 'svg')
SORTIE = os.path.join(RACINE, 'src', '16cj-icones-donnees.js')
ACCENT = '#ff00ff'    # couleur repère de la couche accent dans les SVG
DOUX = '#00ffff'      # couleur repère de la couche accent doux


def couleur(c):
    c = (c or '').strip().lower()
    if c in ('currentcolor', ''):
        return 'trait'
    if c in (ACCENT, 'magenta', '#f0f'):
        return 'accent'
    if c in (DOUX, 'cyan', '#0ff'):
        return 'doux'
    if c == 'none':
        return None
    raise ValueError(f'couleur inattendue : {c} (seulement currentColor, {ACCENT} et {DOUX})')


def lire(fichier):
    """SVG → { 'trait' | 'accent' | 'doux': pathops.Path } en coordonnées du dessin (24 × 24, y vers le bas)."""
    svg = SVG.parse(fichier).topicosvg()
    couches = {}
    for forme in svg.shapes():
        cle = couleur(forme.fill)
        if cle is None:
            continue
        couches.setdefault(cle, []).append(skia_path(forme.absolute().arcs_to_cubics().as_cmd_seq(), forme.fill_rule))
    sortie = {}
    for cle, chemins in couches.items():
        res = pathops.Path()
        pathops.union(chemins, res.getPen(), fix_winding=True)
        sortie[cle] = res
    return sortie


def chemin_d(chemin):
    """Contour (pathops) → chemin SVG compact dans la grille de 24 (y vers le bas)."""
    n = lambda v: '0' if abs(v) < .05 else (f'{v:.1f}').rstrip('0').rstrip('.')
    pen = SVGPathPen(None, ntos=n)
    chemin.draw(pen)
    return pen.getCommands()


def code_de(nom):
    m = re.match(r'u([0-9A-Fa-f]{4,6})', os.path.basename(nom))
    if not m:
        raise ValueError(f'nom de fichier sans code : {nom}')
    return int(m.group(1), 16)


def construire():
    fichiers = sorted(glob.glob(os.path.join(SVGS, 'u*.svg')))
    if not fichiers:
        sys.exit('aucun SVG dans ' + SVGS)
    chemins, vus = {}, {}
    for f in fichiers:
        code = code_de(f)
        if code in vus:
            sys.exit(f'deux dessins pour U+{code:04X} : {vus[code]} et {f}')
        vus[code] = f
        try:
            parts = lire(f)
        except Exception as e:
            sys.exit(f'{os.path.basename(f)} : {e}')
        if not parts:
            sys.exit(f'dessin vide : {f}')
        chemins[code] = [chemin_d(parts[k]) if k in parts else '' for k in ('trait', 'accent', 'doux')]
    return chemins


def ecrire(chemins):
    lignes = [f"  0x{c:04X}: [{', '.join(json.dumps(x) for x in v)}]," for c, v in sorted(chemins.items())]
    js = ('/* ============ ICÔNES D’ŒNOTRACK — CONTOURS (0.85.0-alpha.1) ============\n'
          '   Généré par tools/icones-interface.py depuis branding/icones-interface/svg : ne pas modifier à la main.\n'
          '   Pour chaque symbole redessiné : [trait (couleur du texte), accent, accent doux] en chemins SVG remplis, grille de 24, y vers le bas.\n'
          '   À l’écran : SVG en ligne (42c-icones.jsx) ; dans le PDF : vecteurs (49-pdf). Aucune police d’icônes. */\n'
          'const ICONES_CHEMINS = {\n' + '\n'.join(lignes) + '\n};\n'
          '// place d’une icône dans la ligne (en em) : hauteur du dessin, bas sous la ligne de base, largeur\n'
          'const ICONES_METRIQUES = { taille: 1.08, bas: 0.205, chasse: 1.2 };\n'
          'const iconeChemins = (cp) => ICONES_CHEMINS[cp] || null;\n')
    open(SORTIE, 'w', encoding='utf-8').write(js)
    with open(os.path.join(DOSSIER, 'icones.json'), 'w', encoding='utf-8') as f:
        json.dump({'codes': [f'U+{c:04X}' for c in sorted(chemins)],
                   'fichiers': sorted(os.path.basename(x) for x in glob.glob(os.path.join(SVGS, 'u*.svg')))}, f, ensure_ascii=False, indent=1)


def svg_html(ch, accent, doux):
    trait, acc, dx = ch
    return ('<svg viewBox="0 0 24 24" width="40" height="40">'
            + (f'<path d="{dx}" fill="{doux}"/>' if dx else '') + (f'<path d="{acc}" fill="{accent}"/>' if acc else '')
            + (f'<path d="{trait}" fill="currentColor"/>' if trait else '') + '</svg>')


def apercu(chemins):
    if '--apercu' not in sys.argv:
        return
    dest = sys.argv[sys.argv.index('--apercu') + 1]
    def grille(accent, doux):
        return ''.join(f'<div class=c>{svg_html(v, accent, doux)}<small>U+{c:04X}</small></div>' for c, v in sorted(chemins.items()))
    html = ('<!doctype html><meta charset=utf-8><style>body{margin:0;font-family:system-ui,sans-serif}.g{display:flex;flex-wrap:wrap;gap:6px;padding:12px}'
            '.c{width:84px;padding:6px;border:1px solid #ddd;border-radius:8px;text-align:center}small{display:block;font-size:10px;color:#888}'
            '.s{background:#1D2026;color:#EEF0F2}</style>'
            f'<div class=g style="color:#1E242B">{grille("#8C6E2F", "rgba(180,146,73,.36)")}</div>'
            f'<div class="g s">{grille("#D2B26A", "rgba(227,200,138,.30)")}</div>')
    open(dest, 'w', encoding='utf-8').write(html)
    print('aperçu :', dest)


def main():
    chemins = construire()
    if '--essai' not in sys.argv:
        ecrire(chemins)
    print(f'{len(chemins)} icônes')
    apercu(chemins)


if __name__ == '__main__':
    main()
