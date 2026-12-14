// 0.118.0-alpha.1 (audit des opérations, lot 7, OP56) : export et import du catalogue des opérations — catalogue : « Remontage » masqué et
// opération « Boisage d’essai » créée ; « ⬇ Exporter le catalogue » (fichier téléchargé, format, contenu) ; fichier qui n'est pas un catalogue refusé ;
// « ⬆ Importer un catalogue… » du fichier de test (base de test 0.118) : revue à cocher (ajoutée, remplacée, identique), décocher une ligne,
// « Importer (n) », opération ajoutée avec son formulaire ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const ICI = path.dirname(fileURLToPath(import.meta.url));
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const catalogue = async (page) => { await page.click('#tab-ops'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /atalog/i }).click(); await page.waitForTimeout(600); };
const CAT = path.join(ICI, 'fixtures', 'catalogue', 'catalogue-0.118.0-alpha.1.json');
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 } });
  const ov = () => page.locator('.overlay').last();
  await catalogue(page);
  // 1. réglages : remontage masqué, nouvelle opération
  await page.locator('[data-op="remontage"] button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(500);
  let f = ov(); await f.getByText(/^Masquer \(plus proposée/).first().click(); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  let d = await db(page); ok('1 : « Remontage » masqué', d.lists.operations.find((o) => o.id === 'remontage').masque === true);
  // 2. export
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('[data-cat-exporter]').click()]);
  const fic = path.join(SC, 'catalogue-exporte.json'); await dl.saveAs(fic); const ex = JSON.parse(fs.readFileSync(fic, 'utf8'));
  ok('2 : fichier « catalogue-operations-….json » au format du catalogue, avec « Remontage » masqué, sans données de l’exploitation', /^catalogue-operations-\d{4}-\d\d-\d\d\.json$/.test(dl.suggestedFilename()) && ex.format === 'oenotrack-catalogue-operations'
    && ex.operations.some((o) => o.id === 'remontage' && o.masque === true) && !('ops' in ex) && !('lots' in ex), dl.suggestedFilename());
  ok('2 : message « Catalogue exporté »', /Catalogue exporté/.test(await page.locator('[data-toast]').innerText().catch(() => '')));
  // 3. fichier qui n'est pas un catalogue
  const faux = path.join(SC, 'pas-un-catalogue.json'); fs.writeFileSync(faux, JSON.stringify({ format: 'autre', operations: [] }));
  await page.setInputFiles('input[aria-label="Fichier du catalogue à importer"]', faux); await page.waitForTimeout(800);
  ok('3 : fichier qui n’est pas un catalogue refusé, aucune revue', /n’est pas un catalogue/.test(await page.locator('[data-toast]').innerText().catch(() => '')) && (await page.locator('[data-cat-revue]').count()) === 0);
  // 4. import du catalogue de test
  await page.setInputFiles('input[aria-label="Fichier du catalogue à importer"]', CAT); await page.waitForTimeout(1200);
  const rv = page.locator('[data-cat-revue]'); ok('4 : revue ouverte', (await rv.count()) === 1);
  const lb = rv.locator('[data-cat-ligne="op:perso_boisage_fictif"]'); const lr = rv.locator('[data-cat-ligne="op:remontage"]'); const lf = rv.locator('[data-cat-ligne="form:perso_boisage_fictif"]');
  ok('4 : « Boisage fictif » ajoutée, « Remontage » identique (déjà masqué ici), formulaire ajouté ; ajoutées cochées, identique non cochable', (await lb.getAttribute('data-cat-action')) === 'ajout' && (await lr.getAttribute('data-cat-action')) === 'identique'
    && (await lf.getAttribute('data-cat-action')) === 'ajout' && await lb.locator('input[type=checkbox]').isChecked() && await lr.locator('input[type=checkbox]').isDisabled());
  await page.screenshot({ path: `${SC}/shots/t193-revue.png` });
  const ab = ov().locator('.sheet-f .btn-primary').last(); const n0 = Number(((await ab.innerText()).match(/\((\d+)\)/) || [])[1]);
  const lc = rv.locator('[data-cat-action="remplacement"]').first(); let n1 = n0;
  if (await lc.count()) { await lc.locator('label').first().click(); await page.waitForTimeout(200); n1 = Number(((await ab.innerText()).match(/\((\d+)\)/) || [])[1]); }
  ok('4 : décocher une ligne remplacée retire une unité de « Importer (n) »', n0 > 1 && (n1 === n0 - 1 || !(await lc.count())), { n0, n1 });
  const avant = await db(page); const reglageDecoche = await lc.count() ? (await lc.getAttribute('data-cat-ligne')).slice(3) : null;
  await ab.click(); await page.waitForTimeout(900);
  d = await db(page); const nb = d.lists.operations.find((o) => o.label === 'Boisage fictif'); const fo = (d.formulaires || []).find((x) => nb && x.id === nb.id);
  ok('4 : importé — opération ajoutée, son formulaire (« Durée de contact »), message ; ligne décochée inchangée', nb && nb.custom && fo && fo.perso.some((p) => p.label === 'Durée de contact') && /Catalogue importé/.test(await page.locator('[data-toast]').innerText().catch(() => ''))
    && (!reglageDecoche || JSON.stringify(d.lists.operations.find((o) => o.id === reglageDecoche)) === JSON.stringify(avant.lists.operations.find((o) => o.id === reglageDecoche))), { nb, fo, reglageDecoche });
  ok('4 : « Boisage fictif » dans le catalogue', (await page.locator(`[data-op="${nb && nb.id}"]`).count()) === 1);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{ // 5. anglais au téléphone
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, init });
  await catalogue(page);
  ok('5 : anglais — « Export the catalogue », « Import a catalogue… »', /Export the catalogue/.test(await page.locator('[data-cat-exporter]').innerText()) && /Import a catalogue/.test(await page.locator('[data-cat-importer]').innerText()));
  await page.setInputFiles('[data-cat-fichier]', CAT); await page.waitForTimeout(1200);
  const t = await page.locator('.overlay').last().innerText();
  ok('5 : revue en anglais (« Import an operations catalogue », « added »), page pas plus large que l’écran', /Import an operations catalogue/.test(t) && /added/.test(t) && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), t.slice(0, 300));
  await page.screenshot({ path: `${SC}/shots/t193-en.png` });
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t193 : tout est bon'); process.exit(ko ? 1 : 0);
