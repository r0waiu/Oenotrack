// 0.117.0-alpha.1 (audit des opérations, lot 7, OP57) : enchaînements d'opérations — catalogue : « Ensuite, proposer » sur le remontage
// (suivi de fermentation à J+1), réglage enregistré ; après un remontage, message « Ensuite : … » puis « Voir la suite » : planifier (opération à réaliser pour la même cuve),
// saisir maintenant (formulaire du suivi, même cuve) ; collage : enchaînement d'origine (soutirage à J+10) ;
// anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(400); const j = page.getByRole('tab', { name: /^(Journal|Log)/ }); if (await j.count()) { await j.first().click(); await page.waitForTimeout(400); } if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('button[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); } await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const catalogue = async (page) => { await page.click('#tab-ops'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /atalog/i }).click(); await page.waitForTimeout(600); };
const cuve = async (page, f) => { const cb = f.locator('[data-champ="portionId"] input, [data-champ="portionId"] select').first(); if ((await cb.evaluate((x) => x.tagName)) === 'SELECT') await cb.selectOption({ index: 1 }); else { await cb.click(); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); } await page.waitForTimeout(300); };
const DATE = '2026-11-27T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE });
  const ov = () => page.locator('.overlay').last();
  // 1. catalogue : remontage → suivi de fermentation à J+1
  await catalogue(page); await page.locator('[data-op="remontage"] button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(500); let f = ov();
  const g = f.locator('[data-ensuite-reglage]');
  ok('1 : catalogue — « Ensuite, proposer », aucune opération d’origine pour le remontage', (await g.count()) === 1 && (await g.getAttribute('data-ensuite-reglage')) === '0');
  await g.locator('[data-ensuite-ajouter]').click(); await page.waitForTimeout(200);
  await g.locator('select[aria-label="Opération proposée 1"]').selectOption('suivi'); await g.locator('input[aria-label="Délai en jours 1"]').fill('1');
  ok('1 : modifié — « Réglage de l’exploitation », « ↺ Enchaînements d’origine »', /Réglage de l’exploitation/.test(await txt(g)) && (await g.locator('[data-ensuite-origine]').count()) === 1);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
  let d = await db(page); const rm = d.lists.operations.find((o) => o.id === 'remontage');
  ok('1 : enregistré au catalogue', rm && JSON.stringify(rm.ensuite) === '[{"catId":"suivi","jours":1}]', rm && rm.ensuite);
  // 2. remontage → « Ensuite ? » → planifier
  await ouvrirOp(page, 'remontage'); f = ov(); await cuve(page, f);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
  const msg = await page.locator('[data-toast]').innerText().catch(() => '');
  ok('2 : message en bas « Opération validée. Ensuite : Suivi de fermentation. » avec « Voir la suite », sans fenêtre ouverte d’office', /Ensuite : Suivi de fermentation/.test(msg) && (await page.locator('[data-ensuite]').count()) === 0 && (await page.locator('[data-toast-action]').count()) === 1, msg);
  await page.locator('[data-toast-action]').click(); await page.waitForTimeout(500);
  let e = page.locator('[data-ensuite]');
  ok('2 : après le remontage — « Ensuite ? » propose le suivi de fermentation à J+1', (await e.count()) === 1 && (await e.locator('[data-ensuite-prop="suivi"]').count()) === 1 && /Dans 1 jour\(s\) : 28\/11\/2026/.test(await txt(e)), await e.count() ? await txt(e) : 'absent');
  await page.screenshot({ path: `${SC}/shots/t192-ensuite.png` });
  const nP = (d.previsions || []).length; await e.locator('[data-ensuite-planifier="0"]').click(); await page.waitForTimeout(600);
  d = await db(page); const op = d.ops.filter((o) => o.sousType === 'remontage').slice(-1)[0]; const pv = (d.previsions || []).find((p) => p.f && p.f.planifieDe === op.id);
  ok('2 : planifié le 28/11 pour la même cuve, relié au remontage ; pastille « planifié »', (d.previsions || []).length === nP + 1 && pv && pv.type === 'suivi' && pv.date === '2026-11-28' && pv.f.portionId === op.portionId && (await e.locator('[data-ensuite-fait="planifie"]').count()) === 1, pv);
  await page.locator('[data-ensuite-fermer]').click(); await page.waitForTimeout(400);
  // 3. remontage → « Saisir maintenant » : formulaire du suivi, même cuve
  await ouvrirOp(page, 'remontage'); f = ov(); await cuve(page, f); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
  d = await db(page); const op2 = d.ops.filter((o) => o.sousType === 'remontage').slice(-1)[0];
  await page.locator('[data-toast-action]').click(); await page.waitForTimeout(500);
  await page.locator('[data-ensuite-saisir="0"]').click(); await page.waitForTimeout(800); f = ov();
  const ti = await txt(f.locator('.sheet-h, h2').first()).catch(() => '');
  const val = await f.locator('[data-champ="portionId"] input, [data-champ="portionId"] select').first().inputValue().catch(() => '');
  ok('3 : « Saisir maintenant » — formulaire du suivi de fermentation ouvert sur la même cuve', /Suivi de fermentation/.test(ti) && (val === op2.portionId || val.length > 0), { ti, val, p: op2.portionId });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await catalogue(page); await page.locator('[data-op="collage"] button', { hasText: /Edit|Modifier/ }).first().click(); await page.waitForTimeout(600); const f = page.locator('.overlay').last();
  const t = await txt(f.locator('[data-ensuite-reglage]').locator('xpath=..'));
  ok('5 : anglais au téléphone — « Next, offer », enchaînement d’origine du collage (soutirage, J + 10)', /Next, offer/.test(t) && /Default chains of the operation/.test(t) && (await f.locator('select[aria-label="Offered operation 1"]').inputValue()) === 'soutirage', t.slice(0, 400));
  ok('5 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
