// 0.74.0-alpha.4 : plan de la cuverie — défilement à la molette chaîné vers la page aux bords du plan ; saisie groupée « Changement
// de stade » sur 1 cuve + 10 fûts : une ligne par lot qui liste tous les contenants sélectionnés, fenêtre fermée après « ✓ Valider »,
// contenants dans le récapitulatif du groupe et le journal ; anglais
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// prépare 1 cuve (lot T139-A) et 10 fûts (lot réparti T139-B) au Chai de Vertus, posés sous les contenants existants
const preparer = async (page) => {
  const r = await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('oenotrack-db-v2'));
    const fut = b.contenants.find((c) => c.type === 'fut' && c.statut !== 'archive'); const cuve = b.contenants.find((c) => c.type === 'cuve' && c.statut !== 'archive');
    const yMax = Math.max(...b.contenants.filter((c) => c.siteId === 'site2').map((c) => (c.y || 0) + 140));
    const nv = [{ ...cuve, id: 'c139-cuve', nom: 'Cuve 139', siteId: 'site2', x: 20, y: yMax, zoneId: undefined }];
    for (let i = 1; i <= 10; i += 1) nv.push({ ...fut, id: `c139-f${i}`, nom: `Fût 139-${String(i).padStart(2, '0')}`, siteId: 'site2', x: 20 + ((i - 1) % 5) * 130, y: yMax + 160 + Math.floor((i - 1) / 5) * 140, zoneId: undefined });
    b.contenants.push(...nv);
    const ls = (code) => ({ code, designation: code, millesime: '2025', type: 'vin_reserve', qualifId: 'conv', cepages: {}, crus: {} });
    const sp = (cid, code, volL) => ({ type: 'reprise', sousType: 'entree_vin', date: '2026-11-10', contenantId: cid, volL, apporteurId: (b.apporteurs[0] || {}).id, lotSpec: ls(code) });
    const a = repriseMultiSave(b, sp('c139-cuve', 'T139-A', 4000), [], false, {});
    const f = repriseMultiSave(b, sp('c139-f1', 'T139-B', 225), Array.from({ length: 9 }, (_, i) => ({ contenantId: `c139-f${i + 2}`, volL: 225 })), false, {});
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return [a.ok, a.msg, f.ok, f.msg];
  });
  await page.reload(); await page.waitForTimeout(1200); return r;
};
const vertus = async (page) => {
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Chai de Vertus' }).click(); await page.waitForTimeout(400);
  await page.locator('main [role=tab]', { hasText: /^(Plan de cave|Cellar plan)$/ }).first().click(); await page.waitForTimeout(400);
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 800 }, date: '2026-11-21T10:00:00' });
  const prep = await preparer(page);
  ok('préparation : 1 cuve (T139-A) et 10 fûts d’un même lot (T139-B)', prep[0] && prep[2], prep.join(' | '));
  await vertus(page);
  // 1. défilement chaîné : plan agrandi (zoom 160 %), plus haut que sa zone
  for (let i = 0; i < 12; i += 1) await page.locator('main button[aria-label="Zoom avant"]').first().click();
  await page.waitForTimeout(300);
  const wrap = page.locator('.planwrap').first();
  const m = await wrap.evaluate((el) => ({ sh: el.scrollHeight, ch: el.clientHeight, ob: getComputedStyle(el).overscrollBehaviorY, ox: getComputedStyle(el).overscrollBehaviorX }));
  ok('1 : plan plus haut que sa zone (défilement propre) ; vertical chaîné, horizontal retenu', m.sh > m.ch + 100 && m.ob === 'auto' && m.ox === 'contain', JSON.stringify(m));
  // plan placé dans l'écran, page défilable
  await wrap.evaluate((el) => { el.scrollTop = 0; el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -40); });
  await page.waitForTimeout(200);
  const bx = await wrap.boundingBox(); const cx = bx.x + bx.width / 2; const cy = bx.y + Math.min(bx.height / 2, 200);
  await page.mouse.move(cx, cy);
  const etat = () => page.evaluate(() => ({ plan: document.querySelector('.planwrap').scrollTop, max: document.querySelector('.planwrap').scrollHeight - document.querySelector('.planwrap').clientHeight, page: (document.scrollingElement || document.documentElement).scrollTop }));
  let e0 = await etat();
  await page.mouse.wheel(0, 120); await page.waitForTimeout(400);
  let e1 = await etat();
  ok('1 : au milieu du plan, la molette fait défiler le plan, pas la page', e1.plan > e0.plan + 50 && Math.abs(e1.page - e0.page) < 2, JSON.stringify([e0, e1]));
  // au bord du bas : la suite du mouvement fait défiler la page dans le même sens (page placée pour pouvoir encore descendre :
  // haut du plan aux deux tiers de l'écran, souris sur la partie visible du plan)
  const placer = async () => { await page.evaluate(() => { const el = document.querySelector('.planwrap'); const se = document.scrollingElement || document.documentElement; se.scrollTop += el.getBoundingClientRect().top - window.innerHeight * 0.6; }); await page.waitForTimeout(150); const b = await wrap.boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + 40); };
  await wrap.evaluate((el) => { el.scrollTop = el.scrollHeight; }); await placer();
  e0 = await etat();
  await page.mouse.wheel(0, 150); await page.waitForTimeout(400);
  e1 = await etat();
  ok('1 : en bas du plan, la molette vers le bas fait défiler la page (le plan reste en bas)', e1.page > e0.page + 50 && Math.abs(e1.plan - e0.max) < 2, JSON.stringify([e0, e1]));
  // près du bord : le plan finit sa course, le reste va à la page
  await wrap.evaluate((el) => { el.scrollTop = el.scrollHeight - el.clientHeight - 40; }); await page.waitForTimeout(150);
  await placer();
  e0 = await etat(); await page.mouse.wheel(0, 140); await page.waitForTimeout(400); e1 = await etat();
  ok('1 : à 40 px du bas, le plan finit sa course et le reste fait défiler la page', Math.abs(e1.plan - e1.max) < 2 && e1.page > e0.page + 50, JSON.stringify([e0, e1]));
  // au bord du haut : la molette vers le haut fait remonter la page
  await wrap.evaluate((el) => { el.scrollTop = 0; }); await page.waitForTimeout(150);
  const bx3 = await wrap.boundingBox(); await page.mouse.move(bx3.x + bx3.width / 2, Math.max(bx3.y + 30, 60));
  e0 = await etat(); await page.mouse.wheel(0, -150); await page.waitForTimeout(400); e1 = await etat();
  ok('1 : en haut du plan, la molette vers le haut fait remonter la page', e0.page > 10 && e1.page < e0.page - 50 && e1.plan === 0, JSON.stringify([e0, e1]));
  // Ctrl + molette : laissé au navigateur (zoom), rien ne défile
  await page.locator('main button', { hasText: 'Ajuster' }).first().click(); await page.waitForTimeout(300);

  // 2. saisie groupée « Changement de stade » : 1 cuve + 10 fûts
  await page.locator('main button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300);
  await page.locator('.pitem', { hasText: 'Cuve 139' }).first().click(); await page.waitForTimeout(100);
  for (let i = 1; i <= 10; i += 1) { await page.locator('.pitem', { hasText: `Fût 139-${String(i).padStart(2, '0')}` }).first().click(); await page.waitForTimeout(60); }
  ok('2 : 11 contenants sélectionnés', /11 cuve\(s\) sélectionnée\(s\)/.test(await txt(page.locator('[data-selbar]'))), await txt(page.locator('[data-selbar]')));
  await page.locator('[data-selbar] button', { hasText: 'Changement de stade' }).click(); await page.waitForTimeout(600);
  let f = ov(page);
  const lignes = f.locator('[data-groupe-lignes] tbody tr');
  const d0 = await db(page); const lotB = d0.lots.find((x) => x.code === 'T139-B'); const lotA = d0.lots.find((x) => x.code === 'T139-A');
  const contsB = await f.locator(`[data-groupe-conts="${lotB.id}"] [data-groupe-cont]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-groupe-cont')));
  ok('2 : une ligne par lot (2), la ligne du lot des fûts liste les 10 fûts (avant : un seul)', (await lignes.count()) === 2 && contsB.length === 10 && contsB.every((c) => /^c139-f\d+$/.test(c)), contsB.join(','));
  ok('2 : … la cuve sur la ligne de son lot ; en-tête « Contenants », « 10 contenants », sous-titre « 2 ligne(s) · 11 contenant(s) »', (await f.locator(`[data-groupe-conts="${lotA.id}"] [data-groupe-cont="c139-cuve"]`).count()) === 1 && /Contenants/i.test(await txt(f.locator('[data-groupe-lignes] thead'))) && /10 contenants/.test(await txt(f.locator(`[data-groupe-conts="${lotB.id}"]`))) && /2 ligne\(s\) · 11 contenant\(s\)/.test(await txt(f)), await txt(f.locator('.sheet-h, [data-sheet-sub]')));
  ok('2 : volume de la ligne des fûts = 10 × 2,25 hL', /22,5/.test(await txt(lignes.nth(1))) || /22,5/.test(await txt(lignes.nth(0))), await txt(lignes.nth(1)));
  await page.screenshot({ path: `${process.env.OENOTRACK_TESTS || '/tmp'}/t139-stade.png` });
  await f.locator('select', { has: page.locator('option[value="elevage"]') }).first().selectOption('elevage');
  await page.waitForTimeout(300);
  await f.locator('button', { hasText: /✓ Valider \(2\)/ }).click(); await page.waitForTimeout(900);
  ok('2 : après « ✓ Valider », la fenêtre se ferme (pas de récapitulatif)', (await page.locator('.overlay').count()) === 0, await page.locator('.overlay').count());
  const d1 = await db(page); const og = d1.ops.filter((o) => o.type === 'etape' && o.groupe && [lotA.id, lotB.id].includes(o.lotId));
  const oB = og.find((o) => o.lotId === lotB.id); const elev = 'elevage';
  ok('2 : deux changements de stade (un par lot), reliés ; les 10 fûts gardés avec celui du lot réparti', og.length === 2 && og[0].groupe.id === og[1].groupe.id && og.every((o) => o.newStade === elev) && oB && (oB.contenantsSel || []).length === 10 && (og.find((o) => o.lotId === lotA.id).contenantsSel || []).join() === 'c139-cuve', JSON.stringify(og.map((o) => o.contenantsSel)));
  // 3. journal : contenants affichés ; récapitulatif du groupe par la pastille
  await page.click('#tab-ops'); await page.waitForTimeout(600); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const gid = oB.groupe.id;
  const ligneJ = page.locator('main tr', { has: page.locator(`[data-groupe="${gid}"]`) }).filter({ hasText: 'T139-B' }).first();
  ok('3 : journal — la ligne du changement de stade du lot des fûts montre ses contenants', /Fût 139-01/.test(await txt(ligneJ)) && /Fût 139-10/.test(await txt(ligneJ)), await txt(ligneJ));
  await page.locator(`main [data-groupe="${gid}"]`).first().click(); await page.waitForTimeout(500);
  f = ov(page);
  ok('3 : récapitulatif — colonne « Contenants » remplie (cuve et 10 fûts), « 2 opération(s) · 11 contenant(s) »', /Saisie groupée — Changement de stade/.test(await txt(f)) && /Cuve 139/.test(await txt(f.locator('tbody'))) && /Fût 139-07/.test(await txt(f.locator('tbody'))) && /2 opération\(s\) · 11 contenant\(s\)/.test(await txt(f)), await txt(f).then((x) => x.slice(0, 300)));
  // correction du groupe : mêmes lignes, mêmes contenants, fenêtre fermée après la validation
  await f.locator('button', { hasText: '✎ Corriger le groupe' }).click(); await page.waitForTimeout(600);
  f = ov(page);
  const cB2 = await f.locator(`[data-groupe-conts="${lotB.id}"] [data-groupe-cont]`).count();
  ok('3 : correction — la ligne du lot réparti reprend ses 10 fûts', /Corriger la saisie groupée/.test(await txt(f)) && cB2 === 10, cB2);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  console.log('ERREURS', errors.length ? errors : 'aucune'); if (errors.length) ko++;
  await browser.close();
}
// anglais : formulaire et récapitulatif
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, date: '2026-11-21T10:00:00' });
  await preparer(page);
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1200);
  await vertus(page);
  await page.locator('main button', { hasText: /Multiple selection|☑/ }).first().click(); await page.waitForTimeout(300);
  for (const n of ['Cuve 139', 'Fût 139-01', 'Fût 139-02', 'Fût 139-03']) { await page.locator('.pitem', { hasText: n }).first().click(); await page.waitForTimeout(60); }
  await page.locator('[data-selbar] button', { hasText: 'Change of stage' }).click(); await page.waitForTimeout(700);
  const f = ov(page); const t = await txt(f);
  ok('anglais : « 2 line(s) · 4 vessel(s) », « 3 vessels », en-tête « Vessels »', /2 line\(s\) · 4 vessel\(s\)/.test(t) && /3 vessels/.test(t) && /Vessels/i.test(await txt(f.locator('[data-groupe-lignes] thead'))), t.slice(0, 260));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  console.log('ERREURS', errors.length ? errors : 'aucune'); if (errors.length) ko++;
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t139)'); process.exit(ko ? 1 : 0);
