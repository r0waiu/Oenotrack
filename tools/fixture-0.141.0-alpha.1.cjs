// Base de test 0.141.0-alpha.1 (données fictives) : la base d'exemple d'origine — lots tirés (sur lattes, dégorgés) et vins de base —,
// avec une étape de cave enregistrée sur un lot tiré (il reste traçable). Horloge fixe. → test/fixtures/base-0.141.0-alpha.1-lots-tires.json
const fs = require('fs'); const path = require('path');
const dir = path.join(__dirname, '..', 'src');
const files = fs.readdirSync(dir).filter((f) => /^[123].*\.js$/.test(f)).sort();
const src = files.map((f) => fs.readFileSync(path.join(dir, f), 'utf8')).join('\n').replace(/const \{ useState[^\n]*\n/, '');
global.window = { localStorage: { getItem: () => null, setItem: () => {}, removeItem: () => {} } };
const L = new Function('React', src + '\n;return { normalizeDb, syncConfig, sampleDb, replay, lotsVinif, lotHorsVinif, opSave, APP_VERSION };')({});
const D = Date; const T0 = D.parse('2026-12-18T10:00:00Z');
global.Date = class extends D { constructor(...x) { if (x.length) super(...x); else super(T0); } static now() { return T0; } };
const C = (o) => JSON.parse(JSON.stringify(o));
let d; try {
  d = L.normalizeDb(L.sampleDb()); L.syncConfig(d);
  const R = L.replay(d); const tire = Object.values(R.lots).find((l) => R.tir[l.id] && R.tir[l.id].nb > 0);
  if (!tire) throw new Error('aucun lot tiré');
  const r = L.opSave(d, { type: 'etape', date: '2026-12-10', lotId: tire.id, stade: tire.stade, notes: 'Contrôle en cave (fictif)' });
  if (!r.ok) throw new Error(r.msg);
} finally { global.Date = D; }
if (JSON.stringify(L.normalizeDb(C(d))) !== JSON.stringify(d)) throw new Error('Normalisation non idempotente');
d.meta.version = L.APP_VERSION;
const R = L.replay(d); const hors = Object.values(R.lots).filter((l) => L.lotHorsVinif(R, l));
const out = path.join(__dirname, '..', 'test', 'fixtures', 'base-0.141.0-alpha.1-lots-tires.json');
fs.writeFileSync(out, JSON.stringify(d));
console.log(`${out} — ${Object.keys(R.lots).length} lots, ${L.lotsVinif(R).length} en Vinification, ${hors.length} tirés hors Vinification, ${(fs.statSync(out).size / 1024).toFixed(0)} Ko`);
