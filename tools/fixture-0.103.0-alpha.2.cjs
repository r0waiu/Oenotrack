// Base de test 0.103.0-alpha.2 (données fictives) : la base 0.103.0-alpha.1 « bouteilles » importée comme une sauvegarde sur un appareil
// (toute la base remplacée : nouvelle souche « import », datée), puis une cuve fictive ajoutée. Sert au bloc 161 : un appareil resté sur
// la base d'avant ne réunit pas d'office ses données avec celles-ci.
// → test/fixtures/base-0.103.0-alpha.2-souche.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, APP_VERSION, baseImportee, baseSouche, replay };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.103.0-alpha.1-bouteilles.json'), 'utf8'));
const recu = L.normalizeDb(base); L.syncConfig(recu);
delete recu.meta.exemple; // une base de l'exploitation (fictive), plus le jeu d'exemple
const d = L.baseImportee(null, recu, { maintenant: '2027-07-01T08:00:00.000Z', appareil: 'Ordinateur fictif', fichier: 'sauvegarde-fictive.json' });
const c0 = d.contenants.find((c) => c.statut !== 'archive');
d.contenants.push({ ...L.clone(c0), id: 'c103-2', nom: 'Cuve F103-2', volMax: 2500 });
const fin = L.normalizeDb(d); L.syncConfig(fin);
const s = L.baseSouche(fin); if (!s || s.motif !== 'import' || s.le !== '2027-07-01T08:00:00.000Z') throw new Error('souche attendue');
if (fin.meta.exemple) throw new Error('jeu d’exemple inattendu');
L.replay(fin);
fin.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.103.0-alpha.2-souche.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(`${out} — ${fin.ops.length} opérations, souche ${s.id} (${s.motif})`);
