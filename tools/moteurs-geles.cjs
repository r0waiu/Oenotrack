// Moteurs gelés des versions antérieures (tests de compatibilité) — 0.94.0-alpha.1 (audit complet, lot 9).
// Les fichiers `src/[123]*.js` de chaque version étaient recopiés en entier dans `test/anciennes/<version>/` (16 500 fichiers, 650 Mo
// dans le dossier de travail, dont 1 070 contenus différents seulement). Ils sont désormais rangés une seule fois :
//   test/moteurs-geles/objets/<empreinte SHA-1>.js   un fichier par contenu différent
//   test/moteurs-geles/versions.json                 { "<version>": { "<fichier>": "<empreinte>" } }
// `test/anciennes/` n'est plus dans git : il est reconstruit à la demande (liens physiques vers les objets, copie si le système de
// fichiers ne les permet pas) — par `node tools/moteurs-geles.cjs restaurer`, et tout seul au début de `test/engine.test.js`.
//   node tools/moteurs-geles.cjs restaurer            reconstruit test/anciennes/ (rien si déjà là)
//   node tools/moteurs-geles.cjs geler <version>      gèle le moteur en cours (src/[123]*.js) sous ce numéro
//   node tools/moteurs-geles.cjs geler <version> <commit>   … ou celui d'un commit (git show)
//   node tools/moteurs-geles.cjs importer             range dans le dépôt compact les dossiers de test/anciennes/ qui n'y sont pas
//   node tools/moteurs-geles.cjs verifier             contrôle les empreintes et les fichiers reconstruits
const fs = require('fs'); const path = require('path'); const crypto = require('crypto'); const { execFileSync } = require('child_process');
const RAC = path.join(__dirname, '..'); const DEPOT = path.join(RAC, 'test', 'moteurs-geles'); const OBJ = path.join(DEPOT, 'objets'); const VERS = path.join(DEPOT, 'versions.json'); const ANC = path.join(RAC, 'test', 'anciennes');
const sha = (buf) => crypto.createHash('sha1').update(buf).digest('hex');
const lireVersions = () => { try { return JSON.parse(fs.readFileSync(VERS, 'utf8')); } catch (e) { return {}; } };
const ecrireVersions = (V) => { const tri = {}; Object.keys(V).sort((a, b) => a.localeCompare(b, 'fr', { numeric: true })).forEach((v) => { tri[v] = {}; Object.keys(V[v]).sort().forEach((f) => { tri[v][f] = V[v][f]; }); }); fs.mkdirSync(DEPOT, { recursive: true }); fs.writeFileSync(VERS, JSON.stringify(tri, null, 0).replace(/\},"/g, '},\n"') + '\n'); };
const moteur = (f) => /^[123][^/]*\.js$/.test(f);
function ranger(buf) { const h = sha(buf); const p = path.join(OBJ, `${h}.js`); if (!fs.existsSync(p)) { fs.mkdirSync(OBJ, { recursive: true }); fs.writeFileSync(p, buf); } return h; }
// range un dossier de fichiers (nom → contenu) sous un numéro de version
function gelerFichiers(version, fichiers) { const V = lireVersions(); const m = {}; Object.keys(fichiers).forEach((f) => { m[f] = ranger(fichiers[f]); }); V[version] = m; ecrireVersions(V); return Object.keys(m).length; }
function geler(version, commit) {
  if (!/^\d+\.\d+\.\d+(-[a-z]+\.\d+)?$/.test(version || '')) throw new Error('Numéro de version attendu (ex. 0.94.0-alpha.1).');
  const F = {};
  if (commit) { const L = execFileSync('git', ['ls-tree', '--name-only', commit, 'src/'], { cwd: RAC, encoding: 'utf8' }).split('\n').map((x) => x.replace(/^src\//, '')).filter(moteur); L.forEach((f) => { F[f] = execFileSync('git', ['show', `${commit}:src/${f}`], { cwd: RAC, maxBuffer: 64 * 1024 * 1024 }); }); }
  else fs.readdirSync(path.join(RAC, 'src')).filter(moteur).forEach((f) => { F[f] = fs.readFileSync(path.join(RAC, 'src', f)); });
  const n = gelerFichiers(version, F); restaurer({ versions: [version], force: true }); return n;
}
// dossiers de test/anciennes/ absents du dépôt compact (ou tous avec force)
function importer(o) {
  const V = lireVersions(); let n = 0; if (!fs.existsSync(ANC)) return 0;
  fs.readdirSync(ANC).filter((v) => fs.statSync(path.join(ANC, v)).isDirectory() && ((o && o.force) || !V[v])).forEach((v) => { const F = {}; fs.readdirSync(path.join(ANC, v)).filter((f) => fs.statSync(path.join(ANC, v, f)).isFile()).forEach((f) => { F[f] = fs.readFileSync(path.join(ANC, v, f)); }); gelerFichiers(v, F); n += 1; });
  return n;
}
function lier(src, dst) { try { fs.linkSync(src, dst); } catch (e) { fs.copyFileSync(src, dst); } }
// reconstruit test/anciennes/<version>/ ; rien pour un dossier déjà complet (même nombre de fichiers)
function restaurer(o) {
  o = o || {}; const V = lireVersions(); let n = 0;
  (o.versions || Object.keys(V)).forEach((v) => { const m = V[v]; if (!m) return; const d = path.join(ANC, v); const noms = Object.keys(m);
    if (!o.force && fs.existsSync(d)) { let present = 0; try { present = fs.readdirSync(d).length; } catch (e) { present = 0; } if (present === noms.length) return; }
    fs.mkdirSync(d, { recursive: true });
    noms.forEach((f) => { const dst = path.join(d, f); const src = path.join(OBJ, `${m[f]}.js`); if (!fs.existsSync(src)) throw new Error(`Moteur gelé ${v} : objet ${m[f]} manquant (${f}).`); if (fs.existsSync(dst)) { if (!o.force) return; fs.unlinkSync(dst); } lier(src, dst); });
    n += 1; });
  return n;
}
function verifier() {
  const V = lireVersions(); const pb = []; const vus = new Set();
  Object.keys(V).forEach((v) => Object.keys(V[v]).forEach((f) => { const h = V[v][f]; const p = path.join(OBJ, `${h}.js`); if (!fs.existsSync(p)) { pb.push(`${v}/${f} : objet manquant`); return; } if (!vus.has(h)) { vus.add(h); if (sha(fs.readFileSync(p)) !== h) pb.push(`objet ${h} : contenu modifié`); }
    const a = path.join(ANC, v, f); if (fs.existsSync(a) && sha(fs.readFileSync(a)) !== h) pb.push(`${v}/${f} : fichier reconstruit différent`); }));
  const inutiles = fs.existsSync(OBJ) ? fs.readdirSync(OBJ).filter((x) => !vus.has(x.replace(/\.js$/, ''))) : [];
  return { versions: Object.keys(V).length, objets: vus.size, problemes: pb, inutiles };
}
module.exports = { restaurer, geler, importer, verifier, lireVersions };
if (require.main === module) {
  const [cmd, a, b] = process.argv.slice(2);
  try {
    if (cmd === 'restaurer') console.log(`${restaurer({ force: a === '--force' })} moteur(s) gelé(s) reconstruit(s) dans test/anciennes/`);
    else if (cmd === 'geler') console.log(`${a} gelée : ${geler(a, b)} fichiers`);
    else if (cmd === 'importer') console.log(`${importer({ force: a === '--force' })} dossier(s) rangé(s) dans test/moteurs-geles/`);
    else if (cmd === 'verifier') { const r = verifier(); console.log(`${r.versions} versions, ${r.objets} objets${r.inutiles.length ? `, ${r.inutiles.length} objet(s) inutile(s)` : ''}`); r.problemes.forEach((x) => console.log('✗', x)); if (r.problemes.length) process.exit(1); }
    else { console.log('Usage : node tools/moteurs-geles.cjs restaurer | geler <version> [commit] | importer | verifier'); process.exit(cmd ? 1 : 0); }
  } catch (e) { console.error(`✗ ${e.message}`); process.exit(1); }
}
