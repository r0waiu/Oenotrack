// Harnais UI : sert dist/cuverie.html (enveloppé ; OENOTRACK_HTML=chemin : un autre fichier produit), CDN remplacés par des copies locales. Usage: node test/ui.mjs [script.mjs]
import { createRequire } from 'module'; import fs from 'fs'; import path from 'path';
const require = createRequire(import.meta.url);
const { chromium } = require('/opt/npm-tools/node_modules/playwright');
const dir = path.dirname(new URL(import.meta.url).pathname);
const page0 = fs.readFileSync(process.env.OENOTRACK_HTML || path.join(dir, '..', 'dist', 'cuverie.html'), 'utf8'); // OENOTRACK_HTML : autre fichier produit (build.mjs --sortie=…), pour essayer sans toucher à dist/
// 0.38.0-alpha.1 : React et les bibliothèques sont vérifiés par leur empreinte (integrity) ; le harnais sert des copies de test (React
// de test/shim, tableur simulé) : attributs integrity retirés de la page, et propriété integrity neutralisée sauf opts.sri (test des refus)
// 0.58.0-alpha.2 : politique de sécurité du fichier seul (build.mjs) retirée, comme les attributs integrity — la page est servie enveloppée sur
// http://app.test/ avec des copies de test (une balise CSP dans <body> serait ignorée par le navigateur, avec une erreur en console)
const htmlSri = '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,minimum-scale=1"></head><body>' + page0.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\n?/, '') + '</body></html>';
const html = htmlSri.replace(/ integrity="sha384-[^"]+"/g, '');
export async function open(opts = {}) {
  const browser = await chromium.launch();
  // navigateur en français par défaut (0.24.0-alpha.1 : la langue de la toute première ouverture suit celle du navigateur) ; opts.locale pour les autres
  const ctx = await browser.newContext({ viewport: opts.viewport || { width: 1280, height: 900 }, colorScheme: opts.dark ? 'dark' : 'light', deviceScaleFactor: 1, isMobile: !!opts.mobile, hasTouch: !!opts.mobile, locale: opts.locale || 'fr-FR' });
  // opts.date : date et heure figées (Date, todayISO) pour les tests qui en dépendent (plans d'hygiène), les minuteries tournent normalement
  if (opts.date) await ctx.clock.setFixedTime(new Date(opts.date));
  // 0.34.0-alpha.1 : Cuverie, Opérations et À réaliser sont des sous-onglets de « Vinification » ; un clic sur l'un d'eux depuis un autre
  // onglet passe d'abord par « Vinification » (les tests écrits avant restent valables)
  const n0 = ctx.newPage.bind(ctx); ctx.newPage = async () => vinification(await n0());
  const page = await ctx.newPage();
  const errors = [];
  await preparer(page, opts, errors);
  await page.goto(opts.https ? 'https://app.test/' : 'http://app.test/'); await page.waitForTimeout(1200);
  // 0.38.0-alpha.3 : autre onglet de la même session (même stockage), préparé comme le premier (onglet unique)
  ctx.autreOnglet = async (errs) => { const p = await ctx.newPage(); await preparer(p, opts, errs || errors); return p; };
  return { browser, page, errors, ctx };
}
async function preparer(page, opts, errors) {
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  const BASE = opts.https ? 'https://app.test/' : 'http://app.test/';
  await page.route('**/*', async (route) => {
    const u = route.request().url();
    if (opts.routes) { const fait = await opts.routes(route, u); if (fait) return undefined; }
    if (u.startsWith(BASE) && /config\.json/.test(u)) return route.fulfill({ contentType: 'application/json', body: '{}' });
    if (u.startsWith(BASE)) return route.fulfill({ contentType: 'text/html', body: opts.sri ? htmlSri : html });
    if (u.includes('react-dom') ) return route.fulfill({ contentType: 'text/javascript', body: '' });
    if (u.includes('/react/') || u.includes('/react@')) return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(dir, 'shim', 'react-shim.js'), 'utf8') });
    if (u.includes('tailwindcss')) return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync(path.join(dir, 'shim', 'tw.js'), 'utf8') });
    if (u.includes('maplibre-gl')) { const f = u.includes('worker') ? 'maplibre-gl-csp-worker.js' : u.endsWith('.css') ? 'maplibre-gl.css' : 'maplibre-gl-csp.js'; return route.fulfill({ contentType: f.endsWith('.css') ? 'text/css' : 'text/javascript', headers: { 'access-control-allow-origin': '*' }, body: fs.readFileSync('/opt/npm-tools/node_modules/maplibre-gl/dist/' + f) }); } // 0.55
    if (u.includes('pdf-lib')) return route.fulfill({ contentType: 'text/javascript', body: fs.readFileSync('/opt/npm-tools/node_modules/pdf-lib/dist/pdf-lib.min.js', 'utf8') });
    if (u.includes('xlsx')) return route.fulfill({ contentType: 'text/javascript', body: 'window.XLSX={utils:{book_new(){return{}},aoa_to_sheet(){return{}},book_append_sheet(){}},write(){return new Uint8Array(1)}};' });
    if (u.includes('fonts.g')) return route.fulfill({ contentType: 'text/css', body: '' });
    return route.abort();
  });
  await page.exposeFunction('__saveTest', (name, b64) => { fs.mkdirSync((process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/dl', { recursive: true }); fs.writeFileSync((process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests') + '/dl/' + name, Buffer.from(b64, 'base64')); return true; });
  // page d'accueil (0.23.0-alpha.1) : considérée comme déjà vue, sauf pour les tests de l'accueil (opts.accueil)
  if (!opts.accueil) await page.addInitScript(() => { try { if (!localStorage.getItem('oenotrack-accueil')) localStorage.setItem('oenotrack-accueil', 'vu'); } catch (e) { /* ignoré */ } });
  // 0.38.0-alpha.1 : la base et les secrets sont chiffrés par le coffre de l'appareil ; pour les tests écrits avant, localStorage.getItem
  // d'une clé chiffrée rend la copie claire tenue par l'application (crochet de test __coffreClair) ; localStorage.__brut(k) lit l'enveloppe
  if (!opts.sri) await page.addInitScript(() => { try { Object.defineProperty(HTMLScriptElement.prototype, 'integrity', { configurable: true, get() { return ''; }, set() { /* copies de test */ } }); } catch (e) { /* ignoré */ } });
  await page.addInitScript(() => {
    window.__oenotrackTests = true; const g = Storage.prototype.getItem;
    Storage.prototype.__brut = function (k) { return g.call(this, k); };
    Storage.prototype.getItem = function (k) { const v = g.call(this, k); if (this === window.localStorage && typeof v === 'string' && v.indexOf('"oenotrack-coffre"') >= 0 && v.indexOf('"oenotrack-coffre"') < 600 && typeof window.__coffreClair === 'function') { const c = window.__coffreClair(k); if (c != null) return c; } return v; };
  });
  // 0.52.0-alpha.1 : documents réglementaires expérimentaux (DRM, déclarations de tirage) désactivés par défaut dans l'application ; les
  // tests écrits avant les retrouvent activés (crochet __docsExperimentaux), sauf open({ experimental: false }) qui garde le vrai défaut
  if (opts.experimental !== false) await page.addInitScript(() => { window.__docsExperimentaux = true; });
  // 0.126.0-alpha.2 : opts.reel — le jeu d'exemple s'ouvre sans sa marque, comme une base de l'exploitation (le jeu d'exemple n'est jamais
  // envoyé dans un dossier ni réuni : les tests de synchronisation partent d'une base « réelle »)
  if (opts.reel) await page.addInitScript(() => { window.__baseSansExemple = true; });
  // 0.132.0-alpha.1 : l'application ouvre le jeu d'exemple « maison à deux vignobles » ; les tests écrits avant sont réglés sur le jeu
  // d'exemple d'origine (crochet __jeuHistorique), sauf open({ jeu: 'complet' }) qui garde le jeu de l'application
  if (opts.jeu !== 'complet') await page.addInitScript(() => { window.__jeuHistorique = true; });
  if (opts.init) await page.addInitScript(opts.init);
}
// 0.76.0-alpha.1 : cinq espaces métier (Vendanges, Vinification, Bouteilles, Qualité & stocks, Traçabilité & registres) ; un module seul
// dans son espace (Pressoir) n'a pas de sous-onglet : cliquer l'espace suffit ; Paramètres est dans l'en-tête (⚙, #tab-params), au
// téléphone dans le menu de la barre du bas
// 0.84.0-alpha.1 : espace « Bouteilles » retiré (Tirages, Cave, Dégorgement, Mise en bouteille : entrées seules) ; au bureau (au-delà de
// 900 px), menu latéral : tous les #tab-<espace> et #tab-<module> y sont visibles
const ESPACES = { vendanges: ['pressoir'], vinification: ['cuverie', 'ops', 'previsions', 'plan'], labo: ['analyses', 'degustation'], entretien: ['hygiene', 'equipements'], tracabilite: ['trace', 'registres'] }; // 0.97.0-alpha.1
export const espaceDe = (m) => Object.keys(ESPACES).find((g) => ESPACES[g].includes(m)) || m;
export function vinification(page) {
  if (page.__vinif) return page; page.__vinif = true; hdrPatcher(page); const c0 = page.click.bind(page);
  page.click = async (sel, o) => {
    const m = typeof sel === 'string' ? /^#tab-([a-z]+)$/.exec(sel) : null;
    if (m && !(await page.locator(sel).isVisible().catch(() => false))) {
      if (m[1] === 'params') {
        if (await page.locator('[data-barre-basse-item="menu"]').isVisible().catch(() => false)) { await c0('[data-barre-basse-item="menu"]'); await page.waitForTimeout(200); await c0('[data-menu-module="params"]'); await page.waitForTimeout(250); return undefined; }
      } else if (await page.locator('[data-barre-basse-item="menu"]').isVisible().catch(() => false) && !(await page.locator('#tab-' + espaceDe(m[1])).isVisible().catch(() => false))) {
        // 0.93.0-alpha.1 (audit E-M9) : au téléphone, plus de barre des espaces — module (ou premier module d'un espace) ouvert par le menu de la barre du bas
        await c0('[data-barre-basse-item="menu"]'); await page.waitForTimeout(200);
        const mod = page.locator(`[data-menu-module="${m[1]}"]`); if (await mod.count()) await mod.first().click(); else await page.locator(`[data-menu-espace="${m[1]}"] [data-menu-module]`).first().click();
        await page.waitForTimeout(250); if (m[1] === 'ops') await ouvrirChoixOps(page); return undefined;
      } else {
        const g = espaceDe(m[1]);
        if (g !== m[1] && (await page.locator('#tab-' + g).count())) {
          const dansMenu = !page.__garderSouris && await page.locator('#tab-' + g).evaluate((el) => !!el.closest('[data-menu-lateral]')).catch(() => false);
          await c0('#tab-' + g); if (dansMenu) await sortirMenu(page); await page.waitForTimeout(150);
          if (!(await page.locator(sel).count())) { if (m[1] === 'ops') await ouvrirChoixOps(page); return undefined; }
        }
      }
    }
    if (typeof sel === 'string') await hdrOuvrir(page, page.locator(sel));
    const r = await c0(sel, o);
    // 0.86.0-alpha.3 : depuis 0.86.0-alpha.2, le rail du menu latéral reste déplié tant que la souris est dessus (par-dessus le début de la
    // page) ; après un clic sur une entrée du menu, la souris part sur la page comme le ferait une personne (t152 teste le maintien déplié)
    if (m && !page.__garderSouris && await page.locator(sel).evaluate((el) => !!el.closest('[data-menu-lateral]')).catch(() => false)) await sortirMenu(page);
    // 0.48.0-alpha.1 : les familles d'opérations sont dans le sélecteur « ＋ Nouvelle opération » ; un clic sur #tab-ops l'ouvre (les tests
    // écrits avant, qui cliquent directement un bouton d'opération, restent valables ; t93 teste la page fermée avec locator().click())
    if (sel === '#tab-ops') await ouvrirChoixOps(page);
    return r;
  };
  return page;
}
// 0.86.0-alpha.3 : souris posée sur la page, hors du menu latéral (qui se replie)
async function sortirMenu(page) { const v = page.viewportSize() || { width: 1280, height: 900 }; await page.mouse.move(v.width - 40, Math.round(v.height / 2)); }
// 0.76.0-alpha.1 : sauvegarde, stockage, thème, visite guidée sont dans « ⋯ » de l'en-tête — un test qui clique l'un d'eux l'ouvre d'abord
// 0.199.0-alpha.1 : au téléphone, « Filtres et outils » et « ＋ Saisir une opération » sont repliés — un test qui vise un bouton rangé dedans déplie d'abord
const REPLIS_TEL = ['[data-cuverie-outils]', '[data-saisir-tel]', '[data-analyses-filtres]'].map((x) => `details${x}:not([open])`).join(',');
async function hdrOuvrir(page, loc) {
  const replie = await loc.first().evaluate((el, R) => { const d = el.closest(R); if (!d || el.closest('summary') === d.querySelector('summary')) return false; const s = d.querySelector('summary'); s.click(); return true; }, REPLIS_TEL, { timeout: 1500 }).catch(() => false);
  if (replie) await page.waitForTimeout(200);
  const cache = await loc.first().evaluate((el) => { const s = el.closest('#hdr-status'); return !!s && !(el.offsetWidth || el.offsetHeight); }, null, { timeout: 1500 }).catch(() => false);
  if (cache) { await page.locator('[data-hdr-plus]').first().click().catch(() => {}); await page.waitForTimeout(150); }
}
let hdrPatche = false;
function hdrPatcher(page) {
  if (hdrPatche) return; hdrPatche = true;
  const proto = Object.getPrototypeOf(page.locator('body'));
  const orig = proto.click;
  proto.click = async function (...a) {
    const p = this.page();
    // « Comment faire ? » : au téléphone, dans le menu de la barre du bas
    // 0.93.0-alpha.1 (audit E-M9) : au téléphone la barre des espaces est masquée — un espace ou un module visé par son bouton masqué
    // (page.locator('#tab-…').click()) est ouvert par le menu de la barre du bas
    const cache = await this.first().evaluate((el) => (el.offsetWidth || el.offsetHeight ? '' : el.matches('[data-aide-bouton]') ? 'aide' : /^tab-[a-z]+$/.test(el.id || '') && el.closest('.navbar') ? el.id.slice(4) : ''), null, { timeout: 1500 }).catch(() => '');
    if (cache && await p.locator('[data-barre-basse-item="menu"]').isVisible().catch(() => false)) {
      await orig.call(p.locator('[data-barre-basse-item="menu"]')); await p.waitForTimeout(250);
      if (cache === 'aide') return orig.call(p.locator('[data-menu-aide]'));
      const mod = p.locator(`[data-menu-module="${cache}"]`); const r = await orig.call((await mod.count()) ? mod.first() : p.locator(`[data-menu-espace="${cache}"] [data-menu-module]`).first()); await p.waitForTimeout(250); return r;
    }
    await hdrOuvrir(p, this);
    // 0.86.0-alpha.3 : clic sur une entrée du menu latéral → souris posée ensuite sur la page (sauf page.__garderSouris : t152 teste le maintien)
    const menu = !p.__garderSouris && await this.first().evaluate((el) => !!el.closest('[data-menu-lateral]'), null, { timeout: 1500 }).catch(() => false);
    const r = await orig.apply(this, a); if (menu) await sortirMenu(p); return r;
  };
}
async function ouvrirChoixOps(page) { await page.waitForTimeout(150); const b = page.locator('main [data-nouvelle-op][aria-expanded="false"]'); if (await b.count().catch(() => 0)) await b.first().click().catch(() => {}); }
// Saisie avec autocomplétion : écrit le texte puis clique la proposition correspondante
export async function pick(page, input, text, choice) {
  await input.click(); await input.fill(text); await page.waitForTimeout(120);
  const box = input.locator('xpath=..');
  const opt = box.locator('[role=option]', { hasText: choice || text }).first();
  await opt.click(); await page.waitForTimeout(80);
}
// 0.50.0-alpha.1 : Paramètres › 🍇 Vignoble — ouvrir une étape (texte de l'onglet : « Région », « Types de vins », « Communes »,
// « Parcelles », « Adaptations »…) ; régler la région (confirmation acceptée) et les types de vins cochés à la main
export async function vignoble(page, etape) {
  if (!(await page.locator('[data-vignoble]').count())) { await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="profil"]').click(); await page.waitForTimeout(400); }
  if (etape) { await page.locator('[data-vignoble] [role=tab]', { hasText: etape }).first().click(); await page.waitForTimeout(300); }
}
export async function vignobleRegion(page, region) {
  await vignoble(page, 'Région'); const sel = page.locator('select[data-vignoble-region]');
  if ((await sel.inputValue()) !== region) { await sel.selectOption(region); await page.waitForTimeout(300); if (await page.locator('[data-cfm-ok]').count()) { await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(500); } }
}
export async function reglerVignoble(page, region, types) {
  await vignobleRegion(page, region); await vignoble(page, 'Types de vins');
  const auto = page.locator('[data-types-auto]'); if (await auto.isChecked()) { await auto.uncheck(); await page.waitForTimeout(400); }
  const T = ['effervescent', 'blanc', 'rose', 'rouge', 'ancestrale', 'doux', 'cuve_close'];
  for (const ty of T.filter((x) => types.includes(x))) { const c = page.locator(`[data-profil-types] input[data-type="${ty}"]`); if (!(await c.isChecked())) { await c.click(); await page.waitForTimeout(300); } }
  for (const ty of T.filter((x) => !types.includes(x))) { const c = page.locator(`[data-profil-types] input[data-type="${ty}"]`); if (await c.isChecked()) { await c.click(); await page.waitForTimeout(300); } }
}
// 0.76.0-alpha.1 : onglets affichés comme avant les espaces — Vinification gardé, les autres espaces comptés pour leurs modules (dans leur
// ordre), Paramètres (⚙ de l'en-tête) en dernier ; pour les tests écrits avant, qui comptaient les onglets de la barre
// 0.76.0-alpha.1 : onglet en cours — module (sous-onglet), espace qui le contient, ou Paramètres (en-tête : aria-current)
export const ongletChoisi = (page, id) => page.evaluate(([id, esp]) => { const el = document.getElementById('tab-' + id) || document.getElementById('tab-' + esp); return !!el && (el.getAttribute('aria-selected') === 'true' || !!el.getAttribute('aria-current')); }, [id, espaceDe(id)]);
export const ongletsAffiches = (page) => page.evaluate(() => [...[...document.querySelectorAll('.navtabs :is([role=tab], .menu-lat-item):not([data-niveau="module"])')].flatMap((x) => { const id = x.id.replace('tab-', ''); const m = x.getAttribute('data-onglet-membres'); return id === 'vinification' || !m ? [id] : m.split(' '); }), ...(document.querySelector('header #tab-params') ? ['params'] : [])]);
// 0.79.0-alpha.1 (audit des fréquences, lot 2) : la fréquence d'une ligne du plan de nettoyage se choisit dans une fiche (FreqChoixSheet)
// f = fiche de la ligne ; i = rang de la fréquence ; v = valeur (type, « p:<règle> », « m:<moment> », « +regle »)
export async function freqChoisir(f, i, v) {
  const page = f.page(); await f.locator(`[data-frequence-choix="${i}"]`).click(); await page.waitForTimeout(250);
  await page.locator('[data-freq-choix]').last().locator(`[data-freq-option="${v}"]`).first().click(); await page.waitForTimeout(200);
}
// onglets et libellés proposés (la fiche est refermée ensuite)
export async function freqOptions(f, i) {
  const page = f.page(); await f.locator(`[data-frequence-choix="${i}"]`).click(); await page.waitForTimeout(250);
  const S = page.locator('[data-freq-choix]').last();
  const onglets = (await S.locator('[data-freq-onglet]').allInnerTexts()).map((x) => x.replace(/\s+\d+$/, '').trim());
  const options = await S.locator('[data-freq-option]').evaluateAll((L) => L.map((b) => ({ value: b.getAttribute('data-freq-option'), text: (b.querySelector('b') || b).textContent })));
  await page.keyboard.press('Escape'); await page.waitForTimeout(200); return { onglets, options };
}
// atelier d'une règle : déclencheur ou condition ajouté depuis la liste « ＋ Ajouter… »
export async function regleAjouter(f, quoi, type) {
  const page = f.page(); await f.locator(`[data-regle-ajouter-${quoi}-ouvrir]`).click(); await page.waitForTimeout(150);
  await page.locator(`[data-regle-ajouter-${quoi}="${type}"]`).first().click(); await page.waitForTimeout(150);
}

// 0.188.0-alpha.1 : pages Registres et Déclarations, Chercher et Contrôles (identifiants, aucune langue)
export async function registre(page, id) {
  await page.click('#tab-registres'); await page.waitForTimeout(400); await page.locator('main [role=tab]').first().click(); await page.waitForTimeout(300);
  if (await page.locator('[data-reg-retour]').count()) { await page.locator('[data-reg-retour]').first().click(); await page.waitForTimeout(300); }
  if (id) { const q = page.locator('[data-reg-recherche]'); if ((await q.count()) && (await q.inputValue())) { await q.fill(''); await page.waitForTimeout(200); } await page.locator(`[data-reg-carte="${id}"]`).first().click(); await page.waitForTimeout(600); }
}
export async function declaration(page, vue) {
  await page.click('#tab-registres'); await page.waitForTimeout(400); const t = page.locator('main [role=tab]').nth(1); await t.click(); await page.waitForTimeout(400);
  if (vue) { await page.locator(`[data-decl-ouvrir="${vue}"]`).first().click(); await page.waitForTimeout(700); }
}
export async function tracabilite(page, vue) { // '' ou 'chercher' : la recherche ; 'audit', 'conformite', 'documents' : page Contrôles
  await page.click('#tab-trace'); await page.waitForTimeout(400); const c = vue && vue !== 'chercher'; await page.locator('main [role=tab]').nth(c ? 1 : 0).click(); await page.waitForTimeout(400);
  if (c) { await page.locator(`[data-controles-vue="${vue}"]`).first().click(); await page.waitForTimeout(500); }
}
