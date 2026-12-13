// 0.105.0-alpha.1 : réception de vin en flacons — une ligne par format et par état (sur lattes, sur pointes, dégorgés, mis en flacons) ;
// lot fini créé pour les flacons dégorgés ; refus sous la ligne ; sortie d'un lot fini (casse) refusée au-delà du disponible puis
// enregistrée ; inventaire des flacons avec le lot fini ; anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const choisir = async (page, loc, texte) => { const tag = await loc.evaluate((e) => e.tagName);
  if (tag === 'SELECT') { const v = await loc.evaluate((e, t) => ([...e.options].find((o) => o.textContent.includes(t)) || {}).value, texte); await loc.selectOption(v); }
  else { await loc.click(); await loc.fill(texte); await page.waitForTimeout(200); await loc.locator('xpath=..').locator('[role=option]').first().click(); } await page.waitForTimeout(300); };
const champ = (f, k) => f.locator(`[data-champ="${k}"] select, [data-champ="${k}"] input`).first();
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 } });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-cave'); await page.waitForTimeout(600);
  const bc = page.locator('main [data-cave-reception]');
  ok('1 : Cave — « Réception de flacons »', (await bc.count()) === 1 && /Réception de flacons/.test(await bc.innerText()), await bc.innerText().catch(() => ''));
  await bc.click(); await page.waitForTimeout(600); let f = ov();
  const nat = await f.locator('[data-reception-nature]').evaluate((e) => e.value);
  ok('1 : nature « Flacons » choisie, une ligne « Sur lattes » au format bouteille', nat === 'bouteilles' && (await f.locator('[data-flacon]').count()) === 1 && (await f.locator('[data-flacon-etat="0"]').evaluate((e) => e.value)) === 'lattes', nat);
  const opts = await f.locator('[data-flacon-format="0"] option').allInnerTexts();
  ok('1 : formats de tirage sur lattes (Magnum, Jéroboam), pas de bag-in-box', opts.some((x) => /Magnum/.test(x)) && opts.some((x) => /Jéroboam/.test(x)) && !opts.some((x) => /Bag-in-box/.test(x)), opts);
  await f.locator('[data-flacon-nb="0"]').fill('600');
  await f.locator('[data-flacon-ajouter]').click(); await page.waitForTimeout(200);
  await f.locator('[data-flacon-etat="1"]').selectOption('pointes'); await f.locator('[data-flacon-format="1"]').selectOption('magnum'); await f.locator('[data-flacon-nb="1"]').fill('60');
  await f.locator('[data-flacon-ajouter]').click(); await page.waitForTimeout(200);
  await f.locator('[data-flacon-etat="2"]').selectOption('degorges'); await f.locator('[data-flacon-format="2"]').selectOption('bouteille'); await f.locator('[data-flacon-nb="2"]').fill('300');
  ok('2 : lot fini annoncé pour les flacons dégorgés, champ du dosage', (await f.locator('[data-flacons-fini="degorges"]').count()) === 1 && (await f.locator('[data-flacons-dosage]').count()) === 1);
  ok('2 : stade du lot non demandé : il suit l’état de chaque ligne', (await f.locator('[data-flacons-stade]').count()) === 1 && (await f.getByLabel('Stade', { exact: true }).count()) === 0);
  ok('2 : total des lignes', /960 flacons/.test(await txt(f.locator('[data-flacons-total]'))), await txt(f.locator('[data-flacons-total]')));
  await f.locator('[data-flacon-etat="2"]').selectOption('mis'); await page.waitForTimeout(200);
  const optsM = await f.locator('[data-flacon-format="2"] option').allInnerTexts();
  ok('2 : vins mis en flacons → formats de la mise (bag-in-box, clavelin)', optsM.some((x) => /Bag-in-box/.test(x)) && optsM.some((x) => /Clavelin/.test(x)), optsM);
  await champ(f, 'code').fill('RF-01'); await valider(f); await page.waitForTimeout(500);
  ok('3 : vins mis avec des flacons sur lattes → refus sous la ligne, rien d’enregistré', /ne se reçoivent pas avec des flacons sur lattes/.test(await txt(f)) && !(await db(page)).ops.some((o) => o.lotSpec && o.lotSpec.code === 'RF-01'), (await txt(f)).slice(0, 400));
  await f.locator('[data-flacon-etat="2"]').selectOption('degorges'); await f.locator('[data-flacons-dosage]').fill('6');
  await page.screenshot({ path: SC + '/shots/t179-1-reception.png' });
  await valider(f); await page.waitForTimeout(800);
  const d1 = await db(page); const op = d1.ops.find((o) => o.lotSpec && o.lotSpec.code === 'RF-01'); const fi = op && d1.lotsFinis.find((x) => x.id === op.lotFiniId);
  ok('3 : réception enregistrée — trois lignes, 660 flacons sur lattes et sur pointes (versions antérieures), lot fini de 300 flacons dosé à 6 g/L', !!op && op.flacons.length === 3 && op.nbBouteilles === 660 && !!fi && fi.nb === 300 && fi.dosageGL === 6 && fi.reception === true, op && { fl: op.flacons, fi });
  const R1 = await page.evaluate((c) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const l = Object.values(R.lots).find((x) => x.code === c); const t = R.tir[l.id]; return { nb: t.nb, tas: t.tas.map((x) => `${x.format}/${x.stade}:${x.nb}`).sort().join('+') }; }, 'RF-01');
  ok('3 : rejeu — 600 bouteilles tirées et 60 magnums sur pointes', R1.nb === 660 && R1.tas === 'bouteille/tire:600+magnum/sur_pointes:60', R1);
  // 4. sortie du lot fini
  await page.locator('main button', { hasText: 'Casse sur lattes' }).first().click(); await page.waitForTimeout(600); f = ov();
  await f.locator('[data-sortie-source]').selectOption('fini'); await page.waitForTimeout(200);
  await choisir(page, champ(f, 'finiId'), 'RF-01');
  ok('4 : sortie d’un lot fini — 300 flacons disponibles', /300 flacons/.test(await txt(f.locator('[data-sortie-fini-dispo]'))), await txt(f).catch(() => ''));
  await champ(f, 'nb').fill('400'); await valider(f); await page.waitForTimeout(500);
  ok('4 : 400 flacons → refus sous le champ', /Seulement 300 flacon/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f).catch(() => ''));
  await champ(f, 'nb').fill('12'); await valider(f); await page.waitForTimeout(800);
  const d2 = await db(page); const cs = d2.ops.find((o) => o.type === 'casse' && o.finiId === fi.id);
  ok('4 : sortie enregistrée sur le lot fini, sans toucher aux flacons sur lattes', !!cs && cs.nb === 12 && !cs.sourceLotId && (await page.evaluate((id) => finiStock(JSON.parse(localStorage.getItem('oenotrack-db-v2')), id), fi.id)) === 288, cs);
  // 5. inventaire avec le lot fini
  await page.locator('[data-bt-inventaire-ouvrir]').first().click(); await page.waitForTimeout(600); f = ov();
  const lf = f.locator(`[data-bt-inventaire-ligne="fini|${fi.id}"]`);
  ok('5 : inventaire — ligne du lot fini (288 non habillés)', (await lf.count()) === 1 && /288/.test(await txt(lf)) && /Lot fini/.test(await txt(lf)), await txt(f).catch(() => '').then((x) => x.slice(0, 500)));
  await lf.locator('input').fill('280'); await page.waitForTimeout(400);
  await page.screenshot({ path: SC + '/shots/t179-2-inventaire.png' });
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
  ok('5 : manquant de 8 flacons enregistré sur le lot fini', (await page.evaluate((id) => finiStock(JSON.parse(localStorage.getItem('oenotrack-db-v2')), id), fi.id)) === 280);
  // 6. anglais
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-cave'); await page.waitForTimeout(600);
  const en = await txt(page.locator('main [data-cave-reception]'));
  ok('6 : anglais — bouton traduit', !/Réception/.test(en), en);
  ok('aucune erreur de la page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est passé'); process.exit(ko ? 1 : 0);
