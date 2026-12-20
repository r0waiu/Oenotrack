// 0.92.0-alpha.1 (audit complet, lot 7 — sécurité cloud et audit) : Google Drive relié avec l'accès réduit (drive.file) par défaut,
// chiffrement de l'équipe proposé dans le choix du dossier, accès étendu puis réduit depuis Sauvegarde & Drive (autorisation retirée
// chez Google) ; dossier en clair : bandeau sur tous les écrans, « Plus tard », rappel toujours dit dans Sauvegarde & Drive, « Chiffrer
// le dossier… » ; Dropbox : autorisation retirée à la déconnexion ; identifiants : essais manqués gardés sur l'appareil (délai
// croissant, même après rechargement), session retouchée = déconnecté, session de plus de 30 jours verrouillée, menus refermés au
// verrouillage, limites dites ; coffre refermé au verrouillage (option) ; anglais.
import { open } from './ui.mjs';
import { services } from './mocks-cloud.mjs';
const init = () => { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' }, microsoft: { clientId: 'ms-id' }, dropbox: { appKey: 'dbx-key' } })); };
const vraies = (errs) => errs.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const txt = async (l) => (await l.innerText().catch(() => '')).replace(/\s+/g, ' ');
const allerSauvegarde = async (page) => { await page.click('#tab-params'); await page.waitForTimeout(250); await page.click('main button:has-text("Sauvegarde")'); await page.waitForTimeout(400); };
const MDP = 'Mot de passe de l’équipe 2026';
const scopes = (page) => page.evaluate(() => window.__gisScopes || []);
const chiffrer = async (page) => { const ov = page.locator('.overlay').last(); await ov.locator('input[type=password]').nth(0).fill(MDP); await ov.locator('input[type=password]').nth(1).fill(MDP); await ov.locator('button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(4500); };

// ===== 1. Google : accès réduit, chiffrement proposé dans le choix du dossier, accès étendu puis réduit =====
{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, viewport: { width: 1360, height: 950 } });
  const top = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  await allerSauvegarde(page);
  ok('tuile Google : lien « accès étendu » à part, rien de demandé avant le clic', (await page.locator('[data-cloud-etendu="google"]').count()) === 1 && !(await scopes(page)).length);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  const sc = await scopes(page);
  ok('connexion : seule l’autorisation réduite (drive.file) est demandée, sans reprendre une autorisation plus large', /auth\/drive\.file$/.test(sc.slice(-1)[0] || '') && (await page.evaluate(() => window.__gisInclude)) === false, sc.join(' | '));
  ok('choix du dossier : accès réduit expliqué, bouton vers l’accès étendu', (await top().locator('[data-dossier-portee="reduite"]').count()) === 1 && (await top().locator('[data-dossier-etendu]').count()) === 1 && /ne voit ici que les dossiers qu’il a créés lui-même/.test(await txt(top())), (await txt(top())).slice(0, 200));
  await top().locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Domaine'); await top().locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
  ok('dossier prêt : chiffrement proposé avant de l’utiliser', (await top().locator('[data-dossier-chiffrer]').count()) === 1 && /Chiffrez le dossier avant de l’utiliser \(recommandé\)/.test(await txt(top())) && /empreintes des mots de passe/.test(await txt(top())));
  await top().locator('[data-dossier-chiffrer-btn]').click(); await page.waitForTimeout(300);
  ok('« 🔒 Chiffrer le dossier… » : mot de passe commun à l’équipe demandé', /Activer le chiffrement/.test(await txt(top())) && /commun à toute l’équipe/.test(await txt(top())));
  await chiffrer(page);
  let d = await db();
  ok('chiffrement activé depuis le choix du dossier : « Dossier chiffré »', d.settings.chiffrement && d.settings.chiffrement.actif === true && (await top().locator('[data-dossier-chiffre]').count()) === 1 && (await top().locator('[data-dossier-chiffrer]').count()) === 0, await txt(top().locator('[data-dossier-chiffre]')));
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(2500);
  const gb = S.gBase(); const brut = gb ? gb.contenu.toString('utf8') : '';
  ok('base écrite chiffrée dans le dossier (aucune donnée lisible)', !!gb && /"oenotrack-chiffre"/.test(brut) && !/"contenants"|Cuve 05/.test(brut), brut.slice(0, 120));
  ok('dossier chiffré : aucun bandeau « dossier en clair », ni dans Sauvegarde & Drive', (await page.locator('[data-cloud-clair-bandeau]').count()) === 0 && (await page.locator('[data-cloud-en-clair]').count()) === 0);
  ok('Sauvegarde & Drive : accès réduit dit, « Passer à l’accès étendu… »', (await page.locator('[data-cloud-portee="reduite"]').count()) === 1 && /Accès réduit/.test(await txt(page.locator('[data-cloud-portee]'))) && /Passer à l’accès étendu…/.test(await txt(page.locator('[data-cloud-portee-changer]'))), await txt(page.locator('[data-cloud-portee]')));
  // accès étendu demandé exprès
  await page.locator('[data-cloud-portee-changer]').click(); await page.waitForTimeout(300);
  ok('accès étendu : confirmation qui dit quand le choisir', (await page.locator('[data-cloud-portee-corps="etendue"]').count()) === 1 && /partagé entre plusieurs comptes Google/.test(await txt(page.locator('[data-cloud-portee-corps]'))));
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1800);
  ok('accès étendu obtenu (autorisation « drive »), dossier toujours relié', /auth\/drive$/.test((await scopes(page)).slice(-1)[0] || '') && (await page.locator('[data-cloud-portee="etendue"]').count()) === 1 && /à jour/.test(await txt(page.locator('[data-cloud-etat]'))), `${(await scopes(page)).slice(-1)[0]} · ${await txt(page.locator('[data-cloud-etat]'))}`);
  // retour à l'accès réduit : l'autorisation étendue est retirée chez Google
  await page.locator('[data-cloud-portee-changer]').click(); await page.waitForTimeout(300);
  ok('réduire l’accès : confirmation (autorisation retirée chez Google, dossier créé par Œnotrack)', (await page.locator('[data-cloud-portee-corps="reduite"]').count()) === 1 && /retirée chez Google/.test(await txt(page.locator('[data-cloud-portee-corps]'))));
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(2200);
  const rev = await page.evaluate(() => window.__gisRevoques || 0);
  ok('accès réduit : autorisation retirée puis redemandée en « drive.file », dossier créé par Œnotrack toujours visible', rev >= 1 && /auth\/drive\.file$/.test((await scopes(page)).slice(-1)[0] || '') && (await page.locator('[data-cloud-portee="reduite"]').count()) === 1 && (await page.locator('[data-cloud-portee-courte]').count()) === 0 && /à jour/.test(await txt(page.locator('[data-cloud-etat]'))), `révoqués ${rev} · ${await txt(page.locator('[data-cloud-etat]'))}`);
  // une saisie part encore dans le dossier (accès réduit)
  const v0 = S.gBase().version;
  await page.click('main button:has-text("Revendications, stades & listes")'); await page.waitForTimeout(300);
  await page.locator('main input[aria-label^="Nouveau stade"]').fill('Sur lies fines'); await page.locator('main input[aria-label^="Nouveau stade"]').press('Enter'); await page.waitForTimeout(4500);
  ok('accès réduit : la saisie est envoyée, toujours chiffrée', S.gBase().version > v0 && /"oenotrack-chiffre"/.test(S.gBase().contenu.toString('utf8')), `v${v0} → v${S.gBase().version}`);
  console.log('ERREURS 1:', vraies(errors).join(' | ') || 'aucune'); if (vraies(errors).length) ko++; await browser.close();
}

// ===== 2. dossier en clair : bandeau partout, « Plus tard », rappel dans Sauvegarde & Drive, chiffrer ; anglais =====
{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, viewport: { width: 1360, height: 950 } });
  const top = () => page.locator('.overlay').last();
  await allerSauvegarde(page);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Clair'); await top().locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(2200);
  ok('dossier utilisé sans chiffrement : base en clair dans le dossier', /"oenotrack-sauvegarde"/.test(S.gBase().contenu.toString('utf8')));
  ok('Sauvegarde & Drive : « Dossier … en clair », bouton pour chiffrer', (await page.locator('[data-cloud-en-clair]').count()) === 1 && /Dossier « Œnotrack – Clair » en clair/.test(await txt(page.locator('[data-cloud-en-clair]'))) && (await page.locator('[data-cloud-en-clair-chiffrer]').count()) === 1, await txt(page.locator('[data-cloud-en-clair]')));
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  ok('bandeau « dossier en clair » sur les autres écrans (Cuverie)', (await page.locator('[data-cloud-clair-bandeau]').count()) === 1 && (await page.locator('[data-cloud-clair-chiffrer]').count()) === 1 && /en clair/.test(await txt(page.locator('[data-cloud-clair-bandeau]'))), (await txt(page.locator('[data-cloud-clair-bandeau]'))).slice(0, 200));
  // anglais : bandeau traduit, nom du dossier gardé
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1800);
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  const en = await txt(page.locator('[data-cloud-clair-bandeau]'));
  ok('anglais : bandeau traduit (« Folder “Œnotrack – Clair” unencrypted », « Later »)', /Folder “Œnotrack – Clair” unencrypted/.test(en) && /Later/.test(en) && !/en clair|Plus tard|Chiffrer/.test(en), en.slice(0, 240));
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'fr')); await page.reload(); await page.waitForTimeout(1800);
  await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  await page.locator('[data-cloud-clair-plus-tard]').click(); await page.waitForTimeout(400);
  ok('« Plus tard » : bandeau masqué, choix gardé sur cet appareil', (await page.locator('[data-cloud-clair-bandeau]').count()) === 0 && !!(await page.evaluate(() => localStorage.getItem('oenotrack-cloud-clair'))));
  await page.reload(); await page.waitForTimeout(1800); await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  ok('… toujours masqué après rechargement', (await page.locator('[data-cloud-clair-bandeau]').count()) === 0);
  await allerSauvegarde(page);
  ok('… mais toujours dit dans Sauvegarde & Drive', (await page.locator('[data-cloud-en-clair]').count()) === 1);
  // le rappel revient après 30 jours
  await page.evaluate(() => { const j = new Date(todayISO() + 'T12:00:00'); j.setDate(j.getDate() - 31); localStorage.setItem('oenotrack-cloud-clair', j.toISOString().slice(0, 10)); });
  await page.reload(); await page.waitForTimeout(1800); await page.click('#tab-cuverie'); await page.waitForTimeout(600);
  ok('rappel au bout de 30 jours : le bandeau revient', (await page.locator('[data-cloud-clair-bandeau]').count()) === 1, await page.evaluate(() => localStorage.getItem('oenotrack-cloud-clair')));
  await page.locator('[data-cloud-clair-chiffrer]').click(); await page.waitForTimeout(300); await chiffrer(page); await page.waitForTimeout(2500);
  ok('« 🔒 Chiffrer le dossier… » depuis le bandeau : bandeau retiré, base du dossier chiffrée', (await page.locator('[data-cloud-clair-bandeau]').count()) === 0 && /"oenotrack-chiffre"/.test(S.gBase().contenu.toString('utf8')), S.gBase().contenu.toString('utf8').slice(0, 80));
  await allerSauvegarde(page);
  ok('Sauvegarde & Drive : plus de « dossier en clair »', (await page.locator('[data-cloud-en-clair]').count()) === 0 && (await page.locator('[data-chiffrement="actif"]').count()) === 1);
  console.log('ERREURS 2:', vraies(errors).join(' | ') || 'aucune'); if (vraies(errors).length) ko++; await browser.close();
}

// ===== 3. Dropbox : étendue de l'accès dite, autorisation retirée à la déconnexion =====
{
  const S = services(); const { browser, page, errors } = await open({ reel: true, https: true, routes: S.routes, init, viewport: { width: 1360, height: 950 } });
  const top = () => page.locator('.overlay').last();
  await allerSauvegarde(page);
  ok('tuile Dropbox : étendue de l’accès dite avant la connexion', (await page.locator('[data-cloud-portee-dropbox]').count()) === 1, await txt(page.locator('[data-cloud-portee-dropbox]')));
  await page.locator('[data-fournisseur="dropbox"] button.btn').click(); await page.waitForTimeout(2200);
  await top().locator('.cloud-item', { hasText: 'Cave' }).click(); await page.waitForTimeout(900);
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(1800);
  ok('Dropbox relié', !!S.dbx.f['/cave/oenotrack-base.json'] && !S.dbxRevoque);
  await allerSauvegarde(page);
  ok('Sauvegarde & Drive : étendue de l’accès à Dropbox dite', (await page.locator('[data-cloud-portee]').count()) === 1, await txt(page.locator('[data-cloud-portee]')));
  await page.locator('main button', { hasText: 'Se déconnecter' }).click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500);
  ok('déconnexion : autorisation retirée chez Dropbox, tuiles de nouveau proposées', !!S.dbxRevoque && (await page.locator('[data-fournisseur="dropbox"]').count()) === 1);
  console.log('ERREURS 3:', vraies(errors).join(' | ') || 'aucune'); if (vraies(errors).length) ko++; await browser.close();
}

// ===== 4. identifiants : limites dites, essais manqués gardés, session retouchée, session ancienne, menus refermés au verrouillage =====
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 950 } });
  const sheet = () => page.locator('.overlay').last(); const MDP_ADMIN = 'Cave-2026!xy';
  const login = async (ident, mdp) => {
    const f = page.locator('[data-connexion] form');
    if (await f.locator('input[aria-label="Identifiant"]').count()) await f.locator('input[aria-label="Identifiant"]').fill(ident);
    await f.locator('input[aria-label="Mot de passe"]').fill(mdp); await f.locator('button[type=submit]').click(); await page.waitForTimeout(900);
  };
  const erreur = async () => txt(page.locator('[data-connexion] [role=alert]').last());
  await page.click('#tab-params'); await page.waitForTimeout(250); await page.locator('main button', { hasText: 'Utilisateurs & droits' }).first().click(); await page.waitForTimeout(300);
  const fa = page.locator('main [data-activation] form');
  await fa.locator('input[aria-label="Identifiant"]').fill('julien'); await fa.locator('label', { hasText: 'Nom affiché' }).locator('input').fill('Julien Morel');
  await fa.locator('select[aria-label="Opérateur correspondant"]').selectOption({ label: 'Julien Morel' });
  await fa.locator('input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await fa.locator('input[aria-label="Confirmer le mot de passe"]').fill(MDP_ADMIN); await fa.locator('button[type=submit]').click(); await page.waitForTimeout(1500);
  await sheet().locator('label', { hasText: 'J’ai noté ce code' }).locator('input').check(); await sheet().locator('button:text-is("Terminer")').click(); await page.waitForTimeout(400);
  ok('Utilisateurs & droits : limites des identifiants dites (aide « securite-limites »)', (await page.locator('[data-securite-limites]').count()) === 1 && /Ils ne protègent pas les données contre une personne/.test(await txt(page.locator('[data-securite-limites]'))), (await txt(page.locator('[data-securite-limites]'))).slice(0, 160));
  // session signée avec sa date de connexion
  const s0 = await page.evaluate(() => JSON.parse(sessionStorage.getItem('oenotrack-session') || localStorage.getItem('oenotrack-session') || 'null'));
  ok('session : date de connexion « d » gardée et signée', !!s0 && s0.d > 0 && !!s0.sig && s0.verrou !== true, JSON.stringify(s0).slice(0, 160));
  // menus refermés au verrouillage
  await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(250);
  const ouvertAvant = await page.locator('[data-hdr-plus]').getAttribute('aria-expanded');
  await page.locator('[data-utilisateur]').click(); await page.waitForTimeout(250); await sheet().locator('button', { hasText: 'Verrouiller' }).click(); await page.waitForTimeout(600);
  ok('verrouillage : écran « Session verrouillée », menu « ⋯ » refermé dessous', (await page.locator('[data-verrou] [data-connexion]').count()) === 1 && (await page.locator('[data-hdr-plus]').getAttribute('aria-expanded')) !== 'true', `avant ${ouvertAvant}`);
  // essais manqués : 5 → 30 secondes, gardés après rechargement
  for (let i = 0; i < 4; i += 1) await login('', `faux-${i}`);
  ok('4 essais manqués : pas encore de délai', !/patientez/i.test(await erreur()) && !(await page.locator('[data-connexion] button[type=submit]').isDisabled()), await erreur());
  await login('', 'faux-4');
  ok('5e essai manqué : « patientez 30 secondes », bouton en attente', /5 essais manqués : patientez 30 secondes\./.test(await erreur()) && /Patientez \d+ s/.test(await txt(page.locator('[data-connexion] button[type=submit]'))) && (await page.locator('[data-connexion] button[type=submit]').isDisabled()), `${await erreur()} · ${await txt(page.locator('[data-connexion] button[type=submit]'))}`);
  const e1 = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-essais') || 'null'));
  ok('essais gardés sur l’appareil (nombre et fin du délai, jamais le mot de passe)', !!e1 && e1.n === 5 && e1.jusqua > Date.now() && Object.keys(e1).sort().join() === 'jusqua,le,n', JSON.stringify(e1));
  await page.reload(); await page.waitForTimeout(1500);
  ok('rechargement : le délai continue (plus de remise à zéro)', /Patientez \d+ s/.test(await txt(page.locator('[data-connexion] button[type=submit]'))) && (await page.locator('[data-connexion] button[type=submit]').isDisabled()), await txt(page.locator('[data-connexion] button[type=submit]')));
  // délai écoulé (simulé) → un essai de plus : 1 minute
  await page.evaluate(() => { const e = JSON.parse(localStorage.getItem('oenotrack-essais')); e.jusqua = Date.now() - 1000; localStorage.setItem('oenotrack-essais', JSON.stringify(e)); }); await page.reload(); await page.waitForTimeout(1500);
  await login('julien', 'faux-5');
  ok('6e essai manqué : délai croissant (1 minute)', /Nouvel essai manqué : patientez 1 minute\./.test(await erreur()), await erreur());
  await page.evaluate(() => { const e = JSON.parse(localStorage.getItem('oenotrack-essais')); e.jusqua = Date.now() - 1000; localStorage.setItem('oenotrack-essais', JSON.stringify(e)); }); await page.reload(); await page.waitForTimeout(1500);
  await login('julien', MDP_ADMIN);
  ok('bon mot de passe après le délai : connecté, compteur effacé', (await page.locator('[data-utilisateur]').count()) === 1 && (await page.evaluate(() => localStorage.getItem('oenotrack-essais'))) === null, await page.evaluate(() => localStorage.getItem('oenotrack-essais')));
  // session de plus de 30 jours : verrouillée (le mot de passe est redemandé)
  // 0.154.0-alpha.2 : session gelée dans le stockage (la fermeture de la page réécrirait la dernière activité réelle)
  await page.evaluate(() => { const s = sessionLire(); sessionEcrire({ ...s, d: Date.now() - 31 * 86400000, t: Date.now() }); const set = Storage.prototype.setItem; const rem = Storage.prototype.removeItem; Storage.prototype.setItem = function (k, v) { return k === 'oenotrack-session' ? undefined : set.call(this, k, v); }; Storage.prototype.removeItem = function (k) { return k === 'oenotrack-session' ? undefined : rem.call(this, k); }; }); await page.reload(); await page.waitForTimeout(1500);
  ok('session de plus de 30 jours : ouverture verrouillée', (await page.locator('[data-verrou] [data-connexion]').count()) === 1, (await txt(page.locator('[data-connexion]'))).slice(0, 80));
  await page.locator('[data-verrou] input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await page.locator('[data-verrou] button[type=submit]').click(); await page.waitForTimeout(900);
  const s1 = await page.evaluate(() => JSON.parse(sessionStorage.getItem('oenotrack-session') || localStorage.getItem('oenotrack-session') || 'null'));
  ok('… déverrouillée par le mot de passe : nouvelle date de connexion', (await page.locator('[data-verrou]').count()) === 0 && !!s1 && Date.now() - s1.d < 60000, s1 && new Date(s1.d).toISOString());
  // session retouchée à la main (date d'activité changée sans la signature) : déconnecté
  await page.evaluate(() => { const st = sessionStorage.getItem('oenotrack-session') ? sessionStorage : localStorage; const s = JSON.parse(st.getItem('oenotrack-session')); s.d = Date.now() - 86400000; st.setItem('oenotrack-session', JSON.stringify(s)); const set = Storage.prototype.setItem; const rem = Storage.prototype.removeItem; Storage.prototype.setItem = function (k, v) { return k === 'oenotrack-session' ? undefined : set.call(this, k, v); }; Storage.prototype.removeItem = function (k) { return k === 'oenotrack-session' ? undefined : rem.call(this, k); }; }); await page.reload(); await page.waitForTimeout(1500);
  ok('session retouchée (date de connexion changée sans la signature) : déconnecté', (await page.locator('[data-connexion]').count()) === 1 && (await page.locator('[data-verrou]').count()) === 0 && (await page.locator('[data-utilisateur]').count()) === 0, (await txt(page.locator('[data-connexion]'))).slice(0, 80));
  // anglais : message du délai
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); localStorage.setItem('oenotrack-essais', JSON.stringify({ n: 4, jusqua: 0, le: Date.now() })); }); await page.reload(); await page.waitForTimeout(1500);
  const fe = page.locator('[data-connexion] form'); await fe.locator('input:not([type=password]):not([type=checkbox])').first().fill('julien'); await fe.locator('input[type=password]').first().fill('faux-en'); await fe.locator('button[type=submit]').click(); await page.waitForTimeout(900);
  ok('anglais : « 5 failed attempts: wait 30 seconds. »', /5 failed attempts: wait 30 seconds\./.test(await txt(page.locator('[data-connexion]'))) && !/patientez/i.test(await txt(page.locator('[data-connexion]'))), (await txt(page.locator('[data-connexion]'))).slice(0, 240));
  console.log('ERREURS 4:', errors.join(' | ') || 'aucune'); if (errors.length) ko++; await browser.close();
}

// ===== 5. coffre de l'appareil : « Refermer le coffre quand la session se verrouille » =====
{
  const { browser, page, errors } = await open({ https: true, viewport: { width: 1360, height: 950 } });
  const sheet = () => page.locator('.overlay').last(); const MDP_ADMIN = 'Cave-2026!xy'; const MDP_APP = 'Phrase de l’appareil 2026';
  await allerSauvegarde(page);
  ok('coffre sans mot de passe : option absente', (await page.locator('[data-coffre-carte="appareil"]').count()) === 1 && (await page.locator('[data-coffre-verrou]').count()) === 0);
  await page.locator('[data-coffre-carte] button', { hasText: 'Demander un mot de passe à l’ouverture…' }).click(); await page.waitForTimeout(250);
  await sheet().locator('input[type=password]').nth(0).fill(MDP_APP); await sheet().locator('input[type=password]').nth(1).fill(MDP_APP); await sheet().locator('button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(4500);
  ok('mot de passe de l’appareil activé : option « Refermer le coffre quand la session se verrouille » (décochée)', (await page.locator('[data-coffre-carte="mdp"]').count()) === 1 && (await page.locator('[data-coffre-verrou]').count()) === 1 && !(await page.locator('[data-coffre-verrou] input').isChecked()));
  await page.locator('[data-coffre-verrou] input').check(); await page.waitForTimeout(300);
  ok('option cochée : gardée sur cet appareil', !!(await page.evaluate(() => localStorage.getItem('oenotrack-coffre-verrou'))) && (await page.locator('[data-coffre-verrou] input').isChecked()), await page.evaluate(() => localStorage.getItem('oenotrack-coffre-verrou')));
  // identifiants, puis verrouillage : la page est rechargée et le coffre redemande son mot de passe
  await page.locator('main button', { hasText: 'Utilisateurs & droits' }).first().click(); await page.waitForTimeout(300);
  const fa = page.locator('main [data-activation] form');
  await fa.locator('input[aria-label="Identifiant"]').fill('julien'); await fa.locator('label', { hasText: 'Nom affiché' }).locator('input').fill('Julien Morel');
  await fa.locator('select[aria-label="Opérateur correspondant"]').selectOption({ label: 'Julien Morel' });
  await fa.locator('input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await fa.locator('input[aria-label="Confirmer le mot de passe"]').fill(MDP_ADMIN); await fa.locator('button[type=submit]').click(); await page.waitForTimeout(2000);
  await sheet().locator('label', { hasText: 'J’ai noté ce code' }).locator('input').check(); await sheet().locator('button:text-is("Terminer")').click(); await page.waitForTimeout(600);
  await page.locator('[data-utilisateur]').click(); await page.waitForTimeout(250); await sheet().locator('button', { hasText: 'Verrouiller' }).click(); await page.waitForTimeout(4000);
  ok('verrouillage : coffre refermé (« Œnotrack est verrouillé »), rien d’affiché avant le mot de passe de l’appareil', (await page.locator('[data-coffre="verrouille"]').count()) === 1 && (await page.locator('#tab-params').count()) === 0 && (await page.locator('[data-utilisateur]').count()) === 0);
  await page.locator('[data-coffre] input[type=password]').fill(MDP_APP); await page.locator('[data-coffre] button[type=submit]').click(); await page.waitForTimeout(4000);
  ok('mot de passe de l’appareil : la session reste verrouillée (mot de passe du compte ensuite)', (await page.locator('[data-verrou] [data-connexion]').count()) === 1, (await txt(page.locator('[data-connexion]'))).slice(0, 80));
  await page.locator('[data-verrou] input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await page.locator('[data-verrou] button[type=submit]').click(); await page.waitForTimeout(1500);
  ok('… puis déverrouillée : données ouvertes', (await page.locator('[data-verrou]').count()) === 0 && (await page.locator('[data-utilisateur]').count()) === 1);
  console.log('ERREURS 5:', vraies(errors).join(' | ') || 'aucune'); if (vraies(errors).length) ko++; await browser.close();
}

console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt164 : TOUT PASSE'); process.exit(ko ? 1 : 0);
