// 0.128.0-alpha.1 : « Ma journée » — A. cocher des lignes et les écarter (« Tout cocher » par rubrique, barre « Écarter la sélection »,
// fenêtre avec le bilan et la raison proposée) : tâche d'hygiène clôturée, opération à réaliser annulée, relevé et ouillage écartés.
// B. rappels désactivables dans les seuils. C. anglais au téléphone. Données fictives (jeu d'exemple, horloge figée par le harnais).
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined && !c ? `→ ${String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').slice(0, 500)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const toasts = async (page) => (await page.locator('.toast').allInnerTexts()).join(' | ');
// une opération à réaliser fictive, en retard, posée avant le démarrage
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 1100 } });
  // opération à réaliser en retard, créée par le moteur de la page
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const por = Object.values(getR(d).portions).find((p) => p.vol > 100); const hier = addDays(todayISO(), -10);
    previsionSave(d, { type: 'intrant', date: hier, f: { date: hier, portionId: por.id, sousType: 'sulfitage' }, resume: 'Sulfitage fictif prévu avant la reprise' }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
  const ouvrir = async () => { await page.locator('[data-ma-journee-ouvrir]').first().click(); await page.waitForTimeout(700); return ov(page); };
  let f = await ouvrir(); const n0 = Number(await f.locator('[data-ma-journee]').getAttribute('data-ma-journee'));
  const sortes = await f.locator('[data-journee-ligne]').evaluateAll((L) => L.map((x) => x.getAttribute('data-journee-sorte')));
  ok('A1 : « Ma journée » — une case par ligne qui s’écarte, « Tout cocher » par rubrique, aucune barre tant que rien n’est coché', n0 >= 4 && ['prevision', 'releve', 'ouillage', 'tache'].every((s) => sortes.includes(s)) && (await f.locator('[data-journee-choisir]').count()) >= 4 && (await f.locator('[data-journee-tout-choisir]').count()) >= 3 && (await f.locator('[data-journee-selbar]').count()) === 0, JSON.stringify([n0, sortes]));
  // cocher une ligne de chaque sorte
  const cle = async (sorte) => f.locator(`[data-journee-ligne][data-journee-sorte="${sorte}"]`).first().getAttribute('data-journee-ligne');
  const kP = await cle('prevision'); const kR = await cle('releve'); const kO = await cle('ouillage'); const kT = await cle('tache');
  for (const k of [kP, kR, kO, kT]) await f.locator(`[data-journee-choisir="${k}"]`).check();
  await page.waitForTimeout(300);
  ok('A2 : quatre lignes cochées — barre « Écarter la sélection (4)… »', (await f.locator('[data-journee-selbar="4"]').count()) === 1 && /Écarter la sélection \(4\)…/.test(await f.locator('[data-journee-ecarter]').innerText()));
  await f.locator('[data-journee-ecarter]').click(); await page.waitForTimeout(500); let g = ov(page);
  const bilan = await txt(g.locator('[data-journee-ecart-bilan]'));
  ok('A3 : fenêtre — ce que deviennent les lignes (tâche clôturée, opération annulée, relevé et ouillage qui reviennent), raison proposée', /Écarter 4 ligne\(s\) de « Ma journée »/.test(await txt(g)) && (await g.locator('[data-journee-ecart]').count()) === 4 && /clôturées avec cette raison/.test(bilan) && /annulées/.test(bilan) && /relevé suivant est dû/.test(bilan) && /ouillage suivant est dû/.test(bilan) && (await g.locator('[data-journee-ecart-motif]').inputValue()) === 'Données importées : antérieur à la reprise', bilan);
  // raison vidée : refus sous le champ
  await g.locator('[data-journee-ecart-motif]').fill(''); await g.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  ok('A3 : raison vide — refus sous le champ, rien d’écarté', /Indiquez la raison/.test(await txt(g)) && !((await db(page)).journeeEcartes || []).length);
  await g.locator('[data-journee-ecart-motif]').fill('Reprise des données de 2025'); await g.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
  let d = await db(page); f = ov(page);
  const p = d.previsions.find((x) => `p:${x.id}` === kP); const aq = (d.hygieneAcquits || []).find((a) => `t:${a.id}` === kT);
  ok('A4 : écartées — opération annulée avec la raison, tâche clôturée avec la raison, relevé et ouillage marqués ; message', !!p && p.statut === 'annulee' && p.annuleMotif === 'Reprise des données de 2025' && !!aq && aq.motif === 'Reprise des données de 2025' && (d.journeeEcartes || []).map((x) => x.id).sort().join() === [kR, kO].sort().join() && /4 ligne\(s\) écartée\(s\) de « Ma journée »/.test(await toasts(page)), JSON.stringify([p && p.statut, aq, d.journeeEcartes]));
  ok('A4 : « Ma journée » — quatre lignes de moins, plus de barre, les lignes écartées ont disparu', Number(await f.locator('[data-ma-journee]').getAttribute('data-ma-journee')) === n0 - 4 && (await f.locator('[data-journee-selbar]').count()) === 0 && (await f.locator(`[data-journee-ligne="${kT}"], [data-journee-ligne="${kR}"], [data-journee-ligne="${kO}"], [data-journee-ligne="${kP}"]`).count()) === 0);
  // « Tout cocher » d'une rubrique puis « Tout décocher »
  const tc = f.locator('[data-journee-tout-choisir="hygiene"]'); const nH = await f.locator('[data-journee-section="hygiene"] [data-journee-ligne]').count();
  await tc.click(); await page.waitForTimeout(300);
  const nSel = Number(await f.locator('[data-journee-selbar]').getAttribute('data-journee-selbar'));
  ok('A5 : « Tout cocher » de l’hygiène — toutes ses lignes qui s’écartent cochées (même celles repliées), bouton devenu « Tout décocher »', nSel >= 1 && nSel >= Math.min(nH, 1) && /Tout décocher/.test(await tc.innerText()) && (await tc.getAttribute('aria-pressed')) === 'true', JSON.stringify([nSel, nH]));
  await f.locator('[data-journee-decocher]').click(); await page.waitForTimeout(300);
  ok('A5 : « Tout décocher » — plus de barre', (await f.locator('[data-journee-selbar]').count()) === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // À réaliser & fiches : l'opération est dans « Annulées » ; Hygiène : tâche clôturée
  await page.click('#tab-previsions'); await page.waitForTimeout(600); await page.locator('button', { hasText: 'Annulées' }).first().click(); await page.waitForTimeout(400);
  ok('A6 : « À réaliser & fiches » — l’opération écartée est dans « Annulées », « Rétablir » proposé', /Sulfitage fictif prévu avant la reprise/.test(await txt(page.locator('main'))) && (await page.locator('main button', { hasText: 'Rétablir' }).count()) >= 1);

  // ---------- B. rappels désactivables dans les seuils
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="calculs"]').first().click(); await page.waitForTimeout(600);
  const carte = page.locator('[data-suivi-seuils]');
  ok('B1 : carte des seuils — neuf rappels (0.199.0-alpha.1 : prêts et retours), tous actifs', (await carte.locator("[data-rappel]").count()) === 9 && (await carte.locator("[data-rappel-actif=\"oui\"]").count()) === 9);
  await carte.locator('[data-suivi-seuils-modifier]').click(); await page.waitForTimeout(500); g = ov(page);
  ok('B2 : formulaire — « Rappels de « Ma journée » », neuf cases cochées', (await g.locator('[data-rappel-champ] input').count()) === 9 && (await g.locator('[data-rappel-champ] input:checked').count()) === 9);
  await g.locator('[data-rappel-champ="hygiene"] input').uncheck(); await g.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); d = await db(page);
  ok('B2 : hygiène décochée et enregistrée — réglage de l’équipe, carte « désactivé »', JSON.stringify(d.settings.suiviSeuils.rappels) === '{"hygiene":false}' && (await carte.locator('[data-rappel="hygiene"]').getAttribute('data-rappel-actif')) === 'non' && /désactivé/.test(await carte.locator('[data-rappel="hygiene"]').innerText()));
  f = await ouvrir();
  ok('B3 : « Ma journée » — plus de rubrique « Hygiène et maintenance », rappel des rubriques désactivées', (await f.locator('[data-journee-section="hygiene"]').count()) === 0 && (await f.locator('[data-journee-rappels-off="hygiene"]').count()) === 1 && /Rappels désactivés dans les seuils : Hygiène et maintenance/.test(await txt(f.locator('[data-journee-rappels-off]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('aucune erreur dans la console (bureau)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---------- C. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: `localStorage.setItem('oenotrack-langue', 'en');` });
  await page.locator('[data-barre-basse-item="afaire"]').click(); await page.waitForTimeout(800); const f = ov(page);
  const tc = f.locator('[data-journee-tout-choisir]').first();
  ok('C1 : téléphone, anglais — « Tick all (n) »', /Tick all \(\d+\)/.test(await tc.innerText()), await tc.innerText());
  await tc.click(); await page.waitForTimeout(300);
  const bar = f.locator('[data-journee-selbar]'); const bb = await bar.boundingBox();
  ok('C1 : barre visible en bas de la fenêtre — « Set aside the selection (n)… »', /Set aside the selection \(\d+\)…/.test(await bar.innerText()) && /line\(s\) ticked/.test(await bar.innerText()) && bb && bb.y + bb.height <= 844 + 1 && bb.y > 300, JSON.stringify([await bar.innerText(), bb]));
  await f.locator('[data-journee-ecarter]').click(); await page.waitForTimeout(500); const g = ov(page);
  ok('C2 : fenêtre en anglais — titre, raison proposée traduite à l’écran', /Set aside \d+ line\(s\) from “My day”/.test(await txt(g)) && /Reason/.test(await txt(g)) && (await g.locator('[data-journee-ecart-motif]').inputValue()) === 'Imported data: earlier than the takeover', (await txt(g)).slice(0, 300));
  const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok('C3 : aucune page plus large que l’écran', large);
  ok('aucune erreur dans la console (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt204 : tout passe'); process.exit(ko ? 1 : 0);
