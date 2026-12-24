// 0.135.0-alpha.1 : contrats d'achat et coopérative — options dans Paramètres › Partenaires, fiche du partenaire (contrats, associé),
// Pressoir › Contrats & apports (engagé et reçu, hors contrat, nouveau contrat refusé sous le champ puis enregistré, avenant, échéance
// payée, relevé d'apports, document récapitulatif de l'engagement), anglais. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const base = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.135.0-alpha.1-contrats.json', import.meta.url), 'utf8'));
base.utilisateurs = []; base.profils = []; base.settings.securite = { actif: false }; delete base.meta.exemple;
const init = { content: `if (!localStorage.getItem('t212-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(base))}); localStorage.setItem('t212-pose', '1'); }` };
const { browser, page, errors } = await open({ init, date: '2027-04-01T09:00:00', viewport: { width: 1400, height: 950 } }); await page.evaluate(() => finEssai(true)); // 0.194.0-alpha.1 : prix et échéances montrés pour ce test
const top = () => page.locator('.overlay').last();
const lireDb = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const enregistrer = async () => { await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500); };
// 1. Paramètres › Partenaires : options et fiche du partenaire
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="apporteurs"]').first().click(); await page.waitForTimeout(500);
ok('1. options cochées (contrats, coopérative), rôle « associé coopérateur » dans la liste', (await page.locator('[data-ca-reglage="actif"]').count()) === 1 && (await page.locator('[data-ca-coop] ').count()) === 1 && /associé coopérateur/i.test(await txt(page.locator('main'))));
await page.locator('tr', { hasText: 'GAEC des Crayères' }).first().click(); await page.waitForTimeout(500);
ok('1. fiche du GAEC : associé n° 12, adhésion, parts', (await top().locator('input[data-ca-associe-numero]').inputValue()) === '12' && (await top().locator('[data-ca-associe-part]').count()) === 1);
await top().locator('input[data-ca-associe-numero]').fill(''); await enregistrer();
ok('1. n° d’inscription vide refusé sous le champ', (await top().locator('[data-champ="associe.numero"] .champ-erreur').count()) === 1, await txt(top()));
await top().locator('input[data-ca-associe-numero]').fill('12'); await top().locator('input[data-ca-associe-duree]').fill('6'); await top().locator('input[data-ca-associe-duree]').press('Tab'); await enregistrer();
ok('1. durée de 6 ans enregistrée', (await lireDb()).apporteurs.find((a) => a.nom === 'GAEC des Crayères').associe.engagement.duree === 6);
await page.locator('tr', { hasText: 'Lefèvre Père & Fils' }).first().click(); await page.waitForTimeout(500);
ok('1. fiche de Lefèvre : résumé du contrat', (await top().locator('[data-ca-resume="1"]').count()) === 1 && /CA-2025-01/.test(await txt(top().locator('[data-ca-resume]'))));
await top().locator('[data-ca-voir]').click(); await page.waitForTimeout(800);
// 2. Pressoir › Contrats & apports
let m = await txt(page.locator('main'));
ok('2. « Voir le suivi » ouvre Pressoir › Contrats & apports : deux contrats, mention', (await page.locator('[data-contrats-achat="2"]').count()) === 1 && /Document de suivi/.test(m), m.slice(0, 500));
ok('2. pastille du sous-onglet : 2 (une échéance en retard, une livraison hors contrat)', /2/.test(await txt(page.locator('[role=tab]', { hasText: 'Contrats & apports' }))));
const e1 = await page.locator('[data-ca-ligne] [data-ca-etat]').evaluateAll((L) => L.map((x) => x.getAttribute('data-ca-etat')));
ok('2. Lefèvre : reste à livrer ; Marchand : au-delà de l’engagement', e1.includes('reste') && e1.includes('depasse'), e1);
ok('2. livraison hors contrat : cru Passy-Grigny', (await page.locator('[data-ca-hors="1"]').count()) === 1 && /Cru : Passy-Grigny/.test(await txt(page.locator('[data-ca-hors]'))));
ok('2. échéances : une payée, une en retard', (await page.locator('[data-ca-echeance-etat="paye"]').count()) === 1 && (await page.locator('[data-ca-echeance-etat="retard"]').count()) === 1);
ok('2. fichier des associés : le GAEC', (await page.locator('[data-ca-associes="1"]').count()) === 1);
await page.screenshot({ path: `${SC}/shots/t212-contrats.png` });
// 3. détail d'un contrat
await page.locator('[data-ca-ligne]', { hasText: 'CA-2026-01' }).click(); await page.waitForTimeout(500);
ok('3. détail : 4 000 kg reçus, pesée listée', /4 000 kg/.test(await txt(top().locator('[data-ca-recu-detail]'))) && /Pesée n°/.test(await txt(top())));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 4. nouveau contrat refusé puis enregistré
await page.locator('[data-ca-nouveau]').click(); await page.waitForTimeout(400);
await top().locator('select[data-ca-partenaire]').selectOption({ label: 'Maison Dubois' });
await top().locator('select[data-ca-produit]').selectOption('mouts');
await enregistrer();
ok('4. quantité engagée manquante refusée sous le champ', (await top().locator('[data-champ="objet.quantite"] .champ-erreur').count()) === 1, await txt(top()));
await top().locator('input[data-ca-quantite]').fill('20'); await top().locator('input[data-ca-quantite]').press('Tab'); await enregistrer();
let d = await lireDb(); const nv = d.contratsAchat.find((c) => c.partenaireId === d.apporteurs.find((a) => a.nom === 'Maison Dubois').id);
ok('4. contrat de moûts enregistré (20 hL, n° proposé), compté dans le suivi', !!nv && nv.objet.unite === 'hL' && nv.objet.quantite === 20 && /^CA-2026-0\d$/.test(nv.numero) && (await page.locator('[data-contrats-achat="3"]').count()) === 1, nv);
// 5. avenant et échéance payée
await page.locator('[data-ca-ligne]', { hasText: 'CA-2025-01' }).locator('[data-ligne-menu]').click(); await page.waitForTimeout(300);
await page.locator('[data-ca-avenants-ouvrir]').click(); await page.waitForTimeout(400);
ok('5. avenants : celui de la base de test', (await top().locator('[data-ca-avenants="1"]').count()) === 1);
await top().locator('input[data-ca-avenant-campagne]').fill('2026'); await top().locator('input[data-ca-avenant-quantite]').fill('8500'); await top().locator('input[data-ca-avenant-quantite]').press('Tab');
await top().locator('[data-ca-avenant-ajouter]').click(); await page.waitForTimeout(500);
d = await lireDb(); ok('5. avenant ajouté (8 500 kg pour 2026)', d.contratsAchat.find((c) => c.numero === 'CA-2025-01').avenants.length === 2);
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
ok('5. engagé mis à jour dans le suivi', /8 500 kg/.test(await txt(page.locator('[data-ca-ligne]', { hasText: 'CA-2025-01' }))));
await page.locator('[data-ca-echeance-etat="retard"] [data-ca-payer]').click(); await page.waitForTimeout(500);
ok('5. échéance en retard marquée payée', (await page.locator('[data-ca-echeance-etat="retard"]').count()) === 0 && (await page.locator('[data-ca-echeance-etat="paye"]').count()) === 2);
// 6. relevé d'apports et document récapitulatif
await page.locator('[data-ca-associe]').locator('[data-ligne-menu]').click(); await page.waitForTimeout(300);
await page.locator('[data-ca-associe-releve]').click(); await page.waitForTimeout(600);
let r = await txt(top());
ok('6. relevé d’apports du GAEC : pesée de 4 000 kg, total, mention', (await top().locator('[data-ca-releve]').count()) === 1 && /4 000 kg/.test(r) && /Document de suivi/.test(r), r.slice(0, 600));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await page.locator('[data-ca-associe]').locator('[data-ligne-menu]').click(); await page.waitForTimeout(300);
await page.locator('[data-ca-associe-recap]').click(); await page.waitForTimeout(600);
r = await txt(top());
ok('6. document récapitulatif : capital 610,00 €, modalités de retrait réglées', (await top().locator('[data-ca-recap]').count()) === 1 && /610,00/.test(r) && /trois mois/.test(r), r.slice(0, 600));
await page.screenshot({ path: `${SC}/shots/t212-recap.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 7. anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500); await page.evaluate(() => finEssai(true));
await page.click('#tab-pressoir'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: /Contracts/ }).first().click(); await page.waitForTimeout(700);
m = await txt(page.locator('main'));
ok('7. anglais : écran traduit', /Tracking document/.test(m) && /Payment instalments/.test(m) && !/Document de suivi|Échéances de paiement|Livraisons hors contrat|Reste à livrer/.test(m), m.slice(0, 800));
ok('aucune erreur de la page', !errors.length, errors);
await browser.close();
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
