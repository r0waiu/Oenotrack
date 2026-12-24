// 0.161.0-alpha.1 : plan de maintenance depuis des documents (tableur + carnet) lus par l'assistant IA — accord à chaque envoi, relecture :
// ligne nouvelle, ligne du plan complétée champ par champ, matériel et produit à créer, interventions passées PROPOSÉES (aucune cochée au
// départ) ; enregistrement, « ✓ Vérifiée » ; proposition sans document ; liste de produits ; recherche en ligne des FT et FDS des produits
// d'hygiène et de maintenance ; anglais au téléphone. Service d'IA simulé (aucun réseau) ; documents et données fictifs.
import { open } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.161.0-alpha.1-import-maintenance.json', import.meta.url), 'utf8');
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { maintenanceDocs: true }, consentements: {} };
const init = (en) => `if (!localStorage.getItem('t241')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t241', '1'); }`;
// documents fictifs
const XLS = `${SC}/plan-fictif-241.xlsx`; const TXT = `${SC}/carnet-fictif-241.txt`; const FAC = `${SC}/facture-fictive-241.txt`;
{ const ws = XLSX.utils.aoa_to_sheet([['PLAN D’ENTRETIEN FICTIF 241', '', '', ''], ['Matériel', 'Travaux', 'Fréquence', 'Produit'], ['Pompe à pistons', 'Graisser les paliers', 'Toutes les 250 h', 'Graisse fictive 241'], ['Convoyeur fictif 241', 'Contrôler la chaîne', 'Chaque trimestre', ''], ['Pompe à pistons', 'Changer les garnitures, graisser.', 'Tous les 6 mois', '']]);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }]; const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Entretien'); XLSX.writeFile(wb, XLS); }
fs.writeFileSync(TXT, 'CARNET FICTIF 241\n10/11/2026 : pompe à pistons, paliers graissés, compteur 580 h, RAS\n05/03/2026 : pompe à pistons, essai\n01/12/2026 : convoyeur, chaîne retendue');
fs.writeFileSync(FAC, 'FACTURE FICTIVE 241\nGraisse fictive 241 NSF H1\nDégrippant fictif\nJoint fictif 241');
const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8'); const envois = [];
const contenu = (b) => `${b.system}\n${typeof b.messages[0].content === 'string' ? b.messages[0].content : JSON.stringify(b.messages[0].content)}`;
const reponse = (c) => {
  if (/veille documentaire/.test(c)) return JSON.stringify({ page: 'https://exemple.invalid/produit-241', fds: { url: 'https://exemple.invalid/fds-241.pdf', date: '2026-12-01', version: '12' }, ft: null, remarque: null });
  if (/PRODUITS DE MAINTENANCE cités/.test(c)) return JSON.stringify({ produits: [{ nom: 'Graisse fictive 241', nature: 'graisse', classe: 'NSF H1', fabricant: 'Lubrifo (fictif)' }, { nom: 'Dégrippant fictif' }, { nom: 'Joint fictif 241', classe: 'Classe inconnue Z' }], taches: 3 });
  if (/plan de maintenance usuel/.test(c)) return JSON.stringify({ lignes: [{ libelle: 'Vérification fictive des pompes', materiels: ['Pompe à pistons'], type: 'preventive', frequence: { n: 2, unite: 'an' }, travaux: 'Contrôle visuel' }], remarques: ['À vérifier avec la notice (fictif).'] });
  if (/carnet-fictif-241/.test(c)) return JSON.stringify({ lignes: [], interventions: [{ date: '10/11/2026', materiel: 'Pompe à pistons', type: 'preventive', travaux: 'Paliers graissés', resultat: 'conforme', compteur: 580 }, { date: '05/03/2026', materiel: 'Pompe à pistons', type: 'preventive', travaux: 'Essai' }, { date: '01/12/2026', materiel: 'Convoyeur fictif 241', type: 'preventive', travaux: 'Chaîne retendue' }], taches: 3 });
  const p = /(P\d+) \| Garnitures de la pompe \(fictif\)/.exec(c);
  return JSON.stringify({ lignes: [{ libelle: 'Paliers de la pompe', materiels: ['Pompe à pistons'], type: 'preventive', echeances: [{ type: 'compteur', seuil: 250, unite: 'h' }], travaux: 'Graisser les paliers', produits: ['N1'], source: 'plan-fictif-241.xlsx' }, { libelle: 'Chaîne du convoyeur', materiels: ['M1'], frequence: { n: 3, unite: 'mois' }, travaux: 'Contrôler la chaîne' },
    { libelle: 'Garnitures de la pompe', materiels: ['Pompe à pistons'], type: 'preventive', frequence: { n: 6, unite: 'mois' }, travaux: 'Changer les garnitures, graisser.', complete: p ? p[1] : '' }], materiels: [{ code: 'M1', nom: 'Convoyeur fictif 241', numSerie: 'CV-241' }], produits: [{ code: 'N1', nom: 'Graisse fictive 241', classe: 'NSF H1' }], taches: 3 });
};
const routes = async (route, u) => {
  if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; }
  if (!u.startsWith('https://api.anthropic.com/')) return false; const b = JSON.parse(route.request().postData() || '{}'); envois.push(b);
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: reponse(contenu(b)) }], stop_reason: 'end_turn' }) }); return true;
};
const onglet = async (page, tab, re) => { await page.click(tab); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(400); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: init(false), routes });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const top = () => page.locator('.overlay').last(); let d; const d0 = await db();
  // 1. documents
  await onglet(page, '#tab-equipements', /^Maintenance/); await page.locator('[data-maint-ia-ouvrir]').click(); await page.waitForTimeout(400);
  await page.locator('[data-maint-ia-fichier]').setInputFiles([XLS, TXT]); await page.waitForFunction(() => document.querySelectorAll('[data-maint-ia-docs] li').length === 2, null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300);
  await page.locator('[data-maint-ia-consigne]').fill('Consigne fictive 241'); await page.screenshot({ path: SC + '/shots/t241-documents.png' });
  await page.locator('[data-ia-bouton="maintenanceDocs"]').click(); await page.waitForTimeout(400); const ap = page.locator('[data-ia-apercu="maintenanceDocs"]');
  ok('1. deux documents lus sur l’appareil ; aperçu unique avant l’envoi (deux parties), rien de parti', (await ap.count()) === 1 && /2 parties/.test(await txt(page.locator('[data-ia-apercu-envois]'))) && envois.length === 0, await txt(ap));
  await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-maint-ia]', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(400);
  const tous = envois.map(contenu).join('\n'); ok('1. envoyé : tableur ligne par ligne, carnet, consigne, matériel, lignes du plan', envois.length === 2 && /Graisser les paliers/.test(tous) && /paliers graissés, compteur 580/.test(tous) && /Consigne fictive 241/.test(tous) && /E\d+ \| Pompe à pistons/.test(tous) && /Garnitures de la pompe/.test(tous));
  // 2. relecture
  const L = await page.locator('[data-maint-ia-ligne]').evaluateAll((A) => A.map((x) => x.innerText.replace(/\s+/g, ' '))); const cC = page.locator('[data-maint-ia-ligne="2"]');
  ok('2. ligne nouvelle : 250 h au compteur, matériel, produit prévu ; type non dit signalé ; ligne du plan complétée (fréquence)', L.length === 3 && /250 h au compteur/.test(L[0]) && /Pompe à pistons/.test(L[0]) && /Graisse fictive 241/.test(L[0]) && /Type d’entretien non dit/.test(L[1]) && /complète : ?Garnitures de la pompe/.test(L[2]) && (await cC.locator('[data-maint-ia-champ="2:frequence"]').count()) === 1 && /6 mois/.test(L[2]), L);
  ok('2. matériel et produit à créer cochés', (await page.locator('[data-maint-ia-materiel="M1"] input').isChecked()) && (await page.locator('[data-maint-ia-produit="N1"] input').isChecked()) && /H1/.test(await txt(page.locator('[data-maint-ia-produit="N1"]'))));
  const I = page.locator('[data-maint-ia-intervention]'); const tI = await I.evaluateAll((A) => A.map((x) => x.innerText.replace(/\s+/g, ' ')));
  ok('2. interventions passées : proposées seulement, aucune cochée, la plus récente d’abord ; campagne figée refusée ; résultat non dit signalé', tI.length === 3 && (await page.locator('[data-maint-ia-intervention] input:checked').count()) === 0 && /Proposées seulement/.test(await txt(page.locator('[data-maint-ia-interventions]'))) && /01\/12\/2026/.test(tI[0]) && /Campagne figée/.test(tI[2]) && /Résultat non dit/.test(tI[0]) && /Compteur : 580/.test(tI[1]), tI);
  await page.screenshot({ path: SC + '/shots/t241-relecture.png' }); await page.locator('[data-maint-ia-interventions]').scrollIntoViewIfNeeded(); await page.waitForTimeout(200); await page.screenshot({ path: SC + '/shots/t241-interventions.png' });
  const n0 = Number(await page.locator('[data-maint-ia-ajouter]').getAttribute('data-maint-ia-ajouter')); await I.nth(1).locator('input').check(); await page.waitForTimeout(200);
  ok('2. bouton « Ajouter la sélection (n) » : 5 éléments, 6 avec l’intervention cochée à la main', n0 === 5 && /\(6\)/.test(await txt(page.locator('[data-maint-ia-ajouter]'))), n0);
  // 3. enregistrement
  await page.locator('[data-maint-ia-ajouter]').click(); await page.waitForTimeout(900); d = await db(); const N = d.planMaintenance.filter((e) => !d0.planMaintenance.some((y) => y.id === e.id)).sort((a, b) => (b.source ? 1 : 0) - (a.source ? 1 : 0)); const G = d.planMaintenance.find((e) => e.id === 'pmf-pompe'); const MN = d.maintenance.filter((m) => !d0.maintenance.some((y) => y.id === m.id)); const E = d.lists.equipements.find((e) => /Convoyeur fictif 241/.test(e.label)); const P = d.produitsMaintenance.find((p) => p.nom === 'Graisse fictive 241');
  ok('3. deux lignes, matériel, produit et ligne complétée enregistrés « à vérifier » ; une seule intervention, celle qui a été cochée', N.length === 2 && N.every((e) => e.aVerifier && e.ia) && E && E.aVerifier && P && P.classeAlim === 'h1' && P.aVerifier && G.frequence.n === 6 && G.frequence.unite === 'mois' && G.declencheurs.length === 1 && G.aVerifier && MN.length === 1 && MN[0].date === '2026-11-10' && MN[0].compteur === 580, { N, MN, G });
  const lp = page.locator(`[data-maint-ligne="${N[0].id}"]`); const tp = await txt(lp); await page.locator(`[data-maint-ligne-verifiee="${N[0].id}"]`).click(); await page.waitForTimeout(500); d = await db();
  ok('3. plan : « à vérifier », « D’après : … », puis « ✓ Vérifiée »', /à vérifier/i.test(tp) && /D’après : plan-fictif-241\.xlsx/.test(tp) && !d.planMaintenance.find((e) => e.id === N[0].id).aVerifier && d.planMaintenance.find((e) => e.id === N[0].id).ia, tp); await page.screenshot({ path: SC + '/shots/t241-plan.png' });
  // 4. sans document
  await page.locator('[data-maint-ia-ouvrir]').click(); await page.waitForTimeout(400); await page.locator('[data-ia-bouton="maintenancePlan"]').click(); await page.waitForSelector('[data-maint-ia]', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300);
  ok('4. sans document : une ligne proposée d’après le matériel, remarque de l’assistant ; « ← Documents » revient à la saisie', (await page.locator('[data-maint-ia-ligne]').count()) === 1 && /À vérifier avec la notice/.test(await txt(page.locator('[data-maint-ia-remarques]'))) && (await (async () => { await page.locator('[data-maint-ia-retour]').click(); await page.waitForTimeout(300); return (await page.locator('[data-maint-ia-saisie]').count()) === 1; })()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 5. liste de produits
  await page.locator('[data-maint-vue="produits"]').click(); await page.waitForTimeout(400); await page.locator('[data-maint-liste-ouvrir]').click(); await page.waitForTimeout(400); await page.locator('[data-maint-ia-fichier]').setInputFiles([FAC]); await page.waitForTimeout(600);
  await page.locator('[data-ia-bouton="maintenanceProduits"]').click(); await page.waitForSelector('[data-maint-liste-ia="revue"]', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300); const tL = await txt(page.locator('[data-maint-ia-produits]'));
  ok('5. liste : produits déjà connus signalés, un seul coché ; classe inconnue signalée', (await page.locator('[data-maint-ia-produit] input:checked').count()) === 1 && (tL.match(/déjà dans vos produits/gi) || []).length === 2 && /Classe alimentaire « Classe inconnue Z » non reconnue/.test(tL), tL); await page.screenshot({ path: SC + '/shots/t241-liste.png' });
  await page.locator('[data-maint-ia-ajouter]').click(); await page.waitForTimeout(700); d = await db(); ok('5. produit créé « à vérifier »', d.produitsMaintenance.some((p) => p.nom === 'Joint fictif 241' && p.aVerifier && !p.classeAlim), d.produitsMaintenance.map((p) => p.nom));
  // 6. recherche en ligne
  await page.screenshot({ path: SC + '/shots/t241-produits.png' }); const nb = Number(await page.locator('[data-veille-liste]').getAttribute('data-veille-liste')); const pm = d.produitsMaintenance.find((p) => p.nom === 'Joint fictif 241'); const lg = page.locator('tr', { hasText: 'Joint fictif 241' }).first();
  ok('6. liste de maintenance : « 🔎 Vérifier en ligne (n) », tuile des nouvelles versions, colonne « En ligne »', nb >= 3 && /Nouvelles versions en ligne/i.test(await txt(page.locator('main'))) && /FDS du 05\/11\/2026 en ligne/i.test(await txt(page.locator('tr', { hasText: 'Dégrippant fictif' }).first())), nb);
  await lg.locator('button').filter({ hasText: /vérifi|en ligne|jamais/i }).first().click(); await page.waitForTimeout(400); await page.locator('[data-veille-lancer]').click(); await page.waitForTimeout(1200); d = await db(); await page.screenshot({ path: SC + '/shots/t241-veille.png' });
  ok('6. recherche d’un produit : FDS trouvée, gardée sur sa fiche', (d.produitsMaintenance.find((p) => p.id === pm.id).veille || {}).fds && /fds-241/.test(d.produitsMaintenance.find((p) => p.id === pm.id).veille.fds.url) && /fds-241|01\/12\/2026/.test(await txt(top())), d.produitsMaintenance.find((p) => p.id === pm.id).veille); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await onglet(page, '#tab-hygiene', /Produits/); await page.screenshot({ path: SC + '/shots/t241-hygiene.png' }); await page.locator('[data-veille-liste]').click(); await page.waitForTimeout(400); const cf = page.locator('[role=alertdialog]'); const tc = await txt(cf); await cf.locator('button', { hasText: 'Vérifier' }).last().click(); await page.waitForTimeout(3500); d = await db();
  ok('6. produits d’hygiène : confirmation, puis tous vérifiés ; l’eau n’est jamais cherchée', /Vérifier en ligne \d+ produits/.test(tc) && d.produitsHygiene.filter((p) => p.veille && /241/.test((p.veille.fds || {}).url || '')).length >= 3 && !d.produitsHygiene.find((p) => p.id === 'ph-eau').veille, d.produitsHygiene.map((p) => [p.nom, !!p.veille]));
  ok('aucune erreur', !errors.length, errors); await browser.close();
}
{ // anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: init(true), routes });
  await onglet(page, '#tab-equipements', /^Maintenance/i); await page.locator('[data-maint-ia-ouvrir]').click(); await page.waitForTimeout(400); const t1 = await txt(page.locator('.overlay').last());
  await page.locator('[data-maint-ia-fichier]').setInputFiles([XLS, TXT]); await page.waitForFunction(() => document.querySelectorAll('[data-maint-ia-docs] li').length === 2, null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(300); await page.locator('[data-ia-bouton="maintenanceDocs"]').click(); await page.waitForTimeout(400); await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-maint-ia]', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(500);
  const t2 = await txt(page.locator('[data-maint-ia]')); const lo = await page.evaluate(() => document.querySelector('.overlay .sheet') ? [...document.querySelectorAll('.overlay .sheet *')].filter((e) => e.getBoundingClientRect().right > 392).length : -1); await page.screenshot({ path: SC + '/shots/t241-tel-en.png' });
  ok('anglais au téléphone : saisie et relecture traduites, rien ne dépasse', /Import or suggest a maintenance plan/.test(t1) && /never kept|none is kept|Attach your upkeep plan/.test(t1) && /Past maintenance jobs/.test(t2) && /Only suggested/.test(t2) && /completes|complete/i.test(t2) && /Type of maintenance not stated/.test(t2) && !/Intervenant|Échéances|Interventions passées/.test(t2) && lo === 0, { t1, t2, lo });
  ok('aucune erreur (téléphone)', !errors.length, errors); await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'Tout est bon'); process.exit(ko ? 1 : 0);
