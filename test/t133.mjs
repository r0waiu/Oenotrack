// 0.71.0-alpha.1 : parcelles en complantation — formulaire de la parcelle (case, cépages), liste des parcelles, pesée « en complantation »
// proposée par la parcelle, registre et composition du lot signalés ; fenêtre de confirmation (« Retirer » d'un champ personnalisé, ouverte
// depuis la fiche de pesée) qui répond au clic ; anglais au téléphone
import { open, pick, vignoble } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
{
  const { browser, page, errors } = await open();
  // 1. parcelle en complantation
  await vignoble(page, 'Parcelles'); await page.getByRole('button', { name: '＋ Nouvelle parcelle' }).click(); await page.waitForTimeout(400);
  let f = ov(page); await f.getByPlaceholder('ex. Les Crayères – rang 3').fill('Vieilles vignes T133');
  await pick(page, f.locator('input[aria-label="Cru (village)"]').first(), 'Avize'); await page.waitForTimeout(200);
  await f.locator('label', { hasText: 'Cépage principal' }).locator('select').selectOption('pn').catch(async () => { await pick(page, f.locator('input[aria-label="Cépage principal"]').first(), 'Pinot noir'); });
  ok('1 : case « Complantation » proposée, cépages cachés tant qu’elle n’est pas cochée', (await f.locator('[data-parcelle-cepages]').count()) === 1 && !(await f.locator('[data-parcelle-complantation]').count()));
  await f.locator('[data-parcelle-cepages] input[type=checkbox]').check(); await page.waitForTimeout(200);
  ok('1 : cochée → cépages à choisir, cépage principal déjà compris (verrouillé)', (await f.locator('[data-cpl-cepage="pn"]').isDisabled()) && (await f.locator('[data-cpl-cepage="pn"]').getAttribute('aria-pressed')) === 'true');
  await f.locator('[data-cpl-cepage="pm"]').click(); await f.locator('[data-cpl-cepage="chard"]').click(); await page.waitForTimeout(150);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  let d = await db(page); const pa = (d.parcelles || []).find((p) => p.nom === 'Vieilles vignes T133');
  ok('1 : parcelle enregistrée avec ses trois cépages (principal en premier)', pa && JSON.stringify(pa.cepages) === JSON.stringify(['pn', 'pm', 'chard']) && pa.cepageId === 'pn', JSON.stringify(pa));
  const ligne = page.locator('tr', { hasText: 'Vieilles vignes T133' }).first();
  ok('1 : liste des parcelles — « Complantation (Pinot noir, Meunier, Chardonnay) »', /Complantation \(Pinot noir, Meunier, Chardonnay\)/i.test(await ligne.innerText()), await ligne.innerText());
  // 2. pesée de la parcelle
  await page.click('#tab-pressoir'); await page.waitForTimeout(400); await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500);
  f = ov(page); const parcIn = f.locator('[data-champ="parcelleId"] input').first();
  await pick(page, parcIn, 'Vieilles vignes T133'); await page.waitForTimeout(300);
  const cep = f.locator('[data-pesee-cepage]').first(); const vCep = await cep.inputValue().catch(async () => cep.getAttribute('value'));
  ok('2 : parcelle choisie → cépage « Complantation (…) » proposé et choisi, aide « parts égales »', (await f.locator('[data-pesee-complantation]').count()) === 1 && /complantation/i.test(vCep + (await f.locator('[data-champ="cepageId"]').innerText())), vCep);
  await f.locator('input[aria-label="Poids net"], [data-champ="kg"] input').first().fill('3000'); await page.waitForTimeout(150);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800);
  if (await page.locator('.overlay').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  d = await db(page); const po = (d.ops || []).find((o) => o.type === 'apport' && o.parcelleId === pa.id);
  ok('2 : pesée enregistrée en complantation (liste de la parcelle, principal = Pinot noir)', po && JSON.stringify(po.complantation) === JSON.stringify(['pn', 'pm', 'chard']) && po.cepageId === 'pn', JSON.stringify(po && { c: po.complantation, p: po.cepageId }));
  const regTxt = await page.locator('main').innerText();
  ok('2 : registre des pesées — cépage « Complantation (…) »', /Complantation \(Pinot noir, Meunier, Chardonnay\)/i.test(regTxt));
  // 3. un seul cépage reste possible
  await page.locator('main tr', { hasText: 'Complantation' }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(500);
  f = ov(page); const sel = f.locator('select[data-pesee-cepage]');
  if (await sel.count()) { await sel.selectOption('pm'); await page.waitForTimeout(200); ok('3 : un seul cépage choisi → aide de la complantation retirée', !(await f.locator('[data-pesee-complantation]').count())); }
  else ok('3 : choix du cépage en liste déroulante', false);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  // 4. fenêtre de confirmation ouverte depuis une fiche imbriquée (pesée › Personnaliser le formulaire) : « Retirer » répond au clic
  await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500); await page.locator('[data-personnaliser-pesee]').click(); await page.waitForTimeout(500);
  await ov(page).locator('button', { hasText: '＋ Ajouter un champ' }).click(); await page.waitForTimeout(250);
  await ov(page).locator('input[aria-label="Nom du champ"]').fill('Botrytis T133'); await ov(page).locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(300);
  await ov(page).locator('button[aria-label="Retirer le champ Botrytis T133"]').click(); await page.waitForTimeout(300);
  const okBtn = page.locator('[data-cfm-ok]'); const bx = await okBtn.boundingBox();
  const dessus = await page.evaluate(([x, y]) => { const e = document.elementFromPoint(x, y); return { cfm: !!(e && e.closest('[data-cfm-ok]')), inerte: !!(e && e.closest('[inert]')) }; }, [bx.x + bx.width / 2, bx.y + bx.height / 2]);
  ok('4 : « Retirer » au premier plan, jamais inerte', dessus.cfm && !dessus.inerte, JSON.stringify(dessus));
  // la fiche passe inerte par-dessus (cas des versions publiées avant) : la fenêtre se rend active à son prochain rendu
  await page.evaluate(() => { const c = document.querySelector('[role="alertdialog"]'); for (let n = c; n && n !== document.body; n = n.parentElement) n.setAttribute('inert', ''); });
  await page.mouse.move(bx.x + 2, bx.y + 2); await page.keyboard.press('Shift'); await page.waitForTimeout(100);
  await page.mouse.click(bx.x + bx.width / 2, bx.y + bx.height / 2); await page.waitForTimeout(400);
  ok('4 : clic sur « Retirer » → champ retiré, fenêtre fermée, fiche du formulaire toujours ouverte', !(await page.locator('[data-cfm-ok]').count()) && !(await ov(page).locator('button[aria-label="Retirer le champ Botrytis T133"]').count()) && (await ov(page).locator('button', { hasText: '＋ Ajouter un champ' }).count()) === 1);
  ok('aucune erreur de page', !errors.length, errors.join(' | '));
  await browser.close();
}
// 5. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await vignoble(page, 'Plots').catch(() => vignoble(page)); await page.waitForTimeout(300);
  const tabs = await page.locator('[data-vignoble] [role=tab]').allInnerTexts(); const t5 = tabs.find((x) => /plot/i.test(x)); if (t5) { await page.locator('[data-vignoble] [role=tab]', { hasText: t5 }).first().click(); await page.waitForTimeout(300); }
  await page.locator('button', { hasText: /New plot/i }).first().click(); await page.waitForTimeout(400);
  const f = ov(page); await f.locator('[data-parcelle-cepages] input[type=checkbox]').check(); await page.waitForTimeout(200);
  const tx = await f.locator('[data-parcelle-cepages]').innerText();
  ok('5 : anglais — case et aide traduites, aucun reste de français', /Complantation: several grape varieties in this plot/.test(tx) && /equal shares/.test(tx) && !/plusieurs cépages|parts égales/.test(tx), tx);
  ok('5 : téléphone — fiche sans débordement horizontal', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  ok('aucune erreur de page (anglais)', !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t133 : complantation, fenêtre de confirmation)');
process.exit(ko ? 1 : 0);
