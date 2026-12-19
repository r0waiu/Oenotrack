// 0.146.0-alpha.1 : caisses et pupitres en cave — page Cave › Caisses & pupitres (flacons rangés, pupitres et gyropalette, stock des caisses),
// mise en caisse (caisses × flacons, dernière caisse incomplète, contenance de la référence, refus sous le champ, caisses libres insuffisantes),
// rangement proposé au remuage, référence de caisse, inventaire des caisses, suivi désactivé, pastilles des flacons, anglais au téléphone.
// Données fictives (base de test 0.146.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.146.0-alpha.1-caisses.json', import.meta.url), 'utf8');
const init = `if (!localStorage.getItem('t223')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t223', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const etat = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); return caissesEtat(d, R, '2026-12-31').map((x) => [x.ref.type, x.possedees, x.occupees, x.libres]); });
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const page2 = async (page, nom) => { await page.locator('[data-cave] [role=tab]', { hasText: nom }).first().click(); await page.waitForTimeout(500); };
const choisir = async (page, loc, texte) => { const tag = await loc.evaluate((e) => e.tagName);
  if (tag === 'SELECT') { const v = await loc.evaluate((e, t) => ([...e.options].find((o) => o.textContent.includes(t)) || {}).value, texte); await loc.selectOption(v); }
  else { await loc.click(); await loc.fill(texte); await page.waitForTimeout(200); await loc.locator('xpath=..').locator('[role=option]').first().click(); } await page.waitForTimeout(300); };
const champ = (f, k) => f.locator(`[data-champ="${k}"] select, [data-champ="${k}"] input`).first();
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1400 }, init });
  const ov = () => page.locator('.overlay').last();
  // 1. page Caisses & pupitres
  await page.click('#tab-cave'); await page.waitForTimeout(600); await page2(page, 'Caisses & pupitres');
  const v = page.locator('[data-caisses-vue]'); const vt = await txt(v);
  ok('1. Cave en quatre pages ; « Caisses & pupitres » : flacons sur pupitre (100), en caisses (1 650 · 5 caisses), types de caisses', (await page.locator('[data-cave] [role=tab]').count()) === 4 && (await page.locator('[data-cave]').getAttribute('data-cave')) === 'caisses'
    && /Sur pupitre\s*100/i.test(vt) && /En caisses\s*1[\s  ]?650/i.test(vt) && /5 caisse\(s\)/.test(vt) && (await page.locator('[data-caisses-type]').count()) === 2, vt.slice(0, 400));
  ok('1. pupitres et gyropalette : places, flacons, places libres', (await page.locator('[data-pupitres]').getAttribute('data-pupitres')) === '3' && (await page.locator('[data-pupitre-libres="8"]').count()) === 1 && (await page.locator('[data-pupitre-libres="20"]').count()) === 1);
  ok('1. suivi des caisses actif : possédées, occupées, libres par référence', (await page.locator('[data-caisses-suivi]').getAttribute('data-caisses-suivi')) === 'actif' && (await page.locator('[data-caisse-libres]').count()) === 2 && !(await page.locator('[data-caisses-manque]').count()));
  await page.screenshot({ path: SC + '/shots/t223-1-caisses.png' });
  // 2. mise en caisse : refus sous le champ, contenance de la référence, dernière caisse incomplète
  await page.locator('[data-caisses-op="mise_caisse"]').click(); await page.waitForTimeout(600); let f = ov();
  await choisir(page, champ(f, 'lotId'), 'T26-01');
  ok('2. mise en caisse : rangement imposé « En caisses », nombre de flacons remplacé par les caisses', (await f.locator('[data-bt-rang-mode]').inputValue()) === 'caisse' && (await f.locator('[data-bt-rang-mode]').isDisabled()) && (await f.locator('[data-bt-nb]').count()) === 0 && (await f.locator('[data-bt-caisses]').count()) === 1);
  await valider(f); await page.waitForTimeout(500);
  ok('2. … sans nombre de caisses : refus sous le champ, formulaire gardé', (await page.locator('.overlay').count()) === 1 && /nombre de caisses/i.test(await txt(f.locator('[data-champ="rangement.nbCaisses"]'))), await txt(f.locator('[data-champ="rangement.nbCaisses"]')));
  await choisir(page, f.locator('[data-bt-caisse-ref]'), 'remuage');
  ok('2. … référence choisie : flacons par caisse proposés d’après sa contenance (500)', (await f.locator('[data-bt-caisses-par]').getAttribute('placeholder')) === '500' && /Contenance de la référence : 500/.test(await txt(f.locator('[data-champ="rangement.par"]'))));
  await f.locator('[data-bt-caisses-nb]').fill('5'); await page.waitForTimeout(300);
  ok('2. … 5 caisses pour 4 libres : avertissement (jamais un refus)', (await f.locator('[data-bt-caisses-libres="4"]').count()) === 1, await txt(f));
  await f.locator('[data-bt-caisses-nb]').fill('2'); await f.locator('[data-bt-caisses-derniere]').fill('300'); await page.waitForTimeout(300);
  ok('2. … 2 caisses, dernière à 300 : 800 flacons concernés', (await f.locator('[data-bt-caisses-total]').getAttribute('data-bt-caisses-total')) === '800' && !(await f.locator('[data-bt-caisses-libres]').count()));
  await page.screenshot({ path: SC + '/shots/t223-2-mise-caisse.png' });
  await valider(f); await page.waitForTimeout(800);
  let d = await db(page); const op = d.ops.filter((o) => o.sousType === 'mise_caisse').pop();
  ok('2. … enregistrée : 800 flacons, rangement gardé (2 × 500, dernière 300), caisses de remuage occupées 2 → 4', (await page.locator('.overlay').count()) === 0 && op.nb === 800 && op.rangement.nbCaisses === 2 && op.rangement.par === 500 && op.rangement.derniere === 300 && JSON.stringify((await etat(page)).find((x) => x[0] === 'remuage')) === JSON.stringify(['remuage', 6, 4, 2]), [op, await etat(page)]);
  // 3. remuage : le rangement est proposé (inchangé par défaut)
  await page2(page, 'Flacons');
  await page.locator('main button', { hasText: 'Remuage / mise sur pointes' }).first().click(); await page.waitForTimeout(600); f = ov();
  await choisir(page, champ(f, 'lotId'), 'T26-01');
  ok('3. remuage : « Rangement des flacons » proposé, « Inchangé » par défaut, pastilles des flacons rangés', (await f.locator('[data-bt-rangement="inchange"]').count()) === 1 && (await f.locator('[data-bt-rangement-chip]').count()) >= 3, await txt(f));
  await choisir(page, f.locator('[data-bt-rang-mode]'), 'Sur pupitre'); await page.waitForTimeout(200);
  ok('3. … « Sur pupitre » choisi : pas de champs de caisses', (await f.locator('[data-bt-rangement="pupitre"]').count()) === 1 && !(await f.locator('[data-bt-caisses]').count()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').first().click(); await page.waitForTimeout(300); }
  ok('3. Cave › Flacons : pastilles du rangement dans la colonne du lot', (await page.locator('[data-cave-places], [data-bt-rangements]').count()) >= 1 && /Sur pupitre/.test(await txt(page.locator('[data-bt-rangements]'))), await txt(page.locator('[data-bt-rangements]')));
  // 4. référence de caisse : refus du nom vide, création
  await page2(page, 'Caisses & pupitres');
  await page.locator('[data-caisse-ref-nouvelle]').click(); await page.waitForTimeout(400); f = ov();
  await valider(f); await page.waitForTimeout(400);
  ok('4. nouvelle référence sans nom : refus sous le champ', /nom de la référence/i.test(await txt(f.locator('[data-champ="nom"]'))));
  await f.locator('input[aria-label="Nom de la référence"]').fill('Caisse fil 600 (fictive)'); await choisir(page, f.locator('select[aria-label="Type de caisse"]'), 'Caisse fil');
  await f.locator('[data-caisse-contenance="bouteille"]').fill('600'); await valider(f); await page.waitForTimeout(600);
  d = await db(page); const nr = d.caissesRefs.find((r) => /fil 600/.test(r.nom));
  ok('4. … créée : type fil, 600 flacons par bouteille', !!nr && nr.type === 'fil' && nr.contenances.bouteille === 600 && (await page.locator('[data-caisse-libres]').count()) === 3, nr);
  // 5. inventaire des caisses : seuls les écarts
  await page.locator('[data-caisses-inventaire-ouvrir]').click(); await page.waitForTimeout(500); f = ov();
  const bois = d.caissesRefs.find((r) => r.type === 'bois').id;
  await f.locator(`[data-caisse-inv="${bois}"]`).fill('3'); await page.waitForTimeout(300);
  ok('5. inventaire : 3 caisses bois vides comptées pour 1 attendue → écart +2 affiché', /\+2/.test(await txt(f.locator(`[data-caisse-inv-ecart="${bois}"]`))), await txt(f));
  await valider(f); await page.waitForTimeout(700);
  d = await db(page); const inv = d.caissesMouvements.filter((m) => m.type === 'inventaire');
  ok('5. … enregistré : un seul mouvement (l’écart), possédées 4 → 6', inv.length === 1 && inv[0].ecart === 2 && JSON.stringify((await etat(page)).find((x) => x[0] === 'bois')) === JSON.stringify(['bois', 6, 3, 3]), [inv, await etat(page)]);
  // 6. suivi désactivé puis réactivé
  await page.locator('[data-caisses-actif] input, [data-caisses-actif] button, [data-caisses-actif] [role=checkbox]').first().click(); await page.waitForTimeout(500);
  ok('6. suivi désactivé : références masquées (gardées dans la base)', (await page.locator('[data-caisses-suivi]').getAttribute('data-caisses-suivi')) === 'inactif' && !(await page.locator('[data-caisse-libres]').count()) && (await db(page)).caissesRefs.length === 3);
  await page.locator('[data-caisses-actif] input, [data-caisses-actif] button, [data-caisses-actif] [role=checkbox]').first().click(); await page.waitForTimeout(500);
  ok('6. … réactivé : références de retour', (await page.locator('[data-caisse-libres]').count()) === 3);
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
{
  // 7. anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, init: init + "localStorage.setItem('oenotrack-langue','en');" });
  await page.click('#tab-cave'); await page.waitForTimeout(700); await page2(page, 'Crates & riddling racks');
  const t = await txt(page.locator('[data-caisses-vue]'));
  ok('7. anglais au téléphone : page traduite, aucune page plus large que l’écran', /On a riddling rack/i.test(t) && /Riddling racks and gyropalettes/i.test(t) && /Crate tracking/i.test(t) && !/Caisse de remuage|Suivi des caisses/.test(t.replace(/Caisse de remuage 500 \(fictive\)|Caisse bois 300 \(fictive\)/g, '')) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), t.slice(0, 500));
  await page.screenshot({ path: SC + '/shots/t223-7-anglais.png' });
  ok('aucune erreur dans la page (anglais)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'TOUT VA BIEN'); process.exit(ko ? 1 : 0);
