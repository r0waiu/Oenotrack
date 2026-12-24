// 0.185.0-alpha.1 : partenaires et contrats — fiche du partenaire (statut, SIRET et n° de TVA contrôlés), Pressoir › Contrats & apports
// (livraison hors contrat rattachée à la main, « aucun contrat », prix par cru et par cépage, montant attendu, export en tableur, réserve de
// propriété dans le relevé du vendeur), Registres › Comptes (expéditions d'une mise en carton une par une, client choisi à la main) ;
// téléphone à 360 px, anglais. Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const top = (page) => page.locator('.overlay').last();
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; } return false; };
const choisir = async (page, sel, texte) => { const v = await sel.locator('option').evaluateAll((L, x) => (L.find((o) => o.textContent.includes(x)) || {}).value, texte); await sel.selectOption(v === undefined ? '?' : v); await page.waitForTimeout(300); };
const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 1400, height: 950 }, routes }); await page.evaluate(() => finEssai(true)); // 0.194.0-alpha.1 : prix et échéances montrés pour ce test
const valider = async () => { await top(page).locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); };
// base : clause de réserve sur un contrat, mise en carton expédiée en deux fois, compte ouvert en flacons
const pose = await page.evaluate(() => {
  const d = normalizeDb(exempleDonnees()); syncConfig(d); const cl = pcClients(d)[0]; d.contratsAchat.find((c) => c.numero === 'CA-2024-01').reserveProp = true;
  const h = d.habillages.find((x) => x.type === 'carton'); h.destinataire = 'deux clients'; h.expeditions = [{ id: 'e1', date: '2026-12-02', nb: 60, destinataire: cl.nom, ref: 'BL-1' }, { id: 'e2', date: '2026-12-05', nb: 120, destinataire: 'Bar du Port (fictif)', ref: 'BL-2' }];
  const c = JSON.parse(JSON.stringify(d)); pcMouvSave(d, { date: '2026-11-01', partenaireId: cl.id, type: 'ajustement', cat: pcFiniEtat(c, getR(c), habillageFini(c, habDe(c, h.id)).id).cat, volL: 500, nb: 600, motif: 'Ouverture (fictif)' }, null, 'u', '2026-11-01T00:00:00Z');
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { cl: cl.id, nom: cl.nom, h: h.id, hors: caLivraisonCle(caSuivi(c, 2026).hors[0]), dub: d.apporteurs.find((a) => a.nom === 'Maison Dubois').id };
});
await page.reload(); await page.waitForTimeout(2500); await page.evaluate(() => finEssai(true));

// 1. fiche du partenaire
await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="apporteurs"]').first().click(); await page.waitForTimeout(600);
await page.locator('tr', { hasText: 'Maison Dubois' }).first().click(); await page.waitForTimeout(600); const f = top(page);
await f.locator('input[data-partenaire-siret]').fill('732 829 320 00075'); await valider();
ok('1. SIRET à la clé fausse : refusé sous son champ', (await f.locator('[data-champ="siret"] .champ-erreur').count()) === 1, await txt(f.locator('[data-partenaire-statut-champs]')));
await f.locator('input[data-partenaire-siret]').fill('732 829 320 00074'); await f.locator('[data-partenaire-tva-proposer]').click(); await page.waitForTimeout(200);
ok('1. n° de TVA proposé d’après le SIRET', (await f.locator('input[data-partenaire-tva]').inputValue()) === 'FR44732829320');
await choisir(page, f.locator('select[data-partenaire-statut]'), 'Négociant-manipulant (NM)'); await page.locator('.overlay').last().screenshot({ path: `${SC}/shots/t266-partenaire.png` }); await valider();
{ const p = (await lireDb(page)).apporteurs.find((a) => a.id === pose.dub); ok('1. enregistrés ; le n° de TVA est celui des titres de mouvement', p.statutPro === 'nm' && p.siret === '73282932000074' && p.titre.tva === 'FR44732829320', p); }
ok('1. liste : « NM » et SIRET', (await page.locator('[data-partenaire-statut-chip="nm"]').count()) === 1 && /732 829 320 00074/.test(await txt(page.locator('tr', { hasText: 'Maison Dubois' }).first())));

// 2. livraison rattachée à la main
await page.click('#tab-pressoir'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: 'Contrats & apports' }).click(); await page.waitForTimeout(1000);
await page.locator('[data-ca-rattacher-ouvrir]').first().click(); await page.waitForTimeout(500); const ch = () => top(page).locator('select[data-ca-rattacher-choix]');
await choisir(page, ch(), 'CA-2026-01'); ok('2. contrat choisi : écart de cru dit', (await top(page).locator('[data-ca-rattacher-ecarts]').count()) === 1 && /Vincelles/.test(await txt(top(page))), await txt(top(page))); await valider();
const l2 = page.locator('tr', { hasText: 'CA-2026-01' }).first();
ok('2. plus rien hors contrat ; 8 000 kg reçus, « dont 1 livraison(s) choisie(s) à la main »', (await page.locator('[data-ca-hors]').count()) === 0 && /8 000 kg/.test((await txt(l2)).replace(/\u202f|\u00a0/g, ' ')) && (await l2.locator('[data-ca-manuels="1"]').count()) === 1, await txt(l2));

// 3. prix par cru et par cépage
await l2.locator('[data-ligne-menu]').click().catch(() => {}); await page.keyboard.press('Escape'); await l2.locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700); const g = top(page);
await g.locator('[data-ca-prix-ligne-ajouter]').click(); await page.waitForTimeout(200); await valider();
ok('3. ligne vide ignorée ou refusée sans rien perdre : contrat enregistré', !((await lireDb(page)).contratsAchat.find((c) => c.numero === 'CA-2026-01').prixLignes || []).length);
await l2.locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700); await top(page).locator('[data-ca-prix-ligne-ajouter]').click(); await page.waitForTimeout(200);
await top(page).locator('[data-ca-prix-ligne-valeur="0"], input[aria-label="Prix de la ligne 1"]').first().fill('5,5'); await valider();
ok('3. prix sans cru ni cépage : refusé sous la ligne', (await top(page).locator('[data-champ="prixLignes.0.cruId"] .champ-erreur').count()) === 1);
{ const i = top(page).locator('[data-ca-prix-ligne="0"] input[aria-label="Cru (village)"]'); await i.fill('Vincelles'); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(300); } await top(page).locator('[data-ca-prix-lignes]').scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SC}/shots/t266-prix.png` }); await valider();
await l2.locator('td').nth(1).click(); await page.waitForTimeout(700);
{ const t = (await txt(top(page))).replace(/[\u202f\u00a0]/g, ' '); ok('3. fiche du contrat : montant attendu 4 000 × 5,50 + 4 000 × 6,90 = 49 600 €, livraison choisie à la main', (await top(page).locator('[data-ca-montant="49600"]').count()) === 1 && /Prix du cru/.test(t) && (await top(page).locator('[data-ca-manuel]').count()) === 1, t); }
await page.screenshot({ path: `${SC}/shots/t266-contrat.png` });
// « aucun contrat » depuis la fiche
await top(page).locator(`[data-ca-livraison="${pose.hors}"] [data-ca-changer]`).click(); await page.waitForTimeout(400); await choisir(page, ch(), 'Aucun contrat'); await valider(); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
ok('3. « Aucun contrat » : listée à part, ni comptée ni signalée', (await page.locator('[data-ca-laisses="1"]').count()) === 1 && (await page.locator('[data-ca-hors]').count()) === 0 && (await page.locator('[data-ca-manuels]').count()) === 0);

// 4. export
await page.locator('[data-ca-exporter]').click(); await page.waitForTimeout(500);
{ const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), top(page).locator('[data-ca-export-ok]').click()]); const p = SC + '/t266.xlsx'; await dl.saveAs(p); const wb = XLSX.readFile(p); const L = XLSX.utils.sheet_to_json(wb.Sheets.Contrats, { header: 1 });
  ok('4. tableur : six feuilles, document préparatoire, statut et SIRET du vendeur', wb.SheetNames.length === 6 && L.some((r) => /Document préparatoire/.test(String(r[1]))) && L.some((r) => r.includes('Négociant-manipulant (NM)') && r.includes('732 829 320 00074')), [wb.SheetNames, L.slice(0, 9)]); }
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
// relevé du vendeur avec la réserve
await choisir(page, page.locator('select[data-ca-releve-choix]'), 'GAEC des Crayères'); await page.locator('[data-ca-releve-ouvrir]').click(); await page.waitForTimeout(900);
ok('4. relevé d’apports : réserve de propriété de la campagne, payée à 25 %', (await top(page).locator('[data-ca-releve-reserve="1"]').count()) === 1 && /Payé à 25 %/.test((await txt(top(page))).replace(/[\u202f\u00a0]/g, ' ')), (await txt(top(page))).slice(-900)); await page.screenshot({ path: `${SC}/shots/t266-releve.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);

// 5. comptes : expéditions une par une, client choisi à la main
await page.click('#tab-registres'); await page.waitForTimeout(500); await page.locator('[role=tab]', { hasText: 'Comptes des partenaires' }).click(); await page.waitForTimeout(900);
await page.locator('[data-pc-apres-ouvrir]').click(); await page.waitForTimeout(800); const k1 = `hab:${pose.h}/e1:${pose.cl}`; const k2 = `hab:${pose.h}/e2:`; const lg = (k) => top(page).locator(`[data-pc-apres-ligne="${k}"]`);
ok('5. expédition de 60 flacons au nom du client : proposée seule, cochée', (await lg(k1).count()) === 1 && /60 fl/.test(await txt(lg(k1))) && (await lg(k1).getAttribute('data-pc-apres-coche')) === 'oui' && (await lg(k2).count()) === 0, await txt(top(page)));
await top(page).locator('[data-pc-apres-tous] input').click(); await page.waitForTimeout(900);
ok('5. autres destinataires montrés : décochés, client à choisir', (await lg(k2).count()) === 1 && (await lg(k2).getAttribute('data-pc-apres-coche')) === 'non' && /Bar du Port/.test(await txt(lg(k2))) && (await lg(k2).locator('[data-pc-apres-raisons="client"]').count()) === 1, await txt(lg(k2)));
await choisir(page, lg(k2).locator('[data-pc-apres-client] select'), pose.nom); await page.waitForTimeout(700); await lg(k2).screenshot({ path: `${SC}/shots/t266-client.png` });
ok('5. client choisi : 120 flacons à restituer', /120 fl/.test(await txt(lg(k2))), await txt(lg(k2)));
{ const c = lg(k2).locator('input[type=checkbox]').first(); if (!(await c.isChecked())) await c.click(); } await top(page).locator('[data-pc-apres-relier]').click(); await page.waitForTimeout(1200);
{ const d = await lireDb(page); const M = d.comptesMouvements.filter((m) => m.apresCoup && m.apresCoup.id === pose.h); ok('5. deux mouvements, un par expédition ; mise en carton intacte', M.length === 2 && M.map((m) => m.nb).sort((a, b) => a - b).join() === '60,120' && M.every((m) => m.partenaireId === pose.cl) && d.habillages.find((h) => h.id === pose.h).expeditions.every((e) => !e.compte), M); }
await page.keyboard.press('Escape'); await page.waitForTimeout(300);

// 6. téléphone et anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.setViewportSize({ width: 360, height: 780 }); await page.reload(); await page.waitForTimeout(2600); await page.evaluate(() => finEssai(true));
const large = () => page.evaluate(() => { const o = [...document.querySelectorAll('.overlay')].pop(); const b = (o && o.querySelector('.sheet-b')) || document.scrollingElement; return [document.scrollingElement.scrollWidth, b.scrollWidth - b.clientWidth]; });
await page.click('#tab-pressoir'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: /Contracts/ }).click(); await page.waitForTimeout(1000);
{ const w = await large(); const t = await txt(page.locator('main')); ok('6. contrats en anglais au téléphone : rien ne dépasse', w[0] <= 361 && /Export \(Excel\)/.test(t) && /left outside contracts at your request/.test(t), [w, t.slice(0, 300)]); }
await page.locator('[data-ca-exporter]').click(); await page.waitForTimeout(500); { const t = await txt(top(page)); ok('6. export en anglais', /Preparatory document/.test(t) && /With prices, instalments/.test(t) && /Prices per cru and variety/.test(t), t); } await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await page.locator('[data-ca-ligne]').first().locator('td').first().click(); await page.waitForTimeout(700); { const w = await large(); const t = await txt(top(page)); ok('6. fiche d’un contrat : montant attendu, rien ne dépasse', w[0] <= 361 && w[1] <= 1 && /Expected amount/i.test(t) && /Base price/.test(t), [w, t.slice(0, 500)]); } await page.screenshot({ path: `${SC}/shots/t266-tel.png` });
ok('aucune erreur dans la page', errors.length === 0, errors.slice(0, 5));
await browser.close(); console.log(ko ? `t266 : ${ko} échec(s)` : 't266 : tout passe'); process.exit(ko ? 1 : 0);
