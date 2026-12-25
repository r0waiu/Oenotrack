// Mobile : bouton « Imprimer le plan » + boîte d'impression sans débordement
import { open } from './ui.mjs';
const SH = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/shots';
const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
await page.locator('main [role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300); // 0.58.0-alpha.2 : au téléphone, la Cuverie s'ouvre en cartes
await page.locator('[data-cuverie-outils] > summary').click(); await page.waitForTimeout(200); await page.click('button:has-text("Imprimer le plan")'); await page.waitForTimeout(500);
const ov = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
console.log('débordement :', ov, '| pages :', await page.locator('.overlay .planpage').count());
await page.screenshot({ path: SH + '/m-plan-print.png' });
console.log('ERREURS:', errors.join('\n') || 'aucune'); await browser.close();
