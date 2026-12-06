// 0.82.0-alpha.1 : remplacement de la base — import d'une sauvegarde qui remplace tout (documents de l'ancienne base effacés, aucun
// plan modèle ajouté à une ancienne sauvegarde), première synchronisation d'un nouvel appareil avec le jeu d'exemple (base du dossier
// reprise, jamais réunie, même après « Recharger le jeu d'exemple » puis « Réunir »), réinitialisation strictement vide (documents,
// préférences, un seul point de restauration, dossier délié sans être modifié), « assistant virtuel » (français, anglais). Données fictives.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + ''; fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
// dossier de l'ordinateur simulé (le « NAS ») : fichiers gardés côté Node, vus par les deux appareils
const NAS = new Map();
const nasFns = async (page) => {
  await page.exposeFunction('__nasLire', (p) => (NAS.has(p) ? NAS.get(p) : null));
  await page.exposeFunction('__nasEcrire', (p, texte) => { NAS.set(p, { texte, t: Date.now() + NAS.size, size: texte.length }); return true; });
  await page.exposeFunction('__nasListe', (dir) => [...NAS.keys()].filter((k) => k.startsWith(dir + '/') && !k.slice(dir.length + 1).includes('/')).map((k) => k.slice(dir.length + 1)));
  await page.exposeFunction('__nasSuppr', (p) => NAS.delete(p));
};
const init = () => {
  window.claude = { use: async () => null }; window.print = () => {};
  const nf = () => new DOMException('Introuvable', 'NotFoundError');
  const fichier = (chemin, nom) => ({ kind: 'file', name: nom,
    async getFile() { const x = await window.__nasLire(chemin); if (!x) throw nf(); return new File([x.texte], nom, { lastModified: x.t }); },
    async createWritable() { let buf = ''; return { async write(c) { buf = typeof c === 'string' ? c : await new Blob([c]).text(); }, async close() { await window.__nasEcrire(chemin, buf); } }; } });
  const dossier = (chemin, nom) => ({ kind: 'directory', name: nom,
    async getFileHandle(n, o) { const p = `${chemin}/${n}`; if (!(await window.__nasLire(p))) { if (!(o && o.create)) throw nf(); await window.__nasEcrire(p, ''); } return fichier(p, n); },
    async getDirectoryHandle(n) { return dossier(`${chemin}/${n}`, n); },
    async removeEntry(n) { await window.__nasSuppr(`${chemin}/${n}`); },
    async *entries() { for (const n of await window.__nasListe(chemin)) yield [n, fichier(`${chemin}/${n}`, n)]; },
    async queryPermission() { return 'granted'; }, async requestPermission() { return 'granted'; } });
  window.showDirectoryPicker = async () => dossier('/nas', 'Oenotrack-NAS');
};
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const db = (p) => p.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
const toast = async (p) => (await p.locator('.toast').allInnerTexts()).join(' | ');
const params = async (p, s) => { await p.click('#tab-params'); await p.waitForTimeout(250); await p.locator('main button', { hasText: s }).first().click(); await p.waitForTimeout(400); };
const ov = (p) => p.locator('.overlay').last();
const idb = (p, base, store, quoi, cle) => p.evaluate(async ([b, s, q, k]) => {
  const d = await new Promise((res, rej) => { const r = indexedDB.open(b); r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains(s)) r.result.createObjectStore(s); }; r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  if (!d.objectStoreNames.contains(s)) { d.close(); return q === 'cles' ? [] : 0; }
  return new Promise((res) => { const tx = d.transaction(s, q === 'mettre' ? 'readwrite' : 'readonly'); const st = tx.objectStore(s); let rq;
    if (q === 'mettre') rq = st.put(new Blob(['document fictif']), k); else rq = st.getAllKeys();
    tx.oncomplete = () => { d.close(); res(q === 'mettre' ? true : rq.result.map(String)); }; tx.onerror = () => { d.close(); res(null); }; });
}, [base, store, quoi, cle]);

// sauvegarde fictive à importer : base 0.82 (un contenant, un lot), rendue « ancienne » (sans plans d'hygiène ni locaux)
const fx = JSON.parse(fs.readFileSync(new URL('./fixtures/base-0.82.0-alpha.1-vide.json', import.meta.url), 'utf8'));
const ancienne = JSON.parse(JSON.stringify(fx)); delete ancienne.planNettoyage; delete ancienne.planMaintenance; delete ancienne.lists.locaux; delete ancienne.lists.equipements; ancienne.utilisateurs = []; ancienne.profils = []; ancienne.settings.securite = { actif: false }; ancienne.audit = [];
const fImport = SC + '/sauvegarde-fictive-0.82.json'; fs.writeFileSync(fImport, JSON.stringify({ format: 'oenotrack-sauvegarde', formatVersion: 1, app: 'oenotrack', appVersion: '0.20.0-alpha.1', exporteLe: '2027-06-06T10:00:00Z', db: ancienne, fichiers: [] }));

// ---- 1. poste 1 : jeu d'exemple, un document et une préférence, puis import d'une sauvegarde
const P1 = await open({ init, viewport: { width: 1440, height: 950 } }); const p1 = P1.page; await nasFns(p1); await p1.reload(); await p1.waitForTimeout(1300);
ok('poste 1 : jeu d’exemple au départ', (await db(p1)).meta.exemple === true && (await db(p1)).contenants.length > 10);
await idb(p1, 'oenotrack-docs', 'fichiers', 'mettre', 'docFictifOrphelin');
await params(p1, 'Sauvegarde & Drive');
await p1.locator('input[type=file][aria-label="Fichier de sauvegarde à importer"]').setInputFiles(fImport); await p1.waitForTimeout(1200);
const corps = await txt(ov(p1).locator('[data-restaurer-corps]'));
ok('import : la confirmation dit que tout est remplacé, réglages compris, documents effacés et dossier délié', /remplace TOUTES les données actuelles de ce navigateur .*réglages compris/.test(corps) && /documents de l’ancienne base sont effacés/.test(corps) && /dossier de synchronisation est délié/.test(corps), corps);
await ov(p1).locator('button', { hasText: 'Restaurer' }).click(); await p1.waitForTimeout(1800);
let d = await db(p1);
ok('import : toute la base vient du fichier (1 contenant, 1 lot), plus rien du jeu d’exemple', d.contenants.length === 1 && d.contenants[0].nom === 'Cuve fictive après remise à zéro' && d.lots.length === 1 && !d.meta.exemple && /toute la base a été remplacée/.test(await toast(p1)), d.contenants.map((c) => c.nom));
ok('… ancienne sauvegarde sans plans d’hygiène : aucun plan modèle, aucun locaux ni équipement type ajouté', d.planNettoyage.length === 0 && d.planMaintenance.length === 0 && d.lists.locaux.length === 0 && d.lists.equipements.length === 0);
ok('… document de l’ancienne base effacé de l’appareil', !(await idb(p1, 'oenotrack-docs', 'fichiers', 'cles')).includes('docFictifOrphelin'));
await p1.reload(); await p1.waitForTimeout(1500); d = await db(p1);
ok('… après rechargement : base importée toujours là, jeu d’exemple jamais revenu', d.contenants.length === 1 && !d.meta.exemple && !(await p1.locator('.notice-exemple').count()));
// poste 1 relie le dossier (vide) : sa base y est écrite
await params(p1, 'Sauvegarde & Drive');
await p1.locator('main [data-fournisseur="dossier"] button', { hasText: 'Choisir le dossier' }).click(); await p1.waitForTimeout(800);
ok('poste 1 : dossier vide prêt', /est prêt/.test(await txt(ov(p1))));
await ov(p1).locator('.sheet-f .btn-primary').click(); await p1.waitForTimeout(2500);
const nasBase = () => { const x = NAS.get('/nas/oenotrack-base.json'); return x && x.texte ? JSON.parse(x.texte).db : null; };
ok('poste 1 : base écrite dans le dossier (1 contenant)', nasBase() && nasBase().contenants.length === 1);

// ---- 2. poste 2 : navigateur neuf avec le jeu d'exemple → reprend le dossier, sans le jeu d'exemple
const P2 = await open({ init, viewport: { width: 1280, height: 900 } }); const p2 = P2.page; await nasFns(p2); await p2.reload(); await p2.waitForTimeout(1300);
ok('poste 2 : jeu d’exemple au départ', (await db(p2)).meta.exemple === true);
await params(p2, 'Sauvegarde & Drive');
await p2.locator('main [data-fournisseur="dossier"] button', { hasText: 'Choisir le dossier' }).click(); await p2.waitForTimeout(900);
const t2 = await txt(ov(p2));
ok('poste 2 : le dossier contient déjà des données ; l’appareil (jeu d’exemple) les reprend', /contient déjà des données Œnotrack/.test(t2) && /reprend les données du dossier/.test(t2), t2.slice(0, 300));
await ov(p2).locator('.sheet-f .btn-primary').click(); await p2.waitForTimeout(2500);
d = await db(p2);
ok('poste 2 : base du dossier reprise telle quelle (1 contenant), rien du jeu d’exemple', d.contenants.length === 1 && d.contenants[0].nom === 'Cuve fictive après remise à zéro' && !d.meta.exemple && d.lots.length === 1, d.contenants.length);
ok('… le dossier n’a reçu aucune donnée du jeu d’exemple', nasBase().contenants.length === 1);
// « Recharger le jeu d'exemple » (synchronisation en pause), puis « Réunir avec cet appareil » : la base du dossier revient, jamais réunie
await params(p2, 'Sauvegarde & Drive');
await p2.locator('main button', { hasText: 'Recharger le jeu d’exemple' }).click(); await p2.waitForTimeout(300); await ov(p2).locator('[data-cfm-ok]').click(); await p2.waitForTimeout(1500);
ok('poste 2 : jeu d’exemple rechargé, synchronisation en pause', (await db(p2)).meta.exemple === true && /en pause/.test(await txt(p2.locator('main [data-cloud]'))));
await p2.locator('main [data-cloud] button', { hasText: 'Réunir avec cet appareil' }).click(); await p2.waitForTimeout(2500);
d = await db(p2);
ok('… « Réunir » avec un appareil qui n’a que le jeu d’exemple : base du dossier reprise, jeu d’exemple jamais réuni (instantané d’avant gardé sur l’appareil)', d.contenants.length === 1 && !d.meta.exemple && nasBase().contenants.length === 1, [d.contenants.length, nasBase().contenants.length]);
await p2.screenshot({ path: SC + '/shots/t149-reprise.png' });

// ---- 3. réinitialisation strictement vide (poste 2) : documents, préférences, un seul point de restauration, dossier délié
await idb(p2, 'oenotrack-docs', 'fichiers', 'mettre', 'docFictif2');
await p2.evaluate(() => { localStorage.setItem('oenotrack-cuverie-vue', 'plan'); localStorage.setItem('oenotrack-recap-intrants', '["nom"]'); localStorage.setItem('oenotrack-langue', 'fr'); });
const pts0 = (await idb(p2, 'oenotrack-garde', 'retours', 'cles')).length;
await params(p2, 'Sauvegarde & Drive');
await p2.locator('main [data-reinit-vide]').click(); await p2.waitForTimeout(300);
const tR = await txt(ov(p2));
ok('réinitialisation : confirmation (tout effacé, comptes gardés, dossier délié, point de restauration)', /Tout est effacé de ce navigateur/.test(tR) && /Seuls les comptes et la sécurité sont gardés/.test(tR) && /délié sans être modifié/.test(tR));
await ov(p2).locator('[data-cfm-ok]').click(); await p2.waitForTimeout(2500);
d = await db(p2);
ok('… base strictement vide : ni contenant, ni crus, ni équipements, ni locaux, ni plans de nettoyage et de maintenance, un site sans zone', d.contenants.length === 0 && d.lots.length === 0 && d.ops.length === 0 && d.crus.length === 0 && d.lists.equipements.length === 0 && d.lists.locaux.length === 0 && d.planNettoyage.length === 0 && d.planMaintenance.length === 0 && d.sites.length === 1 && !d.sites[0].zones.length && !d.meta.exemple);
ok('… documents effacés, préférences d’affichage effacées (langue gardée)', !(await idb(p2, 'oenotrack-docs', 'fichiers', 'cles')).length && (await p2.evaluate(() => [localStorage.getItem('oenotrack-cuverie-vue'), localStorage.getItem('oenotrack-recap-intrants'), localStorage.getItem('oenotrack-langue')])).join('|') === '||fr');
ok('… un seul point de restauration (celui de la réinitialisation)', pts0 >= 1 && (await idb(p2, 'oenotrack-garde', 'retours', 'cles')).length === 1, pts0);
ok('… dossier délié (plus d’état de synchronisation), contenu du dossier intact', !(await p2.locator('main [data-cloud]').count()) && nasBase().contenants.length === 1 && /réinitialisée à vide/.test(await toast(p2)));
await p2.reload(); await p2.waitForTimeout(1500); d = await db(p2);
ok('… après rechargement : toujours vide, ni jeu d’exemple ni modèle revenu', d.contenants.length === 0 && d.crus.length === 0 && d.planNettoyage.length === 0 && !d.meta.exemple && !(await p2.locator('.notice-exemple').count()));
await p2.click('#tab-hygiene').catch(() => null); await p2.waitForTimeout(500);
ok('… aucune tâche d’hygiène issue d’un modèle', !(await p2.locator('[data-afaire-ligne]').count()));
await p2.screenshot({ path: SC + '/shots/t149-vide.png' });

// ---- 4. « assistant virtuel » (configuration guidée avec l'IA), français puis anglais au téléphone
await p1.evaluate(() => { localStorage.setItem('oenotrack-ia', JSON.stringify({ fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: {} })); sessionStorage.setItem('oenotrack-cloud-ouverture', '1'); });
await p1.reload(); await p1.waitForTimeout(1500);
await p1.click('#tab-params'); await p1.waitForTimeout(300); await p1.locator('[data-params-item="base"]').click(); await p1.waitForTimeout(400);
await p1.locator('[data-config-relancer]').click(); await p1.waitForTimeout(500);
const carte = await txt(p1.locator('[data-perso-mode="ia"]'));
ok('configuration guidée : « Un assistant virtuel pose des questions… » (plus d’« œnologue virtuel »)', /Un assistant virtuel pose des questions/.test(carte) && !/nologue virtuel/.test(carte), carte);
await p1.locator('[data-perso-mode="ia"]').click(); await p1.waitForTimeout(400);
const pc = await txt(p1.locator('[data-parcours]'));
ok('… parcours : « Un assistant virtuel vous pose quelques séries de questions »', /Un assistant virtuel vous pose quelques séries de questions/.test(pc) && !/nologue virtuel/.test(pc));
const P3 = await open({ init, viewport: { width: 390, height: 844 }, mobile: true }); const p3 = P3.page;
await p3.evaluate(() => { localStorage.setItem('oenotrack-langue', 'en'); }); await p3.reload(); await p3.waitForTimeout(1300);
await p3.locator('[data-barre-basse-item="menu"]').click(); await p3.waitForTimeout(300); await p3.locator('[data-menu-module="params"]').click(); await p3.waitForTimeout(400);
await p3.locator('[data-params-item="base"]').click(); await p3.waitForTimeout(400);
await p3.locator('[data-config-relancer]').click(); await p3.waitForTimeout(500);
const carteEn = await txt(p3.locator('[data-perso-mode="ia"]'));
ok('anglais : « A virtual assistant asks questions… »', /A virtual assistant asks questions/.test(carteEn), carteEn);
await p3.keyboard.press('Escape'); await p3.waitForTimeout(300); if (await p3.locator('[data-cfm-ok]').count()) { await p3.locator('[data-cfm-ok]').click(); await p3.waitForTimeout(200); }
await p3.locator('[data-barre-basse-item="menu"]').click(); await p3.waitForTimeout(300); await p3.locator('[data-menu-module="params"]').click(); await p3.waitForTimeout(400);
const sauv = p3.locator('[data-params-item="sauvegarde"]'); if (await sauv.count()) { await sauv.click(); await p3.waitForTimeout(400); }
const aideEn = await txt(p3.locator('main'));
ok('anglais au téléphone : aide de la réinitialisation traduite', /Resetting erases all the data, documents and settings of this browser/.test(aideEn));
ok('anglais au téléphone : aucune page plus large que l’écran', (await p3.evaluate(() => document.documentElement.scrollWidth)) <= 391);
await p3.screenshot({ path: SC + '/shots/t149-en-telephone.png' });

ok('aucune erreur', !P1.errors.length && !P2.errors.length && !P3.errors.length, [...P1.errors, ...P2.errors, ...P3.errors].slice(0, 5));
await P1.browser.close(); await P2.browser.close(); await P3.browser.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t149)'); process.exit(ko ? 1 : 0);
