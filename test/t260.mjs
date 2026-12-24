// 0.179.0-alpha.1 : formulaires personnalisables du carnet de pressoir, de la réception de moûts (un champ par moût) et de l'habillage ;
// condition vérifiée pour chaque « autre contenant » ; « Ensuite ? » sur plusieurs cuves (analyse, échantillon codé, planifier) ; fiche à
// remplir complétée et condition écrite ; échange du catalogue (formulaire seul) ; résumé du journal en allemand au téléphone, rien ne
// dépasse de l'écran. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const choisir = async (page, l, t) => { await l.click(); await l.fill(t); await page.waitForTimeout(250); await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await page.waitForTimeout(300); };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(400); const j = page.getByRole('tab', { name: /^(Journal|Log)/ }); if (await j.count()) { await j.first().click(); await page.waitForTimeout(300); } if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('button[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); } await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const DATE = '2026-11-27T10:00:00';
// réglages posés dans la base enregistrée avec les fonctions du moteur, puis rechargement
const regler = async (page) => { await page.evaluate(() => { /* eslint-disable no-undef */
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const blanc = { mode: 'toutes', conditions: [{ type: 'couleur', valeurs: ['blanc'] }] };
  const R = [formulaireSave(d, 'pressurage', { champs: { heureFin: { obligatoire: true } }, perso: [{ label: 'Programme de pressurage', type: 'liste', options: ['Sélectif', 'Classique'], obligatoire: true }] }, 'marc'),
    formulaireSave(d, 'entree_mout', { champs: {}, perso: [{ label: 'Température du moût', type: 'nombre', unite: '°C', ligne: true }] }),
    formulaireSave(d, 'habillage', { champs: {}, perso: [{ label: 'Ligne d’étiquetage', type: 'texte', obligatoire: true }] }),
    formulaireSave(d, 'suivi', { champs: {}, perso: [{ label: 'Limpidité', type: 'nombre', si: blanc }] }),
    ensuiteSet(d, 'suivi', [{ catId: '@analyse', jours: 3 }, { catId: '@echantillon', jours: 0 }])];
  if (R.some((r) => !r.ok)) throw new Error(JSON.stringify(R)); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }); await page.reload(); await page.waitForTimeout(1300); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: DATE }); await page.waitForTimeout(500); await regler(page);
  const ov = () => page.locator('.overlay').last(); let f; let d;
  // 1. carnet de pressoir
  await page.click('#tab-pressoir'); await page.waitForTimeout(500); await page.getByRole('tab', { name: /Pressurages/ }).click(); await page.waitForTimeout(500);
  await page.locator('[data-nouveau-marc]').click(); await page.waitForTimeout(600); f = ov();
  ok('1 : nouveau marc — « ⚙ Personnaliser ce formulaire », champ ajouté « Programme de pressurage »', (await f.locator('[data-form-propre="pressurage"]').count()) === 1 && /Programme de pressurage/.test(await txt(f)));
  await f.locator('[data-form-propre-personnaliser]').click(); await page.waitForTimeout(500); let ed = ov();
  ok('1 : éditeur — mentions du carnet toujours affichées (TAV en puissance, bourbes), jamais masquables ; heure de fin obligatoire', (await ed.locator('[data-fe-type="marc"]').count()) === 1 && (await ed.locator('[data-fe-champ="tavp"] button[role=radio]:not([disabled])').count()) === 0 && /carnet de pressoir/.test(await txt(ed.locator('[data-fe-champ="bourbesL"]'))) && await ed.locator('input[aria-label="Obligatoire : Heure de fin"]').isChecked(), await txt(ed.locator('[data-fe-champ="tavp"]')));
  await page.screenshot({ path: `${SC}/shots/t260-marc-editeur.png` });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 6000 }).catch(() => null), ed.locator('[data-fe-exporter]').click()]); let J = null; if (dl) J = JSON.parse(fs.readFileSync(await dl.path(), 'utf8'));
  ok('1 : « ⬇ Exporter ce formulaire » — fichier avec ce seul formulaire', !!J && J.partiel === true && J.formulaires.length === 1 && J.formulaires[0].id === 'pressurage', J);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  { const c = page.locator('[data-cfm-ok]'); if (await c.count()) { await c.click(); await page.waitForTimeout(300); } }
  // 2. réception de moûts : un champ par moût
  await ouvrirOp(page, 'entree_mout'); f = ov();
  ok('2 : réception de moûts — « Température du moût » dans la carte du moût', (await f.locator('[data-mout-champs]').count()) === 1 && /Température du moût/.test(await txt(f.locator('[data-mout-champs]').first())));
  await f.getByRole('button', { name: /＋.*(moût|compartiment)/i }).first().click(); await page.waitForTimeout(400); ok('2 : … un second moût a le sien', (await f.locator('[data-mout-champs]').count()) === 2);
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); { const c = page.locator('[data-cfm-ok]'); if (await c.count()) { await c.click(); await page.waitForTimeout(300); } }
  // 3. relevé sur trois cuves : condition par contenant
  await ouvrirOp(page, 'suivi'); f = ov(); await choisir(page, f.locator('[data-champ="portionId"] input').first(), 'P26-03-C'); await f.locator('[data-champ="densite"] input').first().fill('1,001'); await f.getByLabel('Limpidité').first().fill('3');
  for (const [i, c] of [[0, 'P26-04-C'], [1, 'ROU-25']]) { await f.locator('[data-op-autre-ajouter]').click(); await page.waitForTimeout(250); await choisir(page, f.locator(`[data-op-autre="${i}"] input`).first(), c); await f.locator(`[data-op-autre-val="${i}:densite"]`).fill('1,002'); }
  await page.waitForTimeout(500); const T = f.locator('[data-op-autres-table]');
  ok('3 : trois cuves — « Limpidité » demandée pour l’autre blanc (repère 3), « — » pour le rouge', (await T.locator('[data-op-autre="0"] [data-op-autre-champ]').getAttribute('placeholder')) === '3' && (await T.locator('[data-op-autre="1"] [data-op-autre-champ]').count()) === 0 && (await T.locator('[data-op-autre="1"] [data-op-autre-sans-objet]').count()) === 1, await txt(T));
  await page.screenshot({ path: `${SC}/shots/t260-contenants.png` });
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(1000); d = await db(page); const G = d.ops.filter((o) => o.type === 'suivi' && o.groupe).slice(-3);
  ok('3 : trois relevés enregistrés ; valeur écrite pour les deux blancs seulement', G.length === 3 && G.map((o) => (o.champs || []).length).join() === '1,1,0', G.map((o) => o.champs));
  // 4. « Ensuite ? » pour les trois cuves
  ok('4 : message « Ensuite : Analyse à saisir, Échantillon codé à prélever »', /Ensuite : Analyse à saisir, Échantillon codé à prélever/.test(await page.locator('[data-toast]').innerText().catch(() => '')));
  await page.locator('[data-toast-action]').click(); await page.waitForTimeout(500); let e = page.locator('[data-ensuite]');
  ok('4 : trois cuves nommées ; analyse : un bouton par cuve', (await e.locator('[data-ensuite-cuves="3"]').count()) === 2 && (await e.locator('[data-ensuite-saisir-cuve]').count()) === 3, await txt(e));
  await page.screenshot({ path: `${SC}/shots/t260-ensuite.png` });
  await e.locator('[data-ensuite-saisir="1"]').click(); await page.waitForTimeout(600); ok('4 : échantillon codé — formulaire de prélèvement au-dessus, une ligne par cuve', (await page.locator('[data-ech-form] [data-ech-ligne]').count()) === 3 && await page.locator('[data-ech-form]').isVisible());
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); { const c = page.locator('[data-cfm-ok]'); if (await c.count()) { await c.click(); await page.waitForTimeout(300); } }
  const n0 = (await db(page)).previsions.length; await page.locator('[data-ensuite-planifier="0"]').click(); await page.waitForTimeout(700); d = await db(page); const pv = d.previsions.slice(n0);
  ok('4 : analyse planifiée — une ligne « À réaliser » par cuve, le 30/11', pv.length === 3 && pv.every((p) => p.date === '2026-11-30' && p.f.planifiePour === '@analyse'), pv);
  await page.locator('[data-ensuite-fermer]').click(); await page.waitForTimeout(300);
  await page.click('#tab-previsions'); await page.waitForTimeout(600); const lg = page.locator('tr', { hasText: 'Analyse à saisir' }).first(); await lg.getByRole('button', { name: /Valider|Ouvrir/ }).first().click(); await page.waitForTimeout(600);
  ok('4 : « Valider » ouvre la saisie d’une analyse, pas une sortie de vin', /Nouvelle analyse/.test(await txt(ov())), (await txt(ov())).slice(0, 200)); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. habillage : champ ajouté obligatoire
  await page.click('#tab-degorgement'); await page.waitForTimeout(400); await page.getByRole('tab', { name: /Habillage/ }).click(); await page.waitForTimeout(500);
  const bh = page.getByRole('button', { name: '＋ Habillage', exact: true }).first(); if (await bh.count() && await bh.isEnabled()) {
    await bh.click(); await page.waitForTimeout(600); f = ov(); ok('5 : habillage — formulaire personnalisable, « Ligne d’étiquetage »', (await f.locator('[data-form-propre="habillage"]').count()) === 1 && /Ligne d’étiquetage/.test(await txt(f)));
    await f.locator('[data-champ="srcLot"] select').first().selectOption({ index: 1 }); await page.waitForTimeout(300);
    const nb = f.locator('[data-champ="nb"] input').first(); if (!(await nb.inputValue())) await nb.fill('6'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
    ok('5 : sans le champ obligatoire — refusé sous le champ, rien d’enregistré', /Ligne d’étiquetage.*obligatoire/.test(await txt(f)), (await txt(f)).slice(0, 400)); await f.getByLabel('Ligne d’étiquetage').first().fill('Ligne 2'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
    ok('5 : enregistré, valeur dans la liste', /Ligne d’étiquetage : Ligne 2/.test(await txt(page.locator('main')))); } else ok('5 : bouton « ＋ Habillage » disponible', false);
  // 6. fiche à remplir : champ conditionnel et sa condition
  await ouvrirOp(page, 'suivi'); f = ov(); await choisir(page, f.locator('[data-champ="portionId"] input').first(), 'P26-03-C'); await f.getByRole('button', { name: /Fiche à remplir/ }).click(); await page.waitForTimeout(900);
  ok('6 : fiche à remplir — colonne « Limpidité » et sa condition à côté', /Limpidité/.test(await txt(ov())) && (await ov().locator('[data-fiche-si]').count()) >= 1 && /si/i.test(await txt(ov().locator('[data-fiche-si]').first())), (await txt(ov())).slice(0, 500));
  await page.screenshot({ path: `${SC}/shots/t260-fiche.png` });
  ok('aucune erreur de page', !errors.length, errors); await browser.close();
}
{ // 7. allemand au téléphone : résumé traduit, données gardées, rien ne dépasse
  const init = { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'de'); } catch (e) {}" };
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, init }); await page.waitForTimeout(500); await regler(page);
  const large = () => page.evaluate(() => { const E = [document.documentElement, ...document.querySelectorAll('.overlay .sheet')]; return E.every((x) => x.getBoundingClientRect().right <= window.innerWidth + 1 && x.scrollWidth <= Math.max(x.clientWidth, window.innerWidth) + 1); });
  await page.click('#tab-ops'); await page.waitForTimeout(700); const R = page.locator('[data-op-resume="de"]'); const L = (await R.allInnerTexts()).join(' | ');
  ok('7 : journal — mots fixes traduits, cuves et lots gardés', (await R.count()) > 5 && !/ sortis de |pertes :|densité |flacons|mesuré /.test(L) && /Verluste:|Dichte |Flaschen|entnommen/.test(L) && /Cuve \w+/.test(L), L.slice(0, 700)); ok('7 : … page à la largeur de l’écran', await large());
  await page.evaluate(() => window.scrollTo(0, 0)); await ouvrirOp(page, 'suivi').catch(() => null); let f = page.locator('.overlay').last(); ok('7 : relevé ouvert, à la largeur de l’écran', (await f.count()) === 1 && await large());
  await page.keyboard.press('Escape'); await page.waitForTimeout(400); { const c = page.locator('[data-cfm-ok]'); if (await c.count()) { await c.click(); await page.waitForTimeout(300); } }
  await page.click('#tab-pressoir'); await page.waitForTimeout(500); await page.locator('main [role=tab]').nth(1).click(); await page.waitForTimeout(500); await page.locator('[data-nouveau-marc]').click(); await page.waitForTimeout(600); f = page.locator('.overlay').last();
  ok('7 : marc au téléphone — « Dieses Formular anpassen », à la largeur de l’écran', /Dieses Formular anpassen/.test(await txt(f)) && await large(), (await txt(f)).slice(0, 300));
  await f.locator('[data-form-propre-personnaliser]').click(); await page.waitForTimeout(600); f = page.locator('.overlay').last(); ok('7 : éditeur — « Kelterbuch », « ⬇ Dieses Formular exportieren », à la largeur de l’écran', /Kelterbuch/.test(await txt(f)) && /Dieses Formular exportieren/.test(await txt(f)) && await large()); await page.screenshot({ path: `${SC}/shots/t260-tel.png` });
  ok('aucune erreur de page', !errors.length, errors); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
