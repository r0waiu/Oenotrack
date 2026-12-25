// 0.58.0-alpha.2 (lot C de l'audit : métier, réglementation, vocabulaire) — cuvée prévue d'un assemblage de grands et de premiers crus
// (« Premier Cru » à vérifier) et case « millésimé » ; Bourgogne avec crémant : marc d'une pesée de Bourgogne (tranquille) en simple alerte,
// marc d'une pesée de Crémant de Bourgogne bloquant ; mutage sans alcool en stock (rien de présélectionné) ; Champagne : case « millésimé »
// et mise en marché au dégorgement ; mise en bouteille en traçabilité (étape « Mise en bouteille »), impression de la liste des mises,
// sommaire des documents imprimables ; anglais. Données fictives (fixture 0.44.0-alpha.1 et jeu d'exemple).
import { open, reglerVignoble, tracabilite } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const tousErr = [];

// ---- 1. cuvée prévue : Premier Cru d'un assemblage GC + PC « à vérifier », case « millésimé »
{
  const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.44.0-alpha.1-cuvees.json', import.meta.url), 'utf8')); fx.settings.campagneActive = '2026-2027'; fx.settings.securite = { ...(fx.settings.securite || {}), actif: false };
  const semer = { content: `if (!sessionStorage.getItem('semee')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(fx))}); sessionStorage.setItem('semee', '1'); }` };
  const { browser, page, errors } = await open({ init: semer, viewport: { width: 1400, height: 950 } });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await page.click('#tab-tirage'); await page.waitForTimeout(300); await page.getByRole('tab', { name: /Tirer/ }).click(); await page.waitForTimeout(400);
  await page.locator('tr', { hasText: 'CH-2026-01' }).first().click(); await page.waitForTimeout(500);
  let t = await txt(page.locator('[data-cuvees]'));
  ok('1 : cuvée « Blanc de noirs fictif » (grands et premiers crus) → mention « Premier Cru » proposée', /Premier Cru – Blanc de noirs – Monocépage Pinot noir/.test(t), t.slice(0, 600));
  await page.locator('[data-cuvees] tr', { hasText: 'Blanc de noirs fictif' }).getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(400);
  const f = ov();
  ok('1 : formulaire — pastille « Premier Cru : à vérifier » (cahier des charges, étiquetage)', /Premier Cru : à vérifier/.test(await txt(f.locator('[data-mention-a-verifier]'))));
  const cb = f.locator('[data-millesime-revendique] input[type=checkbox]');
  ok('1 : case « Cuvée millésimée » proposée, non cochée par défaut', (await cb.count()) === 1 && !(await cb.isChecked()));
  await cb.check(); await page.waitForTimeout(150); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  const d = await db(); const cv = d.chantiersTirage[0].cuvees.find((c) => c.nom === 'Blanc de noirs fictif');
  ok('1 : cuvée enregistrée « millésimée » (millesimeRevendique)', cv && cv.millesimeRevendique === true, cv);
  await page.screenshot({ path: SC + '/shots/t118-cuvee.png' });
  tousErr.push(...errors); await browser.close();
}

// ---- 2. Bourgogne avec crémant : plafond de pressurage selon l'appellation ; mutage sans alcool en stock
{
  const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  await reglerVignoble(page, 'bourgogne', ['blanc', 'rouge', 'effervescent', 'doux']); await page.waitForTimeout(400);
  const info = await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const ctx = { maintenant: '2026-09-21T08:00:00', par: '' };
    const cr = appellationDepuisRef(b, 'bourgogne:cremant de bourgogne').id; const bg = appellationDepuisRef(b, 'bourgogne:bourgogne').id;
    const R = getR(b, '2026-09-21'); const vides = b.contenants.filter((c) => !c.archive && !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0.5)).map((c) => c.id);
    const res = {}; let k = 0;
    [['CR', cr], ['BG', bg]].forEach(([n, app], i) => {
      const p = peseeSave(b, { date: '2026-09-21', heure: `0${8 + i}:00`, cepageId: 'chard', brutKg: 1300, tareKg: 300, caisses: 20, etat: 'sain', appellationId: app }, null, ctx);
      const m = marcSave(b, { date: '2026-09-21', heureDebut: `1${i}:00`, equipementId: 'pressoir', charges: [{ apportId: p.op.id, kg: 1000 }], code: `M118-${n}`, designation: `Marc ${n} fictif` }, null, ctx);
      const m2 = marcSave(b, { date: '2026-09-21', heureDebut: `1${i}:00`, heureFin: `1${i}:45`, equipementId: 'pressoir', charges: [{ apportId: p.op.id, kg: 1000 }], code: `M118-${n}`, designation: `Marc ${n} fictif`, tavp: 11, frac: { cuvee: { volL: 720, contenantId: vides[k] } } }, m.op.id, ctx); k += 1;
      res[n] = { pesee: p.ok, marc: m2.ok, num: m2.op && m2.op.marc.num, msg: m2.msg || p.msg };
    });
    b.produits.forEach((x) => { if (['L', 'hL', 'mL', 'cL'].includes(x.unite)) x.archive = true; }); b.produits.push({ id: 'pr-gel118', nom: 'Gélatine liquide fictive', categorie: 'oeno', unite: 'L', actif: true });
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return res;
  });
  await page.reload(); await page.waitForTimeout(1200);
  ok('2 : base préparée (Bourgogne, pesées en Crémant de Bourgogne et en Bourgogne, deux marcs de 720 L pour 1 000 kg)', info.CR.marc && info.BG.marc, info);
  await page.click('#tab-pressoir'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: 'Pressurages' }).first().click(); await page.waitForTimeout(300);
  await page.locator('[aria-label="Année des vendanges"]').selectOption('2026').catch(() => {}); await page.waitForTimeout(300);
  const rCR = page.locator('tr', { hasText: 'M118-CR' }).first(); const rBG = page.locator('tr', { hasText: 'M118-BG' }).first();
  ok('2 : marc d’une pesée de Crémant de Bourgogne au-delà de 100 L / 150 kg → bloquant', /bloquant/i.test(await txt(rCR)), await txt(rCR).catch(() => ''));
  ok('2 : marc d’une pesée de Bourgogne (tranquille) → simple alerte, jamais bloquant', /alerte/i.test(await txt(rBG)) && !/bloquant/i.test(await txt(rBG)), await txt(rBG).catch(() => ''));
  ok('2 : rappel du plafond « bloquant pour une appellation effervescente, sinon alerte »', /bloquant pour une appellation effervescente, sinon alerte/.test(await txt(page.locator('main'))));
  await page.screenshot({ path: SC + '/shots/t118-pressoir.png' });
  // mutage sans alcool en stock
  await page.click('#tab-ops'); await page.waitForTimeout(400);
  if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').click(); await page.waitForTimeout(300); }
  await page.keyboard.type('Mutage'); await page.waitForTimeout(250); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  const f = ov(); const sel = f.locator('select[data-mutage-produit]');
  ok('2 : mutage sans alcool en stock — rien de présélectionné (pas la gélatine liquide)', (await sel.count()) === 1 && (await sel.inputValue()) === '', await sel.inputValue().catch(() => '?'));
  ok('2 : « Aucun alcool en stock : ajoutez-le dans Intrants », autres liquides sous « Autres produits »', /Aucun alcool en stock/.test(await txt(f)) && (await sel.locator('option', { hasText: 'Autres produits' }).count()) === 1 && (await sel.locator('option', { hasText: 'Gélatine liquide fictive' }).count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  tousErr.push(...errors); await browser.close();
}

// ---- 3. Champagne : dégorgement (case « millésimé », mise en marché), mise en bouteille en traçabilité, impression, sommaire, anglais
{
  const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const info = await page.evaluate(() => {
    const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R0 = getR(b, '2026-11-20');
    const q = Object.values(R0.portions).filter((x) => x.vol > 500 && !R0.tir[x.lotId]).sort((a, z) => z.vol - a.vol)[1];
    chantierMiseSave(b, { nom: 'Mise fictive 118', dateDebut: '2026-11-20', dateFin: '2026-11-20', realisation: 'interne' }); const ch = chantiersMise(b).find((c) => c.nom === 'Mise fictive 118');
    const r = miseSave(b, { date: '2026-11-20', sources: [{ portionId: q.id, volL: 100 }], formats: [{ format: 'bouteille', nb: 130 }], casse: 2, code: 'MB-118', chantierId: ch.id, bouchage: { type: MISE_BOUCHAGES[1].id } });
    const R = getR(b, '2026-11-26'); const tir = b.ops.filter((o) => o.type === 'tirage' && !o.sousType && R.tir[o.lotId] && R.tir[o.lotId].nb > 0).sort((a, z) => (a.date < z.date ? 1 : -1))[0];
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return { mise: r.ok, msg: r.msg, chantier: ch.numero, lot: tir.lotId, code: (b.lots.find((l) => l.id === tir.lotId) || {}).code, date: tir.date };
  });
  await page.reload(); await page.waitForTimeout(1200);
  ok('3 : base préparée (mise en bouteille MB-118 sur un chantier de mise)', info.mise, info);
  // dégorgement : case « millésimé » et mise en marché
  await page.click('#tab-degorgement'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: /Nouveau dégorgement/ }).first().click(); await page.waitForTimeout(400); let f = ov();
  await f.locator('[data-champ="date"] input').first().fill('2026-11-26'); await page.waitForTimeout(200);
  { const i = f.locator('[data-champ="sourceLotId"] select, [data-champ="sourceLotId"] input').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption(info.lot); else { await i.click(); await i.fill(info.code); await page.waitForTimeout(200); await page.locator('[role=option]', { hasText: info.code }).first().click(); } }
  await page.waitForTimeout(400);
  const cb = f.locator('[data-millesime-revendique] input[type=checkbox]'); const m1 = await txt(f.locator('[data-eff-marche]'));
  ok('3 : dégorgement — case « millésimé » non cochée, mise en marché « non millésimé » (AOC Champagne déduite)', (await cb.count()) === 1 && !(await cb.isChecked()) && /non millésimé/.test(m1) && (await f.locator('[data-eff-deduite]').count()) === 1, m1);
  await cb.check(); await page.waitForTimeout(300); const m2 = await txt(f.locator('[data-eff-marche]'));
  ok('3 : case cochée → mise en marché « millésimé », date plus tardive (36 mois)', /millésimé\)/.test(m2) && !/non millésimé/.test(m2) && m1 !== m2, [m1, m2]);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  // traçabilité : étape « Mise en bouteille », recherche par n° de chantier de mise
  await page.click('#tab-trace'); await page.waitForTimeout(400);
  const q = page.locator('input[aria-label="Rechercher une étape"]'); await q.fill('MB-118'); await page.waitForTimeout(600);
  let t = await txt(page.locator('[data-trace-resultats]'));
  ok('3 : traçabilité — MB-118 classé à l’étape « Mise en bouteille » (plus « undefined » ni « Dégorgé »)', /Mises? en flacons/i.test(t) && !/undefined/.test(t) && !/Dégorgé/i.test(t), t.slice(0, 400));
  await q.fill(info.chantier); await page.waitForTimeout(600); t = await txt(page.locator('[data-trace-resultats]'));
  ok('3 : recherche par n° de chantier de mise (MB-…) → la mise', /MB-118/.test(t) && /Mises? en flacons/i.test(t), t.slice(0, 400));
  // sommaire des documents imprimables
  await tracabilite(page, 'documents'); await page.locator('[data-documents-recherche]').fill('mise'); await page.waitForTimeout(400);
  ok('3 : recherche de documents — mises en flacons et leur registre', (await page.locator('[data-document="mises"]').count()) === 1 && (await page.locator('[data-document="registre-mises"]').count()) === 1);
  // impression de la liste des mises
  await page.click('#tab-mise'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Mettre' }).first().click().catch(() => {}); await page.waitForTimeout(300);
  await page.locator('[data-imprimer-liste="mises-bouteille"]').click(); await page.waitForTimeout(500);
  t = await txt(page.locator('[data-liste-impression="mises-bouteille"]'));
  ok('3 : « 🖨 Imprimer / PDF » des mises en bouteille — MB-118, bouchage, chantier', /MB-118/.test(t) && new RegExp(info.chantier).test(t), t.slice(0, 300));
  await page.screenshot({ path: SC + '/shots/t118-mises-impression.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // anglais
  await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(500);
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]').first().click(); await page.waitForTimeout(300);
  const qe = page.locator('[data-trace-etapes] input.inp').first(); await qe.fill('MB-118'); await page.waitForTimeout(600);
  t = await txt(page.locator('[data-trace-resultats]'));
  ok('3 : anglais — étape « Bottling »', /Bottling/i.test(t), t.slice(0, 300));
  await page.click('#tab-degorgement'); await page.waitForTimeout(400);
  await page.getByRole('button', { name: /New disgorg/i }).first().click(); await page.waitForTimeout(400); f = ov();
  { const i = f.locator('[data-champ="sourceLotId"] select, [data-champ="sourceLotId"] input').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption(info.lot); else { await i.click(); await i.fill(info.code); await page.waitForTimeout(200); await page.locator('[role=option]', { hasText: info.code }).first().click(); } }
  await page.waitForTimeout(400);
  ok('3 : anglais — case « Vintage cuvée (vintage claimed) » et mise en marché traduite', /Vintage cuvée \(vintage claimed\)/.test(await txt(f.locator('[data-millesime-revendique]'))) && /Marketing possible from/.test(await txt(f.locator('[data-eff-marche]'))), await txt(f.locator('[data-eff-marche]')).catch(() => ''));
  await page.screenshot({ path: SC + '/shots/t118-anglais.png' });
  tousErr.push(...errors); await browser.close();
}
ok('aucune erreur de page', !tousErr.length, tousErr.slice(0, 5));
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt118 : TOUS LES TESTS PASSENT'); process.exitCode = ko ? 1 : 0;
