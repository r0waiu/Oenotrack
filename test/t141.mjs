// 0.75.0-alpha.1 : remplir les cuves en totalité — entrée de vin (« ⤒ Remplir les 3 cuves » : cuve vide remplie, cuve déjà remplie en
// partie par un autre lot complétée, volume modifiable à la main, « ⤒ Plein » d'une ligne), transfert (« ⤒ Remplir la destination » :
// place libre, stock de la source insuffisant), entrée de moûts ; anglais au téléphone. Données fictives.
import { open, pick } from './ui.mjs';
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const hl = async (l) => Number(String(await l.inputValue()).replace(/\s/g, '').replace(',', '.'));
// cinq cuves fictives : T141-1 (2 500 L, 300 L d'un autre lot), T141-2 (1 800 L), T141-3 (1 000 L), T141-4 (400 L), T141-5 (5 000 L)
const PREP = () => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c0 = d.contenants.find((c) => c.statut !== 'archive');
  [[1, 2500], [2, 1800], [3, 1000], [4, 400], [5, 5000]].forEach(([i, v]) => d.contenants.push({ ...JSON.parse(JSON.stringify(c0)), id: `cr${i}`, nom: `Cuve T141-${i}`, volMax: v, statut: 'actif' }));
  opSave(d, { type: 'reprise', date: '2026-11-02', contenantId: 'cr1', volL: 300, kind: 'vin', lotSpec: { code: 'VT141-A', designation: 'VT141-A', millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} } });
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 1200 }, date: '2026-11-27T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last();
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  // 1. entrée de vin dans trois cuves
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  await page.locator('main button:text-is("Réception de vin")').first().click(); await page.waitForTimeout(600); let f = ov();
  const glob = f.locator('[data-remplir-tout-btn]');
  ok('1 : bouton « ⤒ Remplir la cuve » présent, désactivé tant qu’aucune cuve n’est choisie', (await glob.count()) === 1 && (await glob.isDisabled()) && /Remplir la cuve/.test(await txt(glob)));
  const d0 = await db(); const p0 = d0.apporteurs.find((a) => a.vendeur) || d0.apporteurs[0];
  await pick(page, f.locator('input[aria-label="Partenaire"]').first(), p0.nom.slice(0, 4), p0.nom);
  await pick(page, f.locator('input[placeholder="Contenant…"]').first(), 'T141-2', 'Cuve T141-2');
  await page.waitForTimeout(200);
  ok('1 : une cuve : « ⤒ Remplir la cuve » actif, pas de « ⤒ Plein » (une seule ligne)', !(await glob.isDisabled()) && (await f.locator('[data-remplir-plein]').count()) === 0);
  await f.locator('[data-reprise-autre-ajouter]').click(); await page.waitForTimeout(150);
  await pick(page, f.locator('input[aria-label="Contenant n° 2"]'), 'T141-1', 'Cuve T141-1');
  await f.locator('[data-reprise-autre-ajouter]').click(); await page.waitForTimeout(150);
  await pick(page, f.locator('input[aria-label="Contenant n° 3"]'), 'T141-3', 'Cuve T141-3');
  await f.locator('input[aria-label="Volume du contenant n° 3 (hL)"]').fill('2'); await page.waitForTimeout(200);
  ok('1 : trois cuves : « ⤒ Remplir les 3 cuves » et un « ⤒ Plein » par ligne', /Remplir les 3 cuves/.test(await txt(glob)) && (await f.locator('[data-remplir-plein]').count()) === 3);
  await glob.click(); await page.waitForTimeout(300);
  const v1 = f.locator('[data-champ="volL"] input, .inp.num').first(); const v2 = f.locator('input[aria-label="Volume du contenant n° 2 (hL)"]'); const v3 = f.locator('input[aria-label="Volume du contenant n° 3 (hL)"]');
  ok('1 : rempli : cuve vide → sa capacité (18 hL), cuve avec 3 hL d’un autre lot → complément (22 hL), volume déjà saisi remplacé (10 hL)', (await hl(v1)) === 18 && (await hl(v2)) === 22 && (await hl(v3)) === 10, [await v1.inputValue(), await v2.inputValue(), await v3.inputValue()]);
  ok('1 : message « 3 cuves remplies »', /3 cuves remplies/.test(await txt(f.locator('[data-remplir-resultat]'))));
  await v3.fill('5'); await page.waitForTimeout(150);
  ok('1 : volume modifiable à la main ensuite', (await hl(v3)) === 5);
  await f.locator('[data-remplir-plein="2"]').click(); await page.waitForTimeout(150);
  ok('1 : « ⤒ Plein » de la ligne : 10 hL de nouveau', (await hl(v3)) === 10);
  await v3.fill('6'); await f.locator('[data-champ="code"] input').fill('VT141-B'); await f.locator('[data-champ="millesime"] input').fill('2026');
  const pl = f.locator('[data-remplir-plein="1"]');
  ok('1 : infobulle du « ⤒ Plein » : place libre, capacité et contenu', /Place libre : 22[,.]00 hL \(capacité 25[,.]00 hL, déjà 3[,.]00 hL\)/.test(await pl.getAttribute('title')), await pl.getAttribute('title'));
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
  if (await page.locator('.overlay').count()) console.log('   (formulaire encore ouvert :', (await page.locator('[data-sheet-erreur], .champ-erreur').allInnerTexts()).join(' | '), ')');
  let d = await db();
  const ops = d.ops.filter((o) => o.type === 'reprise' && ['cr1', 'cr2', 'cr3'].includes(o.contenantId) && o.lotId && (d.lots.find((l) => l.id === o.lotId) || {}).code === 'VT141-B');
  ok('1 : enregistré : 18, 22 et 6 hL ; la cuve déjà entamée est pleine (25 hL)', ops.length === 3 && ops.map((o) => `${o.contenantId}:${Math.round(o.volL)}`).sort().join() === 'cr1:2200,cr2:1800,cr3:600' && (await page.locator('.overlay').count()) === 0, ops.map((o) => [o.contenantId, o.volL]));
  const cont = await page.evaluate(() => { const R = replay(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); return R.contVol.cr1; });
  ok('1 : rejeu : cuve T141-1 à 2 500 L', Math.round(cont) === 2500, cont);
  // 2. transfert depuis T141-3 (6 hL) : vers T141-4 (4 hL, vide) puis vers T141-5 (50 hL)
  await page.click('#tab-cuverie'); await page.waitForTimeout(400);
  await page.locator('main [role=tab]', { hasText: /^Lots$/ }).click(); await page.waitForTimeout(300);
  const row = page.locator('main tbody tr').filter({ hasText: 'VT141-B' }).filter({ hasText: 'T141-3' }).first();
  await row.locator('[data-lot-menu]').click(); await page.waitForTimeout(300);
  await page.locator('[data-ctxmenu] [role=menuitem]', { hasText: /^\W*Transfert\s*$/ }).first().click(); await page.waitForTimeout(500); f = ov();
  const bt = f.locator('[data-remplir-transfert-btn]');
  ok('2 : transfert : « ⤒ Remplir la destination », désactivé sans destination', (await bt.count()) === 1 && (await bt.isDisabled()));
  const dest = f.getByPlaceholder('Destination…'); await pick(page, dest, 'T141-4', 'Cuve T141-4');
  await bt.click(); await page.waitForTimeout(300);
  const vr = f.getByLabel(/Volume repris/).first();
  ok('2 : destination vide de 4 hL : volume repris 4 hL', (await hl(vr)) === 4 && /Volume repris pour remplir la destination : 4[,.]00 hL/.test(await txt(f.locator('[data-remplir-transfert]'))), await vr.inputValue());
  await pick(page, dest, 'T141-5', 'Cuve T141-5'); await bt.click(); await page.waitForTimeout(300);
  const stock = Number(((await txt(f)).match(/Stock de la portion : ([\d\s,.]+) hL/) || [])[1].replace(/\s/g, '').replace(',', '.'));
  ok('2 : destination de 50 hL : tout le stock de la portion source, signalé', stock > 0 && stock < 50 && (await hl(vr)) === stock && /Stock de la portion source insuffisant/.test(await txt(f.locator('[data-remplir-transfert]'))), [await vr.inputValue(), stock]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  // 3. entrée de moûts vers T141-5
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  const bm = page.locator('main button:text-is("Réception de moûts")').first();
  if (await bm.count()) {
    await bm.click(); await page.waitForTimeout(600); f = ov();
    await pick(page, f.locator('input[aria-label="Cuve de destination 1 du moût 1"]'), 'T141-5', 'Cuve T141-5');
    await f.locator('[data-remplir-tout-btn]').click(); await page.waitForTimeout(300);
    ok('3 : entrée de moûts : « ⤒ Remplir la cuve » → 50 hL', (await hl(f.locator('input[aria-label="Volume vers la cuve 1 du moût 1"]'))) === 50);
    await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  } else ok('3 : bouton « Réception de moûts » du journal', false);
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais, téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', date: '2026-11-27T10:00:00', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  const ov = () => page.locator('.overlay').last();
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  const b = page.locator('main button', { hasText: /Wine reception$/ }).first();
  if (await b.count()) {
    await b.click(); await page.waitForTimeout(600); const f = ov();
    await pick(page, f.locator('input[placeholder="Vessel…"], input[placeholder="Contenant…"]').first(), 'T141-1', 'T141-1');
    const g = f.locator('[data-remplir-tout-btn]');
    ok('anglais : « ⤒ Fill the tank »', /Fill the tank/.test(await txt(g)), await txt(g));
    await g.click(); await page.waitForTimeout(300);
    ok('anglais : « 1 tank filled », 22 hL', /1 tank filled/.test(await txt(f.locator('[data-remplir-resultat]'))) && (await hl(f.locator('.inp.num').first())) === 22);
    ok('téléphone : aucune page plus large que l’écran', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  } else ok('anglais : bouton « Wine reception » du journal', false, await page.locator('main button').allInnerTexts());
  ok('aucune erreur dans la page (anglais)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
process.exit(ko ? 1 : 0);
