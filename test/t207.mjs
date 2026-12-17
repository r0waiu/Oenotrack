// 0.131.0-alpha.1 : opérations fusionnées — stabilisation protéique → Collage, ajustement du CO₂ → Inertage et gaz dissous, assemblage de
// millésimes → Assemblage, vinaigrerie → Prestations viniques (choix des opérations, recherche par l'ancien nom, favoris, champs réunis,
// opération d'avant lisible au journal, catalogue) ; vérification des documents déjà joints : un PDF désarmé puis signalé à tort
// « module de désarmement injoignable » n'est plus signalé, un PDF au contenu actif est désarmé sur l'appareil ; anglais au téléphone.
// Données fictives (jeu d'exemple, PDF fabriqués dans la page).
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const choix = (page, id) => page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`);
const ouvrirChoix = async (page) => { await page.click('#tab-ops'); await page.waitForTimeout(500); };
const ouvrirOp = async (page, id) => { await ouvrirChoix(page); await choix(page, id).first().click(); await page.waitForTimeout(700); };
const chercher = async (page, q) => { const c = page.locator('[data-nouvelle-op-recherche]').first(); await c.fill(q); await page.waitForTimeout(350); return txt(page.locator('[data-nouvelle-op-panneau]')); };
const cp = (f, id) => f.locator(`[data-champ-perso="${id}"]`);
const DOUBLES = ['stab_proteique', 'ajustement_co2', 'assemblage_millesimes', 'vinaigrerie'];
const DATE = '2026-11-27T10:00:00';
{
  // favori et opération récente d'avant la fusion, sur cet appareil
  const init = { content: "try { if (!localStorage.getItem('oenotrack-ops-choix')) localStorage.setItem('oenotrack-ops-choix', JSON.stringify({ favoris: ['stab_proteique'], recentes: ['vinaigrerie'] })); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE, init });
  const ov = () => page.locator('.overlay').last();
  // 1. choix des opérations
  await ouvrirChoix(page);
  const nD = []; for (const id of DOUBLES) nD.push(await choix(page, id).count());
  const pan = await txt(page.locator('[data-nouvelle-op-panneau]'));
  ok('1 : choix des opérations — plus aucun doublon ; « Collage », « Inertage et gaz dissous (azote, CO₂) », « Assemblage », « Prestations viniques (distillerie, vinaigrerie) » proposés',
    nD.every((n) => n === 0) && (await choix(page, 'collage').count()) > 0 && (await choix(page, 'inertage').count()) > 0 && (await choix(page, 'distillerie').count()) > 0 && (await choix(page, 'assemblage').count()) > 0
    && /Inertage et gaz dissous \(azote, CO₂\)/.test(pan) && /Prestations viniques \(distillerie, vinaigrerie\)/.test(pan) && !/Stabilisation protéique \(bentonite\)|Livraison en vinaigrerie|Assemblage de millésimes|Ajustement du CO₂/.test(pan), [nD, pan.slice(0, 500)]);
  const fav = await page.locator('[data-nouvelle-op-panneau]').evaluate((el) => Array.from(el.querySelectorAll('[data-op-choix]')).slice(0, 4).map((b) => b.getAttribute('data-op-choix')));
  ok('1 : le favori « Stabilisation protéique » d’avant mène à « Collage », l’opération récente « vinaigrerie » à « Prestations viniques »', fav.includes('collage') && fav.includes('distillerie'), fav);
  // 2. recherche par l'ancien nom
  const r1 = await chercher(page, 'stabilisation protéique'); const r2 = await chercher(page, 'vinaigrerie'); const r3 = await chercher(page, 'ajustement du co'); const r4 = await chercher(page, 'assemblage de millésimes');
  ok('2 : la recherche trouve encore l’ancien nom — « stabilisation protéique » → Collage, « vinaigrerie » → Prestations viniques, « ajustement du CO₂ » → Inertage, « assemblage de millésimes » → Assemblage',
    /Collage/.test(r1) && /Prestations viniques/.test(r2) && /Inertage et gaz dissous/.test(r3) && /Assemblage/.test(r4), [r1.slice(0, 200), r2.slice(0, 200), r3.slice(0, 200), r4.slice(0, 200)]);
  await chercher(page, '');
  // 3. collage : test de stabilité protéique dans « Plus de relevés »
  await ouvrirOp(page, 'collage'); let f = ov();
  ok('3 : collage — « Test de stabilité protéique » rangé dans « Plus de relevés »', (await cp(f, 'otestproteique').count()) === 1 && (await f.locator('[data-champs-replies]').count()) === 1, (await txt(f)).slice(0, 500));
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await f.locator('[data-champs-replies] > summary').first().click(); await page.waitForTimeout(200);
  await cp(f, 'otestproteique').locator('select').selectOption('Bentotest'); await page.waitForTimeout(200);
  await page.screenshot({ path: `${SC}/shots/t207-collage.png` });
  // sans intrant, un collage ne se valide pas : il est planifié, avec le relevé saisi
  await f.getByRole('button', { name: /Planifier/ }).first().click(); await page.waitForTimeout(900);
  let d = await db(page); const pC = (d.previsions || []).filter((x) => x.f && x.f.sousType === 'collage').pop();
  ok('3 : collage planifié avec « Test de stabilité protéique : Bentotest »', !!pC && pC.f.champs && pC.f.champs.otestproteique === 'Bentotest', pC && pC.f && pC.f.champs);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 4. inertage : CO₂ dissous ; prestations viniques : destination
  await ouvrirOp(page, 'inertage'); f = ov();
  ok('4 : inertage — « CO₂ dissous avant » et « après » avec l’oxygène dissous', (await cp(f, 'oco2av').count()) === 1 && (await cp(f, 'oco2ap').count()) === 1 && (await cp(f, 'oo2av').count()) === 1 && /Inertage et gaz dissous/.test(await txt(f)), (await txt(f)).slice(0, 300));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); { const b = page.locator('[data-cfm-ok]'); if (await b.count()) { await b.first().click(); await page.waitForTimeout(300); } }
  await ouvrirOp(page, 'distillerie'); f = ov();
  const opts = await cp(f, 'odestination').locator('select option').allInnerTexts();
  ok('4 : prestations viniques — « Livré à » : Distillerie ou Vinaigrerie', opts.includes('Distillerie') && opts.includes('Vinaigrerie'), opts);
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await cp(f, 'odestination').locator('select').selectOption('Vinaigrerie'); await f.locator('[data-champ="volL"] input').first().fill('0,3'); await page.waitForTimeout(200);
  await valider(f); await page.waitForTimeout(900);
  d = await db(page); const oV = d.ops.filter((o) => o.sousType === 'distillerie').pop();
  ok('4 : livraison de 30 L enregistrée sous « Prestations viniques », destination « Vinaigrerie »', !!oV && oV.type === 'sortie' && Math.abs(oV.volL - 30) < 1e-6 && (oV.champs || []).some((c) => c.id === 'odestination' && c.valeur === 'Vinaigrerie'), oV);
  // 5. une opération d'avant la fusion reste lisible au journal
  await page.evaluate(() => { const b = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); syncConfig(b); const R = getR(b, '2026-11-26'); const p = Object.values(R.portions).filter((x) => x.vol > 500 && R.lots[x.lotId] && !R.tir[x.lotId]).sort((x, y) => y.vol - x.vol)[0];
    const r = opSave(b, { type: 'intrant', sousType: 'stab_proteique', date: '2026-11-26', portionId: p.id, lignes: [], prepUses: [], motif: 'Stabilisation protéique', notes: 'saisie avant la fusion' }); if (!r.ok) throw new Error(r.msg); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); });
  await page.reload(); await page.waitForTimeout(1200); await page.click('#tab-ops'); await page.waitForTimeout(600); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const j = await txt(page.locator('#contenu'));
  ok('5 : journal — l’opération d’avant garde son nom « Stabilisation protéique (bentonite) »', /Stabilisation protéique \(bentonite\)/.test(j), j.slice(0, 600));
  // 6. catalogue : les doublons n'y sont plus
  await page.getByRole('tab', { name: /Catalogue/ }).click(); await page.waitForTimeout(700);
  const voir = page.locator('#contenu').getByText(/Voir aussi les opérations masquées|masquées/).first(); if (await voir.count()) { try { await voir.click({ timeout: 1500 }); } catch (e) { /* déjà affichées */ } } await page.waitForTimeout(300);
  const cat = await txt(page.locator('#contenu'));
  ok('6 : catalogue — « Collage », « Inertage et gaz dissous », « Prestations viniques (distillerie, vinaigrerie) » ; plus de « Livraison en vinaigrerie » ni d’« Assemblage de millésimes » ; électrodialyse et échangeurs de cations toujours deux opérations',
    /Collage/.test(cat) && /Inertage et gaz dissous/.test(cat) && /Prestations viniques \(distillerie, vinaigrerie\)/.test(cat) && !/Livraison en vinaigrerie|Assemblage de millésimes|Ajustement du CO₂/.test(cat) && /Stabilisation tartrique par électrodialyse/.test(cat), cat.slice(0, 400));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  // ---------- documents déjà joints : PDF fabriqués dans la page
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE });
  const res = await page.evaluate(async () => {
    const PL = await loadPdfLib(); const { PDFDocument, PDFName } = PL;
    const fabriquer = async (note) => { const doc = await PDFDocument.create(); const pg = doc.addPage([300, 300]); pg.drawText('Fiche technique fictive', { x: 20, y: 200, size: 12 });
      pg.node.set(PDFName.of('AA'), doc.context.obj({ O: doc.context.obj({ S: 'Named', N: 'NextPage' }) }));
      if (note) doc.context.register(doc.context.stream('% note du producteur : les actions /AA de la page sont decrites ici\nBT ET'));
      return doc.save({ useObjectStreams: false }); };
    // A : désarmé à l'import (son flux garde le nom « /AA » en clair), puis signalé à tort par une version antérieure
    const brutA = await fabriquer(true); const vA = await gardeAnalyser(brutA, 'ft-a.pdf', 'document', GARDE_OUTILS);
    await docPut('doc-t207-a', new Blob([vA.octets], { type: 'application/pdf' }));
    // B : jamais vérifié, contenu actif encore présent
    const brutB = await fabriquer(false); await docPut('doc-t207-b', new Blob([brutB], { type: 'application/pdf' }));
    const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const prod = (b.produits || [])[0];
    b.docs = [...(b.docs || []), { id: 'doc-t207-a', nom: 'ft-a.pdf', mime: 'application/pdf', taille: vA.octets.length, cat: 'ft', date: '2026-11-27', cible: { type: 'produit', id: prod.id }, garde: { statut: 'suspect', le: '2026-11-27', famille: 'pdf', notes: ['PDF avec contenu actif (action automatique) : le module de désarmement est injoignable (connexion internet ?)'] } },
      { id: 'doc-t207-b', nom: 'ft-b.pdf', mime: 'application/pdf', taille: brutB.length, cat: 'ft', date: '2026-11-27', cible: { type: 'produit', id: prod.id } }];
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(b));
    return { a: vA.statut, tb: brutB.length };
  });
  await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="garde"]').first().click(); await page.waitForTimeout(600);
  const avant = await txt(page.locator('[data-garde]'));
  ok('7 : avant la vérification en arrière-plan — « ft-a.pdf » encore signalé « module de désarmement injoignable » (état laissé par une version antérieure)', res.a === 'nettoye' && /ft-a\.pdf/.test(avant) && /injoignable/.test(avant), [res, avant.slice(0, 500)]);
  await page.waitForTimeout(8500);
  let d = await db(page); const dA = d.docs.find((x) => x.id === 'doc-t207-a'); const dB = d.docs.find((x) => x.id === 'doc-t207-b');
  const apres = await txt(page.locator('[data-garde]'));
  ok('8 : après la vérification — « ft-a.pdf » n’est plus signalé (aucun contenu actif : la structure tranche)', !!dA && dA.garde && dA.garde.statut === 'ok' && !/module de désarmement est injoignable/.test(apres.split('Journal de sécurité')[0]), [dA && dA.garde, apres.slice(0, 400)]);
  const blobB = await page.evaluate(async () => { const b = await docGetLocal('doc-t207-b'); const u = new Uint8Array(await b.arrayBuffer()); const a = await gardePdfAnalyser(u, gardeInflate); return { actifs: a.actifs, n: u.length }; });
  const jr = (d.gardeJournal || []).filter((e) => e.nom === 'ft-b.pdf');
  ok('8 : « ft-b.pdf » (contenu actif jamais vérifié) — désarmé sur cet appareil : copie remplacée, noté « désarmé », inscrit au journal de sécurité, taille mise à jour',
    !!dB && dB.garde && dB.garde.statut === 'nettoye' && blobB.actifs.length === 0 && dB.taille === blobB.n && jr.length === 1 && jr[0].statut === 'nettoye' && /document déjà joint/.test(jr[0].raisons.join(' ')), [dB && dB.garde, blobB, jr]);
  await page.screenshot({ path: `${SC}/shots/t207-garde.png` });
  // « Vérifier maintenant » : rien n'est refait, rien n'est signalé, le document désarmé le reste
  await page.locator('[data-garde]').getByRole('button', { name: /Vérifier maintenant/ }).click(); await page.waitForTimeout(2500);
  const toast = await txt(page.locator('.toast').last()); d = await db(page);
  ok('9 : « Vérifier maintenant » — « aucun problème », « ft-b.pdf » toujours noté « désarmé », journal inchangé', /aucun problème/.test(toast) && d.docs.find((x) => x.id === 'doc-t207-b').garde.statut === 'nettoye' && (d.gardeJournal || []).filter((e) => e.nom === 'ft-b.pdf').length === 1 && !d.docs.some((x) => x.garde && x.garde.statut === 'suspect'), toast);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init });
  await ouvrirOp(page, 'distillerie'); const f = page.locator('.overlay').last(); const t = await txt(f);
  ok('10 : anglais au téléphone — « Wine by-product deliveries (distillery, vinegar works) », « Delivered to », choix « Vinegar works »', /Wine by-product deliveries \(distillery, vinegar works\)/.test(t) && /Delivered to/.test(t) && /Vinegar works/.test(t) && !/Prestations viniques|Vinaigrerie/.test(t), t.slice(0, 500));
  ok('10 : pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUT PASSE'); process.exit(ko ? 1 : 0);
