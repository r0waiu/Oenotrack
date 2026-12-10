// 0.84.0-alpha.1 : mode audit › « 🔗 Partage avec l’auditeur » — demande notée puis répondue (pièce sur place), accès par pages
// chiffrées à télécharger (code montré une fois, jamais gardé en clair), page ouverte dans un navigateur avec le code (mauvais code
// refusé), retrait, fin du partage ; compte auditeur sur place d'une version antérieure (0.92 : plus de création) : il ne voit que les pièces communiquées, en lecture ;
// clôture de l’audit → « Tout retirer » ; anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/t154'; fs.mkdirSync(SC, { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const MDP_ADMIN = 'Cave-2026!xy';
{
  const { browser, page, errors } = await open({ https: true, viewport: { width: 1440, height: 950 }, date: '2026-12-07T10:00:00' }); // Web Crypto : page sûre (https)
  const ov = () => page.locator('.overlay').last();
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const audit = async () => ((await db()).audits || [])[0];
  // préparer un audit bio et ouvrir le chapitre du partage
  await page.click('#tab-trace'); await page.waitForTimeout(500);
  await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-type="bio"] button', { hasText: 'Préparer un audit' }).click(); await page.waitForTimeout(400);
  const org = ov().locator('label', { hasText: 'Organisme' }).locator('input').first(); if (await org.count()) await org.fill('Organisme fictif');
  await ov().locator('.btn-primary', { hasText: 'Ouvrir le mode audit' }).click(); await page.waitForTimeout(1000);
  await page.locator('[data-chapitre="partage"]').click(); await page.waitForTimeout(400);
  const P = page.locator('[data-audit-partage]');
  ok('chapitre « 🔗 Partage avec l’auditeur » : demandes, pièces, accès (aucun ouvert)', (await P.count()) === 1 && (await page.locator('[data-audit-acces-lien="aucun"]').count()) === 1 && (await page.locator('[data-audit-acces-compte="aucun"]').count()) === 1);
  // 0.92.0-alpha.1 (audit S-M2, choix validé) : plus de compte auditeur sur place à créer — « montrez vous-même les pièces »
  ok('… visite sur place : plus de compte à créer, « montrez vous-même les pièces sur votre poste »', (await page.locator('[data-audit-compte-creer]').count()) === 0 && /Montrez vous-même les pièces/.test(await txt(page.locator('[data-audit-sur-place]'))));
  // demande puis réponse sur place
  await page.locator('[data-audit-demande-texte]').fill('Bilan matière de la campagne'); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
  let a = await audit(); const dm = a.demandes && a.demandes[0];
  ok('demande notée « à traiter »', dm && dm.texte === 'Bilan matière de la campagne' && (await page.locator(`[data-audit-demande="${dm.id}"][data-statut="ouverte"]`).count()) === 1);
  await page.locator(`[data-audit-demande-repondre="${dm.id}"]`).click(); await page.waitForTimeout(400);
  ok('« Répondre » : choix de la pièce, demande déjà choisie', (await page.locator('[data-audit-envoi]').count()) === 1 && (await page.locator('[data-audit-piece]').count()) > 5);
  await page.locator('[data-audit-envoi-recherche]').fill('bilan'); await page.locator('[data-audit-piece="piece:bilan"]').check(); await page.locator('[data-audit-envoi-ok]').click(); await page.waitForTimeout(600);
  a = await audit();
  ok('pièce communiquée « sur place » (aucun accès ouvert) ; demande « répondue »', a.envois.length === 1 && a.envois[0].canal === 'surplace' && a.envois[0].piece.id === 'bilan' && a.demandes[0].statut === 'repondue' && (await page.locator(`[data-audit-demande="${dm.id}"][data-statut="repondue"]`).count()) === 1);
  // accès par pages chiffrées
  await page.locator('[data-audit-partage-ouvrir-btn]').click(); await page.waitForTimeout(400);
  ok('ouvrir l’accès sans Drive relié : pages à télécharger, dossier en ligne indisponible', (await page.locator('[data-audit-sans-lien]').count()) === 1 && await page.locator('[data-audit-mode="lien"]').isDisabled());
  await ov().locator('.btn-primary', { hasText: 'Préparer le code d’accès' }).click();
  await page.waitForSelector('[data-audit-code-valeur]', { timeout: 30000 });
  const code = (await page.locator('[data-audit-code-valeur]').innerText()).trim();
  ok('code d’accès montré une fois (4 groupes), à communiquer à part', /^[A-Z0-9]{4}(-[A-Z0-9]{4}){3}$/.test(code) && /Jamais dans le même message que le lien/.test(await txt(page.locator('[data-audit-code]'))), code);
  await page.locator('[data-audit-code-ok]').click(); await page.waitForTimeout(300);
  a = await audit(); const raw = await page.evaluate(() => localStorage.getItem('oenotrack-db-v2'));
  ok('partage ouvert (pages) ; le code n’est jamais gardé dans la base, seulement de quoi le vérifier', a.partage && a.partage.fournisseur === 'paquet' && a.partage.code.sel && !raw.includes(code) && !raw.includes(code.replace(/-/g, '')) && (await page.locator('[data-audit-acces-lien="ouvert"]').count()) === 1);
  await page.locator('[data-audit-communiquer]').click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-envoi-recherche]').fill('apports'); await page.locator('[data-audit-piece="piece:apports"]').check();
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('[data-audit-envoi-ok]').click()]);
  await page.waitForTimeout(600); a = await audit(); const ep = a.envois.find((e) => e.canal === 'paquet');
  // (le harnais sert la page dans un cadre : le navigateur ne reprend pas le nom proposé ; le nom noté dans l'audit fait foi)
  const fichier = `${SC}/${(ep && ep.fichier && ep.fichier.nom) || 'page.html'}`; await dl.saveAs(fichier);
  const html = fs.readFileSync(fichier, 'utf8');
  ok('pièce communiquée par fichier : page chiffrée téléchargée (nom numéroté), contenu illisible sans le code', ep && /^02 - .+\.html$/.test(ep.fichier.nom) && /Document d’audit protégé/.test(html) && !/Registre|Apports|%PDF/.test(html.replace(/<title>[^<]*<\/title>/, '')), ep && ep.fichier);
  // la page ouverte par l'auditeur, sans Œnotrack
  const pg = await page.context().newPage(); await pg.goto('file://' + fichier); await pg.waitForTimeout(300);
  await pg.fill('#c', 'AAAA-BBBB-CCCC-DDDD'); await pg.click('button[type=submit]'); await pg.waitForTimeout(3000);
  ok('page de l’auditeur : mauvais code refusé', /Code incorrect/.test(await pg.locator('#m').innerText()));
  await pg.fill('#c', code.toLowerCase()); await pg.click('button[type=submit]'); await pg.waitForSelector('#z a', { timeout: 30000 }).catch(() => {});
  ok('… bon code (casse indifférente) : document déchiffré, à télécharger ou voir dans la page', (await pg.locator('#z a').count()) === 2 && (await pg.locator('#z iframe').count()) === 1 && !(await pg.locator('#f').isVisible()));
  await pg.close();
  // retrait et fin du partage
  await page.locator(`[data-audit-retirer="${ep.id}"]`).click(); await page.waitForTimeout(300);
  ok('retrait d’une page déjà transmise : prévient qu’elle ne peut pas être reprise', /ne peut pas être reprise/.test(await txt(ov())));
  await page.click('[data-cfm-ok]'); await page.waitForTimeout(400); a = await audit();
  ok('… retrait noté (la trace reste)', a.envois.find((e) => e.id === ep.id).retireLe && (await page.locator('[data-audit-envoi-etat="retiree"]').count()) === 1);
  await page.locator('[data-audit-partage-fin]').click(); await page.waitForTimeout(300); await page.click('[data-cfm-ok]'); await page.waitForTimeout(400); a = await audit();
  ok('fin du partage : accès fermé, pièce sur place gardée', a.partage.fermeLe && (await page.locator('[data-audit-acces-lien="ferme"]').count()) === 1 && a.envois.filter((e) => !e.retireLe).length === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // identifiants, puis compte auditeur sur place
  await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('main button', { hasText: 'Utilisateurs & droits' }).first().click(); await page.waitForTimeout(300);
  const fa = page.locator('main [data-activation] form');
  await fa.locator('input[aria-label="Identifiant"]').fill('julien'); await fa.locator('label', { hasText: 'Nom affiché' }).locator('input').fill('Julien Morel');
  await fa.locator('input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await fa.locator('input[aria-label="Confirmer le mot de passe"]').fill(MDP_ADMIN); await fa.locator('button[type=submit]').click(); await page.waitForTimeout(1500);
  await ov().locator('label', { hasText: 'J’ai noté ce code' }).locator('input').check(); await ov().locator('button:text-is("Terminer")').click(); await page.waitForTimeout(400);
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-ouvrir], button', { hasText: 'Ouvrir le mode audit' }).first().click(); await page.waitForTimeout(800);
  await page.locator('[data-chapitre="partage"]').click(); await page.waitForTimeout(400);
  ok('identifiants activés : toujours pas de compte auditeur à créer', (await page.locator('[data-audit-compte-creer]').count()) === 0 && (await page.locator('[data-audit-sur-place]').count()) === 1);
  // compte auditeur créé par une version antérieure (la 0.84 à la 0.91 le proposaient) : écrit dans la base comme elles le faisaient, puis page rechargée
  const mdp = 'Fictif-0154-audit'; const ident = 'auditeur-avant';
  const cree = await page.evaluate(async ({ ident, mdp }) => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const a = d.audits[d.audits.length - 1]; const adm = d.utilisateurs.find((u) => u.identifiant === 'julien').id;
    const refus = auditCompteCreer(JSON.parse(JSON.stringify(d)), a.id, { identifiant: 'auditeur-neuf', mdp: await mdpEmpreinte(mdp, 1000) }, adm);
    const r = auditCompteCreer(d, a.id, { identifiant: ident, mdp: await mdpEmpreinte(mdp, 1000), expireLe: '2026-12-31' }, adm, { anterieur: true });
    if (r.ok) localStorage.setItem('oenotrack-db-v2', JSON.stringify(d));
    return { ok: r.ok, refus: refus.msg || '' };
  }, { ident, mdp });
  ok('le moteur refuse un nouveau compte auditeur (message expliqué)', cree.ok && /n’est plus proposé/.test(cree.refus), cree);
  await page.reload(); await page.waitForTimeout(1800);
  if (await page.locator('[data-connexion] form, [data-verrou] form').count()) { const f = page.locator('[data-connexion] form, [data-verrou] form').first(); if (await f.locator('input[aria-label="Identifiant"]').count()) await f.locator('input[aria-label="Identifiant"]').fill('julien'); if (await page.locator('[data-mdp-afficher]').count()) await page.locator('[data-mdp-afficher]').click(); await f.locator('input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await f.locator('button[type=submit]').click(); await page.waitForTimeout(1500); }
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-ouvrir], button', { hasText: 'Ouvrir le mode audit' }).first().click(); await page.waitForTimeout(800);
  await page.locator('[data-chapitre="partage"]').click(); await page.waitForTimeout(400);
  a = await audit(); let d = await db(); const ua = d.utilisateurs.find((u) => u.identifiant === ident);
  ok('compte auditeur d’avant : affiché avec son avertissement et « Retirer le compte », profil « Auditeur (accès limité) », rattaché à l’audit', (await page.locator('[data-audit-acces-compte="actif"]').count()) === 1 && /Ne laissez pas l’auditeur seul/.test(await txt(page.locator('[data-audit-acces-compte]'))) && (await page.locator('[data-audit-compte-avert]').count()) === 1 && (await page.locator('[data-audit-compte-retirer]').count()) === 1 && ua && ua.audit.auditId === a.id && d.profils.some((p) => p.id === ua.profilId && p.auditeur));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('[data-utilisateur]').click(); await page.waitForTimeout(250); await ov().locator('button:text-is("Se déconnecter")').click(); await page.waitForTimeout(500);
  const login = async (i, m) => { const f = page.locator('[data-connexion] form'); if (await f.locator('input[aria-label="Identifiant"]').count()) await f.locator('input[aria-label="Identifiant"]').fill(i); await f.locator('input[aria-label="Mot de passe"]').fill(m); await f.locator('button[type=submit]').click(); await page.waitForTimeout(1200); };
  await page.locator('[data-connexion] button', { hasText: /autre|Changer/ }).first().click().catch(() => {}); await login(ident, mdp);
  const E = page.locator('[data-espace-auditeur]');
  ok('connexion de l’auditeur : seulement l’« Espace auditeur » (aucun onglet, aucun paramètre)', (await E.count()) === 1 && (await page.locator('#tab-cuverie, #tab-params, #tab-trace').count()) === 0);
  ok('… seulement la pièce communiquée et non retirée', (await page.locator('[data-espace-piece]').count()) === 1 && (await page.locator('[data-espace-piece="piece:bilan"]').count()) === 1);
  await page.locator('[data-espace-piece="piece:bilan"]').click(); await page.waitForTimeout(800);
  ok('… pièce ouverte en lecture seule', (await page.locator('[data-espace-piece-vue]').count()) === 1 && /Lecture seule/.test(await txt(ov())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('[data-espace-auditeur-sortir]').click(); await page.waitForTimeout(600);
  await page.locator('[data-connexion] button', { hasText: /autre|Changer/ }).first().click().catch(() => {}); await login('julien', MDP_ADMIN);
  // clôture : tout retirer
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await page.waitForTimeout(400);
  await page.locator('button', { hasText: 'Ouvrir le mode audit' }).first().click(); await page.waitForTimeout(800);
  await page.locator('[data-audit-clore]').click(); await page.waitForTimeout(300); await page.click('[data-cfm-ok]'); await page.waitForTimeout(600);
  ok('clôture de l’audit : « Retirer aussi l’accès de l’auditeur ? » proposé', /Retirer aussi l’accès de l’auditeur/.test(await txt(page.locator('[role=alertdialog], .overlay').last())));
  await page.click('[data-cfm-ok]'); await page.waitForTimeout(500); a = await audit(); d = await db();
  ok('… « Tout retirer » : compte désactivé (gardé), audit clos', a.statut === 'clos' && a.compte.retireLe && d.utilisateurs.find((u) => u.identifiant === ident).actif === false);
  const err = errors.filter((e) => !/Failed to load resource/.test(e)); ok('aucune erreur', err.length === 0, err);
  await browser.close();
}
{ // anglais
  const { browser, page } = await open({ viewport: { width: 1440, height: 950 }, date: '2026-12-07T10:00:00' });
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-trace'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: 'Audit mode' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-audit-type="bio"] button').filter({ hasText: /audit/i }).last().click(); await page.waitForTimeout(400);
  await page.locator('.overlay').last().locator('.btn-primary').last().click(); await page.waitForTimeout(1000);
  const ch = page.locator('[data-chapitre="partage"]'); const t1 = await ch.innerText().catch(() => '');
  await ch.click().catch(() => {}); await page.waitForTimeout(400); const t2 = await txt(page.locator('[data-audit-partage]')).catch(() => '');
  ok('anglais : chapitre et page traduits', /Sharing with the auditor/.test(t1) && /Auditor’s requests/.test(t2) && /Open the auditor’s access/.test(t2) && !/Demandes de l’auditeur|Ouvrir l’accès/.test(t2), [t1, t2.slice(0, 300)]);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t154)'); process.exitCode = ko ? 1 : 0;
