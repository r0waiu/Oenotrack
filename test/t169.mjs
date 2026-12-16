// 0.97.0-alpha.1 (module Dégustation) : espaces réorganisés, nouvelle dégustation (étape, échantillons de la cave, dégustateurs), fiche
// (échelles, arômes, notes sur 20, avis, refus sous le champ), résultats (moyennes, profil comparé, analyse de variance), fiches à
// imprimer, clôture ; essai triangulaire (plan à codes, réponses, résultat) ; classement ; calculateur ; réglages ; fiche du lot, menu
// d'une cuve, catalogue des opérations, registre ; anglais au téléphone ; mode sombre (rapport lisible), type « Belon ». Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const fermer = async (page) => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  // 1. espaces
  const menu = page.locator('[data-menu-lateral]');
  ok('1 : espace « Analyses & dégustation » (Analyses, Dégustation) et « Hygiène & matériel » ; Intrants seul ; plus de « Qualité & stocks »', (await menu.locator('#tab-labo').count()) === 1 && (await menu.locator('[data-menu-groupe="labo"] #tab-analyses, [data-menu-groupe="labo"] #tab-degustation').count()) === 2 && (await menu.locator('[data-menu-groupe="entretien"] #tab-hygiene, [data-menu-groupe="entretien"] #tab-equipements').count()) === 2 && (await menu.locator('#tab-intrants[data-niveau="module"]').count()) === 0 && (await menu.locator('#tab-intrants').count()) === 1 && (await menu.locator('#tab-qualite').count()) === 0, await txt(menu));
  await page.click('#tab-degustation'); await page.waitForTimeout(600);
  ok('1 : onglet Dégustation — état vide avec son action', (await page.locator('[data-degustation="seances"] [data-vide-action]').count()) === 1, await txt(page.locator('#contenu')));
  await page.screenshot({ path: SC + '/shots/t169-vide.png' });
  // 2. nouvelle dégustation
  await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(500); let f = ov();
  ok('2 : dix étapes proposées, « Vins clairs » choisie', (await f.locator('[data-dg-etape]').count()) === 10 && (await f.locator('[data-dg-etape="vin_clair"]').getAttribute('aria-checked')) === 'true');
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(400);
  ok('2 : sans échantillon — refus affiché dans la fiche', /Ajoutez au moins un échantillon/.test(await txt(f.locator('[data-sheet-erreur]'))), await txt(f));
  await f.locator('[data-dg-choisir]').click(); await page.waitForTimeout(300);
  const props = f.locator('[data-dg-propose]'); const nP = await props.count(); await props.nth(0).click(); await props.nth(1).click(); await page.waitForTimeout(200);
  ok('2 : vins de la cave proposés pour l’étape, deux choisis', nP >= 2 && (await f.locator('[data-dg-ech-ligne]').count()) === 2, nP);
  const opsB = f.locator('[data-dg-operateur]'); const nO = await opsB.count(); const dejaN = await f.locator('[data-dg-operateur][aria-pressed="true"]').count();
  for (let i = 0; i < nO && (await f.locator('[data-dg-operateur][aria-pressed="true"]').count()) < 2; i += 1) if ((await opsB.nth(i).getAttribute('aria-pressed')) !== 'true') await opsB.nth(i).click();
  await f.locator('[data-dg-invite]').fill('Invitée Test'); await f.locator('[data-dg-invite]').press('Enter'); await page.waitForTimeout(200);
  await page.screenshot({ path: SC + '/shots/t169-form.png', fullPage: false });
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900);
  let d = await db(page); let dg = d.degustations[0];
  ok('2 : dégustation créée — n° DG-2026-001, fiche complète sur 20, deux échantillons codés, trois dégustateurs', d.degustations.length === 1 && dg.numero === 'DG-2026-001' && dg.fiche === 'complete' && dg.bareme === 'sur20' && dg.echantillons.length === 2 && dg.echantillons.every((e) => /^\d{3}$/.test(e.code) && e.lotId) && dg.degustateurs.length === 3 && dg.degustateurs[2].nom === 'Invitée Test', { dejaN, dg });
  let s = ov();
  ok('2 : la séance s’ouvre — grille de 2 × 3 cases à saisir', (await s.locator('[data-dg-seance]').count()) === 1 && (await s.locator('[data-dg-cellule]').count()) === 6, await txt(s));
  // 3. fiche
  const E = dg.echantillons.map((e) => e.id); const G = dg.degustateurs.map((g) => g.id);
  await s.locator(`[data-dg-cellule="${E[0]}:${G[0]}"]`).click(); await page.waitForTimeout(500); let fi = ov();
  // 0.122.0-alpha.1 : une nouvelle séance propose la fiche simplifiée ; le dégustateur choisit la fiche expert (gardée pour la suite de la saisie)
  await fi.locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(200);
  ok('3 : fiche — rubriques œil, nez, bouche, altérations, note', (await fi.locator('[data-dg-rubrique]').evaluateAll((x) => x.map((y) => y.getAttribute('data-dg-rubrique')))).join() === 'oeil,nez,bouche,defauts,note', await txt(fi));
  ok('3 : vin tranquille blanc — ni effervescence ni tanins', (await fi.locator('[data-dg-critere="effervescence"], [data-dg-critere="tanins"]').count()) === 0 && (await fi.locator('[data-dg-critere="teinte"] [data-dg-niveau]').count()) === 6);
  const remplir = async (fi2, v) => { // v : { ac, nez, pers, oeil, nezN, bouche, harm, arome }
    await fi2.locator(`[data-dg-critere="acidite"] [data-dg-niveau="${v.ac}"]`).click(); await fi2.locator(`[data-dg-critere="intensiteNez"] [data-dg-niveau="${v.nez}"]`).click(); await fi2.locator(`[data-dg-critere="persistance"] [data-dg-niveau="${v.pers}"]`).click(); await fi2.locator(`[data-dg-critere="corps"] [data-dg-niveau="${v.pers}"]`).click();
    if (v.arome) { await fi2.locator('[data-dg-desc-recherche="aromes"]').fill(v.arome); await page.waitForTimeout(150); await fi2.locator('[data-dg-descripteurs="aromes"] [data-dg-desc]').first().click(); await fi2.locator('[data-dg-desc-recherche="aromes"]').fill(''); }
    await fi2.locator('[data-dg-note-partie="oeil"]').fill(String(v.oeil)); await fi2.locator('[data-dg-note-partie="nez"]').fill(String(v.nezN)); await fi2.locator('[data-dg-note-partie="bouche"]').fill(String(v.bouche)); await fi2.locator('[data-dg-note-partie="harmonie"]').fill(String(v.harm)); await page.waitForTimeout(150); };
  await remplir(fi, { ac: 2, nez: 2, pers: 2, oeil: 4, nezN: 5, bouche: '6,5', harm: 2, arome: 'citron' });
  await fi.locator('[data-dg-commentaire]').fill('Vif, citronné, belle longueur.'); await fi.locator('[data-dg-avis="retenu"]').click();
  await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(400);
  ok('3 : note de l’œil au-dessus de son maximum — refus sous le champ, rien d’enregistré', /entre 0 et 3/.test(await txt(fi.locator('[data-champ="notes.oeil"]'))) && (await db(page)).degustations[0].evaluations.length === 0, await txt(fi.locator('[data-dg-notes]')));
  await fi.locator('[data-dg-note-partie="oeil"]').fill('2,5'); await page.waitForTimeout(200);
  ok('3 : total calculé sur 20', (await fi.locator('[data-dg-total]').getAttribute('data-dg-total')) === '16', await txt(fi.locator('[data-dg-notes]')));
  await page.screenshot({ path: SC + '/shots/t169-fiche.png', fullPage: false });
  await fi.locator('[data-dg-suivant]').click(); await page.waitForTimeout(600);
  d = await db(page); let ev = d.degustations[0].evaluations;
  ok('3 : fiche enregistrée (échelles, arôme, notes, avis), passage à l’échantillon suivant', ev.length === 1 && ev[0].note === 16 && ev[0].valeurs.acidite === 2 && ev[0].aromes[0] === 'agrumes:Citron' && ev[0].decision === 'retenu' && ev[0].notes.bouche === 6.5 && (await fi.locator('[data-dg-fiche]').getAttribute('data-dg-fiche')) === `${E[1]}:${G[0]}`, ev);
  await remplir(fi, { ac: 1, nez: 1, pers: 1, oeil: 2, nezN: 4, bouche: 5, harm: 2, arome: 'pomme' }); await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(400);
  // les deux autres dégustateurs
  const plan = [[G[1], E[0], { ac: 2, nez: 2, pers: 2, oeil: 3, nezN: 5, bouche: 7, harm: 2, arome: 'citron' }], [G[1], E[1], { ac: 1, nez: 0, pers: 1, oeil: 2, nezN: 3, bouche: 5, harm: 1 }], [G[2], E[0], { ac: 3, nez: 2, pers: 2, oeil: 3, nezN: 5, bouche: 7, harm: 3 }], [G[2], E[1], { ac: 1, nez: 1, pers: 0, oeil: 2, nezN: 4, bouche: 4, harm: 2 }]];
  for (const [g, e, v] of plan) { await fi.locator('[data-dg-qui]').selectOption(g); await page.waitForTimeout(250); await fi.locator(`[data-dg-ech="${e}"]`).click(); await page.waitForTimeout(250); await remplir(fi, v); await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(350); }
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); s = ov();
  d = await db(page);
  ok('4 : six fiches saisies', d.degustations[0].evaluations.length === 6 && (await s.locator('[data-dg-cellule].fait').count()) === 6, d.degustations[0].evaluations.map((x) => x.note));
  const m1 = await txt(s.locator(`[data-dg-moyenne="${E[0]}"]`)); const m2 = await txt(s.locator(`[data-dg-moyenne="${E[1]}"]`));
  ok('4 : notes moyennes des deux échantillons (17,0 et 12,0)', m1 === '17,0' && m2 === '12,0', [m1, m2]);
  ok('4 : profil comparé — radar de deux séries, légende, tableau des moyennes', (await s.locator('[data-dg-radar="2"] polygon[stroke]').count()) === 2 && (await s.locator('[data-dg-radar] .dg-legende-item').count()) === 2 && (await s.locator('[data-dg-profil-table] tbody tr').count()) >= 3, await txt(s.locator('[data-dg-resultats]')).catch(() => ''));
  ok('4 : analyse de variance — différence significative entre les échantillons', (await s.locator('[data-dg-anova] [data-dg-verdict="oui"]').count()) === 1 && /F = /.test(await txt(s.locator('[data-dg-anova]'))), await txt(s.locator('[data-dg-anova]')).catch(() => ''));
  ok('4 : descripteurs cités (« Citron 2 / 3 », 0.123 : en barres)', /Citron 2 \/ 3/.test(await txt(s.locator('[data-dg-cites]'))), await txt(s.locator('[data-dg-cites]')).catch(() => ''));
  await s.locator('[data-dg-resultats]').scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t169-resultats.png' });
  // 5. impressions
  await s.locator('[data-dg-papier]').click(); await page.waitForTimeout(500);
  ok('5 : fiches à remplir — une page par dégustateur et par échantillon, cases à cocher', (await ov().locator('[data-dg-impression="fiches"] .dg-papier').count()) === 6 && (await ov().locator('.dg-case').count()) > 100);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await s.locator('[data-dg-imprimer-resultats]').click(); await page.waitForTimeout(500);
  ok('5 : résultats à imprimer — notes et analyse de variance', /Note moyenne \/ 20/i.test(await txt(ov().locator('[data-dg-impression="resultats"]'))) && /Analyse de variance/.test(await txt(ov().locator('[data-dg-impression="resultats"]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 6. clôture
  await s.locator('[data-dg-conclusion-saisie]').fill('Cuve retenue pour la cuvée de réserve.'); await s.locator('[data-dg-cloturer]').click(); await page.waitForTimeout(500);
  d = await db(page);
  ok('6 : dégustation clôturée avec sa conclusion ; plus de saisie ; « Rouvrir »', d.degustations[0].statut === 'cloturee' && /cuvée de réserve/.test(d.degustations[0].conclusion) && (await s.locator('[data-dg-saisir]').count()) === 0 && (await s.locator('[data-dg-rouvrir]').count()) === 1);
  await fermer(page);
  ok('6 : liste — une dégustation clôturée, sa note', /clôturée/i.test(await txt(page.locator('[data-dg-liste]'))) && /12,0 à 17,0 \/ 20/.test(await txt(page.locator('[data-dg-liste]'))), await txt(page.locator('[data-dg-liste]')));
  // 7. essai triangulaire à l'aveugle
  await page.locator('[data-dg-nouvel-essai]').click(); await page.waitForTimeout(500); f = ov();
  ok('7 : essai comparatif — étape « Essais d’assemblage », type triangulaire, effectif conseillé', (await f.locator('[data-dg-etape="assemblage"]').getAttribute('aria-checked')) === 'true' && (await f.locator('[data-dg-essai-type]').inputValue()) === 'triangulaire' && /dégustateurs conseillés/.test(await txt(f.locator('[data-dg-essai-aide]'))));
  await f.locator('[data-dg-libre]').click(); await f.locator('[data-dg-libre]').click(); await page.waitForTimeout(200);
  await f.locator('input[aria-label="Précisions, échantillon 1"]').fill('60 % cuve 4, 40 % cuve 7'); await f.locator('.check-l', { hasText: 'aveugle' }).locator('input').check();
  for (const n of ['Juge 1', 'Juge 2', 'Juge 3', 'Juge 4', 'Juge 5']) { await f.locator('[data-dg-invite]').fill(n); await f.locator('[data-dg-invite-ajouter]').click(); }
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900); s = ov(); d = await db(page); let es = d.degustations.find((x) => x.genre === 'essai');
  const nJ = es.degustateurs.length;
  ok('7 : plan de présentation tiré au sort — trois verres codés par dégustateur, codes tous différents', es.essai.plan.length === nJ && es.essai.plan.every((p) => p.verres.length === 3) && new Set(es.essai.plan.flatMap((p) => p.verres.map((v) => v.code))).size === nJ * 3 && (await s.locator('[data-dg-reponse]').count()) === nJ, es.essai);
  ok('7 : à l’aveugle — les produits des verres restent masqués', !/ A | B /.test(await txt(s.locator('[data-dg-reponses] tbody'))) && /Essai A/.test(await txt(s)) === false, await txt(s.locator('[data-dg-reponses]')));
  for (let i = 0; i < nJ; i += 1) await s.locator('[data-dg-reponse]').nth(i).locator(`[data-dg-rep="${i === 0 ? 0 : 1}"]`).click();
  await page.waitForTimeout(500); d = await db(page); es = d.degustations.find((x) => x.genre === 'essai');
  const r7 = await txt(s.locator('[data-dg-essai-resultat]'));
  ok(`7 : ${nJ - 1} bonnes réponses sur ${nJ} — différence perçue, probabilité et d′ affichés`, es.essai.reponses.filter((x) => x.correct).length === nJ - 1 && (await s.locator('[data-dg-essai-resultat] [data-dg-verdict="oui"]').count()) === 1 && new RegExp(`${nJ - 1} / ${nJ}`).test(r7) && /d′/i.test(r7), r7);
  await s.locator('[data-dg-voir]').click(); await page.waitForTimeout(300);
  ok('7 : « Voir les noms » montre les produits à l’organisateur', /Essai A/.test(await txt(s)) && / [AB]\b/.test(await txt(s.locator('[data-dg-reponses] tbody'))));
  await s.locator('[data-dg-proposer]').click(); await page.waitForTimeout(200);
  ok('7 : « Reprendre le résultat » propose la conclusion', /Différence perçue : /.test(await s.locator('[data-dg-conclusion-saisie]').inputValue()));
  await page.screenshot({ path: SC + '/shots/t169-essai.png' });
  await s.locator('[data-dg-papier]').click(); await page.waitForTimeout(400);
  ok('7 : feuilles de réponse — une par dégustateur, codes des verres, consigne', (await ov().locator('.dg-papier').count()) === nJ && (await ov().locator('.dg-verre').count()) === nJ * 3 && /Entourez le code du verre différent/.test(await txt(ov())));
  await fermer(page);
  // 8. classement
  await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(400); f = ov(); await f.locator('[data-dg-etape="dosage"]').click(); await f.locator('[data-dg-genre="classement"]').click();
  for (let i = 0; i < 3; i += 1) await f.locator('[data-dg-libre]').click();
  for (let i = 0; i < 3; i += 1) await f.locator(`input[aria-label="Échantillon ${i + 1}"]`).fill(['Dosage 4 g/L', 'Dosage 6 g/L', 'Dosage 8 g/L'][i]);
  await f.locator('[data-dg-critere-classement]').fill('du moins sucré au plus sucré'); for (const n of ['Juge 1', 'Juge 2']) { await f.locator('[data-dg-invite]').fill(n); await f.locator('[data-dg-invite-ajouter]').click(); }
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900); s = ov(); d = await db(page); let cl = d.degustations.find((x) => x.genre === 'classement'); const nC = cl.degustateurs.length;
  ok('8 : classement créé (essais de dosage, fiche effervescent)', cl.echantillons.length === 3 && cl.etape === 'dosage' && (await s.locator('[data-dg-ordre-item]').count()) === 3, cl);
  for (let i = 0; i < nC; i += 1) { await s.locator('[data-dg-classer]').click(); await page.waitForTimeout(350); }
  d = await db(page); cl = d.degustations.find((x) => x.genre === 'classement');
  ok('8 : un classement par dégustateur — test de Friedman et sommes des rangs', cl.classement.rangs.length === nC && /Friedman/.test(await txt(s.locator('[data-dg-classement-resultat]'))) && (await txt(s.locator(`[data-dg-somme="${cl.echantillons[0].id}"]`))) === `${nC},0`, await txt(s.locator('[data-dg-classement-resultat]')));
  await fermer(page);
  // 9. calculateur
  await page.locator('[role=tab]', { hasText: 'Calculateur' }).click(); await page.waitForTimeout(400); const c = page.locator('[data-dg-calculateur]');
  await c.locator('[data-dg-calc-n]').fill('24'); await c.locator('[data-dg-calc-k]').fill('13'); await page.waitForTimeout(300);
  ok('9 : calculateur — triangulaire, 13 bonnes réponses sur 24 : différence perçue (il en faut 13)', (await c.locator('[data-dg-calc-resultat] [data-dg-verdict="oui"]').count()) === 1 && /il en faut 13/.test(await txt(c.locator('[data-dg-calc-resultat]'))), await txt(c));
  await c.locator('[data-dg-calc-k]').fill('12'); await page.waitForTimeout(300);
  ok('9 : 12 sur 24 — différence non démontrée ; effectif conseillé affiché', (await c.locator('[data-dg-calc-resultat] [data-dg-verdict="non"]').count()) === 1 && Number(await c.locator('[data-dg-calc-effectif]').getAttribute('data-dg-calc-effectif')) > 5);
  // 10. réglages
  await page.locator('[data-subnav-reglages="reglages"]').click(); await page.waitForTimeout(400); const rg = page.locator('[data-dg-reglages]');
  await rg.locator('[data-dg-reglage="etapes"] [data-dg-option="mout"]').click(); await page.waitForTimeout(300); await rg.locator('[data-dg-reglage="familles"] [data-dg-option="animal"]').click(); await page.waitForTimeout(300); await rg.locator('[data-dg-reglage="criteres-bouche"] [data-dg-option="amertume"]').click(); await page.waitForTimeout(300);
  d = await db(page);
  ok('10 : options décochées gardées dans les réglages communs', d.settings.degustation.etapesOff.join() === 'mout' && d.settings.degustation.famillesOff.join() === 'animal' && d.settings.degustation.criteresOff.join() === 'amertume', d.settings.degustation);
  await page.locator('[role=tab]', { hasText: /^Dégustations/ }).click(); await page.waitForTimeout(300); await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(400);
  ok('10 : l’étape décochée n’est plus proposée', (await ov().locator('[data-dg-etape]').count()) === 9 && (await ov().locator('[data-dg-etape="mout"]').count()) === 0);
  await fermer(page);
  // 11. fiche d'un lot, menu d'une cuve, catalogue
  await page.click('#tab-cuverie'); await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); }); await page.mouse.move(900, 300); await page.waitForTimeout(600);
  await page.locator('text=P26-03-C').first().click(); await page.waitForTimeout(600); await ov().locator('[data-rubrique=lots] table .linkish').first().click(); await page.waitForTimeout(700);
  ok('11 : fiche du lot — rubrique « Dégustations » et bouton « 🥂 Déguster »', (await ov().locator('[data-lot-degustations]').count()) === 1 && (await ov().locator('[data-lot-deguster]').count()) === 1 && /Aucune dégustation de ce lot|Dégustations \(\d+\)/.test(await txt(ov())), (await txt(ov())).slice(0, 300));
  await ov().locator('[data-lot-deguster]').click(); await page.waitForTimeout(600);
  ok('11 : « Déguster » depuis la fiche du lot — formulaire prérempli avec le lot', (await ov().locator('[data-dg-form]').count()) === 1 && (await ov().locator('[data-dg-ech-ligne]').count()) === 1, (await txt(ov())).slice(0, 300));
  await fermer(page);
  await page.click('#tab-cuverie'); await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); }); await page.mouse.move(900, 300); await page.waitForTimeout(700); const mi = page.locator('[data-menu-deguster]'); const nM = await page.locator('[data-plan-menu]').count();
  for (let i = 0; i < Math.min(nM, 14) && !(await mi.count()); i += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(150); await page.locator('[data-plan-menu]').nth(i).click(); await page.waitForTimeout(350); }
  ok('11 : menu d’une cuve — « Dégustation de ce contenant »', (await mi.count()) === 1, await txt(page.locator('.ctx')).catch(() => ''));
  if (await mi.count()) { await mi.click(); await page.waitForTimeout(500); f = ov();
    ok('11 : formulaire prérempli — un échantillon (la cuve), fiche rapide du dégustateur ensuite', (await f.locator('[data-dg-ech-ligne]').count()) === 1 && (await f.locator('input[aria-label="Échantillon 1"]').inputValue()).length > 3, await txt(f));
    const nSel = await f.locator('[data-dg-operateur][aria-pressed="true"]').count(); if (!nSel) await f.locator('[data-dg-operateur]').first().click();
    await f.locator('[data-dg-modele]').selectOption('rapide'); await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900); fi = ov(); await fi.locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(200);
    ok('11 : un seul vin, un seul dégustateur — la fiche s’ouvre aussitôt (fiche rapide : note unique sur 20)', (await fi.locator('[data-dg-fiche]').count()) === 1 && (await fi.locator('[data-dg-note]').count()) === 1 && (await fi.locator('[data-dg-rubrique="oeil"]').count()) === 0, await txt(fi));
    ok('11 : critère décoché absent, famille décochée absente', (await fi.locator('[data-dg-critere="amertume"]').count()) === 0 && (await fi.locator('[data-dg-descripteurs="aromes"] [data-dg-famille="animal"]').count()) === 0 && (await fi.locator('[data-dg-descripteurs="aromes"] [data-dg-famille]').count()) > 10);
    await fi.locator('[data-dg-note]').fill('14,5'); await fi.locator('[data-dg-commentaire]').fill('Net, à suivre.'); await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(500); await fermer(page);
    d = await db(page); const dr = d.degustations[d.degustations.length - 1];
    ok('11 : note rapide enregistrée et rattachée au lot', dr.evaluations.length === 1 && dr.evaluations[0].note === 14.5 && !!dr.echantillons[0].lotId && !!dr.echantillons[0].contenantId, dr);
    await page.evaluate((id) => window.__oenotrackTests && window.__oenotrackTests.showLot && window.__oenotrackTests.showLot(id), dr.echantillons[0].lotId);
  }
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator('[data-nouvelle-op-panneau] [data-op-choix="degustation"]').first().click(); await page.waitForTimeout(600);
  ok('11 : « Dégustation » du catalogue des opérations ouvre le module', (await ov().locator('[data-dg-form]').count()) === 1, await txt(ov()).catch(() => ''));
  await fermer(page);
  // 12. registre
  await page.click('#tab-registres'); await page.waitForTimeout(700);
  ok('12 : registre « Dégustations »', /Dégustations/.test(await txt(page.locator('#contenu'))), (await txt(page.locator('#contenu'))).slice(0, 300));
  ok('aucune erreur de page', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
{
  // 13. anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, date: '2026-11-27T10:00:00', init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  await page.click('#tab-degustation'); await page.waitForTimeout(700);
  const t = await txt(page.locator('#contenu'));
  ok('13 : anglais — « Tastings », « New tasting », aucun mot français', /Tastings/i.test(t) && /New tasting/i.test(t) && !/Dégustation|Aucune|Calculateur|Réglages/.test(t), t.slice(0, 400));
  await page.locator('[data-vide-action-btn], [data-dg-nouvelle]').first().click(); await page.waitForTimeout(600); const f = page.locator('.overlay').last(); const tf = await txt(f);
  ok('13 : formulaire en anglais — étapes, genre, échantillons, dégustateurs', /Base wines/i.test(tf) && /Blending trials/i.test(tf) && /Samples/i.test(tf) && /Tasters/i.test(tf) && !/Étape|Échantillon|Dégustateur|aveugle/.test(tf), tf.slice(0, 700));
  const large = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok('13 : la page ne dépasse pas la largeur de l’écran', !large);
  await page.screenshot({ path: SC + '/shots/t169-tel-en.png' });
  ok('aucune erreur de page (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
{
  // 14. mode sombre : un rapport est une feuille blanche, ses encadrés et son texte secondaire restent lisibles ; type de contenant « Belon »
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00', init: () => { localStorage.setItem('oenotrack-theme', 'dark'); } });
  await page.waitForTimeout(600); await page.evaluate(() => { window.location.hash = '#confidentialite'; }); await page.waitForTimeout(700);
  const m = await page.evaluate(() => {
    const cv = document.createElement('canvas'); cv.width = 1; cv.height = 1; const cx = cv.getContext('2d', { willReadFrequently: true });
    const rgb = (c) => { cx.clearRect(0, 0, 1, 1); cx.fillStyle = '#fff'; cx.fillRect(0, 0, 1, 1); cx.fillStyle = c; cx.fillRect(0, 0, 1, 1); const d = cx.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
    const lum = (c) => { const f = (v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]); };
    const cr = (a, b) => { const x = lum(a); const y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
    const fond = (el) => { for (let e = el; e; e = e.parentElement) { const b = getComputedStyle(e).backgroundColor; if (b && !/rgba\(0, 0, 0, 0\)|transparent/.test(b)) return b; } return '#fff'; };
    const un = (sel) => { const el = document.querySelector(sel); if (!el) return null; const cs = getComputedStyle(el); return Math.round(cr(rgb(cs.color), rgb(fond(el))) * 10) / 10; };
    return { mode: document.documentElement.getAttribute('data-mode'), bref: un('.report .legal-bref'), brefLi: un('.report .legal-bref li'), petit: un('.report .legal-petit'), titre: un('.report h2'), para: un('.report .legal-doc p') };
  });
  ok('14 : mode sombre — « En bref » de la politique de confidentialité, texte secondaire et paragraphes lisibles sur la feuille (≥ 4,5:1)', m.mode === 'dark' && [m.bref, m.brefLi, m.petit, m.para].every((v) => v >= 4.5), m);
  await page.screenshot({ path: SC + '/shots/t169-legal-sombre.png' });
  await fermer(page); await page.evaluate(() => { try { window.history.replaceState(null, '', window.location.pathname); } catch (e) { /* rien */ } });
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="contenants"]').click(); await page.waitForTimeout(600);
  const tc = (await page.locator('#contenu input').evaluateAll((L) => L.map((x) => x.value))).join(' | ') + ' ' + (await txt(page.locator('#contenu')));
  ok('14 : type de contenant « Belon » dans Paramètres › Types de contenants', /Belon/.test(tc) && /Bombonne/.test(tc), tc.slice(0, 300));
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  ok('aucune erreur de page (mode sombre)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt169 : TOUT PASSE'); process.exit(ko ? 1 : 0);
