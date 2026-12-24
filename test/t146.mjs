// 0.79.0-alpha.1 (audit des fréquences, lots 2 et 3) : choix de la fréquence en fiche (recherche, onglets, adaptées à la cible, consigne
// pour cette cible), « ＋ précision », délais d'une ligne (refus sous le champ, enregistrés, affichés), « ⧉ Copier en règle », « 🔮 Simuler »,
// état et prochaine échéance des lignes, « Voir les tâches » / « Voir la ligne », calendrier (frise, grille, agenda retenus sur l'appareil,
// impression), atelier des règles (« ＋ Ajouter un déclencheur »), anglais, téléphone. Données fictives (base d'exemple).
import { open, freqChoisir, regleAjouter } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const ov = (page) => page.locator('.overlay').last();
const sous = async (page, re) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(500); };
const echap = async (page) => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 }, date: '2026-11-12T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await sous(page, /Plan de nettoyage/);
  // état des lignes
  const etats = await page.locator('[data-plan-etat]').evaluateAll((L) => L.map((x) => x.getAttribute('data-plan-etat')));
  ok('plan : état de chaque ligne (à jour, en retard, non conforme, consigne)', etats.length >= 10 && etats.includes('consigne') && etats.some((x) => x === 'retard' || x === 'nonconforme'), etats);
  await page.waitForSelector('[data-plan-prochaine^="2026-"]', { timeout: 15000 }).catch(() => null); // 0.198.0-alpha.1 (audit T-07) : cherchée après l'état, en temps mort
  ok('… prochaine échéance datée sur une ligne calendaire', (await page.locator('[data-plan-prochaine^="2026-"]').count()) >= 1);
  ok('… explication repliable (plus d’encadré en tête)', (await page.locator('main .notice', { hasText: 'Plan de nettoyage et de désinfection' }).count()) === 0 && (await page.locator('main details[data-aide="plan-nettoyage"]').count()) === 1);
  const btnT = page.locator('[data-plan-voir-taches]').first(); const lid = await btnT.getAttribute('data-plan-voir-taches'); await btnT.click(); await page.waitForTimeout(600);
  const T = await page.locator('[data-afaire-ligne]').evaluateAll((L) => L.map((x) => x.getAttribute('data-afaire-ligne')));
  ok('« Voir les tâches » → À faire filtré sur la ligne, regroupé par ligne', (await page.locator(`[data-afaire-filtre-ligne="${lid}"]`).count()) === 1 && T.length === 1 && T[0] === lid, T);
  await page.locator(`[data-afaire-filtre-ligne] button`).click(); await page.waitForTimeout(300);
  ok('… filtre retiré : toutes les lignes, une tête par ligne', (await page.locator('[data-afaire-ligne]').count()) >= 2);
  await page.locator(`[data-afaire-voir-ligne="${lid}"]`).click(); await page.waitForTimeout(600);
  ok('« Voir la ligne » → plan, ligne mise en évidence', (await page.locator(`[data-plan-ligne="${lid}"].plan-ligne-visee`).count()) === 1);
  // choix de la fréquence
  const carte = page.locator('[data-plan-ligne="pn_transfert_rincage"]'); await carte.scrollIntoViewIfNeeded(); await carte.locator('button', { hasText: /^Modifier$/ }).click(); await page.waitForTimeout(450);
  let f = ov(page);
  ok('ligne : fréquence = bouton (plus de liste déroulante), puce avec icône', (await f.locator('button[data-frequence-choix="0"]').count()) === 1 && /🔔|📝|⚠|consigne pour cette cible/.test(await txt(f.locator('[data-frequence="0"] [data-frequence-alerte]'))));
  await f.locator('[data-frequence-choix="0"]').click(); await page.waitForTimeout(300); let S = page.locator('[data-freq-choix]').last();
  const ong = await S.locator('[data-freq-onglet]').count();
  ok('fiche de choix : recherche, onglets par typologie, exemple', ong === 7 && (await S.locator('[data-freq-recherche]').count()) === 1 && /ex\. /.test(await txt(S.locator('[data-freq-option="finSemaine"]'))));
  ok('… cible « locaux et matériel » : avant remplissage = consigne pour cette cible, en bas de liste', (await S.locator('[data-freq-option="avantRemplissage"][data-freq-adaptee="non"]').count()) === 1 && /Seuls les contenants/.test(await txt(S.locator('[data-freq-option="avantRemplissage"]'))));
  await S.locator('[data-freq-recherche]').fill('vidange'); await page.waitForTimeout(200);
  ok('… recherche « vidange » : après transfert / vidange trouvée', (await S.locator('[data-freq-option="apresTransfert"]').count()) === 1 && (await S.locator('[data-freq-option]').count()) < 6);
  await S.locator('[data-freq-recherche]').fill(''); await S.locator('[data-freq-onglet="critique"]').click(); await page.waitForTimeout(200);
  ok('… onglet « Critiques » : deux fréquences', (await S.locator('[data-freq-option]').count()) === 2);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await freqChoisir(f, 0, 'periodique'); await f.locator('[aria-label="Nombre de jours 1"]').fill('10');
  ok('… précision repliée derrière « ＋ précision »', (await f.locator('[data-frequence-precision="0"]').count()) === 0 && (await f.locator('[data-frequence-precision-ouvrir="0"]').count()) === 1);
  await f.locator('[data-frequence-precision-ouvrir="0"]').click(); await page.waitForTimeout(100);
  ok('… « ＋ précision » ouvre le champ', (await f.locator('[data-frequence-precision="0"]').count()) === 1);
  // délais
  await f.locator('[data-plan-delais] summary').click(); await page.waitForTimeout(100);
  await f.locator('[data-plan-delai-retard]').fill('400'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  ok('délais : 400 jours refusé sous le champ', /Nombre entier attendu, de 0 à 365/.test(await txt(f.locator('.champ-erreur'))) && (await page.locator('.overlay').count()) >= 1);
  await f.locator('[data-plan-delai-retard]').fill('2'); await f.locator('[data-plan-delai-nc]').fill('7');
  // simulation de la ligne en cours de saisie
  await f.locator('[data-simuler]').click(); await page.waitForTimeout(600); S = ov(page);
  const nf = Number(await S.locator('[data-simulation-futur]').getAttribute('data-simulation-futur')); const np = Number(await S.locator('[data-simulation-passe]').getAttribute('data-simulation-passe'));
  ok('« 🔮 Simuler » : tous les 10 jours → 5 à 6 échéances sur 8 semaines, campagne passée par mois', nf >= 5 && nf <= 6 && np >= 30 && (await S.locator('[data-simulation-mois] .chip').count()) >= 10, [nf, np]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  let d = await db(); let e = d.planNettoyage.find((x) => x.id === 'pn_transfert_rincage');
  ok('… ligne enregistrée avec ses délais, affichés sur la carte', e.delais && e.delais.retard === 2 && e.delais.nonConforme === 7 && /en retard après 2 j · non conforme après 7 j/.test(await txt(carte)), e && e.delais);
  // copie en règle
  await carte.locator('button', { hasText: /^Modifier$/ }).click(); await page.waitForTimeout(400); f = ov(page);
  await f.locator('[data-frequence-copier-regle="0"]').click(); await page.waitForTimeout(500);
  ok('« ⧉ Copier en règle » : règle créée, atelier ouvert sur elle', (await ov(page).locator('[data-regle-form]').count()) === 1 && /Copie : Tous les 10 jours/.test(await ov(page).locator('[data-regle-nom]').inputValue()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(250); f = ov(page);
  ok('… la fréquence de la ligne devient la règle', (await f.locator('[data-frequence="0"][data-frequence-type="perso"]').count()) === 1);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  d = await db(); const rc = (d.reglesFrequence || []).find((x) => /^Copie : /.test(x.nom)); e = d.planNettoyage.find((x) => x.id === 'pn_transfert_rincage');
  ok('… règle enregistrée (tous les 10 jours, délais repris), ligne liée', rc && rc.declencheurs[0].type === 'intervalle' && rc.declencheurs[0].n === 10 && rc.retard === 2 && rc.nonConforme === 7 && e.frequences[0].momentId === `freqp:${rc.id}`, rc);
  // atelier : liste unique, simulation
  await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400); await page.locator('[data-regle-nouvelle]').click(); await page.waitForTimeout(400); f = ov(page);
  ok('atelier : « ＋ Ajouter un déclencheur » (une seule liste, plus de rangée de boutons)', (await f.locator('[data-regle-ajouter-decl-ouvrir]').count()) === 1 && (await f.locator('[data-regle-ajouter-decl]').count()) === 0);
  await regleAjouter(f, 'decl', 'joursSemaine'); await regleAjouter(f, 'cond', 'vendanges');
  ok('… déclencheur et condition ajoutés depuis la liste', (await f.locator('[data-regle-decl]').count()) === 2 && (await f.locator('[data-regle-cond="0"][data-regle-cond-type="vendanges"]').count()) === 1);
  await f.locator('[data-simuler]').click(); await page.waitForTimeout(500);
  ok('… « 🔮 Simuler » depuis l’atelier', (await ov(page).locator('[data-simulation]').count()) === 1);
  await echap(page);
  // calendrier
  await page.evaluate(() => localStorage.removeItem('oenotrack-hyg-calendrier'));
  await page.locator('[data-plan-calendrier-ouvrir]').click(); await page.waitForTimeout(600); S = ov(page);
  ok('calendrier : frise par défaut, une ligne par ligne du plan, légende', (await S.locator('[data-cal-frise] [data-cal-ligne]').count()) >= 2 && (await S.locator('[data-cal-legende] .cal-pt').count()) >= 4);
  await S.locator('[data-cal-forme="grille"]').click(); await page.waitForTimeout(300);
  ok('… grille du mois', (await S.locator('[data-cal-grille] .cal-case').count()) >= 28 && (await S.locator('[data-cal-grille] [data-cal-jour]').count()) >= 1);
  await S.locator('[data-cal-forme="agenda"]').click(); await S.locator('[data-cal-periode]').selectOption('8s'); await page.waitForTimeout(300);
  ok('… agenda sur 8 semaines', (await S.locator('[data-cal-agenda] [data-cal-jour]').count()) >= 4);
  ok('… impression : PDF et Imprimer', (await S.locator('[data-sortie-pdf]').count()) === 1 && (await S.locator('.report [data-cal-agenda]').count()) === 1);
  await page.screenshot({ path: `${SC}/shots/t146-calendrier.png` });
  await echap(page); await page.reload(); await page.waitForTimeout(1500); await sous(page, /Plan de nettoyage/);
  await page.locator('[data-plan-calendrier-ouvrir]').click(); await page.waitForTimeout(600);
  ok('… forme et période retenues sur l’appareil après rechargement', (await ov(page).locator('[data-cal-agenda]').count()) === 1 && (await ov(page).locator('[data-cal-periode]').inputValue()) === '8s');
  await echap(page);
  await page.screenshot({ path: `${SC}/shots/t146-plan.png` });
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, date: '2026-11-12T10:00:00', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Cleaning plan/ }).first().click(); await page.waitForTimeout(500);
  ok('téléphone : actions secondaires dans « ⋯ », calendrier et ajout visibles', (await page.locator('[data-plan-plus]').count()) === 1 && (await page.locator('[data-plan-calendrier-ouvrir]').count()) === 1 && (await page.locator('main button', { hasText: /Print the plan/ }).count()) === 0);
  ok('anglais : état des lignes traduit', /up to date|late|instruction/.test(await txt(page.locator('[data-plan-etat]').first())) && !/à jour|en retard|consigne/.test(await txt(page.locator('main'))), await txt(page.locator('[data-plan-etat]').first()));
  await page.locator('[data-plan-calendrier-ouvrir]').click(); await page.waitForTimeout(600);
  const c = await txt(ov(page));
  ok('anglais : calendrier traduit', /Cleaning plan calendar/.test(c) && /Timeline|Month grid|Agenda/.test(c) && !/Calendrier du plan|Grille du mois/.test(c), c.slice(0, 300));
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : aucune page plus large que l’écran', larg <= 392, larg);
  await page.screenshot({ path: `${SC}/shots/t146-tel.png` });
  ok('aucune erreur dans la page (téléphone)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
process.exit(ko ? 1 : 0);
