#!/usr/bin/env python3
"""Pictogrammes officiels (0.85.0-alpha.1) → src/16ci-pictos-officiels-donnees.js

Usage : python3 -I tools/pictos-officiels.py <dossier des SVG téléchargés>
Sources (domaine public, Wikimedia Commons, téléchargées hors du dépôt) :
  - pictogrammes de danger du SGH / règlement CLP (CE) n° 1272/2008, annexe V : GHS-pictogram-*.svg (dessins de l'ONU) ;
  - signaux d'obligation de la norme ISO 7010 : ISO_7010_M0xx.svg.
Les fichiers téléchargés sont des données non sûres : seuls des éléments de dessin et des attributs de forme sont repris (aucun script,
lien, style, image ni attribut d'événement) ; tout le reste est écarté. Ne pas modifier le fichier produit à la main.
"""
import json, os, re, sys
import xml.etree.ElementTree as ET

SGH = {  # code CLP → fichier
    'SGH01': 'GHS-pictogram-explos.svg', 'SGH02': 'GHS-pictogram-flamme.svg', 'SGH03': 'GHS-pictogram-rondflam.svg',
    'SGH04': 'GHS-pictogram-bottle.svg', 'SGH05': 'GHS-pictogram-acid.svg', 'SGH06': 'GHS-pictogram-skull.svg',
    'SGH07': 'GHS-pictogram-exclam.svg', 'SGH08': 'GHS-pictogram-silhouette.svg', 'SGH09': 'GHS-pictogram-pollu.svg',
}
ISO = ['M001', 'M004', 'M008', 'M009', 'M010', 'M013', 'M017', 'M026']
ELEMENTS = {'svg', 'g', 'path', 'circle', 'ellipse', 'rect', 'polygon', 'polyline', 'line'}
ATTRS = {'d', 'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-rule', 'clip-rule',
         'transform', 'points', 'cx', 'cy', 'r', 'rx', 'ry', 'x', 'y', 'width', 'height', 'x1', 'y1', 'x2', 'y2', 'opacity', 'fill-opacity'}
STYLE_OK = {'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin', 'stroke-miterlimit', 'fill-rule', 'fill-opacity', 'opacity'}
VALEUR_OK = re.compile(r'^[-#.,%\sA-Za-z0-9()]*$')

def nom(t):
    return t.split('}', 1)[-1]

def attributs(el):
    out = {}
    for k, v in el.attrib.items():
        k = nom(k)
        if k in ATTRS and VALEUR_OK.match(v) and 'url' not in v.lower():
            out[k] = v.strip()
    st = el.attrib.get('style', '')
    for decl in st.split(';'):
        if ':' in decl:
            k, v = [x.strip() for x in decl.split(':', 1)]
            if k in STYLE_OK and VALEUR_OK.match(v) and 'url' not in v.lower() and k not in out:
                out[k] = v
    return out

def rendu(el, racine=False):
    t = nom(el.tag)
    if t not in ELEMENTS:
        return ''
    enfants = ''.join(rendu(c) for c in list(el))
    if t == 'svg':
        return enfants if racine else f'<g>{enfants}</g>'
    a = attributs(el)
    if t == 'g' and not enfants:
        return ''
    txt = ' '.join(f'{k}="{v}"' for k, v in a.items())
    return f'<{t}{(" " + txt) if txt else ""}>{enfants}</{t}>' if t == 'g' else f'<{t}{(" " + txt) if txt else ""}/>'

def lire(chemin):
    arbre = ET.parse(chemin); s = arbre.getroot()
    if nom(s.tag) != 'svg':
        raise SystemExit(f'{chemin} : pas un SVG')
    vb = s.attrib.get('viewBox')
    if not vb:
        w = re.sub(r'[^0-9.]', '', s.attrib.get('width', '')); h = re.sub(r'[^0-9.]', '', s.attrib.get('height', ''))
        if not (w and h):
            raise SystemExit(f'{chemin} : dimensions absentes')
        vb = f'0 0 {w} {h}'
    if not re.match(r'^[-0-9.\s]+$', vb):
        raise SystemExit(f'{chemin} : viewBox invalide')
    racine = attributs(s); corps = rendu(s, True)
    groupe = {k: v for k, v in racine.items() if k in ('fill', 'fill-rule', 'stroke')}
    if groupe:
        corps = '<g ' + ' '.join(f'{k}="{v}"' for k, v in groupe.items()) + f'>{corps}</g>'
    if len(corps) < 40:
        raise SystemExit(f'{chemin} : dessin vide')
    return {'vb': vb.strip(), 'svg': corps}

def main():
    if len(sys.argv) != 2:
        raise SystemExit(__doc__)
    d = sys.argv[1]
    sgh = {k: lire(os.path.join(d, f)) for k, f in SGH.items()}
    iso = {k: lire(os.path.join(d, f'ISO_7010_{k}.svg')) for k in ISO}
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', '16ci-pictos-officiels-donnees.js')
    with open(out, 'w', encoding='utf-8') as f:
        f.write('/* ============ PICTOGRAMMES OFFICIELS (0.85.0-alpha.1) — fichier généré par tools/pictos-officiels.py : NE PAS MODIFIER À LA MAIN ============\n')
        f.write('   Dangers : pictogrammes du SGH, règlement CLP (CE) n° 1272/2008, annexe V (dessins de l’ONU, domaine public).\n')
        f.write('   EPI : signaux d’obligation de la norme ISO 7010 (M001 obligation générale, M004 lunettes, M008 chaussures, M009 gants, M010 vêtements,\n')
        f.write('   M013 écran facial, M017 protection respiratoire, M026 tablier). Dessins publiés en domaine public sur Wikimedia Commons, relevés le 07/12/2026.\n')
        f.write('   Seuls des éléments de dessin sont gardés (aucun script, lien, style ni image). { code: { vb: viewBox, svg: contenu } } */\n')
        f.write('const PICTOS_SGH_OFFICIELS = ' + json.dumps(sgh, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write('const PICTOS_ISO7010 = ' + json.dumps(iso, ensure_ascii=False, separators=(',', ':')) + ';\n')
        f.write("const PICTOS_SOURCES = { sgh: 'Règlement (CE) n° 1272/2008 (CLP), annexe V — pictogrammes du SGH (ONU)', iso: 'ISO 7010 — signaux d’obligation (M)', releve: '2026-12-07' };\n")
    print(out, os.path.getsize(out), 'octets')

main()
