// 0.74.0-alpha.2 : synchronisation Google Drive bloquée rendue visible (constat de l'exploitation : opérations saisies sur l'ordinateur,
// absentes du téléphone Android) — connexion Google expirée (1 h) : bandeau sur tous les écrans (saisies non envoyées, saisies des autres
// appareils non reçues, « Données à jour au … », « Se reconnecter »), fenêtre à l'ouverture avant toute saisie (une fois par session),
// rien reçu tant que la connexion n'est pas renouvelée, tout reçu après ; au téléphone, bandeau visible sans ouvrir « ⋯ » ; anglais.
// 0.74.0-alpha.3 : connexion expirée → le premier clic (un onglet) reconnecte et reçoit ; le bandeau est vérifié quand la fenêtre de
// Google a déjà été proposée dans l'heure (cloudRenouvDernier : fenêtre fermée, bandeau en secours)
import { open } from './ui.mjs';
import { services } from './mocks-cloud.mjs';
const init = () => { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); };
const vraies = (errs) => errs.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const expirer = (page, dejaPropose = true) => page.evaluate((dp) => { const g = jetonsLire('google'); g.exp = 0; jetonsEcrire('google', g); if (dp) cloudRenouvDernier.t = Date.now(); window.dispatchEvent(new Event('focus')); }, dejaPropose);

for (const tel of [false, true]) {
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, ...(tel ? { viewport: { width: 390, height: 844 }, mobile: true } : {}) });
  const nom = tel ? 'téléphone' : 'ordinateur'; const top = () => page.locator('.overlay').last();
  // relier Google Drive (fenêtre GIS simulée)
  await page.click('#tab-params'); await page.waitForTimeout(300);
  if (tel) { const b = page.locator('[data-params-item="sauvegarde"]'); if (await b.count()) await b.first().click(); else await page.click('main button:has-text("Sauvegarde")'); } else await page.click('main button:has-text("Sauvegarde")');
  await page.waitForTimeout(400);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Domaine'); await top().locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(1500);
  ok(`${nom} : Google Drive relié, aucun bandeau tant que la connexion est valide`, (await page.locator('[data-cloud-bandeau]').count()) === 0 && !!S.gBase());
  ok(`${nom} : Sauvegarde & Drive — date de la dernière synchronisation`, /Dernière synchronisation le/.test(await page.locator('[data-cloud-derniere]').innerText().catch(() => '')));
  if (tel) { const lg = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); ok('téléphone : Sauvegarde & Drive pas plus large que l’écran (bouton « Demander la conservation » sur sa ligne, 0.93.0-alpha.1)', lg[0] <= lg[1] + 1, lg.join(' / ')); }
  // 0.74.0-alpha.3 : connexion expirée → premier clic sur un onglet = reconnexion (fenêtre de Google refermée seule) et modification reçue
  await expirer(page, false); await page.waitForTimeout(1200);
  S.gModifier((d) => { d.contenants.find((c) => c.nom === 'Cuve 05').nom = 'Cuve 05 (premier clic)'; });
  await page.click('#tab-cuverie'); await page.waitForTimeout(2200);
  ok(`${nom} : connexion expirée → premier clic sur un onglet : reconnecté, modification de l’autre appareil reçue, pas de bandeau`, (await page.locator('[data-cloud-bandeau]').count()) === 0 && (await page.locator('body').innerText()).includes('Cuve 05 (premier clic)'));
  // connexion expirée, fenêtre déjà proposée dans l'heure (fermée) : un autre appareil modifie le dossier → rien n'arrive ; bandeau visible partout
  await expirer(page); await page.waitForTimeout(1200);
  S.gModifier((d) => { d.contenants.find((c) => c.nom === 'Cuve 05 (premier clic)').nom = 'Cuve 05 (autre appareil)'; });
  await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(1200);
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  const ban = page.locator('[data-cloud-bandeau]');
  ok(`${nom} : connexion expirée → bandeau visible sur la Cuverie (sans ouvrir « ⋯ »)`, (await ban.count()) === 1 && await ban.isVisible() && /connexion à renouveler/.test(await txt(ban)) && /n’arrivent pas/.test(await txt(ban)), (await ban.count()) ? await txt(ban) : '');
  ok(`${nom} : « Données à jour au jj/mm/aaaa hh:mm »`, /Données à jour au \d{2}\/\d{2}\/\d{4} \d{2}:\d{2}/.test(await page.locator('[data-cloud-bandeau] [data-cloud-a-jour]').innerText()));
  ok(`${nom} : rien reçu tant que la connexion n’est pas renouvelée`, (await page.locator('.pitem, .ccard, [data-cont]', { hasText: 'Cuve 05 (autre appareil)' }).count()) === 0);
  ok(`${nom} : bandeau aussi dans un autre onglet (Opérations)`, await (async () => { await page.click('#tab-ops'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); return (await page.locator('[data-cloud-bandeau]').count()) === 1; })());
  // reconnexion depuis le bandeau → reçu, bandeau retiré
  await page.locator('[data-cloud-bandeau-reco]').click(); await page.waitForTimeout(1800);
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  ok(`${nom} : « Se reconnecter » → bandeau retiré, modification de l’autre appareil reçue`, (await page.locator('[data-cloud-bandeau]').count()) === 0 && (await page.locator('body').innerText()).includes('Cuve 05 (autre appareil)'));
  // ouverture avec une connexion expirée : fenêtre avant toute saisie, une fois par session
  await expirer(page); await page.waitForTimeout(600);
  await page.reload(); await page.waitForTimeout(2500);
  const fen = page.locator('[data-cloud-ouverture]');
  ok(`${nom} : ouverture avec une connexion expirée → « Récupérer les dernières données de Google Drive ? »`, (await fen.count()) === 1 && /Récupérer les dernières données de Google Drive/.test(await txt(top())) && /Données à jour au/.test(await txt(fen)), (await fen.count()) ? await txt(top()) : '');
  await page.locator('[data-cloud-ouverture-plus-tard]').click(); await page.waitForTimeout(400);
  ok(`${nom} : « Plus tard » → fenêtre fermée, bandeau toujours là`, (await page.locator('[data-cloud-ouverture]').count()) === 0 && (await page.locator('[data-cloud-bandeau]').count()) === 1);
  await page.reload(); await page.waitForTimeout(2500);
  ok(`${nom} : même session → la fenêtre n’est plus proposée (le bandeau reste)`, (await page.locator('[data-cloud-ouverture]').count()) === 0 && (await page.locator('[data-cloud-bandeau]').count()) === 1);
  await page.evaluate(() => sessionStorage.removeItem('oenotrack-cloud-ouverture')); await page.reload(); await page.waitForTimeout(2500);
  if (await page.locator('[data-cloud-ouverture-reco]').count()) { await page.locator('[data-cloud-ouverture-reco]').click(); await page.waitForTimeout(1800); }
  ok(`${nom} : nouvelle session → fenêtre, « Se reconnecter » → à jour`, (await page.locator('[data-cloud-ouverture]').count()) === 0 && (await page.locator('[data-cloud-bandeau]').count()) === 0);
  ok(`${nom} : aucune page plus large que l’écran`, await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok(`${nom} : aucune erreur JavaScript`, vraies(errors).length === 0, vraies(errors).join(' | '));
  await browser.close();
}
// anglais
{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: `(${init.toString()})(); try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}` });
  const top = () => page.locator('.overlay').last();
  await page.click('#tab-params'); await page.waitForTimeout(300);
  const b = page.locator('[data-params-item="sauvegarde"]'); if (await b.count()) await b.first().click(); await page.waitForTimeout(400);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('input[aria-label="Nom du nouveau dossier"], input[aria-label="Name of the new folder"]').fill('Oenotrack'); await top().locator('.sheet-f button, button').filter({ hasText: /Create here|Créer ici/ }).first().click(); await page.waitForTimeout(700);
  await top().locator('.sheet-f button').last().click(); await page.waitForTimeout(1500);
  await expirer(page); await page.waitForTimeout(1200); await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  const t = (await page.locator('[data-cloud-bandeau]').count()) ? await txt(page.locator('[data-cloud-bandeau]')) : '';
  ok('anglais : bandeau traduit', /connection to renew/i.test(t) && /Reconnect to Google Drive/i.test(t) && /Data up to date as of/.test(t) && !/connexion|n’arrivent/.test(t), t);
  ok('anglais : aucune erreur JavaScript', vraies(errors).length === 0, vraies(errors).join(' | '));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
process.exit(ko ? 1 : 0);
