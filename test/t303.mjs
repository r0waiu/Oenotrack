// 0.203.0-alpha.1 (lot F) : accès réduit ou étendu à Google Drive expliqué — Sauvegarde & Drive, fenêtre du dossier (Google Drive simulé),
// écrans de Google un par un avant l'accès étendu, retour possible, guide « Comment faire ? », anglais, téléphone sans débordement.
import { open } from './ui.mjs';
import { services } from './mocks-cloud.mjs';
const init = () => { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' }, microsoft: { clientId: 'ms-id' }, dropbox: { appKey: 'dbx-key' } })); };
const SH = process.env.OENOTRACK_TESTS || '.';
const vraies = (errs) => errs.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 260)}` : ''); };
const txt = async (l) => (await l.innerText().catch(() => '')).replace(/\s+/g, ' ');
const scopes = (page) => page.evaluate(() => window.__gisScopes || []);
const allerSauvegarde = (page) => page.evaluate(() => { const b = [...document.querySelectorAll('main button')].find((x) => /Sauvegarde/.test(x.textContent)); if (b) b.click(); });
const large = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

// ===== 1. téléphone : pourquoi, quand, comment ; fenêtre du dossier ; écrans de Google avant de partir =====
{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, viewport: { width: 390, height: 844 } });
  const top = () => page.locator('.overlay').last();
  await page.click('#tab-params'); await page.waitForTimeout(500); await allerSauvegarde(page); await page.waitForTimeout(700);
  const aide = page.locator('main [data-aide="acces-google"]');
  ok('Sauvegarde & Drive : explication proposée, fermée au départ', (await aide.count()) === 1 && !(await aide.evaluate((e) => e.open)));
  await aide.locator('summary').click(); await page.waitForTimeout(200);
  const t = await txt(aide);
  ok('pourquoi, quand il suffit, quand l’étendre, comment, ce que cela change', /Pourquoi il est réduit/.test(t) && /Quand il suffit/.test(t) && /Quand l’étendre/.test(t) && /Comment l’étendre/.test(t) && /Ce que cela change/.test(t) && /tous les fichiers de ce Drive/.test(t) && /Réduire l’accès…/.test(t));
  const hote = await page.evaluate(() => window.location.hostname);
  ok('l’adresse à vérifier est celle du site ouvert', (await txt(aide.locator('[data-acces-google-adresse]'))).includes(`« ${hote} »`), hote);
  ok('téléphone : rien ne dépasse', (await large(page)) <= 0);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(1000);
  ok('fenêtre du dossier : accès réduit dit, explication sous la main, liste vide expliquée', (await top().locator('[data-dossier-portee="reduite"] [data-aide="acces-google"]').count()) === 1 && /Aucun dossier créé par Œnotrack ici/.test(await txt(top())), await txt(top().locator('.cloud-liste')));
  await page.screenshot({ path: SH + '/t303-choix.png' });
  const avant = (await scopes(page)).length;
  await top().locator('[data-dossier-etendu]').click(); await page.waitForTimeout(400);
  const ecr = page.locator('[data-cloud-portee-ecrans]');
  ok('accès étendu : les écrans de Google sont expliqués avant, rien n’est demandé', (await ecr.locator('li').count()) === 6 && /Google n’a pas validé cette appli/.test(await txt(ecr)) && /Revenir en lieu sûr/.test(await txt(ecr)) && (await scopes(page)).length === avant);
  await page.screenshot({ path: SH + '/t303-ecrans.png' });
  await page.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
  ok('« Annuler » : retour au choix du dossier, rien de demandé', (await page.locator('[data-dossier-choix]').count()) === 1 && (await scopes(page)).length === avant);
  await top().locator('[data-dossier-etendu]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1400);
  ok('« Se connecter avec l’accès étendu » : autorisation demandée, tous les dossiers visibles, plus d’avis « réduit »', /auth\/drive$/.test((await scopes(page)).slice(-1)[0] || '') && /Compta/.test(await txt(top())) && (await top().locator('[data-dossier-portee="reduite"]').count()) === 0);
  ok('aucune erreur dans la page', !vraies(errors).length, vraies(errors).join(' | ')); await browser.close();
}
// ===== 2. guide « Comment faire ? » et anglais =====
{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, viewport: { width: 1360, height: 950 } });
  await page.locator('[data-aide-bouton]').first().click(); await page.waitForTimeout(400);
  await page.locator('[data-guides-recherche]').first().fill('non sécurisée'); await page.waitForTimeout(400);
  ok('« Comment faire ? » : « non sécurisée » mène au guide de l’accès à Google Drive', /Relier Google Drive : accès réduit ou étendu/.test(await txt(page.locator('.overlay').last())));
  await page.locator('.overlay').last().locator('button', { hasText: 'Relier Google Drive : accès réduit ou étendu' }).first().click(); await page.waitForTimeout(400);
  ok('guide : quatre étapes, l’adresse officielle à vérifier', /Pourquoi l’accès est réduit/.test(await txt(page.locator('.overlay').last())) && /oenotrack\.pages\.dev/.test(await txt(page.locator('.overlay').last())) && /Revenir à l’accès réduit/.test(await txt(page.locator('.overlay').last())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(2500);
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(700);
  const aide = page.locator('main [data-aide="acces-google"]'); await aide.locator('summary').click(); await page.waitForTimeout(400); const t = await txt(aide);
  ok('anglais : explication entière traduite', /Why it is reduced/.test(t) && /Choose your Google account/.test(t) && /it must be exactly/.test(t) && !/Pourquoi|Touchez|autorisation|l’accès/.test(t), t.slice(0, 200));
  ok('aucune erreur dans la page (2)', !vraies(errors).length, vraies(errors).join(' | ')); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
