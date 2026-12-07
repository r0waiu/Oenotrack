// 0.84.0-alpha.1 : lecture des fiches techniques et des FDS — rubrique « Sécurité (FDS) » de l'intrant (formulaire, fiche récapitulative),
// dépôt groupé de la FT et de la FDS d'un nouvel intrant (réunies, sorte de produit, produit créé avec sa sécurité et sa dose maximale),
// FT et FDS d'un produit d'hygiène lues ensemble (concentration de la FT, protections selon les cas), anglais, téléphone.
// Textes de documents entièrement fictifs (test/fixtures/fiches-produits/textes-fictifs.json), jeu d'exemple ; aucun service d'IA.
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
const DIR = path.dirname(new URL(import.meta.url).pathname); const TX = JSON.parse(fs.readFileSync(path.join(DIR, 'fixtures', 'fiches-produits', 'textes-fictifs.json'), 'utf8'));
const TMP = path.join(SC, 't151'); fs.mkdirSync(TMP, { recursive: true });
const ecrire = (nom, t) => { const f = path.join(TMP, nom); fs.writeFileSync(f, t); return f; };
const fSoFt = ecrire('FT sorbate fictif.txt', TX.sorbateFt); const fSoFds = ecrire('FDS sorbate fictif.txt', TX.sorbateFds);
const fChFt = ecrire('FT chloronet fictif.txt', TX.chloreFt); const fChFds = ecrire('FDS chloronet fictif.txt', TX.chloreFds);
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };

{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const top = () => page.locator('.overlay').last();
  const onglet = async (tab, nom) => { await page.click(tab); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: nom }).first().click(); await page.waitForTimeout(400); };
  // 1. formulaire d'un intrant : rubrique « Sécurité (FDS) », forme et conditionnement
  await onglet('#tab-intrants', /Produits & règles/);
  await page.getByRole('button', { name: /＋ Nouveau produit/ }).first().click(); await page.waitForTimeout(400);
  await top().locator('label:has-text("Nom") input').first().fill('Tanin fictif sécurité (t151)');
  ok('Formulaire : rubrique « Sécurité (FDS) » repliée, compteur 0 / 9', (await top().locator('[data-produit-securite]').count()) === 1 && /0 \/ 9/.test(await top().locator('[data-produit-securite] > button').innerText()));
  await top().locator('[data-produit-securite] > button').click(); await page.waitForTimeout(200);
  await top().locator('[data-produit-securite] label:has-text("Mention d’avertissement") select').selectOption('attention');
  await top().locator('[data-produit-pictos] button[title^="SGH07"]').click();
  await top().locator('[data-produit-securite] label:has-text("phrases H") textarea').fill('H319 Provoque une sévère irritation des yeux.');
  await top().locator('[data-produit-epi] button', { hasText: /Gants/ }).first().click();
  await top().locator('[data-produit-securite] label:has-text("Protections selon les conditions") textarea').fill('Masque : en cas de poussières');
  await top().locator('[data-produit-securite] label:has-text("Premiers secours") textarea').fill('Yeux : rincer à l’eau.');
  await top().locator('[data-produit-securite] label:has-text("Numéro d’appel d’urgence") input').fill('ORFILA 01 45 42 59 59');
  ok('… compteur mis à jour (7 / 9) ; pictogramme et protection pressés', /7 \/ 9/.test(await top().locator('[data-produit-securite] > button').innerText()) && (await top().locator('[data-produit-pictos] button[aria-pressed="true"]').count()) === 1 && (await top().locator('[data-produit-epi] button[aria-pressed="true"]').count()) === 1);
  await top().locator('[data-produit-infos] > button').click(); await page.waitForTimeout(200);
  await top().locator('[data-produit-infos] label:has-text("Forme") select').selectOption('poudre');
  await top().locator('[data-produit-infos] label:has-text("Conditionnement") input').fill('sac de 1 kg');
  await top().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  let d = await db(); const ta = d.produits.find((p) => /Tanin fictif sécurité/i.test(p.nom));
  ok('Intrant enregistré avec sa sécurité, sa forme et son conditionnement', ta && ta.mention === 'attention' && ta.pictos.join() === 'SGH07' && ta.epi.join() === 'gants' && ta.epiConditions === 'Masque : en cas de poussières' && /ORFILA/.test(ta.urgence) && ta.forme === 'poudre' && ta.conditionnement === 'sac de 1 kg', ta);
  // 2. dépôt groupé : FT et FDS d'un nouvel intrant
  await onglet('#tab-intrants', /Fiches FT & FDS/);
  await page.locator('input[aria-label="Fiches techniques et FDS à déposer"]').setInputFiles([fSoFt, fSoFds]);
  for (let i = 0; i < 60 && (await top().locator('[data-fiche-depot] select[aria-label^="Action"]').count()) < 2; i += 1) await page.waitForTimeout(250);
  const carte = (f) => top().locator(`[data-fiche-depot="${f}"]`);
  ok('Deux documents lus : FT et FDS', (await carte('FT sorbate fictif.txt').locator('select[aria-label^="Type de document"]').inputValue()) === 'ft' && (await carte('FDS sorbate fictif.txt').locator('select[aria-label^="Type de document"]').inputValue()) === 'fds');
  for (const f of ['FT sorbate fictif.txt', 'FDS sorbate fictif.txt']) { const inp = carte(f).locator('input[aria-label^="Produit — "]'); await inp.click(); await inp.fill('Nouveau produit'); await page.waitForTimeout(200); await top().locator('[role=option]', { hasText: /Nouveau produit/ }).first().click(); await page.waitForTimeout(300); }
  ok('Nouveau produit : nom lu, sorte « Produit œnologique (intrant) » devinée', (await carte('FT sorbate fictif.txt').locator('input[aria-label^="Nom du nouveau produit"]').inputValue()) === 'Sorbate Fictif' && (await carte('FT sorbate fictif.txt').locator('[data-fiche-domaine]').inputValue()) === 'oenologique');
  const infos = await carte('FT sorbate fictif.txt').locator('[data-fiche-infos]').innerText().catch(() => ''); const suite = await top().locator('[data-fiche-suite]').innerText().catch(() => '');
  ok('FT et FDS réunies : propositions sur la première (famille, dose maximale, sécurité de la FDS), l’autre renvoie à elle', /Famille/.test(infos) && /Dose maximale/.test(infos) && /Mention d’avertissement/i.test(infos) && /Protections selon les cas/.test(infos) && /Informations réunies avec « FT sorbate fictif\.txt »/.test(suite), [infos.slice(0, 500), suite]);
  await page.screenshot({ path: `${SC}/shots/t151-depot.png` });
  await top().locator('button', { hasText: /^Joindre 2 documents$/ }).click(); await page.waitForTimeout(900);
  d = await db(); const so = d.produits.find((p) => p.nom === 'Sorbate Fictif');
  ok('Intrant créé une seule fois avec sa famille, sa forme, son conditionnement et sa sécurité ; deux documents joints', so && d.produits.filter((p) => p.nom === 'Sorbate Fictif').length === 1 && so.famille === 'conservateur' && so.forme === 'poudre' && /sac de 1 kg/.test(so.conditionnement) && so.mention === 'attention' && so.epi.join() === 'lunettes' && /poussières/.test(so.epiConditions) && d.docs.filter((x) => x.cible.type === 'produit' && x.cible.id === so.id).length === 2, so);
  ok('… dose maximale de la FT reportée sur ses règles, « à vérifier »', !!so && d.regles.some((r) => r.produitId === so.id && r.doseMax === 26.8 && r.aVerifier));
  // 3. produit d'hygiène : FT et FDS lues ensemble
  await onglet('#tab-hygiene', /Produits d’hygiène/);
  await page.locator('input[aria-label="Fiche technique et fiche de données de sécurité"]').setInputFiles([fChFt, fChFds]);
  await top().locator('h2', { hasText: 'Nouveau produit d’hygiène' }).waitFor({ timeout: 60000 }); await page.waitForTimeout(400);
  const val = async (sel) => top().locator(sel).first().inputValue();
  ok('Hygiène : nom de la FDS, concentration de la FT (1 à 3 %), protections systématiques cochées et protection « selon les cas » notée', (await val('label:has-text("Nom du produit") input')) === 'CHLORONET FICTIF' && (await val('input[aria-label="Concentration minimale"]')) === '1' && (await val('input[aria-label="Concentration maximale"]')) === '3' && /ventilation insuffisante/.test(await val('textarea[data-hyg-epi-conditions]')) && (await top().locator('[role=group][aria-label="Protections individuelles"] button[aria-pressed="true"]').count()) >= 2);
  ok('… deux documents en attente (FT et FDS)', (await top().locator('[data-docs-attente] li').count()) === 2);
  await top().locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700);
  d = await db(); const h = d.produitsHygiene.find((p) => /Chloronet/i.test(p.nom));
  ok('Produit d’hygiène créé : protections selon les cas, FT et FDS jointes', h && /ventilation insuffisante/.test(h.epiConditions) && d.docs.filter((x) => x.cible.type === 'produitHygiene' && x.cible.id === h.id).length === 2 && (await top().innerText()).includes('ventilation insuffisante'), h);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('aucune erreur de page', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
// 4. anglais, téléphone : rubrique « Safety (SDS) », aucune page plus large que l'écran
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, locale: 'en-US' });
  await page.click('#tab-intrants'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Products/ }).first().click(); await page.waitForTimeout(400);
  await page.getByRole('button', { name: /＋ New product/ }).first().click(); await page.waitForTimeout(400);
  const t = await page.locator('.overlay').last().innerText();
  ok('Anglais : « Safety (SDS) » dans le formulaire de l’intrant', /Safety \(SDS\)/.test(t), t.slice(0, 300));
  await page.locator('.overlay').last().locator('[data-produit-securite] > button').click(); await page.waitForTimeout(200);
  ok('… rubrique dépliée : textes traduits, rien de plus large que l’écran', /Hazard statements \(H statements\)/.test(await page.locator('[data-produit-securite]').innerText()) && (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  await page.screenshot({ path: `${SC}/shots/t151-anglais.png` });
  ok('aucune erreur de page (anglais)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
process.exit(ko ? 1 : 0);
