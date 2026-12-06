// 0.83.0-alpha.1 : plan de nettoyage à plusieurs dangers maîtrisés par ligne (formulaire, carte, impression), eau produit de nettoyage de
// base (fiche « Eau » sans FDS requise, nature « Eau », choisie dans une ligne du plan et dans le journal d'hygiène), anglais, téléphone.
// Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const allerHyg = async (page, onglet) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: onglet }).first().click(); await page.waitForTimeout(300); };
const pressed = async (page, v) => (await page.locator(`[data-plan-danger-choix="${v}"]`).getAttribute('aria-pressed')) === 'true';

{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const d0 = await db(); const eau = d0.produitsHygiene.find((p) => p.id === 'ph-eau');
  ok('Jeu d’exemple : fiche « Eau » d’origine (nature eau, FDS non requise), trace posée', eau && eau.nom === 'Eau' && eau.type === 'eau' && eau.fdsNonRequise && eau.origine === 'eau' && d0.settings.eauHygiene083 && d0.produitsHygiene.filter((p) => p.origine === 'eau').length === 1);
  // produits d'hygiène : l'eau listée, jamais « FDS manquante »
  await allerHyg(page, /Produits d’hygiène/);
  const lignesP = await page.locator('main table tbody tr').evaluateAll((L) => L.map((x) => x.innerText.replace(/\s+/g, ' ')));
  ok('Produits d’hygiène : « Eau » listée avec sa nature et « FDS non requise » (jamais « FDS manquante »)', lignesP.some((x) => /^Eau Eau \(rinçage, nettoyage mécanique\).*FDS non requise/.test(x)), lignesP);
  // plan : nouvelle ligne à plusieurs dangers avec l'eau
  await allerHyg(page, /Plan de nettoyage/);
  await page.getByRole('button', { name: '＋ Ajouter une ligne' }).click(); await page.waitForTimeout(400);
  const f = page.locator('.overlay').last();
  await f.locator('input[aria-label="Équipement ou local nettoyé"]').fill('Cuves fictives (t150)');
  ok('Formulaire : dangers à cocher, « Biologique » par défaut', (await page.locator('[data-plan-dangers-choix]').count()) === 1 && (await pressed(page, 'biologique')) && !(await pressed(page, 'chimique')));
  await page.locator('[data-plan-danger-choix="biologique"]').click(); await page.waitForTimeout(100);
  ok('… le dernier danger ne se retire pas (au moins un)', await pressed(page, 'biologique'));
  await page.locator('[data-plan-danger-choix="chimique"]').click(); await page.locator('[data-plan-danger-choix="certification"]').click(); await page.waitForTimeout(100);
  ok('… plusieurs dangers cochés', (await pressed(page, 'biologique')) && (await pressed(page, 'chimique')) && (await pressed(page, 'certification')) && !(await pressed(page, 'physique')));
  await f.getByRole('button', { name: '＋ Ajouter un produit' }).click(); await page.waitForTimeout(150);
  const opts = await f.locator('select[aria-label="Produit 1"] option').evaluateAll((L) => L.map((o) => [o.value, o.textContent]));
  ok('Produits proposés : nature « Eau (rinçage, nettoyage mécanique) » et fiche « Eau »', opts.some(([v, l]) => v === 't:eau' && /Eau \(rinçage, nettoyage mécanique\)/.test(l)) && opts.some(([v, l]) => v === 'p:ph-eau' && /^Eau$/.test(l.trim())), opts.slice(0, 12));
  await f.locator('select[aria-label="Produit 1"]').selectOption('p:ph-eau'); await page.waitForTimeout(150);
  await f.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600);
  const e = (await db()).planNettoyage.find((x) => x.libelle === 'Cuves fictives (t150)');
  ok('Enregistrée : trois dangers, le premier aussi dans « danger » (versions antérieures), produit Eau', e && e.danger === 'biologique' && (e.dangers || []).join() === 'biologique,chimique,certification' && e.produits[0].produitId === 'ph-eau', e);
  const carte = page.locator(`[data-plan-ligne="${e.id}"]`);
  ok('Carte de la ligne : une pastille par danger, produit « Eau »', (await carte.locator('[data-plan-danger]').count()) === 3 && /Biologique/.test(await txt(carte)) && /Revendication/.test(await txt(carte)) && /Eau/.test(await txt(carte.locator('[data-plan-produits-texte]'))));
  // modification : retirer un danger
  await carte.getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(400);
  ok('Modification : dangers repris', (await pressed(page, 'biologique')) && (await pressed(page, 'chimique')) && (await pressed(page, 'certification')));
  await page.locator('[data-plan-danger-choix="biologique"]').click(); await page.locator('[data-plan-danger-choix="certification"]').click(); await page.waitForTimeout(100);
  await page.locator('.overlay').last().getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600);
  const e2 = (await db()).planNettoyage.find((x) => x.id === e.id);
  ok('… ramenée à « Chimique » seul : forme d’avant (pas de liste)', e2.danger === 'chimique' && !e2.dangers, e2);
  // impression : colonne Danger maîtrisé
  await carte.getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(300); await page.locator('[data-plan-danger-choix="physique"]').click(); await page.locator('.overlay').last().getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(500);
  // rubrique « Danger maîtrisé » ajoutée au modèle d'impression (hors des rubriques par défaut)
  await page.getByRole('button', { name: /Imprimer le plan/ }).first().click(); await page.waitForTimeout(600);
  await page.locator('[data-plan-imp-modele]').click(); await page.waitForTimeout(400);
  await page.locator('[data-plan-imp-rubrique-off="danger"] input[type=checkbox]').click(); await page.waitForTimeout(150);
  await page.locator('.overlay').last().getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600);
  const imp = await txt(page.locator('.overlay').last());
  ok('Impression : les deux dangers de la ligne dans la même case', /Chimique, Physique/.test(imp), imp.slice(0, 400));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${SC}/shots/t150-plan.png` });
  ok('aucune erreur de page', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- anglais : eau et dangers traduits
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Cleaning plan/ }).first().click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: /Add a line/ }).click(); await page.waitForTimeout(400);
  const t = await txt(page.locator('[data-plan-dangers-choix]'));
  ok('Anglais : dangers traduits (Biological, Chemical, Physical, Designation)', /Biological/.test(t) && /Chemical/.test(t) && /Physical/.test(t) && /Designation/.test(t) && !/Biologique|Chimique/.test(t), t);
  await page.locator('.overlay').last().getByRole('button', { name: /Add a product/ }).click(); await page.waitForTimeout(150);
  const o = await page.locator('select[aria-label="Product 1"], select[aria-label="Produit 1"]').first().locator('option').evaluateAll((L) => L.map((x) => x.textContent));
  ok('Anglais : « Water » proposé (fiche et nature)', o.some((x) => /^Water$/.test(x.trim())) && o.some((x) => /Water \(rinsing, mechanical cleaning\)/.test(x)), o.slice(0, 12));
  ok('aucune erreur de page (anglais)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- téléphone : formulaire sans page plus large que l'écran
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage/ }).first().click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: '＋ Ajouter une ligne' }).click(); await page.waitForTimeout(400);
  await page.locator('[data-plan-dangers-choix]').scrollIntoViewIfNeeded();
  ok('Téléphone : dangers à cocher, page pas plus large que l’écran', (await page.locator('[data-plan-danger-choix]').count()) >= 4 && (await largeur(page)) <= 392, await largeur(page));
  await page.screenshot({ path: `${SC}/shots/t150-telephone.png` });
  ok('aucune erreur de page (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S) (t150)` : '\nt150 : tout est bon');
process.exit(ko ? 1 : 0);
