// 0.95.0-alpha.2 (audit des opérations, lot 1) : opérations renommées et reclassées (groupes « Mouvements de vin », « Contrôles & mesures »,
// « Entrées & stock »), « Désacidification », origine d'une réception de vin (partenaire obligatoire pour un achat seulement), menu d'une cuve
// filtré sur la phase du lot, alertes de phase et d'acidité (jamais un refus), phases dans le catalogue, « Écoulage » sans vendange encuvée,
// réception de bouteilles en Cave, anglais au téléphone. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const enregistrer = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
// ferme la fiche ouverte (et confirme l'abandon s'il est demandé)
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
// base d'exemple : « Écoulage » affiché, une désacidification déjà saisie sur le lot de la Cuve 10
const PREP = () => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d);
  d.lists.operations.find((o) => o.id === 'ecoulage').masque = false;
  const c10 = d.contenants.find((c) => c.nom === 'Cuve 10'); const p = Object.values(R.portions).find((x) => x.contenantId === c10.id && x.vol > 1);
  const pr = d.produits.find((x) => /bentonite/i.test(x.nom)) || d.produits[0]; const ar = d.arrivages.find((a) => a.produitId === pr.id);
  const r = opSave(d, { type: 'intrant', sousType: 'desacidification', date: '2026-11-20', portionId: p.id, motif: 'Désacidification', lignes: [{ produitId: pr.id, arrivageId: ar ? ar.id : '', qty: 10 }], operateurs: [], notes: 'Essai fictif t166' });
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return `${r.ok} ${r.msg || ''}`; };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-27T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  const prep = await page.evaluate(PREP); await page.reload(); await page.waitForTimeout(1500);
  ok('0 : base préparée (désacidification fictive enregistrée)', /^true/.test(prep), prep);
  // 1. choix des opérations : noms, groupes, pastilles de phase
  await page.click('#tab-ops'); await page.waitForTimeout(600);
  const pan = page.locator('[data-nouvelle-op-panneau]');
  const groupes = await pan.locator('[data-groupe]').evaluateAll((els) => els.map((e) => e.getAttribute('data-groupe')));
  ok('1 : groupes — Mouvements de vin, Contrôles & mesures, Entrées & stock, Assemblages & réserve ; plus « Assemblage & stock »', ['Mouvements de vin', 'Contrôles & mesures', 'Entrées & stock', 'Assemblages & réserve'].every((g) => groupes.includes(g)) && !groupes.includes('Assemblage & stock'), groupes);
  const dans = async (g) => pan.locator(`[data-groupe="${g}"] [data-op-choix]`).evaluateAll((els) => els.map((e) => e.getAttribute('data-op-choix')));
  ok('1 : Mouvements de vin = soutirage, transfert, mise en fût, ouillage ; Contrôles & mesures = dégustation, jaugeage, changement de stade ; Entrées & stock = réception de vin', (await dans('Mouvements de vin')).join() === 'soutirage,transfert,entonnage,ouillage'
    && (await dans('Contrôles & mesures')).slice().sort().join() === 'degustation,etape,jaugeage' && (await dans('Entrées & stock')).join() === 'entree_vin', [await dans('Mouvements de vin'), await dans('Contrôles & mesures'), await dans('Entrées & stock')]);
  const tous = await pan.locator('[data-groupe] [data-op-choix]').evaluateAll((els) => els.map((e) => [e.getAttribute('data-op-choix'), e.innerText.replace(/\s+/g, ' ').trim()]));
  const nom = (id) => (tous.find((x) => x[0] === id) || [])[1] || '';
  ok('1 : noms — Réception de vin, Réception de moûts, Acidification, Désacidification, Stabilisation tartrique par le froid, Expédition de vin en vrac ; ni « Reprise de stock » ni « Morceaux de bois »', /Réception de vin$/.test(nom('entree_vin')) && /Réception de moûts$/.test(nom('entree_mout')) && /Acidification$/.test(nom('acidification')) && /Désacidification$/.test(nom('desacidification'))
    && /Stabilisation tartrique par le froid$/.test(nom('froid')) && /Expédition de vin en vrac$/.test(nom('sortie')) && /Ajout d’intrants ou d’auxiliaires technologiques$/.test(nom('intrant')) && !tous.some((x) => x[0] === 'reprise' || x[0] === 'copeaux'), tous.map((x) => x[1]).join(' | ').slice(0, 600));
  const fph = pan.locator('[data-ops-phases-filtre]');
  ok('1 : pastilles « Phase du vin » — Toutes, Moût, Fermentation, Vin avec leurs nombres', (await fph.count()) === 1 && (await fph.locator('[data-ops-phase]').count()) === 3 + 1 && /Phase du vin/.test(await txt(fph)) && /\(\d+\)/.test(await txt(fph)), await txt(fph));
  await fph.locator('[data-ops-phase="mout"]').click(); await page.waitForTimeout(300);
  const mout = await pan.locator('[data-groupe] [data-op-choix]').evaluateAll((els) => els.map((e) => e.getAttribute('data-op-choix')));
  ok('1 : phase « Moût » — débourbage, levurage et sulfitage proposés ; soutirage, filtration et stabilisation par le froid retirés', ['debourbage', 'levurage', 'sulfitage', 'transfert'].every((x) => mout.includes(x)) && !['soutirage', 'filtration', 'froid', 'batonnage'].some((x) => mout.includes(x)), mout.join(','));
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-ops'); await page.waitForTimeout(600);
  ok('1 : phase retenue sur cet appareil après rechargement', (await pan.locator('[data-ops-phase="mout"]').getAttribute('aria-pressed')) === 'true' && JSON.parse(await page.evaluate(() => localStorage.getItem('oenotrack-ops-choix'))).phase === 'mout');
  await pan.locator('[data-ops-phase="tous"]').click(); await page.waitForTimeout(300);
  // 2. réception de vin : origine, partenaire obligatoire pour un achat seulement
  await pan.locator('[data-op-choix="entree_vin"]').first().click(); await page.waitForTimeout(700);
  let f = ov();
  ok('2 : « Réception de vin » — « Origine du vin » proposée, « Achat ou vin reçu d’un partenaire » par défaut', /Réception de vin/.test(await txt(f.locator('.sheet-h, h2, h3').first())) && (await f.locator('[data-reception-origine]').inputValue()) === 'achat' && (await f.locator('[data-reception-origine] option').count()) === 3);
  const d0 = await db(page); const vide = d0.contenants.find((c) => c.nom === 'Fût 02') || d0.contenants[0];
  const ct = f.getByPlaceholder('Contenant…'); await ct.click(); await ct.fill(vide.nom); await page.waitForTimeout(200); await f.locator('[role=option]', { hasText: vide.nom }).first().click(); await page.waitForTimeout(200);
  await f.locator('.inp.num').first().fill('1,5'); await f.locator('[data-champ="code"] input').fill('T166-RET'); await f.locator('[data-champ="millesime"] input').fill('2025');
  await enregistrer(f); await page.waitForTimeout(600);
  ok('2 : achat sans partenaire → refusé sous le champ du partenaire', (await page.locator('.overlay').count()) >= 1 && /partenaire qui vend ou livre le vin/.test(await txt(f)) && !(await db(page)).lots.some((l) => l.code === 'T166-RET'));
  await f.locator('[data-reception-origine]').selectOption('retour'); await page.waitForTimeout(300);
  ok('2 : « Retour d’un stockage extérieur » — partenaire (dépositaire) facultatif', /Partenaire \(dépositaire\), facultatif/.test(await txt(f)));
  await enregistrer(f); await page.waitForTimeout(900);
  let d = await db(page); const lotR = d.lots.find((l) => l.code === 'T166-RET'); const opR = d.ops.find((o) => o.type === 'reprise' && lotR && o.lotId === lotR.id);
  ok('2 : enregistrée sans partenaire — origine « retour », sans sous-type (lue par toutes les versions), 150 L', !!opR && opR.origine === 'retour' && !opR.sousType && !opR.apporteurId && Math.round(opR.volL) === 150 && (await page.locator('.overlay').count()) === 0, opR);
  const l1 = await txt(page.locator('main tbody tr', { hasText: 'T166-RET' }).first());
  ok('2 : journal — « Reprise de stock (externes) » avec « retour de stockage »', /Reprise de stock \(externes\)/.test(l1) && /retour de stockage/.test(l1), l1.slice(0, 200));
  // 3. menu d'une cuve de moût : filtré sur la phase, « Opérations des autres phases »
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  const Rm = await page.evaluate(() => { const d2 = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d2); const p = Object.values(R.portions).find((x) => x.vol > 1 && ['mout', 'mout_debourbe'].includes((R.lots[x.lotId] || {}).stade)); return p ? { nom: d2.contenants.find((c) => c.id === p.contenantId).nom, code: R.lots[p.lotId].code } : null; });
  ok('3 : une cuve de moût dans la base d’exemple', !!Rm, Rm);
  await page.locator('.pitem', { hasText: Rm.nom }).first().click({ button: 'right' }); await page.waitForTimeout(400);
  let mi = await page.locator('.ctxmenu .mi').allInnerTexts();
  ok('3 : menu de la cuve de moût — Débourbage, Levurage, Sulfitage, Transfert ; ni Soutirage, ni Filtration, ni Stabilisation tartrique par le froid', ['Débourbage', 'Levurage', 'Sulfitage', 'Transfert'].every((x) => mi.some((m) => m.includes(x))) && !mi.some((m) => /^\W*(Soutirage|Filtration|Stabilisation tartrique par le froid)\s*$/.test(m.trim())), mi.join(' | ').slice(0, 500));
  ok('3 : « Réception de vin ici » et « Réception de moûts ici » ; plus de « Reprise de stock (externes) ici »', mi.some((m) => /Réception de vin ici/.test(m)) && mi.some((m) => /Réception de moûts ici/.test(m)) && !mi.some((m) => /Reprise de stock/.test(m)));
  const autresPh = page.locator('.ctxmenu [data-ops-autres-phases]');
  ok('3 : « Opérations des autres phases (n)… »', (await autresPh.count()) === 1 && /Opérations des autres phases \(\d+\)…/.test(await autresPh.innerText()));
  await autresPh.click(); await page.waitForTimeout(300); mi = await page.locator('.ctxmenu .mi').allInnerTexts();
  ok('3 : … toutes les opérations montrées (Filtration, Soutirage)', mi.some((m) => /Filtration/.test(m)) && mi.some((m) => /Soutirage/.test(m)), mi.length);
  await page.locator('.ctxmenu .mi', { hasText: /^\W*Filtration\s*$/ }).first().click(); await page.waitForTimeout(700); f = ov();
  const al = f.locator('[data-op-phase-alerte]');
  ok('3 : filtration d’un moût — alerte de phase, sans blocage', (await al.count()) === 1 && /ne correspond pas au stade du lot/.test(await txt(al)) && new RegExp(Rm.code.replace(/[-.]/g, '.')).test(await txt(al)), (await al.count()) ? await txt(al) : await txt(f));
  await fermer(page);
  // 4. acidification d'un lot déjà désacidifié : alerte, jamais un refus
  // horloge figée par le harnais : le second clic droit resterait ignoré (anti-rebond) — bouton « ⋯ » de la cuve
  const c10id = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).contenants.find((c) => c.nom === 'Cuve 10').id);
  await page.locator(`[data-plan-menu="${c10id}"]`).click(); await page.waitForTimeout(400);
  await page.locator('.ctxmenu .mi', { hasText: /Autres opérations/ }).first().click(); await page.waitForTimeout(300);
  await page.locator('.ctxmenu .mi', { hasText: /^\W*Acidification\s*$/ }).first().click(); await page.waitForTimeout(700); f = ov();
  const aa = f.locator('[data-acidite-alerte]');
  ok('4 : acidification d’un lot désacidifié — « Pratiques qui s’excluent », datée, à vérifier', (await aa.count()) === 1 && (await aa.getAttribute('data-acidite-alerte')) === 'desacidification' && /Pratiques qui s’excluent/.test(await txt(aa)) && /désacidification le 20\/11\/2026/.test(await txt(aa)) && /à vérifier/.test(await txt(aa)), (await aa.count()) ? await txt(aa) : (await txt(f)).slice(0, 300));
  await fermer(page);
  // 5. « Écoulage » sans vendange encuvée : transfert, et le formulaire le dit
  await page.click('#tab-ops'); await page.waitForTimeout(500);
  await pan.locator('[data-nouvelle-op-recherche]').fill('Écoulage'); await page.waitForTimeout(300);
  await pan.locator('[data-op-choix="ecoulage"]').first().click(); await page.waitForTimeout(700); f = ov();
  ok('5 : « Écoulage » sans vendange encuvée — formulaire de transfert avec l’explication (Pressoir › Encuvage & écoulage)', (await f.locator('[data-rouge-transfert]').count()) === 1 && /saisi comme un transfert/.test(await txt(f.locator('[data-rouge-transfert]'))) && (await f.locator('[data-rouge-sortie]').count()) === 0);
  await fermer(page);
  // 6. catalogue : phases affichées et réglables, opérations internes absentes
  await page.evaluate(() => { window.__nav = 1; }); await page.locator('main [role=tab]', { hasText: /Catalogue/ }).first().click(); await page.waitForTimeout(600);
  const ligneS = page.locator('main [data-op="soutirage"]');
  ok('6 : catalogue — « Fermentation · Vin » sur le soutirage, « Toutes phases » sur le sulfitage ; ni reprise de stock ni morceaux de bois', (await ligneS.count()) === 1 && /Fermentation · Vin/.test(await txt(ligneS.locator('[data-op-phases-texte]'))) && /Toutes phases/.test(await txt(page.locator('main [data-op="sulfitage"] [data-op-phases-texte]')))
    && (await page.locator('main [data-op="reprise"], main [data-op="copeaux"]').count()) === 0 && (await page.locator('main [data-ops-phases-filtre]').count()) === 1);
  await ligneS.locator('button', { hasText: /Modifier/ }).first().click(); await page.waitForTimeout(500); f = ov();
  const cases = f.locator('[data-op-phases-choix] input[type=checkbox]');
  ok('6 : formulaire de l’opération — cases « Phases du vin » (Fermentation et Vin cochées)', (await cases.count()) === 4 && (await cases.nth(1).isChecked()) && (await cases.nth(2).isChecked()) && !(await cases.nth(0).isChecked()));
  await cases.nth(0).check(); await page.waitForTimeout(150); await enregistrer(f); await page.waitForTimeout(700);
  d = await db(page);
  ok('6 : phase « Moût » ajoutée au soutirage, enregistrée', JSON.stringify(d.lists.operations.find((o) => o.id === 'soutirage').phases) === '["mout","ferm","vin"]' && /Moût · Fermentation · Vin/.test(await txt(page.locator('main [data-op="soutirage"] [data-op-phases-texte]'))));
  await page.screenshot({ path: SC + '/shots/t166-catalogue.png' });
  // 7. Cave : réception de bouteilles sur lattes, origine « stock de départ »
  await page.click('#tab-cave'); await page.waitForTimeout(600);
  const bc = page.locator('main [data-cave-reception]');
  ok('7 : Cave — « Réception de flacons » (0.105.0-alpha.1)', (await bc.count()) === 1 && /Réception de flacons/.test(await bc.innerText()));
  await bc.click(); await page.waitForTimeout(700); f = ov();
  ok('7 : … formulaire en bouteilles, origine « Stock de départ » proposée', (await f.locator('[data-reception-origine]').inputValue()) === 'depart' && (await f.locator('[data-flacons]').count()) === 1); // 0.105.0-alpha.1 : lignes de flacons
  await fermer(page);
  ok('aucune erreur de page (bureau)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
{
  // 8. anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, date: '2026-11-27T10:00:00', init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  await page.waitForTimeout(800); await page.click('#tab-ops'); await page.waitForTimeout(900);
  const pan = page.locator('[data-nouvelle-op-panneau]'); const t8 = await txt(pan);
  ok('8 : anglais — « Wine reception », « Must reception », « Deacidification », « Wine movements », « Checks & measurements », « Wine phase »', /Wine reception/.test(t8) && /Must reception/.test(t8) && /Deacidification/.test(t8) && /Wine movements/.test(t8) && /Checks & measurements/.test(t8) && /Wine phase/.test(t8), t8.slice(0, 500));
  ok('8 : aucun reste de français parmi les nouveaux noms', !/Réception de|Désacidification|Mouvements de vin|Contrôles & mesures|Entrées & stock|Phase du vin|Expédition de vin/.test(t8), (t8.match(/Réception de[^|]{0,30}|Désacidification|Mouvements de vin|Contrôles & mesures|Entrées & stock|Phase du vin|Expédition de vin/g) || []).join(' | '));
  await pan.locator('[data-op-choix="entree_vin"]').first().click(); await page.waitForTimeout(800);
  const f = page.locator('.overlay').last(); const tf = await txt(f);
  ok('8 : formulaire — « Origin of the wine », « Purchase or wine received from a partner »', /Origin of the wine/.test(tf) && /Purchase or wine received from a partner/.test(tf) && !/Origine du vin|Achat ou vin/.test(tf), tf.slice(0, 300));
  ok('8 : téléphone — sans débordement horizontal', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  await page.screenshot({ path: SC + '/shots/t166-telephone.png' });
  ok('aucune erreur de page (téléphone)', errors.length === 0, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `t166 : ${ko} ÉCHEC(S)` : 't166 : TOUS LES TESTS PASSENT (opérations renommées et reclassées, origine d’une réception, phases, alertes, catalogue, anglais)');
process.exit(ko ? 1 : 0);
