// 0.70.0-alpha.1 : opérations par couleur de vin (pastilles du choix des opérations, menu d'une cuve filtré sur la couleur du lot,
// alerte non bloquante, catalogue) et réunion au versement (encadré « Lot obtenu en destination » : réunir en un seul lot avec un n°
// saisi, sous-lot dans une cuve vide), « Réunion en lot de cuve » plus proposée, anglais, téléphone. Données fictives.
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const PREP = () => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c0 = d.contenants.find((c) => c.type !== 'fut' && !/f[uû]t|barrique/i.test(c.typeId || ''));
  [1, 2, 3, 4].forEach((i) => d.contenants.push({ ...JSON.parse(JSON.stringify(c0)), id: `cz${i}`, nom: `Cuve t132 ${i}`, volMax: 20000 }));
  const rep = (code, cid, vol, couleur) => opSave(d, { type: 'reprise', date: '2026-11-02', contenantId: cid, volL: vol, couleur, lotSpec: { code, designation: code, millesime: '2026', type: 'vin_clair', qualifId: 'conv', cepages: { pm: 100 }, crus: {} } });
  rep('RG132', 'cz1', 900, 'rouge'); rep('BL132', 'cz2', 600, 'blanc'); const r3 = rep('BL132B', 'cz3', 100, 'blanc'); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r3.ok + ' ' + (r3.msg || ''); };
const menuLot = async (page, code) => { await page.click('#tab-cuverie'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /^Lots$/ }).click(); await page.waitForTimeout(300);
  const id = await page.evaluate((c) => (JSON.parse(localStorage.getItem('oenotrack-db-v2')).lots.find((l) => l.code === c) || {}).id, code);
  await page.locator(`main [data-lot-menu="${id}"]`).click(); await page.waitForTimeout(300); };
const transfert = async (page, ov, code, dest, vol) => { await menuLot(page, code);
  await page.locator('[data-ctxmenu] [role=menuitem]', { hasText: /^\W*Transfert\s*$/ }).first().click(); await page.waitForTimeout(500);
  const d = ov().getByPlaceholder('Destination…'); await d.click(); await d.fill(dest); await page.waitForTimeout(200);
  await ov().locator('[role=option]', { hasText: dest }).first().click(); await page.waitForTimeout(300);
  const v = ov().getByLabel(/Volume repris/).first(); if (vol || !(await v.inputValue())) await v.fill(vol || '1'); await page.waitForTimeout(900); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last();
  await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  // 1. pastilles du choix des opérations
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  const filtre = page.locator('[data-nouvelle-op-panneau] [data-ops-couleurs-filtre]');
  ok('1 : choix des opérations — pastilles « Toutes · Blanc · Rosé · Rouge » avec leurs nombres', (await filtre.count()) === 1 && (await filtre.locator('[data-ops-couleur]').count()) === 4 && /Couleur du vin/.test(await txt(filtre)));
  const coul = async () => page.locator('[data-nouvelle-op-panneau] [data-op-choix]').evaluateAll((els) => els.map((e) => e.getAttribute('data-op-couleurs') || ''));
  const tous = await coul();
  await filtre.locator('[data-ops-couleur="rouge"]').click(); await page.waitForTimeout(300); const rouges = await coul();
  ok('1 : « Rouge » → opérations des rouges et opérations communes seulement (débourbage écarté)', rouges.length < tous.length && rouges.every((c) => !c || c.split(' ').includes('rouge')) && rouges.some((c) => !c) && !(await page.locator('[data-nouvelle-op-panneau] [data-op-choix="debourbage"]').count()), [tous.length, rouges.length]);
  await page.screenshot({ path: `${SC}/shots/t132-pastilles.png` });
  await page.locator('[data-nouvelle-op-panneau] [data-nouvelle-op-recherche]').fill('débourbage'); await page.waitForTimeout(300);
  ok('1 : la recherche trouve toutes les opérations, quelle que soit la pastille', (await page.locator('[data-nouvelle-op-panneau] [data-op-choix="debourbage"]').count()) >= 1);
  await page.locator('[data-nouvelle-op-panneau] [data-nouvelle-op-recherche]').fill(''); await page.waitForTimeout(200);
  await filtre.locator('[data-ops-couleur="tous"]').click(); await page.waitForTimeout(300);
  ok('1 : « Toutes » → toutes les opérations de nouveau ; plus de « Réunion en lot de cuve » ni de « Regroupement de cuves »', (await coul()).length === tous.length && !(await page.locator('[data-nouvelle-op-panneau] [data-op-choix="lot_cuve"], [data-nouvelle-op-panneau] [data-op-choix="regroupement"]').count()));
  // 2. alerte non bloquante : débourbage sur un lot rouge
  await page.locator('[data-nouvelle-op-panneau] [data-op-choix="debourbage"]').first().click(); await page.waitForTimeout(500);
  await pick(page, ov().locator('input[role=combobox]').first(), 'Cuve t132 1', 'RG132'); await page.waitForTimeout(600);
  const al = ov().locator('[data-op-couleur-alerte]');
  ok('2 : débourbage choisi pour le lot rouge RG132 → alerte « ne correspond pas à la couleur du lot », sans blocage', (await al.count()) === 1 && /RG132/.test(await txt(al)) && /ne correspond pas à la couleur du lot/.test(await txt(al)), (await al.count()) ? await txt(al) : '');
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); for (let i = 0; i < 2 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
  // 3. menu d'un lot rouge filtré sur sa couleur
  await menuLot(page, 'RG132'); const m = page.locator('[data-ctxmenu]');
  const n0 = await m.locator('[role=menuitem]').count(); const autres = m.locator('[data-ops-autres-couleurs]');
  ok('3 : menu du lot rouge — « Opérations des autres couleurs (n)… » proposé, débourbage absent', (await autres.count()) === 1 && /Opérations des autres couleurs \(\d+\)/.test(await txt(autres)) && !(await m.locator('[role=menuitem]', { hasText: /^\W*Débourbage\s*$/ }).count()));
  await autres.click(); await page.waitForTimeout(300);
  ok('3 : … un clic les montre toutes', (await m.locator('[role=menuitem]').count()) > n0 && !(await m.locator('[data-ops-autres-couleurs]').count()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 4. transfert vers une cuve occupée : réunir en un seul lot, n° saisi
  await transfert(page, ov, 'BL132B', 'Cuve t132 2');
  const box = ov().locator('[data-reunion-cuve]'); const cand = box.locator('[data-reunion-cand="cz2"]');
  ok('4 : transfert vers une cuve occupée — encadré « Lot obtenu en destination », « Réunir en un seul lot » coché, n° proposé (LC26-…)', (await box.count()) === 1 && /Lot obtenu en destination/.test(await txt(box)) && (await cand.getAttribute('data-reunion-coche')) === '1' && /Réunir en un seul lot/.test(await txt(cand)) && /^LC26-\d\d$/.test(await cand.locator('[data-reunion-code]').getAttribute('placeholder')), (await box.count()) ? await txt(box) : await txt(ov()));
  ok('4 : … aide (règle « Lots de cuve », modifiable pour ce lot seulement), pas d’avertissement « contient déjà un autre lot »', /modifiable pour ce lot seulement/.test(await txt(box)) && !/contient déjà un autre lot/.test(await txt(ov())));
  await cand.locator('[data-reunion-code]').fill('BL-REUNI-132'); await page.waitForTimeout(700);
  await page.screenshot({ path: `${SC}/shots/t132-reunion.png` });
  await ov().locator('.sheet-f button.btn-primary').last().click(); await page.waitForTimeout(800); let d = await db();
  const tr = d.ops.filter((o) => o.type === 'transfert' && o.destId === 'cz2').pop(); const mel = d.ops.find((o) => o.cuveAuto && tr && o.cuveAuto.origineId === tr.id);
  const lotR = mel && d.lots.find((l) => l.id === mel.lotId);
  ok('4 : enregistré — un seul lot dans la cuve, n° saisi BL-REUNI-132 (trace « manuel »), choix gardé avec le transfert', !!mel && mel.sousType === 'lot_cuve' && lotR && lotR.code === 'BL-REUNI-132' && tr.reunion && tr.reunion.cuves.cz2.code === 'BL-REUNI-132', { tr: tr && tr.reunion, lot: lotR && lotR.code });
  // 5. transfert vers une cuve vide : sous-lot sur demande
  await transfert(page, ov, 'RG132', 'Cuve t132 4', '2');
  const c4 = ov().locator('[data-reunion-cand="cz4"]');
  ok('5 : cuve vide — « Créer un sous-lot (nouveau n°) » proposé, décoché (même lot par défaut)', (await c4.count()) === 1 && (await c4.getAttribute('data-reunion-mode')) === 'sous_lot' && (await c4.getAttribute('data-reunion-coche')) === '0' && /Créer un sous-lot/.test(await txt(c4)) && !(await c4.locator('[data-reunion-code]').count()));
  await c4.locator('input[type=checkbox]').check(); await page.waitForTimeout(700);
  ok('5 : … coché → n° du sous-lot proposé', (await c4.locator('[data-reunion-code]').count()) === 1 && /^LC26-\d\d$/.test(await c4.locator('[data-reunion-code]').getAttribute('placeholder')));
  await ov().locator('.sheet-f button.btn-primary').last().click(); await page.waitForTimeout(800); d = await db();
  const tr2 = d.ops.filter((o) => o.type === 'transfert' && o.destId === 'cz4').pop(); const sl = d.ops.find((o) => o.cuveAuto && tr2 && o.cuveAuto.origineId === tr2.id);
  ok('5 : enregistré — sous-lot créé (nouveau lot, source RG132 tracée), RG132 reste dans sa cuve', !!sl && sl.cuveAuto.mode === 'sous_lot' && /^LC26-\d\d$/.test((d.lots.find((l) => l.id === sl.lotId) || {}).code || '') && d.lots.some((l) => l.code === 'RG132'), sl);
  // 6. catalogue des opérations
  await page.click('#tab-ops'); await page.waitForTimeout(300); for (let i = 0; i < 2 && (await page.locator('[data-nouvelle-op-panneau]').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  await page.locator('main [role=tab]', { hasText: /Catalogue des opérations/ }).first().click(); await page.waitForTimeout(500);
  const cf = page.locator('main [data-ops-couleurs-filtre]');
  ok('6 : catalogue — pastilles de couleur et couleurs de chaque opération (« Toutes couleurs », « Rosé · Rouge »…)', (await cf.count()) === 1 && (await page.locator('main [data-op-couleurs-texte=""]').count()) > 5 && /Toutes couleurs/.test(await txt(page.locator('main'))));
  await cf.locator('[data-ops-couleur="blanc"]').click(); await page.waitForTimeout(300);
  const tb = await page.locator('main [data-op-couleurs-texte]').evaluateAll((els) => els.map((e) => e.getAttribute('data-op-couleurs-texte')));
  ok('6 : … « Blanc » → opérations des blancs et communes seulement', tb.length > 0 && tb.every((c) => !c || c.split(' ').includes('blanc')), tb.slice(0, 10));
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais, téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-ops'); await page.waitForTimeout(600);
  const t = await txt(page.locator('[data-ops-couleurs-filtre]').first());
  ok('anglais, téléphone : pastilles traduites (Wine colour, All, White, Rosé, Red), sans débordement', /Wine colour/.test(t) && /All/.test(t) && /White/.test(t) && /Red/.test(t) && (await largeur(page)) <= 390, t);
  await page.screenshot({ path: `${SC}/shots/t132-en-tel.png` });
  ok('anglais : aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t132)');
process.exitCode = ko ? 1 : 0;
