// 0.153.0-alpha.1 : marques reliées d'office — base avec des marques saisies avant la 0.151 (sans fiche) : à l'ouverture chaque marque a sa
// fiche, plus de « sans fiche » ni de « Pas reliée à un fournisseur » ; « ⋯ › Relier à une autre fiche… » et « Retirer la marque » ; anglais
// au téléphone. Données fictives (base de test 0.153.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.153.0-alpha.1-marques-anciennes.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t230')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t230', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const SN = 'Sucrerie du Nord (fictif)';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false) });
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(600);
  await page.locator('[data-fd-fiche-ouvrir="fo17"]').click(); await page.waitForTimeout(600);
  const fiche = page.locator('[data-fd-fiche="fo17"]'); const bS = fiche.locator(`[data-fd-marque-bloc="${SN}"]`); const bI = fiche.locator('[data-fd-marque-bloc="IOC"]');
  const t0 = await txt(fiche.locator('[data-fd-marques]'));
  ok('1. Compas : deux marques, sans « sans fiche » ni « Pas reliée à un fournisseur » ni « Créer la fiche »', (await bS.count()) === 1 && (await bI.count()) === 1 && !/sans fiche|Pas reliée|Créer la fiche|reliée à/.test(t0) && (await fiche.locator('[data-fd-marque-creer]').count()) === 0, t0);
  await bS.locator('> summary').click(); await page.waitForTimeout(300);
  ok('1. bloc déplié : « Ouvrir la fiche de la marque », documents de la marque, plus de liste de liaison', (await bS.locator(`[data-fd-marque-ouvrir="${SN}"]`).count()) === 1 && /Ouvrir la fiche de la marque/.test(await txt(bS)) && (await bS.locator('select').count()) === 0);
  // 2. « ⋯ » : relier à une autre fiche
  await bS.locator(`[data-fd-marque-menu="${SN}"]`).click(); await page.waitForTimeout(300);
  ok('2. « ⋯ » : « Relier à une autre fiche… » et « Retirer la marque »', (await page.locator(`[data-fd-marque-relier="${SN}"]`).count()) === 1 && (await page.locator(`[data-fd-marque-retirer="${SN}"]`).count()) === 1);
  await page.locator(`[data-fd-marque-relier="${SN}"]`).click(); await page.waitForTimeout(400);
  const sel = page.locator(`select[data-fd-marque-lien="${SN}"]`);
  ok('2. fenêtre « Relier la marque » : fiche actuelle choisie (la fiche de la marque)', (await sel.count()) === 1 && /\(marque\)/.test(await sel.locator('option:checked').innerText()));
  await sel.selectOption('fo16'); await page.waitForTimeout(600); let d = await db(page);
  ok('2. reliée à IOC : lien gardé, fenêtre refermée, « reliée à IOC » dans le résumé', d.fournisseurs.find((x) => x.id === 'fo17').marques.find((m) => m.nom === SN).fournisseurId === 'fo16' && (await sel.count()) === 0 && /reliée à IOC/.test(await txt(bS.locator('> summary'))));
  // 3. retirer
  await bI.locator('> summary').click(); await page.waitForTimeout(200); await bI.locator('[data-fd-marque-menu="IOC"]').click(); await page.waitForTimeout(200); await page.locator('[data-fd-marque-retirer="IOC"]').click(); await page.waitForTimeout(500); d = await db(page);
  ok('3. « Retirer la marque » : IOC retirée de Compas', !d.fournisseurs.find((x) => x.id === 'fo17').marques.some((m) => m.nom === 'IOC'));
  await page.screenshot({ path: SC + '/shots/t230-marques.png' });
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await page.click('#tab-hygiene'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: /Suppliers/ }).first().click(); await page.waitForTimeout(600);
  await page.locator('[data-fd-fiche-ouvrir="fh-1t230hxycq7yk"]').click(); await page.waitForTimeout(600);
  const b = page.locator('[data-fd-marque-bloc="Détergents Martin (fictif)"]');
  ok('4. hygiène, anglais au téléphone : marque reprise sans mention « sans fiche »', (await b.count()) === 1 && !/no record|sans fiche|Not linked/.test(await txt(b.locator('> summary'))), await txt(b));
  await b.locator('> summary').click(); await page.waitForTimeout(300); await b.locator('[data-fd-marque-menu]').click(); await page.waitForTimeout(300);
  ok('4. « ⋯ » en anglais : « Link to another record… », « Remove the brand »', /Link to another record/.test(await txt(page.locator('[role=menu]'))) && /Remove the brand/.test(await txt(page.locator('[role=menu]'))));
  await page.screenshot({ path: SC + '/shots/t230-tel-en.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t230 : tout passe'); process.exit(ko ? 1 : 0);
