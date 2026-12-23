import { open } from './ui.mjs'; import fs from 'fs';
const B = fs.readFileSync(new URL('./fixtures/base-0.162.0-alpha.1-lieux-hygiene.json', import.meta.url), 'utf8');
const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: `localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(B)});` });
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sites"]').click(); await page.waitForTimeout(600);
await page.screenshot({ path: '/tmp/claude-0/s/827905476345/scratchpad/t/v1.png', fullPage: true });
await page.locator('[data-lieu-ajouter=""]').click(); await page.waitForTimeout(400); await page.screenshot({ path: '/tmp/claude-0/s/827905476345/scratchpad/t/v2.png' });
await page.locator('[data-lieu-ajout-choix="element"]').click(); await page.waitForTimeout(400); const L = page.locator('[data-lieu-endroit]'); await L.nth(0).click(); await L.nth(2).click(); await page.waitForTimeout(200); await page.screenshot({ path: '/tmp/claude-0/s/827905476345/scratchpad/t/v3.png' });
console.log(errors); await browser.close();
