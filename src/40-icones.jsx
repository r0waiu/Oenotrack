/* ============ ICÔNES D'ŒNOTRACK — RENDU (0.85.0-alpha.1) ============
   Chaque emoji ou symbole redessiné (16cj, 16ck) qui apparaît dans un texte affiché devient, au rendu, un petit SVG en ligne :
     <span class="oei" data-c="🖨"><svg class="oei-svg">…</svg><span class="oei-t">🖨</span></span>
   - trait = couleur du texte (bouton, alerte, lien), accent et accent doux = variables --oei-accent / --oei-doux de la charte
     (tools/chartes.py ; bandeau de l'en-tête, boutons pleins ; papier blanc : couleurs du mode clair de la charte, 0.85.0-alpha.3) ;
   - le caractère d'origine reste dans la page, invisible, sous le dessin : copier-coller, recherche dans la page, lecteurs d'écran et
     traduction (40c lit « texte + icône + texte » comme une seule phrase) restent ceux d'avant ;
   - la découpe se fait dans React.createElement (avant la création des nœuds : React garde la main sur la page, rien n'est réécrit
     derrière lui) ; jamais dans une liste déroulante (<option>), un champ, un titre de fenêtre ni un dessin SVG ;
   - aucune police d'icônes, aucune palette de police (font-palette) : seulement des chemins SVG remplis.
   Ce fichier est placé avant 40-ui pour que tous les éléments, même créés au chargement, passent par la découpe. */
const ICONES_HOTES_EXCLUS = new Set(['option', 'optgroup', 'textarea', 'title', 'style', 'script', 'pre', 'svg', 'g', 'text', 'tspan', 'textPath', 'desc', 'path', 'defs', 'clipPath', 'mask', 'pattern', 'symbol', 'use', 'marker', 'linearGradient', 'radialGradient', 'foreignObject']);
let ICONES_DESSINEES = iconesReglageLire();
const _ceOrigine = React.createElement;
// dessin seul (mémorisé : les mêmes icônes reviennent à chaque rendu)
const IconeSvg = React.memo(function IconeSvg({ cp }) {
  const ch = ICONES_CHEMINS[cp]; if (!ch) return null;
  const [trait, accent, doux] = ch;
  return _ceOrigine('svg', { className: 'oei-svg', viewBox: '0 0 24 24', 'aria-hidden': 'true', focusable: 'false' },
    doux ? _ceOrigine('path', { className: 'oei-d', d: doux }) : null,
    accent ? _ceOrigine('path', { className: 'oei-a', d: accent }) : null,
    trait ? _ceOrigine('path', { className: 'oei-c', d: trait }) : null);
});
// icône dans un texte : dessin + caractère d'origine invisible ; texte = false : dessin seul (décoratif, ex. menu latéral)
// dessin : autre caractère à dessiner que celui écrit (icônes propres des modules)
function Icone({ c, texte = true, className, dessin }) {
  const cp = (dessin || c) ? String(dessin || c).codePointAt(0) : 0;
  if (!cp || !ICONES_DESSINEES || !iconeConnue(cp)) return texte && c ? _ceOrigine(Fragment, null, c) : null;
  return _ceOrigine('span', { className: className ? `oei ${className}` : 'oei', 'data-c': c, 'aria-hidden': texte ? undefined : 'true' },
    _ceOrigine(IconeSvg, { cp }), texte ? _ceOrigine('span', { className: 'oei-t' }, c) : null);
}
// enfant d'un élément : chaîne avec icônes → morceaux ; liste → liste (nouvelle seulement si quelque chose change)
// texte mêlé (icône + mots) : un seul élément en ligne span.oei-l, pour que l'icône et ses mots restent ensemble dans une boîte
// flexible (sinon chacun deviendrait un élément à part : espacement et texte lu changés) ; enveloppe = false : morceaux seuls
function iconesEnfant(x, enveloppe = true) {
  if (typeof x === 'string') {
    const m = iconesMorceaux(x); if (!m) return x;
    const parts = m.map((p) => (typeof p === 'string' ? p : _ceOrigine(Icone, { c: p.c })));
    return enveloppe && m.some((p) => typeof p === 'string' && p.trim()) ? _ceOrigine('span', { className: 'oei-l' }, ...parts) : _ceOrigine(Fragment, null, ...parts);
  }
  if (Array.isArray(x)) { const y = iconesGrouper(x); return y || x; }
  return x;
}
const iconesPrimitif = (x) => typeof x === 'string' || typeof x === 'number';
// enfants voisins : textes qui se suivent (« 👤 » puis un nom, « 📷 » puis un libellé passés par un composant) réunis dans une
// enveloppe quand l'un porte une icône ; listes traitées de même ; rend null si rien ne change
function iconesGrouper(enf) {
  let change = false;
  for (const x of enf) if (typeof x === 'string' ? iconesDans(x) : Array.isArray(x)) { change = true; break; }
  if (!change) return null;
  const out = []; let grp = []; let modif = false;
  const vider = () => {
    if (grp.length > 1 && grp.some((x) => typeof x === 'string' && iconesDans(x))) { out.push(_ceOrigine('span', { className: 'oei-l' }, ...grp.map((x) => iconesEnfant(x, false)))); modif = true; }
    else grp.forEach((x) => { const y = iconesEnfant(x); if (y !== x) modif = true; out.push(y); });
    grp = [];
  };
  for (const x of enf) {
    if (iconesPrimitif(x)) grp.push(x);
    else { vider(); const y = Array.isArray(x) ? iconesEnfant(x) : x; if (y !== x) modif = true; out.push(y); }
  }
  vider();
  return modif ? out : null;
}
function iconesCreerElement(type, props) {
  const n = arguments.length;
  if (ICONES_DESSINEES && n > 2 && typeof type === 'string' && !ICONES_HOTES_EXCLUS.has(type) && !(props && props.contentEditable)) {
    let utile = false; // premier tri sans rien allouer : la plupart des éléments n'ont ni texte à icône ni liste
    for (let i = 2; i < n; i += 1) { const x = arguments[i]; if (typeof x === 'string' ? iconesDans(x) : Array.isArray(x)) { utile = true; break; } }
    const out = utile ? iconesGrouper(Array.prototype.slice.call(arguments, 2)) : null;
    if (out) return _ceOrigine.call(React, type, props, ...out);
  }
  return _ceOrigine.apply(React, arguments);
}
React.createElement = iconesCreerElement;
// réglage de l'appareil (Paramètres › Affichage & application) : la page est rechargée pour tout redessiner d'un coup
function iconesBasculer(dessinees) { iconesReglageEcrire(dessinees); ICONES_DESSINEES = !!dessinees; try { location.reload(); } catch (e) { /* ignoré */ } }
// feuille de style des icônes pour un fichier HTML exporté (fiches, rapports) : bloc ICONES-DEBUT … ICONES-FIN de head.html
function iconesCssExport() {
  const css = Array.from(document.querySelectorAll('style')).map((x) => x.textContent).join('\n');
  const i = css.indexOf('/*ICONES-DEBUT'); const j = css.indexOf('/*ICONES-FIN*/', i);
  if (!(i >= 0 && j > i)) return '';
  // 0.85.0-alpha.3 : couleurs « papier » de la charte en cours écrites dans le fichier (il n'emporte pas les chartes)
  const cs = getComputedStyle(document.documentElement); const v = (n) => cs.getPropertyValue(n).trim();
  const pa = v('--oei-papier-accent'); const pd = v('--oei-papier-doux');
  const ok = (x) => /^(#[0-9A-Fa-f]{3,8}|rgba?\([\d\s.,]+\))$/.test(x);
  return (ok(pa) && ok(pd) ? `:root{--oei-papier-accent:${pa};--oei-papier-doux:${pd}}\n` : '') + css.slice(i, j);
}
// icônes propres des modules (zone privée Unicode, dessinées seulement par Œnotrack) : cuve, pressoir champenois, voûte et bouteilles
// sur lattes, bouteille sous le bec de tireuse, goulot qui saute ; le caractère invisible reste l'emoji d'avant (🛢, 🍇…)
const ICONES_MODULES = { cuverie: '\uE001', pressoir: '\uE002', cave: '\uE003', mise: '\uE004', degorgement: '\uE005' };
const moduleEmoji = (id) => (((typeof MODULE_DEFS !== 'undefined' && MODULE_DEFS[id]) || {}).icone || '');
// icône d'un module dans un texte : élément (dessin propre au module) ou emoji (icônes coupées, module sans dessin propre)
function moduleIcone(id) {
  const e = moduleEmoji(id); const d = ICONES_MODULES[id];
  return ICONES_DESSINEES && d ? _ceOrigine(Icone, { c: e || d, dessin: d }) : e;
}
