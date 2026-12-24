// Base de test 0.189.0-alpha.1 (données fictives) : la base de test de la 0.188.0-alpha.1 avec l’adresse fictive d’un fournisseur, le n° d’un bon de livraison, la référence d’une déclaration et un échantillon conservé. Dates fixes.
// → test/fixtures/base-0.189.0-alpha.1-exiges.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, fournisseurSave, arrivageSave };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.188.0-alpha.1-pages.json'), 'utf8'))); L.syncConfig(d);
const f0 = d.fournisseurs[0]; f0.adresse = '1 rue Fictive, 51000 Ville'; const a0 = d.arrivages[0]; a0.bon = 'BL-F-189';
const oe = d.ops.find((o) => o.type === 'intrant' && o.enrichissement) || d.ops.find((o) => o.type === 'intrant'); oe.refDeclaration = 'DEC-F-189'; const ot = d.ops.find((o) => o.type === 'tirage'); ot.echantillonConserve = '2 flacons (fictif)';
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.189.0-alpha.1-exiges.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
