// 0.66.0-alpha.3 : bandeau retiré (l'icône suffit), application installée reconnue dans tous les modes (minimal-ui…) → ni icône ni lien.
// 0.66.0-alpha.1 : installer Œnotrack sur Windows, macOS, iPhone et iPad, Android et Linux — page de présentation (bandeau
// « S’installe… », section avec le système reconnu et ses gestes, autres systèmes consultables, « Installer maintenant » quand le
// navigateur le permet), bandeau de l’application proposé une seule fois (« Comment faire ? », « Ne plus afficher »), carte de
// Paramètres, guide « Comment faire ? », anglais, téléphone. Identification du navigateur simulée (navigator.userAgent).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const UA = {
  winEdge: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36 Edg/131.0.0.0',
  macFirefox: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14.7; rv:133.0) Gecko/20100101 Firefox/133.0',
  iphone: 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  android: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36',
};
const ua = (u, plus = '') => `try { Object.defineProperty(navigator, 'userAgent', { get: () => ${JSON.stringify(u)} }); } catch (e) {} ${plus}`;
// invite d'installation du navigateur simulée (Chrome, Edge) : l'application la garde et propose « Installer maintenant »
const INVITE = () => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__invite = (window.__invite || 0) + 1; }; e.userChoice = Promise.resolve({ outcome: 'accepted' }); window.dispatchEvent(e); };

// ---- 1. présentation sur Windows (Edge) : bandeau, section, système reconnu, autres systèmes, installation directe
{
  const { browser, page, errors } = await open({ accueil: true, viewport: { width: 1280, height: 900 }, init: ua(UA.winEdge) });
  await page.waitForSelector('[data-accueil]');
  const band = page.locator('[data-accueil-installable]');
  const bt = await txt(band);
  ok('présentation : bandeau « S’installe comme une application » sous le bouton, les cinq systèmes nommés', (await band.count()) === 1 && ['Windows', 'macOS', 'iPhone et iPad', 'Android', 'Linux', 'sans magasin d’applications'].every((s) => bt.includes(s)), bt);
  await band.locator('[data-accueil-installer-lien]').click(); await page.waitForTimeout(900);
  const sec = page.locator('[data-accueil-installer]');
  const vue = await sec.evaluate((el) => { const r = el.getBoundingClientRect(); return r.top >= -5 && r.top < window.innerHeight / 2; });
  ok('« Comment l’installer ? » amène à la section « Installer Œnotrack sur votre appareil »', vue && /Installer Œnotrack sur votre appareil/.test(await txt(sec)));
  const btns = sec.locator('[data-install-systeme]');
  ok('… cinq boutons de système, Windows reconnu (« votre appareil ») et choisi', (await btns.count()) === 5 && (await sec.locator('[data-install-systeme="windows"] [data-install-detecte]').count()) === 1 && (await sec.locator('[data-install-detecte]').count()) === 1 && (await sec.locator('[data-install-systeme="windows"]').getAttribute('aria-pressed')) === 'true');
  let et = sec.locator('[data-install-etapes]');
  ok('… gestes de Windows avec Edge : icône d’installation, « Installer », menu Démarrer, aucun conseil', (await et.getAttribute('data-install-etapes')) === 'windows' && /Windows · Edge/.test(await txt(et)) && /icône d’installation/.test(await txt(et)) && /menu Démarrer/.test(await txt(et)) && !/Autre navigateur conseillé/.test(await txt(et)) && (await et.locator('ol li').count()) === 3);
  ok('… adresse d’Œnotrack en ligne rappelée (fichier ouvert hors du site officiel)', /oenotrack\.pages\.dev/.test(await txt(et)));
  await sec.locator('[data-install-systeme="macos"]').click(); await page.waitForTimeout(200); et = sec.locator('[data-install-etapes]');
  ok('autre système consultable : macOS → Safari, Fichier › « Ajouter au Dock »', (await et.getAttribute('data-install-etapes')) === 'macos' && /macOS · Safari/.test(await txt(et)) && /Ajouter au Dock/.test(await txt(et)));
  await sec.locator('[data-install-systeme="android"]').click(); await page.waitForTimeout(200);
  ok('… Android → Chrome, menu ⋮ › « Installer l’application »', /Installer l’application/.test(await txt(sec.locator('[data-install-etapes]'))));
  await sec.locator('[data-install-systeme="linux"]').click(); await page.waitForTimeout(200);
  ok('… Linux → menu des applications du bureau', /menu des applications/.test(await txt(sec.locator('[data-install-etapes]'))));
  ok('… pas de bouton « Installer maintenant » sans invite du navigateur', (await sec.locator('[data-install-maintenant]').count()) === 0);
  await sec.locator('[data-install-systeme="windows"]').click(); await page.evaluate(INVITE); await page.waitForTimeout(300);
  const bi = sec.locator('[data-install-maintenant]');
  ok('invite d’installation du navigateur : « 📲 Installer maintenant » sur le système reconnu', (await bi.count()) === 1);
  await sec.locator('[data-install-systeme="ios"]').click(); await page.waitForTimeout(200);
  ok('… pas sur un autre système (iPhone et iPad : Partager › « Sur l’écran d’accueil »)', (await sec.locator('[data-install-maintenant]').count()) === 0 && /Sur l’écran d’accueil/.test(await txt(sec.locator('[data-install-etapes]'))));
  await sec.locator('[data-install-systeme="windows"]').click(); await page.waitForTimeout(200);
  await sec.locator('[data-install-maintenant]').click(); await page.waitForTimeout(500);
  ok('… clic : invite du navigateur ouverte, installation acceptée → « Œnotrack est installé », installation notée sur l’appareil (icône et lien du pied de page masqués)', (await page.evaluate(() => window.__invite)) === 1 && /Œnotrack est installé/.test(await txt(sec)) && /installe/.test(await page.evaluate(() => localStorage.getItem('oenotrack-installer-icone') || '')));
  ok('aucune page plus large que l’écran', (await largeur(page)) <= 1280);
  await sec.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SC}/shots/t128-presentation.png` });
  ok('aucune erreur', errors.length === 0, errors); await browser.close();
}

// ---- 2. présentation sur iPhone (téléphone) et sur Mac avec Firefox
{
  const { browser, page, errors } = await open({ accueil: true, viewport: { width: 390, height: 844 }, mobile: true, init: ua(UA.iphone) });
  await page.waitForSelector('[data-accueil]');
  const sec = page.locator('[data-accueil-installer]');
  ok('iPhone : « iPhone et iPad » reconnu, Partager › « Sur l’écran d’accueil » › « Ajouter »', (await sec.locator('[data-install-systeme="ios"] [data-install-detecte]').count()) === 1 && /iPhone et iPad · Safari/.test(await txt(sec.locator('[data-install-etapes]'))) && /Sur l’écran d’accueil/.test(await txt(sec)));
  ok('… aucune page plus large que l’écran (390 px)', (await largeur(page)) <= 390, await largeur(page));
  await sec.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SC}/shots/t128-iphone.png` });
  ok('… aucune erreur', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ accueil: true, init: ua(UA.macFirefox) });
  await page.waitForSelector('[data-accueil]');
  const et = page.locator('[data-accueil-installer] [data-install-etapes]');
  ok('Mac avec Firefox : gestes de Safari et conseil « Autre navigateur conseillé » (Safari)', (await et.getAttribute('data-install-etapes')) === 'macos' && /Ajouter au Dock/.test(await txt(et)) && /Autre navigateur conseillé/.test(await txt(et)) && /Firefox n’installe pas toujours Œnotrack.*Safari/.test(await txt(et)));
  ok('… aucune erreur', errors.length === 0, errors); await browser.close();
}

// ---- 3. application (Œnotrack en ligne simulé) : plus de bandeau (0.66.0-alpha.3), icône 📲 et lien du pied de page ; carte de Paramètres ; guide
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, init: ua(UA.android, 'window.__installerForcer = true;') });
  await page.waitForSelector('header'); await page.waitForTimeout(500);
  ok('application : plus de bandeau « Installer Œnotrack sur cet appareil » (l’icône suffit)', (await page.locator('[data-installer-bandeau]').count()) === 0 && !/Installer Œnotrack sur cet appareil/.test(await txt(page.locator('header'))));
  // icône flottante et lien du pied de page (0.66.0-alpha.1, demande de l'exploitation)
  const ic = page.locator('[data-installer-icone]');
  const pos = await ic.evaluate((el) => { const r = el.getBoundingClientRect(); return { b: window.innerHeight - r.bottom, d: window.innerWidth - r.right, fixe: getComputedStyle(el).position, nom: el.getAttribute('aria-label') }; });
  ok('icône 📲 fixée en bas à droite (nom accessible « Installer Œnotrack »)', (await ic.count()) === 1 && pos.fixe === 'fixed' && pos.b >= 8 && pos.b <= 40 && pos.d >= 8 && pos.d <= 40 && pos.nom === 'Installer Œnotrack', pos);
  ok('… lien « 📲 Installer l’application » dans le pied de page', (await page.locator('footer [data-installer-pied]').count()) === 1);
  await page.evaluate(INVITE); await page.waitForTimeout(300);
  await page.locator('footer [data-installer-pied]').click(); await page.waitForTimeout(400);
  ok('… le lien ouvre la fiche du guide (sans « Ne plus afficher »)', (await page.locator('.overlay [data-install-guide]').count()) === 1 && (await page.locator('.overlay [data-installer-masquer]').count()) === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await ic.click(); await page.waitForTimeout(400);
  const ovi = page.locator('.overlay').last();
  ok('… l’icône ouvre la fiche, l’icône passe sous la fiche', (await ovi.locator('[data-install-guide]').count()) === 1 && (await ovi.locator('[data-installer-masquer]').count()) === 1 && await page.evaluate(() => { const r = document.querySelector('[data-installer-icone]').getBoundingClientRect(); const el = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !el.closest('[data-installer-icone]'); }));
  await page.screenshot({ path: `${SC}/shots/t128-icone.png` });
  await ovi.locator('[data-installer-masquer]').click(); await page.waitForTimeout(300);
  ok('« Ne plus afficher l’icône » : icône retirée, lien du pied de page gardé, choix gardé sur l’appareil (jamais dans la base)', (await page.locator('[data-installer-icone]').count()) === 0 && (await page.locator('footer [data-installer-pied]').count()) === 1 && /ferme/.test(await page.evaluate(() => localStorage.getItem('oenotrack-installer-icone') || '')) && !(await page.evaluate(() => /installer-icone/.test(localStorage.getItem('oenotrack-db-v2') || ''))));
  await page.reload(); await page.waitForSelector('header'); await page.waitForTimeout(600);
  ok('… rechargé : icône plus proposée, lien du pied de page toujours là', (await page.locator('[data-installer-icone]').count()) === 0 && (await page.locator('footer [data-installer-pied]').count()) === 1);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('main button', { hasText: 'Affichage & application' }).first().click(); await page.waitForTimeout(300);
  const carte = page.locator('[data-installer]');
  ok('Paramètres › Affichage & application : même guide (cinq systèmes, Android reconnu)', (await carte.locator('[data-install-systeme]').count()) === 5 && (await carte.locator('[data-install-systeme="android"] [data-install-detecte]').count()) === 1);
  if (!(await page.locator('[data-aide-bouton]').isVisible())) { await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(200); }
  await page.locator('[data-aide-bouton]').click(); await page.waitForSelector('[data-comment-faire]'); await page.waitForTimeout(200);
  await page.locator('[data-guides-recherche]').fill('installer android'); await page.waitForTimeout(300);
  ok('« Comment faire ? » : guide « Installer Œnotrack sur un ordinateur, un téléphone ou une tablette » trouvé', /Installer Œnotrack sur un ordinateur, un téléphone ou une tablette/.test(await txt(page.locator('[data-comment-faire]'))));
  ok('… aucune erreur', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ init: ua(UA.android) });
  await page.waitForSelector('header'); await page.waitForTimeout(500);
  ok('fichier ouvert (sans manifeste, hors d’Œnotrack en ligne) : ni icône, ni lien du pied de page', (await page.locator('[data-installer-icone], [data-installer-pied]').count()) === 0);
  await browser.close(); if (errors.length) ok('… aucune erreur', false, errors);
}

// ---- 3 bis. application installée (0.66.0-alpha.3) : ouverte en « minimal-ui » (autorisé par le manifeste) ou « standalone » → ni icône ni lien
for (const m of ['minimal-ui', 'standalone', 'window-controls-overlay']) {
  const mm = `const _mm = window.matchMedia.bind(window); window.matchMedia = (q) => { if (/display-mode/.test(q)) { return { matches: q === '(display-mode: ${m})', media: q, addEventListener() {}, removeEventListener() {}, addListener() {}, removeListener() {} }; } return _mm(q); };`;
  const { browser, page, errors } = await open({ init: ua(UA.winEdge, 'window.__installerForcer = true;' + mm) });
  await page.waitForSelector('header'); await page.waitForTimeout(500);
  ok(`application installée ouverte en « ${m} » : ni icône 📲 ni lien « Installer l’application » dans le pied de page`, (await page.locator('[data-installer-icone], [data-installer-pied]').count()) === 0 && (await page.locator('footer').count()) === 1);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('main button', { hasText: 'Affichage & application' }).first().click(); await page.waitForTimeout(300);
  ok('… Paramètres : « Œnotrack est installé »', /Œnotrack est installé/.test(await txt(page.locator('[data-installer]'))));
  await browser.close(); if (errors.length) ok('… aucune erreur', false, errors);
}
{
  const { browser, page, errors } = await open({ init: ua(UA.winEdge, "window.__installerForcer = true; try { localStorage.setItem('oenotrack-installer-icone', JSON.stringify({ choix: 'installe', le: '2026-12-01T10:00:00Z' })); } catch (e) {}") });
  await page.waitForSelector('header'); await page.waitForTimeout(500);
  ok('navigateur après une installation acceptée sur cet appareil : ni icône ni lien du pied de page', (await page.locator('[data-installer-icone], [data-installer-pied]').count()) === 0);
  await browser.close(); if (errors.length) ok('… aucune erreur', false, errors);
}

// ---- 4. anglais, téléphone Android
{
  const { browser, page, errors } = await open({ accueil: true, viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: ua(UA.android, "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}") });
  await page.waitForSelector('[data-accueil]'); await page.waitForTimeout(600);
  const t = await txt(page.locator('[data-accueil]'));
  ok('anglais : « Installs like an app on Windows, macOS, iPhone and iPad, Android and Linux », section et gestes traduits', /Installs like an app on Windows, macOS, iPhone and iPad, Android and Linux/.test(t) && /Install Œnotrack on your device/.test(t) && /Choose “Install app”/.test(t) && /your device/.test(t), t.slice(0, 600));
  const fr = ['Installer Œnotrack sur votre appareil', 'Ouvrez le menu', 'Navigateurs :', 'votre appareil', 'Comment l’installer'].filter((x) => t.includes(x));
  ok('… aucun texte resté en français', fr.length === 0, fr);
  ok('… aucune page plus large que l’écran', (await largeur(page)) <= 390);
  await page.locator('[data-accueil-installer]').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SC}/shots/t128-anglais.png` });
  ok('… aucune erreur', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt128 : TOUT PASSE'); process.exit(ko ? 1 : 0);
