// 0.101.0-alpha.1 : mise en page des impressions des plans (plan de nettoyage, plan de maintenance, plan de vinification) — papier
// (A4, A3, affiche en plusieurs A4), « tenir sur n feuilles » ou taille du texte, jeux de couleurs et couleur d'accent, réglage
// enregistré pour l'équipe ou ajusté pour une impression ; PDF et impression directe au nombre de feuilles annoncé ; compte en
// lecture ; anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const { PDFDocument } = (await import('/opt/npm-tools/node_modules/pdf-lib/cjs/index.js')).default;
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true }); fs.mkdirSync(SC + '/pdf', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => { window.dispatchEvent(new Event('beforeprint')); }; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();
const fermer = async () => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };
const allerPlan = async () => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage|Cleaning plan/ }).first().click(); await page.waitForTimeout(300); };
const ouvrir = async () => { await page.locator('[data-plan-imprimer]:visible').first().click(); await page.waitForTimeout(900); return ov(); };
const resume = async (f) => (await f.locator('[data-imp-resume]').innerText()).replace(/\s+/g, ' ').trim();
const feuillesDe = (t) => Number((/^(\d+) /.exec(t) || [])[1] || 0); const pctDe = (t) => Number((/(\d+) %/.exec(t) || [])[1] || 0);
const taille = (p) => { const s = p.getSize(); return `${Math.round((s.width / 72) * 25.4)}×${Math.round((s.height / 72) * 25.4)}`; };
const pdf = async (f, nom) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), f.locator('[data-sortie-pdf]').click()]); const p = `${SC}/pdf/t174-${nom}.pdf`; await dl.saveAs(p); const d = await PDFDocument.load(fs.readFileSync(p)); await page.waitForTimeout(300); return { n: d.getPageCount(), tailles: [...new Set(d.getPages().map(taille))].join(' ') }; };
// impression directe : la zone d'impression est rendue par le navigateur (page.pdf), puis la boîte d'impression est « refermée »
const imprimer = async (f) => {
  await f.locator('button.btn-primary', { hasText: /Imprimer|Print/ }).last().click(); await page.waitForTimeout(300);
  const z = await page.evaluate(() => { const e = document.getElementById('zone-impression'); return e ? { format: e.dataset.format, orientation: e.dataset.orientation, zoom: Number(e.style.getPropertyValue('--imp-zoom')), tuiles: e.querySelectorAll('.aff-feuille').length, reperes: [...e.querySelectorAll('.aff-rep')].map((x) => x.textContent) } : null; });
  const d = await PDFDocument.load(await page.pdf({ preferCSSPageSize: true, printBackground: true }));
  await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await page.waitForTimeout(700);
  return { ...(z || {}), n: d.getPageCount(), tailles: [...new Set(d.getPages().map(taille))].join(' ') };
};

// 1. plan de nettoyage : panneau, réglage par défaut
await allerPlan(); let f = await ouvrir(); await f.locator('[data-forme="tableau"]').click(); await page.waitForTimeout(500);
let r = await resume(f); const n0 = feuillesDe(r);
ok('plan de nettoyage : panneau « Mise en page » ; par défaut A4 en paysage (sens de la forme), taille normale (100 %), couleurs de la charte', (await f.locator('[data-mise-en-page="nettoyage"]').count()) === 1 && / A4 en paysage · texte à 100 %/.test(r) && n0 >= 2 && (await f.locator('[data-imp-option="jeu:charte"][aria-checked="true"]').count()) === 1 && (await f.locator('[data-imp-etat]').count()) === 0 && (await f.locator('[data-imp-feuilles="auto"]').count()) === 1, r);
ok('aperçu : une ligne de tirets au début de chaque feuille suivante', (await f.locator('[data-imp-coupe]').count()) === n0 - 1 && /feuille\s*2/.test(await f.locator('[data-imp-coupe="2"]').innerText()), [n0, await f.locator('[data-imp-coupe]').count()]);
let p = await pdf(f, 'defaut'); ok(`PDF : ${n0} feuilles A4 en paysage, comme annoncé`, p.n === n0 && p.tailles === '297×210', p);
// 2. tenir sur moins de feuilles
await f.locator('[data-imp-feuilles-moins]').click(); await page.waitForTimeout(500); r = await resume(f);
ok('« − » : une feuille de moins, texte réduit ; état « modifiée pour cette impression »', feuillesDe(r) === n0 - 1 && pctDe(r) < 100 && pctDe(r) >= 35 && (await f.locator('[data-imp-etat="modifie"]').count()) === 1 && (await f.locator('[data-imp-coupe]').count()) === n0 - 2, r);
for (let i = 0; i < 8 && !(await f.locator('[data-imp-feuilles-moins]').isDisabled()); i++) { await f.locator('[data-imp-feuilles-moins]').click(); await page.waitForTimeout(250); }
await page.waitForTimeout(300); r = await resume(f); const pct1 = pctDe(r);
ok('tenir sur 1 feuille : plus aucune coupe dans l’aperçu', feuillesDe(r) === 1 && (await f.locator('[data-imp-coupe]').count()) === 0 && pct1 < 100, r);
p = await pdf(f, 'une'); ok('… PDF d’une seule feuille A4 en paysage', p.n === 1 && p.tailles === '297×210', p);
let d = await imprimer(f); ok('… impression directe : une seule feuille aussi (taille du texte transmise à la zone d’impression)', d.n === 1 && d.tailles === '297×210' && d.format === 'imp-a4' && d.orientation === 'paysage' && Math.abs(d.zoom * 100 - pct1) <= 1.5, d);
if (pct1 < 70) ok('texte petit signalé, sans rien empêcher', (await f.locator('[data-imp-alerte="petit"]').count()) === 1);
await page.screenshot({ path: `${SC}/shots/t174-1-une-feuille.png` });
// 3. A3, portrait
await f.locator('[data-imp-option="format:a3"]').click(); await f.locator('[data-imp-option="orientation:portrait"]').click(); await page.waitForTimeout(500); r = await resume(f);
ok('A3 en portrait : texte plus grand que sur une feuille A4', feuillesDe(r) === 1 && / A3 en portrait /.test(r) && pctDe(r) > pct1, r);
p = await pdf(f, 'a3'); d = await imprimer(f); ok('… PDF et impression directe : une feuille A3 en portrait', p.n === 1 && p.tailles === '297×420' && d.n === 1 && d.tailles === '297×420' && d.format === 'imp-a3', [p, d]);
// 4. affiche en plusieurs A4
await f.locator('[data-imp-option="format:affiche"]').click(); await f.locator('[data-imp-option="orientation:auto"]').click(); await page.waitForTimeout(700); r = await resume(f);
ok('affiche de 4 feuilles A4 : disposition, dimensions et taille du texte annoncées ; mode d’emploi ; quatre repères « ligne · colonne » sur l’aperçu', /^Affiche de 4 feuilles A4 \(2 × 2\) · \d+ × \d+ cm · texte à \d+ %$/.test(r) && (await f.locator('[data-imp-affiche-aide]').count()) === 1 && (await f.locator('[data-imp-tuile]').count()) === 4 && /ligne\s*2\s*·\s*colonne\s*2/.test(await f.locator('[data-imp-tuile="4"]').innerText()) && pctDe(r) > pct1, r);
p = await pdf(f, 'affiche4'); ok('… PDF : quatre feuilles A4', p.n === 4 && /^(210×297|297×210)$/.test(p.tailles), p);
d = await imprimer(f); ok('… impression directe : quatre feuilles A4 (pas de page blanche à la fin), chacune avec son repère', d.n === 4 && d.tuiles === 4 && d.format === 'imp-affiche' && d.reperes.length === 4 && /feuille 3 sur 4 \(ligne 2, colonne 1\)/.test(d.reperes[2]), d);
await f.locator('[data-imp-option="affiche:6"]').click(); await page.waitForTimeout(700); r = await resume(f); p = await pdf(f, 'affiche6');
ok('affiche de 6 feuilles : PDF de six feuilles A4', /^Affiche de 6 feuilles A4/.test(r) && p.n === 6 && (await f.locator('[data-imp-tuile]').count()) === 6, [r, p]);
await page.screenshot({ path: `${SC}/shots/t174-2-affiche.png` });
// 5. couleurs
const coul = () => f.locator('.report').evaluate((e) => { const th = e.querySelector('th'); const h = e.querySelector('h3'); const cs = (x) => (x ? getComputedStyle(x) : {}); return { classes: e.className, th: cs(th).backgroundColor, thTexte: cs(th).color, h3: cs(h).color, accent: e.style.getPropertyValue('--imp-accent') }; });
await f.locator('[data-imp-option="format:a4"]').click(); await f.locator('[data-imp-option="jeu:nb"]').click(); await page.waitForTimeout(400); let c = await coul();
ok('noir et blanc : texte noir, en-têtes gris, pas de couleur d’accent proposée', /imp-nb/.test(c.classes) && c.thTexte === 'rgb(0, 0, 0)' && c.th === 'rgb(230, 230, 230)' && c.h3 === 'rgb(0, 0, 0)' && (await f.locator('[data-imp-accent]').count()) === 0, c);
await f.locator('[data-imp-option="jeu:contraste"]').click(); await page.waitForTimeout(300); await f.locator('[data-imp-accent]').fill('#0f4c81'); await page.waitForTimeout(400); c = await coul();
ok('contrasté avec une couleur d’accent : classes posées, titres à la couleur choisie', /imp-contraste/.test(c.classes) && /imp-accent/.test(c.classes) && c.accent === '#0f4c81' && c.thTexte === 'rgb(0, 0, 0)', c);
await f.locator('[data-imp-option="jeu:charte"]').click(); await page.waitForTimeout(300); c = await coul();
ok('couleurs de la charte avec la couleur d’accent : titres de zone en bleu, en-têtes en bleu très clair', /imp-accent/.test(c.classes) && !/imp-nb|imp-contraste/.test(c.classes) && c.h3 === 'rgb(15, 76, 129)' && c.th !== 'rgb(238, 233, 219)', c);
// 6. enregistrer pour l'équipe, retrouver à la réouverture
await f.locator('[data-imp-option="format:a3"]').click(); await f.locator('[data-imp-option="orientation:paysage"]').click(); await page.waitForTimeout(400);
await f.locator('[data-imp-enregistrer]').click(); await page.waitForTimeout(600); let B = await db(); let e = (B.impressionsPlans || []).find((x) => x.id === 'nettoyage') || {};
ok('« Enregistrer pour l’équipe » : réglage du plan de nettoyage dans la base (A3 paysage, 1 feuille, charte, accent) ; état « mise en page de l’équipe »', B.impressionsPlans.length === 1 && e.format === 'a3' && e.orientation === 'paysage' && e.feuilles === 1 && e.jeu === 'charte' && e.accent === '#0f4c81' && !!e.le && (await f.locator('[data-imp-etat="equipe"]').count()) === 1 && (await f.locator('[data-imp-reprendre]').count()) === 0, e);
await fermer(); f = await ouvrir(); r = await resume(f);
ok('impression rouverte : la mise en page de l’équipe est reprise', /^1 feuille\(s\) A3 en paysage/.test(r) && (await f.locator('[data-imp-option="format:a3"][aria-checked="true"]').count()) === 1 && /imp-accent/.test((await coul()).classes) && (await f.locator('[data-imp-etat="equipe"]').count()) === 1, r);
// 7. ajuster pour une impression, reprendre ; taille réglée à la main
await f.locator('[data-imp-option="ajustement:taille"]').click(); await page.waitForTimeout(300); await f.locator('[data-imp-taille]').fill('80'); await page.waitForTimeout(500); r = await resume(f);
ok('« Régler la taille du texte » : 80 %, le plan prend les feuilles qu’il lui faut ; rien d’enregistré', pctDe(r) === 80 && feuillesDe(r) >= 1 && (await f.locator('[data-imp-etat="modifie"]').count()) === 1 && ((await db()).impressionsPlans[0].ajustement === 'feuilles'), r);
await f.locator('[data-imp-reprendre]').click(); await page.waitForTimeout(400); r = await resume(f);
ok('« Reprendre la mise en page de l’équipe » : réglage enregistré retrouvé', /^1 feuille\(s\) A3 en paysage/.test(r) && (await f.locator('[data-imp-etat="equipe"]').count()) === 1, r);
await fermer();
// 8. plan de maintenance et plan de vinification : même panneau, réglage à part
await page.click('#tab-equipements'); await page.waitForTimeout(500); await page.locator('main [role=tab]', { hasText: /Maintenance/ }).first().click(); await page.waitForTimeout(500);
await page.locator('[data-plan-maint-imprimer]:visible').first().click(); await page.waitForTimeout(900); f = ov(); r = await resume(f);
// tableau plus large que la feuille A4 en portrait : à la taille normale, il est ramené à la largeur de la feuille (moins de 100 %)
ok('plan de maintenance : même panneau, réglage à part (A4 par défaut, taille normale, sans accent)', (await f.locator('[data-mise-en-page="maintenance"]').count()) === 1 && / A4 en /.test(r) && pctDe(r) <= 100 && pctDe(r) >= 60 && (await f.locator('[data-imp-feuilles="auto"]').count()) === 1 && (await f.locator('[data-imp-etat]').count()) === 0 && !/imp-accent/.test(await f.locator('.report').getAttribute('class')), r);
await f.locator('[data-imp-option="jeu:nb"]').click(); await f.locator('[data-imp-enregistrer]').click(); await page.waitForTimeout(500); B = await db();
ok('… enregistré à part du plan de nettoyage', B.impressionsPlans.length === 2 && B.impressionsPlans.find((x) => x.id === 'maintenance').jeu === 'nb' && B.impressionsPlans.find((x) => x.id === 'nettoyage').format === 'a3');
await fermer();
await page.click('#tab-plan'); await page.waitForTimeout(500); await page.locator('[data-planv-imprimer]').first().click(); await page.waitForTimeout(1000); f = ov(); r = await resume(f);
ok('plan de vinification : même panneau ; par défaut A4 en paysage', (await f.locator('[data-mise-en-page="vinif"]').count()) === 1 && / A4 en paysage · texte à \d+ %/.test(r), r);
await f.locator('[data-imp-option="format:affiche"]').click(); await f.locator('[data-imp-option="affiche:2"]').click(); await page.waitForTimeout(800); r = await resume(f); p = await pdf(f, 'vinif-affiche2');
ok('… affiche de 2 feuilles : PDF de deux feuilles A4', /^Affiche de 2 feuilles A4/.test(r) && p.n === 2, [r, p]);
await page.screenshot({ path: `${SC}/shots/t174-3-vinif.png` }); await fermer();
// 9. une autre impression (liste) garde son comportement : pas de panneau
// 10. compte en lecture : ajuste, n'enregistre pas
await page.evaluate(async () => {
  const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const m = await mdpEmpreinte('Essai-Fictif-2026', 1000);
  securiteActiver(x, { identifiant: 'admin', nom: 'Admin fictif', mdp: m, secours: m });
  const pf = profilSave(x, { nom: 'Lecture fictive', modules: Object.fromEntries(MODULES_DEFAUT.map((k) => [k, 'lecture'])), speciaux: {} }).id;
  utilisateurSave(x, { identifiant: 'lecture', nom: 'Lecteur fictif', profilId: pf, mdp: m, doitChanger: false }); x.utilisateurs.forEach((u) => { u.doitChanger = false; });
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); localStorage.removeItem('oenotrack-session');
});
await page.reload(); await page.waitForTimeout(2000);
{ const lf = page.locator('[data-connexion] form'); await lf.locator('input[aria-label="Identifiant"]').fill('lecture'); await lf.locator('input[aria-label="Mot de passe"]').fill('Essai-Fictif-2026'); await lf.locator('button[type=submit]').click(); await page.waitForTimeout(1800); }
await page.evaluate(() => { try { sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); } catch (x) { /* rien */ } });
await allerPlan(); f = await ouvrir(); r = await resume(f);
ok('compte en lecture : la mise en page de l’équipe est appliquée ; pas de bouton « Enregistrer pour l’équipe », explication à la place', /^1 feuille\(s\) A3 en paysage/.test(r) && (await f.locator('[data-imp-enregistrer]').count()) === 0 && (await f.locator('[data-imp-lecture]').count()) === 1, r);
await f.locator('[data-imp-option="format:a4"]').click(); await page.waitForTimeout(500); r = await resume(f); p = await pdf(f, 'lecture');
ok('… il ajuste pour son impression (A4) et l’imprime ; la base ne change pas', / A4 en paysage/.test(r) && p.tailles === '297×210' && (await db()).impressionsPlans.find((x) => x.id === 'nettoyage').format === 'a3', [r, p]);
await fermer();
// 11. anglais, au téléphone
await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.setViewportSize({ width: 390, height: 844 }); await page.reload(); await page.waitForTimeout(2200);
{ const lf = page.locator('[data-connexion] form'); if (await lf.count()) { await lf.locator('input').nth(0).fill('lecture'); await lf.locator('input[type=password]').first().fill('Essai-Fictif-2026'); await lf.locator('button[type=submit]').click(); await page.waitForTimeout(1800); } }
await allerPlan(); await page.locator('[data-plan-plus]').first().click(); await page.waitForTimeout(300); await page.locator('[data-plan-imprimer]:visible').first().click(); await page.waitForTimeout(1200); f = ov();
const pan = f.locator('[data-mise-en-page]'); const ouvert = await pan.evaluate((x) => x.open);
ok('téléphone : panneau replié, résumé visible dans son titre', ouvert === false && /sheet\(s\) A3 landscape · text at \d+ %/.test(await resume(f)), await resume(f));
await pan.locator('summary').click(); await page.waitForTimeout(400); const te = (await pan.innerText()).replace(/\s+/g, ' ');
ok('anglais : panneau traduit (Page layout, Paper, Fit on a number of sheets, Colours, Black and white…), sans mot français', /Page layout/.test(te) && /Paper orientation/.test(te) && /Fit on a number of sheets/.test(te) && /Black and white/.test(te) && /High contrast/.test(te) && /Accent colour/.test(te) && !/feuille|Papier|Couleurs|Tenir|Régler|paysage|Noir/.test(te), te.slice(0, 400));
const larg = await page.evaluate(() => [document.documentElement.scrollWidth, window.innerWidth]);
ok('téléphone : fenêtre d’impression pas plus large que l’écran', larg[0] <= larg[1] + 1, larg);
await f.locator('[data-imp-option="format:affiche"]').click(); await page.waitForTimeout(900);
ok('anglais : résumé de l’affiche (6 feuilles, réglage de l’équipe) et repères traduits', /^Poster of 6 A4 sheets/.test(await resume(f)) && /row\s*1\s*·\s*column\s*2/.test(await f.locator('[data-imp-tuile="2"]').innerText()), await resume(f));
await page.screenshot({ path: `${SC}/shots/t174-4-telephone.png` });
ok('aucune erreur dans la page', errors.length === 0, errors.slice(0, 3));
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S) (t174)` : '\nTOUT EST BON (t174)'); process.exit(ko ? 1 : 0);
