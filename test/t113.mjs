// 0.56.0-alpha.1 : visite guidée revue (chaque chapitre parcouru de bout en bout au bureau, sur tablette et au téléphone : aucune étape
// sautée, cible mise en avant, bulle dans l'écran, précédent, sommaire, passer, Échap ; « ⋯ » de l'en-tête ouvert puis refermé au
// téléphone ; base vide) et guides « Comment faire ? » (sans IA : thèmes, recherche, guide, « Ouvrir l'écran », « Me montrer » une étape
// puis tout le guide avec retour au guide, pour chacun des guides ; anglais). Données fictives (jeu d'exemple).
import { open, reglerVignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const VP = { bureau: { width: 1360, height: 900 }, tablette: { width: 820, height: 1180 }, telephone: { width: 390, height: 844 } };
// attend l'étape suivante (rang différent de `avant`, bulle prête) ou la fin (sommaire, guide)
const attendre = (page, avant, fin) => page.waitForFunction(([n, f]) => document.querySelector(f) || (document.querySelector('[data-visite-cote]') && document.querySelector('[data-visite]') && document.querySelector('[data-visite]').getAttribute('data-visite') !== String(n)), [avant, fin], { timeout: 9000 }).catch(() => {});
async function etat(page) {
  return page.evaluate(() => { const v = document.querySelector('[data-visite]'); const b = document.querySelector('[data-visite-cote]'); const h = document.querySelector('.visite-cible');
    const r = b && b.getBoundingClientRect(); const hr = h && h.getBoundingClientRect();
    return { rang: v ? Number(v.getAttribute('data-visite')) : 0, chap: v ? v.getAttribute('data-visite-chap') : '', titre: b ? (b.querySelector('.font-semibold') || {}).textContent : '', halo: !!(hr && hr.width > 0 && hr.height > 0),
      dedans: !!r && r.left >= -1 && r.top >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1, large: document.documentElement.scrollWidth <= innerWidth + 1 }; });
}
async function ouvrirVisite(page) {
  if (!(await page.locator('[data-visite-bouton]').isVisible())) { await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(200); }
  await page.locator('[data-visite-bouton]').click(); await page.waitForSelector('[data-visite-sommaire]'); await page.waitForTimeout(200);
}
// parcourt un chapitre seul ; renvoie les rangs vus et les étapes sans mise en avant ou hors de l'écran
async function chapitre(page, id) {
  if (!(await page.locator('[data-visite-sommaire]').count())) await ouvrirVisite(page);
  await page.locator(`[data-visite-chapitre="${id}"]`).click();
  const vus = []; const pb = []; let fin = false; let avant = 0;
  for (let k = 0; k < 40; k++) { // 0.124.0-alpha.1 : le chapitre Paramètres a 20 étapes (plus la fin)
    await attendre(page, avant, '[data-visite-sommaire]'); await page.waitForTimeout(120);
    if (await page.locator('[data-visite-sommaire]').count()) { fin = true; break; }
    const e = await etat(page); if (!e.rang || vus.includes(e.rang)) break; vus.push(e.rang); avant = e.rang;
    if (!e.halo || !e.dedans || !e.large) pb.push({ rang: e.rang, titre: e.titre, halo: e.halo, dedans: e.dedans, large: e.large });
    await page.locator('[data-visite-suivant]').click();
  }
  return { vus, pb, fin };
}
// déclarations de tirage : documents expérimentaux activés (sinon chapitre et guide les sautent, comme dans l'application)
async function activerDeclarations(page) {
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.experimental = { ...(d.settings.experimental || {}), declarationsTirage: true }; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500);
}
const N = {}; // nombre d'étapes par chapitre (moteur : étapes conditionnelles comprises selon la base)
for (const [nom, viewport] of Object.entries(VP)) {
  const { browser, page, errors } = await open({ viewport }); await activerDeclarations(page);
  if (!N.prise) Object.assign(N, await page.evaluate(() => Object.fromEntries(visiteChapitres(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).map((c) => [c.id, c.etapes.length]))));
  await ouvrirVisite(page);
  const chaps = await page.locator('[data-visite-chapitre]').evaluateAll((e) => e.map((x) => x.getAttribute('data-visite-chapitre')));
  ok(`${nom} : sommaire avec les ${Object.keys(N).length} chapitres`, Object.keys(N).every((c) => chaps.includes(c)), chaps);
  const liste = nom === 'tablette' ? ['prise', 'tirage', 'cave', 'degorgement', 'trace', 'params'] : chaps;
  const rapport = {};
  for (const id of liste) { const r = await chapitre(page, id); const seq = r.vus.join(','); const att = Array.from({ length: N[id] }, (_, i) => i + 1).join(',');
    if (seq !== att || r.pb.length || !r.fin) rapport[id] = { vus: seq, attendu: att, pb: r.pb, fin: r.fin }; }
  ok(`${nom} : chaque chapitre parcouru de bout en bout, aucune étape sautée, cible mise en avant, bulle dans l’écran, aucune page plus large que l’écran`, Object.keys(rapport).length === 0, rapport);
  if (nom === 'telephone') {
    await page.locator('[data-visite-chapitre="prise"]').click(); let avant = 0; let ouvert = false;
    for (let k = 0; k < 7; k++) { await attendre(page, avant, '[data-visite-sommaire]'); await page.waitForTimeout(150); const e = await etat(page); avant = e.rang;
      if (e.rang === 5) { ouvert = (await page.locator('[data-hdr-plus]').getAttribute('aria-expanded')) === 'true'; await page.screenshot({ path: `${SC}/shots/t113-tel-etat.png` }); }
      if (e.rang === 7) break; await page.locator('[data-visite-suivant]').click(); }
    ok('téléphone : « État de l’appareil » ouvre le menu « ⋯ » de l’en-tête et le montre', ouvert);
    await page.locator('[data-visite-passer]').first().click(); await page.waitForTimeout(400);
    ok('… visite fermée : le menu « ⋯ » est refermé', (await page.locator('.visite').count()) === 0 && (await page.locator('[data-hdr-plus]').getAttribute('aria-expanded')) === 'false');
  }
  if (nom === 'bureau') {
    // précédent, sommaire, passer, Échap
    await page.locator('[data-visite-chapitre="tirage"]').click(); await attendre(page, 0, '[data-visite-sommaire]'); await page.locator('[data-visite-suivant]').click(); await attendre(page, 1, '[data-visite-sommaire]'); await page.locator('[data-visite-suivant]').click(); await attendre(page, 2, '[data-visite-sommaire]'); await page.waitForTimeout(150);
    const e3 = await etat(page); await page.getByRole('button', { name: '← Précédent' }).click(); await attendre(page, 3, '[data-visite-sommaire]'); await page.waitForTimeout(150); const e2 = await etat(page);
    ok('Tirages : « Suivant » puis « ← Précédent » (étape 3 → 2, Levains)', e3.rang === 3 && e3.titre === 'Fonte de liqueur' && e2.rang === 2 && e2.titre === 'Levains', { e3, e2 });
    await page.keyboard.press('ArrowRight'); await attendre(page, 2, '[data-visite-sommaire]'); await page.waitForTimeout(150);
    ok('… flèche droite : étape suivante', (await etat(page)).rang === 3);
    await page.locator('[data-visite-retour]').click(); await page.waitForTimeout(300);
    ok('… « Sommaire » ramène au sommaire', (await page.locator('[data-visite-sommaire]').count()) === 1);
    await page.locator('[data-visite-chapitre="cave"]').click(); await attendre(page, 0, '[data-visite-sommaire]'); await page.locator('[data-visite-passer]').first().click(); await page.waitForTimeout(300);
    ok('… « Passer » ferme la visite', (await page.locator('.visite').count()) === 0);
    await ouvrirVisite(page); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
    ok('… Échap ferme le sommaire', (await page.locator('.visite').count()) === 0);
  }
  ok(`${nom} : aucune erreur dans la page`, errors.length === 0, errors);
  await browser.close();
}
// ---- base vide (première configuration « base vide ») : chapitres sans cible sautés sans blocage
{
  const { browser, page, errors } = await open({ viewport: VP.bureau });
  await page.evaluate(() => { const d = emptyDb(); d.settings.personnalisation = { mode: 'basique', reponses: {}, le: new Date().toISOString() }; d.settings.experimental = { declarationsTirage: true }; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500); await ouvrirVisite(page);
  const r = await chapitre(page, 'cuverie');
  ok('base vide : Cuverie parcourue jusqu’au bout (plan remplacé par l’invite « Créer votre premier contenant », légende absente sautée)', r.fin && r.vus.length >= 4 && r.pb.length === 0, r);
  const t2 = await chapitre(page, 'tirage');
  ok('base vide : Tirages parcouru de bout en bout (8 étapes ; 0.141.0-alpha.1 : lots tirés dans la Cave)', t2.fin && t2.vus.length === 8 && t2.pb.length === 0, t2);
  ok('base vide : aucune erreur', errors.length === 0, errors); await browser.close();
}
// ---- guides « Comment faire ? »
async function ouvrirAide(page) {
  // 0.76.0-alpha.1 : au téléphone, « Comment faire ? » est dans le menu de la barre du bas
  if (!(await page.locator('[data-aide-bouton]').isVisible())) { await page.locator('[data-barre-basse-item="menu"]').click(); await page.waitForTimeout(250); await page.locator('[data-menu-aide]').click(); }
  else await page.locator('[data-aide-bouton]').click(); await page.waitForSelector('[data-comment-faire]'); await page.waitForTimeout(200);
}
async function montrerTout(page, gid) {
  // 0.198.0-alpha.1 (audit E-m17) : un guide sans cible est signalé, le test continue
  if (!(await page.locator('[data-guide-montrer-tout]').count())) return { vus: [], pb: ['aucune étape à montrer'], retour: true };
  await page.locator('[data-guide-montrer-tout]').click(); const vus = []; const pb = []; let retour = false; let avant = 0;
  for (let k = 0; k < 24; k++) {
    await attendre(page, avant, `[data-guide="${gid}"]`); await page.waitForTimeout(120);
    if (await page.locator(`[data-guide="${gid}"]`).count()) { retour = true; break; }
    const e = await etat(page); if (!e.rang || vus.includes(e.rang)) break; vus.push(e.rang); avant = e.rang;
    if (!e.halo || !e.dedans) pb.push({ rang: e.rang, titre: e.titre, halo: e.halo, dedans: e.dedans });
    await page.locator('[data-visite-suivant]').click();
  }
  return { vus, pb, retour };
}
// ---- vignoble avec rouges, vins doux et cuve close : étapes conditionnelles de la visite (Pressoir, Mise en bouteille) et guides propres
{
  const { browser, page, errors } = await open({ viewport: VP.bureau });
  await reglerVignoble(page, 'loire', ['blanc', 'rouge', 'doux', 'cuve_close']); await page.waitForTimeout(400);
  const n = await page.evaluate(() => Object.fromEntries(visiteChapitres(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).map((c) => [c.id, c.etapes.map((e) => e.titre)])));
  ok('profil rouges, doux, cuve close : étapes « Vendanges rouges », « Tries des vins doux » et « Cuves closes » proposées', n.pressoir.includes('Vendanges rouges') && n.pressoir.includes('Tries des vins doux') && n.mise && n.mise.includes('Cuves closes'), n);
  await ouvrirVisite(page); const rap = {};
  for (const id of ['pressoir', 'mise']) { const r = await chapitre(page, id); const att = Array.from({ length: n[id].length }, (_, i) => i + 1).join(',');
    if (r.vus.join(',') !== att || r.pb.length || !r.fin) rap[id] = { vus: r.vus.join(','), attendu: att, pb: r.pb, fin: r.fin }; }
  ok('… Pressoir et Mise en bouteille parcourus de bout en bout avec ces étapes', Object.keys(rap).length === 0, rap);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const G = await page.evaluate(() => guidesListe(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).filter((g) => ['rouge', 'doux', 'cuve-close', 'enrichissement', 'cahier'].includes(g.id)).map((g) => ({ id: g.id, n: guideParcours(g).length })));
  ok('… guides des rouges, des vins doux et de la cuve close proposés', ['rouge', 'doux', 'cuve-close'].every((id) => G.some((g) => g.id === id)), G);
  await ouvrirAide(page); const rg = {};
  for (const g of G) {
    if (!(await page.locator('[data-comment-faire]').count())) await ouvrirAide(page);
    if (await page.locator('[data-guide-retour]').count()) { await page.locator('[data-guide-retour]').click(); await page.waitForTimeout(150); }
    await page.locator(`[data-guide-ouvrir-guide="${g.id}"]`).click(); await page.waitForTimeout(200);
    const r = await montrerTout(page, g.id); const att = Array.from({ length: g.n }, (_, i) => i + 1).join(',');
    if (r.vus.join(',') !== att || r.pb.length || !r.retour) rg[g.id] = { vus: r.vus.join(','), attendu: att, pb: r.pb, retour: r.retour };
  }
  ok('… « Me montrer tout le guide » : rouges, vins doux, cuve close, enrichissement, cahier des charges — toutes les étapes, retour au guide', Object.keys(rg).length === 0, rg);
  ok('… aucune erreur', errors.length === 0, errors); await browser.close();
}
for (const [nom, viewport] of [['bureau', VP.bureau], ['telephone', VP.telephone]]) {
  const { browser, page, errors } = await open({ viewport }); await activerDeclarations(page);
  const G = await page.evaluate(() => guidesListe(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).map((g) => ({ id: g.id, titre: g.titre, n: guideParcours(g).length })));
  await ouvrirAide(page);
  if (nom === 'bureau') {
    const t = await txt(page.locator('[data-comment-faire]'));
    ok('Comment faire ? : sans IA, message d’invitation et guides lisibles ; huit thèmes, tous les guides', (await page.locator('[data-aide-sans-ia]').count()) === 1 && (await page.locator('[data-assistant-aide]').count()) === 0 && (await page.locator('[data-guides-theme]').count()) === 8 && (await page.locator('[data-guide-ouvrir-guide]').count()) === G.length && G.length >= 20 && /Tirage & prise de mousse/i.test(t));
    await page.screenshot({ path: `${SC}/shots/t113-guides.png` });
    await page.getByLabel('Chercher un guide').fill('pompe doseuse'); await page.waitForTimeout(300);
    const ids = await page.locator('[data-guide-ouvrir-guide]').evaluateAll((e) => e.map((x) => x.getAttribute('data-guide-ouvrir-guide')));
    ok('… recherche « pompe doseuse » : le guide mixtion / pompe, pas les autres', ids.includes('mixtion-pompe') && ids.length < G.length, ids);
    await page.getByLabel('Chercher un guide').fill('zzzz'); await page.waitForTimeout(250);
    ok('… aucun résultat : message', (await page.locator('[data-guides-aucun]').count()) === 1);
    await page.getByLabel('Chercher un guide').fill(''); await page.waitForTimeout(200);
    await page.locator('[data-guide-ouvrir-guide="levain"]').click(); await page.waitForTimeout(300);
    ok('… guide « levain » : titre, étapes numérotées, « Ouvrir l’écran » et « Me montrer »', /Préparer et propager un levain de tirage/.test(await txt(page.locator('[data-guide="levain"]'))) && (await page.locator('[data-guide-etape]').count()) === 4 && (await page.locator('[data-guide-ouvrir]').count()) === 4 && (await page.locator('[data-guide-montrer]').count()) === 4);
    await page.screenshot({ path: `${SC}/shots/t113-guide.png` });
    await page.locator('[data-guide-ouvrir="0"]').click(); await page.waitForTimeout(700);
    ok('… « Ouvrir l’écran » : fenêtre fermée, Tirages › Préparer ouvert', (await page.locator('[data-comment-faire]').count()) === 0 && (await page.locator('[data-tirage-calcul]').count()) === 1);
    await ouvrirAide(page); await page.locator('[data-guide-ouvrir-guide="chantier"]').click(); await page.waitForTimeout(200);
    await page.locator('[data-guide-montrer="2"]').click(); await attendre(page, 0, '[data-guide]'); await page.waitForTimeout(200);
    const e = await etat(page);
    ok('… « Me montrer » sur l’étape 3 : visite sur Tirages › Tirer, cible mise en avant, titre de l’étape', e.chap === 'guide:chantier' && e.titre === 'Cuvées prévues' && e.halo && (await page.locator('[data-vg="chantiers"]').count()) === 1, e);
    await page.screenshot({ path: `${SC}/shots/t113-montrer.png` });
    await page.locator('[data-visite-retour-guide]').click(); await page.waitForTimeout(400);
    ok('… « Revenir au guide » : la fenêtre se rouvre sur le même guide', (await page.locator('[data-guide="chantier"]').count()) === 1 && (await page.locator('.visite').count()) === 0);
    await page.locator('[data-guide-retour]').click(); await page.waitForTimeout(200);
    ok('… « ← Tous les guides »', (await page.locator('[data-guides-theme]').count()) === 8);
  }
  // « Me montrer tout le guide » pour chacun des guides
  const rapport = {};
  for (const g of G) {
    if (!(await page.locator('[data-comment-faire]').count())) await ouvrirAide(page);
    if (await page.locator('[data-guide-retour]').count()) { await page.locator('[data-guide-retour]').click(); await page.waitForTimeout(150); }
    await page.locator(`[data-guide-ouvrir-guide="${g.id}"]`).click(); await page.waitForTimeout(200);
    const r = await montrerTout(page, g.id); const att = Array.from({ length: g.n }, (_, i) => i + 1).join(',');
    if (r.vus.join(',') !== att || r.pb.length || !r.retour) rapport[g.id] = { vus: r.vus.join(','), attendu: att, pb: r.pb, retour: r.retour };
  }
  ok(`${nom} : « Me montrer tout le guide » pour les ${G.length} guides : toutes les étapes montrées, cibles trouvées, retour au guide`, Object.keys(rapport).length === 0, rapport);
  ok(`${nom} : aucune erreur (guides)`, errors.length === 0, errors); await browser.close();
}
// ---- anglais
{
  const { browser, page, errors } = await open({ init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" }, viewport: VP.bureau });
  await ouvrirAide(page); let t = await txt(page.locator('[data-comment-faire]'));
  ok('anglais : thèmes et guides traduits, aucun texte français des guides', /Tirage & second fermentation/i.test(t) && /Prepare and propagate a tirage yeast starter/.test(t) && !/Préparer et propager|Comment ça|Chercher un guide/.test(t), t.slice(0, 400));
  await page.getByLabel('Search for a guide').fill('passkey'); await page.waitForTimeout(300);
  ok('… recherche dans la langue de l’interface (« passkey »)', (await page.locator('[data-guide-ouvrir-guide="cles-acces"]').count()) === 1);
  await page.getByLabel('Search for a guide').fill(''); await page.locator('[data-guide-ouvrir-guide="liqueur"]').click(); await page.waitForTimeout(300);
  t = await txt(page.locator('[data-guide="liqueur"]'));
  ok('… guide traduit (étapes, boutons)', /Prepare a tirage liqueur/.test(t) && /Open the screen/.test(t) && /Show me/.test(t) && !/Ouvrir l’écran|Me montrer/.test(t), t.slice(0, 300));
  await page.locator('[data-guide-montrer-tout]').click(); await attendre(page, 0, '[data-guide]'); await page.waitForTimeout(200);
  t = await txt(page.locator('[data-visite-cote]'));
  ok('… bulle de « Me montrer » traduite (titre du guide, étape)', /Prepare a tirage liqueur/.test(t) && /Calculate the preparation/.test(t) && /Back to the guide/.test(t), t);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await ouvrirVisite(page); await page.locator('[data-visite-chapitre="tirage"]').click(); await attendre(page, 0, '[data-visite-sommaire]'); await page.waitForTimeout(200);
  t = await txt(page.locator('[data-visite-cote]'));
  ok('… visite en anglais : titre du chapitre et étape traduits', /Tirage · step/.test(t) && !/bottling\)/.test(t) /* 0.58.0-alpha.2 : « Tirage » seul en anglais */ && /Calculate the tirage/.test(t), t);
  ok('anglais : aucune erreur', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t113)'); process.exitCode = ko ? 1 : 0;
