// Base de test 0.105.0-alpha.1 (données fictives) : la base 0.104.0-alpha.1 « dégorgement » ouverte (libellés « flacons » migrés une
// fois), puis une réception de flacons fictive en trois lignes (600 bouteilles sur lattes, 60 magnums sur pointes, 300 bouteilles
// dégorgées → lot fini), une casse de 12 flacons du lot fini et un inventaire qui y constate un manquant de 8. Sert au bloc 163.
// → test/fixtures/base-0.105.0-alpha.1-flacons.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, clone, APP_VERSION, opSave, replay, btInventaireEnregistrer, finiInventaireCle, finiStock };')({});
const base = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.104.0-alpha.1-degorgement.json'), 'utf8'));
const d = L.normalizeDb(base); L.syncConfig(d);
const camp = d.campagnes.filter((c) => !c.figee).sort((a, b) => (a.debut < b.debut ? 1 : -1))[0]; const date = camp.debut;
const r = L.opSave(d, { type: 'reprise', origine: 'depart', date, notes: 'Réception fictive', volL: 0, nbBouteilles: 660,
  flacons: [{ format: 'bouteille', nb: 600, L: 0.75, etat: 'lattes' }, { format: 'magnum', nb: 60, L: 1.5, etat: 'pointes' }, { format: 'bouteille', nb: 300, L: 0.75, etat: 'degorges' }], fini: { dosageGL: 6 },
  lotSpec: { code: 'RF105-01', designation: 'Flacons reçus (fictif)', millesime: '2019', type: 'cuvee_tirage', qualifId: 'conv', cepages: { chard: 100 }, crus: {}, echelle: '' } });
if (!r.ok) throw new Error(r.msg);
const op = d.ops.find((o) => o.lotSpec && o.lotSpec.code === 'RF105-01'); const fi = d.lotsFinis.find((x) => x.id === op.lotFiniId);
const r2 = L.opSave(d, { type: 'casse', date, finiId: fi.id, sourceLotId: '', nb: 12, format: 'bouteille', motif: 'Casse fictive' }); if (!r2.ok) throw new Error(r2.msg);
const r3 = L.btInventaireEnregistrer(d, { date, comptes: { [L.finiInventaireCle(fi.id)]: '280' }, lotIds: [fi.id] }); if (!r3.ok || r3.n !== 1) throw new Error(r3.msg || 'inventaire');
if (L.finiStock(d, fi.id) !== 280) throw new Error('stock du lot fini');
const fin = L.normalizeDb(d); L.syncConfig(fin); L.replay(fin);
fin.meta.version = L.APP_VERSION;
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.105.0-alpha.1-flacons.json');
fs.writeFileSync(out, JSON.stringify(fin));
console.log(`${out} — ${fin.ops.length} opérations, lot fini ${fi.code} (${L.finiStock(fin, fi.id)} flacons)`);
