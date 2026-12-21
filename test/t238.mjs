// 0.158.0-alpha.1 : listes de choix homogènes — menu d'Œnotrack à la place de la liste native (souris, clavier, toucher), groupes et
// précisions, saisie libre avec la liste complète et « Utiliser « … » » ; anglais au téléphone. Base de test 0.158.0-alpha.1 (fictive).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.158.0-alpha.1-listes.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t238')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t238', '1'); }`;
const params = async (page, id) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator(`[data-params-item="${id}"]`).first().click(); await page.waitForTimeout(400); };
const menu = (page) => page.locator('.liste-menu');
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: init(false) });
  await params(page, 'entreprise');
  const champ = page.locator('[data-section="operateurs"] [data-liste]').first(); const natif = champ.locator('select.liste-natif');
  ok('1. liste « Opérateur de cet appareil » : champ d’Œnotrack, liste native gardée dans la page (invisible)', (await champ.count()) === 1 && (await natif.count()) === 1 && (await natif.evaluate((s) => getComputedStyle(s).opacity)) === '0');
  await champ.click(); await page.waitForTimeout(250);
  const nOpt = await menu(page).locator('[data-liste-option]').count(); const nNat = await natif.locator('option').count();
  ok('1. clic : menu d’Œnotrack avec toutes les options', (await menu(page).count()) === 1 && nOpt === nNat && nOpt > 2, [nOpt, nNat]);
  await menu(page).locator('[data-liste-option]').nth(1).click(); await page.waitForTimeout(300);
  const v1 = await natif.inputValue();
  ok('1. option choisie : valeur de la liste changée, menu refermé, nom affiché dans le champ', !!v1 && (await menu(page).count()) === 0 && (await txt(champ.locator('.liste-valeur'))) === (await natif.locator(`option[value="${v1}"]`).innerText()).trim());
  // 2. clavier
  await natif.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200);
  ok('2. clavier : Entrée ouvre le menu, l’option en cours est marquée', (await menu(page).count()) === 1 && !!(await natif.getAttribute('aria-activedescendant')));
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  const v2 = await natif.inputValue();
  ok('2. ↓ puis Entrée : option suivante choisie', v2 && v2 !== v1 && (await menu(page).count()) === 0, [v1, v2]);
  await page.keyboard.press('ArrowDown'); await page.waitForTimeout(150); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('2. Échap referme le menu sans rien changer', (await menu(page).count()) === 0 && (await natif.inputValue()) === v2);
  // 3. saisie libre : fonction de l’opérateur
  await page.locator('[data-section="operateurs"] table tbody tr', { hasText: 'Morel' }).first().getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(400);
  const F = page.locator('.overlay').last(); const fct = F.locator('input[aria-label="Fonction"]');
  ok('3. fonction tapée hors de la liste gardée telle quelle', (await fct.inputValue()) === 'Responsable des liqueurs (fictif)');
  await F.locator('[data-combo-libre] [data-combo-fleche]').click(); await page.waitForTimeout(250);
  ok('3. flèche : toute la liste des fonctions, sans effacer le texte', (await F.locator('[data-combo-libre] [role=option]').count()) >= 5 && (await fct.inputValue()) === 'Responsable des liqueurs (fictif)');
  await fct.fill('Maître de chai adjoint'); await page.waitForTimeout(250);
  ok('3. texte hors de la liste : « Utiliser « Maître de chai adjoint » »', (await txt(F.locator('[data-combo-utiliser]'))) === 'Utiliser « Maître de chai adjoint »');
  await F.locator('[data-combo-utiliser]').click(); await page.waitForTimeout(200);
  await F.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(500);
  const o = (await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')))).operateurs.find((x) => x.nom === 'Morel');
  ok('3. enregistré tel que tapé', o && o.fonction === 'Maître de chai adjoint', o);
  // 4. liste dans une fiche : groupe « Interdits ici », Échap ne ferme que le menu
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Journal d’hygiène/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-hyg-tout-voir]').click(); await page.waitForTimeout(300);
  await page.locator('[data-hyg-carte="contenant:ct30"]').click(); await page.waitForTimeout(500);
  const H = page.locator('.overlay').last(); const prod = H.locator('[data-liste]:has(select[aria-label="Produit 1"])');
  await prod.click(); await page.waitForTimeout(250);
  ok('4. produits : groupe « Interdits ici » dans le menu', /Interdits ici/i.test(await txt(menu(page))) && (await menu(page).locator('.combo-g').count()) >= 1);
  await menu(page).locator('[data-liste-option]', { hasText: 'Soude' }).first().click(); await page.waitForTimeout(300);
  ok('4. option du groupe choisie (soude)', (await prod.locator('select').inputValue()) === 'ph319');
  await prod.click(); await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  ok('4. Échap : menu refermé, la fiche reste ouverte', (await menu(page).count()) === 0 && (await page.locator('.overlay').count()) >= 1);
  await page.screenshot({ path: SC + '/shots/t238-fiche.png' });
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await params(page, 'entreprise');
  const champ = page.locator('[data-section="operateurs"] [data-liste]').first();
  await champ.tap(); await page.waitForTimeout(300);
  const h = await menu(page).locator('[data-liste-option]').first().evaluate((li) => li.getBoundingClientRect().height);
  ok('5. téléphone : menu d’Œnotrack, lignes d’au moins 44 px', (await menu(page).count()) === 1 && h >= 44, h);
  const b = await menu(page).evaluate((m) => { const r = m.getBoundingClientRect(); return [r.left, r.right, window.innerWidth]; });
  ok('5. menu dans l’écran', b[0] >= 0 && b[1] <= b[2] + 1, b);
  await menu(page).locator('[data-liste-option]').nth(1).tap(); await page.waitForTimeout(300);
  ok('5. option choisie au toucher', (await menu(page).count()) === 0 && !!(await champ.locator('select').inputValue()));
  await page.locator('[data-section="operateurs"] table tbody tr, [data-section="operateurs"] .tbl-cartes > *', { hasText: 'Morel' }).first().getByRole('button', { name: /Edit|Modify|Modifier/ }).first().click(); await page.waitForTimeout(400);
  const F = page.locator('.overlay').last(); await F.locator('input[aria-label="Fonction"], input[aria-label="Function"], input[aria-label="Role"]').first().fill('Bottling lead'); await page.waitForTimeout(250);
  ok('5. anglais : « Use “Bottling lead” »', (await txt(F.locator('[data-combo-utiliser]'))) === 'Use “Bottling lead”', await txt(F.locator('[data-combo-utiliser]')));
  ok('5. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t238-tel-en.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t238 : tout est bon'); process.exit(ko ? 1 : 0);
