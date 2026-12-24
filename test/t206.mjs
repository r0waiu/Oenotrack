// 0.130.0-alpha.1 : titres de mouvement Gamma 2 (MVV, DAE, DSA) — A. Registres › Titres de mouvement : expéditeur (refus sous le champ),
// DAE préparé depuis une sortie de cave du journal (points à corriger, fichier JSON refusé puis téléchargé, dépôt, réouverture),
// sortie de cave saisie depuis un titre, MVV d'enlèvement depuis une entrée de moûts, DSA sans lot, mise en carton. B. document non
// activé : rien d'affiché. C. anglais au téléphone. Données fictives (jeu d'exemple, horloge figée par le harnais).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined && !c ? `→ ${String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').slice(0, 700)}` : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const lab = (f, n) => f.getByLabel(n, { exact: true });
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1100 } });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const toasts = async () => (await page.locator('.toast').allInnerTexts()).join(' | ');
  const titres = async () => { await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Titres de mouvement' }).first().click(); await page.waitForTimeout(400); };
  const I = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const S = d.ops.filter((o) => o.type === 'sortie'); const em = d.ops.find((o) => o.type === 'entree_mout'); return { sorties: S.map((o) => ({ id: o.id, date: o.date, volL: o.volL })), em: em.id, emDate: em.date }; });
  // ---------- A1 : la page, l'expéditeur
  await titres(); const main = page.locator('main');
  ok('A1 : Registres › « Titres de mouvement » — bandeau expérimental, aide, expéditeur à compléter, quatre boutons de création, rappel des sorties sans titre',
    (await main.locator('[data-doc-experimental]').count()) >= 1 && (await main.locator('[data-titres-expediteur="incomplet"]').count()) === 1 && (await main.locator('[data-titre-nouveau]').count()) === 4 && /Aucun titre de mouvement/.test(await txt(main)), await txt(main));
  await main.locator('[data-titres-reglages]').click(); await page.waitForTimeout(300); let f = ov();
  await lab(f, 'Nom de l’expéditeur').fill('Domaine Fictif'); await lab(f, 'Rue de l’expéditeur').fill('rue des Essais'); await lab(f, 'Code postal de l’expéditeur').fill('51200'); await lab(f, 'Commune de l’expéditeur').fill('Épernay');
  await lab(f, 'N° d’accise de l’expéditeur').fill('FR123'); await f.locator('button.btn-primary').click(); await page.waitForTimeout(300);
  ok('A2 : n° d’accise mal écrit — refus sous le champ, rien d’enregistré', /N° d’accise invalide/.test(await txt(f.locator('[data-champ="accise"]'))) && !(await db()).settings.titres, await txt(f));
  await lab(f, 'N° d’accise de l’expéditeur').fill('FR012345E6789'); await lab(f, 'N° de l’entrepôt fiscal').fill('FR012345E6789'); await lab(f, 'Bureau de douane de rattachement').fill('FR005120');
  await f.locator('button.btn-primary').click(); await page.waitForTimeout(400);
  ok('A3 : expéditeur enregistré — résumé affiché, zones viticoles de la Champagne proposées', (await main.locator('[data-titres-expediteur="pret"]').count()) === 1 && /Domaine Fictif/.test(await txt(main.locator('[data-titres-expediteur]'))) && (await db()).settings.titres.accise === 'FR012345E6789' && (await page.evaluate(() => tmReglage(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).zoneMvv)) === '1', await txt(main.locator('[data-titres-expediteur]')));
  await page.screenshot({ path: SC + '/shots/t206-page.png' });
  // ---------- A4 : DAE depuis une sortie de cave du journal
  await page.click('#tab-ops'); await page.waitForTimeout(500); if (await page.locator('[data-nouvelle-op-panneau]').count()) await page.keyboard.press('Escape');
  await page.locator('main [role=tab]', { hasText: 'Journal' }).first().click(); await page.waitForTimeout(400);
  const s1 = I.sorties[I.sorties.length - 1]; await page.locator(`[data-op-menu="${s1.id}"]`).first().click(); await page.waitForTimeout(250);
  ok('A4 : menu « ⋯ » d’une sortie de cave — « Préparer le titre de mouvement »', (await page.locator(`[data-titre-op-menu="${s1.id}"]`).count()) === 1 && /Préparer le titre de mouvement/.test(await txt(page.locator(`[data-titre-op-menu="${s1.id}"]`))));
  await page.locator(`[data-titre-op-menu="${s1.id}"]`).click(); await page.waitForTimeout(500); f = ov();
  await page.screenshot({ path: SC + '/shots/t206-form.png' });
  ok('A5 : titre prérempli depuis la sortie — DAE, lot et désignation (appellation, revendication, crus, cépages), quantité de la sortie, vrac', (await f.locator('[data-titre-form="dae"]').count()) === 1 && (await f.locator('[data-titre-article]').count()) === 1 && /Champagne/.test(await txt(f.locator('[data-titre-article="0"]')))
    && num(await f.locator('[data-titre-quantite="0"]').inputValue()) === num(s1.volL) && (await f.locator('[data-titre-accise="0"]').inputValue()) === 'W200', [await f.locator('[data-titre-quantite="0"]').inputValue(), s1.volL]);
  await f.locator('[data-titre-heure]').fill('08:30'); await lab(f, 'Rue du destinataire').fill('route de la Marne'); await lab(f, 'Code postal du destinataire').fill('51150'); await lab(f, 'Commune du destinataire').fill('Tours-sur-Marne');
  await f.locator('button.btn-primary').last().click(); await page.waitForTimeout(600); let fi = ov();
  const t1 = (await db()).titresMouvement[0];
  ok('A6 : enregistré en brouillon (DAE26-0001) — la fiche s’ouvre avec les points à corriger (accise du destinataire, entrepôt, immatriculation, titre alcoométrique) ; le fichier attend', !!t1 && t1.numero === 'DAE26-0001' && t1.statut === 'brouillon' && t1.opIds.join() === s1.id
    && (await fi.locator('[data-titre]').getAttribute('data-titre-points')) !== '0' && (await fi.locator('[data-titre-point="destinataire.ident"]').count()) === 1 && (await fi.locator('[data-titre-point="livraison.ident"]').count()) === 1 && (await fi.locator('[data-titre-point="articles.0.tav"]').count()) === 1 && (await fi.locator('[data-titre-fichier]').isDisabled()), await txt(fi.locator('[data-titre-controles]')));
  await page.screenshot({ path: SC + '/shots/t206-fiche-points.png' });
  await fi.locator('[data-titre-modifier]').click(); await page.waitForTimeout(400); f = ov();
  await f.locator('[data-titre-dest-ident]').fill('FR098765E4321'); await f.locator('[data-titre-entrepot]').fill('FR098765E4321'); await f.locator('[data-titre-immat="0"]').fill('AB-123-CD'); await f.locator('[data-titre-tav="0"]').fill('11,5');
  await f.locator('button.btn-primary').last().click(); await page.waitForTimeout(600); fi = ov();
  ok('A7 : corrigé — plus aucun point bloquant, le fichier peut être préparé', (await fi.locator('[data-titre]').getAttribute('data-titre-points')) === '0' && !(await fi.locator('[data-titre-fichier]').isDisabled()), await txt(fi.locator('[data-titre-controles]')));
  const [dl] = await Promise.all([page.waitForEvent('download'), fi.locator('[data-titre-fichier]').click()]); const J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); const B = J.SubmittedDraftOfEADESAD || {};
  ok('A8 : fichier JSON du DAE — expéditeur, entrepôt, destinataire, n° de référence, quantité, titre alcoométrique, vrac, vin avec AOP, aucune balise vide', /^DAE26-0001 /.test(J.DraftName) && B.ConsignorTrader.TraderExciseNumber === 'FR012345E6789' && B.PlaceOfDispatchTrader.ReferenceOfTaxWarehouse === 'FR012345E6789' && B.ConsigneeTrader.Traderid === 'FR098765E4321'
    && B.DeliveryPlaceTrader.Traderid === 'FR098765E4321' && B.EadEsad.LocalReferenceNumber === 'DAE26-0001' && B.EadEsad.TimeOfDispatch === '08:30:00' && B.HeaderEadEsad.DestinationTypeCode === 1 && B.BodyEadEsad.length === 1 && B.BodyEadEsad[0].ExciseProductCode === 'W200'
    && B.BodyEadEsad[0].AlcoholicStrengthByVolumeInPercentage === '11.5' && Number(B.BodyEadEsad[0].Quantity) === num(s1.volL) && B.BodyEadEsad[0].Package[0].KindOfPackages === 'VL' && B.BodyEadEsad[0].WineProduct.WineProductCategory === 3 && B.TransportDetails[0].IdentityOfTransportUnits === 'AB-123-CD'
    && B.CompetentAuthorityDispatchOffice.ReferenceNumber === 'FR005120' && !/""|null/.test(JSON.stringify(J)), JSON.stringify(J).slice(0, 900));
  await page.waitForTimeout(300);
  // ---------- A9 : dépôt, réouverture
  await fi.locator('[data-titre-deposer]').click(); await page.waitForTimeout(300); let d = ov(); await d.locator('button.btn-primary').last().click(); await page.waitForTimeout(300);
  ok('A9 : dépôt sans n° rendu par Gamma 2 — refus sous le champ', /Indiquez le n° de référence rendu par Gamma 2/.test(await txt(d.locator('[data-champ="reference"]'))) && (await db()).titresMouvement[0].statut === 'brouillon', await txt(d));
  await d.locator('[data-titre-reference]').fill('26FR0000000000000001'); await d.locator('button.btn-primary').last().click(); await page.waitForTimeout(500); fi = ov();
  const t2 = (await db()).titresMouvement[0];
  ok('A10 : titre déposé — figé avec le n° de la douane, plus de « Modifier », sortie de cave reliée', t2.statut === 'depose' && t2.reference === '26FR0000000000000001' && !!t2.instantane && (await fi.locator('[data-titre-modifier]').count()) === 0 && (await fi.locator('[data-titre-rouvrir]').count()) === 1 && (await fi.locator(`[data-titre-op="${s1.id}"]`).count()) === 1 && /déposé le/.test(await txt(fi)), await txt(fi).then((x) => x.slice(0, 300)));
  await page.screenshot({ path: SC + '/shots/t206-fiche-deposee.png' });
  await fi.locator('[data-titre-rouvrir]').click(); await page.waitForTimeout(300); d = ov(); await lab(d, 'Motif de la réouverture').fill('Erreur sur le transporteur'); await d.locator('button.btn-primary').last().click(); await page.waitForTimeout(400);
  const t3 = (await db()).titresMouvement[0]; ok('A11 : rouvert avec son motif — brouillon, dépôt gardé dans l’historique', t3.statut === 'brouillon' && t3.historique.length === 1 && t3.historique[0].reference === '26FR0000000000000001' && (await ov().locator('[data-titre-historique]').count()) === 1, t3.historique);
  await ov().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(300);
  // la sortie porte maintenant son titre dans le menu
  await page.locator(`[data-op-menu="${s1.id}"]`).first().click(); await page.waitForTimeout(250);
  ok('A12 : le menu de la sortie montre son titre', /Titre de mouvement DAE26-0001/.test(await txt(page.locator(`[data-titre-op-menu="${s1.id}"]`)))); await page.keyboard.press('Escape');
  // ---------- A13 : MVV d'enlèvement depuis une entrée de moûts
  await page.locator(`[data-op-menu="${I.em}"]`).first().click(); await page.waitForTimeout(250);
  ok('A13 : entrée de moûts — « Préparer le titre d’enlèvement (MVV) »', /Préparer le titre d’enlèvement \(MVV\)/.test(await txt(page.locator(`[data-titre-op-menu="${I.em}"]`))));
  await page.locator(`[data-titre-op-menu="${I.em}"]`).click(); await page.waitForTimeout(500); f = ov(); const nA = await f.locator('[data-titre-article]').count();
  const app0 = await f.locator('[data-titre-article="0"] [data-titre-appellation] input').first().inputValue(); const cep0 = await f.locator('[data-titre-article="0"] [data-titre-cepage] input').first().inputValue();
  ok('A14 : MVV prérempli — enlèvement à la propriété, lieu d’enlèvement chez le vendeur, un produit par lot de moût avec le code de l’appellation et du cépage de la douane, le volume et le poids net', (await f.locator('[data-titre-form="mvv"]').count()) === 1 && (await f.locator('[data-titre-enlevement]').count()) === 1 && (await f.locator('[data-titre-action]').inputValue()) === 'enlevement' && nA >= 1
    && app0 === '1B080M' && /^\d{4}$/.test(cep0) && /Vin destiné à l'élaboration de Champagne blanc/i.test(await txt(f.locator('[data-titre-article="0"]'))) && num(await f.locator('[data-titre-volume="0"]').inputValue()) > 0 && num(await f.locator('[data-titre-poids-net="0"]').inputValue()) > 0, [app0, cep0, nA]);
  await page.screenshot({ path: SC + '/shots/t206-mvv.png' });
  await f.locator('[data-titre-heure]').fill('07:00'); await lab(f, 'Rue du lieu d’enlèvement').fill('chemin des Vignes'); await lab(f, 'Code postal du lieu d’enlèvement').fill('51190'); await lab(f, 'Commune du lieu d’enlèvement').fill('Avize');
  for (let i = 0; i < nA; i += 1) { const a = f.locator(`[data-titre-article="${i}"]`); await a.locator(`[data-titre-refracto="${i}"]`).fill('10,5'); await a.locator(`[data-titre-manips="${i}"] label`, { hasText: 'Aucune manipulation' }).click(); }
  await f.locator('button.btn-primary').last().click(); await page.waitForTimeout(600); fi = ov();
  ok('A15 : MVV enregistré (MVV26-0001) — aucun point bloquant', (await db()).titresMouvement.some((t) => t.numero === 'MVV26-0001' && t.action === 'enlevement') && (await fi.locator('[data-titre]').getAttribute('data-titre-points')) === '0', await txt(fi.locator('[data-titre-controles]')));
  const [dl2] = await Promise.all([page.waitForEvent('download'), fi.locator('[data-titre-fichier]').click()]); const M = JSON.parse(fs.readFileSync(await dl2.path(), 'utf8')).MVVDSA;
  ok('A16 : fichier du MVV — enlèvement à la propriété, expéditeur et destinataire = l’exploitation, lieu d’expédition chez le vendeur, moût AOP avec cépage, richesse, poids net (kg), volume (hL), manipulation', M.Entete.TypeAction === 'CREATION_ENLEVEMENT_PROPRIETE' && M.ReferenceMouvement.TypeDocument === 'MVV' && M.Circulation.TypeCirculation === 'FRANCE'
    && M.Expediteur.IDExp === 'FR012345E6789' && M.Destinataire.IDDest === 'FR012345E6789' && M.LieuExpedition.VilleLiExp === 'Avize' && !M.LieuExpedition.NRefEntrFis && M.Article.length === nA && M.Article[0].TypeProduit === 'M003' && M.Article[0].ProduitRecipient === 0 && M.Article[0].AppellationOrigine === '1'
    && M.Article[0].AppellationAbregee === '1B080M' && M.Article[0].UniteIndiceRefractometrique === 'TAV total en %vol' && M.Article[0].IndiceRefractometrique === '10.5' && Number(M.Article[0].VolumeTotal) > 0 && Number(M.Article[0].PoidsNet) > 0 && M.Article[0].ManipulationMouts[0].CodeManipulationMouts === '0' && M.Article[0].nRefArt === '1', JSON.stringify(M).slice(0, 900));
  await ov().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(300);
  // ---------- A17 : le titre d'abord (DSA), puis la sortie de cave
  await titres(); await main.locator('[data-titre-nouveau="dsa"]').click(); await page.waitForTimeout(400); f = ov();
  const inp = f.locator('[data-titre-lot-ajouter] input').first(); await inp.click(); await inp.fill(''); await page.waitForTimeout(200); await page.locator('[role=option]').first().click(); await page.waitForTimeout(300);
  const lotCode = await txt(f.locator('[data-titre-article="0"] .chip').first());
  await f.locator('[data-titre-heure]').fill('09:00'); await lab(f, 'Nom du destinataire').fill('Client Fictif'); await f.locator('[data-titre-quantite="0"]').fill('100'); await lab(f, 'Poids net, produit n° 1').fill('99,4'); await lab(f, 'Poids brut, produit n° 1').fill('99,4'); await f.locator('[data-titre-tav="0"]').fill('11');
  await f.locator('button.btn-primary').last().click(); await page.waitForTimeout(600); fi = ov(); const t4 = (await db()).titresMouvement.find((t) => t.type === 'dsa');
  ok('A17 : DSA préparé avant le départ depuis un lot de la cave — la fiche propose d’enregistrer la sortie de cave', !!t4 && t4.numero === 'DSA26-0001' && t4.articles[0].lotId && (await fi.locator(`[data-titre-sortie="${t4.articles[0].lotId}"]`).count()) === 1 && (await fi.locator('[data-titre-sorties]').getAttribute('data-titre-sorties')) === '0', [lotCode, await txt(fi.locator('[data-titre-sorties]'))]);
  const nOps = (await db()).ops.length; await fi.locator(`[data-titre-sortie="${t4.articles[0].lotId}"]`).click(); await page.waitForTimeout(600); const so = ov();
  ok('A18 : formulaire de sortie prérempli — volume, destinataire, n° du titre', /Client Fictif/.test(await so.locator('input').evaluateAll((L) => L.map((x) => x.value).join('|'))) && /DSA26-0001/.test(await so.locator('input').evaluateAll((L) => L.map((x) => x.value).join('|'))), await so.locator('input').evaluateAll((L) => L.map((x) => x.value).join('|')));
  await so.locator('button.btn-primary', { hasText: 'Valider' }).first().click(); await page.waitForTimeout(700);
  const D2 = await db(); const opN = D2.ops.find((o) => o.titreId === t4.id);
  ok('A19 : sortie enregistrée et reliée au titre (100 L) ; le titre ne la propose plus', D2.ops.length === nOps + 1 && !!opN && opN.type === 'sortie' && num(opN.volL) === 100 && (await ov().locator(`[data-titre-op="${opN.id}"]`).count()) === 1 && (await ov().locator('[data-titre-sortie]').count()) === 0, [D2.ops.length, nOps, await toasts()]);
  await ov().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(300);
  ok('A20 : liste — trois titres, filtre par type, brouillons comptés sur le sous-onglet', (await main.locator('[data-titre-ligne]').count()) === 3 && (await main.locator('[data-titres-filtre="mvv"]').click(), await page.waitForTimeout(200), await main.locator('[data-titre-ligne]').count()) === 1, await txt(main).then((x) => x.slice(-500)));
  ok('aucune erreur de page (A)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
function num(v) { return parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); }
// ---------- B : document expérimental non activé
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, experimental: false });
  await page.click('#tab-registres'); await page.waitForTimeout(400);
  const sans = (await page.locator('main [role=tab]', { hasText: 'Titres de mouvement' }).count()) === 0;
  await page.click('#tab-ops'); await page.waitForTimeout(500); if (await page.locator('[data-nouvelle-op-panneau]').count()) await page.keyboard.press('Escape'); await page.locator('main [role=tab]', { hasText: 'Journal' }).first().click(); await page.waitForTimeout(400);
  const so = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.filter((o) => o.type === 'sortie').pop().id); await page.locator(`[data-op-menu="${so}"]`).first().click(); await page.waitForTimeout(250);
  ok('B1 : document non activé — ni sous-onglet, ni entrée de menu', sans && (await page.locator('[data-titre-op-menu]').count()) === 0);
  await page.keyboard.press('Escape'); await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="experimental"]').click(); await page.waitForTimeout(400);
  ok('B2 : Paramètres › Documents expérimentaux — les titres de mouvement Gamma 2 y figurent', /Titres de mouvement Gamma 2/.test(await txt(page.locator('main'))), (await txt(page.locator('main'))).slice(0, 400));
  ok('aucune erreur de page (B)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
// ---------- C : anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: () => { localStorage.setItem('oenotrack-langue', 'en'); } });
  await page.click('#tab-registres'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: /Movement documents/i }).first().click(); await page.waitForTimeout(500);
  const t = await txt(page.locator('main')); const large = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('C1 : anglais — page traduite, aucun mot français, page pas plus large que l’écran', /Movement documents/.test(t) && /Consignor/.test(t) && !/Expéditeur|Titres de mouvement|déposez|Préparez|Aucun titre/.test(t) && large <= 1, [large, t.slice(0, 600)]);
  await page.locator('[data-titre-nouveau="mvv"]').click(); await page.waitForTimeout(500); const ft = await txt(page.locator('.overlay').last());
  ok('C2 : formulaire d’un MVV en anglais', /New movement document/.test(ft) && /Departure of the goods on/.test(ft) && /Consignee/.test(ft) && !/Départ des marchandises|Destinataire|Produits|Enregistrer/.test(ft), ft.slice(0, 700));
  await page.screenshot({ path: SC + '/shots/t206-en.png' });
  ok('aucune erreur de page (C)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
process.exit(ko ? 1 : 0);
