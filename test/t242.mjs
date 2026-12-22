// 0.162.0-alpha.1 : lieux d'emploi des produits d'hygiène — réglages (lieux de production, zones, locaux), fiche allégée d'un produit pour les
// vitres, produits prévus ailleurs en fin de liste avec alerte, non-conformité seulement en chai, filtre par lieu, plan type « Bureaux… » ;
// anglais au téléphone. Base de test 0.162.0-alpha.1 (données fictives), lignes du plan type retirées pour les charger ici.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const B = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.162.0-alpha.1-lieux-hygiene.json', import.meta.url), 'utf8'));
B.produitsHygiene.find((p) => p.id === 'ph321').archive = true; // moins de huit produits : liste simple
B.planNettoyage = B.planNettoyage.filter((e) => e.planType !== 'lieux'); B.lists.locaux = B.lists.locaux.filter((l) => l.id !== 'loc_exterieurs'); const fx = JSON.stringify(B); const id = (n) => B.produitsHygiene.find((p) => p.nom.startsWith(n)).id;
const init = (en) => `if (!localStorage.getItem('t242')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); ${en ? "localStorage.setItem('oenotrack-langue','en');" : ''} localStorage.setItem('t242', '1'); }`;
const allerHyg = async (page, onglet) => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: onglet }).first().click(); await page.waitForTimeout(400); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 }, init: init(false) });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const haut = () => page.locator('.overlay').last();
  // 1. réglages
  await allerHyg(page, /Réglages/); const R = page.locator('[data-hyg-lieux-reglages]');
  ok('1. réglages : chai, cave et habillage = production d’origine ; bureaux, sanitaires, extérieurs et « Boutique » non', (await R.locator('[data-hyg-lieu-production-etat="oui"]').count()) === 3 && (await R.locator('[data-hyg-lieu-production-etat="non"]').count()) === 4);
  await R.locator('[data-hyg-locaux-courants="1"] , button[data-hyg-locaux-courants]').first().click(); await page.waitForTimeout(400);
  ok('1. local courant manquant ajouté avec son lieu ; bouton retiré', (await db()).lists.locaux.find((l) => l.id === 'loc_exterieurs').lieu === 'exterieurs' && (await R.locator('[data-hyg-locaux-courants]').count()) === 0);
  await R.locator('[data-hyg-lieux-zones] > summary').click(); await R.locator('[data-hyg-zone-lieux="tirage"] [data-hyg-zone-lieu="cave"]').click(); await page.waitForTimeout(400);
  ok('1. zone Tirage : chai et cave', (await db()).settings.hygieneLieux.zones.tirage.join() === 'chai,cave');
  await R.locator('[data-hyg-local-lieu="laveuse"] select').selectOption('exterieurs'); await page.waitForTimeout(400);
  ok('1. lieu d’un local réglé', (await db()).lists.locaux.find((l) => l.id === 'laveuse').lieu === 'exterieurs');
  ok('1. liste « Lieux d’emploi des produits » personnalisable, « Boutique (fictif) » utilisée non supprimable', (await page.locator('[data-hyg-liste="hygLieux"] [data-hyg-item]').count()) === 7 && await page.locator('[data-hyg-liste="hygLieux"] [data-hyg-supprimer="boutique-fictif"]').isDisabled());
  // 1 bis. lieux déjà existants : sites, zones du plan de cave, emplacements de cave
  const PX = R.locator('[data-hyg-places]'); const zone = `zone:site2:${B.sites.find((x) => x.id === 'site2').zones[0].id}`; const gal = `emp:${B.emplacements.find((e) => /^Galerie nord/.test(e.nom)).id}`;
  ok('1 bis. sites, zone et galerie listés avec leur type ; pupitres et gyropalettes écartés ; galerie déjà dans les locaux', (await PX.locator('[data-hyg-place]').count()) === 4 && !/Pupitre|Gyropalette/.test(await txt(PX)) && (await PX.locator(`[data-hyg-place="${gal}"] [data-hyg-place-local]`).count()) === 1 && /Par défaut : Cave et galeries/.test(await txt(PX.locator(`[data-hyg-place="${gal}"]`))), await txt(PX));
  await PX.locator(`[data-hyg-place-ajouter="${zone}"]`).click(); await page.waitForTimeout(400); let dz = await db(); ok('1 bis. « ＋ Local à nettoyer » : zone reprise sans la ressaisir', dz.lists.locaux.some((l) => l.place === zone && l.label === 'Salle des fûts (fictif)') && (await PX.locator(`[data-hyg-place="${zone}"] [data-hyg-place-local]`).count()) === 1);
  await PX.locator('[data-hyg-place="site:site2"] select').selectOption('_nouveau'); await page.waitForTimeout(400); dz = await db(); const nl = dz.lists.hygLieux.find((x) => x.label === 'Chai de Vertus'); ok('1 bis. lieu d’emploi créé du nom du site et relié', nl && nl.production === true && dz.settings.hygieneLieux.places['site:site2'] === nl.id);
  await R.scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t242-reglages.png' });
  // 2. nouveau produit : lieu proposé selon la nature, fiche allégée
  await allerHyg(page, /Produits d’hygiène/); await page.getByRole('button', { name: '＋ Nouveau produit' }).click(); await page.waitForTimeout(500); let F = haut();
  ok('2. nouveau produit : fiche complète, aucun lieu coché', (await F.locator('[data-hyg-leger]').count()) === 0 && (await F.locator('[data-hyg-lieux-choix] [aria-pressed="true"]').count()) === 0 && (await F.locator('select[aria-label="Rinçage après usage"]').inputValue()) === 'oui');
  await F.locator('select[aria-label="Nature"]').selectOption('vitres'); await page.waitForTimeout(200);
  ok('2. nature « vitres » : bureaux proposés, rubriques alimentaires repliées, rinçage non précisé, sécurité toujours là', (await F.locator('[data-hyg-lieu="bureaux"][aria-pressed="true"]').count()) === 1 && (await F.locator('[data-hyg-leger="replie"]').count()) === 1 && (await F.locator('select[aria-label="Rinçage après usage"]').inputValue()) === '' && await F.getByLabel('Mention d’avertissement').first().isVisible().catch(() => false) !== undefined && /Pictogrammes de danger/.test(await txt(F)));
  await F.locator('[data-hyg-lieux-choix]').scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t242-fiche.png' });
  await F.locator('[data-hyg-lieu="cave"]').click(); await page.waitForTimeout(150); ok('2. cave cochée aussi : fiche complète de nouveau', (await F.locator('[data-hyg-leger]').count()) === 0);
  await F.locator('[data-hyg-lieu="cave"]').click(); await F.getByPlaceholder('ex. Soude caustique 30 %').fill('Vitro fictif 242'); await F.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(700);
  const p = (await db()).produitsHygiene.find((x) => /^Vitro fictif/i.test(x.nom)); ok('2. enregistré : nature, lieu, rinçage non précisé', p && p.type === 'vitres' && p.lieux.join() === 'bureaux' && p.rincage === '', p);
  ok('2. fiche : pastille « Bureaux et accueil »', (await haut().locator('[data-hyg-lieu-pastille="bureaux"]').count()) === 1); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 3. filtre des produits
  await page.locator('main select[aria-label="Lieu d’emploi"]').selectOption('sanitaires'); await page.waitForTimeout(300); const M = await txt(page.locator('main table').first());
  ok('3. filtre « sanitaires » : Sanisol et les produits sans lieu, ni vitres ni acide du chai', /Sanisol/.test(M) && /Sacs et papier/.test(M) && !/Clairvitre/.test(M) && !/Acide peracétique/.test(M), M);
  // 4. saisie dans les bureaux
  await allerHyg(page, /Journal d’hygiène/); await page.locator('[data-hyg-tout-voir]').click(); await page.waitForTimeout(300); await page.locator('[data-hyg-carte="local:loc_bureaux"]').click(); await page.waitForTimeout(500); let H = haut();
  const O = await H.locator('select[aria-label="Produit 1"] option').evaluateAll((L) => L.map((o) => [o.value, o.textContent])); const iS = O.findIndex((o) => o[0] === id('Sanisol')); const iV = O.findIndex((o) => o[0] === id('Clairvitre'));
  ok('4. bureaux : vitres d’abord, produits des autres lieux en fin de liste avec leur lieu', iV >= 0 && iS > iV && /prévu pour : Sanitaires, vestiaires et réfectoire/.test(O[iS][1]) && O.slice(iS).every((o) => /prévu pour/.test(o[1])) && /prévu pour/.test(O.find((o) => o[0] === 'ph320')[1]), O);
  await H.locator('select[aria-label="Produit 1"]').selectOption(id('Sanisol')); await page.waitForTimeout(300); ok('4. alerte simple, pas « non conforme »', /Sanisol fictif 162 : prévu pour Sanitaires, vestiaires et réfectoire, employé ailleurs \(Bureaux/.test(await txt(H)) && !/Non conforme/.test(await txt(H)));
  await H.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600); let L1 = (await db()).hygiene.slice(-1)[0]; ok('4. entrée enregistrée sans écart noté', L1.cibleId === 'loc_bureaux' && !L1.lieuEcarts);
  // 5. saisie sur une cuve
  await page.locator('[data-hyg-carte="contenant:ct30"]').click(); await page.waitForTimeout(500); H = haut(); await H.locator('select[aria-label="Produit 1"]').selectOption(p.id); await page.waitForTimeout(300);
  ok('5. cuve : « Non conforme : … prévu pour Bureaux et accueil, employé en chai (Cuve 10) »', /Non conforme : Vitro [Ff]ictif 242 : prévu pour Bureaux et accueil, employé en chai \(Cuve 10\)/.test(await txt(H))); await page.screenshot({ path: SC + '/shots/t242-alerte.png' });
  await H.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600); L1 = (await db()).hygiene.slice(-1)[0];
  ok('5. enregistrée, écart noté, pastille au journal', L1.lieuEcarts.length === 1 && (await page.locator(`[data-hyg-lieu-nc="${L1.id}"]`).count()) === 1);
  // 6. filtre du journal
  const n0 = await page.locator('[data-hyg-choisir]').count(); await page.locator('main select[aria-label="Lieu d’emploi"]').selectOption('bureaux'); await page.waitForTimeout(300); ok('6. journal filtré : les deux entrées des bureaux', n0 > 2 && (await page.locator('[data-hyg-choisir]').count()) === 2, [n0]);
  // 7. plan type et filtre du plan
  await allerHyg(page, /Plan de nettoyage/); await page.locator('main select[aria-label="Lieu d’emploi"]').selectOption('bureaux'); await page.waitForTimeout(300); ok('7. plan filtré sur les bureaux : aucune ligne, explication', (await page.locator('[data-plan-lieu-vide]').count()) === 1 && (await page.locator('[data-plan-ligne]').count()) === 0);
  await page.locator('[data-plan-type-ouvrir]').click(); await page.waitForTimeout(400); const T = haut(); ok('7. plan type : groupe « Bureaux… » décoché', (await T.locator('[data-plan-type-groupe="lieux"] input:checked').count()) === 0 && (await T.locator('[data-plan-type-groupe="lieux"] [data-plan-type-ligne]').count()) === 8);
  for (const b of await T.locator('[data-plan-type-groupe]:not([data-plan-type-groupe="lieux"]) input:checked').all()) await b.uncheck();
  await T.locator('[data-plan-type-tout-lieux]').click(); await T.getByRole('button', { name: /Ajouter au plan/ }).click(); await page.waitForTimeout(700);
  ok('7. huit lignes ajoutées, sans alerte ; les lignes des bureaux s’affichent', (await db()).planNettoyage.filter((e) => e.planType === 'lieux' && e.enregistrer === false).length === 8 && (await page.locator('[data-plan-ligne]').count()) === 4 && (await page.locator('[data-plan-alertes-ligne="pl_vitres"][data-plan-alertes-etat="off"]').count()) === 1, await page.locator('[data-plan-ligne]').count());
  ok('7. … marquées « à vérifier », jamais « proposé par l’IA »', (await txt(page.locator('[data-plan-a-verifier="pl_vitres"]'))) === 'à vérifier');
  await page.screenshot({ path: SC + '/shots/t242-plan.png' });
  // 8. ligne du plan : produit d'un autre lieu signalé
  await page.locator('[data-plan-ligne="pl_vitres"]').getByRole('button', { name: 'Modifier' }).click(); await page.waitForTimeout(500); F = haut(); await F.locator('select[aria-label="Produit 1"]').selectOption(`p:${id('Sanisol')}`); await F.getByRole('button', { name: /Enregistrer/ }).last().click(); await page.waitForTimeout(600);
  ok('8. ligne « Vitres » : produit prévu pour les sanitaires signalé', /Sanisol fictif 162 : prévu pour Sanitaires/.test(await txt(page.locator(`[data-plan-lieu-alerte="${id('Sanisol')}"]`))));
  ok('aucune erreur dans la page', errors.length === 0, errors); await browser.close();
}
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 844 }, init: init(true) });
  const large = () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  await allerHyg(page, /Settings/); ok('9. anglais au téléphone : réglages traduits, page dans l’écran', /Places of use: offices, cellar, washrooms/.test(await txt(page.locator('main'))) && /Production places/.test(await txt(page.locator('main'))) && await large());
  await page.locator('[data-hyg-lieux-reglages]').scrollIntoViewIfNeeded(); await page.screenshot({ path: SC + '/shots/t242-tel-en.png' });
  await allerHyg(page, /Hygiene products/); ok('9. produits : « Offices and reception », page dans l’écran', /Offices and reception/.test(await txt(page.locator('main'))) && await large());
  ok('aucune erreur dans la page (téléphone)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : '✓ t242 : tout passe'); process.exit(ko ? 1 : 0);
