// 0.80.0-alpha.1 (audit des fréquences, lot 4) : nouveaux déclencheurs dans l'atelier des règles (dernier vendredi du mois, allergène,
// avant chaque utilisation…), condition « pendant une activité » (refus sous le champ), forme gardée pour les versions antérieures,
// périodes de fermeture (refus sous le champ, enregistrées, compte sur le bouton, échéance reportée), anglais, téléphone.
// Données fictives (base d'exemple).
import { open, regleAjouter } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const ov = (page) => page.locator('.overlay').last();
const plan = async (page) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage|Cleaning plan/ }).first().click(); await page.waitForTimeout(500); };
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 }, date: '2026-11-12T10:00:00' });
  await plan(page);
  await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400); await page.locator('[data-regle-nouvelle]').click(); await page.waitForTimeout(400);
  let f = ov(page); await f.locator('[data-regle-nom]').fill('Fin de mois et allergènes (fictif)');
  await f.locator('[data-regle-ajouter-decl-ouvrir]').click(); await page.waitForTimeout(150);
  const items = await page.locator('[data-regle-ajouter-decl]').evaluateAll((L) => L.map((x) => x.getAttribute('data-regle-ajouter-decl')));
  ok('atelier : nouveaux déclencheurs proposés', ['jourMois', 'nemeJour', 'utilisation', 'controleNC', 'maintenance', 'allergene', 'couleurVin'].every((x) => items.includes(x)), items);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); f = ov(page);
  await regleAjouter(f, 'decl', 'nemeJour'); f = ov(page);
  const b1 = f.locator('[data-regle-decl="1"]'); await b1.locator('select[aria-label="Rang dans le mois 2"]').selectOption('5'); await b1.locator('select[aria-label="Jour de la semaine 2"]').selectOption('5'); await page.waitForTimeout(200);
  ok('… le dernier vendredi de chaque mois : phrase en clair', /Le dernier vendredi de chaque mois/.test(await txt(f.locator('[data-regle-phrase]'))), await txt(f.locator('[data-regle-phrase]')));
  await regleAjouter(f, 'decl', 'allergene'); f = ov(page); await f.locator('[data-regle-decl="2"] button', { hasText: 'Œuf' }).click(); await page.waitForTimeout(200);
  ok('… allergène (Œuf) : typologie critique', (await f.locator('[data-regle-typo="critique"]').count()) === 1 && /Avant un vin sans l’allergène du vin précédent \(Œuf\)/.test(await txt(f.locator('[data-regle-phrase]'))), await txt(f.locator('[data-regle-phrase]')));
  await regleAjouter(f, 'cond', 'activite'); f = ov(page); await f.locator('[data-regle-cond="0"] input[aria-label="Jours après l’activité 1"]').fill('70');
  await page.locator('.overlay').last().locator('button', { hasText: /^Enregistrer$/ }).last().click(); await page.waitForTimeout(400); f = ov(page);
  ok('… condition « pendant une activité » : 70 jours refusés sous le champ', (await f.locator('[data-champ="conditions.0.jours"][aria-invalid="true"], [data-champ="conditions.0.jours"] [aria-invalid="true"], [data-champ="conditions.0.jours"]').count()) >= 1 && /de 0 à 60/.test(await txt(page.locator('[data-sheet-erreur], .champ-erreur'))), await txt(page.locator('[data-sheet-erreur], .champ-erreur')));
  await f.locator('[data-regle-cond="0"] input[aria-label="Jours après l’activité 1"]').fill('2');
  ok('… phrase : pendant le pressurage et 2 jours après', /pendant : Pressurage \(et 2 jour\(s\) après\)/.test(await txt(f.locator('[data-regle-phrase]'))), await txt(f.locator('[data-regle-phrase]')));
  await f.locator('button', { hasText: /^Enregistrer$/ }).last().click(); await page.waitForTimeout(500);
  let d = await db(page); const r = (d.reglesFrequence || []).find((x) => x.nom === 'Fin de mois et allergènes (fictif)');
  ok('règle enregistrée : déclencheur connu gardé, nouveaux à part (versions antérieures)', r && r.declencheurs.length === 1 && r.declencheurs[0].type === 'intervalle' && r.declencheursPlus.map((x) => x.type).join() === 'nemeJour,allergene' && r.conditionsPlus[0].jours === 2 && !r.demandeSubstitut, r);
  await page.locator(`[data-regle="${r.id}"] [data-regle-modifier]`).click(); await page.waitForTimeout(400); f = ov(page);
  ok('… rouverte : déclencheurs nouveaux relus dans l’atelier', (await f.locator('[data-regle-decl-type="nemeJour"]').count()) === 1 && (await f.locator('[data-regle-decl-type="allergene"]').count()) === 1 && (await f.locator('[data-regle-cond-type="activite"]').count()) === 1);
  for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  // fermetures
  await page.locator('[data-plan-fermetures-ouvrir]').click(); await page.waitForTimeout(400); f = ov(page);
  ok('fermetures : aucune au départ, explication', (await f.locator('[data-fermetures-aucune]').count()) === 1);
  await f.locator('[data-fermeture-ajouter]').click(); await page.waitForTimeout(200);
  await f.locator('[data-fermeture-du="0"]').fill('2026-12-21'); await f.locator('[data-fermeture-au="0"]').fill('2026-12-20'); await f.locator('[data-fermeture-libelle="0"]').fill('Fêtes (fictif)');
  await f.locator('button', { hasText: /^Enregistrer$/ }).last().click(); await page.waitForTimeout(400);
  ok('… fin avant le début : refusée sous le champ', /La fin ne peut pas venir avant le début/.test(await txt(page.locator('[data-sheet-erreur], .champ-erreur'))) && (await page.locator('[data-champ="fermetures.0.au"]').count()) >= 1);
  f = ov(page); await f.locator('[data-fermeture-au="0"]').fill('2027-01-03'); await f.locator('button', { hasText: /^Enregistrer$/ }).last().click(); await page.waitForTimeout(500);
  d = await db(page);
  ok('… enregistrée ; compte sur le bouton', (d.settings.hygieneFermetures || []).length === 1 && d.settings.hygieneFermetures[0].libelle === 'Fêtes (fictif)' && /Fermetures \(1\)/.test(await txt(page.locator('[data-plan-fermetures-ouvrir]'))));
  ok('aucune erreur JS', !errors.length, errors);
  await page.screenshot({ path: SC + '/shots/t147-plan.png' });
  await browser.close();
}
// échéance reportée (fermeture en cours) : ligne tous les 7 jours, dernier passage connu juste avant la fermeture
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, date: '2026-12-24T10:00:00' });
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.hygieneFermetures = [{ id: 'fe1', du: '2026-12-21', au: '2027-01-03', libelle: 'Fêtes (fictif)' }];
    const e = d.planNettoyage.find((x) => x.id === 'pn_caisses_nettoyage') || d.planNettoyage[0]; d.hygiene = (d.hygiene || []).filter((h) => !(h.cibleId === 'caisses'));
    planEntreeSave(d, { ...e, frequences: [{ type: 'periodique', jours: 7 }], derniere: '2026-12-16', actif: true, enregistrer: true }, e.id);
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1200);
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /À faire/ }).first().click(); await page.waitForTimeout(600);
  ok('À faire : échéance pendant la fermeture reportée au premier jour ouvert', /Reportée au 04\/01\/2027 \(fermeture : Fêtes \(fictif\)\)/.test(await txt(page.locator('[data-tache-report="2027-01-04"]'))), await txt(page.locator('main')));
  ok('aucune erreur JS (report)', !errors.length, errors);
  await browser.close();
}
// anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await plan(page); await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400); await page.locator('[data-regle-nouvelle]').click(); await page.waitForTimeout(400);
  const f = ov(page); await f.locator('[data-regle-ajouter-decl-ouvrir]').click(); await page.waitForTimeout(200);
  const t = await txt(page.locator('[role=menu]').last());
  ok('anglais : nouveaux déclencheurs traduits', /Before each use/.test(t) && /After a maintenance job/.test(t) && /Colour change/.test(t) && !/Avant chaque utilisation/.test(t), t);
  await page.keyboard.press('Escape'); await page.waitForTimeout(150); for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  ok('… bouton des fermetures traduit', /Closures/.test(await txt(page.locator('[data-plan-fermetures-ouvrir]'))));
  ok('aucune erreur JS (anglais)', !errors.length, errors);
  await browser.close();
}
// téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  await plan(page); await page.locator('[data-plan-plus]').click(); await page.waitForTimeout(200); await page.locator('[data-plan-fermetures-ouvrir]').click(); await page.waitForTimeout(400);
  await ov(page).locator('[data-fermeture-ajouter]').click(); await page.waitForTimeout(200);
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : fermetures dans « ⋯ », sans dépasser l’écran', (await page.locator('[data-fermetures]').count()) === 1 && larg <= 392, larg);
  ok('aucune erreur JS (téléphone)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t147)'); process.exit(ko ? 1 : 0);
