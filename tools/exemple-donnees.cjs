// Données embarquées du jeu d'exemple — node tools/exemple-donnees.cjs [--verifier]
// Construit le jeu d'exemple enrichi (exempleDb, src/35b-exemple.js) et l'écrit dans src/35c-exemple-donnees.js : l'application le relit
// au lieu de le reconstruire (plusieurs secondes sur un téléphone). Le jeu est construit trois fois : à l'heure de l'appareil, avec une
// horloge décalée (→ champs datés du jour, EXEMPLE_JOURS) et avec un autre numéro de version (→ EXEMPLE_VERSIONS) ; ces champs sont
// posés à l'ouverture, tout le reste est identique sur tous les appareils.
// À relancer dès que le constructeur ou le moteur change ce que rend exempleDb() : les tests du moteur comparent les deux.
// --verifier : n'écrit rien, code 1 si le fichier n'est pas à jour.
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src'); const SORTIE = '35c-exemple-donnees.js'; const VERSION_ESSAI = '0.0.0-essai.0';
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
function charger(version) {
  const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f) && f !== SORTIE).sort();
  let src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
  if (version) { const avant = src; src = src.replace(/const APP_VERSION = '[^']+';/, `const APP_VERSION = '${version}';`); if (src === avant) throw new Error('APP_VERSION introuvable'); }
  return new Function('React', `${src}\n;return { exempleDb, APP_VERSION, APP_NUM, todayISO };`)({});
}
function ecarts(a, b, p, out) {
  if (a === b) return out;
  if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object' || Array.isArray(a) !== Array.isArray(b)) { out.push({ chemin: p.join('.'), cles: p, a, b }); return out; }
  new Set([...Object.keys(a), ...Object.keys(b)]).forEach((k) => ecarts(a[k], b[k], p.concat(k), out)); return out;
}
const C = (x) => JSON.parse(JSON.stringify(x));
const L = charger(); const jour = L.todayISO(); const base = C(L.exempleDb());
// 1. champs datés du jour : même construction, horloge décalée de 400 jours
const D = Date; const DEC = 400 * 864e5 + 3723456; let autreJour; let jour2;
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(D.now() + DEC); } static now() { return D.now() + DEC; } };
try { autreJour = C(L.exempleDb()); jour2 = L.todayISO(); } finally { global.Date = D; }
const EJ = ecarts(base, autreJour, [], []);
EJ.forEach((e) => { if (e.a !== jour || e.b !== jour2 || e.cles.some((k) => String(k).includes('.'))) throw new Error(`Champ qui dépend de l'heure de l'appareil sans être la date du jour : ${e.chemin} (${JSON.stringify(e.a)} / ${JSON.stringify(e.b)}) — à figer dans le constructeur`); });
// 2. champs qui portent la version
const L2 = charger(VERSION_ESSAI); const autreVersion = C(L2.exempleDb());
const EV = ecarts(base, autreVersion, [], []);
const EVV = []; const EVN = [];
EV.forEach((e) => {
  if (e.cles.some((k) => String(k).includes('.'))) throw new Error(`Chemin illisible : ${e.chemin}`);
  if (e.a === L.APP_VERSION && e.b === VERSION_ESSAI) EVV.push(e); else if (e.a === L.APP_NUM && e.b === L2.APP_NUM) EVN.push(e);
  else throw new Error(`Champ qui dépend de la version sans être le numéro de version : ${e.chemin} (${JSON.stringify(e.a)} / ${JSON.stringify(e.b)})`);
});
// 3. le fichier : une ligne par collection (les différences d'une version à l'autre restent lisibles)
const lit = (s) => `'${s.replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029')}'`;
const neutre = C(base); const poser = (o, cles, v) => { let x = o; for (let i = 0; i < cles.length - 1; i++) x = x[cles[i]]; x[cles[cles.length - 1]] = v; };
EJ.forEach((e) => poser(neutre, e.cles, '')); EVV.forEach((e) => poser(neutre, e.cles, '')); EVN.forEach((e) => poser(neutre, e.cles, 0));
const lignes = [
  '/* ============ JEU D\'EXEMPLE — DONNÉES EMBARQUÉES ============',
  '   Fichier écrit par « node tools/exemple-donnees.cjs » : ne pas le modifier à la main. C\'est le résultat de exempleDb() (35b-exemple.js),',
  '   une collection par ligne ; les champs datés du jour (EXEMPLE_JOURS) et ceux qui portent la version (EXEMPLE_VERSIONS, EXEMPLE_VERSIONS_NUM) sont vides ici',
  '   et posés à l\'ouverture par exempleDonnees(). Données fictives. */',
  `const EXEMPLE_JOURS = ${JSON.stringify(EJ.map((e) => e.chemin))};`,
  `const EXEMPLE_VERSIONS = ${JSON.stringify(EVV.map((e) => e.chemin))};`,
  `const EXEMPLE_VERSIONS_NUM = ${JSON.stringify(EVN.map((e) => e.chemin))};`,
  'const EXEMPLE_TXT = {',
  ...Object.keys(neutre).map((k) => `  ${JSON.stringify(k)}: ${lit(JSON.stringify(neutre[k]))},`),
  '};', ''];
const texte = lignes.join('\n'); const cible = path.join(dir, SORTIE); const actuel = fs.existsSync(cible) ? fs.readFileSync(cible, 'utf8') : '';
const resume = `${Object.keys(neutre).length} collections, ${(texte.length / 1024).toFixed(0)} Ko, ${EJ.length} champ(s) daté(s) du jour, ${EV.length} champ(s) de version`;
if (process.argv.includes('--verifier')) { if (actuel === texte) { console.log(`Jeu d'exemple embarqué : à jour (${resume}).`); } else { console.log(`Jeu d'exemple embarqué : PAS À JOUR — relancer « node tools/exemple-donnees.cjs » (${resume}).`); process.exit(1); } }
else { if (actuel !== texte) fs.writeFileSync(cible, texte); console.log(`Jeu d'exemple embarqué : ${actuel === texte ? 'déjà à jour' : 'écrit'} — src/${SORTIE} (${resume}).`); }
