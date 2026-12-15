// 0.122.0-alpha.1 (dégustation : fiches personnalisables, deux niveaux) — Dégustation › Réglages › « Fiches de dégustation » :
// copie d'une fiche d'origine, nom vide refusé, critères ajoutés (échelle aux couleurs choisies, nombre, oui / non obligatoire),
// niveau « expert seulement », présentation, aperçu des deux fiches ; séance avec la fiche ; fiche simplifiée (obligatoire refusé),
// fiche expert (nombre hors limites refusé, intensité d'un arôme) ; résultats (autres critères, niveaux) ; fiches à imprimer ;
// export puis import (identique, ajout) ; séance guidée → fiche expert ; anglais. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const reglages = async (page) => { await page.click('#tab-degustation'); await page.waitForTimeout(500); await page.locator('.subtab', { hasText: /Réglages|Settings/ }).first().click(); await page.waitForTimeout(500); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: '2026-12-16T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  // 1. liste
  await reglages(page); const sec = page.locator('[data-ft-fiches]');
  ok('1 : « Fiches de dégustation » — quatre fiches d’origine, aucune de l’exploitation', (await sec.locator('[data-ft-origine]').count()) === 4 && (await sec.locator('[data-ft-aucune]').count()) === 1, await txt(sec));
  // 2. copie de la fiche complète
  await sec.locator('[data-ft-copier-origine="complete"]').click(); await page.waitForTimeout(500); let f = ov();
  ok('2 : éditeur — copie nommée « Fiche complète (copie) », cinq rubriques', (await f.locator('[data-ft-nom]').inputValue()) === 'Fiche complète (copie)' && (await f.locator('[data-ft-rubrique]').count()) === 5);
  await f.locator('[data-ft-nom]').fill(''); await f.locator('[data-ft-enregistrer]').click(); await page.waitForTimeout(400);
  ok('2 : nom vide refusé, sous le champ', /Donnez un nom à la fiche/.test(await txt(f.locator('[data-sheet-erreur]'))));
  await f.locator('[data-ft-nom]').fill('Fiche du chai fictive');
  // critère « Brillance » (échelle à deux niveaux colorés) dans « L’œil »
  await f.locator('[data-ft-ajouter="0"]').selectOption('echelle'); await page.waitForTimeout(200);
  const n0 = await f.locator('[data-ft-rubrique="0"] [data-ft-critere]').count(); const k0 = `0:${n0 - 1}`;
  await f.locator(`[data-ft-critere-nom="${k0}"]`).fill('Brillance'); await f.locator(`[data-ft-critere-detail="${k0}"]`).click(); await page.waitForTimeout(200);
  const det = f.locator(`[data-ft-critere-reglages="rubriques.0.criteres.${n0 - 1}"]`);
  await det.locator('[data-ft-niveau-nom="0"]').fill('Terne'); await det.locator('[data-ft-niveau-nom="1"]').fill('Lumineux'); await det.locator('[data-ft-niveau-nom="2"]').fill('Éclatant');
  await det.locator('[data-ft-niveau-couleur="0"]').fill('#777777'); await det.locator('[data-ft-niveau-couleur="1"]').fill('#e8d46a'); await det.locator('[data-ft-niveau-couleur="2"]').fill('#fff6b0');
  await det.getByText('Afficher les couleurs (nuancier)').click();
  // « Limpidité » : expert seulement → déjà expert ; « Équilibre » passe en expert puis revient
  // nombre dans « La bouche », marqué expert seulement
  await f.locator('[data-ft-ajouter="2"]').selectOption('nombre'); await page.waitForTimeout(200);
  const n2 = await f.locator('[data-ft-rubrique="2"] [data-ft-critere]').count(); const k2 = `2:${n2 - 1}`;
  await f.locator(`[data-ft-critere-nom="${k2}"]`).fill('Température de service'); await f.locator(`[data-ft-critere-detail="${k2}"]`).click(); await page.waitForTimeout(200);
  const det2 = f.locator(`[data-ft-critere-reglages="rubriques.2.criteres.${n2 - 1}"]`); await det2.getByLabel('Minimum').fill('4'); await det2.getByLabel('Maximum').fill('20'); await det2.getByLabel('Unité').fill('°C');
  await f.locator(`[data-ft-critere-niveau="${k2}"]`).click();
  // oui / non obligatoire dans « Altérations »
  await f.locator('[data-ft-ajouter="3"]').selectOption('ouinon'); await page.waitForTimeout(200);
  const n3 = await f.locator('[data-ft-rubrique="3"] [data-ft-critere]').count(); const k3 = `3:${n3 - 1}`;
  await f.locator(`[data-ft-critere-nom="${k3}"]`).fill('Défaut rédhibitoire'); await f.locator(`[data-ft-critere="${k3}"]`).getByText('Obligatoire').click();
  ok('2 : critères ajoutés — échelle, nombre « expert seulement », oui / non', (await f.locator(`[data-ft-critere-niveau="${k2}"]`).getAttribute('aria-pressed')) === 'true' && (await f.locator(`[data-ft-critere="${k3}"]`).getAttribute('data-ft-critere-type')) === 'ouinon');
  // présentation
  await f.locator('[data-ft-onglet="presentation"]').click(); await f.locator('[data-ft-titre]').fill('Fiche maison fictive'); await f.locator('[data-ft-entete]').fill('Servir à 10 °C.');
  // aperçu
  await f.locator('[data-ft-apercu-ouvrir]').click(); await page.waitForTimeout(400); let a = ov();
  const nuS = a.locator('[data-dg-nuancier]'); const nS = await a.locator('[data-dg-critere], [data-dg-nombre], [data-dg-ouinon]').count();
  ok('3 : aperçu simplifié — Brillance en nuancier (trois pastilles colorées), « Défaut rédhibitoire », sans la température', (await a.locator('[data-ft-apercu]').getAttribute('data-ft-apercu')) === 'simple' && (await a.locator('[data-dg-nuancier] .dg-teinte-pastille').count()) >= 3 && (await a.locator('[data-dg-ouinon]').count()) === 1 && (await a.locator('[data-dg-nombre]').count()) === 0, [await a.locator('[data-dg-nuancier] .dg-teinte-pastille').count(), await a.locator('[data-dg-ouinon]').count(), await a.locator('[data-dg-nombre]').count()]);
  await a.locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(300);
  const nE = await a.locator('[data-dg-critere], [data-dg-nombre], [data-dg-ouinon]').count();
  ok('3 : aperçu expert — plus de critères, la température de service, les notes par partie', nE > nS && (await a.locator('[data-dg-nombre]').count()) === 1 && (await a.locator('[data-dg-note-partie]').count()) === 4, [nS, nE]);
  await a.locator('.sheet-f button', { hasText: 'Fermer' }).click(); await page.waitForTimeout(300); f = ov();
  await f.locator('[data-ft-enregistrer]').click(); await page.waitForTimeout(600);
  let d = await db(page); const ft = (d.fichesDegustation || [])[0];
  ok('4 : fiche enregistrée — critères de l’exploitation, couleurs, présentation', !!ft && ft.nom === 'Fiche du chai fictive' && ft.presentation.titre === 'Fiche maison fictive' && ft.rubriques[0].criteres.some((c) => c.label === 'Brillance' && c.couleurs && c.niveaux[0].couleur === '#777777') && ft.rubriques[3].criteres.some((c) => c.type === 'ouinon' && c.obligatoire), ft && ft.rubriques.map((r) => r.criteres.length));
  ok('4 : la liste montre la fiche et ses deux niveaux', (await sec.locator('[data-ft-fiche]').count()) === 1 && /critère\(s\) en fiche simplifiée/.test(await txt(sec.locator('[data-ft-fiche]'))));
  // 5. séance avec la fiche
  await page.locator('.subtab', { hasText: /Dégustations|Tastings/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-dg-modele]').selectOption(ft.id); await page.waitForTimeout(200);
  ok('5 : formulaire — fiche de l’exploitation choisie, notation de la fiche, fiche proposée « simplifiée »', (await f.locator('[data-dg-bareme-fiche]').count()) === 1 && (await f.locator('[data-dg-niveau-defaut]').inputValue()) === 'simple');
  await f.locator('[data-dg-choisir]').click(); await page.waitForTimeout(300); await f.locator('[data-dg-propose]').nth(0).click();
  await f.locator('[data-dg-invite]').fill('Anne Fictive'); await f.locator('[data-dg-invite]').press('Enter'); await f.locator('[data-dg-invite]').fill('Bruno Fictif'); await f.locator('[data-dg-invite]').press('Enter'); await page.waitForTimeout(200);
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(900);
  d = await db(page); const s0 = d.degustations[d.degustations.length - 1];
  ok('5 : séance enregistrée avec la copie de la fiche', s0.ficheTypeId === ft.id && s0.ficheType && s0.ficheType.nom === 'Fiche du chai fictive' && s0.fiche === 'complete' && s0.niveauDefaut === 'simple', [s0.ficheTypeId, s0.fiche]);
  let s = ov().locator('[data-dg-seance]'); if (!(await s.count())) { await page.locator(`main [data-dg-ouvrir="${s0.id}"]`).click(); await page.waitForTimeout(500); s = ov().locator('[data-dg-seance]'); }
  const E = s0.echantillons[0].id; const G = s0.degustateurs.map((g) => g.id);
  await s.locator(`[data-dg-cellule="${E}:${G[0]}"]`).click(); await page.waitForTimeout(500); let fi = ov();
  ok('6 : fiche du dégustateur — fiche simplifiée proposée, choix visible', (await fi.locator('[data-dg-fiche-niveau]').getAttribute('data-dg-fiche-niveau')) === 'simple' && (await fi.locator('[data-dg-niveau-choix]').count()) === 2 && (await fi.locator('[data-dg-nombre]').count()) === 0);
  await fi.locator('[data-dg-note]').fill('15'); await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(400);
  ok('6 : critère obligatoire refusé sous le champ', /Défaut rédhibitoire » : à renseigner/.test(await txt(fi.locator('[data-sheet-erreur]'))));
  await fi.locator('[data-dg-ouinon-choix="non"]').click(); await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db(page); let v = d.degustations.find((x) => x.id === s0.id).evaluations[0];
  ok('6 : fiche simplifiée enregistrée (niveau, oui / non dans les critères de l’exploitation)', !!v && v.niveau === 'simple' && v.note === 15 && Object.values(v.valeursPlus || {}).includes(false), v);
  // fiche expert pour le second dégustateur
  await fi.locator('[data-dg-qui]').selectOption(G[1]); await page.waitForTimeout(400);
  await fi.locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(300);
  ok('7 : fiche expert — la température de service et les notes par partie', (await fi.locator('[data-dg-nombre]').count()) === 1 && (await fi.locator('[data-dg-note-partie]').count()) === 4);
  await fi.locator('[data-dg-nombre]').fill('35'); await fi.locator('[data-dg-ouinon-choix="oui"]').click();
  for (const [k, x] of [['oeil', '3'], ['nez', '5'], ['bouche', '6'], ['harmonie', '2']]) await fi.locator(`[data-dg-note-partie="${k}"]`).fill(x);
  await fi.locator('[data-dg-desc-recherche="aromes"]').fill('citron'); await page.waitForTimeout(150); await fi.locator('[data-dg-descripteurs="aromes"] [data-dg-desc]').first().click(); await fi.locator('[data-dg-desc-recherche="aromes"]').fill('');
  await page.waitForTimeout(150); ok('7 : intensité de l’arôme coché proposée', (await fi.locator('[data-dg-intensite]').count()) === 1);
  await fi.locator('[data-dg-intensite] [data-dg-intensite-niveau="3"]').click();
  await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(400);
  ok('7 : nombre hors limites refusé sous le champ', /Température de service » : entre 4 et 20 °C/.test(await txt(fi.locator('[data-sheet-erreur]'))));
  await fi.locator('[data-dg-nombre]').fill('11'); await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db(page); v = d.degustations.find((x) => x.id === s0.id).evaluations.find((x) => x.degustateurId === G[1]);
  ok('7 : fiche expert enregistrée (niveau, nombre, intensité, notes par partie)', !!v && v.niveau === 'expert' && v.note === 16 && Object.values(v.valeursPlus || {}).includes(11) && Object.values(v.aromesIntensite || {}).includes(3), v);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 8. résultats (séance clôturée)
  await page.evaluate((id) => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); degCloturer(b, id, 'Fin fictive'); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); }, s0.id);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degustation'); await page.waitForTimeout(500); await page.locator(`main [data-dg-ouvrir="${s0.id}"]`).click(); await page.waitForTimeout(600); s = ov().locator('[data-dg-seance]');
  ok('8 : résultats — une fiche simplifiée et une expert, autres critères (température, oui / non)', (await s.locator(`[data-dg-niveaux="1:1"]`).count()) === 1 && /Température de service/.test(await txt(s.locator('[data-dg-autres]'))) && /oui × 1, non × 1/.test(await txt(s.locator('[data-dg-autres]'))));
  // 9. fiches à imprimer
  await s.locator('[data-dg-papier]').click(); await page.waitForTimeout(600); const p = ov();
  ok('9 : fiches à imprimer — titre de la fiche, en-tête, fiche simplifiée', /Fiche maison fictive/.test(await txt(p.locator('[data-dg-impression]'))) && /Servir à 10 °C/.test(await txt(p.locator('[data-dg-impression]'))) && (await p.locator('[data-dg-papier-niveau="simple"]').count()) >= 1);
  await p.locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(300);
  ok('9 : fiche expert à imprimer — la température de service', /Température de service/.test(await txt(p.locator('[data-dg-impression]'))) && (await p.locator('[data-dg-papier-niveau="expert"]').count()) >= 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 10. export puis import
  await reglages(page);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('[data-ft-exporter]').click()]);
  const fic = path.join(SC, 'fiches-exportees.json'); await dl.saveAs(fic); const ex = JSON.parse(fs.readFileSync(fic, 'utf8'));
  ok('10 : export — format des fiches de dégustation, sans données de l’exploitation', ex.format === 'oenotrack-fiches-degustation' && ex.fiches.length === 1 && !('degustations' in ex), dl.suggestedFilename());
  await page.setInputFiles('[data-ft-fichier]', fic); await page.waitForTimeout(800);
  ok('10 : même fichier — « identique », rien à importer', (await ov().locator('[data-ft-action="identique"]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ex.fiches[0].nom = 'Fiche importée fictive'; const fic2 = path.join(SC, 'fiches-a-importer.json'); fs.writeFileSync(fic2, JSON.stringify(ex));
  await page.setInputFiles('[data-ft-fichier]', fic2); await page.waitForTimeout(800);
  ok('10 : autre nom — ajout coché', (await ov().locator('[data-ft-action="ajout"]').count()) === 1); await ov().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  d = await db(page); ok('10 : fiche importée', d.fichesDegustation.length === 2 && d.fichesDegustation.some((x) => x.nom === 'Fiche importée fictive'));
  // 11. séance guidée → fiche expert
  await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator('.subtab', { hasText: /Dégustations|Tastings/ }).first().click(); await page.waitForTimeout(300);
  const id2 = await page.evaluate((fid) => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = degSave(b, { date: todayISO(), etape: 'vin_clair', genre: 'fiche', fiche: fid, niveauDefaut: 'simple', titre: 'Séance guidée fictive', echantillons: [{ libelle: 'Cuve fictive', couleur: 'blanc' }], degustateurs: [{ nom: 'Claire Fictive' }] }, null); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return r.id; }, ft.id);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degustation'); await page.waitForTimeout(500); await page.locator(`main [data-dg-ouvrir="${id2}"]`).click(); await page.waitForTimeout(500);
  await ov().locator('[data-dg-accueil-ouvrir]').click(); await page.waitForTimeout(400); await ov().locator('[data-dg-accueil-nom]').first().click(); await page.waitForTimeout(400);
  const g = ov().locator('[data-dg-guidee]');
  ok('11 : séance guidée de la fiche — Brillance au premier pas', (await g.count()) === 1 && /Brillance/.test(await txt(g)));
  await g.locator('[data-dg-vers-expert]').click(); await page.waitForTimeout(500);
  ok('11 : « Passer à la fiche expert » — la fiche entière, choix retenu', (await ov().locator('[data-dg-fiche-niveau="expert"]').count()) === 1 && await page.evaluate(() => /expert/.test(localStorage.getItem('oenotrack-degustation-niveau') || '')));
  await page.screenshot({ path: SC + '/shots/t197-expert.png' });
  ok('aucune erreur', !errors.length, errors);
  await browser.close();
}
// 12. anglais
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 1300, height: 950 }, init });
  await reglages(page); const t = await txt(page.locator('[data-ft-fiches]'));
  ok('12 en : « Tasting sheets », fiches d’origine traduites', /Tasting sheets/.test(t) && /Original sheets/.test(t) && /Copy to customise/.test(t) && !/Fiches d’origine|Copier pour/.test(t), t.slice(0, 300));
  await page.locator('[data-ft-nouvelle]').click(); await page.waitForTimeout(500); const e = await txt(page.locator('.overlay').last());
  ok('12 en : éditeur traduit', /New tasting sheet/.test(e) && /Simplified and expert/.test(e) && /Add a criterion/.test(e) && !/Nouvelle fiche de dégustation|Simplifiée et expert/.test(e), e.slice(0, 400));
  ok('12 en : aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
