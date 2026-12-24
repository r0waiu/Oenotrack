// Base de test 0.197.0-alpha.1 (données fictives) : la base de test de la 0.196.0-alpha.1 avec une question de registre gardée pour l’équipe et une mise en page propre à une liste (fictives). Dates fixes.
// → test/fixtures/base-0.197.0-alpha.1-interface.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, regqSave, impReglageSet };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.196.0-alpha.1-restes.json'), 'utf8'))); L.syncConfig(d);
d.registresQuestions = [{ id: 'rq197', nom: 'Sulfitages de la vendange (fictif)', filtre: { reg: 'traitements', titre: 'Traitements', conditions: [{ cle: 'Produit', contient: ['sulfit'] }], colonnes: [] }, par: '', le: LE }];
ok(L.impReglageSet(d, 'listes:hygiene', { format: 'a4', orientation: 'paysage', jeu: 'nb' }, ''), 'mise en page propre');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.197.0-alpha.1-interface.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
