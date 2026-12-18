// 0.140.0-alpha.1 : alertes du plan de nettoyage activées ou désactivées depuis le plan — « 🔔 Alertes » / « 🔕 Sans alerte » sur
// chaque ligne, « Tout activer » / « Tout désactiver » par section et pour tout le plan (confirmation), état de la ligne, case du
// formulaire qui suit le même réglage, anglais. Données fictives (base d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const sous = async (page, re) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(500); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 }, date: '2026-11-12T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await sous(page, /Plan de nettoyage/);
  const n = await page.locator('[data-plan-alertes-ligne]').count(); const on0 = await page.locator('[data-plan-alertes-etat="on"]').count();
  ok('1. un interrupteur par ligne, en-tête de chaque section, ligne de tout le plan', n >= 10 && n === (await page.locator('[data-plan-ligne]').count()) && (await page.locator('[data-plan-alertes-groupe]').count()) === (await page.locator('[data-plan-section]').count()) + 1 && (await page.locator('[data-plan-alertes-groupe="plan"]').count()) === 1, { n, on0 });
  await page.screenshot({ path: `${SC}/shots/t217-plan.png` });
  // 2. une ligne
  const b = page.locator('[data-plan-alertes-etat="on"]').first(); const id = await b.getAttribute('data-plan-alertes-ligne'); await b.click(); await page.waitForTimeout(600);
  let l = (await db()).planNettoyage.find((x) => x.id === id);
  ok('2. clic sur « 🔔 Alertes » : sans alerte (base : enregistrer false), ligne en consigne, rien d’ouvert', l.enregistrer === false && (await page.locator(`[data-plan-alertes-ligne="${id}"][data-plan-alertes-etat="off"]`).count()) === 1 && (await page.locator(`[data-plan-ligne="${id}"] [data-plan-etat="consigne"]`).count()) === 1 && (await page.locator('.overlay').count()) === 0);
  await page.locator(`[data-plan-ligne="${id}"] button`, { hasText: 'Modifier' }).click(); await page.waitForTimeout(500);
  const caseF = page.locator('.overlay').last().locator('label', { hasText: 'Trace attendue au journal' }).locator('input');
  ok('2. le formulaire de la ligne suit le même réglage (case décochée)', (await caseF.count()) === 1 && !(await caseF.isChecked()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator(`[data-plan-alertes-ligne="${id}"]`).click(); await page.waitForTimeout(500);
  ok('2. nouveau clic : alertes rétablies', (await db()).planNettoyage.find((x) => x.id === id).enregistrer === true);
  // 3. une section
  const sec = await page.locator('[data-plan-section]').first().getAttribute('data-plan-section'); const G = page.locator(`[data-plan-alertes-groupe="${sec}"]`);
  await G.locator('[data-plan-alertes-action="off"]').click(); await page.waitForTimeout(600);
  let P = (await db()).planNettoyage.filter((x) => (x.zone || 'autre') === sec);
  ok('3. section : « Tout désactiver » met toutes ses lignes sans alerte, les autres sections ne changent pas', P.every((x) => x.enregistrer === false) && /^0\//.test(await G.getAttribute('data-plan-alertes-n')) && (await G.locator('[data-plan-alertes-action="off"]').isDisabled()));
  await G.locator('[data-plan-alertes-action="on"]').click(); await page.waitForTimeout(600);
  P = (await db()).planNettoyage.filter((x) => (x.zone || 'autre') === sec);
  ok('3. « Tout activer » : toutes ses lignes avec alertes', P.every((x) => x.enregistrer !== false));
  // 4. tout le plan, avec confirmation
  const GP = page.locator('[data-plan-alertes-groupe="plan"]'); await GP.locator('[data-plan-alertes-action="off"]').click(); await page.waitForTimeout(400);
  ok('4. tout le plan : confirmation demandée', /tout le plan/.test(await txt(page.locator('.overlay').last())));
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
  ok('4. confirmé : aucune ligne avec alerte, toutes les lignes gardées', (await db()).planNettoyage.every((x) => x.enregistrer === false) && (await page.locator('[data-plan-ligne]').count()) === n && (await page.locator('[data-plan-alertes-etat="on"]').count()) === 0);
  await GP.locator('[data-plan-alertes-action="on"]').click(); await page.waitForTimeout(700);
  ok('4. « Tout activer » : toutes les lignes avec alertes', (await db()).planNettoyage.every((x) => x.enregistrer !== false));
  ok('aucune erreur de page', errors.length === 0, errors);
  await browser.close();
}
{ // 5. anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 800 }, mobile: true, date: '2026-11-12T10:00:00', init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } });
  await sous(page, /Cleaning plan/);
  const t = await txt(page.locator('main'));
  ok('5. anglais : interrupteurs traduits', /🔔 Alerts/.test(t) && /Switch all off/.test(t) && /Alerts of the whole plan/.test(t), t.slice(0, 500));
  ok('5. téléphone : pas de page plus large que l’écran', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 392);
  ok('5. aucune erreur de page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n✗ ${ko} échec(s)` : '\nTOUT VERT'); process.exit(ko ? 1 : 0);
