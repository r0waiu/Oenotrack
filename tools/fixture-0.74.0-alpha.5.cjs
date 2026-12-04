// Base de test 0.74.0-alpha.5 (données fictives) : la base 0.74.0-alpha.4 rouverte par cette version, puis une saisie groupée
// « Relevé densité / température » sur trois contenants (trois opérations reliées par op.groupe, regroupées sur une ligne du journal)
// → test/fixtures/base-0.74.0-alpha.5-journal.json (rien de nouveau dans la base : le regroupement n'est qu'une présentation)
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opsGroupeEnregistrer, replay, getR, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.4-stade.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const date = '2027-05-20'; const R = L.getR(d, date);
const ports = Object.values(R.portions).filter((p) => p.vol > 0.5).sort((a, b) => (a.contenantId < b.contenantId ? -1 : 1)).slice(0, 3);
if (ports.length < 3) throw new Error('moins de trois contenants remplis');
const lignes = ports.map((p, i) => ({ spec: { type: 'suivi', date, portionId: p.id, lignes: [], prepUses: [], motif: 'Contrôle fictif', densite: 0.993 + i / 1000, tempC: 15 + i, operateurs: [], groupe: { action: 'suivi' } }, titre: p.contenantId }));
const r = L.opsGroupeEnregistrer(d, 'grp-journal-fx', lignes, [], {});
if (!r.ok) throw new Error(r.msg);
d.meta.modifLe = '2027-05-20T08:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.5-journal.json'), JSON.stringify(d));
console.log('base-0.74.0-alpha.5-journal.json :', L.APP_VERSION, r.ids, ports.map((p) => p.contenantId));
