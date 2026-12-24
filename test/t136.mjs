// 0.73.0-alpha.1 : entrée de vin et reprise de stock dans plusieurs contenants — « ＋ Autre contenant » (un seul lot réparti, ou un lot
// par contenant aux codes en série), erreur sous le champ, rappel dans une opération enregistrée ; sélection multiple du plan :
// « ⋯ Autres opérations » (entrée de vin préremplie, opération du catalogue en saisie groupée, hygiène sur plusieurs cuves) ;
// anglais au téléphone
import { open, pick } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const enregistrer = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 1300 } });
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Cuverie d’Épernay' }).click(); await page.waitForTimeout(400);
  await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300);
  // contenants vides du site d'Épernay, d'après l'état rejoué
  let d = await db(page);
  const R = await page.evaluate(() => (typeof replay === 'function' ? Object.values(replay(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).portions).filter((p) => p.vol > 0.5).map((p) => p.contenantId) : null));
  const occ = new Set(R || []); const vide = (c) => c.statut !== 'archive' && !occ.has(c.id);
  const V = [...d.contenants.filter((c) => c.siteId === 'site1' && vide(c)), ...d.contenants.filter((c) => c.siteId !== 'site1' && vide(c))];
  ok('contenants vides disponibles pour le test (deux à Épernay)', V.length >= 4 && V.slice(0, 2).every((c) => c.siteId === 'site1'), V.length);
  // 1. sélection multiple → ⋯ Autres opérations → Reprise de stock : formulaire prérempli avec les deux contenants
  await page.locator('button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300);
  for (const c of V.slice(0, 2)) { await page.locator('.pitem', { hasText: c.nom }).first().click(); await page.waitForTimeout(200); }
  const autres = page.locator('[data-selbar] [data-selbar-autres]');
  ok('1 : barre de sélection — « ⋯ Autres opérations »', (await autres.count()) === 1 && /Autres opérations/.test(await autres.innerText()));
  await autres.click(); await page.waitForTimeout(300);
  const items = await page.locator('[data-selbar-op]').evaluateAll((els) => els.map((e) => e.getAttribute('data-selbar-op')));
  ok('1 : menu — entrée de vin, reprise, entrée de moûts, hygiène, rapport, opérations du catalogue (bâtonnage…)', ['entree_vin', 'entree_mout', 'hygiene', 'rapport'].every((x) => items.includes(x)) && !items.includes('reprise') /* 0.95.0-alpha.2 : la réception de vin dit son origine */ && items.some((x) => /^op:/.test(x)) && items.includes('op:batonnage'), items.join(','));
  await page.locator('[data-selbar-op="entree_vin"]').click(); await page.waitForTimeout(600);
  let f = ov(page); await f.locator('[data-reception-origine]').selectOption('depart'); await page.waitForTimeout(200); // 0.95.0-alpha.2 : stock de départ (partenaire facultatif)
  ok('1 : reprise de stock — une ligne « Autre contenant » préremplie, case « Un lot par contenant » décochée', (await f.locator('[data-reprise-autre]').count()) === 1 && (await f.locator('[data-reprise-par-contenant] input').isChecked()) === false);
  // volume du premier et du deuxième ; le deuxième oublié → erreur sous son champ
  const vols = f.locator('input[aria-label^="Volume du contenant n°"]');
  await f.locator('.inp.num').first().fill('10');
  await f.locator('[data-champ="code"] input').fill('T136-A'); await f.locator('[data-champ="millesime"] input').fill('2025');
  await enregistrer(f); await page.waitForTimeout(500);
  ok('1 : volume oublié → message sous le champ du contenant n° 2', (await f.locator('[data-champ="autres.0.volL"] .champ-erreur, [data-champ="autres.0.volL"][aria-invalid="true"], [data-champ="autres.0.volL"] [aria-invalid="true"]').count()) >= 1 || /Contenant n° 2 : indiquez le volume/.test(await f.innerText()));
  await vols.nth(0).fill('8'); await enregistrer(f); await page.waitForTimeout(800);
  d = await db(page);
  const ops = d.ops.filter((o) => o.type === 'reprise' && V.slice(0, 2).some((c) => c.id === o.contenantId));
  const lot = d.lots.find((l) => l.code === 'T136-A');
  ok('1 : deux opérations, un seul lot réparti (même lot, « lotPartage »), saisie groupée', ops.length === 2 && !!lot && ops.every((o) => o.lotId === lot.id) && ops.filter((o) => o.lotPartage).length === 1 && new Set(ops.map((o) => o.groupe && o.groupe.id)).size === 1 && (await page.locator('.overlay').count()) === 0, JSON.stringify(ops.map((o) => [o.contenantId, o.volL, o.lotPartage])));
  ok('1 : volumes — 10 et 8 hL', ops.map((o) => Math.round(o.volL)).sort((a, b) => a - b).join(',') === '800,1000');
  await page.locator('[data-selbar] button', { hasText: 'Terminer' }).click().catch(() => {}); await page.waitForTimeout(300);
  // 2. rappel dans une opération enregistrée du lot réparti
  await page.locator('.pitem', { hasText: V[1].nom }).first().click(); await page.waitForTimeout(600);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate((id) => { window.__t136op = id; }, ops[1].id);
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  // 0.74.0-alpha.5 : la saisie répartie tient sur une ligne repliable du journal : « ▸ » montre ses opérations
  const lgGroupe = page.locator('main tr[data-journal-groupe]', { hasText: 'T136-A' }).first();
  if (await lgGroupe.count()) { await lgGroupe.locator('[data-groupe-deplier]').click(); await page.waitForTimeout(300); }
  const ligne = page.locator('tr[data-groupe-membre], tr:not([data-journal-groupe]), .op-ligne, li', { hasText: 'T136-A' }).first();
  const modif = ligne.locator('button', { hasText: 'Modifier' }).first();
  if (await modif.count()) {
    await modif.click(); await page.waitForTimeout(600); f = ov(page);
    ok('2 : opération enregistrée — rappel « Lot réparti dans plusieurs contenants », sans « ＋ Autre contenant »', (await f.locator('[data-reprise-repartie]').count()) === 1 && (await f.locator('[data-reprise-autre-ajouter]').count()) === 0);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  } else ok('2 : opération du lot dans le journal', false);
  // 3. entrée de vin depuis le journal : « ＋ Autre contenant », un lot par contenant (codes en série)
  await page.click('#tab-ops'); await page.waitForTimeout(400);
  const bv = page.locator('main button:text-is("Réception de vin")').first();
  await bv.click(); await page.waitForTimeout(600); f = ov(page);
  const p0 = d.apporteurs.find((a) => a.vendeur) || d.apporteurs[0];
  await pick(page, f.locator('input[aria-label="Partenaire"]').first(), p0.nom.slice(0, 4), p0.nom);
  await pick(page, f.locator('input[placeholder="Contenant…"]').first(), V[2].nom, V[2].nom);
  await f.locator('[data-champ="volL"] input, .inp.num').first().fill('5');
  await f.locator('[data-champ="code"] input').fill('T136-B'); await f.locator('[data-champ="millesime"] input').fill('2025');
  await f.locator('[data-reprise-autre-ajouter]').click(); await page.waitForTimeout(200);
  ok('3 : « ＋ Autre contenant » ajoute une ligne', (await f.locator('[data-reprise-autre]').count()) === 1 && (await f.locator('[data-reprise-par-contenant]').count()) === 1);
  await pick(page, f.locator('input[aria-label="Contenant n° 2"]'), V[3].nom, V[3].nom);
  await f.locator('input[aria-label="Volume du contenant n° 2 (hL)"]').fill('4');
  await f.locator('[data-reprise-par-contenant] input').check(); await page.waitForTimeout(200);
  ok('3 : un lot par contenant — code proposé en série « T136-B-2 »', (await f.locator('[data-reprise-autre-code="0"]').inputValue()) === 'T136-B-2');
  await enregistrer(f); await page.waitForTimeout(800);
  d = await db(page);
  const b1 = d.lots.find((l) => l.code === 'T136-B'); const b2 = d.lots.find((l) => l.code === 'T136-B-2');
  const ob = d.ops.filter((o) => o.type === 'reprise' && o.sousType === 'entree_vin' && [V[2].id, V[3].id].includes(o.contenantId));
  ok('3 : deux lots, mêmes caractéristiques, partenaire, aucune opération partagée', !!b1 && !!b2 && b1.millesime === '2025' && b2.millesime === '2025' && ob.length === 2 && ob.every((o) => !o.lotPartage && o.apporteurId === p0.id) && ob.every((o) => o.groupe && o.groupe.action === 'entree_vin'), JSON.stringify(ob.map((o) => [o.contenantId, o.lotId, o.apporteurId])));
  // 4. sélection multiple → opération du catalogue (bâtonnage) en saisie groupée, puis hygiène sur plusieurs cuves
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300);
  for (const c of V.slice(0, 2)) { await page.locator('.pitem', { hasText: c.nom }).first().click(); await page.waitForTimeout(200); }
  await page.locator('[data-selbar] [data-selbar-autres]').click(); await page.waitForTimeout(300);
  await page.locator('[data-selbar-op="op:batonnage"]').click(); await page.waitForTimeout(700); f = ov(page);
  ok('4 : « Bâtonnage » ouvert sur les deux cuves (0.99.0-alpha.1 : formulaire de l’opération, un autre contenant)', /Bâtonnage/.test(await f.innerText()) && (await f.locator('[data-op-autre]').count()) === 1 && /Valider \(2\)/.test(await f.locator('.sheet-f').innerText()));
  await enregistrer(f); await page.waitForTimeout(800);
  const apres = (await page.locator('.overlay').count()) ? await ov(page).getAttribute('aria-label') : '';
  for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  d = await db(page);
  const bat = d.ops.filter((o) => o.sousType === 'batonnage' && o.groupe && o.groupe.action === 'op:batonnage');
  ok('4 : bâtonnage enregistré dans chaque cuve sans mesure, même groupe, action « op:batonnage »', bat.length === 2 && new Set(bat.map((o) => o.groupe.id)).size === 1, `${apres} ${JSON.stringify(bat.map((o) => o.groupe))}`);
  await page.locator('[data-selbar] [data-selbar-autres]').click().catch(() => {}); await page.waitForTimeout(300);
  if (!(await page.locator('[data-selbar-op="hygiene"]').count())) {
    await page.locator('button', { hasText: '☑ Sélection multiple' }).click().catch(() => {}); await page.waitForTimeout(300);
    for (const c of V.slice(0, 2)) { await page.locator('.pitem', { hasText: c.nom }).first().click(); await page.waitForTimeout(200); }
    await page.locator('[data-selbar] [data-selbar-autres]').click(); await page.waitForTimeout(300);
  }
  await page.locator('[data-selbar-op="hygiene"]').click(); await page.waitForTimeout(700); f = ov(page);
  ok('4 : hygiène — une entrée : première cuve en cible, la seconde dans « Autres cibles »', (await f.locator('[data-hyg-cible]').count()) === 1 && (await f.locator(`[data-hyg-cible="contenant:${V[1].id}"]`).count()) === 1, await f.locator('[data-hyg-cible]').count());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('aucune erreur de page', !errors.length, errors.join(' | '));
  await browser.close();
}
// 5. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn').nth(1).click(); await page.waitForTimeout(400);
  await page.locator('button', { hasText: '☑ Multiple selection' }).click(); await page.waitForTimeout(300);
  await page.locator('.tankgrid > *, .pitem').first().click(); await page.waitForTimeout(200);
  const a = page.locator('[data-selbar] [data-selbar-autres]');
  ok('5 : « ⋯ Other operations » traduit', /Other operations/.test(`${await a.innerText()} ${await a.getAttribute('aria-label')}`), await a.innerText());
  await a.click(); await page.waitForTimeout(300);
  const m = await page.locator('[data-selbar-op="entree_vin"]').locator('xpath=..').innerText();
  ok('5 : menu traduit, aucun reste de français', /Wine intake|Wine receipt|Wine reception|Incoming wine/i.test(m) && !/Remplir ces contenants|Autres opérations|une entrée pour toutes|Saisie groupée/.test(m), m.slice(0, 300));
  await page.locator('[data-selbar-op="entree_vin"]').click(); await page.waitForTimeout(600);
  const f = ov(page); await f.locator('[data-reprise-autre-ajouter]').click().catch(() => {}); await page.waitForTimeout(200);
  const tx = await f.innerText();
  ok('5 : formulaire traduit — « ＋ Other container », « One lot per container »', /＋ Other container/.test(tx) && /One lot per container/.test(tx) && !/Autre contenant|Un lot par contenant/.test(tx), tx.slice(0, 300));
  ok('5 : téléphone — sans débordement horizontal', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  ok('aucune erreur de page (anglais)', !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t136 : entrée de vin dans plusieurs contenants, autres opérations de la sélection multiple)');
process.exit(ko ? 1 : 0);
