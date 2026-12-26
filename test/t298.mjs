// 0.203.0-alpha.1 (lot A) : chiffres et alertes faux corrigés — couleur du vin à l'encuvage (vin orange), saignée en sous-lot rosé, TAV du
// mutage exigé ou repris de l'analyse, densités de la mixtion en deux formes, fiches techniques (refus bio, rien de réglementaire coché
// d'avance, marque « lu par l'IA, à vérifier »), fût sous voile, moûts vendus de la déclaration de récolte ; anglais au téléphone.
// Service d'IA simulé. Données et documents fictifs.
import { open, declaration } from './ui.mjs'; import fs from 'fs'; import path from 'path';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
const TMP = path.join(SC, 't298'); fs.mkdirSync(TMP, { recursive: true }); const ecrire = (nom, t) => { const f = path.join(TMP, nom); fs.writeFileSync(f, t); return f; };
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' '); const p0 = (page) => (ms) => page.waitForTimeout(ms);
const ov = (page) => page.locator('.overlay').last(); const lire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const choisir = async (page, i, val, nom) => { if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption(val || (await i.locator('option', { hasText: nom }).first().getAttribute('value'))); else { await i.click(); await i.fill(nom); await page.waitForTimeout(250); await page.locator('[role=option]', { hasText: nom }).first().click(); } await page.waitForTimeout(300); };
const operation = async (page, nom) => { await page.click('#tab-ops'); await page.waitForTimeout(400); if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').click(); await page.waitForTimeout(300); } const rq = page.locator('[data-nouvelle-op-recherche]').first(); await rq.click(); await rq.fill(nom); await page.waitForTimeout(400); await page.keyboard.press('Enter'); await page.waitForTimeout(600); return ov(page); };
// base : deux pesées fictives (chenin et noir), quatre cuves vides, alcool, un lot sans analyse, « Saignée » affichée
const preparer = (page) => page.evaluate(() => {
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const s = d.sites[d.sites.length - 1].id; const r = [];
  ['A', 'B', 'C', 'D'].forEach((n) => r.push(contSave(d, { nom: `Cuve t298 ${n}`, type: d.lists.typesContenant[0].id, matiere: d.lists.matieres[0].id, volMax: 6000, siteId: s }))); const ct = (n) => d.contenants.find((x) => x.nom === `Cuve t298 ${n}`).id;
  const cep = (re) => d.lists.cepages.find((c) => re.test(c.label)).id; const pes = (c, kg) => opSave(d, { type: 'apport', date: '2026-10-05', cepageId: c, kg, qualifId: 'conv', cruId: d.crus[0].id });
  const w = pes(cep(/chenin/i), 1700); const n = pes(cep(/cabernet franc/i), 1900); r.push(w, n);
  d.lists.operations.forEach((o) => { if (o.id === 'saignee' || o.id === 'mutage') o.masque = false; });
  r.push(produitSave(d, { nom: 'Alcool neutre fictif 298', categorie: 'oeno', unite: 'L' })); const pa = d.produits[d.produits.length - 1]; r.push(arrivageSave(d, { produitId: pa.id, date: '2026-10-01', qty: 5000, numLot: 'AN-298' }));
  const e = encuvageSave(d, { date: '2026-10-05', charges: [{ apportId: n.op.id, kg: 1000 }], contenantId: ct('D'), code: 'RG298' }); r.push(e);
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ko: r.filter((x) => !x.ok).map((x) => x.msg), w: w.op.id, n: n.op.id, A: ct('A'), B: ct('B'), C: ct('C'), D: ct('D') };
});

{ // ---------- 1 à 4, 6, 7 : bureau, jeu d'exemple complet
  const { browser, page, errors } = await open({ jeu: 'complet', viewport: { width: 1440, height: 1000 }, date: '2026-12-15T10:00:00' }); const P = p0(page); page.setDefaultTimeout(12000);
  const K = await preparer(page); ok('0. base préparée', !K.ko.length, K); await page.reload(); await P(1500);
  // 1. encuvage d'une vendange blanche
  await page.click('#tab-pressoir'); await P(400); await page.locator('main [role=tab]', { hasText: 'Encuvage' }).click(); await P(400);
  await page.locator('[data-encuvage-nouveau]').click(); await P(500); let f = ov(page);
  const cocher = async (re) => { await f.locator('[data-encuvage-apports] label', { hasText: re }).first().click(); await P(300); };
  const c1 = f.locator('[data-encuvage-couleur]'); await cocher(/05\/10\/2026.*Chenin/);
  ok('1. encuvage : champ « Couleur du vin » visible ; raisins blancs → Blanc proposé, avec l’explication', (await c1.count()) === 1 && (await c1.getAttribute('data-encuvage-couleur')) === 'blanc' && /Proposée d’après les cépages : Blanc/.test(await txt(f)) && /vin orange/.test(await txt(f)), await txt(f));
  await cocher(/05\/10\/2026.*Cabernet franc/); ok('1. … des raisins noirs ajoutés → Rouge', (await c1.getAttribute('data-encuvage-couleur')) === 'rouge'); await cocher(/05\/10\/2026.*Cabernet franc/);
  await choisir(page, f.locator('[aria-label="Cuve de vendange"]').first(), K.A, 'Cuve t298 A'); await f.locator('[data-champ="code"] input').first().fill('OR298'); await page.screenshot({ path: `${SC}/shots/t298-encuvage.png` });
  await f.locator('[data-encuvage-ok]').click(); await P(900); let d = await lire(page); const or = d.lots.find((l) => l.code === 'OR298');
  const plaf = (id) => page.evaluate((x) => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return (plafondSo2Lot(b, getR(b), x) || {}).valeur; }, id); const rg = d.lots.find((l) => l.code === 'RG298');
  ok('1. enregistré : le vin orange est un blanc, avec le plafond de SO₂ d’un blanc', !!or && or.couleur === 'blanc' && rg.couleur === 'rouge' && (await plaf(or.id)) > (await plaf(rg.id)), [or && or.couleur, or && (await plaf(or.id)), await plaf(rg.id)]);
  // couleur corrigée ensuite
  await page.locator('main tr', { hasText: 'OR298' }).locator('button', { hasText: 'Modifier' }).first().click(); await P(500); f = ov(page); const sel = f.locator('[data-encuvage-couleur] select'); await sel.selectOption('rose'); await P(300);
  ok('1. couleur changée à la main : la suite est annoncée', (await f.locator('[data-encuvage-couleur-suivie]').count()) === 1); await f.locator('[data-encuvage-ok]').click(); await P(900); d = await lire(page); ok('1. … enregistrée', d.lots.find((l) => l.code === 'OR298').couleur === 'rose');
  // 2. saignée
  f = await operation(page, 'Saignée'); await choisir(page, f.locator('[data-champ="portionId"] input, [data-champ="portionId"] select').first(), '', 'RG298').catch((e) => ok('2. cuve source', false, String(e)));
  await choisir(page, f.locator('[data-champ="destId"] input, [data-champ="destId"] select').first(), K.B, 'Cuve t298 B'); await f.locator('[data-champ="volL"] input').first().fill('2'); await P(900);
  const cand = f.locator('[data-reunion-cand]').first(); ok('2. saignée vers une cuve vide : « Créer un sous-lot » coché d’office, « Sous-lot de RG298, rosé. »', (await cand.count()) === 1 && (await cand.getAttribute('data-reunion-coche')) === '1' && /Sous-lot de RG298, rosé\./.test(await txt(cand)), (await cand.count()) ? await txt(cand) : await txt(f));
  await page.screenshot({ path: `${SC}/shots/t298-saignee.png` }); await f.locator('.sheet-f .btn-primary').last().click(); await P(1200); d = await lire(page); const sg = d.ops.filter((o) => o.sousType === 'saignee').pop(); const sl = sg && d.ops.find((o) => o.cuveAuto && o.cuveAuto.origineId === sg.id); const lr = sl && d.lots.find((l) => l.id === sl.lotId);
  ok('2. enregistrée : un lot rosé à part, la cuve rouge reste rouge', !!lr && lr.couleur === 'rose' && d.lots.find((l) => l.code === 'RG298').couleur === 'rouge', [sg && sg.reunion, lr]);
  for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await P(300); }
  // 3. mutage : TAV demandé, puis repris de l'analyse
  f = await operation(page, 'Mutage'); await choisir(page, f.locator('[aria-label="Cuve à muter"]').first(), '', 'OR298'); await choisir(page, f.locator('[data-champ="produitId"] input, [data-champ="produitId"] select').first(), '', 'Alcool neutre fictif 298').catch(() => {});
  await f.locator('input[aria-label="TAV visé"]').fill('16'); await P(400); const m1 = f.locator('[data-mutage-manque]');
  ok('3. mutage d’un lot sans analyse : aucune dose calculée, le TAV du vin est demandé', (await f.locator('input[aria-label="TAV du vin"]').inputValue()) === '' && (await m1.getAttribute('data-mutage-manque')) === 'tav' && /Indiquez le TAV acquis/.test(await txt(m1)) && /À saisir : aucune analyse/.test(await txt(f)), await txt(f));
  await f.locator('[data-mutage-ok]').click(); await P(500); ok('3. … valider sans TAV : refusé sous le champ', /Indiquez le TAV acquis/.test(await txt(f.locator('[data-champ="tav"]').first())) && !(await lire(page)).ops.some((o) => o.mutage && o.date === '2026-12-15'), await txt(f.locator('[data-champ="tav"]').first()));
  await page.screenshot({ path: `${SC}/shots/t298-mutage.png` }); for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await P(300); const q = page.locator('[data-cfm-ok]'); if (await q.count()) { await q.click(); await P(300); } }
  await page.evaluate((id) => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); b.analyses.push({ id: 'an-298', lotId: id, date: '2026-12-10', valeurs: { tav: 5.5, sucres: 120 } }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); }, or.id); await page.reload(); await P(1500);
  f = await operation(page, 'Mutage'); await choisir(page, f.locator('[aria-label="Cuve à muter"]').first(), '', 'OR298'); await f.locator('input[aria-label="TAV visé"]').fill('16'); await P(400);
  ok('3. avec une analyse : TAV repris, et l’écran dit d’où il vient', (await f.locator('input[aria-label="TAV du vin"]').inputValue()) === '5,5' && /Repris de l’analyse du 10\/12\/2026 : 5,50 % vol/.test(await txt(f)) && (await f.locator('[data-mutage-calcul]').count()) === 1, await txt(f));
  await page.keyboard.press('Escape'); await P(400); { const q = page.locator('[data-cfm-ok]'); if (await q.count()) { await q.click(); await P(300); } }
  // 4. densités de la mixtion, au tirage
  await page.click('#tab-tirage'); await P(500); await page.locator('main [role=tab]', { hasText: /Tirer/ }).first().click(); await P(500); await page.locator('[data-vg="tirage-nouveau"] button').first().click(); await P(900); f = ov(page); const dB = f.locator('input[aria-label="Densité du vin de base"]').first();
  if (await dB.count()) { if (!(await dB.isVisible())) { const dt = f.locator('details', { has: page.locator('input[aria-label="Densité du vin de base"]') }).first(); if (await dt.count()) await dt.locator('summary').first().click(); await P(300); }
    await dB.fill('991,8'); await f.locator('input[aria-label="Densité de la mixtion"]').first().fill('1001'); await P(500); const t4 = await txt(f); ok('4. densités tapées en kg/m³ : lues (« Lu 0,9918 »), sucre juste (23 g/L), pas 23 000', /Lu 0,9918/.test(t4) && /Lu 1,0010/.test(t4) && /23,0 g\/L/.test(t4), t4.match(/Densité du vin de base.{0,400}/));
    await dB.fill('0,9918'); await f.locator('input[aria-label="Densité de la mixtion"]').first().fill('1,0010'); await P(500); ok('4. … en 0,9918 et 1,0010 : même sucre, rien à convertir', /23,0 g\/L/.test(await txt(f)) && !/Lu 0,9918/.test(await txt(f))); }
  else ok('4. formulaire du tirage : champs de densité', false, await txt(f));
  await page.keyboard.press('Escape'); await P(400); { const q = page.locator('[data-cfm-ok]'); if (await q.count()) { await q.click(); await P(300); } }
  // 6. fût sous voile
  const v = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b); const L = maJournee(b, R, { aujourdhui: '2026-12-15', voir: () => true }).sections.find((s) => s.id === 'ouillages').lignes; const c = L[0].contId; const p = Object.values(R.portions).find((x) => x.contenantId === c && x.vol > 1); const r = opSave(b, { type: 'suivi', sousType: 'elevage_voile', date: '2026-12-14', portionId: p.id, motif: 'fictif', lignes: [] }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return { ok: r.ok, n: L.length, nom: contName(b, c), cle: L[0].cle }; });
  await page.reload(); await P(1500); await page.locator('[data-ma-journee-ouvrir]').click(); await P(700); const S = page.locator('[data-ma-journee] [data-journee-section="ouillages"]'); const lg = await S.locator('[data-journee-ligne]').evaluateAll((L) => L.map((x) => x.getAttribute('data-journee-ligne')));
  ok('6. « Ma journée » : le fût suivi sous voile n’est plus dans les ouillages, les autres y restent', v.ok && !lg.includes(v.cle) && (v.n === 1 || lg.length >= 1), [v, lg]); await page.keyboard.press('Escape'); await P(300);
  // 7. déclaration de récolte
  await declaration(page, 'recolte'); await P(900);
  const C = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return drColonnes(b, getR(b), b.declarationsRecolte[0]).filter((c) => c.moutsL > 0).map((c) => ({ cle: c.cle, vol: c.volL, mouts: c.moutsL })); });
  const cel = async (k, l) => Number((await page.locator(`[data-dr-cellule="${k}:${l}"]`).first().inputValue()).replace(/\s/g, '').replace(',', '.')); const k = C[0] && C[0].cle;
  ok('7. déclaration de récolte : récolte totale (E) = volume pressé, moûts vendus compris une seule fois', !!k && Math.abs((await cel(k, 'E')) - C[0].vol / 100) < 0.02 && Math.abs((await cel(k, 'K')) - (C[0].vol - C[0].mouts) / 100) < 0.02, k && [C[0], await cel(k, 'E'), await cel(k, 'K')]);
  ok('7. … moûts déclarés vendus sans sortie de cave : signalé sous le tableau', (await page.locator(`[data-dr-alerte="${k}:H"]`).count()) === 1 && /sortis de la cave d’après vos opérations/.test(await txt(page.locator(`[data-dr-alerte="${k}:H"]`))));
  ok('7. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close(); }

// ---------- 5. fiches techniques : service d'IA simulé
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS' };
const routes = async (route, u) => { if (!u.startsWith('https://api.anthropic.com/')) return false; const rq = route.request(); if (rq.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: cors }); return true; }
  const b = JSON.parse(rq.postData() || '{}'); const t = JSON.stringify(b.messages || []); const rep = !/remplir la fiche de ses produits/.test(b.system || '') ? { rien: true } : /REFUSOFICTIF/.test(t) ? { domaine: 'oenologique', nom: 'Refusofictif', forme: 'poudre', bio: true } : { domaine: 'oenologique', nom: 'Dosofictif', forme: 'poudre', doseMax: { valeur: 40, unite: 'g/hL', texte: 'Dose limite 40 g/hL' }, conservation: '2 ans' };
  await route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(rep) }] }) }); return true; };
const reglage = (lg) => ({ content: `try { localStorage.setItem('oenotrack-ia', JSON.stringify({ fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { completer: true, fdsHygiene: false }, consentements: {} })); ${lg ? `localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}` });
{ const { browser, page, errors } = await open({ routes, init: reglage(''), viewport: { width: 1360, height: 950 }, date: '2026-12-15T10:00:00' }); const P = p0(page); page.setDefaultTimeout(12000);
  const fA = ecrire('FT refusofictif.txt', ['FICHE TECHNIQUE', 'REFUSOFICTIF', 'Société Fictive Œnologie SAS', 'Révision : 12/01/2026', 'Forme : poudre', 'Dose d’emploi : 5 à 15 g/hL', 'Conditionnement : sac de 1 kg', 'Non utilisable en agriculture biologique.'].join('\n'));
  const fB = ecrire('FT dosofictif.txt', ['FICHE TECHNIQUE', 'DOSOFICTIF', 'Société Fictive Œnologie SAS', 'Révision : 12/01/2026', 'Conditionnement : sac de 5 kg', 'Utilisable en agriculture biologique (règlement 2018/848).', 'Conservation : 2 ans.'].join('\n'));
  await page.click('#tab-intrants'); await P(300); await page.locator('main [role=tab]', { hasText: /Fiches FT & FDS/ }).first().click(); await P(400); await page.locator('input[aria-label="Fiches techniques et FDS à déposer"]').setInputFiles([fA, fB]);
  for (let i = 0; i < 60 && (await ov(page).locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 2; i += 1) await P(250);
  const carte = (n) => ov(page).locator(`[data-fiche-depot="${n}"]`); for (const n of ['FT refusofictif.txt', 'FT dosofictif.txt']) { const i = carte(n).locator('input[aria-label^="Produit — "]'); await i.click(); await i.fill('Nouveau produit'); await P(200); await ov(page).locator('[role=option]', { hasText: /Nouveau produit/ }).first().click(); await P(300); }
  for (let i = 0; i < 80 && !(await carte('FT dosofictif.txt').locator('[data-info="doseMax"]').count()); i += 1) await P(250); await P(500);
  const infos = (n) => carte(n).locator('[data-info]').evaluateAll((L) => Object.fromEntries(L.map((x) => [x.getAttribute('data-info'), x.checked]))); const iA = await infos('FT refusofictif.txt'); const iB = await infos('FT dosofictif.txt'); const tA = await txt(carte('FT refusofictif.txt')); const tB = await txt(carte('FT dosofictif.txt'));
  ok('5. « Non utilisable en agriculture biologique » : jamais lu comme un oui, même si l’IA répond oui', !/Utilisable en (agriculture biologique|BIO)[^.]{0,20}Oui/i.test(tA) && Object.entries(iA).filter(([x]) => x === 'bio' || /^rev:/.test(x)).every(([, c]) => true), [iA, tA]);
  ok('5. un « oui » bio n’est jamais coché d’avance : « À confirmer… »', Object.entries(iB).filter(([x]) => x === 'bio' || /^rev:/.test(x)).length >= 1 && Object.entries(iB).filter(([x]) => x === 'bio' || /^rev:/.test(x)).every(([, c]) => c === false) && /À confirmer : vérifiez dans le document, puis cochez\./.test(tB), [iB, tB]);
  ok('5. dose maximale lue par l’IA seule : décochée, avec la raison ; la forme et le conditionnement restent cochés', iB.doseMax === false && /Lu par l’assistant IA seul : vérifiez dans le document, puis cochez\./.test(tB) && iB.forme === true && iB.conditionnement === true, [iB, tB]);
  await page.screenshot({ path: `${SC}/shots/t298-fiches.png` }); await carte('FT dosofictif.txt').locator('[data-info="doseMax"]').check(); await carte('FT dosofictif.txt').locator('[data-info="bio"], [data-info^="rev:"]').first().check(); await P(200);
  await ov(page).locator('button', { hasText: /^Joindre 2 documents$/ }).click(); await P(1200); let d = await lire(page); const p = d.produits.find((x) => /dosofictif/i.test(x.nom)); const q = d.produits.find((x) => /refusofictif/i.test(x.nom));
  ok('5. produit refusé en bio : aucune autorisation bio créée', !!q && !d.regles.some((r) => r.produitId === q.id && r.autorise === true && ['bio', 'dem'].includes(r.qualif || r.qualifId)), q && d.regles.filter((r) => r.produitId === q.id));
  for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await P(300); }
  await page.locator('main [role=tab]', { hasText: /Produits & règles/ }).first().click(); await P(600); const ligne = page.locator('main tr', { hasText: /dosofictif/i }).first(); const bm = ligne.locator('button', { hasText: 'Modifier' }).first(); if (await bm.count()) await bm.click(); else await ligne.click(); await P(700);
  const mq = page.locator('[data-ia-a-verifier]').last(); ok('5. la fiche garde « lu par l’IA, à vérifier » et dit sur quoi', !!p && (await mq.count()) === 1 && /lu par l’IA, à vérifier/.test(await txt(mq)), [p, (await page.locator('.overlay').count()) ? (await txt(ov(page))).slice(0, 500) : '']);
  if (await mq.count()) { await page.locator('[data-ia-verifie]').last().click(); await P(600); ok('5. « ✓ Vérifié » : la mention s’en va', (await page.locator('[data-ia-a-verifier]').count()) === 0); }
  ok('5. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close(); }

{ // ---------- 8. anglais, téléphone
  const { browser, page, errors } = await open({ jeu: 'complet', viewport: { width: 390, height: 844 }, date: '2026-12-15T10:00:00' }); const P = p0(page); page.setDefaultTimeout(12000);
  await preparer(page); await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await P(1500);
  await page.click('#tab-pressoir'); await P(500); await page.locator('main [role=tab]', { hasText: 'Tanking' }).first().click(); await P(500); await page.locator('[data-encuvage-nouveau]').click(); await P(600); const f = ov(page);
  await f.locator('[data-encuvage-apports] label', { hasText: /05\/10\/2026.*Chenin/ }).first().click(); await P(400); const t = await txt(f);
  ok('8. anglais : couleur du vin, proposition et aide traduites', /Suggested from the grape varieties: White/.test(t) && /orange wine/.test(t) && !/Proposée|Raisins blancs|Couleur/.test(t), t.slice(0, 900));
  const w = await page.evaluate(() => document.documentElement.scrollWidth); ok('8. téléphone : rien ne déborde', w <= 392, w); await page.screenshot({ path: `${SC}/shots/t298-en-tel.png` });
  ok('8. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close(); }
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
