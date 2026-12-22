// 0.91.0-alpha.1 (audit complet, lot 6 — cohérence hygiène / maintenance / audit) : un matériel réformé et un local masqué ne donnent plus
// de tâche et ne sont plus proposés (l'historique les garde) ; un produit d'hygiène cité par le plan de nettoyage ne se supprime plus ;
// lot du fournisseur et date de péremption d'un produit dans une entrée d'hygiène (proposés à l'entrée suivante, produit périmé signalé,
// lots sur la fiche du produit) ; produits de maintenance d'une intervention (stock insuffisant refusé sous la quantité, sortie de stock
// liée, produit non apte au contact alimentaire signalé, fiches du matériel et du produit) ; mode audit : tâches encore ouvertes ; anglais.
// Données entièrement fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
// liste déroulante (peu de choix) ou liste à recherche : choisit l'option dont le texte contient « texte » (sans texte : la première)
const choisir = async (page, zone, sel, texte) => {
  const s = zone.locator(`select${sel}`); if (await s.count()) { const o = await s.first().locator('option').evaluateAll((L) => L.map((x) => [x.value, x.textContent])); const v = o.find((x) => x[0] && (!texte || x[1].includes(texte))); await s.first().selectOption(v[0]); }
  else { const i = zone.locator(`input${sel}`).first(); await i.click(); if (texte) await i.fill(texte); await page.waitForTimeout(250); await page.locator('.overlay').last().locator('[role=option]', texte ? { hasText: texte } : {}).first().click(); }
  await page.waitForTimeout(350);
};
const PREP = () => {
  const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const r = []; const S = (y, q) => { r.push(y && y.ok ? '' : `${q} : ${y && y.msg}`); return y || {}; };
  const act = (d.lists.actionsHygiene.find((a) => a.id === 'desinfection') || d.lists.actionsHygiene[0]).id;
  const eq = S(equipementSave(d, null, { label: 'Pompe fictive 163', categorie: 'transfert' }), 'matériel');
  d.lists.locaux.push({ id: 'loc163', label: 'Quai fictif 163', masque: true });
  S(planEntreeSave(d, { libelle: 'Pompe fictive 163', actionId: act, zone: 'cuverie', cible: { type: 'equipements', ids: [eq.id] }, frequences: [{ type: 'periodique', jours: 7 }], derniere: '2026-10-01', controle: 'visuel', danger: 'biologique' }), 'ligne');
  const ph = S(hygProduitSave(d, { nom: 'Désinfectant fictif 163', type: 'desinfectant', unite: 'L', concUnite: '%', fdsNonRequise: true }), 'produit d’hygiène');
  const ph2 = S(hygProduitSave(d, { nom: 'Détartrant fictif 163', type: 'acide', unite: 'L', concUnite: '%', fdsNonRequise: true }), 'produit d’hygiène du plan');
  S(planEntreeSave(d, { libelle: 'Quai fictif 163 bis', actionId: act, zone: 'cuverie', cible: { type: 'locaux', ids: [d.lists.locaux[0].id] }, frequences: [{ type: 'aLaDemande' }], controle: 'visuel', danger: 'biologique', produits: [{ produitId: ph2.id, conc: 1, concUnite: '%' }] }), 'ligne du produit');
  const pm = S(maintProduitSave(d, { nom: 'Graisse fictive 163', unite: 'kg', suiviStock: true, contactAlimentaire: 'non' }), 'produit de maintenance');
  S(maintMouvementSave(d, { produitId: pm.id, type: 'entree', date: '2026-11-20', qty: 2, numLot: 'GR-163' }, null, ''), 'stock');
  S(auditSave(d, null, { modeleId: 'haccp', debut: '2026-09-01', fin: '2026-12-31', date: '2026-12-09', auditeur: 'Auditrice fictive' }), 'audit');
  localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return { refus: r.filter(Boolean), eq: eq.id, ph: ph.id, ph2: ph2.id, pm: pm.id };
};
const REFORME = (id) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const e = d.lists.equipements.find((x) => x.id === id); const r = equipementSave(d, id, { ...e, etat: 'reforme' }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return r.ok ? '' : r.msg; };
{
  const { browser, page, errors } = await open({ viewport: { width: 1440, height: 1100 }, date: '2026-12-09T10:00:00' });
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const top = () => page.locator('.overlay').last();
  const toasts = async () => page.locator('.toast').allInnerTexts();
  const sous = async (re) => { await page.locator('main [role=tab]', { hasText: re }).first().click(); await page.waitForTimeout(500); };
  const P = await page.evaluate(PREP); ok('0 : base fictive préparée sans refus', !P.refus.length, P.refus);
  await page.reload(); await page.waitForTimeout(1500);
  // ---- 1. matériel en service : sa tâche est à faire
  await page.click('#tab-hygiene'); await page.waitForTimeout(400); await sous(/À faire/);
  let t = await txt(page.locator('main'));
  ok('1 : matériel en service — sa tâche du plan est dans « À faire »', /Pompe fictive 163/.test(t));
  // ---- 2. réformé : plus de tâche, plus proposé ; la ligne du plan le dit
  ok('2 : matériel réformé (fiche du matériel)', (await page.evaluate(REFORME, P.eq)) === '');
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-hygiene'); await page.waitForTimeout(400); await sous(/À faire/);
  t = await txt(page.locator('main'));
  ok('2 : … plus aucune tâche pour lui dans « À faire »', !/Pompe fictive 163/.test(t));
  await sous(/Plan de nettoyage/); t = await txt(page.locator('main'));
  ok('2 : … sa ligne du plan reste, avec « aucune cible en service (Pompe fictive 163 : réformé ou masqué) »', /aucune cible en service \(Pompe fictive 163 : réformé ou masqué\)/.test(t), t.slice(0, 300));
  await sous(/Journal/); await page.locator('[data-vg="hygiene-nouvelle"]').click(); await page.waitForTimeout(500);
  const opt = async (aria) => top().locator(`select[aria-label="${aria}"] option`).allInnerTexts();
  const cibles = await opt('Ajouter une cible');
  ok('2 : … nouvelle entrée d’hygiène : ni le matériel réformé ni le local masqué ne sont proposés ; les autres le sont', cibles.length > 5 && !cibles.some((x) => /Pompe fictive 163|Quai fictif 163 \(local\)/.test(x)) && cibles.some((x) => /Pompe à pistons/.test(x)), cibles.slice(0, 40));
  // ---- 3. lot du fournisseur et péremption
  const f = top();
  await choisir(page, f.locator('[data-champ="cibleId"]'), '', ''); await choisir(page, f, '[aria-label="Produit 1"]', 'Désinfectant fictif 163');
  ok('3 : produit choisi → « Lot du fournisseur » et « À utiliser avant le » sous le produit (vides : aucun lot saisi avant)', (await f.locator('[data-hyg-lot="0"]').count()) === 1 && (await f.locator('input[aria-label="Lot du fournisseur du produit 1"]').inputValue()) === '' && /Lot du fournisseur/.test(await txt(f.locator('[data-hyg-lot="0"]'))) && /À utiliser avant le/.test(await txt(f.locator('[data-hyg-lot="0"]'))));
  await f.locator('input[aria-label="Concentration du produit 1"]').fill('1'); await f.locator('input[aria-label="Lot du fournisseur du produit 1"]').fill('HY-163-A'); await f.locator('input[aria-label="Date de péremption du produit 1"]').fill('2026-06-30'); await page.waitForTimeout(400);
  ok('3 : … date de péremption dépassée : signalée dans le formulaire, sans bloquer', /Désinfectant fictif 163 : date de péremption dépassée \(30\/06\/2026\), lot HY-163-A\./.test(await txt(f)));
  await f.locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700);
  let d = await db(); let h = d.hygiene.find((x) => (x.produits || []).some((l) => l.numLot === 'HY-163-A'));
  ok('3 : … entrée enregistrée avec son lot et sa date', !!h && h.produits[0].peremption === '2026-06-30' && h.produits[0].produitId === P.ph, h);
  ok('3 : … journal : « lot HY-163-A (à utiliser avant le 30/06/2026) » sous le produit', h && (await page.locator(`[data-hyg-lots="${h.id}"]`).count()) >= 1 && /lot HY-163-A \(à utiliser avant le 30\/06\/2026\)/.test(await txt(page.locator(`[data-hyg-lots="${h.id}"]`).first())));
  await page.locator('[data-vg="hygiene-nouvelle"]').click(); await page.waitForTimeout(500);
  await choisir(page, top(), '[aria-label="Produit 1"]', 'Désinfectant fictif 163');
  ok('3 : … entrée suivante : le dernier lot saisi et sa date sont proposés', (await top().locator('input[aria-label="Lot du fournisseur du produit 1"]').inputValue()) === 'HY-163-A' && (await top().locator('input[aria-label="Date de péremption du produit 1"]').inputValue()) === '2026-06-30');
  await top().locator('.sheet-f button', { hasText: 'Annuler' }).first().click(); await page.waitForTimeout(400);
  // fiche du produit : lots utilisés ; suppression refusée (cité par le plan)
  await sous(/Produits d’hygiène/); await page.locator('main', { hasText: 'Désinfectant fictif 163' }).locator('text=Désinfectant fictif 163').first().click(); await page.waitForTimeout(600);
  ok('3 : … fiche du produit : « Lots du fournisseur utilisés (1) » avec le lot, sa date et le contenant nettoyé', (await top().locator('[data-hyg-lots-produit]').count()) === 1 && /Lots du fournisseur utilisés \(1\)/.test(await txt(top().locator('[data-hyg-lots-produit]'))) && /HY-163-A/.test(await txt(top().locator('[data-hyg-lots-produit]'))) && /30\/06\/2026/.test(await txt(top().locator('[data-hyg-lots-produit]'))), (await top().locator('[data-hyg-lots-produit]').count()) ? await txt(top().locator('[data-hyg-lots-produit]')) : await txt(top()));
  await page.screenshot({ path: SC + '/shots/t163-lots.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(400);
  // ---- 4. produit cité par une ligne du plan de nettoyage : jamais supprimé
  await page.locator('main').locator('text=Détartrant fictif 163').first().click(); await page.waitForTimeout(600);
  await top().locator('.sheet-f button', { hasText: 'Supprimer' }).first().click(); await page.waitForTimeout(400);
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(700);
  d = await db(); const msgs = (await toasts()).join(' ');
  ok('4 : produit d’hygiène cité par une ligne du plan de nettoyage : suppression refusée (« … figure dans 1 ligne(s) du plan de nettoyage : archivez-le plutôt… »), produit gardé', d.produitsHygiene.some((p) => p.id === P.ph2) && /« Détartrant fictif 163 » figure dans 1 ligne\(s\) du plan de nettoyage : archivez-le plutôt/.test(msgs), msgs);
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('.overlay').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // ---- 5. intervention de maintenance avec ses produits
  await page.click('#tab-equipements'); await page.waitForTimeout(500); await sous(/Maintenance/);
  await page.locator('button', { hasText: 'Enregistrer une intervention' }).first().click(); await page.waitForTimeout(500);
  const m = top(); const eqs = await m.locator('select[aria-label="Équipement"] option').allInnerTexts();
  ok('5 : intervention — le matériel réformé n’est pas proposé ; les autres le sont', eqs.length > 3 && !eqs.some((x) => /Pompe fictive 163/.test(x)) && eqs.some((x) => /Pompe à pistons/.test(x)), eqs);
  await m.locator('select[aria-label="Équipement"]').selectOption({ label: eqs.find((x) => /Pompe à pistons/.test(x)) });
  await m.locator('[data-maint-produit-ajouter]').click(); await page.waitForTimeout(300);
  await choisir(page, m, '[aria-label="Produit de maintenance 1"]', 'Graisse fictive 163');
  ok('5 : … produit choisi : stock affiché (2 kg), « non apte au contact alimentaire » signalé', /en stock : 2,00 kg/.test(await txt(m.locator('[data-maint-produit="0"]'))) && /non apte au contact alimentaire/.test(await txt(m.locator('[data-maint-produit="0"]'))) && /Non conforme : Graisse fictive 163 n’est pas apte au contact alimentaire, employé sur un matériel en contact avec le moût ou le vin \(Pompe à pistons\)\./ /* 0.159.0-alpha.1 : écart noté */.test(await txt(m)), await txt(m.locator('[data-maint-produits]')));
  await m.locator('input[aria-label="Quantité du produit de maintenance 1"]').fill('5'); await m.locator('input[aria-label="Lot du produit de maintenance 1"]').fill('GR-163');
  await m.locator('textarea').first().fill('Graissage fictif du presse-étoupe'); await m.locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(700);
  d = await db();
  ok('5 : … quantité au-delà du stock : refusée (« Stock insuffisant »), rien d’enregistré', !(d.maintenance || []).some((x) => (x.produits || []).length) && /Stock insuffisant/.test(await txt(top())), await txt(top().locator('[data-sheet-erreur], .champ-erreur').first()).catch(() => ''));
  await m.locator('input[aria-label="Quantité du produit de maintenance 1"]').fill('0,5'); await m.locator('.sheet-f .btn-primary').click(); await page.waitForTimeout(800);
  d = await db(); const it = (d.maintenance || []).find((x) => (x.produits || []).length); const mv = (d.mouvementsMaintenance || []).find((x) => x.interventionId);
  ok('5 : … 0,5 kg : intervention enregistrée, sortie de stock liée (0,5 kg, lot GR-163), stock 1,5 kg', !!it && it.produits[0].qty === 0.5 && it.produits[0].numLot === 'GR-163' && !!mv && mv.interventionId === it.id && mv.type === 'sortie' && mv.qty === 0.5 && it.produits[0].mouvementId === mv.id && (await page.evaluate((id) => maintStock(JSON.parse(localStorage.getItem('oenotrack-db-v2')), id), P.pm)) === 1.5, [it, mv]);
  // fiche du produit de maintenance : sortie liée non modifiable, utilisations
  await page.locator('[role=group][aria-label="Maintenance"] button', { hasText: 'Produits et consommables' }).click(); await page.waitForTimeout(500);
  ok('5 : … liste des produits : stock 1,50 kg', /1,50 kg/.test(await txt(page.locator(`[data-maint-stock="${P.pm}"]`))));
  await page.locator(`[data-maint-stock="${P.pm}"]`).click(); await page.waitForTimeout(600); const fp = top();
  ok('5 : … fiche du produit : la sortie porte « intervention » (ni Modifier ni ✕), « Utilisé dans 1 intervention(s) de maintenance » avec le matériel et le lot', (await fp.locator(`[data-maint-mouv-intervention="${mv && mv.id}"]`).count()) === 1 && (await fp.locator('[data-maint-produit-usages]').count()) === 1 && /Utilisé dans 1 intervention\(s\) de maintenance/.test(await txt(fp.locator('[data-maint-produit-usages]'))) && /Pompe à pistons/.test(await txt(fp.locator('[data-maint-produit-usages]'))) && /GR-163/.test(await txt(fp.locator('[data-maint-produit-usages]'))), await txt(fp).catch(() => ''));
  await page.screenshot({ path: SC + '/shots/t163-maintenance.png' });
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // fiche du matériel
  await sous(/Parc/); await page.locator('[data-equip-parc]').locator('text=Pompe à pistons').first().click(); await page.waitForTimeout(700);
  ok('5 : … fiche du matériel : « Produits de maintenance utilisés (1) » — produit, quantité, lot, « non apte »', (await page.locator('[data-equip-produits-maint]').count()) === 1 && /Produits de maintenance utilisés \(1\)/.test(await txt(page.locator('[data-equip-produits-maint]'))) && /Graisse fictive 163/.test(await txt(page.locator('[data-equip-produits-maint]'))) && /0,50 kg/.test(await txt(page.locator('[data-equip-produits-maint]'))) && /GR-163/.test(await txt(page.locator('[data-equip-produits-maint]'))) && /non apte/.test(await txt(page.locator('[data-equip-produits-maint]'))), (await page.locator('[data-equip-produits-maint]').count()) ? await txt(page.locator('[data-equip-produits-maint]')) : '');
  await page.keyboard.press('Escape'); await page.waitForTimeout(300); if (await page.locator('.overlay').count()) { await page.keyboard.press('Escape'); await page.waitForTimeout(300); }
  // ---- 6. mode audit : tâches encore ouvertes
  await page.click('#tab-trace'); await page.waitForTimeout(400); await sous(/Mode audit/);
  await page.locator('[data-audit-ouvrir]').first().click(); await page.waitForTimeout(900); await page.locator('[data-chapitre="plan_hygiene"]').click(); await page.waitForTimeout(600);
  const ov = page.locator('[data-audit-hygiene-ouvertes]').first(); const nOuv = await page.evaluate(() => auditHygieneOuvertes(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).taches.length);
  ok('6 : mode audit, « Plan de nettoyage et non-conformités » : tâches encore ouvertes au 09/12/2026, avec leur nombre', (await ov.count()) === 1 && nOuv > 0 && (await ov.getAttribute('data-audit-hygiene-ouvertes')) === String(nOuv) && /Tâches du plan encore ouvertes au 09\/12\/2026 : \d+ non conforme\(s\), \d+ en retard/.test(await txt(ov)) && !(await page.evaluate(() => auditHygieneOuvertes(JSON.parse(localStorage.getItem('oenotrack-db-v2'))).taches.some((x) => /Pompe fictive 163/.test(x.msg || '')))), (await ov.count()) ? await txt(ov) : '');
  await page.screenshot({ path: SC + '/shots/t163-audit.png' });
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
// ---- anglais, téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, locale: 'en-US', date: '2026-12-09T10:00:00', init: { content: "try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" } });
  const top = () => page.locator('.overlay').last();
  const P = await page.evaluate(PREP); await page.evaluate(REFORME, P.eq); await page.reload(); await page.waitForTimeout(1500);
  await page.click('#tab-hygiene'); await page.waitForTimeout(500);
  await page.locator('[data-vg="hygiene-nouvelle"]').click(); await page.waitForTimeout(600);
  await choisir(page, top(), '[aria-label="Product 1"]', '163');
  const t = await txt(top().locator('[data-hyg-lot="0"]'));
  ok('anglais (téléphone) : « Supplier lot », « Use before » sous le produit', /Supplier lot/.test(t) && /Use before/.test(t) && !/Lot du fournisseur|utiliser avant/.test(t), t);
  ok('anglais : aucune page plus large que l’écran', await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1));
  ok('aucune erreur dans la page (anglais)', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt163 : tout passe'); process.exit(ko ? 1 : 0);
