#!/usr/bin/env python3
"""Aires géographiques des appellations françaises → src/16oh-aires-donnees.js (données dans le code, jamais dans la base). 0.57.0-alpha.1
Entrée : relevé hors dépôt (aires.json, 29/11/2026) : pour chaque appellation du référentiel des cahiers des charges, la liste des communes de
son « aire géographique » lue dans le cahier des charges homologué EN VIGUEUR (PDF du Bulletin officiel, celui cité par 16of-cahiers-donnees),
rattachées à leur code INSEE par les fichiers publics des communes du cadastre Etalab (« partie » : commune pour partie). L'aire de proximité
immédiate n'est pas reprise (vinification, pas récolte), ni les communes citées seulement pour la vinification (« recolte »: false). Une appellation dont la liste n'a pas été lue dans le texte n'a pas d'aire.
Usage : python3 tools/aires-communes.py <aires.json>   Ne pas modifier le fichier produit à la main."""
import json, sys, os
src = json.load(open(sys.argv[1], encoding='utf-8'))
communes, sources, lignes, sans = {}, [], [], 0
def s_idx(u):
    if not u: return -1
    if u not in sources: sources.append(u)
    return sources.index(u)
for a in src.get('appellations', []):
    if not a.get('id'): continue
    L = []
    for c in a.get('communes', []) if a.get('lu') else []:
        if c.get('recolte') is False: continue  # commune citée seulement pour la vinification ou l'élaboration : pas un cru
        code = str(c.get('insee') or '').upper()
        if not code: sans += 1; continue
        communes.setdefault(code, c.get('nom') or code)
        L.append(code + ('*' if c.get('partie') else ''))
    deps = [str(d).upper() for d in (a.get('departements') or []) if d] if a.get('lu') else []
    if not L and not deps: continue
    lignes.append([a['id'], ','.join(sorted(set(L))), ','.join(sorted(set(deps))), s_idx(a.get('source')), a.get('version') or '', a.get('codeOfficiel') or ''])
dst = os.path.join(os.path.dirname(__file__), '..', 'src', '16oh-aires-donnees.js')
tete = f"""/* ============ AIRES GÉOGRAPHIQUES DES APPELLATIONS FRANÇAISES — DONNÉES (0.57.0-alpha.1, généré par tools/aires-communes.py) ============
   Relevé du {src.get('date', '')} : communes de l'aire géographique (récolte, vinification, élaboration) lues dans les cahiers des charges homologués en
   vigueur (Bulletin officiel du ministère de l'Agriculture), codes INSEE d'après les communes du cadastre Etalab (millésime {src.get('millesimeCadastre', '')}).
   AIRE_COMMUNES : « INSEE:nom|… » ; AIRE_TXT : [id du référentiel, communes (INSEE, « * » = pour partie), départements entiers (IGP), n° de source,
   version du texte, année du code officiel géographique]. {len(lignes)} appellations, {len(communes)} communes. Ne pas modifier à la main. */
"""
with open(dst, 'w', encoding='utf-8') as f:
    f.write(tete)
    f.write('const AIRE_SOURCES = ' + json.dumps(sources, ensure_ascii=False) + ';\n')
    f.write('const AIRE_COMMUNES = ' + json.dumps('|'.join(f'{k}:{v}' for k, v in sorted(communes.items())), ensure_ascii=False) + ';\n')
    f.write('const AIRE_TXT = ' + json.dumps(lignes, ensure_ascii=False) + ';\n')
print(f'{len(lignes)} appellations, {len(communes)} communes, {sans} commune(s) sans code INSEE écartée(s) → {os.path.relpath(dst)}')
