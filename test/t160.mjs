// 0.88.0-alpha.1 (audit complet, lot 4 — traçabilité et volumes) : Cave — formats restant sur lattes, « Casse sur lattes » (format exigé,
// nombre refusé au-delà du stock, casse enregistrée) ; dégorgement d'un tirage en plusieurs formats (magnums : format choisi, refus au-delà
// du format, lot fini à 1,5 L) ; transfert au-delà du stock refusé sous le champ ; chaîne de traçabilité depuis une taille utilisée dans
// une liqueur d'expédition (lot fini en aval, mise en carton avec son destinataire) ; anglais au téléphone. Données fictives.
import { open, pick } from './ui.mjs';
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
// choix dans un champ : liste déroulante simple (peu d'options) ou saisie avec propositions
const choisir = async (page, f, champ, motif) => { const sel = f.locator(`[data-champ="${champ}"] select`).first();
  if (await sel.count()) { const v = await sel.locator('option').evaluateAll((os, m) => { const o = os.find((x) => x.textContent.includes(m)); return o ? o.value : null; }, motif); await sel.selectOption(v); }
  else await pick(page, f.locator(`[data-champ="${champ}"] input`).first(), motif.slice(0, 5), motif);
  await page.waitForTimeout(200); };
// base fictive : vin de base VB160 (2 050 L), taille TA160 (500 L), tirage T160 (1 000 bouteilles + 200 magnums), liqueur d'expédition
// LE160 faite avec 30 L de la taille, 100 bouteilles dégorgées avec cette liqueur (lot fini LF160-A), mise en carton pour un destinataire fictif
const PREP = () => {
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c0 = d.contenants.find((c) => c.statut !== 'archive');
  [1, 2, 3, 4].forEach((i) => d.contenants.push({ ...JSON.parse(JSON.stringify(c0)), id: `c160-${i}`, nom: `Cuve T160-${i}`, volMax: 5000, statut: 'actif' }));
  const lot = (code) => ({ code, designation: code, millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: {}, crus: {} });
  const r = []; const S = (x) => { const y = opSave(d, x); r.push(y.ok ? '' : y.msg); return y; };
  S({ type: 'reprise', date: '2026-11-02', contenantId: 'c160-1', volL: 2050, kind: 'vin', lotSpec: lot('VB160') });
  S({ type: 'reprise', date: '2026-11-02', contenantId: 'c160-3', volL: 500, kind: 'vin', lotSpec: lot('TA160') });
  const P = (cid) => Object.values(replay(d).portions).find((p) => p.contenantId === cid);
  const tir = S({ type: 'tirage', date: '2026-11-10', sources: [{ portionId: P('c160-1').id, lotId: P('c160-1').lotId, volL: 1050 }], prepUses: [], lignes: [], nbBouteilles: 1200, volBouteilleL: 0.875, formats: [{ format: 'bouteille', nb: 1000, L: 0.75 }, { format: 'magnum', nb: 200, L: 1.5 }], lotSpec: { code: 'T160', designation: 'T160', millesime: '2026' } });
  const prep = S({ type: 'preparation', date: '2026-11-11', ptype: 'liqueur_exp', qualifId: 'conv', code: 'LE160', volL: 60, sourcePortionId: P('c160-3').id, sourceVolL: 30, lignes: [] });
  S({ type: 'etape', sousType: 'remuage', date: '2026-11-15', lotId: tir.op.lotId, newStade: 'sur_pointes' }); // 0.103.0-alpha.1 : seules les bouteilles sur pointes se dégorgent
  const deg = S({ type: 'degorgement', date: '2026-11-20', sourceLotId: tir.op.lotId, nb: 100, format: 'bouteille', volBouteilleL: 0.75, prepUses: [{ prepId: prep.op.prepId, volL: 1 }], lignes: [], lotFiniSpec: { code: 'LF160-A', designation: 'Brut fictif' } });
  d.habillages = [...(d.habillages || []), { id: 'hab160', type: 'carton', date: '2026-11-24', source: { type: 'fini', id: deg.op.lotFiniId }, nb: 60, nbCartons: 10, parCarton: 6, destinataire: 'Caviste Fictif 160', ref: 'DAE-160-FICTIF', code: 'EXP160' }];
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r.filter(Boolean);
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1200 }, date: '2026-11-27T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last();
  const refus = await page.evaluate(PREP); ok('0 : base fictive préparée sans refus', !refus.length, refus);
  await page.reload(); await page.waitForTimeout(1500);
  const d0 = await db(); const lotT = d0.lots.find((l) => l.code === 'T160');
  // 1. Cave : formats restants, casse sur lattes
  await page.click('#tab-cave'); await page.waitForTimeout(600);
  const st = page.locator(`[data-cave-stock="${lotT.id}"]`).first();
  ok('1 : Cave — 1 100 bouteilles sur lattes, détail par format (900 bouteilles, 200 magnums)', /1\s?100/.test(await txt(st)) && /900 × Bouteille/.test(await txt(st)) && /200 × Magnum/.test(await txt(st)), await txt(st));
  await page.locator('main button', { hasText: 'Casse sur lattes' }).first().click(); await page.waitForTimeout(600); let f = ov();
  ok('1 : formulaire « Casse sur lattes » ouvert', /Casse sur lattes/.test(await txt(f.locator('h2, [data-sheet-titre]').first())), (await txt(f)).slice(0, 200));
  await choisir(page, f, 'sourceLotId', 'T160');
  ok('1 : lot en deux formats → champ « Format des bouteilles »', (await f.locator('[data-champ="format"]').count()) === 1);
  await f.locator('[data-champ="nb"] input').fill('12');
  await f.locator('button.btn-primary:has-text("✓ Valider")').click(); await page.waitForTimeout(400);
  ok('1 : sans format → refus sous le champ « Format »', /Choisissez le format des flacons/.test(await txt(f.locator('[data-champ="format"]'))), await txt(f.locator('[data-champ="format"]')));
  await choisir(page, f, 'format', 'Bouteille (75 cL)');
  await f.locator('[data-champ="nb"] input').fill('5000');
  await f.locator('button.btn-primary:has-text("✓ Valider")').click(); await page.waitForTimeout(500);
  ok('1 : 5 000 bouteilles cassées pour 1 100 sur lattes → refus sous le champ', /plus nombreux que ceux sur lattes/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f.locator('[data-champ="nb"]')));
  await f.locator('[data-champ="nb"] input').fill('12'); await f.locator('[data-champ="motif"] input').fill('remuage');
  await f.locator('button.btn-primary:has-text("✓ Valider")').click(); await page.waitForTimeout(800);
  const d1 = await db(); const cas = d1.ops.find((o) => o.type === 'casse');
  ok('1 : casse enregistrée (12 bouteilles, format, motif)', !!cas && cas.nb === 12 && cas.format === 'bouteille' && cas.motif === 'remuage' && cas.sourceLotId === lotT.id, cas);
  ok('1 : Cave — 12 cassées, 1 088 en stock', /12/.test(await txt(page.locator(`[data-cave-cassees="${lotT.id}"]`).first())) && /1\s?088/.test(await txt(st)) && /888 × Bouteille/.test(await txt(st)), await txt(st));
  // 2. dégorgement des magnums
  await page.locator('main tr, main .card').filter({ hasText: 'T160' }).locator('button:text-is("Dégorger")').first().click(); await page.waitForTimeout(700); f = ov();
  ok('2 : dégorgement — champ « Format des bouteilles » proposé', (await f.locator('[data-champ="format"]').count()) === 1);
  await choisir(page, f, 'format', 'Magnum (1,5 L)');
  await f.locator('[data-champ="nb"] input').fill('300'); await f.locator('[data-champ="code"] input').fill('LF160-M');
  await f.locator('button.btn-primary:has-text("✓ Valider")').click(); await page.waitForTimeout(600);
  ok('2 : 300 magnums pour 200 sur lattes → refus sous le champ', /Seulement 200 flacons « Magnum/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f.locator('[data-champ="nb"]')));
  await f.locator('[data-champ="nb"] input').fill('200');
  await f.locator('button.btn-primary:has-text("✓ Valider")').click(); await page.waitForTimeout(900);
  if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(500); }
  const d2 = await db(); const degM = d2.ops.find((o) => o.type === 'degorgement' && o.format === 'magnum'); const finiM = d2.lotsFinis.find((x) => x.code === 'LF160-M');
  ok('2 : 200 magnums dégorgés : format et contenance gardés, lot fini à 1,5 L', !!degM && degM.nb === 200 && degM.volBouteilleL === 1.5 && !!finiM && finiM.volBouteilleL === 1.5 && finiM.formats[0].format === 'magnum', [degM, finiM]);
  const tirR = await page.evaluate((id) => { const R = replay(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); return R.tir[id]; }, lotT.id);
  ok('2 : rejeu — plus de magnum sur lattes, 888 bouteilles', tirR.nb === 888 && tirR.restants.magnum === 0 && tirR.restants.bouteille === 888, tirR);
  // 3. transfert au-delà du stock : refusé sous le champ
  await page.click('#tab-cuverie'); await page.waitForTimeout(400);
  await page.locator('main [role=tab]', { hasText: /^Lots$/ }).click(); await page.waitForTimeout(300);
  const row = page.locator('main tbody tr').filter({ hasText: 'TA160' }).first();
  await row.locator('[data-lot-menu]').click(); await page.waitForTimeout(300);
  await page.locator('[data-ctxmenu] [role=menuitem]', { hasText: /^\W*Transfert\s*$/ }).first().click(); await page.waitForTimeout(500); f = ov();
  await pick(page, f.getByPlaceholder('Destination…'), 'T160-4', 'Cuve T160-4');
  await f.getByLabel(/Volume repris/).first().fill('99');
  await f.locator('button.btn-primary:has-text("✓ Valider")').click(); await page.waitForTimeout(600);
  ok('3 : transfert de 99 hL pour 4,70 hL en cuve → refus sous le champ « Volume »', /Volume supérieur au stock de la cuve à cette date/.test(await txt(f.locator('[data-champ="volL"]'))) && (await db()).ops.filter((o) => o.type === 'transfert' && o.destId === 'c160-4').length === 0, await txt(f.locator('[data-champ="volL"]')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  // 4. chaîne de traçabilité depuis la taille utilisée dans la liqueur d'expédition
  await page.click('#tab-trace'); await page.waitForTimeout(600);
  const q = page.locator('[data-trace-etapes] input[aria-label="Rechercher une étape"]').first();
  if (!(await q.count())) { await page.locator('main [role=tab]').first().click(); await page.waitForTimeout(300); }
  await page.locator('input[aria-label="Rechercher une étape"]').first().fill('TA160'); await page.waitForTimeout(500);
  await page.locator('[data-trace-resultats] [data-resultat]').first().click(); await page.waitForTimeout(600);
  const ch = page.locator('[data-chaine]').first();
  ok('4 : chaîne depuis la taille : lot fini LF160-A en aval (liqueur d’expédition faite avec ce vin)', /LF160-A/.test(await txt(ch.locator('[data-etape="fini"]'))), await txt(ch.locator('[data-etape="fini"]')));
  const hab = ch.locator('[data-etape="sortie"] [data-chaine-hab]').first();
  ok('4 : expéditions : mise en carton EXP160, destinataire et n° de DAE', (await hab.count()) === 1 && /EXP160/.test(await txt(hab)) && /Caviste Fictif 160/.test(await txt(hab)) && /DAE-160-FICTIF/.test(await txt(hab)) && /Mise en carton/.test(await txt(hab)), (await hab.count()) ? await txt(hab) : '');
  await page.locator('input[aria-label="Rechercher une étape"]').first().fill('Caviste Fictif'); await page.waitForTimeout(500);
  ok('4 : recherche par destinataire : la mise en carton et son lot fini', /EXP160/.test(await txt(page.locator('[data-trace-resultats]'))) && /LF160-A/.test(await txt(page.locator('[data-trace-resultats]'))), await txt(page.locator('[data-trace-resultats]')));
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais, téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', date: '2026-11-27T10:00:00', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-cave'); await page.waitForTimeout(700);
  const b = page.locator('main button', { hasText: 'Breakage on lees' }).first();
  ok('anglais : bouton « Breakage on lees »', (await b.count()) === 1, await page.locator('main button').allInnerTexts());
  if (await b.count()) {
    { const o = page.locator('[data-saisir-tel] > summary').first(); if (await o.count()) { await o.click(); await page.waitForTimeout(300); } } await b.click(); await page.waitForTimeout(600); const f = page.locator('.overlay').last();
    await choisir(page, f, 'sourceLotId', 'T160');
    await f.locator('[data-champ="nb"] input').fill('5000');
    const v = f.locator('button:has-text("✓")').first(); if (await v.count()) await v.click(); else { await f.locator('[data-sheet-plus]').click(); }
    await page.waitForTimeout(500);
    const t = await txt(f);
    ok('anglais : refus traduit (format à choisir), aucun mot français', /Choose the bottle format/.test(t) && !/Choisissez|bouteilles|flacons|sur lattes/.test(t), t.slice(0, 600));
  }
  const w = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('téléphone : page pas plus large que l’écran', w <= 1, w);
  ok('aucune erreur dans la page (anglais)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt160 : tout passe');
process.exit(ko ? 1 : 0);
