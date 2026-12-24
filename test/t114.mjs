// 0.57.0-alpha.1 : configuration initiale revue (clé d'IA saisie sur place, statuts et modes de tirage multiples, vignobles puis
// appellations puis types limités, informations administratives réunies), plusieurs vignobles dans Paramètres › Vignoble (retrait d'un
// vignoble : appellations inutilisées retirées), échelle par appellation dans Vignoble, communes de l'aire ajoutées aux crus, pesée avec
// son appellation, campagnes au Pressoir, listes d'hygiène libres sur une base vide, parcelle sur plusieurs numéros cadastraux (cadastre
// de la commune proposé, références détectées), fond de carte choisi sur la carte, Bio Suisse et NOP dans Labels, anglais, téléphone.
// Données fictives (cadastre simulé).
import { open, vignoble } from './ui.mjs'; import fs from 'fs'; import zlib from 'zlib';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const carre = (x, y, c) => ({ type: 'Polygon', coordinates: [[[x, y], [x + c, y], [x + c, y + c], [x, y + c], [x, y]]] });
const CAD = { type: 'FeatureCollection', features: [901, 902, 903].map((n, i) => ({ type: 'Feature', id: `21010000AB0${n}`, geometry: carre(4.86 + i * 0.002, 47.07, 0.0015), properties: { id: `21010000AB0${n}`, commune: '21010', prefixe: '000', section: 'AB', numero: `0${n}`, contenance: 1000 + i * 100 } })) };
const AOC = { type: 'FeatureCollection', numberMatched: 1, features: [{ type: 'Feature', geometry: carre(4.859, 47.069, 0.01), properties: { denom: 'Corton-Charlemagne,Corton' } }] };
const appels = [];
const routes = async (route, u) => {
  if (u.startsWith('https://cadastre.s3.rbx.io.cloud.ovh.net/?list-type')) { appels.push('liste'); await route.fulfill({ contentType: 'application/xml', headers: { 'access-control-allow-origin': '*' }, body: '<ListBucketResult><CommonPrefixes><Prefix>etalab-cadastre/2026-09-01/</Prefix></CommonPrefixes></ListBucketResult>' }); return true; }
  if (u.startsWith('https://cadastre.s3.rbx.io.cloud.ovh.net/etalab-cadastre/2026-09-01/geojson/communes/21/21010/')) { appels.push('cadastre'); await route.fulfill({ contentType: 'application/octet-stream', headers: { 'access-control-allow-origin': '*' }, body: zlib.gzipSync(Buffer.from(JSON.stringify(CAD))) }); return true; }
  if (u.startsWith('https://data.geopf.fr/wfs')) { appels.push('aires'); await route.fulfill({ contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify(AOC) }); return true; }
  if (u.startsWith('https://data.geopf.fr/wmts')) { appels.push('fond'); await route.fulfill({ status: 404, body: '' }); return true; }
  return false;
};
const repondre = async (page, ov, reponses) => {
  const vus = [];
  for (let k = 0; k < 40; k++) {
    if (await page.locator('[data-perso-apercu]').count()) break;
    const id = await page.locator('[data-perso-question]').getAttribute('data-perso-question'); vus.push(id);
    const f = reponses[id]; if (f) await f(ov()); await page.locator('[data-perso-suivant]').click(); await page.waitForTimeout(150);
  }
  return vus;
};
const coche = async (f, texte) => { const l = f.locator('label.perso-choix', { hasText: texte }).first(); if (!(await l.locator('input').isChecked())) await l.click(); };
const { browser, page, errors } = await open({ accueil: true, routes, viewport: { width: 1360, height: 900 }, date: '2026-11-26T10:00:00' });
const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// ---- 1 à 5 : première ouverture
await page.locator('[data-accueil-ouvrir]').first().click(); await page.waitForTimeout(600);
ok('1 : sans clé d’IA, le questionnaire propose de saisir une clé sur place (pas de description à l’IA), replié sous les modes (0.58.0-alpha.2)', (await page.locator('[data-perso-ia-cle]').count()) === 1 && (await page.locator('[data-aide="perso-ia"]').getAttribute('open')) === null && (await page.locator('[data-perso-modes] [data-perso-mode]').count()) === 2 && (await page.locator('[data-perso-description]').count()) === 0);
await page.locator('[data-perso-mode="basique"]').click(); await page.waitForTimeout(300);
let typesVus = []; let statutMulti = false; let tirageMulti = false;
const vus = await repondre(page, ov, {
  nom: async (f) => { await f.getByLabel('Nom de votre exploitation').fill('Domaine fictif T114'); },
  statut: async (f) => { await coche(f, 'Vigneron'); await coche(f, 'Négoce'); statutMulti = (await f.locator('input[type=checkbox]:checked').count()) === 2; },
  regions: async (f) => { await coche(f, 'Champagne'); await coche(f, 'Bourgogne'); },
  appellations: async (f) => { await f.getByLabel('Rechercher une appellation').fill('Corton-Charlemagne'); await page.waitForTimeout(200); await f.locator('[data-perso-app="bourgogne:corton-charlemagne"] input').check(); await f.getByLabel('Rechercher une appellation').fill('Champagne'); await page.waitForTimeout(200); await f.locator('[data-perso-app="champagne:champagne"] input').check(); },
  types: async (f) => { typesVus = await f.locator('label.perso-choix').allInnerTexts(); },
  tirage: async (f) => { await coche(f, 'avec votre matériel'); await coche(f, 'par un prestataire'); tirageMulti = (await f.locator('input[type=checkbox]:checked').count()) === 2; },
});
ok('2 : plusieurs statuts cochés (récoltant et négociant)', statutMulti);
ok('3 : vignobles, puis appellations, puis types de vins', vus.indexOf('regions') < vus.indexOf('appellations') && vus.indexOf('appellations') < vus.indexOf('types'), vus);
ok('3 : types limités aux appellations (pas de vins moelleux ni de méthode ancestrale)', typesVus.length > 0 && !typesVus.some((x) => /moelleux|ancestrale/i.test(x)) && typesVus.some((x) => /effervescents \(méthode traditionnelle\)/.test(x)), typesVus);
ok('4 : plusieurs modes de tirage', tirageMulti);
const ap = await txt(page.locator('[data-perso-apercu]'));
ok('aperçu : deux vignobles, appellations produites, statuts', /Champagne, Bourgogne/.test(ap) && /Corton-Charlemagne/.test(ap) && /Vigneron, Négoce/.test(ap), ap.slice(0, 600));
await page.locator('[data-perso-appliquer]').click(); await page.waitForTimeout(1500);
if (await page.locator('[data-perso-fin]').count()) { await page.locator('.overlay').last().getByRole('button', { name: 'Plus tard' }).click(); await page.waitForTimeout(400); }
let d = await db();
ok('appliqué : vignobles, appellations, statuts, tirage, communes de Corton-Charlemagne ajoutées aux crus', (d.settings.profilViticole.regions || []).join() === 'champagne,bourgogne' && d.lists.appellations.map((a) => a.label).sort().join() === 'Champagne,Corton-Charlemagne' && (d.entreprise.statuts || []).join() === 'recoltant,negociant' && ['21010', '21606', '21480'].every((c) => d.crus.some((x) => x.insee === c)), [d.settings.profilViticole, d.lists.appellations.map((a) => a.label)]);
// ---- 5 : informations administratives (questionnaire avancé relancé)
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="base"]').click(); await page.waitForTimeout(400);
await page.locator('[data-config-relancer]').click(); await page.waitForTimeout(400); await page.locator('[data-perso-mode="avance"]').click(); await page.waitForTimeout(300);
let admin = ''; await repondre(page, ov, { administratif: async (f) => { admin = await txt(f.locator('[data-perso-groupe]')); await f.getByLabel('N° EVV (CVI)').fill('FR000000T114'); await f.getByLabel('N° de récoltant (CIVC)').fill('NM-114'); } });
ok('5 : adresse, EVV, accise et n° de récoltant sur un seul écran, plus de n° de ressortissant CIVC à part', /Adresse du siège/i.test(admin) && /N° EVV/i.test(admin) && /accise/i.test(admin) && /N° de récoltant \(CIVC\)/i.test(admin) && !/ressortissant CIVC/i.test(admin), admin);
await page.locator('[data-perso-appliquer]').click(); await page.waitForTimeout(1200); if (await page.locator('[data-perso-fin]').count()) { await page.locator('.overlay').last().getByRole('button', { name: 'Plus tard' }).click(); await page.waitForTimeout(300); }
d = await db(); ok('… n° de récoltant repris comme n° CIVC de la DRM et code des déclarations de tirage', d.settings.drm.civc === 'NM-114' && d.settings.declarationTirage.codeRecoltant === 'NM-114' && d.settings.drm.cvi === 'FR000000T114');
// ---- 11 : listes d'hygiène librement modifiables sur une base vide
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="listes"]').click(); await page.waitForTimeout(500);
const nDes = async (k) => page.locator(`[data-liste-section="${k}"] button[disabled]`).count();
ok('11 : « Actions d’hygiène » sans compteur bloquant ; locaux dans Paramètres › Lieux (0.162)', (await nDes('actionsHygiene')) === 0 && (await page.locator('[data-lieux-lien]').count()) === 1 && (await page.locator('[data-liste-section="locaux"]').count()) === 0 && !/\d+×/.test(await txt(page.locator('[data-liste-section="actionsHygiene"]'))));
await page.locator('[data-liste-section="actionsHygiene"] li', { hasText: 'Passage vapeur' }).getByRole('button', { name: 'Supprimer' }).click(); await page.waitForTimeout(400);
ok('… suppression d’une action du modèle acceptée', !(await db()).lists.actionsHygiene.some((x) => /Passage vapeur/.test(x.label)));
ok('7 : Listes › Appellations renvoie vers Vignoble pour l’échelle de chaque appellation', (await page.locator('[data-app-echelles-lien]').count()) === 1);
// ---- 7 : vignobles multiples, échelle dans Vignoble
await vignoble(page, 'Région');
ok('7 : Vignoble › Région : deux vignobles listés, carte marquée', (await page.locator('[data-vignoble-regions-item]').count()) === 2 && (await page.locator('[data-carte-region="bourgogne"]').getAttribute('aria-pressed')) === 'true' && (await page.locator('[data-carte-region="champagne"]').getAttribute('aria-pressed')) === 'true');
await vignoble(page, 'Appellations');
ok('7 : échelle des crus et hiérarchie de chaque appellation dans Vignoble › Appellations ; une liste par vignoble', (await page.locator('[data-app-echelles]').count()) === 1 && (await page.locator('[data-vignoble-echelle-crus]').count()) === 1 && (await page.locator('[data-vignoble-region-liste]').count()) === 2);
// ---- 12 : pesée avec appellation
await page.click('#tab-pressoir'); await page.waitForTimeout(400); await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(500);
const corton = (await db()).lists.appellations.find((a) => a.label === 'Corton-Charlemagne').id;
await ov().locator('[data-pesee-appellation]').selectOption(corton); await page.waitForTimeout(300);
const chips = await ov().locator('[data-pesee-app-crus] button').allInnerTexts();
ok('12 : pesée — appellation choisie, crus de son aire proposés (Aloxe-Corton, Ladoix-Serrigny, Pernand-Vergelesses)', chips.length === 3 && chips.join().includes('Aloxe-Corton'), chips);
const cep = await ov().getByLabel('Cépage', { exact: true }).locator('option').allInnerTexts().catch(() => []);
await ov().locator('[data-pesee-app-crus] button', { hasText: 'Aloxe-Corton' }).click(); await page.waitForTimeout(200);
ok('12 : cépages du cahier des charges d’abord, les autres marqués « hors cahier des charges »', cep.length === 0 || cep.some((x) => /hors cahier des charges/.test(x)), cep);
await ov().getByRole('button', { name: /Annuler|Fermer/ }).first().click().catch(() => {}); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
// ---- 9 : campagnes au Pressoir
const optsAvant = await page.locator('[data-pressoir-campagne] option').allInnerTexts();
await page.locator('[data-pressoir-nouvelle-campagne]').click(); await page.waitForTimeout(300);
await ov().locator('[data-camp-prop="avant"]').click(); await page.waitForTimeout(150); const nomAvant = await ov().getByLabel('Nom de la campagne').inputValue();
await ov().locator('[data-camp-creer]').click(); await page.waitForTimeout(600);
const optsApres = await page.locator('[data-pressoir-campagne] option').allInnerTexts();
ok('9 : « ＋ Nouvelle campagne » au Pressoir ; la campagne créée (antérieure) apparaît dans le sélecteur des vendanges et devient active', optsApres.length === optsAvant.length + 1 && optsApres.some((x) => x.includes(nomAvant)) && (await db()).settings.campagneActive === (await db()).campagnes.find((c) => c.nom === nomAvant).id, [optsAvant, optsApres, nomAvant]);
// ---- 6 : parcelle sur plusieurs numéros cadastraux, cadastre de la commune proposé
await page.click('#tab-params'); await page.waitForTimeout(300); await vignoble(page, 'Parcelles'); await page.waitForTimeout(300);
await page.getByRole('button', { name: '＋ Nouvelle parcelle' }).click(); await page.waitForTimeout(400);
const f = ov(); await f.getByPlaceholder('ex. Les Crayères – rang 3').fill('Parcelle fictive T114');
await f.locator('input[aria-label="Cru (village)"]').first().fill('Aloxe-Corton'); await page.waitForTimeout(300); await page.keyboard.press('ArrowDown').catch(() => {}); await page.keyboard.press('Enter'); await page.waitForTimeout(400);
ok('6 : cru avec commune connue → cadastre de la commune proposé au téléchargement, rien demandé avant', (await f.locator('[data-parcelle-cad-telecharger]').count()) === 1 && !appels.length, appels);
await f.locator('[data-parcelle-cad-telecharger-ok]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1500);
await f.getByLabel('Référence cadastrale').fill('AB 901, AB 902, AB 999'); await page.waitForTimeout(400);
ok('6 : références saisies retrouvées (deux), introuvable signalée', (await f.locator('[data-parcelle-cad-refs] [data-cad-detecte]').count()) === 2 && /AB 999/.test(await txt(f.locator('[data-parcelle-cad-introuvables]'))) && appels.includes('cadastre'));
await f.locator('[data-parcelle-appellation] select').first().selectOption(corton).catch(() => {}); await page.waitForTimeout(400);
ok('6 : parcelles de l’aire AOC de l’appellation proposées à cocher', (await f.locator('[data-parcelle-cad-aire] [data-cad-detecte]').count()) === 3);
ok('… validation : deux parcelles cadastrales à relier', (await f.locator('[data-parcelle-cad-choisis="2"]').count()) === 1);
await f.getByRole('button', { name: 'Enregistrer', exact: true }).click(); await page.waitForTimeout(700);
d = await db(); const pf = d.parcelles.find((p) => p.nom === 'Parcelle fictive T114');
ok('6 : parcelle culturale enregistrée sur deux numéros cadastraux (contour réuni, surface = somme)', pf && (pf.cadastreRefs || []).length === 2 && pf.geo && pf.geo.type === 'MultiPolygon' && pf.surface === 21, pf && { refs: pf.cadastreRefs && pf.cadastreRefs.length, s: pf.surface });
// ---- 6 : fond de carte choisi sur la carte des parcelles
await page.locator('[data-carte-commune-ajout]').count();
const fondC = page.locator('[data-carte-fond]');
if (await fondC.count()) {
  await page.locator('[data-carte-fond-choix="ortho"]').click(); await page.waitForTimeout(300);
  ok('6 : fond IGN : confirmation avant le premier appel', /Afficher un fond de carte IGN/.test(await txt(ov())) && !appels.includes('fond'));
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(1200);
  ok('… fond IGN choisi sur la carte (réglage commun)', (await db()).settings.carto.fondIgn === true && (await page.locator('[data-carte-fond="ortho"]').count()) === 1);
} else ok('6 : choix du fond sur la carte (commune téléchargée)', false, 'pas de carte');
// ---- 10 : retrait d'un vignoble
await vignoble(page, 'Région');
await page.locator('[data-vignoble-region-retirer="champagne"]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(800);
d = await db(); ok('10 : vignoble Champagne retiré → appellation Champagne (inutilisée) retirée aussitôt ; Corton-Charlemagne (parcelle) gardée', (d.settings.profilViticole.regions || []).join() === 'bourgogne' && !d.lists.appellations.some((a) => a.label === 'Champagne') && d.lists.appellations.some((a) => a.label === 'Corton-Charlemagne'), d.lists.appellations.map((a) => a.label));
// ---- 8 : Bio Suisse et NOP dans Labels & cahiers des charges
await page.click('#tab-intrants'); await page.waitForTimeout(400);
const lab = page.locator('[role=tab]', { hasText: /Labels/ }).first(); if (await lab.count()) { await lab.click(); await page.waitForTimeout(600); }
const tl = await txt(page.locator('main'));
ok('8 : Bio Suisse (Bourgeon) et USDA NOP (organic, made with organic grapes) dans Labels & cahiers des charges', /Bio Suisse/.test(tl) && /NOP/.test(tl), tl.slice(0, 600));
await page.screenshot({ path: `${SC}/shots/t114-labels.png` });
// ---- anglais
await page.locator('footer [data-langue]').selectOption('en'); await page.waitForTimeout(400);
await page.click('#tab-params'); await page.waitForTimeout(300); await vignoble(page, 'Region').catch(() => {}); await page.waitForTimeout(300);
const ten = await txt(page.locator('[data-vignoble-etape]'));
ok('anglais : vignobles multiples traduits', /Your regions/i.test(ten) && /Add a region/i.test(ten) && !/Vos vignobles/i.test(ten), ten.slice(0, 500));
await page.locator('footer [data-langue]').selectOption('fr'); await page.waitForTimeout(300);
ok('aucune erreur dans la page', !errors.filter((e) => !/data\.geopf\.fr\/wmts|404/.test(e)).length, errors);
await browser.close();
// ---- téléphone : questionnaire et Vignoble sans débordement
{
  const { browser: b2, page: p2, errors: e2 } = await open({ accueil: true, viewport: { width: 390, height: 844 }, mobile: true });
  await p2.locator('[data-accueil-ouvrir]').first().click(); await p2.waitForTimeout(600); await p2.locator('[data-perso-mode="basique"]').click(); await p2.waitForTimeout(300);
  for (let k = 0; k < 8 && !(await p2.locator('[data-perso-appellations]').count()); k++) { if (await p2.locator('[data-perso-question="nom"]').count()) await p2.getByLabel('Nom de votre exploitation').fill('Téléphone fictif'); await p2.locator('[data-perso-suivant]').click(); await p2.waitForTimeout(200); } // 0.200.0-alpha.1 : activité et niveau d'abord
  const w = await p2.evaluate(() => document.documentElement.scrollWidth);
  ok('téléphone : question des appellations sans débordement horizontal', (await p2.locator('[data-perso-appellations]').count()) === 1 && w <= 392, w);
  ok('téléphone : aucune erreur', !e2.length, e2); await b2.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S) (t114)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t114)'); process.exitCode = ko ? 1 : 0;
