// 0.201.0-alpha.1 (lot A) : droits limités à un site. Comptes fictifs posés dans la page (jeu d'exemple d'origine : deux sites).
// 1. Administrateur : fiche d'un compte — « Sites de cette personne » (tous / certains), refus sans site coché, « Ailleurs : masqué »,
// résumé dans la liste, journal des accès. 2. Compte limité, « masqué » : bandeau, Cuverie (un seul site, lots, liste), journal,
// choix de cuves, recherche, Traçabilité complète. 3. « Lecture seule » : tout est visible, fiche « hors de vos sites », boutons grisés
// avec la raison, menu réduit, saisie refusée avec le nom du site. 4. Anglais. 5. Téléphone.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const MDP = 'Essai-2026!zz'; const ov = (page) => page.locator('.overlay').last();
const base = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const poser = (page, sites) => page.evaluate(async ({ MDP, sites }) => {
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const h = await mdpEmpreinte(MDP, 1000);
  if (!securiteActive(d)) { const a = securiteActiver(d, { identifiant: 'admin', nom: 'Admin Essai', mdp: h, secours: h }); if (!a.ok) return a; const o = utilisateurSave(d, { identifiant: 'chai', nom: 'Chai Essai', profilId: 'pf_chef', mdp: h, doitChanger: false }); if (!o.ok) return o; }
  if (sites !== undefined) { const u = d.utilisateurs.find((x) => x.identifiant === 'chai'); if (sites) u.sites = sites; else delete u.sites; }
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: true };
}, { MDP, sites });
const connecter = async (page, ident) => {
  await page.reload(); await page.waitForTimeout(1500);
  if (await page.locator('[data-utilisateur]').count()) { await page.evaluate(() => document.querySelector('[data-utilisateur]').click()); await page.waitForTimeout(250); await ov(page).locator('button', { hasText: /Se déconnecter|Déconnexion|Sign out|Log out/ }).first().click(); await page.waitForTimeout(800); }
  const c = page.locator('[data-connexion]'); const mdp = c.locator('[data-mdp-afficher]'); if (await mdp.count()) await mdp.click();
  await c.locator('input[aria-label="Identifiant"], input[aria-label="Username"]').fill(ident); await c.locator('input[type=password]').fill(MDP); await c.locator('button[type=submit]').click(); await page.waitForTimeout(1800);
};
const comptes = async (page) => { await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('main [data-params-menu] button').filter({ hasText: /Utilisateurs & droits|Users/ }).first().click(); await page.waitForTimeout(400); };
// ---------- 1 à 3 : bureau, français
{
  const { browser, page, errors } = await open({ viewport: { width: 1500, height: 1100 }, reel: true });
  const p = await poser(page); ok('0 : comptes fictifs posés (administrateur, chef de cave)', p.ok, p);
  await connecter(page, 'admin');
  ok('1 : administrateur — aucun bandeau de sites', (await page.locator('[data-sites-bandeau]').count()) === 0);
  await comptes(page);
  const liste = page.locator('main [data-utilisateurs]');
  ok('1 : liste des comptes — colonne « Sites », « Tous » sans réglage', /Sites/i.test(await txt(liste.locator('thead').first())) && (await liste.locator('[data-sites-resume="tous"]').count()) === 2);
  await liste.locator('button[aria-label="Modifier chai"]').click(); await page.waitForTimeout(400);
  const f = ov(page); const sp = f.locator('[data-sites-personne]');
  ok('1 : fiche du compte — « Sites de cette personne » sur « Tous les sites », aide « ce que ce réglage fait, et ne fait pas »', (await sp.getAttribute('data-sites-personne')) === 'tous' && (await sp.locator('[data-sites-choix="tous"]').getAttribute('aria-pressed')) === 'true' && (await sp.locator('[data-sites-honnetete]').count()) === 1 && (await sp.locator('[data-sites-cases]').count()) === 0);
  await page.evaluate(() => { const x = document.querySelector('[data-sites-honnetete] details'); if (x) x.open = true; }); await page.waitForTimeout(150);
  ok('1 : aide — organise le travail, ne protège pas d’une personne seule devant le poste, la synchronisation transporte toute la base', /ne protège pas d’une personne laissée seule devant le poste/.test(await txt(sp)) && /synchronisation transporte toujours toute la base/.test(await txt(sp)));
  await sp.locator('[data-sites-choix="choisis"]').click(); await page.waitForTimeout(150);
  ok('1 : « Certains sites » — une case par site, « Ailleurs » sur « Lecture seule »', (await sp.locator('[data-sites-case]').count()) === 2 && (await sp.locator('[data-sites-ailleurs-choix="lecture"]').getAttribute('aria-pressed')) === 'true');
  await f.locator('button.btn-primary').last().click(); await page.waitForTimeout(400);
  ok('1 : aucun site coché — refusé sous le champ, rien d’enregistré', /Cochez au moins un site/.test(await txt(f)) && !(await base(page)).utilisateurs.find((u) => u.identifiant === 'chai').sites);
  await sp.locator('[data-sites-case="site1"] input').check(); await sp.locator('[data-sites-ailleurs-choix="masque"]').click(); await page.waitForTimeout(150);
  ok('1 : « Masqué » — l’aide dit ce qui n’est plus montré et ce qui reste complet', /ne sont pas montrés/.test(await txt(sp)) && /registres et les rapports restent complets/.test(await txt(sp)));
  await page.screenshot({ path: `${SC}/shots/t292-compte.png` });
  await f.locator('button.btn-primary').last().click(); await page.waitForTimeout(500);
  const d1 = await base(page); const u1 = d1.utilisateurs.find((u) => u.identifiant === 'chai');
  ok('1 : enregistré — { ids: [site1], ailleurs: masque } ; journal des accès « sites : … »', JSON.stringify(u1.sites) === JSON.stringify({ ids: ['site1'], ailleurs: 'masque' }) && d1.audit.some((a) => /sites : Cuverie d’Épernay — ailleurs : masqué/.test(a.resume || '')), [u1.sites, d1.audit.slice(-2)]);
  const res = page.locator('main [data-utilisateurs] [data-sites-resume="masque"]');
  ok('1 : résumé dans la liste — le site et « ailleurs masqué »', (await res.count()) === 1 && /Cuverie d’Épernay/.test(await txt(res)) && /ailleurs masqué/i.test(await txt(res)));
  // ---------- 2. compte limité, « masqué »
  await connecter(page, 'chai');
  const b = page.locator('[data-sites-bandeau]');
  ok('2 : bandeau discret — son site, les autres masqués', (await b.getAttribute('data-sites-bandeau')) === 'masque' && /Votre site : Cuverie d’Épernay/.test(await txt(b)) && /masqués/.test(await txt(b)));
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  const sb = page.locator('main .sitebar');
  ok('2 : Cuverie — « Tous vos sites » et son seul site ; pas de « ＋ Site » ; aucune cuve de l’autre site', /Tous vos sites/.test(await txt(sb)) && /Cuverie d’Épernay/.test(await txt(sb)) && !/Chai de Vertus/.test(await txt(sb)) && !/＋ Site/.test(await txt(sb)) && !/Foudre 01|Cuve B1|Amphore 01/.test(await txt(page.locator('main'))) && /Cuve 01/.test(await txt(page.locator('main'))), await txt(sb));
  await page.screenshot({ path: `${SC}/shots/t292-cuverie-masque.png` });
  const sousLots = page.locator('main [role=tablist] [role=tab]').filter({ hasText: /^Lots/ }).first(); await sousLots.click(); await page.waitForTimeout(500);
  const tl = await txt(page.locator('main'));
  ok('2 : lots — ceux de son site, aucun lot entièrement sur l’autre site', !/JAR-01|AMP-01|ROU-25/.test(tl) && /lot\(s\)/.test(tl), tl.slice(0, 300));
  await page.click('#tab-ops'); await page.waitForTimeout(700); await page.keyboard.press('Escape');
  await page.locator('main select[data-tab-periode-choix], main [data-tab-periode-choix]').first().selectOption('tout').catch(() => null); await page.waitForTimeout(500);
  const nJ = await page.evaluate(() => { const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const R = getR(d); const vus = [...document.querySelectorAll('main [data-op-actions]')].map((x) => x.getAttribute('data-op-actions')); const autre = d.ops.filter((o) => siteElementListe(d, 'op', o, R).join() === 'site2').map((o) => o.id); return { vus: vus.length, autre: autre.length, montres: autre.filter((id) => vus.includes(id)).length }; });
  ok('2 : journal — aucune opération faite seulement sur l’autre site', nJ.autre > 0 && nJ.vus > 0 && nJ.montres === 0, nJ);
  const opts = await page.evaluate(() => { const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); return { c: contOptions(d).map((o) => o.label).join(' | '), p: portionOptions(d, getR(d)).map((o) => o.label).join(' | ') }; });
  ok('2 : choix de cuves d’une saisie — sans les cuves de l’autre site', /Cuve 01/.test(opts.c) && !/Foudre 01|Cuve B1/.test(opts.c) && /Cuve 01/.test(opts.p) && !/Foudre 01|Cuve B1/.test(opts.p), opts);
  const champ = page.locator('[data-recherche-globale] input').first(); await champ.fill('Foudre'); await page.waitForTimeout(500);
  const rg = await txt(page.locator('[data-recherche-globale]'));
  await champ.fill('Cuve 01'); await page.waitForTimeout(500); const rg1 = await txt(page.locator('[data-recherche-globale]'));
  ok('2 : recherche — la cuve de l’autre site n’est pas trouvée, celle de son site oui', !/Foudre 01/.test(rg) && /Cuve 01/.test(rg1), [rg.slice(0, 200), rg1.slice(0, 200)]);
  // lots et opérations d'un site masqué : jamais dans la recherche (un lot de son site, oui)
  const rgDe = async (q) => { await champ.fill(q); await page.waitForTimeout(600); return page.locator('[data-recherche-globale] [data-rg]').evaluateAll((L) => L.map((x) => `${x.getAttribute('data-rg')}:${x.innerText.replace(/\s+/g, ' ')}`)); };
  const codes = await page.evaluate(() => { const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const R = getR(d); const lots = [...new Set(Object.values(R.portions).map((p) => p.lotId))]; const de = (s) => lots.filter((id) => siteElementListe(d, 'lot', id, R).join() === s).map((id) => R.lots[id].code); return { ici: de('site1')[0], ailleurs: de('site2') }; });
  const rA = await rgDe('JAR-01'); const rB = await rgDe('AMP-01'); const rC = await rgDe(codes.ici); const rD = await rgDe('Amphore');
  ok('2 : recherche — aucun lot, aucune opération ni aucune cuve d’un site masqué ; un lot de son site est trouvé', codes.ailleurs.includes('JAR-01') && !rA.some((x) => /^(lot|op|cont):/.test(x) && /JAR-01/.test(x)) && !rB.some((x) => /^(lot|op|cont):/.test(x)) && rC.some((x) => x.startsWith('lot:') && x.includes(codes.ici)) && !rD.some((x) => /^(lot|op|cont):/.test(x)), [rA, rB, rC, rD]);
  await champ.fill(''); await page.keyboard.press('Escape');
  // lien d'une étiquette QR « #cuve= » : la fiche d'un contenant d'un site masqué ne s'ouvre pas ; celle d'une cuve de son site, oui
  const ids = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return { masque: d.contenants.find((c) => c.nom === 'Foudre 01').id, ici: d.contenants.find((c) => c.nom === 'Cuve 01').id }; });
  await page.evaluate((id) => { window.location.hash = `#cuve=${id}`; }, ids.masque); await page.waitForTimeout(900);
  const refusLien = await txt(page.locator('body'));
  ok('2 : lien « #cuve= » d’un contenant d’un site masqué — fiche non ouverte, message clair', (await page.locator('.overlay').count()) === 0 && /Ce contenant est sur un site masqué pour votre compte : sa fiche ne s’ouvre pas\./.test(refusLien), refusLien.slice(-300));
  await page.evaluate((id) => { window.location.hash = `#cuve=${id}`; }, ids.ici); await page.waitForTimeout(900);
  ok('2 : lien « #cuve= » d’une cuve de son site — fiche ouverte', (await page.locator('.overlay').count()) === 1 && /Cuve 01/.test(await txt(ov(page))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.click('#tab-trace'); await page.waitForTimeout(600);
  ok('2 : Traçabilité — jamais tronquée, c’est dit', (await page.locator('main [data-sites-complet]').count()) === 1 && /un document partiel serait faux/.test(await txt(page.locator('main [data-sites-complet]'))));
  // lien vers un contenant d'un autre site depuis une liste complète (Traçabilité, par cru) : le nom, sans lien
  await page.click('[data-trace-filtre="cru"]'); await page.waitForTimeout(300); await page.locator('main input[role=combobox]').first().click(); await page.waitForTimeout(300);
  await page.locator('[role=option]').filter({ hasText: 'Le Mesnil-sur-Oger' }).first().click(); await page.waitForTimeout(800);
  const liens = await page.evaluate(() => ({ sans: [...document.querySelectorAll('main [data-cont-site-masque]')].map((x) => x.textContent), avec: [...document.querySelectorAll('main button.linkish')].map((x) => x.textContent) }));
  ok('2 : Traçabilité (complète) — une cuve d’un site masqué est nommée sans lien ; celles de son site gardent leur lien', liens.sans.includes('Foudre 01') && !liens.avec.includes('Foudre 01') && liens.avec.some((x) => /^Cuve \d/.test(x)), liens);
  // ---------- 3. « lecture seule »
  await poser(page, { ids: ['site1'], ailleurs: 'lecture' }); await connecter(page, 'chai');
  ok('3 : bandeau — les autres sites en lecture seule', (await page.locator('[data-sites-bandeau]').getAttribute('data-sites-bandeau')) === 'lecture' && /lecture seule/.test(await txt(page.locator('[data-sites-bandeau]'))));
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  ok('3 : Cuverie — les deux sites sont visibles', /Chai de Vertus/.test(await txt(page.locator('main .sitebar'))) && /Tous les sites/.test(await txt(page.locator('main .sitebar'))));
  const cid = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).contenants.find((c) => c.nom === 'Foudre 01').id);
  await page.locator('main [role=tablist] [role=tab]').filter({ hasText: /liste/i }).first().click(); await page.waitForTimeout(400);
  await page.locator('main tr', { hasText: 'Foudre 01' }).first().click(); await page.waitForTimeout(600);
  const fc = ov(page);
  ok('3 : fiche d’une cuve de l’autre site — « Hors de vos sites : lecture seule », avec le nom du site', (await fc.locator('[data-sites-hors="contenant"]').count()) === 1 && /Ce contenant est sur le site « Chai de Vertus », hors de vos sites\./.test(await txt(fc.locator('[data-sites-hors]'))));
  const bm = fc.locator('[data-cont-modifier]'); const bo = fc.locator('[data-cont-operations]');
  ok('3 : « Modifier » et « Opérations » grisés, la raison au survol', await bm.isDisabled() && await bo.isDisabled() && /hors de vos sites/.test(await bm.getAttribute('title')));
  await page.screenshot({ path: `${SC}/shots/t292-fiche-lecture.png` });
  // saisie quand même tentée (hygiène depuis la fiche) : refusée avec le nom du site
  const avant = (await base(page)).hygiene.length;
  await fc.locator('section, div').filter({ hasText: /^Hygiène/ }).locator('button', { hasText: /Ajouter/ }).first().click().catch(() => null); await page.waitForTimeout(500);
  const fh = ov(page); const estHyg = /entrée d’hygiène/i.test(await txt(fh));
  if (estHyg) { await fh.locator('button.btn-primary').last().click(); await page.waitForTimeout(600); }
  const refus = await txt(page.locator('body'));
  ok('3 : entrée d’hygiène sur cette cuve — refusée avec le nom du site, rien d’enregistré', estHyg && /vise le site « Chai de Vertus », hors de vos sites/.test(refus) && (await base(page)).hygiene.length === avant, refus.slice(-400));
  for (let k = 0; k < 3 && (await page.locator('.overlay').count()); k += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); }
  await page.locator('main [role=tablist] [role=tab]').filter({ hasText: /Plan de cave/ }).first().click(); await page.waitForTimeout(500);
  await page.evaluate((id) => { const b = document.querySelector(`[data-plan-menu="${id}"]`) || document.querySelector(`[data-carte-menu="${id}"]`); if (b) b.click(); }, cid); await page.waitForTimeout(400);
  const menu = page.locator('[data-ctxmenu-hors-sites]');
  ok('3 : menu « ⋯ » de cette cuve — seulement la fiche, avec la raison', (await menu.count()) === 1 && /hors de vos sites/.test(await txt(menu)) && (await menu.locator('[role=menuitem], button').count()) <= 3, (await menu.count()) ? await txt(menu) : 'absent');
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  await page.click('#tab-ops'); await page.waitForTimeout(700); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const hs = page.locator('main [data-op-hors-sites]');
  ok('3 : journal — opérations de l’autre site visibles, « Modifier » grisé avec la raison', (await hs.count()) > 0 && await hs.first().isDisabled() && /hors de vos sites/.test(await hs.first().getAttribute('title')), await hs.count());
  ok('1–3 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
// ---------- 4. anglais, 5. téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, reel: true, init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } });
  await poser(page); await poser(page, { ids: ['site1'], ailleurs: 'masque' }); await connecter(page, 'chai');
  const b = page.locator('[data-sites-bandeau]'); const t = await txt(b);
  ok('4 : anglais — bandeau traduit, nom du site gardé', /Your site:/.test(t) && /Cuverie d’Épernay/.test(t) && /hidden/.test(t) && !/Votre site|masqués/.test(t), t);
  const large = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  ok('5 : téléphone — le bandeau ne déborde pas', large <= 1, large);
  const m = await page.evaluate(() => { const d = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); return traduire(siteRaison(d, d.utilisateurs.find((u) => u.identifiant === 'chai').id, 'contenant', d.contenants.find((c) => c.siteId === 'site2')), 'en'); });
  ok('4 : anglais — raison du refus traduite', /This vessel is on the site “Chai de Vertus”, outside your sites\./.test(m), m);
  await page.screenshot({ path: `${SC}/shots/t292-tel-en.png` });
  ok('4–5 : aucune erreur', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
