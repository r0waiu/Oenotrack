// 0.204.0-alpha.1 (lot C) : couleur « rosé » proposée au pressurage direct de raisins noirs, case « vendange en cuve avec ses peaux » du
// Vignoble (vin orange), alertes de la saisie (volume impossible à l'écoulage, vin rouge mis sans fin de FML, vin en fermentation mis en
// flacons, sulfitage en fermentation, vin d'un client mélangé), SO₂ moléculaire expliqué, anglais au téléphone. Données fictives.
import { open, reglerVignoble, vignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' '); const DATE = '2026-12-20T10:00:00';
// base fictive construite par le moteur de la page : Provence et rouges, un vin rouge et un blanc en fermentation, une vendange en cuve, un client
const poser = () => { const B = (() => { const d = normalizeDb(emptyDb()); const m = (r) => { if (!r || !r.ok) throw new Error((r && r.msg) || 'échec'); return r; };
  m(profilEnregistrer(d, { regions: ['provence'], types: ['rose', 'rouge', 'blanc'], typesAuto: false }, '')); syncConfig(d);
  const cuve = (nom) => m(contSave(d, { nom, type: 'cuve', matiere: 'inox', volMax: 6000, statut: 'actif', siteId: d.sites[0].id })).id; const C = ['F1', 'F2', 'F3', 'F4', 'F5', 'F6'].map(cuve);
  m(cruSave(d, { nom: 'Commune fictive', echelle: ((d.lists.echelles || [])[0] || {}).id || 'autre' })); const cru = d.crus.find((x) => x.nom === 'Commune fictive').id;
  const pesee = (date, cep, kg) => m(peseeSave(d, { date, heure: '08:00', cepageId: cep, brutKg: kg + 30, tareKg: 30, caisses: 20, etat: 'sain', qualifId: 'conv', cruId: cru })).op.id;
  const a = pesee('2026-09-10', 'grenache', 4000); pesee('2026-12-20', 'syrah', 3000); pesee('2026-12-20', 'rolle', 2900);
  m(encuvageSave(d, { date: '2026-09-10', charges: [{ apportId: a, kg: 4000 }], contenantId: C[0], code: 'VE1' }));
  const b = pesee('2026-09-11', 'syrah', 3000); m(encuvageSave(d, { date: '2026-09-11', charges: [{ apportId: b, kg: 3000 }], contenantId: C[1], code: 'VE2' })); const por = (cid) => Object.values(replay(d).portions).find((p) => p.contenantId === cid && p.vol > 0.05);
  m(ecoulageSave(d, { date: '2026-09-25', portionId: por(C[1]).id, volL: 2000, destId: C[2], code: 'RG1' })); m(opSave(d, { type: 'etape', date: '2026-10-05', lotId: por(C[2]).lotId, newStade: 'fin_fa' }));
  const w = pesee('2026-09-12', 'rolle', 3000); m(opSave(d, { type: 'pressurage', date: '2026-09-12', charges: [{ apportId: w, kg: 3000 }], couleur: 'blanc', parentSpec: { code: 'BL', designation: 'BL', millesime: '2026', qualifId: 'conv' }, fractions: [{ fractionId: 'cuvee', volL: 1900, contenantId: C[3], code: 'BL-C' }] })); m(opSave(d, { type: 'etape', date: '2026-09-14', lotId: por(C[3]).lotId, newStade: 'fa' }));
  m(analyseSave(d, { date: '2026-10-10', lotId: por(C[2]).lotId, contenantId: C[2], valeurs: { so2l: 30, ph: 3.2 } }));
  m(apporteurSave(d, { nom: 'Client fictif', roles: [], compte: { client: true, relation: 'facon', taux: '', facon: '' } })); m(pcActiver(d, true, '')); m(pcAttribuer(d, replay(d), { partenaireId: d.apporteurs[d.apporteurs.length - 1].id, kind: 'lot', id: por(C[3]).lotId, date: '2026-10-12' }, ''));
  d.lists.equipements = [...(d.lists.equipements || []), { id: 'pr1', label: 'Pressoir fictif', categorie: 'pressoir' }]; return d; })(); localStorage.setItem('oenotrack-db-v2', JSON.stringify(B)); return B.ops.length; };
const init = () => { window.claude = { use: async () => null }; window.print = () => {}; };
{ // ---------- 1. Vignoble : vendange en cuve
  const { browser, page, errors } = await open({ init, reel: true, viewport: { width: 1360, height: 950 }, date: DATE }); page.setDefaultTimeout(12000); const P = (ms) => page.waitForTimeout(ms);
  const encuv = async () => { await page.click('#tab-pressoir'); await P(400); return page.locator('main [role=tab]', { hasText: 'Encuvage' }).count(); };
  await reglerVignoble(page, 'loire', ['blanc']); ok('1. blancs seuls : pas de page « Encuvage & écoulage »', (await encuv()) === 0);
  await vignoble(page, 'Types de vins'); const K = page.locator('[data-vignoble-maceration]');
  ok('1. la case est proposée, décochée, avec son explication', (await K.getAttribute('data-vignoble-maceration')) === 'non' && /vin orange, mutage sur grains/.test(await txt(K)) && /Encuvage & écoulage/.test(await txt(K)));
  await K.locator('input[type=checkbox]').check(); await P(600); const d = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  ok('1. cochée : gardée, écoulage et « vin orange » proposés, page affichée', d.settings.profilViticole.maceration === true && ['ecoulage', 'pressurage_marcs', 'mac_blancs'].every((id) => !d.lists.operations.find((o) => o.id === id).masque) && (await encuv()) === 1);
  await page.screenshot({ path: `${SC}/shots/t306-vignoble.png` }); await vignoble(page, 'Types de vins'); await page.locator('[data-vignoble-maceration] input[type=checkbox]').uncheck(); await P(600); ok('1. décochée : la page disparaît', (await encuv()) === 0);
  await reglerVignoble(page, 'loire', ['rouge']); await vignoble(page, 'Types de vins'); ok('1. avec des rouges, la question n’est pas posée (la page est déjà là)', (await page.locator('[data-vignoble-maceration]').count()) === 0 && (await encuv()) === 1);
  ok('1. aucune erreur', !errors.length, errors); await browser.close(); }
{ // ---------- 2 à 6. couleur proposée et alertes
  const { browser, page, errors } = await open({ init, reel: true, viewport: { width: 1360, height: 950 }, date: DATE }); page.setDefaultTimeout(12000); const P = (ms) => page.waitForTimeout(ms);
  await page.evaluate(poser); await page.reload(); await P(1500); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const ov = () => page.locator('.overlay').last(); const lotDe = (nom) => page.evaluate((n) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c = d.contenants.find((x) => x.nom === n); const p = Object.values(getR(d).portions).find((x) => x.contenantId === c.id && x.vol > 0.05); return p ? { portionId: p.id, lotId: p.lotId, cid: c.id } : { cid: c.id }; }, nom);
  const choisir = async (racine, lab, nom) => { const i = racine.locator(`[aria-label="${lab}"]`).first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') { const v = await i.locator('option').evaluateAll((L, n) => (L.find((o) => o.textContent.includes(n)) || {}).value, nom); await i.selectOption(v); } else { await i.click(); await i.fill(nom); await P(200); await page.locator('[role=option]', { hasText: nom }).first().click(); } await P(250); };
  // 2. pressurage direct
  await page.click('#tab-pressoir'); await P(300); await page.locator('main [role=tab]', { hasText: 'Pressurages' }).click(); await P(300); await page.locator('[data-nouveau-marc]').click(); await P(500); let f = ov(); const coul = f.locator('[data-couleur-marc-proposee]'); const val = async () => { const e = coul.locator('select,input').first(); return (await e.evaluate((x) => (x.tagName === 'SELECT' ? x.selectedOptions[0].textContent : x.value))); };
  await choisir(f, 'Pesée 1', 'Syrah');
  ok('2. raisins noirs pressés directement en Provence : « Rosé » proposé, avec la raison', /Rosé/.test(await val()) && (await coul.getAttribute('data-couleur-marc-proposee')) === 'noirs' && /votre Vignoble produit des rosés/.test(await txt(f)), [await val(), await coul.getAttribute('data-couleur-marc-proposee')]);
  await page.screenshot({ path: `${SC}/shots/t306-marc.png` }); await choisir(f, 'Pesée 1', 'Rolle'); ok('2. raisins blancs : « Blanc »', /Blanc/.test(await val()), await val());
  await choisir(f, 'Pesée 1', 'Syrah'); await choisir(f, 'Couleur des moûts', 'Blanc'); ok('2. blanc de noirs choisi à la main : gardé, plus de raison affichée', /Blanc/.test(await val()) && !/votre Vignoble produit des rosés/.test(await txt(f)));
  await page.keyboard.press('Escape'); await P(400); const jeter = page.locator('[data-cfm-ok]'); if (await jeter.count()) { await jeter.click(); await P(400); }
  // 3. écoulage impossible
  await page.locator('main [role=tab]', { hasText: 'Encuvage' }).click(); await P(400); await page.locator('[data-ecouler]').first().click(); await P(500); f = ov(); await choisir(f, 'Cuve de vendange', 'VE1').catch(() => {}); await f.locator('input[aria-label="Volume mesuré (hL)"]').fill('47'); await P(400);
  ok('3. écoulage de 47 hL pour 4 000 kg : signalé en une phrase', /L pour 100 kg de raisin/.test(await txt(f.locator('[data-rouge-vraisemblance]'))), await txt(f));
  await f.locator('input[aria-label="Volume mesuré (hL)"]').fill('25'); await P(400); ok('3. 25 hL : plus rien', (await f.locator('[data-rouge-vraisemblance]').count()) === 0); await page.keyboard.press('Escape'); await P(400); if (await jeter.count()) { await jeter.click(); await P(400); }
  // 4. mise en flacons
  await page.click('#tab-mise'); await P(500); await page.getByRole('button', { name: /Nouvelle mise/ }).first().click(); await P(600); f = ov(); await choisir(f, 'Cuve prélevée 1', 'RG1');
  ok('4. mise d’un vin rouge sans fin de FML notée : signalé', (await f.locator('[data-op-ordre-alerte="mise"]').count()) === 1 && /malolactique n’est pas enregistrée/.test(await txt(f.locator('[data-op-ordre-alerte]'))), await txt(f));
  await choisir(f, 'Cuve prélevée 1', 'BL-C'); ok('4. mise d’un vin en fermentation : alerte de phase, une seule phrase', (await f.locator('[data-op-phase-alerte]').count()) === 1 && (await f.locator('[data-op-ordre-alerte]').count()) === 0); await page.screenshot({ path: `${SC}/shots/t306-mise.png` });
  await page.keyboard.press('Escape'); await P(400); if (await jeter.count()) { await jeter.click(); await P(400); }
  // 5. sulfitage et mélange avec le vin d'un client, depuis le menu de la cuve
  const menu = async (nom, op) => { await page.click('#tab-cuverie'); await P(500); await page.locator(`[data-plan-menu][aria-label*="${nom}"], [data-carte-menu][aria-label*="${nom}"]`).first().click(); await P(400); await page.locator('.ctxmenu [role=menuitem]', { hasText: op }).first().click(); await P(700); return ov(); };
  f = await menu('F4', 'Sulfitage'); ok('5. sulfitage en pleine fermentation : signalé', (await f.locator('[data-op-ordre-alerte="sulfitage"]').count()) === 1 && /freine les levures/.test(await txt(f)), await txt(f)); await page.keyboard.press('Escape'); await P(400); if (await jeter.count()) { await jeter.click(); await P(400); }
  f = await menu('F4', 'Transfert'); await choisir(f, 'Contenant de destination', 'F3').catch(async () => { await choisir(f, 'Destination', 'F3'); }); ok('5. vin d’un client versé sur un autre vin : dit, sans refus', (await f.locator('[data-pc-melange]').count()) === 1 && /Client fictif/.test(await txt(f.locator('[data-pc-melange]'))), await txt(f)); await page.keyboard.press('Escape'); await P(400); if (await jeter.count()) { await jeter.click(); await P(400); }
  // 6. SO₂ moléculaire
  const L3 = await lotDe('F3'); await page.locator('[data-recherche-globale] input, input[data-recherche-globale]').first().fill('RG1'); await P(600); await page.locator('[role=option]', { hasText: 'RG1' }).first().click(); await P(700); f = ov(); await f.getByRole('button', { name: /Calculs/ }).first().click(); await P(500); f = ov(); const S = await txt(f.locator('[data-calcul="so2"]'));
  ok('6. SO₂ moléculaire : TAV supposé dit, valeur des tables usuelles donnée', !!L3.lotId && /11 % vol pris par défaut/.test(S) && /1,17 mg\/L/.test(await txt(f.locator('[data-so2-sans-alcool]'))), S);
  ok('2–6. aucune erreur', !errors.length, errors); await browser.close(); }
{ // ---------- 7. anglais, téléphone
  const { browser, page, errors } = await open({ init: () => { window.claude = { use: async () => null }; localStorage.setItem('oenotrack-langue', 'en'); }, reel: true, viewport: { width: 390, height: 844 }, mobile: true, date: DATE }); page.setDefaultTimeout(12000); const P = (ms) => page.waitForTimeout(ms); await page.evaluate(poser); await page.reload(); await P(1600);
  await page.click('#tab-pressoir'); await P(500); await page.locator('main [role=tab]').nth(1).click(); await P(400); await page.locator('[data-nouveau-marc]').click(); await P(600); const f = page.locator('.overlay').last(); const i = f.locator('[data-charges] input[role=combobox], [data-charges] select').first(); if ((await i.evaluate((e) => e.tagName)) === 'SELECT') await i.selectOption({ index: 1 }); else { await i.click(); await P(200); await page.locator('[role=option]', { hasText: 'Syrah' }).first().click(); } await P(400);
  const t = await txt(f); ok('7. anglais au téléphone : raison traduite, pas de débordement', /your Vineyard makes rosés/.test(t) && !/votre Vignoble/.test(t) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), t);
  ok('7. aucune erreur', !errors.length, errors); await page.screenshot({ path: `${SC}/shots/t306-tel.png` }); await browser.close(); }
console.log(ko ? `${ko} échec(s)` : 'tout passe'); process.exit(ko ? 1 : 0);
