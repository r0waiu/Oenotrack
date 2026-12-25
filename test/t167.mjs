// 0.96.0-alpha.1 (audit des opérations, lot 2) : formulaire d'origine de chaque opération — remontage (durée avec son unité, volume remonté,
// aération), valeurs retrouvées à la correction, filtration (« Plus de relevés »), dégustation (densité masquée), collage (soutirage prévu :
// case « Planifier », refus d'une date passée sous le champ, opération à réaliser créée), éditeur du formulaire (origine, champ retiré,
// « ＋ Champs d'origine »), anglais au téléphone. Données fictives.
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const cp = (f, id) => f.locator(`[data-champ-perso="${id}"]`);
// une ligne d'intrant : fournisseur « En stock », produit choisi par son nom, quantité
const intrant = async (page, f, nomRe, qte) => { await f.locator('button', { hasText: 'Ajouter un intrant' }).click(); await page.waitForTimeout(250); const l = f.locator('[data-ligne-intrant="0"]'); await pick(page, l.locator('input[aria-label="Fournisseur"]'), 'En stock', 'En stock'); await page.waitForTimeout(250);
  await pick(page, l.locator('input[aria-label="Produit"]'), nomRe, nomRe); await page.waitForTimeout(250); await l.locator('input[aria-label="Quantité, intrant 1"]').fill(qte); await page.waitForTimeout(250); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  // 1. remontage : champs d'origine, durée avec son unité
  await ouvrirOp(page, 'remontage'); let f = ov();
  ok('1 : remontage — durée, volume remonté, aération (formulaire d’origine), aucun bloc replié', (await cp(f, 'oduree').count()) === 1 && (await cp(f, 'ovolremonte').count()) === 1 && (await cp(f, 'oaeration').count()) === 1 && (await f.locator('[data-champs-replies]').count()) === 0, await txt(f));
  const un = f.locator('[data-duree-unite="oduree"]');
  ok('1 : unité de la durée — minutes (proposée) ou heures, jamais les jours', (await un.inputValue()) === 'min' && (await un.locator('option').evaluateAll((o) => o.map((x) => x.value))).join() === 'min,h' && /minutes/.test(await txt(un)));
  ok('1 : libellés — « Volume remonté (hL) », « Aération » avec ses trois choix', /Volume remonté \(hL\)/i.test(await txt(cp(f, 'ovolremonte'))) && (await cp(f, 'oaeration').locator('option').count()) === 4, await txt(cp(f, 'oaeration')));
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await cp(f, 'oduree').locator('input').fill('1,5'); await un.selectOption('h'); await cp(f, 'ovolremonte').locator('input').fill('35'); await cp(f, 'oaeration').locator('select').selectOption('À l’air');
  await page.screenshot({ path: SC + '/shots/t167-remontage.png' });
  await valider(f); await page.waitForTimeout(900);
  let d = await db(page); let rem = d.ops.filter((o) => o.sousType === 'remontage').pop();
  ok('1 : remontage enregistré — 1,5 h, 35 hL, à l’air ; aucune entrée de formulaire écrite dans la base', !!rem && JSON.stringify((rem.champs || []).map((c) => [c.id, c.valeur, c.unite || ''])) === JSON.stringify([['oduree', 1.5, 'h'], ['ovolremonte', 35, 'hL'], ['oaeration', 'À l’air', '']]) && !(d.formulaires || []).some((x) => x.id === 'remontage'), rem && rem.champs);
  ok('1 : journal — « Durée : 1,5 h · Volume remonté : 35 hL · Aération : À l’air »', /Durée : 1,5 h · Volume remonté : 35 hL · Aération : À l’air/.test(await txt(page.locator('#contenu'))), (await txt(page.locator('#contenu'))).slice(0, 500));
  // 2. correction : valeur et unité retrouvées
  await page.locator('tr', { hasText: 'Volume remonté : 35 hL' }).first().getByRole('button', { name: 'Modifier' }).first().click(); await page.waitForTimeout(800); f = ov();
  ok('2 : opération rouverte — « 1,5 » et l’unité « heures » retrouvées, aération gardée ; pas de case « Planifier »', (await cp(f, 'oduree').locator('input').inputValue()) === '1,5' && (await f.locator('[data-duree-unite="oduree"]').inputValue()) === 'h' && (await cp(f, 'oaeration').locator('select').inputValue()) === 'À l’air' && (await f.locator('[data-planifier]').count()) === 0);
  await fermer(page);
  // 3. filtration : « Plus de relevés », dégustation : densité masquée
  await ouvrirOp(page, 'filtration'); f = ov(); const rep = f.locator('[data-champs-replies]');
  ok('3 : filtration — seuil et turbidité après affichés, quatre relevés rangés dans « Plus de champs (4) » (0.201 : avant « Plus de relevés »), replié', (await cp(f, 'oseuil').isVisible()) && (await cp(f, 'oturbap').isVisible()) && (await rep.getAttribute('data-champs-replies')) === '4' && /Plus de champs \(4\)/.test(await txt(rep.locator('summary'))) && !(await cp(f, 'ointegrite').isVisible()), await txt(rep));
  await rep.locator('summary').click(); await page.waitForTimeout(250); await cp(f, 'ointegrite').locator('select').selectOption('Conforme'); await page.waitForTimeout(200);
  ok('3 : … ouvert — test d’intégrité, indice de colmatage, pression ; « dont 1 rempli(s) »', (await cp(f, 'ointegrite').isVisible()) && (await cp(f, 'ocolmatage').isVisible()) && /dont 1 rempli/.test(await txt(rep.locator('summary'))), await txt(rep.locator('summary')));
  await fermer(page);
  // 0.97.0-alpha.1 : avec le module Dégustation affiché, l'opération « Dégustation » du catalogue ouvre le module ; module masqué : son formulaire simple d'avant
  await ouvrirOp(page, 'degustation'); f = ov();
  ok('4 : dégustation — module affiché : l’opération du catalogue ouvre « Nouvelle dégustation »', (await f.locator('[data-dg-form]').count()) === 1 && (await f.locator('[data-champ="densite"]').count()) === 0, (await txt(f)).slice(0, 200));
  await fermer(page);
  await page.evaluate(() => { const k = 'oenotrack-db-v2'; const d = JSON.parse(localStorage.getItem(k)); d.settings = d.settings || {}; d.settings.modulesOff = [...new Set([...(d.settings.modulesOff || []), 'degustation'])]; localStorage.setItem(k, JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
  await ouvrirOp(page, 'degustation'); f = ov();
  ok('4 : … module masqué — formulaire simple : densité et intrants masqués (« Afficher tous les champs (2 masqués) »), température repliée', (await f.locator('[data-champ="densite"]').count()) === 0 && /Afficher tous les champs \(2 masqués\)/.test(await txt(f)) && (await f.locator('details[data-champs-plus] [data-cf-replie="tempC"]').count()) === 1 /* 0.201.0-alpha.1 : dans « Plus de champs » */, (await txt(f)).slice(0, 400));
  await fermer(page);
  await page.evaluate(() => { const k = 'oenotrack-db-v2'; const d = JSON.parse(localStorage.getItem(k)); d.settings.modulesOff = (d.settings.modulesOff || []).filter((x) => x !== 'degustation'); localStorage.setItem(k, JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
  // 5. collage : soutirage prévu → case « Planifier », opération à réaliser
  await ouvrirOp(page, 'collage'); f = ov();
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await intrant(page, f, 'Bentonite', '500');
  ok('5 : collage — durée de contact en jours (ou heures), soutirage prévu, trois relevés repliés (0.131 : le test de stabilité protéique les rejoint) ; pas de case tant que la date est vide', (await f.locator('[data-duree-unite="oduree"]').inputValue()) === 'j' && (await cp(f, 'osoutirage').count()) === 1 && (await f.locator('[data-champs-replies]').getAttribute('data-champs-replies')) === '3' && (await f.locator('[data-planifier]').count()) === 0);
  await cp(f, 'oduree').locator('input').fill('10'); await cp(f, 'osoutirage').locator('input[type=date]').fill('2026-11-01'); await page.waitForTimeout(300);
  const pl = f.locator('[data-planifier="osoutirage"]');
  ok('5 : date saisie — « 📋 Planifier « Soutirage » à cette date » proposé, coché', (await pl.count()) === 1 && (await pl.locator('input[type=checkbox]').isChecked()) && /Planifier « Soutirage » à cette date/.test(await txt(pl)) && /sera ajoutée à la liste « À réaliser »/.test(await txt(pl)), await txt(pl));
  const nPrev = ((await db(page)).previsions || []).length; const nOps = (await db(page)).ops.length;
  await valider(f); await page.waitForTimeout(700);
  ok('5 : date avant celle de l’opération — refus sous le champ, rien d’enregistré', /la date est avant celle de l’opération/.test(await txt(cp(f, 'osoutirage'))) && (await db(page)).ops.length === nOps && ((await db(page)).previsions || []).length === nPrev, await txt(cp(f, 'osoutirage')));
  await cp(f, 'osoutirage').locator('input[type=date]').fill('2026-12-07'); await page.waitForTimeout(300); await page.screenshot({ path: SC + '/shots/t167-collage.png' });
  await valider(f); await page.waitForTimeout(900);
  d = await db(page); const col = d.ops.filter((o) => o.sousType === 'collage').pop(); const pv = (d.previsions || []).find((x) => x.f && col && x.f.planifieDe === col.id);
  ok('5 : collage validé — soutirage ajouté à « À réaliser » le 07/12/2026 pour la même cuve, message qui le dit', !!col && !!pv && pv.type === 'soutirage' && pv.date === '2026-12-07' && pv.statut === 'prevue' && pv.f.portionId === col.portionId && d.ops.length === nOps + 1 && (col.champs || []).some((c) => c.id === 'oduree' && c.valeur === 10 && c.unite === 'j'), [col && col.champs, pv]);
  await page.click('#tab-previsions'); await page.waitForTimeout(700);
  ok('5 : « À réaliser & fiches » — le soutirage prévu y figure (« après « Collage » »)', /Soutirage — après « Collage »/.test(await txt(page.locator('#contenu'))), (await txt(page.locator('#contenu'))).slice(0, 500));
  // … case décochée : rien de planifié
  await ouvrirOp(page, 'collage'); f = ov();
  await pick(page, f.locator('input[placeholder^="Choisir la cuve"]').first(), 'Cuve 10', 'Cuve 10');
  await intrant(page, f, 'Bentonite', '200');
  await cp(f, 'osoutirage').locator('input[type=date]').fill('2026-12-09'); await page.waitForTimeout(300); await f.locator('[data-planifier="osoutirage"] input[type=checkbox]').uncheck(); await page.waitForTimeout(200);
  ok('5 : case décochée — « Rien ne sera planifié. »', /Rien ne sera planifié/.test(await txt(f.locator('[data-planifier="osoutirage"]'))));
  await valider(f); await page.waitForTimeout(900); d = await db(page);
  ok('5 : … validé sans rien planifier (la date reste notée avec le collage)', d.ops.length === nOps + 2 && (d.previsions || []).length === nPrev + 1 && d.ops.filter((o) => o.sousType === 'collage').pop().champs.some((c) => c.id === 'osoutirage' && c.valeur === '2026-12-09'));
  // 6. éditeur du formulaire : origine, champ retiré, « ＋ Champs d'origine »
  await ouvrirOp(page, 'remontage'); f = ov(); await f.locator('button.linkish', { hasText: 'Personnaliser ce formulaire' }).click(); await page.waitForTimeout(700); let e = ov();
  ok('6 : éditeur — « formulaire d’origine », trois champs marqués « d’origine » (durée : min, h)', (await e.locator('[data-fe-origine="oui"]').count()) === 1 && (await e.locator('[data-fe-perso]').count()) === 3 && /d’origine/i.test(await txt(e.locator('[data-fe-perso="Durée"]'))) && /min, h/.test(await txt(e.locator('[data-fe-perso="Durée"]'))) && (await e.locator('[data-fe-origine-aide]').count()) === 1, await txt(e.locator('[data-fe-persos]')));
  await page.screenshot({ path: SC + '/shots/t167-editeur.png' });
  await e.locator('[data-fe-perso="Aération"] button[aria-label="Retirer le champ Aération"]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(400); e = ov();
  ok('6 : champ « Aération » retiré — « personnalisé », « ＋ Champs d’origine (1) » proposé', (await e.locator('[data-fe-origine="non"]').count()) === 1 && (await e.locator('[data-fe-origine-ajouter="1"]').count()) === 1 && (await e.locator('[data-fe-perso]').count()) === 2);
  await valider(e); await page.waitForTimeout(800); d = await db(page);
  ok('6 : enregistré — le formulaire personnalisé du remontage est dans la base (deux champs)', (d.formulaires || []).some((x) => x.id === 'remontage' && x.perso.length === 2 && x.perso.every((p) => p.origine)));
  f = ov(); ok('6 : le formulaire ouvert suit aussitôt : plus d’aération', (await cp(f, 'oaeration').count()) === 0 && (await cp(f, 'oduree').count()) === 1);
  await f.locator('button.linkish', { hasText: 'Personnaliser ce formulaire' }).click(); await page.waitForTimeout(700); e = ov();
  await e.locator('[data-fe-origine-ajouter]').click(); await page.waitForTimeout(300);
  ok('6 : « ＋ Champs d’origine » — l’aération revient, le formulaire est de nouveau celui d’origine', (await e.locator('[data-fe-perso]').count()) === 3 && (await e.locator('[data-fe-origine="oui"]').count()) === 1 && (await e.locator('[data-fe-origine-ajouter]').count()) === 0);
  await valider(e); await page.waitForTimeout(800); d = await db(page);
  ok('6 : enregistré — plus aucune entrée pour le remontage dans la base (formulaire d’origine)', !(d.formulaires || []).some((x) => x.id === 'remontage'));
  await fermer(page);
  ok('aucune erreur de page (bureau)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
{ // anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, date: '2026-11-27T10:00:00', init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  const ov = () => page.locator('.overlay').last();
  await ouvrirOp(page, 'filtration'); const f = ov(); const t = await txt(f);
  ok('7 : anglais au téléphone — « Filtration rating (µm) », « Turbidity after (NTU) », « More fields (4) », aucun mot français', /Filtration rating \(µm\)/i.test(t) && /Turbidity after \(NTU\)/i.test(t) && /More fields \(4\)/i.test(t) && !/Seuil|Turbidité|relevés|Plus de/i.test(t), t.slice(0, 700));
  await f.locator('[data-champs-replies] summary').click(); await page.waitForTimeout(300);
  const o = await f.locator('[data-champ-perso="ointegrite"] option').evaluateAll((x) => x.map((y) => y.textContent));
  ok('7 : … choix traduits (« Not done », « Compliant », « Non-compliant »), valeurs gardées en français', o.includes('Not done') && o.includes('Compliant') && (await f.locator('[data-champ-perso="ointegrite"] option').evaluateAll((x) => x.map((y) => y.value))).includes('Non réalisé'), o);
  const large = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth + 1);
  ok('7 : la page ne dépasse pas la largeur de l’écran', !large);
  await page.screenshot({ path: SC + '/shots/t167-tel-en.png' });
  await fermer(page); await ouvrirOp(page, 'remontage'); const f2 = ov(); const t2 = await txt(f2);
  ok('7 : remontage en anglais — « Duration », « Volume pumped over (hL) », « Aeration », unité « minutes »', /Duration/i.test(t2) && /Volume pumped over \(hL\)/i.test(t2) && /Aeration/i.test(t2) && /minutes/.test(await txt(f2.locator('[data-duree-unite="oduree"]'))), t2.slice(0, 600));
  ok('aucune erreur de page (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt167 : TOUT PASSE'); process.exit(ko ? 1 : 0);
