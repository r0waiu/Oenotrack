// 0.69.0-alpha.1 : Hygiène › Plan de nettoyage — formes d'impression, modèle d'impression réglable (rubriques, ordre, code de la
// procédure), plan type selon le Vignoble ; plan de vinification imprimé tel qu'affiché (graphique, tableau, fiches) ; feuille
// d'impression qui contient le tableau au téléphone ; Opérations › « 🧫 Pieds de cuve » ; une entrée d'hygiène pour plusieurs cibles
// et actions ; pesée refusée (Botrytis, oïdium, motif) ; anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = () => page.locator('.overlay').last();
const fermer = async () => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } };
const sousOnglet = (t) => page.locator('main [role=tab]', { hasText: t });
const allerPlan = async () => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await sousOnglet(/Plan de nettoyage|Cleaning plan/).first().click(); await page.waitForTimeout(300); };

// 1. plan de nettoyage : formes d'impression
await allerPlan();
await page.locator('button', { hasText: /Imprimer le plan/ }).first().click(); await page.waitForTimeout(500);
let f = ov();
const formes = await f.locator('[data-forme-choix] [data-forme]').evaluateAll((L) => L.map((x) => x.getAttribute('data-forme')));
ok('impression du plan de nettoyage : quatre formes (tableau, fiches par zone, déclencheurs, étapes)', formes.length >= 4 && ['tableau', 'fiches', 'declencheurs', 'etapes'].every((x) => formes.includes(x)), formes);
for (const [fo, sel] of [['fiches', '[data-plan-imp-fiche]'], ['declencheurs', '[data-plan-imp-declencheur]'], ['etapes', '[data-plan-imp-etapes]']]) {
  await f.locator(`[data-forme="${fo}"]`).click(); await page.waitForTimeout(300);
  ok(`… forme « ${fo} » affichée`, (await f.locator(sel).count()) >= 1);
}
// 2. modèle d'impression
await f.locator('[data-plan-imp-modele]').click(); await page.waitForTimeout(400); let m = ov();
ok('modèle d’impression : fiche ouverte (rubriques, en-tête, historique)', (await m.locator('[data-plan-imp-modele-fiche]').count()) === 1 && (await m.locator('[data-plan-imp-rubrique]').count()) >= 4);
const rub0 = await m.locator('[data-plan-imp-rubrique]').evaluateAll((L) => L.map((x) => x.getAttribute('data-plan-imp-rubrique')));
await m.locator('[data-plan-imp-rubrique]').nth(1).locator('[data-plan-imp-monter]').click(); await page.waitForTimeout(150);
const rub1 = await m.locator('[data-plan-imp-rubrique]').evaluateAll((L) => L.map((x) => x.getAttribute('data-plan-imp-rubrique')));
ok('… rubrique remontée', rub1[0] === rub0[1] && rub1[1] === rub0[0], [rub0, rub1]);
await m.locator('[data-plan-imp-code]').fill('QU-FICTIF-131'); await page.waitForTimeout(100);
await m.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
let d = await db();
ok('… modèle enregistré dans la base (ordre des rubriques, code)', d.planNettoyageImpression && d.planNettoyageImpression.entete.code === 'QU-FICTIF-131' && d.planNettoyageImpression.rubriques[0] === rub0[1], d.planNettoyageImpression);
f = ov();
ok('… en-tête de la procédure imprimé avec son code', /QU-FICTIF-131/.test(await txt(f.locator('[data-plan-impression]').first())));
await page.screenshot({ path: SC + '/shots/t131-impression.png' });
await fermer();
// 3. plan type selon le Vignoble
await page.locator('[data-plan-type-ouvrir]').click(); await page.waitForTimeout(400); let pt = ov();
const grp = await pt.locator('[data-plan-type-groupe]').evaluateAll((L) => L.map((x) => x.getAttribute('data-plan-type-groupe')));
ok('plan type : lignes communes et par type de vin (effervescent proposé en Champagne)', grp.includes('commun') && grp.includes('effervescent'), grp);
ok('… lignes déjà au plan signalées', (await pt.locator('[data-plan-type-deja]').count()) >= 1);
const n0 = (await db()).planNettoyage ? (await db()).planNettoyage.length : 0;
await pt.locator('[data-plan-type-ligne="pt_rouge_egrappoir"] input[type=checkbox]').first().click().catch(() => {}); await page.waitForTimeout(100);
await pt.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
d = await db();
ok('… lignes chargées « à vérifier », sans doublon', Array.isArray(d.planNettoyage) && d.planNettoyage.length > 0 && d.planNettoyage.filter((e) => e.planType).every((e) => e.aVerifier) && new Set(d.planNettoyage.map((e) => e.id)).size === d.planNettoyage.length, [n0, d.planNettoyage && d.planNettoyage.length]);
await fermer();
ok('aucune erreur (plan de nettoyage)', !errors.length, errors);

// 4. hygiène : une entrée pour plusieurs cibles et plusieurs actions
await sousOnglet(/Journal|Suivi/).first().click().catch(() => {}); await page.waitForTimeout(300);
await page.locator('[data-vg="hygiene-nouvelle"]').click(); await page.waitForTimeout(400); f = ov();
ok('nouvelle entrée d’hygiène : cibles et actions multiples proposées', (await f.locator('[data-hyg-cible-ajouter]').count()) === 1 && (await f.locator('[data-hyg-action-ajouter]').count()) === 1);
const choisir = async (sel) => { const o = await f.locator(`${sel} option`).evaluateAll((L) => L.map((x) => x.value).filter(Boolean)); if (o.length) await f.locator(sel).selectOption(o[0]); await page.waitForTimeout(150); return o.length; };
const cibleSel = f.locator('select[aria-label="Cible"], [data-champ="cibleId"] select').first();
if (await cibleSel.count()) { const o = await cibleSel.locator('option').evaluateAll((L) => L.map((x) => x.value).filter(Boolean)); if (o.length) await cibleSel.selectOption(o[0]); }
await choisir('[data-hyg-cible-ajouter]'); await choisir('[data-hyg-cible-ajouter]'); await choisir('[data-hyg-action-ajouter]');
const nc = await f.locator('[data-hyg-cible]').count(); const na = await f.locator('[data-hyg-action]').count();
ok('… une cible et une action ajoutées (pastilles)', nc >= 1 && na >= 1, [nc, na]);
const avant = ((await db()).hygiene || []).length;
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
d = await db(); const h = (d.hygiene || [])[(d.hygiene || []).length - 1];
ok('… une seule entrée enregistrée (cibles et actions)', d.hygiene.length === avant + 1 && Array.isArray(h.cibles) && h.cibles.length >= 2 && Array.isArray(h.actions) && h.actions.length >= 2, h);
await fermer();

// 5. pieds de cuve
await page.click('#tab-ops'); await page.waitForTimeout(400); await fermer();
await sousOnglet(/Pieds de cuve/).first().click(); await page.waitForTimeout(400);
ok('Opérations › « 🧫 Pieds de cuve » (FA et FML)', (await page.locator('[data-pieds-cuve]').count()) === 1 && (await page.locator('[data-pied-nouveau="fa"]').count()) === 1 && (await page.locator('[data-pied-nouveau="fml"]').count()) === 1);
await page.locator('[data-pied-nouveau="fa"]').click(); await page.waitForTimeout(500);
ok('… « ＋ Pied de cuve levurien (FA) » ouvre la préparation (protocole et étapes)', (await ov().count()) === 1 && /Pied de cuve/.test(await txt(ov())) && (await ov().locator('[data-champ="protocole"]').count()) >= 1);
await fermer();

// 6. pesée refusée
await page.click('#tab-pressoir'); await page.waitForTimeout(300); await sousOnglet('Pesées').first().click(); await page.waitForTimeout(300);
await page.locator('[aria-label="Année des vendanges"]').selectOption('2026').catch(() => {}); await page.waitForTimeout(250);
await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(400); f = ov();
await f.locator('[data-etat]').selectOption({ index: 2 }).catch(() => {}); await page.waitForTimeout(150);
ok('pesée : Botrytis et oïdium proposés quand l’état n’est pas sain', (await f.locator('[data-botrytis]').count()) === 1 && (await f.locator('[data-oidium]').count()) === 1);
await f.locator('[data-heure]').fill('11:05'); await f.locator('[data-netkg]').fill('900'); await f.locator('[data-botrytis]').fill('35'); await f.locator('[data-oidium]').fill('4');
await f.locator('[data-pesee-refus] input[type=checkbox]').first().click(); await page.waitForTimeout(150);
ok('… motif du refus proposé', (await f.locator('[data-refus-motif]').count()) === 1);
await f.locator('[data-refus-motif]').selectOption('autre'); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
ok('… « autre » sans précision refusé (message sous le champ)', (await page.locator('.overlay').count()) >= 1 && (await ov().locator('.champ-erreur, [data-sheet-erreur]').count()) >= 1);
await ov().locator('[data-refus-precision]').fill('Raisins fictifs abîmés au transport'); await ov().locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
await fermer();
d = await db(); const pr = d.ops.find((o) => o.type === 'apport' && o.pesee && o.pesee.refus);
ok('… pesée refusée enregistrée (motif, précision, Botrytis, oïdium)', pr && pr.pesee.refus.motif === 'autre' && /fictifs/.test(pr.pesee.refus.precision || '') && pr.pesee.botrytis === 35 && pr.pesee.oidium === 4, pr && pr.pesee);
ok('… mention « refusée » dans le registre', (await page.locator('main', { hasText: /refusée/ }).count()) >= 1);
ok('aucune erreur (hygiène, pieds de cuve, pesée)', !errors.length, errors);

// 7. plan de vinification imprimé tel qu'affiché
await page.click('#tab-plan'); await page.waitForTimeout(500);
const imp = page.locator('main button', { hasText: /Imprimer/ }).first();
if (await imp.count()) {
  await imp.click(); await page.waitForTimeout(600); f = ov();
  const fv = await f.locator('[data-forme-choix] [data-forme]').evaluateAll((L) => L.map((x) => x.getAttribute('data-forme')));
  ok('plan de vinification : formes graphique, tableau, fiches par qualité ; graphique par défaut', ['graphique', 'tableau', 'colonnes'].every((x) => fv.includes(x)) && (await f.locator('[data-planv-rapport] [data-planv-graphique]').count()) === 1, fv);
  await f.locator('[data-forme="colonnes"]').click(); await page.waitForTimeout(300);
  ok('… fiches par qualité', (await f.locator('[data-planv-fiche]').count()) >= 1);
  await fermer();
} else ok('plan de vinification : bouton « Imprimer »', false);

// 8. téléphone : la feuille d'impression contient le tableau
await page.setViewportSize({ width: 390, height: 844 }); await page.waitForTimeout(400);
await allerPlan(); await page.locator('[data-plan-plus]').click(); await page.waitForTimeout(200); await page.locator('button', { hasText: /Imprimer le plan/ }).first().click(); // 0.79.0-alpha.1 : dans « ⋯ » au téléphone
 await page.waitForTimeout(500); f = ov();
await f.locator('[data-forme="tableau"]').click(); await page.waitForTimeout(300);
const geo = await f.evaluate((o) => { const r = o.querySelector('.report'); const t = r && r.querySelector('table'); if (!r || !t) return null; const a = r.getBoundingClientRect(); const b = t.getBoundingClientRect(); return { r: [a.left, a.right], t: [b.left, b.right] }; });
ok('téléphone : le tableau du plan reste dans la feuille', geo && geo.t[1] <= geo.r[1] + 1 && geo.t[0] >= geo.r[0] - 1, geo);
ok('… la page ne déborde pas de l’écran', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
await page.screenshot({ path: SC + '/shots/t131-telephone.png' });
await fermer(); await page.setViewportSize({ width: 1440, height: 950 }); await page.waitForTimeout(300);

// 9. anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(400);
await allerPlan();
ok('anglais : « Load a model plan »', /Load a (model|template) plan/i.test(await txt(page.locator('[data-plan-type-ouvrir]'))), await txt(page.locator('[data-plan-type-ouvrir]')));
await page.click('#tab-ops'); await page.waitForTimeout(400); await fermer(); await sousOnglet(/Starters|Pieds de cuve/).first().click(); await page.waitForTimeout(400);
const tEn = await txt(page.locator('[data-pieds-cuve]'));
ok('anglais : pieds de cuve traduits', /Starter/.test(tEn) && !/Pied de cuve levurien/.test(tEn), tEn.slice(0, 300));
ok('aucune erreur', !errors.length, errors);
await browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t131)'); process.exit(ko ? 1 : 0);
