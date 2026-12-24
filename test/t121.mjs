// 0.58.0-alpha.2 (audit, lot F) : traductions manquantes et performance de l'interface.
// 1. en anglais, tous les onglets, sous-onglets, rubriques de Paramètres et étapes du Vignoble : aucun texte visible (hors translate="no"
//    et hors données de la base) ne contient de mots français d'une liste ; un passage en allemand sur les écrans relevés par l'audit ;
// 2. budget de temps des onglets Registres et Hygiène sur une grande base (ralentissement ×4, comme t96) ; registre choisi affiché
//    d'abord, nombres de lignes des autres remplis ensuite ;
// 3. fmt (formateur gardé) : mêmes textes que toLocaleString. Données fictives (jeu d'exemple, base générée).
import { open } from './ui.mjs'; import fs from 'fs'; import path from 'path';
let ko = 0; const ok = (n, c, x) => { if (!c) ko++; console.log(c ? '✓' : '✗ ÉCHEC', n, x !== undefined && !c ? JSON.stringify(x).slice(0, 1500) : ''); };
const langue = (lg) => ({ content: `try { if (!localStorage.getItem('oenotrack-langue')) localStorage.setItem('oenotrack-langue', '${lg}'); } catch (e) {}` });

// ---- détection des mots français dans la page (texte visible, hors translate="no", hors données de la base)
const detecter = (page) => page.evaluate(() => {
  const vis = (e) => { const r = e.getBoundingClientRect(); if (!r.width || !r.height) return false; const s = getComputedStyle(e); return s.visibility !== 'hidden' && s.display !== 'none'; };
  const donnees = new Set(); const w = (o) => { if (typeof o === 'string') { const t = o.trim(); if (t) donnees.add(t); } else if (o && typeof o === 'object') for (const k in o) w(o[k]); };
  try { w(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); } catch (e) { /* ignoré */ }
  const D = [...donnees].filter((d) => d.length >= 4).sort((a, b) => b.length - a.length);
  // termes gardés en français (vocabulaire champenois, comme 17d) et noms propres (chartes, labels, appellations) : retirés avant le contrôle
  const GARDES = /liqueurs? (de tirage|d’expédition)|sur lattes|pied de cuve|cuvées?( de tirage| d’usage)?|tailles?|rebêches?|blanc de (blancs|noirs)|lieux?-dits?|vins? de france|nature & progrès|vin méthode nature|bio européen \(ue\)|terroir & millésime|inox & précision|cyber-chai néon|nuit du domaine|craie & champagne|les terroirs de la vallée du rhône|échelle des crus en champagne|cuverie champenoise|œnotrack/gi;
  const OUTILS = new Set(['le', 'la', 'les', 'des', 'du', 'de', 'une', 'un', 'et', 'pour', 'avec', 'sans', 'aucun', 'aucune', 'est', 'sont', 'dans', 'sur', 'par', 'cette', 'ces', 'votre', 'vos', 'à', 'où', 'au', 'aux', 'ou', 'pas', 'qui', 'que', 'puis', 'leur', 'leurs', 'depuis', 'chaque']);
  const FORTS = new Set(['réglage', 'réglages', 'opération', 'opérations', 'fiche', 'fiches', 'cuve', 'cuves', 'enregistrer', 'supprimer', 'modifier', 'ajouter', 'annuler', 'fermer', 'nouvelle', 'nouveau', 'aperçu', 'masquées', 'masqués', 'personnalisées', 'personnalisés', 'réajouter', 'rétablir', 'contenants', 'intrants', 'sauvegarde', 'modèles', 'données', 'lignes', 'proposée', 'proposées', 'obligatoire', 'relevés']);
  const out = new Set();
  const tw = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (tw.nextNode()) {
    const n = tw.currentNode; const p = n.parentElement; if (!p || p.closest('[translate="no"],.notranslate,textarea,script,style,option,[contenteditable="true"]') || !vis(p)) continue;
    const t = n.nodeValue.replace(/\s+/g, ' ').trim(); if (t.length < 4 || !/[A-Za-zÀ-ÿ]/.test(t)) continue;
    if (donnees.has(t)) continue;
    // données de la base (noms de produits, de cuves, de lots, libellés des listes…) retirées du texte avant le contrôle
    let u = t; for (const d of D) if (u.includes(d)) u = u.split(d).join(' ');
    const mots = u.replace(GARDES, ' ').toLowerCase().split(/[^a-zà-ÿœ’]+/).flatMap((m) => m.split(/’/)).filter(Boolean);
    const fr = mots.filter((m) => OUTILS.has(m)); const forts = mots.filter((m) => FORTS.has(m));
    if (forts.length || new Set(fr).size >= 2) out.add(t.slice(0, 160));
  }
  return [...out];
});

async function parcourir(page, cb) {
  // 0.76.0-alpha.1 : cinq espaces métier — chaque module de chaque espace, puis Paramètres (⚙ de l'en-tête)
  const ids = [...await page.locator('.navtabs :is([role=tab], .menu-lat-item)[id^=tab-]:not([data-niveau="module"])').evaluateAll((L) => L.flatMap((x) => { const m = (x.getAttribute('data-onglet-membres') || '').split(' ').filter(Boolean); return m.length > 1 ? m.map((y) => 'tab-' + y) : [x.id]; })), ...(await page.locator('header #tab-params').count() ? ['tab-params'] : [])];
  for (const id of ids) {
    await page.click('#' + id).catch(() => {}); await page.waitForTimeout(350);
    if (id === 'tab-params') {
      const items = await page.locator('[data-params-item]').evaluateAll((L) => L.map((x) => x.getAttribute('data-params-item')));
      for (const it of items) {
        const b = page.locator(`[data-params-item="${it}"]`).first(); if (!(await b.count())) continue;
        await b.click().catch(() => {}); await page.waitForTimeout(350);
        if (await page.locator('[role=alertdialog]').count()) await page.keyboard.press('Escape');
        await cb(`params:${it}`);
        if (it === 'profil') { const et = await page.locator('[data-vignoble] [role=tab]').count(); for (let i = 1; i < et; i++) { await page.locator('[data-vignoble] [role=tab]').nth(i).click().catch(() => {}); await page.waitForTimeout(350); await cb(`params:profil:${i}`); } }
      }
      continue;
    }
    const grp = await page.locator('[data-onglet-groupe] :is([role=tab], .menu-lat-item)').count();
    for (let g = 0; g < (grp || 1); g++) {
      if (grp) { await page.locator('[data-onglet-groupe] :is([role=tab], .menu-lat-item)').nth(g).click().catch(() => {}); await page.waitForTimeout(350); }
      const sel = 'main .subtabs[role=tablist]:not([data-onglet-groupe])';
      const ns = await page.locator(sel).first().locator('[role=tab]').count().catch(() => 0);
      if (!ns) { await cb(`${id}/${g}`); continue; }
      for (let s = 0; s < ns; s++) { await page.locator(sel).first().locator('[role=tab]').nth(s).click().catch(() => {}); await page.waitForTimeout(350); await cb(`${id}/${g}:${s}`); }
    }
  }
}

// ---- 1. anglais : tous les écrans
{
  const { browser, page, errors } = await open({ init: langue('en'), viewport: { width: 1280, height: 900 } });
  const trouves = {}; let vues = 0;
  await parcourir(page, async (ou) => { vues++; for (const t of await detecter(page)) if (!trouves[t]) trouves[t] = ou; });
  const L = Object.entries(trouves).map(([t, ou]) => `${ou} : ${t}`); try { fs.writeFileSync(`${process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'}/t121-fr.json`, JSON.stringify(L, null, 1)); } catch (e) { /* ignoré */ }
  ok(`en anglais : aucun texte visible en français sur les ${vues} écrans parcourus (onglets, sous-onglets, rubriques de Paramètres, étapes du Vignoble)`, vues > 60 && !L.length, L);
  // écrans relevés par l'audit : phrases attendues
  await page.click('#tab-previsions'); await page.waitForTimeout(400);
  const pv = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok('… À réaliser & fiches : « Printed sheets », « Sheet templates », « Plan an operation », « planned date passed »', /Printed sheets/.test(pv) && /Sheet templates/.test(pv) && /Plan an operation/.test(pv) && /planned date passed/.test(pv), pv.slice(0, 500));
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="listes"]').click(); await page.waitForTimeout(500);
  const li = (await page.locator('main').textContent()).replace(/\s+/g, ' ');
  ok('… Paramètres › Listes : phrases complètes, plus d’hybrides (« Colour offered by default for musts », « Re-add white / rosé / red »)', /Colour offered by default for musts/.test(li) && /Re-add white \/ rosé \/ red/.test(li) && !/Colour proposée|Réajouter blanc|remaining au rang/.test(li));
  await page.locator('[data-params-item="ia"]').click(); await page.waitForTimeout(400);
  const ia0 = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  // 0.169.0-alpha.1 : la liste des modèles est dans la fiche d'un assistant
  await page.locator('[data-ia-assistant-ajouter]').first().click(); await page.waitForTimeout(400);
  const ia = ia0 + ' ' + (await page.locator('[data-ia-assistant-form]').innerText()).replace(/\s+/g, ' '); await page.keyboard.press('Escape'); await page.waitForTimeout(300);
  ok('… Assistant IA : « Your AI, with your own account », « Load the list of models »', /Your AI, with your own account/.test(ia) && /Load the list of models/.test(ia));
  await page.locator('[data-params-item="base"]').click(); await page.waitForTimeout(400);
  const ba = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok('… Affichage & application : installation et chartes traduites, noms des chartes gardés', /App on phone, tablet and computer/.test(ba) && /Every theme exists in light and dark/.test(ba) && /Terroir & Millésime/.test(ba) && !/Thème par défaut/.test(ba));
  ok('aucune erreur (anglais)', errors.length === 0, errors);
  await browser.close();
}
if (process.env.T121_PARTIE === '1') process.exit(ko ? 1 : 0);
// ---- 1 bis. allemand : écrans relevés par l'audit
{
  const { browser, page, errors } = await open({ init: langue('de'), viewport: { width: 1280, height: 900 } });
  await page.click('#tab-previsions'); await page.waitForTimeout(400);
  const pv = (await page.locator('main').innerText()).replace(/\s+/g, ' ');
  ok('auf Deutsch : À réaliser & fiches (« Gedruckte Blätter », « Blattvorlagen », « Einen Arbeitsgang planen »)', /Gedruckte Blätter/.test(pv) && /Blattvorlagen/.test(pv) && /Einen Arbeitsgang planen/.test(pv), pv.slice(0, 400));
  await page.click('#tab-params'); await page.waitForTimeout(300); await page.locator('[data-params-item="listes"]').click(); await page.waitForTimeout(500);
  const li = (await page.locator('main').textContent()).replace(/\s+/g, ' ');
  ok('… Listen : « Standardmäßig für Moste vorgeschlagene Farbe », « Weiß / Rosé / Rot wieder hinzufügen »', /Standardmäßig für Moste vorgeschlagene Farbe/.test(li) && /Weiß \/ Rosé \/ Rot wieder hinzufügen/.test(li));
  const trouves = []; await page.click('#tab-hygiene'); await page.waitForTimeout(400); trouves.push(...await detecter(page));
  await page.click('#tab-params'); await page.waitForTimeout(300); for (const it of ['contenants', 'apporteurs', 'campagnes', 'sites', 'ia', 'sauvegarde', 'modules', 'base']) { await page.locator(`[data-params-item="${it}"]`).click(); await page.waitForTimeout(400); trouves.push(...await detecter(page)); }
  ok('… Hygiene, Behälter, Partner, Kampagnen, Standorte, KI, Sicherung, Module, Anzeige : aucun texte en français', !trouves.length, trouves);
  ok('aucune erreur (allemand)', errors.length === 0, errors);
  await browser.close();
}

// ---- 2. budget de temps sur une grande base (générée par le moteur : 210 cuves, 3 vendanges, ~1 700 opérations)
const dirSrc = path.join(path.dirname(new URL(import.meta.url).pathname), '..', 'src');
const fichiers = fs.readdirSync(dirSrc).filter((f) => /^[123]\w*-.*\.js$/.test(f)).sort();
globalThis.window = globalThis.window || { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const M = new Function('React', fichiers.map((f) => fs.readFileSync(path.join(dirSrc, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '') + '\n;return { sampleDb, opSave, replay, fmt, num };')({});
function grandeBase() {
  const d = M.sampleDb(); d.campagnes.forEach((c) => { c.figee = false; });
  d.arrivages.push({ id: 'arBIG', produitId: 'pr42', date: '2024-01-01', qty: 1e9, numLot: 'BIG', dluo: '' }, { id: 'arBIG2', produitId: 'pr44', date: '2024-01-01', qty: 1e9, numLot: 'BIG2', dluo: '' });
  for (let i = 1; i <= 210; i++) d.contenants.push({ id: 'ctg' + i, nom: 'Cuve G' + i, type: 'cuve', matiere: 'inox', annee: 2020, volMax: 40000, statut: 'actif', notes: '', siteId: 'site1', x: 10 + (i % 30) * 40, y: 400 + Math.floor(i / 30) * 40 });
  const cep = ['chard', 'pn', 'pm']; const crus = d.crus.slice(0, 40).map((c) => c.id); const pad = (n) => String(n).padStart(2, '0'); let nok = 0;
  const save = (s) => { const r = M.opSave(d, s); if (r.ok) nok++; return r; };
  const portions = (codes) => { const R = M.replay(d); const P = {}; codes.forEach((c) => { const l = d.lots.find((x) => x.code === c); const p = l && Object.values(R.portions).find((q) => q.lotId === l.id && q.vol > 0.5); if (p) P[c] = p; }); return P; };
  [2024, 2025, 2026].forEach((Y, yi) => {
    const yy = String(Y).slice(2); const base = yi * 70; const codes = [];
    for (let k = 0; k < 60; k++) { const ct = 'ctg' + (base + k + 1); const code = `G${yy}-${pad(k + 1)}`; codes.push(code); save({ type: 'entree_mout', date: `${Y}-09-${pad(10 + (k % 15))}`, apporteurId: '', ref: 'BL' + k, millesime: String(Y), entrees: [{ compartiment: '', cepageId: cep[k % 3], fractionId: 'cuvee', cruId: crus[k % 40], qualifId: 'conv', volL: 5000, dests: [{ contenantId: ct, volL: 5000 }] }], lots: [{ contenantId: ct, code, designation: 'Moût ' + code }] }); }
    let P = portions(codes);
    codes.forEach((code) => { const p = P[code]; if (!p) return; save({ type: 'intrant', sousType: 'sulfitage', date: `${Y}-09-26`, portionId: p.id, lignes: [{ produitId: 'pr42', arrivageId: 'arBIG', qty: 30 }], prepUses: [], motif: 'Sulfitage' }); save({ type: 'intrant', sousType: 'levurage', date: `${Y}-09-27`, portionId: p.id, lignes: [{ produitId: 'pr44', arrivageId: 'arBIG2', qty: 100 }], prepUses: [], motif: 'Levurage', stade: 'fa' }); for (let j = 0; j < 4; j++) save({ type: 'suivi', date: `${Y}-10-${pad(1 + j * 3)}`, portionId: p.id, lignes: [], prepUses: [], motif: 'Suivi de fermentation', densite: 1.08 - j * 0.02, tempC: 17 }); });
    P = portions(codes);
    codes.forEach((code, k) => { const p = P[code]; if (!p) return; save({ type: 'filtration', date: `${Y}-12-0${1 + (k % 8)}`, portionId: p.id, lignes: [], methodeId: 'plaques', equipementIds: [], pertes: [{ typeId: 'autre', volL: 20 }], stade: 'vin_filtre' }); });
    P = portions(codes);
    for (let a = 0; a < 10; a++) { const src = codes.slice(a * 6, a * 6 + 6).map((c) => P[c] && { portionId: P[c].id, lotId: P[c].lotId, volL: Math.floor(P[c].vol) }).filter(Boolean); save({ type: 'assemblage', date: `${Y + 1}-02-${pad(10 + a)}`, sources: src, destId: 'ctg' + (base + 61 + a), pertes: [], lignes: [], lotSpec: { code: `AS${yy}-G${a + 1}`, designation: 'Assemblage', millesime: String(Y), type: 'assemblage' } }); }
  });
  let ai = 0; d.lots.forEach((l) => { for (let j = 0; j < 3; j++) d.analyses.push({ id: 'ang' + (ai++), date: l.date || '2025-01-01', lotId: l.id, contenantId: '', modeleId: 'm_clair', valeurs: { tav: 11, at: 7, ph: 3.1, so2t: 40 }, notes: '' }); });
  return { d, nok };
}
{
  const t0 = Date.now(); const { d, nok } = grandeBase();
  ok(`grande base générée (${d.ops.length} opérations, ${d.lots.length} lots, ${d.contenants.length} contenants, ${Date.now() - t0} ms)`, d.ops.length > 900 && nok > 900);
  const base = JSON.stringify(d);
  const init = { content: `try { if (!localStorage.getItem('t121-init')) { localStorage.setItem('oenotrack-db-v2', ${JSON.stringify(base)}); localStorage.setItem('t121-init', '1'); } } catch (e) {}` };
  const { browser, page, errors, ctx } = await open({ init, viewport: { width: 1280, height: 900 } });
  await page.waitForTimeout(1500);
  ok('… base ouverte dans l’application', await page.evaluate(() => { try { return JSON.parse(localStorage.getItem('oenotrack-db-v2')).ops.length; } catch (e) { return 0; } }) === d.ops.length);
  const cdp = await ctx.newCDPSession(page); await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const mesure = (sel) => page.evaluate(async (s) => { const el = document.querySelector(s); if (!el) return -1; const t0 = performance.now(); el.click(); await new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))); return Math.round(performance.now() - t0); }, sel);
  const T = {};
  // 0.76.0-alpha.1 : Registres et Hygiène sont dans les espaces « Traçabilité & registres » et « Hygiène & matériel » (0.97) — le module est choisi
  // une fois (retenu), puis on mesure le clic sur l'espace qui le rouvre
  for (const [id, esp] of [['tab-registres', 'tab-tracabilite'], ['tab-hygiene', 'tab-entretien']]) { await page.click(`#${id}`); await page.waitForTimeout(2500); const v = []; for (let i = 0; i < 2; i++) { await page.click('#tab-params'); await page.waitForTimeout(800); v.push(await mesure(`#${esp}`)); await page.waitForTimeout(2500); } T[id] = Math.min(...v); }
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  console.log('   temps (ms, ×4) :', JSON.stringify(T));
  ok('budget : onglets Registres et Hygiène affichés en moins de 500 ms sur la grande base (ralentissement ×4)', T['tab-registres'] > 0 && T['tab-registres'] < 500 && T['tab-hygiene'] > 0 && T['tab-hygiene'] < 500, T);
  // cartes affichées d'abord, nombres remplis pendant les temps morts
  await page.click('#tab-registres'); await page.waitForTimeout(3000);
  const puces = await page.evaluate(() => Object.fromEntries([...document.querySelectorAll('[data-reg-carte-n]')].map((x) => [x.closest('[data-reg-carte]').dataset.regCarte, Number(x.dataset.regCarteN)])));
  const attendus = await page.evaluate(() => { const db = normalizeDb(JSON.parse(localStorage.getItem('oenotrack-db-v2'))); const camp = db.campagnes.find((c) => c.id === db.settings.campagneActive) || db.campagnes[0]; return buildRegisters(db, campEtatR(db, camp), { camp, scope: 'camp', asOf: todayISO() }).map((r) => [r.id, r.rows.length]); });
  ok('… nombres de lignes des cartes = registres calculés en entier', attendus.length > 20 && attendus.every(([id, n]) => (puces[id] || 0) === n), [puces, attendus]);
  ok('… Registres : nombres de lignes de chaque registre remplis (aucun « … » restant), ', puces.length >= 20 && puces.every((x) => /^\d[\d\s ]*$/.test(x.trim())), puces.slice(0, 6));
  await page.locator('main .overflow-x-auto button', { hasText: 'Registre des lots' }).first().click(); await page.waitForTimeout(800);
  ok('… un autre registre choisi : ses lignes s’affichent', (await page.locator('main table.tbl tbody tr').count()) > 50);
  ok('aucune erreur (grande base)', errors.length === 0, errors);
  await browser.close();
}

// ---- 3. fmt : formateur gardé, mêmes textes que toLocaleString (moteur et page)
{
  const V = [0, -0, 1, -1.5, 2.675, 1.005, 1234567.891, -98765.4321, 1e21, NaN, null, undefined, '12,5', '1 234,5', 'x', 999.995];
  const ecart = []; V.forEach((x) => [0, 1, 2, 3, 4].forEach((n) => { const a = M.fmt(x, n); const b = M.num(x).toLocaleString('fr-FR', { minimumFractionDigits: n, maximumFractionDigits: n }); if (a !== b) ecart.push([x, n, a, b]); }));
  ok('fmt (moteur) : mêmes textes que toLocaleString', !ecart.length, ecart);
  const { browser, page, errors } = await open({ viewport: { width: 900, height: 700 } });
  const r = await page.evaluate(() => { const V = [0, -0, 1, -1.5, 2.675, 1234567.891, -98765.4321, NaN, '12,5', 'x']; const E = []; V.forEach((x) => [0, 1, 2, 3, 4].forEach((n) => { const a = fmt(x, n); const b = num(x).toLocaleString('fr-FR', { minimumFractionDigits: n, maximumFractionDigits: n }); if (a !== b) E.push([String(x), n, a, b]); })); return { E, h: fmtHL(123456), p: pct(0.1234, 1) }; });
  ok('fmt (page) : mêmes textes, fmtHL et pct inchangés', !r.E.length && r.h === (1234.56).toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) && /12,3\s%/.test(r.p), r);
  ok('aucune erreur (fmt)', errors.length === 0, errors);
  await browser.close();
}
if (ko) { console.log(`✗ ${ko} échec(s)`); process.exitCode = 1; } else console.log('t121 : tout est bon');
