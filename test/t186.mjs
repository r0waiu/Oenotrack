// 0.111.0-alpha.1 (fin de l'étude des liqueurs) : Paramètres › Calculs œnologiques › « Liqueurs : valeurs proposées » (refus sous le
// champ, enregistrement) ; valeurs reprises dans la fonte d'une liqueur d'expédition au MCR ; « Mention visée » au dégorgement ; fiche de
// fonte imprimable ; section « Liqueurs » du bilan matière ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const DATE = '2026-12-14T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  // 1. réglages de l'équipe
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="calculs"]').click(); await page.waitForTimeout(600);
  const carte = page.locator('[data-liqueurs-reglages]');
  ok('1 : carte des liqueurs : MCR 844, expédition 600, brut 9 (milieu des teneurs qui donnent « Brut »)', /844/.test(await txt(carte.locator('[data-liq-reglage="mcrTeneurGL"]'))) && /600/.test(await txt(carte.locator('[data-liq-reglage="titreExpGL"]'))) && /\b9\b/.test(await txt(carte.locator('[data-liq-dosage="brut"]'))), await txt(carte));
  await carte.locator('[data-liqueurs-reglages-modifier]').click(); await page.waitForTimeout(400);
  await ov().locator('[data-liq-dosage-champ="brut"]').fill('6'); await ov().locator('[data-liq-reglage-champ="mcrTeneurGL"]').fill('830'); await page.waitForTimeout(200);
  await ov().locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(500);
  ok('2 : brut à 6 g/L refusé sous son champ (6 g/L = « Extra brut ») ; rien d’enregistré', /6,1 à 11,9 g\/L/.test(await txt(ov().locator('[data-champ="dosage:brut"]'))) && !(await db()).settings.liqueurs, await txt(ov().locator('[data-champ="dosage:brut"]')));
  await ov().locator('[data-liq-dosage-champ="brut"]').fill('8'); await page.waitForTimeout(200); await ov().locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(600);
  let S = (await db()).settings.liqueurs || {};
  ok('3 : réglages enregistrés pour l’équipe (MCR 830, brut 8, autres doses d’origine)', S.mcrTeneurGL === 830 && S.titreExpGL === 600 && S.dosages && S.dosages.brut === 8 && S.dosages.sec === 24.5 && /830/.test(await txt(carte.locator('[data-liq-reglage="mcrTeneurGL"]'))), S);
  // 2. fonte d'une liqueur d'expédition au MCR : sucres du MCR réglés
  await page.click('#tab-degorgement'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Liqueurs d’expédition/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-liqueur-exp-nouvelle]').click(); await page.waitForTimeout(500);
  const F = ov().locator('[data-liqueur-fonte]'); await ov().getByLabel('Volume préparé (hL)').fill('1'); await F.locator('[data-liqueur-base]').selectOption('mcr'); await page.waitForTimeout(500);
  ok('4 : MCR à 830 g/L proposé : 100 L à 600 g/L → 0,72 hL de MCR', (await F.locator('[data-liqueur-mcr-teneur]').inputValue()) === '830' && /0,72 hL/.test(await txt(F.locator('[data-liqueur-mcr]'))), [await F.locator('[data-liqueur-mcr-teneur]').inputValue(), await txt(F.locator('[data-liqueur-mcr]'))]);
  await ov().getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(300);
  // 3. dégorgement : mention visée → dosage réglé
  await page.getByRole('tab', { name: /^Dégorger/ }).click(); await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Nouveau dégorgement/ }).click(); await page.waitForTimeout(500);
  const Fd = ov(); await Fd.locator('[data-deg-mention-visee]').selectOption('brut'); await page.waitForTimeout(300);
  ok('5 : « Mention visée » Brut → dosage 8 g/L (réglage de l’équipe) et aide', (await Fd.getByLabel('Dosage (g/L)').inputValue()) === '8' && /Dosage proposé : 8 g\/L \(de 6,1 à 11,9 g\/L\)/.test(await txt(Fd.locator('[data-deg-mention-visee-bloc]'))), [await Fd.getByLabel('Dosage (g/L)').inputValue(), await txt(Fd.locator('[data-deg-mention-visee-bloc]'))]);
  await Fd.locator('[data-deg-mention-visee]').selectOption('demi_sec'); await page.waitForTimeout(300);
  ok('5 : Demi-sec → 41 g/L', (await Fd.getByLabel('Dosage (g/L)').inputValue()) === '41');
  await Fd.getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(300);
  // 4. fiche de fonte imprimable (liqueur de tirage du jeu d'exemple)
  await page.click('#tab-tirage'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Préparer/ }).click(); await page.waitForTimeout(400);
  const b = page.locator('[data-liqueurs-tirage] [data-fiche-fonte-ouvrir]').first();
  ok('6 : « 🖨 Fiche » sur chaque liqueur de tirage', (await page.locator('[data-liqueurs-tirage] [data-fiche-fonte-ouvrir]').count()) >= 1);
  await b.click(); await page.waitForTimeout(600);
  const fi = ov().locator('[data-fiche-fonte]'); const tf = await txt(fi);
  ok('7 : fiche de fonte : recette et quantités, ingrédients et lots, signatures de l’opérateur et du vérificateur', (await fi.count()) === 1 && /Fiche de fonte — /.test(tf) && /Recette et quantités/.test(tf) && /Volume de liqueur préparé/.test(tf) && /Ingrédients et lots/.test(tf) && (await fi.locator("[data-fiche-fonte-lots] tbody tr").count()) >= 1 && /Vérificateur/.test(tf) && (await fi.locator('[data-fiche-fonte-signatures] tr').count()) === 3, tf.slice(0, 700));
  ok('7 : boutons d’impression et de PDF', (await ov().getByRole('button', { name: /Imprimer|PDF/ }).count()) >= 1);
  await page.screenshot({ path: `${SC}/shots/t186-fiche-fonte.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. bilan des liqueurs
  await page.click('#tab-registres'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /Bilan matière/ }).click(); await page.waitForTimeout(700);
  const bl = page.locator('[data-bilan-liqueurs]'); const tb = await txt(bl);
  ok('8 : bilan matière : section « Liqueurs » à part (stock au début, fontes, versées, vidées, stock à la fin)', (await bl.count()) === 1 && Number(await bl.getAttribute('data-bilan-liqueurs')) >= 1 && /Stock de liqueurs au début/.test(tb) && /Versée au tirage/.test(tb) && /Stock de liqueurs à la fin/.test(tb), tb.slice(0, 500));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="calculs"]').click(); await page.waitForTimeout(600);
  const t = await txt(page.locator('[data-liqueurs-reglages]').locator('xpath=..'));
  ok('9 : anglais au téléphone : réglages des liqueurs traduits', /Liqueurs: suggested values/.test(t) && /Suggested RCGM sugars/.test(t) && !/valeurs proposées|Sucres du MCR/.test(t), t.slice(0, 500));
  ok('9 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.click('#tab-registres'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /balance/i }).first().click(); await page.waitForTimeout(700);
  const tb = await txt(page.locator('[data-bilan-liqueurs]').locator('xpath=ancestor::section[1]'));
  ok('10 : anglais : bilan des liqueurs traduit', /Opening liqueur stock/.test(tb) && /Closing liqueur stock/.test(tb) && !/Stock de liqueurs/.test(tb), tb.slice(0, 400));
  ok('erreurs de la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t186 : tout est passé'); process.exit(ko ? 1 : 0);
