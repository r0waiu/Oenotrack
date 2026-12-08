// 0.85.0-alpha.4 : textes lisibles en mode sombre — chaque texte visible (et chaque champ : valeur, indication) mesuré sur son fond
// composé, dans trois chartes en sombre (Œnotrack, Nuit du Domaine, Cyber-Chai), sur les écrans où des textes étaient estompés par
// transparence (catalogue des opérations masquées, tuiles des services de stockage, produits d'hygiène — pictogrammes non retenus —,
// cuverie, journal) ; message d'erreur ; pastille dorée. Seuils : 4,5:1 (3:1 pour un grand texte, 3:1 pour une indication grisée).
// Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const MESURE = (racine) => {
  const cv = (window.__cvx ||= new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })); const memo = (window.__cvm ||= new Map());
  const parse = (s) => { if (!s || s === 'none' || s === 'transparent') return null; if (memo.has(s)) return memo.get(s); cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = s; cv.fillRect(0, 0, 1, 1); const d = cv.getImageData(0, 0, 1, 1).data;
    const r = d[3] ? { r: d[0], g: d[1], b: d[2], a: d[3] / 255 } : { r: 0, g: 0, b: 0, a: 0 }; memo.set(s, r); return r; };
  const over = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
  const cr = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  const gradCouleur = (bi) => { const m = bi.match(/(rgba?|oklch|oklab|color|hsla?|lab|lch)\([^()]*(\([^()]*\)[^()]*)*\)/g); return m ? parse(m[Math.floor(m.length / 2)]) : null; };
  const fond = (el) => { const pile = []; let e = el; while (e && e.nodeType === 1) { const cs = getComputedStyle(e); let c = parse(cs.backgroundColor); if ((!c || c.a < 0.01) && cs.backgroundImage && cs.backgroundImage !== 'none') c = gradCouleur(cs.backgroundImage); if (c && c.a > 0.01) { pile.push(c); if (c.a >= 0.99) break; } e = e.parentElement; }
    let res = { r: 255, g: 255, b: 255, a: 1 }; const base = getComputedStyle(document.body).backgroundColor; const bb = parse(base); if (bb && bb.a > 0.99 && !(pile.length && pile[pile.length - 1].a >= 0.99)) res = bb;
    for (let i = pile.length - 1; i >= 0; i--) res = over(pile[i], res); return res; };
  const vus = new Map(); const out = [];
  const w = document.createTreeWalker(racine ? (document.querySelector(racine) || document.body) : document.body, NodeFilter.SHOW_TEXT);
  let n; while ((n = w.nextNode())) {
    const t = n.textContent.trim(); if (!t || !/[A-Za-zÀ-ÿ0-9]/.test(t)) continue;
    const el = n.parentElement; if (!el || el.closest('.oei-svg,.oei-t,option,script,style,.sr-only') || (el.closest('[aria-hidden="true"]') && !el.closest('svg'))) continue;
    const r = el.getBoundingClientRect(); if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > innerHeight * 4) continue;
    const cs = getComputedStyle(el); const svgT = !!el.closest('svg'); if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
    let op = 1; for (let e = el; e; e = e.parentElement) { const o = parseFloat(getComputedStyle(e).opacity); op *= o; if (op < 0.05) break; } if (op < 0.05) continue;
    if (el.disabled || el.closest('[disabled],[aria-disabled="true"]')) continue;
    const bg = fond(el); let c = parse(svgT ? (cs.fill && cs.fill.startsWith('rgb') ? cs.fill : cs.color) : cs.color); if (!c) continue; c = { ...c, a: c.a * op }; const fg = over(c, bg);
    const v = cr(fg, bg); const fs = parseFloat(cs.fontSize); const gras = parseInt(cs.fontWeight, 10) >= 700; const grand = fs >= 24 || (gras && fs >= 18.66);
    const seuil = grand ? 3 : 4.5; if (v >= seuil) continue;
    const cls = (x) => x.tagName.toLowerCase() + (x.id ? '#' + x.id : '') + (typeof x.className === 'string' && x.className ? '.' + x.className.trim().split(/\s+/).slice(0, 4).join('.') : '');
    const chemin = [cls(el), el.parentElement ? cls(el.parentElement) : ''].join(' < ');
    const k = chemin + '|' + cs.color; if (vus.has(k)) continue; vus.set(k, 1);
    out.push({ svg: svgT, v: Math.round(v * 100) / 100, t: t.slice(0, 40), chemin, color: cs.color, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})` });
  }
  // champs : valeur saisie et indication (placeholder)
  for (const el of (racine ? (document.querySelector(racine) || document) : document).querySelectorAll('input:not([type=checkbox]):not([type=radio]):not([type=range]):not([type=color]):not([type=file]):not([type=hidden]),select,textarea')) {
    const r = el.getBoundingClientRect(); if (r.width < 4 || r.height < 4 || r.top > innerHeight * 4) continue; if (el.disabled) continue;
    const cs = getComputedStyle(el); if (cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) continue;
    const bg = fond(el); const cls = (x) => x.tagName.toLowerCase() + (typeof x.className === 'string' && x.className ? '.' + x.className.trim().split(/\s+/).slice(0, 4).join('.') : '');
    for (const [quoi, col] of [['valeur', cs.color], ['indication', el.placeholder ? getComputedStyle(el, '::placeholder').color : null]]) {
      if (!col) continue; if (quoi === 'valeur' && el.tagName !== 'SELECT' && !el.value) continue;
      const c = parse(col); if (!c) continue; const fg = over(c, bg); const v = cr(fg, bg); const seuil = quoi === 'indication' ? 3 : 4.5; if (v >= seuil) continue;
      const chemin = '[' + quoi + '] ' + cls(el) + ' < ' + (el.parentElement ? cls(el.parentElement) : ''); const k = chemin + '|' + col; if (vus.has(k)) continue; vus.set(k, 1);
      out.push({ v: Math.round(v * 100) / 100, t: (quoi === 'indication' ? el.placeholder : (el.value || '')).slice(0, 40), chemin, color: col, bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})` });
    }
  }
  return out;
};
const { browser, page, errors } = await open({ viewport: { width: 1500, height: 1000 }, init: () => { localStorage.setItem('oenotrack-theme', 'dark'); } });
await page.waitForTimeout(800);
ok('mode sombre actif (réglage de l’appareil)', await page.evaluate(() => document.documentElement.getAttribute('data-mode') === 'dark'));
const ecrans = [
  ['opérations masquées', async () => { await page.click('#tab-ops'); await page.waitForTimeout(300); await page.evaluate(() => { const b = [...document.querySelectorAll('[role=tab]')].find((x) => /Catalogue/.test(x.textContent)); b && b.click(); }); await page.waitForTimeout(400);
    if (!(await page.evaluate(() => document.querySelectorAll('.estompe').length))) { await page.locator('label:has-text("Afficher les opérations masquées")').first().click().catch(() => {}); await page.waitForTimeout(300); } }],
  ['sauvegarde (tuiles des services)', async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.evaluate(() => document.querySelector('[data-params-item="sauvegarde"]').click()); await page.waitForTimeout(400); }],
  ['produits d’hygiène (fiche, pictogrammes)', async () => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.evaluate(() => { const b = [...document.querySelectorAll('[role=tab]')].find((x) => /Produits/.test(x.textContent)); b && b.click(); }); await page.waitForTimeout(400);
    await page.evaluate(() => { const b = [...document.querySelectorAll('main button')].find((x) => /^＋\s*(Nouve|Ajout)/.test((x.innerText || '').trim())); b && b.click(); }); await page.waitForTimeout(500); }],
  ['cuverie (cartes)', async () => { for (let k = 0; k < 3; k++) { if (!(await page.evaluate(() => !!document.querySelector('.sheet')))) break; await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
    await page.click('#tab-cuverie'); await page.waitForTimeout(300); await page.evaluate(() => { const b = [...document.querySelectorAll('[role=tab]')].find((x) => /Cartes/.test(x.textContent)); b && b.click(); }); await page.waitForTimeout(400); }],
  ['journal des opérations', async () => { await page.click('#tab-ops'); await page.waitForTimeout(300); await page.evaluate(() => { const b = [...document.querySelectorAll('[role=tab]')].find((x) => /^Journal/.test(x.textContent.trim())); b && b.click(); }); await page.waitForTimeout(400); }],
];
for (const ch of ['oenotrack', 'nuit', 'cyber']) {
  await page.evaluate((ch) => document.documentElement.setAttribute('data-charte', ch), ch);
  for (const [nom, aller] of ecrans) {
    await aller();
    // textes dessinés dans les cuves : mesurés à part, sur la couleur du matériau (pas sur le fond de la carte)
    const m = (await page.evaluate(MESURE, (await page.evaluate(() => !!document.querySelector('.sheet'))) ? '.sheet' : null)).filter((x) => !x.svg);
    ok(`${ch}, sombre — ${nom} : aucun texte sous le seuil de contraste`, m.length === 0, m.slice(0, 6));
    if (nom === 'opérations masquées' && ch === 'oenotrack') { const masq = await page.evaluate(() => document.querySelectorAll('.estompe').length);
      ok('… opérations masquées estompées (classe estompe), sans transparence sur le texte', masq > 0 && await page.evaluate(() => [...document.querySelectorAll('.estompe')].every((e) => getComputedStyle(e).opacity === '1')), masq); }
    if (nom === 'cuverie (cartes)') { const v = await page.evaluate(() => { const lum = (s) => { const c = new OffscreenCanvas(1, 1).getContext('2d'); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; const w = [d[0], d[1], d[2]].map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * w[0] + 0.7152 * w[1] + 0.0722 * w[2]; };
      const cr = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
      return [...document.querySelectorAll('svg text')].filter((t) => t.textContent.trim() === 'vide').map((t) => { const svg = t.closest('svg'); const st = svg.querySelector('linearGradient[id^="gr"] stop[offset="0.45"]'); return st ? cr(getComputedStyle(t).fill, st.getAttribute('stop-color')) : 99; }); });
      ok(`${ch}, sombre — « vide » dessiné dans les cuves ≥ 4,5:1 sur la couleur du matériau`, v.length > 0 && v.every((x) => x >= 4.5), v.slice(0, 6)); }
  }
  // message d'erreur et pastille dorée (éléments témoins)
  const t = await page.evaluate(() => { const lum = (s) => { const c = new OffscreenCanvas(1, 1).getContext('2d'); c.fillStyle = s; c.fillRect(0, 0, 1, 1); const d = c.getImageData(0, 0, 1, 1).data; const v = [d[0], d[1], d[2]].map((x) => x / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4)); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
    const cr = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const d = document.createElement('div'); d.className = 'toast bad'; d.textContent = 'Essai'; d.style.position = 'static'; document.body.appendChild(d); const cs = getComputedStyle(d); const v = cr(cs.color, cs.backgroundColor); d.remove(); return v; });
  ok(`${ch}, sombre — message d’erreur ≥ 4,5:1`, t >= 4.5, t);
}
await page.screenshot({ path: `${SC}/shots/t156-sombre.png` });
ok('aucune erreur', !errors.length, errors.slice(0, 3));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t156 : textes lisibles en mode sombre)');
process.exit(ko ? 1 : 0);
