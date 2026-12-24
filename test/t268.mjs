// 0.187.0-alpha.1 : registres justes et imprimables — flacons expédiés dans « Entrées et sorties » et « Sorties de cave » (destinataire,
// document), aperçu à dates françaises et virgule, impression et PDF (page de garde, totaux, pages numérotées, titres de colonnes repris,
// signatures), classeur et CSV avec mentions, bilan matière imprimé, dossier d'audit, recherche de l'en-tête (mise en carton, DAE, marc →
// chaîne de traçabilité, saisie à un clic), fiche de rappel avec les destinataires livrés, anglais, téléphone. Jeu d'exemple fictif.
import { open } from './ui.mjs'; import fs from 'fs'; import { execFileSync } from 'child_process'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const routes = async (route, u) => { if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; } return false; };
const init = { content: `window.__saved = [];
  window.claude = { use: async (n) => (n === 'downloads' ? { save: async ({ filename, data }) => { const b = data instanceof Blob ? data : new Blob([data]); const u = new Uint8Array(await b.arrayBuffer()); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); window.__saved.push({ filename, b64: btoa(s) }); return { status: 'saved' }; } } : null) };` };
const enregistre = async (page) => { for (let i = 0; i < 120; i += 1) { const x = await page.evaluate(() => window.__saved.shift() || null); if (x) return { nom: x.filename, octets: Buffer.from(x.b64, 'base64') }; await page.waitForTimeout(250); } return null; };
const pdfTexte = (f, nom) => { const p = `${SC}/t268-${nom}.pdf`; fs.writeFileSync(p, f.octets); try { return execFileSync('pdftotext', ['-layout', p, '-'], { encoding: 'utf8' }); } catch (e) { return ''; } };
const registre = async (page, re) => { await page.locator('main button', { hasText: re }).first().click(); await page.waitForTimeout(600); };
{
  const { browser, page, errors } = await open({ jeu: 'complet', init, routes, viewport: { width: 1440, height: 950 } }); const top = () => page.locator('.overlay').last();
  // 1. entrées et sorties
  await page.click('#tab-registres'); await page.waitForTimeout(700);
  ok('1. Registres : la phrase « ne remplace pas une comptabilité matières informatisée »', /ne remplace pas une comptabilité matières informatisée/.test(await txt(page.locator('[data-registres-mention]'))));
  await registre(page, /^Registre des entrées \/ sorties/); let t = await txt(page.locator('main'));
  ok('1. … flacons expédiés avec destinataire et bon, document d’un vin en vrac', /Expédition de flacons/.test(t) && /Cavistes Réunis \(client fictif\)/.test(t) && /BL-2610-031/.test(t) && /DAE 26FR0510001184/.test(t), t.slice(0, 400));
  ok('1. … dates françaises, virgule décimale, aucune date ISO', /22\/10\/2026/.test(t) && !/\b20\d\d-\d\d-\d\d\b/.test(t) && /−?-?\d+,\d/.test(t));
  await page.screenshot({ path: `${SC}/shots/t268-registre.png` });
  await registre(page, /^Sorties de cave/); t = await txt(page.locator('main'));
  ok('1. Sorties de cave : flacons expédiés et cassés, vin en vrac', /Expédition de flacons/.test(t) && /Casse de flacons/.test(t) && /Expédition de vin en vrac/.test(t), t.slice(0, 400));
  await registre(page, /^Journal d’hygiène/); t = await txt(page.locator('main')); ok('1. Journal d’hygiène : type de cible en clair', /Contenant/.test(t) && !/\bequipement\b/.test(t));
  // 2. impression et PDF
  ok('1. … registre de travail : ni pastille ni bandeau « expérimental »', (await page.locator('main [data-doc-experimental]').count()) === 0);
  await registre(page, /^Registre des entrées \/ sorties/); t = await txt(page.locator('main'));
  ok('1. registre douanier : pastille et bandeau « à vérifier avant tout usage officiel »', (await page.locator('main [data-doc-exp-chip="registresDouaniers"]').count()) === 1 && (await page.locator('main [data-doc-experimental="registresDouaniers"]').count()) === 1 && /à vérifier avant tout usage officiel/i.test(t));
  await page.click('[data-registre-imprimer]'); await page.waitForTimeout(900);
  t = await txt(page.locator('[data-reg-impression]'));
  ok('2. page de garde : société, identifiants, registre, période, sites, date d’édition, mention', /Maison Morel/.test(t) && /EVV FR5100000099/.test(t) && /Période/i.test(t) && /du 01\/08\/2026 au 31\/07\/2027/.test(t) && /Édité le/i.test(t) && /ne remplace pas/.test(t), t.slice(0, 700));
  ok('2. filigrane et mention « expérimental » sur le papier', (await page.locator('[data-reg-impression] [data-doc-exp-filigrane]').count()) === 1 && /Document expérimental : à vérifier avant tout usage officiel/.test(t));
  ok('2. totaux des entrées, des sorties et solde', (await page.locator('[data-reg-total]').count()) === 3 && /Total des entrées/.test(t) && /Solde/.test(t));
  await page.locator('[data-reg-opt="signatures"] input').check(); await page.waitForTimeout(300); ok('2. place pour les signatures', (await page.locator('[data-reg-signatures]').count()) === 1);
  await page.screenshot({ path: `${SC}/shots/t268-impression.png` });
  await top().locator('[data-sortie-pdf]').click(); let f = await enregistre(page); let p = f ? pdfTexte(f, 'registre') : ''; const nP = (p.match(/page \d+ sur \d+/g) || []);
  ok('2. PDF : plusieurs pages numérotées, titres de colonnes repris', nP.length >= 2 && nP[0] === `page 1 sur ${nP.length}` && (p.match(/Provenance ou/g) || []).length >= nP.length - 1, { nP, noms: f && f.nom });
  ok('2. PDF : filigrane sur chaque page, nom du fichier « -EXPERIMENTAL »', (p.match(/EXPÉRIMENTAL/g) || []).length >= nP.length && /EXPERIMENTAL/.test(f && f.nom || ''), { n: (p.match(/EXPÉRIMENTAL/g) || []).length, nom: f && f.nom });
  // impression directe : page numérotée
  await page.evaluate(() => { window.__css = ''; window.print = () => { window.__css = Array.from(document.querySelectorAll('style')).map((s) => s.textContent).filter((s) => s.includes('implibre')).join(''); window.dispatchEvent(new Event('beforeprint')); window.dispatchEvent(new Event('afterprint')); }; });
  await top().locator('[data-sortie-imprimer]').click(); await page.waitForTimeout(700); const css = await page.evaluate(() => window.__css);
  ok('2. impression directe : pages numérotées aussi', /counter\(page\)/.test(css) && /landscape/.test(css), css.slice(0, 200));
  await page.waitForTimeout(700); await top().locator('button', { hasText: /^Fermer/ }).first().click(); await page.waitForTimeout(400);
  // 3. exports
  await page.locator('main button', { hasText: 'Exporter (Excel)' }).click(); f = await enregistre(page); let w = f ? XLSX.utils.sheet_to_json(XLSX.read(f.octets).Sheets[XLSX.read(f.octets).SheetNames[0]], { header: 1 }) : [];
  ok('3. classeur : mentions en tête, titres, totaux ; dates neutres', w[0] && w[0][0] === 'Société' && w.some((r) => r[0] === 'Date' && r.includes('Provenance ou destinataire')) && w.some((r) => r[0] === 'Solde') && w.some((r) => r[0] === '2026-10-22') && w.some((r) => /^Document expérimental/.test(r[1] || '')) && /EXPERIMENTAL/.test(f.nom), [w.slice(0, 8), f && f.nom]);
  await page.locator('main button', { hasText: 'Exporter (CSV)' }).click(); f = await enregistre(page); let c = f ? f.octets.toString('utf8') : '';
  ok('3. CSV : première ligne = titres, rien d’autre par défaut', /^﻿?Date;Campagne;Nature/.test(c) && !/Société/.test(c));
  await page.locator('[data-registre-fin-csv] input').check(); await page.locator('main button', { hasText: 'Exporter (CSV)' }).click(); f = await enregistre(page); c = f ? f.octets.toString('utf8') : '';
  ok('3. … avec l’option : totaux et mentions à la fin, titres toujours en première ligne', /^﻿?Date;Campagne;Nature/.test(c) && /\r\nSolde;/.test(c) && /\r\nSociété;/.test(c));
  // 4. bilan matière
  await page.locator('main [role=tab]', { hasText: /^Bilan matière/ }).first().click(); await page.waitForTimeout(600);
  ok('4. bilan : flacons sur lattes équilibrés (mises et flacons finis à part)', !/écart -?\d/.test(await txt(page.locator('main'))), (await txt(page.locator('main'))).slice(-500));
  await page.click('[data-bilan-imprimer]'); await page.waitForTimeout(700); t = await txt(page.locator('[data-reg-impression]'));
  ok('4. bilan imprimé : vin, raisin, flacons, page de garde', /Vin \(hectolitres\)/.test(t) && /Raisin et pressurage/.test(t) && /Flacons sur lattes/.test(t) && /EVV/.test(t));
  await page.screenshot({ path: `${SC}/shots/t268-bilan.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. recherche de l'en-tête
  const g = page.locator('[data-recherche-globale] input'); await g.fill('CT-26-001'); await page.waitForTimeout(600);
  t = await txt(page.locator('[data-rg="hab"]')); ok('5. une mise en carton est nommée en clair', /Mise en carton/i.test(t) && !/^hab /i.test(t), t);
  await page.locator('[data-rg="hab"]').first().click(); await page.waitForTimeout(900);
  ok('5. … le clic ouvre sa chaîne de traçabilité', (await page.locator('[data-chaine]').count()) === 1 && (await page.locator('[data-chaine-hab]').count()) >= 1);
  await page.locator('[data-chaine-hab]', { hasText: 'CT-26-001' }).locator('[data-chaine-saisie]').first().click(); await page.waitForTimeout(700); ok('5. … la saisie s’ouvre d’un clic', /mise en carton/i.test(await txt(top()))); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  await g.fill('DAE26-0001'); await page.waitForTimeout(600); t = await txt(page.locator('[data-rg="op"]')); await page.locator('[data-rg="op"]').first().click(); await page.waitForTimeout(900);
  ok('5. un n° de titre (DAE) ouvre la chaîne, pas la modification', (await page.locator('.overlay').count()) === 0 && (await page.locator('[data-chaine-op]').count()) >= 1, t);
  await g.fill('marc 3'); await page.waitForTimeout(600); await page.locator('[data-rg="op"] [data-rg-saisie]').first().click(); await page.waitForTimeout(800); ok('5. « ✎ » d’un marc ouvre la saisie', (await page.locator('.overlay').count()) >= 1); await page.keyboard.press('Escape'); await page.waitForTimeout(500);
  // 6. rappel d'un lot d'intrant
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /Recherche/ }).first().click(); await page.click('[data-trace-filtre="intrant"]'); await page.waitForTimeout(400);
  const pid = await page.evaluate(() => { const db = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(db); const x = db.produits.map((p) => ({ n: p.nom, k: regLivraisons(db, R, traceIntrant(db, R, { produitId: p.id, arrivageIds: [] })).length })).sort((a, b) => b.k - a.k)[0]; return x; });
  const cb = page.locator('main').getByRole('combobox', { name: /Produit/ }).first(); await cb.click(); await cb.fill(pid.n); await page.waitForTimeout(400); await page.keyboard.press('Enter'); await page.waitForTimeout(800);
  t = await txt(page.locator('main')); ok('6. rappel : destinataires livrés, quantités, documents ; « Restant » seul', Number(await page.locator('[data-trace-livraisons]').getAttribute('data-trace-livraisons')) === pid.k && pid.k > 0 && /client fictif/.test(t) && !/à bloquer/i.test(t), { pid, t: t.slice(0, 300) });
  await page.locator('main button', { hasText: 'Fiche imprimable' }).click(); await page.waitForTimeout(600); t = await txt(top()); ok('6. fiche de rappel : titre propre, destinataires', /Fiche de rappel d’un lot d’intrant/.test(t) && /Destinataires livrés/i.test(t) && !/^Rapport de traçabilité/.test(t)); await page.screenshot({ path: `${SC}/shots/t268-rappel.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 7. dossier d'audit
  await page.locator('main [role=tab]', { hasText: /Mode audit/ }).first().click(); await page.waitForTimeout(500);
  await page.locator('[data-audit-type]', { hasText: /Douanes/ }).locator('button', { hasText: 'Préparer un audit' }).click(); await page.waitForTimeout(500); await top().locator('button.btn-primary').last().click(); await page.waitForTimeout(1500);
  if (!(await page.locator('[data-mode-audit]').count())) { await page.locator('[data-audit-ouvrir]').first().click(); await page.waitForTimeout(1200); }
  ok('7. dossier « Douanes » : pastille et bandeau « expérimental »', (await page.locator('.overlay [data-doc-experimental="registresDouaniers"]').count()) === 1 && (await page.locator('.overlay [data-doc-exp-chip]').count()) >= 1);
  ok('7. liste déroulante des chapitres absente à l’ordinateur', !(await page.locator('[data-audit-chapitres-tel]').isVisible()) && (await page.locator('[data-chapitre="sorties"]').isVisible()));
  await page.click('[data-chapitre="sorties"]'); await page.waitForTimeout(700); t = await txt(page.locator('.overlay [data-audit-registre="sorties"]')); ok('7. sorties de cave du dossier : dates françaises, flacons, destinataires', /22\/10\/2026/.test(t) && !/\b20\d\d-\d\d-\d\d\b/.test(t) && /client fictif/.test(t), t.slice(0, 300));
  await page.screenshot({ path: `${SC}/shots/t268-audit.png` });
  await top().locator('[data-sortie-pdf]').click(); f = await enregistre(page); p = f ? pdfTexte(f, 'audit') : ''; const n2 = p.match(/page \d+ sur \d+/g) || []; ok('7. dossier d’audit : pages numérotées', n2.length > 3 && n2[0] === `page 1 sur ${n2.length}`, n2.slice(0, 3));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  ok('aucune erreur de page', !errors.length, errors.slice(0, 3)); await browser.close();
}
// anglais, téléphone
{
  const { browser, page, errors } = await open({ jeu: 'complet', init: { content: `${init.content}localStorage.setItem('oenotrack-langue', 'en');` }, routes, viewport: { width: 360, height: 780 }, mobile: true });
  await page.click('#tab-registres'); await page.waitForTimeout(900); await registre(page, /Intake \/ removal register/i); let t = await txt(page.locator('main'));
  ok('8. anglais au téléphone : phrase, colonnes, natures', /does not replace/i.test(t) && /Shipment of bottles/i.test(t) && !/Expédition de flacons|Provenance ou/.test(t), t.slice(0, 900));
  await page.click('[data-registre-imprimer]'); await page.waitForTimeout(900); t = await txt(page.locator('[data-reg-impression]')); ok('8. … page de garde en anglais', /Company/i.test(t) && /Period/i.test(t) && !/Société|Édité le/.test(t), t.slice(0, 500)); await page.screenshot({ path: `${SC}/shots/t268-tel.png` });
  const large = await page.evaluate(() => document.documentElement.scrollWidth); ok('8. rien ne déborde à 360 px', large <= 361, large);
  ok('aucune erreur de page', !errors.length, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
