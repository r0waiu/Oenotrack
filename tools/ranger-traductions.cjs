// Range les tables de traduction (0.203.0-alpha.1, audit L8-12 et L1-13) : chaque nouvelle table s'appelait « 17zzz…-trad-NNN.js » avec un
// « z » de plus que la précédente (152 caractères en 0.202 ; un nom de fichier s'arrête à 255, bien avant sous Windows). Schéma court et
// stable : 17z0001-trad-vocabulaire.js, 17z0002-trad-cuverie.js… — préfixe fixe « 17z », rang sur quatre chiffres, puis « -trad-… » inchangé.
//   node tools/ranger-traductions.cjs              renomme par « git mv » (rien à faire : le dit) ; l'ordre de concaténation ne change pas
//   node tools/ranger-traductions.cjs --verifier   ne renomme rien ; code 1 si une table n'est pas rangée
//   node tools/ranger-traductions.cjs --suivante   nom à donner à la prochaine table
//   --dossier=chemin                               autre dossier que src/ (essais : renommage simple, sans git)
// Un rang déjà donné ne change plus (une table au nom long arrivée d'une autre branche prend le rang suivant) ; tout n'est renuméroté que si
// une table au nom long se place avant une table déjà rangée. Refusé si le nouvel ordre n'est pas exactement l'ancien.
const fs = require('fs'); const path = require('path'); const { execFileSync } = require('child_process');
const PREFIXE = '17z'; const CHIFFRES = 4;
const estTable = (f) => /^17[a-z0-9]*-trad-[^/]+\.js$/.test(f);
const rangDe = (f) => { const m = /^17z(\d{4})-trad-/.exec(f); return m ? Number(m[1]) : 0; };
const nomDe = (rang, f) => `${PREFIXE}${String(rang).padStart(CHIFFRES, '0')}${f.slice(f.indexOf('-trad-'))}`;
const ordre = (L) => L.slice().sort(); // même tri que build.mjs (unités de code)
// fichiers du dossier → { renommer: [[ancien, nouveau]], tables, suivante, max } ; lève une erreur si l'ordre changeait
function plan(fichiers) {
  const avant = ordre(fichiers.filter((f) => /\.(js|jsx)$/.test(f))); const tables = avant.filter(estTable);
  const rangs = tables.map(rangDe); const premier = rangs.indexOf(0); const debut = premier < 0 ? tables.length : premier;
  // rangées en tête, dans l’ordre (même rang admis : deux branches menées en parallèle) : gardées ; les noms longs qui suivent prennent les rangs d'après
  const enTete = rangs.slice(0, debut); const garde = enTete.every((r, i) => !i || r >= enTete[i - 1]) && rangs.slice(debut).every((r) => !r);
  let n = garde && debut ? enTete[debut - 1] : 0; const nouveaux = tables.map((f, i) => { if (garde && i < debut) return f; n += 1; return nomDe(n, f); });
  if (n >= 10 ** CHIFFRES) throw new Error(`plus de ${10 ** CHIFFRES - 1} tables : allonger le rang`);
  const vers = new Map(tables.map((f, i) => [f, nouveaux[i]])); const apres = avant.map((f) => vers.get(f) || f);
  if (new Set(apres).size !== apres.length) throw new Error('deux fichiers porteraient le même nom');
  const tri = ordre(apres); const k = tri.findIndex((f, i) => f !== apres[i]);
  if (k >= 0) throw new Error(`l’ordre de concaténation changerait (« ${apres[k]} » et « ${tri[k]} »)`);
  const dernier = Math.max(0, ...nouveaux.map(rangDe));
  return { tables, renommer: tables.map((f, i) => [f, nouveaux[i]]).filter(([a, b]) => a !== b), suivante: `${PREFIXE}${String(dernier + 1).padStart(CHIFFRES, '0')}-trad-<version>.js`, max: Math.max(0, ...tables.map((f) => f.length)) };
}
// fichiers des essais et des outils qui citent un ancien nom en entier (à corriger à la main)
function citations(racine, anciens) {
  const out = []; const A = new Map(anciens.map((f) => [f.replace(/\.js$/, ''), f]));
  const lire = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const f = path.join(d, e.name); if (e.isDirectory()) { if (!/^(moteurs-geles|anciennes|fixtures|node_modules)$/.test(e.name)) lire(f); } else if (/\.(js|cjs|mjs|py)$/.test(e.name)) { const s = fs.readFileSync(f, 'utf8'); for (const [c, a] of A) if (s.includes(c)) out.push(`${path.relative(racine, f)} : ${a}`); } } };
  ['test', 'tools'].forEach((d) => { if (fs.existsSync(path.join(racine, d))) lire(path.join(racine, d)); }); return out;
}
function ranger(dossier, { git } = {}) {
  const P = plan(fs.readdirSync(dossier));
  // en deux temps seulement si un nouveau nom est déjà pris par une table qui change aussi (renumérotation)
  const pris = new Set(fs.readdirSync(dossier)); const croise = P.renommer.some(([, b]) => pris.has(b));
  const mv = (a, b) => (git ? execFileSync('git', ['mv', a, b], { cwd: dossier, stdio: ['ignore', 'ignore', 'inherit'] }) : fs.renameSync(path.join(dossier, a), path.join(dossier, b)));
  if (croise) { P.renommer.forEach(([a], i) => mv(a, `_ranger${i}`)); P.renommer.forEach(([, b], i) => mv(`_ranger${i}`, b)); } else P.renommer.forEach(([a, b]) => mv(a, b));
  return P;
}
module.exports = { plan, ranger, estTable, rangDe, citations };

if (require.main === module) {
  const args = process.argv.slice(2); const autre = (args.find((a) => a.startsWith('--dossier=')) || '').slice(10);
  const inconnues = args.filter((a) => !/^--(verifier|suivante|dossier=.+)$/.test(a)); if (inconnues.length) { console.error(`Option inconnue : ${inconnues.join(' ')}`); process.exit(2); }
  const racine = path.join(__dirname, '..'); const dossier = autre ? path.resolve(autre) : path.join(racine, 'src');
  try {
    if (args.includes('--suivante')) { console.log(plan(fs.readdirSync(dossier)).suivante); process.exit(0); }
    if (args.includes('--verifier')) {
      const P = plan(fs.readdirSync(dossier));
      if (P.renommer.length) { console.log(`✗ ${P.renommer.length} table(s) de traduction à ranger sur ${P.tables.length} (nom le plus long : ${P.max} caractères) : node tools/ranger-traductions.cjs`); process.exit(1); }
      console.log(`✓ ${P.tables.length} tables de traduction rangées ; la prochaine : src/${P.suivante}`); process.exit(0);
    }
    const git = !autre && fs.existsSync(path.join(racine, '.git')); const P = ranger(dossier, { git });
    console.log(P.renommer.length ? `✓ ${P.renommer.length} table(s) renommée(s), même ordre ; la prochaine : src/${P.suivante}` : `Rien à ranger : ${P.tables.length} tables, la prochaine : src/${P.suivante}`);
    const C = P.renommer.length && !autre ? citations(racine, P.renommer.map((x) => x[0])) : []; if (C.length) console.log(`À corriger à la main (ancien nom cité) :\n  ${C.join('\n  ')}`);
  } catch (e) { console.error(`✗ rien n’a été renommé : ${e.message}`); process.exit(1); }
}
