// 0.195.0-alpha.1 : fichiers pour VENDANGES et DAES (documents expérimentaux) — Registres › Récolte et Production : produit associé (rebêches)
// avec son code, points à corriger avant le fichier, fichier JSON enregistré par l'utilisateur, impression « à recopier », motif d'une
// déclaration rouverte après la date limite ; titres de mouvement : DAES (n° d'expéditeur certifié). Téléphone à 360 px, anglais.
// Jeu d'exemple complet, données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 1200) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : ''); const erreurs = [];
const lire = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const haut = (page) => page.locator('.overlay').last();
const onglet = async (page, re) => { await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(700); };
const recevoir = async (page, btn) => { const [dl] = await Promise.all([page.waitForEvent('download'), btn.click()]); return JSON.parse(fs.readFileSync(await dl.path(), 'utf8')); };
{
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-11-20T09:00:00', viewport: { width: 1500, height: 1000 } }); page.setDefaultTimeout(9000); const w = (n) => page.waitForTimeout(n || 400);
  // 1. récolte : produit associé
  await onglet(page, /Récolte/); const R = page.locator('[data-recolte]'); const d0 = (await lire(page)).declarationsRecolte.find((x) => x.campagne === 2026);
  const cle = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.lists.appellations.find((a) => /Crémant/.test(a.label)).id + '|blanc'; });
  ok('1. ligne des rebêches (produit associé) proposée pour le Crémant', (await R.locator('[data-dr-associe="rebeche"]').count()) === 1 && (await R.locator(`[data-dr-cellule="${cle}:rebeche"]`).count()) === 1, await txt(R.locator('[data-dr-tableau]')));
  const reb = R.locator(`[data-dr-cellule="${cle}:rebeche"]`); await reb.fill('1,2'); await reb.press('Tab'); await w(600); const code = R.locator(`[data-dr-associe-code="${cle}:rebeche"]`);
  ok('1. rebêches saisies : volume gardé en litres, code proposé', (await code.count()) === 1 && /^[1-4][BRS]\d{3}/.test(await code.inputValue()) && (await lire(page)).declarationsRecolte.find((x) => x.id === d0.id).valeurs[cle].rebeche === 120, await code.count() && await code.inputValue());
  await page.screenshot({ path: SC + '/shots/t276-recolte.png' });
  // 2. points à corriger
  await R.locator('[data-vd-ouvrir="recolte"]').click(); await w(); let f = haut(page); const g = f.locator('[data-vd-points="bloquants"]');
  ok('2. fichier pour VENDANGES : bandeau expérimental, points à corriger, enregistrement fermé tant qu’il en reste', (await f.locator('[data-vd-fichier="recolte"]').count()) === 1 && (await f.locator('[data-doc-experimental]').count()) === 1 && /Rien n’est envoyé/.test(await txt(f)) && +(await g.getAttribute('data-vd-n')) >= 1 && await f.locator('[data-vd-enregistrer]').isDisabled(), await txt(f));
  ok('2. n° EVV du destinataire à indiquer ; AOC Champagne : à vérifier seulement', /destinataire à indiquer/.test(await txt(g)) && /Comité Champagne/.test(await txt(f.locator('[data-vd-points="verifier"]'))), await txt(f)); await page.screenshot({ path: SC + '/shots/t276-points.png' });
  await f.getByRole('button', { name: 'Fermer' }).last().click(); await w();
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = d.declarationsRecolte.find((x) => x.campagne === 2026); Object.values(r.destinations || {}).flat().forEach((x) => { x.ident = 'FR5100000088'; }); d.sites.find((s) => s.id === 'site345').codeDouane = '5100000099001'; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }); await page.reload(); await w(1500);
  await onglet(page, /Récolte/); await page.locator('[data-vd-ouvrir="recolte"]').click(); await w(); f = haut(page); ok('2. corrigé : le fichier peut être enregistré', (await f.locator('[data-vd-pret]').count()) === 1 && !(await f.locator('[data-vd-enregistrer]').isDisabled()), await txt(f));
  const D = await recevoir(page, f.locator('[data-vd-enregistrer]')); const x = (D.declarationsRecolteProductionRecoltants || [])[0] || {}; const P = ((x.declarationProduitsRecoltes || {}).produitsRecoltes) || [];
  ok('2. fichier : campagne, produits hors Champagne, rebêches (REB) du Crémant', x.campagne === '2026-2027' && P.length >= 3 && P.some((p) => (p.produitsAssocies || []).some((a) => a.typeAssociation === 'REB')), x);
  await page.keyboard.press('Escape'); await w();
  // 3. impression à recopier
  await page.locator('[data-dr-imprimer]').first().click(); await w(900); const rap = page.locator('[data-dr-rapport]'); ok('3. impression : codes produits, ligne des rebêches', (await rap.locator('[data-dr-rapport-associe="rebeche"]').count()) === 1 && /\d[BRS]\d{3}/.test(await txt(rap)), (await txt(rap)).slice(0, 900)); await page.screenshot({ path: SC + '/shots/t276-impression.png' });
  await page.keyboard.press('Escape'); await w(500); if (await page.locator('.overlay').count()) { await page.keyboard.press('Escape'); await w(500); }
  // 4. production
  await onglet(page, /Production/); await page.locator('select[data-dp-type]').selectOption('negociant'); await w(); await page.locator('[data-dp-creer]').click(); await w(700); await page.locator('[data-vd-ouvrir="production"]').click(); await w(); f = haut(page);
  ok('4. production : même contrôle avant le fichier (n° EVV, superficies, AOC Champagne)', (await f.locator('[data-vd-fichier="production"]').count()) === 1 && await f.locator('[data-vd-enregistrer]').isDisabled() && /Comité Champagne|AOC Champagne/.test(await txt(f)), await txt(f)); await page.screenshot({ path: SC + '/shots/t276-production.png' });
  await page.keyboard.press('Escape'); await w();
  // 5. DAES
  await onglet(page, /Titres de mouvement/); await page.locator('[data-titres-reglages]').first().click(); await w(); f = haut(page); await f.locator('[data-titre-certifie]').fill('FR0123456789A'); await f.locator('button.btn-primary').last().click(); await w(700);
  ok('5. n° d’expéditeur certifié gardé dans les réglages', (await lire(page)).settings.titres.certifie === 'FR0123456789A', (await lire(page)).settings.titres);
  await page.locator('[data-titre-nouveau="daes"]').click(); await w(500); f = haut(page); ok('5. nouveau DAES : destinataire certifié, jamais d’entrepôt', /certifié/.test(await txt(f.locator('[data-titre-destinataire]'))) && (await f.locator('[data-titre-entrepot]').count()) === 0, await txt(f.locator('[data-titre-destinataire]')));
  await f.locator('[data-titre-heure]').fill('10:00'); await f.locator('[data-titre-dest-ident]').fill('BE1E234567890'); await f.locator('button.btn-primary').last().click(); await w(700); f = haut(page); const t = (await lire(page)).titresMouvement.slice(-1)[0];
  ok('5. enregistré : n° DAES à la suite, droits acquittés, points à corriger avant le fichier', /^DAES26-\d{4}$/.test(t.numero) && t.type === 'dae' && t.droits === 'acquittes' && /DAES/.test(await txt(f)) && (await f.locator('[data-titre-point]').count()) > 0, [t, await txt(f)]); await page.screenshot({ path: SC + '/shots/t276-daes.png' });
  erreurs.push(...errors); await browser.close();
}
for (const lg of ['fr', 'en']) {
  const { browser, page, errors } = await open({ viewport: { width: 360, height: 760 }, jeu: 'complet', date: '2026-11-20T09:00:00', init: lg === 'fr' ? undefined : { content: `localStorage.setItem('oenotrack-langue','${lg}');` } }); page.setDefaultTimeout(9000); const L = []; const vus = {};
  for (const [n, re] of [['recolte', /Récolte|Harvest/i], ['titres', /Titres de mouvement|Movement/i]]) { await onglet(page, re); L.push([n, await page.evaluate(() => document.documentElement.scrollWidth)]); vus[n] = await txt(page.locator('main')); if (n === 'recolte') { await page.locator('[data-vd-ouvrir="recolte"]').click(); await page.waitForTimeout(500); const f = haut(page); L.push(['fiche', await f.evaluate((e) => Math.max(e.scrollWidth, ...[...e.querySelectorAll('*')].map((x) => x.getBoundingClientRect().right)))]); vus.fiche = await txt(f); await page.screenshot({ path: `${SC}/shots/t276-tel-${lg}.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400); } }
  ok(`6. ${lg} à 360 px : rien ne dépasse`, L.every((x) => x[1] <= 361), L);
  if (lg === 'en') ok('6. anglais : fiche du fichier et DAES traduits', /nothing is sent/i.test(vus.fiche) && /must be corrected|to be given|to correct/i.test(vus.fiche) && !/à indiquer|À corriger|À vérifier/.test(vus.fiche) && /DAES/.test(vus.titres), vus.fiche);
  erreurs.push(...errors); await browser.close();
}
ok('aucune erreur de page', !erreurs.length, erreurs); console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exitCode = ko ? 1 : 0;
