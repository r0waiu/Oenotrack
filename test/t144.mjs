// 0.78.0-alpha.1 : Hygiène › Plan de nettoyage › « 🧩 Règles de fréquence » — atelier (nom, déclencheurs, conditions, délais), refus sous
// le champ, phrase en clair et typologie déduite ; règle choisie dans la fréquence d'une ligne, règle créée depuis une ligne ; changement de
// revendication selon la liste (arrivées qui comptent) ; règle utilisée renommée (les lignes suivent), suppression refusée, désactivation ;
// aperçu ; proposition de l'IA avec une règle à créer (revue, ligne liée, ajout) ; anglais ; téléphone. Service d'IA simulé, données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: {}, consentements: {} };
const init = (lg) => `try { window.print = () => {}; localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); ${lg ? `localStorage.setItem('oenotrack-langue', '${lg}');` : ''} } catch (e) {}`;
const envois = [];
const REP = { regles: [{ code: 'R1', nom: 'Cuves : 3 soutirages en automne (fictif)', declencheurs: [{ type: 'operations', ops: ['soutirage'], n: 3 }], conditions: [{ type: 'periode', du: '09-01', au: '11-30' }], retard: 2, nonConforme: 10 }],
  lignes: [{ zone: 'cuverie', libelle: 'Cuves après soutirages (fictif)', cible: { type: 'contenants', formes: ['cuve'] }, action: 'rincage', quand: [{ type: 'R1' }] },
    { zone: 'cuverie', libelle: 'Cuves avant remplissage (fictif)', cible: { type: 'contenants', formes: ['cuve'] }, action: 'desinfection', quand: [{ type: 'avantRemplissage', heures: 48 }, { type: 'changementRevendication', vers: ['bio'] }] }] };
const routes = async (route, u) => {
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  envois.push(JSON.parse(route.request().postData() || '{}'));
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(REP) }], stop_reason: 'end_turn' }) });
  return true;
};
const ov = (page) => page.locator('.overlay').last();
const allerPlan = async (page) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage|Cleaning plan/ }).first().click(); await page.waitForTimeout(400); };
const echap = async (page) => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };

{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await allerPlan(page);
  ok('plan : bouton « 🧩 Règles de fréquence »', (await page.locator('[data-regles-frequence-ouvrir]').count()) === 1);
  await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400);
  ok('fenêtre des règles : vide, aide', (await page.locator('[data-regles-frequence]').count()) === 1 && (await page.locator('[data-regle]').count()) === 0);
  await page.locator('[data-regle-nouvelle]').click(); await page.waitForTimeout(400); let f = ov(page);
  // nom vide → refus sous le champ
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  ok('atelier : nom vide refusé, message sous le champ', /Donnez un nom à la règle/.test(await txt(f.locator('[data-sheet-erreur], .champ-erreur'))));
  await f.locator('[data-regle-nom]').fill('Fûts : 2 soutirages (t144)');
  await f.locator('[data-regle-decl-choix="0"]').selectOption('operations'); await page.waitForTimeout(150);
  ok('… déclencheurs groupés par famille', (await f.locator('[data-regle-decl-choix="0"] optgroup').count()) === 5);
  await f.locator('[aria-label="Nombre d’opérations 1"]').fill('2');
  // opération proposée retirée → refus sur le champ des opérations
  await f.locator('[aria-label^="Retirer l’opération"]').first().click(); await page.waitForTimeout(100);
  ok('… opérations internes jamais proposées', (await f.locator('[aria-label="Ajouter une opération 1"] option[value="recalage_encuvage"]').count()) === 0 && (await f.locator('[aria-label="Ajouter une opération 1"] option[value="soutirage"]').count()) === 1);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
  ok('… opérations manquantes refusées sous le champ', /opération/i.test(await txt(f.locator('[data-sheet-erreur], .champ-erreur'))), await txt(f.locator('.champ-erreur, [data-sheet-erreur]')));
  await f.locator('[aria-label="Ajouter une opération 1"]').selectOption('soutirage'); await page.waitForTimeout(150);
  await f.locator('[data-regle-ajouter-decl="joursSemaine"]').click(); await page.waitForTimeout(150);
  await f.locator('[data-regle-decl="1"] button[aria-pressed]').nth(1).click(); // mardi
  await f.locator('[data-regle-ajouter-cond="periode"]').click(); await page.waitForTimeout(150);
  await f.locator('[aria-label="Début de la période 1 (mois)"]').selectOption('9');
  await f.locator('[aria-label="Fin de la période 1 (mois)"]').selectOption('11'); await f.locator('[aria-label="Fin de la période 1 (jour)"]').selectOption('30');
  const ph = await txt(f.locator('[data-regle-phrase]'));
  ok('… phrase en clair (opérations, jour, période) et typologie événementielle', /Toutes les 2 opérations : Soutirage/.test(ph) && /mardi/i.test(ph) && /du 01\/09 au 30\/11/.test(ph) && (await f.locator('[data-regle-typo="evenementielle"]').count()) === 1, ph);
  await f.locator('[data-regle-retard]').fill('3');
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  let d = await db(); const r1 = (d.reglesFrequence || [])[0];
  ok('enregistrée : déclencheurs, condition, délai, trace', r1 && r1.nom === 'Fûts : 2 soutirages (t144)' && r1.declencheurs.length === 2 && r1.declencheurs[0].ops[0] === 'soutirage' && r1.conditions[0].du === '09-01' && r1.conditions[0].au === '11-30' && r1.retard === 3 && r1.le, r1);
  ok('… listée « inutilisée », supprimable', (await page.locator(`[data-regle="${r1.id}"] [data-regle-lignes="0"]`).count()) === 1 && (await page.locator(`[data-regle-supprimer="${r1.id}"]`).count()) === 1);
  await echap(page);

  // règle choisie dans la fréquence d'une ligne
  const ligne = page.locator('[data-plan-ligne]').first(); const lid = await ligne.getAttribute('data-plan-ligne');
  await ligne.locator('button', { hasText: /^Modifier$/ }).click(); await page.waitForTimeout(400); f = ov(page);
  const grp = await f.locator('[data-frequence-choix="0"] optgroup').evaluateAll((L) => L.map((x) => x.label));
  ok('ligne : groupe « Règles de l’exploitation » dans le choix', grp.includes('Règles de l’exploitation'), grp);
  await f.locator('[data-frequence-choix="0"]').selectOption(`p:${r1.id}`); await page.waitForTimeout(200);
  ok('… résumé de la règle et « ✎ Modifier la règle »', /Toutes les 2 opérations/.test(await txt(f.locator('[data-frequence="0"]'))) && (await f.locator('[data-frequence-regle-modifier]').count()) === 1);
  // nouvelle règle depuis la ligne
  await f.locator('[data-frequence-ajouter]').click(); await page.waitForTimeout(150);
  await f.locator('[data-frequence-choix="1"]').selectOption('+regle'); await page.waitForTimeout(400);
  const f2 = ov(page);
  ok('… « ＋ Créer une règle… » ouvre l’atelier', (await f2.locator('[data-regle-form]').count()) === 1);
  await f2.locator('[data-regle-nom]').fill('Arrivée en BIO (t144)');
  await f2.locator('[data-regle-decl-choix="0"]').selectOption('revendication'); await page.waitForTimeout(150);
  ok('… revendication : chaîne de la liste et typologie critique', /Conventionnel →/.test(await txt(f2.locator('[data-frequence-vers]'))) && (await f2.locator('[data-regle-typo="critique"]').count()) === 1, await txt(f2.locator('[data-frequence-vers]')));
  await f2.locator('[data-rev-vers]').first().click(); await page.waitForTimeout(100);
  await f2.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  ok('… règle créée choisie dans la ligne', /Changement de revendication \(vers/.test(await txt(ov(page).locator('[data-frequence="1"]'))), await txt(ov(page).locator('[data-frequence="1"]')));
  // changement de revendication « simple » : arrivées qui comptent
  f = ov(page); await f.locator('[data-frequence-ajouter]').click(); await page.waitForTimeout(150);
  await f.locator('[data-frequence-choix="2"]').selectOption('changementRevendication'); await page.waitForTimeout(200);
  ok('… changement de revendication : libellé avec la chaîne de la liste', /vers une revendication supérieure : Conventionnel →/.test(await txt(f.locator('[data-frequence-choix="2"] option:checked'))) && (await f.locator('[data-frequence="2"] [data-rev-vers]').count()) >= 1, await txt(f.locator('[data-frequence-choix="2"] option:checked')));
  const rv = await f.locator('[data-frequence="2"] [data-rev-vers]').last().getAttribute('data-rev-vers');
  await f.locator('[data-frequence="2"] [data-rev-vers]').last().click(); await page.waitForTimeout(150);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  d = await db(); const e = d.planNettoyage.find((x) => x.id === lid); const r2 = d.reglesFrequence.find((x) => x.nom === 'Arrivée en BIO (t144)');
  ok('ligne enregistrée : règles gardées (forme lue par les versions antérieures), arrivées choisies', r2 && e.frequences.some((x) => x.type === 'moment' && x.momentId === `freqp:${r1.id}`) && e.frequences.some((x) => x.momentId === `freqp:${r2.id}`) && e.frequences.some((x) => x.type === 'changementRevendication' && (x.vers || []).includes(rv)) && e.quand.some((q) => q.momentId === `freqp:${r1.id}`), e && e.frequences);

  // règle utilisée : renommée, lignes suivent, suppression refusée, désactivation, aperçu
  await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400);
  ok('règle utilisée : « 1 ligne(s) », pas de suppression', (await page.locator(`[data-regle="${r1.id}"] [data-regle-lignes="1"]`).count()) === 1 && (await page.locator(`[data-regle-supprimer="${r1.id}"]`).count()) === 0);
  await page.locator(`[data-regle-modifier="${r1.id}"]`).click(); await page.waitForTimeout(400); f = ov(page);
  ok('… atelier : usage et aperçu des tâches du jour', (await f.locator('[data-regle-usage="1"]').count()) === 1 && (await f.locator('[data-regle-apercu]').count()) === 1);
  await f.locator('[data-regle-nom]').fill('Fûts : 2 soutirages renommée (t144)');
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
  d = await db();
  ok('… renommée : la ligne suit', d.planNettoyage.find((x) => x.id === lid).frequences.some((x) => x.momentId === `freqp:${r1.id}` && /renommée/.test(x.texte)), d.planNettoyage.find((x) => x.id === lid).frequences);
  await page.locator(`[data-regle-activer="${r1.id}"]`).click(); await page.waitForTimeout(400);
  d = await db();
  ok('… désactivée (gardée)', d.reglesFrequence.find((x) => x.id === r1.id).actif === false && (await page.locator(`[data-regle="${r1.id}"] [data-regle-inactive]`).count()) === 1);
  await page.locator(`[data-regle-activer="${r1.id}"]`).click(); await page.waitForTimeout(300);
  await page.screenshot({ path: SC + '/shots/t144-regles.png' });
  await echap(page);

  // proposition de l'IA avec une règle à créer
  await page.locator('[data-plan-ia-ouvrir]').click(); await page.waitForTimeout(400);
  await page.locator('[data-ia-bouton="planNettoyage"]').click(); await page.waitForSelector('[data-plan-ia-ligne]', { timeout: 8000 }).catch(() => {});
  const env = envois[envois.length - 1]; const cont = env ? `${env.system}\n${JSON.stringify(env.messages)}` : '';
  ok('IA : paramètres des moments, règles de la cave et revendications envoyés', /perso:/.test(cont) && /Arrivée en BIO \(t144\)/.test(cont) && /Revendications \(vers, de la plus basse à la plus haute\)/.test(cont) && /"R1"|R1, R2/.test(cont));
  ok('… revue : règle à créer avec sa phrase, ligne liée à la règle', (await page.locator('[data-plan-ia-regle="R1"]').count()) === 1 && /Toutes les 3 opérations/.test(await txt(page.locator('[data-plan-ia-regle-phrase]'))) && (await page.locator('[data-plan-ia-ligne-regle]').count()) >= 1, await txt(page.locator('[data-plan-ia-regles]')));
  // règle décochée → ligne sans fréquence signalée
  await page.locator('[data-plan-ia-regle="R1"] input[type=checkbox]').first().uncheck(); await page.waitForTimeout(200);
  ok('… règle décochée : la ligne qui en dépend est signalée', (await page.locator('[data-plan-ia-sans-frequence]').count()) >= 1);
  await page.locator('[data-plan-ia-regle="R1"] input[type=checkbox]').first().check(); await page.waitForTimeout(200);
  await page.locator('[data-plan-ia-ajouter]').click(); await page.waitForTimeout(600);
  d = await db(); const rIa = d.reglesFrequence.find((x) => x.nom === 'Cuves : 3 soutirages en automne (fictif)'); const lIa = d.planNettoyage.find((x) => x.libelle === 'Cuves après soutirages (fictif)'); const lIa2 = d.planNettoyage.find((x) => x.libelle === 'Cuves avant remplissage (fictif)');
  ok('… ajout : règle créée « à vérifier » avec sa trace, ligne qui l’utilise, paramètres repris', rIa && rIa.aVerifier && rIa.ia && rIa.declencheurs[0].n === 3 && rIa.nonConforme === 10 && lIa && lIa.frequences.some((x) => x.momentId === `freqp:${rIa.id}`) && lIa2 && lIa2.frequences.some((x) => x.type === 'avantRemplissage' && x.heures === 48) && lIa2.frequences.some((x) => x.type === 'changementRevendication' && (x.vers || []).includes('bio')), { rIa, l: lIa && lIa.frequences, l2: lIa2 && lIa2.frequences });
  await allerPlan(page); await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400);
  ok('… règle proposée « à vérifier » puis « ✓ Vérifiée »', (await page.locator(`[data-regle-a-verifier="${rIa.id}"]`).count()) === 1);
  await page.locator(`[data-regle-verifiee="${rIa.id}"]`).click(); await page.waitForTimeout(300);
  ok('… vérifiée', !(await db()).reglesFrequence.find((x) => x.id === rIa.id).aVerifier);
  await echap(page);
  ok('aucune erreur JS', !errors.length, errors);
  await browser.close();
}

// anglais
{
  const { browser, page, errors } = await open({ init: init('en'), routes, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
  await allerPlan(page); await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400);
  await page.locator('[data-regle-nouvelle]').click(); await page.waitForTimeout(400); const f = ov(page);
  await f.locator('[data-regle-ajouter-cond="vendanges"]').click(); await page.waitForTimeout(150);
  const t = await txt(f);
  ok('anglais : atelier traduit', /New frequency rule/.test(t) && /Triggers/.test(t) && /Conditions \(all met\)/.test(t) && !/Déclencheurs|Nouvelle règle|Conditions \(toutes/.test(t), t.slice(0, 500));
  const g = await f.locator('[data-regle-decl-choix="0"] optgroup').evaluateAll((L) => L.map((x) => x.label));
  ok('… familles traduites', g.length === 5 && !g.some((x) => /Activité|Étapes|Changements/.test(x)), g);
  ok('aucune erreur JS (anglais)', !errors.length, errors);
  await browser.close();
}

// téléphone
{
  const { browser, page, errors } = await open({ init: init(), routes, viewport: { width: 390, height: 844 }, mobile: true, date: '2026-10-05T10:00:00' });
  await allerPlan(page); await page.locator('[data-regles-frequence-ouvrir]').click(); await page.waitForTimeout(400);
  await page.locator('[data-regle-nouvelle]').click(); await page.waitForTimeout(400);
  await ov(page).locator('[data-regle-ajouter-decl="operations"]').click(); await ov(page).locator('[data-regle-ajouter-cond="cible"]').click(); await page.waitForTimeout(200);
  const larg = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : atelier sans dépasser l’écran', (await page.locator('[data-regle-form]').count()) === 1 && larg <= 392, larg);
  ok('aucune erreur JS (téléphone)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
