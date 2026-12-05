// 0.77.0-alpha.1 : Hygiène › Plan de nettoyage — fréquences structurées (cinq typologies, paramètres, précision, « à vérifier » d'un
// texte converti, consigne sans alerte) ; encadrés imprimés ; impression « Fiches de nettoyage (PND) » (bandeaux, fiches, encadrés,
// couleur de la charte), introduction et titres des sections réglés dans le modèle ; déclencheurs rangés par typologie ; anglais ;
// téléphone. Données fictives (jeu d'exemple).
import { open, freqChoisir, freqOptions, regleAjouter } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const ov = () => page.locator('.overlay').last();
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const allerPlan = async () => { await page.click('#tab-hygiene'); await page.waitForTimeout(300); await page.locator('main [role=tab]', { hasText: /Plan de nettoyage|Cleaning plan/ }).first().click(); await page.waitForTimeout(400); };

// 0. une ligne d'avant 0.77 (fréquence en texte libre) : convertie une fois à l'ouverture
const prep = await page.evaluate(() => {
  const b = JSON.parse(localStorage.getItem('oenotrack-db-v2')); if (!Array.isArray(b.planNettoyage)) b.planNettoyage = PLAN_NETTOYAGE_MODELE();
  b.planNettoyage.push({ id: 'pn-t143', zone: 'cuverie', libelle: 'Sols de la cuverie (t143)', cible: { type: 'locaux' }, actionId: (b.lists.actionsHygiene || [])[0].id, quand: [{ type: 'texte', texte: '1 vendredi sur 2 de 13h30 à 16h00 ; selon le temps qu’il fait' }], produits: [], mode: 'Raclette puis rinçage', controle: 'visuel', enregistrer: true, actif: true });
  if (b.settings) delete b.settings.frequences077;
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return b.planNettoyage.length;
});
await page.reload(); await page.waitForTimeout(1500);
let d = await db(); let e = d.planNettoyage.find((x) => x.id === 'pn-t143');
ok('conversion une fois : quinzaine (vendredi 13h30–16h00) + « Autre condition » à vérifier, trace gardée', e && e.frequences && e.frequences[0].type === 'quinzaine' && e.frequences[0].jour === 5 && e.frequences[0].debut === '13:30' && e.frequences[1].type === 'autre' && e.frequences[1].aVerifier && d.settings.frequences077 && d.settings.frequences077.changements.some((c) => c.id === 'pn-t143'), e && e.frequences);
await allerPlan();
const carte = page.locator('[data-plan-ligne="pn-t143"]');
ok('plan : fréquences affichées en clair, « à vérifier »', /Tous les 15 jours — créneau collectif : 1 vendredi sur 2, 13h30–16h00/.test(await txt(carte)) && (await carte.locator('[data-freq-a-verifier]').count()) === 1, await txt(carte));

// 1. éditeur des fréquences
await carte.locator('button', { hasText: /^Modifier$/ }).click(); await page.waitForTimeout(400); let f = ov();
ok('formulaire : une ligne par fréquence, typologies en groupes, plus de texte libre', (await f.locator('[data-frequence]').count()) === 2 && (await freqOptions(f, 0)).onglets.length === 7 && (await f.locator('[aria-label="Moment (texte)"]').count()) === 0);
ok('… fréquence convertie « à vérifier » ; « Autre condition » = consigne sans alerte', (await f.locator('[data-frequence-a-verifier="1"]').count()) === 1 && (await f.locator('[data-frequence="1"] [data-frequence-alerte="non"]').count()) === 1);
await f.locator('[data-frequence-verifiee="1"]').click(); await page.waitForTimeout(100);
ok('… « ✓ Vérifiée » retire la marque', (await f.locator('[data-frequence-a-verifier]').count()) === 0);
// précision vidée sur « Autre condition » → refus sous le champ
await f.locator('[data-frequence-precision="1"]').fill(''); await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(400);
ok('… « Autre condition » sans précision refusée, message sous le champ', /Précisez la condition/.test(await txt(f.locator('[data-sheet-erreur], .champ-erreur'))));
await freqChoisir(f, 1, 'salissures'); await page.waitForTimeout(100);
if (await f.locator('[data-frequence-precision-ouvrir="1"]').count()) await f.locator('[data-frequence-precision-ouvrir="1"]').click(); // 0.79.0-alpha.1 : précision repliée
await f.locator('[data-frequence-precision="1"]').fill('sols'); await page.waitForTimeout(100);
ok('… libellé imprimé avec la précision entre parenthèses', /En cas de salissures \(sols\)/.test(await txt(f.locator('[data-frequence-libelle="1"]'))));
await f.locator('[data-frequence-ajouter]').click(); await page.waitForTimeout(100);
await freqChoisir(f, 2, 'rotation'); await page.waitForTimeout(100);
ok('… rotation : 8 semaines, au plus 13 en mode dégradé', /Toutes les 8 semaines par zone \(rotation\) — au moins 1 fois par trimestre en mode dégradé/.test(await txt(f.locator('[data-frequence-libelle="2"]'))));
await f.locator('[data-frequence-ajouter]').click(); await page.waitForTimeout(100);
await freqChoisir(f, 3, 'changementQualite'); await page.waitForTimeout(100);
ok('… changement de qualité : fréquence critique avec alerte', (await f.locator('[data-frequence="3"] [data-frequence-alerte="oui"]').count()) === 1);
// encadré
await f.locator('[data-encadre-ajouter]').click(); await page.waitForTimeout(100);
await f.locator('[aria-label="Texte de l’encadré 1"]').fill('Produit homologué pour la revendication Bio uniquement.');
await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
d = await db(); e = d.planNettoyage.find((x) => x.id === 'pn-t143');
ok('enregistré : fréquences structurées, empreinte, équivalent pour les versions antérieures, encadré', e.frequences.map((x) => x.type).join() === 'quinzaine,salissures,rotation,changementQualite' && e.quandSig && e.quand.length === 4 && e.quand[0].type === 'periodique' && e.quand[0].jours === 14 && e.quand[3].momentId === 'freq:changementQualite' && e.encadres.length === 1 && e.encadres[0].type === 'bio' && !e.frequences.some((x) => x.aVerifier), e);

// 2. impression « Fiches de nettoyage (PND) »
await page.locator('button', { hasText: /Imprimer le plan/ }).first().click(); await page.waitForTimeout(500); f = ov();
ok('impression : forme « Fiches de nettoyage (PND) » proposée', (await f.locator('[data-forme="pnd"]').count()) === 1);
await f.locator('[data-forme="pnd"]').click(); await page.waitForTimeout(400);
const pnd = f.locator('[data-plan-imp-pnd]');
ok('… sections numérotées en bandeaux et une fiche par équipement ou local', (await pnd.locator('.pnd-bandeau').count()) >= 2 && (await pnd.locator('[data-pnd-fiche]').count()) >= 3);
const fiche = pnd.locator('[data-pnd-fiche]', { hasText: 'Sols de la cuverie (t143)' });
ok('… fiche : fréquence, produits, mode opératoire, encadré Bio, contrôle', (await fiche.count()) === 1 && /Tous les 15 jours/.test(await txt(fiche.locator('[data-pnd-frequence]'))) && (await fiche.locator('[data-pnd-encadre="bio"]').count()) === 1 && /Raclette/.test(await txt(fiche.locator('[data-pnd-mode]'))) && (await fiche.locator('[data-pnd-controle]').count()) === 1, await txt(fiche));
const couleurs = await pnd.evaluate((x) => { const b = x.querySelector('.pnd-bandeau'); const cs = getComputedStyle(b); return { fond: cs.backgroundColor, texte: cs.color, accent: getComputedStyle(x).getPropertyValue('--pnd').trim() }; });
ok('… bandeau à la couleur d’accent de la charte, texte blanc', couleurs.texte === 'rgb(255, 255, 255)' && couleurs.fond !== 'rgba(0, 0, 0, 0)' && /^#/.test(couleurs.accent), couleurs);
await page.screenshot({ path: SC + '/shots/t143-pnd.png' });
// déclencheurs rangés par typologie
await f.locator('[data-forme="declencheurs"]').click(); await page.waitForTimeout(300);
ok('… déclencheurs rangés sous leur typologie', /Fréquences calendaires fixes/.test(await txt(f)) && /Fréquences critiques/.test(await txt(f)));
// modèle : introduction et titre de section
await f.locator('[data-plan-imp-modele]').click(); await page.waitForTimeout(400); let m = ov();
await m.locator('[data-plan-imp-intro-ajouter]').click(); await page.waitForTimeout(100);
await m.locator('[aria-label="Intitulé 1"]').fill('Objet'); await m.locator('[aria-label="Texte 1"]').fill('Garantir la propreté des locaux et du matériel (fictif).');
const sec0 = m.locator('[data-plan-imp-section]').first(); const cle0 = await sec0.getAttribute('data-plan-imp-section');
await sec0.fill('Cuverie et chai (t143)');
await m.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(500);
d = await db();
ok('modèle : introduction et titre de section enregistrés', d.planNettoyageImpression && d.planNettoyageImpression.introduction.lignes[0].intitule === 'Objet' && d.planNettoyageImpression.sections[cle0] === 'Cuverie et chai (t143)', d.planNettoyageImpression);
f = ov(); await f.locator('[data-forme="pnd"]').click(); await page.waitForTimeout(400);
ok('… introduction imprimée en tête (1.), section renommée', (await f.locator('[data-pnd-intro]').count()) === 1 && /1\. Objet, organisation des nettoyages/.test(await txt(f.locator('[data-pnd-intro] .pnd-bandeau'))) && /Cuverie et chai \(t143\)/.test(await txt(f.locator(`[data-pnd-section="${cle0}"] .pnd-bandeau`))));
for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }

// 3. anglais
await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
await allerPlan();
await page.locator('[data-plan-ligne="pn-t143"] button', { hasText: /^Edit$/ }).click(); await page.waitForTimeout(400); f = ov();
const fr = await txt(f.locator('[data-frequences]'));
ok('anglais : éditeur des fréquences traduit (typologies, libellés)', /Every 15 days/i.test(fr) && /Add a frequency/i.test(fr) && !/Tous les 15 jours|Ajouter une fréquence|précision facultative/.test(fr), fr);
const grp = (await freqOptions(f, 0)).onglets;
ok('… onglets des typologies (et des règles de l’exploitation) traduits', grp.length === 7 && !grp.some((x) => /Fréquences|Calendaires|Règles de l’exploitation/.test(x)), grp);
for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
await page.locator('button', { hasText: /Print the plan/i }).first().click(); await page.waitForTimeout(500); f = ov();
await f.locator('[data-forme="pnd"]').click(); await page.waitForTimeout(400);
const pt = await txt(f.locator('[data-plan-imp-pnd]'));
ok('… fiches de nettoyage traduites', /Frequency/i.test(pt) && /Operating procedure/i.test(pt) && !/Fréquence :|Mode opératoire|Contrôle & Enregistrement/.test(pt), pt.slice(0, 400));
await browser.close();

// 4. téléphone : formulaire sans débordement
{
  const t = await open({ init, viewport: { width: 390, height: 844 }, mobile: true, date: '2026-10-05T10:00:00' });
  await t.page.click('#tab-hygiene'); await t.page.waitForTimeout(400); await t.page.locator('main [role=tab]', { hasText: /Plan de nettoyage/ }).first().click(); await t.page.waitForTimeout(400);
  await t.page.locator('[data-plan-ligne]').first().locator('button', { hasText: /^Modifier$/ }).click(); await t.page.waitForTimeout(500);
  const larg = await t.page.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : éditeur des fréquences sans dépasser l’écran', (await t.page.locator('.overlay [data-frequences]').count()) === 1 && larg <= 392, larg);
  ok('téléphone : aucune erreur', !t.errors.length, t.errors);
  await t.browser.close();
}
ok('aucune erreur JS', !errors.length, errors);
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUS LES TESTS PASSENT'); process.exit(ko ? 1 : 0);
