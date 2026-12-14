// 0.108.0-alpha.2 : « Changer d’utilisateur » de l’écran de connexion réparé. Avec la clé d’accès de la personne sur l’appareil (empreinte
// d’abord), l’écran reproposait l’empreinte de la même personne, sans champ pour un autre identifiant : le bouton semblait sans effet.
// Écran verrouillé → « Changer d’utilisateur » → identifiant vide, mot de passe, clé en second ; écran de connexion (après rechargement) :
// nom de la personne proposée et « Changer d’utilisateur » ; sans clé : comme avant ; anglais. Authentificateur virtuel de Chromium.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const MDP = 'Essai-2026!zz';
for (const [lg, cle] of [['fr', true], ['fr', false], ['en', true]]) {
  const init = lg === 'en' ? { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } : undefined;
  const { browser, page, errors, ctx } = await open({ https: true, init, viewport: { width: 1360, height: 900 } });
  const ov = () => page.locator('.overlay').last(); const nom = `${lg}${cle ? ' (clé)' : ' (sans clé)'}`;
  const CH = lg === 'en' ? 'Switch user' : 'Changer d’utilisateur';
  if (cle) { const cdp = await ctx.newCDPSession(page); await cdp.send('WebAuthn.enable'); await cdp.send('WebAuthn.addVirtualAuthenticator', { options: { protocol: 'ctap2', transport: 'internal', hasResidentKey: true, hasUserVerification: true, isUserVerified: true, automaticPresenceSimulation: true } }); }
  await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('main [data-params-menu] button').filter({ hasText: lg === 'en' ? /Users/ : /Utilisateurs & droits/ }).first().click(); await page.waitForTimeout(350);
  const fa = page.locator('main [data-activation] form');
  await fa.locator('input[aria-label="Identifiant"], input[aria-label="Username"]').first().fill('admin'); await fa.locator('label').nth(1).locator('input').fill('Admin Essai');
  const mdps = fa.locator('input[type=password]'); await mdps.nth(0).fill(MDP); await mdps.nth(1).fill(MDP);
  await fa.locator('button[type=submit]').click(); await page.waitForTimeout(1800);
  await ov().locator('input[type=checkbox]').last().check(); await ov().locator('.sheet-f .btn-primary, .sheet-f button').last().click(); await page.waitForTimeout(400);
  if (cle) { await page.locator('[data-cle-ajouter]').first().click(); await page.waitForTimeout(1800); }
  await page.evaluate(() => document.querySelector('[data-utilisateur]').click()); await page.waitForTimeout(250); await ov().locator('button', { hasText: lg === 'en' ? /Lock/ : /Verrouiller/ }).first().click(); await page.waitForTimeout(600);
  const v = page.locator('[data-verrou]');
  ok(`${nom} : écran verrouillé — « ${CH} »`, (await v.locator('[data-changer-utilisateur]').count()) === 1 && (await txt(v.locator('[data-changer-utilisateur]'))) === CH && (cle ? (await v.locator('[data-cle-principal]').count()) === 1 : true));
  await v.locator('[data-changer-utilisateur]').click(); await page.waitForTimeout(800);
  const c = page.locator('[data-connexion]'); const idt = c.locator('input[aria-label="Identifiant"], input[aria-label="Username"]');
  ok(`${nom} : après « ${CH} » — écran de connexion, identifiant vide et mot de passe à saisir (plus l’empreinte de la même personne en premier)`, (await page.locator('[data-verrou]').count()) === 0 && (await idt.count()) === 1 && (await idt.inputValue()) === '' && (await c.locator('input[type=password]').count()) === 1
    && (await c.locator('[data-cle-principal]').count()) === 0 && (cle ? (await c.locator('[data-cle-connexion]').count()) === 1 : true), await txt(c));
  await page.screenshot({ path: `${SC}/shots/t183-changer-${lg}${cle ? '-cle' : ''}.png` });
  await idt.fill('admin'); await c.locator('input[type=password]').fill(MDP); await c.locator('button[type=submit]').click(); await page.waitForTimeout(1500);
  ok(`${nom} : une personne s’identifie avec son identifiant et son mot de passe`, (await page.locator('[data-connexion]').count()) === 0 && (await page.locator('[data-utilisateur]').count()) === 1);
  if (cle) {
    await page.evaluate(() => document.querySelector('[data-utilisateur]').click()); await page.waitForTimeout(250); await ov().locator('button', { hasText: lg === 'en' ? /Sign out|Log out/ : /Se déconnecter|Déconnexion/ }).first().click(); await page.waitForTimeout(800);
    const c2 = page.locator('[data-connexion]'); const t2 = await txt(c2);
    ok(`${nom} : écran de connexion — empreinte de la dernière personne proposée avec son nom, et « ${CH} »`, (await c2.locator('[data-cle-principal]').count()) === 1 && (lg === 'en' ? /Admin Essai: sign in with your fingerprint, face or PIN\./ : /Admin Essai : connectez-vous avec votre empreinte, votre visage ou votre code PIN\./).test(t2) && (await c2.locator('[data-changer-utilisateur]').count()) === 1, t2);
    await c2.locator('[data-changer-utilisateur]').click(); await page.waitForTimeout(400);
    const id2 = c2.locator('input[aria-label="Identifiant"], input[aria-label="Username"]');
    ok(`${nom} : « ${CH} » sur l’écran de connexion — identifiant vide, mot de passe, clé en second`, (await id2.count()) === 1 && (await id2.inputValue()) === '' && (await c2.locator('[data-cle-principal]').count()) === 0 && (await c2.locator('[data-cle-connexion]').count()) === 1 && (await c2.locator('[data-changer-utilisateur]').count()) === 0);
  }
  ok(`${nom} : aucune erreur`, errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
