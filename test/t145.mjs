// 0.78.0-alpha.2 (audit des fréquences, lot 1) : fréquence « consigne pour cette cible » (ligne sans trace attendue, « avant remplissage »
// sur un local) avec sa raison, « alerte » quand la ligne est enregistrée ; valeur hors limites refusée sous son champ ; « Dernier passage
// connu » enregistré ; opérations internes absentes de « Après chaque opération » ; À faire : tâches échues cochées, « Clôturer la sélection »
// avec raison obligatoire, « Tâches clôturées » ; anglais ; téléphone. Données fictives (base d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const ov = (page) => page.locator('.overlay').last();
const sous = async (page, re) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(450); };
const echap = async (page) => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 }, date: '2026-11-12T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await sous(page, /Plan de nettoyage/);
  const carte = page.locator('[data-plan-ligne="pn_transfert_rincage"]'); await carte.scrollIntoViewIfNeeded(); await carte.locator('button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(450);
  let f = ov(page);
  ok('ligne « consigne » : chaque fréquence à alerte devient « consigne pour cette cible » avec la raison au survol', (await f.locator('[data-frequence-sans-calcul]').count()) === 3 && /sans trace attendue/.test(await f.locator('[data-frequence-sans-calcul]').first().getAttribute('title')) && (await f.locator('[data-frequence-alerte="oui"]').count()) === 0);
  await f.locator('label', { hasText: 'Trace attendue au journal' }).locator('input[type=checkbox]').check(); await page.waitForTimeout(200);
  ok('… trace attendue cochée : revendication et qualité sur le matériel de transfert donnent des alertes (calculées aux transferts)', (await f.locator('[data-frequence-alerte="oui"]').count()) === 3 && (await f.locator('[data-frequence-sans-calcul]').count()) === 0);
  await f.locator('[data-frequence-choix="0"]').selectOption('avantRemplissage'); await page.waitForTimeout(200);
  ok('« avant remplissage » sur un local : consigne pour cette cible, raison écrite sous la fréquence', (await f.locator('[data-frequence-sans-calcul="0"]').count()) === 1 && /Seuls les contenants se remplissent/.test(await txt(f.locator('[data-frequence-raison="0"]'))));
  await f.locator('[data-frequence-choix="0"]').selectOption('periodique'); await page.waitForTimeout(150);
  await f.locator('[aria-label="Nombre de jours 1"]').fill('0');
  await f.locator('[data-plan-derniere]').fill('2026-10-01');
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  ok('0 jour refusé, message sous le champ (plus de correction silencieuse)', /Nombre entier attendu, de 1 à 3/.test(await txt(f.locator('[data-champ="frequences.0.jours"] ~ .champ-erreur, .champ-erreur').first())) && (await page.locator('.overlay').count()) >= 1);
  await f.locator('[aria-label="Nombre de jours 1"]').fill('14'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  let d = await db(); let e = d.planNettoyage.find((x) => x.id === 'pn_transfert_rincage');
  ok('… 14 jours enregistré avec le dernier passage connu', e.frequences[0].type === 'periodique' && e.frequences[0].jours === 14 && e.derniere === '2026-10-01' && e.enregistrer === true, e && e.frequences);
  // opérations internes absentes
  await carte.locator('button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(400); f = ov(page);
  await f.locator('[data-frequence-choix="0"]').selectOption('apresOp'); await page.waitForTimeout(200);
  const Op = await f.locator('[aria-label="Ajouter une opération 1"] option').allInnerTexts();
  ok('« Après chaque opération » : opérations internes ou masquées absentes (réunion en lot de cuve, recalage…)', Op.length > 5 && !Op.some((x) => /Réunion en lot de cuve|Recalage|Ajout d’alcool/i.test(x)), Op.slice(0, 40));
  await echap(page);
  // À faire : clôturer
  await sous(page, /^À faire/);
  const ech = page.locator('[data-tache-choisir]'); const n0 = await ech.count();
  ok('À faire : tâches échues à cocher, « Tout sélectionner »', n0 > 2 && (await page.locator('[data-taches-tout]').count()) === 1, n0);
  await ech.nth(0).check(); await ech.nth(1).check(); await page.waitForTimeout(150);
  ok('… « Clôturer la sélection (2)… »', /Clôturer la sélection \(2\)/.test(await txt(page.locator('[data-taches-cloturer-sel]'))));
  await page.locator('[data-taches-cloturer-sel]').click(); await page.waitForTimeout(350); f = ov(page);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(350);
  ok('… raison exigée, sous le champ', /Indiquez la raison/.test(await txt(f.locator('.champ-erreur'))) && (await page.locator('[data-tache-cloture]').count()) === 1);
  await f.locator('textarea[aria-label="Raison de la clôture"]').fill('Rinçage fait par le prestataire (fictif).'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  d = await db();
  ok('… deux tâches clôturées avec leur état ; historique « Tâches clôturées (2) » ; plus dans la liste', d.hygieneAcquits.length === 2 && d.hygieneAcquits.every((a) => a.etat && /prestataire/.test(a.motif)) && /Tâches clôturées \(2\)/.test(await txt(page.locator('main'))) && (await page.locator('[data-tache-choisir]').count()) === n0 - 2);
  await page.locator('[data-tache-cloturer]').first().click(); await page.waitForTimeout(300);
  ok('« Clôturer… » sur une tâche : fiche d’une tâche', /Clôturer une tâche/.test(await txt(ov(page))));
  await echap(page);
  await page.screenshot({ path: `${SC}/shots/t145-afaire.png` });
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, date: '2026-11-12T10:00:00', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /To do/ }).first().click(); await page.waitForTimeout(450);
  ok('anglais : « Close… », « Select all »', /Close…/.test(await txt(page.locator('[data-tache-cloturer]'))) && /Select all/.test(await txt(page.locator('[data-taches-tout]'))));
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : aucune largeur au-delà de l’écran', larg <= 392, larg);
  await page.screenshot({ path: `${SC}/shots/t145-tel.png` });
  ok('aucune erreur dans la page (téléphone)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `t145 : ${ko} ÉCHEC(S)` : 't145 : TOUT PASSE'); process.exit(ko ? 1 : 0);
