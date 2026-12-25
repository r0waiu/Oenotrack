// 0.132.0-alpha.1 : jeu d'exemple « maison à deux vignobles » (Champagne et Val de Loire) — l'application l'ouvre déjà construit
// (données embarquées) ; parcours de tous les onglets et de leurs sous-onglets sans erreur ; ce qu'il montre (trois sites, rouges, tries,
// cuve close, emplacements, remise en cercle, dégustations et projets d'assemblage, échantillons, DRM et titres de mouvement activés,
// audit) ; fiche d'un lot du second vignoble ; « Ma journée » ; « Recharger le jeu d'exemple » ; le harnais garde le jeu d'origine pour
// les tests écrits avant ; anglais au téléphone. Données fictives.
import { open, declaration, tracabilite } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const MODULES = ['cuverie', 'ops', 'previsions', 'plan', 'pressoir', 'analyses', 'degustation', 'tirage', 'cave', 'degorgement', 'mise', 'intrants', 'hygiene', 'equipements', 'trace', 'registres'];
const SOUS = 'main [role=tablist] [role=tab]';
const etat = (page) => page.evaluate(() => ({ err: !!document.querySelector('[data-erreur-module],[data-erreur-application]'), n: document.querySelector('main').innerText.trim().length }));
const aller = async (page, id) => { await page.click('#tab-' + id); await page.waitForTimeout(450); };
const sous = async (page, re) => { await page.locator(SOUS).filter({ hasText: re }).first().click(); await page.waitForTimeout(450); return txt(page.locator('main')); };

{ // ---- bureau, en français ----
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-16T09:00:00' });
  const d = await db(page);
  ok('1 : l’application ouvre le jeu « maison à deux vignobles » — trois sites, plus de 190 opérations, marqué comme exemple', d.meta.exemple === true && d.sites.length === 3 && d.sites.some((s) => s.nom === 'Chai de Saumur') && d.ops.length > 190 && /exemple fictif/.test((d.entreprise || {}).nom || ''), { sites: d.sites.map((s) => s.nom), ops: d.ops.length });
  ok('1 : même base que celle que le constructeur rend (données embarquées à jour)', await page.evaluate(() => JSON.stringify(normalizeDb(exempleDonnees())) === JSON.stringify(normalizeDb(exempleDb()))));
  ok('1 : relu en moins de 100 ms (le constructeur n’est pas rejoué à l’ouverture)', await page.evaluate(() => { const t = performance.now(); exempleDonnees(); return performance.now() - t; }) < 100);
  ok('1 : documents expérimentaux activés dans l’exemple (DRM, déclarations de tirage, titres de mouvement, remise en cercle, transvasage)', ['drm', 'declarationsTirage', 'titresMouvement', 'remiseCercle', 'transvasage'].every((k) => d.settings.experimental && d.settings.experimental[k] === true), d.settings.experimental);

  // 2. tous les onglets, tous les sous-onglets
  const vus = []; const pb = [];
  for (const id of MODULES) {
    await aller(page, id); const n = await page.locator(SOUS).count();
    for (let i = 0; i < Math.max(1, n); i++) {
      if (n) { if (i >= await page.locator(SOUS).count()) break; await page.locator(SOUS).nth(i).click(); await page.waitForTimeout(300); }
      const e = await etat(page); vus.push(`${id}/${i}`); if (e.err || e.n < 40) pb.push(`${id}/${i} ${e.err ? 'erreur' : 'vide'}`);
    }
  }
  ok(`2 : ${vus.length} pages parcourues (16 modules et leurs sous-onglets) — aucune erreur d’affichage, aucune page vide`, vus.length >= 60 && pb.length === 0, pb);
  await page.click('#tab-params'); await page.waitForTimeout(500); const items = await page.$$eval('[data-params-item]', (L) => L.map((e) => e.getAttribute('data-params-item'))); const np = items.length; const pbp = [];
  for (const it of items) { // une rubrique déplacée dans son module quitte Paramètres : on y revient avant la suivante
    if (!(await page.locator(`[data-params-item="${it}"]`).count())) { await page.click('#tab-params'); await page.waitForTimeout(400); }
    await page.locator(`[data-params-item="${it}"]`).first().click(); await page.waitForTimeout(300); const e = await etat(page); if (e.err || e.n < 40) pbp.push(it); }
  ok(`2 : Paramètres — ${np} rubriques parcourues sans erreur`, np >= 20 && pbp.length === 0, pbp);
  ok('2 : aucune erreur de la page pendant le parcours', errors.length === 0, errors);

  // 3. ce que le jeu montre
  await aller(page, 'cuverie'); await sous(page, /Plan de cave/); await page.locator('main button:has-text("Chai de Saumur")').first().click(); await page.waitForTimeout(500); let t = await txt(page.locator('main'));
  ok('3 : Cuverie — le chai de Saumur, ses zones, ses cuves, un contenant masqué du plan', /Chai de Saumur 19 contenants/.test(t) /* 0.137.0-alpha.1 : cuves S10 et S11 */ && /Cuverie inox/.test(t) && /Chai à barriques/.test(t) && /Cuve S1/.test(t) && await page.locator('[data-plan-masques]').count() === 1, t.slice(0, 600));
  t = await sous(page, /Barèmes de jaugeage/); ok('3 : Cuverie › Barèmes — le barème de la cuve S3', /Cuve S3/.test(t));
  await aller(page, 'pressoir'); t = await txt(page.locator(SOUS).first().locator('xpath=..'));
  ok('3 : Pressoir — « Encuvage & écoulage » et « Tries » proposés', /Encuvage/.test(t) && /Tries/.test(t), t);
  t = await sous(page, /Encuvage/); ok('3 : Pressoir › Encuvage & écoulage — la vendange de Cabernet franc : 5 400 kg, goutte, presse, rendement réel', /VR26-S1/.test(t) && /5 400/.test(t) && /32,80 hL/.test(t) && /6,40 hL/.test(t) && /72,6 L\/100 kg/.test(t), t.slice(-400));
  t = await sous(page, /Tries/); ok('3 : Pressoir › Tries — trois tries du Coteau des Brumes', /Coteau des Brumes/.test(t), t.slice(0, 300));
  await aller(page, 'cave'); t = await sous(page, /Emplacements/); ok('3 : Cave › Emplacements — caves, galeries, travées', /Caves de l’avenue/.test(t) && /Travée 01/.test(t), t.slice(0, 300));
  t = await sous(page, /Remise en cercle/); ok('3 : Cave › Remise en cercle — le lot RC26-01 et sa déclaration déposée', /RC26-01/.test(t) && /RC-2026-01/.test(t) && /dépos/i.test(t), t.slice(0, 400));
  await aller(page, 'mise'); t = await sous(page, /Mettre/); ok('3 : Mise en flacons — trois mises du chantier de Saumur, dont la cuve close', /SC25-M1/.test(t) && /SB26-M1/.test(t) && /CC26-M1/.test(t), t.slice(0, 300));
  await aller(page, 'degustation'); t = await txt(page.locator('main')); ok('3 : Dégustation — trois séances', /DG-2026-001/.test(t) && /DG-2026-003/.test(t), t.slice(0, 300));
  t = await sous(page, /Projets d’assemblage/); ok('3 : Dégustation › Projets d’assemblage — PA-2026-001 décidé', /PA-2026-001/.test(t) && /Décidé/i.test(t), t.slice(0, 300));
  await aller(page, 'analyses'); t = await sous(page, /Échantillons/); ok('3 : Analyses › Échantillons — trois échantillons codés en attente', /Échantillons \(3\)/.test(t) && /EC26-000[234]/.test(t), t.slice(0, 500));
  await declaration(page, 'titres'); t = await txt(page.locator('main')); ok('3 : Registres › Titres de mouvement — un DAE déposé, un MVV en brouillon', /DAE26-0001/.test(t) && /MVV26-0001/.test(t), t.slice(0, 400));
  await declaration(page, 'drm'); t = await txt(page.locator('main')); ok('3 : Registres › DRM — affichée (document expérimental activé), bandeau « à vérifier »', await page.locator('[data-doc-experimental]').count() >= 1 && /Saumur/.test(t), t.slice(0, 300));
  await tracabilite(page, 'audit'); t = await txt(page.locator('main')); ok('3 : Traçabilité › Mode audit — l’audit bio en cours', /Camille Lenoir/.test(t) || /Audit/i.test(t), t.slice(0, 300));
  await aller(page, 'hygiene'); t = await sous(page, /Plan de nettoyage/); ok('3 : Hygiène › Plan de nettoyage — les barriques et la cuve close du chai de Saumur', /Barriques du chai de Saumur/.test(t) && /Cuve close CC1/.test(t));

  // 4. fiche d'un lot du second vignoble par la recherche de l'en-tête
  const rg = page.locator('[data-recherche-globale] input'); await rg.fill('GR26-S1'); await page.waitForTimeout(500); await page.locator('#recherche-g-o0').click(); await page.waitForTimeout(800);
  t = await txt(page.locator('.sheet').last());
  ok('4 : fiche du lot GR26-S1 — Saumur-Champigny, Cabernet franc et complantation, barriques', /GR26-S1/.test(t) && /Saumur-Champigny/.test(t) && /Barrique S0/.test(t) && !(await etat(page)).err, t.slice(0, 500));
  ok('4 : composition — part « en complantation » signalée', /complantation/i.test(t), t.slice(0, 900));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // 5. « Ma journée »
  await page.locator('[data-ma-journee-ouvrir]').click(); await page.waitForTimeout(600);
  const mj = page.locator('[data-ma-journee]'); t = await txt(mj);
  ok('5 : « Ma journée » — opérations à réaliser, ouillages, hygiène', await mj.count() === 1 && +(await mj.getAttribute('data-ma-journee')) > 5 && /Sulfitage/.test(t), t.slice(0, 400));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);

  // 6. « Recharger le jeu d'exemple » : nouveau texte, même jeu
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return b; });
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="sauvegarde"]').click(); await page.waitForTimeout(500);
  await page.locator('button:has-text("Recharger le jeu d’exemple")').first().click(); await page.waitForTimeout(400);
  t = await txt(page.locator('[role=alertdialog], [role=dialog]').last());
  ok('6 : confirmation — « une maison fictive à deux vignobles (Champagne et Val de Loire) »', /maison fictive à deux vignobles \(Champagne et Val de Loire\)/.test(t), t);
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500);
  const d2 = await db(page);
  ok('6 : jeu rechargé — mêmes opérations, mêmes lots, trois sites', d2.ops.length === d.ops.length && d2.lots.length === d.lots.length && d2.sites.length === 3 && d2.meta.exemple === true, { ops: d2.ops.length, lots: d2.lots.length });
  ok('erreurs de la page (bureau)', errors.length === 0, errors);
  await page.screenshot({ path: SC + '/shots/t208-bureau.png' });
  await browser.close();
}

{ // ---- le harnais garde le jeu d'exemple d'origine pour les tests écrits avant ----
  const { browser, page, errors } = await open({});
  const d = await db(page);
  ok('7 : sans « jeu: complet », le harnais ouvre le jeu d’exemple d’origine (deux sites, 104 opérations)', d.sites.length === 2 && d.ops.length === 104 && d.meta.exemple === true, { sites: d.sites.length, ops: d.ops.length });
  ok('erreurs de la page (jeu d’origine)', errors.length === 0, errors);
  await browser.close();
}

{ // ---- téléphone, en anglais ----
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-16T09:00:00', viewport: { width: 390, height: 800 }, mobile: true, locale: 'en-GB' });
  const pb = [];
  for (const id of ['cuverie', 'ops', 'pressoir', 'cave', 'degustation', 'hygiene', 'registres']) {
    await aller(page, id); const e = await etat(page); const large = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
    if (e.err || e.n < 40 || large) pb.push(`${id}${e.err ? ' erreur' : ''}${large ? ' trop large' : ''}`);
  }
  ok('8 : téléphone, en anglais — sept modules sans erreur, jamais plus larges que l’écran', pb.length === 0, pb);
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="sauvegarde"]').click(); await page.waitForTimeout(500);
  await page.locator('button:has-text("Reload the sample data")').first().click().catch(() => {}); await page.waitForTimeout(400);
  const t = await txt(page.locator('[role=alertdialog], [role=dialog]').last());
  ok('8 : confirmation traduite — « two vineyards (Champagne and Loire Valley) »', /two vineyards \(Champagne and Loire Valley\)/.test(t), t);
  ok('erreurs de la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUT PASSE'); process.exit(ko ? 1 : 0);
