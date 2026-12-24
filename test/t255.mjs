// 0.175.0-alpha.1 : où sont les flacons — Cave › Emplacements › Plan (plan vierge, emplacement posé, partage en travées, couleurs, lot recherché,
// fiche, impression), fiche d'un lot « Voir sur le plan », palettes (caisses par emplacement, rangée ailleurs avec son contenu), mise en caisse
// d'un lot de deux formats, éditeur des plans, anglais et téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : ''); const attr = async (l, a) => ((await l.count()) ? l.first().getAttribute(a) : null);
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const dep = await open({ jeu: 'complet', viewport: { width: 1400, height: 1300 } }); await dep.page.waitForTimeout(800);
// lot fictif de deux formats, suivi des caisses et référence, ajoutés à la base du jeu
const base = await dep.page.evaluate(() => { const d = normalizeDb(exempleDonnees()); caissesActiver(d, true, ''); caisseRefSave(d, { nom: 'Caisse 255 (fictive)', type: 'remuage', contenances: { bouteille: 500, magnum: 200 } }, null, '');
  const r = opSave(d, { type: 'reprise', sousType: 'entree_vin', origine: 'depart', kind: 'bouteilles', date: '2026-12-11', operateurs: [], notes: '', flacons: [{ format: 'bouteille', nb: 1200, L: 0.75, etat: 'lattes', place: 'emp524' }, { format: 'magnum', nb: 250, L: 1.5, etat: 'lattes', place: 'emp524' }], lotSpec: { code: 'DEUX-255', designation: 'Deux formats (fictif)', millesime: '2025', type: 'cuvee_tirage', couleur: 'blanc', qualif: 'conv' } }, null, {}); return r.ok ? JSON.stringify(d) : r.msg; });
ok('0. base du test prête', base.startsWith('{'), base.slice(0, 200)); await dep.browser.close();
const init = `if (!localStorage.getItem('t255')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(base)}); localStorage.setItem('t255', '1'); }`;
const sous = async (page, n) => { await page.locator('[data-cave] [role=tab]').nth(n).click(); await page.waitForTimeout(500); };
const combo = async (page, loc0, texte) => { let loc = loc0; const b = await loc0.evaluate((e) => e.tagName); if (b === 'SPAN' || b === 'LABEL' || b === 'DIV') loc = loc0.locator('select, input').first(); if ((await loc.evaluate((e) => e.tagName)) === 'SELECT') { const v = await loc.evaluate((e, t) => ([...e.options].find((o) => o.textContent.includes(t)) || {}).value, texte); await loc.selectOption(v); await page.waitForTimeout(400); return; } await loc.click(); await loc.fill(texte); await page.waitForTimeout(250); await page.locator('[role=option]:visible', { hasText: texte }).first().click(); await page.waitForTimeout(400); };
const valider = async (page) => { await page.locator('.overlay').last().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init }); const ov = () => page.locator('.overlay').last();
  // 1. plan vierge, galerie posée, partagée en travées
  await page.click('#tab-cave'); await page.waitForTimeout(600); await sous(page, 1);
  ok('1. Cave › Emplacements : liste par défaut, colonne « Caisses » absente ou présente selon la cave', (await attr(page.locator('[data-emplacements-vue]'), 'data-emplacements-vue')) === 'liste' && (await page.locator('[data-emplacements-arbre]').count()) === 1);
  await page.click('[data-emplacements-vue-choix="plan"]'); await page.waitForTimeout(500);
  ok('1. sans plan : plan vierge proposé, et l’import', (await page.locator('[data-plan-cave="aucun"]').count()) === 1 && (await page.locator('[data-plan-cave-importer]').count()) === 1);
  await page.locator('[data-plan-cave="aucun"] .btn', { hasText: 'Plan de cave vierge' }).click(); await page.waitForTimeout(700);
  ok('1. plan créé : flacons hors du plan signalés, à placer', Number(await attr(page.locator('[data-plan-cave-hors]'), 'data-plan-cave-hors')) >= 4, await txt(page.locator('[data-plan-cave-hors]')));
  await combo(page, page.locator('[data-plan-cave-placer]'), 'Galerie A'); let sel = page.locator('[data-plan-cave-selection]');
  ok('1. « Galerie A » posée et choisie : ses flacons, « Dessiner ses 4 sous-emplacements »', (await attr(sel, 'data-plan-cave-selection')) === 'emp522' && (await attr(page.locator('[data-plan-cave-repartir]'), 'data-plan-cave-repartir')) === '4', await txt(sel));
  // éditeur des plans : la galerie s'agrandit là-bas, puis retour
  await page.click('[data-plan-cave-editer]'); await page.waitForTimeout(900);
  ok('1. « ✎ Dessiner… » ouvre ce plan dans Paramètres › Lieux › Plans, avec le retour à la Cave', (await page.locator('[data-lieux="plans"] [data-plan-forme-cle="emp:emp522"]').count()) === 1 && (await page.locator('[data-lieux-retour]').count()) === 1);
  const agrandie = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.plansLieux[0].formes[0].w; });
  const f0 = page.locator('[data-plan-forme-cle="emp:emp522"]'); await f0.click(); await page.waitForTimeout(300); const coin = await page.locator('[data-plan-forme-coin] circle').boundingBox(); await page.mouse.move(coin.x + coin.width / 2, coin.y + coin.height / 2); await page.mouse.down(); await page.mouse.move(coin.x + 420, coin.y + 160, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(500);
  await page.locator('[data-lieux-retour] .btn').click(); await page.waitForTimeout(700);
  let d = await db(page); ok('1. … dessin agrandi, retour sur le plan de la Cave', d.plansLieux[0].formes[0].w > agrandie + 0.1 && (await page.locator('[data-plan-flacons]').count()) === 1, d.plansLieux[0].formes);
  await page.locator('[data-plan-flacons-emp="emp522"]').click(); await page.waitForTimeout(300); await page.click('[data-plan-cave-repartir]'); await page.waitForTimeout(400);
  await ov().locator('input[aria-label="Nombre de rangées"]').fill('0'); await valider(page); ok('1. zéro rangée : refus sous le champ', /1 à 20/.test(await txt(ov().locator('[data-champ="rangs"]'))));
  await ov().locator('input[aria-label="Nombre de rangées"]').fill('1'); await valider(page);
  ok('1. quatre travées dessinées dans la galerie, chacune avec ses flacons', (await page.locator('[data-plan-flacons-emp]').count()) === 5 && (await attr(page.locator('[data-plan-flacons-emp="emp527"]'), 'data-plan-flacons-nb')) === '6000' && (await attr(page.locator('[data-plan-flacons-emp="emp527"]'), 'data-plan-flacons-classe')) === 'plein');
  await page.screenshot({ path: SC + '/shots/t255-1-plan.png' });
  // 2. couleurs, lot recherché, fiche
  await page.click('[data-plan-cave-couleur="lot"]'); await page.waitForTimeout(300); ok('2. couleurs par lot : légende aux n° des lots', /T24-01/.test(await txt(page.locator('[data-plan-flacons-legende]'))) && /T26-01/.test(await txt(page.locator('[data-plan-flacons-legende]'))), await txt(page.locator('[data-plan-flacons-legende]')));
  await page.click('[data-plan-cave-couleur="stade"]'); await page.waitForTimeout(300); await combo(page, page.locator('[data-plan-cave-lot]'), 'T24-01');
  ok('2. « Où est le lot » T24-01 : deux travées en évidence', (await attr(page.locator('[data-plan-cave-trouve]'), 'data-plan-cave-trouve')) === '2' && (await page.locator('.plan-forme.trouve').count()) === 2);
  await page.screenshot({ path: SC + '/shots/t255-2-lot.png' });
  await page.locator('[data-plan-flacons-emp="emp526"]').focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(200); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
  ok('2. au clavier : choisi, puis fiche de l’emplacement ouverte', (await ov().locator('[data-emplacement-fiche="emp526"]').count()) === 1 && /T24-01/.test(await txt(ov()))); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('[data-plan-cave-imprimer]'); await page.waitForTimeout(700); const im = page.locator('[data-plan-flacons-impression]');
  ok('2. impression : dessin, légende et tableau des emplacements', (await im.locator('[data-plan-flacons]').count()) === 1 && /Galerie A › Travée 04/.test(await txt(im)) && /T24-01 \(6/.test(await txt(im)), await txt(im)); await page.screenshot({ path: SC + '/shots/t255-3-impression.png' }); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.reload(); await page.waitForTimeout(1200); await page.click('#tab-cave'); await page.waitForTimeout(500); await sous(page, 1); ok('2. plan et couleurs retenus après rechargement', (await attr(page.locator('[data-emplacements-vue]'), 'data-emplacements-vue')) === 'plan' && (await attr(page.locator('[data-plan-cave]'), 'data-plan-cave-theme')) === 'stade');
  // 3. palette et mise en caisse de deux formats
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); emplacementSave(d, { nom: 'Palette 255', genre: 'palette', parentId: 'emp523', capaciteCaisses: '4' }, null, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }); await page.reload(); await page.waitForTimeout(1200); await page.click('#tab-cave'); await page.waitForTimeout(500); await sous(page, 3);
  const pal = page.locator('tr', { has: page.locator('[data-palette]', { hasText: 'Palette 255' }) }); ok('3. Caisses & pupitres : palette vide, quatre places libres', (await attr(pal.locator('[data-palette-libres]'), 'data-palette-libres')) === '4' && (await attr(pal.locator('[data-palette-caisses]'), 'data-palette-caisses')) === '0');
  await page.locator('[data-caisses-op="mise_caisse"]').click(); await page.waitForTimeout(600); const f = ov(); await combo(page, f.locator('[data-champ="lotId"] select, [data-champ="lotId"] input').first(), 'DEUX-255');
  ok('3. mise en caisse d’un lot de deux formats : une ligne par format', (await attr(f.locator('[data-bt-caisses-formats]'), 'data-bt-caisses-formats')) === '2' && !(await f.locator('[data-bt-caisses-nb]').count()));
  await valider(page); ok('3. … sans caisses : refus dans le tableau', (await page.locator('.overlay').count()) === 1 && /nombre de caisses/i.test(await txt(f.locator('[data-champ="rangement.formats"]'))), await txt(f.locator('[data-champ="rangement.formats"]')));
  await combo(page, f.locator('[data-bt-caisse-ref]').first(), 'Caisse 255 (fictive)');
  await f.locator('[data-bt-caisses-formats-remplir]').click(); await page.waitForTimeout(300); const L1 = async (k) => [await f.locator(`[data-bt-caisses-format="${k}"] [data-bt-caisses-format-nb]`).inputValue(), await f.locator(`[data-bt-caisses-format="${k}"] [data-bt-caisses-format-der]`).inputValue(), await f.locator(`[data-bt-caisses-format="${k}"] [data-bt-caisses-format-par]`).getAttribute('placeholder')];
  ok('3. « ⤒ Tous les flacons » : 3 caisses de 500 (dernière 200) et 2 de 200 (dernière 50), 1 450 flacons', JSON.stringify([await L1('bouteille'), await L1('magnum')]) === JSON.stringify([['3', '200', '500'], ['2', '50', '200']]) && (await attr(f.locator('[data-bt-caisses-total]'), 'data-bt-caisses-total')) === '1450', [await L1('bouteille'), await L1('magnum')]);
  await combo(page, f.locator('[data-champ="versPlace"] select, [data-champ="versPlace"] input').first(), 'Palette 255');
  await page.screenshot({ path: SC + '/shots/t255-4-formats.png' }); await valider(page); await page.waitForTimeout(500);
  d = await db(page); const op = d.ops.filter((o) => o.sousType === 'mise_caisse').pop();
  ok('3. enregistrée : deux formats détaillés, total gardé pour les versions antérieures', op.nb === 1450 && op.rangement.nbCaisses === 5 && op.rangement.formats.length === 2, op.rangement);
  ok('3. palette : cinq caisses pour quatre places', (await attr(pal.locator('[data-palette-libres]'), 'data-palette-libres')) === '-1' && (await attr(pal.locator('[data-palette-caisses]'), 'data-palette-caisses')) === '5');
  // 4. palette rangée ailleurs avec son contenu
  await pal.locator('[data-palette]').click(); await page.waitForTimeout(500); ok('4. fiche de la palette : caisses par type, capacité', (await attr(ov().locator('[data-emplacement-caisses]'), 'data-emplacement-caisses')) === '5' && /5 caisse\(s\) pour 4 places/.test(await txt(ov()))); await ov().locator('[data-emplacement-ranger-ailleurs]').click(); await page.waitForTimeout(400);
  await combo(page, ov().locator('[data-champ="parentId"] select, [data-champ="parentId"] input').first(), 'Galerie A'); await valider(page);
  ok('4. rangée en galerie A avec ses caisses, déplacement gardé', /Galerie A › Palette 255/.test(await txt(ov())) && (await attr(ov().locator('[data-emplacement-deplacements]'), 'data-emplacement-deplacements')) === '1' && /DEUX-255/.test(await txt(ov())), await txt(ov())); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. fiche d'un lot : voir sur le plan
  await page.evaluate(() => window.__x = 1); await sous(page, 0); await page.locator('main .linkish, main a, main button', { hasText: /^T24-01$/ }).first().click(); await page.waitForTimeout(800); const bp = page.locator('[data-lot-sur-plan]'); ok('5. fiche du lot : « Voir sur le plan »', (await attr(bp, 'data-lot-sur-plan')) === '2'); await bp.first().click(); await page.waitForTimeout(700);
  ok('5. … le lot est en évidence sur le plan, sans outils', (await ov().locator('.plan-forme.trouve').count()) === 2 && !(await ov().locator('[data-plan-cave-placer]').count())); await page.screenshot({ path: SC + '/shots/t255-5-fiche.png' });
  ok('Aucune erreur dans la page', errors.length === 0, errors); const fin = await page.evaluate(() => localStorage.getItem('oenotrack-db-v2')); await browser.close();
  // 6. téléphone, anglais
  const t = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: `localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fin)}); localStorage.setItem('oenotrack-langue', 'en'); localStorage.setItem('oenotrack-emplacements-vue', '{"vue":"plan"}');` }); const p = t.page; await p.click('#tab-cave'); await p.waitForTimeout(700); await sous(p, 1);
  const tx = await txt(p.locator('[data-emplacements]')); const larg = await p.evaluate(() => document.documentElement.scrollWidth);
  ok('6. téléphone en anglais : plan de cave traduit, page à la largeur de l’écran', /Cellar plan/i.test(tx) && /Filling/.test(tx) && /Tap a location/.test(tx) && larg <= 391, [larg, tx.slice(0, 500)]);
  await p.locator('[data-plan-flacons-emp="emp527"]').click(); await p.waitForTimeout(300); ok('6. … une travée touchée : son contenu', /See the bottles/.test(await txt(p.locator('[data-plan-cave-selection]')))); await p.screenshot({ path: SC + '/shots/t255-6-tel.png', fullPage: true });
  await sous(p, 3); ok('6. … caisses et palettes à la largeur de l’écran', (await p.evaluate(() => document.documentElement.scrollWidth)) <= 391 && /Pallets and crates by location/.test(await txt(p.locator('[data-palettes]')))); ok('6. aucune erreur', t.errors.length === 0, t.errors); await t.browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
