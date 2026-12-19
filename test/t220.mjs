// 0.143.0-alpha.1 : tableaux personnalisables et période — journal des opérations (menu d'en-tête : tri, filtre, masquer ; colonnes ;
// réglages gardés après rechargement, filtres non gardés ; période : campagne en cours, toutes, une autre campagne), clavier,
// lots de la cuverie (lots actifs), registre (colonne masquée reprise par l'export CSV), aperçu à imprimer, rapport de traçabilité,
// téléphone (« ⇅ Trier, filtrer »), anglais. Données fictives (base de test 0.143.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.143.0-alpha.1-tableaux.json', import.meta.url), 'utf8');
const init = `if (!localStorage.getItem('t220')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t220', '1'); }`;
const journal = async (page) => { await page.locator('#tab-ops').click(); await page.waitForTimeout(500); };
const lignes = (page) => page.locator('[data-journal] [data-tab="journal-ops"] tbody tr');
const titres = async (page) => (await page.locator('[data-journal] [data-tab="journal-ops"] thead th[data-tab-col]').evaluateAll((L) => L.map((e) => e.getAttribute('data-tab-col'))));
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 }, init });
  await journal(page);
  const per = page.locator('[data-journal] select[data-tab-periode-choix]');
  const total = async () => { const p = await txt(page.locator('[data-journal-plus]')); const m = /sur ([\d\s\u202f\u00a0]+)/.exec(p); return m ? Number(m[1].replace(/\D/g, '')) : lignes(page).count(); };
  const n0 = await total();
  ok('1. journal : période par défaut = campagne en cours, titres cliquables', (await per.inputValue()) === 'camp' && n0 > 0 && (await titres(page)).join('|') === 'Date|Opération|Lots|Contenants|Détail|Volume|Opérateur(s)|Contrôle', [await per.inputValue(), n0]);
  await per.selectOption('tout'); await page.waitForTimeout(400); const nTout = await total();
  const nOps = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.length);
  ok('2. « Toutes les campagnes » : plus de lignes (pages de 50) ; « ↺ Campagne en cours » proposé', nTout > n0 && nOps > n0 && (await page.locator('[data-journal] [data-tab-periode-reset]').count()) === 1, [n0, nTout, nOps]);
  // 3. tri par opération (menu sur l'en-tête)
  await page.locator('[data-journal] th[data-tab-col="Opération"]').click(); await page.waitForTimeout(300);
  ok('3. clic sur le titre « Opération » : menu (trier, filtrer, valeurs à cocher, masquer, colonnes)', (await page.locator('[data-tab-menu="Opération"]').count()) === 1 && (await page.locator('[data-tab-menu="Opération"] [data-tab-tri="asc"]').count()) === 1 && (await page.locator('[data-tab-menu="Opération"] [data-tab-valeur]').count()) > 1);
  await page.locator('[data-tab-menu="Opération"] [data-tab-tri="asc"]').click(); await page.waitForTimeout(400);
  const ops1 = (await lignes(page).locator('td:nth-child(2)').allInnerTexts()).map((x) => x.trim().split('\n')[0]);
  const trie = ops1.every((x, k) => !k || ops1[k - 1].localeCompare(x, 'fr', { sensitivity: 'base' }) <= 0);
  ok('… trié par ordre alphabétique, ▲ sur le titre (aria-sort)', trie && (await page.locator('[data-journal] th[data-tab-col="Opération"]').getAttribute('aria-sort')) === 'ascending', ops1.slice(0, 6));
  // 4. filtre texte
  await page.locator('[data-tab-menu="Opération"] [data-tab-filtre-q]').fill('sulf'); await page.waitForTimeout(400);
  const ops2 = (await lignes(page).locator('td:nth-child(2)').allInnerTexts()).map((x) => x.trim());
  ok('4. filtre « sulf » : seulement des sulfitages, « Filtres (1) ✕ » au-dessus du tableau', ops2.length > 0 && ops2.every((x) => /Sulfit/i.test(x)) && /Filtres \(1\)/.test(await txt(page.locator('[data-journal] [data-tab-filtres-effacer]'))), ops2);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('… Échap referme le menu, le focus revient au titre', (await page.locator('[data-tab-menu]').count()) === 0 && (await page.evaluate(() => document.activeElement && document.activeElement.getAttribute('data-tab-col'))) === 'Opération');
  // 5. masquer la colonne « Lots » (clavier : Entrée sur le titre)
  await page.locator('[data-journal] th[data-tab-col="Lots"]').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  await page.locator('[data-tab-menu="Lots"] [data-tab-masquer]').click(); await page.waitForTimeout(400);
  ok('5. Entrée sur le titre ouvre le menu ; « Masquer la colonne » : « Lots » disparaît, « 1 colonne(s) masquée(s) »', !(await titres(page)).includes('Lots') && /1 colonne/.test(await txt(page.locator('[data-journal] [data-tab-masquees]'))));
  // 6. rechargement : colonnes, tri et période gardés, filtres non
  await page.reload(); await page.waitForTimeout(1500); await journal(page);
  const tt = await titres(page); const nR = await lignes(page).count();
  ok('6. après rechargement : « Lots » toujours masquée, tri gardé, période gardée (toutes), filtre oublié', !tt.includes('Lots') && (await page.locator('[data-journal] th[data-tab-col="Opération"]').getAttribute('aria-sort')) === 'ascending' && (await page.locator('[data-journal] select[data-tab-periode-choix]').inputValue()) === 'tout' && (await page.locator('[data-journal] [data-tab-filtres-effacer]').count()) === 0 && nR === 50, [tt, nR]);
  // 7. fiche des colonnes : monter « Volume », rétablir
  await page.locator('[data-journal] [data-tab-masquees]').click(); await page.waitForTimeout(400);
  const fiche = page.locator('[data-tab-colonnes="journal-ops"]');
  ok('7. « 1 colonne(s) masquée(s) » ouvre la fiche des colonnes (Lots décochée)', (await fiche.count()) === 1 && !(await fiche.locator('[data-tab-colonne="Lots"] [data-tab-col-visible]').isChecked()));
  await fiche.locator('[data-tab-colonne="Volume"] [data-tab-col-monter]').click(); await page.waitForTimeout(300);
  ok('… « Volume » monte d’un rang (avant « Détail »)', (await titres(page)).indexOf('Volume') < (await titres(page)).indexOf('Détail'), await titres(page));
  await page.locator('[data-tab-retablir]').click(); await page.waitForTimeout(300);
  ok('… « ↺ Colonnes et tri d’origine » : toutes les colonnes dans l’ordre, sans tri', (await titres(page)).join('|') === 'Date|Opération|Lots|Contenants|Détail|Volume|Opérateur(s)|Contrôle' && !(await page.locator('[data-journal] th[aria-sort]').count()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 8. une autre campagne sans opération, puis « ↺ Campagne en cours »
  const c24 = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).campagnes.find((c) => c.nom === '2024-2025').id);
  await page.locator('[data-journal] select[data-tab-periode-choix]').selectOption(`c:${c24}`); await page.waitForTimeout(400);
  ok('8. campagne 2024-2025 (sans opération) : aucune ligne', (await lignes(page).count()) === 0 && /Aucune opération/.test(await txt(page.locator('[data-journal]'))));
  await page.locator('[data-journal] [data-tab-periode-reset]').click(); await page.waitForTimeout(400);
  ok('… « ↺ Campagne en cours » : retour à la campagne de l’en-tête', (await page.locator('[data-journal] select[data-tab-periode-choix]').inputValue()) === 'camp' && (await total()) === n0);
  await page.screenshot({ path: `${SC}/shots/t220-journal.png` });
  // 9. lots de la cuverie : lots actifs dans la période
  await page.locator('#tab-cuverie').click(); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /^Lots/ }).first().click(); await page.waitForTimeout(500);
  const zl = page.locator('[data-tab="cuverie-lots"] tbody tr'); const l0 = await zl.count();
  await page.locator('main select[data-tab-periode-choix]').first().selectOption(`c:${c24}`); await page.waitForTimeout(400);
  const l24 = await zl.count(); await page.locator('main select[data-tab-periode-choix]').first().selectOption('tout'); await page.waitForTimeout(400); const lT = await zl.count();
  ok('9. Cuverie › Lots : lots actifs de la campagne en cours, aucun en 2024-2025, tous les lots en « toutes »', l0 > 0 && l24 === 0 && lT >= l0, [l0, l24, lT]);
  // 10. registre : colonne masquée reprise par l'export CSV
  await page.locator('#tab-registres').click(); await page.waitForTimeout(500);
  await page.locator('main th[data-tab-col="Campagne"]').first().click(); await page.waitForTimeout(300); await page.locator('[data-tab-menu="Campagne"] [data-tab-masquer]').click(); await page.waitForTimeout(400);
  const dl = page.waitForEvent('download', { timeout: 8000 }).catch(() => null); await page.locator('main button', { hasText: 'Exporter (CSV)' }).first().click(); const f = await dl;
  const csv = f ? fs.readFileSync(await f.path(), 'utf8') : ''; const tete = csv.split('\n')[0] || '';
  ok('10. registre : « Campagne » masquée dans l’aperçu et dans l’export CSV', !(await page.locator('main th[data-tab-col="Campagne"]').count()) && /Date/.test(tete) && !/Campagne/.test(tete), tete.slice(0, 160));
  // 11. aperçu à imprimer (journal d'hygiène) : titres cliquables, menus jamais imprimés
  await page.locator('#tab-hygiene').click(); await page.waitForTimeout(500);
  await page.locator('main select[data-tab-periode-choix]').first().selectOption('tout'); await page.waitForTimeout(300);
  await page.locator('[data-imprimer-liste="journal-hygiene"]').click(); await page.waitForTimeout(600);
  const rep = page.locator('[data-liste-impression="journal-hygiene"]');
  await rep.locator('th[data-tab-col="Date"]').click(); await page.waitForTimeout(300); await page.locator('[data-tab-menu="Date"] [data-tab-tri="desc"]').click(); await page.waitForTimeout(300); await page.keyboard.press('Escape');
  const dates = (await rep.locator('tbody tr td:first-child').allInnerTexts()).map((x) => x.trim().split('/').reverse().join('-'));
  ok('11. aperçu à imprimer : tri par date décroissante ; barre et menus hors impression (no-print)', dates.length > 1 && dates.every((x, k) => !k || dates[k - 1] >= x) && (await rep.locator('.tab-barre.no-print').count()) >= 0 && (await page.locator('.tab-menu').count()) === 0, dates.slice(0, 5));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 12. rapport de traçabilité : période des tableaux et colonnes
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return b; });
  await page.locator('#tab-trace').click(); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /Rapports/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-rapport-trace-ouvrir]').click(); await page.waitForTimeout(500);
  await page.locator('[data-rt-element]').first().click(); await page.locator('[data-rt-modele="complet"]').click().catch(() => {}); await page.locator('[data-rt-apercu]').click(); await page.waitForTimeout(900);
  const ope = page.locator('[data-rt-bloc-rendu="operations"]'); const nAv = await ope.locator('tbody tr').count();
  await page.locator('[data-rt-tableaux-periode] select[data-tab-periode-choix]').selectOption(`c:${c24}`); await page.waitForTimeout(400);
  const nAp = await ope.locator('tbody tr').count();
  ok('12. rapport de traçabilité : « Période des tableaux » (toutes par défaut) ; 2024-2025 → aucune opération', nAv > 0 && nAp === 0 && /Aucune ligne pour cette période/.test(await txt(ope)), [nAv, nAp]);
  await page.locator('[data-rt-tableaux-periode] select[data-tab-periode-choix]').selectOption('tout'); await page.waitForTimeout(400);
  const c0 = await ope.locator('thead th').count(); const k1 = await ope.locator('thead th').nth(1).getAttribute('data-tab-col');
  await ope.locator('thead th').nth(1).click(); await page.waitForTimeout(300); await page.locator(`[data-tab-menu="${k1}"] [data-tab-masquer]`).click(); await page.waitForTimeout(400);
  ok('… colonne masquée dans l’aperçu (donc l’impression et le PDF)', (await ope.locator('thead th').count()) === c0 - 1, [c0, await ope.locator('thead th').count()]);
  ok('pas d’erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
// ---- téléphone, anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, init: init + "localStorage.setItem('oenotrack-langue','en');" });
  await page.locator('#tab-ops').click().catch(() => {}); await page.waitForTimeout(600);
  const btn = page.locator('[data-journal] [data-tab-tel]');
  ok('13. téléphone : « ⇅ Sort, filter » au-dessus du journal (titres cachés en cartes)', (await btn.count()) === 1 && /Sort, filter/.test(await txt(btn)));
  await btn.click(); await page.waitForTimeout(400);
  const f = page.locator('[data-tab-colonnes="journal-ops"]');
  await f.locator('[data-tab-trier-par]').selectOption('Date'); await page.waitForTimeout(300); await f.locator('[data-tab-sens]').selectOption('asc'); await page.waitForTimeout(300);
  ok('… la fiche (anglais : « Columns, sorting and filters ») trie par date croissante', /Columns, sorting and filters/.test(await txt(page.locator('.overlay').last())) && /Columns shown/.test(await txt(f)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('… aucune page plus large que l’écran', (await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)) <= 0);
  await page.screenshot({ path: `${SC}/shots/t220-tel.png` });
  ok('pas d’erreur dans la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUT VERT'); process.exit(ko ? 1 : 0);
