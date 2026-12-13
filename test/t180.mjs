// 0.106.0-alpha.1 (étude des concurrents, lot A) : Cuverie › « 🌡 Fermentations » (cuve arrêtée en tête, courbe, relevés de toutes les
// cuves), thème de suivi du plan et des cartes (pastilles, légende, choix gardé sur l'appareil), scanner « Plusieurs à la suite »
// (liste, même cuve comptée une fois, sélection de la Cuverie), anglais, téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const DATE = '2026-12-13T10:00:00';
// relevés fictifs : la cuve en FA du jeu d'exemple ralentit jusqu'à s'arrêter (0,25 point par jour)
const preparer = async (page) => {
  const r = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d);
    const p = Object.values(R.portions).find((x) => x.vol > 0 && R.lots[x.lotId] && enFA(d, R.lots[x.lotId].stade)); if (!p) return { ok: false, msg: 'pas de cuve en FA' };
    for (const [date, densite, tempC] of [['2026-12-08', '1.080', '19'], ['2026-12-10', '1.079', '18.5'], ['2026-12-12', '1.0785', '18']]) { const s = opSave(d, { type: 'suivi', date, portionId: p.id, densite, tempC }); if (!s.ok) return s; }
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: true, cont: p.contenantId };
  });
  await page.reload(); await page.waitForTimeout(1500); return r;
};
const sousOnglet = (page, re) => page.locator('main [role=tablist] [role=tab]').filter({ hasText: re }).first();
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE });
  const prep = await preparer(page); ok('0 : relevés fictifs enregistrés', prep.ok, prep);
  await page.click('#tab-cuverie'); await page.waitForTimeout(700);
  const so = sousOnglet(page, /Fermentations/);
  ok('1 : sous-onglet « Fermentations » avec sa pastille (1 cuve à surveiller)', (await so.count()) === 1 && /1/.test(await so.innerText()), await so.innerText().catch(() => ''));
  await so.click(); await page.waitForTimeout(600);
  const v = page.locator('main [data-fermentations]');
  ok('1 : tableau de bord affiché', (await v.count()) === 1);
  const carte = v.locator(`[data-ferm-ligne="${prep.cont}"]`);
  ok('1 : cuve « Arrêtée ? » en tête, courbe dessinée', (await carte.getAttribute('data-ferm-etat')) === 'arretee' && /Arrêtée/.test(await txt(carte)) && (await carte.locator('svg.ferm-trace polyline').count()) === 1, await txt(carte).catch(() => ''));
  ok('1 : dernière densité, température, âge et vitesse', /1,079/.test(await txt(carte)) && /18 °C|18,0 °C/.test(await txt(carte)) && (await carte.locator('[data-ferm-age="1"]').count()) === 1 && /0,25 point/.test(await txt(carte)), await txt(carte));
  ok('1 : indicateurs (en fermentation, à surveiller, arrêtées)', /Cuves en fermentation/i.test(await txt(v)) && /À surveiller/i.test(await txt(v)), await txt(v));
  await page.screenshot({ path: SC + '/shots/t180-1-fermentations.png' });
  await v.locator('[data-ferm-releves]').click(); await page.waitForTimeout(800);
  const f = page.locator('.overlay').last();
  ok('2 : « Relevés de ces cuves » ouvre le formulaire du relevé', (await f.count()) === 1 && /densit/i.test(await txt(f)), await txt(f).catch(() => ''));
  await f.locator('.sheet-f').getByText('Annuler', { exact: true }).first().click().catch(async () => { await page.keyboard.press('Escape'); }); await page.waitForTimeout(400);
  // 3 : thème de suivi du plan
  await sousOnglet(page, /Plan de cave/).click(); await page.waitForTimeout(600);
  const choix = page.locator('main [data-suivi-choix]');
  ok('3 : choix « Suivi » dans l’affichage du plan', (await choix.count()) === 1);
  await choix.selectOption('ouillage'); await page.waitForTimeout(600);
  ok('3 : pastilles d’ouillage sur le plan, légende avec les comptes', (await page.locator('main .pitem .psuivi[data-suivi]').count()) > 3 && (await page.locator('main [data-suivi-legende="ouillage"]').count()) === 1, await page.locator('main .psuivi').count());
  ok('3 : contour coloré selon la pastille', (await page.locator('main .pitem[data-suivi-ton]').count()) > 3);
  await choix.selectOption('hygiene'); await page.waitForTimeout(600);
  ok('3 : hygiène — tâche non conforme signalée', (await page.locator('main .psuivi[data-suivi="nonconforme"]').count()) >= 1 && /Non conforme/.test(await txt(page.locator('main [data-suivi-legende="hygiene"]'))));
  await choix.selectOption('fermentation'); await page.waitForTimeout(600);
  ok('3 : fermentation — la cuve arrêtée porte sa pastille', (await page.locator('main .psuivi[data-suivi="arretee"]').count()) === 1);
  await page.screenshot({ path: SC + '/shots/t180-2-plan-suivi.png' });
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  ok('3 : thème gardé sur l’appareil après rechargement, rien dans la base', (await page.locator('main [data-suivi-choix]').evaluate((e) => e.value)) === 'fermentation' && !JSON.stringify(await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')))).includes('cuverie-suivi'));
  await sousOnglet(page, /Cartes/).click(); await page.waitForTimeout(600);
  ok('3 : cartes — pastille sur la cuve arrêtée', (await page.locator('main .tankcard .csuivi[data-suivi="arretee"]').count()) === 1);
  await page.locator('main [data-suivi-choix]').selectOption(''); await page.waitForTimeout(400);
  ok('3 : « Aucune pastille » retire tout', (await page.locator('main [data-suivi]').count()) === 0 && (await page.locator('main [data-suivi-legende]').count()) === 0);
  // 4 : scanner, plusieurs à la suite (nom tapé : BarcodeDetector absent du navigateur de test)
  await page.locator('main').getByRole('button', { name: /Scanner/ }).first().click(); await page.waitForTimeout(500);
  const s = page.locator('.overlay').last();
  ok('4 : deux modes de lecture', (await s.locator('[data-scan-mode]').count()) === 2);
  await s.locator('[data-scan-mode="suite"]').click(); await page.waitForTimeout(200);
  const nom = s.getByPlaceholder('ex. Cuve 12');
  const noms = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).contenants.filter((c) => c.statut !== 'archive').slice(0, 2).map((c) => c.nom));
  for (const n of [noms[0], noms[1], noms[0]]) { await nom.fill(n); await nom.press('Enter'); await page.waitForTimeout(250); }
  ok('4 : deux contenants dans la liste (le premier lu deux fois compté une fois)', (await s.locator('[data-scan-liste="2"]').count()) === 1, await txt(s));
  await s.locator('[data-scan-cont]').first().getByRole('button').click(); await page.waitForTimeout(200);
  ok('4 : ✕ retire un contenant', (await s.locator('[data-scan-liste="1"]').count()) === 1);
  await nom.fill(noms[0]); await nom.press('Enter'); await page.waitForTimeout(250);
  await s.locator('[data-scan-suite-ok]').click(); await page.waitForTimeout(600);
  ok('4 : la liste devient la sélection de la Cuverie', (await page.locator('main [aria-pressed="true"].tankcard, main [aria-pressed="true"].pitem').count()) === 2 && (await page.locator('[data-selbar-autres], .selbar').count()) >= 1, await page.locator('main [aria-pressed="true"]').count());
  ok('5 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
{ // anglais, téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 860 }, mobile: true, date: DATE, init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* ignoré */ } } });
  const prep = await preparer(page); ok('6 : relevés fictifs', prep.ok, prep);
  await page.click('#tab-cuverie'); await page.waitForTimeout(800);
  await sousOnglet(page, /Fermentation/).click(); await page.waitForTimeout(700);
  const v = page.locator('main [data-fermentations]'); const t = await txt(v);
  ok('6 : anglais — tableau traduit', /Stopped\?/.test(t) && /Tanks fermenting/i.test(t) && /To watch/i.test(t) && !/Arrêtée|À surveiller|relevé il y a/.test(t), t.slice(0, 600));
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('6 : téléphone — pas plus large que l’écran', larg <= 392, larg);
  await page.screenshot({ path: SC + '/shots/t180-3-tel-en.png' });
  await sousOnglet(page, /Cards|Map/).click(); await page.waitForTimeout(600);
  const rep = page.locator('main [data-cuverie-affichage]'); if (await rep.evaluate((e) => e.tagName === 'DETAILS' && !e.open)) await rep.locator('summary').click();
  await page.locator('main [data-suivi-choix]').selectOption('remplissage'); await page.waitForTimeout(500);
  const leg = await txt(page.locator('main [data-suivi-legende]'));
  ok('6 : anglais — légende du remplissage traduite', /Fill/i.test(leg) && !/Remplissage|Vide|Plein/.test(leg), leg);
  ok('7 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'Tout est bon');
process.exit(ko ? 1 : 0);
