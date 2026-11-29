// 0.54.0-alpha.1 : vins doux — Pressoir › « 🍯 Tries » (profil avec des vins doux), pesée marquée « trie n° » (richesse en sucre, état),
// bilan par parcelle ; mutage depuis « ＋ Nouvelle opération » (alcool tracé, TAV visé → alcool, calcul), volume de la cuve + alcool,
// jaugeage d'ajout tracé, anglais. Données fictives (jeu d'exemple ; alcool fictif posé dans la base).
import { open, reglerVignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-11-26T10:00:00' });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();
const sousOnglet = (t) => page.locator('main [role=tab]', { hasText: t });

// 0. Champagne seule : pas de sous-onglet « Tries »
await page.click('#tab-pressoir'); await page.waitForTimeout(300);
ok('Champagne seule : pas de sous-onglet « 🍯 Tries »', !(await sousOnglet('Tries').count()));
// 1. vins doux produits → sous-onglet, pesée avec une trie
await reglerVignoble(page, 'bordeaux', ['blanc', 'doux']);
await page.click('#tab-pressoir'); await page.waitForTimeout(300);
ok('vins doux produits : Pressoir › « 🍯 Tries »', (await sousOnglet('Tries').count()) === 1);
await sousOnglet('Pesées').first().click(); await page.waitForTimeout(300);
await page.locator('[aria-label="Année des vendanges"]').selectOption('2026').catch(() => {}); await page.waitForTimeout(250);
await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(400); let f = ov();
ok('pesée : section « Trie (vins doux) »', (await f.locator('[data-pesee-trie]').count()) === 1);
await f.locator('[data-heure]').fill('10:20'); await f.locator('[data-netkg]').fill('450');
await f.locator('[data-tap]').fill('15').catch(() => {});
await f.locator('input[aria-label="Trie n°"]').fill('1'); await f.locator('input[aria-label="Richesse en sucre"]').fill('260');
await f.locator('select[aria-label="État de la trie"]').selectOption('botrytis');
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
for (let i = 0; i < 2 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
let d = await db(); const pt = d.ops.find((o) => o.type === 'apport' && o.pesee && o.pesee.trie === 1);
ok('… pesée enregistrée : trie n° 1, 260 g/L, botrytis', pt && pt.pesee.sucres === 260 && pt.pesee.etatTrie === 'botrytis', pt && pt.pesee);
await sousOnglet('Tries').click(); await page.waitForTimeout(300);
let t = await txt(page.locator('[data-tries]'));
ok('bilan des tries : trie n° 1, 450 kg, 260 g/L, pourriture noble', /n° 1/.test(t) && /450/.test(t) && /260 g\/L/.test(t) && /Pourriture noble/.test(t), t.slice(0, 400));
await page.screenshot({ path: SC + '/shots/t109-tries.png' });
// 2. mutage : alcool fictif posé dans la base, puis « ＋ Nouvelle opération › Mutage »
await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); b.produits.push({ id: 'pr-alc109', nom: 'Alcool neutre fictif 96 %', categorie: 'oeno', unite: 'L', actif: true });
  b.arrivages.push({ id: 'ar-alc109', produitId: 'pr-alc109', numLot: 'AN-109', date: '2026-11-01', qty: 500, dluo: '', fournisseurId: '' }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); });
await page.reload(); await page.waitForTimeout(1200);
const cuve = await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(b, '2026-11-26'); const p = Object.values(R.portions).filter((x) => x.vol > 500).sort((a, z) => z.vol - a.vol)[0]; return { id: p.id, vol: p.vol, lot: p.lotId, nom: contName(b, p.contenantId) }; });
await page.click('#tab-ops'); await page.waitForTimeout(400);
if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('main [data-nouvelle-op]').click(); await page.waitForTimeout(300); }
await page.keyboard.type('Mutage'); await page.waitForTimeout(250); await page.keyboard.press('Enter'); await page.waitForTimeout(500);
f = ov(); ok('« Mutage » : formulaire propre (alcool, lot fournisseur, calcul)', (await f.locator('[data-mutage-form]').count()) === 1);
{ const i = f.locator('[aria-label="Cuve à muter"]').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption(cuve.id); else { await i.click(); await i.fill(cuve.nom); await page.waitForTimeout(200); await page.locator('[role=option]', { hasText: cuve.nom }).first().click(); } await page.waitForTimeout(250); }
await f.locator('input[aria-label="TAV du vin"]').fill('8'); await f.locator('input[aria-label="Sucres du vin"]').fill('110');
await f.locator('input[aria-label="TAV visé"]').fill('16'); await page.waitForTimeout(250);
t = await txt(f.locator('[data-mutage-calcul]'));
const attendu = Math.round((cuve.vol * 8 / 80) * 10) / 10;
ok('calcul : alcool à ajouter pour 16 % vol, TAV obtenu 16,00 % vol', /16,00 % vol/.test(t) && t.includes(String(attendu).replace('.', ',').replace(/\B(?=(\d{3})+(?!\d))/g, ' ').split(',')[0].slice(0, 2)), { t, attendu });
await f.locator('[data-mutage-ok]').click(); await page.waitForTimeout(600);
d = await db(); const m = d.ops.find((o) => o.type === 'intrant' && o.sousType === 'mutage');
const j = m && d.ops.find((o) => o.id === m.recalageId);
ok('mutage enregistré : ligne d’alcool (lot AN-109), jaugeage d’ajout tracé, TAV obtenu gardé', m && m.lignes[0].arrivageId === 'ar-alc109' && Math.abs(m.lignes[0].qty - attendu) < 0.11 && j && j.sousType === 'ajout_mutage' && m.mutage.tavObtenu === 16, m);
const vol2 = await page.evaluate((lot) => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return replay(b).lotVol[lot]; }, cuve.lot);
ok('… volume du lot = volume avant + alcool', Math.abs(vol2 - (cuve.vol + m.mutage.alcoolL)) < 0.05, { vol2, avant: cuve.vol });
ok('aucune erreur', !errors.length, errors);
// 3. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(300);
await page.click('#tab-pressoir'); await page.waitForTimeout(300); await sousOnglet('Pickings').click(); await page.waitForTimeout(300);
t = await txt(page.locator('[data-tries]'));
ok('anglais : « Pickings », « Noble rot »', /Noble rot/.test(t) && /no\. 1/.test(t), t.slice(0, 300));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt109 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
