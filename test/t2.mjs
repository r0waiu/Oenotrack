import { open } from './ui.mjs';
const SH = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/shots';
const { browser, page, errors } = await open();
await page.click('#tab-trace'); await page.waitForTimeout(300);
await page.locator('main [data-trace-filtre="intrant"]').click(); await page.waitForTimeout(250); // 0.48.0-alpha.1 : filtres en pastilles de la recherche (0.28.0-alpha.1 : « Toutes les étapes » d'abord)
await page.locator('main input[role=combobox]').first().click(); await page.locator('main [role=option]').first().click(); await page.waitForTimeout(400);
await page.screenshot({ path: SH + '/trace-intrant.png', fullPage: true });
console.log(await page.$eval('main', (m) => m.innerText.slice(0, 600).replace(/\n/g, ' | ')));
await page.click('main [data-trace-filtre="cru"]'); await page.waitForTimeout(300);
await page.screenshot({ path: SH + '/trace-cru.png' });
await page.click('text=Échelle des crus'); await page.waitForTimeout(400);
console.log(await page.$eval('main', (m) => m.innerText.slice(0, 400).replace(/\n/g, ' | ')));
await page.click('#tab-trace'); await page.click('main button:has-text("🖨 Rapports imprimables")'); await page.click('[data-rapport-trace-ouvrir]'); await page.waitForTimeout(300); // 0.14.0-alpha.1 : rapports dans la Traçabilité ; 0.129.0-alpha.1 : rapport de traçabilité modulaire (« Composer un rapport… »)
await page.click('text=Tout cocher'); await page.click('text=/Aperçu du rapport/'); await page.waitForTimeout(500);
await page.screenshot({ path: SH + '/report.png' });
await page.emulateMedia({ media: 'print' }); await page.screenshot({ path: SH + '/report-print.png' }); await page.emulateMedia({ media: 'screen' });
console.log('ERREURS:', errors.join('\n') || 'aucune'); await browser.close();
