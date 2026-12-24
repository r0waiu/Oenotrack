// Base de test 0.191.0-alpha.1 (données fictives) : la base de test de la 0.190.0-alpha.1 avec la note et le volume d’une opération corrigés, avec leur motif (journal des corrections). Dates fixes.
// → test/fixtures/base-0.191.0-alpha.1-ecritures.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const src = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort().map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, APP_VERSION, ecrNoter };')({});
const C = (o) => JSON.parse(JSON.stringify(o)); const ok = (r, q) => { if (!r || !r.ok) throw new Error(`${q || ''} : ${r && r.msg} (${(r && r.champ) || ''})`); return r; }; const LE = '2026-12-24T12:00:00.000Z';
const d = L.normalizeDb(JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'test', 'fixtures', 'base-0.190.0-alpha.1-controles.json'), 'utf8'))); L.syncConfig(d);
const av = C(d); const o = [...d.ops].reverse().find((x) => x.type === 'intrant' && (x.lignes || []).length); o.lignes[0].qty = Math.round((Number(o.lignes[0].qty) || 1) * 10 + 1) / 10; o.notes = 'Quantité corrigée (fictif)';
ok(L.ecrNoter(av, d, { par: '', op: '', motif: 'Erreur de pesée (fictive)', maintenant: LE }), 'correction');
if (!d.ecritures.length) throw new Error('aucune correction gardée');
const D = L.normalizeDb(C(d)); if (JSON.stringify(L.normalizeDb(C(D))) !== JSON.stringify(D)) throw new Error('Normalisation non idempotente');
D.meta.version = L.APP_VERSION; const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.191.0-alpha.1-ecritures.json');
fs.writeFileSync(out, JSON.stringify(D)); console.log('écrit', out);
