// 0.113.0-alpha.1 (audit des opérations, lot 5) : opérations ajoutées au catalogue — masquées par défaut ; désalcoolisation affichée :
// perte « Alcool retiré » proposée d'office, champs d'origine (procédé, partielle ou totale, TAV avant et après), méthode de filtration
// masquée, enregistrement (perte, journal) ; destruction de vin ; catalogue (filtre « masquées ») ; anglais au téléphone.
// Données fictives (jeu d'exemple).
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const cp = (f, id) => f.locator(`[data-champ-perso="${id}"]`);
const DATE = '2026-11-27T10:00:00';
// désalcoolisation et destruction affichées dans le catalogue (comme « Masquer » décoché)
const afficher = async (page, ids) => { await page.evaluate((ids) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.lists.operations.forEach((o) => { if (ids.includes(o.id)) o.masque = false; }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, ids); await page.reload(); await page.waitForTimeout(900); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE });
  const ov = () => page.locator('.overlay').last();
  // 0. masquées par défaut : absentes du choix des opérations
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  const n0 = await page.locator('[data-nouvelle-op-panneau] [data-op-choix="desalcoolisation"]').count();
  const d0 = await db(page); const o0 = d0.lists.operations.filter((o) => ['desalcoolisation', 'concentration_mout', 'destruction', 'tanisage', 'stabulation'].includes(o.id));
  ok('0 : opérations du lot 5 dans le catalogue de la base, masquées, absentes du choix des opérations ; pertes « Eau retirée » et « Alcool retiré » dans la liste', n0 === 0 && o0.length === 5 && o0.every((o) => o.masque) && ['eau', 'alcool'].every((k) => d0.lists.typesPerte.some((t) => t.id === k)), o0.map((o) => [o.id, o.masque]));
  await afficher(page, ['desalcoolisation', 'destruction']);
  // 1. désalcoolisation : perte proposée d'office, champs d'origine
  await ouvrirOp(page, 'desalcoolisation'); let f = ov();
  ok('1 : formulaire de la désalcoolisation — perte « Alcool retiré (désalcoolisation) » proposée d’office ; procédé, partielle ou totale, TAV avant et après ; prestataire replié ; méthode de filtration masquée', (await f.locator('input[aria-label="Type de perte 1"]').inputValue()) === 'Alcool retiré (désalcoolisation)'
    && (await cp(f, 'oprocede').count()) === 1 && (await cp(f, 'otypedesalc').count()) === 1 && (await cp(f, 'otavav').count()) === 1 && (await cp(f, 'otavap').count()) === 1 && (await f.locator('[data-champs-replies]').count()) === 1 && (await f.locator('[data-champ="methodeId"]').count()) === 0, (await txt(f)).slice(0, 600));
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await f.locator('input[aria-label="Volume (hL), perte 1"]').fill('0,4');
  await cp(f, 'oprocede').locator('select').selectOption('Osmose inverse'); await cp(f, 'otypedesalc').locator('select').selectOption('Partielle');
  await cp(f, 'otavav').locator('input').fill('12'); await cp(f, 'otavap').locator('input').fill('8,5'); await page.waitForTimeout(300);
  await page.screenshot({ path: `${SC}/shots/t188-desalcoolisation.png` });
  await valider(f); await page.waitForTimeout(900);
  let d = await db(page); const oD = d.ops.filter((o) => o.sousType === 'desalcoolisation').pop();
  ok('2 : désalcoolisation enregistrée — 40 L d’alcool retiré, procédé, partielle, TAV 12 → 8,5 % vol.', !!oD && oD.type === 'filtration' && JSON.stringify(oD.pertes) === '[{"typeId":"alcool","volL":40}]' && JSON.stringify((oD.champs || []).map((c) => [c.id, c.valeur])) === JSON.stringify([['oprocede', 'Osmose inverse'], ['otypedesalc', 'Partielle'], ['otavav', 12], ['otavap', 8.5]]), oD);
  const j = await txt(page.locator('#contenu'));
  ok('2 : journal — « Désalcoolisation », « Alcool retiré (désalcoolisation) », « TAV après : 8,5 % vol. »', /Désalcoolisation/.test(j) && /Alcool retiré \(désalcoolisation\)/.test(j) && /TAV après : 8,5 % vol\./.test(j), j.slice(0, 700));
  // 3. destruction de vin
  await ouvrirOp(page, 'destruction'); f = ov();
  ok('3 : formulaire de la destruction — cause proposée, attestation repliée', (await cp(f, 'ocausedest').count()) === 1 && (await f.locator('[data-champs-replies]').count()) === 1, (await txt(f)).slice(0, 400));
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await f.locator('[data-champ="volL"] input').first().fill('0,2'); await cp(f, 'ocausedest').locator('select').selectOption('Vin altéré'); await page.waitForTimeout(300);
  await valider(f); await page.waitForTimeout(900);
  d = await db(page); const oX = d.ops.filter((o) => o.sousType === 'destruction').pop();
  ok('3 : destruction enregistrée — sortie de 20 L, motif « Destruction de vin », cause', !!oX && oX.type === 'sortie' && Math.abs(oX.volL - 20) < 1e-6 && oX.motif === 'Destruction de vin' && (oX.champs || []).some((c) => c.id === 'ocausedest' && c.valeur === 'Vin altéré'), oX);
  // 4. catalogue : opérations masquées visibles avec le filtre
  await page.click('#tab-ops'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Catalogue/ }).click(); await page.waitForTimeout(600);
  const cat = await txt(page.locator('#contenu'));
  ok('4 : catalogue — « Désalcoolisation » et « Destruction de vin » affichées', /Désalcoolisation/.test(cat) && /Destruction de vin/.test(cat), cat.slice(0, 300));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await afficher(page, ['desalcoolisation']);
  await ouvrirOp(page, 'desalcoolisation'); const f = page.locator('.overlay').last(); const t = await txt(f);
  ok('5 : anglais au téléphone — « Dealcoholisation », « ABV before », « Process », choix « Spinning cone column »', /Dealcoholisation/.test(t) && /ABV before/.test(t) && /Process/.test(t) && /Spinning cone column/.test(t) && !/Désalcoolisation|Procédé|TAV avant/.test(t), t.slice(0, 500));
  ok('5 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: `${SC}/shots/t188-anglais.png` });
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est bon'); process.exit(ko ? 1 : 0);
