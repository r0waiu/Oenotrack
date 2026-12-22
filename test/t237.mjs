// 0.157.0-alpha.1 : produits d'hygiène par revendication (autorisé partout, hors chai seulement, non autorisé) — pastille, fiche du produit,
// produits rangés à part et alerte non conforme dans la saisie, écart au journal, ligne du plan signalée, zones du chai réglables ; anglais au
// téléphone. Base de test 0.157.0-alpha.1 (données fictives : soude caustique hors chai seulement en BIO).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.157.0-alpha.1-hors-chai.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t237')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t237', '1'); }`;
const allerHyg = async (page, onglet) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: onglet }).first().click(); await page.waitForTimeout(400); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: init(false) });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  // 1. produits : pastille
  await allerHyg(page, /Produits d’hygiène/);
  ok('1. liste des produits : « Hors chai seulement (BIO) » sur la soude', /Hors chai seulement \(BIO\)/.test(await txt(page.locator('[data-hyg-rev-pastilles="ph319"] [data-hyg-rev-pastille="horsChai"]'))));
  // 2. fiche puis formulaire : statut par revendication
  await page.locator('main table tbody tr', { hasText: 'Acide peracétique' }).first().click(); await page.waitForTimeout(500);
  await page.locator('.overlay').last().getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(500);
  const F = page.locator('.overlay').last();
  ok('2. formulaire : un statut par revendication (Conventionnel, BIO, Demeter), « Non autorisé » partout tant que rien n’est renseigné', (await F.locator('[data-hyg-rev-choix] select').count()) === 3 && (await F.locator('[data-hyg-rev-statut="interdit"]').count()) === 3);
  await F.locator('[data-hyg-rev="conv"] select').selectOption('partout'); await F.locator('[data-hyg-rev="bio"] select').selectOption('partout'); await F.locator('[data-hyg-rev="dem"] select').selectOption('horsChai'); await page.waitForTimeout(150);
  await F.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600);
  let p = (await db()).produitsHygiene.find((x) => x.id === 'ph320');
  ok('2. enregistré : autorisé partout en Conventionnel et BIO, hors chai seulement en Demeter', p.revendications.join() === 'conv,bio' && (p.horsChai || []).join() === 'dem', [p.revendications, p.horsChai]);
  ok('2. fiche du produit : pastille « Hors chai seulement (Demeter) »', /Hors chai seulement \(Demeter\)/.test(await txt(page.locator('.overlay').last().locator('[data-hyg-rev-pastilles="ph320"]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 3. saisie sur une cuve BIO : soude rangée à part, alerte non conforme, écart au journal
  await allerHyg(page, /Journal d’hygiène/);
  await page.locator('[data-hyg-tout-voir]').click(); await page.waitForTimeout(300);
  await page.locator('[data-hyg-carte="contenant:ct30"]').click(); await page.waitForTimeout(500);
  const H = page.locator('.overlay').last(); const sel = H.locator('select[aria-label="Produit 1"]');
  const opts = await sel.locator('option').evaluateAll((L) => L.map((o) => [o.value, o.textContent]));
  ok('3. saisie (Cuve 10, vin BIO) : soude proposée en dernier, « interdit ici (BIO) »', opts[opts.length - 1][0] === 'ph319' && /interdit ici \(BIO\)/.test(opts[opts.length - 1][1]) && !opts.some(([v, l]) => v !== 'ph319' && /interdit/.test(l)), opts);
  await sel.selectOption('ph319'); await page.waitForTimeout(300);
  ok('3. alerte « Non conforme : … hors chai seulement en BIO, employé en chai (Cuve 10) »', /Non conforme : Soude caustique lessive 30 % : hors chai seulement en BIO, employé en chai \(Cuve 10\)/.test(await txt(H)));
  await H.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(700);
  const h = (await db()).hygiene.find((x) => Array.isArray(x.revEcarts) && x.revEcarts.length);
  ok('3. entrée enregistrée avec son écart (non-conformité)', h && h.cibleId === 'ct30' && h.revEcarts[0].produitId === 'ph319');
  ok('3. journal : pastille « non conforme : revendication »', (await page.locator(`[data-hyg-rev-nc="${h && h.id}"]`).count()) === 1);
  // 4. plan : ligne du chai signalée
  await allerHyg(page, /Plan de nettoyage/);
  ok('4. plan : ligne « sol de la cuverie » signalée (soude hors chai seulement en BIO)', /Soude caustique lessive 30 % : hors chai seulement en BIO — ligne du chai/.test(await txt(page.locator('[data-plan-rev-alerte="ph319"]'))));
  await page.screenshot({ path: SC + '/shots/t237-plan.png' });
  // 5. réglages : la cuverie sort du chai → plus de signalement sur la ligne
  await allerHyg(page, /Réglages/); await page.locator('[data-lieux-ouvrir]').click(); await page.waitForTimeout(500); // 0.162.0-alpha.1 : Paramètres › Lieux › Zones de nettoyage
  ok('5. zones du chai : pressoir, cuverie, tirage, dégorgement cochés d’origine', (await page.locator('[data-hyg-chai-coche="oui"]').count()) === 4 && (await page.locator('[data-hyg-chai-zone="cuverie"][data-hyg-chai-coche="oui"]').count()) === 1);
  await page.locator('[data-hyg-chai-zone="cuverie"] input').click(); await page.waitForTimeout(500);
  ok('5. cuverie décochée : enregistrée pour l’équipe', !(await db()).settings.hygieneChai.zones.includes('cuverie'));
  await allerHyg(page, /Plan de nettoyage/);
  ok('5. … la ligne de la cuverie n’est plus signalée', (await page.locator('[data-plan-rev-alerte]').count()) === 0);
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await allerHyg(page, /Hygiene products/);
  ok('6. anglais au téléphone : « Outside the winery only (BIO) »', /Outside the winery only \(BIO\)/.test(await txt(page.locator('main'))));
  ok('6. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t237-tel-en.png' });
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t237 : tout passe'); process.exit(ko ? 1 : 0);
