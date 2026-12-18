// 0.133.0-alpha.1 : petits restes — A. hygiène : une ligne « après chaque opération » qui cite « Stabilisation protéique » (réunie avec
// « Collage » en 0.131) donne sa tâche après un collage ; une ligne du matériel qui cite « Bâtonnage » compte le bâtonnage qui nomme ce
// matériel. B. journal : la sortie reliée à un DAE déposé montre le n° rendu par Gamma 2. C. choix d'un dossier Google Drive (simulé) qui
// contient le jeu d'exemple : signalé d'emblée, ni « Réunir » ni « Utiliser » ; anglais. Données fictives.
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const sansComptes = (b) => { b.utilisateurs = []; b.profils = []; b.settings.securite = { actif: false }; b.audit = []; delete b.meta.syncQuarantaine; delete b.meta.exemple; delete b.settings.chiffrement; return b; };
const ici = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.133.0-alpha.1-restes.json', import.meta.url), 'utf8')));
const exemple = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.126.0-alpha.2-exemple.json', import.meta.url), 'utf8'))); exemple.meta.exemple = true;
const config = `localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); window.print = () => {};`;
const S = services(); const G = S.google;
G.n += 1; G.fichiers.gY1 = { id: 'gY1', name: 'Dossier exemple fictif', folder: true, parents: ['root'], version: 1, trashed: false, app: true };
const contenu = JSON.stringify({ format: 'oenotrack-sauvegarde', formatVersion: 1, app: 'oenotrack', appVersion: '0.132.0-alpha.1', exporteLe: '2026-12-17T10:00:00Z', sync: { id: 'sESSAI9', ancetres: [], fil: 'fESSAI9', appareilNom: 'Tablette d’essai', ecritLe: '2026-12-17T10:00:00Z', documentsSepares: true }, documentsSepares: true, db: exemple });
G.fichiers.gY2 = { id: 'gY2', name: 'oenotrack-base.json', parents: ['gY1'], version: 1, trashed: false, app: true, contenu: Buffer.from(contenu) };
G.fichiers.gZ1 = { id: 'gZ1', name: 'Dossier vide fictif', folder: true, parents: ['root'], version: 1, trashed: false, app: true };
{
  const init = { content: `${config} if (!localStorage.getItem('t209-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(ici))}); localStorage.setItem('t209-pose', '1'); }` };
  const { browser, page, errors } = await open({ https: true, routes: S.routes, init, date: '2026-12-11T09:00:00', viewport: { width: 1400, height: 950 } });
  const top = () => page.locator('.overlay').last();
  // A. hygiène
  await page.click('#tab-hygiene'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: 'À faire' }).first().click(); await page.waitForTimeout(800);
  const h = await txt(page.locator('main'));
  ok('A. hygiène : tâche « Foudre 01 » après les opérations du 10/12 (ligne qui cite « Stabilisation protéique », collage saisi) et tâche de la pompe après son bâtonnage',
    /Foudre 01 — Nettoyage après les opérations du 10\/12\/2026/.test(h) && /Pompe à pistons — Nettoyage après l’utilisation du 10\/12\/2026/.test(h), h.slice(0, 900));
  // B. journal
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const j = await txt(page.locator('main'));
  ok('B. journal : la sortie reliée au DAE déposé montre « DAE DAE26-0001 déposé, n° 26FR0000000000000001 »', /DAE DAE26-0001 déposé, n° 26FR0000000000000001/.test(j), j.slice(0, 600));
  // C. choix du dossier
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(700);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('.cloud-item', { hasText: 'Dossier exemple fictif' }).click(); await page.waitForTimeout(1500);
  const c = await txt(top()); const boutons = await top().locator('.sheet-f button').allInnerTexts();
  ok('C. dossier qui contient le jeu d’exemple : signalé d’emblée, ni « Réunir » ni « Utiliser », « Remplacer le contenu du dossier… » proposé',
    (await top().locator('[data-dossier-contient-exemple]').count()) === 1 && /« Dossier exemple fictif » contient le jeu d’exemple/.test(c) && !boutons.some((b) => /Réunir|Utiliser/.test(b)) && boutons.some((b) => /Remplacer le contenu du dossier/.test(b)), [c.slice(0, 500), boutons]);
  await page.screenshot({ path: `${SC}/shots/t209-dossier-exemple.png` });
  ok('C. … rien n’a été écrit dans le dossier ni sur l’appareil', G.fichiers.gY2.contenu.toString('utf8') === contenu && !(await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).meta.exemple)));
  // un dossier vide reste « prêt »
  await top().locator('nav[aria-label="Chemin"] button').first().click(); await page.waitForTimeout(700);
  await top().locator('.cloud-item', { hasText: 'Dossier vide fictif' }).click(); await page.waitForTimeout(1200);
  ok('C. … un dossier vide reste « prêt » (aucun avis du jeu d’exemple)', (await top().locator('[data-dossier-contient-exemple]').count()) === 0 && /est prêt/.test(await txt(top())), (await txt(top())).slice(0, 300));
  // anglais
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2500);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(700);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('.cloud-item', { hasText: 'Dossier exemple fictif' }).click(); await page.waitForTimeout(1500);
  const en = await txt(top().locator('[data-dossier-contient-exemple]'));
  ok('C. anglais : avis traduit (nom du dossier gardé)', /“Dossier exemple fictif” contains the sample data/.test(en) && /never taken over or merged/.test(en) && !/jeu d’exemple|jamais reprises/.test(en), en);
  const vraies = errors.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412|503)/.test(x));
  ok('aucune erreur dans la page', !vraies.length, vraies);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
