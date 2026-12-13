// 0.109.0-alpha.1 (étude des liqueurs, lot 1) : fonte de liqueur de tirage — besoin d'après le vin et le point de tirage, recette (titre,
// sucre, vin de fonte), sucre noté par la fonte (ligne d'intrant), cuve de stockage (vraie occupation : plan, cartes, fiche), masse
// volumique contrôlée, alertes ; vin versé dans la cuve de liqueur refusé sous le champ ; « Vider / transférer… » ; anglais au téléphone.
// Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const DATE = '2026-12-13T10:00:00';
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await page.click('#tab-tirage'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Préparer/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-liqueurs-tirage]').getByRole('button', { name: /Fonte de liqueur/ }).click(); await page.waitForTimeout(500);
  const F = ov().locator('[data-liqueur-fonte]');
  ok('1 : formulaire de fonte — besoin, recette, cuve de stockage, contrôle', ['[data-liqueur-besoin]', '[data-liqueur-recette]', '[data-liqueur-cuve]', '[data-liqueur-controle]'].every(Boolean) && (await F.locator('[data-liqueur-besoin]').count()) === 1 && (await F.locator('[data-liqueur-cuve-choix]').count()) === 1);
  // besoin : 200 hL de vin, 24 g/L
  await page.getByLabel('Vin de base à tirer').fill('200'); await page.getByLabel('Point de tirage du besoin').fill('24'); await page.waitForTimeout(300);
  const tb = await txt(F.locator('[data-liqueur-besoin-resultat]'));
  ok('2 : besoin d’après le vin et le point de tirage (levain compris), gain de TAV', /Liqueur à préparer : [\d,]+ hL à 500 g\/L \(mixtion [\d,]+ hL, levain [\d,]+ hL\) ; la cuvée gagne 1,43 % vol\./.test(tb), tb);
  await F.locator('[data-liqueur-besoin-appliquer]').click(); await page.waitForTimeout(300);
  const volB = await ov().getByLabel('Volume préparé (hL)').inputValue();
  ok('2 : « Préparer ce volume » remplit le volume préparé', /^\d+,\d+$/.test(volB) && Number(volB.replace(',', '.')) > 9, volB);
  // volume voulu : 2 hL ; sucre et vin calculés
  await ov().getByLabel('Volume préparé (hL)').fill('2'); await page.waitForTimeout(400);
  ok('3 : 2 hL à 500 g/L → 100 kg de sucre, 1,37 hL de vin de fonte', (await F.locator('[data-liqueur-sucre-kg]').inputValue()) === '100' && /1,37 hL/.test(await txt(F.locator('[data-liqueur-vin]'))), [await F.locator('[data-liqueur-sucre-kg]').inputValue(), await txt(F.locator('[data-liqueur-vin]'))]);
  // sucre : produit et lot
  const sucres = await F.locator('[data-liqueur-sucre] option').evaluateAll((O) => O.map((o) => [o.value, o.textContent]));
  const s1 = sucres.find((x) => x[0]); await F.locator('[data-liqueur-sucre]').selectOption(s1[0]); await page.waitForTimeout(200);
  const lots = await F.locator('[data-liqueur-sucre-lot] option').evaluateAll((O) => O.map((o) => o.value).filter(Boolean)); if (lots.length) await F.locator('[data-liqueur-sucre-lot]').selectOption(lots[0]); await page.waitForTimeout(200);
  ok('4 : sucre choisi noté dans les intrants (quantité de la fonte)', !!s1 && /Noté dans les intrants : 100 kg de /.test(await txt(F.locator('[data-liqueur-sucre-ligne]'))), [sucres, await F.locator('[data-liqueur-sucre-ligne]').count()]);
  // vin de fonte prélevé (volume suivi), cuve de stockage
  const src = F.locator('[data-champ="source"] select, [data-champ="source"] input').first(); const srcTag = await src.evaluate((e) => e.tagName);
  if (srcTag === 'SELECT') { const o = await src.locator('option').evaluateAll((O) => O.map((x) => x.value).filter(Boolean)); await src.selectOption(o[0]); } else { await src.click(); await page.waitForTimeout(200); await page.locator('[role=option]').first().click(); }
  await page.waitForTimeout(400);
  ok('5 : vin prélevé repris du vin de fonte calculé (136,71 L = 1,3671 hL)', /^1,3671$/.test(await F.locator('[data-champ="source"] input[inputmode="decimal"], [data-champ="source"] input').last().inputValue()), await F.locator('[data-champ="source"] input').last().inputValue());
  const cuves = await F.locator('[data-liqueur-cuve-choix] option').evaluateAll((O) => O.map((o) => [o.value, o.textContent]).filter((x) => x[0]));
  const cuve = cuves.find((x) => /hL/.test(x[1]) && Number((x[1].match(/([\d,]+) hL/) || [])[1].replace(',', '.')) >= 2) || cuves[0];
  await F.locator('[data-liqueur-cuve-choix]').selectOption(cuve[0]); await page.waitForTimeout(200);
  ok('5 : cuves vides proposées pour la liqueur (aucune cuve qui contient du vin)', cuves.length > 0 && await page.evaluate((ids) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d, '2026-12-13'); return ids.every((id) => !(R.contVol[id] > 0.5)); }, cuves.map((x) => x[0])), cuves.length);
  // masse volumique
  await F.locator('[data-liqueur-densite]').fill('1250'); await page.waitForTimeout(300);
  ok('6 : masse volumique 1 250 kg/m³ lue 1,25 g/mL → alerte (attendue 1,1781)', /1,1781 g\/mL/.test(await txt(F.locator('[data-liqueur-densite-attendue]'))) && /Masse volumique mesurée 1,2500 g\/mL, attendue 1,1781/.test(await txt(F.locator('[data-liqueur-alertes]'))));
  await F.locator('[data-liqueur-densite]').fill('1,178'); await page.waitForTimeout(300);
  ok('6 : 1,178 g/mL : plus d’alerte de masse volumique', (await F.locator('[data-liqueur-alertes]').count()) === 0 || !/Masse volumique/.test(await txt(F.locator('[data-liqueur-alertes]'))));
  await page.screenshot({ path: `${SC}/shots/t184-fonte.png` });
  await ov().locator('.sheet-f button.btn-primary').click(); await page.waitForTimeout(700);
  const D = await db(); const op = D.ops.filter((o) => o.type === 'preparation' && o.ptype === 'liqueur_tirage').sort((a, b) => (a.le || '') < (b.le || '') ? 1 : -1).find((o) => o.contenantId === cuve[0]);
  ok('7 : liqueur enregistrée — titre, sucre, vin gardés ; ligne de sucre de la fonte ; cuve de stockage', !!op && op.fonte.titreGL === 500 && op.fonte.sucreKg === 100 && op.lignes.some((l) => l.produitId === s1[0] && l.qty === 100) && op.contenantId === cuve[0] && op.volL === 200, op);
  const lig = page.locator(`[data-liqueur-en-cuve="${op.prepId}"]`);
  ok('7 : liste des liqueurs : cuve et « Vider / transférer… »', (await lig.count()) === 1 && /Vider \/ transférer/.test(await txt(lig)));
  // cuverie : la cuve montre la liqueur
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  const carte = page.locator(`[data-carte-liqueur="${cuve[0]}"], [data-plan-liqueur="${cuve[0]}"]`).first();
  ok('8 : cuverie : la cuve montre la liqueur (code, volume, titre)', (await carte.count()) === 1 && new RegExp(op.code).test(await txt(carte)), await page.locator('[data-carte-liqueur], [data-plan-liqueur]').count());
  // vin versé dans la cuve de liqueur : refusé sous le champ
  const ok8 = await page.evaluate(([cid]) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d, '2026-12-14'); const p = Object.values(R.portions).find((x) => x.vol > 100); const r = opSave(d, { type: 'transfert', date: '2026-12-14', portionId: p.id, destId: cid, volL: 50 }); return [r.ok, r.champ, r.msg]; }, [cuve[0]]);
  ok('9 : vin versé dans la cuve de liqueur refusé (champ destId)', ok8[0] === false && ok8[1] === 'destId' && /contient la liqueur/.test(ok8[2]), ok8);
  // vider la cuve
  await page.click('#tab-tirage'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Préparer/ }).click(); await page.waitForTimeout(400);
  await page.locator(`[data-liqueur-cuve-ouvrir="${op.prepId}"]`).click(); await page.waitForTimeout(400);
  ok('10 : « Vider / transférer… » : liqueur, cuve, choix', (await page.locator('[data-liqueur-cuve-sheet]').count()) === 1 && (await page.locator('[data-liqueur-cuve-etape] option').count()) === 2);
  await page.click('[data-liqueur-cuve-ok]'); await page.waitForTimeout(600);
  ok('10 : cuve vidée : liqueur terminée, cuve libre', (await page.locator(`[data-liqueur-en-cuve="${op.prepId}"]`).count()) === 0 && await page.evaluate(([cid]) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return !replay(d).contLiq[cid]; }, [cuve[0]]));
  ok('aucune erreur', errors.length === 0, errors);
  await browser.close();
}
{ // anglais, téléphone
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await page.click('#tab-tirage'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /Prepare/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-liqueurs-tirage]').getByRole('button', { name: /Make liqueur/ }).click(); await page.waitForTimeout(500);
  const t = await txt(page.locator('.overlay').last());
  ok('11 : anglais — besoin, recette, cuve de stockage, contrôle traduits', /Liqueur needed/.test(t) && /Recipe/.test(t) && /Storage tank/.test(t) && /Check \(optional\)/.test(t) && !/Cuve de stockage|Vin de fonte|Masse volumique/.test(t), t.slice(0, 600));
  ok('11 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${SC}/shots/t184-en.png` });
  ok('anglais : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
