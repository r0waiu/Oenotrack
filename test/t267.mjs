// 0.186.0-alpha.1 : déclarations et titres de mouvement — contrôle de la DRM avant envoi (points avec lien, jamais bloquants), MVV de raisins depuis
// les pesées d'un vendeur, pièces jointes et documents cités d'un titre, prix d'un DSA, n° de Gamma 2 dans l'opération et sa fiche, déclaration de
// production (produits associés, fournisseur étranger, n° de site), déclaration de récolte (lies, enrichissement, lignes P1 et P2) ; téléphone à
// 360 px, anglais. Jeu d'exemple complet, données fictives.
import { open, declaration } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : ''); const erreurs = [];
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const haut = (page) => page.locator('.overlay').last();
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1100 }, jeu: 'complet' }); await page.evaluate(() => finEssai(true)); page.setDefaultTimeout(9000); const w = (n) => page.waitForTimeout(n || 350);
  // 1. DRM
  await declaration(page, 'drm'); const drm = page.locator('[data-drm]'); const periode = async (v) => { await drm.locator('select[aria-label="Période de la DRM"]').selectOption(v); await w(700); }; await periode('M:2026-11');
  const pts = drm.locator('[data-drm-points]'); ok('1. contrôle avant envoi : points à vérifier (aucune DRM antérieure déposée, flacons expédiés non saisis), jamais bloquants', +(await pts.getAttribute('data-drm-points')) >= 2 && (await drm.locator('[data-drm-point="expedies"]').count()) >= 1 && /ne bloquent pas/.test(await txt(drm)) && !(await drm.locator('[data-drm-deposer]').isDisabled().catch(() => true)) , await txt(pts));
  await drm.locator('[data-drm-point-ouvrir="expedies"]').first().click(); await w(300); ok('1. lien vers les saisies des bouteilles : à l’écran', await drm.locator('[data-drm-saisies]').evaluate((e) => { const r = e.getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }));
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); window.__p = d.ops.filter((o) => o.type === 'sortie').length; });
  await page.screenshot({ path: SC + '/shots/t267-drm.png' });
  // 2. MVV de raisins
  await declaration(page, 'titres'); await page.locator('[data-titres-pesees]').click(); await w(400); let f = haut(page); const V = f.locator('select[aria-label="Vendeur des raisins"]'); const vend = await V.locator('option').evaluateAll((L) => L.filter((o) => o.value).map((o) => [o.value, o.textContent])); await V.selectOption(vend.find((x) => /Marchand/.test(x[1]))[0]); await w(300);
  await f.locator('[data-titre-pesees-tout]').click(); await w(200); const nP = await f.locator('[data-titre-pesee]').count(); ok('2. pesées sans titre d’un vendeur : toutes cochées, kilos additionnés', nP >= 2 && /kg/.test(await txt(f)) && (await f.locator(`[data-titre-pesees-ok="${nP}"]`).count()) === 1, await txt(f));
  await f.locator('[data-titre-pesees-ok]').click(); await w(700); f = haut(page);
  ok('2. MVV d’enlèvement prérempli : raisins (M001), un produit par cépage et revendication, poids et caisses', (await f.locator('[data-titre-form="mvv"]').count()) === 1 && (await f.locator('[data-titre-enlevement]').count()) === 1 && (await f.locator('[data-titre-produit="0"]').inputValue()) === 'M001' && +(await f.locator('[data-titre-articles]').getAttribute('data-titre-articles')) >= 2, await txt(f));
  await page.screenshot({ path: SC + '/shots/t267-raisins.png' });
  await f.locator('[data-titre-heure]').fill('14:00'); await f.locator('button.btn-primary').last().click(); await w(700); f = haut(page); let d = await db(page); const t = d.titresMouvement.find((x) => x.opIds.length === nP && x.articles.some((a) => a.produit === 'M001'));
  ok('2. enregistré ; pesées reliées dans la fiche du titre, opérations inchangées', !!t && +(await f.locator('[data-titre-operations]').getAttribute('data-titre-operations')) === nP && !d.ops.some((o) => t && t.opIds.includes(o.id) && o.titreId), t);
  // 3. pièce jointe
  await f.locator('[data-titre-pieces] input[type=file]').first().setInputFiles({ name: 'bon-fictif.txt', mimeType: 'text/plain', buffer: Buffer.from('Bon de livraison fictif') }); await w(900); const nm = haut(page); if (/nom/i.test(await txt(nm)) && !(await nm.locator('[data-titre]').count())) { await nm.locator('button.btn-primary').last().click(); await w(900); }
  d = await db(page); ok('3. pièce jointe gardée avec le titre', d.docs.some((x) => x.cible && x.cible.type === 'titre' && x.cible.id === t.id), d.docs.slice(-1)); await page.screenshot({ path: SC + '/shots/t267-fiche.png' });
  await page.keyboard.press('Escape'); await w(400);
  // 4. n° de Gamma 2 dans l'opération et sa fiche ; document cité, prix du DSA
  const S = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const x = b.titresMouvement.find((y) => y.statut === 'depose' && y.reference && (y.opIds || []).length); return x ? { op: x.opIds[0], ref: x.reference } : null; });
  await page.click('#tab-ops'); await w(500); if (await page.locator('[data-nouvelle-op-panneau]').count()) await page.keyboard.press('Escape'); await page.locator('main [role=tab]', { hasText: 'Journal' }).first().click(); await w(500);
  const lg = page.locator(`[data-op-actions="${S.op}"]`).first(); if (!(await lg.count())) { await page.locator('[data-journal-plus]').first().click().catch(() => {}); await w(400); }
  await page.locator(`[data-op-actions="${S.op}"]`).first().getByRole('button', { name: 'Modifier' }).click(); await w(600); f = haut(page); ok('4. l’opération montre le n° rendu par Gamma 2', (await txt(f.locator('[data-op-titre]'))).includes(S.ref), await txt(f.locator('[data-op-titre]')));
  await f.locator('[data-op-titre-ouvrir]').click(); await w(600); ok('4. « Ouvrir le titre » ouvre sa fiche', (await haut(page).locator('[data-titre-statut="depose"]').count()) === 1); await page.keyboard.press('Escape'); await w(400);
  await page.locator(`[data-op-menu="${S.op}"]`).first().click(); await w(250); await page.getByRole('menuitem', { name: 'Fiche d’enregistrement' }).click(); await w(900); ok('4. la fiche d’enregistrement imprimée porte le n° du titre', (await txt(haut(page))).includes(S.ref), (await txt(haut(page))).slice(0, 600)); await page.keyboard.press('Escape'); await w(400);
  await declaration(page, 'titres'); await page.locator('[data-titre-nouveau="dae"]').click(); await w(500); f = haut(page); await f.locator('[data-titre-doc-ajouter]').click(); await f.locator('[data-titre-doc-description="0"]').fill('Certificat fictif'); await f.locator('[data-titre-doc-reference="0"]').fill('REF-1');
  await f.locator('[data-titre-article-ajouter]').click(); await w(200); ok('4. DAE : pas de prix (absent du format)', (await f.locator('[data-titre-prix]').count()) === 0); await f.locator('button.btn-primary').last().click(); await w(700); d = await db(page); ok('4. document cité gardé et montré dans le récapitulatif', d.titresMouvement.slice(-1)[0].documents[0].reference === 'REF-1' && /Certificat fictif : REF-1/.test(await txt(haut(page).locator('[data-titre-rapport]'))), d.titresMouvement.slice(-1)[0]); await page.keyboard.press('Escape'); await w(300);
  await page.locator('[data-titre-nouveau="dsa"]').click(); await w(500); f = haut(page); await f.locator('[data-titre-article-ajouter]').click(); await w(200); ok('4. DSA : prix facultatif', (await f.locator('[data-titre-prix="0"]').count()) === 1); await page.keyboard.press('Escape'); await w(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await w(300); }
  // 5. déclaration de récolte
  await declaration(page, 'recolte'); const R = page.locator('[data-recolte]'); ok('5. relevé des opérations : lies et enrichissement par produit ; lignes P1 et P2 absentes sans vin doux naturel', +(await R.locator('[data-dr-vinif]').getAttribute('data-dr-vinif')) >= 2 && (await R.locator('[data-dr-ligne="P1"]').count()) === 0 && (await R.locator('[data-dr-ligne="Q"]').count()) === 1, await txt(R.locator('[data-dr-vinif]'))); await R.locator('[data-dr-vinif]').scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t267-recolte.png' });
  // 6. déclaration de production
  await declaration(page, 'production'); const P = page.locator('[data-production]'); await P.locator('select[data-dp-type]').selectOption('negociant'); await w(400); await P.locator('[data-dp-creer]').click(); await w(700);
  const reb = P.locator('[data-dp-texte$=":rebCode"]').first(); ok('6. code des rebêches proposé (4B999B)', (await reb.inputValue()) === '4B999B'); const k = (await reb.getAttribute('data-dp-texte')).replace(/:rebCode$/, '');
  await P.locator(`[data-dp-texte="${k}:ident"]`).fill('BE0123456789'); await page.keyboard.press('Tab'); await w(500); ok('6. n° de TVA étranger : adresse et pays demandés, pays proposé', (await P.locator(`[data-dp-texte="${k}:pays"]`).inputValue()) === 'Belgique' && (await P.locator(`[data-dp-texte="${k}:adresse"]`).count()) === 1, await txt(P)); await P.locator(`[data-dp-texte="${k}:adresse"]`).fill('Rue Fictive 1, Bruxelles'); await page.keyboard.press('Tab'); await w(500);
  d = await db(page); ok('6. adresse gardée ; alerte levée', d.declarationsProduction[0].valeurs[k].adresse === 'Rue Fictive 1, Bruxelles' && (await P.locator(`[data-dp-alerte="${k}:adresse"]`).count()) === 0); await page.screenshot({ path: SC + '/shots/t267-production.png' });
  // 7. n° de site
  await page.click('#tab-cuverie'); await w(600); await page.evaluate(() => { document.querySelectorAll('button.sitebtn')[1].click(); }); await w(300); await page.locator('button.sitebtn[title^="Renommer"]').click(); await w(400); f = haut(page); await f.locator('[data-site-code-douane]').fill('123'); await f.locator('button.btn-primary').last().click(); await w(300);
  ok('7. n° de site trop court : refus sous le champ', /13 caractères/.test(await txt(f.locator('[data-champ="codeDouane"]')))); await f.locator('[data-site-code-douane]').fill('51000 0000 0001'); await f.locator('button.btn-primary').last().click(); await w(400); d = await db(page); ok('7. n° de site gardé', d.sites.some((s) => s.codeDouane === '5100000000001'), d.sites.map((s) => s.codeDouane));
  await declaration(page, 'production'); ok('7. n° montré à côté du site', /5100000000001/.test(await txt(page.locator('[data-dp-sites]'))), await txt(page.locator('[data-dp-sites]')));
  erreurs.push(...errors); await browser.close();
}
for (const lg of ['fr', 'en']) {
  const { browser, page, errors } = await open({ viewport: { width: 360, height: 760 }, jeu: 'complet', init: lg === 'fr' ? undefined : { content: `localStorage.setItem('oenotrack-langue','${lg}');` } }); page.setDefaultTimeout(9000); const large = () => page.evaluate(() => document.documentElement.scrollWidth);
  const vus = {}; let L = [];
  for (const n of ['drm', 'titres', 'recolte', 'production']) { await declaration(page, n); L.push([n, await large()]); vus[n] = (await page.locator('main').innerText()).replace(/\s+/g, ' '); await page.screenshot({ path: `${SC}/shots/t267-${lg}-${n}.png` }); }
  ok(`8. ${lg} à 360 px : rien ne dépasse`, L.every((x) => x[1] <= 360), L);
  if (lg === 'en') { await declaration(page, 'drm'); vus.drm += ' ' + (await txt(page.locator('[data-drm-points]'))); ok('8. anglais : contrôle, titres et récolte traduits', !/Contrôle avant envoi|Ces points ne bloquent|MVV de raisins|Relevé dans vos opérations|Lies et bourbes soutirées/.test(Object.values(vus).join(' ')) && /do not block/i.test(vus.drm), vus.drm.slice(0, 900)); }
  erreurs.push(...errors); await browser.close();
}
ok('aucune erreur de page', !erreurs.length, erreurs); console.log(ko ? `${ko} ÉCHEC(S)` : 'OK'); process.exit(ko ? 1 : 0);
