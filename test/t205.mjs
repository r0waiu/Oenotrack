// 0.129.0-alpha.1 : rapport de traçabilité modulaire — A. fenêtre (quatre points de départ, modèles prêts, blocs à cocher et à ordonner),
// refus sans lot, aperçu, modèle modifié puis enregistré pour l'équipe, tableur Excel (une feuille par bloc), PDF, lot fini, période,
// intrant (rappel de lot), modèle retenu sur l'appareil, pièce d'un audit, modèle supprimé, rapport de contenants. B. anglais au téléphone.
// Données fictives (jeu d'exemple, horloge figée par le harnais).
import { open } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined && !c ? `→ ${String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').slice(0, 600)}` : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; } return false; };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1100 }, routes });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const toasts = async () => (await page.locator('.toast').allInnerTexts()).join(' | ');
  const rapports = async () => { await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Rapports imprimables' }).first().click(); await page.waitForTimeout(400); };
  const composer = async () => { await rapports(); await page.locator('[data-rapport-trace-ouvrir]').click(); await page.waitForTimeout(500); return ov(); };
  const I = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d); const L = Object.values(R.lots); const as = L.find((l) => l.type === 'assemblage'); const M = (id) => RT_MODELES.find((m) => m.id === id);
    const r = rtConstruire(d, R, { type: 'lots', ids: [as.id] }, M('essentiel')); const ar = d.arrivages.find((a) => R.apps.filter((x) => x.arrivageId === a.id).length > 3);
    return { as: { id: as.id, code: as.code }, nEss: r.blocs.find((b) => b.id === 'essentiel').tables[0].rows.length, nAmont: r.perimetre.amont, fini: d.lotsFinis[0], ar: { id: ar.id, numLot: ar.numLot, produitId: ar.produitId, nom: d.produits.find((p) => p.id === ar.produitId).nom }, camp: d.campagnes[0] }; });
  // ---------- A1 : la fenêtre
  let f = await composer();
  const blocsCoches = async () => f.locator('[data-rt-bloc][data-rt-bloc-coche="oui"]').evaluateAll((L) => L.map((x) => x.getAttribute('data-rt-bloc')));
  ok('A1 : « Composer un rapport… » — cinq points de départ, cinq modèles prêts, quatorze blocs (0.183.0-alpha.1) ; « L’essentiel » choisi (cinq blocs cochés, dans l’ordre)',
    (await f.locator('[data-rt-depart]').count()) === 5 && (await f.locator('[data-rt-modele]').count()) === 5 && (await f.locator('[data-rt-bloc]').count()) === 14 && (await f.locator('[data-rt-modele="essentiel"]').getAttribute('aria-pressed')) === 'true'
    && (await blocsCoches()).join() === 'identite,essentiel,cumul,raisins,lots' && (await f.locator('[data-rt-depart="lots"]').getAttribute('aria-checked')) === 'true' && /Hygiène et sécurité des aliments/.test(await txt(f)) && /Audit bio \/ Demeter/.test(await txt(f)), await blocsCoches());
  await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(300);
  ok('A2 : aperçu sans lot coché — refus dit dans la fenêtre, rien d’affiché', (await f.locator('[data-rt-erreur="ids"]').count()) === 1 && /Choisissez au moins un lot\./.test(await txt(f.locator('[data-rt-erreur]'))) && (await f.locator('[data-rt-rapport]').count()) === 0);
  // ---------- A3 : l'essentiel d'un lot d'assemblage
  await f.locator('[data-rt-filtre]').fill(I.as.code); await f.locator(`[data-rt-element="${I.as.id}"]`).check(); await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(700);
  let rp = f.locator('[data-rt-rapport]'); const rendus = async () => rp.locator('[data-rt-bloc-rendu]').evaluateAll((L) => L.map((x) => x.getAttribute('data-rt-bloc-rendu')));
  const ess = rp.locator('[data-rt-bloc-rendu="essentiel"] table'); const tete = (await ess.locator('th').allInnerTexts()).map((x) => x.trim().toLowerCase());
  ok('A3 : aperçu — titre du lot, résumé (lots d’origine comptés), cinq blocs dans l’ordre ; « L’essentiel » : une ligne par ajout avec le n° de lot du fournisseur, la DDM, la quantité et la dose',
    /Traçabilité du lot/.test(await txt(rp.locator('h1'))) && (await txt(rp.locator('h1'))).includes(I.as.code) && (await txt(rp.locator('[data-rt-resume]'))).includes(`Lots d’origine : ${I.nAmont}`) && (await rendus()).join() === 'identite,essentiel,cumul,raisins,lots'
    && (await ess.locator('tbody tr').count()) === I.nEss && I.nEss > 5 && ['date', 'produit', 'n° de lot fournisseur', 'ddm', 'quantité', 'dose', 'opérateur(s)'].every((h) => tete.includes(h)) && /SK-2501/.test(await txt(ess)) && /g\/hL/.test(await txt(ess)), [await txt(rp.locator('h1')), tete, await ess.locator('tbody tr').count(), I.nEss]);
  await page.screenshot({ path: SC + '/shots/t205-essentiel.png' });
  // ---------- A4 : modèle « Complet », blocs décochés et ordonnés
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(300);
  await f.locator('[data-rt-modele="complet"]').click(); await page.waitForTimeout(200); const n12 = (await blocsCoches()).length;
  await f.locator('[data-rt-bloc-case="documents"]').uncheck(); await f.locator('[data-rt-bloc-monter="operations"]').click(); await f.locator('[data-rt-bloc-monter="operations"]').click(); await f.locator('[data-rt-aval]').check(); await page.waitForTimeout(200);
  const ordre = await blocsCoches();
  ok('A4 : « Complet » coche les quatorze blocs ; un bloc décoché passe en fin de liste, « ↑ » remonte un bloc ; pastille « modèle modifié »',
    n12 === 14 && ordre.length === 13 && ordre.indexOf('operations') === 4 && !ordre.includes('documents') && (await f.locator('[data-rt-modifie]').count()) === 1 && (await f.locator('[data-rt-bloc]').last().getAttribute('data-rt-bloc')) === 'documents', ordre);
  await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(900); rp = f.locator('[data-rt-rapport]');
  ok('… aperçu : les blocs dans l’ordre choisi, « Blocs choisis » à la place du nom du modèle, opérations détaillées', (await rendus()).join() === ordre.join() && /Blocs choisis/.test(await txt(rp.locator('[data-rt-resume]'))) && (await rp.locator('[data-rt-bloc-rendu="operations"] tbody tr').count()) > 10 && /Pressurage/.test(await txt(rp.locator('[data-rt-bloc-rendu="operations"]'))), await rendus());
  // ---------- A5 : enregistrer comme modèle
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(300); await f.locator('[data-rt-modele-enregistrer]').click(); await page.waitForTimeout(400);
  let g = ov(); await g.locator('[data-rt-modele-ok]').click(); await page.waitForTimeout(300);
  const refus = (await g.locator('[data-champ="nom"] .champ-erreur').count()) + (await g.locator('[data-sheet-erreur]').count());
  await g.locator('[data-rt-modele-nom]').fill('Contrôle interne fictif'); await g.locator('[data-rt-modele-ok]').click(); await page.waitForTimeout(600);
  let d = await db(); const mod = (d.rapportsTrace || [])[0] || {}; f = ov();
  ok('A5 : « Enregistrer comme modèle… » — nom exigé, puis modèle enregistré pour l’équipe (blocs dans l’ordre, lots dérivés), proposé avec « de l’exploitation » et choisi',
    refus >= 1 && d.rapportsTrace.length === 1 && mod.nom === 'Contrôle interne fictif' && mod.blocs.join() === ordre.join() && mod.aval === true && (await f.locator(`[data-rt-modele="${mod.id}"]`).getAttribute('aria-pressed')) === 'true' && /de l’exploitation/.test(await txt(f.locator(`[data-rt-modele-carte="${mod.id}"]`))) && (await f.locator('[data-rt-modifie]').count()) === 0, [refus, mod, await toasts()]);
  // ---------- A6 : tableur et PDF
  await f.locator('[data-rt-modele="essentiel"]').click(); await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(700);
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), f.locator('[data-rt-excel]').click()]); const p = SC + '/t205-rapport.xlsx'; await dl.saveAs(p); const wb = XLSX.readFile(p);
    const E = XLSX.utils.sheet_to_json(wb.Sheets['Intrants ajoutés'], { header: 1 }); const R0 = XLSX.utils.sheet_to_json(wb.Sheets.Rapport, { header: 1 });
    ok('A6 : « ⬇ Exporter (Excel) » — une feuille « Rapport » puis une feuille par bloc ; « Intrants ajoutés » : une ligne par ajout, volumes en hL, quantités en nombres',
      wb.SheetNames.join() === 'Rapport,Lots,Intrants ajoutés,Intrants cumulés,Raisins et moûts,Lots de vin' && String(R0[0][0]).includes(I.as.code) && E.length === I.nEss + 1 && E[0].includes('Volume traité (hL)') && E[0].includes('N° de lot fournisseur')
      && typeof E[1][E[0].indexOf('Quantité')] === 'number' && /^\d\d\/\d\d\/\d{4}$/.test(E[1][0]), [dl.suggestedFilename(), R0[0], E[1], E.length]); }
  { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), f.locator('[data-sortie-pdf]').click()]); const p = SC + '/t205-rapport.pdf'; await dl.saveAs(p); const t = fs.readFileSync(p);
    ok('… « ⬇ PDF » : un PDF est produit', t.slice(0, 5).toString() === '%PDF-' && t.length > 8000, t.length); }
  // ---------- A7 : lot fini
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(300); await f.locator('[data-rt-depart="finis"]').click(); await page.waitForTimeout(300);
  await f.locator(`[data-rt-element="f:${I.fini.id}"]`).check(); await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(700); rp = f.locator('[data-rt-rapport]');
  ok('A7 : un lot fini — le rapport remonte au lot de tirage ; « Lots finis » en tête, intrants du dégorgement et des liqueurs comptés',
    (await rp.getAttribute('data-rt-rapport')) === 'finis' && (await txt(rp.locator('h1'))).includes(`Traçabilité amont du lot fini ${I.fini.code}`) && /Lots finis/.test(await txt(rp.locator('[data-rt-bloc-rendu="identite"] h3').first())) && /préparation \(liqueur, levain\)/.test(await txt(rp.locator('[data-rt-bloc-rendu="essentiel"]'))) && /lot fini/.test(await txt(rp.locator('[data-rt-bloc-rendu="essentiel"]'))), await txt(rp.locator('h1')));
  // ---------- A8 : période
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(300); await f.locator('[data-rt-depart="periode"]').click(); await page.waitForTimeout(300);
  await f.locator('[data-rt-campagne]').selectOption(I.camp.id); await page.waitForTimeout(200); const du = await f.locator('[data-rt-du]').inputValue(); const au = await f.locator('[data-rt-au]').inputValue();
  await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(1200); rp = f.locator('[data-rt-rapport]');
  ok('A8 : une campagne — ses dates reprises ; titre de la période, tous les lots travaillés, pesées de la période', du === I.camp.debut && au === I.camp.fin && /Traçabilité de la période du/.test(await txt(rp.locator('h1'))) && (await rp.locator('[data-rt-bloc-rendu="identite"] tbody tr').count()) > 5 && (await rp.locator('[data-rt-bloc-rendu="raisins"] tbody tr').count()) > 5, [du, au, await txt(rp.locator('h1'))]);
  // ---------- A9 : intrant (rappel de lot)
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(300); await f.locator('[data-rt-depart="intrant"]').click(); await page.waitForTimeout(300);
  await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(300); const refusP = await f.locator('[data-rt-erreur="produitId"]').count();
  { const P = f.locator('[data-rt-produit]'); if (await P.locator('select').count()) await P.locator('select').selectOption(I.ar.produitId); else { await P.locator('input[role=combobox]').click(); await P.locator('input[role=combobox]').fill(I.ar.nom.slice(0, 8)); await page.locator('[role=option]', { hasText: I.ar.nom }).first().click(); } }
  await page.waitForTimeout(300); await f.locator(`[data-rt-arrivage="${I.ar.id}"]`).check(); await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(900); rp = f.locator('[data-rt-rapport]');
  ok('A9 : un intrant — produit exigé ; « Rappel de lot » : le lot du fournisseur en tête (reçu, utilisé, reste), les lots de vin concernés, puis les ajouts de ce seul lot',
    refusP === 1 && (await txt(rp.locator('h1'))).includes(`Rappel de lot : ${I.ar.nom}`) && (await rp.locator('[data-rt-contexte]').count()) === 3 && (await txt(rp.locator('[data-rt-contexte="0"]'))).includes(I.ar.numLot) && /a reçu le produit/.test(await txt(rp.locator('[data-rt-contexte="1"]')))
    && (await rp.locator('[data-rt-bloc-rendu="essentiel"] tbody tr').evaluateAll((L, n) => L.every((tr) => tr.innerText.includes(n)), I.ar.numLot)), await txt(rp.locator('h1')));
  await page.screenshot({ path: SC + '/shots/t205-rappel.png' });
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(300); await f.locator(`[data-rt-modele="${mod.id}"]`).click(); await page.waitForTimeout(200);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // ---------- A10 : le modèle choisi est retenu sur l'appareil
  await page.reload(); await page.waitForTimeout(1500);
  f = await composer();
  ok('A10 : le dernier modèle choisi est proposé à l’ouverture (retenu sur l’appareil)', (await f.locator(`[data-rt-modele="${mod.id}"]`).getAttribute('aria-pressed')) === 'true' && (await blocsCoches()).join() === ordre.join());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // ---------- A11 : pièce d'un audit
  await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-type="bio"] button', { hasText: 'Préparer un audit' }).click(); await page.waitForTimeout(400);
  await ov().locator('.btn-primary', { hasText: 'Ouvrir le mode audit' }).click(); await page.waitForTimeout(1000);
  await page.locator('[data-chapitre="partage"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-communiquer]').click(); await page.waitForTimeout(400);
  const avant = await page.locator('[data-audit-piece^="rapport:"]').count(); // 0.171.0-alpha.1 : celui de la période, préparé d’office
  await page.locator('[data-audit-rapport-preparer]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-rt-modele="bio"]').click(); await f.locator('[data-rt-filtre]').fill(I.as.code); await f.locator(`[data-rt-element="${I.as.id}"]`).check(); await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(800);
  await f.locator('[data-rt-audit]').click(); await page.waitForTimeout(400); g = ov();
  const pre = await g.locator('[data-rt-audit-id]').first().isChecked(); await g.locator('[data-rt-audit-ok]').click(); await page.waitForTimeout(600);
  d = await db(); const au0 = d.audits[0]; const rpa = (au0.rapports || [])[1] || {};
  ok('A11 : « 📎 Pièce d’audit… » depuis l’audit — audit déjà choisi ; le rapport préparé garde son titre, son point de départ et ses blocs (modèle « Audit bio / Demeter »)',
    avant === 1 && pre && (au0.rapports || []).length === 2 && rpa.titre === `Traçabilité du lot ${I.as.code}` && rpa.depart.type === 'lots' && rpa.depart.ids[0] === I.as.id && rpa.modele.nom === 'Audit bio / Demeter' && rpa.modele.blocs.includes('conformite') && /Rapport ajouté aux pièces de l’audit/.test(await toasts()), [rpa, await toasts()]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  const piece = page.locator(`[data-audit-piece="rapport:${rpa.id}"]`);
  ok('… le rapport est proposé sous « Rapports de traçabilité préparés » dans « Communiquer une pièce »', (await piece.count()) === 1 && /Rapports de traçabilité préparés/.test(await txt(page.locator('[data-audit-envoi]'))));
  await piece.check(); await page.locator('[data-audit-envoi-ok]').click(); await page.waitForTimeout(1500); d = await db();
  ok('… communiqué comme les autres pièces (sur place, aucun accès ouvert)', (d.audits[0].envois || []).length === 1 && d.audits[0].envois[0].piece.type === 'rapport' && d.audits[0].envois[0].piece.id === rpa.id && d.audits[0].envois[0].canal === 'surplace', d.audits[0].envois);
  // ---------- A12 : supprimer le modèle ; rapport de contenants gardé
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  f = await composer(); await f.locator(`[data-rt-modele="${mod.id}"]`).click(); await f.locator(`[data-rt-modele-supprimer="${mod.id}"]`).click(); await page.waitForTimeout(300); await page.click('[data-cfm-ok]'); await page.waitForTimeout(500); d = await db();
  ok('A12 : « Supprimer… » un modèle de l’exploitation après confirmation ; le premier modèle prêt redevient choisi', (d.rapportsTrace || []).length === 0 && (await ov().locator('[data-rt-modele]').count()) === 5 && (await ov().locator('[data-rt-modele="essentiel"]').getAttribute('aria-pressed')) === 'true', [(d.rapportsTrace || []).length, await ov().locator('[data-rt-modele]').count(), await toasts()]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('[data-document="conts"] button').click(); await page.waitForTimeout(400);
  ok('… « Choisir les contenants… » : le même outil, point de départ « contenants » (0.171.0-alpha.1)', (await ov().locator('[data-rt-composer]').count()) === 1 && (await ov().locator('[data-rt-depart="conts"]').getAttribute('aria-checked')) === 'true');
  await page.keyboard.press('Escape');
  ok('aucune erreur dans la console (bureau)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---------- B : anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: `localStorage.setItem('oenotrack-langue', 'en');` });
  const ov = () => page.locator('.overlay').last();
  const I = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const as = Object.values(getR(d).lots).find((l) => l.type === 'assemblage'); return { id: as.id, code: as.code }; });
  await page.click('#tab-trace'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: 'Printable reports' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-rapport-trace-ouvrir]').click(); await page.waitForTimeout(500); const f = ov(); const T = await txt(f);
  ok('B1 : téléphone, anglais — fenêtre traduite (points de départ, modèles, blocs)', ['Traceability report', '1. Starting point', 'One or more lots', 'A finished or dressed lot', '2. Template', 'The essentials', 'Hygiene and food safety', 'Organic / Demeter audit', '3. Blocks of the report', 'Include the source lots (upstream)', 'Report preview'].every((x) => T.includes(x)), T.slice(0, 500));
  ok('B1 : aucun mot français resté dans la fenêtre', !/Point de départ|Modèle|Blocs du rapport|lots d’origine|Aperçu|L’essentiel/.test(T), (T.match(/Point de départ|Modèle|Blocs du rapport|lots d’origine|Aperçu|L’essentiel/g) || []).join());
  await f.locator('[data-rt-filtre]').fill(I.code); await f.locator(`[data-rt-element="${I.id}"]`).check(); await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(900);
  const rp = f.locator('[data-rt-rapport]'); const R = await txt(rp);
  ok('B2 : rapport en anglais — titre, résumé, blocs, colonnes et portée', R.includes(`Traceability of lot ${I.code}`) && /Model: The essentials/.test(R) && /Source lots: \d+/.test(R) && /The essentials: additives added \(dose and supplier lot no\.\)/i.test(R) && /Supplier lot no\./i.test(R) && /original lot|lot of the report/.test(R) && /Wine lots: filiation from must to bottle/i.test(R), R.slice(0, 400));
  const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok('B3 : aucune page plus large que l’écran (le rapport défile dans sa fenêtre)', large);
  ok('aucune erreur dans la console (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt205 : tout passe'); process.exit(ko ? 1 : 0);
