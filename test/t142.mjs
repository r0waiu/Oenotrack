// 0.76.0-alpha.1 : audit d'ergonomie (constats E01–E22, lots 1 à 5 validés) — en-tête sur une ligne, cinq espaces métier (Vendanges,
// Vinification, Bouteilles, Qualité & stocks, Traçabilité & registres), ⚙ Paramètres et ? Comment faire dans l'en-tête, « ＋ Opération »
// depuis tout écran (recherche d'abord), libellés en casse normale (unités exactes), menu des Paramètres en liste, actions de ligne
// « Modifier » + « ⋯ », Hygiène « à traiter » d'abord, ordre source → destination → volume, états vides avec action ; téléphone : barre
// du bas (Cuverie, ＋ Opération, À faire, Recherche, Menu), menu des modules, tableaux en cartes, aucune page plus large que l'écran ;
// anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
// 0.84.0-alpha.1 : espace « Bouteilles » retiré (Tirages, Cave, Dégorgement, Mise en bouteille en entrées seules) ; au bureau, menu latéral
const ESPACES = ['vinification', 'vendanges', 'labo', 'tirage', 'cave', 'degorgement', 'mise', 'intrants', 'entretien', 'tracabilite']; // 0.97.0-alpha.1
const ENTREES = '.navtabs :is([role=tab], .menu-lat-item)[id^="tab-"]:not([data-niveau="module"])';
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  const ov = () => page.locator('.overlay').last();
  // en-tête sur une ligne, cinq espaces, Paramètres dans l'en-tête
  const hHdr = await page.locator('.hdr-ligne').first().evaluate((e) => e.getBoundingClientRect().height);
  ok('en-tête sur une seule ligne au bureau (moins de 80 px de haut)', hHdr < 80, hHdr);
  const tabs = await page.locator(ENTREES).evaluateAll((L) => L.map((b) => b.id.slice(4)));
  ok('menu : les espaces métier et les entrées seules, dans l’ordre, sans Paramètres', tabs.join() === ESPACES.join(), tabs);
  const lib = await page.locator(ENTREES).allInnerTexts();
  ok('… libellés : Vinification, Vendanges, Analyses & dégustation, Tirages, Intrants & Stocks, Hygiène & matériel, Traçabilité & registres', ['Vinification', 'Vendanges', 'Analyses & dégustation', 'Tirages', 'Intrants & Stocks', 'Hygiène & matériel', 'Traçabilité & registres'].every((l) => lib.some((x) => x.startsWith(l))), lib);
  ok('… avec « ＋ Opération » en tête du menu latéral', (await page.locator('[data-menu-lateral] [data-nouvelle-op-global]').isVisible()));
  ok('en-tête : ⚙ Paramètres (#tab-params) et « ? » Comment faire', (await page.locator('header #tab-params').count()) === 1 && (await page.locator('header [data-aide-bouton]').count()) === 1);
  // sous-onglets d'un espace ; Pressoir seul dans Vendanges : pas de sous-onglet
  await page.locator('#tab-labo').click(); await page.waitForTimeout(400);
  const sous = await page.locator('[data-onglet-groupe="labo"] :is([role=tab], .menu-lat-item)').allInnerTexts();
  ok('Analyses & dégustation : Analyses et Dégustation en sous-onglets (0.97)', sous.length === 2 && /Analyses/.test(sous[0]) && /Dégustation/.test(sous[1]), sous);
  await page.locator('#tab-vendanges').click(); await page.waitForTimeout(400);
  ok('Vendanges : le Pressoir s’ouvre directement (pas de barre de sous-onglets)', (await page.locator('[data-onglet-groupe]').count()) === 0 && /Pesées|Pressurages/.test(await txt(page.locator('main'))));
  // « ＋ Opération » depuis un autre espace : Opérations ouvertes, choix ouvert, recherche prête
  await page.locator('[data-nouvelle-op-global]').click(); await page.waitForTimeout(700);
  const foc = await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-nouvelle-op-recherche'));
  ok('« ＋ Opération » depuis Vendanges : Vinification › Opérations, choix des opérations ouvert, recherche active', (await page.locator('#tab-ops:is([aria-selected="true"], [aria-current])').count()) === 1 && (await page.locator('[data-nouvelle-op-panneau]').count()) === 1 && foc);
  const ordre = await page.locator('[data-nouvelle-op-panneau]').evaluate((p) => { const r = p.querySelector('[data-nouvelle-op-recherche]'); const ia = p.querySelector('.nouvelle-op-ia'); return !ia || (r.compareDocumentPosition(ia) & 4) !== 0; });
  ok('… la recherche vient avant la saisie par l’assistant IA', ordre);
  // transfert : source → destination → volume
  await page.locator('[data-nouvelle-op-recherche]').fill('Transfert'); await page.waitForTimeout(300);
  await page.locator('[data-nouvelle-op-panneau] button', { hasText: /^→?\s*Transfert$/ }).first().click().catch(async () => { await page.locator('[data-nouvelle-op-panneau] button', { hasText: 'Transfert' }).first().click(); });
  await page.waitForTimeout(600);
  const pos = await ov().evaluate((o) => ['portionId', 'destId', 'volL'].map((k) => { const e = o.querySelector(`[data-champ="${k}"]`); return e ? e.getBoundingClientRect().top + e.getBoundingClientRect().left / 10000 : -1; }));
  ok('transfert : portion source, puis destination, puis volume (« ⤒ Remplir la destination » juste après)', pos.every((x) => x >= 0) && pos[0] <= pos[1] && pos[1] < pos[2], pos);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  // libellés en casse normale ; titres des tuiles en petites capitales ; unités exactes
  const casse = await page.evaluate(() => { const l = document.querySelector('label.lbl, .lbl:not(.kpi-lbl)'); const k = document.querySelector('.kpi-lbl'); return [l ? getComputedStyle(l).textTransform : '', k ? getComputedStyle(k).textTransform : '']; });
  ok('libellés en casse normale, titres des tuiles en petites capitales', casse[0] === 'none' && casse[1] === 'uppercase', casse);
  await page.click('#tab-cuverie'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /^Liste$/ }).first().click().catch(() => {}); await page.waitForTimeout(300);
  const unites = await page.evaluate(() => [...document.querySelectorAll('.tbl th.th-unite')].map((t) => [t.textContent, getComputedStyle(t).textTransform]));
  ok('en-têtes avec unité (hL, °C…) gardés tels quels', unites.length === 0 || unites.every((u) => u[1] === 'none' && /hL|mg\/L|°C|g\/L|%|kg|L\b/.test(u[0])), unites);
  // Paramètres : menu en liste avec barre d'accent
  await page.locator('#tab-params').click(); await page.waitForTimeout(500);
  const pi = await page.evaluate(() => { const a = document.querySelector('[data-params-item][aria-selected="true"]'); return a ? [a.className, getComputedStyle(a, '::before').width] : null; });
  ok('Paramètres : rubriques en liste, rubrique ouverte avec barre d’accent (plus de boutons encadrés)', pi && /params-item/.test(pi[0]) && /actif/.test(pi[0]) && !/btn/.test(pi[0]) && pi[1] === '3px', pi);
  ok('… ⚙ de l’en-tête marqué comme page en cours', (await page.locator('#tab-params[aria-current="page"]').count()) === 1);
  // Analyses : « Modifier » + « ⋯ », Supprimer dans le menu (confirmation, Annuler)
  await page.click('#tab-analyses'); await page.waitForTimeout(500);
  ok('Analyses : « Modifier » et « ⋯ » sur chaque ligne, plus de bouton « Supprimer » visible', (await page.locator('[data-ligne-actions]').count()) > 0 && (await page.locator('main [data-ligne-actions] .btn-danger').count()) === 0);
  await page.locator('[data-ligne-menu]').first().click(); await page.waitForTimeout(200);
  await page.locator('[data-ligne-supprimer]').first().click(); await page.waitForTimeout(300);
  ok('… « Supprimer… » dans « ⋯ » demande confirmation, focus sur « Annuler »', (await page.locator('[data-cfm-annuler]').count()) === 1 && (await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-cfm-annuler'))));
  await page.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
  // Hygiène : à traiter d'abord
  await page.click('#tab-hygiene'); await page.waitForTimeout(500);
  const nA = await page.locator('[data-hyg-carte]').count(); const tv = await page.locator('[data-hyg-tout-voir]').innerText();
  await page.locator('[data-hyg-tout-voir]').click(); await page.waitForTimeout(300); const nT = await page.locator('[data-hyg-carte]').count();
  ok('Hygiène : seulement ce qui est à traiter, « Tout voir (n) » montre toutes les cibles', nA > 0 && nA < nT && new RegExp(`\\(${nT}\\)`).test(tv) && (await page.locator('[data-hyg-cartes="tout"]').count()) === 1, [nA, nT, tv]);
  // pas de pictogramme en tête des sous-onglets (⚙ Réglages gardé)
  const st = await page.locator('main .subtab').allInnerTexts();
  ok('sous-onglets sans pictogramme de tête (⚙ Réglages gardé)', st.length > 0 && st.every((s) => /^[\p{L}⚙(«]/u.test(s.trim())) && st.some((s) => /⚙/.test(s)), st);
  // états vides avec action (base vidée)
  await page.locator('#tab-vinification').click(); await page.waitForTimeout(300);
  await page.locator('button', { hasText: 'Réinitialiser à vide' }).first().click(); await page.waitForTimeout(300); await ov().locator('button', { hasText: 'Tout effacer' }).click(); await page.waitForTimeout(800);
  await page.click('#tab-analyses'); await page.waitForTimeout(400);
  ok('liste vide : ce qu’elle contiendra et « ＋ Nouvelle analyse »', (await page.locator('[data-vide-action="analyses"]').count()) === 1 && /Aucune analyse enregistrée/.test(await txt(page.locator('[data-vide-action="analyses"]'))));
  await page.locator('[data-vide-action="analyses"] [data-vide-action-btn]').click(); await page.waitForTimeout(400);
  ok('… le bouton ouvre la saisie', (await page.locator('.overlay').count()) > 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('#tab-hygiene'); await page.waitForTimeout(400);
  ok('… Hygiène vide : « Aucune entrée d’hygiène » avec « ＋ Nouvelle entrée »', (await page.locator('[data-vide-action="hygiene"] [data-vide-action-btn]').count()) === 1);
  await page.screenshot({ path: SC + '/shots/t142-bureau.png' });
  ok('aucune erreur (bureau)', !errors.length, errors);
  await browser.close();
}
// téléphone : barre du bas, menu des modules, tableaux en cartes
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  const bb = await page.locator('[data-barre-basse] [data-barre-basse-item]').evaluateAll((L) => L.map((b) => b.getAttribute('data-barre-basse-item')));
  ok('téléphone : barre du bas Cuverie, ＋ Opération, À faire, Recherche, Menu', bb.join() === 'cuverie,operation,afaire,recherche,menu' && (await page.locator('[data-barre-basse]').isVisible()), bb);
  const bas = await page.locator('[data-barre-basse]').evaluate((e) => [e.getBoundingClientRect().bottom, innerHeight]);
  ok('… fixée en bas de l’écran', Math.abs(bas[0] - bas[1]) < 2, bas);
  ok('… « ＋ Opération » de la barre des onglets masqué (il est en bas)', !(await page.locator('[data-nouvelle-op-global]').isVisible()));
  await page.locator('[data-barre-basse-item="operation"]').click(); await page.waitForTimeout(700);
  ok('« ＋ Opération » (bas) : Opérations, choix ouvert', (await page.locator('#tab-ops:is([aria-selected="true"], [aria-current])').count()) === 1 && (await page.locator('[data-nouvelle-op-panneau]').count()) === 1);
  await page.locator('[data-barre-basse-item="recherche"]').click(); await page.waitForTimeout(300);
  ok('« Recherche » : la recherche globale prend le focus', await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('[data-recherche-globale]'))));
  await page.locator('[data-barre-basse-item="menu"]').click(); await page.waitForTimeout(400);
  const mm = await page.locator('[data-menu-modules] [data-menu-module]').evaluateAll((L) => L.map((b) => b.getAttribute('data-menu-module')));
  ok('« Menu » : tous les modules par espace, Paramètres, aide et visite', ['pressoir', 'cuverie', 'tirage', 'analyses', 'degustation', 'intrants', 'hygiene', 'trace', 'registres', 'params'].every((m) => mm.includes(m)) && (await page.locator('[data-menu-espace]').count()) === 10 && // 0.97.0-alpha.1 : cinq espaces + cinq entrées seules (Intrants)
    (await page.locator('[data-menu-aide]').count()) === 1 && (await page.locator('[data-menu-visite]').count()) === 1, mm);
  await page.locator('[data-menu-module="params"]').click(); await page.waitForTimeout(500);
  ok('… Paramètres ouverts depuis le menu, menu refermé', (await page.locator('[data-params]').count()) === 1 && (await page.locator('[data-menu-modules]').count()) === 0);
  await page.locator('[data-barre-basse-item="menu"]').click(); await page.waitForTimeout(300); await page.locator('[data-menu-module="hygiene"]').click(); await page.waitForTimeout(500);
  const large = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('Hygiène au téléphone : journal en cartes, aucune page plus large que l’écran', (await page.locator('main .tbl-cartes').count()) > 0 && large <= 391, large);
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  ok('Cuverie : « Affichage et légende » replié', (await page.locator('details[data-cuverie-affichage]').count()) === 1 && !(await page.locator('details[data-cuverie-affichage]').evaluate((d) => d.open)));
  const kpi = await page.evaluate(() => { const k = document.querySelector('main .kpi'); return k ? getComputedStyle(k.parentElement).overflowX : ''; });
  ok('… tuiles d’indicateurs sur une ligne qui défile', kpi === 'auto' || kpi === 'scroll' || kpi === '', kpi);
  const lw = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('… aucune page plus large que l’écran', lw <= 391, lw);
  await page.screenshot({ path: SC + '/shots/t142-telephone.png' });
  ok('aucune erreur (téléphone)', !errors.length, errors);
  await browser.close();
}
// anglais
{
  const { browser, page, errors } = await open({ init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" }, viewport: { width: 1280, height: 900 } });
  await page.waitForTimeout(500);
  const lib = (await page.locator(ENTREES).allInnerTexts()).join(' | ');
  ok('anglais : espaces traduits (Harvest, Tirage, Analyses & tasting, Hygiene & equipment, Traceability & registers), « ＋ Operation »', /Harvest/.test(lib) && /Tirage/.test(lib) && !/Bottles/.test(lib) && /Analyses & tasting/.test(lib) && /Hygiene & equipment/.test(lib) && /Traceability & registers/.test(lib) && /＋\s*Operation/.test(await page.locator('[data-nouvelle-op-global]').innerText()), lib);
  await page.locator('#tab-entretien').click(); await page.waitForTimeout(300); await page.click('#tab-hygiene'); await page.waitForTimeout(500);
  ok('… Hygiène : « To deal with » et « See all (n) »', /To deal with/.test(await page.locator('main').innerText()) && /See all \(\d+\)/.test(await page.locator('[data-hyg-tout-voir]').innerText()));
  ok('aucune erreur (anglais)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t142)'); process.exitCode = ko ? 1 : 0;
