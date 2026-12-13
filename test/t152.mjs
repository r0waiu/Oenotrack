// 0.85.0-alpha.1 : audit de la navigation — au bureau, menu latéral (espaces › modules) à la place de la barre des espaces et de la barre
// des modules d'un espace ; espace « Bouteilles » retiré (Tirages, Cave, Dégorgement, Mise en bouteille : entrées seules) ; point coloré
// sur un espace, nombre sur un module et une page, avec son sens au survol ; « ⚙ Réglages » à droite de la barre des pages ; menu replié
// retenu sur l'appareil ; listes des réglages : élément d'origine non utilisé supprimable (confirmation) et « Rétablir » ; pictogrammes
// officiels SGH / CLP et ISO 7010 ; tablette (barre des espaces), téléphone (menu de la barre du bas), impression, anglais.
// Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const rect = (l) => l.first().evaluate((e) => { const r = e.getBoundingClientRect(); return { x: Math.round(r.x), y: Math.round(r.y), w: Math.round(r.width), h: Math.round(r.height), r: Math.round(r.right) }; });

{
  const { browser, page, errors } = await open({ viewport: { width: 1500, height: 900 } });
  const menu = page.locator('[data-menu-lateral]');
  ok('bureau (1 500 px) : menu latéral déplié à gauche, plus de barre des espaces ni de barre des modules d’un espace', (await menu.count()) === 1 && (await page.locator('nav.navbar').count()) === 0 && (await page.locator('[data-sous-onglets-espace]').count()) === 0 && (await rect(menu)).x === 0);
  const entrees = await page.locator('[data-menu-lateral] .menu-lat-item:not([data-niveau="module"]):not([data-ma-journee-ouvrir])').evaluateAll((L) => L.map((b) => b.id.slice(4))); // 0.107.0-alpha.1 : « Ma journée » n’est pas un espace
  ok('… entrées : Vinification, Vendanges, Analyses & dégustation, Tirages, Cave, Dégorgement, Mise en bouteille, Intrants, Hygiène & matériel, Traçabilité & registres — plus de « Bouteilles »', entrees.join() === 'vinification,vendanges,labo,tirage,cave,degorgement,mise,intrants,entretien,tracabilite' && (await page.locator('#tab-bouteilles').count()) === 0, entrees);
  const mods = await page.locator('[data-menu-lateral] [data-menu-groupe="entretien"] [data-niveau="module"]').evaluateAll((L) => L.map((b) => b.id.slice(4)));
  ok('… modules d’un espace listés dessous (Hygiène & matériel : Hygiène, Équipements — 0.97), « ＋ Opération » en tête', mods.join() === 'hygiene,equipements' && (await page.locator('[data-menu-lateral] [data-nouvelle-op-global]').isVisible()), mods);
  // pastilles
  const pointQ = page.locator('#tab-entretien [data-pastille-point]'); const nbHyg = page.locator('#tab-hygiene [data-pastille]');
  const tQ = await pointQ.getAttribute('aria-label').catch(() => '');
  ok('pastilles : point coloré sur l’espace (sens au survol, sans nombre), nombre sur le module', (await pointQ.count()) === 1 && /tâche/.test(tQ || '') && !(await page.locator('#tab-entretien .chip').count()) && /^\d+$/.test((await nbHyg.innerText()).trim()), tQ);
  // ouvrir un module : une seule barre (les pages) ; « ⚙ Réglages » à droite
  await page.locator('#tab-hygiene').click(); await page.waitForTimeout(500);
  ok('Hygiène ouverte : actif dans le menu, son espace marqué ; titre de la page', (await page.locator('#tab-hygiene').evaluate((el) => el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current'))) === true && (await page.locator('#tab-entretien').evaluate((el) => el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current'))) === true && /Hygiène/.test(await page.title()));
  const nbBarres = await page.locator('main [role=tablist]').evaluateAll((L) => L.filter((x) => x.getClientRects().length).length);
  ok('… une seule barre d’onglets au-dessus du contenu (les pages du module)', nbBarres === 1, nbBarres);
  const regl = page.locator('[data-subnav-reglages]'); const pages = page.locator('main [role=tablist] [role=tab]:not([data-subnav-reglages])');
  const rR = await rect(regl); const rP = await pages.evaluateAll((L) => Math.max(...L.map((x) => x.getBoundingClientRect().right)));
  ok('… « ⚙ Réglages » est un bouton à droite de la barre, après les pages', (await regl.count()) === 1 && rR.x > rP + 20 && /Réglages/.test(await regl.innerText()), { rR, rP });
  const afaire = page.locator('main [role=tab]', { hasText: 'À faire' }).first(); const tA = await afaire.locator('[data-pastille]').getAttribute('title');
  ok('… pastille d’une page avec son sens en clair (« … tâche(s) à faire, en retard ou non conformes »)', /tâche\(s\) à faire, en retard ou non conformes/.test(tA || ''), tA);
  await regl.click(); await page.waitForTimeout(400);
  ok('… « ⚙ Réglages » ouvre les listes de l’Hygiène', (await page.locator('[data-hyg-listes]').count()) === 1 && (await regl.getAttribute('aria-selected')) === 'true');
  // suppression d'un élément d'origine non utilisé
  const carte = page.locator('[data-hyg-liste="hygZones"]');
  const libre = await carte.locator('[data-hyg-supprimer]:not([disabled])').first().getAttribute('data-hyg-supprimer');
  const pris = await carte.locator('[data-hyg-supprimer][disabled]').first().getAttribute('title');
  ok('listes : « Supprimer » sur les éléments d’origine ; grisé pour un élément utilisé, avec la raison', !!libre && /Utilisé \d+ fois : masquez-le plutôt/.test(pris || ''), { libre, pris });
  await carte.locator(`[data-hyg-supprimer="${libre}"]`).click(); await page.waitForTimeout(300);
  const cfm = page.locator('[data-cfm-ok]');
  ok('… confirmation demandée (élément d’origine), focus sur « Annuler »', (await cfm.count()) === 1 && (await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-cfm-annuler'))));
  await cfm.click(); await page.waitForTimeout(400);
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const z = ((await db()).lists.hygZones || []).find((x) => x.id === libre);
  ok('… supprimé : plus affiché, gardé dans la base masqué et marqué « supprimé », « Rétablir » proposé', (await carte.locator(`[data-hyg-item="${libre}"]`).count()) === 0 && z && z.masque && z.supprime && (await carte.locator('[data-hyg-retablir]').count()) === 1, z);
  await page.reload(); await page.waitForTimeout(1200); await page.locator('#tab-hygiene').click(); await page.waitForTimeout(300); await page.locator('[data-subnav-reglages]').click(); await page.waitForTimeout(300);
  ok('… toujours supprimé après rechargement (jamais remis par la liste d’origine)', (await carte.locator(`[data-hyg-item="${libre}"]`).count()) === 0);
  await carte.locator('[data-hyg-retablir]').click(); await page.waitForTimeout(400);
  ok('… « Rétablir » : de nouveau dans la liste', (await carte.locator(`[data-hyg-item="${libre}"]`).count()) === 1 && !((await db()).lists.hygZones.find((x) => x.id === libre) || {}).supprime);
  // pictogrammes officiels
  await page.locator('main [role=tab]', { hasText: 'Produits d’hygiène' }).first().click(); await page.waitForTimeout(400);
  const sgh = page.locator('[data-picto-officiel]'); const iso = page.locator('[data-picto-iso7010]');
  const tIso = await page.locator('[data-picto-iso7010="M009"] title').first().textContent().catch(() => '');
  ok('produits d’hygiène : pictogrammes de danger officiels (SGH) et signaux d’obligation ISO 7010 (gants M009, code au survol)', (await sgh.count()) > 0 && (await iso.count()) > 0 && /Gants — obligatoire \(ISO 7010 M009\)/.test(tIso || ''), tIso);
  await page.screenshot({ path: SC + '/shots/t153-bureau.png' });
  // menu réduit en icônes, retenu sur l'appareil ; 0.94.0-alpha.3 : il s'ouvre au survol et se referme quand la souris le quitte
  await page.locator('[data-menu-lateral-replier]').click(); await page.mouse.move(900, 600); await page.waitForTimeout(300);
  const wR = (await rect(menu)).w; const xM = (await rect(page.locator('main'))).x;
  ok('« Réduire le menu » : icônes seules (≤ 80 px) quand la souris n’y est pas, nom de chaque entrée pour les lecteurs d’écran, sans infobulle', wR <= 80 && (await page.locator('[data-menu-lateral="replie"].survol').count()) === 1 && (await page.locator('#tab-hygiene').getAttribute('aria-label')) === 'Hygiène' && (await page.locator('#tab-hygiene').getAttribute('title')) === null, wR);
  await page.mouse.move(30, 300); await page.waitForTimeout(350);
  ok('… réduit exprès, il s’ouvre quand même au passage de la souris, par-dessus la page (0.94.0-alpha.3)', (await rect(menu)).w >= 220 && (await page.locator('#tab-hygiene .menu-lat-l').isVisible()) && (await rect(page.locator('main'))).x === xM && /Garder le menu ouvert/.test(await page.locator('[data-menu-lateral-replier]').innerText()));
  await page.mouse.move(900, 600); await page.waitForTimeout(350);
  ok('… et se referme quand la souris le quitte', (await rect(menu)).w <= 80);
  await page.reload(); await page.waitForTimeout(1200);
  ok('… retenu après rechargement (sur cet appareil), jamais dans la base', (await page.locator('[data-menu-lateral="replie"]').count()) === 1 && (await page.evaluate(() => localStorage.getItem('oenotrack-menu-lateral'))) === 'replie' && !JSON.stringify(await db()).includes('menu-lateral'));
  await page.mouse.move(30, 300); await page.waitForTimeout(300);
  await page.locator('[data-menu-lateral-replier]').click(); await page.mouse.move(900, 600); await page.waitForTimeout(300);
  ok('… « Garder le menu ouvert » : bloqué ouvert même sans la souris, réglage automatique rétabli', (await page.locator('[data-menu-lateral="ouvert"]').count()) === 1 && (await rect(menu)).w >= 220 && (await page.evaluate(() => localStorage.getItem('oenotrack-menu-lateral'))) === null && /Réduire le menu/.test(await page.locator('[data-menu-lateral-replier]').innerText()));
  // Tirages : entrée seule, sans barre de modules
  await page.locator('#tab-tirage').click(); await page.waitForTimeout(500);
  ok('Tirages : entrée seule du menu ; ses pages en haut (Préparer, Tirer, Fournitures…)', (await page.locator('#tab-tirage').evaluate((el) => el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current'))) === true && (await page.locator('main [role=tab]', { hasText: 'Tirer' }).count()) >= 1);
  // impression : menu masqué
  await page.emulateMedia({ media: 'print' }); const vis = await menu.isVisible(); await page.emulateMedia({ media: 'screen' });
  ok('impression : le menu latéral n’est pas imprimé', !vis);
  ok('aucune page plus large que l’écran ; aucune erreur de page', (await largeur(page)) <= 1500 && errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- bureau plus étroit (1 360 px) : rail d'icônes automatique, déplié au survol par-dessus la page
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } });
  page.__garderSouris = true; // 0.86.0-alpha.3 : le harnais n'écarte pas la souris du menu après un clic (ce test vérifie le maintien déplié)
  const menu = page.locator('[data-menu-lateral]');
  ok('1 360 px : rail d’icônes automatique (≤ 80 px), le contenu garde sa largeur', (await page.locator('[data-menu-lateral="replie"].survol').count()) === 1 && (await rect(menu)).w <= 80 && (await rect(page.locator('main'))).w >= 1200);
  const xMain = (await rect(page.locator('main'))).x;
  await page.locator('#tab-hygiene').hover(); await page.waitForTimeout(350);
  ok('… survol : le menu se déplie par-dessus la page (noms lisibles), sans déplacer le contenu', (await rect(menu)).w >= 220 && (await page.locator('#tab-hygiene .menu-lat-l').isVisible()) && (await rect(page.locator('main'))).x === xMain);
  await page.locator('#tab-hygiene').click(); await page.waitForTimeout(350);
  ok('… clic à la souris : Hygiène ouverte, le menu reste déplié tant que la souris est dessus (0.86.0-alpha.2)', (await page.locator('#tab-hygiene').evaluate((el) => el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current'))) === true && (await rect(menu)).w >= 220 && !(await page.locator('.menu-lat.ferme').count()));
  await page.mouse.move(900, 600); await page.waitForTimeout(350);
  const dessous = await page.evaluate(() => { const e = document.elementFromPoint(150, 400); return !!(e && !e.closest('[data-menu-lateral]')); });
  ok('… la souris quitte le menu : il se replie, le début de la page redevient cliquable', (await rect(menu)).w <= 80 && dessous);
  await page.mouse.move(30, 300); await page.waitForTimeout(350);
  ok('… la souris revient sur le rail : il se déplie de nouveau', (await rect(menu)).w >= 220);
  await page.evaluate(() => { const b = document.querySelector('#tab-analyses'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'touch' })); b.dispatchEvent(new MouseEvent('click', { bubbles: true, detail: 1 })); });
  await page.waitForTimeout(350);
  ok('… au toucher : Analyses ouvertes, le rail se replie après le choix (aucun « quitter » au doigt)', (await page.locator('#tab-analyses').evaluate((el) => el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current'))) === true && (await page.locator('.menu-lat.ferme').count()) === 1 && (await rect(menu)).w <= 80);
  await page.mouse.move(900, 600); await page.waitForTimeout(300);
  await page.locator('#tab-analyses').focus(); await page.keyboard.press('Shift+Tab'); await page.keyboard.press('Tab'); await page.waitForTimeout(300);
  ok('… au clavier : le rail se déplie tant qu’une entrée a le focus', (await rect(menu)).w >= 220);
  await page.locator('main').click({ position: { x: 600, y: 20 } }).catch(() => {}); await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement && document.activeElement.blur()); await page.waitForTimeout(300);
  await page.locator('#tab-ops').click(); await page.mouse.move(900, 600); await page.waitForTimeout(600);
  const hRow = await page.locator('main table tbody tr').first().evaluate((e) => e.getBoundingClientRect().height).catch(() => 999);
  ok('… journal des opérations : lignes compactes (moins de 90 px)', hRow < 90, hRow);
  ok('… aucune erreur', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- tablette en portrait : barre des espaces (sans « Bouteilles »), point sur un espace
{
  const { browser, page, errors } = await open({ viewport: { width: 820, height: 1100 } });
  const tabs = await page.locator('nav.navbar [role=tab]').evaluateAll((L) => L.map((b) => b.id.slice(4)));
  ok('tablette : pas de menu latéral ; barre des espaces avec Tirages, Cave, Dégorgement, Mise en bouteille et sans « Bouteilles »', (await page.locator('[data-menu-lateral]').count()) === 0 && tabs.includes('tirage') && tabs.includes('mise') && !tabs.includes('bouteilles'), tabs);
  ok('… point coloré sur « Hygiène & matériel » (pas de nombre)', (await page.locator('#tab-entretien [data-pastille-point]').count()) === 1 && !(await page.locator('#tab-entretien [data-pastille]').count()));
  await page.click('#tab-hygiene'); await page.waitForTimeout(400);
  ok('… modules de l’espace en barre, avec leur nombre ; « ⚙ Réglages » à droite des pages', (await page.locator('[data-onglet-groupe="entretien"] #tab-hygiene [data-pastille]').count()) === 1 && (await page.locator('[data-subnav-reglages]').isVisible()));
  ok('… aucune page plus large que l’écran ; aucune erreur', (await largeur(page)) <= 820 && errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- téléphone : menu de la barre du bas
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  await page.locator('[data-barre-basse-item="menu"]').click(); await page.waitForTimeout(300);
  const esp = await page.locator('[data-menu-espace]').evaluateAll((L) => L.map((x) => [x.getAttribute('data-menu-espace'), !!x.querySelector('.lbl')]));
  ok('téléphone : menu avec Tirages, Cave, Dégorgement, Mise en bouteille sans titre répété ; espaces titrés', esp.some((e) => e[0] === 'tirage' && !e[1]) && esp.some((e) => e[0] === 'entretien' && e[1]) && esp.some((e) => e[0] === 'intrants' && !e[1]) && !esp.some((e) => e[0] === 'bouteilles'), esp);
  await page.locator('[data-menu-module="degorgement"]').click(); await page.waitForTimeout(400);
  ok('… Dégorgement ouvert depuis le menu ; aucune page plus large ; aucune erreur', (await page.locator('#tab-degorgement').evaluate((el) => el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current'))) === true && (await largeur(page)) <= 390 && errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 1500, height: 900 }, init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.waitForTimeout(400);
  ok('anglais : menu « Main menu », « Collapse the menu »', (await page.locator('[data-menu-lateral]').getAttribute('aria-label')) === 'Main menu' && /Collapse the menu/.test(await page.locator('[data-menu-lateral-replier]').innerText()));
  await page.locator('#tab-hygiene').click(); await page.waitForTimeout(400);
  const tA = await page.locator('main [role=tab]', { hasText: 'To do' }).first().locator('[data-pastille]').getAttribute('title').catch(() => '');
  ok('… pastille traduite (« task(s) to do, overdue or non-compliant »), « ⚙ Settings » à droite', /task\(s\) to do, overdue or non-compliant/.test(tA || '') && /Settings/.test(await page.locator('[data-subnav-reglages]').innerText()), tA);
  ok('… aucune erreur de page (anglais)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
process.exitCode = ko ? 1 : 0;
