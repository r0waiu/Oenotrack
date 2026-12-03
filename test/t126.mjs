// 0.63.0-alpha.1 : aperçu en direct sur un exemple fictif réglable (base vide), modèles de codification de l'exploitation (import d'un
// fichier fictif, proposé à un stade, chargé, revue de tout le modèle, export), option Champagne rosé du Vignoble ; anglais, téléphone.
// Données fictives (le modèle réel de l'exploitation reste hors du dépôt).
import { open, vignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const FIC = `${SC}/modele-codification-fictif.json`;
fs.writeFileSync(FIC, JSON.stringify({ format: 'oenotrack-modele-codification', version: 1, modele: { nom: 'Maison fictive t126', desc: 'Modèle fictif',
  tables: [{ cle: 'cuv', nom: 'Cuvées fictives', source: 'libre', lignes: [{ libelle: 'Tradition', code: 'TR' }] }, { cle: 'cep', nom: 'Cépages fictifs', source: 'cepagesCuvee', par: { Chardonnay: 'CH', Meunier: 'MN', 'Pinot noir': 'PN', 'Chardonnay+Meunier': 'CM' } }],
  regles: [{ stade: 'marc', unicite: 'aucune', exemple: '12', note: 'N° du marc.', briques: [{ type: 'variable', variable: 'marc' }] },
    { stade: 'cuve', exemple: 'CMTN26C-1', note: 'Cuvée + tailles.', briques: [{ type: 'variable', nom: 'cep', variable: 'cepagesCuvee', rendu: 'table', tableId: '@cep', seuil: 10 }, { type: 'variable', variable: 'taillesCouleur', rendu: 'court', seuil: 10 }, { type: 'millesime', nom: 'mil', chiffres: 2, ordre: 'majoritaire', sep: '/', seuil: 10 }, { type: 'sep', valeur: '-' }, { type: 'compteur', chiffres: 1, raz: 'campagne', razParties: ['cep', 'mil'] }] },
    { stade: 'assemblage', exemple: 'L126TR', briques: [{ type: 'texte', valeur: 'L1' }, { type: 'millesime', chiffres: 2, mode: 'dernier' }, { type: 'choix', tableId: '@cuv' }] }] } }));

{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last();
  // base vide
  await page.evaluate(() => { const d = emptyDb(); d.settings.personnalisation = { mode: 'basique', reponses: {}, le: new Date().toISOString() }; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  await page.getByRole('tab', { name: 'Règles par stade' }).click(); await page.waitForTimeout(200);
  await page.locator('[data-codif-choix-stade="cuve"]').click(); await page.waitForTimeout(200);
  await page.getByRole('button', { name: '＋ Nouvelle règle' }).click(); await page.waitForTimeout(250);
  await page.locator('[data-codif-ajouter="variable"]').click(); await page.waitForTimeout(150);
  const ed = page.locator('[data-codif-brique-ed]').last(); await ed.getByLabel('Donnée du lot').selectOption('cepages'); await page.waitForTimeout(150);
  await page.locator('[data-codif-ajouter="millesime"]').click(); await page.waitForTimeout(150);
  const ap = page.locator('[data-codif-apercu]');
  ok('Base vide : l’aperçu en direct part d’un « Exemple fictif » réglable (aucun lot), code calculé', (await ap.getByLabel('Exemple de l’aperçu').inputValue()) === 'fictif' && (await page.locator('[data-codif-fictif]').count()) === 1 && /Chardonnay/.test(await txt(page.locator('[data-codif-resultat]'))), await txt(page.locator('[data-codif-resultat]')));
  await page.getByLabel('Meunier : % de cuvée').fill('60'); await page.getByLabel('Chardonnay : % de cuvée').fill('40'); await page.getByLabel('Millésime 1', { exact: true }).fill('2023'); await page.waitForTimeout(250);
  const res = await txt(page.locator('[data-codif-resultat]'));
  ok('… exemple réglé (Meunier 60 %, Chardonnay 40 %, 2023) : le code suit aussitôt', /Meunier/.test(res) && /Chardonnay/.test(res) && /23/.test(res), res);
  await page.screenshot({ path: `${SC}/shots/t126-fictif.png` });
  await page.getByRole('button', { name: 'Annuler' }).last().click().catch(() => {}); await page.waitForTimeout(200);
  // modèles de l'exploitation
  await page.getByRole('tab', { name: /Assistant IA & modèles/ }).click(); await page.waitForTimeout(300);
  ok('Onglet de l’assistant : section « Modèles de l’exploitation » (vide au départ)', (await page.locator('[data-codif-modeles-expl]').count()) === 1 && /Aucun modèle/.test(await txt(page.locator('[data-codif-modeles-expl]'))));
  await page.locator('[data-codif-modele-fichier]').setInputFiles(FIC); await page.waitForTimeout(600);
  let d = await db();
  ok('… import d’un fichier de modèle : gardé dans la base, carte avec ses stades', (d.codifModelesExpl || []).length === 1 && d.codifModelesExpl[0].nom === 'Maison fictive t126' && (await page.locator('[data-codif-modele-expl-carte]').count()) === 1);
  await page.getByRole('tab', { name: 'Règles par stade' }).click(); await page.waitForTimeout(200);
  await page.locator('[data-codif-choix-stade="cuve"]').click(); await page.waitForTimeout(200);
  await page.locator('[data-codif-modeles-ouvrir]').click(); await page.waitForTimeout(300);
  ok('« D’après un modèle » : groupe « Modèles de l’exploitation » en tête, avec le modèle importé et son exemple', (await page.locator('[data-codif-modeles-groupe="expl"]').count()) === 1 && /Maison fictive t126/.test(await txt(page.locator('[data-codif-modeles-groupe="expl"]'))) && /CMTN26C-1/.test(await txt(page.locator('[data-codif-modeles-groupe="expl"]'))));
  await page.locator('[data-codif-modeles-groupe="expl"] [data-codif-modele-ok]').first().click(); await page.waitForTimeout(400);
  d = await db();
  ok('… modèle chargé dans l’atelier : table des cépages créée, aperçu fictif calculé', d.codifTables.some((t) => t.nom === 'Cépages fictifs') && (await page.locator('[data-codif-editeur]').count()) === 1 && /\d\d-1$/.test(await txt(page.locator('[data-codif-resultat]'))), await txt(page.locator('[data-codif-resultat]')));
  await page.getByLabel('Meunier : % de cuvée').fill('70'); await page.getByLabel('Chardonnay : % de cuvée').fill(''); for (const l of await page.getByLabel(/ : % de cuvée$/).all()) { if (!/^Meunier/.test(await l.getAttribute('aria-label') || '')) await l.fill(''); } // 0.69.0-alpha.1 : l'exemple fictif propose deux cépages du Vignoble await page.getByLabel('Pinot noir : % de tailles').fill('30'); await page.getByLabel('Millésime 1', { exact: true }).fill('2026'); await page.waitForTimeout(250);
  ok('… cuvée de Meunier + tailles de Pinot noir → MNTN26-1', (await txt(page.locator('[data-codif-resultat]'))) === 'MNTN26-1', await txt(page.locator('[data-codif-resultat]')));
  await page.getByRole('button', { name: 'Annuler' }).last().click().catch(() => {}); await page.waitForTimeout(200);
  await page.getByRole('tab', { name: /Assistant IA & modèles/ }).click(); await page.waitForTimeout(300);
  await page.locator('[data-codif-modele-expl-revue]').first().click(); await page.waitForTimeout(400);
  ok('« Voir les règles proposées » : revue stade par stade de tout le modèle (3 règles)', (await page.locator('[data-codif-revue]').count()) === 1 && (await page.locator('[data-codif-prop]').count()) === 3);
  await page.locator('[data-codif-revue-tout]').click(); await page.getByLabel('Date d’effet des règles acceptées').fill('2026-08-01'); await page.locator('[data-codif-revue-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db();
  ok('… règles enregistrées d’après le modèle (trace du modèle)', ['marc', 'cuve', 'assemblage'].every((s) => (d.codifRegles || []).some((r) => r.id === s && r.versions.some((v) => String(v.modele || '').startsWith('expl:')))));
  // Champagne rosé
  await page.locator('[data-params-item="profil"]').click(); await page.waitForTimeout(400);
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); profilEnregistrer(b, { region: 'champagne', types: ['effervescent'], typesAuto: false }, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); });
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="profil"]').click(); await page.waitForTimeout(400);
  await vignoble(page, 'Appellations');
  ok('Vignoble › Appellations (Champagne) : option « Champagne rosé »', (await page.locator('[data-champagne-rose]').count()) === 1);
  await page.locator('[data-champagne-rose] label').first().click(); await page.waitForTimeout(400);
  d = await db(); const op = (id) => d.lists.operations.find((o) => o.id === id);
  ok('… cochée : pigeage, saignée, écoulage proposés ; aucune appellation ajoutée', d.settings.profilViticole.champagneRose === true && !op('pigeage').masque && !op('saignee').masque && !op('ecoulage').masque && !(d.lists.appellations || []).some((a) => /coteaux champenois/i.test(a.label)));
  await page.click('#tab-pressoir'); await page.waitForTimeout(400);
  ok('… Pressoir : sous-onglet « Encuvage & écoulage » affiché', /Encuvage/.test(await txt(page.locator('[data-pressoir] [role=tablist]').first())));
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais, téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  await page.getByRole('tab', { name: /AI assistant & templates|Assistant IA & modèles/ }).click().catch(() => {}); await page.waitForTimeout(300);
  const t = await txt(page.locator('[data-codif-modeles-expl]'));
  ok('anglais, téléphone : section des modèles traduite, sans débordement', /Estate templates/.test(t) && /Import a template/.test(t) && (await largeur(page)) <= 390, t.slice(0, 200));
  ok('anglais : aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t126)');
process.exitCode = ko ? 1 : 0;
