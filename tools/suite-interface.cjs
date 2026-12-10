// Suite des tests d'interface — 0.94.0-alpha.1 (audit complet, lot 9, F-M5) : lance test/smoke.mjs puis tous les test/tNN.mjs
// (Playwright / Chromium), plusieurs à la fois, et dit lesquels échouent (code de sortie non nul, ou « ✗ » dans leur journal).
//   node tools/suite-interface.cjs                 toute la suite (4 à la fois)
//   node tools/suite-interface.cjs -j 2 t12 t165   seulement ces tests, 2 à la fois
// Avant : node build.mjs (dist/cuverie.html) et, pour t38 et t73, python3 tools/paquet-web.py (dist/web). Ne pas reconstruire dist/
// pendant que la suite tourne. Journaux et captures : $OENOTRACK_TESTS (par défaut /tmp/oenotrack-tests), sous-dossier suite/.
// test/t37.mjs (documents privés de l'exploitation) n'est jamais dans le dépôt : il n'est pas lancé.
const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
const RACINE = path.join(__dirname, '..'); const A = process.argv.slice(2);
let J = 4; const voulus = []; for (let i = 0; i < A.length; i++) { if (A[i] === '-j') J = Math.max(1, parseInt(A[++i], 10) || 4); else voulus.push(A[i].replace(/\.mjs$/, '').replace(/^test\//, '')); }
const SORTIE = process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests'; const R = path.join(SORTIE, 'suite'); fs.mkdirSync(R, { recursive: true });
const DELAI_MS = (parseInt(process.env.OENOTRACK_SUITE_DELAI_S, 10) || 900) * 1000;
if (!fs.existsSync(path.join(RACINE, 'dist', 'cuverie.html')) && !process.env.OENOTRACK_HTML) { console.error('✗ dist/cuverie.html manque : lancez « node build.mjs » d’abord.'); process.exit(1); }
const num = (n) => parseInt(n.replace(/\D/g, ''), 10) || 0;
let tests = fs.readdirSync(path.join(RACINE, 'test')).filter((f) => /^t\d+\.mjs$/.test(f) && f !== 't37.mjs').map((f) => f.replace('.mjs', '')).sort((a, b) => num(a) - num(b));
if (voulus.length) tests = tests.filter((t) => voulus.includes(t));
const sansPaquet = !fs.existsSync(path.join(RACINE, 'dist', 'web', 'oenotrack-web', 'index.html'));
if (sansPaquet && tests.some((t) => t === 't38' || t === 't73')) console.log('⚠ dist/web manque (python3 tools/paquet-web.py) : t38 et t73 échoueront.');
const lancer = (nom, fichier) => new Promise((res) => {
  const journal = path.join(R, `${nom}.log`); const out = fs.openSync(journal, 'w'); const t0 = Date.now();
  const p = spawn(process.execPath, [fichier], { cwd: RACINE, env: { ...process.env, OENOTRACK_TESTS: SORTIE }, stdio: ['ignore', out, out] });
  const garde = setTimeout(() => { try { p.kill('SIGKILL'); } catch (e) { /* déjà fini */ } }, DELAI_MS);
  p.on('close', (code, signal) => { clearTimeout(garde); fs.closeSync(out);
    let txt = ''; try { txt = fs.readFileSync(journal, 'utf8'); } catch (e) { /* journal illisible */ }
    const croix = (txt.match(/^.*✗.*$/gm) || []); const ok = code === 0 && !croix.length;
    res({ nom, ok, code: signal ? `arrêté (${signal})` : code, croix, s: Math.round((Date.now() - t0) / 1000), journal }); });
});
(async () => {
  const debut = Date.now(); const resultats = [];
  // smoke d'abord : t12 lit sa capture
  if (!voulus.length || voulus.includes('smoke')) { const r = await lancer('smoke', path.join('test', 'smoke.mjs')); resultats.push(r); console.log(`${r.ok ? '✓' : '✗'} smoke (${r.s} s)`); }
  const file = tests.slice(); let fini = 0;
  const ouvrier = async () => { while (file.length) { const t = file.shift(); const r = await lancer(t, path.join('test', `${t}.mjs`)); resultats.push(r); fini++; console.log(`${r.ok ? '✓' : '✗'} ${t} (${r.s} s) — ${fini}/${tests.length}`); } };
  await Promise.all(Array.from({ length: Math.min(J, tests.length || 1) }, ouvrier));
  const ko = resultats.filter((r) => !r.ok);
  fs.writeFileSync(path.join(R, 'resultats.json'), JSON.stringify(resultats.map((r) => ({ nom: r.nom, ok: r.ok, code: r.code, s: r.s, croix: r.croix.slice(0, 20) })), null, 1));
  console.log(`\nSuite d'interface : ${resultats.length - ko.length} réussi(s), ${ko.length} en échec, ${Math.round((Date.now() - debut) / 60000)} min — journaux : ${R}`);
  ko.forEach((r) => { console.log(`\n✗ ${r.nom} (code ${r.code})`); r.croix.slice(0, 8).forEach((l) => console.log('   ' + l.slice(0, 300))); });
  process.exit(ko.length ? 1 : 0);
})();
