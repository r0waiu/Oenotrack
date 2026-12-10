// 0.74.0-alpha.1 : fiches d'enregistrement préremplies pour toutes les opérations (modèle propre à l'opération, tour de chai), pour les
// saisies hors du journal (hygiène : sélection de plusieurs entrées ; maintenance) et depuis un formulaire en cours (« 🖨 Fiche à remplir ») ;
// fiche imprimée notée avec ses saisies (fiches[].entites) ; entrée de vin rattachée à un lot déjà enregistré ; anglais au téléphone
import { open, pick } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 260)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const fermer = async (page) => { for (let i = 0; i < 8 && (await page.locator('.overlay').count()); i++) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(250); } };
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 1300 } });
  // 1. journal : une opération du catalogue → son propre modèle ; une cuvaison → tour de chai
  await page.click('#tab-ops'); await page.waitForTimeout(400); await fermer(page);
  await page.locator('main select').first().selectOption({ label: 'Toutes les campagnes' }); await page.waitForTimeout(300);
  const ficheDe = async (re) => { const tr = page.locator('main tbody tr', { hasText: re }).first(); await tr.locator('[data-op-menu]').click(); await page.waitForTimeout(150); await tr.locator('button[aria-label="Fiche d’enregistrement"]').click(); await page.waitForTimeout(700); return ov(page); };
  let s = await ficheDe(/Sulfitage/);
  let modele = await s.locator('select[aria-label="Modèle de fiche"]').first().inputValue();
  let t = await txt(s.locator('.fiche').first());
  ok('1 : sulfitage → modèle « Sulfitage » propre à l’opération (préfixe SUL), produit prérempli', modele === 'op-sulfitage' && t.startsWith('Sulfitage') && /SUL-\d{6}-\d/.test(t) && /Métabisulfite|SO₂|g\/hL/.test(t), `${modele} · ${t.slice(0, 160)}`);
  const choix = await s.locator('select[aria-label="Modèle de fiche"] option').count();
  ok('1 : liste des modèles : plus de 70 (un par opération)', choix > 70, choix);
  await fermer(page);
  const cuvaison = page.locator('main tbody tr', { hasText: /Remontage|Pigeage|Macération|Bâtonnage/ }).first();
  if (await cuvaison.count()) {
    await cuvaison.locator('[data-op-menu]').click(); await page.waitForTimeout(150); await cuvaison.locator('button[aria-label="Fiche d’enregistrement"]').click(); await page.waitForTimeout(700);
    t = await txt(ov(page).locator('.fiche').first());
    ok('1 : opération de cuvaison → modèle de l’opération avec tour de chai', /Tour de chai|Cuves concernées|Heure du passage/.test(t) || /Densité/.test(t), t.slice(0, 200));
    await fermer(page);
  } else ok('1 : (aucune opération de cuvaison dans l’exemple : non vérifié)', true);
  // 2. hygiène : deux entrées choisies → une seule fiche « Nettoyage », notée avec ses saisies
  await page.click('#tab-hygiene'); await page.waitForTimeout(400);
  const cases = page.locator('[data-hyg-choisir]');
  ok('2 : journal d’hygiène — une case par entrée pour la fiche', (await cases.count()) >= 2, await cases.count());
  await cases.nth(0).check(); await cases.nth(1).check(); await page.waitForTimeout(200);
  const bsel = page.locator('[data-hyg-fiche-sel] button');
  ok('2 : « 🖨 Fiche de la sélection (2) »', (await bsel.count()) === 1 && /Fiche de la sélection \(2\)/.test(await bsel.innerText()));
  await bsel.click(); await page.waitForTimeout(700); s = ov(page);
  t = await txt(s.locator('.fiche').first());
  const nLignes = await s.locator('.fiche .ft tbody tr').count();
  ok('2 : une seule fiche « Nettoyage et désinfection », une ligne par cible et par action (préremplie)', (await s.locator('.fiche').count()) === 1 && /Nettoyage/.test(t) && nLignes >= 2 && /☐/.test(t), `${nLignes} · ${t.slice(0, 200)}`);
  const nf0 = (await db(page)).fiches.length;
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), s.locator('button', { hasText: '⬇ PDF' }).click()]); await dl.path(); await page.waitForTimeout(800);
  let d = await db(page); const fi = d.fiches[d.fiches.length - 1];
  ok('2 : imprimée → notée dans « Fiches imprimées » avec ses deux entrées d’hygiène (entites)', d.fiches.length === nf0 + 1 && Array.isArray(fi.entites) && fi.entites.length === 2 && fi.entites.every((x) => x.kind === 'hygiene') && (fi.sources || []).length === 0, JSON.stringify(fi));
  await fermer(page);
  // 3. formulaire en cours : « 🖨 Fiche à remplir » (rien enregistré)
  await page.locator('[data-vg="hygiene-nouvelle"]').click(); await page.waitForTimeout(500); s = ov(page);
  const bb = s.locator('[data-fiche-brouillon="hygiene"]');
  ok('3 : nouvelle entrée d’hygiène — bouton « 🖨 Fiche à remplir » au pied', (await bb.count()) === 1);
  const nh = (await db(page)).hygiene.length;
  await bb.click(); await page.waitForTimeout(700);
  const fiches = await page.locator('.overlay .fiche').count();
  ok('3 : formulaire incomplet → fiche ouverte quand même (vierge ou partielle) ou message, rien d’enregistré', (fiches >= 1 || (await page.locator('.toast, [role=status], [role=alert]').count()) >= 1) && (await db(page)).hygiene.length === nh);
  await fermer(page);
  // 4. maintenance : « 🖨 » sur une intervention
  await page.click('#tab-equipements'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: 'Maintenance' }).first().click(); await page.waitForTimeout(400);
  const bm = page.locator('[data-fiche-entite="maintenance"]').first();
  if (await bm.count()) {
    await bm.click(); await page.waitForTimeout(700); t = await txt(ov(page).locator('.fiche').first());
    ok('4 : intervention de maintenance → fiche « Intervention de maintenance » (MNT), matériel prérempli', /^Intervention de maintenance/.test(t) && /MNT-/.test(t), t.slice(0, 200));
    await fermer(page);
  } else ok('4 : intervention de maintenance listée', false);
  // 5. entrée de vin : n° de lot déjà enregistré → le vin rejoint ce lot
  d = await db(page);
  const R = await page.evaluate(() => Object.values(replay(JSON.parse(localStorage.getItem('oenotrack-db-v2')), '2026-12-31').portions).filter((p) => p.vol > 0.5).map((p) => p.contenantId));
  const occ = new Set(R); const V = d.contenants.filter((c) => c.statut !== 'archive' && !occ.has(c.id));
  const entree = async (cont, code, vol) => {
    await page.click('#tab-ops'); await page.waitForTimeout(400); await fermer(page);
    await page.locator('main button:text-is("Réception de vin")').first().click(); await page.waitForTimeout(600); const f = ov(page);
    const p0 = d.apporteurs.find((a) => a.vendeur) || d.apporteurs[0];
    await pick(page, f.locator('input[aria-label="Partenaire"]').first(), p0.nom.slice(0, 4), p0.nom);
    await pick(page, f.locator('input[placeholder="Contenant…"]').first(), cont.nom, cont.nom);
    await f.locator('[data-champ="volL"] input, .inp.num').first().fill(vol);
    await f.locator('[data-champ="code"] input').fill(code); await f.locator('[data-champ="millesime"] input').fill('2025'); await page.waitForTimeout(300);
    return f;
  };
  let f = await entree(V[0], 'T137-L', '6');
  ok('5 : nouveau n° de lot : pas d’encadré « Lot déjà enregistré »', (await f.locator('[data-reprise-rattache]').count()) === 0);
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(800); await fermer(page);
  f = await entree(V[1], 'T137-L', '4');
  ok('5 : même n° de lot → encadré « Lot déjà enregistré : le vin rejoindra ce lot »', (await f.locator('[data-reprise-rattache]').count()) === 1 && /rejoindra ce lot/i.test(await f.innerText()) && /T137-L/.test(await f.locator('[data-reprise-rattache]').innerText()));
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(900);
  d = await db(page); const lots = d.lots.filter((l) => l.code === 'T137-L'); const ops = d.ops.filter((o) => o.type === 'reprise' && lots.some((l) => l.id === o.lotId));
  ok('5 : enregistré — un seul lot, deux contenants, la deuxième saisie suit la première (lotPartage)', lots.length === 1 && ops.length === 2 && ops.filter((o) => o.lotPartage).length === 1 && (await page.locator('.overlay').count()) === 0, JSON.stringify(ops.map((o) => [o.contenantId, o.lotId, o.lotPartage])));
  ok('aucune erreur JavaScript', errors.length === 0, errors.join(' | '));
  await browser.close();
}
// 6. anglais au téléphone : bouton du formulaire traduit
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-hygiene'); await page.waitForTimeout(500);
  await page.locator('[data-vg="hygiene-nouvelle"]').click(); await page.waitForTimeout(600);
  const pied = ov(page); const plus = pied.locator('[data-sheet-plus]');
  if (await plus.count()) { await plus.click(); await page.waitForTimeout(300); }
  const b = page.locator('[data-fiche-brouillon="hygiene"]');
  ok('6 : anglais au téléphone — « 🖨 Sheet to fill in »', (await b.count()) >= 1 && /Sheet to fill in/.test(await b.first().innerText()), (await b.count()) ? await b.first().innerText() : '');
  ok('6 : aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('aucune erreur JavaScript (anglais)', errors.length === 0, errors.join(' | '));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT');
process.exit(ko ? 1 : 0);
