/* ============ ICÔNES D'ŒNOTRACK — DÉCOUPE DES TEXTES (0.85.0-alpha.1) ============
   Les emoji et symboles écrits dans les textes de l'interface (« 🖨 Imprimer », « ✓ Valider », « Pressurage → cuvée ») sont dessinés
   par les icônes d'Œnotrack (16cj-icones-donnees.js, une par caractère) : à l'affichage, chaque texte est coupé en morceaux (texte,
   icône, texte…) et chaque icône devient un petit SVG en ligne (42c-icones.jsx). Les textes, les tables de traduction et les données ne
   changent pas : le caractère d'origine reste dans la page, invisible, derrière son dessin (copier-coller, recherche, lecteurs d'écran).
   Aucune police d'icônes (l'essai d'une police COLR à palettes est soupçonné de plantages de Chrome sous Windows).
   Réglage de l'appareil (localStorage `oenotrack-icones`) : absent = icônes dessinées ; `systeme` = emoji du système, comme avant. */
const ICONES_CLE = 'oenotrack-icones';
const ICONES_VS16 = '\uFE0F'; // sélecteur de variante emoji, gardé avec son icône
// premier tri rapide : un texte sans aucun caractère de ces plages n'a pas d'icône (presque tous les textes)
const ICONES_PREFILTRE = /[\u2100-\u2BFF\u3030\uE000-\uE0FF\uFF0B\uD83C-\uD83E]/;
let _iconesRe = null; let _iconesCodes = null;
function iconesCodes() {
  if (!_iconesCodes) _iconesCodes = new Set(typeof ICONES_CHEMINS !== 'undefined' ? Object.keys(ICONES_CHEMINS).map(Number) : []);
  return _iconesCodes;
}
function iconesRe() {
  if (_iconesRe) return _iconesRe;
  const ech = (cp) => `\\u{${cp.toString(16)}}`;
  const cps = [...iconesCodes()].sort((a, b) => a - b);
  _iconesRe = cps.length ? new RegExp(`(?:${cps.map(ech).join('|')})\\uFE0F?`, 'gu') : /(?!)/gu;
  return _iconesRe;
}
const iconeConnue = (cp) => iconesCodes().has(cp);
// le texte contient-il au moins une icône dessinée ?
function iconesDans(s) {
  if (typeof s !== 'string' || !s || !ICONES_PREFILTRE.test(s)) return false;
  const re = iconesRe(); re.lastIndex = 0; return re.test(s);
}
// texte → null (aucune icône) ou morceaux : chaînes et { c (caractère tel qu'écrit, sélecteur compris), cp (code) }
function iconesMorceaux(s) {
  if (!iconesDans(s)) return null;
  const re = iconesRe(); re.lastIndex = 0; const out = []; let deb = 0; let m;
  while ((m = re.exec(s))) {
    if (m.index > deb) out.push(s.slice(deb, m.index));
    out.push({ c: m[0], cp: m[0].codePointAt(0) });
    deb = m.index + m[0].length;
  }
  if (deb < s.length) out.push(s.slice(deb));
  return out;
}
// codes des icônes d'un texte, dans l'ordre (tests, contrôles)
const iconesCodesDe = (s) => (iconesMorceaux(s) || []).filter((x) => typeof x !== 'string').map((x) => x.cp);
// texte sans ses icônes (ni les espaces qui les suivaient) : libellés lus seuls
const iconesSans = (s) => (iconesDans(s) ? s.replace(iconesRe(), '').replace(/\s{2,}/g, ' ').trim() : s);
// réglage de l'appareil : true = icônes dessinées (par défaut), false = emoji du système
function iconesReglageLire() {
  try { return typeof localStorage === 'undefined' || localStorage.getItem(ICONES_CLE) !== 'systeme'; } catch (e) { return true; }
}
function iconesReglageEcrire(dessinees) {
  try { if (dessinees) localStorage.removeItem(ICONES_CLE); else localStorage.setItem(ICONES_CLE, 'systeme'); } catch (e) { /* ignoré */ }
}
/* Traduction d'une phrase coupée par des icônes (40c) : la phrase entière (texte + caractères des icônes) est traduite d'un bloc, puis
   remise en morceaux aux mêmes icônes, dans le même ordre. segments = nombre de nœuds texte entre deux icônes (de la première à la
   dernière place) ; icones = caractères des icônes. Rend les morceaux (un par segment) ou null si la traduction ne se laisse pas
   recouper (icônes déplacées ou absentes, texte à une place sans nœud) : le traducteur traduit alors chaque morceau seul. */
function iconesRedecouper(tr, icones, segments) {
  if (!Array.isArray(icones) || !Array.isArray(segments) || segments.length !== icones.length + 1) return null;
  const morceaux = []; let pos = 0;
  for (const c of icones) {
    const i = tr.indexOf(c, pos); if (i < 0) return null;
    morceaux.push(tr.slice(pos, i)); pos = i + c.length;
  }
  morceaux.push(tr.slice(pos));
  for (let k = 0; k < morceaux.length; k += 1) if (!segments[k] && morceaux[k].trim()) return null;
  return morceaux;
}
// SVG d'une icône en texte (HTML hors de React) : mêmes classes et couleurs que le composant
function iconeSvgTexte(cp) {
  const ch = typeof ICONES_CHEMINS !== 'undefined' ? ICONES_CHEMINS[cp] : null; if (!ch) return '';
  const [trait, accent, doux] = ch;
  return `<svg class="oei-svg" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${doux ? `<path class="oei-d" d="${doux}"/>` : ''}${accent ? `<path class="oei-a" d="${accent}"/>` : ''}${trait ? `<path class="oei-c" d="${trait}"/>` : ''}</svg>`;
}
