// 0.64.0-alpha.1 : lots de cuve automatiques — réglage dans Paramètres › Codification (vue d'ensemble), mélange annoncé dans le
// formulaire d'un transfert vers une cuve déjà remplie, lot de cuve réuni (code gardé, pastille de la fiche du lot), anglais, téléphone.
// Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const PREP = () => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || ''));
  [1, 2].forEach((i) => d.contenants.push({ ...JSON.parse(JSON.stringify(c0)), id: `cx${i}`, nom: `Cuve test ${i}`, volMax: 20000 }));
  const rep = (code, cid, vol) => opSave(d, { type: 'reprise', date: '2026-11-02', contenantId: cid, volL: vol, lotSpec: { code, designation: code, millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: { pm: 100 }, crus: {} } });
  rep('VT127-A', 'cx1', 900); rep('VT127-B', 'cx2', 80); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last();
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  const carte = page.locator('[data-cuve-auto-reglage]');
  ok('Paramètres › Codification › Vue d’ensemble : réglage « Lots de cuve automatiques », décoché', (await carte.count()) === 1 && !(await carte.locator('[data-cuve-auto] input').isChecked()) && /Désactivé/.test(await txt(carte)));
  await carte.locator('[data-cuve-auto] input').check(); await page.waitForTimeout(400); let d = await db();
  ok('… coché : réglage enregistré, seuil du lot minoritaire proposé (10 %), avis « aucune règle » (code d’Œnotrack)', d.settings.lotsCuveAuto && d.settings.lotsCuveAuto.actif === true && (await carte.locator('[data-cuve-auto-seuil]').inputValue()) === '10' && (await page.locator('[data-cuve-auto-sans-regle]').count()) === 1);
  await page.screenshot({ path: `${SC}/shots/t127-reglage.png` });
  // transfert de VT127-B (80 L) dans la cuve de VT127-A (900 L)
  await page.click('#tab-cuverie'); await page.waitForTimeout(400);
  await page.locator('main [role=tab]', { hasText: /^Lots$/ }).click(); await page.waitForTimeout(300);
  const row = page.locator('main tbody tr').filter({ hasText: 'VT127-B' }).first(); await row.locator('[data-lot-menu]').click(); await page.waitForTimeout(300);
  await page.locator('[data-ctxmenu] [role=menuitem]', { hasText: /^\W*Transfert\s*$/ }).first().click(); await page.waitForTimeout(500);
  const dest = ov().getByPlaceholder('Destination…'); await dest.click(); await dest.fill('Cuve test 1'); await page.waitForTimeout(200);
  await ov().locator('[role=option]', { hasText: 'Cuve test 1' }).first().click(); await page.waitForTimeout(400);
  const vol = ov().getByLabel(/Volume repris/).first(); if (!(await vol.inputValue())) { await vol.fill('0,8'); await page.waitForTimeout(300); }
  await page.waitForTimeout(800);
  const av = ov().locator('[data-reunion-cuve]'); // 0.70.0-alpha.1 : encadré « Lot obtenu en destination »
  ok('formulaire : mélange annoncé avant l’enregistrement (case « Réunir en un seul lot » cochée, code du majoritaire gardé)', (await av.count()) === 1 && /Cuve test 1/.test(await txt(av)) && /VT127-A/.test(await txt(av)) && (await av.locator('[data-reunion-cand="cx1"][data-reunion-mode="garde"][data-reunion-coche="1"]').count()) === 1, (await av.count()) ? await txt(av) : await txt(ov()));
  ok('… pas d’avertissement « contient déjà un autre lot »', !/contient déjà un autre lot/.test(await txt(ov())));
  await page.screenshot({ path: `${SC}/shots/t127-formulaire.png` });
  await ov().locator('.sheet-f button.btn-primary').last().click(); await page.waitForTimeout(700); d = await db();
  const auto = d.ops.find((o) => o.cuveAuto); const lot = auto && d.lots.find((l) => l.id === auto.lotId);
  ok('… validé : réunion en lot de cuve enregistrée (assemblage lié au transfert), lot VT127-A gardé', !!auto && auto.type === 'assemblage' && auto.sousType === 'lot_cuve' && lot && lot.code === 'VT127-A' && auto.cuveAuto.mode === 'garde');
  await page.locator('main tbody tr').filter({ hasText: 'VT127-A' }).first().locator('td').first().click(); await page.waitForTimeout(600);
  const chip = ov().locator('[data-lot-cuve-auto]');
  ok('fiche du lot : pastille « Lot de cuve réuni automatiquement », opération d’origine, code gardé', (await chip.count()) === 1 && /réuni automatiquement/.test(await txt(chip)) && /Code gardé/.test(await txt(chip)), (await chip.count()) ? await txt(chip) : '');
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais, téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  const t = await txt(page.locator('[data-cuve-auto-reglage]'));
  ok('anglais, téléphone : réglage traduit, sans débordement', /Automatic tank lots/.test(t) && /Immediately combine/.test(t) && (await largeur(page)) <= 390, t.slice(0, 200));
  ok('anglais : aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t127)');
process.exitCode = ko ? 1 : 0;
