// 0.199.0-alpha.1 : points de l'audit n° 2 laissés à décider — ouiller tous les fûts dus en un geste, dose saisie en g/hL, produit avant fournisseur,
// Cuverie et Cave plus courtes au téléphone, classeur piégé arrêté, pièces vides d'un dossier réunies. Données fictives (jeu d'exemple).
import fs from 'fs'; import { open } from './ui.mjs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
const xlsxVrai = fs.readFileSync((process.env.OENOTRACK_OUTILS || '/opt/npm-tools/node_modules') + '/xlsx/dist/xlsx.full.min.js', 'utf8'); const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: xlsxVrai }); return true; } return false; };
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const w = (p, ms = 350) => p.waitForTimeout(ms); const base = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const fermer = async (p) => { for (let i = 0; i < 6 && (await p.locator('.overlay').count()); i++) { await p.keyboard.press('Escape'); await w(p, 200); const c = p.locator('[data-cfm-ok]'); if (await c.count()) { await c.click(); await w(p, 200); } } };
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2027-01-20T10:00:00', viewport: { width: 1280, height: 900 }, routes }); const F = () => page.locator('.overlay').last();
  // 1. ouiller tous les fûts dus
  await page.locator('[data-ma-journee-ouvrir]').first().click(); await w(page, 600); await page.locator('[data-journee-ouiller]').click(); await w(page, 500);
  const G = page.locator('[data-ouiller-groupes]'); const t = await G.innerText(); ok('1 : fûts réunis par vin, avec le volume qui manque et le vin proposé', Number(await G.getAttribute('data-ouiller-groupes')) >= 3 && /Volume qui manque/.test(t) && /Vin proposé/.test(t) && /à choisir/.test(t), t);
  const n0 = (await base(page)).ops.length; await page.locator('[data-ouiller-ok]').first().click(); await w(page, 800);
  ok('1 : un formulaire, une ligne par fût, le fût déjà plein laissé de côté', (await F().locator('[data-mouv]').count()) === 5 && (await F().locator('[data-mouv-plein-deja]').count()) === 1, await F().locator('[data-mouv]').count());
  await F().locator('.sheet-f button.btn-primary').last().click(); await w(page, 1200); const d = await base(page); const nv = d.ops.slice(n0);
  ok('1 : ouillages enregistrés ensemble (fûts à compléter seulement), même vin, une seule saisie', nv.length === 5 && nv.every((o) => o.type === 'transfert' && o.sousType === 'ouillage' && o.volL > 0 && o.volL < 10) && new Set(nv.map((o) => o.groupe && o.groupe.id)).size === 1 && new Set(nv.map((o) => o.portionId)).size === 1, nv.map((o) => [o.sousType, o.volL, o.groupe]));
  await fermer(page);
  // 2. sulfitage à la dose, produit d'abord
  await page.locator('[data-nouvelle-op-global]').first().click(); await w(page, 500); await page.locator('[data-nouvelle-op-recherche]').fill('sulfitage'); await w(page, 300); await page.locator('[data-op-choix="sulfitage"]').first().click(); await w(page, 700);
  const S = F(); const cuve = S.locator('[data-champ="portionId"] input').first(); await cuve.click(); await w(page, 200); await page.locator('[role=option]').nth(1).click(); await w(page, 400);
  await S.locator('button', { hasText: '＋ Ajouter un intrant' }).click(); await w(page, 300); const L = S.locator('[data-ligne-intrant="0"]'); const lab = await L.locator('.lbl').allInnerTexts();
  ok('2 : le produit se choisit en premier, déjà ouvert sur « En stock »', /Produit/i.test(lab[0]) && (await L.locator('input[aria-label="Fournisseur"]').inputValue()) === 'En stock' && !(await L.locator('input[aria-label="Produit"]').isDisabled()), lab);
  await L.locator('input[aria-label="Produit"]').click(); await w(page, 250); const o1 = await page.locator('[role=option]').first().innerText(); ok('2 : sulfitants proposés d’abord pour un sulfitage', /sulfit|SO/i.test(o1), o1); await page.locator('[role=option]').first().click(); await w(page, 400);
  await L.locator('[aria-label="Dose, intrant 1"]').fill('5'); await w(page, 400); const q = await L.locator('[aria-label="Quantité, intrant 1"]').inputValue(); const vol = await page.evaluate(() => 0);
  const num = (x) => Number(String(x).replace(/\s/g, '').replace(',', '.')); ok('2 : la dose en g/hL donne la quantité', num(q) > 0 && /5,0 g\/hL|5 g\/hL/.test(await S.innerText()), { q, vol });
  await L.locator('[aria-label="Quantité, intrant 1"]').fill(String(num(q) * 2).replace('.', ',')); await w(page, 300); ok('2 : … et la quantité redonne la dose', Math.abs(num(await L.locator('[aria-label="Dose, intrant 1"]').inputValue()) - 10) < 0.2, await L.locator('[aria-label="Dose, intrant 1"]').inputValue());
  await page.screenshot({ path: `${SC}/shots/t290-dose.png` }); await fermer(page);
  // 3. classeur lu à part, arrêté au-delà du délai
  const r = await page.evaluate(async () => { const X = await loadXlsx(); const wb = X.utils.book_new(); X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['a', 'b'], [1, 'deux']]), 'Feuille'); const o = X.write(wb, { type: 'array', bookType: 'xlsx' }); const lu = await xlsxClasseur(o, 'array'); const csv = await xlsxClasseur('x;y\n1;2', 'string');
    const av = _xlsxWorkerSrc; _xlsxWorkerSrc = 'onmessage=function(){for(;;){}}'; window.__xlsxDelaiMs = 600; let er = ''; const t0 = performance.now(); try { await xlsxClasseur(o, 'array'); } catch (e) { er = e.message; } _xlsxWorkerSrc = av; return { n: lu.SheetNames, c: lu.Sheets.Feuille.B2.v, csv: csv.SheetNames.length, er, ms: performance.now() - t0, worker: !!av }; });
  ok('3 : classeur lu dans un programme à part', r.worker && r.n[0] === 'Feuille' && r.c === 'deux' && r.csv === 1, r); ok('3 : classeur qui ne finit pas : arrêté et refusé, la page reste vivante', /lecture arrêtée/.test(r.er) && r.ms < 5000, r);
  // 4. dossier : pièces vides réunies
  await page.click('#tab-trace'); await w(page, 500); if (!(await page.locator('[data-controles]').count())) { await page.locator('main [role=tab]').nth(1).click(); await w(page, 500); }
  await page.click('[data-controle-public="hygiene"]'); await w(page, 800); await F().locator('[data-ctrl-du]').fill('2026-08-02'); await F().locator('[data-ctrl-au]').fill('2026-08-03'); await w(page, 800); await F().locator('[data-ctrl-apercu]').click(); await w(page, 900);
  const D = page.locator('[data-ctrl-dossier="hygiene"]'); const v = D.locator('[data-ctrl-vides]'); const nv2 = (await v.count()) ? Number(await v.getAttribute('data-ctrl-vides')) : 0; const nc = await D.locator('[data-ctrl-chapitre]').count();
  ok('4 : pièces sans ligne réunies en fin de dossier, dites au sommaire', nv2 >= 1 && (await v.locator('li').count()) === nv2 && nc + nv2 === Number(await D.locator('[data-ctrl-sommaire]').getAttribute('data-ctrl-sommaire')) && /rien sur la période/.test(await D.locator('[data-ctrl-sommaire]').innerText()), { nv2, nc }); await fermer(page);
  ok('aucune erreur (bureau)', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-15T10:00:00', mobile: true, viewport: { width: 390, height: 844 } }); const haut = (s) => page.locator(s).first().evaluate((e) => Math.round(e.getBoundingClientRect().top + window.scrollY));
  await page.click('#tab-cuverie'); await w(page, 700); const h1 = await haut('[data-carte-menu]'); ok('5 : téléphone — la première cuve se voit sans défiler (jeu d’exemple et son bandeau compris)', h1 < 700, h1);
  const o = page.locator('[data-cuverie-outils]'); ok('5 : … le reste est dans « Filtres et outils », replié', (await o.count()) === 1 && !(await o.evaluate((e) => e.open))); await o.locator(':scope > summary').click(); await w(page, 300); ok('5 : … déplié, tout y est', (await page.locator('[data-vg="cuverie-nouveau"]').isVisible()) && (await page.locator('[data-inventaire-ouvrir]').isVisible()));
  await page.screenshot({ path: `${SC}/shots/t290-tel.png` });
  await page.click('#tab-cave'); await w(page, 700); const h2 = await haut('main .tbl-cartes tbody tr'); ok('5 : Cave — le stock de flacons remonte', h2 < 760, h2); await page.locator('[data-saisir-tel] > summary').first().click(); await w(page, 300); ok('5 : … les saisies restent à un geste', await page.locator('[data-cave-reception]').isVisible());
  ok('5 : la page ne déborde pas', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)); ok('aucune erreur (téléphone)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
