// 0.120.0-alpha.1 : dégustation, lot 2 — choix d'assemblage, décision, tours, travail par cuve ; nuancier par famille.
// Données fictives posées dans la page : un lot réparti dans deux cuves (transfert), deux assemblages fictifs (dont un par cuve).
// 1. Recette par cuve dans le formulaire de l'assemblage fictif. 2. Nouvelle séance à l'étape « Essais d'assemblage » : « Choix d'assemblage »
// coché d'office. 3. Accueil : un dégustateur déguste pas à pas puis classe les essais ; l'animateur saisit le classement d'un second.
// 4. Clôture : classement du jury ; décision (motif exigé) ; l'autre essai est écarté ; mouvements ajoutés à « À réaliser » ; annuler.
// 5. Tour suivant. 6. Toutes les cuves d'un lot ; fiche du contenant : ses dégustations. 7. Nuancier : famille rosé, intensité. 8. Anglais.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const ov = (page) => page.locator('.overlay').last();
const prep = () => {
  let d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); let R = getR(d);
  const vides = (d.contenants || []).filter((c) => !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0) && remplirCapacite(d, c) >= 1500);
  const p10 = Object.values(R.portions).find((p) => (R.lots[p.lotId] || {}).code === 'AS25-02');
  const t = opSave(d, { type: 'transfert', date: todayISO(), portionId: p10.id, destId: vides[0].id, volL: '1000' }); if (!t.ok) return { err: t.msg };
  d = JSON.parse(JSON.stringify(d)); R = getR(d); const lotA = p10.lotId; const lotB = Object.values(R.portions).find((p) => (R.lots[p.lotId] || {}).code === 'AS25-03').lotId;
  const f1 = fictifSave(d, { nom: 'Essai fictif Cuve', saisie: 'pct', parts: [{ lotId: lotA, contenantId: vides[0].id, pct: 50 }, { lotId: lotB, pct: 50 }], volL: '600', destId: vides[1].id }, null, ''); if (!f1.ok) return { err: f1.msg };
  const f2 = fictifSave(d, { nom: 'Essai fictif Lot', saisie: 'pct', parts: [{ lotId: lotA, contenantId: p10.contenantId, pct: 40 }, { lotId: lotB, pct: 60 }] }, null, ''); if (!f2.ok) return { err: f2.msg };
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { f1: f1.id, f2: f2.id, cuve: vides[0].nom, cuveId: vides[0].id, lotA };
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1100 } });
  const P = await page.evaluate(prep); ok('0 : données fictives posées', !P.err, P);
  await page.reload(); await page.waitForTimeout(1500);
  // 1. recette par cuve
  await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator('.subtab', { hasText: 'Projets d’assemblage' }).first().click(); await page.waitForTimeout(400);
  await page.locator(`[data-af-ouvrir="${P.f1}"], tr:has-text("Essai fictif Cuve")`).first().click(); await page.waitForTimeout(500);
  let f = ov(page);
  ok('1 : fiche de l’assemblage fictif — la cuve de la part apparaît dans la recette', (await f.locator('[data-af-ligne-cuve]').count()) === 1 && (await f.locator('[data-af-ligne-cuve]').innerText()).includes(P.cuve));
  await f.locator('[data-af-modifier]').click(); await page.waitForTimeout(400); f = ov(page);
  ok('1 : formulaire — choix de la cuve pour un lot réparti dans deux cuves', (await f.locator('[data-af-cuve="0"]').count()) === 1 && (await f.locator('[data-af-cuve="0"]').inputValue()) === P.cuveId && (await f.locator('[data-af-cuve="0"] option').count()) === 3);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 2. nouvelle séance de choix
  await page.locator('.subtab', { hasText: /^Dégustations/ }).first().click(); await page.waitForTimeout(300);
  await page.locator('[data-dg-nouvelle]').first().click(); await page.waitForTimeout(400); f = ov(page);
  await f.locator('[data-dg-etape="assemblage"]').click(); await page.waitForTimeout(200);
  ok('2 : étape « Essais d’assemblage » — « Choix d’assemblage » coché d’office', (await f.locator('[data-dg-choix-option]').getAttribute('data-dg-choix-option')) === 'oui');
  await f.locator('[data-dg-choisir]').click(); await page.waitForTimeout(300);
  ok('6 : « Toutes les cuves » d’un lot réparti proposé', (await f.locator(`[data-dg-lot-cuves="${P.lotA}"]`).count()) === 1);
  await f.locator(`[data-dg-propose="fictif:${P.f1}"]`).click(); await f.locator(`[data-dg-propose="fictif:${P.f2}"]`).click();
  await f.locator('input[aria-label="Autre dégustateur"]').first().fill('Alice Fictive'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await f.locator('input[aria-label="Autre dégustateur"]').first().fill('Bruno Fictif'); await page.keyboard.press('Enter'); await page.waitForTimeout(100);
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(700);
  let s = ov(page).locator('[data-dg-seance]');
  ok('2 : séance créée avec la section « Choix d’assemblage »', (await s.count()) === 1 && (await s.locator('[data-dg-choix-sec]').count()) === 1 && (await s.locator('[data-dg-choix-chip]').count()) === 1);
  const degId = await s.getAttribute('data-dg-seance');
  const ech = await page.evaluate((id) => { const d = degDe(JSON.parse(localStorage.getItem('oenotrack-db-v2')), id); return { e: d.echantillons.map((x) => x.id), g: d.degustateurs.map((x) => x.id), choix: !!d.choix }; }, degId);
  ok('2 : enregistrée avec le choix d’assemblage, deux essais, deux dégustateurs', ech.choix && ech.e.length === 2 && ech.g.length === 2, ech);
  // 3. accueil : Alice déguste pas à pas puis classe
  await s.locator('[data-dg-accueil-ouvrir]').click(); await page.waitForTimeout(300);
  let a = ov(page).locator('[data-dg-accueil]'); await a.locator(`[data-dg-accueil-nom="${ech.g[0]}"]`).click(); await page.waitForTimeout(300);
  for (let k = 0; k < 2; k += 1) { const g = ov(page).locator('[data-dg-guidee]');
    for (let i = 0; i < 6 && (await g.getAttribute('data-dg-guidee-etape')) !== 'avis'; i += 1) { await g.locator('[data-dg-guidee-suivant]').click(); await page.waitForTimeout(100); }
    await g.locator('[data-dg-guidee-note]').fill(k ? '12' : '16'); await g.locator(`[data-dg-avis="${k ? 'ecarte' : 'retenu'}"]`).click(); await g.locator('[data-dg-guidee-suivant]').click(); await page.waitForTimeout(100); await g.locator('[data-dg-guidee-enregistrer]').click(); await page.waitForTimeout(400); }
  a = ov(page).locator('[data-dg-accueil]');
  ok('3 : après les vins, l’accueil demande le classement des essais', (await a.getAttribute('data-dg-accueil')) === 'classement' && (await a.locator('[data-dg-choix-item]').count()) === 2);
  await a.locator(`[data-dg-choix-monter="${ech.e[1]}"]`).click(); await a.locator('[data-dg-choix-classer-ok]').click(); await page.waitForTimeout(400);
  ok('3 : classement enregistré, merci', (await ov(page).locator('[data-dg-accueil]').getAttribute('data-dg-accueil')) === 'noms' && (await ov(page).locator('[data-dg-accueil-merci]').count()) === 1);
  await ov(page).locator('[data-dg-accueil-quitter]').click(); await page.waitForTimeout(200); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(400);
  // Bruno : fiches posées dans la page, classement saisi par l'animateur
  await page.evaluate(({ id, e, g }) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); degEvalSave(d, id, { echantillonId: e[1], degustateurId: g[1], note: 15, decision: 'retenu' }, ''); degEvalSave(d, id, { echantillonId: e[0], degustateurId: g[1], note: 13, decision: 'a_revoir' }, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, { id: degId, ...ech });
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator(`main [data-dg-ouvrir="${degId}"]`).click(); await page.waitForTimeout(500);
  s = ov(page).locator('[data-dg-seance]');
  await s.locator('[data-dg-choix-qui]').selectOption(ech.g[1]); await page.waitForTimeout(200);
  await s.locator(`[data-dg-choix-monter="${ech.e[1]}"]`).click(); await s.locator('[data-dg-choix-classer-ok]').click(); await page.waitForTimeout(400);
  ok('3 : classement du jury — l’essai préféré des deux en tête', (await s.locator('[data-dg-jury]').getAttribute('data-dg-jury')) === '2' && (await s.locator(`[data-dg-jury-rang="${ech.e[1]}"]`).innerText()) === '1');
  ok('4 : décision seulement après la clôture', (await s.locator('[data-dg-decision-attente]').count()) === 1 && (await s.locator('[data-dg-decider]').count()) === 0);
  await s.locator('[data-dg-cloturer]').click(); await page.waitForTimeout(500); s = ov(page).locator('[data-dg-seance]');
  ok('4 : séance clôturée — formulaire de décision, essai du jury proposé', (await s.locator('[data-dg-decision]').count()) === 1 && (await s.locator('[data-dg-decision-essai]').inputValue()) === ech.e[1]);
  await s.locator('[data-dg-decider]').click(); await page.waitForTimeout(300);
  ok('4 : motif exigé — message sous le champ', (await ov(page).locator('[data-champ="motif"] .champ-erreur, .champ-erreur').count()) >= 1 && (await s.locator('[data-dg-decision-faite]').count()) === 0);
  await s.locator('[data-dg-decision-motif]').fill('Préféré du jury, plus fin'); await s.locator('[data-dg-decider]').click(); await page.waitForTimeout(500);
  ok('4 : décision prise — essai retenu, motif affiché', (await s.locator(`[data-dg-decision-faite="${ech.e[1]}"]`).count()) === 1 && /plus fin/.test(await s.locator('[data-dg-decision-faite]').innerText()));
  let etat = await page.evaluate(({ f1, f2 }) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return { s1: fictifDe(d, f1).statut, dec2: !!fictifDe(d, f2).decision, s2: fictifDe(d, f2).statut }; }, P);
  ok('4 : l’autre assemblage fictif est écarté, le retenu est « décidé »', etat.s1 === 'ecarte' && etat.dec2 && etat.s2 === 'actif', etat);
  ok('4 : sans volume ni cuve d’assemblage, Œnotrack propose de les indiquer', (await s.locator('[data-dg-decision-completer]').count()) === 1 && (await s.locator('[data-dg-decision-planifier]').count()) === 0);
  await page.screenshot({ path: `${SC}/shots/t195-decision.png` });
  // annuler puis redécider l'essai du premier assemblage (planifiable)
  await s.locator('[data-dg-decision-annuler]').click(); await page.waitForTimeout(200); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(500); s = ov(page).locator('[data-dg-seance]');
  etat = await page.evaluate(({ f1, f2 }) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return { s1: fictifDe(d, f1).statut, dec2: !!fictifDe(d, f2).decision }; }, P);
  ok('4 : décision annulée — l’essai écarté revient en cours', etat.s1 === 'actif' && !etat.dec2 && (await s.locator('[data-dg-decision]').count()) === 1, etat);
  await s.locator('[data-dg-decision-essai]').selectOption(ech.e[0]); await s.locator('[data-dg-decision-motif]').fill('Volume disponible'); await s.locator('[data-dg-decider]').click(); await page.waitForTimeout(500);
  await s.locator('[data-dg-decision-planifier]').click(); await page.waitForTimeout(500);
  const nPrev = await page.evaluate((f1) => fictifPrevisions(JSON.parse(localStorage.getItem('oenotrack-db-v2')), f1).length, P.f1);
  ok('4 : mouvements de l’essai retenu ajoutés à « À réaliser »', nPrev >= 2 && (await s.locator('[data-dg-decision-prevues]').count()) === 1, nPrev);
  // 5. tour suivant
  await s.locator('[data-dg-tour-suivant]').click(); await page.waitForTimeout(400); const ts = ov(page).locator('[data-dg-tour-suivant-sheet]');
  ok('5 : tour 2 — essais proposés (au moins deux)', (await ts.locator('[data-dg-tour-ech][aria-pressed="true"]').count()) === 2);
  await ov(page).locator('[data-dg-tour-creer]').click(); await page.waitForTimeout(700);
  const s2 = ov(page).locator('[data-dg-seance]');
  ok('5 : tour 2 ouvert — titre, tours liés, choix d’assemblage gardé', /tour 2/.test(await ov(page).locator('.sheet-title, h2').first().innerText()) && (await s2.locator('[data-dg-tours="2"]').count()) === 1 && (await s2.locator('[data-dg-choix-sec]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 6. toutes les cuves d'un lot, fiche du contenant
  await page.locator('[data-dg-nouvelle]').first().click(); await page.waitForTimeout(400); f = ov(page);
  await f.locator('[data-dg-etape="vin_clair"]').click(); await f.locator('[data-dg-choisir]').click(); await page.waitForTimeout(300);
  ok('2 : hors des essais d’assemblage, « Choix d’assemblage » décoché', (await f.locator('[data-dg-choix-option]').getAttribute('data-dg-choix-option')) === 'non');
  await f.locator(`[data-dg-lot-cuves="${P.lotA}"]`).click(); await page.waitForTimeout(200);
  ok('6 : les deux cuves du lot ajoutées en un geste', (await f.locator('[data-dg-ech-ligne]').count()) === 2);
  await f.locator('input[aria-label="Autre dégustateur"]').first().fill('Claire Fictive'); await page.keyboard.press('Enter');
  await f.locator('[data-dg-creer]').click(); await page.waitForTimeout(700);
  const d3 = await ov(page).locator('[data-dg-seance]').getAttribute('data-dg-seance');
  await page.evaluate((id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const x = degDe(d, id); x.echantillons.forEach((e, i) => degEvalSave(d, id, { echantillonId: e.id, degustateurId: x.degustateurs[0].id, note: 14 + i }, '')); degCloturer(d, id, '', ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, d3);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  await page.locator('.pitem', { hasText: P.cuve }).first().click(); await page.waitForTimeout(600);
  const cd = ov(page).locator('[data-cont-degustations]');
  ok('6 : fiche du contenant — ses dégustations', (await cd.count()) === 1 && (await cd.getAttribute('data-cont-degustations')) === '1' && /14/.test(await cd.innerText()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 7. nuancier : famille rosé, intensité de la teinte
  const id7 = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = degSave(d, { date: todayISO(), etape: 'vin_clair', genre: 'fiche', fiche: 'complete', titre: 'Nuancier fictif', echantillons: [{ libelle: 'Vin fictif', couleur: 'blanc' }], degustateurs: [{ nom: 'Denis Fictif' }] }, null, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r.id; });
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator(`main [data-dg-ouvrir="${id7}"]`).click(); await page.waitForTimeout(500);
  await ov(page).locator('[data-dg-saisir]').click(); await page.waitForTimeout(400);
  const fi = ov(page);
  await fi.locator('[data-dg-famille-vin-choix="rose"]').click(); await page.waitForTimeout(150);
  const nu = fi.locator('[data-dg-nuancier="teinte"]');
  ok('7 : famille « Rosé » choisie dans la fiche — teintes du rosé', (await fi.locator('[data-dg-famille-vin]').getAttribute('data-dg-famille-vin')) === 'rose' && /Saumon/.test(await nu.innerText()) && !/Citron/.test(await nu.innerText()));
  const coulI = async () => fi.locator('[data-dg-nuancier="intensiteCouleur"] .dg-teinte-pastille').nth(1).evaluate((x) => getComputedStyle(x).backgroundColor);
  const avant = await coulI(); await nu.locator('[data-dg-niveau="5"]').click(); await page.waitForTimeout(150); const apres = await coulI();
  ok('7 : l’intensité reprend la teinte choisie (du pâle au profond)', avant !== apres, [avant, apres]);
  await fi.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(400);
  const v7 = await page.evaluate((id) => { const d = degDe(JSON.parse(localStorage.getItem('oenotrack-db-v2')), id); return d.evaluations[0] || null; }, id7);
  ok('7 : fiche enregistrée avec la famille « rosé » et la teinte', v7 && v7.famille === 'rose' && v7.valeurs.teinte === 5, v7);
  ok('erreurs de page', !errors.length, errors);
  await browser.close();
}
// ---------- 8. anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: () => { localStorage.setItem('oenotrack-langue', 'en'); } });
  const P = await page.evaluate(prep); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator('[data-dg-nouvelle]').first().click(); await page.waitForTimeout(400);
  const f = ov(page); await f.locator('[data-dg-etape="assemblage"]').click(); await page.waitForTimeout(200);
  const t = await f.locator('[data-dg-choix-option]').innerText();
  ok('8 : anglais — option du choix d’assemblage traduite', /blend/i.test(t) && !/Choix d’assemblage/.test(t), t);
  ok('8 : erreurs de page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ tout est bon'); process.exit(ko ? 1 : 0);
