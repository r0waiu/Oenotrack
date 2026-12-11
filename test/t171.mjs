// 0.99.0-alpha.1 (audit des opérations, lot 3) : la même opération dans plusieurs contenants, dans le formulaire unique — sélection de
// la Cuverie → sulfitage (quantités à la même dose, « même quantité », quantité retouchée, total), validation (une opération par
// contenant, saisie groupée), « ✎ Détail » (valeur propre, « ↺ »), « Corriger le groupe » (ligne retirée), « ＋ Opération » → traitement
// par le froid avec « ＋ Autre contenant » (température propre), sortie refusée sous la ligne, groupe planifié puis validé, inventaire
// de cave (seuls les écarts), bandeau supérieur jamais coupé, anglais au téléphone. Données fictives.
import { open, pick } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (page) => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const valider = async (f) => { await f.locator('.sheet-f .btn-primary').last().click(); };
const fermer = async (page) => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i += 1) { const c = page.locator('[data-cfm-ok]'); if (await c.count()) await c.first().click(); else await page.keyboard.press('Escape'); await page.waitForTimeout(350); } };
const ouvrirOp = async (page, id) => { await page.click('#tab-ops'); await page.waitForTimeout(500); await page.locator(`[data-nouvelle-op-panneau] [data-op-choix="${id}"]`).first().click(); await page.waitForTimeout(700); };
const intrant = async (page, f, nomRe, qte) => { await f.locator('button', { hasText: 'Ajouter un intrant' }).click(); await page.waitForTimeout(250); const l = f.locator('[data-ligne-intrant="0"]'); await pick(page, l.locator('input[aria-label="Fournisseur"]'), 'En stock', 'En stock'); await page.waitForTimeout(250);
  await pick(page, l.locator('input[aria-label="Produit"]'), nomRe, nomRe); await page.waitForTimeout(250); await l.locator('input[aria-label="Quantité, intrant 1"]').fill(qte); await page.waitForTimeout(400); };
const occupes = (page) => page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const R = replay(d); return d.contenants.filter((c) => c.siteId === 'site1' && c.statut !== 'archive' && Object.values(R.portions).filter((p) => p.contenantId === c.id && p.vol > 0.5).length === 1 && (R.contVol[c.id] || 0) > 300).map((c) => ({ id: c.id, nom: c.nom, vol: R.contVol[c.id], portionId: Object.values(R.portions).find((p) => p.contenantId === c.id && p.vol > 0.5).id })); });
// la première proposition après la saisie du nom (en anglais, le nom affiché du contenant est traduit)
const choisirPortion = async (page, input, nom) => { await input.click(); await input.fill(nom); await page.waitForTimeout(200); await input.locator('xpath=..').locator('[role=option]').first().click(); await page.waitForTimeout(300); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1300 } });
  const ov = () => page.locator('.overlay').last();
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('.sitebtn', { hasText: 'Cuverie d’Épernay' }).click(); await page.waitForTimeout(400);
  await page.locator('[role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(300);
  const C = await occupes(page); ok('contenants occupés par un seul lot (au moins cinq à Épernay)', C.length >= 5, C.length);
  const [c1, c2, c3, c4, c5] = C;
  // 1. sélection → sulfitage : le formulaire de l'opération, premier contenant puis « autres contenants »
  await page.locator('button', { hasText: '☑ Sélection multiple' }).click(); await page.waitForTimeout(300);
  for (const c of [c1, c2, c3]) { await page.locator('.pitem', { hasText: c.nom }).first().click(); await page.waitForTimeout(200); }
  await page.locator('[data-selbar] button', { hasText: 'Sulfitage' }).click(); await page.waitForTimeout(800);
  let f = ov();
  ok('1 : la sélection ouvre le formulaire de l’opération (« Nouvelle opération — Sulfitage »), deux autres contenants, « ✓ Valider (3) »', /Nouvelle opération — Sulfitage/.test(await txt(f)) && (await f.locator('[data-op-autre]').count()) === 2 && /Valider \(3\)/.test(await txt(f.locator('.sheet-f'))) && (await f.locator('[data-groupe-lignes]').count()) === 0, (await txt(f)).slice(0, 300));
  await intrant(page, f, 'Métabisulfite', '30');
  const qte = (i) => f.locator(`[data-op-autre-qte="${i}:0"]`).inputValue();
  const attendu = (c) => { const q = (30 * c.vol) / c1.vol; return String(q >= 10 ? Math.round(q) : Math.round(q * 10) / 10).replace('.', ','); };
  ok('1 : quantités des autres contenants à la même dose (au prorata du volume)', (await qte(0)) === attendu(c2) && (await qte(1)) === attendu(c3), [await qte(0), attendu(c2), await qte(1), attendu(c3)]);
  ok('1 : dose affichée sous chaque quantité, total des trois contenants', (await f.locator('[data-op-autre-dose="0:0"]').count()) === 1 && /Total/.test(await txt(f.locator('[data-op-autres-table] tfoot'))), await txt(f.locator('[data-op-autres-table]')));
  await f.locator('[data-op-repart]').selectOption('qte'); await page.waitForTimeout(300);
  ok('1 : « même quantité » → 30 dans chaque contenant', (await qte(0)) === '30' && (await qte(1)) === '30', [await qte(0), await qte(1)]);
  await f.locator('[data-op-repart]').selectOption('dose'); await page.waitForTimeout(300);
  await f.locator('[data-op-autre-qte="1:0"]').fill('50'); await page.waitForTimeout(400);
  ok('1 : quantité retouchée sur une ligne : gardée, l’autre suit toujours la dose', (await qte(1)) === '50' && (await qte(0)) === attendu(c2));
  ok('1 : « 3 opérations seront enregistrées », aucun tableau de l’ancienne saisie groupée', (await f.locator('[data-op-multi-resume="3"]').count()) === 1);
  await page.screenshot({ path: SC + '/shots/t171-1-sulfitage.png' });
  // 2. détail d'un contenant : valeur propre, puis « ↺ »
  await f.locator('[data-op-autre-detail="0"]').click(); await page.waitForTimeout(700);
  let g = ov();
  ok('2 : « ✎ Détail » ouvre les valeurs propres du contenant (fiche empilée, « ✓ Appliquer à ce contenant »)', /Valeurs propres —/.test(await txt(g)) && new RegExp(c2.nom).test(await txt(g.locator('.sheet-h, h2').first())) && /Appliquer à ce contenant/.test(await txt(g.locator('.sheet-f'))) && (await g.locator('[data-op-autres]').count()) === 0, (await txt(g)).slice(0, 200));
  await g.locator('[data-champ="motif"] input').fill('Sulfitage de rattrapage'); await page.waitForTimeout(200);
  await valider(g); await page.waitForTimeout(600); f = ov();
  ok('2 : valeur propre notée sur la ligne (« 1 valeur(s) propre(s) »), « ↺ » proposé', (await f.locator('[data-op-autre-propres="1"]').count()) === 1 && (await f.locator('[data-op-autre-reprendre="0"]').count()) === 1, await txt(f.locator('[data-op-autres-table]')));
  // 3. validation : une opération par contenant, réunies
  await valider(f); await page.waitForTimeout(900);
  let d = await db(page); const dern = (n) => d.ops.slice().sort((a, b) => a.seq - b.seq).slice(-n);
  let G = dern(3);
  ok('3 : trois opérations « sulfitage », une par contenant, réunies en saisie groupée (action op:sulfitage)', G.every((o) => o.type === 'intrant' && o.sousType === 'sulfitage' && o.groupe && o.groupe.action === 'op:sulfitage') && new Set(G.map((o) => o.groupe.id)).size === 1 && G.map((o) => o.portionId).join() === [c1, c2, c3].map((c) => c.portionId).join() && (await page.locator('.overlay').count()) === 0, G.map((o) => [o.type, o.sousType, o.groupe, o.portionId]));
  ok('3 : quantités enregistrées (30, dose, 50) et objet propre du deuxième contenant', G[0].lignes[0].qty === 30 && String(G[1].lignes[0].qty).replace('.', ',') === attendu(c2) && G[2].lignes[0].qty === 50 && G[1].motif === 'Sulfitage de rattrapage' && G[0].motif !== 'Sulfitage de rattrapage', G.map((o) => [o.lignes, o.motif]));
  ok('3 : sélection terminée après la validation', (await page.locator('[data-selbar]').count()) === 0);
  const gid = G[0].groupe.id;
  // 4. corriger le groupe : formulaire de l'opération avec ses lignes ; une ligne retirée
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  const lg = page.locator(`main tr[data-journal-groupe="${gid}"]`);
  ok('4 : journal — une ligne pour le groupe, « ✎ Corriger le groupe »', (await lg.count()) === 1 && (await lg.locator(`[data-groupe-corriger="${gid}"]`).count()) === 1);
  await lg.locator(`[data-groupe-corriger="${gid}"]`).click(); await page.waitForTimeout(800); f = ov();
  ok('4 : « Corriger la saisie groupée — Sulfitage » : le formulaire de l’opération, deux autres contenants, quantités enregistrées', /Corriger la saisie groupée — Sulfitage/.test(await txt(f)) && (await f.locator('[data-op-autre]').count()) === 2 && (await f.locator('[data-op-autre-qte="1:0"]').inputValue()) === '50' && (await f.locator('[data-op-autre-qte="0:0"]').inputValue()) === attendu(c2) && (await f.locator('[data-op-autre-propres="1"]').count()) === 1, (await txt(f)).slice(0, 400));
  await f.locator('[data-op-autre-retirer="1"]').click(); await page.waitForTimeout(300);
  await valider(f); await page.waitForTimeout(900); d = await db(page);
  const G2 = d.ops.filter((o) => o.groupe && o.groupe.id === gid);
  ok('4 : ligne retirée → deux opérations dans le groupe, la troisième supprimée, identifiants gardés', G2.length === 2 && G2.every((o) => G.some((x) => x.id === o.id)) && !d.ops.some((o) => o.id === G[2].id), G2.map((o) => o.id));
  // 5. « ＋ Opération » → traitement par le froid, « ＋ Autre contenant », température propre
  await ouvrirOp(page, 'froid'); f = ov();
  await choisirPortion(page, f.locator('[data-champ="portionId"] input').first(), c4.nom);
  ok('5 : « ＋ Opération » → froid : « ＋ Autre contenant » proposé, aide tant qu’il n’y en a pas', (await f.locator('[data-op-autre-ajouter]').count()) === 1 && (await f.locator('[data-op-autres-aide]').count()) === 1 && (await f.locator('[data-op-autre]').count()) === 0);
  await f.locator('[data-champ="tempC"] input').fill('-4'); await page.waitForTimeout(200);
  await f.locator('[data-op-autre-ajouter]').click(); await page.waitForTimeout(300);
  await choisirPortion(page, f.locator('[data-op-autre="0"] input').first(), c5.nom);
  ok('5 : la ligne reprend la température commune (repère « -4 »), champ vide', (await f.locator('[data-op-autre-val="0:tempC"]').getAttribute('placeholder')) === '-4' && (await f.locator('[data-op-autre-val="0:tempC"]').inputValue()) === '');
  await f.locator('[data-op-autre-val="0:tempC"]').fill('-2'); await page.waitForTimeout(300);
  await valider(f); await page.waitForTimeout(900); d = await db(page); G = d.ops.slice().sort((a, b) => a.seq - b.seq).slice(-2);
  ok('5 : deux opérations « froid », réunies (action multi:froid), températures −4 et −2', G.every((o) => o.type === 'froid' && o.groupe && o.groupe.action === 'multi:froid') && G[0].groupe.id === G[1].groupe.id && G[0].tempC === -4 && G[1].tempC === -2 && G[0].portionId === c4.portionId && G[1].portionId === c5.portionId, G.map((o) => [o.type, o.groupe, o.tempC]));
  // 6. sortie : volume au-delà du stock d'un autre contenant → refus sur sa ligne, rien d'enregistré
  const nAvant = d.ops.length;
  await ouvrirOp(page, 'sortie'); f = ov();
  await choisirPortion(page, f.locator('[data-champ="portionId"] input').first(), c4.nom);
  await f.locator('[data-champ="volL"] input').first().fill('1'); await page.waitForTimeout(200);
  await f.locator('[data-op-autre-ajouter]').click(); await page.waitForTimeout(300);
  await choisirPortion(page, f.locator('[data-op-autre="0"] input').first(), c5.nom);
  await f.locator('[data-op-autre-val="0:volL"]').fill('9999'); await page.waitForTimeout(300);
  await valider(f); await page.waitForTimeout(700); d = await db(page);
  ok('6 : sortie au-delà du stock du deuxième contenant → refus qui nomme le contenant, rien d’enregistré', d.ops.length === nAvant && (await page.locator('.overlay').count()) >= 1 && new RegExp(c5.nom).test(await txt(ov())) && /Volume supérieur au stock/.test(await txt(ov())), (await txt(ov())).slice(-500));
  ok('6 : … la ligne refusée est marquée (« à compléter »)', (await ov().locator('[data-op-autre-erreur="0"]').count()) === 1);
  await fermer(page);
  // 7. groupe planifié depuis le formulaire, puis validé en groupe
  await ouvrirOp(page, 'batonnage'); f = ov();
  await choisirPortion(page, f.locator('[data-champ="portionId"] input').first(), c1.nom);
  await f.locator('[data-op-autre-ajouter]').click(); await page.waitForTimeout(300);
  await choisirPortion(page, f.locator('[data-op-autre="0"] input').first(), c2.nom);
  await f.locator('.sheet-f button', { hasText: 'Planifier' }).click(); await page.waitForTimeout(900); d = await db(page);
  const PV = (d.previsions || []).filter((p) => p.groupe && p.statut === 'prevue' && (p.f || {}).sousType === 'batonnage');
  ok('7 : « 📋 Planifier » → deux opérations à réaliser réunies en un groupe (aucun « autre contenant » gardé dans la première)', PV.length === 2 && PV[0].groupe.id === PV[1].groupe.id && !PV.some((p) => Array.isArray(p.f.multi)) && PV[0].f.portionId === c1.portionId && PV[1].f.portionId === c2.portionId, PV.map((p) => [p.groupe, p.f.portionId, Object.keys(p.f)]));
  await fermer(page);
  await page.click('#tab-previsions'); await page.waitForTimeout(600);
  const gp = PV.length ? PV[0].groupe.id : ''; await page.locator(`[data-groupe-valider="${gp}"]`).first().click(); await page.waitForTimeout(800); f = ov();
  ok('7 : « ✓ Valider le groupe… » ouvre le formulaire de l’opération avec son autre contenant', /À réaliser — Bâtonnage/.test(await txt(f)) && (await f.locator('[data-op-autre]').count()) === 1 && /Valider \(2\)/.test(await txt(f.locator('.sheet-f'))), (await txt(f)).slice(0, 300));
  await valider(f); await page.waitForTimeout(900); d = await db(page);
  const OB = d.ops.filter((o) => o.sousType === 'batonnage' && o.groupe && o.groupe.id === gp);
  ok('7 : deux bâtonnages enregistrés dans le groupe, opérations à réaliser passées « réalisées »', OB.length === 2 && (d.previsions || []).filter((p) => p.groupe && p.groupe.id === gp).every((p) => p.statut === 'realisee'), [OB.length, (d.previsions || []).filter((p) => p.groupe && p.groupe.id === gp).map((p) => p.statut)]);
  // 8. inventaire de cave : seuls les écarts deviennent des jaugeages
  await page.click('#tab-cuverie'); await page.waitForTimeout(500);
  await page.locator('[data-inventaire-ouvrir]').click(); await page.waitForTimeout(700); f = ov();
  const nInv = Number(await f.locator('[data-inventaire]').getAttribute('data-inventaire'));
  ok('8 : « 📋 Inventaire » — les contenants du site qui contiennent du vin, volume attendu, rien à enregistrer au départ', nInv >= 5 && (await f.locator(`[data-inventaire-ligne="${c1.id}"]`).count()) === 1 && /Enregistrer les écarts \(0\)/.test(await txt(f.locator('.sheet-f'))), nInv);
  const hl = (l) => String(Math.round(l) / 100).replace('.', ',');
  await f.locator(`[data-inventaire-mesure="${c1.id}"]`).fill(hl(c1.vol)); await f.locator(`[data-inventaire-mesure="${c4.id}"]`).fill(hl(c4.vol - 30)); await f.locator(`[data-inventaire-mesure="${c5.id}"]`).fill(hl(c5.vol + 20)); await page.waitForTimeout(400);
  ok('8 : « conforme » sans écart, écarts − 0,30 hL et + 0,20 hL, « 3 contenant(s) mesuré(s) … 2 écart(s) »', /conforme/.test(await txt(f.locator(`[data-inventaire-ecart="${c1.id}"]`))) && /0,30 hL/.test(await txt(f.locator(`[data-inventaire-ecart="${c4.id}"]`))) && /0,20 hL/.test(await txt(f.locator(`[data-inventaire-ecart="${c5.id}"]`))) && /3 contenant\(s\) mesuré\(s\)/.test(await txt(f.locator('[data-inventaire-bilan]'))) && /2 écart\(s\)/.test(await txt(f.locator('[data-inventaire-bilan]'))) && /Enregistrer les écarts \(2\)/.test(await txt(f.locator('.sheet-f'))), await txt(f.locator('[data-inventaire-bilan]')));
  await page.screenshot({ path: SC + '/shots/t171-8-inventaire.png' });
  const nOps = d.ops.length; await valider(f); await page.waitForTimeout(900); d = await db(page);
  const J = d.ops.slice().sort((a, b) => a.seq - b.seq).slice(-2);
  ok('8 : deux jaugeages seulement (le contenant conforme n’en reçoit pas), réunis « Inventaire de cave », volumes recalés', d.ops.length === nOps + 2 && J.every((o) => o.type === 'jaugeage' && o.groupe && o.groupe.inventaire && o.inventaire) && Math.round(J[0].volMesure) === Math.round(c4.vol - 30) && Math.round(J[1].volMesure) === Math.round(c5.vol + 20) && /Inventaire de cave/.test(J[0].notes), J.map((o) => [o.type, o.volMesure, o.groupe, o.inventaire]));
  await page.click('#tab-ops'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('8 : journal — ligne du groupe « Inventaire de cave »', J.length === 2 && /Inventaire de cave/.test(await txt(page.locator(`main tr[data-journal-groupe="${J[0].groupe.id}"]`))), J.length ? await txt(page.locator(`main tr[data-journal-groupe="${J[0].groupe.id}"]`)).catch(() => '') : '');
  // 9. bandeau supérieur : jamais coupé à droite, même avec un long libellé (passe à la ligne)
  await page.evaluate(() => { const c = document.querySelector('.hdr-vif'); if (c) { const s = document.createElement('span'); s.className = 'chip'; s.style.whiteSpace = 'nowrap'; s.textContent = 'Google Drive · envoi en cours vers le dossier partagé de l’exploitation fictive'; c.appendChild(s); } });
  let hOk = true; const H = [];
  for (const w of [1025, 1180, 1367, 1440, 1600]) { await page.setViewportSize({ width: w, height: 900 }); await page.waitForTimeout(250);
    const m = await page.evaluate(() => { const tb = document.querySelector('.topbar'); const r = tb.getBoundingClientRect(); const els = [...tb.querySelectorAll('.hdr-camp > *, .hdr-vif > *, .brand-logo')].filter((e) => e.getBoundingClientRect().width > 0); return { vw: window.innerWidth, doc: document.documentElement.scrollWidth, tbR: r.right, maxR: Math.max(...els.map((e) => e.getBoundingClientRect().right)) }; });
    H.push(m); if (m.doc > m.vw || m.maxR > m.tbR + 1) hOk = false; }
  ok('9 : bandeau supérieur — aucun élément au-delà du bord droit ni défilement horizontal de 1 025 à 1 600 px, long libellé compris', hOk, H);
  ok('aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
{ // anglais au téléphone
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* */ } } });
  const ov = () => page.locator('.overlay').last();
  const C = await occupes(page);
  await ouvrirOp(page, 'froid'); let f = ov();
  await choisirPortion(page, f.locator('[data-champ="portionId"] input').first(), C[0].nom);
  await f.locator('[data-op-autre-ajouter]').click(); await page.waitForTimeout(300);
  await choisirPortion(page, f.locator('[data-op-autre="0"] input').first(), C[1].nom);
  const t = await txt(f.locator('[data-op-autres]')); const tf = await txt(f.locator('.sheet-f'));
  ok('10 : anglais au téléphone — « Other vessels (1) », « ＋ Other vessel », « ✎ Details », aucun mot français', /Other vessels \(1\)/i.test(t) && /Other vessel/i.test(t) && /Detail/i.test(t) && !/Autre contenant|Autres contenants|Détail|contenant par contenant|Température|enregistrée/i.test(t), t.slice(0, 700));
  ok('10 : … « 2 operations will be recorded », page sans défilement horizontal', /2 operations will be (recorded|saved)/i.test(await txt(f)) && (await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)), (await txt(f)).slice(-600) + tf);
  await page.screenshot({ path: SC + '/shots/t171-10-anglais.png' });
  await fermer(page);
  ok('anglais : aucune erreur de script', errors.length === 0, errors);
  await browser.close();
}
console.log(ko ? `t171 : ${ko} ÉCHEC(S)` : 't171 : TOUT PASSE'); process.exit(ko ? 1 : 0);
