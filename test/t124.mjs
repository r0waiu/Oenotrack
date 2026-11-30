// 0.61.0-alpha.1 (0.61.0-alpha.2 : écran de connexion) : identité visuelle — logo LogoOenotrack (monogramme Œ) dans chaque charte et chaque mode (contraste du trait ≥ 3:1,
// bulles dorées), en-tête (horizontal, monogramme en compact), écrans de connexion, page de présentation, rapports imprimés (statique,
// couleurs de la charte de base même en mode sombre), clin d'œil des bulles (souris : geste vif et lent ; toucher : seule la bulle touchée ;
// prefers-reduced-motion : rien ; le clic sur le logo de l'en-tête marche toujours) et aucune trace du clin d'œil dans l'interface.
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const CHARTES = ['oenotrack', 'millesime', 'terroirs', 'nocturne', 'inox', 'bordeaux', 'bio', 'cyber', 'nuit'];

// ---- 0. le module de l'animation est repris à l'identique (réglages physiques inchangés)
{
  const module = fs.readFileSync(new URL('../branding/logo/web/oenotrack-bulles-billard.js', import.meta.url), 'utf8');
  const copie = fs.readFileSync(new URL('../src/42a-logo-bulles.js', import.meta.url), 'utf8');
  ok('module des bulles repris à l’identique dans src/42a-logo-bulles.js (seul « export » retiré)', copie.includes(module.replace('export function animerBulles', 'function animerBulles').trimEnd()));
  for (const f of ['oenotrack-monogramme-couleur.svg', 'oenotrack-logo-horizontal-couleur.svg', 'oenotrack-monogramme-simplifie.svg']) ok(`source présente : branding/logo/svg/${f}`, fs.existsSync(new URL(`../branding/logo/svg/${f}`, import.meta.url)));
}

// outils dans la page
const OUTILS = () => {
  window.__lum = (c) => { const m = String(c).match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  window.__contraste = (a, b) => { const x = window.__lum(a); const y = window.__lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  window.__hex = (h) => { h = h.trim().replace('#', ''); return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`; };
  window.__bulles = (sel) => [...document.querySelector(sel).querySelectorAll('[data-bulle]')].map((b) => ({ x: +b.getAttribute('cx'), y: +b.getAttribute('cy'), r: +b.getAttribute('r') }));
  window.__ecran = (sel, x, y) => { const s = document.querySelector(sel); const p = new DOMPoint(x, y).matrixTransform(s.getScreenCTM()); return { x: p.x, y: p.y }; };
};
const charte = (page, c, m, bande) => page.evaluate(([c, m, b]) => { const e = document.documentElement; e.setAttribute('data-charte', c); e.setAttribute('data-mode', m); e.setAttribute('data-band', b); }, [c, m, bande]);
const bandeDe = (c, m) => (c === 'oenotrack' && m === 'light' ? 'light' : 'dark');
const auRepos = (B) => Math.abs(B[0].x - 18) < 0.05 && Math.abs(B[0].y - 31) < 0.05 && Math.abs(B[1].x - 24) < 0.05 && Math.abs(B[1].y - 21) < 0.05 && Math.abs(B[2].x - 19) < 0.05 && Math.abs(B[2].y - 13) < 0.05;
// geste de souris sur le logo, en coordonnées du monogramme (viewBox 64 × 48) ; le pointeur sort du logo entre deux gestes
async function geste(page, sel, de, a, steps = 1) {
  const p0 = await page.evaluate(([s, x, y]) => window.__ecran(s, x, y), [sel, ...de]); const p1 = await page.evaluate(([s, x, y]) => window.__ecran(s, x, y), [sel, ...a]);
  await page.mouse.move(2, 880); await page.waitForTimeout(40); await page.mouse.move(p0.x, p0.y); await page.waitForTimeout(60); await page.mouse.move(p1.x, p1.y, { steps }); await page.waitForTimeout(60);
}

// ---- 1. en-tête au bureau : logo horizontal, accessible, sans infobulle ni curseur propre ; chaque charte et chaque mode
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 } }); await page.evaluate(OUTILS);
  const H = 'header .logo-h';
  const a11y = await page.evaluate(() => { const b = document.querySelector('header [data-brand-presentation]'); const s = b.querySelector('.logo-h'); return { lien: b.getAttribute('aria-label'), titre: b.closest('[title]') ? b.closest('[title]').getAttribute('title') : '', cache: s.getAttribute('aria-hidden'), titres: document.querySelectorAll('.oe-logo title').length, bulles: s.querySelectorAll('[data-bulle]').length, texte: !!s.querySelector('path:nth-of-type(2)'), h: s.getBoundingClientRect().height }; });
  ok('en-tête : logo horizontal (monogramme + « notrack ») de 40 px, trois bulles data-bulle', a11y.bulles === 3 && a11y.texte && Math.round(a11y.h) === 40, a11y);
  ok('… le lien porte le libellé, le dessin est décoratif, aucune infobulle (title) ni <title>', /présentation/.test(a11y.lien) && a11y.cache === 'true' && !a11y.titre && a11y.titres === 0, a11y);
  const css = await page.evaluate(() => { const r = []; for (const f of document.styleSheets) { let l = []; try { l = [...f.cssRules]; } catch (e) { /* externe */ } const tour = (x) => { for (const k of x) { if (k.cssRules) tour([...k.cssRules]); else if (k.selectorText && /oe-logo|data-bulle|logo-h|logo-m|brand-logo/.test(k.selectorText) && (/cursor/.test(k.cssText) || /:hover/.test(k.selectorText) || /animation|transition/.test(k.cssText))) r.push(k.cssText); } }; tour(l); } return r; });
  ok('aucune règle CSS de curseur, de survol, d’animation ou de transition sur le logo et ses bulles', css.length === 0, css);
  const cur = await page.evaluate(() => { const b = document.querySelector('header .logo-h [data-bulle]'); return [getComputedStyle(b).cursor, getComputedStyle(b.closest('button')).cursor]; });
  ok('… le curseur sur une bulle est celui du lien (aucun curseur particulier)', cur[0] === cur[1], cur);
  const mesures = {};
  for (const c of CHARTES) for (const m of ['light', 'dark']) {
    await charte(page, c, m, bandeDe(c, m)); await page.waitForTimeout(40);
    mesures[`${c}-${m}`] = await page.evaluate(([b]) => { const s = document.querySelector('header .logo-h'); const cs = getComputedStyle(document.documentElement); const trait = getComputedStyle(s.querySelector('circle')).stroke; const bulle = getComputedStyle(s.querySelector('[data-bulle]')).fill;
      const fonds = b === 'light' ? [getComputedStyle(document.querySelector('.topbar')).backgroundColor] : [window.__hex(cs.getPropertyValue('--band1')), window.__hex(cs.getPropertyValue('--band2'))];
      const texte = getComputedStyle(s.querySelector('path:last-of-type')).fill;
      return { trait, bulle, texte, min: Math.min(...fonds.map((f) => window.__contraste(trait, f))), minBulle: Math.min(...fonds.map((f) => window.__contraste(bulle, f))) }; }, [bandeDe(c, m)]);
    if (c === 'oenotrack' || c === 'terroirs' || c === 'cyber') await page.screenshot({ path: `${SC}/shots/t124-entete-${c}-${m}.png`, clip: { x: 0, y: 0, width: 640, height: 80 } });
  }
  const tous = Object.entries(mesures);
  ok('en-tête, 9 chartes × clair / sombre : trait (Œ et texte) ≥ 3:1 sur le bandeau', tous.every(([, v]) => v.min >= 3 && v.texte === v.trait), tous.filter(([, v]) => v.min < 3 || v.texte !== v.trait));
  const dore = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return r > g && g > b && r - b > 70; };
  ok('… bulles dorées et visibles (≥ 1,8:1 sur le bandeau) ; charte de base « Œnotrack » en clair : ardoise et or champagne', tous.every(([, v]) => v.minBulle >= 1.8 && dore(v.bulle)) && mesures['oenotrack-light'].trait === 'rgb(30, 36, 43)' && mesures['oenotrack-light'].bulle === 'rgb(180, 146, 73)' && mesures['oenotrack-dark'].bulle === 'rgb(227, 200, 138)', mesures);
  await charte(page, 'oenotrack', 'light', 'light');

  // ---- 2. clin d'œil à la souris : survol sans toucher = rien ; geste vif ; geste lent ; reste dans le O ; retour en place ; clic toujours possible
  const B0 = await page.evaluate((s) => window.__bulles(s), H);
  await geste(page, H, [120, 30], [170, 20], 12); await geste(page, H, [6, 24], [11, 40], 8); await page.waitForTimeout(400);
  ok('survol du logo sans toucher de bulle : rien ne bouge', auRepos(await page.evaluate((s) => window.__bulles(s), H)), B0);
  await geste(page, H, [8, 31], [28, 31], 1); await page.waitForTimeout(250);
  let B = await page.evaluate((s) => window.__bulles(s), H);
  ok('geste vif à travers la grosse bulle : elle part dans le sens du coup', B[0].x > 18.5 && B[0].x - 18 > Math.abs(B[0].y - 31), B);
  let dehors = 0;
  for (let i = 0; i < 25; i++) { await page.waitForTimeout(60); B = await page.evaluate((s) => window.__bulles(s), H); if (B.some((b) => Math.hypot(b.x - 22, b.y - 24) > 16 - b.r + 0.05)) dehors++; }
  ok('… elle roule, rebondit sur la bande et reste dans le O', dehors === 0, B);
  await geste(page, H, [19, 7], [19, 19], 30); await page.waitForTimeout(250);
  B = await page.evaluate((s) => window.__bulles(s), H);
  ok('geste lent sur la petite bulle : elle part aussi (vers le bas)', B[2].y > 13.2, B);
  await page.mouse.move(5, 600); let retour = false;
  for (let i = 0; i < 40 && !retour; i++) { await page.waitForTimeout(400); retour = auRepos(await page.evaluate((s) => window.__bulles(s), H)); }
  ok('… immobiles, les bulles reprennent leur place', retour, await page.evaluate((s) => window.__bulles(s), H));
  await geste(page, H, [12, 31], [20, 31], 1);
  const pt = await page.evaluate((s) => window.__ecran(s, 150, 34), H); await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(500);
  ok('le clic sur le logo de l’en-tête ouvre toujours la page de présentation', (await page.locator('[data-accueil]').count()) === 1);

  // ---- 3. page de présentation : logo horizontal animé, nom accessible ; contraste dans chaque charte (fond de la page)
  const acc = await page.evaluate(() => { const s = document.querySelector('.accueil-titre .oe-logo'); return { role: s.getAttribute('role'), nom: s.getAttribute('aria-label'), bulles: s.querySelectorAll('[data-bulle]').length, cur: getComputedStyle(s.querySelector('[data-bulle]')).cursor }; });
  ok('présentation : titre = logo horizontal (role="img", aria-label « Œnotrack »), curseur ordinaire', acc.role === 'img' && acc.nom === 'Œnotrack' && acc.bulles === 3 && acc.cur === 'auto', acc);
  const A = '.accueil-titre .oe-logo';
  await geste(page, A, [8, 31], [28, 31], 1); await page.waitForTimeout(250);
  ok('… le clin d’œil y fonctionne aussi', (await page.evaluate((s) => window.__bulles(s), A))[0].x > 18.5);
  const pres = {};
  for (const c of CHARTES) for (const m of ['light', 'dark']) {
    await charte(page, c, m, bandeDe(c, m)); await page.waitForTimeout(40);
    pres[`${c}-${m}`] = await page.evaluate(() => { const s = document.querySelector('.accueil-titre .oe-logo'); const t = getComputedStyle(s.querySelector('circle')).stroke; const f = getComputedStyle(document.querySelector('.accueil')).backgroundColor; return { t, c: +window.__contraste(t, f).toFixed(2), b: getComputedStyle(s.querySelector('[data-bulle]')).fill }; });
  }
  const P = Object.entries(pres);
  ok('présentation, 9 chartes × clair / sombre : trait ≥ 3:1 sur le fond, teinté selon la charte en clair, texte principal en sombre', P.every(([, v]) => v.c >= 3) && pres['oenotrack-light'].t === 'rgb(30, 36, 43)' && pres['bordeaux-light'].t === 'rgb(91, 29, 36)' && pres['inox-light'].t === 'rgb(15, 76, 129)' && pres['oenotrack-dark'].t === 'rgb(249, 248, 246)', pres);
  ok('… bulles or champagne dans la charte de base (#B49249 / #E3C88A), or du kit ailleurs (#D9A441 / #E3B55A)', P.every(([k, v]) => v.b === (k.startsWith('oenotrack') ? (k.endsWith('light') ? 'rgb(180, 146, 73)' : 'rgb(227, 200, 138)') : (k.endsWith('light') ? 'rgb(217, 164, 65)' : 'rgb(227, 181, 90)'))), pres);
  await charte(page, 'oenotrack', 'light', 'light');
  await page.screenshot({ path: `${SC}/shots/t124-presentation.png`, clip: { x: 0, y: 0, width: 1280, height: 200 } });

  // ---- 4. aucune trace du clin d'œil dans l'interface (textes, notes de version, visite, guides, libellés)
  const traces = await page.evaluate(() => { const r = /billard|bulles?\s+(qui|touch|pouss|part)|easter|clin d.œil/i; const notes = JSON.stringify(CHANGELOG.filter((c) => c.v === APP_VERSION)); const tout = [document.body.innerText, notes, JSON.stringify(typeof VISITE_CHAPITRES !== 'undefined' ? VISITE_CHAPITRES : []), JSON.stringify(typeof GUIDES !== 'undefined' ? GUIDES : []), [...document.querySelectorAll('[aria-label],[title]')].map((e) => (e.getAttribute('aria-label') || '') + (e.getAttribute('title') || '')).join(' ')]; return { trouve: tout.map((t) => (t.match(r) || [''])[0]), bulleNotes: /bulle/i.test(notes) }; });
  ok('aucune mention du clin d’œil : page, notes de la version, visite guidée, guides, libellés et infobulles', traces.trouve.every((t) => !t) && !traces.bulleNotes, traces);
  await page.locator('[data-accueil-ouvrir]').first().click(); await page.waitForTimeout(500);
  ok('bureau : aucune erreur', !errors.length, errors.slice(0, 3));

  // ---- 5. rapport imprimé : logo statique (sans bulles animables), couleurs de la marque ; impression et PDF
  await page.click('#tab-cave'); await page.waitForTimeout(500);
  await page.locator('[data-imprimer-liste]').first().click(); await page.waitForTimeout(700);
  const rap = await page.evaluate(() => { const s = document.querySelector('.report .oe-logo'); return s && { bulles: s.querySelectorAll('[data-bulle]').length, cercles: s.querySelectorAll('circle').length, trait: getComputedStyle(s.querySelector('circle')).stroke, or: getComputedStyle(s.querySelectorAll('circle')[1]).fill, logo: s.getAttribute('data-logo') }; });
  ok('rapport : monogramme statique (trois bulles non animables), ardoise et or champagne de la charte de base', rap && rap.logo === 'monogramme' && rap.bulles === 0 && rap.cercles === 4 && rap.trait === 'rgb(30, 36, 43)' && rap.or === 'rgb(180, 146, 73)', rap);
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200);
  await page.screenshot({ path: `${SC}/shots/t124-impression.png` }); await page.emulateMedia({ media: 'screen' });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('button:has-text("⬇ PDF")').first().click()]);
  fs.mkdirSync(SC + '/pdf', { recursive: true }); await dl.saveAs(SC + '/pdf/t124-rapport.pdf');
  const pdf = fs.readFileSync(SC + '/pdf/t124-rapport.pdf', 'latin1');
  ok('export PDF du rapport : fichier produit (logo vectoriel dans l’en-tête, voir la capture de la 1re page)', pdf.startsWith('%PDF') && pdf.length > 2000, pdf.length);
  await browser.close();
}

// ---- 6. mode sombre : le rapport garde les couleurs de la marque ; écran de connexion
{
  const { browser, page, errors } = await open({ dark: true, viewport: { width: 1280, height: 900 } });
  await page.click('#tab-cave'); await page.waitForTimeout(500); await page.locator('[data-imprimer-liste]').first().click(); await page.waitForTimeout(700);
  const t = await page.evaluate(() => getComputedStyle(document.querySelector('.report .oe-logo circle')).stroke);
  ok('mode sombre : le logo du rapport reste ardoise (papier blanc)', t === 'rgb(30, 36, 43)', t);
  ok('mode sombre : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}

// ---- 7. préférence « réduire les animations » : aucune animation
{
  const { browser, page } = await open({ viewport: { width: 1280, height: 900 } });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await page.waitForTimeout(1500); await page.evaluate(OUTILS);
  await geste(page, 'header .logo-h', [8, 31], [28, 31], 1); await page.waitForTimeout(400);
  ok('réduire les animations (préférence du système) : la bulle touchée ne bouge pas', auRepos(await page.evaluate(() => window.__bulles('header .logo-h'))));
  await browser.close();
}

// ---- 8. téléphone et toucher : monogramme dans l'en-tête ; seule la bulle touchée part ; anglais
{
  const { browser, page, errors } = await open({ mobile: true, accueil: true, viewport: { width: 390, height: 800 } }); await page.evaluate(OUTILS);
  const A = '.accueil-titre .oe-logo';
  const p = await page.evaluate((s) => window.__ecran(s, 16.8, 31), A); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(150);
  const B = await page.evaluate((s) => window.__bulles(s), A);
  ok('toucher : seule la bulle touchée part (à l’opposé du doigt), les autres restent en place', B[0].x > 18.2 && Math.abs(B[1].x - 24) < 0.01 && Math.abs(B[1].y - 21) < 0.01 && Math.abs(B[2].x - 19) < 0.01 && Math.abs(B[2].y - 13) < 0.01, B);
  const q = await page.evaluate((s) => window.__ecran(s, 150, 30), A); await page.touchscreen.tap(q.x, q.y); await page.waitForTimeout(150);
  ok('toucher hors des bulles : aucune autre bulle ne part', Math.abs((await page.evaluate((s) => window.__bulles(s), A))[2].y - 13) < 0.01);
  await page.locator('[data-accueil-ouvrir]').first().click(); await page.waitForTimeout(600);
  const tel = await page.evaluate(() => { const v = (q) => { const e = document.querySelector(q); const r = e.getBoundingClientRect(); return { d: getComputedStyle(e).display, w: Math.round(r.width), h: Math.round(r.height) }; }; return { h: v('header .logo-h'), m: v('header .logo-m'), large: document.documentElement.scrollWidth, bulles: document.querySelectorAll('header .logo-m [data-bulle]').length }; });
  ok('téléphone : monogramme seul dans l’en-tête (34 px, version complète), aucune page plus large que l’écran', tel.h.d === 'none' && tel.m.d === 'block' && tel.m.h === 34 && tel.bulles === 3 && tel.large <= 390, tel);
  await page.screenshot({ path: `${SC}/shots/t124-telephone.png`, clip: { x: 0, y: 0, width: 390, height: 140 } });
  ok('téléphone : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
{
  const { browser, page, errors } = await open({ init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* ignoré */ } } });
  const en = await page.evaluate(() => ({ lien: document.querySelector('header [data-brand-presentation]').getAttribute('aria-label'), notes: document.body.innerText }));
  ok('anglais : libellé du lien traduit, nom « Œnotrack » jamais traduit', /presentation page/i.test(en.lien) && /Œnotrack/.test(en.lien), en.lien);
  ok('anglais : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
// ---- 8b. 0.61.0-alpha.2 : écran de connexion (identifiants activés) — logo horizontal animé lui aussi, clic toujours possible
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.securite = { actif: true }; d.utilisateurs = [...(d.utilisateurs || []), { id: 'u-t124', identifiant: 'fictif', nom: 'Fictif', profilId: 'admin', actif: true }]; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500); await page.evaluate(OUTILS);
  const C = '[data-connexion] .logo-h';
  ok('connexion : logo horizontal avec ses trois bulles, sans infobulle', (await page.locator(C).count()) === 1 && (await page.locator(`${C} [data-bulle]`).count()) === 3 && (await page.evaluate((s) => !document.querySelector(s).closest('[title]'), C)));
  await geste(page, C, [8, 31], [28, 31], 1); await page.waitForTimeout(250);
  ok('connexion : une bulle touchée part aussi', (await page.evaluate((s) => window.__bulles(s), C))[0].x > 18.5, await page.evaluate((s) => window.__bulles(s), C));
  const pt = await page.evaluate((s) => window.__ecran(s, 150, 34), C); await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(500);
  ok('connexion : le clic sur le logo ouvre toujours la présentation', (await page.locator('[data-accueil="revoir"]').count()) === 1);
  ok('connexion : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
// ---- 9. petite taille : version simplifiée sous 32 px (une seule bulle, trait de 5)
{
  const { browser, page } = await open();
  const s = await page.evaluate(() => { const d = document.createElement('div'); document.body.appendChild(d); ReactDOM.createRoot(d).render(React.createElement(LogoOenotrack, { hauteur: 24, anime: true })); return new Promise((r) => setTimeout(() => { const v = d.querySelector('svg'); r({ cercles: v.querySelectorAll('circle').length, bulles: v.querySelectorAll('[data-bulle]').length, ep: v.querySelector('circle').getAttribute('stroke-width'), simple: v.hasAttribute('data-logo-simple') }); }, 200)); });
  ok('sous 32 px : version simplifiée (une bulle, trait de 5, jamais animée)', s.cercles === 2 && s.bulles === 0 && s.ep === '5' && s.simple, s);
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t124)');
process.exitCode = ko ? 1 : 0;
