// 0.183.0-alpha.1 : impressions, documents, recherche et audit — 1. mise en page des listes et du rapport de traçabilité (impression d'origine
// sans réglage, marges, en-tête et pied répétés, affiche en A3, retour à l'origine, réglage de l'équipe) ; 2. rapport d'une période lot par lot,
// ordre des colonnes ; 3. texte des documents, nom avant de joindre ; 4. question aux registres (IA simulée) ; 5. audit à la fin de sa période ;
// 6. téléphone en anglais — données fictives (jeu d'exemple)
import { open } from './ui.mjs'; import fs from 'fs';
const { PDFDocument } = (await import('/opt/npm-tools/node_modules/pdf-lib/cjs/index.js')).default;
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true }); fs.mkdirSync(SC + '/pdf', { recursive: true });
const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => { window.dispatchEvent(new Event('beforeprint')); }; };
const SEUL = process.env.T264 || ''; // T264=2 : sections du bureau seulement, T264=6 : téléphone seulement (mise au point)
if (!SEUL || SEUL === '1') {
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const w = (n) => page.waitForTimeout(n);
const ov = () => page.locator('.overlay').last();
const fermer = async () => { for (let i = 0; i < 4 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await w(200); } };
const taille = (p) => { const s = p.getSize(); return `${Math.round((s.width / 72) * 25.4)}×${Math.round((s.height / 72) * 25.4)}`; };
const lire = async (o) => { const d = await PDFDocument.load(o); return { n: d.getPageCount(), tailles: [...new Set(d.getPages().map(taille))].join(' ') }; };
const pdf = async (f, nom) => { const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), f.locator('[data-sortie-pdf]').click()]); const p = `${SC}/pdf/t264-${nom}.pdf`; await dl.saveAs(p); await w(300); return lire(fs.readFileSync(p)); };
const imprimer = async (f, nom) => {
  await f.locator('[data-sortie-imprimer]').click(); await w(300);
  const z = await page.evaluate(() => { const e = document.getElementById('zone-impression'); const s = [...document.querySelectorAll('style')].map((x) => x.textContent).find((x) => /@page implibre/.test(x)) || ''; return e ? { format: e.dataset.format || '', libre: e.classList.contains('zone-libre'), feuille: s.slice(0, 700), tuiles: e.querySelectorAll('.aff-feuille').length } : null; });
  const o = await page.pdf({ preferCSSPageSize: true, printBackground: true }); fs.writeFileSync(`${SC}/pdf/t264-dir-${nom}.pdf`, o); const d = await lire(o); await page.evaluate(() => window.dispatchEvent(new Event('afterprint'))); await w(700);
  return { ...(z || {}), ...d, restes: await page.evaluate(() => [...document.querySelectorAll('style')].filter((x) => /@page implibre/.test(x.textContent)).length) };
};
const regler = async (f, sel, v) => { await f.locator(sel).evaluate((e, x) => { const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set; s.call(e, x); e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }, String(v)); await w(500); };
{ // ---------- 1. listes
  await page.click('#tab-hygiene'); await w(400); const L = page.locator('[data-imprimer-liste]').first(); await L.click(); await w(700); let f = ov();
  const p0 = f.locator('[data-mise-en-page="listes"]');
  ok('1. liste : panneau replié, « impression d’origine » — rien n’est mesuré ni redimensionné', (await p0.count()) === 1 && (await p0.getAttribute('data-imp-actif')) === 'non' && !(await p0.evaluate((e) => e.open)) && /impression d’origine/.test(await txt(p0.locator('summary'))) && (await f.locator('[data-imp-apercu]').count()) === 0 && (await f.locator('.report').evaluate((e) => e.style.width + e.style.zoom)) === '');
  const a = await pdf(f, 'liste-origine'); const b = await imprimer(f, 'liste-origine'); ok('1. … PDF et impression directe : A4 paysage comme avant (0.187.0-alpha.1 : pages numérotées)', a.tailles === '297×210' && b.tailles === '297×210' && !b.format && /A4 landscape/.test(b.feuille) && /counter\(page\)/.test(b.feuille), [a, b]);
  await p0.locator('summary').click(); await f.locator('[data-imp-option="format:a3"]').click(); await w(600);
  ok('1. A3 choisi : mise en page active, résumé, aperçu mesuré', (await p0.getAttribute('data-imp-actif')) === 'oui' && /A3 en paysage/.test(await txt(f.locator('[data-imp-resume]'))) && (await f.locator('[data-imp-apercu]').count()) === 1, await txt(p0.locator('summary')));
  const c = await pdf(f, 'liste-a3'); ok('1. … PDF en A3', c.tailles === '420×297', c);
  await f.locator('[data-imp-option="format:a4"]').click(); await regler(f, '[data-imp-marge]', 20); await f.locator('[data-imp-entete] input').check(); await w(500);
  const d = await pdf(f, 'liste-entete'); const e = await imprimer(f, 'liste-entete');
  ok('1. marges de 20 mm, en-tête et pied répétés : PDF et impression directe en A4 paysage ; page fabriquée avec ses marges et ses boîtes, retirée après', d.tailles === '297×210' && e.libre && /margin:20mm/.test(e.feuille) && /@top-left/.test(e.feuille) && /counter\(pages\)/.test(e.feuille) && e.tailles === '297×210' && e.n === d.n && e.restes === 0, [d, e]);
  await f.locator('[data-imp-option="format:affiche"]').click(); await f.locator('[data-imp-option="affiche:2"]').click(); await f.locator('[data-imp-option="affichePapier:a3"]').click(); await w(900); const g = await pdf(f, 'liste-affiche'); const h = await imprimer(f, 'liste-affiche');
  ok('1. affiche de 2 feuilles A3 : résumé, PDF et impression directe en A3', /2 feuilles A3/.test(await txt(f.locator('[data-imp-resume]'))) && g.n === 2 && /^(297×420|420×297)$/.test(g.tailles) && h.n === 2 && h.tailles === g.tailles && h.tuiles === 2, [await txt(f.locator('[data-imp-resume]')), g, h]);
  await f.locator('[data-imp-origine]').click(); await w(500); ok('1. « ↺ Impression d’origine » : plus rien de réglé', (await p0.getAttribute('data-imp-actif')) === 'non' && (await f.locator('.report').evaluate((e2) => e2.style.width + e2.style.zoom)) === '');
  await f.locator('[data-imp-option="jeu:nb"]').click(); await w(400); await f.locator('[data-imp-enregistrer]').click(); await w(500); const D = await db();
  ok('1. noir et blanc enregistré pour toute l’équipe (un élément « listes »), repris par une autre liste', (D.impressionsPlans || []).filter((x) => x.id === 'listes' && x.jeu === 'nb').length === 1, D.impressionsPlans);
  await page.screenshot({ path: `${SC}/shots/t264-liste.png` }); await fermer();
}
ok('aucune erreur dans la console (listes)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
const envois = [];
const PDFJS = '/opt/npm-tools/node_modules/pdfjs-dist/';
const routes = async (route, u) => {
  if (u.includes('pdfjs-dist')) { const p = PDFJS + (u.split(/pdfjs-dist@[^/]+\//)[1] || ''); if (!fs.existsSync(p)) return false; await route.fulfill({ body: fs.readFileSync(p), contentType: p.endsWith('.mjs') ? 'text/javascript' : p.endsWith('.wasm') ? 'application/wasm' : 'application/octet-stream' }); return true; }
  if (!u.startsWith('https://api.anthropic.com/')) return false;
  let b = {}; try { b = JSON.parse(route.request().postData() || '{}'); } catch (e) { b = {}; } envois.push(b); const t = JSON.stringify(b.messages || []).replace(/\\n/g, '\n');
  const ligne = (t.match(/- pesees \|[^\n]*/) || [''])[0]; const n = (re) => { const m = ligne.match(re); return m ? Number(m[1]) : null; };
  const v = /météo/.test((t.match(/<question>[^<]*/) || [''])[0]) ? { registre: null, explication: 'Aucun registre ne parle du temps.' }
    : { registre: 'pesees', periode: 'vendange', vendange: 2026, colonnes: [1, n(/(\d+)=(?:Poids )?[Nn]et/), 999], tri: { colonne: n(/(\d+)=(?:Poids )?[Nn]et/), sens: 'decroissant' }, conditions: [{ colonne: n(/(\d+)=Cépage/), contient: ['pinot', 'chardonnay'] }], explication: 'Pesées de chardonnay, les plus lourdes d’abord.' };
  await route.fulfill({ contentType: 'application/json', body: JSON.stringify({ content: [{ type: 'text', text: JSON.stringify(v) }], stop_reason: 'end_turn' }) }); return true;
};
const suite = async (opts) => {
  const o = await open({ jeu: 'complet', date: '2026-12-15T10:00:00', routes, ...opts, init: { content: `window.claude = { use: async () => null }; window.print = () => {}; localStorage.setItem('oenotrack-ia', JSON.stringify({ fournisseur: 'anthropic', cles: { anthropic: 'sk-essai-fictif' }, modele: 'claude-essai', usages: { registresQuestion: true } })); ${(opts || {}).plus || ''}` } });
  const page = o.page; return { ...o, w: (n) => page.waitForTimeout(n), ov: () => page.locator('.overlay').last(), db: () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))), fermer: async () => { for (let i = 0; i < 5 && (await page.locator('.overlay').count()); i++) { await page.keyboard.press('Escape'); await page.waitForTimeout(200); } } };
};
if (!SEUL || SEUL === '2') {
  const { browser, page, errors, w, ov, db, fermer } = await suite({ viewport: { width: 1440, height: 1000 } });
  // ---------- 2. rapport de traçabilité : un lot par page pour une période, ordre des colonnes, replis et réserves, mise en page
  await page.click('#tab-trace'); await w(500); await page.locator('main [role=tab]', { hasText: 'Rapports imprimables' }).first().click(); await w(400); await page.locator('[data-rapport-trace-ouvrir]').click(); await w(600); let f = ov();
  await f.locator('[data-rt-depart="periode"]').click(); await w(300); await f.locator('[data-rt-du]').fill('2026-09-01'); await f.locator('[data-rt-au]').fill('2026-09-20'); await f.locator('[data-rt-modele="essentiel"]').click();
  await f.locator('[data-rt-bloc-case="reserves"]').check(); await f.locator('[data-rt-parlot]').check(); await f.locator('[data-rt-bloc-colonnes="identite"]').click(); await w(400); let g = ov();
  await g.locator('[data-rt-colonne-monter="N° de lot"]').click(); await w(200); const L1 = await g.locator('[data-rt-colonne-ligne]').evaluateAll((E) => E.slice(0, 3).map((e) => e.dataset.rtColonneLigne));
  await page.screenshot({ path: SC + '/shots/t264-colonnes.png' }); await g.locator('[data-rt-colonnes-ok]').click(); await w(300);
  ok('2. ordre des colonnes d’un bloc : « N° de lot » passe en tête ; le modèle est « modifié »', L1.join('|') === 'N° de lot|Rôle|Désignation' && (await f.locator('[data-rt-colonnes-ordre="identite"]').count()) === 1 && (await f.locator('[data-rt-modifie]').count()) === 1, L1);
  await f.locator('[data-rt-modele-enregistrer]').click(); await w(300); g = ov(); await g.locator('[data-rt-modele-nom]').fill('Période lot par lot (fictif)'); await g.locator('[data-rt-modele-ok]').click(); await w(500);
  const mod = ((await db()).rapportsTrace || []).find((x) => /lot par lot/.test(x.nom)) || {}; ok('2. … gardé dans le modèle de l’équipe', mod.parLot === true && ((mod.colonnesOrdre || {})['identite|'] || [])[0] === 'N° de lot' && mod.blocs.includes('reserves'), mod);
  await f.locator('[data-rt-apercu]').click(); await w(1500); const rp = f.locator('[data-rt-rapport]'); const n = await rp.locator('[data-rt-partie]').count();
  ok('2. période : un lot par page, dates de la période, colonnes dans l’ordre choisi, bloc « Replis, réserve et propriété »', n > 5 && /du 01\/09\/2026 au 20\/09\/2026/.test(await txt(rp.locator('[data-rt-partie="0"]'))) && /^n° de lot$/i.test((await rp.locator('[data-rt-partie="0"] [data-rt-bloc-rendu="identite"] th').first().innerText()).trim()) && (await rp.locator('[data-rt-partie="0"] [data-rt-bloc-rendu="reserves"]').count()) === 1, n);
  const mpr = f.locator('[data-mise-en-page="rapport"]'); ok('2. mise en page du rapport : panneau replié, impression d’origine', (await mpr.count()) === 1 && (await mpr.getAttribute('data-imp-actif')) === 'non'); await page.screenshot({ path: SC + '/shots/t264-rapport.png' });
  await fermer();
  // ---------- 3. documents : texte lu sur l'appareil, recherche, nommer avant de joindre
  const ch = page.locator('[data-recherche-globale] input'); const cherche = async (q) => { await ch.fill(''); await ch.fill(q); await w(700); return page.locator('[data-recherche-globale] [data-rg="doc"]').allInnerTexts(); };
  ok('3. avant lecture : « réhydratation » (texte d’un PDF) ne trouve aucun document', (await cherche('réhydratation')).length === 0); await ch.fill('');
  await page.click('#tab-params'); await w(400); await page.click('main button:has-text("Sauvegarde")'); await w(900); const B = page.locator('[data-docs-texte]'); await B.scrollIntoViewIfNeeded();
  ok('3. réglage « à ma demande » par défaut, rien de lu', (await B.getAttribute('data-docs-texte')) === 'demande' && /0 document\(s\) lu\(s\) sur [1-9]/.test(await txt(B)), await txt(B));
  await page.locator('[data-docs-texte-lire]').click(); await page.waitForFunction(() => /[1-9]\d* document\(s\) lu\(s\) sur/.test((document.querySelector('[data-docs-texte-resume]') || {}).innerText || ''), null, { timeout: 60000 }).catch(() => null); await w(400);
  ok('3. textes lus sur l’appareil', /6 document\(s\) lu\(s\) sur 6/.test(await txt(B)), await txt(B)); await page.screenshot({ path: SC + '/shots/t264-docs-texte.png' });
  const T = await cherche('réhydratation'); ok('3. la recherche de l’en-tête trouve le document par son texte, avec le passage', T.length === 1 && /Fiche technique levure/.test(T[0]) && /réhydratation/i.test(T[0]), T); await ch.fill('');
  await page.click('#tab-trace'); await w(400); await page.locator('main [role=tab]').first().click(); await w(400); const Q = page.locator('[data-trace-etapes] input').first(); await Q.fill('irritation cutanee'); await w(800);
  ok('3. recherche de Traçabilité : documents trouvés par leur texte (sans accents)', (await page.locator('[data-trace-doc-par="texte"]').count()) === 1 && /mèches de soufre/.test(await txt(page.locator('[data-trace-docs]'))), await txt(page.locator('[data-trace-etapes]')).catch(() => ''));
  await page.locator('[data-trace-doc] button').first().click(); await w(900); ok('3. … un clic l’ouvre', /mèches de soufre/.test(await txt(ov()))); await fermer();
  const cont = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); return d.contenants.find((c) => /S3/.test(c.nom)).nom; }); await ch.fill(cont); await w(600); await page.locator('[data-recherche-globale] [data-rg="cont"]').first().click(); await w(900); f = ov();
  const M = f.locator('[data-docs-materiel="contenant"]'); await M.scrollIntoViewIfNeeded(); await M.locator('[data-docs-nommer-case]').check(); await M.locator('input[type=file][aria-label="Documents à joindre"]').first().setInputFiles({ name: 'scan0001.txt', mimeType: 'text/plain', buffer: Buffer.from('Document fictif de test.\n') }); await w(900);
  ok('3. « Choisir le nom avant de joindre » : rien n’est joint tant que le nom n’est pas validé', (await M.locator('[data-docs-nommer-liste="1"]').count()) === 1 && !(await db()).docs.some((d) => d.nom === 'scan0001.txt'));
  await M.locator('[data-docs-nommer-nom="0"]').fill('Alimentarité cuve S3 (fictif)'); await M.locator('[data-docs-nommer-ok]').click(); await w(900); const dn = (await db()).docs.find((d) => d.nom === 'scan0001.txt') || {};
  ok('3. … joint sous le nom choisi, fichier d’origine gardé', dn.titre === 'Alimentarité cuve S3 (fictif)' && /Alimentarité cuve S3/.test(await txt(M)), dn); await M.locator('[data-docs-nommer-case]').uncheck(); await fermer();
  // ---------- 4. question sur les registres
  await page.click('#tab-registres'); await w(900); const z = page.locator('[data-reg-question]'); await z.locator('[data-reg-question-champ]').fill('les pesées de chardonnay, les plus lourdes d’abord'); await z.locator('[data-reg-question-ok]').click(); await w(500);
  const ap = page.locator('[data-ia-apercu]'); const vu = await ap.count(); if (vu) { await page.locator('[data-ia-unefois]').click(); } await w(1200); const env = JSON.stringify(envois[0] || {});
  const D = await db(); const secrets = [...D.lots.map((l) => l.code), ...D.apporteurs.map((a) => a.nom), ...D.contenants.map((c) => c.nom)].filter((x) => x && x.length > 5 && env.includes(x));
  ok('4. niveau 2 : aperçu avant l’envoi ; seulement la question et les titres (ni lot, ni partenaire, ni cuve)', vu === 1 && envois.length === 1 && /chardonnay/.test(env) && /Registre des pesées/.test(env) && !secrets.length, [vu, envois.length, secrets.slice(0, 5)]);
  const lignes = await z.locator('[data-reg-question-res] tbody tr').evaluateAll((T) => T.map((r) => [...r.cells].map((c) => c.innerText.trim()))); const kg = lignes.map((l) => Number((l[1] || '').replace(/\s/g, '').replace(',', '.')));
  ok('4. filtre appliqué ici : pesées de chardonnay triées du plus lourd au plus léger, colonne inconnue ignorée et dite', (await z.locator('[data-reg-question-res="pesees"]').count()) === 1 && lignes.length > 1 && lignes.every((l) => /pinot|chardonnay/i.test(l.join(' '))) && kg.every((v, i) => !i || v <= kg[i - 1]) && /colonne inconnue/i.test(await txt(z)), lignes.slice(0, 4));
  await page.screenshot({ path: SC + '/shots/t264-question.png' });
  await z.locator('[data-reg-question-champ]').fill('quelle météo ?'); await z.locator('[data-reg-question-ok]').click(); await w(500); if (await page.locator('[data-ia-unefois]').count()) await page.locator('[data-ia-unefois]').click(); await w(900);
  ok('4. question sans registre : dit clairement', (await z.locator('[data-reg-question-rien]').count()) === 1 && /Aucun registre/.test(await txt(z)), await txt(z));
  // ---------- 5. audit : registres à la fin de sa période
  const att = await page.evaluate(() => { const d = JSON.parse(localStorage.getItem('oenotrack-db-v2')); const s = situation(d, getR(d), '2026-09-30'); const f0 = (db0, R) => Object.values(R.portions).filter((p) => p.vol > 0.5).length; return { alors: f0(s.db, s.R), auj: f0(d, getR(d)) }; });
  await page.click('#tab-trace'); await w(400); await page.locator('main [role=tab]', { hasText: 'Mode audit' }).first().click(); await w(400); await page.locator('[data-audit-type="douanes"] button', { hasText: 'Préparer un audit' }).click(); await w(500); f = ov();
  await f.locator('input[type=date]').nth(0).fill('2026-08-01'); await f.locator('input[type=date]').nth(1).fill('2026-09-30'); await f.locator('.btn-primary', { hasText: 'Ouvrir le mode audit' }).click(); await w(1800); const au = (await db()).audits.slice(-1)[0];
  f = ov(); await f.locator('[data-chapitre="stocks"]').click(); await w(900); const ts = await txt(f);
  ok('5. pièces d’un audit : registres tels qu’à la fin de la période, et c’est écrit', au.fin === '2026-09-30' && (await f.locator('[data-audit-situation="2026-09-30"]').count()) >= 1 && att.alors !== att.auj, [au.debut, au.fin, att, ts.slice(0, 300)]); await fermer();
  ok('aucune erreur dans la console (bureau)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
if (!SEUL || SEUL === '6') { // ---------- 6. téléphone, en anglais, 360 px
  const { browser, page, errors, w, fermer, ov } = await suite({ viewport: { width: 360, height: 780 }, contextOptions: { isMobile: true, hasTouch: true }, plus: "localStorage.setItem('oenotrack-langue', 'en'); localStorage.setItem('oenotrack-docs-nommer', '1');" });
  const large = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.click('#tab-registres'); await w(1200); const z = page.locator('[data-reg-question]'); const t1 = await txt(z); ok('6. anglais, 360 px : question aux registres traduite, rien ne dépasse', /never their rows/.test(t1) && /question/i.test(await z.locator('input').getAttribute('placeholder')) && (await large()) <= 1, [t1, await large()]);
  await page.click('#tab-trace'); await w(600); await page.evaluate(() => { const b = [...document.querySelectorAll('main [role=tab]')].find((x) => /printable|reports/i.test(x.innerText)); if (b) b.click(); }); await w(600); await page.locator('[data-rapport-trace-ouvrir]').click(); await w(700); const f = ov();
  await f.locator('[data-rt-bloc-colonnes="identite"]').click(); await w(500); const g = ov(); const tg = await txt(g); ok('6. … colonnes du bloc : ordre expliqué en anglais, rien ne dépasse', /top to bottom/.test(tg) && !/Colonnes|L’ordre/.test(tg) && (await g.evaluate((e) => e.scrollWidth - e.clientWidth)) <= 1, tg.slice(0, 400)); await page.screenshot({ path: SC + '/shots/t264-tel.png' }); await fermer();
  await page.click('#tab-params'); await w(700); const s = page.locator('main button', { hasText: /Backup/ }).first(); await s.click(); await w(1000); const B = page.locator('[data-docs-texte]'); await B.scrollIntoViewIfNeeded(); const tb = await txt(B); ok('6. … texte des documents en anglais, rien ne dépasse', /never sent/.test(tb) && !/Lire|document\(s\) lu/.test(tb) && (await large()) <= 1, [tb, await large()]);
  ok('aucune erreur dans la console (téléphone)', errors.length === 0, errors.slice(0, 3)); await browser.close();
}
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
