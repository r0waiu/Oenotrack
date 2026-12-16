// 0.125.0-alpha.1 : (1) synchronisation par fichier — « Remplacer le fichier par les données de cet appareil » (administrateurs, nom du
// fichier tapé, ancien contenu téléchargé d'abord ; fichier réécrit par le lien quand le navigateur l'autorise, sinon nouveau fichier
// téléchargé), fichier remplacé depuis un autre appareil signalé, anglais ; (2) Google Drive simulé — chiffrement activé : documents en
// clair chiffrés puis mis à la corbeille, copie de la base dans historique/ rechiffrée, bilan sous la carte du chiffrement. Données fictives.
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const sansComptes = (b) => { b.utilisateurs = []; b.profils = []; b.settings.securite = { actif: false }; b.audit = []; delete b.meta.exemple; delete b.meta.syncQuarantaine; return b; };
const ici = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.125.0-alpha.1-clair.json', import.meta.url), 'utf8'))); delete ici.settings.chiffrement; delete ici.meta.souche;
const autre = sansComptes(JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.82.0-alpha.1-vide.json', import.meta.url), 'utf8'))); autre.meta.souche = { id: 'scTAB125', le: '2027-06-19T10:00:00.000Z', motif: 'dossier' };
const fichierAutre = JSON.stringify({ format: 'oenotrack-sauvegarde', formatVersion: 1, app: 'oenotrack', appVersion: '0.124.0-alpha.1', exporteLe: '2027-06-19T10:00:00Z', sync: { id: 'sTAB125', ancetres: [], fil: 'fTAB125', appareilNom: 'Tablette du chai', ecritLe: '2027-06-19T10:00:00Z' }, db: autre, fichiers: [] });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');

// ======================== 1. synchronisation par fichier
{
  const init = { content: `window.__saved = []; delete window.showSaveFilePicker; window.print = () => {};
    const downloads = { save: async ({ filename, data }) => { const text = typeof data === 'string' ? data : await data.text(); window.__saved.push({ filename, text }); return { status: 'saved' }; } };
    window.claude = { use: async (n) => (n === 'downloads' ? downloads : null) };
    window.__fake = { text: '', lm: 1000, perm: 'prompt', writes: 0 };
    const fake = { kind: 'file', name: 'Oenotrack-fictif.json', getFile: async () => new File([window.__fake.text], 'Oenotrack-fictif.json', { type: 'application/json', lastModified: window.__fake.lm }),
      createWritable: async () => { let buf = ''; return { write: async (t) => { buf += typeof t === 'string' ? t : await t.text(); }, close: async () => { window.__fake.text = buf; window.__fake.lm += 1000; window.__fake.writes += 1; } }; },
      queryPermission: async () => window.__fake.perm, requestPermission: async () => { window.__fake.perm = 'granted'; return 'granted'; } };
    window.__useFake = false; DataTransferItem.prototype.getAsFileSystemHandle = function () { return Promise.resolve(window.__useFake ? fake : null); };
    if (!localStorage.getItem('t200-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(ici))}); localStorage.setItem('t200-pose', '1'); }` };
  const { browser, page, errors } = await open({ init, date: '2027-06-20T09:00:00', viewport: { width: 1360, height: 900 } });
  const top = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const toasts = async () => (await page.locator('.toast').allInnerTexts()).join(' | ');
  const deposer = async (text, name) => page.evaluate(({ text, name }) => { const dt = new DataTransfer(); dt.items.add(new File([text], name, { type: 'application/json', lastModified: Date.now() }));
    for (const t of ['dragenter', 'dragover', 'drop']) document.querySelector('main').dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt })); }, { text, name });
  const d0 = await db();
  ok('fichier : base de l’appareil posée (pas le jeu d’exemple)', !d0.meta.exemple && d0.contenants.length > 1, [d0.meta.exemple]);
  await page.click('#tab-params'); await page.click('main button:has-text("Sauvegarde")'); await page.waitForTimeout(400);
  await page.evaluate(() => { window.__useFake = true; window.__fake.text = ''; }); await page.evaluate((t) => { window.__fake.text = t; }, fichierAutre);
  await deposer(fichierAutre, 'Oenotrack-fictif.json'); await page.waitForTimeout(1200);
  const rap = top(); const bt = rap.locator('[data-sync-fichier-remplacer]');
  ok('fichier déposé d’un autre appareil (remplacé par la tablette) : le rapport le signale et propose aux administrateurs de remplacer le fichier par cet appareil', (await rap.locator('[data-sync-fichier-remplace]').count()) === 1 && /remplacé par les données de l’appareil « Tablette du chai » le 19\/06\/2027/.test(await txt(rap)) && (await bt.count()) === 1, await txt(rap));
  await page.screenshot({ path: SC + '/shots/t200-rapport.png' });
  await bt.click(); await page.waitForTimeout(400);
  const fr = page.locator('[data-remplacer-fichier]'); const okB = page.locator('[data-remplacer-fichier-ok]');
  ok('confirmation : ce qui disparaît du fichier, ancien contenu enregistré d’abord, réécrit par le lien ; grisé tant que le nom n’est pas tapé', (await fr.count()) === 1 && /disparaît du fichier/.test(await txt(fr)) && /d’abord enregistré sur cet appareil/.test(await txt(fr)) && /réécrit ensuite le fichier lui-même/.test(await txt(fr)) && await okB.isDisabled(), await txt(fr));
  await page.locator('[data-remplacer-fichier-nom]').fill(' oenotrack-FICTIF.json '); await page.waitForTimeout(150);
  await okB.click(); await page.waitForTimeout(2500);
  const sv = await page.evaluate(() => window.__saved); const f = await page.evaluate(() => window.__fake);
  let jf = null; try { jf = JSON.parse(f.text); } catch (e) { jf = null; }
  ok('remplacement : l’ancien contenu (celui de la tablette) est enregistré sur l’appareil à l’identique, puis le fichier relié est réécrit (base de l’appareil, souche « dossier », sans ancêtres)', sv.length === 1 && /^oenotrack-base-avant-remplacement-2027-06-20-\d{6}\.json$/.test(sv[0].filename) && sv[0].text === fichierAutre && f.perm === 'granted' && f.writes === 1
    && !!jf && jf.db.contenants.length === d0.contenants.length && jf.db.meta.souche.motif === 'dossier' && !(jf.sync.ancetres || []).length && jf.sync.id !== 'sTAB125', [sv.map((x) => x.filename), f.writes, jf && jf.db.meta.souche]);
  ok('… message ; rapport refermé ; appareil relié au fichier', /Fichier « Oenotrack-fictif\.json » remplacé par les données de cet appareil\. L’ancien contenu est enregistré sur cet appareil : oenotrack-base-avant-remplacement-/.test(await toasts()) && (await page.locator('[data-sync-rapport]').count()) === 0 && (await db()).meta.souche.motif === 'dossier', await toasts());
  // sans lien vers le fichier : le nouveau fichier est téléchargé ; anglais
  await page.evaluate(() => { window.__useFake = false; localStorage.setItem('oenotrack-langue', 'en'); }); await page.reload(); await page.waitForTimeout(2500);
  await page.evaluate(() => localStorage.removeItem('oenotrack-sync')); await page.reload(); await page.waitForTimeout(2500);
  await deposer(fichierAutre, 'Oenotrack-fictif.json'); await page.waitForTimeout(1200);
  ok('anglais : signalement et bouton traduits', /replaced with the data of the device “Tablette du chai” on 19\/06\/2027/.test(await txt(top())) && /Replace the file with this device’s data…/.test(await txt(top())), await txt(top()));
  await top().locator('[data-sync-fichier-remplacer]').click(); await page.waitForTimeout(400);
  ok('… confirmation traduite (nouveau fichier téléchargé)', /Replace the file’s contents\?/.test(await txt(top())) && /The new file is then downloaded/.test(await txt(top())) && /To confirm, type the file name: Oenotrack-fictif\.json/.test(await txt(top())), await txt(top()));
  await page.locator('[data-remplacer-fichier-nom]').fill('Oenotrack-fictif.json'); await page.locator('[data-remplacer-fichier-ok]').click(); await page.waitForTimeout(2500);
  const sv2 = await page.evaluate(() => window.__saved); let jn = null; try { jn = JSON.parse(sv2[1].text); } catch (e) { jn = null; }
  ok('sans lien : ancien contenu téléchargé d’abord, puis le nouveau fichier sous le même nom (base de l’appareil, souche « dossier ») ; message', sv2.length === 2 && /^oenotrack-base-avant-remplacement-/.test(sv2[0].filename) && sv2[0].text === fichierAutre && sv2[1].filename === 'Oenotrack-fictif.json' && !!jn && jn.db.meta.souche.motif === 'dossier' && jn.db.contenants.length === d0.contenants.length
    && /Put the new file “Oenotrack-fictif\.json” in your Drive in place of the old one/.test(await page.locator('.toast').allInnerTexts().then((x) => x.join(' '))), [sv2.map((x) => x.filename)]);
  ok('fichier : aucune erreur dans la page', !errors.length, errors);
  await browser.close();
}

// ======================== 2. Google Drive : copies en clair retirées après l'activation du chiffrement
{
  const init = { content: `localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); window.print = () => {};
    if (!localStorage.getItem('t200-pose')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(JSON.stringify(ici))}); localStorage.setItem('t200-pose', '1'); }` };
  const S = services(); const G = S.google;
  const { browser, page, errors } = await open({ https: true, routes: S.routes, init, date: '2027-06-20T09:00:00', viewport: { width: 1360, height: 900 } });
  const vraies = () => errors.filter((x) => !/Failed to load resource: the server responded with a status of (401|404|409|412)/.test(x));
  const top = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const toasts = async () => (await page.locator('.toast').allInnerTexts()).join(' | ');
  const focus = async (ms = 3000) => { await page.evaluate(() => window.dispatchEvent(new Event('focus'))); await page.waitForTimeout(ms); };
  const sous = (nom) => Object.values(G.fichiers).find((f) => f.folder && f.name === nom);
  const tous = (dossier) => Object.values(G.fichiers).filter((f) => (f.parents || []).includes(dossier.id));
  let d = await db();
  await page.evaluate(async (ids) => { for (const id of ids) await docPut(id, new Blob([`Document fictif ${id}`], { type: 'application/pdf' })); }, d.docs.map((x) => x.id));
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(600);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(900);
  await top().locator('input[aria-label="Nom du nouveau dossier"]').fill('Dossier fictif 125'); await top().locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700);
  await top().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(2500);
  const docs = sous('documents'); const hist = sous('historique');
  const clairs = () => tous(docs).filter((f) => !f.trashed && !/\.chiffre$/.test(f.name)); const chiffres = () => tous(docs).filter((f) => !f.trashed && /\.chiffre$/.test(f.name));
  ok('Google Drive relié, chiffrement inactif : trois documents et la copie du jour de la base envoyés en clair', !!docs && clairs().length === 3 && !chiffres().length && !!hist && tous(hist).length === 1 && !/oenotrack-chiffre/.test(tous(hist)[0].contenu.toString('utf8').slice(0, 300)), [docs && clairs().map((f) => f.name), hist && tous(hist).length]);
  const ch = page.locator('[data-chiffrement]');
  await ch.locator('button', { hasText: 'Activer le chiffrement…' }).click(); await page.waitForTimeout(300);
  ok('activation : la fenêtre annonce que les fichiers en clair du dossier seront chiffrés puis mis à la corbeille du service', /copies en clair mises à la corbeille du service/.test(await txt(top())), await txt(top()));
  await top().locator('input[type=password]').nth(0).fill('mot de passe fictif un'); await top().locator('input[type=password]').nth(1).fill('mot de passe fictif un'); await top().locator('button', { hasText: 'Enregistrer' }).click(); await page.waitForTimeout(4500);
  const histVue = tous(hist).filter((f) => !f.trashed); const histCorb = tous(hist).filter((f) => f.trashed);
  ok('après l’activation : documents chiffrés (« .chiffre »), copies en clair à la corbeille de Google Drive (pas effacées)', chiffres().length === 3 && !clairs().length && tous(docs).filter((f) => f.trashed).length === 3, [tous(docs).map((f) => [f.name, f.trashed])]);
  ok('… copie de la base dans historique/ rechiffrée (nouveau fichier du même nom), l’ancienne à la corbeille', histVue.length === 1 && /oenotrack-chiffre/.test(histVue[0].contenu.toString('utf8').slice(0, 300)) && histCorb.length === 1 && histCorb[0].name === histVue[0].name, [histVue.map((f) => f.name), histCorb.map((f) => f.name)]);
  const et = page.locator('[data-dossier-clair]');
  ok('… bilan sous la carte du chiffrement (trois documents, une copie de la base), rappel de la corbeille ; message', (await et.getAttribute('data-dossier-clair')) === 'fini' && /3 documents en clair mis à la corbeille du service\./.test(await txt(et)) && /Une copie de la base rechiffrée dans historique\//.test(await txt(et)) && /environ 30 jours/.test(await txt(et)) && /Copies en clair retirées du dossier relié : 4 fichier\(s\)\./.test(await toasts()), [await txt(et), await toasts()]);
  await page.screenshot({ path: SC + '/shots/t200-chiffrement.png' });
  const nG = G.n; await focus();
  ok('synchronisation suivante : rien n’est refait', G.n === nG && tous(docs).filter((f) => f.trashed).length === 3, [G.n - nG]);
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(2600);
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="sauvegarde"]').first().click(); await page.waitForTimeout(600);
  ok('anglais : bilan traduit', /3 unencrypted documents moved to the service’s trash\./.test(await txt(page.locator('[data-dossier-clair]'))) && /Unencrypted copies in the linked folder/.test(await txt(page.locator('[data-dossier-clair]'))), await txt(page.locator('[data-dossier-clair]')));
  ok('Drive : aucune erreur dans la page', !vraies().length, vraies());
  await browser.close();
}
console.log(ko ? `${ko} échec(s)` : 'OK');
process.exit(ko ? 1 : 0);
