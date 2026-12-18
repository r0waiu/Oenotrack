// 0.136.0-alpha.1 : déclaration de récolte et relevés pour les vendeurs — Registres › Récolte (document expérimental), réglage
// « votre récolte », tableau A à T (valeur corrigée puis ↺, refus sous le champ), destination, produit ajouté, points à vérifier,
// impression, dépôt figé et réouverture, relevés (un, tous), relevé depuis la fiche du partenaire, document désactivé, anglais.
// Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const base = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.136.0-alpha.1-recolte.json', import.meta.url), 'utf8'));
base.utilisateurs = []; base.profils = []; base.settings.securite = { actif: false }; delete base.meta.exemple; base.entreprise = { ...(base.entreprise || {}), nom: 'Maison fictive' };
const init = { content: `if (!localStorage.getItem('t213-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(base))}); localStorage.setItem('t213-pose', '1'); }` };
const { browser, page, errors } = await open({ init, experimental: false, date: '2026-12-20T09:00:00', viewport: { width: 1400, height: 950 } });
const top = () => page.locator('.overlay').last();
const lireDb = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const decl = async () => (await lireDb()).declarationsRecolte.find((x) => x.campagne === 2026);
const ouvrir = async () => { await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('[role=tab]', { hasText: /Récolte|Harvest/ }).first().click(); await page.waitForTimeout(700); };
// 1. sous-onglet et tableau
await ouvrir();
let m = await txt(page.locator('main'));
ok('1. Registres › Récolte : bandeau expérimental, mention, Champagne, brouillon 2026', (await page.locator('[data-recolte="2026"]').count()) === 1 && (await page.locator('[data-doc-experimental]').count()) >= 1 && /VENDANGES/.test(m) && (await page.locator('[data-dr-champagne]').count()) === 1 && (await page.locator('[data-dr-statut="brouillon"]').count()) === 1, m.slice(0, 500));
ok('1. tableau : deux produits, lignes A à T', (await page.locator('[data-dr-tableau="2"]').count()) === 1 && (await page.locator('[data-dr-ligne]').count()) === 20);
const k = (await page.locator('[data-dr-colonne]').first().getAttribute('data-dr-colonne'));
ok('1. code produit 1B080M, Q corrigé (3 hL, marqué corrigé)', (await page.locator(`[data-dr-code="${k}"]`).inputValue()) === '1B080M' && (await page.locator(`[data-dr-cellule="${k}:Q"]`).getAttribute('data-dr-corrige')) === 'oui' && (await page.locator(`[data-dr-cellule="${k}:Q"]`).inputValue()) === '3');
ok('1. point à vérifier : rendement du cahier des charges', (await page.locator(`[data-dr-alerte="${k}:rk"]`).count()) === 1);
await page.screenshot({ path: `${SC}/shots/t213-recolte.png` });
// 2. corrections
await page.locator(`[data-dr-recalculer="${k}:Q"]`).click(); await page.waitForTimeout(500);
ok('2. ↺ : Q revient au calcul (0)', !((await decl()).valeurs[k] || {}).Q && (await page.locator(`[data-dr-cellule="${k}:Q"]`).inputValue()) === '0');
const cT = page.locator(`[data-dr-cellule="${k}:T"]`); await cT.fill('1,5'); await cT.press('Tab'); await page.waitForTimeout(500);
ok('2. VCI saisi : 150 L enregistrés ; point « VCI sans dépassement » signalé', ((await decl()).valeurs[k] || {}).T === 150 && (await page.locator(`[data-dr-alerte="${k}:Q"]`).count()) === 1);
await page.locator(`[data-dr-recalculer="${k}:T"]`).click(); await page.waitForTimeout(400);
await page.locator(`[data-dr-dest-ajouter="${k}:H"]`).click(); await page.waitForTimeout(400);
await top().locator('input[data-dr-dest-nom]').fill('Négoce Moûts Fictif'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('2. destination sans volume refusée sous le champ', (await top().locator('[data-champ="volL"] .champ-erreur').count()) === 1, await txt(top()));
await top().locator('input[data-dr-dest-vol]').fill('2'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
let d = await decl(); ok('2. moûts vendus (ligne H, 2 hL) ajoutés ; récolte totale recalculée', d.destinations[k].some((x) => x.ligne === 'H' && x.volL === 200) && (await page.locator('[data-dr-destinations="2"]').count()) === 1);
await page.locator('[data-dr-ajouter-produit]').click(); await page.waitForTimeout(300);
await top().locator('select[aria-label="Couleur du produit"]').selectOption('rouge'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
ok('2. produit ajouté (sans appellation, rouge) : point « ni récolte ni motif »', (await page.locator('[data-dr-tableau="3"]').count()) === 1 && (await page.locator('[data-dr-alerte="_|rouge:vide"]').count()) === 1);
await page.locator('select[data-dr-motif="_|rouge"]').selectOption('climat'); await page.waitForTimeout(400);
ok('2. motif d’absence choisi : point levé', (await page.locator('[data-dr-alerte="_|rouge:vide"]').count()) === 0);
// 3. impression, dépôt, réouverture
await page.locator('[data-dr-imprimer]').click(); await page.waitForTimeout(600);
let r = await txt(top());
ok('3. impression : filigrane, lignes, destinations, sites', (await top().locator('[data-dr-rapport]').count()) === 1 && (await top().locator('.doc-exp-filigrane').count()) >= 1 && /Négoce Moûts Fictif/.test(r) && /Répartition des volumes dans les sites/.test(r), r.slice(0, 500));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await page.locator('[data-dr-deposer]').click(); await page.waitForTimeout(300); await top().locator('input[data-dr-reference]').fill('VEND-FICTIF-2026'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(600);
d = await decl(); ok('3. déposée : figée, plus de champ modifiable', d.statut === 'deposee' && d.reference === 'VEND-FICTIF-2026' && (await page.locator(`[data-dr-code="${k}"]`).count()) === 0 && (await page.locator('[data-dr-statut="deposee"]').count()) === 1);
await page.locator('[data-dr-rouvrir]').click(); await page.waitForTimeout(300); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('3. réouverture sans motif refusée sous le champ', (await top().locator('[data-champ="motif"] .champ-erreur').count()) === 1);
await top().locator('textarea[data-dr-motif-reouverture]').fill('Superficie corrigée'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
d = await decl(); ok('3. rouverte : brouillon, historique', d.statut === 'brouillon' && d.historique.length === 1 && (await page.locator('[data-dr-historique]').count()) === 1);
// 4. relevés
ok('4. relevés : trois vendeurs (Lefèvre, l’exploitation, absent)', (await page.locator('[data-dr-releves="3"]').count()) === 1 && !/Lefèvre/.test(await txt(page.locator('[data-dr-releves]'))));
await page.locator('[data-dr-releves-imprimer]').click(); await page.waitForTimeout(600);
r = await txt(top());
ok('4. tous les relevés : une page par vendeur, ligne I pour l’associé, destinataire', (await top().locator('[data-dr-releve]').count()) === 3 && /cave coopérative \(ligne I\)/.test(r) && /Maison fictive/.test(r), r.slice(0, 600));
await page.screenshot({ path: `${SC}/shots/t213-releves.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 5. réglage « votre récolte »
await page.locator('[data-dr-propres] summary').click(); await page.waitForTimeout(200);
const mar = base.apporteurs.find((a) => a.nom === 'EARL Marchand').id; await page.locator(`[data-dr-propre="${mar}"]`).click(); await page.waitForTimeout(600);
ok('5. EARL Marchand coché comme l’exploitation : retiré des relevés', (await lireDb()).settings.recolte.propres.includes(mar) && (await page.locator('[data-dr-releves="2"]').count()) === 1);
await page.locator(`[data-dr-propre="${mar}"]`).click(); await page.waitForTimeout(500);
// 6. fiche du partenaire
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="apporteurs"]').first().click(); await page.waitForTimeout(500);
await page.locator('tr', { hasText: 'EARL Marchand' }).first().click(); await page.waitForTimeout(500);
ok('6. fiche d’EARL Marchand : bouton du relevé 2026', (await top().locator(`[data-dr-releve-lien="${mar}"]`).count()) === 1);
await top().locator(`[data-dr-releve-lien="${mar}"] button`).click(); await page.waitForTimeout(600);
ok('6. relevé d’EARL Marchand : 8 000 kg', (await top().locator('[data-dr-releve]').count()) === 1 && /8 000/.test(await txt(top())));
await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 7. anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
await ouvrir();
m = await txt(page.locator('main'));
ok('7. anglais : écran traduit', /harvest declaration/i.test(m) && /Statements for your sellers/.test(m) && !/Récolte 🧪/.test(m) && !/Déclaration de récolte|Relevés pour vos vendeurs|Récolte totale|Volume en vinification/.test(m), m.slice(0, 800));
// 8. document désactivé : sous-onglet absent
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.experimental.declarationRecolte = false; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); localStorage.setItem('oenotrack-langue', 'fr'); }); await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-registres'); await page.waitForTimeout(400);
ok('8. document désactivé : pas de sous-onglet Récolte', (await page.locator('[role=tab]', { hasText: 'Récolte' }).count()) === 0);
ok('aucune erreur de la page', !errors.length, errors);
await browser.close();
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
