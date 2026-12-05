// 0.81.0-alpha.1 : Hygiène › Plan de nettoyage › « 🤖 Proposer un plan » — audit de l'IA du plan de nettoyage d'après les documents :
// tout lire (PDF page par page sans les en-têtes répétés, tableur avec titre, en-tête et cellules fusionnées), envoi en plusieurs parties
// (un seul aperçu), partie sans réponse relancée, revue (bilan, ligne qui COMPLÈTE une ligne du plan champ par champ, action à créer,
// site, produits au choix et plage de concentration, contrôles multiples, encadré, présentation du document), enregistrement (tout ou
// rien), formulaire de la ligne, anglais, téléphone. Service d'IA simulé (aucun réseau) ; documents et données fictifs.
import { open } from './ui.mjs'; import fs from 'fs'; import { createRequire } from 'module';
const require = createRequire(import.meta.url); const { PDFDocument, StandardFonts } = require('/opt/npm-tools/node_modules/pdf-lib'); const XLSX = require('/opt/npm-tools/node_modules/xlsx');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { planNettoyageDocs: true }, consentements: {} };
const init = (lg) => `try { localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${lg ? `if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}`;

// ---- documents fictifs : PDF de 4 pages (en-tête et pied répétés) et tableur (titre fusionné, en-tête, section, tâches)
const PDF = `${SC}/procedure-fictive-148.pdf`; const XLS = `${SC}/plan-fictif-148.xlsx`;
{
  const pdf = await PDFDocument.create(); const f = await pdf.embedFont(StandardFonts.Helvetica);
  for (let n = 1; n <= 4; n += 1) {
    const pg = pdf.addPage([595, 842]); let y = 800;
    const ecrire = (t) => { pg.drawText(t, { x: 30, y, size: 7, font: f }); y -= 9; };
    ecrire('PROCEDURE FICTIVE PRO-148 - Nettoyage du materiel'); ecrire(`Version 2 - page ${n}/4`);
    ecrire(`Section fictive ${n} : tireuse fictive et cuves fictives.`);
    for (let k = 0; k < 40; k += 1) ecrire(`Consigne fictive ${n}.${k} : rincer a l'eau claire puis controler au papier pH (texte de remplissage).`);
    ecrire('Document fictif - diffusion interne');
  }
  fs.writeFileSync(PDF, Buffer.from(await pdf.save()));
  const ws = XLSX.utils.aoa_to_sheet([['PLAN DE NETTOYAGE FICTIF 148', '', '', ''], ['Matériel', 'Action', 'Fréquence', 'Produit'], ['Réception', '', '', ''], ['Bacs fictifs (tableur)', 'Nettoyage', 'Après les vendanges', 'Détergent fictif'], ['Goulotte fictive', 'Rinçage', 'Chaque jour', 'Eau'], ['Quai fictif', 'Nettoyage', 'Chaque semaine', 'Eau']]);
  ws['!merges'] = [{ s: { r: 0, c: 0 }, e: { r: 0, c: 3 } }, { s: { r: 2, c: 0 }, e: { r: 2, c: 3 } }];
  const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Plan fictif'); XLSX.writeFile(wb, XLS);
}

// ---- bibliothèques servies localement (pdf.js, SheetJS) et service d'IA simulé
const PDFJS = '/opt/npm-tools/node_modules/pdfjs-dist/'; const xlsxVrai = fs.readFileSync('/opt/npm-tools/node_modules/xlsx/dist/xlsx.full.min.js', 'utf8');
const envois = []; let nXls = 0;
const contenu = (b) => (b ? `${b.system}\n${typeof b.messages[0].content === 'string' ? b.messages[0].content : JSON.stringify(b.messages[0].content)}` : '');
const reponse = (c) => {
  if (/du document « plan-fictif-148\.xlsx »/.test(c)) {
    nXls += 1; if (nXls <= 2) return 'pas une réponse lisible'; // illisible, puis la relance automatique aussi : partie sans réponse
    return JSON.stringify({ lignes: [{ zone: 'pressoir', section: 'Réception', libelle: 'Bacs fictifs (tableur)', cible: { type: 'locaux', locaux: ['L1'] }, action: 'nettoyage', quand: [{ type: 'apresVendanges' }], produits: [{ type: 'alcalin' }], source: 'plan-fictif-148.xlsx' }], locaux: [{ code: 'L1', label: 'Bacs fictifs (tableur)' }], taches: 3 });
  }
  if (/Partie 1 sur 2 du document « procedure-fictive-148\.pdf »/.test(c)) {
    return JSON.stringify({ lignes: [{ site: 'Chai de Vertus', zone: 'tirage', section: 'Tireuse', libelle: 'Tireuse fictive', cible: { type: 'locaux', locaux: ['L1'] }, action: 'A1', quand: [{ type: 'quotidien' }], produits: [{ produit: 'N1', conc: 0.5, concMax: 1, concUnite: '%', choix: ['N2'] }], contact: '15 min', controles: ['ph', 'apa'], encadres: [{ type: 'securite', texte: 'Port des gants (fictif).' }], mode: 'Démonter les becs fictifs.\nRincer à l’eau claire.', source: 'procedure-fictive-148.pdf' }],
      produits: [{ code: 'N1', nom: 'Désinfectant fictif A', type: 'desinfectant' }, { code: 'N2', nom: 'Désinfectant fictif B', type: 'desinfectant' }], locaux: [{ code: 'L1', label: 'Tireuse fictive' }], actions: [{ code: 'A1', label: 'Dépoussiérage (fictif)' }],
      presentation: { entete: { code: 'PRO-FICTIF-148', version: '2' } }, taches: 2 });
  }
  if (/Partie 2 sur 2 du document « procedure-fictive-148\.pdf »/.test(c)) {
    const m = /(P\d+) \| Intérieur des cuves vides \| rincage/.exec(c);
    return JSON.stringify({ lignes: [{ complete: m ? m[1] : '', zone: 'cuverie', libelle: 'Intérieur des cuves vides', cible: { type: 'contenants', formes: ['cuve'] }, action: 'rincage', quand: [{ type: 'apresTransfert' }, { type: 'avantRemplissage' }, { type: 'apresVendanges' }], contact: '10 min', temperature: '45 °C', controles: ['visuel', 'ph'], source: 'procedure-fictive-148.pdf' }], taches: 1 });
  }
  return JSON.stringify({ lignes: [] });
};
const routes = async (route, u) => {
  if (u.includes('pdfjs-dist') && u.endsWith('pdf.min.mjs')) { await route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(PDFJS + 'build/pdf.min.mjs', 'utf8') }); return true; }
  if (u.includes('pdfjs-dist') && u.endsWith('pdf.worker.min.mjs')) { await route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(PDFJS + 'build/pdf.worker.min.mjs', 'utf8') }); return true; }
  if (u.includes('pdfjs-dist') && /\/(wasm|standard_fonts|cmaps)\//.test(u)) { const f = PDFJS + u.split(/pdfjs-dist@[^/]+\//)[1]; if (fs.existsSync(f)) { await route.fulfill({ body: fs.readFileSync(f) }); return true; } }
  if (u.includes('xlsx')) { await route.fulfill({ contentType: 'text/javascript', body: xlsxVrai }); return true; }
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  const b = JSON.parse(route.request().postData() || '{}'); envois.push(b);
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: reponse(contenu(b)) }], stop_reason: 'end_turn' }) });
  return true;
};
const allerPlan = async (page) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage|Cleaning plan/ }).first().click(); await page.waitForTimeout(300); };
const deposer = async (page) => { await page.locator('[data-plan-ia-fichier]').setInputFiles([PDF, XLS]); await page.waitForFunction(() => document.querySelectorAll('[data-plan-ia-doc="ok"]').length === 2, null, { timeout: 15000 }).catch(() => {}); };

{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const d0 = await db(); const p8 = d0.planNettoyage.find((x) => x.id === 'pn_cuves_rincage'); const n0 = d0.planNettoyage.length; const site2 = d0.sites.find((s) => s.nom === 'Chai de Vertus');
  await allerPlan(page); await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(400);
  await deposer(page);
  const tDocs = await txt(page.locator('[data-plan-ia-docs]'));
  ok('Dépôt : PDF lu page par page (4 pages, caractères lus), tableur lu (1 feuille, 3 lignes de tâche)', /4 page\(s\)/.test(tDocs) && /caractères lus/.test(tDocs) && /1 feuille\(s\) · 3 ligne\(s\) lues/.test(tDocs), tDocs);
  ok('… envoi annoncé en 3 parties (PDF en 2 parties, tableur en 1)', /envoyés en 3 parties/.test(await txt(page.locator('[data-plan-ia-condition]'))), await txt(page.locator('[data-plan-ia-condition]')));
  await page.locator('[data-ia-bouton="planNettoyageDocs"]').click(); await page.waitForTimeout(400);
  const ap = page.locator('[data-ia-apercu="planNettoyageDocs"]');
  ok('Un seul aperçu pour toutes les parties (« envoyé en 3 parties »), rien encore parti', (await ap.count()) === 1 && /3 parties/.test(await txt(page.locator('[data-ia-apercu-envois]'))) && envois.length === 0);
  await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-plan-ia-bilan]', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(500);
  const tous = envois.map(contenu).join('\n'); fs.writeFileSync(`${SC}/t148-envois.txt`, tous);
  ok('Parties envoyées : en-tête répété gardé sur la 1re page seulement, pied retiré, repères de page, texte jamais coupé ; titre du tableur et une tâche par ligne', envois.length === 4 && (tous.match(/PROCEDURE FICTIVE PRO-148/g) || []).length === 1 && !/Document fictif - diffusion interne/.test(tous) && /— page 3 —/.test(tous) && /Consigne fictive 4\.39/.test(tous) && /PLAN DE NETTOYAGE FICTIF 148/.test(tous) && /• Matériel : Goulotte fictive ; Action : Rinçage ; Fréquence : Chaque jour ; Produit : Eau/.test(tous) && /\[Réception\]/.test(tous), envois.length);
  ok('Bilan : 3 parties, partie du tableur sans réponse signalée avec « Relancer ces parties »', /3 parties lues/.test(await txt(page.locator('[data-plan-ia-bilan]'))) && (await page.locator('[data-plan-ia-parties-ko="1"]').count()) === 1 && /plan-fictif-148\.xlsx/.test(await txt(page.locator('[data-plan-ia-parties-ko]'))));
  await page.locator('[data-plan-ia-relancer]').click(); await page.waitForTimeout(300);
  ok('Relance : aperçu redemandé (accord à chaque envoi) pour la seule partie sans réponse', /1 partie|plan-fictif-148/.test(await txt(page.locator('[data-ia-apercu="planNettoyageDocs"]'))));
  await page.locator('[data-ia-unefois]').click(); await page.waitForFunction(() => !document.querySelector('[data-plan-ia-parties-ko]'), null, { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(400);
  const lignes = await page.locator('[data-plan-ia-ligne]').evaluateAll((L) => L.map((x) => x.innerText.replace(/\s+/g, ' ')));
  ok('… relancée : plus de partie sans réponse, sa ligne rejoint la revue (3 lignes)', (await page.locator('[data-plan-ia-parties-ko]').count()) === 0 && lignes.length === 3 && lignes.some((x) => /Bacs fictifs \(tableur\)/.test(x)) && nXls === 3, lignes);
  const iT = lignes.findIndex((x) => /Tireuse fictive/.test(x)); const iC = lignes.findIndex((x) => /Intérieur des cuves vides/.test(x));
  const lT = page.locator(`[data-plan-ia-ligne="${iT}"]`);
  ok('Ligne nouvelle : action à créer, site, produits au choix « ou » avec plage, encadré', /Dépoussiérage \(fictif\)/.test(await txt(lT)) && (await page.locator(`[data-plan-ia-site="${iT}"]`).count()) === 1 && /Chai de Vertus/.test(await txt(lT)) && /Désinfectant fictif A ou Désinfectant fictif B 0,5 à 1 %/.test(await txt(lT)) && (await page.locator(`[data-plan-ia-encadres="${iT}"]`).count()) === 1 && /Languette acide peracétique/.test(await txt(lT)), await txt(lT));
  const champs = await page.locator(`[data-plan-ia-champs="${iC}"] [data-plan-ia-champ]`).evaluateAll((L) => L.map((x) => x.getAttribute('data-plan-ia-champ').split(':')[1]));
  ok('Ligne qui complète « Intérieur des cuves vides » : seulement ce que le document dit (fréquence nouvelle, temps, température, contrôles), cochés', (await page.locator(`[data-plan-ia-complete="${iC}"]`).count()) === 1 && ['frequences', 'contact', 'temperature', 'controles'].every((k) => champs.includes(k)) && !champs.includes('mode') && (await page.locator(`[data-plan-ia-champ="${iC}:temperature"] input[type=checkbox]`).isChecked()), champs);
  await page.locator(`[data-plan-ia-champ="${iC}:temperature"] input[type=checkbox]`).uncheck(); await page.waitForTimeout(150);
  ok('Action à créer et présentation du document proposées, cochées', (await page.locator('[data-plan-ia-action="A1"] input[type=checkbox]').isChecked()) && (await page.locator('[data-plan-ia-presentation-coche] input[type=checkbox]').isChecked()) && /PRO-FICTIF-148/.test(await txt(page.locator('[data-plan-ia-presentation]'))));
  await page.locator('[data-plan-ia-action="A1"] input[type=checkbox]').uncheck(); await page.waitForTimeout(150);
  ok('… action décochée : la ligne qui l’utilise est signalée', (await page.locator(`[data-plan-ia-sans-action="${iT}"]`).count()) === 1);
  await page.locator('[data-plan-ia-action="A1"] input[type=checkbox]').check(); await page.waitForTimeout(150);
  ok('… recochée : signalement retiré ; rien n’est encore enregistré', (await page.locator('[data-plan-ia-sans-action]').count()) === 0 && (await db()).planNettoyage.length === n0);
  await page.screenshot({ path: `${SC}/shots/t148-revue.png`, fullPage: false });
  await page.locator('[data-plan-ia-ajouter]').click(); await page.waitForTimeout(800);
  const d1 = await db(); const act1 = d1.lists.actionsHygiene.find((a) => a.label === 'Dépoussiérage (fictif)'); const tir = d1.planNettoyage.find((x) => x.libelle === 'Tireuse fictive'); const c8 = d1.planNettoyage.find((x) => x.id === 'pn_cuves_rincage');
  const pA = d1.produitsHygiene.find((x) => x.nom === 'Désinfectant fictif A'); const pB = d1.produitsHygiene.find((x) => x.nom === 'Désinfectant fictif B');
  ok('Ajouté : action créée (trace IA), ligne nouvelle reliée (site, produit au choix, plage, contrôles, encadré, mode)', !!act1 && !!act1.ia && !!tir && tir.actionId === act1.id && tir.siteId === site2.id && tir.aVerifier && (tir.controles || []).join() === 'ph,apa' && tir.controle === 'ph' && JSON.stringify(tir).includes(pA && pA.id) && JSON.stringify(tir).includes(pB && pB.id) && /"concMax":1/.test(JSON.stringify(tir)) && (tir.encadres || []).length === 1 && /Démonter les becs fictifs/.test(JSON.stringify(tir)), tir);
  ok('… ligne du plan complétée : temps et contrôles repris, fréquence ajoutée aux siennes, température décochée inchangée, « à vérifier »', !!c8 && c8.contact === '10 min' && (c8.temperature || '') === (p8.temperature || '') && (c8.controles || [c8.controle]).includes('ph') && (c8.frequences || []).some((f) => f.type === 'apresVendanges') && (c8.frequences || []).some((f) => f.type === 'avantRemplissage') && c8.aVerifier && d1.planNettoyage.length === n0 + 2, c8);
  ok('… présentation reprise dans le modèle d’impression (code du document)', d1.planNettoyageImpression && d1.planNettoyageImpression.entete && d1.planNettoyageImpression.entete.code === 'PRO-FICTIF-148');
  // carte et formulaire de la ligne
  const carte = page.locator(`[data-plan-ligne="${tir.id}"]`);
  ok('Carte de la ligne : site, contrôles, mode opératoire', (await carte.locator('[data-plan-site]').count()) === 1 && /Papier pH/.test(await txt(carte)) && (await carte.locator('[data-plan-mode]').count()) === 1);
  await carte.getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(500);
  const pressed = async (v) => (await page.locator(`[data-plan-controle="${v}"]`).getAttribute('aria-pressed')) === 'true';
  ok('Formulaire : contrôles multiples choisis, produit « ou » au choix et maximum de la plage', (await pressed('ph')) && (await pressed('apa')) && !(await pressed('visuel')) && (await page.locator(`[data-plan-produit-choix="${pB.id}"]`).count()) === 1 && (await page.locator('input[aria-label^="Concentration maximale"]').first().inputValue()) === '1');
  await page.locator(`[data-plan-controle="peroxyde"]`).click(); await page.locator('.overlay').last().getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(500);
  const tir2 = (await db()).planNettoyage.find((x) => x.id === tir.id);
  ok('… enregistré : trois contrôles, le premier aussi dans « contrôle » (versions antérieures)', (tir2.controles || []).join() === 'ph,apa,peroxyde' && tir2.controle === 'ph', tir2.controles);
  ok('aucune erreur de page', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- anglais
{
  const { browser, page, errors } = await open({ init: init('en'), routes, viewport: { width: 1360, height: 900 } });
  await allerPlan(page); await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(400); await deposer(page);
  const t = await txt(page.locator('.overlay').last());
  ok('Anglais : états des documents et envoi en parties traduits, aucun texte français resté', /1 sheet\(s\)/i.test(t) && /3 parts/.test(t) && !/feuille\(s\)|envoyés en|caractères lus|ligne\(s\) lues/.test(t), t.slice(0, 600));
  ok('aucune erreur de page (anglais)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// ---- téléphone : revue sans page plus large que l'écran
{
  nXls = 2; envois.length = 0;
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 390, height: 844 }, mobile: true });
  await allerPlan(page); await page.locator('[data-plan-plus]').click(); await page.waitForTimeout(200); await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(400); await deposer(page);
  await page.locator('[data-ia-bouton="planNettoyageDocs"]').click(); await page.waitForTimeout(400); await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-plan-ia-bilan]', { timeout: 15000 }).catch(() => {}); await page.waitForTimeout(400);
  ok('Téléphone : revue (bilan, compléments) sans page plus large que l’écran', (await page.locator('[data-plan-ia-ligne]').count()) === 3 && (await page.locator('[data-plan-ia-complete]').count()) === 1 && (await largeur(page)) <= 392, await largeur(page));
  await page.screenshot({ path: `${SC}/shots/t148-telephone.png` });
  ok('aucune erreur de page (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S) (t148)` : '\nt148 : tout est bon');
process.exit(ko ? 1 : 0);
