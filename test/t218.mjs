// 0.141.0-alpha.1 : lots tirés hors de la Vinification (liste des lots, filtres) et de Tirages › Tirer ; tableau des tirages enregistrés
// en Cave, lot tiré toujours traçable (fiche ouverte depuis la Cave) ; bulletin d'analyses ouvert d'un clic depuis la fiche d'un lot et
// d'un contenant ; anglais. Données fictives (base d'exemple, bulletin PDF fabriqué dans la page).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const sousOnglet = async (page, tab, re) => { await page.click(tab); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(600); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 } });
  // codes des lots tirés et d'un vin de base, d'après l'état rejoué
  const info = await page.evaluate(() => { const db = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(db); const t = Object.values(R.lots).filter((l) => R.tir[l.id]).map((l) => l.code); const v = Object.values(R.lots).filter((l) => (R.lotVol[l.id] || 0) > 0).map((l) => l.code); return { t, v }; });
  // 1. Cuverie › Lots
  await sousOnglet(page, '#tab-cuverie', /^Lots/);
  await page.locator('main select:has(option[value="tous"])').first().selectOption('tous'); await page.locator('main select[data-tab-periode-choix]').first().selectOption('tout'); await page.waitForTimeout(500); // 0.143.0-alpha.1 : campagne en cours par défaut
  const lotsTxt = await txt(page.locator('main'));
  ok('1. Cuverie › Lots, « Tous les lots » : aucun lot tiré, les vins en cuve sont là', info.t.length >= 2 && info.t.every((c) => !lotsTxt.includes(c)) && info.v.slice(0, 3).every((c) => lotsTxt.includes(c)), info);
  const opts = await page.locator('main select').first().locator('option').allInnerTexts();
  ok('1. … filtre sans nature « lot de tirage » ni « mise en bouteille »', !opts.some((o) => /Nature : (Cuvée de tirage|Lot de tirage|Mise en bouteille)/i.test(o)), opts.filter((o) => /Nature/.test(o)));
  await page.screenshot({ path: `${SC}/shots/t218-lots.png` });
  // 2. Tirages › Tirer : plus de tableau des tirages
  await sousOnglet(page, '#tab-tirage', /Tirer/);
  ok('2. Tirages › Tirer : plus de tableau des lots tirés', (await page.locator('[data-tirages]').count()) === 0 && !(await txt(page.locator('main'))).includes(info.t[0]));
  // 3. Cave : tableau des tirages enregistrés, lot tiré traçable
  await page.click('#tab-cave'); await page.waitForTimeout(400); const fl = page.locator('main [role=tab]', { hasText: /^Flacons/ }); if (await fl.count()) { await fl.first().click(); await page.waitForTimeout(500); }
  const tir = page.locator('[data-tirages]'); await tir.locator('select[data-tab-periode-choix]').selectOption('tout'); await page.waitForTimeout(300); const tTir = await txt(tir);
  ok('3. Cave › Flacons : « Tirages enregistrés (n) » avec les lots tirés', (await tir.count()) === 1 && /Tirages enregistrés \(\d+\)/.test(tTir) && info.t.some((c) => tTir.includes(c)), tTir.slice(0, 300));
  await tir.locator('button', { hasText: info.t.find((c) => tTir.includes(c)) }).first().click(); await page.waitForTimeout(700);
  ok('3. … le lot tiré s’ouvre (fiche, filiation)', (await page.locator('.overlay').count()) >= 1 && (await txt(page.locator('.overlay').last())).includes(info.t.find((c) => tTir.includes(c))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 4. bulletin relié à une analyse
  const res = await page.evaluate(async () => {
    const PL = await loadPdfLib(); const doc = await PL.PDFDocument.create(); doc.addPage([300, 300]).drawText('Bulletin fictif', { x: 20, y: 200, size: 12 }); const oct = await doc.save();
    await docPut('doc-t218', new Blob([oct], { type: 'application/pdf' }));
    const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const a = b.analyses.find((x) => x.lotId && x.contenantId) || b.analyses.find((x) => x.lotId);
    b.docs = [...(b.docs || []), { id: 'doc-t218', nom: 'bulletin-fictif.pdf', mime: 'application/pdf', taille: oct.length, cat: 'analyse', date: a.date, analyseIds: [a.id], garde: { statut: 'ok', le: a.date, famille: 'pdf' } }];
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); const R = getR(b); return { a: a.id, lot: R.lots[a.lotId].code, lotId: a.lotId, cont: a.contenantId };
  });
  await page.reload(); await page.waitForTimeout(1500);
  await sousOnglet(page, '#tab-cuverie', /^Lots/); await page.locator('main select').first().selectOption('tous'); await page.waitForTimeout(400);
  await page.locator('[aria-label="Rechercher un lot"]').fill(res.lot); await page.waitForTimeout(400); await page.locator('main tr.clk', { hasText: res.lot }).first().click(); await page.waitForTimeout(800);
  const fiche = page.locator('.overlay').last(); const lig = fiche.locator(`[data-analyse-ligne-bulletin="${res.a}"]`);
  ok('4. fiche du lot : l’analyse reliée porte « 📄 Bulletin », sa ligne est cliquable', (await lig.count()) === 1 && (await fiche.locator(`[data-analyse-bulletin="${res.a}"]`).count()) === 1 && (await lig.getAttribute('title')) === 'Ouvrir le bulletin d’analyses', res);
  await lig.scrollIntoViewIfNeeded(); await lig.locator('td').first().click(); await page.waitForTimeout(1200);
  ok('4. … clic sur la ligne : le bulletin s’ouvre dans la visionneuse', /bulletin-fictif\.pdf/.test(await txt(page.locator('.overlay').last())));
  await page.screenshot({ path: `${SC}/shots/t218-bulletin.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  if (res.cont) {
    const nom = await page.evaluate((id) => contName(JSON.parse(localStorage.getItem('oenotrack-db-v2')), id), res.cont);
    await sousOnglet(page, '#tab-cuverie', /^Cartes/);
    await page.locator('.tankcard', { hasText: nom }).first().click(); await page.waitForTimeout(900);
    const bt = page.locator(`.overlay [data-analyse-bulletin="${res.a}"]`);
    ok('5. fiche du contenant (« Analyses prélevées ici ») : « 📄 Bulletin » présent', (await bt.count()) === 1, nom);
    if (await bt.count()) { await bt.scrollIntoViewIfNeeded(); await bt.click(); await page.waitForTimeout(1200); ok('5. … il ouvre le bulletin', /bulletin-fictif\.pdf/.test(await txt(page.locator('.overlay').last()))); }
    await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  }
  // 6. anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-cave'); await page.waitForTimeout(700);
  ok('6. anglais : « Recorded tirages (n) »', /Recorded tirages \(\d+\)/.test(await txt(page.locator('[data-tirages]'))));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t218 : tout est bon'); process.exit(ko ? 1 : 0);
