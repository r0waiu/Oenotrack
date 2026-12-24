// 0.171.0-alpha.1 : rapport et recherche — A. rapport d'une cuve depuis sa fiche, contenants (un par page, graphiques, colonnes retirées
// et gardées dans un modèle), PDF, B. audit : rapport de la période préparé d'office, ouvert depuis l'audit, C. document trouvé par son nom
// dans la recherche de l'en-tête, D. étape à côté d'un n° que portent deux lots, avis sous une fraction, E. anglais au téléphone.
// Données fictives (jeu d'exemple complet, horloge figée par le harnais).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined && !c ? `→ ${String(typeof x === 'string' ? x : JSON.stringify(x)).replace(/\s+/g, ' ').slice(0, 600)}` : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1100 }, jeu: 'complet' });
  const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const fermer = async () => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
  const I = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d); const C = d.contenants.filter((c) => !contEstCadre(d, c) && c.statut !== 'archive' && contParts(R, c.id).length && c.siteId === d.sites[0].id).slice(0, 3); const N = (id) => d.ops.filter((o) => opConts(o, R).includes(id)).length;
    return { conts: C.map((c) => ({ id: c.id, nom: c.nom, n: N(c.id), lot: R.lots[contParts(R, c.id)[0].lotId].code })) }; });
  // ---------- A : rapport d'une cuve, puis de trois
  await page.evaluate(() => 0); await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator(`[data-plan-menu="${I.conts[0].id}"], [data-carte-menu="${I.conts[0].id}"]`).first().click({ force: true }).catch(() => {}); await page.waitForTimeout(400);
  const item = page.locator('[role=menuitem]', { hasText: 'Rapport imprimable' }); const parMenu = await item.count();
  if (parMenu) await item.first().click(); await page.waitForTimeout(900);
  let f = ov(); let rp = f.locator('[data-rt-rapport]');
  ok('A1 : « Rapport imprimable… » d’une cuve ouvre aussitôt son rapport dans l’outil de traçabilité', parMenu === 1 && (await rp.getAttribute('data-rt-rapport')) === 'conts' && (await txt(rp.locator('h1').first())).includes(I.conts[0].nom) && (await txt(rp.locator('[data-rt-bloc-rendu="contenants"]'))).includes(I.conts[0].lot), [parMenu, await txt(f).catch(() => '')]);
  ok('… toutes ses opérations, un graphique de composition', (await rp.locator('[data-rt-bloc-rendu="operations"] tbody tr').count()) === I.conts[0].n && (await rp.locator('[data-rt-graphe] .cbar').count()) >= 2);
  await f.locator('[data-rt-retour]').click(); await page.waitForTimeout(400);
  ok('A2 : « ← Modifier le rapport » : contenants cochés, modèle « Contenants », un contenant par page', (await f.locator('[data-rt-depart="conts"]').getAttribute('aria-checked')) === 'true' && (await f.locator('[data-rt-modele="contenant"]').getAttribute('aria-pressed')) === 'true' && (await f.locator('[data-rt-parlot]').isChecked()) && (await f.locator(`[data-rt-element="${I.conts[0].id}"]`).isChecked()));
  for (const c of I.conts.slice(1)) { await f.locator('[data-rt-filtre]').fill(c.nom); await f.locator(`[data-rt-element="${c.id}"]`).check(); }
  await f.locator('[data-rt-bloc-colonnes="operations"]').click(); await page.waitForTimeout(400); let g = ov(); await g.locator('[data-rt-colonne="Notes"]').uncheck(); await g.locator('[data-rt-colonne="Heure"]').uncheck(); await page.screenshot({ path: SC + '/shots/t251-colonnes.png' }); await g.locator('[data-rt-colonnes-ok]').click(); await page.waitForTimeout(300);
  ok('A3 : colonnes d’un bloc : deux retirées, dites sur le bloc ; le modèle est « modifié »', (await f.locator('[data-rt-bloc="operations"] [data-rt-colonnes-n="2"]').count()) === 1 && (await f.locator('[data-rt-modifie]').count()) === 1);
  await f.locator('[data-rt-modele-enregistrer]').click(); await page.waitForTimeout(300); g = ov(); await g.locator('[data-rt-modele-nom]').fill('Cuves (essai fictif)'); await g.locator('[data-rt-modele-ok]').click(); await page.waitForTimeout(500);
  const mod = ((await db()).rapportsTrace || []).find((x) => x.nom === 'Cuves (essai fictif)') || {}; ok('… gardées avec le modèle de l’équipe', mod.parLot === true && JSON.stringify(mod.colonnesOff) === '{"operations|":["Notes","Heure"]}' && (await f.locator('[data-rt-modifie]').count()) === 0, mod);
  await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(900); rp = f.locator('[data-rt-rapport]');
  const heads = (await rp.locator('[data-rt-partie="1"] [data-rt-bloc-rendu="operations"] th').allInnerTexts()).join('|').toLowerCase();
  ok('A4 : aperçu : une partie par cuve, chacune commence une page ; colonnes retirées partout', (await rp.locator('[data-rt-partie]').count()) === 3 && (await rp.locator('[data-rt-partie].pdf-break').count()) === 2 && /opération/.test(heads) && !/notes|heure/.test(heads), heads);
  await page.screenshot({ path: SC + '/shots/t251-contenants.png' });
  const pages = await page.evaluate(async () => { const el = document.querySelector('[data-rt-rapport]'); const b = await pdfOctets({ units: [{ el, orientation: 'paysage', fit: 'width' }], root: el, title: 'essai', author: '', toast: () => {} }); const P = await loadPdfLib(); const d = await (P.PDFDocument || window.PDFLib.PDFDocument).load(b); return d.getPageCount(); }).catch((e) => String(e));
  ok('… PDF : au moins une page par cuve', pages >= 3, pages);
  await fermer();
  // ---------- B : audit
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await page.waitForTimeout(400); const n0 = ((await db()).audits || []).length;
  await page.locator('[data-audit-type="haccp"] button', { hasText: 'Préparer un audit' }).click(); await page.waitForTimeout(400); const coche = await ov().locator('[data-audit-rapport-office] input').isChecked();
  await ov().locator('.btn-primary', { hasText: 'Ouvrir le mode audit' }).click(); await page.waitForTimeout(1200); const A = (await db()).audits; const au = A[A.length - 1];
  ok('B1 : nouvel audit : rapport de sa période préparé d’office, avec le modèle de ce type d’audit', coche && A.length === n0 + 1 && au.rapports.length === 1 && au.rapports[0].office === true && au.rapports[0].depart.du === au.debut && au.rapports[0].modele.nom === 'Hygiène et sécurité des aliments' && (await page.locator('[data-audit-rapports="1"]').count()) === 1, au.rapports);
  await page.locator(`[data-audit-rapport-ouvrir="${au.rapports[0].id}"]`).click(); await page.waitForTimeout(1800);
  ok('… « Ouvrir le rapport » montre le rapport de la période', (await ov().locator('[data-rt-rapport]').getAttribute('data-rt-rapport')) === 'periode' && (await ov().locator('[data-rt-bloc-rendu]').count()) === 10);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(300); await fermer();
  await page.locator('[data-audit-type="bio"] button', { hasText: 'Préparer un audit' }).click(); await page.waitForTimeout(400); await ov().locator('[data-audit-rapport-office] input').uncheck(); await ov().locator('.btn-primary', { hasText: 'Ouvrir le mode audit' }).click(); await page.waitForTimeout(900); const A2 = (await db()).audits;
  ok('B2 : case décochée : aucun rapport', !(A2[A2.length - 1].rapports || []).length && (await page.locator('[data-audit-rapports="0"]').count()) === 1); await fermer();
  // ---------- C : document trouvé par son nom
  const ch = page.locator('[data-recherche-globale] input'); await ch.fill('certificat jaugeage'); await page.waitForTimeout(500); const R1 = page.locator('[data-recherche-globale] [data-rg="doc"]');
  ok('C1 : recherche de l’en-tête : le document par son nom, avec ce à quoi il est rattaché', (await R1.count()) === 1 && /Certificat de jaugeage/.test(await txt(R1)) && /S3/.test(await txt(R1)), await R1.allInnerTexts());
  await R1.click(); await page.waitForTimeout(1200); ok('… un clic l’ouvre dans la visionneuse', /Certificat de jaugeage/.test(await txt(ov()))); await fermer();
  ok('aucune erreur dans la console (bureau)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---------- D : même n° à deux étapes
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1000 } }); const ov = () => page.locator('.overlay').last();
  const I = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d); const as = Object.values(R.lots).find((l) => l.type === 'assemblage' && (R.lotVol[l.id] || 0) > 1); const fr = Object.values(R.lots).find((l) => l.type === 'fraction'); return { as: { id: as.id, code: as.code }, op: fr.opId }; });
  await page.evaluate((I) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const o = d.ops.find((x) => x.id === I.op); const f = o.fractions.find((x) => Number(x.volL) > 0); f.code = I.as.code; const l = d.lots.find((x) => x.id === f.lotId); l.code = I.as.code; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, I); await page.reload(); await page.waitForTimeout(1500);
  const ch = page.locator('[data-recherche-globale] input'); await ch.fill(I.as.code); await page.waitForTimeout(500); const L = await page.locator('[data-recherche-globale] [data-rg="lot"]').allInnerTexts();
  ok('D1 : recherche : deux lots de même n°, l’étape de chacun', L.filter((x) => /Assemblage/.test(x)).length === 1 && L.filter((x) => /Fraction de pressurage/.test(x)).length === 1, L); await ch.fill('');
  await page.click('#tab-cuverie'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /^Lots/ }).first().click(); await page.waitForTimeout(500);
  await page.locator('main select[data-tab-periode-choix]').first().selectOption('tout'); await page.waitForTimeout(500);
  ok('D2 : liste des lots : l’étape à côté du n° de ce lot, pas des autres', (await page.locator(`[data-lot-etape="${I.as.id}"]`).count()) >= 1 && (await page.locator('main [data-lot-etape]').count()) <= 2, await page.locator('main [data-lot-etape]').count());
  await page.click('#tab-pressoir'); await page.waitForTimeout(400); await page.locator('[data-pressoir] [role=tab]', { hasText: 'Pressurages' }).click(); await page.waitForTimeout(400); await page.locator('[data-nouveau-marc]').click(); await page.waitForTimeout(700);
  const f = ov(); const vol = f.locator('input[aria-label^="Volume "]').first(); await vol.fill('10'); await f.locator('input[aria-label^="Code "]').first().fill(I.as.code); await page.waitForTimeout(400); const av = f.locator('[data-code-etape-court]');
  ok('D3 : sous une fraction : avis court quand son n° est porté à une autre étape, jamais un refus', (await av.count()) === 1 && /Assemblage/.test(await txt(av)), await av.allInnerTexts()); await page.screenshot({ path: SC + '/shots/t251-fraction.png' });
  ok('aucune erreur dans la console (étapes)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
// ---------- E : anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, jeu: 'complet', init: `localStorage.setItem('oenotrack-langue', 'en');` }); const ov = () => page.locator('.overlay').last();
  await page.click('#tab-trace'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: 'Printable reports' }).first().click(); await page.waitForTimeout(400); await page.locator('[data-rapport-conts-ouvrir]').click(); await page.waitForTimeout(600); const f = ov(); const T = await txt(f);
  ok('E1 : téléphone, anglais : fenêtre traduite', ['One or more vessels', 'One vessel per page', 'Composition charts', 'Columns'].every((x) => T.includes(x)) && !/Colonnes|contenant|Graphiques|par page/i.test(T), (T.match(/.{20}(Colonnes|contenant|Graphiques|par page).{20}/gi) || []).join(' | '));
  await f.locator('[data-rt-element]').nth(0).check(); await f.locator('[data-rt-element]').nth(1).check(); await f.locator('[data-rt-bloc-colonnes="contenants"]').click(); await page.waitForTimeout(400); const g = ov(); const G = await txt(g); ok('E2 : colonnes traduites, dans l’écran', /Columns of the block/.test(G) && /Characteristics/.test(G) && !/Capacité|Remplissage|Fabricant/.test(G) && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), G.slice(0, 400)); await page.screenshot({ path: SC + '/shots/t251-tel.png' }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await f.locator('[data-rt-apercu]').click(); await page.waitForTimeout(1200); const R = await txt(f.locator('[data-rt-rapport]')); ok('E3 : rapport en anglais, page pas plus large que l’écran', /Vessels: characteristics, lots present and past lots/i.test(R) && /Lots that went through this vessel/i.test(R) && (await f.locator('[data-rt-partie]').count()) === 2 && await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), R.slice(0, 500));
  ok('aucune erreur dans la console (téléphone)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt251 : tout passe'); process.exit(ko ? 1 : 0);
