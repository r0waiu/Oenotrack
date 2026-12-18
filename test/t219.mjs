// 0.142.0-alpha.1 : conformité réglementaire — SO₂ sans analyse en information, charbon jugé traitement par traitement, alerte écartée
// avec motif (refus sans motif, liste « Alertes écartées », « Remettre »), pastille du sous-onglet, fiche du lot, anglais.
// Données fictives (base de test 0.142.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.142.0-alpha.1-conformite.json', import.meta.url), 'utf8');
const init = `if (!localStorage.getItem('t219')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t219', '1'); }`;
const conformite = async (page) => { await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /Conformit|ompliance/ }).first().click(); await page.waitForTimeout(600); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 950 }, init });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await conformite(page);
  const reg = page.locator('[data-conformite-registre]');
  ok('1. aucune alerte qui compte : pas de pastille, liste vide, notice d’explication', (await page.locator('main [role=tab]', { hasText: /Conformité/ }).locator('[data-pastille]').count()) === 0 && /Aucun lot en alerte/.test(await txt(reg)) && /traitement par traitement/.test(await txt(reg)));
  await page.locator('[data-conformite-tout] input').click(); await page.waitForTimeout(400);
  const t1 = (await page.locator('[data-conformite-alerte]').allInnerTexts()).join(' | ');
  ok('2. « Voir aussi… » : SO₂ en information « à confirmer », lysozyme écarté avec son motif, charbon absent', /SO₂ ajouté 120 mg\/L sans analyse, plafond 70 mg\/L : à confirmer/.test(t1) && /information/.test(t1) && /écartée : Lysozyme retiré du protocole/.test(t1) && !/Charbon/.test(t1) && (await page.locator('[data-conformite-etat="info"]').count()) === 1 && (await page.locator('[data-conformite-etat="ecartee"]').count()) === 1, t1.slice(0, 600));
  await page.screenshot({ path: `${SC}/shots/t219-conformite.png` });
  // 3. un traitement de charbon au-delà de la dose
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b); const p = Object.values(R.portions).find((x) => R.lots[x.lotId].code === 'P26-03-C' && x.vol > 100); const ch = b.produits.find((x) => x.nom === 'Charbon œnologique (fictif)');
    const r = opSave(b, { type: 'intrant', date: '2026-12-14', portionId: p.id, lignes: [{ produitId: ch.id, qty: String(Math.round(p.vol / 100 * 120)) }] }, null, { forcer: true }); if (!r.ok) throw new Error(r.msg); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); });
  await page.reload(); await page.waitForTimeout(1500); await conformite(page);
  const pas = await txt(page.locator('main [role=tab]', { hasText: /Conformité/ }).locator('[data-pastille]'));
  ok('3. un traitement de charbon à 120 g/hL : une alerte qui compte (pastille 1), texte « un traitement à 120,0 g/hL > 100,0 »', pas === '1' && /un traitement à 120,0 g\/hL > 100,0/.test(await txt(page.locator('[data-conformite-registre]'))), pas);
  // 4. écarter : motif exigé
  await page.locator('[data-conformite-ecarter]').first().click(); await page.waitForTimeout(400);
  await page.locator('[data-conformite-ecart-ok]').click(); await page.waitForTimeout(400);
  ok('4. sans motif : refus sous le champ, rien d’écarté', /Indiquez le motif/.test(await txt(page.locator('.overlay').last())) && ((await db()).conformiteEcarts || []).length === 1);
  await page.locator('[data-conformite-motif]').fill('Charbon éliminé au débourbage (fictif)'); await page.locator('[data-conformite-ecart-ok]').click(); await page.waitForTimeout(600);
  const e = (await db()).conformiteEcarts;
  ok('4. avec motif : alerte écartée, tracée ; pastille retirée ; liste vide', e.length === 2 && e.some((x) => x.motif === 'Charbon éliminé au débourbage (fictif)' && Math.round(x.valeur) === 120 && x.le) && (await page.locator('main [role=tab]', { hasText: /Conformité/ }).locator('[data-pastille]').count()) === 0 && /Aucun lot en alerte/.test(await txt(page.locator('[data-conformite-registre]'))));
  // 5. alertes écartées et « Remettre »
  const sec = page.locator('[data-conformite-ecarts]'); await sec.locator('summary').click(); await page.waitForTimeout(300);
  ok('5. « Alertes écartées (2) » : motifs listés', (await sec.getAttribute('data-conformite-ecarts')) === '2' && /Charbon éliminé au débourbage/.test(await txt(sec)));
  const id = e.find((x) => /Charbon/.test(x.motif)).id; await page.locator(`[data-conformite-remettre="${id}"]`).click(); await page.waitForTimeout(600);
  ok('5. « Remettre » : l’alerte revient (pastille 1)', (await txt(page.locator('main [role=tab]', { hasText: /Conformité/ }).locator('[data-pastille]'))) === '1' && (await db()).conformiteEcarts.length === 1);
  // 6. fiche du lot : SO₂ en information
  await page.locator('[data-conformite-tout] input').click(); await page.waitForTimeout(300);
  await page.locator('[data-conformite-registre] tr', { hasText: 'AS25-02' }).locator('button', { hasText: 'AS25-02' }).first().click(); await page.waitForTimeout(800);
  const f = await txt(page.locator('.overlay').last().locator('[data-conformite]'));
  ok('6. fiche du lot AS25-02 : « Informations et alertes écartées », SO₂ à confirmer, pas « non conforme »', /Informations et alertes écartées/.test(f) && /à confirmer par une analyse/.test(f) && !/Lot non conforme/.test(f), f.slice(0, 400));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 7. anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500); await conformite(page);
  ok('7. anglais : « Dismiss… », « one treatment at »', /Dismiss…/.test(await txt(page.locator('[data-conformite-registre]'))) && /one treatment at 120[.,]0 g\/hL/.test(await txt(page.locator('[data-conformite-registre]'))));
  ok('erreurs de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t219 : tout est bon'); process.exit(ko ? 1 : 0);
