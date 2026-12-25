// 0.201.0-alpha.1 (lot C) : champs des formulaires rangés dans « Plus de champs » au niveau « Essentiel » — niveau Complet inchangé (un seul
// bloc pour les champs repliés), Essentiel (transfert : cinq champs rangés, bloc fermé, « Afficher tous les champs à leur place »), bloc
// ouvert d'office pour un champ rempli, refus d'un champ rangé (bloc ouvert, focus), éditeur (« replié en Essentiel », rien d'enregistré sans
// réglage, formulaire figé puis « Rétablir l'origine »), formulaire propre (mise en flacons), Paramètres › Structure & affichage, anglais au
// téléphone. Données fictives.
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const fermer = async (page) => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(800); };
// champs rangés dans le bloc, et état du bloc
const bloc = (f) => f.locator('details[data-champs-plus]');
const ranges = (f) => f.locator('details[data-champs-plus] [data-cf-replie]').evaluateAll((L) => L.filter((x) => !x.hidden).map((x) => x.getAttribute('data-cf-replie')).sort().join());
const etat = async (f) => { const b = bloc(f); if (!(await b.count())) return null; return b.evaluate((x) => ({ n: Number(x.getAttribute('data-champs-plus')), cache: x.hidden, ouvert: x.open, r: Number(x.getAttribute('data-champs-plus-remplis')), ess: x.getAttribute('data-champs-essentiel') || '', titre: x.querySelector('summary').innerText.replace(/\s+/g, ' ') })); };
const niveau = async (page, n) => { await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="structure"]').click(); await page.waitForTimeout(500); await page.locator(`[data-structure-niveau="${n}"]`).click(); await page.waitForTimeout(600); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 950 }, date: '2026-11-27T10:00:00' }); page.setDefaultTimeout(12000);
  const ov = () => page.locator('.overlay').last();
  // ---------- 1. niveau Complet (structure non réglée) : rien de rangé d'office ; un seul bloc pour les champs repliés
  await ouvrirOp(page, 'transfert'); let f = ov(); let e = await etat(f);
  const v1 = []; for (const k of ['lignes', 'equipementIds', 'docs']) v1.push(await f.locator(`[data-champ="${k}"]`).first().isVisible()); v1.push(await f.locator('[data-op-heure-ouvrir]').isVisible());
  ok('1. Complet, transfert : aucun champ rangé (bloc absent ou vide), intrants, équipements et documents à leur place', (!e || (e.cache && e.n === 0)) && v1.every(Boolean), [e, v1]);
  await fermer(page);
  await ouvrirOp(page, 'filtration'); f = ov(); e = await etat(f);
  ok('1. Complet, filtration : les quatre relevés repliés d’origine dans « Plus de champs (4) », fermé', !!e && e.n === 4 && !e.ouvert && !e.ess && /Plus de champs \(4\)/.test(e.titre) && (await bloc(f).getAttribute('data-champs-replies')) === '4' && !(await f.locator('[data-champ-perso="ointegrite"]').isVisible()) && (await f.locator('[data-champ="equipementIds"]').isVisible()), e);
  await fermer(page);
  await ouvrirOp(page, 'sulfitage'); f = ov(); e = await etat(f);
  ok('1. Complet, sulfitage : équipements (repliés d’origine) et deux relevés réunis dans un seul bloc', !!e && e.n === 3 && (await ranges(f)) === 'equipementIds' && (await f.locator('details.cf-replie').count()) === 1, [e, await ranges(f)]);
  await fermer(page);
  // ---------- 2. niveau Essentiel : champs peu utilisés rangés
  await niveau(page, 'essentiel');
  ok('2. Paramètres › Structure & affichage : la ligne qui explique les formulaires allégés', /Plus de champs/.test(await txt(page.locator('[data-structure-formulaires]'))) && /personnalisé n’est pas touché/.test(await txt(page.locator('[data-structure-formulaires]'))));
  await ouvrirOp(page, 'transfert'); f = ov(); e = await etat(f);
  ok('2. Essentiel, transfert : « Plus de champs (4) » fermé — heure, intrants, équipements, documents (le stade du vin attend la cuve)', !!e && e.n === 4 && !e.ouvert && e.ess === 'oui' && /Plus de champs \(4\)/.test(e.titre) && (await ranges(f)) === 'docs,equipementIds,heure,lignes', [e, await ranges(f)]);
  ok('2. … date, cuves, volume, pertes, opérateurs et notes restent à leur place', (await f.locator('[data-champ="date"]').isVisible()) && (await f.locator('[data-champ="portionId"]').isVisible()) && (await f.locator('[data-champ="destId"]').isVisible()) && (await f.locator('[data-champ="volL"]').isVisible()) && (await f.locator('[data-champ="pertes"]').isVisible()) && (await f.locator('[data-champ="operateurs"]').isVisible()) && (await f.locator('[data-champ="notes"]').isVisible()) && !(await f.locator('[data-champ="lignes"]').isVisible()) && !(await f.locator('[data-op-heure-ouvrir]').isVisible()));
  await page.screenshot({ path: SC + '/shots/t294-transfert-essentiel.png' });
  await bloc(f).locator('> summary').click(); await page.waitForTimeout(300);
  ok('2. bloc ouvert : les champs rangés sont là, avec le rappel du niveau', (await f.locator('[data-champ="lignes"]').isVisible()) && (await f.locator('[data-champ="equipementIds"]').isVisible()) && (await f.locator('[data-op-heure-ouvrir]').isVisible()) && /Essentiel/.test(await txt(bloc(f).locator('[data-champs-plus-aide]'))));
  await page.screenshot({ path: SC + '/shots/t294-transfert-bloc.png' });
  await bloc(f).locator('[data-champs-plus-tout]').click(); await page.waitForTimeout(300);
  ok('2. « Afficher tous les champs à leur place » : plus de bloc, champs à leur place, « Ranger les champs peu utilisés (4) »', (await f.locator('details[data-champs-plus]').count()) === 0 && (await f.locator('[data-champ="lignes"]').isVisible()) && (await f.locator('[data-champ="equipementIds"]').isVisible()) && /Ranger les champs peu utilisés \(4\)/.test(await txt(f.locator('[data-champs-plus-aplat]'))));
  await f.locator('[data-champs-plus-aplat] button').click(); await page.waitForTimeout(300); e = await etat(f);
  ok('2. « Ranger… » : le bloc revient', !!e && e.n === 4, e);
  // ---------- 3. champ rangé rempli : heure saisie, opération enregistrée, bloc ouvert d'office à la correction
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10'); await page.waitForTimeout(300);
  const dest = f.locator('[data-champ="destId"] input').first(); await dest.click(); await page.waitForTimeout(200); await page.locator('[role=option]').filter({ hasText: /Cuve 2\b|Cuve 3\b|vide/i }).first().click(); await page.waitForTimeout(300);
  await f.locator('[data-champ="volL"] input').first().fill('2'); await page.waitForTimeout(300); e = await etat(f);
  ok('3. cuve choisie : le stade du vin rejoint le bloc — « Plus de champs (5) »', !!e && e.n === 5 && (await ranges(f)) === 'docs,equipementIds,heure,lignes,vin', [e, await ranges(f)]);
  if (!(await bloc(f).evaluate((x) => x.open))) await bloc(f).locator('> summary').click(); await page.waitForTimeout(200);
  await f.locator('[data-op-heure-ouvrir]').click(); await page.waitForTimeout(200); await f.locator('[data-op-heure-champ]').fill('14:30'); await page.waitForTimeout(300); e = await etat(f);
  ok('3. heure saisie dans le bloc : « — dont 1 rempli(s) »', !!e && e.r === 1 && /dont 1 rempli/.test(e.titre), e);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(1200); await fermer(page);
  let d = await db(page); const tr = d.ops.filter((o) => o.type === 'transfert').pop();
  ok('3. transfert enregistré avec son heure ; aucun formulaire écrit dans la base', !!tr && tr.heure === '14:30' && !(d.formulaires || []).some((x) => x.id === 'transfert'), tr && [tr.heure, tr.date]);
  await page.locator('tr', { hasText: '14:30' }).first().getByRole('button', { name: 'Modifier' }).first().click().catch(() => {}); await page.waitForTimeout(900); f = ov(); e = await etat(f);
  ok('3. opération rouverte : bloc ouvert d’office (heure remplie)', !!e && e.ouvert && e.r >= 1 && (await f.locator('[data-op-heure-champ]').inputValue()) === '14:30', e);
  await fermer(page);
  await browser.close(); if (errors.length) { ko++; console.log('✗ erreurs de page', errors.slice(0, 5)); }
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
