#!/usr/bin/env python3
"""Police d'icônes d'Œnotrack (0.85.0-alpha.1) — icônes bicolores dessinées pour Œnotrack, droits réservés.

Chaque fichier branding/icones-interface/svg/u<code>-<nom>.svg (grille de 24, trait de 1,75 arrondi) dessine le symbole qu'il remplace
partout dans l'application (emoji, flèches, coches…) :
  - parties en `currentColor` → couche « couleur du texte » (palette 0xFFFF du COLR : suit la couleur du texte, du bouton, de l'alerte) ;
  - parties en #ff00ff → couche « accent » (entrée 0 de la palette CPAL : petits éléments porteurs de sens, le vin, la flamme…) ;
  - parties en #00ffff → couche « accent doux » (entrée 1 : grandes surfaces, accent atténué) ;
  les entrées 0 et 1 sont remplacées selon la charte et le mode par `font-palette` (tools/chartes.py).
Les traits sont convertis en contours (picosvg), réunis par couleur (skia-pathops), puis rangés dans une police COLRv0 (glyf + COLR + CPAL)
compressée en WOFF2. Sortie : le bloc « ICONES-DEBUT / ICONES-FIN » de src/head.html (@font-face en data: avec unicode-range) et
branding/icones-interface/oenotrack-icones.woff2 ; planche d'aperçu (HTML) en option.

Usage : <python avec fonttools, brotli, picosvg, skia-pathops> tools/icones-interface.py [--apercu chemin.html]
Ne pas modifier le bloc généré à la main : changer un SVG puis relancer.
"""
import base64, glob, io, json, os, re, sys

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.pens.cu2quPen import Cu2QuPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.ttLib import newTable
from fontTools.ttLib.tables import otTables
from picosvg.svg import SVG
from picosvg.svg_pathops import skia_path
import pathops

RACINE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DOSSIER = os.path.join(RACINE, 'branding', 'icones-interface')
SVGS = os.environ.get('OENOTRACK_ICONES_SVG') or os.path.join(DOSSIER, 'svg')
HEAD = os.path.join(RACINE, 'src', 'head.html')
FAMILLE = 'OeIcones'
UPM = 1000
TAILLE = 1080         # 24 unités du dessin → 1 080 unités de police (1,08 em, comme un emoji)
BAS = -205            # bas du dessin sous la ligne de base (centre vers 0,33 em, milieu des minuscules et des capitales)
CHASSE = 1200         # chasse de chaque icône (1,2 em)
ACCENT = '#ff00ff'    # couleur repère de la couche accent dans les SVG
DOUX = '#00ffff'      # couleur repère de la couche accent doux
ACCENT_DEFAUT = (0x8C, 0x6E, 0x2F, 0xFF)  # or de la charte de base (clair), remplacé par font-palette
DOUX_DEFAUT = (0xB4, 0x92, 0x49, 0x5C)    # or champagne à 36 %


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
    """SVG → { 'trait': pathops.Path, 'accent': pathops.Path } en coordonnées du dessin (24 × 24, y vers le bas)."""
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


def glyphe(chemin):
    pen = TTGlyphPen(None)
    s = TAILLE / 24.0
    marge = (CHASSE - TAILLE) / 2.0
    # y du dessin vers le bas → y de police vers le haut
    tp = TransformPen(Cu2QuPen(pen, 1.0, reverse_direction=True), (s, 0, 0, -s, marge, BAS + TAILLE))
    chemin.draw(tp)
    return pen.glyph()


def code_de(nom):
    m = re.match(r'u([0-9A-Fa-f]{4,6})', os.path.basename(nom))
    if not m:
        raise ValueError(f'nom de fichier sans code : {nom}')
    return int(m.group(1), 16)


def construire():
    fichiers = sorted(glob.glob(os.path.join(SVGS, 'u*.svg')))
    if not fichiers:
        sys.exit('aucun SVG dans ' + SVGS)
    ordre = ['.notdef', 'vs16']
    glyphes = {'.notdef': TTGlyphPen(None).glyph(), 'vs16': TTGlyphPen(None).glyph()}
    metriques = {'.notdef': (CHASSE, 0), 'vs16': (0, 0)}
    cmap = {0xFE0F: 'vs16'}
    couches = {}
    chemins = {}
    vus = {}
    for f in fichiers:
        code = code_de(f)
        if code in vus:
            sys.exit(f'deux dessins pour U+{code:04X} : {vus[code]} et {f}')
        vus[code] = f
        nom = f'u{code:04X}'
        try:
            parts = lire(f)
        except Exception as e:
            sys.exit(f'{os.path.basename(f)} : {e}')
        if not parts:
            sys.exit(f'dessin vide : {f}')
        ordre.append(nom)
        glyphes[nom] = TTGlyphPen(None).glyph()
        metriques[nom] = (CHASSE, 0)
        cmap[code] = nom
        lst = []
        for cle, pal in (('doux', 1), ('accent', 0), ('trait', 0xFFFF)):
            if cle in parts:
                gn = f'{nom}.{cle}'
                ordre.append(gn)
                glyphes[gn] = glyphe(parts[cle])
                metriques[gn] = (CHASSE, 0)
                lst.append((gn, pal))
        couches[nom] = lst
        chemins[code] = [chemin_d(parts[k]) if k in parts else '' for k in ('trait', 'accent', 'doux')]
    fb = FontBuilder(UPM, isTTF=True)
    fb.setupGlyphOrder(ordre)
    fb.setupCharacterMap(cmap)
    fb.setupGlyf(glyphes)
    # approche gauche = xMin de chaque glyphe (sinon certains moteurs décalent les couches les unes par rapport aux autres)
    glyf = fb.font['glyf']
    fb.setupHorizontalMetrics({g: (w, getattr(glyf[g], 'xMin', 0) if glyf[g].numberOfContours else 0) for g, (w, _) in metriques.items()})
    fb.setupHorizontalHeader(ascent=900, descent=-215)
    fb.setupNameTable({'familyName': FAMILLE, 'styleName': 'Regular',
                       'copyright': 'Œnotrack — icônes dessinées pour Œnotrack, tous droits réservés'})
    fb.setupOS2(sTypoAscender=900, sTypoDescender=-215, usWinAscent=900, usWinDescent=215)
    fb.setupPost()
    fb.setupCOLR(couches)
    fb.setupCPAL([[tuple(v / 255 for v in ACCENT_DEFAUT), tuple(v / 255 for v in DOUX_DEFAUT)]])
    tampon = io.BytesIO()
    fb.font.flavor = 'woff2'
    fb.font.save(tampon)
    return tampon.getvalue(), sorted(cmap), chemins


def chemin_d(chemin):
    """Contour (pathops) → chemin SVG compact dans la grille de 24 (y vers le bas), pour le PDF (pdf-lib drawSvgPath)."""
    n = lambda v: '0' if abs(v) < .05 else (f'{v:.1f}').rstrip('0').rstrip('.')
    pen = SVGPathPen(None, ntos=n)
    chemin.draw(pen)
    return pen.getCommands()


def plages(codes):
    codes = sorted(set(codes))
    out, debut, prec = [], None, None
    for c in codes:
        if debut is None:
            debut = prec = c
        elif c == prec + 1:
            prec = c
        else:
            out.append((debut, prec)); debut = prec = c
    if debut is not None:
        out.append((debut, prec))
    return ','.join(f'U+{a:X}' if a == b else f'U+{a:X}-{b:X}' for a, b in out)


def main():
    woff2, codes, chemins = construire()
    essai = '--essai' in sys.argv  # dessins d'essai : seulement la planche d'aperçu, rien d'écrit dans le dépôt
    b64 = base64.b64encode(woff2).decode('ascii')
    if not essai:
        ecrire(woff2, b64, codes)
        ecrire_js(chemins)
    print(f'{len(codes) - 1} icônes, police {len(woff2)} octets ({len(b64)} en base64)')
    apercu(b64, codes)


def ecrire(woff2, b64, codes):
    os.makedirs(DOSSIER, exist_ok=True)
    with open(os.path.join(DOSSIER, 'oenotrack-icones.woff2'), 'wb') as f:
        f.write(woff2)
    bloc = ('/*ICONES-DEBUT — généré par tools/icones-interface.py (ne pas modifier à la main) */\n'
            f"@font-face{{font-family:'{FAMILLE}';src:url(data:font/woff2;base64,{b64}) format('woff2');"
            f'font-display:block;unicode-range:{plages(codes)}}}\n'
            '/*ICONES-FIN*/')
    head = open(HEAD, encoding='utf-8').read()
    if '/*ICONES-DEBUT' in head:
        head = re.sub(r'/\*ICONES-DEBUT.*?/\*ICONES-FIN\*/', lambda m: bloc, head, flags=re.S)
    else:
        sys.exit('bloc /*ICONES-DEBUT … ICONES-FIN*/ absent de src/head.html')
    open(HEAD, 'w', encoding='utf-8').write(head)
    with open(os.path.join(DOSSIER, 'icones.json'), 'w', encoding='utf-8') as f:
        json.dump({'famille': FAMILLE, 'codes': [f'U+{c:04X}' for c in codes if c != 0xFE0F],
                   'fichiers': sorted(os.path.basename(x) for x in glob.glob(os.path.join(SVGS, 'u*.svg')))}, f, ensure_ascii=False, indent=1)


def ecrire_js(chemins):
    lignes = [f"  0x{c:04X}: [{', '.join(json.dumps(x) for x in v)}]," for c, v in sorted(chemins.items())]
    js = ('/* ============ ICÔNES D\u2019ŒNOTRACK — CONTOURS (0.85.0-alpha.1) ============\n'
          '   Généré par tools/icones-interface.py depuis branding/icones-interface/svg : ne pas modifier à la main.\n'
          '   Pour chaque symbole redessiné : [trait (couleur du texte), accent, accent doux] en chemins SVG remplis, grille de 24, y vers le bas.\n'
          '   Sert au PDF (49-pdf : icônes dessinées en vecteurs) ; à l\u2019écran, la police OeIcones de head.html fait le même dessin. */\n'
          'const ICONES_CHEMINS = {\n' + '\n'.join(lignes) + '\n};\n'
          '// métriques de la police (en em) : hauteur du dessin, bas sous la ligne de base, chasse\n'
          f'const ICONES_METRIQUES = {{ taille: {TAILLE / UPM}, bas: {-BAS / UPM}, chasse: {CHASSE / UPM} }};\n'
          'const iconeChemins = (cp) => ICONES_CHEMINS[cp] || null;\n')
    open(os.path.join(RACINE, 'src', '16cj-icones-donnees.js'), 'w', encoding='utf-8').write(js)


def apercu(b64, codes):
    if '--apercu' in sys.argv:
        dest = sys.argv[sys.argv.index('--apercu') + 1]
        cases = ''.join(f'<div class=c><span class=i>&#x{c:X};</span><small>U+{c:04X}<br>{os.path.basename(vus_f)[:-4]}</small></div>'
                        for c, vus_f in sorted((code_de(x), x) for x in glob.glob(os.path.join(SVGS, 'u*.svg'))))
        html = ('<!doctype html><meta charset=utf-8><style>'
                f"@font-face{{font-family:'{FAMILLE}';src:url(data:font/woff2;base64,{b64}) format('woff2');unicode-range:{plages(codes)}}}"
                "@font-palette-values --or{font-family:OeIcones;override-colors:0 #8C6E2F,1 rgba(180,146,73,.36)}"
                "@font-palette-values --sombre{font-family:OeIcones;override-colors:0 #D2B26A,1 rgba(227,200,138,.30)}"
                "@font-palette-values --vert{font-family:OeIcones;override-colors:0 #B98F45,1 rgba(217,164,65,.34)}"
                "body{font-family:OeIcones,Inter,system-ui,sans-serif;margin:0}.g{display:flex;flex-wrap:wrap;gap:6px;padding:12px}"
                ".c{width:120px;padding:8px;border:1px solid #ddd;border-radius:8px;text-align:center}.i{font-size:40px;display:block}"
                "small{font-size:10px;color:#666}.s{background:#1D2026;color:#EEF0F2;font-palette:--sombre}.v{color:#2D4A3E;font-palette:--vert}"
                ".t{font-size:15px;padding:12px}</style>"
                f'<div class=g style="font-palette:--or;color:#1E242B">{cases}</div><div class="g s">{cases}</div>'
                '<div class=t style="font-palette:--or">🖨 Imprimer · ✓ Valider · 🍇 Vignoble → Parcelles · ⚙ Réglages · 🤖 Assistant IA · ⬇ Exporter (CSV)</div>')
        open(dest, 'w', encoding='utf-8').write(html)
        print('aperçu :', dest)


if __name__ == '__main__':
    main()
