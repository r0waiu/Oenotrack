// 0.115.0-alpha.1 (audit des opérations, lot 7, OP48) : formulaires propres personnalisables — relevé de cuve close : « ⚙ Personnaliser ce
// formulaire », champ masqué, champ personnalisé obligatoire (refusé vide sous le champ, puis enregistré dans op.champs), « Afficher tous
// les champs » ; froid : « Équipements utilisés (0) » replié, ouvert d'office quand un équipement est choisi, gardé avec l'opération ;
// catalogue du froid : types d'origine ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const afficher = async (page, ids) => { await page.evaluate((ids) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.lists.operations.forEach((o) => { if (ids.includes(o.id)) o.masque = false; }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, ids); await page.reload(); await page.waitForTimeout(900); };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(400); const j = page.getByRole('tab', { name: /^(Journal|Log)/ }); if (await j.count()) { await j.first().click(); await page.waitForTimeout(400); } if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('button[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); } await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const fermer = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(400); };
const DATE = '2026-11-27T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE });
  await afficher(page, ['suivi_cuve_close']);
  const ov = () => page.locator('.overlay').last();
  // 1. relevé de cuve close : barre de personnalisation
  await ouvrirOp(page, 'suivi_cuve_close'); let f = ov();
  ok('1 : relevé de cuve close — formulaire propre avec « ⚙ Personnaliser ce formulaire »', (await f.locator('[data-cuve-close-form="suivi"]').count()) === 1 && (await f.locator('[data-form-propre="suivi_cuve_close"] [data-form-propre-personnaliser]').count()) === 1);
  await f.locator('[data-form-propre-personnaliser]').click(); await page.waitForTimeout(600); let e = ov();
  const tt = await txt(e);
  ok('1 : éditeur — champs du relevé (Cuve close indispensable, Pression, Densité), sans champ d’autre formulaire', (await e.locator('[data-fe-type="cuve_close_releve"]').count()) === 1 && (await e.locator('[data-fe-champ="portionId"] button[role="radio"][disabled]').count()) === 3 && (await e.locator('[data-fe-champ="densite"]').count()) === 1 && (await e.locator('[data-fe-champ="prepUses"]').count()) === 0 && /Formulaire propre de l’opération/.test(tt), tt.slice(0, 500));
  // masquer la densité ; champ personnalisé obligatoire
  await e.locator('[data-fe-champ="densite"] button[role="radio"][aria-label="Masqué"]').click();
  await e.getByRole('button', { name: '＋ Ajouter un champ' }).click(); await page.waitForTimeout(400); let c = ov();
  await c.locator('input[aria-label="Nom du champ"]').fill('Manomètre contrôlé par'); await c.getByText('Obligatoire pour valider').click();
  await c.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  await ov().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800);
  let d = await db(page); const fr = (d.formulaires || []).find((x) => x.id === 'suivi_cuve_close'); const cp = fr && (fr.perso || [])[0];
  ok('1 : réglage enregistré pour l’opération (densité masquée, champ obligatoire)', fr && fr.champs.densite && fr.champs.densite.vis === 'masque' && cp && cp.obligatoire && cp.label === 'Manomètre contrôlé par', fr);
  f = ov(); let tf = await txt(f);
  ok('1 : formulaire suivi — densité cachée, champ ajouté marqué obligatoire, « Afficher tous les champs (1 masqué) »', (await f.locator('[aria-label="Densité"]').count()) === 0 && /Manomètre contrôlé par\s*\*/.test(tf) && /Afficher tous les champs \(1 masqué\)/.test(tf), tf.slice(0, 600));
  // valider sans le champ obligatoire : refusé sous le champ, rien d'enregistré
  const n0 = d.ops.length;
  await f.locator('[aria-label="Cuve close"]').first().click(); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(200); await f.locator('input[aria-label="Pression"]').fill('5,2');
  await f.locator('[data-cuve-close-ok]').click(); await page.waitForTimeout(600);
  d = await db(page);
  ok('2 : champ obligatoire vide — refusé, message sous le champ, rien d’enregistré', d.ops.length === n0 && (await f.locator(`[data-champ-perso="${cp.id}"] .champ-erreur, [data-champ-perso="${cp.id}"] [aria-invalid="true"]`).count()) >= 1);
  await f.locator(`[data-champ-perso="${cp.id}"] input`).first().fill('Camille'); await f.locator('[data-cuve-close-ok]').click(); await page.waitForTimeout(800);
  d = await db(page); const op = d.ops.find((o) => o.sousType === 'suivi_cuve_close');
  ok('2 : enregistré — la valeur est gardée dans op.champs avec son libellé', d.ops.length === n0 + 1 && op && (op.champs || []).some((x) => x.label === 'Manomètre contrôlé par' && x.valeur === 'Camille') && op.cuveClose && op.cuveClose.pression === 5.2, op);
  // 3. froid : équipements repliés, ouverts d'office une fois choisis, gardés
  await ouvrirOp(page, 'froid'); f = ov();
  // 0.201.0-alpha.1 : les champs repliés sont réunis dans « Plus de champs » (plus de bloc « Équipements utilisés (0) » sur place)
  const plus = f.locator('details[data-champs-plus]'); let eqd = plus.locator('[data-cf-replie="equipementIds"]');
  ok('3 : froid — « Équipements utilisés » rangé dans « Plus de champs », replié, aucun choisi', (await eqd.count()) === 1 && (await eqd.getAttribute('data-cf-compte')) === '0' && (await plus.getAttribute('open')) === null && /Plus de champs \(\d+\)/.test(await txt(plus.locator('> summary'))));
  await plus.locator('> summary').click(); await page.waitForTimeout(200);
  ok('3 : aucun équipement de froid dans le parc : tous proposés, signalé', (await f.locator('[data-eq-aucun-associe]').count()) === 1 && /Pompe à pistons/.test(await txt(eqd)));
  await eqd.getByText('Pompe à pistons').first().click(); await page.waitForTimeout(200);
  ok('3 : équipement choisi — compté dans le bloc (« dont 1 rempli(s) »)', (await eqd.getAttribute('data-cf-compte')) === '1' && /dont 1 rempli/.test(await txt(plus.locator('> summary'))));
  { const cb = f.locator('[data-champ="portionId"] input, [data-champ="portionId"] select').first(); if ((await cb.evaluate((x) => x.tagName)) === 'SELECT') await cb.selectOption({ index: 1 }); else { await cb.click(); await page.waitForTimeout(200); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); } await page.waitForTimeout(300); }
  await page.screenshot({ path: `${SC}/shots/t190-froid.png` });
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800);
  d = await db(page); const fo = d.ops.filter((o) => o.type === 'froid').slice(-1)[0];
  ok('3 : froid enregistré avec la pompe', fo && JSON.stringify(fo.equipementIds) === '["pompe"]', fo && { id: fo.id, eq: fo.equipementIds });
  if (fo) { await page.click('#tab-ops'); await page.waitForTimeout(400); }
  // 4. catalogue du froid : types d'origine « Froid et thermorégulation »
  await page.getByRole('tab', { name: /Catalogue/ }).click(); await page.waitForTimeout(600);
  await page.locator('[data-op="froid"] button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(500); f = ov();
  ok('4 : catalogue du froid — « Froid et thermorégulation » coché d’origine', (await f.locator('[data-op-equip-type="froid"]').getAttribute('aria-pressed')) === 'true' && /Réglage d’origine de l’opération/.test(await txt(f.locator('[data-op-equipements]'))));
  await fermer(page);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await afficher(page, ['suivi_cuve_close']);
  await ouvrirOp(page, 'suivi_cuve_close'); let f = page.locator('.overlay').last();
  ok('5 : anglais au téléphone — « ⚙ Customise this form »', /Customise this form/.test(await txt(f.locator('[data-form-propre]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await ouvrirOp(page, 'froid'); f = page.locator('.overlay').last();
  const t = ((await f.locator('details[data-champs-plus]').textContent()) || '').replace(/\s+/g, ' ');
  ok('5 : « More fields (n) » avec « Equipment used »', /More fields \(\d+\)/.test(t) && /Equipment used/.test(t), t.slice(0, 300));
  ok('5 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${SC}/shots/t190-anglais.png` });
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
