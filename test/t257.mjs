// 0.177.0-alpha.1 : propriété suivie — Registres › Comptes : saisies d'avant à relier (mouvement déjà saisi reconnu, mouvement créé, ligne à
// vérifier décochée, refus sous la ligne, « Ne plus proposer »), correction de la réception reliée, délier ; Pressoir › Contrats & apports :
// réserve de propriété suivie dans l'assemblage et le tirage, fiche d'un lot, formulaire de sortie, impression ; anglais au téléphone.
// Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const top = (page) => page.locator('.overlay').last();
const { browser, page, errors, ctx } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 1400, height: 950 } }); await page.evaluate(() => finEssai(true)); // 0.194.0-alpha.1 : prix et échéances montrés pour ce test

// base : deux saisies d'avant (réception de 1 000 L, expédition de 400 L) sans compte, clause de réserve sur un contrat
const pose = await page.evaluate(() => {
  const d = normalizeDb(exempleDonnees()); syncConfig(d); const cl = pcClients(d)[0]; const m = d.ops.find((o) => o.type === 'reprise' && o.apporteurId === cl.id); const R = getR(JSON.parse(JSON.stringify(d)));
  const vide = d.contenants.find((c) => !c.archive && num(c.volMax) >= 1200 && !Object.values(R.portions).some((p) => p.contenantId === c.id && p.vol > 0.5) && !d.contenants.some((x) => x.compDe === c.id));
  const sp = JSON.parse(JSON.stringify(m)); ['id', 'seq', 'lotId', 'portionId', 'av', 'ficheOrdre'].forEach((k) => delete sp[k]); Object.assign(sp, { date: '2026-12-01', heure: '', contenantId: vide.id, volL: 1000, ref: 'BR-FICTIF-1' }); sp.lotSpec.code = 'T257-01';
  const a = opSave(d, sp); const pid = Object.values(replay(d).portions).find((p) => p.lotId === a.op.lotId).id;
  const s = opSave(d, { type: 'sortie', date: '2026-12-15', portionId: pid, volL: 400, destinataire: cl.nom.toUpperCase(), ref: 'DAE-FICTIF', motif: 'Expédition' });
  d.contratsAchat.find((c) => c.numero === 'CA-2024-01').reserveProp = true;
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: a.ok && s.ok, rec: a.op.id, sor: s.op && s.op.id, anc: m.id, client: cl.id, mouv: d.comptesMouvements[0].id };
});
await page.reload(); await page.waitForTimeout(2500); await page.evaluate(() => finEssai(true));
ok('0. base posée', pose.ok && (await lireDb(page)).ops.some((o) => o.id === pose.rec), pose);
const comptes = async () => { await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: /Comptes des partenaires|Partner accounts/ }).click(); await page.waitForTimeout(900); };
const cle = (id) => `op:${id}:${pose.client}`; const ligne = (id) => top(page).locator(`[data-pc-apres-ligne="${cle(id)}"]`);

// 1. Comptes : trois saisies non reliées
await comptes();
ok('1. « Saisies non reliées à un compte (3) »', (await page.locator('[data-pc-apres="3"]').count()) === 1, await txt(page.locator('main')));
await page.locator('[data-pc-apres-ouvrir]').click(); await page.waitForTimeout(800);
ok('1. trois lignes ; l’ancienne réception est reliée au mouvement déjà saisi, cochée', (await top(page).locator('[data-pc-apres-fiche="3"]').count()) === 1 && (await ligne(pose.anc).getAttribute('data-pc-apres-choix')) === 'relier' && (await ligne(pose.anc).getAttribute('data-pc-apres-coche')) === 'oui');
ok('1. réception de 1 000 L : rien ne lui ressemble, mouvement à créer (cochée)', (await ligne(pose.rec).getAttribute('data-pc-apres-coche')) === 'oui' && (await ligne(pose.rec).getAttribute('data-pc-apres-choix')) === 'creer' && /Confié/.test(await txt(ligne(pose.rec))), await txt(ligne(pose.rec)));
await page.screenshot({ path: `${SC}/shots/t257-relier.png` });
// 2. décocher, tout cocher, relier les trois
await ligne(pose.sor).locator('input[type=checkbox]').click(); ok('2. une ligne décochée : « Relier (2) »', /Relier \(2\)/.test(await txt(top(page).locator('[data-pc-apres-relier]'))));
await top(page).locator('[data-pc-apres-tout] input').click(); await page.waitForTimeout(200);
ok('2. bilan : 2 mouvements à créer, 1 à relier', /2 mouvement\(s\) à créer/.test(await txt(top(page).locator('[data-pc-apres-bilan]'))) && /1 mouvement\(s\) déjà saisi\(s\) à relier/.test(await txt(top(page).locator('[data-pc-apres-bilan]'))), await txt(top(page).locator('[data-pc-apres-bilan]')));
const av = await lireDb(page); await top(page).locator('[data-pc-apres-relier]').click(); await page.waitForTimeout(1200);
let d = await lireDb(page); const m1 = d.comptesMouvements.find((m) => m.apresCoup && m.apresCoup.id === pose.rec);
ok('2. trois saisies reliées, une seule fois le mouvement de 1 800 L, opérations inchangées', d.comptesMouvements.length === 3 && d.comptesMouvements.every((m) => m.apresCoup) && JSON.stringify(d.ops) === JSON.stringify(av.ops) && m1.volL === 1000, d.comptesMouvements);
ok('2. plus rien à relier ; mouvements marqués « ↳ relié après coup »', (await page.locator('[data-pc-apres]').count()) === 0 && (await page.locator('[data-pc-mouv-apres]').count()) === 3);
// 3. délier puis écarter
{ const tr = page.locator('tr', { has: page.locator(`[data-pc-mouv-apres="${pose.mouv}"]`) }).first(); await tr.locator('[data-ligne-menu]').click(); await page.waitForTimeout(300); await page.locator('[data-pc-apres-delier]').click(); await page.waitForTimeout(700); }
ok('3. délié : la saisie est de nouveau proposée, le compte ne change pas', (await page.locator('[data-pc-apres="1"]').count()) === 1 && (await lireDb(page)).comptesMouvements.length === 3);
await page.locator('[data-pc-apres-ouvrir]').click(); await page.waitForTimeout(600); await top(page).locator('[data-pc-apres-ecarter]').click(); await page.waitForTimeout(400); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
ok('3. « Ne plus proposer » : écartée, peut être proposée de nouveau', (await page.locator('[data-pc-apres-remettre="1"]').count()) === 1 && (await page.locator('[data-pc-apres="0"]').count()) === 1);
// 4. réception reliée : le formulaire le dit
await page.click('#tab-ops'); await page.waitForTimeout(600); await page.locator('main tbody tr', { hasText: 'T257-01' }).filter({ hasText: /Réception|Reprise/ }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(800);
ok('4. formulaire de la réception : « Relié après coup au compte de … »', (await top(page).locator('[data-pc-op-apres="1"]').count()) === 1 && /Relié après coup au compte de/.test(await txt(top(page).locator('[data-pc-op-apres]'))));
await top(page).locator('.inp.num').first().fill('9'); await top(page).locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(1000);
d = await lireDb(page); ok('4. corrigée à 900 L : le mouvement suit, sans doublon', d.comptesMouvements.length === 3 && d.comptesMouvements.find((m) => m.id === m1.id).volL === 900, d.comptesMouvements.map((m) => [m.id, m.volL]));

// 5. réserve de propriété
await page.click('#tab-pressoir'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: 'Contrats & apports' }).click(); await page.waitForTimeout(1000);
const rp = page.locator('[data-rp]'); ok('5. section « Réserve de propriété (2) » : 2025 et 2026', (await rp.count()) === 1 && (await page.locator('[data-rp-ligne][data-rp-active="oui"]').count()) === 2, await txt(page.locator('main')));
const l25 = page.locator('[data-rp-ligne$="|2025"]'); ok('5. vendange 2025 : suivie dans l’assemblage et le tirage, mélangée', /Sur lattes/.test(await txt(l25)) && (await l25.locator('[data-rp-melange]').count()) >= 2 && /33 %/.test(await txt(l25)), await txt(l25));
ok('5. vendange 2026 : payée à 25 %', /Payé à 25 %/.test(await txt(page.locator('[data-rp-ligne$="|2026"]'))));
await rp.screenshot({ path: `${SC}/shots/t257-reserve.png` });
// 5 bis. « Contrat payé » : campagne sans échéancier réglée en un geste, puis annulée
await page.locator('[data-rp-payer$="|2025"]').click(); await page.waitForTimeout(500);
ok('5b. fenêtre : aucune échéance notée, une échéance de 100 % sera ajoutée', /Aucune échéance n’est notée/.test(await txt(top(page))));
await top(page).locator('input[data-rp-paye-le]').fill('2027-01-15'); await top(page).locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
ok('5b. date dans le futur refusée sous le champ', (await top(page).locator('[data-champ="payeLe"] .champ-erreur').count()) === 1, await txt(top(page)));
await top(page).locator('input[data-rp-paye-le]').fill('2026-12-18'); await top(page).locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
{ const c = (await lireDb(page)).contratsAchat.find((x) => x.numero === 'CA-2024-01'); ok('5b. payé : échéance de 100 % datée avec sa trace, une seule réserve en cours', c.paiements[2025].length === 1 && c.paiements[2025][0].pct === 100 && c.paiements[2025][0].payeLe === '2026-12-18' && !!c.paiements[2025][0].solde.le && (await page.locator('[data-rp-ligne][data-rp-active="oui"]').count()) === 1, c.paiements); }
await page.locator('[data-rp-levees]').click(); await page.waitForTimeout(400);
ok('5b. réserve levée affichée, avec la date du geste', (await l25.locator('[data-rp-etat="levee"]').count()) === 1 && /Marqué payé le 20\/12\/2026/.test(await txt(l25)), await txt(l25)); await rp.screenshot({ path: `${SC}/shots/t257-paye.png` });
await page.locator('[data-rp-payer-annuler$="|2025"]').click(); await page.waitForTimeout(400); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(800);
ok('5b. annulé : réserve de nouveau en cours, aucune échéance laissée', !((await lireDb(page)).contratsAchat.find((x) => x.numero === 'CA-2024-01').paiements || {})[2025] && (await page.locator('[data-rp-ligne][data-rp-active="oui"]').count()) === 2);
await page.locator('[data-ca-ligne]', { hasText: 'CA-2026-02' }).locator('[data-ligne-menu]').click(); await page.waitForTimeout(300);
ok('5b. menu d’un contrat sans clause : « Contrat payé… » aussi', (await page.locator('[data-ca-contrat-paye]').count()) === 1); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await page.locator('[data-rp-imprimer]').click(); await page.waitForTimeout(700);
ok('5. état imprimable : contrats, lots, total, mention', (await top(page).locator('[data-rp-rapport="2"]').count()) === 1 && /ne remplace ni le contrat/.test(await txt(top(page))));
await page.keyboard.press('Escape'); await page.waitForTimeout(400);
await l25.locator('[data-rp-lot] button, [data-rp-lot] a').last().click(); await page.waitForTimeout(900);
ok('5. fiche du lot : « Réserve de propriété », contrat et part non payée', (await top(page).locator('[data-rp-lot-notice="1"]').count()) === 1 && /CA-2024-01/.test(await txt(top(page).locator('[data-rp-lot-notice]'))) && /part non payée/.test(await txt(top(page).locator('[data-rp-lot-notice]'))));
await page.screenshot({ path: `${SC}/shots/t257-lot.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
// 6. sortie de ce vin : rappel, jamais un refus
await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator('[data-nouvelle-op-panneau] [data-op-choix="sortie"]').first().click(); await page.waitForTimeout(700);
ok('6. sortie : rien tant que le vin n’est pas choisi', (await top(page).locator('[data-rp-saisie]').count()) === 0);
{ const c = top(page).locator('[data-champ="portionId"] input').first(); await c.click(); await c.fill('AS25-01'); await page.waitForTimeout(300); await page.locator('[role=option]', { hasText: 'AS25-01' }).first().click(); await page.waitForTimeout(500); }
ok('6. vin sous réserve choisi : rappel dans le formulaire', (await top(page).locator('[data-rp-saisie="1"]').count()) === 1 && /avant le paiement complet/.test(await txt(top(page).locator('[data-rp-saisie]'))));
await page.keyboard.press('Escape'); await page.waitForTimeout(400); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
// 7. anglais au téléphone
await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.setViewportSize({ width: 390, height: 844 }); await page.reload(); await page.waitForTimeout(2500); await page.evaluate(() => finEssai(true));
await page.click('#tab-pressoir'); await page.waitForTimeout(700); await page.locator('[role=tab]', { hasText: 'Contracts' }).click(); await page.waitForTimeout(1000);
{ const s = await txt(page.locator('[data-rp]')); ok('7. anglais : Retention of title, Unpaid share, 25 % paid', /Retention of title/i.test(s) && /Unpaid share/i.test(s) && /25 % paid/.test(s) && !/Part non payée|Livré|mélangé/.test(s), s); }
ok('7. téléphone : page pas plus large que l’écran', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391, await page.evaluate(() => document.documentElement.scrollWidth));
await page.evaluate(() => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); x.settings.partenairesComptes.ecartes = {}; localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); }); await page.reload(); await page.waitForTimeout(2500); await page.evaluate(() => finEssai(true));
await comptes(); await page.locator('[data-pc-apres-ouvrir]').click(); await page.waitForTimeout(800);
{ const s = await txt(top(page)); ok('7. anglais : fenêtre « Link entries to partner accounts »', /Link entries to partner accounts/.test(s) && /already entered to link/.test(s) && !/Relier|Cochez|mouvement\(s\)/.test(s), s); }
ok('7. fenêtre au téléphone : pas de débordement', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391); await page.screenshot({ path: `${SC}/shots/t257-tel.png` });
ok('8. aucune erreur', !errors.length, errors);
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); await browser.close(); process.exit(ko ? 1 : 0);
