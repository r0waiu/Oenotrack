// 0.102.0-alpha.1 (audit des opérations, lot 4) : plusieurs mouvements dans le formulaire d'un soutirage (« ＋ Plusieurs destinations… »,
// répartition d'office, « ⤒ », pertes par mouvement), lies récupérées dans une cuve (reprise liée, lot de lies), ligne du groupe au
// journal et « Corriger le groupe », opération liée en consultation, filtration avec destination (transfert lié, réunion au versement),
// assemblage réparti dans une autre cuve, sélection de la Cuverie (« vers ces contenants », « depuis ces contenants »), anglais au
// téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// contenu de chaque contenant : { nom: [{ code, type, vol }] }
const cuves = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const o = {}; Object.values(R.portions).forEach((p) => { if (p.vol > 0.005) { const n = d.contenants.find((c) => c.id === p.contenantId).nom; (o[n] = o[n] || []).push({ code: R.lots[p.lotId].code, type: R.lots[p.lotId].type, vol: Math.round(p.vol * 100) / 100 }); } }); return o; });
const vol = (C, nom) => Math.round(((C[nom] || []).reduce((s, x) => s + x.vol, 0)) * 100) / 100;
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
// la première proposition après la saisie du nom (en anglais, le nom affiché du contenant est traduit)
const choisir = async (page, input, nom) => { await input.click(); await input.fill(nom); await page.waitForTimeout(200); await input.locator('xpath=..').locator('[role=option]').first().click(); await page.waitForTimeout(300); };
const hl = (s) => Number(String(s).replace(/\s/g, '').replace(',', '.')) * 100; // champ en hL → litres
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 } });
  const ov = () => page.locator('.overlay').last();
  const C0 = await cuves(page); const v03 = vol(C0, 'Cuve 03');
  ok('jeu d’exemple : Cuve 03 occupée par un seul lot, Fût 02, Bac D1 et Bac D2 vides', v03 > 1500 && (C0['Cuve 03'] || []).length === 1 && !C0['Fût 02'] && !C0['Bac D1'] && !C0['Bac D2'], C0);
  // 1. soutirage de la Cuve 03 vers trois contenants
  await ouvrirOp(page, 'soutirage'); let f = ov();
  await choisir(page, f.locator('[data-champ="portionId"] input').first(), 'Cuve 03');
  await choisir(page, f.locator('[data-champ="destId"] input').first(), 'Fût 02');
  ok('1 : sous le premier mouvement — « ＋ Autre destination », « ＋ Autre source », « ＋ Autre mouvement », « ＋ Plusieurs destinations… », « ＋ Plusieurs sources… »', (await f.locator('[data-mouv-ajouter="source"]').count()) === 1 && (await f.locator('[data-mouv-ajouter="dest"]').count()) === 1 && (await f.locator('[data-mouv-ajouter="serie"]').count()) === 1 && (await f.locator('[data-mouv-plusieurs="vers"]').count()) === 1 && (await f.locator('[data-mouv-plusieurs="depuis"]').count()) === 1, await txt(f.locator('[data-mouvs]')).catch(() => ''));
  await f.locator('[data-mouv-plusieurs="vers"]').click(); await page.waitForTimeout(500);
  let s = ov(); ok('1 : « Contenants de destination » — la source et la destination déjà choisie ne sont pas proposées', /Contenants de destination/.test(await txt(s)) && (await s.locator('[data-mouv-cont]', { hasText: 'Bac D1' }).count()) === 1 && !(await s.locator('[data-mouv-cont]', { hasText: /^\s*Cuve 03\b/ }).count()) && !(await s.locator('[data-mouv-cont]', { hasText: /^\s*Fût 02\b/ }).count()), (await txt(s)).slice(0, 400));
  await s.locator('[data-mouv-cont]', { hasText: 'Bac D1' }).locator('input').check(); await s.locator('[data-mouv-cont]', { hasText: 'Bac D2' }).locator('input').check();
  await s.locator('[data-mouv-conts-ok]').click(); await page.waitForTimeout(600); f = ov();
  const p0 = hl(await f.locator('[data-champ="volL"] input').first().inputValue()); const a0 = hl(await f.locator('[data-mouv-vol="0"]').inputValue()); const a1 = await f.locator('[data-mouv-vol="1"]').inputValue();
  ok('1 : deux lignes depuis la même source (Cuve 03) ; volumes répartis d’office — le fût est rempli (2,28 hL), le Bac D1 reçoit le reste de la cuve, rien pour le Bac D2', (await f.locator('[data-mouv]').count()) === 2 && Math.abs(p0 - 228) < 0.01 && Math.abs(p0 + a0 - v03) < 0.01 && a1 === '' && /Cuve 03/.test(await txt(f.locator('[data-mouv="0"]'))) && /Cuve 03/.test(await txt(f.locator('[data-mouv="1"]'))), [p0, a0, a1, v03, await txt(f.locator('[data-mouvs-table]')).catch(() => '')]);
  await f.locator('[data-mouv-vol="0"]').fill('10'); await page.waitForTimeout(300); await f.locator('[data-mouv-plein="1"]').click(); await page.waitForTimeout(400);
  const b1 = hl(await f.locator('[data-mouv-vol="1"]').inputValue());
  ok('1 : 10 hL saisis pour le Bac D1 puis « ⤒ » sur le Bac D2 : il reçoit ce qui reste de la cuve ; total de la saisie = contenu de la cuve', Math.abs(p0 + 1000 + b1 - v03) < 0.01 && new RegExp(String((v03 / 100).toFixed(2)).replace('.', ',')).test(await txt(f.locator('[data-mouvs-total]'))), [b1, await txt(f.locator('[data-mouvs-total]')).catch(() => '')]);
  // lies du dernier mouvement, gardées dans la cuve soutirée
  await f.locator('[data-mouv-perte="1:0"]').fill('0,3'); await page.waitForTimeout(300);
  const opts = await f.locator('[data-perte-recup="0"] option').allInnerTexts();
  ok('1 : devenir de la perte — « Perte : quitte la cave » ou « Récupérer dans … » ; les contenants de destination du vin ne sont pas proposés, la cuve soutirée oui', /Perte : quitte la cave/.test(opts[0]) && opts.some((o) => /Récupérer dans Cuve 03/.test(o)) && !opts.some((o) => /Fût 02|Bac D1|Bac D2/.test(o)), opts.slice(0, 8));
  await f.locator('[data-perte-recup="0"]').selectOption({ label: opts.find((o) => /Récupérer dans Cuve 03/.test(o)) }); await page.waitForTimeout(1300);
  const ap = await txt(f.locator('[data-lies-apercu]')).catch(() => '');
  ok('1 : aperçu « Enregistré avec cette opération » — 30,0 L de lies récupérés dans Cuve 03, nouveau lot de lies ; « 3 mouvements seront enregistrés, un par ligne. » ; bouton « ✓ Valider (3) »', /Enregistré avec cette opération/.test(ap) && /lies récupérés dans Cuve 03/.test(ap) && /nouveau lot de lies LI/.test(ap) && /3 mouvements seront enregistrés, un par ligne\./.test(await txt(f)) && /Valider \(3\)/.test(await txt(f.locator('.sheet-f'))), [ap, await txt(f.locator('.sheet-f'))]);
  await page.screenshot({ path: SC + '/shots/t175-1-mouvements.png' });
  await valider(f); await page.waitForTimeout(1500);
  { const d = await db(page); const g = d.ops.filter((o) => o.groupe && o.groupe.action === 'mouv:soutirage'); const L = d.ops.filter((o) => o.lie); const C = await cuves(page);
    ok('1 : enregistré — trois soutirages réunis (action « mouv:soutirage »), une reprise liée « lies récupérées » ; Fût 02 plein, Bac D1 10 hL, Bac D2 le reste moins 30 L, 30 L de lies (lot de type « lies ») dans la Cuve 03', (await page.locator('.overlay').count()) === 0 && g.length === 3 && g.every((o) => o.type === 'soutirage' && o.groupe.nb === 3) && L.length === 1 && L[0].type === 'reprise' && L[0].sousType === 'lies_recup' && L[0].lie.pour === 'lies' && L[0].volL === 30
      && vol(C, 'Fût 02') === 228 && vol(C, 'Bac D1') === 1000 && Math.abs(vol(C, 'Bac D2') - (b1 - 30)) < 0.01 && (C['Cuve 03'] || []).length === 1 && C['Cuve 03'][0].type === 'lies' && C['Cuve 03'][0].vol === 30 && /^LI\d\d-\d\d$/.test(C['Cuve 03'][0].code), [g.length, L.map((o) => [o.type, o.sousType, o.volL]), C['Cuve 03'], C['Fût 02'], C['Bac D1'], C['Bac D2'], await txt(ov()).catch(() => '')]); }
  // 2. journal : ligne du groupe, pastille « ↳ liée », correction du groupe
  const lg = page.locator('main tr[data-journal-groupe]').first(); const tg = await txt(lg);
  ok('2 : journal — une ligne pour le groupe (« Soutirage », 3 opérations) ; la reprise des lies porte la pastille « ↳ liée », « Voir » au lieu de « Modifier », pas de suppression', /Soutirage/.test(tg) && /3 opération/.test(tg) && (await page.locator('main tr:has([data-op-liee-chip])').count()) === 1 && /Voir/.test(await txt(page.locator('main tr:has([data-op-liee-chip])').first())) && !/Modifier/.test(await txt(page.locator('main tr:has([data-op-liee-chip])').first())), [tg.slice(0, 300), await txt(page.locator('main tr:has([data-op-liee-chip])').first()).catch(() => '')]);
  await page.locator('main tr:has([data-op-liee-chip])').first().locator('button', { hasText: 'Voir' }).click(); await page.waitForTimeout(700); f = ov();
  ok('2 : opération liée ouverte en consultation — « Opération créée par une autre », lien vers le soutirage d’origine, aucun bouton « Valider »', (await f.locator('[data-op-liee]').count()) === 1 && /Opération créée par une autre/.test(await txt(f.locator('[data-op-liee]'))) && /Lies récupérées par « Soutirage »/.test(await txt(f.locator('[data-op-liee]'))) && (await f.locator('[data-op-liee-ouvrir]').count()) === 1 && !/Valider|Planifier/.test(await txt(f.locator('.sheet-f'))), [await txt(f.locator('[data-op-liee]')).catch(() => ''), await txt(f.locator('.sheet-f')).catch(() => '')]);
  await fermer(page);
  await lg.locator('[data-groupe-corriger]').click(); await page.waitForTimeout(900); f = ov();
  ok('2 : « ✎ Corriger le groupe » rouvre le formulaire du soutirage avec ses trois mouvements (volumes et pertes repris)', (await f.locator('[data-mouv]').count()) === 2 && Math.abs(hl(await f.locator('[data-champ="volL"] input').first().inputValue()) - 228) < 0.01 && Math.abs(hl(await f.locator('[data-mouv-vol="0"]').inputValue()) - 1000) < 0.01 && Math.abs(hl(await f.locator('[data-mouv-vol="1"]').inputValue()) - b1) < 0.01, [await f.locator('[data-mouv]').count(), await f.locator('[data-mouv-vol="0"]').inputValue().catch(() => '')]);
  await f.locator('[data-mouv-vol="0"]').fill('9'); await page.waitForTimeout(900); await valider(f); await page.waitForTimeout(1500);
  { const d = await db(page); const C = await cuves(page); const g = d.ops.filter((o) => o.groupe && o.groupe.action === 'mouv:soutirage');
    ok('2 : groupe corrigé — Bac D1 à 9 hL, 1 hL de vin resté dans la Cuve 03 avec ses lies ; toujours trois soutirages et une reprise liée', (await page.locator('.overlay').count()) === 0 && g.length === 3 && d.ops.filter((o) => o.lie).length === 1 && vol(C, 'Bac D1') === 900 && (C['Cuve 03'] || []).length === 2 && Math.abs(vol(C, 'Cuve 03') - 130) < 0.01, [g.length, C['Cuve 03'], C['Bac D1'], await txt(ov()).catch(() => '')]); }
  // 3. filtration avec destination
  const C3 = await cuves(page); const v05 = vol(C3, 'Cuve 05');
  await ouvrirOp(page, 'filtration'); f = ov();
  await choisir(page, f.locator('[data-champ="portionId"] input').first(), 'Cuve 05');
  const od = await f.locator('[data-envoi-dest] option').allInnerTexts();
  ok('3 : filtration — « Destination » facultative : « Le vin reste dans son contenant » par défaut, la cuve filtrée n’est pas proposée', (await f.locator('[data-envoi]').count()) === 1 && /Le vin reste dans son contenant/.test(od[0]) && !od.some((o) => /^Cuve 05\b/.test(o)) && od.some((o) => /^Bac D2\b/.test(o)), od.slice(0, 6));
  await f.locator('[data-envoi-dest]').selectOption({ label: od.find((o) => /^Bac D2\b/.test(o)) }); await page.waitForTimeout(400);
  await f.locator('[data-envoi-vol] input, input[data-envoi-vol]').first().fill('5'); await page.waitForTimeout(1300);
  const apf = await txt(f.locator('[data-lies-apercu]')).catch(() => '');
  ok('3 : … aperçu « 5,00 hL envoyés dans Bac D2 après l’opération (transfert lié) » ; cuve occupée par un autre lot : réunion au versement proposée', /5,00 hL envoyés dans Bac D2 après l’opération \(transfert lié\)/.test(apf) && (await f.locator('[data-reunion-cuve]').count()) === 1, [apf, await f.locator('[data-reunion-cuve]').count()]);
  await page.screenshot({ path: SC + '/shots/t175-3-filtration.png' });
  await valider(f); await page.waitForTimeout(1500);
  { const d = await db(page); const C = await cuves(page); const fi = d.ops.filter((o) => o.type === 'filtration' && o.envoi).pop(); const L = fi ? d.ops.filter((o) => o.lie && o.lie.origineId === fi.id) : [];
    ok('3 : enregistré — la filtration garde sa destination, un transfert lié de 500 L ; Cuve 05 diminuée de 500 L, Bac D2 réuni en un seul lot', (await page.locator('.overlay').count()) === 0 && !!fi && fi.envoi.volL === 500 && L.length === 1 && L[0].type === 'transfert' && L[0].lie.pour === 'destination' && Math.abs(vol(C, 'Cuve 05') - (v05 - 500)) < 0.01 && (C['Bac D2'] || []).length === 1 && Math.abs(vol(C, 'Bac D2') - (vol(C3, 'Bac D2') + 500)) < 0.01, [fi && fi.envoi, L.length, C['Cuve 05'], C['Bac D2'], await txt(ov()).catch(() => '')]); }
  // 4. assemblage réparti dans une autre cuve
  const C4 = await cuves(page);
  await ouvrirOp(page, 'assemblage'); f = ov(); const S = f.locator('[data-source]');
  await choisir(page, S.nth(0).locator('input').first(), 'Cuve 10'); await S.nth(0).locator('input').nth(1).fill('20');
  await choisir(page, S.nth(1).locator('input').first(), 'Cuve 06'); await S.nth(1).locator('input').nth(1).fill('4,8');
  await choisir(page, f.locator('[data-champ="destId"] input').first(), 'Cuve 02');
  await f.locator('[data-repartition-ajouter]').click(); await page.waitForTimeout(300);
  await choisir(page, f.locator('[data-repartition-ligne="0"] input').first(), 'Bac D1'); await f.locator('[data-repartition-vol="0"]').fill('30'); await page.waitForTimeout(700); await valider(f); await page.waitForTimeout(900);
  ok('4 : assemblage — volume réparti au-delà du volume assemblé : refusé sous la ligne, rien d’enregistré', (await page.locator('.overlay').count()) >= 1 && /dépasse/.test(await txt(ov())) && (await ov().locator('[data-repartition-ligne="0"] .champ-erreur, [data-champ^="repartition"] .champ-erreur, [data-sheet-erreur]').count()) >= 1, (await txt(ov())).slice(-500));
  f = ov(); await f.locator('[data-repartition-vol="0"]').fill('10'); await page.waitForTimeout(1300);
  const apa = await txt(f.locator('[data-lies-apercu]')).catch(() => ''); const rr = await txt(f.locator('[data-repartition-reste]')).catch(() => '');
  ok('4 : … 10 hL répartis dans le Bac D1 : aperçu du transfert lié, reste de la cuve d’assemblage affiché (14,80 hL)', /10,00 hL répartis dans Bac D1 \(transfert lié\)/.test(apa) && /14,80/.test(rr), [apa, rr]);
  await page.screenshot({ path: SC + '/shots/t175-4-assemblage.png' });
  await valider(f); await page.waitForTimeout(1500);
  { const d = await db(page); const C = await cuves(page); const as = d.ops.filter((o) => o.type === 'assemblage' && Array.isArray(o.repartition) && o.repartition.length).pop(); const L = as ? d.ops.filter((o) => o.lie && o.lie.origineId === as.id) : []; const code = as ? d.lots.find((l) => l.id === as.lotId).code : '';
    ok('4 : enregistré — le lot d’assemblage est dans la Cuve 02 (14,80 hL de plus) et dans le Bac D1 (10 hL de plus), par un transfert lié', (await page.locator('.overlay').count()) === 0 && !!as && L.length === 1 && L[0].lie.pour === 'repartition' && L[0].volL === 1000 && Math.abs(vol(C, 'Cuve 02') - (vol(C4, 'Cuve 02') + 1480)) < 0.01 && Math.abs(vol(C, 'Bac D1') - (vol(C4, 'Bac D1') + 1000)) < 0.01 && Math.abs(vol(C, 'Cuve 10') - (vol(C4, 'Cuve 10') - 2000)) < 0.01, [as && as.repartition, L.length, code, C['Cuve 02'], C['Bac D1'], await txt(ov()).catch(() => '')]); }
  await fermer(page);
  // 5. sélection de la Cuverie : « vers ces contenants », « depuis ces contenants »
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Cuverie d’Épernay' }).click(); await page.waitForTimeout(400);
  await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300);
  const E = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const L = d.contenants.filter((c) => c.siteId === 'site1' && c.statut !== 'archive'); return { vides: L.filter((c) => !(R.contVol[c.id] > 0.5)).map((c) => c.nom), pleins: L.filter((c) => Object.values(R.portions).filter((p) => p.contenantId === c.id && p.vol > 0.5).length === 1 && R.contVol[c.id] > 300).map((c) => ({ nom: c.nom, vol: R.contVol[c.id] })) }; });
  ok('5 : Épernay — au moins quatre contenants occupés par un seul lot', E.pleins.length >= 4, E);
  const [q1, q2, q3, q4] = E.pleins; const cliquer = async (L) => { for (const c of L) { await page.locator('.pitem', { hasText: c.nom }).first().click(); await page.waitForTimeout(200); } };
  await page.locator('button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300); await cliquer([q1, q2]);
  await page.locator('[data-selbar-autres]').click(); await page.waitForTimeout(300);
  ok('5 : « ⋯ Autres opérations » — « Transfert vers ces contenants (mise en fût, relogement) » et « Soutirage de ces contenants vers une cuve »', (await page.locator('[data-selbar-op="mouv-vers"]').count()) === 1 && (await page.locator('[data-selbar-op="mouv-depuis"]').count()) === 1 && /Transfert vers ces contenants \(mise en fût, relogement\)/.test(await txt(page.locator('[data-selbar-op="mouv-vers"]'))) && /Soutirage de ces contenants vers une cuve/.test(await txt(page.locator('[data-selbar-op="mouv-depuis"]'))), await txt(page.locator('[data-selbar-op="mouv-vers"]')).catch(() => ''));
  await page.locator('[data-selbar-op="mouv-vers"]').click(); await page.waitForTimeout(800); f = ov();
  ok('5 : … « vers ces contenants » ouvre le transfert : premier contenant en destination, le second en ligne (même source, à choisir)', /Transfert/.test((await txt(f)).slice(0, 80)) && (await f.locator('[data-champ="destId"] input').first().inputValue()).includes(q1.nom) && (await f.locator('[data-mouv]').count()) === 1 && /même source/.test(await txt(f.locator('[data-mouv="0"]'))) && ((await txt(f.locator('[data-mouv="0"]'))) + (await f.locator('[data-mouv="0"] input').evaluateAll((L) => L.map((x) => x.value).join(' ')))).includes(q2.nom), [(await txt(f)).slice(0, 200), await f.locator('[data-champ="destId"] input').first().inputValue().catch(() => ''), await txt(f.locator('[data-mouvs]')).catch(() => ''), await f.locator('[data-mouv="0"] input').evaluateAll((L) => L.map((x) => x.value)).catch(() => '')]);
  await fermer(page);
  if (await page.locator('[data-selbar]').count()) await cliquer([q1, q2]); else { await page.locator('button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300); }
  await cliquer([q3, q4]);
  await page.locator('[data-selbar-autres]').click(); await page.waitForTimeout(300); await page.locator('[data-selbar-op="mouv-depuis"]').click(); await page.waitForTimeout(800); f = ov();
  ok('5 : … « depuis ces contenants » ouvre le soutirage : premier contenant en source avec tout son volume, le second en ligne « même destination » avec le sien', /Soutirage/.test((await txt(f)).slice(0, 80)) && Math.abs(hl(await f.locator('[data-champ="volL"] input').first().inputValue()) - q3.vol) < 0.01 && (await f.locator('[data-mouv]').count()) === 1 && /même destination/.test(await txt(f.locator('[data-mouv="0"]'))) && Math.abs(hl(await f.locator('[data-mouv-vol="0"]').inputValue()) - q4.vol) < 0.01, [(await txt(f)).slice(0, 200), await f.locator('[data-champ="volL"] input').first().inputValue().catch(() => ''), await txt(f.locator('[data-mouvs]')).catch(() => '')]);
  await page.screenshot({ path: SC + '/shots/t175-5-selection.png' });
  await fermer(page);
  ok('aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
{ // anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  const ov = () => page.locator('.overlay').last();
  await ouvrirOp(page, 'soutirage'); let f = ov();
  await choisir(page, f.locator('[data-champ="portionId"] input').first(), 'Cuve 03');
  await choisir(page, f.locator('[data-champ="destId"] input').first(), 'Fût 02');
  await f.locator('[data-mouv-ajouter="source"]').click(); await page.waitForTimeout(400);
  const t = await txt(f.locator('[data-mouvs]'));
  ok('6 : anglais au téléphone — « Other movements », « ＋ Other destination », « ＋ Other source », aucun mot français', /Other movements/i.test(t) && /Other destination/i.test(t) && /Other source/i.test(t) && !/Autres mouvements|Autre destination|même source|Plusieurs|chaque contenant|mouvement/i.test(t), t.slice(0, 700));
  ok('6 : … « 2 movements will be recorded », page sans défilement horizontal', /2 movements will be (recorded|saved)/i.test(await txt(f)) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), (await txt(f)).slice(-500));
  await page.screenshot({ path: SC + '/shots/t175-6-anglais.png' });
  await fermer(page);
  await ouvrirOp(page, 'filtration'); f = ov();
  const te = await txt(f.locator('[data-envoi]'));
  ok('6 : … filtration — « Destination », « The wine stays in its vessel » : aucun mot français', /Destination/.test(te) && /stays in its/i.test(te) && !/Le vin reste|Volume envoyé|contenant/i.test(te), te);
  await fermer(page);
  ok('anglais : aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `t175 : ${ko} ÉCHEC(S)` : 't175 : TOUT PASSE'); process.exit(ko ? 1 : 0);
