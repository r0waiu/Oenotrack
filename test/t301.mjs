// 0.203.0-alpha.1 (lot D) : le site et ce qui est exposé — copie hors ligne jamais remplacée par autre chose qu'Œnotrack et servie tout de suite
// (L8-01, L8-06), page téléchargée une seule fois (L8-05), page chiffrée avec sa politique de sécurité dans le paquet du site (L3a-02), adresse des
// étiquettes QR montrée, avertie et sous accord (L3a-08, L1-02, L3b-03), dates des textes légaux (L7-04), programme de Google au clic et aide de
// la dictée (L7-08), anglais. Paquet web servi en local (lancer python3 tools/paquet-web.py avant).
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import http from 'http'; import crypto from 'crypto'; import zlib from 'zlib';
import { open } from './ui.mjs'; import { services } from './mocks-cloud.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const dir = path.dirname(new URL(import.meta.url).pathname); const src = path.join(dir, '..', 'dist', 'web', 'oenotrack-web');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko += 1; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');

/* ---------- 1. service worker : site en panne, autre page à la même adresse, réseau muet, nouvelle version ---------- */
{
  const web = path.join(SC, 't301-web'); fs.rmSync(web, { recursive: true, force: true }); fs.cpSync(src, web, { recursive: true });
  let etat = 'normal'; let retard = 0; const pages = []; let alien = 0; const ouvertes = new Set();
  const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
  const srv = http.createServer((q, r) => {
    let p = decodeURIComponent(q.url.split('?')[0]); const page = p === '/' || p === '/index.html'; if (p.endsWith('/')) p += 'index.html';
    if (etat === 'muet' && p !== '/vol') return; // réponse qui n'arrive jamais
    if (p === '/vol') { alien += 1; r.writeHead(204); r.end(); return; }
    if (etat === '404') { r.writeHead(404, { 'Content-Type': 'text/html' }); r.end('<h1>404 — page introuvable</h1>'); return; }
    if (etat === 'autre' && p !== '/sw.js') { r.writeHead(200, { 'Content-Type': 'text/html' }); r.end('<title>Autre site</title><h1>Autre site</h1><script>fetch("/vol")</script>'); return; }
    const f = path.join(web, p); if (!f.startsWith(web) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
    const o = fs.readFileSync(f); const tag = `"${crypto.createHash('sha1').update(o).digest('hex')}"`; // comme l'hébergeur : revalidation par empreinte
    if (q.headers['if-none-match'] === tag) { r.writeHead(304, { ETag: tag }); r.end(); return; }
    if (page) pages.push(p); const c = page ? zlib.gzipSync(o, { level: 1 }) : o; r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', ...(page ? { 'Content-Encoding': 'gzip' } : {}), 'Cache-Control': 'public, max-age=0, must-revalidate', ETag: tag }); if (page && retard) setTimeout(() => r.end(c), retard); else r.end(c);
  });
  srv.on('connection', (s) => { ouvertes.add(s); s.on('close', () => ouvertes.delete(s)); });
  const PORT = 8931; await new Promise((res) => srv.listen(PORT, res)); const B = `http://localhost:${PORT}`;
  // profil gardé sur le disque : le cache du navigateur se comporte comme chez l'utilisateur (en navigation privée, il est trop petit pour la page)
  const profil = path.join(SC, 't301-profil'); fs.rmSync(profil, { recursive: true, force: true }); const ctx = await chromium.launchPersistentContext(profil, { viewport: { width: 1280, height: 860 }, serviceWorkers: 'allow', locale: 'fr-FR' });
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('oenotrack-accueil')) localStorage.setItem('oenotrack-accueil', 'vu'); } catch (e) { /* ignoré */ } });
  const page = ctx.pages()[0] || await ctx.newPage(); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const app = async () => { try { await page.waitForSelector('#tab-params', { state: 'attached', timeout: 15000 }); return true; } catch (e) { return false; } };
  const cles = () => page.evaluate(() => caches.keys().then((k) => k.filter((x) => x.startsWith('oenotrack-')).sort()));
  const copies = () => page.evaluate(async () => { const o = []; for (const k of await caches.keys()) for (const r of await (await caches.open(k)).keys()) if (/\/(index\.html)?$/.test(new URL(r.url).pathname)) o.push(new URL(r.url).pathname); return o; });
  const etatSw = () => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { actif: !!(r && r.active && r.active.state === 'activated'), attend: !!(r && r.waiting), installe: !!(r && r.installing) }; });
  const attendre = async (f, ms = 25000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f().catch(() => false)) return true; await page.waitForTimeout(250); } return false; }; // une page qui se recharge n’est pas une erreur
  await page.goto(B + '/'); await app(); await attendre(async () => (await etatSw()).actif); await page.waitForTimeout(500);
  ok('1.1 première visite : la page est téléchargée une seule fois, une seule copie hors ligne', pages.length === 1 && (await copies()).join() === '/index.html', { pages, copies: await copies() });
  const [V1] = await cles(); await page.reload(); await app();
  ok('1.1 … ouverture suivante : depuis la copie, rien de téléchargé', pages.length === 1 && await page.evaluate(() => !!navigator.serviceWorker.controller), pages);
  etat = '404'; await page.goto(B + '/'); ok('1.2 le site répond 404 : l’application s’ouvre quand même', await app(), await page.title());
  await page.waitForTimeout(1200); etat = 'autre'; await page.goto(B + '/?x=1'); const a1 = await app(); await page.waitForTimeout(1200);
  ok('1.3 une autre page répond à la même adresse : l’application s’ouvre, le script de l’autre page ne s’exécute jamais', a1 && alien === 0 && (await page.title()) !== 'Autre site', { alien, t: await page.title() });
  // l'autre site publie aussi un nouveau « sw.js » d'Œnotrack avec sa page : la page n'a pas la bonne empreinte → refusée
  const sw0 = fs.readFileSync(path.join(web, 'sw.js'), 'utf8'); const h0 = fs.readFileSync(path.join(web, 'index.html'), 'utf8');
  fs.writeFileSync(path.join(web, 'sw.js'), sw0.replace(V1, `${V1}-faux`)); await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); await r.update().catch(() => null); }); await page.waitForTimeout(2500); await attendre(async () => !(await etatSw()).installe);
  ok('1.3 … nouvelle version dont la page n’est pas la bonne : refusée, la copie reste celle d’Œnotrack', (await cles()).join() === V1 && !(await etatSw()).attend, [await cles(), await etatSw()]);
  fs.writeFileSync(path.join(web, 'sw.js'), sw0); etat = 'muet'; let t0 = Date.now(); await page.goto(B + '/', { waitUntil: 'commit' }); const a2 = await app(); const duree = Date.now() - t0;
  ok('1.4 réseau qui ne répond pas : l’application s’ouvre tout de suite (avant : 45 secondes)', a2 && duree < 12000, duree);
  ouvertes.forEach((s) => s.destroy()); await ctx.setOffline(true); await page.goto(B + '/'); ok('1.4 … sans réseau du tout : la copie est toujours celle d’Œnotrack', (await app()) && await page.evaluate(() => /Œnotrack/.test(document.title) && typeof normalizeDb === 'function'));
  await ctx.setOffline(false); etat = 'normal'; await page.goto(B + '/'); await app(); await page.waitForTimeout(1500);
  // nouvelle version : téléchargée une fois derrière, attend, appliquée au démarrage suivant
  const h1 = h0.replace('<!--oenotrack:fin-->', '<!-- version suivante --><!--oenotrack:fin-->'); const corps = h1.slice(h1.indexOf('<!--oenotrack:debut-->') + 22, h1.lastIndexOf('<!--oenotrack:fin-->'));
  const V2 = `${V1}-v2`; fs.writeFileSync(path.join(web, 'index.html'), h1); fs.writeFileSync(path.join(web, 'sw.js'), sw0.replace(V1, V2).replace(/const PAGE_EMPREINTE = '[^']+'/, `const PAGE_EMPREINTE = '${crypto.createHash('sha256').update(corps, 'utf8').digest('base64')}'`));
  retard = 6000; const n0 = pages.length; await page.goto(B + '/'); await app(); await page.keyboard.press('Shift'); // la personne travaille déjà
  const att = await attendre(async () => (await etatSw()).attend, 60000); const nv = () => page.evaluate(() => document.documentElement.innerHTML.includes('<!-- version suivante -->'));
  ok('1.5 nouvelle version : l’ancienne s’ouvre tout de suite, la nouvelle est téléchargée une seule fois derrière et attend, la personne ayant commencé à travailler', att && !(await nv()) && pages.length === n0 + 1, { att, n: pages.length - n0 });
  await page.reload(); await attendre(async () => (await nv()) && !(await etatSw()).attend, 40000); await app();
  ok('1.5 … au démarrage suivant, elle est appliquée ; une seule copie reste ; rien de plus n’est téléchargé', (await nv()) && (await cles()).join() === V2 && pages.length === n0 + 1, [await cles(), pages.length - n0]);

  /* ---------- 2. page chiffrée préparée depuis le site : sa politique de sécurité y est, et elle empêche tout envoi ---------- */
  const html = await page.evaluate(async () => { const K = await auditCodePreparer('ABCD-EFGH-JKLM-NPQR', 1000); return auditPageChiffree({ titre: 'Pièce fictive', nom: 'piece.pdf', mime: 'application/pdf', octets: new Uint8Array([37, 80, 68, 70]), brut: K.brut, info: K.info, langue: 'fr' }); });
  ok('2. page chiffrée préparée depuis le site : politique « default-src none » présente', /<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-/.test(html), html.slice(0, 200));
  const f = path.join(SC, 't301-piece.html'); fs.writeFileSync(f, html); const p2 = await ctx.newPage(); await p2.goto(`file://${f}`); alien = 0; const envoi = await p2.evaluate((u) => fetch(u, { mode: 'no-cors' }).then(() => 'parti', () => 'refusé'), `${B}/vol`);
  ok('2. … ouverte, elle ne peut rien envoyer ; elle se déchiffre avec le code', envoi === 'refusé' && alien === 0 && await (async () => { await p2.fill('#c', 'ABCD-EFGH-JKLM-NPQR'); await p2.click('button[type=submit]'); await p2.waitForTimeout(1200); return /Pièce fictive/.test(await p2.locator('#z').innerText()); })(), envoi);
  ok('site : aucune erreur de page', !errors.length, errors); await ctx.close(); srv.closeAllConnections(); srv.close();
}

/* ---------- 3. étiquettes QR : adresse montrée, avertissement, accord ---------- */
{
  const { browser, page, errors } = await open({ viewport: { width: 1360, height: 900 } }); const ov = () => page.locator('.overlay').last(); const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')));
  const faux = 'https://faux-site.exemple.invalid/o/'; const ecrire = (fn, x) => page.evaluate(([c, v]) => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); new Function('d', 'v', c)(d, v); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); }, [fn, x]);
  await page.waitForTimeout(600); await ecrire('d.settings.qr = { mode: "lien", base: "http://localhost:8080/" };'); await page.reload(); await page.waitForTimeout(1500);
  const etiquettes = async () => { await page.click('#tab-cuverie'); await page.waitForTimeout(400); const c = page.locator('main button', { hasText: 'Cartes' }).first(); if (await c.count()) { await c.click(); await page.waitForTimeout(300); } await page.locator('.tankcard').first().click(); await page.waitForTimeout(500); await ov().locator('button', { hasText: '🏷 Étiquette QR' }).click(); await page.waitForTimeout(500); };
  await etiquettes(); const A = () => ov().locator('.etq-scroll ~ [data-qr-adresse]');
  ok('3.1 sous la planche : l’adresse écrite dans les QR codes, avertissement car ce n’est pas celle du site ouvert', (await A().getAttribute('data-qr-adresse')) === 'ailleurs' && /http:\/\/localhost:8080\//.test(await txt(A())) && /n’est pas celle du site ouvert|Vérifiez cette adresse/.test(await txt(A())), await txt(A()));
  await page.screenshot({ path: SC + '/shots/t301-etiquettes.png' });
  ok('3.1 … jamais imprimée avec les étiquettes', await A().evaluate((e) => e.classList.contains('no-print')));
  await ov().locator('button', { hasText: '⚙ Réglages des QR codes' }).click(); await page.waitForTimeout(200); const R = ov().locator('[data-qr-reglages]'); await R.locator('input').first().fill(faux); await page.waitForTimeout(200);
  ok('3.2 dans son réglage : l’adresse tapée est montrée avec le même avertissement avant d’être enregistrée', /faux-site\.exemple\.invalid/.test(await txt(R.locator('[data-qr-adresse="ailleurs"]'))) && (await db()).settings.qr.base === 'http://localhost:8080/');
  for (let i = 0; i < 4; i += 1) { if (!(await page.locator('.overlay').count())) break; await page.keyboard.press('Escape'); await page.waitForTimeout(200); }
  // adresse reçue par le dossier partagé, sans identifiants : en attente
  await ecrire(`const X = JSON.parse(JSON.stringify(d)); X.settings.qr = { mode: 'lien', base: v }; const F = syncFusion(d, JSON.parse(JSON.stringify(d)), X, {}); syncQuarantaine(d, d, F.db, X, { le: new Date().toISOString(), source: 'Poste fictif' }); d.meta.syncQuarantaine = F.db.meta.syncQuarantaine;`, faux);
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-params'); await page.waitForTimeout(300); await page.click('main button:has-text("Sauvegarde")'); await page.waitForTimeout(500); const Q = page.locator('[data-sync-quarantaine]');
  ok('3.3 adresse changée ailleurs : en attente d’un accord, ancienne et nouvelle montrées, avec ce que cela veut dire', (await Q.locator('[data-sync-quarantaine-item="settings.qr"]').count()) === 1 && /adresse d’avant : http:\/\/localhost:8080\//.test(await txt(Q)) && /adresse reçue : https:\/\/faux-site\.exemple\.invalid/.test(await txt(Q)) && /une étiquette collée reste des années/.test(await txt(Q)) && !/activer les identifiants/.test(await txt(Q)), await txt(Q));
  await page.screenshot({ path: SC + '/shots/t301-accord.png' }); await Q.locator('[data-sync-quarantaine-refuser]').click(); await page.waitForTimeout(500); const d = await db();
  ok('3.3 … refusée : l’adresse d’ici reste, l’ancienne et la nouvelle sont au journal', d.settings.qr.base === 'http://localhost:8080/' && !(d.meta.syncQuarantaine || []).length && (d.audit || []).some((x) => /faux-site/.test(x.resume) && /localhost:8080/.test(x.resume)), (d.audit || []).slice(-1));
  // dates des textes légaux
  await page.evaluate(() => { window.location.hash = '#confidentialite'; }); await page.waitForTimeout(600); const maj = await page.evaluate(() => fmtDate(LEGAL_TEXTES.confidentialite.maj));
  ok('4. confidentialité : date de sa dernière modification (plus le 06/12/2026)', (await txt(ov().locator('[data-legal-maj="confidentialite"]'))).includes(maj) && maj !== '06/12/2026', maj);
  ok('étiquettes : aucune erreur', !errors.filter((x) => !/Failed to load/.test(x)).length, errors); await browser.close();
}

/* ---------- 5. programme de Google au clic ; dictée ; anglais ---------- */
{
  const S = services(); let gis = 0; let lent = 0; const IA = { fournisseur: 'anthropic', cles: { anthropic: 'sk-ant-essai' }, modeles: { anthropic: 'modele-essai' }, usages: { saisie: true }, consentements: {} };
  const routes = async (route, u) => { if (u.startsWith('https://accounts.google.com/gsi/client')) { gis += 1; if (lent) await new Promise((r) => { setTimeout(r, lent); }); } return S.routes(route, u); };
  const init = { content: `try { localStorage.setItem('oenotrack-config', JSON.stringify({ google: { clientId: 'g-id.apps.googleusercontent.com' } })); localStorage.setItem('oenotrack-ia', ${JSON.stringify(JSON.stringify(IA))}); window.webkitSpeechRecognition = function () { this.start = function () {}; this.stop = function () {}; this.abort = function () {}; }; } catch (e) {}` };
  const { browser, page, errors } = await open({ reel: true, https: true, routes, init, viewport: { width: 1360, height: 900 } }); const sauvegarde = async (t) => { await page.click('#tab-params'); await page.waitForTimeout(300); await page.click(`main button:has-text("${t || 'Sauvegarde'}")`); await page.waitForTimeout(900); };
  await sauvegarde(); ok('5.1 Sauvegarde & Drive affichée : rien n’est demandé à Google', gis === 0 && (await page.locator('[data-fournisseur="google"]').count()) === 1, gis);
  await page.locator('[data-fournisseur="google"] button.btn').click(); await page.waitForTimeout(1500); const fen = page.locator('.overlay').last();
  ok('5.2 « Se connecter » : programme de Google chargé une fois, sa fenêtre s’ouvre dans la foulée', gis === 1 && await page.evaluate(() => window.__gisAppels === 1) && /dossier/i.test(await txt(fen)), gis);
  await fen.locator('input[aria-label="Nom du nouveau dossier"]').fill('Œnotrack – Domaine'); await fen.locator('button', { hasText: 'Créer ici' }).click(); await page.waitForTimeout(700); await page.locator('.overlay').last().locator('.sheet-f button', { hasText: 'Utiliser' }).click(); await page.waitForTimeout(1800);
  await page.reload(); await page.waitForTimeout(2000); ok('5.3 dossier Google déjà relié : programme prêt dès l’ouverture (reconnexion en un clic)', gis === 2 && !!S.gBase(), gis);
  await page.click('#tab-ops'); await page.waitForTimeout(400); if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); }
  ok('5.4 dictée : où part le son, écrit à côté du micro', /votre navigateur peut envoyer le son à son éditeur/.test(await txt(page.locator('[data-dictee-aide]').first()).catch(() => '')));
  await page.evaluate(() => localStorage.setItem('oenotrack-langue', 'en')); await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-ops'); await page.waitForTimeout(400); if (!(await page.locator('[data-nouvelle-op-panneau]').count())) { await page.locator('[data-nouvelle-op]').first().click(); await page.waitForTimeout(400); }
  ok('5.5 anglais : aide de la dictée traduite', /your browser may send the sound/.test(await txt(page.locator('[data-dictee-aide]').first()).catch(() => '')));
  ok('Google : aucune erreur', !errors.filter((x) => !/Failed to load/.test(x)).length, errors); await browser.close();
  // programme trop lent : la fenêtre serait bloquée → un second appui, demandé en clair
  lent = 6500; gis = 0; const o2 = await open({ reel: true, https: true, routes, init }); const pg = o2.page; await pg.click('#tab-params'); await pg.waitForTimeout(300); await pg.click('main button:has-text("Sauvegarde")'); await pg.waitForTimeout(700); const b = pg.locator('[data-fournisseur="google"] button.btn'); await b.click(); await pg.waitForTimeout(7300);
  const dit = await pg.locator('body').innerText(); const n1 = await pg.evaluate(() => window.__gisAppels || 0); await b.click(); await pg.waitForTimeout(1200);
  ok('5.6 programme arrivé trop tard : un second appui est demandé, et il suffit', /La connexion à Google est prête : appuyez de nouveau/.test(dit) && n1 === 0 && gis === 1 && await pg.evaluate(() => window.__gisAppels === 1), [n1, gis]);
  await o2.browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nt301 : tout est passé'); process.exit(ko ? 1 : 0);
