// 0.198.0-alpha.1 : audit complet n° 2, interfaces — déclarations lisibles sur papier (taille des caractères, rien de coupé, mention et n° de page sur
// chaque feuille), aucun caractère perdu dans un PDF, pastille de la campagne lisible dans les neuf chartes, fiches au téléphone (titre entier, pas de
// glissement de la page), menus des listes, cartes de la Cuverie. Données fictives (jeu d'exemple).
import fs from 'fs'; import { open, declaration } from './ui.mjs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const w = (p, ms = 350) => p.waitForTimeout(ms);
const init = { content: `window.__saved = []; window.claude = { use: async (n) => (n === 'downloads' ? { save: async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data]); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode.apply(null, u.subarray(i, i + 8192)); window.__saved.push({ filename, b64: btoa(s) }); } } : null) }; window.print = () => { window.dispatchEvent(new Event('beforeprint')); };` };
const pdfjs = await import(`${process.env.OENOTRACK_OUTILS || '/opt/npm-tools'}/node_modules/pdfjs-dist/legacy/build/pdf.mjs`).catch(() => import('/opt/npm-tools/node_modules/pdfjs-dist/legacy/build/pdf.mjs'));
const lire = async (octets) => { const d = await pdfjs.getDocument({ data: new Uint8Array(octets), useSystemFonts: true, isEvalSupported: false, verbosity: 0 }).promise; const P = []; for (let i = 1; i <= d.numPages; i++) { const p = await d.getPage(i); const [, , W, H] = p.view; const t = await p.getTextContent(); P.push({ W, H, items: t.items.filter((x) => x.str.trim()).map((x) => ({ s: x.str, h: Math.hypot(x.transform[2], x.transform[3]), x: x.transform[4], w: x.width })) }); } return P; };
const texte = (p) => p.items.map((x) => x.s).join(' ').replace(/\s+/g, ' ');
const tailles = (P) => { const T = P.flatMap((p) => p.items.filter((x) => x.h < 30).map((x) => x.h)).sort((a, b) => a - b); return { min: T[0], med: T[Math.floor(T.length / 2)] }; };
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-15T10:00:00', viewport: { width: 1280, height: 900 }, init });
  const enr = async () => { for (let i = 0; i < 150; i++) { const x = await page.evaluate(() => window.__saved.shift() || null); if (x) return Buffer.from(x.b64, 'base64'); await w(page, 200); } return null; };
  const S = () => page.locator('.overlay').last();
  for (const [vue, btn, nom] of [['recolte', '[data-dr-imprimer]', 'récolte'], ['production', '[data-dp-imprimer]', 'production']]) {
    await declaration(page, vue); const c = page.locator('main [data-dp-creer]'); if (vue === 'production' && await c.count()) { await c.click(); await w(page, 600); }
    await page.locator(`main ${btn}`).first().click(); await w(page, 900);
    if (vue === 'production') ok('1 : production — quantités en tableaux de sept colonnes au plus, sans colonne vide', (await S().locator('[data-dp-rapport-quantites]').count()) >= 1 && (await S().locator('[data-dp-rapport-quantites]').evaluateAll((L) => L.every((t) => Number(t.dataset.dpRapportQuantites) <= 7 && [...t.querySelectorAll('thead th')].every((_, k) => [...t.querySelectorAll('tbody tr')].some((r) => r.children[k].textContent.trim()))))));
    await S().locator('[data-sortie-pdf]').first().click(); const P = await lire(await enr()); const T = tailles(P);
    ok(`1 : ${nom}, PDF — texte lisible (médiane d’au moins 6 points)`, T.med >= 6, T); ok(`1 : ${nom}, PDF — « EXPÉRIMENTAL » et « page n sur N » sur chaque feuille`, P.every((p, i) => /EXP.RIMENTAL/i.test(texte(p)) && new RegExp(`page ${i + 1} sur ${P.length}`).test(texte(p))), P.map((p) => texte(p).slice(-120)));
    await S().locator('[data-sortie-imprimer]').first().click(); await w(page, 700); const D = await lire(await page.pdf({ preferCSSPageSize: true, printBackground: true })); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await w(page, 300);
    const titres = await S().locator('.report th').evaluateAll((L) => [...new Set(L.flatMap((x) => x.textContent.toLowerCase().split(/[\s()’'/]+/)).filter((x) => x.length > 2))]); const tout = D.map((p) => p.items.map((x) => x.s).join('')).join('').replace(/\s+/g, '').toLowerCase();
    ok(`1 : ${nom}, impression directe — toutes les colonnes sont là, rien au-delà de la feuille`, titres.length > 5 && titres.every((x) => tout.includes(x)) && D.every((p) => p.items.every((x) => x.x + x.w <= p.W + 1)), { manquants: titres.filter((x) => !tout.includes(x)).slice(0, 6), hors: D.flatMap((p) => p.items.filter((x) => x.x + x.w > p.W + 1).map((x) => x.s)).slice(0, 6) });
    for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await w(page, 250); }
  }
  // 2. caractères et couleurs du PDF
  const c = await page.evaluate(() => ({ s: ['H₂SO₄', 'CaCO₃', 'Łukasz Wójcik', 'Dvořák', 'Šimić', '≈ 12 hL', 'm²', '🧪 essai', 'Œuvre d’été', '漢'].map(pdfSafe), k: ['rgb(10, 20, 30)', 'color(srgb 1 0 0)', 'oklch(0.6 0.2 25)', 'color-mix(in srgb, red 50%, blue)', 'rgba(0, 0, 0, 0)', 'transparent'].map(pdfColor) }));
  ok('2 : PDF — indices, accents et signes gardés ou remplacés, jamais perdus en silence', c.s.join('|') === 'H2SO4|CaCO3|Lukasz Wójcik|Dvorák|Šimic|env. 12 hL|m²| essai|Œuvre d’été|?', c.s);
  ok('2 : PDF — couleurs calculées lues, transparent resté transparent', c.k.slice(0, 4).every(Boolean) && c.k[1].r > 0.98 && c.k[1].g < 0.02 && c.k[4] === null && c.k[5] === null, c.k);
  // 3. pastille de la campagne dans les neuf chartes, clair et sombre
  const r = await page.evaluate(async () => { const e = document.documentElement; const lum = (p) => { const v = p.slice(0, 3).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; }; const out = [];
    const st = document.createElement('style'); st.textContent = '*{transition:none!important}'; document.head.append(st);
    for (const ch of CHARTES) for (const m of ['light', 'dark']) { e.setAttribute('data-charte', ch.id); e.setAttribute('data-mode', m); e.setAttribute('data-band', (ch.bands || {})[m] || 'dark'); await new Promise((f) => requestAnimationFrame(f));
      const p = document.querySelector('.topbar .chip-ok, .topbar .chip-bad'); const c0 = getComputedStyle(p); const bar = getComputedStyle(document.querySelector('.topbar')); const im = bar.backgroundImage.match(/(rgba?|color)\([^)]*\)/); const fond = pdfCouleurLue(im ? im[0] : bar.backgroundColor); const b = pdfCouleurLue(c0.backgroundColor); const f = [0, 1, 2].map((i) => b[i] * b[3] + fond[i] * (1 - b[3])); const t = pdfCouleurLue(c0.color); const [x, y] = [lum(t), lum(f)].sort((a, z) => z - a); out.push([ch.id, m, Math.round(((x + 0.05) / (y + 0.05)) * 100) / 100]); } return out; });
  ok('3 : pastille « Ouverte » lisible dans les neuf chartes, en clair et en sombre (4,5:1)', r.length === 18 && r.every((x) => x[2] >= 4.5), r.filter((x) => x[2] < 4.5));
  ok('aucune erreur (bureau)', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-15T10:00:00', mobile: true, viewport: { width: 360, height: 780 } }); const S = () => page.locator('.overlay').last();
  const glisse = () => page.evaluate(() => { const o = [...document.querySelectorAll('.overlay')].pop(); const s = o.querySelector('.sheet') || o; return Math.max(o.scrollWidth - o.clientWidth, s.scrollWidth - s.clientWidth); });
  const e = await page.evaluate(() => { const h = document.querySelector('.recherche-g'); return !h || h.getClientRects().length === 0; }); ok('4 : 360 px — recherche écrasée retirée de l’en-tête (elle est dans la barre du bas)', e && (await page.locator('[data-barre-basse-item="recherche"]').isVisible()));
  await page.click('#tab-equipements'); await w(page, 500); await page.locator('main [role=tab]').first().click(); await w(page, 400); await page.locator('main button[data-equip]').first().click(); await w(page, 700);
  ok('4 : 360 px — fiche d’un équipement : la page ne glisse pas de côté', (await S().locator('.report').count()) === 1 && (await glisse()) <= 1, await glisse());
  await page.keyboard.press('Escape'); await w(page, 400);
  await page.locator('[data-barre-basse-item="operation"]').click(); await w(page, 600); await page.locator('[data-nouvelle-op-recherche]').fill('ensemencement'); await w(page, 300); await page.locator('[data-op-choix]').first().click(); await w(page, 700);
  const t = await S().locator('.sheet-title').evaluate((x) => ({ t: x.textContent, dedans: x.scrollHeight <= x.clientHeight + 1 })); ok('4 : 360 px — le nom de l’opération se lit en entier dans le titre', t.dedans && /malolactique$/.test(t.t), t); ok('4 : … rien ne dépasse', (await glisse()) <= 1);
  await page.screenshot({ path: `${SC}/shots/t283-titre.png` }); ok('aucune erreur (téléphone)', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-15T10:00:00', viewport: { width: 1640, height: 900 } }); await page.click('#tab-cuverie'); await w(page, 400); await page.locator('main [role=tab]', { hasText: 'Cartes' }).click(); await w(page, 500);
  ok('5 : Cuverie, Cartes à 1 640 px — la page ne déborde pas', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth), await page.evaluate(() => document.documentElement.scrollWidth));
  await page.click('#tab-params'); await w(page, 300); await page.locator('[data-params-item="listes"]').click(); await w(page, 700); const x = await page.evaluate(async () => { const B = [...document.querySelectorAll('main .liste-champ select, main select')].filter((s) => s.getClientRects().length).slice(0, 25); let n = 0; const mauvais = []; for (const s of B) { s.focus(); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true })); await new Promise((r) => setTimeout(r, 60)); const m = document.querySelector('.liste-menu'); if (!m) continue; n++; m.querySelectorAll('.liste-option').forEach((o) => { if (o.scrollWidth > o.clientWidth + 1) mauvais.push(o.textContent); }); const r = m.getBoundingClientRect(); if (r.right > innerWidth + 1) mauvais.push('hors écran'); s.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true })); await new Promise((r2) => setTimeout(r2, 30)); } return { n, mauvais }; });
  ok('5 : menus des listes — aucune option coupée, rien hors de l’écran', x.n > 0 && !x.mauvais.length, x); ok('aucune erreur (grand écran)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
