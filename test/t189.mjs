// 0.114.0-alpha.1 (audit des opérations, lot 7) : équipements proposés selon l'opération — soutirage : pompes seulement, autres
// équipements repliés ; catalogue : type ajouté et équipement choisi un par un, enregistrés, suivis par le formulaire ; « Proposer tous
// les équipements » ; filtration : « Pertes (facultatif) » ; création d'une opération sur un nouveau comportement (sortie de flacons,
// nature prélèvement ; réception de vin) ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(400); const j = page.getByRole('tab', { name: /^Journal/ }); if (await j.count()) { await j.first().click(); await page.waitForTimeout(400); } if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('button[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); } await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const fermer = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
const catalogue = async (page) => { await page.click('#tab-ops'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Catalogue/ }).click(); await page.waitForTimeout(600); };
const DATE = '2026-11-27T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE });
  const ov = () => page.locator('.overlay').last();
  const d0 = await db(page); const eq = (d0.lists.equipements || []).map((e) => e.label);
  // 1. soutirage : pompes seulement
  await ouvrirOp(page, 'soutirage'); let f = ov(); let box = f.locator('[data-eq-associes]');
  let a = await txt(box.locator('> div').first()); let autres = f.locator('[data-eq-autres]');
  ok('1 : soutirage — seuls les équipements de pompage proposés (« Pompe à pistons ») ; « Autres équipements (n) » replié avec les filtres', /Pompe à pistons/.test(a) && !/Filtre/.test(a) && (await autres.count()) === 1 && (await autres.getAttribute('open')) === null && /Autres équipements \(\d+\)/.test(await txt(autres.locator('summary'))), { a, eq });
  await autres.locator('summary').click(); await page.waitForTimeout(200);
  ok('1 : « Autres équipements » ouvert : le filtre à plaques reste accessible', /Filtre à plaques/.test(await txt(autres)));
  await page.screenshot({ path: `${SC}/shots/t189-soutirage.png` }); await fermer(page);
  // 2. catalogue : soutirage, type « Filtration » ajouté + « Tireuse » choisie, enregistré
  await catalogue(page); await page.locator('[data-op="soutirage"] button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(500); f = ov();
  const g = f.locator('[data-op-equipements]');
  ok('2 : catalogue — « Équipements proposés dans le formulaire », réglage d’origine (Pompes, tuyaux et raccords coché)', (await g.count()) === 1 && (await g.locator('[data-op-equip-type="transfert"]').getAttribute('aria-pressed')) === 'true' && /Réglage d’origine de l’opération/.test(await txt(g)));
  await g.locator('[data-op-equip-type="filtration"]').click(); await g.locator('[data-op-equip-id="tireuse"]').click(); await page.waitForTimeout(200);
  ok('2 : modifié — « Réglage de l’exploitation », « ↺ Réglage d’origine » proposé', /Réglage de l’exploitation/.test(await txt(g)) && (await g.locator('[data-op-equip-origine]').count()) === 1);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
  let d = await db(page); let so = d.lists.operations.find((o) => o.id === 'soutirage');
  ok('2 : enregistré dans le catalogue : types pompes + filtration, tireuse', so && JSON.stringify(so.equipements) === '{"types":["transfert","filtration"],"ids":["tireuse"]}', so && so.equipements);
  await ouvrirOp(page, 'soutirage'); f = ov(); a = await txt(f.locator('[data-eq-associes] > div').first());
  ok('2 : le formulaire suit le réglage : pompe, filtres et tireuse proposés', /Pompe à pistons/.test(a) && /Filtre à plaques/.test(a) && /Tireuse/.test(a), a); await fermer(page);
  // 3. « Proposer tous les équipements »
  await catalogue(page); await page.locator('[data-op="soutirage"] button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-op-equip-tous]').click(); await page.waitForTimeout(200); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
  d = await db(page); so = d.lists.operations.find((o) => o.id === 'soutirage');
  await ouvrirOp(page, 'soutirage'); f = ov();
  ok('3 : « Proposer tous les équipements » : réglage vide, tous proposés, aucun « Autres équipements »', JSON.stringify(so.equipements) === '{"types":[],"ids":[]}' && (await f.locator('[data-eq-filtre="non"]').count()) === 1 && (await f.locator('[data-eq-autres]').count()) === 0); await fermer(page);
  // 4. filtration : « Pertes (facultatif) »
  await ouvrirOp(page, 'filtration'); f = ov(); const tf = await txt(f);
  ok('4 : filtration — « Pertes (facultatif) », plus « Pertes de filtration »', /Pertes \(facultatif\)/.test(tf) && !/Pertes de filtration/.test(tf)); await fermer(page);
  // 5. nouvelle opération sur un nouveau comportement : sortie de flacons (prélèvement)
  await catalogue(page); await page.getByRole('button', { name: '＋ Nouvelle opération' }).click(); await page.waitForTimeout(500); f = ov();
  const nb = await f.locator('input[name="op-base"]').count();
  await f.locator('input[aria-label="Nom de l’opération"]').fill('Prélèvement pour l’œnothèque');
  await f.locator('label', { hasText: 'Sortie de flacons sur lattes' }).click(); await page.waitForTimeout(200);
  const grp = await f.locator('select[aria-label="Groupe"]').inputValue();
  await f.locator('select[aria-label="Nature de la sortie"]').selectOption('prelevement');
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
  d = await db(page); const np = d.lists.operations.find((o) => o.label === 'Prélèvement pour l’œnothèque');
  ok('5 : quinze comportements proposés ; sortie de flacons créée (groupe « Tirage & flacons », nature prélèvement)', nb === 15 && grp === 'Tirage & flacons' && np && np.base === 'casse' && np.sortie === 'prelevement' && np.custom, { nb, grp, np });
  // 6. réception de vin de l'exploitation
  await page.getByRole('button', { name: '＋ Nouvelle opération' }).click(); await page.waitForTimeout(500); f = ov();
  await f.locator('input[aria-label="Nom de l’opération"]').fill('Reprise de vin de réserve'); await f.locator('label', { hasText: 'Entrée de vin en cave' }).click(); await page.waitForTimeout(200);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
  d = await db(page); const nr = d.lists.operations.find((o) => o.label === 'Reprise de vin de réserve');
  ok('6 : réception de vin créée (comportement « reprise », groupe « Entrées & stock »)', nr && nr.base === 'reprise' && nr.groupe === 'Entrées & stock', nr);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await ouvrirOp(page, 'soutirage'); const f = page.locator('.overlay').last(); const t = ((await f.locator('[data-eq-autres] summary').textContent()) || '').replace(/\s+/g, ' ');
  ok('7 : anglais au téléphone — « Other equipment (n) »', /Other equipment \(\d+\)/.test(t) && !/Autres équipements/.test(t), t.slice(0, 600));
  ok('7 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${SC}/shots/t189-anglais.png` });
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
