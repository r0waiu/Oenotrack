// 0.86.0-alpha.1 : icônes d'Œnotrack — police bicolore dessinée pour Œnotrack (tools/icones-interface.py) à la place des emoji et symboles :
// police réellement utilisée à l'écran (CDP), palettes selon la charte et le mode (page, bandeau, boutons pleins), icônes propres des modules
// dans le menu, emoji avec sélecteur de variante, rapport et PDF (icônes dessinées en vecteurs), téléphone, anglais. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
// polices utilisées pour le texte d'un nœud (CDP)
async function polices(ctx, page, sel) {
  const cdp = await ctx.newCDPSession(page); await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
  const { root } = await cdp.send('DOM.getDocument', { depth: -1 });
  const { nodeId } = await cdp.send('DOM.querySelector', { nodeId: root.nodeId, selector: sel });
  if (!nodeId) return null;
  const r = await cdp.send('CSS.getPlatformFontsForNode', { nodeId }); await cdp.detach();
  return r.fonts.map((f) => f.familyName);
}
const palette = (page, sel) => page.evaluate((s) => { const e = s ? document.querySelector(s) : document.documentElement; return e ? getComputedStyle(e).fontPalette : null; }, sel);
{
  const { browser, page, errors, ctx } = await open({ viewport: { width: 1500, height: 950 } });
  // police d'icônes réellement utilisée (bouton « ＋ Opération » du menu, « ⋯ » de l'en-tête)
  await page.evaluate(() => { const d = document.createElement('p'); d.id = 'zz-ic'; d.textContent = '🖨 Imprimer ⚠️ ✓ → 🍇'; document.querySelector('main').prepend(d); });
  await page.waitForTimeout(300);
  const fIc = await polices(ctx, page, '#zz-ic');
  ok('écran : les symboles d’un texte sont dessinés par la police OeIcones (emoji, « ⚠️ » avec sélecteur de variante, coche, flèche), le reste par la police de la charte', !!fIc && fIc.includes('OeIcones') && fIc.some((f) => f !== 'OeIcones'), fIc);
  const fOp = await polices(ctx, page, '[data-menu-lateral] [data-nouvelle-op-global]');
  ok('… « ＋ Opération » du menu latéral : signe ＋ redessiné', !!fOp && fOp.includes('OeIcones'), fOp);
  const fOrd = await page.evaluate(() => document.fonts.check("16px OeIcones", '🖨'));
  ok('… police chargée et disponible (document.fonts)', fOrd);
  // icônes propres des modules dans le menu (zone privée U+E001…)
  const ic = await page.locator('[data-menu-lateral] #tab-cuverie .menu-lat-ic').getAttribute('data-ic');
  const icCave = await page.locator('[data-menu-lateral] #tab-cave .menu-lat-ic').getAttribute('data-ic');
  ok('menu : icônes propres de la Cuverie (cuve) et de la Cave (voûte et bouteilles sur lattes)', ic === '' && icCave === '', [ic, icCave]);
  // palettes selon la charte et le mode
  ok('palette des icônes de la charte de base (clair) à la racine ; bouton plein et bandeau : leurs palettes', (await palette(page)) === '--oei-oenotrack-light' && (await palette(page, '.btn-primary')) === '--oei-oenotrack-light-plein' && (await palette(page, '.topbar')) === '--oei-oenotrack-light-bande', [await palette(page), await palette(page, '.btn-primary'), await palette(page, '.topbar')]);
  await page.evaluate(() => document.documentElement.setAttribute('data-charte', 'terroirs')); await page.waitForTimeout(150);
  ok('… autre charte : sa palette (accent de la charte)', (await palette(page)) === '--oei-terroirs-light', await palette(page));
  await page.evaluate(() => { document.documentElement.setAttribute('data-charte', 'oenotrack'); document.documentElement.setAttribute('data-mode', 'dark'); }); await page.waitForTimeout(150);
  ok('… mode sombre : palette sombre', (await palette(page)) === '--oei-oenotrack-dark', await palette(page));
  await page.evaluate(() => document.documentElement.setAttribute('data-mode', 'light')); await page.waitForTimeout(150);
  await page.screenshot({ path: SC + '/shots/t152-menu.png', clip: { x: 0, y: 120, width: 760, height: 620 } });
  // rapport (papier blanc) : palette de la charte de base ; PDF avec les icônes en vecteurs
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'zz-rap'; d.className = 'report'; d.style.cssText = 'width:640px'; d.innerHTML = '<h2>🍇 Vignoble → Parcelles</h2><p>🖨 Imprimer · ✓ Valider · ⚠️ Attention · ⬇ Exporter (CSV) ·  Cuve</p>'; document.querySelector('main').prepend(d); });
  ok('rapport : palette de la charte de base (papier blanc)', (await palette(page, '#zz-rap')) === '--oei-oenotrack-light');
  const r = await page.evaluate(async () => {
    const el = document.getElementById('zz-rap'); const avec = await htmlToPdf([{ el }], { title: 'essai' });
    const p = el.querySelector('p'); p.textContent = 'Imprimer · Valider · Attention · Exporter (CSV) · Cuve'; el.querySelector('h2').textContent = 'Vignoble Parcelles';
    const sans = await htmlToPdf([{ el }], { title: 'essai' }); return { avec: avec.length, sans: sans.length, morceaux: JSON.stringify(pdfMorceaux('🖨Imprimer')) };
  });
  ok('PDF : les icônes y sont dessinées en vecteurs (fichier plus lourd qu’avec le même texte sans icônes) ; une icône collée au texte est séparée', r.avec > r.sans + 1500 && r.morceaux === JSON.stringify([[0, 2, 0x1F5A8], [2, 10, 0]]), r);
  ok('aucune erreur (bureau)', errors.length === 0, errors); await browser.close();
}
{ // téléphone : barre du bas et menu des modules avec les icônes redessinées, aucune page plus large que l'écran
  const { browser, page, errors, ctx } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  const fB = await polices(ctx, page, '[data-barre-basse-item="operation"] .bb-ic');
  const icB = await page.locator('[data-barre-basse-item="cuverie"] .bb-ic').innerText();
  ok('téléphone : « ＋ Opération » de la barre du bas redessiné ; Cuverie avec l’icône propre de la cuve', icB.startsWith('\uE001') && !!fB && fB.includes('OeIcones'), [icB, fB]);
  await page.locator('[data-barre-basse-item="menu"]').click(); await page.waitForTimeout(400);
  await page.screenshot({ path: SC + '/shots/t152-telephone-menu.png' });
  const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok('… menu des modules ouvert, aucune page plus large que l’écran', large);
  ok('aucune erreur (téléphone)', errors.length === 0, errors); await browser.close();
}
{ // anglais : les icônes ne dépendent pas de la langue
  const { browser, page, errors, ctx } = await open({ init: { content: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" }, viewport: { width: 1500, height: 950 } });
  await page.waitForTimeout(400);
  const fOp = await polices(ctx, page, '[data-menu-lateral] [data-nouvelle-op-global]');
  ok('anglais : « ＋ Operation » avec le signe redessiné', /Operation/.test(await page.locator('[data-menu-lateral] [data-nouvelle-op-global]').innerText()) && !!fOp && fOp.includes('OeIcones'), fOp);
  ok('aucune erreur (anglais)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t152)'); process.exitCode = ko ? 1 : 0;
