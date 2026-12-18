// 0.126.0-alpha.2 : synchronisation — le jeu d'exemple ne se réunit jamais et ne va jamais dans un dossier (constat de l'exploitation :
// « la base d'essai en fusion » après avoir relié un dossier). A. appareil aux vraies données relié à un dossier qui porte le jeu d'exemple :
// « Réunir » ne réunit rien, bandeau, anglais, sortie par « Remplacer le contenu du dossier… ». B. appareil au jeu d'exemple : dossier vide
// jamais utilisé, dossier aux vraies données repris, fichier de synchronisation jamais créé. Google Drive simulé ; données fictives.
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const sansComptes = (b) => { b.utilisateurs = []; b.profils = []; b.settings.securite = { actif: false }; b.audit = []; delete b.meta.syncQuarantaine; return b; };
// base de l'appareil : la base de test 0.126.0-alpha.1 (vraies données fictives, pas le jeu d'exemple)
const ici = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.126.0-alpha.1-fini.json', import.meta.url), 'utf8'))); delete ici.meta.exemple; delete ici.settings.chiffrement;
// contenu du dossier : le jeu d'exemple retouché (base de test 0.126.0-alpha.2), écrit par une tablette d'essai
const exemple = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.126.0-alpha.2-exemple.json', import.meta.url), 'utf8')));
const config = `localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); window.print = () => {};`;
const S = services(); const G = S.google;
G.n += 1; G.fichiers.gX1 = { id: 'gX1', name: 'Dossier d’essai fictif', folder: true, parents: ['root'], version: 1, trashed: false, app: true };
const ancien = JSON.stringify({ format: 'oenotrack-sauvegarde', formatVersion: 1, app: 'oenotrack', appVersion: '0.126.0-alpha.1', exporteLe: '2027-09-19T10:00:00Z', sync: { id: 'sESSAI1', ancetres: [], fil: 'fESSAI', appareilNom: 'Tablette d’essai', ecritLe: '2027-09-19T10:00:00Z', documentsSepares: true }, documentsSepares: true, db: exemple, fichiers: [] });
G.fichiers.gX2 = { id: 'gX2', name: 'oenotrack-base.json', parents: ['gX1'], version: 1, trashed: false, app: true, contenu: Buffer.from(ancien) };
const dans = (dossierId) => Object.values(G.fichiers).filter((f) => !f.trashed && (f.parents || []).includes(dossierId));
const sous = (nom) => Object.values(G.fichiers).find((f) => f.folder && f.name === nom);
const outils = (page, errors) => ({
  vraies: () => errors.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412|503)/.test(x)),
  db: () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))),
  top: () => page.locator('.overlay').last(), txt: async (l) => (await l.innerText()).replace(/\s+/g, ' '),
  toasts: async () => (await page.locator('.toast').allInnerTexts()).join(' | '),
  focus: async (ms = 2600) => { await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(ms); },
  sauvegarde: async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(600); },
});

// ================= A. appareil aux vraies données, dossier qui porte le jeu d'exemple =================
{ const init = { content: `${config} if (!localStorage.getItem('t202-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(ici))}); localStorage.setItem('t202-pose', '1'); }` };
  const { browser, page, errors } = await open({ https: true, routes: S.routes, init, date: '2027-09-20T09:00:00', viewport: { width: 1360, height: 900 } });
  const { vraies, db, top, txt, toasts, focus, sauvegarde } = outils(page, errors);
  const d = await db();
  ok('A. appareil : base de test posée (vraies données fictives, pas le jeu d’exemple)', !d.meta.exemple && d.contenants.length > 1 && d.ops.length > 5, [d.meta.exemple, d.contenants.length]);
  await sauvegarde();
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  // 0.133.0-alpha.1 : le choix du dossier lit son contenu et signale le jeu d'exemple d'emblée (t209) ; ici la lecture échoue au moment
  // du choix (dossier illisible un instant) : c'est la synchronisation qui le découvre, comme avant
  G.lecturesRefusees = 1;
  await top().locator('.cloud-item', { hasText: 'Dossier d’essai fictif' }).click(); await page.waitForTimeout(900);
  ok('A. choix du dossier qui contient déjà des données : rappel du point de restauration, « un dossier qui contient le jeu d’exemple n’est jamais réuni »', (await top().locator('[data-dossier-point-retour]').count()) === 1 && /point de restauration de cet appareil/.test(await txt(top())) && /jeu d’exemple n’est jamais réuni/.test(await txt(top())), await txt(top()));
  await top().locator('.sheet-f button', { hasText: 'Réunir avec cet appareil' }).click(); await page.waitForTimeout(3200);
  let d2 = await db(); const t1 = await toasts(); const ban = page.locator('[data-cloud-attente]');
  ok('A. « Réunir avec cet appareil » sur un dossier au jeu d’exemple : rien n’est réuni — mêmes contenants, mêmes opérations, aucun conflit au journal, pas de jeu d’exemple ; le fichier du dossier n’a pas changé',
    d2.contenants.length === d.contenants.length && d2.ops.length === d.ops.length && JSON.stringify(d2.contenants.map((c) => c.nom)) === JSON.stringify(d.contenants.map((c) => c.nom)) && !((d2.meta.syncConflits || []).length) && !d2.meta.exemple && G.fichiers.gX2.contenu.toString('utf8') === ancien, [d2.contenants.length, d.contenants.length, (d2.meta.syncConflits || []).length]);
  ok('A. … message : le dossier contient le jeu d’exemple, rien n’a été reçu ni envoyé (jamais « relié »)', /Le dossier « Dossier d’essai fictif » contient le jeu d’exemple/.test(t1) && /rien n’a été reçu ni envoyé/.test(t1) && !/relié/.test(t1), t1);
  ok('A. … bandeau « Le dossier contient le jeu d’exemple » : remplacer le contenu du dossier ou changer de dossier ; ni « Reprendre » ni « Réunir »', (await ban.count()) === 1 && (await ban.getAttribute('data-cloud-attente')) === 'exempleDossier' && /Le dossier contient le jeu d’exemple/.test(await txt(ban))
    && (await ban.locator('[data-cloud-attente-remplacer]').count()) === 1 && (await ban.locator('[data-cloud-attente-changer]').count()) === 1 && !(await ban.locator('[data-cloud-attente-reprendre]').count()) && !(await ban.locator('[data-cloud-attente-reunir]').count()) && /historique/.test(await txt(ban)), (await ban.count()) ? await txt(ban) : '');
  const carte = page.locator('[data-cloud-pause]');
  ok('A. Sauvegarde & Drive : synchronisation en attente « exempleDossier » ; seuls « Remplacer le contenu du dossier… », « Changer de dossier » et « Se déconnecter » sont proposés', (await carte.getAttribute('data-cloud-pause')) === 'exempleDossier' && (await page.locator('[data-cloud] button', { hasText: 'Reprendre les données du dossier' }).count()) === 0
    && (await page.locator('[data-cloud] button', { hasText: 'Réunir avec cet appareil' }).count()) === 0 && (await page.locator('[data-cloud-remplacer]').count()) === 1, await txt(page.locator('[data-cloud]')));
  await page.screenshot({ path: SC + '/shots/t202-dossier-exemple.png' });
  // nouvel essai de synchronisation (retour sur la page) : toujours rien
  await page.click('#tab-cuverie'); await focus(); d2 = await db();
  ok('A. … au retour sur la page : toujours en attente, toujours rien de réuni, bandeau sur tous les écrans', (await ban.count()) === 1 && d2.contenants.length === d.contenants.length && G.fichiers.gX2.contenu.toString('utf8') === ancien);
  // anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2600);
  const en = await txt(page.locator('[data-cloud-attente]'));
  ok('A. anglais : bandeau traduit (nom du dossier gardé), aucun mot français', /The folder holds the sample data/.test(en) && /“Dossier d’essai fictif” folder holds Œnotrack’s sample data/.test(en) && /Replace the folder’s contents…/.test(en) && /Change folder/.test(en) && !/\b(dossier contient|rien n’a|données de cet|Remplacer|Changer)\b/.test(en), en);
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'fr')); await page.reload(); await page.waitForTimeout(2600);
  // sortie : remplacer le contenu du dossier depuis le bandeau
  await page.locator('[data-cloud-attente-remplacer]').click(); await page.waitForTimeout(400);
  const okB = page.locator('[data-remplacer-ok]'); const gris = await okB.isDisabled();
  await page.locator('[data-remplacer-nom]').fill('dossier d’essai fictif'); await page.waitForTimeout(150); await okB.click(); await page.waitForTimeout(3400);
  const jb = JSON.parse(G.fichiers.gX2.contenu.toString('utf8')); const hist = sous('historique'); const copies = hist ? dans(hist.id).filter((f) => /avant-remplacement/.test(f.name)) : [];
  ok('A. « Remplacer le contenu du dossier… » depuis le bandeau (nom du dossier tapé) : le dossier porte les vraies données, le jeu d’exemple est gardé dans historique/, le bandeau disparaît', gris && !jb.db.meta.exemple && jb.db.contenants.length === d.contenants.length && jb.db.ops.length === d.ops.length && copies.length === 1 && copies[0].contenu.toString('utf8') === ancien && (await page.locator('[data-cloud-attente]').count()) === 0, [gris, jb.db.contenants.length, copies.map((x) => x.name)]);
  ok('A. aucune erreur de page', !vraies().length, vraies());
  await browser.close(); }

// ================= B. appareil au jeu d'exemple =================
{ G.n += 1; G.fichiers.gV1 = { id: 'gV1', name: 'Dossier vide fictif', folder: true, parents: ['root'], version: 1, trashed: false, app: true };
  const { browser, page, errors } = await open({ https: true, routes: S.routes, init: { content: config }, date: '2027-09-21T09:00:00', viewport: { width: 1360, height: 900 } });
  const { vraies, db, top, txt, toasts, sauvegarde } = outils(page, errors);
  const d = await db();
  ok('B. appareil neuf : jeu d’exemple', d.meta.exemple === true && d.contenants.length > 5);
  await sauvegarde();
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('.cloud-item', { hasText: 'Dossier vide fictif' }).click(); await page.waitForTimeout(900);
  ok('B. dossier vide : « Cet appareil contient le jeu d’exemple », jamais enregistré dans un dossier ; pas de bouton « Utiliser », « Réinitialiser à vide… » à la place', (await top().locator('[data-dossier-exemple]').count()) === 1 && /n’est jamais enregistré dans un dossier/.test(await txt(top())) && (await top().locator('.sheet-f button', { hasText: /Utiliser/ }).count()) === 0
    && (await top().locator('[data-dossier-exemple-vider]').count()) === 1 && !/sera copié/.test(await txt(top())), await txt(top()));
  await page.screenshot({ path: SC + '/shots/t202-dossier-vide.png' });
  ok('B. … rien n’est écrit dans le dossier vide', dans('gV1').length === 0);
  // dossier aux vraies données (celui de la partie A) : repris tel quel
  await top().locator('nav[aria-label="Chemin"] button').first().click(); await page.waitForTimeout(700);
  await top().locator('.cloud-item', { hasText: 'Dossier d’essai fictif' }).click(); await page.waitForTimeout(900);
  ok('B. dossier aux vraies données : « il reprend les données du dossier », un seul bouton', /reprend les données du dossier/.test(await txt(top())) && (await top().locator('.sheet-f button', { hasText: /Utiliser « Dossier d’essai fictif »/ }).count()) === 1);
  await top().locator('.sheet-f button', { hasText: /Utiliser « Dossier d’essai fictif »/ }).click(); await page.waitForTimeout(3400);
  const d2 = await db();
  ok('B. … l’appareil reprend les vraies données du dossier : plus de jeu d’exemple, mêmes contenants et opérations que le dossier, aucune attente', !d2.meta.exemple && d2.contenants.length === ici.contenants.length && d2.ops.length === ici.ops.length && (await page.locator('[data-cloud-attente]').count()) === 0, [d2.meta.exemple, d2.contenants.length, ici.contenants.length]);
  ok('B. aucune erreur de page', !vraies().length, vraies());
  await browser.close(); }

// ================= C. appareil au jeu d'exemple : fichier de synchronisation jamais créé =================
{ const { browser, page, errors } = await open({ init: () => { window.__saved = []; }, viewport: { width: 1360, height: 900 } });
  const { vraies, toasts, sauvegarde } = outils(page, errors);
  await sauvegarde();
  const det = page.locator('[data-sync-fichier]'); if (!(await det.evaluate((e) => e.open))) { await page.locator('[data-sync-fichier] > summary').click(); await page.waitForTimeout(200); }
  await page.click('main button:has-text("Créer le fichier de synchronisation")'); await page.waitForTimeout(900);
  const t = await toasts(); const nb = await page.evaluate(() => (window.__saved || []).length);
  ok('C. synchronisation par fichier : le jeu d’exemple n’est jamais enregistré dans le fichier (message, aucun fichier créé)', /jeu d’exemple : il n’est jamais enregistré dans le fichier de synchronisation/.test(t) && nb === 0, [t, nb]);
  ok('C. aucune erreur de page', !vraies().length, vraies());
  await browser.close(); }

console.log(ko ? `\n✗ ${ko} ÉCHEC(S)` : '\nt202 : tout passe'); process.exit(ko ? 1 : 0);
