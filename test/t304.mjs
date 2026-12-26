// 0.204.0-alpha.1 (lot A) : enrichissement — volume du sucre ajouté à la cuve, enrichissements cumulés, saisie d'avant (« Ajouter ce volume à la
// cuve »), valeurs à recalculer, sucre versé par une opération de la maison ; mutage — resserrement annoncé, analyse d'une autre cuve ; anglais
// au téléphone. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' '); const DATE = '2026-12-14T10:00:00';
// produits fictifs, opération de la maison, analyse d'une autre cuve ; rend les cuves utiles
const preparer = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2'));
  d.produits.push({ id: 'pr-suc304', nom: 'Sucre fictif 304', categorie: 'oeno', unite: 'kg', actif: true }, { id: 'pr-alc304', nom: 'Alcool neutre fictif 96 %', categorie: 'oeno', unite: 'L', actif: true });
  d.arrivages.push({ id: 'ar-suc304', produitId: 'pr-suc304', numLot: 'SU-304', date: '2026-06-01', qty: 5000, dluo: '', fournisseurId: '' }, { id: 'ar-alc304', produitId: 'pr-alc304', numLot: 'AN-304', date: '2026-06-01', qty: 5000, dluo: '', fournisseurId: '' });
  opCatSave(d, { label: 'Sucrage maison fictif', base: 'intrant', groupe: 'Vinification' }); d.lists.operations.filter((o) => o.id === 'mutage').forEach((o) => { o.masque = false; });
  const R = getR(d, '2026-12-14'); const P = Object.values(R.portions).filter((p) => p.vol > 500 && !contEstBois(d, d.contenants.find((c) => c.id === p.contenantId))).sort((a, b) => b.vol - a.vol); const p = P[0]; const q = P.find((x) => x.lotId !== p.lotId);
  const autre = d.contenants.find((c) => c.id !== q.contenantId && c.id !== p.contenantId); d.analyses.push({ id: 'a304', date: '2026-12-10', lotId: q.lotId, contenantId: autre.id, valeurs: { tav: 11.3, sucres: 100 } });
  // une cuve de moût et sa date
  let mout = null; for (const o of d.ops.slice().sort((a, b) => (a.date < b.date ? 1 : -1))) { const r = replay(d, o.date); const m = Object.values(r.portions).find((x) => x.vol > 300 && stadePhase(d, r.lots[x.lotId].stade) === 'mout'); if (m) { mout = { id: m.id, date: o.date, vol: m.vol, nom: contName(d, m.contenantId), lot: m.lotId }; break; } }
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { p: { id: p.id, vol: p.vol, nom: contName(d, p.contenantId), lot: p.lotId }, q: { id: q.id, vol: q.vol, nom: contName(d, q.contenantId) }, autre: autre.nom, mout }; });
const outils = (page) => { const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  return { ov, db, valider: async () => { await ov().locator('.sheet-f button.btn-primary').first().click(); await page.waitForTimeout(900); }, vol: (id) => page.evaluate((x) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const p = R.portions[(R.alias || {})[x] || x]; return p ? Math.round(p.vol * 100) / 100 : null; }, id),
    cuve: async (F, label, id, nom) => { const i = F.getByLabel(label).first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption(id); else { await i.click(); await i.fill(nom); await page.waitForTimeout(250); await page.locator('[role=option]', { hasText: nom }).first().click(); } await page.waitForTimeout(400); },
    ops: async () => { await page.click('#tab-ops'); await page.waitForTimeout(500); }, nouvelle: async (nom) => { if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').click(); await page.waitForTimeout(300); } await page.locator('[data-nouvelle-op-recherche]').fill(nom); await page.waitForTimeout(400); await page.locator('[data-nouvelle-op-panneau] button', { hasText: nom }).first().click(); await page.waitForTimeout(600); } }; };
{
  const { browser, page, errors } = await open({ reel: true, viewport: { width: 1400, height: 1500 }, date: DATE }); page.setDefaultTimeout(15000);
  const X = await preparer(page); await page.reload(); await page.waitForTimeout(1200); const { ov, db, valider, vol, cuve, ops, nouvelle } = outils(page);
  const liqueurs = async () => { await ops(); await page.getByRole('tab', { name: /Liqueurs de chaptalisation/ }).click(); await page.waitForTimeout(400); await page.locator('[data-enrich-nouveau]').click(); await page.waitForTimeout(500); };
  const saisir = async (tap, tav) => { await cuve(ov(), 'Cuve concernée', X.p.id, X.p.nom); await ov().locator('[data-enrich-tap]').fill(tap); await ov().locator('[data-enrich-tav]').fill(tav); await ov().locator('[data-enrich-methode]').selectOption('sucre'); await page.waitForTimeout(200); await ov().locator('[data-enrich-produit]').selectOption('pr-suc304'); await page.waitForTimeout(300); await ov().locator('[data-enrich-reporter]').click(); await page.waitForTimeout(500); };
  // 1. nouvel enrichissement
  await liqueurs(); await saisir('9', '10');
  ok('1. le formulaire dit le volume du sucre ajouté à la cuve', (await ov().locator('[data-enr-volume="ajoute"]').count()) === 1 && /Volume du sucre ou du MCR : [\d, ]+ (hL|L), ajouté à la cuve \([\d, ]+ hL ensuite\)/.test(await txt(ov().locator('[data-enr-volume-texte]'))), await txt(ov()));
  ok('1. pas d’alerte de volume avec le sucre des tables, ni de cumul', !/Hausse de volume|Enrichissements cumulés/.test(await txt(ov())));
  await page.screenshot({ path: `${SC}/shots/t304-enrichissement.png` }); await valider();
  let D = await db(); const e1 = D.ops.find((o) => o.sousType === 'enrichissement' && (o.lignes || []).some((l) => l.produitId === 'pr-suc304')); const j1 = e1 && D.ops.find((o) => o.id === e1.recalageId); const v1 = await vol(X.p.id);
  ok('1. enregistré : la cuve contient le sucre en plus (0,6329 L par kg)', !!j1 && j1.sousType === 'ajout_enrichissement' && Math.abs(v1 - X.p.vol - Number(String(e1.lignes[0].qty).replace(',', '.')) * 0.6329) < 0.1, [X.p.vol, v1, e1, j1]);
  await page.getByRole('tab', { name: /^Journal/ }).click(); await page.waitForTimeout(600);
  ok('1. journal : « Volume apporté par l’enrichissement » sur sa propre ligne', /Volume apporté par l’enrichissement/.test(await txt(page.locator('main'))));
  // 2. second enrichissement : cumul
  await liqueurs(); await saisir('10', '11,5');
  ok('2. second enrichissement du même vin : + 1,0 déjà reçu, alerte à 2,50 % vol', /Enrichissements cumulés de 2,50 % vol \(1,00 % vol déjà reçus par ce vin\)/.test(await txt(ov().locator('[data-enrich-alertes]'))), await txt(ov().locator('[data-enrich]')));
  await ov().getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(400);
  // 3. saisie d'avant : volume non compté, ajouté sur demande
  await page.evaluate((id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const o = d.ops.find((x) => x.id === id); d.ops = d.ops.filter((x) => x.id !== o.recalageId); delete o.recalageId; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, e1.id); await page.reload(); await page.waitForTimeout(1200);
  const modifier = async () => { await ops(); await page.getByRole('tab', { name: /^Journal/ }).click(); await page.waitForTimeout(500); await page.locator('main tr', { hasText: 'Enrichissement' }).filter({ hasText: '14/12/2026' }).filter({ hasNotText: 'Volume apporté' }).first().locator('button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(700); };
  await modifier();
  ok('3. saisie d’avant ouverte : « Volume non compté », rien d’ajouté d’office', (await ov().locator('[data-enr-volume="avant"]').count()) === 1 && /ne sont pas comptés dans la cuve/.test(await txt(ov().locator('[data-enr-volume]'))) && (await vol(X.p.id)) === Math.round(X.p.vol * 100) / 100, await txt(ov()));
  await ov().locator('[data-enr-ajouter]').click(); await page.waitForTimeout(400); ok('3. « Ajouter ce volume à la cuve » : pris en compte', (await ov().locator('[data-enr-volume="ajoute"]').count()) === 1); await valider();
  ok('3. validé : même volume que la saisie d’aujourd’hui', (await vol(X.p.id)) === v1, [await vol(X.p.id), v1]);
  // 4. volume de la cuve changé depuis la saisie
  await page.evaluate((id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const o = d.ops.find((x) => x.id === id); o.enrichissement.volL += 400; o.enrichissement.volFinalL += 400; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, e1.id); await page.reload(); await page.waitForTimeout(1200); await modifier();
  ok('4. volume changé depuis la saisie : « Valeurs à recalculer », avant → aujourd’hui', /Valeurs à recalculer/.test(await txt(ov().locator('[data-op-perimees]'))) && /Volume de la cuve : [\d, ]+ hL → [\d, ]+ hL/.test(await txt(ov().locator('[data-op-perimees]'))), await txt(ov()));
  D = await db(); ok('4. … rien n’est réécrit à l’ouverture', Math.abs(D.ops.find((o) => o.id === e1.id).enrichissement.volL - X.p.vol - 400) < 1.1); await valider();
  D = await db(); ok('4. « Valider » enregistre les valeurs d’aujourd’hui', Math.abs(D.ops.find((o) => o.id === e1.id).enrichissement.volL - X.p.vol) < 1.1 && (await vol(X.p.id)) === v1, D.ops.find((o) => o.id === e1.id).enrichissement);
  // 5. sucre versé par une opération de la maison dans un moût
  await ops(); await nouvelle('Sucrage maison'); await ov().locator('input[type="date"]').first().fill(X.mout.date); await page.waitForTimeout(400); await cuve(ov(), 'Cuve concernée', X.mout.id, X.mout.nom);
  await page.evaluate(() => 0); const F = ov(); await F.getByRole('button', { name: /Ajouter un intrant/ }).first().click().catch(() => {}); await page.waitForTimeout(300);
  const champs = await F.locator('select, input').evaluateAll((L) => L.map((e) => e.getAttribute('aria-label') || '').filter(Boolean));
  const four = F.getByLabel(/Fournisseur/).first(); if (await four.count() && (await four.evaluate((e) => e.tagName)) === 'SELECT') { const o = await four.locator('option').evaluateAll((L) => L.map((x) => [x.value, x.textContent])); const s = o.find((x) => /En stock/.test(x[1])); if (s) await four.selectOption(s[0]); await page.waitForTimeout(200); }
  const prod = F.getByLabel(/^(Produit|Intrant)/).first(); if ((await prod.evaluate((e) => e.tagName)) === 'SELECT') await prod.selectOption('pr-suc304'); else { await prod.click(); await prod.fill('Sucre fictif 304'); await page.waitForTimeout(300); await page.locator('[role=option]', { hasText: 'Sucre fictif 304' }).first().click(); } await page.waitForTimeout(300);
  await F.getByLabel(/^Quantité/).first().fill('20'); await page.waitForTimeout(500);
  ok('5. sucre dans un moût par une opération de la maison : « Compté comme un enrichissement »', (await F.locator('[data-enr-autre]').count()) === 1 && /inscrit au registre d’enrichissement/.test(await txt(F.locator('[data-enr-autre]'))), [champs, await txt(F)]);
  await page.screenshot({ path: `${SC}/shots/t304-maison.png` }); await F.locator('[data-enr-titres]').click(); await page.waitForTimeout(400); ok('5. « Indiquer les titres » ouvre le calcul de l’enrichissement', (await F.locator('[data-enrich-tap]').count()) === 1); await F.getByRole('button', { name: 'Annuler' }).first().click(); await page.waitForTimeout(400);
  for (const b of await page.locator('[data-cfm-ok]').all()) await b.click().catch(() => {});
  // 6. mutage
  await ops(); await nouvelle('Mutage'); const M = ov(); await cuve(M, 'Cuve à muter', X.q.id, X.q.nom); await page.waitForTimeout(300);
  ok('6. mutage : l’analyse reprise vient d’une autre cuve, elle est nommée', (await txt(M)).includes(`Attention : analyse d’une autre cuve (${X.autre})`), await txt(M));
  await M.locator('input[aria-label="TAV visé"]').fill('16'); await page.waitForTimeout(400);
  ok('6. … resserrement de l’eau et de l’alcool annoncé (volume, TAV), conseil de jauger', /l’eau et l’alcool se resserrent : jusqu’à [\d, ]+ (hL|L) de moins et un TAV un peu plus haut \(jusqu’à 16,\d+ % vol\)/.test(await txt(M)), await txt(M));
  await page.screenshot({ path: `${SC}/shots/t304-mutage.png` }); ok('aucune erreur de page', errors.length === 0, errors); await browser.close();
}
{
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" };
  const { browser, page, errors } = await open({ reel: true, viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init }); page.setDefaultTimeout(15000); const X = await preparer(page); await page.reload(); await page.waitForTimeout(1200); const { ov } = outils(page);
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /Chaptalisation liqueurs/ }).click(); await page.waitForTimeout(400); await page.locator('[data-enrich-nouveau]').click(); await page.waitForTimeout(600);
  const i = ov().getByLabel('Tank concerned').first(); const l = (await i.count()) ? i : ov().locator('select, [role=combobox]').first(); if ((await l.evaluate((e) => e.tagName)) === 'SELECT') await l.selectOption(X.p.id); else { await l.click(); await l.fill(X.p.nom); await page.waitForTimeout(300); await page.keyboard.press('Enter'); } await page.waitForTimeout(400);
  await ov().locator('[data-enrich-tap]').fill('9'); await ov().locator('[data-enrich-tav]').fill('10'); await ov().locator('[data-enrich-methode]').selectOption('sucre'); await page.waitForTimeout(300); await ov().locator('[data-enrich-produit]').selectOption('pr-suc304'); await page.waitForTimeout(300); await ov().locator('[data-enrich-reporter]').click(); await page.waitForTimeout(500);
  const t = await txt(ov().locator('[data-enr-volume]')); ok('7. anglais au téléphone : volume ajouté traduit', /Volume of the sugar or RCGM: [\d. ]+ (hL|L), added to the tank/.test(t) && !/ajouté|cuve/.test(t), t);
  ok('7. pas plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); ok('7. aucune erreur de page', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
