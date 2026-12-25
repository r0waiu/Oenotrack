// 0.198.0-alpha.1 : audit complet n° 2 — un compte « Consultation » ne change plus une règle d'intrant ; « Annuler » après une suppression
// marche avec les identifiants. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
{ // ---------- 1. identifiants : règles d'intrants en consultation, « Annuler »
const MDP = 'Essai-Fictif-2026'; const { browser, page, errors } = await open({ viewport: { width: 1400, height: 1000 } }); page.setDefaultTimeout(12000);
const prep = await page.evaluate(async (MDP) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const h = await mdpEmpreinte(MDP, 1000);
 const a = securiteActiver(d, { identifiant: 'admin', nom: 'Admin Essai', mdp: h, secours: h }); const o = utilisateurSave(d, { identifiant: 'lec', nom: 'Lecture Essai', profilId: 'pf_consult', mdp: h, doitChanger: false }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return [a.ok,o.ok,o.msg,d.audit&&d.audit.length]; }, MDP); 
const co = async (i) => { await page.reload(); await page.waitForTimeout(1800); if (await page.locator('[data-utilisateur]').count()) { await page.evaluate(() => document.querySelector('[data-utilisateur]').click()); await page.waitForTimeout(300); await page.locator('.overlay').last().locator('button', { hasText: /Se déconnecter|Déconnexion/ }).first().click(); await page.waitForTimeout(800); } const c = page.locator('[data-connexion]'); await c.locator('input[aria-label="Identifiant"]').fill(i); await c.locator('input[type=password]').fill(MDP); await c.locator('button[type=submit]').click(); await page.waitForTimeout(1500); };
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
ok('1. comptes fictifs', prep[0] && prep[1], prep);
await co('lec'); await page.click('#tab-intrants'); await page.waitForTimeout(400); await page.locator('main [role=tab]', { hasText: /règles/i }).first().click(); await page.waitForTimeout(700);
const cases = page.locator('main label', { hasText: /^(Autorisé|Interdit)$/ }).locator('input'); ok('1. consultation : règles lisibles, cases grisées', (await cases.count()) > 3 && await cases.first().isDisabled());
const av = JSON.stringify((await db()).regles); await page.locator('main label', { hasText: /^(Autorisé|Interdit)$/ }).first().click({ force: true }); await page.waitForTimeout(500); ok('1. … rien ne change', JSON.stringify((await db()).regles) === av);
await co('admin'); const n0 = (await db()).analyses.length; await page.click('#tab-analyses'); await page.waitForTimeout(700); await page.locator('main [data-ligne-menu]').first().click(); await page.waitForTimeout(300); await page.locator('[data-ligne-supprimer]').first().click(); await page.waitForTimeout(500); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(800);
ok('1. analyse supprimée par l’administrateur', (await db()).analyses.length === n0 - 1); await page.locator('.toast button', { hasText: 'Annuler' }).first().click(); await page.waitForTimeout(800);
{ const d = await db(); ok('1. « Annuler » la remet, la suppression et l’annulation restent au journal des accès', d.analyses.length === n0 && d.audit.filter((x) => x.type === 'analyses').length >= 2, [d.analyses.length, d.audit.slice(-3)]); }
ok('1. aucune erreur', !errors.length, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `✗ ${ko} échec(s)` : 'TOUT PASSE'); process.exit(ko ? 1 : 0);
