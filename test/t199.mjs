// 0.124.0-alpha.1 : synchronisation — « Remplacer le contenu du dossier par les données de cet appareil » (choix validé : administrateurs
// seulement, confirmation en tapant le nom du dossier, copie de l'ancien contenu dans historique/), dossier remplacé depuis un autre
// appareil puis remplacé de nouveau depuis la carte de Sauvegarde & Drive (anglais), documents du dossier rechiffrés après un changement
// du mot de passe de l'équipe (avancement, fichiers réécrits à la même place, nouvelle clé). Google Drive simulé ; données fictives.
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const sansComptes = (b) => { b.utilisateurs = []; b.profils = []; b.settings.securite = { actif: false }; b.audit = []; delete b.meta.exemple; delete b.meta.syncQuarantaine; return b; };
// base de l'appareil : la base de test 0.124.0-alpha.1 (sept documents cités), sans comptes ni rechiffrement en cours
const ici = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.124.0-alpha.1-dossier.json', import.meta.url), 'utf8'))); delete ici.settings.docsRechiffrement; delete ici.settings.chiffrement;
// base d'un autre appareil, déjà dans le dossier partagé : une cuve fictive
const autre = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.82.0-alpha.1-vide.json', import.meta.url), 'utf8')));
const init = { content: `localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); window.print = () => {};
  if (!localStorage.getItem('t199-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(ici))}); localStorage.setItem('t199-pose', '1'); }` };
const S = services(); const G = S.google;
const { browser, page, errors } = await open({ https: true, routes: S.routes, init, date: '2027-06-20T09:00:00', viewport: { width: 1360, height: 900 } });
const vraies = () => errors.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const top = () => page.locator('.overlay').last(); const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const toasts = async () => (await page.locator('.toast').allInnerTexts()).join(' | ');
const focus = async (ms = 2600) => { await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(ms); };
const sauvegarde = async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(600); };
const dans = (dossierId) => Object.values(G.fichiers).filter((f) => !f.trashed && (f.parents || []).includes(dossierId));
const sous = (nom) => Object.values(G.fichiers).find((f) => f.folder && f.name === nom);
// dossier partagé déjà rempli par un autre appareil
G.n += 1; G.fichiers.gX1 = { id: 'gX1', name: 'Dossier partagé fictif', folder: true, parents: ['root'], version: 1, trashed: false, app: true };
const ancien = JSON.stringify({ format: 'oenotrack-sauvegarde', formatVersion: 1, app: 'oenotrack', appVersion: '0.123.0-alpha.1', exporteLe: '2027-06-19T10:00:00Z', sync: { id: 'sAUTRE1', ancetres: [], fil: 'fAUTRE', appareilNom: 'Tablette du chai', ecritLe: '2027-06-19T10:00:00Z', documentsSepares: true }, documentsSepares: true, db: autre, fichiers: [] });
G.fichiers.gX2 = { id: 'gX2', name: 'oenotrack-base.json', parents: ['gX1'], version: 1, trashed: false, app: true, contenu: Buffer.from(ancien) };

let d = await db();
ok('appareil : base de test posée (sept documents cités, pas le jeu d’exemple)', d.docs.length === 7 && !d.meta.exemple && d.contenants.length > 1, [d.docs.length, d.meta.exemple]);
// copies locales des sept documents (contenu fictif)
await page.evaluate(async (ids) => { for (const id of ids) await docPut(id, new Blob([`Document fictif ${id}`], { type: 'application/pdf' })); }, d.docs.map((x) => x.id));
// ---- 1. relier le dossier partagé : troisième choix « Remplacer le contenu du dossier… »
await sauvegarde();
await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
await top().locator('.cloud-item', { hasText: 'Dossier partagé fictif' }).click(); await page.waitForTimeout(900);
const bR = top().locator('[data-dossier-remplacer]');
ok('choix du dossier qui contient déjà des données : trois choix (réunir, utiliser seulement le dossier, remplacer le contenu du dossier), explication', (await bR.count()) === 1 && (await top().locator('.sheet-f button', { hasText: 'Réunir avec cet appareil' }).count()) === 1 && /réservé aux administrateurs/.test(await txt(top())), await txt(top()));
await bR.click(); await page.waitForTimeout(400);
const fr = page.locator('[data-remplacer-dossier]'); const okB = page.locator('[data-remplacer-ok]');
ok('confirmation : ce qui disparaît du dossier, la copie gardée sous « historique », les autres appareils ; bouton grisé tant que le nom n’est pas tapé', (await fr.count()) === 1 && /disparaît du dossier/.test(await txt(fr)) && /historique/.test(await txt(fr)) && await okB.isDisabled(), await txt(fr));
await page.locator('[data-remplacer-nom]').fill('Dossier partagé'); await page.waitForTimeout(150); const gris = await okB.isDisabled();
await page.locator('[data-remplacer-nom]').fill('  dossier PARTAGÉ fictif '); await page.waitForTimeout(150);
ok('… nom incomplet : toujours grisé ; nom tapé (casse et espaces ignorés) : bouton actif', gris && !(await okB.isDisabled()));
await page.screenshot({ path: SC + '/shots/t199-confirmation.png' });
await okB.click(); await page.waitForTimeout(3200);
let jb = JSON.parse(G.fichiers.gX2.contenu.toString('utf8')); const hist = sous('historique'); const copiesDe = () => (hist ? dans(hist.id).filter((f) => /avant-remplacement/.test(f.name)) : []); const copies = copiesDe();
ok('remplacement : la base du dossier est celle de cet appareil (cuves, documents cités), nouvelle souche « dossier », nouveau fil, sans l’histoire de la tablette', jb.db.contenants.length === d.contenants.length && jb.db.docs.length === 7 && jb.db.meta.souche.motif === 'dossier' && jb.sync.fil !== 'fAUTRE' && !(jb.sync.ancetres || []).includes('sAUTRE1'), [jb.db.contenants.length, jb.db.meta.souche, jb.sync]);
ok('… l’ancien contenu (base de la tablette) est gardé dans historique/, à l’identique', copies.length === 1 && /^oenotrack-base-avant-remplacement-2027-06-20-\d{6}\.json$/.test(copies[0].name) && copies[0].contenu.toString('utf8') === ancien, copies.map((x) => x.name));
const t1 = await toasts();
ok('… message : contenu remplacé, emplacement de la copie ; documents envoyés dans le dossier', /remplacé par les données de cet appareil\. L’ancien contenu est gardé dans le dossier : historique\/oenotrack-base-avant-remplacement/.test(t1) && dans(sous('documents').id).length === 7, [t1, dans(sous('documents').id).length]);
// ---- 2. la tablette remplace à son tour le contenu du dossier ; anglais ; remplacement depuis la carte de Sauvegarde & Drive
{ const j = JSON.parse(G.fichiers.gX2.contenu.toString('utf8')); const b = JSON.parse(JSON.stringify(autre)); b.meta.souche = { id: 'scTAB', le: '2027-06-21T08:00:00.000Z', motif: 'dossier' };
  j.db = b; j.sync = { id: 'sTAB2', ancetres: [], fil: 'fTAB2', appareilNom: 'Tablette du chai', ecritLe: '2027-06-21T08:00:00.000Z', documentsSepares: true }; G.fichiers.gX2.contenu = Buffer.from(JSON.stringify(j)); G.fichiers.gX2.version += 1; }
await page.context().clock.setFixedTime(new Date('2027-06-22T09:00:00'));
await page.click('#tab-cuverie'); await focus();
const ban = page.locator('[data-cloud-attente]');
ok('la tablette remplace à son tour le contenu : bandeau « remplacé par les données de l’appareil « Tablette du chai » le 21/06/2027 », rien de réuni', (await ban.count()) === 1 && /remplacé par les données de l’appareil « Tablette du chai » le 21\/06\/2027/.test(await txt(ban)) && (await db()).contenants.length === d.contenants.length, (await ban.count()) ? await txt(ban) : '');
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2600);
await sauvegarde();
const bC = page.locator('[data-cloud-remplacer]');
ok('anglais : bandeau traduit, bouton « Replace the folder’s contents… » dans la carte', /replaced by the data of the device “Tablette du chai” on 21\/06\/2027/.test(await txt(page.locator('[data-cloud-attente]'))) && (await bC.count()) === 1 && /Replace the folder’s contents…/.test(await bC.innerText()), [await txt(page.locator('[data-cloud-attente]'))]);
await bC.click(); await page.waitForTimeout(400);
ok('… confirmation traduite', /Replace the folder’s contents\?/.test(await txt(top())) && /To confirm, type the folder name: Dossier partagé fictif/.test(await txt(top())), await txt(top()));
await page.locator('[data-remplacer-annuler]').click(); await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'fr')); await page.reload(); await page.waitForTimeout(2600);
await sauvegarde(); await page.locator('[data-cloud-remplacer]').click(); await page.waitForTimeout(300); await page.locator('[data-remplacer-nom]').fill('Dossier partagé fictif'); await page.locator('[data-remplacer-ok]').click(); await page.waitForTimeout(3200);
jb = JSON.parse(G.fichiers.gX2.contenu.toString('utf8'));
ok('… remplacé depuis la carte : la base de l’appareil revient dans le dossier, deuxième copie gardée (celle de la tablette), plus d’attente', jb.db.contenants.length === d.contenants.length && copiesDe().length === 2 && (await page.locator('[data-cloud-attente]').count()) === 0 && jb.sync.fil !== 'fTAB2', [copiesDe().map((x) => x.name), jb.sync.fil]);
// ---- 3. chiffrement de l'équipe, puis changement du mot de passe : documents du dossier rechiffrés
const ch = page.locator('[data-chiffrement]');
await ch.locator('button', { hasText: 'Activer le chiffrement…' }).click(); await page.waitForTimeout(300);
await top().locator('input[type=password]').nth(0).fill('mot de passe fictif un'); await top().locator('input[type=password]').nth(1).fill('mot de passe fictif un'); await top().locator('button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(3500); await focus(3500);
const docsD = () => dans(sous('documents').id).filter((f) => /\.chiffre$/.test(f.name));
const cleDe = (f) => { const u = f.contenu; const n = (u[6] << 8) | u[7]; return JSON.parse(u.slice(8, 8 + n).toString('utf8')).cleId; };
d = await db(); const k1 = d.settings.chiffrement.cleId;
ok('chiffrement activé : les sept documents envoyés chiffrés avec la clé de l’équipe', docsD().length === 7 && docsD().every((f) => cleDe(f) === k1), [docsD().length, k1]);
const versions = Object.fromEntries(docsD().map((f) => [f.name, f.version]));
await ch.locator('button', { hasText: 'Changer le mot de passe…' }).click(); await page.waitForTimeout(300);
ok('changement du mot de passe : la fenêtre annonce le rechiffrement des documents du dossier', /seront rechiffrés aussitôt/.test(await txt(top())), await txt(top()));
await top().locator('input[type=password]').nth(0).fill('mot de passe fictif deux'); await top().locator('input[type=password]').nth(1).fill('mot de passe fictif deux'); await top().locator('button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(4500);
d = await db(); const k2 = d.settings.chiffrement.cleId; const et = page.locator('[data-docs-rechiffrement]');
ok('… les sept documents du dossier sont réécrits à la même place avec la nouvelle clé (aucun en double)', k2 !== k1 && docsD().length === 7 && docsD().every((f) => cleDe(f) === k2 && f.version === versions[f.name] + 1), docsD().map((f) => [f.name, f.version, cleDe(f) === k2]));
ok('… avancement : « 7 sur 7 » sous la carte du chiffrement, noté dans la base ; message', (await et.getAttribute('data-docs-rechiffrement')) === 'fini' && /7 sur 7/.test(await txt(et)) && Object.keys(d.settings.docsRechiffrement.faits).length === 7 && /7 documents du dossier rechiffrés avec le nouveau mot de passe/.test(await toasts()), [await et.getAttribute('data-docs-rechiffrement'), await toasts()]);
await page.screenshot({ path: SC + '/shots/t199-rechiffrement.png' });
ok('aucune erreur dans la page', !vraies().length, vraies());
await browser.close();
console.log(ko ? `${ko} échec(s)` : 'OK');
process.exit(ko ? 1 : 0);
