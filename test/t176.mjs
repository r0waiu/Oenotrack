// 0.103.0-alpha.1 (audit des opérations, lot 6, première partie) : Cave en trois pages ; emplacements (cave, série de travées) ;
// remuage d'une partie d'un lot vers une travée, refus au-delà des bouteilles ; dégorgement des seules bouteilles sur pointes (rappel,
// refus sous le champ) ; prélèvement de bouteilles ; poignettage de deux lots en une saisie (« ＋ Autre lot ») ; remise en cercle
// (règle du cahier des charges, déclaration préalable préparée, imprimée avec le filigrane, déposée) ; document expérimental désactivé ;
// anglais au téléphone. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
// bouteilles d'un lot de tirage : { nb, stade, tas: 'stade@emplacement:nb+…' }
const lot = (page, code) => page.evaluate((c) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const l = Object.values(R.lots).find((x) => x.code === c); const t = R.tir[l.id] || {};
  return { id: l.id, nb: t.nb || 0, stade: l.stade, sortis: t.sortis || {}, remis: t.remis || 0, tas: (t.tas || []).filter((x) => x.nb > 0).map((x) => `${x.stade}@${x.place ? (d.emplacements.find((e) => e.id === x.place) || {}).nom : '-'}:${x.nb}`).sort().join('+') }; }, code);
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
const page2 = async (page, nom) => { await page.locator(`[data-cave] [role=tab]`, { hasText: nom }).first().click(); await page.waitForTimeout(500); };
// liste déroulante ou liste à recherche : la première proposition qui contient le texte
const choisir = async (page, loc, texte) => { const tag = await loc.evaluate((e) => e.tagName);
  if (tag === 'SELECT') { const v = await loc.evaluate((e, t) => ([...e.options].find((o) => o.textContent.includes(t)) || {}).value, texte); await loc.selectOption(v); }
  else { await loc.click(); await loc.fill(texte); await page.waitForTimeout(200); await loc.locator('xpath=..').locator('[role=option]').first().click(); } await page.waitForTimeout(300); };
const champ = (f, k) => f.locator(`[data-champ="${k}"] select, [data-champ="${k}"] input`).first();
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1500 } });
  const ov = () => page.locator('.overlay').last();
  const T0 = await lot(page, 'T26-01');
  ok('jeu d’exemple : T26-01, bouteilles tirées, aucune sur pointes, sans emplacement', T0.nb > 2000 && T0.stade === 'tire' && T0.tas === `tire@-:${T0.nb}`, T0);
  // 1. Cave en trois pages, emplacements
  await page.click('#tab-cave'); await page.waitForTimeout(600);
  ok('1 : Cave — trois pages (Bouteilles, Emplacements, Remise en cercle), « Bouteilles » ouverte', (await page.locator('[data-cave]').getAttribute('data-cave')) === 'bouteilles' && (await page.locator('[data-cave] [role=tab]').count()) === 4 /* 0.146.0-alpha.1 : « Caisses & pupitres » */, await txt(page.locator('[data-cave] [role=tablist]').first()));
  await page2(page, 'Emplacements');
  ok('1 : aucun emplacement : état vide avec son action', (await page.locator('[data-cave]').getAttribute('data-cave')) === 'emplacements' && (await page.locator('[data-emplacements]').getAttribute('data-emplacements')) === '0' && /Aucun emplacement de cave/.test(await txt(page.locator('[data-emplacements]'))), await txt(page.locator('[data-emplacements]')));
  await page.locator('[data-emplacement-nouveau]').first().click(); await page.waitForTimeout(400); let f = ov();
  await valider(f); await page.waitForTimeout(400);
  ok('1 : emplacement sans nom → refus sous le champ, rien d’enregistré', /Indiquez le nom de l’emplacement/.test(await txt(f)) && !((await db(page)).emplacements || []).length, (await txt(f)).slice(0, 300));
  await f.locator('input[aria-label="Nom de l’emplacement"]').fill('Cave 2'); await valider(f); await page.waitForTimeout(500); ok('1 : 0.162 — emplacement créé dans Paramètres › Lieux', (await page.locator('[data-lieux]').count()) === 1); await page.locator('[data-lieux-retour] button').click(); await page.waitForTimeout(500);
  await page.locator('[data-emplacements-serie-ouvrir]').first().click(); await page.waitForTimeout(400); f = ov();
  await choisir(page, champ(f, 'parentId'), 'Cave 2');
  const nSerie = Number(await f.locator('[data-emplacements-serie-apercu]').getAttribute('data-emplacements-serie-apercu'));
  ok('1 : « ＋ Plusieurs emplacements » — aperçu de la série numérotée', nSerie >= 2 && /Travée 01/.test(await txt(f.locator('[data-emplacements-serie-apercu]'))), await txt(f.locator('[data-emplacements-serie-apercu]')));
  await page.screenshot({ path: SC + '/shots/t176-1-serie.png' });
  await valider(f); await page.waitForTimeout(600); await page.locator('[data-lieux-retour] button').click(); await page.waitForTimeout(500);
  const d1 = await db(page); const caveE = d1.emplacements.find((e) => e.nom === 'Cave 2'); const tr = d1.emplacements.filter((e) => /^Travée/.test(e.nom));
  ok('1 : cave et série enregistrées, travées rangées dans la cave ; arbre affiché', !!caveE && tr.length === nSerie && tr.every((e) => e.parentId === caveE.id) && (await page.locator('[data-emplacements]').getAttribute('data-emplacements')) === String(nSerie + 1) && (await page.locator('tr[data-emplacement]').count()) === nSerie + 1, [d1.emplacements.length, nSerie, await page.locator('[data-emplacements]').getAttribute('data-emplacements'), await page.locator('tr[data-emplacement]').count()]);
  await page.screenshot({ path: SC + '/shots/t176-1-emplacements.png' });
  // 2. remuage d'une partie du lot
  await page2(page, 'Flacons');
  await page.locator('main button', { hasText: 'Remuage / mise sur pointes' }).first().click(); await page.waitForTimeout(600); f = ov();
  await choisir(page, champ(f, 'lotId'), 'T26-01');
  ok('2 : remuage — bouteilles concernées (nombre, emplacement d’origine et de destination) proposées pour un lot en bouteilles', (await f.locator('[data-bt-champs]').count()) === 1 && (await f.locator('[data-bt-nb]').count()) === 1 && (await f.locator('[data-champ="versPlace"]').count()) === 1 && /Laisser vide : tous les flacons concernés/.test(await txt(f)), (await txt(f)).slice(0, 500));
  await f.locator('[data-bt-nb]').fill('999999'); await valider(f); await page.waitForTimeout(500);
  ok('2 : plus de bouteilles que le lot n’en a → refus sous le champ, formulaire gardé', (await page.locator('.overlay').count()) === 1 && /Seulement .* flacon\(s\) correspondent à ce choix/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f.locator('[data-champ="nb"]')).catch(() => ''));
  await f.locator('[data-bt-nb]').fill('1000'); await choisir(page, f.locator('[data-champ="versPlace"] input, [data-champ="versPlace"] select').first(), 'Travée 02');
  await page.screenshot({ path: SC + '/shots/t176-2-remuage.png' });
  await valider(f); await page.waitForTimeout(800);
  const T1 = await lot(page, 'T26-01');
  ok('2 : 1 000 bouteilles sur pointes dans la travée 02, les autres toujours tirées ; le lot reste « tiré »', (await page.locator('.overlay').count()) === 0 && T1.tas === `sur_pointes@Travée 02:1000+tire@-:${T0.nb - 1000}` && T1.stade === 'tire' && T1.nb === T0.nb, T1);
  const et = await txt(page.locator(`[data-cave-etats]`).first()); const pl = await txt(page.locator('[data-cave-places]').first());
  ok('2 : Cave — bouteilles par état (« Tiré », « Sur pointes ») et emplacement (« Cave 2 › Travée 02 »)', /Tiré/i.test(et) && /1[\s  ]?000 Sur pointes/i.test(et) && /Travée 02/.test(pl), [et, pl]);
  await page.screenshot({ path: SC + '/shots/t176-2-cave.png' });
  // 3. dégorgement : seulement les bouteilles sur pointes
  await page.locator('main tr, main .card').filter({ hasText: 'T26-01' }).locator('button:has-text("Dégorger")').first().click(); await page.waitForTimeout(800); f = ov();
  ok('3 : dégorgement — rappel « 1 000 bouteille(s) sur pointes peuvent être dégorgées », nombre vide (0.198.0-alpha.1), « Tout (1 000) » proposé', (await f.locator('[data-bt-degorge]').getAttribute('data-bt-degorge')) === '1000' && /ne sont pas encore remués/.test(await txt(f.locator('[data-bt-degorge]'))) && (await f.locator('[data-champ="nb"] input').inputValue()) === '' && (await f.locator('[data-bt-degorge-tout="1000"]').count()) === 1, [await txt(f.locator('[data-bt-degorge]')), await f.locator('[data-champ="nb"] input').inputValue()]);
  await f.locator('[data-champ="nb"] input').fill('1500'); await f.locator('[data-champ="code"] input').fill('LF176-A'); await valider(f); await page.waitForTimeout(600);
  ok('3 : 1 500 bouteilles pour 1 000 sur pointes → refus sous le champ', (await page.locator('.overlay').count()) >= 1 && /Seulement 1[\s  ]?000 flacon\(s\) sur pointes/.test(await txt(f.locator('[data-champ="nb"]'))), await txt(f.locator('[data-champ="nb"]')).catch(() => ''));
  await f.locator('[data-champ="nb"] input').fill('600'); await valider(f); await page.waitForTimeout(900);
  if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(500); }
  await fermer(page);
  const T2 = await lot(page, 'T26-01'); const d2 = await db(page); const fini = d2.lotsFinis.find((x) => x.code === 'LF176-A');
  ok('3 : 600 bouteilles dégorgées : il en reste 400 sur pointes, lot fini créé', !!fini && fini.nb === 600 && T2.tas === `sur_pointes@Travée 02:400+tire@-:${T0.nb - 1000}` && T2.nb === T0.nb - 600, [T2, fini && fini.nb]);
  // 4. prélèvement de bouteilles
  await page.click('#tab-cave'); await page.waitForTimeout(500);
  await page.locator('[data-autres-ops="cave"] button', { hasText: 'Prélèvement de flacons' }).first().click(); await page.waitForTimeout(600); f = ov();
  await choisir(page, champ(f, 'sourceLotId'), 'T26-01'); await f.locator('[data-bt-nb], [data-champ="nb"] input').first().fill('6'); await valider(f); await page.waitForTimeout(800);
  const T3 = await lot(page, 'T26-01'); const d3 = await db(page); const pr = d3.ops.find((o) => o.type === 'casse' && o.sousType === 'prelevement_bouteilles');
  ok('4 : prélèvement de 6 bouteilles enregistré (nature « prélèvement »), sorti du stock ; Cave — « Autres sorties »', !!pr && pr.nb === 6 && pr.sortie && pr.sortie.nature === 'prelevement' && T3.sortis.prelevement === 6 && T3.nb === T2.nb - 6 && /6/.test(await txt(page.locator(`[data-cave-sorties]`).first())), [pr, T3]);
  // 5. poignettage de deux lots en une saisie
  await page.locator('[data-autres-ops="cave"] button', { hasText: 'Poignettage' }).first().click(); await page.waitForTimeout(600); f = ov();
  await choisir(page, champ(f, 'lotId'), 'T26-01'); await f.locator('[data-bt-autre-ajouter]').click(); await page.waitForTimeout(300);
  const autres = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); return Object.values(R.tir).filter((t) => t.nb > 0 && R.lots[t.lotId].code !== 'T26-01').map((t) => R.lots[t.lotId].code); });
  await choisir(page, f.locator('[data-bt-autre-lot="0"]').first(), autres[0]); await page.waitForTimeout(300);
  ok('5 : « ＋ Autre lot » — une ligne par lot, « 2 opérations seront enregistrées, une par lot. »', (await f.locator('[data-bt-autre]').count()) === 1 && /2 opérations seront enregistrées, une par lot/.test(await txt(f)), (await txt(f)).slice(-400));
  await page.screenshot({ path: SC + '/shots/t176-5-plusieurs-lots.png' });
  await valider(f); await page.waitForTimeout(900);
  const d5 = await db(page); const G = d5.ops.filter((o) => o.groupe && o.groupe.action === 'bt:poignettage');
  ok('5 : deux poignettages enregistrés ensemble (groupe « bt:poignettage »), stades inchangés', (await page.locator('.overlay').count()) === 0 && G.length === 2 && G[0].groupe.id === G[1].groupe.id && (await lot(page, 'T26-01')).tas === T3.tas, [G.length, (await txt(page.locator('[data-sheet-erreur]').last()).catch(() => ''))]);
  // 6. remise en cercle et déclaration préalable
  await page2(page, 'Remise en cercle');
  ok('6 : page « Remise en cercle » — aucune remise, aucune déclaration', (await page.locator('[data-remises]').count()) === 1 && /Aucune remise en cercle enregistrée/.test(await txt(page.locator('[data-remises]'))) && (await page.locator('[data-decl-remises]').count()) === 1, await txt(page.locator('[data-remises]')));
  await page.locator('[data-remise-nouvelle]').first().click(); await page.waitForTimeout(600); f = ov();
  await choisir(page, f.locator('[data-remise-lot="0"]').first(), 'T26-01'); await f.locator('[data-remise-nb="0"]').fill('400');
  await f.locator('[data-remise-ligne-ajouter]').click(); await page.waitForTimeout(300);
  await choisir(page, f.locator('[data-remise-lot="1"]').first(), 'LF176-A'); await f.locator('[data-remise-nb="1"]').fill('100');
  await choisir(page, f.locator('[data-champ="contenantId"] input, [data-champ="contenantId"] select').first(), 'Bac D1');
  await page.waitForTimeout(400);
  const regle = await txt(f.locator('[data-remise-regle]'));
  ok('6 : cahier des charges — déclaration préalable au moins 48 heures avant, à l’AIDAC et à la recette des douanes ; contenu des bouteilles 3,75 hL', (await f.locator('[data-remise-regle]').getAttribute('data-remise-regle')) === '48' && /au moins 48 heures/.test(regle) && /AIDAC/.test(regle) && /recette locale des douanes/.test(regle) && /3,75/.test(await txt(f.locator('[data-remise-bouteilles]'))), [regle, await txt(f.locator('[data-remise-bouteilles]'))]);
  await f.locator('[data-champ="volL"] input').fill('5'); await valider(f); await page.waitForTimeout(500);
  ok('6 : volume obtenu supérieur au contenu des bouteilles → refus sous le champ', /dépasse le contenu des flacons/.test(await txt(f.locator('[data-champ="volL"]'))), await txt(f.locator('[data-champ="volL"]')).catch(() => ''));
  await f.locator('[data-champ="volL"] input').fill('3,65'); await page.waitForTimeout(300);
  await page.screenshot({ path: SC + '/shots/t176-6-remise.png' });
  await f.locator('[data-remise-declaration-ouvrir]').click(); await page.waitForTimeout(600); let g = ov();
  const lg = await txt(g.locator('[data-decl-remise-lignes]'));
  ok('6 : déclaration préparée d’après la saisie : deux lignes (Champagne, 400 et 100 cols), volume prévisionnel 3,65 hL', (await g.locator('[data-decl-remise-cols="0"]').inputValue()) === '400' && (await g.locator('[data-decl-remise-cols="1"]').inputValue()) === '100' && /3,65/.test(await g.locator('[data-decl-remise-vol]').inputValue()) && /Champagne/.test(await g.locator('[data-decl-remise-lignes] input').first().inputValue()), [lg, await g.locator('[data-decl-remise-vol]').inputValue(), await g.locator('[data-decl-remise-cols="0"]').inputValue(), await g.locator('[data-decl-remise-lignes] input').first().inputValue()]);
  await page.screenshot({ path: SC + '/shots/t176-6-declaration.png' });
  await g.locator('[data-champ="declarant"] input').fill('Domaine fictif T176');
  await valider(g); await page.waitForTimeout(700); f = ov();
  ok('6 : déclaration enregistrée en brouillon et reliée à la saisie', (await f.locator('[data-remise-declaration]').count()) === 1 && /RC-\d{4}-01/.test(await txt(f.locator('[data-remise-declaration]'))) && ((await db(page)).declarationsRemise || []).length === 1, await txt(f.locator('[data-remise-declaration]')).catch(() => ''));
  await f.locator('[data-remise-ok]').click(); await page.waitForTimeout(900);
  const d6 = await db(page); const rem = d6.ops.find((o) => o.sousType === 'remise_cercle'); const T6 = await lot(page, 'T26-01'); const dc = d6.declarationsRemise[0];
  const cuve = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); const c = d.contenants.find((x) => x.nom === 'Bac D1'); return Object.values(R.portions).filter((p) => p.contenantId === c.id && p.vol > 0.5).map((p) => ({ code: R.lots[p.lotId].code, vol: p.vol, parents: (R.lots[p.lotId].parentIds || []).map((x) => R.lots[x].code) })); });
  ok('6 : remise en cercle enregistrée : 400 bouteilles sur pointes et 100 dégorgées sorties, 365 L dans le Bac D1 dans un nouveau lot « RC… » relié à T26-01 ; déclaration reliée', (await page.locator('.overlay').count()) === 0 && !!rem && rem.volL === 365 && rem.remise.sources.length === 2 && rem.remise.declarationId === dc.id && dc.opId === rem.id && T6.remis === 400 && T6.nb === T3.nb - 400 && cuve.length === 1 && /^RC/.test(cuve[0].code) && cuve[0].vol === 365 && cuve[0].parents.includes('T26-01'), [rem && rem.remise, T6, cuve, await txt(page.locator('[data-sheet-erreur]').last()).catch(() => '')]);
  ok('6 : liste des remises et des déclarations ; rappel « sans déclaration déposée »', /RC/.test(await txt(page.locator('[data-remises]'))) && /365|3,65/.test(await txt(page.locator('[data-remises]'))) && (await page.locator('[data-remises-sans-declaration]').count()) === 1, await txt(page.locator('[data-remises]')));
  // la déclaration : impression avec filigrane, dépôt
  await page.locator('[data-decl-remises] tr, [data-decl-remises] .card').filter({ hasText: /RC-\d{4}-01/ }).first().click(); await page.waitForTimeout(700); g = ov();
  const rap = await txt(g.locator('[data-decl-remise-rapport]'));
  ok('6 : déclaration — rapport imprimable : déclarant, date, nature, année de tirage, cols, volume prévisionnel, destinataires, filigrane « expérimental »', (await g.locator('[data-decl-remise]').count()) === 1 && /Déclaration préalable de remise en cercle/i.test(rap) && /400/.test(rap) && /3,65/.test(rap) && /AIDAC/.test(rap) && /Une copie de ce document est conservée/.test(rap) && (await g.locator('.doc-exp-filigrane').count()) >= 1, rap.slice(0, 700));
  await page.screenshot({ path: SC + '/shots/t176-6-rapport.png' });
  ok('6 : … bandeau « Expérimental » sur la déclaration, déclarant imprimé', (await g.locator('[data-doc-experimental]').count()) >= 1 && /Domaine fictif T176/.test(rap), rap.slice(0, 300));
  await g.locator('[data-decl-remise-deposer]').click(); await page.waitForTimeout(500);
  { const s = ov(); await s.locator('input[aria-label="Référence du dépôt"]').fill('AR-T176'); await valider(s); await page.waitForTimeout(700); }
  const d7 = await db(page);
  ok('6 : déclaration déposée (figée), plus de rappel « sans déclaration »', d7.declarationsRemise[0].statut === 'deposee' && !!d7.declarationsRemise[0].instantane && d7.declarationsRemise[0].reference === 'AR-T176' && (await ov().locator('[data-decl-remise-rouvrir]').count()) === 1, [d7.declarationsRemise[0].statut, await txt(page.locator('[data-sheet-erreur]').last()).catch(() => '')]);
  await fermer(page);
  ok('6 : … le rappel a disparu, la déclaration est listée « déposée »', (await page.locator('[data-remises-sans-declaration]').count()) === 0 && /Déposée/i.test(await txt(page.locator('[data-decl-remises]'))), await txt(page.locator('[data-decl-remises]')));
  // 7. fiche du lot remis en cercle et emplacements occupés
  await page2(page, 'Emplacements');
  ok('7 : Emplacements — 400 bouteilles dans la travée 02', /400/.test(await txt(page.locator(`[data-emplacement="${tr.find((e) => e.nom === 'Travée 02').id}"]`))), await txt(page.locator('[data-emplacements-arbre]')));
  ok('aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
{ // document expérimental désactivé (vrai défaut) : la remise s'enregistre, la déclaration n'est pas proposée
  const { browser, page, errors } = await open({ viewport: { width: 1300, height: 1200 }, experimental: false });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-cave'); await page.waitForTimeout(500); await page2(page, 'Remise en cercle');
  ok('8 : document non activé — pas de liste de déclarations, renvoi vers Paramètres › Documents expérimentaux', (await page.locator('[data-decl-remises]').count()) === 0 && /Documents expérimentaux/.test(await txt(page.locator('[data-remises]'))), await txt(page.locator('[data-remises]')));
  await page.locator('[data-remise-nouvelle]').first().click(); await page.waitForTimeout(600); const f = ov();
  ok('8 : … formulaire : règle du cahier des charges rappelée, bouton de la déclaration absent', (await f.locator('[data-remise-declaration-ouvrir]').count()) === 0 && (await f.locator('[data-remise-doc-inactif]').count()) === 1, (await txt(f)).slice(0, 400));
  await fermer(page);
  ok('document désactivé : aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
{ // anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-cave'); await page.waitForTimeout(700);
  const t = await txt(page.locator('[data-cave]'));
  ok('9 : anglais au téléphone — Cave : « Bottles », « Locations », « Remise en cercle », aucun mot français', /Bottles/.test(t) && /Locations/.test(t) && !/Emplacements|Bouteilles en cave|Flacons en cave|Autres sorties|remuées|remués/i.test(t), t.slice(0, 700));
  await page2(page, 'Locations'); const te = await txt(page.locator('[data-emplacements]'));
  ok('9 : … « No cellar location », « ＋ Location », page sans défilement horizontal', /No cellar location/i.test(te) && /Location/.test(te) && !/Aucun emplacement|Créez d’abord/i.test(te) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), te);
  await page2(page, 'Remise en cercle'); await page.locator('[data-remise-nouvelle]').first().click(); await page.waitForTimeout(700); const f = ov(); const tf = await txt(f);
  ok('9 : … formulaire de la remise en cercle : « Bottle lot », « Tank that receives the wine », aucun mot français', /Bottle lot/i.test(tf) && /Tank that receives the wine/i.test(tf) && !/Lot de bouteilles|Lot de flacons|Cuve qui reçoit|Volume obtenu|Contenu des bouteilles|Contenu des flacons/i.test(tf), tf.slice(0, 700));
  await page.screenshot({ path: SC + '/shots/t176-9-anglais.png' });
  await fermer(page);
  ok('anglais : aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `t176 : ${ko} ÉCHEC(S)` : 't176 : TOUT PASSE'); process.exit(ko ? 1 : 0);
