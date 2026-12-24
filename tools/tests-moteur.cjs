// Tests du moteur en plusieurs programmes — 0.198.0-alpha.1 (audit complet n° 2) : test/engine.test.js garde plus de 6 Go dans un seul
// programme (près de 200 moteurs gelés chargés). Mêmes essais, découpés : le début est joué par chaque partie (il pose les données
// communes, compté une seule fois), les blocs indépendants de la suite sont répartis.
//   node tools/tests-moteur.cjs            quatre parties, deux à la fois
//   node tools/tests-moteur.cjs -n 6 -j 3  six parties, trois à la fois
// Code de sortie 1 si un essai échoue ou si un programme s'arrête. Journaux : $OENOTRACK_TESTS/moteur/partie-<n>.log.
const fs = require('fs'); const path = require('path'); const { spawn } = require('child_process');
const T = path.join(__dirname, '..', 'test'); const A = process.argv.slice(2); const opt = (k, d) => { const i = A.indexOf(k); return i >= 0 ? Math.max(1, parseInt(A[i + 1], 10) || d) : d; };
const N = opt('-n', 4); const J = opt('-j', 2); const MO = opt('-m', 4000); const SORTIE = path.join(process.env.OENOTRACK_TESTS || '/tmp/oenotrack-tests', 'moteur'); fs.mkdirSync(SORTIE, { recursive: true });
const L = fs.readFileSync(path.join(T, 'engine.test.js'), 'utf8').split('\n');
// blocs indépendants : « { … } » et « await (async () => { … })(); » écrits au premier niveau de la dernière fonction du fichier (arbre syntaxique)
const ts = require(path.join(process.env.OENOTRACK_OUTILS || '/opt/npm-tools/node_modules', 'typescript'));
const arbre = ts.createSourceFile('engine.test.js', L.join('\n'), ts.ScriptTarget.Latest, false, ts.ScriptKind.JS); const ligne = (p) => arbre.getLineAndCharacterOfPosition(p).line;
const corps = (() => { const st = arbre.statements[arbre.statements.length - 1]; let e = st.expression; while (e && (ts.isCallExpression(e) || ts.isParenthesizedExpression(e))) e = e.expression; return e && e.body && e.body.statements ? e.body.statements : []; })();
const blocs = []; corps.forEach((x) => { const seul = ts.isBlock(x) || (ts.isExpressionStatement(x) && ts.isAwaitExpression(x.expression) && ts.isCallExpression(x.expression.expression) && ts.isParenthesizedExpression(x.expression.expression.expression)); if (!seul) return;
  const a = ligne(x.getStart(arbre)); const b = ligne(x.end); if (b - a < 2) return; const p = blocs[blocs.length - 1]; if (p && p[1] >= a) return; if (/\S/.test(L[a].slice(0, x.getStart(arbre) - arbre.getPositionOfLineAndCharacter(a, 0))) || /[^\s;]/.test(L[b].slice(x.end - arbre.getPositionOfLineAndCharacter(b, 0)).replace(/\/\/.*$/, ''))) return; blocs.push([a, b]); });
if (blocs.length < 50) { console.error(`✗ découpage impossible : ${blocs.length} bloc(s) trouvé(s)`); process.exit(1); }
const total = blocs.reduce((s, [a, b]) => s + b - a + 1, 0); const de = []; let fait = 0; blocs.forEach(([a, b]) => { de.push(Math.min(N - 1, Math.floor((fait / total) * N))); fait += b - a + 1; });
const MARQUE = '§suite§'; const fichier = (p) => path.join(T, `.moteur-partie-${process.pid}-${p}.js`);
const ecrire = (p) => { const S = L.slice(); blocs.forEach(([a, b], k) => { if (de[k] !== p) for (let i = a; i <= b; i += 1) S[i] = ''; }); S[blocs[0][0]] = `console.log('${MARQUE}');${S[blocs[0][0]]}`; fs.writeFileSync(fichier(p), S.join('\n')); };
const jouer = (p) => new Promise((res) => {
  ecrire(p); const journal = path.join(SORTIE, `partie-${p + 1}.log`); const out = fs.openSync(journal, 'w'); const t0 = Date.now(); const pr = spawn(process.execPath, [`--max-old-space-size=${MO}`, fichier(p)], { stdio: ['ignore', out, out] });
  pr.on('close', (code, signal) => { fs.closeSync(out); fs.unlinkSync(fichier(p)); const txt = fs.readFileSync(journal, 'utf8'); const i = txt.indexOf(MARQUE); const s = p === 0 ? txt : i >= 0 ? txt.slice(i) : txt; const n = (re) => (s.match(re) || []).length;
    const r = { p, code: signal || code, ok: n(/^✓/gm), ko: s.split('\n').filter((x) => /^✗/.test(x)), s: Math.round((Date.now() - t0) / 1000), txt, coupe: i < 0 }; console.log(`partie ${p + 1}/${N} : ${r.ok} ✓, ${r.ko.length} ✗ (${r.s} s, code ${r.code})`); res(r); });
});
(async () => {
  require('./moteurs-geles.cjs').restaurer(); const file = Array.from({ length: N }, (_, i) => i); const R = [];
  await Promise.all(Array.from({ length: Math.min(J, N) }, async () => { while (file.length) R.push(await jouer(file.shift())); }));
  const ko = R.flatMap((r) => r.ko); const arret = R.filter((r) => r.coupe || (r.code !== 0 && !r.ko.length)); console.log(`\nTests du moteur : ${R.reduce((s, r) => s + r.ok, 0)} réussis, ${ko.length} en échec${arret.length ? `, ${arret.length} partie(s) arrêtée(s)` : ''}`);
  ko.forEach((x) => console.log(x.slice(0, 600))); arret.forEach((r) => console.log(`✗ partie ${r.p + 1} arrêtée (code ${r.code}) :\n${r.txt.slice(-700)}`)); process.exit(ko.length || arret.length ? 1 : 0);
})();
