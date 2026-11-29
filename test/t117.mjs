// 0.58.0-alpha.2 (audit, lot B, choix validé « dépendances = confirmation ») : modification d'une entrée de moûts qui casse le soutirage
// suivant → dialogue de confirmation qui le liste (annuler : rien ne change ; confirmer : enregistrée) ; suppression d'une opération dont le
// lot porte une analyse → confirmation qui la liste, l'analyse reste ; jaugeage d'ajout d'un mutage jamais supprimé seul ; Pressoir ›
// Pressurages sur une grande base : un seul rejeu pour tous les marcs (budget). Données fictives (jeu d'exemple, opérations posées dans la base).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();

// ---- opérations fictives posées dans la base (moteur de la page)
const ids = await page.evaluate(() => {
  const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); syncConfig(d); const R0 = replay(d);
  const V = d.contenants.filter((c) => c.statut !== 'archive' && !Object.values(R0.portions).some((p) => p.contenantId === c.id) && c.volMax > 2000);
  const entree = (cid, code, date) => ({ type: 'entree_mout', date, apporteurId: '', ref: '', millesime: '2026', entrees: [{ compartiment: 'C1', cepageId: 'chard', fractionId: 'cuvee', cruId: '', qualifId: 'conv', volL: 1000, dests: [{ contenantId: cid, volL: 1000 }] }], lots: [{ contenantId: cid, code, designation: '' }] });
  const e = opSave(d, entree(V[0].id, 'T117-E', '2026-11-20')); const s = opSave(d, { type: 'soutirage', date: '2026-11-22', portionId: e.op.lots[0].portionId, volL: 600, destId: V[1].id, pertes: [], lignes: [] });
  const e2 = opSave(d, entree(V[2].id, 'T117-A', '2026-11-21')); const a = analyseSave(d, { lotId: e2.op.lots[0].lotId, date: '2026-11-22', valeurs: { tap: 10.4 }, modeleId: 'm_mout' });
  d.produits.push({ id: 'pr-alc117', nom: 'Alcool neutre fictif 96 %', categorie: 'oeno', unite: 'L', actif: true }); d.arrivages.push({ id: 'ar-alc117', produitId: 'pr-alc117', numLot: 'AN-117', date: '2026-11-01', qty: 500, dluo: '', fournisseurId: '' });
  const p = Object.values(replay(d, '2026-11-23').portions).filter((x) => x.vol > 500 && x.lotId !== e.op.lots[0].lotId && x.lotId !== e2.op.lots[0].lotId).sort((x, y) => y.vol - x.vol)[0];
  const m = mutageSave(d, { date: '2026-11-23', portionId: p.id, produitId: 'pr-alc117', arrivageId: 'ar-alc117', titre: 96, tav: 8, alcoolL: 20 });
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d));
  return { e: e.op.id, s: s.op.id, e2: e2.op.id, a: a.ok, lot2: e2.op.lots[0].lotId, m: m.ok && m.op.id, j: m.ok && m.op.recalageId };
});
ok('base préparée : entrée de moûts, soutirage, entrée avec analyse, mutage avec son jaugeage d’ajout', ids.e && ids.s && ids.e2 && ids.a && ids.m && ids.j, ids);
await page.reload(); await page.waitForTimeout(1200);
const journal = async () => { await page.locator('#tab-ops').click(); await page.waitForTimeout(300); const j = page.locator('main [role=tab]', { hasText: 'Journal' }); if (await j.count()) { await j.first().click(); await page.waitForTimeout(300); } };
const ligne = (id) => page.locator(`[data-op-actions="${id}"]:visible`).first();

// ---- 1. modification qui casse le soutirage : confirmation
await journal();
const modifier = async () => { await ligne(ids.e).locator('button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(600); const f = ov(); await f.locator('[data-champ="date"] input').first().fill('2026-11-23'); await page.waitForTimeout(500); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500); };
await modifier();
let dlg = page.locator('[role=alertdialog]'); let t = (await dlg.count()) ? await txt(dlg) : '';
ok('1 : entrée reportée après le soutirage → « Modifier quand même ? » qui liste le soutirage (portion introuvable)', /Modifier quand même/.test(t) && (await dlg.locator('[data-dependants] [data-dependant]').count()) === 1 && /Soutirage/.test(t) && /introuvable/.test(t), t.slice(0, 400));
await page.screenshot({ path: SC + '/shots/t117-modifier.png' });
ok('1 : focus sur « Annuler » (action dangereuse)', await page.evaluate(() => document.activeElement && document.activeElement.hasAttribute('data-cfm-annuler')));
await dlg.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
let d = await db();
ok('1 : annulé — l’entrée garde sa date (rien n’est changé)', d.ops.find((o) => o.id === ids.e).date === '2026-11-20');
for (let i = 0; i < 2 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
await modifier(); dlg = page.locator('[role=alertdialog]'); await dlg.locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
d = await db();
ok('1 : confirmé — entrée enregistrée au 23/11, le soutirage reste au journal', d.ops.find((o) => o.id === ids.e).date === '2026-11-23' && d.ops.some((o) => o.id === ids.s));
for (let i = 0; i < 2 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }

// ---- 2. suppression d'une opération dont le lot porte une analyse
await journal();
const supprimer = async (id) => { await ligne(id).locator('[data-op-menu]').click(); await page.waitForTimeout(200); await page.locator('[role=menuitem]', { hasText: /Supprimer|Delete/ }).last().click(); await page.waitForTimeout(400); };
await supprimer(ids.e2); dlg = page.locator('[role=alertdialog]'); t = (await dlg.count()) ? await txt(dlg) : '';
ok('2 : suppression → la confirmation liste l’analyse rattachée au lot (elle reste dans la base), bouton « Supprimer quand même »', /Analyse/.test(t) && /restent dans la base/.test(t) && /T117-A/.test(t) && /Supprimer quand même/.test(await txt(dlg.locator('[data-cfm-ok]'))), t.slice(0, 400));
await dlg.locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
d = await db();
ok('2 : supprimée — l’analyse reste (rattachée à l’ancien lot)', !d.ops.some((o) => o.id === ids.e2) && d.analyses.some((x) => x.lotId === ids.lot2));

// ---- 3. jaugeage d'ajout du mutage : jamais supprimé seul
await journal();
if (await ligne(ids.j).count()) {
  await supprimer(ids.j); await page.waitForTimeout(300);
  d = await db(); const msg = await page.locator('.toast').last().innerText().catch(() => '');
  ok('3 : jaugeage d’ajout du mutage non supprimé seul (message : supprimer le mutage)', d.ops.some((o) => o.id === ids.j) && /créé par/.test(msg) && !(await page.locator('[role=alertdialog]').count()), msg);
} else ok('3 : jaugeage d’ajout visible dans le journal', false);

// ---- 4. anglais
await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1200);
await journal(); await supprimer(ids.e);
dlg = page.locator('[role=alertdialog]'); t = (await dlg.count()) ? await txt(dlg) : '';
ok('4 : anglais — confirmation traduite', /Delete this operation\?/.test(t) && !/Supprimer/.test(t), t.slice(0, 300));
if (await dlg.count()) await dlg.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(300);
await supprimer(ids.j); await page.waitForTimeout(300); const msgEn = await page.locator('.toast').last().innerText().catch(() => '');
ok('4 : anglais — refus du jaugeage d’ajout traduit', /This adjustment gauging was created by/.test(msgEn) && !/créé par/.test(msgEn), msgEn);
await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'fr'); });

// ---- 5. Pressoir › Pressurages sur une grande base : un seul rejeu pour les dépendances des marcs
await page.evaluate(() => {
  const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ap0 = d.ops.find((o) => o.type === 'apport' && o.pesee); const pr0 = d.ops.find((o) => o.type === 'pressurage');
  const pad = (n) => String(n).padStart(2, '0'); let seq = d.meta.opSeq || 0;
  for (let i = 0; i < 80; i++) {
    const date = `2026-09-${pad(8 + (i % 14))}`; const a = { id: `ap117-${i}`, seq: ++seq, type: 'apport', date, cepageId: ['chard', 'pn', 'pm'][i % 3], kg: 4000, qualifId: 'conv', cruId: ap0.cruId, apporteurId: ap0.apporteurId, ref: `BP${i}`, pesee: { num: 100 + i, heure: '07:00', valide: { le: `${date}T07:05:00`, par: '' } } };
    const fr = [['cuvee', 2050, 'C'], ['taille1', 500, 'T']].map(([f, v, s], k) => ({ fractionId: f, volL: v, contenantId: d.contenants[(2 * i + k) % d.contenants.length].id, code: `PX26-${pad(i)}-${s}`, lotId: `lpx117-${i}-${k}`, portionId: `ppx117-${i}-${k}` }));
    const m = { id: `pr117-${i}`, seq: ++seq, type: 'pressurage', date, equipementId: pr0.equipementId, charges: [{ apportId: a.id, kg: 4000 }], parentLotId: `lp117-${i}`, parentSpec: { code: `PX26-${pad(i)}`, designation: `Pressée ${i}`, millesime: '2026', qualifId: 'conv' }, fractions: fr, marc: { num: 100 + i, heureDebut: '08:00', heureFin: '11:00', valide: { le: `${date}T11:05:00`, par: '' } } };
    d.ops.push(a, m); d.lots.push({ id: m.parentLotId, code: m.parentSpec.code, type: 'pressee', qualif: 'conv', parentIds: [], sources: [], opId: m.id, date, stade: 'mout' }, ...fr.map((x) => ({ id: x.lotId, code: x.code, type: 'fraction', qualif: 'conv', parentIds: [m.parentLotId], sources: [], fractionId: x.fractionId, opId: m.id, date, stade: 'mout' })));
  }
  d.meta.opSeq = seq; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d));
});
await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-pressoir'); await page.waitForTimeout(400);
await page.locator('[aria-label="Année des vendanges"]').selectOption('2026').catch(() => {}); await page.waitForTimeout(300);
const mesure = await page.evaluate(async () => {
  const b = [...document.querySelectorAll('main [role=tab]')].find((x) => /Pressurages/.test(x.textContent)); if (!b) return { absent: true };
  let n = 0; const r0 = window.replay; window.replay = function (...a) { n += 1; return r0.apply(this, a); };
  const t0 = performance.now(); b.click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); const ms = Math.round(performance.now() - t0);
  const nVu = n; const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); dependentsOf(d, d.ops.find((o) => o.type === 'pressurage')); const temoin = n - nVu; window.replay = r0; // témoin : le compteur voit bien les rejeux
  return { ms, n: nVu, temoin, lignes: document.querySelectorAll('[data-num-marc]').length };
});
ok('5 : Pressurages (80 marcs de plus) — dépendances des marcs sur un seul rejeu, ouverture dans le budget (< 1 500 ms)', !mesure.absent && mesure.temoin >= 1 && mesure.n <= 3 && mesure.ms < 1500 && mesure.lignes >= 80, mesure); console.log('   mesure', JSON.stringify(mesure));
await page.screenshot({ path: SC + '/shots/t117-pressurages.png' });

ok('aucune erreur de page', !errors.length, errors.slice(0, 5));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt117 : TOUS LES CONTRÔLES PASSENT');
process.exitCode = ko ? 1 : 0;
