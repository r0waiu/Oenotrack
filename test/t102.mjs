// 0.49.0-alpha.2 → 0.69.0-alpha.1 : renouvellement de la connexion Google Drive (jeton d'une heure, fenêtre de Google). 0.69.0-alpha.1
// (choix validé « pastille discrète ») : plus aucune fenêtre au clic dans Œnotrack (onglet, bouton, champ, écran de connexion ou de
// verrouillage) ; jeton expiré → pastille « ↻ Reconnecter » dans l'en-tête, la fenêtre ne s'ouvre que par elle. Google simulé (window.google), aucun appel réel. Données fictives (jeu d'exemple).
import { open } from './ui.mjs';
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const INIT = `try {
  localStorage.setItem('oenotrack-cloud', JSON.stringify({ fournisseur: 'google', dossier: { id: 'dossier-fictif', nom: 'Œnotrack' } }));
  localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'fictif.apps.googleusercontent.com' } }));
} catch (e) {}
try { sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); } catch (e) {} // 0.74.0-alpha.2 : fenêtre d'ouverture déjà proposée (testée par t138)
window.__gis = 0; window.__cloudRenouvMs = 30000; // 0.50.0-alpha.5 : 1 h en vrai, réduit pour le test
window.google = { accounts: { oauth2: { hasGrantedAllScopes: () => true, initTokenClient: (o) => ({ requestAccessToken: () => { window.__gis += 1; setTimeout(() => o.error_callback && o.error_callback({ type: 'popup_closed' }), 10); } }) } } };`;
const { browser, page, errors } = await open({ init: { content: INIT }, viewport: { width: 1360, height: 900 }, routes: async (route, u) => { if (/googleapis\.com|accounts\.google\.com/.test(u)) { await route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }); return true; } return false; } });
const gis = () => page.evaluate(() => window.__gis);
const ov = () => page.locator('.overlay').last();
await page.waitForTimeout(800);
await page.locator('[data-recherche-globale] input').click(); await page.waitForTimeout(200);
ok('clic dans un champ de saisie : pas de fenêtre Google', (await gis()) === 0);
await page.click('#tab-pressoir'); await page.waitForTimeout(300); await page.click('#tab-tirage'); await page.waitForTimeout(300);
await page.locator('main button').first().click().catch(() => {}); await page.waitForTimeout(300); await page.keyboard.press('Escape');
ok('clics sur des onglets et des boutons : jamais de fenêtre Google', (await gis()) === 0);
const chip = page.locator('[data-cloud-etat="reconnecter"]');
await chip.waitFor({ timeout: 8000 }).catch(() => {});
ok('jeton expiré : pastille discrète « ↻ Reconnecter » dans l’en-tête', (await chip.count()) === 1 && /↻ Reconnecter/.test(await chip.innerText()), await page.locator('[data-cloud-etat]').count() ? await page.locator('[data-cloud-etat]').first().innerText() : 'aucune');
await page.click('#tab-analyses'); await page.waitForTimeout(300);
ok('… et un clic ailleurs n’ouvre toujours rien', (await gis()) === 0);
await chip.click(); await page.waitForTimeout(300);
ok('clic sur la pastille : fenêtre de Google (une fois)', (await gis()) === 1);
const err = errors.filter((e) => !/Failed to load resource|googleapis|accounts\.google/.test(e));
ok('aucune erreur dans la page', err.length === 0, err);
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t102)'); process.exitCode = ko ? 1 : 0;
