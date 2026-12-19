// 0.58.0-alpha.2 : interface ordinateur, tablette, téléphone (audit, lot E) — Cuverie en cartes par défaut au téléphone (plan accessible,
// « ⋯ » du plan de 40 px et focalisable, choix retenu sur l'appareil), en-tête compact jusqu'à 1024 px, plein écran (API simulée, API
// absente), questionnaire (modes d'abord, IA repliée, lien vers le modèle installé sur l'ordinateur), codification en liste déroulante au
// téléphone, « Tirage » en anglais, « Apporteur » dans la pesée, contrastes des pastilles colorées (toutes les chartes, clair et sombre),
// légende du plan de vinification en sombre, bouton de Sauvegarde à 768 px, traçabilité en cartes, liste des analyses par pages.
// Données fictives (jeu d'exemple).
import { open, vignoble } from './ui.mjs'; import fs from 'fs';
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 900) : ''); };
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ');
const largeur = (page) => page.evaluate(() => document.documentElement.scrollWidth);
// rapport de contraste de deux couleurs CSS quelconques (oklch, color-mix…) : converties en sRGB par un canevas
const CONTRASTE = () => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 1; const g = cv.getContext('2d', { willReadFrequently: true });
  const rgb = (c) => { g.clearRect(0, 0, 1, 1); g.fillStyle = '#000'; g.fillStyle = c; g.fillRect(0, 0, 1, 1); const d = g.getImageData(0, 0, 1, 1).data; return [d[0], d[1], d[2]]; };
  const lum = (c) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; const [r, gg, b] = rgb(c); return 0.2126 * f(r) + 0.7152 * f(gg) + 0.0722 * f(b); };
  window.__contraste = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
  // fond réellement vu sous un élément : fonds translucides empilés jusqu'au premier fond opaque (ou la page)
  window.__fondDe = (el) => { const L = []; let p = el; while (p && p.nodeType === 1) { const c = getComputedStyle(p).backgroundColor; L.push(c); g.clearRect(0, 0, 1, 1); g.fillStyle = c; g.fillRect(0, 0, 1, 1); if (g.getImageData(0, 0, 1, 1).data[3] === 255) break; p = p.parentElement; }
    g.clearRect(0, 0, 1, 1); g.fillStyle = '#fff'; g.fillRect(0, 0, 1, 1); L.reverse().forEach((c) => { g.fillStyle = c; g.fillRect(0, 0, 1, 1); }); const d = g.getImageData(0, 0, 1, 1).data; return `rgb(${d[0]}, ${d[1]}, ${d[2]})`; };
};
// simulation de l'API plein écran (Chromium sans affichage) : fullscreenElement posé, fullscreenchange envoyé, options gardées
const PLEIN_SIMULE = () => {
  let el = null; window.__pleinOptions = null;
  Object.defineProperty(Document.prototype, 'fullscreenElement', { configurable: true, get() { return el; } });
  Object.defineProperty(Document.prototype, 'fullscreenEnabled', { configurable: true, get() { return true; } });
  Element.prototype.requestFullscreen = function (o) { window.__pleinOptions = o || null; el = this; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };
  Document.prototype.exitFullscreen = function () { el = null; document.dispatchEvent(new Event('fullscreenchange')); return Promise.resolve(); };
};
const PLEIN_ABSENT = () => { delete Element.prototype.requestFullscreen; delete Element.prototype.webkitRequestFullscreen; try { Object.defineProperty(Element.prototype, 'requestFullscreen', { configurable: true, value: undefined }); } catch (e) { /* ignoré */ } };

{ // ---- téléphone : cuverie, plein écran, codification, traçabilité, pesée, analyses
  const { browser, page, errors } = await open({ init: PLEIN_SIMULE, viewport: { width: 390, height: 844 }, mobile: true });
  await page.click('#tab-vinification'); await page.waitForTimeout(500);
  ok('E1 téléphone : la Cuverie s’ouvre en vue « Cartes » (pas de plan réduit à 42 %)', (await page.locator('.tankcard').count()) > 0 && (await page.locator('.planwrap').count()) === 0 && (await page.locator('main [role=tab][aria-selected="true"]', { hasText: 'Cartes' }).count()) === 1);
  await page.locator('main [role=tab]', { hasText: 'Plan de cave' }).first().click(); await page.waitForTimeout(400);
  const dots = page.locator('[data-plan-menu]').first(); const bd = await dots.boundingBox();
  ok('… plan toujours accessible ; « ⋯ » d’un contenant : cible d’au moins 40 px réels et focalisable', (await page.locator('.planwrap').count()) >= 1 && bd && bd.width >= 39.5 && bd.height >= 39.5 && (await dots.getAttribute('tabindex')) !== '-1', bd);
  await dots.focus(); await page.keyboard.press('Enter'); await page.waitForTimeout(300);
  ok('… « ⋯ » au clavier : menu des opérations ouvert', (await page.locator('[role=menu]').count()) >= 1);
  await page.keyboard.press('Escape'); await page.waitForTimeout(200);
  ok('… choix retenu sur cet appareil (clé oenotrack-cuverie-vue), jamais dans la base', (await page.evaluate(() => localStorage.getItem('oenotrack-cuverie-vue'))) === 'plan' && !(await page.evaluate(() => localStorage.getItem('oenotrack-db-v2'))).includes('cuverie-vue'));
  await page.reload(); await page.waitForTimeout(1300); await page.click('#tab-vinification'); await page.waitForTimeout(500);
  ok('… après rechargement : le plan choisi reste affiché', (await page.locator('.planwrap').count()) >= 1);
  await page.screenshot({ path: `${SC}/shots/t120-plan-telephone.png` });
  // plein écran (API simulée)
  await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(200);
  const pe = page.locator('[data-plein-ecran]');
  ok('E5 « ⋯ » : bouton « ⛶ Plein écran » au téléphone', await pe.isVisible() && /Plein écran/.test(await pe.innerText()) && (await pe.getAttribute('data-plein-ecran')) === 'possible');
  await pe.click(); await page.waitForTimeout(300);
  ok('… plein écran demandé (navigationUI « hide »), état suivi : « Quitter le plein écran »', (await page.evaluate(() => (window.__pleinOptions || {}).navigationUI)) === 'hide' && (await page.locator('[data-plein-ecran="actif"]').count()) === 1);
  if (!(await page.locator('[data-plein-ecran]').isVisible())) { await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(200); }
  ok('… libellé « Quitter le plein écran »', /Quitter le plein écran/.test(await page.locator('[data-plein-ecran]').innerText()));
  await page.locator('[data-plein-ecran]').click(); await page.waitForTimeout(300);
  ok('… plein écran quitté ; rien dans la base', (await page.locator('[data-plein-ecran="actif"]').count()) === 0 && !(await page.evaluate(() => localStorage.getItem('oenotrack-db-v2'))).includes('plein'));
  // codification en liste déroulante
  await page.click('#tab-params'); await page.waitForTimeout(400);
  await page.locator('[data-params-item="codification"]').click(); await page.waitForTimeout(400);
  await page.getByRole('tab', { name: 'Règles par stade' }).click(); await page.waitForTimeout(300); // 0.59.0-alpha.1 : vue d'ensemble d'abord
  const sel = page.locator('select[data-codif-stade-select]');
  const nGrp = await sel.locator('optgroup').count();
  ok('E4 codification au téléphone : stades dans une liste déroulante (un groupe par regroupement), plus de rangée de boutons ; un seul titre', (await sel.count()) === 1 && nGrp >= 8 && (await page.locator('[data-codif-choix-stade]').count()) === 0 && !(await page.locator('[data-codification] h3.sec-t').isVisible()) && await page.locator('[data-params-retour]').isVisible(), { nGrp });
  await sel.selectOption('tirage'); await page.waitForTimeout(300);
  ok('… choisir un stade ouvre son éditeur', (await page.locator('[data-codif-stade="tirage"]').count()) === 1 && (await largeur(page)) <= 391);
  // traçabilité en cartes
  await page.click('#tab-trace'); await page.waitForTimeout(400);
  await page.locator('main [role=tab]', { hasText: 'Conformité' }).first().click(); await page.waitForTimeout(400);
  const tC = await page.locator('[data-conformite-registre]').innerText();
  ok('E10 Conformité réglementaire au téléphone : tableau en cartes (ou aucun lot en alerte), rien de coupé', ((await page.locator('[data-conformite-registre] [data-trace-tbl] .tbl-cartes').count()) === 1 || /Aucun lot en alerte/.test(tC)) && (await largeur(page)) <= 391 && /Labels & cahiers des charges/.test(tC), tC.slice(0, 200));
  await page.locator('main [role=tab]').nth(1).click(); await page.waitForTimeout(400);
  const ech = page.locator('main select').first(); const opts = await ech.locator('option').evaluateAll((L) => L.map((o) => o.value).filter(Boolean));
  if (opts.length) { await ech.selectOption(opts[0]); await page.waitForTimeout(500); }
  ok('… Échelle des crus : tableaux en cartes, codes de lot sur une ligne, rien de plus large que l’écran', (await page.locator('[data-trace-tbl] .tbl-cartes').count()) >= 1 && (await largeur(page)) <= 391 && (await page.locator('[data-trace-tbl] .linkish').first().evaluate((e) => getComputedStyle(e).whiteSpace).catch(() => 'nowrap')) === 'nowrap');
  // pesée : apporteur
  await page.click('#tab-pressoir'); await page.waitForTimeout(400);
  await page.locator('[data-nouvelle-pesee]').click(); await page.waitForTimeout(400);
  const ap = page.locator('.overlay').last().locator('input[aria-label="Apporteur"]');
  ok('E7 pesée : « Apporteur » (libellé, champ « Apporteur : commencez à écrire… », bouton « Ajouter un apporteur »)', (await ap.count()) === 1 && (await ap.getAttribute('placeholder')) === 'Apporteur : commencez à écrire…' && (await page.locator('.overlay').last().locator('button[aria-label="Ajouter un apporteur"]').count()) === 1);
  // E17 : message passager au-dessus du pied de la fiche
  await page.evaluate(() => { const t = document.createElement('div'); t.className = 'toast'; t.textContent = 'essai'; t.id = 'toast-essai'; document.body.appendChild(t); });
  const tb = await page.locator('#toast-essai').boundingBox(); const pied = await page.locator('.overlay').last().locator('.sheet-foot, [data-sheet-pied], footer').last().boundingBox().catch(() => null);
  ok('E17 téléphone, fiche ouverte : le message passager s’affiche en haut (jamais sur le pied de la fiche)', tb && tb.y < 200, { tb, pied });
  await page.evaluate(() => document.getElementById('toast-essai').remove());
  await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  const ck = await page.evaluate(() => { const l = document.createElement('label'); l.className = 'check-l inline-flex items-center gap-2 text-sm'; l.innerHTML = '<input type="checkbox" class="h-4 w-4">x'; document.querySelector('main').appendChild(l); const r = { l: l.getBoundingClientRect().height, c: l.querySelector('input').getBoundingClientRect().width }; const a = document.createElement('a'); a.href = '#'; a.textContent = 'x'; const f = document.querySelector('.appfoot .wrap'); f.appendChild(a); r.pied = a.getBoundingClientRect().height; a.remove(); l.remove(); return r; });
  ok('E18 / E23 téléphone : case à cocher de 20 px dans un libellé de 40 px, liens du pied de page de 40 px', ck.l >= 40 && ck.c >= 19.5 && ck.pied >= 40, ck);
  ok('aucune erreur (téléphone)', errors.length === 0, errors);
  await browser.close();
}
{ // ---- API plein écran absente (Safari sur iPhone)
  const { browser, page, errors } = await open({ init: PLEIN_ABSENT, viewport: { width: 390, height: 844 }, mobile: true });
  await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(200);
  ok('E5 sans API : bouton « ⛶ Plein écran » marqué indisponible', (await page.locator('[data-plein-ecran="indisponible"]').count()) === 1);
  await page.locator('[data-plein-ecran]').click(); await page.waitForTimeout(200);
  ok('… il explique l’ajout à l’écran d’accueil', /Ajoutez Œnotrack à l’écran d’accueil \(Partager › Sur l’écran d’accueil\)/.test(await txt(page.locator('[data-plein-ecran-aide]'))));
  ok('aucune erreur (sans API)', errors.length === 0, errors); await browser.close();
}
{ // ---- tablette : en-tête compact jusqu'à 1024 px ; Sauvegarde à 768 px
  const { browser, page, errors } = await open({ viewport: { width: 1024, height: 768 }, mobile: true });
  const top = await page.evaluate(() => (document.querySelector('.navbar') || document.querySelector('[data-menu-lateral]')).getBoundingClientRect().top);
  ok('E2 tablette 1024 px : en-tête compact (« ⋯ », statuts rangés), onglets à moins de 200 px du haut', await page.locator('[data-hdr-plus]').isVisible() && !(await page.locator('#hdr-status').isVisible()) && top < 200, top);
  await page.locator('[data-hdr-plus]').click(); await page.waitForTimeout(200);
  ok('… « ⋯ » : visite, aide et plein écran', await page.locator('[data-visite-bouton]').isVisible() && await page.locator('[data-plein-ecran]').isVisible());
  await page.setViewportSize({ width: 768, height: 1024 }); await page.waitForTimeout(300);
  await page.click('#tab-params'); await page.waitForTimeout(400); await page.locator('[data-params-item="sauvegarde"]').click(); await page.waitForTimeout(600);
  if (!(await page.locator('[data-sync-fichier]').evaluate((e) => e.open))) { await page.locator('[data-sync-fichier] > summary').click(); await page.waitForTimeout(300); } // 0.82.0-alpha.1 : synchronisation par fichier repliée
  const dep = await page.evaluate(() => [...document.querySelectorAll('.sync-actions .btn')].map((b) => { const c = b.closest('.card') || b.parentElement; const r = b.getBoundingClientRect(); const q = c.getBoundingClientRect(); return { t: b.innerText.slice(0, 40), d: Math.round(r.right - q.right) }; }));
  ok('E9 768 px : boutons de synchronisation dans leur carte (« ＋ Créer le fichier de synchronisation »), page pas plus large que l’écran', dep.length > 0 && dep.every((x) => x.d <= 1) && (await largeur(page)) <= 769, dep);
  await page.setViewportSize({ width: 1280, height: 900 }); await page.waitForTimeout(300);
  ok('… bureau 1280 px : en-tête sur une ligne, état de l’appareil derrière « ⋯ » (0.76.0-alpha.1), pas de plein écran', await page.locator('[data-hdr-plus]').isVisible() && !(await page.locator('#hdr-status').isVisible()) && !(await page.locator('[data-plein-ecran]').isVisible()));
  ok('aucune erreur (tablette)', errors.length === 0, errors); await browser.close();
}
{ // ---- bureau : questionnaire, contrastes, analyses par pages, anglais
  const { browser, page, errors } = await open({ init: CONTRASTE, viewport: { width: 1360, height: 900 } });
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="base"]').click(); await page.waitForTimeout(300);
  await page.locator('[data-config-relancer]').click(); await page.waitForTimeout(500);
  const ordre = await page.evaluate(() => { const m = document.querySelector('[data-perso-modes]'); const a = document.querySelector('[data-aide="perso-ia"]'); return m && a ? !!(m.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING) : null; });
  ok('E3 questionnaire : choix Basique / Avancé d’abord, préremplissage par l’IA replié en dessous', ordre === true && (await page.locator('[data-aide="perso-ia"]').getAttribute('open')) === null && await page.locator('[data-perso-mode="basique"]').isVisible() && !(await page.locator('[data-perso-ia-cle]').isVisible()));
  await page.locator('[data-aide="perso-ia"] summary').click(); await page.waitForTimeout(200);
  ok('… déplié : service et clé, et lien vers le modèle installé sur l’ordinateur', await page.locator('[data-perso-ia-cle]').isVisible() && await page.locator('[data-perso-ia-local]').isVisible());
  await page.locator('[data-perso-ia-local]').click(); await page.waitForTimeout(400);
  ok('… le lien ouvre le guide pas à pas (Ollama, LM Studio)', (await page.locator('[data-ia-local-etapes]').count()) === 1 && (await page.locator('[data-ia-local-etape]').count()) >= 4);
  await page.keyboard.press('Escape'); await page.waitForTimeout(250); await page.keyboard.press('Escape'); await page.waitForTimeout(250);
  // Vignoble : région par défaut montrée comme choisie (profil non défini), carte sans étiquettes qui se chevauchent, cibles de 44 px
  await vignoble(page, 'Région');
  const pv = await page.evaluate(() => (JSON.parse(localStorage.getItem('oenotrack-db-v2')).settings.profilViticole || {}).defini);
  const vg = await txt(page.locator('[data-vignoble-regions]'));
  ok('E11 Vignoble, profil non défini : la région de la base est montrée comme vignoble choisi (« par défaut, à confirmer »), même libellé que « Profil actuel »', pv || ((await page.locator('[data-vignoble-regions-item]').count()) === 1 && (await page.locator('[data-vignoble-regions] [data-vignoble-defaut]').count()) === 1 && !/Aucun vignoble choisi/.test(vg) && !/non précisé/.test(await txt(page.locator('[data-profil-actuel]')))), vg);
  const carte = await page.evaluate(() => { const G = [...document.querySelectorAll('[data-carte-region]')]; G[0].ownerSVGElement.scrollIntoView({ block: 'center' }); const T = G.map((g) => g.querySelector('text').getBoundingClientRect()); const chev = []; for (let i = 0; i < T.length; i += 1) for (let j = i + 1; j < T.length; j += 1) { const a = T[i], b = T[j]; if (a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom) chev.push(`${G[i].getAttribute('data-carte-region')}/${G[j].getAttribute('data-carte-region')}`); }
    const k = (G[0].ownerSVGElement.getBoundingClientRect().width / 440); const cibles = G.map((g) => Math.round(g.querySelector('[data-carte-cible]').getBoundingClientRect().width / k));
    const centre = G.filter((g) => { const r = g.getBoundingClientRect(); const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); return !(e && e.closest('[data-carte-region]') === g); }).map((g) => g.getAttribute('data-carte-region'));
    return { chev, cibles: Math.min(...cibles), centre }; });
  ok('E12 carte des vignobles : aucune étiquette superposée, zone de clic de 44 (unités de la carte), chaque bassin cliquable en son centre', !carte.chev.length && carte.cibles >= 44 && !carte.centre.length, carte);
  // contrastes des pastilles colorées : toutes les chartes, clair et sombre
  await page.click('#tab-vinification'); await page.waitForTimeout(400);
  const cr = await page.evaluate(async () => {
    const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const couleurs = [...new Set([...stadeList(d).map((s) => stadeColor(d, s.id)), ...QUALIFS.map((q) => `var(--q${q.id})`), ...ECHELLES.map((e) => `var(--e${e.id})`), '#EED484', '#F5E6A8', '#FFFFFF', '#111111'])];
    const el = document.documentElement; const m0 = el.getAttribute('data-mode'); const c0 = el.getAttribute('data-charte'); const pire = {}; const zone = document.querySelector('main');
    for (const ch of CHARTES.map((x) => x.id)) for (const mode of ['light', 'dark']) {
      el.setAttribute('data-charte', ch); el.setAttribute('data-mode', mode); await new Promise((r) => requestAnimationFrame(r));
      for (const c of couleurs) { const e = document.createElement('span'); e.className = 'chip chip-c'; e.style.setProperty('--c', c); e.textContent = 'Moût'; zone.appendChild(e); const s = getComputedStyle(e); const k = window.__contraste(s.color, window.__fondDe(e)); const cle = `${ch}/${mode}`; if (!pire[cle] || k < pire[cle].k) pire[cle] = { k: Math.round(k * 100) / 100, c }; e.remove(); }
    }
    el.setAttribute('data-charte', c0); el.setAttribute('data-mode', m0); return pire; });
  const bas = Object.entries(cr).filter(([, v]) => v.k < 4.5);
  ok(`E13 pastilles colorées (.chip-c) ≥ 4,5:1 dans les ${Object.keys(cr).length / 2} chartes, en clair et en sombre (stades, revendications, échelle, couleurs extrêmes)`, Object.keys(cr).length >= 2 && !bas.length, bas);
  const hdr = await page.evaluate(() => { const r = []; const a = document.querySelector('[data-camp-etat]'); if (a) { const s = getComputedStyle(a); r.push(window.__contraste(s.color, s.backgroundColor)); } const l = document.querySelector('.topbar .notice-exemple .linkish'); if (l) r.push(window.__contraste(getComputedStyle(l).color, window.__fondDe(l))); return r.map((x) => Math.round(x * 100) / 100); });
  ok('… pastille « Ouverte » de l’en-tête et lien « Réinitialiser à vide » ≥ 4,5:1', hdr.length >= 1 && hdr.every((x) => x >= 4.5), hdr);
  // analyses par pages de 50
  await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const a0 = d.analyses[0]; for (let i = 0; i < 130; i += 1) d.analyses.push({ ...a0, id: `an-t120-${i}`, date: a0.date }); localStorage.setItem('oenotrack-db-v2', JSON.stringify(d)); });
  await page.reload(); await page.waitForTimeout(1500); await page.click('#tab-analyses'); await page.waitForTimeout(600);
  await page.locator('[data-analyses-liste] [data-tab-periode-choix]').first().selectOption('tout'); await page.waitForTimeout(400); /* 0.143.0-alpha.1 : campagne en cours par défaut */
  const nTot = await page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2')).analyses.length);
  const nL = () => page.locator('[data-analyses-liste] tbody tr').count();
  ok('E25 analyses : 50 lignes affichées, « Afficher plus » annonce le total', (await nL()) === 50 && new RegExp(`50 analyses affichées sur ${nTot}`).test((await txt(page.locator('[data-analyses-plus]'))).replace(/\s/g, ' ').replace(/(\d) (\d)/g, '$1$2')), [await nL(), nTot]);
  await page.locator('[data-analyses-plus] button', { hasText: 'Afficher plus' }).click(); await page.waitForTimeout(300);
  ok('… « Afficher plus » : 100 lignes ; « Tout afficher » : toutes', (await nL()) === 100);
  await page.locator('[data-analyses-plus] button', { hasText: 'Tout afficher' }).click(); await page.waitForTimeout(400);
  ok('… toutes affichées, plus de bouton', (await nL()) === nTot && (await page.locator('[data-analyses-plus]').count()) === 0);
  ok('aucune erreur (bureau)', errors.length === 0, errors); await browser.close();
}
{ // ---- mode sombre : légende et aide du plan de vinification sur le papier blanc du rapport
  const { browser, page, errors } = await open({ init: CONTRASTE, dark: true, viewport: { width: 1360, height: 900 } });
  await page.click('#tab-plan'); await page.waitForTimeout(700);
  const r = await page.evaluate(() => { const o = {}; document.querySelectorAll('.report .planv-leg, .report .help').forEach((e, i) => { o[`${e.className}#${i}`] = Math.round(window.__contraste(getComputedStyle(e).color, window.__fondDe(e)) * 100) / 100; }); const s = document.querySelector('.report .planv tr.planv-section td'); if (s) o.section = Math.round(window.__contraste(getComputedStyle(s).color, getComputedStyle(s).backgroundColor) * 100) / 100; return o; });
  ok('E8 / E14 mode sombre : légende, aide et lignes de section du plan lisibles (≥ 4,5:1)', (await page.evaluate(() => document.documentElement.getAttribute('data-mode'))) === 'dark' && Object.keys(r).length >= 1 && Object.values(r).every((x) => x >= 4.5), r);
  ok('aucune erreur (sombre)', errors.length === 0, errors); await browser.close();
}
{ // ---- anglais : « Tirage »
  const { browser, page, errors } = await open({ init: { content: "try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', 'en'); } catch (e) {}" }, viewport: { width: 1360, height: 900 } });
  // 0.84.0-alpha.1 : Tirages est une entrée seule du menu latéral (plus d'espace « Bouteilles »)
  ok('E6 anglais : onglet « Tirage » (sans « (bottling) »), titre du module', (await txt(page.locator('#tab-tirage'))).replace(/\d+$/, '').trim().startsWith('Tirage') && !/bottling/i.test(await txt(page.locator('#tab-tirage'))));
  await page.click('#tab-tirage'); await page.waitForTimeout(400);
  ok('… titre du navigateur « … · Tirage · Œnotrack » (espace « Bottles » en 0.76.0-alpha.1)', /· Tirage · Œnotrack|^Tirage · (Bottles · )?Œnotrack/.test(await page.title()), await page.title());
  ok('aucune erreur (anglais)', errors.length === 0, errors); await browser.close();
}
console.log(ko ? `\n${ko} ÉCHEC(S)` : '\nTOUS LES TESTS D’INTERFACE PASSENT (t120)'); process.exitCode = ko ? 1 : 0;
