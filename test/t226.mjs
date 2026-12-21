// 0.149.0-alpha.1 : nom des documents — fiche d'un fournisseur (colonne « Document », nom proposé d'office, « ✎ Renommer », nom vidé =
// nom du fichier), nouveau document avec son fichier (nom proposé puis changé), visionneuse (titre, fichier d'origine, renommer),
// dépôt groupé (nom proposé par ligne, modifiable), fiche d'un produit, fiche d'un équipement, nom du fichier téléchargé, anglais au
// téléphone. Données fictives (base de test 0.149.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.149.0-alpha.1-noms.json', import.meta.url), 'utf8');
const init = `if (!localStorage.getItem('t226')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t226', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const doc = async (page, id) => (await db(page)).docs.find((x) => x.id === id);
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const renommer = async (page, id, nom) => {
  await page.locator(`[data-doc-renommer="${id}"]`).first().click(); await page.waitForTimeout(400);
  const f = page.locator('.overlay').last(); await f.locator('[data-doc-titre]').fill(nom); await valider(f); await page.waitForTimeout(500);
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init });
  const ov = () => page.locator('.overlay').last();
  // 1. fiche d'IOC : colonne « Document », nom proposé d'office, fichier d'origine en petit
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(600);
  await page.locator('[data-fd-fiche-ouvrir="fo16"]').click(); await page.waitForTimeout(600);
  const fiche = page.locator('[data-fd-fiche="fo16"]');
  const theadDocs = fiche.locator('table:has([data-doc-nom="doc149a"]) thead'); // 0.158.0-alpha.1 : le tableau des produits (0.151) vient avant celui des documents
  ok('1. colonne « Document » (plus « Fichier »)', /Document/i.test(await txt(theadDocs)) && !/Fichier/i.test(await txt(theadDocs)), await txt(theadDocs));
  ok('1. nom proposé d’office (type, organisme, années), fichier d’origine affiché en petit', /Certificat bio.*Ecocert.*2026-2027/.test(await txt(fiche.locator('[data-doc-nom="doc149a"]'))) && /scan_0042\.pdf/.test(await txt(fiche.locator('[data-doc-fichier-origine="doc149a"]'))), [await txt(fiche.locator('[data-doc-nom="doc149a"]')), await txt(fiche.locator('[data-doc-fichier-origine="doc149a"]'))]);
  // 2. renommer, puis nom vidé = nom du fichier
  await renommer(page, 'doc149a', '  Certificat bio IOC   2026  ');
  let d = await doc(page, 'doc149a');
  ok('2. « ✎ Renommer » : nom enregistré (espaces réduits), date du renommage, affiché dans la fiche', d.titre === 'Certificat bio IOC 2026' && !!d.titreLe && d.nom === 'scan_0042.pdf' && /Certificat bio IOC 2026/.test(await txt(fiche.locator('[data-doc-nom="doc149a"]'))), d);
  await page.locator('[data-doc-renommer="doc149a"]').first().click(); await page.waitForTimeout(400);
  let f = ov(); await f.locator('[data-doc-titre-origine]').click(); await page.waitForTimeout(200);
  ok('2. « Reprendre ce nom » remet le nom du fichier dans le champ', (await f.locator('[data-doc-titre]').inputValue()) === 'scan_0042.pdf');
  await valider(f); await page.waitForTimeout(500); d = await doc(page, 'doc149a');
  ok('2. nom du fichier repris : plus de nom choisi, plus de « fichier : … »', !d.titre && !d.titreLe && (await fiche.locator('[data-doc-fichier-origine="doc149a"]').count()) === 0 && /scan_0042\.pdf/.test(await txt(fiche.locator('[data-doc-nom="doc149a"]'))), d);
  await page.locator('[data-doc-renommer="doc149a"]').first().click(); await page.waitForTimeout(400); f = ov();
  await f.locator('[data-doc-titre]').evaluate((e) => e.removeAttribute('maxlength')); await f.locator('[data-doc-titre]').fill('x'.repeat(205)); await valider(f); await page.waitForTimeout(500);
  ok('2. nom trop long : refus sous le champ, rien enregistré', /trop long/i.test(await txt(f.locator('[data-champ="titre"]'))) && !(await doc(page, 'doc149a')).titre, await txt(f.locator('[data-champ="titre"]')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 3. nouveau document avec son fichier : nom proposé, puis changé
  await page.locator('[data-fd-doc-nouveau]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-fd-type]').fill('ISO 22000 / FSSC 22000'); /* 0.150.0-alpha.1 : type choisi ou saisi */ await f.locator('[data-fd-organisme]').fill('Bureau fictif');
  await f.locator('[data-fd-debut]').fill('2026-03-01'); await f.locator('[data-fd-fin]').fill('2029-02-28');
  await f.locator('input[aria-label="Fichier du document"]').setInputFiles({ name: 'IMG_20261219_0001.txt', mimeType: 'text/plain', buffer: Buffer.from('Certificat ISO 22000 fictif\nValable du 01/03/2026 au 28/02/2029\n', 'utf8') }); await page.waitForTimeout(800);
  const nomP = await f.locator('[data-fd-doc-nom]').inputValue();
  ok('3. fichier joint : nom proposé d’après le type, l’organisme et les années', /22000/.test(nomP) && /Bureau fictif — 2026-2029$/.test(nomP), nomP);
  await f.locator('[data-fd-doc-nom]').fill('ISO 22000 IOC (2026)'); await valider(f); await page.waitForTimeout(1200);
  const base = await db(page); const nd = base.fournisseursDocs.find((x) => x.organisme === 'Bureau fictif'); const nf = nd && base.docs.find((x) => x.cible && x.cible.id === nd.id);
  ok('3. document enregistré sous le nom choisi, fichier d’origine gardé', nf && nf.titre === 'ISO 22000 IOC (2026)' && nf.nom === 'IMG_20261219_0001.txt' && /ISO 22000 IOC \(2026\)/.test(await txt(fiche)), nf);
  // 4. visionneuse : titre, fichier d'origine, renommer ; nom du fichier téléchargé
  await page.locator(`[data-fd-fichier-ouvrir="${nd.id}"]`).click(); await page.waitForTimeout(800);
  let vis = ov();
  ok('4. visionneuse : titre = nom choisi, « fichier : … » dans le sous-titre', /ISO 22000 IOC \(2026\)/.test(await txt(vis.locator('.sheet-h, h2, header').first())) && /fichier : IMG_20261219_0001\.txt/.test(await txt(vis)), (await txt(vis)).slice(0, 300));
  await vis.locator(`[data-doc-renommer-visionneuse="${nf.id}"]`).click(); await page.waitForTimeout(400); f = ov();
  await f.locator('[data-doc-titre]').fill('ISO 22000 — IOC / 2026'); await valider(f); await page.waitForTimeout(600); vis = ov();
  ok('4. renommé depuis la visionneuse : titre mis à jour sans la fermer', /ISO 22000 — IOC \/ 2026/.test(await txt(vis)) && (await doc(page, nf.id)).titre === 'ISO 22000 — IOC / 2026', (await txt(vis)).slice(0, 200));
  const fichier = await page.evaluate((id) => docNomFichier(JSON.parse(localStorage.getItem('oenotrack-db-v2')).docs.find((x) => x.id === id)), nf.id);
  ok('4. fichier téléchargé : nom choisi (caractère interdit remplacé) + extension d’origine', fichier === 'ISO 22000 — IOC 2026.txt', fichier);
  await page.screenshot({ path: SC + '/shots/t226-1-visionneuse.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. dépôt groupé : nom proposé par ligne, modifiable
  await page.locator('[data-fd-depot-ouvrir]').click(); await page.waitForTimeout(500);
  const texte = 'ATTESTATION\nLa société Compas atteste que ses produits ne contiennent pas d’organismes génétiquement modifiés (OGM).\nN° de l’attestation : ATT-OGM-2026-07\nValable du 01/01/2026 au 31/12/2026\n';
  await page.locator('[data-fd-depot] input[type=file]').setInputFiles({ name: 'scan0099.txt', mimeType: 'text/plain', buffer: Buffer.from(texte, 'utf8') }); await page.waitForTimeout(1500);
  const n0 = await page.locator('[data-fd-depot-nom="0"]').inputValue();
  ok('5. dépôt : nom proposé pour la ligne (type et année)', /OGM/i.test(n0) && /2026$/.test(n0), n0);
  await page.locator('[data-fd-depot-nom="0"]').fill('Non-OGM Compas 2026'); await page.locator('[data-fd-depot-enregistrer]').click(); await page.waitForTimeout(1500);
  const b2 = await db(page); const og = b2.fournisseursDocs.find((x) => x.type === 'ogm'); const fo = og && b2.docs.find((x) => x.cible && x.cible.id === og.id);
  ok('5. enregistré sous le nom saisi ; la ligne quitte le dépôt', fo && fo.titre === 'Non-OGM Compas 2026' && fo.nom === 'scan0099.txt' && (await page.locator('[data-fd-depot]').count()) === 0, fo);
  // 6. fiche d'un produit (FDS renommée dans la base de test)
  await page.locator('[role=tab]', { hasText: 'Produits & règles' }).first().click(); await page.waitForTimeout(500);
  await page.locator('tr', { hasText: 'Métabisulfite' }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700);
  ok('6. fiche du produit : FDS sous son nom, fichier d’origine en petit, bouton ✎', /FDS Métabisulfite \(2025\)/.test(await txt(page.locator('[data-doc-nom="doc149b"]'))) && /FDS_MBK_v3_final\(2\)\.pdf/.test(await txt(page.locator('[data-doc-fichier-origine="doc149b"]'))) && (await page.locator('[data-doc-renommer="doc149b"]').count()) === 1);
  await renommer(page, 'doc149b', 'FDS métabisulfite — version 2025');
  ok('6. renommée depuis la fiche du produit', (await doc(page, 'doc149b')).titre === 'FDS métabisulfite — version 2025' && /version 2025/.test(await txt(page.locator('[data-doc-nom="doc149b"]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 7. fiche d'un équipement
  await page.click('#tab-equipements'); await page.waitForTimeout(500);
  await page.locator('[data-equip="pompe"]').click(); await page.waitForTimeout(600);
  const sec = ov().locator('[data-equip-docs="pompe"]');
  ok('7. équipement : document sous le nom du fichier (aucun nom choisi), pas de « fichier : … »', /notice-pompe\.pdf/.test(await txt(sec.locator('[data-doc-nom="doc149c"]'))) && (await sec.locator('[data-doc-fichier-origine="doc149c"]').count()) === 0);
  await renommer(page, 'doc149c', 'Notice de la pompe à pistons');
  ok('7. renommé : nom affiché, fichier d’origine en petit, étiquettes des boutons', /Notice de la pompe à pistons/.test(await txt(sec.locator('[data-doc-nom="doc149c"]'))) && /notice-pompe\.pdf/.test(await txt(sec.locator('[data-doc-fichier-origine="doc149c"]'))) && (await sec.locator('[aria-label="Télécharger Notice de la pompe à pistons"]').count()) === 1);
  await page.screenshot({ path: SC + '/shots/t226-2-equipement.png' });
  ok('8. aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
{
  // 9. anglais au téléphone : colonne et bouton traduits, nom gardé tel quel
  const { browser, page, errors } = await open({ mobile: true, init: init + "localStorage.setItem('oenotrack-langue','en');" });
  await page.click('#tab-intrants'); await page.waitForTimeout(700);
  await page.locator('[role=tab]', { hasText: /Suppliers/i }).first().click(); await page.waitForTimeout(700);
  await page.locator('[data-fd-fiche-ouvrir="fo16"]').click(); await page.waitForTimeout(700);
  const fiche = page.locator('[data-fd-fiche="fo16"]');
  ok('9. anglais : colonne « Document », bouton « Rename », nom gardé tel quel', /Document/i.test(await txt(fiche)) && /Ecocert — 2026-2027/.test(await txt(fiche.locator('[data-doc-nom="doc149a"]'))) && (await fiche.locator('[data-doc-renommer="doc149a"][title="Rename"]').count()) >= 1, (await txt(fiche)).slice(0, 400));
  await page.locator('[data-doc-renommer="doc149a"]').first().click(); await page.waitForTimeout(500);
  const f = page.locator('.overlay').last();
  ok('9. anglais : fenêtre « Rename the document »', /Rename the document/.test(await txt(f)) && /Document name/.test(await txt(f)), (await txt(f)).slice(0, 300));
  const larg = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok('9. téléphone : aucune page plus large que l’écran', larg);
  await page.screenshot({ path: SC + '/shots/t226-3-anglais.png' });
  ok('9. aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
