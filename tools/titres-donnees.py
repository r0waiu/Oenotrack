#!/usr/bin/env python3
"""Œnotrack — données de référence des titres de mouvement Gamma 2 (0.130.0-alpha.1).

Lit le tableur « Tables de références GAMREF MVV / DSA » publié par la douane
(https://www.douane.gouv.fr/fiche/echange-de-donnees-informatise-edi-api, rubrique GAMMA2,
« Tables de Référence MVV »), téléchargé HORS du dépôt, et écrit src/16yd-titres-donnees.js :
  - les cépages encore valides (code de la douane, libellé) ;
  - les codes d'appellation encore valides des AOP (codes « 1… ») et des vins sans indication
    géographique (codes « 4… ») ;
  - les codes de base des IGP (codes « 3… » de cinq ou six caractères, 0.186.0-alpha.1) ; les codes d'IGP avec cépage ou
    mention (plus de 50 000 lignes) restent en saisie libre.

Usage : python3 -I tools/titres-donnees.py <tableur.xlsx> [date du relevé AAAA-MM-JJ]
Le fichier produit ne se modifie pas à la main.
"""
import os
import sys

import openpyxl


def lignes(ws):
    for r in ws.iter_rows(values_only=True):
        yield ['' if v is None else str(v).replace('\n', ' ').strip() for v in r]


def propre(s):
    return ' '.join(s.replace('`', "'").replace('\\', '/').replace('${', '$ {').replace('|', '/').split())


def main():
    if len(sys.argv) < 2:
        sys.exit(__doc__)
    releve = sys.argv[2] if len(sys.argv) > 2 else ''
    wb = openpyxl.load_workbook(sys.argv[1], read_only=True, data_only=True)
    feuilles = {ws.title.strip().lower(): ws for ws in wb.worksheets}

    def feuille(debut):
        for k, ws in feuilles.items():
            if k.startswith(debut):
                return ws
        sys.exit('Feuille introuvable : ' + debut)

    cep = []
    for r in lignes(feuille('cépage')):
        if len(r) < 2 or not r[0].isdigit() or not r[1]:
            continue
        if len(r) > 9 and r[9]:  # date de fin de validité : cépage retiré
            continue
        cep.append((r[0], propre(r[1])))
    cep.sort(key=lambda x: x[1])

    app = []
    igp = []
    vus = set()
    for r in lignes(feuille('appellation des produits')):
        if len(r) < 2 or not r[0] or r[0].lower() == 'code' or r[0].startswith('VARCHAR'):
            continue
        if len(r) > 4 and r[4]:  # date de fin de validité
            continue
        code = r[0]
        if code[0] == '3' and len(code) <= 6 and len(code) >= 5 and code[1] in 'BRS' and code[2:5].isdigit() and code not in vus:
            vus.add(code)
            igp.append((code, propre(r[1] or (r[2] if len(r) > 2 else ''))))
            continue
        if code[0] not in ('1', '4') or not (5 <= len(code) <= 8) or code in vus:
            continue
        vus.add(code)
        app.append((code, propre(r[1] or (r[2] if len(r) > 2 else ''))))
    app.sort(key=lambda x: x[0])
    igp.sort(key=lambda x: x[0])

    if len(cep) < 300 or len(app) < 3000 or len(igp) < 500:
        sys.exit('Relevé incomplet : %d cépages, %d appellations, %d IGP.' % (len(cep), len(app), len(igp)))

    sortie = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', '16yd-titres-donnees.js')
    with open(sortie, 'w', encoding='utf-8', newline='\n') as f:
        f.write('/* Œnotrack 0.130.0-alpha.1 — données de référence des titres de mouvement Gamma 2 (cépages, codes d’appellation).\n')
        f.write('   GÉNÉRÉ par tools/titres-donnees.py depuis les tables de référence GAMREF MVV / DSA publiées par la douane\n')
        f.write('   (douane.gouv.fr › Échange de données informatisé › GAMMA2 › Tables de Référence MVV) : NE PAS MODIFIER À LA MAIN.\n')
        f.write('   Cépages : code|libellé (lettre de couleur comprise). Appellations : code|libellé — AOP (« 1… ») et vins sans\n')
        f.write('   indication géographique (« 4… ») encore valides ; IGP (« 3… », 0.186.0-alpha.1) : codes de base\n')
        f.write('   seulement, les codes avec cépage ou mention restent en saisie libre. Valeurs à vérifier dans GAMREF. */\n')
        f.write("const TM_DONNEES_RELEVE = '%s';\n" % releve)
        f.write('const TM_CEPAGES_TXT = `' + '\n'.join('%s|%s' % x for x in cep) + '`;\n')
        f.write('const TM_APPELLATIONS_TXT = `' + '\n'.join('%s|%s' % x for x in app) + '`;\n')
        f.write('const TM_IGP_TXT = `' + '\n'.join('%s|%s' % x for x in igp) + '`;\n')
    print('%d cépages, %d appellations, %d IGP → %s' % (len(cep), len(app), len(igp), os.path.normpath(sortie)))


if __name__ == '__main__':
    main()
