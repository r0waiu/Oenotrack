// 0.53.0-alpha.1 : vinification en rouge — Pressoir › « 🍷 Encuvage & écoulage » (affiché avec des rouges), encuvage depuis une pesée
// (volume estimé par le rendement du cépage), écoulage (vin de goutte), pressurage des marcs (vin de presse, recalage tracé), bilan
// (rendement réel), rendement par cépage dans Calculs œnologiques, anglais. Données fictives (jeu d'exemple).
import { open, reglerVignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();

// 0. Champagne : pas de sous-onglet
await page.click('#tab-pressoir'); await page.waitForTimeout(300);
ok('Champagne seule : pas de sous-onglet « Encuvage & écoulage »', !(await page.locator('main [role=tab]', { hasText: 'Encuvage' }).count()));
// 1. rouges produits → sous-onglet
await reglerVignoble(page, 'bourgogne', ['rouge', 'blanc']);
await page.click('#tab-pressoir'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: 'Encuvage' }).click(); await page.waitForTimeout(300);
ok('rouges produits : Pressoir › « 🍷 Encuvage & écoulage »', (await page.locator('[data-vinif-rouge]').count()) === 1);
// 2. encuvage
await page.locator('[data-encuvage-nouveau]').click(); await page.waitForTimeout(400);
const f = ov(); await f.locator('[data-encuvage-apports] input[type=checkbox]').first().check(); await page.waitForTimeout(200);
await f.locator('[data-champ="contenantId"] input, select[aria-label="Cuve de vendange"]').first().click().catch(() => {});
const cuves = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b, '2026-11-26'); return b.contenants.filter((c) => !c.archive && !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0.5)).map((c) => contName(b, c.id)); });
const pickCuve = async (lab, nom) => { const i = f.locator(`[aria-label="${lab}"]`).first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption({ label: nom }); else { await i.click(); await i.fill(nom); await page.waitForTimeout(150); await page.locator('[role=option]', { hasText: nom }).first().click(); } await page.waitForTimeout(150); };
await pickCuve('Cuve de vendange', cuves[0]);
const t0 = await txt(f.locator('[data-encuvage-estimation]'));
ok('encuvage : pesée cochée, estimation (kg × 75 L / 100 kg par défaut)', /kg → volume estimé/.test(t0) && /30,00 hL|3 000/.test(t0), t0);
await f.locator('[data-encuvage-ok]').click(); await page.waitForTimeout(600);
let d = await db(); const enc = d.ops.find((o) => o.sousType === 'encuvage');
ok('… enregistré : vendange en cuve (lot « vendange »), listée avec « Écouler… » et « Presser les marcs… »', enc && (await page.locator('[data-ecouler]').count()) === 1 && (await page.locator('[data-presser]').count()) === 1);
// 3. écoulage
await page.locator('[data-ecouler]').first().click(); await page.waitForTimeout(400);
const g = ov(); await g.locator('input[aria-label="Volume mesuré (hL)"]').fill('20');
{ const i = g.locator('[aria-label="Cuve de destination"]').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption({ label: cuves[1] }); else { await i.click(); await i.fill(cuves[1]); await page.waitForTimeout(150); await page.locator('[role=option]', { hasText: cuves[1] }).first().click(); } }
await page.waitForTimeout(150); await g.locator('[data-rouge-ok]').click(); await page.waitForTimeout(600);
d = await db(); ok('écoulage : lot « vin de goutte » de 20 hL', d.lots.some((l) => l.fractionId === 'goutte') && d.ops.some((o) => o.sousType === 'ecoulage'));
// 4. pressurage des marcs avec recalage
await page.locator('[data-presser]').first().click(); await page.waitForTimeout(400);
const p = ov(); await p.locator('input[aria-label="Volume mesuré (hL)"]').fill('6'); await page.waitForTimeout(200);
ok('pressurage des marcs : recalage annoncé (estimation ≠ mesure)', (await p.locator('[data-rouge-recalage]').count()) === 1);
{ const i = p.locator('[aria-label="Cuve de destination"]').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption({ label: cuves[2] }); else { await i.click(); await i.fill(cuves[2]); await page.waitForTimeout(150); await page.locator('[role=option]', { hasText: cuves[2] }).first().click(); } }
await page.waitForTimeout(150); await p.locator('[data-rouge-ok]').click(); await page.waitForTimeout(600);
d = await db(); const pr = d.ops.find((o) => o.sousType === 'pressurage_marcs');
ok('… vin de presse en cuve, jaugeage de recalage tracé, vendange vidée', pr && pr.recalageId && d.ops.some((o) => o.id === pr.recalageId && o.type === 'jaugeage') && !(await page.locator('[data-ecouler]').count()));
ok('bilan : rendement réel affiché (26 hL pour les kilos encuvés)', (await page.locator('[data-rendement-reel]').count()) === 1 && /L\/100 kg/.test(await txt(page.locator('[data-rendement-reel]'))));
await page.screenshot({ path: SC + '/shots/t108-rouge.png' });
// 5. rendement par cépage
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="calculs"]').click(); await page.waitForTimeout(300);
const ip = page.locator('input[aria-label="Rendement d’encuvage Pinot noir"]'); await ip.fill('72'); await ip.press('Enter'); await page.waitForTimeout(400);
d = await db(); ok('Calculs œnologiques : rendement d’encuvage par cépage enregistré', d.settings.rendementsEncuvage && d.settings.rendementsEncuvage.pn === 72);
ok('aucune erreur', !errors.length, errors);
// 6. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(300);
await page.click('#tab-pressoir'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: 'Tanking' }).click(); await page.waitForTimeout(300);
const te = await txt(page.locator('[data-vinif-rouge]'));
ok('anglais : « Grapes in tank », « Real yield », « ＋ Tanking »', /Grapes in tank/.test(te) && /Real yield/i.test(te) && /Tanking/.test(te), te.slice(0, 300));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt108 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
