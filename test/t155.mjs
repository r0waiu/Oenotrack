// 0.85.0-alpha.1 : icônes dessinées pour Œnotrack — chaque emoji ou symbole de l'interface est un SVG en ligne (trait = couleur du
// texte, accent et accent doux = couleurs de la charte et du mode) ; caractère d'origine gardé, invisible (texte lu, recherche,
// traduction) ; icônes propres des modules ; listes déroulantes inchangées ; anglais (phrases recoupées aux icônes) ; PDF (icônes
// dessinées en vecteurs), fichier HTML exporté (styles repris) ; réglage « Icônes » de l'appareil (emoji du système) ; téléphone ;
// aucune police d'icônes. Données fictives (jeu d'exemple).
import { open } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true }); fs.mkdirSync(SC + '/pdf', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const couleurs = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const f = (q) => { const x = e.querySelector(q); return x ? getComputedStyle(x).fill : null; };
  return { trait: f('.oei-c'), accent: f('.oei-a'), doux: f('.oei-d'), couleur: getComputedStyle(e).color }; }, sel);

// ---- 1. bureau, français
{
  const { browser, page, errors } = await open({ viewport: { width: 1500, height: 900 } });
  await page.waitForTimeout(600);
  const n = await page.locator('.oei').count();
  ok('bureau : les emoji et symboles de l’écran sont des icônes dessinées (SVG en ligne)', n > 40, n);
  const polices = await page.evaluate(() => [...document.fonts].map((f) => f.family).filter((x) => /icone/i.test(x)).length + [...document.querySelectorAll('style')].filter((s) => /font-palette/.test(s.textContent)).length);
  ok('… aucune police d’icônes ni palette de police dans la page', polices === 0, polices);
  const cache = await page.evaluate(() => { const t = [...document.querySelectorAll('.oei-t')].slice(0, 30); return t.every((x) => getComputedStyle(x).opacity === '0' && x.textContent.length > 0); });
  ok('… le caractère d’origine reste dans la page, invisible, sous son dessin', cache);
  // menu latéral : icônes propres des modules, libellé lu seul
  const cuv = await page.evaluate(() => { const b = document.querySelector('#tab-cuverie'); const i = b && b.querySelector('.menu-lat-ic .oei'); return { dessin: !!(i && i.querySelector('svg')), cache: i ? i.querySelector('.oei-t') : 'x', txt: b && b.textContent.trim() }; });
  ok('menu latéral : icône propre de la Cuverie (cuve dessinée), nom du module lu seul', cuv.dessin && cuv.cache === null && cuv.txt === 'Cuverie & Lots', cuv);
  // texte lu inchangé (bouton avec icône)
  const qui = await page.locator('[data-operateur-appareil]').innerText();
  ok('texte lu inchangé : « 👤 Qui saisit ? » (icône et mots sur une ligne)', /^👤 Qui saisit \?$/.test(qui.trim()), qui);
  // couleurs : charte de base (clair) → trait ardoise, accent or
  await page.click('#tab-hygiene'); await page.waitForTimeout(500);
  const c1 = await couleurs(page, '.btn:not(.btn-primary) .oei');
  ok('couleurs (charte Œnotrack, clair) : trait = couleur du texte, accent or, accent doux transparent', c1 && c1.trait === c1.couleur && (!c1.accent || c1.accent === 'rgb(140, 110, 47)') && (!c1.doux || /rgba\(180, 146, 73, 0\.36\)/.test(c1.doux)), c1);
  const plein = await couleurs(page, '.btn-primary .oei');
  ok('… bouton plein : accent de la couleur du texte du bouton', plein && (!plein.accent || plein.accent === 'rgb(255, 255, 255)'), plein);
  // listes déroulantes : jamais d'icône dessinée dans une option
  const opt = await page.evaluate(() => document.querySelectorAll('option .oei, select .oei').length);
  ok('listes déroulantes : aucune icône dessinée dans une option (texte d’origine)', opt === 0, opt);
  await page.screenshot({ path: `${SC}/shots/t155-bureau.png` });
  // autre charte en mode sombre : couleurs suivies
  await page.evaluate(() => { document.documentElement.setAttribute('data-charte', 'bordeaux'); document.documentElement.setAttribute('data-mode', 'dark'); }); await page.waitForTimeout(200);
  const c2 = await couleurs(page, '.oei:has(.oei-a):not(.topbar .oei):not(.btn-primary .oei):not(.chip-accent .oei)');
  const acc2 = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--oei-accent').trim());
  ok('autre charte (Bordeaux), mode sombre : l’accent suit la charte (rosé de la charte #D98C95, plus l’or du logo)', c2 && acc2 === '#D98C95' && c2.accent === 'rgb(217, 140, 149)' && c2.trait === c2.couleur, [c2, acc2]);
  const dx2 = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--oei-doux').trim());
  ok('… accent doux = or de la charte Bordeaux atténué', dx2 === 'rgba(215,190,133,0.3)', dx2);
  // 0.85.0-alpha.2 : chaque charte en mode clair a ses propres couleurs (Bordeaux : or, accent confondu avec le texte ; Inox : bleu)
  await page.evaluate(() => { document.documentElement.setAttribute('data-charte', 'inox'); document.documentElement.removeAttribute('data-mode'); }); await page.waitForTimeout(200);
  const c3 = await couleurs(page, '.oei:has(.oei-a):not(.topbar .oei):not(.btn-primary .oei):not(.chip-accent .oei)');
  ok('charte Inox, mode clair : accent bleu de la charte, accent doux vert de la charte', c3 && c3.accent === 'rgb(15, 76, 129)' && (!c3.doux || /rgba\(16, 185, 129, 0\.36\)/.test(c3.doux)), c3);
  const band3 = await couleurs(page, '.topbar .oei:has(.oei-a)');
  ok('… dans l’en-tête (bandeau sombre) : or du bandeau de la charte', !band3 || band3.accent === 'rgb(52, 211, 153)', band3);
  await page.screenshot({ path: `${SC}/shots/t155-sombre.png` });
  await page.evaluate(() => { document.documentElement.setAttribute('data-charte', 'oenotrack'); document.documentElement.removeAttribute('data-mode'); });
  // PDF : icônes dessinées en vecteurs
  await page.click('#tab-cave'); await page.waitForTimeout(500);
  await page.locator('[data-imprimer-liste]').first().click(); await page.waitForTimeout(700);
  const rapIc = await page.locator('.report .oei').count();
  const rapCol = await couleurs(page, '.report .oei');
  ok('rapport : icônes aux couleurs de la charte de base (papier blanc)', rapIc > 0 && rapCol && (!rapCol.accent || rapCol.accent === 'rgb(140, 110, 47)'), [rapIc, rapCol]);
  // 0.85.0-alpha.3 : impressions, PDF et fichiers exportés aux couleurs de la charte (celles du mode clair : papier blanc), même en sombre
  await page.evaluate(() => { document.documentElement.setAttribute('data-charte', 'inox'); document.documentElement.setAttribute('data-mode', 'dark'); }); await page.waitForTimeout(250);
  const rapInox = await page.evaluate(() => { const r = document.querySelector('.report'); const cs = r && getComputedStyle(r); const a = r && r.querySelector('.oei-a');
    return r && { acc: cs.getPropertyValue('--oei-accent').trim(), doux: cs.getPropertyValue('--oei-doux').trim(), fill: a ? getComputedStyle(a).fill : null }; });
  ok('rapport en charte Inox, mode sombre : icônes aux couleurs claires de la charte (bleu #0F4C81, vert atténué)', rapInox && rapInox.acc === '#0F4C81' && rapInox.doux === 'rgba(16,185,129,0.36)' && (!rapInox.fill || rapInox.fill === 'rgb(15, 76, 129)'), rapInox);
  await page.emulateMedia({ media: 'print' }); await page.waitForTimeout(150);
  const impr = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--oei-accent').trim());
  await page.emulateMedia({ media: 'screen' });
  ok('impression : accent des icônes = couleur « papier » de la charte (plus la charte de base)', impr === 'var(--oei-papier-accent,#8C6E2F)' || impr === '#0F4C81', impr);
  // une icône à accent ajoutée au rapport (la liste de la Cave n'a que des flèches, sans accent)
  await page.evaluate(() => { const cp = Number(Object.keys(ICONES_CHEMINS).find((k) => ICONES_CHEMINS[k][1])); const r = document.querySelector('.report h1, .report h2, .report');
    const sp = document.createElement('span'); sp.className = 'oei'; sp.setAttribute('data-c', String.fromCodePoint(cp)); sp.setAttribute('data-test-ic', '1');
    sp.innerHTML = iconeSvgTexte(cp) + `<span class="oei-t">${String.fromCodePoint(cp)}</span>`; r.appendChild(sp); });
  await page.evaluate(() => { window.__pdfAcc = []; const o = window.pdfIcone; window.pdfIcone = function (...a) { const ic = a[1]; if (ic && ICONES_CHEMINS[ic.cp] && ICONES_CHEMINS[ic.cp][1] && ic.acc) window.__pdfAcc.push([ic.acc.r, ic.acc.g, ic.acc.b].map((x) => Math.round(x * 255)).join(',')); return o.apply(this, a); }; });
  await page.evaluate(() => { const o = window.pdfIcone; window.__nIc = 0; window.pdfIcone = function (...a) { window.__nIc += 1; return o.apply(this, a); }; });
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), page.locator('button:has-text("⬇ PDF")').first().click()]);
  await dl.saveAs(SC + '/pdf/t155-rapport.pdf'); const pdf = fs.readFileSync(SC + '/pdf/t155-rapport.pdf', 'latin1');
  const nIc = await page.evaluate(() => window.__nIc);
  ok('PDF : produit, icônes dessinées en vecteurs (caractère invisible jamais écrit)', pdf.startsWith('%PDF') && nIc >= rapIc, [pdf.length, nIc, rapIc]);
  const pdfAcc = await page.evaluate(() => window.__pdfAcc.join(' '));
  ok('PDF en charte Inox : couleur d’accent des icônes = bleu de la charte (15,76,129), jamais l’or de la charte de base', pdfAcc.trim().length > 0 && pdfAcc.split(' ').filter(Boolean).every((x) => x === '15,76,129'), pdfAcc.slice(0, 300));
  const btnHtml = page.locator('button:has-text("⬇ HTML")').first();
  if (await btnHtml.count()) {
    const [d2] = await Promise.all([page.waitForEvent('download', { timeout: 30000 }), btnHtml.click()]);
    await d2.saveAs(SC + '/pdf/t155-rapport.html'); const h = fs.readFileSync(SC + '/pdf/t155-rapport.html', 'utf8');
    ok('fichier HTML exporté : icônes et leurs styles repris (caractère d’origine masqué)', /class="oei-svg"/.test(h) && /\.oei-t\{[^}]*opacity:0/.test(h) && !/font-palette/.test(h));
    ok('fichier HTML exporté : couleurs « papier » de la charte en cours écrites (Inox)', /--oei-papier-accent:#0F4C81;--oei-papier-doux:rgba\(16,185,129,0\.36\)/.test(h));
  } else ok('fichier HTML exporté : bouton présent', false);
  await page.evaluate(() => { document.documentElement.setAttribute('data-charte', 'oenotrack'); document.documentElement.removeAttribute('data-mode'); });
  const nb = await page.evaluate(() => document.getElementsByTagName('*').length);
  ok('nombre d’éléments de la page raisonnable (moins de 15 000)', nb < 15000, nb);
  ok('bureau : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}

// ---- 2. anglais : phrases traduites d'un bloc puis recoupées aux icônes
{
  const { browser, page, errors } = await open({ viewport: { width: 1500, height: 900 }, init: () => localStorage.setItem('oenotrack-langue', 'en') });
  await page.waitForTimeout(800);
  const qui = await page.locator('[data-operateur-appareil]').innerText();
  ok('anglais : « 👤 Who is entering? » (icône gardée, mots traduits)', /^👤 Who is entering\?$/.test(qui.trim()), qui);
  const fr = await page.evaluate(() => { const out = []; for (const e of document.querySelectorAll('.oei-l')) { const t = e.textContent; if (/[a-zà-ÿ]{4,}/i.test(t) && /\b(les|des|une|pour|avec|dans)\b/.test(t)) out.push(t.slice(0, 80)); } return out.slice(0, 5); });
  ok('anglais : aucune phrase française restée autour d’une icône', fr.length === 0, fr);
  const voir = await page.locator('text=/See the containers/').count() + await page.locator('text=/See containers/').count();
  ok('… flèche au milieu ou à la fin d’une phrase : traduite (« Voir les contenants → »)', voir > 0 || !(await page.locator('text=/Voir les contenants/').count()), voir);
  ok('anglais : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}

// ---- 3. réglage de l'appareil : emoji du système, puis retour
{
  const { browser, page, errors } = await open({ viewport: { width: 1280, height: 900 } });
  await page.click('#tab-params'); await page.waitForTimeout(400);
  await page.locator('[data-params-item="base"]').first().click().catch(() => {}); await page.waitForTimeout(400);
  const reg = page.locator('[data-icones-reglage]');
  ok('Paramètres › Affichage & application : réglage « Icônes » (icônes d’Œnotrack choisies)', (await reg.count()) === 1 && (await page.locator('[data-icones-choix="dessinees"]').getAttribute('aria-pressed')) === 'true');
  await page.locator('[data-icones-choix="systeme"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(2200);
  const apres = await page.evaluate(() => ({ cle: localStorage.getItem('oenotrack-icones'), n: document.querySelectorAll('.oei').length }));
  ok('« Emoji de l’appareil » : page rechargée, plus aucune icône dessinée, réglage gardé sur l’appareil seulement', apres.cle === 'systeme' && apres.n === 0, apres);
  const qui = await page.locator('[data-operateur-appareil]').innerText();
  ok('… textes identiques (emoji du système)', /^👤 Qui saisit \?$/.test(qui.trim()), qui);
  await page.click('#tab-params'); await page.waitForTimeout(400);
  await page.locator('[data-params-item="base"]').first().click().catch(() => {}); await page.waitForTimeout(400);
  await page.locator('[data-icones-choix="dessinees"]').click(); await page.waitForTimeout(300); await page.locator('[data-cfm-ok]').click(); await page.waitForTimeout(2200);
  const retour = await page.evaluate(() => ({ cle: localStorage.getItem('oenotrack-icones'), n: document.querySelectorAll('.oei').length }));
  ok('… retour aux icônes d’Œnotrack', retour.cle === null && retour.n > 20, retour);
  ok('réglage : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}

// ---- 4. téléphone
{
  const { browser, page, errors } = await open({ viewport: { width: 390, height: 844 }, mobile: true });
  await page.waitForTimeout(600);
  const bb = await page.evaluate(() => { const i = document.querySelector('[data-barre-basse-item="cuverie"] .oei'); return !!(i && i.querySelector('svg')); });
  ok('téléphone : barre du bas avec l’icône propre de la Cuverie', bb);
  for (const t of ['#tab-ops', '#tab-hygiene', '#tab-intrants']) { await page.click(t).catch(() => {}); await page.waitForTimeout(400); }
  const large = await page.evaluate(() => document.documentElement.scrollWidth);
  ok('… aucune page plus large que l’écran', large <= 392, large);
  await page.screenshot({ path: `${SC}/shots/t155-telephone.png` });
  ok('téléphone : aucune erreur', !errors.length, errors.slice(0, 3));
  await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS PASSENT (t155 : icônes dessinées)');
process.exit(ko ? 1 : 0);
