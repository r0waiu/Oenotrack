// 0.189.0-alpha.1 : registres à présenter — comptes par produit et par site avec leur solde, comparaison avec le bilan matière et la DRM,
// clic sur une ligne → opération et documents, « à compléter » → la bonne saisie (adresse du fournisseur, n° du bon), référence de la
// déclaration dans l'enrichissement, échantillon conservé dans une mise, impression avec filigrane, fichiers « -EXPERIMENTAL »,
// détention, coupages, téléphone (rien ne dépasse à 360 px), anglais. Jeu d'exemple fictif.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const init = { content: `window.__saved = [];
  window.claude = { use: async (n) => (n === 'downloads' ? { save: async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data]); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); window.__saved.push({ filename, b64: btoa(s) }); return { status: 'saved' }; } } : null) };` };
const enregistre = async (page) => { for (let i = 0; i < 120; i += 1) { const x = await page.evaluate(() => window.__saved.shift() || null); if (x) return { nom: x.filename, octets: Buffer.from(x.b64, 'base64') }; await page.waitForTimeout(250); } return null; };
const base = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
{
  const { browser, page, errors } = await open({ jeu: 'complet', init, date: '2026-12-20T10:00:00', viewport: { width: 1440, height: 950 } }); const w = (n) => page.waitForTimeout(n); const top = () => page.locator('.overlay').last();
  const registre = async (re) => { await page.locator('main button', { hasText: re }).first().click(); await w(700); }; const fermer = async () => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { await page.keyboard.press('Escape'); await w(300); } };
  await page.click('#tab-registres'); await w(700);
  // 1. comptes
  await registre(/^Entrées et sorties par produit/); let t = await txt(page.locator('main'));
  ok('1. comptes : un par produit et par site, bandeau et pastille « expérimental »', (await page.locator('[data-compte]').count()) > 20 && /à vérifier avant tout usage officiel/.test(t) && (await page.locator('[data-doc-exp-chip]').count()) >= 1, t.slice(0, 300));
  ok('1. … égaux au bilan matière et au stock de la DRM', (await page.locator('[data-reg-coherence="ok"]').count()) === 1 && /DRM de 11\/2026/.test(await txt(page.locator('[data-reg-coherence]'))), await txt(page.locator('[data-reg-coherence]')));
  ok('1. … rien n’est présenté comme conforme, légal ou exigé', !/conforme|légal|exigé/i.test(await txt(page.locator('[data-registre-exige]'))));
  await page.click('[data-compte-nature="mout"]'); await w(300); const nM = await page.locator('[data-compte]').count(); ok('1. … filtre par nature', nM > 0 && nM < 10 && (await page.locator('[data-compte^="vin|"]').count()) === 0, nM);
  const c0 = page.locator('[data-compte="mout|blanc|' + (await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.lists.appellations.find((a) => /Champagne/.test(a.label)).id; })) + '"]').last();
  await c0.locator('summary').click(); await w(500); t = await txt(c0); ok('1. … un compte ouvert : ouverture, solde après chaque ligne, clôture', /Stock d’ouverture au 01\/08\/2026/.test(t) && /Stock de clôture/.test(t) && /Solde/i.test(t) && (await c0.locator('tr.clk').count()) > 5, t.slice(0, 500));
  await page.screenshot({ path: `${SC}/shots/t270-compte.png` });
  // 2. une ligne → l'opération
  await c0.locator('tr.clk').first().click(); await w(700); t = await txt(top()); ok('2. un clic sur une ligne : l’opération, ses lots et ses documents', (await page.locator('[data-reg-ligne="op"]').count()) === 1 && /Documents/i.test(t) && (await page.locator('[data-reg-ouvrir-op]').count()) === 1, t.slice(0, 400));
  await page.click('[data-reg-ouvrir-op]'); await w(900); ok('2. … « Ouvrir l’opération » mène à la saisie', (await page.locator('.overlay').count()) >= 1 && (await page.locator('[data-reg-ligne]').count()) === 0); await fermer();
  // 3. détention : à compléter
  await registre(/^Détention de produits/); ok('3. produits détenus : un compte par produit, lignes à compléter comptées', (await page.locator('[data-detention]').count()) >= 1 && Number(await page.locator('[data-reg-manques]').getAttribute('data-reg-manques')) >= 1);
  const n0 = Number(await page.locator('[data-reg-manques]').getAttribute('data-reg-manques'));
  await page.click('[data-reg-manque="adresse du fournisseur"]'); await w(300); await page.locator('[data-reg-manque-ligne]').first().click(); await w(700);
  ok('3. … la ligne dit ce qui manque et où le saisir', (await page.locator('[data-reg-completer="fournisseur"]').count()) === 1 && (await page.locator('[data-reg-ligne="arrivage"]').count()) === 1);
  await page.click('[data-reg-completer="fournisseur"]'); await w(500); await top().getByLabel(/^Adresse/).last().fill('1 rue Fictive, 51000 Ville'); await page.screenshot({ path: `${SC}/shots/t270-fournisseur.png` }); await top().locator('button.btn-primary').last().click(); await w(800); await fermer();
  let d = await base(page); const f = d.fournisseurs.find((x) => /rue Fictive/.test(x.adresse || '')); ok('3. … adresse du fournisseur enregistrée', !!f, d.fournisseurs.map((x) => x.adresse));
  await page.click('[data-reg-manque="document"]'); await w(300); await page.locator('[data-reg-manque-ligne]').first().click(); await w(600); await page.click('[data-reg-completer="arrivage"]'); await w(700); await top().getByLabel(/bon de livraison/i).last().fill('BL-270'); await top().locator('button.btn-primary').last().click(); await w(900); await fermer();
  d = await base(page); ok('3. … n° du bon de livraison enregistré', d.arrivages.some((x) => x.bon === 'BL-270'), await txt(page.locator('.toast')));
  await page.locator('[data-detention] summary').first().click(); await w(400); t = await txt(page.locator('[data-registre-exige]')); const n1 = (await page.locator('[data-reg-manques]').count()) ? Number(await page.locator('[data-reg-manques]').getAttribute('data-reg-manques')) : 0; ok('3. … repris aussitôt dans le registre, moins de lignes à compléter', n1 < n0 || /BL-270|rue Fictive/.test(t), { n0, n1 });
  // 4. enrichissement : référence de la déclaration
  await registre(/^Registre d’enrichissement/); await page.locator('main tr.clk').first().click(); await w(700); ok('4. enrichissement : heure et référence de la déclaration manquantes', /référence de la déclaration/.test(await txt(page.locator('[data-reg-a-completer]'))));
  await page.click('[data-reg-ouvrir-op]'); await w(1000); const ch = page.getByLabel('Référence de la déclaration'); ok('4. … champ facultatif dans l’opération', (await ch.count()) >= 1); await ch.last().fill('REF-270'); await top().locator('button.btn-primary').last().click(); await w(1200); await fermer();
  d = await base(page); ok('4. … référence enregistrée avec l’opération', d.ops.some((o) => o.refDeclaration === 'REF-270'), await txt(page.locator('.toast')));
  // 5. mise : échantillon conservé
  await registre(/^Conditionnement/); await page.locator('main tr.clk').first().click(); await w(700); await page.click('[data-reg-ouvrir-op]'); await w(1200); const ec = page.getByLabel('Échantillon conservé'); ok('5. mise en flacons : « Échantillon conservé (facultatif) »', (await ec.count()) >= 1, await txt(top())); if (await ec.count()) { await ec.last().fill('2 flacons, cave K'); await top().locator('button.btn-primary').last().click(); await w(1200); } await fermer();
  d = await base(page); ok('5. … enregistré avec la mise', d.ops.some((o) => o.echantillonConserve === '2 flacons, cave K'), await txt(page.locator('.toast')));
  // 6. impression et exports
  await registre(/^Entrées et sorties par produit/); await page.click('[data-registre-imprimer]'); await w(1500); t = await txt(page.locator('[data-reg-impression]'));
  ok('6. impression : filigrane, mention, un tableau par compte', (await page.locator('[data-doc-exp-filigrane]').count()) >= 1 && /à vérifier avant tout usage officiel/.test(t) && /Stock d’ouverture/.test(t) && (await page.locator('[data-reg-impression] table').count()) > 10, t.slice(0, 500));
  await page.screenshot({ path: `${SC}/shots/t270-impression.png` }); await fermer();
  await page.locator('main button', { hasText: 'Exporter (CSV)' }).click(); let x = await enregistre(page); const csv = x ? x.octets.toString('utf8') : ''; ok('6. fichier nommé « -EXPERIMENTAL », une colonne par information', x && /-EXPERIMENTAL\.csv$/.test(x.nom) && /Compte;Site;Date;Heure/.test(csv) && /Stock de clôture/.test(csv), x && x.nom);
  await registre(/^Coupages/); t = await txt(page.locator('main')); ok('7. coupages : parts comparées à 85 %, sans conclure', /85 % ou plus/.test(t) && !/conforme/i.test(t)); await registre(/^Manipulations/); ok('7. manipulations : avant et après', /Volume avant/i.test(await txt(page.locator('main'))) && /Moût devenu vin/.test(await txt(page.locator('main'))));
  await registre(/^Registre des entrées \/ sorties/); await page.locator('main tr.clk').first().click(); await w(600); ok('7. « Entrées / sorties » : la ligne ouvre aussi son opération', (await page.locator('[data-reg-ligne]').count()) === 1); await fermer();
  ok('ordinateur : aucune erreur', !errors.length, errors.slice(0, 4)); await browser.close();
}
{ // 8. téléphone, anglais
  const { browser, page, errors } = await open({ jeu: 'complet', date: '2026-12-20T10:00:00', viewport: { width: 360, height: 780 }, langue: 'en', init: { content: "localStorage.setItem('oenotrack-langue', 'en');" } }); const w = (n) => page.waitForTimeout(n);
  await page.click('#tab-registres'); await w(900); const large = () => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  const B = await page.locator('main button', { hasText: /^Entries and removals by product|^Intake and removals by product|by product/i }).first(); await B.click(); await w(900); let t = await txt(page.locator('[data-registre-exige]'));
  ok('8. téléphone, anglais : comptes traduits, rien ne dépasse', (await large()) <= 1 && (await page.locator('[data-compte]').count()) > 20 && !/Stock d’|Ouverture|Clôture|Vins en cuve|à compléter/.test(t), [await large(), t.slice(0, 700)]);
  await page.locator('[data-compte] summary').nth(8).click(); await w(500); ok('8. … un compte ouvert en cartes, rien ne dépasse', (await large()) <= 1, await large()); await page.screenshot({ path: `${SC}/shots/t270-tel.png` });
  const l = page.locator('[data-compte] tr.clk').first(); await l.click(); await w(700); ok('8. … la ligne s’ouvre', (await page.locator('[data-reg-ligne]').count()) === 1 && (await large()) <= 1); await page.keyboard.press('Escape'); await w(300);
  for (const re of [/^Holding|^Stockholding|held|holding/i, /^Blend/i]) { const b = page.locator('main button', { hasText: re }).first(); if (await b.count()) { await b.click(); await w(600); ok(`8. … ${re} : rien ne dépasse`, (await large()) <= 1, await large()); } else ok(`8. … ${re} trouvé`, false); }
  ok('téléphone : aucune erreur', !errors.length, errors.slice(0, 4)); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 't270 : tout passe'); process.exit(ko ? 1 : 0);
