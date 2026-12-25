// 0.201.0-alpha.1 (lot D) : le mot « œnologue » n'est plus employé dans l'interface — parcours de tous les modules et de leurs
// sous-onglets, de toutes les rubriques des Paramètres, en français puis en anglais ; fonction proposée pour un opérateur ;
// profil d'origine d'une base déjà réglée affiché « Laboratoire / conseil ». Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? String(typeof x === 'string' ? x : JSON.stringify(x)).slice(0, 900) : ''); };
const { browser, page, errors } = await open({ viewport: { width: 1500, height: 1000 } }); page.setDefaultTimeout(12000); const pause = (ms) => page.waitForTimeout(ms);
// texte de la page : ce qui est affiché, plus les aides au survol, les noms lus et les indications des champs
const texte = () => page.evaluate(() => { const A = []; document.querySelectorAll('[title],[aria-label],[placeholder]').forEach((e) => ['title', 'aria-label', 'placeholder'].forEach((k) => { const v = e.getAttribute(k); if (v) A.push(v); })); return document.body.innerText + '\n' + A.join('\n'); });
const MOT = { fr: /[œŒ]nologues?(?![a-zà-ÿ])/, en: /o?enologists?|winemaking consultant/i };
// parcours : chaque entrée du menu latéral, chaque sous-onglet ; rend les écrans où le mot apparaît
const parcours = async (lg) => { const vus = []; const trouves = []; const voir = async (nom) => { vus.push(nom); const t = await texte(); const m = t.match(MOT[lg]); if (m) trouves.push(`${nom} : …${t.slice(Math.max(0, m.index - 60), m.index + 40).replace(/\s+/g, ' ')}…`); };
  const ids = await page.evaluate(() => [...document.querySelectorAll('.menu-lat-item[id^="tab-"]')].map((b) => b.id).filter((id) => !document.getElementById(id).getAttribute('data-onglet-membres')));
  for (const id of ids) { await page.locator('#' + id).click(); await pause(450); await voir(id);
    const n = await page.locator('main [role=tablist] [role=tab]:visible').count();
    for (let i = 0; i < Math.min(n, 14); i += 1) { const b = page.locator('main [role=tablist] [role=tab]:visible').nth(i); if (!(await b.count())) break; await b.click().catch(() => {}); await pause(350); await voir(`${id} › ${i}`); } }
  await page.locator('#tab-params').click(); await pause(500); const np = await page.locator('[data-params-item]').count();
  for (let i = 0; i < np; i += 1) { const b = page.locator('[data-params-item]').nth(i); const nom = await b.getAttribute('data-params-item'); await b.click().catch(() => {}); await pause(350); await voir(`params › ${nom}`); if (!(await page.locator('[data-params-item]').count())) { await page.locator('#tab-params').click(); await pause(400); } }
  return { vus, trouves }; };
{ // ---------- 1. français
const r = await parcours('fr'); ok(`1. ${r.vus.length} écrans parcourus en français : aucun ne dit « œnologue »`, r.vus.length > 60 && !r.trouves.length, r.trouves.slice(0, 6).join(' | '));
}
{ // ---------- 2. opérateurs : aide et fonction proposée
await page.locator('#tab-params').click(); await pause(400); await page.locator('[data-params-item="entreprise"]').click(); await pause(500);
const P = page.locator('main'); ok('2. Paramètres › Opérateurs : « prestataires, conseillers… »', /prestataires, conseillers…/.test(await P.innerText()));
ok('2. l’opératrice extérieure du jeu d’exemple : « Conseillère »', /Conseillère/.test(await P.innerText()) && !/nologue/.test(await P.innerText()));
await P.getByRole('button', { name: /opérateur/i }).first().click(); await pause(500); const F = page.locator('[role=dialog]').last();
ok('2. formulaire : « salarié, saisonnier, apprenti, prestataire, conseiller… »', /prestataire, conseiller…/.test(await F.innerText()));
await F.locator('[data-combo-fleche]').first().click(); await pause(400); const opts = await page.locator('[role=option]:visible').allInnerTexts();
ok('2. fonctions proposées : « Conseiller », plus « Œnologue »', opts.some((o) => /^Conseiller$/.test(o.trim())) && !opts.some((o) => /nologue/i.test(o)), opts.join(','));
await page.screenshot({ path: SC + '/shots/t295-operateur.png' }); await page.keyboard.press('Escape'); await pause(200); await page.keyboard.press('Escape'); await pause(400);
}
{ // ---------- 3. dossier de contrôle « Conseiller »
await page.locator('#tab-trace').click(); await pause(500); const b = page.locator('main [role=tab]', { hasText: 'Contrôles' }).first(); if (await b.count()) { await b.click(); await pause(600); }
const t = await page.locator('main').innerText(); const ouvrir = page.locator('main').getByRole('button', { name: /Préparer un dossier|Nouveau dossier|＋/ }).first(); if (await ouvrir.count()) { await ouvrir.click().catch(() => {}); await pause(600); }
const tt = t + '\n' + (await page.locator('body').innerText()); ok('3. Traçabilité › Contrôles : le public s’appelle « Conseiller »', /Conseiller/.test(tt) && !/nologue-conseil/.test(tt), tt.slice(0, 300));
await page.screenshot({ path: SC + '/shots/t295-controles.png' }); await page.keyboard.press('Escape'); await pause(300);
}
{ // ---------- 4. base déjà réglée : profil d'origine au nom d'avant, affiché « Laboratoire / conseil », donnée inchangée
const hash = await page.evaluate(async () => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const P = PROFILS_DEFAUT().map((p) => (p.id === 'pf_labo' ? { ...p, nom: 'Laboratoire / œnologue' } : p)); d.profils = P; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); return P.length; });
await page.reload(); await pause(1500); await page.locator('#tab-params').click(); await pause(400); await page.locator('[data-params-item="acces"], [data-params-item="utilisateurs"]').first().click(); await pause(700);
const t = await page.locator('main').innerText(); const d = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
ok('4. Utilisateurs & droits : « Laboratoire / conseil » affiché ; la base garde le nom d’avant (rien à accepter à la synchronisation)', hash === 8 && (!/Profils/i.test(t) || (/Laboratoire \/ conseil/.test(t) && !/nologue/.test(t))) && d.profils.find((p) => p.id === 'pf_labo').nom === 'Laboratoire / œnologue', t.slice(0, 400));
await page.screenshot({ path: SC + '/shots/t295-profils.png' });
}
{ // ---------- 5. anglais
await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await pause(1800);
const r = await parcours('en'); ok(`5. ${r.vus.length} écrans parcourus en anglais : aucun ne dit « oenologist »`, r.vus.length > 60 && !r.trouves.length, r.trouves.slice(0, 6).join(' | '));
}
ok('aucune erreur de page', errors.length === 0, errors.join(' | '));
await browser.close(); console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTout passe'); process.exit(ko ? 1 : 0);
