// 0.193.0-alpha.1 : travail à façon (document expérimental) — désactivé par défaut ; dossier ouvert, refus sous le champ, expédition proposée puis
// reliée, retour noté à la main, titre de l'envoi, mouvements temporaires de la DRM (proposés, puis repris), dossier soldé, relevé imprimable,
// rappel des retours en retard ; téléphone à 360 px, anglais. Jeu d'exemple (données fictives).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' '); const lireDb = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const top = (page) => page.locator('.overlay').last();
const { browser, page, errors } = await open({ date: '2026-12-20T09:00:00', viewport: { width: 1400, height: 950 }, experimental: false });
const onglet = async () => { await page.click('#tab-ops'); await page.waitForTimeout(700); }; const facon = async () => { await onglet(); await page.locator('[role=tab]', { hasText: /Travail à façon|Contract work/ }).click(); await page.waitForTimeout(700); };
const valider = async () => { await top(page).locator('.sheet-f .btn-primary').last().click(); await page.waitForTimeout(700); };
await onglet(); ok('0. désactivé par défaut : pas de sous-onglet', (await page.locator('[role=tab]', { hasText: 'Travail à façon' }).count()) === 0);
const pose = await page.evaluate(() => {
  const d = normalizeDb(sampleDb()); syncConfig(d); d.settings.experimental = { travailFacon: true, titresMouvement: true, drm: true }; const p = d.apporteurs[0];
  tmPartenaireRetenir(d, p.id, { nom: p.nom, rue: 'rue Fictive', numero: '1', cp: '51000', ville: 'Reims', ident: 'FR012345E6789', entrepot: 'FR012345E6789' });
  const R = getR(d); const q = Object.values(R.portions).filter((x) => x.vol > 1500 && tmNatureLot(d, R, R.lots[x.lotId]) === 'vin').sort((a, b) => b.vol - a.vol)[0];
  const r = opSave(d, { type: 'sortie', sousType: 'envoi_prestation', date: '2026-12-02', portionId: q.id, volL: 1000, destinataire: p.nom, ref: 'BL-FICTIF', motif: 'Envoi en prestation' }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { ok: r.ok, pid: p.id, nom: p.nom, code: R.lots[q.lotId].code, op: d.ops[d.ops.length - 1].id };
});
ok('0. base de test', pose.ok, pose); await page.reload(); await page.waitForTimeout(2500);

// 1. ouvrir un dossier
await facon(); ok('1. bandeau expérimental, liste vide', (await page.locator('[data-doc-experimental="travailFacon"]').count()) === 1 && (await page.locator('[data-vide-action="travail-facon"]').count()) === 1);
await page.locator('[data-tf-nouveau]').click(); await page.waitForTimeout(500); await valider();
ok('1. partenaire manquant : refusé sous son champ, rien d’enregistré', (await top(page).locator('[data-champ="partenaireId"] .champ-erreur').count()) === 1 && !((await lireDb(page)).dossiersFacon || []).length);
const combo = async (nom, v) => { const i = top(page).getByRole('combobox', { name: nom, exact: true }); await i.click(); await i.fill(v); await page.waitForTimeout(300); await page.keyboard.press('Enter'); await page.waitForTimeout(200); };
await combo('Prestataire', pose.nom); await top(page).locator('[data-tf-prestation="traitement"]').click(); await top(page).getByLabel('Date de l’envoi', { exact: true }).fill('2026-12-02'); await top(page).getByLabel('Retour prévu le', { exact: true }).fill('2026-12-15'); await valider();
ok('1. quantité manquante : refusée sous la ligne', (await top(page).locator('[data-champ="lignes.0.designation"] .champ-erreur, [data-champ="lignes.0.volL"] .champ-erreur').count()) === 1, await txt(top(page)));
await combo('Lot 1', pose.code); await top(page).getByLabel('Volume envoyé 1', { exact: true }).fill('10'); await top(page).getByLabel('Pertes admises (%)', { exact: true }).fill('1'); await page.screenshot({ path: `${SC}/shots/t274-formulaire.png` }); await valider();
const D = async () => (await lireDb(page)).dossiersFacon[0]; { const d = await D(); ok('1. dossier TF-2026-01 enregistré, sa fiche s’ouvre', d.numero === 'TF-2026-01' && d.lignes[0].volL === 1000 && d.pertesPct === 1 && (await top(page).locator('[data-tf-fiche]').count()) === 1, d); }
ok('1. ni tarif ni montant dans la fiche', !/€|facture|montant/i.test(await txt(top(page))));

// 2. relier l'expédition proposée, noter un retour
ok('2. retour en retard affiché', (await top(page).locator('[data-tf-etat="retard"]').count()) === 1); const avant = JSON.stringify((await lireDb(page)).ops);
await top(page).locator(`[data-tf-relier="${pose.op}"]`).click(); await page.waitForTimeout(600);
ok('2. expédition reliée, opération jamais modifiée', (await D()).aller[0].id === pose.op && JSON.stringify((await lireDb(page)).ops) === avant && (await top(page).locator(`[data-tf-ref="${pose.op}"]`).count()) === 1);
await top(page).locator('[data-tf-retour-noter]').click(); await page.waitForTimeout(400); await valider(); ok('2. retour sans quantité refusé', (await top(page).locator('[data-champ="volL"] .champ-erreur').count()) === 1);
await top(page).getByLabel('Volume revenu (hL)', { exact: true }).fill('9,7'); await valider(); { const t = (await txt(top(page))).replace(/[\u202f\u00a0]/g, ' '); ok('2. revenu 9,70 hL, 0,30 hL en moins, 0,10 hL admis', (await top(page).locator('[data-tf-ecart="30"]').count()) === 1 && /9,70 hL/.test(t), t); }

// 3. titre de l'envoi
await top(page).locator('[data-tf-titre-preparer]').click(); await page.waitForTimeout(1000); { const db = await lireDb(page); const t = db.titresMouvement[db.titresMouvement.length - 1]; ok('3. DAE en brouillon, relié à l’expédition, avec la mention', t.type === 'dae' && t.opIds[0] === pose.op && /travail à façon/.test(t.notes) && t.destinataire.ident === 'FR012345E6789' && (await page.locator('[data-titre-fiche], [data-titre-rapport]').count()) >= 1, t); }
await page.keyboard.press('Escape'); await page.waitForTimeout(500); if (!(await page.locator('[data-tf-fiche]').count())) await page.locator('[data-tf-ligne]').first().click(); await page.waitForTimeout(500);
ok('3. titre montré dans la fiche', (await page.locator('[data-tf-titre]').count()) === 1); await page.screenshot({ path: `${SC}/shots/t274-fiche.png` });

// 4. solder
await top(page).locator('[data-tf-solder]').click(); await page.waitForTimeout(400); await valider(); ok('4. motif demandé : tout n’est pas revenu', (await top(page).locator('[data-champ="motif"] .champ-erreur').count()) === 1);
await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(400);

// 5. DRM
const sec = page.locator('[data-tf-drm]'); ok('5. lignes proposées seulement, reprise désactivée', (await page.locator('[data-tf-drm-actif="non"]').count()) === 1 && (await page.locator('[data-tf-drm-ligne="reglage"]').count()) === 1, await txt(sec));
await page.locator('[data-tf-drm-actif] input').click(); await page.waitForTimeout(700); ok('5. reprise activée', (await page.locator('[data-tf-drm-ligne="oui"]').count()) === 1 && (await lireDb(page)).settings.travailFacon.drm === true);
await sec.scrollIntoViewIfNeeded(); await page.screenshot({ path: `${SC}/shots/t274-drm.png` });
{ const l = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const c = drmCalcul(d, 'M:2026-12'); return [sum(c.lignes, (x) => x.S.tfFac || 0), drmXml(d, c, {}).includes('<travail-a-facon>10</travail-a-facon>')]; }); ok('5. 10 hL en mouvements temporaires dans la DRM et son fichier', Math.round(l[0]) === 1000 && l[1], l); }

// 6. relevé
await page.locator('[data-tf-releve-ouvrir]').click(); await page.waitForTimeout(700); { const t = await txt(top(page).locator('[data-tf-rapport]')); ok('6. relevé : filigrane, dossier, mouvements, avertissement', (await top(page).locator('[data-doc-exp-filigrane]').count()) === 1 && /TF-2026-01/.test(t) && /Noté à la main/i.test(t) && /ne remplace ni la comptabilité matières/i.test(t), t); }
await page.screenshot({ path: `${SC}/shots/t274-releve.png` }); await page.keyboard.press('Escape'); await page.waitForTimeout(400);

// 7. rappel en tête du journal, tableau d'une ligne, saisie préremplie
await page.locator('[role=tab]', { hasText: 'Journal' }).click(); await page.waitForTimeout(600); ok('7. rappel du retour en retard dans le journal', (await page.locator('[data-tf-rappel="1"]').count()) === 1 && /TF-2026-01/.test(await txt(page.locator('[data-tf-rappel]')))); await page.locator('[data-tf-rappel-ouvrir]').click(); await page.waitForTimeout(500);
await page.locator('[data-tf-ligne]').first().click(); await page.waitForTimeout(600); await page.locator('[data-tf-saisir="retour"]').click(); await page.waitForTimeout(800);
{ const o = top(page).locator('select[data-reception-origine]'); ok('7. réception du retour préremplie : origine « retour », partenaire', (await o.count()) === 1 && (await o.inputValue()) === 'retour', await txt(top(page))); } await page.keyboard.press('Escape'); await page.waitForTimeout(400); await page.keyboard.press('Escape'); await page.waitForTimeout(400);

// 8. téléphone et anglais
await page.setViewportSize({ width: 360, height: 760 }); await page.waitForTimeout(700); const large = async () => page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1); ok('8. téléphone : page jamais plus large que l’écran', await large());
await page.screenshot({ path: `${SC}/shots/t274-tel.png`, fullPage: true }); await page.locator('[data-tf-ligne]').first().click(); await page.waitForTimeout(600); ok('8. téléphone : fiche dans l’écran', (await page.evaluate(() => { const s = [...document.querySelectorAll('.overlay')].pop(); return [...s.querySelectorAll('[data-tf-fiche] *')].every((e) => e.getBoundingClientRect().right <= window.innerWidth + 1); })) && (await large())); await page.screenshot({ path: `${SC}/shots/t274-tel-fiche.png` }); await page.keyboard.press('Escape');
await page.setViewportSize({ width: 1400, height: 950 }); await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2500); await facon(); await page.locator('[data-tf-ligne]').first().click(); await page.waitForTimeout(700);
{ const t = `${await txt(page.locator('[data-travail-facon]'))} ${await txt(top(page))}`; ok('8. anglais : aucun texte français', /Return overdue/i.test(t) && /Sending to the contractor/i.test(t) && !/(Envoyé|Revenu|prestataire|Dossiers|Pertes|retour|relié|vérifier)/i.test(t.replace(/travail à façon/gi, '')), (t.match(/.{30}(Envoyé|Revenu|prestataire|Dossiers|Pertes|retour|relié|vérifier).{30}/gi) || []).slice(0, 5)); }
await page.keyboard.press('Escape'); await page.locator('[data-tf-nouveau]').click(); await page.waitForTimeout(600); { const t = await txt(top(page)); ok('8. anglais : formulaire', /Who works for whom/.test(t) && !/(Prestations|Produits|Attendu|Pertes)/.test(t), t); }
ok('aucune erreur de page', errors.length === 0, errors); await browser.close(); console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
