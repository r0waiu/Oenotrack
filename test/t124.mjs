// 0.65.0-alpha.1 (réécrit ; avant : logo de la 0.61) : identité visuelle — logo complet M1 et monogramme A1 (LogoOenotrack, 42b-logo),
// couleurs de chaque charte (trait, t doré, bulles), en-tête (complet au bureau, monogramme au téléphone), présentation, connexion, rapports
// imprimés et PDF (statiques) ; animations (apparition, ronde, effervescence, jonglage, retour, voyage) qui ramènent le logo à son état
// d'origine, chargement pendant une opération longue, Sablier, inactivité (délai court), clin d'œil des bulles à la souris et au toucher,
// t qui renvoie les bulles, « Réduire les animations » et prefers-reduced-motion ; aucune trace du clin d'œil dans l'interface.
// 0.65.0-alpha.2 : animation au hasard toutes les 2 à 5 minutes, même pendant l'utilisation (intervalle réduit en test).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const CHARTES = ['oenotrack', 'millesime', 'terroirs', 'nocturne', 'inox', 'bordeaux', 'bio', 'cyber', 'nuit'];
const H = 'header .oe-logo';

// ---- 0. le module est repris à l'identique (réglages physiques et durées inchangés)
{
  const mod = fs.readFileSync(new URL('../branding/logo/web/oenotrack-logo-anime.js', import.meta.url), 'utf8');
  const copie = fs.readFileSync(new URL('../src/42a-logo-anime.js', import.meta.url), 'utf8');
  ok('module du logo animé repris à l’identique dans src/42a-logo-anime.js (seul « export » retiré)', copie.includes(mod.replace('export function creerLogoAnime', 'function creerLogoAnime').trimEnd()));
}

const OUTILS = () => {
  window.__lum = (c) => { const m = String(c).match(/\d+(\.\d+)?/g).slice(0, 3).map(Number).map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]; };
  window.__contraste = (a, b) => { const x = window.__lum(a); const y = window.__lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  window.__hex = (h) => { h = h.trim().replace('#', ''); return `rgb(${parseInt(h.slice(0, 2), 16)}, ${parseInt(h.slice(2, 4), 16)}, ${parseInt(h.slice(4, 6), 16)})`; };
  window.__dore = (c) => { const [r, g, b] = c.match(/\d+/g).map(Number); return r > g && g > b && r - b > 60; };
  // état du logo : attributs utiles normalisés (rotation nulle, translation nulle, opacité 1, nombres arrondis)
  window.__sig = (sel) => {
    const svg = document.querySelector(sel); const n = (v, d = 2) => (v == null ? '' : String(v).replace(/-?\d+(\.\d+)?/g, (x) => String(+(+x).toFixed(d))));
    const tr = (v) => { if (!v) return ''; const nb = (v.match(/-?[\d.]+/g) || []).map(Number); if (/^rotate/.test(v) && Math.abs(nb[0]) < 0.02) return ''; if (/^translate\([^)]*\)$/.test(v) && nb.every((x) => Math.abs(x) < 0.05)) return ''; return n(v); };
    const op = (el) => { const o = el.style.opacity; return o === '' || +o === 1 ? '' : String(+o); };
    return [...svg.querySelectorAll('*')].map((el) => [el.tagName, el.getAttribute('data-oe') || '', el.hasAttribute('data-bulle') ? 'b' : '', n(el.getAttribute('cx'), 1), n(el.getAttribute('cy'), 1), n(el.getAttribute('r'), 2), n(el.getAttribute('d'), 1), tr(el.getAttribute('transform')), op(el), el.style.strokeDasharray || '', el.style.display || ''].join('|')).join('\n');
  };
  window.__bulles = (sel) => [...document.querySelector(sel).querySelectorAll('[data-bulle]')].map((b) => ({ x: +b.getAttribute('cx'), y: +b.getAttribute('cy'), r: +b.getAttribute('r') }));
  window.__ecran = (sel, x, y) => { const c = document.querySelector(sel).querySelector('[data-oe="corps"]'); const p = new DOMPoint(x, y).matrixTransform(c.getScreenCTM()); return { x: p.x, y: p.y }; };
  window.__mutations = (sel) => { window.__nMut = 0; const o = new MutationObserver((l) => { window.__nMut += l.length; }); o.observe(document.querySelector(sel), { subtree: true, attributes: true, childList: true }); return true; };
};
const charte = (page, c, m) => page.evaluate(([c, m, b]) => { const e = document.documentElement; e.setAttribute('data-charte', c); e.setAttribute('data-mode', m); e.setAttribute('data-band', b); }, [c, m, c === 'oenotrack' && m === 'light' ? 'light' : 'dark']);
// stable : rien n'a bougé pendant 3,2 s (les bulles attendent 2,5 s d'immobilité avant de reprendre leur place)
async function stable(page, sel, max = 20000) { let a = await page.evaluate((s) => window.__sig(s), sel); let depuis = Date.now(); const t0 = Date.now(); while (Date.now() - t0 < max) { await page.waitForTimeout(400); const b = await page.evaluate((s) => window.__sig(s), sel); if (a !== b) { a = b; depuis = Date.now(); } else if (Date.now() - depuis >= 3200) return b; } return a; }
async function geste(page, sel, de, a, steps = 1) {
  const p0 = await page.evaluate(([s, x, y]) => window.__ecran(s, x, y), [sel, ...de]); const p1 = await page.evaluate(([s, x, y]) => window.__ecran(s, x, y), [sel, ...a]);
  await page.mouse.move(2, 880); await page.waitForTimeout(40); await page.mouse.move(p0.x, p0.y); await page.waitForTimeout(60); await page.mouse.move(p1.x, p1.y, { steps }); await page.waitForTimeout(60);
}
const pause = (ms) => new Promise((r) => setTimeout(r, ms));

// ---- 1. bureau : en-tête (logo complet), couleurs de chaque charte, animations du logo complet, chargement, clin d'œil
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 } }); await page.evaluate(OUTILS);
  const ap = await page.evaluate(() => ({ cle: sessionStorage.getItem('oenotrack-logo-apparition-lancement'), op: getComputedStyle(document.querySelector('header .oe-logo [data-oe="lettre"]')).opacity }));
  ok('lancement : apparition jouée une fois par session (lettres encore en train d’arriver)', ap.cle === '1' && +ap.op < 1, ap);
  const base = await stable(page, H);
  const info = await page.evaluate(() => { const b = document.querySelector('header [data-brand-presentation]'); const s = b.querySelector('.oe-logo'); const r = s.getBoundingClientRect(); return { variante: s.dataset.logo, w: Math.round(r.width), h: Math.round(r.height), lettres: s.querySelectorAll('[data-oe="lettre"]').length, tMot: !!s.querySelector('[data-oe="t-mot"][data-geo]'), tMono: getComputedStyle(s.querySelector('[data-oe="t"]')).opacity, bulles: s.querySelectorAll('[data-bulle]').length, cache: s.getAttribute('aria-hidden'), lien: b.getAttribute('aria-label'), titre: !!b.closest('[title]'), titres: document.querySelectorAll('.oe-logo title').length }; });
  ok('en-tête au bureau : logo complet (Œ, 6 lettres, t doré de « track », t du Œ masqué), au moins 120 px de large', info.variante === 'complet' && info.w >= 120 && info.lettres === 6 && info.tMot && info.tMono === '0' && info.bulles === 3, info);
  ok('… le lien porte le libellé, le dessin est décoratif, aucune infobulle (title) ni <title>', /présentation/.test(info.lien) && info.cache === 'true' && !info.titre && info.titres === 0, info);
  const css = await page.evaluate(() => { const r = []; for (const f of document.styleSheets) { let l = []; try { l = [...f.cssRules]; } catch (e) { /* externe */ } const tour = (x) => { for (const k of x) { if (k.cssRules) tour([...k.cssRules]); else if (k.selectorText && /oe-logo|data-bulle|data-oe|brand-logo|oe-sablier/.test(k.selectorText) && (/cursor/.test(k.cssText) || /:hover/.test(k.selectorText) || /animation|transition/.test(k.cssText))) r.push(k.cssText); } }; tour(l); } return r; });
  ok('aucune règle CSS de curseur, de survol, d’animation ou de transition sur le logo, ses bulles ou son t', css.length === 0, css);
  const mes = {};
  for (const c of CHARTES) for (const m of ['light', 'dark']) {
    await charte(page, c, m); await page.waitForTimeout(30);
    mes[`${c}-${m}`] = await page.evaluate(([b]) => { const s = document.querySelector('header .oe-logo'); const cs = getComputedStyle(document.documentElement); const trait = getComputedStyle(s.querySelector('[data-oe="anneau"]')).stroke; const lettre = getComputedStyle(s.querySelector('[data-oe="lettre"]')).fill; const tt = getComputedStyle(s.querySelector('[data-oe="t-mot-arc"]')).stroke; const bu = getComputedStyle(s.querySelector('[data-bulle]')).fill;
      const fonds = b === 'light' ? [getComputedStyle(document.querySelector('.topbar')).backgroundColor] : [window.__hex(cs.getPropertyValue('--band1')), window.__hex(cs.getPropertyValue('--band2'))];
      return { trait, lettre, tt, bu, min: Math.min(...fonds.map((f) => window.__contraste(trait, f))), tDore: window.__dore(tt), bDore: window.__dore(bu), tVis: Math.min(...fonds.map((f) => window.__contraste(tt, f))) }; }, [c === 'oenotrack' && m === 'light' ? 'light' : 'dark']);
    if (['oenotrack', 'terroirs', 'cyber'].includes(c)) await page.screenshot({ path: `${SC}/shots/t124-entete-${c}-${m}.png`, clip: { x: 0, y: 0, width: 420, height: 72 } });
  }
  const T = Object.entries(mes);
  ok('en-tête, 9 chartes × clair / sombre : trait (Œ et lettres) ≥ 3:1 sur le bandeau, t et bulles dorés et visibles', T.every(([, v]) => v.min >= 3 && v.lettre === v.trait && v.tDore && v.bDore && v.tVis >= 1.8), T.filter(([, v]) => !(v.min >= 3 && v.lettre === v.trait && v.tDore && v.bDore && v.tVis >= 1.8)));
  ok('… charte de base « Œnotrack » en clair : ardoise, t et bulles or champagne (choix validé)', mes['oenotrack-light'].trait === 'rgb(30, 36, 43)' && mes['oenotrack-light'].tt === 'rgb(140, 110, 47)' && mes['oenotrack-light'].bu === 'rgb(180, 146, 73)', mes['oenotrack-light']);
  // animations du logo complet, dans deux chartes : retour exact à l'état d'origine
  for (const [c, m] of [['oenotrack', 'light'], ['cyber', 'dark']]) {
    await charte(page, c, m);
    for (const nom of ['apparition', 'retour', 'voyage']) {
      await page.evaluate(() => window.__mutations('header .oe-logo'));
      await page.evaluate((n) => logoJouer(n), nom); const nMut = await page.evaluate(() => window.__nMut);
      const apres = await stable(page, H);
      ok(`logo complet (${c} ${m}) : « ${nom} » se joue et le logo revient exactement à son état d’origine`, nMut > 20 && apres === base, { nMut, diff: apres.split('\n').filter((l, i) => l !== base.split('\n')[i]).slice(0, 4) });
    }
  }
  await charte(page, 'oenotrack', 'light');
  // chargement : opération longue (> 400 ms) → le logo de l'en-tête travaille, puis revient ; opération courte → rien
  await page.evaluate(() => window.__mutations('header .oe-logo'));
  await page.evaluate(() => logoOccupation(() => new Promise((r) => setTimeout(r, 250))));
  await page.waitForTimeout(300);
  ok('opération courte (< 400 ms) : le logo ne bouge pas', (await page.evaluate(() => window.__nMut)) === 0);
  await page.evaluate(() => { window.__finOcc = logoOccupation(() => new Promise((r) => setTimeout(r, 2200))); });
  await page.waitForTimeout(1300); const m1 = await page.evaluate(() => window.__nMut);
  await page.evaluate(() => window.__finOcc); const apresCh = await stable(page, H);
  ok('opération longue : le logo complet passe en chargement (la cuve pétille, le t oscille), puis s’arrête proprement et revient à son état d’origine', m1 > 20 && apresCh === base, { m1 });
  // clin d'œil : survol sans contact = rien ; geste vif ; reste dans la cuve ; retour en place ; t de « track » qui se penche ; clic toujours possible
  await geste(page, H, [120, 30], [170, 20], 12); await page.waitForTimeout(300);
  ok('survol du logo sans toucher de bulle : rien ne bouge', (await page.evaluate((s) => window.__sig(s), H)) === base);
  await geste(page, H, [8, 31], [28, 31], 1); await page.waitForTimeout(250);
  let B = await page.evaluate((s) => window.__bulles(s), H);
  ok('geste vif à travers la grosse bulle : elle part dans le sens du coup', B[0].x > 18.5 && B[0].x - 18 > Math.abs(B[0].y - 31), B);
  let dehors = 0; let penche = false;
  for (let i = 0; i < 20; i++) { await page.waitForTimeout(60); const e = await page.evaluate((s) => ({ b: window.__bulles(s), t: document.querySelector(s).querySelector('[data-oe="t-mot"]').getAttribute('transform') || '' }), H); if (e.b.some((b) => Math.hypot(b.x - 22, b.y - 24) > 16 - b.r + 0.05)) dehors++; if (/rotate\((-?[\d.]+)/.test(e.t) && Math.abs(+e.t.match(/rotate\((-?[\d.]+)/)[1]) > 0.1) penche = true; }
  ok('… elle roule, rebondit de façon amortie sur la cuve et reste dans le O ; le t de « track » se penche du côté où elle file', dehors === 0 && penche, { dehors, penche });
  await page.mouse.move(5, 880);
  ok('… immobiles, les bulles reprennent leur place (logo revenu à son état d’origine)', (await stable(page, H)) === base);
  const pt = await page.evaluate((s) => window.__ecran(s, 140, 34), H); await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(500);
  ok('le clic sur le logo de l’en-tête ouvre toujours la page de présentation', (await page.locator('[data-accueil="revoir"]').count()) === 1);
  const acc = await page.evaluate(() => { const s = document.querySelector('.accueil-titre .oe-logo'); return { role: s.getAttribute('role'), nom: s.getAttribute('aria-label'), v: s.dataset.logo, cur: getComputedStyle(s.querySelector('[data-bulle]')).cursor }; });
  ok('présentation : logo complet animé (role="img", aria-label « Œnotrack »), curseur ordinaire', acc.role === 'img' && acc.nom === 'Œnotrack' && acc.v === 'complet' && acc.cur === 'auto', acc);
  // aucune trace du clin d'œil dans l'interface (présentation, notes, visite, guides, libellés, infobulles, Paramètres)
  const traces = async () => page.evaluate(() => { const r = /billard|billiard|curseur|flipper|bulles? (qui|touch|pouss|part|rebond)|t (renvoie|joueur)|easter|clin d.œil/i; const tout = [document.body.innerText, JSON.stringify(CHANGELOG.filter((c) => c.v === APP_VERSION)), JSON.stringify(typeof VISITE_CHAPITRES !== 'undefined' ? VISITE_CHAPITRES : []), JSON.stringify(typeof GUIDES !== 'undefined' ? GUIDES : []), [...document.querySelectorAll('[aria-label],[title]')].map((e) => (e.getAttribute('aria-label') || '') + (e.getAttribute('title') || '')).join(' ')]; return tout.map((t) => (t.match(r) || [''])[0]).filter(Boolean); });
  ok('aucune mention du clin d’œil (présentation, notes de la version, visite, guides, libellés, infobulles)', (await traces()).length === 0, await traces());
  await page.locator('[data-accueil-ouvrir]').first().click(); await page.waitForTimeout(500);
  // Paramètres › Affichage & application : réglage « Réduire les animations », sans nommer le clin d'œil
  await page.evaluate(() => setTab('params', 'base')).catch(() => {}); await page.waitForTimeout(400);
  if (!(await page.locator('[data-animations-reglage]').count())) { await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="base"]').first().click().catch(() => {}); await page.waitForTimeout(400); }
  const reg = await page.locator('[data-animations-reglage]').innerText().catch(() => '');
  ok('Paramètres › Affichage & application : « Selon l’appareil » / « Réduire les animations », sans parler des bulles ni du t', /Selon l’appareil/.test(reg) && /Réduire les animations/.test(reg) && !/bulle|billard|t doré/i.test(reg) && (await traces()).length === 0, reg);
  await page.locator('[data-animations-choix="reduire"]').click(); await page.waitForTimeout(400);
  const red = await page.evaluate(() => ({ attr: document.documentElement.getAttribute('data-animations'), cle: localStorage.getItem('oenotrack-animations') }));
  ok('… « Réduire les animations » est retenu sur cet appareil et arrête les transitions de l’application', red.attr === 'reduites' && red.cle === 'reduire', red);
  const baseR = await page.evaluate((s) => window.__sig(s), H);
  await page.evaluate(() => window.__mutations('header .oe-logo')); await page.evaluate(() => logoJouer('retour')); await geste(page, H, [8, 31], [28, 31], 1);
  await page.evaluate(() => { window.__finOcc = logoOccupation(() => new Promise((r) => setTimeout(r, 900))); }); await page.waitForTimeout(1100);
  ok('… plus aucune animation : jouer, chargement et clin d’œil sont coupés', (await page.evaluate(() => window.__nMut)) === 0 && (await page.evaluate((s) => window.__sig(s), H)) === baseR);
  await page.locator('[data-animations-choix="systeme"]').click(); await page.waitForTimeout(400); await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(200);
  await geste(page, H, [8, 31], [28, 31], 1); await page.waitForTimeout(250);
  ok('… revenu à « Selon l’appareil » : le logo s’anime de nouveau', (await page.evaluate((s) => window.__bulles(s), H))[0].x > 18.5);
  // rapport imprimé : logo complet statique (sans t du Œ ni bulles animables), couleurs de la charte de base, même en sombre ; PDF
  await page.mouse.move(5, 880); await page.click('#tab-cave'); await page.waitForTimeout(500);
  await page.locator('[data-imprimer-liste]').first().click(); await page.waitForTimeout(700);
  const rap = await page.evaluate(() => { const s = document.querySelector('.report .oe-logo'); return s && { v: s.dataset.logo, bulles: s.querySelectorAll('[data-bulle]').length, tMono: s.querySelectorAll('[data-oe="t"]').length, trait: getComputedStyle(s.querySelector('[data-oe="anneau"]')).stroke, t: getComputedStyle(s.querySelector('[data-oe="t-mot-arc"]')).stroke }; });
  ok('rapport : logo complet statique (aucune bulle animable, pas de t dans le Œ), ardoise et or champagne', rap && rap.v === 'complet' && rap.bulles === 0 && rap.tMono === 0 && rap.trait === 'rgb(30, 36, 43)' && rap.t === 'rgb(140, 110, 47)', rap);
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(200); await page.screenshot({ path: `${SC}/shots/t124-impression.png` }); await page.emulateMedia({ media: 'screen' });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('button:has-text("⬇ PDF")').first().click()]);
  fs.mkdirSync(SC + '/pdf', { recursive: true }); await dl.saveAs(SC + '/pdf/t124-rapport.pdf');
  const pdf = fs.readFileSync(SC + '/pdf/t124-rapport.pdf', 'latin1');
  ok('export PDF du rapport produit (logo vectoriel dans l’en-tête : voir la capture de la 1re page)', pdf.startsWith('%PDF') && pdf.length > 2000, pdf.length);
  ok('bureau : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}

// ---- 2. téléphone : en-tête en monogramme, animations du monogramme, toucher, t qui renvoie les bulles, Sablier
{
  const { browser, page, errors } = await open({ mobile: true, viewport: { width: 390, height: 800 } }); await page.evaluate(OUTILS);
  const tel = await page.evaluate(() => { const s = document.querySelector('header .oe-logo'); const r = s.getBoundingClientRect(); return { v: s.dataset.logo, h: Math.round(r.height), t: getComputedStyle(s.querySelector('[data-oe="t-arc"]')).stroke, lettres: s.querySelectorAll('[data-oe="lettre"]').length, large: document.documentElement.scrollWidth }; });
  ok('téléphone : monogramme A1 dans l’en-tête (34 px, t doré dans le Œ, pas de lettres), aucune page plus large que l’écran', tel.v === 'monogramme' && tel.h === 34 && tel.lettres === 0 && tel.large <= 390, tel);
  await page.screenshot({ path: `${SC}/shots/t124-telephone.png`, clip: { x: 0, y: 0, width: 390, height: 90 } });
  const base = await stable(page, H);
  for (const [c, m] of [['oenotrack', 'light'], ['bio', 'dark']]) {
    await charte(page, c, m);
    for (const nom of ['apparition', 'ronde', 'effervescence', 'jonglage']) {
      await page.evaluate(() => window.__mutations('header .oe-logo'));
      await page.evaluate((n) => logoJouer(n), nom); const nMut = await page.evaluate(() => window.__nMut);
      const apres = await stable(page, H);
      ok(`monogramme (${c} ${m}) : « ${nom} » se joue et le logo revient exactement à son état d’origine`, nMut > 20 && apres === base, { nMut, diff: apres.split('\n').filter((l, i) => l !== base.split('\n')[i]).slice(0, 4) });
    }
  }
  await charte(page, 'oenotrack', 'light');
  // chargement : le t tourne comme une aiguille, puis s'arrête et revient
  await page.evaluate(() => { window.__finOcc = logoOccupation(() => new Promise((r) => setTimeout(r, 2000))); });
  await page.waitForTimeout(1000); const ang = await page.evaluate(() => document.querySelector('header .oe-logo [data-oe="t"]').getAttribute('transform') || '');
  await page.evaluate(() => window.__finOcc); const apresCh = await stable(page, H);
  ok('opération longue : le t du monogramme tourne comme une aiguille, puis s’arrête proprement à sa place', /rotate\((-?[\d.]+)/.test(ang) && Math.abs(+ang.match(/rotate\((-?[\d.]+)/)[1]) > 5 && apresCh === base, ang);
  // toucher : le logo de l'en-tête est un lien (le toucher ouvre la présentation) ; on touche un monogramme animé qui n'en est pas un
  await page.evaluate(() => { const d = document.createElement('div'); d.id = 'mono-test'; d.style.cssText = 'position:fixed;left:20px;top:220px;z-index:9999;background:#fff;padding:8px'; document.body.appendChild(d); ReactDOM.createRoot(d).render(React.createElement(LogoOenotrack, { variante: 'monogramme', hauteur: 150, anime: true })); });
  await page.waitForTimeout(400); const M = '#mono-test .oe-logo'; const baseM = await stable(page, M);
  const p = await page.evaluate((s) => window.__ecran(s, 16.8, 31), M); await page.touchscreen.tap(p.x, p.y); await page.waitForTimeout(120);
  const B = await page.evaluate((s) => window.__bulles(s), M);
  ok('toucher : seule la bulle touchée part (à l’opposé du doigt), les autres restent en place', B[0].x > 18.2 && Math.abs(B[1].x - 24) < 0.01 && Math.abs(B[2].y - 13) < 0.01, B);
  await stable(page, M);
  // le t renvoie une bulle qui fonce sur sa barre (flipper) ; la bulle reste dans la cuve
  const q = await page.evaluate((s) => window.__ecran(s, 22.3, 21), M); await page.touchscreen.tap(q.x, q.y); // pousse la bulle moyenne vers la barre du t
  let pivot = false; let dehors = 0;
  for (let i = 0; i < 25; i++) { await page.waitForTimeout(40); const e = await page.evaluate((s) => ({ t: document.querySelector(s).querySelector('[data-oe="t"]').getAttribute('transform') || '', b: window.__bulles(s) }), M); const a = /rotate\((-?[\d.]+)/.exec(e.t); if (a && Math.abs(+a[1]) > 2) pivot = true; if (e.b.some((b) => Math.hypot(b.x - 22, b.y - 24) > 16 - b.r + 0.05)) dehors++; }
  ok('le t joueur pivote pour renvoyer la bulle qui fonce sur sa barre ; elle reste dans la cuve', pivot && dehors === 0, { pivot, dehors });
  ok('… puis tout revient en place', (await stable(page, M)) === baseM);
  // Sablier (à la place de « ⏳ ») : petit monogramme simplifié dont le t tourne
  const sab = await page.evaluate(() => new Promise((res) => { const d = document.createElement('div'); document.body.appendChild(d); ReactDOM.createRoot(d).render(React.createElement(Sablier, {})); setTimeout(() => { const s = d.querySelector('svg'); const a1 = s.querySelector('[data-oe="t"]').getAttribute('transform'); setTimeout(() => res({ simple: s.hasAttribute('data-logo-simple'), bulles: s.querySelectorAll('circle').length, a1, a2: s.querySelector('[data-oe="t"]').getAttribute('transform'), cache: s.getAttribute('aria-hidden') }), 300); }, 600); }));
  ok('Sablier : monogramme simplifié (une bulle), décoratif, dont le t tourne comme une aiguille', sab.simple && sab.bulles === 2 && sab.cache === 'true' && sab.a1 && sab.a1 !== sab.a2, sab);
  ok('téléphone : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}

// ---- 3. 0.65.0-alpha.2 : animation au hasard à intervalle aléatoire (2 à 5 min en vrai, 1,5 à 2,5 s en test), même pendant l'utilisation
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 }, init: () => { window.__logoAleatoireMs = [1500, 2500]; } });
  await page.reload(); await page.waitForTimeout(300); await page.evaluate(OUTILS); // même session : pas d'apparition
  await page.evaluate(() => window.__mutations('header .oe-logo'));
  await page.waitForTimeout(700); const avant = await page.evaluate(() => window.__nMut);
  // l'utilisateur travaille : touches et clics pendant 4 s
  for (let i = 0; i < 16; i++) { await page.keyboard.press('Shift'); await page.mouse.click(640, 700); await page.waitForTimeout(250); }
  const pendant = await page.evaluate(() => window.__nMut);
  ok('animation au hasard (intervalle réduit pour le test) : rien avant le délai, puis une animation même pendant que l’utilisateur agit', avant === 0 && pendant > 20, { avant, pendant });
  const apparition = await page.evaluate(() => sessionStorage.getItem('oenotrack-logo-apparition-lancement'));
  await stable(page, H, 4000).catch(() => {});
  ok('… l’apparition n’est jamais tirée au hasard (elle reste une fois par session)', apparition === '1');
  ok('animation au hasard : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
{
  const { browser, page } = await open({ viewport: { width: 1280, height: 900 }, init: () => { window.__logoAleatoireMs = [800, 1000]; try { localStorage.setItem('oenotrack-animations', 'reduire'); } catch (e) { /* ignoré */ } } });
  await page.waitForTimeout(500); await page.evaluate(OUTILS); await page.evaluate(() => window.__mutations('header .oe-logo')); await page.waitForTimeout(2500);
  ok('« Réduire les animations » : aucune animation au hasard', (await page.evaluate(() => window.__nMut)) === 0);
  await browser.close();
}

// ---- 4. prefers-reduced-motion : rien ne bouge
{
  const { browser, page } = await open({ viewport: { width: 1280, height: 900 } });
  await page.emulateMedia({ reducedMotion: 'reduce' }); await page.reload(); await page.waitForTimeout(1500); await page.evaluate(OUTILS);
  await page.evaluate(() => window.__mutations('header .oe-logo')); await page.evaluate(() => logoJouer('voyage')); await geste(page, H, [8, 31], [28, 31], 1); await page.waitForTimeout(400);
  ok('préférence du système « réduire les animations » : aucune animation ni clin d’œil', (await page.evaluate(() => window.__nMut)) === 0);
  await browser.close();
}

// ---- 5. écran de connexion : logo complet, apparition une fois par session, clin d'œil, clic vers la présentation ; anglais
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); d.settings.securite = { actif: true }; d.utilisateurs = [...(d.utilisateurs || []), { id: 'u-t124', identifiant: 'fictif', nom: 'Fictif', profilId: 'admin', actif: true }]; localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1200); await page.evaluate(OUTILS);
  const C = '[data-connexion] .oe-logo';
  const con = await page.evaluate((s) => ({ v: document.querySelector(s).dataset.logo, cle: sessionStorage.getItem('oenotrack-logo-apparition-connexion'), titre: !!document.querySelector(s).closest('[title]') }), C);
  ok('connexion : logo complet, apparition jouée une fois par session, sans infobulle', con.v === 'complet' && con.cle === '1' && !con.titre, con);
  await stable(page, C);
  await geste(page, C, [8, 31], [28, 31], 1); await page.waitForTimeout(250);
  ok('connexion : une bulle touchée part aussi', (await page.evaluate((s) => window.__bulles(s), C))[0].x > 18.5);
  const pt = await page.evaluate((s) => window.__ecran(s, 140, 34), C); await page.mouse.click(pt.x, pt.y); await page.waitForTimeout(500);
  ok('connexion : le clic sur le logo ouvre toujours la présentation', (await page.locator('[data-accueil="revoir"]').count()) === 1);
  ok('connexion : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
{
  const { browser, page, errors } = await open({ init: () => { try { localStorage.setItem('oenotrack-langue', 'en'); } catch (e) { /* ignoré */ } } });
  const en = await page.evaluate(() => document.querySelector('header [data-brand-presentation]').getAttribute('aria-label'));
  ok('anglais : libellé du lien traduit, nom « Œnotrack » jamais traduit', /presentation page/i.test(en) && /Œnotrack/.test(en), en);
  ok('anglais : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
await pause(10);
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t124)');
process.exitCode = ko ? 1 : 0;
