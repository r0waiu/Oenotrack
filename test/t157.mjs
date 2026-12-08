// 0.86.0-alpha.1 : archives du journal des accès — Paramètres › Utilisateurs & droits › Journal des accès (identifiants activés) :
// « 📦 Archiver le journal (n) » (entrées de plus de 24 mois), mot de passe trop court refusé, fichier chiffré téléchargé, retrait seulement
// une fois le fichier « rangé en lieu sûr », registre des archives, archivage noté au journal, « Ouvrir une archive… » (mauvais puis bon
// mot de passe, empreinte vérifiée, entrées), rechargement (entrées toujours retirées), anglais. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/t157'; fs.mkdirSync(SC, { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const MDP_ADMIN = 'Cave-2026!xy'; const MDP_ARCH = 'Archive-fictive-2026';
{
  const { browser, page, errors } = await open({ https: true, viewport: { width: 1440, height: 950 }, date: '2026-12-08T10:00:00' });
  const ov = () => page.locator('.overlay').last();
  const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const params = async () => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('main button', { hasText: 'Utilisateurs & droits' }).first().click(); await page.waitForTimeout(500); };
  const connecter = async () => { if (!(await page.locator('[data-connexion]').count())) return; await page.locator('[data-connexion] input[aria-label="Identifiant"]').fill('julien'); await page.locator('[data-connexion] input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await page.locator('[data-connexion] button[type=submit]').first().click(); await page.waitForTimeout(1500); };
  // identifiants activés
  await params();
  const fa = page.locator('main [data-activation] form');
  await fa.locator('input[aria-label="Identifiant"]').fill('julien'); await fa.locator('label', { hasText: 'Nom affiché' }).locator('input').fill('Julien Morel');
  await fa.locator('input[aria-label="Mot de passe"]').fill(MDP_ADMIN); await fa.locator('input[aria-label="Confirmer le mot de passe"]').fill(MDP_ADMIN); await fa.locator('button[type=submit]').click(); await page.waitForTimeout(1500); await page.screenshot({ path: `${SC}/activation.png` });
  await ov().locator('label', { hasText: 'J’ai noté ce code' }).locator('input').check(); await ov().locator('button:text-is("Terminer")').click(); await page.waitForTimeout(400);
  ok('journal des accès sans entrée ancienne : pas de bouton d’archivage, « Ouvrir une archive… » présent', (await page.locator('[data-journal-acces]').count()) === 1 && (await page.locator('[data-journal-archiver-ouvrir]').count()) === 0 && (await page.locator('[data-journal-archive-ouvrir]').count()) === 1);
  // trois entrées fictives de plus de 24 mois
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const u = d.utilisateurs[0].id;
    d.audit = [{ id: 'au-t157a', date: '2023-02-01T08:00:00.000Z', uid: u, action: 'connexion', type: '', cibleId: '', resume: 'Connexion fictive t157' },
      { id: 'au-t157b', date: '2024-05-04T09:00:00.000Z', uid: u, action: 'modification', type: 'parametres', cibleId: '', resume: 'Paramètres fictifs t157' },
      { id: 'au-t157c', date: '2024-11-30T09:00:00.000Z', uid: u, action: 'securite', type: 'reglage', cibleId: '', resume: 'Réglage fictif t157' }, ...d.audit];
    localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(2000); await connecter(); await params();
  const bA = page.locator('[data-journal-archiver-ouvrir]');
  ok('bouton « 📦 Archiver le journal (3) »', (await bA.count()) === 1 && /Archiver le journal \(3\)/.test(await bA.innerText()), await bA.count());
  await bA.click(); await page.waitForTimeout(400);
  const S = page.locator('[data-journal-archiver]');
  ok('fiche d’archivage : période, mot de passe demandé (pas de clé d’équipe ici)', (await S.count()) === 1 && /3 \(du 01\/02\/2023 au 30\/11\/2024\)/.test(await txt(ov())) && (await page.locator('[data-archive-mdp]').count()) === 1);
  await ov().locator('input[aria-label="Mot de passe de l’archive"]').fill('court'); await ov().locator('input[aria-label="Confirmer le mot de passe"]').fill('court');
  await ov().locator('.btn-primary', { hasText: 'Enregistrer l’archive chiffrée' }).click(); await page.waitForTimeout(500);
  ok('mot de passe trop court refusé', /trop court/.test(await txt(ov())) && (await page.locator('[data-archive-enregistree]').count()) === 0);
  await ov().locator('input[aria-label="Mot de passe de l’archive"]').fill(MDP_ARCH); await ov().locator('input[aria-label="Confirmer le mot de passe"]').fill(MDP_ARCH);
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), ov().locator('.btn-primary', { hasText: 'Enregistrer l’archive chiffrée' }).click()]);
  const fichier = `${SC}/archive.json`; await dl.saveAs(fichier); await page.waitForTimeout(500);
  const contenu = fs.readFileSync(fichier, 'utf8'); let d = await db();
  ok('fichier téléchargé : archive chiffrée (aucun résumé en clair) ; rien encore retiré de la base', /"format":"oenotrack-archive-journal"/.test(contenu) && !/fictive t157|Julien/.test(contenu) && d.audit.some((x) => x.id === 'au-t157a') && (await page.locator('[data-archive-enregistree]').count()) === 1);
  const bR = ov().locator('.btn-primary', { hasText: 'Retirer 3 entrée(s) de la base' });
  ok('retrait impossible tant que le fichier n’est pas « rangé en lieu sûr »', await bR.isDisabled());
  await ov().locator('label', { hasText: 'Le fichier est rangé en lieu sûr' }).locator('input').check(); await bR.click(); await page.waitForTimeout(800);
  d = await db();
  ok('archivage : entrées retirées, registre, archivage noté au journal', !d.audit.some((x) => /^au-t157/.test(x.id)) && (d.auditArchives || []).length === 1 && d.auditArchives[0].n === 3 && d.audit.some((x) => x.type === 'auditArchive' && /3 entrée\(s\)/.test(x.resume))
    && (await page.locator('[data-journal-archiver-ouvrir]').count()) === 0 && (await page.locator('[data-archives-journal]').count()) === 1 && /du 01\/02\/2023 au 30\/11\/2024/.test(await txt(page.locator('[data-archives-journal]'))));
  // ouvrir l'archive
  await page.locator('[data-journal-archive-ouvrir]').click(); await page.waitForTimeout(300);
  await ov().locator('input[type=file]').setInputFiles(fichier); await page.waitForTimeout(800);
  ok('archive choisie : en-tête lu, mot de passe demandé', /3 entrée\(s\) · du 01\/02\/2023 au 30\/11\/2024/.test(await txt(ov())) && (await page.locator('[data-archive-erreur]').count()) === 1);
  await ov().locator('input[aria-label="Mot de passe de l’archive"]').fill('Mauvais-mot-de-passe'); await ov().locator('[data-archive-ouvrir]').click(); await page.waitForTimeout(1500);
  ok('mauvais mot de passe refusé', /incorrect/.test(await txt(page.locator('[data-archive-erreur]'))) && (await page.locator('[data-archive-contenu]').count()) === 0);
  await ov().locator('input[aria-label="Mot de passe de l’archive"]').fill(MDP_ARCH); await ov().locator('[data-archive-ouvrir]').click(); await page.waitForSelector('[data-archive-contenu]', { timeout: 30000 }).catch(() => {});
  const C = page.locator('[data-archive-contenu]');
  ok('bon mot de passe : empreinte vérifiée, inscrite au registre, trois entrées et leur auteur', (await C.count()) === 1 && /Empreinte vérifiée/.test(await txt(C)) && /inscrite au registre/.test(await txt(C)) && (await C.locator('tbody tr').count()) === 3 && /Connexion fictive t157/.test(await txt(C)) && /Julien Morel/.test(await txt(C)));
  await page.screenshot({ path: `${SC}/archive.png` });
  await ov().locator('.btn-primary', { hasText: 'Fermer' }).click(); await page.waitForTimeout(300);
  // rechargement : les entrées restent retirées
  await page.reload(); await page.waitForTimeout(2000); await connecter(); d = await db();
  ok('après rechargement : entrées toujours retirées, registre gardé', !d.audit.some((x) => /^au-t157/.test(x.id)) && (d.auditArchives || []).length === 1);
  // anglais
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2000); await connecter();
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('main button', { hasText: /Users/ }).first().click(); await page.waitForTimeout(600);
  ok('anglais : registre et bouton traduits', /Access log archives \(1\)/.test(await txt(page.locator('[data-archives-journal]'))) && /Open an archive/.test(await page.locator('[data-journal-archive-ouvrir]').innerText()));
  ok('aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT'); process.exitCode = ko ? 1 : 0;
