// 0.87.0-alpha.1 : stockage de cet appareil (audit F-M1, F-M2). Coffre actif (https) : une base trop grande pour le localStorage est
// rangée dans IndexedDB « oenotrack-base » avec un repère dans le localStorage, relue au rechargement (Sauvegarde & Drive : « base de
// données du navigateur »), puis revient dans le localStorage quand elle redevient petite (copie d'IndexedDB effacée). Espace du navigateur
// simulé à 80 % → alerte sur tous les écrans ; conservation durable non accordée → « Demander la conservation » ; anglais. Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/t159'; fs.mkdirSync(SC, { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const idbBase = (page) => page.evaluate(() => new Promise((res) => { const r = indexedDB.open('oenotrack-base', 1); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('base')) r.result.createObjectStore('base'); }; r.onsuccess = () => { const tx = r.result.transaction('base', 'readonly'); const q = tx.objectStore('base').get('oenotrack-db-v2'); q.onsuccess = () => { const v = q.result; r.result.close(); res(v ? { jeton: v.jeton, taille: String(v.env).length, chiffre: String(v.env).indexOf('"oenotrack-coffre"') >= 0 } : null); }; q.onerror = () => res('erreur'); }; r.onerror = () => res('erreur'); }));
const sauvegarde = async (page) => { await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(700); };
// espace du navigateur simulé (usage / quota) et conservation durable refusée puis accordée sur demande
const init = () => { window.__stockageMs = 500; const st = navigator.storage || {}; let accorde = false;
  Object.defineProperty(navigator, 'storage', { configurable: true, value: { estimate: async () => ({ usage: Number(localStorage.getItem('test-usage') || 10) * 1e8, quota: 1e10 }), persisted: async () => accorde, persist: async () => { if (localStorage.getItem('test-persist') === 'oui') accorde = true; return accorde; }, getDirectory: st.getDirectory } }); };
{
  const { browser, page, errors } = await open({ https: true, viewport: { width: 1440, height: 950 }, init });
  await page.waitForTimeout(800);
  ok('coffre prêt (https), base dans le localStorage (enveloppe chiffrée)', /"oenotrack-coffre"/.test((await page.evaluate(() => localStorage.__brut('oenotrack-db-v2'))) || ''));
  await sauvegarde(page);
  const etat = page.locator('[data-etat-donnees]');
  ok('Sauvegarde & Drive : rangement « stockage local », espace utilisé, conservation durable non accordée', (await etat.locator('[data-stockage-ou="local"]').count()) === 1 && /10,0 % \(953,7 Mo sur 9,3 Go\)/.test(await txt(etat.locator('[data-stockage-pct]'))) && (await etat.locator('[data-stockage-persiste="non"]').count()) === 1 && (await page.locator('[data-stockage-aide]').count()) === 1, await txt(etat));
  await page.evaluate(() => localStorage.setItem('test-persist', 'oui'));
  await page.locator('[data-stockage-persister]').click(); await page.waitForTimeout(700);
  ok('« Demander la conservation » : accordée, affichée', (await page.locator('[data-stockage-persiste="oui"]').count()) === 1 && /accordée/.test(await txt(page.locator('[data-stockage-persiste]'))));
  // base volumineuse : écrite par le coffre au-delà de la place du localStorage
  await page.evaluate(async () => { const d = JSON.parse(coffreLire(STORAGE_KEY)); d.entreprise = { ...(d.entreprise || {}), noteVolumineuseTest: 'x'.repeat(3000000) }; d.ops[0].notes = 'repère volumineux 0.87'; coffreEcrire(STORAGE_KEY, JSON.stringify(d)); await coffreAttendre(); });
  const brut = await page.evaluate(() => localStorage.__brut('oenotrack-db-v2'));
  const rec = await idbBase(page);
  ok('base volumineuse : rangée dans IndexedDB (chiffrée), seul un repère reste dans le localStorage', /^oenotrack-base-indexeddb\|/.test(brut || '') && brut.length < 80 && rec && rec.chiffre && rec.taille > 3500000 && brut.endsWith(rec.jeton), { brut: (brut || '').slice(0, 60), rec });
  await page.reload(); await page.waitForTimeout(2500);
  const relu = await page.evaluate(() => { const t = coffreLire(STORAGE_KEY) || ''; const d = JSON.parse(t); return { n: t.length, note: d.ops[0].notes, info: coffreBaseInfo() }; });
  ok('rechargement : base relue depuis IndexedDB (déchiffrée), application ouverte', relu.n > 3000000 && relu.note === 'repère volumineux 0.87' && relu.info.ou === 'indexeddb' && (await page.locator('[data-erreur-application]').count()) === 0, relu);
  await sauvegarde(page);
  ok('Sauvegarde & Drive : « base de données du navigateur (IndexedDB) »', (await page.locator('[data-stockage-ou="indexeddb"]').count()) === 1 && /IndexedDB/.test(await txt(page.locator('[data-stockage-ou]'))));
  // modification dans l'application : toujours enregistrée (dans IndexedDB), aucun refus
  await page.locator('[data-params-item="societe"], [data-params-item="entreprise"]').first().click().catch(() => {}); await page.waitForTimeout(300);
  const avant = (await idbBase(page)) || {}; await page.evaluate(async () => { const d = JSON.parse(coffreLire(STORAGE_KEY)); d.ops[0].notes = 'modifiée, toujours volumineuse'; coffreEcrire(STORAGE_KEY, JSON.stringify(d)); await coffreAttendre(); });
  const apres = (await idbBase(page)) || {};
  ok('écriture suivante : même repère, base mise à jour dans IndexedDB', apres.jeton === avant.jeton && /^oenotrack-base-indexeddb\|/.test(await page.evaluate(() => localStorage.__brut('oenotrack-db-v2'))) && (await page.locator('[data-stockage-echec]').count()) === 0);
  // redevenue petite : retour dans le localStorage ; 0.203.0-alpha.1 (audit L2-02) : la même enveloppe reste rangée dans IndexedDB, sur le disque
  await page.evaluate(async () => { const d = JSON.parse(coffreLire(STORAGE_KEY)); delete d.entreprise.noteVolumineuseTest; d.ops[0].notes = 'redevenue petite'; coffreEcrire(STORAGE_KEY, JSON.stringify(d)); await coffreAttendre(); });
  const lsPetit = (await page.evaluate(() => localStorage.__brut('oenotrack-db-v2'))) || ''; const idbPetit = await idbBase(page);
  ok('base redevenue petite : de nouveau dans le localStorage (enveloppe chiffrée), même enveloppe chiffrée dans IndexedDB', /"oenotrack-coffre"/.test(lsPetit) && !!idbPetit && idbPetit.chiffre && idbPetit.taille === lsPetit.length && !idbPetit.jeton, { ls: lsPetit.length, idbPetit });
  await page.reload(); await page.waitForTimeout(2000);
  ok('rechargement : base relue depuis le localStorage', (await page.evaluate(() => JSON.parse(coffreLire(STORAGE_KEY)).ops[0].notes)) === 'redevenue petite');
  // espace presque plein : alerte sur tous les écrans
  await page.evaluate(() => localStorage.setItem('test-usage', '80')); await page.waitForTimeout(1500);
  const al = page.locator('[data-stockage-alerte]');
  ok('espace du navigateur à 80 % : alerte affichée (lien vers Sauvegarde & Drive)', (await al.count()) === 1 && /80 %/.test(await txt(al)));
  await page.click('#tab-analyses'); await page.waitForTimeout(500);
  ok('… sur les autres écrans aussi', (await page.locator('[data-stockage-alerte]').count()) === 1);
  await page.screenshot({ path: `${SC}/alerte.png` });
  await page.evaluate(() => localStorage.setItem('test-usage', '20')); await page.waitForTimeout(1500);
  ok('espace libéré : alerte retirée', (await page.locator('[data-stockage-alerte]').count()) === 0);
  // anglais
  await page.evaluate(() => localStorage.setItem('test-usage', '75')); await page.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(2000);
  ok('anglais : alerte traduite', /Browser storage space 75% used/.test(await txt(page.locator('[data-stockage-alerte]'))), await txt(page.locator('body')).then((x) => x.slice(0, 300)));
  await sauvegarde(page);
  ok('anglais : Sauvegarde & Drive (rangement, espace, conservation)', /Storage on this device/.test(await txt(page.locator('[data-etat-donnees]'))) && /Persistent storage/.test(await txt(page.locator('[data-etat-donnees]'))) && /browser local storage/.test(await txt(page.locator('[data-etat-donnees]'))), await txt(page.locator('[data-etat-donnees]')));
  await page.screenshot({ path: `${SC}/sauvegarde-en.png` });
  const err = errors.filter((e) => !/favicon|Failed to load resource|net::ERR/.test(e));
  ok('aucune erreur de page', err.length === 0, err);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt159 : tout passe');
process.exitCode = ko ? 1 : 0;
