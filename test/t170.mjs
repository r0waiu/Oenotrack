// 0.98.0-alpha.1 (assemblages fictifs et essais de dosage) : Dégustation › « Assemblages fictifs » — recette en mL d'éprouvette puis en
// pourcentages, aperçu calculé (volume et bouteilles réalisables, composition, analyses estimées), volumes réservés (un second essai est
// refusé sous son champ), plan des mouvements (ordre par revendication, voyage de citerne entre sites, impression, opérations à réaliser),
// dégustation de la sélection (recettes gardées), variante, essai écarté (volumes libérés), essais de dosage (dose en g/L, mention, liqueur
// par bouteille, ordre attendu du classement), fiche du lot, anglais au téléphone. Données fictives.
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const fermer = async (page) => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
const lot = async (page, f, i, code) => { await pick(page, f.locator(`[data-af-part="${i}"] input[aria-label="Lot n° ${i + 1}"]`), code, code); await page.waitForTimeout(200); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-degustation'); await page.waitForTimeout(500);
  // 1. sous-onglet et état vide
  await page.locator('[role=tablist] [role=tab]', { hasText: 'Projets d’assemblage' }).click(); await page.waitForTimeout(400);
  ok('1 : Dégustation › « Assemblages fictifs » — état vide avec son action, aide « Comment ça marche »', (await page.locator('[data-af-vue] [data-vide-action]').count()) === 1 && (await page.locator('[data-aide="assemblages-fictifs"]').count()) === 1, (await txt(page.locator('#contenu'))).slice(0, 300));
  // 2. essai A, en mL d'éprouvette
  await page.locator('[data-af-nouveau]').click(); await page.waitForTimeout(500); let f = ov();
  await f.locator('[data-af-valider]').click(); await page.waitForTimeout(300);
  ok('2 : sans nom — refus sous le champ « Nom de l’essai »', /Donnez un nom/.test(await txt(f.locator('[data-champ="nom"]'))), await txt(f.locator('[data-champ="nom"]')));
  await f.locator('[data-af-nom]').fill('Essai fictif A'); await f.locator('[data-af-saisie="ml"]').click(); await page.waitForTimeout(200);
  await lot(page, f, 0, 'AS25-02'); await f.locator('[data-af-ml="0"]').fill('60');
  await lot(page, f, 1, 'AMP-01'); await f.locator('[data-af-ml="1"]').fill('20'); await page.waitForTimeout(300);
  ok('2 : aperçu en direct sur deux lots — total de l’éprouvette 80 mL, 75 % / 25 %', /Total de l’éprouvette : 80 mL/.test(await txt(f.locator('[data-af-total]'))) && /75 %/.test(await txt(f.locator('[data-af-part-info="0"]'))) && /25 %/.test(await txt(f.locator('[data-af-part-info="1"]'))), await txt(f.locator('[data-af-total]')));
  await f.locator('[data-af-part-ajouter]').click(); await page.waitForTimeout(200); await lot(page, f, 2, 'AS25-03'); await f.locator('[data-af-ml="2"]').fill('20'); await page.waitForTimeout(400);
  ok('2 : trois lots (60 / 20 / 20 mL) — volume réalisable 14,00 hL, limité par AMP-01, 1 866 bouteilles', /14,00 hL/.test(await txt(f.locator('[data-af-realisable]'))) && /limité par AMP-01/.test(await txt(f.locator('[data-af-resultat]'))) && (await txt(f.locator('[data-af-bouteilles-max]'))).replace(/\s/g, '') === '1866', await txt(f.locator('[data-af-resultat]')));
  ok('2 : composition calculée (cépages, millésimes, revendications…) ; lots sans analyse : c’est dit', (await f.locator('[data-af-composition] .lbl').count()) >= 5 && /Chardonnay/.test(await txt(f.locator('[data-af-composition]'))) && /Aucune analyse enregistrée pour ces lots/.test(await txt(f.locator('[data-af-resultat]'))), (await txt(f.locator('[data-af-resultat]'))).slice(-300));
  await f.locator('[data-af-vol]').fill('20'); await page.waitForTimeout(300);
  ok('2 : 20 hL demandés — dépassement annoncé avant l’enregistrement', /dépasse ce qui est réalisable/.test(await txt(f)), '');
  await f.locator('[data-af-valider]').click(); await page.waitForTimeout(400);
  ok('2 : … et refusé sous la ligne du lot qui manque (AMP-01 : 4,00 hL demandés, 2,80 hL disponibles)', /AMP-01 : 4,00 hL demandés, 2,80 hL disponibles/.test(await txt(f.locator('[data-af-part="1"]'))), await txt(f.locator('[data-af-part="1"]')));
  await f.locator('[data-af-vol]').fill('10'); await pick(page, f.locator('input[aria-label="Cuve d’assemblage"]'), 'Cuve 02', 'Cuve 02'); await page.waitForTimeout(300);
  await page.screenshot({ path: SC + '/shots/t170-formulaire.png', fullPage: false });
  await f.locator('[data-af-valider]').click(); await page.waitForTimeout(800);
  let d = await db(page); let A = (d.assemblagesFictifs || [])[0];
  ok('2 : essai enregistré — PA-2026-001, parts 60 / 20 / 20 % déduites des mL, 1 000 L, rien n’a bougé en cave', !!A && A.numero === 'PA-2026-001' && A.saisie === 'ml' && A.parts.map((p) => `${p.pct}|${p.ml}`).join(' ') === '60|60 20|20 20|20' && A.volL === 1000 && A.statut === 'actif' && !d.ops.some((o) => /fictif/i.test(JSON.stringify(o))), A);
  // 3. fiche : recette, réservation, plan des mouvements
  f = ov();
  ok('3 : la fiche s’ouvre — recette (éprouvette, en cave, disponible, besoin), « 10,00 hL réservés »', (await f.locator('[data-af-fiche]').count()) === 1 && (await f.locator('[data-af-ligne]').count()) === 3 && /10,00 hL réservés/.test(await txt(f.locator('[data-af-reserve]'))) && /Besoin/i.test(await txt(f.locator('[data-af-recette]'))), (await txt(f)).slice(0, 300));
  const etapes = await f.locator('[data-af-plan-table] tbody tr').evaluateAll((L) => L.map((tr) => `${tr.getAttribute('data-af-etape')}:${tr.innerText.replace(/\s+/g, ' ')}`));
  ok('3 : plan des mouvements — transfert du lot BIO du site, voyage de citerne pour AMP-01 (chargement, trajet, déchargement), transfert du conventionnel en dernier, puis l’assemblage', etapes.map((e) => e.split(':')[0]).join(' ') === 'transfert chargement trajet dechargement transfert assemblage' && /AS25-02/.test(etapes[0]) && /AMP-01/.test(etapes[1]) && /Chai de Vertus/.test(etapes[2]) && /AS25-03/.test(etapes[4]) && /Cuve 02/.test(etapes[5]), etapes);
  ok('3 : … 4 mouvements, 1 voyage ; points d’attention : revendications différentes (assemblage conventionnel), capacité de citerne supposée', (await f.locator('[data-af-plan]').getAttribute('data-af-plan')) === '4' && /1 voyage/.test(await txt(f.locator('[data-af-plan]'))) && /Revendications différentes/.test(await txt(f.locator('[data-af-alertes]'))) && /Capacité de la citerne supposée/.test(await txt(f.locator('[data-af-alertes]'))), await txt(f.locator('[data-af-alertes]')));
  await page.screenshot({ path: SC + '/shots/t170-fiche.png', fullPage: false });
  await f.locator('[data-af-plan-imprimer]').click(); await page.waitForTimeout(500);
  ok('3 : plan à imprimer — recette, ordre des opérations avec la case « Fait », points d’attention', (await ov().locator('[data-af-impression] [data-af-plan-table] tbody tr').count()) === 6 && /☐/.test(await txt(ov().locator('[data-af-impression]'))) && /Points d’attention/i.test(await txt(ov().locator('[data-af-impression]'))), (await txt(ov())).slice(0, 300));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); f = ov();
  await f.locator('[data-af-planifier]').click(); await page.waitForTimeout(700);
  d = await db(page); let P = (d.previsions || []).filter((p) => p.fictif);
  ok('3 : « Ajouter à À réaliser » — 4 transferts sans date, dans l’ordre, rattachés à l’essai', P.length === 4 && P.every((p) => p.type === 'transfert' && p.sansDate && p.statut === 'prevue' && p.fictif.id === A.id) && P.map((p) => p.ordre).join() === '1,2,3,4' && /AS25-02/.test(P[0].resume) && /Chargement de la citerne/.test(P[1].resume) && /Déchargement de la citerne/.test(P[2].resume), P.map((p) => p.resume));
  ok('3 : … rappelé dans la fiche (4 opérations à réaliser, 4 pas encore faites)', /4 opération\(s\) à réaliser.*4 pas encore faite/.test(await txt(f.locator('[data-af-prevues]'))), '');
  await fermer(page);
  // 4. essai B : volumes réservés par A
  await page.locator('[data-af-nouveau]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-af-nom]').fill('Essai fictif B'); await lot(page, f, 0, 'AMP-01'); await f.locator('[data-af-pct="0"]').fill('50'); await lot(page, f, 1, 'P26-03-C'); await f.locator('[data-af-pct="1"]').fill('40'); await page.waitForTimeout(300);
  ok('4 : en pourcentages — « il reste 10 % à répartir », AMP-01 « réservé ailleurs 2,00 hL »', /il reste 10 % à répartir/.test(await txt(f.locator('[data-af-total]'))) && /réservé ailleurs 2,00 hL/.test(await txt(f.locator('[data-af-part-info="0"]'))), await txt(f.locator('[data-af-part-info="0"]')));
  ok('4 : analyses estimées — un seul des deux lots est analysé : couverture dite (« Lots analysés »)', (await f.locator('[data-af-analyse]').count()) >= 1 && /Lots analysés/i.test(await txt(f.locator('[data-af-analyses]'))) && /4[0-9] %/.test(await txt(f.locator('[data-af-analyse]').first())) && /Aperçu calculé sur les lignes remplies/.test(await txt(f.locator('[data-af-apercu-partiel]'))), await txt(f.locator('[data-af-analyses]')));
  await f.locator('[data-af-valider]').click(); await page.waitForTimeout(300);
  ok('4 : total à 90 % — refusé', /il doit faire 100 %/.test(await txt(f)), '');
  await f.locator('[data-af-pct="1"]').fill('50'); await f.locator('[data-af-vol]').fill('5'); await page.waitForTimeout(200); await f.locator('[data-af-valider]').click(); await page.waitForTimeout(400);
  ok('4 : 5 hL — refusé sous le lot : 2,50 hL demandés, 0,80 hL disponibles, 2,00 hL réservés par « Essai fictif A »', /AMP-01 : 2,50 hL demandés, 0,80 hL disponibles \(2,00 hL réservés par « Essai fictif A »\)/.test(await txt(f.locator('[data-af-part="0"]'))), await txt(f.locator('[data-af-part="0"]')));
  await f.locator('[data-af-vol]').fill('1'); await f.locator('[data-af-valider]').click(); await page.waitForTimeout(800);
  d = await db(page); const B = d.assemblagesFictifs[1];
  ok('4 : 1 hL accepté — PA-2026-002 ; sans cuve d’assemblage, le plan demande de la choisir', !!B && B.numero === 'PA-2026-002' && B.volL === 100 && /cuve d’assemblage/.test(await txt(ov().locator('[data-af-plan-vide]'))), B);
  await fermer(page);
  ok('4 : liste — deux essais, volume réservé 11,00 hL', (await page.locator('[data-af-liste] [data-af-ouvrir]').count()) === 2 && /11,00 hL/.test(await txt(page.locator('[data-af-vue] .kpis'))), await txt(page.locator('[data-af-vue] .kpis')));
  // 5. dégustation de la sélection
  await page.locator(`[data-af-choisir="${A.id}"]`).check(); await page.locator(`[data-af-choisir="${B.id}"]`).check(); await page.waitForTimeout(200);
  await page.locator('[data-af-deguster-sel]').click(); await page.waitForTimeout(500); f = ov();
  ok('5 : « Déguster la sélection (2) » — étape « Essais d’assemblage », deux échantillons avec leur recette', (await f.locator('[data-dg-etape="assemblage"]').getAttribute('aria-checked')) === 'true' && (await f.locator('[data-dg-ech-fictif]').count()) === 2 && /60 % AS25-02 \+ 20 % AMP-01 \+ 20 % AS25-03/.test(await txt(f.locator('[data-dg-ech-fictif="0"]'))), await txt(f.locator('[data-dg-ech-ligne="0"]')));
  if (!(await f.locator('[data-dg-operateur][aria-pressed="true"]').count())) await f.locator('[data-dg-operateur]').first().click();
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900);
  d = await db(page); let D = d.degustations[d.degustations.length - 1];
  ok('5 : dégustation créée — échantillons « fictif », recette figée (lots, codes, parts)', !!D && D.etape === 'assemblage' && D.echantillons.length === 2 && D.echantillons.every((e) => e.kind === 'fictif' && e.fictif && e.fictif.parts.length >= 2) && D.echantillons[0].fictif.parts.map((p) => `${p.code}:${p.pct}`).join(' ') === 'AS25-02:60 AMP-01:20 AS25-03:20', D && D.echantillons);
  ok('5 : séance — la recette est écrite sous chaque échantillon', /60 % AS25-02/.test(await txt(ov().locator(`[data-dg-ech-detail="${D.echantillons[0].id}"]`))), (await txt(ov())).slice(0, 300));
  await fermer(page);
  await page.locator('[role=tablist] [role=tab]', { hasText: 'Projets d’assemblage' }).click(); await page.waitForTimeout(400);
  // 6. variante, puis essai écarté : volumes libérés
  await page.locator(`[data-af-ouvrir="${A.id}"]`).click(); await page.waitForTimeout(500); f = ov();
  ok('6 : fiche de A — sa dégustation est listée avec la recette dégustée', (await f.locator('[data-af-degustations]').getAttribute('data-af-degustations')) === '1' && /60 % AS25-02/.test(await txt(f.locator('[data-af-degustations]'))), await txt(f.locator('[data-af-degustations]')));
  await f.locator('[data-af-variante]').click(); await page.waitForTimeout(500); f = ov();
  ok('6 : « Variante » — nouveau formulaire prérempli (nom « … — variante », mêmes lots et mL), sans volume', (await f.locator('[data-af-nom]').inputValue()) === 'Essai fictif A — variante' && (await f.locator('[data-af-ml="0"]').inputValue()) === '60' && (await f.locator('[data-af-vol]').inputValue()) === '', await f.locator('[data-af-nom]').inputValue());
  await fermer(page);
  await page.locator(`[data-af-ouvrir="${A.id}"]`).click(); await page.waitForTimeout(500); f = ov(); await f.locator('[data-af-ecarter]').click(); await page.waitForTimeout(600);
  d = await db(page);
  ok('6 : A écarté — statut gardé, plus de volume réservé, « Remettre en cours » proposé', d.assemblagesFictifs[0].statut === 'ecarte' && (await f.locator('[data-af-reserve]').count()) === 0 && (await f.locator('[data-af-reprendre]').count()) === 1, d.assemblagesFictifs[0].statut);
  await fermer(page);
  ok('6 : liste — un essai en cours, 1,00 hL réservé ; « Voir aussi les réalisés et les écartés »', (await page.locator('[data-af-liste] [data-af-ouvrir]').count()) === 1 && /1,00 hL/.test(await txt(page.locator('[data-af-vue] .kpis'))) && /Voir aussi les réalisés et les écartés/.test(await txt(page.locator('[data-af-vue]'))), await txt(page.locator('[data-af-vue] .kpis')));
  // 7. fiche du lot : volume réservé
  await page.evaluate((id) => { window.__lot = id; }, B.parts[0].lotId);
  await page.locator(`[data-af-ouvrir="${B.id}"]`).click(); await page.waitForTimeout(500); await ov().locator('[data-af-ligne] button.linkish').first().click(); await page.waitForTimeout(700);
  ok('7 : fiche du lot AMP-01 — « Réservé par 1 projet(s) d’assemblage en cours : 0,50 hL — Essai fictif B »', /Réservé par 1 projet\(s\) d’assemblage en cours : 0,50 hL — Essai fictif B/.test(await txt(page.locator('[data-lot-fictifs]').last())), (await page.locator('[data-lot-fictifs]').count()));
  await fermer(page);
  // 8. essais de dosage : dose en g/L
  await page.locator('[role=tablist] [role=tab]', { hasText: /^Dégustations/ }).click(); await page.waitForTimeout(400);
  await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-dg-etape="dosage"]').click(); await f.locator('[data-dg-genre="classement"]').click(); await f.locator('[data-dg-critere-classement]').fill('du moins sucré au plus sucré'); await page.waitForTimeout(200);
  await f.locator('[data-dg-choisir]').click(); await page.waitForTimeout(300);
  const dos = f.locator('[data-dg-propose^="essai:dos:"]'); const nDos = await dos.count(); await dos.first().click(); await dos.first().click(); await dos.first().click(); await page.waitForTimeout(300);
  ok('8 : étape « Essais de dosage » — lots sur lattes proposés ; le même lot ajouté trois fois (un échantillon par dose)', nDos >= 1 && (await f.locator('[data-dg-ech-ligne]').count()) === 3 && (await f.locator('[data-dg-dose]').count()) === 3, nDos);
  await f.locator('[data-dg-dose="0"]').fill('0'); await f.locator('[data-dg-dose="1"]').fill('12'); await f.locator('[data-dg-dose="2"]').fill('6'); await f.locator('[data-dg-titre-liqueur="2"]').fill('700'); await page.waitForTimeout(300);
  const noms = await f.locator('[data-dg-ech-ligne] input[aria-label^="Échantillon"]').evaluateAll((L) => L.map((i) => i.value));
  ok('8 : le libellé suit la dose (« … · 6 g/L ») ; mention et liqueur par bouteille (6 g/L · Extra brut · 6,4 mL)', /· 0 g\/L$/.test(noms[0]) && /· 12 g\/L$/.test(noms[1]) && /· 6 g\/L$/.test(noms[2]) && /Brut nature/.test(await txt(f.locator('[data-dg-dose-info="0"]'))) && /6 g\/L · Extra brut · 6,4 mL de liqueur par flacon/.test(await txt(f.locator('[data-dg-dose-info="2"]'))), [noms, await txt(f.locator('[data-dg-dose-info="2"]'))]);
  await page.screenshot({ path: SC + '/shots/t170-dosage.png', fullPage: false });
  if (!(await f.locator('[data-dg-operateur][aria-pressed="true"]').count())) await f.locator('[data-dg-operateur]').first().click();
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900);
  d = await db(page); D = d.degustations[d.degustations.length - 1]; const E = D.echantillons;
  ok('8 : classement créé — doses gardées (0, 12, 6 g/L ; titre 700), ordre attendu = doses croissantes', D.genre === 'classement' && E.map((e) => e.dosage.gL).join() === '0,12,6' && E[2].dosage.titre === 700 && (D.classement.ordreAttendu || []).join() === [E[0].id, E[2].id, E[1].id].join(), D.classement);
  await fermer(page);
  await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(500); f = ov(); await f.locator('[data-dg-etape="dosage"]').click(); await f.locator('[data-dg-libre]').click(); await page.waitForTimeout(200); await f.locator('[data-dg-dose="0"]').fill('200');
  if (!(await f.locator('[data-dg-operateur][aria-pressed="true"]').count())) await f.locator('[data-dg-operateur]').first().click();
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(400);
  ok('8 : dose de 200 g/L — refusée sous le champ (entre 0 et 150 g/L)', /dose entre 0 et 150 g\/L/.test(await txt(f.locator('[data-dg-ech-ligne="0"]'))), await txt(f.locator('[data-dg-ech-ligne="0"]')));
  await fermer(page);
  ok('aucune erreur', errors.length === 0, errors);
  await browser.close();
}
// 9. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 800 }, date: '2026-11-27T10:00:00', init: () => localStorage.setItem('oenotrack-langue', 'en') });
  await page.click('#tab-degustation'); await page.waitForTimeout(600);
  await page.locator('[role=tablist] [role=tab]', { hasText: 'Blend projects' }).click(); await page.waitForTimeout(400);
  const t0 = await txt(page.locator('#contenu'));
  ok('9 : anglais — « Blend projects », état vide et bouton traduits', /No blend project/i.test(t0) && /Blend project/.test(await txt(page.locator('[data-af-nouveau]'))) && !/Assemblage|fictif/i.test(t0), t0.slice(0, 400));
  await page.locator('[data-af-nouveau]').click(); await page.waitForTimeout(500); const f = page.locator('.overlay').last(); const tf = await txt(f);
  ok('9 : formulaire traduit (nom, parts en pourcentages ou en mL, volume à assembler, cuve d’assemblage), aucun mot français', /Trial name/i.test(tf) && /As percentages/i.test(tf) && /In mL/i.test(tf) && /Volume to blend/i.test(tf) && /Blending tank/i.test(tf) && !/\b(assemblage|éprouvette|Lots de|Saisie|facultatif|Choisissez)\b/i.test(tf), tf.slice(0, 700));
  const w = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('9 : téléphone — rien ne dépasse la largeur de l’écran', w <= 392, w);
  await page.screenshot({ path: SC + '/shots/t170-tel-en.png', fullPage: false });
  ok('aucune erreur (anglais)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\nt170 : ${ko} ÉCHEC(S)` : '\nt170 : TOUT PASSE'); process.exit(ko ? 1 : 0);
