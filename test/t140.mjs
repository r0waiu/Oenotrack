// 0.74.0-alpha.5 : saisies groupées regroupées sur une ligne repliable du journal des opérations et de « À réaliser & fiches » —
// ligne du groupe (nombre d'opérations, contenants), « ▸ » qui déplie les opérations en retrait (chacune garde « Modifier »), filtre
// « 1 sur 3 », « ⋯ » (récapitulatif, annuler le groupe), « ✎ Corriger le groupe », bascule « Grouper / Détailler » retenue sur
// l'appareil, opérations planifiées en groupe, téléphone, anglais
import { open } from './ui.mjs';
let ko = 0; const ok = (name, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗', name, x !== undefined ? `→ ${String(x).replace(/\s+/g, ' ').slice(0, 220)}` : ''); };
const ov = (page) => page.locator('.overlay').last();
const txt = async (l) => ((await l.count()) ? (await l.first().innerText()).replace(/\s+/g, ' ') : '');
const DATE = '2026-11-20';
// un relevé groupé sur trois contenants remplis (grp-t140) et deux opérations à réaliser en groupe (grp-p140)
const preparer = async (page) => {
  const r = await page.evaluate((date) => {
    const b = JSON.parse(localStorage.getItem('oenotrack-db-v2'));
    const R = getR(b, date); const ports = Object.values(R.portions).filter((p) => p.vol > 100).sort((x, y) => (x.contenantId < y.contenantId ? -1 : 1)).slice(0, 3);
    const lignes = ports.map((p, i) => ({ spec: { type: 'suivi', date, portionId: p.id, lignes: [], prepUses: [], motif: 'Contrôle t140', densite: 0.993 + i / 1000, tempC: 15 + i, operateurs: [], groupe: { action: 'suivi' } }, titre: p.contenantId }));
    const a = opsGroupeEnregistrer(b, 'grp-t140', lignes, [], {});
    const items = ports.slice(0, 2).map((p) => ({ type: 'suivi', date: '2026-11-25', f: { type: 'suivi', date: '2026-11-25', portionId: p.id, lignes: [], prepUses: [], motif: 'Prévu t140', densite: '', tempC: '', operateurs: [] }, resume: 'Relevé prévu t140', groupe: { action: 'suivi' } }));
    const pr = previsionsGroupeEnregistrer(b, 'grp-p140', items, []);
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(b)); return { ok: a.ok && pr.ok, msg: [a.msg, pr.msg].join(' '), conts: ports.map((p) => p.contenantId), noms: ports.map((p) => (b.contenants.find((c) => c.id === p.contenantId) || {}).nom) };
  }, DATE);
  await page.reload(); await page.waitForTimeout(1200); return r;
};
const journal = async (page) => { await page.click('#tab-ops'); await page.waitForTimeout(500); await page.keyboard.press('Escape'); await page.waitForTimeout(200); };
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-21T10:00:00' });
  const prep = await preparer(page);
  ok('préparation : relevé groupé sur 3 contenants et 2 opérations à réaliser en groupe', prep.ok, prep.msg);
  await journal(page);
  const g = page.locator('main tr[data-journal-groupe="grp-t140"]');
  ok('journal : une seule ligne pour le groupe, « 3 opérations », les trois contenants, aucune opération dépliée', (await g.count()) === 1 && /3 opérations/.test(await txt(g)) && /3 opération\(s\) · 3 contenant\(s\)/.test(await txt(g)) && (await page.locator('main [data-groupe-membre="grp-t140"]').count()) === 0, await txt(g));
  ok('… pastille « ⛓ groupe (3) » et actions du groupe sur la ligne', (await g.locator('[data-groupe="grp-t140"]').count()) === 1 && (await g.locator('[data-groupe-corriger="grp-t140"]').count()) === 1 && (await g.locator('[data-groupe-menu="grp-t140"]').count()) === 1);
  const dep = g.locator('[data-groupe-deplier="grp-t140"]');
  ok('… bouton « ▸ » replié (aria-expanded=false, nom accessible)', (await dep.getAttribute('aria-expanded')) === 'false' && /Déplier — /.test(await dep.getAttribute('aria-label')));
  await dep.click(); await page.waitForTimeout(300);
  const membres = page.locator('main tr[data-groupe-membre="grp-t140"]');
  ok('« ▸ » : les trois opérations dépliées sous la ligne, en retrait, chacune avec « Modifier » et sans pastille « groupe »', (await membres.count()) === 3 && (await dep.getAttribute('aria-expanded')) === 'true' && (await membres.locator('button', { hasText: 'Modifier' }).count()) === 3 && (await membres.locator('[data-groupe]').count()) === 0 && (await membres.locator('td.journal-retrait').count()) === 3);
  const pos = await page.evaluate(() => { const tr = [...document.querySelectorAll('main tbody tr')]; const i = tr.findIndex((x) => x.dataset.journalGroupe === 'grp-t140'); return tr.slice(i + 1, i + 4).every((x) => x.dataset.groupeMembre === 'grp-t140'); });
  ok('… juste sous la ligne du groupe', pos);
  await membres.first().locator('button', { hasText: 'Modifier' }).click(); await page.waitForTimeout(500);
  ok('… « Modifier » d’une opération dépliée ouvre son formulaire', /Relevé|Suivi|densité/i.test(await txt(ov(page))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // filtre : la ligne reste avec les opérations retenues
  await page.locator('main input[aria-label="Rechercher"]').fill(prep.noms[0]); await page.waitForTimeout(400);
  ok('filtre : la ligne du groupe reste, « 1 sur 3 opérations », une seule opération dépliée', /1 sur 3 opérations/.test(await txt(g)) && (await membres.count()) === 1, await txt(g));
  await page.locator('main input[aria-label="Rechercher"]').fill(''); await page.waitForTimeout(300);
  // « ⋯ » : récapitulatif
  await g.locator('[data-groupe-menu="grp-t140"]').click(); await page.waitForTimeout(200);
  await page.locator('[data-groupe-recap="grp-t140"]').click(); await page.waitForTimeout(500);
  ok('« ⋯ › Récapitulatif du groupe » ouvre la fenêtre du groupe', /Saisie groupée/.test(await txt(ov(page))) && /3 opération\(s\) · 3 contenant\(s\)/.test(await txt(ov(page))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  await g.locator('[data-groupe-corriger="grp-t140"]').click(); await page.waitForTimeout(600);
  ok('« ✎ Corriger le groupe » ouvre la saisie groupée en correction', /Corriger la saisie groupée/.test(await txt(ov(page))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // bascule « Détailler », retenue sur l'appareil
  await page.locator('[data-journal-vue-choix="detail"]').click(); await page.waitForTimeout(300);
  ok('« ☰ Détailler » : plus de ligne de groupe, une ligne par opération avec sa pastille', (await page.locator('main [data-journal-groupe]').count()) === 0 && (await page.locator('main tbody [data-groupe="grp-t140"]').count()) === 3 && (await page.locator('[data-journal-vue-choix="detail"]').getAttribute('aria-pressed')) === 'true');
  await page.reload(); await page.waitForTimeout(1200); await journal(page);
  ok('… choix retenu sur l’appareil après rechargement (oenotrack-journal-vue)', (await page.evaluate(() => localStorage.getItem('oenotrack-journal-vue'))) === 'detail' && (await page.locator('main [data-journal-groupe]').count()) === 0);
  await page.locator('[data-journal-vue-choix="groupe"]').click(); await page.waitForTimeout(300);
  ok('… « ⛓ Grouper » : ligne du groupe revenue, réglage par défaut (clé retirée)', (await g.count()) === 1 && (await page.evaluate(() => localStorage.getItem('oenotrack-journal-vue'))) === null);
  // « À réaliser » : opérations planifiées en groupe
  await page.click('#tab-previsions'); await page.waitForTimeout(600);
  const gp = page.locator('main tr[data-journal-groupe="grp-p140"]');
  ok('À réaliser : une ligne pour le groupe planifié, « 2 opérations », « ✓ Valider le groupe… »', (await gp.count()) === 1 && /2 opérations/.test(await txt(gp)) && (await gp.locator('[data-groupe-valider="grp-p140"]').count()) === 1 && (await page.locator('main [data-groupe-membre="grp-p140"]').count()) === 0, await txt(gp));
  await gp.locator('[data-groupe-choisir="grp-p140"]').check(); await page.waitForTimeout(200);
  ok('… case du groupe : les deux opérations sélectionnées', /\(2\)/.test(await txt(page.locator('main button', { hasText: 'Fiche(s) pour la sélection' }))));
  await gp.locator('[data-groupe-deplier="grp-p140"]').click(); await page.waitForTimeout(300);
  ok('… « ▸ » : les deux opérations dépliées, chacune avec « ✓ Valider… »', (await page.locator('main tr[data-groupe-membre="grp-p140"]').count()) === 2 && (await page.locator('main tr[data-groupe-membre="grp-p140"] button', { hasText: '✓ Valider…' }).count()) === 2);
  await gp.locator('[data-groupe-valider="grp-p140"]').click(); await page.waitForTimeout(600);
  ok('… « ✓ Valider le groupe… » ouvre le formulaire de l’opération avec son autre contenant (0.99.0-alpha.1)', /À réaliser — /.test(await txt(ov(page))) && (await ov(page).locator('[data-op-autre]').count()) === 1 && /Valider \(2\)/.test(await txt(ov(page).locator('.sheet-f'))));
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  // « ⋯ › Annuler le groupe… »
  await journal(page);
  await g.locator('[data-groupe-menu="grp-t140"]').click(); await page.waitForTimeout(200);
  await page.locator('[data-groupe-annuler="grp-t140"]').click(); await page.waitForTimeout(400);
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(600);
  const reste = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.filter((o) => o.groupe && o.groupe.id === 'grp-t140').length);
  ok('« ⋯ › Annuler le groupe… » (confirmé) : les trois opérations supprimées, plus de ligne', reste === 0 && (await g.count()) === 0, reste);
  console.log('ERREURS', errors.length ? errors : 'aucune'); if (errors.length) ko++;
  await browser.close();
}
// téléphone : cartes
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true, date: '2026-11-21T10:00:00' });
  await preparer(page); await journal(page);
  const c = page.locator('main .card[data-journal-groupe="grp-t140"]');
  ok('téléphone : une carte pour le groupe (« 3 opérations · 3 contenant(s) »)', (await c.count()) === 1 && /3 opérations · 3 contenant\(s\)/.test(await txt(c)), await txt(c));
  await c.locator('[data-groupe-deplier="grp-t140"]').click(); await page.waitForTimeout(300);
  ok('… « ▸ » : trois cartes en retrait', (await page.locator('main .card[data-groupe-membre="grp-t140"]').count()) === 3);
  const large = await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);
  ok('… aucune largeur au-delà de l’écran', large);
  console.log('ERREURS', errors.length ? errors : 'aucune'); if (errors.length) ko++;
  await browser.close();
}
// anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 }, date: '2026-11-21T10:00:00' });
  await preparer(page);
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1200);
  await journal(page);
  const g = page.locator('main tr[data-journal-groupe="grp-t140"]');
  ok('anglais : « 3 operations », « 3 operation(s) · 3 vessel(s) », « ⛓ Group / ☰ Detail », « Correct the group »', /3 operations/.test(await txt(g)) && /3 operation\(s\) · 3 vessel\(s\)/.test(await txt(g)) && /Group/.test(await txt(page.locator('[data-journal-vue-choix="groupe"]'))) && /Detail/.test(await txt(page.locator('[data-journal-vue-choix="detail"]'))) && /Correct the group/.test(await txt(g)), await txt(g));
  ok('… bouton « ▸ » : nom accessible traduit', /^Expand — /.test(await g.locator('[data-groupe-deplier="grp-t140"]').getAttribute('aria-label')));
  console.log('ERREURS', errors.length ? errors : 'aucune'); if (errors.length) ko++;
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t140)'); process.exit(ko ? 1 : 0);
