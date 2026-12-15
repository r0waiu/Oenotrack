// 0.121.0-alpha.1 : dégustation, lot 3 — analyses par essai.
// Données fictives posées dans la page : analyses des lots AS25-02 et AS25-03, un assemblage fictif 50 / 50, une séance de choix clôturée
// (deux essais notés), une séance de dosage (dose à 9 g/L).
// 1. Fiche de l'essai : aucune analyse ; saisie à la main (TAV, AT en écart) → « Écart à vérifier ». 2. Mode expert : tous les paramètres,
// analyses de l'essai. 3. Échantillon codé prérempli avec l'essai. 4. Séance : analyses des essais (simplifié, puis côte à côte en expert).
// 5. Décision : analyses rappelées, décision tracée. 6. Réglages : écart toléré de l'AT élargi → analyse conforme. 7. Liste des analyses.
// 8. Essai de dosage. 9. Anglais.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const ov = (page) => page.locator('.overlay').last();
const prep = () => {
  let d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = getR(d); const J = todayISO();
  const lot = (c) => Object.values(R.lots).find((l) => l.code === c); const lA = lot('AS25-02'); const lB = lot('AS25-03'); if (!lA || !lB) return { err: 'lots' };
  [[lA, '11', '6', '3,0'], [lB, '12', '5', '3,2']].forEach(([l, tav, at, ph]) => analyseSave(d, { date: J, lotId: l.id, valeurs: { tav, at, ph, so2t: '30' } }));
  const f = fictifSave(d, { nom: 'Essai fictif Analyses', saisie: 'pct', parts: [{ lotId: lA.id, pct: 50 }, { lotId: lB.id, pct: 50 }] }, null, ''); if (!f.ok) return { err: f.msg };
  const g = fictifSave(d, { nom: 'Essai fictif Témoin', saisie: 'pct', parts: [{ lotId: lA.id, pct: 30 }, { lotId: lB.id, pct: 70 }] }, null, ''); if (!g.ok) return { err: g.msg };
  d = JSON.parse(JSON.stringify(d)); const R2 = getR(d);
  const E = [fictifEchantillon(d, R2, fictifDe(d, f.id)), fictifEchantillon(d, R2, fictifDe(d, g.id))].map((e) => ({ kind: e.kind, fictifId: e.fictifId, libelle: e.libelle, couleur: e.couleur, composition: e.composition }));
  const s = degSave(d, { date: J, etape: 'assemblage', genre: 'fiche', fiche: 'rapide', titre: 'Choix fictif 0.121', choix: true, echantillons: E, degustateurs: [{ nom: 'Anne Fictive' }] }, null, ''); if (!s.ok) return { err: s.msg };
  const x = degDe(d, s.id); x.echantillons.forEach((e, i) => degEvalSave(d, s.id, { echantillonId: e.id, degustateurId: x.degustateurs[0].id, note: String(16 - i) }, ''));
  const c = degCloturer(d, s.id, 'Fictif'); if (!c.ok) return { err: c.msg };
  const sd = degSave(d, { date: J, etape: 'dosage', genre: 'fiche', fiche: 'rapide', titre: 'Dosage fictif 0.121', echantillons: [{ kind: 'lot', lotId: lA.id, libelle: 'Dose 9 g/L', couleur: 'blanc', dosage: { gL: '9' } }], degustateurs: [{ nom: 'Anne Fictive' }] }, null, ''); if (!sd.ok) return { err: sd.msg };
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { f: f.id, g: g.id, s: s.id, sd: sd.id, e9: degDe(d, sd.id).echantillons[0].id };
};
const ouvrirFictif = async (page, P) => { await page.click('#tab-degustation'); await page.waitForTimeout(400); await page.locator('.subtab', { hasText: /Projets d’assemblage|Blend projects/ }).first().click(); await page.waitForTimeout(400);
  await page.locator(`[data-af-ouvrir="${P.f}"], tr:has-text("Essai fictif Analyses")`).first().click(); await page.waitForTimeout(500); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1100 } });
  const P = await page.evaluate(prep); ok('0 : données fictives posées', !P.err, P);
  await page.reload(); await page.waitForTimeout(1500);
  await ouvrirFictif(page, P); let f = ov(page);
  await f.locator('[data-dg-mode-choix="simple"]').click(); await page.waitForTimeout(200); await page.screenshot({ path: SC + '/shots/t196-debut.png' });
  ok('1 : fiche de l’essai — « Aucune analyse mesurée », six valeurs au plus (estimées)', (await f.locator('[data-essai-verdict="sans"]').count()) === 1 && (await f.locator('[data-essai-ligne]').count()) <= 6 && (await f.locator('[data-essai-ligne="tav"]').count()) === 1);
  await f.locator('[data-essai-saisir]').click(); await page.waitForTimeout(400); let fo = ov(page);
  await fo.locator('[data-essai-valeur="tav"]').fill('11,6'); await fo.locator('[data-essai-valeur="at"]').fill('6'); await fo.locator('[data-essai-enregistrer]').click(); await page.waitForTimeout(500);
  f = ov(page);
  ok('1 : analyse saisie à la main → « Écart à vérifier » sur l’AT (6 pour 5,5 estimé), TAV dans l’écart toléré', (await f.locator('[data-essai-verdict="ecart"]').count()) === 1 && (await f.locator('[data-essai-ligne="at"][data-essai-alerte="ecart"]').count()) === 1 && (await f.locator('[data-essai-ligne="tav"][data-essai-alerte]').count()) === 0);
  const an = await page.evaluate((id) => JSON.parse(localStorage.getItem('oenotrack-db-v2')).analyses.filter((a) => a.fictifId === id), P.f);
  ok('1 : l’analyse est attachée à l’essai, sans lot', an.length === 1 && !an[0].lotId && an[0].valeurs.tav === 11.6, an);
  await f.locator('[data-dg-mode-choix="expert"]').click(); await page.waitForTimeout(300);
  ok('2 : mode expert — nombre de mesures et écart toléré, analyses de l’essai listées', (await f.locator('[data-essai-analyses] th', { hasText: /nombre de mesures/i }).count()) === 1 && (await f.locator('[data-essai-bulletins="1"]').count()) === 1);
  await f.locator('[data-essai-echantillon]').click(); await page.waitForTimeout(400); fo = ov(page);
  ok('3 : échantillon codé prérempli avec l’essai', (await fo.locator('[data-ech-form]').count()) === 1 && /Essai (?:PA|AF)-/.test(await fo.locator('[data-ech-ligne="0"] input, [data-ech-ligne="0"] select').first().evaluate((x) => x.value || (x.selectedOptions && x.selectedOptions[0] ? x.selectedOptions[0].textContent : ''))));
  await fo.locator('button.btn-primary').last().click(); await page.waitForTimeout(500);
  const ech = await page.evaluate((id) => JSON.parse(localStorage.getItem('oenotrack-db-v2')).echantillons.filter((e) => e.fictifId === id).map((e) => e.code), P.f);
  ok('3 : échantillon enregistré, il vise l’essai', ech.length === 1 && /^EC\d\d-/.test(ech[0]), ech);
  await page.screenshot({ path: SC + '/shots/t196-fiche.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 4. séance
  await page.locator('.subtab', { hasText: /^Dégustations/ }).first().click(); await page.waitForTimeout(300);
  await page.locator(`main [data-dg-ouvrir="${P.s}"]`).click(); await page.waitForTimeout(500); let s = ov(page);
  await s.locator('[data-dg-mode-choix="simple"]').first().click(); await page.waitForTimeout(300);
  ok('4 : séance — analyses des essais (simplifié) : une carte par essai, écart et « sans analyse »', (await s.locator('[data-dg-analyses="2"]').count()) === 1 && (await s.locator('[data-dg-essai][data-essai-verdict="ecart"]').count()) === 1 && (await s.locator('[data-dg-essai][data-essai-verdict="sans"]').count()) === 1);
  await s.locator('[data-dg-mode-choix="expert"]').first().click(); await page.waitForTimeout(300);
  ok('4 : expert — essais côte à côte (note, rang, TAV) et lien avec les notes', (await s.locator('[data-dg-cote="2"]').count()) === 1 && (await s.locator('[data-dg-cote-val$=":tav"]').count()) === 2 && (await s.locator('[data-dg-lien]').count()) === 1 && (await s.locator('[data-imprimer-liste="essais-cote-a-cote"]').count()) === 1);
  // 5. décision
  const sel = s.locator('[data-dg-decision-essai]'); const opts = await sel.locator('option').evaluateAll((L) => L.map((o) => [o.value, o.textContent]));
  const vA = (opts.find((o) => /Analyses/.test(o[1])) || [])[0]; const vB = (opts.find((o) => /Témoin/.test(o[1])) || [])[0];
  await sel.selectOption(vB); await page.waitForTimeout(200);
  ok('5 : décision — essai sans analyse signalé', (await s.locator('[data-dg-decision-analyse="sans"]').count()) === 1);
  await sel.selectOption(vA); await page.waitForTimeout(200);
  ok('5 : … essai en écart : valeurs rappelées, « Vous pouvez retenir cet essai quand même »', (await s.locator('[data-dg-decision-analyse="ecart"]').count()) === 1 && /quand même/.test(await s.locator('[data-dg-decision-analyse]').innerText()));
  await s.locator('[data-dg-decision-motif]').fill('Préféré du jury'); await s.locator('[data-dg-decider]').click(); await page.waitForTimeout(500); s = ov(page);
  ok('5 : décision enregistrée avec la trace de l’analyse', (await s.locator('[data-dg-decision-trace="ecart"]').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 6. réglages
  await page.locator('.subtab', { hasText: /Réglages/ }).first().click(); await page.waitForTimeout(400);
  ok('6 : réglages — écarts tolérés de l’équipe', (await page.locator('[data-essai-seuils]').count()) === 1);
  await page.locator('[data-essai-seuil="at"]').fill('1'); await page.locator('[data-essai-seuil="at"]').press('Enter'); await page.waitForTimeout(400);
  const se = await page.evaluate(() => essaiSeuils(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).at); ok('6 : écart toléré de l’AT enregistré (1)', se === 1, se);
  await ouvrirFictif(page, P); f = ov(page);
  ok('6 : … l’analyse de l’essai devient conforme', (await f.locator('[data-essai-verdict="conforme"]').count()) === 1, await page.evaluate((id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return [essaiComparaison(d, getR(d), { fictifId: id }, { tous: true }), d.settings.degustation]; }, P.f));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 7. liste des analyses
  await page.click('#tab-analyses'); await page.waitForTimeout(500);
  ok('7 : Analyses — l’analyse de l’essai est listée avec son essai', (await page.locator(`[data-analyse-essai="f:${P.f}"]`).count()) === 1);
  // 8. essai de dosage
  await page.evaluate((P) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = analyseSave(d, { date: todayISO(), degId: P.sd, degEchId: P.e9, valeurs: { sucres: '10,5' } }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r; }, P);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-degustation'); await page.waitForTimeout(400);
  await page.locator(`main [data-dg-ouvrir="${P.sd}"]`).click(); await page.waitForTimeout(500); s = ov(page);
  await s.locator('[data-dg-mode-choix="simple"]').first().click(); await page.waitForTimeout(300);
  ok('8 : séance de dosage — sucres mesurés comparés à la dose visée (écart)', (await s.locator(`[data-dg-essai="${P.e9}"][data-essai-verdict="ecart"]`).count()) === 1);
  ok('erreurs de page', !errors.length, errors);
  await browser.close();
}
// ---------- 9. anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: () => { localStorage.setItem('oenotrack-langue', 'en'); } });
  const P = await page.evaluate(prep); await page.evaluate((id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); analyseSave(d, { date: todayISO(), fictifId: id, valeurs: { at: '6' } }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, P.f);
  await page.reload(); await page.waitForTimeout(1500); await ouvrirFictif(page, P); const f = ov(page);
  await page.screenshot({ path: SC + '/shots/t196-en.png' });
  const t = await f.locator('[data-essai-verdict]').innerText();
  ok('9 : anglais — verdict traduit', /Gap to check/.test(t) && !/Écart/.test(t), t);
  ok('9 : erreurs de page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ tout est bon'); process.exit(ko ? 1 : 0);
