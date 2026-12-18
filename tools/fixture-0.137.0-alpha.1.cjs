// Base de test 0.137.0-alpha.1 (données fictives) : le jeu d'exemple complété (Crémant de Loire, client, contrats, déclaration de récolte, documents) tel que
// l'application l'ouvre — exempleDonnees() normalisé —, construit avec une horloge fixe (même fichier quel que soit le jour).
// → test/fixtures/base-0.137.0-alpha.1-exemple.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, exempleDonnees, exempleDb, replay, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
let d; try {
  if (JSON.stringify(L.exempleDonnees()) !== JSON.stringify(L.exempleDb())) throw new Error('Données embarquées du jeu d’exemple pas à jour : node tools/exemple-donnees.cjs');
  d = L.normalizeDb(L.exempleDonnees()); L.syncConfig(d);
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(JSON.parse(JSON.stringify(d)))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
const R = L.replay(d); if ((R.illisibles || []).length) throw new Error('Opération illisible');
d.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.137.0-alpha.1-exemple.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${d.ops.length} opérations, ${d.lots.length} lots, ${d.sites.length} sites, ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
