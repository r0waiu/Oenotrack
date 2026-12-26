// 0.203.0-alpha.1 (lot c) : une saisie validée survit à un navigateur tué, lettre par quai de pesée, sauvegarde confirmée et contrôlée,
// base abîmée signalée à l'ouverture. Données fictives. Le navigateur tué est lancé par ce test, avec un profil à lui.
import fs from 'fs'; import path from 'path'; import { execFileSync } from 'child_process'; import { createRequire } from 'module';
import { open } from './ui.mjs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true }); fs.mkdirSync(SC + '/dl', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const vraies = (errs) => errs.filter((x) => !/Failed to load resource/.test(x));
const ici = path.dirname(new URL(import.meta.url).pathname);
{ // ---------- 1. navigateur tué juste après une saisie validée
  const require = createRequire(import.meta.url); const { chromium } = require('/opt/npm-tools/node_modules/playwright');
  const html = ('<!doctype html><html lang="fr"><head><meta charset="utf-8"></head><body>' + fs.readFileSync(path.join(ici, '..', 'dist', 'cuverie.html'), 'utf8').replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '') + '</body></html>').replace(/ integrity="sha384-[^"]+"/g, '');
  const shim = (f) => fs.readFileSync(path.join(ici, 'shim', f), 'utf8'); const profil = path.resolve(SC, `profil-t300-${process.pid}`); fs.mkdirSync(profil, { recursive: true });
  const lancer = async () => {
    const ctx = await chromium.launchPersistentContext(profil, { viewport: { width: 1440, height: 950 }, locale: 'fr-FR', ignoreHTTPSErrors: true });
    await ctx.route('**/*', async (route) => { const u = route.request().url();
      if (u.startsWith('https://app.test/')) return /config\.json/.test(u) ? route.fulfill({ contentType: 'application/json', body: '{}' }) : route.fulfill({ contentType: 'text/html', body: html });
      if (u.includes('react-dom')) return route.fulfill({ contentType: 'text/javascript', body: '' });
      if (u.includes('/react/') || u.includes('/react@')) return route.fulfill({ contentType: 'text/javascript', body: shim('react-shim.js') });
      if (u.includes('tailwindcss')) return route.fulfill({ contentType: 'text/javascript', body: shim('tw.js') });
      if (u.includes('fonts.g')) return route.fulfill({ contentType: 'text/css', body: '' }); return route.abort(); });
    await ctx.addInitScript(() => { try { if (!localStorage.getItem('oenotrack-accueil')) localStorage.setItem('oenotrack-accueil', 'vu'); } catch (e) { /* page vide */ } try { Object.defineProperty(HTMLScriptElement.prototype, 'integrity', { configurable: true, get() { return ''; }, set() {} }); } catch (e) { /* déjà posé */ } window.__oenotrackTests = true; window.__baseSansExemple = true; window.__jeuHistorique = true; });
    const page = ctx.pages()[0] || await ctx.newPage(); await page.goto('https://app.test/'); await page.waitForFunction(() => typeof coffreInfo === 'function' && coffreInfo().etat !== 'inactif' && !!document.querySelector('#tab-params'), null, { timeout: 60000 }); await page.waitForTimeout(700); return { ctx, page };
  };
  const tuer = async () => { try { execFileSync('pkill', ['-9', '-f', '--', profil]); } catch (e) { /* déjà arrêté */ } await new Promise((r) => setTimeout(r, 900)); fs.rmSync(path.join(profil, 'SingletonLock'), { force: true }); };
  const lire = (page) => page.evaluate(() => { const d = JSON.parse(coffreLire(STORAGE_KEY)); return { nom: d.entreprise.nom, ville: d.entreprise.adresse, n: d.ops.length, seq: d.meta.seq, reprise: _coffre.reprise }; });
  // la saisie passe par les vrais champs de Paramètres › Identité de la société
  const saisir = async (page, nom) => { await page.locator('#tab-params').click(); await page.waitForTimeout(400); await page.evaluate(() => window.__ouvrirParams && window.__ouvrirParams()); const B = page.locator('main [role=tab], main [data-params-item]').filter({ hasText: /Société|Identité/ }).first(); await B.click(); await page.waitForTimeout(400);
    const C = page.locator('main').getByLabel(/^(Nom|Raison sociale)/).first(); await C.fill(nom); await C.press('Tab'); await page.waitForFunction((v) => { try { return JSON.parse(coffreLire(STORAGE_KEY)).entreprise.nom === v; } catch (e) { return false; } }, nom, { timeout: 8000 }); };
  let S = await lancer(); const av = await lire(S.page); await saisir(S.page, 'Maison Fictive Un'); await S.page.evaluate(() => coffreAttendre()); await tuer();
  S = await lancer(); let L = await lire(S.page); ok('1. navigateur tué aussitôt après « Enregistré » : la saisie est là à la réouverture', L.nom === 'Maison Fictive Un' && L.n === av.n, L);
  await saisir(S.page, 'Maison Fictive Deux'); await S.page.evaluate(() => coffreAttendre()); await tuer();
  S = await lancer(); L = await lire(S.page); ok('1. tué une seconde fois : la dernière saisie, jamais l’avant-dernière', L.nom === 'Maison Fictive Deux' && L.n === av.n, L);
  { const I = await S.page.evaluate(async () => { const B = await coffreBaseLireIdb(); const t = JSON.stringify(B) || ''; return { cle: !!(B && B.env), clair: /Maison Fictive/.test(t), taille: t.length }; }); ok('1. la copie du disque est chiffrée', I.cle && !I.clair, I); }
  await S.ctx.close(); S = await lancer(); L = await lire(S.page); ok('1. fermé normalement puis rouvert : même base, pas d’opération en double', L.nom === 'Maison Fictive Deux' && L.n === av.n, L);
  await S.ctx.close(); fs.rmSync(profil, { recursive: true, force: true });
}
{ // ---------- 2. un seul quai : numéros sans lettre ; deux quais : A-12, B-12
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: '2026-09-20T09:00:00' }); page.setDefaultTimeout(12000);
  const lireDb = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const F = page.locator('[role=dialog]').first();
  const onglet = async (re) => { await page.click('#tab-pressoir'); await page.waitForTimeout(400); await page.locator('main .subtab', { hasText: re }).first().click(); await page.waitForTimeout(500); };
  const peser = async (kg) => { await onglet(/Pesées/); await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500); const t = await txt(F);
    const C = F.locator('[data-champ="cruId"] input').first(); if (await C.count()) { await C.click(); await page.waitForTimeout(250); await page.locator('[role=option]').nth(1).click(); }
    const P = F.locator('[data-champ="cepageId"] input').first(); if (await P.count()) { await P.click(); await page.waitForTimeout(250); await page.locator('[role=option]').nth(1).click(); }
    await F.locator('[data-champ="kg"] input').first().fill(String(kg)); await F.locator('button', { hasText: 'Peser et valider' }).click(); await page.waitForTimeout(900); const e = await F.count() ? await txt(F) : ''; for (let i = 0; i < 4 && await page.locator('[role=dialog]').count(); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(250); } return { t, e }; };
  const lettre = async (v) => { await page.locator('input[aria-label="Lettre de cet appareil"]').click(); await page.waitForTimeout(250); await page.locator('[role=option]').getByText(v || 'Choisie d’office', { exact: true }).first().click(); };
  const derniere = async () => { const d = await lireDb(); const o = d.ops.filter((x) => x.type === 'apport' && x.pesee).pop(); return { n: o.pesee.num, q: o.pesee.quai, kg: o.kg }; };
  await onglet(/Réglages/); ok('2. un seul appareil : numéros sans lettre', /^n° \d+$/.test(await txt(page.locator('[data-quai-prochain]'))) && await page.locator('[data-quai-autres]').count() === 0, await txt(page.locator('[data-quai-lettre]')));
  const p1 = await peser(1010); let x = await derniere(); ok('2. … pesée « n° 5 », l’appareil est noté avec elle', x.kg === 1010 && x.n === 5 && x.q && /n° 5\b/.test(p1.t), [x, p1.t.slice(0, 200), p1.e.slice(0, 300)]);
  // un second appareil, resté sans réseau, a donné le même numéro 5 ; ses pesées arrivent
  const autre = await page.evaluate(() => { const moi = quaiAppareil(); const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const S = d.ops.find((o) => o.type === 'apport' && o.pesee && o.kg === 1010); quaiAppareilPoser({ ap: 'autre-quai-fictif', lettre: '' });
    const e = JSON.parse(JSON.stringify(d)); e.ops = e.ops.filter((o) => o.id !== S.id); e.ops.forEach((o) => { if (o.pesee) delete o.pesee.quai; }); const r = peseeSave(e, { date: '2026-09-20', heure: '08:30', cruId: S.cruId, cepageId: S.cepageId, qualifId: 'conv', kg: '2020', etat: 'sain', valider: true }, null, { par: '', maintenant: '2026-09-20T08:30:00Z' });
    quaiAppareilPoser(moi); const o = e.ops.find((z) => z.kg === 2020); if (o) { o.id = `${o.id}-quai2`; d.ops.push(o); d.meta.seq += 40; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); } return { ok: r.ok, msg: r.msg, n: o && o.pesee.num }; });
  await page.reload(); await page.waitForTimeout(1800);
  await onglet(/Réglages/); const suiv = await txt(page.locator('[data-quai-prochain]')); ok('2. un second appareil pèse : la lettre arrive d’office', autre.ok && autre.n === 5 && /^n° [A-Z]-\d+$/.test(suiv), [autre, suiv]); await page.screenshot({ path: SC + '/shots/t300-quais.png' });
  { const p = await page.locator('[data-quai-autres]').getAttribute('data-quai-autres'); await lettre(p[0]); await page.waitForTimeout(400); ok('2. lettre d’un autre appareil : avertissement', await page.locator('[data-quai-lettre-prise]').count() === 1, p); await lettre(''); await page.waitForTimeout(300); }
  const p2 = await peser(1030); x = await derniere(); const A = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.ops.filter((o) => o.type === 'apport' && o.pesee && [1010, 2020, 1030].includes(o.kg)).map((o) => [o.kg, regNum(o)]); });
  ok('2. la pesée suivante porte sa lettre', x.kg === 1030 && /^[A-Z]-\d+$/.test(A.find((z) => z[0] === 1030)[1]) && p2.t.includes(A.find((z) => z[0] === 1030)[1]), [A, p2.t.slice(0, 160), p2.e.slice(0, 200)]);
  ok('2. les numéros déjà donnés n’ont pas changé', A.find((z) => z[0] === 1010)[1] === '5' || A.find((z) => z[0] === 1010)[1] === 5, A);
  await onglet(/Journal/); ok('2. les deux « 5 » en double sont signalés', /N° en double/i.test(await txt(page.locator('main'))) && /n° 5\b/.test(await txt(page.locator('main'))));
  await page.locator('main button', { hasText: 'Nouveau n°' }).first().click(); await page.waitForTimeout(900);
  { const T = (await page.locator('.toast').allInnerTexts()).join(' '); const D = page.locator('[role=dialog]'); const m = await D.count() ? await txt(D.last()) : ''; if (await D.count()) { const inp = D.last().locator('textarea, input[type=text]').first(); if (await inp.count()) await inp.fill('Deux quais sans réseau'); await D.last().locator('button.btn-primary, [data-cfm-ok]').last().click(); await page.waitForTimeout(800); }
    const j = (await lireDb()).journalPressoir.slice(-1)[0]; ok('2. « Nouveau n° » : le changement est tracé, ancien et nouveau', /n° 5 devient n° [A-Z]-\d+/.test(JSON.stringify(j)), [j, T, m.slice(0, 200)]); }
  ok('2. plus de numéro en double', !/N° en double/i.test(await txt(page.locator('main'))));
  await onglet(/Réglages/); { const suite = await txt(page.locator('[data-quai-prochain]')); ok('2. la lettre reste jusqu’à la fin de la vendange', /^n° [A-Z]-\d+$/.test(suite) && suite.slice(3, 4) === A.find((z) => z[0] === 1030)[1].slice(0, 1), [suite, await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return [quaiAppareil(), d.ops.filter((o) => (o.pesee || {}).quai && o.date > '2026-08').map((o) => [o.kg, o.pesee.num, o.pesee.quai, o.pesee.saisiLe])]; })]); } await lettre('K'); await page.waitForTimeout(500);
  ok('2. lettre choisie : reprise aussitôt, réglage de cet appareil seulement', /^n° K-\d+$/.test(await txt(page.locator('[data-quai-prochain]'))) && !/"K"/.test(JSON.stringify((await lireDb()).settings)), await txt(page.locator('[data-quai-prochain]')));
  // corriger une pesée ne change pas son numéro
  const c = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const o = d.ops.find((z) => z.kg === 1030); const a = regNum(o); const r = peseeSave(d, { ...o, ...o.pesee, kg: '1040', valider: true }, o.id, { motif: 'Erreur de lecture', par: '', maintenant: '2026-09-20T10:00:00Z' }); return { ok: r.ok, msg: r.msg, a, b: regNum(d.ops.find((z) => z.id === o.id)) }; }); ok('2. corriger une pesée garde son numéro', c.ok && c.a === c.b, c);
  ok('2. aucune erreur de page', vraies(errors).length === 0, vraies(errors)); await browser.close();
}
let sauv = null;
{ // ---------- 3. sauvegarde : confirmée par la personne, puis contrôlée à l'import
  const { browser, page, errors } = await open({ reel: true, https: true, viewport: { width: 1280, height: 950 }, date: '2026-11-21T10:00:00' }); page.setDefaultTimeout(12000);
  const aller = async () => { await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: 'Sauvegarde' }).click(); await page.waitForTimeout(500); }; await aller();
  const date = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).meta.derniereExport || '');
  const exporter = async (bouton) => { const [dl] = await Promise.all([page.waitForEvent('download'), page.locator('main button', { hasText: '⬇ Exporter la base complète' }).first().click()]); const p = path.join(SC, 'dl', `t300-${Date.now()}.json`); await dl.saveAs(p); await page.locator('[data-sauvegarde-confirmer]').waitFor(); const t = await txt(page.locator('[role=dialog], .overlay').last()); await page.locator(bouton).click(); await page.waitForTimeout(700); return { p, t }; };
  const d0 = await date(); let r = await exporter('[data-cfm-annuler]'); ok('3. après la sauvegarde : « est-elle bien enregistrée ? », et le fichier non chiffré est dit', /bien enregistrée/.test(r.t) && /chiffré/.test(r.t), r.t); ok('3. « Non, je ne la trouve pas » : le rappel de sauvegarde reste dû', await date() === d0, [d0, await date()]);
  r = await exporter('[data-cfm-ok]'); ok('3. « Oui, elle est enregistrée » : date notée', !!(await date()) && await date() !== d0, await date()); sauv = r.p; const J = JSON.parse(fs.readFileSync(sauv, 'utf8')); ok('3. même format qu’avant, avec son empreinte', J.format === 'oenotrack-sauvegarde' && !!J.db && J.empreintes && /^[0-9a-f]{64}$/.test(J.empreintes.db), J.empreintes);
  const importer = async (f) => { await page.locator('input[type=file][aria-label="Fichier de sauvegarde à importer"]').setInputFiles(f); await page.locator('[data-restaurer-corps]').waitFor(); const t = await txt(page.locator('[data-restaurer-corps]')); await page.locator('[data-cfm-annuler]').click(); await page.waitForTimeout(400); return t; };
  ok('3. import du bon fichier : aucun avertissement', !/abîm/.test(await importer(sauv)));
  const abime = path.join(SC, 'dl', 't300-abime.json'); { const t = fs.readFileSync(sauv, 'utf8'); const i = t.indexOf('"volMax":'); fs.writeFileSync(abime, `${t.slice(0, i)}"volMax":9${t.slice(i + 9)}`); } { const t = await importer(abime); ok('3. fichier abîmé : dit avant de remplacer quoi que ce soit', /abîmé depuis son enregistrement/.test(t), t); }
  const page2 = path.join(SC, 'dl', 't300-remis.json'); fs.writeFileSync(page2, JSON.stringify(J, null, 2)); ok('3. fichier seulement remis en page : accepté', !/abîm/.test(await importer(page2)));
  const vieux = path.join(SC, 'dl', 't300-ancien.json'); { const o = { ...J }; delete o.empreintes; fs.writeFileSync(vieux, JSON.stringify(o)); } ok('3. sauvegarde d’une version antérieure, sans empreinte : acceptée', !/abîm/.test(await importer(vieux)));
  const tronque = path.join(SC, 'dl', 't300-tronque.json'); fs.writeFileSync(tronque, fs.readFileSync(sauv, 'utf8').slice(0, 9000)); const av = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.length); await page.locator('input[type=file][aria-label="Fichier de sauvegarde à importer"]').setInputFiles(tronque); await page.waitForTimeout(1200); { const t = await txt(page.locator('body')); ok('3. fichier coupé : refusé, rien n’a changé', await page.locator('[data-restaurer-corps]').count() === 0 && await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.length) === av && /(illisible|abîmé|incomplet|n'est pas|n’est pas)/i.test(t), t.slice(-300)); }
  ok('3. aucune erreur de page', vraies(errors).length === 0, vraies(errors)); await browser.close();
}
{ // ---------- 4. base abîmée, en anglais, au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, date: '2026-09-20T09:00:00' });
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.contenants.splice(1, 0, null); d.lots.push(null, null); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }); await page.reload(); await page.waitForTimeout(1600);
  const B = page.locator('[data-base-reparee]'); ok('4. éléments vides écartés à l’ouverture : dit, avec leur nombre', await B.count() === 1 && await B.getAttribute('data-base-reparee') === 'contenants:1,lots:2', await B.count() ? await B.getAttribute('data-base-reparee') : 0); await page.screenshot({ path: SC + '/shots/t300-reparee.png' });
  await page.locator('[data-base-reparee-masquer]').click(); await page.waitForTimeout(300); ok('4. … puis masqué', await B.count() === 0); ok('4. aucune erreur de page', vraies(errors).length === 0, vraies(errors)); await browser.close();
  const T = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: '2026-09-20T09:00:00', init: () => { localStorage.setItem('oenotrack-langue', 'en'); } }); T.page.setDefaultTimeout(12000);
  await T.page.click('#tab-pressoir'); await T.page.waitForTimeout(500); await T.page.locator('main .subtab', { hasText: /Settings/ }).first().click(); await T.page.waitForTimeout(600); const c = T.page.locator('[data-quai-lettre]'); const t = await txt(c); await c.scrollIntoViewIfNeeded(); await T.page.screenshot({ path: SC + '/shots/t300-tel-en.png' });
  ok('4. en anglais au téléphone : carte traduite', (await c.locator('input[role=combobox]').first().inputValue()) === 'Chosen automatically' && !/appareil|quai |pèsent|numéro/i.test(t) && /device/i.test(t), t); ok('4. rien ne dépasse de l’écran', await T.page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)); ok('4. aucune erreur au téléphone', vraies(T.errors).length === 0, vraies(T.errors)); await T.browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout passe'); process.exit(ko ? 1 : 0);
