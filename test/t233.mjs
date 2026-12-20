// 0.155.0-alpha.1 : fiche d'une marque ou d'un fournisseur — tableau de ses produits (achetés chez lui ou de sa marque) avec le revendeur,
// produit et revendeur ouverts d'un clic ; case « C'est aussi une marque » d'un fournisseur ; anglais au téléphone. Base de test
// 0.155.0-alpha.1 (données fictives : IOC est aussi sa marque).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.155.0-alpha.1-propre-marque.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t233')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t233', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const idM = 'fo-1gzed8iiaarj8'; // fiche de la marque « Martin Œnologie (fictif) »
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false) });
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(700);
  await page.locator(`tr[data-fd-ligne-revendeur="fo18"][data-fd-ligne-marque="${idM}"] td`).first().click(); await page.waitForTimeout(700);
  const P = page.locator(`[data-fd-fiche="${idM}"] [data-fd-produits-fiche]`);
  ok('1. fiche de la marque : ses deux produits, achetés chez Compas et chez Csgv, marqués de sa marque', (await P.getAttribute('data-fd-produits-fiche')) === '2'
    && /Tanins œnologiques/.test(await txt(P)) && /Terre de diatomées/.test(await txt(P)) && (await P.locator('[data-fd-produit-revendeur="fo17"]').count()) === 1 && (await P.locator('[data-fd-produit-de-marque]').count()) === 2, await txt(P));
  await P.locator('[data-fd-produit-revendeur="fo17"]').click(); await page.waitForTimeout(600);
  ok('2. clic sur le revendeur : fiche de Compas ouverte par-dessus', (await page.locator('[data-fd-fiche="fo17"]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await P.locator('[data-fd-produit-fiche="pr51"] td').first().click(); await page.waitForTimeout(700);
  ok('3. clic sur un produit : sa fiche s’ouvre (fabricant relié à la marque)', (await page.locator(`[data-fd-fabricant-fiche="${idM}"]`).count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 4. IOC, aussi sa marque
  await page.locator('tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir="fo16"]').click(); await page.waitForTimeout(700);
  const F = page.locator('.sheet').last();
  ok('4. IOC : « Fournisseur et marque », case cochée, produits achetés chez lui et sa marque achetée chez Csgv', /Fournisseur et marque/.test(await txt(F)) && (await page.locator('[data-fd-aussi-marque="oui"]').count()) === 1
    && (await F.locator('[data-fd-produit-fiche="pr50"] [data-fd-produit-revendeur="fo18"]').count()) === 1 && (await F.locator('[data-fd-produit-fiche="pr43"] [data-fd-produit-chez]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. Sofralab devient sa propre marque
  await page.locator('tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir="fo14"]').click(); await page.waitForTimeout(700);
  ok('5. Sofralab : case décochée, ses produits sans marque', (await page.locator('[data-fd-aussi-marque="non"]').count()) === 1 && (await page.locator('[data-fd-fiche="fo14"] [data-fd-produit-de-marque]').count()) === 0);
  await page.locator('[data-fd-aussi-marque] input').check(); await page.waitForTimeout(600); let d = await db(page); const f = d.fournisseurs.find((x) => x.id === 'fo14');
  ok('5. cochée : fournisseur et marque, ses produits (sans autre fabricant) de sa marque', f.marque === true && f.direct === true && (await page.locator('[data-fd-aussi-marque="oui"]').count()) === 1 && (await page.locator('[data-fd-fiche="fo14"] [data-fd-produit-de-marque]').count()) >= 1);
  await page.locator('[data-fd-aussi-marque] input').uncheck(); await page.waitForTimeout(600); d = await db(page);
  ok('5. décochée : redevient un fournisseur ordinaire', !('marque' in d.fournisseurs.find((x) => x.id === 'fo14')));
  await page.screenshot({ path: SC + '/shots/t233-fiche.png' });
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await page.click('#tab-intrants'); await page.waitForTimeout(700);
  await page.locator('[role=tab]', { hasText: /Suppliers/i }).first().click(); await page.waitForTimeout(700);
  await page.locator('tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir="fo16"], .tbl-cartes [data-fd-fiche-ouvrir="fo16"]').first().click(); await page.waitForTimeout(700);
  const F = page.locator('.sheet').last();
  ok('6. anglais au téléphone : « It is also a brand », « Bought from », « Brand (manufacturer) »', /It is also a brand/.test(await txt(F)) && /Bought from/i.test(await txt(F)) && /Brand \(manufacturer\)/i.test(await txt(F)), (await txt(F)).slice(0, 300));
  ok('6. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t233-tel-en.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t233 : tout passe'); process.exit(ko ? 1 : 0);
