// 0.192.0-alpha.1 : Registres › Annuelles (inventaire annuel DAI, stock au 31 juillet, clôture annuelle — documents expérimentaux) et
// Bilan bio (bilan matière par revendication, toujours disponible) ; anglais au téléphone. Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
{
  // 0. documents désactivés : rien n'est proposé, le bilan bio reste
  const { browser, page, errors } = await open({ jeu: 'complet', experimental: false, date: '2026-12-20T09:00:00', viewport: { width: 1400, height: 950 }, init: () => { window.__sansDocs = true; } });
  await page.click('#tab-registres'); await page.waitForTimeout(600);
  ok('0. documents annuels désactivés : pas de sous-onglet « Annuelles », « Bilan bio » présent', (await page.locator('[role=tab]', { hasText: /Annuelles/ }).count()) === 0 && (await page.locator('[role=tab]', { hasText: /Bilan bio/ }).count()) === 1);
  ok('0. aucune erreur', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 1500, height: 950 } });
  const top = () => page.locator('.overlay').last(); const lireDb = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const da = async (q) => ((await lireDb()).declarationsAnnuelles || []).find((x) => x.quoi === q);
  const onglet = async (re) => { await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(900); };
  // 1. inventaire annuel : préparation
  await onglet(/Annuelles/); let m = await txt(page.locator('main'));
  ok('1. Annuelles : trois documents, bandeau expérimental, dernier exercice clos (2026), date limite à vérifier', (await page.locator('[data-annuelles-choix]').count()) === 3 && (await page.locator('[data-doc-experimental]').count()) >= 1 && (await page.locator('select[data-da-annee]').inputValue()) === '2026' && /10\/09\/2026 \(à vérifier\)/.test(m) && /Rien n’est envoyé/.test(m), m.slice(0, 600));
  ok('1. récoltant ou coopérative : clôture fixée au 31 juillet', (await page.locator('select[data-da-cloture]').isDisabled()) && (await page.locator('select[data-da-cloture]').inputValue()) === '07-31');
  await page.locator('select[data-da-type]').selectOption('negociant'); await page.waitForTimeout(500); await page.locator('select[data-da-cloture]').selectOption('12-31'); await page.waitForTimeout(700);
  ok('1. négociant : clôture au 31 décembre, date limite recalculée', /10\/02\/2026|10\/02\/2027/.test(await txt(page.locator('main'))) && (await lireDb()).settings.exercice.cloture === '12-31');
  await page.locator('select[data-da-type]').selectOption('cooperative'); await page.waitForTimeout(700);
  await page.locator('[data-da-creer]').click(); await page.waitForTimeout(900);
  ok('1. brouillon : deux produits, stock réel à saisir signalé', (await page.locator('[data-da-table="2"]').count()) === 1 && (await page.locator('[data-da-alerte$=":reel"]').count()) === 2);
  // 2. stock réel : saisi, repris du théorique, refus du dépôt tant qu'il manque
  await page.locator('[data-da-deposer]').click(); await page.waitForTimeout(400); await top().locator('button', { hasText: 'Enregistrer' }).last().click(); await page.waitForTimeout(500);
  ok('2. dépôt refusé tant qu’un stock réel manque', /indiquez le stock réel/.test(await txt(page.locator('body'))) && (await da('dai')).statut === 'brouillon'); await top().locator('button', { hasText: /Annuler|Fermer/ }).first().click(); await page.waitForTimeout(400);
  const r1 = page.locator('[data-da-reel="ex-champ-vt"]'); await r1.fill('75,6'); await r1.press('Tab'); await page.waitForTimeout(700); m = await txt(page.locator('[data-da-ligne="ex-champ-vt"]'));
  ok('2. stock réel 75,6 hL : écart −1 hL, pertes totales = pertes en cours + manquant', (await da('dai')).valeurs['ex-champ-vt'].reel === 7560 && /-1|−1/.test(m), m);
  await page.locator('[data-da-egal="ex-champ-vm"]').click(); await page.waitForTimeout(600);
  ok('2. « = » : stock théorique repris (aucun écart constaté)', (await da('dai')).valeurs['ex-champ-vm'].reel === 14190 && (await page.locator('[data-da-alerte$=":reel"]').count()) === 0);
  // 3. pertes par type
  await page.locator('[data-da-detail="ex-champ-vt"]').click(); await page.waitForTimeout(600); m = await txt(top());
  ok('3. pertes par type : élaboration 1,5 %, bois 4,5 %, cuve 0,7 %, source à vérifier', /1,5 %/.test(m) && /4,5 %/.test(m) && /0,7 %/.test(m) && /50-0 K, L et M/.test(m) && /à vérifier/.test(m), m);
  await top().locator('select[data-da-regime]').selectOption('global'); await page.waitForTimeout(600); ok('3. taux global : 6 % sous bois, 3,5 % en cuve', /3,5 %/.test(await txt(top())) && /6 %/.test(await txt(top())));
  const nt = top().locator('[data-da-notes]'); await nt.fill('Évaporation des fûts (fictif)'); await nt.press('Tab'); await page.waitForTimeout(500); await page.screenshot({ path: `${SC}/shots/t273-pertes.png` }); await top().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(400);
  await page.screenshot({ path: `${SC}/shots/t273-dai.png`, fullPage: true });
  // 4. impression, dépôt figé, réouverture
  await page.locator('[data-da-imprimer]').click(); await page.waitForTimeout(700); m = await txt(top());
  ok('4. impression : inventaire et pertes par type, filigrane', (await top().locator('[data-da-rapport="dai"]').count()) === 1 && (await top().locator('[data-doc-exp-filigrane]').count()) === 1 && /Pertes par type/.test(m)); await top().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(400);
  await page.locator('[data-da-deposer]').click(); await page.waitForTimeout(400); await top().locator('[data-da-reference]').fill('REF-FICTIVE-1'); await top().locator('button', { hasText: 'Enregistrer' }).last().click(); await page.waitForTimeout(700);
  ok('4. déposée : figée, plus de champ', (await page.locator('[data-da-statut="deposee"]').count()) === 1 && (await page.locator('[data-da-reel]').count()) === 0 && ((await da('dai')).instantane || {}).lignes.length === 2);
  await page.locator('[data-da-rouvrir]').click(); await page.waitForTimeout(400); await top().locator('button', { hasText: 'Enregistrer' }).last().click(); await page.waitForTimeout(400); ok('4. réouverture sans motif refusée', (await da('dai')).statut === 'deposee');
  await top().locator('[data-da-motif]').fill('Erreur de saisie'); await top().locator('button', { hasText: 'Enregistrer' }).last().click(); await page.waitForTimeout(600); ok('4. rouverte avec son motif, valeurs gardées', (await da('dai')).statut === 'brouillon' && (await da('dai')).valeurs['ex-champ-vt'].reel === 7560 && /Erreur de saisie/.test(await txt(page.locator('[data-da-historique]'))));
  // 5. clôture annuelle : reprend le stock réel de la DAI
  await page.locator('[data-annuelles-choix="cloture"]').click(); await page.waitForTimeout(600); await page.locator('[data-da-creer]').click(); await page.waitForTimeout(800);
  ok('5. clôture : stock réel repris de l’inventaire annuel, report', (await page.locator('[data-da-reel="ex-champ-vt"]').inputValue()) === '75,6' && /Report/i.test(await txt(page.locator('[data-da-table]'))));
  await page.locator('[data-da-imprimer]').click(); await page.waitForTimeout(600); ok('5. procès-verbal imprimable, à dater et signer', /reporté en entrée de l’exercice qui commence le 01\/08\/2026/.test(await txt(top()))); await top().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(300);
  // 6. stock au 31 juillet
  await page.locator('[data-annuelles-choix="stock"]').click(); await page.waitForTimeout(600); await page.locator('[data-da-creer]').click(); await page.waitForTimeout(800); m = await txt(page.locator('[data-da-stock]'));
  ok('6. stock par produit et par site, part au site inconnu signalée, récapitulatif', (await page.locator('[data-da-stock="2"]').count()) === 1 && (await page.locator('[data-da-alerte$=":site"]').count()) === 1 && /Vin · Blanc · Avec AOP ou IGP/.test(m), m);
  await page.screenshot({ path: `${SC}/shots/t273-stock.png`, fullPage: true });
  // 7. bilan bio
  await onglet(/Bilan bio/); m = await txt(page.locator('[data-bilan-bio]'));
  ok('7. bilan bio : revendication bio seule, vendu 10 hL avec son destinataire, compte juste', (await page.locator('[data-bilan-bio="1"]').count()) === 1 && (await page.locator('[data-bb-fiche="bio"][data-bb-ecart="0"]').count()) === 1 && /Maison Dubois/.test(m) && /Écart non expliqué/.test(m) && (await page.locator('[data-doc-experimental]').count()) === 0, m.slice(0, 700));
  await page.screenshot({ path: `${SC}/shots/t273-bio.png`, fullPage: true });
  await page.locator('select[data-bb-campagne]').selectOption('2025-2026'); await page.waitForTimeout(700); await page.locator('select[data-bb-filtre]').selectOption('toutes'); await page.waitForTimeout(500);
  ok('7. campagne précédente, toutes les revendications : passage en conventionnel dit', (await page.locator('[data-bb-fiche]').count()) === 3 && /Passé en conventionnel/.test(await txt(page.locator('[data-bb-fiche="bio"]'))));
  const n = page.locator('[data-bb-note="bio"]'); await n.fill('Lies soutirées (fictif)'); await n.press('Tab'); await page.waitForTimeout(600); ok('7. explication gardée', ((await lireDb()).bilansBio || [])[0].note === 'Lies soutirées (fictif)');
  await page.locator('[data-bb-imprimer]').click(); await page.waitForTimeout(600); ok('7. impression du bilan, sans filigrane', (await top().locator('[data-bb-rapport="3"]').count()) === 1 && (await top().locator('[data-doc-exp-filigrane]').count()) === 0); await top().locator('button', { hasText: 'Fermer' }).last().click();
  ok('7. aucune erreur', errors.length === 0, errors); await browser.close();
}
{
  // 8. anglais au téléphone
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 360, height: 780 }, hasTouch: true, isMobile: true, init: () => localStorage.setItem('oenotrack-langue', 'en') });
  await page.click('#tab-registres'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: /Annual/ }).first().click(); await page.waitForTimeout(700); await page.locator('[data-da-creer]').click(); await page.waitForTimeout(900);
  const m = await txt(page.locator('main')); const large = () => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  ok('8. anglais : textes traduits', !/\b(Stock réel|Pertes|Exercice|Clôture|à vérifier|théorique|Écart)\b/.test(m) && /theoretical/i.test(m), m.slice(0, 1500)); ok('8. téléphone : rien ne dépasse', (await large()) <= 0, await large());
  await page.screenshot({ path: `${SC}/shots/t273-tel.png`, fullPage: true });
  await page.locator('[role=tab]', { hasText: /Organic/ }).first().click(); await page.waitForTimeout(800); const b = await txt(page.locator('[data-bilan-bio]')); ok('8. bilan bio traduit, rien ne dépasse', !/\b(Vendu|Reçu|Élaboré|Pertes|Destinataires|Écart|Rendement|l’année)\b/.test(b) && (await large()) <= 0, [await large(), b.slice(0, 1500)]);
  await page.screenshot({ path: `${SC}/shots/t273-tel-bio.png`, fullPage: true }); ok('8. aucune erreur', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
