// 0.137.0-alpha.1 : jeu d'exemple complété — Crémant de Loire et liqueur de chaptalisation, client qui confie son vin, contrats d'achat et
// coopérative, déclaration de récolte 2026 (eDR, relevés), six documents joints fictifs écrits sur l'appareil à l'ouverture (jamais
// réécrits), rechargement du jeu, anglais. Données fictives.
import { open, declaration, registre } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const SOUS = 'main [role=tablist] [role=tab]';
const aller = async (page, id) => { await page.click('#tab-' + id); await page.waitForTimeout(450); };
const sous = async (page, re) => { await page.locator(SOUS).filter({ hasText: re }).first().click(); await page.waitForTimeout(500); return txt(page.locator('main')); };
const IDS = ['docex-fds-sk', 'docex-ft-lev', 'docex-fds-meche', 'docex-ticket', 'docex-jauge', 'docex-ordre'];
const docs = (page) => page.evaluate(async (ids) => { const out = {}; for (const id of ids) { const b = await docGet(id); out[id] = b ? b.size : 0; } return out; }, IDS);

{ // ---- bureau, en français ----
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-16T09:00:00' });
  // 1. documents fictifs écrits sur l'appareil
  let D = {}; for (let k = 0; k < 20; k++) { D = await docs(page); if (Object.values(D).every((n) => n > 0)) break; await page.waitForTimeout(300); }
  const meta = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).docs.filter((d) => /^docex-/.test(d.id)).map((d) => [d.id, d.taille]));
  ok('1 : six PDF fictifs écrits sur l’appareil à l’ouverture du jeu d’exemple, de la taille notée dans la base', meta.length === 6 && meta.every(([id, t]) => D[id] === t), [D, meta]);
  const avant = await page.evaluate(async () => { const b = await docGet('docex-jauge'); return new Uint8Array(await b.arrayBuffer()).slice(0, 8).join(','); });
  ok('1 : un vrai PDF (en-tête %PDF-1.4)', avant === [37, 80, 68, 70, 45, 49, 46, 52].join(','), avant);
  // un document déjà présent n'est jamais réécrit : on le remplace ici par un autre contenu, puis le jeu est rechargé
  await page.evaluate(async () => { await docPut('docex-jauge', new Blob(['contenu remplacé'], { type: 'text/plain' })); });
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(400);
  const bt = page.locator('button:has-text("Recharger le jeu d’exemple")').first();
  if (await bt.count()) { await bt.click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500); }
  const apres = await docs(page);
  ok('1 : « Recharger le jeu d’exemple » : les documents déjà présents ne sont pas réécrits, aucun ne manque', apres['docex-jauge'] === new TextEncoder().encode('contenu remplacé').length && IDS.every((id) => apres[id] > 0), apres);
  await page.evaluate(async () => { await docDel('docex-jauge'); });
  await page.reload(); await page.waitForTimeout(2500);
  const rec = await docs(page); ok('1 : document effacé de l’appareil : réécrit à l’ouverture suivante', rec['docex-jauge'] > 100, rec);
  await page.waitForTimeout(7000); const g = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).docs.filter((d) => /^docex-/.test(d.id)).map((d) => d.garde && d.garde.statut));
  ok('1 : documents acceptés par la garde (aucun signalé)', g.length === 6 && g.every((s) => s === 'ok'), g);
  // 2. ce que le jeu montre de plus
  await aller(page, 'cuverie'); let t = await txt(page.locator('main'));
  ok('2 : Cuverie — le chai de Saumur a ses cuves S10 et S11', /Chai de Saumur 19 contenants/.test(t), t.slice(0, 400));
  await aller(page, 'ops'); t = await sous(page, /Liqueurs de chaptalisation/);
  ok('2 : Opérations › Liqueurs de chaptalisation — LCH-26-01 en cuve S11', await page.locator('[data-liqueurs-chaptal]').count() === 1 && /LCH-26-01/.test(t) && /S11/.test(t), t.slice(0, 500));
  await aller(page, 'pressoir'); t = await sous(page, /Contrats/);
  ok('2 : Pressoir › Contrats & apports — trois contrats atteints, une livraison hors contrat, un associé', /CA-2024-01/.test(t) && /CA-2026-01/.test(t) && /CA-2026-02/.test(t) && (await page.locator('[data-ca-hors="1"]').count()) === 1 && /A-0007/.test(t), t.slice(0, 600));
  await registre(page, 'comptes'); await page.waitForTimeout(500); t = await txt(page.locator('main'));
  ok('2 : Registres › Comptes des partenaires — le client et ses 18,00 hL confiés', (await page.locator('[data-comptes="1"]').count()) === 1 && /Coteaux Gris/.test(t) && /18,00 hL/.test(t), t.slice(0, 600));
  await declaration(page, 'recolte'); t = await txt(page.locator('main'));
  ok('2 : Registres › Récolte — déclaration 2026 en brouillon, Crémant de Loire dans le tableau, eDR Champagne', (await page.locator('[data-recolte="2026"]').count()) === 1 && (await page.locator('[data-dr-statut="brouillon"]').count()) === 1 && /Crémant de Loire/.test(t) && (await page.locator('[data-edr-section]').count()) === 1, [await page.locator('[data-dr-statut]').count(), /Crémant de Loire/.test(t), await page.locator('[data-recolte="2026"]').count(), await page.locator('[data-edr-section]').count()]);
  ok('2 : aucune erreur de la page', errors.length === 0, errors);
  await page.screenshot({ path: SC + '/shots/t214-recolte.png' });
  await browser.close();
}
{ // ---- téléphone, en anglais ----
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-16T09:00:00', viewport: { width: 390, height: 800 }, mobile: true, init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } });
  await declaration(page, 'recolte'); const t = await txt(page.locator('main')); const w = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('3 : téléphone, en anglais — Registres › Récolte affichée, jamais plus large que l’écran', /Crémant de Loire/.test(t) && w <= 392, [w, t.slice(0, 300)]);
  ok('3 : notes de la version traduites', await page.evaluate(() => CHANGELOG.find((c) => c.v === '0.137.0-alpha.1').notes.every((n) => traduire(n, 'en') !== n)));
  ok('3 : aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUT EST BON'); process.exit(ko ? 1 : 0);
