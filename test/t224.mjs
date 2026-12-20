// 0.147.0-alpha.1 : documents et certifications des fournisseurs — Intrants › Fournisseurs (documents à renouveler, pastille, fiche du
// fournisseur, nouveau document refusé sous le champ puis enregistré, certificat renouvelé), dépôt groupé lu (texte fictif), fiche de synthèse,
// fiche d'un produit, alerte bio à la saisie d'un sulfitage, Hygiène › Fournisseurs et Équipements › Fournisseurs (listes à part), types de
// documents dans Paramètres › Listes, anglais au téléphone. Données fictives (base de test 0.147.0-alpha.1).
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.147.0-alpha.1-fournisseurs.json', import.meta.url), 'utf8');
const init = `if (!localStorage.getItem('t224')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t224', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const sous = async (page, id) => { await page.locator(`[role=tab][data-subnav-id="${id}"], #sub-${id}`).first().click().catch(async () => { await page.locator('[role=tab]', { hasText: id }).first().click(); }); await page.waitForTimeout(500); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init });
  const ov = () => page.locator('.overlay').last();
  // 1. Intrants › Fournisseurs
  await page.click('#tab-intrants'); await page.waitForTimeout(600);
  const tabF = page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first();
  ok('1. onglet « Fournisseurs » : pastille (1 document à renouveler)', /1/.test(await txt(tabF)), await txt(tabF));
  await tabF.click(); await page.waitForTimeout(600);
  const v = page.locator('[data-fd-vue="intrants"]');
  ok('1. documents à renouveler : le certificat bio de Sofralab, expiré', (await page.locator('[data-fd-a-traiter="1"]').count()) === 1 && /Sofralab/.test(await txt(page.locator('[data-fd-a-traiter]'))) && (await page.locator('[data-fd-a-traiter] [data-fd-etat="expire"]').count()) === 1);
  ok('1. résumé par fournisseur : Sofralab « 1 expiré », IOC en règle', (await page.locator('[data-fd-resume="fo14"][data-fd-resume-etat="expire"]').count()) === 1 && (await page.locator('[data-fd-resume="fo16"][data-fd-resume-etat="valide"]').count()) === 1 && (await v.locator('tbody tr').count()) >= 5);
  await page.screenshot({ path: SC + '/shots/t224-1-fournisseurs.png' });
  // 2. fiche du fournisseur, nouveau document
  await page.locator('[data-fd-fiche-ouvrir="fo14"]').click(); await page.waitForTimeout(600);
  let fiche = page.locator('[data-fd-fiche="fo14"]');
  ok('2. fiche de Sofralab : deux documents (certificat bio expiré, ISO 22000 valable), produits du fournisseur', (await fiche.locator('[data-fd-doc]').count()) === 2 && (await fiche.locator('[data-fd-etat="expire"]').count()) === 1 && (await fiche.locator('[data-fd-etat="valide"]').count()) === 1 && /Métabisulfite/.test(await txt(fiche)));
  await page.locator('[data-fd-doc-nouveau]').click(); await page.waitForTimeout(500); let f = ov();
  await valider(f); await page.waitForTimeout(500);
  ok('2. nouveau document sans type : refus sous le champ, formulaire gardé', /type de document/i.test(await txt(f.locator('[data-champ="type"]'))) && (await page.locator('[data-fd-doc-form]').count()) === 1, await txt(f.locator('[data-champ="type"]')));
  await f.locator('[data-fd-type]').fill('Certificat bio (UE 2018/848)'); /* 0.150.0-alpha.1 : type choisi ou saisi */ await f.locator('[data-fd-organisme]').fill('Ecocert'); await f.locator('[data-fd-numero]').fill('FR-BIO-01.000-0000008.2026.001');
  await f.locator('[data-fd-debut]').fill('2026-07-01'); await f.locator('[data-fd-fin]').fill('2026-06-01'); await valider(f); await page.waitForTimeout(500);
  ok('2. fin avant le début : refus sous le champ', /avant le début/.test(await txt(f.locator('[data-champ="fin"]'))), await txt(f.locator('[data-champ="fin"]')));
  await f.locator('[data-fd-fin]').fill('2027-06-30'); await f.locator('[data-fd-portee-choix="produits"]').check(); await page.waitForTimeout(200); await valider(f); await page.waitForTimeout(500);
  ok('2. « certains produits » sans produit coché : refus sous le champ', /au moins un produit/.test(await txt(f.locator('[data-champ="produitIds"]'))), await txt(f.locator('[data-champ="produitIds"]')));
  await f.locator('[data-fd-portee-choix="tous"]').check(); await valider(f); await page.waitForTimeout(800);
  let d = await db(page);
  ok('2. certificat renouvelé enregistré : l’ancien est « remplacé », plus rien à renouveler, pastille retirée', d.fournisseursDocs.length === 7 && (await fiche.locator('[data-fd-doc]', { hasText: 'remplacé' }).count()) === 1 && (await page.locator('[data-fd-a-traiter]').count()) === 0 && !/\d/.test(await txt(tabF)), await txt(tabF));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 3. dépôt groupé (texte fictif)
  await page.locator('[data-fd-depot-ouvrir]').click(); await page.waitForTimeout(500);
  const texte = 'ATTESTATION\nLa société Compas atteste que ses produits ne contiennent pas d’organismes génétiquement modifiés (OGM).\nN° de l’attestation : ATT-OGM-2026-07\nValable du 01/01/2026 au 31/12/2026\n';
  await page.locator('[data-fd-depot] input[type=file]').setInputFiles({ name: 'attestation-ogm.txt', mimeType: 'text/plain', buffer: Buffer.from(texte, 'utf8') }); await page.waitForTimeout(1500);
  const lg = page.locator('[data-fd-depot-ligne="0"]');
  ok('3. dépôt : le fichier est lu (fournisseur Compas, attestation non-OGM, n°, dates)', (await lg.count()) === 1 && (await lg.locator('[data-fd-depot-fournisseur]').inputValue()) === 'fo17' && (await lg.locator('[data-fd-depot-type]').inputValue()) === 'Attestation non-OGM'
    && (await lg.locator('[data-fd-depot-numero]').inputValue()) === 'ATT-OGM-2026-07' && (await lg.locator('[data-fd-depot-fin]').inputValue()) === '2026-12-31', await txt(lg));
  await page.locator('[data-fd-depot-enregistrer]').click(); await page.waitForTimeout(1500);
  d = await db(page); const nd = d.fournisseursDocs.find((x) => x.type === 'ogm');
  ok('3. … enregistré avec son fichier joint', nd && nd.fournisseurId === 'fo17' && d.docs.some((x) => x.cible && x.cible.type === 'fournisseurDoc' && x.cible.id === nd.id) && (await page.locator('[data-fd-depot]').count()) === 0);
  // 4. fiche de synthèse
  await page.locator('[data-fd-synthese-ouvrir]').click(); await page.waitForTimeout(600);
  const s = page.locator('[data-fd-synthese="intrants"]');
  ok('4. fiche de synthèse : fournisseurs × documents, état et date', /Sofralab/.test(await txt(s)) && /Certificat bio/i.test(await txt(s)) && /Attestation non-OGM/i.test(await txt(s)) && /Sofralab.*en cours de validité/.test(await txt(s)) && /31\/12\/2026/.test(await txt(s)), (await txt(s)).slice(0, 300));
  await page.screenshot({ path: SC + '/shots/t224-2-synthese.png' }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 5. fiche d'un produit (IOC : certificat bio + liste bio pour l'enzyme)
  await page.locator('[role=tab]', { hasText: 'Produits & règles' }).first().click(); await page.waitForTimeout(500);
  await page.locator('tr', { hasText: 'Enzyme pectolytique' }).first().locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(600);
  ok('5. fiche du produit : documents de son fournisseur qui le couvrent (2)', (await page.locator('[data-fd-docs-produit="pr43"] [data-fd-doc-produit]').count()) === 2, await txt(page.locator('[data-fd-docs-produit]')));
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 6. alerte bio à la saisie : sulfitage (Sofralab) dans une cuve de lot bio — l'ancien certificat a été renouvelé : on le retire d'abord
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.fournisseursDocs = d.fournisseursDocs.filter((x) => !(x.fournisseurId === 'fo14' && x.type === 'bio_ue' && x.fin === '2027-06-30')); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
  const cuve = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const p = Object.values(R.portions).find((x) => x.vol > 1 && (d.lots.find((l) => l.id === x.lotId) || {}).qualif === 'bio'); return p ? (d.contenants.find((c) => c.id === p.contenantId) || {}).nom : ''; });
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator('[data-nouvelle-op-panneau] [data-op-choix="sulfitage"]').first().click(); await page.waitForTimeout(700); f = ov();
  const inp = f.locator('[data-champ="portionId"] input').first(); await inp.click(); await inp.fill(cuve); await page.waitForTimeout(250); await inp.locator('xpath=..').locator('[role=option]').first().click(); await page.waitForTimeout(400);
  await f.locator('button', { hasText: 'Ajouter un intrant' }).click(); await page.waitForTimeout(250); const l = f.locator('[data-ligne-intrant="0"]');
  await pick(page, l.locator('input[aria-label="Fournisseur"]'), 'En stock', 'En stock'); await page.waitForTimeout(250); await pick(page, l.locator('input[aria-label="Produit"]'), 'Métabisulfite', 'Métabisulfite'); await page.waitForTimeout(600);
  ok('6. sulfitage d’un lot bio avec un produit de Sofralab : alerte « certificat bio expiré » (jamais un refus)', (await f.locator('[data-fd-alerte-bio="1"]').count()) === 1 && /expiré le 30\/06\/2026/.test(await txt(f.locator('[data-fd-alerte-bio]'))), [cuve, await txt(f.locator('[data-fd-alerte-bio]'))]);
  await page.screenshot({ path: SC + '/shots/t224-3-alerte-bio.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); for (let i = 0; i < 3 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 7. Hygiène › Fournisseurs (liste à part) et Équipements › Fournisseurs
  await page.click('#tab-hygiene'); await page.waitForTimeout(600);
  const tH = page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first();
  ok('7. Hygiène : onglet « Fournisseurs » avec pastille (attestation qui expire bientôt)', /1/.test(await txt(tH)), await txt(tH));
  await tH.click(); await page.waitForTimeout(600);
  const vh = page.locator('[data-fd-vue="hygiene"]');
  ok('7. fournisseur tapé sur la soude repris dans la liste, document « expire bientôt »', /Hygiène du Chai \(fictif\)/.test(await txt(vh)) && (await page.locator('[data-fd-a-traiter] [data-fd-etat="bientot"]').count()) === 1 && !/Sofralab/.test(await txt(vh)));
  await page.locator('[data-fd-vue="hygiene"] [data-fd-nouveau]').click(); await page.waitForTimeout(500); f = ov();
  await f.locator('input[aria-label="Nom du fournisseur"]').fill('hygiène du chai (FICTIF)'); await valider(f); await page.waitForTimeout(500);
  ok('7. nouveau fournisseur au même nom (casse, accents) : refus sous le champ', /existe déjà/.test(await txt(f.locator('[data-champ="nom"]'))));
  await f.locator('input[aria-label="Nom du fournisseur"]').fill('Détergents de l’Est (fictif)'); await valider(f); await page.waitForTimeout(600);
  d = await db(page); ok('7. … autre nom : ajouté à la liste de l’hygiène seulement', d.fournisseursHygiene.length === 2 && d.fournisseurs.length === 5);
  await page.click('#tab-equipements'); await page.waitForTimeout(600); await page.locator('[role=tab]', { hasText: 'Fournisseurs' }).first().click(); await page.waitForTimeout(600);
  ok('7. Équipements › Fournisseurs : le fournisseur de maintenance et son enregistrement NSF (sans date de fin)', /Lubrifiants de Champagne/.test(await txt(page.locator('[data-fd-vue="maintenance"]'))) && (await page.locator('[data-fd-resume-etat="sansDate"]').count()) === 1);
  // 8. Paramètres › Listes : types de documents, type ajouté proposé dans le formulaire
  await page.click('#tab-params'); await page.waitForTimeout(500); await page.locator('[data-params-item="listes"]').first().click(); await page.waitForTimeout(600);
  const carte = page.locator('[data-hyg-liste="fdTypes"]');
  ok('8. Paramètres › Listes : « Types de documents des fournisseurs » (types relevés, utilisations)', (await carte.count()) === 1 && /Certificat bio \(UE 2018\/848\)/.test(await txt(carte)));
  await carte.locator('input[aria-label^="Ajouter à"]').fill('Charte qualité du fournisseur'); await carte.locator('button', { hasText: 'Ajouter' }).last().click(); await page.waitForTimeout(500);
  d = await db(page); ok('8. … type ajouté (gardé dans la base)', (d.lists.fdTypes || []).some((x) => x.label === 'Charte qualité du fournisseur'));
  ok('aucune erreur de page', !errors.length, errors);
  await browser.close();
}
{ // 9. anglais au téléphone
  const { browser, page, errors } = await open({ mobile: true, init: init + "localStorage.setItem('oenotrack-langue','en');" });
  await page.click('#tab-intrants'); await page.waitForTimeout(700); await page.locator('[role=tab]', { hasText: 'Suppliers' }).first().click(); await page.waitForTimeout(700);
  const t9 = await txt(page.locator('[data-fd-vue="intrants"]'));
  ok('9. anglais au téléphone : documents à renouveler, fiche de synthèse, dépôt traduits, page pas plus large que l’écran', /Documents to renew/.test(await txt(page.locator('[data-fd-a-traiter]'))) && /Summary sheet/.test(t9) && /Drop documents/.test(t9)
    && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), t9.slice(0, 300));
  await page.screenshot({ path: SC + '/shots/t224-4-anglais.png' });
  ok('9. aucune erreur de page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
