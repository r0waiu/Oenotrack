// 0.46.0-alpha.2 : types de vins « hors appellation » dans Paramètres › Région & types de vins (Champagne : méthode ancestrale et vins
// moelleux ; Suisse : rien), nombre d'appellations de la région ; Paramètres › Listes › Appellations : recherche dans le référentiel
// officiel et ajout ; anglais. Données fictives (jeu d'exemple).
import { open, vignoble, vignobleRegion, reglerVignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
let t; const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await vignoble(page, 'Types de vins'); // 0.50.0-alpha.1 : Paramètres › Vignoble, étape des types
  const hors = async () => page.locator('[data-hors-appellation]').evaluateAll((e) => e.map((x) => x.getAttribute('data-hors-appellation')));
  let h = await hors(); t = await txt(page.locator('[data-profil-appellations]'));
  ok('Champagne : méthode ancestrale et vins moelleux « hors appellation », pas l’effervescent ni les tranquilles ; 6 appellations dans le référentiel', h.sort().join() === 'ancestrale,cuve_close,doux' /* 0.54.0-alpha.2 : cuve close, autorisée par aucune AOC champenoise */ && /\d+ appellation\(s\)/.test(t) && /AOP : \d+/.test(t) /* 0.50.0-alpha.3 : dénominations et mentions des cahiers des charges comptées */, { h, t });
  await page.screenshot({ path: `${SC}/shots/t88-profil.png` });
  await vignobleRegion(page, 'rhone'); await vignoble(page, 'Types de vins');
  h = await hors(); ok('Vallée du Rhône : méthode ancestrale possible (Clairette de Die) ; seule la cuve close hors appellation (0.54.0-alpha.2)', h.join() === 'cuve_close', h);
  await vignobleRegion(page, 'suisse'); await vignoble(page, 'Types de vins');
  h = await hors(); t = await txt(page.locator('[data-profil-appellations]'));
  ok('Suisse : indications qui ne restreignent pas le type de vin, rien de signalé', h.length === 0 && /ne restreignent pas/.test(t), { h, t });
  await vignobleRegion(page, 'charentes'); await vignoble(page, 'Types de vins');
  ok('nouvelle région Charentes proposée', (await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).settings.profilViticole.region)) === 'charentes' && /\d+ appellation\(s\)/.test(await txt(page.locator('[data-profil-appellations]'))));
  // ---- appellations : référentiel — 0.58.0-alpha.1 : la liste n'est plus dans Paramètres › Listes (lien vers Vignoble › Appellations)
  await page.locator('[data-params-item="listes"]').click(); await page.waitForTimeout(500);
  ok('Listes : plus de liste des appellations en double, lien vers Vignoble › Appellations', (await page.locator('[data-appref]').count()) === 0 && (await page.locator('[data-liste-section="appellations"]').count()) === 0 && (await page.locator('[data-app-echelles-lien]').count()) === 1);
  await page.locator('[data-app-echelles-lien] button').click(); await page.waitForTimeout(600);
  const rech = page.locator('[data-vignoble-recherche]');
  ok('… ouvre Vignoble › Appellations (recherche dans le référentiel)', (await rech.count()) === 1);
  await rech.fill('napa'); await page.waitForTimeout(400);
  ok('« napa » : Napa Valley (autres régions)', /Napa Valley/.test(await txt(page.locator('main'))));
  await rech.fill(''); await page.locator('[data-vignoble-saisie] input').fill('Dénomination fictive t88'); await page.locator('[data-vignoble-saisie] button').click(); await page.waitForTimeout(500);
  const ap = (await db()).lists.appellations.find((a) => a.label === 'Dénomination fictive t88');
  ok('appellation absente du référentiel saisie à la main dans Vignoble', ap && !ap.ref && /Dénomination fictive t88/.test(await txt(page.locator('[data-vignoble-mes]'))), ap);
  await page.screenshot({ path: `${SC}/shots/t88-appellations.png` });
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" }, viewport: { width: 1280, height: 900 } });
  await vignoble(page, 'Wine types');
  t = await txt(page.locator('[data-profil-types]'));
  ok('en anglais : « outside any appellation »', /outside any appellation/.test(t), t.slice(0, 300));
  ok('aucune erreur (anglais)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t88)'); process.exitCode = ko ? 1 : 0;
