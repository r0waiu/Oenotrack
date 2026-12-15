// 0.119.0-alpha.1 : dégustation — rôles par séance, accueil des dégustateurs, codes de séance, séance guidée, mode simplifié ou expert,
// droits du profil. 1. Sans identifiants : animateur, accueil (chacun touche son nom), séance guidée de deux vins, quitter, mode simplifié.
// 2. Avec identifiants (comptes fictifs posés dans la page) : l'opérateur voit sa fiche seulement (pas de résultats, pas de « Modifier »,
// pas d'expert), déguste pas à pas ; l'administrateur crée un code pour l'invitée, l'accueil le demande (code faux refusé), l'invitée
// déguste, quitter verrouille la session ; profil : quatre droits de dégustation ; après la clôture l'opérateur voit les résultats. 3. Anglais.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const MDP = 'Essai-2026!zz';
const ov = (page) => page.locator('.overlay').last();
const ouvrirSeance = async (page, id) => { await page.click('#tab-degustation'); await page.waitForTimeout(500); await page.locator(`main [data-dg-ouvrir="${id}"]`).click(); await page.waitForTimeout(500); };
// séance guidée : une valeur à l'œil, puis la note et l'avis, récapitulatif, enregistrer
const deguster = async (page, note) => {
  const g = ov(page).locator('[data-dg-guidee]');
  if ((await g.getAttribute('data-dg-guidee-etape')) === 'oeil') await g.locator('[data-dg-niveau]').first().click();
  for (let k = 0; k < 6 && (await g.getAttribute('data-dg-guidee-etape')) !== 'avis'; k += 1) { await g.locator('[data-dg-guidee-suivant]').click(); await page.waitForTimeout(120); }
  await g.locator('[data-dg-guidee-note]').fill(note); await g.locator('[data-dg-avis="retenu"]').click(); await g.locator('[data-dg-guidee-suivant]').click(); await page.waitForTimeout(150);
  const recap = await txt(g.locator('[data-dg-recap]')); await g.locator('[data-dg-guidee-enregistrer]').click(); await page.waitForTimeout(500); return recap;
};
// ---------- 1. sans identifiants
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1100 } });
  const id = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = degSave(d, { date: todayISO(), etape: 'vin_clair', genre: 'fiche', fiche: 'complete', titre: 'Séance fictive t194', echantillons: [{ libelle: 'Cuve fictive A', couleur: 'blanc' }, { libelle: 'Cuve fictive B', couleur: 'blanc' }], degustateurs: [{ nom: 'Alice Fictive' }, { nom: 'Bruno Fictif' }] }, null, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r.id; });
  await page.reload(); await page.waitForTimeout(1500); await ouvrirSeance(page, id);
  const s = ov(page).locator('[data-dg-seance]');
  ok('1 : sans identifiants, chacun anime la séance ; mode expert par défaut ; « Accueil des dégustateurs »', (await s.getAttribute('data-dg-role')) === 'animateur' && (await s.locator('[data-dg-mode]').getAttribute('data-dg-mode')) === 'expert' && (await s.locator('[data-dg-accueil-ouvrir]').count()) === 1);
  await s.locator('[data-dg-accueil-ouvrir]').click(); await page.waitForTimeout(400);
  const a = ov(page).locator('[data-dg-accueil]');
  ok('1 : accueil — chacun touche son nom (deux dégustateurs)', (await a.getAttribute('data-dg-accueil')) === 'noms' && (await a.locator('[data-dg-accueil-nom]').count()) === 2);
  await a.locator('[data-dg-accueil-nom="d1"]').click(); await page.waitForTimeout(300);
  const g = ov(page).locator('[data-dg-guidee]');
  ok('1 : séance guidée — premier vin, étape « L’œil », cinq étapes', (await g.getAttribute('data-dg-guidee')) === 'e1:d1' && (await g.getAttribute('data-dg-guidee-etape')) === 'oeil' && (await g.locator('[data-dg-pas]').count()) === 5);
  const nu = g.locator('[data-dg-nuancier="teinte"]');
  ok('1 : couleur — nuancier des teintes d’un blanc (dégradé, six pastilles colorées, famille « Blanc ») ; intensité de la couleur aussi', (await nu.count()) === 1 && (await nu.locator('.dg-teinte-pastille').count()) === 6 && /linear-gradient/.test(await nu.locator('.dg-nuancier-barre').getAttribute('style')) && (await g.locator('[data-dg-famille-vin]').getAttribute('data-dg-famille-vin')) === 'blanc' && (await g.locator('[data-dg-nuancier="intensiteCouleur"]').count()) === 1);
  await nu.locator('[data-dg-niveau="3"]').click(); await page.waitForTimeout(100);
  ok('1 : teinte choisie — « Doré » cochée', (await nu.locator('[data-dg-niveau="3"]').getAttribute('aria-checked')) === 'true');
  await page.screenshot({ path: `${SC}/shots/t194-guidee.png` });
  const r1 = await deguster(page, '15');
  ok('1 : récapitulatif avant d’enregistrer (couleur, note, avis), puis le vin suivant', /Note : 15 \/ 20/.test(r1) && /Avis : À retenir/.test(r1) && (await ov(page).locator('[data-dg-guidee]').getAttribute('data-dg-guidee')) === 'e2:d1', r1);
  await deguster(page, '13');
  ok('1 : dernier vin enregistré — retour à l’accueil avec un merci', (await ov(page).locator('[data-dg-accueil-merci]').count()) === 1 && /Alice Fictive/.test(await txt(ov(page).locator('[data-dg-accueil-merci]'))) && /2 \/ 2 vin/.test(await txt(ov(page).locator('[data-dg-accueil-nom="d1"]'))));
  await ov(page).locator('[data-dg-accueil-quitter]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(400);
  const n = await page.evaluate((x) => JSON.parse(localStorage.getItem('oenotrack-db-v2')).degustations.find((d) => d.id === x).evaluations.filter((v) => v.degustateurId === 'd1').length, id);
  ok('1 : quitter l’accueil (confirmation) — deux fiches d’Alice enregistrées, retour à la séance', n === 2 && (await page.locator('[data-dg-accueil]').count()) === 0 && (await page.locator('[data-dg-seance]').count()) === 1, n);
  const res = ov(page).locator('[data-dg-resultats]');
  ok('1 : mode expert — écart-type dans les résultats', /Écart-type/i.test(await txt(res)));
  await ov(page).locator('[data-dg-mode-choix="simple"]').click(); await page.waitForTimeout(300);
  ok('1 : mode simplifié — résultats sans écart-type ; choix gardé sur l’appareil', !/Écart-type/i.test(await txt(ov(page).locator('[data-dg-resultats]'))) && /simple/.test(await page.evaluate(() => localStorage.getItem('oenotrack-degustation-mode'))));
  await ov(page).locator('[data-dg-saisir]').click(); await page.waitForTimeout(400);
  ok('1 : mode simplifié — « Saisir une fiche » ouvre la séance guidée', (await ov(page).locator('[data-dg-guidee]').count()) === 1);
  ok('1 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
// ---------- 2. avec identifiants
for (const lg of ['fr', 'en']) {
  const init = lg === 'en' ? { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } : undefined;
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1100 }, init });
  const prep = await page.evaluate(async (MDP) => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const h = await mdpEmpreinte(MDP, 1000);
    const a = securiteActiver(d, { identifiant: 'admin', nom: 'Admin Essai', mdp: h, secours: h }); if (!a.ok) return a;
    const o = utilisateurSave(d, { identifiant: 'oper', nom: 'Oper Essai', profilId: 'pf_operateur', mdp: h, doitChanger: false }); if (!o.ok) return o;
    const r = degSave(d, { date: todayISO(), etape: 'vin_clair', genre: 'fiche', fiche: 'complete', titre: 'Séance fictive t194', echantillons: [{ libelle: 'Cuve fictive A', couleur: 'blanc' }], degustateurs: [{ uid: o.id, nom: 'Oper Essai' }, { nom: 'Claire Invitée', invite: true }], animateurId: a.id }, null, a.id); if (!r.ok) return r;
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: true, id: r.id };
  }, MDP);
  ok(`2 ${lg} : comptes fictifs et séance posés`, prep.ok, prep);
  const connecter = async (ident) => { await page.reload(); await page.waitForTimeout(1500); if (await page.locator('[data-utilisateur]').count()) { await page.evaluate(() => document.querySelector('[data-utilisateur]').click()); await page.waitForTimeout(250); await ov(page).locator('button', { hasText: /Se déconnecter|Déconnexion|Sign out|Log out/ }).first().click(); await page.waitForTimeout(800); } const c = page.locator('[data-connexion]'); const mdp = c.locator('[data-mdp-afficher]'); if (await mdp.count()) await mdp.click(); await c.locator('input[aria-label="Identifiant"], input[aria-label="Username"]').fill(ident); await c.locator('input[type=password]').fill(MDP); await c.locator('button[type=submit]').click(); await page.waitForTimeout(1800); };
  await connecter('oper');
  await page.click('#tab-degustation'); await page.waitForTimeout(500);
  ok(`2 ${lg} : l’opérateur voit la séance où il est invité, sans « Nouvelle dégustation »`, (await page.locator(`main [data-dg-ouvrir="${prep.id}"]`).count()) === 1 && (await page.locator('main [data-dg-nouvelle]').count()) === 0);
  await page.locator(`main [data-dg-ouvrir="${prep.id}"]`).click(); await page.waitForTimeout(500);
  const s = ov(page).locator('[data-dg-seance]');
  ok(`2 ${lg} : dégustateur — sa colonne seulement, résultats fermés, ni « Modifier » ni accueil ; mode expert refusé par le profil`, (await s.getAttribute('data-dg-role')) === 'degustateur' && (await s.locator('[data-dg-grille] thead th').count()) === 2 && (await s.locator('[data-dg-resultats-fermes]').count()) === 1
    && (await s.locator('[data-dg-modifier]').count()) === 0 && (await s.locator('[data-dg-accueil-ouvrir]').count()) === 0 && (await s.locator('[data-dg-mode]').getAttribute('data-dg-mode')) === 'simple' && await s.locator('[data-dg-mode-choix="expert"]').isDisabled());
  await ov(page).locator('[data-dg-saisir]').click(); await page.waitForTimeout(400); await deguster(page, '14');
  const nO = await page.evaluate((x) => JSON.parse(localStorage.getItem('oenotrack-db-v2')).degustations.find((d) => d.id === x).evaluations.length, prep.id);
  ok(`2 ${lg} : l’opérateur déguste pas à pas — sa fiche est enregistrée`, nO === 1, nO);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await connecter('admin'); await ouvrirSeance(page, prep.id);
  const sa = ov(page).locator('[data-dg-seance]');
  ok(`2 ${lg} : l’administrateur anime — grille complète, dégustateurs et codes de séance`, (await sa.getAttribute('data-dg-role')) === 'animateur' && (await sa.locator('[data-dg-invites]').count()) === 1 && (await sa.locator('[data-dg-grille] thead th').count()) === 4);
  if (lg === 'en') ok('2 en : textes traduits (accueil des dégustateurs, codes de séance)', /Tasters’ welcome/.test(await txt(sa.locator('[data-dg-accueil-ouvrir]'))) && /Tasters and session codes/.test(await txt(sa.locator('[data-dg-invites]'))), await txt(sa.locator('[data-dg-invites]')));
  await sa.locator('[data-dg-code-creer="d2"]').click(); await page.waitForTimeout(400);
  const code = await ov(page).locator('[data-dg-code-valeur]').getAttribute('data-dg-code-valeur'); const brut = await page.evaluate(() => localStorage.getItem('oenotrack-db-v2'));
  ok(`2 ${lg} : code de séance à six chiffres montré une fois, seule son empreinte dans la base`, /^\d{6}$/.test(code || '') && !brut.includes(`"${code}"`) && (await ov(page).locator('[data-dg-code-actif]').count()) === 1, code);
  await ov(page).locator('[data-dg-accueil-ouvrir]').click(); await page.waitForTimeout(400);
  const ac = ov(page).locator('[data-dg-accueil]');
  ok(`2 ${lg} : accueil avec les identifiants — code de séance demandé`, (await ac.getAttribute('data-dg-accueil')) === 'code');
  await ac.locator('[data-dg-code-saisie]').fill(code === '000000' ? '111111' : '000000'); await ac.locator('[data-dg-code-entrer]').click(); await page.waitForTimeout(200);
  ok(`2 ${lg} : code faux refusé`, (await ov(page).locator('[data-dg-code-erreur]').count()) === 1);
  await ov(page).locator('[data-dg-code-saisie]').fill(`${code.slice(0, 3)} ${code.slice(3)}`); await ov(page).locator('[data-dg-code-entrer]').click(); await page.waitForTimeout(300);
  ok(`2 ${lg} : bon code — séance guidée de l’invitée`, (await ov(page).locator('[data-dg-guidee]').getAttribute('data-dg-guidee')) === 'e1:d2');
  await page.screenshot({ path: `${SC}/shots/t194-invitee-${lg}.png` });
  await deguster(page, '12');
  ok(`2 ${lg} : fiche de l’invitée enregistrée, retour au code`, (await ov(page).locator('[data-dg-accueil]').getAttribute('data-dg-accueil')) === 'code' && (await ov(page).locator('[data-dg-accueil-merci]').count()) === 1);
  await ov(page).locator('[data-dg-accueil-quitter]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(800);
  ok(`2 ${lg} : quitter l’accueil verrouille la session`, (await page.locator('[data-verrou]').count()) === 1);
  if (lg === 'fr') {
    const v = page.locator('[data-verrou]'); const mdpA = v.locator('[data-mdp-afficher]'); if (await mdpA.count()) await mdpA.click(); await v.locator('input[type=password]').fill(MDP); await v.locator('button[type=submit]').click(); await page.waitForTimeout(1500);
    await ov(page).locator('[data-dg-cloturer]').click(); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('main [data-params-menu] button').filter({ hasText: /Utilisateurs & droits/ }).first().click(); await page.waitForTimeout(400);
    await page.locator('main [data-profil="pf_operateur"] button').first().click(); await page.waitForTimeout(400);
    const pf = ov(page).locator('[data-droits-degustation]');
    ok('2 fr : profil « Opérateur de chai » — quatre droits de dégustation, aucun coché d’origine', (await pf.locator('[data-droit-degustation]').count()) === 4 && (await pf.locator('[data-droit-degustation]:checked').count()) === 0);
    await page.keyboard.press('Escape'); await page.waitForTimeout(200);
    await connecter('oper'); await ouvrirSeance(page, prep.id);
    ok('2 fr : séance clôturée — l’opérateur voit les résultats', (await ov(page).locator('[data-dg-resultats]').count()) === 1 && (await ov(page).locator('[data-dg-resultats-fermes]').count()) === 0);
  }
  ok(`2 ${lg} : aucune erreur`, errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
