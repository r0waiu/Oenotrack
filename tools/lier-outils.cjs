// Outils de construction et de test — 0.94.0-alpha.1 (audit complet, lot 9, F-M5).
// build.mjs, les tests et tools/paquet-web.py cherchent leurs outils (esbuild, tailwindcss, React, pdf-lib, xlsx, pdfjs-dist, tesseract.js,
// MapLibre, polices Fontsource, TypeScript, Playwright…) dans /opt/npm-tools/node_modules. Ce script y pose un lien par paquet vers le
// dossier node_modules du dépôt (rempli par « npm ci », versions figées de package.json et package-lock.json).
//   npm ci && node tools/lier-outils.cjs            (le dossier /opt/npm-tools doit pouvoir être créé : sudo si besoin)
//   node tools/lier-outils.cjs --verifier           (ne change rien : dit ce qui manque ou diffère de package.json)
// Un paquet déjà présent à la bonne version n'est pas touché ; un lien ou un paquet d'une autre version est signalé, jamais remplacé
// sans --forcer (ce dossier peut servir à autre chose sur la machine).
const fs = require('fs'); const path = require('path');
const RACINE = path.join(__dirname, '..'); const CIBLE = process.env.OENOTRACK_OUTILS || '/opt/npm-tools/node_modules';
const voulu = require(path.join(RACINE, 'package.json')).devDependencies || {};
const verifier = process.argv.includes('--verifier'); const forcer = process.argv.includes('--forcer');
const version = (dossier) => { try { return JSON.parse(fs.readFileSync(path.join(dossier, 'package.json'), 'utf8')).version; } catch (e) { return null; } };
let manque = 0; let faits = 0; let ok = 0;
for (const [nom, v] of Object.entries(voulu)) {
  const ici = path.join(RACINE, 'node_modules', nom); const la = path.join(CIBLE, nom); const vLa = version(la);
  if (vLa === v) { ok++; continue; }
  if (verifier) { console.log(`✗ ${nom} : ${vLa ? `version ${vLa} (attendue : ${v})` : 'absent'} dans ${CIBLE}`); manque++; continue; }
  if (version(ici) !== v) { console.log(`✗ ${nom}@${v} n'est pas dans node_modules du dépôt : lancez « npm ci » d'abord.`); manque++; continue; }
  if (vLa && !forcer) { console.log(`✗ ${nom} : version ${vLa} déjà dans ${CIBLE} (attendue : ${v}) — relancez avec --forcer pour la remplacer par un lien.`); manque++; continue; }
  try {
    fs.mkdirSync(path.dirname(la), { recursive: true });
    if (vLa || fs.existsSync(la)) { const st = fs.lstatSync(la); if (st.isSymbolicLink()) fs.unlinkSync(la); else fs.renameSync(la, `${la}.avant-${Date.now()}`); }
    fs.symlinkSync(ici, la, 'dir'); faits++;
  } catch (e) { console.log(`✗ ${nom} : lien impossible dans ${CIBLE} (${e.code || e.message}). Créez le dossier avec les droits voulus : sudo mkdir -p ${CIBLE} && sudo chown -R $USER ${path.dirname(CIBLE)}`); manque++; }
}
console.log(`Outils : ${ok} déjà en place, ${faits} lié(s), ${manque} problème(s) — ${CIBLE}`);
process.exit(manque ? 1 : 0);
