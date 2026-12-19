// 0.148.0-alpha.1 : restes de la cave — fiche du lot (flacons par emplacement, état et rangement), rangement d'origine au remuage
// (flacons pris dans une référence de caisse, refus au-delà sous le nombre), caisses vidées au dégorgement, réception de flacons
// (emplacement et rangement par ligne, refus sous la ligne), inventaire (une ligne par rangement, caisses vides comptées), certificat
// bio du fournisseur dans la conformité réglementaire (écartable), anglais. Données fictives (base de test 0.147.0-alpha.1).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const fx = fs.readFileSync(new URL('./fixtures/base-0.147.0-alpha.1-fournisseurs.json', import.meta.url), 'utf8');
const init = `if (!localStorage.getItem('t225')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(fx)}); localStorage.setItem('t225', '1'); }`;
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const page2 = async (page, nom) => { await page.locator('[data-cave] [role=tab]', { hasText: nom }).first().click(); await page.waitForTimeout(500); };
const choisir = async (page, loc, texte) => { const tag = await loc.evaluate((e) => e.tagName);
  if (tag === 'SELECT') { const v = await loc.evaluate((e, t) => ([...e.options].find((o) => o.textContent.includes(t)) || {}).value, texte); await loc.selectOption(v); }
  else { await loc.click(); await loc.fill(texte); await page.waitForTimeout(200); await loc.locator('xpath=..').locator('[role=option]').first().click(); } await page.waitForTimeout(300); };
const champ = (f, k) => f.locator(`[data-champ="${k}"] select, [data-champ="${k}"] input`).first();
const fermer = async (page) => { await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').first().click(); await page.waitForTimeout(300); } };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 }, init });
  const ov = () => page.locator('.overlay').last();
  // 1. fiche du lot T26-01 : tableau des flacons
  await page.click('#tab-cave'); await page.waitForTimeout(600); await page2(page, 'Flacons');
  await page.locator('main button, main a', { hasText: 'T26-01' }).first().click(); await page.waitForTimeout(700);
  let f = ov(); const tb = f.locator('[data-lot-flacons]');
  ok('1. fiche du lot : « Flacons du lot » — 6 900 flacons, trois emplacements, sous-total sans emplacement, caisses en clair', (await tb.getAttribute('data-lot-flacons')) === '6900' && (await f.locator('[data-lot-flacons-ligne]').count()) === 4
    && (await f.locator('[data-lot-flacons-sous-total="-"]').count()) === 1 && /2\s*×\s*Caisse de remuage 500/.test(await txt(tb)) && /Sur pupitre/i.test(await txt(tb)) && /sur lattes ou en tas/i.test(await txt(tb)), await txt(tb));
  await page.screenshot({ path: SC + '/shots/t225-1-fiche-lot.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // 2. remuage : rangement d'origine
  await page.locator('main button', { hasText: 'Remuage / mise sur pointes' }).first().click(); await page.waitForTimeout(600); f = ov();
  await choisir(page, champ(f, 'lotId'), 'T26-01');
  const opts = await f.locator('[data-bt-de-rang] option').allInnerTexts();
  ok('2. remuage : « Rangement d’origine » propose vrac, pupitre, chaque référence de caisse et toutes les caisses, avec leur nombre de flacons', opts.length === 6 && opts.some((o) => /Caisse de remuage 500.*1[\s  ]?000/.test(o)) && opts.some((o) => /Sur pupitre.*100/.test(o)), opts);
  await choisir(page, f.locator('[data-bt-de-rang]'), 'Caisse de remuage 500');
  ok('2. … aide du nombre : flacons concernés de ce rangement (1 000)', /1[\s  ]?000/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f.locator('[data-champ="nb"]')));
  await f.locator('[data-bt-nb]').fill('1200'); await valider(f); await page.waitForTimeout(600);
  ok('2. … 1 200 flacons demandés : refus sous le nombre, rien d’enregistré', (await page.locator('.overlay').count()) >= 1 && /1[\s  ]?000/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f.locator('[data-champ="nb"]')));
  await f.locator('[data-bt-nb]').fill('300'); await valider(f); await page.waitForTimeout(900);
  let d = await db(page); const rem = d.ops.filter((o) => o.type === 'etape' && o.lotId === 'lot183').pop();
  ok('2. … 300 flacons remués pris dans les caisses de remuage : rangement d’origine gardé avec l’opération', (await page.locator('.overlay').count()) === 0 && rem.nb === 300 && rem.deRang === 'caisse' && rem.deRef === 'cai343', rem);
  // 3. dégorgement : caisses vidées
  await page.click('#tab-degorgement'); await page.waitForTimeout(600);
  await page.getByRole('button', { name: '＋ Nouveau dégorgement' }).click(); await page.waitForTimeout(500); f = ov();
  await choisir(page, champ(f, 'sourceLotId'), 'T26-01'); await page.waitForTimeout(300);
  await choisir(page, f.locator('[data-bt-de-rang]'), 'Caisse de remuage 500');
  await f.locator('[data-champ="nb"] input').first().fill('300'); await page.waitForTimeout(500);
  ok('3. dégorgement de 300 flacons pris dans les caisses de remuage : « Caisses vidées : 1 », elles redeviennent libres', (await f.locator('[data-bt-caisses-liberees="1"]').count()) === 1 && /Caisse de remuage 500/.test(await txt(f.locator('[data-bt-caisses-liberees]'))), await txt(f.locator('[data-bt-caisses-liberees]')));
  await page.screenshot({ path: SC + '/shots/t225-3-degorgement.png' });
  await fermer(page);
  // 4. réception de flacons : emplacement et rangement par ligne
  await page.click('#tab-cave'); await page.waitForTimeout(500); await page2(page, 'Flacons');
  await page.locator('main [data-cave-reception]').click(); await page.waitForTimeout(600); f = ov();
  await f.locator('[data-flacon-nb="0"]').fill('1000'); await f.locator('[data-flacon-rang-ouvrir="0"]').click(); await page.waitForTimeout(300);
  await choisir(page, f.locator('[data-champ="flacons.0.place"] select, [data-champ="flacons.0.place"] input').first(), 'Gyropalette A');
  await choisir(page, f.locator('[data-flacon-rang="0"] [data-bt-rang-mode]'), 'En caisses');
  await choisir(page, f.locator('[data-flacon-rang="0"] [data-bt-caisse-ref]'), 'remuage');
  await f.locator('[data-flacon-rang="0"] [data-bt-caisses-nb]').fill('3'); await champ(f, 'code').fill('RC-148'); await page.waitForTimeout(300);
  await valider(f); await page.waitForTimeout(600);
  ok('4. réception : 3 caisses de 500 pour 1 000 flacons → refus sous la ligne', (await page.locator('.overlay').count()) >= 1 && /1[\s  ]?500 flacons pour 1[\s  ]?000/.test(await txt(f)), (await txt(f)).slice(0, 500));
  await f.locator('[data-flacon-rang="0"] [data-bt-caisses-nb]').fill('2'); await valider(f); await page.waitForTimeout(900);
  d = await db(page); const rc = d.ops.find((o) => o.lotSpec && o.lotSpec.code === 'RC-148');
  const tas = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const l = Object.values(R.lots).find((x) => x.code === 'RC-148'); return btTas(R.tir[l.id]).map((c) => [c.place, c.cond || '', c.ref || '', c.nb]); });
  ok('4. … 2 caisses : enregistrée, 1 000 flacons en caisses de remuage sur la gyropalette', !!rc && rc.flacons[0].place === 'emp347' && rc.flacons[0].rangement.nbCaisses === 2 && JSON.stringify(tas) === JSON.stringify([['emp347', 'caisse', 'cai343', 1000]]), { rc: rc && rc.flacons, tas });
  // 5. inventaire : une ligne par rangement, caisses vides
  await page.locator('[data-bt-inventaire-ouvrir]').click(); await page.waitForTimeout(700); f = ov();
  const lT = f.locator('[data-bt-inventaire-ligne^="lot183|"]');
  ok('5. inventaire : T26-01 en quatre lignes (vrac, pupitre, caisses bois, caisses de remuage) ; caisses vides par référence', (await lT.count()) >= 4 && (await f.locator('[data-bt-inventaire-rang="caisse"]').count()) >= 2 && (await f.locator('[data-bt-inventaire-caisse]').count()) === 2, await lT.count());
  const cleBois = await f.locator('[data-bt-inventaire-ligne^="lot183|"]').evaluateAll((L) => L.map((e) => e.getAttribute('data-bt-inventaire-ligne')).find((k) => /cai344/.test(k)));
  await f.locator(`[data-bt-inventaire-compte="${cleBois}"]`).fill('640'); await f.locator('[data-bt-inventaire-caisse-compte="cai344"]').fill('2'); await page.waitForTimeout(400);
  ok('5. … 640 caisses bois comptées (650 attendues) : écart − 10 sur cette ligne seulement', /−\s*10/.test(await txt(f.locator(`[data-bt-inventaire-ecart="${cleBois}"]`))) && (await f.locator('[data-bt-inventaire-ecart] .chip, [data-bt-inventaire-ecart] [class*="chip"]').count()) >= 1, await txt(f.locator(`[data-bt-inventaire-ecart="${cleBois}"]`)));
  await valider(f); await page.waitForTimeout(900);
  d = await db(page); const man = d.ops.filter((o) => o.type === 'casse' && o.inventaire && o.sourceLotId === 'lot183').pop(); const mv = (d.caissesMouvements || []).filter((m) => m.type === 'inventaire' && m.refId === 'cai344');
  ok('5. … enregistré : manquant pris dans les caisses bois ; inventaire des caisses bois enregistré', !!man && man.nb === 10 && man.deRang === 'caisse' && man.deRef === 'cai344' && mv.length >= 1, { man, mv });
  // 6. conformité : certificat bio du fournisseur
  await page.click('#tab-trace'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /Conformit/ }).first().click(); await page.waitForTimeout(700);
  const al = page.locator('[data-conformite-alerte^="lot231|fournisseurBio|pr42"]');
  ok('6. conformité : « certificat bio du fournisseur « Sofralab » expiré le 30/06/2026 » sur le lot bio, comptée, « Écarter… »', (await al.count()) >= 1 && /certificat bio du fournisseur/.test(await txt(al)) && /30\/06\/2026/.test(await txt(al)) && (await page.locator('[data-conformite-ecarter^="lot231|fournisseurBio|pr42"]').count()) >= 1, await txt(al));
  await page.locator('[data-conformite-ecarter^="lot231|fournisseurBio|pr42"]').first().click(); await page.waitForTimeout(400); f = ov();
  await f.locator('[data-conformite-motif]').fill('Certificat 2026-2027 reçu par courriel (fictif)'); await f.locator('[data-conformite-ecart-ok]').click(); await page.waitForTimeout(700);
  d = await db(page);
  ok('6. … écartée avec son motif', (d.conformiteEcarts || []).some((e) => e.cle === 'fournisseurBio|pr42' && /reçu par courriel/.test(e.motif)), d.conformiteEcarts);
  await page.screenshot({ path: SC + '/shots/t225-6-conformite.png' });
  // 7. anglais : fiche du lot
  await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-cave'); await page.waitForTimeout(600); await page.locator('[data-cave] [role=tab]').first().click(); await page.waitForTimeout(500);
  await page.locator('main button, main a', { hasText: 'T26-01' }).first().click(); await page.waitForTimeout(800); f = ov();
  const en = await txt(f.locator('[data-lot-flacons]'));
  ok('7. anglais : tableau des flacons traduit', !!en && !/Sous-total|Emplacement|Rangement|sur lattes ou en tas/.test(en), en);
  ok('erreurs de la page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'tout est passé'); process.exit(ko ? 1 : 0);
