// 0.59.0-alpha.1 : identifiants de la société (n° EVV, accise, n° de récoltant : même donnée que la DRM et les déclarations de tirage),
// n° interne des partenaires (proposé, unique, numérotation), codification des lots repensée (vue d'ensemble, assistant, modèles, atelier
// visuel : segments, glisser-déposer, palette, diagramme, élément « Selon… », table créée sur place), anglais, téléphone. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);

{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const ov = () => page.locator('.overlay').last();
  // ---- identité de la société : numéros du questionnaire (réglages de la DRM) affichés et modifiables
  await page.click('#tab-params'); await page.waitForTimeout(300);
  await page.locator('[data-params-item="entreprise"]').click(); await page.waitForTimeout(300);
  const zone = page.locator('[data-identifiants-societe]');
  ok('Identité de la société : n° EVV (CVI), n° d’accise et n° de récoltant (CIVC, Champagne) proposés', (await zone.count()) === 1 && (await zone.locator('[data-ident-societe]').count()) === 3);
  await zone.locator('[data-ident-societe="accise"]').fill('FR12'); await zone.locator('[data-ident-societe="accise"]').blur(); await page.waitForTimeout(300);
  ok('… n° d’accise invalide : message sous le champ, rien d’enregistré', /13 caractères/.test(await txt(zone)) && !((await db()).settings.drm || {}).accise);
  await zone.locator('[data-ident-societe="accise"]').fill('fr012345e6789'); await zone.locator('[data-ident-societe="accise"]').press('Enter'); await page.waitForTimeout(300);
  await zone.locator('[data-ident-societe="evv"]').fill('FR51EVV0001'); await zone.locator('[data-ident-societe="evv"]').blur(); await page.waitForTimeout(250);
  await zone.locator('[data-ident-societe="recoltant"]').fill('NM-122'); await zone.locator('[data-ident-societe="recoltant"]').blur(); await page.waitForTimeout(300);
  let d = await db();
  ok('… enregistrés dans les réglages de la DRM (accise en capitales) et des déclarations de tirage (code récoltant)', d.settings.drm.accise === 'FR012345E6789' && d.settings.drm.cvi === 'FR51EVV0001' && d.settings.drm.civc === 'NM-122' && d.settings.declarationTirage.codeRecoltant === 'NM-122', d.settings.drm);
  await page.screenshot({ path: `${SC}/shots/t122-societe.png` });
  // ---- partenaires : n° interne
  await page.locator('[data-params-item="apporteurs"]').click(); await page.waitForTimeout(300);
  ok('Partenaires : format du n° interne et numérotation des partenaires sans n°', (await page.locator('[data-partenaires-num]').count()) === 1 && /P001/.test(await txt(page.locator('[data-partenaires-num]'))) && (await page.locator('[data-partenaires-numeroter]').count()) === 1);
  await page.getByRole('button', { name: '＋ Partenaire' }).click(); await page.waitForTimeout(300);
  ok('… nouveau partenaire : n° interne P001 proposé, modifiable, à côté de l’identifiant officiel', (await ov().locator('[data-partenaire-num]').inputValue()) === 'P001' && (await ov().getByLabel('Identifiant du partenaire').count()) === 1);
  await ov().locator('input').first().fill('Domaine fictif 122'); await ov().getByRole('button', { name: 'Enregistrer', exact: true }).click(); await page.waitForTimeout(300);
  await page.getByRole('button', { name: '＋ Partenaire' }).click(); await page.waitForTimeout(300);
  await ov().locator('input').first().fill('Autre fictif 122'); await ov().locator('[data-partenaire-num]').fill('p001'); await ov().getByRole('button', { name: 'Enregistrer', exact: true }).click(); await page.waitForTimeout(300);
  ok('… n° déjà pris : enregistrement refusé, message sous le champ', (await page.locator('.overlay').count()) > 0 && /déjà celui de Domaine fictif 122/.test(await txt(ov())), await txt(ov()));
  await ov().getByRole('button', { name: 'Annuler' }).click(); await page.waitForTimeout(250);
  await page.locator('[data-partenaires-numeroter]').click(); await page.waitForTimeout(300);
  d = await db();
  ok('… partenaires existants numérotés (P002…), tous différents ; colonne « N° interne »', d.apporteurs.every((a) => /^P\d{3}$/.test(a.numInterne)) && new Set(d.apporteurs.map((a) => a.numInterne)).size === d.apporteurs.length && (await page.locator('[data-partenaires-numeroter]').count()) === 0 && /N° interne/i.test(await txt(page.locator('table').first())));
  // ---- codification : vue d'ensemble
  await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  ok('Codification : la vue d’ensemble s’ouvre d’abord — 8 regroupements, tous les stades, code d’Œnotrack sans règle', (await page.locator('[data-codif-ensemble]').count()) === 1 && (await page.locator('[data-codif-groupe]').count()) === 8 && (await page.locator('[data-codif-ensemble-stade]').count()) >= 17 && /Code d’Œnotrack/.test(await txt(page.locator('[data-codif-ensemble-stade="marc"]'))));
  await page.screenshot({ path: `${SC}/shots/t122-ensemble.png`, fullPage: true });
  // assistant (lots de moûts reçus) : n° interne du partenaire
  await page.locator('[data-codif-ensemble-stade="mout_recu"]').click(); await page.waitForTimeout(300);
  ok('… un clic ouvre le stade : quatre façons de commencer (assistant, modèle, nouvelle règle, IA — 0.60.0-alpha.1)', (await page.locator('[data-codif-stade="mout_recu"]').count()) === 1 && (await page.locator('[data-codif-commencer] button').count()) === 4);
  await page.locator('[data-codif-assistant-ouvrir]').click(); await page.waitForTimeout(300);
  const as = ov().locator('[data-codif-assistant]');
  await as.getByLabel('Par quoi le code commence-t-il ?').fill('M'); await as.locator('[data-codif-assistant-option="date:a2"]').click();
  await as.getByRole('checkbox', { name: /N° interne du partenaire/ }).check(); await as.locator('[data-codif-assistant-option="compteur:2"]').click(); await page.waitForTimeout(200);
  ok('Assistant : questions simples, exemple et règle en clair mis à jour en direct', /^M26/.test(await ov().locator('[data-codif-assistant-code]').innerText()) && /N° interne du partenaire/.test(await txt(ov().locator('[data-codif-assistant-apercu]'))), await ov().locator('[data-codif-assistant-code]').innerText());
  await ov().locator('[data-codif-assistant-ok]').click(); await page.waitForTimeout(400);
  ok('… « Utiliser cette règle » charge l’atelier (rien d’enregistré) : segments du code, règle en clair, diagramme', (await page.locator('[data-codif-editeur]').count()) === 1 && (await page.locator('[data-codif-segments] [data-codif-brique]').count()) >= 5 && (await page.locator('[data-codif-diagramme] [data-codif-noeud]').count()) >= 5 && !((await db()).codifRegles || []).some((r) => r.id === 'mout_recu' && (r.versions || []).some((v) => v.des === undefined)));
  await page.getByRole('button', { name: 'Enregistrer la règle' }).click(); await page.waitForTimeout(400);
  d = await db(); let rm = (d.codifRegles || []).find((r) => r.id === 'mout_recu'); const vm = rm && rm.versions[rm.versions.length - 1];
  ok('… règle enregistrée : n° interne du partenaire et compteur propre à chaque partenaire', !!vm && vm.briques.some((b) => b.variable === 'apporteurNum') && vm.briques.find((b) => b.type === 'compteur').razParties.join() === 'partenaire', vm && vm.briques);
  // modèle « Lettre selon la couleur » (Selon…) pour les assemblages
  await page.getByRole('tab', { name: 'Vue d’ensemble' }).click(); await page.waitForTimeout(300);
  ok('… vue d’ensemble : le stade réglé montre sa règle et un code d’exemple', /N° interne du partenaire/.test(await txt(page.locator('[data-codif-ensemble-stade="mout_recu"]'))));
  await page.locator('[data-codif-ensemble-stade="assemblage"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-codif-modeles-ouvrir]').click(); await page.waitForTimeout(300);
  ok('Modèles : proposés selon le stade (pas le n° de marc pour un assemblage)', (await ov().locator('[data-codif-modele]').count()) >= 4 && (await ov().locator('[data-codif-modele="marc"]').count()) === 0);
  await ov().locator('[data-codif-modele-ok="couleur-selon"]').click(); await page.waitForTimeout(400);
  const seg = page.locator('[data-codif-segments] [data-codif-brique]');
  ok('… « Selon… » : réglages des cas (si, sinon si, sinon) et branches du diagramme', (await page.locator('[data-codif-selon] [data-codif-cas]').count()) === 2 && (await page.locator('[data-codif-diagramme] [data-codif-branche]').count()) === 3 && /\[Selon : si Couleur du vin est égal à Blanc/.test(await txt(page.locator('[data-codif-phrase]'))));
  await page.locator('[data-codif-cas-ajouter]').click(); await page.waitForTimeout(200);
  const cas3 = page.locator('[data-codif-cas="2"]'); await cas3.getByLabel('Test de la condition').selectOption('parmi'); await page.waitForTimeout(150);
  await cas3.locator('[data-codif-valeurs]').getByRole('checkbox').first().check(); await cas3.getByLabel(/Ajouter un élément/).selectOption('texte'); await cas3.getByRole('button', { name: 'Ajouter l’élément' }).click(); await page.waitForTimeout(200);
  ok('… un cas ajouté (« est l’un de », valeurs à cocher), avec son élément', (await page.locator('[data-codif-selon] [data-codif-cas]').count()) === 3 && (await page.locator('[data-codif-diagramme] [data-codif-branche]').count()) === 4);
  // glisser-déposer : le compteur (dernier) passe en tête
  const avant = await seg.evaluateAll((L) => L.map((x) => x.querySelector('.text-xs').textContent));
  await seg.last().dragTo(seg.first()); await page.waitForTimeout(250);
  const apres = await seg.evaluateAll((L) => L.map((x) => x.querySelector('.text-xs').textContent));
  ok('Atelier : glisser-déposer déplace un élément (compteur en tête)', apres[0] === avant[avant.length - 1] && apres.length === avant.length, { avant, apres });
  // palette : choix dans une table créée sur place
  await page.locator('[data-codif-ajouter="choix"]').click(); await page.waitForTimeout(200);
  const ed = page.locator('[data-codif-brique-ed]');
  ok('… palette : « Choix dans une table » ajouté et sélectionné ; « ＋ Créer une table » et lien vers les tables', (await ed.count()) === 1 && (await ed.locator('[data-codif-table-creer]').count()) === 1 && (await ed.locator('[data-codif-tables-lien]').count()) === 1);
  await ed.locator('[data-codif-table-creer]').click(); await page.waitForTimeout(300);
  await ov().getByLabel('Nom de la table').fill('Cuvée 122'); await ov().getByRole('button', { name: '＋ Ligne' }).click(); await ov().getByLabel('Libellé').fill('Brut fictif'); await ov().getByLabel('Code', { exact: true }).fill('BF');
  await ov().getByRole('button', { name: 'Enregistrer la table' }).click(); await page.waitForTimeout(400);
  ok('… table créée dans une fiche puis reliée à l’élément', ((await db()).codifTables || []).some((t) => t.nom === 'Cuvée 122') && /Cuvée 122/.test(await page.locator('[data-codif-brique-ed] [data-codif-table-choix] select').evaluate((s) => s.options[s.selectedIndex].text)));
  // mise en forme et condition repliées
  ok('… mise en forme et condition repliées (sauf condition déjà posée)', (await ed.locator('[data-codif-forme]').evaluate((x) => x.open)) === false && (await ed.locator('[data-codif-cond]').evaluate((x) => x.open)) === false);
  await page.screenshot({ path: `${SC}/shots/t122-atelier.png`, fullPage: true });
  await page.getByLabel('Date d’effet', { exact: true }).fill('2026-01-01');
  await page.getByRole('button', { name: 'Enregistrer la règle' }).click(); await page.waitForTimeout(400);
  d = await db(); rm = (d.codifRegles || []).find((r) => r.id === 'assemblage'); const va = rm && rm.versions[0];
  ok('… règle enregistrée : compteur en tête, « Selon… » à trois cas, choix dans la table créée', !!va && va.briques[0].type === 'compteur' && va.briques.find((b) => b.type === 'selon').cas.length === 3 && va.briques.some((b) => b.type === 'choix' && d.codifTables.find((t) => t.id === b.tableId).nom === 'Cuvée 122'), va && va.briques.map((b) => b.type));
  ok('… versions listées avec la règle en clair', /\[Selon/.test(await txt(page.locator('[data-codif-stade="assemblage"]'))));
  // le lien « Voir les tables »
  await page.getByRole('button', { name: '＋ Nouvelle règle' }).click(); await page.waitForTimeout(250);
  await page.locator('[data-codif-segments] [data-codif-brique]').nth(3).click().catch(() => {}); await page.waitForTimeout(150);
  await page.locator('[data-codif-ajouter="choix"]').click(); await page.waitForTimeout(150); await page.locator('[data-codif-tables-lien]').first().click(); await page.waitForTimeout(300);
  ok('… « Voir les tables de correspondance » ouvre l’onglet des tables', (await page.locator('[data-codif-tables]').count()) === 1);
  ok('aucune erreur dans la page', errors.length === 0, errors);
  await browser.close();
}
{ // ---- anglais
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, locale: 'en-US' });
  await page.click('#tab-params'); await page.waitForTimeout(300);
  await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-codif-ensemble-stade="assemblage"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-codif-modeles-ouvrir]').click(); await page.waitForTimeout(300); await page.locator('[data-codif-modele-ok="couleur-selon"]').click(); await page.waitForTimeout(400);
  const t = await txt(page.locator('[data-codification]')); const ph = await txt(page.locator('[data-codif-phrase]'));
  ok('Anglais : vue, atelier, palette, règle en clair et diagramme traduits', /Rules by stage/.test(t) && /Depending on/.test(t) && /Add an element/i.test(t) && /\[Depending on: if Wine colou?r equals/.test(ph) && !/Ajouter un élément|Régler l’élément|Mise en forme|En clair/.test(t), t.slice(0, 400));
  await page.locator('[data-params-item="entreprise"]').click(); await page.waitForTimeout(300);
  ok('… identité de la société : identifiants traduits', /Excise number/i.test(await txt(page.locator('[data-identifiants-societe]'))), await txt(page.locator('[data-identifiants-societe]')));
  ok('… aucune erreur', errors.length === 0, errors);
  await browser.close();
}
{ // ---- téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  await page.click('#tab-params'); await page.waitForTimeout(300);
  await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  const l1 = await largeur(page);
  await page.locator('[data-codif-ensemble-stade="tirage"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-codif-modeles-ouvrir]').click(); await page.waitForTimeout(300); await page.locator('[data-codif-modele-ok="couleur-selon"]').click(); await page.waitForTimeout(400);
  const l2 = await largeur(page); await page.screenshot({ path: `${SC}/shots/t122-tel.png`, fullPage: true });
  await page.locator('[data-params-retour]').click().catch(() => {}); await page.waitForTimeout(200);
  await page.locator('[data-params-item="entreprise"]').click(); await page.waitForTimeout(300); const l3 = await largeur(page);
  ok('Téléphone : vue d’ensemble, atelier et identité de la société sans débordement (390 px)', l1 <= 391 && l2 <= 391 && l3 <= 391, { l1, l2, l3 });
  ok('… aucune erreur', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t122)');
process.exitCode = ko ? 1 : 0;
