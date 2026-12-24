// 0.54.0-alpha.2 : crémants et autres effervescents — dégorgement d'un lot de Crémant d'Alsace (parcelles rattachées dans la base) :
// alerte « au moins 9 mois sur lies » du cahier des charges, date de mise en marché, mention de dosage proposée ; fiche du lot fini ;
// anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();

// 0. parcelles du lot de tirage rattachées au Crémant d'Alsace (base modifiée puis rechargée)
const info = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b, '2026-11-26');
  const tir = b.ops.filter((o) => o.type === 'tirage' && R.tir[o.lotId] && R.tir[o.lotId].nb > 0).sort((a, z) => (a.date < z.date ? 1 : -1))[0];
  const P = Object.keys(composition(b, R, tir.lotId).parcelles || {}); appellationDepuisRef(b, "alsace:cremant d'alsace"); const a = b.lists.appellations.find((x) => x.ref && x.ref.id === "alsace:cremant d'alsace");
  b.parcelles.forEach((x) => { if (P.includes(x.id)) x.appellationId = a.id; });
  const rm = opSave(b, { type: 'etape', sousType: 'remuage', date: '2026-08-15', lotId: tir.lotId, newStade: 'sur_pointes' }); if (!rm.ok) throw new Error(rm.msg); // 0.103.0-alpha.1 : seules les bouteilles sur pointes se dégorgent
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return { lot: tir.lotId, code: (b.lots.find((l) => l.id === tir.lotId) || {}).code, date: tir.date, n: P.length }; });
await page.reload(); await page.waitForTimeout(1200);
ok('base préparée : lot de tirage dont les parcelles sont en Crémant d’Alsace', info.n > 0, info);
const plus = (iso, m) => { const [y, mo, d] = iso.split('-').map(Number); const t = new Date(Date.UTC(y, mo - 1 + m, Math.min(d, 28))); return t.toISOString().slice(0, 10); };
// 1. dégorgement trop tôt : alerte, mise en marché, mention de dosage
await page.click('#tab-degorgement'); await page.waitForTimeout(400);
await page.getByRole('button', { name: /Nouveau dégorgement/ }).first().click(); await page.waitForTimeout(400); const f = ov();
await f.locator('[data-champ="date"] input').first().fill(plus(info.date, 6)); await page.waitForTimeout(200);
{ const i = f.locator('[data-champ="sourceLotId"] select, [data-champ="sourceLotId"] input').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption(info.lot); else { await i.click(); await i.fill(info.code); await page.waitForTimeout(200); await page.locator('[role=option]', { hasText: info.code }).first().click(); } }
await page.waitForTimeout(300);
{ const tout = f.locator('[data-bt-degorge-tout]'); if (await tout.count()) { await tout.first().click(); await page.waitForTimeout(200); } } // 0.198.0-alpha.1 : nombre à dégorger non prérempli
await f.locator('[data-champ="dosageGL"] input').first().fill('8'); await page.waitForTimeout(300);
let t = await txt(f.locator('[data-eff-degorgement]'));
ok('dégorgement à 6 mois : alerte « au moins 9 mois » du Crémant d’Alsace, mise en marché, mention « Brut »', /au moins 9 mois/.test(t) && /Mise en marché possible à partir du/.test(t) && /Brut/.test(t), t);
await page.screenshot({ path: SC + '/shots/t110-degorgement.png' });
// 2. date conforme : plus d'alerte, enregistré, fiche du lot fini
await f.locator('[data-champ="date"] input').first().fill(plus(info.date, 10)); await page.waitForTimeout(300);
t = await txt(f.locator('[data-eff-degorgement]'));
ok('dégorgement à 10 mois : durée minimale respectée', /durée minimale respectée/.test(t) && !/au moins 9 mois/.test(t), t);
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
const d = await db(); const fini = (d.lotsFinis || []).find((x) => x.sourceLotId === info.lot && x.dosageGL === 8);
ok('dégorgement enregistré (lot fini, dosage 8 g/L)', !!fini, (d.lotsFinis || []).map((x) => [x.sourceLotId, x.dosageGL]));
for (let i = 0; i < 2 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
if (fini) { await page.locator('main tr, main .tc-carte, main [role=row]', { hasText: fini.code }).first().click().catch(() => {}); await page.waitForTimeout(500); }
const fb = page.locator('[data-eff-fini]');
ok('fiche du lot fini : appellation, mois sur lies, mise en marché, mention de dosage', (await fb.count()) === 1 && /Crémant d'Alsace/.test(await txt(fb)) && /Brut/.test(await txt(fb)) && /à partir du/.test(await txt(fb)));
ok('aucune erreur', !errors.length, errors);
// 3. anglais
await page.locator('footer [data-langue]').selectOption('en').catch(async () => { await page.keyboard.press('Escape'); await page.locator('footer [data-langue]').selectOption('en'); }); await page.waitForTimeout(300);
if (await fb.count()) { const te = await txt(fb); ok('anglais : « On lees », « Release »', /On lees/.test(te) && /Release/.test(te), te); }
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt110 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
