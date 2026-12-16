// 0.126.0-alpha.1 (dégustation) : résultats imprimés avec leurs graphiques (notes du jury, profil comparé avec ses valeurs, descripteurs,
// évolution des notes d'un lot) et dessins du PDF en couleur ; fiche du lot fini LF88-M : dégustations du lot fini et de ses lots d'origine
// sur une même courbe ; critère affiché selon l'étape (« Effervescence » : sur lattes oui, vins clairs non), éditeur des conditions
// (revendication, étape, phase) ; anglais. Base de test 0.126.0-alpha.1 (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const ov = (page) => page.locator('.overlay').last();
const sansComptes = (b) => { b.utilisateurs = []; b.profils = []; b.settings.securite = { actif: false }; b.audit = []; delete b.meta.exemple; delete b.meta.syncQuarantaine; return b; };
const base = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.126.0-alpha.1-fini.json', import.meta.url), 'utf8')));
const S = base.degustations.filter((x) => /Séance fictive 126/.test(x.titre || '')).sort((a, b) => (a.date < b.date ? -1 : 1)); const sR = base.degustations.find((x) => x.id === 'dg1241');
const init = { content: `window.print = () => {}; if (!localStorage.getItem('t201-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(base))}); localStorage.setItem('t201-pose', '1'); }` };
const { browser, page, errors } = await open({ init, viewport: { width: 1400, height: 1000 }, date: '2026-12-16T10:00:00' });
const seance = async (id) => { await page.click('#tab-degustation'); await page.waitForTimeout(500); await page.locator(`main [data-dg-ouvrir="${id}"]`).click(); await page.waitForTimeout(600); };
const fermer = async () => { for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };

// 1. résultats imprimés d'une séance à quatre critères : graphiques
await seance(sR.id); await ov(page).locator('[data-dg-imprimer-resultats]').first().click(); await page.waitForTimeout(800);
const imp = ov(page).locator('[data-dg-impression="resultats"]'); const gr = imp.locator('[data-dg-impression-graphiques]');
ok('1 : résultats imprimés — notes du jury (sans tableau replié), profil comparé avec ses valeurs, sous l’en-tête du rapport', (await gr.count()) === 1 && (await gr.locator('[data-dg-dispersion]').count()) === 1 && (await gr.locator('details').count()) === 0
  && (await gr.locator('[data-dg-impression-radar] [data-dg-radar]').count()) === 1 && (await gr.locator('[data-dg-impression-radar] table tbody tr').count()) >= 3, await txt(imp).catch(() => ''));
// couleurs du dessin dans le PDF : le radar devient une image où l'on retrouve la couleur des séries (bleu), pas seulement du noir
const px = await page.evaluate(async () => { const sv = document.querySelector('[data-dg-impression-graphiques] [data-dg-radar] svg'); const png = await svgToPng(sv, 1); const img = new Image(); await new Promise((r) => { img.onload = r; img.src = png; });
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const g = c.getContext('2d'); g.drawImage(img, 0, 0); const D = g.getImageData(0, 0, c.width, c.height).data; let bleu = 0; let gris = 0;
  for (let i = 0; i < D.length; i += 4) { if (D[i + 3] < 200) continue; if (D[i + 2] > 180 && D[i] < 90) bleu += 1; else if (Math.abs(D[i] - D[i + 1]) < 12 && D[i] > 150 && D[i] < 245) gris += 1; } return { bleu, gris }; });
ok('1 : PDF — le dessin garde la couleur de la série et ses traits de grille (styles recopiés)', px.bleu > 50 && px.gris > 8, px);
await page.screenshot({ path: SC + '/shots/t201-resultats.png' }); await fermer();
// 2. résultats imprimés de la séance du lot de tirage : évolution des notes du lot (séances du lot)
await seance(S[2].id); await ov(page).locator('[data-dg-imprimer-resultats]').first().click(); await page.waitForTimeout(800);
const gr2 = ov(page).locator('[data-dg-impression-graphiques]');
ok('2 : séance du lot fini — pas de courbe de lot (une seule séance par lot), notes du jury présentes', (await gr2.locator('[data-dg-dispersion]').count()) === 1, await txt(gr2).catch(() => ''));
await fermer();
// 3. critère selon l'étape : « Effervescence » sur lattes, pas aux vins clairs
await seance(S[0].id); await ov(page).locator(`[data-dg-cellule="${S[0].echantillons[0].id}:${S[0].degustateurs[0].id}"]`).click(); await page.waitForTimeout(500);
if (await ov(page).locator('[data-dg-niveau-choix="expert"]').count()) { await ov(page).locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(200); }
const vClair = await txt(ov(page)); await fermer();
await seance(S[1].id); await ov(page).locator(`[data-dg-cellule="${S[1].echantillons[0].id}:${S[1].degustateurs[0].id}"]`).click(); await page.waitForTimeout(500);
if (await ov(page).locator('[data-dg-niveau-choix="expert"]').count()) { await ov(page).locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(200); }
const vLattes = await txt(ov(page)); await fermer();
ok('3 : fiche — « Effervescence » cachée aux vins clairs, affichée sur lattes ; « Expression biodynamique » cachée (lot non Demeter)', !/Effervescence/.test(vClair) && /Effervescence/.test(vLattes) && !/Expression biodynamique/.test(vLattes), [vClair.slice(0, 300), vLattes.slice(0, 300)]);
// 4. éditeur : condition sur l'étape, types proposés
await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator('.subtab', { hasText: /Réglages/ }).first().click(); await page.waitForTimeout(500);
await page.locator('[data-ft-fiche]', { hasText: 'Fiche fictive 126 selon le vin' }).locator('[data-ft-modifier]').click(); await page.waitForTimeout(500);
const ed = ov(page); const k = await page.evaluate(() => { const L = [...document.querySelectorAll('.overlay [data-ft-critere-nom]')]; const x = L.find((i) => i.value === 'Effervescence'); return x ? x.getAttribute('data-ft-critere-nom') : ''; });
await ed.locator(`[data-ft-critere-detail="${k}"]`).click(); await page.waitForTimeout(300);
const fc = ed.locator(`[data-fc-editeur]`).last(); const types = await fc.locator('[data-fc-ajouter] option').allInnerTexts();
ok('4 : éditeur — condition sur l’étape relue (« Étape de la dégustation », Sur lattes, dosage, flacon fini), résumé « étape … » ; types proposés : revendication du vin, étape, phase', /Étape de la dégustation/.test(await txt(fc)) && /Affiché si étape/.test(await txt(fc.locator('[data-fc-texte]')))
  && ['Revendication du vin', 'Étape de la dégustation', 'Phase du vin', 'Couleur du vin'].every((x) => types.some((y) => y.includes(x))), [types, await txt(fc).catch(() => '')]);
await page.screenshot({ path: SC + '/shots/t201-editeur.png' }); await fermer();
// 5. fiche du lot fini : dégustations, de la cuve au flacon
await page.click('#tab-degorgement'); await page.waitForTimeout(500); await page.locator('main tr, main .tc-carte, main [role=row]', { hasText: 'LF88-M' }).first().click(); await page.waitForTimeout(700);
const bl = ov(page).locator('[data-fini-degustations]');
ok('5 : fiche du lot fini — trois séances (lot d’origine, lot de tirage, lot fini), courbe de trois points, lot fini marqué', (await bl.getAttribute('data-fini-degustations')) === '3' && (await bl.locator('[data-fini-courbe-note] [data-dg-courbe-point]').count()) === 3 && /lot fini/.test(await txt(bl)) && /VB88/.test(await txt(bl)), await txt(bl).catch(() => ''));
await bl.scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t201-fini.png' });
// 6. anglais
await fermer(); await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-degorgement'); await page.waitForTimeout(500); await page.locator('main tr, main .tc-carte, main [role=row]', { hasText: 'LF88-M' }).first().click(); await page.waitForTimeout(700);
ok('6 : anglais — « Tastings, from the tank to the bottle (3) », « Wine tasted »', /Tastings, from the tank to the bottle \(3\)/.test(await txt(ov(page))) && /Wine tasted/i.test(await txt(ov(page))), (await txt(ov(page).locator('[data-fini-degustations]')).catch(() => '')));
await fermer(); await seance(sR.id); await ov(page).locator('[data-dg-imprimer-resultats]').first().click(); await page.waitForTimeout(800);
ok('6 : anglais — titres des graphiques imprimés', /Jury scores/.test(await txt(ov(page))) && /Compared profile/.test(await txt(ov(page))), (await txt(ov(page))).slice(0, 300));
ok('aucune erreur dans la page', !errors.length, errors);
await browser.close();
console.log(ko ? `${ko} échec(s)` : 'OK');
process.exit(ko ? 1 : 0);
