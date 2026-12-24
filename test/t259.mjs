// 0.178.0-alpha.1 : « Ma journée » — « 👁 Vu » d'une ligne et d'une sélection, « Écartés et vus » et « Remettre », quatre rubriques de plus
// (échantillons à envoyer, résultats en attente, stock d'hygiène, certificats NSF), filtre par lieu, impression ; Hygiène › « À faire » ;
// envoi au laboratoire avec son n° de commande, recherche, résultats saisis depuis la fiche d'un échantillon ; pastille du plan imprimé ;
// téléphone en anglais. Données fictives (jeu d'exemple, horloge figée par le harnais).
import fs from 'fs'; import { open, pick } from './ui.mjs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const txt = async (l) => (await l.innerText().catch(() => '')).replace(/\s+/g, ' ');
const large = (page) => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
// contenu fictif : quatre échantillons (deux à envoyer, un envoyé il y a 10 jours, un il y a 2 jours), un produit au stock bas, un produit sans certificat
const preparer = async (page) => {
  const r = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const J = todayISO(); const j = (n) => addDays(J, n); const P = Object.values(replay(d).portions).filter((p) => p.vol > 200); const L = [];
    const c = echantillonsCreer(d, P.slice(0, 4).map((p) => ({ contenantId: p.contenantId })), { date: j(-12), labo: 'Laboratoire fictif' }, ''); L.push(c);
    L.push(echantillonsEnvoyer(d, [c.ids[2]], { commande: 'CDE-2026-0417', labo: 'Laboratoire fictif' }, '', `${j(-10)}T09:00:00.000Z`)); L.push(echantillonsEnvoyer(d, [c.ids[3]], { commande: 'CDE-2026-0999' }, '', `${j(-2)}T09:00:00.000Z`));
    L.push(hygProduitSave(d, { nom: 'Détergent fictif 259', type: 'alcalin', unite: 'L', suiviStock: true, seuil: '10' })); const pid = d.produitsHygiene.find((p) => p.nom === 'Détergent fictif 259').id;
    L.push(hygMouvementSave(d, { produitId: pid, type: 'entree', date: j(-20), qty: '6' }, null, '')); L.push(maintProduitSave(d, { nom: 'Graisse fictive 259', classeAlim: 'h1', contactAlimentaire: 'oui' }));
    const ko = L.find((x) => !x.ok); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: !ko, msg: ko && ko.msg, ids: c.ids, codes: c.ids.map((id) => d.echantillons.find((e) => e.id === id).code), pid };
  });
  await page.reload(); await page.waitForTimeout(1500); return r;
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 1100 } });
  const D = await preparer(page); ok('0 : données fictives', D.ok, D);
  const ouvrir = async () => { await page.locator('[data-ma-journee-ouvrir]').first().click(); await page.waitForTimeout(800); return ov(page); };
  let f = await ouvrir(); const n0 = Number(await f.locator('[data-ma-journee]').getAttribute('data-ma-journee'));
  // ---------- A. rubriques nouvelles
  const S = await f.locator('[data-journee-section]').evaluateAll((L) => L.map((x) => x.getAttribute('data-journee-section')));
  ok('A1 : rubriques « Échantillons à envoyer », « Résultats en attente », « Stock d’hygiène », « Certificats NSF »', ['echantillons', 'resultats', 'stock', 'nsf'].every((k) => S.includes(k)), S);
  ok('A1 : deux échantillons à envoyer ; un seul résultat attendu depuis plus de 7 jours, avec son n° de commande', (await f.locator('[data-journee-section="echantillons"] [data-journee-ligne]').count()) === 2 && (await f.locator('[data-journee-section="resultats"] [data-journee-ligne]').count()) === 1 && /commande n° CDE-2026-0417/.test(await txt(f.locator('[data-journee-section="resultats"]'))), await txt(f.locator('[data-journee-section="resultats"]')));
  ok('A1 : stock bas et produit sans certificat, chacun avec son action', /Stock bas · en stock : 6 L/.test(await txt(f.locator(`[data-journee-ligne="hs:${D.pid}"]`))) && /Réception/.test(await txt(f.locator(`[data-journee-action="hs:${D.pid}"]`))) && /Graisse fictive 259/.test(await txt(f.locator('[data-journee-section="nsf"]'))), await txt(f.locator(`[data-journee-ligne="hs:${D.pid}"]`)));
  await page.screenshot({ path: `${SC}/shots/t259-journee.png` });
  // ---------- B. « Vu »
  const sansVu = await f.locator('[data-journee-ligne][data-journee-ton="bad"][data-journee-sorte="tache"]').first(); const nBad = await sansVu.count();
  const kO = await f.locator('[data-journee-sorte="ouillage"]').first().getAttribute('data-journee-ligne');
  await f.locator(`[data-journee-vu="${kO}"]`).click(); await page.waitForTimeout(700); let d = await db(page); const m = (d.journeeEcartes || []).find((x) => x.id === kO);
  ok('B1 : « 👁 Vu » sur un ouillage — la ligne disparaît sans raison à donner, marque avec la date de retour, message', !!m && m.vu === true && !m.motif && /^\d{4}-\d\d-\d\d$/.test(m.jusqua || '') && (await f.locator(`[data-journee-ligne="${kO}"]`).count()) === 0 && Number(await f.locator('[data-ma-journee]').getAttribute('data-ma-journee')) === n0 - 1 && /de retour à la prochaine échéance/.test((await page.locator('.toast').allInnerTexts()).join(' ')), m);
  const kR = await f.locator('[data-journee-sorte="releve"]').first().getAttribute('data-journee-ligne'); const kT = await f.locator('[data-journee-sorte="tache"] [data-journee-vu]').first().getAttribute('data-journee-vu');
  for (const k of [kR, kT]) await f.locator(`[data-journee-choisir="${k}"]`).check(); await page.waitForTimeout(300);
  ok('B2 : deux lignes cochées — « 👁 Vu (2) » à côté d’« Écarter la sélection »', /Vu \(2\)/.test(await txt(f.locator('[data-journee-vu-sel]'))) && (await f.locator('[data-journee-ecarter]').count()) === 1);
  await f.locator('[data-journee-vu-sel]').click(); await page.waitForTimeout(700); d = await db(page);
  ok('B2 : les deux ont disparu, plus de barre', (await f.locator(`[data-journee-ligne="${kR}"]`).count()) === 0 && (await f.locator(`[data-journee-ligne="${kT}"]`).count()) === 0 && (await f.locator('[data-journee-selbar]').count()) === 0 && (d.journeeEcartes || []).filter((x) => x.vu).length === 3);
  if (nBad) ok('B3 : une non-conformité n’a pas de bouton « Vu »', (await sansVu.locator('[data-journee-vu]').count()) === 0 || /en retard/.test(await txt(sansVu)));
  // ---------- C. « Écartés et vus »
  await f.locator('[data-journee-ecarts-ouvrir]').click(); await page.waitForTimeout(500); let g = ov(page);
  ok('C1 : « Écartés et vus » — trois lignes, sorte, date de retour', (await g.locator('[data-journee-ecarte][data-journee-ecarte-genre="vu"]').count()) === 3 && /👁 vu Ouillage/.test(await txt(g.locator(`[data-journee-ecarte="${kO}"]`))) && /de retour le/.test(await txt(g.locator(`[data-journee-ecarte="${kO}"]`))), await txt(g));
  await g.locator('[data-journee-ecarts-filtre="ecarte"]').click(); await page.waitForTimeout(200); const nE = await g.locator('[data-journee-ecarte-genre="vu"]').count(); await g.locator('[data-journee-ecarts-filtre="vu"]').click(); await page.waitForTimeout(200);
  await g.locator(`[data-journee-remettre="${kO}"]`).click(); await page.waitForTimeout(600); d = await db(page);
  ok('C2 : filtre « Écartés » ; « ↺ Remettre » — l’ouillage est de nouveau à faire', nE === 0 && !(d.journeeEcartes || []).some((x) => x.id === kO) && (await g.locator('[data-journee-ecarte]').count()) === 2);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); f = ov(page); ok('C2 : … et de retour dans « Ma journée »', (await f.locator(`[data-journee-ligne="${kO}"]`).count()) === 1);
  // ---------- D. lieu et impression
  const lieu = f.locator('[data-journee-lieu]'); ok('D1 : choix « Tous les lieux »', (await lieu.count()) === 1);
  const nAv = Number(await f.locator('[data-ma-journee]').getAttribute('data-ma-journee')); const site = await page.evaluate(() => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return x.sites[0].nom; });
  await pick(page, lieu.locator('input').first(), site, site); await page.waitForTimeout(500); const nLieu = Number(await f.locator('[data-ma-journee]').getAttribute('data-ma-journee'));
  ok('D1 : un site choisi — moins de lignes', nLieu > 0 && nLieu < nAv && /^site:/.test(await lieu.getAttribute('data-journee-lieu')), [nAv, nLieu]);
  await f.locator('[data-journee-imprimer]').click(); await page.waitForTimeout(700); g = ov(page);
  ok('D2 : « Imprimer la journée » — une case par ligne, par rubrique, lieu rappelé, sorties PDF et impression', (await g.locator('[data-journee-impression-ligne]').count()) === nLieu && new RegExp(`Lieu : ${site}`).test(await txt(g)) && /Fait par, heure/i.test(await txt(g)) && (await g.locator('button', { hasText: 'Imprimer' }).count()) >= 1, await txt(g));
  await page.screenshot({ path: `${SC}/shots/t259-impression.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400); f = ov(page);
  // ---------- E. envoi au laboratoire depuis « Ma journée »
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); f = await ouvrir();
  await f.locator('[data-journee-lieu] button').first().click(); await page.waitForTimeout(500); // 0.196.0-alpha.1 : le lieu choisi est retenu sur l'appareil, « × » le retire
  await f.locator('[data-journee-envoi]').click(); await page.waitForTimeout(500); g = ov(page);
  await g.locator('[data-ech-envoi-commande] input').or(g.locator('input[data-ech-envoi-commande]')).first().fill('LAB-259-01'); await g.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800); d = await db(page);
  ok('E1 : « 📤 Envoyer ensemble (2) » — n° de commande noté sur les deux, rubrique vide', D.ids.slice(0, 2).every((id) => { const e = d.echantillons.find((x) => x.id === id); return e.statut === 'envoye' && e.commande === 'LAB-259-01'; }) && (await ov(page).locator('[data-journee-section="echantillons"]').count()) === 0);
  // résultat attendu : saisi depuis la ligne
  f = ov(page); await f.locator(`[data-journee-action="er:${D.ids[2]}"]`).click(); await page.waitForTimeout(700); g = ov(page);
  ok('E2 : « ＋ Saisir les résultats » — échantillon et cuve repris, fixes', (await g.locator(`[data-analyse-cible="${D.codes[2]}"]`).count()) === 1 && new RegExp(`Résultats de l’échantillon ${D.codes[2]}`).test(await txt(g)), await txt(g));
  await g.locator('[data-champ="valeurs"] input').first().fill('3,2'); await g.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800); d = await db(page); const e2 = d.echantillons.find((x) => x.id === D.ids[2]);
  ok('E2 : analyse rattachée à l’échantillon, qui passe « reçu » ; plus de ligne', e2.statut === 'recu' && d.analyses.some((a) => a.echantillonId === e2.id) && (await ov(page).locator(`[data-journee-ligne="er:${D.ids[2]}"]`).count()) === 0, e2);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // ---------- F. Analyses › Échantillons : recherche par le n° de commande, fiche
  await page.click('#tab-analyses'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: 'Échantillons' }).first().click(); await page.waitForTimeout(500);
  await page.locator('[data-ech-filtre]').last().click(); await page.waitForTimeout(300);
  await page.locator('[data-ech-recherche] input').or(page.locator('input[data-ech-recherche]')).first().fill('lab-259'); await page.waitForTimeout(400);
  const L1 = await page.locator('[data-ech-ligne-code]').evaluateAll((L) => L.map((x) => x.textContent.trim())); ok('F1 : cherché par le n° de commande — les deux échantillons de l’envoi', L1.length === 2 && D.codes.slice(0, 2).every((c) => L1.some((x) => x.includes(c))), L1);
  await page.locator('[aria-label="Fiche de l’échantillon ' + D.codes[0] + '"]').click(); await page.waitForTimeout(500); g = ov(page);
  ok('F2 : fiche — n° de commande, « ＋ Saisir les résultats », « Modifier l’envoi »', /LAB-259-01/.test(await txt(g.locator('[data-ech-fiche-commande]'))) && (await g.locator('[data-ech-fiche-saisir]').count()) === 1 && (await g.locator('[data-ech-fiche-envoi]').count()) === 1, await txt(g));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // ---------- G. Hygiène › « À faire »
  await page.click('#tab-hygiene'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: 'À faire' }).first().click(); await page.waitForTimeout(700);
  const M = page.locator('main'); const nT = await M.locator('[data-tache-choisir]').count(); const v1 = M.locator('[data-journee-vu]').first(); const kV = await v1.getAttribute('data-journee-vu'); await v1.click(); await page.waitForTimeout(700);
  ok('G1 : « À faire » — « 👁 Vu » cache la tâche ; « Écartés et vus » proposé ; filtre par lieu', (await M.locator(`[data-journee-vu="${kV}"]`).count()) === 0 && (await M.locator('[data-tache-choisir]').count()) === nT - 1 && (await M.locator('[data-taches-ecarts-ouvrir]').count()) === 1 && (await M.locator('[data-journee-lieu]').count()) === 1, [nT, await M.locator('[data-tache-choisir]').count()]);
  // une tâche « à faire » se clôture aussi (raison exigée)
  const bt = M.locator('[data-tache-cloturer]').last(); await bt.click(); await page.waitForTimeout(500); g = ov(page); const av = ((await db(page)).hygieneAcquits || []).length;
  await g.locator('textarea, input[type=text], input:not([type])').last().fill('Fait par le prestataire fictif'); await g.locator('.btn-primary').last().click(); await page.waitForTimeout(700); d = await db(page);
  ok('G2 : clôturée avec sa raison', (d.hygieneAcquits || []).length === av + 1 && d.hygieneAcquits.some((x) => x.motif === 'Fait par le prestataire fictif'));
  // ---------- H. plan imprimé : pastille
  await page.click('#tab-cuverie'); await page.waitForTimeout(700); await page.locator('button', { hasText: 'Imprimer le plan' }).first().click(); await page.waitForTimeout(900); g = ov(page);
  ok('H1 : plan imprimé — aucune pastille d’office', (await g.locator('[data-pp-suivi]').count()) === 0 && (await g.locator('[data-pp-suivi-legende]').count()) === 0);
  await g.locator('select[data-pp-suivi-choix]').selectOption('remplissage'); await page.waitForTimeout(700);
  ok('H2 : « Remplissage » — une pastille par contenant dessiné et sa légende', (await g.locator('.planpage [data-pp-suivi]').count()) > 3 && /Suivi\s?: Remplissage/.test(await txt(g.locator('[data-pp-suivi-legende="remplissage"]').first())), [await g.locator('[data-pp-suivi]').count(), await txt(g.locator('[data-pp-suivi-legende]').first())]);
  await page.screenshot({ path: `${SC}/shots/t259-plan.png` });
  ok('aucune erreur dans la console (bureau)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
// ---------- I. téléphone, anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: "localStorage.setItem('oenotrack-langue', 'en');" });
  const D = await preparer(page); await page.locator('[data-barre-basse-item="afaire"]').click(); await page.waitForTimeout(900); const f = ov(page); const T = await txt(f);
  ok('I1 : téléphone, anglais — rubriques, actions et bouton traduits', /Samples to send/.test(T) && /Results awaited/.test(T) && /Hygiene stock/.test(T) && /NSF certificates/.test(T) && /👁 Seen/.test(T) && !/Échantillon|Résultats|Stock bas|en stock|il y a/.test(T), T.match(/.{30}(Échantillon|Résultats|Stock bas|en stock|il y a).{30}/) || T.slice(0, 500));
  const deb = () => page.evaluate(() => { const o = [...document.querySelectorAll('.overlay')].pop(); return [...o.querySelectorAll('.sheet *')].filter((x) => { const r = x.getBoundingClientRect(); return r.width > 0 && r.right > window.innerWidth + 1 && !x.closest('.fiche-scroll'); }).slice(0, 4).map((x) => x.outerHTML.slice(0, 120)); });
  ok('I2 : rien ne dépasse de la fenêtre', !(await deb()).length && (await large(page)), await deb()); await page.screenshot({ path: `${SC}/shots/t259-tel.png` });
  await f.locator('[data-journee-vu]').first().click(); await page.waitForTimeout(600); await f.locator('[data-journee-ecarts-ouvrir]').click(); await page.waitForTimeout(500); let g = ov(page); const U = await txt(g);
  ok('I3 : « Set aside and seen » — en anglais, rien ne dépasse', /Set aside and seen/.test(U) && /Put back/.test(U) && !/Rien n’est|de retour|jusqu’à|Tâches/.test(U) && !(await deb()).length, [U, await deb()]); await page.screenshot({ path: `${SC}/shots/t259-tel-ecarts.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await f.locator('[data-journee-imprimer]').click(); await page.waitForTimeout(700); g = ov(page);
  ok('I4 : impression en anglais', /Done by, time/i.test(await txt(g)) && !(await deb()).length, [(await txt(g)).slice(0, 400), await deb()]); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await f.locator('[data-journee-envoi]').click(); await page.waitForTimeout(500); g = ov(page); ok('I5 : envoi au laboratoire en anglais', /Laboratory order number \(optional\)/.test(await txt(g)) && !(await deb()).length, [await txt(g), await deb()]); await page.screenshot({ path: `${SC}/shots/t259-tel-envoi.png` });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('#tab-hygiene'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: 'To do' }).first().click(); await page.waitForTimeout(600);
  ok('I6 : Hygiene › To do — « Seen », aucune page plus large que l’écran', (await page.locator('main [data-journee-vu]').count()) > 0 && (await large(page))); await page.screenshot({ path: `${SC}/shots/t259-tel-hyg.png` });
  ok('aucune erreur dans la console (téléphone)', errors.length === 0 && D.ok, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt259 : tout passe'); process.exit(ko ? 1 : 0);
