// 0.123.0-alpha.1 (dégustation : graphiques, critères conditionnels, fiche par étape) — fiche avec un critère « Bulle » affiché seulement
// si « Effervescent » est coché (éditeur, pastille, refus d'un obligatoire montré, jamais exigé caché) ; fiche proposée pour l'étape
// « Vins clairs » ; résultats : dispersion du jury, radar par niveau (simplifiées, expert, comparer), descripteurs en barres ;
// fiche du lot : courbes de la note et d'un critère ; fiche à imprimer avec la condition ; anglais. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const ov = (page) => page.locator('.overlay').last();
const reglages = async (page) => { await page.click('#tab-degustation'); await page.waitForTimeout(500); await page.locator('.subtab', { hasText: /Réglages|Settings/ }).first().click(); await page.waitForTimeout(500); };
// séances fictives : deux sur le lot AS25-02 (courbes), une de deux vins et trois dégustateurs (une fiche simplifiée, deux expert)
const prep = () => {
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d); const p = Object.values(R.portions).find((x) => (R.lots[x.lotId] || {}).code === 'AS25-02'); if (!p) return { err: 'lot AS25-02 absent' };
  const lot = p.lotId; const cuve = (d.contenants.find((c) => c.id === p.contenantId) || {}).nom;
  const seance = (date, ech, noms, niveaux, vals) => { const r = degSave(d, { date, etape: 'vin_clair', genre: 'fiche', fiche: 'complete', niveauDefaut: 'expert', echantillons: ech, degustateurs: noms.map((nom) => ({ nom })) }, null, ''); if (!r.ok) return r.msg; const s = d.degustations[d.degustations.length - 1];
    for (const [i, e] of s.echantillons.entries()) for (const [k, g] of s.degustateurs.entries()) { const v = vals(i, k); const x = degEvalSave(d, s.id, { echantillonId: e.id, degustateurId: g.id, niveau: niveaux[k], valeurs: { intensiteCouleur: v.c, intensiteNez: v.n, persistance: v.p, equilibre: v.q }, aromes: v.a || [], defauts: v.df || [], note: v.note }, ''); if (!x.ok) return x.msg; }
    return s.id; };
  const s1 = seance('2026-11-02', [{ kind: 'lot', lotId: lot, libelle: 'AS25-02', couleur: 'blanc' }], ['Ana', 'Bruno'], ['expert', 'expert'], (i, k) => ({ c: 1, n: 0, p: 0, q: 1, note: 12 + k }));
  const s2 = seance('2026-12-01', [{ kind: 'lot', lotId: lot, libelle: 'AS25-02', couleur: 'blanc' }], ['Ana', 'Bruno'], ['expert', 'expert'], (i, k) => ({ c: 2, n: 2, p: 1, q: 2, note: 16 + k }));
  const s3 = seance('2026-12-10', [{ kind: 'externe', libelle: 'Vin fictif A', couleur: 'blanc' }, { kind: 'externe', libelle: 'Vin fictif B', couleur: 'blanc' }], ['Ana', 'Bruno', 'Chloé'], ['simple', 'expert', 'expert'],
    (i, k) => ({ c: i ? 2 : 1, n: i ? 2 : k % 2, p: i ? 1 : 0, q: i ? 2 : 1, note: i ? 15 + k : 11 + k, a: i ? ['agrumes:Citron', 'fruits_blancs:Pomme'] : ['agrumes:Citron'], df: i === 0 && k === 2 ? ['reduit:Ail, oignon'] : [] }));
  if ([s1, s2, s3].some((x) => !/^dg/.test(x))) return { err: [s1, s2, s3] };
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { s1, s2, s3, lot, cuve };
};
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, date: '2026-12-16T10:00:00' });
  const P = await page.evaluate(prep); ok('0 : données fictives posées', !P.err, P);
  await page.reload(); await page.waitForTimeout(1500);
  // 1. fiche avec un critère conditionnel
  await reglages(page); const sec = page.locator('[data-ft-fiches]');
  await sec.locator('[data-ft-nouvelle]').click(); await page.waitForTimeout(500); let f = ov(page);
  await f.locator('[data-ft-nom]').fill('Fiche conditionnelle fictive');
  await f.locator('[data-ft-ajouter="0"]').selectOption('ouinon'); await page.waitForTimeout(200); await f.locator('[data-ft-critere-nom="0:1"]').fill('Effervescent');
  await f.locator('[data-ft-ajouter="0"]').selectOption('echelle'); await page.waitForTimeout(200); await f.locator('[data-ft-critere-nom="0:2"]').fill('Bulle'); await f.locator('[data-ft-critere="0:2"]').getByText('Obligatoire').click();
  await f.locator('[data-ft-critere-detail="0:2"]').click(); await page.waitForTimeout(300);
  const det = f.locator('[data-ft-critere-reglages="rubriques.0.criteres.2"]');
  ok('1 : réglages du critère — « Afficher seulement si… »', (await det.locator('[data-fc-editeur]').count()) === 1 && /Toujours affiché/.test(await txt(det.locator('[data-fc-texte]'))));
  const types = await det.locator('[data-fc-ajouter] option').allInnerTexts();
  ok('1 : conditions proposées — valeur d’un autre critère, couleur du vin (0.126 : aussi revendication, étape et phase du vin)', types.length === 6 && types.some((x) => /autre critère/.test(x)) && types.some((x) => /Couleur du vin/.test(x)) && types.some((x) => /Étape de la dégustation/.test(x)), types);
  await det.locator('[data-fc-ajouter]').selectOption('champ'); await page.waitForTimeout(200);
  await det.getByLabel('Champ de la condition 1').selectOption({ label: 'Effervescent' }); await page.waitForTimeout(200);
  ok('1 : test proposé d’office pour une case — « est coché »', (await det.getByLabel('Test de la condition 1').inputValue()) === 'coche');
  ok('1 : résumé « Affiché si Effervescent est coché »', /Affiché si Effervescent est coché/.test(await txt(det.locator('[data-fc-texte]'))), await txt(det.locator('[data-fc-texte]')));
  ok('1 : pastille « conditionnel » sur le critère', (await f.locator('[data-ft-conditionnel="0:2"]').count()) === 1);
  await f.locator('[data-ft-enregistrer]').click(); await page.waitForTimeout(600);
  let d = await db(page); const ft = (d.fichesDegustation || []).find((x) => x.nom === 'Fiche conditionnelle fictive'); const bulle = ft && ft.rubriques[0].criteres.find((c) => c.label === 'Bulle'); const eff = ft && ft.rubriques[0].criteres.find((c) => c.label === 'Effervescent');
  ok('1 : fiche enregistrée — condition gardée dans le critère', !!bulle && !!eff && JSON.stringify(bulle.cond) === JSON.stringify({ mode: 'toutes', conditions: [{ type: 'champ', cle: eff.id, test: 'coche' }] }), bulle);
  // 2. fiche proposée pour l'étape
  const et = page.locator('[data-ft-etapes]'); ok('2 : « Fiche proposée pour chaque étape » — une ligne par étape', (await et.locator('[data-ft-etape]').count()) === 10, await et.locator('[data-ft-etape]').count());
  await et.locator('[data-ft-etape-fiche="vin_clair"]').selectOption(ft.id); await page.waitForTimeout(500);
  d = await db(page); ok('2 : réglage enregistré pour l’équipe', d.settings.degustation.fichesEtapes && d.settings.degustation.fichesEtapes.vin_clair === ft.id, d.settings.degustation);
  await page.locator('.subtab', { hasText: /^Dégustations|Tastings/ }).first().click(); await page.waitForTimeout(400); await page.locator('[data-dg-nouvelle]').click(); await page.waitForTimeout(500); f = ov(page);
  await f.locator('[data-dg-etape="vin_clair"]').click(); await page.waitForTimeout(200);
  ok('2 : nouvelle séance « Vins clairs » — la fiche de l’étape est proposée et signalée', (await f.locator('[data-dg-modele]').inputValue()) === ft.id && (await f.locator('[data-dg-fiche-etape="vin_clair"]').count()) === 1);
  await f.locator('[data-dg-etape="fermentation"]').click(); await page.waitForTimeout(200);
  ok('2 : autre étape — sa fiche d’origine (rapide)', (await f.locator('[data-dg-modele]').inputValue()) === 'rapide' && (await f.locator('[data-dg-fiche-etape]').count()) === 0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('.overlay').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // 3. saisie : critère caché, puis affiché et exigé
  const S4 = await page.evaluate((fid) => { const x = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = degSave(x, { date: '2026-12-15', etape: 'vin_clair', genre: 'fiche', fiche: fid, niveauDefaut: 'expert', echantillons: [{ kind: 'externe', libelle: 'Vin fictif Z', couleur: 'blanc' }], degustateurs: [{ nom: 'Paul' }] }, null, ''); localStorage.setItem('oenotrack-db-v2', JSON.stringify(x)); return r.ok ? x.degustations[x.degustations.length - 1] : { err: r.msg }; }, ft.id);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degustation'); await page.waitForTimeout(400);
  await page.locator(`main [data-dg-ouvrir="${S4.id}"]`).click(); await page.waitForTimeout(500);
  await ov(page).locator(`[data-dg-cellule="${S4.echantillons[0].id}:${S4.degustateurs[0].id}"]`).click(); await page.waitForTimeout(500); f = ov(page);
  if (await f.locator('[data-dg-niveau-choix="expert"]').count()) { await f.locator('[data-dg-niveau-choix="expert"]').click(); await page.waitForTimeout(200); }
  ok('3 : fiche — « Bulle » cachée tant que « Effervescent » n’est pas coché', (await f.locator(`[data-dg-ouinon="${eff.id}"]`).count()) === 1 && (await f.locator(`[data-dg-critere="${bulle.id}"]`).count()) === 0);
  await f.locator('[data-dg-critere="c1"] [data-dg-niveau="1"]').click(); await f.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db(page); ok('3 : enregistrée sans « Bulle » (caché, jamais exigé)', (d.degustations.find((x) => x.id === S4.id).evaluations || []).length === 1);
  await f.locator(`[data-dg-ouinon="${eff.id}"] [data-dg-ouinon-choix="oui"]`).click(); await page.waitForTimeout(200);
  ok('3 : « Effervescent : oui » — « Bulle » apparaît', (await f.locator(`[data-dg-critere="${bulle.id}"]`).count()) === 1);
  await f.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(500);
  ok('3 : « Bulle » obligatoire une fois affichée — refus sous le critère', /Bulle » : à renseigner/.test(await txt(f.locator('[data-sheet-erreur]'))), await txt(f).catch(() => ''));
  await f.locator(`[data-dg-critere="${bulle.id}"] [data-dg-niveau="1"]`).click(); await f.locator('[data-dg-enregistrer]').click(); await page.waitForTimeout(500);
  d = await db(page); const v4 = d.degustations.find((x) => x.id === S4.id).evaluations[0];
  ok('3 : enregistrée avec « Bulle »', v4.valeursPlus && v4.valeursPlus[bulle.id] === 1 && v4.valeursPlus[eff.id] === true, v4);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); const s4 = ov(page);
  await s4.locator('[data-dg-papier]').click(); await page.waitForTimeout(600);
  ok('3 : fiche à imprimer — la condition est écrite à côté du critère', /Affiché si Effervescent est coché/.test(await txt(ov(page).locator(`[data-dg-papier-cond="${bulle.id}"]`).first())));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 4. résultats : dispersion, radar par niveau, barres des descripteurs
  await page.locator(`main [data-dg-ouvrir="${P.s3}"]`).click(); await page.waitForTimeout(600); const s = ov(page);
  const disp = s.locator('[data-dg-dispersion]');
  ok('4 : dispersion — deux vins, six notes, la moyenne en trait', (await disp.getAttribute('data-dg-dispersion')) === '2' && (await disp.locator('[data-dg-disp-point]').count()) === 6 && (await disp.locator('[data-dg-disp-moy]').count()) === 2);
  ok('4 : dispersion — fiche simplifiée en carré, expert en rond, légende', (await disp.locator('[data-dg-disp-point] rect').count()) === 2 && (await disp.locator('[data-dg-disp-point] > circle[r="5"]').count()) === 4 && /Fiche simplifiée/.test(await txt(disp.locator('.dg-legende'))));
  ok('4 : dispersion — valeur au survol (dégustateur, note, fiche)', /Ana : 11,0 \/ 20 \(fiche simplifiée\)/.test(await disp.locator('[data-dg-disp-point] title').first().textContent()), await disp.locator('[data-dg-disp-point] title').first().textContent());
  ok('4 : radar par niveau — quatre choix', (await s.locator('[data-dg-radar-niveau-choix]').count()) === 4 && (await s.locator('[data-dg-radar-niveau]').getAttribute('data-dg-radar-niveau')) === 'tous');
  await s.locator('[data-dg-radar-niveau-choix="simple"]').click(); await page.waitForTimeout(300);
  const tS = await txt(s.locator('[data-dg-profil-table]'));
  await s.locator('[data-dg-radar-niveau-choix="expert"]').click(); await page.waitForTimeout(300); const tX = await txt(s.locator('[data-dg-profil-table]'));
  ok('4 : radar — fiches simplifiées et fiches expert donnent des profils différents', tS !== tX, [tS, tX]);
  await s.locator('[data-dg-radar-niveau-choix="comparer"]').click(); await page.waitForTimeout(300);
  ok('4 : comparer — deux vins × deux niveaux = quatre séries, légende « fiches simplifiées / expert »', (await s.locator('[data-dg-radar="4"]').count()) === 1 && /fiches simplifiées/.test(await txt(s.locator('[data-dg-radar] .dg-legende'))) && /fiches expert/.test(await txt(s.locator('[data-dg-radar] .dg-legende'))), await txt(s.locator('[data-dg-radar]')).catch(() => ''));
  const cit = s.locator('[data-dg-cites]');
  ok('4 : descripteurs cités en barres — Citron 3 / 3, altération à part', (await cit.locator('[data-dg-cites-vin]').count()) === 2 && /Citron 3 \/ 3/.test(await txt(cit.locator('[data-dg-cites-vin]').first())) && (await cit.locator('.dg-barre-v.alt').count()) === 1, await txt(cit));
  await s.locator('[data-dg-dispersion]').scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t198-resultats.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 5. fiche du lot : courbes
  await page.click('#tab-cuverie'); await page.evaluate(() => { if (document.activeElement) document.activeElement.blur(); }); await page.mouse.move(900, 300); await page.waitForTimeout(600);
  await page.locator(`text=${P.cuve}`).first().click(); await page.waitForTimeout(600); await ov(page).locator('[data-rubrique=lots] table .linkish').first().click(); await page.waitForTimeout(700);
  const cb = ov(page).locator('[data-dg-courbes]');
  ok('5 : fiche du lot — courbe de la note (deux séances)', (await cb.count()) === 1 && (await cb.locator('[data-dg-courbe-note] [data-dg-courbe-point]').count()) === 2, await txt(ov(page)).catch(() => ''));
  ok('5 : valeur au survol — date, n°, note', /02\/11\/2026 · DG-2026-\d+ · Vin clair : 12,5 \/ 20/.test(await cb.locator('[data-dg-courbe-note] [data-dg-courbe-point] title').first().textContent()), await cb.locator('[data-dg-courbe-note] title').first().textContent());
  const opts = await cb.locator('[data-dg-courbe-critere] option').allInnerTexts();
  ok('5 : courbe d’un critère choisi', opts.length >= 3 && (await cb.locator('[data-dg-courbe-crit] [data-dg-courbe-point]').count()) === 2, opts);
  await cb.locator('[data-dg-courbe-critere]').selectOption({ label: 'Persistance' }); await page.waitForTimeout(200);
  ok('5 : axe du critère gradué par ses niveaux', (await cb.locator('[data-dg-courbe-crit="persistance"] text.dg-axe').count()) >= 4);
  await cb.scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t198-courbes.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 6. anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator(`main [data-dg-ouvrir="${P.s3}"]`).click(); await page.waitForTimeout(600);
  const t = await txt(ov(page));
  ok('6 : anglais — jury, niveaux, descripteurs traduits', /Jury scores/.test(t) && /Simplified forms/.test(t) && /Compare both/.test(t) && !/Notes du jury|Comparer les deux|Fiches simplifiées/.test(t), t.slice(0, 600));
  ok('6 : aucune erreur de la page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
