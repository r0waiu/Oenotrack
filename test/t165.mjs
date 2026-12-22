// 0.93.0-alpha.1 (audit complet, lot 8 — ergonomie et accessibilité) : suppressions confirmées (site : « Modifier » et « ⋯ », plus de
// bouton rouge ; « Annuler » garde le site), ligne de tableau ouverte au clavier, menu latéral annoncé comme une navigation (aria-current),
// flèches dans une barre d'onglets, Ctrl+P hors d'un rapport (écran en cours imprimé) et avec un rapport (rapport seul), Dégorgement en
// trois pages (retenue après rechargement), habillages et fournitures par module, Tirages › ⚙ Réglages et renvoi depuis Paramètres ;
// téléphone : lieu en cours à la place de la barre des espaces, « À faire » dans la barre du bas (0.107.0-alpha.1 : « Ma journée ») ; anglais.
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').slice(0, 240)}` : ''); };
const txt = async (l) => (await l.innerText().catch(() => '')).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// une mise fictive et son habillage, des fournitures de tirage et de mise, module Mise en bouteille affiché (écrits par le moteur, puis rechargés)
const semer = (page) => page.evaluate(() => {
  const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); syncConfig(d); const date = todayISO(); const R = replay(d, date);
  d.settings.modulesOff = (d.settings.modulesOff || []).filter((m) => m !== 'mise');
  const p = Object.values(R.portions).filter((x) => x.vol > 400 && (R.lots[x.lotId] || {}).type !== 'tirage').sort((a, b) => b.vol - a.vol)[0];
  const r1 = miseSave(d, { date, heure: '09:00', sources: [{ portionId: p.id, volL: 225 }], formats: [{ format: 'bouteille', nb: 300 }], casse: 0, code: 'MB93-T165', designation: 'Vin fictif t165', ddm: '2031-12-31', bouchage: { type: 'vis', capsule: 'non_crd' } });
  const fini = (d.lotsFinis || []).find((f) => f.mise && f.code === 'MB93-T165');
  const r2 = fini ? habillageSave(d, { type: 'habillage', date, source: { type: 'fini', id: fini.id }, nb: 120, code: 'H93-T165' }, null, { par: 'u1' }) : { ok: false, msg: 'lot fini absent' };
  const deg = (d.lotsFinis || []).find((f) => !f.mise);
  const r3 = deg ? habillageSave(d, { type: 'habillage', date, source: { type: 'fini', id: deg.id }, nb: 12, code: 'H93-DEG' }, null, { par: 'u1' }) : { ok: false, msg: 'aucun lot dégorgé' };
  const r4 = [['Capsule de tirage fictive t165', 'capsule'], ['Étiquette fictive t165', 'etiquette']].map(([nom, type]) => produitSave(d, { nom, categorie: 'sec', unite: 'u', fourniture: { type, caracs: {} } }));
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d));
  return { mise: r1.ok || r1.msg, hab: r2.ok || r2.msg, deg: r3.ok || r3.msg, prod: r4.map((x) => x.ok || x.msg) };
});

// ===== bureau =====
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 950 } });
  const sheet = () => page.locator('.overlay').last();
  const s = await semer(page); await page.reload(); await page.waitForTimeout(1500);
  ok('données d’essai écrites par le moteur (mise, habillages, fournitures)', s.mise === true && s.hab === true && s.deg === true && s.prod.every((x) => x === true), s);

  // --- menu latéral : navigation, page en cours
  const lat = page.locator('[data-menu-lateral]');
  ok('menu latéral : une navigation (nav, boutons), plus aucun rôle d’onglet ; module en cours « page », espace marqué', (await lat.locator('nav[aria-label]').count()) === 1 && (await lat.locator('[role=tab], [role=tablist]').count()) === 0 && (await page.locator('#tab-cuverie').getAttribute('aria-current')) === 'page' && (await page.locator('#tab-vinification').getAttribute('aria-current')) === 'true' && (await page.locator('#tab-hygiene').getAttribute('aria-current')) === null);
  ok('zone principale nommée par le titre du module', (await page.locator('main#contenu').getAttribute('aria-labelledby')) === 'titre-module' && /Cuverie/.test(await page.locator('#titre-module').innerText()));

  // --- site : créé, ouvert au clavier, supprimé avec confirmation
  await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('[data-params-item="sites"]').click(); await page.waitForTimeout(300);
  await page.locator('main button', { hasText: '＋ Site' }).click(); await page.waitForTimeout(250);
  await sheet().locator('input[placeholder="ex. Chai de Vertus"]').fill('Site fictif t165'); await sheet().locator('.sheet-f button.btn-primary').click(); await page.waitForTimeout(500);
  const ligne = page.locator('[data-lieux-site]', { hasText: 'Site fictif t165' }); // 0.162.0-alpha.1 : Paramètres › Lieux, un tableau par site
  ok('site créé ; son titre : « Modifier » et « ⋯ », plus de bouton rouge « Supprimer »', (await ligne.count()) === 1 && (await ligne.locator('[data-ligne-actions] button', { hasText: 'Modifier' }).count()) === 1 && (await ligne.locator('[data-ligne-menu]').count()) === 1 && (await ligne.locator('.btn-danger').count()) === 0);
  await ligne.locator('[data-ligne-actions] button', { hasText: 'Modifier' }).focus();
  await page.keyboard.press('Enter'); await page.waitForTimeout(350);
  ok('clavier : Entrée sur « Modifier » ouvre la fiche du site', (await page.locator('.overlay').count()) === 1 && (await sheet().locator('input[placeholder="ex. Chai de Vertus"]').inputValue()) === 'Site fictif t165');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await ligne.locator('[data-ligne-menu]').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(250);
  ok('Entrée sur « ⋯ » ouvre le menu de la ligne, pas la fiche', (await page.locator('[data-ligne-supprimer]').count()) === 1 && (await page.locator('.overlay').count()) === 0);
  await page.locator('[data-ligne-supprimer]').click(); await page.waitForTimeout(300);
  ok('« Supprimer… » : confirmation, focus sur « Annuler »', /Supprimer le site Site fictif t165 \?/.test(await txt(page.locator('[data-cfm-ok]').locator('xpath=ancestor::*[@role="alertdialog" or @role="dialog"][1]'))) && (await page.evaluate(() => !!document.activeElement && document.activeElement.hasAttribute('data-cfm-annuler'))), await page.evaluate(() => document.activeElement && document.activeElement.outerHTML.slice(0, 80)));
  await page.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
  ok('« Annuler » : le site est gardé', (await db(page)).sites.some((x) => x.nom === 'Site fictif t165'));
  await ligne.locator('[data-ligne-menu]').click(); await page.waitForTimeout(200); await page.locator('[data-ligne-supprimer]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(500);
  ok('confirmé : site supprimé, « Annuler » encore proposé dans le message', !(await db(page)).sites.some((x) => x.nom === 'Site fictif t165') && /Site supprimé/.test(await txt(page.locator('.toast').last())) && /Annuler/.test(await txt(page.locator('.toast').last())), await txt(page.locator('.toast').last()));

  // --- ligne d'un tableau ouverte au clavier (partenaires)
  await page.locator('[data-params-item="apporteurs"]').click(); await page.waitForTimeout(400); await page.locator('main tr.clk').first().focus(); const focusLigne = await page.evaluate(() => document.activeElement && document.activeElement.tagName === 'TR' && document.activeElement.tabIndex === 0);
  await page.keyboard.press('Enter'); await page.waitForTimeout(350); ok('clavier : la ligne reçoit le focus, Entrée ouvre sa fiche', focusLigne && (await page.locator('.overlay').count()) === 1); await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // --- fraction : confirmation avant de supprimer
  await page.locator('[data-params-item="listes"]').click(); await page.waitForTimeout(400);
  const nbFr = (await db(page)).lists.fractions.length;
  const supFr = page.locator('main button[aria-label^="Supprimer "]:not([disabled])').first();
  if (await supFr.count()) { await supFr.click(); await page.waitForTimeout(300); const demande = await page.locator('[data-cfm-ok]').count(); if (demande) await page.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
    ok('listes : « ✕ » demande une confirmation, « Annuler » ne retire rien', demande === 1 && (await db(page)).lists.fractions.length === nbFr); }

  // --- flèches dans une barre d'onglets (Tirages)
  await page.click('#tab-tirage'); await page.waitForTimeout(500);
  const tabs = page.locator('main [role=tablist]').first().locator('[role=tab]'); const noms = await tabs.allInnerTexts();
  await tabs.first().focus(); await page.keyboard.press('ArrowRight'); const f1 = await page.evaluate(() => document.activeElement.innerText.trim()); await page.keyboard.press('End'); const f2 = await page.evaluate(() => document.activeElement.innerText.trim());
  await page.keyboard.press('ArrowRight'); const f3 = await page.evaluate(() => document.activeElement.innerText.trim()); await page.keyboard.press('Home'); const f4 = await page.evaluate(() => document.activeElement.innerText.trim());
  ok('flèches : → passe à l’onglet suivant, Fin au dernier, → revient au premier, Début au premier ; rien n’est ouvert sans Entrée', f1 === noms[1].trim() && f2 === noms[noms.length - 1].trim() && f3 === noms[0].trim() && f4 === noms[0].trim() && (await tabs.first().getAttribute('aria-selected')) !== null, [noms, f1, f2, f3, f4]);

  // --- Tirages : ⚙ Réglages (profil de tirage), fournitures du module
  ok('Tirages : « ⚙ Réglages » à droite de la barre', (await page.locator('main [data-subnav-reglages="reglages"]').count()) === 1);
  await page.locator('main [data-subnav-reglages="reglages"]').click(); await page.waitForTimeout(400);
  ok('Tirages › ⚙ Réglages : profil de tirage (levain, liqueur, calculateur)', (await page.locator('[data-tirage-reglages] [data-tirage-profil]').count()) === 1 && /Calculs œnologiques/.test(await txt(page.locator('[data-tirage-reglages]'))));
  await page.locator('main [role=tab]', { hasText: 'Fournitures' }).first().click(); await page.waitForTimeout(400);
  const fT = await txt(page.locator('[data-tirage-fournitures]'));
  ok('Tirages › Fournitures : la capsule de tirage, pas l’étiquette ; « Voir aussi les fournitures de mise en bouteille »', /Capsule de tirage fictive t165/.test(fT) && !/Étiquette fictive t165/.test(fT) && (await page.locator('[data-fournitures-tout]').count()) === 1, fT.slice(0, 200));
  await page.locator('[data-fournitures-tout] input, input[data-fournitures-tout]').first().check(); await page.waitForTimeout(300);
  ok('… case cochée : toutes les fournitures', /Étiquette fictive t165/.test(await txt(page.locator('[data-tirage-fournitures]'))));
  await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('[data-params-item="calculs"]').click(); await page.waitForTimeout(300);
  ok('Paramètres › Calculs œnologiques : renvoi vers Tirages › ⚙ Réglages (un seul endroit)', (await page.locator('[data-calculs-tirage-lien]').count()) === 1 && (await page.locator('[data-params-calculs] [data-tirage-profil]').count()) === 0 && (await page.locator('[data-params-item="reglages-tirage"]').count()) === 1);
  await page.locator('[data-calculs-tirage-lien] button').click(); await page.waitForTimeout(500);
  ok('… le lien y mène', (await page.locator('[data-tirage-reglages] [data-tirage-profil]').count()) === 1);

  // --- Dégorgement en trois pages
  await page.click('#tab-degorgement'); await page.waitForTimeout(500);
  const dT = await page.locator('main [role=tablist]').first().locator('[role=tab]').allInnerTexts();
  ok('Dégorgement : trois pages (Dégorger, Liqueurs d’expédition, Habillage & expédition), quatre depuis 0.104.0-alpha.1 avec « Transvasage »', dT.length === 4 && /Transvasage/.test(dT[3]) && /Dégorger/.test(dT[0]) && /Liqueurs d’expédition/.test(dT[1]) && /Habillage & expédition/.test(dT[2]) && (await page.locator('[data-degorgement="degorger"]').count()) === 1, dT);
  ok('« Dégorger » : saisie et lots à dégorger ; la liqueur renvoie à sa page', (await page.locator('[data-vg="degorgement-saisir"]').count()) === 1 && (await page.locator('[data-liqueurs-lien]').count()) === 1 && (await page.locator('[data-habillages]').count()) === 0 && (await page.locator('[data-vg="liqueurs-expedition"]').count()) === 0);
  await page.locator('[data-liqueurs-lien] button').click(); await page.waitForTimeout(400);
  ok('« Liqueurs d’expédition » : les liqueurs et « ＋ Liqueur d’expédition »', (await page.locator('[data-degorgement="liqueurs"] [data-vg="liqueurs-expedition"]').count()) === 1 && (await page.locator('[data-liqueur-exp-nouvelle]').count()) === 1 && /^＋ /.test((await page.locator('[data-liqueur-exp-nouvelle]').innerText()).trim()));
  await page.locator('main [role=tab]', { hasText: 'Habillage & expédition' }).click(); await page.waitForTimeout(400);
  const hD = await txt(page.locator('[data-habillages]'));
  ok('« Habillage & expédition » : l’habillage du lot dégorgé, pas celui de la mise ; renvoi vers Mise en bouteille', /H93-DEG/.test(hD) && !/H93-T165/.test(hD) && (await page.locator('[data-habillages-ailleurs]').count()) === 1 && /voir dans Mise en flacons/.test(hD), hD.slice(0, 200));
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degorgement'); await page.waitForTimeout(500);
  ok('page retenue sur l’appareil après rechargement', (await page.locator('[data-degorgement="habillage"]').count()) === 1 && (await page.evaluate(() => localStorage.getItem('oenotrack-degorgement-vue'))) === 'habillage');
  await page.locator('[data-habillages-ailleurs] button').click(); await page.waitForTimeout(600);
  const hM = await txt(page.locator('[data-habillages]'));
  ok('le renvoi ouvre Mise en bouteille › Habillage : l’habillage de la mise seulement', (await page.locator('[data-mise]').count()) === 1 && /H93-T165/.test(hM) && !/H93-DEG/.test(hM), hM.slice(0, 200));
  await page.locator('[data-mise] [role=tab]', { hasText: 'Fournitures' }).click(); await page.waitForTimeout(400);
  const fM = await txt(page.locator('[data-tirage-fournitures]'));
  ok('Mise en bouteille › Fournitures : l’étiquette, pas la capsule de tirage', /Étiquette fictive t165/.test(fM) && !/Capsule de tirage fictive t165/.test(fM), fM.slice(0, 200));

  // --- impression : écran en cours (Ctrl+P hors d'un rapport), puis rapport seul
  await page.click('#tab-cave'); await page.waitForTimeout(500);
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200);
  const imp = await page.evaluate(() => { const vis = (q) => { const el = document.querySelector(q); if (!el) return null; const c = getComputedStyle(el); return c.display !== 'none' && c.visibility !== 'hidden' && el.getClientRects().length > 0; }; return { main: vis('main#contenu'), contenu: vis('main#contenu .card, main#contenu table'), topbar: vis('.topbar'), menu: vis('[data-menu-lateral]'), titre: vis('#titre-module'), titreL: (document.querySelector('#titre-module') || {}).offsetWidth }; });
  ok('Ctrl+P hors d’un rapport : l’écran en cours s’imprime avec son titre, sans en-tête ni menu (plus de pages blanches)', imp.main === true && imp.contenu === true && imp.topbar === false && imp.menu === false && imp.titre === true && imp.titreL > 40, imp);
  await page.emulateMedia({ media: 'screen' }); await page.locator('[data-imprimer-liste]').first().click(); await page.waitForTimeout(600);
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200);
  const imp2 = await page.evaluate(() => { const v = (q) => { const el = document.querySelector(q); return el ? getComputedStyle(el).visibility : null; }; return { rapport: v('.report'), page: v('main#contenu .card, main#contenu h3'), titre: v('#titre-module') }; });
  ok('avec un rapport ouvert : le rapport seul est imprimé', imp2.rapport === 'visible' && imp2.page === 'hidden', imp2);
  await page.emulateMedia({ media: 'screen' }); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('ERREURS bureau:', errors.join(' | ') || 'aucune'); if (errors.length) ko++; await browser.close();
}

// ===== téléphone : lieu en cours, « À faire » ; anglais =====
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  const sheet = () => page.locator('.overlay').last();
  ok('téléphone : plus de barre des espaces ; le lieu en cours (espace) au-dessus des modules', !(await page.locator('nav.navbar').isVisible().catch(() => false)) && (await page.locator('[data-lieu-tel]').isVisible()) && /Vinification/.test(await page.locator('[data-lieu-tel]').innerText()) && (await page.locator('[data-sous-onglets-espace] [role=tab]').count()) >= 3, await page.locator('[data-lieu-tel]').innerText());
  const largeur = await page.evaluate(() => document.documentElement.scrollWidth);
  await page.locator('[data-lieu-tel]').click(); await page.waitForTimeout(350);
  ok('… il ouvre le menu de tous les espaces et modules', (await page.locator('[data-menu-modules]').count()) === 1 && largeur <= 390, largeur);
  await page.locator('[data-menu-module="cave"]').click(); await page.waitForTimeout(500);
  ok('module seul (Cave) : son nom comme lieu en cours, pas de barre de modules', /Cave/.test(await page.locator('[data-lieu-tel]').innerText()) && (await page.locator('[data-sous-onglets-espace]').count()) === 0);
  const items = await page.locator('[data-barre-basse] [data-barre-basse-item]').evaluateAll((L) => L.map((b) => b.getAttribute('data-barre-basse-item')));
  ok('barre du bas : Cuverie · ＋ Opération · Ma journée (0.107.0-alpha.1, à la place de « À faire ») · Recherche · Menu', items.join() === 'cuverie,operation,afaire,recherche,menu', items);
  const b = page.locator('[data-barre-basse-item="afaire"]'); const pastille = await b.locator('.bb-pastille').innerText().catch(() => '');
  await b.click(); await page.waitForTimeout(350);
  await sheet().locator('[data-sheet-sub]').click(); await page.waitForTimeout(150); // au téléphone, le sous-titre d'une fiche est replié derrière « ⓘ »
  // 0.107.0-alpha.1 (choix validé) : « Ma journée » remplace « À faire » — tâches du jour ligne par ligne, puis ce que signalent les autres modules
  const L = await page.locator('[data-journee-autres] [data-a-faire-module]').evaluateAll((X) => X.map((x) => [x.getAttribute('data-a-faire-module'), (x.querySelector('.chip') || {}).innerText || '']));
  const nJ = parseInt(await page.locator('[data-ma-journee]').getAttribute('data-ma-journee'), 10); const total = nJ + L.reduce((s, x) => s + (parseInt(x[1], 10) || 0), 0);
  ok('« Ma journée » : tâches du jour et ce que les autres modules signalent ; le total est celui de la pastille', (await page.locator('[data-ma-journee]').count()) === 1 && (!pastille || total === parseInt(pastille, 10)) && /Aujourd’hui/.test(await txt(sheet())), { L, nJ, pastille });
  const premier = L.length ? L[0][0] : 'previsions'; await page.locator(`[data-a-faire-module="${premier}"]`).first().click(); await page.waitForTimeout(600);
  ok('… une ligne ouvre son module', (await page.locator('[data-ma-journee]').count()) === 0 && (await page.locator('main#contenu').getAttribute('data-onglet')) !== null && new RegExp(premier === 'previsions' || premier === 'ops' ? 'Vinification' : '.').test(await page.locator('[data-lieu-tel]').innerText()), await page.locator('[data-lieu-tel]').innerText());
  // Dégorgement au téléphone : pages et largeur
  await page.click('#tab-degorgement'); await page.waitForTimeout(500);
  ok('téléphone : Dégorgement ouvert par le menu, ses pages (quatre depuis 0.104.0-alpha.1), aucune page plus large que l’écran', (await page.locator('[data-degorgement]').count()) === 1 && (await page.locator('main [role=tablist]').first().locator('[role=tab]').count()) === 4 && (await page.evaluate(() => document.documentElement.scrollWidth)) <= 390);
  // anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1800);
  ok('anglais : « My day » dans la barre du bas', /My day/.test(await page.locator('[data-barre-basse-item="afaire"]').innerText()), await page.locator('[data-barre-basse-item="afaire"]').innerText());
  await page.locator('[data-barre-basse-item="afaire"]').click(); await page.waitForTimeout(350);
  await sheet().locator('[data-sheet-sub]').click(); await page.waitForTimeout(150);
  const en = await txt(sheet());
  ok('anglais : fenêtre « My day » traduite', /My day/.test(en) && /Today/.test(en) && !/Ma journée|Aujourd’hui|Ouvrir le module/.test(en), en.slice(0, 200));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('#tab-degorgement'); await page.waitForTimeout(500);
  const enD = await page.locator('main [role=tablist]').first().locator('[role=tab]').allInnerTexts();
  ok('anglais : pages du Dégorgement traduites (« Disgorge », « Dressing & shipping »)', /Disgorge/.test(enD[0]) && /Dressing & shipping/.test(enD[2]), enD);
  console.log('ERREURS téléphone:', errors.join(' | ') || 'aucune'); if (errors.length) ko++; await browser.close();
}

console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt165 : TOUT PASSE'); process.exit(ko ? 1 : 0);
