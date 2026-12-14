// 0.112.0-alpha.1 (fin de l'étude des liqueurs) : au dégorgement, plafond de SO₂ total selon la teneur en sucre du vin fini (mention) et
// les labels du lot — lot visé Demeter : brut → 70 mg/L et alerte, demi-sec → 100 mg/L sans alerte ; anglais au téléphone.
// Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const DATE = '2026-12-14T10:00:00';
// lot de tirage visé Demeter, analysé à 80 mg/L ; liqueur d'expédition analysée à 120 mg/L
const preparer = async (page) => {
  const r = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d, '2026-12-14'); const t = Object.values(R.tir).find((x) => x.nb > 100);
    lotLabelsVises(d, t.lotId, ['demeter']);
    const rp = opSave(d, { type: 'preparation', date: '2026-12-11', ptype: 'liqueur_exp', qualifId: 'conv', code: 'LE-26-87', volL: 100, fonte: { titreGL: 600, base: 'saccharose', tavVin: 12, tavLiqueur: 7.44, sucreKg: 60 }, lignes: [] });
    d.analyses.push({ id: 'a187', date: '2026-12-10', lotId: t.lotId, valeurs: { sucres: 2, tav: 12.3, so2t: 80 } }); d.analyses.push({ id: 'a187l', date: '2026-12-12', prepId: rp.op.prepId, lotId: '', valeurs: { so2t: 120 } });
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { lotId: t.lotId, prepId: rp.op.prepId, ok: rp.ok }; });
  await page.reload(); await page.waitForTimeout(900); return r;
};
const ouvrir = async (page, r) => {
  await page.click('#tab-degorgement'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /^(Dégorger|Disgorge)/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-deg-nouveau], button:has-text("Nouveau dégorgement"), button:has-text("New disgorging")').first().click(); await page.waitForTimeout(500);
  const Fd = page.locator('.overlay').last(); const sel = Fd.locator('[data-champ="sourceLotId"] select').first(); if (await sel.count()) await sel.selectOption(r.lotId); await page.waitForTimeout(300);
  await Fd.locator('[data-champ="prepUses"]').getByRole('button').first().click(); await page.waitForTimeout(200);
  await Fd.locator('[data-champ="prepUses"] select').first().selectOption(r.prepId); await page.waitForTimeout(200);
  return Fd;
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE });
  const r = await preparer(page); ok('0 : lot visé Demeter et liqueur analysée', r.ok, r);
  const Fd = await ouvrir(page, r);
  await Fd.locator('[data-deg-mention-visee]').selectOption('brut'); await page.waitForTimeout(400);
  const p9 = Fd.locator('[data-deg-so2-plafond]');
  ok('1 : Brut (9 g/L) → plafond de SO₂ total 70 mg/L pour un vin à 9 g/L de sucre (Demeter)', (await p9.getAttribute('data-deg-so2-plafond')) === '70' && /pour un vin à 9 g\/L de sucre : 70 mg\/L \(Demeter\)/.test(await txt(p9)), await txt(p9));
  const al = await txt(Fd.locator('[data-deg-liqueur-alertes]'));
  ok('2 : SO₂ total prévu au-delà → alerte qui cite le plafond de Demeter (jamais un refus)', /au-delà de 70 mg\/L \(Demeter\)/.test(al), al);
  await page.screenshot({ path: `${SC}/shots/t187-so2-brut.png` });
  await Fd.locator('[data-deg-mention-visee]').selectOption('demi_sec'); await page.waitForTimeout(400);
  ok('3 : Demi-sec (41 g/L) → plafond 100 mg/L, plus d’alerte de SO₂', (await Fd.locator('[data-deg-so2-plafond]').getAttribute('data-deg-so2-plafond')) === '100' && !/SO₂/.test((await Fd.locator('[data-deg-liqueur-alertes]').count()) ? await txt(Fd.locator('[data-deg-liqueur-alertes]')) : ''), await txt(Fd.locator('[data-deg-so2-plafond]')));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  const r = await preparer(page); const Fd = await ouvrir(page, r);
  await Fd.locator('[data-deg-mention-visee]').selectOption('brut'); await page.waitForTimeout(400);
  const t = await txt(Fd.locator('[data-deg-so2-plafond]'));
  ok('4 : anglais au téléphone : plafond traduit', /Total SO₂ limit for a wine with 9 g\/L of sugar: 70 mg\/L \(Demeter\)/.test(t) && !/Plafond|sucre/.test(t), t);
  ok('4 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
