// 0.156.0-alpha.1 : journal des conflits détaillé — élément identifié, versions avec appareil et heure, différences champ par champ, ouvrir
// l'élément, filtres, actions en lot ; interrupteur des alertes du plan de nettoyage ; anglais au téléphone. Base de test 0.156.0-alpha.1
// (données fictives, journal écrit à la main).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.156.0-alpha.1-conflits.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t235')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t235', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const journal = async (page, en) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('main [data-params-menu] button').filter({ hasText: en ? /Backup/ : /Sauvegarde/ }).first().click(); await page.waitForTimeout(500);
  await page.locator('[data-sync-conflits] > details > summary').click(); await page.waitForTimeout(300); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false) });
  await journal(page);
  const J = page.locator('[data-sync-conflits]'); const l0 = J.locator('[data-conflit="0"]');
  ok('1. quatre conflits ; transfert identifié (cuve, lot, 4,00 hL) et noté deux fois', (await J.locator('[data-conflit]').count()) === 4 && /cuve : /.test(await txt(l0.locator('[data-conflit-precisions]'))) && /lot : /.test(await txt(l0.locator('[data-conflit-precisions]'))) && /4,00 hL/.test(await txt(l0)) && (await l0.locator('[data-conflit-repete="2"]').count()) === 1, await txt(l0));
  ok('1. versions : gardée « Téléphone du chai (fictif) », écartée « cet appareil (Bureau) », avec l’heure', /Gardée : version de « Téléphone du chai \(fictif\) » \(modifiée le 21\/12\/2026/.test(await txt(l0.locator('[data-conflit-version]'))) && /Écartée : version de cet appareil \(« Bureau \(fictif\) »\)/.test(await txt(l0.locator('[data-conflit-version]'))), await txt(l0.locator('[data-conflit-version]')));
  await l0.locator('[data-conflit-voir]').click(); await page.waitForTimeout(300);
  const tb = J.locator('[data-conflit-detail="0"]');
  ok('2. « Voir les différences » : volume 4,00 hL gardé / 3,50 hL écarté, notes', /4,00 hL/.test(await txt(tb.locator('[data-conflit-champ="volL"] [data-conflit-garde]'))) && /3,50 hL/.test(await txt(tb.locator('[data-conflit-champ="volL"] [data-conflit-autre]'))) && /téléphone/.test(await txt(tb.locator('[data-conflit-champ="notes"]'))), await txt(tb));
  ok('2. entrée d’avant (produit) : « l’autre appareil », différences nom et seuil', /Gardée : version de cet appareil/.test(await txt(J.locator('[data-conflit="1"] [data-conflit-version]'))) && /Voir les différences \(2\)/.test(await txt(J.locator('[data-conflit="1"]'))));
  // 3. filtres
  await J.locator('[data-conflits-type]').selectOption('ops'); await page.waitForTimeout(200);
  ok('3. filtre « opération » : deux lignes', (await J.locator('[data-conflit]').count()) === 2);
  await J.locator('[data-conflits-type]').selectOption(''); await J.locator('[data-conflits-q]').fill('telephone'); await page.waitForTimeout(200);
  ok('3. recherche « telephone » (appareil) : une ligne', (await J.locator('[data-conflit]').count()) === 1);
  await J.locator('[data-conflits-q]').fill(''); await J.locator('[data-conflits-du]').fill('2026-12-20'); await page.waitForTimeout(200);
  ok('3. depuis le 20/12 : deux lignes', (await J.locator('[data-conflit]').count()) === 2);
  await J.locator('[data-conflits-du]').fill(''); await page.waitForTimeout(200);
  // 4. actions en lot
  ok('4. sans sélection : pas d’action en lot', (await J.locator('[data-conflits-garder]').count()) === 0);
  await J.locator('[data-conflit-choisir="0"] input').check(); await J.locator('[data-conflit-choisir="2"] input').check(); await page.waitForTimeout(200);
  await J.locator('[data-conflits-reprendre]').click(); await page.waitForTimeout(300);
  await page.locator('[role=alertdialog] [data-cfm-ok]').click(); await page.waitForTimeout(600); let d = await db(page);
  ok('4. « Reprendre l’autre version » sur les deux entrées du transfert : 350 L (une seule fois), les deux retirées du journal', d.ops.find((x) => x.id === 'op305').volL === 350 && d.meta.syncConflits.length === 2, d.meta.syncConflits.map((c) => c.id));
  await J.locator('[data-conflits-tout] input').check(); await page.waitForTimeout(200); await J.locator('[data-conflits-garder]').click(); await page.waitForTimeout(500); d = await db(page);
  ok('4. « Tout choisir » puis « Garder tel quel » : journal vide, produit inchangé', !(d.meta.syncConflits || []).length && d.produits.find((x) => x.id === 'pr47').nom === 'Tanins œnologiques');
  // 5. ouvrir
  await page.evaluate((x) => { const v = JSON.parse(x); const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); b.meta.syncConflits = v.meta.syncConflits; localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); }, fx);
  await page.reload(); await page.waitForTimeout(1500); await journal(page);
  await page.locator('[data-conflit="0"] [data-conflit-ouvrir]').click(); await page.waitForTimeout(700);
  ok('5. « Ouvrir » : formulaire du transfert', (await page.locator('.sheet').last().count()) === 1 && /Transfert/.test(await txt(page.locator('.sheet').last())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.screenshot({ path: SC + '/shots/t235-journal.png' });
  // 6. interrupteur du plan de nettoyage
  await page.click('#tab-hygiene'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: 'Plan de nettoyage' }).first().click(); await page.waitForTimeout(700);
  const sw = page.locator('[data-plan-alertes-ligne][role=switch]').first(); const id = await sw.getAttribute('data-plan-alertes-ligne'); const av = await sw.getAttribute('aria-checked');
  ok('6. plan : interrupteur (role switch, piste) « Alertes activées »', (await sw.locator('.mod-sw.mini').count()) === 1 && /Alertes (activées|désactivées)/.test(await txt(sw)));
  await sw.click(); await page.waitForTimeout(500);
  const sw2 = page.locator(`[data-plan-alertes-ligne="${id}"]`);
  ok('6. clic : état inversé (aria-checked, texte, base)', (await sw2.getAttribute('aria-checked')) !== av && (await db(page)).planNettoyage.find((x) => x.id === id).enregistrer === (av !== 'true'));
  await page.screenshot({ path: SC + '/shots/t235-interrupteur.png' });
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await journal(page, true);
  const J = page.locator('[data-sync-conflits]');
  ok('7. anglais au téléphone : « Kept: », « Set aside: », « Show the differences »', /Kept:/.test(await txt(J)) && /Set aside:/.test(await txt(J)) && /Show the differences/.test(await txt(J)), (await txt(J)).slice(0, 400));
  ok('7. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t235-tel-en.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t235 : tout passe'); process.exit(ko ? 1 : 0);
