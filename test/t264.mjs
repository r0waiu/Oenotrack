// 0.183.0-alpha.1 : impressions, documents, recherche et audit — 1. mise en page des listes et du rapport de traçabilité (impression d'origine
// sans réglage, marges, en-tête et pied répétés, affiche en A3, retour à l'origine, réglage de l'équipe) ; données fictives (jeu d'exemple)
import { open } from './ui.mjs'; import fs from 'fs';
const { PDFDocument } = (await import('/opt/npm-tools/node_modules/pdf-lib/cjs/index.js')).default;
const SC = (process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'); fs.mkdirSync(SC + '/shots', { recursive: true }); fs.mkdirSync(SC + '/pdf', { recursive: true });
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 700) : ''); };
const init = () => { window.claude = { use: async () => null }; window.print = () => { window.dispatchEvent(new Event('beforeprint')); }; };
const { browser, page, errors } = await open({ init, viewport: { width: 1440, height: 950 }, date: '2026-10-05T10:00:00' });
const db = () => page.evaluate(() => JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const w = (n) => page.waitForTimeout(n);
const ov = () => page.locator('.overlay').last(); const txt = async (l) => (await l.innerText()).replace(/\s+/g, ' ').trim();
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
  const a = await pdf(f, 'liste-origine'); const b = await imprimer(f, 'liste-origine'); ok('1. … PDF et impression directe comme avant : A4 paysage, pas de page fabriquée', a.tailles === '297×210' && b.tailles === '297×210' && !b.libre && !b.feuille, [a, b]);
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
await browser.close();
console.log(ko ? `${ko} ÉCHEC(S)` : 'tout passe'); process.exit(ko ? 1 : 0);
