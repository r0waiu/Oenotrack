// 0.144.0-alpha.1 : contenants à compartiments (belon, citerne, cuve à étages) — plan (dessinés dans leur cadre, touchables), fiche d'un
// compartiment et de son cadre, menu du cadre, cartes, liste rangée, sélection multiple, formulaire (création, refus sous le champ, contenant
// plein), plan imprimé, anglais, téléphone. Données fictives (base de test 0.144.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.144.0-alpha.1-compartiments.json', import.meta.url), 'utf8');
const F = JSON.parse(fx); const nomC = (n) => F.contenants.find((c) => c.nom === n); const B = nomC('Belon fictif B'); const Ci = nomC('Citerne fictive C'); const Cu = nomC('Cuve fictive à étages');
const kB = F.contenants.filter((c) => c.compDe === B.id).sort((a, b) => a.compRang - b.compRang);
const init = `if (!localStorage.getItem('t221')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t221', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = (page) => page.locator('.sheet').last();
const cuverie = async (page, sub) => { await page.locator('#tab-cuverie').click(); await page.waitForTimeout(400); const s = page.locator('.sitebar button', { hasText: 'Tous les sites' }); if (await s.count()) { await s.click(); await page.waitForTimeout(300); } if (sub) { await page.locator('[role=tab]', { hasText: sub }).first().click(); await page.waitForTimeout(400); } };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1000 }, init });
  await cuverie(page, 'Plan de cave');
  ok('1. plan : trois contenants à compartiments, sept compartiments dessinés dedans ; aucun compartiment dessiné seul', (await page.locator('[data-plan-cadre]').count()) === 3 && (await page.locator('[data-plan-comp]').count()) === 7 && (await page.locator(`[data-plan-menu="${kB[0].id}"]`).count()) === 0 && (await page.locator(`[data-plan-cadre="${B.id}"] [data-plan-comp]`).count()) === 3);
  const pi = page.locator('.pitem', { has: page.locator(`[data-plan-cadre="${B.id}"]`) });
  ok('1. … volume du cadre = vin de ses compartiments ; « 3 compartiments »', /5,00 \/ 26,00 hL/.test(await txt(pi)) && /3 compartiments/.test(await txt(pi)), await txt(pi));
  await page.locator(`[data-plan-comp="${kB[0].id}"]`).scrollIntoViewIfNeeded(); await pi.screenshot({ path: SC + '/shots/t221-plan.png' });
  await page.locator(`[data-plan-comp="${kB[0].id}"]`).click(); await page.waitForTimeout(500); let f = ov(page);
  ok('2. toucher un compartiment : sa fiche (« Compartiment 1 de « Belon fictif B » »), son lot, ni zone ni « Masquer du plan »', /Belon fictif B · 1/.test(await txt(f.locator('h2, .sheet-title, [class*=title]').first())) && /Compartiment 1 de « Belon fictif B »/.test(await txt(f.locator('[data-cont-cadre]'))) && (await f.locator('[data-cont-plan-changer]').count()) === 0 && (await f.locator('[data-cont-zone-changer]').count()) === 0, await txt(f.locator('[data-cont-cadre]')));
  await f.locator('[data-cont-cadre-ouvrir]').click(); await page.waitForTimeout(500); f = ov(page);
  ok('2. … « Ouvrir le contenant » : fiche du cadre avec ses trois compartiments (volume, barème)', (await f.locator(`[data-cont-comps="3"]`).count()) === 1 && /Belon fictif B · 2/.test(await txt(f.locator('[data-cont-comps]'))), await txt(f.locator('[data-cont-comps]')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator(`[data-plan-menu="${B.id}"]`).click(); await page.waitForTimeout(400);
  const m = page.locator('[data-ctxmenu-cadre]');
  ok('3. menu « ⋯ » du cadre : ses compartiments (pas d’opérations sur le cadre)', (await m.count()) === 1 && (await m.locator('[data-ctx-comp]').count()) === 3 && !/Recevoir un transfert/.test(await txt(m)), await txt(m));
  await m.locator(`[data-ctx-comp="${kB[1].id}"]`).click(); await page.waitForTimeout(400);
  ok('3. … un compartiment du menu : son propre menu (réception, transfert), sans « Masquer du plan »', (await page.locator(`[data-ctxmenu="${kB[1].id}"]`).count()) === 1 && /Recevoir un transfert/.test(await txt(page.locator('[data-ctxmenu]'))) && (await page.locator('[data-ctxmenu] [data-menu-plan]').count()) === 0);
  await page.locator('[data-ctxmenu]').getByText('Recevoir un transfert / soutirage').click(); await page.waitForTimeout(700); f = ov(page);
  const dest = await f.locator('[data-champ="destId"] input, [data-champ="destId"] select').first().evaluate((e) => e.value || '').catch(() => '');
  ok('3. … « Recevoir un transfert » ouvre le transfert vers ce compartiment', /Belon fictif B · 2/.test(dest) || /Belon fictif B · 2/.test(await txt(f)), dest);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); if (await page.locator('.cfm, [data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click().catch(() => null); await page.waitForTimeout(300); }
  // sélection multiple : un compartiment touché seul ; le cadre touché = tous ses compartiments
  await page.locator('[data-vg="selection-multiple"]').click(); await page.waitForTimeout(300);
  await page.locator(`[data-plan-comp="${kB[2].id}"]`).click(); await page.waitForTimeout(300);
  ok('4. sélection multiple : un compartiment se choisit seul', (await page.locator(`[data-plan-comp="${kB[2].id}"][aria-pressed="true"]`).count()) === 1 && (await page.locator(`[data-plan-comp="${kB[0].id}"][aria-pressed="true"]`).count()) === 0);
  await page.locator(`[data-plan-menu="${Cu.id}"]`).count(); const cu = page.locator('.pitem', { has: page.locator(`[data-plan-cadre="${Cu.id}"]`) }).locator('.pname'); await cu.click(); await page.waitForTimeout(300);
  ok('4. … toucher le cadre choisit tous ses compartiments', (await page.locator(`[data-plan-cadre="${Cu.id}"] [data-plan-comp][aria-pressed="true"]`).count()) === 2);
  await page.locator('[data-vg="selection-multiple"]').click(); await page.waitForTimeout(300);
  // cartes et liste
  await cuverie(page, 'Cartes');
  ok('5. cartes : une ligne par compartiment sous son cadre ; aucun compartiment n’a sa propre carte', (await page.locator(`[data-carte-comps="3"]`).count()) === 1 && (await page.locator('[data-carte-comp]').count()) === 7 && (await page.locator(`[data-carte-menu="${kB[0].id}"]`).count()) === 0 && /Compartiment 1/.test(await txt(page.locator(`[data-carte-comp="${kB[0].id}"]`))));
  await page.locator(`[data-carte-comp-menu="${kB[0].id}"]`).click(); await page.waitForTimeout(300);
  ok('5. … « ⋯ » d’une ligne : menu du compartiment', (await page.locator(`[data-ctxmenu="${kB[0].id}"]`).count()) === 1); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await cuverie(page, 'Contenants (liste)');
  await page.waitForSelector('[data-liste-comp]'); const noms = await page.locator('tbody tr').evaluateAll((L) => L.map((r) => ((r.querySelector('td b') || {}).innerText || '').trim()));
  const iB = noms.findIndex((n) => /^Belon fictif B$/.test(n));
  ok('6. liste : les compartiments rangés sous leur contenant (↳)', (await page.locator('[data-liste-comp]').count()) === 7 && iB >= 0 && /Belon fictif B · 1/.test(noms[iB + 1]) && /Belon fictif B · 3/.test(noms[iB + 3]), noms.slice(iB, iB + 4));
  // formulaire : création, refus sous le champ
  await page.locator('[data-vg="cuverie-nouveau"]').click(); await page.waitForTimeout(400); f = ov(page);
  await f.getByLabel('Nom (unique)').fill('Citerne T221'); const cb = f.getByRole('combobox', { name: /Type/ }); await cb.click(); await cb.fill('Citerne'); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await f.locator('[data-comp-case] input').check(); await page.waitForTimeout(300);
  ok('7. formulaire : deux compartiments proposés, noms tirés du contenant ; capacité = somme', (await f.locator('[data-comp-ligne]').count()) === 2 && (await f.locator('[data-comp-nom="0"]').inputValue()) === 'Citerne T221 · 1' && (await f.locator('[data-cont-cap-somme]').count()) === 1);
  await f.locator('[data-comp-vol="0"]').fill('30'); await f.getByRole('button', { name: /Enregistrer/ }).click(); await page.waitForTimeout(500);
  ok('7. … capacité manquante : refus sous le compartiment 2, rien d’enregistré', /Compartiment 2 : capacité supérieure à 0 L obligatoire/.test(await txt(f)) && (await f.locator('[data-champ="comps.1.volMax"] .champ-erreur, [data-champ="comps.1.volMax"] [aria-invalid="true"]').count()) >= 1 && !(await db(page)).contenants.some((c) => c.nom === 'Citerne T221'), await txt(f.locator('[data-sheet-erreur]')));
  await f.locator('[data-comp-vol="1"]').fill('20'); await f.locator('[data-comp-ajouter]').click(); await f.locator('[data-comp-nom="2"]').fill('Arrière'); await f.locator('[data-comp-vol="2"]').fill('10');
  ok('7. … « ＋ Compartiment », total affiché', /Capacité totale : 60,00 hL/.test(await txt(f.locator('[data-comp-total]'))), await txt(f.locator('[data-comp-total]')));
  await f.getByRole('button', { name: /Enregistrer/ }).click(); await page.waitForTimeout(600);
  let d = await db(page); const T = d.contenants.find((c) => c.nom === 'Citerne T221'); const TK = d.contenants.filter((c) => T && c.compDe === T.id);
  ok('7. … enregistré : cadre de 60 hL et trois compartiments rangés', T && T.volMax === 6000 && TK.length === 3 && TK.find((c) => c.nom === 'Arrière').compRang === 3, T && [T.volMax, TK.map((c) => c.nom)]);
  // contenant plein : pas de compartiments
  const plein = d.contenants.find((c) => c.nom === 'Cuve 01');
  await page.locator('main tbody tr', { hasText: 'Cuve 01' }).first().click(); await page.waitForTimeout(500); await ov(page).locator('button', { hasText: 'Modifier' }).last().click(); await page.waitForTimeout(500); f = ov(page);
  ok('8. contenant qui contient du vin : compartiments impossibles (vider d’abord)', plein && /videz-le d’abord par un transfert/.test(await txt(f)) && (await f.locator('[data-comp-case]').count()) === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // plan imprimé
  await cuverie(page, 'Plan de cave');
  await page.locator('button', { hasText: 'Imprimer le plan' }).click(); await page.waitForTimeout(900); f = ov(page);
  if (!(await f.locator('label', { hasText: 'Afficher les contenants vides' }).locator('input').isChecked())) { await f.locator('label', { hasText: 'Afficher les contenants vides' }).click(); await page.waitForTimeout(400); }
  const imp = await txt(f.locator('.planpage').first());
  ok('9. plan imprimé : les cadres dessinés avec leurs compartiments, une ligne par compartiment', (await f.locator('.planpage [data-cadre-svg]').count()) >= 3 && imp.includes('Belon fictif B') && /1 · AS25-01/.test(imp), imp.slice(0, 500));
  await f.locator('label:has-text("Tableau des contenants") input').check(); await page.waitForTimeout(500);
  ok('9. … tableau des contenants : une ligne par compartiment (« Cadre › Nom »)', /Belon fictif B · 1/.test(await txt(f.locator('.pp-tblpage'))) && /Cuve fictive à étages › Étage haut/.test(await txt(f.locator('.pp-tblpage'))), (await txt(f.locator('.pp-tblpage'))).slice(0, 300));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok('10. aucune erreur', !errors.length, errors);
  // anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
  await cuverie(page, 'Cellar plan');
  await page.locator(`[data-plan-menu="${Ci.id}"]`).click(); await page.waitForTimeout(400);
  ok('11. anglais : menu du cadre « Compartments »', /Compartments/i.test(await txt(page.locator('[data-ctxmenu-cadre]'))) && !/Compartiments/.test(await txt(page.locator('[data-ctxmenu-cadre]'))), await txt(page.locator('[data-ctxmenu-cadre]')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator(`[data-plan-comp="${kB[0].id}"]`).click(); await page.waitForTimeout(500);
  ok('11. … fiche d’un compartiment traduite', /Compartment 1 of “Belon fictif B”/.test(await txt(ov(page).locator('[data-cont-cadre]'))), await txt(ov(page).locator('[data-cont-cadre]')));
  await browser.close();
}
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, init });
  await cuverie(page, 'Cartes');
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('12. téléphone : cartes avec les lignes des compartiments, page pas plus large que l’écran', (await page.locator('[data-carte-comp]').count()) === 7 && w <= 392, w);
  await page.locator(`[data-carte-comp="${kB[0].id}"]`).scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t221-tel.png' });
  await page.locator(`[data-carte-comp="${kB[0].id}"]`).click(); await page.waitForTimeout(500);
  ok('12. … toucher une ligne ouvre la fiche du compartiment', (await ov(page).locator('[data-cont-cadre]').count()) === 1);
  ok('12. aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT VERT'); process.exit(ko ? 1 : 0);
