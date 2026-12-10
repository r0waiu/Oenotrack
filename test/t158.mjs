// 0.86.0-alpha.3 : écrans d'erreur sans perte de données (audit F-C1). Erreur d'affichage provoquée par le crochet de test
// window.__erreurAffichage : dans un module → écran propre au module, navigation toujours utilisable, « Réessayer », erreur notée dans
// l'enregistreur de stabilité ; dans toute l'application → « Recharger » d'abord, copie de la base (téléchargée), effacement seulement après
// confirmation (« Annuler » d'abord) et point de restauration écrit ; base effacée puis jeu d'exemple ; identifiants activés : pas de copie ;
// anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/t158'; fs.mkdirSync(SC, { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const pointsRetour = (page) => page.evaluate(() => new Promise((res) => { const r = indexedDB.open('oenotrack-garde', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('retours')) r.result.createObjectStore('retours', { keyPath: 'id' }); }; r.onsuccess = () => { const tx = r.result.transaction('retours', 'readonly'); const q = tx.objectStore('retours').getAll(); q.onsuccess = () => res(q.result.map((x) => ({ motif: x.motif, ops: x.resume && x.resume.ops }))); q.onerror = () => res([]); }; r.onerror = () => res([]); }));
{
  const { browser, page, errors, ctx } = await open({ viewport: { width: 1440, height: 950 } });
  const nOps = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.length);
  // 1. erreur dans un module
  await page.evaluate(() => { window.__erreurAffichage = 'analyses'; });
  await page.click('#tab-analyses'); await page.waitForTimeout(600);
  const em = page.locator('[data-erreur-module="analyses"]');
  ok('erreur dans le module Analyses : écran propre au module, message, « Réessayer »', (await em.count()) === 1 && /Cet écran a rencontré une erreur/.test(await txt(em)) && /Erreur d’affichage de test \(analyses\)/.test(await txt(em)) && (await em.locator('[data-erreur-reessayer]').count()) === 1);
  ok('le reste de l’application reste utilisable (menu, en-tête), aucun écran d’erreur général', (await page.locator('[data-menu-lateral]').count()) === 1 && (await page.locator('[data-erreur-application]').count()) === 0);
  await page.screenshot({ path: `${SC}/module.png` });
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  ok('autre module ouvert normalement', (await page.locator('[data-erreur-module]').count()) === 0 && (await page.locator('main').innerText()).length > 50);
  await page.click('#tab-analyses'); await page.waitForTimeout(500);
  ok('retour au module en erreur : écran d’erreur de nouveau', (await page.locator('[data-erreur-module="analyses"]').count()) === 1);
  await page.evaluate(() => { window.__erreurAffichage = ''; });
  await page.locator('[data-erreur-reessayer]').click(); await page.waitForTimeout(600);
  ok('« Réessayer » : le module s’affiche', (await page.locator('[data-erreur-module]').count()) === 0 && (await page.locator('main').innerText()).length > 50);
  const stab = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-stabilite') || '{}'));
  ok('erreur notée dans l’enregistreur de stabilité de l’appareil', (stab.erreurs || []).some((e) => /Erreur d’affichage \(Analyses[^)]*\) : Erreur d’affichage de test/.test(e.msg)), stab.erreurs);
  ok('base intacte', (await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.length)) === nOps);
  // 2. erreur dans toute l'application
  await page.addInitScript(() => { window.__erreurAffichage = 'application'; });
  await page.reload(); await page.waitForTimeout(1500);
  const ea = page.locator('[data-erreur-application]');
  ok('erreur de toute l’application : « Recharger » en premier, copie de la base, effacement derrière « … »', (await ea.count()) === 1 && /Vos données ne sont pas effacées/.test(await txt(ea))
    && (await ea.locator('button').first().getAttribute('data-erreur-recharger')) === '' && (await ea.locator('[data-erreur-copie]').count()) === 1 && /Effacer les données locales…/.test(await txt(ea.locator('[data-erreur-effacer]'))));
  await page.screenshot({ path: `${SC}/application.png` });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), ea.locator('[data-erreur-copie]').click()]);
  const fichier = `${SC}/copie.json`; await dl.saveAs(fichier); const copie = JSON.parse(fs.readFileSync(fichier, 'utf8'));
  ok('copie de la base téléchargée : toute la base', /oenotrack-base-secours-\d{4}-\d{2}-\d{2}\.json/.test(dl.suggestedFilename()) && copie.ops.length === nOps && /Copie de la base enregistrée/.test(await txt(ea)));
  await ea.locator('[data-erreur-effacer]').click(); await page.waitForTimeout(300);
  const cf = page.locator('[data-erreur-confirmer]');
  ok('confirmation : point de restauration annoncé, « Annuler » a le focus', (await cf.count()) === 1 && /points de restauration/.test(await txt(cf)) && (await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-erreur-annuler'))));
  await cf.locator('[data-erreur-annuler]').click(); await page.waitForTimeout(300);
  ok('« Annuler » : rien d’effacé', (await page.locator('[data-erreur-confirmer]').count()) === 0 && (await page.evaluate(() => !!localStorage.getItem('oenotrack-db-v2'))));
  const p0 = (await pointsRetour(page)).length;
  await ea.locator('[data-erreur-effacer]').click(); await page.waitForTimeout(200);
  await Promise.all([page.waitForEvent('load', { timeout: 30000 }), page.locator('[data-erreur-effacer-ok]').click()]); await page.waitForTimeout(1500);
  const pts = await pointsRetour(page);
  ok('effacement confirmé : point de restauration écrit d’abord (toute la base), puis base effacée et page rechargée', pts.length === p0 + 1 && pts.some((x) => /Avant effacement des données locales/.test(x.motif) && x.ops === nOps) && (await page.evaluate(() => localStorage.getItem('oenotrack-db-v2'))) === null, pts);
  // 3. identifiants activés : pas de copie depuis l'écran d'erreur
  await page.evaluate((c) => { c.settings.securite = { actif: true }; c.utilisateurs = [{ id: 'u-t158', nom: 'Admin fictif', identifiant: 'admin158', profilId: 'pf_admin', actif: true, mdp: 'x' }]; localStorage.setItem('oenotrack-db-v2', JSON.stringify(c)); }, copie);
  await page.reload(); await page.waitForTimeout(1500);
  ok('identifiants activés : pas de copie depuis l’écran d’erreur, invitation à se connecter', (await page.locator('[data-erreur-copie]').count()) === 0 && (await page.locator('[data-erreur-copie-connexion]').count()) === 1 && (await page.locator('[data-erreur-recharger]').count()) === 1);
  // 4. anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
  const t = await txt(page.locator('[data-erreur-application]'));
  ok('écran d’erreur traduit (anglais)', /Display error/.test(t) && /Reload the page/.test(t) && /Your data has not been erased/.test(t) && !/Recharger la page/.test(t), t.slice(0, 300));
  await page.screenshot({ path: `${SC}/anglais.png` });
  const err = errors.filter((e) => !/Erreur d’affichage de test|Error: Display|The above error occurred|React will try to recreate|Consider adding an error boundary|net::ERR/.test(e));
  ok('aucune autre erreur dans la console', err.length === 0, err.slice(0, 5));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt158 : tout passe');
process.exit(ko ? 1 : 0);
