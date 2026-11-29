// 0.52.0-alpha.1 : documents réglementaires expérimentaux — DRM et déclarations de tirage désactivées par défaut (onglet Registres, Tirages,
// sommaire des documents imprimables), activées dans Paramètres › 🧪 Documents expérimentaux, bandeau « à vérifier avant tout envoi »,
// filigrane de l'impression, désactivation, anglais. Données fictives (jeu d'exemple). Vrai défaut : open({ experimental: false }).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, experimental: false, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();
const params = async (id) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator(`[data-params-item="${id}"]`).click(); await page.waitForTimeout(300); };

// 1. désactivées par défaut
await page.click('#tab-registres'); await page.waitForTimeout(300);
let t = await txt(page.locator('main'));
ok('Registres : pas de sous-onglet « DRM » par défaut', !/DRM \(douane\)/.test(t), t.slice(0, 200));
await page.click('#tab-tirage'); await page.waitForTimeout(300);
ok('Tirages : pas de sous-onglet « 📄 Déclarations » par défaut', !(await page.locator('main .subtab, main [role=tab]', { hasText: 'Déclarations' }).count()));
await page.click('#tab-trace'); await page.waitForTimeout(300); if (await page.locator('main [role=tab]', { hasText: 'Rapports imprimables' }).count()) { await page.locator('main [role=tab]', { hasText: 'Rapports imprimables' }).click(); await page.waitForTimeout(300); }
ok('Sommaire des documents imprimables : ni DRM ni déclarations de tirage', (await page.locator('[data-document="drm"]').count()) === 0 && (await page.locator('[data-document="declarations"]').count()) === 0);
// 2. Paramètres › 🧪 Documents expérimentaux
await params('experimental');
t = await txt(page.locator('[data-docs-experimentaux]'));
ok('Paramètres › 🧪 Documents expérimentaux : DRM et déclarations de tirage, « 🧪 Expérimental », désactivées', /DRM \/ DRA/.test(t) && /Déclarations de tirage/.test(t) && (await page.locator('[data-doc-exp] input[type=checkbox]:checked').count()) === 0 && /Expérimental/i.test(t));
await page.locator('[data-doc-exp="drm"] input[type=checkbox]').check(); await page.waitForTimeout(400);
let d = await db();
ok('… DRM activée (réglage enregistré et tracé)', d.settings.experimental && d.settings.experimental.drm === true && !!d.settings.experimental.le && !d.settings.experimental.declarationsTirage);
// 3. DRM visible avec bandeau et filigrane
await page.click('#tab-registres'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: 'DRM' }).click(); await page.waitForTimeout(500);
ok('Registres › DRM : bandeau « 🧪 Expérimental — à vérifier avant tout envoi »', (await page.locator('[data-doc-experimental="drm"]').count()) === 1 && /à vérifier avant tout envoi/.test(await txt(page.locator('[data-doc-experimental="drm"]'))));
const imp = page.locator('main button', { hasText: 'Imprimer' }).first();
if (await imp.count()) { await imp.click(); await page.waitForTimeout(500); ok('impression de la DRM : filigrane « EXPÉRIMENTAL — à vérifier »', (await ov().locator('[data-doc-exp-filigrane]').count()) === 1 && /EXPÉRIMENTAL/.test(await txt(ov().locator('[data-doc-exp-filigrane]')))); await page.screenshot({ path: SC + '/shots/t107-drm.png' }); await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
else ok('impression de la DRM : bouton trouvé', false);
await page.click('#tab-tirage'); await page.waitForTimeout(300);
ok('Tirages : déclarations toujours masquées (activées séparément)', !(await page.locator('main .subtab, main [role=tab]', { hasText: 'Déclarations' }).count()));
// 4. désactivation
await params('experimental'); await page.locator('[data-doc-exp="drm"] input[type=checkbox]').uncheck(); await page.waitForTimeout(400);
await page.click('#tab-registres'); await page.waitForTimeout(300);
ok('DRM désactivée : sous-onglet retiré', !/DRM \(douane\)/.test(await txt(page.locator('main'))));
ok('aucune erreur', !errors.length, errors);
// 5. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(300); await params('experimental');
t = await txt(page.locator('[data-docs-experimentaux]'));
ok('anglais : « Experimental », « Bottling declarations »', /Experimental/.test(t) && /Bottling declarations/.test(t), t.slice(0, 300));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt107 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
