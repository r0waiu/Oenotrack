// 0.90.0-alpha.1 (audit complet, lot 5 — extracteurs et IA) : dépôt d'une fiche technique lue par le script et par l'assistant IA (service
// simulé, saturé au premier appel → nouvelle tentative) — dose maximale lue de deux façons : écart signalé, jamais cochée d'office, produit
// créé sans cette dose ; fiche technique de deux produits signalée ; FDS relue d'un produit d'hygiène existant : une valeur qui remplacerait
// celle de la fiche n'est pas cochée ; « Comment faire ? » : la deuxième question part avec le premier échange ; anglais.
// Textes de documents entièrement fictifs.
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
const DIR = path.dirname(new URL(import.meta.url).pathname); const TMP = path.join(SC, 't162'); fs.mkdirSync(TMP, { recursive: true });
const ecrire = (nom, t) => { const f = path.join(TMP, nom); fs.writeFileSync(f, t); return f; };
const FT1 = ['FICHE TECHNIQUE', 'CLARIFICTIF 162', 'Société Fictive Œnologie SAS', 'Révision : 12/01/2026', 'Forme : poudre', 'Dose d’emploi : 5 à 15 g/hL', 'Dose maximale légale : 20 g/hL dans le vin.', 'Conditionnement : sac de 1 kg', 'Conservation : 3 ans dans son emballage d’origine.'].join('\n');
const FT2 = ['FICHE TECHNIQUE', 'GAMME FICTIVE 162', 'Société Fictive Œnologie SAS', 'Révision : 12/01/2026', 'PRODUIT FICTIF A', 'Dose d’emploi : 10 g/hL', 'Conditionnement : sac de 1 kg', 'PRODUIT FICTIF B', 'Dose d’emploi : 30 g/hL', 'Conditionnement : sac de 5 kg'].join('\n');
const f1 = ecrire('FT clarifictif 162.txt', FT1); const f2 = ecrire('FT gamme fictive 162.txt', FT2);
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');

// service simulé : saturé (429) au tout premier appel, puis réponse choisie d'après les consignes
const IA = { appels: [], sature: 1 };
const cors = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,OPTIONS', 'access-control-expose-headers': 'retry-after' };
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  const rq = route.request(); if (rq.method() === 'OPTIONS') { await route.fulfill({ status: 204, headers: cors }); return true; }
  const b = JSON.parse(rq.postData() || '{}'); IA.appels.push(b);
  if (IA.sature > 0) { IA.sature -= 1; await route.fulfill({ status: 429, contentType: 'application/json', headers: { ...cors, 'retry-after': '0' }, body: JSON.stringify({ type: 'error', error: { type: 'rate_limit_error', message: 'saturé' } }) }); return true; }
  const texte = JSON.stringify(b.messages || []); let rep = { rien: true };
  if (/remplir la fiche de ses produits/.test(b.system || '')) rep = /CLARIFICTIF/.test(texte) ? { domaine: 'oenologique', nom: 'Clarifictif 162', forme: 'poudre', doseMax: { valeur: 200, unite: 'g/hL', texte: 'Dose maximale légale : 200 g/hL' }, conservation: '3 ans' } : { domaine: 'oenologique', nom: 'Produit fictif A' };
  else if (/assistant d’Œnotrack/.test(b.system || '')) rep = { reponse: /rouges/.test(texte) ? 'Pour les rouges : Pressoir › Encuvage & écoulage.' : 'Ouvrez Vinification › Opérations, puis « ＋ Nouvelle opération ».', liens: [] };
  await route.fulfill({ status: 200, contentType: 'application/json', headers: cors, body: JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: JSON.stringify(rep) }] }) });
  return true;
};
const reglage = (lg) => ({ content: `try { localStorage.setItem('oenotrack-ia', JSON.stringify({ fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { completer: true, fdsHygiene: false, aide: true }, consentements: {} })); ${lg ? `localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}` });

{
  const { browser, page, errors } = await open({ routes, init: reglage(''), viewport: { width: 1360, height: 950 }, date: '2026-12-09T10:00:00' });
  await page.evaluate(() => { IA_RETRY.base = 20; });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const top = () => page.locator('.overlay').last();
  const onglet = async (tab, nom) => { await page.click(tab); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: nom }).first().click(); await page.waitForTimeout(400); };
  // 1. dépôt de deux fiches techniques : l'une lue de deux façons, l'autre décrivant deux produits
  await onglet('#tab-intrants', /Fiches FT & FDS/);
  await page.locator('input[aria-label="Fiches techniques et FDS à déposer"]').setInputFiles([f1, f2]);
  for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 2; i += 1) await page.waitForTimeout(250);
  const carte = (f) => top().locator(`[data-fiche-depot="${f}"]`);
  for (const f of ['FT clarifictif 162.txt', 'FT gamme fictive 162.txt']) { const inp = carte(f).locator('input[aria-label^="Produit — "]'); await inp.click(); await inp.fill('Nouveau produit'); await page.waitForTimeout(200); await top().locator('[role=option]', { hasText: /Nouveau produit/ }).first().click(); await page.waitForTimeout(300); }
  for (let i = 0; i < 80 && !(await carte('FT clarifictif 162.txt').locator('[data-fiche-conflit="doseMax"]').count()); i += 1) await page.waitForTimeout(250);
  const nApp = IA.appels.filter((b) => /remplir la fiche de ses produits/.test(b.system || '')).length;
  ok('service saturé au premier appel (429) : nouvelle tentative faite d’office, les deux fiches sont lues par l’IA', nApp === 3 && IA.sature === 0, nApp);
  const c1 = carte('FT clarifictif 162.txt'); const conflit = c1.locator('[data-fiche-conflit="doseMax"]');
  ok('dose maximale lue 20 g/hL par le script et 200 g/hL par l’IA : écart signalé avec les deux lectures', (await conflit.count()) === 1 && (await conflit.getAttribute('data-fiche-conflit-lecture')) === '' && /lecture automatique « 20 g\/hL », assistant IA « 200 g\/hL »/.test(await txt(conflit)) && /à vérifier dans le document/.test(await txt(conflit)), (await conflit.count()) ? await txt(conflit) : await txt(c1));
  ok('… la dose maximale n’est pas cochée d’office ; les informations qui complètent la fiche le restent', (await c1.locator('[data-fiche-infos] input[data-info="doseMax"]').isChecked()) === false && (await c1.locator('[data-fiche-infos] input[data-info="forme"]').isChecked()) === true && (await c1.locator('[data-fiche-infos] input[data-info="conditionnement"]').isChecked()) === true);
  const c2 = carte('FT gamme fictive 162.txt');
  ok('fiche technique de deux produits : signalée (« plusieurs produits ? », explication) ; l’autre fiche ne l’est pas', (await c2.locator('[data-fiche-plusieurs]').count()) === 1 && /seul le premier est lu/.test(await txt(c2)) && (await c1.locator('[data-fiche-plusieurs]').count()) === 0, await txt(c2));
  await page.screenshot({ path: `${SC}/shots/t162-depot.png` });
  // seule la première fiche est jointe
  await c2.locator('select[aria-label^="Action"]').selectOption('ignorer'); await page.waitForTimeout(300);
  await top().locator('button', { hasText: /^Joindre 1 document$/ }).click(); await page.waitForTimeout(900);
  let d = await db(); const pr = d.produits.find((p) => /Clarifictif 162/i.test(p.nom));
  ok('produit créé avec sa forme et son conditionnement, sans dose maximale reprise (ni 20 ni 200 g/hL sur ses règles)', !!pr && pr.forme === 'poudre' && /sac de 1 kg/.test(pr.conditionnement || '') && !d.regles.some((r) => r.produitId === pr.id && (r.doseMax === 20 || r.doseMax === 200)), pr && d.regles.filter((r) => r.produitId === pr.id).map((r) => r.doseMax));
  if (await top().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 2. FDS relue d'un produit d'hygiène existant
  await onglet('#tab-hygiene', /Produits d’hygiène/);
  const FX = path.join(DIR, 'fixtures', 'hygiene');
  await page.locator('input[aria-label="Fiche technique et fiche de données de sécurité"]').setInputFiles(path.join(FX, 'fds-demo-chlore.txt'));
  await top().locator('h2', { hasText: 'Nouveau produit d’hygiène' }).waitFor({ timeout: 60000 }); await page.waitForTimeout(400);
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700);
  d = await db(); const h = d.produitsHygiene.find((p) => /chlor/i.test(p.nom) && p.fdsDate);
  if (await top().locator('.sheet-f button', { hasText: 'Modifier' }).count()) { await top().locator('.sheet-f button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(300); }
  await top().locator('input[aria-label="Fiche technique et fiche de données de sécurité à lire"]').setInputFiles(path.join(FX, 'fds-demo-peracide.txt'));
  await top().locator('[data-fds-revue]').waitFor({ timeout: 30000 });
  const lignes = await top().locator('[data-fds-revue] li').evaluateAll((L) => L.map((li) => ({ t: li.innerText.replace(/\s+/g, ' '), c: li.querySelector('input').checked })));
  const rempl = lignes.filter((x) => /remplace la valeur actuelle/.test(x.t)); const dates = rempl.filter((x) => /Date de révision de la FDS|Version de la FDS/.test(x.t)); const autres = rempl.filter((x) => !/Date de révision de la FDS|Version de la FDS|Date de la fiche technique/.test(x.t));
  ok('FDS relue : les valeurs qui remplaceraient celles de la fiche ne sont pas cochées d’office ; la date et la version du document relu le sont', !!h && autres.length >= 3 && autres.every((x) => !x.c) && dates.length >= 1 && dates.every((x) => x.c), lignes.map((x) => `${x.c ? '☑' : '☐'} ${x.t.slice(0, 60)}`));
  await page.screenshot({ path: `${SC}/shots/t162-fds-relue.png` });
  const nomAvant = await top().locator('label:has-text("Nom du produit") input').first().inputValue();
  await top().locator('[data-fds-revue] button', { hasText: 'Reprendre la sélection' }).click(); await page.waitForTimeout(400);
  ok('… « Reprendre la sélection » : le nom vérifié de la fiche est gardé', (await top().locator('label:has-text("Nom du produit") input').first().inputValue()) === nomAvant && !!nomAvant);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  if (await top().count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 3. « Comment faire ? » : la deuxième question part avec le premier échange
  await page.locator('[data-aide-bouton]').first().click(); await page.waitForTimeout(500);
  const aide = page.locator('[data-assistant-aide]'); const q = aide.locator('input[aria-label="Votre question"]');
  await q.fill('comment enregistrer un sulfitage ?'); await aide.locator('[data-aide-envoyer]').click();
  for (let i = 0; i < 40 && (await aide.locator('[data-aide-echange]').count()) < 1; i += 1) await page.waitForTimeout(250);
  await q.fill('et pour les rouges ?'); await aide.locator('[data-aide-envoyer]').click();
  for (let i = 0; i < 40 && (await aide.locator('[data-aide-echange]').count()) < 2; i += 1) await page.waitForTimeout(250);
  const A = IA.appels.filter((b) => /assistant d’Œnotrack/.test(b.system || '')); const m2 = A[1] ? JSON.stringify(A[1].messages) : '';
  ok('« Comment faire ? » : la deuxième question part avec la première question et sa réponse', A.length === 2 && /comment enregistrer un sulfitage/.test(m2) && /Nouvelle opération/.test(m2) && /<reponse>/.test(m2) && /et pour les rouges/.test(m2) && !/<reponse>/.test(JSON.stringify(A[0].messages)), m2.slice(0, 500));
  ok('… réponse affichée, documentation envoyée en entier (aucun avis de coupure)', /Pour les rouges/.test(await txt(aide)) && (await aide.locator('[data-aide-doc-coupee]').count()) === 0);
  { const E = errors.filter((e) => !/status of 429/.test(e)); ok('aucune erreur dans la page (hors le refus 429 simulé du service)', !E.length, E); }
  await browser.close();
}
// ---- anglais
{
  IA.sature = 0; IA.appels.length = 0;
  const { browser, page, errors } = await open({ routes, init: reglage('en'), locale: 'en-US', viewport: { width: 1360, height: 950 }, date: '2026-12-09T10:00:00' });
  const top = () => page.locator('.overlay').last();
  await page.click('#tab-intrants'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /TDS|SDS/ }).first().click(); await page.waitForTimeout(400);
  await page.locator('input[type=file]').first().setInputFiles([f1, f2]);
  for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select').count()) < 2; i += 1) await page.waitForTimeout(250);
  const carte = (f) => top().locator(`[data-fiche-depot="${f}"]`);
  { const inp = carte('FT clarifictif 162.txt').locator('input[role=combobox]').first(); await inp.click(); await inp.fill('New product'); await page.waitForTimeout(200); await top().locator('[role=option]', { hasText: /New product/ }).first().click(); await page.waitForTimeout(300); }
  for (let i = 0; i < 80 && !(await carte('FT clarifictif 162.txt').locator('[data-fiche-conflit="doseMax"]').count()); i += 1) await page.waitForTimeout(250);
  const conflit = carte('FT clarifictif 162.txt').locator('[data-fiche-conflit="doseMax"]');
  ok('anglais : écart traduit (« automatic reading “20 g/hL”, AI assistant “200 g/hL” »)', (await conflit.count()) === 1 && /Two different readings of/.test(await txt(conflit)) && /automatic reading “20 g\/hL”, AI assistant “200 g\/hL”/.test(await txt(conflit)), (await conflit.count()) ? await txt(conflit) : '');
  ok('anglais : « several products? » et son explication', /several products\?/.test(await txt(carte('FT gamme fictive 162.txt'))) && /only the first is read/.test(await txt(carte('FT gamme fictive 162.txt'))), await txt(carte('FT gamme fictive 162.txt')));
  ok('aucune erreur dans la page (anglais)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt162 : tout passe'); process.exit(ko ? 1 : 0);
