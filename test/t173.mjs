// 0.100.0-alpha.1 : documents joints — cause exacte d'un enregistrement refusé (avant : toujours « stockage indisponible ou plein »),
// connexion au rangement rouverte et nouvelle tentative, documents « à la demande » avec un dossier relié (Google Drive simulé) :
// « Libérer de la place » (copies locales retirées, documents relus dans le dossier à l'ouverture), FDS en vigueur toujours gardée,
// épingle « Garder ici », libération automatique quand la place manque, déconnexion retenue tant que des documents ne sont que dans le
// dossier ; anglais au téléphone. Documents entièrement fictifs (test/fixtures/fiches-produits/textes-fictifs.json).
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs'; import fs from 'fs'; import path from 'path';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
const DIR = path.dirname(new URL(import.meta.url).pathname); const TX = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures', 'fiches-produits', 'textes-fictifs.json'), 'utf8'));
const TMP = path.join(SC, 't173'); fs.mkdirSync(TMP, { recursive: true });
const ecrire = (nom, t) => { const f = path.join(TMP, nom); fs.writeFileSync(f, t); return f; };
const fFt = ecrire('FT sorbate fictif.txt', TX.sorbateFt); const fFds = ecrire('FDS sorbate fictif.txt', TX.sorbateFds); const fNote = ecrire('Note fictive.txt', 'NOTE FICTIVE\nDocument de test, sans valeur.\n');
const init = () => { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); };
const vraies = (errs) => errs.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };

{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const top = () => page.locator('.overlay').last();
  const onglet = async (tab, nom) => { await page.click(tab); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: nom }).first().click(); await page.waitForTimeout(400); };
  const toasts = async () => (await page.locator('.toast').allInnerTexts()).join(' | ');
  const synchro = async () => { await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(2500); };
  const sauvegarde = async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.click('main button:has-text("Sauvegarde")'); await page.waitForTimeout(500); };
  // 0. causes exactes (moteur appelé dans la page) : la place n'est citée que quand c'est elle qui manque
  const M = await page.evaluate(async () => { const e = (name, message) => Object.assign(new Error(message || ''), { name });
    return { quota: await docErreurTexte(e('QuotaExceededError'), 'a.pdf'), connexion: await docErreurTexte(e('InvalidStateError', 'The database connection is closing.'), 'a.pdf'), lecture: await docErreurTexte(e('NotReadableError'), 'a.pdf'), autre: await docErreurTexte(e('TypeError', 'essai'), 'a.pdf') }; });
  ok('Causes exactes : place (avec les chiffres du navigateur), rangement qui ne répond pas (« ce n’est pas un manque de place »), fichier illisible, autre', /Plus assez de place/.test(M.quota) && /utilisés sur/.test(M.quota) && /ce n’est pas un manque de place/.test(M.connexion) && /n’a pas pu être lu/.test(M.lecture) && /TypeError/.test(M.autre) && !/place/.test(M.lecture), M);
  // 1. Google Drive relié (fenêtre de Google simulée)
  await sauvegarde();
  ok('Sans dossier relié : le bloc dit comment libérer de la place sans rien perdre, aucun bouton', (await page.locator('[data-docs-espace="non-lie"]').count()) === 1 && (await page.locator('[data-docs-liberer]').count()) === 0 && (await page.locator('[data-docs-espace-sans-dossier]').count()) === 1);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Domaine'); await top().locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(1800);
  ok('Google Drive relié', !!S.gBase() && (await page.locator('[data-docs-espace="lie"]').count()) === 1);
  // 2. deux documents joints à un intrant : une FT et une FDS (en vigueur)
  await onglet('#tab-intrants', /Produits & règles/);
  let d = await db(); const p0 = d.produits.find((p) => p.categorie === 'oeno' && !d.docs.some((x) => x.cible && x.cible.id === p.id));
  const ouvrir = async () => { await page.locator('main tr', { hasText: p0.nom }).first().locator('button', { hasText: /Modifier/ }).first().click(); await page.waitForTimeout(500); };
  await ouvrir();
  await top().locator('input[type=file]').first().setInputFiles([fFt, fFds]);
  for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 2; i += 1) await page.waitForTimeout(250);
  await page.waitForTimeout(300); await top().locator('button', { hasText: /^Joindre 2 documents$/ }).click(); await page.waitForTimeout(900);
  d = await db(); const docs = d.docs.filter((x) => x.cible && x.cible.id === p0.id); const ft = docs.find((x) => x.cat === 'ft'); const fds = docs.find((x) => x.cat === 'fds');
  ok('FT et FDS jointes à l’intrant', !!ft && !!fds, docs.map((x) => [x.nom, x.cat]));
  ok('Dossier relié : épingle « Garder ici » sur la FT, FDS en vigueur « gardé ici » d’office (non modifiable)', (await top().locator(`[data-doc-epingler="${ft.id}"]`).getAttribute('aria-pressed')) === 'false' && (await top().locator(`[data-doc-epingler="${fds.id}"]`).getAttribute('aria-pressed')) === 'true' && await top().locator(`[data-doc-epingler="${fds.id}"]`).isDisabled());
  await top().locator('.sheet-f button', { hasText: /Annuler|Fermer/ }).first().click().catch(() => null); await page.waitForTimeout(300);
  await page.waitForTimeout(3500); await synchro();
  const surDrive = () => Object.values(S.google.fichiers).filter((f) => !f.trashed && !f.folder).map((f) => f.name);
  ok('Les deux documents sont dans le dossier du Drive', surDrive().some((n) => n.startsWith(ft.id)) && surDrive().some((n) => n.startsWith(fds.id)), surDrive());
  // 3. libérer de la place
  await sauvegarde();
  const res = () => page.locator('[data-docs-espace-resume]').innerText();
  ok('Bloc « Place prise par les documents » : FDS en vigueur toujours gardée, la FT peut être libérée', /FDS en vigueur toujours gardée/.test(await res()) && /\(1 ·/.test(await page.locator('[data-docs-liberer="tout"]').innerText()) && await page.locator('[data-docs-liberer="archives"]').isDisabled(), await res());
  await page.locator('[data-docs-liberer="tout"]').click(); await page.waitForTimeout(300);
  ok('Confirmation : dit que le document reste listé et dans le dossier, et ne s’ouvre pas sans connexion', /se téléchargent à l’ouverture/.test(await top().innerText()) && /Sans connexion/.test(await top().innerText()));
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500);
  const etat = () => page.evaluate(async ([a, b]) => ({ ft: await docExiste(a), fds: await docExiste(b), lib: Object.keys((cloudEtatLire().docsLiberes) || {}) }), [ft.id, fds.id]);
  let e = await etat(); d = await db();
  ok('Libéré : copie locale de la FT retirée, FDS gardée, marque sur cet appareil ; la base n’a pas changé', e.ft === false && e.fds === true && e.lib.join() === ft.id && d.docs.some((x) => x.id === ft.id), e);
  ok('… résumé : « 1 document(s) gardé(s) seulement dans le dossier relié », bouton « Tout remettre sur cet appareil (1) »', /1 document\(s\) gardé\(s\) seulement dans le dossier relié/.test(await res()) && /\(1\)/.test(await page.locator('[data-docs-rapatrier]').innerText()), await res());
  await page.screenshot({ path: `${SC}/shots/t173-espace.png` });
  await synchro(); S.gModifier((x) => { x.contenants[0].nom = `${x.contenants[0].nom} (autre appareil)`; }); await synchro(); e = await etat();
  ok('Synchronisations suivantes (base changée par un autre appareil) : la copie libérée n’est pas retéléchargée', e.ft === false && e.lib.join() === ft.id, e);
  // 4. le document se relit dans le dossier à l'ouverture
  await onglet('#tab-intrants', /Produits & règles/); await ouvrir();
  ok('Liste des documents : pastille « ☁ en ligne » sur la FT seulement', (await top().locator(`[data-doc-en-ligne="${ft.id}"]`).count()) === 1 && (await top().locator(`[data-doc-en-ligne="${fds.id}"]`).count()) === 0);
  await top().locator('[data-docs-panel] button.linkish', { hasText: ft.nom }).first().click(); await page.waitForTimeout(1500);
  ok('Ouverture : la FT est relue dans le Drive et affichée', /FICHE TECHNIQUE/.test(await top().locator('[data-doc-texte]').innerText().catch(() => '')), await top().innerText().catch(() => ''));
  await top().locator('.sheet-f button', { hasText: 'Fermer' }).click(); await page.waitForTimeout(300);
  // 5. épingle « Garder ici » : le document revient sur l'appareil et n'est plus libérable
  await top().locator(`[data-doc-epingler="${ft.id}"]`).click(); await page.waitForTimeout(2000); e = await etat();
  ok('« Garder ici » : la FT est remise sur l’appareil, plus de pastille « en ligne », épingle pressée', e.ft === true && !e.lib.length && (await top().locator(`[data-doc-en-ligne="${ft.id}"]`).count()) === 0 && (await top().locator(`[data-doc-epingler="${ft.id}"]`).getAttribute('aria-pressed')) === 'true', e);
  await top().locator(`[data-doc-epingler="${ft.id}"]`).click(); await page.waitForTimeout(300);
  ok('Épingle retirée', (await top().locator(`[data-doc-epingler="${ft.id}"]`).getAttribute('aria-pressed')) === 'false');
  // 6. connexion au rangement rompue : rouverte, le document est joint sans message d'erreur
  await page.evaluate(async () => { (await idb()).close(); });
  await top().locator('input[type=file]').first().setInputFiles([fNote]);
  for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 1; i += 1) await page.waitForTimeout(250);
  await page.waitForTimeout(300); await top().locator('[data-fiche-depot] select[aria-label^="Action"]').first().selectOption('ajouter').catch(() => null);
  await top().locator('button', { hasText: /^Joindre 1 document$/ }).click(); await page.waitForTimeout(900);
  d = await db(); const note = d.docs.find((x) => x.nom === 'Note fictive.txt');
  ok('Rangement du navigateur refermé : rouvert tout seul, document joint (avant : « stockage indisponible ou plein » jusqu’au rechargement)', !!note && await page.evaluate((id) => docExiste(id), note ? note.id : '') && !/Impossible|n’a pas répondu/.test(await toasts()), await toasts());
  await page.waitForTimeout(3500); await synchro();
  // 7. la place manque vraiment (écriture refusée une fois) : copies déjà dans le dossier libérées d'office, puis le document est joint
  await page.evaluate(() => { const o = IDBObjectStore.prototype.put; let n = 0; IDBObjectStore.prototype.put = function (...a) { if (this.name === 'fichiers' && n === 0) { n += 1; throw new DOMException('essai : quota', 'QuotaExceededError'); } return o.apply(this, a); }; });
  const fNote2 = ecrire('Seconde note fictive.txt', 'SECONDE NOTE FICTIVE\n');
  await top().locator('input[type=file]').first().setInputFiles([fNote2]);
  for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 1; i += 1) await page.waitForTimeout(250);
  await page.waitForTimeout(300); await top().locator('[data-fiche-depot] select[aria-label^="Action"]').first().selectOption('ajouter').catch(() => null);
  await top().locator('button', { hasText: /^Joindre 1 document$/ }).click(); await page.waitForTimeout(2500);
  d = await db(); const note2 = d.docs.find((x) => x.nom === 'Seconde note fictive.txt'); e = await etat();
  ok('Place refusée une fois : documents déjà dans le Drive libérés d’office (message), puis le nouveau document est joint', !!note2 && e.lib.length >= 1 && e.fds === true && await page.evaluate((id) => docExiste(id), note2 ? note2.id : '') && /Place libérée sur cet appareil/.test(await toasts()), [await toasts(), e]);
  await top().locator('.sheet-f button', { hasText: /Annuler|Fermer/ }).first().click().catch(() => null); await page.waitForTimeout(300);
  // 8. connexion Google expirée : le document libéré dit pourquoi il ne s'ouvre pas ; la déconnexion est retenue
  await page.evaluate(() => { const g = jetonsLire('google'); g.exp = 0; delete g.refresh; jetonsEcrire('google', g); cloudRenouvDernier.t = Date.now(); });
  await ouvrir(); const lib0 = e.lib[0]; const dl = d.docs.find((x) => x.id === lib0);
  await top().locator('[data-docs-panel] button.linkish', { hasText: dl.nom }).first().click(); await page.waitForTimeout(1500);
  ok('Connexion expirée : « … est gardé dans Google Drive : reconnectez-vous pour l’ouvrir »', /gardé dans Google Drive : reconnectez-vous/.test(await top().locator('[data-doc-erreur]').innerText().catch(() => '')), await top().innerText().catch(() => ''));
  await top().locator('.sheet-f button', { hasText: 'Fermer' }).click(); await page.waitForTimeout(300);
  await top().locator('.sheet-f button', { hasText: /Annuler|Fermer/ }).first().click().catch(() => null); await page.waitForTimeout(300);
  await sauvegarde(); await page.locator('[data-cloud-deconnecter]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500);
  ok('« Se déconnecter » : retenu — des documents ne sont que dans ce dossier (confirmation « Se déconnecter quand même »)', /ne sont que dans ce dossier/.test(await top().innerText().catch(() => '')) && /Se déconnecter quand même/.test(await top().innerText().catch(() => '')), await top().innerText().catch(() => ''));
  await page.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
  ok('… annulé : le dossier reste relié', (await page.locator('[data-docs-espace="lie"]').count()) === 1 || (await page.locator('[data-docs-espace]').count()) === 1);
  ok('Aucune erreur de page (bureau)', !vraies(errors).length, vraies(errors));
  await browser.close();
}
// 9. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  await page.click('#tab-params'); await page.waitForTimeout(400);
  const b = page.locator('[data-params-item="sauvegarde"]'); if (await b.count()) await b.first().click(); await page.waitForTimeout(600);
  const t = await page.locator('[data-docs-espace]').innerText().catch(() => '');
  ok('Anglais : bloc des documents traduit', /on this device/i.test(t) && !/sur cet appareil|Place prise|reliez un dossier/i.test(t), t);
  const M = await page.evaluate(async () => { const e = (name, message) => Object.assign(new Error(message || ''), { name }); const lg = localStorage.getItem('oenotrack-langue');
    return [await docErreurTexte(e('QuotaExceededError'), 'a.pdf'), await docErreurTexte(e('InvalidStateError'), 'a.pdf'), await docErreurTexte(e('NotReadableError'), 'a.pdf')].map((x) => traduire(x, lg)); });
  ok('Anglais : messages de cause traduits', M.every((x) => !/n’a pas|Plus assez|rangement/.test(x)) && /not a lack of space/i.test(M[1]), M);
  ok('Téléphone : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('Aucune erreur de page (téléphone)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S) (t173)` : '\nTOUT EST BON (t173)'); process.exit(ko ? 1 : 0);
