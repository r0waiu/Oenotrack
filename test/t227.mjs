// 0.150.0-alpha.1 : fournisseurs — marques revendues (proposées, ajoutées, reliées, fournisseur créé), documents de la marque sur la fiche
// du revendeur et du produit, recherche de la liste (marque, produit), archives repliées, nouvelles versions cherchées par l'assistant IA
// (service simulé : lien de la source, document préparé, fichier joint), type de document saisi (formulaire, dépôt), anglais au téléphone.
// Données fictives (base de test 0.150.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.150.0-alpha.1-marques.json', import.meta.url), 'utf8');
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' } };
const init = (en) => `if (!localStorage.getItem('t227')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t227', '1'); }`;
const envois = [];
const REP = { documents: [{ ref: 'D1', titulaire: 'IOC', type: 'bio_ue', organisme: 'Ecocert', numero: 'FR-BIO-01.000-0000016.2028.001', debut: '2028-01-01', fin: '2029-12-31', url: 'https://www.ecocert.fr/certificat-ioc-fictif.pdf', source: 'Ecocert' }], remarques: ['Recherche fictive.'] };
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  envois.push(JSON.parse(route.request().postData() || '{}'));
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(REP) }], stop_reason: 'end_turn' }) }); return true;
};
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init: init(false), routes });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(600);
  // 1. liste : colonne des marques, recherche par marque et par produit
  ok('1. colonne « Marques » : Csgv revend IOC et Martin Œnologie', /IOC.*Martin Œnologie/.test(await txt(page.locator('[data-fd-marques-liste="fo18"]'))));
  await page.locator('[data-fd-recherche]').fill('martin oeno'); await page.waitForTimeout(400);
  ok('1. recherche « martin oeno » : Csgv seul en ligne (par sa marque), ses marques rangées dessous (0.154.0-alpha.1)', (await page.locator('tbody tr:not([data-fd-ligne-marque]) [data-fd-fiche-ouvrir]').count()) === 1 && (await page.locator('tr[data-fd-ligne-revendeur="fo18"]').count()) >= 1 && (await page.locator('[data-fd-fiche-ouvrir="fo18"]').count()) === 1);
  await page.locator('[data-fd-recherche]').fill('bentonite'); await page.waitForTimeout(400);
  ok('1. recherche « bentonite » : Csgv (produit qu’il vend)', (await page.locator('[data-fd-fiche-ouvrir="fo18"]').count()) === 1);
  await page.locator('[data-fd-recherche]').fill(''); await page.waitForTimeout(300);
  // 2. fiche de Csgv : marques, documents de la marque, marque ajoutée aux fournisseurs
  await page.locator('[data-fd-fiche-ouvrir="fo18"]').click(); await page.waitForTimeout(600);
  const fiche = page.locator('[data-fd-fiche="fo18"]');
  ok('2. marques revendues : IOC reliée par son nom, Martin Œnologie avec sa fiche commune créée à l’ouverture (0.153.0-alpha.1)', (await fiche.locator('[data-fd-marques="2"]').count()) === 1 && (await fiche.locator('[data-fd-marque-ouvrir="IOC"]').count()) === 1 && (await fiche.locator('[data-fd-marque-ouvrir="Martin Œnologie (fictif)"]').count()) === 1 && (await fiche.locator('[data-fd-marque-creer]').count()) === 0);
  ok('2. documents des marques revendues : ceux d’IOC en vigueur dans le bloc de la marque (0.151.0-alpha.1), l’ancien certificat dans ses archives', (await fiche.locator('[data-fd-marque-bloc="IOC"] [data-fd-doc="fd357"]').count()) === 1 && (await fiche.locator('[data-fd-marque-bloc="IOC"] details[data-fd-archives="1"]').count()) === 1);
  await fiche.locator('[data-fd-marque-ajout]').fill('Sofralab'); await fiche.locator('[data-fd-marque-ajouter]').click(); await page.waitForTimeout(500);
  let d = await db(page);
  ok('2. marque ajoutée (« ＋ Marque ») : Sofralab, reliée par son nom', d.fournisseurs.find((x) => x.id === 'fo18').marques.some((m) => m.nom === 'Sofralab') && (await fiche.locator('[data-fd-marque-ouvrir="Sofralab"]').count()) === 1);
  await fiche.locator('[data-fd-marque-bloc="Sofralab"] > summary').click(); await page.waitForTimeout(200); await fiche.locator('[data-fd-marque-menu="Sofralab"]').click(); await page.waitForTimeout(200); await page.locator('[data-fd-marque-retirer="Sofralab"]').click(); await page.waitForTimeout(400);
  d = await db(page);
  const martin = d.fournisseurs.find((x) => /Martin/.test(x.nom));
  ok('2. fiche de Martin Œnologie créée et reliée ; Sofralab retirée (« ⋯ › Retirer la marque »)', martin && d.fournisseurs.find((x) => x.id === 'fo18').marques.find((m) => /Martin/.test(m.nom)).fournisseurId === martin.id && !d.fournisseurs.find((x) => x.id === 'fo18').marques.some((m) => m.nom === 'Sofralab'));
  await fiche.locator('[data-fd-marque-bloc="IOC"] > summary').click(); await page.waitForTimeout(200); await fiche.locator('[data-fd-marque-ouvrir="IOC"]').click(); await page.waitForTimeout(600);
  const fIoc = page.locator('[data-fd-fiche="fo16"]');
  // 3. fiche d'IOC (ouverte depuis la marque) : revendeurs, archives
  ok('3. fiche d’IOC : « Revendu par » Csgv ; ancien certificat dans les archives repliées', (await fIoc.locator('[data-fd-revendeurs="1"]').count()) === 1 && (await fIoc.locator('details[data-fd-archives="1"]').count()) === 1 && !(await fIoc.locator('details[data-fd-archives]').evaluate((e) => e.open)));
  await fIoc.locator('details[data-fd-archives] summary').click(); await page.waitForTimeout(300);
  ok('3. archives dépliées : certificat 2024-2025 « remplacé »', /remplacé/.test(await txt(fIoc.locator('details[data-fd-archives]'))) && /31\/12\/2025/.test(await txt(fIoc.locator('details[data-fd-archives]'))));
  await page.screenshot({ path: SC + '/shots/t227-1-marques.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 4. nouvelles versions par l'IA (Sofralab : certificat bio expiré)
  await page.locator('[data-fd-fiche-ouvrir="fo14"]').click(); await page.waitForTimeout(600);
  const fS = page.locator('[data-fd-fiche="fo14"]');
  await fS.locator('[data-fd-ia-versions]').click(); await page.waitForTimeout(800);
  const ap = page.locator('[data-ia-apercu]'); if (await ap.count()) { await page.locator('[data-ia-apercu] .btn-primary').first().click(); await page.waitForTimeout(800); }
  const env = envois[envois.length - 1] || {}; const envTxt = JSON.stringify(env);
  ok('4. envoi : recherche sur Internet, nom du fournisseur et document à renouveler (D1), rien d’autre de l’exploitation', /Sofralab/.test(envTxt) && /D1/.test(envTxt) && /web_search/.test(envTxt) && !/Csgv|P26-04|Chardonnay/.test(envTxt), envTxt.slice(0, 500));
  const res = page.locator('[data-fd-ia-versions-res="1"]');
  ok('4. résultat : certificat trouvé, « plus récent », lien de la source en nouvel onglet', (await res.count()) === 1 && /plus récent/.test(await txt(res)) && (await res.locator('a[data-fd-ia-lien="0"][target="_blank"][rel="noopener noreferrer"]').getAttribute('href')) === 'https://www.ecocert.fr/certificat-ioc-fictif.pdf', await txt(res));
  await res.locator('[data-fd-ia-preparer="0"]').click(); await page.waitForTimeout(600);
  let f = ov();
  ok('4. « Préparer le document » : formulaire prérempli (type, organisme, n°, dates, source dans les notes)', (await f.locator('[data-fd-type]').inputValue()) === 'Certificat bio (UE 2018/848)' && (await f.locator('[data-fd-numero]').inputValue()) === 'FR-BIO-01.000-0000016.2028.001' && (await f.locator('[data-fd-fin]').inputValue()) === '2029-12-31' && /ecocert\.fr/.test(await f.locator('textarea').first().inputValue()));
  await f.locator('input[aria-label="Fichier du document"]').setInputFiles({ name: 'certificat.txt', mimeType: 'text/plain', buffer: Buffer.from('Certificat fictif', 'utf8') }); await page.waitForTimeout(600);
  await valider(f); await page.waitForTimeout(1000); d = await db(page);
  const nd = d.fournisseursDocs.find((x) => x.numero === 'FR-BIO-01.000-0000016.2028.001');
  ok('4. document enregistré avec son fichier et la trace de l’IA ; l’ancien certificat de Sofralab passe dans les archives', nd && nd.fournisseurId === 'fo14' && nd.ia && d.docs.some((x) => x.cible && x.cible.id === nd.id) && (await fS.locator('details[data-fd-archives="1"]').count()) === 1, nd);
  // 5. type saisi
  await fS.locator('[data-fd-doc-nouveau]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('[data-fd-type]').fill('Certificat Halal'); await page.waitForTimeout(200);
  ok('5. type saisi : aide « Nouveau type… »', /Nouveau type/.test(await txt(f.locator('[data-champ="type"]'))));
  await f.locator('[data-fd-numero]').fill('HAL-1'); await valider(f); await page.waitForTimeout(800); d = await db(page);
  const ty = (d.lists.fdTypes || []).find((x) => x.label === 'Certificat Halal'); const dh = d.fournisseursDocs.find((x) => x.numero === 'HAL-1');
  ok('5. enregistré : nouveau type ajouté à la liste et utilisé', ty && dh && dh.type === ty.id && /Certificat Halal/.test(await txt(fS)));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 6. fiche d'un produit : document via la marque
  await page.locator('[role=tab]', { hasText: 'Produits & règles' }).first().click(); await page.waitForTimeout(500);
  await page.locator('tr', { hasText: 'Bentonite sodique' }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(700);
  ok('6. fiche de la bentonite (achetée chez Csgv, fabriquée par IOC) : certificat bio d’IOC « via la marque IOC »', (await page.locator('[data-fd-docs-produit="pr50"] [data-fd-doc-produit="fd357"] [data-fd-doc-produit-marque="IOC"]').count()) === 1, await txt(page.locator('[data-fd-docs-produit]')));
  ok('7. aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, init: init(true), routes });
  await page.click('#tab-intrants'); await page.waitForTimeout(700);
  await page.locator('[role=tab]', { hasText: /Suppliers/i }).first().click(); await page.waitForTimeout(700);
  await page.locator('[data-fd-fiche-ouvrir="fo18"]').click(); await page.waitForTimeout(700);
  const fiche = page.locator('[data-fd-fiche="fo18"]');
  ok('8. anglais : « Brands resold », « Search online for new versions », nom des marques gardé', /Brands resold/i.test(await txt(fiche)) && /new versions/i.test(await txt(fiche)) && /Martin Œnologie/.test(await txt(fiche)), (await txt(fiche)).slice(0, 500));
  ok('8. téléphone : aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  await page.screenshot({ path: SC + '/shots/t227-2-anglais.png' });
  ok('8. aucune erreur de la page', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
