// 0.107.0-alpha.1 (étude des concurrents, lot A) : « Ma journée » — entrée du menu latéral au bureau, bouton de la barre du bas au
// téléphone ; opérations prévues (valider depuis la ligne : la ligne disparaît), relevé de fermentation (saisi depuis la ligne), ouillage
// d'un fût (formulaire prérempli), tâche d'hygiène ; seuils réglés dans Paramètres › Calculs œnologiques (refus sous le champ, légende du
// suivi qui suit) ; anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const DATE = '2026-12-13T10:00:00';
// deux relevés prévus (l'un aujourd'hui, l'autre en retard) sur la cuve en fermentation du jeu d'exemple
const preparer = async (page) => {
  const r = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d);
    const p = Object.values(R.portions).find((x) => x.vol > 0 && R.lots[x.lotId] && enFA(d, R.lots[x.lotId].stade)); if (!p) return { ok: false, msg: 'pas de cuve en FA' };
    const a = previsionSave(d, { type: 'suivi', date: '2026-12-13', f: { date: '2026-12-13', portionId: p.id, densite: '1.050', tempC: '20', notes: '' }, resume: 'Relevé prévu (fictif)', notes: '' });
    const b = previsionSave(d, { type: 'suivi', date: '2026-12-10', f: { date: '2026-12-10', portionId: p.id, densite: '1.060', tempC: '19', notes: '' }, resume: 'Relevé en retard (fictif)', notes: '' });
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: a.ok && b.ok, cont: p.contenantId, a: a.id, b: b.id };
  });
  await page.reload(); await page.waitForTimeout(1500); return r;
};
const journee = (page) => page.locator('[data-ma-journee]');
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE });
  const prep = await preparer(page); ok('0 : opérations prévues fictives enregistrées', prep.ok, prep);
  const btn = page.locator('[data-ma-journee-ouvrir]');
  ok('1 : bureau — « Ma journée » sous « ＋ Opération » dans le menu de gauche, avec sa pastille', (await btn.count()) === 1 && /Ma journée/.test(await btn.innerText()) && parseInt(await btn.locator('[data-pastille]').innerText(), 10) > 3, await btn.innerText().catch(() => ''));
  await btn.click(); await page.waitForTimeout(600);
  const J = journee(page);
  ok('1 : fenêtre ouverte, sections dans l’ordre (opérations, relevés, ouillages, hygiène)', (await J.count()) === 1 && (await J.locator('[data-journee-section]').evaluateAll((L) => L.map((x) => x.getAttribute('data-journee-section')))).join() === 'previsions,releves,ouillages,hygiene', await txt(J).catch(() => ''));
  const prevs = await J.locator('[data-journee-section="previsions"] [data-journee-ligne]').evaluateAll((L) => L.map((x) => [x.getAttribute('data-journee-ligne'), x.getAttribute('data-journee-ton')]));
  ok('2 : opérations prévues — la plus en retard d’abord (orange), celle du jour ensuite', prevs.length === 2 && prevs[0][0] === `p:${prep.b}` && prevs[0][1] === 'warn' && prevs[1][1] === 'info', prevs);
  await page.screenshot({ path: SC + '/shots/t181-1-journee.png' });
  await J.locator(`[data-journee-action="p:${prep.a}"]`).click(); await page.waitForTimeout(800);
  let f = page.locator('.overlay').last();
  ok('2 : « ✓ Valider… » ouvre l’opération prévue avec ses valeurs', /densit/i.test(await txt(f)) && (await f.locator('input').evaluateAll((L) => L.map((x) => x.value))).some((v) => /1[,.]05/.test(v)), await txt(f).catch(() => ''));
  await f.locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(1000);
  ok('2 : validée → la ligne disparaît de « Ma journée »', (await J.locator(`[data-journee-ligne="p:${prep.a}"]`).count()) === 0 && (await J.locator(`[data-journee-ligne="p:${prep.b}"]`).count()) === 1);
  // 3 : relevé saisi depuis la ligne (la cuve a été relevée par l'opération validée : la ligne « relevé » n'y est plus)
  ok('3 : la cuve relevée aujourd’hui n’attend plus de relevé', (await J.locator(`[data-journee-section="releves"] [data-journee-ligne^="fr:${prep.cont}|"]`).count()) === 0);
  // 4 : ouillage
  const ou = J.locator('[data-journee-section="ouillages"] [data-journee-ligne]').first();
  ok('4 : ouillages — fûts et foudres avec la date du dernier ouillage ou remplissage', (await J.locator('[data-journee-section="ouillages"] [data-journee-ligne]').count()) >= 1 && /Dernier ouillage ou remplissage le/.test(await txt(ou)), await txt(ou).catch(() => ''));
  const nomFut = (await ou.locator('.linkish').first().innerText()).trim();
  await ou.locator('[data-journee-action]').click(); await page.waitForTimeout(800); f = page.locator('.overlay').last();
  const vals = await f.locator('input').evaluateAll((L) => L.map((x) => x.value));
  ok('4 : « ⤓ Ouiller » ouvre l’ouillage avec le fût en destination', /Ouillage/.test(await txt(f)) && vals.some((v) => v.startsWith(nomFut)), [nomFut, vals]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  // 5 : tâche d'hygiène
  const hy = J.locator('[data-journee-section="hygiene"] [data-journee-ligne]').first();
  ok('5 : hygiène — tâches du plan, non conformes d’abord', (await hy.getAttribute('data-journee-ton')) === 'bad' && (await J.locator('[data-journee-section="hygiene"] [data-journee-ligne]').count()) >= 3);
  await hy.locator('[data-journee-action]').click(); await page.waitForTimeout(800); f = page.locator('.overlay').last();
  ok('5 : « Enregistrer » ouvre l’entrée d’hygiène préremplie', /hygiène|Nettoyage|Action/i.test(await txt(f)) && (await page.locator('.overlay').count()) >= 2, (await txt(f)).slice(0, 200));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 6 : seuils
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="calculs"]').click(); await page.waitForTimeout(600);
  const card = page.locator('[data-suivi-seuils]');
  ok('6 : Paramètres › Calculs œnologiques — carte des seuils (valeurs d’origine)', (await card.count()) === 1 && (await card.locator('[data-seuil="ouillageJours"] b').innerText()) === '7');
  await card.locator('[data-suivi-seuils-modifier]').click(); await page.waitForTimeout(500); f = page.locator('.overlay').last();
  await f.locator('[data-seuil-champ="ouillageJours"]').fill('30'); await f.locator('[data-seuil-champ="ouillageRetard"]').fill('20');
  await f.locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(600);
  ok('6 : retard avant l’intervalle refusé sous son champ, rien d’enregistré', (await f.locator('[data-champ="ouillageRetard"] .champ-erreur').count()) === 1 && !(await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).settings.suiviSeuils)), await txt(f).catch(() => ''));
  await f.locator('[data-seuil-champ="ouillageRetard"]').fill('200'); await f.locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(800);
  ok('6 : seuils enregistrés pour l’équipe', (await card.locator('[data-seuil="ouillageJours"] b').innerText()) === '30' && (await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).settings.suiviSeuils.ouillageRetard)) === 200);
  await page.click('#tab-cuverie'); await page.waitForTimeout(600); await page.locator('main [role=tablist] [role=tab]').filter({ hasText: /Plan de cave/ }).first().click().catch(() => {}); await page.waitForTimeout(400);
  await page.locator('main [data-suivi-choix]').selectOption('ouillage'); await page.waitForTimeout(500);
  ok('6 : légende du suivi avec les nouveaux seuils', /30 jours ou moins/.test(await txt(page.locator('main [data-suivi-legende="ouillage"]'))) && /Plus de 200 jours/.test(await txt(page.locator('main [data-suivi-legende="ouillage"]'))), await txt(page.locator('main [data-suivi-legende]')).catch(() => ''));
  await page.locator('[data-ma-journee-ouvrir]').click(); await page.waitForTimeout(500);
  const tonsApres = await journee(page).locator('[data-journee-section="ouillages"] [data-journee-ligne]').evaluateAll((L) => L.map((x) => x.getAttribute('data-journee-ton')));
  ok('6 : « Ma journée » suit les seuils (retard après 200 jours : un fût passe d’« urgent » à « en retard »)', tonsApres.includes('warn') && tonsApres.includes('bad'), tonsApres);
  ok('erreurs : aucune', !errors.length, errors);
  await browser.close();
}
// téléphone, anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE });
  await preparer(page);
  const b = page.locator('[data-barre-basse-item="afaire"]');
  ok('7 : téléphone — « Ma journée » dans la barre du bas, avec sa pastille', /Ma journée/.test(await b.innerText()) && parseInt(await b.locator('.bb-pastille').innerText(), 10) > 3, await b.innerText());
  await b.click(); await page.waitForTimeout(600);
  ok('7 : fenêtre ouverte, sections et lignes, aucune page plus large que l’écran', (await journee(page).count()) === 1 && (await journee(page).locator('[data-journee-ligne]').count()) > 3 && (await page.evaluate(() => document.documentElement.scrollWidth)) <= 390);
  await page.screenshot({ path: SC + '/shots/t181-2-telephone.png' });
  await journee(page).locator('[data-journee-module="releves"]').click().catch(() => {}); await page.waitForTimeout(700);
  ok('7 : « Ouvrir le module › » des relevés mène au tableau des fermentations', (await page.locator('main [data-fermentations]').count()) === 1 && (await journee(page).count()) === 0);
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1800);
  ok('8 : anglais — « My day » dans la barre du bas', /My day/.test(await page.locator('[data-barre-basse-item="afaire"]').innerText()));
  await page.locator('[data-barre-basse-item="afaire"]').click(); await page.waitForTimeout(600);
  const en = await txt(journee(page));
  ok('8 : anglais — fenêtre traduite', /Operations to carry out/.test(en) && /Topping-up/.test(en) && /Hygiene and maintenance/.test(en) && !/Ouillages|Relevés de fermentation|Hygiène et maintenance|Ouvrir le module/.test(en), en.slice(0, 400));
  ok('erreurs : aucune', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'TOUT EST BON'); process.exit(ko ? 1 : 0);
