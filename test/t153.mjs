// 0.84.0-alpha.1 : enregistreur de stabilité — relevés sur cet appareil (mémoire, écran, synchronisation), fermeture inattendue montrée au
// redémarrage suivant (bandeau, relevé à copier, « Ne plus afficher »), carte de Paramètres › Affichage & application (arrêter, relevé de
// la session, effacer), anglais. Aucune donnée de l'exploitation dans les relevés. Données fictives (jeu d'exemple).
import { open } from './ui.mjs';
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
// session précédente sans fin (= l'application s'est fermée toute seule), avec trois relevés et une erreur
const PREC = { session: { id: 's1', debut: '2026-12-07T19:00:00.000Z', version: '0.84.0-alpha.1', ua: 'Test' }, releves: [
  { t: '2026-12-07T19:00:00.000Z', heap: 20, lim: 4096, onglet: 'cuverie', synchro: 'ok', synchros: 1, noeuds: 1500 },
  { t: '2026-12-07T19:30:00.000Z', heap: 900, lim: 4096, onglet: 'cuverie', synchro: 'ok', synchros: 60, noeuds: 1500 },
  { t: '2026-12-07T20:00:00.000Z', heap: 3500, lim: 4096, onglet: 'ops', synchro: 'synchro', synchros: 120, noeuds: 1600 }], erreurs: [{ t: '2026-12-07T19:59:00.000Z', msg: 'RangeError: Invalid string length' }], incidents: [] };
const INIT = `try { if (!sessionStorage.getItem('t153')) { sessionStorage.setItem('t153', '1'); localStorage.setItem('oenotrack-stabilite', ${JSON.stringify(JSON.stringify(PREC))}); } } catch (e) {} window.__stabiliteMs = 1500;`;
{
  const { browser, page, errors } = await open({ https: true, init: { content: INIT }, viewport: { width: 1400, height: 900 } });
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
  const band = page.locator('[data-stab-bandeau]');
  ok('redémarrage après une fermeture inattendue : bandeau sous l’en-tête', (await band.count()) === 1 && /fermé de façon inattendue/.test(await band.innerText()));
  ok('… mémoire proche de la limite du navigateur signalée (cause probable)', /proche de la limite/.test(await band.innerText()) && (await band.locator('[data-stab-tendance="hausse"]').count()) === 1);
  await page.click('[data-stab-voir]'); const txt = await page.locator('[data-stab-texte]').inputValue();
  ok('« Voir le relevé » : texte avec la version, la mémoire, l’écran, l’erreur — aucune donnée de l’exploitation', /Version : 0\.84\.0-alpha\.1/.test(txt) && /3500\/4096/.test(txt) && /RangeError/.test(txt) && !/AS25-01|Chardonnay|Cramant/.test(txt));
  await page.click('[data-stab-copier]'); await page.waitForTimeout(300);
  const cb = await page.evaluate(() => navigator.clipboard.readText().catch(() => ''));
  ok('« Copier le relevé » : texte dans le presse-papiers', cb === txt);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('[data-stab-vu]'); await page.waitForTimeout(200);
  ok('« Ne plus afficher » : bandeau retiré, fermeture gardée sur l’appareil', (await band.count()) === 0 && await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-stabilite')).incidents[0].vu === true));
  await page.waitForTimeout(3500);
  const st = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-stabilite')));
  ok('session en cours : relevés réguliers (mémoire, écran, opérations), sans données de l’exploitation', st.session && !st.session.fin && st.releves.length >= 2 && st.releves.every((r) => typeof r.heap === 'number' && r.onglet && typeof r.ops === 'number') && !/AS25|Chardonnay/.test(JSON.stringify(st)));
  await page.reload(); await page.waitForTimeout(1500);
  const st2 = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-stabilite')));
  ok('rechargement normal (pagehide) : pas une fermeture inattendue, aucun bandeau', (await band.count()) === 0 && st2.incidents.length === 1);
  // Paramètres
  await page.click('#tab-params'); await page.click('[data-params-item="base"]'); const carte = page.locator('[data-stab-card]');
  ok('Paramètres › Affichage & application : carte de l’enregistreur (activé, session, fermeture passée)', (await carte.count()) === 1 && (await carte.locator('[data-stab-actif="oui"][aria-pressed="true"]').count()) === 1 && (await carte.locator('[data-stab-incident="0"]').count()) === 1);
  await carte.locator('[data-stab-incident="0"]').click(); ok('… relevé d’une fermeture passée', /3500\/4096/.test(await page.locator('[data-stab-texte]').inputValue())); await page.keyboard.press('Escape');
  await carte.locator('[data-stab-actif="non"]').click();
  ok('« Arrêté » : noté sur l’appareil seulement', await page.evaluate(() => localStorage.getItem('oenotrack-stabilite-actif') === 'non'));
  await carte.locator('[data-stab-actif="oui"]').click();
  await carte.locator('[data-stab-effacer]').click(); await page.click('[data-cfm-ok]'); await page.waitForTimeout(200);
  ok('« Effacer les relevés » (confirmation) : fermetures retirées', await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-stabilite')).incidents.length === 0));
  const err = errors.filter((e) => !/Failed to load resource/.test(e)); ok('aucune erreur', err.length === 0, err);
  await browser.close();
}
{ // anglais
  const { browser, page } = await open({ init: { content: INIT }, locale: 'en-GB', viewport: { width: 1400, height: 900 } });
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
  const b = page.locator('[data-stab-bandeau]');
  ok('anglais : bandeau traduit', (await b.count()) === 1 && /closed unexpectedly/.test(await b.innerText()) && !/inattendue|relevé/.test(await b.innerText()), await b.innerText().catch(() => ''));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t153)'); process.exitCode = ko ? 1 : 0;
