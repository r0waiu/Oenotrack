// 0.58.0-alpha.2 (audit, lot A : sécurité et synchronisation) : fichier de synchronisation en clair refusé quand le chiffrement de l'équipe est
// actif ; changements de sécurité reçus mis en attente (bandeau et pastille de l'administrateur, accepter / refuser, journal) ; restauration
// par un non-administrateur (droit « Sauvegardes et Drive ») qui garde les comptes de l'appareil ; session retouchée = déconnecté ; lien
// « javascript: » de la veille neutralisé ; guide du modèle local sans « * » ; titre des HTML exportés échappé ; politique de sécurité du
// fichier seul ; anglais. Données fictives (jeu d'exemple, comptes et mot de passe de l'équipe fictifs).
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path'; import crypto from 'crypto';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const MDP = 'Admin-Fictif-2116';

// ---- politique de sécurité du fichier seul (build.mjs) : empreintes des scripts en ligne, jsDelivr /npm/, connexions limitées
{ const page0 = fs.readFileSync(path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'dist', 'cuverie.html'), 'utf8');
  const m = /<meta http-equiv="Content-Security-Policy" content="([^"]+)">/.exec(page0); const csp = m ? m[1] : '';
  const hs = [...page0.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((x) => `'sha256-${crypto.createHash('sha256').update(x[1], 'utf8').digest('base64')}'`);
  ok('fichier seul : CSP dans l’en-tête (empreintes de chaque script en ligne, jsDelivr /npm/, objets interdits ; IA locale : ports d’Ollama et de LM Studio seulement)', !!csp && hs.length >= 2 && hs.every((h) => csp.includes(h)) && /script-src[^;]*https:\/\/cdn\.jsdelivr\.net\/npm\//.test(csp) && /object-src 'none'/.test(csp) && /http:\/\/localhost:11434/.test(csp) && !/localhost:\*/.test(csp) && page0.indexOf('Content-Security-Policy') < page0.indexOf('<script'), csp.slice(0, 300)); }

const { browser, page, errors } = await open({ https: true, viewport: { width: 1360, height: 950 } }); // Web Crypto : chiffrement de l'équipe et coffre de l'appareil
const ov = () => page.locator('.overlay').last(); const toasts = async () => (await page.locator('.toast').allInnerTexts().catch(() => [])).join(' | ');
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const login = async (ident) => { const f = page.locator('[data-connexion] form'); await f.locator('input[aria-label="Identifiant"]').fill(ident); await f.locator('input[aria-label="Mot de passe"]').fill(MDP); await f.locator('button[type=submit]').click(); await page.waitForTimeout(1500); };
const params = async (item) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator(`[data-params-item="${item}"]`).click(); await page.waitForTimeout(500); };
const deconnexion = async () => { await page.locator('[data-utilisateur]').click(); await page.waitForTimeout(250); await ov().locator('button:text-is("Se déconnecter")').click(); await page.waitForTimeout(600); };

// base fictive : administrateur + chef de cave (droit « Sauvegardes et Drive », pas administrateur), chiffrement de l'équipe actif, lien piégé dans la veille
const ids = await page.evaluate(async (mdp) => {
  const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const e = await mdpEmpreinte(mdp, 1000);
  const a = securiteActiver(x, { identifiant: 'admin', nom: 'Admin fictif', mdp: e, secours: e }).id; const c = utilisateurSave(x, { identifiant: 'chai', nom: 'Chef fictif', profilId: 'pf_chef', mdp: e, doitChanger: false }).id;
  x.utilisateurs.forEach((u) => { u.doitChanger = false; }); x.meta.exemple = false; // base de l'exploitation (pas le jeu d'exemple : le fichier reçu est réuni, pas repris tel quel)
  const k = await chiffrementDeriver('Mot de passe de l’équipe fictif 116', null, 1000); x.settings.chiffrement = await chiffrementReglageNouveau(k, a); chiffrementRetenir(k);
  const tx = veilleTextesListe()[0].id; x.settings.referentiel = { ...(x.settings.referentiel || {}), veille: { [tx]: { trouve: true, url: 'javascript:alert(116)', version: 'version fictive', date: '2026-11-01', le: new Date().toISOString() } } };
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); localStorage.removeItem('oenotrack-session'); try { localStorage.setItem('oenotrack-labels-vue', 'textes'); } catch (er) { /* rien */ }
  return { a, c, tx };
}, MDP);
await page.reload(); await page.waitForTimeout(2000);
await login('admin');
ok('connexion de l’administrateur', (await page.locator('[data-connexion]').count()) === 0);

// ---- session retouchée (uid changé à la main) : déconnecté au rechargement ; session intacte : gardée
await page.reload(); await page.waitForTimeout(1500);
const garde = (await page.locator('[data-connexion]').count()) === 0;
await page.evaluate((c) => { for (const st of [sessionStorage, localStorage]) { const v = st.getItem('oenotrack-session'); if (v) { const s = JSON.parse(v); s.uid = c; st.setItem('oenotrack-session', JSON.stringify(s)); } } }, ids.c);
await page.reload(); await page.waitForTimeout(1500);
ok('session signée : gardée au rechargement, retouchée (autre compte) → écran de connexion', garde && (await page.locator('[data-connexion]').count()) === 1);
await login('admin');

// ---- fichier en clair déposé alors que le chiffrement de l'équipe est actif : refusé
const fichier = (texte) => ({ name: 'Oenotrack-Domaine-fictif.json', mimeType: 'application/json', buffer: Buffer.from(texte, 'utf8') });
const clair = await page.evaluate(async () => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); x.ops[0].notes = 'en clair 116'; return (await buildSauvegarde(x, 'derniereSync', { sync: { id: 'clair116', ancetres: [], appareil: 'zzz', appareilNom: 'Poste fictif' } })).text; });
await params('sauvegarde');
await page.locator('input[aria-label="Fichier Œnotrack du Drive"]').setInputFiles(fichier(clair)); await page.waitForTimeout(1500);
let d = await db();
ok('fichier de synchronisation en clair refusé : message, rien de repris', /Fichier en clair refusé : le chiffrement de l’équipe est actif/.test(await toasts()) && d.ops[0].notes !== 'en clair 116' && !(await page.locator('[data-sync-rapport], .overlay').count()), await toasts());

// ---- fichier chiffré d'un autre poste qui fait du chef de cave un administrateur et active un document expérimental : mis en attente
const chiffre = await page.evaluate(async (c) => {
  const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); x.utilisateurs.find((u) => u.id === c).profilId = 'pf_admin'; x.settings.experimental = { drm: true, par: '', le: new Date().toISOString() };
  x.ops[0].notes = 'reçue chiffrée 116'; x.meta.modifLe = new Date(Date.now() + 60000).toISOString();
  const b = await buildSauvegarde(x, 'derniereSync', { sync: { id: 'chiffre116', ancetres: [], appareil: 'zzz', appareilNom: 'Poste fictif' } }); return sauvTexteSortie(x, b.text, false);
}, ids.c);
await page.locator('input[aria-label="Fichier Œnotrack du Drive"]').setInputFiles(fichier(chiffre)); await page.waitForTimeout(1500);
const dlg = page.locator('[aria-label="Synchroniser avec le Drive"]'); for (let i = 0; i < 20 && !(await dlg.count()); i += 1) await page.waitForTimeout(300);
await dlg.locator('button', { hasText: 'Synchroniser' }).last().click({ timeout: 5000 }); await page.waitForTimeout(1500);
d = await db();
const Q = (d.meta.syncQuarantaine || []).map((q) => q.cle).sort().join();
ok('fichier chiffré réuni : note reçue ; compte et document expérimental reçus mis en attente (valeurs de l’appareil gardées)', d.ops[0].notes === 'reçue chiffrée 116' && d.utilisateurs.find((u) => u.id === ids.c).profilId === 'pf_chef' && !(d.settings.experimental || {}).drm && Q === 'settings.experimental,utilisateurs', { Q, t: await toasts() });
await params('sauvegarde');
const band = page.locator('[data-sync-quarantaine]');
ok('administrateur : bandeau dans Sauvegarde & Drive et pastille dans l’en-tête', (await band.count()) === 1 && /Changements de sécurité reçus en attente \(2\)/.test(await txt(band)) && /modification : chai/.test(await txt(band)) && (await page.locator('[data-sync-quarantaine-chip]').count()) === 1, await txt(band).catch(() => ''));
await page.screenshot({ path: SC + '/shots/t116-attente.png', fullPage: false });
await band.locator('[data-sync-quarantaine-item="utilisateurs"] [data-sync-quarantaine-refuser]').click(); await page.waitForTimeout(600);
await band.locator('[data-sync-quarantaine-item="settings.experimental"] [data-sync-quarantaine-accepter]').click(); await page.waitForTimeout(300); await ov().locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
d = await db();
ok('refusé → compte inchangé ; accepté → document expérimental activé ; décisions au journal des accès ; bandeau et pastille retirés', d.utilisateurs.find((u) => u.id === ids.c).profilId === 'pf_chef' && d.settings.experimental && d.settings.experimental.drm === true && !(d.meta.syncQuarantaine || []).length
  && d.audit.some((x) => /refusé : comptes des utilisateurs/.test(x.resume)) && d.audit.some((x) => /accepté : documents expérimentaux/.test(x.resume)) && (await page.locator('[data-sync-quarantaine]').count()) === 0 && (await page.locator('[data-sync-quarantaine-chip]').count()) === 0);

// ---- lien « javascript: » de la veille jamais rendu cliquable
await page.click('#tab-intrants'); await page.waitForTimeout(400); const lab = page.locator('main [role=tab]', { hasText: 'Labels' }); if (await lab.count()) { await lab.first().click(); await page.waitForTimeout(500); }
const vt = page.locator('button, [role=tab]', { hasText: 'Textes de référence' }); if ((await page.locator('[data-veille-textes]').count()) === 0 && (await vt.count())) { await vt.first().click(); await page.waitForTimeout(500); }
ok('veille des textes : version fictive affichée, aucun lien « javascript: » dans la page', (await page.locator(`[data-veille-ligne="${ids.tx}"]`).count()) === 1 && (await page.locator('a[href^="javascript"]').count()) === 0 && (await page.locator(`[data-veille-ligne="${ids.tx}"] [data-veille-lien]`).count()) === 0);

// ---- guide du modèle local : jamais « * », avertissements ; titre des HTML exportés échappé
await params('ia'); await page.locator('[data-ia-local-guide]').click(); await page.waitForTimeout(400);
let f = ov(); const cmd = await txt(f.locator('[data-ia-local-commande]').nth(1));
ok('guide du modèle local : commande avec l’adresse de cette page, jamais « * », avertissement « n’autorisez que l’adresse d’Œnotrack »', /OLLAMA_ORIGINS/.test(cmd) && !/\*/.test(cmd) && /N’autorisez que l’adresse d’Œnotrack/.test(await txt(f.locator('[data-ia-local-avert]').first())), cmd);
await f.locator('[data-ia-local-outil="lmstudio"]').click(); await page.waitForTimeout(200);
ok('LM Studio : avertissement sur « Enable CORS » (toutes les pages web)', /Enable CORS » autorise toutes les pages web/.test(await txt(f.locator('[data-ia-local-avert]').first())));
const fs0 = await page.evaluate(() => ({ e: iaLocalEtapes('ollama', 'windows', 'null'), h: htmlEchap('LOT</title><script>alert(1)</script>'), n: nomFichierPropre('a/b:c*?') }));
ok('fichier seul : commande avec le site officiel et invitation à l’utiliser ; titre exporté échappé, nom de fichier propre', /OLLAMA_ORIGINS "https:\/\/oenotrack\.pages\.dev"/.test(fs0.e[2].commande) && /site officiel/.test(fs0.e[2].avert) && !/<script/.test(fs0.h) && /&lt;\/title&gt;/.test(fs0.h) && !/[/:*?]/.test(fs0.n), fs0);
await page.keyboard.press('Escape'); await page.waitForTimeout(300);

// ---- restauration par le chef de cave (non administrateur) : données restaurées, comptes et sécurité de l'appareil gardés
const sauve = await page.evaluate(async () => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); x.ops[0].notes = 'restaurée 116'; x.utilisateurs = x.utilisateurs.filter((u) => u.identifiant === 'chai').map((u) => ({ ...u, profilId: 'pf_admin' })); x.settings.chiffrement = { actif: false }; x.audit = [{ id: 'au-sauv116', date: '2026-01-01T00:00:00Z', uid: '', action: 'connexion', resume: 'Entrée de la sauvegarde' }]; return (await buildSauvegarde(x, 'derniereExport')).text; });
await deconnexion(); await login('chai');
await params('sauvegarde'); const avant = await db();
await page.locator('input[aria-label="Fichier de sauvegarde à importer"]').setInputFiles({ name: 'sauvegarde-fictive.json', mimeType: 'application/json', buffer: Buffer.from(sauve, 'utf8') }); await page.waitForTimeout(1000);
if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500); }
d = await db();
ok('restauration par un non-administrateur : données restaurées ; comptes, chiffrement de l’appareil gardés ; journal reçu ajouté au journal actuel', d.ops[0].notes === 'restaurée 116' && d.utilisateurs.length === avant.utilisateurs.length && d.utilisateurs.find((u) => u.identifiant === 'chai').profilId === 'pf_chef' && d.settings.chiffrement.actif === true
  && d.audit.some((x) => x.id === 'au-sauv116') && avant.audit.every((x) => d.audit.some((y) => y.id === x.id)) && d.audit.some((x) => /comptes et sécurité de l’appareil gardés/.test(x.resume)), { n: d.ops[0].notes, u: d.utilisateurs.map((u) => `${u.identifiant}:${u.profilId}`) });

// ---- anglais : bandeau des changements en attente
await deconnexion(); await login('admin');
await page.evaluate(() => { /* changement en attente fictif, comme reçu d'un autre poste */ });
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(400);
const fx = await page.evaluate((c) => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = JSON.parse(JSON.stringify(x)); R.utilisateurs.find((u) => u.id === c).actif = false; const nd = JSON.parse(JSON.stringify(R)); syncQuarantaine(x, x, nd, R, { le: new Date().toISOString(), source: 'Poste fictif' }); return nd.meta.syncQuarantaine; }, ids.c);
await page.evaluate((q) => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); x.meta.syncQuarantaine = q; localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); }, fx);
await page.reload(); await page.waitForTimeout(1800); if (await page.locator('[data-connexion]').count()) await login('admin');
await params('sauvegarde'); const tEn = await txt(page.locator('[data-sync-quarantaine]')).catch(() => '');
ok('anglais : « Received security changes pending », « user accounts », « Accept » / « Reject »', /Received security changes pending \(\d\)/.test(tEn) && /user accounts/.test(tEn) && /Accept/.test(tEn) && /Reject/.test(tEn), tEn.slice(0, 300));
ok('aucune erreur de page', !errors.length, errors);
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt116 : TOUT PASSE'); process.exitCode = ko ? 1 : 0;
