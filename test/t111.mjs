// 0.54.0-alpha.2 : effervescents en cuve close — Vignoble « cuve close », Mise en bouteille › « Cuves closes » (prise de mousse posée
// dans la base), relevé de pression, arrêt, « Mise isobarométrique… » (formulaire prérempli, pression), lot fini, anglais.
// Données fictives (jeu d'exemple).
import { open, reglerVignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();

// 1. Vignoble : cuve close + blancs → onglet Mise en bouteille, section « Cuves closes »
await reglerVignoble(page, 'loire', ['blanc', 'cuve_close']);
await page.click('#tab-mise'); await page.waitForTimeout(400);
ok('Mise en bouteille : section « Cuves closes » (profil cuve close)', (await page.locator('[data-cuves-closes]').count()) === 1 && (await page.locator('[data-cuve-close-nouvelle]').count()) === 1);
await page.locator('[data-cuve-close-nouvelle]').click(); await page.waitForTimeout(400);
ok('« ＋ Prise de mousse en cuve close » : formulaire (préparations, sucre, pression visée)', (await ov().locator('[data-cuve-close-form="prise"]').count()) === 1);
await page.keyboard.press('Escape'); await page.waitForTimeout(250);
// 2. prise de mousse posée dans la base (préparation du jeu d'exemple), puis relevé et arrêt dans l'interface
const info = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(b, '2026-11-20');
  const p = Object.values(R.portions).filter((x) => x.vol > 500 && !R.tir[x.lotId]).sort((a, z) => z.vol - a.vol)[0]; const prep = Object.values(R.preps || {}).find((x) => (x.ptype === 'liqueur_tirage' || x.ptype === 'levain') && x.vol > 20); { const po = b.ops.find((o) => o.type === 'preparation' && o.prepId === prep.id); po.volL = Number(po.volL) + 40; } /* 0.109.0-alpha.1 : une préparation ne se prend plus au-delà du restant */
  const r = cuveCloseSave(b, { date: '2026-11-20', portionId: p.id, prepUses: [{ prepId: prep.id, volL: 10 }], pointGL: 24, pressionVisee: 6 }, 'prise'); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return { ok: r.ok, lot: p.lotId }; });
await page.reload(); await page.waitForTimeout(1200); await page.click('#tab-mise'); await page.waitForTimeout(400);
ok('cuve en prise de mousse listée (en cours)', info.ok && (await page.locator(`[data-cuve-close-releve="${info.lot}"]`).count()) === 1 && /en cours/.test(await txt(page.locator('[data-cuves-closes]'))));
await page.locator(`[data-cuve-close-releve="${info.lot}"]`).click(); await page.waitForTimeout(400);
await ov().locator('input[aria-label="Pression"]').fill('3,2'); await ov().locator('input[aria-label="Température"]').fill('16'); await ov().locator('[data-cuve-close-ok]').click(); await page.waitForTimeout(500);
await page.locator(`[data-cuve-close-arret="${info.lot}"]`).click(); await page.waitForTimeout(400);
await ov().locator('input[aria-label="Pression"]').fill('5,8'); await ov().locator('input[aria-label="Température"]').fill('-2'); await ov().locator('[data-cuve-close-ok]').click(); await page.waitForTimeout(500);
let t = await txt(page.locator('[data-cuves-closes]'));
ok('relevé puis arrêt : 5,8 bar, arrêtée', /5,8 bar/.test(t) && /arrêtée/.test(t), t.slice(0, 300));
await page.screenshot({ path: SC + '/shots/t111-cuves-closes.png' });
// 3. mise isobarométrique
await page.locator(`[data-cuve-close-mise="${info.lot}"]`).click(); await page.waitForTimeout(500); const f = ov();
ok('« Mise isobarométrique… » : formulaire de mise prérempli (cuve), case cochée', (await f.locator('[data-mise-isobaro] input[type=checkbox]:checked').count()) === 1);
await f.getByLabel('Volume pris dans la cuve 1').fill('450'); await f.getByLabel('Cols format 1').fill('600');
await f.locator('input[aria-label="Pression de la mise"]').fill('5,5'); await f.locator('input[aria-label="Dosage de la mise"]').fill('9');
await f.getByRole('button', { name: /Enregistrer/ }).click(); await page.waitForTimeout(800);
const d = await db(); const m = d.ops.find((o) => o.type === 'tirage' && o.isobaro);
ok('mise isobarométrique enregistrée (pression 5,5 bar, dosage 9 g/L) et lot fini créé', m && m.isobaro.pression === 5.5 && m.isobaro.dosageGL === 9 && (d.lotsFinis || []).some((x) => x.opId === m.id), m && m.isobaro);
ok('aucune erreur', !errors.length, errors);
// 4. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(300); await page.click('#tab-mise'); await page.waitForTimeout(300);
t = await txt(page.locator('[data-cuves-closes]'));
ok('anglais : « Pressure tanks », « stopped »', /Pressure tanks/.test(t) && /stopped/.test(t), t.slice(0, 200));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt111 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
