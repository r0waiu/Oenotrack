// Contrôle du moteur — 0.94.0-alpha.1 (audit complet, lot 9, suite de M-C1) :
//   1. le moteur (src/1x–3x *.js) n'utilise aucune fonction ni constante déclarée dans l'interface (src/4x–9x *.jsx) — sinon il ne tourne
//      pas en Node et ses tests ne voient pas la régression (cas de `prodOf`, 0.58 → 0.86 ; `contName` et `sdbRun`, trouvés par ce
//      contrôle en 0.94) ; un nom testé par « typeof X » dans le fichier est un usage gardé, admis ;
//   2. aucun nom de premier niveau n'est déclaré deux fois dans le moteur (fichiers concaténés : la seconde déclaration arrêterait tout) ;
//      0.118.0-alpha.1 : ni dans l'interface, ni à la fois dans le moteur et l'interface — deux « function » de même nom ne font aucune
//      erreur : la seconde remplace la première sans rien dire (cas de `CatalogueImportSheet`, qui faisait planter Intrants › Catalogues) ;
//   3. aucune instruction n'est écrite après un commentaire « // » de fin de ligne (elle ne serait jamais exécutée : trois contrôles
//      perdus ainsi jusqu'en 0.86.0-alpha.3).
// Le fichier est lu par l'analyseur de TypeScript : un nom écrit dans une chaîne, un modèle de texte, une expression régulière ou un
// commentaire n'est jamais pris pour un usage ; un « // » écrit dans une chaîne ou une adresse web n'est jamais pris pour un commentaire.
// Usage : node tools/verifier-moteur.cjs          (code de sortie 1 s'il y a un problème)
//         require('./verifier-moteur.cjs').analyser({ moteur: { nom: texte }, interf: { nom: texte } }) → { usages, doubles, avales }
const fs = require('fs'); const path = require('path');
let ts = null;
// TypeScript 6 au plus : la version 7 (réécrite) n'a plus l'interface de compilation dont ce contrôle se sert (createSourceFile) —
// un paquet sans elle n'est pas retenu (0.94.0-alpha.2 : la CI installait la 7.0.2 figée par erreur dans package.json)
for (const p of ['typescript', '/opt/npm-tools/node_modules/typescript', path.join(__dirname, '..', 'node_modules', 'typescript')]) { try { const t = require(p); if (t && typeof t.createSourceFile === 'function' && t.ScriptTarget) { ts = t; break; } } catch (e) { /* suivant */ } }
const RE_DECL = /^(?:async\s+)?function\*?\s+([A-Za-z_$][\w$]*)|^(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=/gm;
const declares = (txt) => { const L = []; let m; RE_DECL.lastIndex = 0; while ((m = RE_DECL.exec(txt))) L.push(m[1] || m[2]); return L; };
// texte d'un commentaire de fin de ligne qui ressemble à une instruction oubliée derrière lui
const RE_AVALE = /\b(?:const|let) [A-Za-z_$][\w$]* = [^;]{1,200};|\bif \([^)]*\) return fail\(|(?:^|[;}]\s*)(?:if \([^)]*\) (?:return\b|[\w.]+\.add\(|[\w.]+ = )|return fail\(|[\w.]+\.(?:add|push|set)\([^)]*\);\s*(?:if|return|const|let)\b)/;

function analyser({ moteur, interf }) {
  if (!ts) throw new Error('typescript 6 introuvable (npm ci, ou /opt/npm-tools/node_modules ; la version 7 ne convient pas).');
  const K = ts.SyntaxKind;
  const dansInterface = new Map(); Object.keys(interf).sort().forEach((f) => declares(interf[f]).forEach((n) => { if (!dansInterface.has(n)) dansInterface.set(n, f); }));
  const dansMoteur = new Map(); const doubles = [];
  Object.keys(moteur).sort().forEach((f) => declares(moteur[f]).forEach((n) => { if (dansMoteur.has(n) && dansMoteur.get(n) !== f) doubles.push({ nom: n, fichiers: [dansMoteur.get(n), f] }); else if (!dansMoteur.has(n)) dansMoteur.set(n, f); }));
  const vusI = new Map(); const doublesInterface = [];
  Object.keys(interf).sort().forEach((f) => declares(interf[f]).forEach((n) => { const avant = dansMoteur.get(n) || vusI.get(n); if (avant && avant !== f) doublesInterface.push({ nom: n, fichiers: [avant, f] }); else if (!avant) vusI.set(n, f); }));
  const noms = [...dansInterface.keys()].filter((n) => !dansMoteur.has(n)); const usages = [];
  Object.keys(moteur).sort().forEach((f) => {
    const txt = moteur[f]; if (!noms.some((n) => n.length > 2 && txt.includes(n))) return;
    const sf = ts.createSourceFile(f, txt, ts.ScriptTarget.Latest, true, ts.ScriptKind.JS);
    // noms déclarés quelque part dans le fichier (paramètre, variable locale, fonction) : jamais un appel à l'interface
    const locaux = new Set(); const vus = [];
    const lier = (n) => { if (!n) return; if (ts.isIdentifier(n)) locaux.add(n.text); else if (ts.isObjectBindingPattern(n) || ts.isArrayBindingPattern(n)) n.elements.forEach((e) => { if (e.name) lier(e.name); }); };
    const voir = (n) => {
      if (ts.isVariableDeclaration(n) || ts.isParameter(n) || ts.isBindingElement(n)) lier(n.name);
      else if ((ts.isFunctionDeclaration(n) || ts.isFunctionExpression(n) || ts.isClassDeclaration(n)) && n.name) locaux.add(n.name.text);
      else if (ts.isCatchClause(n) && n.variableDeclaration) lier(n.variableDeclaration.name);
      if (ts.isIdentifier(n) && dansInterface.has(n.text) && !dansMoteur.has(n.text)) {
        const p = n.parent;
        const nomDePropriete = (ts.isPropertyAccessExpression(p) && p.name === n) || ((ts.isPropertyAssignment(p) || ts.isMethodDeclaration(p)) && p.name === n) || (ts.isBindingElement(p) && p.propertyName === n) || ts.isLabeledStatement(p) || ts.isBreakOrContinueStatement(p);
        if (!nomDePropriete && !ts.isTypeOfExpression(p)) vus.push(n);
      }
      ts.forEachChild(n, voir);
    };
    voir(sf);
    const gardes = new Set(); (txt.match(/typeof\s+([A-Za-z_$][\w$]*)/g) || []).forEach((x) => gardes.add(x.replace(/typeof\s+/, '')));
    vus.forEach((n) => { if (locaux.has(n.text) || gardes.has(n.text)) return; usages.push({ fichier: f, ligne: sf.getLineAndCharacterOfPosition(n.getStart()).line + 1, nom: n.text, declare: dansInterface.get(n.text) }); });
  });
  // 3. commentaires « // » placés après du code sur la même ligne, dont le texte ressemble à une instruction (tables de traduction
  //    et données générées écartées) ; l'arbre syntaxique dit si le « // » est dans une chaîne, un modèle ou une expression régulière
  const avales = [];
  // 0.125.0-alpha.1 : aussi l'interface, et une déclaration « const x = … ; » restée derrière le commentaire
  const tous = { ...moteur, ...interf };
  Object.keys(tous).sort().filter((f) => !/trad-|donnees/.test(f)).forEach((f) => {
    const txt = tous[f]; const cand = [];
    let debutLigne = 0; txt.split('\n').forEach((l, i) => { const m = /\S.*?;\s*(\/\/ )/.exec(l); if (m) { const k = m.index + m[0].length - 3; const c = l.slice(k + 3); if (RE_AVALE.test(c)) cand.push({ pos: debutLigne + k, ligne: i + 1, texte: c.trim().slice(0, 140) }); } debutLigne += l.length + 1; });
    if (!cand.length) return;
    const sf = ts.createSourceFile(f, txt, ts.ScriptTarget.Latest, true, (/\.jsx$/.test(f) ? ts.ScriptKind.JSX : ts.ScriptKind.JS)); const textes = [];
    const voir = (n) => { if (ts.isStringLiteralLike(n) || ts.isTemplateHead(n) || ts.isTemplateMiddle(n) || ts.isTemplateTail(n) || n.kind === K.RegularExpressionLiteral) textes.push([n.getStart(), n.getEnd()]); ts.forEachChild(n, voir); };
    voir(sf);
    cand.forEach((c) => { if (!textes.some(([d, e]) => c.pos >= d && c.pos < e)) avales.push({ fichier: f, ligne: c.ligne, texte: c.texte }); });
  });
  return { usages, doubles, doublesInterface, avales, moteur: Object.keys(moteur).length, interf: Object.keys(interf).length, declarations: dansMoteur.size };
}
function lireSrc() {
  const SRC = path.join(__dirname, '..', 'src'); const tous = fs.readdirSync(SRC).sort(); const lire = (L) => Object.fromEntries(L.map((f) => [f, fs.readFileSync(path.join(SRC, f), 'utf8')]));
  return { moteur: lire(tous.filter((f) => /^[123].*\.js$/.test(f))), interf: lire(tous.filter((f) => /^[4-9].*\.jsx?$/.test(f))) };
}
module.exports = { analyser, lireSrc };
if (require.main === module) {
  if (!ts) { console.error('✗ typescript 6 introuvable (npm ci, ou /opt/npm-tools/node_modules ; la version 7 ne convient pas).'); process.exit(1); }
  const r = analyser(lireSrc());
  console.log(`Moteur : ${r.moteur} fichiers, ${r.declarations} déclarations de premier niveau ; interface : ${r.interf} fichiers.`);
  r.usages.forEach((x) => console.log(`✗ moteur → interface : ${x.fichier}:${x.ligne} — « ${x.nom} » est déclaré dans l'interface (${x.declare})`));
  r.doubles.forEach((x) => console.log(`✗ déclaré deux fois dans le moteur : ${x.nom} (${x.fichiers.join(' et ')})`));
  r.doublesInterface.forEach((x) => console.log(`✗ déclaré deux fois (interface) : ${x.nom} (${x.fichiers.join(' et ')})`));
  r.avales.forEach((x) => console.log(`✗ instruction après un commentaire : ${x.fichier}:${x.ligne} — ${x.texte}`));
  if (r.usages.length || r.doubles.length || r.doublesInterface.length || r.avales.length) process.exit(1);
  console.log('Moteur : aucun problème.');
}
