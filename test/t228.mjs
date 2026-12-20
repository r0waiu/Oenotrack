// 0.151.0-alpha.1 : fiche commune des marques — bloc dépliable par marque dans la fiche d'un revendeur (documents de la marque,
// « ＋ Document » rangé sur la fiche de la marque, archives), même document vu chez un autre revendeur, marque ajoutée = fiche créée
// d'office, fiche de la marque (revendeurs, achat en direct), pastille « marque » dans la liste, document « via la marque » sur la fiche
// d'un produit, anglais au téléphone. Données fictives (base de test 0.151.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.151.0-alpha.1-marques.json', import.meta.url), 'utf8');
const init = (en) => `if (!localStorage.getItem('t228')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t228', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const M = 'Martin Œnologie (fictif)'; const FM = JSON.parse(fx).fournisseurs.find((x) => x.marque).id;
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false) });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(600);
  ok('1. liste : la fiche de la marque porte la pastille « marque »', /^marque$/.test((await txt(page.locator(`[data-fd-est-marque="${FM}"]`))).trim()));
  // 1. fiche de Csgv : un bloc par marque
  await page.locator('[data-fd-fiche-ouvrir="fo18"]').click(); await page.waitForTimeout(600);
  const fiche = page.locator('[data-fd-fiche="fo18"]'); const bM = fiche.locator(`[data-fd-marque-bloc="${M}"]`); const bI = fiche.locator('[data-fd-marque-bloc="IOC"]');
  ok('1. blocs repliés : IOC et Martin sans mention de lien (0.153.0-alpha.1 : une marque d’un fournisseur est reliée), Martin avec 1 document', (await bI.count()) === 1 && !/reliée|fiche de la marque|sans fiche/.test(await txt(bI.locator('summary')) + await txt(bM.locator('summary'))) && /1 document/.test(await txt(bM.locator('summary'))) && !(await bM.evaluate((e) => e.open)));
  await bM.locator('summary').click(); await page.waitForTimeout(300);
  ok('1. bloc déplié : certificat bio de la marque (Ecocert, valable)', (await bM.locator('[data-fd-doc]').count()) === 1 && /FR-BIO-01\.000-0000099/.test(await txt(bM)) && (await bM.locator('[data-fd-etat="valide"]').count()) === 1, await txt(bM));
  // 2. « ＋ Document » dans le bloc : rangé sur la fiche de la marque
  await bM.locator(`[data-fd-doc-nouveau="${FM}"]`).click(); await page.waitForTimeout(500); let f = ov();
  ok('2. formulaire : fournisseur = la marque', (await f.locator('[data-fd-fournisseur]').inputValue()) === FM);
  await f.locator('[data-fd-type]').fill('Liste des intrants utilisables en bio'); await f.locator('[data-fd-numero]').fill('LISTE-MARTIN-2026');
  await f.locator('[data-fd-debut]').fill('2026-01-01'); await f.locator('[data-fd-fin]').fill('2027-12-31'); await valider(f); await page.waitForTimeout(800);
  let d = await db(page); const nd = d.fournisseursDocs.find((x) => x.numero === 'LISTE-MARTIN-2026');
  ok('2. document enregistré sur la fiche de la marque, visible dans le bloc', nd && nd.fournisseurId === FM && nd.type === 'liste_bio' && (await bM.locator('[data-fd-doc]').count()) === 2, nd);
  // 3. nouvelle marque : fiche créée d'office
  await fiche.locator('[data-fd-marque-ajout]').fill('Nouvelle Marque (fictif)'); await fiche.locator('[data-fd-marque-ajouter]').click(); await page.waitForTimeout(600); d = await db(page);
  const nm = d.fournisseurs.find((x) => x.nom === 'Nouvelle Marque (fictif)');
  ok('3. marque ajoutée : fiche commune créée d’office et reliée, bloc sans mention de lien, aucun document', nm && nm.marque === true && d.fournisseurs.find((x) => x.id === 'fo18').marques.find((m) => m.nom === nm.nom).fournisseurId === nm.id
    && !/fiche de la marque|sans fiche/.test(await txt(fiche.locator('[data-fd-marque-bloc="Nouvelle Marque (fictif)"] summary'))) && /aucun document/.test(await txt(fiche.locator('[data-fd-marque-bloc="Nouvelle Marque (fictif)"] summary'))));
  await page.screenshot({ path: SC + '/shots/t228-1-blocs.png' });
  // 4. fiche de la marque : revendeurs, achat en direct
  await bM.locator(`[data-fd-marque-ouvrir="${M}"]`).click(); await page.waitForTimeout(600);
  const fM = page.locator(`[data-fd-fiche="${FM}"]`);
  ok('4. fiche de la marque : encadré « Fiche commune », revendue par Csgv et O2C, ses deux documents', (await fM.locator('[data-fd-fiche-marque="marque"]').count()) === 1 && (await fM.locator('[data-fd-revendeurs="2"]').count()) === 1 && (await fM.locator('[data-fd-doc]').count()) === 2);
  await fM.locator('[data-fd-marque-direct] input[type=checkbox]').click(); await page.waitForTimeout(500); d = await db(page); // 0.155.0-alpha.1 : la fiche devient « Fournisseur et marque » (case remplacée)
  ok('4. « Acheter aussi en direct » : enregistré, fiche « Fournisseur et marque » avec la case « C’est aussi une marque » cochée', d.fournisseurs.find((x) => x.id === FM).direct === true && (await fM.locator('[data-fd-fiche-marque="direct"]').count()) === 1 && (await fM.locator('[data-fd-aussi-marque="oui"]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok('4. liste : pastille « marque, achat en direct »', /achat en direct/.test(await txt(page.locator(`[data-fd-est-marque="${FM}"]`))));
  // 5. O2C : même fiche de marque, mêmes documents
  await page.locator('[data-fd-fiche-ouvrir="fo15"]').click(); await page.waitForTimeout(600);
  const bO = page.locator(`[data-fd-fiche="fo15"] [data-fd-marque-bloc="${M}"]`);
  ok('5. O2C revend la même marque : ses deux documents (saisis une fois)', (await bO.locator('[data-fd-doc]').count()) === 2 && /2 document/.test(await txt(bO.locator('summary'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 6. fiche d'un produit : document via la marque
  await page.locator('[role=tab]', { hasText: 'Produits & règles' }).first().click(); await page.waitForTimeout(500);
  await page.locator('tr', { hasText: 'Terre de diatomées' }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700);
  ok('6. terre de diatomées (Csgv, fabriquée par la marque) : documents de la marque « via la marque »', (await page.locator(`[data-fd-docs-produit="pr51"] [data-fd-doc-produit-marque="${M}"]`).count()) === 2, await txt(page.locator('[data-fd-docs-produit]')));
  ok('7. aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, init: init(true) });
  await page.click('#tab-intrants'); await page.waitForTimeout(700);
  await page.locator('[role=tab]', { hasText: /Suppliers/i }).first().click(); await page.waitForTimeout(700);
  await page.locator('[data-fd-fiche-ouvrir="fo18"]').click(); await page.waitForTimeout(700);
  const b = page.locator(`[data-fd-fiche="fo18"] [data-fd-marque-bloc="${M}"]`); await b.locator('summary').click(); await page.waitForTimeout(300);
  ok('8. anglais : « brand record », « Open the brand record », nom de la marque gardé', /brand record/i.test(await txt(b)) && /Open the brand record/.test(await txt(b)) && /Martin Œnologie/.test(await txt(b)), (await txt(b)).slice(0, 400));
  ok('8. téléphone : aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t228-2-anglais.png' });
  ok('8. aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
