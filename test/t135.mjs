// 0.72.0-alpha.2 : ranger un contenant dans une zone — « ＋ Zone » au-dessus du plan sans le déverrouiller, « 📍 Ranger dans une zone »
// du menu « ⋯ » et de la fiche du contenant (zone créée sur place, « Hors zone », nom obligatoire), plusieurs contenants depuis la
// sélection multiple ; anglais au téléphone
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 1300 } });
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Cuverie d’Épernay' }).click(); await page.waitForTimeout(400);
  await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300);
  // 1. « ＋ Zone » visible sans déverrouiller le plan
  const plus = page.locator('[data-zones-filtre="site1"] [data-zone-nouvelle]');
  ok('1 : « ＋ Zone » au-dessus du plan, plan verrouillé', (await plus.count()) === 1 && (await page.locator('button', { hasText: '🔓 Modifier le plan' }).count()) === 1);
  await plus.click(); await page.waitForTimeout(400); let f = ov(page);
  await f.locator('input').first().fill('Quai T135');
  ok('1 : fiche « Nouvelle zone du plan » avec les contenants à cocher', (await f.locator('[data-zone-contenants]').count()) === 1);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  ok('1 : 0.162 — zone créée dans Paramètres › Lieux, retour proposé', (await page.locator('[data-lieux]').count()) === 1); await page.locator('[data-lieux-retour] button').click(); await page.waitForTimeout(500);
  let d = await db(page); const quai = d.sites[0].zones.find((z) => z.label === 'Quai T135');
  ok('1 : zone créée (vide, automatique), pastille dans le filtre', !!quai && (await page.locator(`[data-zone-filtre="${quai.id}"]`).count()) === 1, JSON.stringify(quai));
  // 2. menu « ⋯ » d'un contenant → ranger
  const c1 = d.contenants.find((c) => c.siteId === 'site1' && c.statut !== 'archive' && !c.zoneId);
  await page.locator(`[data-plan-menu="${c1.id}"]`).click(); await page.waitForTimeout(400);
  const mi = page.locator(`[data-ctxmenu="${c1.id}"] [data-menu-zone]`);
  ok('2 : menu « ⋯ » — « Ranger dans une zone… »', (await mi.count()) === 1 && /Ranger dans une zone…/.test(await mi.innerText()));
  await mi.click(); await page.waitForTimeout(500); f = ov(page);
  ok('2 : fenêtre « Ranger dans une zone » — contenant nommé, zones du site, « Hors zone », « ＋ Nouvelle zone »', /Ranger dans une zone/.test(await f.innerText()) && (await f.locator('[data-zone-ranger-conts]').innerText()).includes(c1.nom) && (await f.locator(`[data-zone-ranger="${quai.id}"]`).count()) === 1 && (await f.locator('[data-zone-ranger="aucune"]').count()) === 1 && (await f.locator('[data-zone-ranger-nouvelle]').count()) === 1);
  await f.locator(`[data-zone-ranger="${quai.id}"]`).click(); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  d = await db(page);
  ok('2 : contenant rangé dans la zone, encadré autour de lui', d.contenants.find((c) => c.id === c1.id).zoneId === quai.id && d.sites[0].zones.find((z) => z.id === quai.id).mode === 'auto' && (await page.locator('.overlay').count()) === 0);
  { const zb = await page.locator(`[data-zone="${quai.id}"]`).boundingBox(); const tb = await page.locator('.pitem', { hasText: c1.nom }).first().boundingBox();
    ok('2 : sur le plan, le contenant est dans l’encadré de la zone', zb && tb && tb.x >= zb.x - 1 && tb.y >= zb.y - 1 && tb.x + tb.width <= zb.x + zb.width + 1 && tb.y + tb.height <= zb.y + zb.height + 1, JSON.stringify([zb, tb])); }
  // 3. fiche du contenant : zone affichée, « 📍 Changer » → hors zone
  await page.locator('.pitem', { hasText: c1.nom }).first().click(); await page.waitForTimeout(600); f = ov(page);
  ok('3 : fiche — zone affichée avec « 📍 Changer »', (await f.locator('[data-cont-zone]').innerText()) === 'Quai T135' && /📍 Changer/.test(await f.locator('[data-cont-zone-changer]').innerText()));
  await f.locator('[data-cont-zone-changer]').click(); await page.waitForTimeout(500); f = ov(page);
  ok('3 : zone actuelle cochée', (await f.locator(`[data-zone-ranger="${quai.id}"]`).getAttribute('aria-checked')) === 'true');
  await f.locator('[data-zone-ranger="aucune"]').click(); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  d = await db(page); f = ov(page);
  ok('3 : « Hors zone » → zone retirée, la fiche l’affiche', d.contenants.find((c) => c.id === c1.id).zoneId === 'aucune' && !(await f.locator('[data-cont-zone]').count()) && /Hors zone/.test(await f.locator('[data-cont-zone-changer]').locator('..').innerText()) && /Ranger dans une zone/.test(await f.locator('[data-cont-zone-changer]').innerText()));
  // 4. nouvelle zone créée sur place (nom obligatoire)
  await f.locator('[data-cont-zone-changer]').click(); await page.waitForTimeout(500); f = ov(page);
  await f.locator('[data-zone-ranger-nouvelle]').click(); await page.waitForTimeout(200);
  await page.waitForTimeout(400); f = ov(page); ok('4 : 0.162 — « ＋ Nouvelle zone » ouvre Paramètres › Lieux, le contenant déjà coché', /Nouvelle zone du plan/.test(await f.innerText()) && await f.locator(`[data-zone-cont="${c1.id}"] input`).isChecked());
  await f.locator('input').first().fill('Chai T135'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  await page.locator('[data-lieux-retour] button').click(); await page.waitForTimeout(500);
  d = await db(page); const chai = d.sites[0].zones.find((z) => z.label === 'Chai T135');
  ok('4 : zone créée sur place, le contenant y est rangé', !!chai && d.contenants.find((c) => c.id === c1.id).zoneId === chai.id && (await page.locator('[data-zones-filtre]').count()) === 1);
  // 5. plusieurs contenants depuis la sélection multiple
  const deux = d.contenants.filter((c) => c.siteId === 'site1' && c.statut !== 'archive' && !c.zoneId && c.id !== c1.id).slice(0, 2);
  await page.locator('button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300);
  for (const c of deux) { await page.locator('.pitem', { hasText: c.nom }).first().click(); await page.waitForTimeout(200); }
  const zb = page.locator('[data-selbar] [data-selbar-zone]');
  ok('5 : barre de sélection — « 📍 Ranger dans une zone »', (await zb.count()) === 1 && !(await zb.isDisabled()));
  await zb.click(); await page.waitForTimeout(500); f = ov(page);
  ok('5 : les deux contenants listés', (await f.locator('[data-zone-ranger-conts] .chip').count()) === 2);
  await f.locator(`[data-zone-ranger="${quai.id}"]`).click(); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  d = await db(page);
  ok('5 : les deux contenants rangés dans la zone ; pastille du filtre à jour', deux.every((c) => d.contenants.find((x) => x.id === c.id).zoneId === quai.id) && /· 2/.test(await page.locator(`[data-zone-filtre="${quai.id}"]`).innerText()));
  await page.locator('[data-selbar] button', { hasText: 'Terminer' }).click(); await page.waitForTimeout(300);
  // 6. plan déverrouillé : un seul « ＋ Zone » (celui de la barre)
  await page.locator('button', { hasText: '🔓 Modifier le plan' }).click(); await page.waitForTimeout(300);
  ok('6 : plan déverrouillé — le « ＋ Zone » du filtre laisse place à celui de la barre', (await page.locator('[data-zone-nouvelle]').count()) === 0 && (await page.locator('button', { hasText: '＋ Zone' }).count()) === 1);
  await page.locator('button', { hasText: '🔒 Verrouiller le plan' }).click(); await page.waitForTimeout(300);
  ok('aucune erreur de page', !errors.length, errors.join(' | '));
  await browser.close();
}
// 7. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn').nth(1).click(); await page.waitForTimeout(400);
  const d = await db(page); const c = d.contenants.find((x) => x.siteId === 'site1' && x.statut !== 'archive');
  ok('7 : « ＋ Area » au-dessus des contenants', /＋ Area/.test(await page.locator('[data-zone-nouvelle]').first().innerText()));
  await page.locator(`[data-plan-menu="${c.id}"], [data-tank-menu="${c.id}"], [aria-label="Operations on ${c.nom}"]`).first().click().catch(() => {}); await page.waitForTimeout(400);
  if (!(await page.locator('[data-menu-zone]').count())) { await page.locator('.dots').first().click(); await page.waitForTimeout(400); }
  ok('7 : menu traduit — « Put in an area… »', /Put in an area…/.test(await page.locator('[data-menu-zone]').first().innerText()));
  await page.locator('[data-menu-zone]').first().click(); await page.waitForTimeout(500);
  const tx = await ov(page).innerText();
  ok('7 : fenêtre traduite, aucun reste de français', /Put in an area/.test(tx) && /Outside any area/.test(tx) && /＋ New area/.test(tx) && !/Ranger|Hors zone|Nouvelle zone|Contenant\(s\)/.test(tx), tx.slice(0, 400));
  ok('7 : téléphone — sans débordement horizontal', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  ok('aucune erreur de page (anglais)', !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t135 : ranger des contenants dans une zone)');
process.exit(ko ? 1 : 0);
