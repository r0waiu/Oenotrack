/* ============ IMPRESSION ET PDF ============
   « 🖨 Imprimer » ouvre la boîte d'impression de l'appareil (imprimerZone, 0.28.0-alpha.1) ; « ⬇ PDF » fabrique en parallèle un PDF
   vectoriel (fonds, bordures, mots placés exactement comme à l'écran ; images et dessins SVG intégrés) à enregistrer. Dans claude.ai, la
   page tourne dans un cadre où window.print() n'atteint pas l'imprimante : le PDF prend alors le relais. pdf-lib chargé à la demande. */
// page ouverte seule (pas dans un cadre) : l'impression directe y fonctionne à coup sûr
// 0.38.0-alpha.1 : bibliothèques vérifiées (16r-bibliotheques.js : version figée, attribut integrity ; copiées dans vendor/ sur le site)
function loadPdfLib() {
  if (window.PDFLib) return Promise.resolve(window.PDFLib);
  return bibScript('pdflib').then(() => { if (!window.PDFLib) throw new Error('module PDF incomplet'); return window.PDFLib; }, (e) => { throw new Error(e && e.bibliotheque && /refusée/.test(e.message) ? e.message : 'module PDF injoignable (connexion internet ?)'); });
}
// tableur Excel (SheetJS) : chargé seulement au premier import ou export Excel (0.29.0-alpha.1 : page plus légère à l'ouverture)
function loadXlsx() {
  if (window.XLSX && window.XLSX.utils) return Promise.resolve(window.XLSX);
  return bibScript('xlsx').then(() => { if (!(window.XLSX && window.XLSX.utils)) { _bibScripts.xlsx = null; throw new Error('module Excel incomplet'); } return window.XLSX; }, (e) => { throw new Error(e && e.bibliotheque && /refusée/.test(e.message) ? e.message : 'module Excel injoignable (connexion internet ?)'); });
}

/* 0.199.0-alpha.1 (audit n° 2, S-13) — lecture d'un classeur dans un programme à part (worker) : la bibliothèque des tableurs a un défaut connu
   qui peut figer la page sur un fichier piégé. Au-delà du délai, le programme est arrêté et le fichier refusé ; ce qu'il modifierait reste chez
   lui. Sans worker possible (navigateur ancien, bibliothèque non relue) : lecture surveillée dans la page, comme avant.
   type : 'array' (octets) ou 'string' (texte d'un CSV) → { SheetNames, Sheets } */
const XLSX_DELAI_MS = 45000; let _xlsxWorkerSrc = null;
async function xlsxWorkerUrl() {
  if (!_xlsxWorkerSrc) {
    const b = BIB_TABLE.xlsx; const r = await fetch(bibUrl('xlsx'), { mode: 'cors', credentials: 'omit', ...(b.sri ? { integrity: b.sri } : {}) }); if (!r.ok) throw new Error('bibliothèque non relue');
    _xlsxWorkerSrc = `${await r.text()}\n;self.onmessage=function(e){try{var w=XLSX.read(e.data.d,{type:e.data.t});self.postMessage({ok:1,w:{SheetNames:w.SheetNames,Sheets:w.Sheets}})}catch(x){self.postMessage({ok:0,m:String(x&&x.message||x)})}};`;
  }
  return URL.createObjectURL(new Blob([_xlsxWorkerSrc], { type: 'text/javascript' }));
}
async function xlsxClasseur(donnees, type) {
  await loadXlsx(); let w = null; let url = '';
  try { url = await xlsxWorkerUrl(); w = new Worker(url); } catch (e) { if (url) URL.revokeObjectURL(url); return gardeSurveiller(() => window.XLSX.read(donnees, { type })); }
  try {
    const r = await new Promise((oui, non) => {
      const h = setTimeout(() => non(Object.assign(new Error('fichier trop long à lire : lecture arrêtée, fichier refusé'), { garde: true })), window.__xlsxDelaiMs || XLSX_DELAI_MS);
      w.onmessage = (e) => { clearTimeout(h); oui(e.data); }; w.onerror = () => { clearTimeout(h); oui(null); }; w.postMessage({ d: donnees, t: type });
    });
    if (!r) return gardeSurveiller(() => window.XLSX.read(donnees, { type }));
    if (!r.ok) throw new Error(r.m || 'classeur illisible'); return r.w;
  } finally { w.terminate(); URL.revokeObjectURL(url); }
}

// 0.85.0-alpha.1 — icône d'Œnotrack dessinée en vecteurs : trait = couleur du texte, accent et accent doux = couleurs lues dans la page
// (couleurs « papier » de la charte, 0.85.0-alpha.3) ; grille de 24 ramenée à la boîte mesurée de l'icône
const PDF_ICONE_ACCENT = { r: 0x8C / 255, g: 0x6E / 255, b: 0x2F / 255 };
const PDF_ICONE_DOUX = { r: 0xB4 / 255, g: 0x92 / 255, b: 0x49 / 255 };
function pdfIcone(page, ic, X, Y, s, C) {
  const ch = ICONES_CHEMINS[ic.cp]; if (!ch) return;
  const k = (ic.box.w * s) / 24; const x = X(ic.box.x); const y = Y(ic.box.y);
  const [trait, accent, doux] = ch;
  if (doux) page.drawSvgPath(doux, { x, y, scale: k, color: C(ic.doux || PDF_ICONE_DOUX), opacity: ic.doux ? 1 : 0.36, borderWidth: 0 }); // pdfColor a déjà posé la transparence sur le blanc
  if (accent) page.drawSvgPath(accent, { x, y, scale: k, color: C(ic.acc || PDF_ICONE_ACCENT), borderWidth: 0 });
  if (trait) page.drawSvgPath(trait, { x, y, scale: k, color: C(ic.col || { r: 0, g: 0, b: 0 }), borderWidth: 0 });
}
// Polices standard du PDF (WinAnsi) : on remplace les caractères qu'elles ne savent pas écrire
const PDF_WINANSI_X = '€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ';
const PDF_SUBST = { ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', ' ': ' ', '​': '', '→': '->', '⇢': '->', '←': '<-', '≤': '<=', '≥': '>=', '−': '-', '‑': '-', '✓': 'v', '✔': 'v', '✕': 'x', '₂': '2', '⚠': '!', '★': '*', '◌': 'o', '●': '*', '🔒': '', '🖨': '', '📎': '' };
// 0.198.0-alpha.1 (audit I-03) : aucun caractère ne disparaît sans le dire — indices et exposants en chiffres, lettre accentuée ramenée à sa
// lettre de base (« Dvořák » → « Dvorák »), à défaut « ? » ; seuls les emoji et les signes invisibles sont omis
const PDF_LETTRES = { 'Ł': 'L', 'ł': 'l', 'Đ': 'D', 'đ': 'd', 'Ħ': 'H', 'ħ': 'h', 'ı': 'i', 'ſ': 's', '≈': 'env.', '≠': 'différent de', '\u21D2': '->', '\u21D0': '<-', '\u2194': '<->', '\u21C4': '<->', '▸': '>', '▾': 'v', '▪': '-', '◦': '-', '\u2282': 'dans', '″': '"', '′': "'", '⅓': '1/3', '⅔': '2/3', '\u2460': '1', '\u25A1': '[ ]', '\u2611': '[x]', '\u2612': '[x]', '\u2717': 'x', '\u2718': 'x', '＋': '+', '−': '-', '―': '-', '‐': '-', '⁄': '/' };
function pdfLettre(ch, c) {
  if (PDF_LETTRES[ch] != null) return PDF_LETTRES[ch];
  if ((c >= 0x2080 && c <= 0x2089) || (c >= 0x2070 && c <= 0x2079)) return String(c & 0xF);
  if (c < 0x20 || (c >= 0x300 && c <= 0x36F) || (c >= 0x200B && c <= 0x200F) || (c >= 0x2028 && c <= 0x202E) || c === 0x2060 || (c >= 0xFE00 && c <= 0xFE0F) || c === 0xFEFF) return '';
  if (c >= 0x1F000 || (c >= 0x2190 && c <= 0x2BFF) || (c >= 0xE000 && c <= 0xF8FF)) return '';
  let b = ''; for (const x of ch.normalize('NFKD')) { const k = x.codePointAt(0); if ((k >= 0x20 && k <= 0x7E) || (k >= 0xA0 && k <= 0xFF) || PDF_WINANSI_X.includes(x)) b += x; }
  return b || '?';
}
function pdfSafe(s) {
  let o = '';
  for (const ch of String(s == null ? '' : s)) {
    const c = ch.codePointAt(0);
    if ((c >= 0x20 && c <= 0x7E) || (c >= 0xA0 && c <= 0xFF) || PDF_WINANSI_X.includes(ch)) o += ch;
    else if (PDF_SUBST[ch] != null) o += PDF_SUBST[ch];
    else if (c === 9 || c === 10 || c === 13) o += ' ';
    else o += pdfLettre(ch, c);
  }
  return o;
}
// 0.198.0-alpha.1 (audit I-10) : couleur calculée (color-mix, oklch, color(srgb …)) lue par un canevas — avant, elle valait « transparent »
// et le texte des pastilles disparaissait du PDF
const PDF_COULEURS = new Map(); let pdfToile = null;
function pdfCouleurLue(str) {
  if (PDF_COULEURS.has(str)) return PDF_COULEURS.get(str); let r = null;
  try {
    if (!pdfToile) { const c = document.createElement('canvas'); c.width = 1; c.height = 1; pdfToile = c.getContext('2d', { willReadFrequently: true }); }
    pdfToile.clearRect(0, 0, 1, 1); pdfToile.fillStyle = '#010203'; pdfToile.fillStyle = str;
    if (pdfToile.fillStyle !== '#010203') { pdfToile.fillRect(0, 0, 1, 1); const d = pdfToile.getImageData(0, 0, 1, 1).data; r = [d[0], d[1], d[2], d[3] / 255]; }
  } catch (e) { r = null; }
  if (PDF_COULEURS.size > 500) PDF_COULEURS.clear(); PDF_COULEURS.set(str, r); return r;
}
function pdfColor(str) { // couleur CSS → couleur posée sur papier blanc, ou null si transparente
  const m = /^\s*rgba?\(([^)]+)\)/.exec(str || ''); if (!m && !/\(/.test(str || '')) return null;
  const p = m ? m[1].split(/[\s,/]+/).filter(Boolean).map(parseFloat) : pdfCouleurLue(str); if (!p) return { r: 0, g: 0, b: 0 }; const a = p.length > 3 ? p[3] : 1;
  if (!(a > 0.03)) return null;
  const k = (v) => clamp((v / 255) * a + (1 - a), 0, 1);
  return { r: k(p[0]), g: k(p[1]), b: k(p[2]) };
}
// Couleurs « papier » pour les variables CSS des dessins (indépendantes du thème sombre éventuel)
const PRINT_VARS = { '--ink': '#222222', '--ink2': '#555555', '--surface': '#FFFFFF', '--surface2': '#F1F1F1', '--line': '#BBBBBB', '--bg': '#FFFFFF', '--bad': '#C62828', '--accent': '#2D4A3E' };
function resolveCssVars(txt) {
  const cs = getComputedStyle(document.documentElement);
  return txt.replace(/var\((--[\w-]+)\s*(?:,\s*([^()]*(?:\([^()]*\))?[^()]*))?\)/g, (m0, name, fb) => PRINT_VARS[name] || cs.getPropertyValue(name).trim() || (fb || '').trim() || '#000000');
}
// Dessin SVG → image PNG (pas de foreignObject : le canevas reste exportable)
const SVG_STYLES_PDF = ['fill', 'fill-opacity', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linejoin', 'stroke-linecap', 'stroke-opacity', 'opacity', 'font-size', 'font-family', 'font-weight', 'text-anchor', 'dominant-baseline'];
async function svgToPng(svgEl, scale = 2) {
  const r = svgEl.getBoundingClientRect(); if (r.width < 1 || r.height < 1) return null;
  const clone = svgEl.cloneNode(true);
  // 0.126.0-alpha.1 : les styles calculés (feuilles de style, variables d'un conteneur comme .dg-viz) sont recopiés sur chaque élément — le
  // dessin, devenu une image à part, n'a plus accès aux feuilles de style de la page (sinon : traits absents, textes noirs en 16 px)
  try { const O = [svgEl, ...svgEl.querySelectorAll('*')]; const K = [clone, ...clone.querySelectorAll('*')];
    O.forEach((el, i) => { const k = K[i]; if (!k || el.tagName.toLowerCase() === 'title') return; const cs = getComputedStyle(el); k.setAttribute('style', `${SVG_STYLES_PDF.map((p) => `${p}:${cs.getPropertyValue(p)}`).join(';')}`); }); } /* calculés : le style en ligne y est déjà compris */ catch (e) { /* styles d'origine seulement */ }
  clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg'); clone.setAttribute('width', String(r.width)); clone.setAttribute('height', String(r.height));
  const txt = resolveCssVars(new XMLSerializer().serializeToString(clone));
  const img = new Image();
  await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('dessin illisible')); img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(txt)}`; });
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(r.width * scale)); c.height = Math.max(1, Math.ceil(r.height * scale));
  const g = c.getContext('2d'); g.scale(scale, scale); g.drawImage(img, 0, 0, r.width, r.height);
  return c.toDataURL('image/png');
}

// 0.183.0-alpha.1 : image en niveaux de gris (impression en noir et blanc : le filtre de la page n'atteint pas le PDF) ; illisible → telle quelle
async function pdfImageGrise(src) {
  try {
    const img = new Image(); await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = src; });
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const D = g.getImageData(0, 0, c.width, c.height); const p = D.data;
    for (let i = 0; i < p.length; i += 4) { const v = Math.round(0.2126 * p[i] + 0.7152 * p[i + 1] + 0.0722 * p[i + 2]); p[i] = v; p[i + 1] = v; p[i + 2] = v; }
    g.putImageData(D, 0, 0); return c.toDataURL('image/png');
  } catch (e) { return src; }
}
// en-tête et pied répétés sur chaque feuille du PDF, avec le n° de page (textes : impEnteteTextes)
function pdfEntetes(doc, L, F, T) {
  const P = doc.getPages(); const gris = L.rgb(0.33, 0.33, 0.33); const lg = typeof LANGUE === 'string' ? LANGUE : 'fr'; const t9 = (s) => pdfSafe(traduireAffiche(s, lg)); const x0 = 10 * (72 / 25.4);
  P.forEach((page, i) => {
    const { width: w, height: h } = page.getSize(); const z = 7.5; const l = (s) => F.r.widthOfTextAtSize(s, z); const couper = (s, max) => { let v = s; while (v.length > 4 && l(v) > max) v = `${v.slice(0, -4)}...`; return v; };
    const g = couper(t9(T.haut[0]), w * 0.6); const d = couper(pdfSafe(T.haut[1]), w * 0.3); const n = t9(impPageTexte(i + 1, P.length)); const yh = h - 20; const yb = 14;
    page.drawText(g, { x: x0, y: yh, size: z, font: F.r, color: gris }); if (d) page.drawText(d, { x: w - x0 - l(d), y: yh, size: z, font: F.r, color: gris });
    page.drawText(t9(T.bas), { x: x0, y: yb, size: z, font: F.r, color: gris }); page.drawText(n, { x: w - x0 - l(n), y: yb, size: z, font: F.r, color: gris });
    page.drawLine({ start: { x: x0, y: yh - 4 }, end: { x: w - x0, y: yh - 4 }, thickness: 0.4, color: gris });
  });
}

// 0.187.0-alpha.1 : filigrane d'un document expérimental de plusieurs pages (.doc-exp-filigrane.multi), repris sur chaque feuille
function pdfFiligrane(doc, L, F, texte) {
  const t = pdfSafe(texte).toUpperCase(); const a = Math.PI / 7.5;
  doc.getPages().forEach((page) => { const { width: w, height: h } = page.getSize(); const z = Math.min(44, (w * 0.72) / Math.max(1, F.b.widthOfTextAtSize(t, 1))); const l = F.b.widthOfTextAtSize(t, z);
    page.drawText(t, { x: w / 2 - (l / 2) * Math.cos(a), y: h / 2 - (l / 2) * Math.sin(a), size: z, font: F.b, color: L.rgb(0.7, 0.15, 0.12), opacity: 0.13, rotate: L.radians(a) }); });
}

/* Points de coupure entre pages : bas de lignes de tableaux, de titres, de paragraphes ; sauts forcés avant .pdf-break */
// 0.187.0-alpha.1 : tete = hauteur des titres de colonnes repris en haut de la page qui commence en y (0 sinon)
function pdfCuts(root, R0, pageH, H, tete) {
  const rel = (el) => { const r = el.getBoundingClientRect(); return { top: r.top - R0.top, bottom: r.bottom - R0.top }; };
  const cand = uniq(Array.from(root.querySelectorAll('tr, h1, h2, h3, p, li, table, dl, .ft-wrap, .fh-champs, .rcols > div, .rpt-blk, .pdf-blk')).filter((e) => !e.classList.contains('pdf-lie') /* 0.167.0-alpha.1 : titre gardé avec ce qui le suit */).map((e) => Math.round(rel(e).bottom))).filter((y) => y > 0 && y < H).sort((a, b) => a - b);
  const forced = Array.from(root.querySelectorAll('.pdf-break')).map((e) => Math.round(rel(e).top)).filter((y) => y > 2).sort((a, b) => a - b);
  const cuts = [0]; let start = 0;
  while (start < H - 1) {
    const limit = start + pageH - (tete ? tete(start) : 0);
    const f = forced.find((y) => y > start + 2 && y <= limit + 1);
    let cut = f;
    if (cut == null) { if (limit >= H) cut = H; else { const ok = cand.filter((y) => y > start + 40 && y <= limit); cut = ok.length ? ok[ok.length - 1] : limit; } }
    cuts.push(Math.min(H, cut)); start = cut;
  }
  return cuts;
}

/* Rendu d'un élément du DOM (déjà affiché) dans une ou plusieurs pages PDF.
   unit = { el, orientation: 'portrait'|'paysage', fit: 'page'|'width', format: 'A4'|'A3'|'A6', marge (points), svgScale } */
async function drawUnit(doc, L, F, unit) {
  const root = unit.el; const R0 = root.getBoundingClientRect(); const W = R0.width, H = R0.height;
  const A = unit.format === 'A3' ? [841.89, 1190.55] : unit.format === 'A6' ? [297.64, 419.53] : [595.28, 841.89];
  // 0.101.0-alpha.1 : page de taille libre (unit.pagePt = [largeur, hauteur] en points) — l'affiche entière, découpée ensuite en feuilles (pdfAffiche)
  const [pw, ph] = unit.pagePt ? unit.pagePt : unit.orientation === 'portrait' ? A : [A[1], A[0]]; const m = unit.marge != null ? unit.marge : 28.35;
  let s = (pw - 2 * m) / W; if (unit.fit === 'page') s = Math.min(s, (ph - 2 * m) / H);
  // 0.187.0-alpha.1 : tableau « data-tete-repetee » coupé entre deux pages → ses titres de colonnes repris en haut de la suite
  const tetes = unit.fit === 'page' ? [] : Array.from(root.querySelectorAll('table[data-tete-repetee]')).map((t) => { const h = t.querySelector('thead'); const a = t.getBoundingClientRect(); const b = h && h.getBoundingClientRect(); return b && b.height > 0 ? { haut: a.top - R0.top, bas: a.bottom - R0.top, y0: b.top - R0.top, y1: b.bottom - R0.top } : null; }).filter((t) => t && t.y1 - t.y0 < ((ph - 2 * m) / s) / 3);
  const teteDe = (y) => tetes.find((t) => y >= t.y1 - 1 && y < t.bas - 2) || null;
  const cuts = unit.fit === 'page' ? [0, H] : pdfCuts(root, R0, (ph - 2 * m) / s, H, (y) => { const t = teteDe(y); return t ? t.y1 - t.y0 : 0; });
  const all = [root, ...root.querySelectorAll('*')].filter((el) => !el.closest('.no-print'));
  const boxes = []; const imgs = []; const svgs = []; const icones = [];
  for (const el of all) {
    if (el instanceof SVGElement && el.tagName.toLowerCase() !== 'svg') continue;
    // 0.85.0-alpha.1 : icône d'Œnotrack (40-icones.jsx) → dessinée en vecteurs avec ses couleurs (pdfIcone) ; son caractère invisible est ignoré
    if (el.classList && (el.classList.contains('oei') || el.classList.contains('oei-t'))) continue;
    if (el.classList && el.classList.contains('oei-svg')) {
      const ic = el.closest('.oei'); const cp = ic ? String(ic.getAttribute('data-c') || '').codePointAt(0) : 0;
      const r = el.getBoundingClientRect(); const cs = getComputedStyle(el);
      if (cp && ICONES_CHEMINS[cp] && r.width >= 0.5 && cs.visibility !== 'hidden') icones.push({ cp, box: { x: r.left - R0.left, y: r.top - R0.top, w: r.width, h: r.height }, col: pdfColor(cs.color), acc: pdfColor(getComputedStyle(el.querySelector('.oei-a') || el).fill), doux: pdfColor(getComputedStyle(el.querySelector('.oei-d') || el).fill) });
      continue;
    }
    if (el.tagName.toLowerCase() === 'svg' && el.parentElement && el.parentElement.closest('svg')) continue;
    const cs = getComputedStyle(el); if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) === 0) continue;
    const r = el.getBoundingClientRect(); if (r.width < 0.5 || r.height < 0.5) continue;
    const box = { x: r.left - R0.left, y: r.top - R0.top, w: r.width, h: r.height };
    if (el.tagName.toLowerCase() === 'svg') { svgs.push({ el, box }); continue; }
    if (el.tagName === 'IMG') { imgs.push({ el, box }); continue; }
    const bg = pdfColor(cs.backgroundColor);
    const sides = ['Top', 'Right', 'Bottom', 'Left'].map((k) => ({ k, w: parseFloat(cs[`border${k}Width`]) || 0, st: cs[`border${k}Style`], c: pdfColor(cs[`border${k}Color`]) })).filter((b) => b.w > 0 && b.c && b.st !== 'none' && b.st !== 'hidden');
    if (bg || sides.length) boxes.push({ box, bg, sides });
  }
  // texte : chaque mot placé à sa position mesurée
  const words = []; const tw = document.createTreeWalker(root, NodeFilter.SHOW_TEXT); const rg = document.createRange();
  for (let n = tw.nextNode(); n; n = tw.nextNode()) {
    const p = n.parentElement; if (!p || p.closest('svg') || p.closest('.no-print') || p.closest('.oei')) continue;
    const cs = getComputedStyle(p); if (cs.visibility === 'hidden' || cs.display === 'none') continue;
    const col = pdfColor(cs.color); if (!col) continue;
    const fs = parseFloat(cs.fontSize) || 12; const fam = cs.fontFamily.toLowerCase();
    const mono = /mono|courier/.test(fam); const bold = (parseInt(cs.fontWeight, 10) || 400) >= 600; const ital = cs.fontStyle === 'italic' || cs.fontStyle === 'oblique';
    const tt = cs.textTransform; const und = /underline/.test(cs.textDecorationLine || cs.textDecoration || '');
    const re = /\S+/g; let mt;
    while ((mt = re.exec(n.data))) {
      rg.setStart(n, mt.index); rg.setEnd(n, mt.index + mt[0].length);
      const rs = rg.getClientRects(); if (!rs.length) continue;
      const poser = (t0, rr) => { let t = t0; if (tt === 'uppercase') t = t.toUpperCase(); else if (tt === 'lowercase') t = t.toLowerCase(); words.push({ t, x: rr.left - R0.left, y: rr.top - R0.top, w: rr.width, h: rr.height, fs, col, mono, bold, ital, und }); };
      if (rs.length === 1 || Math.abs(rs[rs.length - 1].top - rs[0].top) < 2) { poser(mt[0], rs[0]); continue; }
      // 0.187.0-alpha.1 : mot coupé sur plusieurs lignes (n° long, trait d'union) → un morceau par ligne, à sa place (avant : tout le mot réduit sur la première)
      let d = 0; let haut = null; const N = mt[0].length;
      for (let i = 0; i <= N; i += 1) {
        let y = null; if (i < N) { rg.setStart(n, mt.index + i); rg.setEnd(n, mt.index + i + 1); const c = rg.getClientRects()[0]; y = c ? c.top : haut; if (haut === null) { haut = y; continue; } if (Math.abs(y - haut) < 2) continue; }
        rg.setStart(n, mt.index + d); rg.setEnd(n, mt.index + i); const r1 = rg.getClientRects()[0]; if (r1) poser(mt[0].slice(d, i), r1); d = i; haut = y;
      }
    }
  }
  const font = (w) => (w.mono ? (w.bold ? F.mb : F.m) : w.bold ? (w.ital ? F.bi : F.b) : (w.ital ? F.i : F.r));
  const imgCache = new Map();
  const embed = async (src0, gris) => {
    const k = gris ? `gris:${src0}` : src0; if (imgCache.has(k)) return imgCache.get(k); const src = gris ? await pdfImageGrise(src0) : src0;
    let im = null; try { im = /^data:image\/jpe?g/i.test(src) ? await doc.embedJpg(src) : /^data:image\/png/i.test(src) ? await doc.embedPng(src) : null; } catch (e) { im = null; }
    imgCache.set(k, im); return im;
  };
  const svgPng = new Map(); for (const sv of svgs) { try { svgPng.set(sv, await svgToPng(sv.el, unit.svgScale || 2.5)); } catch (e) { svgPng.set(sv, null); } }
  for (let k = 0; k < cuts.length - 1; k += 1) {
    const page = doc.addPage([pw, ph]); const tt = teteDe(cuts[k]); const ht = tt ? tt.y1 - tt.y0 : 0;
    for (const [y0, y1, dec] of tt ? [[tt.y0, tt.y1, 0], [cuts[k], cuts[k + 1], ht]] : [[cuts[k], cuts[k + 1], 0]]) {
    const X = (x) => m + x * s; const Y = (y) => ph - m - (y - y0 + dec) * s; const inside = (b) => b.y < y1 - 0.5 && b.y + b.h > y0 + 0.5;
    const C = (c) => L.rgb(c.r, c.g, c.b);
    for (const b of boxes) {
      if (!inside(b.box) || !b.bg) continue;
      const top = Math.max(b.box.y, y0), bot = Math.min(b.box.y + b.box.h, y1);
      page.drawRectangle({ x: X(b.box.x), y: Y(bot), width: b.box.w * s, height: (bot - top) * s, color: C(b.bg) });
    }
    for (const im of imgs) {
      if (!inside(im.box)) continue; const e = await embed(im.el.currentSrc || im.el.src, /grayscale\((?!0)/.test(getComputedStyle(im.el).filter || '')); if (!e) continue;
      const nw = im.el.naturalWidth || e.width, nh = im.el.naturalHeight || e.height; const k2 = Math.min(im.box.w / nw, im.box.h / nh);
      const w = nw * k2, h = nh * k2; const ox = im.box.x + (im.box.w - w) / 2, oy = im.box.y + (im.box.h - h) / 2;
      page.drawImage(e, { x: X(ox), y: Y(oy + h), width: w * s, height: h * s });
    }
    for (const sv of svgs) {
      if (!inside(sv.box)) continue; const src = svgPng.get(sv); if (!src) continue; const e = await embed(src); if (!e) continue;
      page.drawImage(e, { x: X(sv.box.x), y: Y(sv.box.y + sv.box.h), width: sv.box.w * s, height: sv.box.h * s });
    }
    for (const ic of icones) if (inside(ic.box)) pdfIcone(page, ic, X, Y, s, C);
    for (const b of boxes) {
      if (!inside(b.box)) continue; const { x, y, w, h } = b.box;
      for (const sd of b.sides) {
        const t = sd.w * s; const dash = sd.st === 'dotted' ? [Math.max(0.6, t), 1.6] : sd.st === 'dashed' ? [3, 2] : undefined;
        const seg = sd.k === 'Top' ? [x, y, x + w, y] : sd.k === 'Bottom' ? [x, y + h, x + w, y + h] : sd.k === 'Left' ? [x, y, x, y + h] : [x + w, y, x + w, y + h];
        if (Math.max(seg[1], seg[3]) < y0 - 0.5 || Math.min(seg[1], seg[3]) > y1 + 0.5) continue;
        const cy = (v) => clamp(v, y0, y1);
        page.drawLine({ start: { x: X(seg[0]), y: Y(cy(seg[1])) }, end: { x: X(seg[2]), y: Y(cy(seg[3])) }, thickness: Math.max(0.35, t), color: C(sd.c), dashArray: dash });
      }
    }
    for (const w of words) {
      if (w.y < y0 - 0.5 || w.y + w.h > y1 + 1.5) continue;
      if (w.t === '☐') { const z = w.fs * 0.72 * s; page.drawRectangle({ x: X(w.x) + (w.w * s - z) / 2, y: Y(w.y + w.h) + (w.h * s - z) / 2, width: z, height: z, borderColor: C(w.col), borderWidth: 0.7 }); continue; }
      const t = pdfSafe(w.t); if (!t.trim()) continue;
      const f = font(w); let size = w.fs * s; const fw = f.widthOfTextAtSize(t, size); const target = w.w * s;
      if (target > 0 && fw > target * 1.04) size = Math.max(size * 0.72, size * (target / fw));
      const base = Y(w.y + w.h) + w.fs * 0.22 * s;
      page.drawText(t, { x: X(w.x), y: base, size, font: f, color: C(w.col) });
      if (w.und) page.drawLine({ start: { x: X(w.x), y: base - 1 }, end: { x: X(w.x) + Math.min(fw, target || fw), y: base - 1 }, thickness: 0.5, color: C(w.col) });
    }
    }
  }
}
// 0.65.0-alpha.1 : génération d'un rapport = opération longue (logo visible en chargement au-delà de 400 ms)
async function htmlToPdf(units, meta = {}) { return logoOccupation(() => htmlToPdfFabriquer(units, meta)); }
async function htmlToPdfFabriquer(units, meta = {}) {
  const L = await loadPdfLib(); const doc = await L.PDFDocument.create();
  const S = L.StandardFonts;
  const F = { r: await doc.embedFont(S.Helvetica), b: await doc.embedFont(S.HelveticaBold), i: await doc.embedFont(S.HelveticaOblique), bi: await doc.embedFont(S.HelveticaBoldOblique), m: await doc.embedFont(S.Courier), mb: await doc.embedFont(S.CourierBold) };
  for (const u of units) await drawUnit(doc, L, F, u);
  if (meta.entete) pdfEntetes(doc, L, F, meta.entete);
  const fil = units.map((u) => u.el && u.el.querySelector && u.el.querySelector('.doc-exp-filigrane.multi')).find(Boolean); if (fil) pdfFiligrane(doc, L, F, fil.textContent);
  const fin = (d) => { d.setTitle(pdfSafe(meta.title || 'Œnotrack')); d.setCreator('Œnotrack'); d.setProducer('Œnotrack'); d.setAuthor(pdfSafe(meta.author || 'Œnotrack')); return d.save(); };
  if (meta.affiche) return fin(await pdfAffiche(L, await doc.save(), meta.affiche));
  return fin(doc);
}
/* 0.101.0-alpha.1 — affiche en plusieurs A4 : la page unique de l'affiche (octets) est découpée en feuilles qui se recouvrent.
   A = { grille (impAfficheGrilles), titre } ; chaque feuille : sa partie de l'affiche, les traits de coupe aux quatre coins de la partie
   imprimée, les repères du recouvrement (où poser la feuille voisine) et le repère « ligne 1 · colonne 2 ». */
async function pdfAffiche(L, octets, A) {
  const g = A.grille; const mm = 72 / 25.4; const src = await L.PDFDocument.load(octets); const sp = src.getPage(0); const { width: SW, height: SH } = sp.getSize();
  const out = await L.PDFDocument.create(); const F = await out.embedFont(L.StandardFonts.Helvetica); const gris = L.rgb(0.25, 0.25, 0.25);
  const [pl, pht] = g.papier === 'a3' ? [841.89, 1190.55] : [595.28, 841.89]; const [PW, PH] = g.feuille === 'portrait' ? [pl, pht] : [pht, pl]; const o = (IMP_MARGE_MM + IMP_BANDE_MM) * mm; const fl = g.fen[0] * mm; const fh = g.fen[1] * mm; const rec = IMP_RECOUVREMENT_MM * mm;
  for (const t of impAfficheTuiles(g)) {
    const page = out.addPage([PW, PH]); const x0 = t.x * mm; const y0 = t.y * mm;
    const bb = { left: x0, right: Math.min(SW, x0 + fl), top: SH - y0, bottom: Math.max(0, SH - y0 - fh) };
    if (bb.right - bb.left > 0.5 && bb.top - bb.bottom > 0.5) { const [emb] = await out.embedPages([sp], [bb]); page.drawPage(emb, { x: o, y: PH - o - (bb.top - bb.bottom) }); }
    const trait = (x1, y1, x2, y2, dash) => page.drawLine({ start: { x: x1, y: y1 }, end: { x: x2, y: y2 }, thickness: 0.5, color: gris, dashArray: dash });
    const G = o; const D = o + fl; const H = PH - o; const B = PH - o - fh; const k = (IMP_BANDE_MM - 1) * mm; const e = 1 * mm;
    // traits de coupe : aux quatre coins de la partie imprimée, dans la bande
    [[G, H], [D, H], [G, B], [D, B]].forEach(([x, y]) => { const sx = x === G ? -1 : 1; const sy = y === H ? 1 : -1; trait(x + sx * e, y, x + sx * (e + k), y); trait(x, y + sy * e, x, y + sy * (e + k)); });
    // recouvrement : la feuille voisine se pose sur ce repère (tirets, dans la bande)
    if (t.colonne < g.cols) { trait(D - rec, H + e, D - rec, H + e + k, [2, 2]); trait(D - rec, B - e, D - rec, B - e - k, [2, 2]); }
    if (t.ligne < g.rows) { trait(G - e, B + rec, G - e - k, B + rec, [2, 2]); trait(D + e, B + rec, D + e + k, B + rec, [2, 2]); }
    page.drawText(pdfSafe(typeof traduireAffiche === 'function' && typeof LANGUE === 'string' ? traduireAffiche(impAfficheRepere(t, g, A.titre), LANGUE) : impAfficheRepere(t, g, A.titre)).slice(0, 150), { x: G + 8 * mm, y: B - e - 3.2 * mm, size: 7, font: F, color: gris });
  }
  return out;
}
// Fabrique le PDF (en police proche d'Arial pour un placement exact) : octets du fichier, ou null (message déjà affiché)
async function pdfOctets({ units, title, author, toast, root, affiche, entete }) {
  const host = root || (units[0] && units[0].el); if (host) host.classList.add('pdf-mode');
  // 0.187.0-alpha.1 : rapport gardé hors de l'écran (dossier d'audit, chaîne de traçabilité, dossier d'un lot) → mesuré à côté de la page ; avant, son PDF était vide
  const cache = host && !host.offsetWidth ? host.closest('.hidden') : null; const large = units[0] && units[0].orientation !== 'portrait'; if (cache) { cache.classList.add('pdf-hors-ecran'); cache.style.width = large ? '1080px' : '760px'; }
  const fin = () => { if (host) host.classList.remove('pdf-mode'); if (cache) { cache.classList.remove('pdf-hors-ecran'); cache.style.width = ''; } };
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  let bytes;
  try { bytes = await htmlToPdf(units, { title, author, affiche, entete }); } catch (e) { fin(); toast(`Création du PDF impossible : ${e.message}`, 'bad'); return null; }
  fin();
  return bytes;
}
// « ⬇ PDF » : le PDF est proposé à l'enregistrement (à envoyer, archiver ou imprimer plus tard)
async function printPdf({ units, filename, title, author, toast, root, affiche, entete }) {
  const bytes = await pdfOctets({ units, title, author, toast, root, affiche, entete }); if (!bytes) return false;
  const r = await saveFile(filename, new Blob([bytes], { type: 'application/pdf' }), 'application/pdf');
  if (r.ok) { toast('PDF enregistré.'); return true; }
  if (!r.declined) toast(failMsg(r), 'bad');
  return false;
}

/* ---------- impression directe (0.28.0-alpha.1) : la boîte d'impression de l'appareil (Windows, Mac, Linux, Android, iPhone, iPad) ----------
   La zone demandée est copiée dans #zone-impression, seule visible à l'impression (le reste de la page est masqué), puis window.print()
   ouvre la boîte du système. Si rien ne s'ouvre (aperçu dans claude.ai, navigateur qui refuse), le PDF prend le relais : partagé sur
   téléphone (menu Partager › Imprimer) quand c'est possible, sinon enregistré. */
let _impressionEnCours = null;
// zone d'impression posée en fin de page (copie des éléments), et son retrait ; aussi employée par Ctrl+P (0.197.0-alpha.1)
function impressionPoser(L, o) {
  const zone = document.createElement('div'); zone.id = 'zone-impression'; zone.className = 'zone-impression'; zone.setAttribute('aria-hidden', 'true');
  if (o.orientation) zone.dataset.orientation = o.orientation; if (o.format) zone.dataset.format = o.format;
  if (o.zoom) zone.style.setProperty('--imp-zoom', String(o.zoom)); // 0.101.0-alpha.1 : taille du texte de la mise en page d'un plan
  L.forEach((el) => {
    const c = el.cloneNode(true); const src = el.querySelectorAll('canvas');
    c.querySelectorAll('canvas').forEach((cv, i) => { try { const img = document.createElement('img'); img.src = src[i].toDataURL('image/png'); img.style.cssText = cv.style.cssText; img.style.width = `${src[i].clientWidth || src[i].width}px`; cv.replaceWith(img); } catch (e) { /* dessin non copiable */ } });
    zone.appendChild(c);
  });
  // 0.183.0-alpha.1 : marges réglées, en-tête et pied répétés, affiche en A3 → page fabriquée pour cette impression, en fin de page
  // (Chromium ne retient une règle @page nommée que placée après les feuilles de style de l'application)
  let feuille = null; if (o.feuilleCss) { feuille = document.createElement('style'); feuille.textContent = `${o.feuilleCss}@media print{html.impression-zone #zone-impression.zone-libre{page:implibre!important}}`; zone.classList.add('zone-libre'); document.body.appendChild(feuille); }
  document.body.appendChild(zone); document.documentElement.classList.add('impression-zone');
  return { retirer: () => { if (feuille) feuille.remove(); zone.remove(); document.documentElement.classList.remove('impression-zone'); } };
}
function imprimerZone(els, o = {}) {
  const L = (Array.isArray(els) ? els : [els]).filter(Boolean); if (!L.length) return Promise.resolve('rien');
  if (_impressionEnCours) return _impressionEnCours;
  _impressionEnCours = new Promise((res) => {
    const Z = impressionPoser(L, o);
    const titre0 = document.title; if (o.titre) document.title = o.titre; // nom proposé par « Enregistrer au format PDF »
    let lance = false; let fini = false;
    const avant = () => { lance = true; };
    const fin = () => {
      if (fini) return; fini = true;
      window.removeEventListener('beforeprint', avant); window.removeEventListener('afterprint', apres); window.removeEventListener('focus', retour);
      Z.retirer(); document.title = titre0; _impressionEnCours = null; res(lance ? 'imprime' : 'bloque');
    };
    const apres = () => setTimeout(fin, 400);
    const retour = () => setTimeout(fin, 800);
    window.addEventListener('beforeprint', avant); window.addEventListener('afterprint', apres);
    const t0 = Date.now();
    try { window.print(); } catch (e) { /* refusé par le navigateur */ }
    if (Date.now() - t0 > 400) lance = true; // boîte bloquante (ordinateur) : l'appel a duré le temps de la boîte
    setTimeout(() => { if (!lance) fin(); else window.addEventListener('focus', retour); }, 1200);
    setTimeout(fin, 180000); // garde-fou
  });
  return _impressionEnCours;
}
/* ---------- 0.197.0-alpha.1 : Ctrl+P (ou menu du navigateur) avec un rapport ouvert ----------
   Avant, le rapport était seulement « rendu visible » à l'endroit où il se trouvait (position:absolute dans sa fenêtre) : décalé, coupé, ou
   suivi de pages blanches, sans son en-tête. Le rapport ouvert au premier plan s'inscrit ici (useReportOutput) et s'imprime comme avec
   « 🖨 Imprimer » : même orientation, mêmes marges, en-tête et n° de page répétés. */
const RAPPORTS_OUVERTS = []; // fonctions () → { racine, els, o } | null, le dernier ouvert en fin de liste
function rapportOuvrir(fn) { RAPPORTS_OUVERTS.push(fn); return () => { const i = RAPPORTS_OUVERTS.indexOf(fn); if (i >= 0) RAPPORTS_OUVERTS.splice(i, 1); }; }
let _ctrlP = null;
function rapportAvantImpression() {
  if (_impressionEnCours || _ctrlP || document.getElementById('zone-impression')) return;
  for (let i = RAPPORTS_OUVERTS.length - 1; i >= 0; i -= 1) { let r = null; try { r = RAPPORTS_OUVERTS[i](); } catch (e) { r = null; } const L = r && r.racine.isConnected && r.racine.offsetParent !== null ? (Array.isArray(r.els) ? r.els : [r.els]).filter(Boolean) : []; if (L.length) { const titre0 = document.title; if (r.o.titre) document.title = r.o.titre; const Z = impressionPoser(L, r.o); _ctrlP = () => { Z.retirer(); document.title = titre0; }; return; } }
}
function rapportApresImpression() { if (_ctrlP) { const f = _ctrlP; _ctrlP = null; f(); } }
if (typeof window !== 'undefined' && window.addEventListener) { window.addEventListener('beforeprint', rapportAvantImpression); window.addEventListener('afterprint', rapportApresImpression); }
// impression impossible dans cette vue : le PDF à la place (partagé sur téléphone si possible : Partager › Imprimer)
async function pdfRepli({ units, filename, title, author, toast, root, affiche, entete }) {
  const bytes = await pdfOctets({ units, title, author, toast, root, affiche, entete }); if (!bytes) return false;
  try {
    const f = typeof File === 'function' ? new File([bytes], filename, { type: 'application/pdf' }) : null;
    if (f && navigator.canShare && navigator.share && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent || '') && navigator.canShare({ files: [f] })) { await navigator.share({ files: [f], title }); return true; }
  } catch (e) { if (e && e.name === 'AbortError') return false; }
  const r = await saveFile(filename, new Blob([bytes], { type: 'application/pdf' }), 'application/pdf');
  if (r.ok) { toast('Impression directe impossible dans cette vue : le PDF est enregistré, ouvrez-le pour l’imprimer.'); return true; }
  if (!r.declined) toast(failMsg(r), 'bad');
  return false;
}
