// 0.89.0-alpha.1 (audit complet, lot 3 — nombres et langues) : nombres lus et montrés selon la langue. Anglais : « 1,300 » refusé sous le
// champ (milliers ou décimales ?), rien n'est enregistré, « 13.5 » accepté, volumes affichés avec un point décimal, valeur d'une opération
// rouverte montrée avec un point ; allemand : « 1.300 » refusé, « 0,5 » accepté ; français : rien ne change (« 1.3 » = 1,3 hL).
// Données fictives.
import { open, pick } from './ui.mjs';
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const PREP = () => {
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c0 = d.contenants.find((c) => c.statut !== 'archive');
  [1, 2, 3, 4].forEach((i) => d.contenants.push({ ...JSON.parse(JSON.stringify(c0)), id: `c161-${i}`, nom: `Cuve T161-${i}`, volMax: 5000, statut: 'actif' }));
  const r = opSave(d, { type: 'reprise', date: '2026-11-02', contenantId: 'c161-1', volL: 2050, kind: 'vin', lotSpec: { code: 'VB161', designation: 'VB161', millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} } });
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r.ok ? '' : r.msg;
};
const frVisibles = (page) => page.evaluate(() => { const out = []; const w = document.createTreeWalker(document.querySelector('main') || document.body, NodeFilter.SHOW_TEXT); let n; while ((n = w.nextNode())) { const v = n.nodeValue; const p = n.parentElement; if (/\d,\d/.test(v) && p && p.offsetParent !== null && !p.closest('[translate="no"]')) out.push(v.trim().slice(0, 50)); } return out; });
const ouvrirTransfert = async (page, motif, dest) => {
  await page.click('#tab-cuverie'); await page.waitForTimeout(400);
  await page.locator('main [role=tab]', { hasText: /^(Lots|Partien)$/ }).click(); await page.waitForTimeout(300);
  await page.locator('main tbody tr').filter({ hasText: 'VB161' }).first().locator('[data-lot-menu]').click(); await page.waitForTimeout(300);
  await page.locator('[data-ctxmenu] [role=menuitem]', { hasText: motif }).first().click(); await page.waitForTimeout(500);
  const f = page.locator('.overlay').last();
  await pick(page, f.locator('input[placeholder^="Destin"], input[placeholder^="Ziel"]').first(), dest.slice(-6), dest.slice(-6));
  return f;
};
const langue = (lg, tel) => open({ viewport: tel ? { width: 390, height: 844 } : { width: 1440, height: 1200 }, mobile: !!tel, locale: lg === 'en' ? 'en-US' : lg === 'de' ? 'de-DE' : 'fr-FR', date: '2026-11-27T10:00:00', init: `try { localStorage.setItem('oenotrack-langue', '${lg}'); } catch (e) {}` });
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));

// ---- anglais
{
  const { browser, page, errors } = await langue('en');
  const refus = await page.evaluate(PREP); ok('0 : base fictive préparée', !refus, refus);
  await page.reload(); await page.waitForTimeout(1500);
  const f = await ouvrirTransfert(page, /^\W*Transfer\s*$/, 'Cuve T161-2');
  const vol = f.locator('[data-champ="volL"] input').first();
  await vol.fill('1,300'); await vol.blur(); await page.waitForTimeout(300);
  const err = f.locator('[data-champ="volL"] [data-nombre-erreur]');
  ok('anglais : « 1,300 » refusé sous le champ (milliers ou décimales ?), avec les deux lectures', (await err.count()) === 1 && (await err.getAttribute('data-nombre-erreur')) === 'ambigu' && /Ambiguous number/.test(await txt(err)) && /1300/.test(await txt(err)) && /1\.3\b/.test(await txt(err)) && (await vol.getAttribute('aria-invalid')) === 'true', (await err.count()) ? await txt(err) : await txt(f.locator('[data-champ="volL"]')));
  await f.locator('button:has-text("Validate")').first().click(); await page.waitForTimeout(600);
  ok('anglais : « ✓ Validate » avec un nombre ambigu → rien d’enregistré, message traduit', (await db(page)).ops.filter((o) => o.type === 'transfert' && o.destId === 'c161-2').length === 0 && /ambiguous or badly written/i.test(await txt(page.locator('body'))), (await txt(f)).slice(0, 300));
  await vol.fill('13.5'); await vol.blur(); await page.waitForTimeout(300);
  ok('anglais : « 13.5 » accepté, plus de refus', (await f.locator('[data-nombre-erreur]').count()) === 0 && (await vol.getAttribute('aria-invalid')) === null);
  await f.locator('button:has-text("Validate")').first().click(); await page.waitForTimeout(800);
  const op = (await db(page)).ops.find((o) => o.type === 'transfert' && o.destId === 'c161-2');
  ok('anglais : transfert enregistré à 13,5 hL (1 350 L)', !!op && Math.abs(op.volL - 1350) < 0.01, op && op.volL);
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  await page.locator('main [role=tab]', { hasText: /^Lots$/ }).click(); await page.waitForTimeout(400);
  const corps = await txt(page.locator('main'));
  ok('anglais : volumes affichés avec un point décimal, plus de virgule décimale à l’écran', /20\.50 hL/.test(corps) && !/20,50 hL/.test(corps) && (await frVisibles(page)).length === 0, [(await frVisibles(page)).slice(0, 6), await txt(page.locator('main tbody tr').filter({ hasText: 'VB161' }).first())]);
  // opération rouverte : la valeur est montrée avec un point, et relue telle quelle
  await page.click('#tab-ops'); await page.waitForTimeout(600);
  await page.locator('main tbody tr').filter({ hasText: 'VB161' }).filter({ hasText: /Transfer/ }).first().locator('button', { hasText: /Edit|Modify/ }).first().click(); await page.waitForTimeout(600);
  const f2 = page.locator('.overlay').last(); const vol2 = f2.locator('[data-champ="volL"] input').first();
  ok('anglais : opération rouverte — volume montré « 13.5 »', (await vol2.inputValue()) === '13.5', await vol2.inputValue());
  await vol2.fill('1,234.5'); await vol2.blur(); await page.waitForTimeout(200);
  ok('anglais : « 1,234.5 » lu 1 234,5 (aucun refus de forme)', (await f2.locator('[data-nombre-erreur]').count()) === 0);
  await vol2.fill('12,5'); await vol2.blur(); await page.waitForTimeout(200);
  ok('anglais : « 12,5 » (virgule décimale, sans ambiguïté) accepté', (await f2.locator('[data-nombre-erreur]').count()) === 0);
  await vol2.fill('1,23.4'); await vol2.blur(); await page.waitForTimeout(200);
  ok('anglais : « 1,23.4 » refusé (nombre mal écrit, exemple donné)', (await f2.locator('[data-nombre-erreur="forme"]').count()) === 1 && /1234\.5/.test(await txt(f2.locator('[data-nombre-erreur]'))), await txt(f2.locator('[data-champ="volL"]')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  ok('aucune erreur dans la page (anglais)', !errors.length, errors);
  await browser.close();
}
// ---- allemand
{
  const { browser, page, errors } = await langue('de');
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  const f = await ouvrirTransfert(page, /^\W*(Umfüllen)\s*$/, 'Cuve T161-2');
  const vol = f.locator('[data-champ="volL"] input').first();
  await vol.fill('1.300'); await vol.blur(); await page.waitForTimeout(300);
  const err = f.locator('[data-champ="volL"] [data-nombre-erreur]');
  ok('allemand : « 1.300 » refusé (1300 oder 1,3)', (await err.count()) === 1 && /Mehrdeutige Zahl/.test(await txt(err)) && /1300/.test(await txt(err)) && /1,3\b/.test(await txt(err)), (await err.count()) ? await txt(err) : '');
  await vol.fill('0,5'); await vol.blur(); await page.waitForTimeout(300);
  await f.locator('button:has-text("✓")').first().click(); await page.waitForTimeout(800);
  const op = (await db(page)).ops.find((o) => o.type === 'transfert' && o.destId === 'c161-2');
  ok('allemand : « 0,5 » accepté — transfert de 50 L', !!op && Math.abs(op.volL - 50) < 0.01, op && op.volL);
  ok('aucune erreur dans la page (allemand)', !errors.length, errors);
  await browser.close();
}
// ---- français : rien ne change
{
  const { browser, page, errors } = await langue('fr');
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  const f = await ouvrirTransfert(page, /^\W*Transfert\s*$/, 'Cuve T161-2');
  const vol = f.locator('[data-champ="volL"] input').first();
  await vol.fill('1.300'); await vol.blur(); await page.waitForTimeout(300);
  ok('français : « 1.300 » jamais refusé (le point du pavé numérique est une décimale)', (await f.locator('[data-nombre-erreur]').count()) === 0 && (await vol.inputValue()) === '1.300');
  await f.locator('button:has-text("✓ Valider")').first().click(); await page.waitForTimeout(800);
  const op = (await db(page)).ops.find((o) => o.type === 'transfert' && o.destId === 'c161-2');
  ok('français : transfert de 1,3 hL (130 L), comme avant', !!op && Math.abs(op.volL - 130) < 0.01, op && op.volL);
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('main [role=tab]', { hasText: /^Lots$/ }).click(); await page.waitForTimeout(400);
  ok('français : affichage inchangé (virgule décimale)', /20,50 hL/.test(await txt(page.locator('main'))), (await txt(page.locator('main'))).match(/.{60}T161.{120}/g));
  ok('aucune erreur dans la page (français)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt161 : tout passe'); process.exit(ko ? 1 : 0);
