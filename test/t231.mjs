// 0.154.0-alpha.1 : fabricant relié à la fiche de sa marque ; marques rangées sous leur revendeur — base de test 0.154.0-alpha.1 (données
// fictives) : liste des fournisseurs en arbre (marques sous Csgv, repli, ligne d'une marque qui ouvre sa fiche, plus de ligne à part pour une
// marque), fabricant d'un produit choisi dans la liste ou tapé (fiche créée, marque ajoutée chez le fournisseur), anglais au téléphone.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.154.0-alpha.1-fabricants.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t231')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t231', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const idM = 'fo-1gzed8iiaarj8'; // fiche de la marque « Martin Œnologie (fictif) »
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false) });
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(700);
  const tops = await page.locator('tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir]').evaluateAll((L) => L.map((x) => x.getAttribute('data-fd-fiche-ouvrir')));
  ok('1. liste : la marque Martin Œnologie n’est plus une ligne à part ; les fournisseurs restent', !tops.includes(idM) && ['fo14', 'fo15', 'fo16', 'fo17', 'fo18'].every((x) => tops.includes(x)), tops);
  const enf = page.locator('tr[data-fd-ligne-revendeur="fo18"]');
  ok('1. sous Csgv : ses deux marques (IOC, Martin Œnologie), pastille « marque » pour la fiche de marque', (await enf.count()) === 2 && (await page.locator(`tr[data-fd-ligne-revendeur="fo18"][data-fd-ligne-marque="${idM}"] [data-fd-est-marque]`).count()) === 1, await enf.allInnerTexts());
  ok('1. Csgv a son bouton de repli (déplié)', (await page.locator('[data-fd-replier="fo18"]').getAttribute('aria-expanded')) === 'true');
  await page.locator('[data-fd-replier="fo18"]').click(); await page.waitForTimeout(300);
  ok('2. replié : plus de marques sous Csgv, celles d’O2C restent', (await page.locator('tr[data-fd-ligne-revendeur="fo18"]').count()) === 0 && (await page.locator('tr[data-fd-ligne-revendeur="fo15"]').count()) === 1);
  await page.locator('[data-fd-replier="fo18"]').click(); await page.waitForTimeout(300);
  await page.locator(`tr[data-fd-ligne-revendeur="fo18"][data-fd-ligne-marque="${idM}"]`).locator('td').first().click(); await page.waitForTimeout(600);
  ok('3. clic sur la ligne d’une marque : fiche de la marque', (await page.locator(`[data-fd-fiche="${idM}"]`).count()) === 1 && /Fiche de la marque/.test(await txt(page.locator('.sheet').last())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.screenshot({ path: SC + '/shots/t231-liste.png' });
  // 4. fabricant d'un produit
  await page.locator('[role=tab]', { hasText: 'Produits & règles' }).first().click(); await page.waitForTimeout(500);
  await page.locator('tr', { hasText: 'Tanins œnologiques' }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700);
  ok('4. tanins (Compas) : fabricant relié à la fiche de la marque à l’ouverture', (await page.locator(`[data-fd-fabricant-fiche="${idM}"]`).count()) === 1 && /Fiche de la marque/.test(await txt(page.locator('[data-fd-fabricant-fiche]'))));
  ok('4. documents de la marque comptés pour le produit (titre « Documents du fournisseur et de la marque »)', /Documents du fournisseur et de la marque/.test(await txt(page.locator('[data-fd-docs-produit]'))), await txt(page.locator('[data-fd-docs-produit]')));
  const champ = page.locator('input[data-fd-fabricant]').first(); const combo = champ.locator('xpath=..');
  await champ.click(); await champ.press('ArrowDown'); await page.waitForTimeout(200);
  ok('5. le champ propose les marques et les fournisseurs', (await combo.locator('[role=option]').count()) >= 6);
  await champ.fill('Tonnellerie Fictive'); await page.waitForTimeout(300);
  ok('5. nom inconnu : « Nouvelle marque : sa fiche sera créée… »', /Nouvelle marque/.test(await txt(combo.locator('xpath=..'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.locator('.sheet').last().locator('button.btn-primary').last().click(); await page.waitForTimeout(800);
  const d = await db(page); const p = d.produits.find((x) => x.id === 'pr47'); const f = d.fournisseurs.find((x) => x.id === p.fabricantId);
  ok('6. enregistré : fiche de la marque créée, produit relié, marque ajoutée chez Compas', f && f.marque === true && f.nom === 'Tonnellerie Fictive' && d.fournisseurs.find((x) => x.id === 'fo17').marques.some((m) => m.fournisseurId === f.id), { p, f });
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(600);
  ok('6. dans la liste : la nouvelle marque sous Compas, pas en ligne à part', f && (await page.locator(`tr[data-fd-ligne-revendeur="fo17"][data-fd-ligne-marque="${f.id}"]`).count()) === 1 && (await page.locator(`tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir="${f && f.id}"]`).count()) === 0);
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await page.click('#tab-intrants'); await page.waitForTimeout(700);
  await page.locator('[role=tab]', { hasText: /Suppliers/i }).first().click(); await page.waitForTimeout(700);
  ok('7. anglais au téléphone : marques sous Csgv, bouton « Fold the brands of Csgv »', (await page.locator('tr[data-fd-ligne-revendeur="fo18"], [data-fd-ligne-revendeur="fo18"]').count()) >= 1 && /Fold the brands of Csgv/.test(await page.locator('[data-fd-replier="fo18"]').getAttribute('aria-label')));
  ok('7. pastille « brand » traduite', /brand/i.test(await txt(page.locator(`[data-fd-est-marque="${idM}"]`))));
  ok('7. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t231-tel-en.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t231 : tout passe'); process.exit(ko ? 1 : 0);
