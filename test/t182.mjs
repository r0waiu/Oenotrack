// 0.108.0-alpha.1 (étude des concurrents, lot A3 + E1) : échantillons codés et fichier du laboratoire — Analyses › Échantillons
// (prélever une cuve et une préparation, ligne vide refusée sous le champ, étiquettes à QR, feuille d'envoi, « envoyés ») ; import d'un
// tableur fictif au format long d'un laboratoire (une ligne par résultat) : rattachement par le code dans la référence du client,
// préparation analysée, libellé inconnu rattaché et retenu, ré-import signalé « déjà importée » ; colonnes indiquées pour un fichier
// qu'Œnotrack ne lit pas seul (format retenu) ; réglages ; prélèvement depuis la sélection de la Cuverie ; anglais au téléphone.
// Données et fichiers fictifs.
import { open, pick } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const DATE = '2026-12-13T10:00:00';
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; } return false; };
const ecrire = (nom, rows) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'RapportTableur'); const f = `${SC}/${nom}`; XLSX.writeFile(wb, f); return f; };
const ENT = ['Dossier', 'Echantillon', 'Client', 'Matrice', 'Date réception', 'Appellation', 'Cépage', 'Identification', 'Référence', 'Couleur', 'Millésime', 'Volume', 'Lieu-dit', 'Dosage', 'Méthode', 'Paramètre', 'Résultat', 'Unité', 'N° de commande', 'Référence client'];
const ligne = (ech, ident, meth, par, res, u, ref) => ['FX-261212-000001', ech, 'CLFX', 'vin', '12/12/2026', '', '', ident, '', '', '', '', '', '', meth, par, res, u, '', ref];
const onglet = async (page, txt) => { await page.locator('[role=tab]', { hasText: txt }).first().click(); await page.waitForTimeout(400); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE, routes });
  await page.click('#tab-analyses'); await page.waitForTimeout(600); await onglet(page, 'Échantillons');
  ok('1 : sous-onglet « Échantillons », vide au départ', (await page.locator('[data-echantillons="0"]').count()) === 1 && (await page.locator('[data-vide-action="echantillons"]').count()) === 1);
  await page.click('[data-ech-nouveau]'); await page.waitForTimeout(400);
  const F = page.locator('[data-ech-form]');
  await page.fill('[data-ech-labo]', 'Laboratoire fictif'); await page.fill('[data-ech-demandes]', 'SO2 libre et total');
  const cible = (i) => page.locator(`[data-ech-ligne="${i}"] input, [data-ech-ligne="${i}"] select`).first();
  const opts0 = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return echCiblesOptions(d, getR(d, '2026-12-13')).map((o) => o.label); });
  const cuve = opts0.find((x) => !/^Préparation/.test(x)); const prep = opts0.find((x) => /^Préparation/.test(x));
  ok('1 : cuves et préparations proposées', !!cuve && !!prep, opts0.slice(0, 6));
  await pick(page, cible(0), cuve.split(' · ')[0], cuve);
  await page.click('[data-ech-ajouter]'); await page.waitForTimeout(200);
  await page.click('.sheet-f button.btn-primary'); await page.waitForTimeout(500);
  const err = page.locator('[data-champ="lignes.1.cible"] .champ-erreur, [data-champ="lignes.1.cible"] ~ .champ-erreur, .champ-erreur');
  ok('2 : ligne vide refusée sous son champ', (await err.count()) >= 1 && /Ligne 2/.test(await err.first().innerText()), await err.count() ? await err.first().innerText() : '');
  await pick(page, cible(1), prep.replace('Préparation ', ''), prep);
  ok('2 : codes proposés EC26-0001 et EC26-0002', (await F.locator('[data-ech-code-propose="0"]').innerText()) === 'EC26-0001' && (await F.locator('[data-ech-code-propose="1"]').innerText()) === 'EC26-0002');
  await page.click('.sheet-f button.btn-primary'); await page.waitForTimeout(600);
  const codes = await page.locator('[data-ech-ligne-code]').evaluateAll((L) => L.map((x) => x.textContent));
  ok('3 : deux échantillons prélevés, en attente', codes.join() === 'EC26-0002,EC26-0001' || codes.sort().join() === 'EC26-0001,EC26-0002', codes);
  await page.click('[data-ech-etiquettes-ouvrir]'); await page.waitForTimeout(500);
  ok('3 : étiquettes des deux échantillons (QR = le code seul)', (await page.locator('[data-ech-etiquette]').count()) === 2 && (await page.locator('[data-ech-etiquette="EC26-0001"] [data-qr="EC26-0001"]').count()) === 1);
  await page.screenshot({ path: `${SC}/shots/t182-etiquettes.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('[data-imprimer-liste="envoi-echantillons"]'); await page.waitForTimeout(400);
  ok('3 : feuille d’envoi au laboratoire', /EC26-0001/.test(await page.locator('[data-liste-impression="envoi-echantillons"]').innerText()) && /SO2 libre et total/.test(await page.locator('[data-liste-impression="envoi-echantillons"]').innerText()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('3 : les échantillons prélevés restent cochés (étiquettes, envoi)', (await page.locator('[data-ech-choisir]:checked').count()) === 2);
  await page.click('[data-ech-envoyer]'); await page.waitForTimeout(500); await page.locator('[data-ech-envoi]').waitFor(); await page.locator('.overlay').last().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  ok('3 : marqués « envoyés au laboratoire »', (await page.locator('[data-ech-statut="envoye"]').count()) === 2);
  // import du fichier fictif du laboratoire
  const f1 = ecrire('labo-fictif-182.xlsx', [ENT,
    ligne('26FX000101', 'CUVE FICTIVE', 'fx101', 'densite', '0,9925', 'g/mL', 'EC26-0001'), ligne('26FX000101', 'CUVE FICTIVE', 'fx108', 'so2libre', '<5', 'mg/L', 'EC26-0001'), ligne('26FX000101', 'CUVE FICTIVE', 'fx179', 'so2total', '42', 'mg/L', 'EC26-0001'), ligne('26FX000101', 'CUVE FICTIVE', 'fx190', 'acidegluconique', '0,4', 'g/L', 'EC26-0001'),
    ligne('26FX000102', 'LIQ FICTIVE', 'fx150', 'saccharose', '640', 'g/L', 'EC26-0002'), ligne('26FX000102', 'LIQ FICTIVE', 'fx179', 'so2total', '1200', 'mg/L', 'EC26-0002')]);
  await onglet(page, 'Saisies');
  await page.setInputFiles('input[aria-label="Bulletins d’analyses à importer"]', f1); await page.waitForTimeout(2500);
  const rev = page.locator('[data-bulletin-revue]');
  ok('4 : revue — deux échantillons retrouvés par leur code', (await rev.locator('[data-bulletin-echantillon="EC26-0001"]').count()) === 1 && (await rev.locator('[data-bulletin-echantillon="EC26-0002"]').count()) === 1);
  ok('4 : libellé inconnu « acidegluconique » à rattacher', (await rev.locator('[data-bulletin-inconnu="acidegluconique"]').count()) === 1);
  const sel = rev.locator('[data-bulletin-inconnu="acidegluconique"] :is(input, select)').first(); const tag = await sel.evaluate((x) => x.tagName);
  if (tag === 'SELECT') await sel.selectOption('+'); else await pick(page, sel, 'Créer', 'Créer le paramètre');
  await page.waitForTimeout(300);
  ok('4 : valeur rattachée montrée sur l’échantillon', (await rev.locator('[data-bulletin-rattache="acidegluconique"]').count()) === 1);
  await page.screenshot({ path: `${SC}/shots/t182-revue.png` });
  await page.locator('.sheet-f button.btn-primary').last().click(); await page.waitForTimeout(800);
  const st = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const A = d.analyses.filter((a) => a.echantillonId); const E = d.echantillons; const p = d.analysesParams.find((x) => /gluconique/i.test(x.nom)); return { n: A.length, prep: A.some((a) => a.prepId && !a.lotId), lot: A.some((a) => a.lotId && a.contenantId), num: A.map((a) => a.numeroLabo).sort().join(), dates: A.map((a) => a.date).join(), statuts: E.map((e) => e.statut).join(), param: p && A.some((a) => a.valeurs[p.id] === 0.4), corr: d.settings.labos && d.settings.labos.correspondances }; });
  ok('5 : deux analyses (cuve et préparation), n° du laboratoire, date du prélèvement, échantillons « reçus »', st.n === 2 && st.prep && st.lot && st.num === '26FX000101,26FX000102' && st.dates === '2026-12-13,2026-12-13' && st.statuts === 'recu,recu', st);
  ok('5 : paramètre créé et correspondance retenue', st.param && st.corr && !!st.corr.acidegluconique, st);
  ok('5 : liste des analyses : préparation et code de l’échantillon', (await page.locator('[data-analyse-prep]').count()) >= 1 && (await page.locator('[data-analyse-echantillon]').count()) === 2);
  // ré-import du même fichier : signalé et décoché
  await page.setInputFiles('input[aria-label="Bulletins d’analyses à importer"]', f1); await page.waitForTimeout(2500);
  ok('6 : ré-import — « déjà importée », décoché, libellé reconnu', (await rev.locator('[data-bulletin-deja]').count()) === 2 && (await rev.locator('[data-bulletin-inconnu]').count()) === 0 && /\(0\)/.test(await page.locator('.sheet-f button.btn-primary').last().innerText()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // fichier qu'Œnotrack ne lit pas seul : colonnes indiquées, format retenu
  const f2 = ecrire('labo-fictif-182b.xlsx', [['Num', 'Ref cli', 'Mesure', 'Val'], ['X1', 'EC26-0001', 'pH', '3,21'], ['X1', 'EC26-0001', 'Acidité totale', '4,1']]);
  await page.setInputFiles('input[aria-label="Bulletins d’analyses à importer"]', f2); await page.waitForTimeout(2500);
  ok('7 : fichier non lu seul : « Indiquer les colonnes… »', (await rev.locator('[data-bulletin-colonnes]').count()) === 1);
  await rev.locator('[data-bulletin-colonnes]').click(); await page.waitForTimeout(400);
  await page.fill('[data-labo-nom]', 'Labo fictif B');
  const choisir = async (k, v) => { const x = page.locator(`[data-labo-col="${k}"] :is(input, select)`).first(); if ((await x.evaluate((e) => e.tagName)) === 'SELECT') await x.selectOption(v); else await pick(page, x, '', v); };
  await choisir('echantillon', '0'); await choisir('refs', '1'); await choisir('parametre', '2'); await choisir('resultat', '3'); await page.waitForTimeout(300);
  ok('7 : aperçu : un échantillon, deux résultats', (await page.locator('[data-labo-apercu="1"]').count()) === 1);
  await page.locator('.sheet-f button.btn-primary', { hasText: 'Retenir' }).click(); await page.waitForTimeout(800);
  ok('7 : relu avec le format retenu, échantillon retrouvé', (await rev.locator('[data-bulletin-format="Labo fictif B"]').count()) === 1 && (await rev.locator('[data-bulletin-echantillon="EC26-0001"]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await onglet(page, 'Réglages');
  ok('8 : réglages — correspondance et format retenus', (await page.locator('[data-labos-correspondances] [data-labo-corr-retirer="acidegluconique"]').count()) === 1 && (await page.locator('[data-labo-format-retirer="Labo fictif B"]').count()) === 1);
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: DATE, locale: 'en-US' });
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d); const p = Object.values(R.portions).find((x) => x.vol > 0); echantillonsCreer(d, [{ contenantId: p.contenantId }], { date: '2026-12-13', demandes: 'pH' }, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-analyses'); await page.waitForTimeout(600); await onglet(page, 'Samples');
  const t = await page.locator('[data-echantillons]').innerText();
  ok('10 : téléphone, anglais — « Samples », statut traduit, aucune page plus large', /Taken|Sampled/i.test(t) && /EC26-0001/.test(t) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), t.slice(0, 400));
  await page.screenshot({ path: `${SC}/shots/t182-tel.png` });
  ok('erreurs de la page (téléphone)', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
