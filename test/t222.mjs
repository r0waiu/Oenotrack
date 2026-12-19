// 0.145.0-alpha.1 : restes des tableaux — réglages gardés dans la base (lus, écrits, copie de l'appareil reprise puis retirée), liste des
// contenants en arbre (compartiments sous leur contenant), période du Pressoir (« Vendanges » + du … au …, non gardée), « À réaliser »
// (toutes les dates par défaut), mouvements d'un produit, cartes du journal au téléphone, anglais. Données fictives (base de test 0.145.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.145.0-alpha.1-tableaux.json', import.meta.url), 'utf8');
const F = JSON.parse(fx); const B = F.contenants.find((c) => c.nom === 'Belon fictif B');
// réglage fait par la 0.143/0.144 sur l'appareil (analyses : tri par date croissante) — doit être lu tant que la base n'en a pas
const local = JSON.stringify({ v: 1, u: { _: { analyses: { tri: { col: 'Date', sens: 'asc' }, le: '2026-12-18T10:00:00Z' } } } });
const init = `if (!localStorage.getItem('t222')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('oenotrack-tableaux', ${JSON.stringify(local)}); localStorage.setItem('t222', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const loc = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-tableaux') || 'null'));
const titres = (page) => page.locator('[data-journal] [data-tab="journal-ops"] thead th[data-tab-col]').evaluateAll((L) => L.map((e) => e.getAttribute('data-tab-col')));
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1000 }, init });
  // 1. journal : ordre, colonne masquée et tri lus dans la base
  await page.click('#tab-ops'); await page.waitForTimeout(600);
  const t0 = await titres(page);
  ok('1. journal : colonnes, ordre et tri lus dans la base (Volume après Opération, Détail masquée, tri par volume)', t0.join('|') === 'Date|Opération|Volume|Lots|Contenants|Opérateur(s)|Contrôle'
    && (await page.locator('[data-journal] th[data-tab-col="Volume"]').getAttribute('aria-sort')) === 'descending', t0);
  // 2. masquer « Lots » : gardé dans la base pour la personne de l'appareil, rien sur l'appareil
  await page.locator('[data-journal] th[data-tab-col="Lots"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-tab-menu="Lots"] [data-tab-masquer]').click(); await page.waitForTimeout(500);
  let d = await db(page); let e = (d.tableauxReglages || []).find((x) => x.tableau === 'journal-ops');
  ok('2. masquer « Lots » : réglage écrit dans la base (« _ »), jamais sur l’appareil', !!e && e.personne === '_' && e.masquees.includes('Lots') && e.masquees.includes('Détail') && !(((await loc(page)) || { u: {} }).u._ || {})['journal-ops'], e);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-ops'); await page.waitForTimeout(500);
  ok('2. … après rechargement : « Lots » toujours masquée', !(await titres(page)).includes('Lots'));
  // 3. réglage de l'appareil (0.143) lu, puis repris dans la base et retiré de l'appareil au réglage suivant
  await page.click('#tab-analyses'); await page.waitForTimeout(700);
  const thD = page.locator('[data-tab="analyses"] th[data-tab-col="Date"]');
  ok('3. analyses : le tri gardé sur l’appareil par une version d’avant est lu', (await thD.getAttribute('aria-sort')) === 'ascending', await thD.getAttribute('aria-sort'));
  await thD.click(); await page.waitForTimeout(300); await page.locator('[data-tab-menu="Date"] [data-tab-tri="desc"]').click(); await page.waitForTimeout(500);
  d = await db(page); e = (d.tableauxReglages || []).find((x) => x.tableau === 'analyses');
  ok('3. … trié de nouveau : gardé dans la base, retiré de l’appareil', !!e && e.tri.sens === 'desc' && !(((await loc(page)) || { u: {} }).u._ || {}).analyses, [e, await loc(page)]);
  await page.keyboard.press('Escape');
  // 4. liste des contenants : tri par nom décroissant (base), compartiments toujours sous leur contenant
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  const s = page.locator('.sitebar button', { hasText: 'Tous les sites' }); if (await s.count()) { await s.first().click(); await page.waitForTimeout(300); }
  await page.locator('[role=tab]', { hasText: 'Contenants (liste)' }).first().click(); await page.waitForTimeout(600);
  const noms = await page.locator('[data-tab="contenants"] tbody tr td b').evaluateAll((L) => L.map((x) => x.textContent.trim()));
  const iB = noms.indexOf('Belon fictif B');
  ok('4. liste des contenants : tri par nom décroissant gardé dans la base ; les trois compartiments juste sous leur belon', iB >= 0 && (await page.locator('[data-tab="contenants"] th[data-tab-col="Nom"]').getAttribute('aria-sort')) === 'descending'
    && noms.slice(iB + 1, iB + 4).join('|') === 'Belon fictif B · 3|Belon fictif B · 2|Belon fictif B · 1', noms.slice(0, 12));
  await page.locator('[data-tab="contenants"] th[data-tab-col="Nom"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-tab-menu="Nom"] [data-tab-filtre-q]').fill('· 2'); await page.waitForTimeout(400); await page.keyboard.press('Escape');
  const noms2 = await page.locator('[data-tab="contenants"] tbody tr td b').evaluateAll((L) => L.map((x) => x.textContent.trim()));
  ok('4. … filtre « · 2 » : chaque compartiment trouvé reste sous son contenant', noms2.includes('Belon fictif B') && noms2.indexOf('Belon fictif B · 2') === noms2.indexOf('Belon fictif B') + 1 && noms2.includes('Citerne fictive C'), noms2);
  // 5. Pressoir : « Vendanges » + du … au … (non gardé)
  await page.click('#tab-pressoir'); await page.waitForTimeout(600);
  const pz = page.locator('[data-tab-periode-locale]').first(); const nP0 = await page.locator('tbody tr', { has: page.locator('[data-num-pesee]') }).count();
  ok('5. Pressoir : période « Toutes les vendanges 2026 » proposée sur le registre des pesées', (await pz.count()) === 1 && /Toutes les vendanges 2026/.test(await txt(pz.locator('option').first())) && nP0 === 4, nP0);
  await pz.locator('select').selectOption('dates'); await page.waitForTimeout(300);
  await pz.locator('[data-tab-du]').fill('2026-09-11'); await pz.locator('[data-tab-au]').fill('2026-09-12'); await page.waitForTimeout(500);
  const nP1 = await page.locator('tbody tr', { has: page.locator('[data-num-pesee]') }).count();
  ok('5. … du 11 au 12 septembre : deux pesées ; rien de gardé dans la base', nP1 === 2 && !((await db(page)).tableauxReglages || []).some((x) => x.periode && x.periode.du === '2026-09-11'), nP1);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-pressoir'); await page.waitForTimeout(600);
  ok('5. … après rechargement : de nouveau toutes les vendanges', (await page.locator('[data-tab-periode-locale] select').first().inputValue()) === 'tout' && (await page.locator('tbody tr', { has: page.locator('[data-num-pesee]') }).count()) === 4);
  // 6. « À réaliser » : toutes les dates par défaut
  await page.click('#tab-previsions'); await page.waitForTimeout(600);
  const pv = page.locator('select[data-tab-periode-choix]').first();
  ok('6. « À réaliser & fiches » : choix de la période, toutes les dates par défaut', (await pv.count()) === 1 && (await pv.inputValue()) === 'tout', await pv.count());
  const nPv = () => page.locator('[data-tab="previsions"] tbody tr').count(); const n6 = await nPv();
  await pv.selectOption('dates'); await page.waitForTimeout(300); const zp = page.locator('[data-tab-barre="previsions"]');
  await zp.locator('[data-tab-du]').fill('2026-12-01'); await zp.locator('[data-tab-au]').fill('2026-12-31'); await page.waitForTimeout(500);
  ok('6. … du 1er au 31 décembre 2026 : seulement le sulfitage prévu (le relevé de mars 2027 caché)', n6 === 2 && (await nPv()) === 1, [n6, await nPv()]);
  // 7. mouvements d'un produit : période (toutes par défaut)
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('select:has(option[value="mouv"])').first().selectOption('mouv'); await page.waitForTimeout(700);
  const mv = page.locator('[data-mouvements] select[data-tab-periode-choix]');
  ok('7. mouvements d’un produit : choix de la période, toutes les dates par défaut', (await mv.count()) === 1 && (await mv.inputValue()) === 'tout', await mv.count());
  await page.screenshot({ path: SC + '/shots/t222-mouvements.png' });
  ok('7. aucune erreur', !errors.length, errors);
  await browser.close();
}
{ // 8. téléphone : cartes du journal sans les colonnes masquées ; anglais
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init });
  await page.click('#tab-ops').catch(() => {}); await page.waitForTimeout(700);
  const cartes = page.locator('[data-journal] .card');
  ok('8. téléphone : cartes du journal sans la colonne masquée (Détail), avec le volume', (await cartes.count()) > 0 && (await page.locator('[data-journal] [data-carte-col="Détail"]').count()) === 0 && (await page.locator('[data-journal] [data-carte-col="Volume"]').count()) > 0, await cartes.count());
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-pressoir').catch(() => {}); await page.waitForTimeout(700);
  ok('8. anglais : « Whole 2026 harvest »', /Whole 2026 harvest/.test(await txt(page.locator('[data-tab-periode-locale] option').first())), await txt(page.locator('[data-tab-periode-locale] option').first()));
  await page.screenshot({ path: SC + '/shots/t222-tel.png' });
  ok('8. aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT VERT'); process.exit(ko ? 1 : 0);
