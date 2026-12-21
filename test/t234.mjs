// 0.155.0-alpha.2 : marque supprimée qui revenait (fiche recréée à l'ouverture tant qu'un revendeur la listait) ; colonne « Marque (fabricant) »
// de la fiche d'un fournisseur. Base de test 0.155.0-alpha.2 (données fictives) : « Sucrerie du Nord (fictif) » chez Sofralab et Compas.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.155.0-alpha.2-marque-supprimee.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t234')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t234', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const SN = 'Sucrerie du Nord (fictif)';
const aller = async (page, en) => { await page.click('#tab-intrants'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: en ? /Suppliers/i : 'Fournisseurs' }).first().click(); await page.waitForTimeout(700); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false) });
  await aller(page);
  let d = await db(page); const idSN = d.fournisseurs.find((x) => x.nom === SN).id;
  const ligne = page.locator(`tr[data-fd-ligne-revendeur="fo14"][data-fd-ligne-marque="${idSN}"]`);
  ok('1. la marque est rangée sous Sofralab', (await ligne.count()) === 1);
  await ligne.locator('[data-ligne-menu]').click(); await page.waitForTimeout(250); await page.locator('[data-ligne-supprimer]').last().click(); await page.waitForTimeout(400);
  const dlg = page.locator('[role=alertdialog]');
  ok('2. confirmation : la marque sera aussi retirée des marques revendues par Compas et Sofralab', /aussi retirée des marques revendues par Compas, Sofralab/.test(await txt(dlg)), await txt(dlg));
  await dlg.locator('[data-cfm-ok]').click(); await page.waitForTimeout(600); d = await db(page);
  ok('3. supprimée : plus de fiche, plus listée chez Sofralab ni chez Compas', !d.fournisseurs.some((x) => x.id === idSN) && !d.fournisseurs.some((x) => (x.marques || []).some((m) => m.nom === SN)));
  await page.reload(); await page.waitForTimeout(1500); await aller(page); d = await db(page);
  ok('4. après réouverture : la marque n’est pas recréée (avant : elle revenait à chaque ouverture)', !d.fournisseurs.some((x) => x.nom === SN) && (await page.locator(`[data-fd-ligne-marque="${idSN}"]`).count()) === 0);
  // 5. colonne « Marque (fabricant) » sur la fiche de Csgv
  await page.locator('tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir="fo18"]').click(); await page.waitForTimeout(700);
  const P = page.locator('[data-fd-fiche="fo18"] [data-fd-produits-fiche]');
  ok('5. Csgv : fabricant de chaque produit dans la colonne « Marque (fabricant) » (IOC, Martin Œnologie)', (await P.locator('[data-fd-produit-fiche="pr50"] [data-fd-produit-fabricant="fo16"]').count()) === 1
    && /Martin Œnologie/.test(await txt(P.locator('[data-fd-produit-fiche="pr51"]'))), await txt(P));
  await P.locator('[data-fd-produit-fabricant="fo16"]').click(); await page.waitForTimeout(600);
  ok('5. clic sur le fabricant : fiche d’IOC ouverte', (await page.locator('[data-fd-fiche="fo16"]').count()) === 1);
  await page.screenshot({ path: SC + '/shots/t234-fabricants.png' });
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await aller(page, true);
  await page.locator('[data-fd-fiche-ouvrir="fo18"]').first().click(); await page.waitForTimeout(700);
  ok('6. anglais au téléphone : « Brand (manufacturer) », IOC', /Brand \(manufacturer\)/i.test(await txt(page.locator('.sheet').last())) && /IOC/.test(await txt(page.locator('[data-fd-produits-fiche]'))));
  ok('6. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t234 : tout passe'); process.exit(ko ? 1 : 0);
