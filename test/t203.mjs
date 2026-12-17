// 0.127.0-alpha.1 : A. contenants masqués du plan de cave — menu « ⋯ », fiche, sélection multiple, formulaire ; ils restent dans les cartes
// et la liste ; « Contenants masqués du plan » les montre et les remet ; plan imprimé sans eux. B. même n° de lot à deux étapes : avis
// discret dans le formulaire, saisie acceptée. C. dessin du belon. D. anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined && !c ? `→ ${String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').slice(0, 400)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const toasts = async (page) => (await page.locator('.toast').allInnerTexts()).join(' | ');
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 1300 } });
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Cuverie d’Épernay' }).click(); await page.waitForTimeout(400);
  const plan = async () => { await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(400); };
  await plan();
  let d = await db(page); const S = d.contenants.filter((c) => c.siteId === 'site1' && c.statut !== 'archive'); const [c1, c2, c3] = S; const n0 = await page.locator('.pitem').count();
  ok('A1 : plan — tous les contenants du site dessinés, aucun bouton « Contenants masqués du plan »', n0 === S.length && (await page.locator('[data-plan-masques]').count()) === 0, n0);
  // menu « ⋯ » → masquer
  await page.locator(`[data-plan-menu="${c1.id}"]`).click(); await page.waitForTimeout(400);
  const mi = page.locator(`[data-ctxmenu="${c1.id}"] [data-menu-plan]`);
  ok('A2 : menu « ⋯ » — « Masquer du plan »', (await mi.count()) === 1 && (await mi.getAttribute('data-menu-plan')) === 'masquer' && /Masquer du plan/.test(await mi.innerText()));
  await mi.click(); await page.waitForTimeout(600); d = await db(page);
  ok('A2 : contenant masqué — plus dessiné sur le plan, gardé dans la base avec sa place, message', d.contenants.find((c) => c.id === c1.id).horsPlan === true && d.contenants.find((c) => c.id === c1.id).x === c1.x && (await page.locator('.pitem').count()) === n0 - 1 && (await page.locator('.pitem', { hasText: c1.nom }).count()) === 0 && /masqué du plan : il reste dans les cartes et la liste/.test(await toasts(page)), await toasts(page));
  ok('A2 : bouton « Contenants masqués du plan (1) » au-dessus du plan', (await page.locator('[data-plan-masques="1"]').count()) === 1 && /Contenants masqués du plan \(1\)/.test(await page.locator('[data-plan-masques]').innerText()));
  // cartes et liste : toujours là, avec la pastille
  await page.locator('[role=tab]', { hasText: 'Cartes' }).first().click(); await page.waitForTimeout(400);
  ok('A3 : cartes — le contenant reste, pastille « masqué du plan »', (await page.locator('.tankcard', { hasText: c1.nom }).count()) >= 1 && (await page.locator(`[data-cont-masque-plan="${c1.id}"]`).count()) === 1 && /masqué du plan/i.test(await page.locator(`[data-cont-masque-plan="${c1.id}"]`).innerText()));
  await page.locator('[role=tab]', { hasText: 'Contenants (liste)' }).first().click(); await page.waitForTimeout(400);
  ok('A3 : liste — le contenant reste, pastille « masqué du plan »', (await page.locator('main tbody tr', { hasText: c1.nom }).count()) >= 1 && (await page.locator(`[data-cont-masque-plan="${c1.id}"]`).count()) === 1);
  // fiche : état et bouton
  await page.locator('main tbody tr', { hasText: c1.nom }).first().click(); await page.waitForTimeout(600); let f = ov(page);
  ok('A4 : fiche — « Masqué du plan » et « 👁 Remettre sur le plan »', (await f.locator('[data-cont-plan]').getAttribute('data-cont-plan')) === 'masque' && /Masqué du plan/.test(await f.locator('[data-cont-plan]').innerText()) && /Remettre sur le plan/.test(await f.locator('[data-cont-plan-changer]').innerText()));
  await f.locator('[data-cont-plan-changer]').click(); await page.waitForTimeout(500); d = await db(page);
  ok('A4 : remis depuis la fiche — marque à « non », même place', d.contenants.find((c) => c.id === c1.id).horsPlan === false && d.contenants.find((c) => c.id === c1.id).x === c1.x && (await f.locator('[data-cont-plan]').getAttribute('data-cont-plan')) === 'affiche');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // sélection multiple → masquer deux contenants
  await plan(); await page.locator('[data-vg="selection-multiple"]').click(); await page.waitForTimeout(300);
  await page.locator('.pitem', { hasText: c2.nom }).first().click(); await page.locator('.pitem', { hasText: c3.nom }).first().click(); await page.waitForTimeout(300);
  const bs = page.locator('[data-selbar-plan]');
  ok('A5 : sélection multiple — « 🙈 Masquer du plan »', (await bs.count()) === 1 && (await bs.getAttribute('data-selbar-plan')) === 'masquer');
  await bs.click(); await page.waitForTimeout(600); d = await db(page);
  ok('A5 : deux contenants masqués d’un coup, bouton « (2) »', [c2, c3].every((c) => d.contenants.find((x) => x.id === c.id).horsPlan === true) && (await page.locator('.pitem').count()) === n0 - 2 && (await page.locator('[data-plan-masques="2"]').count()) === 1);
  await page.locator('[data-selbar] button', { hasText: 'Terminer' }).click(); await page.waitForTimeout(300);
  // liste des contenants masqués : remettre un, puis tout
  await page.locator('[data-plan-masques]').click(); await page.waitForTimeout(500); f = ov(page);
  ok('A6 : fenêtre « Contenants masqués du plan » — deux lignes, « Remettre sur le plan », « Tout remettre sur le plan (2) »', /Contenants masqués du plan/.test(await txt(f)) && (await f.locator('[data-plan-masques-liste="2"]').count()) === 1 && (await f.locator('[data-plan-remettre]').count()) === 2 && /Tout remettre sur le plan \(2\)/.test(await f.locator('[data-plan-remettre-tout]').innerText()), await txt(f));
  await f.locator(`[data-plan-remettre="${c2.id}"]`).click(); await page.waitForTimeout(500); d = await db(page);
  ok('A6 : un contenant remis, l’autre reste masqué', d.contenants.find((c) => c.id === c2.id).horsPlan === false && d.contenants.find((c) => c.id === c3.id).horsPlan === true && (await ov(page).locator('[data-plan-remettre]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok('A6 : plan — un seul contenant masqué', (await page.locator('.pitem').count()) === n0 - 1 && (await page.locator('[data-plan-masques="1"]').count()) === 1);
  // impression du plan : le contenant masqué n'y est pas
  await page.locator('button', { hasText: 'Imprimer le plan' }).click(); await page.waitForTimeout(900); f = ov(page);
  if (!(await f.locator('label', { hasText: 'Afficher les contenants vides' }).locator('input').isChecked())) { await f.locator('label', { hasText: 'Afficher les contenants vides' }).click(); await page.waitForTimeout(400); }
  const imp = await txt(f.locator('.planpage').first());
  ok('A7 : plan imprimé — contenant masqué absent, les autres dessinés, mention « non comptés »', !imp.includes(c3.nom) && imp.includes(c2.nom) && imp.includes(c1.nom) && (await f.locator('[data-pp-masques]').count()) >= 1 && /Contenants masqués du plan : non comptés\./.test(imp), imp.slice(0, 400));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // formulaire : case à cocher
  await page.locator('[role=tab]', { hasText: 'Contenants (liste)' }).first().click(); await page.waitForTimeout(300);
  await page.locator('main tbody tr', { hasText: c3.nom }).first().click(); await page.waitForTimeout(500); await ov(page).locator('button', { hasText: 'Modifier' }).last().click(); await page.waitForTimeout(500); f = ov(page);
  const cb = f.locator('[data-cont-hors-plan] input');
  ok('A8 : formulaire — case « Masquer ce contenant du plan de cave » cochée', (await cb.count()) === 1 && (await cb.isChecked()));
  await cb.uncheck(); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); d = await db(page);
  ok('A8 : décochée et enregistrée → contenant remis sur le plan', d.contenants.find((c) => c.id === c3.id).horsPlan === false);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await plan();
  ok('A8 : plan complet, plus de bouton', (await page.locator('.pitem').count()) === n0 && (await page.locator('[data-plan-masques]').count()) === 0);

  // ---------- B. même n° de lot à deux étapes : réception de vin avec le n° d'un lot d'assemblage
  const vide = S.find((c) => !d.ops.some((o) => o.contenantId === c.id || o.destId === c.id) && /Bac|Fût/.test(c.nom)) || c1;
  await page.locator(`[data-plan-menu="${vide.id}"]`).click(); await page.waitForTimeout(400);
  await page.locator(`[data-ctxmenu="${vide.id}"] [data-menu-reception]`).click(); await page.waitForTimeout(700); f = ov(page);
  await f.locator('[data-reception-origine]').selectOption('retour'); await page.waitForTimeout(200);
  await f.locator('.inp.num').first().fill('2'); await f.locator('[data-champ="code"] input').fill('LIBRE-203'); await f.locator('[data-champ="millesime"] input').fill('2025'); await page.waitForTimeout(300);
  ok('B1 : n° libre — aucun avis', (await f.locator('[data-code-autre-etape]').count()) === 0);
  await f.locator('[data-champ="code"] input').fill('AS25-01'); await page.waitForTimeout(400);
  const av = f.locator('[data-code-autre-etape]');
  ok('B1 : n° du lot d’assemblage « AS25-01 » — avis discret qui nomme l’étape « Assemblage », sans erreur', (await av.count()) === 1 && /déjà porté par un lot né à une autre étape/.test(await txt(av)) && (await av.locator('[data-code-autre-etape-lot="assemblage"]').count()) === 1 && /Assemblage/.test(await txt(av)) && /Il est accepté/.test(await txt(av)), (await av.count()) ? await txt(av) : '');
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900); d = await db(page);
  const deux = d.lots.filter((l) => l.code === 'AS25-01');
  ok('B2 : réception enregistrée — deux lots « AS25-01 » (assemblage et réception de vin), fenêtre fermée', deux.length === 2 && deux.some((l) => l.type === 'assemblage') && d.ops.some((o) => o.type === 'reprise' && deux.some((l) => l.id === o.lotId)) && (await page.locator('.overlay').count()) === 0, await toasts(page));

  // ---------- C. dessin du belon
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="contenants"]').first().click(); await page.waitForTimeout(600);
  const cF = page.locator('input[aria-label="Forme"]'); const vals = await cF.evaluateAll((I) => I.map((x) => x.value));
  await cF.first().click(); await page.waitForTimeout(300); const formes = await page.locator('[role=option]').allInnerTexts(); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const tb = d.lists.typesContenant.find((t) => t.id === 'belon'); const rang = d.lists.typesContenant.findIndex((t) => t.id === 'belon');
  ok('C1 : Paramètres › Contenants & couleurs — forme « Belon (bac bas ouvert) » proposée ; le type « Belon » la montre, la base n’a pas changé (cuve verticale enregistrée depuis la 0.97)', formes.includes('Belon (bac bas ouvert)') && vals[rang] === 'Belon (bac bas ouvert)' && tb.forme === 'cuve' && !tb.formeChoisie, JSON.stringify([formes, vals, tb]));
  await cF.nth(rang).click(); await cF.nth(rang).fill('Cuve verticale'); await page.waitForTimeout(300); await page.locator('[role=option]', { hasText: 'Cuve verticale' }).first().click(); await page.waitForTimeout(500);
  let tb2 = (await db(page)).lists.typesContenant.find((t) => t.id === 'belon');
  ok('C1 : « Cuve verticale » choisie exprès pour le Belon — choix gardé, montré', tb2.forme === 'cuve' && tb2.formeChoisie === true && (await cF.nth(rang).inputValue()) === 'Cuve verticale', JSON.stringify(tb2));
  await cF.nth(rang).click(); await cF.nth(rang).fill('Belon'); await page.waitForTimeout(300); await page.locator('[role=option]', { hasText: 'Belon (bac bas ouvert)' }).first().click(); await page.waitForTimeout(500);
  tb2 = (await db(page)).lists.typesContenant.find((t) => t.id === 'belon');
  ok('C1 : « Belon (bac bas ouvert) » choisi de nouveau — enregistré', tb2.forme === 'belon', JSON.stringify(tb2));
  await page.evaluate((id) => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); x.contenants.find((c) => c.id === id).type = 'belon'; localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); }, c1.id);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-cuverie'); await page.waitForTimeout(500); await plan();
  const it = page.locator('.pitem', { hasText: c1.nom }).first(); const chemins = await it.locator('svg:not(.oei-svg) path').evaluateAll((P) => P.map((p) => p.getAttribute('d')));
  const bbB = await it.locator('svg:not(.oei-svg)').first().boundingBox(); const bbC = await page.locator('.pitem', { hasText: c2.nom }).first().locator('svg:not(.oei-svg)').first().boundingBox();
  ok('C2 : plan — le belon a son dessin (bac bas), plus bas qu’une cuve verticale', chemins.some((p) => /^M6 14H74V43/.test(p || '')) && bbB && bbC && bbB.height < bbC.height, JSON.stringify([chemins.slice(0, 2), bbB, bbC]));
  ok('aucune erreur dans la console (bureau)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---------- D. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: `localStorage.setItem('oenotrack-langue', 'en');` });
  await page.click('#tab-cuverie'); await page.waitForTimeout(700);
  const d = await db(page); const c1 = d.contenants.find((c) => c.statut !== 'archive');
  const m = page.locator('[data-carte-menu]').first(); const cid = await m.getAttribute('data-carte-menu'); await m.click(); await page.waitForTimeout(500);
  const mi = page.locator(`[data-ctxmenu="${cid}"] [data-menu-plan]`);
  ok('D1 : téléphone, anglais — « Hide from the plan » dans le menu « ⋯ » des cartes', (await mi.count()) === 1 && /Hide from the plan/.test(await mi.innerText()), (await mi.count()) ? await mi.innerText() : '');
  await mi.click(); await page.waitForTimeout(700);
  const t1 = await toasts(page); const d2 = await db(page);
  ok('D1 : masqué — message et pastille en anglais', d2.contenants.find((c) => c.id === cid).horsPlan === true && /Vessel hidden from the plan/.test(t1) && /hidden from the plan/i.test(await page.locator(`[data-cont-masque-plan="${cid}"]`).first().innerText()), t1);
  const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok('D2 : aucune page plus large que l’écran', large);
  ok('aucune erreur dans la console (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt203 : tout passe'); process.exit(ko ? 1 : 0);
