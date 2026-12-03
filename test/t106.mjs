// 0.51.0-alpha.1 : plan de vinification refondu — vue graphique par défaut, « ＋ Plan pour un type de vin » (colonnes du Vignoble), doses
// d'une case (produit, dose, unité), cases identiques réunies, parcours d'une qualité, préremplissage d'un sulfitage sur une cuve, écart au
// plan et « Appliquer les doses du plan », anglais. Données fictives (jeu d'exemple).
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();
const fermer = async () => { for (let i = 0; i < 4 && await page.locator('.overlay').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); } };

// 1. vue graphique par défaut
await page.click('#tab-vinification'); await page.waitForTimeout(200); await page.click('#tab-plan'); await page.waitForTimeout(500);
ok('plan de vinification : vue « 🎨 Graphique » par défaut (en-têtes groupés, légende des familles)', (await page.locator('[data-planv-graphique]').count()) === 1 && (await page.locator('[data-planv-vue=graphique]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-planv-legende] .planv-leg').count()) >= 3);
// 2. nouveau plan pour un type de vin
await page.locator('[data-planv-nouveau-type]').click(); await page.waitForTimeout(300);
let t = await txt(ov().locator('[data-planv-axes]'));
ok('« ＋ Plan pour un type de vin » : colonnes reprises du Vignoble (cépages, fractions, revendications)', /Chardonnay/.test(t) && /Pinot noir/.test(t) && /Meunier/.test(t) && /Cuvée/.test(t) && /Rebêche/.test(t) && /BIO/.test(t), t);
await ov().locator('[data-planv-type]').selectOption('effervescent'); await ov().locator('[data-planv-type-creer]').click(); await page.waitForTimeout(500);
let d = await db(); const plan = d.plansVinif.find((p) => p.typeVin === 'effervescent'); const so2 = plan && plan.lignes.find((l) => l.opId === 'sulfitage');
ok('… plan créé et affiché : type de vin, 27 colonnes, étapes usuelles', plan && (await page.locator('[data-planv-type-plan]').inputValue()) === 'effervescent' && (await page.locator('[data-planv-graphique] thead tr').nth(2).locator('th').count()) === 27 && (await page.locator('[data-planv-graphique] [data-planv-ligne]').count()) >= 8);
// 3. doses d'une case
await page.locator(`[data-planv-case^="${so2.id}|"]`).first().click(); await page.waitForTimeout(300);
await pick(page, ov().locator('[data-planv-doses] input').first(), 'Métabisulfite', 'Métabisulfite de potassium');
await ov().locator('input[aria-label="Dose 1"]').fill('5'); await ov().locator('[data-planv-doses-ok]').click(); await page.waitForTimeout(500);
d = await db(); const p1 = d.plansVinif.find((p) => p.id === plan.id); const k0 = Object.keys((p1.lignes.find((l) => l.id === so2.id).doses) || {})[0];
ok('case : intrant et dose enregistrés (texte de la case réécrit), affichés dans le tableau', k0 && p1.lignes.find((l) => l.id === so2.id).doses[k0][0].dose === 5 && /Métabisulfite de potassium 5 g\/hL/.test(p1.lignes.find((l) => l.id === so2.id).valeurs[k0]) && /5 g\/hL/.test(await txt(page.locator(`[data-planv-case="${so2.id}|${k0}"]`))));
await page.screenshot({ path: SC + '/shots/t106-plan.png' });
// 4. toutes les colonnes dosées (moteur, base rechargée) → une seule case réunie
await page.evaluate((id) => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const p = b.plansVinif.find((x) => x.id === id); const l = p.lignes.find((x) => x.opId === 'sulfitage'); planVinifColonnes(p).forEach((c) => planVinifDosesSet(b, id, l.id, c.key, [{ produitId: 'pr42', dose: 5, unite: 'g/hL' }], '')); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); }, plan.id);
await page.reload(); await page.waitForTimeout(1200); await page.click('#tab-vinification').catch(() => {}); await page.waitForTimeout(200); await page.click('#tab-plan'); await page.waitForTimeout(400);
if ((await page.locator('[data-planv] select[aria-label="Plan de vinification"]').count())) await page.locator('[data-planv] select[aria-label="Plan de vinification"]').selectOption(plan.id); await page.waitForTimeout(300);
ok('cases identiques côte à côte réunies : le sulfitage tient en une case sur les 27 colonnes', (await page.locator(`[data-planv-ligne="${so2.id}"] [data-planv-case]`).count()) === 1 && (await page.locator(`[data-planv-ligne="${so2.id}"] [data-planv-case]`).getAttribute('data-planv-span')) === '27');
// 5. parcours d'une qualité
await page.locator('[data-planv-focus]').selectOption({ index: 1 }); await page.waitForTimeout(200);
ok('parcours d’une qualité : les autres colonnes s’effacent, la case réunie reste visible', (await page.locator('[data-planv-graphique] td.planv-efface').count()) > 0 && !(await page.locator(`[data-planv-ligne="${so2.id}"] td.planv-efface`).count()));
await page.locator('[data-planv-focus]').selectOption(''); await page.waitForTimeout(150);
// 6. préremplissage d'un sulfitage sur une cuve
await page.click('#tab-cuverie'); await page.waitForTimeout(400);
const R = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b, '2026-11-26'); const po = Object.values(R.portions).find((x) => x.vol > 100 && R.lots[x.lotId] && b.contenants.some((c) => c.id === x.contenantId)); return { nom: b.contenants.find((c) => c.id === po.contenantId).nom, vol: po.vol, n: Object.values(R.portions).filter((x) => x.contenantId === po.contenantId && x.vol > 0.5).length }; });
await page.locator('.pitem', { hasText: R.nom }).first().click({ button: 'right' }); await page.waitForTimeout(300);
await page.locator('.ctxmenu .mi', { hasText: 'Sulfitage' }).first().click(); await page.waitForTimeout(600);
t = await txt(ov());
const qtes = await ov().locator('input[inputmode=decimal]').evaluateAll((L) => L.map((x) => x.value));
ok('sulfitage sur une cuve : encadré « 📋 Plan de vinification », quantité préremplie (dose × volume)', (await ov().locator('[data-plan-prefill="applique"]').count()) === 1 && /Plan de vinification/.test(t) && qtes.some((v) => Math.abs(parseFloat(String(v).replace(',', '.')) - 5 * R.vol / 100) < 0.05), [R, qtes, t.slice(0, 300)]);
const champ = ov().locator('input[inputmode=decimal]').filter({ hasNotText: 'x' }); const iQ = qtes.findIndex((v) => Math.abs(parseFloat(String(v).replace(',', '.')) - 5 * R.vol / 100) < 0.05);
await ov().locator('input[inputmode=decimal]').nth(iQ).fill('1'); await page.waitForTimeout(250); void champ;
ok('… quantité modifiée : écart au plan signalé, « Appliquer les doses du plan » proposé', (await ov().locator('[data-plan-prefill="ecart"]').count()) === 1 && (await ov().locator('[data-plan-prefill-appliquer]').count()) === 1);
await ov().locator('[data-plan-prefill-appliquer]').click(); await page.waitForTimeout(250);
ok('… doses du plan appliquées de nouveau', (await ov().locator('[data-plan-prefill="applique"]').count()) === 1);
await page.screenshot({ path: SC + '/shots/t106-prefill.png' });
await fermer();
// 0.69.0-alpha.1 : sulfitage ouvert depuis le journal, cuve choisie ensuite → doses du plan préremplies (avant : rappel seulement)
await page.click('#tab-ops'); await page.waitForTimeout(400);
if (!(await page.locator('[data-nouvelle-op-panneau]').count())) await page.locator('main [data-nouvelle-op]').click(); await page.waitForTimeout(250);
await page.locator('[data-nouvelle-op-panneau] input[type=search], [data-nouvelle-op-panneau] input:not([data-ia-saisie-phrase])').first().fill('Sulfitage'); await page.waitForTimeout(250);
await page.locator('[data-op-choix]', { hasText: 'Sulfitage' }).first().click(); await page.waitForTimeout(500); const cb = ov().locator('[data-champ="portionId"] input[role=combobox]').first(); await cb.click(); await cb.fill(R.nom); await page.waitForTimeout(250);
await page.locator('[role=option]', { hasText: R.nom }).first().click(); await page.waitForTimeout(500);
const q2 = await ov().locator('input[inputmode=decimal]').evaluateAll((L) => L.map((x) => x.value));
ok('sulfitage ouvert depuis le journal, cuve choisie ensuite : doses du plan préremplies (0.69.0-alpha.1)', (await ov().locator('[data-plan-prefill="applique"]').count()) === 1 && q2.some((v) => Math.abs(parseFloat(String(v).replace(',', '.')) - 5 * R.vol / 100) < 0.05), q2);
await fermer();
ok('aucune erreur', !errors.length, errors);
// 7. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(300);
await page.click('#tab-vinification').catch(() => {}); await page.waitForTimeout(200); await page.click('#tab-plan'); await page.waitForTimeout(400);
t = await txt(page.locator('[data-planv]'));
ok('anglais : « 🎨 Graphic », « ＋ Plan for a wine type », « Path of one quality » ; noms des produits non traduits', /Graphic/.test(t) && /Plan for a wine type/.test(t) && /Path of one quality/.test(t), t.slice(0, 400));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt106 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
