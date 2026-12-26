// 0.103.0-alpha.2 : synchronisation — le contenu du dossier a été remplacé depuis un autre appareil (constat de l'exploitation du
// 12/12/2026 : téléphone Android resté sur d'anciennes données, réunies sans question avec les nouvelles après la reconnexion à Google
// Drive). Téléphone relié à un Google Drive simulé : le dossier est remplacé (sauvegarde importée ailleurs, puis base remise à zéro
// ailleurs) → rien n'est réuni, bandeau sur tous les écrans, gardé après rechargement, anglais ; « Reprendre les données du dossier »
// (point de restauration, aucun conflit au journal) ; « Réunir quand même avec cet appareil » ; base de l'appareil perdue (jeu d'exemple
// sur un appareil déjà synchronisé) : jamais envoyé dans le dossier, même question sans « Réunir ». Données fictives.
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); window.print = () => {}; };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const toast = async (p) => (await p.locator('.toast').allInnerTexts()).join(' | ');
const pts = (p) => p.evaluate(async () => { const d = await new Promise((res, rej) => { const r = indexedDB.open('oenotrack-garde'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); if (!d.objectStoreNames.contains('retours')) { d.close(); return 0; } return new Promise((res) => { const rq = d.transaction('retours').objectStore('retours').count(); rq.onsuccess = () => { d.close(); res(rq.result); }; rq.onerror = () => { d.close(); res(-1); }; }); });
const sauvegarde = async (p) => { await p.click('#tab-params'); await p.waitForTimeout(300); const b = p.locator('[data-params-item="sauvegarde"]'); if (await b.count()) await b.first().click(); else await p.click('main button:has-text("Sauvegarde")'); await p.waitForTimeout(500); };
const focus = async (p, ms = 2200) => { await p.evaluate(() => window.dispatchEvent(new Event('focus'))); await p.waitForTimeout(ms); };
const ov = (p) => p.locator('.overlay').last();

// « anciennes données » de l'appareil : une sauvegarde fictive (une cuve, un lot) importée sur le téléphone
const f82 = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.82.0-alpha.1-vide.json', import.meta.url), 'utf8'));
const ancienne = JSON.parse(JSON.stringify(f82)); ancienne.utilisateurs = []; ancienne.profils = []; ancienne.settings.securite = { actif: false }; ancienne.audit = [];
const fImport = SC + '/t178-anciennes-donnees-fictives.json'; fs.writeFileSync(fImport, JSON.stringify({ format: 'oenotrack-sauvegarde', formatVersion: 1, app: 'oenotrack', appVersion: '0.82.0-alpha.1', exporteLe: '2027-06-06T10:00:00Z', db: ancienne, fichiers: [] }));
// « nouvelles données » écrites dans le dossier par l'ordinateur : la base de test 0.103.0-alpha.2 (sauvegarde importée le 01/07/2027)
const nouvelle = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.103.0-alpha.2-souche.json', import.meta.url), 'utf8'));
nouvelle.utilisateurs = []; nouvelle.profils = []; nouvelle.settings.securite = { actif: false }; nouvelle.audit = []; // sans identifiants : le téléphone reste ouvert après la reprise

const S = services();
const { browser, page, errors } = await open({ https: true, routes: S.routes, init, date: '2027-06-20T09:00:00', viewport: { width: 390, height: 844 }, mobile: true });
const vraies = () => errors.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
// l'ordinateur (simulé) remplace le contenu du dossier : nouvelle base, nouvelle histoire du fichier (aucun ancêtre, nouveau fil)
let nEcrit = 0;
const remplacerDossier = (base) => { const x = S.gBase(); const j = JSON.parse(x.contenu.toString('utf8')); nEcrit += 1; j.db = base; j.sync = { id: `sORDI${nEcrit}`, ancetres: [], fil: `fORDI${nEcrit}`, appareilNom: 'Ordinateur du bureau', ecritLe: '2027-07-01T18:00:00.000Z' }; j.fichiers = []; x.contenu = Buffer.from(JSON.stringify(j)); x.version += 1; };
const dossier = () => JSON.parse(S.gBase().contenu.toString('utf8'));

// ---- 1. téléphone : anciennes données, relié à Google Drive
await sauvegarde(page);
await page.locator('input[type=file][aria-label="Fichier de sauvegarde à importer"]').setInputFiles(fImport); await page.waitForTimeout(1200);
await ov(page).locator('button', { hasText: 'Restaurer' }).click(); await page.waitForTimeout(1800);
let d = await db(page);
ok('téléphone : anciennes données importées (une cuve), plus le jeu d’exemple ; la base porte la trace de l’import (souche)', d.contenants.length === 1 && !d.meta.exemple && d.meta.souche && d.meta.souche.motif === 'import' && /^2027-06-20/.test(d.meta.souche.le), [d.contenants.length, d.meta.souche]);
await sauvegarde(page);
await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
await ov(page).locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Domaine fictif'); await ov(page).locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
await ov(page).locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(2200);
ok('téléphone : Google Drive relié, base envoyée ; le fichier du dossier porte un fil', !!S.gBase() && dossier().db.contenants.length === 1 && /^f/.test(dossier().sync.fil || '') && (await page.locator('[data-cloud-attente]').count()) === 0, dossier().sync);

// ---- 2. douze jours plus tard : l'ordinateur a remplacé le contenu du dossier (sauvegarde importée le 01/07, nouvelles données)
await page.context().clock.setFixedTime(new Date('2027-07-02T09:00:00'));
remplacerDossier(nouvelle); const v0 = S.gBase().version; const pts0 = await pts(page);
await page.click('#tab-cuverie'); await focus(page, 2600);
const ban = page.locator('[data-cloud-attente]');
ok('dossier remplacé depuis un autre appareil : bandeau visible sur la Cuverie, sans ouvrir de menu', (await ban.count()) === 1 && await ban.isVisible() && (await ban.getAttribute('data-cloud-attente')) === 'remplace');
const tB = (await ban.count()) ? await txt(ban) : '';
ok('… le bandeau dit ce qui s’est passé (sauvegarde importée le 01/07/2027, rien n’a été réuni, rien n’est envoyé ni reçu, point de restauration) et propose les deux choix', /Le contenu du dossier a été remplacé depuis un autre appareil/.test(tB) && /La base du dossier « Œnotrack – Domaine fictif » a été remplacée par une sauvegarde importée le 01\/07\/2027\./.test(tB) && /rien n’a été réuni/.test(tB) && /rien n’est envoyé ni reçu/.test(tB) && /point de restauration/.test(tB)
  && (await ban.locator('[data-cloud-attente-reprendre]').count()) === 1 && (await ban.locator('[data-cloud-attente-reunir]').count()) === 1, tB);
d = await db(page);
ok('… rien n’est réuni : la base du téléphone est inchangée (une cuve, aucun conflit au journal), le dossier n’a rien reçu', d.contenants.length === 1 && d.contenants[0].nom === 'Cuve fictive après remise à zéro' && !((d.meta.syncConflits || []).length) && S.gBase().version === v0 && dossier().sync.id === 'sORDI1', [d.contenants.length, (d.meta.syncConflits || []).length, S.gBase().version, v0]);
{ const lg = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]); ok('… téléphone : page pas plus large que l’écran avec le bandeau', lg[0] <= lg[1] + 1, lg); }
await page.screenshot({ path: SC + '/shots/t178-bandeau.png' });
await page.click('#tab-ops'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
ok('… bandeau aussi dans un autre écran (Opérations)', (await page.locator('[data-cloud-attente="remplace"]').count()) === 1);
await sauvegarde(page);
ok('… Sauvegarde & Drive : la carte du dossier dit la même chose', (await page.locator('main [data-cloud-pause="remplace"]').count()) === 1 && /remplacée par une sauvegarde importée le 01\/07\/2027/.test(await txt(page.locator('main [data-cloud-pause]'))));
// rechargement : l'attente est gardée, toujours rien de réuni ni d'envoyé
await page.reload(); await page.waitForTimeout(2500); await focus(page, 1500); d = await db(page);
ok('après rechargement : bandeau toujours là, base inchangée, dossier inchangé', (await page.locator('[data-cloud-attente="remplace"]').count()) === 1 && d.contenants.length === 1 && S.gBase().version === v0);
// anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2600);
{ const tE = await txt(page.locator('[data-cloud-attente]'));
  ok('anglais : bandeau traduit en entier (titre, phrase avec le nom du dossier et la date, boutons), aucun mot français', /The folder’s content has been replaced from another device/.test(tE) && /The database in the folder “Œnotrack – Domaine fictif” was replaced by a backup imported on 01\/07\/2027\./.test(tE) && /nothing is sent or received/.test(tE) && /Take the data from the folder/.test(tE) && /Merge with this device anyway/.test(tE) && !/dossier|appareil|réuni|sauvegarde|garde /i.test(tE), tE); }
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'fr')); await page.reload(); await page.waitForTimeout(2600);

// ---- 3. « Reprendre les données du dossier »
await page.locator('[data-cloud-attente-reprendre]').click(); await page.waitForTimeout(3200); d = await db(page);
ok('« Reprendre les données du dossier » : la base du dossier remplace celle du téléphone (cuve « Cuve F103-2 », opérations de la base fictive), aucun conflit au journal, bandeau retiré', d.contenants.some((c) => c.nom === 'Cuve F103-2') && !d.contenants.some((c) => c.nom === 'Cuve fictive après remise à zéro') && d.ops.length === nouvelle.ops.length && !((d.meta.syncConflits || []).length) && (await page.locator('[data-cloud-attente]').count()) === 0,
  [d.contenants.length, d.ops.length, nouvelle.ops.length, (d.meta.syncConflits || []).length, await toast(page)]);
ok('… un point de restauration du téléphone a été gardé avant', (await pts(page)) === pts0 + 1, [pts0, await pts(page)]);
ok('… le dossier n’a reçu aucune ancienne donnée', !dossier().db.contenants.some((c) => c.nom === 'Cuve fictive après remise à zéro'));
await sauvegarde(page);
ok('… Sauvegarde & Drive : synchronisation reprise (plus de pause)', (await page.locator('main [data-cloud-pause]').count()) === 0 && /Dernière synchronisation le/.test(await txt(page.locator('[data-cloud-derniere]'))));

// ---- 4. le dossier est de nouveau remplacé (base remise à zéro ailleurs, une cuve neuve) : « Réunir quand même avec cet appareil »
{ const vide = JSON.parse(JSON.stringify(ancienne)); vide.contenants = [{ ...vide.contenants[0], id: 'cNEUVE', nom: 'Cuve neuve fictive' }]; vide.lots = []; vide.ops = []; vide.meta = { ...vide.meta, souche: { id: 'scFICTIVE2', le: '2027-07-03T08:00:00.000Z', motif: 'vide' } };
  await page.context().clock.setFixedTime(new Date('2027-07-04T09:00:00')); remplacerDossier(vide); await page.click('#tab-cuverie'); await focus(page, 2600);
  const b2 = page.locator('[data-cloud-attente="remplace"]'); const t2 = (await b2.count()) ? await txt(b2) : '';
  ok('dossier remis à zéro ailleurs puis rempli de nouveau : même question, avec la date de la remise à zéro', /a été remise à zéro le 03\/07\/2027 puis remplie de nouveau/.test(t2), t2);
  await b2.locator('[data-cloud-attente-reunir]').click(); await page.waitForTimeout(3500); d = await db(page);
  ok('« Réunir quand même avec cet appareil » : les données du téléphone et celles du dossier sont réunies (choix exprès), bandeau retiré', d.contenants.some((c) => c.nom === 'Cuve F103-2') && d.contenants.some((c) => c.nom === 'Cuve neuve fictive') && (await page.locator('[data-cloud-attente]').count()) === 0, d.contenants.map((c) => c.nom).slice(0, 6)); }

// ---- 5. base de l'appareil perdue : le jeu d'exemple revient sur un appareil déjà synchronisé
await page.waitForTimeout(3500); const v1 = S.gBase().version; const nbDossier = dossier().db.contenants.length;
await page.evaluate(async () => { localStorage.removeItem('oenotrack-db-v2'); await coffreBaseEffacerIdb(); }); /* 0.203 : les deux copies perdues (la copie du disque suffit sinon à la retrouver) */ await page.reload(); await page.waitForTimeout(2800); await focus(page, 2000); d = await db(page);
const b3 = page.locator('[data-cloud-attente]'); const t3 = (await b3.count()) ? await txt(b3) : '';
ok('base de l’appareil perdue (jeu d’exemple) sur un appareil déjà synchronisé : rien n’est envoyé dans le dossier, rien n’est réuni', d.meta.exemple === true && S.gBase().version === v1 && dossier().db.contenants.length === nbDossier && !dossier().db.meta.exemple, [d.meta.exemple, S.gBase().version, v1]);
ok('… bandeau « Cet appareil contient le jeu d’exemple » : un seul choix (reprendre), jamais « Réunir »', (await b3.getAttribute('data-cloud-attente').catch(() => '')) === 'exemple' && /Cet appareil contient le jeu d’exemple/.test(t3) && /Le dossier « Œnotrack – Domaine fictif » contient vos données : rien n’a été réuni\./.test(t3) && (await b3.locator('[data-cloud-attente-reprendre]').count()) === 1 && (await b3.locator('[data-cloud-attente-reunir]').count()) === 0, t3);
await page.screenshot({ path: SC + '/shots/t178-exemple.png' });
await b3.locator('[data-cloud-attente-reprendre]').click(); await page.waitForTimeout(3200); d = await db(page);
ok('… « Reprendre les données du dossier » : les données du dossier reviennent, le jeu d’exemple disparaît, le dossier n’a rien reçu du jeu d’exemple', !d.meta.exemple && d.contenants.length === nbDossier && d.contenants.some((c) => c.nom === 'Cuve neuve fictive') && dossier().db.contenants.length === nbDossier && (await page.locator('[data-cloud-attente]').count()) === 0, [d.meta.exemple, d.contenants.length, nbDossier]);

ok('aucune erreur dans la console', !vraies().length, vraies().slice(0, 3));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt178 : tout passe');
process.exitCode = ko ? 1 : 0;
