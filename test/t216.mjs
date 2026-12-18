// 0.139.0-alpha.1 : déclaration de production d'un négociant vinificateur ou d'une cave coopérative — Registres › Production (document
// expérimental), lignes par produit et par fournisseur, n° EVV corrigé, refus sous le champ, colonnes de la cave coopérative, sites,
// impression, achats de vendanges gardés dans la déclaration de récolte (motif) puis absents de la production, dépôt refusé puis figé,
// réouverture, anglais au téléphone. Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 1500, height: 950 } });
  const top = () => page.locator('.overlay').last();
  const lireDb = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const dp = async () => ((await lireDb()).declarationsProduction || []).find((x) => x.campagne === 2026);
  const onglet = async (re) => { await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(700); };
  // 1. sous-onglet, aperçu, création
  await onglet(/Production/);
  let m = await txt(page.locator('main'));
  ok('1. Registres › Production : bandeau expérimental, mention VENDANGES, aperçu de 3 lignes, Champagne', (await page.locator('[data-production="2026"]').count()) === 1 && (await page.locator('[data-doc-experimental]').count()) >= 1 && /VENDANGES/.test(m) && (await page.locator('[data-dp-apercu="3"]').count()) === 1 && (await page.locator('[data-dp-champagne]').count()) === 1, m.slice(0, 600));
  ok('1. option coopérative active : cave coopérative proposée', (await page.locator('select[data-dp-type]').inputValue()) === 'cooperative');
  await page.locator('select[data-dp-type]').selectOption('negociant'); await page.waitForTimeout(400);
  await page.locator('[data-dp-creer]').click(); await page.waitForTimeout(600);
  ok('1. brouillon : 3 lignes (EARL Marchand, GAEC des Crayères, Maison Dubois), n° EVV à indiquer', (await page.locator('[data-dp-tableau="3"]').count()) === 1 && (await page.locator('[data-dp-alerte$=":ident"]').count()) === 3 && (await page.locator('[data-dp-statut="brouillon"]').count()) === 1);
  m = await txt(page.locator('[data-dp-tableau]'));
  ok('1. raisins, volume issu, moûts, rebêches : 8 000 kg, 46 hL, 27,2 hL, 1,1 hL', /^8\s?000$/.test(await page.locator('[data-dp-cellule$="#apt5:kg"]').inputValue()) && (await page.locator('[data-dp-cellule$="#apt5:volRaisins"]').inputValue()) === '46' && (await page.locator('[data-dp-cellule$="#apt7:moutL"]').inputValue()) === '27,2' && (await page.locator('[data-dp-cellule$="#apt5:rebeche"]').inputValue()) === '1,1', m.slice(0, 500));
  ok('1. lies du négociant, sites', (await page.locator('[data-dp-lies]').count()) === 1 && (await page.locator('[data-dp-sites]').count()) === 1);
  await page.screenshot({ path: `${SC}/shots/t216-production.png` });
  // 2. corrections
  const id5 = page.locator('[data-dp-texte$="#apt5:ident"]'); await id5.fill('5100000001'); await id5.press('Tab'); await page.waitForTimeout(700);
  ok('2. n° EVV saisi : plus d’alerte pour cette ligne', (await page.locator('[data-dp-alerte$="#apt5:ident"]').count()) === 0);
  const v5 = page.locator('[data-dp-cellule$="#apt5:volRaisins"]'); await v5.fill('-3'); await v5.press('Tab'); await page.waitForTimeout(500);
  const k5 = Object.keys((await dp()).valeurs || {}).find((k) => /#apt5$/.test(k));
  ok('2. volume négatif refusé (rien d’enregistré)', !k5 || !((await dp()).valeurs[k5] || {}).volRaisins);
  await v5.fill('45'); await v5.press('Tab'); await page.waitForTimeout(600);
  ok('2. volume corrigé (45 hL), ↺ proposé', (await page.locator('[data-dp-cellule$="#apt5:volRaisins"][data-dp-corrige="oui"]').count()) === 1 && (await page.locator('[data-dp-recalculer$="#apt5:volRaisins"]').count()) === 1);
  await page.locator('[data-dp-recalculer$="#apt5:volRaisins"]').click(); await page.waitForTimeout(500);
  ok('2. ↺ : retour au calcul (46 hL)', (await page.locator('[data-dp-cellule$="#apt5:volRaisins"]').inputValue()) === '46');
  // 3. cave coopérative : colonnes propres
  await page.locator('select[data-dp-type]').selectOption('cooperative'); await page.waitForTimeout(600);
  m = await txt(page.locator('[data-dp-tableau] thead'));
  ok('3. cave coopérative : apport de raisins, volume à éliminer, VCI, VSI, eau éliminée ; plus de lies', /Apport de raisins/i.test(m) && /éliminer/i.test(m) && /VCI/.test(m) && /VSI/.test(m) && (await page.locator('[data-dp-lies]').count()) === 0 && (await dp()).type === 'cooperative', m);
  ok('3. apporteurs non associés signalés', (await page.locator('[data-dp-alerte$=":associe"]').count()) === 3);
  await page.locator('select[data-dp-type]').selectOption('negociant'); await page.waitForTimeout(500);
  // 4. impression
  await page.locator('[data-dp-imprimer]').click(); await page.waitForTimeout(700);
  m = await txt(top());
  ok('4. impression : déclaration, récapitulatifs par produit et par fournisseur, filigrane', (await top().locator('[data-dp-rapport]').count()) === 1 && /Récapitulatif par produit/.test(m) && /Récapitulatif par fournisseur/.test(m) && (await top().locator('.doc-exp-filigrane').count()) >= 1, m.slice(0, 400));
  await top().locator('button', { hasText: 'Fermer' }).last().click(); await page.waitForTimeout(400);
  // 5. achat gardé dans la déclaration de récolte
  await onglet(/Récolte/);
  ok('5. Récolte : achats de vendanges (0 déclaré sur 3)', (await page.locator('[data-dr-achats="0"]').count()) === 1);
  await page.locator('select[data-dr-achat-motif$="#apt5"]').selectOption('SI'); await page.waitForTimeout(600);
  ok('5. motif « Sinistre climatique » : achat déclaré dans la récolte', (await page.locator('[data-dr-achats="1"]').count()) === 1);
  await onglet(/Production/);
  ok('5. Production : la ligne de l’achat gardé disparaît, message', (await page.locator('[data-dp-tableau="2"]').count()) === 1 && (await page.locator('[data-dp-exclus="1"]').count()) === 1);
  // 6. dépôt
  await page.locator('[data-dp-deposer]').click(); await page.waitForTimeout(400);
  await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
  ok('6. dépôt refusé : n° EVV manquant', /n° EVV \(CVI\) manquant/.test(await txt(page.locator('body'))) && (await dp()).statut === 'brouillon');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  for (const p of ['apt4', 'apt7']) { const x = page.locator(`[data-dp-texte$="#${p}:ident"]`); await x.fill(p === 'apt4' ? '5100000002' : '5100000003'); await x.press('Tab'); await page.waitForTimeout(500); }
  await page.locator('[data-dp-deposer]').click(); await page.waitForTimeout(400);
  await top().locator('[data-dp-reference]').fill('DP-FICTIF-1'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(600);
  let d = await dp();
  ok('6. déposée et figée : instantané, lies, sites, référence', d.statut === 'deposee' && d.reference === 'DP-FICTIF-1' && d.instantane.lignes.length === 2 && Array.isArray(d.instantane.sites) && (await page.locator('[data-dp-statut="deposee"]').count()) === 1 && (await page.locator('[data-dp-cellule]').count()) === 0);
  await page.locator('[data-dp-rouvrir]').click(); await page.waitForTimeout(400);
  await top().locator('[data-dp-motif-reouverture]').fill('Superficie à corriger'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(600);
  d = await dp();
  ok('6. rouverte avec son motif, historique', d.statut === 'brouillon' && d.historique.length === 1 && (await page.locator('[data-dp-historique]').count()) === 1);
  ok('aucune erreur de page', errors.length === 0, errors);
  await browser.close();
}
{ // 7. anglais au téléphone
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T09:00:00', viewport: { width: 390, height: 800 }, mobile: true, init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } });
  await page.click('#tab-registres'); await page.waitForTimeout(500); await page.locator('[role=tab]', { hasText: /Production/ }).first().click(); await page.waitForTimeout(700);
  const t = await txt(page.locator('main'));
  ok('7. anglais : déclaration de production traduite', /production declaration/i.test(t) && /Who declares/i.test(t), t.slice(0, 600));
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('7. téléphone : pas de page plus large que l’écran', larg <= 392, larg);
  ok('7. aucune erreur de page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n✗ ${ko} échec(s)` : '\nTOUT VERT'); process.exit(ko ? 1 : 0);
