// Base de test 0.182.0-alpha.1 (données fictives) : la base de test de la 0.181.0-alpha.1 avec une règle de maintenance partagée et un consommable fictif. Dates fixes.
// → test/fixtures/base-0.182.0-alpha.1-produits-lieux.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, regleMaintSave, maintProduitSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.181.0-alpha.1-cave.json'), 'utf8'))); L.syncConfig(d);
const NOW = '2026-12-20T09:00:00.000Z'; ok(L.maintProduitSave(d, { nom: 'Colle fictive 182', unite: 'L', famille: 'consommable', nature: 'colle' }, null, ''), 'colle'); ok(L.regleMaintSave(d, { nom: 'Règle fictive 182 : 500 h ou 1 an', frequence: { n: '1', unite: 'an' }, declencheurs: [{ type: 'compteur', seuil: '500' }], delais: { avant: '20' } }, null, '', NOW), 'règle');
d.reglesMaintenance.forEach((x) => { x.le = LE; x.maj = LE; });
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.182.0-alpha.1-produits-lieux.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
