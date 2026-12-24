// Base de test 0.172.0-alpha.1 (données fictives) : la base de test de la 0.171.0-alpha.1 avec une livraison fictive de deux lots d'un produit d'hygiène, un inventaire, un stock minimal, et une entrée du journal qui emploie l'un des lots. Dates fixes.
// → test/fixtures/base-0.172.0-alpha.1-stock-hygiene.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, hygReceptionSave, hygMouvementSave, hygieneSave, hygDef };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.171.0-alpha.1-rapport.json'), 'utf8'))); L.syncConfig(d);
const P = d.produitsHygiene.find((x) => x.id === 'ph320') || d.produitsHygiene.find((x) => x.id !== 'ph-eau'); P.seuil = 5;
ok(L.hygReceptionSave(d, { date: '2026-12-01', fournisseur: 'Fournisseur fictif 172', bon: 'BL-172', lignes: [{ produitId: P.id, qty: '20', numLot: 'HF172-A', peremption: '2027-06-30' }, { produitId: P.id, qty: '10', numLot: 'HF172-B', peremption: '2028-01-31' }] }, '', LE), 'réception');
ok(L.hygMouvementSave(d, { produitId: P.id, type: 'regul', mode: 'compte', date: '2026-12-15', compte: '28', motif: 'inventaire', notes: 'Inventaire fictif' }, null, '', LE), 'inventaire');
d.mouvementsHygiene.forEach((m) => { m.le = LE; if (m.modifLe) m.modifLe = LE; });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.172.0-alpha.1-stock-hygiene.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
