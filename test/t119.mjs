// 0.58.0-alpha.2 (lot D) : mise à jour silencieuse de l'application au démarrage (service worker du paquet web : page fixe puis hors ligne
// → l'application, installation ratée qui garde l'ancienne copie, version qui attend appliquée au démarrage suivant, garde anti-boucle) ;
// bulletin d'analyses « valeur + unité » dans une même case et résultats non chiffrés ; recherche d'appellations (« St-Émilion »,
// « Côte-Rôtie ») ; date du relevé des cahiers des charges ; anglais. Paquet web servi en local (lancer python3 tools/paquet-web.py avant).
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path'; import http from 'http';
import { open, vignoble } from './ui.mjs';
const require = createRequire(import.meta.url); const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const dir = path.dirname(new URL(import.meta.url).pathname); const src = path.join(dir, '..', 'dist', 'web', 'oenotrack-web');
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');

// ---- 1. service worker : copie du paquet web servie sur un port propre au test (sw.js modifiable, panne simulée)
const web = path.join(SC, 't119-web'); fs.rmSync(web, { recursive: true, force: true }); fs.cpSync(src, web, { recursive: true });
const sw0 = fs.readFileSync(path.join(web, 'sw.js'), 'utf8'); const V1 = /const VERSION = '([^']+)'/.exec(sw0)[1];
const version = (v) => fs.writeFileSync(path.join(web, 'sw.js'), sw0.replace(V1, v));
let panne = false;
const types = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.txt': 'text/plain', '.woff2': 'font/woff2', '.wasm': 'application/wasm' };
const srv = http.createServer((q, r) => { let p = decodeURIComponent(q.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html'; const f = path.join(web, p);
  if (panne && p === '/icone-192.png') { r.writeHead(500); r.end(); return; }
  if (!f.startsWith(web) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { r.writeHead(404); r.end(); return; }
  r.writeHead(200, { 'Content-Type': types[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-store' }); r.end(fs.readFileSync(f)); });
const PORT = 8919; await new Promise((res) => srv.listen(PORT, res)); const B = `http://localhost:${PORT}`;
const browser = await chromium.launch(); const ctx = await browser.newContext({ viewport: { width: 1280, height: 860 }, serviceWorkers: 'allow', locale: 'fr-FR' });
await ctx.route('**/*', (route) => (route.request().url().startsWith(B) ? route.continue() : route.abort()));
const page = await ctx.newPage(); const errors = []; let chargements = 0;
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message)); page.on('load', () => { chargements += 1; });
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
const cles = () => page.evaluate(() => caches.keys().then((k) => k.filter((x) => x.startsWith('oenotrack-')).sort()));
const estApp = () => page.evaluate(() => !!document.querySelector('meta[name="oenotrack-bibliotheques"]'));
const etat = () => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return { active: !!(r && r.active), waiting: !!(r && r.waiting), installing: !!(r && r.installing), ctrl: !!navigator.serviceWorker.controller }; });
const maj = () => page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); try { await r.update(); } catch (e) { return 'refus:' + e.message; } return 'ok'; });
const attendre = async (f, ms = 12000) => { const t0 = Date.now(); while (Date.now() - t0 < ms) { if (await f()) return true; await page.waitForTimeout(250); } return false; };

await page.goto(B + '/'); await page.waitForTimeout(1500);
await attendre(async () => (await etat()).active); await page.reload(); await page.waitForTimeout(1500);
let e0 = await etat(); let k0 = await cles();
ok('1 : première installation : service worker actif, page contrôlée, une seule copie hors ligne', e0.active && e0.ctrl && !e0.waiting && k0.join() === V1, { e0, k0 });
ok('1 : pages fixes mises en cache sous leur propre adresse à l’installation', await page.evaluate(async (v) => { const c = await caches.open(v); return !!(await c.match('./confidentialite.html')) && !!(await c.match('./index.html')); }, V1));
// D2 : page fixe ouverte, puis hors ligne → l'application (plus la politique de confidentialité)
await page.goto(B + '/confidentialite.html'); await page.waitForTimeout(800);
const conf = await page.title();
await ctx.setOffline(true);
await page.goto(B + '/'); await page.waitForTimeout(1500);
ok('2 : page fixe ouverte puis, hors ligne, « / » ouvre l’application (pas la politique de confidentialité)', await estApp(), [conf, await page.title()]);
await page.goto(B + '/confidentialite.html'); await page.waitForTimeout(800);
ok('2 : hors ligne, la page fixe s’ouvre sous sa propre adresse', !(await estApp()) && (await page.title()) === conf, await page.title());
await ctx.setOffline(false); await page.goto(B + '/'); await page.waitForTimeout(1200);
// D4 : installation ratée (fichier du cœur indisponible) → annulée, l'ancienne copie reste
panne = true; version(V1 + '-panne');
await maj(); await page.waitForTimeout(3000);
let e1 = await etat(); let k1 = await cles();
ok('3 : installation ratée (fichier du cœur en erreur) : annulée, l’ancienne copie hors ligne reste seule', !e1.waiting && !e1.installing && e1.active && k1.join() === V1, { e1, k1 });
await ctx.setOffline(true); await page.reload(); await page.waitForTimeout(1500);
ok('3 : … l’application s’ouvre toujours hors ligne', await estApp());
await ctx.setOffline(false); panne = false;
// choix validé : nouvelle version téléchargée en arrière-plan, qui attend ; appliquée au démarrage suivant (un seul rechargement)
version(V1); await page.goto(B + '/'); await page.waitForTimeout(2500); // démarrage terminé (version en ligne = version active)
const V2 = V1 + '-v2'; version(V2); await page.evaluate(() => { window.__marque119 = 1; });
await maj(); const att = await attendre(async () => (await etat()).waiting);
let k2 = await cles();
ok('4 : nouvelle version téléchargée en arrière-plan : elle attend, ne prend pas le contrôle en pleine session (page intacte, ancienne copie gardée)', att && (await page.evaluate(() => window.__marque119 === 1)) && k2.includes(V1) && k2.includes(V2), { k2, e: await etat() });
chargements = 0; await page.reload(); await attendre(async () => chargements >= 2 && !(await etat()).waiting, 15000); await page.waitForTimeout(1500);
let e3 = await etat(); let k3 = await cles();
ok('4 : démarrage suivant : version appliquée avant toute saisie (un seul rechargement automatique), anciennes copies effacées', !e3.waiting && e3.active && e3.ctrl && k3.join() === V2 && chargements === 2, { e3, k3, chargements });
ok('4 : … garde anti-boucle notée pour cet onglet', await page.evaluate(() => !!sessionStorage.getItem('oenotrack-sw-maj')));
// garde anti-boucle : une tentative récente dans cet onglet → pas de nouveau rechargement
const V3 = V1 + '-v3'; version(V3); await maj(); await attendre(async () => (await etat()).waiting);
chargements = 0; await page.reload(); await page.waitForTimeout(4000);
ok('5 : tentative récente dans cet onglet : pas de nouveau rechargement (la version attend encore)', (await etat()).waiting && chargements === 1, { chargements, e: await etat() });
await page.evaluate(() => sessionStorage.removeItem('oenotrack-sw-maj'));
chargements = 0; await page.reload(); await attendre(async () => chargements >= 2 && !(await etat()).waiting, 15000); await page.waitForTimeout(1200);
ok('5 : garde levée (nouveau démarrage) : version appliquée', !(await etat()).waiting && (await cles()).join() === V3 && (await estApp()), await cles());
// version arrivée en pleine session : rien n'est appliqué avant le prochain démarrage
const V4 = V1 + '-v4'; version(V4); await maj(); await attendre(async () => (await etat()).waiting);
await page.evaluate(() => sessionStorage.removeItem('oenotrack-sw-maj'));
ok('6 : en pleine session (version arrivée après le démarrage) : rien n’est rechargé', (await etat()).waiting && (await cles()).includes(V3));
ok('service worker : aucune erreur de page', !errors.length, errors);
await browser.close(); srv.close(); fs.rmSync(web, { recursive: true, force: true });

// ---- 2. application : bulletin « valeur + unité », appellations, relevé, anglais
const { browser: b2, page: p2, errors: err2 } = await open({ date: '2026-11-28T10:00:00' });
const BUL = path.join(SC, 't119-bulletin.txt');
fs.writeFileSync(BUL, 'LABORATOIRE OENOLOGIQUE DE DEMONSTRATION\nBulletin d’analyses n° 26-0119\nEchantillon : Cuve 10\nSO2 libre   21 mg/L\nTAV   11,52 % vol\nAcidité totale : 4,10 g/L H2SO4\nSucres   traces   g/L   0,2\nDensité optique 420 nm   0,152\n');
await p2.click('#tab-analyses'); await p2.waitForTimeout(500);
await p2.locator('input[aria-label="Bulletins d’analyses à importer"]').setInputFiles(BUL);
for (let i = 0; i < 60; i += 1) { await p2.waitForTimeout(300); if (await p2.locator('[data-bulletin-revue]').count()) break; } await p2.waitForTimeout(400);
const val = (nom) => p2.locator(`input[aria-label="Valeur ${nom}"]`).first().inputValue({ timeout: 2000 }).catch(() => null);
ok('7 : bulletin — « SO2 libre   21 mg/L », « TAV   11,52 % vol », « Acidité totale : 4,10 g/L » (valeur et unité dans une même case) lus', (await val('SO₂ libre')) === '21' && (await val('TAV acquis')) === '11,52' && /^4,10?$/.test(await val('AT')), [await val('SO₂ libre'), await val('TAV acquis'), await val('AT')]);
ok('7 : … « traces » : aucune valeur de sucres (la limite 0,2 n’est pas reprise), signalé ; densité optique pas prise pour la masse volumique', (await val('Sucres (glucose + fructose)')) === null && /Sucres : traces/.test(await txt(p2.locator('[data-bulletin-nd]').first())) && (await val('Densité (masse volumique à 20 °C)')) === null);
await p2.screenshot({ path: SC + '/shots/t119-bulletin.png' });
await p2.keyboard.press('Escape'); await p2.waitForTimeout(400);
if (await p2.locator('[data-cfm-ok]').count()) { await p2.locator('[data-cfm-ok]').click(); await p2.waitForTimeout(300); }
await vignoble(p2, 'Appellations');
if (await p2.locator('[data-vignoble-relier]').count()) { await p2.locator('[data-vignoble-relier]').click(); await p2.waitForTimeout(500); }
{ const champ = p2.locator('[data-vignoble-ref="champagne:champagne"] input'); if (await champ.count() && !(await champ.isChecked())) { await champ.check(); await p2.waitForTimeout(500); } }
const chercher = async (q) => { await p2.locator('[data-vignoble-recherche]').fill(q); await p2.waitForTimeout(500); return txt(p2.locator('[data-vignoble]')); };
let tv = await chercher('St-Émilion');
ok('8 : recherche « St-Émilion » → Saint-Emilion (autre région)', /Saint-Emilion/.test(tv), tv.slice(0, 300));
tv = await chercher('Côte-Rôtie'); ok('8 : recherche « Côte-Rôtie » → Côte Rôtie', /Côte Rôtie/.test(tv));
tv = await chercher('Crémant d’Alsace'); ok('8 : recherche « Crémant d’Alsace » (apostrophe courbe) → Crémant d’Alsace', /Crémant d'Alsace/.test(tv));
await p2.locator('[data-vignoble-recherche]').fill(''); await p2.waitForTimeout(300);
const cdc = p2.locator('[data-vignoble-cdc]').first();
if (await cdc.count()) { await cdc.click(); await p2.waitForTimeout(500); ok('9 : fiche du cahier des charges : date du relevé lue dans les données', /Relevé du 28\/11\/2026/.test(await txt(p2.locator('[data-cdc-releve]')))); await p2.keyboard.press('Escape'); await p2.waitForTimeout(300); }
else ok('9 : fiche du cahier des charges proposée (appellation reliée)', false);
await p2.locator('footer [data-langue]').selectOption('en'); await p2.waitForTimeout(500);
await vignoble(p2, 'Appellations'); const cdc2 = p2.locator('[data-vignoble-cdc]').first(); await cdc2.click(); await p2.waitForTimeout(500);
ok('10 : anglais — date du relevé traduite', /Recorded on 28\/11\/2026/.test(await txt(p2.locator('[data-cdc-releve]'))), await txt(p2.locator('[data-cdc-releve]')).catch(() => ''));
await p2.keyboard.press('Escape'); await p2.waitForTimeout(300);
tv = await chercher('St-Émilion'); ok('10 : anglais — recherche « St-Émilion »', /Saint-Emilion/.test(tv));
ok('application : aucune erreur de page', !err2.length, err2);
await b2.close();
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUT EST BON (t119)'); process.exit(ko ? 1 : 0);
