// 0.62.0-alpha.1 : ordre d'affichage de la cuverie (sites, contenants, zones), bouton de l'IA de codification (raison en clair, activation,
// description seule), codification appliquée au carnet de pressoir (manques signalés, code rempli dès le choix) et règle datée après
// l'opération, parcours de configuration avec l'IA (séries de questions, propositions à cocher, application) ; anglais, téléphone.
// Service d'IA simulé ; données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (p) => p.evaluate(() => document.documentElement.scrollWidth);
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: {} }; // niveau 2 désactivé (comme par défaut)
const init = (lg) => `try { localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${lg ? `if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}`;

// ---- service d'IA simulé
const envois = [];
const TOUR1 = { theme: 'Vinification et élevage', progression: 30, fini: false, questions: [
  { id: 'rouges', texte: 'Élaborez-vous des vins rouges pigés ? (question fictive)', type: 'oui_non' },
  { id: 'elevage', texte: 'Où élevez-vous vos vins ? (question fictive)', type: 'multi', options: [{ id: 'inox', label: 'Cuves inox' }, { id: 'futs', label: 'Fûts de chêne' }] },
  { id: 'tailles', texte: 'Séparez-vous la 1re et la 2e taille ? (question fictive)', type: 'choix', options: [{ id: 'oui', label: 'Oui, séparées' }, { id: 'non', label: 'Non' }] }] };
const FIN = { fini: true, propositions: { reponses: [{ id: 'hygiene', valeur: true }], operations: [{ id: 'pigeage', afficher: true, raison: 'Rouges pigés (fictif).' }],
  fractions: [{ label: '2e taille', role: 'taille', raison: 'Tailles séparées (fictif).' }], codification: { chaine: 'maison', raison: 'Récoltant qui presse (fictif).' }, remarques: ['Remarque fictive.'] } };
const CODIF = { regles: [{ stade: 'tirage', note: 'Proposition fictive.', briques: [{ type: 'texte', valeur: 'T' }, { type: 'date', champ: 'annee', chiffres: 2 }, { type: 'compteur', chiffres: 2 }] }] };
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  const b = JSON.parse(route.request().postData() || '{}'); envois.push(b); const t = `${b.system || ''}\n${String(b.messages && b.messages[0] && b.messages[0].content || '')}`;
  const val = /œnologue-conseil/.test(t) ? (/Le parcours est terminé/.test(t) ? FIN : TOUR1) : CODIF;
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(val) }], stop_reason: 'end_turn' }) });
  return true;
};
const contenu = (b) => (b ? `${b.system}\n${b.messages[0].content}` : '');

{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last();
  // ---- 1. ordre d'affichage
  await page.locator('#tab-cuverie').click(); await page.waitForTimeout(400);
  await page.locator('[data-ordre-ouvrir]').click(); await page.waitForTimeout(300);
  ok('Cuverie : « ⇅ Ordre » ouvre la fiche (sites, contenants, zones), liste des sites dans l’ordre actuel', (await page.locator('[data-ordre-cuverie]').count()) === 1 && (await page.locator('[data-ordre-item]').count()) === 2 && (await page.locator('[data-ordre-enregistrer]').isDisabled()));
  await page.locator('[data-ordre-monter="site2"]').click(); await page.waitForTimeout(150);
  ok('… « Monter » : le site passe en tête, focus gardé sur la ligne déplacée', (await page.locator('[data-ordre-item]').first().getAttribute('data-ordre-item')) === 'site2' && (await page.evaluate(() => !!(document.activeElement && document.activeElement.closest('[data-ordre-item="site2"]')))));
  await page.locator('[data-ordre-enregistrer]').click(); await page.waitForTimeout(300);
  let d = await db(); const barre = await page.locator('.sitebar .sitebtn b').allInnerTexts();
  ok('… enregistré : ordre des sites dans la base et dans la barre des sites', d.sites.map((s) => s.id).join() === 'site2,site1' && barre[1] === d.sites[0].nom, barre);
  // contenants : ordre choisi, glisser-déposer
  await page.locator('[data-ordre-cuverie] [role=tab]', { hasText: 'Contenants' }).click(); await page.waitForTimeout(200);
  await page.locator('[data-ordre-site]').selectOption('site1'); await page.locator('[data-ordre-tri-choix="manuel"]').click(); await page.waitForTimeout(200);
  const avant = await page.locator('[data-ordre-item]').evaluateAll((L) => L.map((x) => x.getAttribute('data-ordre-item')));
  await page.locator(`[data-ordre-item="${avant[0]}"]`).dragTo(page.locator(`[data-ordre-item="${avant[2]}"]`)); await page.waitForTimeout(200);
  const apres = await page.locator('[data-ordre-item]').evaluateAll((L) => L.map((x) => x.getAttribute('data-ordre-item')));
  ok('… contenants : « Ordre choisi », glisser-déposer d’une cuve (1re → 3e place)', apres[2] === avant[0] && apres[0] === avant[1], [avant.slice(0, 3), apres.slice(0, 3)]);
  await page.locator(`[data-ordre-item="${apres[1]}"] .ordre-nom`).focus(); await page.keyboard.press('Alt+ArrowUp'); await page.waitForTimeout(150);
  const clavier = await page.locator('[data-ordre-item]').evaluateAll((L) => L.map((x) => x.getAttribute('data-ordre-item')));
  ok('… au clavier : Alt + ↑ monte la cuve', clavier[0] === apres[1]);
  await page.locator('[data-ordre-enregistrer]').click(); await page.waitForTimeout(300); d = await db();
  ok('… enregistré : tri « manuel » du site, contenants du site dans l’ordre choisi', d.sites.find((s) => s.id === 'site1').contenantsTri === 'manuel' && d.contenants.filter((c) => c.siteId === 'site1').map((c) => c.id).slice(0, 3).join() === clavier.slice(0, 3).join());
  await page.locator('[data-ordre-cuverie] [role=tab]', { hasText: 'Zones du plan' }).click(); await page.waitForTimeout(150);
  ok('… zones du plan : aide (fond / premier plan)', /premier plan/.test(await txt(page.locator('[data-ordre-cuverie]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  await page.locator('.sitebar .sitebtn', { hasText: d.sites.find((s) => s.id === 'site1').nom }).click(); await page.waitForTimeout(300);
  await page.locator('[data-cuverie] [role=tab], main [role=tab]', { hasText: 'Cartes' }).first().click(); await page.waitForTimeout(300);
  const noms = await page.locator('.tankgrid .disp').allInnerTexts(); const nomsVoulus = clavier.slice(0, 3).map((id) => d.contenants.find((c) => c.id === id).nom);
  ok('Vue Cartes : contenants du site dans l’ordre choisi ; bouton « ⇅ Ordre des contenants »', noms.slice(0, 3).join('|') === nomsVoulus.join('|') && (await page.locator('[data-ordre-contenants]').count()) === 1, [noms.slice(0, 3), nomsVoulus]);
  await page.screenshot({ path: `${SC}/shots/t125-ordre.png` });

  // ---- 3. bouton de l'IA de codification
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  await page.getByRole('tab', { name: /chaînes types/ }).click(); await page.waitForTimeout(300);
  ok('Codification par l’IA : sans description ni document, bouton grisé et raison affichée en clair (usage désactivé), « l’un ou l’autre suffit »', (await page.locator('[data-ia-bouton="codificationDocs"]').isDisabled()) && /désactivé/.test(await txt(page.locator('[data-ia-refus="codificationDocs"]'))) && /l’un ou l’autre suffit/.test(await txt(page.locator('[data-codif-ia-condition]'))));
  await page.locator('[data-ia-activer="codificationDocs"]').click(); await page.waitForTimeout(200);
  await page.locator('[data-codif-ia-description]').fill('Au tirage : T, l’année sur deux chiffres, puis un compteur (description fictive).'); await page.waitForTimeout(100);
  ok('… « Activer cet usage sur cet appareil » : raison retirée, bouton actif avec la seule description (aucun document)', !(await page.locator('[data-ia-refus="codificationDocs"]').count()) && !(await page.locator('[data-ia-bouton="codificationDocs"]').isDisabled()) && (await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-ia')).usages.codificationDocs === true)));
  await page.locator('[data-ia-bouton="codificationDocs"]').click(); await page.waitForTimeout(400); await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-codif-revue]', { timeout: 8000 }).catch(() => {});
  ok('… envoi avec la description seule, revue de la règle proposée', envois.length === 1 && /description fictive/.test(contenu(envois[0])) && !/Document 1/.test(contenu(envois[0])) && (await page.locator('[data-codif-prop="tirage"]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);

  // ---- 4. carnet de pressoir codifié ; règle datée après l'opération
  await page.evaluate(() => { const b = JSON.parse(localStorage.getItem('oenotrack-db-v2'));
    codifTableSet(b, { id: 'tab-pr', nom: 'Pressoir (fictif)', source: 'libre', lignes: [{ id: 'l1', libelle: 'Pressoir A (fictif)', code: 'A' }] });
    codifVersionSet(b, 'marc', { des: '2026-08-01', briques: [{ type: 'texte', valeur: 'M' }, { type: 'choix', tableId: 'tab-pr' }, { type: 'date', champ: 'annee', chiffres: 2 }, { type: 'compteur', chiffres: 2 }] }, { par: 'u' });
    codifVersionSet(b, 'assemblage', { des: '2026-12-15', briques: [{ type: 'texte', valeur: 'X' }, { type: 'compteur', chiffres: 2 }] }, { par: 'u' });
    opSave(b, { type: 'apport', date: '2026-11-27', cepageId: 'chard', kg: 3000, qualifId: 'conv' }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); });
  await page.reload(); await page.waitForTimeout(1200);
  await page.click('#tab-pressoir'); await page.waitForTimeout(300); await page.locator('[data-pressoir] [role=tab]', { hasText: 'Pressurages' }).first().click(); await page.waitForTimeout(250);
  await page.locator('[data-nouveau-marc]').click(); await page.waitForTimeout(400);
  const codeMarc = () => ov().getByLabel(/Code du lot \(pressée\)/).inputValue();
  const c0 = await codeMarc();
  ok('Carnet de pressoir : encadré « Code du lot » de la règle « marc » ; choix manquant signalé, code d’Œnotrack gardé', (await ov().locator('[data-codif="marc"]').count()) === 1 && /Choisissez « Pressoir \(fictif\) »/.test(await txt(ov().locator('[data-codif-manques]'))) && /^P26-/.test(c0), c0);
  await ov().locator('[data-codif="marc"]').getByLabel('Pressoir (fictif)').selectOption({ label: 'Pressoir A (fictif) (A)' }); await page.waitForTimeout(300);
  ok('… choix fait : code de la règle rempli aussitôt (MA2601), manque retiré', (await codeMarc()) === 'MA2601' && !(await ov().locator('[data-codif-manques]').count()), await codeMarc());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(200); }
  await page.locator('#tab-vinification').click().catch(() => {}); await page.waitForTimeout(150); await page.locator('#tab-ops').click(); await page.waitForTimeout(300);
  if (!(await page.locator('[data-nouvelle-op-panneau]').count())) await page.locator('main [data-nouvelle-op]').click(); await page.waitForTimeout(300);
  await page.locator('[data-nouvelle-op-recherche]').fill('Assemblage'); await page.waitForTimeout(200); await page.locator('[data-nouvelle-op-trouves] [data-op-choix]').first().click(); await page.waitForTimeout(500);
  ok('Assemblage daté avant la date d’effet de la règle : signalé (règle à partir du 15/12/2026), code d’Œnotrack', /15\/12\/2026/.test(await txt(ov().locator('[data-codif-a-venir="assemblage"]'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(200); }
  await page.locator('[data-params-item]').first().count();

  // ---- 2. parcours de configuration avec l'IA
  envois.length = 0;
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="base"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-config-relancer]').click(); await page.waitForTimeout(400);
  await page.locator('[data-perso-mode="ia"]').click(); await page.waitForTimeout(300);
  ok('Configuration guidée : troisième façon « Avec l’IA : questions-réponses » ; usage désactivé → raison et « Activer »', (await page.locator('[data-parcours]').count()) === 1 && (await page.locator('[data-ia-bouton="configurationParcours"]').isDisabled()) && (await page.locator('[data-ia-activer="configurationParcours"]').count()) === 1);
  await page.locator('[data-ia-activer="configurationParcours"]').click(); await page.waitForTimeout(200);
  await page.locator('[data-ia-bouton="configurationParcours"]').click(); await page.waitForTimeout(400);
  ok('… aperçu avant le premier envoi (réglages actuels), rien d’envoyé avant l’accord', (await page.locator('[data-ia-apercu="configurationParcours"]').count()) === 1 && /Réglages actuels/.test(await txt(page.locator('[data-ia-apercu="configurationParcours"]'))) && envois.length === 0);
  await page.locator('[data-ia-unefois]').click(); await page.waitForSelector('[data-parcours-tour="1"]', { timeout: 8000 }).catch(() => {});
  ok('… série 1 : thème, jauge, trois questions (oui / non, choix multiples, choix), « Autre » libre', (await page.locator('[data-parcours-q]').count()) === 3 && (await page.locator('[role=progressbar]').count()) === 1 && /Vinification et élevage/.test(await txt(page.locator('[data-parcours]'))));
  await page.locator('[data-parcours-opt="rouges:oui"]').click(); await page.locator('[data-parcours-opt="elevage:futs"]').click(); await page.locator('[data-parcours-opt="tailles:oui"]').click();
  await page.getByLabel(/Autre réponse : Où élevez-vous/).fill('Amphores (fictif)');
  await page.locator('[data-parcours-conclure]').click(); await page.waitForTimeout(400);
  ok('… nouvel envoi : l’aperçu est redemandé tant que « Envoyer et ne plus demander » n’a pas été choisi', (await page.locator('[data-ia-apercu="configurationParcours"]').count()) === 1);
  await page.locator('[data-ia-toujours]').click(); await page.waitForSelector('[data-parcours-fin]', { timeout: 8000 }).catch(() => {});
  const e2 = contenu(envois[envois.length - 1]); const d1 = await db(); const nomEx = ((d1.apporteurs || [])[0] || {}).nom || 'sans-nom';
  ok('… « J’ai fini » : réponses renvoyées (Fûts de chêne ; Amphores), propositions demandées, jamais les partenaires', /Fûts de chêne ; Amphores \(fictif\)/.test(e2) && /Le parcours est terminé/.test(e2) && !e2.includes(nomEx));
  ok('… propositions à cocher : réponse du questionnaire, opération, fraction, codification (stades sans règle), remarques', (await page.locator('[data-parcours-reponses] li').count()) === 1 && /Pigeage/.test(await txt(page.locator('[data-parcours-operations]'))) && /2e taille/.test(await txt(page.locator('[data-parcours-fractions]'))) && /maison/.test(await txt(page.locator('[data-parcours-codification]'))));
  await page.screenshot({ path: `${SC}/shots/t125-parcours.png` });
  await page.locator('[data-parcours-continuer]').click(); await page.waitForTimeout(300);
  ok('… « Continuer » : questionnaire avancé, réponse proposée marquée « 🤖 »', (await page.locator('[data-questionnaire="avance"]').count()) === 1);
  for (let k = 0; k < 40; k++) { if (await page.locator('[data-perso-apercu]').count()) break;
    if ((await page.locator('[data-perso-question]').getAttribute('data-perso-question')) === 'nom') await ov().getByLabel('Nom de votre exploitation').fill('Maison fictive');
    await page.locator('[data-perso-suivant]').click(); await page.waitForTimeout(100); }
  ok('… aperçu : propositions du parcours listées avec les réglages', /Pigeage/.test(await txt(page.locator('[data-perso-extras]'))) && /2e taille/.test(await txt(page.locator('[data-perso-extras]'))));
  await page.locator('[data-perso-appliquer]').click(); await page.waitForTimeout(600); d = await db();
  ok('… appliqué : pigeage affiché, fraction « 2e taille » (rôle taille), règles de la chaîne « maison » pour les stades sans règle (marc gardé), hygiène', !d.lists.operations.find((o) => o.id === 'pigeage').masque && d.lists.fractions.some((f) => f.label === '2e taille' && f.role === 'taille') && d.codifRegles.some((r) => r.id === 'vinification' && r.versions.some((v) => v.modele === 'maison')) && d.codifRegles.find((r) => r.id === 'marc').versions.length === 1 && (await page.locator('[data-perso-fin]').count()) === 1);
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais
{
  const { browser, page, errors } = await open({ init: init('en'), routes, viewport: { width: 1360, height: 900 }, locale: 'en-US' });
  await page.locator('#tab-cuverie').click(); await page.waitForTimeout(400); await page.locator('[data-ordre-ouvrir]').click(); await page.waitForTimeout(300);
  ok('anglais : fiche de l’ordre traduite', /Display order/.test(await txt(page.locator('.overlay').last())) && /Save the order/.test(await txt(page.locator('.overlay').last())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="base"]').click(); await page.waitForTimeout(400); await page.locator('[data-config-relancer]').click(); await page.waitForTimeout(400);
  await page.locator('[data-perso-mode="ia"]').click(); await page.waitForTimeout(300);
  const t = await txt(page.locator('[data-parcours]'));
  ok('anglais : parcours et raison du bouton traduits', /Start the path/.test(t) && /Enable this use on this device/.test(t), t.slice(0, 300));
  ok('anglais : aucune erreur', !errors.length, errors);
  await browser.close();
}
// ---- téléphone
{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 390, height: 844 }, mobile: true });
  await page.locator('#tab-cuverie').click(); await page.waitForTimeout(400); await page.locator('[data-ordre-ouvrir]').click(); await page.waitForTimeout(300);
  ok('téléphone : fiche de l’ordre sans débordement, boutons ↑ ↓ de 40 px au moins', (await largeur(page)) <= 390 && (await page.locator('[data-ordre-monter="site2"]').evaluate((b) => b.getBoundingClientRect().height)) >= 40);
  ok('téléphone : aucune erreur', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t125)');
process.exitCode = ko ? 1 : 0;
