// 0.134.0-alpha.1 : comptes de propriété des partenaires — option dans Paramètres › Partenaires, fiche du client (taux de pertes, statut
// AIDAC, solde), Registres › Comptes des partenaires (écarts, changement de catégorie à valider, mouvement refusé sous le champ puis
// enregistré, lots attribués, relevé avec pertes convenues), DRM vue par client, fin de tirage AIDAC, anglais. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const base = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.134.0-alpha.1-comptes.json', import.meta.url), 'utf8'));
base.utilisateurs = []; base.profils = []; base.settings.securite = { actif: false }; delete base.meta.exemple;
const init = { content: `if (!localStorage.getItem('t211-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(base))}); localStorage.setItem('t211-pose', '1'); }` };
const { browser, page, errors } = await open({ init, date: '2026-12-18T09:00:00', viewport: { width: 1400, height: 950 } });
const top = () => page.locator('.overlay').last();
const lireDb = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// 1. Paramètres › Partenaires : option et fiche du client
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="apporteurs"]').first().click(); await page.waitForTimeout(500);
ok('1. option cochée dans Paramètres › Partenaires, rôle « client (vins confiés) » dans la liste', (await page.locator('[data-pc-reglage="actif"]').count()) === 1 && /client \(vins confiés\)/i.test(await txt(page.locator('main'))));
await page.locator('tr', { hasText: 'Domaine Hennequin' }).first().click(); await page.waitForTimeout(500);
const tx0 = await top().locator('input[data-pc-taux]').inputValue(); const fa0 = await top().locator('select[data-pc-facon]').inputValue();
ok('1. fiche : vins confiés (taux 0,5 %, statut AIDAC) et solde du compte', tx0 === '0,5' && fa0 === 'recoltant' && (await top().locator('[data-pc-compte-resume]').count()) === 1, [tx0, fa0, await top().locator('[data-pc-compte-resume]').count()]);
await top().locator('input[data-pc-taux]').fill('25'); await top().locator('input[data-pc-taux]').press('Tab'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('1. taux de 25 % refusé sous le champ', (await top().locator('[data-champ="compte.taux"] .champ-erreur').count()) === 1, await txt(top()));
await top().locator('input[data-pc-taux]').fill('1'); await top().locator('input[data-pc-taux]').press('Tab'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
ok('1. taux de 1 % enregistré', (await lireDb()).apporteurs.find((a) => a.nom === 'Domaine Hennequin').compte.taux === 1);
// 2. Registres › Comptes des partenaires
await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: 'Comptes des partenaires' }).click(); await page.waitForTimeout(700);
let m = await txt(page.locator('main'));
ok('2. mention « document préparatoire », manque signalé, deux clients', /Document préparatoire/.test(m) && (await page.locator('[data-pc-ecarts]').count()) === 1 && (await page.locator('[data-pc-client-carte]').count()) === 2, m.slice(0, 800));
ok('2. changement de catégorie à valider (moût passé en vin)', (await page.locator('[data-pc-proposition="conversion"]').count()) === 1 && /a changé de catégorie : Moût · Blanc · Conventionnel · 2026 → Vin en vrac · Blanc · Conventionnel · 2026\. Reporter 7,00 hL de son compte en 7,00 hL/.test(m), await txt(page.locator('[data-pc-propositions]')));
await page.screenshot({ path: `${SC}/shots/t211-comptes.png` });
await page.locator('[data-pc-proposition-valider]').click(); await page.waitForTimeout(600);
m = await txt(page.locator('main'));
ok('2. validé : plus de proposition, compte reporté en vin 2026', (await page.locator('[data-pc-proposition]').count()) === 0 && (await page.locator('[data-pc-client-carte] [data-pc-solde="vin|blanc||conv|2026"]').count()) === 1);
// 3. mouvement refusé puis enregistré
await page.locator('[data-pc-client-mouv]').first().click(); await page.waitForTimeout(400);
await top().locator('select[data-pc-mouv-type]').selectOption('restitue');
await top().locator('select[data-pc-cat-nature="cat"]').selectOption('vin');
await top().getByLabel('Couleur (Catégorie de vin)').selectOption('blanc');
await top().getByLabel('Revendication (Catégorie de vin)').selectOption('conv');
await top().getByLabel('Millésime (Catégorie de vin)').fill('2025');
await top().locator('input[data-pc-mouv-vol]').fill('5000'); await top().locator('input[data-pc-mouv-vol]').press('Tab');
ok('3. solde affiché sous le volume', /Solde du compte à cette date : 8,00 hL/.test(await txt(top())), await txt(top()));
await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('3. restitution au-delà du compte refusée sous le volume', (await top().locator('[data-champ="volL"] .champ-erreur').count()) === 1 && /deviendrait négatif/.test(await txt(top())), await txt(top()));
await top().locator('input[data-pc-mouv-vol]').fill('300'); await top().locator('input[data-pc-mouv-vol]').press('Tab'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
ok('3. restitution de 300 L enregistrée', (await lireDb()).comptesMouvements.some((x) => x.type === 'restitue' && x.volL === 300));
// 4. lots attribués
await page.locator('[data-pc-client-lots]').first().click(); await page.waitForTimeout(400);
ok('4. lots attribués : le lot de la proposition validée', (await top().locator('[data-pc-attributions]').getAttribute('data-pc-attributions')) === '1', await txt(top()));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 5. relevé
await page.locator('[data-pc-client-releve]').first().click(); await page.waitForTimeout(600);
let r = await txt(top());
ok('5. relevé : soldes, pertes convenues dues, mention', (await top().locator('[data-pc-releve-cat]').count()) >= 2 && /Pertes convenues dues/.test(r) && /Document préparatoire/.test(r), r.slice(0, 900));
await top().locator('[data-pc-pertes-constater]').click(); await page.waitForTimeout(600);
ok('5. pertes convenues enregistrées', (await lireDb()).comptesMouvements.some((x) => x.type === 'perte'));
await page.screenshot({ path: `${SC}/shots/t211-releve.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 6. DRM vue par client
await page.locator('[role=tab]', { hasText: 'DRM' }).click(); await page.waitForTimeout(800);
const per = page.getByLabel('Période', { exact: true }); if (await per.count()) { const opts = await per.locator('option').evaluateAll((L) => L.map((o) => o.value)); const v = opts.find((x) => /2026-12/.test(x)); if (v) await per.selectOption(v); await page.waitForTimeout(800); }
ok('6. DRM : vue par client (vins confiés)', (await page.locator('[data-pc-drm]').count()) === 1, (await txt(page.locator('main'))).slice(0, 400));
// 7. anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: /partner/i }).first().click(); await page.waitForTimeout(700);
m = await txt(page.locator('main'));
ok('7. anglais : écran traduit', /Preparatory document/.test(m) && !/Comptes des partenaires|Document préparatoire|Mouvements \(/.test(m), m.slice(0, 600));
ok('aucune erreur de la page', !errors.length, errors);
await browser.close();
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
