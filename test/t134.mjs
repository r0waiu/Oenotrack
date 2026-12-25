// 0.72.0-alpha.1 : documents du matériel (équipement, contenant : joindre, classer, ouvrir, télécharger), plusieurs contenants identiques
// (fûts : bloc « Fût », noms en série), zones du plan (contenants cochés, encadré ajusté, glisser = réglage à la main, « ↺ Ajuster aux
// contenants »), filtre par zone retenu sur l'appareil, impression des zones choisies (une page par zone) ; anglais au téléphone
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');
const fichier = (nom) => ({ name: nom, mimeType: 'image/png', buffer: PNG });
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 1700 } }); // plan entier à l'écran (glisser-déposer)
  // 1. documents d'un équipement
  await page.click('#tab-equipements'); await page.waitForTimeout(500);
  await page.locator('[data-equip="pressoir"]').click(); await page.waitForTimeout(500);
  let sec = ov(page).locator('[data-equip-docs="pressoir"]');
  ok('1 : fiche de l’équipement — section « Documents de l’équipement », vide', (await sec.count()) === 1 && (await sec.locator('[data-docs-materiel-vide]').count()) === 1);
  await sec.locator('[data-docs-materiel-cat]').selectOption('notice');
  await sec.locator('input[aria-label="Documents à joindre"]').first().setInputFiles(fichier('notice-pressoir-fictive.png')); await page.waitForTimeout(1500);
  let d = await db(page); let doc = (d.docs || []).find((x) => x.nom === 'notice-pressoir-fictive.png');
  ok('1 : document joint à l’équipement, rangé dans « Notice »', doc && doc.cible.type === 'equipement' && doc.cible.id === 'pressoir' && doc.cat === 'notice' && (await sec.locator('[data-docs-cat="notice"]').count()) === 1, JSON.stringify(doc));
  await sec.locator(`[data-doc-classer="${doc.id}"]`).selectOption('controle'); await page.waitForTimeout(400);
  d = await db(page); doc = d.docs.find((x) => x.id === doc.id);
  ok('1 : reclassé en « Rapport de contrôle »', doc.cat === 'controle' && (await sec.locator('[data-docs-cat="controle"]').count()) === 1 && !(await sec.locator('[data-docs-cat="notice"]').count()));
  const dl = page.waitForEvent('download', { timeout: 5000 }).catch(() => null);
  await sec.locator(`[data-doc-telecharger="${doc.id}"]`).click(); const tele = await dl;
  ok('1 : téléchargé sous son nom', !!tele && /notice-pressoir-fictive\.png$/.test(tele.suggestedFilename()), tele && tele.suggestedFilename());
  const n0 = await page.locator('.overlay').count(); await sec.locator(`[data-doc-ouvrir="${doc.id}"]`).click(); await page.waitForTimeout(600);
  ok('1 : ouvert dans la visionneuse', (await page.locator('.overlay').count()) > n0);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // 2. plusieurs contenants identiques (fûts)
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Cuverie d’Épernay' }).click(); await page.waitForTimeout(400);
  await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300);
  await page.locator('[data-cont-lot-ouvrir]').click(); await page.waitForTimeout(500);
  let f = ov(page);
  ok('2 : formulaire « Plusieurs contenants identiques », bloc « Fût » pour un fût en bois', (await f.locator('[data-cont-lot]').count()) === 1 && (await f.locator('[data-fut-champs]').count()) === 1 && (await f.locator('input[aria-label="Tonnelier"]').count()) === 1);
  await f.locator('input[aria-label="Capacité de chaque contenant"]').fill('2,28');
  await f.locator('[data-cont-lot-prefixe]').fill('BT-'); await f.locator('[data-cont-lot-nombre]').fill('3');
  await f.locator('input[aria-label="Tonnelier"]').fill('Tonnellerie fictive');
  await f.locator('[data-fut-essence]').selectOption('chene_fr'); await f.locator('[data-fut-chauffe]').selectOption('moyenne_plus'); await f.locator('[data-fut-premier]').fill('2024'); await page.waitForTimeout(300);
  const ap = await f.locator('[data-cont-lot-apercu]').innerText();
  ok('2 : aperçu des noms (BT-01, BT-02, BT-03)', /3 contenant\(s\)/.test(ap) && /BT-01, BT-02, BT-03/.test(ap), ap);
  ok('2 : nombre de vins calculé d’après le millésime du premier vin', /Nombre de vins : \d+ vins? \(millésime \d{4}\)|Nombre de vins : neuf/.test(await f.locator('[data-fut-champs]').locator('..').locator('..').innerText()));
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700);
  d = await db(page); const bt = d.contenants.filter((c) => /^BT-0[123]$/.test(c.nom));
  ok('2 : trois fûts créés, mêmes caractéristiques, placés sur le plan', bt.length === 3 && bt.every((c) => c.volMax === 228 && c.type === 'fut' && c.fabricant === 'Tonnellerie fictive' && c.fut && c.fut.essence === 'chene_fr' && c.fut.premierVin === 2024 && c.siteId === 'site1' && c.x != null), JSON.stringify(bt.map((c) => [c.nom, c.volMax, c.fut])));
  // série : noms déjà pris sautés
  await page.locator('[data-cont-lot-ouvrir]').click(); await page.waitForTimeout(500); f = ov(page);
  await f.locator('input[aria-label="Capacité de chaque contenant"]').fill('2,28'); await f.locator('[data-cont-lot-prefixe]').fill('BT-'); await f.locator('[data-cont-lot-nombre]').fill('2'); await page.waitForTimeout(300);
  ok('2 : série suivante — noms déjà pris sautés (BT-04, BT-05)', /BT-04, BT-05/.test(await f.locator('[data-cont-lot-apercu]').innerText()) && (await f.locator('[data-cont-lot-sautes="3"]').count()) === 1);
  await f.locator('[data-cont-lot-mode="liste"]').click(); await f.locator('[data-cont-lot-liste]').fill('BT-01\nBT-99'); await page.waitForTimeout(300);
  ok('2 : liste de noms — nom déjà utilisé signalé, création bloquée', /Déjà utilisé/.test(await f.locator('[data-cont-lot-apercu]').innerText()) && (await f.locator('.sheet-f .btn-primary').last().isDisabled()));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(300); }
  // 3. zone du plan avec ses contenants
  await page.locator('button', { hasText: '🔓 Modifier le plan' }).click(); await page.waitForTimeout(300);
  await page.locator('button', { hasText: '＋ Zone' }).click(); await page.waitForTimeout(400); f = ov(page);
  await f.locator('input').first().fill('Chai à fûts T134');
  ok('3 : nouvelle zone — automatique, contenants du site à cocher', (await f.locator('[data-zone-form-mode="auto"]').count()) === 1 && (await f.locator('[data-zone-contenants]').count()) === 1);
  for (const c of bt) await f.locator(`[data-zone-cont="${c.id}"] input[type=checkbox]`).check();
  await f.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  d = await db(page); let zone = d.sites[0].zones.find((z) => z.label === 'Chai à fûts T134');
  ok('3 : zone enregistrée, automatique, avec ses trois fûts', zone && zone.mode === 'auto' && d.contenants.filter((c) => c.zoneId === zone.id).length === 3, JSON.stringify(zone));
  // 0.162.0-alpha.1 : zone créée dans Paramètres › Lieux ; retour sur le plan, toujours déverrouillé
  await page.locator('[data-lieux-retour] button').click(); await page.waitForTimeout(600);
  ok('3 : 0.162 — retour sur le plan resté déverrouillé', (await page.locator('button', { hasText: '🔒 Verrouiller le plan' }).count()) === 1);
  const zl = page.locator(`[data-zone="${zone.id}"]`); const zb = await zl.boundingBox();
  const dedans = async () => { const b = await zl.boundingBox(); const r = []; for (const c of bt) { const t = await page.locator('.pitem', { hasText: c.nom }).first().boundingBox(); r.push(t.x >= b.x - 1 && t.y >= b.y - 1 && t.x + t.width <= b.x + b.width + 1 && t.y + t.height <= b.y + b.height + 1); } return r.every(Boolean); };
  ok('3 : sur le plan, l’encadré entoure ses contenants', (await zl.getAttribute('data-zone-mode')) === 'auto' && await dedans());
  // glisser la zone : ses contenants suivent, réglage à la main
  const p0 = d.contenants.find((c) => c.id === bt[0].id);
  await page.mouse.move(zb.x + 12, zb.y + 8); await page.mouse.down(); await page.mouse.move(zb.x + 60, zb.y + 40, { steps: 6 }); await page.mouse.move(zb.x + 112, zb.y + 88, { steps: 6 }); await page.mouse.up(); await page.waitForTimeout(600);
  d = await db(page); zone = d.sites[0].zones.find((z) => z.id === zone.id); const p1 = d.contenants.find((c) => c.id === bt[0].id);
  ok('3 : zone glissée → réglée à la main, ses contenants ont suivi', zone.mode === 'manuel' && p1.x > p0.x && p1.y > p0.y && (await zl.getAttribute('data-zone-mode')) === 'manuel' && await dedans(), JSON.stringify([p0.x, p0.y, p1.x, p1.y, zone.mode]));
  // contenant déposé dans la zone
  const autre = d.contenants.find((c) => c.siteId === 'site1' && !c.zoneId && c.statut !== 'archive' && !/^BT/.test(c.nom));
  const ta = await page.locator('.pitem', { hasText: autre.nom }).first().boundingBox(); const zb2 = await zl.boundingBox();
  await page.mouse.move(ta.x + 20, ta.y + 20); await page.mouse.down(); await page.mouse.move(ta.x + 40, ta.y + 40, { steps: 4 }); await page.mouse.move(zb2.x + zb2.width - 60, zb2.y + zb2.height - 60, { steps: 10 }); await page.mouse.up(); await page.waitForTimeout(600);
  d = await db(page);
  ok('3 : contenant déposé dans la zone → il en fait partie', d.contenants.find((c) => c.id === autre.id).zoneId === zone.id, d.contenants.find((c) => c.id === autre.id).zoneId);
  // « ↺ Ajuster aux contenants »
  await zl.click({ position: { x: 12, y: 8 } }); await page.waitForTimeout(500); f = ov(page);
  ok('3 : fiche de la zone — « réglée à la main », bouton « ↺ Ajuster aux contenants »', (await f.locator('[data-zone-form-mode="manuel"]').count()) === 1 && (await f.locator('[data-zone-ajuster]').count()) === 1);
  await f.locator('[data-zone-ajuster]').click(); await page.waitForTimeout(600);
  d = await db(page); zone = d.sites[0].zones.find((z) => z.id === zone.id);
  ok('3 : ajustée → de nouveau automatique', zone.mode === 'auto' && (await zl.getAttribute('data-zone-mode')) === 'auto' && await dedans());
  await page.locator('button', { hasText: '🔒 Verrouiller le plan' }).click(); await page.waitForTimeout(300);
  // 4. filtre par zone, retenu sur l'appareil
  const nTout = await page.locator('.pitem').count();
  ok('4 : pastilles des zones du site (« Site entier » par défaut)', (await page.locator('[data-zones-filtre="site1"]').count()) === 1 && (await page.locator('[data-zone-filtre="tout"]').getAttribute('aria-pressed')) === 'true');
  await page.locator(`[data-zone-filtre="${zone.id}"]`).click(); await page.waitForTimeout(400);
  ok('4 : zone choisie → plan limité à ses contenants', (await page.locator('.pitem').count()) === 4 && nTout > 4, `${await page.locator('.pitem').count()} / ${nTout}`);
  await page.locator('[role=tab]', { hasText: 'Contenants (liste)' }).first().click(); await page.waitForTimeout(300);
  ok('4 : liste aussi filtrée, colonne « Zone »', (await page.locator('main tbody tr').count()) === 4 && /Chai à fûts T134/.test(await page.locator('main tbody').innerText()));
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-cuverie').catch(() => {}); await page.waitForTimeout(400);
  ok('4 : choix retenu après rechargement (sur cet appareil)', (await page.locator(`[data-zone-filtre="${zone.id}"]`).getAttribute('aria-pressed')) === 'true' && JSON.parse(await page.evaluate(() => localStorage.getItem('oenotrack-cuverie-zones')) || '{}').site1.includes(zone.id));
  // 5. impression des zones choisies
  await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300);
  await page.locator('button', { hasText: '🖨 Imprimer le plan' }).click(); await page.waitForTimeout(800); f = ov(page);
  ok('5 : impression — zone du filtre reprise, une page', (await f.locator(`[data-pp-zone="${zone.id}"]`).getAttribute('aria-pressed')) === 'true' && (await f.locator('.planpage').count()) === 1 && /Chai à fûts T134/.test(await f.locator('.planpage').first().innerText()));
  await f.locator('[data-pp-zone="_hors"]').click(); await page.waitForTimeout(400);
  ok('5 : deux choix sur une page ; « Une page par zone » proposé', (await f.locator('.planpage').count()) === 1 && (await f.locator('label', { hasText: 'Une page par zone' }).count()) === 1);
  await f.locator('label', { hasText: 'Une page par zone' }).click(); await page.waitForTimeout(500);
  ok('5 : une page par zone → deux pages', (await f.locator('.planpage').count()) === 2, await f.locator('.planpage').count());
  await f.locator('[data-pp-zone="tout"]').click(); await page.waitForTimeout(400);
  ok('5 : « Site entier » → une page du site', (await f.locator('.planpage').count()) === 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await page.locator('[data-zone-filtre="tout"]').click(); await page.waitForTimeout(400);
  ok('4 : « Site entier » → tout le site, choix oublié', (await page.locator('.pitem').count()) === nTout && !(JSON.parse(await page.evaluate(() => localStorage.getItem('oenotrack-cuverie-zones')) || '{}').site1));
  // 6. fiche d'un fût : zone, fût, documents
  await page.locator('.pitem', { hasText: 'BT-02' }).first().click(); await page.waitForTimeout(600); f = ov(page);
  const kv = await f.innerText();
  ok('6 : fiche du fût — zone et caractéristiques du fût', (await f.locator('[data-cont-zone]').innerText()) === 'Chai à fûts T134' && /Chêne français/.test(await f.locator('[data-cont-fut]').innerText()) && /Chauffe moyenne \+/.test(await f.locator('[data-cont-fut]').innerText()), kv.slice(0, 300));
  sec = f.locator('[data-cont-docs]');
  await sec.locator('[data-docs-materiel-cat]').selectOption('alimentarite');
  await sec.locator('input[aria-label="Documents à joindre"]').first().setInputFiles(fichier('alimentarite-fictive.png')); await page.waitForTimeout(1500);
  d = await db(page); doc = d.docs.find((x) => x.nom === 'alimentarite-fictive.png');
  ok('6 : document joint au contenant (alimentarité)', doc && doc.cible.type === 'contenant' && doc.cible.id === bt[1].id && doc.cat === 'alimentarite' && (await sec.locator('[data-docs-cat="alimentarite"]').count()) === 1, JSON.stringify(doc));
  await f.locator('button', { hasText: 'Modifier' }).first().click(); await page.waitForTimeout(500);
  const g = ov(page);
  ok('6 : formulaire du contenant — zone à choisir, bloc « Fût », tonnelier', (await g.locator('[data-cont-zone-choix]').count()) === 1 && (await g.locator('[data-fut-champs]').count()) === 1 && (await g.locator('[data-fut-premier]').inputValue()) === '2024');
  await g.locator('[data-cont-zone-choix]').selectOption('aucune'); await g.locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(600);
  d = await db(page);
  ok('6 : « Hors zone » choisi → le fût quitte la zone', d.contenants.find((c) => c.id === bt[1].id).zoneId === 'aucune');
  ok('aucune erreur de page', !errors.length, errors.join(' | '));
  await browser.close();
}
// 7. anglais au téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', init: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" });
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn').nth(1).click(); await page.waitForTimeout(400);
  await page.locator('[data-cuverie-outils] > summary').click(); await page.waitForTimeout(300); // 0.199.0-alpha.1 : outils repliés au téléphone
  await page.locator('[data-cont-lot-ouvrir]').click(); await page.waitForTimeout(500);
  const f = ov(page); const tx = await f.innerText();
  ok('7 : anglais — formulaire traduit, aucun reste de français', /identical containers/i.test(tx) && /Cooper/i.test(tx) && /Barrel \(wood\)|barrel/i.test(tx) && !/Plusieurs contenants|Tonnelier|Préfixe|Millésime du premier vin/.test(tx), tx.slice(0, 500));
  ok('7 : téléphone — fiche sans débordement horizontal', (await page.evaluate(() => document.documentElement.scrollWidth)) <= 391);
  ok('aucune erreur de page (anglais)', !errors.length, errors.join(' | '));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t134 : documents du matériel, contenants identiques, zones du plan)');
process.exit(ko ? 1 : 0);
