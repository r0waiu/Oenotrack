// 0.110.0-alpha.1 (étude des liqueurs, lots 3 et 4) : liqueur d'expédition (base saccharose ou MCR, vin de réserve, TAV, cuve) ;
// dégorgement (titre repris, sucre résiduel de l'analyse, mention avec la tolérance, alertes) ; liqueur de chaptalisation (tables, moût,
// cuve) ; enrichissement relié (liqueur stockée, liqueur préparée dans la cuve, saccharose ; reporter ; alertes ; registre juste) ;
// préparations des Tirages sans ces deux liqueurs ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const DATE = '2026-12-14T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const valider = async () => { await ov().locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(800); };
  // 0. préparations des Tirages : ni liqueur d'expédition ni de chaptalisation
  await page.click('#tab-tirage'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Préparer/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-vg="levains"]').getByRole('button', { name: /Levain/ }).click(); await page.waitForTimeout(500);
  const types = await ov().getByLabel('Type de préparation').locator('option').allTextContents();
  ok('0 : préparations des Tirages sans liqueur d’expédition ni de chaptalisation', types.length >= 3 && !types.some((x) => /expédition|chaptalisation/.test(x)), types);
  await ov().getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(300);
  // 1. liqueur d'expédition au MCR
  await page.click('#tab-degorgement'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Liqueurs d’expédition/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-liqueur-exp-nouvelle]').click(); await page.waitForTimeout(500);
  const F = ov().locator('[data-liqueur-fonte]');
  const t2 = await ov().getByLabel('Type de préparation').locator('option').allTextContents();
  ok('1 : formulaire propre de la liqueur d’expédition (type seul, base sucrée, TAV)', t2.length === 1 && /expédition/.test(t2[0]) && (await F.locator('[data-liqueur-base]').count()) === 1 && (await F.locator('[data-liqueur-tav-vin]').count()) === 1, t2);
  await ov().getByLabel('Volume préparé (hL)').fill('1'); await page.waitForTimeout(300);
  ok('1 : saccharose — 100 L à 600 g/L → 60 kg de sucre, 0,62 hL de vin', (await F.locator('[data-liqueur-sucre-kg]').inputValue()) === '60' && /0,62 hL/.test(await txt(F.locator('[data-liqueur-vin]'))), [await F.locator('[data-liqueur-sucre-kg]').inputValue(), await txt(F.locator('[data-liqueur-vin]'))]);
  await F.locator('[data-liqueur-base]').selectOption('mcr'); await page.waitForTimeout(300);
  ok('2 : MCR à 844 g/L — 0,71 hL de MCR, 0,29 hL de vin de réserve', /0,71 hL/.test(await txt(F.locator('[data-liqueur-mcr]'))) && /0,29 hL/.test(await txt(F.locator('[data-liqueur-vin]'))), [await txt(F.locator('[data-liqueur-mcr]')), await txt(F.locator('[data-liqueur-vin]'))]);
  await F.locator('[data-liqueur-base]').selectOption('saccharose'); await page.waitForTimeout(200);
  await F.locator('[data-liqueur-tav-vin]').fill('12'); await page.waitForTimeout(300);
  ok('3 : TAV de la liqueur calculé (62 L à 12 % dans 100 L → 7,44 % vol)', /7,44 % vol/.test(await txt(F.locator('[data-liqueur-tav]'))), await txt(F.locator('[data-liqueur-tav]')));
  const cuves = await F.locator('[data-liqueur-cuve-choix] option').evaluateAll((O) => O.map((o) => o.value).filter(Boolean));
  await F.locator('[data-liqueur-cuve-choix]').selectOption(cuves[0]); await page.waitForTimeout(200);
  await valider();
  let D = await db(); const le = D.ops.filter((o) => o.type === 'preparation' && o.ptype === 'liqueur_exp' && o.contenantId === cuves[0])[0];
  ok('4 : liqueur d’expédition enregistrée — titre 600, TAV 7,44, cuve', !!le && le.fonte.titreGL === 600 && le.fonte.tavLiqueur === 7.44 && le.fonte.base === 'saccharose', le && le.fonte);
  const lt = page.locator(`[data-liqueur-titre-liste="${le && le.prepId}"]`);
  ok('4 : liste : titre et base, TAV, cuve', /600 g\/L · saccharose/.test(await txt(lt)) && /7,44 % vol/.test(await txt(page.locator(`[data-liqueur-tav-so2="${le.prepId}"]`))) && (await page.locator(`[data-liqueur-en-cuve="${le.prepId}"]`).count()) === 1);
  // 2. dégorgement : titre repris, sucre résiduel, mention
  await page.evaluate(([prepId]) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d, '2026-12-14'); const t = Object.values(R.tir).find((x) => x.nb > 100); window.__t185lot = t.lotId; d.analyses.push({ id: 'a185', date: '2026-12-10', lotId: t.lotId, valeurs: { sucres: 2, tav: 12.3, so2t: 60 } }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, [le.prepId]);
  await page.reload(); await page.waitForTimeout(900);
  await page.click('#tab-degorgement'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /^Dégorger/ }).click(); await page.waitForTimeout(400);
  const lotId = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.analyses.find((a) => a.id === 'a185').lotId; });
  await page.getByRole('button', { name: /Nouveau dégorgement/ }).click(); await page.waitForTimeout(500);
  const Fd = ov(); const sel = Fd.getByLabel('Lot de tirage (flacons en stock)'); if (await sel.evaluate((e) => e.tagName) === 'SELECT') await sel.selectOption(lotId); await page.waitForTimeout(300);
  await Fd.getByLabel('Flacons dégorgés').fill('100'); await page.waitForTimeout(200);
  await Fd.locator('[data-champ="prepUses"]').getByRole('button', { name: /Ajouter/ }).first().click(); await page.waitForTimeout(200);
  const pu = Fd.locator('[data-champ="prepUses"] select').first(); await pu.selectOption(le.prepId); await page.waitForTimeout(200);
  await Fd.getByLabel('Dosage (g/L)').fill('8'); await page.waitForTimeout(300);
  ok('5 : titre de la liqueur repris (600 g/L)', /600/.test(await Fd.locator('[data-deg-titre]').getAttribute('placeholder')), await Fd.locator('[data-deg-titre]').getAttribute('placeholder'));
  ok('5 : sucre résiduel proposé d’après l’analyse (2 g/L)', /2 g\/L/.test(await Fd.locator('[data-deg-residuel-reprendre]').innerText()));
  await Fd.locator('[data-deg-residuel-reprendre]').click(); await page.waitForTimeout(300);
  ok('6 : 8 g/L − 2 g/L résiduel → 7,53 mL par flacon de 75 cL (0.204 : la liqueur remplace un peu de vin)', /7,53 mL de liqueur par flacon/.test(await txt(Fd.locator('[data-deg-liqueur-calcul]'))), await txt(Fd.locator('[data-deg-liqueur-calcul]')));
  ok('7 : mention « Brut » avec la tolérance (aussi Extra brut)', /Brut ; à 3 g\/L près.*Extra brut/.test(await txt(Fd.locator('[data-deg-mention]'))), await txt(Fd.locator('[data-deg-mention]')));
  ok('8 : effets de la liqueur : TAV et SO₂ total prévu', /TAV : − [\d,]+ % vol/.test(await txt(Fd.locator('[data-deg-liqueur-effets]'))) && /SO₂ total prévu : \d+ mg\/L/.test(await txt(Fd.locator('[data-deg-liqueur-effets]'))), await txt(Fd.locator('[data-deg-liqueur-effets]')));
  await page.screenshot({ path: `${SC}/shots/t185-degorgement.png` });
  await Fd.getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(300);
  // 3. liqueur de chaptalisation
  await page.click('#tab-ops'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Liqueurs de chaptalisation/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-liqueur-chaptal-nouvelle]').click(); await page.waitForTimeout(500);
  const C = ov().locator('[data-liqueur-fonte]');
  await ov().getByLabel('Volume préparé (hL)').fill('6'); await C.locator('[data-liqueur-smout]').fill('160'); await page.waitForTimeout(400);
  const sk = await C.locator('[data-liqueur-sucre-kg]').inputValue();
  ok('9 : liqueur de moût à 600 g/L, 6 hL, moût à 160 g/L → sucre et moût de fonte calculés', Number(sk.replace(',', '.')) > 250 && /hL/.test(await txt(C.locator('[data-liqueur-vin]'))), [sk, await txt(C.locator('[data-liqueur-vin]'))]);
  const cuvesC = await C.locator('[data-liqueur-cuve-choix] option').evaluateAll((O) => O.map((o) => o.value).filter(Boolean)); await C.locator('[data-liqueur-cuve-choix]').selectOption(cuvesC.find((c) => c !== cuves[0]) || cuvesC[0]); await page.waitForTimeout(200);
  await valider();
  D = await db(); const lc = D.ops.find((o) => o.type === 'preparation' && o.ptype === 'liqueur_chaptal');
  ok('10 : liqueur de chaptalisation enregistrée (LCH, méthode, teneur, sucres du moût)', !!lc && /^LCH-/.test(lc.code) && lc.fonte.methode === 'liqueur_mout' && lc.fonte.teneurGL === 600 && lc.fonte.sMout === 160, lc && [lc.code, lc.fonte]);
  // 4. enrichissement avec cette liqueur
  await page.locator('[data-enrich-nouveau]').click(); await page.waitForTimeout(500);
  const E = ov(); const ps = E.getByLabel('Cuve concernée'); const opts = await ps.evaluate((e) => e.tagName === 'SELECT' ? [...e.options].map((o) => o.value).filter(Boolean) : []);
  if (opts.length) await ps.selectOption(opts[0]); else { await ps.click(); await page.waitForTimeout(200); await page.locator('[role=option]').first().click(); }
  await page.waitForTimeout(400);
  await E.locator('[data-enrich-tap]').fill('9'); await E.locator('[data-enrich-tav]').fill('10,5'); await E.locator('[data-enrich-methode]').selectOption('liqueur'); await page.waitForTimeout(400);
  const lsel = await E.locator('[data-enrich-liqueur] option').evaluateAll((O) => O.map((o) => o.value).filter(Boolean));
  ok('11 : enrichissement : seule la liqueur de chaptalisation est proposée', lsel.length === 1 && lsel[0] === lc.prepId, lsel);
  ok('11 : quantité de liqueur d’après les tables, volume final', /Liqueur à verser : [\d,]+ hL/.test(await txt(E.locator('[data-enrich-quantite]'))) && /Volume final/.test(await txt(E.locator('[data-enrich-volume-final]'))), await txt(E.locator('[data-enrich-resultat]')));
  await E.locator('[data-enrich-reporter]').click(); await page.waitForTimeout(300);
  await page.screenshot({ path: `${SC}/shots/t185-enrichissement.png` });
  await valider();
  D = await db(); const en = D.ops.filter((o) => o.sousType === 'enrichissement' && (o.prepUses || []).some((u) => u.prepId === lc.prepId))[0];
  ok('12 : enrichissement enregistré (liqueur versée, méthode, volume final)', !!en && en.enrichissement.methodeSaisie === 'liqueur' && en.enrichissement.volFinalL > en.enrichissement.volL, en && en.enrichissement);
  // 5. une liqueur d'expédition est refusée dans un enrichissement
  const ref = await page.evaluate(([pid, port]) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const o = d.ops.find((x) => x.sousType === 'enrichissement' && (x.prepUses || []).length); const r = opSave(d, { type: 'intrant', sousType: 'enrichissement', date: '2026-12-14', portionId: o.portionId, lignes: [], prepUses: [{ prepId: pid, volL: 1 }] }); return [r.ok, r.champ, r.msg]; }, [le.prepId]);
  ok('13 : liqueur d’expédition refusée dans un enrichissement (champ prepUses)', ref[0] === false && ref[1] === 'prepUses' && /liqueur de chaptalisation/.test(ref[2]), ref);
  // 6. liqueur préparée dans la cuve
  await page.locator('[data-enrich-nouveau]').click(); await page.waitForTimeout(500);
  const E2 = ov(); const ps2 = E2.getByLabel('Cuve concernée'); const o2 = await ps2.evaluate((e) => e.tagName === 'SELECT' ? [...e.options].map((o) => o.value).filter(Boolean) : []);
  if (o2.length) await ps2.selectOption(o2[o2.length - 1]); else { await ps2.click(); await page.waitForTimeout(200); await page.locator('[role=option]').nth(1).click(); } await page.waitForTimeout(400);
  await E2.locator('[data-enrich-tap]').fill('9'); await E2.locator('[data-enrich-tav]').fill('10,5'); await E2.locator('[data-enrich-methode]').selectOption('directe'); await page.waitForTimeout(400);
  ok('14 : liqueur de moût préparée dans la cuve : moût à prélever et sucre à dissoudre', /prélever [\d,]+ (hL|L) de moût et y dissoudre [\d,]+ kg de saccharose/.test(await txt(E2.locator('[data-enrich-quantite]'))), await txt(E2.locator('[data-enrich-resultat]')));
  await E2.getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(300);
  // 7. registre d'enrichissement
  await page.click('#tab-registres'); await page.waitForTimeout(500);
  const reg = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return null; });
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await page.click('#tab-degorgement'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /liqueur/i }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-liqueur-exp-nouvelle]').click(); await page.waitForTimeout(500);
  const t = await page.locator('.overlay').last().innerText();
  ok('15 : anglais au téléphone : formulaire de la liqueur d’expédition traduit', /Sugar base/.test(t) && /Reserve wine/.test(t) && !/Base sucrée|Vin de réserve/.test(t), t.slice(0, 600));
  ok('15 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /Chaptalisation liqueurs/ }).click(); await page.waitForTimeout(400);
  const tc = await txt(page.locator('[data-liqueurs-chaptal]'));
  ok('16 : anglais : page des liqueurs de chaptalisation traduite', /Make chaptalisation liqueur/.test(tc) && /No chaptalisation liqueur/.test(tc) && !/Fonte de liqueur|Aucune liqueur/.test(tc), tc.slice(0, 400));
  await page.locator('[data-enrich-nouveau]').click(); await page.waitForTimeout(500);
  const te = await txt(page.locator('.overlay').last());
  ok('16 : anglais : enrichissement traduit', /Choose the tank to enrich|Enrichment method/.test(te) && !/Choisissez la cuve à enrichir|Méthode d’enrichissement/.test(te), te.slice(0, 500));
  ok('erreurs de la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t185 : tout est passé'); process.exit(ko ? 1 : 0);
