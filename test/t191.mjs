// 0.116.0-alpha.1 (audit des opérations, lot 7, OP53) : champs conditionnels — froid : champ ajouté « Méthode de refroidissement » (liste),
// « Durée de stabulation » (nombre, obligatoire) affiché seulement si la méthode est « stabulation », « Température » seulement si la méthode
// est l'une de « groupe froid, échangeur » ; champs cachés et montrés selon la saisie, champ caché jamais exigé, champ affiché refusé vide
// sous le champ, enregistré ; éditeur : résumé « Affiché si … », pastille « conditionnel » ; anglais au téléphone. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(400); const j = page.getByRole('tab', { name: /^(Journal|Log)/ }); if (await j.count()) { await j.first().click(); await page.waitForTimeout(400); } if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('button[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); } await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const DATE = '2026-11-27T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE });
  const ov = () => page.locator('.overlay').last();
  await ouvrirOp(page, 'froid'); let f = ov();
  await f.getByRole('button', { name: /Personnaliser ce formulaire/ }).click(); await page.waitForTimeout(600); let e = ov();
  // champ « Méthode de refroidissement »
  await e.getByRole('button', { name: '＋ Ajouter un champ' }).click(); await page.waitForTimeout(400); let c = ov();
  await c.locator('input[aria-label="Nom du champ"]').fill('Méthode de refroidissement'); await c.locator('select[aria-label="Type de champ"]').selectOption('liste');
  await c.locator('textarea[aria-label="Choix proposés"]').fill('groupe froid\néchangeur\nstabulation');
  await c.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  // champ « Durée de stabulation » conditionnel
  e = ov(); await e.getByRole('button', { name: '＋ Ajouter un champ' }).click(); await page.waitForTimeout(400); c = ov();
  await c.locator('input[aria-label="Nom du champ"]').fill('Durée de stabulation'); await c.locator('select[aria-label="Type de champ"]').selectOption('nombre'); await c.getByText('Obligatoire pour valider').click();
  await c.locator('[data-fc-ajouter]').selectOption('champ'); await page.waitForTimeout(200);
  await c.locator('select[aria-label="Champ de la condition 1"]').selectOption({ label: 'Méthode de refroidissement' }); await c.locator('select[aria-label="Test de la condition 1"]').selectOption('egal');
  await c.locator('select[aria-label="Valeur de la condition 1"]').selectOption('stabulation'); await page.waitForTimeout(200);
  const res = await txt(c.locator('[data-fc-texte]'));
  ok('1 : éditeur — résumé « Affiché si Méthode de refroidissement est égal à stabulation »', /Affiché si Méthode de refroidissement est égal à stabulation/.test(res), res);
  await c.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  // Température : seulement si la méthode est groupe froid ou échangeur
  e = ov(); await e.locator('[data-fe-champ="tempC"] button[aria-label^="Détails"]').click(); await page.waitForTimeout(300);
  const fc = e.locator('[data-fc-editeur="tempC"]'); await fc.locator('[data-fc-ajouter]').selectOption('champ'); await page.waitForTimeout(200);
  await fc.locator('select[aria-label="Champ de la condition 1"]').selectOption({ label: 'Méthode de refroidissement' }); await fc.locator('select[aria-label="Test de la condition 1"]').selectOption('parmi'); await page.waitForTimeout(200);
  await fc.locator('[data-fc-valeur="groupe froid"]').click(); await fc.locator('[data-fc-valeur="échangeur"]').click(); await page.waitForTimeout(200);
  ok('1 : pastille « conditionnel » sur Température', (await e.locator('[data-fe-conditionnel="tempC"]').count()) === 1);
  await e.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800);
  let d = await db(page); const fr = (d.formulaires || []).find((x) => x.id === 'froid'); const cs = fr && fr.perso.find((p) => p.label === 'Durée de stabulation'); const cm = fr && fr.perso.find((p) => p.label === 'Méthode de refroidissement');
  ok('1 : enregistré — conditions sur le champ ajouté et sur Température (copie gardée à part)', cs && cs.si && cs.si.conditions[0].cle === `perso:${cm.id}` && fr.champs.tempC.si.conditions[0].test === 'parmi' && fr.conditions && fr.conditions.tempC, fr);
  // 2. saisie
  f = ov(); const tA = async () => (await f.locator('input[aria-label="Température (°C)"], [data-champ="tempC"]').count()) > 0; const dA = async () => (await f.locator(`[data-champ-perso="${cs.id}"]`).count()) > 0;
  const v0 = [await tA(), await dA()];
  await f.locator(`[data-champ-perso="${cm.id}"] select`).selectOption('échangeur'); await page.waitForTimeout(250); const v1 = [await tA(), await dA()];
  await f.locator(`[data-champ-perso="${cm.id}"] select`).selectOption('stabulation'); await page.waitForTimeout(250); const v2 = [await tA(), await dA()];
  ok('2 : méthode vide → Température et Durée cachées ; échangeur → Température seule ; stabulation → Durée seule', JSON.stringify([v0, v1, v2]) === '[[false,false],[true,false],[false,true]]', [v0, v1, v2]);
  { const cb = f.locator('[data-champ="portionId"] input, [data-champ="portionId"] select').first(); if ((await cb.evaluate((x) => x.tagName)) === 'SELECT') await cb.selectOption({ index: 1 }); else { await cb.click(); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); } await page.waitForTimeout(300); }
  const n0 = d.ops.length; await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); d = await db(page);
  ok('2 : Durée affichée et obligatoire, vide → refusée sous le champ, rien d’enregistré', d.ops.length === n0 && (await f.locator(`[data-champ-perso="${cs.id}"] [aria-invalid="true"], [data-champ-perso="${cs.id}"] .champ-erreur`).count()) >= 1);
  await f.locator(`[data-champ-perso="${cs.id}"] input`).fill('18'); await page.screenshot({ path: `${SC}/shots/t191-froid.png` });
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800); d = await db(page);
  const op = d.ops.filter((o) => o.type === 'froid').slice(-1)[0];
  ok('2 : enregistré avec la méthode et la durée', d.ops.length === n0 + 1 && (op.champs || []).some((x) => x.label === 'Durée de stabulation' && x.valeur === 18) && (op.champs || []).some((x) => x.valeur === 'stabulation'), op && op.champs);
  // 3. échangeur : la durée cachée n'est jamais exigée
  await ouvrirOp(page, 'froid'); f = ov();
  { const cb = f.locator('[data-champ="portionId"] input, [data-champ="portionId"] select').first(); if ((await cb.evaluate((x) => x.tagName)) === 'SELECT') await cb.selectOption({ index: 1 }); else { await cb.click(); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); } await page.waitForTimeout(300); }
  await f.locator(`[data-champ-perso="${cm.id}"] select`).selectOption('échangeur'); await page.waitForTimeout(200);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800); d = await db(page);
  ok('3 : échangeur — enregistré sans la durée (champ caché, jamais exigé)', d.ops.length === n0 + 2);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await ouvrirOp(page, 'froid'); let f = page.locator('.overlay').last();
  await f.locator('button', { hasText: /Customise this form/ }).first().click(); await page.waitForTimeout(600); const e = page.locator('.overlay').last();
  await e.locator('[data-fe-champ="tempC"] button[aria-label^="Det"], [data-fe-champ="tempC"] button[aria-expanded]').first().click(); await page.waitForTimeout(300);
  const t = await txt(e.locator('[data-fc-editeur="tempC"]'));
  ok('4 : anglais au téléphone — « Show only if… », « Always shown. »', /Show only if/.test(t) && /Always shown/.test(t) && !/Afficher seulement/.test(t), t.slice(0, 300));
  ok('4 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${SC}/shots/t191-anglais.png` });
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
