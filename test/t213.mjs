// 0.136.0-alpha.1 : déclaration de récolte et relevés pour les vendeurs — Registres › Récolte (document expérimental), réglage
// « votre récolte », tableau A à T (valeur corrigée puis ↺, refus sous le champ), destination, produit ajouté, points à vérifier,
// impression, dépôt figé et réouverture, relevés (un, tous), relevé depuis la fiche du partenaire, document désactivé, anglais.
// Données fictives.
import { open, vignoble } from './ui.mjs'; import fs from 'fs';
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
// 1. sous-onglet, eDR Champagne
await ouvrir();
let m = await txt(page.locator('main'));
ok('1. Registres › Récolte : bandeau expérimental, mention, Champagne, brouillon 2026', (await page.locator('[data-recolte="2026"]').count()) === 1 && (await page.locator('[data-doc-experimental]').count()) >= 1 && /VENDANGES/.test(m) && (await page.locator('[data-dr-champagne]').count()) === 1 && (await page.locator('[data-dr-statut="brouillon"]').count()) === 1, m.slice(0, 500));
ok('1. eDR : deux cadres (propriété, métayage en espèces), surface en production, réserve corrigée, dépassement 1 359 kg', (await page.locator('[data-edr-section="2"]').count()) === 1 && /0 HA 64 A 10 CA/.test(await txt(page.locator('[data-edr="recolte"]'))) && /Bailleur Fictif/.test(await txt(page.locator('[data-edr="recolte"]'))) && (await page.locator('[data-edr-engagement]').count()) === 1 && /1 359 kg/.test(await txt(page.locator('[data-edr-engagement]'))));
ok('1. l’AOC Champagne n’est pas dans le tableau A à T (elle se déclare dans l’eDR)', (await page.locator('[data-dr-edr-seul]').count()) === 1 && (await page.locator('[data-dr-tableau]').count()) === 0);
await page.screenshot({ path: `${SC}/shots/t213-recolte.png` });
const cleI = 'I';
await page.locator(`[data-edr-reserve-recalculer="${cleI}"]`).click(); await page.waitForTimeout(500);
ok('1. ↺ : réserve proposée (2 359 kg), plus de dépassement', (await page.locator(`[data-edr-reserve="${cleI}"]`).inputValue()) === '2359' && (await page.locator('[data-edr-engagement]').count()) === 0);
const rr = page.locator('[data-edr-reserve-restante]'); await rr.fill('2000'); await rr.press('Tab'); await page.waitForTimeout(500);
ok('1. réserve restant à constituer 2 000 kg/ha : réserve limitée à 1 282 kg, dépassement', (await page.locator(`[data-edr-reserve="${cleI}"]`).inputValue()) === '1282' && (await page.locator('[data-edr-engagement]').count()) === 1);
const rd = page.locator('[data-edr-rendement]'); await rd.fill('-5'); await rd.press('Tab'); await page.waitForTimeout(400);
ok('1. rendement négatif refusé sous le champ', (await page.locator('[data-champ="edr:rendementKg"] .champ-erreur, [data-nombre-erreur]').count()) >= 1 || ((await decl()).champagne || {}).rendementKg === undefined);
await rd.fill('8800'); await rd.press('Tab'); await page.waitForTimeout(400);
// 2. tableau A à T : produit ajouté hors AOC Champagne, destination
await page.locator('[data-dr-ajouter-produit]').click(); await page.waitForTimeout(300);
await top().locator('select[aria-label="Couleur du produit"]').selectOption('rouge'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
const k = '_|rouge';
ok('2. produit ajouté (sans appellation, rouge) : tableau A à T, point « ni récolte ni motif »', (await page.locator('[data-dr-tableau="1"]').count()) === 1 && (await page.locator(`[data-dr-alerte="${k}:vide"]`).count()) === 1);
const cE = page.locator(`[data-dr-cellule="${k}:E"]`); await cE.fill('-2'); await cE.press('Tab'); await page.waitForTimeout(400);
ok('2. volume négatif refusé (rien d’enregistré)', !(((await decl()).valeurs || {})[k] || {}).E);
await page.locator(`[data-dr-dest-ajouter="${k}:H"]`).click(); await page.waitForTimeout(400);
await top().locator('input[data-dr-dest-nom]').fill('Négoce Moûts Fictif'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('2. destination sans volume refusée sous le champ', (await top().locator('[data-champ="volL"] .champ-erreur').count()) === 1, await txt(top()));
await top().locator('input[data-dr-dest-vol]').fill('2'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
let d = await decl(); ok('2. moûts vendus (ligne H, 2 hL) ; récolte totale recalculée (2 hL), corrigée puis ↺', d.destinations[k].some((x) => x.ligne === 'H' && x.volL === 200) && (await page.locator(`[data-dr-cellule="${k}:E"]`).inputValue()) === '2');
const cT = page.locator(`[data-dr-cellule="${k}:T"]`); await cT.fill('1,5'); await cT.press('Tab'); await page.waitForTimeout(500);
ok('2. VCI saisi : 150 L enregistrés ; point « VCI sans dépassement » signalé', ((await decl()).valeurs[k] || {}).T === 150 && (await page.locator(`[data-dr-alerte="${k}:Q"]`).count()) === 1);
await page.locator(`[data-dr-recalculer="${k}:T"]`).click(); await page.waitForTimeout(400);
ok('2. ↺ : VCI revient au calcul', !(((await decl()).valeurs || {})[k] || {}).T);
// 3. impression, dépôt, réouverture
await page.locator('[data-dr-imprimer]').click(); await page.waitForTimeout(600);
let r = await txt(top());
ok('3. impression : filigrane, eDR, lignes A à T, destination', (await top().locator('[data-dr-rapport]').count()) === 1 && (await top().locator('.doc-exp-filigrane').count()) >= 1 && (await top().locator('[data-edr="recolte"]').count()) === 1 && /Négoce Moûts Fictif/.test(r), r.slice(0, 500));
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
await page.locator('[data-dr-deposer]').click(); await page.waitForTimeout(300); await top().locator('input[data-dr-reference]').fill('VEND-FICTIF-2026'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(600);
d = await decl(); ok('3. déposée : figée (eDR comprise), plus de champ modifiable', d.statut === 'deposee' && d.reference === 'VEND-FICTIF-2026' && !!d.instantane.edr && (await page.locator(`[data-dr-code="${k}"]`).count()) === 0 && (await page.locator('[data-edr-reglages]').count()) === 0 && (await page.locator('[data-dr-statut="deposee"]').count()) === 1);
await page.locator('[data-dr-rouvrir]').click(); await page.waitForTimeout(300); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('3. réouverture sans motif refusée sous le champ', (await top().locator('[data-champ="motif"] .champ-erreur').count()) === 1);
await top().locator('textarea[data-dr-motif-reouverture]').fill('Superficie corrigée'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
d = await decl(); ok('3. rouverte : brouillon, historique', d.statut === 'brouillon' && d.historique.length === 1 && (await page.locator('[data-dr-historique]').count()) === 1);
// 4. relevés
ok('4. relevés : trois vendeurs (Lefèvre, l’exploitation, absent)', (await page.locator('[data-dr-releves="3"]').count()) === 1 && !/Lefèvre/.test(await txt(page.locator('[data-dr-releves]'))));
await page.locator('[data-dr-releves-imprimer]').click(); await page.waitForTimeout(600);
r = await txt(top());
ok('4. tous les relevés : une page par vendeur, eDR des deux livreurs de raisins, ligne H pour les moûts de Dubois', (await top().locator('[data-dr-releve]').count()) === 3 && (await top().locator('[data-edr="livreur"]').count()) === 2 && /cave coopérative \(ligne I\)/.test(r) && /Maison fictive/.test(r), r.slice(0, 600));
await page.screenshot({ path: `${SC}/shots/t213-releves.png` });
await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 5. réglage « votre récolte »
await page.locator('[data-dr-propres] summary').click(); await page.waitForTimeout(200);
const mar = base.apporteurs.find((a) => a.nom === 'EARL Marchand').id; await page.locator(`[data-dr-propre="${mar}"]`).click(); await page.waitForTimeout(600);
ok('5. EARL Marchand coché comme l’exploitation : retiré des relevés', (await lireDb()).settings.recolte.propres.includes(mar) && (await page.locator('[data-dr-releves="2"]').count()) === 1);
await page.locator(`[data-dr-propre="${mar}"]`).click(); await page.waitForTimeout(500);
// 6. fiche de la parcelle : faire-valoir
await vignoble(page, 'Parcelles'); await page.locator('tr', { hasText: 'Les Crayères' }).first().click(); await page.waitForTimeout(500);
ok('6. fiche de la parcelle : métayage en espèces, bailleur, partage', (await top().locator('select[data-edr-fv]').inputValue()) === 'metayage_especes' && (await top().locator('input[data-edr-bailleur]').inputValue()) === 'Bailleur Fictif');
await top().locator('input[data-edr-partage]').fill('1,5'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(400);
ok('6. partage hors de 0 à 1 refusé sous le champ', (await top().locator('[data-champ="partage"] .champ-erreur').count()) === 1, await txt(top()));
await top().locator('select[data-edr-feuille]').selectOption('2'); await top().locator('input[data-edr-partage]').fill('0,5'); await top().locator('.sheet-f button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(500);
const pc = (await lireDb()).parcelles.find((x) => x.nom === 'Les Crayères'); ok('6. 2e feuille et partage 0,5 enregistrés', pc.feuille === '2' && pc.partage === 0.5);
// 6. fiche du partenaire
await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="apporteurs"]').first().click(); await page.waitForTimeout(500);
await page.locator('tr', { hasText: 'EARL Marchand' }).first().click(); await page.waitForTimeout(500);
ok('6. fiche d’EARL Marchand : bouton du relevé 2026', (await top().locator(`[data-dr-releve-lien="${mar}"]`).count()) === 1);
await top().locator(`[data-dr-releve-lien="${mar}"] button`).click(); await page.waitForTimeout(600);
{ const rt = await txt(top()); ok('6. relevé d’EARL Marchand : 8 000 kg', (await top().locator('[data-dr-releve]').count()) === 1 && /8 000/.test(rt), rt.slice(0, 900)); }
await page.keyboard.press('Escape'); await page.waitForTimeout(300); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
// 7. anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500);
await ouvrir();
m = await txt(page.locator('main'));
ok('7. anglais : écran traduit', /harvest declaration/i.test(m) && /Statements for your sellers/.test(m) && /Harvest summary/.test(m) && !/Récolte 🧪/.test(m) && !/Déclaration de récolte|Relevés pour vos vendeurs|Récolte totale|Volume en vinification|Récapitulatif de la récolte|Kg conservés|Mode de faire-valoir/.test(m), m.slice(0, 800));
// 8. document désactivé : sous-onglet absent
await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.experimental.declarationRecolte = false; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); localStorage.setItem('oenotrack-langue', 'fr'); }); await page.reload(); await page.waitForTimeout(1500);
await page.click('#tab-registres'); await page.waitForTimeout(400);
ok('8. document désactivé : pas de sous-onglet Récolte', (await page.locator('[role=tab]', { hasText: 'Récolte' }).count()) === 0);
ok('aucune erreur de la page', !errors.length, errors);
await browser.close();
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
