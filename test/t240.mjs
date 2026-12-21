// 0.160.0-alpha.1 : plan de maintenance — sections et interrupteurs, échéances multiples (compteur, usage, moment), refus sous le champ, produits
// prévus ; intervention avec contrôle de remise en service, nettoyage et compteur ; tâches « À faire » ; matériel non libéré signalé dans une
// opération sans l'empêcher ; fiche du matériel ; calendrier ; anglais au téléphone. Base de test 0.160.0-alpha.1 (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const F0 = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.160.0-alpha.1-maintenance.json', import.meta.url), 'utf8')); const MR = F0.maintenance.find((m) => m.remise && m.remise.statut === 'attendue').id;
F0.maintenance = F0.maintenance.filter((m) => m.statut !== 'ouverte'); const fx = JSON.stringify(F0); // la pompe n'est plus en panne : il reste le contrôle à faire
const init = (en) => `if (!localStorage.getItem('t240')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t240', '1'); }`;
const onglet = async (page, re) => { await page.click('#tab-equipements'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(400); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: init(false) });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const top = () => page.locator('.overlay').last(); const lig = (id) => page.locator('tr', { has: page.locator(`[data-maint-ligne="${id}"]`) }).first();
  const valider = async () => { await top().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); }; let d; let t;
  // 1. plan
  await onglet(page, /^Maintenance/); t = await txt(lig('pmf-pompe'));
  ok('1. plan par type ; « 500 h au compteur », 504 / 500 h, « en retard », produit prévu', (await page.locator('[data-maint-section]').count()) === 2 && /1 an\(s\) · 500 h au compteur/.test(t) && /504 \/ 500 h/.test(t) && /en retard/i.test(t) && /Produits prévus : Graisse/.test(t), t);
  await lig('pm_pompes').locator('[data-plan-alertes-ligne]').click(); await page.waitForTimeout(500); d = await db();
  ok('1. alertes d’une ligne désactivées par son interrupteur ; tâche retirée', d.planMaintenance.find((e) => e.id === 'pm_pompes').alertes === false && (await lig('pm_pompes').locator('[data-plan-alertes-etat="off"]').count()) === 1 && !(await lig('pm_pompes').locator('[data-maint-voir-taches]').count()));
  await page.screenshot({ path: SC + '/shots/t240-plan.png' });
  // 2. ligne : échéances
  await lig('pmf-press').getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(500); let f = top();
  ok('2. formulaire : fréquence décochée, deux échéances (kilos pressés, après les vendanges)', !(await f.locator('[data-champ="frequence"] input[type=checkbox]').isChecked()) && (await f.locator('[data-maint-echeances="2"]').count()) === 1);
  await f.locator('[data-maint-echeance-ajouter]').click(); await f.locator('select[aria-label="Échéance 3"]').selectOption('usage:utilisations'); await valider();
  ok('2. seuil oublié : refus sous le champ, rien d’enregistré', /Indiquez au bout de combien/.test(await txt(f)) && (await db()).planMaintenance.find((e) => e.id === 'pmf-press').declencheurs.length === 2);
  await f.locator('input[aria-label="Seuil de l’échéance 3"]').fill('3'); await valider(); d = await db(); t = await txt(lig('pmf-press'));
  ok('2. troisième échéance enregistrée : « 3 utilisations », avancement et retard', d.planMaintenance.find((e) => e.id === 'pmf-press').declencheurs[2].seuil === 3 && /3 utilisations/.test(t) && /\/ 3 utilisations/.test(t) && /en retard/i.test(t), t);
  // 3. intervention sur le pressoir : contrôle, nettoyage
  await lig('pmf-press').getByRole('button', { name: 'Intervention' }).click(); await page.waitForTimeout(500); f = top();
  ok('3. intervention : pressoir et travaux prévus repris ; contrôle et nettoyage cochés d’office', (await f.locator('select[aria-label="Équipement"]').inputValue()) === 'pressoir' && /Contrôler la toile/.test(await txt(f.locator('[data-maint-prevu-texte]'))) && (await f.locator('[data-maint-remise-bloc="attendue"]').count()) === 1 && (await f.locator('[data-maint-nettoyage="nettoyage"]').count()) === 1);
  await f.locator('[data-maint-remise-faite] input').check(); await valider();
  ok('3. contrôle incomplet refusé (« Répondez à chaque point »)', /Répondez à chaque point du contrôle/.test(await txt(f)), (await txt(f)).slice(-400));
  for (const p of await f.locator('[data-maint-remise-point]').all()) await p.locator('[data-maint-remise-val="ok"]').click();
  await f.locator('input[aria-label="Remis en service par"]').fill('Camille'); await page.screenshot({ path: SC + '/shots/t240-intervention.png' }); await valider(); d = await db(); const mi = d.maintenance.find((m) => m.entreeId === 'pmf-press');
  ok('3. intervention enregistrée avec son contrôle et son nettoyage ; échéances remises à zéro', mi && mi.remise.statut === 'faite' && mi.remise.points.length === 5 && mi.nettoyage.actionId === 'nettoyage' && /à jour/i.test(await txt(lig('pmf-press'))), mi);
  // 4. matériel non libéré dans une opération
  await page.click('#tab-ops'); await page.waitForTimeout(400); await page.click('main button:text-is("Soutirage")'); await page.waitForTimeout(500); f = top();
  t = await txt(f.locator('[data-eq-associes]')); const cb = f.locator('[data-eq-associes] label', { hasText: 'Pompe à pistons' });
  ok('4. soutirage : « Pompe à pistons — contrôle à faire » ; choisie, alerte sans blocage', /Pompe à pistons — contrôle à faire/.test(t) && (await (async () => { await cb.locator('input').check(); await page.waitForTimeout(300); return /Pompe à pistons — contrôle à faire : vérifiez qu’il peut servir/.test(await txt(f.locator('[data-equip-non-libere]'))) && (await cb.locator('input').isChecked()); })()), t);
  await page.screenshot({ path: SC + '/shots/t240-operation.png' }); await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[role=alertdialog]').count()) { await page.locator('[role=alertdialog] button').last().click(); await page.waitForTimeout(300); }
  // 5. À faire : contrôle, puis nettoyage dans l'hygiène
  await onglet(page, /À faire/); await page.locator(`[data-tache="pm:remise:${MR}"] .btn-primary`).click(); await page.waitForTimeout(400); f = top();
  ok('5. contrôle de la pompe : deux points déjà faits repris', (await f.locator('[data-maint-remise-val="ok"][aria-pressed="true"]').count()) === 2);
  for (const p of (await f.locator('[data-maint-remise-point]').all()).slice(2)) await p.locator('[data-maint-remise-val="so"]').click();
  await f.locator('input[aria-label="Remis en service par"]').fill('Camille'); await valider(); d = await db();
  ok('5. pompe remise en service : plus de tâche', d.maintenance.find((m) => m.id === MR).remise.statut === 'faite' && !(await page.locator(`[data-tache="pm:remise:${MR}"]`).count()));
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /À faire/ }).first().click(); await page.waitForTimeout(400); const tn = page.locator(`[data-tache="mtn:${MR}:pompe"]`);
  ok('5. nettoyage à faire rappelé dans l’hygiène, groupe « Après une intervention de maintenance »', /Pompe à pistons — Nettoyage à faire après l’intervention du 16\/12\/2026/.test(await txt(tn)) && /Après une intervention de maintenance/.test(await txt(page.locator('[data-afaire-ligne="maintenance"]'))));
  await tn.locator('.btn-primary').click(); await page.waitForTimeout(500); await valider(); await page.waitForTimeout(300);
  ok('5. entrée au journal : la tâche disparaît', !(await tn.count()), (await txt(top())).slice(0, 400));
  // 6. fiche du matériel : compteur
  await onglet(page, /Parc/); await page.locator('[data-equip="pompe"]').click(); await page.waitForTimeout(500); await page.locator('[data-equip-compteur]').click(); await page.waitForTimeout(400); f = top();
  await f.locator('input[aria-label="Valeur du compteur"]').fill('500'); await valider(); ok('6. compteur plus petit que le précédent : refusé avec la dernière valeur', /Le compteur indiquait déjà 604 le 16\/12\/2026/.test(await txt(f)), (await txt(f)).slice(0, 400));
  await f.locator('input[aria-label="Valeur du compteur"]').fill('612,5'); await valider(); d = await db(); t = await txt(page.locator('[data-equip-usage="pompe"]'));
  ok('6. relevé enregistré et listé avec l’usage des douze derniers mois', d.compteursReleves.some((x) => x.valeur === 612.5) && /612,5 h/.test(t) && /utilisation\(s\)/.test(t), t); await page.screenshot({ path: SC + '/shots/t240-fiche.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 7. calendrier, impression
  await onglet(page, /^Maintenance/); await page.locator('[data-maint-calendrier-ouvrir]').click(); await page.waitForTimeout(500); f = top();
  ok('7. calendrier : douze mois, lignes et vérifications ; agenda', (await f.locator('table.maint-cal thead th').count()) === 13 && (await f.locator('[data-maint-cal-ligne]').count()) >= 5 && (await (async () => { await f.locator('[data-maint-cal-forme="agenda"]').click(); await page.waitForTimeout(300); return /Avant les vendanges/.test(await txt(f)); })())); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('[data-plan-maint-imprimer]').click(); await page.waitForTimeout(600); ok('7. plan imprimé avec toutes les échéances', /500 h au compteur/.test(await txt(top().locator('[data-plan-impression]')))); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('aucune erreur dans la page', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  await onglet(page, /Maintenance/); const t = await txt(page.locator('[data-plan-maintenance]'));
  ok('8. anglais au téléphone : échéances, avancement et boutons traduits', /500 h on the meter/.test(t) && /Alerts of the whole plan|Alerts for the whole plan/i.test(t) && /Calendar/.test(t) && /after harvest/i.test(t) && /check to do/i.test(t), t.slice(0, 700));
  ok('8. aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); await page.screenshot({ path: SC + '/shots/t240-tel-en.png' });
  await page.locator('[data-maint-remise-ouvrir]').first().click(); await page.waitForTimeout(500); const F = await txt(page.locator('.overlay').last());
  ok('8. contrôle de remise en service en anglais, sans mot français', /Return-to-service check/i.test(F) && /Not applicable/.test(F) && !/\b(contrôle|matériel|remise|aucun|pièces)\b/i.test(F), F.slice(0, 500));
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t240 : plan de maintenance)'); process.exit(ko ? 1 : 0);
