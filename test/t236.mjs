// 0.156.0-alpha.2 : « Sauvegarde & Drive » s'ouvre quand le journal des conflits contient une liste d'éléments (intrants d'une opération) —
// la 0.156.0-alpha.1 s'arrêtait sur « … .filter is not a function ». Base de test 0.156.0-alpha.2 (données fictives) ; anglais au téléphone.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.156.0-alpha.2-conflits-listes.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t236')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t236', '1'); }`;
const journal = async (page, en) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('main [data-params-menu] button').filter({ hasText: en ? /Backup/ : /Sauvegarde/ }).first().click(); await page.waitForTimeout(600); };
for (const en of [false, true]) {
  const { browser, page, errors } = await open(en ? { mobile: true, viewport: { width: 390, height: 844 }, init: init(true) } : { viewport: { width: 1400, height: 1400 }, init: init(false) });
  await journal(page, en);
  const lg = en ? 'anglais au téléphone' : 'bureau';
  ok(`1. ${lg} : l’écran s’ouvre sans erreur (aucun écran d’erreur du module)`, (await page.locator('[data-erreur-module]').count()) === 0 && (await page.locator('[data-sync-conflits="6"]').count()) === 1);
  await page.locator('[data-sync-conflits] > details > summary').click(); await page.waitForTimeout(300);
  const J = page.locator('[data-sync-conflits]');
  ok(`2. ${lg} : six conflits listés`, (await J.locator('[data-conflit]').count()) === 6);
  await J.locator('[data-conflit="0"] [data-conflit-voir]').click(); await page.waitForTimeout(300);
  const ligne = J.locator('[data-conflit-detail="0"] [data-conflit-champ="lignes"]');
  ok(`3. ${lg} : intrants en conflit, quantités avec leur unité`, /590 \S+/.test(await txt(ligne.locator('[data-conflit-garde]'))) && /560 \S+/.test(await txt(ligne.locator('[data-conflit-autre]'))), await txt(ligne));
  await page.screenshot({ path: SC + `/shots/t236-${en ? 'tel-en' : 'bureau'}.png` });
  ok(`aucune erreur dans la page (${lg})`, errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t236 : tout passe'); process.exit(ko ? 1 : 0);
