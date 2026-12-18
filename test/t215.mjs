// 0.138.0-alpha.1 : comptes des partenaires reliés aux opérations — case « Mettre au compte de … » dans la réception de vin (cochée d'office),
// mouvement et attribution créés avec la saisie, mouvement relié protégé dans les Comptes, expédition rendue au client, réception corrigée
// (mouvement suivi), transfert entre deux clients (refus sous le volume, puis enregistré), part d'un lot attribuée, relevé en
// tableur, anglais au téléphone. Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; } return false; };
const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const top = (page) => page.locator('.overlay').last();
const enregistrer = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const choisir = async (page, loc, texte) => { await loc.click(); await loc.fill(texte); await page.waitForTimeout(250); await page.locator('[role=option]', { hasText: texte }).first().click(); await page.waitForTimeout(200); };

{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-18T09:00:00', viewport: { width: 1400, height: 950 }, routes });
  // 1. réception de vin d'un client : case cochée d'office
  await page.click('#tab-ops'); await page.waitForTimeout(600);
  await page.locator('[data-nouvelle-op-panneau] [data-op-choix="entree_vin"]').first().click(); await page.waitForTimeout(700);
  let f = top(page);
  ok('1. réception : pas de case tant que le partenaire n’est pas un client', (await f.locator('[data-pc-op-compte]').count()) === 0);
  await choisir(page, f.getByRole('combobox', { name: 'Partenaire', exact: true }), 'Coteaux Gris');
  ok('1. client choisi : « Mettre au compte de Domaine des Coteaux Gris » cochée d’office', (await f.locator('[data-pc-op-compte="oui"]').count()) === 1 && /Mettre au compte de Domaine des Coteaux Gris/.test(await txt(f.locator('[data-pc-op-compte]'))), await txt(f));
  await choisir(page, f.getByPlaceholder('Contenant…'), 'Bac D1');
  await f.locator('.inp.num').first().fill('9'); await f.locator('[data-champ="code"] input').fill('T215-01'); await f.locator('[data-champ="millesime"] input').fill('2025');
  await enregistrer(f); await page.waitForTimeout(900);
  let d = await lireDb(page); const opR = d.ops.find((o) => o.type === 'reprise' && (d.lots.find((l) => l.id === o.lotId) || {}).code === 'T215-01');
  const mR = opR && d.comptesMouvements.find((m) => m.lie && m.lie.id === opR.id); const aR = opR && d.comptesAttributions.find((a) => a.lie && a.lie.id === opR.id);
  ok('1. enregistrée : « Confié » de 900 L relié à l’opération, lot attribué au client', !!opR && opR.compte && opR.compte.actif === true && mR && mR.type === 'confie' && mR.volL === 900 && aR && aR.cible.id === opR.lotId, { opR: opR && opR.compte, mR, aR });
  // 2. Registres › Comptes : mouvement relié, protégé
  await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: 'Comptes des partenaires' }).click(); await page.waitForTimeout(700);
  ok('2. Comptes : mouvement marqué « ↳ opération », sans actions de ligne', (await page.locator(`[data-pc-mouv-lie="${mR.id}"]`).count()) === 1 && (await page.locator('tr', { has: page.locator(`[data-pc-mouv-lie="${mR.id}"]`) }).locator('[data-ligne-actions]').count()) === 0);
  await page.locator('tr', { has: page.locator(`[data-pc-mouv-lie="${mR.id}"]`) }).first().click(); await page.waitForTimeout(500);
  ok('2. ouvert : « créé par Réception de vin … : modifiez cette opération », en lecture', (await top(page).locator('[data-pc-mouv-protege]').count()) === 1 && /modifiez cette opération/.test(await txt(top(page))), await txt(top(page)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 3. expédition rendue au client : refusée au-delà du compte, puis enregistrée
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  await page.locator('[data-nouvelle-op-panneau] [data-op-choix="sortie"]').first().click(); await page.waitForTimeout(700);
  f = top(page);
  await choisir(page, f.locator('[data-champ="portionId"] input').first(), 'T215-01');
  await f.locator('[data-champ="volL"] input').first().fill('9');
  ok('3. expédition : « Rendu à un client (compte de propriété) » proposé', (await f.locator('[data-pc-op-client="sortie"]').count()) === 1);
  await f.locator('[data-pc-op-client="sortie"] select').selectOption({ label: 'Domaine des Coteaux Gris (client fictif)' });
  d = await lireDb(page); const cl = d.apporteurs.find((a) => /Coteaux Gris/.test(a.nom));
  await enregistrer(f); await page.waitForTimeout(900);
  d = await lireDb(page); const opS = d.ops.find((o) => o.type === 'sortie' && o.compte && o.compte.partenaireId === cl.id);
  ok('3. expédition enregistrée : « Restitué » de 900 L relié', !!opS && d.comptesMouvements.some((m) => m.lie && m.lie.id === opS.id && m.type === 'restitue' && m.volL === 900), opS);
  // 4. réception corrigée à 100 L : le mouvement relié suit
  await page.locator('main tbody tr', { hasText: 'T215-01' }).filter({ hasText: /Réception|Reprise/ }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700);
  f = top(page);
  await f.locator('.inp.num').first().fill('1'); await enregistrer(f); await page.waitForTimeout(700);
  const d4 = await lireDb(page); const opR4 = d4.ops.find((o) => o.id === opR.id);
  ok('4. réception corrigée à 100 L : acceptée seulement si le compte reste positif (1 800 L du jeu d’exemple), mouvement suivi', opR4 && Math.round(opR4.volL) === 100 && d4.comptesMouvements.find((m) => m.lie && m.lie.id === opR.id).volL === 100, opR4 && opR4.volL);
  // 5. un second client, transfert entre eux
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="apporteurs"]').first().click(); await page.waitForTimeout(500);
  await page.locator('tr', { hasText: 'Domaine Hennequin' }).first().click(); await page.waitForTimeout(500);
  await top(page).locator('[data-pc-client]').click(); await page.waitForTimeout(200); await top(page).locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(600);
  await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: 'Comptes des partenaires' }).click(); await page.waitForTimeout(700);
  await page.locator('[data-pc-transfert-nouveau]').click(); await page.waitForTimeout(500); f = top(page);
  await f.locator('select[data-pc-transfert-de]').selectOption({ label: 'Domaine des Coteaux Gris (client fictif)' }); await f.locator('select[data-pc-transfert-vers]').selectOption({ label: 'Domaine Hennequin' });
  await choisir(page, f.locator('[data-pc-cat-lot="cat"] input'), 'CG25-01');
  await f.locator('input[data-pc-transfert-vol]').fill('99999'); await f.locator('input[data-pc-transfert-vol]').press('Tab'); await page.waitForTimeout(200);
  ok('5. transfert : compte du client qui cède affiché sous le volume', /Compte du client qui cède à cette date : 10,00 hL/.test(await txt(f)), await txt(f));
  await enregistrer(f); await page.waitForTimeout(600);
  ok('5. transfert au-delà du compte refusé sous le volume', (await f.locator('[data-champ="volL"] .champ-erreur').count()) === 1 && /deviendrait négatif/.test(await txt(f)), await txt(f));
  await f.locator('input[data-pc-transfert-vol]').fill('300'); await f.locator('input[data-pc-transfert-vol]').press('Tab'); await enregistrer(f); await page.waitForTimeout(700);
  d = await lireDb(page); const T = d.comptesMouvements.filter((m) => m.transfert);
  ok('5. transfert enregistré : deux cessions reliées (du client, au client)', T.length === 2 && T.some((m) => m.sens === 'du_client' && m.partenaireId === cl.id) && T.some((m) => m.sens === 'au_client') && T[0].transfert.id === T[1].transfert.id, T);
  ok('5. liste : « Transfert vers Domaine Hennequin » et « Transfert reçu de … »', /Transfert vers Domaine Hennequin/.test(await txt(page.locator('main'))) && /Transfert reçu de Domaine des Coteaux Gris/.test(await txt(page.locator('main'))));
  // 6. part d'un lot attribuée à Hennequin
  await page.locator('[data-pc-client-lots]').last().click(); await page.waitForTimeout(500); f = top(page);
  await f.locator('[data-pc-attribuer-lot] input').click(); await page.waitForTimeout(300); await page.locator('[role=option]').first().click(); await page.waitForTimeout(300);
  ok('6. part du lot : champ « Volume attribué » avec « Vide : tout le lot »', (await f.locator('[data-pc-attribuer-part]').count()) === 1 && /Vide : tout le lot/.test(await txt(f)), await txt(f));
  await f.locator('[data-pc-attribuer-part] input').fill('100'); await f.locator('[data-pc-attribuer]').click(); await page.waitForTimeout(600);
  d = await lireDb(page); const aH = d.comptesAttributions.find((a) => a.part && a.partenaireId !== cl.id);
  ok('6. part attribuée (100 L), « … % du lot » affiché', !!aH && aH.volL === 100 && (await f.locator(`[data-pc-attribution-part="${aH && aH.id}"]`).count()) === 1, aH);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 7. relevé en tableur
  await page.locator('[data-pc-client-releve]').first().click(); await page.waitForTimeout(600);
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), top(page).locator('[data-pc-releve-excel]').click()]); const p = SC + '/t215-releve.xlsx'; await dl.saveAs(p); const wb = XLSX.readFile(p);
    const mv = XLSX.utils.sheet_to_json(wb.Sheets['Mouvements'], { header: 1 });
    ok('7. relevé en tableur : feuilles Relevé, Mouvements, Lots attribués, Opérations, Intrants ; mouvements reliés et transfert', ['Relevé', 'Mouvements', 'Lots attribués', 'Opérations', 'Intrants'].every((n) => wb.SheetNames.includes(n)) && mv.some((r) => r[7] === 'Opération') && mv.some((r) => r[7] === 'Transfert'), { noms: wb.SheetNames, mv: mv.slice(0, 6) }); }
  await page.screenshot({ path: `${SC}/shots/t215-comptes.png` });
  ok('pas d’erreur de page', !errors.length, errors);
  await browser.close();
}
{ // 8. anglais au téléphone : case de la réception
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-18T09:00:00', viewport: { width: 390, height: 800 }, mobile: true, init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } });
  await page.click('#tab-ops'); await page.waitForTimeout(700);
  await page.locator('[data-nouvelle-op-panneau] [data-op-choix="entree_vin"]').first().click(); await page.waitForTimeout(800);
  const f = top(page); const pc = f.getByRole('combobox', { name: 'Partner', exact: true }); await pc.click(); await pc.fill('Coteaux Gris'); await page.waitForTimeout(400);
  await page.screenshot({ path: `${SC}/shots/t215-telephone-combo.png` }); await pc.press('Enter'); await page.waitForTimeout(400);
  const t = await txt(f.locator('[data-pc-op-compte]'));
  ok('8. anglais : « Put on the account of Domaine des Coteaux Gris », aide traduite', /Put on the account of/.test(t) && /enters the client's account/.test(t), t);
  await page.screenshot({ path: `${SC}/shots/t215-telephone-en.png` });
  ok('8. pas d’erreur de page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t215 : tout est bon'); process.exit(ko ? 1 : 0);
