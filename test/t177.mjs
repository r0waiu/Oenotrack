// 0.104.0-alpha.1 (audit des opérations, lot 6, seconde partie) : dégorgement détaillé (bouteilles écartées par motif, refus sous le
// champ, liqueur par bouteille, « Valider et lot suivant ») ; transvasage (flacons remplis, règle du cahier des charges, alertes, lot
// fini en quarts, registre, déclaration de transvasement préparée et déposée) ; inventaire des bouteilles (manquant, bouteilles
// trouvées ailleurs → déplacement) ; mise en bouteille (bag-in-box, conditionnement de l'exploitation, masqué, « lot suivant ») ;
// document expérimental désactivé ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const lot = (page, code) => page.evaluate((c) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const l = Object.values(R.lots).find((x) => x.code === c); const t = R.tir[l.id] || {};
  return { id: l.id, nb: t.nb || 0, stade: l.stade, sortis: t.sortis || {}, deg: t.deg || 0, tas: (t.tas || []).filter((x) => x.nb > 0).map((x) => `${x.stade}@${x.place ? (d.emplacements.find((e) => e.id === x.place) || {}).nom : '-'}:${x.nb}`).sort().join('+') }; }, code);
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
const sous = async (page, racine, nom) => { await page.locator(`${racine} [role=tab]`, { hasText: nom }).first().click(); await page.waitForTimeout(500); };
const choisir = async (page, loc, texte) => { const tag = await loc.evaluate((e) => e.tagName);
  if (tag === 'SELECT') { const v = await loc.evaluate((e, t) => ([...e.options].find((o) => o.textContent.includes(t)) || {}).value, texte); await loc.selectOption(v); }
  else { await loc.click(); await loc.fill(texte); await page.waitForTimeout(200); await loc.locator('xpath=..').locator('[role=option]').first().click(); } await page.waitForTimeout(300); };
const champ = (f, k) => f.locator(`[data-champ="${k}"] select, [data-champ="${k}"] input`).first();
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 } });
  const ov = () => page.locator('.overlay').last();
  const T0 = await lot(page, 'T26-01');
  // préparation : remuage de 2 000 bouteilles (seules les bouteilles sur pointes se dégorgent)
  await page.evaluate((id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = opSave(d, { type: 'etape', sousType: 'remuage', date: '2026-11-20', lotId: id, newStade: 'sur_pointes', nb: 2000 }); if (!r.ok) throw new Error(r.msg); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, T0.id);
  await page.reload(); await page.waitForTimeout(1500);
  const T1 = await lot(page, 'T26-01');
  ok('préparation : 2 000 bouteilles de T26-01 sur pointes', /sur_pointes@-:2000/.test(T1.tas), T1);

  // 1. dégorgement détaillé
  await page.click('#tab-degorgement'); await page.waitForTimeout(600);
  ok('1 : Dégorgement — quatre pages, dont « Transvasage »', (await page.locator('[data-degorgement] [role=tab]').count()) === 4 && /Transvasage/.test(await txt(page.locator('[data-degorgement] [role=tablist]').first())), await txt(page.locator('[data-degorgement] [role=tablist]').first()));
  await page.getByRole('button', { name: '＋ Nouveau dégorgement' }).click(); await page.waitForTimeout(500); let f = ov();
  await choisir(page, champ(f, 'sourceLotId'), 'T26-01'); await champ(f, 'nb').fill('500');
  ok('1 : aide des bouteilles écartées, aucun motif au départ', (await f.locator('[data-deg-ecartees]').getAttribute('data-deg-ecartees')) === '0' && /Couleuses, flacons sans pression/.test(await txt(f.locator('[data-deg-ecartees]'))), await txt(f.locator('[data-deg-ecartees]')));
  await f.locator('[data-deg-ecart-ajouter]').click(); await f.locator('[data-deg-ecart-ajouter]').click(); await page.waitForTimeout(200);
  await f.getByLabel('Motif des flacons écartés 1').selectOption('couleuse'); await f.getByLabel('Flacons écartés 1', { exact: true }).fill('8');
  await f.getByLabel('Motif des flacons écartés 2').selectOption('autre'); await f.getByLabel('Flacons écartés 2', { exact: true }).fill('4');
  await valider(f); await page.waitForTimeout(500);
  ok('1 : motif « Autre » sans précision → refus sous le champ, rien d’enregistré', /Précisez le motif/.test(await txt(f.locator('[data-deg-ecart="1"]'))) && (await lot(page, 'T26-01')).nb === T1.nb, (await txt(f)).slice(0, 400));
  await f.getByLabel('Précision du motif 2').fill('bidule resté dans le col');
  ok('1 : total « 512 bouteilles prises sur lattes : 500 dégorgées, 12 écartées (2,3 %) »', /512 flacons pris sur lattes : 500 dégorgés, 12 écartés \(2,3 %\)/.test(await txt(f.locator('[data-deg-ecart-total]'))), await txt(f.locator('[data-deg-ecartees]')));
  // liqueur par bouteille : dosage 8 g/L, liqueur à 600 g/L → 10 mL par bouteille, 5 L pour 500 bouteilles
  await champ(f, 'dosageGL').fill('8'); await f.locator('[data-deg-titre]').fill('600'); await page.waitForTimeout(300);
  ok('1 : liqueur par bouteille — « 10 mL de liqueur par bouteille, 5 L pour 500 bouteilles »', /Soit 10 mL de liqueur par flacon, 5 L pour 500 flacons/.test(await txt(f.locator('[data-deg-liqueur]'))), await txt(f.locator('[data-deg-liqueur]')));
  const code1 = await champ(f, 'code').inputValue();
  await page.screenshot({ path: SC + '/shots/t177-1-degorgement.png' });
  ok('1 : bouton « ✓ Valider et lot suivant » proposé', (await f.locator('[data-lot-suivant]').count()) === 1);
  await f.locator('[data-lot-suivant]').click(); await page.waitForTimeout(900);
  let d = await db(page); const o1 = d.ops.filter((o) => o.type === 'degorgement').sort((a, b) => b.seq - a.seq)[0]; const T2 = await lot(page, 'T26-01');
  ok('1 : dégorgement enregistré — 500 dégorgées, 12 écartées par motif, liqueur 600 g/L ; 512 bouteilles sorties du lot', o1 && o1.nb === 500 && o1.ecartees.length === 2 && o1.ecartees[0].motif === 'couleuse' && o1.ecartees[1].precision === 'bidule resté dans le col' && o1.liqueur.titreGL === 600 && T2.nb === T1.nb - 512 && T2.sortis.ecart === 12 && /sur_pointes@-:1488/.test(T2.tas), { o1, T2 });
  f = ov();
  ok('1 : le formulaire se rouvre pour le lot suivant — nouveau code, dosage et titre gardés, lot et nombre à saisir', (await page.locator('.overlay').count()) === 1 && (await champ(f, 'code').inputValue()) !== code1 && (await champ(f, 'dosageGL').inputValue()) === '8' && (await f.locator('[data-deg-titre]').inputValue()) === '600' && (await champ(f, 'nb').inputValue()) === '', { code: await champ(f, 'code').inputValue(), nb: await champ(f, 'nb').inputValue() });
  await fermer(page);
  ok('1 : journal — « 500 bouteilles · 12 écartée(s) »', /500 flacons · 12 écarté\(s\)/.test(await page.evaluate((id) => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return opSummary(x, replay(x), x.ops.find((o) => o.id === id)); }, o1.id)));

  // 2. transvasage
  await sous(page, '[data-degorgement]', 'Transvasage');
  ok('2 : page Transvasage — aide, aucun transvasage, déclarations (document expérimental activé par le harnais)', (await page.locator('[data-transvasages]').count()) === 1 && /Aucun transvasage enregistré/.test(await txt(page.locator('[data-transvasages]'))) && (await page.locator('[data-decl-transvs]').count()) === 1, (await txt(page.locator('[data-transvasages]'))).slice(0, 300));
  await page.locator('[data-transvasage-nouveau]').click(); await page.waitForTimeout(500); f = ov();
  await choisir(page, champ(f, 'sourceLotId'), 'T26-01'); await champ(f, 'nb').fill('80'); await page.waitForTimeout(300);
  ok('2 : formulaire « Transvasage » — flacons remplis, règle du cahier des charges de Champagne, déclaration rappelée', /Transvasage/.test(await txt(f.locator('.sheet-h').first())) && (await f.locator('[data-transvasage]').count()) === 1 && /moins de 75 cL ou de plus de 150 cL/.test(await txt(f.locator('[data-transvasage-regle]'))) && (await f.locator('[data-transvasage-declaration]').count()) === 1, (await txt(f.locator('[data-transvasage]'))).slice(0, 500));
  await f.getByLabel('Format des flacons 1').selectOption('bouteille'); await f.locator('[data-transvasage-nb="0"]').fill('80'); await f.locator('[data-transvasage-temp]').fill('8'); await page.waitForTimeout(300);
  ok('2 : alertes — format « Bouteille (75 cL) » hors du cahier des charges, remplissage au-dessus de 5 °C (jamais un refus)', (await f.locator('[data-transvasage-alerte="format"]').count()) === 1 && (await f.locator('[data-transvasage-alerte="temp"]').count()) === 1, await txt(f.locator('[data-transvasage]')));
  await f.getByLabel('Format des flacons 1').selectOption('quart'); await f.locator('[data-transvasage-nb="0"]').fill('400'); await page.waitForTimeout(200); await valider(f); await page.waitForTimeout(500);
  ok('2 : 400 quarts (80 L) pour 80 bouteilles vidées (60 L) → refus sous les flacons', /dépasse celui des flacons vidés/.test(await txt(f.locator('[data-transvasage]'))) && !(await db(page)).ops.some((o) => o.sousType === 'transvasage'), (await txt(f.locator('[data-transvasage]'))).slice(0, 300));
  await f.locator('[data-transvasage-nb="0"]').fill('295'); await f.locator('[data-transvasage-temp]').fill('4'); await f.getByLabel('Heure du début du transvasage').fill('08:30'); await f.getByLabel('Contre-pression', { exact: true }).fill('6'); await f.getByLabel('Gaz de contre-pression').fill('azote');
  await page.waitForTimeout(300);
  ok('2 : volumes — « Bouteilles vidées : 0,60 hL · flacons remplis : 0,59 hL · écart : 0,01 hL », plus d’alerte', /Flacons vidés : 0,60 hL · flacons remplis : 0,59 hL · écart : 0,01 hL/.test(await txt(f.locator('[data-transvasage-volumes]'))) && !(await f.locator('[data-transvasage-alerte]').count()), await txt(f.locator('[data-transvasage]')));
  await champ(f, 'code').fill('LF177-Q'); await page.screenshot({ path: SC + '/shots/t177-2-transvasage.png' });
  await valider(f); await page.waitForTimeout(900); await fermer(page);
  d = await db(page); const tv = d.ops.find((o) => o.sousType === 'transvasage'); const fq = (d.lotsFinis || []).find((x) => x.code === 'LF177-Q'); const T3 = await lot(page, 'T26-01');
  ok('2 : transvasage enregistré — 80 bouteilles vidées, lot fini de 295 quarts, 4 °C, 6 bar', tv && tv.nb === 80 && tv.transvasage.formats[0].format === 'quart' && tv.transvasage.volAvantL === 60 && tv.transvasage.volApresL === 59 && tv.transvasage.tempC === 4 && fq && fq.nb === 295 && fq.transvasage === true && fq.formats[0].format === 'quart' && T3.nb === T2.nb - 80, { tv, fq });
  let t = await txt(page.locator('[data-transvasages]'));
  ok('2 : liste — 295 × Quart, 0,60 → 0,59 hL, 4 °C · 6 bar ; un transvasage sans déclaration', /295 × Quart/.test(t) && /0,60 → 0,59/.test(t) && /4 °C · 6 bar/.test(t) && (await page.locator('[data-transvasages-sans-declaration]').getAttribute('data-transvasages-sans-declaration')) === '1', t.slice(0, 600));
  // déclaration de transvasement
  await page.locator('[data-decl-transv-nouvelle]').click(); await page.waitForTimeout(500); f = ov();
  ok('2 : déclaration préparée — une ligne reprise du transvasage (lot, Champagne, volumes, flacons)', (await f.locator('[data-decl-transv-ligne]').count()) === 1 && (await f.getByLabel('Lot, ligne 1').inputValue()) === 'LF177-Q' && /Champagne/.test(await f.getByLabel('Nature, ligne 1').inputValue()) && (await f.getByLabel('Volume après, ligne 1').inputValue()) === '59' && /295 × Quart/.test(await f.getByLabel('Type de flacons, ligne 1').inputValue()), (await txt(f)).slice(0, 400));
  await f.locator('[data-champ="declarant"] input').first().fill('Domaine fictif T177'); await valider(f); await page.waitForTimeout(700); f = ov();
  ok('2 : fiche de la déclaration — n° TV-…, brouillon, document avec filigrane et destinataire', /TV-\d{4}-01 · brouillon/.test(await txt(f)) && (await f.locator('[data-decl-transv-rapport]').count()) === 1 && /organisme de défense et de gestion/.test(await txt(f.locator('[data-decl-transv-destinataires]'))) && (await f.locator('.doc-exp-filigrane').count()) >= 1, (await txt(f)).slice(0, 500));
  await page.screenshot({ path: SC + '/shots/t177-3-declaration.png' });
  await f.locator('[data-decl-transv-deposer]').click(); await page.waitForTimeout(400); await ov().locator('input[aria-label="Référence du dépôt"]').fill('AR-T177'); await valider(ov()); await page.waitForTimeout(600);
  d = await db(page); const dt = (d.declarationsTransvasage || [])[0];
  ok('2 : déclaration déposée et figée (référence, instantané), plus de transvasage sans déclaration', dt && dt.statut === 'deposee' && dt.reference === 'AR-T177' && dt.instantane && dt.opIds[0] === tv.id && !(await page.locator('[data-transvasages-sans-declaration]').count()), dt);
  await fermer(page);

  // 3. inventaire des bouteilles
  await page.click('#tab-cave'); await page.waitForTimeout(600); await sous(page, '[data-cave]', 'Flacons');
  await page.locator('[data-bt-inventaire-ouvrir]').click(); await page.waitForTimeout(600); f = ov();
  const nL = Number(await f.locator('[data-bt-inventaire]').getAttribute('data-bt-inventaire'));
  const cles = await f.locator('[data-bt-inventaire-ligne]').evaluateAll((L) => L.map((x) => ({ cle: x.getAttribute('data-bt-inventaire-ligne'), t: x.innerText.replace(/\s+/g, ' ') })));
  const lT = cles.find((x) => x.cle.startsWith(T0.id) && /Tiré/i.test(x.t)); const lP = cles.find((x) => x.cle.startsWith(T0.id) && /pointes/i.test(x.t));
  ok('3 : inventaire — une ligne par tas (T26-01 : bouteilles tirées et bouteilles sur pointes)', nL >= 2 && !!lT && !!lP, cles);
  const attT = Number((lT.t.match(/(\d[\d\s]*)\s*$/) || [])[1]) || 0; const TT = await lot(page, 'T26-01'); const nTire = Number((TT.tas.match(/tire@-:(\d+)/) || [])[1]); const nPt = Number((TT.tas.match(/sur_pointes@-:(\d+)/) || [])[1]);
  await f.locator(`[data-bt-inventaire-compte="${lT.cle}"]`).fill(String(nTire - 5)); await f.locator(`[data-bt-inventaire-compte="${lP.cle}"]`).fill(String(nPt)); await page.waitForTimeout(300);
  ok('3 : écart − 5 sur les bouteilles tirées, « conforme » sur les bouteilles sur pointes', /− 5/.test(await txt(f.locator(`[data-bt-inventaire-ecart="${lT.cle}"]`))) && /conforme/.test(await txt(f.locator(`[data-bt-inventaire-ecart="${lP.cle}"]`))) && /2 ligne\(s\) comptée\(s\)/.test(await txt(f.locator('[data-bt-inventaire-bilan]'))), await txt(f.locator('[data-bt-inventaire-bilan]')));
  await page.screenshot({ path: SC + '/shots/t177-4-inventaire.png' });
  await valider(f); await page.waitForTimeout(900); await fermer(page);
  d = await db(page); const inv = d.ops.filter((o) => o.inventaire && o.inventaire.bouteilles); const T4 = await lot(page, 'T26-01');
  ok('3 : un seul écart enregistré — 5 bouteilles manquantes (saisie groupée « inventaire »), stock recalé', inv.length === 1 && inv[0].type === 'casse' && inv[0].nb === 5 && inv[0].sortie.nature === 'inventaire' && inv[0].groupe.inventaire === true && T4.nb === TT.nb - 5 && T4.sortis.inventaire === 5, { inv, T4 });

  // 4. mise en bouteille : conditionnements
  await page.click('#tab-mise'); await page.waitForTimeout(600); await sous(page, '[data-mise]', 'Réglages');
  ok('4 : Mise en bouteille › ⚙ Réglages — bouteilles, bag-in-box, fûts et kegs', (await page.locator('[data-conditionnements]').count()) === 1 && (await page.locator('[data-conditionnement="bib5"]').count()) === 1 && (await page.locator('[data-conditionnement="fut30"]').count()) === 1, (await txt(page.locator('[data-conditionnements]'))).slice(0, 400));
  await page.locator('[data-conditionnement-nouveau]').click(); await page.waitForTimeout(400); f = ov(); await valider(f); await page.waitForTimeout(300);
  ok('4 : conditionnement sans nom → refus sous le champ', /Indiquez le nom du conditionnement/.test(await txt(f)), (await txt(f)).slice(0, 200));
  await f.getByLabel('Nom du conditionnement').fill('Cubi'); await f.getByLabel('Contenance du conditionnement').fill('20'); await page.waitForTimeout(200);
  ok('4 : aperçu « Cubi (20 L) »', /Cubi \(20 L\)/.test(await txt(f.locator('[data-conditionnement-apercu]'))));
  await valider(f); await page.waitForTimeout(600);
  await page.locator('[data-conditionnement-masquer="fut30"]').click(); await page.waitForTimeout(500);
  d = await db(page); const cubi = (d.lists.conditionnements || []).find((x) => x.label === 'Cubi');
  ok('4 : « Cubi » ajouté (20 L, bag-in-box), « Fût ou keg (30 L) » masqué', cubi && cubi.L === 20 && cubi.genre === 'bib' && (d.lists.conditionnements || []).some((x) => x.id === 'fut30' && x.masque) && (await page.locator('[data-conditionnement="fut30"]').getAttribute('data-masque')) === 'oui', d.lists.conditionnements);
  await sous(page, '[data-mise]', 'Mettre'); await page.locator('[data-mise-nouvelle]').click(); await page.waitForTimeout(500); f = ov();
  const optsF = await f.getByLabel('Format 1', { exact: true }).locator('option').evaluateAll((L) => L.map((x) => x.textContent));
  ok('4 : formulaire de mise — bag-in-box et « Cubi (20 L) » proposés, « Fût ou keg (30 L) » masqué', optsF.includes('Bag-in-box (5 L)') && optsF.includes('Cubi (20 L)') && !optsF.includes('Fût ou keg (30 L)') && optsF.includes('Fût ou keg (20 L)'), optsF);
  const cuves = await f.getByLabel('Cuve prélevée 1').locator('option').evaluateAll((L) => L.map((x) => x.value).filter(Boolean));
  await f.getByLabel('Cuve prélevée 1').selectOption(cuves[cuves.length - 1]); await page.waitForTimeout(200); await f.getByLabel('Volume pris dans la cuve 1').fill('305');
  await f.getByLabel('Format 1', { exact: true }).selectOption('bib5'); await f.getByLabel('Cols format 1').fill('40'); await f.getByRole('button', { name: '＋ Format ou conditionnement' }).click(); await page.waitForTimeout(200);
  await f.getByLabel('Format 2', { exact: true }).selectOption(cubi.id); await f.getByLabel('Cols format 2').fill('5'); await f.getByLabel('Type de bouchage').selectOption('vis'); await page.waitForTimeout(300);
  ok('4 : volumes — 40 bag-in-box de 5 L et 5 cubis de 20 L = 3,00 hL mis', /mis : 3,00 hL/.test(await txt(f.locator('[data-mise-volumes]'))), await txt(f.locator('[data-mise-volumes]')));
  await page.screenshot({ path: SC + '/shots/t177-5-mise.png' });
  await f.locator('[data-lot-suivant]').click(); await page.waitForTimeout(1000);
  d = await db(page); const mise = d.ops.find((o) => o.sousType === 'mise_bouteille'); const fm = (d.lotsFinis || []).find((x) => x.opId === (mise || {}).id);
  ok('4 : mise enregistrée — lot fini de 45 unités (40 × 5 L + 5 × 20 L), contenance gardée avec chaque format', mise && mise.formats.length === 2 && mise.formats[1].format === cubi.id && mise.formats[1].L === 20 && fm && fm.nb === 45 && Math.abs(fm.formats.reduce((s, x) => s + x.nb * x.L, 0) - 300) < 1e-6, { mise: mise && mise.formats, fm });
  f = ov();
  ok('4 : « Valider et lot suivant » — le formulaire se rouvre : bouchage et formats gardés, nombres et cuve à saisir, nouveau n° de lot', (await page.locator('.overlay').count()) === 1 && (await f.getByLabel('Type de bouchage').inputValue()) === 'vis' && (await f.getByLabel('Format 1', { exact: true }).inputValue()) === 'bib5' && (await f.getByLabel('Cols format 1').inputValue()) === '' && (await f.getByLabel('Cuve prélevée 1').inputValue()) === '' && (await f.getByLabel('N° de lot de la mise').inputValue()) !== ((d.lots.find((l) => l.id === mise.lotId) || {}).code), { lot: await f.getByLabel('N° de lot de la mise').inputValue() });
  await fermer(page);
  ok('aucune erreur de page', errors.length === 0, errors);
  await browser.close();
}
// 5. document expérimental désactivé ; anglais au téléphone
{
  const { browser, page, errors } = await open({ experimental: false, viewport: { width: 1280, height: 1000 } });
  await page.click('#tab-degorgement'); await page.waitForTimeout(500); await sous(page, '[data-degorgement]', 'Transvasage');
  ok('5 : document non activé — ni déclarations ni case à cocher, mais le transvasage et son registre restent', (await page.locator('[data-transvasage-doc-inactif]').count()) === 1 && !(await page.locator('[data-decl-transvs]').count()) && (await page.locator('[data-transvasage-nouveau]').count()) === 1);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, locale: 'en-GB' });
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-degorgement'); await page.waitForTimeout(700);
  let t = await txt(page.locator('main'));
  const large = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.locator('[data-degorgement] [role=tab]').last().click(); await page.waitForTimeout(600); t = await txt(page.locator('[data-transvasages]'));
  ok('5 : anglais au téléphone — page du transvasage traduite, aucune largeur au-delà de l’écran', !/Transvasages|Aucun transvasage|Déclarations de transvasement|bouteilles dégorgées|flacons dégorgés/.test(t) && large <= 2, { t: t.slice(0, 500), large });
  await page.screenshot({ path: SC + '/shots/t177-6-anglais.png' });
  await page.click('#tab-cave'); await page.waitForTimeout(600); await page.locator('[data-bt-inventaire-ouvrir]').click(); await page.waitForTimeout(600);
  t = await txt(page.locator('.overlay').last());
  ok('5 : inventaire des bouteilles en anglais', !/Inventaire des bouteilles|Inventaire des flacons|Attendu|Compté|Bouteilles trouvées ailleurs|Flacons trouvés ailleurs|Sans emplacement|Lot de tirage/.test(t), (t.match(/.{0,60}(Inventaire des bouteilles|Inventaire des flacons|Attendu|Compté|Bouteilles trouvées ailleurs|Flacons trouvés ailleurs|Sans emplacement|Lot de tirage).{0,60}/g) || []).slice(0, 4));
  ok('5 : aucune erreur de page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUT PASSE'); process.exit(ko ? 1 : 0);
