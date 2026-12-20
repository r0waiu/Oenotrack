// 0.154.0-alpha.2 : « Rester connecté » — en utilisation continue (gestes à moins de 20 s d'intervalle), l'heure de dernière activité n'était
// jamais réécrite : à la réouverture, l'écran se verrouillait comme après 30 min d'absence. Horloge de la page décalée de 30 min en arrière
// puis avancée geste par geste jusqu'à l'heure réelle ; réouverture : pas d'écran verrouillé. Absence réelle au-delà du délai : verrouillé
// (inchangé). Mise en arrière-plan : dernière activité gardée. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const MDP = 'Essai-2026!zz';
// horloge de la page : décalée de __decale ms (gardé dans le navigateur, retiré par le test avant une réouverture « à l'heure réelle »)
const init = { content: "(() => { const reel = Date.now.bind(Date); window.__dt = 0; const d = Number(localStorage.getItem('t232-decale') || 0); Date.now = () => reel() + d + window.__dt; })();" };
const { browser, page, errors } = await open({ https: true, init, viewport: { width: 1360, height: 900 } });
const ov = () => page.locator('.overlay').last();
await page.evaluate(() => localStorage.setItem('t232-decale', String(-30 * 60000))); await page.reload(); await page.waitForTimeout(1200);
await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('main [data-params-menu] button').filter({ hasText: /Utilisateurs & droits/ }).first().click(); await page.waitForTimeout(350);
const fa = page.locator('main [data-activation] form');
await fa.locator('input[aria-label="Identifiant"]').first().fill('admin'); await fa.locator('label').nth(1).locator('input').fill('Admin Essai');
const mdps = fa.locator('input[type=password]'); await mdps.nth(0).fill(MDP); await mdps.nth(1).fill(MDP);
await fa.locator('button[type=submit]').click(); await page.waitForTimeout(1800);
await ov().locator('input[type=checkbox]').last().check(); await ov().locator('.sheet-f .btn-primary, .sheet-f button').last().click(); await page.waitForTimeout(400);
// verrouiller puis rouvrir avec « Rester connecté »
await page.evaluate(() => document.querySelector('[data-utilisateur]').click()); await page.waitForTimeout(250); await ov().locator('button', { hasText: /Verrouiller/ }).first().click(); await page.waitForTimeout(600);
const v = page.locator('[data-verrou]'); await v.locator('input[type=password]').fill(MDP);
const garder = v.locator('label', { hasText: 'Rester connecté sur cet appareil' }).locator('input[type=checkbox]'); if (!(await garder.isChecked())) await garder.check();
await v.locator('button[type=submit]').click(); await page.waitForTimeout(1200);
const sess = () => page.evaluate(() => { const s = localStorage.getItem('oenotrack-session'); return s ? JSON.parse(s) : null; });
let s = await sess();
ok('1. déverrouillé avec « Rester connecté » : session gardée sur l’appareil (localStorage)', (await page.locator('[data-verrou]').count()) === 0 && s && s.uid && !s.verrou, s);
// 30 minutes d'utilisation continue : un geste toutes les 10 s (horloge de la page avancée)
for (let i = 1; i <= 180; i++) { await page.evaluate(() => { window.__dt += 10000; window.dispatchEvent(new Event('pointerdown')); }); }
await page.waitForTimeout(300); s = await sess(); const maintenant = await page.evaluate(() => Date.now());
ok('2. utilisation continue de 30 min : la dernière activité gardée suit l’utilisation (à 20 s près), jamais restée au premier geste', s && maintenant - s.t <= 20000 && !s.verrou, { ecart: maintenant - (s && s.t) });
ok('2. pas de verrouillage pendant l’utilisation continue', (await page.locator('[data-verrou]').count()) === 0);
// réouverture à l'heure réelle (horloge non décalée = fin des 30 min)
await page.evaluate(() => localStorage.removeItem('t232-decale')); await page.reload(); await page.waitForTimeout(1500);
ok('3. réouverture juste après : application ouverte, aucun écran verrouillé (avant : « Session verrouillée »)', (await page.locator('[data-verrou]').count()) === 0 && (await page.locator('[data-utilisateur]').count()) === 1);
// mise en arrière-plan : dernière activité écrite tout de suite
await page.evaluate(() => { window.__dt += 5000; window.dispatchEvent(new Event('pointerdown')); window.__dt += 3000; window.dispatchEvent(new Event('pointerdown')); });
const avant = (await sess()).t; const derniere = await page.evaluate(() => Date.now());
await page.evaluate(() => { Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => 'hidden' }); document.dispatchEvent(new Event('visibilitychange')); });
s = await sess();
ok('4. application mise en arrière-plan : dernière activité gardée (geste de moins de 20 s compris)', s && Math.abs(s.t - derniere) < 200 && s.t > avant, { t: s && s.t, derniere, avant });
// absence réelle de plus de 15 min : verrouillé (inchangé)
await page.evaluate(() => localStorage.setItem('t232-decale', String(20 * 60000))); await page.reload(); await page.waitForTimeout(1500);
ok('5. réouverture après 20 min d’absence : écran verrouillé, comme avant (délai de 15 min)', (await page.locator('[data-verrou]').count()) === 1);
await page.screenshot({ path: SC + '/shots/t232-verrou.png' });
ok('aucune erreur dans la page', errors.length === 0, errors);
await browser.close();
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t232 : tout passe'); process.exit(ko ? 1 : 0);
