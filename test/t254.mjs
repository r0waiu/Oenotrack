// 0.174.0-alpha.1 (lot T6) : alerte « certificat bio du fournisseur » pour les intrants d'une liqueur et d'un levain (saisie de la liqueur
// bio, levain versé dans un lot bio, conformité du lot) ; bulletin sans le code de l'échantillon — même cuve et même jour : retrouvé par
// la date, détachable ; cuve non reconnue : proposé — ; étiquettes d'échantillons lues par le scanner (appareil photo simulé : fiche,
// plusieurs à la suite, code tapé, code inconnu ; scanner de la Cuverie) ; anglais et téléphone. Données et fichiers fictifs.
import { open, pick } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText().catch(() => '')).replace(/\s+/g, ' ');
const DATE = '2026-12-13T10:00:00';
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; } return false; };
const ecrire = (nom, rows) => { const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), 'Resultats'); const f = `${SC}/${nom}`; XLSX.writeFile(wb, f); return f; };
// appareil photo et lecteur de QR simulés : window.__qr = texte lu (une fois)
const camera = () => {
  window.BarcodeDetector = class { async detect() { const t = window.__qr; if (!t) return []; window.__qr = ''; return [{ rawValue: t }]; } };
  Object.defineProperty(navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => { const c = document.createElement('canvas'); c.width = 32; c.height = 32; c.getContext('2d').fillRect(0, 0, 32, 32); return c.captureStream(5); } } });
};
// base : liqueur bio au sucre d'un fournisseur au certificat expiré, levain bio nourri par elle ; trois échantillons envoyés
const preparer = async (page) => {
  const r = await page.evaluate(() => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const P = Object.values(R.portions).find((p) => (R.lots[p.lotId] || {}).code === 'AS25-02'); const Q = Object.values(R.portions).find((p) => (R.lots[p.lotId] || {}).code === 'AS25-01');
    const f = prodDe(d, 'pr54').fournisseurId; const L = [];
    L.push(fdDocSave(d, { domaine: 'intrants', fournisseurId: f, type: 'bio_ue', organisme: 'Organisme fictif', numero: 'FR-BIO-99', debut: '2025-01-01', fin: '2026-06-30', portee: 'tous' }, null, '', '2026-12-01T10:00:00Z'));
    const a = opSave(d, { type: 'preparation', date: '2026-12-02', ptype: 'liqueur_tirage', qualifId: 'bio', code: 'LT-254', volL: 60, sourcePortionId: P.id, sourceVolL: 35, lignes: [{ produitId: 'pr54', qty: 30 }] }); L.push(a);
    L.push(opSave(d, { type: 'preparation', date: '2026-12-03', ptype: 'levain', qualifId: 'bio', code: 'LV-254', volL: 40, sourcePortionId: P.id, sourceVolL: 25, prepUses: [{ prepId: a.op.prepId, volL: 5 }], lignes: [] }));
    const e = echantillonsCreer(d, [{ contenantId: P.contenantId }, { contenantId: Q.contenantId }, { prepId: a.op.prepId }], { date: '2026-12-10', labo: 'Laboratoire fictif' }, ''); L.push(e); if (e.ok) L.push(echantillonsStatut(d, e.ids, 'envoye', ''));
    const ko = L.find((x) => !x.ok); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d));
    return { ok: !ko, msg: ko && ko.msg, cuve: contName(d, P.contenantId), cuve2: contName(d, Q.contenantId), contId: P.contenantId, lotId: P.lotId };
  });
  await page.reload(); await page.waitForTimeout(1500); return r;
};
const onglet = async (page, t) => { await page.locator('[role=tab]', { hasText: t }).first().click(); await page.waitForTimeout(400); };
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(300); } };
const lire = async (page, code) => { await page.evaluate((c) => { window.__qr = c; }, code); await page.waitForTimeout(900); };
const ENT = ['Echantillon', 'Identification', 'Date de prélèvement', 'Paramètre', 'Résultat', 'Unité'];
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, date: DATE, routes, init: camera });
  const B = await preparer(page); ok('0 : liqueur et levain bio, certificat expiré, trois échantillons envoyés (fictifs)', B.ok, B);
  // 1. levain versé dans une cuve bio
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator('[data-nouvelle-op-panneau] [data-op-choix="intrant"]').first().click(); await page.waitForTimeout(700); let f = page.locator('.overlay').last();
  const inp = f.locator('[data-champ="portionId"] input').first(); await inp.click(); await inp.fill(B.cuve); await page.waitForTimeout(250); await inp.locator('xpath=..').locator('[role=option]').first().click(); await page.waitForTimeout(400);
  ok('1 : aucune alerte tant que rien n’est versé', (await f.locator('[data-fd-alerte-bio]').count()) === 0);
  await f.locator('button', { hasText: 'Ajouter une préparation' }).click(); await page.waitForTimeout(250); { const sel = f.locator('select').filter({ hasText: 'Préparation…' }).first(); if (await sel.count()) await sel.selectOption(await sel.locator('option', { hasText: 'LV-254' }).first().getAttribute('value')); else await pick(page, f.locator('input[placeholder="Préparation…"]').first(), 'LV-254', 'LV-254'); } await page.waitForTimeout(500);
  const al = f.locator('[data-fd-alerte-bio]');
  ok('1 : levain versé dans un lot bio — alerte pour le sucre de la liqueur LT-254, à la date de son ajout, enregistrement possible', (await al.getAttribute('data-bio-preparations')) === '1' && (await al.locator('[data-bio-prep="LT-254"]').count()) === 1 && /02\/12\/2026.*Sucre de canne.*expiré le 30\/06\/2026/.test(await txt(al)) && /Lot bio : AS25-02/.test(await txt(al)), await txt(al));
  await page.screenshot({ path: SC + '/shots/t254-1-levain.png' });
  await f.getByLabel('Volume (hL), préparation 1').fill('0,2'); await page.waitForTimeout(400); await f.locator('.sheet-f button.btn-primary', { hasText: 'Valider' }).first().click(); await page.waitForTimeout(900);
  ok('1 : enregistré (jamais un refus)', await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.ops.some((o) => o.type === 'intrant' && (o.prepUses || []).length && o.date === '2026-12-13'); }), await txt(page.locator('.overlay').last()));
  await fermer(page);
  // 2. conformité de la fiche du lot
  await page.evaluate(() => { window.__x = 1; }); await page.click('#tab-trace'); await page.waitForTimeout(500); await onglet(page, 'Conformité'); await page.waitForTimeout(500);
  const cf = page.locator('[data-conformite-alerte*="fournisseurBio|pr54"]');
  ok('2 : Traçabilité › Conformité : alerte du lot, préparation citée', (await cf.count()) >= 1 && /\(préparation LT-254\)/.test(await txt(page.locator('main'))), (await txt(page.locator('main'))).slice(0, 900));
  await page.screenshot({ path: SC + '/shots/t254-2-conformite.png' });
  // 3. bulletin sans code
  const f1 = ecrire('labo-fictif-254.xlsx', [ENT, ['X-101', B.cuve, '10/12/2026', 'pH', '3,21', ''], ['X-101', B.cuve, '10/12/2026', 'Acidité totale', '4,1', 'g/L H2SO4'], ['X-102', 'SANS NOM', '11/12/2026', 'pH', '3,05', ''], ['X-102', 'SANS NOM', '11/12/2026', 'Acidité totale', '4,6', 'g/L H2SO4']]);
  await page.click('#tab-analyses'); await page.waitForTimeout(500); await onglet(page, 'Saisies'); await page.setInputFiles('input[aria-label="Bulletins d’analyses à importer"]', f1); await page.waitForTimeout(2500);
  const rev = page.locator('[data-bulletin-revue]'); const c1 = rev.locator('[data-bulletin-ech]').nth(0); const c2 = rev.locator('[data-bulletin-ech]').nth(1);
  ok('3 : même cuve, même jour — échantillon EC26-0001 retrouvé par la date', (await c1.locator('[data-bulletin-echantillon="EC26-0001"]').count()) === 1 && (await c1.locator('[data-bulletin-ech-date="EC26-0001"]').count()) === 1, await txt(c1));
  const code2 = await c2.locator('[data-bulletin-ech-proposer]').evaluateAll((L) => L.map((x) => x.getAttribute('data-bulletin-ech-proposer')));
  ok('3 : cuve non reconnue, un jour d’écart — échantillons proposés, rien rattaché', (await c2.locator('[data-bulletin-echantillon]').count()) === 0 && code2.join() === 'EC26-0002,EC26-0003', [code2, await txt(c2)]);
  await page.screenshot({ path: SC + '/shots/t254-3-revue.png' });
  await c1.locator('[data-bulletin-ech-detacher]').click(); await page.waitForTimeout(300);
  ok('3 : « Détacher » : le résultat garde sa cuve, l’échantillon redevient proposé', (await c1.locator('[data-bulletin-echantillon]').count()) === 0 && (await c1.locator('[data-bulletin-ech-proposer="EC26-0001"]').count()) === 1, await txt(c1));
  await c1.locator('[data-bulletin-ech-proposer="EC26-0001"]').click(); await c2.locator('[data-bulletin-ech-proposer="EC26-0002"]').click(); await page.waitForTimeout(400);
  ok('3 : choisi à la main : rattachés, la proposition disparaît', (await rev.locator('[data-bulletin-echantillon]').count()) === 2 && (await rev.locator('[data-bulletin-ech-proposes]').count()) === 0);
  await page.locator('.sheet-f button.btn-primary').last().click(); await page.waitForTimeout(900);
  const st = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const A = d.analyses.filter((a) => a.echantillonId); return { n: A.length, dates: A.map((a) => a.date).join(), conts: A.every((a) => a.contenantId && a.lotId), statuts: d.echantillons.map((e) => e.statut).join() }; });
  ok('3 : analyses à la date du prélèvement (10/12), échantillons « reçus »', st.n === 2 && st.dates === '2026-12-10,2026-12-10' && st.conts && st.statuts === 'recu,recu,envoye', st);
  // 4. scanner des échantillons
  await onglet(page, 'Échantillons'); await page.click('[data-ech-scanner]'); await page.waitForTimeout(700); await lire(page, 'EC26-0001');
  const fi = page.locator('[data-ech-fiche]');
  ok('4 : étiquette lue — fiche de l’échantillon, statut et résultats', (await fi.getAttribute('data-ech-fiche')) === 'EC26-0001' && (await fi.locator('[data-ech-fiche-statut="recu"]').count()) === 1 && (await fi.locator('[data-ech-fiche-resultats="1"]').count()) === 1 && /pH 3,21/.test(await txt(fi)), await txt(fi));
  await page.screenshot({ path: SC + '/shots/t254-4-fiche.png' });
  await page.locator('[data-ech-fiche-cuve]').click(); await page.waitForTimeout(500); ok('4 : « Ouvrir la cuve »', new RegExp(B.cuve).test(await txt(page.locator('.overlay').last()))); await fermer(page);
  await page.click('[data-ech-scanner]'); await page.waitForTimeout(700); await lire(page, 'EC26-0777'); ok('4 : code inconnu dit, le scanner reste ouvert', /EC26-0777 inconnu dans cette base/.test(await txt(page.locator('body'))) && (await page.locator('[data-scan-mode]').count()) === 2);
  await page.locator('[data-scan-mode="suite"]').click(); await page.waitForTimeout(200); await lire(page, 'EC26-0003'); await lire(page, 'EC26-0002'); await lire(page, 'EC26-0003');
  ok('4 : plusieurs à la suite — deux échantillons, le même une fois', (await page.locator('[data-scan-liste="2"]').count()) === 1, await txt(page.locator('.overlay').last()));
  await page.locator('[data-scan-suite-ok]').click(); await page.waitForTimeout(500);
  ok('4 : cochés dans la liste', (await page.locator('[data-ech-choisir]:checked').evaluateAll((L) => L.map((x) => x.getAttribute('data-ech-choisir')).sort().join())) === 'EC26-0002,EC26-0003');
  await page.click('[data-ech-scanner]'); await page.waitForTimeout(500); await page.getByPlaceholder('ex. EC26-0001').fill('0003'); await page.getByPlaceholder('ex. EC26-0001').press('Enter'); await page.waitForTimeout(500);
  ok('4 : code tapé en partie : sa fiche (préparation)', (await page.locator('[data-ech-fiche="EC26-0003"]').count()) === 1 && /LT-254/.test(await txt(page.locator('[data-ech-fiche]')))); await fermer(page);
  // 5. scanner de la Cuverie
  await page.click('#tab-cuverie'); await page.waitForTimeout(600); await page.locator('main').getByRole('button', { name: /Scanner/ }).first().click(); await page.waitForTimeout(700); await lire(page, 'EC26-0002');
  ok('5 : le scanner de la Cuverie ouvre aussi un échantillon', (await page.locator('[data-ech-fiche="EC26-0002"]').count()) === 1); await fermer(page);
  ok('6 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
{ // anglais au téléphone : fonte d'une liqueur bio, fiche d'un échantillon
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 860 }, mobile: true, date: DATE, routes, init: `(${camera.toString()})(); try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* ignoré */ }` });
  const B = await preparer(page); ok('7 : base fictive', B.ok, B);
  await page.click('#tab-analyses'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: /Samples/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-ech-scanner]').click(); await page.waitForTimeout(700); await lire(page, 'EC26-0001'); const t = await txt(page.locator('.overlay').last());
  ok('7 : fiche en anglais, sans mot français, dans la largeur de l’écran', /Sample/.test(t) && /Results received/.test(t) && !/Échantillon|Résultats|Prélevé|Ouvrir|Envoyé/.test(t) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), t);
  await page.screenshot({ path: SC + '/shots/t254-5-tel-en.png' }); await fermer(page);
  ok('8 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
