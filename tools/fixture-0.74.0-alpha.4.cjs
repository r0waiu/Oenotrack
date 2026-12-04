// Base de test 0.74.0-alpha.4 (données fictives) : la base 0.74.0-alpha.3 rouverte par cette version, puis une saisie groupée
// « Changement de stade » sur le lot réparti VR73-01 (4 contenants), 3 contenants sélectionnés gardés dans op.contenantsSel
// → test/fixtures/base-0.74.0-alpha.4-stade.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && /^[123]/.test(f) && !/^33-cloud/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, opsGroupeEnregistrer, APP_VERSION };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.3-reconnexion.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const lot = d.lots.find((x) => x.code === 'VR73-01');
const r = L.opsGroupeEnregistrer(d, 'grp-stade-fx', [{ spec: { type: 'etape', date: '2027-05-15', lotId: lot.id, newStade: 'elevage', contenantsSel: ['ct19', 'ct20', 'c74-fiche'], operateurs: [], notes: 'Changement de stade fictif (saisie groupée)', groupe: { action: 'etape' } }, titre: 'VR73-01' }], [], { par: '', maintenant: '2027-05-15T08:00:00Z' });
if (!r.ok) throw new Error(r.msg);
d.meta.modifLe = '2027-05-15T08:00:00Z';
fs.writeFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.74.0-alpha.4-stade.json'), JSON.stringify(d));
console.log('base-0.74.0-alpha.4-stade.json :', L.APP_VERSION, r.ids);
