// 0.194.0-alpha.1 : partie financière des contrats masquée — Pressoir › Contrats & apports sans prix, montant ni échéance (liste, fiche, formulaire,
// export, réglage, document récapitulatif), prix et échéances déjà saisis gardés, réserve de propriété levée puis remise par un bouton, fiche d'un
// lot, DSA sans prix ; téléphone en allemand. Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/[\s\u202f\u00a0]+/g, ' '); const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const top = (page) => page.locator('.overlay').last(); const FIN = /€|\bprix\b|montant|paiement|payée?s?\b|échéances? de|échéancier/i;
const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 1400, height: 950 } }); page.setDefaultTimeout(9000); const w = (n) => page.waitForTimeout(n || 400);
const av = await page.evaluate(() => { const d = normalizeDb(exempleDonnees()); syncConfig(d); const c = d.contratsAchat.find((x) => x.numero === 'CA-2024-01'); c.reserveProp = true; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { prix: JSON.stringify(c.prix), pai: JSON.stringify(c.paiements), prixCoop: d.settings.contratsAchat.prix }; });
await page.reload(); await w(2500);
const contrats = async () => { await page.click('#tab-pressoir'); await w(600); await page.locator('[data-params-item], [role=tab]').filter({ hasText: /Contrats & apports|Verträge/ }).first().click(); await w(1000); };

// 1. liste
await contrats();
{ const m = await txt(page.locator('main')); ok('1. contrats : aucun prix, montant ni échéance ; engagé et reçu montrés', (await page.locator('[data-ca-ligne]').count()) >= 3 && (await page.locator('[data-ca-engage]').count()) >= 3 && (await page.locator('[data-ca-echeances-liste]').count()) === 0 && !FIN.test(m), (m.match(new RegExp('.{40}(?:' + FIN.source + ').{30}', 'i')) || [])[0]); }
ok('1. pastille : la livraison hors contrat seulement', /1/.test(await txt(page.locator('[role=tab]', { hasText: 'Contrats & apports' }))) && /^1 livraison/.test((await page.locator('[role=tab]', { hasText: 'Contrats & apports' }).locator('[title]').first().getAttribute('title')) || ''), await page.locator('[role=tab]', { hasText: 'Contrats & apports' }).innerHTML());
await page.screenshot({ path: `${SC}/shots/t275-contrats.png` });
const l1 = page.locator('[data-ca-ligne]', { hasText: 'CA-2024-01' });
await l1.locator('[data-ligne-menu]').click(); await w(300);
ok('1. menu : « Avenants… » et « Lever la réserve… », plus d’échéances', (await page.locator('[data-ca-avenants-ouvrir]').count()) === 1 && (await page.locator('[data-ca-echeances-ouvrir]').count()) === 0 && /Lever la réserve de propriété…/.test(await txt(page.locator('[data-ca-contrat-paye]')))); await page.keyboard.press('Escape'); await w(300);
await page.locator('[data-ca-ligne]', { hasText: 'CA-2026-02' }).locator('[data-ligne-menu]').click(); await w(300);
ok('1. contrat sans clause : rien à lever', (await page.locator('[data-ca-contrat-paye]').count()) === 0); await page.keyboard.press('Escape'); await w(300);

// 2. fiche et formulaire
await l1.locator('td').first().click(); await w(700);
{ const t = await txt(top(page)); ok('2. fiche du contrat : ni prix ni montant, livraisons listées', (await top(page).locator('[data-ca-montant]').count()) === 0 && !FIN.test(t) && (await top(page).locator('[data-ca-livraison]').count()) >= 1, t.slice(0, 400)); } await page.keyboard.press('Escape'); await w(400);
await l1.locator('button', { hasText: 'Modifier' }).first().click(); await w(700);
{ const t = await txt(top(page)); ok('2. formulaire : plus de « Prix et paiement »', (await top(page).locator('[data-ca-prix], [data-ca-prix-lignes], [data-ca-paiement]').count()) === 0 && !FIN.test(t) && !/prix plancher/.test(await top(page).locator('select[data-ca-type]').innerHTML()), t.slice(0, 400)); }
await top(page).locator('textarea[aria-label="Notes du contrat"]').fill('Relu sans les prix'); await top(page).locator('.sheet-f .btn-primary').last().click(); await w(1000);
{ const c = (await lireDb(page)).contratsAchat.find((x) => x.numero === 'CA-2024-01'); ok('2. enregistré : prix et échéances d’avant gardés', c.notes === 'Relu sans les prix' && JSON.stringify(c.prix) === av.prix && JSON.stringify(c.paiements) === av.pai, [c.notes, c.prix]); }

// 3. réserve de propriété
const rp = page.locator('[data-rp]'); const l26 = page.locator('[data-rp-ligne$="|2026"]');
{ const t = await txt(rp); ok('3. réserve : suivie dans les lots, sans parler de paiement', (await l26.count()) === 1 && /Réserve en cours/.test(t) && !FIN.test(t), t.slice(0, 500)); }
await l26.locator('[data-rp-payer]').click(); await w(500);
ok('3. fenêtre « Lever la réserve de propriété »', /Lever la réserve de propriété — CA-2024-01/.test(await txt(top(page))) && !FIN.test(await txt(top(page))), await txt(top(page)));
await top(page).locator('input[data-rp-paye-le]').fill('2027-01-15'); await top(page).locator('.sheet-f .btn-primary').last().click(); await w(400);
ok('3. date dans le futur refusée sous le champ', /La levée ne peut pas être datée dans le futur/.test(await txt(top(page).locator('[data-champ="payeLe"] .champ-erreur'))));
await top(page).locator('input[data-rp-paye-le]').fill('2026-12-18'); await top(page).locator('.sheet-f .btn-primary').last().click(); await w(1000);
if (await page.locator('[data-rp-levees]').count()) await page.locator('[data-rp-levees]').click(); await w(400);
ok('3. réserve levée le 18/12/2026', /Réserve levée le 18\/12\/2026/.test(await txt(l26)) && /Levée notée le/.test(await txt(l26)) && !FIN.test(await txt(l26)), await txt(l26)); await rp.screenshot({ path: `${SC}/shots/t275-reserve.png` });
await l26.locator('[data-rp-payer-annuler]').click(); await w(400); ok('3. « Remettre la réserve » : demande confirmée', /Remettre la réserve de propriété de CA-2024-01/.test(await txt(page.locator('.overlay').last()))); await page.locator('[data-cfm-ok]').click(); await w(900);
{ const c = (await lireDb(page)).contratsAchat.find((x) => x.numero === 'CA-2024-01'); const p = JSON.parse(av.pai)[2026]; ok('3. réserve remise : échéances d’avant retrouvées', (await l26.getAttribute('data-rp-active')) === 'oui' && c.paiements[2026].length === p.length && c.paiements[2026].every((e, i) => (e.payeLe || '') === (p[i].payeLe || '')), c.paiements[2026]); }
await page.locator('[data-rp-imprimer]').click(); await w(700); ok('3. état imprimable sans paiement', !FIN.test(await txt(top(page))) && /Volume du contrat/i.test(await txt(top(page)))); await page.keyboard.press('Escape'); await w(400);
await rp.locator('[data-rp-lot] .linkish, [data-rp-lot] button, [data-rp-lot] a').first().click(); await w(1000);
ok('3. fiche du lot : part du vendeur, sans part non payée', (await top(page).locator('[data-rp-lot-notice]').count()) === 1 && /% du lot/.test(await txt(top(page).locator('[data-rp-lot-notice]'))) && !FIN.test(await txt(top(page).locator('[data-rp-lot-notice]')))); await page.keyboard.press('Escape'); await w(400);

// 4. export et document récapitulatif
await page.locator('[data-ca-exporter]').click(); await w(500); ok('4. export : quatre feuilles, plus de case « Avec les prix »', (await top(page).locator('[data-ca-export="4"]').count()) === 1 && (await top(page).locator('[data-ca-export-prix]').count()) === 0 && !FIN.test(await txt(top(page)))); await page.keyboard.press('Escape'); await w(400);
const as = page.locator('[data-ca-associe]').first(); await as.locator('[data-ligne-menu]').click(); await w(300); await page.locator('[data-ca-associe-recap]').click(); await w(700);
ok('4. document récapitulatif : le texte déjà saisi s’imprime', (await txt(top(page).locator('[data-ca-recap-prix]'))) === av.prixCoop, await txt(top(page))); await page.keyboard.press('Escape'); await w(400);

// 5. réglage de l'option, puis DSA
await page.click('#tab-params'); await w(600); await page.locator('[data-params-item="apporteurs"]').click(); await w(800);
{ const t = await txt(page.locator('[data-ca-reglage]')); ok('5. réglage : tolérance et retrait, plus de prix', (await page.locator('[data-ca-tolerance]').count()) === 1 && (await page.locator('[data-ca-retrait]').count()) === 1 && (await page.locator('[data-ca-prix-coop]').count()) === 0 && !FIN.test(t), t); }
await page.click('#tab-registres'); await w(500); await page.locator('[role=tab]', { hasText: 'Titres de mouvement' }).first().click(); await w(800);
await page.locator('[data-titre-nouveau="dsa"]').click(); await w(600); await top(page).locator('[data-titre-article-ajouter]').click(); await w(300);
ok('5. DSA : prix facultatif plus demandé', (await top(page).locator('[data-titre-quantite]').count()) >= 1 && (await top(page).locator('[data-titre-prix]').count()) === 0); await page.keyboard.press('Escape'); await w(300); if (await page.locator('[data-cfm-ok]').count()) await page.locator('[data-cfm-ok]').click();

// 6. téléphone, en allemand
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'de')); await page.setViewportSize({ width: 360, height: 780 }); await page.reload(); await w(2600); await contrats();
{ const large = await page.evaluate(() => document.documentElement.scrollWidth); const t = await txt(page.locator('main')); ok('6. téléphone : rien ne dépasse', large <= 360, large); ok('6. allemand : réserve traduite, aucun mot de paiement', /Vorbehalt aufheben…/.test(t) && /Laufender Vorbehalt/.test(t) && !/Réserve en cours|Lever la réserve|Zahlung|Rate\(n\)/.test(t), t.slice(0, 1200)); }
await l26.locator('[data-rp-payer]').click(); await w(500); ok('6. fenêtre traduite, tient dans l’écran', /Eigentumsvorbehalt aufheben/.test(await txt(top(page))) && /Aufgehoben am/i.test(await txt(top(page))) && (await page.evaluate(() => document.documentElement.scrollWidth)) <= 360); await page.screenshot({ path: `${SC}/shots/t275-tel.png` });
ok('aucune erreur de page', !errors.length, errors.slice(0, 3));
await browser.close(); console.log(ko ? `${ko} échec(s)` : 't275 : tout passe'); process.exit(ko ? 1 : 0);
