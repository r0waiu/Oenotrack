// Base de test 0.54.0-alpha.1 (données fictives) : la base 0.53.0-alpha.1 rouverte par cette version ; un alcool neutre fictif
// (lot AN-FX1, 500 L), un mutage de 40 L sur une cuve, deux tries fictives d'une parcelle (600 kg à 260 g/L, 300 kg à 12 % vol)
// → test/fixtures/base-0.54.0-alpha.1-doux.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /\.js$/.test(f) && !/^(32-sync|33-cloud)/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, replay, produitSave, arrivageSave, mutageSave, peseeSave, APP_VERSION };')({});
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.53.0-alpha.1-rouge.json'), 'utf8'))); L.syncConfig(d);
const ok = (r, m) => { if (!r.ok) throw new Error(`${m} : ${r.msg}`); return r; };
ok(L.produitSave(d, { nom: 'Alcool neutre fictif 96 %', categorie: 'oeno', unite: 'L' }), 'produit'); const pa = d.produits[d.produits.length - 1];
const ar = ok(L.arrivageSave(d, { produitId: pa.id, date: '2026-11-01', qty: 500, numLot: 'AN-FX1' }), 'arrivage').id;
const date = '2026-11-20'; const R = L.replay(d, date); const p = Object.values(R.portions).filter((x) => x.vol > 500).sort((a, b) => b.vol - a.vol)[0];
ok(L.mutageSave(d, { date, portionId: p.id, produitId: pa.id, arrivageId: ar, titre: 96, tav: 8, sucres: 110, alcoolL: 40 }), 'mutage');
const parc = d.parcelles[0]; const pes = (j, kg, trie, x) => ok(L.peseeSave(d, { date: `2026-10-${j}`, heure: '09:00', kg, cepageId: d.lists.cepages[0].id, parcelleId: parc.id, cruId: parc.cruId, trie, ...x }), 'pesée');
pes('05', 400, 1, { sucres: 250, tap: 14.9, etatTrie: 'botrytis' }); pes('05', 200, 1, { sucres: 280, tap: 16.6 }); pes('12', 300, 2, { tap: 12, etatTrie: 'passerille' });
d.meta.modifLe = '2027-01-03T10:00:00Z';
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.54.0-alpha.1-doux.json');
fs.writeFileSync(out, JSON.stringify(d)); console.log(L.APP_VERSION, '→', out);
